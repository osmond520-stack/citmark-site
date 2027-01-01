// Offline browser contract for the diagnosis intake page and the checkout,
// paid-return, success and dashboard faces that go with it. Every request is
// mocked: no accounts, billable calls or live sign-off.
// Run: node tests/diagnosis-intake-flow.test.mjs
// Set CITMARK_QA_OUTPUT=<dir> to save a screenshot of each state, at 1440 and 390
// unless CITMARK_QA_SHOTS lists other widths.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, extname, join } from "node:path";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const { chromium } = createRequire(join(root, "qa/package.json"))("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const shots = process.env.CITMARK_QA_OUTPUT;
if (shots) mkdirSync(shots, { recursive: true });

const origin = "https://citmark.com";
const TOKEN = "i1.b3JkZXI.1800000000.c2lnbmF0dXJl";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".webmanifest": "application/json" };
// CITMARK_QA_STEP sets the width step of the overflow scan.
const STEP = Number(process.env.CITMARK_QA_STEP) || 40;
const WIDTHS = [], SHOT_WIDTHS = (process.env.CITMARK_QA_SHOTS || "1440,390").split(",").map(Number);
for (let w = 1440; w >= 360; w -= STEP) WIDTHS.push([w, 900]);
WIDTHS.push([390, 844], [375, 812], [1280, 670]);
const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
const RAW = /intake_token|order_not_found|profile_locked|invalid_[a-z]|checkout_(grant|temporarily)|_unavailable|no_pending|not_linked|brand_not_found|session_secret|diagnosis_store|\bdetail\b|undefined|\[object/;
const EVIL = '<img src=x onerror="window.__xss=1">';

const fields = (over = {}) => ({ brand_name: null, brand_aliases: [], brand_domain: "acme.com", category: null, selling_points: [], competitors: [], ...over });
const order = (over = {}) => ({
  order_no: "CM-20270101-0042", status: "paid", profile_complete: false,
  missing_fields: ["brand_name", "category", "selling_points", "competitors"], queue_position: 1, eta_date: null, editable: true,
  required_fields: ["brand_name", "brand_domain", "category", "selling_points", "competitors"], ...over, fields: fields(over.fields),
});
const full = { brand_name: "Acme Mowers", category: "Robot lawn mowers", selling_points: ["Quiet enough for night mowing", "No boundary wire"], competitors: ["Mammotion", { name: "Husqvarna", domain: "husqvarna.com" }] };
const ready = (over = {}) => order({ status: "ready", profile_complete: true, missing_fields: [], queue_position: 3, eta_date: "2027-01-06", fields: full, ...over });
// Same keys as the backend's _diagnosis_order_view.
const orderView = (over = {}) => ({
  order_id: "o1", order_no: "CM-20270101-0042", brand_id: null, src: null, slot: null, status: "paid",
  brand_name: "Acme Mowers", brand_domain: "acme.com", amount_cents: 2900, currency: "USD", profile_complete: false,
  missing_fields: ["category", "selling_points", "competitors"], queue_position: 1, eta_date: null, eta_hint: null, delivery_status: null, ...over,
});
const brand = { id: "b1", name: "Acme Mowers", domain: "acme.com", category_key: "", competitors: [], audit_only: true, competitor_domains: {} };
// The report the backend stores on delivery: the sample's shape with the buyer's brand and order number.
const sample = {};
new Function("window", readFileSync(join(root, "assets/report-v2-fixture.js"), "utf8")).call(sample, sample);
const report = { ...JSON.parse(JSON.stringify(sample.CITMARK_REPORT_FIXTURE.report).replaceAll("Demo Brewgear", "Acme Mowers").replaceAll("demobrewgear.example", "acme.com")), isSample: false, orderLabel: "CM-20270101-0042", deliveredOn: "2027-01-01" };
delete report.sec06; // Example-only section: delivered reports don't carry it.
const buyerDoc = { json: { view: "buyer", report, voucher: null, share: { status: "none" } } };
const delivered = (over = {}) => orderView({ status: "delivered", profile_complete: true, missing_fields: [], queue_position: null, ...over });
const GRANT_USED = "This checkout link has already been used. If you already paid, check your inbox for our email. If you didn't finish paying, start a new checkout — this link can't be used again.";
const NOT_LINKED = "This brand isn't linked to your diagnosis order, so nothing was saved. Finish your diagnosis details with the link in your confirmation email.";
const saved = (...orders) => ({ json: { ...brand, diagnosis_orders: orders } });
const PATCH = "PATCH /brands/b1", PROFILE = "POST /diagnosis/orders/o1/profile";
function dashboardApi(orders, { brands = [brand], me = {} } = {}) {
  const d = { orders, brands };
  d.api = {
    "GET /auth/me": { json: { user_id: "u1", team_id: "t1", role: "owner", tier: null, subscription_status: null, verified: true, guide_seen: true, brand_id: "b1", ...me } },
    "GET /teams/t1/members": { json: { members: [{ user_id: "u1", role: "owner" }] } },
    "GET /brands": () => ({ json: { brands: d.brands } }),
    "GET /diagnosis/orders": () => ({ json: { orders: d.orders } }),
    [PATCH]: () => d.patch, [PROFILE]: () => d.profile,
  };
  return d;
}
async function openBrandEdit(d) {
  const s = await open("/dashboard/brand-edit", d.api);
  s.dashboard = true;
  await s.page.locator("#brandNameInput").waitFor();
  return s;
}
const fail = (status, detail, headers) => ({ status, json: { detail }, headers });

/* api: { "METHOD /path": reply | (request) => reply }, reply = { status, json, headers } | "abort" */
async function open(path, api = {}, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block", ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const calls = [], errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await context.route("**/*", async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    const key = req.method() + " " + url.pathname;
    if (api[key]) {
      const call = { key, query: url.searchParams, body: req.postDataJSON?.(), referer: req.headers().referer };
      calls.push(call);
      const reply = typeof api[key] === "function" ? await api[key](call) : api[key];
      if (reply === "abort") return route.abort();
      return route.fulfill({ status: reply.status || 200, json: reply.json ?? {}, headers: reply.headers });
    }
    if (url.pathname === "/auth/me") return route.fulfill({ status: 401, json: { detail: "unauthorized" } });
    if (url.pathname === "/auth/chrome") return route.fulfill({ json: { authenticated: false } });
    const shell = ["/dashboard/", "/r/"].find((p) => url.pathname.startsWith(p));
    let file = join(root, shell || url.pathname);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) return route.fulfill({ json: {} });
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] || "application/octet-stream" });
  });
  await page.goto(origin + path);
  return { page, calls, errors, count: (key) => calls.filter((c) => c.key === key).length, last: (key) => calls.filter((c) => c.key === key).at(-1), close: () => context.close() };
}

/* Overflow at every width, customer copy rules, and optional screenshots. */
async function inspect(s, name, { scope = "body", clip } = {}) {
  const copy = await s.page.locator(scope).innerText();
  assert.doesNotMatch(copy, CJK, name + ": CJK text");
  assert.doesNotMatch(copy, RAW, name + ": raw code in copy");
  assert.equal(await s.page.evaluate(() => window.__xss), undefined, name + ": injected markup ran");
  for (const [width, height] of WIDTHS) {
    await s.page.setViewportSize({ width, height });
    const wide = await s.page.evaluate((region) => {
      const limit = document.documentElement.clientWidth;
      return { page: document.documentElement.scrollWidth - limit, out: [...document.querySelectorAll(region)]
        .filter((el) => el.checkVisibility?.({ visibilityProperty: true }) && !el.closest("svg, [aria-hidden=true]"))
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 2 && (r.right > limit + 1 || r.left < -1); })
        .slice(0, 3).map((el) => el.tagName + "#" + el.id + "." + el.className) };
    }, s.dashboard ? "#diagnosisSections *, .entry *, .diag-wait *" : "main *");
    assert.ok(wide.page <= 0, `${name} @${width}x${height}: page is ${wide.page}px too wide`);
    assert.deepEqual(wide.out, [], `${name} @${width}x${height}: element past the edge`);
  }
  if (shots) for (const width of SHOT_WIDTHS) {
    await s.page.setViewportSize({ width, height: width === 390 ? 844 : width === 1280 ? 800 : 900 });
    await s.page.waitForTimeout(150);
    const target = join(shots, `${name}-${width}.png`);
    if (clip) await s.page.locator(clip).scrollIntoViewIfNeeded().then(() => s.page.screenshot({ path: target }));
    else {
      await s.page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
      await s.page.waitForTimeout(250);
      await s.page.screenshot({ path: target, fullPage: true });
    }
  }
  await s.page.setViewportSize({ width: 1440, height: 900 });
  assert.deepEqual(s.errors, [], name);
}
const shows = (s, selector, text) => s.page.waitForFunction(([q, t]) => document.querySelector(q)?.checkVisibility() && document.querySelector(q).textContent.includes(t), [selector, text]);
const INTAKE = "/diagnosis/intake/?token=" + TOKEN, GET = "GET /diagnosis/intake", POST = "POST /diagnosis/intake";

