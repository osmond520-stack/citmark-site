/* CitMark editorial rev3 report reader, adapted from backend 994c3d8. */
"use strict";

/* Run data injected by the report builder. */
var REPORT_DATA;
var onLanguageChange;
var CAT_NAMES = ["选型对比", "场景推荐", "购买决策"];

/* =====================================================================
   I18N — rev3: 中文 / EN 一键切换
   - ?lang=en 默认打开英文版；切换器在 masthead 第一行右侧；切换后同步
     <html lang> 与 <title>，并通过 history.replaceState 更新 URL 参数。
   - 06 实测矩阵里的 15 道海外买主提问保留原始英文题面不变；品牌名未传时
     中文显示“您的品牌”、英文显示“Your Brand”（bnFor）。
   - 实测题面、答案状态、修复项和信源均由报告生成器绑定。
   ===================================================================== */
var I18N = {
  zh: {
    stability_short: "{hits} / {known} 条已取回答",
    unavailable_comp: "未确认",
    uncategorized: "未分类",
    empty_fixes: "本次证据不足以指定页面改动。请先核对原题原答。",
    empty_sources: "本次已取得的回答无可确认的外部信源。",
    empty_share: "没有三轮齐备的竞品截胡记录。",
    no_answer: "未取得回答",
    competitor_page: "{q} 的原答引用了头号竞品页面",
    meta_note: "通常 3 个工作日内交付 · 本次交付为标准自助诊断报告，不含 1 对 1 讲读与咨询。",
    doc_title: "深度诊断报告",
    report_h1_sub: "AI 搜索可见度深度诊断",
    meta_category: "品类",
    meta_sample: "样本",
    recorded_score: "原测可见度 {score}（计分样本 {hits}/{valid}）",
    meta_region: "地区",
    meta_date: "日期",
    sample_text: "{q} 题 × {e} 引擎 × {r} 轮 · {records} 条实测记录，{answers} 条有回答",
    s01_title: "一页结论",
    s02_title: "AI 语音精讲",
    s02_intro: "边听边看原题与证据。语音依次说明最大缺口、头号竞品页面和本周优先动作。",
    s03_title: "谁在抢你的核心下单词",
    s04_title: "AI 在引用谁，你就该去哪里",
    s04_intro: "基于本次已取得的回答统计高频外部信源域名。完整原文 URL 导出为 Growth 增长版权益，本次快照展示 Top 3 域名。",
    s05_title: "本周修复清单",
    s06_title: "{q} 题 × {e} 引擎 × {r} 轮实测底稿",
    kpi_absent: "<b>有回答但未提及品牌的题数</b>",
    kpi_top: "<b>头号竞品 {comp}<br>稳居前排题数</b>",
    kpi_links: "<b>外部信源引用次数</b>",
    tk_gap_key: "最大流量缺口",
    tk_gap_body: "{brand} 在 <b>{misses}/{answers} 条</b>已取得回答中未被提及，其中 <b>{n} 题</b>的已取得回答均无提及。未取得的回答未计入。",
    tk_comp_key: "竞品抢位方式",
    tk_comp_body: "{comp} 在 <b>{n} 题</b>稳居前排，主要依靠官网对比页与第三方 Best-of 测评榜占据推荐位。",
    tk_action_key: "本周优先动作",
    tk_action_body: "先补齐官网结构化对比表与参数 FAQ（见 05 修复清单第 1 步），优先撬动 Perplexity 与 Google AIO / AI Mode 的实时收录。",
    voice_label: "中文语音精讲",
    voice_ready: "点击播放按钮收听完整语音精讲，支持 1.0x / 1.25x / 1.5x 倍速切换。",
    voice_pending: "语音精讲生成中，交付后可在此收听。",
    voice_not_ready: "语音精讲尚未生成，交付后可在此收听。",
    voice_fallback: "当前语言的语音尚未就绪，先为你播放另一语言版本。",
    bar_unit: " / {q} 题",
    th_q: "题号",
    th_intent: "意图分类",
    th_comp: "截胡竞品",
    th_stable: "稳居程度",
    stable_unit: " 个引擎 3/3 稳居",
    src_citations: " 次引用",
    src_sub: "完整原文 URL 见 Growth 增长版导出",
    src_ref: "信源：",
    tab_all: "全部 {q} 题",
    tab_absent: "已取回答未提及",
    tab_0: "选型对比",
    tab_1: "场景推荐",
    tab_2: "购买决策",
    pain_badge: "{n} 题未命中",
    legend_on: "<i class=\"dot on\"></i> 上榜",
    legend_off: "<i class=\"dot off\"></i> 未上榜",
    legend_hint: "点击任意题展开实测记录",
    matrix_head: "买主提问（点击展开实测明细）",
    q_mentioned: "{n} 次提及 / {answered} 条已取回答",
    q_absent: "已取回答未提及",
    empty_filter: "当前筛选下暂无题目。",
    rec_th_round: "轮次",
    rec_th_engine: "引擎",
    rec_th_status: "状态",
    rec_th_stability: "已取得回答中的提及",
    rec_th_domain: "引用域名",
    st_hit: "上榜",
    st_miss: "未上榜",
    stab_3: "3/3 稳定上榜",
    stab_2: "2/3 较稳",
    stab_1: "1/3 偶发蹭到",
    stab_0: "0/3 缺席",
    colophon: "CitMark 深度诊断 · 报告基于 AI 引擎公开回答整理，仅供参考。",
  },
  en: {
    stability_short: "{hits} / {known} captured answers",
    unavailable_comp: "Unconfirmed",
    uncategorized: "Uncategorized",
    empty_fixes: "The run does not support a specific page edit. Check the original questions and answers first.",
    empty_sources: "No external sources were captured in the available answers.",
    empty_share: "No competitor held a recorded position across all three rounds.",
    no_answer: "No answer captured",
    competitor_page: "An answer to {q} cited a page from the leading competitor",
    meta_note: "Delivered within 3 business days · This is the standard self-serve diagnosis report, without a 1-on-1 walkthrough or consultation.",
    doc_title: "Deep Diagnosis Report",
    report_h1_sub: "AI Search Visibility Deep Diagnosis",
    meta_category: "Category",
    meta_sample: "Sample",
    recorded_score: "Recorded visibility {score} ({hits}/{valid} scored answers)",
    meta_region: "Region",
    meta_date: "Date",
    sample_text: "{q} questions × {e} engines × {r} rounds · {records} recorded runs, {answers} answered",
    s01_title: "One-Page Conclusion",
    s02_title: "AI Audio Briefing",
    s02_intro: "Listen while reviewing the original questions and evidence. The briefing covers the largest gap, the leading competitor page, and what to fix first.",
    s03_title: "Who Is Taking Your Core Keywords",
    s04_title: "Who AI Cites Is Where You Should Be",
    s04_intro: "Most-cited external source domains from the answers recorded in this run. Full source URLs are a Growth export; this snapshot shows the top three domains.",
    s05_title: "This Week's Fix List",
    s06_title: "{q} Questions × {e} Engines × {r} Rounds — Full Test Records",
    kpi_absent: "<b>Questions with answers that never mentioned your brand</b>",
    kpi_top: "<b>Questions where top competitor {comp}<br>holds the top spots</b>",
    kpi_links: "<b>External source citations</b>",
    tk_gap_key: "Biggest visibility gap",
    tk_gap_body: "<b>{misses}/{answers}</b> captured answers did not mention {brand}. For <b>{n} questions</b>, none of the captured answers mentioned the brand.",
    tk_comp_key: "How competitors take your spots",
    tk_comp_body: "{comp} holds the top spots in <b>{n} questions</b>, mainly through its comparison pages and third-party Best-of lists.",
    tk_action_key: "Priority action this week",
    tk_action_body: "First, complete the structured comparison table and parameter FAQ on your site (see fix list step 1), targeting Perplexity and Google AIO / AI Mode for fast indexing.",
    voice_label: "English audio briefing",
    voice_ready: "Tap play to listen to the full briefing. Speeds: 1.0x / 1.25x / 1.5x.",
    voice_pending: "The audio briefing is being generated — you'll be able to listen here once delivered.",
    voice_not_ready: "The audio briefing isn't ready yet — it will be available here once delivered.",
    voice_fallback: "The briefing in this language isn't ready yet — playing the other language version for now.",
    bar_unit: " / {q} questions",
    th_q: "#",
    th_intent: "Intent",
    th_comp: "Intercepting competitor",
    th_stable: "How stable",
    stable_unit: " engines at 3/3",
    src_citations: " citations",
    src_sub: "Full source URLs available in the Growth plan export",
    src_ref: "Source: ",
    tab_all: "All {q} questions",
    tab_absent: "Not mentioned in captured answers",
    tab_0: "Comparison",
    tab_1: "Use cases",
    tab_2: "Purchase",
    pain_badge: "{n} questions missed",
    legend_on: "<i class=\"dot on\"></i> Mentioned",
    legend_off: "<i class=\"dot off\"></i> Not mentioned",
    legend_hint: "Open any question to inspect its measured records",
    matrix_head: "Buyer questions (click to expand the recorded answers)",
    q_mentioned: "{n} mentions / {answered} captured answers",
    q_absent: "Not mentioned in captured answers",
    empty_filter: "No questions match this filter.",
    rec_th_round: "Round",
    rec_th_engine: "Engine",
    rec_th_status: "Status",
    rec_th_stability: "Mentions in captured answers",
    rec_th_domain: "Cited domain",
    st_hit: "Mentioned",
    st_miss: "Not mentioned",
    stab_3: "3/3 consistently mentioned",
    stab_2: "2/3 mostly stable",
    stab_1: "1/3 occasional",
    stab_0: "0/3 absent",
    colophon: "CitMark Deep Diagnosis · Based on public answers from AI engines, for reference only.",
  }
};
var LANG = "zh";
var currentFilter = "all";
function t(key, vars) {
  var v = (I18N[LANG] && I18N[LANG][key] != null) ? I18N[LANG][key] : (I18N.zh[key] != null ? I18N.zh[key] : key);
  if (vars) {
    Object.keys(vars).forEach(function(k) { v = v.split("{" + k + "}").join(String(vars[k])); });
  }
  return v;
}
/* 品牌名：已传用品牌名；未传时中文“您的品牌” / 英文“Your Brand”。 */
function bnFor(d) { return d.brand || (LANG === "en" ? "Your Brand" : "您的品牌"); }

