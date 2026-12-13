import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { hit } from "../../lib/result.mjs";
import { hiddenText, jsStrings, relPath, walkFiles } from "../../lib/dom.mjs";
import { BANNED, competitorAllowed } from "../../../scripts/audit-site.mjs";

const CJK = /[\u3400-\u9fff]/;
const BANS = [
  { name: "teaser", re: /\bteasers?\b/i },
  { name: "free check", re: /\bfree checks?\b/i },
  { name: "free trial", re: /\bfree trials?\b/i }
];
const VARIANT_RE = /\b(teasers?|free\s+(?:public\s+|email\s+)?[a-z][a-z-]{2,})\b/gi;
const VARIANT_STOP = new Set(["of", "for", "to", "the", "and", "with", "from", "in", "on", "a", "an", "your", "you", "if", "as", "or", "at", "by"]);

const EXTRA_BANNED = [
  { name: "Bombas", re: /\bBombas\b/i },
  { name: "merino", re: /\bmerino\b/i },
  { name: "socks", re: /\bsocks?\b/i },
  { name: "Darn Tough", re: /\bDarn Tough\b/i },
  { name: "Smartwool", re: /\bSmartwool\b/i },
  { name: "Fox River", re: /\bFox River\b/i },
  { name: "Acme", re: /\bAcme\b/ },
  { name: "Demo", re: /\bDemo\b/, sampleBrandExempt: true },
  { name: "Placeholder", re: /\bPlaceholder\b/, sampleBrandExempt: true },
  { name: "lorem", re: /\blorem\b/i },
  { name: "ipsum", re: /\bipsum\b/i },
  { name: "TODO", re: /\bTODO\b/ },
  { name: "FIXME", re: /\bFIXME\b/ },
  { name: "example.com", re: /\bexample\.com\b/i },
  { name: "myshopify.com", re: /\bmyshopify\.com\b/i },
  { name: "appear here once recorded", re: /appear here once recorded/i },
  { name: "Q-label", re: /(?:^|\s)Q\d+[:.\s]/ },
  { name: "Best your", re: /Best your/ },
  { name: "Is Your brand", re: /Is Your brand/ },
  { name: "undefined", re: /(?:^|[^.\w])undefined(?:[^.\w]|$)/ },
  { name: "NaN", re: /(?:^|[^.\w])NaN(?:[^.\w]|$)/ },
  { name: "[object Object]", re: /\[object Object\]/ },
  { name: "{{", re: /\{\{/ },
  { name: "${", re: /\$\{/ },
  { name: "{category}", re: /\{category\}/i },
  { name: "[category]", re: /\[category\]/i }
];

/** Exact, case-sensitive fictional sample brand names T-06 must not flag. See qa/allowlist/sample-brands.json. */
export const SAMPLE_BRAND_NAMES = (JSON.parse(fs.readFileSync(new URL("../../allowlist/sample-brands.json", import.meta.url), "utf8")).entries || [])
  .map((row) => row.name)
  .filter(Boolean);

export function maskSampleBrands(text) {
  let masked = String(text ?? "");
  for (const name of SAMPLE_BRAND_NAMES) masked = masked.split(name).join(" ");
  return masked;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Only the exact allowlisted spelling is exempt, so every other casing of a sample brand still fails T-06. */
export const SAMPLE_BRAND_CASING_RULES = SAMPLE_BRAND_NAMES.map((name) => ({
  name: `${name} (wrong case)`,
  re: new RegExp(`\\b${escapeRegExp(name).replace(/ /g, "\\s+")}\\b`, "i"),
  sampleBrandExempt: true
}));

export function expandChip(template) {
  return String(template || "")
    .replaceAll("{Brand Name}", "Your brand")
    .replaceAll("{Competitor}", "your main competitor")
    .replaceAll("{Category}", "your category");
}

export function chipProblems(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  const problems = [];
  if (!text) problems.push("empty");
  const words = text.split(" ").filter(Boolean);
  if (words.length < 4) problems.push("under 4 words");
  if (!/^[A-Z]/.test(text)) problems.push("does not start uppercase");
  if (!/[?.]$/.test(text)) problems.push("does not end with ? or .");
  if (/Best your/.test(text)) problems.push("Best your");
  if (/\sYour\b/.test(text)) problems.push("mid-sentence Your");
  if (/Is Your brand/.test(text)) problems.push("Is Your brand");
  if (/\{[^}]+\}|\[[^\]]+\]/.test(text)) problems.push("unfilled template");
  if (/\bundefined\b|\bNaN\b/.test(text)) problems.push("undefined");
  if (/  /.test(value)) problems.push("double space");
  if (/\b(\w+)\s+\1\b/i.test(text)) problems.push("repeated word");
  return problems;
}

function allowHit(allow, rule, rel) {
  const rows = allow?.banned || allow?.entries || [];
  return rows.some((row) => {
    const pathOk = !row.path || rel === row.path || rel.startsWith(row.path) || (row.path.endsWith("/") && rel.startsWith(row.path));
    const ruleOk = !row.rule || row.rule === rule;
    return pathOk && ruleOk;
  });
}

export async function runT01(ctx) {
  const results = [];
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    if (page.isZh) {
      const alternates = page.$('link[rel="alternate"][hreflang]').length;
      if (!alternates) {
        results.push(hit({
          id: "T-01",
          page: page.url,
          selector: "link[rel=alternate]",
          fingerprint: "zh missing hreflang",
          detail: "lang=zh page has no reciprocal hreflang alternate"
        }));
      }
      continue;
    }
    for (const block of page.blocks) {
      const found = block.text.match(CJK);
      if (!found) continue;
      results.push(hit({
        id: "T-01",
        page: page.url,
        selector: block.selector,
        fingerprint: `cjk ${block.text.slice(0, 40)}`,
        detail: `Visible CJK on an English page: ${found[0]}`,
        evidence: block.text.slice(0, 120)
      }));
    }
    const scripts = [];
    page.$("script").each((_, el) => scripts.push(page.$(el).html() || ""));
    for (const source of scripts) {
      for (const literal of jsStrings(source)) {
        const found = literal.match(CJK);
        if (!found) continue;
        results.push(hit({
          id: "T-01",
          page: page.url,
          selector: "script",
          fingerprint: `cjk js ${literal.slice(0, 40)}`,
          detail: `CJK in a script string: ${found[0]}`,
          evidence: literal.slice(0, 120)
        }));
      }
    }
  }
  return results;
}

export async function runT02(ctx) {
  if (!ctx.valeBin || !fs.existsSync(ctx.valeBin)) {
    return [hit({
      id: "T-02",
      status: "warn",
      fingerprint: "vale-missing",
      detail: "Vale binary is not installed; spelling and style checks were skipped",
      evidence: "install Vale 3.11.2"
    })];
  }
  const vocabDir = path.join(ctx.qaDir, "vale/styles/config/vocabularies/CitMark");
  fs.mkdirSync(vocabDir, { recursive: true });
  const accept = path.join(ctx.qaDir, "vale/accept.txt");
  if (fs.existsSync(accept)) fs.copyFileSync(accept, path.join(vocabDir, "accept.txt"));
  const dir = path.join(ctx.outDir || path.join(ctx.qaDir, "out"), "vale-input");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const index = [];
  let n = 0;
  for (const page of ctx.pages) {
    if (page.isTemplate || page.isZh) continue;
    for (const block of page.blocks) {
      if (block.text.length < 3) continue;
      const name = `b${n}.md`;
      n += 1;
      fs.writeFileSync(path.join(dir, name), block.text);
      index.push({ name, page: page.url, selector: block.selector });
    }
  }
  if (!n) return [];
  const proc = spawnSync(ctx.valeBin, ["--config", path.join(ctx.qaDir, "vale/.vale.ini"), "--output=JSON", dir], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024
  });
  if (proc.status !== 0 && !proc.stdout) {
    return [hit({
      id: "T-02",
      status: "warn",
      fingerprint: "vale-failed",
      detail: `Vale exited ${proc.status}: ${(proc.stderr || "").slice(0, 200)}`
    })];
  }
  let parsed = {};
  try {
    parsed = JSON.parse(proc.stdout || "{}");
  } catch {
    return [hit({ id: "T-02", status: "warn", fingerprint: "vale-json", detail: "Vale did not return JSON" })];
  }
  const results = [];
  const byName = new Map(index.map((item) => [item.name, item]));
  for (const [file, alerts] of Object.entries(parsed)) {
    const base = path.basename(file);
    const meta = byName.get(base);
    if (!meta) continue;
    for (const alert of alerts || []) {
      const status = alert.Severity === "error" ? "fail" : "warn";
      results.push(hit({
        id: "T-02",
        status,
        page: meta.page,
        selector: meta.selector,
        fingerprint: `${alert.Check} ${alert.Match || ""} ${meta.selector}`,
        detail: `${alert.Check}: ${alert.Message}`,
        evidence: (alert.Message || "").slice(0, 160)
      }));
    }
  }
  return results;
}

