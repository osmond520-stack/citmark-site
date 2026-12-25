"""Isolated browser QA for selected standard / extended engine report scoring.
All records are synthetic, internally reconciled examples. Browser requests are
intercepted; no production endpoints, paid runs, account data or writes used.
"""
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import collections, copy, importlib.util, json, mimetypes, os, re, subprocess, sys, tempfile, uuid
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('ov',ROOT/'tests/overview-final-reader.py')
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
B,U,BRAND,QS=base.B,base.U,base.BRAND,base.QS
OUT=Path(os.environ.get('CITMARK_QA_OUTPUT',tempfile.mkdtemp())); OUT.mkdir(parents=True,exist_ok=True)
STD=['chatgpt','gemini','aio','perplexity','bing_aimode']
EXT=['claude','deepseek','grok_web','meta_ai']
LABELS={'chatgpt':'ChatGPT','gemini':'Gemini','aio':'Google','ai_mode':'Google AI Mode','perplexity':'Perplexity','bing_aimode':'Bing AI Mode','claude':'Claude','deepseek':'DeepSeek','grok_web':'Grok','meta_ai':'Meta AI'}
STATES={
 'full5':[(STD,[],{})],
 'subset1':[(['gemini'],[],{})],
 'subset3':[(['chatgpt','perplexity','bing_aimode'],[],{})],
 'google-zero':[(['aio'],[],{'aio':'zero'})],
 'extension1':[(['chatgpt','gemini','perplexity'],['claude'],{})],
 'extension-multi':[(['chatgpt'],['claude','deepseek','grok_web','meta_ai'],{}),(['chatgpt'],['claude','deepseek','grok_web','meta_ai'],{})],
 'extension-zero':[(['chatgpt','gemini'],['deepseek'],{'deepseek':'zero'})],
 'extension-no-rows':[(['chatgpt','gemini'],['deepseek'],{'deepseek':'missing'})],
 'extension-zero-readback':[(['chatgpt','gemini'],['deepseek'],{'deepseek':'readback-zero'})],
 'extension-unclassified':[(['chatgpt','gemini'],['grok_web'],{'grok_web':'unclassified'})],
 'extension-not-read':[(['chatgpt','gemini'],['grok_web'],{'grok_web':'not-read'})],
 'extension-thin':[(['chatgpt','gemini'],['claude','meta_ai'],{'claude':'thin'})],
 'standard-thin':[(['chatgpt','gemini'],['claude'],{'chatgpt':'thin'})],
 'combo-change':[(['chatgpt'],['claude'],{}),(['chatgpt'],['claude'],{}),(['chatgpt','gemini'],['deepseek'],{}),(['chatgpt','gemini'],['deepseek'],{})],
}
PLANNED=45

def ident(n):return str(uuid.UUID(int=50000+n))
def rate(h,n):return round(h*100/n,2) if n else None
def pct(r):return '—' if r is None else f'{r:.1f}%'
def hc(rows):
    v=[a for a in rows if a['status']=='ok' and isinstance((a.get('summary') or {}).get('brand_mentioned'),bool)]
    return sum(a['summary']['brand_mentioned'] for a in v),len(v)
def tally(h,n):return {'hits':h,'returned':n,'rate':rate(h,n) if n>=20 else None,'point_ok':n>=20}
def group_tally(legs,extra=(0,0)):
    h=sum(l['hits'] for l in legs)+extra[0];n=sum(l['returned'] for l in legs)+extra[1]
    ready=bool(legs) and all(l['returned']>=20 for l in legs)
    return dict(hits=h,returned=n,rate=rate(h,n) if ready else None,point_ok=ready)
def rows_for(e,i,mode):
    # Returned status and known mention judgments are intentionally separate.
    if mode in ('missing','readback-zero'):return []
    pool=STD+['ai_mode']+EXT;j=pool.index(e)
    n=0 if mode=='zero' else 10 if mode=='thin' else 45 if mode=='unclassified' else (8+i if e=='aio' else 30+(j*3+i)%16)
    rows=[]
    for k in range(PLANNED):
        q=k//3;ok=k<n;yes=ok and (k+j+i)%4==0
        known=ok and mode!='unclassified'
        summary=dict(brand_mentioned=yes,citation_hostnames=[]) if known else {} if ok else None
        verdict=None if mode=='not-read' else ('recommended' if k%2==0 else 'mentioned_only') if known and yes else 'not_mentioned' if known else None
        example=f'FIXTURE {e} run {i} question {q+1}: '+(BRAND+' is mentioned.' if yes and known else 'Returned original without a mention judgment.' if ok and not known else 'No brand in this answer.')
        rows.append(dict(answer_id=ident(i*10000+j*100+k),question_id=base.pid(q),slot=f'Q{q+1}',question_text=QS[q],engine=e,status='ok' if ok else 'error',answer_text=example if ok else '',fetched_at=(date(2026,12,19)+timedelta(days=i)).isoformat()+'T12:00:00Z',summary=summary,mention_judgment=yes if known else None,recommendation=verdict))
    return rows

