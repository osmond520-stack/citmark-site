"""Local browser fixture for the frozen Overview + supported increments.
Synthetic terminal API readbacks; no production network, user account or writes.
"""
import os, json, uuid, collections, mimetypes, tempfile, sys, copy
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get('CITMARK_QA_OUTPUT',tempfile.mkdtemp())); OUT.mkdir(parents=True,exist_ok=True)
B=str(uuid.UUID(int=1)); U=str(uuid.UUID(int=2))
BRAND="Sunseeker Robotics"; E=['chatgpt','perplexity','gemini','ai_mode','bing_aimode','aio']
QS=['Best wire-free robotic mower for 35° steep slopes?','Sunseeker vs Mammotion Luba 2 reliability review','Quiet wire-free robot lawn mower for 1-acre lawns']+[f'Which mower is suitable for buyer question {i}?' for i in range(4,16)]
DATES=['2026-11-21','2026-11-28','2026-12-05','2026-12-12','2026-12-19']
TOT_NORMAL=[[225,70],[225,64],[217,54],[209,41],[221,50],[57,11]]
TOT_THIN=[[225,60],[222,64],[218,50],[209,47],[223,51],[13,2]]
TOT_ZERO=[[223,63],[221,56],[218,47],[211,37],[219,52],[0,0]]
TOT_NEW=[[90,26],[90,23],[87,20],[90,17],[90,19],[11,2]]
def alloc(n,i,k):return n*(i+1)//k-n*i//k
def pid(i):return str(uuid.UUID(int=100+i))
def rid(i):return str(uuid.UUID(int=200+i))
def did(i):return str(uuid.UUID(int=300+i))
def pct(h,n):return h/n*100 if n else None
def win(rows,i,breaks=False):
    r=rows[i]; a=[x for x in rows[:i+1] if x['fmt']==r['fmt']][-5:]
    m=45*len(a); cells=[[sum(x['counts'][j][k] for x in a) for k in (0,1)] for j in range(6)]
    def leg(n,h):return dict(planned=m,returned=n,hits=h,rate=pct(h,n) if n>=20 else None)
    g=cells[3]; ar,ah=cells[5]; total=sum(x[0] for x in cells); hits=sum(x[1] for x in cells); ok=all(n>=20 for n,h in cells[:5])
    return dict(runs_included=len(a),**{'from':a[0]['date'],'to':a[-1]['date']},headline=dict(hits=hits,returned=total,rate=pct(hits,total) if ok else None,point_ok=ok),legs={E[j]:leg(*cells[j]) for j in [0,1,2,4]},google=dict(aimode=leg(*g),aio=dict(planned=m,appeared=ar,mentions=ah,mention_rate=pct(ah,ar),state='zero' if not ar else 'thin' if ar<20 else 'normal')))
