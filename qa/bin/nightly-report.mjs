#!/usr/bin/env node
/** Nightly digest: qa/out results + evaluation.json -> qa/out/nightly-digest.md (the tracking issue body). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSite } from "../lib/site.mjs";

const qaDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BODY_LIMIT = 60000;

function oneLine(value, limit = 200) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

function totalsLine(label, totals) {
  if (!totals) return `- ${label}: not run`;
  return `- ${label}: ${totals.rows} findings (${totals.fail} fail, ${totals.warn} warn)`;
}

/** Pure: the issue body. `evaluation` is the gate evaluation, `totals` are per-suite row counts. */
export function buildDigest({ evaluation, totals, date, sha, elapsed, runUrl, artifactUrl, known }) {
  const unmatched = evaluation?.unmatched || [];
  const stale = evaluation?.stale || [];
  const lines = [];
  lines.push(`# QA nightly report — ${date} (${sha})`);
  lines.push("");
  if (!evaluation) {
    lines.push("The gate run did not produce `qa/out/evaluation.json`. See the run log and the artifact.");
  } else {
    lines.push(`Runtime: ${elapsed || "unknown"}. Verdict: ${evaluation.ok ? "pass" : "fail"}.${evaluation.problems?.length ? ` Problems: ${evaluation.problems.join("; ")}` : ""}`);
  }
  lines.push("");
  lines.push("## Totals");
  lines.push(totalsLine("static", totals?.static));
  lines.push(totalsLine("visual", totals?.visual));
  lines.push(totalsLine("functional", totals?.functional));
  lines.push("");
  lines.push(`## New failures vs baseline: ${unmatched.length}`);
  if (!unmatched.length) {
    lines.push("None.");
  } else {
    const sorted = [...unmatched].sort((a, b) => `${a.id}\0${a.page}`.localeCompare(`${b.id}\0${b.page}`));
    let currentCheck = "";
    for (const row of sorted.slice(0, 30)) {
      if (row.id !== currentCheck) {
        currentCheck = row.id;
        lines.push("");
        lines.push(`### ${row.id} (${sorted.filter((item) => item.id === row.id).length})`);
      }
      lines.push(`- \`${row.page || "(no page)"}\` — ${oneLine(row.detail, 200)}`);
    }
    if (unmatched.length > 30) {
      lines.push("");
      lines.push(`…and ${unmatched.length - 30} more in the artifact.`);
    }
  }
  lines.push("");
  lines.push(`## Stale baseline entries: ${stale.length}`);
  lines.push(stale.length
    ? "Information only — these entries no longer fail and can be deleted from `qa/baseline/known-failures.json`."
    : "None.");
  for (const entry of stale.slice(0, 20)) lines.push(`- \`${entry.check}\` \`${entry.page}\` ${oneLine(entry.reason || entry.key, 120)}`);
  if (stale.length > 20) lines.push(`- …and ${stale.length - 20} more.`);
  lines.push("");
  lines.push(...knownSection(known));
  lines.push("");
  lines.push("## Run");
  lines.push(`- Run: ${runUrl || "unknown"}`);
  lines.push(`- Artifact: ${artifactUrl || "unknown"}`);
  lines.push("");
  lines.push("## How to refresh the baseline");
  lines.push("Run the `qa-nightly` workflow with `refresh_baseline=true`, download the `qa-baseline-refreshed` artifact, and commit `known-failures.json` in a pull request labeled `qa-baseline-approved`.");
  return `${lines.join("\n")}\n`;
}


// Known real defects that stay in the baseline (so they never turn the gate red) but must stay visible.
// "match" runs on a baseline entry; the old wordmark has no automated check yet.
export const WATCHLIST = [
  { label: "T-01 findings (CJK on English pages; lang=zh pages without hreflang)", match: (e) => e.check === "T-01" },
  { label: "Low-contrast controls such as white text on the orange button, 3.67:1 (L-16 axe color-contrast)", match: (e) => e.check === "L-16" && /contrast/i.test(`${e.reason} ${e.key}`) }
];

