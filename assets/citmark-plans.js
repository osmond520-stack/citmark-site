import {animateDisclosure, motionTime, slidingPill, springIn} from "./citmark-interactions.js";

for (const component of document.querySelectorAll(".cm-pricing")) {
  const periods = {
    monthly: {price: "$99", unit: "/mo", tier: "growth", alternative: "$249/qtr also available", otherTier: "growth-90"},
    quarterly: {price: "$249", unit: "/qtr", tier: "growth-90", alternative: "$99/mo also available", otherTier: "growth"},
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

  component.querySelectorAll("[data-disclosure]").forEach(animateDisclosure);
}
