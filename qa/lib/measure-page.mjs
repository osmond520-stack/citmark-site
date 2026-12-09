/** Serialized into the browser by Playwright. Keep it free of imports. */
export function measurePage() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const vis = (el) => {
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return rect.width > 1 && rect.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) !== 0;
  };
  const sel = (el) => {
    if (!el || el.nodeType !== 1) return "";
    if (el.id) return `#${el.id}`;
    const cls = String(el.className || "").split(/\s+/).filter(Boolean)[0];
    return cls ? `${el.tagName.toLowerCase()}.${cls}` : el.tagName.toLowerCase();
  };
  const de = document.documentElement;
  const overflow = Math.max(de.scrollWidth, document.body ? document.body.scrollWidth : 0) - de.clientWidth;
  const overlaps = [];
  const interactives = [...document.querySelectorAll("a, button, input, select, textarea, summary, [role=button]")].filter(vis).slice(0, 80);
  for (let i = 0; i < interactives.length; i += 1) {
    for (let j = i + 1; j < interactives.length; j += 1) {
      const a = interactives[i];
      const b = interactives[j];
      if (a.contains(b) || b.contains(a)) continue;
      const A = a.getBoundingClientRect();
      const B = b.getBoundingClientRect();
      const w = Math.min(A.right, B.right) - Math.max(A.left, B.left);
      const h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (w > 4 && h > 4 && overlaps.length < 8) overlaps.push({ a: sel(a), b: sel(b), area: Math.round(w * h) });
    }
  }
  const widows = [];
  const clipped = [];
  const lineLengths = [];
  const nodes = [...document.querySelectorAll("h1, h2, h3, h4, .display, p, li, button, .btn")].filter(vis).slice(0, 120);
  for (const el of nodes) {
    const tag = el.tagName.toLowerCase();
    const lines = wordLines(el);
    if (lines && lines.length >= 2 && lines[lines.length - 1].length === 1) {
      const word = lines[lines.length - 1][0];
      widows.push({ selector: sel(el), tag, word, words: lines.reduce((n, line) => n + line.length, 0), text: (el.textContent || "").trim().slice(0, 80) });
    }
    if (lines && vw >= 1024 && ["p", "li", "dd"].includes(tag)) {
      const longest = lines.reduce((max, line) => Math.max(max, line.join(" ").length), 0);
      if (longest > 75) lineLengths.push({ selector: sel(el), longest, text: (el.textContent || "").trim().slice(0, 60) });
    }
    const cs = getComputedStyle(el);
    if (["h1", "h2", "h3", "h4", "p", "button", "a"].includes(tag) && cs.overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1) {
      clipped.push({ selector: sel(el), text: (el.textContent || "").trim().slice(0, 60) });
    }
  }
  const columns = [];
  const cards = [];
  const shadows = [];
  document.querySelectorAll("main, section, .wrap, body").forEach((container) => {
    const kids = [...container.children].filter(vis);
    if (kids.length < 2) return;
    const cs = getComputedStyle(container);
    const row = (cs.display === "flex" && cs.flexDirection !== "column") || cs.display === "grid" || cs.display === "inline-flex";
    if (!row) return;
    const wide = kids.filter((el) => el.getBoundingClientRect().width >= 160);
    if (wide.length < 2) return;
    const tops = wide.map((el) => el.getBoundingClientRect().top);
    const bottoms = wide.map((el) => el.getBoundingClientRect().bottom);
    const topDelta = Math.max(...tops) - Math.min(...tops);
    const bottomDelta = Math.max(...bottoms) - Math.min(...bottoms);
    const align = cs.alignItems;
    const cardLike = wide.every((el) => {
      const style = getComputedStyle(el);
      return style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.borderTopWidth !== "0px" || style.boxShadow !== "none";
    });
    if (topDelta > 2 || (cardLike && bottomDelta > 2)) {
      columns.push({ selector: sel(container), topDelta: Math.round(topDelta), bottomDelta: Math.round(bottomDelta), align, cardLike });
    }
    if (wide.length >= 3) {
      const heights = wide.map((el) => el.getBoundingClientRect().height);
      const spread = Math.max(...heights) - Math.min(...heights);
      const className = wide[0].className;
      if (spread > 8 && wide.every((el) => el.className === className)) cards.push({ selector: sel(container), spread: Math.round(spread) });
    }
  });
  document.querySelectorAll(".card, .btn, button, .field-cta, .snap-form, input, .rung").forEach((el) => {
    if (!vis(el)) return;
    const shadow = getComputedStyle(el).boxShadow;
    if (!shadow || shadow === "none") return;
    const token = normalizeShadow(shadow);
    if (!token) return;
    const section = el.closest("section, .wrap, main") || document.body;
    shadows.push({ selector: sel(el), token, group: sel(section) });
  });
  const controls = [];
  document.querySelectorAll("button, .btn, input, select, textarea").forEach((el) => {
    if (!vis(el)) return;
    const cs = getComputedStyle(el);
    const type = (el.getAttribute("type") || "").toLowerCase();
    controls.push({
      selector: sel(el),
      tag: el.tagName.toLowerCase(),
      type,
      border: cs.borderStyle,
      font: cs.fontFamily,
      size: parseFloat(cs.fontSize) || 0,
      appearance: cs.appearance || cs.webkitAppearance || ""
    });
  });
  const header = document.querySelector("header, #hdr");
  const headerHeight = header ? Math.round(header.getBoundingClientRect().height) : 0;
  const duplicates = [];
  const seen = new Map();
  document.querySelectorAll("h1, h2, h3, h4, p").forEach((el) => {
    if (!vis(el)) return;
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (text.length < 25) return;
    if (seen.has(text)) duplicates.push({ selector: sel(el), text: text.slice(0, 60) });
    else seen.set(text, true);
  });
  return { overflow, overlaps, widows, clipped, lineLengths, columns, cards, shadows, controls, headerHeight, duplicates, vw, vh };

  function wordLines(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const words = [];
    let node = walker.nextNode();
    while (node) {
      const re = /\S+/g;
      let match;
      while ((match = re.exec(node.textContent || ""))) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const rect = range.getBoundingClientRect();
        if (rect.width < 1 && rect.height < 1) continue;
        words.push({ word: match[0], top: Math.round(rect.top) });
      }
      node = walker.nextNode();
    }
    if (words.length < 2) return null;
    const lines = [];
    for (const word of words) {
      const line = lines.find((item) => Math.abs(item.top - word.top) <= 2);
      if (line) line.words.push(word.word);
      else lines.push({ top: word.top, words: [word.word] });
    }
    lines.sort((a, b) => a.top - b.top);
    return lines.map((line) => line.words);
  }

  function normalizeShadow(shadow) {
    const part = shadow.split(/,(?![^(]*\))/).find((item) => !/inset/.test(item)) || shadow;
    const color = (part.match(/rgba?\([^)]+\)|#[0-9a-f]{3,8}/i) || ["ink"])[0];
    const nums = part.replace(/rgba?\([^)]+\)/g, "").match(/-?\d+(?:\.\d+)?px/g) || [];
    const x = Math.round(parseFloat(nums[0] || "0"));
    const y = Math.round(parseFloat(nums[1] || "0"));
    const blur = Math.round(parseFloat(nums[2] || "0"));
    return `${x}:${y}:${blur}:${colorFamily(color)}`;
  }

  function colorFamily(color) {
    const hex = color.startsWith("#") ? color : "";
    let r = 20;
    let g = 20;
    let b = 20;
    const rgb = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (rgb) {
      r = Number(rgb[1]);
      g = Number(rgb[2]);
      b = Number(rgb[3]);
    } else if (hex.length >= 4) {
      r = 232;
      g = 84;
      b = 30;
    }
    if (r > 160 && r > g + 40 && r > b) return "orange";
    if (r < 40 && g < 40 && b < 40) return "ink";
    if (Math.max(r, g, b) - Math.min(r, g, b) < 24) return "ink";
    return "other";
  }
}
