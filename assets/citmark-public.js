import {animateDisclosure, revealOnScroll, springIn} from "./citmark-interactions.js";

const view = document.documentElement.dataset.cmPage;
const chinese = document.documentElement.matches(":lang(zh)");
const local = (english, translated) => chinese ? translated : english;
const home = "/";
const leaderboard = "/ai-visibility-leaderboard/cross-border-consumer-brands/";
const product = [
  ["/product/", local("Overview", "产品总览"), local("What each plan includes", "各方案包含什么")],
  ["/product/monitoring/", local("Monitoring", "可见度监测"), local("The measurement every fix starts from.", "一切修复从这里的测量开始")],
  ["/product/win-citations/", local("Win Citations", "赢得引用"), local("The sources behind those answers.", "这些答案背后的信源")],
  ["/product/fix-a-bad-mention/", local("Fix a Bad Mention", "纠正错误提及"), local("Corrections written from what the answers got wrong.", "照答案错处写出的纠正")],
  ["/product/ai-readiness/", local("AI Readiness", "AI 就绪度"), local("Re-tests that prove the fix landed.", "证明修复已落地的复测")],
  [local("/sample-report/", "/zh/sample-report/"), local("Sample Report", "样板报告"), local("See a finished report", "看一份完成的报告")],
];
const resources = [
  ["/compare/", local("Compare vs. Rivals", "竞品对比"), local("How CitMark compares with rival AI-visibility tools.", "CitMark 与同类 AI 可见度工具的对比")],
  ["/guides/", local("GEO Guides", "GEO 指南"), local("Plain notes on GEO", "GEO 的白话说明")],
  ["/free-snapshot/", local("Free Snapshot", "免费快照测试"), local("A short free check", "一次很短的免费检查")],
  ["/methodology/", local("Methodology", "测量方法"), local("How the score is built", "分数怎么算出来")],
  ["/faq/", local("FAQ", "常见问题"), local("Short answers, no pitch", "常见问题，不推销")],
  ["/partners/", local("Affiliate Program", "联盟计划"), local("Earn 50% on $29 diagnosis + 20% recurring.", "$29 诊断佣金 50%，订阅持续分成 20%。")],
];
const chevron = `<svg class="cm-chevron" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M2.25 4.25 6 8l3.75-3.75" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const wordmark = `<a class="cm-wordmark" href="${home}" aria-label="${local("CitMark home", "CitMark 首页")}"><img class="cm-logo cm-logo-light" src="/assets/brand/logotype.svg?v=0a1c609322" alt="CitMark" width="117" height="21" decoding="async"><img class="cm-logo cm-logo-dark" src="/assets/brand/logotype-dark.svg?v=ec7d27b170" alt="CitMark" width="117" height="21" decoding="async"></a>`;
const themeToggle = `<button class="cm-theme-button" type="button" data-cm-theme-toggle aria-label="${local("Dark mode", "深色模式")}" aria-pressed="false" hidden>
  <svg class="cm-moon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 15.1A8.6 8.6 0 0 1 8.9 4 8.7 8.7 0 1 0 20 15.1Z"/></svg>
  <svg class="cm-sun" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
