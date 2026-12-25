// Fix/retest presentation from V04, without fixture data, fake transitions or writes.
window.CitMarkFixRetest = (() => {
"use strict";
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';');
const day=v=>{const d=new Date(v);return v&&Number.isFinite(d.getTime())?d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):'';};
const E={chatgpt:'ChatGPT',gemini:'Gemini',perplexity:'Perplexity',aio:'Google AI Overviews',ai_mode:'Google AI Mode',bing_aimode:'Bing AI Mode',claude:'Claude Haiku',deepseek:'DeepSeek',meta_ai:'Meta AI',grok_web:'Grok'};
const V={recommended:'Recommended',mentioned_only:'Mentioned, not recommended',not_mentioned:'Not mentioned'};
const answerText=text=>'<p class="original">'+esc(text).replace(/\r/g,'&#13;')+'</p>';
const verdict=v=>'<span class="factsig '+(v==='mentioned_only'?'mention':'')+'">'+esc(V[v]||'Returned, not yet read.')+'</span>';
const btn=(label,act,id,primary=false,end='')=>'<button type="button" class="'+(primary?'primary':'secondary')+'" data-act="'+act+'" data-val="'+esc(id)+'">'+esc(label)+(end?' <span class="linkmark" aria-hidden="true">'+end+'</span>':'')+'</button>';
const state=d=>d._justConfirmed?'Retest queued':d.retest_quote&&['queued','awaiting_confirmation'].includes(d.retest?.state)?'Awaiting confirmation':({queued:'Retest queued',awaiting_confirmation:'Awaiting confirmation',collecting:'Waiting for more snapshots',ready:'Retest ready',failed:'Retest failed'})[d.retest?.state] || (d.publish?'Published':'Draft');
const tag=d=>'<span class="status '+(state(d)==='Retest ready'?'':'neutral')+'">'+esc(state(d))+'</span>';
const pub=d=>'Published '+esc(day(d.publish.published_at))+' — <span class="source-link">'+esc(d.publish.published_url)+'</span>';
const crumb=from=>'<div class="crumb">'+btn('← '+(from==='history'?'Back to History':from==='report'?'Back to snapshot report':'Back to fix'),'backV4Comparison','')+'<i>/</i><strong>Answer comparison</strong></div>';
let openEngine=null,returnTo='case';
function engineSet(c){return Array.from(new Set([...(c?.before?.answers||[]).map(x=>x.engine),...(c?.after?.answers||[]).map(x=>x.engine),...(c?.missing||[]).map(x=>x.engine)]))}
function sidecol(c,key,side){const sr=c[side];let entries=sr?.answers?.filter(x=>x.engine===key)||[];
if(!sr)return '';
return '<section class="side"><div class="side-heading"><h4><span class="sidemark" aria-hidden="true"></span>'+(side==='before'?'Before: ':'After: ')+esc(day(sr.run_started_at))+' snapshot</h4>'+(entries.length?verdict(entries[0].verdict):'')+'</div>'+(entries.length?answerText(entries[0].answer_text):'<div class="missing">No answer returned.</div>')+'</section>'}
function extraCol(items,side,dt){return '<section class="side"><div class="side-heading"><h4>'+side+': '+esc(day(dt))+' snapshot</h4></div>'+items.map(x=>'<div class="extra">'+verdict(x.verdict)+answerText(x.answer_text)+'</div>').join('')+'</section>'}
function engine(d,c,key,i){let b=c.before?.answers?.filter(x=>x.engine===key)||[],a=c.after?.answers?.filter(x=>x.engine===key)||[],open=key===openEngine,notes=(d.comparison_notes||[]).filter(x=>x.engine===key);
return '<section class="engine" id="engine-'+i+'"><button class="engbtn" type="button" aria-expanded="'+open+'" aria-controls="engbody-'+i+'" data-act="toggleV4Engine" data-val="'+esc(key)+'"><span class="num">'+String(i+1).padStart(2,'0')+'</span><span class="engname">'+esc(E[key]||key)+'</span><span class="engstate">'+b.length+' before'+(c.after?' · '+a.length+' after':'')+'</span><span class="chev" aria-hidden="true">⌄</span></button><div class="einner" id="engbody-'+i+'" '+(open?'':'hidden')+'><div class="pairs" '+(!c.after?'style="grid-template-columns:1fr"':'')+'>'+sidecol(c,key,'before')+sidecol(c,key,'after')+'</div>'+notes.map(x=>'<p class="engine-note">'+esc(x.note)+'</p>').join('')+((b.length>1||a.length>1)?'<details class="more"><summary>More answers'+(b.length>1||a.length>1?' · '+esc(String(Math.max(0,b.length-1)+Math.max(0,a.length-1))):'')+'</summary><div class="pairs">'+extraCol(b.slice(1),'Before',c.before?.run_started_at)+(c.after?extraCol(a.slice(1),'After',c.after.run_started_at):'')+'</div></details>':'')+'</div></section>'}
function Compare(d){const c=d.comparison,es=engineSet(c);if(openEngine===null)openEngine=es[0]||'';return crumb(returnTo)+'<header class="hero"><div><div class="kicker">'+(returnTo==='history'?'History · Evidence archive':(returnTo==='report'?'Snapshot report · ':'Fix &amp; Rewrite · ')+esc(d.action_title))+'</div><h1>Answer comparison</h1></div><div class="pubmeta">'+pub(d)+'</div></header><section class="summary-strip"><div><span class="tiny">Retest observation</span>'+tag(d)+'</div>'+(d.retest?.note?'<p class="sentence">'+esc(d.retest.note)+'</p>':'')+'</section><section><div class="ehead"><div><span class="tiny">Buyer question</span><h2>'+esc(c?.question_text||d.claim_excerpt)+'</h2></div></div>'+(c?es.map((e,i)=>engine(d,c,e,i)).join(''):'')+'</section>'}

