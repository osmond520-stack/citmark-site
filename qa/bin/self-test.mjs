#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { selfTestL19, cssTokenFindings } from "../checks/static/l19-bg.mjs";
import { selfTestT } from "../checks/static/t-checks.mjs";
import { selfTestF } from "../checks/static/f-checks.mjs";
import { selfTestA, cssUrlFindings, runA02 } from "../checks/static/a-checks.mjs";
import { evaluateBaseline, hasBaselineLabel } from "../lib/baseline.mjs";
import { classifyChanges, keepFinding, parseNameOnly, scopeFindings, scopedEntryFilter } from "../lib/changed.mjs";
import { prCheckIds, siteRowAllowed } from "../lib/pr-suite.mjs";
import { buildDigest, truncateBody, knownFrom, knownSection } from "./nightly-report.mjs";
import { hit } from "../lib/result.mjs";
import { assetPathsInStrings } from "../lib/dom.mjs";

selfTestL19();
selfTestT();
selfTestF();
await selfTestA();

const finding = hit({ id: "T-05", page: "/pricing/", fingerprint: "forbidden teaser", detail: "Visible teaser" });
const empty = evaluateBaseline({
  results: [finding],
  baseline: [],
  thresholds: { "T-05": { level: "block" } },
  root: process.cwd(),
  baseRef: "",
  labelApproved: false,
  upstream: ["success"]
});
if (empty.ok || empty.unmatched.length !== 1) throw new Error("empty baseline should fail a new T-05 hit");
const covered = evaluateBaseline({
  results: [finding],
  baseline: [{ check: "T-05", page: "/pricing/", key: finding.key, width: null, issue: "TBD:terminology", reason: "existing", added: "2026-12-05" }],
  thresholds: { "T-05": { level: "block" } },
  root: process.cwd(),
  baseRef: "",
  labelApproved: false,
  upstream: ["success"]
});
if (!covered.ok) throw new Error("baselined T-05 hit should pass");
const stale = evaluateBaseline({
  results: [],
  baseline: [{ check: "T-05", page: "/gone/", key: "old", width: null, issue: "TBD:x", reason: "gone", added: "2026-12-05" }],
  thresholds: {},
  root: process.cwd(),
  baseRef: "",
  labelApproved: false,
  upstream: ["success"]
});
if (stale.ok || !stale.stale.length) throw new Error("stale baseline entry should fail");
const warn = hit({ id: "T-03", status: "warn", page: "/a/", fingerprint: "grammar new", detail: "new grammar" });
const ratchet = evaluateBaseline({
  results: [warn],
  baseline: [],
  thresholds: { "T-03": { level: "warn", ratchet: true } },
  root: process.cwd(),
  baseRef: "",
  labelApproved: false,
  upstream: ["success"]
});
if (ratchet.ok) throw new Error("new T-03 warning should fail the ratchet");
const mixed = evaluateBaseline({
  results: [finding],
  baseline: [
    { check: "T-05", page: "/pricing/", key: finding.key, width: null, issue: "TBD:terminology", reason: "existing", added: "2026-12-05" },
    { check: "A-01", page: "/other/", key: "dead", width: null, issue: "TBD:link", reason: "other check", added: "2026-12-05" }
  ],
  thresholds: { "T-05": { level: "block" } },
  root: process.cwd(),
  baseRef: "",
  labelApproved: false,
  upstream: ["success"],
  onlyCheck: "T-05"
});
if (!mixed.ok || mixed.stale.length) throw new Error("a single-check run must not mark other checks stale");
if (!hasBaselineLabel("docs, qa-baseline-approved")) throw new Error("exact baseline label should match");
if (hasBaselineLabel("qa-baseline-approved-extra")) throw new Error("label prefix must not approve growth");
if (hasBaselineLabel("true")) throw new Error("the word true must not approve growth");