function catName(i) {
  if (i < 0) return t("uncategorized");
  return LANG === "en" ? ["Comparison", "Use Cases", "Purchase"][i] : CAT_NAMES[i];
}
function shape(d) {
  return {q: d.questions.length, e: d.engines.length, r: d.roundCount,
          records: Number(d.recordCount) || 0, answers: Number(d.answerCount) || 0};
}
function emptyNote(key) {
  return '<p style="color:var(--muted);padding:16px 0;">' + esc(t(key)) + '</p>';
}
function detectLang() {
  try {
    var p = new URLSearchParams(window.location.search).get("lang");
    if (p === "en" || p === "zh") return p;
  } catch (e) {}
  return "zh";
}
function setLang(l) {
  var nl = (l === "en") ? "en" : "zh";
  if (nl === LANG) return;
  pauseVoiceUI();
  LANG = nl;
  try {
    var u = new URL(window.location.href);
    u.searchParams.set("lang", LANG);
    history.replaceState(null, "", u.toString());
  } catch (e) {}
  applyLanguage();
  syncVoiceTrack(REPORT_DATA, true);
}
/* ---------- 双语双轨语音：按当前语言取轨，另一轨就绪时自动回退 ---------- */
function voiceTrack(d, lang) {
  function ready(u) {
    if (typeof u !== "string" || !u || u.includes("{{")) return false;
    try {
      var url = new URL(u, location.href);
      return url.origin === location.origin || url.protocol === "https:";
    } catch (e) { return false; }
  }
  var zh = d.voiceUrlZh, en = d.voiceUrlEn;
  /* 向下兼容：新字段皆未填、旧 voiceUrl 已填时，旧轨双语共用 */
  if (!ready(zh) && !ready(en) && ready(d.voiceUrl)) { zh = d.voiceUrl; en = d.voiceUrl; }
  var durZh = d.voiceDurationZh || d.voiceDurationHint || "00:00";
  var durEn = d.voiceDurationEn || d.voiceDurationHint || "00:00";
  if (lang === "en") {
    if (ready(en)) return { url: en, dur: durEn, lang: "en", fallback: false };
    if (ready(zh)) return { url: zh, dur: durZh, lang: "zh", fallback: true };
    return { url: null, dur: durEn, lang: "en", fallback: false };
  }
  if (ready(zh)) return { url: zh, dur: durZh, lang: "zh", fallback: false };
  if (ready(en)) return { url: en, dur: durEn, lang: "en", fallback: true };
  return { url: null, dur: durZh, lang: "zh", fallback: false };
}
function pauseVoiceUI() {
  var audio = document.getElementById("voicePlayer");
  if (!audio) return;
  if (!audio.paused) audio.pause();
  try { audio.currentTime = 0; } catch (e) {}
  var fill = document.getElementById("progressFill");
  if (fill) fill.style.width = "0%";
  var icon = document.getElementById("playIcon");
  if (icon) icon.innerHTML = '<polygon points="4,2 14,8 4,14"></polygon>';
}
function syncVoiceTrack(d, toastOnFallback) {
  var audio = document.getElementById("voicePlayer");
  if (!audio) return;
  var vt = voiceTrack(d, LANG);
  var timeEl = document.getElementById("audioTime");
  var fill = document.getElementById("progressFill");
  if (vt.url) {
    if (audio.getAttribute("src") !== vt.url) { audio.src = vt.url; }
    try { audio.currentTime = 0; } catch (e) {}
  } else {
    audio.removeAttribute("src");
    try { audio.load(); } catch (e) {}
  }
  if (timeEl) timeEl.textContent = "00:00 / " + vt.dur;
  if (fill) fill.style.width = "0%";
  applyVoiceLang(d);
  if (vt.fallback && toastOnFallback) document.getElementById("audioStatus").textContent = t("voice_fallback");
}
function applyVoiceLang(d) {
  var label = document.getElementById("voiceLabel");
  if (label) label.textContent = d.brand ? t("voice_label") + " · " + d.brand : t("voice_label");
  document.getElementById("playBtn").setAttribute("aria-label", LANG === "en" ? "Play or pause audio" : "播放或暂停语音");
  var stEl = document.getElementById("audioStatus");
  if (stEl) {
    var vt = voiceTrack(d, LANG);
    stEl.textContent = vt.url ? t("voice_ready") : t("voice_pending");
  }
}
function applyLanguage() {
  var d = REPORT_DATA;
  document.documentElement.lang = LANG === "en" ? "en" : "zh-CN";
  document.documentElement.style.setProperty("--report-engine-count", d.engines.length);
  Array.prototype.forEach.call(document.querySelectorAll("#langSwitch [data-lang]"), function(b) {
    b.classList.toggle("active", b.getAttribute("data-lang") === LANG);
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-i18n]"), function(el) {
    var v = t(el.getAttribute("data-i18n"), shape(d));
    if (v != null) el.innerHTML = v;
  });
  var st = computeStats(d);
  var pb = document.getElementById("painBadge");
  if (pb) { if (st.absent > 0) { pb.textContent = t("pain_badge", { n: st.absent }); } else { pb.style.display = "none"; } }
  renderMeta(d);
  renderConclusion(d, st);
  renderShare(d, st);
  renderSources(d, st);
  renderFixes(d);
  renderMatrix(d, currentFilter);
  onLanguageChange(LANG);
  applyVoiceLang(d);
}