def fixtures(mode):
    docs=[];window_rows=[]
    for i,(std,ext,overrides) in enumerate(STATES[mode]):
        std=list(std);ext=list(ext)
        d=(date(2026,12,19)+timedelta(days=i)).isoformat();stamp=d+'T12:00:00Z'
        all_rows={e:rows_for(e,i,overrides.get(e,'')) for e in std+ext}
        # Main-run history detail deliberately does not bind the AI Mode sibling.
        # The independently validated aggregated server window may carry its tally.
        if 'aio' in std:all_rows['ai_mode']=rows_for('ai_mode',i,overrides.get('ai_mode',''))
        detail_rows=[a for e,rr in all_rows.items() if e!='ai_mode' for a in rr]
        selected=std+ext
        per={}
        for e in selected:
            rr=all_rows[e];ok=sum(a['status']=='ok' for a in rr)
            if overrides.get(e)!='missing':per[e]=dict(total=PLANNED,done=PLANNED,succeeded=ok,failed=PLANNED-ok)
        returned=sum(x['succeeded'] for x in per.values());total=PLANNED*len(selected)
        run=dict(run_id=base.rid(i),brand_id=B,brand_name=BRAND,brand_domain='sunseekertech.com',status='done' if returned==total else 'partial',started_at=stamp,finished_at=stamp,engines=selected,rounds=3,question_count=15,question_set_hash='qa-selected-questions',mix_version='qa-same',progress=dict(total=total,done=total,succeeded=returned,failed=total-returned,reconciled=not any(v=='missing' for v in overrides.values()),per_engine=per))
        rec_by={};recq=collections.defaultdict(Counter)
        for e in selected:
            rows=all_rows[e];c=Counter(a['recommendation'] for a in rows if a['status']=='ok' and a['recommendation'] is not None)
            rec_by[e]=dict(n=sum(c.values()),k=c['recommended'],mentioned_only_k=c['mentioned_only'])
            for a in rows:
                if a['status']=='ok' and a['recommendation'] is not None:recq[a['question_id']][a['recommendation']]+=1
        rec=dict(state='done',by_engine=rec_by,by_question=[dict(question_id=q,n=sum(c.values()),recommended=c['recommended'],mentioned_only=c['mentioned_only'],not_mentioned=c['not_mentioned']) for q,c in recq.items()])
        window_rows.append(dict(day=d, std=std, ext=ext, rows=all_rows))
        group=[x for x in window_rows if set(x['std'])==set(std) and set(x['ext'])==set(ext) and date.fromisoformat(d)-date.fromisoformat(x['day'])<=timedelta(days=30)][-5:]
        def pooled(e):return hc([a for item in group for a in item['rows'].get(e,[])])
        def leg(e):
            h,n=pooled(e)
            raw=sum(a['status']=='ok' for item in group for a in item['rows'].get(e,[]))
            return dict(planned=PLANNED*len(group),returned=n,answers_returned=raw,hits=h,rate=rate(h,n) if n>=20 else None,state='ok' if n>=20 else 'building')
        legs={e:leg(e) for e in std if e!='aio'}
        am=leg('ai_mode') if 'aio' in std else None
        ah,an=pooled('aio') if 'aio' in std else (0,0)
        google=dict(aimode=am,aio=dict(planned=PLANNED*len(group),appeared=an,valid=an,mentions=ah,mention_rate=rate(ah,an),state='zero' if not an else 'thin' if an<20 else 'normal')) if 'aio' in std else None
        headline=group_tally(list(legs.values())+([am] if am else []),(ah,an))
        ext_legs={e:leg(e) for e in ext}
        w=dict(runs_included=len(group),**{'from':group[0]['day'],'to':d},headline=headline,legs=legs,google=google,standard_engines=std,extended_engines=ext)
        if ext:w['extended']=dict(headline=group_tally(list(ext_legs.values())),legs=ext_legs)
        qdata=[dict(id=base.pid(q),slot=f'Q{q+1}',question_text=word) for q,word in enumerate(QS)]
        docs.append(dict(run=run,answers=detail_rows,questions=qdata,question_count=15,rounds=3,window=w,recommendation=rec,competitor_share=None,aio_run=dict(planned=PLANNED if 'aio' in std else 0,appeared=sum(a['status']=='ok' for a in all_rows.get('aio',[])))))
    return docs

def mark_values(root, attr):return root.locator('['+attr+']').evaluate_all('(els,a)=>els.map(e=>e.getAttribute(a))',attr)
def shown(root,sel):return root.locator(sel).count()>0

