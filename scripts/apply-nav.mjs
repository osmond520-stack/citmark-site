#!/usr/bin/env node
/* Rewrite marketing headers to the shared Option A nav.
   Pages without <header class="wrap nav"> are left untouched. */
import fs from "fs";
import path from "path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ARROW = '<svg class="ar" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4"/></svg>';
const CARET = '<svg class="caret" width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>';
const BURGER = '<svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path class="mb1" d="M0 1h16" stroke="currentColor" stroke-width="1.8"/><path class="mb2" d="M0 6h16" stroke="currentColor" stroke-width="1.8"/><path class="mb3" d="M0 11h16" stroke="currentColor" stroke-width="1.8"/></svg>';
const RADAR = '<svg class="rad" width="86" height="86" viewBox="0 0 86 86" fill="none" aria-hidden="true"><circle cx="43" cy="43" r="40" stroke="#F4F4F1" stroke-opacity=".16"/><circle cx="43" cy="43" r="27" stroke="#F4F4F1" stroke-opacity=".22"/><circle cx="43" cy="43" r="14" stroke="#F4F4F1" stroke-opacity=".3"/><circle cx="43" cy="43" r="4" fill="#E8541E"/><circle cx="66" cy="27" r="3" fill="#F4F4F1"/><circle cx="20" cy="56" r="3" fill="#F4F4F1" fill-opacity=".6"/></svg>';

function item(href, title, desc) {
  return `<a class="mi" href="${href}"><span class="mt">${title}</span><span class="md">${desc}</span>${ARROW}</a>`;
}

const CHROME = `<div class="hdr" id="hdr"><header class="wrap nav">
<a class="logo" href="/">CitMark<i>.</i></a>
<nav class="nav-links" aria-label="Main">
 <div class="pd" id="pd">
  <button class="pd-btn" id="pdBtn" type="button" aria-expanded="false" aria-controls="pdPanel" aria-haspopup="true">Product${CARET}</button>
  <div class="mega" id="pdPanel" role="group" aria-label="Product">
 <a class="mega-head" href="/product/"><span class="mh-l"><span class="label">— Product</span><span class="mh-t">Overview</span></span><span class="mh-d">Measure. Diagnose. Draft. — the whole loop, from your confirmed facts.</span><span class="mh-go">${ARROW}</span></a>
 <div class="mega-cols">
  <section class="mc" aria-labelledby="gA"><h3 class="label ink" id="gA">Monitor</h3>
   <a class="mi" href="/product/monitoring/"><span class="mt">AI visibility monitoring</span><span class="md">The same buyer questions put to every engine, every answer recorded.</span>${ARROW}</a>
   <div class="loop" aria-hidden="true"><span class="label">The loop</span><div class="steps2"><span>Measure</span><i>→</i><span>Diagnose</span><i>→</i><span>Draft</span></div><div class="re">→ re-measures</div></div>
  </section>
  <section class="mc" aria-labelledby="gB"><h3 class="label ink" id="gB">Diagnose &amp; fix</h3>
   ${item("/diagnosis/", "Deep diagnosis", "See exactly where AI sends your buyers.")}${item("/product/win-citations/", "Win citations", "Find the sources that cite your rivals, not you — and draft the outreach.")}${item("/product/fix-a-bad-mention/", "Fix a bad mention", "Classify what is wrong, out of date or mismatched, then draft the correction.")}${item("/product/ai-readiness/", "AI readiness", "Check the basics engines depend on, before the first measurement run.")}
  </section>
  <section class="mc" aria-labelledby="gC"><h3 class="label ink" id="gC">Try it</h3>
   ${item("/tools/", "Free tools", "Run the free AI-visibility snapshot and browse the public scan data.")}
   <a class="feat" href="/sample-report/">${RADAR}
    <span class="label">Sample data</span><span class="ft">Sample report</span><span class="fd">Sample data: how AI answers see Demo Brewgear.</span><span class="fgo">${ARROW}</span></a>
  </section>
 </div>
 <div class="mega-foot"><span class="label ink">Every plan measures</span><span class="eng">ChatGPT · Gemini · Google AIO / AI Mode · Perplexity · DeepSeek</span></div>
</div>
 </div>
 <a href="/pricing/">Pricing</a><a href="/compare/">Compare</a><a href="/about/">About</a><a href="/faq/">FAQ</a>
</nav>
<div class="nav-r"><a class="topbar-auth" href="/?auth=login">Log in</a><a class="btn" href="/signup/">Get started</a>
<button class="nav-menu" id="navToggle" type="button" aria-expanded="false" aria-controls="mobileMenu" aria-label="Open menu">${BURGER}</button></div>
</header></div>
<div class="scrim" id="scrim" aria-hidden="true"></div>
<div class="mpanel" id="mobileMenu">
 <div class="m-scroll">
  <button class="m-row" id="mProd" type="button" aria-expanded="false" aria-controls="mAcc">Product${CARET}</button>
  <div class="m-acc" id="mAcc"><a class="mi ov" href="/product/"><span class="mt">Overview</span><span class="md">Measure. Diagnose. Draft. — the whole loop, from your confirmed facts.</span></a><div class="mg label ink">Monitor</div><a class="mi" href="/product/monitoring/"><span class="mt">AI visibility monitoring</span><span class="md">The same buyer questions put to every engine, every answer recorded.</span></a><div class="mg label ink">Diagnose &amp; fix</div><a class="mi" href="/diagnosis/"><span class="mt">Deep diagnosis</span><span class="md">See exactly where AI sends your buyers.</span></a><a class="mi" href="/product/win-citations/"><span class="mt">Win citations</span><span class="md">Find the sources that cite your rivals, not you — and draft the outreach.</span></a><a class="mi" href="/product/fix-a-bad-mention/"><span class="mt">Fix a bad mention</span><span class="md">Classify what is wrong, out of date or mismatched, then draft the correction.</span></a><a class="mi" href="/product/ai-readiness/"><span class="mt">AI readiness</span><span class="md">Check the basics engines depend on, before the first measurement run.</span></a><div class="mg label ink">Try it</div><a class="mi" href="/tools/"><span class="mt">Free tools</span><span class="md">Run the free AI-visibility snapshot and browse the public scan data.</span></a><a class="mi" href="/sample-report/"><span class="mt">Sample report</span><span class="md">Sample data: how AI answers see Demo Brewgear.</span></a></div>
  <a class="m-row" href="/pricing/">Pricing</a><a class="m-row" href="/compare/">Compare</a><a class="m-row" href="/about/">About</a><a class="m-row" href="/faq/">FAQ</a><a class="m-row" href="/?auth=login">Log in</a>
 </div>
 <div class="m-foot"><a class="btn" href="/signup/">Get started</a></div>
</div>
`;

