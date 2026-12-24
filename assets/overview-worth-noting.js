/* Overview-only anomaly derivation; terminal report inputs, never a live queue. */
(function (root) {
  "use strict";
  const labels = {chatgpt:"ChatGPT", gemini:"Gemini", aio:"Google AIO / AI Mode",
    perplexity:"Perplexity", bing_aimode:"Bing AI Mode", claude:"Claude Haiku",
    grok_web:"Grok", meta_ai:"Meta AI", deepseek:"DeepSeek", claude_sonnet:"Claude Sonnet"};
  const canon = id => ({ai_mode:"aio", grok:"grok_web", haiku:"claude"})[id] || id;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const complete = r => !!r && ["done","partial","complete","completed"].includes(r.status);
  const text = v => typeof v === "string" && v.trim() !== "";
  const key = a => a?.slot ?? a?.question_id ?? a?.question_text;
  function sameFormat(a,b) {
    if (!complete(a) || !complete(b) || a.run_id === b.run_id || a.brand_id !== b.brand_id ||
        !text(a.question_set_hash) || a.question_set_hash !== b.question_set_hash ||
        !Number.isSafeInteger(a.rounds) || a.rounds <= 0 || a.rounds !== b.rounds ||
        !Array.isArray(a.engines) || !Array.isArray(b.engines) ||
        !a.engines.length || !a.engines.every(text) || !b.engines.every(text)) return false;
    return JSON.stringify([...new Set(a.engines)].sort()) === JSON.stringify([...new Set(b.engines)].sort());
  }
  function absentEngines(run) {
    const p = run?.progress;
    if (!complete(run) || !Array.isArray(run.engines) || p?.reconciled !== true ||
        !p.per_engine || typeof p.per_engine !== "object") return [];
    // Google has two surfaces but is a single engine row. AIO zero while
    // AI Mode returned is not an engine absence.
    const groups = new Map();
    for (const id of new Set(run.engines)) {
      const engine = canon(id);
      if (!Object.hasOwn(labels,engine)) continue;
      if (!groups.has(engine)) groups.set(engine,[]);
      groups.get(engine).push(p.per_engine[id]);
    }
    return [...groups.entries()].filter(([, legs]) => legs.every(e =>
      e && count(e.total) && e.total > 0 && e.done === e.total &&
      count(e.succeeded) && e.succeeded === 0 && e.failed === e.total))
      .map(([engine]) => ({type:"engine", engine, label:labels[engine]}));
  }
  function questionStats(model) {
    const run = model?.run, all = model?.overviewAnswers;
    const rec = run?.rec;
    // A classification in progress, absent/incomplete originals, or a
    // contradictory question tally cannot attest that a question went to zero.
    if (!complete(run) || !Array.isArray(all) || rec?.state !== "done" ||
        !Array.isArray(rec.by_question)) return [];
    const ok = all.filter(a => a?.status === "ok");
    if (run.progress?.reconciled !== true || run.progress.succeeded !== ok.length ||
        ok.some(a => !text(a.answer_id) || !text(a.question_id) || !text(a.question_text)) ||
        new Set(ok.map(a => a.answer_id)).size !== ok.length) return [];
    const qs = new Map(), bad = new Set(), recs = new Map(), ambiguous = new Set();
    for (const r of rec.by_question) {
      if (!text(r?.question_id)) continue;
      if (recs.has(r.question_id)) ambiguous.add(r.question_id);
      recs.set(r.question_id,r);
    }
    for (const a of ok) {
      if (!text(a.question_id) || !text(a.question_text) || !text(String(key(a) ?? ""))) continue;
      const id = a.question_id;
      const r = qs.get(id) || {id, key:String(key(a)), slot:a.slot ?? null, question:a.question_text, rows:[]};
      if (r.question !== a.question_text || r.key !== String(key(a))) bad.add(id);
      r.rows.push(a);
      qs.set(id,r);
    }
    const out = [];
    for (const q of qs.values()) {
      const n = q.rows.length, r = recs.get(q.id);
      if (bad.has(q.id) || ambiguous.has(q.id) || n < 3 || !r || r.n !== n ||
          ![r.recommended,r.mentioned_only,r.not_mentioned].every(count) ||
          r.recommended+r.mentioned_only+r.not_mentioned !== n ||
          !q.rows.every(a => typeof a.summary?.brand_mentioned === "boolean")) continue;
      const mentioned = q.rows.some(a => a.summary.brand_mentioned) ||
        r.recommended+r.mentioned_only > 0;
      out.push({id:q.id,key:q.key,slot:q.slot,question:q.question,n,mentioned,
        recommended:r.recommended});
    }
    return out;
  }
  function droppedQuestions(current,previous) {
    if (!sameFormat(previous?.run,current?.run) ||
        !(Date.parse(previous.run.started_at)<Date.parse(current.run.started_at))) return [];
    const before = questionStats(previous), after = questionStats(current);
    const oldText = new Map();
    for (const q of before) {
      const k=JSON.stringify([q.slot,q.question]);
      if (!oldText.has(k)) oldText.set(k,[]);
      oldText.get(k).push(q);
    }
    const currentSlots=new Map();
    for(const q of after) {
      const k=JSON.stringify([q.slot,q.question]);
      currentSlots.set(k,(currentSlots.get(k)||0)+1);
    }
    return after.flatMap(q => {
      if(q.mentioned) return [];
      let old=before.find(x=>x.id===q.id && x.question===q.question);
      // Run-specific IDs can differ. A matching unique slot + verbatim
      // question within the exact same question-set hash is also a proof.
      if (!old && q.slot != null) {
        const k=JSON.stringify([q.slot,q.question]), rows=oldText.get(k);
        if (rows?.length===1 && currentSlots.get(k)===1) old=rows[0];
      }
      if(!old?.mentioned) return [];
      return [{type:"question",id:q.id,key:q.key,question:q.question,
        recommended:old.recommended>0}];
    }).sort((a,b)=>Number(b.recommended)-Number(a.recommended));
  }
  function derive(current,previous) {
    const engines = absentEngines(current?.run), drops = droppedQuestions(current,previous);
    const cards = [...engines,...drops].slice(0,3);
    return {cards, moreQuestions:drops.length-cards.filter(c=>c.type==="question").length};
  }
  root.CitMarkOverviewNotes = Object.freeze({derive,sameFormat,absentEngines,droppedQuestions});
})(typeof window === "undefined" ? globalThis : window);