def verify(browser,width,height,mode):
    docs=fixtures(mode);latest=docs[-1];hist=[d['run'] for d in docs[::-1]]
    p=browser.new_page(viewport=dict(width=width,height=height));p.set_default_timeout(12000)
    p.clock.set_fixed_time('2026-12-24T02:00:00Z')
    errors=[];writes=[];seen=[]
    p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    def serve(t):
        req=t.request;path=urlparse(req.url).path;seen.append(path)
        if req.method!='GET':writes.append((path,req.method));return t.fulfill(status=405,json={})
        if path.startswith('/dashboard/'):return t.fulfill(path=str(ROOT/'dashboard/index.html'),content_type='text/html')
        if path.startswith('/assets/') or path.endswith(('.svg','.ico','.webmanifest','.png','.woff2')):
            f=ROOT/path.lstrip('/')
            return t.fulfill(path=str(f),content_type='text/javascript' if f.suffix=='.mjs' else (mimetypes.guess_type(f.name)[0] or 'application/octet-stream')) if f.is_file() else t.fulfill(body='')
        if path=='/auth/me':data=dict(user_id=U,team_id=U,brand_id=B,role='owner',tier='growth',subscription_status='active',email='qa@example.test')
        elif path=='/brands':data={'brands':[dict(id=B,name=BRAND,domain='sunseekertech.com',category='Robotic Lawn Mowers')]}
        elif path=='/snapshots/history':data={'runs':hist}
        elif path=='/snapshots/history/diff':data={'questions':[]}
        elif path.startswith('/snapshots/history/'):data=next((d for d in docs if d['run']['run_id']==path.rsplit('/',1)[-1]),{})
        elif path.startswith('/snapshots/') and path.endswith('/answers'):data=next((d['answers'] for d in docs if d['run']['run_id']==path.split('/')[2]),[])
        elif path=='/agent/drafts':data={'drafts':[],'waiting_count':0}
        elif path=='/agent/inbox/count':data={'waiting':0}
        elif path=='/impact/score-series':data={'points':[dict(run_id=d['run']['run_id'],evidence_sufficient=True) for d in docs]}
        elif path=='/public/breakpoints':data={'breakpoints':[]}
        elif path.startswith('/notifications'):data={'notifications':[]}
        else:data={}
        t.fulfill(json=data)
    p.route('**/*',serve)
    def ready(sel):p.wait_for_selector('#view[data-ready=true]');p.wait_for_selector(sel)
    def bounds():assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("main").scrollWidth<=innerWidth'),(mode,width,p.url)
    def shot(name,sel=None):
        if sel and p.locator(sel).count():p.locator(sel).first.scroll_into_view_if_needed()
        p.screenshot(path=OUT/f'{mode}-{width}-{name}.png',animations='disabled')
    def compare_standard(doc,root,attr):
        got=set(mark_values(root,attr));want=set(doc['window']['standard_engines'])
        # Google is the paired selected seat, even if the UI calls it AI Mode.
        if 'ai_mode' in got:got.remove('ai_mode');got.add('aio')
        assert got==want,(mode,width,attr,got,want)
    def compare_extended(doc,root,attr):
        got=set(mark_values(root,attr));want=set(doc['window']['extended_engines'])
        assert got==want,(mode,width,attr,got,want)
    def contains_score(root,value):
        assert pct(value) in root.inner_text(),(mode,width,pct(value),root.inner_text())
    def overview(doc):
        ov=p.locator('.edov');w=doc['window']
        compare_standard(doc,ov,'data-ov-standard-engine')
        compare_extended(doc,ov,'data-ov-extended-engine')
        contains_score(ov.locator('.cover-title'),w['headline']['rate'])
        assert ov.locator('#fusTraj svg').count()==1 and ov.locator('.fusion-plot').count()==1
        sec=ov.locator('[data-ov-extended-score]')
        assert sec.count()==bool(w.get('extended')),(mode,width,sec.count())
        if sec.count():contains_score(sec,w['extended']['headline']['rate'])
        if mode=='combo-change':
            assert ov.locator('[data-breakpoint]').count()==1
            assert ov.locator('[data-headline-segment]').count()==2
        bounds();shot('overview');
        if sec.count():shot('overview-extended','[data-ov-extended-score]')
    def report(doc,historical=False):
        root=p.locator('.sr-report');w=doc['window'];std=w['standard_engines'];ext=w['extended_engines']
        compare_standard(doc,root,'data-sr-standard-engine')
        compare_extended(doc,root,'data-sr-extended-engine')
        # A missing canonically bound AI Mode main-run record must not be replaced by rolling data.
        complete='aio' not in std
        counts=[hc([a for a in doc['answers'] if a['engine']==e]) for e in std]
        h,n=map(sum,zip(*counts));single=rate(h,n) if complete and all(v>=20 for _,v in counts) else None
        contains_score(root.locator('.sr-score').first,single)
        if complete:assert f'{h:,} mention' in root.inner_text() and re.search(rf'\b{n:,} (?:available )?valid',root.inner_text()),(mode,width,h,n)
        assert root.locator('.sr-qrow').count()>=15
        sec=root.locator('[data-sr-extended-score]')
        assert bool(sec.count())==bool(ext),(mode,width,sec.count(),ext)
        if ext:
            counts_ext=[hc([a for a in doc['answers'] if a['engine']==e]) for e in ext]
            eh,en=map(sum,zip(*counts_ext))
            ext_single=rate(eh,en) if all(v>=20 for _,v in counts_ext) else None
            single_ext=root.locator('.sr-extended-summary')
            contains_score(single_ext.locator('.sr-extended-value'),ext_single)
            if en:assert f'{eh:,} mentions in {en:,} valid answers' in single_ext.inner_text(),(mode,width,single_ext.inner_text())
            else:assert 'No valid extended-engine answers available for this snapshot.' in single_ext.inner_text() and '0 mentions in 0' not in single_ext.inner_text(),(mode,width,single_ext.inner_text())
            # At least the rolling extension value is present in its own scope.
            assert pct(w['extended']['headline']['rate']) in '\n'.join(sec.all_text_contents()),(mode,width,sec.all_text_contents())
            # A zero / missing / unclassified selected add-on must not disappear.
            for e in ext:
                row=root.locator(f'[data-sr-extended-engine="{e}"]').first
                rtext=row.inner_text()
                assert LABELS[e] in rtext,(mode,width,e,rtext)
                actual=[a for a in doc['answers'] if a['engine']==e]
                valid_h,valid_n=hc(actual);returned_n=sum(a['status']=='ok' for a in actual)
                known_zero=doc['run']['progress']['reconciled'] and doc['run']['progress']['per_engine'].get(e,{}).get('succeeded')==0
                if not actual and not known_zero:assert 'No answer records available.' in rtext,(mode,width,e,rtext)
                elif returned_n==0:assert 'No answers returned.' in rtext,(mode,width,e,rtext)
                else:
                    assert f'{returned_n} / {PLANNED}' in rtext,(mode,width,e,rtext)
                    if valid_n:assert f'{valid_h} / {valid_n}' in rtext,(mode,width,e,rtext)
                    if not valid_n or any(a['status']=='ok' and a['recommendation'] is None for a in actual):assert 'Returned, not yet read.' in rtext,(mode,width,e,rtext)
            aggregate=root.locator('.sr-extended-window')
            assert aggregate.locator('.sr-plot [data-sr-extended-point]').count()==sum(d['window'].get('extended',{}).get('headline',{}).get('point_ok',False) for d in docs[:docs.index(doc)+1]),(mode,width,aggregate.locator('.sr-plot [data-sr-extended-point]').count(),aggregate.inner_text())
            assert root.locator('[data-sr-extended-question]').count()>0,(mode,width,'No independent question evidence')
        bounds();shot('history-report' if historical else 'report')
        if ext:shot('history-extended' if historical else 'report-extended','[data-sr-extended-score]')
    p.goto('https://qa.test/dashboard/');ready('.edov');overview(latest)
    p.get_by_role('link',name='Full report',exact=True).click();ready('.sr-report #sr-method')
    assert parse_qs(urlparse(p.url).query)['snapshot_report']==[latest['run']['run_id']]
    report(latest)
    # Real navigation through extension evidence. Require question and engine pinned.
    if mode in ('extension1','extension-multi','extension-unclassified','extension-not-read'):
        ex=p.locator('[data-sr-extended-question] a[href*="snapshot_answers"]').first
        if not ex.count():ex=p.locator('a[data-sr-extended-question][href*="snapshot_answers"]').first
        assert ex.count(),(mode,width,'No extension-specific evidence link')
        href=ex.get_attribute('href');params=parse_qs(urlparse(href).query)
        assert params.get('snapshot_answers')==[latest['run']['run_id']] and params.get('question')
        expected_engine=params.get('engine',[''])[0]
        assert expected_engine in latest['window']['extended_engines'],(mode,width,href)
        ex.click();ready('#aaQuestionTitle')
        assert p.locator('#aaQuestionTitle').inner_text() in QS
        assert LABELS[expected_engine] in p.locator('.aa-author').inner_text(),(mode,width,href,p.locator('.aa-author').inner_text())
        assert p.locator('.aa-original').count() and 'FIXTURE '+expected_engine in p.locator('.aa-original').inner_text()
        bounds();shot('extension-original')
    if mode=='combo-change':
        # History URL deliberately selects earlier actual engine set, not current settings.
        old=docs[0];p.goto('https://qa.test/dashboard/?snapshot_history=1');ready('#view-tools-p6')
        links=p.get_by_role('link',name='View snapshot',exact=True)
        assert links.count()==len(docs),(mode,width,links.count())
        links.last.click();ready('.sr-report #sr-method')
        assert parse_qs(urlparse(p.url).query)['snapshot_report']==[old['run']['run_id']]
        assert 'historical snapshot' in p.locator('.sr-report').inner_text().lower()
        report(old,True)
        p.get_by_role('link',name='← History',exact=True).click();ready('#view-tools-p6')
    assert not writes and not errors,(mode,width,writes,errors)
    p.close();print('PASS',mode,width,flush=True)


