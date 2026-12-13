/** Pure helpers for the PR gate: what a pull request changed and which findings are in scope. */

/** Same skip rules as walkFiles in lib/dom.mjs, so a path is a site file only when the site loader sees it. */
const SKIP_DIRS = new Set([".git", "node_modules", ".work", "qa", "out"]);

function normalizeRel(value) {
  return String(value || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "");
}

function inSite(rel) {
  const parts = rel.split("/");
  const file = parts.pop();
  if (!file || file.startsWith(".")) return false;
  return parts.every((part) => part && !part.startsWith(".") && !SKIP_DIRS.has(part));
}

export function isSitePage(rel) {
  return rel.endsWith(".html") && inSite(rel);
}

export function isSiteCss(rel) {
  return rel.endsWith(".css") && inSite(rel);
}

export function isSiteJs(rel) {
  return /\.(?:js|mjs)$/.test(rel) && inSite(rel);
}

export function isSiteText(rel) {
  return (rel.endsWith(".md") || rel.endsWith(".txt") || rel.endsWith(".xml")) && inSite(rel);
}

/** `git diff --name-only` output, one repository-relative path per line. */
export function parseNameOnly(text) {
  return String(text || "")
    .split("\n")
    .map(normalizeRel)
    .filter(Boolean);
}

/** Split a changed-file list into what the PR gate scans and what it only reports. */
export function classifyChanges(files) {
  const out = { pages: [], cssFiles: [], jsFiles: [], texts: [], qaOrConfigChanged: false, other: [] };
  for (const raw of files || []) {
    const rel = normalizeRel(raw);
    if (!rel) continue;
    if (/^(?:qa|data|scripts)\//.test(rel) || rel.startsWith(".github/workflows/")) out.qaOrConfigChanged = true;
    if (isSitePage(rel)) out.pages.push(rel);
    else if (isSiteCss(rel)) out.cssFiles.push(rel);
    else if (isSiteJs(rel)) out.jsFiles.push(rel);
    else if (isSiteText(rel)) out.texts.push(rel);
    else out.other.push(rel);
  }
  for (const key of ["pages", "cssFiles", "jsFiles", "texts", "other"]) out[key].sort();
  return out;
}

/**
 * Keep a finding for a PR run.
 * - a finding on a changed page is kept;
 * - a finding with no page is kept (infrastructure warnings such as "Vale is not installed");
 * - anything else (texts, sitemap.xml, llms.txt, assets) goes through scope.siteRow.
 */
export function keepFinding(row, scope) {
  const changedPages = scope?.changedPages || new Set();
  if (changedPages.has(row.page)) return true;
  if (!row.page) return true;
  return typeof scope?.siteRow === "function" ? scope.siteRow(row) === true : false;
}

export function scopeFindings(rows, scope) {
  return (rows || []).filter((row) => keepFinding(row, scope));
}

/** Baseline entries follow the same scope as the findings of the run that produced them. */
export function scopedEntryFilter({ ranChecks, scope }) {
  return (entry) => ranChecks.has(entry.check) && keepFinding({ id: entry.check, page: entry.page }, scope);
}