/** Pure: the "known defects still open" lines from the baseline entries that still fail. */
export function knownSection(known) {
  const lines = ["## Known defects still open (baselined, not new)"];
  if (!known) {
    lines.push("Baseline not available.");
    return lines;
  }
  lines.push(`${known.total} baselined findings still fail. They do not fail the gate, but they are real.`);
  lines.push("");
  lines.push("Watchlist:");
  for (const item of WATCHLIST) {
    const hits = known.entries.filter(item.match);
    const pages = [...new Set(hits.map((e) => e.page || "(no page)"))].slice(0, 6);
    const pageList = pages.map((x) => "`" + x + "`").join(", ");
    lines.push(`- ${item.label}: ${hits.length}${pages.length ? " — " + pageList : ""}`);
  }
  const cjk = known.cjk || [];
  const cjkList = cjk.map((x) => "`" + x + "`").join(", ");
  lines.push(`- Chinese text outside /zh/ (information; /guide/* are lang=zh pages that T-01 exempts, _templates are scanned as raw text): ${cjk.length}${cjk.length ? " — " + cjkList : ""}`);
  lines.push("- Old wordmark on /r/, /report/, /tools/*: no automated check exists yet, so it is not counted here.");
  lines.push("");
  lines.push("By check: " + Object.entries(known.byCheck).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([id, n]) => `${id} ${n}`).join(", "));
  return lines;
}

export function cjkOutsideZh(root) {
  const cjk = /[\u3400-\u9fff]/;
  const site = loadSite(root);
  const found = new Set();
  for (const page of site.pages) {
    if (page.rel.startsWith("zh/")) continue;
    if (page.isTemplate ? cjk.test(page.html) : page.blocks.some((block) => cjk.test(block.text))) found.add(page.url);
  }
  return [...found].sort();
}

export function knownFrom(baseline, stale) {
  const staleKeys = new Set((stale || []).map((e) => `${e.check}|${e.page}|${e.key}`));
  const entries = (baseline || []).filter((e) => !staleKeys.has(`${e.check}|${e.page}|${e.key}`));
  const byCheck = {};
  for (const e of entries) byCheck[e.check] = (byCheck[e.check] || 0) + 1;
  return { total: entries.length, entries, byCheck };
}

export function truncateBody(text, limit = BODY_LIMIT) {
  if (text.length <= limit) return text;
  const note = `\n\n… truncated to ${limit} characters; the full report is in the run artifact.\n`;
  return `${text.slice(0, limit - note.length)}${note}`;
}

function suiteOf(name) {
  if (name.includes("functional")) return "functional";
  if (name.includes("visual") || name.includes("bg")) return "visual";
  return "static";
}

export function readTotals(outDir) {
  const totals = { static: null, visual: null, functional: null };
  if (!fs.existsSync(outDir)) return totals;
  for (const name of fs.readdirSync(outDir).sort()) {
    if (!name.startsWith("results") || !name.endsWith(".json") || name === "results.json") continue;
    let rows = [];
    try {
      rows = JSON.parse(fs.readFileSync(path.join(outDir, name), "utf8"));
    } catch {
      continue;
    }
    if (!Array.isArray(rows)) continue;
    const suite = suiteOf(name);
    const bucket = totals[suite] || { rows: 0, fail: 0, warn: 0 };
    for (const row of rows) {
      if (!row || !row.id) continue;
      bucket.rows += 1;
      if (row.status === "fail") bucket.fail += 1;
      else if (row.status === "warn") bucket.warn += 1;
    }
    totals[suite] = bucket;
  }
  return totals;
}

function main() {
  const argv = process.argv.slice(2);
  const flag = argv.indexOf("--out");
  const outDir = path.resolve(flag >= 0 ? argv[flag + 1] : path.join(qaDir, "out"));
  let evaluation = null;
  try {
    evaluation = JSON.parse(fs.readFileSync(path.join(outDir, "evaluation.json"), "utf8"));
  } catch {
    evaluation = null;
  }
  let known = null;
  try {
    const baseline = JSON.parse(fs.readFileSync(path.join(qaDir, "baseline/known-failures.json"), "utf8"));
    known = knownFrom(baseline, evaluation?.stale);
    known.cjk = cjkOutsideZh(path.resolve(qaDir, ".."));
  } catch {
    known = null;
  }
  const server = process.env.GITHUB_SERVER_URL || "https://github.com";
  const repo = process.env.GITHUB_REPOSITORY || "";
  const runId = process.env.GITHUB_RUN_ID || "";
  const runUrl = repo && runId ? `${server}/${repo}/actions/runs/${runId}` : "";
  const digest = truncateBody(buildDigest({
    evaluation,
    totals: readTotals(outDir),
    date: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
    sha: String(process.env.GITHUB_SHA || "unknown").slice(0, 7),
    elapsed: evaluation?.elapsed || "",
    runUrl,
    artifactUrl: runUrl ? `${runUrl}#artifacts` : "",
    known
  }));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "nightly-digest.md"), digest);
  console.log(`wrote ${path.join(outDir, "nightly-digest.md")} (${digest.length} characters)`);
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) main();
