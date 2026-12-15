import {growBars, motionTime, revealOnScroll, slidingPill, springIn} from "/assets/citmark-interactions.js";

const tabList = document.querySelector(".bench-rail");
const tabs = [...tabList.querySelectorAll('[role="tab"]')];
const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
const stackedRail = window.matchMedia("(max-width: 47rem)");
const positionTabPill = slidingPill(tabList, tabs);
const ranking = document.querySelector(".ranking");
const bars = ranking.querySelectorAll(".rank-track i");
let rankingRevealed = false;

function revealRanking() {
  rankingRevealed = true;
  delete ranking.dataset.barsPending;
  growBars(bars);
}

if ("IntersectionObserver" in window) {
  ranking.dataset.barsPending = "";
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    revealRanking();
  }, {threshold: 0.12});
  observer.observe(ranking);
} else {
  revealRanking();
}

function syncTabDirection() {
  tabList.setAttribute("aria-orientation", stackedRail.matches ? "horizontal" : "vertical");
}

function selectTab(index, animate = true) {
  for (const [position, tab] of tabs.entries()) {
    const selected = position === index;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panels[position].hidden = !selected;
  }
  positionTabPill(tabs[index], animate);
  if (animate) {
    springIn(panels[index], {distance: 8});
    if (panels[index].contains(ranking) && rankingRevealed) revealRanking();
  }
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", () => {
    if (tab.getAttribute("aria-selected") !== "true") selectTab(index);
  });

  tab.addEventListener("keydown", (event) => {
    const previous = stackedRail.matches ? "ArrowLeft" : "ArrowUp";
    const next = stackedRail.matches ? "ArrowRight" : "ArrowDown";
    const destinations = {
      [previous]: (index + tabs.length - 1) % tabs.length,
      [next]: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const destination = destinations[event.key];
    if (!Number.isInteger(destination)) return;
    event.preventDefault();
    selectTab(destination);
    tabs[destination].focus();
  });
}

tabList.hidden = false;
selectTab(0, false);
syncTabDirection();
stackedRail.addEventListener?.("change", syncTabDirection);

document.querySelectorAll("[data-intro]").forEach((element, index) => {
  springIn(element, {delay: index * motionTime("stagger")});
});
revealOnScroll(document.querySelectorAll("[data-reveal]"));

/* Motion layer driver — arms reveal states only when motion is welcome;
   reduced-motion or no IntersectionObserver leaves the page fully static. */
(function () {
  if (!window.matchMedia || !window.IntersectionObserver) return;
  if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  document.documentElement.classList.add('mv');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('mv-in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  ['#workflow', '.proof-why', '#diagnosis-preview [data-reveal]'].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (el) { io.observe(el); });
  });
})();