export async function runT03(ctx) {
  const blocks = [];
  for (const page of ctx.pages) {
    if (page.isTemplate || page.isZh) continue;
    for (const block of page.blocks) {
      if (block.text.length < 12) continue;
      blocks.push({ page: page.url, selector: block.selector, text: block.text.slice(0, 1500) });
    }
  }
  for (const sample of ctx.chipSamples || []) blocks.push(sample);
  if (!ctx.languageToolUrl) {
    return [hit({
      id: "T-03",
      status: "warn",
      fingerprint: "languagetool-unavailable",
      detail: "LanguageTool is not running; grammar ratchet has nothing new to compare",
      evidence: "set LANGUAGETOOL_URL"
    })];
  }
  const results = [];
  const queue = blocks.slice(0, 400);
  for (let i = 0; i < queue.length; i += 8) {
    const slice = queue.slice(i, i + 8);
    const batch = await Promise.all(slice.map(async (block) => {
      const body = new URLSearchParams({
        language: "en-US",
        text: block.text,
        enabledCategories: "GRAMMAR,TYPOS,PUNCTUATION,CONFUSED_WORDS",
        enabledOnly: "true"
      });
      try {
        const response = await fetch(new URL("/v2/check", ctx.languageToolUrl), {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body
        });
        if (!response.ok) return [];
        const data = await response.json();
        return (data.matches || []).map((match) => hit({
          id: "T-03",
          status: "warn",
          page: block.page,
          selector: block.selector,
          fingerprint: `${match.rule?.id || "rule"} ${match.offset}`,
          detail: `${match.rule?.id || "GRAMMAR"}: ${match.message}`,
          evidence: block.text.slice(Math.max(0, match.offset - 20), match.offset + (match.length || 0) + 20)
        }));
      } catch {
        return null;
      }
    }));
    if (batch.some((item) => item == null)) {
      return [hit({
        id: "T-03",
        status: "warn",
        fingerprint: "languagetool-unavailable",
        detail: "LanguageTool request failed; grammar ratchet skipped",
        evidence: ctx.languageToolUrl
      })];
    }
    for (const rows of batch) results.push(...rows);
  }
  return results;
}

