import {animateDisclosure, motionTime, slidingPill, springIn} from "./citmark-interactions.js";

for (const component of document.querySelectorAll(".cm-pricing")) {
  const periods = {
    monthly: {price: "$99", unit: "/mo", tier: "growth", runs: "18,000 runs/mo", alternative: "Quarterly: $249 / 90 days ($83/mo · Save $48)", otherTier: "growth-90"},
    quarterly: {price: "$249", unit: "/90 days", tier: "growth-90", runs: "25,980 runs / 90 days", alternative: "$83/mo · Save $48 · Monthly ($99/mo)", otherTier: "growth"},
  };
  const billing = component.querySelector(".billing-toggle");
  const billingOptions = billing.querySelector(".billing-options");
  const positionBillingPill = slidingPill(billingOptions, billingOptions.querySelectorAll("label"));
  const growthPrice = component.querySelector("#growth-price");
  const growthDigits = growthPrice.querySelector(".price-digits > span");
  const growthCta = component.querySelector("#growth-cta");
  const growthAlternative = component.querySelector(".plan-alternative a");

  function setBilling(input, animate) {
    const period = periods[input.value];
    growthDigits.textContent = period.price;
    const growthRuns = component.querySelector("[data-growth-runs]");
    if (growthRuns) growthRuns.textContent = period.runs;
    growthPrice.lastElementChild.textContent = period.unit;
    growthCta.href = "/signup/?tier=" + period.tier;
    growthAlternative.href = "/signup/?tier=" + period.otherTier;
    growthAlternative.textContent = period.alternative;
    positionBillingPill(input.closest("label"), animate);
    if (animate) springIn(growthDigits, {distance: 5, duration: motionTime("price")});
  }

  billing.addEventListener("change", (event) => setBilling(event.target, true));
  billing.hidden = false;
  setBilling(billing.querySelector(":checked"), false);

  component.querySelectorAll("[data-disclosure]").forEach(animateDisclosure);
}
