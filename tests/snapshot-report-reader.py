"""Read-only subscription report browser regression. All API rows are synthetic
contract-shaped fixture reads, not production evidence."""
import importlib.util, os, sys, collections, mimetypes, tempfile, json
from urllib.parse import urlparse, parse_qs, urlencode
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('overview_fixture',ROOT/'tests/overview-final-reader.py')
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
B=base.B; U=base.U; E=base.E; BRAND=base.BRAND; QS=base.QS
OUT=Path(os.environ.get('CITMARK_QA_OUTPUT',tempfile.mkdtemp())); OUT.mkdir(parents=True,exist_ok=True)
def fixture(mode):
    docs,_=base.fixtures('break' if mode in ('break','marker-break') else 'normal')
    if mode in ('first','thin','no-aio','missing','active','empty'):docs=docs[:1]
    if mode=='empty':return [],[],{}
    for i,d in enumerate(docs):
        r=d['run'];d['questions']=[dict(id=base.pid(j),slot='Q'+str(j+1),question_text=q) for j,q in enumerate(QS)]
        d['question_count']=15;d['rounds']=3
        actual=[a for a in d['answers'] if a['engine']=='aio' and a['status']=='ok'];d['aio_run']=dict(planned=45,appeared=len(actual))
        if mode=='no-aio':
            d['answers']=[a for a in d['answers'] if a['engine']!='aio'];d['aio_run']['appeared']=0
            a=d['window']['google']['aio'];headline=d['window']['headline'];headline['hits']-=a['mentions'];headline['returned']-=a['appeared'];headline['rate']=headline['hits']*100/headline['returned'];a.update(appeared=0,mentions=0,mention_rate=None,state='zero')
        if mode=='missing':d['answers']=[a for a in d['answers'] if a['engine']!='ai_mode']
        by={}
        for e in E:
            a=[a for a in d['answers'] if a['engine']==e and a['status']=='ok'];h=sum(bool(x['summary']['brand_mentioned']) for x in a)
            for j,x in enumerate(a):x['recommendation']='recommended' if x['summary']['brand_mentioned'] and j%3==0 else 'mentioned_only' if x['summary']['brand_mentioned'] else 'not_mentioned'
            by[e]=dict(n=len(a),k=sum(x['recommendation']=='recommended' for x in a),mentioned_only_k=sum(x['recommendation']=='mentioned_only' for x in a))
        d['recommendation']=dict(state='done',by_engine=by)
        count=sum(a['status']=='ok' for a in d['answers']); hits=sum(a['status']=='ok' and a['summary']['brand_mentioned'] for a in d['answers'])
        d['competitor_share']=dict(state='done',total_answers=count,brand=dict(name=BRAND,mentions=hits,share=hits/count),competitors=[dict(name='Mammotion',mentions=48,share=48/count)])
    if mode=='thin':
        h=docs[0]['window']['headline'];h['point_ok']=False;h['rate']=None
        leg=docs[0]['window']['legs']['gemini'];leg.update(returned=13,hits=1,rate=None)
        gemini=[a for a in docs[0]['answers'] if a['engine']=='gemini' and a['status']=='ok'];keep={a['answer_id'] for a in gemini[:13]}
        docs[0]['answers']=[a if a['engine']!='gemini' or a['answer_id'] in keep else {**a,'status':'error','summary':None} for a in docs[0]['answers']]
        h['hits']=sum(a['status']=='ok' and a['summary']['brand_mentioned'] for a in docs[0]['answers']);h['returned']=sum(a['status']=='ok' for a in docs[0]['answers'])
    m=docs[-1];a=next(a for a in m['answers'] if a['status']=='ok' and a['recommendation']=='mentioned_only' and a['engine']=='chatgpt')
    draft=dict(draft_id=base.did(0),case_id=base.did(1),brand_id=B,brand_name=BRAND,template_id='page',purpose_label='Snapshot fix',case_class='unselected',action_title='Clarify steep slope specifications',claim_excerpt=a['question_text'],run_started_at=m['run']['started_at'],created_at=m['run']['started_at'],status='waiting',needs_confirmation=False,target_url='https://sunseekertech.com/faq',publish=None,published=False,case_evidence=dict(answers=[dict(answer_id=a['answer_id'],engine=a['engine'],verdict='mentioned_only',answer_text=a['answer_text'])]),content='Fixture-only precise candidate text',facts={},facts_form={})
    if mode=='published':
        before=docs[-2];after=docs[-1]
        old=next(a for a in before['answers'] if a['status']=='ok' and a['engine']=='chatgpt' and a['recommendation']=='mentioned_only')
        new=next(a for a in after['answers'] if a['status']=='ok' and a['engine']==old['engine'] and a['question_id']==old['question_id'] and a['summary']['brand_mentioned'])
        at='2026-12-15T00:00:00Z'
        pub=dict(published_url='https://sunseekertech.com/faq',published_at=at,publish_id=base.did(7))
        retest=dict(state='ready',baseline=dict(run_ids=[before['run']['run_id']]),retest=dict(run_ids=[after['run']['run_id']]),note='No change observed in the Dec 19, 2026 snapshot for this question.')
        def side(d,a):return dict(run_id=d['run']['run_id'],run_started_at=d['run']['started_at'],answers=[dict(answer_id=a['answer_id'],engine=a['engine'],answer_text=a['answer_text'],verdict=a['recommendation'])])
        draft.update(status='used',published=True,published_at=at,publish=pub,retest=retest,run_started_at=before['run']['started_at'],created_at=before['run']['started_at'],case_evidence=dict(answers=[dict(answer_id=old['answer_id'],engine=old['engine'],verdict='mentioned_only',answer_text=old['answer_text'])]),comparison=dict(question_text=old['question_text'],before=side(before,old),after=side(after,new),missing=[]),comparison_notes=[])
    if mode=='marker-break':
        before=docs[3]
        old=next(a for a in before['answers'] if a['engine']=='chatgpt' and a['recommendation']=='mentioned_only')
        at='2026-12-07T00:00:00Z'
        draft.update(status='used',published=True,published_at=at,publish=dict(published_url='https://sunseekertech.com/faq',published_at=at,publish_id=base.did(7)),run_started_at=before['run']['started_at'],created_at=before['run']['started_at'],case_evidence=dict(answers=[dict(answer_id=old['answer_id'],engine=old['engine'],verdict='mentioned_only',answer_text=old['answer_text'])]))
    return docs,[draft] if mode in ('normal','published','monitoring','marker-break') else [],dict()
