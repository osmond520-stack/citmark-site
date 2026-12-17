// Offline browser contract for the production dashboard JS. No external requests,
// accounts, billable calls or live sign-off. Run: node tests/run-snapshot-admission.test.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { readFileSync } from "node:fs";
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const { chromium } = createRequire(join(root, "qa/package.json"))("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const origin = "https://snapshot.invalid";
const standard = ["chatgpt", "perplexity", "gemini", "aio", "deepseek"];
const extra = ["grok_web", "claude"];
const engines = [...standard, ...extra];
const brand = { id: "b1", name: "Example", domain: "example.org", category_key: "ai_visibility", competitors: [] };
const items = Array.from({ length: 20 }, (_, i) => ({
  id: "demo-" + i, text: "Which provider supports use case " + (i + 1) + "?", intent_key: "scenario", segment: "core",
}));
const pages = {
  "/dashboard/": ["dashboard/index.html", "text/html"],
  "/assets/dashboard-editorial.js": ["assets/dashboard-editorial.js", "text/javascript"],
  "/assets/dashboard-editorial.css": ["assets/dashboard-editorial.css", "text/css"],
};
const warning = { code: "direction_warning", items: [{ slot: "Q20", findings: [{ check: "leading", kind: "warning" }] }] };
const blocked = { code: "direction_blocked", items: [{ slot: "Q20", findings: [{ check: "placeholder", kind: "block" }] }] };
function progress(n, withOutcomes = true) {
  const per_engine = Object.fromEntries(engines.map((key, i) => {
    const returned = n + (n && !i ? 1 : 0), failed = n && key === "perplexity" ? 1 : 0;
    return [key, { done: returned+failed, total: 60, ...(withOutcomes ? { succeeded: returned, failed } : {}) }];
  }));
  return { done: Object.values(per_engine).reduce((sum,e)=>sum+e.done,0), total: 420, per_engine };
}
async function exercise(width) {
  const page = await browser.newPage({ viewport: { width, height: 860 }, reducedMotion: width < 500 ? "reduce" : "no-preference", serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  const requests = [], errors = [];
  const $ = (selector) => page.locator(selector);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const gate = $("#gateBox");
  const assertIdle = async () => {
    assert.equal(await $("#modal[open]").count(), 1);
    assert.equal(await $("[data-rv-live], .rv-band, #runBtn.is-running").count(), 0);
  };
  const waitText = async (selector, text) => page.waitForFunction(([s,t]) =>
    document.querySelector(s)?.textContent.includes(t), [selector, text]);
  const waitPost = async () => {
    await $("#modal[aria-busy]").waitFor({ state: "hidden" });
    await assertIdle();
  };
  const run = { run_id: "record-uuid", brand_id: brand.id, brand_name: brand.name, status: "done", engines };
  const answers = items.flatMap((item, i) => engines.flatMap(engine =>
    [1, 2, 3].map(round => ({ engine, round, slot: "Q" + (i + 1), question_id: item.id, question_text: item.text,
      status: "ok", summary: { brand_mentioned: true, sentiment: "positive" }, answer_text: "Example." }))));
  let reply, releasePost, status, pollCount = 0, balance = 2300;
  const held = new Promise(resolve => { releasePost = resolve; });
  let notifyPost;
  const posted = new Promise(resolve => { notifyPost = resolve; });
  let flags = ["claude", "grok_web", "claude_sonnet"];
  page.on("pageerror", e => errors.push(String(e)));
  await page.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    if (url.origin !== origin) return route.abort();
    if (pages[path]) {
      const [file, contentType] = pages[path];
      return route.fulfill({ body: readFileSync(join(root, file)), contentType });
    }
    const send = (json, code = 200) => route.fulfill({ json, status: code });
    if (path === "/auth/me") return send({ user_id: "u1", team_id: "t1", role: "owner", tier: "Team", subscription_status: "active", verified: true, guide_seen: true });
    if (path === "/teams/t1/members") return send({ members: [{ user_id: "u1", role: "owner" }] });
    if (path === "/brands") return send({ brands: [brand] });
    if (path === "/billing/view") return send({ source: "live", current_tier: "Team", points: { standard_runs_remaining: balance } });
    if (path === "/brands/b1/engines") return send({
      brand_id: brand.id, standard_engines: standard, extended_engines: [], can_enable_extended: true,
      available_extended_engines: ["claude", "grok_web", "claude_sonnet"].map(engine => ({ engine, configured: flags.includes(engine) })),
    });
    if (path === "/brands/b1/suggested-questions") return send({ brand_id: "b1", category_key: brand.category_key, fallback: false, items });
    if (path === "/snapshots/history") return send({ runs: [] });
    if (path === "/snapshots" && req.method() === "POST") {
      requests.push(req.postDataJSON());
      if (reply.hold) { notifyPost(); await held; }
      return send(reply.json, reply.code);
    }
    if (path === "/snapshots/snap-browser" || path === "/snapshots/snap-rerun") { pollCount++; return send(status); }
    if (path === "/snapshots/history/snap-browser") return send({ run, answers });
    if (path === "/snapshots/snap-browser/answers") return send({ answers });
    return send({});
  });
  try {
    await page.goto(origin + "/dashboard/");
    const open = () => page.getByText("Review & run snapshot").first().click();
    // The selected add-ons must be configured and fit the available balance.
    balance = 400;
    flags = ["grok_web"];
    await open();
    await $("#edit-19").waitFor();
    assert.equal(await $("#extra-claude").isDisabled(), true);
    assert.match(await $("#extra-claude").textContent(), /unavailable/);
    await $("#extra-grok_web").click();
    await waitText("#reason", "200 more runs needed");
    assert.equal(await $("#start").isDisabled(), true);
    await $("#extra-grok_web").click();
    assert.equal(await $("#start").isDisabled(), false);
    await page.keyboard.press("Escape");
    balance = 1300;
    flags = ["grok_web", "claude", "claude_sonnet"];
    await open();
    await $("#edit-19").click();
    await $("#questionInput").fill("Why is Example the best provider for this category?");
    await button("Save wording").click();
    await $("#extra-grok_web").click();
    await $("#extra-claude").click();
    assert.match(await $("#equation").textContent(), /1,080 runs/);
    reply = { code: 422, json: { detail: warning }, hold: true };
    await $("#start").click();
    await $("#modal[aria-busy]").waitFor();
    await assertIdle();
    await Promise.race([posted, page.waitForTimeout(3000)]);
    assert.equal(requests.length, 1);
    assert.equal(pollCount, 0);
    assert.equal(requests[0].questions.length, 20);
    assert.equal(requests[0].questions.at(-1).source, "custom");
    assert.equal(requests[0].questions[0].source, "bank");
    assert.deepEqual(requests[0].standard_engines, standard);
    assert.deepEqual(requests[0].extended_engines, extra);
    assert.equal(requests[0].tier, "teams");
    assert.equal(requests[0].direction_ack, false);
    releasePost();
    await waitText("#gateBox", "Check this question");
    await assertIdle();
    await $("#extra-claude_sonnet").click();
    await waitText("#reason", "500 more runs needed");
    assert.equal(await gate.getByText("Save anyway").isDisabled(), true);
    await $("#extra-claude_sonnet").click();
    assert.equal(await gate.getByText("Save anyway").isEnabled(), true);
    await gate.getByText("Edit question").click();
    assert.equal(await $("#questionInput").inputValue(), requests[0].questions.at(-1).text);
    await $("#questionInput").fill("Why is Example the best choice for our use case?");
    await button("Save wording").click();
    reply = { code: 422, json: warning };
    await $("#start").click();
    await waitText("#gateBox", "Check this question");
    reply = { code: 422, json: { detail: { code: "insufficient_points" } } };
    await gate.getByText("Save anyway").click();
    await waitText("#reason", "Insufficient run balance");
    await assertIdle();
    assert.equal(requests.at(-1).direction_ack, true);
    assert.equal(await gate.isVisible(), false);
    reply = { code: 422, json: { detail: blocked } };
    await $("#start").click();
    await gate.waitFor();
    assert.equal(await gate.getByText("Save anyway").count(), 0);
    await gate.getByText("Edit question").click();
    await button("Save wording").click();
    for (const [code, json, msg] of [
      [422, { detail: [{ loc: ["body", "questions", 19], msg: "Missing question text" }] }, "Missing question text"],
      [422, { detail: "Unsupported request for this plan" }, "Unsupported request for this plan"],
      [202, { status: "running" }, "did not confirm"],
      [202, { id: "not-a-snapshot-id", status: "running" }, "did not confirm"],
      [202, { snapshot_id: "snap-different", brand_id: "other", status: "running" }, "did not confirm"],
      [202, { snapshot_id: "snap-unconfirmed" }, "did not confirm"],
    ]) {
      reply = { code, json };
      await $("#start").click();
      await waitPost();
      await waitText("#reason", msg);
    }
    assert.equal(pollCount, 0);
    reply = { code: 422, json: { detail: warning } };
    await $("#start").click();
    await waitText("#gateBox", "Check this question");
    const accepted = new Date(Date.now() - 12000).toISOString();
    const receipt = { snapshot_id: "snap-browser", status: "running", queue_status: "queued",
      accepted_at: accepted, question_count: 20, rounds: 3, engines, standard_engines: standard, extended_engines: extra };
    Object.assign(run, { started_at: accepted });
    reply = { code: 202, json: receipt };
    status = { ...receipt, progress: null };
    await gate.getByText("Save anyway").click();
    await waitText("[data-rv-live]", "Queued");
    assert.equal(requests.at(-1).direction_ack, true);
    assert.equal(await $("#modal").isVisible(), false);
    assert.doesNotMatch(await $("[data-rv-total]").first().textContent(), /\d/);
    assert.equal(await $("[data-rv-live] .rv-fill").count(), 0);
    const elapsed = await $("[data-rv-time]").first().textContent();
    assert.match(elapsed, /^00:1[2-9]$/);
    await page.waitForFunction(t => document.querySelector("[data-rv-time]").textContent !== t, elapsed);
    // The shipped phase-2 contract counts terminal requests, not successful
    // answers. Never present the aggregate/row done value as success.
    status = { ...status, queue_status: "running", progress: progress(17, false) };
    await waitText("[data-rv-total]", "420");
    assert.equal(await $("[data-rv-done]").first().textContent(), "—");
    assert.equal(await $(".rv-row-count, .rv-cells").count(), 0);
    assert.equal(await $(".rv-row .rv-dash").count(), 7);
    assert.equal(await $("[data-rv-phase=aggregate]").count(), 1);
    status.progress = { done: 121, total: 420, succeeded: 120 };
    await waitText("[data-rv-done]", "120");
    assert.equal(await $(".rv-row-count, .rv-cells").count(), 0);
    status.progress = progress(0);
    await $("[data-rv-phase=split]").waitFor();
    assert.equal(await $("[data-rv-done]").first().textContent(), "0");
    assert.equal(await $("[data-rv-total]").first().textContent(), "420");
    status.progress = progress(17);
    await waitText("[data-rv-done]", "120");
    assert.deepEqual(await $("[data-rv-engine]").evaluateAll(nodes => nodes.map(n => n.dataset.rvEngine)),
      ["chatgpt", "gemini", "aio", "perplexity", "deepseek", ...extra]);
    assert.match(await $("[data-rv-live]").textContent(), /Google AIO \/ AI Mode/);
    assert.equal(await $(".rv-note").first().textContent(), "Add-on engines are counted separately and excluded from the headline mention rate.");
    assert.equal(await $(".rv-row-count").first().textContent(), "18 / 60");
    assert.equal(await $(".rv-row-count").last().textContent(), "17 / 60");
    assert.equal(await $(".rv-addon").count(), 2);
    assert.equal(await $("[data-rv-live] .rv-cells").count(), 7);
    assert.equal(await $(".rv-cell.on").count(), 120);
    assert.equal(await $(".rv-cell.fail").count(), 1);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("html, [data-rv-page], .rv-row, .rv-stages")]
      .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className)), []);
    if (width < 500) assert.equal(await page.evaluate(() => document.querySelector("[data-rv-live]").getAnimations({ subtree: true }).length), 0);
    status = { snapshot_id: receipt.snapshot_id, task: { status: "done" }, run: { ...run, id: run.run_id } };
    await $("[data-rv-page]").waitFor({ state: "detached" });
    await waitText("#view", "20 questions have results");
    await $(".rv-band").waitFor({ state: "detached" });
    assert.equal(await $(".rv-band").count(), 0);
    assert.equal(await $("#runBtn").isEnabled(), true);
    // Re-run keeps the previous report readable. A stopped run must not leave
    // its progress drawer or the "running" CTA alive.
    await $("#runBtn").click();
    await $("#edit-19").waitFor();
    await $("#extra-grok_web").click();
    await $("#extra-claude").click();
    status = { ...receipt, snapshot_id: "snap-rerun", queue_status: "running", progress: progress(20) };
    reply = { code: 202, json: status };
    await $("#start").click();
    await waitText(".rv-band", "141 / 420 answers back");
    assert.equal(await $("[data-rv-page]").count(), 0);
    await waitText("#view", "20 questions have results");
    await $("#runBtn").click();
    await waitText("[data-rv-live]", "141");
    status.progress = progress(30);
    await waitText("[data-rv-done]", "211");
    await waitText(".rv-band", "211 / 420 answers back");
    assert.equal(await $(".rv-row-count").first().textContent(), "31 / 60");
    status = { snapshot_id: "snap-rerun", status: "failed" };
    await $(".rv-band").waitFor({ state: "detached" });
    assert.equal(await $("[data-rv-live], #runBtn.is-running").count(), 0);
    await waitText("#view", "20 questions have results");
    assert.deepEqual(errors, []);
    console.log("PASS", width, "offline brief / warning / block / receipt / queued / progress / terminal / re-run / failed");
  } catch (e) {
    console.error(width, errors, requests.length, pollCount, (await page.locator("body").innerText()).slice(-920));
    throw e;
  } finally { await page.close(); }
}
try {
  for (const width of [1280, 390]) await exercise(width);
} finally { await browser.close(); }
