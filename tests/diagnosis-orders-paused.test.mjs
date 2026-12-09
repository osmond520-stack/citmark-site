import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const html = readFileSync(join(root, "diagnosis/index.html"), "utf8");
const withoutCode = html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");

assert.equal(
  withoutCode.includes("Orders paused"),
  false,
  "the paused banner is not in the default page text"
);
assert.equal(html.includes('q.has("paused")'), false);
assert.equal(html.includes("__citmarkOrdersPaused"), false);
assert.equal(html.includes('name="citmark-orders"'), false);
assert.equal(html.includes("data-orders"), false);
assert.match(html, /resp\.status === 422\) \{\s*applyPaused\(\)/);
assert.match(html, /Orders paused — queue full/);
