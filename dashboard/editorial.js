(function dashboard(){
  "use strict";
  const root = document.documentElement;
  const $ = id => document.getElementById(id);
  const panel = $("editorial");
  document.querySelector(".main").append($("acctMenu"));
  const dock = document.querySelector(".floating-dock");
  const date = value => new Date(value).toLocaleDateString("en-US", {month:"short", day:"numeric", timeZone:"UTC"});
  const number = value => value.toLocaleString("en-US");
  const pct = value => value == null ? "—" : `${value.toFixed(1)}%`;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const standard = [
    ["ChatGPT","gpt"], ["Perplexity","pplx"], ["Gemini","gem"],
    ["Google AIO / AI Mode","aio"], ["DeepSeek","ds"]
  ];
  const keys = {chatgpt:0, perplexity:1, gemini:2, aio:3, ai_mode:3, deepseek:4, claude:5};
  const groups = {
    overview: {overview:"Overview", score:"Visibility score"},
    questions: {questions:"Questions", report:"Report"},
    competitors: {competitors:"Rivals", sources:"Sources"},
    tools: {inbox:"Drafts", tools:"Toolkit", facts:"Your facts"},
    "tools-p6": {"tools-p6":"History"},
    settings: {settings:"Settings", plan:"Plan", notifications:"Notifications", security:"Security", help:"Help"}
  };
  let sample = false;
  let latest = null;
  let reports = [];
  let generation = 0;
  let currentBrand;
  let lastView;
  function positionDock(){
    const item = dock.querySelector(".on");
    const slider = dock.querySelector(".dock-slider");
    slider.hidden = !item;
    if (!item) return;
    slider.style.width = `${item.offsetWidth}px`;
    slider.style.transform = `translateX(${item.offsetLeft}px)`;
  }
  function syncView(){
    const view = document.querySelector(".view.active")?.id.slice(5);
    if (!view || view === lastView) return;
    lastView = view;
    if (sample && view !== "overview") closeSample();
    const group = Object.keys(groups).find(key => Object.hasOwn(groups[key],view))
      || (view.startsWith("tools-") ? "tools" : "settings");
    for (const button of document.querySelectorAll(".fd-item,.editor .icon-btn[data-route]")){
      const active = button.dataset.route === (group === "tools" ? "inbox" : group);
      button.classList.toggle("on", active);
      if (active) button.setAttribute("aria-current","page");
      else button.removeAttribute("aria-current");
    }
    positionDock();
    const links = $("sectionLinks");
    links.innerHTML = view === "overview" || group === "tools-p6" ? "" :
      Object.entries(groups[group]).map(([route,label]) =>
        `<button data-route="${route}" ${route === view ? 'aria-current="page"' : ""}>${label}</button>`).join("");

    if (view !== "overview") panel.querySelectorAll("audio").forEach(track=>track.pause());
  }
  const viewObserver = new MutationObserver(syncView);
  document.querySelectorAll(".view").forEach(view => viewObserver.observe(view,{attributes:true,attributeFilter:["class"]}));
  const resize = new ResizeObserver(()=>requestAnimationFrame(positionDock));
  resize.observe(dock);
  dock.querySelectorAll("button").forEach(item => resize.observe(item));
  new MutationObserver(() => {root.dataset.theme = root.dataset.cmTheme;})
    .observe(root,{attributes:true,attributeFilter:["data-cm-theme"]});

  window.addEventListener("dashboard:quota", ({detail:d}) => {
    if (d.source !== "live" || !Number.isFinite(d.balance)) return;
    const limit = d.monthly_points;
    const label = $("quotaText");
    label.textContent = `${number(d.balance)} runs available`;
    const bar = label.nextElementSibling;
    bar.hidden = true;
    if (!(limit > 0) || !Array.isArray(d.lots)) return;
    // Packs and one-off credits are separate from the monthly allocation.
    const monthly = d.lots.filter(l => ["tier_monthly","cadence_increment"].includes(l.source));
    const remaining = monthly.reduce((sum,l) => sum + l.units_remaining,0);
    if (!monthly.length || !Number.isFinite(remaining) || remaining > limit || remaining < 0) {
      label.textContent = `Monthly quota · ${number(limit)} runs`;
      return;
    }
    const used = limit - remaining;
    label.textContent = `${number(used)} / ${number(limit)} runs`;
    bar.hidden = false;
    bar.firstElementChild.style.width = `${100 * used / limit}%`;
  });
  function setup(){
    return `<section class="setup-card"><div><div class="cover-eyebrow mono">30-second setup</div>
      <h1>Run your first <span class="serif-em">baseline.</span></h1>
      <p class="cover-deck">Choose a brand and review the questions your buyers ask. See which answers mention you and where you’re missing.</p>
      <button class="btn-run" data-start>${currentBrand ? "Review questions" : "Add a brand"} →</button></div>
      <div><div class="sec-kicker mono">Sample · Read only</div><h2>Explore a sample report</h2>
      <p class="cover-deck">See the engine breakdown, voice briefing and fixes for an example brand.</p>
      <button class="act-btn hot" data-sample>View sample →</button></div></section>`;
  }
  function notice(message){
    return `<div class="notice" role="status">${esc(message)} <button class="act-btn" data-retry>Retry</button></div>`;
  }
  function delta(value,before){
    if (value == null || before == null) return "";
    const change = +(value - before).toFixed(1);
    return `<span class="${change > 0 ? "positive" : change < 0 ? "negative" : ""}">${change > 0 ? "+" : ""}${change} pp</span>`;
  }
  function rate(hits,total){return total > 0 ? hits * 100 / total : null;}
  function engineList(rows,previous){
    return `<div class="eng-list">${standard.map(([name,color],i) => {
      const row = rows[i];
      return `<div class="eng-row" title="${name} · ${row.n ? `${row.hits} mentions in ${row.n} valid answers` : "No valid answers"}">
        <span class="eng-name"><i class="swatch" style="background:var(--e-${color})"></i>${name}</span>
        <div class="e-track"><div class="e-fill" style="background:var(--e-${color});width:${row.value || 0}%;--delay:${i*55}ms"></div></div>
        <span class="e-pct mono">${pct(row.value)}</span><span class="e-cnt mono">${row.n ? `${row.hits}/${row.n}` : "—"}</span>
        <span class="e-d mono">${delta(row.value,previous?.rows[i].value)}</span></div>`;
    }).join("")}</div>`;
  }
  function sourceList(sources){
    return `<div><div class="sec-kicker mono">Top cited sources</div>${sources.slice(0,3).map(item =>
      `<div class="comp-row source"><span>${esc(item.domain)}</span><b class="mono">${esc(item.count)}</b></div>`).join("") ||
      '<p class="m-meta">No source domains recorded.</p>'}</div>`;
  }
  function share(name,value,you=false){
    return `<div class="comp-row ${you ? "you" : ""}"><span>${esc(name)}</span><div class="c-track"><div class="c-fill ${you ? "you" : ""}" style="--delay:150ms;width:${value || 0}%"></div></div><b class="mono">${pct(value)}</b></div>`;
  }
  function heading(brand,value,deck,kpis,complete){
    return `<section class="cover"><div><div class="cover-eyebrow mono">${complete ? "5-Engine Mention Rate" : "Mention rate · Partial coverage"} · Baseline report</div>
      <h1>${esc(brand)} ${value == null ? "has no valid answers yet." : `is named in <span class="serif-em">${pct(value)}</span> of buyer answers.`}</h1>
      <p class="cover-deck">${deck}</p></div><div class="cover-kpis">${kpis.map(([key,val]) =>
        `<div><div class="ck-label mono">${key}</div><div class="ck-val">${esc(val)}</div></div>`).join("")}</div></section>`;
  }
  function diagnosis({rep,orderId,voucher},preview){
    const url = preview ? "/sample-report/" : "/report/?order_id="+encodeURIComponent(orderId || "");
    const rows = standard.map(([name]) => {
      const data = rep.ci?.byEngine?.[name];
      const seats = (rep.questions || []).map(q => q.seats?.[name]).filter(Boolean);
      const hits = data?.k ?? seats.reduce((n,s) => n + s.named,0);
      const n = data?.n ?? seats.reduce((n,s) => n + s.valid,0);
      return {hits,n,value:rate(hits,n)};
    });
    const value = rate(rep.namedCount,rep.validCount);
    const tracks = rep.voice?.tracks;
    const audio = ["en","zh"].filter(lang => /^(https:\/\/|\/(?!\/))/.test(tracks?.[lang]?.url || ""));
    const questions = rep.questions || [];
    const rival = rate(questions.reduce((t,q)=>t+q.rivalNamed,0),questions.reduce((t,q)=>t+q.rivalValid,0));
    const credit = voucher?.status === "active" && voucher.amountOff === 29 && (!voucher.currency || voucher.currency === "USD");
    return `<section class="baseline">
      <div class="ctx-bar ${preview ? "sample-close" : ""}"><div class="ctx-left mono">${preview ? '<strong class="sample-marker">SAMPLE · Read only</strong>' : "Deep diagnosis"} · ${esc(rep.deliveredOn)}</div>
      <div class="ctx-right"><a class="ctx-link" href="${url}">Open ${preview ? "sample" : "full"} report →</a>${preview ? '<button class="act-btn" data-close>Exit sample</button>' : ""}</div></div>
      ${credit ? `<div class="credit-banner"><span><strong>$29 diagnosis credit</strong> · Apply once toward Growth${Number.isFinite(voucher.daysLeft) ? ` · ${voucher.daysLeft} days left` : ""}</span><a class="credit-cta" href="${url}">Apply credit →</a></div>` : ""}
      ${heading(rep.brand,value,`${esc(rep.namedCount)} mentions in ${esc(rep.validCount)} valid answers. Missing answers are excluded.`,[["Questions",questions.length],["Valid answers",rep.validCount],["Fully absent",rep.absentCount ?? "—"]],rows.every(row=>row.n))}
      <div class="plate"><div class="sec-kicker mono">Voice briefing</div><h2>Listen to the findings</h2>
      ${audio.map(lang=>`<div><span class="m-meta">${lang === "en" ? "English" : "Chinese"}</span><audio controls aria-label="${lang} voice briefing" preload="metadata" src="${esc(tracks[lang].url)}"></audio></div>`).join("") || '<p class="m-meta">No audio available. Open the report for written findings.</p>'}</div>
      <div class="split"><div><div class="sec-title-row"><h2>Performance by engine</h2></div>${engineList(rows)}
      <div class="sec-kicker mono">Brand share</div>${rep.rival && rival != null ? share(rep.rival,rival) : ""}${share(rep.brand,value,true)}</div>
      <div><div class="sec-title-row"><h2>What to fix first</h2></div><div class="actions">${(rep.fixes || []).slice(0,3).map((fix,i) =>
        `<div class="act"><span class="act-n">0${i+1}</span><div><div class="act-t">${esc(fix.title)}</div><div class="act-d">${esc(fix.body)}</div></div></div>`).join("") || '<p class="m-meta">No fixes supplied.</p>'}</div>
      ${sourceList(rep.sources?.topDomains || [])}</div></div></section>`;
  }

  // Every plotted value uses the same denominator as the headline.
  // The history index has no counts. Reuse measured answers, never infer runs from plan size.
  window.dashboardCounts = new Map();
  window.recordStandardCounts = ({run,answers})=>{
    if (!run?.run_id || !Array.isArray(answers)) return;
    const count = answers.filter(a=>Number.isInteger(keys[a.engine]) && keys[a.engine]<5).length;
    if (window.dashboardCounts.get(run.run_id)===count) return;
    window.dashboardCounts.set(run.run_id,count);
    window.dispatchEvent(new Event("dashboard:counts"));
  };
  function measure(detail){
    window.recordStandardCounts(detail);
    const {run, answers} = detail;
    const rows = Array.from({length:6},()=>({hits:0,n:0}));
    const domains = new Map();
    const coverage = [];
    const questions = new Set();
    let runs = 0;
    for (const a of answers){
      const i = keys[a.engine];
      if (!Number.isInteger(i)) continue;
      if (i < 5) runs++;
      if (a.status !== "ok" || typeof a.summary?.brand_mentioned !== "boolean") continue;
      rows[i].n++;
      if (a.summary.brand_mentioned) rows[i].hits++;
      if (i === 5) continue;
      coverage.push(JSON.stringify([a.slot,a.question_text,a.engine]));
      questions.add(a.slot);
      for (const host of new Set(a.summary.citation_hostnames || [])) domains.set(host,(domains.get(host)||0)+1);
    }
    for (const row of rows) row.value = rate(row.hits,row.n);
    const hits = rows.slice(0,5).reduce((sum,r)=>sum+r.hits,0);
    const sources = [...domains].map(([domain,count])=>({domain,count})).sort((a,b)=>b.count-a.count);
    const complete = rows.slice(0,5).every(r=>r.n>0);
    return {run,rows,hits,runs,n:coverage.length,value:rate(hits,coverage.length),complete,
      signature:JSON.stringify([run.question_set_version,run.mix_version,coverage.sort()]),
      count:questions.size,sources};
  }
  function movers(diff){
    const items = [];
    for (const q of diff?.questions || []){
      if (q.question_text_changed) continue;
      for (const e of q.engines || []){
        if (!standard[keys[e.engine]] || !e.mention_flip || e.before?.status !== "ok" || e.after?.status !== "ok") continue;
        if (typeof e.before.brand_mentioned !== "boolean" || typeof e.after.brand_mentioned !== "boolean") continue;
        const won = e.after.brand_mentioned;
        items.push(`<button class="mover" data-compare><span class="mover-top"><span class="m-tag mono ${won?"won":"lost"}">${won?"GAINED":"DROPPED"}</span><span class="m-eng mono">${standard[keys[e.engine]][0]}</span></span><span class="m-q">${esc(q.question_text_after)}</span></button>`);
      }
    }
    return `<div><div class="sec-kicker mono">Since the previous snapshot</div><div class="sec-title-row"><h2>Question movers</h2><button class="ctx-link" data-compare>Compare →</button></div>
      ${!diff ? notice("Comparison unavailable.") : items.slice(0,3).join("") || '<p class="m-meta">No changes in brand mentions.</p>'}</div>`;
  }
  function trajectory(points,events,days){
    const newest = points.at(-1);
    const start = Date.parse(newest.run.started_at)-days*86400000;
    const visible = points.filter(p=>Date.parse(p.run.started_at)>=start);
    const controls = `<div class="seg">${[30,90].map(d=>`<button data-days="${d}" aria-pressed="${days===d}" class="${days===d?"on":""}">${d} days</button>`).join("")}</div>`;
    const header = `<div class="plate-head"><div class="plate-title">5-Engine Mention Rate Trajectory</div>${controls}</div>`;
    if (visible.length<2) return header+'<p>Fewer than two comparable snapshots in this window.</p>';
    const width = Math.max(240,$("trajectory").clientWidth - (innerWidth<=740 ? 28 : 60));
    const min = Date.parse(visible[0].run.started_at);
    const max = Date.parse(newest.run.started_at);
    const x = stamp=>42 + (width-76)*(Date.parse(stamp)-min)/(max-min);
    const y = value=>154-1.24*value;
    const line = visible.map(p=>`${x(p.run.started_at)},${y(p.value)}`).join(" ");
    const event = events.filter(a=>a.status==="done" && Date.parse(a.done_at)>=min && Date.parse(a.done_at)<=max)
      .sort((a,b)=>Date.parse(b.done_at)-Date.parse(a.done_at))[0];
    const mark = event ? `<path stroke="var(--accent)" stroke-dasharray="4 4" d="M${x(event.done_at)} 18V155"/><text style="fill:var(--accent-text)" x="${Math.min(width-155,x(event.done_at))}" y="12">Action completed · ${date(event.done_at)}</text>` : "";
    return header+`<div class="chart-tooltip mono"></div><svg viewBox="0 0 ${width} 185" role="group" aria-label="Mention rate by snapshot">
      <defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".24"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      ${[0,25,50,75,100].map(v=>`<text x="0" y="${y(v)+4}">${v}%</text><path stroke="var(--line-strong)" stroke-dasharray="3 4" d="M42 ${y(v)}H${width-34}"/>`).join("")}
      ${mark}<polygon points="42,154 ${line} ${width-34},154" fill="url(#wash)"/>
      <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="3" pathLength="1" class="curve-line"/>
      ${visible.map((p,i)=>{
        const cx = x(p.run.started_at);
        const label = `${date(p.run.started_at)} · ${pct(p.value)} · ${p.hits}/${p.n}`;
        return `<circle class="pt-hit" tabindex="0" aria-label="${label}" cx="${cx}" cy="${y(p.value)}" r="5" stroke="var(--surface)" stroke-width="2" fill="var(--accent)"/>`+
          (i===0 || i===visible.length-1 || (cx-x(visible[i-1].run.started_at)>75 && cx<width-110) ? `<text text-anchor="middle" x="${cx}" y="179">${date(p.run.started_at)}</text>` : "");
      }).join("")}</svg>`;
  }
  let chartResize;
  function breakdown(current){
    const {run,n,value,sources} = current;
    const site = (run.brand_domain || "").toLowerCase().replace(/^www[.]/,"");
    const own = sources.find(s => s.domain === site || s.domain === "www."+site);
    const external = sources.filter(s => s !== own).slice(0,3);
    return `<section class="split breakdown">
      <div><div class="sec-title-row"><h2>Brand Share</h2><button class="ctx-link" data-route="competitors">Rivals →</button></div>
        <p class="cover-deck">Your brand appeared in ${current.hits} of ${n} valid answers. This snapshot has no measured rival shares.</p>
        ${share(run.brand_name,value,true)}</div>
      <div><div class="sec-title-row"><h2>Top Cited Sources</h2><button class="ctx-link" data-route="sources">Sources →</button></div>
        ${external.map(s=>`<div class="comp-row source"><span>${esc(s.domain)}</span><b class="mono">${s.count}</b></div>`).join("")}
        <div class="comp-row source you"><span>${esc(own?.domain || site || "Your domain")}</span><b class="mono">${own?.count ?? "—"}</b></div>
      </div></section>`;
  }
  function display(current,points=[],diff=null,actions=[],problem=""){
    chartResize?.disconnect();
    const {run,rows,value,hits,n,count,complete,runs} = current;
    const prev = points.at(-2);
    const link = prev ? `/dashboard/tools-p6?brand=${encodeURIComponent(run.brand_id)}&from_run=${encodeURIComponent(prev.run.run_id)}&to_run=${encodeURIComponent(run.run_id)}` : "";
    const deck = `${hits} mentions in ${n} valid answers across ${count} buyer questions. `+
      (prev ? `${delta(value,prev.value)} vs ${date(prev.run.started_at)}.` : "Missing answers are excluded.");
    panel.innerHTML = `<div class="ctx-bar"><div class="ctx-left mono"><span><i class="pulse"></i>Measured ${date(run.started_at)}</span>
      <span>This snapshot: ${runs} runs · ${rows.slice(0,5).filter(r=>r.n).length} of 5 standard engines measured</span></div>
      <div class="ctx-right">${prev ? `<a href="${link}" class="ctx-link">Compare vs ${date(prev.run.started_at)}</a>`:""}<button data-route="score" class="ctx-link">Visibility score</button><button data-route="report" class="ctx-link">Full report</button><button class="ctx-link" data-export>Export brief</button></div></div>
      ${heading(run.brand_name,value,deck,[["Mentions",`${hits} / ${n}`],["Questions",count],["Domains",current.sources.length]],complete)}
      ${problem ? notice(problem) : ""}
      ${prev ? '<section id="trajectory" class="plate"></section>' : ""}
      <section class="split">
        <div><div class="sec-kicker mono">5 standard engines</div><div class="sec-title-row"><h2>Performance by engine</h2><button class="ctx-link" data-route="questions">AI answers →</button></div>
        ${engineList(rows,prev)}
        ${run.engines.includes("claude") ? `<div class="opt-note"><span>Claude (Optional) · Excluded from the standard rate and run count</span><b>${pct(rows[5].value)} · ${rows[5].hits}/${rows[5].n}</b></div>`:""}</div>
        ${prev ? movers(diff) : `<div><div class="sec-kicker mono">Baseline</div><div class="sec-title-row"><h2>${complete ? "Track your next change" : "Check engine coverage"}</h2></div><p class="cover-deck">${complete ? "Repeat the same questions with the same engines to compare mentions over time." : "Some engines have no valid answers. Review the report before comparing results."}</p><button class="act-btn" data-route="report">View evidence →</button></div>`}
      </section>
      ${breakdown(current)}
      <div class="sec-kicker mono">Action queue</div><div class="sec-title-row"><h2>Next steps</h2><button class="ctx-link" data-route="inbox">Review drafts →</button></div>
      <div class="actions">${actions.filter(a=>a.status!=="done").slice(0,3).map((a,i)=>`<div class="act"><span class="act-n">0${i+1}</span><div class="act-t">${esc(a.title)}</div><button class="act-btn" data-route="tools-p0">Review action →</button></div>`).join("") ||
        '<div class="act"><span class="act-n">01</span><div class="act-t">Find pages that need a clearer answer</div><button class="act-btn hot" data-route="tools-p1">Page checkup →</button></div>'}</div>`;
    panel.querySelectorAll("[data-compare]").forEach(b=>b.onclick=()=>location.assign(link));
    if (!prev) return;
    const chart = $("trajectory");
    let days = Date.parse(run.started_at)-Date.parse(prev.run.started_at)>30*86400000 ? 90 : 30;
    const draw = ()=>{chart.innerHTML = trajectory(points,actions,days);};
    draw();
    let width = chart.clientWidth;
    chartResize = new ResizeObserver(()=>{
      requestAnimationFrame(()=>{
        if (chart.isConnected && chart.clientWidth && width!==chart.clientWidth){width=chart.clientWidth;draw();}
      });
    });
    chartResize.observe(chart);
    chart.onclick = event=>{
      if (event.target.dataset.days){days=Number(event.target.dataset.days);draw();chart.querySelector(".on").focus({preventScroll:true});}
    };
    function tip(event){
      const box = chart.querySelector(".chart-tooltip");
      const point = event.target.closest(".pt-hit");
      box.classList.toggle("show",!!point);
      if (!point) return;
      const rect = point.getBoundingClientRect(), base = chart.getBoundingClientRect();
      box.textContent = point.getAttribute("aria-label");
      const half = box.offsetWidth/2+4;
      box.style.left = `${Math.max(half,Math.min(base.width-half,rect.left-base.left+rect.width/2))}px`;
      box.style.top = `${rect.top-base.top}px`;
    }
    for (const type of ["pointerover","focusin","pointerdown"]) chart.addEventListener(type,tip);
    for (const type of ["pointerleave","focusout"]) chart.addEventListener(type,()=>chart.querySelector(".chart-tooltip").classList.remove("show"));
  }
  async function read(path){
    const response = await __fetchTO(path,{credentials:"same-origin"},10000);
    if (!response.ok) throw new Error("Dashboard read failed");
    return response.json();
  }
  const historyPath = "/snapshots/history";
  async function refresh(){
    if (sample || !window.__bsLoaded) return;
    const token = ++generation;
    chartResize?.disconnect();
    const brand = window.__bsCurrentBrand;
    currentBrand = brand?.id;
    const report = reports.find(item=>item.brand.id===currentBrand);
    if (!brand){panel.innerHTML = setup();return;}
    if (report && brand.audit_only){panel.innerHTML=diagnosis(report,false);return;}
    const domain = encodeURIComponent(brand.domain);
    const id = encodeURIComponent(currentBrand);
    const load = async run=>{
      const detail = latest?.run?.run_id===run.run_id ? latest : await read(`${historyPath}/${encodeURIComponent(run.run_id)}`);
      if (detail.run.brand_id!==brand.id || detail.run.run_id!==run.run_id || !Array.isArray(detail.answers)) throw new Error("Unexpected snapshot");
      return measure(detail);
    };
    let current;
    try {
      const list = await read(`${historyPath}?brand=${id}&limit=50`);
      if (generation!==token) return;
      const runs = list.runs.filter(r=>r.brand_id===brand.id && ["complete","done","partial"].includes(r.status) &&
        !(r.engines.length===1 && ["aio","ai_mode"].includes(r.engines[0])));
      if (!runs.length){
        panel.innerHTML=report ? diagnosis(report,false) : list.runs.length ? notice("No completed baseline available.") : setup();
        return;
      }
      current=await load(runs[0]);
      if (generation!==token) return;

      display(current);
      if (!current.complete || !current.run.question_set_version || !current.run.mix_version || runs.length<2) return;
      const times = [current];
      const until = Date.parse(current.run.started_at);
      const [actions,breaks,series] = await Promise.all([
        read(`/impact/actions?brand_domain=${domain}`).catch(()=>null),
        read(`/public/breakpoints?from=${new Date(until-90*86400000).toISOString().slice(0,10)}&to=${current.run.started_at.slice(0,10)}`),
        read(`/impact/score-series?brand_domain=${domain}`)
      ]);
      const calendar = Array.isArray(breaks) ? breaks : breaks.breakpoints;
      const withheld = new Set(series.points.filter(p=>p.evidence_sufficient===false).map(p=>p.run_id));
      if (generation!==token || withheld.has(current.run.run_id)) return;
      // History is permission-filtered. Never use the impact score as a mention rate.
      for (const run of runs.slice(1)){
        if (run.question_set_version!==current.run.question_set_version || run.mix_version!==current.run.mix_version ||
            withheld.has(run.run_id) || until-Date.parse(run.started_at)>90*86400000 ||
            Date.parse(run.started_at)>=Date.parse(times[0].run.started_at) ||
            calendar.some(b=>b.date>run.started_at.slice(0,10) && b.date<=current.run.started_at.slice(0,10))) break;
        const point=await load(run);
        if (generation!==token || !point.complete || point.signature!==current.signature) break;
        times.unshift(point);
        if (times.length===2){
            const query = new URLSearchParams({brand:brand.id,from_run:run.run_id,to_run:current.run.run_id});
            current.diff=await read(`${historyPath}/diff?${query}`).catch(()=>null);
          if (generation!==token) return;
          display(current,times.slice(),current.diff,actions?.actions || []);
        }
      }
      if (generation===token && times.length!==2) display(current,times,current.diff,actions?.actions || []);
    } catch {
      if (generation!==token) return;
      if (current && !$("trajectory")) display(current,[],null,[],"History unavailable. Showing the current snapshot.");
      else if (current) panel.insertAdjacentHTML("beforeend",notice("Older history unavailable."));
      else panel.innerHTML = (report ? diagnosis(report,false) : "")+notice("Couldn’t load your snapshot.");
    }
  }
  function closeSample(){
    sample=false;
    document.querySelector(".editor.topbar [data-start]").disabled=false;
    root.removeAttribute("data-sample-preview");
    refresh();
  }
  function showSample(){
    generation++;
    sample=true;
    root.setAttribute("data-sample-preview","");
    document.querySelector(".editor.topbar [data-start]").disabled=true;
    const paint=()=>{
      if (sample) panel.innerHTML=diagnosis({rep:window.CITMARK_REPORT_FIXTURE.report},true);
    };
    if (window.CITMARK_REPORT_FIXTURE) return paint();
    const script=document.createElement("script");
    script.src="/assets/report-v2-fixture.js?v=abfdac1132";
    script.onload=paint;
    script.onerror=()=>{if(sample) panel.innerHTML='<button class="act-btn" data-close>Sample unavailable · Return</button>';};
    document.head.append(script);
  }
  document.addEventListener("click",event=>{
    const button=event.target.closest(".editor button");
    if (!button) return;
    if (button.dataset.route) window.go(button.dataset.route);
    if (button.hasAttribute("data-start") && !sample){
      if (currentBrand) window.openRunDrawer();
      else window.go("brands-new");
    }
    if (button.hasAttribute("data-sample")) showSample();
    if (button.hasAttribute("data-close")) closeSample();
    if (button.hasAttribute("data-retry")) {latest=null;window.__bsRefresh();refresh();}
    if (button.hasAttribute("data-export")) window.print();
    if (button.hasAttribute("data-account")) $("idAvatarBtn").click();
    if (button.hasAttribute("data-search")) $("moreBtn").click();
  });
  window.addEventListener("dashboard:quota-error",()=>{$("quotaText").textContent="Plan & runs";});
  window.addEventListener("dashboard:brand",()=>{
    if (currentBrand!==window.__bsCurrentId || !panel.childElementCount) refresh();
  });
  window.addEventListener("dashboard:brand-error",()=>{panel.innerHTML=notice("Couldn’t load your brands.");});
  window.addEventListener("dashboard:snapshot",event=>{
    const previousId=latest?.run?.run_id;
    latest=event.detail;
    if (latest?.run && Array.isArray(latest.answers)) {
      const sources = measure(latest).sources;
      const table = $("citationsSnapshot");
      if (!sources.length) {
        table.querySelector("tbody").innerHTML='<tr><td colspan="3">No cited domains in this snapshot.</td></tr>';
      } else {
        table.querySelector("thead").innerHTML = "<tr><th>Cited domain</th><th>Answers citing it</th></tr>";
        table.querySelector("tbody").innerHTML = sources.slice(0,3).map(s=>
          `<tr><td data-label="Domain">${esc(s.domain)}</td><td data-label="Answers">${s.count}</td></tr>`).join("");
        $("citationsComparison").hidden=true;
      }
    }
    if (latest?.run && latest.run.brand_id===currentBrand && previousId!==latest.run.run_id) refresh();
  });
  window.addEventListener("dashboard:reports",event=>{
    reports=event.detail.slice().sort((a,b)=>String(b.rep.deliveredOn).localeCompare(String(a.rep.deliveredOn)));
    if (reports.some(r=>r.brand.id===currentBrand)) refresh();
  });
  document.addEventListener("DOMContentLoaded",syncView);
})();
