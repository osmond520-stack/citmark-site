/* Authenticated, pinned subscription snapshot report. Read-only projection of
   the exact history response; no sample data, diagnosis or sharing dependencies. */
(() => {
  "use strict";
  const E = [["chatgpt","ChatGPT","#74a88e"],["perplexity","Perplexity","#6e97b8"],["gemini","Gemini","#9c8cc4"],["ai_mode","Google AI Mode","#c89b63"],["bing_aimode","Bing AI Mode","#c86d5b"]];
  const LEGACY = ["deepseek","DeepSeek","#c86d5b"];
  const ADD = {claude:"Claude Haiku",grok_web:"Grok",deepseek:"DeepSeek",meta_ai:"Meta AI"};
  const ADD_COLORS = {claude:"#bda28b",grok_web:"#8ea7b2",deepseek:"#8b9ccc",meta_ai:"#85ada8"};
  const seat = id => ({ai_mode:"aio",grok:"grok_web",haiku:"claude"})[id] || id;
  const idSet = ids => [...new Set(list(ids).filter(x=>typeof x==="string"&&x).map(seat))];
  const standardSeats = E.map(e=>seat(e[0]));
  const extName = id => ADD[id] || id;
  const extColor = id => ADD_COLORS[id] || "#8ea7b2";
  function selection(m){
    const r=m?.run||{},w=m?.window||{},selected=idSet(r.engines);
    const old=String(r.started_at||"").slice(0,10)<"2026-12-18"&&selected.includes("deepseek")&&!selected.includes("bing_aimode");
    const possible=[...standardSeats,"deepseek"],ws=idSet(w.standard_engines),we=idSet(w.extended_engines);
    const wirePresent=Array.isArray(w.standard_engines)||Array.isArray(w.extended_engines);
    const wire=selected.length>0&&Array.isArray(w.standard_engines)&&Array.isArray(w.extended_engines)&&ws.length>0&&ws.every(x=>possible.includes(x))&&we.every(x=>!ws.includes(x))&&[...ws,...we].length===selected.length&&selected.every(x=>ws.includes(x)||we.includes(x));
    const historical=wirePresent?ws.includes("deepseek"):old;
    const pool=historical?[...E.slice(0,4),LEGACY]:E;
    const st=wirePresent?ws.filter(id=>selected.includes(id)):selected.filter(id=>pool.some(e=>seat(e[0])===id));
    const ex=wirePresent?we.filter(id=>selected.includes(id)&&!st.includes(id)):selected.filter(id=>Object.hasOwn(ADD,id)&&!st.includes(id));
    const standard=pool.filter(e=>st.includes(seat(e[0])));
    const known=(!wirePresent||wire)&&!!st.length&&standard.length===st.length&&st.length+ex.length===selected.length;
    const legacyFull=known&&!wirePresent&&!historical&&standard.length===5;
    return {wire,wirePresent,known,historical,legacyFull,standard,standardIds:st,extendedIds:ex,selected};
  }
  const rawReturned = v => count(v?.answers_returned)&&v.answers_returned>=v.returned?v.answers_returned:v?.returned;
  function checkedCounts(v){return !!v&&count(v.hits)&&count(v.returned)&&v.hits<=v.returned;}
  function checkedRate(v,min=20){const z=checkedCounts(v)?rate(v.hits,v.returned):null;return z!==null&&v.returned>=min&&Number.isFinite(v.rate)&&Math.abs(v.rate-z)<=0.11?v.rate:null;}
  function windowLeg(m,id,pool="standard"){
    const a=selection(m),w=m?.window;
    if(!w||!(pool==="extended"?a.extendedIds:a.standardIds).includes(seat(id))||pool==="extended"&&!a.wire)return null;
    const v=pool==="extended"?w.extended?.legs?.[id]:seat(id)==="aio"?w.google?.aimode:w.legs?.[id];
    if(!checkedCounts(v)||!count(v.planned)||v.returned>v.planned)return null;
    return {...v,rate:checkedRate(v)};
  }
  function windowHeadline(m,pool="standard"){
    const a=selection(m),w=m?.window;
    if(!a.known||!w||pool==="standard"&&!a.wire&&!a.legacyFull||pool==="extended"&&(!a.wire||!a.extendedIds.length))return null;
    const v=pool==="extended"?w.extended?.headline:w.headline;
    if(!checkedCounts(v))return null;
    const ids=pool==="extended"?a.extendedIds:a.standardIds;
    // Zero-return legs (returned 0, or absent from the window entirely) are
    // excluded from the headline pool and never disqualify it: the headline
    // rate is computed over the legs that returned (PD ruling 2026-12-28,
    // Overview headline caliber 格1). The wire sum check below still catches
    // a real selection miss, whose returns the headline total would carry.
    // A leg that returned >=20 checks with an unusable rate still blocks:
    // that is a data inconsistency, not a failed return.
    const legs=ids.map(id=>windowLeg(m,id,pool)||{hits:0,returned:0,planned:0,rate:null,zero:true});
    let h=legs.reduce((n,l)=>n+l.hits,0),n=legs.reduce((n,l)=>n+l.returned,0);
    if(pool==="standard"&&a.standardIds.includes("aio")){
      const g=w.google?.aio,validBase=count(g?.valid)?g.valid:g?.appeared;
      if(count(g?.appeared)&&count(validBase)&&validBase<=g.appeared&&count(g?.mentions)&&g.mentions<=validBase){h+=g.mentions;n+=validBase}else{h=n=null;}
    }
    if(a.wire&&(h!==v.hits||n!==v.returned))return null;
    const eligible=v.point_ok===true&&legs.every(l=>l.rate!==null||l.returned<20);
    const value=eligible?checkedRate(v):null;
    return {...v,rate:value,point_ok:value!==null};
  }
  const esc = x => String(x ?? "").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
  const list = x => Array.isArray(x)?x:[];
  const count = x => Number.isSafeInteger(x)&&x>=0;
  const fmt = x => count(x)?x.toLocaleString("en-US"):"—";
  const pct = x => Number.isFinite(x)?x.toFixed(1)+"%":"—";
  const rate = (h,n)=>count(h)&&count(n)&&h<=n&&n>0?h*100/n:null;
  const date = (x,year=false) => Number.isFinite(Date.parse(x))?new Date(x).toLocaleDateString("en-US",{month:"short",day:"numeric",...(year?{year:"numeric"}:{}),timeZone:"UTC"}):"Date unavailable";
  // New history wire carries the same persisted mention judgment used by the rolling window. An explicit null is not a negative.
  const mention = a => Object.hasOwn(a||{},"mention_judgment")?a.mention_judgment:a?.summary?.brand_mentioned;
  const valid = a => a?.status==="ok"&&typeof mention(a)==="boolean";
  const returned = a=>a?.status==="ok";
  const sameId=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
  const key = q=>q.slot!=null?"slot:"+q.slot:q.id!=null?"id:"+q.id:"";
  const akey = a=>a.slot!=null?"slot:"+a.slot:a.question_id!=null?"id:"+a.question_id:"";
  const safeUrl = x=>{try{const u=new URL(x,location.origin);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password?u.href:""}catch{return ""}};
  const attr = x=>esc(x);
  const button=(label,act,val="",primary=false)=>`<button type="button" class="sr-btn${primary?" sr-primary":""}" data-act="${act}" data-val="${attr(val)}">${esc(label)}</button>`;
  const anchor=(label,href,cls="sr-link")=>`<a class="${cls}" href="${attr(href)}">${esc(label)}</a>`;
  const heading=(no,title,description="",link="")=>`<div class="sr-section-head"><div><div class="sr-kicker">${esc(no)}</div><h2>${esc(title)}</h2>${description?`<p>${esc(description)}</p>`:""}</div>${link}</div>`;
  // A history JOIN can emit multiple extraction versions for one raw answer.
  // Count one actual answer ID once; contradictory judgments stay unknown.
  function uniqueAnswers(rows){
    const by=new Map(),out=[];
    for(const a of list(rows)){
      if(!a||typeof a.engine!=="string")continue;
      if(a.answer_id==null){out.push(a);continue;}
      const id=String(a.answer_id);if(!by.has(id))by.set(id,[]);by.get(id).push(a);
    }
    for(const group of by.values()){
      const a=group[0];
      if(group.length===1){out.push(a);continue;}
      // The exact answer ID must still refer to one engine and one question.
      if(!group.every(x=>x.engine===a.engine&&String(x.question_id??"")===String(a.question_id??"")&&String(x.slot??"")===String(a.slot??"")&&x.status===a.status&&String(x.answer_text??"")===String(a.answer_text??"")))continue;
      const wireRows=group.filter(x=>Object.hasOwn(x,"mention_judgment")),inputs=wireRows.length?wireRows:group;
      const flags=[...new Set(inputs.map(mention).filter(x=>typeof x==="boolean"))];
      const recs=[...new Set(group.map(x=>x.recommendation).filter(x=>typeof x==="string"&&x))];
      const source=inputs.find(x=>typeof mention(x)==="boolean")||inputs[0]||a,judgment=flags.length===1?flags[0]:null;
      out.push({...source,...(wireRows.length?{mention_judgment:judgment}:{summary:{...source.summary,brand_mentioned:judgment}}),recommendation:flags.length===1&&recs.length===1?recs[0]:null});
    }
    return out;
  }
  function recordSet(m) {
    const r=m?.run||{},doc=m?.snapshotReportCore||{};
    const all=uniqueAnswers(m?.overviewAnswers);
    const set=selection(m),{historical,standard}=set;
    const google=set.standardIds.includes("aio");
    const ids=new Set([...standard.map(x=>x[0]),...(google?["aio"]:[])]);
    const answers=all.filter(a=>ids.has(a.engine)),validRows=answers.filter(valid);
    const aimodeBlock=m?.window?.google?.aimode||null;
    const byEngine=new Map(standard.map(([id,name,color])=>{
      const rows=answers.filter(a=>a.engine===id),v=rows.filter(valid);
      if(id==="ai_mode"&&!rows.length&&aimodeBlock){
        // AI Mode 答案在姊妹跑：主跑 doc 只有后端折叠块
        // window.google.aimode，本行据块呈示（读源对位）。
        return [id,{id,name,color,observed:true,rows,returned:aimodeBlock.answers_returned??aimodeBlock.returned,n:aimodeBlock.returned,h:aimodeBlock.hits}];
      }
      return [id,{id,name,color,observed:rows.length>0,rows,returned:rows.filter(returned).length,n:v.length,h:v.filter(a=>mention(a)).length}];
    }));
    const aio=answers.filter(a=>a.engine==="aio"),av=aio.filter(valid);
    const ao=m?.aioRun,app=count(ao?.appeared)&&count(ao?.planned)&&ao.appeared<=ao.planned?ao.appeared:null;
    const aioKnown=app!=null?app===aio.filter(returned).length:aio.length>0;
    const n=validRows.length,h=validRows.filter(a=>mention(a)).length;
    // 主数直渲后端标题块（doc.headline）：前端零自判——扣下与
    // 否只认后端 point_ok＋reason 原文，逐腿找行判据已废除
    // （GM 2026-12-30 读源对位）。旧文档无块时按有返回腿合算。
    const headlineBlock=m?.headline||null;
    const missing=[...byEngine.values()].filter(x=>!x.observed).map(x=>x.name);
    const thin=[...byEngine.values()].filter(x=>x.observed&&x.n<20).map(x=>x.name);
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
    const qs=[...questions.values()].map(q=>{const v=q.rows.filter(valid);return {...q,n:v.length,h:v.filter(a=>mention(a)).length}});
    const qCount=count(doc.questionCount)&&doc.questionCount>0?doc.questionCount:count(r.question_count)&&r.question_count>0?r.question_count:null;
    const rounds=count(doc.rounds)&&doc.rounds>0?doc.rounds:count(r.rounds)&&r.rounds>0?r.rounds:null;
    const primary=[...byEngine.values()].reduce((a,b)=>a+b.returned,0);
    const rec=m?.run?.rec,knownIds=new Set(answers.filter(returned).map(a=>a.engine));
    let classified=0,recommended=0,only=0,not=0;
    if(answers.some(a=>Object.hasOwn(a,"mention_judgment"))){
      for(const a of answers.filter(returned)){const v=verdict(a);if(v==="rec"){classified++;recommended++;}else if(v==="mention"){classified++;only++;}else if(v==="absent"){classified++;not++;}}
    }else if(rec?.state==="done"&&rec.by_engine){
      for(const id of knownIds){
        const x=rec.by_engine[id],base=answers.filter(a=>a.engine===id&&returned(a)).length;
        if(!x||![x.n,x.k,x.mentioned_only_k].every(count)||x.k+x.mentioned_only_k>x.n||x.n>base)continue;
        classified+=x.n;recommended+=x.k;only+=x.mentioned_only_k;not+=x.n-x.k-x.mentioned_only_k;
      }
    }
    const back=answers.filter(returned).length;
    const optional=set.extendedIds.map(id=>{
      const rows=all.filter(a=>seat(a.engine)===id),ok=rows.filter(returned),v=ok.filter(valid);
      const part=r.progress?.per_engine?.[id],zeroKnown=r.progress?.reconciled===true&&part?.succeeded===0;
      const known=rows.length>0||zeroKnown;
      const judgments={rec:0,mention:0,absent:0,unknown:0};
      for(const a of ok)judgments[verdict(a)]++;
      return {id,name:extName(id),color:extColor(id),rows,known,returned:known?ok.length:null,n:v.length,h:v.filter(a=>mention(a)).length,judgments};
    });
    const extendedN=optional.reduce((a,b)=>a+b.n,0),extendedH=optional.reduce((a,b)=>a+b.h,0);
    const extendedBack=optional.every(x=>x.known)?optional.reduce((a,b)=>a+b.returned,0):null;
    const extendedHeadline=optional.length&&extendedN>0?rate(extendedH,extendedN):null;
    // Preserve actual question inventory when the only returned evidence is an extended engine.
    const extQuestions=new Map(qs.map(q=>[key(q),{...q,rows:[]}]))
    for(const o of optional)for(const a of o.rows){
      let id=akey(a);const alias=[...extQuestions].find(([,q])=>a.question_id!=null&&sameId(q.id,a.question_id));if(alias)id=alias[0];
      if(!id)continue;
      if(!extQuestions.has(id))extQuestions.set(id,{id:a.question_id,slot:a.slot,text:a.question_text||"Question wording unavailable",rows:[]});
      extQuestions.get(id).rows.push(a);
    }
    return {r,doc,set,google,standard,byEngine,answers,qs,qCount,rounds,app:google?app:null,plannedAio:google&&app!=null?ao.planned:null,aioReturned:aio.filter(returned).length,aioN:av.length,aioHits:av.filter(a=>mention(a)).length,aioKnown,primary,back,missing,thin,n:headlineBlock&&headlineBlock.point_ok?headlineBlock.returned:n,h:headlineBlock&&headlineBlock.point_ok?headlineBlock.hits:h,headlineBlock,headline:headlineBlock?(headlineBlock.point_ok?headlineBlock.rate:null):(n>0?rate(h,n):null),historical,classified,recommended,only,not,optional,extendedN,extendedH,extendedBack,extendedHeadline,extQuestions:[...extQuestions.values()]};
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
  function windowValue(point,id=null,pool="standard"){
    if(!point||point.gap)return null;
    const v=id===null?windowHeadline(point,pool):windowLeg(point,id,pool);
    return v&&v.rate!==null?{rate:v.rate,h:v.hits,n:v.returned}:null;
  }
  function plot(points,id,split,pool="standard"){
    const small=id!==null,mobile=!small&&typeof innerWidth==="number"&&innerWidth<651;
    const W=small?148:mobile?Math.max(272,innerWidth-48):560,H=small?44:mobile?184:218,left=small?5:38,right=small?5:14,top=small?4:28,bottom=small?4:27,aw=W-left-right,ah=H-top-bottom;
    const x=i=>left+(points.length===1?aw/2:i*aw/Math.max(1,points.length-1)),y=v=>top+(100-v)/100*ah;
    const ps=points.map((p,i)=>({p,i,v:windowValue(p,id,pool)}));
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
    const extended=pool==="extended",color=extended?(id===null?"#85ada8":extColor(id)):id===null?"var(--cm-accent)":E.find(e=>e[0]===id)?.[2]||"#9c8cc4";
    const grid=(small?[0,50,100]:[0,25,50,75,100]).map(v=>`<line x1="${left}" x2="${W-right}" y1="${y(v)}" y2="${y(v)}" stroke="var(--cm-line)" stroke-dasharray="3 5"/>${small?"":`<text x="3" y="${y(v)+4}">${v}%</text>`}`).join("");
    const areas=small||extended?"":segments.filter(a=>a.length>=2).map(a=>`<polygon fill="url(#sr-wash)" points="${x(a[0].i)},${y(0)} ${a.map(q=>x(q.i)+","+y(q.v.rate)).join(" ")} ${x(a.at(-1).i)},${y(0)}"/>`).join("");
    const lines=segments.filter(a=>a.length>=2).map(a=>`<polyline ${extended?"data-sr-extended-segment":"data-sr-segment"} points="${a.map(q=>x(q.i)+","+y(q.v.rate)).join(" ")}" fill="none" stroke="${color}" stroke-width="${small?1.7:3}" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>`).join("");
    const dots=ps.filter(q=>q.v).map(q=>`<circle ${extended?"data-sr-extended-point":"data-sr-point"} data-run="${attr(q.p.run.run_id)}" cx="${x(q.i)}" cy="${y(q.v.rate)}" r="${small?2:4}" fill="${color}"><title>${esc(date(q.p.run.started_at))} · ${pct(q.v.rate)} · ${fmt(q.v.h)}/${fmt(q.v.n)}</title></circle>`).join("");
    const step=Math.max(1,Math.ceil((points.length-1)/4));
    const dates=small?"":ps.filter(q=>q.i===0||q.i===points.length-1||(q.i%step===0&&points.length-1-q.i>=step)).map(q=>`<text x="${x(q.i)}" y="${H-7}" text-anchor="${q.i===0&&points.length>1?"start":q.i===points.length-1&&points.length>1?"end":"middle"}">${esc(date(q.p.run.started_at))}</text>`).join("");
    return `<svg class="${small?"sr-spark":"sr-plot"}" role="img" aria-label="${esc(id===null?(extended?"Extended-engine mention rate trajectory":"Mention rate trajectory"):id+" rolling window trajectory")}" viewBox="0 0 ${W} ${H}">${small||extended?"":'<defs><linearGradient id="sr-wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e8541e" stop-opacity=".25"/><stop offset="100%" stop-color="#e8541e" stop-opacity="0"/></linearGradient></defs>'}${grid}${areas}${breaks}${lines}${dots}${dates}${!small&&!ps.some(q=>q.v)?`<text x="${left+aw/2}" y="${top+ah*.45}" text-anchor="middle">No eligible window point</text>`:""}</svg>`;
  }
  const verdict = a=>!returned(a)?"missing":!valid(a)?"unknown":a.recommendation==="recommended"&&mention(a)?"rec":a.recommendation==="mentioned_only"&&mention(a)?"mention":a.recommendation==="not_mentioned"&&!mention(a)?"absent":!a.recommendation?"unknown":"unknown";
  const legend = [["rec","Recommended"],["mention","Mentioned, not recommended"],["absent","Not mentioned"],["unknown","Returned, not yet read."],["missing","No answer returned"]];
  function questionRows(model,qs,href){
    return qs.map(q=>`<div class="sr-qrow"><div class="sr-question">${esc(q.text)}<small>${q.n?`${fmt(q.h)} of ${fmt(q.n)} valid answers mentioned the brand`:"No measured mention judgment"}</small>${q.rows.some(a=>a.engine==="aio"&&valid(a))?`<small>AI Overviews: ${q.rows.filter(a=>a.engine==="aio"&&valid(a)&&mention(a)).length}/${q.rows.filter(a=>a.engine==="aio"&&valid(a)).length} mentioned</small>`:""}</div>${model.standard.map(([id,name],i)=>{const rows=q.rows.filter(a=>a.engine===id);return `<div class="sr-qcell" data-mobile="${esc(name)}"><div>${rows.length?rows.map(a=>{const v=verdict(a);return `<i class="sr-${v}" title="${esc(legend.find(x=>x[0]===v)?.[1])}"></i>`}).join(""):"<span>—</span>"}</div></div>`}).join("")}<span class="sr-qcount">${q.n?fmt(q.h)+"/"+fmt(q.n):"—"}</span>${q.id!=null?anchor("Read answers →",href(q.id)):"<span class='sr-muted'>Unavailable</span>"}</div>`).join("");
  }
  function extendedSummary(s){
    if(!s.optional.length)return "";
    return `<section class="sr-panel sr-extended-summary" aria-label="Extended engines for this snapshot"><div><div class="sr-label">Extended-engine mention rate <span class="sr-tag">This snapshot</span></div><strong class="sr-extended-value">${pct(s.extendedHeadline)}</strong></div><div><strong>${s.extendedN?`${fmt(s.extendedH)} mentions in ${fmt(s.extendedN)} ${s.optional.some(o=>!o.known)?"available ":""}valid answers`:"No valid extended-engine answers available for this snapshot."}</strong><p>${fmt(s.optional.length)} selected extended ${s.optional.length===1?"engine":"engines"} · ${s.extendedBack===null?"Returned-answer count unavailable":fmt(s.extendedBack)+" answers returned"}. Excluded from the standard score.</p>${s.extendedHeadline===null?`<p>${s.optional.some(x=>!x.known)?"Answer detail is unavailable for one or more selected extended engines.":"Not enough valid answers across the selected extended engines yet."}</p>`:""}</div></section>`;
  }
  function extendedWindow(s,m,points,split){
    if(!s.optional.length)return "";
    const head=windowHeadline(m,"extended"),v=windowValue(m,null,"extended");
    return `<div class="sr-panel sr-window sr-extended-window"><div class="sr-window-headline"><div class="sr-window-head"><div><h3>Extended-engine mention rate</h3><div class="sr-kicker">${head&&count(m.window?.runs_included)?`Last ${fmt(m.window.runs_included)} ${m.window.runs_included===1?"run":"runs"} · ${date(m.window.from)} – ${date(m.window.to)}`:"Window unavailable"}</div></div><strong data-sr-extended-score>${pct(v?.rate)}</strong></div>${plot(points,null,split,"extended")}${head?`<p class="sr-small">${fmt(head.hits)} mentions in ${fmt(head.returned)} valid window answers.</p>`:"<p class='sr-small'>Extended-engine window data is unavailable.</p>"}<p class="sr-small">Separate from the standard score; changes in the selected engine set break the line.</p></div><div class="sr-engine-trends"><h3>By extended engine</h3>${s.optional.map(o=>`<div class="sr-trend-row"><strong><i class="sr-swatch" style="background:${o.color}"></i>${esc(o.name)}</strong>${plot(points,o.id,split,"extended")}<span>${pct(windowValue(m,o.id,"extended")?.rate)}</span></div>`).join("")}</div></div>`;
  }
  function extendedEngineTable(s){
    if(!s.optional.length)return "";
    return `<div class="sr-extended-section"><h3>Selected extended engines</h3><div class="sr-panel sr-engine-table"><div class="sr-engine-head"><span>Engine</span><span>Mention rate</span><span>Mentions / valid</span><span>Returned</span></div>${s.optional.map(o=>{const planned=s.qCount&&s.rounds?s.qCount*s.rounds:null;const r=rate(o.h,o.n),j=o.judgments;const totalKnown=o.known;return `<div class="sr-engine-row" data-sr-extended-engine="${attr(o.id)}"><strong><i class="sr-swatch" style="background:${o.color}"></i>${esc(o.name)}</strong><div class="sr-engine-meter"><div class="sr-meter"><i style="background:${o.color};width:${r??0}%"></i></div><b>${pct(r)}</b></div><span class="sr-count">${totalKnown&&o.n?fmt(o.h)+" / "+fmt(o.n):"—"}<small>${!totalKnown?"Detail unavailable":o.n<20?"Small sample":"Valid judgments"}</small></span><span class="sr-count">${totalKnown?fmt(o.returned)+(planned?" / "+fmt(planned):""):"—"}<small>${totalKnown?"Returned":"Detail unavailable"}</small></span><div class="sr-ext-judgments">${!totalKnown?"No answer records available.":o.returned===0?"No answers returned.":`<span><i class="sr-rec"></i> ${fmt(j.rec)} Recommended</span><span><i class="sr-mention"></i> ${fmt(j.mention)} Mentioned, not recommended</span><span><i class="sr-absent"></i> ${fmt(j.absent)} Not mentioned</span>${j.unknown?`<span><i class="sr-unknown"></i> ${fmt(j.unknown)} Returned, not yet read.</span>`:""}`}</div></div>`}).join("")}</div><p class="sr-note">Extended engines are measured separately; these answers do not contribute to the standard mention rate.</p></div>`;
  }
  function extendedQuestionRows(s,qs,href){
    return qs.map(q=>`<div class="sr-ext-qrow" data-sr-extended-question="${attr(q.id??q.slot)}"><strong>${esc(q.text)}</strong><div class="sr-ext-qengines">${s.optional.map(o=>{const rows=q.rows.filter(a=>seat(a.engine)===o.id),n=rows.filter(returned).length,v=rows.filter(valid),h=v.filter(a=>mention(a)).length;const read=rows.find(a=>returned(a)&&(a.answer_text||a.answer_excerpt));return `<div class="sr-ext-qengine"><span>${esc(o.name)}</span><div class="sr-qcell"><div>${rows.length?rows.map(a=>{const v=verdict(a);return `<i class="sr-${v}" title="${esc(legend.find(x=>x[0]===v)?.[1])}"></i>`}).join(""):"<span>—</span>"}</div></div><small>${v.length?fmt(h)+" / "+fmt(v.length)+" mentioned":n?"Mention judgment unavailable":rows.length?"No answer returned":"Answer records unavailable"}</small>${read&&q.id!=null?anchor("Read answer →",href(q.id,read.engine)):""}</div>`}).join("")}</div></div>`).join("");
  }
  function extendedQuestions(s,href){if(!s.optional.length)return "";const qs=s.extQuestions;return `<div class="sr-extended-section"><h3>Extended-engine answers by question</h3><div class="sr-panel sr-ext-qtable">${qs.length?extendedQuestionRows(s,qs.slice(0,5),href):"<p class='sr-empty'>Question records unavailable.</p>"}${qs.length>5?`<details class="sr-more"><summary>Show all ${fmt(qs.length)} extended-engine questions</summary>${extendedQuestionRows(s,qs.slice(5),href)}</details>`:""}</div></div>`;}
  function cleanExcerpt(value) {
    return value
      .replace(/(?<=\p{L}|\p{N})\[Highlight (?:start|end)\](?=\p{L}|\p{N})/giu, " ")
      .replace(/\[Highlight (?:start|end)\]/gi, "")
      .replace(/\b(AI Overviews?)(?=AI Mode\b)/gi, "$1 ")
      // Keep URLs and email addresses intact when restoring prose spacing.
      .replace(/(?:https?:\/\/|www\.)[^\s<>]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|([,;:!?])(?=[A-Za-z])|(?<=[a-z]{2})(\.)(?=[A-Z][a-z])/g,
        (match, punctuation, period) => punctuation || period ? match + " " : match)
      .trim();
  }
  function render(ctx){
    const {m,points,previous,split,answerHref,backHref,compareHref,actions,sources,readText,canFix}=ctx;
    const s=recordSet(m),w=m.window,standardHead=windowHeadline(m),win=windowValue(m),before=previous&&!split(previous,m)?recordSet(previous):null;
    const prevWin=before?windowValue(previous):null;
    const ranked=s.qs.slice().sort((a,b)=>(a.n?a.h/a.n:Infinity)-(b.n?b.h/b.n:Infinity)||String(a.slot||a.id||"").localeCompare(String(b.slot||b.id||""),"en",{numeric:true}));
    const quiet=ranked.find(q=>q.n>=3&&q.h===0);
    const matched=Array.isArray(actions?.drafts)?actions.drafts[0]:null;
    const fixedAnswer=matched?.evidenceId?s.answers.find(a=>sameId(a.answer_id,matched.evidenceId)):null;
    const excerptFor = a => cleanExcerpt(readText(a) || "");
    const hasFixedExcerpt = fixedAnswer && excerptFor(fixedAnswer);
    const qEvidence=hasFixedExcerpt?s.qs.find(q=>q.rows.includes(fixedAnswer)):ranked.find(q=>q.rows.some(excerptFor));
    const answer=hasFixedExcerpt?fixedAnswer:qEvidence?.rows.find(excerptFor);
    const excerpt=answer?excerptFor(answer):"";
    const status=s.r.status==="partial"?"Partial":"Completed";
    const seats=s.standard.length;
    const setLabel=s.historical?"Historical engine set":"Standard engine pool";
    const heroName=s.r.brand_name||ctx.brandName;
    const singleText=s.headline===null?(s.headlineBlock?.reason||"Single-snapshot headline unavailable.")+" The rolling-window score below is measured separately.":`${fmt(s.h)} mentions in ${fmt(s.n)} valid answers`;
    const basis=answerBasis(s), qCoverage=questionCoverage(s,heroName);
    const composition=[s.qCount!=null?fmt(s.qCount)+" buyer questions":null,(seats?seats+" "+(s.historical?"historical":"standard")+(seats===1?" engine":" engines"):"Engine selection unavailable")+(s.optional.length?" + "+s.optional.length+" extended" : ""),s.rounds!=null?fmt(s.rounds)+" rounds":null].filter(Boolean).join(" · ");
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
    const coverageNote="The snapshot rate uses valid mention judgments from this snapshot’s standard-engine answers. Missing answers and AI Overviews that did not appear are excluded. Optional engines are measured separately.";
    return `<div class="sr-report" data-sr-run="${attr(s.r.run_id)}">
<div class="sr-context"><div>${anchor("← "+ctx.originLabel,backHref,"sr-back")} <span class="sr-muted">/ Snapshot report</span></div><div>${button("Export brief","srExport")}${anchor("Read AI Answers →",answerHref(),"sr-btn sr-primary")}</div></div>
<header class="sr-hero"><div><div class="sr-kicker">${ctx.latest?"Latest snapshot":"Historical snapshot"} · ${date(s.r.started_at,true)}</div><h1>${esc(heroName)}</h1><p>AI visibility report · ${esc(composition)}</p></div><span class="sr-tag ${status==="Partial"?"sr-partial":"sr-good"}">● ${status} snapshot</span></header>
<section class="sr-decision sr-panel"><div class="sr-decision-main"><div class="sr-label">Standard-engine mention rate <span class="sr-tag">This snapshot</span></div><div class="sr-score">${pct(s.headline)}</div><strong class="sr-basis">${esc(basis)}</strong><p>${esc(s.headline===null?singleText:"The rate measures where your brand was named, not whether it was recommended.")}</p>${s.headline!==null?`<div class="sr-meter"><i style="width:${s.headline}%"></i></div>`:""}</div>
<div class="sr-decision-right"><h2>${esc(qCoverage.title)}</h2>${qCoverage.detail?`<p class="sr-small">${esc(qCoverage.detail)}</p>`:""}
${s.classified>0?`<p>${fmt(s.recommended)} of ${fmt(s.classified)} classified answers recommended the brand. ${s.classified<s.back?"Returned answers that have not been classified stay separate.":""}</p><div class="sr-split" aria-label="Answer classification">${recParts.map(([label,v,cls])=>`<i class="sr-${cls}" style="width:${v/s.back*100}%"></i>`).join("")}</div><div class="sr-class-stats">${recParts.map(([label,v,cls])=>`<div><strong>${fmt(v)}</strong><span><i class="sr-${cls}"></i>${label}</span></div>`).join("")}</div><p class="sr-small">${fmt(s.back)} returned answers in available ${s.historical?"historical":"standard"} records; ${fmt(s.classified)} classified.</p>`: `<p>Recommendation classifications are not available for these returned answers yet.</p>`} </div></section>
<div class="sr-coverage"><span><b>${fmt(s.primary)}</b> main-engine answers returned</span>${s.app!=null?`<span><b>${fmt(s.app)} / ${fmt(s.plannedAio)}</b> AI Overviews appeared</span>`:""}<span>${esc(setLabel)} · ${fmt(s.n)} available valid answers</span></div><p class="sr-note">${esc(coverageNote)}</p>
${extendedSummary(s)}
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
<div class="sr-panel sr-window"><div class="sr-window-headline"><div class="sr-window-head"><div><h3>Mention rate trajectory</h3><div class="sr-kicker">${count(w?.runs_included)?`Last ${fmt(w.runs_included)} ${w.runs_included===1?"run":"runs"} · ${date(w.from)} – ${date(w.to)}`:"Window unavailable"}</div></div><strong>${pct(win?.rate)}</strong></div>${plot(points,null,split)}<p class="sr-small">${transitions?"Run format changed or measurement gap. Lines stop where runs cannot be compared.":points.length===1?"First eligible point is a baseline, not a trend.":"The chart uses a fixed 0–100% scale. Each point pools valid standard-engine answers from its own rolling window."}</p>${standardHead?`<p class="sr-small">${fmt(standardHead.hits)} mentions in ${fmt(standardHead.returned)} valid window answers.</p>`:""}</div><div class="sr-engine-trends"><h3>By standard engine</h3>${s.standard.map(([id,name,color])=>`<div class="sr-trend-row"><strong><i class="sr-swatch" style="background:${color}"></i>${esc(name)}</strong>${plot(points,id,split)}<span>${pct(windowValue(m,id)?.rate)}</span></div>`).join("")}${s.google?`<p class="sr-small">Google AI Mode is the Google trend. AI Overviews are not a separate trend line.</p>`:""}</div></div>${extendedWindow(s,m,points,split)}</section>
<section id="sr-engines" class="sr-section">${heading("03 · Single snapshot","Performance by engine","Counts refer only to the selected history record. Google AI Mode and AI Overviews are separate surfaces.")}
<div class="sr-panel sr-engine-table"><div class="sr-engine-head"><span>Engine</span><span>Mention rate</span><span>Mentions / valid</span><span>Returned</span></div>
${[...s.byEngine.values()].map(e=>`<div class="sr-engine-row" data-sr-standard-engine="${attr(e.id)}"><strong><i class="sr-swatch" style="background:${e.color}"></i>${esc(e.name)}${e.id==="deepseek"?" · Historical":""}</strong><div class="sr-engine-meter"><div class="sr-meter"><i style="background:${e.color};width:${rate(e.h,e.n)??0}%"></i></div><b>${pct(rate(e.h,e.n))}</b></div><span class="sr-count">${e.observed?fmt(e.h)+" / "+fmt(e.n):"—"}<small>${e.observed&&e.n<20?"Small sample":"Valid judgments"}</small></span><span class="sr-count">${e.observed?fmt(e.returned)+(s.qCount&&s.rounds?" / "+fmt(s.qCount*s.rounds):""):"—"}<small>${e.observed?"Returned":"Detail unavailable"}</small></span>${e.id==="ai_mode"?`<div class="sr-aio">AI Overviews: ${s.app!=null?fmt(s.app)+" of "+fmt(s.plannedAio)+" appeared. ":s.aioReturned?fmt(s.aioReturned)+" returned. ":"Detail unavailable. "}${s.aioN?fmt(s.aioHits)+"/"+fmt(s.aioN)+" valid answers mentioned the brand ("+pct(rate(s.aioHits,s.aioN))+").":""} ${s.app===0?"No AI Overviews score.":""}</div>`:""}</div>`).join("")}
 </div><p class="sr-note">${esc(coverageNote)}</p>${extendedEngineTable(s)}</section>
<section id="sr-questions" class="sr-section">${heading("04 · Question-by-question","Where buyers found you","Start with the questions where the brand was least visible. Read an original answer before making a change.",anchor("AI Answers →",answerHref()))}<div class="sr-legend">${legend.map(([cl,label])=>`<span><i class="sr-${cl}"></i>${esc(label)}</span>`).join("")}</div><div class="sr-panel sr-qtable" style="--sr-seat-count:${Math.max(1,s.standard.length)}"><div class="sr-qhead"><span>Buyer question</span>${s.standard.map(([id,name])=>`<span>${esc(name)}</span>`).join("")}<span>Mentions</span><span></span></div>${ranked.length?questionRows(s,ranked.slice(0,5),answerHref):"<p class='sr-empty'>Question records unavailable.</p>"}${ranked.length>5?`<details class="sr-more"><summary>Show all ${fmt(ranked.length)} questions</summary>${questionRows(s,ranked.slice(5),answerHref)}</details>`:""}</div>${extendedQuestions(s,answerHref)}</section>
<section id="sr-rivals" class="sr-section">${heading("05 · Competitive evidence","Who appears alongside you","Brand mentions can overlap. The competitive share denominator is the source's own measured-answer pool.",ctx.rivalsHref?anchor("Rivals & Sources →",ctx.rivalsHref):"")}<div class="sr-two"><article class="sr-panel sr-padded"><h3>Brand mention share</h3><p class="sr-scope">From this snapshot alone.</p>${rivals.length?`<p>n=${fmt(share.total_answers)} measured answers</p>${rivals.map(r=>`<div class="sr-rival-row"><span>${esc(r.name)}${r.you?" (You)":""}</span><div class="sr-meter"><i style="width:${rate(r.mentions,share.total_answers)}%;background:${r.you?"var(--cm-accent)":"var(--cm-muted)"}"></i></div><strong>${pct(rate(r.mentions,share.total_answers))}<small>${fmt(r.mentions)}/${fmt(share.total_answers)}</small></strong></div>`).join("")}`:"<p>Competitive share records are unavailable for this snapshot.</p>"}</article><article class="sr-panel sr-padded"><h3>Top cited sources</h3>${list(sources).length?list(sources).slice(0,4).map(x=>`<div class="sr-source-row"><span>${esc(x.domain)}</span><strong>${fmt(x.count)} cites</strong></div>`).join(""):"<p>No recorded source domains are available.</p>"}</article></div></section>
<section id="sr-actions" class="sr-section">${heading("06 · From evidence to follow-up","Actions & retests","Keep original evidence, publication records and comparable measurements together.",ctx.fixHref?anchor("Open Fix & Rewrite →",ctx.fixHref):"")}
<div class="sr-panel sr-actions">${list(actions?.drafts).length?list(actions.drafts).slice(0,3).map(draftLine).join(""):`<div class="sr-action-row"><div><strong>${canFix?(actionsKnown?"No evidence-linked draft ready":"Linked draft records unavailable"):"Review your original answers"}</strong><p>Inspect buyer questions and their original evidence before deciding whether your own site needs to change.</p></div>${anchor("Read answers →",answerHref(),"sr-btn")}</div>`}${quiet?`<div class="sr-action-row"><div><strong>Observe buyer-question coverage</strong><p>${esc(quiet.text)} · ${fmt(quiet.h)}/${fmt(quiet.n)} valid answers. No specific page change established from this observation.</p></div>${quiet.id!=null?anchor("Read answers →",answerHref(quiet.id),"sr-btn"):""}</div>`:""}</div>
${publishedRecords.length?`<div class="sr-panel sr-actions sr-pub">${publishedRecords.map(d=>`<div class="sr-action-row"><div><strong>${esc(d.title)}</strong><p>Published ${date(d.at,true)} — ${d.url?anchor(d.url,d.url):""}</p><p>${esc(d.retestLabel||"No linked retest result.")}</p></div>${d.canCompare?button("View answer comparison","publicationComparison",d.id):anchor("Open fix →",d.href,"sr-btn")}</div>`).join("")}</div>`: `<div class="sr-progress-grid"><article class="sr-panel sr-padded"><span class="sr-mini-kicker">01 · Review the evidence</span><h3>${matched?"Draft to review":"Review evidence"}</h3><p>Check the original answer and specific change before editing your site.</p></article><article class="sr-panel sr-padded"><span class="sr-mini-kicker">02 · Record publication</span><h3>${actionsKnown?"No publication recorded.":"Publication records unavailable."}</h3><p>Record the actual URL and date after making a change on your site.</p></article><article class="sr-panel sr-padded"><span class="sr-mini-kicker">03 · Compare after retest</span><h3>No linked result yet.</h3><p>Review the same question and engine after a separately confirmed retest.</p></article></div>`}
<p class="sr-note">CitMark does not publish changes to your site. A difference in returned answers is an observation, not proof of a cause.</p></section>
<section id="sr-method" class="sr-section">${heading("07 · Method","How this was measured")}<details class="sr-panel sr-method"><summary>Measurement rules and coverage</summary><p>Only returned answers with an available mention judgment contribute to the mention rate. Missing answers do not count as negative judgments. Rates from recent windows use the server projection, not extrapolated per-run values. Comparing snapshots requires the same question set, engine set and rounds; format changes split the trajectory.</p><p>AI Overviews only count when they appeared. If exact AI Mode records are unavailable for this snapshot, the single-snapshot aggregate is withheld rather than substituted with the window.</p></details></section></div>`;
  }
  function brief(ctx){
    const s=recordSet(ctx.m),v=windowValue(ctx.m),qCoverage=questionCoverage(s,s.r.brand_name||ctx.brandName);
    const measuredBasis=answerBasis(s,true);
    const x=windowHeadline(ctx.m,"extended"),standardHead=windowHeadline(ctx.m);
    const actionLines=list(ctx.actions?.drafts).map(d=>d.title).concat(list(ctx.actions?.publications).map(d=>"Published "+date(d.at,true)+" — "+d.url));
    // 空态回退与报告页 #sr-actions 逐字对齐：简报 Actions 节永不裸空。
    const actionFallback=[!ctx.canFix?"Review your original answers":ctx.actions?.available===true?"No evidence-linked draft ready":"Linked draft records unavailable","Inspect buyer questions and their original evidence before deciding whether your own site needs to change."];
    // ②单成员窗并一（PD 定字）：n=1 时窗即本跑——删滚动行、快照行
    // 并作一句；n>=2 时滚动行标签带成员数。标准池与扩展区同规。
    // {x} of {y} = returned of planned，planned 按题数×轮数×腿数推导
    // （与后端 {m} 同口径）；推导不出则不并一、不编数。
    const winN=count(ctx.m?.window?.runs_included)?ctx.m.window.runs_included:null;
    const plannedFor=legs=>s.qCount&&s.rounds?s.qCount*s.rounds*legs:null;
    const mergedLine=(rateVal,ret,planned)=>rateVal!=null&&ret!=null&&planned?`This snapshot · the only one in the window: ${pct(rateVal)} · ${fmt(ret)} of ${fmt(planned)} answers returned.`:null;
    const stdMerged=winN===1?mergedLine(s.headline,s.n,plannedFor(s.set.standardIds.length)):null;
    const extMerged=winN===1?mergedLine(s.extendedHeadline,s.extendedBack,plannedFor(s.set.extendedIds.length)):null;
    const rollingTitle=winN!=null&&winN>=2?`Rolling window · ${fmt(winN)} snapshots`:"Rolling window";
    const snapLine=s.headline==null?(s.headlineBlock?.reason||"Single-snapshot headline unavailable."):(stdMerged||"Mention rate: "+pct(s.headline));
    const extRolling=winN===1?(extMerged?[extMerged]:x?[]:["Extended-engine window unavailable."]):[x?`${rollingTitle}: ${pct(x.rate)} · ${fmt(x.hits)}/${fmt(x.returned)} valid answers`:"Extended-engine window unavailable."];
    return [["Snapshot",[date(s.r.started_at,true),snapLine,measuredBasis+(s.n>0?".":""),...(!qCoverage.full?[qCoverage.title,qCoverage.detail].filter(Boolean):[])]],...(winN===1?[]:[[rollingTitle,[standardHead?pct(standardHead.rate)+" · "+fmt(standardHead.hits)+"/"+fmt(standardHead.returned)+" valid answers":"Window rate unavailable."]]]),...(s.optional.length?[["Selected extended engines",["This snapshot: "+pct(s.extendedHeadline)+" · "+fmt(s.extendedH)+"/"+fmt(s.extendedN)+" valid answers",...s.optional.map(o=>o.name+": "+(o.known?fmt(o.h)+"/"+fmt(o.n)+" valid, "+fmt(o.returned)+" returned":"answer detail unavailable")),...extRolling,"Excluded from the standard mention rate."]]]:[]),["Actions",actionLines.length?actionLines:actionFallback]];
  }
  window.CitMarkSnapshotReport=Object.freeze({render,recordSet,selection,windowHeadline,windowLeg,windowValue,rawReturned,brief});
})();