const tests = {
  async "intake: loading, prefill and token handling"() {
    let release;
    const held = new Promise((r) => { release = r; });
    const s = await open(INTAKE, { [GET]: async () => { await held; return { json: order() }; } });
    await shows(s, "#intakeMessageText", "Loading your order");
    await inspect(s, "intake-loading");
    release();
    await s.page.locator("#intakeForm").waitFor();
    assert.equal(s.last(GET).query.get("token"), TOKEN);
    assert.equal(s.last(GET).referer, undefined);
    assert.equal(s.page.url(), origin + "/diagnosis/intake/");
    assert.equal(await s.page.locator("#intakeDomain").inputValue(), "acme.com");
    assert.match(await s.page.locator("#intakeNeeds").innerText(), /Website domain: added[\s\S]*Category: needed/);
    await inspect(s, "intake-form");
    await s.page.reload();
    await s.page.locator("#intakeForm").waitFor();
    assert.equal(s.last(GET).query.get("token"), TOKEN, "a reload keeps working");
    await s.close();
  },
  async "intake: partial save, then complete, then edit"() {
    let reply = order({ missing_fields: ["selling_points", "competitors"], fields: { brand_name: "Acme Mowers", category: "Robot lawn mowers" } });
    const s = await open(INTAKE, { [GET]: { json: order() }, [POST]: () => ({ json: reply }) });
    await s.page.locator("#intakeBrand").fill("  Acme   Mowers ");
    await s.page.locator("#intakeCategory").fill("Robot lawn mowers");
    await s.page.locator("#intakeSave").click();
    await shows(s, "#intakeBanner", "We still need your selling points and competitors before we can start.");
    assert.deepEqual(s.last(POST).body, { token: TOKEN, brand_name: "Acme Mowers", brand_domain: "acme.com", category: "Robot lawn mowers" });
    await inspect(s, "intake-partial-saved");
    await s.page.getByLabel("Selling point 1", { exact: true }).fill("Quiet");
    await s.page.locator("#intakeAddPoint").click();
    await s.page.getByLabel("Selling point 2", { exact: true }).fill("No boundary wire");
    await s.page.getByLabel("Competitor 1 name").fill("Mammotion");
    await s.page.locator("#intakeAddRival").click();
    await s.page.getByLabel("Competitor 2 name").fill("Husqvarna");
    await s.page.getByLabel("Competitor 2 website, optional").fill("https://www.Husqvarna.com/us/");
    reply = ready();
    await s.page.locator("#intakeSave").click();
    await shows(s, "#intakeBanner", "Your diagnosis is in the queue.");
    assert.deepEqual(s.last(POST).body.selling_points, ["Quiet", "No boundary wire"]);
    assert.deepEqual(s.last(POST).body.competitors, ["Mammotion", { name: "Husqvarna", domain: "husqvarna.com" }]);
    assert.match(await s.page.locator("#intakeFacts").innerText(), /Queue position\s+3\s+Estimated delivery\s+January 6, 2027/);
    assert.equal(await s.page.locator("#intakeForm").isVisible(), false);
    await inspect(s, "intake-complete");
    await s.page.locator("#intakeEdit").click();
    assert.equal(await s.page.getByLabel("Competitor 2 website, optional").inputValue(), "husqvarna.com");
    await s.page.locator("#intakeCategory").fill("");
    await s.page.locator("#intakeSave").click();
    await shows(s, "#intakeBanner", "we kept your category");
    assert.equal("category" in s.last(POST).body, false);
    await s.close();
  },
  async "intake: row limits and keyboard focus"() {
    const s = await open(INTAKE, { [GET]: { json: order({ fields: { selling_points: Array.from({ length: 9 }, (_, i) => "Point " + (i + 1)) } }) } });
    await s.page.locator("#intakeAddPoint").click();
    assert.equal(await s.page.locator("#intakePoints input").count(), 10);
    assert.equal(await s.page.locator("#intakeAddPoint").isVisible(), false);
    await s.page.getByLabel("Remove selling point 10").click();
    assert.equal(await s.page.locator("#intakeAddPoint").isVisible(), true);
    assert.equal(await s.page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Selling point 9");
    await s.page.getByLabel("Remove competitor 1").click();
    assert.equal(await s.page.locator("#intakeRivals input").count(), 2, "one empty row always stays");
    await s.close();
  },
  async "intake: API values are text, never markup"() {
    const hostile = { brand_name: EVIL, brand_domain: EVIL, category: EVIL, selling_points: [EVIL], competitors: [EVIL, { name: EVIL, domain: EVIL }] };
    for (const [name, doc] of [["form", order({ order_no: EVIL, fields: hostile })], ["saved", ready({ order_no: EVIL, fields: hostile })]]) {
      const s = await open(INTAKE, { [GET]: { json: doc } });
      await s.page.locator("#intakeOrder").waitFor();
      assert.equal(await s.page.locator("main img").count(), 0);
      assert.match(await s.page.locator("#intakeFacts").innerText(), /<img src=x/);
      await inspect(s, "check-hostile-" + name);
      await s.close();
    }
  },
  async "intake: locked orders are read only"() {
    for (const [name, status, title] of [["intake-locked", "running", "We’ve started your diagnosis."], ["check-delivered", "delivered", "Your report is ready."], ["check-refunded", "refunded", "This order is closed."]]) {
      const s = await open(INTAKE, { [GET]: { json: ready({ status, editable: false }) } });
      await shows(s, "#intakeTitle", title);
      assert.equal(await s.page.locator("#intakeForm, #intakeEdit").filter({ visible: true }).count(), 0);
      await inspect(s, name);
      await s.close();
    }
    let gets = 0;
    const s = await open(INTAKE, { [GET]: () => ({ json: gets++ ? ready({ status: "running", editable: false }) : order() }), [POST]: fail(409, "profile_locked") });
    await s.page.locator("#intakeSave").click();
    await shows(s, "#intakeBanner", "your latest changes weren’t saved");
    await inspect(s, "intake-locked-on-save");
    await s.close();
  },
  async "intake: link and order problems"() {
    const cases = [["intake-invalid", 400, "intake_token_invalid", "This link doesn’t work."], ["intake-expired", 410, "intake_token_expired", "This link has expired."], ["intake-not-found", 404, "order_not_found", "We can’t find this order."]];
    for (const [name, status, detail, title] of cases) {
      const s = await open(INTAKE, { [GET]: fail(status, detail) });
      await shows(s, "#intakeTitle", title);
      await inspect(s, name);
      await s.close();
      const p = await open(INTAKE, { [GET]: { json: order() }, [POST]: fail(status, detail) });
      await p.page.locator("#intakeSave").click();
      await shows(p, "#intakeTitle", title);
      await p.close();
    }
    const s = await open("/diagnosis/intake/", { [GET]: { json: order() } });
    await shows(s, "#intakeTitle", "This link doesn’t work.");
    assert.equal(s.count(GET), 0, "no token, no request");
    await s.close();
  },
  async "intake: outages keep the work and can be retried"() {
    for (const first of [fail(503, "diagnosis_store_unavailable"), fail(503, "session_secret_not_configured"), fail(500, "boom"), "abort"]) {
      let gets = 0;
      const s = await open(INTAKE, { [GET]: () => gets++ ? { json: order() } : first });
      await shows(s, "#intakeTitle", "We couldn’t load your order.");
      if (first.json?.detail === "diagnosis_store_unavailable") await inspect(s, "intake-load-error");
      await s.page.getByRole("button", { name: "Try again" }).click();
      await s.page.locator("#intakeForm").waitFor();
      await s.close();
    }
    let reply = fail(503, "diagnosis_store_unavailable");
    const s = await open(INTAKE, { [GET]: { json: order() }, [POST]: () => reply });
    await s.page.locator("#intakeCategory").fill("Robot lawn mowers");
    await s.page.locator("#intakeSave").click();
    await shows(s, "#intakeFormErr", "They’re still on this page");
    assert.equal(await s.page.locator("#intakeCategory").inputValue(), "Robot lawn mowers");
    await inspect(s, "intake-save-error");
    reply = "abort";
    await s.page.locator("#intakeSave").click();
    await shows(s, "#intakeFormErr", "We couldn’t reach CitMark");
    reply = { json: ready() };
    await s.page.locator("#intakeSave").click();
    await shows(s, "#intakeBanner", "Your diagnosis is in the queue.");
    await s.close();
  },
  async "intake: field errors"() {
    let reply;
    const s = await open(INTAKE, { [GET]: { json: order() }, [POST]: () => reply });
    await s.page.locator("#intakeDomain").fill("not a domain");
    await s.page.getByLabel("Competitor 1 website, optional").fill("rival.com");
    await s.page.locator("#intakeSave").click();
    await shows(s, "#intakeDomainErr", "Enter a domain like yourbrand.com.");
    await shows(s, "#intakeRivalsErr", "Add a name for each competitor.");
    assert.equal(s.count(POST), 0);
    await inspect(s, "intake-field-errors");
    await s.page.locator("#intakeDomain").fill("acme.com");
    await s.page.getByLabel("Competitor 1 website, optional").fill("");
    for (const [detail, id] of [["invalid_brand_name", "#intakeBrandErr"], ["invalid_brand_domain", "#intakeDomainErr"], ["invalid_category", "#intakeCategoryErr"], ["invalid_selling_points", "#intakePointsErr"], ["invalid_competitors", "#intakeRivalsErr"], [[{ loc: ["body", "category"], msg: "Input should be a valid string" }], "#intakeCategoryErr"], ["invalid_brand_aliases", "#intakeFormErr"], [[{ loc: ["body"], msg: "bad" }], "#intakeFormErr"]]) {
      reply = fail(422, detail);
      await s.page.locator("#intakeSave").click();
      await s.page.locator(id + ".show").waitFor();
      assert.doesNotMatch(await s.page.locator("main").innerText(), RAW);
      assert.doesNotMatch(await s.page.locator("main").innerText(), /Input should be/);
    }
    await s.close();
  },
  async "diagnosis checkout sends the brand name and handles 503"() {
    const KEY = "POST /billing/checkout/diagnosis";
    let reply = fail(503, "checkout_temporarily_unavailable", { "Retry-After": "2" });
    const s = await open("/diagnosis/", { [KEY]: () => reply });
    await s.page.locator("#brand-hero").fill("  Acme   Mowers ");
    await s.page.locator("#dom-hero").fill("https://www.acme.com/shop");
    await s.page.locator("#email-hero").fill("buyer@acme.com");
    const submit = s.page.locator("#buy-hero button");
    await submit.click();
    await shows(s, "#err-hero", "Checkout is busy right now. You haven't been charged. Please try again in 2 seconds.");
    assert.equal(s.last(KEY).body.brand_name, "Acme Mowers");
    assert.equal(s.last(KEY).body.brand_domain, "acme.com");
    assert.equal(s.last(KEY).body.customer_email, "buyer@acme.com");
    assert.equal(await submit.isDisabled(), true);
    await inspect(s, "diagnosis-checkout-busy");
    await s.page.waitForFunction(() => !document.querySelector("#buy-hero button").disabled);
    reply = fail(422, "invalid_brand_name");
    await submit.click();
    await shows(s, "#err-hero", "Enter a shorter brand name.");
    assert.equal(await s.page.evaluate(() => document.activeElement.id), "brand-hero");
    await s.page.locator("#brand-hero").fill("");
    await submit.click();
    await s.page.waitForFunction(() => document.querySelector("#err-hero").classList.contains("show"));
    assert.equal("brand_name" in s.last(KEY).body, false);
    await s.close();
  },
  async "diagnosis paid return replaces the purchase form"() {
    for (const signedIn of [false, true]) {
      const s = await open("/diagnosis/?diag_paid=29", { "GET /auth/chrome": { json: { authenticated: signedIn, initial: "A" } } });
      await shows(s, "#diagnosis-title", "One step left.");
      await s.page.waitForTimeout(200);
      assert.equal(await s.page.locator("#buy, #diagnosis-flow, #diagnosis-terms, #teaser").filter({ visible: true }).count(), 0);
      assert.match(await s.page.locator("main").innerText(), /confirmation email has a link to add your brand details/);
      assert.equal(await s.page.locator("#paidDashboard").isVisible(), signedIn);
      assert.equal(await s.page.evaluate(() => window.__citmarkEvents.filter((e) => e.event === "diag_paid").length), 1);
      assert.equal(await s.page.locator("h1").filter({ visible: true }).count(), 1);
      await inspect(s, "diagnosis-paid-" + (signedIn ? "signed-in" : "guest"));
      await s.close();
    }
    const s = await open("/diagnosis/");
    assert.equal(await s.page.locator("#buy").isVisible(), true);
    assert.equal(await s.page.locator("#paidNext").count(), 0);
    await inspect(s, "check-diagnosis-default");
    await s.close();
  },
  async "success shows only the invoice for this checkout"() {
    const ME = { json: { tier: "growth", subscription_status: "active" } };
    const INV = "GET /billing/invoices";
    const invoice = { id: "in_1", amount: 99, currency: "USD", status: "paid", created_at: "2027-01-01T00:00:00Z" };
    let replies = [{ json: { checkout_id: "ch_1", state: "pending", invoices: [] } }, { json: { checkout_id: "ch_1", state: "recorded", invoices: [invoice] } }];
    let s = await open("/success/?checkout_id=ch_1", { "GET /auth/me": ME, [INV]: () => replies.length > 1 ? replies.shift() : replies[0] });
    await shows(s, "#successProcessing", "Confirming your payment details");
    assert.equal(s.last(INV).query.get("checkout_id"), "ch_1");
    assert.doesNotMatch(await s.page.locator("main").innerText(), /\$|Growth/);
    await inspect(s, "success-pending");
    await shows(s, "#successValues", "$99");
    assert.match(await s.page.locator("#successValues").innerText(), /Plan\s+Growth\s+Status\s+Active\s+Amount paid\s+\$99/);
    await inspect(s, "success-recorded");
    await s.close();
    // Each of these answers carries an invoice that must never be shown.
    for (const [name, path, reply, text] of [
      ["check-success-other-checkout", "/success/?checkout_id=ch_1", { json: { checkout_id: "ch_other", state: "recorded", invoices: [invoice] } }, "in your dashboard"],
      ["check-success-old-backend", "/success/?checkout_id=ch_1", { json: { invoices: [invoice] } }, "in your dashboard"],
      ["check-success-no-id", "/success/", { json: { invoices: [invoice] } }, "in your dashboard"],
      ["success-not-invoiced", "/success/?checkout_id=ch_1", { json: { checkout_id: "ch_1", state: "not_invoiced", invoices: [invoice] } }, "receipt for this purchase"],
      ["check-success-invalid-id", "/success/?checkout_id=%3Cb%3E", fail(422, "invalid_checkout_id"), "in your dashboard"],
    ]) {
      s = await open(path, { "GET /auth/me": ME, [INV]: reply });
      await shows(s, "#successProcessing", text);
      await s.page.waitForTimeout(3300);
      assert.ok(s.count(INV) <= 1, name + ": stops polling");
      assert.doesNotMatch(await s.page.locator("main").innerText(), /\$|99/, name);
      await inspect(s, name);
      await s.close();
    }
    s = await open("/success/?checkout_id=ch_1", { [INV]: fail(401, "not_authenticated") });
    await s.page.locator("#successProcessing").waitFor({ state: "hidden" });
    await s.close();
  },
  async "success pending can be checked again"() {
    const INV = "GET /billing/invoices";
    let state = "pending";
    const s = await open("/success/?checkout_id=ch_1", { "GET /auth/me": { json: { tier: "growth" } }, [INV]: () => ({ json: { checkout_id: "ch_1", state, invoices: state === "recorded" ? [{ amount: 249, currency: "USD", status: "paid" }] : [] } }) });
    await s.page.waitForFunction(() => document.querySelector("#successRetry").checkVisibility(), null, { timeout: 45000 });
    assert.equal(s.count(INV), 10);
    await inspect(s, "success-pending-timeout");
    state = "recorded";
    await s.page.locator("#successRetry").click();
    await shows(s, "#successValues", "$249");
    await s.close();
  },
  async "signup and login map checkout errors and reuse the grant on 503"() {
    const START = "POST /auth/email-start", PAY = "POST /billing/checkout";
    for (const path of ["/signup/?tier=growth", "/login/?tier=growth"]) {
      const face = path.slice(1, path.indexOf("/", 1));
      let n = 0, reply = fail(503, "checkout_temporarily_unavailable", { "Retry-After": "2" });
      const s = await open(path, { [START]: () => ({ json: { ok: true, tier: "growth", period: "monthly", checkout_grant: "grant-" + ++n } }), [PAY]: () => reply });
      if (face === "login") await s.page.locator("#authCardModeToggle").click();
      await s.page.locator("#authCardLoginEmail").fill("buyer@acme.com");
      const submit = s.page.locator("#authCardLoginSubmit");
      await submit.click();
      await shows(s, "#authCardMsg", "Checkout is busy right now. You haven't been charged. Please try again in 2 seconds.");
      assert.equal(await submit.isDisabled(), true);
      await inspect(s, face + "-checkout-busy");
      await shows(s, "#authCardMsg", "You can try again now.");
      reply = fail(409, "checkout_grant_used");
      await submit.click();
      await shows(s, "#authCardMsg", "This checkout link");
      assert.equal(await s.page.locator("#authCardMsg").innerText(), GRANT_USED);
      assert.equal(s.count(START), 1, "the 503 retry reuses the grant");
      assert.equal(s.last(PAY).body.checkout_grant, "grant-1");
      await inspect(s, face + "-checkout-used");
      for (const [status, detail] of [[400, "checkout_grant_invalid"], [401, "checkout_grant_disabled"], [422, [{ loc: ["body"], msg: "x" }]], [500, "some_internal_code"], [409, "already_subscribed"]]) {
        reply = fail(status, detail);
        await submit.click();
        await s.page.waitForFunction(() => !document.querySelector("#authCardLoginSubmit").disabled && !document.querySelector("#authCardMsg").hidden);
        assert.match(await s.page.locator("#authCardMsg").innerText(), /try again/i);
        assert.doesNotMatch(await s.page.locator("main").innerText(), /checkout_|some_internal|already_subscribed|\[object/);
      }
      assert.equal(s.last(PAY).body.checkout_grant, "grant-" + n, "other errors start a new grant");
      await s.close();
    }
    for (const [path, endpoint, prepare] of [
      ["/signup/", "POST /auth/register", async (p) => { await p.locator("#authCardFullName").fill("A B"); await p.locator("#authCardConfirmPassword").fill("longpassword1"); }],
      ["/login/", "POST /auth/login", async () => {}],
    ]) {
      let detail = "weird_backend_code";
      const s = await open(path, { [endpoint]: () => fail(400, detail) });
      await prepare(s.page);
      await s.page.locator("#authCardLoginEmail").fill("buyer@acme.com");
      await s.page.locator("#authCardLoginPassword").fill("longpassword1");
      await s.page.locator("#authCardLoginSubmit").click();
      await shows(s, "#authCardMsg", "Something went wrong. Please try again.");
      detail = "Password must include a letter and a number.";
      await s.page.locator("#authCardLoginSubmit").click();
      await shows(s, "#authCardMsg", "Password must include");
      await s.close();
    }
  },
  async "dashboard sends the diagnosis profile and shows its status"() {
    const d = dashboardApi([orderView()]);
    const s = await openBrandEdit(d);
    await s.page.locator("#diagCategory").waitFor();
    await shows(s, ".br-diag-status", "Still needed: category, selling points and competitors.");
    await inspect(s, "dashboard-details-needed", { scope: "#part-brand-edit", clip: "#brandDiagnosis" });
    await s.page.locator("#diagCategory").fill("Robot lawn mowers");
    d.patch = saved(orderView({ brand_id: "b1", missing_fields: ["selling_points", "competitors"] }));
    const save = s.page.getByRole("button", { name: "Save diagnosis details" });
    await save.click();
    await shows(s, ".br-diag-status", "Still needed: selling points and competitors.");
    assert.deepEqual(s.last(PATCH).body, { category: "Robot lawn mowers" });
    await shows(s, "#diagCategoryHint", "Already saved. Leave blank to keep it.");
    await inspect(s, "dashboard-details-partly-saved", { scope: "#part-brand-edit", clip: "#brandDiagnosis" });
    await s.page.locator("#diagPoints").fill("Quiet\n\n  No boundary   wire ");
    await s.page.locator("#diagRivals").fill("Mammotion\nHusqvarna, https://www.husqvarna.com/\nFoo, Inc.");
    for (const [reply, copy] of [
      [fail(503, "diagnosis_intake_unavailable"), "Your diagnosis details weren't saved. Try again in a moment."],
      [fail(422, "some_new_code"), "Check the submitted details and try again."],
      [fail(404, "brand_not_found"), "We couldn't find that brand in your workspace."],
      [{ json: brand }, "Your diagnosis details weren't saved. Try again in a moment, or use the link"],
    ]) {
      d.patch = reply;
      await save.click();
      await shows(s, "#feedback", copy);
      assert.match(await s.page.locator("#diagPoints").inputValue(), /^Quiet/);
    }
    d.patch = saved(orderView({ brand_id: "b1", status: "ready", profile_complete: true, missing_fields: [], queue_position: 3, eta_date: "2027-01-06" }));
    await save.click();
    await shows(s, ".br-diag-status", "In the queue");
    await shows(s, ".br-diag-status", "Queue position 3. Estimated delivery Jan 6.");
    await shows(s, "#feedback", "Saved. We have everything we need.");
    assert.deepEqual(s.last(PATCH).body, { selling_points: ["Quiet", "No boundary wire"], competitors: ["Mammotion", { name: "Husqvarna", domain: "husqvarna.com" }, "Foo, Inc."] });
    await inspect(s, "dashboard-details-saved", { scope: "#part-brand-edit", clip: "#brandDiagnosis" });
    const sent = s.count(PATCH);
    await save.click();
    await shows(s, "#feedback", "No changes to save.");
    assert.equal(s.count(PATCH), sent);
    await s.page.locator("#diagPoints").fill("Quieter");
    d.patch = fail(409, "no_pending_diagnosis_order");
    d.orders = [orderView({ brand_id: "b1", status: "in_progress", profile_complete: true, missing_fields: [] })];
    await save.click();
    await shows(s, "#feedback", "This diagnosis can no longer be edited, so nothing was saved.");
    assert.equal(await s.page.locator("#brandDiagnosis").count(), 0);
    assert.deepEqual(s.errors, []);
    await s.close();
  },
  async "dashboard completes an unlinked order through its own route"() {
    const d = dashboardApi([orderView({ brand_name: null, brand_domain: null, missing_fields: ["brand_name", "brand_domain", "category", "selling_points", "competitors"] })]);
    const s = await openBrandEdit(d);
    await shows(s, "#orderDiagnosis", "This diagnosis isn't linked to a brand yet. Confirm which brand it is for.");
    assert.equal(await s.page.locator("#brandDiagnosis").count(), 0);
    assert.equal(await s.page.locator("#ownName").inputValue(), "Acme Mowers");
    assert.equal(await s.page.locator("#ownDomain").inputValue(), "acme.com");
    await inspect(s, "dashboard-unlinked-order", { scope: "#part-brand-edit", clip: "#orderDiagnosis" });
    const save = s.page.getByRole("button", { name: "Save diagnosis details" });
    await s.page.locator("#ownDomain").fill("not a domain");
    await save.click();
    await shows(s, "#feedback", "Enter a domain like yourbrand.com.");
    assert.equal(s.count(PROFILE), 0);
    await s.page.locator("#ownDomain").fill("https://www.acme.com/");
    await s.page.locator("#ownCategory").fill("Robot lawn mowers");
    await s.page.locator("#ownPoints").fill("Quiet");
    await s.page.locator("#ownRivals").fill("Mammotion");
    for (const [reply, copy] of [
      [fail(503, "diagnosis_intake_unavailable"), "Your diagnosis details weren't saved."],
      [fail(409, "profile_locked"), "Work on"],
      [fail(404, "order_not_found"), "We couldn't find that diagnosis order."],
    ]) {
      d.profile = reply;
      await save.click();
      await shows(s, "#feedback", copy);
      assert.equal(await s.page.locator("#ownPoints").inputValue(), "Quiet");
    }
    const done = orderView({ brand_id: "b1", status: "ready", profile_complete: true, missing_fields: [], queue_position: 2, eta_date: "2027-01-06" });
    d.profile = { json: done };
    await save.click();
    await shows(s, "#feedback", "Saved. We have everything we need.");
    assert.deepEqual(s.last(PROFILE).body, { brand_name: "Acme Mowers", brand_domain: "acme.com", category: "Robot lawn mowers", selling_points: ["Quiet"], competitors: ["Mammotion"] });
    await shows(s, "#brandDiagnosis", "In the queue");
    assert.equal(await s.page.locator("#orderDiagnosis").count(), 0);
    assert.equal(s.count(PATCH), 0);
    assert.deepEqual(s.errors, []);
    await s.close();
  },
  async "dashboard explains a save refused for an unlinked order"() {
    // The order list is stale: the server no longer links the order to this brand.
    const d = dashboardApi([orderView()]);
    let s = await openBrandEdit(d);
    await s.page.locator("#diagCategory").fill("Robot lawn mowers");
    d.patch = fail(409, "diagnosis_order_not_linked");
    d.orders = [orderView({ brand_name: null, brand_domain: null })];
    await s.page.getByRole("button", { name: "Save diagnosis details" }).click();
    await shows(s, "#feedback", "This brand isn't linked");
    assert.equal(await s.page.locator("#feedback").innerText(), NOT_LINKED);
    await shows(s, "#orderDiagnosis", "Confirm which brand it is for.");
    assert.equal(await s.page.locator("#ownCategory").inputValue(), "Robot lawn mowers");
    await inspect(s, "dashboard-not-linked-with-form", { scope: "body", clip: "#orderDiagnosis" });
    await s.close();

    // No order id to work with: point to the email link.
    d.orders = [orderView()];
    s = await openBrandEdit(d);
    await s.page.locator("#diagCategory").fill("Robot lawn mowers");
    d.orders = [];
    await s.page.getByRole("button", { name: "Save diagnosis details" }).click();
    await shows(s, "#feedback", "This brand isn't linked");
    assert.equal(await s.page.locator("#feedback").innerText(), NOT_LINKED);
    await inspect(s, "dashboard-not-linked-email", { scope: "body" });
    assert.deepEqual(s.errors, []);
    await s.close();
  },
  async "dashboard keeps linked, unlinked and other orders apart"() {
    const linked = orderView({ brand_id: "b1" });
    const other = orderView({ order_id: "o2", order_no: "CM-20270101-0043", brand_name: "Other", brand_domain: "other.com" });
    const d = dashboardApi([other, linked]);
    let s = await openBrandEdit(d);
    await shows(s, "#brandDiagnosis", "CM-20270101-0042");
    await shows(s, "#orderDiagnosis", "This diagnosis is for other.com, not Acme Mowers.");
    assert.equal(await s.page.locator("#ownDomain").inputValue(), "other.com");
    await inspect(s, "dashboard-linked-and-unlinked", { scope: "#part-brand-edit", clip: "#diagnosisSections" });
    // Saving one form keeps what was typed in the other, and a name-only save sends only the name.
    await s.page.locator("#ownCategory").fill("Hedge trimmers");
    d.patch = { json: { ...brand, name: "Acme" } };
    await s.page.locator("#brandNameInput").fill("Acme");
    await s.page.locator('[data-act="saveBrand"][data-val=""]').click();
    await shows(s, "#feedback", "Brand saved.");
    assert.deepEqual(s.last(PATCH).body, { name: "Acme" });
    assert.equal(await s.page.locator("#ownCategory").inputValue(), "Hedge trimmers");
    await s.close();

    for (const row of [orderView({ brand_id: "b1", status: "delivered" }), orderView({ status: "void" }), orderView({ status: "refunded" })]) {
      d.orders = [row];
      s = await openBrandEdit(d);
      assert.equal(await s.page.locator("#diagnosisSections .br-section").count(), 0);
      await s.close();
    }
    d.orders = [orderView({ order_no: EVIL, brand_name: EVIL, brand_domain: EVIL }), orderView({ order_no: EVIL })];
    s = await openBrandEdit(d);
    assert.equal(await s.page.locator("#diagnosisSections .br-section").count() > 0, true);
    assert.equal(await s.page.evaluate(() => window.__xss), undefined);
    assert.equal(await s.page.locator("#diagnosisSections img").count(), 0);
    await s.close();
  },
  async "dashboard overview sends an unlinked order to its details form"() {
    const d = dashboardApi([orderView({ brand_name: null, brand_domain: null })]);
    const s = await open("/dashboard/", d.api);
    s.dashboard = true;
    await s.page.getByRole("button", { name: "Complete diagnosis details" }).first().waitFor();
    await inspect(s, "dashboard-overview-details-needed");
    await s.page.getByRole("button", { name: "Complete diagnosis details" }).first().click();
    await shows(s, "#orderDiagnosis", "Confirm which brand it is for.");
    assert.deepEqual(s.errors, []);
    await s.close();
  },
  async "dashboard shows a paid order before any brand exists"() {
    const me = { guide_seen: false, brand_id: null };
    const answers = async (s) => {
      await s.page.locator("#ownCategory").fill("Robot lawn mowers");
      await s.page.locator("#ownPoints").fill("Quiet");
      await s.page.locator("#ownRivals").fill("Mammotion");
    };
    const save = (s) => s.page.locator('[data-act="saveDiagnosisOrder"][data-val="o1"]').click();
    for (const [path, name, scope] of [["/dashboard/", "dashboard-overview-no-brand", "#overviewDiagnosis"], ["/dashboard/brand-edit", "dashboard-brand-edit-no-brand", "#part-brand-edit"]]) {
      const d = dashboardApi([orderView()], { brands: [], me });
      const s = await open(path, d.api);
      s.dashboard = true;
      await shows(s, scope, "This diagnosis is for acme.com. You can also use the link in your confirmation email.");
      assert.equal(await s.page.locator("#obDomain").count(), 0);
      assert.equal(await s.page.locator("#bnDomain").count(), path === "/dashboard/" ? 0 : 1);
      await inspect(s, name);
      await answers(s);
      d.profile = fail(503, "diagnosis_intake_unavailable");
      await save(s);
      await shows(s, "#feedback", "Your diagnosis details weren't saved.");
      assert.equal(await s.page.locator("#ownPoints").inputValue(), "Quiet");
      // The server links the order to a new brand: the dashboard switches to it.
      const done = orderView({ brand_id: "b1", status: "ready", profile_complete: true, missing_fields: [], queue_position: 2, eta_date: "2027-01-06" });
      d.profile = () => { d.brands = [brand]; d.orders = [done]; return { json: done }; };
      d.api[PROFILE] = () => typeof d.profile === "function" ? d.profile() : d.profile;
      await save(s);
      await shows(s, "#feedback", "Saved. We have everything we need. Queue position 2.");
      assert.deepEqual(s.last(PROFILE).body, { category: "Robot lawn mowers", selling_points: ["Quiet"], competitors: ["Mammotion"] });
      await shows(s, "#identity", "Acme Mowers");
      if (path === "/dashboard/") await shows(s, "#view", "is in progress.");
      else await shows(s, "#brandDiagnosis", "In the queue");
      await inspect(s, name + "-saved");
      await s.close();
    }

    // Saved, but the order isn't linked to a brand yet: its status stays on both pages.
    const d = dashboardApi([orderView({ brand_domain: null, missing_fields: ["brand_domain", "category"] })], { brands: [], me });
    let s = await open("/dashboard/", d.api);
    await shows(s, "#overviewDiagnosis", "Tell us which brand this diagnosis is for.");
    await s.page.locator("#ownCategory").fill("Robot lawn mowers");
    d.profile = { json: orderView({ brand_domain: null, missing_fields: ["brand_domain"] }) };
    await save(s);
    await shows(s, "#feedback", "Saved. Still needed: website domain.");
    await shows(s, "#overviewDiagnosis", "Still needed: website domain.");
    await s.close();

    // Work already started: status only.
    d.orders = [orderView({ status: "in_progress", profile_complete: true, missing_fields: [], eta_date: "2027-01-06" })];
    s = await open("/dashboard/", d.api);
    s.dashboard = true;
    await shows(s, "#overviewDiagnosis", "Estimated delivery Jan 6.");
    assert.equal(await s.page.locator("#overviewDiagnosis input").count(), 0);
    await inspect(s, "dashboard-overview-no-brand-in-progress");
    await s.close();

    // Two orders: each form saves its own order and keeps what was typed in the other.
    d.orders = [orderView(), orderView({ order_id: "o2", order_no: "CM-20270101-0043", brand_domain: "other.com" })];
    s = await open("/dashboard/", d.api);
    s.dashboard = true;
    await shows(s, "#overviewDiagnosis", "This diagnosis is for other.com.");
    await inspect(s, "dashboard-overview-no-brand-two-orders");
    await s.page.locator("#ownCategory").fill("Robot lawn mowers");
    await s.page.locator("#own2Category").fill("Hedge trimmers");
    d.profile = { json: orderView({ missing_fields: ["selling_points", "competitors"] }) };
    await save(s);
    await shows(s, "#orderDiagnosis", "Still needed: selling points and competitors.");
    assert.deepEqual(s.last(PROFILE).body, { category: "Robot lawn mowers" });
    assert.equal(await s.page.locator("#own2Category").inputValue(), "Hedge trimmers");
    assert.deepEqual(s.errors, []);
    await s.close();

    // No order, a closed order or a failed read: setup is unchanged.
    for (const reply of [{ json: { orders: [] } }, { json: { orders: [orderView({ status: "refunded" })] } }, fail(403, "email_not_verified"), fail(503, "diagnosis_store_unavailable")]) {
      d.api["GET /diagnosis/orders"] = reply;
      s = await open("/dashboard/", d.api);
      await s.page.locator("#obDomain").waitFor();
      assert.equal(await s.page.locator("#diagnosisSections").count(), 0);
      await s.close();
      s = await open("/dashboard/brand-edit", d.api);
      await s.page.locator("#bnDomain").waitFor();
      assert.equal(await s.page.locator("#diagnosisSections").count(), 0);
      await s.close();
    }
  },
  async "dashboard picks up the brand created when a guest order is attached"() {
    // Listing orders attaches the guest order and creates its brand, after /brands was read.
    const d = dashboardApi([orderView({ brand_id: "b1" })], { brands: [], me: { guide_seen: false, brand_id: null } });
    d.api["GET /diagnosis/orders"] = () => { d.brands = [brand]; return { json: { orders: d.orders } }; };
    const s = await open("/dashboard/brand-edit", d.api);
    await shows(s, "#brandDiagnosis", "Still needed: category, selling points and competitors.");
    assert.equal(await s.page.locator("#bnDomain").count(), 0);
    assert.deepEqual(s.errors, []);
    await s.close();
  },
  async "dashboard opens a delivered report before any brand exists"() {
    const me = { guide_seen: false, brand_id: null, team_id: null }, REPORT = "GET /diagnosis/report";
    const opensReport = async (s, query) => {
      const [tab] = await Promise.all([s.page.waitForEvent("popup"), s.page.getByRole("link", { name: "Open diagnosis report" }).first().click()]);
      await tab.waitForFunction(() => document.querySelector("#report-root").textContent.includes("Acme Mowers"));
      assert.equal(new URL(tab.url()).pathname + new URL(tab.url()).search, "/report/" + query);
      assert.doesNotMatch(await tab.locator("#report-root").innerText(), /Demo Brewgear/);
      await tab.close();
    };
    const noSetup = async (s) => {
      assert.equal(await s.page.locator("#obDomain").count(), 0);
      assert.doesNotMatch(await s.page.locator("#view").innerText(), /Step 01 of 03|Get a \$29 diagnosis/i);
    };
    // The order list shows it with no brand, misses it, or can't be read.
    for (const [name, orders, query] of [
      ["listed", { json: { orders: [delivered({ brand_name: null, brand_domain: null })] } }, "?order_id=o1"],
      ["unlisted", { json: { orders: [] } }, ""],
      ["unreadable", fail(503, "diagnosis_store_unavailable"), ""],
    ]) {
      const d = dashboardApi([], { brands: [], me });
      Object.assign(d.api, { "GET /diagnosis/orders": orders, [REPORT]: buyerDoc });
      for (const path of ["/dashboard/", "/dashboard/questions", "/dashboard/onboarding"]) {
        const s = await open(path, d.api);
        s.dashboard = true;
        await shows(s, ".entry-title", "Your diagnosis is ready.");
        await noSetup(s);
        assert.equal(s.last(REPORT).query.get("order_id"), query ? "o1" : null);
        await shows(s, ".entry-intro", "where AI mentioned Acme Mowers");
        if (path === "/dashboard/") {
          await inspect(s, "dashboard-report-no-brand-" + name);
          await opensReport(s, query);
        }
        await s.close();
      }
      const s = await open("/dashboard/brand-edit", d.api);
      s.dashboard = true;
      await shows(s, "#part-brand-edit", "Your report for Acme Mowers is ready to read.");
      assert.equal(await s.page.locator("#bnDomain").count(), 1);
      if (name === "listed") await inspect(s, "dashboard-brand-edit-report-no-brand");
      await s.close();
    }

    // The entry stays when only the report read fails, or the account has been here before.
    for (const [over, reply] of [[{}, fail(503, "report_store_unavailable")], [{ guide_seen: true }, buyerDoc]]) {
      const d = dashboardApi([delivered()], { brands: [], me: { ...me, ...over } });
      d.api[REPORT] = reply;
      const s = await open("/dashboard/", d.api);
      await shows(s, ".entry-title", "Your diagnosis is ready.");
      await noSetup(s);
      await s.close();
    }
    // Nothing could be checked: ask for a retry instead of starting setup.
    const d = dashboardApi([], { brands: [], me });
    d.api[REPORT] = fail(404, "report_not_found");
    let s = await open("/dashboard/", d.api);
    s.dashboard = true;
    await shows(s, "#view", "We couldn’t check for a diagnosis report on your account.");
    await noSetup(s);
    await inspect(s, "dashboard-report-check-failed");
    await s.page.getByRole("button", { name: "Add a brand" }).click();
    await s.page.locator("#bnDomain").waitFor();
    await s.close();
    // No report, or a refunded one: setup is unchanged.
    for (const view of ["empty", "refunded"]) {
      d.api[REPORT] = { json: { view, report: null } };
      s = await open("/dashboard/", d.api);
      await s.page.locator("#obDomain").waitFor();
      await s.close();
    }

    // A second order still waiting for details, and an older report.
    d.orders = [delivered({ order_id: "o0", order_no: "CM-20261220-0007", brand_name: EVIL }), delivered(), orderView({ order_id: "o2", order_no: "CM-20270101-0043", brand_domain: "other.com" })];
    d.api[REPORT] = buyerDoc;
    s = await open("/dashboard/", d.api);
    s.dashboard = true;
    await shows(s, "#overviewDiagnosis", "This diagnosis is for other.com.");
    assert.equal(s.last(REPORT).query.get("order_id"), "o1", "the newest report comes first");
    assert.match(await s.page.getByRole("link", { name: "Open report CM-20261220-0007" }).getAttribute("href"), /\/report\/\?order_id=o0$/);
    await inspect(s, "dashboard-report-and-open-order-no-brand");
    await s.close();
  },
  async "dashboard opens a delivered report once the order is linked"() {
    const REPORT = "GET /diagnosis/report", row = delivered({ brand_id: "b1" });
    const tracked = { ...brand, audit_only: false };
    for (const [name, orders, rows, reply, me] of [
      ["linked", [row], [brand], buyerDoc, { guide_seen: false }],
      ["linked-tracked-brand", [row], [tracked], buyerDoc, {}],
      ["linked-diagnosis-tier", [row], [brand], buyerDoc, { tier: "diagnosis", subscription_status: "active" }],
      ["linked-read-failed", [row], [brand], fail(503, "report_store_unavailable"), {}],
      ["linked-other-name", [row], [{ ...brand, name: "Acme", domain: "acme.co" }], buyerDoc, {}],
      ["unlinked-new-brand", [delivered()], [tracked], buyerDoc, {}],
      ["unlisted-new-brand", [], [tracked], buyerDoc, {}],
    ]) {
      const d = dashboardApi(orders, { brands: rows, me });
      d.api[REPORT] = reply;
      const s = await open("/dashboard/", d.api);
      s.dashboard = true;
      await shows(s, ".entry-title", "Your diagnosis is ready.");
      const copy = await s.page.locator("#view").innerText();
      assert.doesNotMatch(copy, /Step 01 of 03|Get a \$29 diagnosis|archive/i, name);
      assert.match(await s.page.getByRole("link", { name: "Open diagnosis report" }).first().getAttribute("href"), orders.length ? /\/report\/\?order_id=o1$/ : /\/report\/$/);
      if (["linked", "linked-tracked-brand"].includes(name)) await inspect(s, "dashboard-report-" + name);
      assert.deepEqual(s.errors, [], name);
      await s.close();
    }
    // Another order for the same brand still needs details.
    const d = dashboardApi([row, orderView({ order_id: "o2", brand_id: "b1" })]);
    d.api[REPORT] = buyerDoc;
    const s = await open("/dashboard/", d.api);
    s.dashboard = true;
    await shows(s, ".entry-title", "Your diagnosis is ready.");
    await inspect(s, "dashboard-report-linked-and-open-order");
    await s.page.getByRole("button", { name: "Complete diagnosis details" }).click();
    await s.page.locator("#diagCategory").waitFor();
    await s.close();

    // Pages that show other content keep a link to the report: no snapshot yet, then a saved one.
    const saves = dashboardApi([row], { brands: [tracked] });
    saves.api[REPORT] = buyerDoc;
    const run = { run_id: "r1", brand_id: "b1", brand_name: brand.name, status: "done", started_at: "2026-12-20T08:00:00Z", engines: ["chatgpt"] };
    const answers = [0, 1, 2].map((round) => ({ answer_id: "a" + round, question_id: "q1", question_text: "Best robot mower", engine: "chatgpt", round, status: "ok", answer_text: "Acme Mowers", summary: { brand_mentioned: true, citation_hostnames: [] } }));
    for (const [path, name, runs] of [["/dashboard/questions", "dashboard-report-linked-answers", []], ["/dashboard/", "dashboard-report-linked-saved-snapshot", [run]]]) {
      saves.api["GET /snapshots/history"] = { json: { runs } };
      saves.api["GET /snapshots/history/r1"] = { json: { run, answers } };
      const page = await open(path, saves.api);
      page.dashboard = true;
      await shows(page, ".diag-wait", "Your report for Acme Mowers is ready to read.");
      assert.equal(await page.page.locator("#fusion-title").count(), runs.length);
      await inspect(page, name);
      await page.close();
    }
  },
  async "shared report link opens without a session"() {
    const s = await open("/r/share-token", { "GET /diagnosis/share/share-token": { json: { view: "visitor", report } } });
    await shows(s, "#report-root", "Acme Mowers");
    assert.equal(s.count("GET /diagnosis/share/share-token"), 1);
    assert.deepEqual(s.errors, []);
    await s.close();
  },
  async "dashboard overview shows an open order beside a tracked brand without a plan"() {
    const d = dashboardApi([orderView({ brand_domain: "other.com" })], { brands: [{ ...brand, audit_only: false }] });
    const s = await open("/dashboard/", d.api);
    await s.page.getByRole("button", { name: "Complete diagnosis details" }).first().click();
    await shows(s, "#orderDiagnosis", "This diagnosis is for other.com, not Acme Mowers.");
    assert.deepEqual(s.errors, []);
    await s.close();
  },
};

const only = process.argv[2];
let failed = 0;
try {
  for (const [name, run] of Object.entries(tests)) {
    if (only && !name.includes(only)) continue;
    try { await run(); console.log("PASS", name); }
    catch (error) { failed += 1; console.error("FAIL", name, "\n", error); }
  }
} finally { await browser.close(); }
process.exitCode = failed ? 1 : 0;
