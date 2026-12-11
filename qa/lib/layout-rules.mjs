import { hit } from "./result.mjs";

const BAD_BORDER = /outset|inset|groove|ridge/;
const SYSTEM_FONT = /^(arial|times|system-ui|-apple-system|"segoe ui")/i;

export function interpretMeasure(measure, page, width, tokens, policy = {}) {
  const results = [];
  const label = `${width[0]}x${width[1]}`;
  if (measure.overflow > 1) {
    results.push(hit({
      id: "L-01",
      page,
      width: label,
      fingerprint: "overflow-x",
      detail: `scrollWidth exceeds the viewport by ${Math.round(measure.overflow)}px`,
      evidence: `threshold ≤ 1px at ${label}`
    }));
  }
  for (const row of measure.overlaps || []) {
    results.push(hit({
      id: "L-02",
      page,
      width: label,
      selector: `${row.a} x ${row.b}`,
      fingerprint: `overlap ${row.a} ${row.b}`,
      detail: `Interactive overlap ${row.area}px²`,
      evidence: label
    }));
  }
  for (const row of measure.widows || []) {
    const heading = ["h1", "h2", "h3", "h4"].includes(row.tag) || row.selector.includes("display");
    const short = (row.word || "").length <= 4;
    const status = heading || short ? "fail" : "warn";
    results.push(hit({
      id: "L-03",
      status,
      page,
      width: label,
      selector: row.selector,
      fingerprint: `widow ${row.selector} ${row.text}`,
      detail: heading
        ? `Heading last line is the single word “${row.word}”. Suggested fix: text-wrap: balance`
        : `Body last line is “${row.word}”. Suggested fix: text-wrap: pretty`,
      evidence: row.text
    }));
  }
  for (const row of measure.lineLengths || []) {
    results.push(hit({
      id: "L-04",
      status: row.longest > 90 ? "fail" : "warn",
      page,
      width: label,
      selector: row.selector,
      fingerprint: `line length ${row.selector}`,
      detail: `Longest line is ${row.longest} characters`,
      evidence: row.text
    }));
  }
  for (const row of measure.columns || []) {
    if (row.align === "center" || row.align === "baseline") continue;
    if (row.topDelta > 2) {
      results.push(hit({
        id: "L-05",
        page,
        width: label,
        selector: row.selector,
        fingerprint: `column top ${row.selector}`,
        detail: `Side-by-side tops differ by ${row.topDelta}px`,
        evidence: label
      }));
    }
    if (row.cardLike && row.bottomDelta > 2) {
      results.push(hit({
        id: "L-05",
        page,
        width: label,
        selector: row.selector,
        fingerprint: `column bottom ${row.selector}`,
        detail: `Card bottoms differ by ${row.bottomDelta}px`,
        evidence: label
      }));
    }
  }
  for (const row of measure.cards || []) {
    results.push(hit({
      id: "L-06",
      page,
      width: label,
      selector: row.selector,
      fingerprint: `card height ${row.selector}`,
      detail: `Same-class cards differ in height by ${row.spread}px`,
      evidence: label
    }));
  }
  const known = new Set((tokens?.shadows || []).map((item) => item.token));
  const byGroup = new Map();
  for (const row of measure.shadows || []) {
    if (known.size && !known.has(row.token)) {
      results.push(hit({
        id: "L-07",
        page,
        width: label,
        selector: row.selector,
        fingerprint: `shadow ${row.token}`,
        detail: `box-shadow ${row.token} is outside qa/design-tokens.json`,
        evidence: row.group
      }));
    }
    const family = row.token.split(":").pop();
    const hard = row.token.split(":")[2] === "0" && family !== "none";
    if (!hard) continue;
    if (!byGroup.has(row.group)) byGroup.set(row.group, new Set());
    byGroup.get(row.group).add(family);
  }
  for (const [group, families] of byGroup) {
    if (families.size < 2) continue;
    results.push(hit({
      id: "L-07",
      page,
      width: label,
      selector: group,
      fingerprint: `mixed shadow ${group}`,
      detail: `One group mixes hard shadows: ${[...families].join(", ")}`,
      evidence: label
    }));
  }
  for (const row of measure.controls || []) {
    const problems = [];
    if (BAD_BORDER.test(row.border || "")) problems.push(`border ${row.border}`);
    if (row.tag === "input" && !/checkbox|radio|hidden|submit|button/.test(row.type) && SYSTEM_FONT.test(row.font || "")) {
      problems.push(`font ${row.font}`);
    }
    if (row.size && row.size < 16 && row.tag !== "button") problems.push(`font-size ${row.size}`);
    if (row.appearance === "auto" && !/checkbox|radio/.test(row.type)) problems.push("appearance auto");
    if (!problems.length) continue;
    results.push(hit({
      id: "L-08",
      page,
      width: label,
      selector: row.selector,
      fingerprint: `control ${row.selector} ${problems[0]}`,
      detail: problems.join("; "),
      evidence: label
    }));
  }
  for (const row of measure.clipped || []) {
    results.push(hit({
      id: "L-10",
      page,
      width: label,
      selector: row.selector,
      fingerprint: `clipped ${row.selector} ${row.text}`,
      detail: `Text is clipped: ${row.text}`,
      evidence: label
    }));
  }
  if (width[0] <= 430 && measure.headerHeight > 72) {
    results.push(hit({
      id: "L-15",
      page,
      width: label,
      selector: "header",
      fingerprint: "header height",
      detail: `Header is ${measure.headerHeight}px at ${width[0]}px wide`,
      evidence: "limit 72px"
    }));
  }
  for (const row of measure.duplicates || []) {
    results.push(hit({
      id: "L-17",
      page,
      width: label,
      selector: row.selector,
      fingerprint: `duplicate ${row.text}`,
      detail: "Rendered text repeats on the page",
      evidence: row.text
    }));
  }
  const advisory = new Set(policy.advisory || []);
  const exceptions = policy.exceptions || [];
  const today = new Date().toISOString().slice(0, 10);
  for (const row of results) {
    const ex = exceptions.find((e) => e && e.check === row.id && e.page === page
      && (!e.key || row.key.startsWith(e.key))
      && (!e.expires || e.expires >= today));
    if (ex) {
      if (row.status === "fail") row.status = "warn";
      if (row.status === "warn") row.detail = `${row.detail} [excepted: layout-exceptions.json]`;
      continue;
    }
    if (advisory.has(row.id) && row.status === "fail") {
      row.status = "warn";
      row.detail = `${row.detail} [advisory: font-metrics]`;
    }
  }
  return results;
}

export function widthList(full) {
  if (!full) {
    return [[1440, 900], [1280, 670], [1024, 900], [768, 900], [600, 900], [430, 900], [390, 900], [375, 900], [360, 900]];
  }
  const widths = [];
  for (let width = 1440; width >= 360; width -= 10) widths.push([width, 900]);
  for (const extra of [375, 414]) {
    if (!widths.some((item) => item[0] === extra && item[1] === 900)) widths.push([extra, 900]);
  }
  widths.push([1280, 670]);
  return widths;
}
