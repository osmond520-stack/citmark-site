import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import Ajv from "ajv/dist/2020.js";
import { hit } from "../../lib/result.mjs";

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const RUN_RE = /(\d+)\s+(?:buyer\s+)?questions?\s*[×x]\s*(\d+)\s+(?:AI\s+)?engines?(?:\s*[×x]\s*(\d+)\s+rounds?)?(?:\s*(?:=|—|–|-)\s*(\d+)(?:\s+runs?)?)?/gi;
const ENGINE_COUNT_RE = /(?<!\$)\b(\d+|one|two|three|four|five|six|seven)\s+(?:AI\s+)?engines?\b/gi;
const SNAP_RE = /snap-[a-f0-9]{8}/gi;
const PRICE_RE = /\$(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/g;
const KNOWN_ENGINES = ["chatgpt", "gemini", "google aio / ai mode", "perplexity", "deepseek"];

function engineCount(formula) {
  return Array.isArray(formula.engines) ? formula.engines.length : Number(formula.engines);
}

export function formulasOf(facts) {
  return Object.entries(facts.formulas || {}).map(([id, formula]) => ({
    id,
    questions: formula.questions,
    engines: engineCount(formula),
    rounds: formula.rounds,
    total: formula.total
  }));
}

export function matchFormula(found, formulas) {
  const rounds = found.rounds || 1;
  const total = found.questions * found.engines * rounds;
  return formulas.find((formula) => {
    if (formula.questions !== found.questions || formula.engines !== found.engines) return false;
    if (found.rounds && formula.rounds !== found.rounds) return false;
    if (found.total && formula.total !== found.total) return false;
    if (!found.rounds && !found.total && formula.rounds !== 1 && formula.questions * formula.engines !== total) return false;
    return true;
  });
}

export function extractRuns(text) {
  const found = [];
  const source = String(text || "");
  for (const match of source.matchAll(RUN_RE)) {
    found.push({
      questions: Number(match[1]),
      engines: Number(match[2]),
      rounds: match[3] ? Number(match[3]) : 0,
      total: match[4] ? Number(match[4]) : 0,
      index: match.index,
      raw: match[0]
    });
  }
  return found;
}

function priceAllowed(ctx, rel, amount) {
  const allow = ctx.allow?.prices || {};
  if ((allow.allowed_amounts || []).some((row) => Number(row.amount) === amount)) return true;
  if ((allow.paths || []).some((prefix) => rel === prefix || rel.startsWith(prefix))) return true;
  return false;
}

function knownPrices(facts) {
  const prices = new Set();
  for (const plan of Object.values(facts.plans || {})) prices.add(Number(plan.price_usd));
  for (const addon of facts.addons || []) prices.add(Number(addon.price_usd));
  if (facts.formulas?.diagnosis?.price_usd != null) prices.add(Number(facts.formulas.diagnosis.price_usd));
  if (facts.plans?.team?.pitch_overage_price_usd != null) prices.add(Number(facts.plans.team.pitch_overage_price_usd));
  return prices;
}

export async function runF01(ctx) {
  const ajv = new Ajv({ allErrors: true, strict: false });
  const validate = ajv.compile(ctx.schema);
  if (validate(ctx.facts)) return [];
  return (validate.errors || []).map((error) => hit({
    id: "F-01",
    page: "/data/facts.json",
    selector: error.instancePath || "/",
    fingerprint: `schema ${error.instancePath} ${error.message}`,
    detail: `${error.instancePath || "/"} ${error.message}`
  }));
}

export async function runF02(ctx) {
  const results = [];
  const known = knownPrices(ctx.facts);
  function scan(text, page, rel) {
    for (const match of String(text).matchAll(PRICE_RE)) {
      const amount = Number(match[1].replace(/,/g, ""));
      if (known.has(amount)) continue;
      if (priceAllowed(ctx, rel, amount)) continue;
      results.push(hit({
        id: "F-02",
        page,
        selector: match[0],
        fingerprint: `price ${match[0]}`,
        detail: `${match[0]} is not a price in data/facts.json`,
        evidence: text.slice(Math.max(0, match.index - 40), match.index + 40).replace(/\s+/g, " ")
      }));
    }
  }
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    const text = page.blocks.map((block) => block.text).join("\n");
    scan(text, page.url, page.rel);
  }
  for (const item of ctx.texts) {
    if (!/\.(md|txt)$/.test(item.rel) && item.rel !== "llms.txt") continue;
    scan(item.text, `/${item.rel}`, item.rel);
  }
  return results;
}

export async function runF03(ctx) {
  const results = [];
  const retired = ctx.facts.retired_strings || [];
  function scan(text, page, rel) {
    for (const phrase of retired) {
      const re = phrase.startsWith("$")
        ? new RegExp(`${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\d)`, "g")
        : new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (!re.test(text)) continue;
      const allowed = (ctx.allow?.retired || []).some((row) => row.phrase === phrase && (row.path === rel || (row.path && rel.startsWith(row.path))));
      if (allowed) continue;
      results.push(hit({
        id: "F-03",
        page,
        selector: phrase,
        fingerprint: `retired ${phrase}`,
        detail: `Retired string “${phrase}” is still present`,
        evidence: rel
      }));
    }
  }
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    const text = page.blocks.map((block) => block.text).join("\n");
    scan(text, page.url, page.rel);
  }
  for (const item of ctx.texts) {
    if (item.rel.startsWith("qa/")) continue;
    if (!/\.(md|txt)$/.test(item.rel) && item.rel !== "llms.txt") continue;
    scan(item.text, `/${item.rel}`, item.rel);
  }
  return results;
}

