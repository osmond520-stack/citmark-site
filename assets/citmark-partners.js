const referralCount = document.querySelector("#referral-count");
const countLabel = document.querySelector("#referral-count-label");
const monthlyTotal = document.querySelector("#commission-monthly");
const yearlyTotal = document.querySelector("#commission-yearly");

const commissionPerBrandCents = 1980; // $99 Growth monthly plan × 20%.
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
  const count = referralCount.valueAsNumber;
  const monthlyCents = count * commissionPerBrandCents;
  const brands = `${count} ${count === 1 ? "brand" : "brands"}`;
  const progress = (count - Number(referralCount.min)) / (Number(referralCount.max) - Number(referralCount.min));

  referralCount.style.setProperty("--partner-progress", `${progress * 100}%`);
  referralCount.setAttribute("aria-valuetext", brands);
  countLabel.textContent = brands;
  monthlyTotal.textContent = formatCommission(monthlyCents);
  yearlyTotal.textContent = formatCommission(monthlyCents * commissionMonths);
}

referralCount.addEventListener("input", updateCommission);
referralCount.disabled = false;
updateCommission();

window.addEventListener("pageshow", updateCommission);
