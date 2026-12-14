import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const SEVERITY = { pending_owner: 0, warn: 1, block: 2 };

export function loadBaseline(file) {
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(data)) throw new Error("known-failures.json must be an array");
  return data;
}

export function sortEntries(entries) {
  return [...entries].sort((a, b) => {
    const ak = `${a.check}\0${a.page}\0${a.key}`;
    const bk = `${b.check}\0${b.page}\0${b.key}`;
    return ak < bk ? -1 : ak > bk ? 1 : 0;
  });
}

export function writeBaseline(file, entries) {
  const sorted = sortEntries(entries);
  const lines = sorted.map((row) => JSON.stringify(row));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `[\n${lines.join(",\n")}\n]\n`);
  return sorted;
}

function gitShow(root, spec) {
  try {
    return execFileSync("git", ["show", spec], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    });
  } catch {
    return null;
  }
}

export function baseJson(root, baseRef, file) {
  if (!baseRef) return { missing: true, value: null };
  const spec = `${baseRef}:${file}`;
  const text = gitShow(root, spec);
  if (text == null) return { missing: true, value: null };
  return { missing: false, value: JSON.parse(text) };
}

function ratchetIds(thresholds) {
  const ids = new Set();
  for (const [id, rule] of Object.entries(thresholds || {})) {
    if (rule && rule.ratchet) ids.add(id);
  }
  return ids;
}

/** Findings that must be either new failures or covered by the baseline. */
export function gatingFindings(results, thresholds) {
  const ratchet = ratchetIds(thresholds);
  return results.filter((row) => {
    if (row.status === "fail") return true;
    if (row.status === "warn" && ratchet.has(row.id)) return true;
    return false;
  });
}

export function matchEntry(finding, entry) {
  return entry.check === finding.id && entry.page === finding.page && entry.key === finding.key;
}

export function hasBaselineLabel(raw) {
  return String(raw || "").split(",").map((item) => item.trim()).includes("qa-baseline-approved");
}

export function evaluateBaseline({ results, baseline, thresholds, root, baseRef, labelApproved, upstream, onlyCheck, scoped }) {
  const findings = gatingFindings(results, thresholds);
  const inScope = (entry) => {
    if (onlyCheck && entry.check !== onlyCheck) return false;
    return scoped ? scoped(entry) === true : true;
  };
  const used = new Set();
  const unmatched = [];
  for (const finding of findings) {
    const index = baseline.findIndex((entry, i) => inScope(entry) && !used.has(i) && matchEntry(finding, entry));
    if (index === -1) unmatched.push(finding);
    else used.add(index);
  }
  const stale = baseline.filter((entry, i) => inScope(entry) && !used.has(i));
  const problems = [];
  if (unmatched.length) problems.push(`${unmatched.length} new failure(s) not in the baseline`);
  if (stale.length) problems.push(`${stale.length} stale baseline entry — delete it`);
  const exceptionsFile = path.join(root, "qa/allowlist/layout-exceptions.json");
  if (fs.existsSync(exceptionsFile)) {
    try {
      const entries = JSON.parse(fs.readFileSync(exceptionsFile, "utf8")).entries || [];
      const today = new Date().toISOString().slice(0, 10);
      for (const entry of entries) {
        if (entry && entry.expires && entry.expires < today) {
          problems.push(`layout exception expired: ${entry.check} ${entry.page} — renew or remove`);
        }
      }
    } catch {}
  }


  const baseFile = "qa/baseline/known-failures.json";
  const base = baseJson(root, baseRef, baseFile);
  let growth = null;
  if (!base.missing && Array.isArray(base.value) && baseline.length > base.value.length && !labelApproved) {
    growth = `baseline grew from ${base.value.length} to ${baseline.length} without the qa-baseline-approved label`;
    problems.push(growth);
  }

  const thresholdBase = baseJson(root, baseRef, "qa/thresholds.json");
  if (!thresholdBase.missing && thresholdBase.value && !labelApproved) {
    const weakened = weakenedThresholds(thresholdBase.value, thresholds);
    if (weakened.length) problems.push(`thresholds weakened: ${weakened.join(", ")}`);
  }

  const allowGrowth = allowlistGrowth(root, baseRef);
  if (allowGrowth.length && !labelApproved) {
    problems.push(`allowlist additions: ${allowGrowth.join(", ")}`);
  }

  const upstreamBad = (upstream || []).filter((item) => item && item !== "success");
  if (upstreamBad.length) problems.push(`upstream job not successful: ${upstreamBad.join(", ")}`);

  return {
    ok: problems.length === 0,
    problems,
    unmatched,
    stale,
    findings: findings.length,
    baselined: findings.length - unmatched.length
  };
}

