"""Served dashboard with synthetic API fixtures only; Playwright Chromium, no external requests.
CHROMIUM=/path/to/chromium python tests/rivals_source_reader.py [case ...]
Set CITMARK_QA_OUTPUT to retain screenshots and assertions.
"""
import os, sys, json, mimetypes, tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
REPO=Path(__file__).resolve().parents[1]; OUT=Path(os.environ.get('CITMARK_QA_OUTPUT',tempfile.mkdtemp()));OUT.mkdir(parents=True,exist_ok=True)
B='00000000-0000-4000-8000-000000000002';RUN='00000000-0000-4000-8000-000000000003';LIVE='00000000-0000-4000-8000-000000000004'
T='2026-12-19T13:22:04Z'; Q='Which insulated bottle has a removable seal?'; Q2='Which bottle fits a bicycle rack?'
def fixture(s):
 run=dict(run_id=RUN,brand_id=B,brand_name='Fieldglass Demo',status='done',started_at=T,engines=['chatgpt','gemini'],rounds=3,question_count=2,progress={'total':12,'done':12})
 def ans(i,q,eng,d,body,urls):
  summary={'brand_mentioned':False,'citation_hostnames':[d]}
  if urls:summary['citation_urls']=urls
  return dict(answer_id='answer-'+str(i),question_id='q1' if q==Q else 'q2',slot='Q1' if q==Q else 'Q2',question_text=q,engine=eng,answer_text=body,status='ok',summary=summary)
 def source(d,qs=[Q],kind='S1',state='new',urls=None):
  return dict(source_domain=d,source_type=kind,tracking_state=state,questions_count=len(set(qs)),provenance=[{'run_id':RUN,'question':q,'engine':'chatgpt','cited_competitors':['Ridge']} for q in qs],cited_urls=urls if urls is not None else ['https://'+d+'/article'])
 d='review.example';u='https://review.example/compare';u2='https://review.example/missing';s2='https://additional.example/rack'
 answers=[ans(1,Q,'chatgpt',d,'The removable seal can be washed separately.',[u]),ans(2,Q,'chatgpt',d,'Read the lid cleaning instructions first.',[u]),ans(3,Q2,'chatgpt',d,'Check the bottle diameter against the cage.',[u]),ans(4,Q2,'chatgpt','additional.example','A narrower base works for this rack.',[s2]),ans(5,Q,'chatgpt','medium.example','This answer cites the domain, not a specific page.',None),ans(6,Q,'ai_mode',d,'DO_NOT_SHOW_AI_MODE', [u])]
 for sje,did in [(7,'unknown.example'),(8,'ridge.example'),(9,'fieldglass.example')]:
  answers.append(ans(sje,Q,'chatgpt',did,'A cited comparison.', ['https://'+did+'/article']))
 data={'brand_id':B,'run_id':RUN,'opportunities':[],'none_layer':[]}
 if s in ('mixed','light','rerun','readonly'):
  data['opportunities']=[source(d,[Q,Q,Q2],urls=[u,u2]),source('additional.example',[Q2],urls=[s2]),source('medium.example'),source('unknown.example',kind='unknown'),source('ridge.example',kind='S5'),source('blog.ridge.example'),source('fieldglass.example'),source('only-domain.example',urls=[]),source('track.example',state='sent'),source('cite.example',state='cited'),source('wrapper.example',urls=['https://www.google.com/goto/id']),source('cross.example')|{'brand_id':'unrelated'}]
  data['none_layer']=[dict(source_domain='notes.example',source_type='unknown',questions_count=2)]
 elif s=='large':
  # Reproduce the observed volume only; generated domains and report text are synthetic.
  data['opportunities']=[source(f'source-{i:03}.example',kind='unknown',urls=None if i<819 else []) for i in range(838)]
 elif s=='mismatch':data['run_id']=LIVE;data['opportunities']=[source('cross-snapshot-canary.example')]
 live=dict(run_id=LIVE,snapshot_id='live-test',brand_id=B,started_at='2026-12-23T19:00:00Z',status='scoring',question_count=2,engines=['chatgpt','gemini'],rounds=3,progress={'done':10,'total':12,'latest_answers':[{'answer_excerpt':'PRIVATE_NEW_RUN'}]})
 hist=[live,run] if s=='rerun' else [live] if s=='firstflight' else [] if s=='new' else [run]
 return run,dict(run=run,answers=answers),data,live,hist
