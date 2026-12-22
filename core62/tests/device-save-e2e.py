from playwright.sync_api import sync_playwright
import json

def wf(pg,js,timeout=20000):
    for _ in range(timeout//50):
        if pg.evaluate(js): return
        pg.wait_for_timeout(50)
    raise Exception('timeout '+js)
U='http://127.0.0.1:8804/app/index.html';R=[]
def ck(n,ok,x=''):R.append(ok);print('OK ' if ok else 'BAD',n,x)
ready="html[data-ready=true]"
def add(pg,a,note=''):
    pg.evaluate("([a,n])=>{document.querySelector('#quickExpense').click();document.querySelector('#amt').value=a;document.querySelector('#note').value=n;document.querySelector('#submitOperation').click()}",[a,note]);pg.wait_for_timeout(500)
def total(pg):return pg.inner_text('#view .neo-summary-item[data-kind=expense] .amount-digits')
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':844},timezone_id='Asia/Riyadh',accept_downloads=True);pg=c.new_page();E=[];dl=[]
    pg.on('pageerror',lambda e:E.append(str(e)));pg.on('dialog',lambda d:(dl.append(d.type),d.accept()))
    pg.goto(U);pg.wait_for_selector(ready);add(pg,'45.50','سر-اختبار');ck('notice',pg.text_content('#entryNotice')=='انحفظ على جهازك ✓',pg.text_content('#entryNotice'))
    pg.reload();pg.wait_for_selector(ready);ck('survives reload without password',total(pg)=='45.50',total(pg));ck('no unsaved warning',dl==[],dl)
    raw=pg.evaluate("""async()=>{const d=await new Promise(r=>{const q=indexedDB.open('masarifi62-device-v1');q.onsuccess=()=>r(q.result)});const g=k=>new Promise(r=>{const q=d.transaction('vault').objectStore('vault').get(k);q.onsuccess=()=>r(q.result)});const h=await g('head'),k=await g('key');return {t:new TextDecoder().decode(h.box.data).includes('سر-اختبار'),ex:k.extractable}}""");ck('stored encrypted, key not extractable',raw=={'t':False,'ex':False},raw)
    pg.evaluate("document.querySelector('#nav [data-section=cash]').click()");add(pg,'10');pg.evaluate("document.querySelector('#nav [data-section=cash]').click()");txt=pg.inner_text('#view');ck('category name instead of record id','record_' not in txt and 'مطاعم وأكل' in txt)
    # two tabs
    q=c.new_page();q.goto(U);q.wait_for_selector(ready);ck('second tab sees data',total(q)=='55.50');add(q,'4.50')
    pg.bring_to_front();add(pg,'1');al=pg.inner_text('#saveAlert') if pg.is_visible('#saveAlert') else '';ck('stale tab blocked with alert','مكان ثاني' in al,al[:60]);q.reload();q.wait_for_selector(ready);ck('newer data not overwritten',total(q)=='60',total(q));q.close();pg.reload();pg.wait_for_selector(ready);ck('after reopening',total(pg)=='60')
    # backup, import, undo
    pg.evaluate("document.querySelector('#vaultPassword').value='test-pass-12345'")
    with pg.expect_download(timeout=20000) as d:pg.evaluate("document.querySelector('#exportBackup').click()")
    f='/tmp/masarifi-test-backup.json';d.value.save_as(f);pg.wait_for_timeout(500);add(pg,'40');ck('added after backup',total(pg)=='100')
    pg.evaluate("document.querySelector('#nav [data-section=overview]').click()")
    pg.set_input_files('#importFile',f);pg.evaluate("document.querySelector('#vaultPassword').value='test-pass-12345';document.querySelector('#inspectImport').click()");wf(pg,"document.querySelector('#dataStatus').textContent.includes('راجع')",timeout=20000)
    pg.evaluate("document.querySelector('#applyImport').click()");pg.wait_for_timeout(1500);ck('restore',total(pg)=='60');pg.reload();pg.wait_for_selector(ready);ck('restore persisted',total(pg)=='60')
    pg.evaluate("document.querySelector('#undoReplace').click()");pg.wait_for_timeout(800);print(pg.text_content('#dataStatus'),pg.text_content('#saveState'),dl);ck('undo import',total(pg)=='100',total(pg));pg.reload();pg.wait_for_selector(ready);ck('undo persisted',total(pg)=='100')
    # write failure
    pg.evaluate("()=>{window.__t=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('x','QuotaExceededError')}}");add(pg,'5');ck('write failure is announced','صدّر نسخة' in pg.inner_text('#saveAlert') and 'ما انحفظ' in pg.text_content('#entryNotice'))
    pg.evaluate("()=>{IDBObjectStore.prototype.put=window.__t}");add(pg,'5');ck('recovers on next save',not pg.is_visible('#saveAlert'));pg.reload();pg.wait_for_selector(ready);ck('both kept',total(pg)=='110',total(pg))
    # damaged head -> previous
    pg.evaluate("""async()=>{const d=await new Promise(r=>{const q=indexedDB.open('masarifi62-device-v1');q.onsuccess=()=>r(q.result)});await new Promise(r=>{const t=d.transaction('vault','readwrite'),s=t.objectStore('vault'),q=s.get('head');q.onsuccess=()=>{const h=q.result;h.box.data=new ArrayBuffer(64);s.put(h,'head')};t.oncomplete=r});d.close()}""");pg.reload();pg.wait_for_selector(ready);ck('damaged save falls back to previous',total(pg)=='100' and pg.is_visible('#saveAlert'),total(pg))
    c.close()
    # old password vault: made by RC3.42
    c=b.new_context(viewport={'width':390,'height':844});pg=c.new_page();pg.on('dialog',lambda d:d.accept());pg.goto(U);pg.wait_for_selector(ready);add(pg,'77');pg.evaluate("document.querySelector('#vaultPassword').value='test-pass-12345';document.querySelector('#saveLocal').click()");wf(pg,"document.querySelector('#dataStatus').textContent.includes('تمت معاملة')",timeout=20000)
    pg.evaluate("()=>new Promise(r=>{const q=indexedDB.deleteDatabase('masarifi62-device-v1');q.onsuccess=r;q.onblocked=()=>0})");pg.reload();pg.wait_for_selector(ready);pg.wait_for_timeout(300);ck('old vault is announced','خزنة محفوظة' in pg.inner_text('#saveAlert'));pg.evaluate("document.querySelector('#vaultPassword').value='test-pass-12345';document.querySelector('#openLocal').click()");pg.wait_for_timeout(3000);pg.reload();pg.wait_for_selector(ready);ck('old vault now opens without password',total(pg)=='77',total(pg));c.close()
    # contrast of hero across themes
    c=b.new_context(viewport={'width':390,'height':844});pg=c.new_page();pg.goto(U);pg.wait_for_selector(ready);worst=pg.evaluate("""()=>{const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});const rgb=c=>{cv.clearRect(0,0,1,1);cv.fillStyle=c;cv.fillRect(0,0,1,1);return [...cv.getImageData(0,0,1,1).data].slice(0,3)};const L=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;const [r,g,b]=rgb(c);return .2126*f(r)+.7152*f(g)+.0722*f(b)};const out=[];const h=document.documentElement;for(const t of [...document.querySelector('#theme').options].map(o=>o.value))for(const m of ['light','dark']){h.dataset.theme=t;h.dataset.mode=m;const hero=document.querySelector('.identity-hero'),cs=getComputedStyle(hero).backgroundImage.match(/rgba?\\([^)]*\\)|hsl\\([^)]*\\)/g)||['white'];for(const e of hero.querySelectorAll('small,.amount-digits')){if(e.closest('.neo-summary-item'))continue;for(const c of cs){const a=L(getComputedStyle(e).color),b=L(c);out.push([(Math.max(a,b)+.05)/(Math.min(a,b)+.05),t,m])}}}out.sort((a,b)=>a[0]-b[0]);return [out.length,out[0]]}""");ck('hero contrast >=4.5 in 16 theme states',worst[1][0]>=4.5,worst)
    ck('no page errors',E==[],E[:3]);b.close();print(sum(R),'/',len(R))
