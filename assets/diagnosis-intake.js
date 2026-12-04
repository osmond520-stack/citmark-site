(() => {
  "use strict";

  const params = new URLSearchParams(location.search);
  const preview = params.get("preview") === "intake";
  const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const orderUuid = params.get("order_uuid");
  const requestedOrder = uuidPattern.test(orderUuid || "") ? orderUuid : null;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Integration point: replace the live adapter once the order API is agreed.
  // load(uuid|null) resolves an authorized paid diagnosis (or null); null lets
  // the server resolve the recent checkout for the signed-in customer.
  // save({order_uuid, product_category, competitors, buyer_questions, delivery})
  // resolves {ok: true} only after persistence. Server must verify ownership,
  // payment, and validation; a callback query parameter is not proof of payment.
  const liveApi = { load: async () => null, save: async () => ({ ok: false }) };
  const previewApi = {
    load: async (uuid) => ({
      order_uuid: uuid || "65c23b67-dd36-48f1-8c37-a4714bd8294b",
      brand_domain: "example.com",
      intake_submitted: false
    }),
    async save() {
      await wait(650);
      return { ok: params.get("mock") !== "fail" };
    }
  };
  const api = preview ? previewApi : liveApi;

  const byId = (id) => document.getElementById(`intake-${id}`);
  const form = byId("form");
  const unavailable = byId("unavailable");
  const done = byId("done");
  const status = byId("status");
  const error = byId("error");
  const submit = form.querySelector('button[type="submit"]');
  const readyLabel = submit.textContent;
  let busy = false;
  let order = null;

  function showDone() {
    form.reset();
    form.hidden = true;
    status.textContent = "";
    if (preview) byId("done-copy").textContent = "The preview submission succeeded. No details were sent or saved.";
    done.hidden = false;
    done.querySelector("h2").focus();
  }

  function showUnavailable(title, message) {
    unavailable.querySelector("h2").textContent = title;
    unavailable.querySelector("p").textContent = message;
  }

  async function load() {
    try {
      order = await api.load(requestedOrder);
      if (!order || !uuidPattern.test(order.order_uuid || "")) {
        showUnavailable("Order details aren’t available yet", "We can’t confirm a paid diagnosis from this link. If you just checked out, wait for your confirmation email.");
        return;
      }
      unavailable.hidden = true;
      byId("next").textContent = "Your diagnosis can start without this.";
      byId("next-copy").textContent = "If you skip the form, we’ll infer the product, competitors, and questions from your website domain and get started. We’ll use your checkout email for delivery.";
      if (order.brand_domain) {
        byId("domain").textContent = order.brand_domain;
        byId("domain").hidden = false;
      }
      if (order.intake_submitted) showDone();
      else form.hidden = false;
    } catch {
      showUnavailable("Couldn’t check your order", "Reload the page to try again.");
    }
  }

  const fields = form.elements;
  const items = (value) => value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  function checkList(field, entries, limit) {
    if (entries.length < 1 || entries.length > 3) {
      field.setCustomValidity("Enter 1 to 3 items, one per line.");
    } else if (entries.some((entry) => entry.length > limit)) {
      field.setCustomValidity(`Keep each entry to ${limit} characters or fewer.`);
    }
  }

  form.addEventListener("input", (event) => {
    event.target.setCustomValidity?.("");
    error.textContent = "";
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!order || busy || form.hidden) return;
    const category = fields.product_category.value.trim();
    const competitors = items(fields.competitors.value);
    const questions = items(fields.buyer_questions.value);
    if (!category) fields.product_category.setCustomValidity("Enter a product or category.");
    checkList(fields.competitors, competitors, 160);
    checkList(fields.buyer_questions, questions, 300);
    if (!form.reportValidity()) return;

    busy = true;
    submit.disabled = true;
    submit.textContent = "Saving…";
    error.textContent = "";
    status.textContent = "Saving diagnosis details…";
    try {
      const result = await api.save({
        order_uuid: order.order_uuid,
        product_category: category,
        competitors,
        buyer_questions: questions,
        delivery: { email: fields.email.value.trim() || null, notes: fields.notes.value.trim() || null }
      });
      if (!result?.ok) throw new Error("Intake not saved");
      showDone();
    } catch {
      error.textContent = preview ? "Preview: saving failed. Your entries are still here." : "We couldn’t save your details. Your entries are still here; try again.";
    } finally {
      busy = false;
      submit.disabled = false;
      submit.textContent = readyLabel;
      status.textContent = "";
    }
  });

  byId("preview").hidden = !preview;
  if (preview) byId("order").textContent = "Example diagnosis order";
  load();
})();