def fixtures(mode):
    ds=DATES; totals=TOT_NORMAL
    if mode=='thin':totals=TOT_THIN
    if mode=='zero':ds=['2026-11-24','2026-12-01','2026-12-08','2026-12-15','2026-12-21'];totals=TOT_ZERO
    if mode=='new2':ds=['2026-12-15','2026-12-19'];totals=TOT_NEW
    rows=[dict(date=d,fmt='same',counts=[[alloc(t,i,len(ds)) for t in pair] for pair in totals]) for i,d in enumerate(ds)]
    if mode=='new2': rows[0]['counts'][2]=[10,2] # genuine point gate on first fixture point
    if mode=='break':
        ds=['2026-10-25','2026-11-14','2026-11-21','2026-11-28','2026-12-12','2026-12-19','2026-12-22']
        rows=[dict(date=d,fmt='before' if i<4 else 'after',counts=[[44,9+i],[43,10+i],[44,11+i],[41,6+i],[42,7+i],[[20,4,5,4,23,11,9][i],[3,1,1,1,6,2,2][i]]]) for i,d in enumerate(ds)]
    # Anomaly states intentionally constructed independently, with counts re-derived.
    if mode in ('mixed','b'):
        rows[-1]['counts'][2]=[0,0]
    docs=[]
    for i,r in enumerate(rows):
        answers=[]; recby=collections.defaultdict(collections.Counter); per={}
        for j,e in enumerate(E):
            n,h=r['counts'][j]; succ=0; hits=0
            for k in range(45):
                q=k//3; ok=k<n; yes=ok and k<h
                # For A, previous five questions lose their mentions. Two
                # prior recommendations rank ahead of the earlier-only mentions.
                if mode in ('a','mixed') and i==len(rows)-2 and q<5 and j==0 and ok:yes=True
                if mode in ('a','mixed') and i==len(rows)-1 and q<5:yes=False
                # One previous/current pair is below the 3-answer floor.
                if mode in ('a','mixed') and i==len(rows)-1 and q==2:ok=j==0 and k%3<2;yes=False
                verdict='recommended' if yes and q in (3,4) and i==len(rows)-2 else 'mentioned_only' if yes else 'not_mentioned'
                hostnames=['bestcordlessmower.com','reddit.com','youtube.com','sunseekertech.com'][:((k+j)%4)+1] if ok and k<3 else []
                a=dict(answer_id=str(uuid.UUID(int=10000+i*1000+j*45+k)),question_id=pid(q),
                       slot=f'Q{q+1}',question_text=QS[q],engine=e,status='ok' if ok else 'error',
                       answer_text=('A measured example original for '+QS[q]+' '+(BRAND+' is mentioned.' if yes else 'No brand in this answer.')) if ok else '',
                       fetched_at=r['date']+'T12:00:00Z',summary=dict(brand_mentioned=yes,citation_hostnames=hostnames) if ok else None)
                answers.append(a)
                if ok:
                    succ+=1;hits+=yes;recby[pid(q)]['n']+=1;recby[pid(q)][verdict]+=1
            r['counts'][j]=[succ,hits]
            per[e]=dict(total=45,done=45,succeeded=succ,failed=45-succ)
        returned=sum(x['succeeded'] for x in per.values())
        rec=dict(state='done' if mode in ('a','mixed','none') else 'pending',by_question=[dict(question_id=q,n=c['n'],recommended=c['recommended'],mentioned_only=c['mentioned_only'],not_mentioned=c['not_mentioned']) for q,c in recby.items()])
        t=r['date']+'T12:00:00Z'
        run=dict(run_id=rid(i),brand_id=B,brand_name=BRAND,brand_domain='sunseekertech.com',status='partial' if returned<270 else 'done',started_at=t,finished_at=t,engines=E,rounds=3,question_count=15,question_set_hash='qa-same' if mode=='break' else 'qa-'+r['fmt'],mix_version=r['fmt'],progress=dict(total=270,done=270,succeeded=returned,failed=270-returned,reconciled=True,per_engine=per))
        share=None if mode=='new2' else dict(state='done',brand=dict(name=BRAND,share=62/225),competitors=[dict(name='Mammotion',share=180/225),dict(name='Segway Navimow',share=173/225),dict(name='Husqvarna',share=118/225)])
        docs.append(dict(run=run,answers=answers,recommendation=rec,competitor_share=share))
    for i,doc in enumerate(docs):doc['window']=win(rows,i)
    nd={'normal':3,'thin':1,'zero':0,'new2':2,'break':4,'a':1,'mixed':3,'b':1,'none':0,'locked':3,'unknown':1}.get(mode,3)
    titles=['Review source proof','Correct fact on Specs page','Add slope FAQ block','Fourth valid task']
    drafts=[dict(draft_id=did(i),case_id=str(uuid.UUID(int=400+i)),brand_id=B,brand_name=BRAND,template_id='page',purpose_label='Snapshot fix',case_class='unselected',action_title=titles[i],claim_excerpt=f'Actual fixture trigger {i+1}',created_at=f'2026-12-{22-i:02d}T01:00:00Z',status='waiting',needs_confirmation=False,target_url='https://sunseekertech.com/faq',publish=None,published=False,case_evidence=dict(answers=[dict(answer_id=str(uuid.UUID(int=500+i)),engine='chatgpt',verdict='mentioned_only',answer_text=f'Original evidence for draft {i+1}')]),content=f'Exact independent draft body {i+1}',facts={},facts_form={}) for i in range(nd)]
    if mode=='unknown':drafts[0].pop('action_title')
    return docs,drafts
