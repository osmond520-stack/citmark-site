(() => {
  "use strict";
  // Production only. Data and capabilities come from the current same-origin session.
  const $ = (id) => document.getElementById(id),
    all = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const root = document.documentElement,
    main = document.querySelector("main"),
    dialog = $("drawer");
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const str = (x) => (typeof x === "string" && x.trim() ? x : ""),
    list = (x) => (Array.isArray(x) ? x : []),
    has = (x) => x != null && x !== "";
  const enc = encodeURIComponent,
    num = Number.isFinite,
    count = (x) => Number.isSafeInteger(x) && x >= 0;
  const fmt = (x) => (num(x) ? x.toLocaleString("en-US") : "—"),
    pct = (x) => (num(x) ? x.toFixed(1) + "%" : "—");
  const rate = (h, n) =>
    count(h) && count(n) && n > 0 && h <= n ? (h * 100) / n : null;
  const timestamp = (x) => (str(x) ? Date.parse(x) : NaN);
  const date = (v, year = false) =>
    num(timestamp(v))
      ? new Date(v).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: year ? "numeric" : undefined,
          timeZone: "UTC",
        })
      : "Date unavailable";
  const stamp = (x) =>
    num(timestamp(x))
      ? new Date(x).toISOString().slice(0, 16).replace("T", " ") + " UTC"
      : "Time unavailable";
  const money = (v) =>
    has(v?.amount) && num(Number(v.amount))
      ? (v.currency === "USD" ? "$" : esc(v.currency) + " ") +
        Number(v.amount).toLocaleString("en-US", { maximumFractionDigits: 2 })
      : "—";
  const cleanUrl = (v, relative = false) => {
    try {
      if (!str(v)) return "";
      const u =
        relative && /^\/(?![\/\\])/.test(v)
          ? new URL(v, location.origin)
          : new URL(v);
      return !u.username &&
        !u.password &&
        ["https:", "http:"].includes(u.protocol)
        ? u.href
        : "";
    } catch {
      return "";
    }
  };
  const host = (x) => {
    try {
      return new URL(cleanUrl(x)).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return "";
    }
  };
  const domain = (x) =>
    str(x) && !/[\/?#@\s]/.test(x) ? host("https://" + x) : "";
  const within = (h, d) => !!d && (h === d || h.endsWith("." + d));
  const link = (url, label, cls = "") =>
    cleanUrl(url, true)
      ? `<a class="${cls}" rel="noopener noreferrer" target="_blank" href="${esc(cleanUrl(url, true))}">${esc(label)}</a>`
      : "";
  const textValue = (id) => $(id)?.value.trim() || "";
  const button = (label, act, val = "", cls = "btn-outline", attrs = "") =>
    `<button type="button" class="${cls}" data-act="${act}" data-val="${esc(val)}" ${attrs}>${esc(label)}</button>`;
  const goBtn = (name, label, cls = "btn-outline") =>
    `<button type="button" data-go="${name}" class="${cls}">${esc(label)}</button>`;
  const tag = (label, kind = "muted") =>
    `<span class="tag tag-${kind}">${esc(label)}</span>`;
  const title = (x, aside = "", id = "") =>
    `<div class="sec-row"><h2 ${id ? 'id="' + id + '"' : ""}>${esc(x)}</h2>${aside}</div>`;
  const head = (k, a, b, p = "", actions = "", help = true) =>
    `<div class="sub-head"><div><div class="kicker">${esc(k)}</div><h1>${esc(a)} <em>${esc(b)}</em></h1>${p ? `<p>${esc(p)}</p>` : ""}</div><div class="sub-head-right">${actions}${help && pageGuide() ? pageHelpButton() : ""}</div></div>`;
  const field = (id, label, value = "", type = "text", attrs = "") =>
    `<label>${esc(label)}<input type="${type}" id="${id}" value="${esc(value)}" ${attrs}></label>`;
  const row = (main, sub = "", actions = "") =>
    `<div class="row"><div><strong>${esc(main)}</strong>${sub ? `<p>${esc(sub)}</p>` : ""}</div><div class="actions">${actions}</div></div>`;
  const note = (x) => `<p class="muted">${esc(x)}</p>`;
  const retry = (x) =>
    `<div class="row" role="alert"><div>${esc(x)}</div>${button("Retry", "reload")}</div>`;
  const emit = (name, detail, target = window) =>
    target.dispatchEvent(new CustomEvent(name, { detail }));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const show = (html) => {
    $("view").innerHTML = html;
    $("view").dataset.ready = "true";
    $("view").removeAttribute("aria-busy");
    positionDock();
  };
  let view,
    identity,
    brand,
    brands = [],
    plan,
    role,
    credits,
    ledger,
    epoch = 0,
    stopped = false,
    lastFocus,
    range = 30,
    filter = "all",
    selected,
    cases,
    facts,
    tools,
    colData,
    brandError = false,
    pointerError = false;
  let past = [],
    runs = [],
    current,
    report,
    order,
    voucher,
    draftList,
    observationItems = [],
    inboxCount,
    diff,
    changes,
    ovActions = null,
    ovActionsFor = "",
    timelineError = "",
    dataError = "",
    limitWeeks,
    comparisonError = "",
    extra,
    evidence,
    preview = "",
    archive = "",
    pendingRun = false,
    backfillPending = false,
    guideTimer;
  const draftsEdited = new Map(),
    details = new Map(),
    activeWrites = new Set();
  const standardCounts = new Map();
  window.dashboardCounts = standardCounts;
  const permissions = Object.freeze({
    diagnosis: {
      name: "Diagnosis",
      price: "$29 once",
      runs: null,
      track: false,
      studio: false,
      team: false,
    },
    monitoring: {
      name: "Monitoring",
      price: "$49/mo",
      runs: 9000,
      track: true,
      studio: false,
      team: false,
    },
    growth: {
      name: "Growth",
      price: "$99/mo",
      runs: 18000,
      track: true,
      studio: true,
      team: false,
    },
    pro: {
      name: "Pro",
      price: "$129/mo",
      runs: 25980,
      track: true,
      studio: true,
      team: false,
    },
    team: {
      name: "Team",
      price: "$299/mo",
      runs: 45000,
      track: true,
      studio: true,
      team: true,
    },
    none: {
      name: "No active plan",
      price: "",
      runs: null,
      track: false,
      studio: false,
      team: false,
    },
  });
  function tierOf(me) {
    const key = String(me?.tier ?? "")
      .trim()
      .toLowerCase();
    if (
      key === "diagnosis" &&
      !["refunded", "canceled", "cancelled", "expired"].includes(
        me?.subscription_status,
      )
    )
      return "diagnosis";
    if (!["active", "trialing", "past_due"].includes(me?.subscription_status)) return "none";
    switch (key) {
      case "starter":
      case "monitoring":
        return "monitoring";
      case "growth":
      case "growth-90":
        return "growth";
      case "pro":
        return "pro";
      case "team":
      case "teams":
        return "team";
      default:
        return "none";
    }
  }
  const diag = () => plan === permissions.diagnosis;
  const editable = () =>
    ["owner", "member", "admin"].includes(role) || (!role && !plan?.team);
  const owner = () => role === "owner";
  const teamPath = () => "/teams/" + enc(identity.team_id);
  const brandPath = () => "/brands/" + enc(brand.id);
  const historyPath = "/snapshots/history";
  const safeId = (x) =>
    has(x) && ![".", ".."].includes(String(x)) && !/[\/\\\x00-\x1f]/.test(x);
  const brandMatches = (d) =>
    d &&
    (!has(d.brand_id) || String(d.brand_id) === String(brand.id)) &&
    (!has(d.brand_name) || d.brand_name === brand.name);
  const draftMatches = (d) =>
    brandMatches(d) &&
    (!plan.team || has(d.brand_id) || has(d.brand_name) || brands.length === 1);
  function stop(message, login = false) {
    stopped = true;
    pop.hidePopover();pop.replaceChildren();
    epoch++;
    clearTimeout(guideTimer);
    if (dialog.open) close();
    $("drawerBody").replaceChildren();
    $("banner").replaceChildren();
    $("guide").replaceChildren();
    $("feedback").replaceChildren();
    document.querySelector(".topbar").hidden = true;
    document.querySelector(".dock-wrap").hidden = true;
    details.clear();
    standardCounts.clear();
    draftsEdited.clear();
    current = identity = brand = plan = draftList = report = liveBilling = undefined;
    observationItems = [];
    brands = [];
    show(
      head("CitMark · Dashboard", message, "", "", "", false) +
        (login
          ? '<a class="btn-primary" href="/?auth=login">Sign in</a>'
          : button("Try again", "reload")),
    );
  }
  function failure(message) {
    return new Error(message);
  }
  function assert(ok, msg = "The response was incomplete. Please retry.") {
    if (!ok) throw failure(msg);
  }
  // Deny unrecognized request families. Requests triggered through DOM events use the same checks.
  function permitted(path, method) {
    const p = path.split("?")[0],
      read = method === "GET";
    if (p === "/auth/me") return read;
    // /brands fires alongside /auth/me at boot; the session cookie stays
    // the authority (an unauthenticated read still 401s inside api()).
    if (p === "/brands" && read) return true;
    if (p === "/auth/login-history") return read && !!identity;
    if (!identity || stopped) return false;
    if (
      [
        "/auth/logout",
        "/auth/forgot-password",
        "/billing/view",
        "/billing/invoices",
      ].includes(p)
    )
      return true;
    if (p === "/brands/category-keys") return read;
    if (p === "/brands" || p === "/brands/suggest-name")
      return editable() && canCreate();
    if (method === "POST" && /^\/diagnosis\/orders\/[^/]+\/profile$/.test(p)) return editable();
    // Both belong to the buyer, who can have a delivered report before any brand.
    if (p === "/diagnosis/orders" || p === "/diagnosis/report") return read;
    if (p.startsWith("/diagnosis/")) return read && !!brand;
    if (p === "/auth/post-purchase-guide/seen") return plan.track;
    if (p === "/notifications" && read) return true;
    if (p.startsWith("/notifications")) return plan.track;
    if (p === "/billing/checkout") return method === "POST" && canStartSubscription();
    if (["/billing/agency", "/billing/pitches/overage-orders"].includes(p))
      return read && plan.team && ["owner", "admin"].includes(role);
    if (p === "/billing/brand-slots") return method === "POST" && plan.team && ["owner", "admin"].includes(role);
    if (p === "/billing/daily-watch") return read || editable();
    if (p === "/billing/points" || p === "/billing/checkout/pack")
      return plan.track && (read || editable());
    if (!read && !editable()) return false;
    if (p.startsWith("/teams/")) {
      if (!safeId(identity.team_id)) return false;
      if (p.startsWith(teamPath()+"/members/"))
        return plan.team && owner() && ["PATCH","DELETE"].includes(method) && safeId(p.split("/").pop());
      if (p === teamPath() + "/settings")
        return plan.studio && (read || owner());
      if (p === teamPath() + "/api-keys")
        return plan.team && (read || editable());
      if (p.startsWith(teamPath() + "/api-keys/"))
        return plan.team && editable() && method === "DELETE" && safeId(p.split("/").pop());
      if (p === teamPath() + "/mcp-tokens")
        return mcpEligible() && (read || editable());
      if (p.startsWith(teamPath() + "/mcp-tokens/"))
        return mcpEligible() && editable() && method === "DELETE" && safeId(p.split("/").pop());
      return (
        plan.team &&
        (p === teamPath() + "/members" ||
          (p === teamPath() + "/invites" && (owner() || role === "admin")))
      );
    }
    if (!brand || !safeId(brand.id)) return false;
    if (p === brandPath()) return method === "DELETE" ? canDeleteBrand() : editable();
    if (p === brandPath() + "/report-seat")
      return canManageClientSeat() && ["GET", "POST", "DELETE"].includes(method);
    if (p === brandPath() + "/report-seat/rotate")
      return canManageClientSeat() && method === "POST";
    if (p === brandPath() + "/competitor-domains") return editable();
    if (p === brandPath() + "/pages/import") return plan.studio && editable();
    if (["/engines", "/suggested-questions"].some(suffix => p === brandPath() + suffix))
      return read || (method === "PUT" && editable());
    if (p === "/workspaces/" + brand.id + "/snapshot-schedule")
      return read || (method === "PUT" && editable());
    if (p.startsWith(brandPath() + "/facts")) return plan.studio;
    if (p === brandPath() + "/site-health/citations") return read && plan.studio;
    if (/^\/snapshots\/[^/]+\/answers\/[^/]+\/flag$/.test(p)) return plan.track;
    if (
      p.startsWith("/snapshots") ||
      p === "/public/breakpoints" ||
      p === "/impact/score-series"
    )
      return plan.track || (read && plan === permissions.none);
    if (/^\/agent\/inbox\/[^/]+\/preview$/.test(p)) return read && !!brand;
    if (p.startsWith("/agent/drafts") && read) return !!brand;
    if (/^\/(agent|tools|toolkit|impact)\//.test(p)) return plan.studio;
    return false;
  }
  const RIVAL_CAP = 10; // Tracked-rivals cap: every count, gate and message reads this one constant.
  const errors = {
    invalid_published_url: "Enter a valid published URL.",
    invalid_published_at: "Check the actual publication date and try again.",
    draft_not_publishable: "This draft is not available to record as published. Refresh to check its status.",
    competitor_limit_exceeded: `This list is full (${RIVAL_CAP} competitor domains). Remove one to add another.`,
    brand_domain_invalid: "Check the website domain.",
    brand_domain_taken: "That domain is already in use.",
    pack_cap_exceeded: "Run pack limit reached for this period.",
    pack_not_available: "This run pack is unavailable.",
    share_link_unreturnable:
      "This share link still works, but it can't be re-issued here. Revoke it first, then copy a new link.",
    no_active_subscription: "Run packs require an active plan.",
    seats_exceeded:
      "Member limit reached. Contact support to invite more people.",
    tier_locked: "Your plan does not include this action.",
    claude_not_enabled: "Sign in to a workspace with access to Claude.",
    claude_requires_growth_or_teams: "Claude Haiku requires Growth or Team.",
    extended_engines_requires_growth_or_teams: "Add-on engines require Growth or Team.",
    standard_engines_min_one: "Select at least one standard engine.",
    invalid_standard_engine: "A selected standard engine is unavailable. Review your selection.",
    invalid_extended_engine: "A selected add-on engine is unavailable. Review your selection.",
    question_must_be_object: "A question is in an unsupported format.",
    question_text_required: "Enter text for every question before starting.",
    direction_warning: "Check this question. You can edit it or save it anyway.",
    direction_blocked: "Edit the flagged question before starting.",
    snapshot_enqueue_unavailable: "The server could not queue this snapshot. Your draft is still here.",
    snapshot_persist_failed: "The snapshot could not be saved. Check history before retrying.",
    role_insufficient: "Your workspace role does not allow this action.",
    insufficient_points: "Insufficient run balance.",
    brand_not_operating: "Snapshots are paused for this brand.",
    question_count_exceeds_tier_limit:
      "This run has more questions than your plan allows.",
    question_set_shape_invalid:
      "Two questions share a slot, or a question has an unsupported slot or intent.",
    category_not_visible:
      "That category is not open for selection. Pick another, or choose None of these.",
    bad_category_intent: "That category choice could not be applied. Try again.",
    category_intent_conflict:
      "That category change could not be applied. Reload the page and try again.",
    brand_not_found: "We couldn't find that brand in your workspace. Refresh the page and try again.",
      category_intent_no_pending: "There is no pending category request to withdraw.",
    checkout_temporarily_unavailable: "Checkout is busy right now. You haven't been charged. Try again in a few seconds.",
    no_pending_diagnosis_order: "This diagnosis can no longer be edited, so nothing was saved. Contact support if something needs to change.",
    diagnosis_order_not_linked: "This brand isn't linked to your diagnosis order, so nothing was saved. Finish your diagnosis details with the link in your confirmation email.",
    order_not_found: "We couldn't find that diagnosis order. Refresh the page and try again.",
    diagnosis_store_unavailable: "Your diagnosis details weren't saved. Try again in a moment.",
    profile_locked: "Work on this diagnosis has started, so its details can no longer be changed.",
    diagnosis_intake_unavailable: "Your diagnosis details weren't saved. Try again in a moment.",
    invalid_brand_name: "Enter a brand name of up to 120 characters.",
    invalid_brand_domain: "Enter a domain like yourbrand.com.",
    invalid_category: "Enter a category of up to 120 characters.",
    invalid_selling_points: "Use up to 10 selling points of up to 300 characters each.",
    invalid_competitors: "Check the competitor names and websites. You can add up to 10.",
  };
  // Identifiers and framework defaults are for logs, not for customers.
  const isBackendCode = (x) => !/\s/.test(x.trim()) || /[a-z0-9]_[a-z0-9]/i.test(x) ||
    /^(not found|method not allowed|internal server error|bad gateway|service unavailable|gateway timeout)$/i.test(x.trim());
  let pendingRequests=0;
  async function api(path, method = "GET", data, blob = false) {
    assert(
      !stopped && permitted(path, method),
      "Access unavailable for this account.",
    );
    const writing = method !== "GET",
      key = method + " " + path;
    assert(
      !writing || !activeWrites.has(key),
      "A request is already in progress.",
    );
    pendingRequests++;
    if (writing) activeWrites.add(key);
    const ac = new AbortController(),
      timer = setTimeout(() => ac.abort(), writing ? 75000 : 12000);
    try {
      const r = await fetch(path, {
        method,
        credentials: "same-origin",
        cache: "no-store",
        signal: ac.signal,
        redirect: "error",
        ...(data !== undefined
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            }
          : {}),
      });
      if (r.status === 401) {
        stop("Your session has ended.", true);
        throw failure("Sign in again.");
      }
      assert(!stopped);
      if (!r.ok) {
        let body = {};
        try {
          body = await r.json();
        } catch {}
        // FastAPI nests the direction contract under detail; some endpoints
        // return a top-level reason. Never include input values from validation errors.
        const detail = body?.detail;
        const code = [detail?.code, detail?.reason, body?.error, body?.code, body?.reason, detail]
          .find((v) => str(v));
        const items = [detail?.items, body?.items].find(Array.isArray);
        let cause = "";
        if (path === "/billing/brand-slots" && writing && str(detail) && !isBackendCode(detail)) {
          cause = detail.trim().slice(0, 240);
        }
        if (path === "/snapshots" && writing && r.status === 422) {
          const bad = list(detail)[0];
          if (bad && Array.isArray(bad.loc) && str(bad.msg)) {
            const field = bad.loc.slice(1).join(" · ").replaceAll("_", " ");
            cause = (field ? field + ": " : "") + bad.msg.slice(0, 180);
          } else if (code?.startsWith("Insufficient run balance")) {
            cause = errors.insufficient_points;
          } else if (code?.startsWith("unknown tier:")) {
            cause = "The server did not recognize your plan. Refresh your workspace.";
          } else {
            const message = str(detail?.message) || str(body?.message) || (str(detail) && detail !== code ? detail : str(code));
            cause = isBackendCode(message) ? "" : message.trim().slice(0, 240);
          }
        }
        const capMessage = code === "insufficient_points" && detail?.scope === "brand"
          ? "This brand has reached its monthly run limit."
          : "";
        const msg = capMessage || (Object.hasOwn(errors, code)
          ? errors[code]
          : cause || {
              403: "Access denied. Check your plan or workspace role.",
              409: path.includes("invites")
                ? "Already a member or invited."
                : "These records cannot be compared or have changed.",
              422: "Check the submitted details and try again.",
              429:
                count(body?.used) && count(body?.cap)
                  ? `Limit reached · ${body.used} of ${body.cap} used.`
                  : "Usage limit reached. Try again later.",
            }[r.status] || "Request failed. Please retry.");
        throw Object.assign(failure(msg), { status: r.status, code, items, scope: detail?.scope });
      }
      if (blob) {
        assert(
          !/text\/html|application\/json/.test(
            r.headers.get("Content-Type") || "",
          ),
        );
        return {
          blob: await r.blob(),
          name:
            r.headers
              .get("Content-Disposition")
              ?.match(/filename="?([^";]+)/i)?.[1] || "draft.md",
        };
      }
      if (path.endsWith("/invites") || (writing && /^\/agent\/drafts\/[^/]+\/publish$/.test(path))) assert(r.status === 201);
      const raw = await r.text();
      if (!raw && writing) return {};
      const value = JSON.parse(raw);
      assert(value !== null && typeof value === "object");
      return value;
    } catch (e) {
      if (
        e instanceof TypeError ||
        e instanceof SyntaxError ||
        e.name === "AbortError"
      )
        throw failure(
          writing
            ? "Could not confirm the change. Refresh before retrying."
            : "Data unavailable. Try again.",
        );
      throw e;
    } finally {
      clearTimeout(timer);
      pendingRequests--;
      activeWrites.delete(key);
    }
  }
  const post = (path, d) => api(path, "POST", d);
  const optional = (p) => p.catch(() => null);
  const settledValue = result => result.status === "fulfilled" ? result.value : null;
  function say(message) {
    if (stopped) return;
    const el = $(dialog.matches(":modal") ? "dialogFeedback" : "feedback");
    el.textContent = message;
    if (message) el.scrollIntoView({ block: "nearest" });
  }
  let toastTimer;
  function toast(message) {
    const feedback = $("feedback");
    clearTimeout(toastTimer);
    feedback.classList.add("dashboard-toast");
    feedback.textContent = message;
    toastTimer = setTimeout(() => {
      if (feedback.textContent === message) feedback.textContent = "";
      feedback.classList.remove("dashboard-toast");
    }, 6000);
  }
  function close() {
    activePublicationComparison = null;
    pendingCreatedApiKey = "";
    if (dialog.open) dialog.close();
    delete dialog.dataset.presentation;
    $("drawerBody").replaceChildren();
    $("dialogFeedback").textContent = "";
    $("snapshotBalance").hidden = true;
    dialog.setAttribute("aria-labelledby", "drawerTitle");
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }
  function open(k, title, html, source, modal = true, presentation = "") {
    hideFieldTip();
    if (dialog.open && modal && !dialog.matches(":modal")) close();
    if (!dialog.open) lastFocus = source || document.activeElement;
    if (presentation) dialog.dataset.presentation = presentation;
    else delete dialog.dataset.presentation;
    $("drawerKicker").textContent = k;
    $("drawerTitle").textContent = title;
    $("dialogFeedback").textContent = "";
    $("drawerBody").innerHTML = html;
    if (!dialog.open) {
      if (modal) dialog.showModal();
      else dialog.show();
    }
    dialog.scrollTop = 0;
    $("drawerBody").scrollTop = 0;
    const firstField = presentation === "compact" && dialog.querySelector("#drawerBody :is(input, textarea, select):not([disabled])");
    (firstField || $("drawerClose")).focus({ preventScroll: true });
  }
  const openCompact = (k, title, html, source) => open(k, title, html, source, true, "compact");
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && dialog.open && !dialog.matches(":modal")) {
      event.preventDefault();
      close();
    }
  });
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  function onDialogBackdrop(event) {
    if (event.target !== dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom;
  }
  let backdropPressed = false;
  let helpOutsidePointer = null;
  let suppressHelpOutsideClick = false;
  document.addEventListener("pointerdown", event => {
    suppressHelpOutsideClick = false;
    if (!dialog.open || dialog.matches(":modal") || !dialog.querySelector(".v-help")) {
      helpOutsidePointer = null;
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom;
    helpOutsidePointer = outside ? event.pointerId : null;
    if (outside) event.preventDefault();
  }, true);
  document.addEventListener("pointerup", event => {
    if (helpOutsidePointer === event.pointerId && dialog.open &&
        !dialog.matches(":modal") && dialog.querySelector(".v-help")) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) {
        event.preventDefault();
        suppressHelpOutsideClick = true;
        close();
      }
    }
    helpOutsidePointer = null;
  }, true);
  document.addEventListener("pointercancel", () => { helpOutsidePointer = null; }, true);
  document.addEventListener("click", event => {
    if (!suppressHelpOutsideClick) return;
    suppressHelpOutsideClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  dialog.addEventListener("pointerdown", event => { backdropPressed = onDialogBackdrop(event); });
  dialog.addEventListener("click", event => {
    if (dialog.dataset.presentation) {
      if (backdropPressed && onDialogBackdrop(event)) close();
    } else if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) close();
    backdropPressed = false;
  });
  $("drawerClose").onclick = close;
  function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name.replace(/[\/\\\r\n]/g, "-");
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function copy(value, ok = "Copied to clipboard.", fail = "Clipboard access unavailable. Select the text and copy it manually.") {
    assert(str(value), "Nothing to copy.");
    try {
      await navigator.clipboard.writeText(value);
      say(ok);
    } catch {
      say(fail);
    }
  }
  function placeDockSlider(el, x, w, animate) {
    if (!animate) el.style.transition = "none";
    el.style.width = w + "px";
    el.style.transform = `translateX(${x}px)`;
    if (!animate) { void el.offsetWidth; el.style.transition = ""; }
  }
  function placeMarker(el, x, w, animate) {
    if (!animate) el.style.transition = "none";
    el.style.width = w + "px";
    el.style.transform = `translateX(${x}px)`;
    if (!animate) { void el.offsetWidth; el.style.transition = ""; }
  }
  function slideMarker(el, x0, w0, x1, w1) {
    el.style.transition = "none";
    el.style.width = w0 + "px";
    el.style.transform = `translateX(${x0}px)`;
    void el.offsetWidth;
    el.style.transition = "";
    el.style.width = w1 + "px";
    el.style.transform = `translateX(${x1}px)`;
  }
  const wbMarkerPrev = new Map();
  function placeTabMarkers() {
    all(".wb-tabs").forEach((bar) => {
      const tab = bar.querySelector(".wb-tab.on");
      let marker = bar.querySelector(".wb-marker");
      if (!tab) { if (marker) marker.remove(); return; }
      if (!marker) {
        marker = document.createElement("span");
        marker.className = "wb-marker";
        marker.setAttribute("aria-hidden", "true");
        bar.append(marker);
      }
      const inset = parseFloat(getComputedStyle(tab).paddingLeft) || 0,
        x = tab.offsetLeft + inset,
        w = Math.max(0, tab.offsetWidth - inset * 2),
        key = bar.getAttribute("aria-label") || "tabs",
        prev = wbMarkerPrev.get(key);
      if (prev && (prev.x !== x || prev.w !== w)) { slideMarker(marker, prev.x, prev.w, x, w); marker.dataset.placed = "1"; }
      else if (!marker.dataset.placed) { placeMarker(marker, x, w, false); marker.dataset.placed = "1"; }
      wbMarkerPrev.set(key, { x, w });
    });
  }
  function positionDock() {
    const active = document.querySelector(".dock-item.on"),
      slider = $("dockSlider");
    slider.hidden = !active;
    if (active) {
      placeDockSlider(slider, active.offsetLeft, active.offsetWidth, !!slider.dataset.placed);
      slider.dataset.placed = "1";
    }
    placeTabMarkers();
  }
  function canCreate() {
    return (
      !brandError &&
      (!brands.length ||
        (plan.team &&
          brands.length <
            Math.min(
              count(identity.brand_limit) ? identity.brand_limit : 5,
              5,
            )))
    );
  }
  function balance() {
    return credits?.source === "live" && num(credits.standard_runs_remaining)
      ? credits.standard_runs_remaining
      : null;
  }
  const runsPerPoint = 15; // /billing/view points.balance is a ledger point count.
  let liveBilling, billingRead, quotaRead, snapshotLoad, draftLoad, diagnosisLoad, diagnosisLoadFailed;

  function billingRuns() {
    const points = liveBilling?.points;
    if (count(points?.standard_runs_remaining)) return points.standard_runs_remaining;
    return count(points?.balance) && count(points.balance * runsPerPoint)
      ? points.balance * runsPerPoint : null;
  }

  function billingTierName() {
    if (!liveBilling) return "";
    if (liveBilling.current_tier === null) return "No active plan";
    const tier = str(liveBilling.current_tier).trim();
    const names = { starter: "Monitoring", monitoring: "Monitoring", growth: "Growth",
      "growth-90": "Growth", team: "Team", teams: "Team" };
    const key = tier.toLowerCase();
    return Object.hasOwn(names, key) ? names[key] : tier;
  }

  const billingBadgeLabel = remaining => remaining === null
    ? "Run balance unavailable" : fmt(remaining) + " runs available";
  const lowRunBalance = remaining => remaining !== null && remaining < 500;

  function billingNavContent() {
    const remaining = billingRuns();
    return `<span>Plan &amp; Runs</span><span class="billing-nav-badge${lowRunBalance(remaining) ? " is-low" : ""}"
      aria-label="${billingBadgeLabel(remaining)}">${fmt(remaining)}</span>`;
  }

  function updateBillingChrome() {
    const tier = billingTierName();
    $("headTier").textContent = tier || "—";
    $("headTier").setAttribute("aria-label", tier || "Plan unavailable");
    const remaining = billingRuns();
    $("quota").innerHTML = remaining !== null
      ? `<span>${fmt(remaining)} runs available</span><strong>+ Add</strong>`
      : '<span aria-label="Run balance unavailable">—</span><strong>Plan &amp; Runs</strong>';
    all(".billing-nav-badge").forEach(badge => {
      badge.textContent = fmt(remaining);
      badge.setAttribute("aria-label", billingBadgeLabel(remaining));
      badge.classList.toggle("is-low", lowRunBalance(remaining));
    });
    if (dialog.dataset.presentation === "snapshot") updateSnapshotControls();
  }

  function readBillingView() {
    if (!billingRead) {
      billingRead = optional(api("/billing/view").catch(() => api("/billing/view"))).then(data => {
        if (!stopped) {
          liveBilling = data?.source === "live" && Object.hasOwn(data, "current_tier") ? data : null;
          updateBillingChrome();
        }
        return liveBilling;
      }).finally(() => { billingRead = null; });
    }
    return billingRead;
  }

  function upgrade() {
    const active =
      voucher?.status === "active" &&
      voucher.amountOff === 29 &&
      (!voucher.currency || voucher.currency === "USD");
    const desc = diag()
      ? `$29 Diagnosis · One baseline. ${active ? "Apply your $29 credit to Growth" : "With an eligible $29 credit, Growth costs"} $70 for the first month or $220 for the first quarter ($249/qtr).${active && count(voucher.daysLeft) ? " " + voucher.daysLeft + " days left." : ""}`
      : "Monitoring ($49/mo) includes snapshots, diffs and alerts. Growth ($99/mo) unlocks English drafts, outreach and Site Health.";
    return `<div class="tier-banner"><p>${esc(desc)}</p>${diag() && active ? button("Apply credit to Growth →", "upgrade", "", "btn-primary") : offerButton("growth", "btn-primary")}</div>`;
  }
  function lock(feature, team = false) {
    return `<section class="lock-box"><h3>${esc(feature)}</h3>${note(team ? "Team ($299/mo) includes up to 5 brands, workspace members and API access." : "Growth ($99/mo) includes this workspace.")}${team ? offerButton("team") : offerButton("growth", "btn-primary")}</section>`;
  }
  let liveRun = null, runReady = false, runTick = 0;
  let lastRunFact = null, replayTimer = 0;
  let inflight = [], runPaused = null;
  const RV_LEAVE_LINE = "You can close this page \u2014 your run keeps going. We\u2019ll notify you when your results are ready.";
  function fmtElapsed(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)),
      m = Math.floor(s / 60),
      r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }
  let RV_ORDER = ["chatgpt", "gemini", "aio", "perplexity", "bing_aimode", "grok_web", "deepseek", "meta_ai", "claude"];
  const RV_LABEL = { chatgpt: "ChatGPT", gemini: "Gemini", aio: "Google AIO / AI Mode", perplexity: "Perplexity", bing_aimode: "Bing AI Mode", deepseek: "DeepSeek", grok_web: "Grok", meta_ai: "Meta AI", claude: "Claude Haiku", claude_sonnet: "Claude Sonnet" };
  let RV_ADDON = new Set(["grok_web", "deepseek", "meta_ai", "claude"]);
  const RV_STD_DISPLAY = ["chatgpt", "gemini", "aio", "perplexity", "bing_aimode"];
  let lastEngineConfig = null;
  function noteEngineCatalog(config) {
    if (!config) return;
    lastEngineConfig = config;
    const availS = Array.isArray(config.available_standard_engines) ? config.available_standard_engines : [];
    const availE = Array.isArray(config.available_extended_engines) ? config.available_extended_engines.map(e => e?.engine).filter(Boolean) : [];
    if (availS.length) RV_ORDER = [...RV_STD_DISPLAY.filter(id => availS.includes(id)), ...availE];
    if (availE.length) RV_ADDON = new Set(availE);
  }
  const RV_ACTIVE = new Set(["pending", "queued", "running", "processing", "scoring", "finalizing"]);
  const RV_COMPLETE = new Set(["done", "complete", "completed", "partial"]);
  const rvStatus = (v) => {
    const term = [v?.status, v?.run?.status, v?.task?.status, v?.task_status]
      .map((s) => str(s).toLowerCase())
      .find((s) => RV_COMPLETE.has(s) || s === "failed");
    if (term) return term;
    return str(v?.queue_status || v?.status || v?.run?.status ||
      v?.task?.status || v?.task_status).toLowerCase();
  };
  const rvEngine = (id) => ({ai_mode:"aio",grok:"grok_web",haiku:"claude"})[id] || id;
  const rvRows = (keys, allowed = true) => {
    const selected = new Set(keys.map(rvEngine));
    return RV_ORDER.filter((id) => selected.has(id) && (allowed || !RV_ADDON.has(id)));
  };
  const rvValidCount = (v) => count(v?.done) && count(v?.total) && v.total > 0 && v.done <= v.total;
  // Current phase-2 "done" is settlement, NOT a successful answer count.
  // The worker supplies succeeded and failed explicitly. Older responses
  // without outcomes cannot prove success.
  function rvAnswerCount(v, total) {
    if (total == null || v?.total !== total) return null;
    const n = count(v.succeeded) ? v.succeeded
      : rvValidCount(v) && count(v.failed) && v.failed <= v.done ? v.done - v.failed : null;
    if (!count(n) || n > total || (rvValidCount(v) && n > v.done)) return null;
    if (rvValidCount(v) && count(v.failed) && n + v.failed !== v.done) return null;
    return n;
  }
  const rvAioRun = (v) => v && typeof v === "object" && typeof v.planned === "number" && v.planned > 0 && typeof v.appeared === "number" && v.appeared >= 0
    ? { planned: v.planned, appeared: v.appeared } : null;
  const RV_ORPHAN_MS = 2 * 60 * 60 * 1000;
  const rvStale = (record) => {
    const ts = timestamp(record?.started_at || record?.accepted_at || record?.created_at || "");
    return ts > 0 && Date.now() - ts > RV_ORPHAN_MS;
  };
  const rvTerminal = (record) => ["done", "partial"].includes(rvStatus(record)) || ["done", "partial"].includes(str(record?.status || record?.run?.status || ""));
  function rvRead(record, previous = {}) {
    const raw = record.progress;
    const p = count(raw?.total) && raw.total > 0 ? raw : null;
    // The receipt / persisted selection is authoritative and never the draft.
    const selected = [...list(record.engines), ...list(record.run?.engines),
      ...list(record.standard_engines), ...list(record.extended_engines)];
    const rawParts = p?.per_engine && typeof p.per_engine === "object" ? p.per_engine : {};
    const nextRows = rvRows(selected.length ? selected
      : previous.rows?.length ? previous.rows : Object.keys(rawParts), !!plan.studio);
    const knownQuestions = count(record.question_count) && record.question_count > 0
      ? record.question_count : previous.questions;
    const knownRounds = count(record.rounds) && record.rounds > 0 ? record.rounds : previous.rounds;
    let total = p?.total ?? null;
    if (total != null && nextRows.length && knownQuestions && knownRounds &&
        total !== nextRows.length * knownQuestions * knownRounds) total = null;
    const per = knownQuestions && knownRounds ? knownQuestions * knownRounds
      : total != null && nextRows.length && total % nextRows.length === 0 ? total / nextRows.length
      : null;
    const parts = Object.fromEntries(Object.entries(rawParts).flatMap(([key, part]) => {
      const id = rvEngine(key), n = rvAnswerCount(part, per);
      return nextRows.includes(id) && n != null
        ? [[id, { returned:n, failed:count(part.failed) && n + part.failed <= per ? part.failed : null, total:part.total }]]
        : [];
    }));
    const split = total != null && nextRows.length > 0 && nextRows.every(id => Object.hasOwn(parts, id));
    const sum = split ? nextRows.reduce((n,id)=>n + parts[id].returned,0) : null;
    const back = split ? sum : rvAnswerCount(p,total);
    const failed = split && nextRows.every(id => count(parts[id].failed))
      ? nextRows.reduce((n,id)=>n + parts[id].failed,0)
      : count(p?.failed) && total != null && p.failed <= total - (back ?? 0) ? p.failed : null;
    const pending = total != null && rvValidCount(p) && p.done >= (back ?? 0) + (failed ?? 0) ? total-p.done
      : total != null && back != null && failed != null && back+failed <= total ? total-back-failed : null;
    const rawStart = [record.accepted_at, record.started_at, p?.started_at,
      record.run?.started_at].map(timestamp).find(num);
    const incoming = list(p?.latest_answers).flatMap(item => {
      const id = rvEngine(item?.engine), slot = item?.slot;
      return nextRows.includes(id) && /^(?:ok|success)$/.test(item?.status) &&
        /^Q\d{1,3}$/.test(slot) && str(item?.answer_excerpt)
        ? [{id, slot, text:item.answer_excerpt.slice(0,360)}] : [];
    }).slice(0,2);
    return {status:rvStatus(record),aioRun:rvTerminal(record) ? rvAioRun(record?.aio_run ?? record?.run?.aio_run) : null,start:previous.start ?? rawStart, questions:knownQuestions,
      rounds:knownRounds,rows:nextRows,parts,split,total,back,failed,pending,
      clips: incoming.length ? incoming : previous.clips || []};
  }
  function rvTime(model = liveRun) {
    return num(model?.start) ? fmtElapsed(Date.now() - model.start) : "—";
  }
  function rvStageWord(model) {
    if (["queued", "pending"].includes(model.status)) return "Queued";
    if (model.status === "scoring") return "Scoring";
    if (model.status === "finalizing") return "Finalizing";
    return "Asking the engines";
  }
  function rvTrack(back, total) {
    return count(back) && count(total) && total > 0 && back <= total
      ? `<span class="rv-track" aria-hidden="true"><span class="rv-fill" style="transform:scaleX(${back / total})"></span></span>`
      : '<span class="rv-dash" aria-hidden="true"></span>';
  }
  function rvCells(m, p, label) {
    if (!m.questions || !m.rounds || p.total !== m.questions*m.rounds ||
        m.questions > 20 || m.rounds > 6) return rvTrack(p.returned,p.total);
    const groups = Array.from({length:m.questions},(_,q)=>`<span class="rv-triple">${
      Array.from({length:m.rounds},(_,k)=>{
        const i=q*m.rounds+k;
        return '<i class="rv-cell'+(i<p.returned?' on':count(p.failed)&&i>=p.total-p.failed?' fail':'')+'"></i>';
      }).join("")
    }</span>`).join("");
    return `<span class="rv-cells" style="--rv-q:${m.questions};--rv-r:${m.rounds}" role="progressbar"
      aria-label="${esc(label)} answers returned" aria-valuemin="0" aria-valuenow="${p.returned}" aria-valuemax="${p.total}">${groups}</span>`;
  }
  const ENGINE_LOGOS={"chatgpt":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"#10A37F\" aria-hidden=\"true\"><path d=\"M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z\"/></svg>","gemini":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"#8860D0\" aria-hidden=\"true\"><path d=\"M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81\"/></svg>","aio":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"#4285F4\" aria-hidden=\"true\"><path d=\"M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z\"/></svg>","perplexity":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"#20808D\" aria-hidden=\"true\"><path d=\"M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z\"/></svg>","deepseek":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"#4D6BFE\" aria-hidden=\"true\"><path d=\"M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45\"/></svg>","grok_web":"<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"#E7E9EA\" aria-hidden=\"true\"><path d=\"M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815\"/></svg>","claude":"<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"#C96442\" aria-hidden=\"true\"><path d=\"m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z\"/></svg>","bing_aimode":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"#4CC2FF\" aria-hidden=\"true\"><path d=\"M4.842.005a.966.966 0 01.604.142l2.62 1.813c.369.256.492.352.637.496.471.47.752 1.09.797 1.765l.008.847.003 1.441.004 13.002.144-.094 7.015-4.353.015.003.029.01c-.398-.17-.893-.339-1.655-.566l-.484-.146c-.584-.18-.71-.238-.921-.38a2.009 2.009 0 01-.37-.312 2.172 2.172 0 01-.41-.592L11.32 9.063c-.166-.444-.166-.49-.156-.63a.92.92 0 01.806-.864l.094-.01c.044-.005.22.023.29.044l.052.021c.06.026.16.075.313.154l3.63 1.908a6.626 6.626 0 013.292 4.531c.194.99.159 2.037-.102 3.012-.216.805-.639 1.694-1.054 2.213l-.08.099-.047.05c-.01.01-.013.01-.01.002l.043-.074-.072.114c-.011.031-.233.28-.38.425l-.17.161c-.22.202-.431.36-.832.62L13.544 23c-.941.6-1.86.912-2.913.992-.23.018-.854.008-1.074-.017a6.31 6.31 0 01-1.658-.412c-1.854-.738-3.223-2.288-3.705-4.195a8.077 8.077 0 01-.121-.57l-.046-.325a1.123 1.123 0 01-.014-.168l-.006-.029L4 11.617 4.01.866a.981.981 0 01.007-.111.943.943 0 01.825-.75z\"/></svg>","meta_ai":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"#0082FB\" aria-hidden=\"true\"><path fill-rule=\"evenodd\" d=\"M10.547.232c.776-.086 1.543.244 2.152.712.784.598 1.375 1.434 1.757 2.347.19.444.3.92.345 1.402.01.384.024.781-.108 1.148-.126.406-.362.795-.728 1.017-.352.236-.786.3-1.199.288-.84-.073-1.613-.52-2.212-1.106-.15-.1-.236-.263-.368-.38-.801-.97-1.394-2.203-1.324-3.496.048-.698.38-1.44 1.03-1.75.206-.1.428-.164.655-.182zM18.595 3.077c.52-.045 1.032.186 1.4.551.402.434.625 1.006.736 1.584.096.605.09 1.233-.048 1.83a5.97 5.97 0 01-.907 2.19c-.198.25-.382.519-.633.719-.493.45-1.181.725-1.848.598-.42-.08-.819-.306-1.085-.646-.514-.591-.687-1.403-.714-2.17a6.11 6.11 0 011.03-3.285c.237-.314.49-.62.797-.867.375-.27.805-.486 1.272-.504zM5.038 4.172c.618-.045 1.238.067 1.832.235.871.28 1.741.78 2.182 1.624.177.383.256.826.152 1.242-.097.442-.375.816-.71 1.105-.724.59-1.664.84-2.577.887a5.356 5.356 0 01-2.881-.675c-.39-.248-.765-.539-1.025-.93a1.9 1.9 0 01-.327-1.283c.067-.507.357-.968.741-1.289.723-.62 1.684-.873 2.613-.916zM4.87 10.369c.69-.06 1.465.223 1.811.866.213.349.278.763.29 1.166.006.528-.136 1.046-.34 1.529-.34.793-.893 1.478-1.538 2.036-.64.538-1.42.951-2.26 1.015a2.031 2.031 0 01-1.467-.398c-.353-.281-.578-.707-.662-1.15-.156-.8.077-1.62.445-2.327.196-.377.444-.724.72-1.044.767-.886 1.814-1.608 3.001-1.693zM20.391 11.05c.881-.087 1.872.116 2.477.822.473.58.534 1.425.239 2.102-.118.317-.32.59-.527.852-.877.962-2.11 1.553-3.379 1.744-.818.123-1.723.036-2.406-.477-.2-.161-.386-.346-.514-.573-.277-.436-.321-.994-.216-1.492.224-.904.92-1.594 1.676-2.073a5.874 5.874 0 012.65-.905zM7.553 15.523c.381-.052.775.004 1.118.184.344.154.613.427.866.702.866 1.097 1.267 2.549 1.146 3.944a4.476 4.476 0 01-.497 1.61c-.273.469-.663.91-1.187 1.08-.35.103-.731.118-1.077-.005a2.53 2.53 0 01-.959-.612c-.798-.859-1.236-2.02-1.343-3.185-.055-.646-.006-1.31.21-1.923.146-.471.384-.92.738-1.265.261-.277.62-.452.985-.53zM13.637 16.5a4.237 4.237 0 011.82.219c.795.286 1.542.724 2.148 1.323.535.504.963 1.162 1.099 1.899.055.379.038.785-.122 1.138-.19.465-.599.807-1.051.996-.883.364-1.887.253-2.76-.082a5.568 5.568 0 01-2.343-1.685c-.347-.445-.616-.968-.697-1.534-.042-.382-.036-.788.13-1.142.194-.418.55-.76.978-.925.25-.119.525-.174.798-.207z\"/></svg>"};
  function rvEngineLogo(id) {
    return `<span class="rv-engine-logo" aria-hidden="true">${Object.hasOwn(ENGINE_LOGOS,id)?ENGINE_LOGOS[id]:""}</span>`;
  }
  function rvRowsHtml(m) {
    return m.rows.map(id => {
      const p = m.split ? m.parts[id] : null;
      const n = p ? `<span class="rv-row-count">${fmt(p.returned)}<span> / ${fmt(p.total)}</span></span>` : "";
      const name = `<span class="rv-ename">${rvEngineLogo(id)}<span>${esc(RV_LABEL[id])}</span>${
        RV_ADDON.has(id) ? ' <small class="rv-addon">Add-on</small>' : ""
      }${p?.failed ? `<small class="rv-failed">${fmt(p.failed)} failed</small>` : ""}</span>`;
      const aioNote = id === "aio" && m.aioRun
        ? `<span class="rv-aio-note">AI Overviews appeared for ${fmt(m.aioRun.appeared)} of ${fmt(m.aioRun.planned)} questions asked in this run.</span>` : "";
      return `<div class="rv-row" data-rv-engine="${id}">${name}${
        p ? rvCells(m,p,RV_LABEL[id]) : '<span class="rv-dash" aria-hidden="true"></span>'
      }${n}${aioNote}</div>`;
    }).join("") + (m.rows.some(id => RV_ADDON.has(id))
      ? '<p class="rv-note">Add-on engines are counted separately and excluded from the headline mention rate.</p>' : "");
  }
  const rvIcon = (d, cls="") => `<svg class="${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  function rvStageStatus(label, active = false) {
    return `<span class="rv-chip${label==="Done"?" done":active?" rv-active":""}">${esc(label)}${label==="Done"?rvIcon("M5 12l4 4L19 6"):""}</span>`;
  }
  const rvPlural = (n,w) => `${fmt(n)} ${w}${n===1?"":"s"}`;
  function rvStagesHtml(model = liveRun, replay = false) {
    if (!model) return "";
    const { questions,rows,rounds,parts,split,total,back,failed,pending,clips } = model;
    const word=rvStageWord(model), finalizing=["Scoring","Finalizing"].includes(word);
    const asking=replay?"Replay":finalizing?"Done":word==="Queued"?word:"Running";
    const lock=questions && rows.length && rounds ? [
      rvPlural(questions,"question"),rvPlural(rows.length,"engine"),rvPlural(rounds,"round")
    ].join('<span aria-hidden="true"> × </span>') : "Questions are locked for this run.";
    const phase=split?"split":"aggregate";
    const breakdown=word==="Queued"?"Waiting for a worker"
      : back==null?"Successful answer count not available yet."
      : finalizing?`Scoring ${rvPlural(back,"returned answer")}`
      : split && pending!=null?`${fmt(pending)} pending${failed?` <span class="rv-failed">· ${fmt(failed)} failed</span>`:""}`
      : "Returned answers across the selected engines";
    const failures=split?rows.filter(id=>parts[id].failed).map(id=>`${RV_LABEL[id]}: ${rvPlural(parts[id].failed,"answer")}`):[];
    const stream=split&&clips?.length ? `<section class="rv-stream" aria-label="Latest answers, as returned">
      <h3>Latest answers, as returned</h3><div class="rv-clips">${clips.map(({id,slot,text})=>`<figure><figcaption>${rvEngineLogo(id)}<b>${esc(RV_LABEL[id])}</b><small>${esc(slot)}</small><span>verbatim, as returned</span></figcaption><blockquote>“${esc(text)}”</blockquote></figure>`).join("")}</div></section>` : "";
    return `<ol class="rv-stages" data-rv-phase="${phase}"${replay ? "" : " data-rv-live"}>
      <li class="rv-stage compact"><span class="rv-number" aria-hidden="true">01</span><h2 class="rv-stage-name">Questions locked</h2><p class="rv-lock">${lock}</p>${rvStageStatus("Done")}</li>
      <li class="rv-stage asking"><span class="rv-number" aria-hidden="true">02</span><h2 class="rv-stage-name">${replay?"Replaying the run":"Asking the engines"}</h2>${rvStageStatus(asking,asking==="Running")}
        <div class="rv-stage-body"><div class="rv-ledger${rows.length<3?" short":""}">
          <div class="rv-lead"><div class="rv-agg" aria-label="Answers returned"><b data-rv-done>${fmt(back)}</b><span class="rv-agg-of">/</span><span data-rv-total>${fmt(total)}</span></div>
            <p class="rv-agg-cap">answers back</p><p class="rv-breakdown">${breakdown}</p></div>
          <div class="rv-engine-ledger">${!split && rows.length?'<p class="rv-engine-brief">Engine breakdown available after scoring</p>':""}
            <div class="rv-rows${split?"":" rollup"}" aria-label="Answers returned by engine">${rvRowsHtml(model)}</div>
            ${split?`<p class="rv-ledger-note${failures.length?" warn":""}">${failures.length?rvIcon("M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 7v6m0 3h.01")+"<span>"+esc(failures.join(" · "))+" failed. Excluded from the count.</span>":"Each mark represents one answer."}</p>`:""}</div>
        </div>${stream}</div>
      </li>
      <li class="rv-stage compact"><span class="rv-number" aria-hidden="true">03</span><h2 class="rv-stage-name">Scoring</h2><p class="rv-lock">${finalizing?"Calculating scores from returned answers.":"Scores are calculated once, after all requests finish."}</p>${rvStageStatus(replay?"Done":finalizing?(word==="Scoring"?"Running":word):"Waiting")}</li>
    </ol>`;
  }
  function rvIntro(model) {
    if (model.split) return "Returned answers appear as they arrive. Nothing is final until scoring is complete.";
    if (count(model.back)) return "The total updates as answers arrive. Engine details appear after scoring.";
    return "Waiting for answer counts from the server. Results are final only after scoring.";
  }
  function rvWaitingState() {
    return !!(liveRun && (pendingRun || runPaused));
  }
  function rvCustomerPhase(model) {
    if (model.status === "finalizing") return [2, "Preparing results"];
    if (model.status === "scoring") return [2, "Scoring answers"];
    if (["queued", "pending"].includes(model.status)) return [0, "Snapshot accepted"];
    return [1, "Collecting AI answers"];
  }
  function rvCustomerRead(record) {
    const status = rvStatus(record);
    const progress = record?.progress;
    const valid = rvValidCount(progress);
    const n = (value) => count(value) && value > 0 ? value : null;
    const engines = [...new Set([...list(record.engines), ...list(record.run?.engines),
      ...list(record.standard_engines), ...list(record.extended_engines)].map(rvEngine))];
    return { status, done: valid ? progress.done : null, total: valid ? progress.total : null,
      questions: n(record.question_count ?? record.run?.question_count),
      engineCount: engines.length || null, rounds: n(record.rounds ?? record.run?.rounds) };
  }
  function rvCustomerSteps(step) {
    return `<ol class="cm-run-stages">${["Snapshot accepted", "Collect AI answers", "Score the snapshot"].map((name,i) => `<li${i === step ? ' aria-current="step"' : ""}><span aria-hidden="true">${i < step ? "✓" : i === step ? "●" : "○"}</span><strong>${name}</strong></li>`).join("")}</ol>`;
  }
  function rvCustomerMeter(step) {
    const {done,total} = liveRun;
    return step === 1 && count(done) && count(total) && total > 0
      ? `<div class="cm-run-aggregate"><p><strong>${fmt(done)} of ${fmt(total)}</strong> checks processed</p><progress aria-label="Checks processed" value="${done}" max="${total}"></progress></div>`
      : "";
  }
  function rvCustomerSentence(step) {
    return step === 2 ? "Your results will appear when scoring finishes."
      : "You can leave this page and return for your results.";
  }
  function rvFullView(page = "Overview") {
    if (!rvWaitingState()) return "";
    const [step, phase] = rvCustomerPhase(liveRun);
    const {questions,engineCount,rounds} = liveRun;
    const empty = page === "Overview"
      ? `<section class="cm-run-empty" aria-label="Results pending"><h2>Results will appear here</h2><div class="cm-run-empty-kpis">${["Mentions","Fixes ready","Top rival"].map(k => `<div class="cm-run-card"><h3>${k}</h3><span aria-label="Not available yet">—</span></div>`).join("")}</div></section>`
      : `<section class="cm-run-card cm-run-empty"><h2>Results will appear here</h2>${step !== 2 && questions && engineCount && rounds ? `<p>${fmt(questions)} questions · ${fmt(engineCount)} engines · ${fmt(rounds)} rounds</p>` : ""}</section>`;
    return `<div class="rv-view cm-run-first" data-rv-page data-cm-run-page="${esc(page)}"><header class="rv-hero"><h1 class="rv-title">${esc(page)}</h1></header><div class="cm-run-grid"><section class="cm-run-card cm-run-main" aria-label="Snapshot status"><span class="cm-run-chip">In progress</span><h2>${esc(phase)}</h2><p>${rvCustomerSentence(step)}</p>${rvCustomerMeter(step)}</section><section class="cm-run-card"><h2>What happens next</h2>${rvCustomerSteps(step)}</section></div>${empty}</div>`;
  }
  function rvTick() {
    const time = rvTime();
    for (const el of all("[data-rv-time]")) el.textContent = time;
  }
  function rvRefresh(record) {
    const before = liveRun;
    const read = rvCustomerRead(record);
    liveRun = {...read, questions: read.questions ?? before?.questions, engineCount: read.engineCount ?? before?.engineCount, rounds: read.rounds ?? before?.rounds};
    if (JSON.stringify(before) === JSON.stringify(liveRun)) return;
    const waiting = document.querySelector("[data-cm-run-page]");
    if (waiting) waiting.outerHTML = rvFullView(waiting.dataset.cmRunPage);
    $("banner").innerHTML = runBanner() + (diag() || plan === permissions.monitoring ? upgrade() : "");
  }
  async function rvReplay() {
    // Historical replay uses stored rows only. It never borrows live state.
    const id = current?.run?.run_id;
    if (!id || replayTimer || pendingRun) return;
    const selected = rvRows(list(current.run.engines), !!plan.studio);
    if (!selected.length) return say("No eligible engines to replay.");
    const raw = await optional(api("/snapshots/" + enc(id) + "/answers"));
    const rows = Array.isArray(raw) ? raw : list(raw?.answers);
    if (pendingRun || current?.run?.run_id !== id || stopped) return;
    const ordered = rows.map(a => ({
      id: rvEngine(a.engine), t: timestamp(a.fetched_at), ok: /^(ok|success)$/.test(a.status),
      known: /^(ok|success|error|dead_letter|failed)$/.test(a.status),
    })).filter(a => selected.includes(a.id));
    const q = current.run.question_count || current.questions.length;
    const r = current.run.rounds || 3;
    if (!ordered.length || !count(q) || !q || !count(r) || !r)
      return say("No eligible stored results to replay.");
    const stamped = ordered.every(x => num(x.t));
    if (stamped) ordered.sort((a, b) => a.t - b.t);
    const parts = Object.fromEntries(selected.map(id => [id,{returned:0,failed:0,total:q*r}]));
    const model = {status:"replay",aioRun:["done","partial"].includes(str(current.run.status || "")) ? rvAioRun(current.aioRun) : null,rows:selected,parts,split:true,questions:q,rounds:r,
      total:selected.length*q*r,back:0,failed:0,pending:null,clips:[]};
    const first=ordered[0].t, last=ordered.at(-1).t;
    const animated=stamped && last>first && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started=performance.now();
    let next=0;
    show(`<section class="view active" id="view-overview"><div class="rv-view"><header class="rv-hero"><h1 class="rv-title">Replaying this run</h1></header><div id="rvArchive"></div>${button("Back to report","returnReport","","btn-outline")}</div></section>`);
    const step=()=>{
      const target=animated?first+(last-first)*(performance.now()-started)/2800:Infinity;
      while(next<ordered.length && (!animated || ordered[next].t<=target)){
        const item=ordered[next++],p=parts[item.id];
        if (p.returned+p.failed<p.total) {
          if(item.ok){p.returned++;model.back++;}
          else if(item.known){p.failed++;model.failed++;}
        }
      }
      const archive=$("rvArchive");
      if(archive)archive.innerHTML=rvStagesHtml(model,true);
      if(!archive||next===ordered.length){
        clearInterval(replayTimer);
        replayTimer=0;
      }
    };
    if(animated)replayTimer=setInterval(step,90);
    step();
  }
  function runBanner() {
    if (runReady)
      return `<div class="run-bar ready" role="status"><div class="run-bar-l"><span class="run-dot-ok"></span><div><strong>Snapshot ready</strong>${lastRunFact ? `<span>${fmt(lastRunFact.back)} of ${fmt(lastRunFact.total)} answers returned.</span>` : ""}</div></div><div class="run-bar-r">${button("View summary", "viewReady", "", "btn-primary")}</div></div>`;
    if (!rvWaitingState() || (!current && ["overview", "questions", "snapshot-report"].includes(view))) return "";
    const [step, phase] = rvCustomerPhase(liveRun);
    return `<div class="run-bar rv-band cm-run-strip" role="status"><div class="run-bar-l"><span class="run-pulse" aria-hidden="true"></span><div><strong>${esc(phase)}</strong><span>${current ? "Your previous results remain available." : rvCustomerSentence(step)}${current && ["overview","questions","snapshot-report"].includes(view) && current.run.started_at ? ` <time datetime="${esc(current.run.started_at)}">${esc(date(current.run.started_at))}</time>` : ""}</span></div></div>${rvCustomerSteps(step)}${rvCustomerMeter(step)}</div>`;
  }
  function openRunDrawer() {
    // Keep the existing action hook; the customer now sees status in-page.
    if (rvWaitingState()) say("Snapshot in progress. You can leave this page and return for your results.");
  }
  function chrome() {
    if (stopped) return;
    document.body.classList.toggle("snapshot-report-view", view==="snapshot-report");
    document.querySelector(".topbar").hidden = false;
    document.querySelector(".dock-wrap").hidden =
      view === "onboarding" || (!brand && !chapter());
    const name = brand?.name || "Workspace";
    $("identity").innerHTML =
      `<button class="brand-sel" id="brandBtn" data-act="account" aria-label="${esc(name)} · Switch brand">${avatar(brand,20)}${name.length <= 23 ? `<span class="b-name">${esc(name)}</span>` : ""}<span>▾</span></button>`;
    refreshBell();
    updateBillingChrome();
    const rb = $("runBtn");
    rb.hidden = !diag() && (!plan.track || !editable());
    rb.classList.toggle("is-running", pendingRun && !runReady);
    if (pendingRun && !runReady && !diag()) rb.setAttribute("aria-label", "Snapshot in progress");
    else rb.removeAttribute("aria-label");
    rb.classList.toggle("is-ready", runReady);
    if (diag()) {
      rb.dataset.act = "upgrade";
      rb.innerHTML = "Growth →";
      rb.disabled = false;
    } else if (runReady) {
      rb.dataset.act = "viewReady";
      rb.innerHTML = '✓ <span class="hide-mob">Report</span> ready →';
      rb.disabled = false;
    } else if (pendingRun) {
      rb.dataset.act = "runStatus";
      rb.innerHTML = '<span class="run-pulse-sm" aria-hidden="true"></span><span class="hide-mob">In progress</span>';
      rb.disabled = false;
    } else {
      rb.dataset.act = "run";
      rb.innerHTML = 'Run <span class="hide-mob">snapshot</span> →';
      rb.disabled = false;
    }
    $("banner").innerHTML =
      (pendingRun || runReady || runPaused ? runBanner() : "") +
      (diag() || plan === permissions.monitoring ? upgrade() : "");
    refreshDraftBadge();
    const group = view==="snapshot-report"
      ? (new URLSearchParams(location.search).get("from")==="history" ? "tools-p6" : "overview")
      : workspaces.includes(view) ? "inbox" : view;
    all(".dock-item").forEach((el) => {
      const match = el.dataset.go === group;
      el.classList.toggle("on", match);
      if (match) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    $("settingsBtn").classList.toggle("on", !!chapter());
    positionDock();
  }

  function refreshDraftBadge() {
    const total = waiting().length;
    $("dockBadge").hidden = !plan.studio || !total;
    $("dockBadge").textContent = total > 99 ? "99+" : String(total);
  }

  // Aggregate only observed, scoreable rows. AIO and AI Mode occupy the same Google seat.
  const engines = [
    ["ChatGPT", "gpt", "GPT"],
    ["Perplexity", "pplx", "PPLX"],
    ["Gemini", "gem", "GEM"],
    ["Google AIO", "aio", "AIO"],
    ["Bing AI Mode", "bing", "BING"],
  ];
  const seat = (k) =>
    new Map([
      ["chatgpt", 0],
      ["perplexity", 1],
      ["gemini", 2],
      ["aio", 3],
      ["ai_mode", 3],
      ["bing_aimode", 4],
      ["claude", 5],
    ]).get(k);
  const cells = () =>
    Array.from({ length: 6 }, () => ({ n: 0, h: 0, answers: [] }));
  function finalize(q) {
    const std = q.cells.slice(0, 5);
    q.n = std.filter((c) => c.n > 0).length;
    q.h = std.filter((c) => c.h > 0).length;
    q.gap = q.n === 5 && q.h <= 2;
    q.strong = q.n === 5 && q.h >= 4;
    q.negative = std.some((c) => c.negative);
    q.wrong = std.some((c) => c.wrong);
    q.score = q.n === 5 ? `${20 * q.h}% (${q.h}/5)` : `— (${q.n}/5 read)`;
    return q;
  }
  const valid = (a) =>
    a.status === "ok" && typeof a.summary?.brand_mentioned === "boolean";
  const cited = (a) => [
    ...new Set(
      [
        ...list(a.summary?.citation_hostnames).map(domain),
        ...list(a.summary?.citation_urls).map(host),
      ].filter(Boolean),
    ),
  ];
  function summarize(run, rows, questions, sources, rivals, runs, signature) {
    const std = rows.slice(0, 5),
      n = std.reduce((s, c) => s + c.n, 0),
      h = std.reduce((s, c) => s + c.h, 0);
    return {
      run,
      rows,
      questions: questions.map(finalize),
      sources: sources.sort((a, b) => (b.count ?? -1) - (a.count ?? -1)),
      rivals: rivals.sort((a, b) => b.value - a.value),
      runs,
      n,
      h,
      value: rate(h, n),
      signature,
      complete:
        std.every((c) => c.n > 0) &&
        questions.length > 0 &&
        questions.every((q) => q.n === 5) &&
        (runs === null || n === runs),
    };
  }
  const CUSTOM_FLAG_LABELS = {
    leading: "Leading wording",
    off_domain: "Outside your category",
    form_anomaly: "Unusual format",
  };
  function customSegmentOf(doc) {
    const items = doc?.custom_segment?.questions;
    if (!Array.isArray(items)) return [];
    return items.flatMap((q) =>
      str(q?.text)
        ? [
            {
              slot: str(q.slot),
              text: q.text,
              intent: str(q.intent),
              direction_flag: str(q.direction_flag),
              answers: (Array.isArray(q.answers) ? q.answers : []).map((a) => ({
                engine: str(a?.engine),
                status: str(a?.status),
                answer_text: str(a?.answer_text),
              })),
            },
          ]
        : [],
    );
  }
  function customQuestionsSection() {
    const items = current?.customSegment || [];
    if (!items.length) return "";
    const engineName = (id) => {
      const i = seat(id);
      return i !== undefined && engines[i] ? engines[i][0] : id;
    };
    const rows = items
      .map((q) => {
        const flags = q.direction_flag
          ? q.direction_flag
              .split(",")
              .map((f) => CUSTOM_FLAG_LABELS[f.trim()])
              .filter(Boolean)
              .map((label) => `<span class="intent-tag src-tag">${esc(label)}</span>`)
              .join(" ")
          : "";
        const answers = q.answers
          .map((a) =>
            a.status === "ok" && a.answer_text
              ? `<div class="cq-answer"><p class="cq-engine">${esc(engineName(a.engine))}</p><p class="cq-text">${esc(a.answer_text)}</p></div>`
              : `<div class="cq-answer"><p class="cq-engine">${esc(engineName(a.engine))}</p><p class="cq-text cq-na">No answer returned</p></div>`,
          )
          .join("");
        return `<article class="cq-item"><h3 class="cq-q">${esc(q.text)}${flags ? " " + flags : ""}</h3>${answers}</article>`;
      })
      .join("");
    return `<section class="custom-questions" aria-label="Your questions"><div class="spread-head"><h2>Your questions</h2></div>${rows}</section>`;
  }
  const winOf = (doc) => {
    const w = doc?.window;
    if (!w || typeof w !== "object") return null;
    const headline = w.headline || doc.headline || null;
    return {...w,
      headline: headline && typeof headline.hits === "number" && typeof headline.returned === "number" ? headline : null,
      legs: w.legs || doc.legs || null,
      google: w.google || doc.google || null};
  };
  function measure(doc, meta) {
    assert(
      doc?.run?.brand_id === brand.id &&
        doc.run.run_id === meta.run_id &&
        Array.isArray(doc.answers),
      "Snapshot unavailable for this brand.",
    );
    const run = {
        ...meta,
        ...doc.run,
        runs_charged: doc.runs_charged ?? doc.run.runs_charged,
        rec: doc.recommendation ?? null,
        competitor_share: doc.competitor_share ?? null,
        recIntents: new Map(
          list(doc.questions).map((q) => [q.id, q.intent_key ?? null]),
        ),
      },
      byQ = new Map(),
      rows = cells(),
      sources = new Map(),
      coverage = [],
      rivals = new Map();
    const metaHash = str(meta.question_set_hash) || str(meta.question_set_version),
      docHash = str(doc.run.question_set_hash) || str(doc.run.question_set_version);
    run.question_set_hash =
      metaHash && docHash && metaHash !== docHash
        ? null
        : docHash || metaHash || null;
    let total = 0;
    const optionalEngineRows = new Map();
    const returnedByQuestion = new Map();
    let answersReturned = 0;
    for (const a of doc.answers) {
      if (a?.status === "ok") {
        answersReturned++;
        if (has(a.question_id)) {
          const id = String(a.question_id);
          returnedByQuestion.set(id, (returnedByQuestion.get(id) || 0) + 1);
        }
      }
      const extraId = rvEngine(a?.engine);
      if (RV_ADDON.has(extraId) && valid(a)) {
        const row = optionalEngineRows.get(extraId) || { h: 0, n: 0 };
        row.n++;
        row.h += Number(a.summary.brand_mentioned);
        optionalEngineRows.set(extraId, row);
      }
      const i = seat(a?.engine);
      if (i === undefined) continue;
      const key = a.slot ?? a.question_id ?? a.question_text;
      if (i < 5) total++;
      let q;
      if (has(key)) {
        if (!byQ.has(key))
          byQ.set(key, {
            id: a.question_id,
            slot: a.slot,
            text: a.question_text || "Question wording unavailable",
            source: a.source,
            segment: a.segment,
            cells: cells(),
          });
        q = byQ.get(key);
        q.cells[i].answers.push(a);
      }
      if (!valid(a)) continue;
      const yes = Number(a.summary.brand_mentioned);
      rows[i].n++;
      rows[i].h += yes;
      if (q) {
        const c = q.cells[i];
        c.h += yes;
        c.n++;
        c.negative ||= a.summary.sentiment === "negative";
        c.wrong ||= a.summary.wrong_fact === true;
      }
      if (i === 5) continue;
      coverage.push(JSON.stringify([key, a.question_text, a.engine]));
      for (const d of cited(a)) {
        if (!sources.has(d))
          sources.set(d, { domain: d, count: 0, urls: new Set() });
        const entry = sources.get(d);
        entry.count++;
        if (plan.studio)
          for (const u of list(a.summary.citation_urls))
            if (host(u) === d) entry.urls.add(cleanUrl(u));
      }
      // Unknown competitor coverage stays unknown. Do not infer absence from a missing property.
      for (const name of list(brand.competitors)) {
        const state =
          a.summary.competitor_mentions?.[name] ??
          (Array.isArray(a.summary.competitors_mentioned)
            ? a.summary.competitors_mentioned.includes(name)
            : null);
        if (typeof state !== "boolean") continue;
        if (!rivals.has(name)) rivals.set(name, { name, n: 0, h: 0 });
        const r = rivals.get(name);
        r.n++;
        r.h += Number(state);
      }
    }
    const measured = [...rivals.values()]
      .filter((r) => r.n === coverage.length)
      .map((r) => ({ ...r, value: rate(r.h, r.n) }));
    const result = summarize(
      run,
      rows,
      [...byQ.values()].filter((q) =>
        q.cells.slice(0, 5).some((c) => c.answers.length),
      ),
      [...sources.values()],
      measured,
      total,
      JSON.stringify(coverage.sort()),
    );
    standardCounts.set(run.run_id, total);
    emit("dashboard:counts", { run_id: run.run_id, count: total });
    result.customSegment = customSegmentOf(doc);
    result.optionalEngineRows = optionalEngineRows;
    result.answersReturned = answersReturned;
    result.returnedByQuestion = returnedByQuestion;
    // A reading-only index. Do not change the five-seat scoring model or discard optional engines.
    result.readingAnswers = new Map();
    result.readingEngineBase = new Map();
    for (const a of doc.answers) {
      const key = a?.slot ?? a?.question_id ?? a?.question_text;
      if (!has(key) || !str(a.engine)) continue;
      if (!result.readingAnswers.has(key)) result.readingAnswers.set(key, []);
      result.readingAnswers.get(key).push(a);
      if (a.status === "ok") result.readingEngineBase.set(a.engine, (result.readingEngineBase.get(a.engine) || 0) + 1);
    }
    result.window = winOf(doc);
    result.headline = doc.headline || null;
    result.aioRun = doc.aio_run || null;
    result.overviewAnswers = doc.answers;
    result.snapshotReportCore = { questions: list(doc.questions), questionCount: doc.question_count, rounds: doc.rounds, voice: doc.voice || null };
    return result;
  }
  function diagnosisData(rep) {
    const rows = cells(),
      qs = [],
      rivals = [];
    let n = 0,
      h = 0;
    for (const item of list(rep.questions)) {
      const q = {
        id: item.id,
        slot: item.slot,
        text:
          item.text ||
          item.question_text ||
          item.question ||
          "Question wording unavailable",
        cells: cells(),
      };
      engines.forEach(([name], i) => {
        const s =
          item.seats?.[name] ??
          (i === 3 ? item.seats?.["Google AIO / AI Mode"] : null);
        if (rate(s?.named, s?.valid) == null) return;
        for (const c of [rows[i], q.cells[i]]) {
          c.n += s.valid;
          c.h += s.named;
        }
        if (str(s.answer_text))
          q.cells[i].answers.push({
            status: "ok",
            answer_text: s.answer_text,
            summary: { citation_hostnames: s.citation_hostnames },
          });
      });
      if (rate(item.rivalNamed, item.rivalValid) != null) {
        h += item.rivalNamed;
        n += item.rivalValid;
      }
      qs.push(q);
    }
    engines.forEach(([key], i) => {
      const v =
        rep.ci?.byEngine?.[key] ??
        (i === 3 ? rep.ci?.byEngine?.["Google AIO / AI Mode"] : null);
      if (rate(v?.k, v?.n) != null) {
        rows[i].h = v.k;
        rows[i].n = v.n;
      }
    });
    if (n && str(rep.rival))
      rivals.push({ name: rep.rival, value: rate(h, n) });
    const sources = list(rep.sources?.topDomains)
      .filter((s) => domain(s.domain))
      .map((s) => ({
        domain: domain(s.domain),
        count: count(s.count) ? s.count : null,
      }));
    const m = summarize(
      { started_at: rep.deliveredOn },
      rows,
      qs,
      sources,
      rivals,
      null,
      "",
    );
    // namedCount/validCount are the diagnosis report's standard total only if there are no optional results.
    if (
      !m.n &&
      !Object.keys(rep.ci?.byEngine || {}).some((k) => /claude/i.test(k)) &&
      !list(rep.questions).some((q) =>
        Object.keys(q.seats || {}).some((k) => /claude/i.test(k)),
      ) &&
      rate(rep.namedCount, rep.validCount) != null
    ) {
      m.n = rep.validCount;
      m.h = rep.namedCount;
      m.value = rate(m.h, m.n);
    }
    return m;
  }
  let diagnosisOrders;
  const diagnosisFields = {
    brand_name: "brand name", brand_domain: "website domain", category: "category",
    selling_points: "selling points", competitors: "competitors",
  };
  async function readDiagnosisOrders() {
    const response = await api("/diagnosis/orders").catch(() => api("/diagnosis/orders"));
    diagnosisOrders = list(response?.orders ?? response);
  }
  const isOpenOrder = (r) => ["paid", "ready"].includes(r?.status);
  // Same rule as the server: a brand save updates orders bound to the brand, or
  // unbound ones for the same site. Anything else needs the order's own route.
  function linkedDiagnosis() {
    const site = domain(brand?.domain);
    const mine = list(diagnosisOrders).filter((r) => isOpenOrder(r) &&
      (r.brand_id === brand?.id || (!has(r.brand_id) && site && domain(r.brand_domain) === site)));
    return mine.find((r) => missingDiagnosisFields(r).length) || mine.at(-1);
  }
  // An order this brand can't complete and no other brand page can reach.
  function unlinkedDiagnosis() {
    const site = domain(brand?.domain);
    return list(diagnosisOrders).find((r) => isOpenOrder(r) && safeId(r.order_id) && missingDiagnosisFields(r).length &&
      (has(r.brand_id)
        ? r.brand_id !== brand?.id && (!plan.team || !brands.some((b) => b.id === r.brand_id))
        : !site || domain(r.brand_domain) !== site));
  }
  const missingDiagnosisFields = (r) => list(r?.missing_fields).filter((k) => Object.hasOwn(diagnosisFields, k));
  function diagnosisLabel(r) {
    if (r.status === "delivered") return "Report delivered";
    if (r.status === "refunded") return "Refunded";
    if (r.status === "void") return "Closed";
    if (r.status === "ready") return "In the queue";
    if (r.profile_complete === false) return "Waiting for brand details";
    return r.status === "paid" ? "Order confirmed" : "In progress";
  }
  const joinWords = (x) => x.length < 2 ? x.join("") : x.slice(0, -1).join(", ") + " and " + x.at(-1);
  function diagnosisStatusLine(r) {
    const missing = missingDiagnosisFields(r).map((k) => diagnosisFields[k]);
    if (missing.length) return `Still needed: ${joinWords(missing)}.`;
    return [
      "We have everything we need.",
      count(r.queue_position) ? `Queue position ${r.queue_position}.` : "",
      r.eta_date ? `Estimated delivery ${date(r.eta_date)}.` : "",
    ].filter(Boolean).join(" ");
  }
  // Without a brand, every order we still owe a report on is shown here.
  const brandlessDiagnoses = () => brand ? [] : list(diagnosisOrders).filter((r) =>
    safeId(r?.order_id) && ["paid", "ready", "in_progress"].includes(r.status));
  // Delivered reports this account can open. A report whose order belongs to
  // another brand in the workspace is left to that brand's page.
  let reportEntries = [], reportReadFailed = false;
  const reportUrl = (id) => "/report/" + (safeId(id) ? "?order_id=" + enc(id) : "");
  const deliveredDiagnoses = () => list(diagnosisOrders).filter((r) => r?.status === "delivered" && safeId(r.order_id) &&
    (!brand || !has(r.brand_id) || r.brand_id === brand.id || !brands.some((b) => b.id === r.brand_id))).reverse();
  // `id` is the order the document was read for. Without one, the server picks the
  // buyer's latest report, which also covers orders missing from the workspace list.
  function setReportEntries(doc, id) {
    const rep = doc?.view === "buyer" ? doc.report : null;
    const rows = deliveredDiagnoses().filter((r) => doc?.view !== "refunded" || r.order_id !== id);
    reportEntries = rows.map((r) => ({
      url: reportUrl(r.order_id), order_no: str(r.order_no),
      name: (brand && r.brand_id === brand.id && brand.name) || (r.order_id === id && str(rep?.brand)) || str(r.brand_name) || str(r.brand_domain),
    }));
    if (!rows.length && rep && !id) reportEntries = [{ url: reportUrl(), order_no: str(rep.orderLabel), name: str(rep.brand) }];
  }
  async function findReports() {
    const id = deliveredDiagnoses()[0]?.order_id;
    const path = "/diagnosis/report" + (id ? "?order_id=" + enc(id) : "");
    reportReadFailed = false;
    const doc = await api(path).catch(() => api(path)).catch(() => { reportReadFailed = true; return null; });
    if (!stopped) setReportEntries(doc, id);
  }
  const isPlaceholderName = () => !!domain(brand.name) && domain(brand.name) === domain(brand.domain);
  // The order view lists what is missing but never returns saved answers, so a
  // saved field stays blank with a note. Blank fields are not sent and keep their value.
  function diagnosisForm(r, linked, id) {
    const missing = missingDiagnosisFields(r);
    const suggest = linked || (!has(r.brand_id) && !str(r.brand_domain) && brands.length === 1);
    const key = str(brand?.category_key), brandName = !brand || isPlaceholderName() ? "" : str(brand.name);
    const offer = (k, value) => suggest && missing.includes(k) ? value : "";
    const hint = (k, text) => missing.includes(k) ? text : "Already saved. Leave blank to keep it.";
    const input = (name, label, k, value, text, attrs = "") =>
      `<label>${esc(label)}<input type="text" id="${id}${name}" value="${esc(value)}" aria-describedby="${id}${name}Hint" ${attrs}><span id="${id}${name}Hint" class="br-hint">${esc(text)}</span></label>`;
    const lines = (name, label, k, value, text) =>
      `<label>${esc(label)}<textarea id="${id}${name}" rows="4" aria-describedby="${id}${name}Hint">${esc(value)}</textarea><span id="${id}${name}Hint" class="br-hint">${esc(hint(k, text))}</span></label>`;
    const rivals = (brand ? rivalNames() : []).slice(0, 10).map((name) => {
      const site = domain(brand.competitor_domains?.[name]);
      return site && site !== name ? name + ", " + site : name;
    });
    const name = linked && !missing.includes("brand_name") ? ""
      : input("Name", "Brand name", "brand_name", str(r.brand_name) || offer("brand_name", brandName), "The name buyers know you by.", 'maxlength="120"');
    const site = linked ? ""
      : input("Domain", "Website domain", "brand_domain", str(r.brand_domain) || offer("brand_domain", str(brand?.domain)), "The site this diagnosis is for.", 'maxlength="253" inputmode="url" placeholder="yourbrand.com"');
    return `<div class="br-fields br-diag">${name}${site}
        ${input("Category", "Category", "category", offer("category", key && key !== "generic" ? categoryLabel(key) : ""), hint("category", "What you sell, in a few words."), 'maxlength="120" placeholder="Robot lawn mowers"')}
        ${lines("Points", "Selling points", "selling_points", "", "One per line, up to 10.")}
        ${lines("Rivals", "Competitors", "competitors", offer("competitors", rivals.join("\n")), "One per line, up to 10. Add a website after a comma: Rival, rival.com")}
      </div>`;
  }
  function diagnosisSection(r, linked, form = linked ? "diag" : "own") {
    if (!r) return "";
    const about = !str(r.brand_domain)
      ? brand ? "This diagnosis isn't linked to a brand yet. Confirm which brand it is for." : "Tell us which brand this diagnosis is for."
      : `This diagnosis is for ${r.brand_domain}${brand ? `, not ${brand.name}` : ""}.`;
    const notice = linked || !isOpenOrder(r) ? "" : `<p class="br-diag-note">${esc(about)} You can also use the link in your confirmation email.</p>`;
    return `<section class="br-section" id="${linked ? "brandDiagnosis" : form === "own" ? "orderDiagnosis" : "orderDiagnosis-" + form}" data-form="${form}">
      ${brandSectionHead("Diagnosis details", has(r.order_no) ? "Order " + r.order_no : "One-time diagnosis")}
      <div class="br-diag-status" role="status"><strong>${esc(diagnosisLabel(r))}</strong><span>${esc(diagnosisStatusLine(r))}</span></div>
      ${notice}
      ${editable() && isOpenOrder(r) ? diagnosisForm(r, linked, form) + (linked
        ? button("Save diagnosis details", "saveBrand", "diagnosis", "br-btn br-save")
        : button("Save diagnosis details", "saveDiagnosisOrder", r.order_id, "br-btn br-save")) : ""}
    </section>`;
  }
  // Each brandless order keeps its own form; its place in the list doesn't change on save.
  const diagnosisSections = () => brand
    ? diagnosisSection(linkedDiagnosis(), true) + diagnosisSection(unlinkedDiagnosis(), false)
    : brandlessDiagnoses().map((r, i) => diagnosisSection(r, false, i ? "own" + (i + 1) : "own")).join("");
  const diagnosisBox = () => `<div id="diagnosisSections">${diagnosisSections()}</div>`;
  // Repaint without losing typed text. If an order turns out to be unlinked,
  // what was typed moves into that order's own form.
  function paintDiagnosis(savedForm = "") {
    const box = $("diagnosisSections");
    if (!box) return;
    const typed = all("input, textarea", box)
      .filter((x) => x.value !== x.defaultValue && x.closest("[data-form]")?.dataset.form !== savedForm)
      .map((x) => [x.id, x.value]);
    box.innerHTML = diagnosisSections();
    for (const [id, value] of typed) {
      const el = $(id) || $(id.replace(/^diag/, "own"));
      if (el) el.value = value;
    }
  }
  function readDiagnosisForm(id) {
    const squash = (x) => x.replace(/\s+/g, " ").trim();
    const rows = (x) => textValue(x).split(/\r?\n/).map(squash).filter(Boolean);
    const name = squash(textValue(id + "Name")), category = squash(textValue(id + "Category"));
    const points = rows(id + "Points"), rivals = rows(id + "Rivals");
    const typedSite = textValue(id + "Domain"), site = typedSite ? normalizedRival(typedSite) : "";
    assert(!typedSite || site, errors.invalid_brand_domain);
    assert(points.length <= 10 && points.every((x) => x.length <= 300), errors.invalid_selling_points);
    const competitors = rivals.map((text) => {
      const cut = text.lastIndexOf(","), host = cut > 0 ? normalizedRival(text.slice(cut + 1).trim()) : "";
      return host ? { name: text.slice(0, cut).trim(), domain: host } : text;
    });
    assert(competitors.length <= 10 && competitors.every((x) => (x.name || x).length <= 120), errors.invalid_competitors);
    return {
      name, site,
      details: {
        ...(category ? { category } : {}),
        ...(points.length ? { selling_points: points } : {}),
        ...(competitors.length ? { competitors } : {}),
      },
    };
  }
  function mergeDiagnosisOrders(updated) {
    for (const r of list(updated)) {
      if (!safeId(r?.order_id)) continue;
      const known = list(diagnosisOrders);
      diagnosisOrders = known.some((x) => x.order_id === r.order_id)
        ? known.map((x) => x.order_id === r.order_id ? r : x) : [...known, r];
      if (order?.order_id === r.order_id) order = r;
    }
  }
  const pickBrand = (requested) => (plan.team && brands.find(b => b.id === requested)) ||
    brands.find(b => b.id === identity.brand_id) || brands.find(b => !b.audit_only) || brands[0];
  // The server creates the brand when it links an order to one. Pick it up here,
  // so the customer isn't asked to add it again.
  async function adoptDiagnosisBrand() {
    const ids = list(diagnosisOrders).map((r) => r?.brand_id).filter(safeId);
    if (brand || brandError || !ids.length) return false;
    const data = await optional(api("/brands"));
    const rows = list(data?.brands).filter(b => safeId(b?.id) && str(b.name));
    if (stopped || brand || !rows.length) return false;
    brands = rows;
    brand = brands.find(b => b.id === identity.brand_id) || brands.find(b => ids.includes(b.id)) || pickBrand();
    return true;
  }
  const findOrder = (id) => list(diagnosisOrders).find((r) => String(r.order_id) === String(id));
  // A refused save means the order changed since it was loaded: show where it stands now.
  async function diagnosisRefused(error) {
    if (!["no_pending_diagnosis_order", "diagnosis_order_not_linked", "profile_locked", "order_not_found"].includes(error.code)) throw error;
    await optional(readDiagnosisOrders());
    if (stopped) return;
    paintDiagnosis();
    throw error;
  }
  // An account with a tracked brand but no plan can still be waiting on a diagnosis.
  async function openDiagnosis() {
    await optional(readDiagnosisOrders());
    if (!stopped) order = linkedDiagnosis() || list(diagnosisOrders).find((r) => r.brand_id === brand.id && r.status === "in_progress") || unlinkedDiagnosis();
    if (!stopped) await findReports();
  }
  async function diagnosisReport() {
    await readDiagnosisOrders();
    if (stopped) return;
    const mine = diagnosisOrders
      .filter((r) => r.brand_id === brand.id)
      .reverse()
      .sort(
        (a, b) =>
          (timestamp(b.created_at) || 0) - (timestamp(a.created_at) || 0),
      );
    order = mine.find((r) => r.status === "delivered") || linkedDiagnosis() || mine[0] || unlinkedDiagnosis();
    if (safeId(order?.order_id) && order.brand_id === brand.id) {
      try { localStorage.setItem("citmark:report-brand:"+order.order_id,brand.id) } catch {}
    }
    if (order?.status !== "delivered" || !safeId(order.order_id)) {
      if (order?.status === "refunded") dataError = "This order has been refunded.";
      return findReports();
    }
    const doc = await optional(api("/diagnosis/report?order_id=" + enc(order.order_id)));
    if (stopped) return;
    setReportEntries(doc, order.order_id);
    if (doc?.view === "refunded") {
      dataError = "This order has been refunded.";
      return;
    }
    const rep = doc?.report;
    if (
      !rep ||
      !brandMatches(doc) ||
      (rep.domain
        ? domain(rep.domain) !== domain(brand.domain)
        : rep.brand !== brand.name)
    ) {
      dataError = "Diagnosis report unavailable.";
      return;
    }
    if (
      plan === permissions.none &&
      (!identity.tier || ["noplan", "none"].includes(identity.tier)) &&
      brand.audit_only === true &&
      order?.status === "delivered"
    )
      plan = permissions.diagnosis;
    if (!diag()) return;
    report = rep;
    voucher = doc.voucher;
    preview = str(
      rep.draft_preview ||
        rep.drafts?.[0]?.preview ||
        rep.fixes?.[0]?.draft_preview,
    )
      .split(/\r\n?|\n/)
      .slice(0, 3)
      .join("\n");
    current = diagnosisData(rep);
    emit("dashboard:reports", [
      {
        brand,
        orderId: order?.order_id,
        voucher,
        rep: { brand: rep.brand, deliveredOn: rep.deliveredOn },
      },
    ]);
  }
  // Publication is a separate server-verified event, not an inbox status.
  const isLlms = (d) => ["llms", "llms_deploy"].includes(str(d?.template_id).toLowerCase());
  const validPublicationUrl = (value) => {
    if (!str(value) || value.length > 2048 || !/^https?:\/\//i.test(value) || /[\s\x00-\x1f\x7f]/.test(value)) return false;
    try { return !!new URL(value).hostname; } catch { return false; }
  };
  const publication = (d) => {
    const p = d?.publish;
    return !isLlms(d) && p && validPublicationUrl(p.published_url) &&
      num(timestamp(p.published_at)) ? p : null;
  };
  const waiting = () => list(draftList).filter((d) => d.status === "waiting" && !publication(d));
  const published = () => list(draftList).filter((d) => !!publication(d));
  const publicationReadFailed = () =>
    !Array.isArray(draftList) || draftList.some((d) => !isLlms(d) &&
      (typeof d.published !== "boolean" || (d.published === true && !publication(d))));
  const publishedDate = (d) => publication(d)?.published_at;
  const publicationLabel = (d) => {
    const p = publication(d);
    return p ? "Published " + date(p.published_at, true) + " — " + p.published_url : "";
  };
  const FIX_CASE_LABEL = { absence: "Not mentioned", unselected: "Mentioned, not recommended", unrecognized: "Not recognized" };
  const fixCase = (d) => Object.hasOwn(FIX_CASE_LABEL, d?.case_class);
  const snapshotFix = (d) => fixCase(d) || d?.purpose_label === "Snapshot fix";
  const actionTitle = (d) => {
    const value = str(d?.action_title).trim();
    return value && value.split(/\s+/).length <= 8 && value.toLowerCase() !== "snapshot fix" ? value : "";
  };
  const caseEvidence = (d) => list(d?.case_evidence?.answers).find((a) => {
    if (!str(a?.answer_text) || !safeId(a?.answer_id)) return false;
    if (d.case_class === "absence") return a.verdict === "not_mentioned" && list(a.competitors).some(str);
    if (d.case_class === "unselected") return a.verdict === "mentioned_only";
    if (d.case_class === "unrecognized") return ["not_recognized", "misidentified"].includes(a.recognition);
    return false;
  });
  const requiresConfirmation = (d) => snapshotFix(d) &&
    (!fixCase(d) || d.needs_confirmation !== false || !actionTitle(d) || (!isLlms(d) && !validPublicationUrl(d.target_url)));
  const caseBadge = (d) => fixCase(d) ? tag(FIX_CASE_LABEL[d.case_class]) : "";
  const evidenceEngine = (v) => v === "aio" ? "Google AIO" : v === "ai_mode" ? "Google AI Mode" : RV_LABEL[rvEngine(v)] || str(v);
  const observationSection = () => observationItems.length ?
    `<section class="ledger-sec spaced" id="fixObservations" aria-labelledby="observationsTitle"><div class="sec-row" style="display:flex;flex-direction:row;align-items:flex-start;gap:.75rem"><h2 id="observationsTitle">Observations — not enough evidence to draft a fix yet</h2><span class="mono" style="flex-shrink:0">${fmt(observationItems.length)}</span></div>${
      observationItems.map((o) => `<article class="row observation-row"><div style="min-width:0;overflow-wrap:anywhere"><strong>${esc(o.question_short)}</strong><p class="mono small">${esc(list(o.engines).map(evidenceEngine).join(" · "))} · ${esc(date(o.run_started_at, true))}</p><p>${esc(o.fact_line)}</p><p class="muted">${esc(o.missing_line)}</p></div></article>`).join("")
    }${note("When there's enough evidence, an observation becomes a draft here.")}</section>` : "";
  const rejectedPublications = new Set();
  const hasDetailEvidence = (d) => Object.hasOwn(d || {}, "case_evidence") && !!d.case_evidence && typeof d.case_evidence === "object" && !Array.isArray(d.case_evidence);
  const mayRecordPublication = (d) => hasDetailEvidence(d) && editable() && !rejectedPublications.has(String(d?.draft_id)) && !isLlms(d) && Object.hasOwn(d || {}, "publish") &&
    ["waiting", "used"].includes(d?.status) && !!str(d?.content || d?.body) &&
    (snapshotFix(d) ? !requiresConfirmation(d) && !!caseEvidence(d) : !!str(d.facts?.correct_fact) && !!str(d.claim_excerpt));
  // A date-only publication is stored as UTC midnight. The 24-hour
  // tolerance accommodates the customer's calendar day across time zones.
  // Display/default use local calendar date; max uses the server's UTC rule.
  const publicationToday = () => {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")].join("-");
  };
  const publicationDateMax = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const draftBadge = (d) => requiresConfirmation(d) ? tag("Needs confirmation") : publication(d) ? tag("Published", "green") :
    d.published === true && !isLlms(d) ? tag("Publication unavailable") :
    tag(d.status === "waiting" ? "Review" : d.status === "used" ? "Used" : "Discarded", "muted");
  const publicationLine = (d) => {
    const p = publication(d);
    return p ? '<p class="mono small" style="overflow-wrap:anywhere" data-publication-record>Published ' +
      esc(date(p.published_at, true)) + " — " + (link(p.published_url, p.published_url) || esc(p.published_url)) + "</p>" : "";
  };
  const draftName = (d) => snapshotFix(d) ? actionTitle(d) :
    d.purpose_label ||
    d.title ||
    { "TPL-T5-B": "Contact the source", "TPL-T5-C": "Publish a correction" }[
      d.template_key || d.template_id
    ] ||
    "English draft";
  const draftContext = (d) => draftName(d) || str(d?.claim_excerpt);
  const draftById = (id) =>
    list(draftList).find((d) => String(d.draft_id) === String(id));
  const corresponds = (d, q) =>
    !!q && has(d.question_id) && has(q.id)
      ? String(d.question_id) === String(q.id)
      : !!q &&
        ((has(q.slot) &&
          has(d.slot) &&
          q.slot === d.slot &&
          (!d.run_id || d.run_id === current?.run.run_id)) ||
          (str(d.question_text) && q.text === d.question_text));
  const matchDraft = (q) => waiting().find((d) => corresponds(d, q));
  async function readDrafts() {
    if (!plan.studio || !brand) return;
    const requestedBrand = brand.id;
    const [data, badge] = (await Promise.allSettled([
      api("/agent/drafts?brand_id=" + enc(requestedBrand)), api("/agent/inbox/count"),
    ])).map(settledValue);
    if (stopped || brand?.id !== requestedBrand) return;
    const rows = Array.isArray(data?.drafts)
      ? data.drafts
          .filter(
            (d) =>
              draftMatches(d) &&
              safeId(d.draft_id) &&
              ["waiting", "used", "discarded"].includes(d.status),
          )
          .sort(
            (a, b) =>
              Number(b.status === "waiting") - Number(a.status === "waiting") ||
              (timestamp(b.created_at) || 0) - (timestamp(a.created_at) || 0),
          )
      : null;
    // List contract excludes URLs. Hydrate only declared publications
    // via canonical detail; four reads at a time. Failed detail is
    // unavailable, not an invented or empty publication.
    const recorded = list(rows).filter((d) => d.published === true && !isLlms(d));
    for (let offset = 0; offset < recorded.length; offset += 4) {
      await Promise.all(recorded.slice(offset, offset + 4).map(async (d) => {
        const doc = await optional(api("/agent/inbox/" + enc(d.draft_id)));
        if (stopped || brand?.id !== requestedBrand) return;
        if (doc && brandMatches(doc) && String(doc.draft_id) === String(d.draft_id) &&
            publication(doc) && timestamp(doc.publish.published_at) === timestamp(d.published_at)) {
          d.publish = doc.publish;
          d.retest = doc.retest;
        }
      }));
      if (stopped || brand?.id !== requestedBrand) return;
    }
    draftList = rows;
    // Observations have no brand identifiers of their own; only consume
    // the response to the current brand-filtered list request.
    const observed = data?.observations;
    const drafted = new Set(list(rows).map((d) => String(d.case_id)));
    const distinct = new Set();
    observationItems = Array.isArray(rows) && Number.isSafeInteger(observed?.count) && observed.count > 0 &&
      Array.isArray(observed.items) && observed.items.length === observed.count ?
      observed.items.filter((o) => safeId(o?.case_id) && fixCase(o) && str(o.question_short) &&
        Array.isArray(o.engines) && o.engines.length && num(timestamp(o.run_started_at)) &&
        str(o.fact_line) && str(o.missing_line) && !drafted.has(String(o.case_id)) &&
        !distinct.has(String(o.case_id)) && distinct.add(String(o.case_id))) : [];
    inboxCount = count(data?.waiting_count) ? data.waiting_count : (!plan.team && count(badge?.waiting) ? badge.waiting : null);
    if (!draftById(selected)) selected = draftList?.[0]?.draft_id;
  }
  async function fetchDetail(meta) {
    const key = meta.run_id;
    assert(safeId(key));
    if (!details.has(key)) {
      const doc = await api(historyPath + "/" + enc(key)).catch(() => api(historyPath + "/" + enc(key)));
      const point = measure(doc, meta);
      details.set(key, point);
    }
    return details.get(key);
  }
  const scorePoints = new Map();
  // Score-sourced trajectory point: for landed runs whose detail document
  // carries no usable answers array, the rate comes from the document's own
  // score projection — standard-seat by_engine sums first (the header
  // caliber); the all-engine headline value only when by_engine is absent,
  // and that caliber change is itself a segment boundary (caliber field).
  // The sentinel signature keeps these points out of movers pairing, which
  // stays answers-only.
  function scorePoint(doc, meta) {
    if (doc?.run?.brand_id !== brand.id || doc.run.run_id !== meta.run_id) return null;
    const sc = doc.score;
    if (!sc || typeof sc.value !== "number") return null;
    const run = {
      ...meta,
      ...doc.run,
      runs_charged: doc.runs_charged ?? doc.run.runs_charged,
    };
    const metaHash = str(meta.question_set_hash) || str(meta.question_set_version),
      docHash = str(doc.run.question_set_hash) || str(doc.run.question_set_version);
    run.question_set_hash =
      metaHash && docHash && metaHash !== docHash
        ? null
        : docHash || metaHash || null;
    let h = 0, n = 0;
    const be = sc.by_engine && typeof sc.by_engine === "object" ? sc.by_engine : null;
    if (be)
      for (const [k, v] of Object.entries(be)) {
        const i = seat(rvEngine(k));
        if (i === undefined || i >= 5) continue;
        if (typeof v?.hits === "number" && typeof v?.n_valid === "number") {
          h += v.hits;
          n += v.n_valid;
        }
      }
    let value, caliber;
    if (n > 0) { value = rate(h, n); caliber = "std"; }
    else {
      h = num(sc.hits);
      n = num(sc.n_valid);
      value = sc.value;
      caliber = "headline";
    }
    if (!(n > 0)) return null;
    return {
      run, value, h, n,
      window: winOf(doc),
      complete: true,
      signature: "score:" + run.run_id,
      caliber,
      scoreSourced: true,
    };
  }
  async function fetchPoint(meta) {
    const key = meta.run_id;
    assert(safeId(key));
    if (details.has(key)) return details.get(key);
    if (scorePoints.has(key)) return scorePoints.get(key);
    const doc = await api(historyPath + "/" + enc(key)).catch(() => api(historyPath + "/" + enc(key)));
    let point = null, err = null;
    try { point = measure(doc, meta); } catch (e) { err = e; }
    if (!point || !(point.n > 0)) {
      const sp = scorePoint(doc, meta);
      if (sp) { scorePoints.set(key, sp); return sp; }
    }
    if (point) { details.set(key, point); return point; }
    throw err || new Error("Snapshot unavailable for this brand.");
  }
  const byTime = (x) => timestamp(x.run.started_at);
  const enginesKey = (run) =>
    Array.isArray(run?.engines) && run.engines.length
      ? [...new Set(run.engines)].sort().join(",")
      : null;
  const hashKey = (run) =>
    str(run?.question_set_hash) || str(run?.question_set_version) || null;
  const comparable = (a, b) =>
    a?.complete &&
    b?.complete &&
    enginesKey(a.run) !== null &&
    enginesKey(a.run) === enginesKey(b.run) &&
    a !== b &&
    byTime(a) < byTime(b) &&
    str(a.run.question_set_hash) &&
    a.run.question_set_hash === b.run.question_set_hash &&
    a.signature === b.signature &&
    a.run.mix_version === b.run.mix_version &&
    a.run.evidence_sufficient !== false &&
    b.run.evidence_sufficient !== false;
  const earlier = () => past.at(-1);
  // Trajectory series: loose same-hash runs in time order, withheld runs
  // as gap markers, current last (a gap when its evidence is withheld).
  function trajSeries() {
    const pts = [...trajPast];
    if (current)
      pts.push(withheld.has(current.run.run_id)
        ? { gap: true, run: { run_id: current.run.run_id, started_at: current.run.started_at, question_set_hash: current.run.question_set_hash, mix_version: current.run.mix_version ?? null, engines: Array.isArray(current.run.engines) ? current.run.engines : null } }
        : current);
    return pts;
  }
  // Segments split at gaps, at breakpoints, and at mix_version changes:
  // the line never connects across any of them.
  function trajSegments(points) {
    const segs = [];
    let run = [];
    const flush = () => { if (run.length) segs.push(run); run = []; };
    for (const p of points) {
      if (p.gap) { flush(); continue; }
      const prev = run.at(-1);
      if (prev) {
        const broken = breaks.some(
          (s) =>
            s.date > prev.run.started_at.slice(0, 10) &&
            s.date <= p.run.started_at.slice(0, 10),
        );
        const pk = enginesKey(prev.run), ck = enginesKey(p.run);
        const ph = hashKey(prev.run), ch = hashKey(p.run);
        if (broken || prev.run.mix_version !== p.run.mix_version || pk === null || ck === null || pk !== ck || ph === null || ch === null || ph !== ch || (prev.caliber || "std") !== (p.caliber || "std")) flush();
      }
      run.push(p);
    }
    flush();
    return segs;
  }
  function trajBreaks(points) {
    const out = [];
    const realIdx = [];
    points.forEach((p, i) => { if (!p.gap) realIdx.push(i); });
    for (let k = 1; k < realIdx.length; k++) {
      const a = points[realIdx[k - 1]], b = points[realIdx[k]];
      const gapBetween = realIdx[k] - realIdx[k - 1] > 1;
      const broken = breaks.some(
        (s) =>
          s.date > a.run.started_at.slice(0, 10) &&
          s.date <= b.run.started_at.slice(0, 10),
      );
      const ak = enginesKey(a.run), bk = enginesKey(b.run);
      const ah = hashKey(a.run), bh = hashKey(b.run);
      const separated =
        gapBetween || broken ||
        a.run.mix_version !== b.run.mix_version ||
        ak === null || bk === null || ak !== bk ||
        ah === null || bh === null || ah !== bh ||
        (a.caliber || "std") !== (b.caliber || "std");
      if (!separated) continue;
      let label = null;
      if (ak !== null && bk !== null && ak !== bk) label = "Engine set changed";
      else if (ah !== null && bh !== null && ah !== bh) label = "Question set changed";
      else if (a.run.mix_version !== b.run.mix_version || broken) label = "Run format changed";
      if (label)
        out.push({
          at: new Date((Date.parse(a.run.started_at) + Date.parse(b.run.started_at)) / 2).toISOString(),
          label,
        });
    }
    return out;
  }
  function unpackDiff(data) {
    assert(Array.isArray(data?.questions));
    const out = [];
    for (const q of data.questions) {
      if (q.question_text_changed || !has(q.slot)) continue;
      for (const r of list(q.engines)) {
        if (!(seat(r.engine) < 5)) continue;
        const a = r.before,
          b = r.after,
          ok =
            a?.status === "ok" &&
            b?.status === "ok" &&
            typeof a.brand_mentioned === "boolean" &&
            typeof b.brand_mentioned === "boolean";
        if (!ok) continue;
        out.push({
          ...r,
          slot: q.slot,
          text:
            q.question_text_after ??
            q.question_text_before ??
            "Wording unavailable",
          flip:
            r.mention_flip === true && a.brand_mentioned !== b.brand_mentioned
              ? b.brand_mentioned
                ? "Gained"
                : "Dropped"
              : "",
        });
      }
    }
    return out.sort(
      (a, b) =>
        Number(!!b.flip) - Number(!!a.flip) ||
        Number(!!b.answer_changed) - Number(!!a.answer_changed),
    );
  }
  const diffUrl = (a, b) =>
    historyPath +
    "/diff?" +
    new URLSearchParams({
      brand: brand.id,
      from_run: a.run.run_id,
      to_run: b.run.run_id,
    });
  async function loadComparison(before, after) {
    const d = await api(diffUrl(before, after));
    assert(
      brandMatches(d) &&
        (!d.from_run_id || d.from_run_id === before.run.run_id) &&
        (!d.to_run_id || d.to_run_id === after.run.run_id),
    );
    return unpackDiff(d);
  }
  let breaks = [],
    withheld = new Set(),
    verified = false;
  let trajPast = [], fusWindowPast = [];
  function validPair(a, b) {
    return (
      verified &&
      comparable(a, b) &&
      ![a, b].some((p) => withheld.has(p.run.run_id)) &&
      !breaks.some(
        (s) =>
          s.date > a.run.started_at.slice(0, 10) &&
          s.date <= b.run.started_at.slice(0, 10),
      )
    );
  }
  async function readSnapshots({ finishedRun = null } = {}) {
    const route = parseRoute();
    const histUrl = historyPath + "?brand=" + enc(brand.id) + "&limit=50";
    const data = await api(histUrl).catch(() => api(histUrl));
    assert(Array.isArray(data.runs));
    limitWeeks = data.locked_weeks;
    inflight = data.runs.filter(
      (r) =>
        r.brand_id === brand.id &&
        safeId(r.run_id) &&
        RV_ACTIVE.has(rvStatus(r)),
    );
    // A queue entry and a saved row can share one run identity during handoff.
    // Never use an active snapshot itself as the previous published report.
    const activeIds = new Set(inflight.flatMap(r => [r.run_id, r.snapshot_id]).filter(safeId));
    const seen = new Set();
    runs = data.runs
      .filter(
        (r) =>
          r.brand_id === brand.id &&
          safeId(r.run_id) &&
          (r.run_id === finishedRun || (!activeIds.has(r.run_id) && !activeIds.has(r.snapshot_id))) &&
          !seen.has(r.run_id) &&
          seen.add(r.run_id) &&
          ["done", "complete", "completed", "partial"].includes(r.status) &&
          !(r.surface === "ai_mode" || (r.engines?.length === 1 && r.engines[0] === "ai_mode")),
      )
      .sort((a, b) => timestamp(b.started_at) - timestamp(a.started_at));
    resumeInflight(data.runs);
    if (!runs.length) {
      if (route.route === "snapshot-report" || route.object) current = null;
      if (data.runs.length) dataError = "No completed snapshot available.";
      return;
    }
    const pinBrand = new URLSearchParams(location.search).get("brand");
    if (route.route === "snapshot-report" && (!safeId(route.object) || (pinBrand && pinBrand !== brand.id))) {
      current = null;
      dataError = "This snapshot is unavailable for the current brand.";
      return;
    }
    const requested = finishedRun || (route.route === "tools-p6" ? null : route.object);
    const idx = requested ? runs.findIndex((r) => r.run_id === requested) : 0;
    if (idx < 0) {
      if (requested && inflight.some((r) => r.run_id === requested)) {
        current = null;
        return;
      }
      if (route.route === "snapshot-report" || route.object) current = null;
      dataError = "This snapshot is unavailable for the current brand.";
      return;
    }
    const next = await fetchDetail(runs[idx]);
    if (finishedRun) { past = []; diff = changes = null; }
    current = next;
    fusWindowPast=[];
    emit("dashboard:snapshot", { run: current.run, count: current.runs });
    // Phase 1 ends here: the current report is enough to render the body.
    // The timeline/comparison backfill (phase 2) runs behind it and fills
    // its cells in place when it lands; it never gates the body.
    const end = byTime(current);
    backfillPending = !!(
      num(end) &&
      str(current.run.question_set_hash) &&
      runs.length >= 2
    );
    const backfill = backfillPending ? runBackfill(idx, end) : null;
    const actions = route.route === "snapshot-report" ? null : loadOvActions();
    if (finishedRun || route.route === "snapshot-report") await Promise.all([backfill, actions]);
  }

  let backfillEpoch = 0;
  async function runBackfill(idx, end) {
    const bfEpoch = ++backfillEpoch,
      bfBrand = brand.id,
      bfRun = current.run.run_id;
    const stale = () =>
      bfEpoch !== backfillEpoch ||
      brand?.id !== bfBrand ||
      current?.run?.run_id !== bfRun;
    try {
      const [bp, series] = await Promise.all([
        api(
          "/public/breakpoints?from=" +
            new Date(end - 90 * 86400000).toISOString().slice(0, 10) +
            "&to=" +
            current.run.started_at.slice(0, 10),
        ),
        api("/impact/score-series?brand_domain=" + enc(brand.domain)),
      ]);
      assert(
        Array.isArray(bp?.breakpoints ?? bp) && Array.isArray(series?.points),
      );
      if (stale()) return;
      breaks = bp.breakpoints ?? bp;
      withheld = new Set(
        series.points
          .filter((p) => p.evidence_sufficient === false)
          .map((p) => p.run_id),
      );
      verified = true;
      // Bound simultaneous reads and preserve chronological ordering.
      const candidates = runs
        .slice(idx + 1)
        .filter(
          (r) =>
            num(timestamp(r.started_at)) &&
            end - timestamp(r.started_at) <= 90 * 86400000 &&
            true,
        );
      // Trajectory series (SPEC §74 caliber): every candidate
      // enters on its own valid cells; withheld runs enter as gaps.
      // The strict pair list (past / movers / diff) is unchanged.
      fusWindowPast = [];
      const ownWindowGate = fusSelection(current).wire;
      trajPast = candidates
        .filter((r) => withheld.has(r.run_id))
        .map((r) => ({ gap: true, run: { run_id: r.run_id, started_at: r.started_at, question_set_hash: str(r.question_set_hash) || str(r.question_set_version) || null, mix_version: r.mix_version ?? null, engines: Array.isArray(r.engines) ? r.engines : null } }));
      for (let i = 0; i < candidates.length && !stopped; i += 4) {
        const batch = await Promise.allSettled(candidates.slice(i, i + 4).map((r) => withheld.has(r.run_id) && !ownWindowGate ? Promise.resolve(null) : fetchPoint(r)));
        if (stopped || stale()) return;
        if (batch.some(result => result.status === "rejected"))
          timelineError = "Some history is unavailable. Refresh to retry.";
        for (const m of batch.map(settledValue)) {
          if (!m) continue;
          if (!withheld.has(m.run.run_id) && !trajPast.some((p) => p.run.run_id === m.run.run_id))
            trajPast.push(m);
          else if (ownWindowGate && fusSelection(m).wire) fusWindowPast.push(m);
          if (
            !withheld.has(current.run.run_id) &&
            m && validPair(m, current) &&
            (!earlier() || byTime(m) < byTime(past[0]))
          )
            past.unshift(m);
        }
      }
      trajPast.sort((a, b) => byTime(a) - byTime(b));
    } catch {
      timelineError = "Some history is unavailable. Refresh to retry.";
    }
    if (!stale() && earlier()) {
      try {
        diff = await loadComparison(earlier(), current);
        changes = diff.filter((r) => r.flip);
      } catch {
        comparisonError = "Comparison unavailable. Refresh to retry.";
      }
    }
    if (stale()) return;
    backfillPending = false;
    refillOverview();
  }

  // Phase-2 refill: swap only the backfill-dependent cells of the Overview
  // body. The body itself is never re-rendered, so scroll and focus stay.
  function refillOverview() {
    if (view !== "overview" || !current) return;
    const m = current, p = earlier();
    const tl = document.querySelector("[data-ov-timeline]");
    if (tl && tl.dataset.ovRun !== String(m.run.run_id)) return;
    if (rvWaitingState()) {
      // Fill a still-unmounted trajectory on the same published report only.
      // Leave its existing body and chart intact when a later snapshot is running.
      if (!backfillPending && tl?.dataset.ovRun === String(m.run.run_id) &&
          tl.querySelector("#fusTraj") && !tl.querySelector("#fusTraj svg") && !tl.querySelector("#fusTraj .fusion-empty")) {
        fusDrawTraj();
      }
      return;
    }
    if (dialog.open) return;
    const fx = $("ovFixesVal");
    if (fx) { const open = ovWaitingDrafts(); fx.textContent = open ? fmt(open.length) + " open" : "—"; }
    fusRefillWorth(m);
    const mv = document.querySelector("[data-ov-movers]");
    if (mv) mv.innerHTML = fusMovers(m);
    const eg = document.querySelector("[data-ov-engines]");
    if (eg) eg.innerHTML = fusEngRows(m);
    const aq = document.querySelector("[data-ov-actions]");
    if (aq) aq.innerHTML = fusActions();
    fusDrawTraj();
  }

  function ovTimelineSeg(m) {
    const p = earlier();
    const board = (cls) =>
      `<section class="chart-board${cls}"><div class="chart-top"><strong>5-Engine Mention Rate Trajectory</strong><div class="seg">${[30, 90].map((n) => button(n + " days", "range", n, range === n ? "on" : "", "aria-pressed=" + (range === n))).join("")}</div></div><div id="plot"></div></section>`;
    return `<div data-ov-timeline>${p ? board("") : backfillPending ? board(" ov-pending") : comparePrompt()}
 ${timelineError && p ? retry(timelineError) : ""}</div>`;
  }

  function ovMoversSeg(m) {
    const p = earlier();
    return `<div data-ov-movers>${p
      ? `<div class="kicker">Since ${date(p.run.started_at)}</div>${title("Question movers", goBtn("tools-p6", "Timeline \u2192", "sec-link"))}${
          changes
            ?.slice(0, 5)
            .map(
              (r) =>
                `<div class="mover-item"><div class="mover-top">${tag(r.flip.toUpperCase(), r.flip === "Gained" ? "green" : "red")}${engines[seat(r.engine)][0]}</div><div class="mover-q">${esc(r.text)}</div></div>`,
            )
            .join("") ||
          (diff?.length
            ? note("No mention changes observed.")
            : retry(comparisonError || "No comparable answers returned."))
        }`
      : title("Snapshot coverage") +
        note(
          `${m.questions.filter((q) => q.n === 5).length} questions have results from all five standard engines.`,
        ) +
        goBtn("questions", "Inspect answers \u2192")}</div>`;
  }

  function quota() {
    if (!quotaRead) {
      quotaRead = optional(api("/billing/points")).then(data => {
        if (!stopped) {
          credits = data;
          updateMonthlyRunNotice();
          emit(credits ? "dashboard:quota" : "dashboard:quota-error", credits);
        }
      }).finally(() => { quotaRead = null; });
    }
    return quotaRead;
  }

  const comparePrompt = () =>
    timelineError
      ? retry(timelineError)
      : note(
          "Run a 2nd snapshot to compare. Use the same question set and engine coverage.",
        ) + (plan.track && editable()
          ? `<div class="actions">${button("Re-run last snapshot →", "retest", "", "btn-primary")}</div>`
          : "");
  const swatch = (i) =>
    `<i class="swatch" style="background:var(--e-${engines[i][1]})"></i>`;
  const bar = (value, color) =>
    `<div class="bar-track">${num(value) ? `<div class="bar-fill" style="width:${value}%;background:var(--${color})"></div>` : ""}</div>`;
  const delta = (v, b) =>
    num(v) && num(b) ? `${v > b ? "+" : ""}${(v - b).toFixed(1)} pp` : "—";
  function highlights(text) {
    const name = str(current?.run.brand_name) || str(brand.name);
    if (!name) return esc(text);
    const pattern = [...new Set([name, name.trim().split(/\s+/)[0]])]
      .map((s) => s.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&"))
      .join("|");
    return String(text)
      .split(
        new RegExp(
          "(?<![\\p{L}\\p{N}])(" + pattern + ")(?![\\p{L}\\p{N}])",
          "giu",
        ),
      )
      .map((s, i) => (i % 2 ? `<mark class="hl-you">${esc(s)}</mark>` : esc(s)))
      .join("");
  }
  const domainsSet = () =>
    Object.values(brand?.competitor_domains || {}).some(value => domain(value));
  const guideRivals = () =>
    `<p>Add competitors and their domains, then run a snapshot.</p><div class="actions">${competitorButton("Add competitors")}${runButton()}</div>`;
  function runButton() {
    return plan.track && editable()
      ? button("Run snapshot →", "run", "", "btn-primary")
      : diag()
        ? button("Upgrade to Growth →", "upgrade")
        : "";
  }
  function race() {
    const rows = current
      ? [
          { name: current.run.brand_name || brand.name, value: current.value },
          ...current.rivals,
        ]
      : [];
    return (
      rows
        .map(
          (r, i) =>
            `<div class="share-row ${i ? "" : "you"}"><span>${esc(r.name)}${i ? "" : " (You)"}</span>${bar(r.value, i ? "cm-muted" : "cm-accent")}<span class="mono">${pct(r.value)}</span></div>`,
        )
        .join("") +
      (!domainsSet() && !diag()
        ? guideRivals()
        : !current?.rivals.length
          ? note("Rival mention rates unavailable. A rival rate needs a mention judgment for every valid standard-engine answer in this snapshot.")
          : "")
    );
  }
  const allowedSources = (m) =>
    plan.studio ? m.sources : m.sources.slice(0, 3);
  function sources(m, full = false) {
    const records = allowedSources(m);
    const rowOf = (s, withUrls) =>
      `<div class="src-mini-row ${within(s.domain, domain(brand.domain)) ? "you" : ""}"><div>${esc(s.domain)}${within(s.domain, domain(brand.domain)) ? " · Your site" : ""}${withUrls ? [...(s.urls || [])].map((u) => `<p class="mono small">${link(u, u)}</p>`).join("") : ""}</div><span class="mono">${fmt(s.count)} cites</span></div>`;
    if (full === "top8" && records.length > 8) {
      const k = records.length - 8;
      return (
        records.slice(0, 8).map((s) => rowOf(s, false)).join("") +
        `<div id="srcMore" hidden>${records.slice(8).map((s) => rowOf(s, false)).join("")}</div>` +
        `<button type="button" class="btn-subtle src-more-btn" data-act="srcMore" data-val="${k}" aria-expanded="false" aria-controls="srcMore">+ ${k} more sources</button>`
      );
    }
    return (
      records
        .slice(0, full ? records.length : 4)
        .map((s) => rowOf(s, full && plan.studio))
        .join("") || note("No source domains recorded.")
    );
  }
  function chart() {
    if (!$("plot") || !earlier()) return;
    const points = [...past, current].filter(
      (p) => byTime(current) - byTime(p) <= range * 86400000,
    );
    if (points.length < 2) {
      $("plot").innerHTML = note(
        "No comparable earlier snapshot in this range.",
      );
      return;
    }
    const w = Math.max(246, Math.floor($("plot").clientWidth)),
      x0 = 44,
      x1 = w - 18,
      y0 = 174,
      y1 = 22;
    const max = Math.min(
        100,
        Math.max(
          15,
          Math.ceil(Math.max(...points.map((p) => p.value)) / 15) * 15,
        ),
      ),
      steps = max === 100 ? 4 : 3;
    const x = (p) =>
      x0 +
      ((byTime(p) - byTime(points[0])) * (x1 - x0)) /
        (byTime(current) - byTime(points[0]));
    const y = (p) => y0 - ((y0 - y1) * p.value) / max;
    const line = points
      .map((p, i) => `${i ? "L" : "M"} ${x(p)} ${y(p)}`)
      .join(" ");
    let lastX = -100;
    const ticks = points
      .map((p, i) => {
        if (i !== points.length - 1 && (x(p) - lastX < 72 || x1 - x(p) < 82))
          return "";
        lastX = x(p);
        return `<text x="${lastX}" y="202" text-anchor="${i === points.length - 1 ? "end" : i ? "middle" : "start"}">${date(p.run.started_at)}</text>`;
      })
      .join("");
    const desc = (p) =>
      `${date(p.run.started_at, true)} · ${pct(p.value)} · ${fmt(p.h)} of ${fmt(p.n)} valid`;
    $("plot").innerHTML =
      `<svg id="chart" viewBox="0 0 ${w} 212" role="img" aria-label="Standard mention rate from zero to ${max}%" font-size="11" font-family="IBM Plex Mono" fill="var(--cm-muted)">
 <defs><linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e8541e" stop-opacity=".3"/><stop offset="1" stop-color="#e8541e" stop-opacity="0"/></linearGradient></defs>
 ${Array.from({ length: steps + 1 }, (_, i) => `<line x1="${x0}" x2="${x1}" y1="${y0 - (i * (y0 - y1)) / steps}" y2="${y0 - (i * (y0 - y1)) / steps}" stroke="currentColor" stroke-opacity=".13" stroke-dasharray="3 4"/><text data-tick="${i}" x="2" y="${y0 + 4 - (i * (y0 - y1)) / steps}">${(i * max) / steps}%</text>`).join("")}
 <path id="chartArea" d="${line} L ${x1} ${y0} L ${x0} ${y0} Z" fill="url(#areaGrad)"/>
 <path id="chartLine" d="${line}" fill="none" stroke="var(--cm-accent)" stroke-width="2.6" stroke-linejoin="round"/>
 ${points.map((p) => `<circle cx="${x(p)}" cy="${y(p)}" r="5" tabindex="0" aria-label="${desc(p)}" data-rate="${p.value}" fill="var(--cm-accent)" stroke="var(--cm-surface)" stroke-width="2"><title>${desc(p)}</title></circle>`).join("")}${ticks}</svg><div id="chartReadout" class="mono">${desc(current)}</div>`;
    all("#chart circle").forEach((c, i) => {
      c.onfocus = c.onpointerenter = () => {
        $("chartReadout").textContent = desc(points[i]);
      };
    });
  }
  function orderStatus() {
    const d = order.delivery_status;
    const done = d?.progress?.done,
      total = d?.progress?.total;
    const pctDone =
      num(done) && num(total) && total > 0
        ? Math.min(100, Math.round((done * 100) / total))
        : 0;
    const meta = [
      num(done) && num(total) ? `${fmt(done)} / ${fmt(total)} answers` : "",
      count(order.queue_position) ? `Queue #${order.queue_position}` : "",
      order.eta_date ? `Est. ${date(order.eta_date)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      `<div class="diag-wait" role="status">` +
      `<div class="diag-wait-top"><strong>$29 Deep Diagnosis · ${esc(order.profile_complete === false ? "Complete brand profile to start" : diagnosisLabel(order))}</strong>${meta ? `<span class="mono diag-wait-meta">${esc(meta)}</span>` : ""}</div>` +
      (pctDone
        ? `<div class="diag-wait-bar"><i style="width:${pctDone}%"></i></div>`
        : "") +
      `<div class="diag-wait-foot"><span>We&rsquo;ll email your full report and bilingual voice briefing as soon as it finishes.</span><div class="actions">${order.profile_complete === false ? goBtn("brand-edit", "Complete brand profile →", "btn-primary") : link("/sample-report/", "While you wait: Sample report →", "btn-outline")}${d?.failure ? goBtn("help", "Delivery issue · Help", "btn-outline") : ""}</div></div>` +
      `</div>`
    );
  }
  function reportStrip() {
    const [{ url, name }] = reportEntries;
    return `<div class="diag-wait" role="status"><div class="diag-wait-top"><strong>$29 Deep Diagnosis · Report ready</strong></div>` +
      `<div class="diag-wait-foot"><span>Your report${name ? " for " + esc(name) : ""} is ready to read.</span><div class="actions">${link(url, "Open diagnosis report", "btn-primary")}</div></div></div>`;
  }
  const diagnosisStrip = () => reportEntries.length ? reportStrip() : order ? orderStatus() : "";
  // Overview entry frames. Rendering reference: Codex V02, MD5 c38ee0d1.
  const entryEngineIcons = {"chatgpt":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z\"/></svg>","gemini":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81\"/></svg>","aio":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z\"/></svg>","perplexity":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z\"/></svg>","bing_aimode":"<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M4.842.005a.966.966 0 01.604.142l2.62 1.813c.369.256.492.352.637.496.471.47.752 1.09.797 1.765l.008.847.003 1.441.004 13.002.144-.094 7.015-4.353.015.003.029.01c-.398-.17-.893-.339-1.655-.566l-.484-.146c-.584-.18-.71-.238-.921-.38a2.009 2.009 0 01-.37-.312 2.172 2.172 0 01-.41-.592L11.32 9.063c-.166-.444-.166-.49-.156-.63a.92.92 0 01.806-.864l.094-.01c.044-.005.22.023.29.044l.052.021c.06.026.16.075.313.154l3.63 1.908a6.626 6.626 0 013.292 4.531c.194.99.159 2.037-.102 3.012-.216.805-.639 1.694-1.054 2.213l-.08.099-.047.05c-.01.01-.013.01-.01.002l.043-.074-.072.114c-.011.031-.233.28-.38.425l-.17.161c-.22.202-.431.36-.832.62L13.544 23c-.941.6-1.86.912-2.913.992-.23.018-.854.008-1.074-.017a6.31 6.31 0 01-1.658-.412c-1.854-.738-3.223-2.288-3.705-4.195a8.077 8.077 0 01-.121-.57l-.046-.325a1.123 1.123 0 01-.014-.168l-.006-.029L4 11.617 4.01.866a.981.981 0 01.007-.111.943.943 0 01.825-.75z\"/></svg>"};
  const entryRoundCount = 3;
  const entryArrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12h14.7M13 6l6 6-6 6"/></svg>';
  const entryExternalArrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>';

  function entryDecisionLink(url, label, kind, external = false) {
    const safe = cleanUrl(url, true);
    if (!safe) return "";
    return `<a class="${kind}" href="${esc(safe)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${esc(label)}${kind.includes("entry-cta") ? entryArrow : entryExternalArrow}</a>`;
  }
  function entryDecisionButton(destination, label, external = false) {
    const attr = external ? "data-go" : destination === "run" ? "data-act" : "data-go";
    const style = external ? "entry-tint-link entry-nav-link" : "btn-primary entry-cta";
    return `<button type="button" ${attr}="${destination}" class="${style}">${esc(label)}${external ? entryExternalArrow : entryArrow}</button>`;
  }

  function entryHead(step, first, second, intro) {
    return `<header class="entry-head"><p class="kicker">Overview / ${esc(step)}</p>` +
      `<h1 class="entry-title"><span>${esc(first)}</span> <span>${esc(second)}</span></h1>` +
      `<p class="entry-intro">${esc(intro)}</p></header>`;
  }
  function entryCatState() {
    const key = str(brand?.category_key);
    const label = key === "generic" ? "General question bank" : categoryLabel(key);
    if (brand?.category_intent_pending)
      return { state: "review", key, label };
    if (key === "generic") return { state: "fallback", key, label };
    if (key) return { state: "classified", key, label };
    return { state: "classifying", key, label };
  }
  function entryCategoryCard() {
    const { state, key, label } = entryCatState();
    const pending = !key;
    const value = pending ? "Setting your category from your site…" : label;
    const note = pending
      ? "Your first snapshot's questions are picked once your category is set."
      : state === "fallback" ? "None of the listed categories fit your brand yet."
        : "Questions for your runs are drawn from this category.";
    const meta = key && key !== "generic" ? '<span class="entry-cat-meta">Set from your site</span>' : "";
    const change = editable() && (state === "classified" || state === "fallback")
      ? '<button type="button" data-act="catChangeEntry" class="entry-text-action">Change <span class="entry-chev" aria-hidden="true">›</span></button>'
      : "";
    const receipt = state === "review"
      ? '<p class="entry-cat-receipt"><strong>Correction submitted.</strong> Your category stays the same until we approve a change.</p>' +
        (editable() ? button("Withdraw and choose again", "catWithdrawEntry", "", "entry-withdraw") : "")
      : "";
    return `<section class="entry-cat" aria-label="Brand category" data-state="${state}">` +
      '<p class="entry-cat-part"><span class="entry-cat-dot" aria-hidden="true"></span><span class="mono">Brand category</span></p>' +
      `<div class="entry-cat-row"><div class="entry-cat-value"><strong class="entry-cat-name">${esc(value)}</strong>${meta}</div>${change}</div>` +
      (state !== "review" || pending ? `<p class="entry-cat-note">${esc(note)}</p>` : "") + receipt + '</section>';
  }
  function entryUpsell() {
    return (
      `<div class="entry-upsell"><div class="kicker">Optional / Subscription</div>` +
      `<p>See how AI mentions change over time.</p>` +
      entryDecisionButton("billing", "Monitor this brand over time", true) +
      `</div>`
    );
  }
  function entryStatusRail(title, rows, upsell) {
    return (
      `<aside class="entry-rail"><div class="entry-rail-head"><h2>${esc(title)}</h2></div>` +
      rows
        .map(
          ([dot, main, sub]) =>
            `<div class="entry-status"><span class="entry-dot ${dot}"></span><div><strong>${esc(main)}</strong><p>${esc(sub)}</p></div></div>`,
        )
        .join("") +
      (upsell ? entryUpsell() : "") +
      `</aside>`
    );
  }
  function entryFrame01() {
    const b = brand.name;
    return (
      `<div class="entry"><div class="entry-main">` +
      entryHead("Get started", `See where ${b}`, "shows up in AI.", `Start with a one-time diagnosis. See what AI says about ${b}, which rivals it mentions, and what it cites.`) +
      `<div class="entry-decision"><div class="entry-decision-label mono">One-time diagnosis</div>` +
      `<div class="entry-price"><strong>$29</strong><span class="entry-quiet">No subscription required</span></div>` +
      `<div class="actions">${entryDecisionLink(diagnosisHref(), "Get a $29 diagnosis", "btn-primary entry-cta")}</div>` +
      entryDecisionLink("/sample-report/", "View sample report", "entry-small-link", true) +
      `</div></div>` +
      `<aside class="entry-rail"><div class="entry-rail-head"><h2>Inside the diagnosis</h2><span class="mono">One-time report</span></div>` +
      [["01", "Brand mentions", "See how AI answers talk about your brand."], ["02", "Rival mentions", "Find out which other brands show up."], ["03", "Cited sources", "See which pages AI answers reference."]]
        .map(([i, t, s]) => `<div class="entry-inside"><span class="mono entry-idx">${i}</span><div><strong>${t}</strong><p>${s}</p></div></div>`)
        .join("") +
      `<div class="entry-example"><div class="kicker">Example buyer question</div><p>Which tools track AI answers about my brand?</p></div>` +
      `</aside></div>`
    );
  }
  function entryDiagFrame(kind) {
    const details = kind === "details";
    return (
      `<div class="entry"><div class="entry-main">` +
      entryHead(
        "Diagnosis",
        details ? "Complete your" : "Your diagnosis",
        details ? "diagnosis details." : "is in progress.",
        details
          ? "Add your category, selling points and competitors so we can begin your one-time $29 diagnosis."
          : "We have your brand details. Your report will appear here when it’s ready.",
      ) +
      `<div class="entry-decision"><div class="entry-decision-label mono">Paid / $29 one-time diagnosis</div>` +
      `<p class="entry-state-line"><span class="entry-dot orange"></span><strong class="entry-state-strong">${details ? "Action needed" : "In progress"}</strong></p>` +
      `<p class="entry-quiet">${details ? "Some brand details are still missing." : "No action needed right now."}</p>` +
      (details
        ? `<div class="actions">${entryDecisionButton("brand-edit", "Complete diagnosis details")}</div>`
        : "") +
      `</div></div>` +
      entryStatusRail(
        "Diagnosis status",
        details
          ? [["green", "Payment received", "$29 one-time diagnosis"], ["orange", "Brand details needed", "Add your category, selling points and competitors."], ["hollow", "Report not started", "Diagnosis awaits your details."]]
          : [["green", "Order confirmed", "Payment and brand details received."], ["orange", "Diagnosis in progress", "Your report is not ready yet."], ["hollow", "Report pending", "Open it here once it's ready."]],
        true,
      ) +
      `</div>`
    );
  }
  function brandlessDiagnosisFrame() {
    const details = brandlessDiagnoses().some((r) => isOpenOrder(r) && missingDiagnosisFields(r).length);
    return `<div class="entry"><div class="entry-main">` +
      entryHead("Diagnosis", details ? "Complete your" : "Your diagnosis", details ? "diagnosis details." : "is in progress.",
        details ? "Add the missing brand details so we can begin your one-time $29 diagnosis." : "We have your brand details. Your report will appear here when it\u2019s ready.") +
      `<div class="entry-decision"><div class="entry-decision-label mono">Paid / $29 one-time diagnosis</div>` +
      `<p class="entry-state-line"><span class="entry-dot orange"></span><strong class="entry-state-strong">${details ? "Action needed" : "In progress"}</strong></p>` +
      `<p class="entry-quiet">${details ? "Some brand details are still missing." : "No action needed right now."}</p></div></div>` +
      `<div class="entry-rail" id="overviewDiagnosis">${diagnosisBox()}</div></div>`;
  }
  function entryFrame04() {
    const [first = { url: reportUrl(order?.order_id), name: brand?.name }, ...others] = reportEntries;
    const b = first.name || "your brand";
    const open = !brand && brandlessDiagnoses().length;
    const unfinished = brand && [linkedDiagnosis(), unlinkedDiagnosis()].some((r) => missingDiagnosisFields(r).length);
    const more = (kicker, text, label) => `<div class="entry-upsell"><div class="kicker">${kicker}</div><p>${text}</p>${entryDecisionButton("brand-edit", label, true)}</div>`;
    return (
      `<div class="entry"><div class="entry-main">` +
      entryHead("Diagnosis", "Your diagnosis", "is ready.", `Your one-time report is ready to read. It shows where AI mentioned ${b}, its rivals, and the sources it cited.`) +
      `<div class="entry-decision"><div class="entry-decision-label mono">Paid / $29 one-time diagnosis</div>` +
      `<p class="entry-state-line"><span class="entry-dot green"></span><strong class="entry-state-strong entry-ready">Report ready</strong></p>` +
      `<p class="entry-quiet">No subscription needed to open it.</p>` +
      `<div class="actions">${entryDecisionLink(first.url, "Open diagnosis report", "btn-primary entry-cta", true)}</div>` +
      others.map((r) => entryDecisionLink(r.url, r.order_no ? "Open report " + r.order_no : "Open earlier report", "entry-small-link", true)).join("") +
      `</div></div>` +
      (open ? `<div class="entry-rail" id="overviewDiagnosis">${diagnosisBox()}</div>` : `<aside class="entry-rail"><div class="entry-rail-head"><h2>Inside your report</h2></div>` +
      [["01", "Brand mentions", `See how AI answers talk about ${b}.`], ["02", "Rival mentions", "Find out which other brands show up."], ["03", "Cited sources", "See which pages AI answers referenced."]]
        .map(([i, t, s]) => `<div class="entry-inside"><span class="mono entry-idx">${i}</span><div><strong>${t}</strong><p>${esc(s)}</p></div></div>`)
        .join("") +
      (unfinished ? more("Another diagnosis", "Some brand details are still missing.", "Complete diagnosis details") : "") +
      (brand ? entryUpsell() : canCreate() && editable() ? more("Optional / Brand", "Keep this brand in your dashboard.", "Add your brand") : "") +
      `</aside>`) + `</div>`
    );
  }
  function entryRivalDomains() {
    return [...new Set(Object.values(brand?.competitor_domains || {})
      .map(value => domain(value) || host(value)).filter(Boolean))];
  }
  function entryFrame05() {
    const b = brand.name;
    const cap = snapshotQuestionLimits[tierOf(identity)] || 5;
    const engines = brandStandardEngines.map(([id, name]) =>
      `<li>${entryEngineIcons[id]}<span>${esc(name)}</span></li>`).join("");
    const rivals = entryRivalDomains();
    const primary =
      plan.track && editable()
        ? entryDecisionButton("run", "Review & run snapshot")
        : runButton();
    return (
      `<div class="entry"><div class="entry-main">` +
      entryHead("First snapshot", `${b} is ready`, "for its first snapshot.", `See where AI engines mention ${b}, who they name instead, and which sources they cite.`) +
      `<div class="entry-decision"><div class="entry-decision-label mono">Estimated use</div>` +
      `<div class="entry-price entry-estimate"><strong><span id="entryRuns">${fmt(cap * brandStandardEngines.length * entryRoundCount)}</span> <small>runs</small></strong></div>` +
      `<p class="entry-formula" id="entryFormula">Up to ${cap} questions × ${brandStandardEngines.length} selected engines × ${entryRoundCount} rounds</p>` +
      `<div class="actions">${primary}</div>` +
      entryDecisionLink("/sample-report/", "Open sample report", "entry-small-link", true) +
      `</div></div>` +
      `<aside class="entry-rail"><div class="entry-rail-head"><h2>Run brief</h2></div>` +
      `<div class="entry-brief-row"><div class="entry-brief-top"><strong>Engines</strong><span class="entry-quiet">${brandStandardEngines.length} selected</span></div>` +
      `<ul class="entry-engine-list" aria-label="Standard engines">${engines}</ul>` +
      `<p class="entry-brief-note">Choose engines in review</p></div>` +
      `<div class="entry-brief-row entry-rivals-row"><div><strong>Rivals</strong>` +
      (rivals.length ? `<span class="entry-rivals">${rivals.map(item => `<span class="entry-rival-domain">${esc(item)}</span>`).join(" · ")}</span>` : `<span class="entry-rivals">No rivals added yet.</span>`) +
      `</div>${competitorButton("Edit rivals", "entry-tint-link")}</div>` +
      `<section class="entry-asked" aria-labelledby="entryQuestionHeading"><header class="entry-asked-head"><h3 id="entryQuestionHeading">What AI will be asked</h3><span id="entryQTag" class="entry-q-tag mono" hidden></span></header>` +
      entryCategoryCard() +
      (brand?.category_key ? `<div id="entryQuestions" class="entry-questions"></div>` : "") +
      `<p class="entry-limits">Question limits: Monitoring 10 · Growth 15 · Team 20</p>` +
      `</section></aside></div>`
    );
  }
  function entryView() {
    // A one-time buyer has no plan tier until the report is delivered.
    const openOrder = plan === permissions.none && ["paid", "ready", "in_progress"].includes(order?.status);
    if (openOrder || (diag() && order)) {
      if (order.profile_complete === false) return entryDiagFrame("details");
      if (order.status === "delivered" || order.delivered_at) return entryFrame04();
      return entryDiagFrame("progress");
    }
    if (plan.track) return entryFrame05();
    return entryFrame01();
  }
  function entryQuestionPreview(zone, input, { example = false } = {}) {
    const rows = input.slice(0, 3);
    if (!rows.length) return;
    const tag = $("entryQTag");
    tag.hidden = false;
    tag.textContent = example ? "EXAMPLE QUESTIONS" : `${rows.length} OF ${input.length} SHOWN`;
    const foot = example
      ? "Illustrative buyer questions, not an assembled CitMark set."
      : `You can review all ${input.length} questions before starting.`;
    zone.innerHTML = `<ol class="entry-q-list">${rows.map((x, i) =>
      `<li class="entry-q"><span class="mono">${String(i + 1).padStart(2, "0")}</span><div>${esc(x.text)}</div></li>`).join("")}</ol>` +
      `<p class="entry-q-foot">${esc(foot)}</p>`;
  }
  async function fillEntryQuestions() {
    const zone = $("entryQuestions");
    const key = str(brand?.category_key);
    if (!zone || !key) return;
    const myEpoch = epoch, brandId = brand.id;
    const stillCurrent = () => myEpoch === epoch && brand?.id === brandId &&
      brand.category_key === key && zone.isConnected;
    const showUnavailable = (copy) => { zone.innerHTML = `<p class="entry-q-foot">${esc(copy)}</p>`; };
    try {
      const q = new URLSearchParams({ category_key: key, category_label: categoryLabel(key) });
      const r = await api(brandPath() + "/suggested-questions?" + q.toString()).catch(() => api(brandPath() + "/suggested-questions?" + q.toString()));
      if (!stillCurrent()) return;
      if (!r || String(r.brand_id) !== String(brandId) || !Array.isArray(r.items) ||
          typeof r.fallback !== "boolean" || r.category_key !== key) {
        showUnavailable("Could not load questions for this brand.");
        return;
      }
      // The server assembles the full, tier-capped brand set. Review uses the
      // same stable de-duplication; only the rendered preview is sliced to 3.
      const cap = snapshotQuestionLimits[tierOf(identity)] || 5;
      const seen = new Set();
      const input = r.items.filter((x) => {
        if (!str(x?.text)) return false;
        const id = x.text.trim().toLowerCase();
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      }).slice(0, cap);
      if (!input.length) {
        showUnavailable("No assembled questions are available for this category yet.");
        return;
      }
      // A production /suggested-questions response is never example data.
      entryQuestionPreview(zone, input);
      const engines = brandStandardEngines.length;
      $("entryRuns").textContent = fmt(input.length * engines * entryRoundCount);
      $("entryFormula").textContent = `${input.length} questions × ${engines} selected engines × ${entryRoundCount} rounds`;
    } catch {
      if (stillCurrent()) showUnavailable("Could not load questions for this brand.");
    }
  }
  async function refreshClassifyingEntry() {
    if (!$("view")?.querySelector('.entry-cat[data-state="classifying"]') || brand?.category_key)
      return;
    // Brand grouping is asynchronous. Read the brand row again while this view
    // is open, without inferring progress or consulting the generic bank early.
    const mine = epoch, brandId = brand.id;
    for (const delay of [2500, 5000, 7500, 10000]) {
      await wait(delay);
      if (stopped || mine !== epoch || brand?.id !== brandId) return;
      if (document.visibilityState === "hidden") continue;
      const data = await optional(api("/brands"));
      if (stopped || mine !== epoch || brand?.id !== brandId) return;
      const updated = list(data?.brands).find(b => b?.id === brandId);
      if (!updated || !str(updated.category_key)) continue;
      for (const field of ["category_key", "category_intent_pending", "category_needs_review", "category_method", "category_confidence"])
        brand[field] = updated[field] ?? null;
      emit("dashboard:brand");
      void render();
      return;
    }
  }
  async function openEntryCategory() {
    assert(brand && safeId(brand.id) && editable());
    catPanel = { brandId: brand.id, query: "" };
    await navigate("brand-edit");
    $("brandCategorySearch")?.focus();
  }
  function answersEmpty() {
    const primary =
      plan.track && editable()
        ? button("Review & run snapshot \u2192", "run", "", "btn-primary")
        : runButton();
    return (
      `<article class="aa">` +
      `<header><p class="kicker">AI Answers \u00b7 ${esc(String(brand.name || "").toUpperCase())}</p><h1>Read the original AI answers.</h1><p class="sub">Compare the original answers to the same buyer question across the engines you choose.</p></header>` +
      (diagnosisStrip() || (dataError ? retry(dataError) : "")) +
      `<section class="aa-sheet" aria-labelledby="aa-heading">` +
      `<header class="aa-sheet-head"><h2 id="aa-heading">Answer workspace</h2><span class="aa-status">No snapshot yet</span></header>` +
      `<div class="aa-split">` +
      `<section class="aa-proof" aria-labelledby="aa-label"><h3 class="aa-label" id="aa-label">What you\u2019ll see here</h3><ol>` +
      `<li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" stroke-width="1.9"/></svg><div><strong>Buyer questions</strong><p>Choose a question your snapshot asked.</p></div></li>` +
      `<li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11h5v5H6v-5c0-2 1-3.5 3-4.5M14 11h5v5h-5v-5c0-2 1-3.5 3-4.5"/></svg><div><strong>Original answers</strong><p>Read responses side by side and see where ${esc(brand.name)} was mentioned or recommended.</p></div></li>` +
      `<li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a4 4 0 0 0 5.7 0l3.2-3.2a4 4 0 1 0-5.7-5.7l-1.4 1.4M14 11a4 4 0 0 0-5.7 0L5.1 14.2a4 4 0 1 0 5.7 5.7l1.4-1.4"/></svg><div><strong>Cited sources</strong><p>See which pages the engines cited in their answers.</p></div></li>` +
      `</ol></section>` +
      `<div class="aa-empty"><section aria-labelledby="aa-first"><span class="doc"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h7l4 4V20H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z M14 3.5v4h4 M9 12h6 M9 15.5h3"/></svg></span><h3 id="aa-first">Run your first snapshot.</h3><p>Review your questions, engines, and estimated usage before starting. Your answers will appear here when it\u2019s complete.</p>` +
      `<div class="aa-actions">${primary}${link("/sample-report/", "Open sample report \u2197", "aa-sample")}</div>` +
      `</section></div></div>` +
      `<footer class="aa-sheet-foot">Each selected engine is asked each selected question in 3 rounds.</footer></section></article>`
    );
  }

  // ---- Overview editorial (v4 bundle fidelity landing) ----
  function loneCause() {
    if (!current) return null;
    const prevs = trajPast.filter((x) => !x.gap);
    if (!prevs.length) return null;
    const a = prevs.at(-1), b = current;
    const ak = enginesKey(a.run), bk = enginesKey(b.run);
    if (ak !== null && bk !== null && ak !== bk) return "engine set";
    const ah = hashKey(a.run), bh = hashKey(b.run);
    if (ah !== null && bh !== null && ah !== bh) return "question set";
    if (a.run.mix_version !== b.run.mix_version) return "run format";
    if (breaks.some((s) => s.date > a.run.started_at.slice(0, 10) && s.date <= b.run.started_at.slice(0, 10))) return "run format";
    return null;
  }
  async function loadOvActions() {
    const forBrand = brand.id;
    const doc = await optional(api("/impact/actions?brand_domain=" + enc(brand.domain)));
    if (brand?.id !== forBrand) return;
    ovActions = doc ? list(doc.actions) : [];
    ovActionsFor = forBrand;
    refillOverview();
  }
  // Daily Watch display (定格册 v1.0): visibility and state come only from
  // GET /billing/daily-watch — 403 or any failure hides every surface.
  let dailyWatch, dwPromise = null, dwLoadFailed = false;
  function dwData() {
    if (!dwPromise) dwPromise = (async () => {
      try {
        const d = await api("/billing/daily-watch").catch(() => api("/billing/daily-watch"));
        dailyWatch = d && typeof d === "object" ? d : null;
        dwLoadFailed = false;
      } catch (err) {
        dailyWatch = null;
        dwLoadFailed = !(err && err.status === 403);
      }
      fusRefillWatch();
      return dailyWatch;
    })();
    return dwPromise;
  }
  const DW_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DW_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dwWhen(v) {
    const t = timestamp(v);
    if (!num(t)) return null;
    const d = new Date(t);
    const date = DW_DAYS[d.getUTCDay()] + ", " + d.getUTCDate() + " " + DW_MONTHS[d.getUTCMonth()];
    const time = String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0");
    const now = new Date();
    const today = DW_DAYS[now.getUTCDay()] + ", " + now.getUTCDate() + " " + DW_MONTHS[now.getUTCMonth()];
    return { date, time, full: date + ", " + time, sameDay: date === today };
  }
  function fusRefillWatch() {
    const slot = document.querySelector("[data-ov-watch]");
    if (slot) { slot.innerHTML = fusWatchRow(); if (dwStateKey) slot.dataset.selected = dwStateKey; }
  }
  let dwStateKey = "";
  function fusWatchRow() {
    const d = dailyWatch;
    if (!d) { dwStateKey = ""; return ""; }
    queueMicrotask(() => { const s = document.querySelector("#v62-dw-host"); if (s && dwStateKey) s.dataset.selected = dwStateKey; });
    const label = (dot) => `<div class="watch-label"><i class="dot ${dot}"></i>Daily Watch</div>`;
    if (!d.enabled) dwStateKey = "off";
    if (!d.enabled)
      return `<section class="watch" id="state-off">${label("off")}<div class="watch-copy"><strong>Daily Watch is off.</strong><p>Turn it on and CitMark checks your brand's AI answers every day, automatically \u2014 a check that fails never uses runs.</p></div><div class="watch-actions">${button("Set up Daily Watch", "dwSetup", "", "text-link")}</div></section>`;
    if (d.check_status === "done") { dwStateKey = "done";
      const w = dwWhen(d.checked_at);
      return `<section class="watch" id="state-done">${label("green")}<div class="watch-copy"><strong>Last checked \u2014 ${w ? `<span class="watch-date">${esc(w.full)}</span>` : "\u2014"}</strong><p>Checks run once a day.</p></div><div class="watch-actions"><a class="text-link" data-go="status" href="#status">See each question \u2192</a></div></section>`;
    }
    if (d.check_status === "skipped") {
      dwStateKey = "skipped";
      return `<section class="watch" id="state-skipped">${label("orange")}<div class="watch-copy">
        <strong>Daily Watch was skipped.</strong>
        ${d.failure_message ? `<p>${esc(d.failure_message)}</p>` : ""}
      </div><div class="watch-actions"><a class="text-link" data-go="status" href="#status">See each question →</a></div></section>`;
    }
    if (d.check_status === "failed") {
      const w = dwWhen(d.checked_at);
      const balance = d.failure_reason === "insufficient_balance";
      const verb = balance ? "didn't run" : "couldn't finish";
      const main = w && !w.sameDay ? `The watch on ${w.date} ${verb}.` : `Today's watch ${verb}.`;
      dwStateKey = (balance ? "balance" : "unknown") + (w && !w.sameDay ? "-old" : "");
      const reason = balance && str(d.failure_message) ? `<p>${esc(d.failure_message)}</p>` : "";
      const actions = balance ? `<div class="watch-actions">${goBtn("plan", "Add runs", "pill")}${goBtn("plan", "See plans", "pill")}</div>` : "";
      return `<section class="watch" id="state-${dwStateKey}">${label("orange")}<div class="watch-copy"><strong>${main}</strong>${reason}<p>A failed watch never uses runs. We'll try again tomorrow.</p></div>${actions}</section>`;
    }
    dwStateKey = "first";
    return `<section class="watch" id="state-first">${label("waiting")}<div class="watch-copy"><strong>Daily Watch is on.</strong><p>Your first check runs in the next daily batch \u2014 results will appear here by tomorrow.</p></div></section>`;
  }
  function dwStatusRow(c, text) {
    if (!c || typeof c !== "object") return "";
    const w = dwWhen(c.checked_at);
    let word = "", dot = "", msg = "";
    if (c.status === "done") { word = "Checked"; dot = "green"; }
    else if (c.status === "skipped") { word = "Skipped"; dot = "orange"; msg = str(c.failure_message); }
    else if (c.status === "failed" && c.failure_reason) { word = "Didn't run"; dot = "orange"; msg = str(c.failure_message); }
    else if (c.status === "failed") { word = "Couldn't finish"; dot = "orange"; msg = "This check couldn't finish, and it didn't use any runs."; }
    const bare = !text;
    if (bare && !word && !msg) return "";
    const result = word ? `<div class="status-result"><i class="dot ${dot}"></i><b>${word}</b></div>` : "";
    const body = `<div class="qbody">${text ? `<strong>${esc(text)}</strong>` : ""}${msg ? `<p>${esc(msg)}</p>` : ""}</div>`;
    const time = w && word ? `<time class="mono">${esc(w.full)}</time>` : "";
    if (!result && !time) return `<div class="status-row">${body}</div>`;
    return `<div class="status-row${bare ? " bare" : ""}">${bare ? result + body + time : body + result + time}</div>`;
  }
  function dwStatusPage() {
    const head = `<section id="status"><div class="context"><div><h1>Status</h1></div><a class="pill" data-go="overview" href="#overview">Overview \u2192</a></div>`;
    const d = dailyWatch;
    if (!d) return `<section class="page" id="page-dw-status" data-selected="status-empty">` + head + "</section></section>";
    let panel, selected;
    if (!d.enabled) {
      selected = "status-off";
      panel = `<div class="status-row"><div class="qbody"><strong>Daily Watch is off.</strong></div>${button("Set up Daily Watch", "dwSetup", "", "text-link")}</div>`;
    } else if (d.check_status == null) {
      selected = "status-empty";
      panel = `<div class="status-row"><div class="qbody"><strong>No checks yet. After your first daily watch, each question's latest result will appear here.</strong></div></div>`;
    } else {
      const texts = new Map();
      for (const q of list(d.questions)) {
        const id = q && typeof q === "object" ? q.id : q;
        if (id != null) texts.set(String(id), q && typeof q === "object" ? str(q.text) || null : null);
      }
      const rows = list(d.checks);
      selected = d.check_status === "skipped" ? "status-skipped"
        : rows.some((c) => c && ["failed", "skipped"].includes(c.status)) ? "status-mixed" : "status-done";
      panel = rows.map((c) => dwStatusRow(c, c ? texts.get(String(c.question_id)) ?? null : null)).join("");
    }
    return `<section class="page" id="page-dw-status" data-selected="${selected}">` + head +
      `<section class="status-section"><div class="section-heading"><h2>Daily Watch</h2></div><div id="${selected}" class="status-panel">${panel}</div></section></section></section>`;
  }
  // Daily Watch settings (Plan & Runs chapter; 定格册 §12): the backend is
  // the real gate — an enable without workspace/questions comes back 422
  // and its buyer sentence is shown verbatim from the response.
  const dwBank = new Map();
  const dwBankFailed = new Set();
  const dwBuckets = new Map();
  let dwDraft = null, dwMsg = "", dwMsgKind = "";
  const DW_CLOSE_UNSAVED = "Daily Watch is off. Your workspace and question changes weren't saved — turn it back on and save to apply them.";
  function dwQuestionIds(qs) {
    return list(qs).map((q) => {
      const id = q && typeof q === "object" ? q.id : q;
      return id == null ? "" : String(id);
    }).filter(Boolean).sort();
  }
  function dwQuestionsMatch(saved, submitted) {
    const a = dwQuestionIds(saved), b = dwQuestionIds(submitted);
    return a.length === b.length && a.every((id, i) => id === b[i]);
  }
  function dwBrandListed(id) {
    const key = str(id);
    return !!key && brands.some((b) => String(b.id) === key);
  }
  // Restore the brand the customer actually watches. GET/PUT workspace_id is
  // the real workspace, not the dropdown value. Prefer brand_id; legacy docs
  // without brand_id fall back to a brand whose id or workspace_id matches,
  // then to the brand currently open in the dashboard.
  function dwSelectedBrandId(d) {
    const savedBrand = str(d?.brand_id);
    if (savedBrand) return savedBrand;
    const ws = str(d?.workspace_id);
    if (ws) {
      if (dwBrandListed(ws)) return ws;
      const match = brands.find((b) => str(b.workspace_id) && String(b.workspace_id) === ws);
      if (match) return String(match.id);
    }
    return str(brand?.id) || "";
  }
  function dwCloseSelectionSaved(saved, payload) {
    if (saved?.selection_saved === false) return false;
    if (saved?.selection_saved === true) return true;
    const returnedBrand = str(saved?.brand_id);
    if (returnedBrand && String(returnedBrand) !== String(payload.brand_id || "")) return false;
    return dwQuestionsMatch(saved?.questions, payload.questions);
  }
  async function dwQuestionsFor(brandId) {
    if (dwBank.has(brandId)) return dwBank.get(brandId);
    let qs = null;
    try {
      const hist = await api(historyPath + "?brand=" + enc(brandId) + "&limit=50");
      const runs = list(hist?.runs).filter(r => r && (r.run_id || r.snapshot_id) &&
        (r.status === "done" || r.status === "partial") &&
        !(r.surface === "ai_mode" || (r.engines?.length === 1 && r.engines[0] === "ai_mode")));
      runs.sort((a, b) => (timestamp(b.started_at) || 0) - (timestamp(a.started_at) || 0));
      qs = [];
      if (runs.length) {
        const doc = await api(historyPath + "/" + enc(runs[0].run_id || runs[0].snapshot_id));
        qs = list(doc?.questions).filter(q => q && q.id != null && str(q.text))
          .map(q => ({ id: String(q.id), text: str(q.text) }));
      }
    } catch { qs = null; }
    if (qs === null) { dwBankFailed.add(brandId); return []; }
    dwBankFailed.delete(brandId);
    dwBank.set(brandId, qs);
    return qs;
  }
  function dwDraftInit() {
    const d = dailyWatch;
    const selected = new Map();
    for (const q of list(d?.questions)) {
      const id = q && typeof q === "object" ? q.id : q;
      if (id != null) selected.set(String(id), q && typeof q === "object" ? str(q.text) : "");
    }
    const ws = dwSelectedBrandId(d);
    dwBuckets.set(ws, selected);
    dwDraft = { enabled: !!d?.enabled, workspace_id: ws, selected };
  }
  async function dwSettingsSection() {
    const d = await dwData();
    if (!d && dwLoadFailed) return `<section class="prv" id="dwSettings"><section class="block">
    <div class="section-head"><h2>Daily Watch</h2><p>Checks run once a day.</p></div>
    <div class="panel"><div class="row" role="alert"><div>Could not load your Daily Watch settings.</div>${button("Retry", "dwRetryLoad")}</div></div></section></section>`;
    if (!d) return "";
    if (!dwDraft) dwDraftInit();
    await dwQuestionsFor(dwDraft.workspace_id);
    return `<section class="prv" id="dwSettings">${dwSettingsInner()}</section>`;
  }
  function dwSettingsInner() {
    const dr = dwDraft, can = editable();
    const bank = dwBank.get(dr.workspace_id) || [];
    const inBank = new Set(bank.map(q => q.id));
    const extra = [...dr.selected].filter(([id, tx]) => tx && !inBank.has(id));
    const qrow = (id, tx, on) => `<label class="qrow"><input type="checkbox" class="dw-qcheck" value="${esc(id)}"${on ? " checked" : ""}${can ? "" : " disabled"}><span>${esc(tx)}</span></label>`;
    const qrows = bank.map(q => qrow(q.id, q.text, dr.selected.has(q.id))).join("") +
      extra.map(([id, tx]) => qrow(id, tx, true)).join("");
    const total = bank.length + extra.length;
    return `<section class="block">
    <div class="section-head"><h2>Daily Watch</h2><p>Each question you watch uses 15 runs a day, and only on days the check completes.</p></div>
    <div class="panel">
      <div class="dw-intro"><div class="dw-intro-left"><p class="dw-heading">${dr.enabled ? "Daily Watch is on." : "Daily Watch is off."}</p>
        <p>${dr.enabled ? "A failed watch never uses runs." : "Turn it on and CitMark checks your brand's AI answers every day, automatically \u2014 a check that fails never uses runs."}</p></div>
        <div class="switchbox"><span class="switch-label">${dr.enabled ? "On" : "Off"}</span>${settingsSwitch("Daily Watch", "dwToggle", "", dr.enabled, can)}</div></div>
      <div class="dw-grid">
        <div class="dw-workspace"><label for="dwWorkspace" class="field-label">Workspace <span class="required" aria-hidden="true">*</span></label>
          <select id="dwWorkspace" class="workspace-select"${can ? "" : " disabled"}>${(dwBrandListed(dr.workspace_id) || !str(dr.workspace_id) ? "" : `<option value="${esc(dr.workspace_id)}" selected>Brand no longer available</option>`)}${brands.filter(b => safeId(b?.id)).map(b => `<option value="${esc(b.id)}"${String(b.id) === String(dr.workspace_id) ? " selected" : ""}>${esc(b.name || b.domain || "Brand")}</option>`).join("")}</select>
          <p class="hint">Choose a workspace and the questions to watch.</p>
          <p class="contract-note">Daily Watch checks the selected questions. Full snapshots follow a separate schedule.</p></div>
        <fieldset class="qfieldset"><legend class="field-label"><span class="qtitle"><span>Questions <span class="required" aria-hidden="true">*</span></span><span class="count">${dr.selected.size} selected</span></span></legend>
          <div class="qbank" tabindex="0" aria-label="Saved questions">${dwBankFailed.has(dr.workspace_id) ? `<div class="row" role="alert"><div>Could not load your saved questions.</div>${button("Retry", "dwRetryBank")}</div>` : (qrows || note("No saved questions for this workspace yet."))}</div>
          ${dwBankFailed.has(dr.workspace_id) ? "" : `<div class="qmeta"><span>From the latest snapshot</span><span>Scroll for all ${total} questions</span></div>`}</fieldset>
      </div>
      <div class="dw-foot"><p class="dw-message" role="status"${dwMsgKind ? ` data-kind="${esc(dwMsgKind)}"` : ""}>${esc(dwMsg)}</p>${button("Save Daily Watch", "dwSave", "", "", can ? "" : "disabled")}</div>
    </div></section>`;
  }
  function paintDwSettings() {
    const el = $("dwSettings");
    if (el && dwDraft) el.innerHTML = dwSettingsInner();
  }
  let ovLockedList = null, ovLockedFor = "", ovLockedBusy = false;
  async function loadOvLockedDrafts() {
    if (ovLockedBusy || !brand) return;
    ovLockedBusy = true;
    const forBrand = brand.id;
    try {
      const data = await optional(api("/agent/drafts?brand_id=" + enc(forBrand)));
      if (brand?.id !== forBrand) return;
      ovLockedList = list(data?.drafts).filter((d) => draftMatches(d) && safeId(d.draft_id) && d.status === "waiting" && !publication(d));
      ovLockedFor = forBrand;
    } finally { ovLockedBusy = false; }
    refillOverview();
  }
  function ensureOvLockedDrafts() {
    if (plan.studio || !brand || ovLockedFor === brand.id) return;
    loadOvLockedDrafts();
  }
  function ovWaitingDrafts() {
    if (plan.studio) return Array.isArray(draftList) ? waiting() : null;
    ensureOvLockedDrafts();
    return ovLockedFor === brand?.id ? ovLockedList : null;
  }
  function ovOpenDrafts() {
    return ovWaitingDrafts()?.filter(d => safeId(d.draft_id) && str(draftName(d))) ?? null;
  }
  function ovPreviousMeta(m) {
    const index = runs.findIndex(r => r.run_id === m?.run?.run_id);
    return index === 0 ? runs[1] || null : null;
  }
  let ovCitations = null, ovCitationsFor = "", ovCitationsBusy = false;
  async function loadOvCitations() {
    if (ovCitationsBusy || !brand || !plan.studio) return;
    ovCitationsBusy = true;
    const forBrand = brand.id;
    try {
      const doc = await optional(api(brandPath() + "/site-health/citations"));
      if (brand?.id !== forBrand) return;
      ovCitations = doc || null;
      ovCitationsFor = forBrand;
    } finally { ovCitationsBusy = false; }
    refillOverview();
  }
  function ovNeverCited() {
    if (!plan.studio || !brand) return null;
    if (ovCitationsFor !== brand.id) { loadOvCitations(); return null; }
    if (!ovCitations || !Array.isArray(ovCitations.pages)) return null;
    return ovCitations.pages.filter((pg) => pg && pg.citations === 0).length;
  }
  function fusWorth(m) {
    if (runs[0]?.run_id !== m?.run?.run_id) return "";
    const prev=ovPreviousMeta(m);
    const {cards,moreQuestions}=window.CitMarkOverviewNotes.derive(m,prev ? details.get(prev.run_id) : null);
    const neverCited = ovNeverCited();
    const cardC = neverCited > 0 && cards.length < 3 ?
      `<article class="worth-card" data-worth="pages"><p>${neverCited === 1 ? "1 page on your site has never been cited in the answers we've measured." : fmt(neverCited) + " pages on your site have never been cited in the answers we've measured."}</p>${goBtn("tools","See the pages","btn-subtle")}</article>` : "";
    if(!cards.length && !cardC) return "";
    const runAttr=`data-ov-run="${esc(m.run.run_id)}"`;
    return `<section class="worth-noting" data-ov-worth aria-labelledby="worthTitle"><div class="sec-row"><h2 id="worthTitle">Worth noting</h2></div><div class="worth-grid">${cards.map(c => c.type==="engine" ?
      `<article class="worth-card" data-worth="engine"><p>${esc(c.label)} returned no answers in the latest snapshot, so it isn't included in these results.</p>${button("See what returned","ovReturned",m.run.run_id,"btn-subtle",runAttr)}</article>` :
      `<article class="worth-card" data-worth="question"><p>${esc(m.run.brand_name||brand.name)} wasn't mentioned for &quot;${esc(c.question)}&quot; in the latest snapshot, after being mentioned in the one before.</p>${button("View answers","ovQuestion",c.id,"btn-subtle",runAttr)}</article>`).join("")}${cardC}</div>${moreQuestions ? goBtn("questions","+"+fmt(moreQuestions)+" more questions","sec-link worth-more") : ""}</section>`;
  }
  function fusRefillWorth(m) {
    const host=document.querySelector("[data-ov-share]");
    if(!host) return;
    const old=document.querySelector("[data-ov-worth]"), html=fusWorth(m);
    if(old) {
      if(!html) old.remove();
      else if(old.outerHTML!==html && !old.contains(document.activeElement)) old.outerHTML=html;
    } else if(html) host.insertAdjacentHTML("beforebegin",html);
  }
  // ── Overview fusion (settled 2026-12-22 · freeze ae3d28eb · wire contract v1) ──
  const FUS_COLORS = { chatgpt: "#74a88e", perplexity: "#6e97b8", gemini: "#9c8cc4", google: "#c89b63", bing_aimode: "#c86d5b", deepseek: "#8b9ccc", claude:"#bda28b", grok_web:"#8ea7b2", meta_ai:"#85ada8" };
  const fusSelection = m => window.CitMarkSnapshotReport.selection(m);
  const fusStandard = m => window.CitMarkSnapshotReport.windowHeadline(m);
  const fusExtended = m => window.CitMarkSnapshotReport.windowHeadline(m,"extended");
  const fusEligible = m => fusSelection(m).wire || !withheld.has(m.run.run_id);
  function fusStandardLabel(m) {
    const n=fusSelection(m).standard.length;
    return n===5?"5 standard engines":n?`${n} of 5 standard engines selected`:"Engine selection unavailable";
  }
  function fusEngRows(m) {
    const s=fusSelection(m),w=m.window;
    const coverage=leg=>!leg?"Window data unavailable.":leg.planned===0?"No check records in this window.":`based on ${fmt(window.CitMarkSnapshotReport.rawReturned(leg))} of ${fmt(leg.planned)} checks returned`;
    const legRow = (id, name, pool="standard") => {
      const leg=window.CitMarkSnapshotReport.windowLeg(m,id,pool),c=FUS_COLORS[id]||"#8ea7b2";
      return `<div class="fusion-row"><span class="eng-name"><i class="swatch" style="background:${c}"></i>${esc(name)}</span><div class="fusion-meter"><div class="bar-track"><div class="bar-fill" style="width:${leg?.rate ?? 0}%;background:${c}"></div></div><strong class="mono fusion-value">${leg?.rate == null ? "—" : pct(leg.rate)}</strong></div><div class="fusion-meta"><p>${coverage(leg)}</p></div></div>`;
    };
    const google=()=>{
      const am=window.CitMarkSnapshotReport.windowLeg(m,"ai_mode"),aio=w?.google?.aio;
      const appeared=num(aio?.appeared)?aio.appeared:null, asked=num(aio?.planned)?aio.planned:null;
      let notes;
      if(appeared===null||asked===null) notes=["Window data unavailable."];
      else if(appeared===0||aio.state==="zero") notes=[
        "AI Overviews didn't appear for any of your questions in this window, so there's no AI Overviews score yet.",
        "Whether one appears is Google's call, question by question \u2014 it has nothing to do with your brand. When they appear, the score follows on its own.",
      ];
      else {
        notes=[
          `AI Overviews appeared for ${fmt(appeared)} of ${fmt(asked)} questions asked.`,
          num(aio.mention_rate) ? `Mentioned you in ${pct(aio.mention_rate)} of the answers that appeared.` : "Mention judgments are unavailable.",
        ];
        if(aio.state==="thin"||appeared<20) notes.push(`Only ${fmt(appeared)} answers came back so far, so this rate will still move \u2014 don't treat it as settled yet.`);
      }
      return `<div class="fusion-row"><span class="eng-name"><i class="swatch" style="background:${FUS_COLORS.google}"></i>Google AIO / AI Mode</span><div class="fusion-meter"><div class="bar-track"><div class="bar-fill" style="width:${am?.rate ?? 0}%;background:${FUS_COLORS.google}"></div></div><strong class="mono fusion-value">${am?.rate == null ? "\u2014" : pct(am.rate)}</strong></div><div class="fusion-meta"><p>${am&&am.planned>0?`In this window: AI Mode ${fmt(window.CitMarkSnapshotReport.rawReturned(am))} of ${fmt(am.planned)} checks returned.`:"AI Mode window data unavailable."}</p>${notes.map(t=>`<p>${t}</p>`).join("")}</div></div>`;
    };
    return s.standard.map(([id,name])=>id==="ai_mode"?google():legRow(id,name)).join("")||`<p class="fusion-meta">Engine selection unavailable.</p>`;
  }
  const FUS_EXT_VARS = { claude: "--e-aio", grok_web: "--e-pplx", deepseek: "--e-gem", meta_ai: "--e-gpt" };
  // Y1c (Full report binding, PD grid f6e43551): the report target is the
  // latest done/partial run inside the current window block, selected from
  // the detail points already loaded on this page (trajPast / fusWindowPast
  // / current) — the same source and the same keys the window path itself
  // uses: format equality against the anchor run on engines / question-set
  // CONTENT hash / mix_version / rounds (the fusSplitLabel keys), status in
  // the window gate's own set ("done", "partial"), started_at inside the
  // backend window's span and no later than the anchor; ordering
  // started_at DESC, run_id DESC. A newer run outside this window never
  // replaces the target.
  function fusReportTarget() {
    const anchor = current?.run;
    if (!anchor) return null;
    if (!(current.window?.runs_included > 0)) return null;
    const fromT = current.window?.from ? timestamp(current.window.from) : null;
    const same = (r) =>
      enginesKey(r) === enginesKey(anchor) && (str(r.question_set_hash) || null) === (str(anchor.question_set_hash) || null) &&
      r.mix_version === anchor.mix_version &&
      !(count(r.rounds) && count(anchor.rounds) && r.rounds !== anchor.rounds);
    const seen = new Set();
    const done = [];
    for (const p of [...trajPast, ...fusWindowPast, current]) {
      const r = p?.run;
      if (!r || seen.has(r.run_id)) continue;
      seen.add(r.run_id);
      if (r.brand_id === brand.id && (r.status === "done" || r.status === "partial") && r.started_at <= anchor.started_at && same(r) && (fromT == null || timestamp(r.started_at) >= fromT)) done.push(r);
    }
    done.sort((a, b) => (b.started_at === a.started_at ? (b.run_id < a.run_id ? -1 : 1) : b.started_at < a.started_at ? -1 : 1));
    return done.length ? done[0].run_id : null;
  }
  function fusExtBand(m) {
    const s = fusSelection(m);
    if (!s.extendedIds.length) return `<div id="v63-ext-host" hidden></div>`;
    const h = fusExtended(m);
    // Y3 (V6.4): selection and availability are separate — a selected set
    // always renders; an incomparable window or any selected leg without
    // valid data puts the whole band in the no-data form (supersedes X8).
    const legsNow = s.extendedIds.map(id => window.CitMarkSnapshotReport.windowLeg(m, id, "extended"));
    if (!h || legsNow.some(l => !l || !(l.returned > 0) || l.rate == null)) {
      const rows = s.extendedIds.map(id =>
        `<div class="ext-engine" style="--engine:var(${FUS_EXT_VARS[id] || "--e-gpt"})"><div><span class="engine-name"><i></i>${esc(aaNames(id))}</span><strong class="rate mono">—</strong></div><div class="track"></div><small>— valid · — checks</small></div>`).join("");
      return `<div id="v63-ext-host"><section class="ext-band"><div class="ext-overview"><div><div class="eyebrow">Extended-engine mention rate</div><strong class="ext-score">—</strong></div><p>No comparable data yet <br class="ext-break">Separate from the standard score · ${s.extendedIds.length} selected</p></div><div class="ext-ledger">${rows}</div></section></div>`;
    }
    let plannedTotal = 0;
    const rows = s.extendedIds.map(id => {
      const l = window.CitMarkSnapshotReport.windowLeg(m, id, "extended");
      const hits = l?.hits ?? 0, returned = l?.returned ?? 0, planned = l?.planned ?? 0, rate = l?.rate ?? null;
      plannedTotal += planned;
      const small = returned === 0
        ? `0/${fmt(planned)} valid \u00b7 0/${fmt(planned)} checks`
        : `${fmt(hits)}/${fmt(returned)} valid \u00b7 ${fmt(returned)}/${fmt(planned)} checks`;
      return `<div class="ext-engine" style="--engine:var(${FUS_EXT_VARS[id] || "--e-gpt"});--score:${rate == null ? 0 : rate}%"><div><span class="engine-name"><i></i>${esc(aaNames(id))}</span><strong class="rate mono">${rate == null ? "\u2014" : pct(rate)}</strong></div><div class="track"><i></i></div><small>${small}</small></div>`;
    }).join("");
    const pool = h.returned === 0
      ? `0 of ${fmt(plannedTotal)} answers returned \u2014 not measured.`
      : `${fmt(h.hits)} mentions in ${fmt(h.returned)} valid answers`;
    return `<div id="v63-ext-host"><section class="ext-band"><div class="ext-overview"><div><div class="eyebrow">Extended-engine mention rate</div><strong class="ext-score">${h.rate == null ? "\u2014" : pct(h.rate)}</strong></div><p>${pool} <br class="ext-break">Separate from the standard score \u00b7 ${s.extendedIds.length} selected</p></div><div class="ext-ledger">${rows}</div></section></div>`;
  }
  function fusMovers(m) {
    const p = earlier(), prev = ovPreviousMeta(m);
    if (!p || !prev || p.run.run_id!==prev.run_id ||
        !window.CitMarkOverviewNotes.sameFormat(p.run,m.run) || !diff || !(changes||[]).length) return "";
    const items = changes.slice(0,3).map(r =>
      `<div class="mover-item"><div class="mover-top"><span class="tag ${r.flip==="Gained"?"tag-green":"tag-red"}">${r.flip==="Gained"?"GAINED":"DROPPED"}</span><span>${esc(engines[seat(r.engine)]?.[0]||"")}</span></div><div class="mover-q">“${esc(r.text)}”</div></div>`).join("");
    return `<div class="fusion-pivot"><div class="sec-row"><h2>Question movers</h2>${goBtn("tools-p6","Timeline proof →","sec-link")}</div>${items}</div>`;
  }
  function fusShare(m) {
    const cs = m.run.competitor_share;
    const site = (m.run.brand_domain || "").toLowerCase().replace(/^www[.]/, "");
    const own = m.sources.find((s) => s.domain === site || s.domain === "www." + site);
    const top = [...m.sources].sort((a, b) => b.count - a.count).slice(0, 4);
    const sourcesHalf = top.length ? `<section><div class="sec-row"><h2>Top Cited Sources</h2>${goBtn("competitors", "Win citations →", "sec-link")}</div>${top.map((s) => `<div class="src-mini-row"><span>${esc(s.domain)}${s === own ? " · Your site" : ""}</span><span class="mono">${fmt(s.count)} cites</span></div>`).join("")}</section>` : "";
    const hasShare = cs?.state === "done" && num(cs.brand?.share) && list(cs.competitors).some((c) => c?.name && num(c.share));
    if (!hasShare) return sourcesHalf ? `<div class="ov-2col">${sourcesHalf}</div>` : "";
    const row = (name, share, you) => `<div class="share-row"><span>${esc(name)}${you ? " (You)" : ""}</span><div class="bar-track"><div class="bar-fill" style="width:${share ? share * 100 : 0}%;background:${you ? "var(--cm-accent)" : "var(--cm-muted)"}"></div></div><span class="mono">${pct(share == null ? null : share * 100)}</span></div>`;
    const shareHalf = `<section><div class="sec-row"><h2>Brand Share</h2>${goBtn("competitors", "Outreach board →", "sec-link")}</div>${note(`Share of ${count(cs.total_answers) ? fmt(cs.total_answers) + " " : ""}answers measured for brand share in this snapshot.`)}${row(cs.brand?.name || m.run.brand_name || brand.name, cs.brand?.share, true)}${list(cs.competitors).filter((c) => c?.name && num(c.share)).map((c) => row(c.name, c.share, false)).join("")}</section>`;
    return `<div class="ov-2col">${shareHalf}${sourcesHalf}</div>`;
  }
  function fusActionLabel(d) {
    const title = draftName(d);
    if (!plan.studio) return "Preview fix";
    if (/proof|source/i.test(title)) return "Review source \u2192";
    if (/spec|fact/i.test(title)) return "Review fact fix \u2192";
    return "Open fix \u2192";
  }
  async function openFixPreview(id, source) {
    const doc = await optional(api("/agent/inbox/" + enc(id) + "/preview"));
    if (!doc || String(doc.draft_id) !== String(id)) return say("That preview isn't available.");
    const eng = (k) => engines[k]?.[0] || str(k);
    const verd = (v) => AA_VERDICTS[v] || "";
    const trig = doc.trigger || {}, ev = doc.evidence || {};
    const trigRows = list(trig.answers).map((a) => `<div class="pv-row"><span>${esc(eng(a.engine))}</span><span>${esc(verd(a.verdict))}</span></div>`).join("");
    const ve = ev.verdict_engines && typeof ev.verdict_engines === "object" ? Object.entries(ev.verdict_engines).filter(([, ks]) => list(ks).length).map(([v, ks]) => `<div class="pv-row"><span>${esc(verd(v) || v)}</span><span>${list(ks).map((k) => esc(eng(k))).join(", ")}</span></div>`).join("") : "";
    const evRows = list(ev.answers).map((a) => `<div class="pv-ans"><div class="pv-row"><span>${esc(eng(a.engine))}</span><span>${esc(verd(a.verdict))}</span></div>${list(a.competitors).length ? `<p class="pv-meta">Competitors named: ${list(a.competitors).map(esc).join(", ")}</p>` : ""}${a.answer_text ? `<blockquote class="pv-quote">${esc(a.answer_text)}</blockquote>` : ""}</div>`).join("");
    const html =
      `<div class="pv-sec"><h3>Trigger</h3>${trig.question_text ? `<p class="pv-q">\u201c${esc(trig.question_text)}\u201d</p>` : ""}${trigRows}</div>` +
      `<div class="pv-sec"><h3>Suggested change</h3><div class="pv-content">${esc(doc.content || "")}</div></div>` +
      `<div class="pv-sec"><h3>Evidence</h3>${ev.run_started_at ? `<p class="pv-meta">From the snapshot of ${esc(date(ev.run_started_at))}</p>` : ""}${list(ev.competitor_names).length ? `<p class="pv-meta">Competitors: ${list(ev.competitor_names).map(esc).join(", ")}</p>` : ""}${typeof ev.recognition_negative === "number" ? `<p class="pv-meta">Negative recognitions: ${fmt(ev.recognition_negative)}</p>` : ""}${ve}${evRows}</div>` +
      `<div class="pv-foot"><p>Fix & Rewrite isn't included in your current plan.</p>${button("Compare plans", "ovPreviewPlans", "", "btn-primary")}</div>`;
    return open("Preview fix", str(doc.title) || "Preview fix", html, source);
  }
  function fusActions() {
    const open=ovOpenDrafts();
    if (!open) return ""; // unavailable is not zero; locked rows arrive via the preview list loader
    if (!open.length && ovWaitingDrafts().length) return ""; // missing title is not zero
    return open.slice(0,3).map((d,i)=>
      `<div class="act-row"><span class="act-num">0${i+1}</span><div><div style="font-size:15px;font-weight:700">${esc(draftName(d))}</div>${d.claim_excerpt ? `<div style="font-size:13px;color:var(--cm-muted);margin-top:3px">${esc(d.claim_excerpt)}</div>` : ""}</div>${button(fusActionLabel(d),"ovDraft",d.draft_id,"btn-subtle",`data-open-draft="${esc(d.draft_id)}"`)}</div>`).join("") ||
      `<div class="act-row"><span class="act-num">01</span><strong>Find pages that need a clearer answer</strong>${goBtn("inbox","Page checkup →","btn-subtle")}</div>`;
  }
  function fusSplitLabel(a, b) {
    const ak = enginesKey(a.run), bk = enginesKey(b.run);
    if (ak !== null && bk !== null && ak !== bk) return "Engine set changed";
    const as=fusSelection(a),bs=fusSelection(b);
    if(as.known&&bs.known&&JSON.stringify([as.standardIds.slice().sort(),as.extendedIds.slice().sort()])!==JSON.stringify([bs.standardIds.slice().sort(),bs.extendedIds.slice().sort()]))return "Engine set changed";
    const ah = hashKey(a.run), bh = hashKey(b.run);
    if (ah !== null && bh !== null && ah !== bh) return "Question set changed";
    if (a.run.mix_version !== b.run.mix_version || (count(a.run.rounds) && count(b.run.rounds) && a.run.rounds!==b.run.rounds)) return "Run format changed";
    return null;
  }
  const fusSame = (a,b) => window.CitMarkOverviewNotes.sameFormat(a.run,b.run) && !fusSplitLabel(a,b);
  function fusPoints() {
    const byId = new Map();
    for (const p of [...trajPast, ...fusWindowPast, current]) {
      if (!p || !p.run?.run_id || !runs.some(r=>r.run_id===p.run.run_id&&r.brand_id===brand.id) || current&&byTime(p)>byTime(current)) continue;
      byId.set(p.run.run_id, p);
    }
    return [...byId.values()].sort((a, b) => byTime(a) - byTime(b));
  }
  function fusBaselineChart(shown) {
    const narrow = innerWidth < 651, W = narrow ? Math.max(246, innerWidth - 56) : 900, H = 222;
    const x = (j) => shown.length === 1 ? (W + 46 - 20) / 2 : (W < 500 ? 46 : 62) + j * (W - (W < 500 ? 66 : 100)) / Math.max(1, shown.length - 1);
    const y = (v) => 178 - v * 1.43;
    const grid = [0, 25, 50, 75, 100].map((k) => `<line x1="46" x2="${W - 20}" y1="${y(k)}" y2="${y(k)}" stroke="var(--cm-line)" stroke-dasharray="3 5"/><text x="5" y="${y(k) + 5}">${k}%</text>`).join("");
    const breaks = shown.map((_, j) => {
      if (!j) return "";
      const label = fusSplitLabel(shown[j - 1].p, shown[j].p);
      if (!label) return "";
      const mid = (x(j - 1) + x(j)) / 2;
      return `<g data-breakpoint><line x1="${mid}" x2="${mid}" y1="20" y2="178" stroke="var(--cm-muted)" stroke-dasharray="4 5"/><text x="${mid}" y="14" text-anchor="middle">${label}</text></g>`;
    }).join("");
    const chunks = [];
    for (const [j, s] of shown.entries()) {
      if (!s.ok || s.rate == null) continue;
      const prev = shown[j - 1], last = chunks.at(-1);
      if (prev && prev.ok && prev.rate != null && last && fusSame(prev.p, s.p)) last.push({ s, j });
      else chunks.push([{ s, j }]);
    }
    const wash = `<defs><linearGradient id="fusion-area-wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e8541e" stop-opacity=".30"/><stop offset="100%" stop-color="#e8541e" stop-opacity="0"/></linearGradient></defs>`;
    const areas = chunks.filter((c) => c.length >= 2).map((c) => `<polygon fill="url(#fusion-area-wash)" points="${x(c[0].j)},178 ${c.map(({ s, j }) => x(j) + "," + y(s.rate)).join(" ")} ${x(c.at(-1).j)},178"/>`).join("");
    const lines = chunks.filter((c) => c.length >= 2).map((c) => `<polyline data-headline-segment points="${c.map(({ s, j }) => x(j) + "," + y(s.rate)).join(" ")}" fill="none" stroke="var(--cm-accent)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`).join("");
    const dots = shown.map((s, j) => s.ok && s.rate != null ? `<circle data-headline-point cx="${x(j)}" cy="${y(s.rate)}" r="4.6" fill="var(--cm-accent)" stroke="var(--cm-surface)" stroke-width="1.4" tabindex="0"><title>${date(s.p.run.started_at)} · ${pct(s.rate)} · ${fmt(s.h)}/${fmt(s.n)}</title></circle>` : "").join("");
    const events = Array.isArray(draftList)
      ? published().map((d) => ({ done_at: publishedDate(d) })).filter((a) => a.done_at)
      : (ovActions && ovActionsFor === brand.id ? ovActions : []).filter((a) => a.status === "done" && a.done_at);
    const done = events.filter((a) => Date.parse(a.done_at) >= Date.parse(shown[0].p.run.started_at) && Date.parse(a.done_at) <= Date.parse(shown.at(-1).p.run.started_at)).sort((a, b) => Date.parse(b.done_at) - Date.parse(a.done_at))[0];
    let event = "";
    if (done) {
      const end = shown.findIndex((s) => Date.parse(s.p.run.started_at) >= Date.parse(done.done_at));
      const later = shown[end], earlierP = shown[end - 1];
      const f = !earlierP || later.p.run.started_at.slice(0, 10) === done.done_at.slice(0, 10) ? x(end) : x(end - 1) + (x(end) - x(end - 1)) * (Date.parse(done.done_at) - Date.parse(earlierP.p.run.started_at)) / (Date.parse(later.p.run.started_at) - Date.parse(earlierP.p.run.started_at));
      const align = f > W * .63 ? "end" : f < W * .36 ? "start" : "middle", anchor = align === "end" ? f - 6 : align === "start" ? f + 6 : f;
      event = `<g data-completed-action="${esc(done.done_at.slice(0, 10))}"><line x1="${f}" x2="${f}" y1="28" y2="178" stroke="var(--cm-accent)" stroke-opacity=".78" stroke-dasharray="4 4"/><text style="fill:var(--cm-accent-text)" x="${anchor}" y="${breaks ? 29 : 21}" text-anchor="${align}">Action completed · ${date(done.done_at)}</text></g>`;
    }
    const visibleTicks = shown.length > 4 && narrow ? new Set([0, Math.floor((shown.length - 1) / 2), shown.length - 1]) : null;
    const dates = shown.map((s, j) => visibleTicks && !visibleTicks.has(j) ? "" : `<text x="${x(j)}" y="204" text-anchor="middle">${date(s.p.run.started_at)}</text>`).join("");
    const single = shown.length === 1 && shown[0].ok && shown[0].rate != null ? `<text class="baseline-dot-label" x="${x(0)}" y="${y(shown[0].rate) - 13}" text-anchor="middle">Baseline · ${pct(shown[0].rate)}</text>` : "";
    const unavailable = shown.some((s) => s.ok && s.rate != null) ? "" : `<text class="baseline-missing-label" x="${(W + 46 - 20) / 2}" y="101" text-anchor="middle">No baseline point yet</text>`;
    return `<svg class="fusion-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="5-Engine Mention Rate Trajectory" font-size="${narrow ? 12 : 13}">${wash}${grid}${areas}${breaks}${event}${lines}${dots}${single}${unavailable}${dates}</svg>`;
  }
  function fusChart() {
    const pts = fusPoints();
    const shown=pts.map(p=>{const h=fusStandard(p);return {p,w:p.window||null,ok:fusEligible(p)&&h?.point_ok===true,rate:h?.rate??null,h:h?.hits??0,n:h?.returned??0};});
    const comparable = shown.some((s,i)=>i>0 && s.ok && s.rate!=null && shown[i-1].ok && shown[i-1].rate!=null && fusSame(shown[i-1].p,s.p));
    if (!shown.length) return "";
    const W = innerWidth < 651 ? 430 : 900, H = 222;
    const x = (j) => (W < 500 ? 50 : 62) + j * (W - (W < 500 ? 77 : 100)) / Math.max(1, shown.length - 1);
    const y = (v) => 178 - v * 1.43;
    const grid = [0, 25, 50, 75, 100].map((k) => `<line x1="46" x2="${W - 20}" y1="${y(k)}" y2="${y(k)}" stroke="var(--cm-line)" stroke-dasharray="3 5"/><text x="5" y="${y(k) + 5}">${k}%</text>`).join("");
    const breaks = shown.map((_,j) => {
      if (!j) return "";
      const prevJ=j-1;
      const label = fusSplitLabel(shown[prevJ].p, shown[j].p);
      if (!label) return "";
      const mid = (x(prevJ) + x(j)) / 2;
      return `<g data-breakpoint><line x1="${mid}" x2="${mid}" y1="20" y2="178" stroke="var(--cm-muted)" stroke-dasharray="4 5"/><text x="${mid}" y="14" text-anchor="middle">${label}</text></g>`;
    }).join("");
    const okIdx = shown.map((s,j)=>(s.ok && s.rate!=null)?j:-1).filter(j=>j>=0);
    const swapAt = okIdx.find((j, k) => {
      if (!k) return false;
      const prevJ = okIdx[k - 1];
      return fusSplitLabel(shown[prevJ].p, shown[j].p) === "Engine set changed" &&
        fusSelection(shown[prevJ].p).standardIds.includes("deepseek") && fusSelection(shown[j].p).standardIds.includes("bing_aimode") &&
        str(shown[prevJ].p.run.started_at).slice(0, 10) < "2026-12-18" &&
        str(shown[j].p.run.started_at).slice(0, 10) >= "2026-12-18";
    });
    const chunks = [];
    for (const [j, s] of shown.entries()) {
      if (!s.ok || s.rate == null) continue;
      const prev = shown[j - 1], last = chunks.at(-1);
      if (prev && prev.ok && prev.rate != null && last && fusSame(prev.p,s.p)) last.push({ s, j });
      else chunks.push([{ s, j }]);
    }
    const wash = `<defs><linearGradient id="fusion-area-wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e8541e" stop-opacity=".30"/><stop offset="100%" stop-color="#e8541e" stop-opacity="0"/></linearGradient></defs>`;
    const areas = chunks.filter((c) => c.length >= 2).map((c) => `<polygon fill="url(#fusion-area-wash)" points="${x(c[0].j)},178 ${c.map(({ s, j }) => x(j) + "," + y(s.rate)).join(" ")} ${x(c.at(-1).j)},178"/>`).join("");
    const lines = chunks.filter((c) => c.length >= 2).map((c) => `<polyline data-headline-segment points="${c.map(({ s, j }) => x(j) + "," + y(s.rate)).join(" ")}" fill="none" stroke="var(--cm-accent)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`).join("");
    const dots = shown.map((s, j) => s.ok && s.rate != null ? `<circle data-headline-point cx="${x(j)}" cy="${y(s.rate)}" r="4.6" fill="var(--cm-accent)" stroke="var(--cm-surface)" stroke-width="1.4"><title>${date(s.p.run.started_at)} · ${pct(s.rate)} · ${fmt(s.h)}/${fmt(s.n)}</title></circle>` : "").join("");
    const events = Array.isArray(draftList)
      ? published().map((d) => ({ done_at: publishedDate(d) })).filter((a) => a.done_at)
      : (ovActions && ovActionsFor === brand.id ? ovActions : []).filter((a) => a.status === "done" && a.done_at);
    const done = events.filter((a) => Date.parse(a.done_at) >= Date.parse(shown[0].p.run.started_at) && Date.parse(a.done_at) <= Date.parse(shown.at(-1).p.run.started_at)).sort((a, b) => Date.parse(b.done_at) - Date.parse(a.done_at))[0];
    let event = "";
    if (done) {
      const end = shown.findIndex((s) => Date.parse(s.p.run.started_at) >= Date.parse(done.done_at));
      const later = shown[end], earlier = shown[end - 1];
      const f = !earlier || later.p.run.started_at.slice(0, 10) === done.done_at.slice(0, 10) ? x(end) : x(end - 1) + (x(end) - x(end - 1)) * (Date.parse(done.done_at) - Date.parse(earlier.p.run.started_at)) / (Date.parse(later.p.run.started_at) - Date.parse(earlier.p.run.started_at));
      const align = f > W * .63 ? "end" : f < W * .36 ? "start" : "middle", anchor = align === "end" ? f - 6 : align === "start" ? f + 6 : f;
      event = `<g data-completed-action="${esc(done.done_at.slice(0, 10))}"><line x1="${f}" x2="${f}" y1="28" y2="178" stroke="var(--cm-accent)" stroke-opacity=".78" stroke-dasharray="4 4"/><text style="fill:var(--cm-accent-text)" x="${anchor}" y="${breaks ? 29 : 21}" text-anchor="${align}">Action completed · ${date(done.done_at)}</text></g>`;
    }
    const dates = shown.map((s, j) => `<text x="${x(j)}" y="204" text-anchor="middle">${date(s.p.run.started_at)}</text>`).join("");
    const chartTitle="5-Engine Mention Rate Trajectory";
    const svg = `<svg class="fusion-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${chartTitle}" font-size="${W < 500 ? 14 : 16}">${wash}${grid}${areas}${breaks}${event}${lines}${dots}${dates}</svg>`;
    const head = (right) => `<section class="chart-board ov-trajectory-board" aria-label="${chartTitle}"><div class="chart-top"><div><h2>${chartTitle}</h2><p class="fusion-meta">Each point covers up to 5 runs ending on that date.</p></div>${right}</div>`;
    if (comparable) return head(`<button class="ov-compare-action" data-go="history">Compare snapshots <span aria-hidden="true">→</span></button>`) + svg + `</section>`;
    const dotsReady = shown.filter((s2) => s2.ok && s2.rate != null).length;
    const singleRun = shown.length === 1, lastOk = singleRun && shown[0].ok && shown[0].rate != null;
    const baselineStatus = singleRun ? (lastOk ? "Baseline recorded" : "Building a baseline") : dotsReady === 0 ? "Building a baseline" : null;
    const baselineDetail = singleRun ? (lastOk ? "Your first completed snapshot is the baseline. A second comparable snapshot will show a trend." : "There are not enough returned answers to establish the window score yet.") : dotsReady === 0 ? "There are not enough returned answers to establish a comparable score yet." : "";
    return head(baselineStatus ? `<span class="baseline-status">${baselineStatus}</span>` : "") + (baselineDetail ? `<p class="baseline-detail">${baselineDetail}</p>` : "") + fusBaselineChart(shown) + `</section>`;
  }
  function fusAvoidLabelCollision() {
    const svg = document.querySelector("#fusTraj svg");
    const label = svg?.querySelector("[data-completed-action] text"), marker = label?.previousElementSibling;
    const labels = [...(svg?.querySelectorAll("[data-breakpoint] text") || [])];
    if (!label || !marker || !labels.length || !svg.getClientRects().length) return;
    const initial = { x: label.getAttribute("x"), y: label.getAttribute("y"), anchor: label.getAttribute("text-anchor") };
    const overlap = (a, b) => a.width > 0 && b.width > 0 && a.x < b.x + b.width + 6 && b.x < a.x + a.width + 6;
    const boxes = labels.map((e) => e.getBBox()), start = label.getBBox();
    if (!boxes.some((b) => overlap(start, b))) return;
    const mx = Number(marker.getAttribute("x1")), view = svg.viewBox.baseVal;
    const choices = initial.anchor === "end" ? [["start", mx + 7], ["end", mx - 7]] : [["end", mx - 7], ["start", mx + 7]];
    for (const [anchor, n] of choices) {
      label.setAttribute("text-anchor", anchor); label.setAttribute("x", n);
      const b = label.getBBox();
      if (b.x >= view.x + 3 && b.x + b.width <= view.x + view.width - 3 && !boxes.some((o) => overlap(b, o))) return;
    }
    label.setAttribute("text-anchor", initial.anchor); label.setAttribute("x", initial.x);
    const lineHeight = Math.max(start.height, parseFloat(getComputedStyle(label).fontSize) * 1.6);
    const bottom = Math.max(...boxes.filter((o) => overlap(start, o)).map((o) => o.y + o.height));
    label.setAttribute("y", Math.max(Number(initial.y) + lineHeight, bottom + (Number(initial.y) - start.y) + 5));
  }
  let fusResizeBound = false;
  function fusDrawTraj() {
    const plate = $("fusTraj");
    if (!plate || !current) return;
    plate.innerHTML = fusChart();
    fusAvoidLabelCollision();
    if (!fusResizeBound) { fusResizeBound = true; window.addEventListener("resize", () => fusDrawTraj()); }
  }
  function fusPlannedTotal(m) {
    const w = m?.window;
    if (!w) return 0;
    let total = 0;
    for (const leg of Object.values(w.legs || {})) total += Number(leg?.planned) || 0;
    total += Number(w.google?.aimode?.planned) || 0;
    total += Number(w.google?.aio?.planned) || 0;
    return total;
  }
  function dashboard() {
    const m=current,b=brand.name;
    if (!m && rvWaitingState()) return rvFullView("Overview");
    if (reportEntries.length && (diag() || !m)) return entryFrame04();
    if (!m) return dataError && !order ? retry(dataError) : entryView();
    const cs=m.run.competitor_share;
    const top=cs?.state==="done" && num(cs.brand?.share) ? list(cs.competitors).find(c=>c?.name && num(c.share)) : null;
    const open=ovWaitingDrafts(), w=m.window||null, h=fusStandard(m), brandName=esc(m.run.brand_name||b),engineLabel=fusStandardLabel(m);
    return `<div class="edov">
 <div class="ctx-bar ov-context"><div class="ov-context-left"><span class="mono">Measured ${date(m.run.started_at)} · ${engineLabel}</span><button type="button" class="ov-context-jump" data-act="ovScroll" data-val="title">Visibility score <span aria-hidden="true">↓</span></button></div><div class="ctx-links ov-report-actions"><button type="button" data-act="brief" id="ovExportBtn" class="ov-export">Export brief</button>${(() => { const rid = fusReportTarget(); return rid
        ? `<button type="button" class="ov-full-report" data-act="ovFullReport" data-val="${esc(srReportHref(rid, "overview"))}">Full report <span aria-hidden="true">→</span></button>`
        : ``; })()}${shareReportButton(m)}</div></div>
 <div data-ov-watch id="v62-dw-host">${fusWatchRow()}</div>
 <div class="cover-head"><div class="kicker">Mention rate</div>
 <h1 class="cover-title" id="fusion-title">${h ? brandName+" is named in "+(h.rate!=null ? `<strong>${pct(h.rate)}</strong>` : "—")+" of buyer answers." : brandName+" · Mention rate unavailable"}</h1>
 ${h ? `<p class="cm-scope-line ov-scope">Pooled from every snapshot in this window.</p>` : ""}
 <section class="fusion-score" id="fusion-score" aria-label="Mention rate">
 <div class="mono fusion-window" id="fusion-window">${h ? "Last "+fmt(w.runs_included)+(w.runs_included===1?" run":" runs")+" · "+(date(w.from) === date(w.to) ? date(w.from) : date(w.from)+" – "+date(w.to)) : ""}</div>
 <p class="fusion-meta" id="fusion-pool">${h ? (h.returned === 0 ? "0 of " + fmt(fusPlannedTotal(m)) + " answers returned \u2014 not measured." : fmt(h.hits)+" mentions in "+fmt(h.returned)+" valid answers, pooled across the window") : "Window score unavailable for this engine selection."}</p>
 <p class="fusion-meta"><span>${w && w.runs_included === 1 ? "Scores are calculated over your first run." : "Scores are calculated over your last " + (w ? fmt(w.runs_included) : "5") + " runs, not just the latest snapshot."}</span><span class="v64-trajectory-link"><button type="button" class="ov-trajectory-jump" data-act="ovScroll" data-val="trajectory">View trajectory <span aria-hidden="true">↓</span></button></span></p>
 <div class="fusion-eng" id="fusion-engines">${fusEngRows(m)}</div></section></div>
 <div class="cover-kpis"><div><div class="ck-lbl">Mentions</div><div class="ck-val num">${h ? fmt(h.hits)+" / "+fmt(h.returned) : "—"}</div><div class="ck-sub">${engineLabel}</div></div>
 <div><div class="ck-lbl">Fixes ready</div><div class="ck-val num" id="ovFixesVal">${open ? fmt(open.length)+" open" : "—"}</div></div>
 <div><div class="ck-lbl">Top rival</div><div class="ck-val">${top ? esc(top.name) : "—"}</div><div class="ck-sub">${top ? pct(top.share*100)+" share" : ""}</div></div></div>
 ${fusExtBand(m)}
 <div data-ov-timeline data-ov-run="${esc(m.run.run_id)}"><div id="fusTraj"></div></div>
 <div data-ov-movers>${fusMovers(m)}</div>
 ${fusWorth(m)}
 <div data-ov-share>${fusShare(m)}</div>
 <div><div class="sec-row"><h2>Next steps</h2>${goBtn("inbox","Open Fix & Rewrite →","sec-link")}</div><div id="ovActionQueue" data-ov-actions>${fusActions()}</div></div></div>`;
  }

  const questions = () => current?.questions || [];
  const filters = [
    ["all", "All questions"],
    ["gap", "Priority gaps"],
    ["wrong", "Wrong facts"],
    ["strong", "Strong coverage"],
    ["mentioned", "Mentioned"],
  ];
  const matches = (q, k) => k === "all" || (k === "mentioned" ? q.h > 0 : q[k] === true);
  const goFix = (q) =>
    matchDraft(q)
      ? button(
          "Open fix draft →",
          "draft",
          matchDraft(q).draft_id,
          "btn-subtle",
        )
      : goBtn("facts", "Correct in Brand Facts →", "btn-subtle");
  function answersPatternDiagnosis(qs) {
    const traced = qs.map((q, i) => ({ q, i }));
    const priced = traced.filter(({ q }) =>
      /(?:\b(?:under|below|less than|up to|no more than)\b\s*(?:(?:USD|GBP|EUR)\s*|[$£€]\s*)\d|\bprice cap\b)/i.test(q.text) && q.n === 5 && q.h === 0);
    const wrong = traced.filter(({ q }) => q.wrong);
    const next = traced.filter(({ q }) => q.n > 0 && !q.wrong)
      .sort((a, b) => Number(b.q.gap) - Number(a.q.gap) || a.q.h / a.q.n - b.q.h / b.q.n || a.i - b.i)[0];
    const countLabel = (n) => `${fmt(n)} question${n === 1 ? "" : "s"}`;
    const inspectEvidence = (entry, label) => entry ? button(label, "inspect", entry.i, "btn-subtle") : "";
    const rows = [
      ["Price-cap visibility", priced.length ? `${countLabel(priced.length)} with a price cap had 0 of 5 standard engines mention your brand.`
        : "No fully measured price-cap questions had zero brand mentions.", inspectEvidence(priced[0], "Inspect a price-cap question →")],
      ["Wrong facts flagged", wrong.length ? `${countLabel(wrong.length)} with at least one answer flagged for a wrong fact. Review the original answer before correcting it.`
        : "No wrong facts were flagged in the measured answers.", inspectEvidence(wrong[0], "Inspect a flagged answer →")],
      ["Suggested next question", next ? `Recheck “${next.q.text}” (${fmt(next.q.h)} of ${fmt(next.q.n)} measured standard engines mentioned your brand).`
        : "No measured question is available to suggest for a recheck.",
        next && plan.track && editable() && !pendingRun ? button("Review next snapshot →", "run", "", "btn-subtle")
          : inspectEvidence(next, "Inspect the question →")],
    ];
    return `<section class="aa-pattern-grid" aria-label="Question pattern diagnosis">${rows.map(([title, desc, cta], i) =>
      `<div><span class="mono aa-pattern-num">0${i + 1}</span><h3>${esc(title)}</h3><p>${esc(desc)}</p>${cta}</div>`).join("")}</section>`;
  }
  let aaSelection = null;
  const aaQuestions = () => {
    if (!current?.readingAnswers) return questions();
    const qs=questions(), known=new Set(qs.map(q=>q.slot ?? q.id ?? q.text));
    // Keep questions with optional-engine-only evidence readable, without adding them to the standard scoring pool.
    return qs.concat([...current.readingAnswers].filter(([key])=>!known.has(key)).map(([,records])=>{
      const a=records[0];
      return finalize({id:a.question_id,slot:a.slot,text:a.question_text || "Question wording unavailable",cells:cells()});
    }));
  };
  const aaCoverage = q => q.n
    ? `${fmt(q.h)} of ${fmt(q.n)} measured standard engines mentioned ${brand.name}.`
    : "No standard engine has a measured answer for this question.";
  const aaNames = id => id === "aio" ? "Google AI Overviews" : id === "ai_mode" ? "Google AI Mode" : RV_LABEL[id] || id;
  // History returns answer_id/fetched_at, not a round ordinal. Index the answers, not imaginary rounds.
  const aaText = a => a.status === "ok" && a.engine !== "ai_mode" ? str(a.answer_text) || str(a.answer_excerpt) : "";
  function aaGroups(q) {
    const key = q.slot ?? q.id ?? q.text;
    const records = current.readingAnswers?.get(key) || q.cells.flatMap((c, j) => c.answers.map(a => ({engine: ["chatgpt","perplexity","gemini","aio","bing_aimode","claude"][j], ...a})));
    const groups = new Map();
    for (const a of records) {
      if (!groups.has(a.engine)) groups.set(a.engine, []);
      groups.get(a.engine).push(a);
    }
    const sequence = ["chatgpt","gemini","aio","ai_mode","perplexity","bing_aimode","claude","grok_web","meta_ai","deepseek"];
    const rank = id => sequence.includes(id) ? sequence.indexOf(id) : sequence.length;
    return [...groups.entries()].sort((a,b) => rank(a[0])-rank(b[0]) || String(a[0]).localeCompare(String(b[0])));
  }
  function aaEngineBreakdown(rec) {
    if (rec.state !== "done" || !rec.by_engine || !current.readingEngineBase) return "";
    const row = ([id, x]) => {
      const n = current.readingEngineBase.get(id) || 0;
      const ok = x && [x.n, x.k, x.mentioned_only_k].every(count) && x.k + x.mentioned_only_k <= x.n && x.n <= n;
      return `<div><strong>${esc(aaNames(id))}</strong><span>n=${fmt(n)} returned</span><p>${ok ? `Recommended ${fmt(x.k)} · Mentioned only ${fmt(x.mentioned_only_k)} · Not mentioned ${fmt(x.n - x.k - x.mentioned_only_k)}${x.n < n ? ` · ${fmt(n - x.n)} unclassified` : ""}` : n ? "No classification available." : "No answers returned."}</p></div>`;
    };
    const entries = Object.entries(rec.by_engine);
    const preSwap = str(current.run.started_at).slice(0, 10) < "2026-12-18";
    const isArchived = (id) => id === "deepseek" && preSwap;
    const isOptional = (id) => !isArchived(id) && RV_ADDON.has(id);
    const zone = (title, rows) => rows.length ? `<h3>${title}</h3>${rows.map(row).join("")}` : "";
    return `<div class="aa-eng-table">${zone("By engine", entries.filter(([id]) => !isArchived(id) && !isOptional(id)))}${zone("Optional engines", entries.filter(([id]) => isOptional(id)))}${zone("Archived", entries.filter(([id]) => isArchived(id)))}</div>`;
  }
  // Select-only reader controls. Use the dashboard popover surface instead of an OS menu;
  // older browsers without popover support keep their accessible native select.
  function aaPicker(id, label, options, value, actionName, hiddenLabel = false) {
    const active = options.find(o => o[0] === value);
    const labelled = `<span id="${id}Label" class="${hiddenLabel ? "aa-visually-hidden" : "aa-field-label"}">${esc(label)}</span>`;
    if (!("showPopover" in HTMLElement.prototype)) return `<label class="aa-field">${labelled}<select id="${id}">${options.map(([key,name])=>`<option value="${esc(key)}" ${key===value?"selected":""}>${esc(name)}</option>`).join("")}</select></label>`;
    return `<div class="aa-field">${labelled}
      <button type="button" id="${id}" class="aa-pick" popovertarget="${id}List" aria-expanded="false" aria-haspopup="listbox" aria-controls="${id}List" aria-labelledby="${id}Label ${id}Value"><span id="${id}Value">${esc(active[1])}</span></button>
      <div class="aa-pick-list" id="${id}List" popover="auto" role="listbox" aria-labelledby="${id}Label">
      ${options.map(([key,name])=>`<button type="button" role="option" tabindex="-1" ${key===value?"autofocus":""} aria-selected="${key===value}" data-act="${actionName}" data-val="${esc(key)}">${esc(name)}</button>`).join("")}</div></div>`;
  }
  function aaPlacePicker(list) {
    const trigger = list.previousElementSibling, rect = trigger.getBoundingClientRect();
    const edge = 8, gap = 4, bottom = innerHeight - edge - rect.bottom - gap, top = rect.top - edge - gap;
    const below = bottom >= Math.min(list.children.length * 44 + 14, 304) || bottom >= top;
    const width = Math.min(Math.max(220, rect.width), innerWidth - 2*edge);
    list.style.width = width + "px";
    list.style.left = Math.max(edge, Math.min(rect.right - width, innerWidth-width-edge)) + "px";
    list.style.maxHeight = Math.max(44, below ? bottom : top) + "px";
    list.style.top = below ? (rect.bottom + gap) + "px" : "auto";
    list.style.bottom = below ? "auto" : (innerHeight - rect.top + gap) + "px";
  }
  function aaPickerToggle(e) {
    const list = e.target;
    if (!list.matches?.("#view-questions .aa-pick-list")) return;
    const trigger = list.previousElementSibling, opened = e.newState === "open";
    trigger.setAttribute("aria-expanded", String(opened));
    if (!opened) return;
    aaPlacePicker(list);
    if (e.type === "toggle" && !list.contains(document.activeElement)) list.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});
  }
  document.addEventListener("beforetoggle", aaPickerToggle, true);
  document.addEventListener("toggle", aaPickerToggle, true);
  // Keep the menu attached to its control as the viewport or the dashboard scrolls.
  const aaMovePicker = () => {
    if (view === "questions" && "showPopover" in HTMLElement.prototype) {
      const list = document.querySelector("#view-questions .aa-pick-list:popover-open");
      if (list) aaPlacePicker(list);
    }
  };
  window.addEventListener("resize", aaMovePicker, {passive:true});
  main.addEventListener("scroll", aaMovePicker, {passive:true});
  document.addEventListener("keydown", e => {
    const trigger = e.target.closest?.("#view-questions .aa-pick");
    if (trigger && ["ArrowDown","ArrowUp"].includes(e.key)) {e.preventDefault();trigger.click();return;}
    const list = e.target.closest?.("#view-questions .aa-pick-list");
    if (!list || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      list.hidePopover();list.previousElementSibling.focus({preventScroll:true});return;
    }
    const items = [...list.children], ix=items.indexOf(e.target);
    let next = {Home:0,End:items.length-1,ArrowUp:(ix-1+items.length)%items.length,ArrowDown:(ix+1)%items.length}[e.key];
    if (next === undefined && e.key.length === 1 && e.key !== " ") {
      const ordered = [...items.slice(ix+1),...items.slice(0,ix+1)];
      const match = ordered.find(el=>el.textContent.toLowerCase().startsWith(e.key.toLowerCase()));
      if (match) next = items.indexOf(match);
    }
    if (next !== undefined) {e.preventDefault();items[next].focus();}
  });
  const flagJoinTried = new Set(), flagConfirmed = new Set();
  async function joinAnswerVerdicts(runId) {
    const raw = await optional(api("/snapshots/" + enc(runId) + "/answers"));
    const rows = Array.isArray(raw) ? raw : list(raw?.answers);
    if (!rows.length || current?.run?.run_id !== runId) return;
    const byId = new Map(rows.filter((r) => r?.answer_id).map((r) => [String(r.answer_id), r]));
    let touched = false;
    for (const records of current.readingAnswers?.values() || [])
      for (const a of records) {
        const r = a?.answer_id ? byId.get(String(a.answer_id)) : null;
        if (r) { a.recommendation = r.recommendation ?? null; a.flagged = !!r.flagged; touched = true; }
      }
    if (touched && view === "questions" && aaSelection) aaRepaint("#aaQuestionTitle");
  }
  function aaDisplayedAnswer() {
    if (!aaSelection || !current) return null;
    const q = aaQuestions()[aaSelection.i];
    if (!q) return null;
    const pairs = aaGroups(q), full = (a) => a.status === "ok" && a.engine !== "ai_mode" && !!str(a.answer_text);
    const first = pairs.find(([, as]) => as.some(full)) || pairs.find(([, as]) => as.some(aaText));
    const [id, group] = pairs.find(([k]) => k === aaSelection.engine) || first || pairs[0] || ["", []];
    const requested = aaSelection.answer;
    const index = Number.isInteger(requested) && requested >= 0 && requested < group.length ? requested : (group.some(full) ? group.findIndex(full) : Math.max(0, group.findIndex(aaText)));
    return { q, id, group, index, a: group[index] };
  }
  const AA_VERDICTS = { recommended: "Recommended", mentioned_only: "Mentioned only", not_mentioned: "Not mentioned" };
  function aaJudgmentLine(a) {
    if (!a) return "";
    if (a.recommendation === undefined && a.answer_id && current?.run?.run_id && !flagJoinTried.has(current.run.run_id)) {
      flagJoinTried.add(current.run.run_id);
      joinAnswerVerdicts(current.run.run_id);
    }
    const label = AA_VERDICTS[a.recommendation];
    if (!label || !a.answer_id) return "";
    const control = a.flagged
      ? (flagConfirmed.has(String(a.answer_id)) ? `<span class="aa-flag-done">Flagged. Your flag is saved and used to improve how answers are judged.</span>` : `<span class="aa-flag-state">Flagged</span>`)
      : button("Flag this judgment", "flagJudgment", "", "btn-subtle aa-flag-btn");
    return `<div class="aa-judgment"><span class="aa-judgment-label">${label}</span>${control}</div>`;
  }
  function aaQuestionPage(q, recTally) {
    const pairs = aaGroups(q), full = a => a.status === "ok" && a.engine !== "ai_mode" && !!str(a.answer_text);
    const first = pairs.find(([,as])=>as.some(full)) || pairs.find(([,as])=>as.some(aaText));
    const [id, group] = pairs.find(([k])=>k===aaSelection.engine) || first || pairs[0] || ["",[]];
    const requested = aaSelection.answer;
    const index = Number.isInteger(requested) && requested>=0 && requested<group.length ? requested : (group.some(full) ? group.findIndex(full) : Math.max(0,group.findIndex(aaText)));
    const a=group[index], text=a ? aaText(a) : "", dated=a?.fetched_at ? date(a.fetched_at,true) : "";
    const longText = text.length > 900 || text.split("\n").length > 10;
    const bases=group.filter(a=>a.status==="ok").length;
    const src=a?.status==="ok" ? cited(a).filter(d=>plan.studio || allowedSources(current).some(s=>s.domain===d)) : [];
    const aio=id==="aio" || id==="ai_mode" ? rvAioRun(current.aioRun) : null;
    const engOpts = pairs.map(([k]) => [k, aaNames(k)+(RV_ADDON.has(k)?" · Optional":"")]);
    const ansOpts = group.map((r,j) => [String(j), `Answer ${j+1} of ${group.length}${r.status!=="ok"?" · Not returned":""}`]);
    return `<div class="answers-spec reading-answers aa-page">
      ${button("← Back to buyer questions","aaReturn","","ctx-link aa-back")}
      <header class="aa-question-head"><div class="kicker">AI Answers · ${esc(date(current.run.started_at))} snapshot</div>
      <h1 id="aaQuestionTitle" tabindex="-1">${esc(q.text)}</h1><p>${esc(aaCoverage(q))}</p></header>
      ${current.run.rec ? `<div class="aa-tally"><span class="kicker">This question · all measured engines</span>${recTally(q) || '<span class="aa-rec-q">Recommendation counts unavailable.</span>'}</div>` : ""}
      <section class="aa-reader"><div class="aa-reader-head"><div><span class="kicker">Original evidence</span><h2>Read the answer</h2></div>
      ${pairs.length?`${aaPicker("aaEngineSelect","Engine",engOpts,id,"aaEngine")}`:""}</div>
      ${a?`<article class="aa-paper"><div class="aa-paper-head"><div class="aa-author">${rvEngineLogo(rvEngine(id))}<strong>${esc(aaNames(id))}</strong></div>
      <div class="aa-controls">${group.length>1?`${aaPicker("aaAnswerSelect","Choose answer",ansOpts,String(index),"aaAnswer",true)}`:`<span class="mono">Answer 1 of 1</span>`}</div></div>
      <div class="aa-paper-meta">n=${fmt(bases)} returned for this engine${dated&&dated!=="—"?" · "+esc(dated):""}</div>
      ${aio?`<p class="aa-note">AI Overviews appeared for ${fmt(aio.appeared)} of ${fmt(aio.planned)} questions asked in this run.</p>`:""}
      ${text ? `${!str(a.answer_text)?tag("Excerpt"):""}<div id="aaOriginal" class="aa-original${longText?" aa-folded":""}">${highlights(text)}</div>${longText?button("Read full answer","aaExpand","","btn-subtle aa-expand",'aria-expanded="false" aria-controls="aaOriginal"'):""}` : note(a.status === "ok" ? "Verbatim text unavailable." : "No answer returned.")}
      ${src.length?`<div class="aa-source-list"><span>Cited sources</span>${src.map(d=>`<span class="cite-pill">${esc(d)}</span>`).join("")}</div>`:""}
      ${aaJudgmentLine(a)}
      </article>`:note("No original answer is available for this question.")}</section>
      <div class="aa-next-action">${goFix(q)} ${matchDraft(q) ? goBtn("facts","Correct in Brand Facts →") : ""}</div>
    </div>`;
  }
  function aaRepaint(selector, scroll = 0) {
    const el = document.getElementById("view-questions");
    if (!el || view !== "questions") return;
    const prior = el.querySelector(".reading-answers");
    if (!prior) return;
    prior.outerHTML = matrix();
    const custom = el.querySelector(".custom-questions");
    if (aaSelection && custom) custom.remove();
    if (!aaSelection && !custom) el.insertAdjacentHTML("beforeend",customQuestionsSection());
    main.scrollTop = scroll;
    el.querySelector(selector)?.focus({preventScroll:true});
  }

  let readingQuestionBrand, readingQuestionQuery = "", readingAnswersExpanded = false;
  function matrix() {
    if (!current && rvWaitingState()) return rvFullView("AI Answers");
    const qs = aaQuestions();
    if (!qs.length) {
      if (dataError === "No completed snapshot available." && !inflight.length && !current && !rvWaitingState()) return note(dataError) + button("Retry","reload","","btn-subtle");
      return answersEmpty();
    }
    if (readingQuestionBrand !== brand.id) {
      readingQuestionBrand = brand.id;
      readingQuestionQuery = "";
      readingAnswersExpanded = false;
    }
    // Count source is the run's canonical progress block (contract shape:
    // top-level on the document, mirrored on the run head). No derivation
    // from the answers grid - one source, read as written.
    const prog = current?.run?.progress ?? null;
    const gapFact = prog && count(prog.succeeded) && count(prog.total) && prog.total > 0 && prog.succeeded <= prog.total
      ? { back: prog.succeeded, total: prog.total }
      : null;
    const R = current?.run?.rec ?? null;
    const recByQ = new Map(list(R?.by_question).map((e) => [String(e.question_id), e]));
    const recTally = (q) => {
      if (!has(q.id)) return "";
      if (R?.state !== "done") return `<span class="aa-rec-q">Recommendation classification unavailable for this question.</span>`;
      const key = String(q.id), e = recByQ.get(key);
      const n = current.returnedByQuestion?.get(key);
      if (!n) return "";
      if (!e || !e.n) return `<span class="aa-rec-q">n=${fmt(n)} returned · No answers classified</span>`;
      return `<span class="aa-rec-q">Recommended ${fmt(e.recommended || 0)} · Mentioned only ${fmt(e.mentioned_only || 0)} · Not mentioned ${fmt(e.not_mentioned || 0)} · n=${fmt(n)}${e.n < n ? ` returned · ${fmt(e.n)} classified` : ""}</span>`;
    };
    const recBlock = () => {
      if (!R) return "";
      if (R.state === "pending" || R.state === "running")
        return `<p class="aa-rec-note">Recommendation breakdown in progress — ${fmt(R.classified_n || 0)} of ${fmt(R.total_n || 0)} answers classified.</p>`;
      if (R.state === "failed")
        return `<p class="aa-rec-note">The recommendation breakdown couldn't be completed for this snapshot.</p>`;
      if (R.state !== "done") return "";
      const C = R.counts || {};
      const returned = C.answers_total ?? R.total_n;
      const n = count(returned) ? returned : current.answersReturned || 0;
      const classified = count(C.classified) ? C.classified : 0;
      const rc = C.recommended || 0, mo = C.mentioned_only || 0, nm = C.not_mentioned || 0;
      const mt = C.mentioned_total_k || (rc + mo);
      const RT = R.returned || null;
      const share = (v, x) => (v != null ? (100 * v).toFixed(1) + "%" : n ? (100 * x / n).toFixed(1) + "%" : "—");
      const k = count(C.unclassified_k) ? C.unclassified_k : Math.max(0, n - classified);
      const rowLine = (label, x, v) => `<p class="aa-rec-line">${label} — ${fmt(x)} answers (${share(v, x)})</p>`;
      return `<section class="aa-rec" aria-label="Answer breakdown">
        <div class="aa-rec-head"><h2>Answer breakdown</h2><span class="mono">n=${fmt(n)} returned answers</span></div>
        <p class="aa-rec-note">Rates in this breakdown use all returned answers in this snapshot, including optional engines and answers awaiting classification. Each question’s recommendation counts use the same engine scope. The mention dots and /5 scores cover the five standard engines.</p>
        ${rowLine("Recommended", rc, RT?.recommended_rate)}
        ${rowLine("Mentioned only", mo, RT?.mentioned_only_rate)}
        ${rowLine("Not mentioned", nm, RT?.not_mentioned_rate)}
        ${k > 0 ? rowLine("Returned, not yet read", k, n ? k / n : null) : ""}
        <p class="aa-rec-note">"Mentioned only" means an answer named your brand but did not recommend it — a mention can be neutral, or negative.</p>
        <div class="aa-rec-rate"><span>Recommendation rate</span><b>${share(RT?.recommended_rate, rc)}</b><span class="mono">${n ? `${fmt(rc)} of ${fmt(n)} returned` : ""}</span></div>
        <p class="aa-rec-note">The recommendation rate counts only answers that actively recommend your brand — a higher bar than being mentioned — so it normally runs far below the mention rate.</p>
        <div class="aa-rec-rate"><span>Mention rate</span><b>${share(RT?.mention_rate, mt)}</b><span class="mono">${n ? `${fmt(mt)} of ${fmt(n)} returned` : ""}</span></div>
        <div class="aa-rec-rate"><span>Recommended when mentioned</span><b>${RT?.recommended_when_mentioned != null ? (100 * RT.recommended_when_mentioned).toFixed(1) + "%" : mt ? (100 * rc / mt).toFixed(1) + "%" : "—"}</b><span class="mono">${fmt(rc)} of ${fmt(mt)} mentions</span></div>
      </section>`;
    };
    const query = readingQuestionQuery.trim().toLocaleLowerCase();
    const rows = qs.map((q, index) => {
      if (!matches(q, filter)) return "";
      const cells = engines.map(([name, , short], engineIndex) => {
        const cell = q.cells[engineIndex];
        const state = !cell.n ? "not measured" : cell.wrong ? "Wrong fact" : cell.h ? "Mentioned" : "Not mentioned";
        const dot = !cell.n ? '<span class="dot-na">—</span>' :
          `<span class="${cell.wrong ? "dot-wrong" : cell.h ? "dot-hit" : "dot-miss"}"></span>`;
        return `<div class="eng-cell" data-short="${short}" title="${esc(name + " · " + state)}"
          aria-label="${esc(name + " · " + state)}">${dot}</div>`;
      }).join("");
      const summary = q.n < 5 ? `${q.n}/5 read` + (gapFact ? " · not measured" : "") : q.h ? `${q.h}/5 engines mentioned your brand` : "0/5 engines";
      const score = q.n === 5 ? `<b>${20 * q.h}%</b> (${q.h}/5)` : esc(q.score);
      const fix = current.questions.includes(q) && (q.wrong || q.gap || (q.n < 5 && q.h === 0)) ?
        button(q.wrong ? "Fix fact →" : "Draft fix →", "fix", index, "btn-sm-accent") : "";
      return `<div class="m-row" tabindex="0" role="group" aria-label="Inspect question ${index + 1}" data-act="inspect" data-val="${index}" ${query && !q.text.toLocaleLowerCase().includes(query) ? "hidden" : ""}>
        <div class="q-cell"><div class="q-text">${esc(q.text)}</div>
          <div class="q-meta"><span class="${q.h ? "q-mentioned" : "tag-miss"}">${esc(summary)}</span>
          ${q.wrong ? tag("Wrong fact", "red") : q.negative ? tag("Negative", "amber") : ""}${recTally(q)}</div>
        </div>${cells}<div class="score-cell">${score}</div>
        <div class="act-cell">${fix}${button("Inspect", "inspect", index, "btn-sm-ghost")}</div>
      </div>`;
    }).join("");
    if (aaSelection && aaSelection.model !== current) aaSelection = null;
    if (aaSelection && qs[aaSelection.i]) return aaQuestionPage(qs[aaSelection.i], recTally);
    const readerOpen = readingAnswersExpanded || filter !== "all";
    const ranked = qs.map((q,i) => ({q,i})).sort((a,b) =>
      Number(b.q.wrong)-Number(a.q.wrong) || Number(b.q.gap)-Number(a.q.gap) ||
      Number(!!b.q.n)-Number(!!a.q.n) || a.i-b.i);
    const [lead,...rest] = ranked;
    const focusCard = `<section class="aa-focus"><div class="kicker">Start with one question</div><h2>${esc(lead.q.text)}</h2>
      <div class="aa-focus-base"><p>${esc(aaCoverage(lead.q))}</p>${button("Inspect original answers →","inspect",lead.i,"btn-primary")}</div></section>`;
    const starter = rest.slice(0,2).map(({q,i},j) =>
      `<li class="reading-question"><span class="aa-index mono">0${j+2}</span><div><strong>${esc(q.text)}</strong><span>${esc(aaCoverage(q))}</span></div>${button("Inspect","inspect",i,"btn-subtle")}</li>`).join("");
    return `<div class="answers-spec reading-answers">
      <header class="settings-page-head page-head">
        <div><div class="kicker">AI Answers · ${esc(date(current.run.started_at))} snapshot</div><h1 class="page-title">Read what AI told buyers.</h1><p class="page-sub">Review individual questions, then inspect the original answers behind them.</p></div>
        ${pageHelpButton()}
      </header>
      ${gapFact ? `<div class="rv-fact"><span class="rv-fact-line">${gapFact.back === 0 ? `0 of ${fmt(gapFact.total)} — not measured` : `${fmt(gapFact.back)} of ${fmt(gapFact.total)} answers returned.`}</span><span class="rv-fact-note">${gapFact.total > gapFact.back ? (gapFact.total - gapFact.back === 1 ? "1 answer didn't return. " : fmt(gapFact.total - gapFact.back) + " answers didn't return. ") + "Answers that don't come back aren't counted. We retry automatically where a retry can help." : ""}</span></div>` : ""}
      ${focusCard}
      ${starter ? `<section class="reading-preview" aria-label="More questions to inspect"><div class="reading-title"><h2>More questions to inspect</h2></div><ol>${starter}</ol></section>` : ""}
      <details class="reading-fold" id="answerDetails" ${readerOpen ? "open" : ""}><summary>See all ${fmt(qs.length)} questions and coverage</summary>
      <div class="reading-fold-body"><label class="reading-search">Find a buyer question<input type="search" id="readingQuestionSearch" value="${esc(readingQuestionQuery)}" placeholder="Search buyer questions…"></label>
      <div class="filters" role="group" aria-label="Filter questions">${filters.map(([key,label]) =>
        button(`${label} (${qs.filter(q => matches(q,key)).length})`, "filter", key,
          "chip " + (filter === key ? "active" : ""), "aria-pressed=" + (filter === key)),
      ).join("")}</div>

      <section class="matrix" aria-label="AI answer coverage">
        <div class="m-head"><div>Buyer question</div>
          ${engines.map(([name,,short]) => `<div class="eng" title="${esc(name)}">${short}</div>`).join("")}
          <div class="score">Mention ${guideTip("questions")}</div><div class="act">Actions</div>
        </div>
        ${rows || note("No questions match this filter.")}
      </section>
      <p id="readingSearchEmpty" class="small muted" ${query && !qs.some((q) => matches(q, filter) && q.text.toLocaleLowerCase().includes(query)) ? "" : "hidden"}>No questions match your search.</p>
      </div></details>
      ${R ? `<details class="reading-fold"><summary>Answer breakdown · all measured engines</summary>${recBlock()}${aaEngineBreakdown(R)}</details>` : ""}
      <details class="reading-fold"><summary>Question pattern diagnosis</summary>${answersPatternDiagnosis(qs)}</details>
    </div>`;
  }
  function inspect(i, source, qs = questions()) {
    const q = qs[i];
    assert(q);
    const cards = engines
      .map(([name], j) => {
        const c = q.cells[j],
          state = c.wrong
            ? "Wrong fact"
            : !c.n
              ? "not measured"
              : c.h
                ? "Mentioned"
                : "Not mentioned";
        const answers = c.answers
          .map((a) => {
            const body =
              a.status === "ok" && a.engine !== "ai_mode"
                ? str(a.answer_text)
                : "";
            const snippet =
              a.status === "ok" && a.engine !== "ai_mode" && !body
                ? str(a.answer_excerpt)
                : "";
            const domains = cited(a).filter(
              (d) =>
                plan.studio ||
                allowedSources(current).some((s) => s.domain === d),
            );
            return `<div class="answer">${body || snippet ? `${snippet ? tag("Excerpt") : ""}<p class="quote ans-quote">${highlights(body || snippet)}</p>` : note(a.status === "ok" ? "Verbatim text unavailable." : "No answer returned")}<div class="actions">${domains.map((d) => (d.length > 34 ? `<span class="mono small">${esc(d)}</span>` : `<span class="cite-pill ${within(d, domain(brand.domain)) ? "own" : ""}">${esc(d)}</span>`)).join("")}</div></div>`;
          })
          .join("");
        return `<article class="ans-block"><div class="ans-top"><span class="eng-name">${swatch(j)}${name}</span>${tag(state, c.wrong ? "red" : c.h ? "green" : "muted")}</div>${answers || note("not measured")}<div class="ans-foot">${goFix(q)}${matchDraft(q) ? goBtn("facts", "Correct in Brand Facts →") : ""}</div></article>`;
      })
      .join("");
    open("Standard engines · " + q.score, q.text, cards, source);
  }
  let mountRivalsList = null;
  function sourceUrls(r) {
    return [
      ...new Set(
        [
          r.url,
          r.source_url,
          ...list(r.cited_urls),
          ...list(r.citation_urls),
          ...list(r.urls),
        ]
          .map((x) => cleanUrl(typeof x === "string" ? x : x?.url))
          .filter(Boolean),
      ),
    ];
  }
  function channelBreakdown(data, address) {
    const urls = new Set(
      [data, ...colData, ...list(data.none_layer).filter(brandMatches)].flatMap(
        sourceUrls,
      ).map(address).filter(Boolean),
    );
    if (!urls.size)
      return title("Channel gap breakdown") + note("No cited URLs available for a channel breakdown.");
    const groups = new Map();
    for (const url of urls) {
      const d = host(url);
      const key = within(d, domain(brand.domain))
        ? "Own site pages"
        : within(d, "reddit.com")
          ? "Reddit threads"
          : within(d, "youtube.com") || d === "youtu.be"
            ? "YouTube reviews"
            : "Other cited pages";
      groups.set(key, (groups.get(key) || 0) + 1);
    }
    const order = ["Other cited pages", "Reddit threads", "YouTube reviews", "Own site pages"];
    const colors = { "Other cited pages": "cm-amber", "Reddit threads": "e-pplx", "YouTube reviews": "e-aio", "Own site pages": "cm-accent" };
    const present = order.filter((k) => groups.has(k));
    const max = Math.max(...present.map((k) => groups.get(k)));
    const footNames = { "Other cited pages": "other pages", "Reddit threads": "Reddit", "YouTube reviews": "YouTube", "Own site pages": "own site" };
    const footOrder = ["Other cited pages", "Reddit threads", "Own site pages", "YouTube reviews"];
    const foot = footOrder.filter((k) => groups.has(k)).map((k) => `${groups.get(k)} ${footNames[k]}`).join(" · ");
    return (
      title("Channel gap breakdown") +
      present
        .map(
          (k) =>
            `<div class="channel-row"><span>${k}</span>${bar((groups.get(k) * 100) / max, colors[k])}<span class="mono" data-total="${groups.get(k)}">${groups.get(k)} ${groups.get(k) === 1 ? "cite" : "cites"}</span></div>`,
        )
        .join("") +
      note(
        `Grouped from the ${urls.size} cited URLs below (${foot}).`,
      )
    );
  }
  async function rivals(token, sourcesRead) {
    if (!current && (rvWaitingState() || inflight.length))
      return head("Rivals & Sources", "Rivals and citations", "", "", competitorButton("Manage rival domains")) +
        note("Rival rankings and cited sources will appear after your first snapshot is ready.");
    const data = await sourcesRead;
    if (token !== epoch) return "";
    const ok =
      data &&
      brandMatches(data) &&
      current?.run.run_id === data.run_id &&
      data.reason !== "no_snapshots";
    colData = ok
      ? list(data.opportunities).filter(
          (r) => brandMatches(r) && domain(r.source_domain),
        )
      : [];
    const unavailable = !plan.studio
      ? lock("Win Citations · full URLs and email pitches")
      : !data || !brandMatches(data)
        ? retry("Win Citations unavailable.")
        : !ok
          ? current ? note("No outreach data for this snapshot.") : note("No snapshot available for outreach.")
          : "";
    let citationMix = !ok && current?.sources.length ? title("Top Cited Sources") + sources(current, "top8") : "";
    mountRivalsList = null;
    if (ok) {
      const {sourceRows, mountSourceBoard, address} = await import("/assets/rivals-source-board.mjs?v=23db390587");
      if (token !== epoch) return "";
      citationMix = channelBreakdown(data, address);
      if (!unavailable) {
        const rows = sourceRows({data,brand,answers:Array.from(current.readingAnswers?.values() || []).flat(),engineLabel:evidenceEngine});
        mountRivalsList = el => mountSourceBoard(el, rows);
      }
    }
    return (
      head(
        "Rivals & Sources · Win citations",
        "Rivals & Sources",
        "",
        guides.competitors[0],
        competitorButton("Manage rival domains"),
      ) +
      `<div class="reading-rivals ${citationMix ? "ov-2col" : ""}"><section><div class="kicker">5 standard engines</div>${title("Brand mention race")}${current?.rivals.length ? note("Rates use valid standard-engine answers from the latest snapshot.") : ""}${race()}</section>${citationMix ? `<section><div class="kicker">Where rivals beat you · citation mix</div>${citationMix}</section>` : ""}</div>
 <section class="kanban-wrap"><div class="kicker">Win citations</div>${title("Research leads")}${
   unavailable ||
   `${data.domains_missing && domainsSet() ? guideRivals() : ""}<div id="rivalsSourceBoard" class="rs-board"></div>`
 }</section>`
    );
  }

  const workspaces = ["inbox", "tools", "facts"];
  function funnel(pairs) {
    return (
      '<div class="funnel-line">' +
      pairs
        .map(
          ([n, t, tone]) =>
            `<div class="fl-item"><span class="fl-num mono${tone ? " fl-" + tone : ""}">${esc(n ?? "—")}</span><span class="fl-lbl">${esc(t)}</span></div>`,
        )
        .join('<span class="arrow muted">→</span>') +
      "</div>"
    );
  }
  function studioHeader() {
    const dated = published().filter((d) => num(timestamp(publishedDate(d))));
    const ready =
      !publicationReadFailed() && dated.length === published().length && current && num(byTime(current))
        ? dated.filter((d) => timestamp(publishedDate(d)) > byTime(current))
            .length
        : null;
    return (
      head(
        "Fix & Rewrite · English copy studio",
        "Ship English fixes,",
        "then re-test.",
        "Fixes built from real AI answers — see the evidence before you change a page.",
      ) +
      (draftList
        ? funnel([
            [waiting().length, "Needs review"],
            [publicationReadFailed() ? null : published().length, "Published"],
            [ready, "Ready to re-test"],
            [
              diff?.length
                ? (() => {
                    const gained = changes.filter(
                      (d) => d.flip === "Gained",
                    ).length;
                    return gained > 0 ? "+" + gained : gained;
                  })()
                : null,
              "Mentions gained · observed",
              diff?.length && changes.some((d) => d.flip === "Gained")
                ? "green"
                : "",
            ],
          ])
        : "") +
      `<nav class="wb-tabs" aria-label="Writing studio">${workspaces.map((k, i) => goBtn(k, ["Drafts & Fixes", "Site Health & llms.txt", "Brand Facts"][i], "wb-tab " + (view === k ? "on" : ""))).join("")}</nav>`
    );
  }
  function log() {
    const entries = published().map((d) =>
      `<div class="row"><div style="min-width:0">${draftName(d) ? `<strong>${esc(draftName(d))}</strong>` : note(draftContext(d))}${publicationLine(d)}</div><div class="actions">${button("Open fix", "draft", d.draft_id)}</div></div>`
    ).join("");
    return `<section class="ledger-sec" id="publishedLog">${title("Published fixes", goBtn("tools-p6", "View history →", "sec-link"))}${
      entries || (publicationReadFailed() ? "" : note("No published fixes recorded."))
    }${publicationReadFailed() ? retry("Published records unavailable.") : ""}${button("Activity & weekly feed", "activity")}</section>`;
  }
  let copyDoc;
  async function studio(token) {
    const intro = studioHeader();
    if (!plan.studio) {
      const pre = diag()
        ? title("Draft #1 · Three-line preview") +
          (preview
            ? `<pre id="preview">${esc(preview)}</pre>`
            : note("No preview was included in this diagnosis."))
        : "";
      return (
        intro +
        (view === "inbox" ? pre : "") +
        lock(
          view === "tools"
            ? "Site Health & llms.txt"
            : view === "facts"
              ? "Brand Facts"
              : "English copy & re-tests",
        )
      );
    }
    if (view === "tools") return intro + (await health(token));
    if (view === "facts") return intro + (await factList(token));
    const d = draftById(selected);
    const extras = `<div class="actions">${button("Review bad mentions", "cases")}${!earlier() ? button("Activity & weekly feed", "activity") : ""}</div>`;
    if (!draftList) return intro + retry("Draft list unavailable.") + extras;
    if (!d)
      return (
        intro +
        note("No drafts to review.") +
        observationSection() + extras + log()
      );
    const doc = await optional(api("/agent/inbox/" + enc(d.draft_id)));
    if (token !== epoch) return "";
    copyDoc =
      doc && brandMatches(doc) && (!doc.draft_id || doc.draft_id === d.draft_id)
        ? doc
        : null;
    const rail = draftList
      .map(
        (r) =>
          `<div class="q-rail-item ${d === r ? "on" : ""}" role="button" tabindex="0" aria-pressed="${d === r}" data-act="draft" data-val="${esc(r.draft_id)}"><div>${draftName(r) ? `<b>${esc(draftName(r))}</b>` : ""}<p>${esc(r.claim_excerpt || r.brand_name)}</p><small>${snapshotFix(r) ? "Snapshot fix · " : ""}${date(r.run_started_at || r.created_at, true)}</small><div>${caseBadge(r)}</div></div>${draftBadge(r)}</div>`,
      )
      .join("");
    let editor = retry("Draft body unavailable.");
    if (copyDoc) {
      const original = str(doc.content || doc.body),
        body = draftsEdited.get(d.draft_id) ?? original;
      const info = { ...d, ...doc },
        q = questions().find((q) => corresponds(info, q));
      const quote = q?.cells
        .slice(0, 5)
        .flatMap((c) => c.answers)
        .find(
          (a) =>
            a.status === "ok" &&
            a.engine !== "ai_mode" &&
            str(a.answer_text) &&
            (!info.engine || info.engine === a.engine) &&
            (!info.run_id || info.run_id === current.run.run_id) &&
            (!info.answer_id || a.answer_id === info.answer_id),
        );
      const target = snapshotFix(doc) ? doc.target_url : info.target_url || info.facts?.source_url,
        f = doc.facts,
        storedEvidence = caseEvidence(doc),
        record = publication(doc);
      const needsConfirmation = !hasDetailEvidence(doc) || requiresConfirmation(doc) || (snapshotFix(doc) && !storedEvidence);
      const heading = draftName(doc);
      const draftHeading = `<div class="sec-row">${heading ? `<h2>${esc(heading)}</h2>` : ""}<div class="actions">${caseBadge(doc)}${needsConfirmation && !record ? tag("Needs confirmation") : draftBadge({...d, ...doc})}</div></div>`;
      const targetLine = isLlms(doc) ? note("Applies to: your llms.txt") :
        `<p class="mono small">Target · ${link(target, target) || esc(target) || "Not provided"}</p>`;
      const recordControl = (record || mayRecordPublication(doc)) ? window.CitMarkFixRetest.work(doc, {
        record, canPublish:mayRecordPublication(doc), canConfirm:editable(), today:publicationToday(), max:publicationDateMax(),
        confirmed:!!publicationReceipt && publicationReceipt.brand===brand.id && publicationReceipt.draft===doc.draft_id &&
          publicationReceipt.at===record?.published_at && publicationReceipt.url===record?.published_url
      }) : "";
      editor = `${draftHeading}${recordControl}${snapshotFix(doc) ? `<p class="mono small">Snapshot fix · ${date(doc.run_started_at, true)}</p><p>${esc(doc.case_evidence?.question_text || doc.claim_excerpt)}</p>` : ""}
 ${storedEvidence ? `<div class="trigger-box"><b>${esc(evidenceEngine(storedEvidence.engine))} · ${date(doc.case_evidence.run_started_at, true)} · Recorded answer</b><div class="quote">${highlights(storedEvidence.answer_text)}</div>${doc.case_class === "absence" ? note(list(storedEvidence.competitors).filter(str).join(" · ")) : ""}</div>` : snapshotFix(doc) ? (hasDetailEvidence(doc) && !list(doc.case_evidence?.answers).some((a) => str(a?.answer_text)) ? note("The answers behind this draft aren't available, so there's nothing to check it against yet.") : "") : hasDetailEvidence(doc) && quote ? `<div class="trigger-box"><b>${engines[seat(quote.engine)][0]} · ${date(current.run.started_at)} · Recorded answer</b><div class="quote">${highlights(quote.answer_text)}</div></div>` : ""}
 ${targetLine}
 ${original ? `<label>${isLlms(doc) ? "English copy" : "English copy · editable"}<textarea class="editor-box" id="draftArea"${isLlms(doc) ? " readonly" : ""}>${esc(body)}</textarea></label>${isLlms(doc) ? "" : "<small>Edits stay in this tab. Export downloads the server draft. Copy to keep edits.</small>"}<div class="act-bar">${button("Copy English copy", "copyDraft", "", "btn-primary")}${editable() && d.status === "waiting" && !record ? button("Discard", "discard") : ""}${button("Export .md", "export")}</div>` : note("No English copy supplied.")}
 ${d.published === true && !record ? retry("Publication record unavailable.") : ""}
 ${f ? `<div class="spaced">${title("Draft references")}${note([f.brand, f.correct_fact].filter(Boolean).join(" · "))}${link(f.fact_link, f.fact_link)}</div>` : ""}${d.case_id ? button("Open linked case", "case", d.case_id) : ""}`;
    }
    return (
      intro +
      `<div class="studio-2col"><aside class="fix-queue"><button type="button" class="btn-outline fix-queue-toggle" data-act="toggleFixQueue" aria-expanded="false" aria-controls="fixQueueItems">Draft queue (${fmt(draftList.length)})</button><div id="fixQueueItems"><div class="q-rail">${rail}</div>${extras}</div></aside><section class="editor-desk" id="desk" tabindex="-1">${editor}</section></div>` +
      observationSection() + log()
    );
  }
  async function factList(token) {
    const data = await api(brandPath() + "/facts");
    if (token !== epoch) return "";
    assert(
      Array.isArray(data.facts) &&
        (!data.brand?.id || data.brand.id === brand.id),
    );
    facts = data.facts;
    const zeroConfirmed = !facts.some((f) => f.status === "confirmed");
    const dirty =
      data.has_unconfirmed || facts.some((f) => f.status !== "confirmed");
    return (
      title(
        "Official confirmed brand facts",
        editable()
          ? button("+ Add official fact", "editFact", "", "btn-primary")
          : "",
      ) +
      (dirty && editable()
        ? button("Confirm fact set", "confirmFacts", "", "btn-subtle")
        : data.baseline?.version
          ? note(
              "Baseline v" +
                data.baseline.version +
                " · confirmed " +
                date(data.baseline.confirmed_at, true),
            )
          : "") +
      (zeroConfirmed ? `<section class="fix-fact-example"><span class="mono">Example</span><dl><div><dt>Field</dt><dd>Warranty period</dd></div><div><dt>Value</dt><dd>Two years</dd></div><div><dt>Source</dt><dd>Warranty policy</dd></div></dl><p class="muted">A brand fact is a detail you confirm from a source. Fix drafts and llms.txt use your confirmed facts.</p></section>` : `<p class="page-sub">Every snapshot checks AI answers against these verified specs and creates a correction draft whenever an engine repeats outdated numbers.</p>`) +
      (facts
        .map(
          (f, i) =>
            `<div class="row"><div><strong>${esc(f.statement)}</strong> <span>${tag(f.status === "confirmed" ? "Confirmed" : "Unconfirmed", f.status === "confirmed" ? "green" : "amber")}</span><p>${link(f.source_link, f.source_link)} · ${date(f.updated_at, true)}</p></div><div class="actions">${editable() ? button("Edit", "editFact", i) + button("Remove", "removeFact", i) : ""}</div></div>`,
        )
        .join(""))
    );
  }
  function editFact(i) {
    const f = i === "" ? {} : facts[i];
    openCompact(
      "Brand Facts",
      f.statement ? "Edit fact" : "Add official fact",
      `<label>Statement<textarea rows="4" id="statement">${esc(f.statement)}</textarea></label>${field("factLink", "Source URL", f.source_link, "url")}<div class="actions">${button("Save fact", "saveFact", i, "btn-primary")}${button("Cancel", "close")}</div>`,
    );
  }
  function checks(run, targetLinks = false) {
    const result = list(run?.results || run?.findings);
    return (
      note(
        [
          run.url || run.page_url,
          date(run.created_at, true),
          ...["pass", "fail", "unknown"]
            .filter((k) => count(run.summary?.[k]))
            .map((k) => run.summary[k] + " " + k),
        ]
          .filter(Boolean)
          .join(" · "),
      ) +
      result
        .map((r) =>
          row(
            r.title,
            [
              r.group,
              r.detail,
              r.evidence_anchor?.quote,
              r.evidence_anchor?.locator,
            ]
              .filter(Boolean)
              .join(" · "),
            (targetLinks ? link(r.page_url || r.target_url || r.url || run.final_url || run.url || run.page_url, "Open target page", "sec-link") : "") + tag(
              ["pass", "fail", "unknown"].includes(r.status)
                ? r.status
                : "unknown",
              r.status === "pass" ? "green" : "amber",
            ),
          ),
        )
        .join("")
    );
  }
  let llmTimer,
    llmPoll = 0;
  function llms(doc, token) {
    if (!doc || !["none", "ready", "generating", "failed"].includes(doc.status)) return retry("We couldn't load your latest llms.txt file. Retry.");
    if (doc.status === "generating") {
      if (llmPoll++ < 30)
        llmTimer = setTimeout(async () => {
          if (epoch !== token || stopped) return;
          const d = await optional(
            api("/tools/llms-txt?brand_id=" + enc(brand.id)),
          );
          if (epoch === token && $("llm")) $("llm").innerHTML = llms(d, token);
        }, 2000);
      else return retry("Still generating. Check again later.");
      return note("Generating…");
    }
    return (
      (doc.status === "ready"
        ? note(
            "Generated " +
              date(doc.generated_at, true) +
              (count(doc.entry_count)
                ? " · " + doc.entry_count + " entries"
                : ""),
          ) +
          (doc.content_preview
            ? `<pre class="mono" id="llmPreview">${esc(doc.content_preview)}</pre>${button("Copy preview", "copyLlm")} `
            : "") +
          link(doc.download_url, "Download llms.txt", "btn-outline")
        : note(
            doc.status === "failed"
              ? "Generation failed."
              : "No file available.",
          )) +
      (editable()
        ? `<div class="actions">${button(doc.status === "ready" ? "Regenerate" : "Generate llms.txt", "generate", "", "btn-primary")}</div>`
        : "")
    );
  }
  function pagesBlock(cit) {
    const form =
      field("pgSitemap", "Sitemap URL", "", "url") +
      `<label>Page URLs, one per line<textarea id="pgUrls" rows="4"></textarea></label>` +
      button("Import pages", "pagesImport", "", "btn-primary");
    if (!cit || !Array.isArray(cit.pages)) return "";
    const t = cit.total_pages, c = cit.cited_pages;
    if (!t) return `<section class="ledger-sec">${title("Pages never cited")}${note("Add your sitemap to see which pages AI answers never cite.")}${form}</section>`;
    const rows = cit.pages.filter((pg) => pg && pg.citations === 0).map((pg) => row(pg.url)).join("");
    const never = cit.pages.filter((pg) => pg && pg.citations === 0).length;
    return `<section class="ledger-sec">${title("Pages never cited")}<p>${fmt(c)} of ${fmt(t)} pages on your list have been cited at least once.</p><p class="muted">Based on every answer we've measured for ${esc(brand.name)} so far.</p>${rows}${never ? "" : note("Every page on your list has been cited at least once.")}${typeof cit.unmatched_token_citations === "number" ? row("Unmatched citations", fmt(cit.unmatched_token_citations)) : ""}<details><summary>Replace the page list</summary>${form}</details></section>`;
  }
  async function health(token) {
    const citPromise = optional(api(brandPath() + "/site-health/citations"));
    const q = "?brand_id=" + enc(brand.id);
    const [a, history, l] = await Promise.all(
      [
        "/tools/ai-readiness/latest",
        "/tools/ai-readiness/runs",
        "/tools/llms-txt",
      ].map((path) => optional(api(path + q))),
    );
    const cit = await citPromise;
    if (token !== epoch) return "";
    const valid = a && (!a.brand_id || a.brand_id === brand.id);
    const never = valid && Object.hasOwn(a, "run") && a.run === null;
    const audit = valid && !never ? (a.run || a) : null;
    const ran = !!audit?.run_id;
    const when = ran && num(timestamp(audit.created_at)) ? date(audit.created_at, true) : "";
    const result = ran ? list(audit.results || audit.findings) : [];
    const statusText = never ? note("You haven't run a site check yet.")
      : !ran || (!result.length && !when) ? retry("We couldn't load your latest check. Retry.")
      : result.length ? checks(audit, true) : note("Checked on " + when + ". No findings to show.");
    return `<div class="ov-2col"><div>${title("AI readiness audit")}${statusText}${editable() && (never || ran) ? field("rdUrl", "Page URL", "https://" + brand.domain + "/", "url") + button("Run checkup", "audit", "", "btn-primary") : ""}

 <details><summary>Readiness history</summary>${history ? list(history.runs).map((r) => checks(r, false)).join("") || note("No previous checks.") : retry("History unavailable.")}</details>${button("Page checkup & brief", "checkup")}</div>
 <div>${title("llms.txt generator")}<div id="llm">${llms(l, token)}</div></div></div>` + pagesBlock(cit);
  }
  let checkData;
  async function checkup(latest) {
    const token = epoch,
      d = await optional(api("/toolkit/page-checkup/history?limit=50"));
    if (token !== epoch) return;
    const runs = list(d?.runs);
    checkData = latest || runs[0];
    open(
      "Site Health",
      "Page checkup",
      (editable()
        ? field(
            "checkUrl",
            "Page URL",
            checkData?.page_url || "https://" + brand.domain + "/",
            "url",
          ) + button("Check page", "checkRun", "", "btn-primary")
        : "") +
        (checkData
          ? checks(checkData) +
            list(checkData.fixes)
              .map((f) =>
                row(
                  f.instruction,
                  [f.before, f.after].filter(Boolean).join(" → "),
                ),
              )
              .join("") +
            (checkData.brief
              ? `<pre>${esc(checkData.brief)}</pre>${button("Copy dev brief", "copyBrief")}`
              : "")
          : d
            ? note("No page checks yet.")
            : retry("History unavailable.")) +
        title("Past checks") +
        runs
          .map((r) =>
            row(
              r.page_url,
              date(r.created_at, true) + " · " + (r.checkset_version || ""),
            ),
          )
          .join(""),
    );
  }
  async function activity() {
    const token = epoch,
      end = new Date(),
      start = new Date(end);
    start.setDate(end.getDate() - ((end.getDay() + 6) % 7));
    start.setHours(0, 0, 0, 0);
    const q = "?brand_domain=" + enc(brand.domain);
    const [a, b, s] = await Promise.all(
      [
        "/impact/actions" + q,
        "/impact/weekly-feed" +
          q +
          "&window_start=" +
          enc(start.toISOString()) +
          "&window_end=" +
          enc(end.toISOString()),
        "/impact/score-series" + q,
      ].map((path) => optional(api(path))),
    );
    const events = (doc) =>
      doc
        ? list(doc.actions)
            .map((r) =>
              row(
                r.title,
                [
                  r.status,
                  date(r.done_at || r.occurred_at, true),
                  r.retest_status?.label,
                ]
                  .filter(Boolean)
                  .join(" · "),
              ),
            )
            .join("") || note("No activity recorded.")
        : note("Activity unavailable.");
    if (token === epoch)
      open(
        "History",
        "Activity & weekly feed",
        title("This week") +
          events(b) +
          title("Recorded actions") +
          events(a) +
          title("Snapshot evidence") +
          (s
            ? list(s.points)
                .map((p) =>
                  row(
                    date(p.started_at, true),
                    p.evidence_sufficient === false
                      ? "Insufficient evidence"
                      : pct(details.get(p.run_id)?.value),
                  ),
                )
                .join("") || note("No results.")
            : retry("Series unavailable.")),
      );
  }
  const templates = {
    "TPL-T5-A": [
      "brand",
      "claim_text",
      "correct_fact",
      "date",
      "engine",
      "fact_link",
      "question",
      "sender",
    ],
    "TPL-T5-B": [
      "brand",
      "correct_fact",
      "documentation_link",
      "fact_link",
      "quoted_statement",
      "sender",
      "source_url",
    ],
    "TPL-T5-C": ["brand", "correct_fact", "fact_link"],
    "TPL-T5-D": ["action_taken", "brand", "specific_point"],
  };
  const casePath = "/toolkit/bad-mention/cases";
  let caseData, presentation;
  async function showCases() {
    const token = epoch,
      d = await api(casePath);
    if (token !== epoch) return;
    presentation = d.presentation || {};
    cases = list(d.cases);
    open(
      "Fix & Rewrite",
      "Review bad mentions",
      d.armed
        ? note(d.text || presentation.armed_text)
        : (cases
            .map((c) =>
              row(
                c.claim_text,
                [c.classification, c.retest?.label, c.origin]
                  .filter(Boolean)
                  .join(" · "),
                button("Open", "case", c.id),
              ),
            )
            .join("") || note("No cases.")) +
            (editable()
              ? title("Report a mention") +
                note(presentation.manual_header_note) +
                field("claim", "Claim") +
                field("claimUrl", "Source URL (optional)") +
                button("Open case", "newCase", "", "btn-primary")
              : ""),
    );
  }
  async function showCase(id) {
    assert(safeId(id));
    const token = epoch,
      c = await api(casePath + "/" + enc(id));
    if (token !== epoch) return;
    assert(brandMatches(c) && String(c.id) === String(id));
    caseData = c;
    const p = c.presentation || presentation || {};
    open(
      "Review a mention",
      c.claim_text,
      note(
        [c.classification, c.status, c.retest?.label]
          .filter(Boolean)
          .join(" · "),
      ) +
        goBtn("facts", "Review Brand Facts") +
        (c.baseline_missing
          ? note(p.baseline_missing_body || "Confirm your facts first.")
          : "") +
        list(c.classification_basis)
          .map((r) =>
            typeof r === "string"
              ? note(r)
              : row(
                  r.said || r.claim || r.claim_text || r.what_was_said,
                  r.fact || r.confirmed || r.fact_text || r.your_fact,
                ),
          )
          .join("") +
        (c.classification === "pending" && editable() && !c.baseline_missing
          ? note(c.proposed_classification || p.change_prompt) +
            `<div class="actions">${Object.entries(p.class_labels || {})
              .map(([k, l]) => button(l, "classify", k))
              .join("")}</div>`
          : "") +
        (c.classification === "neutral_accurate" ? note(p.accurate_body) : "") +
        list(c.checklist)
          .map((s) =>
            row(
              s.action,
              s.exit,
              editable() && Object.hasOwn(templates, s.template_ref)
                ? button("Create draft", "template", s.template_ref)
                : "",
            ),
          )
          .join("") +
        (c.draft_ref ? button("Review draft", "draft", c.draft_ref) : ""),
    );
  }
  async function templateForm(key) {
    assert(Object.hasOwn(templates, key));
    const c = caseData,
      token = epoch;
    const [d, set] = await Promise.all([
      safeId(c.draft_ref)
        ? optional(api("/agent/inbox/" + enc(c.draft_ref)))
        : null,
      optional(api(brandPath() + "/facts")),
    ]);
    if (token !== epoch) return;
    const f = brandMatches(d) ? d.facts : null,
      bs = c.classification_basis?.[0];
    const correct =
      c.facts?.correct_fact ||
      f?.correct_fact ||
      bs?.fact ||
      bs?.confirmed ||
      bs?.fact_text ||
      bs?.your_fact ||
      "";
    const vals = {
      brand: brand.name,
      claim_text: c.claim_text,
      quoted_statement: c.claim_text,
      source_url: c.claim_source?.url,
      correct_fact: correct,
      fact_link:
        c.facts?.fact_link ||
        f?.fact_link ||
        list(set?.facts).find(
          (x) => x.status === "confirmed" && x.statement === correct,
        )?.source_link,
    };
    openCompact(
      "Bad mention",
      "Draft details",
      templates[key]
        .map((k) => field("slot-" + k, k.replaceAll("_", " "), vals[k]))
        .join("") + button("Generate draft", "caseDraft", key, "btn-primary"),
    );
  }

  let pair, historyDiff, archivePoint;
  function archiveRows() {
    const qs = archivePoint?.questions ?? questions();
    const items = qs
      .map((q, i) => ({ q, i }))
      .filter(({ q }) => q.text.toLowerCase().includes(archive.toLowerCase()));
    return (
      `<p class="mono" id="archiveCount">${items.length} of ${qs.length} questions</p>` +
      (items
        .map(
          ({ q, i }) =>
            `<div class="ledger-row"><span class="mono">${date(archivePoint.run.started_at)}</span><strong>${esc(q.text)}</strong><span class="mono">${q.score}</span>${tag(q.n < 5 ? "Incomplete" : q.strong ? "Strong" : q.gap ? "Gap" : "Mixed", q.strong ? "green" : "muted")}${button("Inspect →", "archiveInspect", i)}</div>`,
        )
        .join("") || note("No questions found."))
    );
  }
  function archiveBlock() {
    return `<section class="ledger-sec"><div class="kicker">Evidence archive · 5 standard engines</div>${title("Tracked questions", `<input type="search" id="archiveSearch" aria-label="Filter questions" placeholder="Filter questions…" value="${esc(archive)}">`)}<div id="archiveRows">${archiveRows()}</div></section>`;
  }
  async function fetchEvidence(row, [a, b]) {
    const args = new URLSearchParams({
      before_run: a.run.run_id,
      after_run: b.run.run_id,
      slot: row.slot,
      engine: row.engine,
    });
    const ev = await api(historyPath + "/evidence?" + args);
    assert(
      brandMatches(ev) &&
        (!ev.engine || ev.engine === row.engine) &&
        (!has(ev.slot) || String(ev.slot) === String(row.slot)),
    );
    return ev;
  }
  function panes(r, ev, windowPair) {
    if (!ev) return note("Evidence unavailable. Please retry.");
    return `<div class="diff-2col">${["before", "after"]
      .map((k, i) => {
        const side = ev[k],
          text = r.engine === "ai_mode" ? "" : str(side?.answer_text);
        const mention =
          typeof side?.brand_mentioned === "boolean"
            ? side.brand_mentioned
              ? "Mentioned"
              : "Not mentioned"
            : "Unscored";
        const paneClass =
          i === 1 && side?.brand_mentioned === true
            ? " diff-pane is-gained"
            : i === 1 && side?.brand_mentioned === false && r.flip === "Dropped"
              ? " diff-pane is-dropped"
              : " diff-pane";
        return `<div class="${paneClass.trim()}"><div class="diff-lbl"><span>${i ? "After" : "Before"} · ${date(windowPair[i].run.started_at)} · ${engines[seat(r.engine)][0]}</span><span class="${i === 1 && side?.brand_mentioned === true ? "delta-up" : i === 1 && side?.brand_mentioned === false && r.flip === "Dropped" ? "delta-down" : ""}">${mention}</span></div><p class="ans-quote">${text ? highlights(text) : "Verbatim text unavailable."}</p>${note(list(side?.citation_hostnames).map(domain).filter(Boolean).join(" · "))}</div>`;
      })
      .join("")}</div>`;
  }
  function inflightStrip() { return ""; }
  // Case-scoped retest: the server owns all states, costs, verdicts and notes.
  // This is independent of the general History snapshot comparator.
  let activePublicationComparison = null, publicationReceipt = null;
  const publicationHistoryNode = d => window.CitMarkFixRetest.history(d);
  const validRetestQuote = q => window.CitMarkFixRetest.quoteOK(q) && safeId(q.publish_id);
  const samePublicationRecord = (a,b) => !!publication(a) && !!publication(b) && timestamp(a.publish.published_at) === timestamp(b.publish.published_at) && a.publish.published_url === b.publish.published_url;
  function showPublicationComparison(doc,source){
    assert(doc?.draft_id===source.dataset.val && doc?.brand_id===brand.id && publication(doc) && doc.comparison);
    activePublicationComparison={doc,brand:brand.id,origin:view,open:null,scroll:main.scrollTop};
    show(window.CitMarkFixRetest.compare(doc,view==="tools-p6"?"history":view==="snapshot-report"?"report":"case",null));
    main.scrollTop=0;
    $("view").querySelector('button')?.focus({preventScroll:true});
  }
  async function historyView(token) {
    const intro = head(
      "History · Evidence archive",
      "Snapshot history",
      "",
      "Each mention rate uses valid standard-engine answers from that snapshot. Open a snapshot to review its tracked questions and evidence.",
      shareReportButton(current, "btn-outline") +
      (plan.track && current ? button("Export brief", "brief") : "") +
        runButton(),
    );
    archivePoint = current;
    const pinned = parseRoute().object;
    if (pinned && plan.track) {
      const run = runs.find((r) => r.run_id === pinned);
      if (!run && inflight.some((r) => r.run_id === pinned))
        return intro + inflightStrip() + note("This snapshot is still running.");
      if (!run)
        return (
          intro +
          note("This archive is unavailable for this brand.") +
          goBtn("tools-p6", "Latest archive")
        );
      archivePoint = await fetchDetail(run);
      if (stopped || token !== epoch) return "";
    }
    if (!plan.track)
      return (
        intro +
        lock("History diffs") +
        comparePrompt() +
        (current ? archiveBlock() : "")
      );
    if (!current)
      return (
        intro +
        inflightStrip() +
        (rvWaitingState() ? note("Your first completed snapshot will be listed here.") : dataError ? retry(dataError) : note("No completed snapshots yet.")) +
        (plan.studio ? `<section class="tl-wrap spaced reading-history">${published().map(publicationHistoryNode).join("") || (!publicationReadFailed()?note("No publication recorded."):"")}${publicationReadFailed() ? retry("Published records unavailable.") : ""}</section>` : "")
      );
    let a = earlier(),
      b = current;
    const p = new URLSearchParams(location.search),
      from = p.get("from_run"),
      to = p.get("to_run");
    let issue = "";
    if (from || to) {
      const requested = [from, to].map((id) =>
        runs.find((r) => r.run_id === id),
      );
      if (requested.every(Boolean)) {
        const [first, last] = await Promise.all(requested.map(fetchDetail));
        if (
          validPair(first, last) &&
          byTime(current) - byTime(first) <= 90 * 86400000
        ) {
          a = first;
          b = last;
        } else issue = "These snapshots are not comparable.";
      } else issue = "The requested pair is unavailable.";
    }
    if (token !== epoch) return "";
    pair = a && !issue ? [a, b] : null;
    historyDiff = null;
    evidence = null;
    if (pair) {
      historyDiff =
        a === earlier() && b === current
          ? diff
          : await optional(loadComparison(a, b));
      if (token !== epoch) return "";
      if (historyDiff?.length)
        evidence = await optional(fetchEvidence(historyDiff[0], pair));
    }
    if (token !== epoch) return "";
    const options = (sel) =>
      runs
        .map(
          (r) =>
            `<option value="${esc(r.run_id)}" ${sel?.run.run_id === r.run_id ? "selected" : ""}>${esc(stamp(r.started_at))}</option>`,
        )
        .join("");
    const selectors =
      runs.length > 1
        ? `<div class="compare-inline"><label>Earlier snapshot<select id="before">${options(a)}</select></label><span class="muted" aria-hidden="true">→</span><label>Later snapshot<select id="after">${options(b)}</select></label>${button("Compare snapshots", "pair")}</div>`
        : "";
    const rows = historyDiff || [],
      g = rows.filter((r) => r.flip === "Gained").length,
      l = rows.filter((r) => r.flip === "Dropped").length;
    const kpis = pair
      ? funnel([
          [pct(a.value) + " → " + pct(b.value), "Mention rate"],
          [
            delta(b.value, a.value),
            "Change",
            b.value > a.value ? "green" : b.value < a.value ? "red" : "",
          ],
          [rows.length ? (g > 0 ? "+" + g : g) : null, "Gained", g > 0 ? "green" : ""],
          [rows.length ? (l > 0 ? "-" + l : l) : null, "Dropped", l > 0 ? "red" : ""],
        ])
      : "";
    const events = [
      ...runs.map((r) => ({ time: r.started_at, r })),
      ...published().map((d) => ({ time: publishedDate(d), d })),
    ].sort((a, b) => (timestamp(b.time) || 0) - (timestamp(a.time) || 0));
    const firstRunId = limitWeeks === 0 && runs.length < 50 ? runs.at(-1)?.run_id : null;
    const log = events
      .map(({ r, d, time }) => {
        const m = r ? details.get(r.run_id) : null;
        const detail =
          pair && r?.run_id === b.run.run_id
            ? rows.length
              ? `<strong>${esc(rows[0].text)}</strong>${panes(rows[0], evidence, pair)}<details><summary>All comparisons (${rows.length})</summary>${rows.map((x, i) => row(x.text, [engines[seat(x.engine)][0], x.flip, x.answer_changed ? "Wording changed" : "", list(x.citations_gained).length + " citations gained", list(x.citations_lost).length + " lost"].filter(Boolean).join(" · "), button("Evidence", "evidence", i))).join("")}</details>`
              : historyDiff
                ? note("No comparable answers returned.")
                : retry("Diff unavailable.")
            : "";
        const rv = r ? rvRead(r) : null;
        const rowFact = rv && rv.total != null && rv.back != null ? `<span>${fmt(rv.back)} of ${fmt(rv.total)} answers returned</span>` : "";
        const rowDone = r && r.finished_at ? `<span>Completed ${date(r.finished_at, true)}</span>` : "";
        if (!r) return publicationHistoryNode(d);
        const isBaseline = r.run_id === firstRunId;
        return `<article class="tl-node reading-history-record"><i class="tl-pin snap"></i>
          <div class="reading-history-line"><div><div class="tl-date">${stamp(time)}${isBaseline ? tag("Baseline") : ""}</div><strong>${m && num(m.value) ? `${pct(m.value)} mention rate` : "Snapshot"}</strong>${m && num(m.value) ? `` : ""}<div class="reading-history-facts">${m && num(m.value) ? `<span>${fmt(m.h)} of ${fmt(m.n)} valid standard-engine answers</span>` : ""}${rowFact}${rowDone}</div></div>
          ${plan.track ? `<a class="btn-subtle" href="${esc(srReportHref(r.run_id,"history"))}">View snapshot</a>` : button("View snapshot", "archive", r.run_id, "btn-subtle")}</div>
          ${detail ? `<details class="reading-fold"><summary>View comparison evidence</summary><div class="reading-fold-body">${detail}</div></details>` : ""}</article>`;
      })
      .join("");
    return (
      intro +
      inflightStrip() +
      (issue ? note(issue) : "") +
      (count(limitWeeks) && limitWeeks
        ? note(limitWeeks + " earlier weeks outside your plan.")
        : "") +
      (plan.studio && publicationReadFailed() ? retry("Published records unavailable.") : plan.studio && !published().length ? note("No publication recorded.") : "") +
      `<section class="tl-wrap spaced reading-history">${log}</section>${selectors ? `<details class="reading-fold" ${from && to && !issue ? "open" : ""}><summary>Compare snapshots</summary><div class="reading-fold-body">${selectors}${kpis}</div></details>` : ""}<details class="reading-fold" id="historyArchive" ${pinned ? "open" : ""}><summary>Browse tracked questions</summary><div class="reading-fold-body" id="archive">${archiveBlock()}</div></details>`
    );
  }
  const settings = [
    ["brand-edit", "Brand & Rivals", "brands-new"],
    ["engines", "AI Engines"],
    ["plan", "Plan & Runs", "pricing-cards"],
    ["billing", "Invoices"],
    ["team", "Team"],
    ["developer", "API & MCP", "connections"],
    ["notifications", "Notifications"],
    [
      "security",
      "Security",
      "security-password",
      "security-delete",
      "security-export",
    ],
    ["help", "Help"],
  ];
  const chapter = () =>
    settings.find(([k, _, ...rest]) => view === k || rest.includes(view));
  const support = (label, subject, cls = "btn-outline") =>
    `<a class="${cls}" href="mailto:support@citmark.com?subject=${enc(subject)}">${esc(label)}</a>`;
  const confirm = (heading, text, label, action, val = "") =>
    openCompact(
      "Confirm",
      heading,
      note(text) +
        `<div class="actions">${button(label, action, val, "btn-primary")}${button("Cancel", "close")}</div>`,
    );
  function stored(key) {
    try { return localStorage.getItem(key) } catch { return null }
  }
  const logoKey = b => "citmark:logo:" + b.id;
  function avatar(b,size) {
    if (!b) return "";
    const logo = stored(logoKey(b));
    const domain = String(b.domain || "").replace(/^https?:\/\//,"").split("/")[0];
    const valid = /^[\w.-]+\.[a-z]+$/i.test(domain);
    const icon = valid ? "https://www.google.com/s2/favicons?domain="+enc(domain)+"&sz=128" : "";
    const custom = logo?.startsWith("data:image/png;base64,") ? logo : "";
    // Display-only images need no CORS permission. Fall back to the initial
    // without probing an arbitrary brand website for /favicon.ico.
    const src = custom || icon;
    return `<span class="v-avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size*0.52)}px">${esc(Array.from(b.name)[0])}${src ? `<img alt="" referrerpolicy="no-referrer" src="${esc(src)}" data-fallback="${esc(custom ? icon : "")}">` : ""}</span>`;
  }
  function avatarAdvance(t) {
    const fallback = t.dataset.fallback;
    if (fallback) {
      delete t.dataset.fallback;
      t.src = fallback;
    } else t.remove();
  }
  document.addEventListener("error",({target:t})=>{
    if(!t.closest?.(".v-avatar")) return;
    avatarAdvance(t);
  },true);
  document.addEventListener("load",({target:t})=>{
    if(!t.closest?.(".v-avatar")) return;
    if(t.src.startsWith("https://www.google.com/s2/favicons") && Math.max(t.naturalWidth, t.naturalHeight) <= 16) avatarAdvance(t);
  },true);
  async function saveLogo(file) {
    const b=brand, status=$("logoStatus");
    if(!status || !b || !editable()) return;
    try {
      if(file) {
        if(file.size>2*1024*1024) return status.textContent="Choose an image no larger than 2 MB.";
        if(!["image/png","image/svg+xml","image/jpeg"].includes(file.type)) return status.textContent="Choose a PNG, SVG or JPG.";
        const img=new Image(), canvas=document.createElement("canvas");
        img.src=URL.createObjectURL(file);
        try {
          await img.decode();
          if(!status.isConnected) return;
          canvas.width=canvas.height=128;
          const scale=128/Math.max(img.width,img.height), w=scale*img.width,h=scale*img.height;
          canvas.getContext("2d").drawImage(img,(128-w)/2,(128-h)/2,w,h);
          localStorage.setItem(logoKey(b),canvas.toDataURL("image/png"));
        } finally { URL.revokeObjectURL(img.src) }
      } else localStorage.removeItem(logoKey(b));
      $("logoPreview").innerHTML=avatar(b,48);
      chrome();
      const removeButton = document.querySelector('[data-act="removeLogo"]');
      if (removeButton) removeButton.hidden = !file;
      status.textContent = file ? logoSavedMessage : "";
      if (!file) say("Logo removed.");
    } catch { status.textContent="Could not save this image. Check the file and browser storage." }
  }
  document.addEventListener("change",({target:t})=>{
    if(t.dataset.member){
      const value=t.value;
      t.value=Array.from(t.options).find(o=>o.defaultSelected)?.value||"";
      return confirm("Change role?",t.getAttribute("aria-label")+" → "+value,"Change role","changeRole",t.dataset.member+":"+value);
    }
    if(t.id==="logoFile" && t.files.length) { saveLogo(t.files[0]); t.value="" }
  });
  const logoSavedMessage = "Saved in this browser.";
  function logoEditor(can){
    const custom = stored(logoKey(brand))?.startsWith("data:image/png;base64,");
    return `<div class="settings-logo"><span id="logoPreview">${avatar(brand,48)}</span><div class="settings-logo-details"><div class="settings-logo-actions">${can?'<label class="br-btn br-upload">Upload / replace<input id="logoFile" type="file" accept="image/png,image/jpeg,image/svg+xml"></label>'+button("Remove", "removeLogo", "", "br-btn", custom ? "" : "hidden"):""}</div>${note("PNG, SVG, or JPG. Up to 2 MB.")}</div></div><p id="logoStatus" role="status">${custom ? logoSavedMessage : ""}</p>`;
  }
  const pop=document.createElement("div");
  pop.popover="auto";
  pop.className="v-pop";
  document.body.append(pop);
  const motionRM = window.matchMedia("(prefers-reduced-motion: reduce)");
  let popCloseGen = 0;
  function closePop() {
    if (!pop.matches(":popover-open")) return;
    if (motionRM.matches) { pop.hidePopover(); return; }
    const gen = ++popCloseGen;
    pop.classList.add("pop-closing");
    setTimeout(() => { if (gen === popCloseGen) { pop.classList.remove("pop-closing"); pop.hidePopover(); } }, 150);
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && pop.matches(":popover-open") && !motionRM.matches) {
      e.preventDefault();
      e.stopPropagation();
      closePop();
    }
  }, true);
  function popup(anchor,html,width){
    if(pop.matches(":popover-open")) {
      if(pop.dataset.anchor===anchor.id) { closePop(); return; }
      popCloseGen++;
      pop.classList.remove("pop-closing");
      pop.hidePopover();
    }
    const rect=anchor.getBoundingClientRect();
    pop.dataset.anchor=anchor.id;
    pop.style.cssText="width:"+width+"px;top:"+(rect.bottom+8)+"px;left:"+Math.max(8,Math.min(rect.left,innerWidth-width-8))+"px";
    pop.innerHTML=html;
    popCloseGen++;
    pop.classList.remove("pop-closing");
    pop.showPopover();
    if(!motionRM.matches) {
      const panelLeft=parseFloat(pop.style.left)||rect.left;
      pop.style.transformOrigin=Math.round(rect.left+rect.width/2-panelLeft)+"px -8px";
      pop.classList.remove("pop-closing");
      pop.classList.add("pop-opening");
      pop.addEventListener("animationend", () => pop.classList.remove("pop-opening"), { once: true });
    }
  }
  async function switchBrand(id) {
    const next=brands.find(b=>b.id===id);
    assert(plan.team && next);
    if (pendingRun || pendingRequests || $("view").dataset.ready!=="true") return;
    epoch++;
    clearTimeout(llmTimer);
    clearTimeout(guideTimer);
    details.clear();
    draftsEdited.clear();
    standardCounts.clear();
    withheld.clear();
    verified=runReady=false;
    past=[]; runs=[]; breaks=[]; fusWindowPast=[];
    timelineError=dataError=comparisonError=preview=archive="";
    filter="all";
    selected=cases=facts=tools=colData=current=report=order=voucher=draftList=
      inboxCount=diff=changes=limitWeeks=extra=evidence=setup=copyDoc=checkData=caseData=
      presentation=pair=historyDiff=archivePoint=undefined;
    observationItems = [];
    brand=next;
    if (view === "snapshot-report") view = "overview";
    history.replaceState({}, "", urlFor(view));
    $("guide").replaceChildren();
    $("view").dataset.ready="false";
    $("view").textContent="Loading brand…";
    document.body.inert=true;
    try {
      chrome();
      emit("dashboard:brand");
      await Promise.all([readSnapshots().catch(e=>{dataError=e.message}),readDrafts()]);
      if(!stopped) await render();
    } finally { document.body.inert=false; }
  }
  function account() {
    const add=plan.team ? button("+ Add brand","newBrand","","",canCreate()&&editable()?"":"disabled") : offerButton("team");
    popup($("brandBtn"),`<small class="brand-pop-heading">Brands · Switch in place${plan.team ? `<span>${brands.length}/5 used</span>` : ""}</small>`+brands.map(b=>`<button data-act="brand" data-val="${esc(b.id)}" ${!plan.team||pendingRun||inflight.length||b.id===brand?.id?"disabled":""}>${avatar(b,24)}<span class="brand-pop-name"><strong>${esc(b.name)}</strong><span>${esc(b.domain || "")}</span></span>${b.id===brand?.id?'<i class="brand-pop-current" aria-label="Current brand"></i>':""}</button>`).join("")+(plan.team?"":'<span class="brand-pop-note">Your plan covers 1 brand. Switching between brands is available on Team.</span>')+add+
      '<small>Workspace</small>'+`<button type="button" class="billing-nav-link" data-go="plan">${billingNavContent()}</button>`+goBtn("brand-edit","Workspace Settings","")+
      '<small>Account</small><span>'+esc(identity.email||"")+'</span>'+button("Sign out","logout","",""),268);
  }
  let invites=[];
  function events(){
    const items=[], r=runs[0];
    function add(id,label,route,when){
      const key=["cm:read",identity.user_id,brand?.id,id].join(":");
      const age=timestamp(when),minutes=age?Math.max(0,Math.floor((Date.now()-age)/60000)):0;
      items.push({key,label,route,read:stored(key),time:age?(minutes<60?minutes+"m ago":minutes<1440?Math.floor(minutes/60)+"h ago":date(when)):""});
    }
    if(r) add("run_"+r.run_id,r.status==="partial"?"Partial results available":"Snapshot complete","tools-p6",r.finished_at);
    for(const d of waiting()) add("draft_"+d.draft_id,(d.wrong_fact?"Wrong fact · ":"Review draft · ")+draftContext(d),d.wrong_fact?"questions":"inbox",d.created_at);
    if(current?.questions?.some(q=>q.wrong)) add("wrong_"+current.run.run_id,"Wrong fact in AI answers","questions",current.run.finished_at);
    if(plan.runs && num(balance()) && balance()<plan.runs*.15) add("low_"+(credits.reset_at||r?.run_id||brand?.id),fmt(balance())+" runs left · below 15%","plan");
    if(credits?.last_reset_at) add("reset_"+credits.last_reset_at,"Monthly runs reset","plan",credits.last_reset_at);
    for(const m of invites) add("invite_"+(m.id||m.email),"Invitation pending · "+m.email,"team",m.created_at);
    if(report && order) add("order_"+order.order_id,"Your $29 diagnosis is ready","overview",order.delivered_at);
    return items;
  }
  function refreshBell(){ $("bell").classList.toggle("unread",events().some(e=>!e.read)) }
  function alerts(){
    const rows=events().filter(e=>!e.read);
    popup($("bell"),'<small>Notifications</small>'+(rows.length?button("Mark all read","markAll","","")+rows.map(e=>`<button class="event" data-act="readEvent" data-val="${esc(e.key)}">${esc(e.label)} <time>${esc(e.time)}</time></button>`).join(""):note("You're all caught up. New snapshots, wrong-fact alerts, and billing updates appear here."))+goBtn("notifications","Alert settings →",""),340);
  }
  pop.addEventListener("click",e=>{if(e.target.closest("button,a"))closePop()});
  const menu = [
    ["overview", "Overview"],
    ["questions", "AI Answers"],
    ["competitors", "Rivals & Sources"],
    ["inbox", "Drafts & Fixes"],
    ["tools", "Site Health & llms.txt"],
    ["facts", "Brand Facts"],
    ["tools-p6", "History"],
    ...settings,
  ];
  function findPage() {
    openCompact(
      "Navigate",
      "Find a page",
      field("pageQuery", "Search pages") +
        `<div id="results" class="actions">${menu.map(([k, l]) => goBtn(k, l)).join("")}</div>`,
    );
    $("pageQuery").oninput = () =>
      all("#results button").forEach(
        (b) =>
          (b.hidden = !b.textContent
            .toLowerCase()
            .includes(textValue("pageQuery").toLowerCase())),
      );
    $("pageQuery").focus();
  }
  const validRival=v=>/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/i.test(v);
  const rivalNames=()=>[...new Set([...list(brand.competitors),...Object.keys(brand.competitor_domains||{})])];
  function editBrand() {
    if (brandError) return retry("Could not load brands.");
    if (view === "brands-new" || !brand) {
      const pending = brand ? "" : (reportEntries.length ? reportStrip() : "") + (brandlessDiagnoses().length ? diagnosisBox() : "");
      if (!canCreate() || !editable())
        return (
          pending +
          note("Brand creation unavailable for this account.") +
          goBtn("plan", "Review plans")
        );
      return (
        pending +
        title("Add a brand") +
        note(
          "Add your website, review questions and connections, then run a snapshot.",
        ) +
        field("bnDomain", "Website") +
        field("bnName", "Brand name") +
        `<div class="actions">${button("Add brand", "createBrand", "", "btn-primary")}${goBtn("overview", "Cancel")}</div>`
      );
    }
    const can = editable() && (plan !== permissions.none || !!order);
    const readOnly = can ? "" : "readonly";
    return `${brandIncompleteBanner()}<section class="br-section">
      ${brandSectionHead("Brand Profile", "Used in buyer questions")}
      ${logoEditor(can)}
      <div class="br-fields">
        ${field("brandNameInput", "Brand name", brand.name, "text", readOnly)}
        ${field("brandDomainInput", "Official domain", brand.domain, "text", readOnly + ' inputmode="url"')}
        ${can ? button("Save Changes", "saveBrand", "", "br-btn br-save", "disabled") : ""}
      </div>
    </section>
    ${diagnosisBox()}
    <section class="br-section" id="brandCategory">${brandCategorySection()}</section>
    <section class="br-section" id="brandCompetitors">${brandCompetitors()}</section>
    <section class="br-section" id="brandSchedulePanel">${brandSchedulePanelInner(brandSettings.schedule)}</section>
    ${canManageClientSeat() ? `<section class="br-section">
      ${brandSectionHead("Client Report", "Read-only report")}
      ${button("Manage report link", "clientReportSeat", "", "br-btn")}
    </section>` : ""}
    ${canDeleteBrand() ? `<section class="br-section br-danger">
      <div><h2>Delete Brand</h2><p>Removes this brand and its snapshots from your dashboard.</p></div>
      ${button("Delete Brand", "confirmDeleteBrand", brand.id, "br-btn br-delete")}
    </section>` : ""}`;
  }

  const brandStandardEngines = [
    ["chatgpt", "ChatGPT"], ["gemini", "Gemini"], ["aio", "Google AIO / AI Mode"],
    ["perplexity", "Perplexity"], ["bing_aimode", "Bing AI Mode"],
  ];
  const addonDesc = { grok_web: "Live web and X coverage for fast-moving product discussions.", deepseek: "DeepSeek answers, shown separately from your standard score.", meta_ai: "Meta AI answers, shown separately from your standard score.", claude: "Fast Claude web answers, shown separately from your standard score." };
  const addonShort = { grok_web: "Grok", deepseek: "DeepSeek", meta_ai: "Meta AI", claude: "Claude" };
  const brandAddonsFallback = [
    ["grok_web", "Grok (Web)", 1, addonDesc.grok_web, "Grok"],
    ["deepseek", "DeepSeek", 1, addonDesc.deepseek, "DeepSeek"],
    ["meta_ai", "Meta AI", 1, addonDesc.meta_ai, "Meta AI"],
    ["claude", "Claude Haiku (Web)", 8, addonDesc.claude, "Claude"],
  ];
  function addonRows(config) {
    const entries = Array.isArray(config?.available_extended_engines) ? config.available_extended_engines : null;
    if (!entries) return brandAddonsFallback;
    return entries.filter(e => e && typeof e.engine === "string").map(e => [e.engine, e.label || addonShort[e.engine] || e.engine, Number.isFinite(e.multiplier) ? e.multiplier : 1, addonDesc[e.engine] || "", addonShort[e.engine] || e.label || e.engine]);
  }
  let brandSettings, brandEnginesDraft = null, schedQCount = 0, schedPanelCadence = "";

  function canManageClientSeat() {
    return !!plan?.team && !!brand && !brand.audit_only && ["owner", "admin"].includes(role);
  }

  function canDeleteBrand() {
    return ["owner", "admin"].includes(role) && brandSettings?.id === brand?.id &&
      !!brandSettings?.engines && !!brandSettings.scheduleLoaded;
  }

  function brandSectionHead(label, caption) {
    return `<div class="br-head"><h2>${esc(label)}</h2><span>${esc(caption)}</span></div>`;
  }

  function brandIncompleteBanner() {
    if (!brand || !editable()) return "";
    if (Object.keys(brand.competitor_domains || {}).length) return "";
    return `<div class="br-banner" role="note">
      <div><h3>${esc(brand.name)} is missing its rivals</h3>
      <p>Snapshots compare your brand side by side with its rivals. Add the competitors your buyers consider, so your results show where you stand.</p></div>
      ${button("Add rivals ↓", "gotoRivals", "", "br-btn")}
    </div>`;
  }

  function brandCategorySection() {
    return categoryControlInner(editable());
  }

  function enginesPage() {
    if (brandError) return retry("Could not load brands.");
    if (!brand) return note("Engine settings are per brand — add or pick a brand first.");
    return `<section class="br-section" id="brandEngines">${brandEngineSection(brandSettings.engines)}</section>
    <section class="br-section" id="brandCadence">${brandScheduleSection(brandSettings.schedule)}</section>`;
  }

  let rivalsDraft = null;
  function rivalsRows() {
    if (rivalsDraft) return rivalsDraft;
    return rivalNames().map(name => ({ name, domain: brand.competitor_domains?.[name] || "", pending: false, isNew: false }));
  }
  function rivalsEnsureDraft() {
    if (!rivalsDraft) rivalsDraft = rivalsRows().map(r => ({ ...r }));
    return rivalsDraft;
  }
  function rivalsDirty() {
    if (!rivalsDraft) return false;
    const saved = rivalNames().map(name => ({ name, domain: brand.competitor_domains?.[name] || "" }));
    if (rivalsDraft.length !== saved.length) return true;
    return rivalsDraft.some((r, i) => r.pending || r.isNew || r.domain !== saved[i].domain || r.name !== saved[i].name);
  }
  function rivalsDetailText() {
    const marks = (rivalsDraft || []).filter(r => r.pending).map(r => `${r.name} is marked for removal.`);
    return marks.length ? marks.join(" \u00b7 ") : "Changes not saved yet.";
  }
  function rivalRowB(r, i, can) {
    if (r.pending) return `<div class="rv-row rv-pending">
      <div class="rv-name"><span class="rv-nm">${esc(r.name)}</span><span class="rv-tag">Marked for removal</span></div>
      <input class="rv-dom rv-strike" type="text" inputmode="url" value="${esc(r.domain)}" disabled aria-label="Domain for ${esc(r.name)}">
      ${can ? button("Undo", "rivalUndo", String(i), "rv-undo") : "<span></span>"}
    </div>`;
    const nameCell = r.isNew
      ? `<input class="rv-namein" type="text" value="${esc(r.name)}" placeholder="Name" data-rival-name="${i}" aria-label="Competitor name" ${can ? "" : "disabled"}>`
      : `<div class="rv-name"><span class="rv-nm">${esc(r.name)}</span></div>`;
    return `<div class="rv-row">
      ${nameCell}
      <input class="rv-dom" type="text" inputmode="url" value="${esc(r.domain)}" placeholder="example.com" data-rival-domain="${i}" aria-label="Domain for ${esc(r.name || "new competitor")}" ${can ? "" : "disabled"}>
      ${can ? button("\u00d7", r.isNew ? "rivalDropNew" : "rivalStage", String(i), "rv-del", 'aria-label="Remove competitor"') : "<span></span>"}
    </div>`;
  }
  function brandCompetitors() {
    const can = editable();
    const rows = rivalsRows();
    const dirty = rivalsDirty();
    const atCap = rows.filter(r => !r.pending).length >= RIVAL_CAP;
    return `<div class="set-block rv-block">
      <div class="rv-head"><h2>Rivals</h2><span class="rv-count" id="rivalsCount">${rows.length} COMPETITORS</span></div>
      <p class="rv-sub">Domains are used to match each competitor in AI answers.</p>
      <div class="rv-cols"><span>Competitor</span><span>Domain</span><span></span></div>
      <div id="rivalRows">${rows.map((r, i) => rivalRowB(r, i, can)).join("")}</div>
      ${can ? `<div class="rv-addrow">${button("+ Add competitor", "rivalAdd", "", "rv-add", atCap ? "disabled" : "")}</div>
      <div class="rv-savebar">
        <div class="rv-unsaved" id="rivalsHint" ${dirty ? "" : "hidden"}><span class="rv-dot"></span><span>Unsaved changes<small id="rivalsDetail">${esc(rivalsDetailText())}</small></span></div>
        <span class="rv-savebar-spacer"></span>
        <div class="rv-btns">${button("Cancel", "rivalsCancel", "", "btn-ghost")}${button("Save changes", "rivalsSave", "", "btn-primary", `id="rivalsSaveBtn" ${dirty ? "" : "disabled"}`)}</div>
      </div>` : ""}
    </div>`;
  }
  function paintRivals() { updateBrandSection("brandCompetitors", brandCompetitors()); }
  function paintRivalsBar() {
    const rows = rivalsRows();
    const count = $("rivalsCount"); if (count) count.textContent = `${rows.length} COMPETITORS`;
    const hint = $("rivalsHint"); if (hint) hint.hidden = !rivalsDirty();
    const detail = $("rivalsDetail"); if (detail) detail.textContent = rivalsDetailText();
    const save = $("rivalsSaveBtn"); if (save) save.disabled = !rivalsDirty();
    const add = document.querySelector('[data-act="rivalAdd"]'); if (add) add.disabled = rows.filter(r => !r.pending).length >= RIVAL_CAP;
  }

  function normalizedRival(value) {
    if (!value) return "";
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
      const hostname = url.hostname.replace(/^www\./i, "");
      return !url.username && !url.password && validRival(hostname) ? hostname : "";
    } catch { return ""; }
  }

  function validBrandEngines(data, brandId) {
    return data?.brand_id === brandId &&
      Array.isArray(data.standard_engines) && data.standard_engines.length > 0 &&
      Array.isArray(data.available_standard_engines) && data.standard_engines.every(id => data.available_standard_engines.includes(id)) &&
      Array.isArray(data.extended_engines) && Array.isArray(data.available_extended_engines) &&
      typeof data.can_enable_extended === "boolean";
  }


  function brandCanUseAddons(config) {
    return plan.studio && config.can_enable_extended === true;
  }

  function brandEstimate(config) {
    const standard = config.standard_engines.length;
    const perQuestion = snapshotQuestionLimit() * snapshotRounds;
    const base = standard * perQuestion;
    const addons = brandCanUseAddons(config) ? addonRows(config).filter(([id]) => config.extended_engines.includes(id)) : [];
    const total = addons.reduce((cost, [, , multiplier]) => cost + perQuestion * multiplier, base);
    const formula = `${base} standard (${standard}/5)` + addons.map(([, , mult, , name]) => ` + ${perQuestion * mult} ${name}`).join("");
    return { formula: formula + " = " + fmt(total) + "\u00a0runs", total };
  }

  function enginesDirty() {
    const config = brandSettings?.engines;
    if (!config || !brandEnginesDraft) return false;
    const same = (a, b) => a.length === b.length && a.every(id => b.includes(id));
    return !same(brandEnginesDraft.standard_engines, config.standard_engines) ||
      !same(brandEnginesDraft.extended_engines, config.extended_engines);
  }

  function brandEngineSection(config) {
    const heading = brandSectionHead("AI Engines", "Brand default · The five standard engines define the Overview baseline.");
    if (!config) return heading + note("Engine settings are temporarily unavailable. You can still run snapshots from the top bar.");
    const draft = brandEnginesDraft;
    const eff = draft ? { ...config, standard_engines: draft.standard_engines, extended_engines: draft.extended_engines } : config;
    const available = config.available_standard_engines || brandStandardEngines.map(([id]) => id);
    const addons = addonRows(config).filter(([id]) => config.available_extended_engines.some(item =>
      item?.engine === id && (item.configured === true || eff.extended_engines.includes(id))));
    return heading + `<div class="br-engine-card">
      <div class="br-eng-head"><span>Standard 5 Engines${editable() ? " (Toggle Any)" : ""}</span><span class="br-included">$0 Extra · Included</span></div>
      <div class="br-std" role="group" aria-label="Standard engines">
        ${brandStandardEngines.filter(([id]) => available.includes(id)).map(([id, label]) => {
          const enabled = eff.standard_engines.includes(id);
          return `<button type="button" data-act="brandToggleStandard" data-val="${id}" class="br-pill"
            aria-pressed="${enabled}" ${editable() ? "" : "disabled"}>
            <span class="br-check" aria-hidden="true">${enabled ? "✓" : ""}</span>${esc(label)}
          </button>`;
        }).join("")}
      </div>
      <div class="br-eng-head br-addon-head"><span>Optional engines · Growth &amp; Team</span>
        ${brandCanUseAddons(config) && addons.length ? `<span>${addons.filter(([id]) => eff.extended_engines.includes(id)).length} selected by default</span>` : ""}
      </div>
      <p class="br-eng-scope">Your selection here applies to future snapshots. Past snapshots keep the engines each run actually used, including engines added for that run only.</p>
      ${brandCanUseAddons(config) && addons.length ? `<div class="br-addons">
        ${addons.map(([id, label, mult, description]) => {
          const enabled = eff.extended_engines.includes(id);
          const configured = config.available_extended_engines.some(item => item?.engine === id && item.configured === true);
          return `<div class="br-addon"><div class="br-addon-copy">
            <strong>${esc(label)}</strong>${mult > 1 ? `<span class="br-mult">+${mult * snapshotRounds} runs per question</span>` : ""}
            <p>${esc(configured ? description : "Temporarily unavailable. Turn it off to run without it.")}</p></div>
            ${settingsSwitch(label, "brandToggleAddon", id, enabled, editable() && (configured || enabled))}
          </div>`;
        }).join("")}
      </div>` : !plan.studio ? `<div class="br-upgrade">
        <span>Optional engines are available on Growth and Team.</span>${goBtn("plan", "View Growth →", "br-btn")}
      </div>` : note("Optional engines are temporarily unavailable.")}
      ${note("Saved defaults prefill the Run Snapshot panel. Per-snapshot selection applies only to that run. Snapshots already started keep their selection.")}
      <div class="br-estimate" aria-live="polite">
        <span>Runs per snapshot (${snapshotQuestionLimit()} questions × 3 rounds)</span>
        <span class="mono">${esc(brandEstimate(eff).formula)}</span>
      </div>
      ${editable() ? `<div class="br-card-foot">${button("Save engine selection", "brandSaveEngines", "", "br-btn", enginesDirty() ? "" : "disabled")}</div>` : ""}
    </div>`;
  }

  // Snapshot schedule (定时快照机制细则 §3): the single source is
  // GET/PUT /workspaces/{brand}/snapshot-schedule; the legacy brand
  // cadence surface is retired (Pause fix 定格 2ee575a9, route 乙).
  const schedCadences = [
    ["monthly", "Monthly", "≈1 / month"],
    ["biweekly", "Every 2 weeks", "≈2 / month"],
    ["weekly", "Weekly", "≈4–5 / month"],
    ["daily", "Daily", "≈30 / month"],
  ];
  function validScheduleDoc(data, brandId) {
    return typeof data?.workspace_id === "string" && data.workspace_id.length > 0 &&
      (!has(data?.brand_id) || String(data.brand_id) === String(brandId)) && typeof data.enabled === "boolean" &&
      (data.cadence === null || schedCadences.some(([key]) => key === data.cadence)) &&
      (data.next_run_on === null || typeof data.next_run_on === "string") &&
      !!data.monthly_equiv && Number.isFinite(data.monthly_equiv.runs) &&
      (data.last_run === null || (typeof data.last_run === "object" && typeof data.last_run.status === "string"));
  }
  function schedWord(cadence) {
    return schedCadences.find(([key]) => key === cadence)?.[1] || "Weekly";
  }
  function schedDate(isoDate) {
    const d = new Date(isoDate + "T00:00:00Z");
    return isNaN(d) ? "" : new Intl.DateTimeFormat("en-US",
      { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(d);
  }
  function schedNextLine(doc) {
    return doc.enabled && doc.next_run_on
      ? `<p class="cd-next">Next run: ${esc(schedDate(doc.next_run_on))}</p>` : "";
  }
  function schedLastLine(doc) {
    const lr = doc.last_run;
    if (!lr) return "";
    const when = lr.finished_at ? date(lr.finished_at) : "";
    if (lr.status === "skipped_insufficient")
      return `<p class="cd-warn">${esc(lr.failure_message || "This check couldn't finish, and it didn't use any runs.")}</p>` +
        `<p class="cd-ok">${goBtn("plan", "Add runs", "text-link")}</p>`;
    if (lr.status === "failed")
      return `<p class="cd-ok">Last run — ${esc(when)} · Couldn't finish</p>`;
    return `<p class="cd-ok">Last run — ${esc(when)}</p>`;
  }
  let schedLoadFailed = false;
  async function loadScheduleDoc(id) {
    let raw = null, failed = false;
    try {
      raw = await api("/workspaces/" + id + "/snapshot-schedule").catch(() => api("/workspaces/" + id + "/snapshot-schedule"));
    } catch { failed = true; }
    schedLoadFailed = failed;
    return validScheduleDoc(raw, id) ? raw : null;
  }
  function schedFailureBlock() {
    return `<div class="row" role="alert"><div>Could not load your snapshot schedule.</div>${button("Retry", "schedRetryLoad", "", "btn-ghost")}</div>`;
  }
  async function putSchedule(payload) {
    const doc = await api("/workspaces/" + brand.id + "/snapshot-schedule", "PUT", payload);
    assert(validScheduleDoc(doc, brand.id));
    schedLoadFailed = false;
    if (brandSettings?.id === brand.id) brandSettings.schedule = doc;
    schedPanelCadence = "";
    if ($("brandCadence")) updateBrandSection("brandCadence", brandScheduleSection(doc), "", "");
    if ($("brandSchedulePanel")) updateBrandSection("brandSchedulePanel", brandSchedulePanelInner(doc), "", "");
    say("Schedule saved.");
  }
  function brandScheduleSection(doc) {
    const heading = brandSectionHead("Snapshot Schedule", "Auto-run · saving a cadence uses 0 runs");
    if (!doc && schedLoadFailed) return heading + schedFailureBlock();
    if (!doc) return heading + note("Scheduling is temporarily unavailable. You can still run snapshots from the top bar.");
    const can = editable();
    const cur = doc.enabled ? doc.cadence || "weekly" : "";
    const track = `<div class="cd-track">
        <span class="cd-fill" style="width:${doc.enabled ? (schedCadences.findIndex(([k]) => k === cur) / (schedCadences.length - 1)) * 100 : 0}%"></span>
        ${schedCadences.map(([key, label], i) => `<button type="button" class="cd-stop${key === cur ? " on" : ""}" style="left:${(i / (schedCadences.length - 1)) * 100}%" data-act="schedSetCadence" data-val="${key}" aria-pressed="${key === cur}" aria-label="${label}" ${can ? "" : "disabled"}></button>`).join("")}
      </div>
      <div class="cd-labels">
        ${schedCadences.map(([key, label, sub]) => `<button type="button" class="cd-slbl${key === cur ? " on" : ""}" data-act="schedSetCadence" data-val="${key}" ${can ? "" : "disabled"}><strong>${label}</strong><span>${sub}</span></button>`).join("")}
      </div>`;
    if (!doc.enabled) return heading + `<div class="br-sched-card">
      ${track}
      <div class="cd-detail">
        <div class="cd-burn"><span class="mono cd-burn-num">0</span><span>runs / month projected · auto-run paused</span></div>
        <p class="cd-ok">Snapshots run on demand from the top bar.</p>
        ${schedLastLine(doc)}
      </div>
      <div class="cd-foot"><span></span>
        ${can ? button("Turn on auto-run", "schedResume", "", "br-btn") : ""}
      </div>
    </div>`;
    const eq = doc.monthly_equiv;
    return heading + `<div class="br-sched-card">
      ${track}
      <div class="cd-detail">
        <p class="cd-ok">≈${fmt(eq.runs)} runs a month at ${schedQCount} questions</p>
        ${schedNextLine(doc)}
        ${schedLastLine(doc)}
      </div>
      <div class="cd-foot">
        ${can ? button("Pause auto-run", "schedPause", "", "br-remove") : "<span></span>"}
        <span></span>
      </div>
    </div>`;
  }
  function brandSchedulePanelInner(doc) {
    const head = brandSectionHead("Snapshot schedule & question set",
      doc ? (doc.enabled ? schedWord(doc.cadence) : "Auto-run off") + (schedQCount ? ` · ${schedQCount} buyer questions` : "") : "");
    if (!doc && schedLoadFailed) return head + schedFailureBlock();
    if (!doc) return head + note("Scheduling is temporarily unavailable. You can still run snapshots from the top bar.");
    const can = editable();
    const sel = schedPanelCadence || doc.cadence || "weekly";
    return head + `
    ${schedQCount ? `<p class="cd-ok">Each run tests all ${schedQCount} questions across 5 standard engines × 3 rounds (${schedQCount * 15} runs). Optional Claude Haiku runs separately.</p>` : ""}
    ${doc.enabled ? schedNextLine(doc) : `<p class="cd-ok">Auto-run is off. Snapshots run on demand from the top bar.</p>`}
    ${schedLastLine(doc)}
    ${can && doc.enabled ? `<p class="cd-ok">≈${fmt(doc.monthly_equiv.runs)} runs a month at ${schedQCount} questions</p>` : ""}
    ${can ? `<div class="dw-set-row"><label for="schedPanelCadence">Cadence</label>
      <select id="schedPanelCadence" class="dw-select">${schedCadences.map(([key, label]) => `<option value="${key}"${key === sel ? " selected" : ""}>${label}</option>`).join("")}</select></div>
    <div class="actions">${doc.enabled ? button("Pause auto-run", "schedPanelToggle", "", "br-remove") : button("Turn on auto-run", "schedPanelToggle", "", "br-btn")}</div>` : ""}`;
  }

  function updateBrandSection(id, html, action, value) {
    const section = $(id);
    if (!section) return;
    section.innerHTML = html;
    if (action) all('[data-act="' + action + '"]', section)
      .find(el => (el.dataset.val || "") === value)?.focus({ preventScroll: true });
  }
  function competitorButton(label, cls = "btn-outline") {
    return brand && editable() ? button(label, "editCompetitors", "", cls) : "";
  }
  function competitorEditor(source) {
    assert(brand && editable());
    const names = rivalNames();
    return openCompact("Brand & Rivals", "Add competitors", `<div class="competitor-editor">
      ${note(`Add up to ${RIVAL_CAP} competitor domains, then run a snapshot to measure them.`)}
      <div id="rivalRows" class="rival-list">${(names.length ? names : [""]).map((name,i) => rivalRow(name,i,true)).join("")}</div>
      <div class="actions">${button("+ Add rival","addRival")}${button("Save competitors","domains","","btn-primary")}</div>
    </div>`, source);
  }
  function rivalRow(name,i,can){
    const label = name ? "Domain for " + name : "Rival domain";
    const value = brand.competitor_domains?.[name] || "";
    return `<div class="rival-row" data-rival="${esc(name)}">
      <input class="rival-dom" id="rival${i}" type="text" inputmode="url" aria-label="${esc(label)}"
        placeholder="example.com" value="${esc(value)}" ${can ? "" : "readonly"}>
      ${can ? button("×", "dropRival", "", "del-btn", 'aria-label="Remove competitor"') : ""}
    </div>`;
  }
  function billingSectionHead(title, caption) {
    return `<div class="sec-head"><h2 class="sec-title">${esc(title)}</h2>
      <span class="sec-note">${esc(caption)}</span></div>`;
  }

  const usdPrice = value => Number(value).toLocaleString("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2,
  });

  function invoiceAmount(invoice) {
    if (!has(invoice.amount) || !num(Number(invoice.amount))) return "—";
    const amount = Number(invoice.amount).toLocaleString("en-US", {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    });
    return (invoice.currency === "USD" ? "$" : (str(invoice.currency) ? invoice.currency + " " : "")) + amount;
  }

  async function invoices() {
    const data = await api("/billing/invoices");
    assert(Array.isArray(data.invoices));
    const rows = data.invoices.map(invoice => {
      const item = invoice.description || invoice.item_name || "Subscription invoice";
      const status = str(invoice.status);
      const paid = status.toLowerCase() === "paid";
      const documentUrl = cleanUrl(invoice.url, true);
      return `<div class="invoice-row">
        <span class="date">${esc(date(invoice.created_at, true))}</span>
        <span class="invoice-kind">${esc(item)}</span>
        <span class="amt">${esc(invoiceAmount(invoice))}</span>
        ${paid ? `<span class="paid">Paid</span>` : `<span>${esc(status || "\u2014")}</span>`}
        ${documentUrl ? `<a href="${esc(documentUrl)}" target="_blank" rel="noopener noreferrer" title="Open invoice to print or save as PDF">PDF \u2193</a>` : "<span>\u2014</span>"}
      </div>`;
    }).join("");
    return `<div class="prv"><section class="block" aria-labelledby="invoiceTitle">
      <div class="section-head"><h2 id="invoiceTitle">Invoices</h2><p>Billing handled via Creem</p></div>
      ${rows ? `<div class="invoices">${rows}</div>` : note("No invoices yet.")}
    </section></div>`;
  }
  const offers = {
    monitoring: [
      "Monitoring",
      "$49/mo · 9,000 runs/mo · Snapshots, alerts and diffs",
    ],
    growth: [
      "Growth",
      "$99/mo · 18,000 runs/mo · English drafts, outreach, Site Health and llms.txt",
    ],
    "growth-90": [
      "Growth · 90 days",
      "$249/qtr · 18,000 runs/mo · All Growth features",
    ],
    team: [
      "Team",
      "$299/mo · 45,000 runs/mo · Up to 5 brands, team member roles, full source URLs, and English rewrites",
    ],
  };
  function canBuyRunPacks() {
    return plan.track && editable() && packOffers().length > 0;
  }

  function updateMonthlyRunNotice() {
    const notice = $("monthlyRunNotice");
    if (!notice) return;
    const { allocated_runs: allocated, used_runs: used } = credits?.monthly_usage || {};
    const visible = plan.track && count(allocated) && allocated > 0 &&
      count(used) && used * 5 >= allocated * 4;
    notice.hidden = !visible;
    if (!visible) return;
    const message = used >= allocated
      ? "You’ve used all of your monthly runs."
      : "You’ve used at least 80% of your monthly runs.";
    const action = canBuyRunPacks() ? "View Run Packs" : "View Plan & Runs";
    notice.innerHTML = `<span>${message}</span> ${button(action, "viewRunPacks", "", "btn-ghost")}`;
  }

  async function viewRunPacks() {
    if (dialog.open) close();
    await navigate("plan");
    const target = $("run-packs") || $("part-plan");
    const heading = target?.previousElementSibling?.querySelector("h2") ||
      $("chapter")?.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    target?.scrollIntoView({ block: "start" });
  }

  function packOffers() {
    const catalog = credits?.packs;
    if (!catalog || typeof catalog !== "object") return [];
    const entries = Array.isArray(catalog)
      ? catalog.map(pack => [pack?.sku, pack])
      : Object.entries(catalog);
    return entries.filter(([sku, pack]) =>
      typeof sku === "string" && /^[a-z0-9_-]{1,64}$/i.test(sku) &&
      Number.isSafeInteger(pack?.units) && pack.units > 0 &&
      ["number", "string"].includes(typeof pack.price_usd) &&
      Number.isFinite(Number(pack.price_usd)) && Number(pack.price_usd) > 0 &&
      pack.available !== false && (!pack.currency || pack.currency === "USD"),
    );
  }
  let selectedPack = 2;

  function packChoices() {
    return packOffers()
      .map(([sku, pack]) => ({ sku, units: pack.units, price: Number(pack.price_usd) }))
      .sort((a, b) => a.units - b.units);
  }

  function packDetails(pack, smallest) {
    const saving = Math.round((pack.units / smallest.units * smallest.price - pack.price) * 100) / 100;
    const snapshots = Math.floor(pack.units / 225);
    const haikuCount = Math.floor(pack.units / 405);
    const haiku = plan.studio && haikuCount
      ? `<p class="estimate-note">With Claude Haiku added: <b>${fmt(haikuCount)} full snapshots</b> (405 runs each).</p>` : "";
    const purchase = packPurchase();
    return `<div>
      <h3><span>${fmt(snapshots)}</span> full standard snapshots</h3>
      <p>Example: 15 questions \u00d7 5 standard engines \u00d7 3 rounds (225 runs per snapshot).</p>
      ${haiku}</div>
      <div class="pack-action"><span class="saving">${saving > 0 ? `Save ${usdPrice(saving)} vs. the ${fmt(smallest.units)}-run rate` : " "}</span>
      <button type="button" class="primary buy-button" data-act="topup" data-val="${esc(pack.sku)}"${purchase.disabled ? " disabled" : ""} title="${esc(purchase.title)}">Buy ${fmt(pack.units)} runs \u00b7 ${usdPrice(pack.price)} \u2192</button>
      <span class="unit-price">$${(pack.price / pack.units).toFixed(4)} / run \u00b7 one-time</span>
      <p class="settings-pack-message" aria-live="polite"${purchase.disabled ? "" : " hidden"}>${esc(purchase.title)}</p></div>`;
  }

  function packPurchase() {
    const canBuy = plan.track && editable();
    return { disabled: !canBuy, title: canBuy ? "" : "Only a workspace editor can buy run packs." };
  }

  function packs() {
    const choices = packChoices();
    if (!choices.length) return "";
    const index = Math.min(selectedPack, choices.length - 1);
    const pack = choices[index];
    return `<div class="prv"><section class="block" id="run-packs" aria-labelledby="packTitle">
      <div class="section-head"><h2 id="packTitle">One-time run packs</h2><p>Run packs are valid for 12 months from purchase.</p></div>
      <div class="panel panel-inner">
        <div class="pack-options" role="group" aria-label="Run pack size">
          ${choices.map((choice, position) => `<label class="pack-option"><input type="radio" name="run-pack" value="${position}"${position === index ? " checked" : ""}><span class="pack-size">${fmt(choice.units)} <small>runs</small></span><span class="pack-price">${usdPrice(choice.price)}</span></label>`).join("")}
        </div>
        <div class="pack-details" data-pack-details aria-live="polite">${packDetails(pack, choices[0])}</div>
        <p class="terms">One-time charge via Creem \u00b7 12-month expiry \u00b7 Refundable before any run is used</p>
      </div>
    </section></div>`;
  }

  function selectPack(input) {
    const choices = packChoices();
    const index = Number(input.value);
    const pack = choices[index];
    if (!pack) return;
    selectedPack = index;
    const card = input.closest(".block");
    card.querySelector("[data-pack-details]").innerHTML = packDetails(pack, choices[0]);
  }
  let pricingCycle = "monthly";
  function diagnosisCreditActive() {
    return diag() && voucher?.status === "active" &&
      voucher.amountOff === 29 && (!voucher.currency || voucher.currency === "USD");
  }

  function subscriptionPlans() {
    const quarterly = pricingCycle === "quarterly";
    const cards = [
      ["Monitoring", "$49", "/mo", ["9,000 runs/mo across 5 AI engines", "Weekly snapshots & before/after diffs", "Wrong-fact alerts in AI Answers"], "monitoring", "Track weekly visibility & alerts"],
      ["Growth", quarterly ? "$249" : "$99", quarterly ? "/ 90 days" : "/mo", ["18,000 runs/mo shared pool", "English rewrite drafts & Site Health", "Full source URLs & Win Citations", "All 5 standard engines + optional Grok, DeepSeek, Meta AI, Claude Haiku"], quarterly ? "growth-90" : "growth"],
      ["Team", "$299", "/mo", ["Up to 5 brands & 45,000 runs/mo", "All 5 standard engines + optional Grok, DeepSeek, Meta AI, Claude Haiku", "Team seats (Owner / Editor / Viewer)", "Bulk llms.txt"], "team", "Multi-brand teams & agencies"],
    ];
    const hasCredit = diagnosisCreditActive();
    const diagnosisStrip = diag()
      ? `<section class="settings-diagnosis">
          <div><div class="kicker">Deep Diagnosis · Paid</div>
          <h2>${hasCredit ? "$29 Credit Active" : "Deep Diagnosis"}</h2>
          <p>15 questions × 5 engines × 3 rounds (225 runs).</p>
          ${note(hasCredit ? "$29 applies to Growth only" + (count(voucher.daysLeft) ? " · " + voucher.daysLeft + " days left." : ".") : "Eligible diagnosis credits apply to Growth within 30 days.")}</div>
        </section>`
      : `<section class="settings-diagnosis">
          <div><div class="kicker">One-time check · No subscription</div>
          <h2>Deep Diagnosis — $29 once</h2><p>15 questions × 5 engines × 3 rounds (225 runs). Credit the $29 toward Growth within 30 days.</p></div>
          <a class="btn-outline" href="${esc(diagnosisHref())}">Get $29 Diagnosis →</a>
        </section>`;
    return `<div class="settings-plan-picker"><div class="settings-diagnosis-slot">${diagnosisStrip}</div>
      <section class="settings-subscription-panel"><div class="settings-pricing-head"><h2>Ongoing AI visibility plans</h2>
      <div class="seg" role="group" aria-label="Billing cycle">${["monthly","quarterly"].map(cycle =>
        button(cycle === "monthly" ? "Monthly" : "Growth quarterly · Save $48", "pricingCycle", cycle,
          cycle === pricingCycle ? "on" : "", 'aria-pressed="' + (cycle === pricingCycle) + '"'),
      ).join("")}</div></div>
      <div class="settings-pricing-grid">${cards.map(([name, price, unit, perks, key, subtitle]) => {
        const featured = name === "Growth";
        return `<article class="settings-pricing-card${featured ? " featured" : ""}">
          ${featured ? '<div class="kicker settings-popular">Most popular</div>' : ""}
          <h3>${name}</h3><div class="settings-tier-price"><strong>${price}</strong> ${unit}</div>
          ${featured ? `<p class="settings-tier-note">${quarterly ? "$83/mo equivalent · Save $48" : "or $249 / 90 days ($83/mo) · Save $48"}</p>` : `<p class="settings-tier-note">${esc(subtitle)}</p>`}
          <ul>${perks.map(perk => `<li>${perk}</li>`).join("")}</ul>
          ${offerButton(key, featured ? "btn-primary" : "btn-outline")}
        </article>`;
      }).join("")}</div><p class="settings-pricing-foot">One-time run packs ($10 / 500 runs · $27 / 1,500 runs · $49 / 3,000 runs · $89 / 6,000 runs) are for active subscribers. Cancel anytime. <span>Pack availability depends on the billing catalog.</span></p></section></div>`;
  }
  function billingManageUrl(billingView) {
    const portal = cleanUrl(billingView?.portal_url || billingView?.customer_portal_url || "");
    return /^https:\/\/(?:[\w-]+\.)*creem\.io\//.test(portal)
      ? portal : "mailto:support@citmark.com?subject=Manage%20billing";
  }

  const packUpgradeBlocks = new WeakMap();
  function openPackUpgrade(code, source) {
    const growth = code === "pack_upgrade_growth";
    const details = growth
      ? `<p>Monitoring + a run pack: <strong>$49 + $49 = $98 for 12,000 runs</strong>.</p>
         <p><strong>$99/month Growth</strong> gives you the same 18,000 runs for just $1 more. It also unlocks full source URLs export, monthly voice &amp; English rewrite drafts, and optional Claude Haiku.</p>`
      : `<p>A third $89 run pack brings your run pack total to <strong>$267</strong>. Contact us to upgrade to <strong>$299/month Team</strong>.</p>
         <p>Team includes <strong>45,000 runs/month</strong> in a shared pool across <strong>3–5 brand workspaces</strong>.</p>`;
    const upgrade = growth
      ? `<a class="btn-primary" href="${esc(billingManageUrl(liveBilling))}">Upgrade to Growth</a>`
      : support("Contact Us to Upgrade", "Upgrade to Team", "btn-primary");
    openCompact(
      "Run Pack Checkout",
      growth ? "Upgrade to Growth" : "Upgrade to Team",
      details + `<div class="actions">${button("Close", "close", "", "btn-outline")}${upgrade}</div>`,
      source,
    );
  }

  function agencyBilling(data) {
    if (!data?.available) return "";
    const slots = data.brand_slots;
    const renewing = Number(slots?.renewing_units);
    const billed = Number.isSafeInteger(renewing) && renewing > 0 ? renewing : 0;
    const team = data.team;
    const slotActions = permitted("/billing/brand-slots", "POST")
      ? `<div class="agency-actions">${billed < 10 ? button("Add a brand slot", "brandSlots", String(billed + 1), "btn-primary") : ""}${billed > 0 ? button("Remove a brand slot", "brandSlots", String(billed - 1)) : ""}</div>`
      : "";
    return `<section class="panel" aria-label="Team billing"><div class="panel-inner">
      <p>Team plan — ${esc(usdPrice(team.price_usd))}/month${team.renews_at ? ` · renews ${esc(date(team.renews_at, true))}` : ""}</p>
      ${billed ? `<p>Brand slots × ${fmt(billed)} — ${esc(usdPrice(slots.unit_price_usd))}/month each${slots.renews_at ? ` · renews ${esc(date(slots.renews_at, true))}` : ""}</p>` : ""}
      <p><strong>Total ${esc(usdPrice(data.total_usd))}/month</strong></p>
      ${slots?.ends_at ? `<p>Brand Slots ends ${esc(date(slots.ends_at, true))}.</p>` : ""}
      ${slots?.payment_paused ? "<p>Snapshots are paused for extra brands until payment is received.</p>" : ""}
      ${slotActions}
    </div></section>`;
  }

  function pitchBilling(pitch, orders, detailsFailed) {
    const charges = list(orders).map(order => {
      const payLink = order.state === "link_pending" ? cleanUrl(order.payment_url, true) : "";
      const deadline = date(order.pay_by, true);
      const status = order.charge_failed
        ? `Overage charge failed — pay by ${deadline} to keep overage pitches.`
        : order.state === "charge_pending" ? "Overage payment is processing."
        : payLink ? `Overage payment is due by ${deadline}.` : "The payment link is being prepared.";
      return `<div class="agency-charge"><p>${esc(status)} ${esc(usdPrice(order.amount_usd))}</p>
        ${payLink ? `<p><a href="${esc(payLink)}" rel="noopener noreferrer">Pay overage</a></p>
          ${order.billing_message ? `<p>${esc(order.billing_message)}</p>` : ""}` : ""}
      </div>`;
    }).join("");
    const requests = list(pitch?.requests).map(request => `
      <div class="agency-charge"><p><strong>${esc(request.brand_name)}</strong> · ${esc(request.brand_domain)}</p>
      ${request.state === "delivered" && safeId(request.id)
        ? `<p><a href="/billing/pitches/${enc(request.id)}/report">Download Pitch report</a></p>`
        : request.state === "unavailable" ? "<p>This Pitch report is temporarily unavailable.</p>"
        : request.state === "failed" ? "<p>Could not prepare this Pitch. You can submit a new request.</p>"
        : "<p>Pitch requested</p>"}</div>`).join("");
    const cycle = pitch?.cycle;
    const unitPrice = pitch?.overage_unit_price_usd;
    return `<section class="panel" id="team-pitch"><div class="panel-inner">
      <h2>Pitch</h2>
      ${detailsFailed ? retry("Team billing details are unavailable.") : ""}
      ${cycle ? `<p>${fmt(cycle.used)} of ${fmt(cycle.included)} included pitches used</p>
        <p>Overage this cycle: ${fmt(cycle.overage)} pitches × ${esc(usdPrice(unitPrice))} = ${esc(usdPrice(cycle.overage * unitPrice))} — charged on ${esc(date(cycle.ends_at, true))}.</p>` : ""}
      ${pitch?.can_request ? '<p><a class="btn-outline" href="/diagnosis/intake/?mode=pitch">Request a Pitch</a></p>' : ""}
      ${orders === null ? note("Pending payments could not be loaded.") : ""}
      ${charges}
      ${requests}
    </div></section>`;
  }

  async function readAgencyBilling() {
    if (!permitted("/billing/agency", "GET")) return "";
    const details = await api("/billing/agency").catch(() => null);
    if (details?.available === false || stopped) return "";
    if (details?.team && details.pitch?.cycle && Array.isArray(details.pitch.orders))
      return agencyBilling(details) + pitchBilling(details.pitch, details.pitch.orders, false);

    const fallback = await api("/billing/pitches/overage-orders").catch(() => null);
    return pitchBilling(null, Array.isArray(fallback?.orders) ? fallback.orders : null, true);
  }

  async function billing() {
    if (canStartSubscription()) return subscriptionPlans();
    const [view, agencyHtml] = await Promise.all([
      billingRead || (liveBilling ? Promise.resolve(liveBilling) : readBillingView()),
      readAgencyBilling(),
      quotaRead,
    ]);
    if (stopped) return "";
    const manageUrl = billingManageUrl(view);
    const price = identity.tier === "growth-90" ? "$249 / 90 days" : plan.price;
    const status = str(identity.subscription_status);
    const cancelling = view?.cancel_at_period_end === true;
    const end = view?.current_period_end || view?.period_end || view?.cancel_at || view?.next_charge?.date;
    const active = plan.track && status === "active" && !cancelling;
    const statusLabel = cancelling
      ? (num(timestamp(end)) ? "Cancels " + date(end) : "Cancellation scheduled")
      : active ? "Active" : status.replaceAll("_", " ") || "No subscription";
    const lots = list(credits?.lots);
    const monthlyLots = lots.filter(lot => lot.source === "tier_monthly");
    const packLots = lots.filter(lot => lot.source?.startsWith("pack_"));
    const lotSum = items => items.reduce((total, lot) => total + (Number(lot.standard_runs_remaining) || 0), 0);
    const base = lotSum(monthlyLots), extras = lotSum(packLots);
    const allowance = plan.runs || 0;
    const usedRuns = Math.max(0, allowance - base);
    const resetAt = credits?.reset_at || monthlyLots[0]?.expires_at;
    const packExpiries = packLots.map(lot => lot.expires_at).filter(Boolean).sort();
    const remaining = balance();
    return `<div class="prv"><section class="panel" aria-label="Current plan and run balance">
      <div class="plan-top"><div><p class="kicker">Current plan</p><div class="plan-id">
        <span class="plan">${esc(plan.name)}</span>
        ${price ? `<span class="price mono">${esc(price)}</span>` : ""}
        <span class="status">${esc(statusLabel)}</span>
      </div></div><a href="${esc(manageUrl)}">Manage billing →</a></div>
      ${plan.track ? `<div class="panel-inner balance-grid">
        <div><p class="balance-label">Runs remaining</p>
          <p class="balance-number">${num(remaining) ? fmt(remaining) + ' <span class="unit">runs</span>' : "—"}</p>
          <p class="reset">Monthly runs reset ${resetAt ? `<b>${esc(date(resetAt))}</b>` : "—"}</p></div>
        <div class="balance-detail">
          <div class="lot-top"><span class="lot-label"><span class="lot-dot"></span>Monthly allowance</span>
            <span class="lot-amt">${fmt(base)} <span>/ ${fmt(allowance)}</span></span></div>
          <div class="meter" role="img" aria-label="${fmt(base)} of ${fmt(allowance)} monthly runs remaining"><span style="width:${allowance ? Math.min(100, 100 * base / allowance) : 0}%"></span></div>
          <div class="lot-note"><span>${fmt(usedRuns)} monthly runs used</span></div>
          <div class="roll-row"><span class="lot-label"><span class="lot-dot roll"></span>Rollover packs</span>
            <div class="lot-amt">${fmt(extras)}${packExpiries.length ? `<small>Expires ${esc(date(packExpiries[0]))}</small>` : ""}</div></div>
        </div></div>` : note("Manage your billing before starting a new subscription.")}
    </section>${agencyHtml}</div>`;
  }
  function canStartSubscription() {
    return (plan === permissions.none || diag()) &&
      !["trialing", "past_due", "unpaid", "paused"].includes(identity.subscription_status);
  }

  function diagnosisHref() {
    const website = domain(brand?.domain);
    return "/diagnosis/" + (website ? "?domain=" + enc(website) : "") + "#buy";
  }


  function offerButton(key, cls = "btn-outline") {
    if (!canStartSubscription()) return button("Manage billing →", "offer", key, cls);
    const labels = {
      monitoring: "Start Monitoring →",
      growth: "Start Growth →",
      team: "Start Team →",
      "growth-90": "Start Growth quarterly →",
    };
    if (diagnosisCreditActive() && ["growth", "growth-90"].includes(key) && !voucher?.code && !safeId(order?.order_id))
      return button(labels[key], "offer", key, cls, "disabled");
    return button(labels[key], "offer", key, cls);
  }

  async function offer(key) {
    assert(
      Object.hasOwn(offers, key),
    );
    if (!canStartSubscription()) return navigate("plan");
    if (diagnosisLoadFailed && ["growth", "growth-90"].includes(key)) return say("Your diagnosis credit couldn\u2019t be loaded. Refresh to try again.");
    const useCredit = diagnosisCreditActive() && ["growth", "growth-90"].includes(key);
    if (useCredit && !voucher.code) {
      if (!safeId(order?.order_id)) return say("Your diagnosis credit couldn\u2019t be loaded. Refresh to try again.");
      return location.assign("/report/?order_id=" + enc(order.order_id));
    }
    const checkout = await post("/billing/checkout", {
      tier: key === "growth-90" ? "growth" : key,
      period: key === "growth-90" ? "quarterly" : "monthly",
      intent: "start",
      success_url: location.origin + "/success",
      cancel_url: location.origin + urlFor(view),
      ...(useCredit ? { voucher_code: voucher.code } : {}),
    });
    const url = cleanUrl(checkout.checkout_url);
    assert(/^https:\/\/(?:[\w-]+\.)*creem\.io\//.test(url), "Could not open checkout. Please try again.");
    location.assign(url);
  }

  function resolveRole(data) {
    const member = list(data.members).find((m) =>
      m.user_id
        ? m.user_id === identity.user_id
        : identity.email &&
          m.email?.toLowerCase() === identity.email.toLowerCase(),
    );
    if (member?.role) role = String(member.role).toLowerCase();
  }
  let membersRead;
  function readMembers() {
    if (!membersRead) membersRead = api(teamPath() + "/members")
      .catch(() => api(teamPath() + "/members"))
      .finally(() => { membersRead = null; });
    return membersRead;
  }
  async function team() {
    const token = epoch;
    if (!plan.team) return `<section class="upgrade-card">
      <div><h3 class="up-title">Collaborate with your marketing team &amp; agency</h3>
      <p class="up-desc">Unlock multi-member seats with Editor/Viewer roles, up to 5 tracked brands, and 45,000 runs/mo.</p></div>
      ${offerButton("team", "btn-primary")}
    </section>`;
    const data = await readMembers();
    if (stopped || token !== epoch) return "";
    assert(Array.isArray(data.members));
    resolveRole(data);
    invites = list(data.pending_invites);
    refreshBell();
    const inviteForm = owner() || role === "admin" ? `<section class="invite-card">
      <input class="input" id="inviteEmail" type="email" aria-label="Teammate email" placeholder="teammate@example.com">
      <select class="select" id="inviteRole" aria-label="Role"><option value="member">Editor</option><option value="viewer">Viewer</option></select>
      ${button("Send invite", "invite", "", "btn-primary")}
    </section><div id="invitation" role="status"></div>` : "";
    const names = {owner:"Owner", member:"Editor", viewer:"Viewer", admin:"Admin"};
    function memberRow(member, pending = false) {
      const name = member.name || member.email || "Workspace member";
      const isSelf = member.user_id === identity.user_id;
      const editableRole = !pending && owner() && safeId(member.user_id) && !isSelf;
      const roleName = names[member.role] || "—";
      const roleControl = editableRole ? `<select class="role-pill" aria-label="Role for ${esc(name)}" data-member="${esc(member.user_id)}">
        ${["owner","member","viewer"].map(r => `<option value="${r}" ${r === member.role ? "selected" : ""}>${names[r]}</option>`).join("")}
      </select>` : `<span class="role-pill${member.role === "owner" ? " role-owner" : ""}">${roleName}</span>`;
      const action = editableRole ? button("Remove", "removeMember", member.user_id, "act-rm") :
        pending && owner() ? '<button type="button" class="act-rm" disabled title="Invite revocation is unavailable">Revoke</button>' : '<span class="act-rm">—</span>';
      const detail = pending && member.created_at ? "Invited " + date(member.created_at, true) : (member.name ? member.email : "");
      return `<div class="m-row">
        <span class="m-ava" aria-hidden="true">${esc(Array.from(name)[0].toUpperCase())}</span>
        <div><div class="m-name">${esc(name)}${isSelf ? " (You)" : ""}</div>${detail ? `<div class="m-email">${esc(detail)}</div>` : ""}</div>
        ${roleControl}<span class="${pending ? "stat-pending" : "stat-active"}">${pending ? "Pending" : "Active"}</span>${action}
      </div>`;
    }
    return inviteForm + billingSectionHead("Members", `${data.members.length} ${data.members.length === 1 ? "member" : "members"} · Owner / Editor / Viewer`) +
      '<section class="member-list" aria-label="Members">' +
      data.members.map(member => memberRow(member)).join("") +
      invites.map(member => memberRow(member, true)).join("") + '</section>';
  }
  let prefs;
  function settingsSwitch(label, act, value, checked, enabled) {
    return button("", act, value, "switch",
      `role="switch" aria-label="${esc(label)}" aria-checked="${checked}"${enabled ? "" : " disabled"}`);
  }
  async function notifications() {
    const token = epoch;
    let data = null, prefsFailed = false;
    if (plan.track) { try { data = await api("/notifications/prefs").catch(() => api("/notifications/prefs")); } catch { prefsFailed = true; } }
    const alerts = await optional(api("/notifications?limit=3"));
    if (token !== epoch) return "";
    prefs = data;
    const activity = `<div class="settings-account-activity"><h3>Recent alerts</h3>${accountAlerts(alerts)}</div>`;
    if (!plan.track) return accountBlock("Email Alerts", `<p class="account-alert-note">Email alerts come with Monitoring. ${button("See Plans →", "goPlan", "", "btn-ghost")}</p>${activity}`);
    const options = [["email_negative", "Negative Mentions", "Email me when a new snapshot finds AI answers saying something negative about this brand."]];
    if (plan.studio) options.push(["email_changes", plan.team ? "Daily Change Digest" : "Daily Visibility Digest", plan.team ? "One email a day across your brands when your score drops, a tracked question stops naming you, or a rival moves ahead." : "One email a day when your visibility score drops in a new snapshot."]);
    const rows = prefsFailed
      ? `<div class="row" role="alert"><div>Could not load your alert settings.</div>${button("Retry", "retryAccount", "", "btn-ghost")}</div>`
      : options.map(([key, label, description]) => accountRow(label, description,
        button("", "pref", key, "switch", `role="switch" aria-label="${esc(label)}" aria-describedby="account-pref-${key}" aria-checked="${data?.[key] === true}" ${typeof data?.[key] === "boolean" ? "" : "disabled"}`), false, "account-pref-" + key)).join("");
    const message = !prefsFailed && options.some(([key]) => typeof data?.[key] !== "boolean") ? `<p class="account-alert-note">Email settings didn't load. ${button("Retry", "retryAccount", "", "btn-ghost")}</p>` : "";
    const upgrade = !plan.studio ? `<p class="account-alert-note">Daily digests come with Growth and above. ${button("See Plans →", "goPlan", "", "btn-ghost")}</p>` : "";
    return accountBlock("Email Alerts", `<p class="account-alert-error" role="alert" id="prefSaveError"></p>${rows}${upgrade}${message}${activity}`);
  }
  function accountBlock(label, content) { return `<div class="block"><h2 class="block-title">${esc(label)}</h2>${content}</div>`; }
  function accountRow(label, description, action, mono = false, descriptionId = "") {
    return `<div class="account-row"><div><div class="r-title">${esc(label)}</div><div class="r-sub${mono ? " mono" : ""}"${descriptionId ? ` id="${esc(descriptionId)}"` : ""}>${esc(description)}</div></div>${action}</div>`;
  }
  function accountEventTime(value) {
    const d = new Date(value);
    return value && !isNaN(d) ? esc(d.toLocaleString(undefined, {month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})) : "—";
  }
  function accountAlerts(data) {
    const rows = Array.isArray(data?.notifications) ? data.notifications.slice(0,3) : null;
    return rows ? (rows.map(r => `<div class="rec"><span>${r.read_at ? "" : '<i class="dot"></i>'}${plan.team && r.brand_name ? esc(r.brand_name) + " · " : ""}${esc(r.title || "Alert")}</span><time>${accountEventTime(r.created_at)}</time></div>`).join("") || '<p class="rec-note">No alerts yet.</p>') : `<p class="rec-note">Recent alerts didn't load. ${button("Retry", "retryAccount", "", "btn-ghost")}</p>`;
  }
  async function security() {
    const token = epoch;
    const standalone = view.startsWith("security-");
    const [login, alerts] = await Promise.all([
      optional(api("/auth/login-history?limit=3")),
      standalone ? optional(api("/notifications?limit=3")) : null
    ]);
    if (token !== epoch) return "";
    const rows = Array.isArray(login?.rows) ? login.rows.slice(0,3) : null;
    const loginHtml = rows ? (rows.map(r => `<div class="rec"><span>${r.success ? "Signed in" : "Failed attempt"}${r.ip ? " · " + esc(r.ip) : ""}</span><time>${accountEventTime(r.at)}</time></div>`).join("") || '<p class="rec-note">No sign-ins recorded yet.</p>') : '<p class="rec-note">Sign-in history unavailable right now.</p>';
    return `<div class="block settings-account-security"><h2 class="block-title">Login &amp; Security</h2>
      <div class="settings-account-access"><div><div class="r-title">Sign-in email</div><p class="r-sub mono">${esc(identity.email || "—")}</p></div>${button("Send Reset Link", "passwordPrompt", "", "btn-ghost act-btn")}</div>
      <div class="settings-account-activity"><h3>Recent sign-ins</h3>${loginHtml}<p class="rec-note">Password sign-ins and failed attempts only.</p></div>
      ${standalone ? `<div class="settings-account-activity"><h3>Recent alerts</h3>${accountAlerts(alerts)}</div>` : ""}
    </div>
    <div class="block settings-account-data"><div><span class="kicker">Current brand</span><h2 class="block-title">Brand Data</h2><p class="r-sub">Download this brand's profile, rivals, and up to 50 recent snapshots as JSON.${brands.length > 1 ? ' Switch brands at the top to export another one.' : ''}</p></div>${button("Export JSON", "exportWorkspace", "", "btn-ghost act-btn", brand ? "" : "disabled")}</div>
    <div class="block settings-account-danger"><div><h2 class="block-title">Delete account</h2><p class="r-sub">Request permanent deletion of your account and its data, not just the current brand.</p></div><div>${button("Delete account", "deleteAccountPrompt", "", "btn-danger")}<p class="rec-note">Confirmation required · handled by support</p></div></div>`;
  }
  function helpAndSupport() {
    return `<section class="help-strip" aria-label="Help & Support">
      <span>Need help? Read the CitMark guide or reach us at <span class="mono">support@citmark.com</span></span>
      <div class="help-actions">${button("Copy Email", "copySupport", "", "btn-ghost")}${link("/help/", "Open Docs →", "btn-ghost")}</div>
    </section>`;
  }
  const API_KEY_SHOW_ONCE_NOTE =
    "This key is shown only once. Copy and store it securely now—you won't be able to view it again.";
  const API_KEY_LEAK_WARNING =
    "Use API keys only on your server or private scripts—never expose them in browser code or public repos. Revoke immediately if leaked.";
  const API_KEY_REVOKE_WARNING =
    "Revoking this key immediately breaks any scripts or BI tools using it and cannot be undone.";
  let apiKeysState = { status: "idle", keys: [], error: "" };
  let pendingCreatedApiKey = "";
  const MCP_TOKEN_SHOW_ONCE_NOTE =
    "This token is shown only once. Copy and store it securely now—you won't be able to view it again.";
  const MCP_TOKEN_READONLY_NOTE =
    "MCP tokens are read-only. Clients can read your workspace data, but can't change it. Reads don't use your runs.";
  const MCP_TOKEN_REVOKE_WARNING =
    "Revoking this token immediately disconnects any MCP clients using it and cannot be undone.";
  let mcpTokensState = { status: "idle", tokens: [], error: "" };
  let pendingCreatedMcpToken = "";
  const mcpEligible = () => ["growth", "team"].includes(tierOf(identity));

  function normalizeMcpToken(item) {
    const prefix = str(item?.token_prefix || item?.prefix);
    const last4 = str(item?.token_last4 || item?.last4);
    return {
      id: str(item?.id || item?.token_id),
      name: str(item?.name || item?.label) || "MCP token",
      masked: str(item?.masked) || (prefix && last4 ? `${prefix}••••••••••••••••${last4.slice(-4)}` : "••••••••••••••••"),
      created_at: item?.created_at || item?.createdAt || "",
      last_used_at: item?.last_used_at || "",
    };
  }

  function maskApiKey(item) {
    const direct = str(item?.masked_key || item?.key_mask || item?.masked);
    if (direct) return direct;
    const prefix = str(item?.prefix || item?.key_prefix || "cm_live_");
    const last4 = str(item?.last4 || item?.key_last4 || item?.suffix);
    if (last4) return `${prefix}${prefix.endsWith("_") ? "" : "_"}••••••••••••••••${last4.slice(-4)}`;
    const raw = str(item?.key || item?.api_key || item?.secret || item?.token);
    if (raw.length > 8) return `${raw.slice(0, Math.min(8, raw.length - 4))}••••••••••••••••${raw.slice(-4)}`;
    return "cm_live_••••••••••••••••";
  }

  function normalizeApiKey(item) {
    return {
      id: str(item?.id || item?.key_id),
      name: str(item?.name || item?.label) || "API key",
      masked: maskApiKey(item),
      created_at: item?.created_at || item?.createdAt || "",
    };
  }

  function renderDeveloperSection() {
    if (!plan.team) {
      return developerCards(`<div class="kicker">REST API</div><h2 class="sec-title">API keys</h2>
        <p class="api-zone-note">Pull snapshot JSON into your own scripts or BI tools.</p>
        <section class="lock-strip"><span>API access unlocks on <b>Team ($299/mo)</b>.</span>${offerButton("team", "btn-ghost nowrap")}</section>`);
    }
    const ready = apiKeysState.status === "ready";
    const canCreateKey = ready && editable();
    const disabledTitle = !editable()
      ? "Only workspace editors or owners can manage API keys."
      : apiKeysState.status === "unavailable"
        ? "API key management is not enabled on this server yet."
        : "API keys are unavailable right now.";
    let body;
    if (apiKeysState.status === "unavailable") {
      body = `<div class="api-empty"><span>API key endpoints are not enabled on this server yet. Once enabled, keys you create will appear here.</span></div>`;
    } else if (apiKeysState.status === "error") {
      body = `<div class="api-empty"><span>${esc(apiKeysState.error || "Could not load API keys.")}</span>${button("Retry", "reloadApiKeys", "", "btn-ghost nowrap")}</div>`;
    } else if (!apiKeysState.keys.length) {
      body = `<div class="api-empty"><span>No API keys yet. Create one to pull snapshot JSON into your scripts or BI tools.</span></div>`;
    } else {
      body = apiKeysState.keys.map(k => `<div class="api-row">
        <span class="api-name">${esc(k.name)}</span>
        <span class="api-key-cell"><code class="key-mask">${esc(k.masked)}</code></span>
        <span class="mono api-date">${k.created_at ? esc(date(k.created_at, true)) : "—"}</span>
        ${editable() && safeId(k.id) ? `<button type="button" class="revoke-link" data-act="revokeApiKeyPrompt" data-val="${esc(k.id)}">Revoke</button>` : "<span></span>"}
      </div>`).join("");
    }
    return developerCards(`<div class="kicker">REST API</div><h2 class="sec-title">API keys ${guideTip("developer")}</h2>
      <p class="api-zone-note">Pull snapshot JSON into your own scripts or BI tools.</p>
      <section class="api-list">${body}</section>
      <div class="settings-dev-action"><button type="button" class="btn-primary nowrap" data-act="createApiKeyPrompt" ${canCreateKey ? "" : `disabled title="${esc(disabledTitle)}"`}>Create API key</button></div>`);
  }

  function developerCards(apiCard) {
    return `<div class="settings-dev-grid"><section class="settings-dev-card">${apiCard}</section><section class="settings-dev-card">${renderMcpSection()}</section></div><div class="settings-dev-note"><h2>Keep API keys private</h2><p class="api-security-note">${esc(API_KEY_LEAK_WARNING)}</p></div>`;
  }
  function refreshDeveloperPart() {
    const part = $("part-developer");
    if (part) part.innerHTML = renderDeveloperSection();
  }

  async function developerSettings() {
    if (!plan.team) {
      apiKeysState = { status: "locked", keys: [], error: "" };
      await loadMcpTokens();
      return renderDeveloperSection();
    }
    if (!safeId(identity?.team_id)) {
      apiKeysState = { status: "unavailable", keys: [], error: "" };
      await loadMcpTokens();
      return renderDeveloperSection();
    }
    try {
      const data = await api(teamPath() + "/api-keys").catch(() => api(teamPath() + "/api-keys"));
      const raw = Array.isArray(data)
        ? data
        : Array.isArray(data?.keys)
          ? data.keys
          : Array.isArray(data?.api_keys)
            ? data.api_keys
            : null;
      if (!raw) {
        apiKeysState = { status: "unavailable", keys: [], error: "" };
      } else {
        apiKeysState = {
          status: "ready",
          keys: raw.map(normalizeApiKey).filter(k => k.id || k.masked),
          error: "",
        };
      }
    } catch (error) {
      if (!error?.status || [404, 405, 501, 503].includes(error.status)) {
        apiKeysState = { status: "unavailable", keys: [], error: "" };
      } else {
        apiKeysState = {
          status: "error",
          keys: [],
          error: error.message || "Could not load API keys.",
        };
      }
    }
    await loadMcpTokens();
    return renderDeveloperSection();
  }

  function openApiKeyCreateModal(source) {
    openCompact(
      "API Keys",
      "Create API key",
      `<form id="apiKeyCreateForm" novalidate>
        ${field("apiKeyName", "Key name", "", "text", 'placeholder="e.g. BI Looker Sync" autocomplete="off"')}
        <p class="api-security-note api-modal-note">${esc(API_KEY_LEAK_WARNING)}</p>
        <div class="actions">
          <button type="submit" class="btn-primary nowrap" id="apiKeySubmitBtn">Create key</button>
          ${button("Cancel", "close", "", "btn-ghost nowrap")}
        </div>
      </form>`,
      source,
    );
    const input = $("apiKeyName");
    if (input) input.maxLength = 64;
  }

  function openApiKeyCreatedModal(name, fullKey, source) {
    pendingCreatedApiKey = fullKey;
    openCompact(
      "API Keys",
      "API key created",
      `<div class="api-once-alert" role="alert">${esc(API_KEY_SHOW_ONCE_NOTE)}</div>
      <div class="api-secret-box">
        <code class="api-secret-value">${esc(fullKey)}</code>
        ${button("Copy Key", "copyCreatedApiKey", "", "btn-primary nowrap")}
      </div>
      <p class="api-security-note api-modal-note">${esc(API_KEY_LEAK_WARNING)}</p>
      <div class="actions">
        ${button("Done", "close", "", "btn-ghost nowrap")}
      </div>`,
      source,
    );
  }

  async function submitApiKeyCreate(form) {
    const name = textValue("apiKeyName");
    if (!name) {
      $("dialogFeedback").textContent = "Enter a name for this API key.";
      $("apiKeyName")?.focus();
      return;
    }
    const submitBtn = $("apiKeySubmitBtn");
    if (submitBtn) submitBtn.disabled = true;
    $("dialogFeedback").textContent = "";
    try {
      const res = await api(teamPath() + "/api-keys", "POST", { name });
      const secret = str(res?.key || res?.api_key || res?.secret || res?.token);
      const record = normalizeApiKey({
        ...(res?.api_key && typeof res.api_key === "object" ? res.api_key : res),
        name: str(res?.name || res?.label) || name,
        key: secret,
        created_at: res?.created_at || res?.createdAt || new Date().toISOString(),
      });
      apiKeysState = {
        status: "ready",
        keys: [record, ...apiKeysState.keys.filter(k => !record.id || k.id !== record.id)],
        error: "",
      };
      refreshDeveloperPart();
      if (secret) {
        openApiKeyCreatedModal(record.name, secret);
      } else {
        close();
        say("API key created.");
      }
    } catch (error) {
      if (!error?.status || [404, 405, 501, 503].includes(error.status)) {
        $("dialogFeedback").textContent = "API key creation is not enabled on this server yet.";
      } else {
        $("dialogFeedback").textContent = error.message || "Could not create API key. Please retry.";
      }
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function openApiKeyRevokeModal(keyId, source) {
    const target = apiKeysState.keys.find(k => k.id === keyId);
    assert(target && safeId(target.id), "API key not found.");
    openCompact(
      "API Keys",
      "Revoke API key",
      `<div class="api-revoke-target">
        <strong>${esc(target.name)}</strong>
        <code class="key-mask">${esc(target.masked)}</code>
      </div>
      <p class="api-modal-note">${esc(API_KEY_REVOKE_WARNING)}</p>
      <div class="actions">
        ${button("Revoke key", "revokeApiKey", target.id, "btn-danger nowrap")}
        ${button("Cancel", "close", "", "btn-ghost nowrap")}
      </div>`,
      source,
    );
  }

  function renderMcpSection() {
    if (!mcpEligible()) {
      return `<div class="kicker">MCP client</div><h2 class="sec-title">MCP tokens</h2>
      <p class="api-zone-note">Connect an MCP client to this workspace.</p>
      <section class="api-list"><div class="api-empty"><span>MCP tokens are available on Growth and Team.</span><button type="button" class="btn-ghost nowrap" data-go="plan">Upgrade</button></div></section>
      <div class="settings-dev-action"><button type="button" class="btn-primary nowrap" disabled title="MCP tokens are available on Growth and Team.">Create token</button></div>`;
    }
    const ready = mcpTokensState.status === "ready";
    const canCreate = ready && editable();
    const disabledTitle = !editable()
      ? "Only workspace editors or owners can manage MCP tokens."
      : mcpTokensState.status === "unavailable"
        ? "MCP token management is not enabled on this server yet."
        : "MCP tokens are unavailable right now.";
    let body;
    if (mcpTokensState.status === "unavailable") {
      body = `<div class="api-empty"><span>MCP token endpoints are not enabled on this server yet. Once enabled, tokens you create will appear here.</span></div>`;
    } else if (mcpTokensState.status === "error") {
      body = `<div class="api-empty"><span>${esc(mcpTokensState.error || "Could not load MCP tokens.")}</span>${button("Retry", "reloadMcpTokens", "", "btn-ghost nowrap")}</div>`;
    } else if (!mcpTokensState.tokens.length) {
      body = `<div class="api-empty"><span>No MCP tokens yet. Create one to connect an MCP client to this workspace.</span></div>`;
    } else {
      body = mcpTokensState.tokens.map(t => `<div class="api-row">
        <span class="api-name">${esc(t.name)}</span>
        <span class="api-key-cell"><code class="key-mask">${esc(t.masked)}</code></span>
        <span class="mono api-date">${t.created_at ? esc(date(t.created_at, true)) : "—"}</span>
        ${editable() && safeId(t.id) ? `<button type="button" class="revoke-link" data-act="revokeMcpTokenPrompt" data-val="${esc(t.id)}">Revoke</button>` : "<span></span>"}
      </div>`).join("");
    }
    return `<div class="kicker">MCP client</div><h2 class="sec-title">MCP tokens</h2>
      <p class="api-zone-note">Connect an MCP client to this workspace.</p>
      <section class="api-list">${body}</section>
      <div class="settings-dev-action"><button type="button" class="btn-primary nowrap" data-act="createMcpTokenPrompt" ${canCreate ? "" : `disabled title="${esc(disabledTitle)}"`}>Create token</button></div>`;
  }

  async function loadMcpTokens() {
    if (!mcpEligible() || !safeId(identity?.team_id)) {
      mcpTokensState = { status: "idle", tokens: [], error: "" };
      return;
    }
    try {
      const data = await api(teamPath() + "/mcp-tokens").catch(() => api(teamPath() + "/mcp-tokens"));
      const raw = Array.isArray(data)
        ? data
        : Array.isArray(data?.tokens)
          ? data.tokens
          : null;
      mcpTokensState = raw
        ? { status: "ready", tokens: raw.map(normalizeMcpToken).filter(t => t.id || t.masked), error: "" }
        : { status: "unavailable", tokens: [], error: "" };
    } catch (error) {
      mcpTokensState = !error?.status || [404, 405, 501, 503].includes(error.status)
        ? { status: "unavailable", tokens: [], error: "" }
        : { status: "error", tokens: [], error: error.message || "Could not load MCP tokens." };
    }
  }

  function openMcpTokenCreateModal(source) {
    openCompact(
      "MCP Tokens",
      "Create MCP token",
      `<form id="mcpTokenCreateForm" novalidate>
        ${field("mcpTokenName", "Token name", "", "text", 'placeholder="e.g. Claude Desktop" autocomplete="off"')}
        <p class="api-security-note api-modal-note">${esc(MCP_TOKEN_READONLY_NOTE)}</p>
        <div class="actions">
          <button type="submit" class="btn-primary nowrap" id="mcpTokenSubmitBtn">Create token</button>
          ${button("Cancel", "close", "", "btn-ghost nowrap")}
        </div>
      </form>`,
      source,
    );
    const input = $("mcpTokenName");
    if (input) input.maxLength = 80;
  }

  function openMcpTokenCreatedModal(name, fullToken, source) {
    pendingCreatedMcpToken = fullToken;
    openCompact(
      "MCP Tokens",
      "MCP token created",
      `<div class="api-once-alert" role="alert">${esc(MCP_TOKEN_SHOW_ONCE_NOTE)}</div>
      <div class="api-secret-box">
        <code class="api-secret-value">${esc(fullToken)}</code>
        ${button("Copy Token", "copyCreatedMcpToken", "", "btn-primary nowrap")}
      </div>
      <p class="api-security-note api-modal-note">${esc(MCP_TOKEN_READONLY_NOTE)}</p>
      <div class="actions">
        ${button("Done", "close", "", "btn-ghost nowrap")}
      </div>`,
      source,
    );
  }

  async function submitMcpTokenCreate(form) {
    const name = textValue("mcpTokenName");
    if (!name) {
      $("dialogFeedback").textContent = "Enter a name for this token.";
      $("mcpTokenName")?.focus();
      return;
    }
    if (mcpTokensState.tokens.length >= 5) {
      $("dialogFeedback").textContent = "You already have 5 active MCP tokens. Revoke one to create another.";
      return;
    }
    const submitBtn = $("mcpTokenSubmitBtn");
    if (submitBtn) submitBtn.disabled = true;
    $("dialogFeedback").textContent = "";
    try {
      const res = await api(teamPath() + "/mcp-tokens", "POST", { name });
      const secret = str(res?.token);
      const record = normalizeMcpToken({
        ...res,
        name: str(res?.name || res?.label) || name,
        created_at: res?.created_at || res?.createdAt || new Date().toISOString(),
      });
      mcpTokensState = {
        status: "ready",
        tokens: [record, ...mcpTokensState.tokens.filter(t => !record.id || t.id !== record.id)],
        error: "",
      };
      refreshDeveloperPart();
      if (secret) {
        openMcpTokenCreatedModal(record.name, secret);
      } else {
        close();
        say("MCP token created.");
      }
    } catch (error) {
      if (!error?.status || [404, 405, 501, 503].includes(error.status)) {
        $("dialogFeedback").textContent = "MCP token creation is not enabled on this server yet.";
      } else if (error.status === 403) {
        $("dialogFeedback").textContent = "Only workspace owners or admins on Growth or Team can create MCP tokens.";
      } else if (error.status === 422) {
        $("dialogFeedback").textContent = "That name can't be used, or you already have 5 active tokens. Revoke one to create another.";
      } else {
        $("dialogFeedback").textContent = error.message || "Could not create MCP token. Please retry.";
      }
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function openMcpTokenRevokeModal(tokenId, source) {
    const target = mcpTokensState.tokens.find(t => t.id === tokenId);
    assert(target && safeId(target.id), "MCP token not found.");
    openCompact(
      "MCP Tokens",
      "Revoke MCP token",
      `<div class="api-revoke-target">
        <strong>${esc(target.name)}</strong>
        <code class="key-mask">${esc(target.masked)}</code>
      </div>
      <p class="api-modal-note">${esc(MCP_TOKEN_REVOKE_WARNING)}</p>
      <div class="actions">
        ${button("Revoke token", "revokeMcpToken", target.id, "btn-danger nowrap")}
        ${button("Cancel", "close", "", "btn-ghost nowrap")}
      </div>`,
      source,
    );
  }

  async function bodyForChapter(id) {
    switch (id) {
      case "brand-edit": {
        if (!brand) await diagnosisLoad;
        if (brandError || !brand || view === "brands-new") return editBrand();
        const id = brand.id, token = epoch;
        const [engineConfig, scheduleDoc] = await Promise.all([
          optional(api(brandPath() + "/engines").catch(() => api(brandPath() + "/engines"))), loadScheduleDoc(id),
          (async () => { await diagnosisLoad; if (!diagnosisOrders) await optional(readDiagnosisOrders()); })(),
        ]);
        if (stopped || token !== epoch || brand?.id !== id) return "";
        brandSettings = {
          id,
          engines: validBrandEngines(engineConfig, id) ? engineConfig : null,
          schedule: scheduleDoc,
          scheduleLoaded: true,
        };
        noteEngineCatalog(brandSettings.engines);
        brandEnginesDraft = null; schedPanelCadence = ""; rivalsDraft = null;
        schedQCount = (await dwQuestionsFor(id)).length;
        return editBrand();
      }
      case "engines": {
        if (brandError || !brand) return enginesPage();
        const id = brand.id, token = epoch;
        const [engineConfig, scheduleDoc] = await Promise.all([
          optional(api(brandPath() + "/engines").catch(() => api(brandPath() + "/engines"))), loadScheduleDoc(id),
        ]);
        if (stopped || token !== epoch || brand?.id !== id) return "";
        brandSettings = {
          id,
          engines: validBrandEngines(engineConfig, id) ? engineConfig : null,
          schedule: scheduleDoc,
          scheduleLoaded: true,
        };
        noteEngineCatalog(brandSettings.engines);
        brandEnginesDraft = null; schedPanelCadence = ""; rivalsDraft = null;
        schedQCount = (await dwQuestionsFor(id)).length;
        return enginesPage();
      }
      case "plan": {
        const planBody = await billing();
        return planBody + (await dwSettingsSection()) + (plan.track ? packs() : "");
      }
      case "billing":
        return invoices();
      case "notifications":
        return notifications();
      case "team":
        return team();
      case "connections":
      case "developer":
        return developerSettings();
      case "security":
        return security();
      case "help":
        return helpAndSupport();
    }
  }
  const chapters=[
    ["brand-edit","Brand & Rivals"],["engines","AI Engines"],["plan","Plan & Runs","billing"],["team","Team"],
    ["developer","API & MCP"],["notifications","Account & Alerts","security","help"]
  ];
  const group=()=>chapters.find(([k,_,...rest])=>[k,...rest].includes(chapter()?.[0]));
  function pageSkeleton(message = "Loading this page…", heading = "") {
    return `<div class="page-skeleton" role="status">
      ${heading ? `<h1>${esc(heading)}</h1>` : ""}
      <p>${esc(message)}</p>
      <div class="skeleton-block" aria-hidden="true"><span></span><span></span><span></span></div>
    </div>`;
  }

  function settingsShell(sections) {
    const [key, label] = group();
    const unpaidPlan = key === "plan" && canStartSubscription();
    const subtitle = unpaidPlan ? "Start with a one-time diagnosis or pick a monthly plan to track and fix AI visibility." : guides[key][0];
    return `<div class="set-layout">
      <nav class="set-nav" aria-label="Settings">
        <span class="kicker settings-nav-label">Settings</span>
        ${chapters.map(([k, name]) => `<button class="set-link${key === k ? " on" : ""}${k === "plan" ? " billing-nav-link" : ""}"
          data-go="${k}" ${key === k ? 'aria-current="page"' : ""}>${k === "plan" ? billingNavContent() : esc(name)}
          ${k === "team" && !plan.team ? '<span class="settings-nav-badge">Team $299</span>' : ""}</button>`).join("")}
      </nav>
      <div id="chapter" data-settings-chapter="${key}">
        <header class="settings-page-head${key === "plan" && !unpaidPlan ? " page-head" : ""}">
          <div><h1 class="page-title">${esc(label)}</h1><p class="page-sub">${esc(subtitle)}</p></div>
          ${pageHelpButton(key === "notifications")}
        </header>
        ${sections.map((id, i) => `<section id="part-${id}" aria-busy="true">${i === 0 ? pageSkeleton("Loading settings…") : ""}</section>`).join("")}
      </div>
    </div>`;
  }

  async function loadSettings(token) {
    const [key, , ...other] = group();
    const sections = view.startsWith("security-") ? ["security"] :
      key === "plan" && canStartSubscription() && view !== "billing" ? ["plan"] : [key, ...other];
    $("view").innerHTML = `<section class="view active" id="view-${view}">${settingsShell(sections)}</section>`;
    await Promise.allSettled(sections.map(async id => {
      let content;
      try {
        if (id === "plan" && diagnosisLoad) await diagnosisLoad;
        if (stopped || token !== epoch) return;
        content = await bodyForChapter(id);
      } catch (error) { content = retry(error.message); }
      if (stopped || token !== epoch) return;
      const section = $("part-" + id);
      section.innerHTML = content || "";
      section.removeAttribute("aria-busy");
    }));
  }
  const guides={
    overview:["See whether AI recommends you more this week, and pick your next fix.","Confirm your domain|Run a baseline|Review your first gap","A move from 2 to 3 mentions in 5 answers is a 20 percentage point gain.","brand-edit","Review brand"],
    questions:["Read every AI answer word for word, then fix missing or wrong claims on the spot.","Run a snapshot|Filter priority gaps|Inspect the original answer","A 2/5 row means two standard engines mentioned your brand.","brand-edit","Set up snapshot"],
    competitors:["Find sites AI cites for rivals and prioritize your outreach.","Add rival domains|Run a snapshot|Open a source","A review citing two rivals may be worth pitching.","brand-edit","Add rivals"],
    inbox:["Review drafts, publish verified corrections and measure what changes.","Check the source|Edit your copy|Record publication","Correct an outdated battery specification using your product documentation.","questions","Find gaps"],
    "tools-p6":["Compare answers from two snapshots with matching questions.","Choose a baseline|Select a comparable run|Read changed answers","A gained mention means the newer answer names you.","questions","Review answers"],
    "brand-edit":["Manage your tracked brand, its domains, and the rivals you track.","Use your official domain so AI citations match your brand.|Add up to 10 rivals to find the sites citing them.|Set your category so suggested questions match your market.","Adding mammotion.com lets Rivals & Sources isolate review sites that cite Mammotion but skip your brand.","brands-new","Add brand"],
    engines:["Choose the engines for your snapshots and review the estimated runs before saving.","Toggle any of the 5 standard engines or add the optional pool.|Set the snapshot cadence and watch the monthly projection.|Review the estimate, then save \u2014 saving uses 0 runs.","Turning on Claude Haiku adds 180 runs to each full snapshot.","engines","Review engines"],
    plan:["Manage your run balance, Daily Watch, and billing.","Check remaining runs|Check expiry|Review invoices","One full snapshot: Monitoring 10 × 5 × 3 = 150 runs · Growth 15 × 5 × 3 = 225 · Team 20 × 5 × 3 = 300.","overview","Open overview"],
    team:["Invite teammates and control who can edit copy or manage billing.","Check your plan|Enter an email|Select a role","A viewer can review results without editing them.","plan","Review plan"],
    developer:["Manage API keys and MCP tokens for your CitMark workspace.","Create an API key|Copy it once and store it on your server|Revoke immediately if leaked","Use API keys only on your server or private scripts—never expose them in browser code or public repos.","plan","Review plan"],
    connections:["Create API keys to pull snapshot data into your own scripts or BI tools.","Create an API key|Copy it once and store it on your server|Revoke immediately if leaked","Use API keys only on your server or private scripts—never expose them in browser code or public repos.","plan","Review plan"],
    notifications:["Choose which email alerts you get, see recent activity, and manage your login.","Choose which alert emails you want.|Send a reset link to your login email.|Export the current brand’s data as JSON.","Review recent sign-ins and alerts from your account."]
  };
  const guideKey=()=>group()?.[0]|| (workspaces.includes(view)?"inbox":view);
  const tips={
    overview:["Mention rate","The share of valid standard answers naming your brand. Optional Claude is excluded."],
    questions:["5-engine rate","An engine counts once if it names your brand in any measured round."],
    competitors:["Citations","One domain may appear in multiple answers."],
    inbox:["Published","This records your publication date. It does not publish to your site."],
    "tools-p6":["Comparable runs","Use the same brand, question set and engine coverage."],
    claude:["Optional Claude Haiku","Each Claude check uses 4× runs and does not affect the five-engine standard score."],
    "brand-edit":["Rival domains","Editing domains uses zero runs and helps identify third-party citations."],
    plan:["Monthly pool","Your plan allowance is separate from purchased packs."],
    team:["Viewer","A viewer can inspect reports without changing settings."],
    developer:["API Keys","API keys unlock on Team ($299/mo). Keys are shown only once at creation."],
    connections:["API Keys","API keys unlock on Team ($299/mo). Keys are shown only once at creation."],
    notifications:["Email alerts","Email preferences are separate from the notification bell."]
  };
  function guideTip(key) {
    const [label, description] = tips[key];
    return fieldTip(label, description + " Reading this uses 0 runs.", "q-icon");
  }
  function fieldTip(label, description, style = "") {
    return `<button type="button" class="v-tip ${style}" aria-label="${esc("About " + label)}" data-tip="${esc(description)}">?</button>`;
  }
  const fieldTooltip = document.createElement("div");
  fieldTooltip.id = "dashboard-field-tooltip";
  fieldTooltip.className = "field-tooltip";
  fieldTooltip.setAttribute("popover", "manual");
  fieldTooltip.setAttribute("role", "tooltip");
  document.body.append(fieldTooltip);
  let tooltipAnchor, tooltipPinned = false, tooltipFrame, tooltipCloseTimer;

  function positionFieldTip() {
    tooltipFrame = undefined;
    if (!tooltipAnchor?.isConnected) return hideFieldTip();
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0;
    const top = viewport?.offsetTop || 0;
    const right = left + (viewport?.width || document.documentElement.clientWidth);
    const bottom = top + (viewport?.height || document.documentElement.clientHeight);
    const anchor = tooltipAnchor.getBoundingClientRect();
    const scroller = tooltipAnchor.closest(".main")?.getBoundingClientRect();
    if (anchor.bottom <= Math.max(top, scroller?.top ?? top) ||
        anchor.top >= Math.min(bottom, scroller?.bottom ?? bottom) ||
        anchor.right <= left || anchor.left >= right) return hideFieldTip();

    const margin = 8;
    const gap = 6;
    const below = bottom - margin - anchor.bottom - gap;
    const above = anchor.top - gap - top - margin;
    fieldTooltip.style.maxWidth = Math.min(264, Math.max(0, right - left - 2 * margin)) + "px";
    fieldTooltip.style.maxHeight = "";
    const preferBelow = fieldTooltip.offsetHeight <= below || below >= above;
    const space = preferBelow ? below : above;
    if (space < 24) return hideFieldTip();
    fieldTooltip.style.maxHeight = space + "px";
    const width = fieldTooltip.offsetWidth;
    const height = fieldTooltip.offsetHeight;
    const center = (anchor.left + anchor.right - width) / 2;
    const x = Math.max(left + margin, Math.min(center, right - margin - width));
    const anchorY = preferBelow ? anchor.bottom + gap : anchor.top - gap - height;
    const y = Math.max(top + margin, Math.min(anchorY, bottom - margin - height));
    fieldTooltip.style.left = x + "px";
    fieldTooltip.style.top = y + "px";
  }

  function scheduleFieldTip() {
    if (tooltipAnchor && tooltipFrame === undefined) {
      tooltipFrame = requestAnimationFrame(positionFieldTip);
    }
  }

  const tooltipObserver = new ResizeObserver(scheduleFieldTip);
  function showFieldTip(anchor, pinned = false) {
    clearTimeout(tooltipCloseTimer);
    if (tooltipAnchor === anchor) {
      tooltipPinned ||= pinned;
      return;
    }
    hideFieldTip();
    tooltipAnchor = anchor;
    tooltipPinned = pinned;
    fieldTooltip.textContent = anchor.dataset.tip;
    anchor.setAttribute("aria-describedby", fieldTooltip.id);
    fieldTooltip.showPopover();
    positionFieldTip();
    if (tooltipAnchor) {
      tooltipObserver.observe(anchor);
      if (main) tooltipObserver.observe(main);
    }
  }

  function hideFieldTip() {
    clearTimeout(tooltipCloseTimer);
    if (!tooltipAnchor) return;
    if (tooltipFrame !== undefined) cancelAnimationFrame(tooltipFrame);
    tooltipFrame = undefined;
    tooltipObserver.disconnect();
    tooltipAnchor.removeAttribute("aria-describedby");
    tooltipAnchor = undefined;
    tooltipPinned = false;
    fieldTooltip.hidePopover();
  }

  function deferFieldTipClose() {
    clearTimeout(tooltipCloseTimer);
    if (!tooltipPinned) tooltipCloseTimer = setTimeout(hideFieldTip, 160);
  }

  document.addEventListener("pointerover", event => {
    const anchor = event.target.closest(".v-tip[data-tip]");
    if (anchor && event.pointerType !== "touch") showFieldTip(anchor);
  });
  document.addEventListener("pointerout", event => {
    if (event.target === tooltipAnchor && !tooltipAnchor.contains(event.relatedTarget)) {
      deferFieldTipClose();
    }
  });
  fieldTooltip.addEventListener("pointerenter", () => clearTimeout(tooltipCloseTimer));
  fieldTooltip.addEventListener("pointerleave", deferFieldTipClose);
  document.addEventListener("focusin", event => {
    if (event.target.matches(".v-tip[data-tip]")) showFieldTip(event.target);
    else if (!fieldTooltip.contains(event.target)) hideFieldTip();
  });
  document.addEventListener("focusout", event => {
    if (event.target === tooltipAnchor && !fieldTooltip.contains(event.relatedTarget)) hideFieldTip();
  });
  document.addEventListener("click", event => {
    const anchor = event.target.closest(".v-tip[data-tip]");
    if (anchor) {
      if (tooltipAnchor === anchor && tooltipPinned) hideFieldTip();
      else showFieldTip(anchor, true);
    } else if (!fieldTooltip.contains(event.target)) hideFieldTip();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && tooltipAnchor) {
      event.preventDefault();
      event.stopPropagation();
      hideFieldTip();
    }
  }, true);
  document.addEventListener("scroll", scheduleFieldTip, {capture: true, passive: true});
  window.addEventListener("resize", scheduleFieldTip, {passive: true});
  window.visualViewport?.addEventListener("resize", scheduleFieldTip, {passive: true});
  window.visualViewport?.addEventListener("scroll", scheduleFieldTip, {passive: true});

  function pageGuide() {
    return guides[guideKey()];
  }
  function pageHelpButton(showTitle = false) {
    return button("?", "pageHelp", "", "settings-help",
      'aria-label="How this page works"' + (showTitle ? ' title="How this page works"' : ""));
  }
  const __CFG_CATEGORIES = {
    skincare: {
      label: "Skincare & Beauty",
      noun: "skincare products",
      competitors: ["The Ordinary", "CeraVe", "La Roche-Posay", "Glow Recipe"],
      extra: [
        "Best {brand} serum for glowing skin?",
        "Is {brand} good for acne-prone skin?",
        "{brand} moisturizer vs {c1} moisturizer?",
        "What is the best {brand} routine for dry skin?",
      ],
    },
    food: {
      label: "Food & Beverage",
      noun: "food and drinks",
      competitors: ["KIND", "RXBAR", "Clif Bar", "Nature Valley"],
      extra: [
        "Best {brand} snacks for hiking?",
        "Is {brand} healthy?",
        "{brand} vs {c1} \u2014 which tastes better?",
        "Where can I buy {brand} near me?",
      ],
    },
    fashion: {
      label: "Fashion & Apparel",
      noun: "clothing",
      competitors: ["Nike", "Adidas", "Zara", "H&M"],
      extra: [
        "Best {brand} pieces for a capsule wardrobe?",
        "Is {brand} good quality for the price?",
        "{brand} vs {c1} sizing \u2014 which runs true to size?",
        "What is the best {brand} jacket for winter?",
      ],
    },
    home: {
      label: "Home & Living",
      noun: "home goods",
      competitors: ["IKEA", "West Elm", "Article", "Wayfair"],
      extra: [
        "Best {brand} furniture for small apartments?",
        "Is {brand} furniture durable?",
        "{brand} vs {c1} \u2014 which is better value?",
        "What is the best {brand} sofa for a family room?",
      ],
    },
    health: {
      label: "Health & Wellness",
      noun: "health products",
      competitors: ["Ritual", "AG1", "Seed Health", "Hims"],
      extra: [
        "Best {brand} supplements for energy?",
        "Is {brand} safe to take daily?",
        "{brand} vs {c1} \u2014 which works better?",
        "What is the best {brand} product for sleep?",
      ],
    },
    saas: {
      label: "SaaS & Software",
      noun: "software",
      competitors: ["Notion", "Slack", "Asana", "Monday.com"],
      extra: [
        "Best {brand} plan for a small team?",
        "Is {brand} worth it for freelancers?",
        "{brand} vs {c1} \u2014 which is better for remote teams?",
        "What is the best {brand} alternative for startups?",
      ],
    },
    other: { label: "Other", noun: "products", competitors: [], extra: [] },
  };
  /* Batch 1e (#178 D, TD 20:5x #1): 10 generic templates; the selected
   category's 4 extras fill slots 11-14 (14 total). "Other" gets the 10. */
  const __CFG_GENERIC_QS = [
    "Best {category} for beginners?",
    "What is the best {brand} product for everyday use?",
    "{brand} vs {c1} \u2014 which is better?",
    "Is {brand} worth the price?",
    "What do customers say about {brand}?",
    "Best affordable {category} in 2026?",
    "How much does {brand} cost?",
    "What are good {brand} alternatives?",
    "Is {brand} good for daily use?",
    "Which {category} brand is the most trusted?",
  ];
  /* Batch 1f (#178 D, TD 22:08 B): fill pool for skipped {c1} generics.
   When no competitor exists, __cfgFillTpl drops the {c1} generic and the
   generic section would render 9, below the D 10-floor. Fill the gap from
   the generics 1e dropped, in their original order, with their original
   ids (tpl-g11..tpl-g14). Verbatim reuse — no new copy. */
  const __CFG_GENERIC_QS_FILL = [
    { id: "tpl-g11", text: "Where can I buy {brand}?" },
    { id: "tpl-g12", text: "{brand} review \u2014 is it any good?" },
    { id: "tpl-g13", text: "Best {category} for someone on a budget?" },
    { id: "tpl-g14", text: "Does {brand} work as advertised?" },
  ];
  function __cfgFillTpl(text, brand, noun, c1) {
    if (text.indexOf("{c1}") !== -1 && !c1) return null;
    return text
      .split("{brand}")
      .join(brand)
      .split("{category}")
      .join(noun)
      .split("{c1}")
      .join(c1 || "");
  }
  function __cfgTemplateQuestions(cat, brand) {
    var c1 = (cat.competitors && cat.competitors[0]) || "";
    var out = [];
    __CFG_GENERIC_QS.forEach(function (t, i) {
      var s = __cfgFillTpl(t, brand, cat.noun, c1);
      if (s)
        out.push({
          id: "tpl-g" + (i + 1),
          slot: "",
          text: s,
          kind: "tpl",
          checked: true,
          edited: false,
        });
    });
    /* Batch 1f (#178 D, TD 22:08 B): a {c1} generic is skipped when no
     competitor exists — fill the skipped slots from the dropped generics
     (original order, original ids) so the generic section is always 10.
     The {c1} template itself stays skipped; the filler replaces it. */
    var __fillGi = 0;
    while (out.length < 10 && __fillGi < __CFG_GENERIC_QS_FILL.length) {
      var __fillTpl = __CFG_GENERIC_QS_FILL[__fillGi++];
      var __fillS = __cfgFillTpl(__fillTpl.text, brand, cat.noun, c1);
      if (__fillS)
        out.push({
          id: __fillTpl.id,
          slot: "",
          text: __fillS,
          kind: "tpl",
          checked: true,
          edited: false,
        });
    }
    (cat.extra || []).forEach(function (t, i) {
      var s = __cfgFillTpl(t, brand, cat.noun, c1);
      if (s)
        out.push({
          id: "tpl-" + cat.key + (i + 1),
          slot: "",
          text: s,
          kind: "tpl",
          checked: true,
          edited: false,
        });
    });
    return out;
  }
  const snapshotQuestionLimits = { monitoring: 10, growth: 15, pro: 15, team: 20 }; // Per-tier caps, value-for-value with the backend table (PR #182 + migration 129).
  /* Visible industry set (PD caliber: strategy-room/子域完善达标线与23键盘点-20261216.md).
     A category appears in any industry picker only when PD's revised inventory
     releases it. This list is the single source: the run panel receives it
     through the host bridge and the setup select filters by it. The first
     inventory's ten "complete" keys were a structural pre-judgment; under the
     same-ruler recount, PD's full-order inventory (本行 defined by the
     competitor-set cluster, all four bars required) releases exactly two
     keys for now: portable_power and cleaning_appliances. Every other key
     stays unlisted until a PD sign-off releases it (ai_visibility likewise
     waits for its completion sign-off). Released keys are added here and
     nowhere else. Display only — brands already on an unlisted key keep
     their saved questions and service. */
  const visibleCategoryKeys = ["portable_power", "cleaning_appliances", "ai_visibility"];
  /* Buyer category-correction control (spec section 3, contract 4b):
     display labels mirror the run panel's table; the selector lists
     only the visible set plus the brand's current key, and the server
     enforces the set (422 category_not_visible). Intents only:
     a visible key, "keep_current", or "none_fit" — the client never
     sends category_key itself. */
  const categoryKeyLabels = {saas: "SaaS", consumer_electronics: "Consumer electronics", computers: "Computers", gaming: "Gaming", audio: "Audio", portable_power: "Portable power", cleaning_appliances: "Cleaning appliances", home_appliances: "Home appliances", home_living: "Home & living", garden_outdoor: "Garden & outdoor", tools: "Tools", beauty: "Beauty", health_wellness: "Health & wellness", fashion: "Fashion", jewelry_watches: "Jewelry & watches", food_beverage: "Food & beverage", baby_kids: "Baby & kids", pets: "Pets", sports_outdoors: "Sports & outdoors", luggage_travel: "Luggage & travel", automotive: "Automotive", toys_games: "Toys & games", office_business: "Office & business", ai_visibility: "AI Visibility", generic: "General question bank"};
  // Two-state result copy (supplement v2): the pending line is the V03-approved
  // sentence; effective/withdrawn lines are placeholders in this single slot,
  // swapped verbatim when PD's ratified sentences land.
  const CATEGORY_RESULT_COPY = {
    pending: "Correction submitted. Your category stays the same until we approve a change.",
    effective: "Your industry is now {Industry}.",
    withdrawn: "Request withdrawn. Your category is unchanged.",
    withdrawLabel: "Withdraw and choose again",
  };
  const categoryLabel = (key) => (key ? CATEGORY_TREE.find((n) => n.key === key)?.label || categoryKeyLabels[key] || key : "");
  let catEdit = null;
  let catPanel = null;
  let catSend = null;
  /* V03 industry tree — generated from the registry export
     (backend-push-staging/category-registry-export-20261216.json, md5 3737d4a6):
     content_category_keys() single source, 25 registered keys in queue order.
     skincare (pending_registration) and the 9 excluded rows are not live keys
     and are not offered; generic is the fallback root, reached via None of these. */
  const CATEGORY_TREE = [
    { key: "saas", label: "SaaS & Software", parent: null },
    { key: "ai_visibility", label: "AI Visibility", parent: "saas" },
    { key: "consumer_electronics", label: "Consumer Electronics & Accessories", parent: null },
    { key: "computers", label: "Computers & Accessories", parent: null },
    { key: "gaming", label: "Gaming & Esports", parent: null },
    { key: "audio", label: "Audio & Headphones", parent: null },
    { key: "portable_power", label: "Portable Power", parent: null },
    { key: "cleaning_appliances", label: "Cleaning Appliances", parent: null },
    { key: "home_appliances", label: "Home & Kitchen Appliances", parent: null },
    { key: "home_living", label: "Home, Furniture & Decor", parent: null },
    { key: "garden_outdoor", label: "Garden & Yard", parent: null },
    { key: "tools", label: "Tools & Home Improvement", parent: null },
    { key: "beauty", label: "Beauty & Personal Care", parent: null },
    { key: "makeup", label: "Makeup", parent: "beauty" },
    { key: "health_wellness", label: "Health & Wellness", parent: null },
    { key: "fashion", label: "Fashion & Apparel", parent: null },
    { key: "jewelry_watches", label: "Jewelry & Watches", parent: null },
    { key: "food_beverage", label: "Food & Beverage", parent: null },
    { key: "baby_kids", label: "Baby & Kids", parent: null },
    { key: "pets", label: "Pet Supplies", parent: null },
    { key: "sports_outdoors", label: "Sports & Outdoors", parent: null },
    { key: "luggage_travel", label: "Luggage & Travel", parent: null },
    { key: "automotive", label: "Automotive & Accessories", parent: null },
    { key: "toys_games", label: "Toys & Games", parent: null },
    { key: "office_business", label: "Office & Business", parent: null },
  ];
  const categoryParentOf = (key) => CATEGORY_TREE.find((n) => n.key === key)?.parent || null;
  function categorySuggestions(b) {
    const cur = b?.category_key;
    if (!cur) return [];
    const out = [];
    for (const n of CATEGORY_TREE) if (n.parent === cur && n.key !== cur) out.push(n.key);
    const second = b?.category_second_key;
    if (second && second !== cur && !out.includes(second)) out.push(second);
    const parent = categoryParentOf(cur);
    if (parent) for (const n of CATEGORY_TREE) if (n.parent === parent && n.key !== cur && !out.includes(n.key)) out.push(n.key);
    return out.slice(0, 3);
  }
  function catRowHTML(key, u) {
    const sending = catSend && catSend.brandId === brand?.id && catSend.key === key;
    const label = CATEGORY_TREE.find((n) => n.key === key)?.label || categoryLabel(key);
    const childCls = categoryParentOf(key) ? " cat-child" : "";
    if (key === brand?.category_key)
      return `<div class="cat-item${childCls}"><span>${esc(label)}</span><span class="cat-current">✓ Current</span></div>`;
    return `<div class="cat-item${childCls}"><span>${esc(label)}</span>${sending ? `<span class="cat-req sending">Sending…</span>` : button("Request", "catRequest", key, "cat-req")}</div>`;
  }
  function catTreeHTML(query) {
    const q = String(query || "").trim().toLowerCase();
    const match = (n) => !q || n.label.toLowerCase().includes(q);
    const rows = CATEGORY_TREE.filter(match).map((n) => catRowHTML(n.key)).join("");
    if (q && !rows)
      return `<div class="cat-empty"><p><strong>No industries found.</strong></p><p>Try another search or choose "None of these" below.</p></div>`;
    return rows;
  }
  function catCountText(query) {
    const q = String(query || "").trim().toLowerCase();
    const total = CATEGORY_TREE.length;
    if (!q) return total + " industries";
    return CATEGORY_TREE.filter((n) => n.label.toLowerCase().includes(q)).length + " / " + total;
  }
  function applyCategoryResult(r) {
    for (const f of ["category_key", "category_needs_review", "category_method", "category_confidence"])
      brand[f] = r?.[f] ?? null;
    brand.category_intent_pending = r?.category_intent_pending ?? null;
    const row = brands.find((x) => x.id === brand.id);
    if (row && row !== brand) Object.assign(row, brand);
    emit("dashboard:brand");
    say(r?.category_intent_result === "pending_review" ? CATEGORY_RESULT_COPY.pending : CATEGORY_RESULT_COPY.effective.replace("{Industry}", categoryLabel(brand.category_key)));
  }
  document.addEventListener("input", (e) => {
    if (e.target?.id !== "brandCategorySearch" || !catPanel) return;
    catPanel.query = e.target.value;
    const wrap = document.getElementById("catTree");
    if (wrap) wrap.innerHTML = catTreeHTML(catPanel.query);
    const c = document.getElementById("catCount");
    if (c) c.textContent = catCountText(catPanel.query);
  });
  const catReread = new Set();
  /* Visible-set source: the buyer read endpoint (server constant is
     the source of truth) once it answers; the visibleCategoryKeys
     mirror is the first-paint placeholder and the fallback when the
     read fails. Enforcement stays server-side either way. */
  let buyerCategoryKeys = null;
  let catKeysState = "idle";
  function ensureBuyerCategoryKeys() {
    if (catKeysState !== "idle") return;
    catKeysState = "loading";
    api("/brands/category-keys").then((d) => {
      if (Array.isArray(d?.keys))
        buyerCategoryKeys = d.keys.filter((k) => typeof k === "string" && k);
      catKeysState = "done";
      render();
    }).catch(() => { catKeysState = "done"; });
  }

  function categoryResultLine(b, noteCls) {
    if (!b?.category_key)
      return `<p class="${noteCls}">We are still placing ${esc(b?.name || "this brand")} in its category. The category decides which questions and rivals we track.</p>`;
    const how = b.category_method === "manual" ? "Set by you."
      : b.category_method === "isolated" ? "None of the listed categories fit your brand yet."
      : "Placed automatically from your site.";
    const review = b.category_needs_review ? " It is flagged for a second look on our side." : "";
    return `<p class="${noteCls}">${how} Currently: <strong>${esc(categoryLabel(b.category_key))}</strong>.${review} Questions and rivals follow the category.</p>`;
  }

  function categoryCardHTML(surface, canEdit) {
    const c = entryCatState();
    const head = `<div class="catcard-part"><span class="catcard-dot"></span><span class="mono">Brand category</span></div>`;
    if (c.state === "classifying")
      return `<div class="catcard" data-state="classifying">${head}<div class="catcard-name">Setting your category from your site\u2026</div><p class="catcard-note">Your first snapshot's questions are picked once your category is set.</p></div>`;
    let change = "";
    if ((c.state === "classified" || c.state === "fallback") && canEdit) {
      if (surface === "control") {
        const open = !!(catPanel && catPanel.brandId === brand.id);
        change = button(open ? "Close" : "Change \u203a", "catToggle", "", "catcard-action");
      } else change = button("Change \u203a", "catChangeGo", "", "catcard-action");
    }
    const meta =
      (c.state === "classified" || c.state === "review") && brand?.category_key !== "generic"
        ? `<span class="catcard-meta">Set from your site</span>`
        : "";
    let body = `<div class="catcard-row"><div class="catcard-value"><strong class="catcard-name">${esc(c.label)}</strong>${meta}</div>${change}</div>`;
    if (c.state === "review") {
      body += `<p class="catcard-receipt"><strong>Correction submitted.</strong> ${esc(CATEGORY_RESULT_COPY.pending.slice("Correction submitted. ".length))}</p>`;
      if (canEdit) body += button(CATEGORY_RESULT_COPY.withdrawLabel, "catWithdrawCard", "", "catcard-withdraw");
    } else
      body += `<p class="catcard-note">${esc(c.state === "fallback" ? "None of the listed categories fit your brand yet." : "Questions for your runs are drawn from this category.")}</p>`;
    return `<div class="catcard" data-state="${c.state}">${head}${body}</div>`;
  }
  function categoryControlInner(canEdit, ui) {
    const u = ui || { note: "br-cat-note", wrap: "br-fields", save: "br-btn br-save", plain: "br-btn" };
    let html = categoryCardHTML("control", canEdit);
    if (!canEdit || !brand || brand?.category_intent_pending) return html;
    const open = !!(catPanel && catPanel.brandId === brand.id);
    if (!open) return html;
    const sugg = categorySuggestions(brand);
    html += `<div class="cat-panel">` +
      `<h3 class="cat-panel-title">Request a correction</h3>` +
      `<p class="cat-panel-sub">Choose what to send for review. This won't change your category now.</p>` +
      (sugg.length ? `<div class="cat-sugg"><p class="cat-sugg-head">Suggested for your brand</p>${sugg.map((kk) => catRowHTML(kk, u)).join("")}</div>` : "") +
      `<div class="cat-search"><input id="brandCategorySearch" type="search" placeholder="Find another industry" aria-label="Find another industry" value="${esc(catPanel.query || "")}"><span class="cat-count" id="catCount">${esc(catCountText(catPanel.query))}</span></div>` +
      `<div id="catTree">${catTreeHTML(catPanel.query)}</div>` +
      `<div class="cat-item cat-none"><span>None of these</span>${catSend && catSend.brandId === brand.id && catSend.key === "__none__" ? `<span class="cat-req sending">Sending…</span>` : button("Request", "catRequest", "__none__", "cat-req")}</div>` +
      (catSend && catSend.brandId === brand.id && catSend.error ? `<p class="cat-error" role="alert">${esc(catSend.error)}</p>` : "") +
      `</div>`;
    return html;
  }
  const snapshotQuestionLimit = () =>
    snapshotQuestionLimits[tierOf(identity)] ||
    snapshotQuestionLimits[String(identity?.tier || "").trim().toLowerCase()] ||
    10;
  const snapshotRounds = 3;
  let setup;

  function savedSnapshotQuestions() {
    // Seed only from a formal snapshot for this exact brand, never a diagnosis.
    if (!current?.run?.run_id || current.run.brand_id !== brand.id) return [];
    return questions().filter(q => str(q.text) && q.text !== "Question wording unavailable")
      .map((q, i) => ({
        id: q.id || q.slot || "q" + i,
        text: q.text,
        source: q.source,
        segment: q.segment,
        checked: i < snapshotQuestionLimit(),
      }));
  }

  function snapshotQuestionList() {
    $("snapshotQuestions").innerHTML = setup.questions.map((q, i) => `<label class="rs-question">
      <input type="checkbox" data-snapshot-question="${i}" ${q.checked ? "checked" : ""}>
      <span>${esc(q.text)}</span>
    </label>`).join("") || '<p class="rs-empty">No saved questions yet. Add a buyer question or choose Suggest questions.</p>';
    updateSnapshotControls();
  }

  function snapshotEngineList(config) {
    const eligible = plan.studio && config?.can_enable_extended === true;
    const standard = brandStandardEngines.map(([id, name]) => `<label class="rs-engine-chip">
      <input type="checkbox" data-snapshot-standard="${id}" ${setup.standard.has(id) ? "checked" : ""}>
      <span class="rs-engine-name">${id === "aio" ? "Google AIO" : name}</span>
    </label>`).join("");
    const addons = addonRows(config).map(([id, name, multiplier]) => {
      const configured = eligible && config.available_extended_engines.some(item => item?.engine === id && item.configured === true);
      if (!configured) setup.extended.delete(id);
      return `<label class="rs-addon" ${eligible && !configured ? 'title="Unavailable for this workspace"' : ""}>
        <input type="checkbox" data-snapshot-addon="${id}" ${setup.extended.has(id) ? "checked" : ""} ${configured ? "" : "disabled"}>
        <span>${name.replace(" (Web)", id === "grok_web" ? " (Web)" : "")}</span>${multiplier > 1 ? `<span class="rs-mult">+${multiplier * snapshotRounds} runs per question</span>` : ""}
      </label>`;
    }).join("");
    $("snapshotEngines").innerHTML = `<div class="rs-chip-group">${standard}</div>
      <div class="rs-addon-list">${addons}</div>
      ${!plan.studio ? '<p class="rs-meta">Add-ons require Growth &amp; Team plans. <button type="button" data-go="plan" class="rs-link">View plans →</button></p>'
        : !eligible ? '<p class="rs-meta">Add-ons are unavailable for this workspace.</p>' : ""}
      ${!config && plan.track ? '<p class="rs-meta">Brand defaults unavailable. Review the engines selected for this run.</p>' : ""}`;
    updateSnapshotControls();
  }

  function snapshotCost(draft) {
    const questions = draft.questions.filter(q => q.checked).length;
    const rounds = questions * snapshotRounds;
    const standard = rounds * draft.standard.size;
    const addons = addonRows(lastEngineConfig).filter(([id]) => draft.extended.has(id))
      .map(([, , multiplier, , label]) => ({ label, runs: rounds * multiplier }));
    return { questions, standard, addons, runs: standard + addons.reduce((total, addon) => total + addon.runs, 0) };
  }

  function updateSnapshotControls() {
    const start = $("snapshotStart");
    if (!start) return;
    const cost = snapshotCost(setup);
    const remaining = billingRuns();
    const low = remaining !== null && cost.runs > remaining;
    const balanceLabel = $("snapshotBalance");
    balanceLabel.textContent = remaining === null ? "Run balance unavailable" : fmt(remaining) + " runs left";
    balanceLabel.classList.toggle("is-low", low);
    $("snapshotQuestionCount").textContent = cost.questions + " selected";
    $("snapshotEngineCount").textContent = setup.loadingEngines ? "Loading…" :
      `${setup.standard.size}/${brandStandardEngines.length} standard` +
      (setup.extended.size ? ` + ${setup.extended.size} add-on${setup.extended.size === 1 ? "" : "s"}` : "");
    for (const pick of all("[data-snapshot-question]", dialog)) {
      pick.disabled = !pick.checked && cost.questions >= snapshotQuestionLimit();
    }
    for (const engine of all("[data-snapshot-standard]", dialog)) {
      engine.disabled = engine.checked && setup.standard.size === 1;
    }
    const estimate = $("snapshotEstimate");
    estimate.textContent = "Est. " + fmt(cost.runs) + " runs";
    estimate.classList.toggle("is-low", low);
    $("snapshotDetails").textContent = diag() ? "Choose an active plan to start a new snapshot."
      : low ? "Insufficient run balance."
      : remaining === null ? "Check your run balance before starting."
      : !cost.questions ? "Select up to 3 buyer questions."
      : `${cost.questions} question${cost.questions === 1 ? "" : "s"} × ${snapshotRounds} rounds · ${fmt(cost.standard)} standard` +
        cost.addons.map(addon => " + " + fmt(addon.runs) + " " + addon.label).join("");
    $("snapshotBuyRuns").hidden = !low || !plan.track;
    $("snapshotBuyRuns").textContent = canBuyRunPacks() ? "View Run Packs" : "View Plan & Runs";
    $("snapshotRetryBalance").hidden = remaining !== null || !plan.track;
    start.disabled = !plan.track || setup.loadingQuestions || setup.loadingEngines || setup.launching ||
      !cost.questions || !setup.standard.size || remaining === null || low;
  }

  function snapshotRivalNames(draft = setup) {
    return [...new Set([...rivalNames(), ...list(draft?.extraRivals)])];
  }

  function snapshotCategoryRow() {
    const key = brand?.category_key || "";
    if (!key)
      return `<div class="rs-cat-row"><div class="rs-cat-head"><span class="rs-cat-label">Category</span><span class="rs-cat-status"><span class="rs-cat-pulse"></span>Setting your category from your site…</span></div><p class="rs-cat-sub">Your first snapshot's questions are picked once your category is set.</p></div>`;
    const sub = key === "generic"
      ? "None of the listed categories fit your brand yet."
      : "Questions for your runs are drawn from this category.";
    const receipt = brand?.category_intent_pending
      ? `<p class="rs-cat-receipt"><strong>Correction submitted.</strong> ${esc(CATEGORY_RESULT_COPY.pending.slice("Correction submitted. ".length))}</p>`
      : "";
    const meta = key === "generic" ? "" : `<span class="rs-cat-meta">Set from your site</span>`;
    return `<div class="rs-cat-row"><div class="rs-cat-head"><span class="rs-cat-label">Category</span><span class="rs-cat-value">${esc(categoryLabel(key))}</span>${meta}</div><p class="rs-cat-sub">${sub}</p>${receipt}</div>`;
  }

  function suggestSnapshotQuestions(category) {
    const template = __CFG_CATEGORIES[category];
    const configuredRivals = snapshotRivalNames();
    const generated = __cfgTemplateQuestions({
      ...template, key: category, competitors: configuredRivals.length ? configuredRivals : template.competitors,
    }, brand.name);
    const existing = new Set(setup.questions.map(q => q.text.toLowerCase()));
    const additions = generated.filter(q => !existing.has(q.text.toLowerCase()));
    setup.questions.push(...additions.map(q => ({ ...q, checked: false })));
    snapshotQuestionList();
    if (additions.length) {
      const first = setup.questions.length - additions.length;
      const pick = dialog.querySelector(`[data-snapshot-question="${first}"]:enabled`);
      if (pick) pick.focus();
      else {
        $("snapshotQuestions").lastElementChild?.scrollIntoView({ block: "nearest" });
        say("Questions added. Uncheck a selected question to choose a suggestion.");
      }
    } else say("These suggestions are already listed.");
    if (document.activeElement.id === "drawerClose" || !dialog.contains(document.activeElement)) $("snapshotSuggest").focus();
  }

  function snapshotRivalsHtml() {
    const names = snapshotRivalNames();
    const rivals = names.map(name => brand.competitor_domains?.[name] || name);
    const canAdd = editable() && names.length < RIVAL_CAP;
    const expanded = canAdd && (!rivals.length || !!setup.showRivalInput);
    return `<div class="rs-rivals">
      <span>Rivals: <span class="rs-rivals-domains">${rivals.map(esc).join(" · ") || "None added"}</span></span>
      <span class="rs-rivals-actions">
        ${canAdd && rivals.length ? `<button type="button" id="snapshotAddRivalToggle" class="rs-link" data-act="snapshotToggleRival" aria-expanded="${expanded}" aria-controls="snapshotRivalForm">${expanded ? "Hide" : "+ Add"}</button>` : ""}
        ${goBtn("brand-edit", "Edit", "rs-link")}
      </span>
    </div>
    ${canAdd ? `<form class="rs-add rs-rival-form" id="snapshotRivalForm" ${expanded ? "" : "hidden"}>
      <input id="snapshotRivalInput" type="text" aria-label="Add a rival name or domain" placeholder="Add a rival name or domain (e.g. Mammotion or mammotion.com)…">
      <button type="submit" class="rs-quiet">Add</button>
    </form>` : ""}`;
  }

  function renderSnapshotRivals() {
    const host = $("snapshotRivals");
    if (host) host.innerHTML = snapshotRivalsHtml();
  }

  async function addSnapshotRival(form) {
    assert(editable() && brand);
    const input = $("snapshotRivalInput");
    const submit = form.querySelector('button[type="submit"]');
    const selectedBrand = brand;
    const raw = input.value.trim();
    assert(raw, "Enter a rival name or domain.");
    assert(snapshotRivalNames().length < RIVAL_CAP, `Track up to ${RIVAL_CAP} rivals.`);
    const domain = normalizedRival(raw);
    const ownDomain = normalizedRival(selectedBrand.domain);
    const existing = snapshotRivalNames();
    const existingDomains = Object.values(selectedBrand.competitor_domains || {}).map(d => normalizedRival(d)).filter(Boolean);
    if (domain) {
      assert(domain !== ownDomain, "Enter a rival other than your own brand.");
      assert(!existing.some(r => r.toLowerCase() === domain.toLowerCase()) && !existingDomains.includes(domain),
        "That rival is already listed.");
      const domains = { ...selectedBrand.competitor_domains, [domain]: domain };
      input.disabled = submit.disabled = true;
      try {
        const result = await api(brandPath() + "/competitor-domains", "PUT", { domains });
        selectedBrand.competitor_domains = result.competitor_domains || domains;
      } finally {
        if (input.isConnected) input.disabled = false;
        if (submit.isConnected) submit.disabled = false;
      }
    } else {
      assert(raw.length <= 80, "Keep rival names under 80 characters.");
      assert(raw.toLowerCase() !== str(selectedBrand.name).toLowerCase(), "Enter a rival other than your own brand.");
      assert(!existing.some(r => r.toLowerCase() === raw.toLowerCase()), "That rival is already listed.");
      setup.extraRivals.push(raw);
    }
    if (brand !== selectedBrand || dialog.dataset.presentation !== "snapshot") return;
    if (snapshotRivalNames().length >= RIVAL_CAP) setup.showRivalInput = false;
    renderSnapshotRivals();
    say("Rival added.");
    $("snapshotRivalInput")?.focus({ preventScroll: true });
  }

  async function wizard(source) {
    assert((plan.track && editable() || diag()) && !pendingRun);
    if (!brand) return navigate(diag() ? "plan" : "brands-new");
    const draft = {
      questions: [],
      standard: new Set(brandStandardEngines.map(([id]) => id)),
      extended: new Set(),
      loadingQuestions: plan.track,
      loadingEngines: plan.track,
      launching: false,
      showRivalInput: false,
      extraRivals: [],
    };
    setup = draft;
    const brandId = brand.id;
    open("Run Snapshot", brand.name, `
      <div class="rs-body">
        <section aria-labelledby="snapshotQuestionsTitle">
          <div class="rs-section-head">
            <h3 id="snapshotQuestionsTitle">Buyer Questions <span class="rs-count" id="snapshotQuestionCount"></span></h3>
            <div class="rs-suggest-bar">
              <button type="button" id="snapshotSuggest" class="rs-link" data-act="snapshotSuggest" ${draft.loadingQuestions || !brand?.category_key ? "disabled" : ""}>Suggest questions</button>
            </div>
          </div>
          ${snapshotCategoryRow()}
          ${brand?.category_key ? "" : `<p class="rs-cat-note">Suggested questions appear once your category is set.</p>`}
          <div class="rs-questions" id="snapshotQuestions"></div>
          <form class="rs-add" id="snapshotQuestionForm">
            <input id="newQuestion" type="text" aria-label="Add a buyer question" placeholder="Add a buyer question…" ${draft.loadingQuestions ? "disabled" : ""}>
            <button type="submit" class="rs-quiet" ${draft.loadingQuestions ? "disabled" : ""}>Add</button>
          </form>
          <p class="rs-meta rs-question-limit">Up to 3 questions per snapshot.</p>
        </section>
        <section aria-labelledby="snapshotEnginesTitle">
          <div class="rs-section-head">
            <h3 id="snapshotEnginesTitle">Engines for This Run <span class="rs-count" id="snapshotEngineCount"></span></h3>
            ${goBtn("brand-edit", "Edit defaults", "rs-link")}
          </div>
          <div class="rs-engines" id="snapshotEngines"><p class="rs-meta">Loading brand engines…</p></div>
          <div id="snapshotRivals">${snapshotRivalsHtml()}</div>
        </section>
      </div>
      <footer class="rs-footer">
        <div class="rs-cost" role="status">
          <strong id="snapshotEstimate"></strong>
          <span class="rs-meta" id="snapshotDetails"></span>
          <button type="button" class="rs-link" id="snapshotBuyRuns" data-act="viewRunPacks" hidden>View Plan &amp; Runs</button>
          <button type="button" class="rs-link" id="snapshotRetryBalance" data-act="snapshotRetryBalance" hidden>Retry balance</button>
        </div>
        <div class="rs-footer-actions">
          ${button("Cancel", "close", "", "rs-cancel")}
          <button type="button" id="snapshotStart" class="btn-primary" data-act="startRun" disabled>Start Snapshot →</button>
        </div>
      </footer>`, source, true, "snapshot");
    const domainLabel = document.createElement("span");
    domainLabel.className = "rs-domain";
    domainLabel.textContent = brand.domain;
    $("drawerTitle").append(" ", domainLabel);
    dialog.setAttribute("aria-labelledby", "drawerKicker drawerTitle");
    $("snapshotBalance").hidden = false;
    if (!plan.track) {
      snapshotQuestionList();
      snapshotEngineList(null);
      return;
    }
    $("snapshotQuestions").innerHTML = '<p class="rs-empty" role="status">Loading saved questions…</p>';
    updateSnapshotControls();
    void readBillingView();
    const stillOpen = () => setup === draft && dialog.dataset.presentation === "snapshot";
    await Promise.allSettled([
      Promise.resolve(snapshotLoad).then(() => {
        if (!stillOpen()) return;
        draft.questions = savedSnapshotQuestions();
        draft.loadingQuestions = false;
        $("snapshotSuggest").disabled = false;
        all("#snapshotQuestionForm :disabled", dialog).forEach(el => { el.disabled = false; });
        snapshotQuestionList();
      }),
      optional(api(brandPath() + "/engines").catch(() => api(brandPath() + "/engines"))).then(data => {
        if (!stillOpen()) return;
        const config = validBrandEngines(data, brandId) ? data : null;
        if (config) {
          noteEngineCatalog(config);
          draft.standard = new Set(config.standard_engines);
          draft.extended = new Set(config.extended_engines);
        }
        draft.loadingEngines = false;
        snapshotEngineList(config);
      }),
    ]);
  }

  async function refreshIdentity() {
    const me = await api("/auth/me");
    const newRole = String(
      me.role || me.team_role || me.membership_role || "",
    ).toLowerCase();
    if (
      me.user_id !== identity.user_id ||
      me.team_id !== identity.team_id ||
      (newRole && role !== newRole) ||
      tierOf(me) !== tierOf(identity) ||
      me.subscription_status !== identity.subscription_status
    ) {
      stop("Account changed. Refresh to continue.");
      throw failure("Session changed.");
    }
    return me;
  }
  function startTracking(record) {
    const id = record?.snapshot_id || record?.run_id;
    const status = rvStatus(record);
    assert(str(id) && safeId(id) && brandMatches(record) &&
      (RV_ACTIVE.has(status) || RV_COMPLETE.has(status)),
      "Your snapshot wasn\u2019t confirmed. Check History before you retry.");
    if (pendingRun) return;
    // Validate the receipt synchronously. Polling failures after this point
    // are status errors, never submission errors or a reason to re-POST.
    void trackSnapshot(record, id).catch((err) => say(err.message));
  }

  async function submitSnapshot(body) {
    // Use the registered wire slug as well as supporting a canonical Team
    // request on the server, so either side can roll forward independently.
    const tier = str(body.tier).trim().toLowerCase();
    const created = await post("/snapshots", {
      ...body, tier: tier === "team" ? "teams" : body.tier,
    });
    if (stopped || brand?.id !== body.brand_id) return;
    startTracking(created);
  }

  async function run() {
    assert(plan.track && editable() && !pendingRun && !$("snapshotStart")?.disabled);
    const draft = setup;
    draft.launching = true;
    updateSnapshotControls();
    let payload;
    try {
      const me = await refreshIdentity();
      if (draft !== setup || dialog.dataset.presentation !== "snapshot") return;
      const questions = draft.questions.filter(q => q.checked)
        .map(({ id, text, source, segment }, i) => ({
          id, text, slot: "Q" + (i + 1),
          ...(source ? { source } : {}), ...(segment ? { segment } : {}),
        }));
      assert(questions.length && questions.length <= snapshotQuestionLimit(), "Select up to " + snapshotQuestionLimit() + " buyer questions.");
      assert(draft.standard.size, "Select at least one standard engine.");
      const remaining = billingRuns();
      assert(remaining !== null && snapshotCost(draft).runs <= remaining, "Insufficient run balance.");
      payload = {
        tier: me.tier,
        brand_id: brand.id,
        brand: { name: brand.name, domain: brand.domain },
        competitors: snapshotRivalNames(draft),
        questions,
        standard_engines: [...draft.standard],
        extended_engines: [...draft.extended],
      };
      await submitSnapshot(payload);
    } finally {
      draft.launching = false;
      if (setup === draft && dialog.dataset.presentation === "snapshot") updateSnapshotControls();
    }
  }

  function publishSnapshotResults() {
    const archive = plan === permissions.none ? noPlanBanner() : "";
    const body = archive + (view === "overview" ? dashboard() : matrix() + customQuestionsSection());
    const scroll = main.scrollTop;
    chrome();
    show(`<section class="view active" id="view-${view}">${body}</section>`);
    main.scrollTop = scroll;
    if (view === "overview") fusDrawTraj();
    chart();
  }
  async function trackSnapshot(created, id) {
    pendingRun = true;
    if (runPaused && runPaused.id !== id) runPaused = null;
    const brandId = brand.id;

    try {
      let first;
      do {
        try { first = await api("/snapshots/" + enc(id)); }
        catch (error) {
          if (stopped || brand?.id !== brandId) return;
          await wait(2000);
        }
      } while (!first && !stopped && brand?.id === brandId);
      if (!first || stopped || brand?.id !== brandId) return;
      assert((!first.snapshot_id || first.snapshot_id === id) && brandMatches(first) &&
        (!first.run || brandMatches(first.run)), "The returned status belongs to a different snapshot. Check history.");
      if (RV_ACTIVE.has(rvStatus(first))) {
        liveRun = rvCustomerRead({...created, ...first, status:rvStatus(first), queue_status:rvStatus(first)});
        pendingRun = true;
        runReady = false;
        lastRunFact = null;
        if (dialog.dataset.presentation === "snapshot") close();
        chrome();
        if (!current && (["overview", "questions"].includes(view) || (view==="snapshot-report" && parseRoute().object===id))) await render();
        clearInterval(runTick);

      } else if (dialog.dataset.presentation === "snapshot") close();

      while (!stopped && brand?.id === brandId) {
        let result;
        try {
          result = first || await api("/snapshots/" + enc(id));
          first = null;

        } catch {
          if (stopped || brand?.id !== brandId) return;

          await wait(2000);
          continue;
        }
        if (stopped || brand?.id !== brandId) return;
        assert((!result.snapshot_id || result.snapshot_id === id) &&
          brandMatches(result) && (!result.run || brandMatches(result.run)),
          "The returned status belongs to a different snapshot. Check history.");
        const status = rvStatus(result);
        let terminal = RV_COMPLETE.has(status);
        if (!terminal && RV_ACTIVE.has(status)) {
          const probe = await optional(api(historyPath + "/" + enc(id)));
          const ps = str(probe?.run?.status || "").toLowerCase();
          if (RV_COMPLETE.has(ps)) terminal = true;
          else if (ps === "failed" || (!ps && rvStale(created)))
            assert(false, "The snapshot stopped without a report. Check history.");
        }
        if (terminal) {
          // A snapshot handle is not a persisted run UUID. The history
          // endpoint resolves handles and returns the canonical run_id.
          const [d, raw] = await Promise.all([
            optional(api(historyPath + "/" + enc(id))),
            optional(api("/snapshots/" + enc(id) + "/answers")),
          ]);
          if (stopped || brand?.id !== brandId) return;
          const reportId = d?.run?.run_id || result.run?.id || result.run?.run_id || id;
          assert(str(reportId) && safeId(reportId) && brandMatches(d?.run || result.run || result),
            "The finished report does not match this brand. Check history.");
          const answers = d?.answers?.length ? d.answers : Array.isArray(raw) ? raw : raw?.answers;
          if (d?.run && Array.isArray(answers)) {
            const doc = {
              ...d,
              answers,
              runs_charged:
                d.runs_charged ??
                d.run.runs_charged ??
                result.runs_charged ??
                result.run?.runs_charged ??
                created.runs_charged,
            };
            details.set(reportId, measure(doc, { run_id: reportId }));
          } else if (
            Array.isArray(answers) &&
            brandMatches(result.run || result)
          ) {
            const run = {
              ...result.run,
              run_id: reportId,
              brand_id: brand.id,
              brand_name: brand.name,
              started_at: result.run?.started_at || result.started_at,
            };
            const normalized = answers.map((a) => ({
              ...a,
              summary: a.summary || {
                brand_mentioned: a.brand_mentioned,
                sentiment: a.sentiment,
              },
              answer_text: a.answer_text || a.text,
            }));
            details.set(reportId, measure({ run, answers: normalized }, run));
          }
          // Use successful rows for the report. Phase-2 done measures settled
          // checks, including errors, and is never a count of valid answers.
          if (Array.isArray(answers) && answers.length) {
            const back = answers.filter(a => ["ok", "success"].includes(a?.status)).length;
            const total = rvValidCount(result.progress) ? result.progress.total
              : liveRun?.total || answers.length;
            lastRunFact = { runId: reportId, back, total };
          }
          const point = details.get(reportId);
          const index = await optional(
            api(historyPath + "?brand=" + enc(brand.id) + "&limit=50"),
          );
          if (stopped || brand?.id !== brandId) return;
          document.title = "✓ Report ready · CitMark";
          if (view === "snapshot-report") {
            pendingRun = false;
            liveRun = null;
            clearInterval(runTick);
            if (!current && parseRoute().object === reportId) { location.reload(); return; }
            runReady = true;
            chrome();
            return;
          }
          if (chapter() || view === "facts") {
            pendingRun = false;
            runReady = true;
            clearInterval(runTick);
            chrome();
            say("Snapshot finished — click View results when you are ready.");
            return;
          }
          if (
            point &&
            !list(index?.runs).some(
              (r) => r.run_id === reportId && r.brand_id === brand.id,
            )
          ) {
            current = point;
            past = [];
            diff = changes = null;
            verified = false;
            timelineError =
              "The history index has not caught up. Refresh to compare.";
            dataError = comparisonError = "";
            runs = [point.run, ...runs.filter((r) => r.run_id !== reportId)];
            setup = null;
            emit("dashboard:snapshot", { run: point.run, count: point.runs });
            await Promise.all([quota(), readDrafts()]);
            if (!stopped) {
              pendingRun = false;
              liveRun = null;
              if (["overview","questions"].includes(view) && !parseRoute().object) publishSnapshotResults();
              else await navigate(view === "questions" ? "questions" : "overview");
            }
            return;
          }
          try {
            await readSnapshots({ finishedRun: reportId });
            if (!stopped) {
              pendingRun = false;
              liveRun = null;
              if (["overview","questions"].includes(view) && !parseRoute().object) publishSnapshotResults();
              else await navigate(view === "questions" ? "questions" : "overview");
            }
          } catch {
            location.assign("/dashboard/?brand=" + enc(brand.id));
          }
          return;
        }
        assert(RV_ACTIVE.has(status),
          Object.hasOwn(errors, result.failure_reason) ? errors[result.failure_reason]
            : "The snapshot stopped without a report. Check history.");
        if (liveRun) rvRefresh(result);
        await wait(2000);
      }
    } finally {
      pendingRun = false;
      if (runPaused && !stopped && brand?.id === brandId) {
        chrome();
        if (view === "overview") await render();
      } else {
        liveRun = null;
        clearInterval(runTick);
        if (!stopped) {
          if (dialog.querySelector("[data-rv-live]")) close();
          chrome();
          // Clear an in-flight takeover even after an interrupted status GET.
          if (["overview", "questions"].includes(view) && document.querySelector("[data-rv-page]"))
            await render();
        }
      }
    }
  }

  let resumeAttemptedFor = "";
  async function resumeInflight(rawRuns) {
    if (pendingRun || stopped || !Array.isArray(rawRuns)) return;
    const live = rawRuns.find(
      (r) =>
        r.brand_id === brand.id &&
        safeId(r.run_id) &&
        RV_ACTIVE.has(rvStatus(r)),
    );
    if (!live || resumeAttemptedFor === live.run_id) return;
    resumeAttemptedFor = live.run_id;
    const probe = await optional(api(historyPath + "/" + enc(live.run_id)));
    const ps = str(probe?.run?.status || "").toLowerCase();
    if (RV_COMPLETE.has(ps) || ps === "failed") return;
    if (!ps && rvStale(live)) return;
    if (pendingRun || stopped) return;
    startTracking(live);
  }

  const alias = {
    settings: "brand-edit",
    answers: "questions",
    rewrites: "inbox",
    workbench: "inbox",
    history: "tools-p6",
    sources: "competitors",
    report: "questions",
    score: "overview",
    "tools-p0": "inbox",
    "tools-p1": "tools",
    "tools-p2": "competitors",
    "tools-p3": "tools",
    "tools-p4": "inbox",
    "tools-p5": "tools",
    "index.html": "overview",
  };
  function parseRoute() {
    const root = /^\/dashboard\/(?:index\.html)?$/.test(location.pathname);
    if (root) {
      const q = new URLSearchParams(location.search);
      if (q.has("snapshot_report")) return { raw:"snapshot-report", route:"snapshot-report", object:q.get("snapshot_report") || "__invalid__" };
      if (q.has("snapshot_answers")) return { raw:"questions", route:"questions", object:q.get("snapshot_answers") || "__invalid__" };
      if (q.has("snapshot_fix")) return { raw:"inbox", route:"inbox", object:null };
      if (q.has("snapshot_history")) return { raw:"tools-p6", route:"tools-p6", object:null };
    }
    const parts = location.pathname
      .split("/")
      .filter(Boolean)
      .slice(1)
      .map((p) => {
        try {
          return decodeURIComponent(p);
        } catch {
          return p;
        }
      });
    const raw =
      parts.join("/") === "brands/new" ? "brands-new" : parts[0] || "overview";
    const object = [
      "questions",
      "report",
      "score",
      "competitors",
      "sources",
      "tools-p6",
      "history",
      "answers",
    ].includes(raw)
      ? parts[1]
      : null;
    return { raw, object, route: Object.hasOwn(alias, raw) ? alias[raw] : raw };
  }
  function urlFor(route, pair) {
    const query = new URLSearchParams(),
      week = new URLSearchParams(location.search).get("week");
    if (week) query.set("week", week);
    if (brand && plan.team) query.set("brand", brand.id);
    if (pair) {
      query.set("from_run", pair[0]);
      query.set("to_run", pair[1]);
    }
    return (
      "/dashboard/" +
      (route === "overview"
        ? ""
        : route === "brands-new"
          ? "brands/new"
          : route) +
      (query.size ? "?" + query : "")
    );
  }
  let obStep = 1;
  function onboardingPlans() {
    return [
      {
        eyebrow: "One-time check",
        name: "Diagnosis",
        price: "$29",
        cadence: "once",
        desc: "15 questions × 5 engines × 3 rounds (225 runs). Includes $29 credit toward Growth within 30 days.",
        cta: `<a class="btn-outline" href="${esc(diagnosisHref())}">Get $29 Diagnosis →</a>`,
      },
      {
        eyebrow: "Track",
        name: "Monitoring",
        price: "$49",
        cadence: "/mo",
        desc: "9,000 runs/mo. Scheduled snapshots, engine alerts, and before/after visibility diffs.",
        cta: offerButton("monitoring", "btn-outline"),
      },
      {
        eyebrow: "Most popular",
        name: "Growth",
        price: "$99",
        cadence: "/mo · or $249/qtr",
        desc: "18,000 runs/mo. Everything in Monitoring plus English rewrite drafts, Win Citations outreach, Site Health & llms.txt.",
        cta: offerButton("growth", "btn-primary"),
        featured: true,
      },
      {
        eyebrow: "Multi-brand",
        name: "Team",
        price: "$299",
        cadence: "/mo",
        desc: "45,000 runs/mo. Up to 5 brands, team members, and read-only executive reporting.",
        cta: offerButton("team", "btn-outline"),
      },
    ];
  }
  function onboardingWizard() {
    const step = !brand ? 1 : obStep === 2 ? 2 : obStep === 3 ? 3 : 1;
    const steps = [
      ["01", "Brand & site"],
      ["02", "Main rivals"],
      ["03", "First check"],
    ];
    const progress = `<nav class="ob-progress" aria-label="Onboarding steps">${steps
      .map(([n, label], i) => {
        const numStep = i + 1;
        const cls =
          numStep === step ? "on" : numStep < step ? "done" : "";
        return `<span class="ob-step ${cls}">${numStep === step ? '<span class="ob-dot"></span>' : ""}<span class="mono ob-step-n">${n}</span><span class="ob-step-label">${label}</span>${numStep < step ? " ✓" : ""}</span>`;
      })
      .join('<span class="ob-sep" aria-hidden="true"></span>')}</nav>`;
    if (step === 1) {
      return (
        `<div class="ob-wrap">${progress}<div class="ob-grid">` +
        `<div class="ob-copy"><p class="eyebrow">Step 01 of 03 · Setup</p><h1 class="ob-title">Tell us which site to check.</h1><p class="sub">Enter your main website and brand name. We use this to match how ChatGPT, Gemini, Google AI Overviews &amp; AI Mode, Perplexity, and Bing AI Mode refer to your brand.</p>` +
        `<div class="ob-notes"><div class="ob-note"><span class="mono">01</span><span>Takes under 60 seconds — you can edit this anytime in Settings.</span></div><div class="ob-note"><span class="mono">02</span><span>No credit card required to finish workspace setup.</span></div></div></div>` +
        `<div class="ob-card"><div class="ob-panel-head"><h2>Your brand</h2></div><p class="ob-card-sub">Paste your homepage domain and we&rsquo;ll suggest your brand name.</p>` +
        `<div class="field"><label for="obDomain">Website domain</label><input id="obDomain" type="text" placeholder="e.g. acme.com" value="${esc(brand?.domain || "")}" autocomplete="url" /></div>` +
        `<div class="field"><label for="obName">Brand name</label><input id="obName" type="text" placeholder="e.g. Acme" value="${esc(brand?.name || "")}" /></div>` +
        `<div class="ob-card-act solo">${button("Save & continue →", "obCreate", "", "btn-primary")}</div></div>` +
        `</div></div>`
      );
    }
    if (step === 2) {
      if (brand && !brand.category_key && !catReread.has(brand.id)) {
        catReread.add(brand.id);
        const bid = brand.id;
        setTimeout(() => {
          api("/brands").then((d) => {
            const row = list(d?.brands).find((x) => x.id === bid);
            if (row?.category_key && brand?.id === bid) {
              Object.assign(brand, row);
              render();
            }
          }).catch(() => {});
        }, 1500);
      }
      const existing = Object.entries(brand?.competitor_domains || {});
      const rows = [0, 1, 2]
        .map((i) => {
          const pair = existing[i] || ["", ""];
          return `<div class="ob-rival-row"><input id="obRivalName${i}" type="text" placeholder="Competitor ${i + 1} name" aria-label="Competitor ${i + 1} name" value="${esc(pair[0])}" /><input id="obRivalDom${i}" type="text" placeholder="competitor${i + 1}.com" aria-label="Competitor ${i + 1} domain" value="${esc(pair[1])}" /></div>`;
        })
        .join("");
      return (
        `<div class="ob-wrap">${progress}<div class="ob-grid">` +
        `<div class="ob-copy"><p class="eyebrow">Step 02 of 03 · ${esc(brand.name)}</p><h1 class="ob-title">Who do buyers compare you with?</h1><p class="sub">Add 1 to 3 rivals and their domains. When AI recommends them instead of ${esc(brand.name)}, we highlight the exact pages and third-party domains driving their citations.</p>` +
        `<div class="ob-notes"><div class="ob-note"><span class="mono">01</span><span>Optional — you can skip now and add rivals later in Brand &amp; Rivals.</span></div></div></div>` +
        `<div class="ob-card"><div class="ob-panel-head"><h2>Tracked rivals (optional)</h2></div><p class="ob-card-sub">Saved directly to ${esc(brand.name)}&rsquo;s workspace.</p>` +
        `<div class="ob-rivals-head"><span>Competitor name</span><span>Domain</span></div>` +
        rows +
        `<div class="ob-card-act">${button("Save rivals & continue →", "obRivals", "", "btn-primary")}${button("Skip for now", "obSkip", "", "btn-outline")}</div></div>` +
        `</div></div>`
      );
    }
    const rivalCount = Object.keys(brand?.competitor_domains || {}).length;
    const plans = onboardingPlans();
    return (
      `<div class="ob-wrap">${progress}` +
      `<div class="ob-done-head"><div><p class="eyebrow">Step 03 of 03 · Workspace ready</p><h1 class="ob-title">${esc(brand.name)} is ready to scan.</h1><p class="sub">${esc(brand.domain)}${rivalCount ? ` · ${rivalCount} rival${rivalCount === 1 ? "" : "s"} saved` : ""}. Run a free 3-question check first, inspect a sample report, or pick a plan to launch your full 225-run snapshot.</p></div>` +
      `<div class="actions">${goBtn("overview", "Go to Dashboard →", "btn-outline")}</div></div>` +
      `<div class="ob-band"><div class="ob-panel-head"><h2>First check</h2><span class="ob-badge mono">${{ classifying: "SETTING CATEGORY", classified: "READY", fallback: "GENERAL BANK", review: "CORRECTION IN REVIEW" }[entryCatState().state]}</span></div>${categoryControlInner(true, { note: "ob-card-sub", wrap: "field", save: "btn-primary", plain: "btn-outline" })}${entryCatState().state !== "classifying" ? `<div class="ob-scope"><span class="mono">Run scope</span><p><b>15 questions × 5 engines × 3 rounds</b> · ${esc(entryCatState().label)}</p></div>` : ""}</div>` +
      `<div class="np-try">` +
      `<div class="np-try-act">${link("/free-snapshot/", "Try 3 questions free →", "btn-primary")}${link("/sample-report/", "Open sample report →", "btn-outline")}</div>` +
      `<p class="np-try-note">Test 3 buyer questions across ChatGPT, Perplexity and Gemini × 3 rounds · 27 runs total.</p>` +
      `</div>` +
      `<div class="np-plans-head"><div><p class="eyebrow">Plans &amp; one-time check</p><h2>Pick how you want to start</h2></div></div>` +
      `<div class="np-plans">${plans
        .map(
          (p) =>
            `<article class="np-card${p.featured ? " featured" : ""}"><p class="eyebrow">${esc(p.eyebrow)}</p><h3>${esc(p.name)}</h3><div class="np-price"><span class="np-amt">${esc(p.price)}</span><span class="np-cadence">${esc(p.cadence)}</span></div><p class="np-desc">${esc(p.desc)}</p><div class="np-cta">${p.cta}</div></article>`,
        )
        .join("")}</div></div>`
    );
  }
  function noPlanBanner() {
    const pastDue = identity.subscription_status === "past_due";
    return `<div class="np-banner" role="status"><div><strong>${pastDue ? "Payment past due · Read-only archive" : "No active plan · Read-only archive"}</strong><p>${pastDue ? "Your past snapshots stay readable here. Update billing to resume scheduled runs and English rewrites." : "You are viewing your saved snapshot history. Pick a plan to run fresh 5-engine snapshots and unlock English rewrites."}</p></div><div class="np-banner-act">${goBtn("plan", "Choose a plan →", "btn-primary")}${link("/diagnosis/", "$29 Diagnosis", "btn-outline")}</div></div>`;
  }
  function noPlanStarter() {
    const tabLabel = menu.find(([k]) => k === view)?.[1] || "Overview",
      pastDue = identity.subscription_status === "past_due",
      canceled = identity.subscription_status === "canceled",
      eyebrow = brand ? `${tabLabel} · ${brand.name}` : tabLabel,
      h1 = pastDue
        ? "Resume your "
        : canceled
          ? "Reactivate "
          : "See where AI ",
      h1Em = pastDue
        ? "AI visibility runs."
        : canceled
          ? `${brand ? brand.name : "your workspace"}.`
          : "recommends rivals.",
      sub = brand
        ? `${brand.name} (${brand.domain || "domain ready"}) is set up. Pick a plan below to run buyer questions across 5 AI engines × 3 rounds — 10 questions on Monitoring, 15 on Growth, 20 on Team (150, 225 or 300 standard runs) — and turn gaps into English fixes.`
        : "Set up your brand and pick a plan to run real buyer questions across ChatGPT, Gemini, Google AIO / AI Mode, Perplexity, and Bing AI Mode.";
    const plans = onboardingPlans();
    return (
      head(eyebrow, h1, h1Em, sub) +
      diagnosisStrip() +
      `<div class="np-try">` +
      `<div class="np-try-act">${link("/free-snapshot/", "Try 3 questions free →", "btn-primary")}${link("/sample-report/", "Open sample report →", "btn-outline")}</div>` +
      `<p class="np-try-note">Test 3 buyer questions across ChatGPT, Perplexity and Gemini × 3 rounds · 27 runs total.</p>` +
      `</div>` +
      `<div class="np-steps" aria-label="How CitMark works">` +
      `<div class="np-step"><span class="mono np-idx">01</span><div><strong>Query 5 AI engines × 3 rounds</strong><p>We test real buyer questions across 5 AI engines × 3 rounds — ChatGPT, Gemini, Google AIO / AI Mode, Perplexity, and Bing AI Mode.</p></div></div>` +
      `<div class="np-step"><span class="mono np-idx">02</span><div><strong>Pinpoint missed answers & cited rivals</strong><p>Read every verbatim answer side by side, see which competitors get picked, and spot the third-party domains AI cites.</p></div></div>` +
      `<div class="np-step"><span class="mono np-idx">03</span><div><strong>Ship English fixes & re-test</strong><p>Use ready-to-publish English copy, outreach pitches, and llms.txt checks, then verify changes in your next snapshot.</p></div></div>` +
      `</div>` +
      `<div class="np-plans-head"><div><p class="eyebrow">Plans & one-time check</p><h2>Pick how you want to start</h2></div><div class="actions">${!brand && canCreate() ? button("Add a brand", "newBrand") : ""}</div></div>` +
      `<div class="np-plans">${plans
        .map(
          (p) =>
            `<article class="np-card${p.featured ? " featured" : ""}"><p class="eyebrow">${esc(p.eyebrow)}</p><h3>${esc(p.name)}</h3><div class="np-price"><span class="np-amt">${esc(p.price)}</span><span class="np-cadence">${esc(p.cadence)}</span></div><p class="np-desc">${esc(p.desc)}</p><div class="np-cta">${p.cta}</div></article>`,
        )
        .join("")}</div>`
    );
  }
  // A report URL pins a canonical, authorized published snapshot, not the
  // global latest snapshot, nor a paid diagnosis order. All report reads
  // reuse existing history/inbox contracts and their entitlement guards.
  let srContext = null, srAnswerHint = null, srFixHint = false, srRenderedBase = "";
  const srBaseLocation = () => location.pathname + location.search;
  function srSectionTarget(){
    if (!/^#sr-(changes|trend|engines|questions|rivals|actions|method)$/.test(location.hash)) return null;
    const target = $(location.hash.slice(1));
    return target?.closest(".sr-report[data-sr-run]") ? target : null;
  }
  function srScrollSection(){
    const target = srSectionTarget();
    if (!target) return false;
    target.scrollIntoView({block:"start",behavior:"instant"});
    return true;
  }
  function srSameReportHistory(route){
    // Only a fragment change on this already-rendered, authorized report.
    // A different run, origin, brand or route must use the existing reload.
    const node = document.querySelector(".sr-report[data-sr-run]");
    return view==="snapshot-report" && route.route==="snapshot-report" &&
      srRenderedBase===srBaseLocation() && srContext?.m?.run?.run_id===route.object &&
      node?.dataset.srRun===route.object && srCurrent(route.object);
  }
  const srPath = params => {
    const q = new URLSearchParams(params);
    if (plan.team && brand) q.set("brand", brand.id);
    return "/dashboard/?" + q.toString();
  };
  const srReportHref = (id,from="overview") => srPath({snapshot_report:id,from});
  const srBackHref = from => from==="history" ? srPath({snapshot_history:"1"}) : urlFor("overview");
  const srAnswersHref = (id,from,question,engine) => srPath({snapshot_answers:id,from,...(question!=null?{question:String(question)}:{}),...(engine?{engine:String(engine)}:{})});
  const srFixHref = id => srPath({snapshot_fix:id});
  const srCurrent = id => plan.track && current?.run?.run_id === id && current.run.brand_id === brand.id &&
    RV_COMPLETE.has(rvStatus(current.run)) && runs.some(r=>r.run_id===id&&r.brand_id===brand.id);
  const srSplit = (a,b) => !a||!b||a.gap||b.gap||!verified||
    !fusEligible(a)||!fusEligible(b)||!fusSame(a,b);
  function srUnavailable(message="This snapshot is unavailable for the current brand."){
    const from=new URLSearchParams(location.search).get("from");
    return `<div class="sr-report"><div class="sr-context"><a class="sr-back" href="${esc(srBackHref(from))}">← ${from==="history"?"History":"Overview"}</a></div><header class="sr-hero"><h1>Snapshot report</h1></header><section class="sr-panel sr-padded"><p>${esc(message)}</p></section></div>`;
  }
  function srVoiceTracks(m) {
    const tracks=m.snapshotReportCore?.voice?.tracks, out={};
    // Only an audio track actually returned in THIS authenticated history detail.
    for (const lang of ["en","zh"]) {
      const t=tracks?.[lang], value=typeof t==="string"?t:t?.url;
      try { const u=new URL(value); if(u.protocol==="https:"&&!u.username&&!u.password) out[lang]=u.href; } catch {}
    }
    return out;
  }
  function srVoice(m){
    const tracks=srVoiceTracks(m), keys=Object.keys(tracks);
    if(!keys.length) return "";
    return `<section class="sr-panel sr-padded sr-voice"><h3>Voice briefing</h3><p>${esc(date(m.run.started_at,true))} snapshot</p><div class="actions">${keys.length>1?keys.map(lang=>button(lang==="en"?"English":"中文","srVoice",lang,"btn-subtle")).join(""):""}</div><audio id="srVoiceAudio" controls preload="none" src="${esc(tracks[keys[0]])}"></audio></section>`;
  }
  async function srActions(m,token){
    if (!plan.studio || !Array.isArray(draftList)) return {available:false,drafts:[],publications:[]};
    const id=m.run.run_id, cutoff=byTime(m), ids=new Set(list(m.overviewAnswers).map(a=>String(a.answer_id)).filter(x=>x!=="undefined"));
    const drafts=[],publications=[];
    let available=true;
    // The list has no source run ID on old documents. A date can narrow
    // reads only, never establish membership. Require evidence answer IDs
    // to intersect this exact authorized history record.
    const candidates=list(draftList).filter(d=>d.brand_id===brand.id && (
      timestamp(d.run_started_at)===cutoff || d.run_id===id ||
      list(d.retest?.baseline?.run_ids).includes(id) ||
      list(d.retest?.retest?.run_ids).includes(id)));
    if (candidates.length>48 || publicationReadFailed()) available=false;
    for(let i=0;i<Math.min(candidates.length,48);i+=4){
      const docs=await Promise.all(candidates.slice(i,i+4).map(d=>optional(api("/agent/inbox/"+enc(d.draft_id)))));
      if(token!==epoch||stopped||!srCurrent(id)) return {available:false,drafts:[],publications:[]};
      for(let j=0;j<docs.length;j++){
        const d=candidates[i+j],doc=docs[j];
        if(!doc||doc.draft_id!==d.draft_id||doc.brand_id!==brand.id){available=false;continue;}
        const evidence=caseEvidence(doc), evIds=list(doc.case_evidence?.answers).map(a=>String(a.answer_id));
        const linked=!!evidence&&ids.has(String(evidence.answer_id))&&evIds.length>0&&evIds.every(x=>ids.has(x));
        const name=actionTitle(doc), p=publication(doc);
        if(linked&&name&&!requiresConfirmation(doc)&&doc.status==="waiting"&&!p){
          drafts.push({id:d.draft_id,title:name,target:isLlms(doc)?"your llms.txt":doc.target_url,href:srFixHref(d.draft_id),evidenceId:evidence.answer_id});
        }
        const related=linked||list(doc.retest?.baseline?.run_ids).includes(id)||list(doc.retest?.retest?.run_ids).includes(id);
        if(related&&p&&timestamp(p.published_at)<=(runs[0]?.run_id===id?Date.now():cutoff)&&name&&samePublicationRecord(doc,d)){
          // Snapshot-scoped report never imports a later retest result.
          const after=doc.comparison?.after, afterRun=after&&runs.find(r=>r.run_id===after.run_id);
          const before=doc.comparison?.before, beforeRun=before&&runs.find(r=>r.run_id===before.run_id);
          const measured=doc.retest?.state!=="failed"&&afterRun&&beforeRun&&timestamp(afterRun.started_at)<=cutoff&&timestamp(beforeRun.started_at)<=cutoff;
          publications.push({id:d.draft_id,title:name,at:p.published_at,url:p.published_url,href:srFixHref(d.draft_id),
            retestLabel:measured?(str(doc.retest?.note)||"Linked answer comparison available."):"No linked retest result recorded by this snapshot.",canCompare:!!measured});
        }
      }
    }
    return {available,drafts,publications};
  }
  async function snapshotReportPage(token){
    srContext=null;
    const id=parseRoute().object, q=new URLSearchParams(location.search), from=q.get("from")==="history"?"history":"overview";
    if(!plan.track) return srUnavailable("A subscription snapshot report is unavailable for this workspace.");
    if(!srCurrent(id)) {
      if(!current&&inflight.some(r=>r.run_id===id)&&rvWaitingState()) return rvFullView("Snapshot report");
      return srUnavailable(dataError||undefined);
    }
    const m=current;
    if(!window.CitMarkSnapshotReport) return srUnavailable("Could not load this snapshot report. Please refresh.");
    await joinAnswerVerdicts(id);
    const actions=await srActions(m,token);
    if(token!==epoch||stopped||!srCurrent(id)) return "";
    // Reinsert missing history records as gaps so a failed detail cannot
    // join two otherwise unrelated points. Never include a later snapshot.
    const known=new Map(fusPoints().map(p=>[p.run.run_id,p]));
    const relevant=runs.slice(runs.findIndex(r=>r.run_id===id)).filter(r=>timestamp(r.started_at)<=byTime(m)&&byTime(m)-timestamp(r.started_at)<=90*86400000);
    const points=relevant.slice().reverse().map(r=>{
      const p=known.get(r.run_id);
      return p&&fusEligible(p)?p:{run:r,gap:true};
    });
    const previous=points.length>1?points.at(-2):null;
    const display=!fusEligible(m)?{...m,window:m.window?{...m.window,headline:{...m.window.headline,point_ok:false},legs:null,google:null,extended:null}:null}:m;
    const href=(question,engine)=>srAnswersHref(id,from,question,engine);
    const ctx={m:display,points,previous,split:srSplit,answerHref:href,backHref:srBackHref(from),
      originLabel:from==="history"?"History":"Overview",latest:runs[0]?.run_id===id,brandName:brand.name,
      compareHref:previous&&safeId(previous.run.run_id)?srPath({snapshot_history:"1",from_run:previous.run.run_id,to_run:id}):srBackHref("history"),
      actions,sources:allowedSources(m),readText:aaText,canFix:plan.studio,engineName:aaNames,
      voiceHtml:srVoice(m),fixHref:plan.studio?urlFor("inbox"):null};
    srContext=ctx;
    return window.CitMarkSnapshotReport.render(ctx);
  }
  function srExportBrief(source){
    assert(view==="snapshot-report"&&srContext&&srCurrent(srContext.m.run.run_id));
    const sections=window.CitMarkSnapshotReport.brief(srContext).filter(([,lines])=>lines&&lines.length);
    const html=sections.map(([label,lines])=>`<section><h3>${esc(label)}</h3><ul>${lines.map(t=>`<li>${esc(t)}</li>`).join("")}</ul></section>`).join("");
    open("Snapshot brief",brand.name,`<article class="brief-content">${html}</article><div class="actions">${button("Print / save PDF","printBrief","","btn-primary")}${button("Download Markdown","srDownload")}</div>`,source);
  }

  async function render(focus = false) {
    if (stopped) return;
    const token = ++epoch;
    hideFieldTip();
    clearTimeout(llmTimer);
    if (dialog.open) close();
    if (pop.matches(":popover-open")) closePop();
    chrome();
    clearTimeout(toastTimer);
    $("feedback").classList.remove("dashboard-toast");
    $("feedback").textContent = "";
    const panel = $("view");
    panel.dataset.ready = "false";
    panel.setAttribute("aria-busy", "true");
    main.scrollTop = 0;
    const label = view === "status" ? "Status" :
      view === "notifications" ? "Account & Alerts" :
      view === "snapshot-report" ? "Snapshot report" : chapter()?.[1] || menu.find(([k]) => k === view)?.[1] || "Dashboard";
    document.title = label + " · CitMark";
    try {
      if (chapter()) {
        await loadSettings(token);
        if (token !== epoch || stopped) return;
        panel.dataset.ready = "true";
        panel.removeAttribute("aria-busy");
        if (group()[0] !== view) $("part-" + view)?.scrollIntoView({ block: "start" });
      } else {
        panel.innerHTML = pageSkeleton("Loading this page…", label);
        const needsSnapshot = ["overview", "questions", "competitors", "tools-p6", "snapshot-report"].includes(view) || plan === permissions.none;
        const sourcesRead = view === "competitors" && plan.studio && brand
          ? optional(api("/tools/win-citations?brand_id=" + enc(brand.id))) : null;
        await Promise.allSettled([
          ...(needsSnapshot ? [snapshotLoad] : []),
          ...(["overview", "questions", "tools-p6", "snapshot-report", ...workspaces].includes(view) ? [draftLoad] : []),
          ...(diag() || plan === permissions.none || !brand ? [diagnosisLoad] : []),
        ]);
        if (token !== epoch || stopped) return;
        let body;
        // A buyer without a brand sees their report or order, never the setup page.
        const bought = brand || brandError ? "" : reportEntries.length ? entryFrame04() : brandlessDiagnoses().length ? brandlessDiagnosisFrame() : "";
        if (brandError || pointerError) body = retry("Could not load your workspace brands.") + bought;
        else if (bought) body = bought;
        else if (!brand && reportReadFailed) body = retry("We couldn\u2019t check for a diagnosis report on your account.") + goBtn("brand-edit", "Add a brand");
        else if (view === "onboarding" || !brand) body = onboardingWizard();
        else if (view === "snapshot-report") body = await snapshotReportPage(token);
        else if (plan === permissions.none && !current && view !== "overview") body = noPlanStarter();
        else {
          const showsReport = view === "overview" && !current && reportEntries.length;
          const archiveBar = plan === permissions.none && !showsReport ? noPlanBanner() : "";
          if (view === "overview") { void dwData(); body = archiveBar + (plan === permissions.none && current && reportEntries.length ? reportStrip() : "") + dashboard(); }
          else if (view === "status") { await dwData(); body = archiveBar + dwStatusPage(); }
          else if (view === "questions") {
            const q = new URLSearchParams(location.search);
            if (q.has("snapshot_answers")) {
              const pin = q.get("snapshot_answers"), wanted = q.get("question"), desiredEngine=q.get("engine");
              if (!current || current.run.run_id !== pin || current.run.brand_id !== brand.id ||
                (q.has("brand") && q.get("brand") !== brand.id)) body = retry("This snapshot is unavailable for the current brand.");
              else {
                if (wanted && !aaSelection && srAnswerHint !== pin+"|"+wanted+"|"+(desiredEngine||"")) {
                  srAnswerHint = pin+"|"+wanted+"|"+(desiredEngine||"");
                  const qs=aaQuestions(),i=qs.findIndex(x=>String(x.id)===wanted);
                  if(i>=0) {
                    const eng=desiredEngine&&aaGroups(qs[i]).some(([k,rows])=>k===desiredEngine&&rows.some(a=>a.status==="ok"))?desiredEngine:null;
                    aaSelection = {model:current,i,engine:eng,answer:null,scroll:0,origin:"focus"};
                  }
                }
                body = archiveBar + `<p class="sr-return"><a href="${esc(srReportHref(pin,q.get("from")==="history"?"history":"overview"))}">← Snapshot report</a></p>` + matrix() + (aaSelection ? "" : customQuestionsSection());
              }
            } else body = archiveBar + matrix() + (aaSelection ? "" : customQuestionsSection());
          }
          else if (view === "competitors") body = archiveBar + await rivals(token, sourcesRead);
          else if (workspaces.includes(view)) {
            const wanted = new URLSearchParams(location.search).get("snapshot_fix");
            if (wanted && !srFixHint) {
              srFixHint = true;
              if (draftById(wanted)) selected = wanted;
              else { body = retry("This draft is unavailable for the current brand."); }
            }
            if (!body) body = archiveBar + await studio(token);
          }
          else if (view === "tools-p6") body = archiveBar + await historyView(token);
          else body = head("404", "Page", "unavailable.", "", "", false) + goBtn("overview", "Back to Overview");
        }
        if (token !== epoch || stopped) return;
        $("banner").innerHTML = runBanner() + (diag() || plan === permissions.monitoring ? upgrade() : "");
        show(`<section class="view active" id="view-${menu.some(([key]) => key === view) ? view : "notfound"}">${body}</section>`);
      }
      if (view === "competitors" && $("rivalsSourceBoard")) mountRivalsList?.($("rivalsSourceBoard"));
      if (view === "overview") fusDrawTraj();
      chart();
      void fillEntryQuestions();
      void refreshClassifyingEntry();
      positionDock();
      if (view==="snapshot-report" && srContext && panel.querySelector(".sr-report[data-sr-run]")) {
        srRenderedBase=srBaseLocation();
        srScrollSection(); // Direct report links may already include a section hash.
      } else srRenderedBase="";
      if (focus && $("desk")) {
        $("desk").focus({ preventScroll: true });
        $("desk").scrollIntoView({ block: "start" });
      } else if (chapter() && innerWidth < 960 && focus && group()[0] === view) {
        $("chapter").scrollIntoView({ block: "start" });
      } else if (!dialog.open && !pop.matches(":popover-open") && !panel.contains(document.activeElement)) {
        main.focus({ preventScroll: true });
      }
    } catch (e) {
      if (token === epoch && !stopped) show(retry(e.message));
    }
  }

  function refreshNavigationBilling() {
    void readBillingView();
    if ((view === "plan" || view === "billing") && plan.track) void quota();
  }

  async function navigate(route, pair, focus = false) {
    if (stopped) return;
    if (replayTimer) {
      clearInterval(replayTimer);
      replayTimer = 0;
    }
    const target = Object.hasOwn(alias, route) ? alias[route] : route;
    if (view === "questions" && target !== view) aaSelection = null;
    const url = urlFor(target, pair);
    if ((view==="snapshot-report" || (parseRoute().object && view !== "tools-p6")) && target !== view) {
      location.assign(url);
      return;
    }
    if (url !== location.pathname + location.search)
      history.pushState({}, "", url);
    view = target;
    llmPoll = 0;
    refreshNavigationBilling();
    return render(focus);
  }
  async function postGuide() {
    try {
      if (!plan.track || sessionStorage.getItem("citmark_paid_return") !== "1")
        return;
      sessionStorage.removeItem("citmark_paid_return");
      if (identity.guide_seen || localStorage.getItem("citmark_pp_guide_seen"))
        return;
      for (let i = 0; i < 16 && !stopped; i++) {
        const d = await optional(api("/billing/invoices"));
        if (stopped) return;
        const paid = list(d?.invoices).filter((x) => x.status === "paid");
        if (paid.length > 1) {
          $("guide").replaceChildren();
          return;
        }
        if (paid.length) {
          $("guide").innerHTML =
            `<section class="set-block">${title("Welcome to " + plan.name, button("Dismiss", "dismiss"))}${note("Paid · " + money(paid[0]) + " · " + date(paid[0].created_at, true))}<div class="actions">${goBtn("brand-edit", "Brand setup")}${goBtn("connections", "Connections")}${runButton()}</div></section>`;
          const res = await post("/auth/post-purchase-guide/seen", {});
          localStorage.setItem("citmark_pp_guide_seen", "1");
          if (
            res.guide_seen === true &&
            timestamp(res.seen_at) < Date.now() - 30000
          )
            $("guide").replaceChildren();
          return;
        }
        $("guide").textContent =
          "Payment is processing. Check Invoices for confirmation.";
        await wait(2000);
      }
    } catch {
      /* Retain server state for the next sign-in. */
    }
  }
  // Crisp support chat (boss order 2026-12-14): same Website ID and inbox as
  // the public site (PR #323), same interaction-armed deferred loader. The
  // signed-in identity is attached (email + nickname + user_id session data)
  // so support can match the conversation to the account. Chat must never
  // break the app: everything is guarded.
  function initCrisp() {
    try {
      window.$crisp = window.$crisp || [];
      window.CRISP_WEBSITE_ID = "7fc49d53-a991-4a0f-9884-730d9fce1cdb";
      const email = str(identity?.email);
      if (email) {
        window.$crisp.push(["set", "user:email", [email]]);
        window.$crisp.push(["set", "user:nickname", [email.split("@")[0]]]);
      }
      if (safeId(identity?.user_id))
        window.$crisp.push([
          "set",
          "session:data",
          [[["user_id", identity.user_id]]],
        ]);
      let loaded = false;
      const load = () => {
        if (loaded) return;
        loaded = true;
        const d = document;
        const el = d.createElement("script");
        el.src = "https://client.crisp.chat/l.js";
        el.async = 1;
        d.getElementsByTagName("head")[0].appendChild(el);
      };
      const evs = ["pointerdown", "keydown", "scroll", "touchstart"];
      const go = () => {
        evs.forEach((e) => window.removeEventListener(e, go));
        load();
      };
      const arm = () => {
        evs.forEach((e) =>
          window.addEventListener(e, go, { passive: true, once: true }),
        );
        setTimeout(go, 10000);
      };
      if (document.readyState === "complete") arm();
      else window.addEventListener("load", arm);
    } catch {
      /* chat is optional; the app is not */
    }
  }
  function loadBrand() {
    reportEntries = [];
    if (!brand && !brandError) diagnosisLoad = findReports();
    if (brand && !pointerError && (diag() || plan === permissions.none)) {
      diagnosisLoadFailed = false;
      diagnosisLoad = !diag() && !brand.audit_only ? optional(openDiagnosis()) : diagnosisReport().catch(error => { diagnosisLoadFailed = true; dataError = error.message; });
    }
    if (brand && !pointerError && (plan.track || plan === permissions.none)) {
      snapshotLoad = readSnapshots().catch(error => { if (plan.track) dataError = error.message; })
         .then(() => {
          if (stopped) return;
          refreshBell();
          $("banner").innerHTML = runBanner() + (diag() || plan === permissions.monitoring ? upgrade() : "");
        });
      if (plan.studio) draftLoad = optional(readDrafts()).then(() => {
        if (!stopped) { refreshDraftBadge(); refreshBell(); }
      });
    }
  }
  async function boot() {
    try {
      // Identity and the brand list are independent session reads: fire
      // both together. Only brand-dependent work waits for brandRead.
      const meRead = api("/auth/me");
      const brandRead = optional(api("/brands").catch(() => api("/brands")));
      identity = await meRead;
      assert(safeId(identity.user_id), "We couldn\u2019t load your account. Refresh to try again.");
      initCrisp();
      role = String(identity.role || identity.team_role || identity.membership_role || "").toLowerCase();
      plan = permissions[tierOf(identity)];
      view = parseRoute().route;

      // (brandRead fired above, alongside /auth/me.)
      void readBillingView();
      if (plan.track) void quota();
      const memberLoad = plan.team && safeId(identity.team_id)
        ? optional(readMembers()).then(data => {
            if (data && !stopped) {
              invites = list(data.pending_invites);
              resolveRole(data);
              refreshBell();
            }
          }) : null;
      const data = await brandRead;
      if (!role && memberLoad) await memberLoad;
      if (stopped) return;
      brandError = !Array.isArray(data?.brands);
      brands = list(data?.brands).filter(b => safeId(b?.id) && str(b.name));
      const requested = new URLSearchParams(location.search).get("brand");
      brand = pickBrand(requested);
      if (!brand && !brandError) {
        await optional(readDiagnosisOrders());
        await adoptDiagnosisBrand();
        if (stopped) return;
      }
      // Pointer guard (PD ruling 2026-12-28, real-field edition):
      // /auth/me carries no brand pointer - its body is {user_id, email,
      // team_id, tier, subscription_status, verified, signup_payload,
      // guide_seen, claude_haiku_enabled}. An empty brand list is a load
      // failure, not a new account, when the account still bears a
      // trace of having been here: the post-purchase guide was seen, or
      // a subscription is live (the handler's own tier-showing set).
      // Both traces absent = a genuinely new account: wizard as usual.
      pointerError = !brand && (identity.guide_seen === true ||
        ["active", "trialing", "past_due"].includes(identity.subscription_status));
      emit(brandError ? "dashboard:brand-error" : "dashboard:brand");

      loadBrand();
      await render();
      if (stopped) return;
      const route = parseRoute();
      if (plan.studio && brand) {
        if (route.raw === "tools-p4") await showCases();
        if (route.raw === "tools-p0") await activity();
        if (route.raw === "tools-p1") await checkup();
      }
      void postGuide();
    } catch (e) {
      if (!stopped) stop(e.message || "Unable to load your workspace.");
    }
  }
  async function updateDrafts(id) {
    await readDrafts();
    if (stopped) return;
    if (id && draftById(id)) selected = id;
    emit("inbox:refresh", {}, document);
    return navigate("inbox", null, true);
  }
  function openClientReportSeat(trigger) {
    assert(canManageClientSeat());
    const path = brandPath() + "/report-seat";
    const panel = document.createElement("dialog");
    panel.className = "v3b-share";
    panel.setAttribute("aria-labelledby", "client-report-seat-title");
    panel.innerHTML = `
      <div class="mh"><h1 id="client-report-seat-title">Client report link</h1>
        <button class="btn" type="button" data-seat="close">Close</button></div>
      <p>Share this brand's latest completed report. Anyone with the link can view it.</p>
      <div class="grid2">
        <button class="btn btn-primary" type="button" data-seat="create" hidden>Create link</button>
        <button class="btn" type="button" data-seat="copy" hidden>Copy link</button>
        <button class="btn" type="button" data-seat="view" hidden>View report</button>
        <button class="btn" type="button" data-seat="rotate" hidden>Rotate link</button>
        <button class="btn" type="button" data-seat="revoke" hidden>Revoke link</button>
        <button class="btn" type="button" data-seat="retry" hidden>Try again</button>
      </div>
      <p class="v3b-share-status" role="status"></p>
      <input class="v3b-share-link" type="url" readonly hidden aria-label="Client report URL">
    `;
    const notice = panel.querySelector('[role="status"]');
    const field = panel.querySelector("input");
    const controls = Object.fromEntries(
      [...panel.querySelectorAll("[data-seat]")].map(item => [item.dataset.seat, item]),
    );
    let state, busy = false;
    function refresh(response) {
      assert(typeof response?.active === "boolean" && typeof response.entitled === "boolean");
      assert(response.path === null || /^\/snapshots\/shares\/client\/[A-Za-z0-9_-]{43}$/.test(response.path));
      state = response;
      controls.create.hidden = state.active || !state.entitled;
      controls.copy.hidden = !state.path;
      controls.view.hidden = !state.path;
      controls.rotate.hidden = !state.active || !state.entitled;
      controls.revoke.hidden = !state.active;
      controls.retry.hidden = true;
      field.hidden = true;
      notice.textContent = !state.entitled ? "Report access has ended."
        : !state.active ? "No client report link has been created."
        : !state.path ? "This link cannot be copied. Rotate it to create a new link." : "";
    }
    async function run(action) {
      if (busy) return;
      const decision = {
        rotate: "Replace this link? The old link will stop working.",
        revoke: "Revoke this link? People using it will lose access.",
      }[action];
      if (decision && !window.confirm(decision)) return;
      busy = true;
      panel.setAttribute("aria-busy", "true");
      try {
        if (action === "copy") {
          const url = new URL(state.path, location.origin).href;
          try {
            await navigator.clipboard.writeText(url);
            notice.textContent = "Link copied.";
          } catch {
            field.hidden = false;
            field.value = url;
            field.select();
            notice.textContent = "Copy the selected link.";
          }
        } else if (action === "view") {
          window.open(state.path, "_blank", "noopener,noreferrer");
        } else if (action === "retry") {
          refresh(await api(path));
        } else if (action === "revoke") {
          await api(path, "DELETE");
          refresh(await api(path));
          notice.textContent = "Link revoked.";
        } else {
          refresh(await api(action === "rotate" ? path + "/rotate" : path, "POST"));
          notice.textContent = action === "rotate" ? "Link replaced." : "Link created.";
        }
      } catch {
        notice.textContent = "Could not update the client report link. Try again.";
        controls.retry.hidden = false;
      } finally {
        busy = false;
        panel.removeAttribute("aria-busy");
      }
    }
    panel.addEventListener("click", event => {
      const action = event.target.closest("[data-seat]")?.dataset.seat;
      if (action === "close") panel.close();
      else if (action) void run(action);
    });
    panel.addEventListener("close", () => {
      panel.remove();
      if (trigger.isConnected) trigger.focus();
    }, { once: true });
    document.body.append(panel);
    panel.showModal();
    notice.textContent = "Loading client report link…";
    void run("retry");
  }

  function shareReportButton(snapshot, style = "") {
    const run = snapshot?.run;
    if (!plan.track || !editable() || !safeId(run?.run_id) ||
        !["done", "partial"].includes(run.status) || !brandMatches(run)) return "";
    return button("Share Report", "shareReport", run.run_id, style);
  }

  function openShareReport(trigger, runId) {
    const selectedSnapshot = view === "tools-p6" ? archivePoint : current;
    assert(shareReportButton(selectedSnapshot) && selectedSnapshot.run.run_id === runId,
      "This snapshot is unavailable for sharing.");
    const path = historyPath + "/" + enc(runId) + "/shares";
    const panel = document.createElement("dialog");
    panel.className = "v3b-share";
    panel.setAttribute("aria-labelledby", "v3b-share-title");
    panel.innerHTML = `
      <div class="mh"><h1 id="v3b-share-title">Share Report</h1>
        <button class="btn" type="button" data-share="close">Close</button></div>
      <div class="sec"><div class="lbl">Report Mode</div>
        <div class="seg">
          <button class="active" type="button" data-share-mode="client_team" aria-pressed="true">Client / Team</button>
          <button type="button" data-share-mode="public_flex" aria-pressed="false">Public Flex</button>
        </div>
      </div>
      <div class="sec"><div class="lbl">Share Link</div>
        <div class="grid2">
          <button class="btn" type="button" data-share="copy">Copy Link</button>
          <button class="btn" type="button" data-share="preview">Preview Report</button>
          <button class="btn" type="button" data-share="card">Download Share Card</button>
          <button class="btn" type="button" data-share="revoke">Revoke Link</button>
        </div>
      </div>
      <div class="sec"><div class="lbl">Share Card</div>
        <div class="seg">
          <button class="active" type="button" data-share-metric="mention" aria-pressed="true">Mention Rate</button>
          <button type="button" data-share-metric="visibility" aria-pressed="false">Visibility Score</button>
        </div>
        <div class="grid2 v3b-share-images">
          <button class="btn btn-primary" type="button" data-share="image">Copy Image</button>
          <button class="btn" type="button" data-share="png">Download PNG</button>
        </div>
      </div>
      <p class="v3b-share-status" role="status"></p>
      <input class="v3b-share-link" type="url" aria-label="Share link" readonly hidden>
    `;
    const notice = panel.querySelector('[role="status"]');
    const linkField = panel.querySelector("input");
    const links = new Map();
    const readDone = new Set();
    const readInflight = new Map();
    const readGens = new Map();
    let mode = "client_team";
    let metric = "mention";
    let busy = false;
    function readLink(m) {
      if (readDone.has(m)) return Promise.resolve();
      if (readInflight.has(m)) return readInflight.get(m);
      const gen = readGens.get(m) || 0;
      const p = (async () => {
        try {
          const state = await api(path + "?mode=" + enc(m), "GET");
          if ((readGens.get(m) || 0) !== gen) return;
          readDone.add(m);
          if (state && state.path) links.set(m, state.path);
        } catch {
        } finally {
          if (readInflight.get(m) === p) readInflight.delete(m);
        }
      })();
      readInflight.set(m, p);
      return p;
    }
    async function ensureLink() {
      if (links.has(mode)) return links.get(mode);
      await readLink(mode);
      if (links.has(mode)) return links.get(mode);
      const created = await api(path, "POST", { mode });
      assert(created.mode === mode && /^\/snapshots\/shares\/[A-Za-z0-9_-]{43}$/.test(created.path),
        "The server did not return a share link.");
      links.set(mode, created.path);
      return created.path;
    }
    async function card(format) {
      const sharedPath = await ensureLink();
      const { blob: image } = await api(sharedPath + "/card.png?format=" + format + "&metric=" + metric,
        "GET", undefined, true);
      assert(image.type === "image/png", "The server did not return a PNG.");
      return image;
    }
    function select(selector, attribute, value) {
      panel.querySelectorAll(selector).forEach(item => {
        const active = item.dataset[attribute] === value;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });
    }
    panel.addEventListener("click", async event => {
      const control = event.target.closest("button");
      if (!control) {
        if (event.target === panel) {
          const box = panel.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX > box.right ||
              event.clientY < box.top || event.clientY > box.bottom) panel.close();
        }
        return;
      }
      const action = control.dataset.share;
      if (action === "close") return panel.close();
      if (busy) return;
      if (control.dataset.shareMode) {
        mode = control.dataset.shareMode;
        select("[data-share-mode]", "shareMode", mode);
        notice.textContent = "";
        linkField.hidden = true;
        readLink(mode);
        return;
      }
      if (control.dataset.shareMetric) {
        metric = control.dataset.shareMetric;
        select("[data-share-metric]", "shareMetric", metric);
        return;
      }
      if (!action) return;
      busy = true;
      panel.setAttribute("aria-busy", "true");
      notice.textContent = "";
      let preview;
      try {
        if (action === "copy") {
          const shareLink = new URL(await ensureLink(), location.origin).href;
          try {
            await navigator.clipboard.writeText(shareLink);
            notice.textContent = "Link copied.";
          } catch {
            linkField.value = shareLink;
            linkField.hidden = false;
            linkField.select();
            notice.textContent = "Copy the selected link.";
          }
        } else if (action === "preview") {
          preview = window.open("about:blank", "_blank");
          assert(preview, "Allow pop-ups to preview the report.");
          preview.opener = null;
          preview.location.replace(await ensureLink());
        } else if (action === "revoke") {
          const result = await api(path + "?mode=" + enc(mode), "DELETE");
          links.delete(mode);
          readGens.set(mode, (readGens.get(mode) || 0) + 1);
          readDone.add(mode);
          linkField.hidden = true;
          notice.textContent = result.revoked ? "Share links revoked for this mode." : "No active share links for this mode.";
        } else if (action === "image") {
          assert(navigator.clipboard?.write && typeof ClipboardItem === "function",
            "Image copy is unavailable here. Use Download PNG.");
          await navigator.clipboard.write([new ClipboardItem({ "image/png": card("square") })]);
          notice.textContent = "Image copied.";
        } else {
          const image = await card(action === "card" ? "wide" : "square");
          download(image, "citmark-share-card.png");
          notice.textContent = "PNG downloaded.";
        }
      } catch (error) {
        if (preview) preview.close();
        notice.textContent = error.message || "Could not complete the share action.";
      } finally {
        busy = false;
        panel.removeAttribute("aria-busy");
      }
    });
    panel.addEventListener("close", () => {
      panel.remove();
      if (trigger.isConnected) trigger.focus();
    }, { once: true });
    document.body.append(panel);
    panel.showModal();
    readLink(mode);
  }

  function briefSections() {
    const inHistory = view === "tools-p6";
    const baseline = inHistory ? pair?.[0] : earlier();
    const snapshot = (inHistory ? pair?.[1] || archivePoint : current) || current;
    assert(snapshot, "No snapshot available to export.");
    const compared = inHistory ? historyDiff : diff;
    const movers = list(compared).filter(row => row.flip === "Gained" || row.flip === "Dropped");
    const gained = movers.filter(row => row.flip === "Gained");
    const dropped = movers.filter(row => row.flip === "Dropped");
    const topMovers = [...gained.slice(0, 3), ...dropped.slice(0, 3)];
    const publishedRecords = published()
      .filter(draft => !num(timestamp(publishedDate(draft))) || timestamp(publishedDate(draft)) <= byTime(snapshot))
      .sort((a, b) => (timestamp(publishedDate(b)) || 0) - (timestamp(publishedDate(a)) || 0));
    const sections = [
      ["Snapshot & change", [
        date(snapshot.run.started_at, true) + " · " + pct(snapshot.value),
        fmt(snapshot.h) + " mentions across " + fmt(snapshot.n) + " valid standard answers.",
        baseline && num(snapshot.value) && num(baseline.value)
          ? delta(snapshot.value, baseline.value) + " vs " + date(baseline.run.started_at, true)
          : "No comparable earlier snapshot.",
      ]],
      ["Question Movers", compared?.length ? [
        gained.length + " gained · " + dropped.length + " dropped (question × engine comparisons).",
        ...topMovers.map(row => row.flip + " · " + (engines[seat(row.engine)]?.[0] || row.engine) + " · " + row.text),
      ] : ["Comparable question results are unavailable."]],
      ["Published rewrites", publishedRecords.length ? publishedRecords.map(draft => {
        const question = draft.question_text ? " · " + draft.question_text : "";
        return publicationLabel(draft) + " · " + (draftName(draft) || str(draft.claim_excerpt)) + question;
      }) : [!publicationReadFailed() ? "No published rewrites recorded by this snapshot." : "Published rewrite records are unavailable for this view."]],
      ["Next actions", [
        ...(dropped.length ? ["Inspect a lost mention: " + dropped[0].text] : ["Inspect an unanswered or weak question in AI Answers."]),
        "Review an official source and publish a verified correction where needed.",
        "Re-run the same question set after publishing and compare the answers.",
      ]],
    ];
    if(!inHistory){
      const standard=fusStandard(snapshot),ext=fusExtended(snapshot),set=fusSelection(snapshot);
      sections[0]=["Standard-engine rolling window",[date(snapshot.run.started_at,true)+" · "+(standard?pct(standard.rate):"—"),standard?fmt(standard.hits)+" mentions in "+fmt(standard.returned)+" valid window answers.":"Window score unavailable for this engine selection.",fusStandardLabel(snapshot)]];
      if(set.extendedIds.length)sections.splice(1,0,["Extended-engine rolling window",[ext?pct(ext.rate)+" · "+fmt(ext.hits)+"/"+fmt(ext.returned)+" valid answers":"Extended-engine window unavailable.",set.extendedIds.map(aaNames).join(" · "),"Excluded from the standard score."]]);
    }
    return sections;
  }
  function previewBrief(source) {
    const sections = briefSections();
    const article = sections.map(([label, lines]) =>
      `<section><h3>${esc(label)}</h3><ul>${lines.map(line => `<li>${esc(line)}</li>`).join("")}</ul></section>`,
    ).join("");
    open("Snapshot brief", brand.name, `<article class="brief-content">${article}</article><div class="actions">
      ${button("Print / save PDF", "printBrief", "", "btn-primary")}${button("Download Markdown", "downloadBrief")}
    </div>`, source);
  }
  async function action(k, v, el) {
    if (k === "reload") {
      location.reload();
      return;
    }
    if (stopped) return;
    const idx = Number(v),
      token = epoch;
    switch (k) {
      case "close":
        return close();
      case "retryRec": {
        const rid = current?.run?.run_id;
        const meta = runs.find((r) => r.run_id === rid);
        if (meta) {
          details.delete(rid);
          current = await fetchDetail(meta);
        }
        return render();
      }
      case "copySupport":return copy("support@citmark.com", "Email copied.", "Copy failed \u2014 please copy the address manually.");
      case "removeMember":return confirm("Remove member?", "This person will lose workspace access.", "Remove", "deleteMember",v);
      case "deleteMember":
      case "changeRole":{
        const [id,level]=v.split(":");
        assert(owner()&&safeId(id)&&id!==identity.user_id);
        const remove=k==="deleteMember";
        assert(remove||["owner","member","viewer"].includes(level));
        await api(teamPath()+"/members/"+enc(id),remove?"DELETE":"PATCH",remove?undefined:{role:level});
        return render();
      }
      case "removeLogo": return saveLogo(null);
      case "newBrand":
        assert(canCreate() && editable());
        return openCompact("Workspace","Add brand",field("bnName","Brand name")+field("bnDomain","Website")+button("Add brand","createBrand","","btn-primary"));
      case "pageHelp": {
        const guide = pageGuide();
        if (!guide) return;
        const key = guideKey();
        const pageName = group()?.[1] || menu.find(([route]) => route === key)?.[1] ||
          (key === "tools-p6" ? "History" : "Workspace");
        if (dialog.open) close();
        return open("How this page works", pageName, `<div class="v-help">
          <ol class="step-list">${guide[1].split("|").map((tip, index) =>
            `<li class="step-item"><span class="step-num" aria-hidden="true">${index + 1}</span><span class="step-text">${esc(tip)}</span></li>`,
          ).join("")}</ol>
          <div class="ex-box"><h3 class="ex-lbl">Typical example</h3><p class="ex-quote">${esc(guide[2])}</p></div>
          <div class="hd-foot">${key === "brand-edit" ? "Editing domains uses 0 runs · " : ""}Press Esc to close</div>
          </div>`, el, false);
      }
      case "bell":return alerts();
      case "markAll":
      case "readEvent":{
        const matches=events().filter(e=>k==="markAll"||e.key===v);
        for(const e of matches)localStorage.setItem(e.key,"1");
        refreshBell();
        if(k==="markAll")return alerts();
        if(matches[0]?.route==="questions")filter="wrong";
        if(matches.length){
          if(matches[0].route==="inbox")selected=waiting().find(d=>v.endsWith(":draft_"+d.draft_id))?.draft_id;
          return navigate(matches[0].route);
        }
        return;
      }
      case "account":
        return account();
      case "dismiss":
        $("guide").replaceChildren();
        return;
      case "logout":
        await api("/auth/logout", "POST");
        stop("Signed out.", true);
        location.assign("/");
        return;
      case "search":
        return findPage();
      case "upgrade":
        return offer("growth");
      case "offer":
        return offer(v);
      case "pricingCycle":
        assert(v === "monthly" || v === "quarterly");
        pricingCycle = v;
        await render();
        document.querySelector('[data-act="pricingCycle"][aria-pressed="true"]')?.focus();
        return;
      case "viewRunPacks":
        return viewRunPacks();
      case "brandSlots": {
        assert(permitted("/billing/brand-slots", "POST"));
        const units = Number(v);
        assert(Number.isInteger(units) && units >= 0 && units <= 10);
        try {
          const result = await api("/billing/brand-slots", "POST", { units });
          if (result.action !== "checkout") return render();
          const notice = str(result.notice);
          const url = cleanUrl(result.checkout_url);
          assert(notice && url.startsWith("https://"), "Checkout unavailable.");
          return openCompact(
            "Billing",
            "Brand Slots",
            `<p>${esc(notice)}</p><div class="actions"><a class="btn-primary" rel="noopener noreferrer" href="${esc(url)}">Continue to checkout</a>${button("Close", "close")}</div>`,
            el,
          );
        } catch (error) {
          if (!stopped) say(error.message || "Checkout unavailable.");
        }
        return;
      }
      case "topup": {
        assert(plan.track && editable() && packOffers().some(([sku]) => sku === v), "This pack is unavailable.");
        const message = el.closest(".pack-card").querySelector(".settings-pack-message");
        message.hidden = true;
        message.textContent = "";
        const blocked = packUpgradeBlocks.get(el)?.get(v);
        if (blocked) return openPackUpgrade(blocked, el);
        const url = location.origin + "/dashboard/";
        try {
          const r = await post("/billing/checkout/pack", { pack: v, success_url: url, cancel_url: url });
          const to = cleanUrl(r.checkout_url, true);
          assert(
            to && (to.startsWith("https://") || new URL(to).origin === location.origin),
            "Checkout unavailable.",
          );
          location.assign(to);
        } catch (error) {
          if (stopped || !el.isConnected) return;
          if (error.status === 422 && ["pack_upgrade_growth", "pack_upgrade_team"].includes(error.code)) {
            const blocks = packUpgradeBlocks.get(el) || new Map();
            blocks.set(v, error.code);
            packUpgradeBlocks.set(el, blocks);
            if (el.dataset.val === v) openPackUpgrade(error.code, el);
          } else if (el.dataset.val === v) {
            message.textContent = error.message || "Checkout unavailable.";
            message.hidden = false;
            message.scrollIntoView({ block: "nearest" });
          }
        }
        return;
      }
      case "brand":
        assert(plan.team && brands.some((b) => b.id === v));
        return switchBrand(v);
      case "obCreate": {
        const name = textValue("obName"),
          dom = textValue("obDomain");
        assert(name && dom, "Enter your website domain and brand name.");
        const b = await post("/brands", { name, domain: dom });
        assert(safeId(b.id));
        brand = b;
        if (!brands.some((x) => x.id === b.id)) brands.unshift(b);
        emit("dashboard:brand");
        obStep = 2;
        view = "onboarding";
        return render();
      }
      case "obRivals": {
        assert(brand && safeId(brand.id));
        const domains = {};
        for (let i = 0; i < 3; i++) {
          const rn = textValue("obRivalName" + i),
            rd = textValue("obRivalDom" + i);
          if (rn && rd) domains[rn] = rd;
          else if (rd && !rn) {
            const clean = rd.replace(/^https?:\/\/(www\.)?/, "").split(/[/?#]/)[0];
            if (clean) domains[clean.split(".")[0]] = rd;
          }
        }
        if (Object.keys(domains).length) {
          const res = await api(brandPath() + "/competitor-domains", "PUT", {
            domains,
          });
          brand.competitor_domains = res.competitor_domains || domains;
        }
        obStep = 3;
        view = "onboarding";
        return render();
      }
      case "obSkip":
        obStep = 3;
        view = "onboarding";
        return render();
      case "createBrand": {
        const name = textValue("bnName"),
          domain = textValue("bnDomain");
        assert(name && domain, "Enter a brand name and domain.");
        const b = await post("/brands", { name, domain });
        assert(safeId(b.id));
        location.assign("/dashboard/?brand=" + enc(b.id));
        return;
      }
      case "saveBrand": {
        const payload = {}, form = all("#brandDiagnosis :is(input, textarea)");
        for (const [key, id] of [
          ["name", "brandNameInput"],
          ["domain", "brandDomainInput"],
        ]) {
          const x = textValue(id);
          assert(x, "Enter a name and domain.");
          if (x !== brand[key]) payload[key] = x;
        }
        const withDetails = form.length > 0 && (v === "diagnosis" || form.some(x => x.value !== x.defaultValue));
        if (withDetails) {
          const { name, details } = readDiagnosisForm("diag");
          if (name && (name !== brand.name || isPlaceholderName())) payload.name = name;
          Object.assign(payload, details);
        }
        if (!Object.keys(payload).length) return say("No changes to save.");
        const target = linkedDiagnosis()?.order_id;
        const r = await api(brandPath(), "PATCH", payload).catch(diagnosisRefused);
        if (stopped || !r) return;
        assert((!r.id || r.id === brand.id) && r.name && r.domain);
        Object.assign(brand, { name: r.name, domain: r.domain });
        emit("dashboard:brand");
        chrome();
        for (const [key, id] of [["name", "brandNameInput"], ["domain", "brandDomainInput"]]) if ($(id)) $(id).value = brand[key];
        const save = document.querySelector('[data-act="saveBrand"][data-val=""]');
        if (save) save.disabled = true;
        const stored = list(r.diagnosis_orders).some((x) => x?.order_id === target);
        mergeDiagnosisOrders(r.diagnosis_orders);
        paintDiagnosis(withDetails && stored ? "diag" : "");
        // A brand save that reports no order didn't store the details.
        assert(!withDetails || stored, "Your diagnosis details weren't saved. Try again in a moment, or use the link in your confirmation email.");
        if (v) document.querySelector('[data-act="saveBrand"][data-val="diagnosis"]')?.focus({ preventScroll: true });
        const now = withDetails && findOrder(target);
        say(now ? `Saved. ${diagnosisStatusLine(now)}` : "Brand saved.");
        return;
      }
      case "saveDiagnosisOrder": {
        const now = findOrder(v);
        assert(now, errors.order_not_found);
        const form = document.querySelector(`[data-act="saveDiagnosisOrder"][data-val="${CSS.escape(v)}"]`)?.closest("[data-form]")?.dataset.form;
        assert(form, errors.order_not_found);
        const { name, site, details } = readDiagnosisForm(form);
        const payload = {
          ...(name && name !== now.brand_name ? { brand_name: name } : {}),
          ...(site && site !== now.brand_domain ? { brand_domain: site } : {}),
          ...details,
        };
        if (!Object.keys(payload).length) return say("No changes to save.");
        const r = await post("/diagnosis/orders/" + enc(v) + "/profile", payload).catch(diagnosisRefused);
        if (stopped || !r) return;
        mergeDiagnosisOrders([r]);
        paintDiagnosis(form);
        // Wait for other typed orders before the page is redrawn around the new brand.
        if (!brand && !all("#diagnosisSections :is(input, textarea)").some(x => x.value !== x.defaultValue)) {
          if (await adoptDiagnosisBrand()) {
            pointerError = false;
            emit("dashboard:brand");
            loadBrand();
          }
          if (stopped) return;
          await render(true);
          if (stopped) return;
        }
        document.querySelector("#diagnosisSections .br-save")?.focus({ preventScroll: true });
        say(`Saved. ${diagnosisStatusLine(r)}`);
        return;
      }
      case "catToggle": {
        assert(brand && safeId(brand.id));
        if (catPanel && catPanel.brandId === brand.id) { catPanel = null; catSend = null; }
        else catPanel = { brandId: brand.id, query: "" };
        return render();
      }
      case "catRequest": {
        assert(brand && safeId(brand.id));
        const key = String(v || "");
        const intent = key === "__none__" ? "none_fit" : key;
        catSend = { brandId: brand.id, key, error: "" };
        render();
        try {
          const r = await api(brandPath(), "PATCH", { category_intent: intent });
          catPanel = null;
          catSend = null;
          applyCategoryResult(r);
        } catch (e) {
          catSend = { brandId: brand.id, key, error: "Couldn't send the request. Try again." };
        }
        return render();
      }
      case "catWithdraw": {
        assert(brand && safeId(brand.id));
        try {
          const r = await api(brandPath(), "PATCH", { category_intent: "withdraw" });
          for (const f of ["category_key", "category_needs_review", "category_method", "category_confidence"])
            brand[f] = r?.[f] ?? null;
          brand.category_intent_pending = r?.category_intent_pending ?? null;
          const row = brands.find((x) => x.id === brand.id);
          if (row && row !== brand) Object.assign(row, brand);
          emit("dashboard:brand");
          say(CATEGORY_RESULT_COPY.withdrawn);
        } catch (e) {
          say(e.message || "Could not withdraw the request. Try again.");
        }
        return render();
      }
      case "catChangeGo": {
        assert(brand && safeId(brand.id));
        catPanel = { brandId: brand.id, query: "" };
        return navigate("brand-edit");
      }
      case "catWithdrawCard": {
        assert(brand && safeId(brand.id));
        try {
          const r = await api(brandPath(), "PATCH", { category_intent: "withdraw" });
          for (const f of ["category_key", "category_needs_review", "category_method", "category_confidence"])
            brand[f] = r?.[f] ?? null;
          brand.category_intent_pending = r?.category_intent_pending ?? null;
          const row = brands.find((x) => x.id === brand.id);
          if (row && row !== brand) Object.assign(row, brand);
          emit("dashboard:brand");
          catPanel = { brandId: brand.id, query: "" };
          if (view === "overview") await navigate("brand-edit");
          else await render();
          say(CATEGORY_RESULT_COPY.withdrawn);
          return;
        } catch (e) {
          say(e.message || "Could not withdraw the request. Try again.");
          return;
        }
      }
      case "catChangeEntry":
        return openEntryCategory();
      case "catWithdrawEntry": {
        assert(brand && safeId(brand.id) && editable());
        try {
          const r = await api(brandPath(), "PATCH", { category_intent: "withdraw" });
          for (const f of ["category_key", "category_needs_review", "category_method", "category_confidence"])
            brand[f] = r?.[f] ?? null;
          brand.category_intent_pending = r?.category_intent_pending ?? null;
          const row = brands.find((x) => x.id === brand.id);
          if (row && row !== brand) Object.assign(row, brand);
          emit("dashboard:brand");
          await openEntryCategory();
          return say(CATEGORY_RESULT_COPY.withdrawn);
        } catch (e) {
          say(e.message || "Could not withdraw the request. Try again.");
          return;
        }
      }
      case "brandAddRival":
      case "brandRemoveRival": {
        assert(editable() && brand);
        const selectedBrand = brand;
        const domains = { ...selectedBrand.competitor_domains };
        if (k === "brandAddRival") {
          const value = normalizedRival(textValue("brandRivalInput"));
          assert(value, "Enter a domain like example.com.");
          assert(value !== normalizedRival(selectedBrand.domain), "Enter a domain other than your own.");
          assert(Object.keys(domains).length < RIVAL_CAP, `This list is full (${RIVAL_CAP} competitor domains). Remove one to add another.`);
          assert(!Object.hasOwn(domains, value) && !Object.values(domains).some(domain => normalizedRival(domain) === value),
            "That rival domain is already listed.");
          domains[value] = value;
        } else {
          assert(Object.hasOwn(domains, v), "That rival domain is no longer listed.");
          delete domains[v];
        }
        const result = await api(brandPath() + "/competitor-domains", "PUT", { domains });
        selectedBrand.competitor_domains = result.competitor_domains || domains;
        if (brand !== selectedBrand || !el.isConnected) return;
        updateBrandSection("brandCompetitors", brandCompetitors());
        $("brandRivalInput")?.focus({ preventScroll: true });
        say(k === "brandAddRival" ? "Rival added." : "Rival removed.");
        return;
      }
      case "dwToggle": {
        assert(editable() && dwDraft);
        dwDraft.enabled = !dwDraft.enabled;
        dwMsg = "";
        dwMsgKind = "";
        paintDwSettings();
        return;
      }
      case "dwSetup": {
        await navigate("plan");
        $("dwSettings")?.scrollIntoView({ block: "start" });
        return;
      }
      case "dwRetryBank": {
        if (dwDraft) {
          dwBankFailed.delete(dwDraft.workspace_id);
          await dwQuestionsFor(dwDraft.workspace_id);
          paintDwSettings();
        }
        return;
      }
      case "dwRetryLoad": {
        dwPromise = null; dwLoadFailed = false;
        await dwData();
        const host = $("dwSettings");
        if (host) { const html = await dwSettingsSection(); if (html) host.outerHTML = html; else host.remove(); }
        return;
      }
      case "dwSave": {
        assert(editable() && dwDraft);
        const brandId = dwDraft.workspace_id || null;
        const payload = { enabled: dwDraft.enabled, brand_id: brandId, workspace_id: brandId,
          questions: [...dwDraft.selected].map(([id, tx]) => tx ? { id, text: tx } : id) };
        const closing = payload.enabled === false;
        try {
          const saved = await api("/billing/daily-watch", "PUT", payload);
          if (closing) {
            const turnedOff = saved?.enabled === false;
            const selectionSaved = turnedOff && dwCloseSelectionSaved(saved, payload);
            dailyWatch = { ...(dailyWatch || {}), enabled: !!saved?.enabled,
              workspace_id: saved?.workspace_id ?? dailyWatch?.workspace_id ?? payload.workspace_id,
              brand_id: selectionSaved ? (str(saved?.brand_id) || payload.brand_id) : (dailyWatch?.brand_id || null),
              questions: selectionSaved ? list(saved?.questions) : list(dailyWatch?.questions),
              selection_saved: saved?.selection_saved, selection_error: saved?.selection_error ?? null };
            if (selectionSaved) {
              dwDraftInit();
              dwMsg = "Saved.";
              dwMsgKind = "";
            } else if (turnedOff) {
              dwDraft.enabled = false;
              dwMsg = DW_CLOSE_UNSAVED;
              dwMsgKind = "error";
            } else {
              dwMsg = "Could not save your Daily Watch settings. Your changes are still here \u2014 try again.";
              dwMsgKind = "error";
            }
          } else {
            dailyWatch = { ...(dailyWatch || {}), enabled: !!saved?.enabled,
              workspace_id: saved?.workspace_id ?? payload.workspace_id,
              brand_id: str(saved?.brand_id) || payload.brand_id,
              questions: list(saved?.questions) };
            dwDraftInit();
            dwMsg = "Saved.";
            dwMsgKind = "";
          }
          fusRefillWatch();
        } catch (err) {
          dwMsg = err?.status === 422 && str(err?.code) && !Object.hasOwn(errors, err.code)
            ? err.code : "Could not save your Daily Watch settings. Your changes are still here \u2014 try again.";
          dwMsgKind = "error";
        }
        paintDwSettings();
        return;
      }
      case "brandToggleStandard":
      case "brandToggleAddon": {
        assert(editable() && brandSettings?.id === brand?.id && brandSettings.engines);
        const settings = brandSettings, config = settings.engines;
        const standard = k === "brandToggleStandard";
        const key = standard ? "standard_engines" : "extended_engines";
        if (!brandEnginesDraft) brandEnginesDraft = {
          standard_engines: [...config.standard_engines],
          extended_engines: [...config.extended_engines],
        };
        const draft = brandEnginesDraft;
        const current = draft[key];
        const enabled = current.includes(v);
        if (standard) {
          assert(brandStandardEngines.some(([id]) => id === v) &&
            (!Array.isArray(config.available_standard_engines) || config.available_standard_engines.includes(v)));
          assert(!enabled || current.length > 1, "Keep at least one standard engine selected.");
        } else {
          assert(brandCanUseAddons(config) && addonRows(config).some(([id]) => id === v) &&
            config.available_extended_engines.some(item => item?.engine === v && (item.configured === true || enabled)),
            "This optional engine is unavailable.");
        }
        draft[key] = enabled ? current.filter(id => id !== v) : [...current, v];
        updateBrandSection("brandEngines", brandEngineSection(config), k, v);
        if ($("brandCadence")) updateBrandSection("brandCadence", brandScheduleSection(settings.schedule));
        return;
      }
      case "brandSaveEngines": {
        assert(editable() && brandSettings?.id === brand?.id && brandSettings.engines && brandEnginesDraft);
        const settings = brandSettings;
        const payload = {
          standard_engines: [...brandEnginesDraft.standard_engines],
          extended_engines: [...brandEnginesDraft.extended_engines],
        };
        const result = await api(brandPath() + "/engines", "PUT", payload);
        assert(validBrandEngines(result, settings.id));
        if (brandSettings !== settings || !el.isConnected) return;
        settings.engines = result;
        brandEnginesDraft = null;
        updateBrandSection("brandEngines", brandEngineSection(result), "brandSaveEngines", "");
        if ($("brandCadence")) updateBrandSection("brandCadence", brandScheduleSection(settings.schedule));
        say("Engine settings saved.");
        return;
      }
      case "schedRetryLoad": {
        if (brand) {
          const doc = await loadScheduleDoc(brand.id);
          if (brandSettings?.id === brand.id) brandSettings.schedule = doc;
          if ($("brandCadence")) updateBrandSection("brandCadence", brandScheduleSection(doc), "", "");
          if ($("brandSchedulePanel")) updateBrandSection("brandSchedulePanel", brandSchedulePanelInner(doc), "", "");
        }
        return;
      }
      case "schedSetCadence": {
        assert(editable() && brandSettings?.id === brand?.id && brandSettings.schedule &&
          schedCadences.some(([key]) => key === v));
        await putSchedule({ enabled: true, cadence: v });
        return;
      }
      case "schedPause": {
        assert(editable() && brandSettings?.id === brand?.id && brandSettings.schedule);
        await putSchedule({ enabled: false });
        return;
      }
      case "schedResume": {
        assert(editable() && brandSettings?.id === brand?.id && brandSettings.schedule);
        await putSchedule({ enabled: true, cadence: brandSettings.schedule.cadence || "weekly" });
        return;
      }
      case "schedPanelToggle": {
        assert(editable() && brandSettings?.id === brand?.id && brandSettings.schedule);
        const doc = brandSettings.schedule;
        if (doc.enabled) await putSchedule({ enabled: false });
        else await putSchedule({ enabled: true, cadence: schedPanelCadence || doc.cadence || "weekly" });
        return;
      }
      case "gotoRivals": {
        const section = $("brandCompetitors");
        if (section) {
          section.scrollIntoView({ block: "start" });
          $("brandRivalInput")?.focus({ preventScroll: true });
        }
        return;
      }
      case "confirmDeleteBrand":
        assert(canDeleteBrand() && brand.id === v);
        return openCompact("Brand & Rivals", "Delete Brand", `<div class="br-confirm">
          ${note(`Type ${brand.name} to confirm removal of this brand and its snapshots from your dashboard.`)}
          ${field("brandDeleteName", "Brand name", "", "text", 'autocomplete="off"')}
          <div class="actions">
            ${button("Cancel", "close", "", "br-btn")}
            ${button("Delete Brand", "deleteBrand", v, "br-btn br-delete", "disabled")}
          </div>
        </div>`, el);
      case "deleteBrand": {
        assert(canDeleteBrand() && brand.id === v && $("brandDeleteName")?.value === brand.name,
          "Enter the exact brand name to confirm.");
        const result = await api(brandPath(), "DELETE");
        assert(result.brand_id === v && result.deleted === true);
        location.assign("/dashboard/brand-edit");
        return;
      }
      case "editCompetitors":
        return competitorEditor(el);
      case "addRivalField": {
        const rows = main.querySelector("#rivalRows");
        assert(rows && rows.children.length < RIVAL_CAP, `This list is full (${RIVAL_CAP} competitor domains). Remove one to add another.`);
        rows.insertAdjacentHTML("beforeend", `<div class="field" data-rival=""><label>Rival domain</label><input type="text" inputmode="url" placeholder="example.com"><button type="button" class="del-btn" data-act="dropRival" data-val="" aria-label="Remove competitor">×</button></div>`);
        return rows.lastElementChild.querySelector("input").focus();
      }
      case "addRival": {
        const scope = el.closest(".competitor-editor") || main;
        const rows = scope.querySelector("#rivalRows");
        assert(rows && rows.children.length < RIVAL_CAP, `This list is full (${RIVAL_CAP} competitor domains). Remove one to add another.`);
        rows.insertAdjacentHTML("beforeend", rivalRow("", Date.now(), true));
        return rows.lastElementChild.querySelector("input").focus();
      }
      case "srcMore": {
        const box = $("srcMore");
        assert(box, "Source list unavailable.");
        const open = box.hidden;
        box.hidden = !open;
        el.setAttribute("aria-expanded", String(open));
        el.textContent = open ? "Hide" : `+ ${v} more sources`;
        return;
      }
      case "dropRival":return el.closest("[data-rival]").remove();
      case "rivalStage": {
        const draft = rivalsEnsureDraft();
        if (draft[Number(v)]) draft[Number(v)].pending = true;
        paintRivals();
        return;
      }
      case "rivalUndo": {
        const draft = rivalsEnsureDraft();
        if (draft[Number(v)]) draft[Number(v)].pending = false;
        paintRivals();
        return;
      }
      case "rivalDropNew": {
        const draft = rivalsEnsureDraft();
        draft.splice(Number(v), 1);
        paintRivals();
        return;
      }
      case "rivalAdd": {
        const draft = rivalsEnsureDraft();
        assert(draft.filter(r => !r.pending).length < RIVAL_CAP, `This list is full (${RIVAL_CAP} competitor domains). Remove one to add another.`);
        draft.push({ name: "", domain: "", pending: false, isNew: true });
        paintRivals();
        document.querySelector(`[data-rival-name="${draft.length - 1}"]`)?.focus();
        return;
      }
      case "rivalsCancel": {
        rivalsDraft = null;
        paintRivals();
        return;
      }
      case "rivalsSave": {
        const rows = rivalsDraft || rivalsRows();
        const domains = Object.create(null);
        for (const r of rows) {
          if (r.pending) continue;
          const val = (r.domain || "").trim().toLowerCase();
          if (!val) continue;
          assert(validRival(val), "Enter a domain like example.com.");
          assert(!Object.values(domains).includes(val), "Enter each domain only once.");
          const name = (r.name || "").trim() || val;
          assert(!Object.hasOwn(domains, name), "Duplicate rival.");
          domains[name] = val;
        }
        const d = await api(brandPath() + "/competitor-domains", "PUT", { domains });
        brand.competitor_domains = d.competitor_domains || domains;
        brand.competitors = Object.keys(brand.competitor_domains);
        rivalsDraft = null;
        paintRivals();
        say("Competitor domains saved.");
        return;
      }
      case "domains": {
        const domains=Object.create(null);
        for(const item of all("[data-rival]", el.closest(".competitor-editor") || main)){
          const val=item.querySelector("input").value.trim();
          if(!val)continue;
          assert(validRival(val),"Enter a domain like example.com.");
          assert(!Object.values(domains).includes(val.toLowerCase()), "Enter each domain only once.");
          const name=item.dataset.rival||val;
          assert(!Object.hasOwn(domains,name),"Duplicate rival.");
          domains[name]=val.toLowerCase();
        }
        const d = await api(brandPath() + "/competitor-domains", "PUT", {
          domains,
        });
        brand.competitor_domains = d.competitor_domains || domains;
        if (el.closest(".competitor-editor")) await render();
        say("Competitor domains saved.");
        return;
      }
      case "run":
        if (diag()) return offer("growth");
        return openRunBrief(el);
      case "retest":
        if (diag()) return offer("growth");
        return openRunBrief(el, { retest: true });
      case "snapshotSuggest": {
        say("");
        const category = brand?.category_key || "";
        if (!Object.hasOwn(__CFG_CATEGORIES, category)) return;
        return suggestSnapshotQuestions(category);
      }
      case "snapshotToggleRival":
        say("");
        setup.showRivalInput = !setup.showRivalInput;
        renderSnapshotRivals();
        if (setup.showRivalInput) $("snapshotRivalInput")?.focus();
        return;
      case "snapshotRetryBalance":
        await readBillingView();
        return;
      case "startRun":
        return run();
      case "createApiKeyPrompt":
        assert(plan.team && editable() && apiKeysState.status === "ready");
        return openApiKeyCreateModal(el);
      case "copyCreatedApiKey":
        return copy(pendingCreatedApiKey);
      case "revokeApiKeyPrompt":
        assert(plan.team && editable());
        return openApiKeyRevokeModal(v, el);
      case "revokeApiKey":
        assert(plan.team && editable() && safeId(v));
        try {
          await api(teamPath() + "/api-keys/" + enc(v), "DELETE");
        } catch (error) {
          $("dialogFeedback").textContent =
            !error?.status || [404, 405, 501, 503].includes(error.status)
              ? "API key revocation is not enabled on this server yet."
              : error.message || "Could not revoke API key. Please retry.";
          return;
        }
        apiKeysState = {
          ...apiKeysState,
          keys: apiKeysState.keys.filter(k => k.id !== v),
        };
        close();
        refreshDeveloperPart();
        say("API key revoked.");
        return;
      case "reloadApiKeys": {
        const html = await developerSettings();
        if (epoch === token && $("part-developer")) $("part-developer").innerHTML = html;
        return;
      }
      case "createMcpTokenPrompt":
        assert(mcpEligible() && editable() && mcpTokensState.status === "ready");
        return openMcpTokenCreateModal(el);
      case "copyCreatedMcpToken":
        return copy(pendingCreatedMcpToken);
      case "revokeMcpTokenPrompt":
        assert(mcpEligible() && editable());
        return openMcpTokenRevokeModal(v, el);
      case "revokeMcpToken":
        assert(mcpEligible() && editable() && safeId(v));
        try {
          await api(teamPath() + "/mcp-tokens/" + enc(v), "DELETE");
        } catch (error) {
          $("dialogFeedback").textContent =
            !error?.status || [404, 405, 501, 503].includes(error.status)
              ? "MCP token revocation is not enabled on this server yet."
              : error.message || "Could not revoke MCP token. Please retry.";
          return;
        }
        mcpTokensState = {
          ...mcpTokensState,
          tokens: mcpTokensState.tokens.filter(t => t.id !== v),
        };
        close();
        refreshDeveloperPart();
        say("MCP token revoked.");
        return;
      case "reloadMcpTokens": {
        const html = await developerSettings();
        if (epoch === token && $("part-developer")) $("part-developer").innerHTML = html;
        return;
      }
      case "pref": {
        if (el.disabled || el.getAttribute("aria-disabled") === "true") return;
        assert(
          ["email_negative", "email_changes"].includes(v) &&
            typeof prefs?.[v] === "boolean",
        );
        const switches = all('button[data-act="pref"]:enabled', $("part-notifications"));
        switches.forEach(control => control.setAttribute("aria-disabled", "true"));
        el.setAttribute("aria-busy", "true");
        toast("Saving\u2026");
        try {
          const result = await api("/notifications/prefs", "PUT", { [v]: !prefs[v] });
          if (epoch !== token) return;
          assert(typeof result?.[v] === "boolean");
          prefs[v] = result[v];
          el.setAttribute("aria-checked", prefs[v]);
          { const slot = $("prefSaveError"); if (slot) slot.textContent = ""; }
          toast("Preferences saved.");
        } catch {
          if (epoch === token && !stopped) { const slot = $("prefSaveError"); if (slot) slot.textContent = "Could not save your alert settings. Your changes are still here — try again."; }
        } finally {
          switches.forEach(control => control.removeAttribute("aria-disabled"));
          el.removeAttribute("aria-busy");
        }
        return;
      }
      case "settingsInvoices": {
        const target = $("part-billing");
        const heading = target?.querySelector("h2");
        if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
        target?.scrollIntoView({ block: "start" });
        return;
      }
      case "retryAccount":
        return render();
      case "goPlan":
        return navigate("plan");
      case "passwordPrompt":
        return confirm("Change Password", "Send a password reset link to your verified sign-in email?", "Send Reset Link", "reset");
      case "deleteAccountPrompt": {
        openCompact("Account & Security", "Delete your account?",
          note("This permanently deletes your account and all of its data. This cannot be undone. Deletion is handled by our support team \u2014 confirming opens an email with your request.") +
          '<label class="sc-check"><input type="checkbox" id="delAck" /><span>I understand this cannot be undone.</span></label>' +
          '<div class="actions">' + button("Request deletion", "deleteAccountConfirm", "", "btn-danger", "disabled") + button("Keep my account", "close") + '</div>', el);
        const ack = $("delAck"), confirmBtn = dialog.querySelector('button[data-act="deleteAccountConfirm"]');
        if (ack && confirmBtn) ack.onchange = () => { confirmBtn.disabled = !ack.checked; };
        return;
      }
      case "deleteAccountConfirm": {
        openCompact("Account & Security", "Request deletion",
          note("Your mail app should open with your request \u2014 it reaches us when you press send.") +
          '<div class="actions">' + button("Done", "close") + '</div>', el);
        setTimeout(() => { location.href = "mailto:support@citmark.com?subject=" + enc("Account deletion request"); }, 350);
        return;
      }
      case "exportWorkspace": {
        const exportBrandId = brand?.id;
        assert(safeId(exportBrandId), "Select a brand to export.");
        el.disabled = true;
        el.textContent = "Preparing…";
        try {
        const [data, history] = await Promise.all([api("/brands"), api(historyPath + "?brand=" + enc(exportBrandId) + "&limit=50")]);
        if (!Array.isArray(history?.runs)) return;
        if (epoch !== token || stopped || brand?.id !== exportBrandId) return;
        const exportData = {
          exported_at: new Date().toISOString(),
          brand: list(data.brands).find(item => item.id === brand?.id) || brand,
          snapshot_history: history.runs.filter(r => r.brand_id === exportBrandId),
        };
        return download(new Blob([JSON.stringify(exportData, null, 2)], {type:"application/json"}), "citmark-brand.json");
        } finally { el.disabled = false; el.textContent = "Export JSON"; }
      }
      case "reset": {
        el.disabled = true;
        const label = el.textContent;
        el.textContent = "Sending\u2026";
        try {
          const me = await refreshIdentity();
          assert(me.email);
          await post("/auth/forgot-password", { email: me.email });
          say("Reset link sent. Check your inbox.");
        } finally { el.disabled = false; el.textContent = label; }
        return;
      }
      case "invite": {
        assert(plan.team);
        const email = textValue("inviteEmail"),
          role = textValue("inviteRole");
        assert(
          email &&
            $("inviteEmail").checkValidity() &&
            ["member", "viewer"].includes(role),
          "Check the email address and role.",
        );
        await refreshIdentity();
        const r = await post(teamPath() + "/invites", { email, role });
        if (epoch !== token) return;
        await render();
        if ($("invitation"))
          $("invitation").textContent =
            r.email_sent === false
              ? "Email unavailable. " + (r.invite_link || "Contact support.")
              : "Invite sent to " + email;
        return;
      }
      case "runStatus":
        return openRunDrawer(el);
      case "viewReady":
        if (view === "snapshot-report") { location.assign(urlFor("overview")); return; }
        runReady = false;
        await readSnapshots();
        await navigate("overview");
        return;
      case "replayRun":
        return rvReplay();
      case "returnReport":
        return navigate("overview");
      case "clientReportSeat":
        return openClientReportSeat(el);
      case "shareReport":
        return openShareReport(el, v);
      case "srExport":
        return srExportBrief(el);
      case "srDownload": {
        assert(srContext && view==="snapshot-report" && srCurrent(srContext.m.run.run_id));
        const lines = ["# " + brand.name, ...window.CitMarkSnapshotReport.brief(srContext).flatMap(([title, entries]) => ["", "## " + title, ...entries.map(t => "- " + t)])];
        return download(new Blob([lines.join("\n")],{type:"text/markdown"}),"citmark-snapshot-brief.md");
      }
      case "srVoice": {
        assert(srContext && view==="snapshot-report");
        const track = srVoiceTracks(srContext.m)[v];
        const a = $("srVoiceAudio");
        if (track && a) { a.src=track; a.load(); }
        return;
      }
      case "brief":
        return previewBrief(el);
      case "printBrief":
        assert(dialog.open && dialog.querySelector(".brief-content"));
        window.print();
        return;
      case "downloadBrief": {
        const lines = ["# " + brand.name, ...briefSections().flatMap(([label, entries]) =>
          ["", "## " + label, ...entries.map(text => "- " + text)],
        )];
        return download(new Blob([lines.join("\n")], { type: "text/markdown" }), "citmark-brief.md");
      }
      case "range":
        assert(idx === 30 || idx === 90);
        range = idx;
        all('[data-act="range"]').forEach((b) => {
          b.classList.toggle("on", b === el);
          b.setAttribute("aria-pressed", String(b === el));
        });
        return chart();
      case "filter":
        readingAnswersExpanded = true;
        filter = v;
        await render();
        document.querySelector(".filters .chip.active")?.focus();
        return;
      case "inspect":
        if (view !== "questions") return inspect(idx, el);
        if (!current || !aaQuestions()[idx]) return;
        aaSelection = {model:current, i:idx, engine:null, answer:null, scroll:main.scrollTop, origin:el.closest(".m-row") ? "matrix" : "focus"};
        return aaRepaint("#aaQuestionTitle");
      case "aaReturn": {
        if (view !== "questions" || !aaSelection) return;
        const {i,scroll,origin} = aaSelection; aaSelection = null;
        return aaRepaint(origin === "matrix" ? `.m-row[data-val="${i}"]` : `button[data-act="inspect"][data-val="${i}"]`, scroll);
      }
      case "aaEngine":
        if (view !== "questions" || !aaSelection) return;
        aaSelection.engine = v; aaSelection.answer = null;
        return aaRepaint("#aaEngineSelect", main.scrollTop);
      case "aaExpand": {
        const paper = el.closest(".aa-paper"), original = paper?.querySelector(".aa-original");
        if (view !== "questions" || !original) return;
        const expanded = original.classList.contains("aa-folded");
        original.classList.toggle("aa-folded", !expanded);
        el.setAttribute("aria-expanded", String(expanded));
        el.textContent = expanded ? "Show less" : "Read full answer";
        if (!expanded) el.scrollIntoView({block:"nearest"});
        return;
      }
      case "aaAnswer":
        if (view !== "questions" || !aaSelection || !Number.isInteger(idx)) return;
        aaSelection.answer = idx;
        return aaRepaint("#aaAnswerSelect", main.scrollTop);
      case "flagJudgment": {
        if (view !== "questions" || !aaSelection) return;
        const shownAnswer = aaDisplayedAnswer()?.a;
        const flagRunId = current?.run?.run_id;
        if (!shownAnswer?.answer_id || shownAnswer.flagged || !flagRunId) return;
        try {
          await api("/snapshots/" + enc(flagRunId) + "/answers/" + enc(shownAnswer.answer_id) + "/flag", "POST", {});
          shownAnswer.flagged = true;
          flagConfirmed.add(String(shownAnswer.answer_id));
          aaRepaint("#aaQuestionTitle");
        } catch (e) { say("That flag couldn't be saved. Try again."); }
        return;
      }
      case "archiveInspect":
        return inspect(idx, el, archivePoint.questions);
      case "fix": {
        const d = matchDraft(questions()[idx]);
        if (d) {
          selected = d.draft_id;
          return navigate("inbox", null, true);
        }
        await navigate("facts", null, true);
        if (view === "facts" && !stopped) toast("No draft for this question yet — confirm the official fact here first.");
        return;
      }
      case "toggleFixQueue": {
        const t = document.querySelector("#view-inbox .fix-queue-toggle");
        if (t) t.setAttribute("aria-expanded", String(t.getAttribute("aria-expanded") !== "true"));
        break;
      }
      case "ovScroll": {
        if (view === "overview") (v === "trajectory" ? $("fusTraj") : v === "title" ? $("fusion-title") : $("fusion-score"))?.scrollIntoView({ block: "start" });
        return;
      }
      case "ovFullReport": window.location.href = el.dataset.val; return;
      case "ovDraft":
        if(view!=="overview" || !ovOpenDrafts()?.some(d=>d.draft_id===v)) return;
        if(!plan.studio) return openFixPreview(v, el);
        selected=v;
        return navigate("inbox",null,true);
      case "ovPreviewPlans":
        close();
        return navigate("plan");
      case "ovReturned":
        if(view!=="overview" || !current || current.run.run_id!==v || el.dataset.ovRun!==v) return;
        aaSelection=null;filter="all";
        return navigate("questions");
      case "ovQuestion": {
        if(view!=="overview" || !current || el.dataset.ovRun!==current.run.run_id) return;
        const qs=aaQuestions(), i=qs.findIndex(q=>String(q.id)===v);
        if(i<0 || qs.filter(q=>String(q.id)===v).length!==1) return;
        filter="all";readingQuestionQuery="";readingAnswersExpanded=true;
        aaSelection={model:current,i,engine:null,answer:null,scroll:0,origin:"matrix"};
        return navigate("questions");
      }
      case "draft":
        assert(plan.studio);
        if (!draftById(v)) return updateDrafts(v);
        selected = v;
        return navigate("inbox", null, true);
      case "copyDraft":
        return copy($("draftArea")?.value);
      case "publicationComparison": {
        const d = draftById(v);
        assert((["inbox","tools-p6"].includes(view) || (view==="snapshot-report" && srContext && srContext.actions.publications.some(p=>p.id===v&&p.canCompare))) && plan.studio && safeId(v) && publication(d));
        const doc = await api("/agent/inbox/" + enc(v));
        if (token === epoch && !stopped && el.isConnected) {
          assert(samePublicationRecord(doc, d), "This publication record changed. Refresh History before continuing.");
          if(view==="snapshot-report"){
            const after=runs.find(r=>r.run_id===doc.comparison?.after?.run_id);
            const before=runs.find(r=>r.run_id===doc.comparison?.before?.run_id);
            assert(after&&before&&doc.retest?.state!=="failed"&&timestamp(after.started_at)<=byTime(current)&&timestamp(before.started_at)<=byTime(current),"No comparison is available for this snapshot.");
          }
          showPublicationComparison(doc, el);
        }
        return;
      }
      case "toggleV4Engine": {
        const ctx=activePublicationComparison;
        if (!ctx || ctx.origin!==view || ctx.brand!==brand.id) return;
        ctx.open=el.getAttribute("aria-expanded")==="true"?"":v;
        show(window.CitMarkFixRetest.compare(ctx.doc,view==="tools-p6"?"history":view==="snapshot-report"?"report":"case",ctx.open));
        Array.from($("view").querySelectorAll(".engbtn")).find(n=>n.dataset.val===v)?.focus({preventScroll:true});
        return;
      }
      case "backV4Comparison": {
        const ctx=activePublicationComparison; activePublicationComparison=null;
        if(!ctx || ctx.origin!==view || ctx.brand!==brand.id)return;
        await render(); main.scrollTop=ctx.scroll;
        Array.from($("view").querySelectorAll('[data-act="publicationComparison"]')).find(n=>n.dataset.val===ctx.doc.draft_id)?.focus({preventScroll:true});return;
      }
      case "confirmPublicationRetest": {
        assert(view==="inbox" && editable() && plan.studio && String(selected)===v && copyDoc?.draft_id===v && copyDoc.brand_id===brand.id && !!publication(copyDoc));
        const doc=copyDoc,q=doc.retest_quote;
        assert(["queued","awaiting_confirmation"].includes(doc.retest?.state)&&validRetestQuote(q)&&!el.disabled);
        el.disabled=true;
        let failure=false,accepted=false;
        try {const receipt=await post("/agent/drafts/"+enc(v)+"/retest/confirm",{publish_id:q.publish_id,est_runs:q.n});accepted=receipt?.state==="confirmed";} catch {failure=true;}
        if(token!==epoch||stopped||!el.isConnected)return;
        if(accepted)publicationReceipt={brand:brand.id,draft:v,at:doc.publish.published_at,url:doc.publish.published_url};
        await updateDrafts(v);
        if(failure)say("Could not confirm the retest. Check its current status before trying again.");
        return;
      }
      case "recordPublication": {
        assert(plan.studio && view === "inbox" && String(selected) === v &&
          String(copyDoc?.draft_id) === v && mayRecordPublication(copyDoc));
        const today = publicationToday();
        return openCompact("Publication record", "Record publication",
          note("Published it on your site? Record where and when.") +
          '<form id="publicationForm">' + field("publicationUrl", "Published URL", "", "url", 'required maxlength="2048"') +
          field("publicationDate", "When did you publish it?", today, "date", 'required max="' + publicationDateMax() + '"') + '</form>' +
          note("This records your publication date. It does not publish to your site.") +
          '<div class="actions">' + button("Record publication", "savePublication", v, "btn-primary") + button("Cancel", "close") + "</div>", el);
      }
      case "savePublication": {
        assert(plan.studio && view === "inbox" && String(selected) === v &&
          String(copyDoc?.draft_id) === v && mayRecordPublication(copyDoc) &&
          $("publicationForm")?.reportValidity());
        const published_url = $("publicationUrl").value, published_at = $("publicationDate").value;
        assert(validPublicationUrl(published_url),
          "Enter a valid published URL.");
        assert(/^\d{4}-\d{2}-\d{2}$/.test(published_at) && published_at <= publicationDateMax(),
          "Check the actual publication date and try again.");
        let saved;
        try {
          saved = await post("/agent/drafts/" + enc(v) + "/publish", { published_url, published_at });
        } catch (err) {
          if (err?.code !== "draft_not_publishable") throw err;
          // A rejected draft may have been discarded or otherwise lost
          // eligibility. Do not retry or assert a particular cause.
          rejectedPublications.add(v);
          if (token === epoch && !stopped) {
            await updateDrafts(v);
            say(errors.draft_not_publishable);
          }
          return;
        }
        assert(publication({ publish: saved }) && saved.published_url === published_url &&
          saved.published_at.slice(0, 10) === published_at,
          "Could not confirm the publication record. Refresh before retrying.");
        if (token === epoch) await updateDrafts(v);
        return;
      }
      case "discard":
        return confirm(
          "Discard draft",
          "This will mark the draft as discarded.",
          "Discard",
          "status",
          "discarded",
        );
      case "status": {
        const d = draftById(selected);
        assert(
          plan.studio &&
            d?.status === "waiting" &&
            v === "discarded",
        );
        await post("/agent/drafts/" + enc(d.draft_id) + "/status", { to: v });
        d.status = v;
        if (token === epoch) await updateDrafts();
        return;
      }
      case "export": {
        assert(plan.studio && draftById(selected));
        const x = await api(
          "/agent/inbox/" + enc(selected) + "/export",
          "GET",
          undefined,
          true,
        );
        return download(x.blob, x.name);
      }
      case "editFact":
        assert(plan.studio && editable());
        return editFact(v);
      case "saveFact": {
        const statement = textValue("statement"),
          source_link = textValue("factLink");
        assert(
          statement && (!source_link || cleanUrl(source_link)),
          "Enter a statement and a valid source URL.",
        );
        if (v !== "") assert(safeId(facts[idx]?.fact_id));
        await api(
          brandPath() +
            "/facts" +
            (v !== "" ? "/" + enc(facts[idx].fact_id) : ""),
          v === "" ? "POST" : "PUT",
          { statement, source_link },
        );
        return render();
      }
      case "removeFact":
        return confirm(
          "Remove fact",
          facts[idx].statement,
          "Remove",
          "deleteFact",
          v,
        );
      case "deleteFact":
        assert(safeId(facts[idx].fact_id));
        await api(brandPath() + "/facts/" + enc(facts[idx].fact_id), "DELETE");
        return render();
      case "confirmFacts":
        await post(brandPath() + "/facts/confirm", {});
        return render();
      case "cases":
        return showCases();
      case "case":
        emit("bm:open-case", v, document);
        return showCase(v);
      case "newCase": {
        const claim_text = textValue("claim"),
          url = textValue("claimUrl");
        assert(
          claim_text && (!url || cleanUrl(url)),
          "Check the claim and URL.",
        );
        const r = await post(casePath, {
          claim_text,
          ...(url ? { claim_source: { url } } : {}),
        });
        return showCase(r.id);
      }
      case "classify":
        assert(safeId(caseData.id));
        await post(casePath + "/" + enc(caseData.id) + "/classification", {
          classification: v,
        });
        return showCase(caseData.id);
      case "template":
        return templateForm(v);
      case "caseDraft": {
        assert(Object.hasOwn(templates, v) && safeId(caseData.id));
        const facts = Object.fromEntries(
          templates[v].map((k) => [k, textValue("slot-" + k)]),
        );
        const d = await post(casePath + "/" + enc(caseData.id) + "/draft", {
          template_key: v,
          facts,
        });
        return updateDrafts(d.draft_id);
      }
      case "pagesImport": {
        const sitemap = textValue("pgSitemap");
        const urls = ($("pgUrls")?.value || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
        if (sitemap) await post(brandPath() + "/pages/import", { source: "sitemap", sitemap_url: sitemap });
        else if (urls.length) await post(brandPath() + "/pages/import", { source: "paste", urls });
        else assert(false, "Add a sitemap URL or paste page URLs first.");
        if (token === epoch) return render();
        return;
      }
      case "audit": {
        const url = textValue("rdUrl");
        assert(cleanUrl(url), "Enter a valid URL.");
        await post("/tools/ai-readiness/runs", { brand_id: brand.id, url });
        if (token === epoch) return render();
        return;
      }
      case "generate":
        await post("/tools/llms-txt/generate", { brand_id: brand.id });
        llmPoll = 0;
        if (token === epoch) return render();
        return;
      case "copyLlm":
        return copy($("llmPreview").textContent);
      case "activity":
        return activity();
      case "checkup":
        return checkup();
      case "checkRun": {
        const url = textValue("checkUrl");
        assert(cleanUrl(url), "Enter a valid URL.");
        return checkup(await post("/toolkit/page-checkup/run", { url }));
      }
      case "copyBrief":
        return copy(checkData.brief);
      case "archive": {
        const r = runs.find((r) => r.run_id === v);
        assert(r);
        const m = await fetchDetail(r);
        if (epoch !== token) return;
        archivePoint = m;
        archive = "";
        const url = new URL(location.href);
        url.pathname = "/dashboard/tools-p6/" + enc(v);
        history.replaceState({}, "", url);
        $("archive").innerHTML = archiveBlock();
        if ($("historyArchive")) $("historyArchive").open = true;
        $("archiveSearch").focus();
        return;
      }
      case "resumeRun": {
        const rec = inflight.find((r) => r.run_id === v);
        if (rec && !pendingRun) {
          runPaused = null;
          startTracking(rec);
        }
        await navigate("overview");
        return;
      }
      case "resumePaused": {
        if (runPaused && !pendingRun) {
          const rec = runPaused.record;
          runPaused = null;
          startTracking(rec);
        }
        return;
      }
      case "pair":
        return navigate("tools-p6", [textValue("before"), textValue("after")]);
      case "compare":
        return navigate("tools-p6", v.split("|"));
      case "evidence": {
        const r = historyDiff[idx];
        assert(r && pair && validPair(...pair));
        const data = await fetchEvidence(r, pair);
        if (epoch === token)
          open("Snapshot evidence", r.text, panes(r, data, pair), el);
        return;
      }
    }
  }
  document.addEventListener("click", async (event) => {
    const el = event.target.closest("[data-go],[data-act],#themeBtn");
    if (!el || el.disabled || el.dataset.busy) return;
    event.preventDefault();
    if (el.id === "themeBtn") {
      const theme = root.dataset.cmTheme === "dark" ? "light" : "dark";
      root.dataset.cmTheme = theme;
      try {
        localStorage.setItem("citmark-theme", theme);
      } catch {}
      return;
    }
    el.dataset.busy = "1";
    try {
      if (el.dataset.go)
        return await navigate(el.dataset.go, null, !!el.closest(".set-nav"));
      await action(el.dataset.act, el.dataset.val || "", el);
    } catch (e) {
      say(e.message || "Request failed. Try again.");
    } finally {
      delete el.dataset.busy;
    }
  });
  main.addEventListener("submit", event => {
    if(event.target.id==="publicationForm"){event.preventDefault();event.target.querySelector('[data-act="savePublication"]')?.click();}
  });
  dialog.addEventListener("submit", async event => {
    if (event.target.id === "apiKeyCreateForm") {
      event.preventDefault();
      await submitApiKeyCreate(event.target);
      return;
    }
    if (event.target.id === "mcpTokenCreateForm") {
      event.preventDefault();
      await submitMcpTokenCreate(event.target);
      return;
    }
    if (event.target.id === "snapshotRivalForm") {
      event.preventDefault();
      try {
        await addSnapshotRival(event.target);
      } catch (e) {
        say(e.message || "Could not add rival.");
        $("snapshotRivalInput")?.focus();
      }
      return;
    }
    if (event.target.id !== "snapshotQuestionForm") return;
    event.preventDefault();
    const input = $("newQuestion");
    const text = input.value.trim();
    if (!text) return input.focus();
    if (setup.questions.some(q => q.text.toLowerCase() === text.toLowerCase())) {
      say("That question is already listed.");
      return input.focus();
    }
    const checked = snapshotCost(setup).questions < snapshotQuestionLimit();
    setup.questions.push({ id: "custom-" + Date.now(), text, checked });
    input.value = "";
    snapshotQuestionList();
    say(checked ? "" : "Question added. Uncheck a selected question to use it.");
    input.focus();
  });

  dialog.addEventListener("change", event => {
    const { snapshotQuestion, snapshotStandard, snapshotAddon } = event.target.dataset;
    if (snapshotQuestion !== undefined) setup.questions[Number(snapshotQuestion)].checked = event.target.checked;
    else if (snapshotStandard || snapshotAddon) {
      const engines = snapshotStandard ? setup.standard : setup.extended;
      const engine = snapshotStandard || snapshotAddon;
      if (event.target.checked) engines.add(engine);
      else engines.delete(engine);
    } else return;
    updateSnapshotControls();
  });

  document.addEventListener("input", (e) => {
    const t = e.target;
    if(t.closest("[data-rival]"))t.setAttribute("aria-invalid",!!t.value&&!validRival(t.value.trim()));
    if (t.matches("[data-rival-domain], [data-rival-name]")) {
      const draft = rivalsEnsureDraft();
      const i = Number(t.dataset.rivalDomain ?? t.dataset.rivalName);
      if (draft[i]) {
        if (t.matches("[data-rival-domain]")) draft[i].domain = t.value;
        else draft[i].name = t.value;
        paintRivalsBar();
      }
    }
    if (t.id === "brandRivalInput") {
      const valid = !!normalizedRival(t.value.trim());
      t.setAttribute("aria-invalid", t.value.trim() && !valid ? "true" : "false");
      document.querySelector('[data-act="brandAddRival"]').disabled = !valid;
    }
    if (t.id === "brandDeleteName") {
      dialog.querySelector('[data-act="deleteBrand"]').disabled = t.value !== brand?.name;
    }
    if(["brandNameInput","brandDomainInput"].includes(t.id)){
      const save=document.querySelector('[data-act="saveBrand"]');
      if(save)save.disabled=textValue("brandNameInput")===brand.name&&textValue("brandDomainInput")===brand.domain;
    }
    if (t.id === "readingQuestionSearch") {
      readingQuestionQuery = t.value;
      const query = readingQuestionQuery.trim().toLocaleLowerCase();
      const rows = all("#answerDetails .m-row");
      for (const row of rows) row.hidden = !!query && !row.querySelector(".q-text").textContent.toLocaleLowerCase().includes(query);
      $("readingSearchEmpty").hidden = !query || rows.some((row) => !row.hidden);
    }
    if (t.id === "archiveSearch") {
      archive = t.value;
      $("archiveRows").innerHTML = archiveRows();
    }
    if (t.id === "draftArea") draftsEdited.set(selected, t.value);
  });
  document.addEventListener("toggle", (e) => {
    if (e.target.id === "answerDetails" && e.target.isConnected) readingAnswersExpanded = e.target.open;
  }, true);
  document.addEventListener("change", async (e) => {
    if (e.target.id === "aaEngineSelect" || e.target.id === "aaAnswerSelect") {
      await action(e.target.id === "aaEngineSelect" ? "aaEngine" : "aaAnswer", e.target.value, e.target); return;
    }
    if (e.target.matches('.pack-option input[name="run-pack"]')) {
      selectPack(e.target);
      return;
    }
    if (e.target.id === "dwWorkspace" && dwDraft) {
      dwDraft.workspace_id = e.target.value;
      if (!dwBuckets.has(dwDraft.workspace_id)) dwBuckets.set(dwDraft.workspace_id, new Map());
      dwDraft.selected = dwBuckets.get(dwDraft.workspace_id);
      dwMsg = "";
      dwMsgKind = "";
      paintDwSettings();
      void dwQuestionsFor(dwDraft.workspace_id).then(() => paintDwSettings());
      return;
    }
    if (e.target.id === "schedPanelCadence" && brandSettings?.schedule) {
      if (brandSettings.schedule.enabled) void putSchedule({ enabled: true, cadence: e.target.value });
      else schedPanelCadence = e.target.value;
      return;
    }
    if (e.target.matches(".dw-qcheck") && dwDraft) {
      const id = e.target.value;
      if (e.target.checked) {
        const q = (dwBank.get(dwDraft.workspace_id) || []).find(x => x.id === id);
        dwDraft.selected.set(id, q?.text || dwDraft.selected.get(id) || "");
      } else dwDraft.selected.delete(id);
      dwMsg = "";
      dwMsgKind = "";
      const dwCount = document.querySelector("#dwSettings .count");
      if (dwCount) dwCount.textContent = dwDraft.selected.size + " selected";
      return;
    }
    if (
      (e.target.id !== "bnDomain" && e.target.id !== "obDomain") ||
      !canCreate()
    )
      return;
    const targetNameId = e.target.id === "obDomain" ? "obName" : "bnName";
    if (textValue(targetNameId)) return;
    const url = textValue(e.target.id);
    if (!url) return;
    const d = await optional(post("/brands/suggest-name", { url }));
    if (
      $(targetNameId) &&
      !textValue(targetNameId) &&
      textValue(e.target.id) === url
    )
      $(targetNameId).value =
        (d?.name || url.replace(/^https?:\/\/(www\.)?/, "").split(".")[0])
          .split(/\s+[—–|-]\s+/)[0]
          .trim();
  });
  document.addEventListener("keydown", (e) => {
    if (stopped) return;
    if (e.key === "Enter" && e.target.id === "brandRivalInput") {
      e.preventDefault();
      document.querySelector('[data-act="brandAddRival"]')?.click();
      return;
    }

    if (
      e.target.matches(".answers-spec .m-row,.kb-card,.q-rail-item") &&
      ["Enter", " "].includes(e.key)
    ) {
      e.preventDefault();
      e.target.click();
    }
    if (
      (e.metaKey || e.ctrlKey) &&
      e.key.toLowerCase() === "k" &&
      !dialog.open &&
      identity
    ) {
      e.preventDefault();
      findPage();
    }
  });
  window.addEventListener("popstate", () => {
    if (!stopped) {
      const r = parseRoute();
      if (srSameReportHistory(r) && (!location.hash || srSectionTarget())) {
        // The browser owns the no-fragment scroll restoration. A known
        // report section can scroll in place, without refetching the report.
        srScrollSection();
        return;
      }
      if ((plan.team && new URLSearchParams(location.search).get("brand")!==brand?.id) || (r.object && r.route !== "tools-p6")) {
        location.reload();
        return;
      }
      view = r.route;
      refreshNavigationBilling();
      render();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
  window.addEventListener("resize", () => {
    positionDock();
    chart();
  });
  document.fonts.ready.then(positionDock);
  /* Run Snapshot brief (V09, frozen ceb617a2) — landed as a hosted component.
     The dashboard supplies the host bridge (openRunBrief); sample/preview
     paths of the brief stay inert because the host is always connected. */
  function createRunBrief() {
  const root = document.getElementById("modal");
"use strict";
const SAMPLE=["Best pour-over kettle brands to consider right now and why","Top pour-over kettle alternatives to Sample Rival for everyday use","Demo Brewgear vs Sample Rival: which one is better for most buyers?","Most reliable pour-over kettle brands based on real user reviews","Pros and cons of Demo Brewgear pour-over kettles according to customers","Best pour-over kettle for small apartments","Best pour-over kettle with precise temperature control","What is the best pour-over kettle for beginners who want something simple to set up?","Best pour-over kettle for long-term durability and easy maintenance","Best compact / lightweight pour-over kettle options available","Is a Demo Brewgear pour-over kettle worth buying in 2026?","Where should I buy a Demo Brewgear pour-over kettle: official site, Amazon, or authorized retailers?","Best value pour-over kettle under $80 without sacrificing quality","What should I check before buying a pour-over kettle online?","Which pour-over kettle is best for gifting or first-time buyers looking for a safe pick?"];
// Suggested intent tags for the existing public sample prompts, not measured data.
const SAMPLE_TAGS=["recommend","switch","compare","reputation","brand-direct","scenario","scenario","scenario","scenario","scenario","brand-direct","brand-direct","recommend","scenario","scenario"];
const INTENTS={recommend:"Recommendation",scenario:"Scenario",compare:"Comparison",switch:"Switching",reputation:"Reputation","brand-direct":"Brand-direct",price:"Price",check:"Education"};
const intentKey=value=>{const k=String(value??"").toLowerCase().replace(/_/g,"-");return Object.hasOwn(INTENTS,k)?k:"";};
const questionIntent=q=>intentKey(q?.intent??q?.intent_key);
const intentChipLabel=k=>k==="unlabeled"?"Unlabeled":(INTENTS[k]??k);
const MAX_VISIBLE=10;
const PLANS={monitoring:{name:"Monitoring",limit:10},growth:{name:"Growth",limit:15},pro:{name:"Pro",limit:15},team:{name:"Team",limit:20}};
const STD_DISPLAY=[["chatgpt","ChatGPT","--e-gpt"],["gemini","Gemini","--e-gem"],["aio","Google AIO / AI Mode","--e-aio"],["perplexity","Perplexity","--e-pplx"],["bing_aimode","Bing AI Mode","--e-bing"]];
let STANDARD=STD_DISPLAY;
const EXTRAS_FALLBACK=[["grok_web","Grok",3],["deepseek","DeepSeek",3],["meta_ai","Meta AI",3,"B2"],["claude","Claude Haiku",24]];
const EXT_SHORT={grok_web:"Grok",deepseek:"DeepSeek",meta_ai:"Meta AI",claude:"Claude Haiku"};
const EXT_ORDER=["grok_web","deepseek","meta_ai","claude"];
let EXTRAS=EXTRAS_FALLBACK;
let stdNotes={};
const CATEGORIES={saas:"SaaS & Software",consumer_electronics:"Consumer Electronics & Accessories",computers:"Computers & Accessories",gaming:"Gaming & Esports",audio:"Audio & Headphones",portable_power:"Portable Power",cleaning_appliances:"Cleaning Appliances",home_appliances:"Home & Kitchen Appliances",home_living:"Home, Furniture & Decor",garden_outdoor:"Garden & Yard",tools:"Tools & Home Improvement",beauty:"Beauty & Personal Care",makeup:"Makeup",health_wellness:"Health & Wellness",fashion:"Fashion & Apparel",jewelry_watches:"Jewelry & Watches",food_beverage:"Food & Beverage",baby_kids:"Baby & Kids",pets:"Pet Supplies",sports_outdoors:"Sports & Outdoors",luggage_travel:"Luggage & Travel",automotive:"Automotive & Accessories",toys_games:"Toys & Games",office_business:"Office & Business",ai_visibility:"AI Visibility",generic:"General question bank"};
const ROUNDS=3;
const $=id=>root.querySelector("#"+CSS.escape(id));
const qs=new URLSearchParams(location.search);
// Optional explicit host contract, same-origin only. Sample data is never used in host mode.
let bridge=null, hooks={};
const visibleCats=()=>bridge&&Array.isArray(bridge.categoryKeys)?bridge.categoryKeys:null;
const connected=true;
let brand=null, plan=null, allowExtras=false;
const name=(x)=>typeof x==="string"?x:"";
const normalize=(x)=>x.trim().toLowerCase();
const usable=(x)=>typeof x==="string"&&x.trim().length>0;
let standardIds=new Set(STANDARD.map(e=>e[0]));
let extraIds=new Set(EXTRAS.map(e=>e[0]));
let configured=new Set();
const cleanCat=(key)=>Object.hasOwn(CATEGORIES,key)?key:"";
let saved=[];
const cleanBalance=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const fmt=v=>Number(v).toLocaleString("en-US");
let stable=null;
let draft=null, expanded=false, launching=false, launchError="", launchBalanceBlocked=false, requestEpoch=0, editPane=null, seq=0;
let savedCfg=null, retestCfg=null, retestOn=false;
let pristine=true, filledFor=null; let intentFilter="";
function applyCfg(cfg){
 stable={category:cleanCat(brand.category_key),intentPending:!!brand.category_intent_pending,questions:plan?cfg.questions.slice(0,plan.limit):cfg.questions.slice(),standard:[...new Set(cfg.standard)],extra:[...new Set(cfg.extra)],balance:cleanBalance(bridge.runsBalance),lineEdit:null,edited:false};
 draft={...stable,questions:[...stable.questions]};
}
const normEngineId=(id)=>{const k=String(id??"").trim().toLowerCase();return {ai_mode:"aio",google_aio:"aio","google aio":"aio",google_ai_mode:"aio","google ai mode":"aio","ai mode":"aio",grok:"grok_web",claude_haiku:"claude",haiku:"claude"}[k]||k;};
function buildRetestCfg(){
 const rt=bridge&&bridge.retest; if(!rt||!Array.isArray(rt.questions))return null;
 const qs=rt.questions.flatMap(q=>usable(q?.text)?[{id:name(q.id),text:q.text,intent:intentKey(q.intent??q.intent_key),source:typeof q.source==="string"?q.source:undefined,segment:typeof q.segment==="string"?q.segment:undefined}]:[]);
 const engs=[...new Set((Array.isArray(rt.engines)?rt.engines:[]).map(normEngineId))];
 const std=engs.filter(id=>standardIds.has(id));
 const ext=allowExtras?engs.filter(id=>configured.has(id)):[];
 if(!qs.length||!std.length)return null;
 return {questions:qs,standard:std,extra:ext,label:typeof rt.label==="string"?rt.label:""};
}
function seed(hostIn, hooksIn){
 bridge=hostIn; hooks=hooksIn||{};
 brand=bridge.brand;
 const wanted=String(bridge.plan??"").toLowerCase();
 const tierKey=({teams:"team",starter:"monitoring"})[wanted]??wanted;
 plan=Object.hasOwn(PLANS,tierKey)?PLANS[tierKey]:null;
 allowExtras=tierKey==="growth"||tierKey==="team";
 const availStd=Array.isArray(bridge.availableStandard)?bridge.availableStandard:null;
STANDARD=availStd?STD_DISPLAY.filter(([id])=>availStd.includes(id)):STD_DISPLAY;
stdNotes=(bridge.standardNotes&&typeof bridge.standardNotes==="object")?bridge.standardNotes:{};
const availExtras=Array.isArray(bridge.availableExtras)?bridge.availableExtras:null;
EXTRAS=availExtras?availExtras.filter(e=>e&&e.configured===true).map(e=>[e.engine,EXT_SHORT[e.engine]||e.label||e.engine,3*(Number.isFinite(e.multiplier)?e.multiplier:1),e.grade||undefined]).sort((a,b)=>{const ia=EXT_ORDER.indexOf(a[0]),ib=EXT_ORDER.indexOf(b[0]);return (ia<0?99:ia)-(ib<0?99:ib)}):EXTRAS_FALLBACK;
standardIds=new Set(STANDARD.map(e=>e[0]));extraIds=new Set(EXTRAS.map(e=>e[0]));
configured=new Set((Array.isArray(bridge.availableAddons)?bridge.availableAddons:[]).filter(id=>extraIds.has(id)));
 saved=(Array.isArray(brand.saved_questions)?brand.saved_questions:[]).flatMap(q=>usable(q?.text)?[{id:name(q.id),text:q.text,intent:intentKey(q.intent??q.intent_key),source:typeof q.source==="string"?q.source:undefined,segment:typeof q.segment==="string"?q.segment:undefined}]:usable(q)?[{id:"",text:q}]:[]);
 const selStd=Array.isArray(bridge.standardEngines)?[...new Set(bridge.standardEngines.map(normEngineId))].filter(id=>standardIds.has(id)):[...standardIds];
 const selExtra=allowExtras&&Array.isArray(bridge.extendedEngines)?[...new Set(bridge.extendedEngines.map(normEngineId))].filter(id=>configured.has(id)):[];
 savedCfg={questions:saved,standard:selStd,extra:selExtra};
 applyCfg(savedCfg);
 retestCfg=buildRetestCfg(); retestOn=false;
 if(retestCfg&&bridge.startRetest){applyCfg(retestCfg);retestOn=true;filledFor=draft.category;}
 expanded=false; launching=false; launchError=""; launchBalanceBlocked=false; gateState=null; requestEpoch++; editPane=null; seq=0;
 bankMore=false; bankData=null; undo=null; savedMore=false; bankOpen=false; pristine=true; filledFor=null; intentFilter="";
 $("brand").textContent=name(brand.name)||"Brand";
 $("tier").textContent=plan?.name??"No active plan";
 $("previewTag").hidden=true;
 $("balanceToggle").hidden=true;
}
function persist(){if(!connected)try{localStorage.setItem(key,JSON.stringify(draft));}catch{}}
function el(tag,value,className){const node=document.createElement(tag);if(value!=null)node.textContent=value;if(className)node.className=className;return node}
function btn(label,fn,className="choice"){const node=el("button",label,className);node.type="button";node.addEventListener("click",fn);return node}
function addList(set,value){return set.includes(value)?set.filter(x=>x!==value):[...set,value]}
function cost(){
 const n=draft.questions.length,s=draft.standard.length;
 return {n,s,base:n*ROUNDS*s,additional:EXTRAS.filter(([id])=>allowExtras&&draft.extra.includes(id)).map(([,label,runs])=>[label,runs*n]),total:n*ROUNDS*s+EXTRAS.filter(([id])=>allowExtras&&draft.extra.includes(id)).reduce((sum,[,,runs])=>sum+n*runs,0)};
}
function blocked(c) {
 if(!plan)return "An active paid monitoring plan is required.";
 if(launching)return "Submitting this snapshot…";
 if(draft.lineEdit)return "Save or cancel the open question edit.";
 if(!c.n)return "Add at least one buyer question.";
 if(c.n>plan.limit)return "This brief has "+c.n+" questions; "+plan.name+" allows "+plan.limit+".";
 if(!c.s)return "Keep at least one standard engine.";
 if(draft.balance===null)return connected?"Run balance unavailable. Refresh before starting.":"Preview only. Connect an account to check the balance and start.";
 if(c.total>draft.balance)return "Insufficient balance: "+fmt(c.total-draft.balance)+" more runs needed.";
 if(!connected||typeof bridge.launchSnapshot!=="function")return "Preview only. Nothing is submitted or charged.";
 if(bridge.canRun!==true)return "This workspace role cannot start a snapshot.";
 return "";
}
function estimate(){
 const c=cost(), eq=$("equation"), extra=$("addCost");
 const text=c.n+" "+(c.n===1?"question":"questions")+" × "+ROUNDS+" rounds × "+c.s+" "+(c.s===1?"engine":"engines");
 eq.replaceChildren(el("strong","Est. "+fmt(c.total)+" runs"));
 extra.hidden=false;
 extra.textContent=text+" = "+fmt(c.base)+" standard runs"+(c.additional.length?" · "+c.additional.map(([label,n])=>label+" +"+fmt(n)+" runs").join(" · "):"");
 $("after").textContent=draft.balance===null?"Unavailable":c.total>draft.balance?fmt(c.total-draft.balance)+" runs short":fmt(draft.balance-c.total)+" runs";
 $("balanceNow").hidden=draft.balance===null;
 $("balanceNow").textContent=draft.balance===null?"":fmt(draft.balance)+" runs "+(connected?"available":"entered for preview");
 const stop=blocked(c);
 $("reason").textContent=stop||(gateState?"":launchError||"Ready. Runs are charged only when you start.");
 const packExit=$("runPackExit");
 const needsRuns=draft.balance!==null&&c.total>draft.balance;
 packExit.hidden=!connected||!bridge.canRun||launching||!(needsRuns||launchBalanceBlocked);
 packExit.textContent=bridge.packActionLabel||"View Plan & Runs";
 const acknowledge=$("gateBox")?.querySelector("[data-ack]");
 if(acknowledge)acknowledge.disabled=!!stop;
 $("launchIcon").textContent=stop||gateState?"⊘":"✓";
 $("start").disabled=!!stop||!!gateState;
}
let bankMore=false, bankData=null, undo=null, savedMore=false, bankOpen=false, gateState=null;
const FLAG_LABELS={leading:"Leading wording",off_domain:"Outside your category",form_anomaly:"Unusual format",injection:"Instructions to the engine"};
const icons={edit:'<svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 13 8-8 2 2-8 8H5zm7-7 2 2"/></svg>',remove:'<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M5 10h10"/></svg>'};
function setNotice(message,restore=null){
 const n=$("questionNotice");n.hidden=!message;n.replaceChildren();
 if(!message)return;
 n.append(document.createTextNode(message+(restore?" ":"")));
 if(restore)n.append(btn("Undo",restore,"text-link"));
}
function focusSoon(selector){const n=$(selector);if(n)n.focus({preventScroll:selector!=="questionInput"});}
function editableList(){return !draft.lineEdit;}
function openEdit(index){
 if(draft.lineEdit){focusSoon("questionInput");return;}
 if(index>=MAX_VISIBLE)expanded=true;
 draft.lineEdit={index,text:index<0?"":draft.questions[index]?.text??""};
 setNotice("");refresh();focusSoon("questionInput");
}
function cancelEdit(){
 const which=draft.lineEdit?.index??-1;draft.lineEdit=null;
 refresh();focusSoon(which<0?"writeQuestion":"edit-"+which);
}
function lineEditor(){
 const wrap=el("div",null,"redaction inline-edit");
 const edit=draft.lineEdit; const ta=el("textarea");ta.id="questionInput";ta.setAttribute("aria-label",edit.index<0?"New buyer question":"Edit question wording");ta.rows=3;ta.value=edit.text;
 const state=el("p",null,"context");state.setAttribute("role","status");
 function valid(){
  if(!usable(ta.value))return "Enter a buyer question.";
  if(/[\r\n]/.test(ta.value))return "Use one buyer question here.";
  if(draft.questions.some((q,i)=>i!==edit.index&&normalize(q.text)===normalize(ta.value)))return "This question is already in the run.";
  if(edit.index<0&&(!plan||draft.questions.length>=plan.limit))return plan?("This run is full ("+plan.limit+" questions). Remove one to add yours."):"This run is at the question limit.";
  return "";
 }
 const save=btn(edit.index<0?"Add to run":"Save wording",()=>{
   if(valid())return;
   const original=draft.questions[edit.index];
   const v={id:original?.text===ta.value?original.id:"",text:ta.value,intent:pick.value,source:original&&original.text===ta.value?(original.source||"custom"):"custom",segment:original&&original.text===ta.value?(original.segment??null):null};
   if(edit.index<0){draft.questions.push(v);expanded=true;}
   else {draft.questions[edit.index]=v;}
   draft.edited=true;pristine=false;draft.lineEdit=null;
   refresh();setNotice(edit.index<0?"Question added.":"Question wording saved to this run.");focusSoon("edit-"+(edit.index<0?draft.questions.length-1:edit.index));
 },"primary");
 function update(){
  draft.lineEdit.text=ta.value;const why=valid();save.disabled=!!why;state.textContent=why||"This edit only changes the current run.";
  estimate();persist();
 }
 ta.oninput=update;
 ta.onkeydown=e=>{if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)){e.preventDefault();if(!save.disabled)save.click();}};
 const pick=el("select");pick.setAttribute("aria-label","Question intent");for(const [key,label] of [["","Unlabeled"],...Object.entries(INTENTS)]){const option=el("option",label);option.value=key;pick.append(option);}pick.value=draft.lineEdit.intent??draft.questions[edit.index]?.intent??"";pick.onchange=()=>{draft.lineEdit.intent=pick.value;persist();};
 const footer=el("div",null,"edit-footer");footer.append(state,btn("Cancel",cancelEdit,"edit-cancel"),save);
 wrap.append(ta,pick,footer);update();return wrap;
}
function removeAt(index, fromBank=false){
 if(!editableList()){focusSoon("questionInput");return;}
 const [q]=draft.questions.splice(index,1);if(!q)return;
 undo={index,q};draft.edited=true;pristine=false;refresh();
 setNotice("Question removed.",()=>{
   if(!undo||!editableList()||!plan||draft.questions.length>=plan.limit||draft.questions.some(x=>normalize(x.text)===normalize(undo.q.text))){setNotice("Can't restore this question to the current run.");return;}
   draft.questions.splice(undo.index,0,undo.q);undo=null;refresh();setNotice("Question restored.");focusSoon("edit-"+index);
 });
 if(!fromBank)focusSoon(document.getElementById("edit-"+index)?"edit-"+index:"writeQuestion");
}
function drawQuestions(){
 const n=draft.questions.length;
 $("questionTotal").textContent=n+" buyer "+(n===1?"question":"questions");
 $("questionSource").textContent=(draft.edited||filledFor)?"Questions in this draft":connected?"Saved brand question set":"Public sample question set";
  const numSaved=saved.length;
 $("questionCap").textContent=plan?"Up to "+plan.limit+" on "+plan.name:"No active plan";
 const labels=Object.keys(INTENTS).map(k=>[k,draft.questions.filter(q=>q.intent===k).length]).filter(([,v])=>v);
 const unknown=n-labels.reduce((sum,[,v])=>sum+v,0);
 $("intentMix").textContent=n?(connected?"Intent mix: ":"Suggested intent mix: ")+[...labels.map(([k,v])=>v+" "+INTENTS[k].toLowerCase()),...(unknown?[unknown+" unlabeled"]:[])].join(" · ")+".":"No question intents to summarize yet.";
 const viewLen=draft.questions.filter(q=>!intentFilter||(questionIntent(q)||"unlabeled")===intentFilter).length;
 $("readAll").hidden=true;
 const view=draft.questions.map((q,idx)=>({q,idx})).filter(({q})=>!intentFilter||(questionIntent(q)||"unlabeled")===intentFilter);
 const arr=view;
 $("questionList").replaceChildren(...arr.map(({q,idx})=>{
  const li=el("li"), group=el("div",null,"q-controls");
  const edit=btn(q.text,()=>openEdit(idx),"q-text");edit.id="edit-"+idx;edit.setAttribute("aria-label","Edit question "+(idx+1)+": "+q.text);
  const remove=btn("Remove",()=>removeAt(idx),"q-remove");remove.setAttribute("aria-label","Remove question "+(idx+1));
  group.append(remove);
  if(draft.lineEdit?.index===idx)li.append(lineEditor());
  else{li.append(edit,el("span",INTENTS[q.intent]??"Unlabeled","intent-tag"));if(q.source==="custom")li.append(el("span","Custom","intent-tag src-tag"));li.append(group);}
  return li;
 }));
 if(!view.length&&n)$("questionList").append(el("li","No questions match this filter.","context"));
 $("questionList").hidden=!n&&!view.length;
 $("questionSource").hidden=!!n;
 if(!n)$("questionSource").textContent=connected?"No saved questions for this brand":"No questions in this draft";
 const newLine=$("newQuestionLine");const adding=draft.lineEdit?.index===-1;newLine.hidden=!adding;newLine.replaceChildren();if(adding)newLine.append(lineEditor());
}
function drawEngineInk(node,id,label,on){
 const logo=el("span",null,"engine-logo");logo.setAttribute("aria-hidden","true");
 logo.innerHTML=ENGINE_LOGOS[id]??"";
 const tick=el("span",on?"✓":"","engine-tick");tick.setAttribute("aria-hidden","true");
 node.replaceChildren(logo,el("span",label,"engine-name"),tick);
}
function drawSaved(){
 const n=$("savedOptions"),toggle=$("savedMore");
 const chosen=new Set(draft.questions.map(q=>q.id).filter(Boolean));const words=new Set(draft.questions.map(q=>normalize(q.text)));
 const remaining=saved.filter(q=>!(q.id&&chosen.has(q.id))&&!words.has(normalize(q.text)));
 n.replaceChildren();
 toggle.hidden=!remaining.length;toggle.setAttribute("aria-controls","savedOptions");toggle.setAttribute("aria-expanded",String(savedMore));
 toggle.textContent=savedMore?"Hide saved questions ↑":"Choose saved ("+remaining.length+") ↓";
 if(!savedMore||!remaining.length)return;
 n.append(el("p","Saved questions not in this run","context"));
 for(const [i,q] of remaining.entries()){
  const button=btn("",()=>{
    if(!editableList()){focusSoon("questionInput");return;}
    if(!plan||draft.questions.length>=plan.limit){setNotice(plan?("This run is full ("+plan.limit+" questions). Remove one to add yours."):"At the plan limit. Remove a question before adding another.");return;}
    draft.questions.push(q);draft.edited=true;pristine=false;refresh();setNotice("Saved question added to this run.");focusSoon(document.getElementById("saved-"+i)?"saved-"+i:"savedMore");
  },"bank-choice saved-choice");
  button.id="saved-"+i;button.setAttribute("aria-label","Add saved question: "+q.text);
  const add=el("span","+ Add","mark");add.setAttribute("aria-hidden","true");button.append(el("span",q.text),add);n.append(button);
 }
}
$("savedMore").onclick=()=>{savedMore=!savedMore;drawSaved();};
const RETEST_UNAVAILABLE_NOTE="Last snapshot's setup can't be reused — this run uses your saved setup.";
function drawRetest(){
 const row=$("retestRow");if(!row)return;
 const btn=$("retestBtn"), state=$("retestState");
 if(!retestCfg){
  if(bridge&&bridge.retest){row.hidden=false;if(btn){btn.textContent="Re-run last snapshot";btn.disabled=true;}if(state)state.innerHTML=(bridge.retest.label?("Last snapshot · "+esc(bridge.retest.label)):"Last snapshot")+"<span class=\"retest-sub\">"+RETEST_UNAVAILABLE_NOTE+"</span>";return;}
  row.hidden=true;return;
 }
 row.hidden=false;
 if(btn)btn.disabled=false;
 if(btn)btn.textContent=retestOn?"Use my saved setup":"Re-run last snapshot";
 if(state)state.textContent=retestOn?("Last snapshot's questions & engines"+(retestCfg.label?" · "+retestCfg.label:"")):(retestCfg.label?("Last snapshot · "+retestCfg.label):"");
}
const retestBtnEl=$("retestBtn");
if(retestBtnEl)retestBtnEl.onclick=()=>{if(!retestCfg||!savedCfg)return;retestOn=!retestOn;applyCfg(retestOn?retestCfg:savedCfg);filledFor=draft.category;launchError="";refresh();};

function drawEngines(){
 const avail=STANDARD.map(([id,label,clr])=>{
  const node=btn(label,()=>{draft.standard=addList(draft.standard,id);launchError="";refresh();focusSoon("engine-"+id)},"engine-token engine-chip");
  node.id="engine-"+id;node.setAttribute("aria-pressed",String(draft.standard.includes(id)));drawEngineInk(node,id,label,draft.standard.includes(id));const sg=stdNotes[id]?.grade;if(sg){const sb=el("small",sg,"addon-grade");if(stdNotes[id].measurement_note)sb.title=stdNotes[id].measurement_note;node.append(sb);}node.disabled=draft.standard.length===1&&draft.standard.includes(id);if(node.disabled)node.title="Keep at least one standard engine";return node;
 });
 $("engineStrip").replaceChildren(...avail);
 $("addonStrip").hidden=!allowExtras;
 $("optionalLabel").hidden=!allowExtras;
 $("addonStrip").replaceChildren(...(allowExtras?EXTRAS.map(([id,label,delta,grade])=>{
  const selected=draft.extra.includes(id);
  const node=btn(label,()=>{
    draft.extra=addList(draft.extra,id);launchError="";refresh();focusSoon("extra-"+id);
  });
  node.id="extra-"+id;drawEngineInk(node,id,label,selected);
  node.append(el("small","+"+delta+" runs","addon-multiplier"));if(grade)node.append(el("small",grade,"addon-grade"));
  node.setAttribute("aria-pressed",String(selected));
  node.disabled=!selected&&!configured.has(id);
  if(node.disabled){
    const why=bridge.addonError||"Currently unavailable";
    node.title=why;node.append(el("span",why,"addon-disabled-label"));
  }
  return node;
 }):[]));
 $("entitlement").textContent=!plan?"No active plan.":"✓ Selected · click any engine to change"+(allowExtras?"":" · Add-ons on Growth and Team");
}
function drawCategory(){
 const badge=$("categoryBadge"), hint=$("categoryHint"), receipt=$("categoryReceipt"), meta=$("categoryMeta");
 if(!draft.category){
  badge.textContent="Setting your category from your site\u2026";
  hint.textContent="Your first snapshot's questions are picked once your category is set.";
  hint.hidden=false; receipt.hidden=true; if(meta)meta.hidden=true;
  return;
 }
 badge.textContent=CATEGORIES[draft.category]??draft.category;
 if(meta)meta.hidden=draft.category==="generic";
 hint.textContent=draft.category==="generic"?"None of the listed categories fit your brand yet.":"Questions for your runs are drawn from this category.";
 hint.hidden=false;
 if(stable.intentPending){
  receipt.innerHTML="<strong>Correction submitted.</strong> Your category stays the same until we approve a change.";
  receipt.hidden=false;
 } else receipt.hidden=true;
}
function drawIntentFilters(){
 const mount=$("intentFilters");if(!mount)return;
 const counts=new Map();let total=0;const seen=new Set();
 const tally=q=>{const t=normalize(q?.text??"");if(!t||seen.has(t))return;seen.add(t);const k=questionIntent(q)||"unlabeled";counts.set(k,(counts.get(k)??0)+1);total++;};
 draft.questions.forEach(tally);
 if(bankData&&bankData.state==="ready")bankData.items.forEach(tally);
 if(intentFilter&&!counts.has(intentFilter))intentFilter="";
 const keys=[...Object.keys(INTENTS).filter(k=>counts.has(k)),...(counts.has("unlabeled")?["unlabeled"]:[])];
 mount.hidden=total<2||keys.length<2;
 if(mount.hidden)return;
 const chip=(value,label,count)=>{const b=btn(label+" · "+count,()=>{intentFilter=value;refresh();},"intent-filter");b.setAttribute("aria-pressed",String(intentFilter===value));return b;};
 mount.replaceChildren(chip("","All",total),...keys.map(k=>chip(k,intentChipLabel(k),counts.get(k))));
}
function refresh(){
 if(gateState&&gateState.print!==gatePrint())gateState=null;
 drawRetest();drawGate();drawIntentFilters();drawQuestions();drawSaved();drawCategory();drawEngines();drawBank();estimate();persist();}
$("readAll").onclick=()=>{if(expanded&&draft.lineEdit?.index>=MAX_VISIBLE){focusSoon("questionInput");return;}expanded=!expanded;drawQuestions();};
$("writeQuestion").onclick=()=>openEdit(-1);
$("bankMore").onclick=()=>{bankOpen=!bankOpen;bankMore=bankOpen;drawBank();if(bankOpen&&(!bankData||bankData.state==="idle"))loadBank();};
$("balanceToggle").onclick=()=>{
 const pane=$("balanceEditor");pane.hidden=!pane.hidden;$("balanceToggle").setAttribute("aria-expanded",String(!pane.hidden));if(!pane.hidden){$("balanceInput").value=draft.balance===null?"":String(draft.balance);$("balanceInput").focus();}
};
$("balanceInput").oninput=(event)=>{
 const raw=event.target.value.trim(), val=/^\d+$/.test(raw)?cleanBalance(Number(raw)):null;
 draft.balance=val;$("balanceInfo").textContent=raw&&val===null?"Enter a whole, non-negative number of runs.":"Local calculation only. Your account is not connected.";
 estimate();persist();
};
function drawBank(){
 const mount=$("suggestions"), more=$("bankMore");
 const data=bankData??{state:"idle",items:[]};more.hidden=false;more.textContent=bankOpen?"Hide questions ↑":"Browse questions ↓";more.setAttribute("aria-expanded",String(bankOpen)); more.setAttribute("aria-controls","suggestions");mount.hidden=!bankOpen; if(!bankOpen)return;
 $("bankSource").textContent=!connected?"Public sample · not live":data.fallback?"General suggestions":"Category suggestions";
 if(data.state!=="ready"){
   const states={idle:"Suggested questions appear once your category is set.",loading:"Loading questions…",error:"The question bank could not load.",offline:"No offline example for this industry. Your run is unchanged."};
   mount.replaceChildren(el("p",states[data.state]??states.idle,"context"));
   if(data.state==="error")mount.append(btn("Try again",loadBank,"text-link"));return;
 }
 const items=intentFilter?data.items.filter(q=>(questionIntent(q)||"unlabeled")===intentFilter):data.items;
 if(!items.length){mount.replaceChildren(el("p",intentFilter?"No bank questions match this filter.":"No questions are available for this industry yet.","context"));return;}
 const show=bankMore?items: items.slice(0,1);
 mount.replaceChildren(...show.map((q,i)=>{
  const index=draft.questions.findIndex(x=>normalize(x.text)===normalize(q.text)), active=index>=0;
  const b=btn("",()=>{
   if(!editableList()){focusSoon("questionInput");return;}
   if(active){removeAt(index,true);focusSoon("bank-"+i);return;}
   if(!plan||draft.questions.length>=plan.limit){setNotice(plan?("This run is full ("+plan.limit+" questions). Remove one to add yours."):"At the plan limit. Remove a question before adding another.");return;}
   draft.questions.push({id:"",text:q.text,intent:intentKey(q.intent??q.intent_key),segment:typeof q.segment==="string"?q.segment:null,source:"bank"});draft.edited=true;pristine=false;refresh();setNotice("Question added to this run.");focusSoon("bank-"+i);
  },"bank-choice");
  b.id="bank-"+i;b.setAttribute("aria-pressed",String(active));b.setAttribute("aria-label",(active?"Remove from run: ":"Add to run: ")+q.text);
  const mark=el("span",active?"✓ Added":"+ Add","mark");mark.setAttribute("aria-hidden","true");const tail=el("span",null,"bank-tail");tail.append(el("span",intentChipLabel(questionIntent(q)||"unlabeled"),"intent-tag"),mark);b.append(el("span",q.text),tail);
  return b;
 }));

}
async function loadBank(){
 const category=draft.category, epoch=++requestEpoch;
 bankData={category,state:category?"loading":"idle",items:[]};
 if(!category){drawBank();return;}
 if(!connected){
   bankData=category===stable.category?{category,state:"ready",items:SAMPLE.slice(12).map((text,i)=>({text,intent:SAMPLE_TAGS[12+i]}))}:{category,state:"offline",items:[]};
   drawBank();return;
 }
 drawBank();
 try{
   const query=new URLSearchParams({category_key:category,category_label:CATEGORIES[category]});
   const r=await bridge.request("/brands/"+encodeURIComponent(brand.id)+"/suggested-questions?"+query.toString(),"GET");
   if(epoch!==requestEpoch||!dialog.open)return;
   if(!r||String(r.brand_id)!==String(brand.id)||!Array.isArray(r.items)||typeof r.fallback!=="boolean"||(r.category_key!==category&&!(r.fallback===true&&r.category_key==="generic")))throw Error();
   const seen=new Set(),items=r.items.filter(q=>usable(q?.text)&&!seen.has(normalize(q.text))&&!!seen.add(normalize(q.text)));
   bankData={category,state:"ready",fallback:r.fallback,items};
 }catch{if(epoch!==requestEpoch)return;bankData={category,state:"error",items:[]};}
 prefill();drawBank();
}
function prefill(){
 if(launching||!pristine||draft.lineEdit||!plan||filledFor===draft.category||!bankData||bankData.state!=="ready")return;
 filledFor=draft.category;
 if(!bankData.items.length)return;
 draft.questions=bankData.items.slice(0,plan.limit).map(q=>({id:"",text:q.text,intent:intentKey(q.intent??q.intent_key),segment:typeof q.segment==="string"?q.segment:null,source:"bank"}));
 refresh();
}
const dialog=root;
function open(hostIn, hooksIn){if(dialog.open||launching)return;seed(hostIn, hooksIn);refresh();dialog.showModal();dialog.scrollTop=0;$("close").focus({preventScroll:true});if(!bankData||bankData.state==="loading"||bankData.category!==draft.category)loadBank();}
function close(){
 if(!dialog.open)return;
 ++requestEpoch;
 persist();dialog.close();if(hooks.onClose)hooks.onClose();
}
$("close").onclick=close;
dialog.addEventListener("cancel",e=>{e.preventDefault();close()});
window.addEventListener("keydown",e=>{if(e.key==="Escape"&&dialog.open){e.preventDefault();e.stopPropagation();close();}},true);
// A single outside release dismisses. It doesn't require matching pointer-down.
dialog.addEventListener("pointerup",e=>{
 const r=$("paper").getBoundingClientRect();
 if(e.button===0 && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)){close();}
},true);
function gatePrint(){return JSON.stringify(draft.questions.map(q=>[q.text,q.source]));}
function findingExtra(f){
 if(typeof f?.detail==="string"){
   const literal=f.detail.match(/placeholder_included:([^,]+)/)?.[1];
   const length=f.detail.match(/chars=(\d+)/)?.[1];
   return [literal&&"“"+literal+"”",length&&length+" characters"].filter(Boolean).join(" · ");
 }
 const d=f&&typeof f.detail==="object"&&f.detail?f.detail:null;if(!d)return "";
 const lit=d.placeholder??(d.placeholder_included&&(typeof d.placeholder_included==="string"?d.placeholder_included:d.placeholder_included.placeholder??d.placeholder_included.literal));
 const parts=[];
 if(typeof lit==="string"&&lit)parts.push("\u201C"+lit+"\u201D");
 const chars=d.chars??d.char_count;if(Number.isFinite(chars))parts.push(chars+" characters");
 return parts.join(" \u00B7 ");
}
function drawGate(){
 const box=$("gateBox");if(!box)return;
 if(!gateState){box.hidden=true;box.replaceChildren();return;}
 const head=el("h3",gateState.kind==="blocked"?"This question can\u2019t be saved as written":"Check this question","gate-head");
 box.replaceChildren(head);
 if(gateState.kind==="warning")box.append(el("p","Answers to flagged questions aren\u2019t comparable and may not reflect how buyers actually ask.","context gate-cons"));
 const list=el("div",null,"gate-list");
 for(const item of gateState.items||[]){
   const idx=parseInt(String(item.slot||"").replace(/\D/g,""),10)-1;
   const q=draft.questions[idx];if(!q)continue;
   const row=el("div",null,"gate-row");
   row.append(el("p",q.text,"gate-q"));
   for(const f of Array.isArray(item.findings)?item.findings:[]){
     const label=f&&Object.hasOwn(FLAG_LABELS,f.check)?FLAG_LABELS[f.check]:"Review wording";
     const line=el("p",null,"gate-f");
     line.append(el("span",label,"intent-tag src-tag"));
     const extra=findingExtra(f);if(extra)line.append(document.createTextNode(" "+extra));
     row.append(line);
   }
   list.append(row);
 }
 box.append(list);
 const acts=el("div",null,"gate-acts");
 const editFirst=()=>{
   const item=(gateState.items||[])[0];
   const idx=item?parseInt(String(item.slot||"").replace(/\D/g,""),10)-1:-1;
   gateState=null;drawGate();
   intentFilter="";
   if(idx>=0&&draft.questions[idx])openEdit(idx);
   else refresh();
 };
 if(gateState.kind==="warning"){
   const anyway=btn("Save anyway",()=>{attemptLaunch(true);},"primary");
   anyway.dataset.ack="true";
   acts.append(anyway,btn("Edit question",editFirst,"text-link"));
 }else{
   acts.append(btn("Edit question",editFirst,"primary"));
 }
 box.append(acts);
 box.hidden=false;
}
async function attemptLaunch(ack){
 const c=cost();if(blocked(c))return;
 if(ack&&(gateState?.kind!=="warning"||gateState.print!==gatePrint()))return;
 // Freeze this exact selection until its receipt arrives. A later rejection
 // must replace the previous warning, not hide behind its Save anyway action.
 const questions=draft.questions.map((q,i)=>({
   id:q.id||("draft-"+(i+1)),text:q.text,slot:"Q"+(i+1),
   source:q.source==="bank"?"bank":"custom",
   ...(q.source==="bank"&&q.segment?{segment:q.segment}:{})
 }));
 const submitted=gatePrint();
 gateState=null;launching=true;launchError="";launchBalanceBlocked=false;pristine=false;
 drawGate();estimate();dialog.setAttribute("aria-busy","true");
 const controls=Array.from(dialog.querySelectorAll("button:not(:disabled),textarea:not(:disabled),select:not(:disabled)")).filter(n=>n.id!=="close");
 controls.forEach(n=>n.disabled=true);
 let accepted=false;
 try{
    await bridge.launchSnapshot({brand_id:brand.id,questions,standard_engines:[...draft.standard],extended_engines:[...draft.extra],direction_ack:ack===true});
    accepted=true;
 }catch(err){
    launchBalanceBlocked=err?.scope!=="brand"&&(err?.code==="insufficient_points"||err?.message==="Insufficient run balance.");
    const items=Array.isArray(err?.items)?err.items.filter(item=>/^Q?\d+$/i.test(item?.slot)&&questions[Number(String(item.slot).replace(/^Q/i,""))-1]):[];
    if((err?.code==="direction_warning"||err?.code==="direction_blocked")&&items.length&&submitted===gatePrint()){
      gateState={kind:err.code==="direction_warning"?"warning":"blocked",items,print:submitted};
    }else launchError=err?.code==="question_count_exceeds_tier_limit"&&plan
       ?"This brief has "+c.n+" questions; "+plan.name+" allows "+plan.limit+"."
       :err?.message||"The snapshot could not be started. Your draft is still here.";
 }finally{
   controls.forEach(n=>n.disabled=false);dialog.removeAttribute("aria-busy");launching=false;
 }
 if(accepted){close();return;}
 drawGate();estimate();
 const target=gateState?$("gateBox"):$("reason");
 target.tabIndex=-1;
 if(dialog.open){target.focus({preventScroll:true});target.scrollIntoView({block:"nearest",behavior:"instant"});}
}
$("start").onclick=()=>{attemptLaunch(false);};
$("runPackExit").onclick=()=>{
  close();
  void bridge?.showRunPacks?.();
};
return { open, close };
  }

  const runBrief = createRunBrief();

  async function openRunBrief(source, opts = {}) {
    assert(plan.track && editable() && !pendingRun);
    if (!brand) return navigate("brands-new");
    const brandId = brand.id;
    const balanceRead = Promise.all([readBillingView(), quota()]);
    let config = null;
    const lastRow = (runs || []).find(r => r && r.status === "done" && str(r.run_id || r.snapshot_id) && (!r.brand_id || r.brand_id === brandId));
    const [savedSet, , , retestDoc] = await Promise.all([
      Promise.resolve(snapshotLoad)
        .then(() => savedSnapshotQuestions())
        .catch(() => []),
      optional(api(brandPath() + "/engines").catch(() => api(brandPath() + "/engines"))).then((data) => {
        if (validBrandEngines(data, brandId)) { config = data; noteEngineCatalog(data); }
      }),
      balanceRead,
      lastRow ? optional(api("/snapshots/history/" + enc(lastRow.run_id || lastRow.snapshot_id))) : Promise.resolve(null),
    ]);
    const ansText = {};
    for (const a of (retestDoc?.answers || [])) {
      const k = a?.question_id || a?.slot;
      if (k && a?.question_text && !ansText[k]) ansText[k] = a.question_text;
    }
    const retestQs = (retestDoc?.questions || [])
      .map(q => ({ id: q?.id || "", text: q?.text || ansText[q?.id] || "", source: q?.source, segment: q?.segment }))
      .filter(q => q.text);
    const retestEngs = Array.isArray(retestDoc?.run?.engines) ? retestDoc.run.engines
      : (Array.isArray(lastRow?.engines) ? lastRow.engines : []);
    if (!brand || brand.id !== brandId || stopped) return;
    const host = {
      brand: {
        id: brand.id,
        name: brand.name,
        category_key: brand.category_key || "",
        category_intent_pending: !!brand.category_intent_pending,
        saved_questions: savedSet.map(({id,text,source,segment}) => ({id,text,source,segment,intent:""})),
      },
      workspaceId: identity.team_id,
      plan: tierOf(identity),
      standardEngines: config
        ? [...config.standard_engines]
        : brandStandardEngines.map(([id]) => id),
      extendedEngines: config ? [...config.extended_engines] : [],
      addonError: !config ? "Availability unconfirmed" :
        !config.can_enable_extended ? "Not included in your plan" : "",
      availableAddons: config?.can_enable_extended
        ? config.available_extended_engines
            .filter((item) => item?.configured === true)
            .map((item) => item.engine)
        : [],
      availableStandard: config ? [...config.available_standard_engines] : null,
      standardNotes: config?.standard_engine_notes || {},
      availableExtras: config ? config.available_extended_engines : null,
      runsBalance: billingRuns(),
      packActionLabel: canBuyRunPacks() ? "View Run Packs" : "View Plan & Runs",
      showRunPacks: viewRunPacks,
      retest: retestQs.length ? { questions: retestQs, engines: retestEngs, label: lastRow?.started_at ? date(lastRow.started_at) : "" } : null,
      startRetest: !!(opts && opts.retest),
      canRun: true,
      categoryKeys: visibleCategoryKeys,
      request: (path, method = "GET") => api(path, method),
      launchSnapshot: async (payload) => {
        const mirror = {
          category: payload.category_key || "",
          questions: payload.questions.map((q) => ({
            id: q.id,
            text: q.text,
            slot: q.slot,
            source: q.source,
            segment: q.segment,
            checked: true,
          })),
          standard: new Set(payload.standard_engines),
          extended: new Set(payload.extended_engines),
          extraRivals: [],
          loadingQuestions: false,
          loadingEngines: false,
          launching: false,
          showRivalInput: false,
        };
        const [me] = await Promise.all([refreshIdentity(), readBillingView()]);
        assert(brand?.id === brandId && payload.brand_id === brandId,
          "The active brand changed. Review the brief again.");
        assert(
          mirror.questions.length &&
            mirror.questions.length <= snapshotQuestionLimit(),
          "Select up to " + snapshotQuestionLimit() + " buyer questions.",
        );
        assert(mirror.standard.size, "Select at least one standard engine.");
        const remaining = billingRuns();
        assert(remaining !== null, "Run balance unavailable. Refresh before starting.");
        assert(snapshotCost(mirror).runs <= remaining, "Insufficient run balance.");
        const body = {
          tier: me.tier,
          brand_id: brand.id,
          brand: { name: brand.name, domain: brand.domain },
          competitors: snapshotRivalNames(mirror),
          questions: mirror.questions.map(({ id, text, slot, source, segment }) => ({ id, text, slot, source, ...(segment ? { segment } : {}) })),
          standard_engines: [...mirror.standard],
          extended_engines: [...mirror.extended],
          direction_ack: !!payload.direction_ack,
        };
        await submitSnapshot(body);
      },
    };
    runBrief.open(host, {
      onClose: () => {
        try {
          source?.focus?.({ preventScroll: true });
        } catch {}
      },
    });
  }

  boot();
})();
