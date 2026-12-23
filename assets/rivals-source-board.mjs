// Rivals only. The current read model groups URLs/provenance by domain.
// Never attach a domain-level answer, tally or tracking mark to an arbitrary page.
const lists = [['new','To contact'],['sent','Sent'],['cited','Cited'],['research','Research leads']];
const arr = x => Array.isArray(x) ? x : [];
const text = x => typeof x === 'string' ? x.trim() : '';
const natural = x => Number.isSafeInteger(x) && x >= 0;
const escape = x => String(x ?? '').replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const distinct = x => [...new Set(x)];
const belongs = (a,b) => b && (a === b || a.endsWith('.'+b));
export function address(raw) {
  try {
    const u = new URL(raw);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return '';
    const h = u.hostname.replace(/^www\./,'');
    if ((/(^|\.)google\.[a-z.]+$/i.test(h) && /^\/(?:goto|url)(?:\/|$)/i.test(u.pathname)) ||
        h === 'vertexaisearch.cloud.google.com' || h === 'grounding-api-redirect') return '';
    u.hash = '';
    return u.href;
  } catch { return ''; }
}
const host = u => {try {return new URL(u).hostname.toLowerCase().replace(/^www\./,'');} catch {return ''; } };
const dom = d => !text(d) || /[\s\/?#@]/.test(d) ? '' : host('https://'+d);
const pageKey = (q,e) => JSON.stringify([q,e]);
const listedUrls = r => distinct([r.url, r.source_url, ...arr(r.cited_urls), ...arr(r.urls), ...arr(r.citation_urls)]
  .map(x=>address(typeof x === 'string' ? x : x?.url)).filter(Boolean));
const status = r => r.tracking_state === 'cited' || r.cited === true || Number.isFinite(Date.parse(r.cited_at)) ? 'cited'
  : ['sent','replied'].includes(r.tracking_state) ? 'sent'
  : ['new','drafted'].includes(r.tracking_state) ? 'new' : 'research';

export function sourceRows({data, brand, answers, engineLabel}) {
  const run = data.run_id, byQuestion = new Map(), rows = [];
  const validBrand = x => x && (!x.brand_id || x.brand_id === brand.id) && (!x.brand_name || x.brand_name === brand.name);
  const rivals = Object.values(brand.competitor_domains || {}).map(d=>dom(d)||host(address(d))).filter(Boolean);
  const own = dom(brand.domain)||host(address(brand.domain));
  const knownRivals = new Map(Object.entries(brand.competitor_domains || {}).filter(([,d])=>dom(d)||host(address(d))).map(([k,d])=>[k.toLowerCase(),d]));
  for (const a of answers) {
    if (!validBrand(a) || a.status !== 'ok' || (a.run_id && a.run_id !== run) || !text(a.question_text) || !text(a.engine)) continue;
    const k = pageKey(a.question_text,a.engine);
    if (!byQuestion.has(k)) byQuestion.set(k,[]);
    byQuestion.get(k).push(a);
  }
  const seen = new Set();
  for (const [collection, none] of [[data.opportunities,false],[data.none_layer,true]]) {
    for (const r of arr(collection)) {
      if (!validBrand(r) || (r.run_id && r.run_id !== run)) continue;
      const d = dom(r.source_domain || r.domain);
      // Contract yields at most one row per domain; a gap takes precedence over its annotation.
      if (!d || seen.has(d)) continue;
      seen.add(d);
      const urls = listedUrls(r).filter(u => host(u) === d), urlSet = new Set(urls);
      const provenance = arr(r.provenance).filter(p=>p && p.run_id===run && text(p.question) && text(p.engine));
      const questions = distinct(provenance.map(p=>p.question)), sourceN = questions.length || (natural(r.questions_count) ? r.questions_count : null);
      const domainsKnown = provenance.length && provenance.every(p=>arr(p.cited_competitors).length && p.cited_competitors.every(c=>knownRivals.has(text(c).toLowerCase())));
      const rival = r.source_type === 'S5' || rivals.some(other=>belongs(d,other));
      const self = belongs(d, own);
      const thirdParty = !rival && !self && !!own && !!domainsKnown && /^S[123467]$/.test(r.source_type);
      // Only successful answers from the same run/question/engine that explicitly cite
      // this host qualify. Keep each original once, not once per duplicate round/URL.
      const evidence = [], used = new Set();
      for (const p of provenance) {
        for (const a of byQuestion.get(pageKey(p.question,p.engine)) || []) {
          if (used.has(a.answer_id || a) || a.engine === 'ai_mode' || !text(a.answer_text)) continue;
          const exact = distinct(arr(a.summary?.citation_urls).map(address).filter(u=>urlSet.has(u)));
          if (!exact.length && !arr(a.summary?.citation_hostnames).map(dom).includes(d)) continue;
          used.add(a.answer_id || a); evidence.push({question:p.question, engine:engineLabel(p.engine), body:a.answer_text, exact});
        }
      }
      const state = status(r);
      const reason = self ? 'Your own site' : rival ? 'Rival-owned source' : none ? 'No gap recorded' : !urls.length ? 'Page URL unavailable'
        : !thirdParty ? 'Third-party ownership not confirmed' : !evidence.some(a=>a.exact.length) ? 'No original linked to a specific page' : '';
      // Historical state is domain-scoped. Do not spread one mark over every URL.
      if (!rival && !self && !none && ['sent','cited'].includes(state)) {
        rows.push({list:state,domain:d,urls,n:sourceN,scope:'source',evidence,reason:'Recorded for this domain'});continue;
      }
      const verified = new Set();
      if (!reason && state === 'new') {
        for (const u of urls) {
          const ev = evidence.filter(a=>a.exact.includes(u));
          if (!ev.length) continue;
          verified.add(u);
          rows.push({list:'new',domain:d,urls:[u],scope:'page',n:new Set(ev.map(a=>a.question)).size,evidence:ev,reason:''});
        }
      }
      const unpaired = urls.filter(u=>!verified.has(u));
      if (!verified.size || unpaired.length) rows.push({list:'research',domain:d,urls:unpaired,scope:'source',n:sourceN,evidence,
        reason:reason || (state==='research'?'Observation only':'No original linked to a specific page')});
    }
  }
  return rows;
}

function button(label, cmd, arg='', opts='') {
  return '<button type="button" data-rs="'+cmd+'" data-arg="'+escape(arg)+'" '+opts+'>'+escape(label)+'</button>';
}
function anchor(u) {return '<a target="_blank" rel="noopener noreferrer" href="'+escape(u)+'">'+escape(u)+'</a>';}
function counter(i,len,cmd,what) {
  return len < 2 ? '' : '<div class="rs-switch">'+button('←',cmd,-1,'aria-label="Previous '+what+'" '+(!i?'disabled':''))+
    '<span>'+escape(what)+' '+(i+1)+' of '+len+'</span>'+button('→',cmd,1,'aria-label="Next '+what+'" '+(i===len-1?'disabled':''))+'</div>';
}
function boundary(list) {
  return list==='research' ? 'Research only. No outreach action is available.' : 'Review only. No outreach will be sent.';
}
function detail(r, pi, ai) {
  const u=r.urls[pi], a=r.evidence[ai], direct=!!u && !!a?.exact.includes(u);
  return '<div class="rs-detail" role="region" aria-label="Source detail"><h4>'+ (r.scope==='page'?'Cited page':'Pages recorded for this source')+'</h4>'+
    (u?anchor(u):'<p>No page URL was provided.</p>')+counter(pi,r.urls.length,'url','page')+
    '<h4>'+(r.scope==='page'?'Original answer':'Original answers citing this domain')+'</h4>'+
    (a?'<p class="rs-question">'+escape(a.question)+'</p><p class="rs-small">'+escape(a.engine)+
      (r.scope==='source'&&!direct?' · Domain-level evidence; not a verified citation of this page.':'')+'</p><blockquote>'+escape(a.body)+'</blockquote>':
      '<p>No matched original answer is available.</p>')+
    counter(ai,r.evidence.length,'answer','answer')+'<p class="rs-small">'+boundary(r.list)+'</p></div>';
}
export function mountSourceBoard(root, rows) {
  const counts = Object.fromEntries(lists.map(([s])=>[s,rows.filter(r=>r.list===s).length]));
  let active=counts.new?'new':counts.research?'research':counts.sent?'sent':counts.cited?'cited':'new',query='',sort='questions',page=1,expanded=-1,pi=0,ai=0;
  root.innerHTML='<div class="rs-tabs" role="group" aria-label="Source lists"></div><p class="rs-small" data-rs-boundary></p><div class="rs-tools"><label class="rs-search"><span>Search this list</span><input type="search" placeholder="Domain or URL" autocomplete="off"></label><label>Sort by<select><option value="questions">Most buyer questions</option><option value="domain">Domain A–Z</option></select></label></div>'+
    '<div class="rs-pages"><span class="rs-small" role="status" aria-live="polite"></span><div>'+button('←','page',-1,'aria-label="Previous page"')+button('→','page',1,'aria-label="Next page"')+'</div></div><div class="rs-results"></div>'+
    '<form class="rs-jump"><label>Page <input type="number" required min="1" step="1" inputmode="numeric"></label><span></span><button type="submit">Go</button><small>10 per page</small></form>';
  const find=s=>root.querySelector(s), tabs=find('.rs-tabs'), results=find('.rs-results'), jump=find('.rs-jump'), jumpInput=jump.querySelector('input'), previous=find('[data-arg="-1"]'), next=find('[data-arg="1"]');
  function paint(focus) {
    const matches=rows.map((r,i)=>({r,i})).filter(({r})=>r.list===active && (!query || [r.domain,...r.urls].some(x=>x.toLowerCase().includes(query.toLowerCase()))));
    matches.sort((a,b)=>(sort==='questions'?(b.r.n??-1)-(a.r.n??-1):0)||a.r.domain.localeCompare(b.r.domain,'en')||(a.r.urls[0]||'').localeCompare(b.r.urls[0]||'','en'));
    const pages=Math.max(1,Math.ceil(matches.length/10));page=Math.min(Math.max(1,page),pages);
    const start=(page-1)*10,end=Math.min(start+10,matches.length);
    tabs.innerHTML=lists.map(([key,label])=>button(label+' '+counts[key],'tab',key,'aria-pressed="'+(key===active)+'"')).join('');
    find('[data-rs-boundary]').textContent=boundary(active);
    previous.disabled=page===1;next.disabled=page===pages;
    find('[role=status]').textContent=matches.length?(start+1)+'–'+end+' of '+matches.length+(query?' matching entries':' entries'):(query?'No matches':'0 entries');
    jump.hidden=pages===1;jumpInput.max=String(pages);jumpInput.value=String(page);jump.querySelector('span').textContent='of '+pages;
    results.innerHTML=matches.slice(start,end).map(({r,i})=>{
      const checked=i===expanded, first=r.urls[0];
      return '<article class="rs-entry"><div class="rs-line"><div><strong>'+escape(r.domain)+'</strong><span class="rs-path" title="'+escape(first||'')+'">'+escape(first||'Domain only')+'</span>'+(r.reason?'<span class="rs-reason">'+escape(r.reason)+'</span>':'')+'</div><span class="rs-n">'+(r.n==null?'Buyer questions unavailable':r.n+' buyer question'+(r.n===1?'':'s'))+'</span>'+
        button(checked?'Close':'Inspect','inspect',i,'aria-expanded="'+checked+'" aria-label="'+(checked?'Close':'Inspect')+' '+escape(r.domain)+'"')+'</div>'+(checked?detail(r,pi,ai):'')+'</article>';
    }).join('') || '<p class="rs-empty">'+(query?'No matching sources.':({new:'No verified page to contact.',sent:'No entries.',cited:'No entries.',research:'No domain-only leads.'}[active]))+'</p>'+(query?'<p class="rs-small">Try another domain or clear the search.</p>':'');
    if (focus) {
      const target=find(focus);
      (target?.disabled ? target.parentElement.querySelector('button:not(:disabled)') : target)?.focus({preventScroll:true});
    }
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-rs]');if(!b||!root.contains(b))return;
    const cmd=b.dataset.rs,arg=b.dataset.arg;let focus='[data-rs="'+cmd+'"][data-arg="'+arg+'"]';
    if(cmd==='tab'){active=arg;page=1;query='';find('[type=search]').value='';expanded=-1;}
    if(cmd==='page'){page+=Number(arg);expanded=-1;}
    if(cmd==='inspect'){expanded=expanded===Number(arg)?-1:Number(arg);pi=ai=0;}
    if(cmd==='url')pi+=Number(arg);
    if(cmd==='answer')ai+=Number(arg);
    paint(focus);
  });
  find('[type=search]').addEventListener('input',e=>{query=e.target.value.trim();page=1;expanded=-1;paint();});
  find('select').addEventListener('change',e=>{sort=e.target.value;page=1;expanded=-1;paint();});
  jump.addEventListener('submit',e=>{e.preventDefault();if(!jumpInput.validity.valid)return;page=Number(jumpInput.value);expanded=-1;paint();});
  paint();
}
