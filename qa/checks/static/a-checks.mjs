import fs from "node:fs";
import path from "node:path";
import { hit } from "../../lib/result.mjs";
import { assetPathsInStrings, relPath, stripComments, urlFor, walkFiles } from "../../lib/dom.mjs";
import { resolveSiteFile } from "../../lib/server.mjs";
import { audit } from "../../../scripts/audit-site.mjs";

const ASSET_EXT = /\.(?:mp3|mp4|webm|png|jpe?g|webp|svg|woff2|json|css|js|pdf|txt)$/i;
const MUST_NOINDEX = ["/success/", "/activate/", "/reset-password/", "/login/", "/dashboard/", "/r/"];

async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      out[index] = await fn(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

function pageUrl(page) {
  return page.url;
}

function shrink(html) {
  return String(html)
    .replace(/data:[^"'\s)]{80,}/g, "data:")
    .replace(/"[^"]{4000,}"/g, '""')
    .replace(/'[^']{4000,}'/g, "''");
}

function collectRefs(html) {
  const clean = shrink(stripComments(html));
  const refs = [];
  const attr = /\b(?:href|src|action|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match;
  while ((match = attr.exec(clean))) refs.push((match[1] ?? match[2] ?? "").trim());
  const images = /<meta\b[^>]*(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["'][^>]*>/gi;
  while ((match = images.exec(clean))) {
    const content = match[0].match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (content) refs.push((content[1] ?? content[2] ?? "").trim());
  }
  const srcset = /\bsrcset\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  while ((match = srcset.exec(clean))) {
    for (const part of (match[1] ?? match[2] ?? "").split(",")) {
      refs.push(part.trim().split(/\s+/)[0]);
    }
  }
  const cssUrl = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]{1,200}))\s*\)/gi;
  while ((match = cssUrl.exec(clean))) refs.push((match[1] ?? match[2] ?? match[3] ?? "").trim());
  return refs;
}

function isSkippable(raw) {
  if (!raw) return true;
  if (raw.startsWith("#") || raw.startsWith("data:") || raw.startsWith("mailto:") || raw.startsWith("tel:") || raw.startsWith("javascript:")) return true;
  return false;
}

export function classifyRef(raw) {
  if (isSkippable(raw)) return null;
  const bare = raw.split("#")[0].split("?")[0];
  const hash = raw.includes("#") ? raw.split("#").slice(1)[0] : "";
  if (!bare && hash) return { kind: "anchor", hash, raw };
  if (/^https?:\/\/(?:www\.)?citmark\.com(?::\d+)?/i.test(bare)) {
    const url = new URL(bare);
    return { kind: "internal", path: url.pathname || "/", hash, raw };
  }
  if (/^https?:\/\//i.test(bare) || bare.startsWith("//")) return { kind: "external", raw: bare.startsWith("//") ? `https:${bare}` : bare };
  if (/^[a-z][a-z0-9+.-]*:/i.test(bare)) return { kind: "external", raw: bare };
  if (bare.startsWith("/")) return { kind: "internal", path: bare, hash, raw };
  return { kind: "relative", path: bare, hash, raw };
}

function resolveRelative(fromUrl, rel) {
  const base = fromUrl.endsWith("/") ? fromUrl : fromUrl.replace(/[^/]+$/, "");
  const joined = path.posix.normalize(path.posix.join(base, rel));
  return joined.startsWith("/") ? joined : `/${joined}`;
}

export async function runA01(ctx) {
  const results = [];
  const seen = new Set();
  const queue = [];
  function add(page, raw, fromUrl) {
    const item = classifyRef(raw);
    if (!item) {
      if (raw?.startsWith("#")) queue.push({ page, kind: "anchor-local", path: fromUrl, hash: raw.slice(1), raw });
      return;
    }
    if (item.kind === "external") return;
    if (item.kind === "relative") item.path = resolveRelative(fromUrl, item.path);
    if (item.kind === "anchor") {
      queue.push({ page, kind: "anchor-local", path: fromUrl, hash: item.hash, raw });
      return;
    }
    const key = `${item.path}|${item.hash || ""}`;
    queue.push({ page, kind: "internal", path: item.path, hash: item.hash, raw, dedupe: key });
  }
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    for (const raw of collectRefs(page.html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " "))) add(page.url, raw, page.url);
  }
  const sitemap = ctx.texts.find((item) => item.rel === "sitemap.xml");
  if (sitemap) {
    for (const match of sitemap.text.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)) add("/", match[1].trim(), "/");
  }
  const llms = ctx.texts.find((item) => item.rel === "llms.txt");
  if (llms) {
    for (const match of llms.text.matchAll(/https?:\/\/[^\s)]+/gi)) add("/llms.txt", match[0], "/");
  }
  const internal = [];
  for (const item of queue) {
    if (item.kind !== "internal") continue;
    if (seen.has(item.dedupe)) continue;
    seen.add(item.dedupe);
    internal.push(item);
  }
  const checked = await pool(internal, 12, async (item) => {
    const status = await fetchStatus(ctx, item.path);
    return { item, status };
  });
  for (const { item, status } of checked) {
    if (status >= 200 && status < 400) continue;
    results.push(hit({
      id: "A-01",
      page: item.page,
      selector: item.raw,
      fingerprint: `dead ${item.path}`,
      detail: `${item.raw} returned ${status}`,
      evidence: `GET ${item.path} → ${status}`
    }));
  }
  ctx.anchors = queue.filter((item) => item.hash);
  const legacy = audit(ctx.root);
  for (const dead of legacy.deadLinks) {
    const page = urlFor(dead.file);
    const fingerprint = `dead ${dead.target}`;
    if (results.some((row) => row.page === page && row.key.includes(fingerprint.replace(/\s+/g, " ").toLowerCase().slice(0, 40)))) continue;
    results.push(hit({
      id: "A-01",
      page,
      selector: dead.target,
      fingerprint,
      detail: `audit dead link ${dead.file} -> ${dead.target}`,
      evidence: "scripts/audit-site.mjs"
    }));
  }
  ctx.audit = legacy;
  return results;
}