function esc(s) {
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function questionsHits(q, size) {
  var hits = Array(size).fill(0), known = Array(size).fill(0);
  q.rounds.forEach(function(row) {
    for (var i = 0; i < size; i++) {
      if (row[i] !== "?") known[i]++;
      if (row[i] === "1") hits[i]++;
    }
  });
  return {hits: hits, known: known};
}
function isAbsent(q) {
  return !q.rounds.some(function(row) { return row.indexOf("1") !== -1; }) &&
    q.rounds.some(function(row) { return row.indexOf("0") !== -1; });
}
function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return "00:00";
  var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
}


function computeStats(d) {
  var absent = 0, misses = 0, topStable = 0;
  var compCount = Object.create(null);
  d.questions.forEach(function(q) {
    if (isAbsent(q)) absent++;
    q.rounds.forEach(function(row) { misses += row.split("0").length - 1; });
    if (!q.comp?.name || q.comp.stable < 1) return;
    compCount[q.comp.name] = (compCount[q.comp.name] || 0) + 1;
    if (q.comp.name === d.competitor) topStable++;
  });
  return {
    absent: absent, misses: misses, links: Number(d.externalSourcesTotal) || 0, topStable: topStable,
    topComps: Object.keys(compCount).map(function(n) { return {name: n, n: compCount[n]}; })
      .sort(function(a, b) { return b.n - a.n; }).slice(0, 3),
    topDomains: d.topSourceDomains
  };
}
function renderMeta(d) {
  var bn = d.brand || "";
  document.title = bn ? t("doc_title") + " · " + bn + " — CitMark" : t("doc_title") + " — CitMark";
  document.getElementById("reportTitle").textContent = bn ? bn + " · " + t("report_h1_sub") : t("report_h1_sub");
  document.getElementById("reportMeta").innerHTML =
    (d.category ? "<span>" + t("meta_category") + " <b>" + esc(d.category) + "</b></span>" : "") +
    "<span>" + t("meta_sample") + " <b>" + t("sample_text", shape(d)) + "</b></span>" +
    (d.recordedScore ? "<span>" + esc(t("recorded_score", {
      score: d.recordedScore.score, hits: d.recordedScore.hits, valid: d.recordedScore.n_valid
    })) + "</span>" : "") +
    (d.date ? "<span>" + t("meta_date") + " <b>" + esc(d.date) + "</b></span>" : "");
}

