import { mountReport } from "./diagnosis-report-reader.js";

const params = new URLSearchParams(location.search);
const guest = params.has("share");
const incomingToken = params.get("share");
const reportId = params.get("report");
const preview = guest ? /^preview-[a-f0-9]{32}$/.test(incomingToken || "") : !reportId && params.get("preview") === "report";
const storageKey = "citmark:diagnosis-report-preview:share";
const tokenPattern = /^[A-Za-z0-9_-]{16,256}$/;
const validToken = (token) => typeof token === "string" && tokenPattern.test(token);

// Integration point. Buyer reads and mutations require an authenticated owner.
// Guest reads authorize only by an active token and must return public report
// fields only. An unavailable adapter cannot grant either kind of access.
const liveApi = {
  getBuyer: async () => null,
  getShared: async () => null,
  createShare: async () => ({ ok: false }),
  revokeShare: async () => ({ ok: false })
};
const previewData = () => import("./diagnosis-report-preview.js").then(({ previewReport }) => previewReport);
const previewApi = {
  async getBuyer() {
    return {
      mode: "buyer", id: "example-report", report: await previewData(),
      voucherCode: "DEMO-NOT-REDEEMABLE", shareToken: localStorage.getItem(storageKey)
    };
  },
  async getShared(token) {
    if (token !== localStorage.getItem(storageKey)) return null;
    return { mode: "guest", report: await previewData() };
  },
  async createShare() {
    let token = localStorage.getItem(storageKey);
    if (!token) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      token = "preview-" + Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(storageKey, token);
    }
    return { ok: true, token };
  },
  async revokeShare(id, token) {
    if (localStorage.getItem(storageKey) === token) localStorage.removeItem(storageKey);
    return { ok: true };
  }
};
const api = preview ? previewApi : liveApi;

const strings = {
  en: {
    buyer: "Buyer view · Private", guest: "Shared report · Read only",
    demo: "Sample data", demoInfo: "Preview links work only in this browser profile.",
    voucher: "Your $29 Growth credit", voucherRule: "One use within 30 days. Growth monthly ($99 → $70) or quarterly ($249 → $220) only. Not valid on $49 Monitoring.",
    shareTitle: "Share this report", shareRule: "Anyone with the link can read the report. Your credit code and account controls aren’t shared.",
    create: "Generate read-only link", revoke: "Revoke link", copy: "Copy link", link: "Read-only link",
    created: "Link ready to copy.", revoked: "Link revoked.", copied: "Link copied.",
    copyFail: "Couldn’t copy automatically. Select and copy the link above.",
    updating: "Updating share link…", retry: "Couldn’t update the link. Try again.",
    loading: "Opening report…", unavailable: "Report unavailable",
    buyerDenied: "Open the report from your delivery email while signed in as the buyer.",
    guestDenied: "This read-only link is invalid, expired or has been revoked."
  },
  zh: {
    buyer: "买家视图 · 私密", guest: "分享报告 · 只读",
    demo: "示例数据", demoInfo: "预览链接仅在当前浏览器配置中有效。",
    voucher: "您的 $29 Growth 专属抵扣", voucherRule: "30 天内限用一次，仅限 Growth 月付（$99 → $70）或季付（$249 → $220），不适用于 $49 Monitoring 监测版。",
    shareTitle: "分享这份报告", shareRule: "有链接即可阅读报告。抵扣码和账号操作不会共享。",
    create: "生成只读分享链接", revoke: "撤销链接", copy: "复制链接", link: "只读分享链接",
    created: "链接已生成，可以复制。", revoked: "链接已撤销。", copied: "链接已复制。",
    copyFail: "无法自动复制，请手动复制上面的链接。",
    updating: "正在更新分享链接…", retry: "无法更新链接，请重试。",
    loading: "正在打开报告…", unavailable: "报告无法打开",
    buyerDenied: "请用买家账号登录，并从交付邮件打开报告。",
    guestDenied: "此只读链接无效、已过期或已被撤销。"
  }
};
let language = params.get("lang") === "en" ? "en" : "zh";
const t = (key) => strings[language][key];
const byId = (id) => document.getElementById(`report-${id}`);
const content = byId("content");
const notice = byId("notice");
let owner = null;
let token = null;
let busy = false;
let message = "";
let ownerUI = null;