const VERB = /\b(is|are|was|were|be|been|being|has|have|had|do|does|did|can|could|will|would|should|may|might|must|need|needs|show|shows|ask|asks|measure|measures|include|includes|start|starts|run|runs|see|sees|get|gets|make|makes|use|uses|keep|keeps|help|helps|find|finds|check|checks|cover|covers|record|records|return|returns|write|writes|give|gives|take|takes|come|comes|work|works|look|looks|name|names|share|shares|add|adds|set|sets|let|lets|open|opens|close|closes|pay|pays|cost|costs|stay|stays|turn|turns|send|sends|read|reads|build|builds|track|tracks)\b/i;

export async function runT04(ctx) {
  const results = [];
  const terms = ctx.glossary?.internal_terms || [];
  for (const page of ctx.pages) {
    if (page.isTemplate || page.isZh) continue;
    const texts = [];
    for (const block of page.blocks) {
      if (!["p", "li"].includes(block.tag)) continue;
      const sentences = block.text.split(/(?<=[.!?])\s+/);
      for (const sentence of sentences) {
        const words = sentence.trim().split(/\s+/).filter(Boolean);
        if (words.length > 35) {
          results.push(hit({
            id: "T-04",
            status: "warn",
            page: page.url,
            selector: block.selector,
            fingerprint: `long sentence ${sentence.slice(0, 40)}`,
            detail: `Sentence has ${words.length} words`,
            evidence: sentence.slice(0, 140)
          }));
        }
        if (words.length >= 3 && words.length <= 12 && !VERB.test(sentence) && /[.!?]$/.test(sentence.trim())) {
          results.push(hit({
            id: "T-04",
            status: "warn",
            page: page.url,
            selector: block.selector,
            fingerprint: `no verb ${sentence.slice(0, 50)}`,
            detail: "Short sentence in body copy has no obvious verb",
            evidence: sentence.slice(0, 140)
          }));
        }
        texts.push(sentence.trim());
      }
      for (const term of terms) {
        const re = new RegExp(`\\b${term}s?\\b`, "i");
        if (!re.test(block.text)) continue;
        if (allowedInternal(ctx, term, block.text)) continue;
        if (allowTerm(ctx, page.rel, term)) continue;
        results.push(hit({
          id: "T-04",
          page: page.url,
          selector: block.selector,
          fingerprint: `internal ${term} ${block.selector}`,
          detail: `Internal term “${term}” is in user-facing body copy`,
          evidence: block.text.slice(0, 160)
        }));
      }
    }
  }
  return results;
}

