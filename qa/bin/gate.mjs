#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startServer } from "../lib/server.mjs";
import { runStatic } from "../lib/static-runner.mjs";
import { evaluateBaseline, gatingFindings, hasBaselineLabel, loadBaseline, writeBaseline, defaultIssue } from "../lib/baseline.mjs";
import { writeReports } from "../lib/report.mjs";

const qaDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.resolve(qaDir, "..");

function argsOf(argv) {
  const out = {
    suite: "all",
    only: "",
    shard: process.env.QA_SHARD || "1/1",
    emptyBaseline: false,
    noExit: false,
    baseUrl: process.env.QA_BASE_URL || "",
    outDir: path.join(qaDir, "out"),
    accept: false,
    preview: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--suite") out.suite = argv[++i];
    else if (arg === "--only") out.only = argv[++i] || "";
    else if (arg === "--shard") out.shard = argv[++i];
    else if (arg === "--empty-baseline") out.emptyBaseline = true;
    else if (arg === "--no-exit") out.noExit = true;
    else if (arg === "--accept") out.accept = true;
    else if (arg === "--preview") out.preview = true;
    else if (arg === "--base-url") out.baseUrl = argv[++i] || "";
    else if (arg === "--out") out.outDir = path.resolve(argv[++i]);
    else if (!arg.startsWith("--") && !out.only) out.only = arg;
  }
  return out;
}

