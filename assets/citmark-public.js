import {animateDisclosure, revealOnScroll, springIn} from "./citmark-interactions.js";

const view = document.documentElement.dataset.cmPage;
const home = "/preview/homepage/";
const leaderboard = "/ai-visibility-leaderboard/cross-border-consumer-brands/";
const product = [
  ["/product/", "Overview"],
  ["/product/monitoring/", "Monitoring"],
  ["/product/win-citations/", "Win Citations"],
  ["/product/fix-a-bad-mention/", "Fix a Bad Mention"],
  ["/sample-report/", "Sample Report"],
];
const resources = [
  ["/compare/", "Compare vs. Rivals"],
  ["/guides/", "GEO Guides"],
  ["/free-snapshot/", "Free Snapshot"],
  ["/methodology/", "Methodology"],
  ["/faq/", "FAQ"],
];
const wordmark = `<a class="cm-wordmark" href="${home}" aria-label="CitMark home">CitMark<span>.</span></a>`;
const themeToggle = `<button class="cm-theme-button" type="button" data-cm-theme-toggle aria-label="Dark mode" aria-pressed="false" hidden>
  <svg class="cm-moon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 15.1A8.6 8.6 0 0 1 8.9 4 8.7 8.7 0 1 0 20 15.1Z"/></svg>
  <svg class="cm-sun" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
</button>`;
const controls = `${themeToggle}<a class="cm-sign-in" href="/?auth=login">Sign in</a>
  <a class="cm-header-cta" href="/free-snapshot/">Free snapshot</a>`;

function link(url, label) {
  const current = url === window.location.pathname ? ' aria-current="page"' : "";
  return `<a href="${url}"${current}>${label}</a>`;
}

function dropdown(title, links) {
  return `<details class="cm-dropdown"><summary>${title}<span aria-hidden="true">▾</span></summary>
    <div class="cm-dropdown-panel">${links.map(([url, label]) => link(url, label)).join("")}</div></details>`;
}

function navigation() {
  return dropdown("Product", product) + link("/pricing/", "Pricing") +
    link(leaderboard, "Leaderboard") + dropdown("Resources", resources);
}

function mountHeader(main) {
  const header = document.createElement("header");
  header.className = "cm-public-header";
  header.innerHTML = `<div class="cm-shell cm-header-inner">
    ${wordmark}
    <nav class="cm-primary-nav" aria-label="Primary">${navigation()}</nav>
    <div class="cm-header-controls">${controls}</div>
    <button class="cm-menu-button" type="button" aria-controls="cm-mobile-menu" aria-expanded="false">Menu</button>
  </div>
  <dialog class="cm-mobile-menu" id="cm-mobile-menu" aria-label="Site menu">
    <div class="cm-drawer-head">${wordmark}<button class="cm-menu-close" type="button" aria-label="Close menu" autofocus>×</button></div>
    <nav class="cm-drawer-nav" aria-label="Primary">${navigation()}</nav>
    <div class="cm-drawer-controls">${controls}</div>
  </dialog>`;
  const skip = document.createElement("a");
  skip.className = "cm-skip";
  skip.href = "#" + main.id;
  skip.textContent = "Skip to content";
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
    <nav aria-label="Legal and support">
      <a href="/terms/">Terms</a>
      <a href="/privacy/">Privacy</a>
      <a href="/terms/#:~:text=4.%20Refunds">Refund Policy</a>
      <a href="mailto:support@citmark.com">support@citmark.com</a>
    </nav>
  </div>`;
  if (legacyFooter) legacyFooter.replaceWith(footer);
  else document.body.append(footer);
}

function composeSample(main) {
  const original = main.querySelector(".hero");
  const heading = original?.querySelector("h1");
  const brand = original?.querySelector(".meta dd")?.textContent;
  if (!heading || !brand || !heading.textContent.endsWith(brand)) return;

  const hero = document.createElement("section");
  hero.className = "cm-hero cm-shell";
  hero.setAttribute("aria-labelledby", "sample-title");
  hero.innerHTML = '<p class="cm-eyebrow">Sample report</p>';
  const verdict = original.querySelector(".verdict");
  const subline = original.querySelector(".sub");
  heading.id = "sample-title";
  const label = document.createElement("em");
  label.textContent = brand;
  heading.replaceChildren(heading.textContent.slice(0, -brand.length), label);
  subline.className = "cm-hero-deck";
  hero.append(heading, subline);

  const stats = main.querySelector(".stats");
  const evidence = document.createElement("div");
  evidence.className = "cm-report-evidence cm-card";
  original.querySelector(".row1 .eyebrow").textContent = "Report overview";
  evidence.append(...original.childNodes);
  verdict.classList.add("cm-report-verdict");

  const workspace = document.createElement("section");
  workspace.className = "cm-report-workspace cm-card";
  workspace.setAttribute("aria-labelledby", "sample-workbench");
  workspace.innerHTML = '<h2 id="sample-workbench">Report workbench</h2>';
  const toolbar = document.querySelector("#report-root > .top");
  if (toolbar) {
    toolbar.classList.add("cm-report-toolbar");
    toolbar.querySelector(".logo").hidden = true;
    workspace.append(toolbar);
  }
  workspace.append(stats, evidence);
  original.replaceWith(workspace);
  main.prepend(hero);

  main.querySelectorAll(".card, .cband").forEach((card) => card.classList.add("cm-card"));
  main.querySelectorAll(".qt, .doms").forEach((table) => table.classList.add("cm-table-frame"));

  const contact = document.querySelector("#report-root > footer .foot-opt");
  if (contact) {
    contact.className = "cm-report-next";
    main.append(contact);
  }
}

const main = document.querySelector("main");
if (main) {
  if (!main.id) main.id = "sample-main";
  main.setAttribute("tabindex", "-1");
  mountHeader(main);
  if (view === "sample") composeSample(main);
  mountFooter(document.querySelector("footer"));

  document.querySelectorAll(".cm-disclosure").forEach(animateDisclosure);

  const scrolledSections = {
    pricing: "#pricing-main > section:not(.cm-hero)",
    diagnosis: "#top > section:not(.cm-hero)",
    sample: "#report-root .sections > *",
  };
  if (view in scrolledSections) {
    document.querySelectorAll(".cm-hero").forEach((hero) => springIn(hero, {distance: 8}));
    revealOnScroll(document.querySelectorAll(scrolledSections[view]));
  }
}