def go(browser,w,h,s):
 pg=browser.new_page(viewport={'width':w,'height':h});pg.set_default_timeout(3500);pg.clock.set_fixed_time('2026-12-23T19:01:00Z')
 if s=='light':pg.add_init_script("localStorage.setItem('citmark-theme','light')")
 run,doc,data,live,hist=fixture(s); errors=[]; writes=[]
 def serve(rt):
  req=rt.request;path=urlparse(req.url).path
  if req.method!='GET':writes.append(req.method+' '+path);return rt.fulfill(status=405,json={})
  if path.startswith('/dashboard/'):return rt.fulfill(path=str(REPO/'dashboard/index.html'),content_type='text/html')
  if path.startswith('/assets/') or path.endswith(('.svg','.ico','.webmanifest')):
   f=REPO/path.lstrip('/')
   if f.is_file():return rt.fulfill(path=str(f),content_type='text/javascript' if f.suffix=='.mjs' else mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
   return rt.fulfill(body='')
  if path=='/auth/me':v=dict(user_id=B,team_id=B,brand_id=B,role='viewer' if s=='readonly' else 'owner',tier='growth',subscription_status='active',email='qa@example.test')
  elif path=='/brands':v={'brands':[dict(id=B,name='Fieldglass Demo',domain='fieldglass.example',category='Drinkware',competitors=['Ridge'],competitor_domains={'Ridge':'ridge.example'})]}
  elif path=='/snapshots/history':v={'runs':hist}
  elif path=='/snapshots/history/'+RUN:v=doc
  elif path in ['/snapshots/history/'+LIVE,'/snapshots/'+LIVE,'/snapshots/live-test']:v={'run':live,**live}
  elif path.startswith('/notifications'):v={'notifications':[]}
  elif path.startswith('/tools/win-citations'):
   if s=='failed':return rt.fulfill(status=503,json={'detail':'win_citations_data_unavailable'})
   v=data if s!='new' else dict(brand_id=B,run_id=None,opportunities=[],none_layer=[],reason='no_snapshots')
  else:v={}
  rt.fulfill(json=v)
 pg.route('**/*',serve);pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:errors.append(m.text) if m.type=='error' and not(s=='failed' and '503' in m.text) else None)
 pg.goto('https://qa.test/dashboard/competitors');pg.wait_for_selector('#view[data-ready=true]',timeout=15000);pg.evaluate('document.fonts.ready')
 root=pg.locator('#rivalsSourceBoard');body=pg.locator('#view').inner_text()
 def bounds():assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("main").scrollWidth<=innerWidth'),(s,w)
 def capture(which):pg.screenshot(path=OUT/f'{s}_{w}_{which}.png',animations='disabled')
 def tab(k):root.locator(f'[data-rs=tab][data-arg={k}]').click()
 def first():root.locator('[data-rs=inspect]').first.click()
 assert 'PRIVATE_NEW_RUN' not in body and 'DO_NOT_SHOW_AI_MODE' not in body;bounds()
 if root.count():
  assert root.locator('.rs-tabs button').evaluate_all('(bs) => bs.map(b => b.dataset.arg)')==['research','sent','cited']
  assert root.locator('.rs-tabs [aria-pressed=true]').get_attribute('data-arg')=='research'
  assert 'To contact' not in body and not root.locator('[data-rs=tab][data-arg=new]').count()
  assert not root.locator('[data-act=move],[data-act=writePitch],a[href^="mailto:"]').count()
 if s in ['new','firstflight','failed','mismatch']:
  assert not root.count() and 'cross-snapshot-canary' not in body,(s,body)
  if s=='failed':assert 'Win Citations unavailable.' in body
  if s=='firstflight':assert 'after your first snapshot' in body
  if s=='mismatch':assert 'No outreach data for this snapshot.' in body
 elif s=='empty':
  assert 'Channel gap breakdown' in body and 'No cited URLs available for a channel breakdown.' in body
  assert not root.locator('.rs-entry').count()
  assert root.get_by_text('No domain-only leads.',exact=True).count()==1;capture('board')
  for k,msg in [('research','No domain-only leads.'),('sent','No entries.'),('cited','No entries.')]:
   tab(k);assert root.get_by_text(msg,exact=True).count()==1
  tab('research');capture('research-empty')
 elif s=='large':
  assert root.locator('.rs-entry').count()==10 and root.get_by_role('button',name='Research leads 838').get_attribute('aria-pressed')=='true'
  capture('board');pg.get_by_role('button',name='Next page').click();assert '11–20 of 838' in root.inner_text()
  root.locator('.rs-jump input').fill('84');root.locator('button[type=submit]').press('Enter');assert root.locator('.rs-entry').count()==8
  assert root.get_by_role('button',name='Next page').is_disabled();root.locator('input[type=search]').fill('source-837');assert root.locator('.rs-entry').count()==1
  first();assert 'No page URL was provided.' in root.inner_text();bounds()
 else:
  assert root.get_by_role('button',name='Research leads 9').count()==1 and root.locator('.rs-entry').count()==9,(s,body)
  assert 'additional.example' not in root.locator('.rs-line strong').all_text_contents()
  row=root.locator('.rs-entry').filter(has=pg.get_by_text('review.example',exact=True))
  assert row.count()==1 and '2 buyer questions' in row.inner_text(),(row.count(),root.inner_text())
  if s=='rerun':assert 'Your previous results remain available' in pg.locator('#banner').inner_text()
  if s=='mixed':capture('board')
  row.locator('[data-rs=inspect]').focus();pg.keyboard.press('Enter')
  assert root.locator('.rs-detail a').get_attribute('href')=='https://review.example/missing' and 'Domain-level evidence' in root.locator('.rs-detail').inner_text()
  assert root.locator('blockquote').inner_text()=='The removable seal can be washed separately.'
  pg.get_by_role('button',name='Next answer').press('Enter');assert root.locator('blockquote').inner_text()=='Read the lid cleaning instructions first.'
  assert root.locator('.rs-detail').get_by_text('Research only. No outreach action is available.',exact=True).count()==1
  if s=='mixed':capture('evidence')
  tab('research');root.locator('input[type=search]').fill('medium.example');first()
  assert root.locator('.rs-detail').get_by_text('Research only. No outreach action is available.',exact=True).count()==1
  if s=='mixed':capture('research-evidence')
  assert 'Domain-level evidence' in root.inner_text() and root.locator('blockquote').inner_text()=='This answer cites the domain, not a specific page.'
  root.locator('input[type=search]').fill('ridge.example');assert root.locator('.rs-entry').count()==2
  assert 'Rival-owned source' in root.inner_text()
  for k in ('sent','cited'):
   tab(k);assert root.locator('.rs-entry').count()==1;first()
   assert root.locator('.rs-detail').get_by_text('Review only. No outreach will be sent.',exact=True).count()==1
  tab('research');root.locator('select').select_option('domain');ds=root.locator('.rs-line strong').all_text_contents();assert ds==sorted(ds)
  root.locator('input[type=search]').fill('no-match');assert all(root.get_by_text(t,exact=True).count()==1 for t in ('No matching sources.','Try another domain or clear the search.'))
  if s=='mixed':capture('no-match')
  assert not root.locator('[data-act=move],[data-act=writePitch],a[href^="mailto:"]').count()
 bounds();assert not errors and not writes,(s,errors,writes);pg.close()
if __name__=='__main__':
 cases=sys.argv[1:] or ['large','mixed','light','readonly','empty','failed','mismatch','new','firstflight','rerun'];passed=[]
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  for s in cases:
   for w,h in [(1280,850),(390,844),(360,800),(320,740)]:
    go(b,w,h,s);passed.append([s,w]);print('passed',s,w,flush=True)
  b.close()
 (OUT/'results.json').write_text(json.dumps({'cases':passed,'note':'Synthetic API readbacks served in isolated Chromium. Main today supplies domain-level, not page-level, provenance. No production read, write, send or paid run in this matrix.'},indent=2))