function changedExternal() {
  const base = process.env.QA_BASE_SHA || "";
  if (!base) return [];
  const diff = spawnSync("git", ["diff", "-U0", base], { cwd: root, encoding: "utf8" }).stdout || "";
  const urls = new Set();
  for (const line of diff.split("\n")) {
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    for (const match of line.matchAll(/https?:\/\/[^\s"'<>)]+/g)) {
      const url = match[0].replace(/[.,)]+$/, "");
      if (!/citmark\.com/i.test(url)) urls.add(url);
    }
  }
  return [...urls];
}

function readResults(outDir) {
  if (!fs.existsSync(outDir)) return [];
  const rows = [];
  const seen = new Set();
  for (const name of fs.readdirSync(outDir)) {
    if (!name.startsWith("results") || !name.endsWith(".json") || name === "results.json") continue;
    const data = JSON.parse(fs.readFileSync(path.join(outDir, name), "utf8"));
    if (!Array.isArray(data)) continue;
    for (const row of data) {
      if (!row || !row.id || !row.key) continue;
      const id = `${row.id}|${row.page}|${row.key}`;
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push(row);
    }
  }
  return rows;
}

function thresholds() {
  return JSON.parse(fs.readFileSync(path.join(qaDir, "thresholds.json"), "utf8"));
}

async function main() {
  const args = argsOf(process.argv.slice(2));
  fs.mkdirSync(args.outDir, { recursive: true });
  const started = Date.now();
  let server = null;
  const local = !args.baseUrl && args.suite !== "aggregate" && args.suite !== "preview";
  if (local) {
    server = await startServer(root, 0);
    args.baseUrl = server.url;
  }
  try {
    if (args.suite === "static" || args.suite === "all" || args.only) {
      const results = await runStatic({
        root,
        qaDir,
        baseUrl: args.baseUrl,
        outDir: args.outDir,
        today: new Date(process.env.QA_TODAY || Date.now()),
        valeBin: process.env.VALE_BIN || path.join(qaDir, ".cache/vale"),
        languageToolUrl: process.env.LANGUAGETOOL_URL || "",
        changedExternal: changedExternal(),
        discoverPending: false
      }, args.only);
      const file = path.join(args.outDir, args.only ? `results-${args.only}.json` : "results-static.json");
      fs.writeFileSync(file, JSON.stringify(results, null, 2));
      console.log(`static findings: ${results.filter((row) => row.status === "fail").length} fail, ${results.filter((row) => row.status === "warn").length} warn, ${results.filter((row) => row.status === "pending_owner").length} pending`);
    }
    if ((args.suite === "visual" || args.suite === "all" || args.only === "L-19") && args.only !== "L-19") {
      if (!args.only) await runNodePlaywright("tests/layout.spec.mjs", args);
    }
    if ((args.suite === "visual" || args.suite === "all" || args.only === "L-19") && (!args.only || args.only === "L-19")) {
      await runNodePlaywright("tests/background.spec.mjs", args);
    }
    if ((args.suite === "functional" || args.suite === "all") && !args.only) {
      await runNodePlaywright("tests/functional.spec.mjs", args);
    }
    if (args.suite === "preview" || args.preview) {
      const previewUrl = await waitForPreview(previewTarget());
      const { runA03Preview } = await import("../checks/static/a-checks.mjs");
      const results = await runA03Preview({ previewUrl });
      fs.writeFileSync(path.join(args.outDir, "results-preview.json"), JSON.stringify(results, null, 2));
    }
    if (args.suite === "aggregate" || args.suite === "all" || args.only) {
      const results = readResults(args.outDir).filter((row) => !args.only || row.id === args.only);
      if (args.accept) accept(results);
      const baseline = args.emptyBaseline ? [] : loadBaseline(path.join(qaDir, "baseline/known-failures.json"));
      const upstream = (process.env.QA_UPSTREAM || "success").split(",").map((item) => item.trim()).filter(Boolean);
      const evaluation = evaluateBaseline({
        results,
        baseline,
        thresholds: thresholds(),
        root,
        baseRef: process.env.QA_BASE_REF || "",
        labelApproved: hasBaselineLabel(process.env.QA_LABELS || ""),
        upstream,
        onlyCheck: args.only || ""
      });
      const elapsed = `${Math.round((Date.now() - started) / 1000)}s`;
      writeReports({ outDir: args.outDir, results, evaluation, elapsed });
      console.log(fs.readFileSync(path.join(args.outDir, "qa-report.md"), "utf8"));
      if (!args.noExit && !evaluation.ok) process.exitCode = 1;
    }
  } finally {
    if (server) await server.close();
  }
}

function previewTarget() {
  const explicit = process.env.QA_PREVIEW_URL || process.env.QA_BASE_URL || "";
  if (explicit && !/127\.0\.0\.1|localhost/i.test(explicit)) return explicit;
  return "";
}

function accept(results) {
  const findings = gatingFindings(results, thresholds());
  const entries = findings.map((row) => ({
    check: row.id,
    page: row.page || "",
    key: row.key,
    width: row.width ?? null,
    issue: issueFor(row),
    reason: String(row.detail || "").replace(/\s+/g, " ").slice(0, 180),
    added: "2026-12-05"
  }));
  const file = path.join(qaDir, "baseline/known-failures.json");
  writeBaseline(file, entries);
  console.log(`wrote ${entries.length} baseline entries`);
}

function issueFor(row) {
  const detail = String(row.detail || "");
  if (row.id === "A-02" && /example-briefing/.test(detail)) return "TBD:missing-example-briefing-mp3";
  if (row.id === "A-01" && /inv-sample/.test(detail + row.selector)) return "TBD:dashboard-sample-invoice-links";
  if (row.id === "T-05") return "TBD:terminology-teaser-free-check-free-trial";
  if (row.id === "T-08" && /future|after the CI date/.test(detail)) return "TBD:future-delivered-date";
  if (row.id === "X-03" || /Best your|Is Your brand/.test(detail)) return "TBD:broken-chip-questions";
  if (row.id === "X-06") return "TBD:turnstile-language-fallback";
  if (row.id === "X-04") return "TBD:missing-briefing-audio";
  if (row.id === "X-05") return "TBD:chinese-toggle-dead";
  if (row.id === "X-01" && /Chinese/.test(detail)) return "TBD:chinese-toggle-dead";
  if (row.id === "F-07") return "TBD:snapshot-id-outside-allowed-page";
  if (row.id === "L-19" && /unversioned/.test(detail)) return "TBD:unversioned-asset-stylesheet";
  if (row.id === "L-19" && /#000000|dark scheme/.test(detail)) return "TBD:dark-scheme-html-black";
  if (row.id === "L-19") return "TBD:background-color";
  if (row.id === "L-09") return "TBD:first-fold-cta";
  if (row.id === "L-03") return "TBD:heading-widow";
  if (row.id === "L-05") return "TBD:column-misalignment";
  if (row.id === "L-07") return "TBD:mixed-hard-shadow";
  if (row.id === "T-04" && /slot/i.test(detail)) return "TBD:six-independent-engine-slots";
  if (row.id === "A-06" && /Missing meta description|Missing canonical|Missing og:image/.test(detail)) return "TBD:missing-meta-description-canonical-og";
  return defaultIssue(row.id);
}

function runNodePlaywright(testFile, args) {
  const env = {
    ...process.env,
    QA_BASE_URL: args.baseUrl,
    QA_SHARD: args.shard,
    QA_RESULTS: path.join(args.outDir, testFile.includes("layout") ? `results-visual-${args.shard.replace("/", "of")}.json` : testFile.includes("background") ? `results-bg-${args.shard.replace("/", "of")}.json` : `results-functional-${args.shard.replace("/", "of")}.json`),
    QA_BG_RESULTS: path.join(args.outDir, `results-bg-${args.shard.replace("/", "of")}.json`),
    QA_SHOTS: path.join(args.outDir, "screenshots")
  };
  return new Promise((resolve, reject) => {
    const proc = spawn("npx", ["playwright", "test", testFile, "--config", path.join(qaDir, "playwright.config.mjs")], {
      cwd: qaDir,
      env,
      stdio: "inherit"
    });
    proc.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`playwright ${testFile} exited ${code}`));
    });
  });
}

async function waitForPreview(explicit) {
  const number = process.env.PR_NUMBER || "";
  const url = explicit || (number ? `https://deploy-preview-${number}--citmark-cn-test.netlify.app` : "");
  if (!url) return "";
  const deadline = Date.now() + 8 * 60 * 1000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { method: "GET" });
      if (response.status < 500) return url;
    } catch {
      /* preview not ready */
    }
    await new Promise((resolve) => setTimeout(resolve, 15000));
  }
  return "";
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