function renderConclusion(d, st) {
  var bn = bnFor(d);
  document.getElementById("conclusionStats").innerHTML =
    '<div class="kpi-item">' +
      '<div class="kpi-num alert">' + st.absent + '<span class="denom">/' + d.questions.length + '</span></div>' +
      '<div class="kpi-label">' + t("kpi_absent") + '</div>' +
    '</div>' +
    '<div class="kpi-item">' +
      '<div class="kpi-num">' + st.topStable + '<span class="denom">/' + d.questions.length + '</span></div>' +
      '<div class="kpi-label">' + t("kpi_top", { comp: esc(d.competitor || t("unavailable_comp")) }) + '</div>' +
    '</div>' +
    '<div class="kpi-item">' +
      '<div class="kpi-num">' + st.links + '</div>' +
      '<div class="kpi-label">' + t("kpi_links") + '</div>' +
    '</div>';

  document.getElementById("conclusionBody").innerHTML =
    '<li><span class="tk-key">' + t("tk_gap_key") + '</span><span class="tk-val">' + t("tk_gap_body", { brand: esc(bn), n: st.absent, misses: st.misses, answers: shape(d).answers }) + '</span></li>' +
    '<li><span class="tk-key">' + t("tk_comp_key") + '</span><span class="tk-val">' + (d.competitor ? t("tk_comp_body", { comp: esc(d.competitor), n: st.topStable }) : esc(t("empty_share"))) + '</span></li>' +
    '<li><span class="tk-key">' + t("tk_action_key") + '</span><span class="tk-val">' + (d.fixes.length ? esc(LANG === "en" ? d.fixes[0].titleEn : d.fixes[0].title) : esc(t("empty_fixes"))) + '</span></li>';
}

