import assert from "node:assert/strict";
import test from "node:test";
import { BOTS, checkRobots, parseGroups, pathBlocked } from "./check.mjs";

test("an empty file leaves every named crawler open", () => {
  const rows = checkRobots("");
  assert.deepEqual(rows.map((row) => row.bot), BOTS);
  assert.equal(rows.some((row) => row.blocked), false);
  assert.equal(rows.every((row) => row.fix === ""), true);
});

test("a star group that disallows the root blocks all five crawlers", () => {
  const rows = checkRobots("User-agent: *\nDisallow: /\n");
  assert.equal(rows.every((row) => row.blocked), true);
  assert.match(rows[0].fix, /^User-agent: GPTBot\nAllow: \/\n$/);
  assert.match(rows.find((row) => row.bot === "ClaudeBot").fix, /User-agent: ClaudeBot/);
});

test("a specific group wins over a star group that allows the root", () => {
  const text = [
    "User-agent: *",
    "Allow: /",
    "",
    "User-agent: GPTBot",
    "Disallow: /",
  ].join("\n");
  const rows = checkRobots(text);
  assert.equal(rows.find((row) => row.bot === "GPTBot").blocked, true);
  assert.equal(rows.filter((row) => row.blocked).length, 1);
});

test("disallowing a private path does not block the root", () => {
  const rows = checkRobots("User-agent: GPTBot\nDisallow: /private\n");
  assert.equal(rows.find((row) => row.bot === "GPTBot").blocked, false);
});

test("agent names are matched without case, and comments are ignored", () => {
  const rows = checkRobots("# note\nUser-agent: gptbot\nDisallow: / # root\n");
  assert.equal(rows.find((row) => row.bot === "GPTBot").blocked, true);
  assert.equal(rows.find((row) => row.bot === "PerplexityBot").blocked, false);
});

test("an allow of the same length reopens the root", () => {
  const rows = checkRobots("User-agent: *\nDisallow: /\nAllow: /\n");
  assert.equal(rows.every((row) => row.blocked), false);
});

test("two agents before the rule share one group", () => {
  const text = "User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n";
  const groups = parseGroups(text);
  assert.equal(groups.length, 1);
  const rows = checkRobots(text);
  assert.equal(rows.find((row) => row.bot === "GPTBot").blocked, true);
  assert.equal(rows.find((row) => row.bot === "ClaudeBot").blocked, true);
  assert.equal(rows.find((row) => row.bot === "Google-Extended").blocked, false);
});

test("an empty disallow does not block", () => {
  assert.equal(pathBlocked([{ field: "disallow", value: "" }], "/"), false);
  const rows = checkRobots("User-agent: *\nDisallow:\n");
  assert.equal(rows.every((row) => row.blocked), false);
});
