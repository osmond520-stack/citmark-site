import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { hit } from "../lib/result.mjs";
import { chipProblems } from "../checks/static/t-checks.mjs";

const qaDir = path.resolve(import.meta.dirname, "..");
const pages = JSON.parse(fs.readFileSync(path.join(qaDir, "pages.json"), "utf8")).pages
  .filter((page) => !page.file.startsWith("_templates/") && !page.file.startsWith("docs/"));
const shard = process.env.QA_SHARD || "1/1";
const [index, total] = shard.split("/").map(Number);
const mine = pages.filter((_, i) => i % total === (index - 1));
const outFile = process.env.QA_RESULTS || path.join(qaDir, "out", "results-functional.json");
const allowHosts = (JSON.parse(fs.readFileSync(path.join(qaDir, "allowlist/external-hosts.json"), "utf8")).hosts || [])
  .map((row) => row.host);
const controlAllow = JSON.parse(fs.readFileSync(path.join(qaDir, "allowlist/controls.json"), "utf8")).entries || [];

test.describe.configure({ mode: "serial" });

// Results land incrementally: each test appends its own rows as it finishes,
// so a timeout in one page can no longer take the whole suite's results down.
function appendResults(rows) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  let previous = [];
  if (fs.existsSync(outFile)) {
    try { previous = JSON.parse(fs.readFileSync(outFile, "utf8")); } catch { previous = []; }
  }
  fs.writeFileSync(outFile, JSON.stringify(previous.concat(rows), null, 2));
}

test.beforeAll(() => {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, "[]");
});

for (const entry of mine) {
  test(`functional ${entry.path}`, async ({ browser }) => {
    test.skip(test.info().project.name !== "chromium", "functional smoke runs in chromium");
    const results = [];
    const browserContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const page = await browserContext.newPage();
    page.setDefaultTimeout(8000);
    const consoleErrors = [];
    const failed = [];
    page.on("pageerror", (error) => consoleErrors.push(String(error).slice(0, 180)));
    page.on("requestfailed", (request) => {
      const url = request.url();
      if (url.startsWith("data:")) return;
      failed.push(url.slice(0, 160));
    });
    await page.goto(entry.path, { waitUntil: "domcontentloaded" }).catch((error) => {
      results.push(hit({ id: "X-01", page: entry.path, fingerprint: "load failed", detail: error.message }));
    });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))).catch(() => {});
    for (const message of consoleErrors) {
      results.push(hit({ id: "A-08", page: entry.path, selector: "pageerror", fingerprint: `pageerror ${message.slice(0, 80)}`, detail: message }));
    }
    for (const url of failed) {
      let host = "";
      try { host = new URL(url).hostname; } catch { host = url; }
      const allowed = allowHosts.some((item) => host === item || host.endsWith(`.${item}`));
      results.push(hit({
        id: "A-08",
        status: allowed ? "warn" : "fail",
        page: entry.path,
        selector: host,
        fingerprint: `request ${host}`,
        detail: allowed ? `Allowlisted host failed to load: ${host}` : `Failed request ${url}`,
        evidence: url
      }));
    }
    if (entry.path === "/diagnosis/" || entry.path === "/free-snapshot/" || entry.path === "/sample-report/") {
      await exerciseSpecial(page, entry.path, results);
    }
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await deadControls(page, entry.path, width, results);
    }
    await page.close();
    await browserContext.close();
    appendResults(results);
  });
}

test("functional dashboard mock", async ({ browser }) => {
  test.skip(test.info().project.name !== "chromium", "functional smoke runs in chromium");
  const results = [];
  await dashboardMock(browser, results);
  appendResults(results);
});

test("webkit overflow subset @webkit", async ({ page }) => {
  test.skip(test.info().project.name !== "webkit", "webkit project only");
  const results = [];
  const keys = pages.filter((entry) => entry.key).slice(0, 8);
  for (const entry of keys) {
    for (const width of [375, 390, 430]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(entry.path, { waitUntil: "domcontentloaded" }).catch(() => {});
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) {
        results.push(hit({
          id: "L-01",
          page: entry.path,
          width: `${width}x800`,
          fingerprint: "webkit overflow",
          detail: `WebKit overflow ${Math.round(overflow)}px`,
          evidence: "webkit"
        }));
      }
    }
  }
  appendResults(results);
});

function contextDestroyed(error) {
  const message = String((error && error.message) || error || "");
  return /execution context was destroyed|frame was detached|context with specified id|navigat/i.test(message);
}