function initVoice(d) {
  var audio = document.getElementById("voicePlayer");
  var playBtn = document.getElementById("playBtn");
  var playIcon = document.getElementById("playIcon");
  var timeEl = document.getElementById("audioTime");
  var fillEl = document.getElementById("progressFill");
  var rail = document.getElementById("progressRail");
  var speedBtn = document.getElementById("speedBtn");
  var statusEl = document.getElementById("audioStatus");
  var _vt = voiceTrack(d, LANG);
  var hasAudio = !!_vt.url;

  timeEl.textContent = "00:00 / " + _vt.dur;

  if (hasAudio) {
    audio.src = _vt.url;
  }

  function setPlayState(playing) {
    playIcon.innerHTML = playing
      ? '<rect x="3" y="2" width="3.5" height="12"></rect><rect x="9.5" y="2" width="3.5" height="12"></rect>'
      : '<polygon points="4,2 14,8 4,14"></polygon>';
  }

  playBtn.addEventListener("click", function() {
    var vt = voiceTrack(d, LANG);
    if (!vt.url) {
      statusEl.textContent = t("voice_not_ready");
      return;
    }
    if (audio.getAttribute("src") !== vt.url) { audio.src = vt.url; }
    if (audio.paused) { audio.play().then(function() { setPlayState(!audio.paused); }, function() { statusEl.textContent = t("voice_not_ready"); }); }
    else { audio.pause(); setPlayState(false); }
  });

  audio.addEventListener("loadedmetadata", function() {
    timeEl.textContent = fmtTime(audio.currentTime) + " / " + fmtTime(audio.duration);
  });
  audio.addEventListener("timeupdate", function() {
    var dur = audio.duration || 1;
    fillEl.style.width = ((audio.currentTime / dur) * 100).toFixed(2) + "%";
    timeEl.textContent = fmtTime(audio.currentTime) + " / " + fmtTime(audio.duration);
  });
  audio.addEventListener("ended", function() { setPlayState(false); });

  rail.addEventListener("click", function(e) {
    if (!voiceTrack(d, LANG).url || !audio.duration) return;
    var rect = rail.getBoundingClientRect();
    var pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = pct * audio.duration;
  });

  var speeds = [1, 1.25, 1.5];
  var sIdx = 0;
  speedBtn.addEventListener("click", function() {
    sIdx = (sIdx + 1) % speeds.length;
    audio.playbackRate = speeds[sIdx];
    speedBtn.textContent = speeds[sIdx].toFixed(speeds[sIdx] === 1 ? 1 : 2).replace(/0$/, "") + "x";
  });
}

