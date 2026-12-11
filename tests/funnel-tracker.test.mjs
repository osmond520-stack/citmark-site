import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);
const tracker = require(join(root, "assets/funnel-tracker.js"));

const EVENTS = [
  "view_pricing",
  "click_checkout",
  "payment_completed",
  "open_report",
  "generate_share_link",
  "redeem_voucher"
];

function memoryStorage() {
  const data = new Map();
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); }
  };
}

function harness(options) {
  const calls = [];
  const nav = {
    sendBeacon(url, body) {
      calls.push({ via: "beacon", url, body });
      if (options && options.beacon === "throw") throw new Error("beacon down");
      if (options && options.beacon === "false") return false;
      return true;
    }
  };
  const fetchImpl = (url, init) => {
    calls.push({ via: "fetch", url, body: init.body });
    if (options && options.fetch === "throw") throw new Error("fetch down");
    return Promise.resolve({ ok: true });
  };
  const api = tracker.create({
    endpoint: "/api/funnel",
    storage: memoryStorage(),
    navigator: options && options.navigator === null ? null : nav,
    fetch: options && options.fetch === null ? null : fetchImpl
  });
  return { api, calls };
}

function bodyOf(call) {
  return JSON.parse(call.body);
}

assert.deepEqual(tracker.events, EVENTS);

for (const name of EVENTS) {
  const { api, calls } = harness();
  const result = api.track(name, { path: "/pricing/", plan: "growth", source: "nav" });
  assert.equal(result.sent, true);
  assert.equal(result.via, "beacon");
  assert.equal(calls.length, 1);
  assert.equal(bodyOf(calls[0]).event, name);
  assert.equal(bodyOf(calls[0]).plan, "growth");
}

{
  const { api, calls } = harness({ beacon: "false" });
  const result = api.track("click_checkout", { path: "/pricing/" });
  assert.equal(result.via, "fetch");
  assert.equal(calls.length, 2);
  assert.equal(calls[0].via, "beacon");
  assert.equal(calls[1].via, "fetch");
}

{
  const { api, calls } = harness({ beacon: "throw" });
  const result = api.track("open_report", { path: "/report/" });
  assert.equal(result.via, "fetch");
  assert.equal(calls.at(-1).via, "fetch");
}

{
  const { api } = harness({ beacon: "throw", fetch: "throw" });
  const result = api.track("payment_completed");
  assert.deepEqual(result, { sent: false, reason: "offline" });
}

{
  const { api } = harness({ navigator: null, fetch: null });
  assert.equal(api.track("view_pricing").reason, "offline");
}

{
  const { api, calls } = harness();
  assert.equal(api.track("redeem_voucher", { source: "report" }).sent, true);
  assert.equal(api.track("redeem_voucher", { source: "report" }).reason, "duplicate");
  assert.equal(calls.length, 1);
}

{
  const { api, calls } = harness();
  assert.equal(api.track("not_an_event").reason, "unknown");
  assert.equal(calls.length, 0);
}

{
  const { api, calls } = harness();
  api.track("generate_share_link", {
    path: "/report/",
    email: "buyer@example.com",
    voucher_code: "CITM-ABCD-EFGH",
    plan: "buyer@example.com",
    source: "NORTH-WIND-CREDIT"
  });
  const payload = bodyOf(calls[0]);
  const raw = calls[0].body;
  assert.equal(payload.event, "generate_share_link");
  assert.equal(payload.path, "/report/");
  assert.equal(payload.plan, "");
  assert.equal(payload.source, "");
  assert.equal(raw.includes("buyer@example.com"), false);
  assert.equal(raw.includes("CITM-ABCD-EFGH"), false);
  assert.equal(raw.includes("NORTH-WIND-CREDIT"), false);
}

{
  const broken = tracker.create({
    storage: { getItem() { throw new Error("storage"); }, setItem() { throw new Error("storage"); } },
    navigator: { sendBeacon() { throw new Error("beacon"); } },
    fetch() { throw new Error("fetch"); }
  });
  assert.equal(broken.track("view_pricing").sent, false);
  assert.equal(broken.track("view_pricing").reason, "duplicate");
}

for (const file of ["assets/funnel-tracker.js", "docs/conversion-funnel-events.md"]) {
  const text = readFileSync(join(root, file), "utf8");
  assert.equal(/[\u3400-\u9fff]/.test(text), false, file);
  assert.equal(/coming soon/i.test(text), false, file);
  assert.equal(/\b(profound|scrunch|peec|otterly|relixir|evertune|bluefish)\b/i.test(text), false, file);
}

console.log("funnel tracker tests passed");