/* PR gate: changed-file classification. */
const listed = parseNameOnly("foo/index.html\nassets/citmark.css\n\n  qa/README.md  \n");
if (listed.length !== 3 || listed[1] !== "assets/citmark.css") throw new Error("changed file list parsing failed");
const classified = classifyChanges([
  "foo/index.html",
  "index.html",
  "assets/citmark.css",
  "assets/nav.js",
  "dashboard/editorial.css",
  "sitemap.xml",
  "compare/otterly.md",
  "data/facts.json",
  "qa/README.md",
  "scripts/audit-site.mjs",
  ".github/workflows/qa-gate.yml",
  "README.md",
  "qa/evidence/shot.png",
  "node_modules/x/index.html"
]);
if (classified.pages.join(",") !== "foo/index.html,index.html") throw new Error(`page classification: ${classified.pages.join(",")}`);
if (classified.cssFiles.join(",") !== "assets/citmark.css,dashboard/editorial.css") throw new Error("stylesheet classification");
if (classified.jsFiles.join(",") !== "assets/nav.js,scripts/audit-site.mjs") throw new Error(`script classification: ${classified.jsFiles.join(",")}`);
if (classified.texts.join(",") !== "README.md,compare/otterly.md,sitemap.xml") throw new Error(`text classification: ${classified.texts.join(",")}`);
if (!classified.qaOrConfigChanged) throw new Error("qa/data/scripts/workflow changes must set qaOrConfigChanged");
if (classified.other.join(",") !== ".github/workflows/qa-gate.yml,data/facts.json,node_modules/x/index.html,qa/README.md,qa/evidence/shot.png") {
  throw new Error(`other classification: ${classified.other.join(",")}`);
}
if (classifyChanges(["README.md"]).qaOrConfigChanged) throw new Error("a docs-only change must not set qaOrConfigChanged");

/* PR gate: findings are kept only for changed pages. */
const prScope = {
  changedPages: new Set(["/pricing/"]),
  siteRow: (row) => siteRowAllowed(row, new Set(["sitemap.xml"]))
};
const onChanged = hit({ id: "T-01", page: "/pricing/", fingerprint: "cjk", detail: "Visible CJK on an English page" });
const onUnchanged = hit({ id: "T-01", page: "/about/", fingerprint: "cjk", detail: "Visible CJK on an English page" });
const noPage = hit({ id: "T-02", status: "warn", fingerprint: "vale-missing", detail: "Vale binary is not installed" });
const sitemapRow = hit({ id: "A-01", page: "/", fingerprint: "dead /gone/", detail: "/gone/ returned 404" });
const untouchedText = hit({ id: "T-06", page: "/robots.txt", fingerprint: "banned", detail: "Banned pattern" });
const scoped = scopeFindings([onChanged, onUnchanged, noPage, sitemapRow, untouchedText], prScope);
if (!scoped.includes(onChanged)) throw new Error("a finding on a changed page must be kept");
if (scoped.includes(onUnchanged)) throw new Error("a finding on an unchanged page must be dropped");
if (!scoped.includes(noPage)) throw new Error("a page-less warning must be kept");
if (!scoped.includes(sitemapRow)) throw new Error("a sitemap row is in scope when sitemap.xml changed");
if (scoped.includes(untouchedText)) throw new Error("a text row is out of scope when its file did not change");
if (!keepFinding({ id: "F-01", page: "/data/facts.json" }, { changedPages: new Set(), siteRow: (row) => siteRowAllowed(row, new Set(["data/facts.json"])) })) {
  throw new Error("a facts.json row is in scope when data/facts.json changed");
}
if (siteRowAllowed({ id: "A-02", page: "/assets/dashboard-editorial.js" }, new Set(["assets/dashboard-editorial.js"]))) {
  throw new Error("a JS asset row must stay out of PR scope because scripts are not scanned");
}
if (prCheckIds(new Set(["about/index.html"])).includes("F-01")) throw new Error("F-01 must not run when data/ is untouched");
if (!prCheckIds(new Set(["data/facts.json"])).includes("F-01")) throw new Error("F-01 must run when data/facts.json changed");
if (!prCheckIds(new Set(["llms.txt"])).includes("A-07")) throw new Error("A-07 must run when llms.txt changed");
if (prCheckIds(new Set(["about/index.html"])).includes("A-07")) throw new Error("A-07 must not run when llms.txt and data/ are untouched");
if (prCheckIds(new Set(["about/index.html"])).includes("A-03")) throw new Error("A-03 must not run in the PR gate");
if (prCheckIds(new Set(["about/index.html"])).includes("A-05")) throw new Error("A-05 must not run in the PR gate");