const CHROME_RE = /<header\s+class="wrap nav"[^>]*>[\s\S]*?<\/header>\s*(?:<nav\s+class="mmenu"[^>]*>[\s\S]*?<\/nav>\s*)?/;

function neuter(html) {
  html = html.replace(/<script>\s*\(function \(\) \{\s*const toggle = document\.getElementById\("navToggle"\);[\s\S]*?\}\)\(\);\s*<\/script>\s*/g, "");
  html = html.replace(/<script>\(function\(\)\{var b=document\.getElementById\("burger"\)[\s\S]*?\}\)\(\);<\/script>\s*/g, "");
  html = html.replace(/<script>\s*const burger = document\.getElementById\("burger"\), mmenu = document\.getElementById\("mmenu"\);\s*burger\.addEventListener\("click", \(\) => \{\s*const open = mmenu\.classList\.toggle\("open"\);\s*burger\.setAttribute\("aria-expanded", open\);\s*\}\);\s*<\/script>\s*/g, "");
  html = html.replace(/const burger = document\.getElementById\("burger"\), mmenu = document\.getElementById\("mmenu"\);\s*burger\.addEventListener\("click", \(\) => \{\s*const open = mmenu\.classList\.toggle\("open"\);\s*burger\.setAttribute\("aria-expanded", open\);\s*\}\);\s*/g, "");
  html = html.replace(/var navToggle = document\.getElementById\("navToggle"\);\s*var mobileMenu = document\.getElementById\("mobileMenu"\);\s*function setMenu\(open\) \{[\s\S]*?document\.addEventListener\("click", function \(ev\) \{ if \(mobileMenu\.classList\.contains\("open"\) && !ev\.target\.closest\([^)]*\)\) setMenu\(false\); \}\);\s*/g, "");
  html = html.replace(/var navToggle = document\.getElementById\("navToggle"\);\s*var mobileMenu = document\.getElementById\("mobileMenu"\);\s*navToggle\.addEventListener\("click", function \(\) \{[\s\S]*?document\.addEventListener\("keydown", function \(e\) \{[\s\S]*?\}\);\s*/g, "");
  html = html.replace(/const burger = document\.getElementById\("burger"\), mmenu = document\.getElementById\("mmenu"\);\s*function setHelpMenu\(open\) \{[\s\S]*?if \(mmenu\.classList\.contains\("open"\) && !ev\.target\.closest\("header\.nav, nav\.mmenu"\)\) setHelpMenu\(false\);\s*\}\);\s*/g, "");
  html = html.replace(
    /function closeMenu\(\) \{\s*if \(mobileMenu\) mobileMenu\.classList\.remove\("open"\);\s*if \(navToggle\) \{ navToggle\.setAttribute\("aria-expanded", "false"\); navToggle\.setAttribute\("aria-label", "Open menu"\); \}\s*\}/,
    `function closeMenu() {
          if (mobileMenu) mobileMenu.classList.remove("open");
          if (navToggle) { navToggle.setAttribute("aria-expanded", "false"); navToggle.setAttribute("aria-label", "Open menu"); }
          var hdrEl = document.getElementById("hdr");
          var desk = document.getElementById("pd");
          if (hdrEl && !(desk && desk.classList.contains("open"))) hdrEl.classList.remove("is-open");
          document.body.style.overflow = "";
        }`
  );
  return html;
}

function footerFaq(html) {
  return html.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, function (footer) {
    return footer.replace(/href="(?:\/pricing\/|\/)?#faq"/g, 'href="/faq/"');
  });
}

