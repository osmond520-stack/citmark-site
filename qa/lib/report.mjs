import fs from "node:fs";
import path from "node:path";

function esc(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function summarize(results) {
  const counts = {};
  for (const row of results) {
    const key = `${row.id}:${row.status}`;
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}

export function writeReports({ outDir, results, evaluation, elapsed }) {
  fs.mkdirSync(outDir, { recursive: true });
  const mdPath = path.join(outDir, "qa-report.md");
  const htmlPath = path.join(outDir, "qa-report.html");
  fs.writeFileSync(mdPath, markdown({ results, evaluation, elapsed }));
  fs.writeFileSync(htmlPath, html({ results, evaluation, elapsed }));
  fs.writeFileSync(path.join(outDir, "results.json"), JSON.stringify(results, null, 2));
  return { mdPath, htmlPath };
}

export function markdown({ results, evaluation, elapsed }) {
  const verdict = evaluation?.ok ? "pass" : "fail";
  const lines = [
    "<!-- qa-gate -->",
    `# qa-gate: ${verdict}`,
    "",
    `New failures: ${evaluation?.unmatched?.length || 0}. Baselined matches: ${evaluation?.baselined || 0}. Stale baseline entries: ${evaluation?.stale?.length || 0}.`,
    elapsed ? `Wall clock: ${elapsed}.` : "",
    ""
  ].filter((line) => line !== undefined);
  if (evaluation?.problems?.length) {
    lines.push("Problems:");
    for (const problem of evaluation.problems.slice(0, 8)) lines.push(`- ${problem}`);
    lines.push("");
  }
  const shown = (evaluation?.unmatched || []).slice(0, 20);
  lines.push("Top new failures:");
  if (!shown.length) lines.push("- none");
  shown.forEach((row, index) => {
    const where = [row.page, row.width ? `${row.width}` : "", row.selector].filter(Boolean).join(" ");
    lines.push(`${index + 1}. ${row.id} ${where} — ${oneLine(row.detail)}`);
  });
  lines.push("");
  lines.push("Full HTML report and width-scan screenshots are in the qa-gate artifacts (30 days).");
  const text = lines.join("\n").trim() + "\n";
  const capped = text.split("\n").slice(0, 60).join("\n");
  return capped.endsWith("\n") ? capped : `${capped}\n`;
}

function oneLine(value) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 180);
}

function html({ results, evaluation, elapsed }) {
  const rows = results
    .filter((row) => row.status !== "pass")
    .slice(0, 2000)
    .map((row) => `<tr><td>${esc(row.id)}</td><td>${esc(row.status)}</td><td>${esc(row.page)}</td><td>${esc(row.width ?? "")}</td><td><code>${esc(row.selector)}</code></td><td>${esc(row.detail)}</td><td>${esc(row.evidence)}</td></tr>`)
    .join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>qa-gate report</title>
<style>body{font:14px/1.4 sans-serif;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:top}code{font-size:12px}</style>
</head><body><h1>qa-gate: ${evaluation?.ok ? "pass" : "fail"}</h1>
<p>${esc((evaluation?.problems || []).join(" · ") || "no gate problems")}</p>
<p>${esc(elapsed || "")}</p>
<table><thead><tr><th>Check</th><th>Status</th><th>Page</th><th>Width</th><th>Selector</th><th>Detail</th><th>Evidence</th></tr></thead>
<tbody>${rows}</tbody></table></body></html>\n`;
}