function shell(html){return '<div class="cm-fix-r5">'+html+'</div>'}
function compare(doc,from,expanded){
 const failed=doc.retest?.state==='failed';
 const d=failed?{...doc,retest:{...doc.retest,note:null},comparison:doc.comparison&&{...doc.comparison,after:null,missing:(doc.comparison.missing||[]).filter(m=>m.side==='before')},comparison_notes:[]}:doc;
 openEngine=expanded; returnTo=from;
 return shell(Compare(d));
}
function quoteOK(q){return !!q&&[q.q,q.e,q.r,q.c,q.n].every(n=>Number.isSafeInteger(n)&&n>0)&&q.q*q.e*q.r===q.c}
function confirmCard(d,can){
 const q=d.retest_quote;
 if(!quoteOK(q))return '';
 return '<article class="fee" aria-labelledby="fee-head"><header class="outcome-head"><h2 id="fee-head">Confirm retest</h2>'+tag(d)+'</header><p class="fee-purpose">Recheck the same buyer questions and compare the new answers with those from before publication.</p><div class="fee-flow"><div><p class="fee-quote">This retest re-runs '+q.q+' questions × '+q.e+' engines × '+q.r+' rounds — '+q.c+' measurements in total.</p><p class="fee-quote"><strong>About '+q.n+' runs from your balance.</strong></p></div>'+(can?btn('Confirm retest','confirmPublicationRetest',d.draft_id,true):'')+'</div></article>'
}
function work(d,c){
 const {record,canPublish,canConfirm,confirmed}=c;
 const rec=record?'<section class="linepart"><div class="record"><h3>Publication record</h3><span class="pubmeta">'+pub(d)+'</span></div></section>':'';
 const cmp=d.comparison?btn('View answer comparison','publicationComparison',d.draft_id,true,'→'):'';
 const link=d.comparison?btn('View answer comparison','publicationComparison',d.draft_id,false,'→'):'';
 const pubForm=canPublish&&!record?'<article class="fee pub-form"><header class="outcome-head"><h2>Publication record</h2></header><p class="fee-purpose">Publish the change on your own site first.</p><p class="pub-tip">Published it on your site? Record where and when.</p><form id="publicationForm"><div class="pub-fields"><label>Published URL<input type="url" id="publicationUrl" required maxlength="2048" autocomplete="url"></label><label>When did you publish it?<input type="date" id="publicationDate" required value="'+esc(c.today)+'" max="'+esc(c.max)+'"></label></div><div class="pub-submit"><p class="pub-note">This records your publication date. It does not publish to your site.</p>'+btn('Record publication','savePublication',d.draft_id,true)+'</div></form></article>':'';
 const queued=confirmed&&!d.retest_quote&&!d.comparison?.after&&!['failed','ready'].includes(d.retest?.state);
 const qcard=d.retest_quote&&['queued','awaiting_confirmation'].includes(d.retest?.state)?confirmCard(d,canConfirm):'';
 const active=queued?'<article class="fee fee-done"><header class="outcome-head"><h2>Retest queued</h2></header><p class="fee-purpose">Once the retest is complete, you can compare the answers here.</p></article>':'';
 const result=d.comparison&&!qcard&&!queued?'<article class="outcome"><div class="outcome-head"><span class="tiny">Retest</span>'+tag(d)+'</div>'+(d.retest?.note&&d.retest.state!=='failed'?'<p class="sentence">'+esc(d.retest.note)+'</p>':'')+'<div class="actions">'+cmp+'</div></article>':'';
 return shell('<div class="casebody body">'+(pubForm||((active||qcard)?'<div class="inline-record">'+rec+'</div>'+active+qcard:result+rec))+((active||qcard)&&link?'<div class="linepart"><div class="record"><h3>Fix evidence</h3>'+link+'</div></div>':'')+'</div>')
}
function history(d){
 return shell('<div class="history-row"><div><div class="tiny">Publication record</div><h3>'+esc(d.action_title||'')+'</h3><p>'+pub(d)+'</p>'+(d.retest?tag(d):'')+'</div>'+btn('View answer comparison','publicationComparison',d.draft_id,false,'→')+'</div>')
}
return Object.freeze({work,compare,history,quoteOK,state});
})();
