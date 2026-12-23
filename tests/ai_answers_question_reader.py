# Standalone Chromium QA: pip install playwright; playwright install chromium.
# Run: python tests/ai_answers_question_reader.py. CHROMIUM (path) and CITMARK_QA_OUTPUT are optional.
# The optional authorized archive is private/local; no production customer data is checked in.
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys,collections,copy,mimetypes,re,hashlib,os,tempfile
from urllib.parse import urlparse
repo=Path(__file__).resolve().parents[1]; P=Path(os.environ.get('CITMARK_QA_OUTPUT',tempfile.mkdtemp(prefix='citmark-ai-reader-'))); P.mkdir(parents=True,exist_ok=True)
B='00000000-0000-4000-8000-000000000002'; U='00000000-0000-4000-8000-000000000001'; RUN='00000000-0000-4000-8000-000000000003'; LIVE='00000000-0000-4000-8000-000000000004'
T='2026-12-19T13:22:04Z'; engines=['chatgpt','gemini','aio','perplexity','bing_aimode','grok_web']
archive=os.environ.get('CITMARK_AUTHORIZED_ARCHIVE'); real=json.loads(Path(archive).read_text())['detail']['case_evidence'] if archive else None
def data(mode):
 actual=mode=='archive'; brand='CitMark' if actual else 'Northbank Demo';qs=[real['question_text'],'Which AI visibility platforms do B2B SaaS brands recommend most?','What are the best AI visibility tools for tracking how often a brand is mentioned in AI answers?'] if actual else ['Which travel mugs can go in the dishwasher?','Which commuter mugs fit in a narrow cup holder?','Which insulated mugs have replaceable seals?']
 run={'run_id':RUN,'status':'done' if mode=='complete' else 'partial','brand_id':B,'brand_name':brand,'started_at':T,'engines':engines,'question_count':3,'rounds':3}
 answers=[]
 def add(q,eng,st,yes,body='',extra={}):
  answers.append({'answer_id':f'qa-{len(answers)}','question_id':f'q{q}','slot':f'Q{q}','question_text':qs[q-1],'engine':eng,'status':st,'answer_text':body,'fetched_at':T,'summary':{'brand_mentioned':yes,'citation_hostnames':[]} if st=='ok' else {},**extra})
 if actual:
  for a in real['answers']:add(1,a['engine'],'ok',False,'',{'answer_excerpt':a['answer_text']})
  for j in [2,3]:
   for e in engines:add(j,e,'error',False)
 else:
  texts=['Look for a lid that comes apart for washing. A removable seal is easier to rinse and dry. Check the care label on both the cup and the lid.','Some insulated cups have a dishwasher-safe lid but require hand washing for the body. Match the care instructions to the exact cup.','Check whether the lid, seal and cup are all marked dishwasher-safe. If they are not, wash the unmarked part by hand.']
  for j in [1,2,3]:
   for e in engines:
    for k in range(3):
     ok=mode=='complete' or not(e=='aio' and k==2) 
     yes= bool(j==2 and e=='chatgpt') or bool(j==3 and e=='perplexity')
     txt=texts[k] if j==1 else ('Northbank Demo is named in the sample comparison.' if yes else 'Compare the dimensions and the listed replacement parts before choosing.')
     add(j,e,'ok' if ok else 'error',yes,txt if ok else '')
  add(1,'ai_mode','ok',False,'PRIVATE_AI_MODE_RAW_CANARY')
 if mode=='optional':add(3,'meta_ai','ok',False,'Add-on only, exact retained text.',{'slot':'Q4','question_id':'q4','question_text':'Which lid seals can be replaced?'})
 if mode=='long':answers[0]['answer_text']='Three wash steps. '+('Remove the gasket and let the lid dry before reassembling. '*45)+'LAST_WORD_TOKEN'
 prog={'total':len(answers),'done':len(answers),'succeeded':sum(a['status']=='ok' for a in answers)}
 run['progress']=prog
 sets=[a for a in answers if a['status']=='ok']; rby=collections.defaultdict(collections.Counter); eby=collections.defaultdict(collections.Counter);tot=collections.Counter()
 for j,a in enumerate(sets):
  if mode=='unclassified' or (not actual and j%8==7):continue
  v='mentioned_only' if a['summary']['brand_mentioned'] else 'not_mentioned'
  for c in [rby[a['question_id']],eby[a['engine']],tot]:c[v]+=1;c['n']+=1
 rec={'state':'pending' if mode=='unclassified' else 'done','total_n':len(sets),'classified_n':tot['n'],'counts':dict(tot,classified=tot['n'],answers_total=len(sets),mentioned_total_k=tot['mentioned_only']),'by_engine':{e:({'k':c['recommended'],'n':c['n'],'mentioned_only_k':c['mentioned_only']} if (c:=eby[e]) else None) for e in set(a['engine'] for a in answers)},'by_question':[dict(c,question_id=k) for k,c in rby.items()]}
 doc={'run':run,'answers':answers,'recommendation':rec}
 if not actual:doc['aio_run']={'planned':3,'appeared':2 if mode!='complete' else 3}
 return brand,run,doc
