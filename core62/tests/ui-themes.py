# The interface on a phone: every theme, every mode, every section, every operation. Synthetic data only.
from playwright.sync_api import sync_playwright
import sys
U=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8804/app/index.html';OUT=sys.argv[2] if len(sys.argv)>2 else None
SRC=U.replace('/app/index.html','/src/');R=[]
def ck(n,ok,x=''):R.append(bool(ok));print('OK ' if ok else 'BAD',n,'' if ok else x)
SEED="""async src=>{const {createJournalSession}=await import(src+'journal.mjs'),{openDeviceVault}=await import(src+'device-vault.mjs');const s=createJournalSession(),r=(t,f)=>{const x=s.apply(t,f);if(x.status!=='APPLIED_SHADOW')throw Error(JSON.stringify([t,f,x]))};
r('domain',{type:'account',id:'bank',name:'الراجحي',openingMinor:180000,openingDate:'2026-11-01',accountType:'bank'});let i=0;const rec=(d,a,c,n,o={})=>r('domain',{type:'record',id:'m'+(++i),direction:'out',amountMinor:a*100,date:d,category:c,note:n,accountId:'bank',...o});
rec('2026-11-27',800,null,'',{direction:'in',metadata:{incomeSource:'extra'}});rec('2026-12-01',8000,null,'',{direction:'in',metadata:{incomeSource:'salary'}});
for(const [d,a,c,n] of [['2026-12-03',240,'groceries','بنده'],['2026-12-05',120,'transport',''],['2026-12-08',310,'shopping','نون'],['2026-12-11',85,'food','البيك'],['2026-12-14',62,'coffee',''],['2026-12-17',180,'groceries','الدانوب'],['2026-12-19',95,'transport','بنزين'],['2026-12-21',54,'food','غداء'],['2026-12-21',18,'coffee',''],['2026-12-22',36,'food','فطور']])rec(d,a,c,n);
r('rule',{id:'rent',kind:'fixed',direction:'out',amountMinor:250000,start:'2026-12-01',day:1,everyMonths:1,count:null,end:null,name:'إيجار',category:'bills'});r('pay-occurrence',{scheduleId:'rent',due:'2026-12-01',id:'p1',amountMinor:250000,date:'2026-12-02',accountId:'bank',note:'إيجار'});
r('rule',{id:'car',kind:'installment',direction:'out',amountMinor:120000,start:'2026-12-01',day:25,everyMonths:1,count:24,end:null,name:'قسط السيارة'});r('rule',{id:'net',kind:'subscription',direction:'out',amountMinor:25000,start:'2026-12-01',day:20,everyMonths:1,count:null,end:null,name:'الإنترنت'});r('rule',{id:'jm',kind:'association',direction:'out',amountMinor:50000,start:'2026-12-01',day:28,everyMonths:1,count:10,end:null,name:'جمعية العائلة'});
r('domain',{type:'obligation',id:'d1',family:'debt',direction:'out',amountMinor:300000,due:'2027-02-01',name:'خالد'});r('domain',{type:'settle',id:'s1',obligationId:'d1',amountMinor:100000,date:'2026-12-10',accountId:'bank',note:'خالد'});
r('financial-preferences',{payday:27,savingsTargetBps:1000});r('budget-default',{category:null,limitMinor:600000});r('budget-default',{category:'food',limitMinor:60000});r('goal',{id:'g1',name:'سفرة',targetMinor:500000,due:'2027-06-01'});
const v=await openDeviceVault(indexedDB,crypto);const g=await v.generation();await v.save(g,JSON.stringify(s.exportJournal()));v.close()}"""
# Contrast is measured on painted pixels: text is made transparent, the page is photographed, and each text colour is compared with the real pixels behind it.
TEXT="""()=>{const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),rgb=c=>{cv.clearRect(0,0,1,1);cv.fillStyle=c;cv.fillRect(0,0,1,1);return [...cv.getImageData(0,0,1,1).data]};const root=document.querySelector('dialog[open]')??document.body,out=[];const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode()){const t=w.currentNode;if(!t.data.trim())continue;const e=t.parentElement,cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.fontSize==='0px'||e.closest('option,script,style,button:disabled'))continue;const r=document.createRange();r.selectNodeContents(t);for(const b of r.getClientRects()){if(b.width<3||b.height<3||b.top<0||b.bottom>innerHeight||b.left<0||b.right>innerWidth)continue;if([[.5,.5],[.03,.05],[.97,.95]].some(([x,y])=>{const top=document.elementFromPoint(b.left+b.width*x,b.top+b.height*y);return !top||!(e.contains(top)||top.contains(e)&&!e.closest('details:not([open])'))}))continue;out.push([t.data.trim().slice(0,24),rgb(cs.color),parseFloat(cs.fontSize),parseInt(cs.fontWeight),b.left,b.top,b.width,b.height])}}return out}"""
def lum(c):
    f=lambda v:(v/255)/12.92 if v/255<=.03928 else ((v/255+.055)/1.055)**2.4
    return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])