async function deadControls(page, pageUrl, width, results) {
  const handles = await page.locator("button, [role=button], [role=tab], summary, .chip, a[href^='#']").all();
  let checked = 0;
  for (const handle of handles) {
    if (checked > 25) break;
    const visible = await handle.isVisible().catch(() => false);
    if (!visible) continue;
    const meta = await handle.evaluate((el) => ({
      tag: el.tagName,
      type: (el.getAttribute("type") || "").toLowerCase(),
      text: (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 60),
      href: el.getAttribute("href") || ""
    })).catch(() => null);
    if (!meta) continue;
    if (meta.type === "submit") continue;
    if (meta.href && !meta.href.startsWith("#")) continue;
    const selector = meta.text || meta.tag;
    if (controlAllow.some((row) => row.page === pageUrl && selector.includes(row.text || "___"))) continue;
    checked += 1;
    let before = null;
    let after = null;
    try {
      await page.evaluate(() => {
        window.__qaMut = 0;
        if (window.__qaObs) window.__qaObs.disconnect();
        window.__qaObs = new MutationObserver(() => { window.__qaMut += 1; });
        window.__qaObs.observe(document.documentElement, { attributes: true, childList: true, subtree: true });
      });
      before = await page.evaluate(() => ({ hash: location.hash, y: window.scrollY }));
      await handle.click({ timeout: 800, noWaitAfter: true }).catch(() => {});
      await page.waitForTimeout(40);
      after = await page.evaluate(() => ({ hash: location.hash, y: window.scrollY, mut: window.__qaMut || 0 }));
    } catch (error) {
      if (!contextDestroyed(error)) throw error;
      await page.goto(pageUrl, { waitUntil: "domcontentloaded" }).catch(() => {});
      continue;
    }
    const changed = after.mut > 0 || after.hash !== before.hash || Math.abs(after.y - before.y) > 4;
    if (!changed) {
      results.push(hit({
        id: "X-01",
        page: pageUrl,
        width: String(width),
        selector: selector,
        fingerprint: `dead ${selector}`,
        detail: `Control “${selector}” produced no observable change`,
        evidence: `${width}px`
      }));
    }
  }
}

async function exerciseSpecial(page, pageUrl, results) {
  if (pageUrl === "/diagnosis/") {
    const chips = page.locator("#qChips [data-q]");
    const count = await chips.count();
    for (let i = 0; i < count; i += 1) {
      const chip = chips.nth(i);
      await chip.click().catch(() => {});
      const value = await page.locator("#tsQuestion").inputValue().catch(() => "");
      const problems = chipProblems(value);
      if (problems.length) {
        results.push(hit({
          id: "X-03",
          page: pageUrl,
          selector: "#tsQuestion",
          fingerprint: `chip ${value.slice(0, 80)}`,
          detail: `Chip text “${value}” (${problems.join(", ")})`,
          evidence: value
        }));
      }
    }
    await formStates(page, pageUrl, "#teaserForm", results);
  }
  if (pageUrl === "/free-snapshot/") await formStates(page, pageUrl, "#snapForm", results);
  if (pageUrl === "/sample-report/") await mediaAndLanguage(page, pageUrl, results);
  await turnstile(page, pageUrl, results);
}

async function formStates(page, pageUrl, formSelector, results) {
  const form = page.locator(formSelector);
  if (!await form.count()) return;
  const requests = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") requests.push(request.url());
  });
  await form.locator("button[type=submit], input[type=submit]").first().click().catch(() => {});
  await page.waitForTimeout(50);
  const errorVisible = await page.locator("[role=alert], .err.show, .field-err, .form-msg.err, #teaserErr").first().isVisible().catch(() => false);
  if (!errorVisible) {
    results.push(hit({
      id: "X-02",
      page: pageUrl,
      selector: formSelector,
      fingerprint: "empty submit",
      detail: "Empty submit did not show a visible error",
      evidence: formSelector
    }));
  }
  if (requests.length) {
    results.push(hit({
      id: "X-02",
      page: pageUrl,
      selector: formSelector,
      fingerprint: "empty submit request",
      detail: "Empty submit sent a request",
      evidence: requests[0]
    }));
  }
  const email = form.locator("input[type=email]").first();
  if (await email.count()) {
    await email.fill("a@b");
    await form.locator("button[type=submit]").first().click().catch(() => {});
    const invalid = await page.locator(".err.show, [role=alert], .form-msg.err, #teaserErr").first().isVisible().catch(() => false);
    if (!invalid) {
      results.push(hit({
        id: "X-02",
        page: pageUrl,
        selector: "input[type=email]",
        fingerprint: "invalid email",
        detail: "Invalid email a@b did not show a visible error"
      }));
    }
  }
}