async function fetchStatus(ctx, sitePath) {
  const url = new URL(sitePath || "/", ctx.baseUrl);
  try {
    const response = await fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(8000) });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return response.status;
      const next = new URL(location, url);
      if (next.origin !== url.origin) return response.status;
      const second = await fetch(next, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(8000) });
      return second.status;
    }
    return response.status;
  } catch {
    return 0;
  }
}

/** url(...) targets in a stylesheet that must exist on disk: relative or root-relative, never data: or http. */
export function cssUrlTargets(text) {
  const out = [];
  const re = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]{1,200}))\s*\)/gi;
  let match;
  while ((match = re.exec(String(text || "")))) {
    const raw = (match[1] ?? match[2] ?? match[3] ?? "").trim();
    if (!raw) continue;
    if (/^(?:data|http|https|mailto|tel|javascript|blob|about):/i.test(raw)) continue;
    if (raw.startsWith("//") || raw.startsWith("#")) continue;
    if (raw.includes("var(")) continue;
    out.push(raw);
  }
  return out;
}

/** A root-relative target stays exactly as written so the row is the row the full run produces; a relative one resolves against the stylesheet. */
export function resolveCssTarget(rel, target) {
  const clean = String(target || "").split("#")[0].split("?")[0].trim();
  if (!clean) return "";
  if (clean.startsWith("/")) return clean;
  return path.posix.join(path.posix.dirname(`/${rel}`), clean);
}

/** PR gate only: every url(...) target of a changed stylesheet must resolve to a file. */
export function cssUrlFindings(root, rel, text) {
  const results = [];
  const seen = new Set();
  for (const raw of cssUrlTargets(text)) {
    const target = resolveCssTarget(rel, raw);
    if (!target || seen.has(target)) continue;
    seen.add(target);
    const file = resolveSiteFile(root, target);
    let empty = false;
    if (file) {
      try {
        empty = fs.statSync(file).size === 0;
      } catch {
        empty = true;
      }
    }
    if (file && !empty) continue;
    results.push(hit({
      id: "A-02",
      page: `/${rel}`,
      selector: rel,
      fingerprint: `missing ${target}`,
      detail: file ? `${target} is empty` : `${target} is referenced but missing`,
      evidence: rel
    }));
  }
  return results;
}

