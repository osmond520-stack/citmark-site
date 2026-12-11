import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { measurePage } from "../lib/measure-page.mjs";
import { interpretMeasure, widthList } from "../lib/layout-rules.mjs";
import { hit } from "../lib/result.mjs";

const qaDir = path.resolve(import.meta.dirname, "..");
const root = path.resolve(qaDir, "..");
const pages = JSON.parse(fs.readFileSync(path.join(qaDir, "pages.json"), "utf8")).pages
  .filter((page) => !page.file.startsWith("_templates/"));
const shard = process.env.QA_SHARD || "1/1";
const [index, total] = shard.split("/").map(Number);
const mine = pages.filter((_, i) => i % total === (index - 1));
const tokens = JSON.parse(fs.readFileSync(path.join(qaDir, "design-tokens.json"), "utf8"));
const thresholds = JSON.parse(fs.readFileSync(path.join(qaDir, "thresholds.json"), "utf8"));
const advisory = Object.entries(thresholds)
  .filter(([id, rule]) => id.startsWith("L-") && rule && rule.level === "warn")
  .map(([id]) => id);
let layoutExceptions = [];
try {
  layoutExceptions = JSON.parse(fs.readFileSync(path.join(qaDir, "allowlist", "layout-exceptions.json"), "utf8")).entries || [];
} catch {}
const policy = { advisory, exceptions: layoutExceptions };
const outFile = process.env.QA_RESULTS || path.join(qaDir, "out", "results-visual.json");
const shotDir = process.env.QA_SHOTS || path.join(qaDir, "out", "screenshots");
const results = [];
const seenShadows = new Set(tokens.shadows?.map((item) => item.token) || []);

test.describe.configure({ mode: "serial" });

test("layout scan", async ({ page }) => {
  test.skip(test.info().project.name !== "chromium", "width scan runs in chromium");
  page.setDefaultTimeout(20000);
  for (const entry of mine) {
    const response = await page.goto(entry.path, { waitUntil: "domcontentloaded" }).catch((error) => {
      results.push(hit({ id: "L-01", page: entry.path, fingerprint: "load failed", detail: error.message }));
      return null;
    });
    if (!response) continue;
    await settle(page);
    const widths = widthList(entry.key);
    const keyWidths = new Set(widthList(false).map((item) => `${item[0]}x${item[1]}`));
    for (const width of widths) {
      await page.setViewportSize({ width: width[0], height: width[1] });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const measured = await page.evaluate(measurePage);
      for (const shadow of measured.shadows || []) seenShadows.add(shadow.token);
      results.push(...interpretMeasure(measured, entry.path, width, tokens, policy));
      const label = `${width[0]}x${width[1]}`;
      if (process.env.QA_SKIP_SHOTS !== "1" && keyWidths.has(label)) {
        const file = path.join(shotDir, slug(entry.path), `${label}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await page.screenshot({ path: file, fullPage: true }).catch(() => {});
        results.push(hit({
          id: "L-18",
          status: "pass",
          page: entry.path,
          width: label,
          fingerprint: `shot ${label}`,
          detail: file
        }));
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    const axe = await new AxeBuilder({ page })
      .withRules(["button-name", "link-name", "label", "image-alt", "color-contrast"])
      .analyze()
      .catch((error) => ({ error: error.message, violations: [] }));
    for (const violation of axe.violations || []) {
      if (!["serious", "critical"].includes(violation.impact)) continue;
      const nodes = violation.nodes?.slice(0, 3).map((node) => node.target?.join(" ")).join("; ");
      results.push(hit({
        id: "L-16",
        page: entry.path,
        selector: nodes || violation.id,
        fingerprint: `axe ${violation.id}`,
        detail: `${violation.id}: ${violation.help}`,
        evidence: violation.impact
      }));
    }
    if (entry.primaryCta?.length) {
      for (const viewport of [[1280, 670], [1366, 768], [390, 844]]) {
        const cold = await page.context().newPage();
        await cold.setViewportSize({ width: viewport[0], height: viewport[1] });
        await cold.goto(entry.path, { waitUntil: "domcontentloaded" }).catch(() => {});
        await settle(cold);
        const fold = await cold.evaluate((selectors) => {
          const height = window.innerHeight;
          const width = window.innerWidth;
          for (const selector of selectors) {
            const el = document.querySelector(selector);
            if (!el) continue;
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            const point = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            const inside = rect.top >= -1 && rect.left >= -1 && rect.bottom <= height + 1 && rect.right <= width + 1 && rect.width > 2 && rect.height > 2;
            const hitTarget = point === el || el.contains(point);
            return { selector, inside, hitTarget, top: Math.round(rect.top), bottom: Math.round(rect.bottom), display: style.display };
          }
          return null;
        }, entry.primaryCta);
        await cold.close();
        const label = `${viewport[0]}x${viewport[1]}`;
        if (!fold || !fold.inside || !fold.hitTarget) {
          results.push(hit({
            id: "L-09",
            page: entry.path,
            width: label,
            selector: fold?.selector || entry.primaryCta[0],
            fingerprint: `first fold ${label}`,
            detail: fold
              ? `Primary CTA is not fully inside ${label} (top ${fold.top}, bottom ${fold.bottom})`
              : `Primary CTA selector matched nothing at ${label}`,
            evidence: "cold load, no scroll"
          }));
        }
      }
    }
    if (await page.locator("#navToggle").count()) {
      await page.setViewportSize({ width: 390, height: 900 });
      await page.locator("#navToggle").click().catch(() => {});
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const open = await page.evaluate(() => {
        const menu = document.getElementById("mobileMenu");
        const toggle = document.getElementById("navToggle");
        if (!menu || !toggle) return false;
        const rect = menu.getBoundingClientRect();
        const shown = getComputedStyle(menu).display !== "none" && rect.width > 20 && rect.height > 20;
        return shown && toggle.getAttribute("aria-expanded") === "true";
      });
      if (open) {
        results.push(hit({
          id: "L-14",
          page: entry.path,
          selector: "#mobileMenu",
          fingerprint: "drawer stays open",
          detail: "Mobile menu stayed open after resizing to 1280",
          evidence: "opened at 390"
        }));
      }
    }
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(results, null, 2));
  fs.writeFileSync(path.join(path.dirname(outFile), "shadow-tokens.json"), JSON.stringify([...seenShadows].sort(), null, 2));
});

async function settle(page) {
  await page.addStyleTag({
    content: "*,*::before,*::after{animation:none !important;transition:none !important}.reveal,[data-rv]{opacity:1 !important;transform:none !important}"
  }).catch(() => {});
  await page.evaluate(() => {
    document.querySelectorAll("[data-rv], .reveal").forEach((el) => {
      el.classList.add("in", "is-in", "visible", "show");
      el.style.opacity = "1";
      el.style.transform = "none";
    });
  }).catch(() => {});
}

function slug(url) {
  return url.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";
}
