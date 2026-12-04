import assert from "node:assert/strict";
import test from "node:test";
import { buildFaqPage, faqScript } from "./schema.mjs";

test("two pairs become a FAQPage document", () => {
  const raw = buildFaqPage([
    { question: "What is the return window?", answer: "30 days." },
    { question: "Where do you ship?", answer: "The United States." },
  ]);
  const doc = JSON.parse(raw);
  assert.equal(doc["@context"], "https://schema.org");
  assert.equal(doc["@type"], "FAQPage");
  assert.equal(doc.mainEntity.length, 2);
  assert.equal(doc.mainEntity[0]["@type"], "Question");
  assert.equal(doc.mainEntity[0].acceptedAnswer["@type"], "Answer");
  assert.equal(doc.mainEntity[1].name, "Where do you ship?");
});

test("an empty list is refused", () => {
  assert.throws(() => buildFaqPage([]), /at least one/);
  assert.throws(() => buildFaqPage(null), /at least one/);
});

test("a blank answer names the row", () => {
  assert.throws(
    () => buildFaqPage([{ question: "Price?", answer: "  " }]),
    /Row 1 needs both/,
  );
});

test("the script wrapper escapes a closing script tag", () => {
  const raw = buildFaqPage([
    { question: "Example?", answer: "Use </script> carefully." },
  ]);
  const wrapped = faqScript(raw);
  assert.equal(wrapped.includes("</script> carefully"), false);
  assert.match(wrapped, /\\u003c\/script/);
  assert.match(wrapped, /^<script type="application\/ld\+json">/);
});