async function mediaAndLanguage(page, pageUrl, results) {
  const play = page.locator("#play-btn");
  if (await play.count()) {
    await play.click().catch(() => {});
    await page.waitForTimeout(700);
    const state = await page.evaluate(() => {
      const audio = document.getElementById("voice-audio");
      const bar = document.querySelector("#voice-track");
      const note = document.querySelector(".voice .note, .voice .cap");
      return {
        time: audio ? audio.currentTime : 0,
        error: audio && audio.error ? audio.error.code : 0,
        network: audio ? audio.networkState : 0,
        paused: audio ? audio.paused : true,
        value: bar ? bar.getAttribute("aria-valuenow") : "0",
        text: note ? note.textContent : ""
      };
    });
    const missing = !state.time || state.time < 0.5 || state.network === 3 || state.error;
    const saysUnavailable = /unavailable|could not|failed to load|not available/i.test(state.text || "");
    const barMoved = Number(state.value) > 0;
    if (missing && (barMoved || !saysUnavailable)) {
      results.push(hit({
        id: "X-04",
        page: pageUrl,
        selector: "#play-btn",
        fingerprint: "missing audio plays",
        detail: "Voice file is missing but the player shows progress instead of an unavailable message",
        evidence: `currentTime=${state.time} aria-valuenow=${state.value}`
      }));
    }
  }
  const chinese = page.locator("[data-lang='zh']");
  if (await chinese.count()) {
    const before = page.url();
    await chinese.click().catch(() => {});
    const after = await page.evaluate(() => ({ url: location.href, lang: document.documentElement.lang, disabled: document.querySelector("[data-lang='zh']")?.hasAttribute("disabled") }));
    if (after.url === before && !/^zh/i.test(after.lang || "") && !after.disabled) {
      results.push(hit({
        id: "X-05",
        page: pageUrl,
        selector: "[data-lang=zh]",
        fingerprint: "chinese toggle",
        detail: "Chinese toggle does not open a translated page and is not disabled",
        evidence: after.lang || "no lang"
      }));
    }
  }
}

async function turnstile(page, pageUrl, results) {
  const html = await page.content();
  if (!/turnstile\.render/.test(html)) return;
  if (!/language\s*:\s*["']en["']|data-language\s*=\s*["']en["']/.test(html)) {
    results.push(hit({
      id: "X-06",
      page: pageUrl,
      selector: "turnstile.render",
      fingerprint: "turnstile language",
      detail: "Turnstile render options do not set language: \"en\"",
      evidence: "source"
    }));
  }
  await page.route("**/*challenges.cloudflare.com/**", async (route) => {
    if (route.request().url().includes("api.js")) {
      await route.fulfill({
        contentType: "application/javascript",
        body: "window.turnstile={render:function(sel,opts){var el=document.querySelector(sel); if(!el) return; el.innerHTML=(!opts.language||opts.language!=='en')?'<span>请完成验证</span>':'<span>Verify you are human</span>';}}; if(window.onloadTurnstileCallback) window.onloadTurnstileCallback();"
      });
      return;
    }
    await route.abort();
  });
  await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(400);
  const widget = await page.locator("#turnstile-widget").innerText().catch(() => "");
  if (/[\u3400-\u9fff]/.test(widget)) {
    results.push(hit({
      id: "X-06",
      page: pageUrl,
      selector: "#turnstile-widget",
      fingerprint: "turnstile cjk",
      detail: "Turnstile widget rendered CJK text because language is not English",
      evidence: widget.slice(0, 40)
    }));
  }
  await page.unroute("**/*challenges.cloudflare.com/**");
  await page.route("**/*challenges.cloudflare.com/**", (route) => route.abort());
  await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(11000);
  const failed = page.locator(".ts-failed.show, #tsFailed.show");
  const shown = await failed.first().isVisible().catch(() => false);
  const retry = await page.getByRole("button", { name: /retry/i }).count();
  if (!shown || !retry) {
    results.push(hit({
      id: "X-06",
      page: pageUrl,
      selector: "#turnstile-widget",
      fingerprint: "turnstile fallback",
      detail: shown
        ? "Turnstile failure has no Retry control"
        : "Blocking Turnstile left no styled failure message",
      evidence: "challenges.cloudflare.com blocked"
    }));
  }
  await page.unroute("**/*challenges.cloudflare.com/**");
}

async function dashboardMock(browser, results) {
  const browserContext = await browser.newContext();
  const page = await browserContext.newPage();
  await page.route("**/dashboard*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('mode: "http"', 'mode: "mock"');
    await route.fulfill({ response, body, contentType: "text/html; charset=utf-8" });
  });
  await page.goto("/dashboard/", { waitUntil: "domcontentloaded" }).catch((error) => {
    results.push(hit({ id: "X-08", page: "/dashboard/", fingerprint: "dashboard load", detail: error.message }));
  });
  const mode = await page.evaluate(() => (typeof api === "undefined" ? "" : api.mode)).catch(() => "");
  if (mode && mode !== "mock") {
    results.push(hit({ id: "X-08", page: "/dashboard/", fingerprint: "mock mode", detail: `api.mode is ${mode}` }));
  }
  const views = await page.locator("[data-view]").evaluateAll((els) => [...new Set(els.map((el) => el.getAttribute("data-view")))]);
  for (const view of views) {
    const entry = page.locator(`[data-view="${view}"]`).first();
    if (!await entry.isVisible().catch(() => false)) continue;
    await entry.click({ timeout: 2000 }).catch(() => {});
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 1) {
      results.push(hit({
        id: "X-08",
        page: "/dashboard/",
        selector: `[data-view=${view}]`,
        fingerprint: `dashboard overflow ${view}`,
        detail: `Dashboard view ${view} overflows by ${Math.round(overflow)}px`
      }));
    }
  }
  await browserContext.close();
}
