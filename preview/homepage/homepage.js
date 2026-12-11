import {animateDisclosure, growBars, motionTime, revealOnScroll, slidingPill, springIn} from "/assets/citmark-interactions.js";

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

const periods = {
  monthly: {price: "$99", unit: "/mo", tier: "growth", alternative: "$249/qtr also available", otherTier: "growth-90"},
  quarterly: {price: "$249", unit: "/qtr", tier: "growth-90", alternative: "$99/mo also available", otherTier: "growth"},
};
const billing = document.querySelector(".billing-toggle");
const billingOptions = billing.querySelector(".billing-options");
const positionBillingPill = slidingPill(billingOptions, billingOptions.querySelectorAll("label"));
const growthPrice = document.getElementById("growth-price");
const growthDigits = growthPrice.querySelector(".price-digits > span");
const growthCta = document.getElementById("growth-cta");
const growthAlternative = document.querySelector(".plan-alternative a");

function setBilling(input, animate) {
  const period = periods[input.value];
  growthDigits.textContent = period.price;
  growthPrice.lastElementChild.textContent = period.unit;
  growthCta.href = "/signup/?tier=" + period.tier;
  growthAlternative.href = "/signup/?tier=" + period.otherTier;
  growthAlternative.textContent = period.alternative;
  positionBillingPill(input.closest("label"), animate);
  if (animate) springIn(growthDigits, {distance: 12, duration: motionTime("price")});
}

billing.addEventListener("change", (event) => setBilling(event.target, true));
billing.hidden = false;
setBilling(billing.querySelector(":checked"), false);

document.querySelectorAll("[data-disclosure]").forEach(animateDisclosure);
document.querySelectorAll("[data-intro]").forEach((element, index) => {
  springIn(element, {delay: index * motionTime("stagger")});
});
revealOnScroll(document.querySelectorAll("[data-reveal]"));