function allowedInternal(ctx, term, text) {
  const phrases = ctx.allow?.internalTerms?.phrases || [];
  let stripped = text;
  let covered = false;
  for (const row of phrases) {
    if (row.term !== term || !row.phrase) continue;
    const re = new RegExp(row.phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig");
    if (re.test(stripped)) {
      covered = true;
      stripped = stripped.replace(re, " ");
    }
  }
  if (!covered) return false;
  return !new RegExp(`\\b${term}s?\\b`, "i").test(stripped);
}

function allowTerm(ctx, rel, term) {
  const rows = ctx.allow?.controls?.entries || ctx.allow?.controls || [];
  if (!Array.isArray(rows)) return false;
  return rows.some((row) => row.term === term && row.path && (rel === row.path || rel.startsWith(row.path)));
}

export function normalizePhrase(phrase) {
  return String(phrase || "").toLowerCase().replace(/\s+/g, " ").trim().replace(/s$/, (s, offset, str) => {
    return str.endsWith("ss") ? "ss" : str.slice(0, -1);
  });
}

export function terminologyHits(text) {
  const hits = [];
  const source = String(text || "");
  for (const ban of BANS) {
    if (ban.re.test(source)) hits.push({ kind: "forbidden", phrase: ban.name });
  }
  const known = new Set((arguments[1] || []).map((item) => item.toLowerCase()));
  return hits;
}

export function findTerminology(text, glossary) {
  const found = [];
  const source = String(text || "");
  const known = new Set((glossary.known_phrases || []).map((item) => item.toLowerCase()));
  for (const concept of glossary.concepts || []) known.add(String(concept.canonical || "").toLowerCase());
  for (const ban of BANS) {
    const re = new RegExp(ban.re.source, "gi");
    if (re.test(source)) found.push({ kind: "forbidden", phrase: ban.name });
  }
  VARIANT_RE.lastIndex = 0;
  let match;
  while ((match = VARIANT_RE.exec(source))) {
    const raw = match[1].toLowerCase().replace(/\s+/g, " ");
    const parts = raw.split(" ");
    if (parts.length > 1 && VARIANT_STOP.has(parts[parts.length - 1])) continue;
    const singular = raw.replace(/s$/, "");
    if (known.has(raw) || known.has(singular) || BANS.some((ban) => ban.name === raw || ban.name === singular)) continue;
    found.push({ kind: "new", phrase: raw });
  }
  return found;
}

export async function runT05(ctx) {
  const results = [];
  const blocking = ctx.glossary?.status === "confirmed";
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    for (const block of page.blocks) {
      for (const item of findTerminology(block.text, ctx.glossary)) {
        const status = item.kind === "new" || blocking ? "fail" : "pending_owner";
        results.push(hit({
          id: "T-05",
          status,
          page: page.url,
          selector: block.selector,
          fingerprint: `${item.kind} ${item.phrase} ${block.text.slice(0, 60)}`,
          detail: item.kind === "new"
            ? `Unlisted terminology variant “${item.phrase}”`
            : `Visible “${item.phrase}” is banned for the free snapshot / free email test`,
          evidence: block.text.slice(0, 180)
        }));
      }
    }
  }
  return results;
}

