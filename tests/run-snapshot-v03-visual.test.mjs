// Compare the production renderer with the checksum-locked original demo.
// Values, rows and sample excerpts are read directly from V03. No network,
// paid requests, private data, or claim of live-account acceptance.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const {chromium}=createRequire(join(root,"qa/package.json"))("playwright");
const reference=readFileSync(resolve(process.argv[2]||""));
assert.equal(createHash("md5").update(reference).digest("hex"),"8954f3e89c34e7971fb8c8acba85b2cb");
const output=resolve(process.argv[3]||"snapshot-v03-visual");
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined});
const source="https://snapshot-reference.invalid", destination="https://snapshot-candidate.invalid";
const alias={grok:"grok_web",haiku:"claude",sonnet:"claude_sonnet"};
const ids=(a)=>a.map(id=>alias[id]||id);
const cases = [
  ["A","growth","full",12,["perplexity","chatgpt"]],
  ["B","team","full",12,["sonnet","haiku","grok","deepseek","perplexity","aio","gemini","chatgpt"]],
  ["C","growth","phase1",9,["sonnet","grok","deepseek","gemini"]],
];
const pages={
  "/dashboard/":["dashboard/index.html","text/html"],
  "/assets/dashboard-editorial.js":["assets/dashboard-editorial.js","text/javascript"],
  "/assets/dashboard-editorial.css":["assets/dashboard-editorial.css","text/css"],
};
const read=(path)=>readFileSync(join(root,path));
async function inspect(name,plan,mode,q,picks,width,shots=true){
  const errors=[], external=[], paths=[];
  const ctx=await browser.newContext({viewport:{width,height:width>500?900:844},deviceScaleFactor:1,reducedMotion:"reduce",serviceWorkers:"block"});
  const brand={id:"b1",name:"Local comparison",domain:"example.org",category_key:"ai_visibility",competitors:[]};
  let packet=null;
  await ctx.route("**/*",async route=>{
    const req=route.request(), u=new URL(req.url()), p=u.pathname;paths.push(p);
    if(u.origin===source)return route.fulfill({body:reference,contentType:"text/html"});
    if(u.origin!==destination){external.push(u.origin);return route.abort();}
    if(pages[p]){const [file,contentType]=pages[p];return route.fulfill({body:read(file),contentType});}
    const reply=(json,code=200)=>route.fulfill({json,status:code});
    if(p==="/auth/me")return reply({user_id:"u1",team_id:"t1",tier:plan==="team"?"Team":"Growth",role:"owner",subscription_status:"active",verified:true,guide_seen:true});
    if(p==="/billing/view")return reply({source:"live",current_tier:plan,points:{standard_runs_remaining:2300}});
    if(p==="/brands")return reply({brands:[brand]});
    if(p==="/snapshots/history")return reply({runs:packet?[{brand_id:brand.id,brand_name:brand.name,run_id:packet.snapshot_id,status:"running",engines:packet.engines}]:[]});
    if(p==="/snapshots/v03-reference")return reply(packet);
    if(req.method()==="POST")throw Error("The comparison must not submit a snapshot.");
    return reply({});
  });
  try {
    const ref=await ctx.newPage();ref.on("pageerror",e=>errors.push(String(e)));
    await ref.goto(source+"/?"+new URLSearchParams({plan,mode,q,engines:picks.join(","),cue:"mid"}));
    await ref.evaluate(()=>document.fonts.ready);
    const frame=await ref.evaluate(()=>{
      const d=count(t);
      return {clock:document.getElementById("elapsed").textContent,rows:config.selected.map(e=>e.id),
        q:config.q,r:config.r,per:config.per,total:config.total,back:d.back,failed:d.failed,
        per_engine:Object.fromEntries(d.by),clips:d.clips.map(c=>({engine:c.id,slot:"Q"+String(c.q).padStart(2,"0"),answer_excerpt:c.excerpt,status:"ok"}))};
    });
    const keys=ids(frame.rows);
    const [minutes,seconds]=frame.clock.split(":").map(Number);
    packet={snapshot_id:"v03-reference",status:"running",queue_status:"running",question_count:frame.q,rounds:frame.r,engines:keys,
      started_at:new Date(Date.now()-((minutes*60)+seconds)*1000).toISOString(),
      progress:{done:frame.back+frame.failed,succeeded:frame.back,total:frame.total,
        ...(mode==="phase1"?{}:{failed:frame.failed,per_engine:Object.fromEntries(Object.entries(frame.per_engine).map(([k,p])=>[alias[k]||k,{done:p.back+p.failed,succeeded:p.back,failed:p.failed,total:frame.per}])),
        latest_answers:frame.clips.map(c=>({...c,engine:alias[c.engine]||c.engine}))})}};
    const page=await ctx.newPage();page.on("pageerror",e=>errors.push(String(e)));
    await page.goto(destination+"/dashboard/");
    const view=page.locator("[data-rv-page]");
    try {await view.waitFor({timeout:7000});await page.waitForFunction(n=>document.querySelector("[data-rv-done]")?.textContent===String(n),frame.back,{timeout:7000});}
    catch(e){console.error(name,width,frame.back,errors,paths.slice(-18),(await page.locator("body").innerText()).slice(0,1050));throw e;}
    await page.evaluate(()=>document.fonts.ready);
    const expected=mode==="phase1"?0:keys.length;
    assert.equal(await page.locator(".rv-cells").count(),expected);
    assert.equal(await page.locator(".rv-row .rv-dash").count(),keys.length-expected);
    assert.deepEqual(await page.locator("[data-rv-engine]").evaluateAll(nodes=>nodes.map(n=>n.dataset.rvEngine)),keys);
    assert.equal(Number(await view.locator("[data-rv-total]").textContent()),frame.total);
    if(mode!=="phase1"){
      assert.equal(await page.locator(".rv-cell.on").count(),frame.back);
      assert.equal(await page.locator(".rv-cell.fail").count(),frame.failed);
      assert.equal(await page.locator(".rv-cell").count(),frame.total);
    }
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll("html, .rv-view, .rv-row, .rv-stages")].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.tagName,el.className,el.scrollWidth,el.clientWidth,...[...document.querySelectorAll("body *")].filter(x=>x.getBoundingClientRect().right>innerWidth+1).map(x=>[x.tagName,String(x.className).slice(0,48),x.getBoundingClientRect().right]).slice(0,8)])),[]);
    assert.deepEqual(errors,[]);
    if(shots){
      // Align component frames, not the demo controls or the workspace shell.
      await ref.locator("#firstView").screenshot({path:join(output,name+"-"+width+"-original.png"),animations:"disabled"});
      await page.addStyleTag({content:".app{display:block!important;height:auto!important;min-height:100vh}.app .main{overflow:visible!important;margin:0!important}.app .main .content{padding-top:0!important;padding-bottom:0!important}.topbar,.dock-wrap,.signoff,.crisp-client{display:none!important}"});
      await view.screenshot({path:join(output,name+"-"+width+"-candidate.png"),animations:"disabled"});
    }
    console.log("PASS",name,width,mode,frame.back+"/"+frame.total,"rows",keys.join(","));
  } finally {await ctx.close();}
}
try {
  for(const args of cases)
    for(const width of [1280,390]) await inspect(...args,width);
  // Constrained-mobile overflow assertion in addition to the locked frames.
  await inspect(...cases[1],320,false);
} finally {await browser.close();}