function renderShare(d, st) {
  if (!st.topComps.length) { document.getElementById("shareBody").innerHTML = emptyNote("empty_share"); return; }
  var html = '<div class="bar-list">';
  st.topComps.forEach(function(c, i) {
    var pct = Math.round((c.n / d.questions.length) * 100);
    html += '<div class="bar-row">' +
      '<div class="bar-rank">0' + (i + 1) + '</div>' +
      '<div class="bar-name">' + esc(c.name) + '</div>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="bar-val">' + c.n + t("bar_unit", shape(d)) + '</div>' +
    '</div>';
  });
  html += '</div>';

  var rows = "";
  d.questions.forEach(function(q, qi) {
    if (!q.comp || q.comp.stable < 1) return;
    rows += '<tr>' +
      '<td style="font-family:var(--mono);font-weight:700;width:54px;">Q' + (qi < 9 ? "0" : "") + (qi + 1) + '</td>' +
      '<td><span class="cat-tag">' + catName(q.category) + '</span></td>' +
      '<td style="font-weight:700;">' + esc(q.comp.name) + '</td>' +
      '<td class="num">' + Number(q.comp.stable) + t("stable_unit") + '</td>' +
    '</tr>';
  });

  html += '<table class="ed-table"><thead><tr><th>' + t("th_q") + '</th><th>' + t("th_intent") + '</th><th>' + t("th_comp") + '</th><th class="num">' + t("th_stable") + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
  if (d.competitorPage) {
    var page = d.competitorPage;
    html += '<p>' + esc(t("competitor_page", {q:page.question})) + ' · ' +
      esc(page.title ? page.title + ' (' + page.domain + ')' : page.domain) + '</p>';
  }
  document.getElementById("shareBody").innerHTML = html;
}