function scanBanned(text, rel, ctx, page, selector, results, { htmlMode }) {
  const rules = [...BANNED, ...EXTRA_BANNED, ...SAMPLE_BRAND_CASING_RULES];
  const withoutSampleBrands = maskSampleBrands(text);
  for (const rule of rules) {
    if (rule.competitor && competitorAllowed(rel)) continue;
    if (!htmlMode && (rule.name === "${" || rule.name === "{{" || rule.name === "undefined" || rule.name === "NaN")) {
      if (rel.endsWith(".js") || rel.endsWith(".mjs") || rel.endsWith(".html")) continue;
    }
    if (rule.name === "socks" && competitorAllowed(rel)) continue;
    if (!rule.re.test(rule.sampleBrandExempt ? withoutSampleBrands : text)) continue;
    if (allowHit(ctx.allow?.bannedWords, rule.name, rel)) continue;
    results.push(hit({
      id: "T-06",
      page,
      selector: selector || rel,
      fingerprint: `banned ${rule.name} ${selector || rel}`,
      detail: `Banned pattern “${rule.name}”`,
      evidence: rel
    }));
  }
}

export async function runT06(ctx) {
  const results = [];
  for (const page of ctx.pages) {
    const visible = page.blocks.map((block) => block.text).join("\n");
    const hidden = hiddenText(page.$);
    scanBanned(`${visible}\n${hidden}`, page.rel, ctx, page.url, "text", results, { htmlMode: true });
    page.$("[data-q]").each((_, el) => {
      const template = el.attribs?.["data-q"] || "";
      const expanded = expandChip(template);
      const problems = chipProblems(expanded);
      if (!problems.length) return;
      results.push(hit({
        id: "T-06",
        page: page.url,
        selector: "[data-q]",
        fingerprint: `chip ${expanded.slice(0, 80)}`,
        detail: `Chip expands to “${expanded}” (${problems.join(", ")})`,
        evidence: template
      }));
    });
    const scripts = [];
    page.$("script").each((_, el) => scripts.push(page.$(el).html() || ""));
    for (const source of scripts) {
      for (const literal of jsStrings(source)) {
        if (literal.length < 4 || literal.length > 400) continue;
        scanBanned(literal, page.rel, ctx, page.url, "script", results, { htmlMode: false });
      }
    }
  }
  for (const item of ctx.texts) {
    if (item.rel.startsWith("qa/")) continue;
    scanBanned(item.text, item.rel, ctx, `/${item.rel}`, item.rel, results, { htmlMode: false });
  }
  return results;
}

export async function runT07(ctx) {
  const results = [];
  const email = ctx.facts.placeholders?.email;
  const url = ctx.facts.placeholders?.url;
  for (const page of ctx.pages) {
    page.$("input[placeholder], textarea[placeholder]").each((_, el) => {
      const placeholder = el.attribs?.placeholder || "";
      const type = (el.attribs?.type || el.name || "").toLowerCase();
      const name = (el.attribs?.name || el.attribs?.id || "").toLowerCase();
      const isEmail = type === "email" || /email/.test(name);
      const isUrl = type === "url" || /domain|url|website/.test(name);
      if (isEmail && placeholder !== email) {
        results.push(hit({
          id: "T-07",
          page: page.url,
          selector: el.attribs?.id ? `#${el.attribs.id}` : "input[placeholder]",
          fingerprint: `email placeholder ${placeholder}`,
          detail: `Email placeholder is “${placeholder}”, expected ${email}`,
          evidence: placeholder
        }));
      }
      if (isUrl && placeholder && placeholder !== url && !/^e\.g\./i.test(placeholder)) {
        if (placeholder !== url) {
          results.push(hit({
            id: "T-07",
            page: page.url,
            selector: el.attribs?.id ? `#${el.attribs.id}` : "input[placeholder]",
            fingerprint: `url placeholder ${placeholder}`,
            detail: `URL placeholder is “${placeholder}”, expected ${url}`,
            evidence: placeholder
          }));
        }
      }
      if (/goodmolecules\.com/i.test(placeholder)) {
        results.push(hit({
          id: "T-07",
          page: page.url,
          selector: "placeholder",
          fingerprint: "real brand placeholder",
          detail: "Placeholder uses a real brand"
        }));
      }
    });
  }
  return results;
}