def contrast(pg):
    import io
    from PIL import Image
    items=pg.evaluate(TEXT);pg.evaluate("()=>{const s=new CSSStyleSheet();s.replaceSync('*{-webkit-text-fill-color:transparent!important;caret-color:transparent!important;animation:none!important;transition:none!important}');document.adoptedStyleSheets=[s]}")
    im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');pg.evaluate("document.adoptedStyleSheets=[]");k=im.width/pg.evaluate('innerWidth');bad=[]
    for text,col,size,weight,l,t,w,h in items:
        need=3 if size>=24 or (size>=18.66 and weight>=700) else 4.5;fg=lum(col);worst=99
        for fx in (.03,.25,.5,.75,.97):
            for fy in (.2,.5,.8):
                b=lum(im.getpixel((min(im.width-1,int((l+w*fx)*k)),min(im.height-1,int((t+h*fy)*k)))));worst=min(worst,(max(fg,b)+.05)/(min(fg,b)+.05))
        if worst<need:bad.append((text,round(worst,2)))
    return len(items),bad
READY='html[data-ready=true]'
def open_page(b,w=390,h=844):
    c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,timezone_id='Asia/Riyadh',locale='ar-SA',has_touch=True);pg=c.new_page();E=[];pg.on('pageerror',lambda e:E.append(str(e)));pg.on('console',lambda m:E.append(m.text) if m.type=='error' else None)
    pg.clock.install(time='2026-12-22T12:00:00+03:00');pg.goto(U);pg.wait_for_selector(READY);pg.evaluate(SEED,SRC);pg.reload();pg.wait_for_selector(READY);pg.wait_for_timeout(300);return pg,E
def go(pg,s):
    pg.evaluate("()=>document.querySelector('dialog[open]')?.close()")
    if s=='search':pg.click('#openSearch')
    elif pg.locator('#nav [data-section=%s]'%s).count():pg.click('#nav [data-section=%s]'%s)
    else:pg.click('#openSettings');pg.click({'reports':'#openReports','wealth':'#openWealth','data':'#openData'}[s])
    pg.wait_for_timeout(250)
