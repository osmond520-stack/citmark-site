#!/usr/bin/env node
import { selfTestL19 } from "../checks/static/l19-bg.mjs";
import { selfTestT } from "../checks/static/t-checks.mjs";
import { selfTestF } from "../checks/static/f-checks.mjs";
import { selfTestA } from "../checks/static/a-checks.mjs";
import { evaluateBaseline, hasBaselineLabel } from "../lib/baseline.mjs";
import { hit } from "../lib/result.mjs";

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
console.log("qa self-test passed");