def verify_focus(browser,kind,width,height):
    """Specific wire precedence + exported data check, separate from full matrix."""
    docs=fixtures('extension-multi');latest=docs[-1];run=latest['run']['run_id'];new=kind=='new-window-priority'
    expected=copy.deepcopy(latest['window']);std=expected['headline'];ext=expected['extended']['headline']
    if not new:
        for d in docs:
            for key in ('standard_engines','extended_engines','extended'):d['window'].pop(key,None)
            # This superficially eligible old score cannot establish the selected subset scope.
            assert d['window']['headline']['point_ok']
    p=browser.new_page(viewport=dict(width=width,height=height));p.set_default_timeout(12000)
    p.clock.set_fixed_time('2026-12-24T02:00:00Z')
    errors=[];writes=[]
    p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    def serve(t):
        req=t.request;path=urlparse(req.url).path
        if req.method!='GET':writes.append((path,req.method));return t.fulfill(status=405,json={})
        if path.startswith('/dashboard/'):return t.fulfill(path=str(ROOT/'dashboard/index.html'),content_type='text/html')
        if path.startswith('/assets/') or path.endswith(('.svg','.ico','.webmanifest','.png','.woff2')):
            f=ROOT/path.lstrip('/')
            return t.fulfill(path=str(f),content_type='text/javascript' if f.suffix=='.mjs' else (mimetypes.guess_type(f.name)[0] or 'application/octet-stream')) if f.is_file() else t.fulfill(body='')
        if path=='/auth/me':data=dict(user_id=U,team_id=U,brand_id=B,role='owner',tier='growth',subscription_status='active',email='qa@example.test')
        elif path=='/brands':data={'brands':[dict(id=B,name=BRAND,domain='sunseekertech.com',category='Robotic Lawn Mowers')]}
        elif path=='/snapshots/history':data={'runs':[d['run'] for d in docs[::-1]]}
        elif path=='/snapshots/history/diff':data={'questions':[]}
        elif path.startswith('/snapshots/history/'):data=next((d for d in docs if d['run']['run_id']==path.rsplit('/',1)[-1]),{})
        elif path.startswith('/snapshots/') and path.endswith('/answers'):data=next((d['answers'] for d in docs if d['run']['run_id']==path.split('/')[2]),[])
        elif path=='/agent/drafts':data={'drafts':[],'waiting_count':0}
        elif path=='/agent/inbox/count':data={'waiting':0}
        elif path=='/impact/score-series':data={'points':[dict(run_id=d['run']['run_id'],evidence_sufficient=False) for d in docs]}
        elif path=='/public/breakpoints':data={'breakpoints':[]}
        elif path.startswith('/notifications'):data={'notifications':[]}
        else:data={}
        t.fulfill(json=data)
    p.route('**/*',serve)
    def ready(sel):p.wait_for_selector('#view[data-ready=true]');p.wait_for_selector(sel)
    def export(expected_strings):
        p.get_by_role('button',name='Export brief',exact=True).click();p.wait_for_selector('.brief-content')
        content=p.locator('.brief-content').inner_text()
        for line in expected_strings:assert line in content,(kind,width,line,content)
        if width==1280:
            with p.expect_download() as d:p.get_by_role('button',name='Download Markdown').click()
            md=Path(d.value.path()).read_text()
            for line in expected_strings:assert line in md,(kind,width,line,md)
        p.keyboard.press('Escape')
    p.goto('https://qa.test/dashboard/');ready('.edov')
    ov=p.locator('.edov')
    assert ov.locator('[data-ov-standard-engine]').count()==1 and ov.locator('[data-ov-extended-engine]').count()==4
    assert ov.locator('#fusTraj [data-headline-point]').count()==(2 if new else 0),(kind,width,ov.locator('#fusTraj').inner_text())
    assert ov.locator('#fusTraj [data-headline-segment]').count()==(1 if new else 0),(kind,width)
    if new:
        assert pct(std['rate']) in ov.locator('.cover-title').inner_text() and pct(ext['rate']) in ov.locator('[data-ov-extended-score]').inner_text()
        export(['Standard-engine rolling window',f"{std['hits']} mentions in {std['returned']} valid window answers.",'Extended-engine rolling window',f"{ext['hits']}/{ext['returned']} valid answers",'Excluded from the standard score.'])
    else:
        assert 'Mention rate unavailable' in ov.locator('.cover-title').inner_text() and ov.locator('[data-ov-extended-score]').inner_text()=='—'
        export(['Window score unavailable for this engine selection.','Extended-engine window unavailable.'])
    p.get_by_role('link',name='Full report',exact=True).click();ready('.sr-report #sr-method')
    assert parse_qs(urlparse(p.url).query).get('snapshot_report')==[run]
    sr=p.locator('.sr-report')
    assert sr.locator('.sr-plot [data-sr-point]').count()==(2 if new else 0),(kind,width)
    assert sr.locator('.sr-plot [data-sr-segment]').count()==(1 if new else 0),(kind,width)
    assert sr.locator('.sr-plot [data-sr-extended-point]').count()==(2 if new else 0),(kind,width)
    assert sr.locator('.sr-plot [data-sr-extended-segment]').count()==(1 if new else 0),(kind,width)
    std_h,std_n=hc([a for a in latest['answers'] if a['engine']=='chatgpt']);ext_h,ext_n=hc([a for a in latest['answers'] if a['engine'] in EXT])
    assert pct(rate(std_h,std_n)) in sr.locator('.sr-score').inner_text()
    assert pct(rate(ext_h,ext_n)) in sr.locator('.sr-extended-summary .sr-extended-value').inner_text()
    if new:export(['Selected extended engines',f'{ext_h}/{ext_n} valid answers',f"{ext['hits']}/{ext['returned']} valid answers",f"{std['hits']}/{std['returned']} valid answers",'Excluded from the standard mention rate.'])
    else:export(['Selected extended engines',f'{ext_h}/{ext_n} valid answers','Window rate unavailable.','Extended-engine window unavailable.'])
    assert not errors and not writes,(kind,width,errors,writes)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("main").scrollWidth<=innerWidth')
    p.close();print('PASS focused',kind,width,flush=True)