export async function runA02(ctx) {
  const results = [];
  const seen = new Set();
  function miss(page, ref, source) {
    const clean = ref.split("?")[0].split("#")[0];
    if (!clean.startsWith("/") || !ASSET_EXT.test(clean)) return;
    const key = `${page}|${clean}`;
    if (seen.has(key)) return;
    seen.add(key);
    const file = resolveSiteFile(ctx.root, clean);
    let empty = false;
    if (file) {
      try {
        empty = fs.statSync(file).size === 0;
      } catch {
        empty = true;
      }
    }
    if (file && !empty) return;
    results.push(hit({
      id: "A-02",
      page,
      selector: source,
      fingerprint: `missing ${clean}`,
      detail: file ? `${clean} is empty` : `${clean} is referenced but missing`,
      evidence: source
    }));
  }
  for (const page of ctx.pages) {
    for (const raw of collectRefs(page.html)) {
      const item = classifyRef(raw);
      if (item?.kind === "internal") miss(page.url, item.path, raw);
    }
    for (const ref of assetPathsInStrings(page.html)) miss(page.url, ref, "inline script");
  }
  const scripts = ctx.skipAssetFileScan ? [] : walkFiles(ctx.root, (name) => name.endsWith(".js") || name.endsWith(".css") || name.endsWith(".mjs"));
  for (const file of scripts) {
    const rel = relPath(ctx.root, file);
    if (rel.startsWith("qa/")) continue;
    const text = fs.readFileSync(file, "utf8");
    const page = `/${rel}`;
    if (rel.endsWith(".css")) {
      for (const raw of collectRefs(text)) {
        const item = classifyRef(raw);
        if (item?.kind === "internal") miss(page, item.path, rel);
      }
    } else {
      for (const ref of assetPathsInStrings(text)) miss(page, ref, rel);
    }
  }
  return results;
}

export function sniff(buf, ext) {
  if (!buf || !buf.length) return false;
  if (ext === ".mp3") {
    const id3 = buf.slice(0, 3).toString("latin1") === "ID3";
    const frame = buf.length > 1 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    return (id3 || frame) && buf.length > 50 * 1024;
  }
  if (ext === ".png") return buf.length >= 8 && buf[0] === 0x89 && buf.toString("latin1", 1, 4) === "PNG";
  if (ext === ".jpg" || ext === ".jpeg") return buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8;
  if (ext === ".webp") return buf.length > 12 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP";
  if (ext === ".woff2") return buf.length > 4 && buf.toString("latin1", 0, 4) === "wOF2";
  if (ext === ".mp4" || ext === ".webm") {
    if (ext === ".webm") return buf.length > 4 && buf[0] === 0x1a && buf[1] === 0x45;
    return buf.length > 8 && buf.toString("latin1", 4, 8) === "ftyp";
  }
  if (ext === ".json") {
    JSON.parse(buf.toString("utf8"));
    return true;
  }
  if (ext === ".css" || ext === ".js" || ext === ".mjs") return buf.length > 0;
  return true;
}

export async function runA03(ctx) {
  const results = [];
  const refs = new Set();
  for (const page of ctx.pages) {
    for (const raw of collectRefs(page.html)) {
      const item = classifyRef(raw);
      if (item?.kind === "internal" && ASSET_EXT.test(item.path.split("?")[0])) refs.add(item.path.split("?")[0]);
    }
    for (const ref of assetPathsInStrings(page.html)) refs.add(ref.split("?")[0]);
  }
  for (const sitePath of refs) {
    const file = resolveSiteFile(ctx.root, sitePath);
    if (!file) continue;
    const ext = path.extname(file).toLowerCase();
    if (![".mp3", ".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp", ".woff2", ".json", ".css", ".js"].includes(ext)) continue;
    const buf = fs.readFileSync(file);
    let ok = true;
    try {
      ok = sniff(buf, ext);
    } catch {
      ok = false;
    }
    if (!ok) {
      results.push(hit({
        id: "A-03",
        page: sitePath,
        selector: ext,
        fingerprint: `magic ${sitePath}`,
        detail: `${sitePath} failed the local magic-byte check`,
        evidence: `${buf.length} bytes`
      }));
    }
  }
  return results;
}

export async function runA03Preview(ctx) {
  const base = ctx.previewUrl;
  if (!base) {
    return [hit({
      id: "A-03",
      status: "warn",
      page: "",
      fingerprint: "preview-unavailable",
      detail: "Deploy preview was not ready within 8 minutes; content-type recheck skipped",
      evidence: "preview-http"
    })];
  }
  const results = [];
  const samples = ["/og.jpg", "/assets/citmark.css", "/sitemap.xml", "/llms.txt"];
  for (const sitePath of samples) {
    try {
      const response = await fetch(new URL(sitePath, base), { method: "GET" });
      const type = (response.headers.get("content-type") || "").split(";")[0].trim();
      const ext = path.extname(sitePath);
      const expected = {
        ".jpg": /^image\//,
        ".css": /^text\/css$/,
        ".xml": /xml/,
        ".txt": /^text\/plain$/
      }[ext];
      if (response.status >= 400 || (expected && !expected.test(type))) {
        results.push(hit({
          id: "A-03",
          page: sitePath,
          fingerprint: `preview-type ${sitePath}`,
          detail: `${sitePath} on the preview returned ${response.status} ${type || "no content-type"}`,
          evidence: base
        }));
      }
    } catch (error) {
      results.push(hit({
        id: "A-03",
        status: "warn",
        page: sitePath,
        fingerprint: `preview-fetch ${sitePath}`,
        detail: `Preview request failed: ${error.message}`,
        evidence: base
      }));
    }
  }
  return results;
}

