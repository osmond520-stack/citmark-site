"""Local, isolated Chromium UI checks. Synthetic served-shape responses; no live account or writes."""
import copy,sys,mimetypes,re,json,os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
repo=Path(sys.argv[1]).resolve(); assets=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else repo
out=Path(os.environ.get('QA_OUT','/tmp/fix-presentation-qa'));out.mkdir(exist_ok=True,parents=True)
ids=['10000000-0000-4000-8000-00000000000'+str(x) for x in range(1,8)]
bid,d1,d2,aid,*_=ids
doc=dict(brand_id=bid,brand_name='Example brand',case_id=ids[5],draft_id=d1,template_id='llms',purpose_label='Snapshot fix',claim_excerpt='Example buyer question',created_at='2026-12-20T10:00:00Z',status='waiting',content='Example draft body',facts={},facts_form={})
good={**doc,'draft_id':d2,'template_id':'page','case_class':'unselected','case_evidence':{'answers':[{'engine':'chatgpt','answer_id':aid,'answer_text':'A neutral example answer.','verdict':'mentioned_only'}]},'action_title':'Clarify the warranty policy','needs_confirmation':False,'target_url':'https://example.test/policy','publish':None}
cases={'legacy':doc,'supported':good,'denied':{**good,'needs_confirmation':True},'llmsEvidence':{**good,'template_id':'llms'},'legacyPage':{**good,'case_evidence':None,'purpose_label':'User draft','case_class':None}}
def run(browser,w,mode):
 pg=browser.new_page(viewport={'width':w,'height':880});pg.set_default_timeout(5000);errors=[];writes=[]
 pg.on('pageerror',lambda e:errors.append(str(e)))
 dt=cases.get(mode,doc); dt=copy.deepcopy(dt)
 other={**doc,'draft_id':ids[6],'content':'Second task body'}
 def route(t):
  r=t.request;p=urlparse(r.url).path
  if r.method!='GET':writes.append(p);return t.fulfill(status=405,json={})
  f=repo/p.lstrip('/')
  if p.startswith('/dashboard/'):return t.fulfill(path=str(repo/'dashboard/index.html'),content_type='text/html')
  if p.startswith('/assets/') or p.endswith(('.svg','.ico','.webmanifest')):
   if not f.is_file():f=assets/p.lstrip('/')
   return t.fulfill(path=str(f),content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream') if f.is_file() else t.fulfill(status=200,body='')
  if p=='/auth/me':d={'user_id':bid,'team_id':bid,'brand_id':bid,'role':'owner','tier':'teams','subscription_status':'active','email':'fixture@example.test'}
  elif p=='/brands':d={'brands':[{'id':bid,'name':'Example brand','domain':'example.test','category':'Software'}]}
  elif p=='/agent/drafts':d={'drafts':[{**a,'published':False} for a in (dt,other)],'waiting_count':2}
  elif p=='/agent/inbox/'+dt['draft_id']:d=dt
  elif p=='/agent/inbox/'+other['draft_id']:d=other
  elif p=='/tools/ai-readiness/latest':
   if mode=='error':return t.fulfill(status=503,json={'detail':'unavailable'})
   d={'brand_id':bid,'run':None} if mode=='never' else {'brand_id':bid,'created_at':'2026-12-17T12:00:00Z','run_id':ids[4],'url':'https://example.test/policy','results':([{'title':'Heading structure','status':'fail','page_url':'https://example.test/faq'}] if mode=='findings' else [])}
  elif p=='/tools/ai-readiness/runs':d={'runs':[]}
  elif p=='/tools/llms-txt':
   if mode=='error':return t.fulfill(status=503,json={})
   d={'status':'none','brand_id':bid}
  elif p.endswith('/facts'):d={'facts':[],'has_unconfirmed':False}
  elif p=='/snapshots/history':d={'runs':[]}
  elif p.startswith('/notifications'):d={'notifications':[]}
  elif p.startswith('/impact/'):d={'actions':[]}
  else:d={}
  t.fulfill(json=d)
 pg.route('**/*',route)
 name='inbox' if mode in cases else 'facts' if mode=='facts' else 'tools'
 pg.goto('https://qa.test/dashboard/'+name);pg.wait_for_selector('#view[data-ready=true]');v=pg.locator('#view');txt=v.inner_text()
 assert 'Fixes built from real AI answers — see the evidence before you change a page.' in txt,(mode,txt)
 assert pg.locator('#view .wb-tab').all_text_contents()==['Drafts & Fixes','Site Health & llms.txt','Brand Facts']
 if mode in cases:
  desk=pg.locator('#desk');assert desk.count()==1,(mode,txt)
  assert desk.locator('#publicationForm [data-act=savePublication]').count()==(mode=='supported'),(mode,desk.inner_text())
  assert ('Needs confirmation' in desk.inner_text())==(mode in ('legacy','denied','legacyPage'))
  assert ('Applies to: your llms.txt' in desk.inner_text())==(mode in ('legacy','llmsEvidence'))
  assert ('Target ·' in desk.inner_text()) == (mode not in ('legacy','llmsEvidence'))
  assert 'No matching verbatim' not in txt
  q=pg.locator('.fix-queue-toggle')
  if w<768:
   assert q.is_visible() and not pg.locator('#fixQueueItems').is_visible()
   assert desk.bounding_box()['y']<q.bounding_box()['y']
   q.click();assert pg.locator('#fixQueueItems').is_visible()
   pg.locator('#fixQueueItems [data-act=draft]').nth(1).click();pg.wait_for_function("document.querySelector('#draftArea')?.value==='Second task body'")
  else:assert not q.is_visible() and pg.locator('#fixQueueItems').is_visible() and desk.bounding_box()['x']>pg.locator('.fix-queue').bounding_box()['x']
 elif mode=='facts':
  assert v.locator('.fix-fact-example dt').all_text_contents()==['Field','Value','Source']
  assert v.get_by_text('Example',exact=True).count()==1 and 'Fix drafts and llms.txt' in txt
  v.locator('[data-act=editFact]').click()
  assert pg.locator('#statement').input_value()=='' and pg.locator('#factLink').input_value()==''
 elif mode=='never':assert "You haven't run a site check yet." in txt and v.locator('[data-act=audit]').count()==1 and 'Generate llms.txt' in txt
 elif mode=='empty':assert 'Checked on Dec 17, 2026. No findings to show.' in txt and 'Open target page' not in txt
 elif mode=='findings':assert v.get_by_role('link',name='Open target page').get_attribute('href')=='https://example.test/faq'
 elif mode=='error':assert "We couldn't load your latest check. Retry." in txt and not v.locator('[data-act=audit]').count() and v.get_by_role('button',name='Retry').count()>=1
 assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"),(mode,w)
 assert not errors and not writes,(errors,writes)
 if mode in ['legacy','empty','facts','error'] and w in (1280,390): pg.screenshot(path=str(out/f'{mode}-{w}.png'))
 pg.close()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 for w in (1280,390,360,320):
  for mode in [*cases,'never','empty','findings','error','facts']:run(b,w,mode);print(w,mode,'ok',flush=True)
 b.close()