def verify_backend_wire(path):
    """Direct cross-language check of actual backend get_run_merged output.
    The input is the backend agent's FakeDB fixture, not production or native SQL.
    No Python recreation of the history window is used in this integration test.
    """
    source=json.loads(Path(path).read_text());assert source['fixture_only'] is True
    assert 'actual Python history.get_run_merged' in source['source']
    models={}
    for key,c in source['cases'].items():
        d=c['detail'];models[key]=dict(run=d['run'],window=d['window'],overviewAnswers=d['answers'],snapshotReportCore=dict(questions=c['questions'],questionCount=d['question_count'],rounds=d['rounds']),aioRun=d['aio_run'])
    js=r"""
    global.window={};global.location={origin:'https://qa.test'};require(process.argv[1]);
    const api=window.CitMarkSnapshotReport,data=JSON.parse(require('fs').readFileSync(0,'utf8'));
    const result=Object.fromEntries(Object.entries(data).map(([k,m])=>{
      const s=api.recordSet(m),sel=api.selection(m),std=api.windowHeadline(m),ext=api.windowHeadline(m,'extended');
      return [k,{selection:{wire:sel.wire,standard:sel.standardIds,extended:sel.extendedIds},standard:std,extended:ext,single:{n:s.n,h:s.h,back:s.back,rate:s.headline,extendedN:s.extendedN,extendedH:s.extendedH,extendedBack:s.extendedBack,extendedRate:s.extendedHeadline},standardIds:s.answers.map(a=>a.answer_id),extendedIds:s.optional.flatMap(o=>o.rows.map(a=>a.answer_id))}];
    }));console.log(JSON.stringify(result));
    """
    r=subprocess.run(['node','-e',js,str(ROOT/'assets/snapshot-report.js')],input=json.dumps(models),capture_output=True,text=True,check=True)
    result=json.loads(r.stdout)
    def check_score(got,want,key,pool):
        if want is None:assert got is None,(key,pool,got,want);return
        assert got is not None,(key,pool,got,want)
        for field in ('hits','returned','point_ok'):assert got[field]==want[field],(key,pool,field,got,want)
        assert (got['rate'] is None and want['rate'] is None) or (got['rate'] is not None and want['rate'] is not None and abs(got['rate']-want['rate'])<=.011),(key,pool,got,want)
    def actual(rows):
        unique=list({a['answer_id']:a for a in rows}.values())
        valid=[a for a in unique if a['status']=='ok' and isinstance(a.get('mention_judgment'),bool)]
        return sum(a['mention_judgment'] for a in valid),len(valid),[a['answer_id'] for a in unique]
    for key,m in models.items():
        w=m['window'];got=result[key];std=set(w['standard_engines']);ext=set(w['extended_engines'])
        assert got['selection']['wire'] and set(got['selection']['standard'])==std and set(got['selection']['extended'])==ext,(key,got['selection'],std,ext)
        check_score(got['standard'],w['headline'],key,'standard')
        check_score(got['extended'],(w.get('extended') or {}).get('headline'),key,'extended')
        std_actual=std|({'ai_mode'} if 'aio' in std else set())
        sh,sn,si=actual([a for a in m['overviewAnswers'] if a['engine'] in std_actual]);eh,en,ei=actual([a for a in m['overviewAnswers'] if a['engine'] in ext])
        single=got['single'];assert (single['h'],single['n'],single['extendedH'],single['extendedN'])==(sh,sn,eh,en),(key,single,sh,sn,eh,en)
        assert set(got['standardIds'])==set(si) and set(got['extendedIds'])==set(ei),(key,'selected-evidence-ids')
        if 'aio' in std and not any(a['engine']=='ai_mode' for a in m['overviewAnswers']):assert single['rate'] is None,(key,'heuristic sibling must not become exact single-run report')
        print('PASS backend-wire',key,'standard',w['headline'],'extended',(w.get('extended') or {}).get('headline'),'single',single,flush=True)
    # Serve the unchanged 1a backend output through the actual dashboard route.
    # The route wrapper includes get_run_merged's separate questions array.
    case=source['cases']['1a'];d={**case['detail'],'questions':case['questions']};run=d['run'];brand=run['brand_id'];rid=run['run_id'];name=run['brand_name']
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']);p=b.new_page(viewport=dict(width=1280,height=850));p.set_default_timeout(12000);p.clock.set_fixed_time('2026-12-24T02:00:00Z');errors=[];writes=[]
        p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
        def serve(t):
            req=t.request;path=urlparse(req.url).path
            if req.method!='GET':writes.append((path,req.method));return t.fulfill(status=405,json={})
            if path.startswith('/dashboard/'):return t.fulfill(path=str(ROOT/'dashboard/index.html'),content_type='text/html')
            if path.startswith('/assets/') or path.endswith(('.svg','.ico','.webmanifest','.png','.woff2')):
                f=ROOT/path.lstrip('/')
                return t.fulfill(path=str(f),content_type='text/javascript' if f.suffix=='.mjs' else (mimetypes.guess_type(f.name)[0] or 'application/octet-stream')) if f.is_file() else t.fulfill(body='')
            if path=='/auth/me':data=dict(user_id=U,team_id=U,brand_id=brand,role='owner',tier='growth',subscription_status='active',email='qa@example.test')
            elif path=='/brands':data={'brands':[dict(id=brand,name=name,domain=run['brand_domain'])]}
            elif path=='/snapshots/history':data={'runs':[run]}
            elif path.startswith('/snapshots/history/') and path.endswith(rid):data=d
            elif path=='/snapshots/history/diff':data={'questions':[]}
            elif path.startswith('/snapshots/') and path.endswith('/answers'):data=d['answers']
            elif path=='/agent/drafts':data={'drafts':[],'waiting_count':0}
            elif path=='/agent/inbox/count':data={'waiting':0}
            elif path=='/impact/score-series':data={'points':[dict(run_id=rid,evidence_sufficient=False)]}
            elif path=='/public/breakpoints':data={'breakpoints':[]}
            elif path.startswith('/notifications'):data={'notifications':[]}
            else:data={}
            t.fulfill(json=data)
        p.route('**/*',serve)
        def ready(sel):p.wait_for_selector('#view[data-ready=true]');p.wait_for_selector(sel)
        p.goto('https://qa.test/dashboard/');ready('.edov')
        assert '20.0%' in p.locator('.cover-title').inner_text() and p.locator('[data-ov-extended-score]').inner_text()=='70.0%'
        assert mark_values(p.locator('.edov'),'data-ov-standard-engine')==['chatgpt'] and mark_values(p.locator('.edov'),'data-ov-extended-engine')==['claude']
        p.screenshot(path=OUT/'backend-wire-1a-1280-overview.png',animations='disabled')
        p.get_by_role('link',name='Full report',exact=True).click();ready('.sr-report #sr-method')
        assert p.locator('.sr-score').first.inner_text()=='20.0%' and p.locator('.sr-extended-summary .sr-extended-value').inner_text()=='70.0%'
        assert p.locator('[data-sr-extended-score]').inner_text()=='70.0%'
        p.screenshot(path=OUT/'backend-wire-1a-1280-report.png',animations='disabled')
        assert not errors and not writes,(errors,writes)
        b.close();print('PASS backend-wire actual FakeDB fixture served through Overview → Full report at 1280; 6/30 vs 21/30',flush=True)