export async function runF04(ctx) {
  const results = [];
  const formulas = formulasOf(ctx.facts);
  const allowedCounts = new Set(formulas.map((formula) => formula.engines));
  allowedCounts.add(ctx.facts.engines?.public_claim_count);
  function scan(text, page) {
    for (const found of extractRuns(text)) {
      if (!matchFormula(found, formulas)) {
        results.push(hit({
          id: "F-04",
          page,
          selector: found.raw,
          fingerprint: `run ${found.raw}`,
          detail: `Run math “${found.raw}” does not match a registered formula`,
          evidence: found.raw
        }));
      }
    }
    const free = extractRuns(text).filter((found) => {
      const hitFormula = matchFormula(found, formulas);
      return hitFormula && (hitFormula.id === "public_snapshot" || hitFormula.id === "email_test");
    });
    const kinds = new Set(free.map((found) => `${found.questions}x${found.engines}`));
    if (kinds.size >= 2) {
      for (const found of free) {
        const around = text.slice(Math.max(0, found.index - 400), found.index + found.raw.length + 400);
        if (!/different|separate|not the same|instead of/i.test(around)) {
          results.push(hit({
            id: "F-04",
            page,
            selector: found.raw,
            fingerprint: `two free formulas ${found.raw}`,
            detail: "Page states both free formulas without saying they are different",
            evidence: around.replace(/\s+/g, " ").slice(0, 180)
          }));
          break;
        }
      }
    }
    for (const match of text.matchAll(ENGINE_COUNT_RE)) {
      const raw = match[1].toLowerCase();
      const count = WORDS[raw] || Number(raw);
      if (!allowedCounts.has(count)) {
        results.push(hit({
          id: "F-04",
          page,
          selector: match[0],
          fingerprint: `engine count ${match[0]}`,
          detail: `“${match[0]}” is not 3 (public snapshot) or 5 (public claim / email test / diagnosis)`,
          evidence: text.slice(Math.max(0, match.index - 30), match.index + 40).replace(/\s+/g, " ")
        }));
      }
    }
  }
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    scan(page.blocks.map((block) => block.text).join("\n"), page.url);
  }
  const llms = ctx.texts.find((item) => item.rel === "llms.txt");
  if (llms) scan(llms.text, "/llms.txt");
  return results;
}

function sentences(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 20 && item.length < 280);
}

export async function runF05(ctx) {
  const topics = {
    refund_policy: /\brefund/i,
    auto_recheck: /\b(re-?check|automatic daily|started manually|not automatic)/i,
    limits: /\b(daily (?:free )?limit|usage is below|runs?\b.{0,20}limit)/i,
    points: /\bpoints?\b/i,
    legacy_plans: /\b(starter|founding offer|old plan|legacy plan)\b/i,
    signup_methods: /\b(shopify|sign in with google|continue with google|email code)\b/i
  };
  const registry = ctx.allow?.pending || { phrasings: [] };
  const known = new Set((registry.phrasings || []).map((row) => `${row.topic}|${row.text}`));
  const bootstrapping = known.size === 0;
  const discovered = [];
  const results = [];
  const corpus = [];
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    for (const block of page.blocks) corpus.push({ page: page.url, text: block.text });
  }
  for (const item of ctx.texts) {
    if (item.rel === "llms.txt" || item.rel.endsWith(".md")) corpus.push({ page: `/${item.rel}`, text: item.text });
  }
  for (const block of corpus) {
    for (const sentence of sentences(block.text)) {
      for (const [topic, re] of Object.entries(topics)) {
        if (ctx.facts.pending_owner?.[topic] != null) continue;
        if (!re.test(sentence)) continue;
        const row = { topic, text: sentence };
        const id = `${topic}|${sentence}`;
        if (known.has(id) || bootstrapping) {
          if (bootstrapping) discovered.push(row);
          results.push(hit({
            id: "F-05",
            status: "pending_owner",
            page: block.page,
            selector: topic,
            fingerprint: id.slice(0, 120),
            detail: sentence,
            evidence: topic
          }));
        } else if (!ctx.discoverPending) {
          results.push(hit({
            id: "F-05",
            page: block.page,
            selector: topic,
            fingerprint: `new ${id.slice(0, 100)}`,
            detail: `New ${topic} phrasing: ${sentence}`,
            evidence: topic
          }));
        } else {
          results.push({ discover: row });
        }
      }
    }
  }
  if (bootstrapping && discovered.length && ctx.qaDir) {
    writePending(path.join(ctx.qaDir, "allowlist/pending-owner.json"), discovered);
  }
  return results;
}