function renderSources(d, st) {
  var srcHtml = "";
  st.topDomains.forEach(function(dom, i) {
    srcHtml += '<div class="source-row">' +
      '<div class="bar-rank">0' + (i + 1) + '</div>' +
      '<div>' +
        '<div class="source-domain">' + esc(dom.domain) + '</div>' +
        '<div class="source-sub">' + t("src_sub") + '</div>' +
      '</div>' +
      '<div class="source-cnt">' + Number(dom.count) + t("src_citations") + '</div>' +
    '</div>';
  });
  document.getElementById("sourceTop3").innerHTML = srcHtml || emptyNote("empty_sources");

  document.getElementById("actionCards").innerHTML = d.actionCards.map(function(c) {
    var ac = c;
    return '<div class="action-cell">' +
      '<h3>' + esc(LANG === "en" ? ac.channelEn : ac.channel) + '</h3>' +
      '<p>' + esc(LANG === "en" ? ac.actionEn : ac.action) + '</p>' +
      '<div class="src-ref">' + t("src_ref") + esc(ac.source) + '</div>' +
    '</div>';
  }).join("");
}

function renderFixes(d) {
  if (!d.fixes.length) {
    document.getElementById("fixList").innerHTML = '<li>' + emptyNote("empty_fixes") + '</li>';
    return;
  }
  document.getElementById("fixList").innerHTML = d.fixes.map(function(f, i) {
    var fe = LANG === "en" ? {title:f.titleEn, body:f.bodyEn} : f;
    return '<li class="fix-item">' +
      '<div class="fix-idx">0' + (i + 1) + '</div>' +
      '<div><h3 class="fix-title">' + esc(fe.title) + '</h3><p class="fix-desc">' + esc(fe.body) + '</p></div>' +
    '</li>';
  }).join("");
}