const MONTHS = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11
};
const MONTH_RE = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),\s+(\d{4})\b/gi;
const ISO_RE = /\b(20\d{2})-(\d{2})-(\d{2})\b/g;
const DATE_CONTEXT = /\b(delivered\w*|generated\w*|scanned\w*|updated\w*|last scanned|last updated|as of)\b/i;

export function dateFindings(text, today, page, selector) {
  const results = [];
  const source = String(text || "");
  function consider(index, label, date, raw) {
    const before = source.slice(Math.max(0, index - 80), index);
    if (!DATE_CONTEXT.test(before) && !DATE_CONTEXT.test(label || "")) return;
    const isoDay = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    const ageDays = Math.round((todayDay - isoDay) / 86400000);
    if (ageDays < 0) {
      results.push(hit({
        id: "T-08",
        page,
        selector,
        fingerprint: `future ${raw}`,
        detail: `${raw} is after the CI date ${today.toISOString().slice(0, 10)}`,
        evidence: before.slice(-40) + raw
      }));
    } else if (ageDays > 30 && /last|updat|scann/i.test(before)) {
      results.push(hit({
        id: "T-08",
        status: "warn",
        page,
        selector,
        fingerprint: `stale ${raw}`,
        detail: `${raw} is ${ageDays} days before the CI date in an Updated/Last scanned context`,
        evidence: before.slice(-40) + raw
      }));
    }
  }
  for (const match of source.matchAll(MONTH_RE)) {
    const key = match[1].slice(0, 3).toLowerCase();
    const month = MONTHS[key];
    const date = new Date(Date.UTC(Number(match[3]), month, Number(match[2])));
    consider(match.index, "", date, match[0]);
  }
  for (const match of source.matchAll(ISO_RE)) {
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    consider(match.index, "", date, match[0]);
  }
  return results;
}

export async function runT08(ctx) {
  const today = ctx.today || new Date();
  const results = [];
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    const blob = `${page.blocks.map((block) => block.text).join("\n")}\n${page.html}`;
    results.push(...dateFindings(blob, today, page.url, "text"));
  }
  for (const file of walkFiles(ctx.root, (name) => name.endsWith(".js"))) {
    const rel = relPath(ctx.root, file);
    if (rel.startsWith("qa/")) continue;
    if (ctx.changedFiles && !ctx.changedFiles.has(rel)) continue;
    const text = fs.readFileSync(file, "utf8");
    results.push(...dateFindings(text, today, `/${rel}`, rel));
  }
  return results;
}

export async function runT09(ctx) {
  const results = [];
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    const h1 = page.$("h1").length;
    if (h1 !== 1 && !page.noindex) {
      results.push(hit({
        id: "T-09",
        page: page.url,
        selector: "h1",
        fingerprint: `h1 count ${h1}`,
        detail: `Page has ${h1} h1 elements; expected 1`
      }));
    }
    let last = 0;
    page.$("h1, h2, h3, h4, h5, h6").each((_, el) => {
      const level = Number((el.tagName || el.name || "h1").slice(1));
      if (last && level > last + 1) {
        results.push(hit({
          id: "T-09",
          page: page.url,
          selector: el.tagName || "h",
          fingerprint: `skip h${last}-h${level} ${(page.$(el).text() || "").slice(0, 40)}`,
          detail: `Heading level jumps from h${last} to h${level}`
        }));
      }
      last = level;
    });
    const seen = new Map();
    for (const block of page.blocks) {
      if (!["h1", "h2", "h3", "h4", "p"].includes(block.tag)) continue;
      const norm = block.text.replace(/\s+/g, " ").trim();
      if (norm.length < 25) continue;
      const sig = norm.slice(0, 30).toLowerCase();
      const prev = seen.get(sig);
      if (prev && prev !== norm) {
        /* similar prefix, not identical — still a duplicate heading pattern */
      }
      if (seen.has(norm)) {
        results.push(hit({
          id: "T-09",
          page: page.url,
          selector: block.selector,
          fingerprint: `duplicate ${norm.slice(0, 40)}`,
          detail: "Repeated heading or paragraph",
          evidence: norm.slice(0, 80)
        }));
      }
      seen.set(norm, norm);
      seen.set(sig, norm);
    }
  }
  return results;
}