def verify(browser,w,h,mode):
    docs,drafts=fixtures(mode);latest=docs[-1];hist=[x['run'] for x in reversed(docs)]
    pg=browser.new_page(viewport=dict(width=w,height=h));pg.set_default_timeout(6000);pg.clock.set_fixed_time('2026-12-24T02:00:00Z')
    errors=[];writes=[];seen=[]
    def serve(t):
        r=t.request;p=urlparse(r.url).path;seen.append(p)
        if r.method!='GET':writes.append((p,r.method));return t.fulfill(status=405,json={})
        if p.startswith('/dashboard/'):return t.fulfill(path=str(ROOT/'dashboard/index.html'),content_type='text/html')
        if p.startswith('/assets/') or p.endswith(('.svg','.ico','.webmanifest')):
            f=ROOT/p.lstrip('/')
            return t.fulfill(path=str(f),content_type='text/javascript' if f.suffix=='.mjs' else (mimetypes.guess_type(f.name)[0] or 'application/octet-stream')) if f.is_file() else t.fulfill(body='')
        if p=='/auth/me':d=dict(user_id=U,team_id=U,brand_id=B,role='owner',tier='monitoring' if mode=='locked' else 'growth',subscription_status='active',email='qa@example.test')
        elif p=='/brands':d={'brands':[dict(id=B,name=BRAND,domain='sunseekertech.com',category='Robotic Lawn Mowers')]}
        elif p=='/snapshots/history':d={'runs':hist}
        elif p=='/snapshots/history/diff':d={'questions':[]}
        elif p.startswith('/snapshots/history/'):d=next((x for x in docs if x['run']['run_id']==p.rsplit('/',1)[-1]),{})
        elif p=='/agent/drafts':d={'drafts':drafts,'waiting_count':len(drafts)}
        elif p.startswith('/agent/inbox/'):d=next((x for x in drafts if x['draft_id']==p.rsplit('/',1)[-1]),{})
        elif p=='/agent/inbox/count':d={'waiting':len(drafts)}
        elif p=='/impact/actions':d={'actions':[dict(id=did(9),kind='fix',status='planned',title='Unbound action must not become draft')]}
        elif p=='/impact/score-series':d={'points':[dict(run_id=x['run']['run_id'],evidence_sufficient=True) for x in docs]}
        elif p=='/public/breakpoints':d={'breakpoints':[]}
        elif p.startswith('/notifications'):d={'notifications':[]}
        else:d={}
        t.fulfill(json=d)
    pg.route('**/*',serve);pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    def home():
        pg.goto('https://qa.test/dashboard/'); pg.wait_for_selector('#view[data-ready=true]');pg.wait_for_selector('.edov .fusion-row')
        pg.evaluate('document.fonts.ready');pg.wait_for_timeout(150)
    def bounds():
        assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("main").scrollWidth<=innerWidth'),(mode,w)
    def shot(name,full=False):
        if full:
            height=pg.evaluate('Math.ceil(document.querySelector("main").scrollHeight+160)')
            pg.set_viewport_size(dict(width=w,height=max(h,height)))
        pg.screenshot(path=OUT/f'{mode}_{w}_{name}.png',animations='disabled')
        if full:pg.set_viewport_size(dict(width=w,height=h))
    home();bounds()
    ov=pg.locator('.edov')
    assert ov.locator('.ov-report-actions button,.ov-report-actions a').all_text_contents()==['Export brief','Full report →']
    assert ov.locator('.ov-context-jump').text_content().strip()=='Visibility score ↓'
    assert ov.locator('.ov-trajectory-jump').text_content().strip()=='View trajectory ↓'
    assert ov.locator('.ov-summary>.kicker').text_content().strip()=='Standard-engine mention rate'
    assert ov.locator('.fusion-row .eng-name').all_text_contents()==['ChatGPT','Perplexity','Gemini','Google AIO / AI Mode','Bing AI Mode']
    assert ov.locator('.cover-kpis .ck-lbl').all_text_contents()==['Mentions','Fixes ready','Top rival']
    assert not pg.locator('#view .rv-fact').count() and 'Voice briefing' not in ov.inner_text()
    assert 'Unbound action must not become draft' not in ov.inner_text()
    assert ov.locator('.share-row.you').count()==0
    if w<=650:
        boxes=ov.locator('.cover-kpis>div').evaluate_all('els=>els.map(e=>e.getBoundingClientRect().top)')
        assert (max(boxes)-min(boxes)<2 if w>350 else abs(boxes[0]-boxes[1])<2 and boxes[2]>boxes[0]),(mode,w,boxes)
        if ov.locator('.ov-2col>section').count()>1:
            tops=ov.locator('.ov-2col>section').evaluate_all('els=>els.map(e=>e.getBoundingClientRect().top)')
            assert tops[1]>tops[0]+50,(mode,w,tops)
    assert ov.locator('.fusion-plot').count()==1,(mode,ov.locator('[data-ov-timeline]').inner_text())
    if mode=='new2':assert not ov.locator('[data-headline-segment]').count()
    if mode=='break':assert ov.locator('[data-breakpoint]').count()>=1
    paths=ov.locator('#ovActionQueue [data-open-draft]').all()
    expect=0 if mode=='unknown' else min(len(drafts),3)
    assert len(paths)==expect,(mode,len(paths),ov.inner_text())
    if mode=='locked':assert ov.locator('#ovFixesVal').inner_text()=='3 open' and 'Page checkup' not in ov.inner_text() and all(x.inner_text()=='Preview fix' for x in paths)
    elif mode=='unknown':assert ov.locator('#ovFixesVal').inner_text()=='1 open' and 'Page checkup' not in ov.inner_text()
    elif not drafts:assert ov.locator('#ovActionQueue button').inner_text()=='Page checkup →'
    cards=ov.locator('.worth-card');kinds=cards.evaluate_all('cs=>cs.map(c=>c.dataset.worth)')
    if mode in ('normal','thin','zero','new2','break','none','locked','unknown'):
        assert not ov.locator('[data-ov-worth]').count(),(mode,kinds)
    if mode=='b':
        assert kinds==['engine'] and cards.first.inner_text().startswith("Gemini returned no answers")
    if mode=='a':
        assert kinds==['question']*3,(mode,kinds,ov.inner_text())
        assert QS[3] in cards.first.inner_text() and QS[4] in cards.nth(1).inner_text()
    if mode=='mixed':
        assert kinds==['engine','question','question'],(mode,kinds,ov.inner_text())
        assert QS[3] in cards.nth(1).inner_text() and QS[4] in cards.nth(2).inner_text()
        assert ov.locator('.worth-more').inner_text()=='+2 more questions'
    # Exact slot placement: chart, movers, notes, share, actions.
    if cards.count():
        assert ov.locator('[data-ov-worth]').evaluate('(e)=>e.nextElementSibling.hasAttribute("data-ov-share")&&e.previousElementSibling.hasAttribute("data-ov-movers")')
    shot('overview',True)
    # Every displayed actual draft is individually clicked and exact body verified.
    if mode in ('normal','mixed','thin','new2','break'):
        for i in range(expect):
            if i:home()
            btn=pg.locator('#ovActionQueue [data-open-draft]').nth(i)
            assert btn.get_attribute('data-open-draft')==drafts[i]['draft_id']
            assert btn.inner_text()==['Review source →','Review fact fix →','Open fix →'][i]
            btn.click();pg.wait_for_selector('#desk #draftArea')
            assert pg.locator('#draftArea').input_value()==drafts[i]['content'],(mode,w,i)
            bounds();shot('draft'+str(i+1))
    if mode in ('b','mixed'):
        home();pg.get_by_role('button',name='See what returned').click();pg.wait_for_selector('.aa-focus')
        from datetime import datetime
        stamp=datetime.fromisoformat(latest['run']['started_at'].replace('Z','+00:00')).strftime('%b %-d')
        assert stamp.casefold() in pg.locator('#view-questions .kicker').first.inner_text().casefold(),pg.locator('#view-questions .kicker').first.inner_text()
        expected=f"{latest['run']['progress']['succeeded']:,} of {latest['run']['progress']['total']:,} answers returned."
        assert expected in pg.locator('#view-questions .rv-fact').inner_text()
        assert seen.count('/snapshots/history/'+latest['run']['run_id'])>=1
        shot('engine-detail')
    if mode in ('a','mixed'):
        home()
        question_cards=pg.locator('.worth-card[data-worth=question]')
        for idx in range(question_cards.count()):
            if idx:home()
            c=pg.locator('.worth-card[data-worth=question]').nth(idx)
            expected=c.locator('p').inner_text().split('"')[1]
            c.get_by_role('button',name='View answers').click()
            pg.wait_for_selector('#aaQuestionTitle')
            assert pg.locator('#aaQuestionTitle').inner_text()==expected,(mode,w,expected,pg.locator('#aaQuestionTitle').inner_text())
            bounds();shot('question-detail'+str(idx+1))
    if mode=='zero':
        pg.locator('#ovActionQueue button').click();pg.wait_for_selector('#view-inbox')
        assert 'No drafts to review.' in pg.locator('#view').inner_text(); shot('fallback')
    assert not writes and not errors,(mode,w,writes,errors)
    pg.close();print('PASS',mode,w,flush=True)
if __name__=='__main__':
    states=sys.argv[1:] or ['normal','thin','zero','new2','break','a','b','mixed','none','locked','unknown']
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ['CHROMIUM'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        for mode in states:
            for w,h in [(1280,850),(390,844),(360,800),(320,740)]: verify(b,w,h,mode)
        b.close()
