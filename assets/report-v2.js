/* CitMark $29 deep diagnosis report. Shared by /report/, /r/<token>, and /sample-report/. */
(function () {
  "use strict";

  var SHORT = {
    "ChatGPT": "ChatGPT",
    "Gemini": "Gemini",
    "Google AIO / AI Mode": "Google",
    "Perplexity": "Perplexity",
    "DeepSeek": "DeepSeek"
  };
  var STAGE_ORDER = ["Best-of", "Comparison", "Price", "Problem-solving"];
  var FIXTURE_TOKEN = "k7Qm2xV9aDp4tLw8Bn3e";
  var FIXTURE_NEXT = "m4Rt8cY2eHs6uKp1Wq9z";
  /* Public sample CTAs. ZH keeps this path until a /zh/diagnosis/ page exists. */
  var DIAGNOSIS_HREF = "/diagnosis/";
  var EMAIL_TEST_HREF = "/free-email-test/";

  var ICON_PLAY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  var ICON_PAUSE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.2v14H7zM13.8 5H17v14h-3.2z"/></svg>';
  var ICON_BACK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var ICON_CHEV = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var ICON_COPY = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
  var ICON_LINK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/></svg>';
  var ICON_INFO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>';
  var ICON_LOCK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var ICON_EYE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var ICON_ARROW = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var ICON_RAW = '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  var page = {
    mode: "buyer",
    view: "buyer",
    report: null,
    voucher: null,
    share: { status: "none" },
    email: "",
    fixture: false,
    confirm: false,
    rawFilter: "all",
    rawShown: 5,
    openAnswers: {},
    playing: false,
    speed: 1,
    sec: 0,
    audioBroken: false,
    busy: false
  };
  var tracked = {};
  var audio = null;

  function fixture() {
    return window.CITMARK_REPORT_FIXTURE;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    if (!m) return "";
    if (isZh() && window.CITMARK_REPORT_ZH && typeof window.CITMARK_REPORT_ZH.formatDate === "function") {
      return window.CITMARK_REPORT_ZH.formatDate(m[1], Number(m[2]), Number(m[3]));
    }
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months[Number(m[2]) - 1] + " " + Number(m[3]) + ", " + m[1];
  }

  function pct(named, valid) {
    if (!valid) return "0%";
    return Math.round((Number(named) / Number(valid)) * 100) + "%";
  }

  function clock(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function money(n) {
    return "$" + Number(n);
  }

  function qNum(id) {
    var m = String(id || "").match(/(\d+)/);
    return m ? String(Number(m[1])) : "";
  }

  function qPad(id) {
    var n = qNum(id);
    return n.length === 1 ? "0" + n : n;
  }

  function shortName(engine) {
    return SHORT[engine] || engine;
  }

  function enginesOf(report) {
    return (report && report.engines && report.engines.length) ? report.engines : fixture().engines.slice();
  }

  function seatOf(q, engine, index) {
    var seats = (q && (q.seats || q.engines)) || {};
    if (Array.isArray(seats)) {
      var found = null;
      seats.forEach(function (seat) {
        if (seat && (seat.engine === engine || seat.name === engine || seat.id === engine)) found = seat;
      });
      return found || seats[index] || { named: 0, valid: 0, gap: 0 };
    }
    return seats[engine] || { named: 0, valid: 0, gap: 0 };
  }

  function namedTotal(q, report) {
    return enginesOf(report).reduce(function (sum, engine, i) {
      return sum + Number(seatOf(q, engine, i).named || 0);
    }, 0);
  }

  function roundsOf(seat) {
    if (seat && Array.isArray(seat.rounds) && seat.rounds.length) return seat.rounds.slice(0, 3);
    var named = Number(seat && seat.named || 0);
    var gap = Number(seat && seat.gap || 0);
    var valid = seat && seat.valid != null ? Number(seat.valid) : Math.max(0, 3 - gap);
    var out = [];
    var left = named;
    var i;
    for (i = 0; i < valid; i += 1) {
      if (left > 0) { out.push("on"); left -= 1; }
      else out.push("off");
    }
    for (i = 0; i < gap; i += 1) out.push("gap");
    while (out.length < 3) out.push("off");
    return out.slice(0, 3);
  }

  function dotClass(flag) {
    if (flag === "on") return "rd on";
    if (flag === "gap") return "rd gap";
    return "rd";
  }

  function nnClass(seat) {
    var named = Number(seat.named || 0);
    var valid = Number(seat.valid || 0);
    var gap = Number(seat.gap || 0);
    if (named === 0) return "z";
    if (named === 3 && valid === 3 && gap === 0) return "s";
    if (named === 1) return "o";
    return "";
  }

  function initials(email, brand) {
    var parts = String(brand || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    var local = String(email || "").split("@")[0].replace(/[^a-zA-Z0-9]/g, "");
    return (local.slice(0, 2) || "CM").toUpperCase();
  }

  function durationSeconds() {
    return audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
  }

  function trackUrl() {
    var tracks = page.report && page.report.voice && page.report.voice.tracks;
    var track = tracks && (isZh() ? (tracks.zh || tracks.en) : tracks.en);
    return track && track.url ? track.url : "";
  }

  function answers() {
    return (page.report && page.report.answers) || [];
  }

  function filteredAnswers() {
    var all = answers();
    if (page.rawFilter === "all") return all;
    return all.filter(function (row) { return row.engine === page.rawFilter; });
  }

  var ONCE = { report_viewed: 1, report_voice_played: 1, report_raw_opened: 1, report_sample_viewed: 1 };

  function prepareReport(report) {
    if (!report || report._prepared) return report;
    var quote = report.heroQuote || {};
    var texts = {};
    (report.questions || []).forEach(function (q) { texts[q.id] = q.text; });
    (report.answers || []).forEach(function (row) {
      if (!row.questionText && texts[row.questionId]) row.questionText = texts[row.questionId];
      if (row.questionId === quote.questionId && row.engine === quote.engine && Number(row.round) === Number(quote.round)) {
        row.hero = true;
        if (!row.text && quote.text) row.text = quote.text;
      }
    });
    report._prepared = true;
    return report;
  }

  function postEvent(name, meta) {
    if (ONCE[name]) {
      if (tracked[name]) return;
      tracked[name] = true;
    }
    var body = { event_type: name };
    var domain = page.report && page.report.domain;
    if (domain && !(meta && meta.omitDomain)) body.brand_domain = String(domain).slice(0, 120);
    if (meta) {
      ["lang", "device", "ref", "pct", "slot", "target", "valid", "src", "prefilled", "to"].forEach(function (key) {
        if (meta[key] != null) body[key] = meta[key];
      });
    }
    try {
      fetch("/public/funnel-events", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify(body)
      }).catch(function () {});
    } catch (err) {}
  }

  function isZh() {
    var root = document.getElementById("report-root");
    if (root && root.getAttribute("data-locale") === "zh") return true;
    var lang = (document.documentElement.getAttribute("lang") || "").toLowerCase();
    if (lang.indexOf("zh") === 0) return true;
    var path = "";
    try { path = location.pathname || ""; } catch (err) { path = ""; }
    return path.indexOf("/zh/") === 0;
  }

  function tr(en) {
    if (!isZh()) return en;
    var pack = window.CITMARK_REPORT_ZH;
    var ui = pack && pack.ui;
    if (ui && Object.prototype.hasOwnProperty.call(ui, en)) return ui[en];
    return en;
  }

  function zhLine(name, vars, fallback) {
    var pack = window.CITMARK_REPORT_ZH;
    if (isZh() && pack && pack.lines && typeof pack.lines[name] === "function") return pack.lines[name](vars || {});
    return fallback;
  }

  function pageLang() {
    return isZh() ? "zh" : "en";
  }

  function deviceKind() {
    return window.matchMedia && window.matchMedia("(max-width: 720px)").matches ? "mobile" : "desktop";
  }

  function campaignRef() {
    var v = "";
    try { v = new URLSearchParams(location.search).get("ref") || ""; } catch (err) { v = ""; }
    return /^[A-Za-z0-9]{1,24}$/.test(v) ? v : "";
  }

  function referrerBucket() {
    var ref = "";
    try { ref = document.referrer || ""; } catch (err) { ref = ""; }
    if (!ref) return "none";
    var url;
    try { url = new URL(ref); } catch (err2) { return "other"; }
    var host = url.hostname.replace(/^www\./, "");
    var here = "";
    try { here = location.hostname.replace(/^www\./, ""); } catch (err3) { here = ""; }
    if (host !== "citmark.com" && host !== here) return "other";
    var path = url.pathname || "/";
    if (path.indexOf("/diagnosis") === 0) return "diagnosis";
    if (path.indexOf("/pricing") === 0) return "pricing";
    if (path === "/" || path === "/index.html") return "home";
    if (path.indexOf("/guides/") === 0) return "guide";
    return "other";
  }

  function sampleSrc() {
    return isZh() ? "sample-report-zh" : "sample-report";
  }

  function withCampaign(params) {
    var ref = campaignRef();
    if (ref) params.set("ref", ref);
    return params;
  }

  function diagHref(slot) {
    var params = withCampaign(new URLSearchParams());
    params.set("src", sampleSrc());
    params.set("slot", slot);
    return DIAGNOSIS_HREF + "?" + params.toString();
  }

  function emailHref(slot) {
    var params = withCampaign(new URLSearchParams());
    params.set("src", sampleSrc());
    params.set("slot", slot);
    return EMAIL_TEST_HREF + "?" + params.toString();
  }

  function samplePageHref(locale) {
    var path = locale === "zh" ? "/zh/sample-report/" : "/sample-report/";
    var params = new URLSearchParams();
    var ref = campaignRef();
    if (ref) params.set("ref", ref);
    var q = params.toString();
    var hash = "";
    try { hash = location.hash || ""; } catch (err) { hash = ""; }
    return path + (q ? "?" + q : "") + hash;
  }

  function ordersPaused() {
    var q;
    try { q = new URLSearchParams(location.search); } catch (err) { q = new URLSearchParams(); }
    if (q.has("paused")) return true;
    var meta = document.querySelector('meta[name="citmark-orders"]');
    if (meta && /paused|full|sold.?out/i.test(meta.getAttribute("content") || "")) return true;
    if (document.documentElement.getAttribute("data-orders") === "paused") return true;
    if (window.__citmarkOrdersPaused === true) return true;
    return false;
  }

  function cleanDomain(raw) {
    var d = String(raw || "").trim().toLowerCase();
    d = d.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
    d = d.split("/")[0].split("?")[0].split("#")[0];
    d = d.replace(/:\d+$/, "");
    if (d.indexOf("www.") === 0) d = d.slice(4);
    return d;
  }

  function validDomain(d) {
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(d);
  }

  function lowestEngine(report) {
    var best = null;
    enginesOf(report).forEach(function (engine, i) {
      var named = 0;
      var valid = 0;
      (report.questions || []).forEach(function (q) {
        var seat = seatOf(q, engine, i);
        named += Number(seat.named || 0);
        valid += Number(seat.valid || 0);
      });
      if (!best || named < best.named || (named === best.named && valid < best.valid)) {
        best = { engine: engine, named: named, valid: valid };
      }
    });
    return best || { engine: "", named: 0, valid: 0 };
  }

  function langSwitch() {
    var label = tr("Report language");
    if (page.view === "sample") {
      var zhOn = isZh();
      return '<div class="lang" role="group" aria-label="' + esc(label) + '">' +
        '<a href="' + esc(samplePageHref("en")) + '" data-lang="en" hreflang="en" aria-pressed="' + (zhOn ? "false" : "true") + '"' + (zhOn ? "" : ' class="on" aria-current="page"') + '>' + esc(tr("English")) + '</a>' +
        '<a href="' + esc(samplePageHref("zh")) + '" data-lang="zh" hreflang="zh-CN" aria-pressed="' + (zhOn ? "true" : "false") + '"' + (zhOn ? ' class="on" aria-current="page"' : "") + '>' + esc(tr("Chinese")) + '</a></div>';
    }
    return '<div class="lang" role="group" aria-label="Report language"><button type="button" class="on" data-lang="en" aria-pressed="true">English</button><button type="button" data-lang="zh" aria-pressed="false">Chinese</button></div>' +
      '<p class="lang-note" id="lang-note" hidden>Chinese is available on the public sample report. <a href="/zh/sample-report/">Open the sample</a></p>';
  }

  function headerBuyer() {
    var brand = page.report && page.report.brand;
    var avatar = "";
    if (!page.fixture && brand) {
      var logo = "";
      try {
        var order = new URLSearchParams(location.search).get("order_id");
        var id = page.brandId || (order && localStorage.getItem("citmark:report-brand:" + order));
        if (id) logo = localStorage.getItem("citmark:logo:" + id) || "";
      } catch (_) {}
      avatar = /^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(logo)
        ? '<img width="28" height="28" alt="" src="' + logo + '">'
        : '<span class="av">' + esc(brand.slice(0,1)) + '</span>';
    }
    var email = page.email || "";
    return '<header class="top"><div class="top-in"><a class="logo" href="/" aria-label="CitMark"><img src="/assets/brand/logotype.svg?v=0a1c609322" alt="CitMark" width="111" height="20" style="display:block;height:20px;width:auto"></a><div class="top-r">' +
      avatar + langSwitch() +
      '<a class="back" href="/dashboard/" aria-label="Back to dashboard">' + ICON_BACK + '<span class="bt">Dashboard</span></a>' +
      '<div class="acct"><button class="avatar" id="acct-btn" type="button" aria-label="Account menu" aria-expanded="false" aria-haspopup="true"><span class="av">' + esc(initials(email, brand)) + '</span><span class="em">' + esc(email) + '</span>' + ICON_CHEV + '</button>' +
      '<div class="acct-pop" id="acct-pop" hidden><p class="acct-em">' + esc(email) + '</p><a href="/dashboard/">Dashboard</a></div></div>' +
      '</div></div></header>';
  }

  function headerReader(label) {
    return '<header class="top"><div class="top-in"><a class="logo" href="/" aria-label="CitMark"><img src="/assets/brand/logotype.svg?v=0a1c609322" alt="CitMark" width="111" height="20" style="display:block;height:20px;width:auto"></a><div class="top-r gentle"><span class="chip line hdr-ro">' + ICON_EYE + ' ' + esc(label) + '</span>' + langSwitch() + '</div></div></header>';
  }

  function headerSample() {
    return '<header class="top" data-conv="header"><div class="top-in"><a class="logo" href="/" aria-label="CitMark"><img src="/assets/brand/logotype.svg?v=0a1c609322" alt="CitMark" width="111" height="20" style="display:block;height:20px;width:auto"></a><div class="top-r gentle">' +
      '<a class="hdr-link" href="/pricing/" data-slot="header" data-target="pricing">' + esc(tr("Pricing")) + '</a>' +
      '<a class="btn ghost sm hdr-run" href="' + esc(diagHref("header")) + '" data-slot="header" data-target="diagnosis">' + esc(tr("Run on your brand")) + '</a>' +
      '<span class="chip line hdr-ro">' + ICON_EYE + ' ' + esc(tr("Sample data")) + '</span>' +
      langSwitch() + '</div></div></header>';
  }

  function headerPlain() {
    return '<header class="top"><div class="top-in"><a class="logo" href="/" aria-label="CitMark"><img src="/assets/brand/logotype.svg?v=0a1c609322" alt="CitMark" width="111" height="20" style="display:block;height:20px;width:auto"></a><div class="top-r gentle">' + langSwitch() + '</div></div></header>';
  }

  function footer(opts) {
    var left = '<div class="l"><span>' + esc(tr("Questions about this report?")) + '</span><a href="mailto:support@citmark.com">support@citmark.com</a>';
    if (opts.wechat) left += ' <a href="mailto:support@citmark.com">WeChat support</a>';
    left += '</div>';
    var legal = '<div class="l"><a href="/terms/">' + esc(tr("Terms")) + '</a><a href="/privacy/">' + esc(tr("Privacy")) + '</a></div>';
    var ownHref = opts.sample ? diagHref("footer") : "/diagnosis/";
    var ownAttrs = opts.sample ? ' data-slot="footer" data-target="diagnosis"' : ' data-cta="diagnosis"';
    var own = opts.own ? '<div class="foot-opt">' + esc(tr("Get a diagnosis for your own brand:")) + ' <a href="' + esc(ownHref) + '"' + ownAttrs + '>citmark.com/diagnosis</a>' +
      (opts.sample && isZh() ? '<span class="foot-en">' + esc(tr("The order page is in English. Alipay is accepted.")) + '</span>' : '') + '</div>' : '';
    return '<footer class="foot">' + left + legal + own + '</footer>';
  }

  function stat(label, num, small, text) {
    return '<div class="card stat"><span class="eyebrow">' + esc(label) + '</span><div class="n">' + esc(num) + (small ? '<small> / ' + esc(small) + '</small>' : '') + '</div><p>' + esc(text) + '</p></div>';
  }

  function evidenceQuote(report) {
    var quote = report.heroQuote || {};
    if (!quote.text) return '';
    var tail = quote.brandMentioned ? '' : esc(report.brand) + ' ' + esc(tr("is not mentioned.")) + ' ';
    return '<figure class="quote"><div class="qh"><span class="chip warn">' + esc(tr("Example answer")) + '</span><span class="mono">' +
      esc(quote.engine) + ' \u00b7 ' + esc(tr("Question")) + ' ' + esc(qNum(quote.questionId)) + ' \u00b7 ' + esc(zhLine("round", { n: quote.round }, "Round " + quote.round)) +
      '</span></div><blockquote>\u201c' + esc(quote.text) + '\u201d</blockquote><p class="qf">' + tail +
      '<a href="#raw-answer" data-open-raw>' + esc(tr("View this exact answer in the raw log")) + ' ' + ICON_ARROW + '</a></p></figure>';
  }

  function hero(report, kind) {
    var named = report.namedCount;
    var valid = report.validCount;
    var rate = pct(named, valid);
    var chips = '<div class="row1"><span class="eyebrow">' + esc(tr("Deep diagnosis report")) + '</span><span class="chip good"><span class="dot"></span>' + esc(tr("Delivered")) + '</span>';
    if (kind === "buyer" && report.orderLabel) chips += '<span class="chip line">Order ' + esc(report.orderLabel) + '</span>';
    if (kind === "visitor") chips += '<span class="chip line hero-ro">Shared report \u00b7 Read-only</span>';
    if (kind === "sample") chips += '<span class="chip line hero-ro">' + esc(tr("Sample data")) + '</span>';
    chips += '</div>';
    var engineChips = enginesOf(report).map(function (name) {
      return '<span class="chip line">' + esc(name) + '</span>';
    }).join('');
    var meta = [
      [tr("Brand"), report.brand],
      [tr("Domain"), report.domain],
      [tr("Category"), report.category],
      [tr("Top rival"), report.rival],
      [tr("Delivered"), formatDate(report.deliveredOn)]
    ].map(function (pair) {
      return '<div><dt>' + esc(pair[0]) + '</dt><dd>' + esc(pair[1]) + '</dd></div>';
    }).join('');
    var verdict = esc(zhLine("verdict", {
      rival: report.rival,
      brand: report.brand,
      named: named,
      valid: valid,
      rate: rate,
      absent: report.absentCount
    }, report.rival + " is recommended ahead of " + report.brand + ". You were named in " +
      named + " of " + valid + " valid answers (" + rate + ") and never named on " +
      report.absentCount + " of your 15 buyer questions."));
    var title = esc(zhLine("h1", { brand: report.brand }, "How AI answers see " + report.brand));
    var sub = esc(zhLine("subline", {}, "15 buyer questions \u00d7 5 engines \u00d7 3 rounds = 225 measured runs, scored from the answers themselves."));
    return '<section class="card hero">' + chips + '<h1>' + title + '</h1><p class="verdict">' +
      verdict + '</p>' + evidenceQuote(report) +
      '<p class="sub">' + sub + '</p>' +
      '<div class="engines">' + engineChips + '</div><dl class="meta">' + meta + '</dl></section>';
  }


  /* G7: CI formatting only - values arrive as spec section-4 fields
     (report.ci), the page never computes an interval. n=0 shows an em dash;
     a true zero (k=0, n>0) shows its numbers. */
  function fmtCI(f) {
    if (!f || !f.n || f.rate === null || f.rate === undefined) return "\\u2014";
    return (f.rate * 100).toFixed(1) + "% [" + (f.ci_low * 100).toFixed(1) + ", " + (f.ci_high * 100).toFixed(1) + "]";
  }

  function ciTotal(report) { return report.ci && report.ci.total; }
  function ciEngine(report, engine) { return report.ci && report.ci.byEngine && report.ci.byEngine[engine]; }
  function ciQuestion(report, qid) { return report.ci && report.ci.byQuestion && report.ci.byQuestion[qid]; }

  function stats(report, kind) {
    var rate = pct(report.namedCount, report.validCount);
    var absent = kind === "buyer"
      ? 'questions where ' + report.brand + ' was never named, in any engine or round.'
      : zhLine("statAbsent", { brand: report.brand }, "buyer questions where " + report.brand + " was never named.");
    var ciT = ciTotal(report);
    var namedRate = ciT ? fmtCI(ciT) : rate;
    var namedText = zhLine("statNamed", { brand: report.brand, rate: namedRate }, "valid runs where " + report.brand + " was named (" + namedRate + ").");
    var rivalText = zhLine("statRival", { rival: report.rival }, "questions where " + report.rival + " was named more often than you.");
    var html = '<div class="stats' + (kind === "buyer" ? '' : ' three') + '">';
    if (kind !== "buyer") html += '<div class="sum-label eyebrow">' + esc(tr("Summary for decision makers")) + '</div>';
    html += stat(tr("Named"), report.namedCount, report.validCount, namedText);
    html += stat(tr("Absent"), report.absentCount, 15, absent);
    html += stat(tr("Rival leads"), report.rivalLeadCount, 15, rivalText);
    if (kind === "buyer") html += stat("Sources", report.sourceLinkCount, null, 'external links the engines drew on when they answered.');
    return html + '</div>';
  }

  /* Recommendation split block (freeze c87c8ae2 + supplement 4f6cd1f8,
     sentences f3087f98): same block, same form as the dashboard report
     face. Consumes report.recommendation (PR-C #355: counts + returned,
     key-for-key the dashboard builder shape). Renders only when at
     least one answer is classified; a zero block (upstream verdicts
     not fed yet) stays off the page rather than showing hollow rows.
     Pinned English lines render as written in every locale. */
  function recSplitBlock(report) {
    var rec = report && report.recommendation;
    if (!rec || !rec.counts || !rec.returned) return '';
    var C = rec.counts, RT = rec.returned;
    var rc = C.recommended || 0, mo = C.mentioned_only || 0, nm = C.not_mentioned || 0;
    var k = C.unclassified_k || 0, n = RT.n || C.answers_total || 0;
    if (!(rc + mo + nm > 0) || !n) return '';
    var pct = function (v, x) { return v !== null && v !== undefined ? (v * 100).toFixed(1) + '%' : (100 * x / n).toFixed(1) + '%'; };
    var line = function (label, x, v) { return '<p class="rec-line">' + label + ' \u2014 ' + x + ' answers (' + pct(v, x) + ')</p>'; };
    var rate = function (name, v, x, denom) { return '<div class="rec-rate"><span>' + name + '</span><b>' + pct(v, x) + '</b><span class="rec-denom">' + denom + '</span></div>'; };
    return '<section class="card recsplit"><div class="sec-head"><span class="eyebrow">' + esc(tr("Answer breakdown")) + '</span></div>' +
      line('Recommended', rc, RT.recommended_rate) +
      line('Mentioned only', mo, RT.mentioned_only_rate) +
      line('Not mentioned', nm, RT.not_mentioned_rate) +
      (k > 0 ? line('Returned, not yet read', k, n ? k / n : null) : '') +
      '<p class="note">"Mentioned only" means an answer named your brand but did not recommend it \u2014 a mention can be neutral, or negative.</p>' +
      rate('Recommendation rate', RT.recommended_rate, rc, rc + ' of ' + n + ' returned') +
      '<p class="note">The recommendation rate counts only answers that actively recommend your brand \u2014 a higher bar than being mentioned \u2014 so it normally runs far below the mention rate.</p>' +
      rate('Mention rate', RT.mention_rate, rc + mo, (rc + mo) + ' of ' + n + ' returned') +
      rate('Recommended when mentioned', RT.recommended_when_mentioned, rc, rc + ' of ' + (rc + mo) + ' mentions') +
      '</section>';
  }

  function voiceUnavailable() {
    return '<section class="card voice is-unavailable" aria-label="' + esc(tr("Voice briefing")) + '">' +
      '<div class="t"><span class="eyebrow">' + esc(tr("Voice briefing")) + '</span><h2>' + esc(tr("Voice briefing unavailable")) + '</h2></div>' +
      '<p class="note">' + esc(tr("This report has no audio briefing. The written findings below are the full record.")) + '</p>' +
      '</section>';
  }

  function voicePlayer(report) {
    var caption = (report.voice && report.voice.caption) || 'Bilingual voice briefing \u00b7 3\u20135 min \u00b7 plays in the page language';
    return '<section class="card voice" aria-label="' + esc(tr("Voice briefing")) + '"><button class="play" id="play-btn" type="button" aria-label="' + esc(tr("Play voice briefing")) + '" aria-pressed="false">' + ICON_PLAY + '</button>' +
      '<div class="t"><span class="eyebrow">' + esc(tr("Voice briefing")) + '</span><h2>' + esc(tr("Hear your briefing")) + '</h2></div>' +
      '<div class="bar"><span data-time-now>00:00</span><div class="track" id="voice-track" role="progressbar" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"><i style="width:0"></i></div><span data-time-end>--:--</span><button class="speed" id="speed-btn" type="button" aria-label="' + esc(tr("Playback speed")) + '">1\u00d7</button></div>' +
      '<p class="note cap">' + esc(caption) + '</p>' +
      '<p class="note">' + zhLine("voiceNote", { rival: report.rival }, 'It covers your biggest gap, how ' + esc(report.rival) + ' takes the lead, and the first thing to change this week.') + '</p>' +
      '<audio id="voice-audio" controls preload="auto" src="' + esc(trackUrl()) + '" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;border:0"></audio></section>';
  }

  function voice(report) {
    if (!trackUrl()) return voiceUnavailable();
    return voicePlayer(report);
  }

  function voucherCard(voucher, report) {
    if (!voucher || voucher.status !== "active") return '';
    var rows = (voucher.eligible || []).map(function (row) {
      return '<div><dt>' + esc(row.name) + '</dt><dd>' + esc(money(row.list)) + ' \u2192 ' + esc(money(row.net)) + '</dd></div>';
    }).join('');
    rows += '<div><dt>Use</dt><dd>One use, ' + esc(money(voucher.amountOff)) + ' off</dd></div>';
    rows += '<div><dt>Valid until</dt><dd>' + esc(formatDate(voucher.expiresOn)) + '</dd></div>';
    if (voucher.notValidOn) {
      rows += '<div><dt>Not valid on</dt><dd>' + esc(voucher.notValidOn.name) + ' (' + esc(money(voucher.notValidOn.list)) + ')</dd></div>';
    }
    return '<section class="card vc"><div class="card-h"><span class="eyebrow">Your $29 voucher</span><span class="chip warn">' + esc(voucher.daysLeft) + ' days left</span></div>' +
      '<div class="code"><code>' + esc(voucher.code) + '</code><button class="btn ghost sm" type="button" data-copy="' + esc(voucher.code) + '" data-copy-kind="voucher" data-label-rest="Copy">' + ICON_COPY + '<span data-label>Copy</span></button></div>' +
      '<dl class="kv">' + rows + '</dl>' +
      '<p class="fine">Valid for 30 days from delivery (' + esc(formatDate(report.deliveredOn)) + '), ' + esc(voucher.daysLeft) + ' days left. Applied at checkout when you choose Growth, <a href="#upgrade">just below the fix list</a>.</p></section>';
  }

  function sharePanel() {
    var share = page.share || { status: "none" };
    var ui = page.confirm ? "confirm" : (share.status || "none");
    var url = share.url || (share.token ? 'https://citmark.com/r/' + share.token : '');
    var html = '<section class="card" id="share-panel">';
    if (ui === "none") {
      html += '<div class="card-h"><span class="eyebrow">Share this report</span><span class="chip"><span class="dot"></span>No link yet</span></div>' +
        '<p class="share-lead">Create a private link so a teammate, agency or investor can read this report without an account.</p>' +
        '<div class="acts"><button class="btn" type="button" data-act="generate">' + ICON_LINK + ' Generate share link</button></div>' +
        '<div class="share-note">' + ICON_INFO + '<span>The link is read-only. It never shows your voucher or account details, and you can revoke it any time.</span></div>';
    } else if (ui === "active" || ui === "confirm") {
      html += '<div class="card-h"><span class="eyebrow">Share this report</span><span class="chip good"><span class="dot"></span>Link active</span></div>' +
        '<div class="field"><input readonly value="' + esc(url) + '" aria-label="Share link"></div>';
      if (ui === "confirm") {
        html += '<div class="confirm" role="alertdialog" aria-label="Confirm revoke"><b>Revoke this link?</b><p>Anyone who has it loses access right away. You can generate a new link later, but the old one will not come back.</p>' +
          '<div class="acts"><button class="btn ghost" type="button" data-act="cancel">Keep link</button><button class="btn" type="button" data-act="revoke">Yes, revoke link</button></div></div>';
      } else {
        html += '<div class="acts"><button class="btn" type="button" data-copy="' + esc(url) + '" data-copy-kind="share" data-label-rest="Copy link">' + ICON_COPY + '<span data-label>Copy link</span></button><button class="btn ghost" type="button" data-act="ask">Revoke link</button></div>' +
          '<dl class="kv"><div><dt>Created</dt><dd>' + esc(formatDate(share.createdAt)) + '</dd></div><div><dt>Access</dt><dd>Anyone with the link, read-only</dd></div></dl>' +
          '<div class="share-note">' + ICON_INFO + '<span>This link never shows your voucher code, account details or sharing controls.</span></div>';
      }
    } else {
      html += '<div class="card-h"><span class="eyebrow">Share this report</span><span class="chip bad"><span class="dot"></span>Revoked</span></div>' +
        '<div class="field"><input class="is-revoked" readonly disabled value="' + esc(url) + '" aria-label="Revoked share link"></div>' +
        '<p class="share-lead">Revoked on ' + esc(formatDate(share.revokedAt)) + '. This link no longer opens the report.</p>' +
        '<div class="acts"><button class="btn" type="button" data-act="generate">' + ICON_LINK + ' Generate new link</button></div>';
    }
    return html + '</section>';
  }


  function s06Head(idx, name, actions) {
    return '<div class="s06-head"><span class="s06-idx mono">' + idx + '</span><h3>' + esc(tr(name)) + '</h3><div class="s06-acts">' + (actions || '') + '</div></div>';
  }

  function s06Piece1(p1, report, owner) {
    var acts = owner
      ? '<button class="btn sm" type="button" data-s06-copy="p1">' + esc(tr("Copy full text")) + '</button>' +
        '<button class="btn ghost sm" type="button" data-s06-dl="1">' + esc(tr("Download .md")) + '</button>'
      : '';
    return '<div class="s06-piece">' + s06Head("01", "Comparison page draft", acts) + s06Paper(p1, report, owner, false) + '</div>';
  }

  function s06Piece2(items, owner) {
    var acts = owner ? '<button class="btn ghost sm" type="button" data-s06-copy="p2all">' + esc(tr("Copy all paragraphs")) + '</button>' : '';
    var cards = items.map(function (it) {
      var copy = owner ? '<button class="btn ghost sm" type="button" data-s06-copy="p2" data-qid="' + esc(it.qid) + '">' + esc(tr("Copy paragraph")) + '</button>' : '';
      return '<div class="s06-q"><div class="s06-q-head"><h4>' + esc(it.question) + '</h4>' + copy + '</div>' +
        '<p class="s06-meta mono">' + esc(tr("Publish on:")) + ' ' + esc(it.target) + ' · ' + esc(tr("Cited at the time:")) + ' ' + esc(it.cited) + '</p>' +
        '<p class="s06-para">' + esc(it.paragraph) + '</p></div>';
    }).join('');
    var n = items.length;
    var count = esc(tr("Absent on every run of")) + ' ' + n + ' ' + esc(n === 1 ? tr("question") : tr("questions")) + esc(tr(" — a finished paragraph for each."));
    return '<div class="s06-piece">' + s06Head("02", "Answers for the questions you missed", acts) +
      '<p class="s06-count">' + count + '</p>' + cards + '</div>';
  }

  function s06Piece3(p3) {
    var badge = '<span class="s06-badge mono">' + esc(tr("Only visible when signed in")) + '</span>';
    var head = '<div class="s06-head"><span class="s06-idx mono">03</span><h3>' + esc(tr("Correction notes")) + '</h3>' + badge + '</div>';
    if (!p3 || p3.status === "empty" || !(p3.entries || []).length) {
      return '<div class="s06-piece">' + head + '<p class="s06-empty">' + esc(tr("No factual errors were caught in this order's answers, so there are no correction notes.")) + '</p></div>';
    }
    var cards = p3.entries.map(function (e, i) {
      var open = i === 0;
      var body = '<div class="s06-e-body"' + (open ? '' : ' hidden') + '>' +
        '<p class="s06-lab mono">' + esc(tr("What was said")) + '</p><blockquote class="s06-quote">' + esc(e.wrongClaim) + '</blockquote>' +
        '<p class="s06-coords mono">' + esc(e.coords) + '</p>' +
        '<p class="s06-lab mono">' + esc(tr("The correct fact")) + '</p><p class="s06-fact">' + esc(e.correctValue) + '</p>' +
        '<p class="s06-src mono">' + esc(e.sourceLine) + '</p>' +
        '<p class="s06-lab mono">' + esc(tr("Where the error came from")) + '</p><p class="s06-chain">' + esc(e.sourceChain) + '</p>' +
        '<div class="s06-script"><div class="s06-script-head"><span>' + esc(tr("Script — email to the reviewer")) + '</span><button class="btn ghost sm" type="button" data-s06-copy="p3" data-entry="' + i + '" data-kind="email">' + esc(tr("Copy script")) + '</button></div><p>' + esc(e.scriptEmail) + '</p></div>' +
        '<div class="s06-script"><div class="s06-script-head"><span>' + esc(tr("Script — reply on Reddit")) + '</span><button class="btn ghost sm" type="button" data-s06-copy="p3" data-entry="' + i + '" data-kind="reddit">' + esc(tr("Copy script")) + '</button></div><p>' + esc(e.scriptReddit) + '</p></div>' +
        '</div>';
      var headRow = '<button class="s06-e-head" type="button" data-s06-toggle="entry" aria-expanded="' + (open ? "true" : "false") + '"><span class="mono">' + esc(e.id) + '</span><span class="s06-e-coords">' + esc(e.coords) + '</span><span class="s06-e-first">' + esc(e.wrongClaim) + '</span></button>';
      return '<div class="s06-entry">' + headRow + body + '</div>';
    }).join('');
    return '<div class="s06-piece">' + head + cards + '</div>';
  }


  /* ---- 06 supplement: plan view x on-demand generation (freeze 16a6e06c + contract d8fe4fa0;
         fixture shapes aligned to the BE1 data contract 96da32dd + signed alignment note 030a80ae) ---- */
  var S06P = {
    groups: [
      { group: "comparison", idx: "01", name: "Comparison page draft",
        explainer: { template_id: "explainer_comparison_v1", numbers: { affected: 9, total: 15 },
          en: { lead: "On 9 of your 15 buyer questions, a rival gets named ahead of you — and when a buyer asks which one to pick, your site has no page in the fight. This draft is that page: your facts and theirs side by side, taken from both official sites, ready to publish as your comparison page.",
                steps: ["Copy the full draft (or download the .md).", "Create a page on your site at the address suggested below.", "Paste it in, check the numbers are exactly as written, and publish.", "Link to it from your footer or a product page so engines can find it.", "Growth re-tests the head-to-head questions every week — the briefings show whether the answers start splitting your way."] },
          zh: { lead: "15 个买家问题里，有 9 个竞品排在你前面被点名；买家问『该选哪个』时，你这边没有一个页面能应战。这份草稿就是那个页面：你和对方的事实并排摆，全部出自双方官网，写好就能作为你的对比页发布。",
                steps: ["复制全文（或下载 .md）。", "在你网站上按下方的建议地址新建一页。", "贴入，确认数字与原文一字不差，发布。", "从页脚或产品页链过来，让引擎找得到。", "Growth 每周复测正面交锋的题——答案有没有开始向你这边分，看后续简报。"] } },
        usage: { publish_form: "standalone_page", url_shape: "/{brand}-vs-{rival}/", entry_points: ["footer", "product_compare", "report_fix_list"], crawl_note: "no_noindex" },
        units: [
          { unit_id: "c-title", type: "C", problem: { kind: "common", slot: "title" }, will_generate: "The draft's opening block", why: "It has to exist before anything below it can be quoted.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 },
          { unit_id: "c-spec", type: "C", problem: { kind: "common", slot: "spec_table" }, will_generate: "The 6-field spec table, side by side", why: "Every section below argues from this table — facts first, side by side.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 },
          { unit_id: "c-sec-0", type: "C", problem: { kind: "common", slot: "section", label: "For everyday use" }, will_generate: "One dimension section of the comparison page", why: "How the two kettles differ in daily use — facts only from the spec table.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 },
          { unit_id: "c-sec-1", type: "C", problem: { kind: "common", slot: "section", label: "Reliability and what owners report" }, will_generate: "One dimension section of the comparison page", why: "Warranty and maintenance facts, plus links to owner reviews published on the maker's own site.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 },
          { unit_id: "c-sec-2", type: "C", problem: { kind: "common", slot: "section", label: "Durability and maintenance" }, will_generate: "One dimension section of the comparison page", why: "Materials, replaceable parts and the warranty period.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 },
          { unit_id: "c-sec-3", type: "C", problem: { kind: "common", slot: "section", label: "Size and weight" }, will_generate: "One dimension section of the comparison page", why: "Capacity and weight, side by side.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 },
          { unit_id: "c-sec-4", type: "C", problem: { kind: "common", slot: "section", label: "Value" }, will_generate: "One dimension section of the comparison page", why: "Price plus warranty-period cost of ownership — no unsourced \u201cbest value\u201d claims.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 },
          { unit_id: "c-sec-5", type: "C", problem: { kind: "common", slot: "routing" }, will_generate: "One dimension section of the comparison page", why: "A routing conclusion from the five sections above; the rival's facts come only from the rival's own site.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 },
          { unit_id: "c-faq", type: "C", problem: { kind: "common", slot: "faq" }, will_generate: "The FAQ block (3 questions)", why: "Engines lift FAQ answers directly — this is where they find yours.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10 }
        ] },
      { group: "absent", idx: "02", name: "Answers for the questions you missed",
        explainer: { template_id: "explainer_absent_v1", numbers: { affected: 6, total: 15 },
          en: { lead: "AI never mentions you on 6 of your 15 buyer questions. It is not ignoring you — your site gives it nothing to quote for those questions, so it names your rivals instead. Each paragraph below answers one of those questions using facts from your own site, written ready to publish where AI looks.",
                steps: ["Copy a paragraph.", "Paste it where its placement note points.", "Publish.", "Growth re-tests these questions every week — the briefings show whether you start getting named."] },
          zh: { lead: "15 个买家问题里，有 6 个 AI 一次都没提到你。不是它不想提——你的网站上没有能引用的说法，它只能报竞品的名字。下面每段回答其中一道题，用的是你自己官网上的事实，写好就能发到 AI 会去看的页面上。",
                steps: ["复制一段。", "按落位说明贴到对应页面。", "发布。", "Growth 每周复测这些题——有没有开始被点名，看后续简报。"] } },
        units: [
          { unit_id: "Q1", type: "Q", problem: { kind: "absent_question", slot: "Q1", stage: "buying_guide", text: "Best pour-over kettle brands to consider right now and why", valid_runs: 15, rival_mentions: "15/15" }, will_generate: "A ready-to-publish answer paragraph", why: "AI never names you on this question — this gives it something of yours to quote.", state: "pending", versions: [], viewV: 0, regen_used: 0, regen_cap: 10,
            placement: { page_type: "buying_guide", specific_page: null, format: "paste_as_is", level: "type_only" } },
          { unit_id: "Q2", type: "Q", problem: { kind: "absent_question", slot: "Q2", stage: "product_faq", text: "Top pour-over kettle alternatives to Sample Rival for everyday use", valid_runs: 15, rival_mentions: null }, will_generate: "A ready-to-publish answer paragraph", why: "Your rival's FAQ is what engines quote here — this paragraph is your answer, on your own comparison page.", state: "regenerating", versions: [{ version: 1, origin: "initial", created_at: "Dec 9, 2026 · 09:41", feedback_reason: null, fragment: "For everyday brewing, Demo Brewgear is the alternative to look at if you brew daily and want precise temperature control in a compact kettle. It holds 0.9 litres, heats to 100 °C, and is priced at $79. Day to day, the differences that matter are pour control at low flow, heat-up time, and how much counter each kettle takes up — the full side-by-side with Sample Rival, spec for spec, is on our comparison page." }], viewV: 1, regen_used: 1, regen_cap: 10, pendingReason: "too_short",
            placement: { page_type: "product_faq", specific_page: null, format: "faq_pair", level: "type_only" } },
          { unit_id: "Q4", type: "Q", problem: { kind: "absent_question", slot: "Q4", stage: "help_center", text: "Most reliable pour-over kettle brands based on real user reviews", valid_runs: 15, rival_mentions: null }, will_generate: "A ready-to-publish answer paragraph", why: "AI never names you on this question — this gives it something of yours to quote.", state: "failed", versions: [], viewV: 0, regen_used: 0, regen_cap: 10,
            placement: { page_type: "help_center", specific_page: null, format: "paste_as_is", level: "type_only" } }
        ] },
      { group: "corrections", idx: "03", name: "Correction notes", explainer: null, units: [] }
    ],
    closing: { template_id: "closing_v1",
      en: "Once this is live, Growth re-tests these questions in the weekly watch — you'll see in the next briefings whether the answers moved.",
      zh: "发布后，Growth 会在每周监测里复测这些题——答案变没变，看后续简报。" }
  };
  var S06_REASONS = [["too_long", "Too long"], ["too_short", "Too short"], ["tone_off", "Wrong tone"], ["not_specific", "Not specific enough"], ["other", "Other"]];
  var S06_CAUTIONS = "Don't rewrite the fact sentences — numbers, specs and policies stay exactly as written. Keep the brand name as it is. And don't cut the paragraph's topic sentence when you edit around it.";
  var S06_PAGETYPE = { product_faq: "Product page FAQ section", help_center: "Help centre", buying_guide: "Buying-guide page", blog_qa: "Blog Q&A post" };
  var S06_STAGE = { buying_guide: "Buying guide", product_faq: "Product FAQ", help_center: "Help centre", blog_qa: "Blog Q&A" };
  var S06_SLOTS = { title: "Page title and verdict summary", spec_table: "Side-by-side spec table", routing: "Routing section: Who should pick which", faq: "FAQ block" };

  function s06Unit(id) {
    var hit = null;
    S06P.groups.forEach(function (g) { g.units.forEach(function (u) { if (u.unit_id === id) hit = u; }); });
    return hit;
  }
  function s06PassedCount(g) { return g.units.filter(function (u) { return u.versions.length > 0; }).length; }
  function s06Now() {
    var d = new Date(), mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
    function p2(n) { return (n < 10 ? "0" : "") + n; }
    return mon + " " + d.getDate() + ", " + d.getFullYear() + " · " + p2(d.getHours()) + ":" + p2(d.getMinutes());
  }
  function s06ReasonLabel(code) {
    var hit = S06_REASONS.filter(function (r) { return r[0] === code; })[0];
    return hit ? hit[1] : code;
  }
  function s06Problem(u) {
    var p = u.problem;
    if (p.kind === "absent_question") {
      var seg = [p.slot, tr(S06_STAGE[p.stage] || p.stage)];
      if (p.valid_runs != null) seg.push(tr("valid runs") + " " + p.valid_runs);
      if (p.rival_mentions != null) seg.push(tr("rival named") + " " + p.rival_mentions);
      return { main: p.text, coords: seg.join(" · ") };
    }
    if (p.kind === "common") {
      var label = p.slot === "section" ? (tr("Comparison page section") + ": " + p.label) : tr(S06_SLOTS[p.slot] || p.slot);
      return { main: label, coords: null };
    }
    return { main: "", coords: null };
  }
  function s06Fragment(u) {
    var ver = u.versions.filter(function (v) { return v.version === u.viewV; })[0] || u.versions[u.versions.length - 1];
    return ver ? (typeof ver.fragment === "string" ? ver.fragment : "") : "";
  }
  function s06ParaOf(u, report) {
    var f = s06Fragment(u);
    if (f) return f;
    var hit = (report.sec06.piece2 || []).filter(function (it) { return it.qid === u.unit_id; })[0];
    return hit ? hit.paragraph : "";
  }

  function s06Paper(p1, report, owner, withUsage) {
    var rows = p1.specFields.map(function (f) {
      return '<tr><th>' + esc(f) + '</th><td></td><td></td></tr>';
    }).join('');
    var secs = p1.sections.map(function (sec) {
      return '<h4>' + esc(sec.title) + '</h4><p>' + esc(sec.note) + '</p>';
    }).join('');
    var faqs = p1.faq.map(function (f) {
      return '<p class="s06-faq-q">' + esc(f.q) + '</p><p>' + esc(f.a) + '</p>';
    }).join('');
    var full = '<div class="s06-full" hidden>' +
      '<table class="s06-spec"><thead><tr><th></th><th>' + esc(report.brand) + '</th><th>' + esc(report.rival) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      secs + '<h4>FAQ</h4>' + faqs +
      (owner ? '<div class="s06-foot"><button class="btn sm" type="button" data-s06-copy="p1">' + esc(tr("Copy full text")) + '</button></div>' : '') +
      '</div>';
    var toggle = '<button class="s06-toggle" type="button" data-s06-toggle="p1" aria-expanded="false">' + esc(tr("Show the full draft")) + '</button>';
    return '<div class="s06-paper"><h4 class="s06-h1">' + esc(p1.h1) + '</h4><p>' + esc(p1.lede) + '</p>' + (withUsage ? s06Usage() : '') + toggle + full + '</div>';
  }
  function s06Usage() {
    var lines = [
      ["Format", "A standalone comparison page"],
      ["Address", "/demo-brewgear-vs-sample-rival/ — keep the shape: your brand and the rival, both in the path (the final slug is yours to change)"],
      ["Link it from", "Your footer, a product page's compare entry, and this report's fix-list page — at least one; all three if you can"],
      ["Crawling", "Leave the page indexable — no noindex. It is written for engines to read."]];
    return '<div class="s06-usage">' + lines.map(function (r) { return '<p><span class="s06-plc-k mono">' + esc(tr(r[0])) + '</span>' + esc(tr(r[1])) + '</p>'; }).join('') + '</div>';
  }
  function s06Explainer(g) {
    if (!g.explainer) return '';
    var ex = isZh() ? g.explainer.zh : g.explainer.en;
    var steps = ex.steps.map(function (s, i) { return '<p class="s06x-step"><span class="mono">' + (i + 1) + '.</span> ' + esc(s) + '</p>'; }).join('');
    return '<div class="s06x"><p class="s06x-lead">' + esc(ex.lead) + '</p><div class="s06x-steps">' + steps + '</div></div>';
  }
  function s06Closure(g) {
    if (!s06PassedCount(g)) return '';
    return '<p class="s06-closure">' + esc(isZh() ? S06P.closing.zh : S06P.closing.en) + '</p>';
  }
  function s06GroupHead(g) {
    var n = s06PassedCount(g), m = g.units.length;
    var prog = n ? '<span class="s06-prog mono">' + esc(tr("Generated")) + ' ' + n + '/' + m + '</span>' : '';
    var all = g.units.some(function (u) { return u.state === "pending"; })
      ? '<button class="btn ghost sm" type="button" data-s06-genall="' + g.group + '">' + esc(tr("Generate all in this piece")) + '</button>' : '';
    return '<div class="s06-head"><span class="s06-idx mono">' + g.idx + '</span><h3>' + esc(tr(g.name)) + '</h3>' + prog + '<div class="s06-acts">' + all + '</div></div>';
  }
  function s06Placement(u) {
    var p = u.placement; if (!p) return '';
    var label = tr(S06_PAGETYPE[p.page_type] || p.page_type);
    var where = p.specific_page ? (label + ": " + p.specific_page) : (label + " " + tr("(no page like this confirmed on your site yet — you can create one)"));
    var form = p.format === "faq_pair" ? tr("Rework it into a FAQ question-and-answer pair (the question is the buyer's own wording)")
      : p.format === "body_split" ? tr("Split it into the body text (first sentence leads the section; keep the fact sentences together)")
      : tr("Paste it as-is, as its own block");
    return '<div class="s06-plc"><p><span class="s06-plc-k mono">' + esc(tr("Placement")) + '</span>' + esc(where) + '</p>' +
      '<p><span class="s06-plc-k mono">' + esc(tr("Form")) + '</span>' + esc(form) + '</p>' +
      '<p><span class="s06-plc-k mono">' + esc(tr("Note")) + '</span>' + esc(tr(S06_CAUTIONS)) + '</p>' +
      '<div class="s06-plc-foot"><button class="btn ghost sm" type="button" data-s06-copyplc="' + u.unit_id + '">' + esc(tr("Copy placement note")) + '</button></div></div>';
  }
  function s06FbBoard(u) {
    if (!u.fbOpen) return '';
    var radios = S06_REASONS.map(function (r) {
      return '<label class="s06-fb-r"><input type="radio" name="s06fb-' + u.unit_id + '" value="' + r[0] + '"> ' + esc(tr(r[1])) + '</label>';
    }).join('');
    return '<div class="s06-fb"><p class="s06-fb-q">' + esc(tr("What isn't right?")) + '</p>' + radios +
      '<input class="s06-fb-text" type="text" data-s06-fbtext="' + u.unit_id + '" placeholder="' + esc(tr("One line, if you picked Other")) + '" hidden>' +
      '<div class="s06-fb-acts"><button class="btn sm" type="button" data-s06-fbsub="' + u.unit_id + '">' + esc(tr("Regenerate with this feedback")) + '</button>' +
      '<button class="s06-linkbtn" type="button" data-s06-fbcancel="' + u.unit_id + '">' + esc(tr("Cancel")) + '</button></div></div>';
  }
  function s06VerList(u) {
    if (!u.verOpen) return '';
    var rows = u.versions.slice().reverse().map(function (ver) {
      var why = ver.feedback_reason ? esc(tr("from feedback:")) + ' ' + esc(tr(s06ReasonLabel(ver.feedback_reason))) : esc(tr("first passed version"));
      var cur = ver.version === u.viewV ? ' <span class="s06-ver-cur mono">' + esc(tr("viewing")) + '</span>' : '';
      return '<button class="s06-ver-row" type="button" data-s06-verpick="' + u.unit_id + ':' + ver.version + '"><span class="mono">v' + ver.version + '</span><span>' + esc(ver.created_at) + '</span><span class="s06-ver-why">' + why + '</span>' + cur + '</button>';
    }).join('');
    return '<div class="s06-ver-list">' + rows + '</div>';
  }
  function s06BlockFoot(u) {
    var left, right = '';
    if (u.regen_used >= u.regen_cap) left = '<span class="s06-cap">' + esc(tr("This item's adjustment limit is used up — contact support if you need more.")) + '</span>';
    else if (u.state === "passed") left = '<button class="s06-linkbtn" type="button" data-s06-fb="' + u.unit_id + '">' + esc(tr("Not quite right?")) + '</button>';
    else left = '<span></span>';
    if (u.versions.length > 1) right = '<button class="s06-linkbtn" type="button" data-s06-ver="' + u.unit_id + '">' + esc(tr("Version")) + ' v' + u.viewV + ' ▾</button>';
    else if (u.versions.length === 1) right = '<span class="s06-ver-one mono">v' + u.viewV + '</span>';
    var oldNote = '';
    var latest = u.versions.length ? u.versions[u.versions.length - 1].version : 0;
    if (u.viewV && latest && u.viewV < latest) oldNote = '<p class="s06-oldnote">' + esc(tr("You're viewing an older version")) + ' v' + u.viewV + ' · <button class="s06-linkbtn" type="button" data-s06-verlatest="' + u.unit_id + '">' + esc(tr("Back to the latest")) + '</button></p>';
    return oldNote + '<div class="s06-bfoot">' + left + right + '</div>' + s06VerList(u) + s06FbBoard(u);
  }
  function s06PassedBlock(u, report) {
    var band = u.state === "regenerating" ? '<p class="s06-band">' + esc(tr("Regenerating with your feedback…")) + '</p>' : '';
    var copy = '<button class="btn ghost sm" type="button" data-s06-copy="p2" data-qid="' + esc(u.unit_id) + '">' + esc(tr("Copy this passage")) + '</button>';
    return '<div class="s06-q s06-passed">' + band +
      '<div class="s06-q-head"><h4>' + esc(s06Problem(u).main) + '</h4>' + copy + '</div>' +
      '<p class="s06-meta mono">' + esc(tr("For all five engines")) + '</p>' +
      '<p class="s06-para">' + esc(s06ParaOf(u, report)) + '</p>' +
      s06Placement(u) + s06BlockFoot(u) + '</div>';
  }
  function s06UnitRow(u, report) {
    var prob = s06Problem(u);
    if (u.state === "failed") {
      return '<div class="s06-row s06-failed"><p class="s06-failed-p"><b>' + esc(prob.main) + '</b></p><p class="s06-failed-line">' + esc(tr("This one didn't clear the bar for now — it's logged, and we'll handle it.")) + '</p></div>';
    }
    if (u.versions.length) {
      if (u.type === "Q") return s06PassedBlock(u, report);
      return '<div class="s06-row s06-done"><span class="s06-done-label">' + esc(prob.main) + '</span><span class="s06-badge mono">' + esc(tr("Passed")) + '</span></div>';
    }
    var action = u.state === "generating"
      ? '<button class="btn sm s06-hold" type="button" disabled>' + esc(tr("Generating…")) + '</button>'
      : '<button class="btn sm" type="button" data-s06-gen="' + u.unit_id + '">' + esc(tr("Generate")) + '</button>';
    return '<div class="s06-row"><div class="s06-row-main"><p class="s06-prob">' + esc(prob.main) + '</p>' +
      (prob.coords ? '<p class="s06-coords mono">' + esc(prob.coords) + '</p>' : '') +
      '<p class="s06-label">' + esc(tr(u.will_generate)) + '</p><p class="s06-reason">' + esc(tr(u.why)) + '</p></div><div class="s06-row-act">' + action + '</div></div>';
  }
  function s06CompareMerged(g, report) {
    var acts = '<div class="s06-acts s06-merged-acts"><button class="btn sm" type="button" data-s06-copy="p1">' + esc(tr("Copy full text")) + '</button>' +
      '<button class="btn ghost sm" type="button" data-s06-dl="1">' + esc(tr("Download .md")) + '</button></div>';
    var summary = '<p class="s06-summary">' + esc(tr("Comparison draft generated")) + ' · ' + esc(tr("all")) + ' ' + g.units.length + ' ' + esc(tr("sections passed")) + '</p>';
    return summary + acts + s06Paper(report.sec06.piece1, report, true, true);
  }
  function s06Group(g, report) {
    if (!g.units.length) return '';
    var html = '<div class="s06-piece">' + s06Explainer(g) + s06GroupHead(g);
    if (g.group === "comparison" && g.units.every(function (u) { return u.versions.length > 0; })) {
      html += s06CompareMerged(g, report);
    } else {
      html += g.units.map(function (u) { return s06UnitRow(u, report); }).join('');
    }
    return html + s06Closure(g) + '</div>';
  }
  function s06PlanInner(report) {
    var intro = tr("Below is the fix plan drawn up for this order's findings — generate each item on demand; a draft appears only after it passes the acceptance gate.");
    return '<div class="sec-head"><span class="eyebrow">' + esc(tr("Do this week")) + '</span><h2>' + esc(tr("Your 3-step fix list")) + '</h2><p>' + esc(intro) + '</p></div>' +
      S06P.groups.map(function (g) { return s06Group(g, report); }).join('');
  }
  function s06ShareInner(report) {
    var parts = [];
    var g1 = S06P.groups[0];
    if (g1.units.length && g1.units.every(function (u) { return u.versions.length > 0; })) parts.push(s06Piece1(report.sec06.piece1, report, false));
    var passedQ = S06P.groups[1].units.filter(function (u) { return u.versions.length > 0; });
    if (passedQ.length) {
      var cards = passedQ.map(function (u) {
        return '<div class="s06-q"><div class="s06-q-head"><h4>' + esc(s06Problem(u).main) + '</h4></div><p class="s06-para">' + esc(s06ParaOf(u, report)) + '</p></div>';
      }).join('');
      parts.push('<div class="s06-piece">' + s06Head("02", "Answers for the questions you missed", '') + cards + '</div>');
    }
    var intro = tr("The finished drafts from this report's fix list that are ready to publish.");
    return '<div class="sec-head"><span class="eyebrow">' + esc(tr("Do this week")) + '</span><h2>' + esc(tr("Your 3-step fix list")) + '</h2><p>' + esc(intro) + '</p></div>' + parts.join('');
  }
  function s06Rerender() {
    var sec = document.getElementById("sec06");
    if (sec && page.report) sec.innerHTML = s06PlanInner(page.report);
  }
  function s06Complete(u) {
    var nv = u.versions.length ? u.versions[u.versions.length - 1].version + 1 : 1;
    var frag = u.type === "Q" ? s06ParaOf(u, page.report) : "";
    u.versions.push({ version: nv, origin: u.pendingReason ? "feedback" : "initial", created_at: s06Now(), feedback_reason: u.pendingReason || null, fragment: frag });
    if (u.pendingReason) u.regen_used += 1;
    u.viewV = nv; u.pendingReason = null; u.state = "passed"; u.fbOpen = false; u.verOpen = false;
    s06Rerender();
  }
  function s06Start(u) {
    if (u._timer) return;
    if (!u.versions.length) { u.state = "generating"; s06Rerender(); }
    else if (u.state !== "regenerating") { u.state = "regenerating"; s06Rerender(); }
    u._timer = setTimeout(function () { u._timer = null; s06Complete(u); }, 1500);
  }
  function s06KickRegenerating() {
    S06P.groups.forEach(function (g) { g.units.forEach(function (u) { if (u.state === "regenerating") s06Start(u); }); });
  }

  function sec06Section(report, mode) {
    var owner = mode !== "share";
    if (owner) { setTimeout(s06KickRegenerating, 60); return '<section class="card s06" id="sec06">' + s06PlanInner(report) + '</section>'; }
    return '<section class="card s06" id="sec06">' + s06ShareInner(report) + '</section>';
  }

  function fixesOrSec06(report, mode) {
    return report.sec06 ? sec06Section(report, mode) : fixes(report);
  }

  function s06Payload(kind, el) {
    var s06 = page.report && page.report.sec06;
    if (!s06) return "";
    if (kind === "p1") return s06.piece1.payload || "";
    if (kind === "p2all") return (s06.piece2 || []).map(function (it) { return it.question + "\n\n" + it.paragraph; }).join("\n\n");
    if (kind === "p2") {
      var qid = el.getAttribute("data-qid");
      var unit = (typeof S06P !== "undefined") ? s06Unit(qid) : null;
      if (unit) return s06Fragment(unit);
      var hit = (s06.piece2 || []).filter(function (it) { return it.qid === qid; })[0];
      return hit ? hit.paragraph : "";
    }
    if (kind === "p3") {
      var e = (s06.piece3.entries || [])[Number(el.getAttribute("data-entry"))];
      if (!e) return "";
      return el.getAttribute("data-kind") === "email" ? e.scriptEmail : e.scriptReddit;
    }
    return "";
  }

  function s06Download() {
    var s06 = page.report && page.report.sec06;
    if (!s06) return;
    var name = (page.report.brand + "-vs-" + page.report.rival + "-comparison.md").replace(/\s+/g, "-");
    var blob = new Blob([s06.piece1.payload || ""], { type: "text/markdown" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  function fixes(report) {
    var steps = (report.fixes || []).map(function (step, i) {
      var tags = (step.engines || []).map(function (name) {
        return '<span class="chip line">' + esc(name) + '</span>';
      }).join('');
      return '<div class="step"><div class="no">' + (i + 1) + '</div><div><h3>' + esc(step.title) + '</h3><p>' + esc(step.body) + '</p>' +
        '<div class="tgl"><span class="eyebrow">' + esc(tr("Targets")) + '</span><span class="tq">' + esc(step.targets) + '</span></div>' +
        '<div class="tags">' + tags + '</div></div></div>';
    }).join('');
    return '<section class="card"><div class="sec-head"><span class="eyebrow">' + esc(tr("Do this week")) + '</span><h2>' + esc(tr("Your 3-step fix list")) + '</h2><p>' + esc(tr("Aimed at the engines that pick up new pages fastest. Each step is written so it can go straight into an English rewrite.")) + '</p></div><div class="steps">' + steps + '</div></section>';
  }

  function upgrade(report) {
    var showVoucherNote = page.voucher && page.voucher.status === "active";
    var rows = [
      ["Measured runs", "225, one time", "18,000 a month"],
      ["Source URLs", "Top 3 source domains", "Full original source URLs (Growth and Team)"],
      ["English rewrite drafts", "Fix list only", "2\u20133 drafts a month"],
      ["Voice briefing", "Once, with this report", "Every month"],
      ["After you rewrite", "Not included", "Targeted re-test of your questions, on demand"]
    ].map(function (row) {
      return '<div class="r"><b>' + row[0] + '</b><span class="no">' + row[1] + '</span><span>' + row[2] + '</span></div>';
    }).join('');
    var note = showVoucherNote ? '<p class="fine">Your $29 voucher is applied at checkout. See the voucher card for what it takes off.</p>' : '';
    return '<section class="card" id="upgrade"><div class="sec-head"><span class="eyebrow">Next step</span><h2>Fix these 3, then re-test the same questions</h2>' +
      '<p>In this 15 \u00d7 5 \u00d7 3 test (225 runs), ' + esc(report.brand) + ' was absent on ' + esc(report.absentCount) + ' questions, ' + esc(report.rival) + ' led on ' + esc(report.rivalLeadCount) + ', and we found ' + esc(report.sourceLinkCount) + ' external source links that shape what the engines recommend.</p>' +
      '<p>Growth re-tests your questions after you rewrite, so you can see what moved.</p></div>' +
      '<div class="cmp"><div class="r"><span>What you get</span><span>This diagnosis</span><span>Growth</span></div>' + rows + '</div>' +
      '<div class="plans"><div class="plan best"><div class="ph"><b>Growth Quarterly ($249 / 90 days)</b><span class="chip good">Save $48</span></div><div class="pay">$249<small> / 90 days</small></div><p>One 90-day term. Three months at $99 would cost $297.</p><button class="btn primary multi" type="button" data-upgrade="growth-90">Choose Growth Quarterly</button><p class="fine">Card, Alipay, or Apple/Google Pay.</p></div>' +
      '<div class="plan"><div class="ph"><b>Growth, monthly</b></div><div class="pay">$99<small> / month</small></div><p>Billed monthly.</p><button class="btn ghost multi" type="button" data-upgrade="growth">Choose Growth monthly</button><p class="fine">Card or Apple/Google Pay.</p></div></div>' +
      note + '<p class="checkout-msg" id="checkout-msg" hidden></p></section>';
  }

  function stageBlocks(report) {
    var buckets = {};
    (report.questions || []).forEach(function (q) {
      if (!buckets[q.stage]) buckets[q.stage] = { questions: 0, named: 0, valid: 0, rival: 0 };
      var bucket = buckets[q.stage];
      bucket.questions += 1;
      enginesOf(report).forEach(function (engine, i) {
        var seat = seatOf(q, engine, i);
        bucket.named += Number(seat.named || 0);
        bucket.valid += Number(seat.valid || 0);
      });
      bucket.rival += Number(q.rivalNamed || 0);
    });
    var order = STAGE_ORDER.filter(function (stage) { return buckets[stage]; });
    Object.keys(buckets).forEach(function (stage) {
      if (order.indexOf(stage) === -1) order.push(stage);
    });
    return order.map(function (stage) {
      var bucket = buckets[stage];
      var brandWidth = bucket.valid ? Math.round((bucket.named / bucket.valid) * 100) : 0;
      var rivalWidth = bucket.valid ? Math.round((bucket.rival / bucket.valid) * 100) : 0;
      var qLabel = bucket.questions === 1 ? tr("question") : tr("questions");
      return '<div class="brow"><div class="h"><b>' + esc(tr(stage)) + '</b><span>' + bucket.questions + ' ' + esc(qLabel) + '</span></div>' +
        '<div class="pair"><span class="nm">' + esc(report.brand) + '</span><div class="track thick"><i style="width:' + brandWidth + '%"></i></div><span class="v">' + bucket.named + ' / ' + bucket.valid + ' ' + esc(tr("runs")) + '</span></div>' +
        '<div class="pair"><span class="nm">' + esc(report.rival) + '</span><div class="track thick rival"><i style="width:' + rivalWidth + '%"></i></div><span class="v">' + bucket.rival + ' / ' + bucket.valid + ' ' + esc(tr("runs")) + '</span></div></div>';
    }).join('');
  }

  function engineBars(report) {
    var totals = {};
    enginesOf(report).forEach(function (engine) { totals[engine] = { named: 0, valid: 0 }; });
    (report.questions || []).forEach(function (q) {
      enginesOf(report).forEach(function (engine, i) {
        var seat = seatOf(q, engine, i);
        totals[engine].named += Number(seat.named || 0);
        totals[engine].valid += Number(seat.valid || 0);
      });
    });
    return enginesOf(report).map(function (engine) {
      var row = totals[engine];
      var width = row.valid ? Math.round((row.named / row.valid) * 100) : 0;
      var cif = ciEngine(report, engine);
      var ciHtml = cif ? '<span class="ci">' + esc(fmtCI(cif)) + '</span>' : '';
      return '<div class="eng"><span class="nm">' + esc(engine) + '</span><div class="track thick"><i style="width:' + width + '%"></i></div><span class="v">' + row.named + ' / ' + row.valid + ciHtml + '</span></div>';
    }).join('');
  }

  function intent(report) {
    var byEngine = esc(zhLine("byEngine", { brand: report.brand }, report.brand + " by engine"));
    return '<section class="card"><div class="sec-head"><span class="eyebrow">' + esc(tr("Intent share")) + '</span><h2>' + esc(tr("Who gets named when buyers ask")) + '</h2><p>' + esc(tr("Share of valid runs in which each brand was named, split by buyer stage.")) + '</p></div><div class="bars">' +
      stageBlocks(report) + '</div><div class="sub-h">' + byEngine + '</div><div class="eng-list">' + engineBars(report) + '</div></section>';
  }

  function interception(report) {
    var rows = (report.questions || []).filter(function (q) {
      return enginesOf(report).every(function (engine, i) { return Number(seatOf(q, engine, i).named || 0) === 0; });
    });
    var n = rows.length;
    var word = n === 1 ? "question" : "questions";
    var list = rows.map(function (q) {
      var cited = (typeof q.cited === "string" && q.cited) ? '<span class="ic">' + esc(tr("Cited:")) + ' ' + esc(q.cited) + '</span>' : '';
      return '<div class="ir"><div class="iq"><span class="stg">' + esc(tr(q.stage)) + '</span><b>' + esc(q.id) + '</b> ' + esc(q.text) + '</div><div class="im"><span class="ic">' +
        esc(report.rival) + ': ' + esc(q.rivalNamed) + ' / ' + esc(q.rivalValid) + ' ' + esc(tr("runs")) + '</span>' + cited + '</div></div>';
    }).join('');
    var title = esc(zhLine("interceptH2", { rival: report.rival }, "Where " + report.rival + " took your buyers"));
    var intro = esc(zhLine("interceptP", { n: n, brand: report.brand, word: word }, "The " + n + " " + word + " where " + report.brand + " was never named, who was named instead, and the content the engines pointed to."));
    return '<section class="card"><div class="sec-head"><span class="eyebrow">' + esc(tr("Interception list")) + '</span><h2>' + title + '</h2><p>' + intro + '</p></div><div class="irs">' + list + '</div></section>';
  }

  function sources(report, kind) {
    var data = report.sources || { topDomains: [], groups: [] };
    var domains = (data.topDomains || []).map(function (row, i) {
      return '<div class="dom"><span class="rk">' + (i + 1) + '</span><div><div class="d">' + esc(row.domain) + '</div><div class="k">' + esc(row.kind) + '</div></div><span class="c">' + esc(row.count) + ' ' + esc(tr("links")) + '</span></div>';
    }).join('');
    var cards = (data.groups || []).map(function (row) {
      return '<div class="ac"><div class="n">' + esc(row.count) + '</div><h3>' + esc(row.title) + '</h3><p>' + esc(row.blurb) + '</p></div>';
    }).join('');
    var lock = kind === "buyer" ? '<div class="lock">' + ICON_LOCK + '<span>Deep Diagnosis shows the Top 3 source domains. Full source URLs are included in Growth and Team.</span></div>' : '';
    var intro = esc(zhLine("sourcesIntro", { n: report.sourceLinkCount }, "Links as returned with the answers. The four groups below add up to all " + report.sourceLinkCount + " links found."));
    return '<section class="card"><div class="sec-head"><span class="eyebrow">' + esc(tr("Sources")) + '</span><h2>' + esc(tr("What the engines read before they answer")) + '</h2><p>' + intro + '</p></div>' +
      '<h3 class="sub-h" style="margin-top:0;padding-top:0;border-top:0">' + esc(tr("Top 3 source domains")) + '</h3><div class="doms">' + domains + '</div>' + lock + '<div class="cards4">' + cards + '</div></section>';
  }

  function questions(report) {
    var engines = enginesOf(report);
    var head = '<div class="qhead"><span>' + esc(tr("Question")) + '</span>' + engines.map(function (engine) {
      return '<span>' + esc(shortName(engine)) + '</span>';
    }).join('') + '<span>' + esc(report.rival) + '</span></div>';
    var rows = (report.questions || []).map(function (q) {
      var cells = engines.map(function (engine, i) {
        var seat = seatOf(q, engine, i);
        var dots = roundsOf(seat).map(function (flag) { return '<span class="' + dotClass(flag) + '"></span>'; }).join('');
        var cls = nnClass(seat);
        var aria = zhLine("roundsNamed", { named: seat.named, valid: seat.valid }, seat.named + " of " + seat.valid + " valid rounds named");
        return '<div class="cell"><span class="eg">' + esc(shortName(engine)) + '</span><span class="dots" role="img" aria-label="' + esc(aria) + '">' + dots + '</span><span class="nn ' + cls + '">' + esc(seat.named) + '/' + esc(seat.valid) + '</span></div>';
      }).join('');
      var lead = Number(q.rivalNamed || 0) > namedTotal(q, report);
      var qf = ciQuestion(report, q.id);
      var qci = qf ? '<span class="qci">' + esc(tr("Named")) + ' ' + esc(qf.k) + '/' + esc(qf.n) + ' \u00b7 ' + esc(fmtCI(qf)) + '</span>' : '';
      return '<div class="qrow"><div class="q"><i>' + esc(qPad(q.id)) + '</i><span>' + esc(q.text) + '<em class="stg">' + esc(tr(q.stage)) + '</em>' + qci + '</span></div>' + cells +
        '<div class="riv' + (lead ? ' lead' : '') + '"><span class="eg">' + esc(report.rival) + '</span>' + esc(q.rivalNamed) + '/' + esc(q.rivalValid) + '</div></div>';
    }).join('');
    var legendTail = esc(zhLine("legendRival", { rival: report.rival }, "Rival figure: runs where " + report.rival + " was named."));
    return '<section class="card qcard"><div class="sec-head"><span class="eyebrow">' + esc(tr("Question by question")) + '</span><h2>' + esc(tr("How steadily you were named")) + '</h2><p>' + esc(tr("All 15 are buying questions, tagged by buyer stage. Each dot is one round: a question is steady only when you were named in all three.")) + '</p><p class="qnote">' + esc(tr("Each question is asked 15 times, so a single question's interval is wide \u2014 that's normal. Read any gap smaller than the interval's width as a tie.")) + '</p></div>' +
      '<div class="legend"><span><i class="rd on"></i>' + esc(tr("Named")) + '</span><span><i class="rd"></i>' + esc(tr("Not named")) + '</span><span><i class="rd gap"></i>' + esc(tr("Gap: engine failed, not filled")) + '</span><span class="chip good">' + esc(tr("3/3 steady")) + '</span><span class="chip">' + esc(tr("2/3")) + '</span><span class="chip warn">' + esc(tr("1/3 occasional")) + '</span><span class="chip line">' + esc(tr("0/3 absent")) + '</span><span>' + legendTail + ' <b style="color:var(--bad)">' + esc(tr("Red")) + '</b> ' + esc(tr("= it beat you.")) + '</span></div>' +
      '<div class="qt">' + head + rows + '</div></section>';
  }

  function answerMeta(row) {
    var head = zhLine("round", { n: row.round }, "Round " + row.round) + " \u00b7 " + row.engine;
    if (row.gap) return head + " \u00b7 " + (row.gapText || tr("Gap: the engine timed out. Not filled."));
    var VERDICTS = { recommended: "Recommended", mentioned_only: "Mentioned only", not_mentioned: "Not mentioned" };
    var tail = row.verdict && VERDICTS[row.verdict] ? " \u00b7 " + VERDICTS[row.verdict] : "";
    if (row.detail) return head + " \u00b7 " + row.detail + tail;
    var bits = [row.named ? tr("Named") : tr("Not named")];
    if (row.rivalNamed && page.report) bits.push(zhLine("rivalNamed", { rival: page.report.rival }, page.report.rival + " named"));
    if (row.sourceCount) bits.push(zhLine("sourceCount", { n: row.sourceCount }, row.sourceCount + (Number(row.sourceCount) === 1 ? " source" : " sources")));
    return head + " \u00b7 " + bits.join(" \u00b7 ") + tail;
  }

  function answerKey(row) {
    return String(row.questionId || "") + "|" + String(row.engine || "") + "|" + String(row.round || "");
  }

  function answerRow(row) {
    var chip = row.gap ? '<span class="chip warn">' + esc(tr("Gap")) + '</span>' : '<span class="chip">' + esc(tr("Valid")) + '</span>';
    var quote = '';
    var view = '';
    var opened = row.hero || page.openAnswers[answerKey(row)];
    if (!row.gap && row.text) {
      if (opened) quote = '<blockquote class="ans">\u201c' + esc(row.text) + '\u201d</blockquote>';
      else {
        quote = '<blockquote class="ans" hidden>\u201c' + esc(row.text) + '\u201d</blockquote>';
        view = ' <button type="button" data-view-answer>' + esc(tr("View answer")) + '</button>';
      }
    }
    return '<div class="logrow' + (row.gap ? ' gap' : '') + '" data-key="' + esc(answerKey(row)) + '"' + (row.hero ? ' id="raw-answer"' : '') + '><div class="q">' + esc(row.questionId) + ' \u00b7 ' + esc(row.questionText || '') + '</div>' + chip +
      '<div class="m">' + esc(answerMeta(row)) + view + '</div>' + quote + '</div>';
  }

  function rawSection(report, isPublicSample) {
    var all = answers();
    var engines = enginesOf(report);
    var filters = '<button type="button" class="on" data-filter="all">' + esc(zhLine("allN", { n: all.length }, "All " + all.length)) + '</button>' + engines.map(function (engine) {
      return '<button type="button" data-filter="' + esc(engine) + '">' + esc(shortName(engine)) + '</button>';
    }).join('');
    var summary = esc(zhLine("rawSummary", { valid: report.validCount, gaps: report.gapCount }, report.validCount + " valid answers \u00b7 " + report.gapCount + " marked as gaps"));
    var inline = page.view === "sample" && !isPublicSample ? '<p class="cinline" data-conv="after-raw"><span>' + esc(tr("Want to read these answers for your own brand?")) + '</span><a data-slot="after-raw" data-target="diagnosis" href="' + esc(diagHref("after-raw")) + '">' + esc(tr("See it on my brand")) + ' ' + ICON_ARROW + '</a></p>' : '';
    var heading = isPublicSample ? zhLine("sampleRawHeading", { n: all.length }, all.length + " logged runs") : tr("All 225 answers");
    var intro = isPublicSample
      ? tr("Every claim links to the exact AI answer. Filter by engine, read example answers, and see which runs returned no answer.")
      : tr("Every claim links to the exact AI answer. Read the answer and its run status in the log.");
    return '<section class="card"><div class="sec-head"><span class="eyebrow">' + esc(tr("Raw evidence")) + '</span><h2>' + esc(heading) + '</h2><p>' + esc(intro) + '</p></div>' +
      '<details class="raw" id="raw-log"><summary><span class="s">' + esc(tr("Show the raw log")) + '<span>' + summary + '</span></span>' + ICON_RAW + '</summary>' +
      '<div class="raw-in"><div class="seg" id="raw-filters">' + filters + '</div><div id="raw-rows"></div><div class="rawfoot" id="raw-foot"><span data-raw-count></span><button class="btn ghost sm" type="button" data-load-more>' + esc(tr("Load more")) + '</button></div></div></details>' + inline + '</section>';
  }

  function method() {
    var note = esc(zhLine("methodNote", { n: page.report.validCount }, "Questions are asked in US English. Scores describe these " + page.report.validCount + " valid answers, not every answer an engine could give."));
    return '<section class="card"><div class="sec-head"><span class="eyebrow">' + esc(tr("How this was measured")) + '</span><h2>' + esc(tr("One method, applied the same way to every brand")) + '</h2></div><div class="method">' +
      '<div class="mi"><span class="eyebrow">' + esc(tr("5 engines \u00d7 3 rounds")) + '</span><h3>' + esc(tr("Deep sampling")) + '</h3><p>' + esc(tr("Every question runs in five engines, three times each, so one lucky or unlucky answer does not decide your result.")) + '</p></div>' +
      '<div class="mi"><span class="eyebrow">' + esc(tr("Honest breakpoint labeling")) + '</span><h3>' + esc(tr("Gaps stay visible")) + '</h3><p>' + esc(tr("If an engine fails or times out on a run, we mark the gap instead of filling it.")) + '</p></div>' +
      '<div class="mi"><span class="eyebrow">' + esc(tr("Rewrite-and-retest loop")) + '</span><h3>' + esc(tr("Fix, then check")) + '</h3><p>' + esc(tr("Rewrite the pages from your fix list, then re-test the same questions to see what moved.")) + '</p></div></div>' +
      '<p class="mnote">' + note + '</p><p class="mnote">' + esc(tr("Brackets show 95% confidence intervals (Wilson method). We ask each question repeatedly across engines, and answers to the same question tend to resemble each other; intervals are calculated as if answers were independent \u2014 read small gaps as ties, not wins.")) + '</p></section>';
  }

  function refund() {
    return '<section class="card refund"><h3>Refund policy</h3><p class="rh">Full refund before delivery. Clear rules after.</p>' +
      '<p>You can cancel and get a full refund any time before the report goes out. After delivery, a full refund is available for 7 days, but only for an objective error on our side \u2014 for example, we tested the wrong brand.</p>' +
      '<ul class="rl"><li><b>Before delivery:</b> full refund, any time \u2014 cancel before the report goes out and you get everything back.</li>' +
      '<li><b>Within 7 days after delivery:</b> full refund only for an objective error, such as testing the wrong brand.</li>' +
      '<li><b>After 7 days, or for any other reason:</b> no refund. A diagnosis that finds few gaps is still a delivered diagnosis.</li>' +
      '<li><b>Refunded diagnosis:</b> its voucher code is voided at the same time.</li></ul></section>';
  }

  function paintRaw() {
    var box = document.getElementById("raw-rows");
    var foot = document.getElementById("raw-foot");
    if (!box || !foot) return;
    var rows = filteredAnswers();
    var shown = rows.slice(0, page.rawShown);
    box.innerHTML = shown.map(answerRow).join('');
    var count = foot.querySelector("[data-raw-count]");
    var more = foot.querySelector("[data-load-more]");
    if (count) count.textContent = zhLine("showing", { shown: shown.length, total: rows.length }, "Showing " + shown.length + " of " + rows.length);
    if (more) more.hidden = shown.length >= rows.length;
    var filters = document.getElementById("raw-filters");
    if (filters) {
      Array.prototype.forEach.call(filters.querySelectorAll("button"), function (btn) {
        btn.classList.toggle("on", btn.getAttribute("data-filter") === page.rawFilter);
      });
    }
  }

  function paintShare() {
    var rail = document.getElementById("share-slot");
    if (!rail) return;
    rail.innerHTML = sharePanel();
  }

  function paintPlay() {
    var btn = document.getElementById("play-btn");
    if (!btn) return;
    btn.innerHTML = page.playing ? ICON_PAUSE : ICON_PLAY;
    btn.setAttribute("aria-pressed", page.playing ? "true" : "false");
  }

  function setProgress(sec) {
    var total = durationSeconds() || 1;
    var ratio = Math.max(0, Math.min(1, sec / total));
    var bar = document.querySelector(".voice .track i");
    var now = document.querySelector("[data-time-now]");
    var track = document.getElementById("voice-track");
    if (bar) bar.style.width = (ratio * 100) + "%";
    if (now) now.textContent = clock(sec);
    if (track) track.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
  }

  function stopPlayback() {
    page.playing = false;
    if (page._raf) cancelAnimationFrame(page._raf);
    if (audio && !audio.paused) audio.pause();
    paintPlay();
  }

  function startPlayback() {
    if (!audio || page.audioBroken || !audio.src) return;
    postEvent("report_voice_played");
    page.playing = true;
    paintPlay();
    audio.playbackRate = page.speed;
    var pending = audio.play();
    if (pending && pending.catch) {
      pending.catch(function () { stopPlayback(); });
    }
  }

  function seekTo(sec) {
    page.sec = Math.max(0, Math.min(durationSeconds(), sec));
    if (audio && !page.audioBroken && audio.src) {
      try { audio.currentTime = page.sec; } catch (err) {}
    }
    setProgress(page.sec);
  }

  function markVoiceUnavailable() {
    page.audioBroken = true;
    stopPlayback();
    var el = document.getElementById("voice-audio");
    if (el && el.parentNode) el.parentNode.removeChild(el);
    audio = null;
    var card = document.querySelector("section.card.voice");
    if (card && !card.classList.contains("is-unavailable")) card.outerHTML = voiceUnavailable();
  }

  function wireAudio(el) {
    if (!el || el._wired) return;
    el._wired = true;
    audio = el;
    function syncDuration() {
      if (audio !== el) return;
      var end = document.querySelector("[data-time-end]");
      var total = durationSeconds();
      if (end) end.textContent = total ? clock(total) : "--:--";
      setProgress(el.currentTime || 0);
    }
    el.addEventListener("loadedmetadata", syncDuration);
    el.addEventListener("durationchange", syncDuration);
    if (el.readyState >= 1) syncDuration();
    el.addEventListener("timeupdate", function () {
      if (page.audioBroken) return;
      page.sec = audio.currentTime || 0;
      setProgress(page.sec);
    });
    el.addEventListener("ended", function () { stopPlayback(); });
    el.addEventListener("error", function () { markVoiceUnavailable(); });
  }

  function bindAudio() {
    var el = document.getElementById("voice-audio");
    if (!el) return;
    wireAudio(el);
    if (el.error) markVoiceUnavailable();
  }

  function copyText(text, btn) {
    function done() {
      var label = btn.querySelector("[data-label]");
      var rest = btn.getAttribute("data-label-rest") || "Copy";
      if (!label) return;
      label.textContent = "Copied";
      window.setTimeout(function () { label.textContent = rest; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(); });
    } else fallback();
    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-999px";
      document.body.appendChild(area);
      area.select();
      try { document.execCommand("copy"); done(); } catch (err) {}
      document.body.removeChild(area);
    }
  }

  function applyShare(share) {
    page.share = share || { status: "none" };
    page.confirm = false;
    paintShare();
  }

  function createShare() {
    if (page.busy) return;
    page.busy = true;
    if (page.fixture) {
      var revoked = page.share && page.share.status === "revoked";
      var token = revoked ? FIXTURE_NEXT : FIXTURE_TOKEN;
      applyShare({
        status: "active",
        token: token,
        url: "https://citmark.com/r/" + token,
        createdAt: revoked ? "2026-12-11" : "2026-12-09"
      });
      page.busy = false;
      postEvent("report_share_created");
      return;
    }
    fetch("/diagnosis/share", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (res.ok && data && data.status === "active") {
          applyShare(data);
          postEvent("report_share_created");
        }
      });
    }).catch(function () {}).then(function () { page.busy = false; });
  }

  function revokeShare() {
    if (page.busy) return;
    page.busy = true;
    if (page.fixture) {
      applyShare({
        status: "revoked",
        token: page.share.token,
        url: page.share.url,
        createdAt: page.share.createdAt,
        revokedAt: "2026-12-11"
      });
      page.busy = false;
      postEvent("report_share_revoked");
      return;
    }
    fetch("/diagnosis/share/revoke", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (res.ok && data && data.status === "revoked") {
          applyShare(data);
          postEvent("report_share_revoked");
        }
      });
    }).catch(function () {}).then(function () { page.busy = false; });
  }

  function startCheckout(tier) {
    postEvent("report_upgrade_clicked", { tier: tier });
    var body = {
      tier: tier,
      success_url: "https://citmark.com/success",
      cancel_url: "https://citmark.com/report/"
    };
    if (page.voucher && page.voucher.code) body.voucher_code = page.voucher.code;
    var attr = (window.CitMarkAttribution && CitMarkAttribution.read()) || {};
    if (attr.src) body.src = attr.src;
    if (attr.slot) body.slot = attr.slot;
    var msg = document.getElementById("checkout-msg");
    fetch("/billing/checkout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.ok && data && data.checkout_url) {
          window.location.href = data.checkout_url;
          return;
        }
        if (msg) {
          msg.hidden = false;
          msg.textContent = "Couldn\u2019t start checkout. Please try again.";
        }
      });
    }).catch(function () {
      if (msg) {
        msg.hidden = false;
        msg.textContent = "Couldn\u2019t start checkout. Please try again.";
      }
    });
  }

  function openRaw(scroll) {
    var details = document.getElementById("raw-log");
    if (scroll) {
      page.rawFilter = "all";
      var rows = filteredAnswers();
      var heroAt = -1;
      rows.forEach(function (row, i) { if (row.hero) heroAt = i; });
      page.rawShown = Math.max(page.rawShown, heroAt >= 0 ? heroAt + 1 : 5);
    }
    if (details && !details.open) details.open = true;
    postEvent("report_raw_opened");
    paintRaw();
    if (scroll) {
      var row = document.getElementById("raw-answer");
      if (row && row.scrollIntoView) row.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
    }
  }

  function renderShell(html) {
    var root = document.getElementById("report-root");
    root.innerHTML = html;
    document.body.setAttribute("data-view", page.view);
  }

  function checkoutHint() {
    if (!isZh()) return "";
    return '<p class="cnote">' + esc(tr("The order page is in English. Alipay is accepted.")) + '</p>';
  }

  function domainForm(slot, inputId) {
    var ref = campaignRef();
    var refInput = ref ? '<input type="hidden" name="ref" value="' + esc(ref) + '">' : "";
    return '<form class="dform" method="get" action="' + esc(DIAGNOSIS_HREF) + '" data-slot="' + esc(slot) + '">' +
      '<label class="sr" for="' + esc(inputId) + '">' + esc(tr("Website domain")) + '</label>' +
      '<input id="' + esc(inputId) + '" name="domain" type="text" inputmode="url" autocomplete="url" autocapitalize="off" spellcheck="false" placeholder="yourbrand.com">' +
      '<input type="hidden" name="src" value="' + esc(sampleSrc()) + '">' +
      '<input type="hidden" name="slot" value="' + esc(slot) + '">' + refInput +
      '<button class="btn primary" type="submit">' + esc(tr("Run this on your brand")) + ' ' + ICON_ARROW + '</button></form>' +
      '<p class="field-err" data-domain-err role="alert"></p>';
  }

  function heroBand(slot) {
    var finalBand = slot === "final-band";
    var title = finalBand ? tr("Your report would look like this.") : tr("See your own brand in a report like this.");
    var body = finalBand ? tr("Domain in, report out. No call needed.") : tr("Enter your domain. Same 225 runs across five engines, on your brand.");
    var trust = '<ul class="ctrust"><li>' + esc(tr("One-off, no auto-renewal")) + '</li>' +
      (isZh() ? '' : '<li>' + esc("Full refund before delivery. Clear rules after.") + '</li>') +
      '<li>' + esc(tr("Usually within 3 business days once your profile is complete")) + '</li></ul>';
    return '<section class="cband ' + (finalBand ? "final" : "first") + '" data-conv="' + esc(slot) + '"><div class="cb-l"><h2>' + esc(title) + '</h2><p>' + esc(body) + '</p></div><div class="cb-r">' +
      domainForm(slot, finalBand ? "dom-final-band" : "dom-hero-band") +
      '<p class="cfine">' + esc(tr("$29 one-off · Card, Alipay, or Apple/Google Pay · Usually within 3 business days once your profile is complete")) + '</p>' +
      checkoutHint() +
      '<p class="cfree">' + esc(tr("Not ready?")) + ' <a data-slot="' + esc(slot) + '" data-target="teaser" href="' + esc(emailHref(slot)) + '">' + esc(tr("Try 1 question free")) + '</a></p>' +
      (finalBand ? trust : '') + '</div></section>';
  }

  function ladderBlock() {
    return '<section class="card cladder" data-conv="after-fix"><div class="sec-head"><span class="eyebrow">' + esc(tr("Next step")) + '</span><h2>' + esc(tr("From gap, to fix, to re-test.")) + '</h2><p class="cl-lead">' + esc(tr("Your report found the gaps: 6 of your 15 buyer questions where you never appear, and a rival leading on 9. The fix list below is this week's work. Growth is how you watch those same questions \u2014 week after week, until the answers move.")) + '</p></div><div class="cl-grid">' +
      '<div class="cl main"><span class="cl-no">1</span><h3>' + esc(tr("Deep diagnosis")) + '</h3><div class="pay">$29<small> ' + esc(tr("one-off")) + '</small></div>' +
      '<p>' + esc(tr("15 buyer questions × 5 engines × 3 rounds — 225 runs, a 3–5 minute voice briefing and a 3-step fix list.")) + '</p>' +
      '<a class="btn primary" data-slot="after-fix" data-target="diagnosis" href="' + esc(diagHref("after-fix")) + '">' + esc(tr("Get my diagnosis — $29")) + ' ' + ICON_ARROW + '</a>' +
      '<p class="fine">' + esc(tr("Full $29 credit toward Growth within 30 days.")) + '</p>' + checkoutHint() + '</div>' +
      '<div class="cl"><span class="cl-no">2</span><span class="eyebrow cl-eyebrow">' + esc(tr("DIAGNOSIS CREDIT APPLIES")) + '</span><h3>Growth</h3>' +
      '<p class="cl-ctx">' + esc(tr("Step 1 handed you the diagnosis and the fix list. This step keeps watch after it.")) + '</p>' +
      '<p class="cl-price">' + esc(tr("$99/mo \u2014 or $249 prepaid for 90 days (save $48). With your $29 diagnosis credit:")) + ' <b>' + esc(tr("$70 for the first month")) + '</b>' + esc(tr(", or")) + ' <b>' + esc(tr("$220 for the 90 days")) + '</b>' + (isZh() ? '\u3002' : '.') + '</p>' +
      '<ul class="cl-perks"><li>' + esc(tr("18,000 runs/mo")) + '</li><li>' + esc(tr("1 brand \u00b7 ~240 prompts/wk")) + '</li><li>' + esc(tr("Full source URLs + monthly voice briefing + English rewrites")) + '</li></ul>' +
      '<p class="cl-retest">' + esc(tr("Re-tests of your fix-list questions are included whenever you ship a change \u2014 one part of the weekly watch, not a one-off product.")) + '</p>' +
      '<a class="btn ghost" data-slot="after-fix" data-target="pricing" href="/pricing/">' + esc(tr("See plans")) + '</a></div></div></section>';
  }

  function engineStrip(report) {
    var low = lowestEngine(report);
    var line = zhLine("engineLine", {
      engine: low.engine,
      brand: report.brand,
      named: low.named,
      valid: low.valid
    }, low.engine + " named " + report.brand + " in " + low.named + " of " + low.valid + " runs.");
    return '<aside class="cstrip" data-conv="after-engines"><p><b>' + esc(line) + '</b> <span class="cs-s">' + esc(tr("Which engines skip yours?")) + '</span></p>' +
      '<a class="btn ghost sm" data-slot="after-engines" data-target="diagnosis" href="' + esc(diagHref("after-engines")) + '">' + esc(tr("Check my brand")) + ' ' + ICON_ARROW + '</a></aside>';
  }

  function stickyBar() {
    return '<div class="cstick" id="cstick" hidden data-conv="sticky">' +
      '<a class="btn primary" data-slot="sticky" data-target="diagnosis" href="' + esc(diagHref("sticky")) + '">' + esc(tr("Run this on your brand")) + '</a>' +
      '<a class="cs-sub" data-slot="sticky" data-target="teaser" href="' + esc(emailHref("sticky")) + '">' + esc(tr("$29 one-off · or try 1 question free")) + '</a></div>';
  }

  function applySamplePaused() {
    if (page.view !== "sample" || !ordersPaused()) return;
    document.body.classList.add("paused");
    var label = tr("Orders paused — queue full");
    document.querySelectorAll(".dform").forEach(function (form) {
      Array.prototype.forEach.call(form.querySelectorAll("input, button"), function (el) { el.disabled = true; });
      var btn = form.querySelector("button");
      if (btn) {
        btn.textContent = label;
        btn.classList.remove("primary");
      }
    });
    document.querySelectorAll("a:is(.btn.primary, .button-ink)[data-target='diagnosis']").forEach(function (el) {
      el.classList.remove("primary");
      el.classList.remove("button-ink");
      el.setAttribute("aria-disabled", "true");
      el.textContent = label;
      el.removeAttribute("href");
    });
  }

  function bindSampleMotion() {
    if (page.view !== "sample") return;
    var bar = document.getElementById("cstick");
    var seen = {};
    var depths = {};
    var focus = false;
    function bandVisible() {
      return Object.keys(seen).some(function (key) { return seen[key]; });
    }
    function updateBar() {
      if (!bar) return;
      var narrow = window.matchMedia("(max-width: 720px)").matches;
      bar.hidden = !(narrow && window.scrollY > 150 && !bandVisible() && !focus);
    }
    if ("IntersectionObserver" in window) {
      var bands = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { seen[en.target.getAttribute("data-order-btn") || "band"] = en.isIntersecting; });
        updateBar();
      }, { threshold: 0 });
      document.querySelectorAll(".cband .btn.primary, .cladder .btn.primary").forEach(function (el) {
        el.setAttribute("data-order-btn", el.closest("[data-conv]").getAttribute("data-conv"));
        bands.observe(el);
      });
      var slots = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var slot = en.target.getAttribute("data-conv");
          if (!slot || tracked["slot:" + slot]) return;
          tracked["slot:" + slot] = true;
          postEvent("sample_slot_seen", { slot: slot, lang: pageLang() });
        });
      }, { threshold: 0.15 });
      document.querySelectorAll("[data-conv]").forEach(function (el) { slots.observe(el); });
    }
    window.addEventListener("scroll", function () {
      updateBar();
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var pct = max <= 0 ? 100 : (window.scrollY / max) * 100;
      [25, 50, 75, 100].forEach(function (mark) {
        if (pct + 0.5 >= mark && !depths[mark]) {
          depths[mark] = true;
          postEvent("sample_scroll", { pct: mark, lang: pageLang(), device: deviceKind() });
        }
      });
    }, { passive: true });
    document.addEventListener("focusin", function (ev) {
      if (ev.target && ev.target.matches && ev.target.matches("input, textarea")) {
        focus = true;
        updateBar();
      }
    });
    document.addEventListener("focusout", function () {
      focus = false;
      updateBar();
    });
    updateBar();
  }

  function afterReport() {
    paintRaw();
    bindAudio();
    setProgress(0);
    if (page.report && page.report.brand) {
      if (page.view === "sample") {
        document.title = zhLine("documentTitle", { brand: page.report.brand }, "Sample report — How AI answers see " + page.report.brand + " — CitMark");
      } else {
        document.title = "How AI answers see " + page.report.brand + " \u2014 CitMark";
      }
    }
    if (page.view === "sample") {
      postEvent("report_sample_viewed", { lang: pageLang(), device: deviceKind(), ref: referrerBucket() });
      applySamplePaused();
      bindSampleMotion();
    } else {
      postEvent("report_viewed");
    }
  }

  function renderBuyer() {
    prepareReport(page.report);
    var report = page.report;
    var html = headerBuyer() + '<main class="wrap"><div class="toparea a">' +
      hero(report, "buyer") + stats(report, "buyer") + voice(report) +
      '<aside class="rail"><div id="voucher-slot">' + voucherCard(page.voucher, report) + '</div><div id="share-slot">' + sharePanel() + '</div></aside></div>' +
      '<div class="sections">' + recSplitBlock(report) + fixesOrSec06(report, "owner") + upgrade(report) + '<div class="two">' + intent(report) + interception(report) + '</div>' +
      sources(report, "buyer") + questions(report) + rawSection(report) + method() + refund() + '</div></main>' +
      footer({ wechat: true, own: false });
    renderShell(html);
    afterReport();
  }

  function publicSampleActions(slot, label, includeFree) {
    var free = includeFree ? '<a class="cm-sample-free" href="/free-snapshot/" data-slot="' + slot + '" data-target="teaser">' +
      esc(tr("Or run a free snapshot")) + ' <span aria-hidden="true">→</span></a>' : '';
    return '<div class="cm-sample-actions"><a class="button button-ink" data-slot="' + slot + '" data-target="diagnosis" href="' + esc(diagHref(slot)) + '">' +
      esc(tr(label)) + ' <span aria-hidden="true">↗</span></a>' + free + '</div>';
  }

  function publicSampleStats(report) {
    var top = report.sources.topDomains[0];
    var count = report.questions.length;
    var metrics = [
      ["Measured runs", answers().length, zhLine("sampleRunCount", { valid: report.validCount, gaps: report.gapCount },
        report.validCount + " valid answers · " + report.gapCount + " gaps")],
      ["Questions missed", pct(report.absentCount, count), zhLine("sampleMissed", { absent: report.absentCount, count: count, brand: report.brand },
        report.absentCount + " of " + count + " buyer questions never named " + report.brand)],
      ["Rival leads", report.rivalLeadCount + " / " + count, zhLine("sampleRivalLeads", { rival: report.rival },
        "Questions where " + report.rival + " was named more often")],
      ["Top cited domain", top.count, zhLine("sampleTopCitations", { domain: top.domain }, "Citations to " + top.domain)]
    ];
    return '<dl class="cm-sample-kpis">' + metrics.map(function (metric, i) {
      return '<div class="cm-card' + (i === 1 ? ' cm-sample-missed' : '') + '"><dt class="cm-eyebrow">' + esc(tr(metric[0])) +
        '</dt><dd><strong>' + esc(metric[1]) + '</strong><p>' + esc(metric[2]) + '</p></dd></div>';
    }).join('') + '</dl>';
  }

  function publicSampleRank(report) {
    var totals = report.questions.reduce(function (sum, q) {
      return { named: sum.named + q.rivalNamed, valid: sum.valid + q.rivalValid };
    }, { named: 0, valid: 0 });
    var rows = [
      { brand: report.rival, named: totals.named, valid: totals.valid, type: "rival" },
      { brand: report.brand, named: report.namedCount, valid: report.validCount, type: "subject" }
    ].sort(function (a, b) { return b.named / b.valid - a.named / a.valid; });
    return '<section class="cm-card cm-sample-rank"><div class="sec-head"><h3>' + esc(tr("Brand mention rate")) +
      '</h3><p>' + esc(tr("Share of valid answers that named each brand.")) + '</p></div><ol>' +
      rows.map(function (row) {
        var rate = pct(row.named, row.valid);
        return '<li class="cm-sample-' + row.type + '"><span>' + esc(row.brand) + '</span><strong>' + esc(rate) + '</strong>' +
          '<div class="cm-sample-track" aria-hidden="true"><i style="width:' + esc(rate) + '"></i></div><small>' +
          esc(zhLine("sampleNamedAnswers", row, row.named + " / " + row.valid + " answers")) + '</small></li>';
      }).join('') + '</ol></section>';
  }

  function renderPublicSample() {
    page.mode = page.view = "sample";
    var report = prepareReport(page.report);
    var runs = answers().length;
    var measured = zhLine("sampleBenchMethod", { questions: report.questions.length, engines: enginesOf(report).length },
      report.questions.length + " buyer questions × " + enginesOf(report).length + " engines × 3 rounds");
    var checkoutLanguage = isZh() ? '<p class="cm-note cm-sample-checkout-language">' +
      esc(tr("The order page is in English. Alipay is accepted.")) + '</p>' : '';
    var html = '<main id="sample-main" class="cm-sample">' +
      '<section class="cm-shell cm-hero" aria-labelledby="sample-title" data-conv="hero-band"><p class="cm-eyebrow">' +
      esc(zhLine("sampleEyebrow", { n: runs }, "Sample Report · " + runs + " Measured Runs")) + '</p>' +
      '<h1 id="sample-title">' + esc(tr("See the report")) + ' <em>' + esc(tr("you’ll get for $29.")) + '</em></h1>' +
      '<p class="cm-hero-deck">' + esc(tr("Report, voice briefing, and fixes. Usually 3 business days after you finish your profile.")) + '</p>' +
      publicSampleActions("hero-band", "Get this report for your brand ($29)", true) + checkoutLanguage + '</section>' +
      '<div class="cm-shell cm-sample-content">' +
      '<section class="cm-sample-workbench" aria-labelledby="sample-workbench" data-reveal><div class="cm-sample-bench-head"><div>' +
      '<p class="cm-eyebrow">' + esc(tr("Illustrative report · Fictional brands")) + '</p><h2 class="cm-section-title" id="sample-workbench">' + esc(report.brand) + '</h2>' +
      '<p class="cm-note">' + esc(report.category + " · " + measured) + '</p></div>' + langSwitch() + '</div>' +
      publicSampleStats(report) + '<div class="cm-grid-two cm-card-grid cm-sample-comparison">' + publicSampleRank(report) +
      '<section class="cm-card cm-sample-quote"><h3>' + esc(tr("The answer behind the numbers")) + '</h3>' + evidenceQuote(report) + '</section></div></section>' +
      '<div class="cm-sample-stack">' + sources(report, "sample") +
      '<aside class="cm-card cm-sample-cta" data-conv="after-engines"><div><h2>' + esc(tr("Want to see which rivals AI recommends over your brand?")) + '</h2>' +
      '<p>' + esc(tr("Use your $29 diagnosis credit toward Growth within 30 days.")) + '</p></div>' +
      publicSampleActions("after-engines", "Get your $29 Deep Diagnosis", false) + '</aside>' +
      voice(report) + fixes(report) +
      '<details class="cm-card cm-disclosure cm-sample-rewrite"><summary>' + esc(tr("Explore a Growth rewrite example")) + '<span class="disclosure-icon" aria-hidden="true"></span></summary>' +
      '<div><p>' + esc(tr("Growth adds English rewrites and re-tests after you publish. The controls below show sample drafts for fictional brands.")) + '</p>' +
      fixesOrSec06(report, "owner") + '</div></details>' +
      '<div class="cm-grid-two cm-card-grid cm-sample-breakdown">' + intent(report) + interception(report) + '</div>' +
      questions(report) + rawSection(report, true) + method() + '</div>' +
      '<section class="cm-card cm-sample-cta cm-sample-endcap" data-conv="final-band"><div><h2>' +
      esc(tr("See what AI tells")) + ' <em>' + esc(tr("your buyers.")) + '</em></h2>' +
      '<p>' + esc(tr("One payment gets you 225 runs, the evidence, a voice briefing, and a prioritized fix list.")) + '</p></div>' +
      publicSampleActions("final-band", "Get your $29 Deep Diagnosis", true) + '</section></div></main>';
    renderShell(html);
    afterReport();
  }

  function renderReader(kind) {
    page.mode = kind;
    page.view = kind;
    prepareReport(page.report);
    var report = page.report;
    var label = kind === "sample" ? tr("Sample data") : "Shared report \u00b7 Read-only";
    var head = kind === "sample" ? headerSample() : headerReader(label);
    var band = kind === "sample" ? heroBand("hero-band") : "";
    var ladder = kind === "sample" ? ladderBlock() : "";
    var strip = kind === "sample" ? engineStrip(report) : "";
    var end = kind === "sample" ? heroBand("final-band") : "";
    var sticky = kind === "sample" ? stickyBar() : "";
    var html = head + '<main class="wrap"><div class="toparea b">' +
      hero(report, kind) + stats(report, kind) + band + voice(report) + '</div><div class="sections">' +
      recSplitBlock(report) + fixesOrSec06(report, kind === "visitor" ? "share" : "owner") + ladder + '<div class="two">' + intent(report) + interception(report) + '</div>' +
      strip + sources(report, kind) + questions(report) + rawSection(report) + method() + end + '</div></main>' +
      footer({ wechat: false, own: true, sample: kind === "sample" }) + sticky;
    renderShell(html);
    afterReport();
  }

  function renderRefunded() {
    page.view = "refunded";
    page.report = null;
    var html = headerBuyer() + '<main class="wrap"><section class="card state"><span class="eyebrow">Report</span><h1>This report is no longer available.</h1>' +
      '<p>This diagnosis was refunded, so its report and voice briefing are not shown. The $29 voucher that came with it was voided at the same time.</p>' +
      '<p>If you think this is a mistake, write to us at <a href="mailto:support@citmark.com">support@citmark.com</a>.</p>' +
      '<div class="acts"><a class="btn ghost" href="/dashboard/">' + ICON_BACK + ' Back to dashboard</a></div></section></main>' +
      footer({ wechat: true, own: false });
    renderShell(html);
    document.title = "This report is no longer available \u2014 CitMark";
    postEvent("report_viewed");
  }

  function renderUnavailable() {
    page.view = "share_unavailable";
    page.report = null;
    var html = headerPlain() + '<main class="wrap"><section class="card state"><span class="eyebrow">Shared report</span><h1>This shared report link is no longer available.</h1><p>Ask the owner for a new link.</p></section></main>' +
      footer({ wechat: false, own: false });
    renderShell(html);
    document.title = "This shared report link is no longer available \u2014 CitMark";
    postEvent("report_viewed");
  }

  function readerReport(source) {
    var copy = JSON.parse(JSON.stringify(source));
    delete copy.orderLabel;
    return copy;
  }

  function shareFromQuery(flag) {
    var fx = fixture();
    if (flag === "active" || flag === "confirm") return JSON.parse(JSON.stringify(fx.shareActive));
    if (flag === "revoked") return JSON.parse(JSON.stringify(fx.shareRevoked));
    return { status: "none" };
  }

  function useBuyerFixture(shareFlag) {
    var fx = fixture();
    page.fixture = true;
    page.email = fx.email;
    page.report = fx.report;
    page.voucher = fx.voucher;
    page.share = shareFromQuery(shareFlag);
    page.confirm = shareFlag === "confirm";
    page.view = "buyer";
    renderBuyer();
  }

  function loadEmail() {
    return fetch("/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (me) { return (me && me.email) || ""; })
      .catch(function () { return ""; });
  }

  function readJson(res) {
    return res.text().then(function (text) {
      var data = null;
      if (text) {
        try { data = JSON.parse(text); } catch (err) { data = null; }
      }
      return { status: res.status, data: data };
    });
  }

  function bootBuyer() {
    var params = new URLSearchParams(window.location.search);
    var flag = params.get("fixture");
    if (flag === "refunded") {
      page.fixture = true;
      page.email = fixture().email;
      renderRefunded();
      return;
    }
    if (flag) {
      useBuyerFixture(params.get("share"));
      return;
    }
    var __orderQS = "";
    try { var __oid = new URLSearchParams(location.search).get("order_id"); if (__oid) __orderQS = "?order_id=" + encodeURIComponent(__oid); } catch (e) {}
    fetch("/diagnosis/report" + __orderQS, { credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" } })
      .then(readJson)
      .then(function (res) {
        if (res.status === 401) {
          window.location.replace("/?auth=login&next=" + encodeURIComponent("/report/"));
          return null;
        }
        if (res.data && res.data.view === "refunded") {
          return loadEmail().then(function (email) {
            page.email = email;
            page.fixture = false;
            renderRefunded();
          });
        }
        if (res.data && res.data.view === "buyer" && res.data.report) {
          return loadEmail().then(function (email) {
            page.email = email;
            page.fixture = false;
            page.brandId = res.data.brand_id || res.data.report.brand_id;
            page.report = res.data.report;
            page.voucher = res.data.voucher || null;
            page.share = res.data.share || { status: "none" };
            page.view = "buyer";
            renderBuyer();
          });
        }
        useBuyerFixture(null);
        return null;
      })
      .catch(function () { useBuyerFixture(null); });
  }

  function tokenFromPath() {
    var path = window.location.pathname.replace(/\/+$/, "");
    var match = path.match(/\/r\/([^/]+)$/);
    if (!match) return "";
    var token = decodeURIComponent(match[1]);
    if (!token || token === "index.html") return "";
    return token;
  }

  function bootShare() {
    var params = new URLSearchParams(window.location.search);
    var flag = params.get("fixture");
    if (flag === "unavailable" || flag === "share_unavailable") {
      page.fixture = true;
      renderUnavailable();
      return;
    }
    if (flag === "visitor") {
      page.fixture = true;
      page.report = readerReport(fixture().report);
      renderReader("visitor");
      return;
    }
    var token = tokenFromPath();
    if (!token) {
      renderUnavailable();
      return;
    }
    fetch("/diagnosis/share/" + encodeURIComponent(token), {
      credentials: "omit",
      cache: "no-store",
      headers: { "Accept": "application/json" }
    }).then(readJson).then(function (res) {
      if (res.data && res.data.view === "visitor" && res.data.report) {
        page.fixture = false;
        page.report = res.data.report;
        renderReader("visitor");
        return;
      }
      if (res.data && res.data.view === "share_unavailable") {
        renderUnavailable();
        return;
      }
      if (token === FIXTURE_TOKEN) {
        page.fixture = true;
        page.report = readerReport(fixture().report);
        renderReader("visitor");
        return;
      }
      renderUnavailable();
    }).catch(function () {
      if (token === FIXTURE_TOKEN) {
        page.fixture = true;
        page.report = readerReport(fixture().report);
        renderReader("visitor");
      } else renderUnavailable();
    });
  }

  function bootSample() {
    page.fixture = true;
    page.report = readerReport(fixture().report);
    page.report.isSample = true;
    if (document.documentElement.dataset.cmPage === "sample") renderPublicSample();
    else renderReader("sample");
  }

  document.addEventListener("click", function (ev) {
    var target = ev.target;
    if (!(target instanceof Element)) target = target.parentElement;
    if (!target || !target.closest) return;

    var acct = document.getElementById("acct-btn");
    var pop = document.getElementById("acct-pop");
    if (acct && pop) {
      if (acct.contains(target)) {
        var open = pop.hidden;
        pop.hidden = !open;
        acct.setAttribute("aria-expanded", open ? "true" : "false");
        return;
      }
      if (!pop.hidden && !pop.contains(target)) {
        pop.hidden = true;
        acct.setAttribute("aria-expanded", "false");
      }
    }

    var lang = target.closest("[data-lang]");
    if (lang) {
      var to = lang.getAttribute("data-lang") || "";
      if (page.view === "sample") {
        postEvent("sample_lang_toggle", { to: to, lang: pageLang() });
        return;
      }
      if (to === "zh") {
        var note = document.getElementById("lang-note");
        if (note) note.hidden = false;
      }
      return;
    }

    var slotEl = target.closest("[data-slot]");
    if (slotEl && page.view === "sample" && slotEl.tagName !== "FORM") {
      if (slotEl.getAttribute("aria-disabled") === "true") {
        ev.preventDefault();
        return;
      }
      postEvent("sample_cta_click", {
        slot: slotEl.getAttribute("data-slot") || "",
        target: slotEl.getAttribute("data-target") || "",
        lang: pageLang()
      });
      if (slotEl.getAttribute("data-target") === "diagnosis") postEvent("report_cta_diagnosis_clicked");
    }

    var copyBtn = target.closest("[data-copy]");
    if (copyBtn) {
      copyText(copyBtn.getAttribute("data-copy"), copyBtn);
      if (copyBtn.getAttribute("data-copy-kind") === "voucher") postEvent("report_voucher_copied");
      if (copyBtn.getAttribute("data-copy-kind") === "share") postEvent("report_share_copied");
      return;
    }

    var s06copy = target.closest("[data-s06-copy]");
    if (s06copy) {
      copyText(s06Payload(s06copy.getAttribute("data-s06-copy"), s06copy), s06copy);
      return;
    }

    var s06dl = target.closest("[data-s06-dl]");
    if (s06dl) { s06Download(); return; }

    var s06tog = target.closest("[data-s06-toggle]");
    if (s06tog) {
      var piece = s06tog.closest(".s06-piece, .s06-entry");
      var body = piece ? (piece.querySelector(".s06-full") || piece.querySelector(".s06-e-body")) : null;
      if (body) {
        var show = body.hidden;
        body.hidden = !show;
        s06tog.setAttribute("aria-expanded", show ? "true" : "false");
        if (s06tog.getAttribute("data-s06-toggle") === "p1") s06tog.textContent = show ? tr("Hide the full draft") : tr("Show the full draft");
      }
      return;
    }

    var s06gen = target.closest("[data-s06-gen]");
    if (s06gen) { var gu = s06Unit(s06gen.getAttribute("data-s06-gen")); if (gu) { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) s06Start(gu); else { s06gen.classList.add("s06-pressing"); setTimeout(function () { s06Start(gu); }, 140); } } return; }
    var s06genall = target.closest("[data-s06-genall]");
    if (s06genall) {
      var gname = s06genall.getAttribute("data-s06-genall");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) s06genall.classList.add("s06-pressing");
      S06P.groups.forEach(function (g) { if (g.group === gname) g.units.forEach(function (u, i) { if (u.state === "pending") setTimeout(function () { s06Start(u); }, i * 220); }); });
      return;
    }
    var s06fb = target.closest("[data-s06-fb]");
    if (s06fb) { var fu = s06Unit(s06fb.getAttribute("data-s06-fb")); if (fu) { fu.fbOpen = true; s06Rerender(); } return; }
    var s06fbc = target.closest("[data-s06-fbcancel]");
    if (s06fbc) { var cu = s06Unit(s06fbc.getAttribute("data-s06-fbcancel")); if (cu) { cu.fbOpen = false; s06Rerender(); } return; }
    var s06fbs = target.closest("[data-s06-fbsub]");
    if (s06fbs) {
      var su = s06Unit(s06fbs.getAttribute("data-s06-fbsub"));
      if (su) {
        var picked = document.querySelector('input[name="s06fb-' + su.unit_id + '"]:checked');
        su.pendingReason = picked ? picked.value : "other";
        su.fbOpen = false; su.state = "regenerating"; s06Rerender(); s06Start(su);
      }
      return;
    }
    if (target.name && target.name.indexOf("s06fb-") === 0) {
      var fu2 = s06Unit(target.name.slice(6));
      if (fu2) { var tin = document.querySelector('[data-s06-fbtext="' + fu2.unit_id + '"]'); if (tin) tin.hidden = target.value !== "other"; }
      return;
    }
    var s06ver = target.closest("[data-s06-ver]");
    if (s06ver) { var vu = s06Unit(s06ver.getAttribute("data-s06-ver")); if (vu) { vu.verOpen = !vu.verOpen; s06Rerender(); } return; }
    var s06vp = target.closest("[data-s06-verpick]");
    if (s06vp) {
      var parts = s06vp.getAttribute("data-s06-verpick").split(":");
      var pu = s06Unit(parts[0]);
      if (pu) { pu.viewV = Number(parts[1]); pu.verOpen = false; s06Rerender(); }
      return;
    }
    var s06vl = target.closest("[data-s06-verlatest]");
    if (s06vl) { var lu = s06Unit(s06vl.getAttribute("data-s06-verlatest")); if (lu && lu.versions.length) { lu.viewV = lu.versions[lu.versions.length - 1].v; s06Rerender(); } return; }
    var s06plc = target.closest("[data-s06-copyplc]");
    if (s06plc) {
      var xu = s06Unit(s06plc.getAttribute("data-s06-copyplc"));
      if (xu && xu.placement) {
        var pl = xu.placement;
        var plabel = tr(S06_PAGETYPE[pl.page_type] || pl.page_type);
        var where = pl.specific_page ? (plabel + ": " + pl.specific_page) : (plabel + " " + tr("(no page like this confirmed on your site yet — you can create one)"));
        var form = pl.format === "faq_pair" ? tr("Rework it into a FAQ question-and-answer pair (the question is the buyer's own wording)") : pl.format === "body_split" ? tr("Split it into the body text (first sentence leads the section; keep the fact sentences together)") : tr("Paste it as-is, as its own block");
        copyText(tr("Placement") + ": " + where + "\n" + tr("Form") + ": " + form + "\n" + tr("Note") + ": " + tr(S06_CAUTIONS), s06plc);
      }
      return;
    }

    var act = target.closest("[data-act]");
    if (act) {
      var name = act.getAttribute("data-act");
      if (name === "generate") createShare();
      if (name === "ask") { page.confirm = true; paintShare(); }
      if (name === "cancel") { page.confirm = false; paintShare(); }
      if (name === "revoke") revokeShare();
      return;
    }

    var upgradeBtn = target.closest("[data-upgrade]");
    if (upgradeBtn) {
      startCheckout(upgradeBtn.getAttribute("data-upgrade"));
      return;
    }

    if (target.closest("[data-open-raw]")) {
      ev.preventDefault();
      openRaw(true);
      return;
    }

    if (target.closest("#play-btn")) {
      if (page.playing) stopPlayback();
      else startPlayback();
      return;
    }

    if (target.closest("#speed-btn")) {
      var speeds = [1, 1.25, 1.5, 2];
      var ix = speeds.indexOf(page.speed);
      page.speed = speeds[(ix + 1) % speeds.length];
      var speedBtn = document.getElementById("speed-btn");
      if (speedBtn) speedBtn.textContent = String(page.speed) + "\u00d7";
      if (audio && !page.audioBroken) audio.playbackRate = page.speed;
      return;
    }

    var track = target.closest("#voice-track");
    if (track) {
      var rect = track.getBoundingClientRect();
      var ratio = rect.width ? (ev.clientX - rect.left) / rect.width : 0;
      seekTo(ratio * durationSeconds());
      return;
    }

    var filter = target.closest("[data-filter]");
    if (filter) {
      page.rawFilter = filter.getAttribute("data-filter");
      page.rawShown = 5;
      paintRaw();
      return;
    }

    if (target.closest("[data-load-more]")) {
      page.rawShown += 20;
      paintRaw();
      return;
    }

    var viewBtn = target.closest("[data-view-answer]");
    if (viewBtn) {
      var rowEl = viewBtn.closest(".logrow");
      var key = rowEl && rowEl.getAttribute("data-key");
      if (key) page.openAnswers[key] = true;
      var quote = rowEl && rowEl.querySelector(".ans");
      if (quote) quote.hidden = false;
      viewBtn.remove();
      return;
    }

    var cta = target.closest("[data-cta='diagnosis']");
    if (cta && !cta.hasAttribute("data-slot")) postEvent("report_cta_diagnosis_clicked");
  });

  document.addEventListener("submit", function (ev) {
    var form = ev.target;
    if (!form || !form.classList || !form.classList.contains("dform")) return;
    ev.preventDefault();
    if (ordersPaused()) return;
    var input = form.querySelector('input[name="domain"]');
    var slot = form.getAttribute("data-slot") || "";
    var cleaned = cleanDomain(input ? input.value : "");
    var valid = !!(cleaned && validDomain(cleaned));
    postEvent("sample_domain_submit", { slot: slot, valid: valid, omitDomain: true, lang: pageLang() });
    var err = form.parentElement ? form.parentElement.querySelector("[data-domain-err]") : null;
    if (cleaned && !valid) {
      if (err) err.textContent = tr("Enter a domain like yourbrand.com.");
      if (input) {
        input.setAttribute("aria-invalid", "true");
        input.focus();
      }
      return;
    }
    postEvent("sample_cta_click", { slot: slot, target: "diagnosis", lang: pageLang() });
    postEvent("report_cta_diagnosis_clicked");
    if (err) err.textContent = "";
    if (input) {
      input.value = cleaned;
      input.removeAttribute("aria-invalid");
    }
    var params = withCampaign(new URLSearchParams());
    if (cleaned) params.set("domain", cleaned);
    params.set("src", sampleSrc());
    params.set("slot", slot);
    location.assign(DIAGNOSIS_HREF + "?" + params.toString());
  });

  document.addEventListener("toggle", function (ev) {
    if (ev.target && ev.target.id === "raw-log" && ev.target.open) openRaw(false);
  }, true);

  var root = document.getElementById("report-root");
  var which = root ? root.getAttribute("data-page") : "";
  if (which === "sample") bootSample();
  else if (which === "share") bootShare();
  else bootBuyer();
})();
