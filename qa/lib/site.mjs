import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import { relPath, urlFor, visibleBlocks, walkFiles } from "./dom.mjs";

export function loadSite(root) {
  const files = walkFiles(root, (name) => name.endsWith(".html"));
  const pages = files.map((file) => {
    const rel = relPath(root, file);
    const html = fs.readFileSync(file, "utf8");
    const $ = cheerio.load(html, { decodeEntities: false });
    const lang = ($("html").attr("lang") || "").trim();
    const blocks = visibleBlocks($);
    return {
      file,
      rel,
      url: urlFor(rel),
      html,
      $,
      lang,
      isZh: /^zh/i.test(lang),
      isTemplate: rel.startsWith("_templates/"),
      blocks,
      robots: ($('meta[name="robots"]').attr("content") || "").toLowerCase(),
      noindex: /noindex/i.test($('meta[name="robots"]').attr("content") || "")
    };
  });
  const textFiles = walkFiles(root, (name) => name.endsWith(".md") || name === "llms.txt" || name.endsWith(".txt") || name.endsWith(".xml"));
  const texts = textFiles
    .map((file) => ({ file, rel: relPath(root, file), text: fs.readFileSync(file, "utf8") }))
    .filter((item) => !item.rel.startsWith("qa/") && item.rel !== "llms.txt" ? true : true);
  return { root, pages, texts };
}

export function readConfig(root, rel) {
  const file = path.join(root, rel);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