export async function runF06(ctx) {
  const results = [];
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    page.$("a[href]").each((_, el) => {
      const href = el.attribs?.href || "";
      const text = page.$(el).text().replace(/\s+/g, " ").trim();
      if (/try one free question/i.test(text) && /\/diagnosis\/?/.test(href)) {
        results.push(hit({
          id: "F-06",
          page: page.url,
          selector: `a[href="${href}"]`,
          fingerprint: "try one free question to diagnosis",
          detail: "“Try one free question” links to /diagnosis/",
          evidence: text
        }));
      }
      if (/\bfree\b/i.test(text) && /checkout|creem\.io|\/buy\b/i.test(href)) {
        results.push(hit({
          id: "F-06",
          page: page.url,
          selector: `a[href="${href}"]`,
          fingerprint: `free to checkout ${href}`,
          detail: "A free control points at checkout",
          evidence: text
        }));
      }
    });
  }
  return results;
}

export async function runF07(ctx) {
  const results = [];
  const allowed = new Set((ctx.pageConfig?.pages || []).filter((page) => page.snapshotIdAllowed).map((page) => page.path));
  for (const page of ctx.pages) {
    if (page.isTemplate) continue;
    const html = page.html.replace(/<!--[\s\S]*?-->/g, " ");
    const footer = page.$("footer").text();
    const ids = new Set();
    for (const match of html.matchAll(SNAP_RE)) ids.add(match[0]);
    for (const id of ids) {
      const inFooter = new RegExp(id, "i").test(footer);
      if (inFooter || !allowed.has(page.url)) {
        results.push(hit({
          id: "F-07",
          page: page.url,
          selector: inFooter ? "footer" : "body",
          fingerprint: `snap ${id} ${inFooter ? "footer" : "page"}`,
          detail: inFooter
            ? `${id} is in the footer`
            : `${id} appears on a page that is not snapshotIdAllowed`,
          evidence: id
        }));
      }
    }
  }
  return results;
}

function normalizeChrome(html) {
  return String(html || "")
    .replace(/\b20\d{2}\b/g, "YEAR")
    .replace(/\saria-current="[^"]*"/g, "")
    .replace(/\sdata-nav-current="[^"]*"/g, "")
    .replace(/\bcurrent\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function runF08(ctx) {
  const results = [];
  const rows = [];
  for (const page of ctx.allPages || ctx.pages) {
    if (page.isTemplate || page.noindex) continue;
    const footer = page.$("footer").first().html();
    const header = page.$("header").first().html() || page.$("#hdr").first().html();
    if (!footer || !header) continue;
    rows.push({
      page: page.url,
      footer: createHash("sha256").update(normalizeChrome(footer)).digest("hex").slice(0, 12),
      header: createHash("sha256").update(normalizeChrome(header)).digest("hex").slice(0, 12)
    });
  }
  function outliers(field) {
    const counts = new Map();
    for (const row of rows) counts.set(row[field], (counts.get(row[field]) || 0) + 1);
    let best = "";
    let bestN = -1;
    for (const [hash, count] of counts) {
      if (count > bestN) {
        best = hash;
        bestN = count;
      }
    }
    return rows.filter((row) => row[field] !== best).map((row) => ({ ...row, field, hash: row[field], canonical: best }));
  }
  for (const row of [...outliers("footer"), ...outliers("header")]) {
    results.push(hit({
      id: "F-08",
      page: row.page,
      selector: row.field,
      fingerprint: `${row.field} ${row.hash}`,
      detail: `${row.field} DOM hash ${row.hash} differs from the common ${row.canonical}`,
      evidence: row.field
    }));
  }
  return results;
}

export function selfTestF() {
  const facts = {
    formulas: {
      public_snapshot: { questions: 3, engines: ["ChatGPT", "Perplexity", "Gemini"], rounds: 1, total: 9 },
      email_test: { questions: 1, engines: 5, rounds: 3, total: 15 },
      diagnosis: { questions: 15, engines: 5, rounds: 3, total: 225 }
    }
  };
  const formulas = formulasOf(facts);
  const ok = matchFormula({ questions: 3, engines: 3, rounds: 0, total: 0 }, formulas);
  const bad = matchFormula({ questions: 9, engines: 9, rounds: 1, total: 81 }, formulas);
  const runs = extractRuns("15 buyer questions × 5 engines × 3 rounds = 225 runs");
  if (!ok || bad) throw new Error("formula matcher failed");
  if (runs[0]?.total !== 225) throw new Error("run regex failed");
  const price = "$129".match(PRICE_RE);
  if (!price) throw new Error("price regex missed $129");
  return true;
}

export function pendingDiscoveries(results) {
  return results.filter((row) => row.discover).map((row) => row.discover);
}

export function writePending(file, rows) {
  const seen = new Set();
  const phrasings = [];
  for (const row of rows) {
    const key = `${row.topic}|${row.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    phrasings.push({ topic: row.topic, text: row.text, added: "2026-12-05" });
  }
  phrasings.sort((a, b) => `${a.topic}${a.text}`.localeCompare(`${b.topic}${b.text}`));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ phrasings }, null, 2)}\n`);
  return phrasings.length;
}
