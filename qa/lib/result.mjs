/** Stable result objects. `key` is the ratchet fingerprint: no widths, no char counts. */

export function slug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/https?:\/\/(?:www\.)?citmark\.com/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

export function hit(fields) {
  const id = fields.id;
  const page = fields.page || "";
  const selector = fields.selector || "";
  const fingerprint = fields.fingerprint || fields.detail || "";
  const key = fields.key || [id, slug(page), slug(selector), slug(fingerprint)].join("|");
  return {
    id,
    status: fields.status || "fail",
    page,
    width: fields.width ?? null,
    selector,
    detail: fields.detail || "",
    evidence: fields.evidence || "",
    key
  };
}

export function byKey(results) {
  const map = new Map();
  for (const row of results) {
    const id = `${row.id}|${row.page}|${row.key}`;
    if (!map.has(id)) map.set(id, row);
  }
  return [...map.values()];
}
