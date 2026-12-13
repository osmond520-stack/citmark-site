import path from "node:path";
import { byKey } from "./result.mjs";
import { loadSite, readConfig } from "./site.mjs";
import { runA01, runA02, runA03, runA03Preview, runA04, runA05, runA06, runA07 } from "../checks/static/a-checks.mjs";
import { runT01, runT02, runT03, runT04, runT05, runT06, runT07, runT08, runT09 } from "../checks/static/t-checks.mjs";
import { runF01, runF02, runF03, runF04, runF05, runF06, runF07, runF08 } from "../checks/static/f-checks.mjs";
import { runL19 } from "../checks/static/l19-bg.mjs";

const CHECKS = [
  ["A-01", runA01],
  ["A-02", runA02],
  ["A-03", runA03],
  ["A-04", runA04],
  ["A-05", runA05],
  ["A-06", runA06],
  ["A-07", runA07],
  ["T-01", runT01],
  ["T-02", runT02],
  ["T-03", runT03],
  ["T-04", runT04],
  ["T-05", runT05],
  ["T-06", runT06],
  ["T-07", runT07],
  ["T-08", runT08],
  ["T-09", runT09],
  ["F-01", runF01],
  ["F-02", runF02],
  ["F-03", runF03],
  ["F-04", runF04],
  ["F-05", runF05],
  ["F-06", runF06],
  ["F-07", runF07],
  ["F-08", runF08],
  ["L-19", runL19]
];

export function listStaticIds() {
  return CHECKS.map(([id]) => id);
}

export async function runStatic(ctx, only, ids) {
  const site = ctx.site || loadSite(ctx.root);
  const qaDir = ctx.qaDir;
  const full = {
    ...ctx,
    ...site,
    qaDir,
    facts: ctx.facts || readConfig(ctx.root, "data/facts.json"),
    schema: ctx.schema || readConfig(ctx.root, "data/facts.schema.json"),
    glossary: ctx.glossary || readConfig(ctx.root, "qa/glossary.json"),
    pageConfig: ctx.pageConfig || readConfig(ctx.root, "qa/pages.json"),
    allow: {
      bannedWords: readMaybe(ctx.root, "qa/allowlist/banned-words.json"),
      prices: readMaybe(ctx.root, "qa/allowlist/prices.json"),
      retired: readMaybe(ctx.root, "qa/allowlist/retired.json"),
      pending: readMaybe(ctx.root, "qa/allowlist/pending-owner.json"),
      internalTerms: readMaybe(ctx.root, "qa/allowlist/internal-terms.json"),
      controls: readMaybe(ctx.root, "qa/allowlist/controls.json")
    }
  };
  const wanted = only ? new Set([only]) : (ids ? new Set(ids) : null);
  const results = [];
  for (const [id, fn] of CHECKS) {
    if (wanted && !wanted.has(id)) continue;
    if (id === "A-04" && wanted?.has("A-04") && !full.anchors) await runA01(full);
    const rows = await fn(full);
    results.push(...rows.filter((row) => row && row.id));
  }
  if (!wanted || wanted.has("A-03")) {
    if (ctx.preview) results.push(...await runA03Preview(full));
  }
  return byKey(results);
}

function readMaybe(root, rel) {
  try {
    return readConfig(root, rel);
  } catch {
    return {};
  }
}

export function qaDir(root) {
  return path.join(root, "qa");
}