def verify_duplicate_data():
    """Defensive isolated JS recordSet check: duplicate IDs are not measurements.
    This deliberately corrupts the local fixture; it does not represent real data.
    """
    doc=fixtures('extension1')[0]
    m=dict(run={**doc['run'],'rec':doc['recommendation']},window=doc['window'],overviewAnswers=doc['answers'],snapshotReportCore=dict(questions=doc['questions'],questionCount=doc['question_count'],rounds=doc['rounds']),aioRun=doc['aio_run'])
    original_std=next(a for a in m['overviewAnswers'] if a['engine']=='chatgpt' and a['status']=='ok' and a['summary']['brand_mentioned'])
    original_ext=next(a for a in m['overviewAnswers'] if a['engine']=='claude' and a['status']=='ok' and a['summary']['brand_mentioned'])
    equal=copy.deepcopy(m);equal['overviewAnswers'].extend([copy.deepcopy(original_std),copy.deepcopy(original_ext)])
    conflicts_same_raw=copy.deepcopy(m);conflict=copy.deepcopy(m)
    for a in [original_std,original_ext]:
        variant=copy.deepcopy(a);variant['summary']['brand_mentioned']=False;variant['mention_judgment']=False;variant['recommendation']='not_mentioned';conflicts_same_raw['overviewAnswers'].append(copy.deepcopy(variant));variant['answer_text']+=' conflicting fixture variant'
        conflict['overviewAnswers'].append(variant)
    authoritative=copy.deepcopy(m)
    for a in authoritative['overviewAnswers']:
        if a['answer_id']==original_std['answer_id']:a['mention_judgment']=None # old summary true must not count
        if a['answer_id']==original_ext['answer_id']:a['summary']['brand_mentioned']=False # authoritative true must count
    js=r"""
    global.window={};global.location={origin:'https://qa.test'};
    require(process.argv[1]);
    const data=JSON.parse(require('fs').readFileSync(0,'utf8'));
    const result=data.map(m=>{
      const s=window.CitMarkSnapshotReport.recordSet(m);
      return {n:s.n,h:s.h,back:s.back,classified:s.classified,extendedN:s.extendedN,extendedH:s.extendedH,extendedBack:s.extendedBack,
              std:s.answers.map(a=>String(a.answer_id)),ext:s.optional.flatMap(o=>o.rows.map(a=>String(a.answer_id))),stdMeasured:s.answers.filter(a=>a.status==='ok'&&typeof (Object.hasOwn(a,'mention_judgment')?a.mention_judgment:a.summary?.brand_mentioned)==='boolean').map(a=>String(a.answer_id)),extMeasured:s.optional.flatMap(o=>o.rows.filter(a=>a.status==='ok'&&typeof (Object.hasOwn(a,'mention_judgment')?a.mention_judgment:a.summary?.brand_mentioned)==='boolean').map(a=>String(a.answer_id))),questions:s.qs.map(q=>q.rows.map(a=>String(a.answer_id))),extQuestions:s.extQuestions.map(q=>q.rows.map(a=>String(a.answer_id)))};
    });
    console.log(JSON.stringify(result));
    """
    p=subprocess.run(['node','-e',js,str(ROOT/'assets/snapshot-report.js')],input=json.dumps([m,equal,conflicts_same_raw,conflict,authoritative]),capture_output=True,text=True,check=True)
    base_data,dupe,uncertain,bad,auth=json.loads(p.stdout)
    # Exact repetition changes neither counts, classifications, questions nor the source IDs.
    assert dupe==base_data,(dupe,base_data)
    for a,group in ((original_std,'std'),(original_ext,'ext')):
        aid=a['answer_id'];assert base_data[group].count(aid)==1
        assert uncertain[group].count(aid)==1 and aid not in uncertain[group+'Measured'],(aid,group,uncertain)
        assert aid not in bad[group],(aid,group,bad)
        assert all(aid not in q for q in bad['questions']+bad['extQuestions']),(aid,bad)
    assert uncertain['back']==base_data['back'] and uncertain['extendedBack']==base_data['extendedBack']
    assert uncertain['n']==base_data['n']-1 and uncertain['h']==base_data['h']-1
    assert uncertain['extendedN']==base_data['extendedN']-1 and uncertain['extendedH']==base_data['extendedH']-1
    assert bad['n']==base_data['n']-1 and bad['h']==base_data['h']-1,(bad,base_data)
    assert bad['extendedN']==base_data['extendedN']-1 and bad['extendedH']==base_data['extendedH']-1,(bad,base_data)
    assert auth['n']==base_data['n']-1 and auth['h']==base_data['h']-1 and auth['back']==base_data['back'],(auth,base_data)
    assert auth['extendedN']==base_data['extendedN'] and auth['extendedH']==base_data['extendedH'],(auth,base_data)
    print('PASS authoritative mention_judgment null/true overrides stale summary, raw returned remains distinct',flush=True)
    print('PASS duplicate-answer-id exact repetition unchanged; conflicting judgments preserve one returned answer but no valid score; conflicting raw ID excluded',flush=True)

if __name__=='__main__':
    if len(sys.argv)==3 and sys.argv[1]=='--backend-wire':
        verify_backend_wire(sys.argv[2]);sys.exit(0)
    if sys.argv[1:]==['--duplicate-data']:
        verify_duplicate_data();sys.exit(0)
    if sys.argv[1:]==['--focused']:
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
            for k in ('new-window-priority','legacy-no-selection-wire'):
                for w,h in [(1280,850),(320,740)]:verify_focus(b,k,w,h)
            b.close()
        sys.exit(0)
    modes=sys.argv[1:] or list(STATES)
    widths=[(1280,850),(390,844),(360,800),(320,740)]
    if os.environ.get('QA_FAST')=='1':widths=widths[:1]
    if os.environ.get('QA_WIDTH') is not None:widths=[(w,h) for w,h in widths if str(w)==os.environ['QA_WIDTH']]
    assert widths, 'QA_WIDTH must match an accepted viewport'
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        for mode in modes:
            for w,h in widths:verify(b,w,h,mode)
        b.close()