export async function runA04(ctx) {
  const results = [];
  const byUrl = new Map((ctx.allPages || ctx.pages).map((page) => [page.url, page]));
  const anchors = ctx.anchors || [];
  const seen = new Set();
  for (const item of anchors) {
    const page = byUrl.get(item.path) || byUrl.get(item.path.endsWith("/") ? item.path : `${item.path}/`);
    if (!item.hash) continue;
    const key = `${item.path}#${item.hash}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!page) {
      results.push(hit({
        id: "A-04",
        page: item.page,
        selector: `#${item.hash}`,
        fingerprint: `missing anchor page ${key}`,
        detail: `Anchor target page ${item.path} does not exist`,
        evidence: item.raw || key
      }));
      continue;
    }
    const id = item.hash.replace(/["\\]/g, "");
    const found = page.$(`[id="${id}"]`).length || page.$(`[name="${id}"]`).length;
    if (!found) {
      results.push(hit({
        id: "A-04",
        page: item.page,
        selector: `#${id}`,
        fingerprint: `missing anchor ${key}`,
        detail: `#${id} is not on ${item.path}`,
        evidence: item.raw || key
      }));
    }
  }
  return results;
}

export async function runA05(ctx) {
  const results = [];
  const external = new Map();
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    for (const raw of collectRefs(stripComments(page.html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " "))) {
      const item = classifyRef(raw);
      if (item?.kind === "external" && /^https?:/i.test(item.raw)) {
        if (!external.has(item.raw)) external.set(item.raw, page.url);
      }
    }
  }
  const changed = new Set(ctx.changedExternal || []);
  const hard = [];
  const soft = [];
  for (const [url, page] of external) {
    if (changed.has(url)) hard.push({ url, page });
    else soft.push({ url, page });
  }
  async function check(entry, statusName) {
    let code = 0;
    try {
      const response = await fetch(entry.url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(5000) });
      code = response.status;
    } catch {
      code = 0;
    }
    const ok = code >= 200 && code < 400;
    if (ok) return;
    results.push(hit({
      id: "A-05",
      status: statusName,
      page: entry.page,
      selector: entry.url,
      fingerprint: `external ${entry.url}`,
      detail: `${entry.url} returned ${code || "network error"}`,
      evidence: statusName === "fail" ? "changed in this PR" : "full sweep"
    }));
  }
  await pool(hard, 6, (entry) => check(entry, "fail"));
  await pool(soft.slice(0, 80), 6, (entry) => check(entry, "warn"));
  if (soft.length > 80) {
    results.push(hit({
      id: "A-05",
      status: "warn",
      fingerprint: "external-sweep-capped",
      detail: `Full external sweep checked 80 of ${soft.length} unique links`,
      evidence: "cap"
    }));
  }
  return results;
}

function metaContent($, attr, value) {
  let found = "";
  $("meta").each((_, el) => {
    const bag = el.attribs || {};
    const key = (bag[attr] || "").toLowerCase();
    if (key === value) found = (bag.content || "").trim();
  });
  return found;
}

