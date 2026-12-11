import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSite } from "../lib/site.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, "../.."));
const KEY = new Set([
  "/",
  "/pricing/",
  "/diagnosis/",
  "/free-snapshot/",
  "/product/",
  "/product/monitoring/",
  "/product/win-citations/",
  "/product/fix-a-bad-mention/",
  "/product/ai-readiness/",
  "/sample-report/",
  "/compare/",
  "/compare/otterly/",
  "/compare/profound/",
  "/compare/peec/",
  "/compare/scrunch/",
  "/faq/",
  "/signup/",
  "/contact/",
  "/tools/",
  "/about/",
  "/tools/ai-crawler-robots-checker/",
  "/tools/faq-schema-generator/"
]);
const CTA = {
  "/": ["form[data-source='hero'] button[type='submit']"],
  "/free-snapshot/": ["#submitBtn"],
  "/diagnosis/": ["#buy-hero button[type='submit']"],
  "/pricing/": [".ladder .rung[data-tier='diagnosis'] a.btn"],
  "/product/": [".a-cta a.btn"],
  "/product/monitoring/": ["a.btn"],
  "/product/win-citations/": ["a.btn"],
  "/product/fix-a-bad-mention/": ["a.btn"],
  "/product/ai-readiness/": ["a.btn"],
  "/sample-report/": ["#play-btn"],
  "/signup/": ["button[type='submit'], #authCardGoogleBtn"],
  "/contact/": ["form button[type='submit'], a[href^='mailto:']"],
  "/tools/": ["#snapForm button[type='submit'], #submitBtn"],
  "/faq/": ["a.btn"],
  "/about/": ["a.btn"]
};

const site = loadSite(root);
const pages = site.pages
  .filter((page) => !page.isTemplate)
  .map((page) => ({
    path: page.url,
    file: page.rel,
    key: KEY.has(page.url),
    indexable: !page.noindex,
    snapshotIdAllowed: page.url === "/",
    primaryCta: CTA[page.url] || [],
    alignExceptions: [],
    components: page.url === "/" ? [".hero"] : []
  }));
const file = path.join(root, "qa/pages.json");
fs.writeFileSync(file, `${JSON.stringify({ pages }, null, 2)}\n`);
console.log(`wrote ${pages.length} pages to ${file}`);
