import { hit } from "../../lib/result.mjs";

/** Exact 6-digit hex. No channel tolerance: #F4F1EA is not #F4F4F1. */
export function toHex(value) {
  const srgb = String(value || "").trim().toLowerCase().match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
  if (srgb) {
    if (srgb[4] !== undefined && Number(srgb[4]) === 0) return "transparent";
    if (srgb[4] !== undefined && Number(srgb[4]) < 1) return "alpha";
    return "#" + [srgb[1], srgb[2], srgb[3]].map((n) => Math.round(Number(n) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
  }
  const raw = String(value || "").trim().toLowerCase().replace(/\s+/g, "");
  if (!raw || raw === "transparent" || raw === "rgba(0,0,0,0)") return "transparent";
  const short = raw.match(/^#([0-9a-f]{3})$/i);
  if (short) {
    const [r, g, b] = short[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const long = raw.match(/^#([0-9a-f]{6})$/i);
  if (long) return `#${long[1].toUpperCase()}`;
  const rgb = raw.match(/^rgba?\((\d+),(\d+),(\d+)(?:,([0-9.]+))?\)$/);
  if (!rgb) return raw;
  const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]);
  if (alpha === 0) return "transparent";
  if (alpha < 1) return "alpha";
  const part = [rgb[1], rgb[2], rgb[3]].map((n) => Number(n).toString(16).padStart(2, "0"));
  return `#${part.join("").toUpperCase()}`;
}

// Approved palette (design system, assets/citmark-design.css; updated 2026-12-13 for the
// #FAF9F6 canvas, #141311 ink and the dark homepage). Still exact hex, no tolerance.
// The old canvas #F4F4F1 is no longer an approved page background.
const CANVAS = new Set(["#FAF9F6", "#101014"]); // light canvas, dark-theme canvas (dark homepage)
const PAPER = new Set(["#FFFFFF"]);
const SOFT = new Set(["#F6F6F7", "#F1F1F4"]); // light surface-soft and end-cap bands
const DARK = new Set(["#141311", "#12110F"]); // ink bands and chrome
const DARK_SURFACE = new Set(["#18191F", "#13141A", "#1B1D26", "#1C1A17"]); // dark-theme surfaces
const REPORT_PAGES = new Set(["/sample-report/", "/report/", "/r/"]);
const FORBIDDEN = new Set(["#F4F4F1", "#F4F1EA", "#FBF9F4", "#E2DBCD", "#F6F1E7", "#FFFDF8", "#201C16"]);
// Declared custom properties: every token must be one of the approved design-system values.
const TOKEN_HEX = {
  "--bg": ["#FAF9F6", "#101014"],
  "--paper": ["#FFFFFF", "#18191F"],
  "--line": ["#DDDDE2", "#333540"],
  "--dark": ["#141311", "#12110F", "#F1F1F4", "#1B1D26"],
  "--on-dark": ["#FAF9F6", "#F6F6FA", "#151516", "#141311"],
  "--bg-sink": ["#F6F6F7", "#13141A", "#ECECEA"]
};
const RAISE_ALIAS = /var\(--(?:paper|cm-surface)\)/i;

export function unversionedStylesheets(html) {
  const found = [];
  const tags = String(html || "").match(/<link\b[^>]*>/gi) || [];
  for (const tag of tags) {
    if (!/rel\s*=\s*["'][^"']*stylesheet/i.test(tag) && !/rel\s*=\s*stylesheet/i.test(tag)) continue;
    const hrefMatch = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? "").trim();
    if (!href) continue;
    const [path, query = ""] = href.split("?");
    if (!/^\/assets\/.+\.css$/i.test(path)) continue;
    const versioned = /(?:^|&)(?:v|ver|version|h|hash)=[^&]+/.test(query) || /^[a-f0-9]{6,}$/i.test(query);
    if (!versioned) found.push(href);
  }
  return found;
}

function allowed(role, hex, page, insideDark) {
  if (hex === "transparent" || hex === "alpha") return true;
  if (FORBIDDEN.has(hex)) return false;
  if (hex === "#F9FAFB" || hex === "#0E1011" || hex === "#000000") return false;
  if (insideDark && DARK_SURFACE.has(hex)) return true;
  if (role === "html" || role === "body") return CANVAS.has(hex);
  if (role === "chrome") {
    if (REPORT_PAGES.has(page) && PAPER.has(hex)) return true;
    // Chrome-domain exception (TD + QA rulings, 2026-12-10): only the site
    // topbar element itself (#hdr/.hdr, measured as role "chrome") may use
    // the --dark token color. Content-area headers and hero blocks styled
    // like a topbar do NOT get this exception (role "header" below).
    return CANVAS.has(hex) || DARK.has(hex);
  }
  if (role === "header") {
    if (REPORT_PAGES.has(page) && PAPER.has(hex)) return true;
    return CANVAS.has(hex);
  }
  if (role === "footer") return CANVAS.has(hex) || DARK.has(hex) || SOFT.has(hex);
  if (DARK.has(hex) || CANVAS.has(hex) || PAPER.has(hex) || SOFT.has(hex)) return true;
  if (insideDark && DARK_SURFACE.has(hex)) return true;
  return false;
}

export function judgeScope(scope, page) {
  const hex = toHex(scope.hex);
  if (hex === "transparent" || hex === "alpha") return null;
  if (scope.image && scope.image !== "none" && (scope.role === "html" || scope.role === "body" || scope.role === "band")) {
    return `full-width band uses a background image (${scope.selector})`;
  }
  if (!allowed(scope.role, hex, page, scope.insideDark)) {
    return `${scope.role} ${scope.selector} computed background ${hex} is not an allowed exact color`;
  }
  return null;
}

export function headerMismatch(scopes, page) {
  // Retired for headers (TD ruling, 2026-12-10): the topbar is chrome and is
  // no longer required to match the body canvas (cf. the section 9 ruling
  // that chrome does not count as a content dark band). Header colors remain
  // constrained by the allowed set in judgeScope/allowed(). The footer is
  // not covered by this exception. Kept as an export so callers stay valid.
  return null;
}

const RAISE_OK = new Set(["#FFFFFF", "#18191F"]);

export function judgeTokens(tokens) {
  const problems = [];
  for (const [name, allowed] of Object.entries(TOKEN_HEX)) {
    const raw = String(tokens?.[name] || "").trim();
    if (!raw) {
      if (name === "--bg-sink") continue;
      problems.push(name + " is missing");
      continue;
    }
    const hex = toHex(raw);
    if (!allowed.includes(hex)) problems.push(name + " is " + (hex === raw ? raw : hex) + ", expected " + allowed.join(" or "));
  }
  for (const name of ["--bg-raise", "--card", "--raise"]) {
    const raw = String(tokens?.[name] || "").trim();
    if (!raw) continue;
    const hex = toHex(raw);
    if (!RAISE_ALIAS.test(raw) && !RAISE_OK.has(hex)) problems.push(name + " is " + raw + ", expected #FFFFFF or var(--paper)");
  }
  return problems;
}

const ASSIGN = /(--bg-raise|--bg-sink|--on-dark|--paper|--line|--dark|--bg|--card|--raise)(?![\w-])\s*:\s*([^;}{]+)/gi;

export function declaredTokenProblems(css) {
  const problems = [];
  for (const match of String(css || "").matchAll(ASSIGN)) {
    const name = match[1].toLowerCase();
    const raw = match[2].trim();
    if (name === "--bg-raise" || name === "--card" || name === "--raise") {
      if (RAISE_ALIAS.test(raw) || RAISE_OK.has(toHex(raw))) continue;
      problems.push(name + " is " + raw + ", expected #FFFFFF or var(--paper)");
      continue;
    }
    const allowed = TOKEN_HEX[name];
    if (!allowed) continue;
    const hex = toHex(raw);
    if (hex === "transparent" || hex === "alpha") continue;
    if (hex.startsWith("#") && !allowed.includes(hex)) problems.push(name + " is " + hex + ", expected " + allowed.join(" or "));
  }
  return problems;
}

/** PR gate only: declared token drift inside a changed stylesheet. */
export function cssTokenFindings(rel, text) {
  return declaredTokenProblems(text).map((problem) => hit({
    id: "L-19",
    page: `/${rel}`,
    selector: ":root",
    fingerprint: problem,
    detail: problem,
    evidence: "declared token"
  }));
}

export async function runL19(ctx) {
  const results = [];
  for (const page of ctx.pages || []) {
    if (page.isTemplate) continue;
    for (const href of unversionedStylesheets(page.html)) {
      const path = href.split("?")[0];
      results.push(hit({
        id: "L-19",
        page: page.url,
        selector: path,
        fingerprint: `unversioned ${path}`,
        detail: `${path} is an /assets stylesheet with no version or hash query`,
        evidence: href
      }));
    }
    for (const problem of declaredTokenProblems(page.html)) {
      results.push(hit({
        id: "L-19",
        page: page.url,
        selector: ":root",
        fingerprint: problem,
        detail: problem,
        evidence: "declared token"
      }));
    }
  }
  return results;
}

export function selfTestL19() {
  if (toHex("#F4F1EA") === toHex("#FAF9F6")) throw new Error("hex comparison collapsed distinct colors");
  if (toHex("rgb(244, 241, 234)") !== "#F4F1EA") throw new Error("rgb parse");
  if (toHex("#fff") !== "#FFFFFF") throw new Error("short hex");
  const bad = judgeScope({ role: "body", selector: "body", hex: "#F4F1EA", image: "none" }, "/");
  const good = judgeScope({ role: "body", selector: "body", hex: "#FAF9F6", image: "none" }, "/");
  if (!judgeScope({ role: "body", selector: "body", hex: "#F4F4F1", image: "none" }, "/")) throw new Error("retired canvas #F4F4F1 must fail");
  if (judgeScope({ role: "body", selector: "body", hex: "#101014", image: "none" }, "/")) throw new Error("dark homepage canvas #101014 must pass");
  if (toHex("color(srgb 0.0627451 0.0627451 0.0784314)") !== "#101014") throw new Error("color(srgb) parse");
  if (!bad || good) throw new Error("canvas judge");
  const sheet = unversionedStylesheets('<link rel="stylesheet" href="/assets/citmark.css?v=09bc87b023"><link rel="stylesheet" href="/assets/citmark.css?v=09bc87b023">');
  if (sheet.length !== 1 || sheet[0] !== "/assets/citmark.css") throw new Error("unversioned stylesheet detector");
  const tokens = judgeTokens({ "--bg": "#F4F1EA", "--paper": "#FFFFFF", "--line": "#DDDDE2", "--dark": "#141311", "--on-dark": "#FAF9F6" });
  if (!tokens.some((item) => item.includes("#F4F1EA"))) throw new Error("token judge missed retired canvas");
  const drift = headerMismatch(
    [{ role: "body", hex: "#F4F4F1" }, { role: "header", hex: "#12110F" }],
    "/"
  );
  if (drift !== null) throw new Error("header mismatch retired for chrome");
  const darkChrome = judgeScope({ role: "chrome", selector: "#hdr", hex: "#12110F", image: "none" }, "/");
  if (darkChrome) throw new Error("dark topbar chrome must be allowed");
  const darkContentHeader = judgeScope({ role: "header", selector: "header", hex: "#12110F", image: "none" }, "/");
  if (!darkContentHeader) throw new Error("content-area header must not inherit the chrome exception");
  const strayChrome = judgeScope({ role: "chrome", selector: "#hdr", hex: "#FF0000", image: "none" }, "/");
  if (!strayChrome) throw new Error("non-set chrome color must still fail");
  return true;
}