function rank(rule) {
  if (!rule) return 0;
  const level = rule.level || rule.severity || "block";
  return SEVERITY[level] ?? 2;
}

export function weakenedThresholds(before, after) {
  const out = [];
  for (const [id, prev] of Object.entries(before || {})) {
    if (id.startsWith("_")) continue;
    const next = after?.[id];
    if (!next) {
      out.push(`${id} removed`);
      continue;
    }
    if (rank(next) < rank(prev)) out.push(`${id} ${prev.level || "block"}→${next.level}`);
    if (prev.ratchet && !next.ratchet) out.push(`${id} ratchet off`);
  }
  return out;
}

function listJsonEntries(value) {
  if (Array.isArray(value)) return value.length;
  if (value && Array.isArray(value.entries)) return value.entries.length;
  if (value && typeof value === "object") {
    return Object.values(value).reduce((sum, item) => sum + (Array.isArray(item) ? item.length : 0), 0);
  }
  return 0;
}

export function allowlistGrowth(root, baseRef) {
  if (!baseRef) return [];
  const dir = path.join(root, "qa/allowlist");
  if (!fs.existsSync(dir)) return [];
  const grown = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const rel = `qa/allowlist/${name}`;
    const base = baseJson(root, baseRef, rel);
    if (base.missing) continue;
    const current = JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
    if (listJsonEntries(current) > listJsonEntries(base.value)) grown.push(rel);
  }
  return grown;
}

export function defaultIssue(id) {
  const labels = {
    "A-01": "TBD:dead-internal-link",
    "A-02": "TBD:missing-asset",
    "A-03": "TBD:asset-magic-or-content-type",
    "A-04": "TBD:missing-anchor",
    "A-05": "TBD:external-link",
    "A-06": "TBD:meta-seo",
    "A-07": "TBD:llms-txt",
    "A-08": "TBD:console-or-failed-request",
    "T-01": "TBD:cjk-or-hreflang",
    "T-02": "TBD:vale",
    "T-03": "TBD:grammar",
    "T-04": "TBD:unreadable-copy",
    "T-05": "TBD:terminology-teaser-free-check-free-trial",
    "T-06": "TBD:banned-word",
    "T-07": "TBD:placeholder",
    "T-08": "TBD:future-or-stale-date",
    "T-09": "TBD:heading-structure",
    "F-01": "TBD:facts-schema",
    "F-02": "TBD:unknown-price",
    "F-03": "TBD:plan-name-or-retired-string",
    "F-04": "TBD:engine-or-run-math",
    "F-05": "TBD:pending-owner-phrasing",
    "F-06": "TBD:free-vs-paid-link",
    "F-07": "TBD:snapshot-id-outside-allowed-page",
    "F-08": "TBD:header-footer-inconsistent",
    "L-01": "TBD:horizontal-overflow",
    "L-02": "TBD:overlap",
    "L-03": "TBD:heading-widow",
    "L-04": "TBD:line-length",
    "L-05": "TBD:column-alignment",
    "L-06": "TBD:unequal-cards",
    "L-07": "TBD:mixed-hard-shadow",
    "L-08": "TBD:native-control",
    "L-09": "TBD:first-fold-cta",
    "L-10": "TBD:clipped-text",
    "L-11": "TBD:word-per-line",
    "L-12": "TBD:chart-label",
    "L-13": "TBD:layout-jump",
    "L-14": "TBD:resize-state",
    "L-15": "TBD:header-height",
    "L-16": "TBD:axe",
    "L-17": "TBD:duplicate-rendered-text",
    "L-18": "TBD:screenshot",
    "L-19": "TBD:background-or-unversioned-css",
    "X-01": "TBD:dead-control",
    "X-02": "TBD:form-validation",
    "X-03": "TBD:broken-chip-question",
    "X-04": "TBD:missing-briefing-audio",
    "X-05": "TBD:language-switch",
    "X-06": "TBD:turnstile-language-fallback",
    "X-07": "TBD:console-after-interaction",
    "X-08": "TBD:dashboard-mock"
  };
  return labels[id] || `TBD:${id.toLowerCase()}`;
}