/* PR gate: stale baseline entries only for checks and pages the run covered. */
const staleScope = {
  changedPages: new Set(["/pricing/"]),
  siteRow: () => false
};
const ranChecks = new Set(["T-05"]);
const staleEntry = (page) => ({ check: "T-05", page, key: `T-05|${page}|x`, width: null, issue: "TBD:terminology", reason: "old", added: "2026-12-05" });
const scopedStale = evaluateBaseline({
  results: [],
  baseline: [staleEntry("/about/"), staleEntry("/pricing/"), { check: "L-08", page: "/pricing/", key: "L-08|/pricing/|x", width: 1440, issue: "TBD:native-control", reason: "old", added: "2026-12-05" }],
  thresholds: {},
  root: process.cwd(),
  baseRef: "",
  labelApproved: false,
  upstream: ["success"],
  scoped: scopedEntryFilter({ ranChecks, scope: staleScope })
});
if (scopedStale.stale.length !== 1 || scopedStale.stale[0].page !== "/pricing/") {
  throw new Error(`scoped stale must flag only the changed page of a check that ran: ${JSON.stringify(scopedStale.stale)}`);
}
if (scopedStale.ok) throw new Error("a stale entry on a changed page must fail the gate");
const unscopedStale = evaluateBaseline({
  results: [],
  baseline: [staleEntry("/about/")],
  thresholds: {},
  root: process.cwd(),
  baseRef: "",
  labelApproved: false,
  upstream: ["success"]
});
if (!unscopedStale.stale.length) throw new Error("the full run must still flag every stale entry");
const scopedNew = evaluateBaseline({
  results: [onChanged],
  baseline: [staleEntry("/about/")],
  thresholds: { "T-01": { level: "block" } },
  root: process.cwd(),
  baseRef: "",
  labelApproved: false,
  upstream: ["success"],
  scoped: scopedEntryFilter({ ranChecks: new Set(["T-01"]), scope: staleScope })
});
if (scopedNew.ok || scopedNew.unmatched.length !== 1 || scopedNew.stale.length) {
  throw new Error("a new failure on a changed page must fail and must not make an out-of-scope entry stale");
}

/* PR gate: changed stylesheets. */
const cssRoot = fs.mkdtempSync(path.join(os.tmpdir(), "qa-css-"));
fs.mkdirSync(path.join(cssRoot, "assets/img"), { recursive: true });
fs.writeFileSync(path.join(cssRoot, "assets/img/logo.svg"), "<svg></svg>");
fs.writeFileSync(path.join(cssRoot, "assets/site.css"), `.a{background:url("img/logo.svg")} .b{background:url(/assets/img/logo.svg?v=2)} .c{background:url(data:image/svg+xml;base64,AAA)} .d{background:url(https://example.com/x.png)} .e{background:url(img/gone.svg)} .f{background:url("../assets/img/logo.svg")}`);
const cssRows = cssUrlFindings(cssRoot, "assets/site.css", fs.readFileSync(path.join(cssRoot, "assets/site.css"), "utf8"));
fs.rmSync(cssRoot, { recursive: true, force: true });
if (cssRows.length !== 1 || cssRows[0].id !== "A-02" || cssRows[0].page !== "/assets/site.css" || cssRows[0].selector !== "assets/site.css" || cssRows[0].key !== "A-02|/assets/site.css|assets/site.css|missing /assets/img/gone.svg" || !cssRows[0].detail.includes("img/gone.svg")) {
  throw new Error(`CSS url check: ${JSON.stringify(cssRows)}`);
}
/* A root-relative asset ref must produce the row the full run produces, or a nightly baseline entry could never match the PR row. */
const keyRoot = fs.mkdtempSync(path.join(os.tmpdir(), "qa-css-key-"));
fs.mkdirSync(path.join(keyRoot, "assets/img"), { recursive: true });
fs.writeFileSync(path.join(keyRoot, "assets/img/empty.svg"), "");
fs.writeFileSync(path.join(keyRoot, "assets/site.css"), ".x{background:url(/assets/img/gone.svg)} .y{background:url(/assets/img/empty.svg)}");
const fullCssRows = (await runA02({ root: keyRoot, pages: [], texts: [] })).filter((row) => row.page === "/assets/site.css");
const prCssRows = cssUrlFindings(keyRoot, "assets/site.css", fs.readFileSync(path.join(keyRoot, "assets/site.css"), "utf8"));
fs.rmSync(keyRoot, { recursive: true, force: true });
if (fullCssRows.length !== 2 || prCssRows.map((row) => row.key).join("|") !== fullCssRows.map((row) => row.key).join("|")) {
  throw new Error(`PR CSS rows must match the full run: ${JSON.stringify({ fullCssRows, prCssRows })}`);
}
const tokenRows = cssTokenFindings("assets/site.css", ":root{--bg:#F4F1EA;--paper:#FFFFFF;--line:#DDDDE2;--dark:#141311;--on-dark:#FAF9F6}");
if (tokenRows.length !== 1 || tokenRows[0].id !== "L-19" || tokenRows[0].page !== "/assets/site.css" || !tokenRows[0].detail.includes("#F4F1EA")) {
  throw new Error(`CSS token check: ${JSON.stringify(tokenRows)}`);
}
if (cssTokenFindings("assets/site.css", ":root{--bg:#FAF9F6;--paper:#FFFFFF;--line:#DDDDE2;--dark:#141311;--on-dark:#FAF9F6}").length) {
  throw new Error("exact tokens must not be flagged");
}

