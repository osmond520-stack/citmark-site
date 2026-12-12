import {animateDisclosure, revealOnScroll, springIn} from "./citmark-interactions.js";

const view = document.documentElement.dataset.cmPage;
const chinese = document.documentElement.matches(":lang(zh)");
const local = (english, translated) => chinese ? translated : english;
const home = "/preview/homepage/";
const leaderboard = "/ai-visibility-leaderboard/cross-border-consumer-brands/";
const product = [
  ["/product/", local("Overview", "产品总览")],
  ["/product/monitoring/", local("Monitoring", "可见度监测")],
  ["/product/win-citations/", local("Win Citations", "赢得引用")],
  ["/product/fix-a-bad-mention/", local("Fix a Bad Mention", "纠正错误提及")],
  [local("/sample-report/", "/zh/sample-report/"), local("Sample Report", "样板报告")],
];
const resources = [
  ["/compare/", local("Compare vs. Rivals", "竞品对比")],
  ["/guides/", local("GEO Guides", "GEO 指南")],
  ["/free-snapshot/", local("Free Snapshot", "免费快照测试")],
  ["/methodology/", local("Methodology", "测量方法")],
  ["/faq/", local("FAQ", "常见问题")],
];
const wordmark = `<a class="cm-wordmark" href="${home}" aria-label="${local("CitMark home", "CitMark 首页")}">CitMark<span>.</span></a>`;
const themeToggle = `<button class="cm-theme-button" type="button" data-cm-theme-toggle aria-label="${local("Dark mode", "深色模式")}" aria-pressed="false" hidden>
  <svg class="cm-moon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 15.1A8.6 8.6 0 0 1 8.9 4 8.7 8.7 0 1 0 20 15.1Z"/></svg>
  <svg class="cm-sun" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
</button>`;
const controls = `${themeToggle}<a class="cm-sign-in" href="/?auth=login">${local("Sign in", "登录")}</a>
  <a class="cm-header-cta" href="/free-snapshot/">${local("Free snapshot", "免费快照测试")}</a>`;

function link(url, label) {
  const current = url === window.location.pathname ? ' aria-current="page"' : "";
  return `<a href="${url}"${current}>${label}</a>`;
}

function dropdown(title, links) {
  return `<details class="cm-dropdown"><summary>${title}<span aria-hidden="true">▾</span></summary>
    <div class="cm-dropdown-panel">${links.map(([url, label]) => link(url, label)).join("")}</div></details>`;
}

function navigation() {
  return dropdown(local("Product", "产品"), product) + link("/pricing/", local("Pricing", "定价")) +
    link(leaderboard, local("Leaderboard", "品牌榜单")) + dropdown(local("Resources", "资源"), resources);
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
  menuButton.addEventListener("click", () => {
    drawer.showModal();
    menuButton.setAttribute("aria-expanded", "true");
    springIn(drawer, {distance: 8});
  });
  header.querySelector(".cm-menu-close").addEventListener("click", () => drawer.close());
  drawer.addEventListener("close", () => {
    menuButton.setAttribute("aria-expanded", "false");
    if (menuButton.offsetWidth) menuButton.focus();
  });
  const desktop = window.matchMedia("(width > 54rem)");
  desktop.addEventListener?.("change", () => {
    if (desktop.matches && drawer.open) drawer.close();
  });

  const dropdowns = [...header.querySelectorAll(".cm-dropdown")];
  for (const dropdown of dropdowns) {
    const summary = dropdown.querySelector("summary");
    dropdown.addEventListener("toggle", () => {
      if (!dropdown.open) return;
      for (const other of dropdowns) if (other !== dropdown) other.open = false;
      springIn(dropdown.querySelector(".cm-dropdown-panel"), {distance: 5});
    });
    dropdown.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !dropdown.open) return;
      event.preventDefault();
      dropdown.open = false;
      summary.focus();
    });
  }
  document.addEventListener("click", (event) => {
    for (const dropdown of dropdowns) {
      if (!dropdown.contains(event.target)) dropdown.open = false;
    }
  });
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
  mountFooter(document.querySelector("footer"));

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