SECTIONS=['overview','cash','schedule','plan','reports','wealth','data','search']
with sync_playwright() as p:
    b=p.chromium.launch();pg,E=open_page(b)
    ck('spend per day','تقدر تصرف اليوم' in pg.inner_text('.hero'),pg.inner_text('.hero'))
    ck('late due comes first',pg.locator('.row[data-late]').first.inner_text().startswith('الإنترنت'))
    pg.click('#openSettings');pg.click('#settingsAppearance');themes=pg.evaluate("[...document.querySelectorAll('.theme-card')].map(e=>e.dataset.theme??e.dataset.preview??e.querySelector('[data-preview]').dataset.preview)");ck('six themes offered',themes==['glass','sunset','clean','sand','palm','ink'],themes)
    n=0;bad=[]
    for i,t in enumerate(themes):
        for m in ('light','dark'):
            pg.evaluate("()=>document.querySelector('dialog[open]')?.close()");pg.click('#openSettings');pg.click('#settingsAppearance');pg.locator('.theme-card').nth(i).click();pg.click('#modeChoices button:nth-child(%d)'%(2 if m=='light' else 3))
            if pg.evaluate("[document.documentElement.dataset.theme,document.documentElement.dataset.mode]")!=[t,m]:bad.append((t,m,'not applied'))
            pg.wait_for_timeout(250);k,x=contrast(pg);n+=k;bad+=[(t,m,'themes',*y) for y in x]
            for s in SECTIONS:
                go(pg,s);H=pg.evaluate('document.documentElement.scrollHeight');y=0
                if OUT and s=='overview':pg.screenshot(path=f'{OUT}/t_{t}_{m}.png')
                while True:
                    pg.evaluate('y=>scrollTo(0,y)',y);pg.wait_for_timeout(60);k,x=contrast(pg);n+=k;bad+=[(t,m,s,*z) for z in x];y+=640
                    if y>=H-200:break
                pg.evaluate('scrollTo(0,0)')
            pg.click('#quickExpense');pg.wait_for_timeout(300);k,x=contrast(pg);n+=k;bad+=[(t,m,'entry',*z) for z in x]
    ck('contrast on painted pixels, %d texts'%n,not bad,(len(bad),sorted(set((a,c,d,e,f) for a,c,d,e,f in bad if True),key=lambda z:z[4])[:40]))
    pg.reload();pg.wait_for_selector(READY);ck('theme kept after reload',pg.evaluate("[document.documentElement.dataset.theme,document.documentElement.dataset.mode]")==['ink','dark'])
    # Three steps: +, amount, category, save
    pg.click('#quickExpense');ck('amount is focused',pg.evaluate("document.activeElement.id")=='amt');pg.fill('#amt','25');pg.click('#categoryChoices [data-choice=coffee]');pg.click('#submitOperation');pg.wait_for_timeout(500);ck('saved and shown','25' in pg.locator('#view .day').first.inner_text(),pg.locator('#view .day').first.inner_text())
    pg.click('#quickExpense');pg.click('#directionChoices [data-choice=in]');pg.fill('#amt','100');pg.click('#submitOperation');pg.wait_for_timeout(500);ck('income from the same sheet','100' in pg.locator('#view .row-value.income').first.inner_text())
    go(pg,'cash');pg.locator('[data-edit-movement]').first.click();pg.wait_for_timeout(300);ck('tap opens the edit',pg.input_value('#amt') in ('100','100.00','25','25.00'),pg.input_value('#amt'));pg.click('#closeEditor')
    go(pg,'schedule');pg.locator('.row[data-late]').click();pg.wait_for_timeout(300);ck('tap opens the payment',pg.is_visible('#entryDialog'));pg.click('#submitOperation');pg.wait_for_timeout(600);ck('paid due leaves the late list',pg.locator('.row[data-late]').count()==0,pg.text_content('#message'))
    pg.click('#mask');pg.wait_for_timeout(200);ck('amounts hidden',not any(ch.isdigit() for ch in pg.inner_text('.hero-total')),pg.inner_text('.hero-total'));pg.click('#mask')
    # Search answers while typing, by the visible category name too
    go(pg,'search');pg.fill('#searchQuery','قهوة');pg.wait_for_timeout(500);v=pg.locator('#searchResults .row').count();ck('search by category name',v==3,(v,pg.inner_text('#searchResults')));ck('typing keeps focus',pg.evaluate('document.activeElement.id')=='searchQuery')
    pg.fill('#searchQuery','٢٥');pg.wait_for_timeout(500);ck('search by amount',pg.locator('#searchResults .row').count()>0);pg.fill('#searchQuery','');pg.click('#searchWhen [data-choice=today]');pg.wait_for_timeout(300);ck('today only',pg.locator('#searchResults .day').count()==1);pg.click('#searchWhen [data-choice=custom]');ck('dates open',pg.is_visible('#searchFrom'));pg.click('#searchWhen [data-choice=all]')
    pg.click('#searchStatusChoices [data-choice=planned]');pg.wait_for_timeout(300);t=pg.inner_text('#searchResults');ck('no ids shown',not __import__('re').search(r'sch:|\bm\d',t),t);pg.click('#searchStatusChoices [data-choice=all]')
    go(pg,'data');ck('restore hidden until a file is checked',not pg.is_visible('#applyImport'))
    # Every operation opens
    E0=len(E);dead=[];opened=0
    for s in SECTIONS:
        go(pg,s)
        if not pg.is_visible('#openOperations'):continue
        pg.click('#openOperations');pg.wait_for_timeout(120);c=pg.locator('dialog[open] .operation-tile').count()
        for i in range(c):
            if not pg.locator('dialog[open] .operation-tile').count():pg.click('#openOperations');pg.wait_for_timeout(60)
            tile=pg.locator('dialog[open] .operation-tile').nth(i);name=tile.inner_text();tile.click();opened+=1;pg.wait_for_timeout(60)
            if not pg.is_visible('#submitOperation') or len(E)>E0:dead.append((s,name,E[E0:]));E0=len(E)
            if pg.evaluate("document.documentElement.scrollWidth>innerWidth||[...document.querySelectorAll('dialog[open]')].some(d=>d.scrollWidth>d.clientWidth)"):dead.append((s,name,'overflow'))
            pg.evaluate("()=>document.querySelector('dialog[open]')?.close()")
    ck('every operation opens (%d)'%opened,not dead,dead[:6]);ck('no page errors',not E,E[:4]);pg.context.close()
    for w in (320,390,768):
        pg,E=open_page(b,w);wide=[];small=[]
        for s in SECTIONS:
            go(pg,s)
            if pg.evaluate('document.documentElement.scrollWidth>innerWidth'):wide.append(s)
            small+=pg.evaluate("[...document.querySelectorAll('button,select,summary')].filter(e=>e.offsetParent&&(e.offsetHeight<36||e.offsetWidth<30)).map(e=>e.id||e.textContent)")
        pg.click('#quickExpense');pg.wait_for_timeout(200)
        if pg.evaluate("(d=>d.scrollWidth>d.clientWidth)(document.querySelector('#entryDialog'))"):wide.append('entry')
        ck('fits %d px'%w,not wide and not E,(wide,E));ck('touch targets at %d'%w,not small,small[:5]);pg.context.close()
    b.close()
print(sum(R),'/',len(R));sys.exit(0 if all(R) else 1)