export async function runA06(ctx) {
  const results = [];
  const sitemapUrls = new Set();
  const sitemap = (ctx.allTexts || ctx.texts).find((item) => item.rel === "sitemap.xml");
  if (sitemap) {
    for (const match of sitemap.text.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)) {
      try {
        sitemapUrls.add(new URL(match[1].trim()).pathname.replace(/\/?$/, (p) => p.endsWith("/") || path.posix.extname(p) ? p : `${p}`));
        const pathname = new URL(match[1].trim()).pathname;
        sitemapUrls.add(pathname.endsWith("/") ? pathname : `${pathname}/`);
        sitemapUrls.add(pathname);
      } catch {
        results.push(hit({
          id: "A-06",
          page: "/sitemap.xml",
          fingerprint: `bad sitemap loc ${match[1]}`,
          detail: `Unreadable sitemap URL ${match[1]}`
        }));
      }
    }
  }
  for (const name of fs.readdirSync(ctx.root)) {
    if (/preview-.*\.html$/i.test(name) || /-v\d+-.*\.html$/i.test(name) || /-preview-.*\.html$/i.test(name)) {
      const full = path.join(ctx.root, name);
      if (fs.statSync(full).isFile()) {
        results.push(hit({
          id: "A-06",
          page: `/${name}`,
          fingerprint: `root preview ${name}`,
          detail: `Root file ${name} matches a preview/version HTML name`
        }));
      }
    }
  }
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    const $ = page.$;
    const indexable = !page.noindex;
    const description = metaContent($, "name", "description");
    const ogTitle = metaContent($, "property", "og:title");
    const ogDesc = metaContent($, "property", "og:description");
    const ogImage = metaContent($, "property", "og:image") || metaContent($, "name", "og:image");
    const twitter = metaContent($, "name", "twitter:card");
    const canonical = ($('link[rel="canonical"]').attr("href") || "").trim();
    if (MUST_NOINDEX.some((prefix) => page.url === prefix || page.url.startsWith(prefix))) {
      if (!page.noindex) {
        results.push(hit({
          id: "A-06",
          page: page.url,
          selector: "meta[name=robots]",
          fingerprint: "missing noindex",
          detail: `${page.url} must be noindex`
        }));
      }
    }
    if (!indexable) continue;
    if (!description) {
      results.push(hit({
        id: "A-06",
        page: page.url,
        selector: "meta[name=description]",
        fingerprint: "missing description",
        detail: "Missing meta description",
        evidence: "audit meta"
      }));
    } else if (description.length < 50 || description.length > 160) {
      results.push(hit({
        id: "A-06",
        page: page.url,
        selector: "meta[name=description]",
        fingerprint: "description length",
        detail: `Description length ${description.length} is outside 50–160`,
        evidence: description.slice(0, 80)
      }));
    }
    if (!canonical) {
      results.push(hit({
        id: "A-06",
        page: page.url,
        selector: "link[rel=canonical]",
        fingerprint: "missing canonical",
        detail: "Missing canonical"
      }));
    } else if (!/^https:\/\/citmark\.com\//.test(canonical)) {
      results.push(hit({
        id: "A-06",
        page: page.url,
        selector: "link[rel=canonical]",
        fingerprint: "canonical not absolute",
        detail: `Canonical is not an absolute citmark.com URL: ${canonical}`
      }));
    } else {
      const canonPath = new URL(canonical).pathname;
      const self = page.url === "/" ? "/" : page.url;
      if (canonPath !== self && canonPath !== self.replace(/\/$/, "")) {
        results.push(hit({
          id: "A-06",
          page: page.url,
          selector: "link[rel=canonical]",
          fingerprint: `canonical ${canonPath}`,
          detail: `Canonical ${canonPath} does not point at ${self}`
        }));
      }
    }
    if (!ogTitle) results.push(hit({ id: "A-06", page: page.url, selector: "meta[property=og:title]", fingerprint: "missing og:title", detail: "Missing og:title" }));
    if (!ogDesc) results.push(hit({ id: "A-06", page: page.url, selector: "meta[property=og:description]", fingerprint: "missing og:description", detail: "Missing og:description" }));
    if (!ogImage) {
      results.push(hit({ id: "A-06", page: page.url, selector: "meta[property=og:image]", fingerprint: "missing og:image", detail: "Missing og:image" }));
    } else if (/citmark\.com|^\/[^/]/.test(ogImage) || ogImage.startsWith("/")) {
      let imagePath = ogImage;
      try {
        if (/^https?:/i.test(ogImage)) imagePath = new URL(ogImage).pathname;
      } catch { /* keep */ }
      if (imagePath.startsWith("/") && !resolveSiteFile(ctx.root, imagePath)) {
        results.push(hit({
          id: "A-06",
          page: page.url,
          selector: "meta[property=og:image]",
          fingerprint: `og:image ${imagePath}`,
          detail: `og:image ${imagePath} is not a local file`
        }));
      }
    }
    if (!twitter) results.push(hit({ id: "A-06", page: page.url, selector: "meta[name=twitter:card]", fingerprint: "missing twitter:card", detail: "Missing twitter:card" }));
    const inSitemap = sitemapUrls.has(page.url) || sitemapUrls.has(page.url.replace(/\/$/, ""));
    if (!inSitemap && !page.url.endsWith(".html")) {
      results.push(hit({
        id: "A-06",
        page: page.url,
        selector: "sitemap.xml",
        fingerprint: "sitemap orphan",
        detail: "Indexable page is not in sitemap.xml"
      }));
    }
  }
  return results;
}

