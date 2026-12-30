/** PR gate: run the static checks over the files a pull request changed, nothing else. */
import fs from "node:fs";
import path from "node:path";
import { classifyChanges, scopeFindings } from "./changed.mjs";
import { loadSite } from "./site.mjs";
import { runStatic } from "./static-runner.mjs";
import { cssUrlFindings } from "../checks/static/a-checks.mjs";
import { cssTokenFindings } from "../checks/static/l19-bg.mjs";

/** Every static check the PR gate runs. A-03 and A-05 are network checks and stay in the nightly. */
export const PR_CHECK_IDS = [
  "A-01", "A-02", "A-04", "A-06", "A-07",
  "T-01", "T-02", "T-03", "T-04", "T-05", "T-06", "T-07", "T-08", "T-09",
  "F-01", "F-02", "F-03", "F-04", "F-05", "F-06", "F-07", "F-08",
  "L-19"
];

/** Checks whose findings have no page at all: they run only when their own input files changed. */
const SITE_ONLY_INPUTS = {
  "A-07": ["llms.txt", "data/facts.json"],
  "F-01": ["data/facts.json", "data/facts.schema.json"]
};

/** Extra inputs that put a page-less finding of a check in scope even when its own file is untouched. */
const SITE_INPUTS = {
  "A-01": { "/": ["sitemap.xml"] },
  "A-07": { "*": ["data/facts.json"] },
  "F-01": { "*": ["data/facts.schema.json"] }
};

export function prCheckIds(changedFiles) {
  return PR_CHECK_IDS.filter((id) => {
    const inputs = SITE_ONLY_INPUTS[id];
    return !inputs || inputs.some((file) => changedFiles.has(file));
  });
}

/** A finding that is not on a page is in scope when its own file changed, or when the check says so. */
export function siteRowAllowed(row, changedFiles) {
  const rel = String(row.page || "").replace(/^\/+/, "");
  // PR gate lists changed JS and does not scan it (skipAssetFileScan). A
  // baseline row on that script must not become stale just because the file changed.
  if (rel && /\.(?:js|mjs)$/.test(rel)) return false;
  if (rel && changedFiles.has(rel)) return true;
  const map = SITE_INPUTS[row.id];
  if (!map) return false;
  const inputs = map[row.page] || map["*"] || [];
  return inputs.some((file) => changedFiles.has(file));
}

/** Changed stylesheets: url(...) targets must exist (A-02) and declared tokens must be exact (L-19). */
export function prAssetFindings({ root, cssFiles }) {
  const results = [];
  for (const rel of cssFiles || []) {
    let text = "";
    try {
      text = fs.readFileSync(path.join(root, rel), "utf8");
    } catch {
      continue;
    }
    results.push(...cssUrlFindings(root, rel, text));
    if (rel.startsWith("assets/")) results.push(...cssTokenFindings(rel, text));
  }
  return results;
}

export async function runPrSuite(ctx) {
  const changedFiles = new Set(ctx.changedFiles || []);
  const changed = classifyChanges([...changedFiles]);
  const site = ctx.site || loadSite(ctx.root);
  const pageRels = new Set(changed.pages);
  const textRels = new Set(changed.texts);
  const scopedSite = {
    root: site.root,
    pages: site.pages.filter((page) => pageRels.has(page.rel)),
    texts: site.texts.filter((item) => textRels.has(item.rel)),
    allPages: site.pages,
    allTexts: site.texts
  };
  const ids = prCheckIds(changedFiles);
  const rows = await runStatic({
    ...ctx,
    site: scopedSite,
    changedFiles,
    skipAssetFileScan: true,
    discoverPending: false
  }, "", ids);
  const all = [...rows, ...prAssetFindings({ root: ctx.root, cssFiles: changed.cssFiles })];
  const scope = {
    changedPages: new Set(scopedSite.pages.map((page) => page.url)),
    siteRow: (row) => siteRowAllowed(row, changedFiles)
  };
  return {
    results: scopeFindings(all, scope),
    changed,
    scope,
    ids,
    checkedPages: scopedSite.pages.map((page) => page.url)
  };
}
