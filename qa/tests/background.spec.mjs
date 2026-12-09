import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { measureBackground } from "../lib/measure-bg.mjs";
import { headerMismatch, judgeScope, judgeTokens } from "../checks/static/l19-bg.mjs";
import { hit } from "../lib/result.mjs";

const qaDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const pages = JSON.parse(fs.readFileSync(path.join(qaDir, "pages.json"), "utf8")).pages
  .filter((page) => !page.file.startsWith("_templates/"));
const shard = process.env.QA_SHARD || "1/1";
const [index, total] = shard.split("/").map(Number);
const mine = pages.filter((_, i) => i % total === (index - 1));
const outFile = process.env.QA_BG_RESULTS || path.join(qaDir, "out", `results-bg-${shard.replace("/", "of")}.json`);

test("background colors", async ({ browser }) => {
  test.skip(test.info().project.name !== "chromium", "background scan runs in chromium");
  const results = [];
  const light = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
    reducedMotion: "reduce"
  });
  const page = await light.newPage();
  page.setDefaultNavigationTimeout(20000);
  for (const entry of mine) {
    const response = await page.goto(entry.path, { waitUntil: "domcontentloaded" }).catch(() => null);
    if (!response) continue;
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      const measured = await page.evaluate(measureBackground).catch(() => null);
      if (!measured) continue;
      const label = `${viewport.width}x${viewport.height}`;
      const mismatch = headerMismatch(measured.scopes, entry.path);
      if (mismatch) {
        results.push(hit({
          id: "L-19",
          page: entry.path,
          width: label,
          selector: "header",
          fingerprint: mismatch,
          detail: `${mismatch} at ${label}`,
          evidence: "header/body"
        }));
      }
      for (const scope of measured.scopes) {
        const problem = judgeScope(scope, entry.path);
        if (!problem) continue;
        results.push(hit({
          id: "L-19",
          page: entry.path,
          width: label,
          selector: scope.selector,
          fingerprint: problem,
          detail: `${problem} at ${label}`,
          evidence: scope.hex
        }));
      }
      if (viewport.width === 1440) {
        for (const problem of judgeTokens(measured.tokens)) {
          if (/is missing/.test(problem)) continue;
          results.push(hit({
            id: "L-19",
            page: entry.path,
            width: label,
            selector: ":root",
            fingerprint: `computed ${problem}`,
            detail: problem,
            evidence: "computed custom property"
          }));
        }
      }
    }
  }
  await light.close();
  const dark = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
    reducedMotion: "reduce"
  });
  const darkPage = await dark.newPage();
  for (const entry of mine) {
    await darkPage.goto(entry.path, { waitUntil: "domcontentloaded" }).catch(() => {});
    const htmlHex = await darkPage.evaluate(() => getComputedStyle(document.documentElement).backgroundColor).catch(() => "");
    const normalized = String(htmlHex).replace(/\s+/g, "").toLowerCase();
    if (normalized === "rgb(0,0,0)" || normalized === "#000000") {
      results.push(hit({
        id: "L-19",
        page: entry.path,
        width: "1440x900",
        selector: "html",
        fingerprint: "dark scheme html #000000",
        detail: "html computed background is #000000 under prefers-color-scheme: dark",
        evidence: htmlHex
      }));
    }
  }
  await dark.close();
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(results, null, 2));
});