</button>`;
const controls = `${themeToggle}<a class="cm-sign-in" href="/login/">${local("Sign in", "登录")}</a>
  <a class="cm-header-cta" href="/free-snapshot/">${local("Free snapshot", "免费快照测试")}</a>`;

function link(url, label) {
  const current = url === window.location.pathname ? ' aria-current="page"' : "";
  return `<a href="${url}"${current}>${label}</a>`;
}

function menuItem(url, label, note) {
  const current = url === window.location.pathname ? ' aria-current="page"' : "";
  return `<a class="cm-menu-item" href="${url}"${current}><span class="cm-menu-copy"><span class="cm-menu-title">${label}</span><span class="cm-menu-note">${note}</span></span><span class="cm-menu-arrow" aria-hidden="true">→</span></a>`;
}

function dropdown(title, links, kind) {
  return `<details class="cm-dropdown cm-dropdown-${kind}"><summary>${title}${chevron}</summary>
    <div class="cm-dropdown-panel">${links.map(([url, label, note]) => menuItem(url, label, note)).join("")}</div></details>`;
}

function navigation() {
  return dropdown(local("Product", "产品"), product, "product") + link("/pricing/", local("Pricing", "定价")) +
    link(leaderboard, local("Leaderboard", "品牌榜单")) + dropdown(local("Resources", "资源"), resources, "resources");
}

function mountHeader(main) {
  const header = document.createElement("header");
  header.className = "cm-public-header";
  header.innerHTML = `<div class="cm-shell cm-header-inner">
    ${wordmark}
    <nav class="cm-primary-nav" aria-label="${local("Primary", "主导航")}">${navigation()}</nav>
    <div class="cm-header-controls">${controls}</div>
    <button class="cm-menu-button" type="button" aria-controls="cm-mobile-menu" aria-expanded="false">${local("Menu", "菜单")}</button>
  </div>
  <dialog class="cm-mobile-menu" id="cm-mobile-menu" aria-label="${local("Site menu", "网站菜单")}">
    <div class="cm-drawer-head">${wordmark}<button class="cm-menu-close" type="button" aria-label="${local("Close menu", "关闭菜单")}" autofocus>×</button></div>
    <nav class="cm-drawer-nav" aria-label="${local("Primary", "主导航")}">${navigation()}</nav>
    <div class="cm-drawer-controls">${controls}</div>
  </dialog>`;
  const skip = document.createElement("a");
  skip.className = "cm-skip";
  skip.href = "#" + main.id;
  skip.textContent = local("Skip to content", "跳到内容");
  document.body.prepend(skip, header);

  const drawer = header.querySelector(".cm-mobile-menu");
  const menuButton = header.querySelector(".cm-menu-button");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let drawerScroll;
  function openDrawer() {
    if (drawer.open) return;
    drawerScroll = { left: window.scrollX, top: window.scrollY };
    drawer.showModal();
    menuButton.setAttribute("aria-expanded", "true");
    if (reduceMotion.matches) return;
    drawer.classList.add("is-opening");
    requestAnimationFrame(() => requestAnimationFrame(() => drawer.classList.remove("is-opening")));
  }
  function closeDrawer() {
    if (!drawer.open) return;
    if (reduceMotion.matches || drawer.classList.contains("is-closing")) {
      if (!drawer.classList.contains("is-closing")) drawer.close();
      return;
    }
    drawer.classList.add("is-closing");
    const finish = () => {
      if (!drawer.classList.contains("is-closing")) return;
      drawer.classList.remove("is-closing");
      if (drawer.open) drawer.close();
    };
    drawer.addEventListener("transitionend", (event) => {
      if (event.target === drawer && event.propertyName === "transform") finish();
    });
    setTimeout(finish, 320);
  }
  menuButton.addEventListener("click", openDrawer);
  header.querySelector(".cm-menu-close").addEventListener("click", closeDrawer);
  drawer.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDrawer();
  });
  drawer.addEventListener("click", (event) => {
    if (event.target === drawer) closeDrawer();
  });
  drawer.addEventListener("close", () => {
    menuButton.setAttribute("aria-expanded", "false");
    if (menuButton.offsetWidth) menuButton.focus({ preventScroll: true });
    if (drawerScroll) {
      window.scrollTo({ ...drawerScroll, behavior: "instant" });
      drawerScroll = undefined;
    }
  });
  const desktop = window.matchMedia("(width > 54rem)");
  desktop.addEventListener?.("change", () => {
    if (desktop.matches && drawer.open) closeDrawer();
  });

  const dropdowns = [...header.querySelectorAll(".cm-dropdown")];
  const hoverOpen = window.matchMedia("(hover: hover)");
  for (const dropdown of dropdowns) {
    const summary = dropdown.querySelector("summary");
    let closeTimer = 0;
    dropdown.addEventListener("toggle", () => {
      if (!dropdown.open) return;
      for (const other of dropdowns) if (other !== dropdown) other.open = false;
    });
    dropdown.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !dropdown.open) return;
      event.preventDefault();
      dropdown.open = false;
      summary.focus();
    });
    dropdown.addEventListener("focusout", (event) => {
      const next = event.relatedTarget;
      if (next && !dropdown.contains(next)) dropdown.open = false;
    });
    if (dropdown.closest(".cm-primary-nav")) {
      let openedAt = 0;
      const summary = dropdown.querySelector("summary");
      dropdown.addEventListener("mouseenter", () => {
        if (!hoverOpen.matches) return;
        clearTimeout(closeTimer);
        if (!dropdown.open) {
          dropdown.open = true;
          openedAt = Date.now();
        }
      });
      dropdown.addEventListener("mouseleave", () => {
        if (!hoverOpen.matches) return;
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => { dropdown.open = false; }, 140);
      });
      summary.addEventListener("click", (event) => {
        if (!hoverOpen.matches) return;
        event.preventDefault();
        clearTimeout(closeTimer);
        if (openedAt && Date.now() - openedAt < 700) {
          openedAt = 0;
          return;
        }
        dropdown.open = !dropdown.open;
      });
    }
  }
  document.addEventListener("click", (event) => {
    for (const dropdown of dropdowns) {
      if (!dropdown.contains(event.target)) dropdown.open = false;
    }
  });
}

/* Signed-in chrome: the session lives in an HttpOnly cookie, so the only
   check is the minimal /auth/chrome endpoint (never /auth/me — its full
   payload does not belong on public pages). Any failure or a signed-out
   response leaves the default controls untouched. The theme toggle node
   is preserved; only the sign-in link and the CTA are swapped. */
async function refreshChromeAuth() {
  try {
    const response = await fetch("/auth/chrome", { credentials: "same-origin" });
    if (!response.ok) return;
    const data = await response.json();
    if (!data || data.authenticated !== true) return;
    const name = typeof data.display_name === "string" ? data.display_name : "";
    const initial = typeof data.initial === "string" && data.initial ? data.initial : "?";
    document.querySelectorAll(".cm-header-controls, .cm-drawer-controls").forEach((box) => {
      const signIn = box.querySelector(".cm-sign-in");
      if (signIn) {
        const account = document.createElement("a");
        account.className = "cm-account";
        account.href = "/dashboard/";
        const avatar = document.createElement("span");
        avatar.className = "cm-avatar";
        avatar.setAttribute("aria-hidden", "true");
        avatar.textContent = initial;
        const label = document.createElement("span");
        label.className = "cm-account-name";
        label.textContent = name;
        account.append(avatar, label);
        signIn.replaceWith(account);
      }
      const cta = box.querySelector(".cm-header-cta");
      if (cta) {
        cta.href = "/dashboard/";
        cta.textContent = local("Dashboard", "控制台");
      }
    });
  } catch {
    /* Public pages keep the signed-out chrome on any failure. */
  }
}

function mountFooter(legacyFooter) {
  const footer = document.createElement("footer");
  footer.className = "cm-public-footer";
  footer.innerHTML = `<div class="cm-shell cm-footer-inner">
    ${wordmark}
    <nav aria-label="${local("Legal and support", "条款与支持")}">
      <a href="/terms/">${local("Terms", "服务条款")}</a>
      <a href="/privacy/">${local("Privacy", "隐私政策")}</a>
      <a href="/terms/#:~:text=4.%20Refunds">${local("Refund Policy", "退款政策")}</a>
      ${link("/partners/", local("Affiliate Program", "联盟计划"))}
      <a href="mailto:support@citmark.com">support@citmark.com</a>
    </nav>
  </div>`;
  if (legacyFooter) legacyFooter.replaceWith(footer);
  else document.body.append(footer);
}

const main = document.querySelector("main");
if (main) {
  if (!main.id) main.id = "sample-main";
  main.setAttribute("tabindex", "-1");
  mountHeader(main);
  refreshChromeAuth();
  mountFooter(document.querySelector("body > footer"));

  document.querySelectorAll(".cm-disclosure").forEach(animateDisclosure);

  const scrolledSections = {
    pricing: "#pricing-main > section:not(.cm-hero)",
    diagnosis: "#top > section:not(.cm-hero)",
    sample: ".cm-sample-content [data-reveal], .cm-sample-stack > *, .cm-sample-endcap",
  };
  if (view in scrolledSections) {
    document.querySelectorAll(".cm-hero").forEach((hero) => springIn(hero, {distance: 8}));
    revealOnScroll(document.querySelectorAll(scrolledSections[view]));
  }
}

/* Crisp support chat — restored 2026-12-12 after the #314 redesign dropped it.
   Wiring copied from the pre-#314 homepage inline block (main e7a0f94f):
   interaction-armed deferred load of client.crisp.chat/l.js, 10s fallback. */
  window.$crisp = [];
  window.CRISP_WEBSITE_ID = "7fc49d53-a991-4a0f-9884-730d9fce1cdb";
  (function () {
    var loaded = false;
    function load() {
      if (loaded) return; loaded = true;
      var d = document;
      var s = d.createElement("script");
      s.src = "https://client.crisp.chat/l.js";
      s.async = 1;
      d.getElementsByTagName("head")[0].appendChild(s);
    }
    var evs = ["pointerdown", "keydown", "scroll", "touchstart"];
    function arm() {
      evs.forEach(function (e) { window.addEventListener(e, go, { passive: true, once: true }); });
      setTimeout(go, 10000);
    }
    function go() { evs.forEach(function (e) { window.removeEventListener(e, go); }); load(); }
    if (document.readyState === "complete") arm(); else window.addEventListener("load", arm);
  })();
