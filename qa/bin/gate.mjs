#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startServer } from "../lib/server.mjs";
import { runStatic } from "../lib/static-runner.mjs";
import { evaluateBaseline, gatingFindings, hasBaselineLabel, loadBaseline, writeBaseline, defaultIssue } from "../lib/baseline.mjs";
import { writeReports } from "../lib/report.mjs";
import { parseNameOnly, scopedEntryFilter } from "../lib/changed.mjs";
import { runPrSuite } from "../lib/pr-suite.mjs";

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
    preview: false,
    base: "",
    baselineOut: ""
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
    else if (arg === "--base") out.base = argv[++i] || "";
    else if (arg === "--baseline-out") out.baselineOut = path.resolve(argv[++i] || "");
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
  let pr = null;
  const local = !args.baseUrl && args.suite !== "aggregate" && args.suite !== "preview";
  if (local) {
    server = await startServer(root, 0);
    args.baseUrl = server.url;
  }
  try {
    if (args.suite === "pr") {
      pr = await runPr(args);
      fs.writeFileSync(path.join(args.outDir, "results-pr.json"), JSON.stringify(pr.results, null, 2));
      console.log(`pr gate: ${pr.checkedPages.length} changed page(s), ${pr.changed.cssFiles.length} stylesheet(s), ${pr.changed.jsFiles.length} script(s); checks ${pr.ids.join(" ")}`);
    }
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
    if (args.suite === "aggregate" || args.suite === "all" || args.only || args.suite === "pr") {
      const results = pr ? pr.results : readResults(args.outDir).filter((row) => !args.only || row.id === args.only);
      if (args.accept) accept(results, args);
      const baseline = args.emptyBaseline ? [] : loadBaseline(path.join(qaDir, "baseline/known-failures.json"));
      const upstream = (process.env.QA_UPSTREAM || "success").split(",").map((item) => item.trim()).filter(Boolean);
      if (pr && !pr.selfTestOk) upstream.push("qa self-test");
      const evaluation = evaluateBaseline({
        results,
        baseline,
        thresholds: thresholds(),
        root,
        baseRef: process.env.QA_BASE_REF || (pr ? pr.base : ""),
        labelApproved: hasBaselineLabel(process.env.QA_LABELS || ""),
        upstream,
        onlyCheck: args.only || "",
        scoped: pr ? scopedEntryFilter({ ranChecks: new Set(pr.ids), scope: pr.scope }) : undefined
      });
      const elapsed = `${Math.round((Date.now() - started) / 1000)}s`;
      writeReports({ outDir: args.outDir, results, evaluation, elapsed });
      fs.writeFileSync(path.join(args.outDir, "evaluation.json"), JSON.stringify({ ...evaluation, elapsed }, null, 2));
      const report = fs.readFileSync(path.join(args.outDir, "qa-report.md"), "utf8");
      console.log(report);
      const scopeNote = pr ? prScopeMarkdown(pr) : "";
      if (scopeNote) console.log(scopeNote);
      appendStepSummary([report, scopeNote].filter(Boolean).join("\n"));
      if (pr) {
        logGateProblems(evaluation);
        console.log(`pr gate finished in ${elapsed}`);
      }
      if (!args.noExit && !evaluation.ok) process.exitCode = 1;
    }
  } finally {
    if (server) await server.close();
  }
}

async function runPr(args) {
  const selfTestOk = runSelfTest();
  const base = resolvePrBase(args);
  const changed = gitDiff(base, "ACMR");
  const deleted = gitDiff(base, "D") || [];
  const suite = await runPrSuite({
    root,
    qaDir,
    baseUrl: args.baseUrl,
    outDir: args.outDir,
    today: new Date(process.env.QA_TODAY || Date.now()),
    valeBin: process.env.VALE_BIN || path.join(qaDir, ".cache/vale"),
    languageToolUrl: process.env.LANGUAGETOOL_URL || "",
    changedFiles: changed
  });
  return { ...suite, base, deleted, selfTestOk };
}

function runSelfTest() {
  const proc = spawnSync(process.execPath, [path.join(qaDir, "bin/self-test.mjs")], { cwd: qaDir, encoding: "utf8" });
  if (proc.stdout) process.stdout.write(proc.stdout);
  if (proc.stderr) process.stderr.write(proc.stderr);
  return proc.status === 0;
}

function gitDiff(base, filter) {
  const proc = spawnSync("git", ["diff", "--name-only", `--diff-filter=${filter}`, `${base}...HEAD`], { cwd: root, encoding: "utf8" });
  if (proc.status !== 0) return null;
  return parseNameOnly(proc.stdout || "");
}

function resolvePrBase(args) {
  const candidates = [args.base, process.env.QA_BASE_SHA || "", "origin/main"].filter(Boolean);
  for (const base of candidates) {
    if (gitDiff(base, "ACMR") !== null) return base;
  }
  console.error(`qa pr gate: cannot compute the changed files. Tried ${candidates.join(", ")} against HEAD. Pass --base <sha>, set QA_BASE_SHA, or fetch origin/main. Refusing to pass silently.`);
  process.exit(1);
}

function prScopeMarkdown(pr) {
  const lines = [
    "## PR scope",
    "",
    `Base: \`${pr.base}\`. Checks run: ${pr.ids.join(", ")}.`,
    `Changed pages scanned (${pr.checkedPages.length}): ${listed(pr.checkedPages, 40)}`,
    `Changed stylesheets checked (${pr.changed.cssFiles.length}): ${listed(pr.changed.cssFiles, 20)}`,
    `Changed scripts, listed only (${pr.changed.jsFiles.length}): ${listed(pr.changed.jsFiles, 20)}`,
    `Deleted files, not scanned (${pr.deleted.length}): ${listed(pr.deleted, 20)}`,
    `Self-test: ${pr.selfTestOk ? "passed" : "FAILED"}.`
  ];
  return `${lines.join("\n")}\n`;
}

function listed(items, cap) {
  if (!items.length) return "none";
  return items.length > cap ? `${items.slice(0, cap).join(", ")}, …and ${items.length - cap} more` : items.join(", ");
}

function logGateProblems(evaluation) {
  if (evaluation.unmatched.length) {
    console.log(`${evaluation.unmatched.length} new failure(s) not in the baseline:`);
    for (const row of evaluation.unmatched.slice(0, 50)) {
      console.log(`- ${row.id} ${row.page || "(no page)"} — ${oneLine(row.detail)}`);
    }
    if (evaluation.unmatched.length > 50) console.log(`- …and ${evaluation.unmatched.length - 50} more in qa-report.md`);
  }
  if (evaluation.stale.length) {
    console.log(`${evaluation.stale.length} stale baseline entry — delete it from qa/baseline/known-failures.json:`);
    for (const entry of evaluation.stale.slice(0, 20)) console.log(`- ${entry.check} ${entry.page} ${entry.key}`);
  }
}

function oneLine(value) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 200);
}

function appendStepSummary(text) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file) return;
  try {
    fs.appendFileSync(file, `${text}\n`);
  } catch {
    /* the job log already has the report */
  }
}

function previewTarget() {
  const explicit = process.env.QA_PREVIEW_URL || process.env.QA_BASE_URL || "";
  if (explicit && !/127\.0\.0\.1|localhost/i.test(explicit)) return explicit;
  return "";
}

function accept(results, args) {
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
  const file = args?.baselineOut || path.join(qaDir, "baseline/known-failures.json");
  writeBaseline(file, entries);
  console.log(`wrote ${entries.length} baseline entries to ${file}`);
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