/* Nightly digest. */
const digest = buildDigest({
  evaluation: {
    ok: false,
    problems: ["1 new failure(s) not in the baseline"],
    unmatched: [hit({ id: "T-01", page: "/pricing/", fingerprint: "cjk", detail: "x".repeat(400) })],
    stale: [{ check: "A-06", page: "/about/", key: "A-06|/about/|x", reason: "gone" }],
    findings: 1,
    baselined: 0
  },
  totals: { static: { rows: 10, fail: 2, warn: 1 }, visual: null, functional: { rows: 3, fail: 0, warn: 0 } },
  date: "2026-12-13 19:00 UTC",
  sha: "abc1234",
  elapsed: "12m",
  runUrl: "https://github.com/o/r/actions/runs/1",
  artifactUrl: "https://github.com/o/r/actions/runs/1#artifacts"
});
for (const needle of ["# QA nightly report — 2026-12-13 19:00 UTC (abc1234)", "New failures vs baseline: 1", "Stale baseline entries: 1", "can be deleted", "refresh_baseline=true", "https://github.com/o/r/actions/runs/1"]) {
  if (!digest.includes(needle)) throw new Error(`nightly digest is missing “${needle}”`);
}
if (digest.includes("x".repeat(201))) throw new Error("nightly digest must truncate long details");
if (truncateBody("y".repeat(70000)).length > 60000) throw new Error("issue body must stay under 60000 characters");
if (truncateBody("short").length !== 5) throw new Error("a short body must not be truncated");

const manifestPaths = assetPathsInStrings('const a = "/site.webmanifest"; const b = "/media/clip.webm"; const c = "/data/x.json?v=1";');
if (manifestPaths.includes("/site.webm")) throw new Error("site.webmanifest must not be read as a /site.webm asset");
if (!manifestPaths.includes("/media/clip.webm")) throw new Error("a real .webm asset must still be found");
const knownLines = knownSection({ ...knownFrom([{ check: "T-01", page: "/a/", key: "k" }, { check: "L-16", page: "/b/", key: "x", reason: "color-contrast" }, { check: "A-01", page: "/c/", key: "gone" }], [{ check: "A-01", page: "/c/", key: "gone" }]), cjk: ["/guide/"] }).join("\n");
if (!/T-01 findings[^\n]*: 1/.test(knownLines) || !/L-16 axe color-contrast\): 1/.test(knownLines) || !knownLines.includes("/guide/") || /A-01/.test(knownLines)) throw new Error("known-defects section: " + knownLines);
console.log("qa self-test passed");