function bannedFindings(text) {
  const results = [];
  scanBanned(text, "self-test/index.html", { allow: {} }, "/self-test/", "text", results, { htmlMode: true });
  return results;
}

export function selfTestT() {
  const glossary = {
    status: "confirmed",
    known_phrases: ["free public snapshot", "free snapshot", "free email test", "free question", "free test", "free run", "teaser", "free check", "free trial"],
    concepts: [{ canonical: "Free public snapshot" }, { canonical: "Free email test" }]
  };
  const banned = findTerminology("Start a free trial, or use the teaser. A free check is enough.", glossary);
  const clean = findTerminology("Run a Free public snapshot or the Free email test.", glossary);
  const chips = chipProblems(expandChip("Best {Category} brands to consider right now and why"));
  const future = dateFindings("Delivered Dec 8, 2026", new Date("2026-12-05T00:00:00Z"), "/sample/", "dd");
  const past = dateFindings("Delivered Nov 25, 2026", new Date("2026-12-05T00:00:00Z"), "/sample/", "dd");
  if (!banned.some((item) => item.phrase === "teaser")) throw new Error("T-05 missed teaser");
  if (!banned.some((item) => item.phrase === "free check")) throw new Error("T-05 missed free check");
  if (!banned.some((item) => item.phrase === "free trial")) throw new Error("T-05 missed free trial");
  if (clean.some((item) => item.kind === "forbidden")) throw new Error("T-05 flagged canonical copy");
  if (!chips.includes("Best your")) throw new Error("chip fixture did not catch Best your");
  if (!future.length) throw new Error("T-08 missed a future date");
  if (past.some((item) => item.status !== "warn")) throw new Error("recent past date should not fail");
  const sampleBrandCases = [
    { text: "Demo Brewgear", rule: "" },
    { text: "Sample data: how AI answers see Demo Brewgear.", rule: "" },
    { text: "Demo", rule: "Demo" },
    { text: "Demo Co", rule: "Demo" },
    { text: "Acme", rule: "Acme" },
    { text: "Placeholder Inc", rule: "Placeholder" },
    { text: "demo brewgear", rule: "Demo Brewgear (wrong case)" },
    { text: "DEMO BREWGEAR", rule: "Demo Brewgear (wrong case)" },
    { text: "demo Brewgear", rule: "Demo Brewgear (wrong case)" },
    { text: "Demo Brewgear and Demo Co", rule: "Demo" }
  ];
  for (const item of sampleBrandCases) {
    const found = bannedFindings(item.text);
    if (!item.rule) {
      if (found.length) throw new Error(`T-06 flagged the approved sample brand “${item.text}”: ${found.map((row) => row.detail).join(", ")}`);
      continue;
    }
    if (!found.some((row) => row.detail.includes(`“${item.rule}”`))) {
      throw new Error(`T-06 missed banned pattern “${item.rule}” in “${item.text}”`);
    }
  }
  const ordinaryDemoCopy = [
    "book a demo",
    "No demo call",
    "A demo form is not one of those pages.",
    "demo-user",
    "demo@citmark.com"
  ];
  for (const text of ordinaryDemoCopy) {
    const found = bannedFindings(text);
    if (found.length) throw new Error(`T-06 flagged ordinary “demo” copy “${text}”: ${found.map((row) => row.detail).join(", ")}`);
  }
  return true;
}
