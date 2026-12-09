#!/usr/bin/env node
/**
 * Scan public English HTML for dead internal links, missing meta,
 * leftover Chinese characters, and banned marketing phrases.
 *
 *   node scripts/audit-site.mjs [--root DIR]
 *   node scripts/audit-site.mjs --self-test
 *
 * Exit 1 when a scan finds a hard error. --self-test exits 1 only
 * when the detector itself is wrong.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const BANNED = [
  { name: "coming soon", re: /coming soon/i },
  { name: "$799", re: /\$799/ },
  { name: "Otterly", re: /\bOtterly\b/i, competitor: true },
  { name: "Peec", re: /\bPeec\b/i, competitor: true },
  { name: "Scrunch", re: /\bScrunch\b/i, competitor: true },
  { name: "Profound", re: /\bProfound\b/i, competitor: true },
  { name: "AthenaHQ", re: /\bAthenaHQ\b/i, competitor: true },
  { name: "Relixir", re: /\bRelixir\b/i, competitor: true },
  { name: "Evertune", re: /\bEvertune\b/i, competitor: true },
  { name: "Bluefish", re: /\bBluefish\b/i, competitor: true }
];

/* Dated competitor comparisons may name vendors. Every other page must not. */
export function competitorAllowed(rel) {
  const norm = String(rel || "").split(path.sep).join("/");
  if (norm === "llms.txt") return true;
  if (norm.startsWith("compare/")) return true;
  if (norm.startsWith("guides/best-ai-visibility-tools/")) return true;
  return false;
}
const CJK = /[\u3400-\u9fff]/;
const SKIP_DIR = new Set([".git", "node_modules", ".work"]);

export function walkHtml(root) {
  const out = [];
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIR.has(entry.name) || entry.name.startsWith("_")) continue;
        stack.push(full);
      } else if (entry.isFile() && entry.name.endsWith(".html")) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

function attrs(tag) {
  const found = {};
  const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = re.exec(tag))) {
    found[match[1].toLowerCase()] = match[2] ?? match[3] ?? "";
  }
  return found;
}

function hasMeta(html, key, value) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  return tags.some((tag) => {
    const bag = attrs(tag);
    const hit = (bag[key] || "").toLowerCase() === value;
    return hit && (bag.content || "").trim().length > 0;
  });
}

function hasCanonical(html) {
  const tags = html.match(/<link\b[^>]*>/gi) || [];
  return tags.some((tag) => {
    const bag = attrs(tag);
    return (bag.rel || "").toLowerCase().split(/\s+/).includes("canonical")
      && (bag.href || "").trim().length > 0;
  });
}

function isEnglish(html) {
  const tag = html.match(/<html\b[^>]*>/i);
  if (!tag) return true;
  const lang = (attrs(tag[0]).lang || "").toLowerCase();
  if (!lang) return true;
  return lang.startsWith("en");
}

function linksIn(html) {
  const withoutNotes = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ");
  const found = [];
  const re = /\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match;
  while ((match = re.exec(withoutNotes))) {
    found.push((match[1] ?? match[2] ?? "").trim());
  }
  return found;
}

function classify(root, fromFile, raw) {
  if (!raw || raw.startsWith("#")) return null;
  if (/^(mailto:|tel:|javascript:|data:)/i.test(raw)) return null;
  const bare = raw.split("#")[0].split("?")[0];
  if (!bare) return null;
  let sitePath = null;
  if (/^https?:\/\/(?:www\.)?citmark\.com(?::\d+)?/i.test(bare)) {
    try {
      sitePath = new URL(bare).pathname;
    } catch {
      return { kind: "dead", target: raw, why: "unreadable citmark url" };
    }
  } else if (/^\/\//.test(bare)) {
    return { kind: "external", target: raw };
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(bare)) {
    return { kind: "external", target: raw };
  } else if (bare.startsWith("/")) {
    sitePath = bare;
  } else {
    const relDir = path.posix.dirname(
      path.relative(root, fromFile).split(path.sep).join("/")
    );
    sitePath = path.posix.normalize(path.posix.join("/", relDir, bare));
  }
  if (sitePath.includes("..")) {
    return { kind: "dead", target: raw, why: "path escapes the site" };
  }
  return { kind: "internal", target: raw, sitePath };
}

export function fileExists(root, sitePath) {
  let rel = sitePath || "/";
  try {
    rel = decodeURIComponent(rel);
  } catch {
    return false;
  }
  rel = rel.replace(/^\/+/, "");
  if (rel.endsWith("/")) rel = rel.slice(0, -1);
  const candidates = rel
    ? [rel, `${rel}.html`, path.join(rel, "index.html")]
    : ["index.html"];
  return candidates.some((candidate) => {
    const full = path.join(root, candidate);
    try {
      return fs.statSync(full).isFile();
    } catch {
      return false;
    }
  });
}