function ensureAssets(html) {
  if (!html.includes("/assets/nav.css")) {
    html = html.replace(/<\/head>/i, '<link rel="stylesheet" href="/assets/nav.css?v=de581cb88a">\n</head>');
  }
  if (!html.includes("/assets/nav.js")) {
    if (/src="\/assets\/menu-reset\.js(?:\?v=[0-9a-fA-F]+)?"/.test(html)) {
      html = html.replace(
        /<script src="\/assets\/menu-reset\.js(?:\?v=[0-9a-fA-F]+)?"><\/script>/,
        '<script src="/assets/nav.js?v=c35f3c0294"></script>\n<script src="/assets/menu-reset.js?v=decfb5f2b0"></script>'
      );
    } else {
      html = html.replace(/<\/body>/i, '<script src="/assets/nav.js?v=c35f3c0294"></script>\n</body>');
    }
  }
  return html;
}

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith(".html")) out.push(p);
  }
  return out;
}

const files = walk(ROOT, []);
let changed = 0;
let skipped = 0;
const warnings = [];
for (const file of files) {
  let html = fs.readFileSync(file, "utf8");
  if (!/<header\s+class="wrap nav"/.test(html)) {
    skipped++;
    continue;
  }
  const before = html;
  if (!html.includes('id="hdr"')) {
    if (!CHROME_RE.test(html)) {
      warnings.push("no chrome match: " + path.relative(ROOT, file));
      continue;
    }
    html = html.replace(CHROME_RE, CHROME);
  }
  html = neuter(html);
  html = footerFaq(html);
  html = ensureAssets(html);
  if (html !== before) {
    fs.writeFileSync(file, html);
    changed++;
  }
  if (/navToggle\.addEventListener|toggle\.addEventListener/.test(html)) {
    warnings.push("menu listener remains: " + path.relative(ROOT, file));
  }
  if (/burger\.addEventListener/.test(html) && !/if\s*\(\s*burger\s*&&/.test(html)) {
    warnings.push("unguarded burger listener: " + path.relative(ROOT, file));
  }
}
console.log("updated " + changed + ", skipped (no header) " + skipped);
if (warnings.length) {
  console.log(warnings.join("\n"));
  process.exitCode = 1;
}
