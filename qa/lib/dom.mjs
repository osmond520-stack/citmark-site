import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const SKIP_DIR = new Set([".git", "node_modules", ".work", "qa", "out"]);

export function walkFiles(root, pred) {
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
        if (SKIP_DIR.has(entry.name)) continue;
        stack.push(full);
      } else if (entry.isFile() && pred(entry.name, full)) out.push(full);
    }
  }
  return out.sort();
}

export function relPath(root, file) {
  return path.relative(root, file).split(path.sep).join("/");
}

export function urlFor(rel) {
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return `/${rel.slice(0, -"index.html".length)}`;
  return `/${rel}`;
}

export function stripComments(html) {
  return String(html || "").replace(/<!--[\s\S]*?-->/g, " ");
}

export function visibleBlocks($) {
  const copy = cheerio.load($.html() || "", { decodeEntities: false });
  copy("script, style, template, noscript").remove();
  const blocks = [];
  copy("h1, h2, h3, h4, h5, h6, p, li, button, a, label, figcaption, blockquote, td, th, dd, dt, summary").each((_, el) => {
    const $el = copy(el);
    const text = $el.text().replace(/\s+/g, " ").trim();
    if (!text) return;
    const parentText = $el.parent().text().replace(/\s+/g, " ").trim();
    if (parentText === text && $el.parent().is("h1, h2, h3, h4, h5, h6, p, li, button, a, label, td, th")) return;
    const tag = (el.tagName || el.name || "").toLowerCase();
    const id = el.attribs?.id ? `#${el.attribs.id}` : "";
    const cls = String(el.attribs?.class || "").split(/\s+/).filter(Boolean)[0];
    const selector = id || (cls ? `${tag}.${cls}` : tag);
    blocks.push({ selector, tag, text });
  });
  return blocks;
}

export function hiddenText($) {
  const copy = cheerio.load($.html() || "", { decodeEntities: false });
  copy("script, style").remove();
  return copy.text().replace(/\s+/g, " ").trim();
}

export function jsStrings(source) {
  const text = String(source || "");
  const out = [];
  const n = text.length;
  for (let i = 0; i < n; i += 1) {
    const quote = text[i];
    if (quote !== "\"" && quote !== "'" && quote !== "`") continue;
    let body = "";
    let j = i + 1;
    const limit = Math.min(n, i + 501);
    for (; j < limit; j += 1) {
      const char = text[j];
      if (char === "\\") {
        j += 1;
        continue;
      }
      if (char === quote) break;
      body += char;
    }
    if (j < n && text[j] === quote && body.trim()) out.push(body);
    i = j;
  }
  return out;
}

export function assetPathsInStrings(source) {
  const found = [];
  for (const body of jsStrings(source)) {
    const re = /(?<!\.)(\/(?:[^"'`\\\s])+?\.(?:mp3|mp4|webm|png|jpe?g|webp|svg|woff2|json|css|js|pdf|txt)(?![A-Za-z0-9_]))/gi;
    let match;
    while ((match = re.exec(body))) found.push(match[1]);
  }
  return found;
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
