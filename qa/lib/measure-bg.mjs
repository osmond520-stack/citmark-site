/** Browser-side sampler. Exact hex, no tolerance. */
export function measureBackground() {
  const hexOf = (value) => {
    const srgb = String(value || "").trim().toLowerCase().match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
    if (srgb) {
      if (srgb[4] !== undefined && Number(srgb[4]) === 0) return "transparent";
      if (srgb[4] !== undefined && Number(srgb[4]) < 1) return "alpha";
      return ("#" + [srgb[1], srgb[2], srgb[3]].map((n) => Math.round(Number(n) * 255).toString(16).padStart(2, "0")).join("")).toUpperCase();
    }
    const raw = String(value || "").trim().toLowerCase().replace(/\s+/g, "");
    if (!raw || raw === "transparent" || raw === "rgba(0,0,0,0)") return "transparent";
    const rgb = raw.match(/^rgba?\((\d+),(\d+),(\d+)(?:,([0-9.]+))?\)$/);
    if (!rgb) return raw;
    const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]);
    if (alpha === 0) return "transparent";
    if (alpha < 1) return "alpha";
    return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  };
  const selector = (el) => {
    if (!el) return "";
    if (el.id) return `#${el.id}`;
    const cls = String(el.className || "").split(/\s+/).filter(Boolean)[0];
    return cls ? `${el.tagName.toLowerCase()}.${cls}` : el.tagName.toLowerCase();
  };
  const vw = document.documentElement.clientWidth;
  const scopes = [];
  const push = (el, role) => {
    if (!el) return;
    const cs = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const dark = Boolean(el.closest(".band-dark, .final, #join"));
    scopes.push({
      role,
      selector: selector(el),
      hex: hexOf(cs.backgroundColor),
      image: cs.backgroundImage && cs.backgroundImage !== "none" ? cs.backgroundImage.slice(0, 100) : "",
      widthRatio: vw ? rect.width / vw : 0,
      height: rect.height,
      insideDark: dark && role === "band"
    });
  };
  push(document.documentElement, "html");
  push(document.body, "body");
  document.querySelectorAll("#hdr, header, .hdr").forEach((el) => push(el, el.matches("#hdr, .hdr") ? "chrome" : "header"));
  document.querySelectorAll("footer, .foot").forEach((el) => push(el, "footer"));
  document.querySelectorAll("main, section, .sec, .band-dark, .final, #join, .eqband").forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.width >= vw * 0.88 && rect.height >= 40) push(el, "band");
  });
  const root = getComputedStyle(document.documentElement);
  const tokens = {};
  for (const name of ["--bg", "--paper", "--line", "--dark", "--on-dark", "--bg-sink", "--bg-raise", "--card", "--raise"]) {
    tokens[name] = root.getPropertyValue(name).trim();
  }
  return { scopes, tokens };
}