export async function runA07(ctx) {
  const results = [];
  const llms = (ctx.allTexts || ctx.texts).find((item) => item.rel === "llms.txt");
  if (!llms) {
    return [hit({ id: "A-07", page: "/llms.txt", fingerprint: "missing llms", detail: "llms.txt is missing" })];
  }
  const urls = [...llms.text.matchAll(/https?:\/\/[^\s)]+/gi)].map((match) => match[0].replace(/[.,)]+$/, ""));
  for (const raw of urls) {
    let pathname = "";
    try {
      const url = new URL(raw);
      if (!/citmark\.com$/i.test(url.hostname)) continue;
      pathname = url.pathname;
    } catch {
      continue;
    }
    const status = await fetchStatus(ctx, pathname);
    if (status < 200 || status >= 400) {
      results.push(hit({
        id: "A-07",
        page: "/llms.txt",
        selector: raw,
        fingerprint: `llms ${pathname}`,
        detail: `llms.txt URL ${pathname} returned ${status}`
      }));
    }
  }
  const claim = (ctx.facts.engines?.public_claim || []).join(" · ");
  if (claim && !llms.text.includes("ChatGPT") ) {
    results.push(hit({ id: "A-07", page: "/llms.txt", fingerprint: "llms engines", detail: "llms.txt does not name the public engines" }));
  }
  for (const plan of Object.values(ctx.facts.plans || {})) {
    if (!llms.text.includes(`$${plan.price_usd}`)) {
      results.push(hit({
        id: "A-07",
        page: "/llms.txt",
        fingerprint: `llms price ${plan.price_usd}`,
        detail: `llms.txt does not mention $${plan.price_usd} for ${plan.name}`
      }));
    }
  }
  return results;
}

export async function selfTestA(root) {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = fs;
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(path.join(tmpdir(), "qa-a-"));
  mkdirSync(path.join(dir, "media"), { recursive: true });
  writeFileSync(path.join(dir, "index.html"), `<!doctype html><html lang="en"><head>
    <meta name="description" content="${"A".repeat(60)}">
    <link rel="canonical" href="https://citmark.com/">
    <meta property="og:title" content="Home"><meta property="og:description" content="Home description for the test page here.">
    <meta property="og:image" content="https://citmark.com/og.jpg"><meta name="twitter:card" content="summary_large_image">
    </head><body><a href="/missing/">x</a><a href="/#gone">gone</a>
    <script>const a = "/media/does-not-exist.mp3";</script></body></html>`);
  writeFileSync(path.join(dir, "og.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  writeFileSync(path.join(dir, "sitemap.xml"), "<urlset><url><loc>https://citmark.com/</loc></url></urlset>");
  writeFileSync(path.join(dir, "llms.txt"), "https://citmark.com/ Deep diagnosis ($29).");
  const passDir = mkdtempSync(path.join(tmpdir(), "qa-a-ok-"));
  writeFileSync(path.join(passDir, "index.html"), `<!doctype html><html lang="en"><head>
    <meta name="description" content="${"A clean English description for the passing fixture page.".padEnd(60, ".")}">
    <link rel="canonical" href="https://citmark.com/">
    <meta property="og:title" content="Home"><meta property="og:description" content="A clean description.">
    <meta property="og:image" content="/ok.jpg"><meta name="twitter:card" content="summary_large_image">
    </head><body><a href="/#top">top</a><div id="top"></div></body></html>`);
  writeFileSync(path.join(passDir, "ok.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  writeFileSync(path.join(passDir, "sitemap.xml"), "<urlset><url><loc>https://citmark.com/</loc></url></urlset>");
  writeFileSync(path.join(passDir, "llms.txt"), "ChatGPT $29 $49 $99 $249 $299");
  const bad = sniff(Buffer.from("not-an-mp3"), ".mp3") === false;
  const good = sniff(Buffer.concat([Buffer.from("ID3"), Buffer.alloc(60 * 1024)]), ".mp3") === true;
  rmSync(dir, { recursive: true, force: true });
  rmSync(passDir, { recursive: true, force: true });
  if (!bad || !good) throw new Error("A-03 sniff self-test failed");
  return true;
}
