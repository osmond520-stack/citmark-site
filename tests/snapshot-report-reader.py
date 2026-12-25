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
    if mode in ('first','thin','no-aio','missing','active','empty') or mode.startswith('sparse-'):docs=docs[:1]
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
    if mode.startswith('sparse-'):
        # 15 planned, exactly two measured questions (+ true zero variant),
        # or a returned answer with no mention judgment. Missing answers
        # and an optional-only positive answer must not become negatives
        # or inflate the standard denominator.
        d=docs[0];valid_flags={} if mode=='sparse-none' else {'Q1':mode=='sparse-positive','Q2':False}
        picked=set()
        for a in d['answers']:
            slot=a['slot'];a.update(status='error',summary=None,answer_text='',recommendation=None)
            if a['engine']=='chatgpt' and slot in valid_flags and slot not in picked:
                picked.add(slot);flag=valid_flags[slot]
                a.update(status='ok',summary=dict(brand_mentioned=flag),answer_text='Fixture valid answer for '+a['question_text'],recommendation='mentioned_only' if flag else 'not_mentioned')
            elif a['engine']=='chatgpt' and slot=='Q3' and slot not in picked:
                picked.add(slot);a.update(status='ok',summary={},answer_text='Fixture returned answer without a measured mention judgment.')
        optional_rows=[];optional_added=False
        for j,a in enumerate(a for a in d['answers'] if a['engine']=='chatgpt'):
            optional={**a,'answer_id':base.pid(1000+j),'engine':'claude','status':'error','summary':None,'answer_text':'','recommendation':None}
            if a['slot']=='Q4' and not optional_added:
                optional_added=True
                optional.update(status='ok',summary=dict(brand_mentioned=True),recommendation='mentioned_only',answer_text='Fixture optional-only answer')
            optional_rows.append(optional)
        d['answers'].extend(optional_rows);d['run']['engines']=[*d['run']['engines'],'claude']
        n=len(valid_flags);h=sum(valid_flags.values());d['run']['status']='partial'
        d['recommendation']=None;d['competitor_share']=None;d['aio_run']=dict(planned=45,appeared=0)
        w=d['window'];w['headline'].update(hits=h,returned=n,rate=None,point_ok=False)
        for k,v in w['legs'].items():v.update(hits=h if k=='chatgpt' else 0,returned=n if k=='chatgpt' else 0,rate=None)
        w['google']['aimode'].update(hits=0,returned=0,rate=None)
        w['google']['aio'].update(appeared=0,mentions=0,mention_rate=None,state='zero')
        progress=d['run'].get('progress') or {}
        progress.update(total=len(d['answers']),done=len(d['answers']),succeeded=sum(a['status']=='ok' for a in d['answers']))
        progress['failed']=progress['total']-progress['succeeded']
        progress['per_engine']={e:dict(total=sum(a['engine']==e for a in d['answers']),done=sum(a['engine']==e for a in d['answers']),succeeded=sum(a['engine']==e and a['status']=='ok' for a in d['answers']),failed=sum(a['engine']==e and a['status']!='ok' for a in d['answers'])) for e in d['run']['engines']}
        d['run']['progress']=progress
        return docs,[],{}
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
    def assert_dock(origin):
        nav=p.locator('.dock-wrap .dock')
        nav.wait_for(state='visible')
        assert nav.locator('.dock-item').evaluate_all("els=>els.map(e=>e.dataset.go)")==['overview','questions','competitors','inbox','tools-p6']
        assert nav.locator('.dock-item.on').count()==1
        assert nav.locator('.dock-item[aria-current="page"]').get_attribute('data-go')==origin
        geo=nav.evaluate("""n=>{const r=n.getBoundingClientRect(),m=document.querySelector('main').getBoundingClientRect();
          return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,mainBottom:m.bottom,w:innerWidth,h:innerHeight,
            buttons:[...n.querySelectorAll('.dock-item')].map(e=>{const a=e.getBoundingClientRect();return {left:a.left,right:a.right,top:a.top,bottom:a.bottom,w:a.width,h:a.height};})};
        }""")
        assert geo['left']>=0 and geo['right']<=geo['w']+1 and geo['bottom']<=geo['h']+1,geo
        assert geo['mainBottom']<=geo['top']+1,geo
        assert all(b['w']>0 and b['h']>0 and b['left']>=geo['left']-1 and b['right']<=geo['right']+1 for b in geo['buttons']),geo
        return geo
    def verify_report_dock():
        report_url='/dashboard/?'+urlencode({'snapshot_report':run,'from':'overview'})
        p.evaluate("document.querySelector('main').scrollTop=0")
        geo=assert_dock('overview')
        assert p.locator('.sr-context .sr-back').inner_text()=='← Overview'
        assert p.locator('.sr-nav a').all_text_contents()==['Changes','Trends','By engine','Buyer questions','Rivals & sources','Actions & retests']
        theme='light' if light else 'dark'
        p.screenshot(path=OUT/f'menu_{w}_{theme}_top.png',animations='disabled')
        # Fixed menu is clear of the last interactive section at actual viewport.
        method=p.locator('#sr-method details summary')
        method.scroll_into_view_if_needed()
        assert method.evaluate("(e)=>e.getBoundingClientRect().bottom <= document.querySelector('.dock').getBoundingClientRect().top + 1")
        method.click()
        assert p.locator('#sr-method details').get_attribute('open') is not None
        p.evaluate("document.querySelector('main').scrollTop=document.querySelector('main').scrollHeight")
        p.screenshot(path=OUT/f'menu_{w}_{theme}_bottom.png',animations='disabled')
        assert_dock('overview')
        def section_visible(section):
            p.wait_for_function("""id=>{const e=document.getElementById(id),main=document.querySelector('main');if(!e||!main)return false;const r=e.getBoundingClientRect(),m=main.getBoundingClientRect();return r.top>=m.top-1&&r.top<m.bottom}""",arg=section)
            assert urlparse(p.url).fragment==section
            assert parse_qs(urlparse(p.url).query)['snapshot_report']==[run]
            assert_dock('overview')
        detail_path='/snapshots/history/'+run
        reads=seen.count(detail_path)
        p.locator('.sr-nav a[href="#sr-trend"]').click();section_visible('sr-trend')
        p.locator('.sr-nav a[href="#sr-engines"]').click();section_visible('sr-engines')
        p.go_back();section_visible('sr-trend')
        p.go_back();ready('.sr-report #sr-method')
        assert urlparse(p.url).fragment==''
        assert seen.count(detail_path)==reads,seen
        assert_dock('overview')
        goto(report_url+'#sr-questions','#sr-questions');section_visible('sr-questions')
        p.reload();ready('#sr-questions');section_visible('sr-questions')
        routes={'overview':'.edov','questions':'#view-questions','competitors':'#view-competitors','inbox':'#view-inbox','tools-p6':'#view-tools-p6'}
        for target,selector in routes.items():
            p.locator(f'.dock-item[data-go="{target}"]').click();ready(selector)
            assert not p.locator('.sr-report').count()
            assert not p.locator('body.snapshot-report-view').count()
            assert 'snapshot_report' not in parse_qs(urlparse(p.url).query)
            assert p.locator('.dock-item[aria-current="page"]').get_attribute('data-go')==target
            if target=='inbox':assert p.locator('#draftArea').input_value()==drafts[0]['content']
            goto(report_url,'.sr-report #sr-method')
            assert_dock('overview')
        p.get_by_role('link',name='← Overview',exact=True).click();ready('.edov')
        assert p.locator('.dock-item[aria-current="page"]').get_attribute('data-go')=='overview'
        p.get_by_role('link',name='Full report',exact=True).click();ready('.sr-report #sr-method')
        assert_dock('overview')
        print('DOCK_GEOMETRY',w,theme,json.dumps(geo),flush=True)
        print('DOCK_PASS',w,theme,'five real menu clicks, in-place anchors/direct hash/back, Overview return, bottom clearance',flush=True)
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
        assert_dock('overview')
        if w==320 and p.locator('.sr-class-stats span').count():
            words=p.locator('.sr-class-stats span').evaluate_all(r"""spans=>spans.flatMap(span=>{
              const cell=span.getBoundingClientRect();
              return [...span.childNodes].filter(n=>n.nodeType===3).flatMap(node=>[...node.textContent.matchAll(/\S+/g)].map(m=>{
                const range=document.createRange();range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length);
                const rects=[...range.getClientRects()];
                return {word:m[0],lines:rects.length,inBounds:rects.every(r=>r.left>=cell.left-1&&r.right<=cell.right+1)};
              }));
            })""")
            assert words and all(x['lines']==1 and x['inBounds'] for x in words),(mode,w,light,words)
        if mode=='missing':
            assert 'Google AI Mode detail unavailable' in text
            assert p.locator('.sr-score').inner_text()=='—'
        if mode=='thin':
            assert p.locator('.sr-plot [data-sr-point]').count()==0
        if mode=='first':
            assert p.locator('.sr-plot [data-sr-point]').count()==1
            assert p.locator('.sr-plot [data-sr-segment]').count()==0
        if mode.startswith('sparse-'):
            if mode=='sparse-none':
                expected='No measured buyer questions in this snapshot.'
                detail='15 buyer questions were planned; no valid question measurements are available.'
                basis='No valid answers available for this snapshot.'
            else:
                numerator=1 if mode=='sparse-positive' else 0
                expected=f'{BRAND} appeared in available answers to {numerator} of 2 measured buyer questions.'
                detail='2 of 15 planned buyer questions have valid answers.'
                basis=f'{numerator} '+('mention' if numerator==1 else 'mentions')+' in 2 available valid answers'
            assert p.locator('.sr-decision-right h2').inner_text()==expected
            assert detail in p.locator('.sr-decision-right').inner_text()
            assert p.locator('.sr-basis').inner_text()==basis
            assert p.locator('.sr-score').inner_text()=='—'
            assert '0 mentions in 0 available valid answers' not in text
            p.get_by_role('button',name='Export brief',exact=True).click()
            p.wait_for_selector('.brief-content')
            brief=p.locator('.brief-content').inner_text()
            assert expected in brief and detail in brief and basis in brief
            assert '0 mentions in 0 available valid answers' not in brief
            if w==1280:
                with p.expect_download() as downloaded:
                    p.get_by_role('button',name='Download Markdown').click()
                markdown=Path(downloaded.value.path()).read_text()
                assert expected in markdown and detail in markdown and basis in markdown
            p.keyboard.press('Escape')
            if mode!='sparse-none':
                title=p.locator('.sr-quick-grid article').first.locator('h3').inner_text()
                p.locator('.sr-quick-grid article').first.locator('a[href*="snapshot_answers"]').click();ready('#aaQuestionTitle')
                assert p.locator('#aaQuestionTitle').inner_text()==title
                q=parse_qs(urlparse(p.url).query)
                assert q['snapshot_answers']==[run] and q['question']==[next(x['id'] for x in latest['questions'] if x['question_text']==title)]
                p.get_by_role('link',name='← Snapshot report',exact=True).click();ready('.sr-report')
        if mode=='normal':
            assert 'Clarify steep slope specifications' in text
            measured={a['question_id'] for a in latest['answers'] if a['engine'] in E and a['status']=='ok' and isinstance((a.get('summary') or {}).get('brand_mentioned'),bool)}
            mentioned={a['question_id'] for a in latest['answers'] if a['engine'] in E and a['status']=='ok' and (a.get('summary') or {}).get('brand_mentioned') is True}
            assert len(measured)==15 and p.locator('.sr-decision-right h2').inner_text()==f'{BRAND} appeared in available answers to {len(mentioned)} of 15 buyer questions.'
            assert 'planned buyer questions have valid answers' not in p.locator('.sr-decision-right').inner_text()
            verify_report_dock()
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
            title=p.locator('.sr-quick-grid article').first.locator('h3').inner_text()
            p.locator('.sr-quick-grid article').first.locator('a[href*="snapshot_answers"]').click();ready('#aaQuestionTitle')
            q=parse_qs(urlparse(p.url).query)
            assert q['snapshot_answers']==[run]
            assert p.locator('#aaQuestionTitle').inner_text()==title
            assert q['question']==[next(x['id'] for x in latest['questions'] if x['question_text']==title)]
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
            assert_dock('tools-p6')
            p.screenshot(path=OUT/f'menu_{w}_{"light" if light else "dark"}_history.png',animations='disabled')
            assert p.locator('.sr-plot [data-sr-point]').count()==1
            assert 'Clarify steep slope specifications' not in p.locator('.sr-report').inner_text()
            bounds();shot('history')
            p.get_by_role('link',name='← History',exact=True).click();ready('#view-tools-p6')
            p.go_back();ready('.sr-report #sr-method')
            assert parse_qs(urlparse(p.url).query)['snapshot_report']==[expected]
            assert_dock('tools-p6')
            p.go_forward();ready('#view-tools-p6')
            assert not p.locator('.sr-report').count()
        if mode=='active':
            p.wait_for_function("document.querySelector('#banner').innerText.includes('Your previous results remain available')")
    bounds()
    if mode=='normal' and w==1280:
        goto('/dashboard/?snapshot_report='+run+'&brand=wrong','.sr-report')
        assert 'unavailable' in p.locator('.sr-report').inner_text().lower()
    assert not errors and not writes,(mode,w,errors,writes)
    p.close();print('PASS',mode,w,'light' if light else 'dark',flush=True)
if __name__=='__main__':
    states=sys.argv[1:] or ['normal','first','missing','thin','no-aio','break','active','empty','published','monitoring','marker-break','sparse-positive','sparse-zero','sparse-none']
    widths=[1280] if os.getenv('QA_FAST') else [1280,390,360,320]
    with sync_playwright() as q:
        b=q.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        for state in states:
            for width in widths:verify(b,state,width,850 if width==1280 else 844)
        if not os.getenv('QA_FAST'):
            verify(b,'normal',390,844,True)
            verify(b,'normal',320,844,True)
        b.close()