def verify(b,mode,w,h,light=False):
    docs,drafts,meta=fixture(mode);latest=docs[-1] if docs else None
    run=latest['run']['run_id'] if latest else base.rid(99)
    hist=[x['run'] for x in reversed(docs)]
    if mode=='active':hist.insert(0,dict(run_id=base.rid(89),snapshot_id=base.rid(89),brand_id=B,status='running',started_at='2026-12-24T02:00:00Z'))
    p=b.new_page(viewport=dict(width=w,height=h));p.set_default_timeout(12000)
    errors=[];writes=[];seen=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    if light:p.add_init_script("localStorage.setItem('citmark-theme','light')")
    def serve(t):
        q=t.request;u=urlparse(q.url);path=u.path;seen.append(path)
        if q.method!='GET':writes.append((path,q.method));return t.fulfill(status=405,json={})
        if path.startswith('/dashboard/'):return t.fulfill(path=str(ROOT/'dashboard/index.html'),content_type='text/html')
        if path.startswith('/assets/') or path.endswith(('.svg','.ico','.png','.webmanifest','.woff2')):
            f=ROOT/path.lstrip('/')
            return t.fulfill(path=str(f),content_type='text/javascript' if f.suffix=='.mjs' else (mimetypes.guess_type(f.name)[0] or 'application/octet-stream')) if f.is_file() else t.fulfill(body='')
        if path=='/auth/me':data=dict(user_id=U,team_id=U,brand_id=B,role='owner',tier='monitoring' if mode=='monitoring' else 'growth',subscription_status='active',email='qa@example.test')
        elif path=='/brands':data={'brands':[dict(id=B,name=BRAND,domain='sunseekertech.com',category='Robotic Lawn Mowers')]}
        elif path=='/snapshots/history':data={'runs':hist}
        elif path=='/snapshots/history/diff':data={'questions':[]}
        elif path.startswith('/snapshots/history/'):data=next((x for x in docs if x['run']['run_id']==path.rsplit('/',1)[-1]),{'run':{'status':'running'}} if mode=='active' and path.endswith(base.rid(89)) else {})
        elif path.startswith('/snapshots/') and path.endswith('/answers'):
            data=next((x['answers'] for x in docs if x['run']['run_id']==path.split('/')[2]),[])
        elif path.startswith('/snapshots/'):data=dict(snapshot_id=base.rid(89),brand_id=B,status='running',progress=dict(total=270,done=80,succeeded=75))
        elif path=='/agent/drafts':data={'drafts':drafts,'waiting_count':len(drafts)}
        elif path=='/agent/inbox/count':data={'waiting':len(drafts)}
        elif path.startswith('/agent/inbox/'):data=next((d for d in drafts if d['draft_id']==path.rsplit('/',1)[-1]),{})
        elif path=='/impact/score-series':data={'points':[dict(run_id=x['run']['run_id'],evidence_sufficient=True) for x in docs]}
        elif path=='/public/breakpoints':data={'breakpoints':[]}
        elif path.startswith('/notifications'):data={'notifications':[]}
        else:data={}
        t.fulfill(json=data)
    p.route('**/*',serve)
    def ready(sel=None):
        p.wait_for_selector('#view[data-ready=true]')
        if sel:p.wait_for_selector(sel)
    def goto(url,sel=None):
        p.goto('https://qa.test'+url);ready(sel)
    def bounds():
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("main").scrollWidth<=innerWidth'),(mode,w,p.locator('#view').inner_text()[:300])
    def shot(label):
        height=p.evaluate('Math.ceil(document.querySelector("main").scrollHeight+190)')
        p.set_viewport_size(dict(width=w,height=max(h,height)))
        p.wait_for_timeout(120)
        p.screenshot(path=OUT/f'{mode}_{w}_{"light" if light else "dark"}_{label}.png',animations='disabled')
        p.set_viewport_size(dict(width=w,height=h))
    if mode=='empty':
        goto('/dashboard/?snapshot_report='+run,'.sr-report')
        assert 'unavailable' in p.locator('.sr-report').inner_text().lower()
    else:
        goto('/dashboard/','.edov')
        assert p.locator('#fusTraj svg').count()==1
        if len(docs)==1:
            assert not p.locator('#fusTraj [data-headline-segment]').count() and not p.locator('#fusTraj polygon').count()
        if mode in ('normal','first','thin'):
            if len(docs)==1:
                assert p.locator('.baseline-status').inner_text()==('Baseline recorded' if mode=='first' else 'Building a baseline')
                if mode=='thin':assert not p.locator('#fusTraj [data-headline-point]').count()
            shot('overview')
            if mode=='normal' and w==1280:
                p.locator('.ov-context-jump').click()
                p.locator('.ov-trajectory-jump').click()
                p.wait_for_function("document.querySelector('#fusTraj').getBoundingClientRect().top<innerHeight")
                p.get_by_role('button',name='Compare snapshots →',exact=True).click();ready('#view-tools-p6')
                goto('/dashboard/','.edov')
        if mode=='marker-break':
            p.wait_for_selector('#fusTraj [data-completed-action]')
            p.wait_for_selector('#fusTraj [data-breakpoint]')
            geo=p.locator('#fusTraj svg').evaluate(r"""svg=>{
              const event=svg.querySelector('[data-completed-action]'), text=event.querySelector('text'), line=event.querySelector('line');
              const br=[...svg.querySelectorAll('[data-breakpoint]')];
              const a=text.getBBox(), W=svg.viewBox.baseVal.width;
              const overlaps=br.some(g=>{const b=g.querySelector('text').getBBox();return a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height});
              const xs=br.map(g=>Number(g.querySelector('line').getAttribute('x1')));
              const lines=[...svg.querySelectorAll('polyline')].map(p=>({x:p.getAttribute('points').split(' ').map(v=>Number(v.split(',')[0])),stroke:p.getAttribute('stroke-width'),marked:p.hasAttribute('data-headline-segment')}));
              return {overlaps,inBounds:a.x>=0&&a.x+a.width<=W,marker:Number(line.getAttribute('x1')),dash:line.getAttribute('stroke-dasharray'),label:text.textContent,breakLabels:br.map(g=>g.textContent),crosses:xs.some(b=>lines.some(l=>Math.min(...l.x)<b&&Math.max(...l.x)>b)),lines,grid:[...svg.querySelectorAll('text')].map(t=>t.textContent).filter(x=>/^\d+%$/.test(x)),tooltips:[...svg.querySelectorAll('circle title')].map(t=>t.textContent),wash:svg.querySelectorAll('polygon').length};
            }""")
            assert not geo['overlaps'] and geo['inBounds'] and geo['dash']=='4 4',geo
            assert geo['label']=='Action completed · Dec 7' and 'Run format changed' in geo['breakLabels'],geo
            assert not geo['crosses'] and all(x['stroke']=='3' and x['marked'] for x in geo['lines']),geo
            x0=geo['lines'][0]['x'][-1];x1=geo['lines'][1]['x'][0]
            assert abs(geo['marker']-(x0+(x1-x0)*8.5/14))<.001,geo
            assert geo['grid']==['0%','25%','50%','75%','100%'] and geo['wash']==len(geo['lines']),geo
            assert len(geo['tooltips'])==len(docs) and all(' · ' in t and '/' in t for t in geo['tooltips']),geo
            print('MARKER_GEOMETRY',w,json.dumps(geo,ensure_ascii=False),flush=True)
            shot('overview')
        seen.clear();p.get_by_role('link',name='Full report',exact=True).click();ready('.sr-report #sr-method')
        assert parse_qs(urlparse(p.url).query)['snapshot_report']==[run]
        text=p.locator('.sr-report').inner_text()
        assert BRAND in text and 'rolling window' in text.lower() and 'What to look at first' in text
        assert 'Voice briefing' not in text
        assert 'Share report' not in text
        assert p.locator('.sr-plot [data-sr-point]').count()<=len(docs)
        assert p.locator('.sr-qrow').count()==15,(mode,p.locator('.sr-qrow').count())
        if mode=='missing':
            assert 'Google AI Mode detail unavailable' in text
            assert p.locator('.sr-score').inner_text()=='—'
        if mode=='thin':
            assert p.locator('.sr-plot [data-sr-point]').count()==0
        if mode=='first':
            assert p.locator('.sr-plot [data-sr-point]').count()==1
            assert p.locator('.sr-plot [data-sr-segment]').count()==0
        if mode=='normal':assert 'Clarify steep slope specifications' in text
        bounds();shot('report')
        if mode=='monitoring':
            assert 'Clarify steep slope specifications' not in text
            assert not p.locator('a[href*="snapshot_fix"]').count()
            assert '/agent/drafts' not in seen
            assert p.locator('.sr-source-row').count()<=3
        if mode=='published':
            assert 'Published Dec 15, 2026' in text
            assert 'No change observed in the Dec 19, 2026 snapshot for this question.' in text
            p.get_by_role('button',name='View answer comparison',exact=True).click();ready('.cm-fix-r5 .pairs')
            assert 'Before: Dec 12, 2026 snapshot' in p.locator('.pairs').inner_text()
            assert 'After: Dec 19, 2026 snapshot' in p.locator('.pairs').inner_text()
            bounds();shot('comparison')
            p.get_by_role('button',name='← Back to snapshot report',exact=True).click();ready('.sr-report #sr-method')
            goto('/dashboard/?snapshot_report='+docs[-2]['run']['run_id'],'#sr-method')
            assert 'Published Dec 15, 2026' not in p.locator('.sr-report').inner_text()
            assert p.get_by_role('button',name='View answer comparison',exact=True).count()==0
        if mode=='normal' and w==1280:
            p.get_by_role('button',name='Export brief',exact=True).click()
            p.wait_for_selector('.brief-content')
            assert 'Rolling window' in p.locator('.brief-content').inner_text()
            p.keyboard.press('Escape')
            p.locator('.sr-quick-grid a[href*="snapshot_answers"]').first.click();ready('#aaQuestionTitle')
            q=parse_qs(urlparse(p.url).query)
            assert q['snapshot_answers']==[run]
            assert p.locator('#aaQuestionTitle').inner_text() in QS
            p.get_by_role('link',name='← Snapshot report',exact=True).click();ready('.sr-report')
            p.locator('#sr-actions a[href*="snapshot_fix"]').first.click();ready('#draftArea')
            assert p.locator('#draftArea').input_value()==drafts[0]['content']
        if mode=='normal':
            goto('/dashboard/?snapshot_history=1','#view-tools-p6')
            links=p.get_by_role('link',name='View snapshot',exact=True)
            assert links.count()==len(docs),(links.count(),len(docs))
            links.last.click();ready('.sr-report #sr-method')
            expected=docs[0]['run']['run_id']
            assert parse_qs(urlparse(p.url).query)['snapshot_report']==[expected]
            assert 'historical snapshot' in p.locator('.sr-report').inner_text().lower()
            assert p.locator('.sr-plot [data-sr-point]').count()==1
            assert 'Clarify steep slope specifications' not in p.locator('.sr-report').inner_text()
            bounds();shot('history')
            p.get_by_role('link',name='← History',exact=True).click();ready('#view-tools-p6')
        if mode=='active':
            p.wait_for_function("document.querySelector('#banner').innerText.includes('Your previous results remain available')")
    bounds()
    if mode=='normal' and w==1280:
        goto('/dashboard/?snapshot_report='+run+'&brand=wrong','.sr-report')
        assert 'unavailable' in p.locator('.sr-report').inner_text().lower()
    assert not errors and not writes,(mode,w,errors,writes)
    p.close();print('PASS',mode,w,'light' if light else 'dark',flush=True)
if __name__=='__main__':
    states=sys.argv[1:] or ['normal','first','missing','thin','no-aio','break','active','empty','published','monitoring','marker-break']
    widths=[1280] if os.getenv('QA_FAST') else [1280,390,360,320]
    with sync_playwright() as q:
        b=q.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        for state in states:
            for width in widths:verify(b,state,width,850 if width==1280 else 844)
        if not os.getenv('QA_FAST'):verify(b,'normal',390,844,True)
        b.close()