function node(tag, className = "") {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function noticeText(title, description = "") {
  document.documentElement.lang = language === "en" ? "en" : "zh-CN";
  byId("notice-title").textContent = t(title);
  byId("notice-copy").textContent = description ? t(description) : "";
}

function unavailable() {
  const audio = content.querySelector("audio");
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  content.hidden = true;
  content.replaceChildren();
  noticeText("unavailable", guest ? "guestDenied" : "buyerDenied");
  notice.hidden = false;
  document.title = `${t("unavailable")} — CitMark`;
}

function shareUrl() {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set("share", token);
  url.searchParams.set("lang", language);
  return url.href;
}

function updateOwner() {
  const ui = ownerUI;
  if (!ui) return;
  ui.shareTitle.textContent = t("shareTitle");
  ui.shareRule.textContent = t("shareRule") + (preview ? ` ${t("demoInfo")}` : "");
  ui.voucherTitle.textContent = t("voucher");
  ui.voucherRule.textContent = t("voucherRule");
  ui.link.setAttribute("aria-label", t("link"));
  ui.link.hidden = !token;
  ui.link.value = token ? shareUrl() : "";
  ui.create.hidden = Boolean(token);
  ui.copy.hidden = ui.revoke.hidden = !token;
  for (const key of ["create", "copy", "revoke"]) {
    ui[key].textContent = t(key);
    ui[key].disabled = busy;
  }
  ui.status.textContent = message ? t(message) : "";
}

async function changeShare(create) {
  if (busy) return;
  busy = true;
  message = "updating";
  updateOwner();
  try {
    const result = create ? await api.createShare(owner.id) : await api.revokeShare(owner.id, token);
    if (!result?.ok || (create && !validToken(result.token))) throw new Error("Share link not updated");
    token = create ? result.token : null;
    message = create ? "created" : "revoked";
  } catch {
    message = "retry";
  } finally {
    busy = false;
    updateOwner();
    if (message !== "retry") (create ? ownerUI.copy : ownerUI.create).focus();
  }
}

async function copyShare() {
  if (!token || busy) return;
  const link = shareUrl();
  try {
    await navigator.clipboard.writeText(link);
    if (token && shareUrl() === link) message = "copied";
  } catch {
    if (token && shareUrl() === link) {
      ownerUI.link.focus();
      ownerUI.link.select();
      message = "copyFail";
    }
  }
  updateOwner();
}

function addBuyerUI() {
  const grid = node("div", "report-owner-grid");
  const share = node("section", "report-owner-card");
  const voucher = node("section", "report-owner-card");
  const actions = node("div", "report-owner-actions");
  const code = node("code", "report-voucher-code");
  code.textContent = owner.voucherCode || "";
  ownerUI = {
    shareTitle: node("h2"), shareRule: node("p"), link: node("input"),
    voucherTitle: node("h2"), voucherRule: node("p"),
    create: node("button", "primary"), copy: node("button", "primary"), revoke: node("button"),
    status: node("p")
  };
  const ui = ownerUI;
  ui.link.readOnly = true;
  ui.link.spellcheck = false;
  ui.status.setAttribute("role", "status");
  ui.status.setAttribute("aria-atomic", "true");
  for (const button of [ui.create, ui.copy, ui.revoke]) button.type = "button";
  ui.create.addEventListener("click", () => changeShare(true));
  ui.revoke.addEventListener("click", () => changeShare(false));
  ui.copy.addEventListener("click", copyShare);
  actions.append(ui.create, ui.copy, ui.revoke);
  share.append(ui.shareTitle, ui.shareRule, actions, ui.link, ui.status);
  voucher.append(ui.voucherTitle, code, ui.voucherRule);
  grid.append(share);
  if (code.textContent) grid.append(voucher);
  byId("buyer").append(grid);
}

function applyModeLanguage(lang) {
  language = lang;
  byId("mode").textContent = t(guest ? "guest" : "buyer") + (preview ? ` · ${t("demo")}` : "");
  updateOwner();
}

function validReport(d) {
  return d && Array.isArray(d.engines) && Array.isArray(d.engineShort) &&
    d.engines.length > 0 && d.engines.length === d.engineShort.length &&
    Number.isInteger(d.roundCount) && d.roundCount >= 1 && d.roundCount <= 20 &&
    Array.isArray(d.questions) && d.questions.every((q) =>
      Array.isArray(q?.rounds) && q.rounds.length === d.roundCount && q.rounds.every((round) =>
        typeof round === "string" && round.length === d.engines.length && /^[01?]+$/.test(round))) &&
    d.answerCounts && [d.topSourceDomains, d.actionCards, d.fixes].every(Array.isArray);
}

async function load() {
  noticeText("loading");
  try {
    const data = guest ? (validToken(incomingToken) && await api.getShared(incomingToken))
      : ((preview || reportId) && await api.getBuyer(reportId));
    if (!validReport(data?.report) || data.mode !== (guest ? "guest" : "buyer") || (!guest && !data.id)) {
      unavailable();
      return;
    }
    if (!guest) {
      owner = data;
      token = validToken(data.shareToken) ? data.shareToken : null;
      addBuyerUI();
    } else {
      byId("buyer").remove();
    }
    mountReport(data.report, applyModeLanguage);
    notice.hidden = true;
    content.hidden = false;
  } catch {
    unavailable();
  }
}

if (preview) {
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    const active = localStorage.getItem(storageKey);
    if (guest && active !== incomingToken) unavailable();
    else if (owner && !busy) {
      token = validToken(active) ? active : null;
      message = "";
      updateOwner();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && guest && localStorage.getItem(storageKey) !== incomingToken) unavailable();
  });
}
load();
