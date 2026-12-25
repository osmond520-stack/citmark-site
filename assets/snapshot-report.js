/* Authenticated, pinned subscription snapshot report. Read-only projection of
   the exact history response; no sample data, diagnosis or sharing dependencies. */
(() => {
  "use strict";
  const E = [["chatgpt","ChatGPT","#74a88e"],["perplexity","Perplexity","#6e97b8"],["gemini","Gemini","#9c8cc4"],["ai_mode","Google AI Mode","#c89b63"],["bing_aimode","Bing AI Mode","#c86d5b"]];
  const LEGACY = ["deepseek","DeepSeek","#c86d5b"];
  const ADD = {claude:"Claude Haiku",grok_web:"Grok",deepseek:"DeepSeek",meta_ai:"Meta AI"};
  const esc = x => String(x ?? "").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
  const list = x => Array.isArray(x)?x:[];
  const count = x => Number.isSafeInteger(x)&&x>=0;
  const fmt = x => count(x)?x.toLocaleString("en-US"):"—";
  const pct = x => Number.isFinite(x)?x.toFixed(1)+"%":"—";
  const rate = (h,n)=>count(h)&&count(n)&&h<=n&&n>0?h*100/n:null;
  const date = (x,year=false) => Number.isFinite(Date.parse(x))?new Date(x).toLocaleDateString("en-US",{month:"short",day:"numeric",...(year?{year:"numeric"}:{}),timeZone:"UTC"}):"Date unavailable";
  const valid = a => a?.status==="ok"&&typeof a.summary?.brand_mentioned==="boolean";
  const returned = a=>a?.status==="ok";
  const sameId=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
  const key = q=>q.slot!=null?"slot:"+q.slot:q.id!=null?"id:"+q.id:"";
  const akey = a=>a.slot!=null?"slot:"+a.slot:a.question_id!=null?"id:"+a.question_id:"";
  const safeUrl = x=>{try{const u=new URL(x,location.origin);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password?u.href:""}catch{return ""}};
  const attr = x=>esc(x);
  const button=(label,act,val="",primary=false)=>`<button type="button" class="sr-btn${primary?" sr-primary":""}" data-act="${act}" data-val="${attr(val)}">${esc(label)}</button>`;
  const anchor=(label,href,cls="sr-link")=>`<a class="${cls}" href="${attr(href)}">${esc(label)}</a>`;
  const heading=(no,title,description="",link="")=>`<div class="sr-section-head"><div><div class="sr-kicker">${esc(no)}</div><h2>${esc(title)}</h2>${description?`<p>${esc(description)}</p>`:""}</div>${link}</div>`;
  function recordSet(m) {
    const r=m?.run||{},doc=m?.snapshotReportCore||{};
    const all=list(m?.overviewAnswers).filter(a=>a&&typeof a.engine==="string");
    const selected=list(r.engines);
    const historical=String(r.started_at||"").slice(0,10)<"2026-12-18"&&selected.includes("deepseek")&&!selected.includes("bing_aimode");
    const standard=historical?[...E.slice(0,4),LEGACY]:E;
    const ids=new Set([...standard.map(x=>x[0]),"aio"]);
    const answers=all.filter(a=>ids.has(a.engine)),validRows=answers.filter(valid);
    const byEngine=new Map(standard.map(([id,name,color])=>{
      const rows=answers.filter(a=>a.engine===id),v=rows.filter(valid);
      return [id,{id,name,color,observed:rows.length>0,rows,returned:rows.filter(returned).length,n:v.length,h:v.filter(a=>a.summary.brand_mentioned).length}];
    }));
    const aio=answers.filter(a=>a.engine==="aio"),av=aio.filter(valid);
    const ao=m?.aioRun,app=count(ao?.appeared)&&count(ao?.planned)&&ao.appeared<=ao.planned?ao.appeared:null;
    const aioKnown=app!=null?app===av.length:aio.length>0&&aio.filter(returned).length===av.length;
    const n=validRows.length,h=validRows.filter(a=>a.summary.brand_mentioned).length;
    // The current history endpoint may contain only AIO, not its AI Mode sibling.
    // Only issue a single-snapshot headline with the actual five main legs, not
    // a heuristic sibling or the 5-run window numbers.
    const missing=[...byEngine.values()].filter(x=>!x.observed).map(x=>x.name);
    const thin=[...byEngine.values()].filter(x=>x.observed&&x.n<20).map(x=>x.name);
    const complete=missing.length===0&&thin.length===0&&aioKnown;
    const questions=new Map();
    for(const q of [...list(doc.questions),...list(m?.questions)]){
      let id=key(q);if(!id)continue;const alias=[...questions].find(([,v])=>q.id!=null&&sameId(v.id,q.id));if(alias)id=alias[0];const prev=questions.get(id);
      const text=q.text||q.question_text||prev?.text||"Question wording unavailable";
      questions.set(id,{id:q.id??prev?.id,slot:q.slot??prev?.slot,text,rows:prev?.rows||[]});
    }
    for(const a of answers){
      let id=akey(a);
      if(!id)continue;const alias=[...questions].find(([,q])=>a.question_id!=null&&sameId(q.id,a.question_id));if(alias)id=alias[0];
      if(!questions.has(id))questions.set(id,{id:a.question_id,slot:a.slot,text:a.question_text||"Question wording unavailable",rows:[]});
      const q=questions.get(id);if(q.text==="Question wording unavailable"&&a.question_text)q.text=a.question_text;q.rows.push(a);
    }
    // A question with returned-only optional answers is not added to the standard pool.
    const qs=[...questions.values()].map(q=>{const v=q.rows.filter(valid);return {...q,n:v.length,h:v.filter(a=>a.summary.brand_mentioned).length}});
    const qCount=count(doc.questionCount)&&doc.questionCount>0?doc.questionCount:count(r.question_count)&&r.question_count>0?r.question_count:null;
    const rounds=count(doc.rounds)&&doc.rounds>0?doc.rounds:count(r.rounds)&&r.rounds>0?r.rounds:null;
    const primary=[...byEngine.values()].reduce((a,b)=>a+b.returned,0);
    const rec=m?.run?.rec,knownIds=new Set(answers.filter(returned).map(a=>a.engine));
    let classified=0,recommended=0,only=0,not=0;
    if(rec?.state==="done"&&rec.by_engine){
      for(const id of knownIds){
        const x=rec.by_engine[id],base=answers.filter(a=>a.engine===id&&returned(a)).length;
        if(!x||![x.n,x.k,x.mentioned_only_k].every(count)||x.k+x.mentioned_only_k>x.n||x.n>base)continue;
        classified+=x.n;recommended+=x.k;only+=x.mentioned_only_k;not+=x.n-x.k-x.mentioned_only_k;
      }
    }
    const back=answers.filter(returned).length;
    const optional=Object.keys(ADD).filter(id=>!ids.has(id)).flatMap(id=>{
      const v=all.filter(a=>a.engine===id&&valid(a));return v.length?[{name:ADD[id],n:v.length,h:v.filter(a=>a.summary.brand_mentioned).length}]:[];
    });
    return {r,doc,standard,byEngine,answers,qs,qCount,rounds,app,plannedAio:app!=null?ao.planned:null,aioReturned:aio.filter(returned).length,aioN:av.length,aioHits:av.filter(a=>a.summary.brand_mentioned).length,aioKnown,primary,back,missing,thin,n,h,headline:complete?rate(h,n):null,historical,classified,recommended,only,not,optional};
  }
  // Question coverage counts only questions with at least one actual
  // valid mention judgment, never the planned question inventory.
  function questionCoverage(s,brandName){
    const measured=s.qs.filter(q=>q.n>0).length, mentioned=s.qs.filter(q=>q.n>0&&q.h>0).length;
    const full=s.qCount!==null&&measured===s.qCount;
    const title=measured===0?"No measured buyer questions in this snapshot.":full?
      `${brandName} appeared in available answers to ${fmt(mentioned)} of ${fmt(s.qCount)} buyer questions.`:
      `${brandName} appeared in available answers to ${fmt(mentioned)} of ${fmt(measured)} measured buyer questions.`;
    const detail=s.qCount!==null&&measured<s.qCount?(measured===0?
      `${fmt(s.qCount)} buyer questions were planned; no valid question measurements are available.`:
      `${fmt(measured)} of ${fmt(s.qCount)} planned buyer questions have valid answers.`):"";
    return {title,detail,full};
  }
  const answerBasis=(s,brief=false)=>s.n===0?"No valid answers available for this snapshot.":
    `${fmt(s.h)} ${s.h===1?"mention":"mentions"} in ${fmt(s.n)} ${brief||s.headline===null?"available ":""}valid ${s.n===1?"answer":"answers"}`;
  function windowValue(point,id=null){
    if(!point||point.gap)return null;
    const w=point.window, v=id===null?w?.headline:id==="ai_mode"?w?.google?.aimode:w?.legs?.[id];
    if(!v||!count(v.hits)||!count(v.returned)||v.hits>v.returned||!Number.isFinite(v.rate)||v.rate<0||v.rate>100)return null;
    if(id===null?v.point_ok!==true:v.returned<20)return null;
    const r=rate(v.hits,v.returned);
    return r!==null&&Math.abs(r-v.rate)<=0.11?{rate:r,h:v.hits,n:v.returned}:null;
  }
  function plot(points,id,split){
    const small=id!==null,W=small?148:560,H=small?44:218,left=small?5:38,right=small?5:14,top=small?4:28,bottom=small?4:27,aw=W-left-right,ah=H-top-bottom;
    const x=i=>left+(points.length===1?aw/2:i*aw/Math.max(1,points.length-1)),y=v=>top+(100-v)/100*ah;
    const ps=points.map((p,i)=>({p,i,v:windowValue(p,id)}));
    const segments=[];let breaks="";
    for(let i=0;i<ps.length;i++){
      const q=ps[i],prev=ps[i-1];
      if(i&&split(prev.p,q.p)&&!small){
        const mid=(x(i-1)+x(i))/2;
        breaks+=`<line x1="${mid}" x2="${mid}" y1="${top}" y2="${y(0)}" stroke="var(--cm-line-strong)" stroke-dasharray="3 4"/>`;
      }
      if(!q.v)continue;
      if(prev?.v&&!split(prev.p,q.p))segments.at(-1)?.push(q);else segments.push([q]);
    }
    const color=id===null?"var(--cm-accent)":E.find(e=>e[0]===id)?.[2]||"#9c8cc4";
    const grid=(small?[0,50,100]:[0,25,50,75,100]).map(v=>`<line x1="${left}" x2="${W-right}" y1="${y(v)}" y2="${y(v)}" stroke="var(--cm-line)" stroke-dasharray="3 5"/>${small?"":`<text x="3" y="${y(v)+4}">${v}%</text>`}`).join("");
    const areas=small?"":segments.filter(a=>a.length>=2).map(a=>`<polygon fill="url(#sr-wash)" points="${x(a[0].i)},${y(0)} ${a.map(q=>x(q.i)+","+y(q.v.rate)).join(" ")} ${x(a.at(-1).i)},${y(0)}"/>`).join("");
    const lines=segments.filter(a=>a.length>=2).map(a=>`<polyline data-sr-segment points="${a.map(q=>x(q.i)+","+y(q.v.rate)).join(" ")}" fill="none" stroke="${color}" stroke-width="${small?1.7:3}" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`).join("");
    const dots=ps.filter(q=>q.v).map(q=>`<circle data-sr-point data-run="${attr(q.p.run.run_id)}" cx="${x(q.i)}" cy="${y(q.v.rate)}" r="${small?2:4}" fill="${color}"><title>${esc(date(q.p.run.started_at))} · ${pct(q.v.rate)} · ${fmt(q.v.h)}/${fmt(q.v.n)}</title></circle>`).join("");
    const step=Math.max(1,Math.ceil((points.length-1)/4));
    const dates=small?"":ps.filter(q=>q.i===0||q.i===points.length-1||(q.i%step===0&&points.length-1-q.i>=step)).map(q=>`<text x="${x(q.i)}" y="${H-7}" text-anchor="${q.i===0&&points.length>1?"start":q.i===points.length-1&&points.length>1?"end":"middle"}">${esc(date(q.p.run.started_at))}</text>`).join("");
    return `<svg class="${small?"sr-spark":"sr-plot"}" role="img" aria-label="${esc(id===null?"Mention rate trajectory":id+" rolling window trajectory")}" viewBox="0 0 ${W} ${H}">${small?"":'<defs><linearGradient id="sr-wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e8541e" stop-opacity=".25"/><stop offset="100%" stop-color="#e8541e" stop-opacity="0"/></linearGradient></defs>'}${grid}${areas}${breaks}${lines}${dots}${dates}${!small&&!ps.some(q=>q.v)?`<text x="${left+aw/2}" y="${top+ah*.45}" text-anchor="middle">No eligible window point</text>`:""}</svg>`;
  }
  const verdict = a=>!returned(a)?"missing":!valid(a)?"unknown":a.recommendation==="recommended"&&a.summary.brand_mentioned?"rec":a.recommendation==="mentioned_only"&&a.summary.brand_mentioned?"mention":a.recommendation==="not_mentioned"&&!a.summary.brand_mentioned?"absent":!a.recommendation?"unknown":"unknown";
  const legend = [["rec","Recommended"],["mention","Mentioned, not recommended"],["absent","Not mentioned"],["unknown","Returned, not yet read."],["missing","No answer returned"]];
  function questionRows(model,qs,href){
    return qs.map(q=>`<div class="sr-qrow"><div class="sr-question">${esc(q.text)}<small>${q.n?`${fmt(q.h)} of ${fmt(q.n)} valid answers mentioned the brand`:"No measured mention judgment"}</small>${q.rows.some(a=>a.engine==="aio"&&valid(a))?`<small>AI Overviews: ${q.rows.filter(a=>a.engine==="aio"&&valid(a)&&a.summary.brand_mentioned).length}/${q.rows.filter(a=>a.engine==="aio"&&valid(a)).length} mentioned</small>`:""}</div>${model.standard.map(([id,name],i)=>{const rows=q.rows.filter(a=>a.engine===id);return `<div class="sr-qcell" data-mobile="${esc(name)}"><div>${rows.length?rows.map(a=>{const v=verdict(a);return `<i class="sr-${v}" title="${esc(legend.find(x=>x[0]===v)?.[1])}"></i>`}).join(""):"<span>—</span>"}</div></div>`}).join("")}<span class="sr-qcount">${q.n?fmt(q.h)+"/"+fmt(q.n):"—"}</span>${q.id!=null?anchor("Read answers →",href(q.id)):"<span class='sr-muted'>Unavailable</span>"}</div>`).join("");
  }
  function render(ctx){
    const {m,points,previous,split,answerHref,backHref,compareHref,actions,sources,readText,canFix}=ctx;
    const s=recordSet(m),w=m.window,win=windowValue(m),before=previous&&!split(previous,m)?recordSet(previous):null;
    const prevWin=before?windowValue(previous):null;
    const ranked=s.qs.slice().sort((a,b)=>(a.n?a.h/a.n:Infinity)-(b.n?b.h/b.n:Infinity)||String(a.slot||a.id||"").localeCompare(String(b.slot||b.id||""),"en",{numeric:true}));
    const quiet=ranked.find(q=>q.n>=3&&q.h===0);
    const matched=Array.isArray(actions?.drafts)?actions.drafts[0]:null;
    const fixedAnswer=matched?.evidenceId?s.answers.find(a=>sameId(a.answer_id,matched.evidenceId)):null;
    const qEvidence=fixedAnswer&&readText(fixedAnswer)?s.qs.find(q=>q.rows.includes(fixedAnswer)):ranked.find(q=>q.rows.some(a=>readText(a)));
    const answer=fixedAnswer&&readText(fixedAnswer)?fixedAnswer:qEvidence?.rows.find(a=>readText(a));
    const excerpt=answer?readText(answer):"";
    const status=s.r.status==="partial"?"Partial":"Completed";
    const seats=s.standard.length;
    const setLabel=s.historical?"Historical engine set":"Standard engine pool";
    const heroName=s.r.brand_name||ctx.brandName;
    const singleText=s.headline===null?"Single-snapshot headline unavailable. "+(s.missing.length?`${s.missing.join(", ")} detail unavailable for this snapshot. `:"")+(!s.aioKnown?"AI Overviews detail is incomplete. ":"")+(s.thin.length?"One or more engines have too few valid answers. ":"")+"The rolling-window score below is measured separately.":`${fmt(s.h)} mentions in ${fmt(s.n)} valid answers`;
    const basis=answerBasis(s), qCoverage=questionCoverage(s,heroName);
    const composition=[s.qCount!=null?fmt(s.qCount)+" buyer questions":null,seats+" "+(s.historical?"historical":"standard")+" engines",s.rounds!=null?fmt(s.rounds)+" rounds":null].filter(Boolean).join(" · ");
    const recParts=[["Recommended",s.recommended,"rec"],["Mentioned, not recommended",s.only,"mention"],["Not mentioned",s.not,"absent"]];
    const unclassified=s.back-s.classified;
    if(unclassified>0)recParts.push(["Not yet classified",unclassified,"unknown"]);
    const change=[];
    if(before){
      const lookup=new Map(before.qs.map(q=>[key(q),q]));
      const compare=s.qs.flatMap(q=>{let p=lookup.get(key(q));return p&&p.text===q.text&&p.n>=3&&q.n>=3?[{q,p,d:q.h/q.n-p.h/p.n}]:[]});
      const gained=compare.filter(x=>x.d>0).sort((a,b)=>b.d-a.d)[0],lost=compare.filter(x=>x.d<0).sort((a,b)=>a.d-b.d)[0],zero=compare.find(x=>x.q.h===0&&x.p.h===0);
      if(gained)change.push(["Higher mention coverage",gained]);
      if(lost)change.push(["Lower mention coverage",lost]);
      if(zero)change.push(["Still not mentioned in returned answers",zero]);
    }
    const transitions=points.some((p,i)=>i>0&&split(points[i-1],p));
    const share=m.run.competitor_share,shareValid=share?.state==="done"&&count(share.total_answers)&&share.total_answers>0&&count(share.brand?.mentions)&&share.brand.mentions<=share.total_answers;
    const rivals=shareValid?[{...share.brand,you:true},...list(share.competitors)].filter(c=>c?.name&&count(c.mentions)&&c.mentions<=share.total_answers).slice(0,5):[];
    const actionsKnown=actions?.available===true;
    const publishedRecords=list(actions?.publications);
    const draftLine=d=>`<div class="sr-action-row"><div><strong>${esc(d.title)}</strong>${d.target?`<p>Target: ${esc(d.target)}</p>`:""}<p>Draft to review · linked to an answer in this snapshot.</p></div>${anchor("Open fix →",d.href,"sr-btn")}</div>`;
    const coverageNote="Missing answers and non-appearing AI Overviews are not counted. Optional engines are excluded from the standard pool.";
    return `<div class="sr-report" data-sr-run="${attr(s.r.run_id)}">
<div class="sr-context"><div>${anchor("← "+ctx.originLabel,backHref,"sr-back")} <span class="sr-muted">/ Snapshot report</span></div><div>${button("Export brief","srExport")}${anchor("Read AI Answers →",answerHref(),"sr-btn sr-primary")}</div></div>
<header class="sr-hero"><div><div class="sr-kicker">${ctx.latest?"Latest snapshot":"Historical snapshot"} · ${date(s.r.started_at,true)}</div><h1>${esc(heroName)}</h1><p>AI visibility report · ${esc(composition)}</p></div><span class="sr-tag ${status==="Partial"?"sr-partial":"sr-good"}">● ${status} snapshot</span></header>
<section class="sr-decision sr-panel"><div class="sr-decision-main"><div class="sr-label">Mention rate <span class="sr-tag">This snapshot</span></div><div class="sr-score">${pct(s.headline)}</div><strong class="sr-basis">${esc(basis)}</strong><p>${esc(s.headline===null?singleText:"The rate measures where your brand was named, not whether it was recommended.")}</p>${s.headline!==null?`<div class="sr-meter"><i style="width:${s.headline}%"></i></div>`:""}</div>
<div class="sr-decision-right"><h2>${esc(qCoverage.title)}</h2>${qCoverage.detail?`<p class="sr-small">${esc(qCoverage.detail)}</p>`:""}
${s.classified>0?`<p>${fmt(s.recommended)} of ${fmt(s.classified)} classified answers recommended the brand. ${s.classified<s.back?"Returned answers that have not been classified stay separate.":""}</p><div class="sr-split" aria-label="Answer classification">${recParts.map(([label,v,cls])=>`<i class="sr-${cls}" style="width:${v/s.back*100}%"></i>`).join("")}</div><div class="sr-class-stats">${recParts.map(([label,v,cls])=>`<div><strong>${fmt(v)}</strong><span><i class="sr-${cls}"></i>${label}</span></div>`).join("")}</div><p class="sr-small">${fmt(s.back)} returned answers in available ${s.historical?"historical":"standard"} records; ${fmt(s.classified)} classified.</p>`: `<p>Recommendation classifications are not available for these returned answers yet.</p>`} </div></section>
<div class="sr-coverage"><span><b>${fmt(s.primary)}</b> main-engine answers returned</span>${s.app!=null?`<span><b>${fmt(s.app)} / ${fmt(s.plannedAio)}</b> AI Overviews appeared</span>`:""}<span>${esc(setLabel)} · ${fmt(s.n)} available valid answers</span></div><p class="sr-note">${esc(coverageNote)}</p>
${ctx.voiceHtml||""}
<div class="sr-first-label"><h2>What to look at first</h2>${anchor("All buyer questions →","#sr-questions")}</div>
<div class="sr-quick-grid"><article class="sr-panel sr-quick"><div class="sr-mini-kicker">01 · Original answer</div>${qEvidence&&excerpt?`<h3>${esc(qEvidence.text)}</h3><div class="sr-quote"><div class="sr-quote-meta">${esc(ctx.engineName(answer.engine))}${answer.fetched_at?" · "+esc(date(answer.fetched_at)):""}</div><blockquote>${esc(excerpt.length>360?excerpt.slice(0,360)+"…":excerpt)}</blockquote><p>${excerpt.length>360?"Excerpt from the returned answer.":"Returned answer."}</p></div>${qEvidence.id!=null?anchor("Read this buyer question →",answerHref(qEvidence.id)):""}`:`<h3>Review the original answers</h3><p>Original answer text is unavailable in the selected snapshot.</p>${anchor("Open AI Answers →",answerHref())}`}</article>
<article class="sr-panel sr-quick sr-highlight"><div class="sr-mini-kicker">02 · ${matched?"Next action":"Next review"}</div>${matched?`<h3>${esc(matched.title)}</h3><p>Review its evidence and target before making a change.</p>${matched.target?`<div class="sr-target">Target: ${esc(matched.target)}</div>`:""}${anchor("Open fix →",matched.href,"sr-btn sr-subtle")}`:`<h3>Look at the evidence before deciding what to fix.</h3><p>${!canFix?"Fix details are not available on this plan.":actionsKnown?"No evidence-linked draft is available for this snapshot.":"Linked draft records could not be verified for this snapshot."} A missed mention alone is not a repair instruction.</p>${anchor("Review answers →",answerHref(),"sr-btn sr-subtle")}`}</article></div>
${quiet?`<div class="sr-observe"><span><strong>Worth checking:</strong> ${esc(quiet.text)} · ${fmt(quiet.h)}/${fmt(quiet.n)} valid answers</span>${quiet.id!=null?anchor("Read answers →",answerHref(quiet.id)):""}</div>`:""}
<nav class="sr-nav" aria-label="Report sections">${[["Changes","changes"],["Trends","trend"],["By engine","engines"],["Buyer questions","questions"],["Rivals & sources","rivals"],["Actions & retests","actions"]].map(([l,id])=>anchor(l,"#sr-"+id)).join("")}</nav>
<section id="sr-changes" class="sr-section">${heading("01 · Comparable snapshots","What changed","Separate single-snapshot results from the rolling window. Observed changes do not establish a cause.")}
<div class="sr-two"><article class="sr-panel sr-padded"><h3>Snapshot mention rate</h3>${before&&s.headline!==null&&before.headline!==null?`<div class="sr-pair"><div><strong>${pct(before.headline)}</strong><small>${date(before.r.started_at,true)} · ${fmt(before.h)}/${fmt(before.n)}</small></div><span>→</span><div><strong class="sr-accent">${pct(s.headline)}</strong><small>${date(s.r.started_at,true)} · ${fmt(s.h)}/${fmt(s.n)}</small></div></div>`:`<p>${!previous?"No earlier snapshot is available in this view.":!before?"The preceding snapshot is not comparable.":"Single-snapshot headline comparison is unavailable because of coverage."}</p>`}
<div class="sr-compare-window">${prevWin&&win?`<strong>${pct(prevWin.rate)} → ${pct(win.rate)}</strong><p>Rolling window · ${fmt(prevWin.h)}/${fmt(prevWin.n)} → ${fmt(win.h)}/${fmt(win.n)} valid answers</p>`: "<p>No comparable eligible window pair yet.</p>"}</div></article><article class="sr-panel sr-padded"><h3>Question-level changes</h3>${change.length?change.map(([label,x])=>`<div class="sr-change"><div><small>${esc(label)}</small><strong>${esc(x.q.text)}</strong></div><span>${fmt(x.p.h)}/${fmt(x.p.n)} → ${fmt(x.q.h)}/${fmt(x.q.n)}</span>${x.q.id!=null?anchor("Read answers →",answerHref(x.q.id)):""}</div>`).join(""):`<p>${before?"No comparable question changes can be established from these records.":"This view establishes a baseline until a comparable snapshot is available."}</p>`}</article></div></section>
<section id="sr-trend" class="sr-section">${heading("02 · Rolling window","How visibility has changed","Each eligible point uses the server-calculated rolling window ending on that run. It is not the latest single-snapshot rate.",anchor("Compare snapshots →",compareHref))}
<div class="sr-panel sr-window"><div class="sr-window-headline"><div class="sr-window-head"><div><h3>Mention rate trajectory</h3><div class="sr-kicker">${count(w?.runs_included)?`Last ${fmt(w.runs_included)} ${w.runs_included===1?"run":"runs"} · ${date(w.from)} – ${date(w.to)}`:"Window unavailable"}</div></div><strong>${pct(win?.rate)}</strong></div>${plot(points,null,split)}<p class="sr-small">${transitions?"Run format changed or measurement gap. Lines stop where runs cannot be compared.":points.length===1?"First eligible point is a baseline, not a trend.":"The chart uses a fixed 0–100% scale. Each point has its own returned-answer base."}</p>${win?`<p class="sr-small">${fmt(win.h)} mentions in ${fmt(win.n)} valid window answers.</p>`:""}</div><div class="sr-engine-trends"><h3>By standard engine</h3>${s.standard.map(([id,name,color])=>`<div class="sr-trend-row"><strong><i class="sr-swatch" style="background:${color}"></i>${esc(name)}</strong>${plot(points,id,split)}<span>${pct(windowValue(m,id)?.rate)}</span></div>`).join("")}<p class="sr-small">Google AI Mode is the Google trend. AI Overviews are not a separate trend line.</p></div></div></section>
<section id="sr-engines" class="sr-section">${heading("03 · Single snapshot","Performance by engine","Counts refer only to the selected history record. Google AI Mode and AI Overviews are separate surfaces.")}
<div class="sr-panel sr-engine-table"><div class="sr-engine-head"><span>Engine</span><span>Mention rate</span><span>Mentions / valid</span><span>Returned</span></div>
${[...s.byEngine.values()].map(e=>`<div class="sr-engine-row"><strong><i class="sr-swatch" style="background:${e.color}"></i>${esc(e.name)}${e.id==="deepseek"?" · Historical":""}</strong><div class="sr-engine-meter"><div class="sr-meter"><i style="background:${e.color};width:${rate(e.h,e.n)??0}%"></i></div><b>${pct(rate(e.h,e.n))}</b></div><span class="sr-count">${e.observed?fmt(e.h)+" / "+fmt(e.n):"—"}<small>${e.observed&&e.n<20?"Small sample":"Valid judgments"}</small></span><span class="sr-count">${e.observed?fmt(e.returned)+(s.qCount&&s.rounds?" / "+fmt(s.qCount*s.rounds):""):"—"}<small>${e.observed?"Returned":"Detail unavailable"}</small></span>${e.id==="ai_mode"?`<div class="sr-aio">AI Overviews: ${s.app!=null?fmt(s.app)+" of "+fmt(s.plannedAio)+" appeared. ":s.aioReturned?fmt(s.aioReturned)+" returned. ":"Detail unavailable. "}${s.aioN?fmt(s.aioHits)+"/"+fmt(s.aioN)+" valid answers mentioned the brand ("+pct(rate(s.aioHits,s.aioN))+").":""} ${s.app===0?"No AI Overviews score.":""}</div>`:""}</div>`).join("")}
${s.optional.map(o=>`<div class="sr-optional"><strong>${esc(o.name)} (Optional)</strong><span>${fmt(o.h)}/${fmt(o.n)} · ${pct(rate(o.h,o.n))}</span><small>Excluded from the standard rate.</small></div>`).join("")}</div>
<p class="sr-note">${esc(coverageNote)}</p></section>
<section id="sr-questions" class="sr-section">${heading("04 · Question-by-question","Where buyers found you","Start with the questions where the brand was least visible. Read an original answer before making a change.",anchor("AI Answers →",answerHref()))}<div class="sr-legend">${legend.map(([cl,label])=>`<span><i class="sr-${cl}"></i>${esc(label)}</span>`).join("")}</div><div class="sr-panel sr-qtable"><div class="sr-qhead"><span>Buyer question</span>${s.standard.map(([id,name])=>`<span>${esc(name)}</span>`).join("")}<span>Mentions</span><span></span></div>${ranked.length?questionRows(s,ranked.slice(0,5),answerHref):"<p class='sr-empty'>Question records unavailable.</p>"}${ranked.length>5?`<details class="sr-more"><summary>Show all ${fmt(ranked.length)} questions</summary>${questionRows(s,ranked.slice(5),answerHref)}</details>`:""}</div></section>
<section id="sr-rivals" class="sr-section">${heading("05 · Competitive evidence","Who appears alongside you","Brand mentions can overlap. The competitive share denominator is the source's own measured-answer pool.",ctx.rivalsHref?anchor("Rivals & Sources →",ctx.rivalsHref):"")}<div class="sr-two"><article class="sr-panel sr-padded"><h3>Brand mention share</h3>${rivals.length?`<p>n=${fmt(share.total_answers)} measured answers</p>${rivals.map(r=>`<div class="sr-rival-row"><span>${esc(r.name)}${r.you?" (You)":""}</span><div class="sr-meter"><i style="width:${rate(r.mentions,share.total_answers)}%;background:${r.you?"var(--cm-accent)":"var(--cm-muted)"}"></i></div><strong>${pct(rate(r.mentions,share.total_answers))}<small>${fmt(r.mentions)}/${fmt(share.total_answers)}</small></strong></div>`).join("")}`:"<p>Competitive share records are unavailable for this snapshot.</p>"}</article><article class="sr-panel sr-padded"><h3>Top cited sources</h3>${list(sources).length?list(sources).slice(0,4).map(x=>`<div class="sr-source-row"><span>${esc(x.domain)}</span><strong>${fmt(x.count)} cites</strong></div>`).join(""):"<p>No recorded source domains are available.</p>"}</article></div></section>
<section id="sr-actions" class="sr-section">${heading("06 · From evidence to follow-up","Actions & retests","Keep original evidence, publication records and comparable measurements together.",ctx.fixHref?anchor("Open Fix & Rewrite →",ctx.fixHref):"")}
<div class="sr-panel sr-actions">${list(actions?.drafts).length?list(actions.drafts).slice(0,3).map(draftLine).join(""):`<div class="sr-action-row"><div><strong>${canFix?(actionsKnown?"No evidence-linked draft ready":"Linked draft records unavailable"):"Review your original answers"}</strong><p>Inspect buyer questions and their original evidence before deciding whether your own site needs to change.</p></div>${anchor("Read answers →",answerHref(),"sr-btn")}</div>`}${quiet?`<div class="sr-action-row"><div><strong>Observe buyer-question coverage</strong><p>${esc(quiet.text)} · ${fmt(quiet.h)}/${fmt(quiet.n)} valid answers. No specific page change established from this observation.</p></div>${quiet.id!=null?anchor("Read answers →",answerHref(quiet.id),"sr-btn"):""}</div>`:""}</div>
${publishedRecords.length?`<div class="sr-panel sr-actions sr-pub">${publishedRecords.map(d=>`<div class="sr-action-row"><div><strong>${esc(d.title)}</strong><p>Published ${date(d.at,true)} — ${d.url?anchor(d.url,d.url):""}</p><p>${esc(d.retestLabel||"No linked retest result.")}</p></div>${d.canCompare?button("View answer comparison","publicationComparison",d.id):anchor("Open fix →",d.href,"sr-btn")}</div>`).join("")}</div>`: `<div class="sr-progress-grid"><article class="sr-panel sr-padded"><span class="sr-mini-kicker">01 · Review the evidence</span><h3>${matched?"Draft to review":"Review evidence"}</h3><p>Check the original answer and specific change before editing your site.</p></article><article class="sr-panel sr-padded"><span class="sr-mini-kicker">02 · Record publication</span><h3>${actionsKnown?"No publication recorded.":"Publication records unavailable."}</h3><p>Record the actual URL and date after making a change on your site.</p></article><article class="sr-panel sr-padded"><span class="sr-mini-kicker">03 · Compare after retest</span><h3>No linked result yet.</h3><p>Review the same question and engine after a separately confirmed retest.</p></article></div>`}
<p class="sr-note">CitMark does not publish changes to your site. A difference in returned answers is an observation, not proof of a cause.</p></section>
<section id="sr-method" class="sr-section">${heading("07 · Method","How this was measured")}<details class="sr-panel sr-method"><summary>Measurement rules and coverage</summary><p>Only returned answers with an available mention judgment contribute to the mention rate. Missing answers do not count as negative judgments. Rates from recent windows use the server projection, not extrapolated per-run values. Comparing snapshots requires the same question set, engine set and rounds; format changes split the trajectory.</p><p>AI Overviews only count when they appeared. If exact AI Mode records are unavailable for this snapshot, the single-snapshot aggregate is withheld rather than substituted with the window.</p></details></section></div>`;
  }
  function brief(ctx){
    const s=recordSet(ctx.m),v=windowValue(ctx.m),qCoverage=questionCoverage(s,s.r.brand_name||ctx.brandName);
    const measuredBasis=answerBasis(s,true);
    return [["Snapshot",[date(s.r.started_at,true),s.headline==null?"Single-snapshot headline unavailable.":"Mention rate: "+pct(s.headline),measuredBasis+(s.n>0?".":""),...(!qCoverage.full?[qCoverage.title,qCoverage.detail].filter(Boolean):[])]],["Rolling window",[v?pct(v.rate)+" · "+fmt(v.h)+"/"+fmt(v.n)+" valid answers":"Window rate unavailable."]],["Actions",list(ctx.actions?.drafts).map(d=>d.title).concat(list(ctx.actions?.publications).map(d=>"Published "+date(d.at,true)+" — "+d.url))]];
  }
  window.CitMarkSnapshotReport=Object.freeze({render,recordSet,windowValue,brief});
})();