function renderMatrix(d, filter) {
  var headHtml = '<div>' + t("matrix_head") + '</div>';
  d.engineShort.forEach(function(es, index) {
    var noAnswer = d.answerCounts[d.engines[index]] === 0;
    headHtml += '<div class="eng-col">' + esc(es) +
      (noAnswer ? '<br><small>' + esc(t("no_answer")) + '</small>' : '') + '</div>';
  });
  document.getElementById("matrixHead").innerHTML = headHtml;

  var html = "";
  d.questions.forEach(function(q, qi) {
    var absent = isAbsent(q);
    var catIdx = q.category;
    if (filter === "absent" && !absent) return;
    if (filter !== "all" && filter !== "absent" && String(catIdx) !== filter) return;

    var m = questionsHits(q, d.engines.length);
    var tot = m.hits.reduce(function(a, b) { return a + b; }, 0);
    var count = m.known.reduce(function(a, b) { return a + b; }, 0);
    var qNum = esc(q.label);
    var dotCols = "";
    for (var ei = 0; ei < d.engines.length; ei++) {
      var dots = "";
      for (var r = 0; r < d.roundCount; r++) {
        var mark = q.rounds[r][ei];
        var on = mark === "1";
        var label = t(mark === "?" ? "no_answer" : (on ? "st_hit" : "st_miss"));
        var rt = LANG === "en" ? esc(d.engines[ei]) + " Round " + (r+1) + ": " + label : esc(d.engines[ei]) + " 第" + (r+1) + "轮：" + label;
        dots += '<i class="dot ' + (on ? "on" : (absent && mark !== "?" ? "miss" : "off")) + '" title="' + rt + '"></i>';
      }
      dotCols += '<div class="eng-dots"><span class="eng-tag">' + esc(d.engineShort[ei]) + '</span>' + dots + '</div>';
    }

    dotCols = '<div class="eng-dots-wrap">' + dotCols + '</div>';
    var detailRows = "";
    q.rounds.forEach(function(rStr, ri) {
      d.engines.forEach(function(eng, ei) {
        var mark = rStr[ei], hit = mark === "1";
        var label = t(mark === "?" ? "no_answer" : (hit ? "st_hit" : "st_miss"));
        var stab = m.known[ei] ? t("stability_short", {hits:m.hits[ei], known:m.known[ei]}) : "—";
        var cell = q.cells?.[ri]?.[ei];
        detailRows += '<tr' + (cell?.answerId ? ' data-answer-id="' + esc(cell.answerId) + '"' : '') + '>' +
          '<td style="font-family:var(--mono);">R' + (ri + 1) + '</td>' +
          '<td>' + esc(eng) + '</td>' +
          '<td class="' + (hit ? "st-hit" : (mark === "0" ? "st-miss" : "")) + '">' + esc(label) + '</td>' +
          '<td style="font-family:var(--mono);">' + esc(stab) + '</td>' +
          '<td style="font-family:var(--mono);color:var(--muted);">' +
          (cell?.domains?.length ? esc(cell.domains.join(", ")) : "—") + '</td></tr>';
      });
    });

    html += '<details class="q-row' + (absent ? ' pain' : '') + '">' +
      '<summary>' +
        '<div class="q-main">' +
          '<div class="q-line1"><span class="q-id">' + qNum + '</span>' + esc(q.text) + '</div>' +
          '<div class="q-line2">' + catName(catIdx) + ' · ' + t("q_mentioned", { n: tot, answered: count }) + (absent ? ' · <span class="q-absent-flag">' + t("q_absent") + '</span>' : '') + '</div>' +
        '</div>' +
        dotCols +
      '</summary>' +
      '<div class="q-detail"><div class="q-detail-inner">' +
        '<table class="rec-table"><thead><tr><th>' + t("rec_th_round") + '</th><th>' + t("rec_th_engine") + '</th><th>' + t("rec_th_status") + '</th><th>' + t("rec_th_stability") + '</th><th>' + t("rec_th_domain") + '</th></tr></thead><tbody>' + detailRows + '</tbody></table>' +
      '</div></div>' +
    '</details>';
  });

  document.getElementById("questionList").innerHTML = html || '<p style="color:var(--muted);padding:16px 0;">' + t("empty_filter") + '</p>';
}

export function mountReport(d, onLanguage) {
  REPORT_DATA = d;
  onLanguageChange = onLanguage;
  LANG = detectLang();
  initVoice(d);
  applyLanguage();

  /* Filter tabs */
  var tabs = document.querySelectorAll("#filterTabs .ftab");
  Array.prototype.forEach.call(tabs, function(t) {
    t.addEventListener("click", function() {
      Array.prototype.forEach.call(tabs, function(x) { x.classList.remove("active"); });
      t.classList.add("active");
      currentFilter = t.getAttribute("data-filter");
      renderMatrix(d, currentFilter);
    });
  });

  /* 语言切换：masthead 右侧 中文 / EN */
  Array.prototype.forEach.call(document.querySelectorAll("#langSwitch [data-lang]"), function(b) {
    b.addEventListener("click", function() { setLang(b.getAttribute("data-lang")); });
  });
}