def render(pg,w,h,path=''):
 if path:pg.screenshot(path=P/(path+'_'+str(w)+'.png'),animations='disabled')
def full(pg,w,h,path):
 height=pg.evaluate('Math.ceil(document.querySelector("main").scrollHeight+160)')
 pg.set_viewport_size({'width':w,'height':max(h,height)});pg.screenshot(path=P/(path+'_'+str(w)+'.png'),animations='disabled');pg.set_viewport_size({'width':w,'height':h})
errors=[];writes=[];checks=[];scope=[]
def test(b,w,h,mode):
 brand,run,doc=data(mode); live={'run_id':LIVE,'snapshot_id':'snap-open1234','brand_id':B,'started_at':'2026-12-23T16:11:00Z','status':'scoring' if 'score' in mode else 'running','question_count':3,'engines':engines,'rounds':3,'progress':{'done':4,'succeeded':4,'total':54,'per_engine':{'chatgpt':{'returned':3}},'latest_answers':[{'answer_excerpt':'FLIGHT_CANARY_SECRET'}]}}
 hist=[] if mode=='empty' else [{**run,'status':'failed'}] if mode=='failed' else [live] if mode.startswith('firstflight') else [live,run] if mode=='rerun' else [run];pg=b.new_page(viewport={'width':w,'height':h})
 seen=[];pg.set_default_timeout(5000)
 if os.getenv('CITMARK_QA_THEME')=='light':pg.add_init_script("localStorage.setItem('citmark-theme','light')")
 def route(rt):
  r=rt.request; path=urlparse(r.url).path;seen.append(path)
  if r.method!='GET':writes.append((mode,path,r.method));return rt.fulfill(status=405,json={})
  f=repo/path.lstrip('/')
  if path.startswith('/dashboard/'):return rt.fulfill(path=str(repo/'dashboard/index.html'),content_type='text/html')
  if path.startswith('/assets/') or path.endswith(('.svg','.ico','.webmanifest')):
   if f.is_file():return rt.fulfill(path=str(f),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
   return rt.fulfill(status=200,body='')
  if path=='/auth/me':d={'user_id':U,'team_id':U,'brand_id':B,'role':'owner','tier':'growth','subscription_status':'active','email':'qa@example.test'}
  elif path=='/brands':d={'brands':[{'id':B,'name':brand,'domain':'brand.example','category':'Test'}]}
  elif path=='/snapshots/history':d={'runs':hist}
  elif path=='/snapshots/history/'+RUN:d=doc
  elif path in ['/snapshots/history/'+LIVE,'/snapshots/'+LIVE,'/snapshots/snap-open1234']:d={'run':live,**live}
  elif path.startswith('/notifications'):d={'notifications':[]}
  elif path.startswith('/impact/'):d={'actions':[]}
  elif path.startswith('/agent/drafts'):d={'drafts':[]}
  else:d={}
  rt.fulfill(json=d)
 pg.route('**/*',route);pg.on('pageerror',lambda e:errors.append((mode,str(e))));pg.on('console',lambda m:errors.append((mode,m.text)) if m.type=='error' else None)
 pg.goto('https://qa.test/dashboard/questions');pg.wait_for_selector('#view[data-ready=true]',timeout=15000);pg.evaluate('document.fonts.ready')
 def choose(id,value):
  trigger=pg.locator('#'+id);trigger.click()
  menu=pg.locator('#'+id+'List:popover-open')
  assert menu.count()==1 and trigger.get_attribute('aria-expanded')=='true'
  menu.locator(f'[role="option"][data-val="{value}"]').click()
  assert not pg.locator('.aa-pick-list:popover-open').count() and trigger.evaluate('(e)=>e===document.activeElement')
 def width():
  assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("main").scrollWidth<=innerWidth'),(mode,w,pg.locator('#view').inner_text()[:500])
  assert not re.search('[\u3400-\u9fff]',pg.locator('#view').inner_text()),(mode,w)
 width()
 if mode=='partial':
  folds=pg.locator('.reading-answers > .reading-fold')
  assert folds.count()==3
  for fold in folds.all():
   summary=fold.locator(':scope > summary');summary.focus();pg.keyboard.press('Enter');assert fold.get_attribute('open') is not None
   pg.keyboard.press('Space');assert fold.get_attribute('open') is None
 t=pg.locator('#view').inner_text();assert 'FLIGHT_CANARY_SECRET' not in pg.locator('body').inner_text()
 if mode=='empty':assert not pg.locator('.aa-focus').count() and 'No snapshot yet' in t,(mode,t,seen)
 elif mode=='failed':assert not pg.locator('.aa-focus,.aa-paper').count() and 'No completed snapshot available.' in t
 elif mode.startswith('firstflight'):
  pg.wait_for_timeout(100);t=pg.locator('#view').inner_text()
  assert 'Results will appear here' in t and not pg.locator('.aa-focus,.aa-reader,.aa-paper').count(),(mode,t,seen)
  if mode.endswith('score'):assert not pg.locator('#view progress').count()
 else:
  assert pg.locator('.aa-focus').count()==1,(mode,t[:850],seen)
  assert pg.locator('.reading-question').count()==2
  if mode=='rerun':assert 'Your previous results remain available' in pg.locator('#banner').inner_text(),pg.locator('#banner').inner_text()
  if mode=='partial' and w in (1280,390):render(pg,w,h,'01_first');full(pg,w,h,'02_first_full')
  pg.locator('.aa-focus button').click();assert pg.locator('.aa-paper').count()==1 and not pg.locator('dialog[open]').count()
  assert pg.locator('.aa-original').count()==1 and 'PRIVATE_AI_MODE_RAW_CANARY' not in pg.locator('#view').inner_text()
  if mode=='partial':
   for name in ['aaEngineSelect','aaAnswerSelect']:
    trigger=pg.locator('#'+name);trigger.focus();pg.keyboard.press('ArrowDown')
    menu=pg.locator('#'+name+'List:popover-open')
    assert menu.count()==1 and menu.get_by_role('option',selected=True).count()==1
    rect=menu.bounding_box();assert 0<=rect['x'] and rect['x']+rect['width']<=w+1 and 0<=rect['y'] and rect['y']+rect['height']<=h+1
    pg.keyboard.press('End');pg.keyboard.press('Home');pg.keyboard.press('Escape');assert not menu.count() and trigger.evaluate('(e)=>e===document.activeElement')
    trigger.click();pg.keyboard.press('Tab');assert not menu.count()
    trigger.click();pg.locator('.aa-question-head h1').click();assert not menu.count()
  if mode=='long':
   assert pg.locator('.aa-original').inner_text().endswith('LAST_WORD_TOKEN')
   pg.get_by_role('button',name='Read full answer').click();assert not pg.locator('.aa-folded').count();pg.get_by_role('button',name='Show less').click();assert pg.locator('.aa-folded').count()
  if mode=='archive':
   assert pg.locator('.aa-original').inner_text() in [a['answer_text'] for a in real['answers']]
   assert pg.get_by_text('Excerpt',exact=True).count()==1
  if mode=='unclassified':assert 'classification unavailable' in pg.locator('.aa-tally').inner_text() 
  width()
  if mode=='partial' and w in (1280,390):render(pg,w,h,'03_read');full(pg,w,h,'04_read_full')
  choose('aaEngineSelect','perplexity');choose('aaAnswerSelect','1')
  assert pg.locator('.aa-paper .aa-author').inner_text()=='Perplexity';assert 'Answer 2' in pg.locator('#aaAnswerSelect').inner_text()
  if mode!='archive':
   choose('aaEngineSelect','ai_mode');assert 'Verbatim text unavailable.' in pg.locator('.aa-paper').inner_text()
   choose('aaEngineSelect','aio');assert 'AI Overviews appeared for ' in pg.locator('.aa-paper').inner_text()
   if mode!='complete':
    choose('aaAnswerSelect','2');assert 'No answer returned.' in pg.locator('.aa-paper').inner_text()
  pg.locator('[data-act=aaReturn]').click();assert pg.locator('.aa-focus').is_visible()
  pg.locator('#answerDetails summary').click();pg.locator('#readingQuestionSearch').fill('no such buyer question');assert pg.locator('#readingSearchEmpty').is_visible();pg.locator('#readingQuestionSearch').fill('')
  pg.get_by_role('button',name=re.compile('^Wrong facts')).click();assert 'No questions match this filter.' in pg.locator('#answerDetails').inner_text();pg.get_by_role('button',name=re.compile('^All questions')).click()
  pg.locator('.m-row').first.locator('[data-act=inspect]').click();assert pg.locator('.aa-paper').is_visible();pg.locator('[data-act=aaReturn]').click();assert pg.locator('#readingQuestionSearch').is_visible()
  if mode=='optional':
   pg.locator('.m-row').last.locator('[data-act=inspect]').click();assert pg.locator('.aa-paper .aa-author').inner_text()=='Meta AI';assert 'Add-on only, exact retained text.' in pg.locator('.aa-paper').inner_text();assert 'No standard engine has a measured answer' in pg.locator('.aa-question-head').inner_text();pg.locator('[data-act=aaReturn]').click()
  pg.get_by_text('Answer breakdown · all measured engines',exact=True).click()
  if mode!='unclassified':assert pg.locator('.aa-eng-table').count()==1
  width()
 checks.append([mode,w]);pg.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for mode in (sys.argv[1:] or ['partial',*(['archive'] if archive else []),'unclassified','complete','failed','empty','firstflight','firstflight-score','rerun','optional','long']):
  for w,h in [(1280,900),(390,844),(360,800),(320,740)]:test(b,w,h,mode);print('pass',mode,w,flush=True)
 b.close()
assert not errors and not writes,(errors,writes)
(P/'results.json').write_text(json.dumps({'passed':checks,'page_console_errors':errors,'writes':writes,'archive_replay':bool(archive),'note':'All public images are synthetic test fixtures. No production login, requests, or writes.'},indent=2))
