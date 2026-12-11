import {revealOnScroll, springIn} from "./citmark-interactions.js";

const view = document.documentElement.dataset.cmPage;
const home = "/preview/homepage/";
const routes = [
  [home + "#study", "Field study"],
  [home + "#workflow", "How it works"],
  ["/sample-report/", "Sample report"],
  [view === "home" ? "#pricing" : "/pricing/", "Pricing"],
];
const explore = [
  ["/product/", "Product overview"],
  ["/product/monitoring/", "AI visibility monitoring"],
  ["/diagnosis/", "Deep diagnosis"],
  ["/product/win-citations/", "Win citations"],
  ["/product/fix-a-bad-mention/", "Fix a bad mention"],
  ["/product/ai-readiness/", "AI readiness"],
  ["/tools/", "Free tools"],
  ["/compare/", "Compare"],
  ["/about/", "About"],
  ["/faq/", "FAQ"],
  ["/signup/", "Get started"],
];
const wordmark = `<a class="cm-wordmark" href="${home}" aria-label="CitMark home">CitMark<span>.</span></a>`;
const themeToggle = `<button class="cm-theme-button" type="button" data-cm-theme-toggle aria-label="Dark mode" aria-pressed="false" hidden>
  <svg class="cm-moon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 15.1A8.6 8.6 0 0 1 8.9 4 8.7 8.7 0 1 0 20 15.1Z"/></svg>
  <svg class="cm-sun" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
</button>`;

function renderLinks(links) {
  return links.map(([url, label]) => {
    const current = url === window.location.pathname ? ' aria-current="page"' : "";
    return `<a href="${url}"${current}>${label}</a>`;
  }).join("");
}

function mountHeader(main) {
  const header = document.createElement("header");
  header.className = "cm-public-header";
  header.innerHTML = `<div class="cm-shell cm-header-inner">
  ${wordmark}
  <nav class="cm-primary-nav" aria-label="Primary">${renderLinks(routes)}</nav>
  <div class="cm-header-controls">
    ${themeToggle}
    <a class="cm-sign-in" href="/?auth=login">Sign in</a>
    <a class="cm-header-cta" href="/diagnosis/">Start a snapshot</a>
    <details class="cm-explore">
      <summary aria-label="Explore CitMark"><span aria-hidden="true">☰</span></summary>
      <nav aria-label="Explore" class="cm-explore-panel">
        <div class="cm-mobile-nav">${renderLinks(routes)}</div>
        ${renderLinks(explore)}
      </nav>
    </details>
  </div>
</div>`;
  const skip = document.createElement("a");
  skip.className = "cm-skip";
  skip.href = "#" + main.id;
  skip.textContent = "Skip to content";
  document.body.prepend(skip, header);

  const exploreMenu = header.querySelector(".cm-explore");
  const explorePanel = exploreMenu.querySelector("nav");
  exploreMenu.addEventListener("toggle", () => {
    if (exploreMenu.open) springIn(explorePanel, {distance: 5});
  });
  exploreMenu.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && exploreMenu.open) {
      exploreMenu.open = false;
      exploreMenu.querySelector("summary").focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!exploreMenu.contains(event.target)) exploreMenu.open = false;
  });
  explorePanel.addEventListener("click", (event) => {
    if (event.target.closest("a")) exploreMenu.open = false;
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

  if (view !== "home" && legacyFooter) {
    // Keep the page's expanded directory or report-specific links in the shared footer.
    const directory = document.createElement("div");
    directory.className = legacyFooter.className;
    directory.setAttribute("role", "group");
    directory.setAttribute("aria-label", view === "sample" ? "About this sample report" : "Site directory");
    directory.append(...legacyFooter.childNodes);
    footer.prepend(directory);
  }
  if (legacyFooter) legacyFooter.replaceWith(footer);
  else document.body.append(footer);
}

const main = document.querySelector("main");
if (main) {
  if (!main.id) main.id = "sample-main";
  main.setAttribute("tabindex", "-1");
  mountHeader(main);
  mountFooter(document.querySelector("footer"));
  document.querySelectorAll("[data-cm-legacy-header]").forEach((element) => {
    element.hidden = true;
  });
  if (view === "sample") {
    const toolbar = document.querySelector("#report-root > .top");
    if (toolbar) {
      toolbar.classList.add("cm-report-toolbar");
      toolbar.querySelector(".logo").hidden = true;
    }
    const heading = main.querySelector(".hero h1");
    const brand = main.querySelector(".hero .meta dd")?.textContent;
    if (brand && heading?.textContent.endsWith(brand)) {
      const label = document.createElement("span");
      label.className = "cm-editorial";
      label.textContent = brand;
      heading.replaceChildren(heading.textContent.slice(0, -brand.length), label);
    }
  }

  const scrolledSections = {
    pricing: "#pricing-main [data-rv]",
    diagnosis: "#top > section:not(.a-hero)",
    sample: "#report-root .sections > *",
  };
  if (view in scrolledSections) {
    revealOnScroll(document.querySelectorAll(scrolledSections[view]));
  }
}
