#!/usr/bin/env node
/* Stamp /assets/*.css and /assets/*.js URLs with ?v=<md5>.
   Re-run after editing any of those files so HTML cannot keep a stale URL:
     node scripts/stamp-assets.mjs
   Idempotent: an existing ?v= is replaced with the current file hash. */
import crypto from "crypto";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ASSET_RE = /((?:href|src)\s*=\s*["'])(\/assets\/[^"'?#\s]+\.(?:css|js))(?:\?v=[0-9a-fA-F]+)?(["'])/g;

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === ".git" || ent.name === "node_modules") continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

function hashFile(file) {
  return crypto.createHash("md5").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
}

const assetDir = path.join(ROOT, "assets");
const hashes = new Map();
for (const file of walk(assetDir)) {
  if (!/\.(css|js)$/.test(file)) continue;
  const rel = "/" + path.relative(ROOT, file).split(path.sep).join("/");
  hashes.set(rel, hashFile(file));
}

const targets = walk(ROOT).filter((file) => /\.(html|mjs)$/.test(file));
const missing = new Set();
let filesChanged = 0;
let urlsStamped = 0;

for (const file of targets) {
  const before = fs.readFileSync(file, "utf8");
  const after = before.replace(ASSET_RE, (full, pre, url, post) => {
    const hash = hashes.get(url);
    if (!hash) {
      missing.add(url);
      return full;
    }
    urlsStamped += 1;
    return `${pre}${url}?v=${hash}${post}`;
  });
  if (after !== before) {
    fs.writeFileSync(file, after);
    filesChanged += 1;
  }
}

const bare = [];
for (const file of targets.filter((f) => f.endsWith(".html"))) {
  const text = fs.readFileSync(file, "utf8");
  const found = text.match(/(?:href|src)\s*=\s*["']\/assets\/[^"'?#\s]+\.(?:css|js)["']/g);
  if (found) bare.push(`${path.relative(ROOT, file)}: ${found.join(", ")}`);
}

console.log(`assets ${hashes.size}, files rewritten ${filesChanged}, urls stamped ${urlsStamped}`);
if (missing.size) {
  console.error("unhashed asset URLs:");
  for (const url of missing) console.error("  " + url);
  process.exit(1);
}
if (bare.length) {
  console.error("HTML still loads an unversioned /assets css or js file:");
  for (const line of bare) console.error("  " + line);
  process.exit(1);
}
