const referralCount = document.querySelector("#referral-count");
const countLabel = document.querySelector("#referral-count-label");
const planLabel = document.querySelector("#referral-plan-label");
const monthlyTotal = document.querySelector("#commission-monthly");
const yearlyTotal = document.querySelector("#commission-yearly");
const planButtons = Array.from(document.querySelectorAll(".partner-plan-btn"));

const plans = {
  growth: { cents: 1980, label: "Brands referred / month (Growth $99)" }, // $99 × 20%
  team: { cents: 5980, label: "Brands referred / month (Team $299)" }, // $299 × 20%
};
let activePlan = "growth";
const commissionMonths = 12;
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

function formatCommission(cents) {
  const amount = usd.format(cents / 100);
  return cents % 100 === 0 ? amount.replace(/\.00$/, "") : amount;
}

function updateCommission() {
  const plan = plans[activePlan] || plans.growth;
  const count = referralCount.valueAsNumber;
  const monthlyCents = count * plan.cents;
  const brands = `${count} ${count === 1 ? "brand" : "brands"}`;
  const progress = (count - Number(referralCount.min)) / (Number(referralCount.max) - Number(referralCount.min));

  referralCount.style.setProperty("--partner-progress", `${progress * 100}%`);
  referralCount.setAttribute("aria-valuetext", brands);
  if (planLabel) planLabel.textContent = plan.label;
  countLabel.textContent = brands;
  monthlyTotal.textContent = formatCommission(monthlyCents);
  yearlyTotal.textContent = formatCommission(monthlyCents * commissionMonths);
}

for (const button of planButtons) {
  button.addEventListener("click", () => {
    const nextPlan = button.dataset.plan;
    if (!nextPlan || !(nextPlan in plans) || nextPlan === activePlan) return;
    activePlan = nextPlan;
    for (const btn of planButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.plan === activePlan));
    }
    updateCommission();
  });
}

referralCount.addEventListener("input", updateCommission);
referralCount.disabled = false;
updateCommission();

window.addEventListener("pageshow", updateCommission);
