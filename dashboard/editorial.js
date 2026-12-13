(function dashboard() {
  "use strict";
  const root = document.documentElement;
  const $ = id => document.getElementById(id);
  const panel = $("editorial");
  const mainEl = document.querySelector(".main");
  const contentEl = document.querySelector(".app .main .content");
  if (mainEl && $("acctMenu")) mainEl.append($("acctMenu"));
  const dock = document.querySelector(".floating-dock");

  const date = value => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const number = value => value.toLocaleString("en-US");
  const pct = value => value == null ? "—" : `${value.toFixed(1)}%`;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  const standard = [
    ["ChatGPT", "gpt", "GPT"],
    ["Perplexity", "pplx", "PPLX"],
    ["Gemini", "gem", "GEM"],
    ["Google AIO / AI Mode", "aio", "AIO"],
    ["DeepSeek", "ds", "DSK"]
  ];
  const keys = { chatgpt: 0, perplexity: 1, gemini: 2, aio: 3, ai_mode: 3, deepseek: 4, claude: 5 };

  const groups = {
    overview: { overview: "Overview", score: "Visibility score" },
    questions: { questions: "Questions", report: "Report" },
    competitors: { competitors: "Rivals", sources: "Sources" },
    tools: { inbox: "Drafts", tools: "Toolkit", facts: "Your facts" },
    "tools-p6": { "tools-p6": "History" },
    settings: {
      settings: "Settings",
      "brand-edit": "Brand",
      plan: "Plan & Runs",
      "pricing-cards": "Pricing",
      connections: "Connections",
      billing: "Invoices",
      team: "Team",
      developer: "Developer",
      notifications: "Notifications",
      security: "Security",
      "security-password": "Security",
      "security-logins": "Security",
      "security-export": "Security",
      "security-delete": "Security",
      help: "Help"
    }
  };

  const SETTINGS_CHAPTERS = [
        { route: "brand-edit", label: "Brand", match: ["brand-edit"] },
    { route: "plan", label: "Plan & Runs", match: ["plan", "pricing-cards"] },
    { route: "connections", label: "Connections", match: ["connections"] },
    { route: "billing", label: "Invoices", match: ["billing"] },
    { route: "team", label: "Team", match: ["team"], gateId: "teamMenuRow" },
    { route: "developer", label: "Developer", match: ["developer"], gateId: "developerMenuRow" },
    { route: "notifications", label: "Notifications", match: ["notifications"] },
    { route: "security", label: "Security", match: ["security", "security-password", "security-logins", "security-export", "security-delete"] },
    { route: "help", label: "Help", match: ["help"] }
  ];

  const TOOL_TIERS = {
    "tools-p0": { label: "Growth $99", cls: "growth" },
    "tools-p1": { label: "Growth $99", cls: "growth" },
    "tools-p2": { label: "Growth $99", cls: "growth" },
    "tools-p3": { label: "$29 / Monitoring", cls: "" },
    "tools-p5": { label: "All · Batch on Team $299", cls: "team" },
    "tools-p4": { label: "Growth $99", cls: "growth" }
  };

  let sample = false;
  let latest = null;
  let reports = [];
  let generation = 0;
  let currentBrand;
  let lastView;
  let activeAnswerFilter = "all";
  let expandedQuestionKey = null;

  function positionDock() {
    if (!dock) return;
    const item = dock.querySelector(".on");
    const slider = dock.querySelector(".dock-slider");
    if (!slider) return;
    slider.hidden = !item;
    if (!item) return;
    slider.style.width = `${item.offsetWidth}px`;
    slider.style.transform = `translateX(${item.offsetLeft}px)`;
  }

  function groupForView(view) {
    if (view === "brands-new" || view === "notfound") return "utility";
    return Object.keys(groups).find(key => Object.hasOwn(groups[key], view))
      || (view.startsWith("tools-") ? "tools" : "settings");
  }

  /* ========================================================================
     Unified Editorial Subpage Header (#sectionLinks)
     ======================================================================== */
  function subheadMeta(view, group) {
    const snap = activeSnapshotData();
    const runMeta = snap
      ? `${snap.runs} standard runs · ${date(snap.started_at)}`
      : "5 standard engines";

    if (group === "questions") {
      return {
        eyebrow: `AI Answers · ${runMeta}`,
        title: `Every AI answer, <span class="serif-em">word for word.</span>`,
        deck: "Inspect mentions across the 5 standard engines. Click any buyer question to expand verbatim answers and cited URLs.",
        tabs: [["questions", "Questions"], ["report", "Report"]]
      };
    }
    if (group === "competitors") {
      return {
        eyebrow: `Rivals & Sources · ${runMeta}`,
        title: `Who intercepts your buyers, and <span class="serif-em">where AI reads it.</span>`,
        deck: "Brand mention share across the 5 standard engines alongside the domains and URLs AI cites most.",
        tabs: [["competitors", "Rivals"], ["sources", "Sources"]]
      };
    }
    if (group === "tools") {
      return {
        eyebrow: "Fix & Rewrite · Action Queue",
        title: `Publish clear English fixes, <span class="serif-em">then re-test.</span>`,
        deck: "Drafts, diagnostic tools, and confirmed brand facts. CitMark never publishes or emails anything without your approval.",
        tabs: [["inbox", "Drafts"], ["tools", "Toolkit"], ["facts", "Your facts"]]
      };
    }
    if (group === "tools-p6") {
      return {
        eyebrow: "History · Measured Baselines",
        title: `Compare any two <span class="serif-em">snapshots.</span>`,
        deck: "Word-for-word diffs across comparable snapshots on the same buyer questions.",
        rightHtml: `<span class="ed-scope-chip mono">5 standard engines (+ Claude optional)</span><button class="btn-run" type="button" data-start>Run snapshot →</button>`
      };
    }
    if (group === "settings") {
      return {
        eyebrow: "Workspace Settings",
        title: `Brand, engines &amp; <span class="serif-em">billing.</span>`,
        deck: "",
        rightHtml: `<button class="act-btn" type="button" data-route="overview">← Back to Overview</button>`
      };
    }
    if (view === "score") {
      return {
        eyebrow: `Visibility Score · ${runMeta}`,
        title: `Composite score &amp; <span class="serif-em">confidence band.</span>`,
        deck: "",
        tabs: [["overview", "Overview"], ["score", "Visibility score"]]
      };
    }
    return null;
  }

  function renderSubhead(view, group) {
    const host = $("sectionLinks");
    if (!host) return;
    if (view === "overview" || group === "utility") {
      host.innerHTML = "";
      return;
    }
    const meta = subheadMeta(view, group);
    if (!meta) {
      host.innerHTML = "";
      return;
    }
    const activeTabRoute = group === "tools" && view.startsWith("tools-p") ? "tools" : view;
    const tabsHtml = meta.tabs
      ? `<div class="ed-subtabs" role="tablist">${meta.tabs.map(([route, label]) =>
          `<button class="ed-subtab" type="button" data-route="${route}" ${route === activeTabRoute ? 'aria-current="page"' : ""}>${label}</button>`
        ).join("")}</div>`
      : (meta.rightHtml || "");

    host.innerHTML = `<div class="ed-subhead">
      <div class="ed-subhead-main">
        <div class="cover-eyebrow mono">${meta.eyebrow}</div>
        <h1>${meta.title}</h1>
        ${meta.deck ? `<p class="ed-subdeck">${meta.deck}</p>` : ""}
      </div>
      <div class="ed-subhead-right">${tabsHtml}</div>
    </div>`;
  }

  /* ========================================================================
     Settings 200px Desktop Left Chapter Nav (#edSettingsNav)
     ======================================================================== */
  function ensureSettingsNav() {
    let nav = $("edSettingsNav");
    if (!nav && contentEl) {
      nav = document.createElement("nav");
      nav.id = "edSettingsNav";
      nav.className = "editor";
      nav.setAttribute("aria-label", "Settings chapters");
      const anchor = $("sectionLinks");
      if (anchor && anchor.nextSibling) contentEl.insertBefore(nav, anchor.nextSibling);
      else contentEl.prepend(nav);
    }
    return nav;
  }

  function syncSettingsNav(view, group) {
    if (!contentEl) return;
    const isSettings = group === "settings";
    contentEl.classList.toggle("ed-settings-layout", isSettings);
    const nav = ensureSettingsNav();
    if (!nav || !isSettings) return;

    const lockSvg = `<span class="ed-set-lock" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>`;

    nav.innerHTML = `<div class="ed-set-kicker mono">Chapters</div>` + SETTINGS_CHAPTERS.map(ch => {
      const gateEl = ch.gateId ? $(ch.gateId) : null;
      const locked = !!(gateEl && (gateEl.disabled || gateEl.classList.contains("gated")));
      const active = ch.match.includes(view);
      return `<button type="button" class="ed-set-link${locked ? " gated" : ""}" data-route="${ch.route}" ${active ? 'aria-current="page"' : ""} ${locked ? 'disabled aria-disabled="true"' : ""}><span>${ch.label}</span>${locked ? lockSvg : ""}</button>`;
    }).join("");
  }

  /* ========================================================================
     Unified Snapshot Data Adapter (Live HTTP + Demo MOCK Fallback)
     Strictly separates 5 standard engines from optional Claude.
     ======================================================================== */
  function activeSnapshotData() {
    if (latest?.run && Array.isArray(latest.answers) && latest.answers.length) {
      const m = measure(latest);
      const byQ = new Map();
      for (const a of latest.answers) {
        const idx = keys[a.engine];
        if (!Number.isInteger(idx)) continue;
        const qKey = String(a.slot ?? a.question_id ?? a.question_text ?? "");
        if (!byQ.has(qKey)) {
          byQ.set(qKey, {
            key: qKey,
            slot: a.slot || "",
            text: a.question_text || qKey,
            engines: Array.from({ length: 6 }, () => ({ hits: 0, n: 0, answers: [], negative: false }))
          });
        }
        const entry = byQ.get(qKey);
        const cell = entry.engines[idx];
        const ok = a.status === "ok" && typeof a.summary?.brand_mentioned === "boolean";
        const mentioned = ok ? a.summary.brand_mentioned : null;
        if (ok) {
          cell.n++;
          if (mentioned) cell.hits++;
          if (a.summary?.sentiment === "negative") cell.negative = true;
        }
        const hosts = Array.isArray(a.summary?.citation_hostnames) ? a.summary.citation_hostnames : [];
        const urls = Array.isArray(a.summary?.citation_urls) ? a.summary.citation_urls : [];
        cell.answers.push({
          engine: a.engine,
          status: a.status,
          mentioned,
          sentiment: a.summary?.sentiment || null,
          text: a.engine === "ai_mode" ? "" : (a.answer_text || a.answer_excerpt || ""),
          hosts,
          urls
        });
      }
      return {
        brandName: latest.run.brand_name || window.__bsCurrentBrand?.name || "",
        brandDomain: (latest.run.brand_domain || window.__bsCurrentBrand?.domain || "").toLowerCase().replace(/^www\./, ""),
        started_at: latest.run.started_at,
        runs: m.runs,
        hasClaude: latest.answers.some(a => a.engine === "claude"),
        questions: [...byQ.values()],
        sources: collectDetailedSources(latest.answers)
      };
    }

    if (root.dataset.state === "demo" && window.MOCK?.snapshot && Array.isArray(window.MOCK.answers)) {
      const snap = window.MOCK.snapshot;
      const byQ = new Map();
      for (const q of snap.questions || []) {
        byQ.set(q.id, {
          key: q.id,
          slot: q.slot || "",
          text: q.text || "",
          engines: Array.from({ length: 6 }, () => ({ hits: 0, n: 0, answers: [], negative: false }))
        });
      }
      let stdRuns = 0;
      for (const a of window.MOCK.answers) {
        const idx = keys[a.engine];
        if (!Number.isInteger(idx)) continue;
        if (idx < 5) stdRuns++;
        const entry = byQ.get(a.question_id);
        if (!entry) continue;
        const cell = entry.engines[idx];
        const ok = a.status === "ok" && typeof a.brand_mentioned === "boolean";
        if (ok) {
          cell.n++;
          if (a.brand_mentioned) cell.hits++;
          if (a.sentiment === "negative") cell.negative = true;
        }
        cell.answers.push({
          engine: a.engine,
          status: a.status,
          mentioned: ok ? a.brand_mentioned : null,
          sentiment: a.sentiment || null,
          text: String(a.text || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""),
          hosts: [],
          urls: []
        });
      }
      return {
        brandName: snap.brand?.name || "Bombas",
        brandDomain: (snap.brand?.domain || "bombas.com").toLowerCase().replace(/^www\./, ""),
        started_at: snap.created_at,
        runs: stdRuns,
        hasClaude: false,
        questions: [...byQ.values()],
        sources: []
      };
    }

    return null;
  }

  function collectDetailedSources(answers) {
    const map = new Map();
    for (const a of answers || []) {
      const idx = keys[a.engine];
      if (!Number.isInteger(idx) || idx >= 5 || a.status !== "ok") continue;
      const urls = Array.isArray(a.summary?.citation_urls) ? a.summary.citation_urls : [];
      const hosts = new Set(a.summary?.citation_hostnames || []);
      for (const u of urls) {
        try { hosts.add(new URL(u).hostname.toLowerCase().replace(/^www\./, "")); } catch {}
      }
      for (const h of hosts) {
        const dom = String(h).toLowerCase().replace(/^www\./, "");
        if (!dom) continue;
        if (!map.has(dom)) map.set(dom, { domain: dom, count: 0, sampleUrl: "" });
        const item = map.get(dom);
        item.count++;
        if (!item.sampleUrl) {
          const matched = urls.find(u => {
            try { return new URL(u).hostname.toLowerCase().replace(/^www\./, "") === dom; } catch { return false; }
          });
          if (matched) item.sampleUrl = matched;
        }
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }

  function highlightBrand(text, brandName) {
    const safe = esc(text || "");
    if (!brandName || brandName.length < 2) return safe;
    const parts = [brandName.trim()];
    const first = brandName.trim().split(/\s+/)[0];
    if (first && first.length >= 4 && first.toLowerCase() !== brandName.trim().toLowerCase()) parts.push(first);
    const pattern = parts.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    return safe.replace(new RegExp(`\\b(${pattern})\\b`, "gi"), '<span class="hl-you">$1</span>');
  }

  /* ========================================================================
     SUBPAGE 1: AI Answers — Morandi 5-Engine Dot Matrix + Inline Answers
     ======================================================================== */
  function organizeQuestionsSecondary() {
    const view = $("view-questions");
    if (!view || view.querySelector(".ed-q-secondary")) return;
    const trailing = [...view.children].filter(el =>
      el.classList.contains("card") &&
      !el.classList.contains("pg-head") &&
      !el.classList.contains("state-card") &&
      !el.hasAttribute("data-sample-layer") &&
      !el.hasAttribute("data-live-layer") &&
      !el.id
    );
    if (trailing.length >= 2) {
      const wrap = document.createElement("div");
      wrap.className = "ed-q-secondary";
      trailing[0].before(wrap);
      const kickers = ["Reusable patterns", "Next snapshot radar"];
      trailing.forEach((card, idx) => {
        if (kickers[idx] && !card.querySelector(".ed-sec-kicker")) {
          const k = document.createElement("div");
          k.className = "sec-kicker mono ed-sec-kicker";
          k.textContent = kickers[idx];
          card.prepend(k);
        }
        wrap.append(card);
      });
    }
  }

  function renderAnswersMatrix() {
    const view = $("view-questions");
    if (!view) return;
    organizeQuestionsSecondary();

    let host = $("edAnswersMatrix");
    if (!host) {
      host = document.createElement("div");
      host.id = "edAnswersMatrix";
      host.className = "editor";
      const anchor = view.querySelector("#questionsLiveCard") || view.querySelector(".ed-q-secondary");
      if (anchor) anchor.before(host);
      else view.prepend(host);
    }

    const snap = activeSnapshotData();
    if (!snap || !snap.questions.length || root.dataset.state === "empty") {
      host.hidden = true;
      host.innerHTML = "";
      if (view.classList.contains("ed-matrix-ready")) view.classList.remove("ed-matrix-ready");
      return;
    }

    if (!view.classList.contains("ed-matrix-ready")) view.classList.add("ed-matrix-ready");
    host.hidden = false;

    const filterBtns = [
      `<button type="button" class="f-chip${activeAnswerFilter === "all" ? " on" : ""}" data-ed-efilter="all">All 5 standard engines</button>`,
      ...standard.map(([name, color, short], idx) =>
        `<button type="button" class="f-chip${activeAnswerFilter === String(idx) ? " on" : ""}" data-ed-efilter="${idx}"><i class="swatch" style="background:var(--e-${color})"></i>${name}</button>`
      ),
      snap.hasClaude ? `<span class="ed-scope-chip mono">Claude (Optional) excluded from /5</span>` : ""
    ].join("");

    const rowsHtml = snap.questions.map((q, qIdx) => {
      const stdCells = q.engines.slice(0, 5);
      const measuredSeats = stdCells.filter(c => c.n > 0).length;
      const mentionedSeats = stdCells.filter(c => c.hits > 0).length;
      const hasNeg = stdCells.some(c => c.negative);
      const isExpanded = expandedQuestionKey === q.key;
      const rateText = measuredSeats === 5
        ? `${mentionedSeats * 20}% (${mentionedSeats}/5)`
        : `Partial · ${mentionedSeats}/${measuredSeats || 0}`;

      const dotsHtml = standard.map(([name, color, short], eIdx) => {
        const cell = stdCells[eIdx];
        const dimmed = activeAnswerFilter !== "all" && activeAnswerFilter !== String(eIdx);
        let dotHtml;
        if (cell.n === 0) {
          dotHtml = `<span class="ed-dot-na mono" title="${name} · No valid answer">—</span>`;
        } else if (cell.hits > 0) {
          dotHtml = `<i class="ed-dot hit" style="--dot-color:var(--e-${color})" title="${name} · Mentioned (${cell.hits}/${cell.n})"></i>`;
        } else {
          dotHtml = `<i class="ed-dot miss" title="${name} · Not mentioned (0/${cell.n})"></i>`;
        }
        return `<span class="ed-mx-cell" style="${dimmed ? "opacity:.28" : ""}">${dotHtml}<span class="ed-mx-mob-lbl mono">${short}</span></span>`;
      }).join("");

      let expandHtml = "";
      if (isExpanded) {
        const engineIndexes = activeAnswerFilter === "all"
          ? [0, 1, 2, 3, 4]
          : [Number(activeAnswerFilter)];
        const entries = engineIndexes.map(eIdx => {
          const [name, color] = standard[eIdx];
          const cell = stdCells[eIdx];
          const bestAns = cell.answers.find(a => a.mentioned === true && a.text)
            || cell.answers.find(a => a.text)
            || cell.answers[0];
          const tagCls = cell.n === 0 ? "neu" : (cell.negative ? "lost" : (cell.hits > 0 ? "won" : "neu"));
          const tagTxt = cell.n === 0
            ? "NO ANSWER"
            : (cell.negative ? `NEGATIVE · ${cell.hits}/${cell.n}` : (cell.hits > 0 ? `MENTIONED · ${cell.hits}/${cell.n}` : `NOT MENTIONED · 0/${cell.n}`));
          const bodyText = bestAns?.text
            ? highlightBrand(bestAns.text, snap.brandName)
            : (bestAns?.engine === "ai_mode"
              ? "Google AI Mode summary recorded without full text excerpt."
              : "No verbatim answer returned in this snapshot.");
          const hosts = bestAns?.hosts || [];
          const citesHtml = hosts.length
            ? `<div class="ed-ans-cites">${hosts.slice(0, 6).map(h => {
                const clean = String(h).toLowerCase().replace(/^www\./, "");
                const isOwn = snap.brandDomain && clean === snap.brandDomain;
                return `<span class="ed-cite-pill mono${isOwn ? " own" : ""}">${esc(clean)}</span>`;
              }).join("")}</div>`
            : "";

          return `<div class="ed-ans-entry">
            <div class="ed-ans-top">
              <span class="ed-ans-eng"><i class="swatch" style="background:var(--e-${color})"></i>${name}</span>
              <span class="m-tag mono ${tagCls}">${tagTxt}</span>
            </div>
            <div class="ed-ans-text">${bodyText}</div>
            ${citesHtml}
          </div>`;
        }).join("");
        expandHtml = `<div class="ed-ans-expand"><div class="ed-ans-grid">${entries}</div></div>`;
      }

      return `<div class="ed-mx-item">
        <button type="button" class="ed-mx-row" data-ed-qkey="${esc(q.key)}" aria-expanded="${isExpanded}">
          <span class="ed-mx-q"><span class="ed-mx-idx mono">${String(qIdx + 1).padStart(2, "0")}</span><span>${esc(q.text)}</span>${hasNeg ? '<span class="m-tag lost mono">NEGATIVE</span>' : ""}</span>
          ${dotsHtml}
          <span class="ed-mx-rate mono${measuredSeats < 5 ? " partial" : ""}">${rateText}</span>
        </button>
        ${expandHtml}
      </div>`;
    }).join("");

    host.innerHTML = `
      <div class="ed-filter-bar">${filterBtns}</div>
      <div class="ed-mx-head mono">
        <span>Buyer Question (${snap.questions.length})</span>
        ${standard.map(([, color, short]) => `<span><i class="swatch" style="background:var(--e-${color});width:7px;height:7px;margin-right:4px;"></i>${short}</span>`).join("")}
        <span>5-Engine Rate</span>
      </div>
      <div>${rowsHtml}</div>
    `;
  }

  /* ========================================================================
     SUBPAGE 2: Rivals & Sources — Asymmetric 2-Column Layout
     ======================================================================== */
  function organizeRivalsLayout() {
    const view = $("view-competitors");
    if (!view || view.classList.contains("ed-rivals-ready")) return;
    const left = document.createElement("div");
    left.className = "ed-rivals-left";
    const right = document.createElement("div");
    right.id = "edRivalsSourcesCol";
    right.className = "editor";

    const movable = [...view.children].filter(el =>
      el.classList.contains("card") &&
      !el.classList.contains("pg-head") &&
      !el.classList.contains("state-card")
    );
    if (!movable.length) return;
    movable[0].before(left);
    movable.forEach((el, idx) => {
      if (idx === 0 && !el.querySelector(".ed-sec-kicker")) {
        const k = document.createElement("div");
        k.className = "sec-kicker mono ed-sec-kicker";
        k.textContent = "Brand mention share · 5 standard engines";
        el.prepend(k);
      }
      left.append(el);
    });
    left.after(right);
    view.classList.add("ed-rivals-ready");
  }

  function renderRivalsSources() {
    organizeRivalsLayout();
    const right = $("edRivalsSourcesCol");
    if (!right) return;
    const snap = activeSnapshotData();
    if (!snap || root.dataset.state === "empty") {
      right.innerHTML = "";
      return;
    }
    const sources = snap.sources || [];
    const rowsHtml = sources.slice(0, 10).map(item => {
      const isOwn = !!(snap.brandDomain && (item.domain === snap.brandDomain || item.domain === "www." + snap.brandDomain));
      return `<div class="ed-src-row${isOwn ? " own" : ""}">
        <div class="ed-src-dom">${esc(item.domain)}${isOwn ? ' <span class="mono" style="font-size:10.5px;">· Your site</span>' : ""}${item.sampleUrl ? `<span class="ed-src-url mono">${esc(item.sampleUrl)}</span>` : ""}</div>
        <span class="ed-src-cnt mono">${item.count} ${item.count === 1 ? "answer" : "answers"}</span>
      </div>`;
    }).join("");

    right.innerHTML = `
      <div class="sec-kicker mono">Top Cited Domains &amp; URLs</div>
      <div class="sec-title-row"><h2>Where AI pulls answers</h2><button class="ctx-link" type="button" data-route="sources">All sources →</button></div>
      ${sources.length ? `<div class="ed-src-list">${rowsHtml}</div>` : '<p class="m-meta">No cited domains recorded in this snapshot. Some engines do not emit citation links.</p>'}
    `;
  }

  /* ========================================================================
     SUBPAGE 3: Fix & Rewrite — Draft Status Strip & Toolkit Plan Badges
     ======================================================================== */
  function syncDraftStatusStrip() {
    const view = $("view-inbox");
    const list = $("inboxList");
    if (!view || !list) return;
    let strip = $("edDraftStrip");
    if (!strip) {
      strip = document.createElement("div");
      strip.id = "edDraftStrip";
      strip.className = "editor ed-status-strip";
      const split = view.querySelector(".inbox-split");
      if (split) split.before(strip);
      else view.prepend(strip);
    }
    const rows = [...list.querySelectorAll(".inbox-row")];
    let review = 0, published = 0, retest = 0;
    for (const r of rows) {
      const chip = (r.querySelector(".tk-row-top > span:last-child")?.textContent || "").trim().toLowerCase();
      if (chip === "used" || chip === "published" || chip === "done") {
        published++;
        retest++;
      } else if (chip === "discarded") {
        // discarded drafts are excluded from active review/retest counts
      } else {
        review++;
      }
    }
    strip.hidden = rows.length === 0 && !$("inboxListCard")?.offsetParent;
    strip.innerHTML = `
      <span class="ed-status-item"><i class="ed-status-dot review"></i>Needs review <strong>${review}</strong></span>
      <span class="ed-status-item"><i class="ed-status-dot pub"></i>Published <strong>${published}</strong></span>
      <span class="ed-status-item"><i class="ed-status-dot retest"></i>Ready to re-test <strong>${retest}</strong></span>
    `;
  }

  function enhanceToolkitRows() {
    const view = $("view-tools");
    if (!view || view.dataset.edEnhanced) return;
    view.dataset.edEnhanced = "1";

    const guide = view.querySelector(".tier-guide");
    if (guide) {
      const host = document.createElement("div");
      host.className = "editor ed-tier-guide";
      host.innerHTML = guide.innerHTML;
      const firstRow = view.querySelector(".tool-row");
      if (firstRow) firstRow.before(host);
    }

    view.querySelectorAll(".tool-row").forEach(row => {
      const btn = row.querySelector("button[data-go]");
      if (!btn || row.querySelector(".ed-tier-pill")) return;
      const tier = TOOL_TIERS[btn.dataset.go];
      if (!tier) return;
      const pill = document.createElement("span");
      pill.className = `ed-tier-pill${tier.cls ? " " + tier.cls : ""}`;
      pill.textContent = tier.label;
      btn.before(pill);
    });
  }

  /* ========================================================================
     SUBPAGE 4: History (#view-tools-p6) — 300px Timeline + Right Detail/Diff
     ======================================================================== */
  function organizeHistoryLayout() {
    const view = $("view-tools-p6");
    if (!view || view.classList.contains("ed-history-ready")) return;
    const runsEl = $("t7Runs");
    const lockedCard = $("t7LockedCard");
    const detailCard = $("t7DetailCard");
    const compareEl = $("t7Compare");
    if (!runsEl || !compareEl) return;

    const runsCard = runsEl.closest(".card");
    const compareCard = compareEl.closest(".card");
    if (!runsCard || !compareCard) return;

    const left = document.createElement("div");
    left.className = "ed-hist-left";
    const right = document.createElement("div");
    right.className = "ed-hist-right";

    const scopeNote = document.createElement("span");
    scopeNote.className = "ed-hist-scope mono";
    scopeNote.textContent = "5 standard engines (+ Claude optional)";
    runsEl.before(scopeNote);

    runsCard.before(left);
    left.append(runsCard);
    if (lockedCard) left.append(lockedCard);
    left.after(right);
    if (detailCard) right.append(detailCard);
    right.append(compareCard);
    view.classList.add("ed-history-ready");
  }

  function enhanceHistoryDiffLabels() {
    const compare = $("t7Compare");
    if (!compare) return;
    compare.querySelectorAll(".t7-chip.gain").forEach(el => {
      const t = el.textContent.trim();
      if (/^gained$/i.test(t) || /^\+mention$/i.test(t)) el.textContent = "Mention gained";
    });
    compare.querySelectorAll(".t7-chip.loss").forEach(el => {
      const t = el.textContent.trim();
      if (/^(lost|dropped)$/i.test(t) || /^-mention$/i.test(t)) el.textContent = "Mention lost";
    });
  }

  /* ========================================================================
     View Synchronization & Observers
     ======================================================================== */
  function syncView() {
    const view = document.querySelector(".view.active")?.id.slice(5);
    if (!view) return;
    const changed = view !== lastView;
    lastView = view;
    if (sample && view !== "overview") closeSample();

    const group = groupForView(view);
    for (const button of document.querySelectorAll(".fd-item, .editor .icon-btn[data-route]")) {
      const target = group === "tools" ? "inbox" : group;
      const active = button.dataset.route === target || (group === "settings" && button.dataset.route === "settings");
      button.classList.toggle("on", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    positionDock();
    renderSubhead(view, group);
    syncSettingsNav(view, group);

    if (view === "questions") renderAnswersMatrix();
    if (view === "competitors") renderRivalsSources();
    if (view === "inbox") syncDraftStatusStrip();
    if (view === "tools") enhanceToolkitRows();
    if (view === "tools-p6") {
      organizeHistoryLayout();
      enhanceHistoryDiffLabels();
    }

    if (changed && view !== "overview" && panel) {
      panel.querySelectorAll("audio").forEach(track => track.pause());
    }
  }

  const viewObserver = new MutationObserver(() => { const v = document.querySelector(".view.active")?.id.slice(5); if (v && v !== lastView) syncView(); });
  document.querySelectorAll(".view").forEach(view =>
    viewObserver.observe(view, { attributes: true, attributeFilter: ["class"] })
  );

  if (dock) {
    const resize = new ResizeObserver(() => requestAnimationFrame(positionDock));
    resize.observe(dock);
    dock.querySelectorAll("button").forEach(item => resize.observe(item));
  }

  new MutationObserver(() => {
    if (root.dataset.cmTheme) root.dataset.theme = root.dataset.cmTheme;
  }).observe(root, { attributes: true, attributeFilter: ["data-cm-theme"] });

  new MutationObserver(() => {
    const active = document.querySelector(".view.active")?.id.slice(5);
    if (active === "questions") renderAnswersMatrix();
    if (active === "competitors") renderRivalsSources();
  }).observe(root, { attributes: true, attributeFilter: ["data-state"] });

  ["teamMenuRow", "developerMenuRow"].forEach(id => {
    const el = $(id);
    if (!el) return;
    new MutationObserver(() => {
      const view = document.querySelector(".view.active")?.id.slice(5);
      if (view) syncSettingsNav(view, groupForView(view));
    }).observe(el, { attributes: true, attributeFilter: ["disabled", "class"] });
  });

  if ($("inboxList")) {
    new MutationObserver(syncDraftStatusStrip).observe($("inboxList"), { childList: true, subtree: true });
  }
  if ($("t7Compare")) {
    new MutationObserver(enhanceHistoryDiffLabels).observe($("t7Compare"), { childList: true, subtree: true });
  }

  /* ========================================================================
     Quota Pill Listener
     ======================================================================== */
  window.addEventListener("dashboard:quota", ({ detail: d }) => {
    if (d.source !== "live" || !Number.isFinite(d.balance)) return;
    const limit = d.monthly_points;
    const label = $("quotaText");
    if (!label) return;
    label.textContent = `${number(d.balance)} runs available`;
    const bar = label.nextElementSibling;
    if (bar) bar.hidden = true;
    if (!(limit > 0) || !Array.isArray(d.lots)) return;
    const monthly = d.lots.filter(l => ["tier_monthly", "cadence_increment"].includes(l.source));
    const remaining = monthly.reduce((sum, l) => sum + l.units_remaining, 0);
    if (!monthly.length || !Number.isFinite(remaining) || remaining > limit || remaining < 0) {
      label.textContent = `Monthly quota · ${number(limit)} runs`;
      return;
    }
    const used = limit - remaining;
    label.textContent = `${number(used)} / ${number(limit)} runs`;
    if (bar) {
      bar.hidden = false;
      bar.firstElementChild.style.width = `${100 * used / limit}%`;
    }
  });

  /* ========================================================================
     Overview Renderers (Preserved 100% with Standard 5-Engine Integrity)
     ======================================================================== */
  function setup() {
    return `<section class="setup-card"><div><div class="cover-eyebrow mono">30-second setup</div>
      <h1>Run your first <span class="serif-em">baseline.</span></h1>
      <p class="cover-deck">Choose a brand and review the questions your buyers ask. See which answers mention you and where you’re missing.</p>
      <button class="btn-run" data-start>${currentBrand ? "Review questions" : "Add a brand"} →</button></div>
      <div><div class="sec-kicker mono">Sample · Read only</div><h2>Explore a sample report</h2>
      <p class="cover-deck">See the engine breakdown, voice briefing and fixes for an example brand.</p>
      <button class="act-btn hot" data-sample>View sample →</button></div></section>`;
  }

  function notice(message) {
    return `<div class="notice" role="status">${esc(message)} <button class="act-btn" data-retry>Retry</button></div>`;
  }

  function delta(value, before) {
    if (value == null || before == null) return "";
    const change = +(value - before).toFixed(1);
    return `<span class="${change > 0 ? "positive" : change < 0 ? "negative" : ""}">${change > 0 ? "+" : ""}${change} pp</span>`;
  }

  function rate(hits, total) { return total > 0 ? hits * 100 / total : null; }

  function engineList(rows, previous) {
    return `<div class="eng-list">${standard.map(([name, color], i) => {
      const row = rows[i];
      return `<div class="eng-row" title="${name} · ${row.n ? `${row.hits} mentions in ${row.n} valid answers` : "No valid answers"}">
        <span class="eng-name"><i class="swatch" style="background:var(--e-${color})"></i>${name}</span>
        <div class="e-track"><div class="e-fill" style="background:var(--e-${color});width:${row.value || 0}%;--delay:${i * 55}ms"></div></div>
        <span class="e-pct mono">${pct(row.value)}</span><span class="e-cnt mono">${row.n ? `${row.hits}/${row.n}` : "—"}</span>
        <span class="e-d mono">${delta(row.value, previous?.rows[i].value)}</span></div>`;
    }).join("")}</div>`;
  }

  function sourceList(sources) {
    return `<div><div class="sec-kicker mono">Top cited sources</div>${sources.slice(0, 3).map(item =>
      `<div class="comp-row source"><span>${esc(item.domain)}</span><b class="mono">${esc(item.count)}</b></div>`).join("") ||
      '<p class="m-meta">No source domains recorded.</p>'}</div>`;
  }

  function share(name, value, you = false) {
    return `<div class="comp-row ${you ? "you" : ""}"><span>${esc(name)}</span><div class="c-track"><div class="c-fill ${you ? "you" : ""}" style="--delay:150ms;width:${value || 0}%"></div></div><b class="mono">${pct(value)}</b></div>`;
  }

  function heading(brand, value, deck, kpis, complete) {
    return `<section class="cover"><div><div class="cover-eyebrow mono">${complete ? "5-Engine Mention Rate" : "Mention rate · Partial coverage"} · Baseline report</div>
      <h1>${esc(brand)} ${value == null ? "has no valid answers yet." : `is named in <span class="serif-em">${pct(value)}</span> of buyer answers.`}</h1>
      <p class="cover-deck">${deck}</p></div><div class="cover-kpis">${kpis.map(([key, val]) =>
        `<div><div class="ck-label mono">${key}</div><div class="ck-val">${esc(val)}</div></div>`).join("")}</div></section>`;
  }

  function diagnosis({ rep, orderId, voucher }, preview) {
    const url = preview ? "/sample-report/" : "/report/?order_id=" + encodeURIComponent(orderId || "");
    const rows = standard.map(([name]) => {
      const data = rep.ci?.byEngine?.[name];
      const seats = (rep.questions || []).map(q => q.seats?.[name]).filter(Boolean);
      const hits = data?.k ?? seats.reduce((n, s) => n + s.named, 0);
      const n = data?.n ?? seats.reduce((n, s) => n + s.valid, 0);
      return { hits, n, value: rate(hits, n) };
    });
    const value = rate(rep.namedCount, rep.validCount);
    const tracks = rep.voice?.tracks;
    const audio = ["en", "zh"].filter(lang => /^(https:\/\/|\/(?!\/))/.test(tracks?.[lang]?.url || ""));
    const questions = rep.questions || [];
    const rival = rate(questions.reduce((t, q) => t + q.rivalNamed, 0), questions.reduce((t, q) => t + q.rivalValid, 0));
    const credit = voucher?.status === "active" && voucher.amountOff === 29 && (!voucher.currency || voucher.currency === "USD");
    return `<section class="baseline">
      <div class="ctx-bar ${preview ? "sample-close" : ""}"><div class="ctx-left mono">${preview ? '<strong class="sample-marker">SAMPLE · Read only</strong>' : "Deep diagnosis"} · ${esc(rep.deliveredOn)}</div>
      <div class="ctx-right"><a class="ctx-link" href="${url}">Open ${preview ? "sample" : "full"} report →</a>${preview ? '<button class="act-btn" data-close>Exit sample</button>' : ""}</div></div>
      ${credit ? `<div class="credit-banner"><span><strong>$29 diagnosis credit</strong> · Apply once toward Growth${Number.isFinite(voucher.daysLeft) ? ` · ${voucher.daysLeft} days left` : ""}</span><a class="credit-cta" href="${url}">Apply credit →</a></div>` : ""}
      ${heading(rep.brand, value, `${esc(rep.namedCount)} mentions in ${esc(rep.validCount)} valid answers. Missing answers are excluded.`, [["Questions", questions.length], ["Valid answers", rep.validCount], ["Fully absent", rep.absentCount ?? "—"]], rows.every(row => row.n))}
      <div class="plate"><div class="sec-kicker mono">Voice briefing</div><h2>Listen to the findings</h2>
      ${audio.map(lang => `<div><span class="m-meta">${lang === "en" ? "English" : "Chinese"}</span><audio controls aria-label="${lang} voice briefing" preload="metadata" src="${esc(tracks[lang].url)}"></audio></div>`).join("") || '<p class="m-meta">No audio available. Open the report for written findings.</p>'}</div>
      <div class="split"><div><div class="sec-title-row"><h2>Performance by engine</h2></div>${engineList(rows)}
      <div class="sec-kicker mono">Brand share</div>${rep.rival && rival != null ? share(rep.rival, rival) : ""}${share(rep.brand, value, true)}</div>
      <div><div class="sec-title-row"><h2>What to fix first</h2></div><div class="actions">${(rep.fixes || []).slice(0, 3).map((fix, i) =>
        `<div class="act"><span class="act-n">0${i + 1}</span><div><div class="act-t">${esc(fix.title)}</div><div class="act-d">${esc(fix.body)}</div></div></div>`).join("") || '<p class="m-meta">No fixes supplied.</p>'}</div>
      ${sourceList(rep.sources?.topDomains || [])}</div></div></section>`;
  }

  // Standard 5-engine run counter: strictly excludes optional Claude.
  window.dashboardCounts = new Map();
  window.recordStandardCounts = ({ run, answers }) => {
    if (!run?.run_id || !Array.isArray(answers)) return;
    const count = answers.filter(a => Number.isInteger(keys[a.engine]) && keys[a.engine] < 5).length;
    if (window.dashboardCounts.get(run.run_id) === count) return;
    window.dashboardCounts.set(run.run_id, count);
    window.dispatchEvent(new Event("dashboard:counts"));
  };

  function measure(detail) {
    window.recordStandardCounts(detail);
    const { run, answers } = detail;
    const rows = Array.from({ length: 6 }, () => ({ hits: 0, n: 0 }));
    const domains = new Map();
    const coverage = [];
    const questions = new Set();
    let runs = 0;
    for (const a of answers) {
      const i = keys[a.engine];
      if (!Number.isInteger(i)) continue;
      if (i < 5) runs++;
      if (a.status !== "ok" || typeof a.summary?.brand_mentioned !== "boolean") continue;
      rows[i].n++;
      if (a.summary.brand_mentioned) rows[i].hits++;
      if (i === 5) continue;
      coverage.push(JSON.stringify([a.slot, a.question_text, a.engine]));
      questions.add(a.slot);
      for (const host of new Set(a.summary.citation_hostnames || [])) {
        domains.set(host, (domains.get(host) || 0) + 1);
      }
    }
    for (const row of rows) row.value = rate(row.hits, row.n);
    const hits = rows.slice(0, 5).reduce((sum, r) => sum + r.hits, 0);
    const sources = [...domains].map(([domain, count]) => ({ domain, count })).sort((a, b) => b.count - a.count);
    const complete = rows.slice(0, 5).every(r => r.n > 0);
    return {
      run, rows, hits, runs, n: coverage.length, value: rate(hits, coverage.length), complete,
      signature: JSON.stringify([run.question_set_version, run.mix_version, coverage.sort()]),
      count: questions.size, sources
    };
  }

  function movers(diff) {
    const items = [];
    for (const q of diff?.questions || []) {
      if (q.question_text_changed) continue;
      for (const e of q.engines || []) {
        if (!standard[keys[e.engine]] || !e.mention_flip || e.before?.status !== "ok" || e.after?.status !== "ok") continue;
        if (typeof e.before.brand_mentioned !== "boolean" || typeof e.after.brand_mentioned !== "boolean") continue;
        const won = e.after.brand_mentioned;
        items.push(`<button class="mover" data-compare><span class="mover-top"><span class="m-tag mono ${won ? "won" : "lost"}">${won ? "GAINED" : "DROPPED"}</span><span class="m-eng mono">${standard[keys[e.engine]][0]}</span></span><span class="m-q">${esc(q.question_text_after)}</span></button>`);
      }
    }
    return `<div><div class="sec-kicker mono">Since the previous snapshot</div><div class="sec-title-row"><h2>Question movers</h2><button class="ctx-link" data-compare>Compare →</button></div>
      ${!diff ? notice("Comparison unavailable.") : items.slice(0, 3).join("") || '<p class="m-meta">No changes in brand mentions.</p>'}</div>`;
  }

  function trajectory(points, events, days) {
    const newest = points.at(-1);
    const start = Date.parse(newest.run.started_at) - days * 86400000;
    const visible = points.filter(p => Date.parse(p.run.started_at) >= start);
    const controls = `<div class="seg">${[30, 90].map(d => `<button data-days="${d}" aria-pressed="${days === d}" class="${days === d ? "on" : ""}">${d} days</button>`).join("")}</div>`;
    const header = `<div class="plate-head"><div class="plate-title">5-Engine Mention Rate Trajectory</div>${controls}</div>`;
    if (visible.length < 2) return header + "<p>Fewer than two comparable snapshots in this window.</p>";
    const width = Math.max(240, $("trajectory").clientWidth - (innerWidth <= 740 ? 28 : 60));
    const min = Date.parse(visible[0].run.started_at);
    const max = Date.parse(newest.run.started_at);
    const x = stamp => 42 + (width - 76) * (Date.parse(stamp) - min) / (max - min);
    const y = value => 154 - 1.24 * value;
    const line = visible.map(p => `${x(p.run.started_at)},${y(p.value)}`).join(" ");
    const event = events.filter(a => a.status === "done" && Date.parse(a.done_at) >= min && Date.parse(a.done_at) <= max)
      .sort((a, b) => Date.parse(b.done_at) - Date.parse(a.done_at))[0];
    const mark = event ? `<path stroke="var(--accent)" stroke-dasharray="4 4" d="M${x(event.done_at)} 18V155"/><text style="fill:var(--accent-text)" x="${Math.min(width - 155, x(event.done_at))}" y="12">Action completed · ${date(event.done_at)}</text>` : "";
    return header + `<div class="chart-tooltip mono"></div><svg viewBox="0 0 ${width} 185" role="group" aria-label="Mention rate by snapshot">
      <defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".24"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      ${[0, 25, 50, 75, 100].map(v => `<text x="0" y="${y(v) + 4}">${v}%</text><path stroke="var(--line-strong)" stroke-dasharray="3 4" d="M42 ${y(v)}H${width - 34}"/>`).join("")}
      ${mark}<polygon points="42,154 ${line} ${width - 34},154" fill="url(#wash)"/>
      <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="3" pathLength="1" class="curve-line"/>
      ${visible.map((p, i) => {
        const cx = x(p.run.started_at);
        const label = `${date(p.run.started_at)} · ${pct(p.value)} · ${p.hits}/${p.n}`;
        return `<circle class="pt-hit" tabindex="0" aria-label="${label}" cx="${cx}" cy="${y(p.value)}" r="5" stroke="var(--surface)" stroke-width="2" fill="var(--accent)"/>` +
          (i === 0 || i === visible.length - 1 || (cx - x(visible[i - 1].run.started_at) > 75 && cx < width - 110) ? `<text text-anchor="middle" x="${cx}" y="179">${date(p.run.started_at)}</text>` : "");
      }).join("")}</svg>`;
  }

  let chartResize;

  function breakdown(current) {
    const { run, n, value, sources } = current;
    const site = (run.brand_domain || "").toLowerCase().replace(/^www[.]/, "");
    const own = sources.find(s => s.domain === site || s.domain === "www." + site);
    const external = sources.filter(s => s !== own).slice(0, 3);
    return `<section class="split breakdown">
      <div><div class="sec-title-row"><h2>Brand Share</h2><button class="ctx-link" data-route="competitors">Rivals →</button></div>
        <p class="cover-deck">Your brand appeared in ${current.hits} of ${n} valid answers. This snapshot has no measured rival shares.</p>
        ${share(run.brand_name, value, true)}</div>
      <div><div class="sec-title-row"><h2>Top Cited Sources</h2><button class="ctx-link" data-route="sources">Sources →</button></div>
        ${external.map(s => `<div class="comp-row source"><span>${esc(s.domain)}</span><b class="mono">${s.count}</b></div>`).join("")}
        <div class="comp-row source you"><span>${esc(own?.domain || site || "Your domain")}</span><b class="mono">${own?.count ?? "—"}</b></div>
      </div></section>`;
  }

  function display(current, points = [], diff = null, actions = [], problem = "") {
    chartResize?.disconnect();
    const { run, rows, value, hits, n, count, complete, runs } = current;
    const prev = points.at(-2);
    const link = prev ? `/dashboard/tools-p6?brand=${encodeURIComponent(run.brand_id)}&from_run=${encodeURIComponent(prev.run.run_id)}&to_run=${encodeURIComponent(run.run_id)}` : "";
    const deck = `${hits} mentions in ${n} valid answers across ${count} buyer questions. ` +
      (prev ? `${delta(value, prev.value)} vs ${date(prev.run.started_at)}.` : "Missing answers are excluded.");
    panel.innerHTML = `<div class="ctx-bar"><div class="ctx-left mono"><span><i class="pulse"></i>Measured ${date(run.started_at)}</span>
      <span>This snapshot: ${runs} runs · ${rows.slice(0, 5).filter(r => r.n).length} of 5 standard engines measured</span></div>
      <div class="ctx-right">${prev ? `<a href="${link}" class="ctx-link">Compare vs ${date(prev.run.started_at)}</a>` : ""}<button data-route="score" class="ctx-link">Visibility score</button><button data-route="report" class="ctx-link">Full report</button><button class="ctx-link" data-export>Export brief</button></div></div>
      ${heading(run.brand_name, value, deck, [["Mentions", `${hits} / ${n}`], ["Questions", count], ["Domains", current.sources.length]], complete)}
      ${problem ? notice(problem) : ""}
      ${prev ? '<section id="trajectory" class="plate"></section>' : ""}
      <section class="split">
        <div><div class="sec-kicker mono">5 standard engines</div><div class="sec-title-row"><h2>Performance by engine</h2><button class="ctx-link" data-route="questions">AI answers →</button></div>
        ${engineList(rows, prev)}
        ${run.engines.includes("claude") ? `<div class="opt-note"><span>Claude (Optional) · Excluded from the standard rate and run count</span><b>${pct(rows[5].value)} · ${rows[5].hits}/${rows[5].n}</b></div>` : ""}</div>
        ${prev ? movers(diff) : `<div><div class="sec-kicker mono">Baseline</div><div class="sec-title-row"><h2>${complete ? "Track your next change" : "Check engine coverage"}</h2></div><p class="cover-deck">${complete ? "Repeat the same questions with the same engines to compare mentions over time." : "Some engines have no valid answers. Review the report before comparing results."}</p><button class="act-btn" data-route="report">View evidence →</button></div>`}
      </section>
      ${breakdown(current)}
      <div class="sec-kicker mono">Action queue</div><div class="sec-title-row"><h2>Next steps</h2><button class="ctx-link" data-route="inbox">Review drafts →</button></div>
      <div class="actions">${actions.filter(a => a.status !== "done").slice(0, 3).map((a, i) => `<div class="act"><span class="act-n">0${i + 1}</span><div class="act-t">${esc(a.title)}</div><button class="act-btn" data-route="tools-p0">Review action →</button></div>`).join("") ||
        '<div class="act"><span class="act-n">01</span><div class="act-t">Find pages that need a clearer answer</div><button class="act-btn hot" data-route="tools-p1">Page checkup →</button></div>'}</div>`;
    panel.querySelectorAll("[data-compare]").forEach(b => b.onclick = () => location.assign(link));
    if (!prev) return;
    const chart = $("trajectory");
    let days = Date.parse(run.started_at) - Date.parse(prev.run.started_at) > 30 * 86400000 ? 90 : 30;
    const draw = () => { chart.innerHTML = trajectory(points, actions, days); };
    draw();
    let width = chart.clientWidth;
    chartResize = new ResizeObserver(() => {
      requestAnimationFrame(() => {
        if (chart.isConnected && chart.clientWidth && width !== chart.clientWidth) { width = chart.clientWidth; draw(); }
      });
    });
    chartResize.observe(chart);
    chart.onclick = event => {
      if (event.target.dataset.days) {
        days = Number(event.target.dataset.days);
        draw();
        chart.querySelector(".on")?.focus({ preventScroll: true });
      }
    };
    function tip(event) {
      const box = chart.querySelector(".chart-tooltip");
      if (!box) return;
      const point = event.target.closest(".pt-hit");
      box.classList.toggle("show", !!point);
      if (!point) return;
      const rect = point.getBoundingClientRect(), base = chart.getBoundingClientRect();
      box.textContent = point.getAttribute("aria-label");
      const half = box.offsetWidth / 2 + 4;
      box.style.left = `${Math.max(half, Math.min(base.width - half, rect.left - base.left + rect.width / 2))}px`;
      box.style.top = `${rect.top - base.top}px`;
    }
    for (const type of ["pointerover", "focusin", "pointerdown"]) chart.addEventListener(type, tip);
    for (const type of ["pointerleave", "focusout"]) chart.addEventListener(type, () => chart.querySelector(".chart-tooltip")?.classList.remove("show"));
  }

  async function read(path) {
    const response = await __fetchTO(path, { credentials: "same-origin" }, 10000);
    if (!response.ok) throw new Error("Dashboard read failed");
    return response.json();
  }

  const historyPath = "/snapshots/history";

  async function refresh() {
    if (sample || !window.__bsLoaded) return;
    const token = ++generation;
    chartResize?.disconnect();
    const brand = window.__bsCurrentBrand;
    currentBrand = brand?.id;
    const report = reports.find(item => item.brand.id === currentBrand);
    if (!brand) { panel.innerHTML = setup(); return; }
    if (report && brand.audit_only) { panel.innerHTML = diagnosis(report, false); return; }
    const domain = encodeURIComponent(brand.domain);
    const id = encodeURIComponent(currentBrand);
    const load = async run => {
      const detail = latest?.run?.run_id === run.run_id ? latest : await read(`${historyPath}/${encodeURIComponent(run.run_id)}`);
      if (detail.run.brand_id !== brand.id || detail.run.run_id !== run.run_id || !Array.isArray(detail.answers)) {
        throw new Error("Unexpected snapshot");
      }
      if (!latest || latest.run?.run_id === run.run_id) latest = detail;
      return measure(detail);
    };
    let current;
    try {
      const list = await read(`${historyPath}?brand=${id}&limit=50`);
      if (generation !== token) return;
      const runs = list.runs.filter(r =>
        r.brand_id === brand.id &&
        ["complete", "done", "partial"].includes(r.status) &&
        !(r.engines.length === 1 && ["aio", "ai_mode"].includes(r.engines[0]))
      );
      if (!runs.length) {
        panel.innerHTML = report ? diagnosis(report, false) : list.runs.length ? notice("No completed baseline available.") : setup();
        return;
      }
      current = await load(runs[0]);
      if (generation !== token) return;

      display(current);
      if (lastView === "questions") renderAnswersMatrix();
      if (lastView === "competitors") renderRivalsSources();

      if (!current.complete || !current.run.question_set_version || !current.run.mix_version || runs.length < 2) return;
      const times = [current];
      const until = Date.parse(current.run.started_at);
      const [actions, breaks, series] = await Promise.all([
        read(`/impact/actions?brand_domain=${domain}`).catch(() => null),
        read(`/public/breakpoints?from=${new Date(until - 90 * 86400000).toISOString().slice(0, 10)}&to=${current.run.started_at.slice(0, 10)}`),
        read(`/impact/score-series?brand_domain=${domain}`)
      ]);
      const calendar = Array.isArray(breaks) ? breaks : breaks.breakpoints;
      const withheld = new Set(series.points.filter(p => p.evidence_sufficient === false).map(p => p.run_id));
      if (generation !== token || withheld.has(current.run.run_id)) return;
      for (const run of runs.slice(1)) {
        if (
          run.question_set_version !== current.run.question_set_version ||
          run.mix_version !== current.run.mix_version ||
          withheld.has(run.run_id) ||
          until - Date.parse(run.started_at) > 90 * 86400000 ||
          Date.parse(run.started_at) >= Date.parse(times[0].run.started_at) ||
          calendar.some(b => b.date > run.started_at.slice(0, 10) && b.date <= current.run.started_at.slice(0, 10))
        ) break;
        const point = await load(run);
        if (generation !== token || !point.complete || point.signature !== current.signature) break;
        times.unshift(point);
        if (times.length === 2) {
          const query = new URLSearchParams({ brand: brand.id, from_run: run.run_id, to_run: current.run.run_id });
          current.diff = await read(`${historyPath}/diff?${query}`).catch(() => null);
          if (generation !== token) return;
          display(current, times.slice(), current.diff, actions?.actions || []);
        }
      }
      if (generation === token && times.length !== 2) display(current, times, current.diff, actions?.actions || []);
    } catch {
      if (generation !== token) return;
      if (current && !$("trajectory")) display(current, [], null, [], "History unavailable. Showing the current snapshot.");
      else if (current) panel.insertAdjacentHTML("beforeend", notice("Older history unavailable."));
      else panel.innerHTML = (report ? diagnosis(report, false) : "") + notice("Couldn’t load your snapshot.");
    }
  }

  function closeSample() {
    sample = false;
    const startBtn = document.querySelector(".editor.topbar [data-start]");
    if (startBtn) startBtn.disabled = false;
    root.removeAttribute("data-sample-preview");
    refresh();
  }

  function showSample() {
    generation++;
    sample = true;
    root.setAttribute("data-sample-preview", "");
    const startBtn = document.querySelector(".editor.topbar [data-start]");
    if (startBtn) startBtn.disabled = true;
    const paint = () => {
      if (sample) panel.innerHTML = diagnosis({ rep: window.CITMARK_REPORT_FIXTURE.report }, true);
    };
    if (window.CITMARK_REPORT_FIXTURE) return paint();
    const script = document.createElement("script");
    script.src = "/assets/report-v2-fixture.js?v=abfdac1132";
    script.onload = paint;
    script.onerror = () => { if (sample) panel.innerHTML = '<button class="act-btn" data-close>Sample unavailable · Return</button>'; };
    document.head.append(script);
  }

  /* ========================================================================
     Event Delegation
     ======================================================================== */
  document.addEventListener("click", event => {
    const filterBtn = event.target.closest("[data-ed-efilter]");
    if (filterBtn) {
      activeAnswerFilter = filterBtn.dataset.edEfilter;
      renderAnswersMatrix();
      return;
    }

    const qRow = event.target.closest("[data-ed-qkey]");
    if (qRow) {
      const k = qRow.dataset.edQkey;
      expandedQuestionKey = expandedQuestionKey === k ? null : k;
      renderAnswersMatrix();
      return;
    }

    const button = event.target.closest(".editor button");
    if (!button || button.disabled) return;
    if (button.dataset.route) window.go(button.dataset.route === "settings" ? "brand-edit" : button.dataset.route);
    if (button.hasAttribute("data-start") && !sample) {
      if (currentBrand) window.openRunDrawer();
      else window.go("brands-new");
    }
    if (button.hasAttribute("data-sample")) showSample();
    if (button.hasAttribute("data-close")) closeSample();
    if (button.hasAttribute("data-retry")) { latest = null; window.__bsRefresh(); refresh(); }
    if (button.hasAttribute("data-export")) window.print();
    if (button.hasAttribute("data-account")) $("idAvatarBtn")?.click();
    if (button.hasAttribute("data-search")) $("moreBtn")?.click();
  });

  window.addEventListener("dashboard:quota-error", () => {
    if ($("quotaText")) $("quotaText").textContent = "Plan & runs";
  });

  window.addEventListener("dashboard:brand", () => {
    if (currentBrand !== window.__bsCurrentId || !panel.childElementCount) {
      expandedQuestionKey = null;
      refresh();
    }
  });

  window.addEventListener("dashboard:brand-error", () => {
    panel.innerHTML = notice("Couldn’t load your brands.");
  });

  window.addEventListener("dashboard:snapshot", event => {
    const previousId = latest?.run?.run_id;
    latest = event.detail;
    if (latest?.run && Array.isArray(latest.answers)) {
      const detailed = collectDetailedSources(latest.answers);
      const site = (latest.run.brand_domain || window.__bsCurrentBrand?.domain || "").toLowerCase().replace(/^www\./, "");
      const table = $("citationsSnapshot");
      if (table) {
        if (!detailed.length) {
          table.querySelector("tbody").innerHTML = '<tr><td colspan="3">No cited domains in this snapshot.</td></tr>';
        } else {
          table.querySelector("thead").innerHTML = "<tr><th>Cited domain &amp; URL</th><th>Answers citing it</th></tr>";
          table.querySelector("tbody").innerHTML = detailed.map(s => {
            const isOwn = site && (s.domain === site || s.domain === "www." + site);
            return `<tr class="${isOwn ? "ed-own-row" : ""}">
              <td data-label="Domain">${esc(s.domain)}${isOwn ? ' <span class="mono" style="font-size:11px;">· Your site</span>' : ""}${s.sampleUrl ? `<br><span class="mono" style="font-size:11.5px;color:var(--muted);">${esc(s.sampleUrl)}</span>` : ""}</td>
              <td data-label="Answers" class="mono">${s.count}</td>
            </tr>`;
          }).join("");
          if ($("citationsComparison")) $("citationsComparison").hidden = true;
        }
      }
      renderAnswersMatrix();
      renderRivalsSources();
      if (lastView) renderSubhead(lastView, groupForView(lastView));
    }
    if (latest?.run && latest.run.brand_id === currentBrand && previousId !== latest.run.run_id) refresh();
  });

  window.addEventListener("dashboard:reports", event => {
    reports = event.detail.slice().sort((a, b) => String(b.rep.deliveredOn).localeCompare(String(a.rep.deliveredOn)));
    if (reports.some(r => r.brand.id === currentBrand)) refresh();
  });

  document.addEventListener("DOMContentLoaded", () => {
    enhanceToolkitRows();
    organizeQuestionsSecondary();
    organizeRivalsLayout();
    organizeHistoryLayout();
    syncView();
    if ($("inboxBadge")) {
      new MutationObserver(() => requestAnimationFrame(positionDock)).observe($("inboxBadge"), {
        attributes: true, childList: true, characterData: true, subtree: true
      });
    }
  });
})();