export function audit(root) {
  const files = walkHtml(root);
  const report = {
    files: files.length,
    deadLinks: [],
    missingMeta: [],
    chinese: [],
    banned: [],
    external: 0
  };
  for (const file of files) {
    const html = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file).split(path.sep).join("/");
    const missing = [];
    if (!hasMeta(html, "name", "description")) missing.push("meta description");
    if (!hasCanonical(html)) missing.push("canonical");
    if (!hasMeta(html, "property", "og:image") && !hasMeta(html, "name", "og:image")) {
      missing.push("og:image");
    }
    if (missing.length) report.missingMeta.push({ file: rel, missing });
    if (isEnglish(html)) {
      const hit = html.match(CJK);
      if (hit) report.chinese.push({ file: rel, sample: hit[0] });
    }
    for (const rule of BANNED) {
      if (rule.competitor && competitorAllowed(rel)) continue;
      if (rule.re.test(html)) report.banned.push({ file: rel, rule: rule.name });
    }
    const seen = new Set();
    for (const raw of linksIn(html)) {
      const item = classify(root, file, raw);
      if (!item || seen.has(raw)) continue;
      seen.add(raw);
      if (item.kind === "external") {
        report.external += 1;
        continue;
      }
      if (item.kind === "dead" || !fileExists(root, item.sitePath)) {
        report.deadLinks.push({ file: rel, target: raw });
      }
    }
  }
  report.hard = report.deadLinks.length
    + report.missingMeta.length
    + report.chinese.length
    + report.banned.length;
  return report;
}

function sample(rows, render) {
  return rows.slice(0, 12).map(render);
}

function printReport(report) {
  const lines = [
    `Scanned HTML files: ${report.files}`,
    `Hard errors: ${report.hard}`,
    `Dead internal links: ${report.deadLinks.length}`,
    `Pages missing description, canonical, or og:image: ${report.missingMeta.length}`,
    `English pages with Chinese characters: ${report.chinese.length}`,
    `Banned phrase hits: ${report.banned.length}`,
    `External links left unchecked: ${report.external}`
  ];
  for (const row of sample(report.deadLinks, (item) => `dead ${item.file} -> ${item.target}`)) lines.push(row);
  for (const row of sample(report.missingMeta, (item) => `meta ${item.file}: ${item.missing.join(", ")}`)) lines.push(row);
  for (const row of sample(report.chinese, (item) => `chinese ${item.file}`)) lines.push(row);
  for (const row of sample(report.banned, (item) => `banned ${item.file}: ${item.rule}`)) lines.push(row);
  console.log(lines.join("\n"));
}

function selfTest() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "citmark-audit-"));
  const cleanDir = path.join(root, "clean");
  fs.mkdirSync(path.join(cleanDir, "about"), { recursive: true });
  const head = [
    '<meta name="description" content="A clean English page.">',
    '<link rel="canonical" href="https://citmark.com/about/">',
    '<meta property="og:image" content="https://citmark.com/og.jpg">'
  ].join("");
  fs.writeFileSync(path.join(cleanDir, "og.jpg"), "img");
  fs.writeFileSync(
    path.join(cleanDir, "about", "index.html"),
    `<!doctype html><html lang="en"><head>${head}</head><body><a href="/">Home</a></body></html>`
  );
  fs.writeFileSync(
    path.join(cleanDir, "index.html"),
    `<!doctype html><html lang="en"><head>${head}</head><body><a href="/about/">About</a></body></html>`
  );
  const clean = audit(cleanDir);
  const dirtyDir = path.join(root, "dirty");
  fs.mkdirSync(dirtyDir);
  const mark = String.fromCodePoint(0x4e2d);
  fs.writeFileSync(
    path.join(dirtyDir, "index.html"),
    `<!doctype html><html lang="en"><head></head><body><a href="/missing/">x</a><p>coming soon ${mark} Peec $799</p></body></html>`
  );
  fs.mkdirSync(path.join(dirtyDir, "compare"), { recursive: true });
  fs.mkdirSync(path.join(dirtyDir, "guides", "best-ai-visibility-tools"), { recursive: true });
  fs.mkdirSync(path.join(dirtyDir, "about"), { recursive: true });
  const allowedHead = `<!doctype html><html lang="en"><head>${head}</head><body><p>Otterly Peec Scrunch Profound AthenaHQ</p></body></html>`;
  fs.writeFileSync(path.join(dirtyDir, "compare", "index.html"), allowedHead);
  fs.writeFileSync(path.join(dirtyDir, "guides", "best-ai-visibility-tools", "index.html"), allowedHead);
  fs.writeFileSync(
    path.join(dirtyDir, "about", "index.html"),
    `<!doctype html><html lang="en"><head>${head}</head><body><p>Otterly</p></body></html>`
  );
  fs.writeFileSync(path.join(dirtyDir, "llms.txt"), "Otterly Profound");
  fs.writeFileSync(path.join(dirtyDir, "compare", "otterly.md"), "Otterly");
  const dirty = audit(dirtyDir);
  const allowedFiles = new Set([
    "compare/index.html",
    "guides/best-ai-visibility-tools/index.html"
  ]);
  const ok = clean.hard === 0
    && dirty.deadLinks.length === 1
    && dirty.missingMeta.length === 1
    && dirty.chinese.length === 1
    && dirty.banned.length === 4
    && dirty.banned.some((item) => item.file === "about/index.html" && item.rule === "Otterly")
    && dirty.banned.some((item) => item.file === "index.html" && item.rule === "Peec")
    && dirty.banned.every((item) => !allowedFiles.has(item.file))
    && competitorAllowed("llms.txt")
    && competitorAllowed("compare/otterly.md")
    && competitorAllowed("compare/profound/index.html")
    && !competitorAllowed("about/index.html");
  fs.rmSync(root, { recursive: true, force: true });
  if (!ok) {
    console.error("self-test failed");
    console.error(JSON.stringify({ clean: clean.hard, dirty }, null, 2));
    process.exit(1);
  }
  console.log("self-test passed");
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    selfTest();
    return;
  }
  const flag = args.indexOf("--root");
  const root = path.resolve(flag >= 0 ? args[flag + 1] : process.cwd());
  const report = audit(root);
  printReport(report);
  process.exit(report.hard > 0 ? 1 : 0);
}

const invoked = process.argv[1]
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invoked) main();
