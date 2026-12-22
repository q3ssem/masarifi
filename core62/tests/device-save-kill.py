import shutil,subprocess,sys,time
from playwright.sync_api import sync_playwright

def wf(pg,js,timeout=20000):
    for _ in range(timeout//50):
        if pg.evaluate(js): return
        pg.wait_for_timeout(50)
    raise Exception('timeout '+js)
N=int(sys.argv[1]);P='/tmp/masarifi-kill-profile';shutil.rmtree(P,ignore_errors=True);U='http://127.0.0.1:8804/app/index.html'
lost=0;t=time.time()
for i in range(N+1):
    with sync_playwright() as p:
        c=p.chromium.launch_persistent_context(P,viewport={'width':390,'height':844},timezone_id='Asia/Riyadh');pg=c.pages[0];pg.goto(U);pg.wait_for_selector('html[data-ready=true]')
        n=pg.evaluate("Number(document.querySelector('#saveState').textContent.match(/· (\\S+)/)[1].replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)))")
        if n!=i: lost+=1;print('step',i,'has',n)
        if i==N: print('final',pg.inner_text('.hero-total'));c.close();break
        pg.evaluate("()=>{document.querySelector('#quickExpense').click();const a=document.querySelector('#amt');a.value='1.25';document.querySelector('#submitOperation').click()}")
        wf(pg,"document.querySelector('#entryNotice').textContent.includes('انحفظ على')",timeout=5000)
        subprocess.run(['pkill','-9','-f',P])
        try:c.close()
        except Exception:pass
print('kills',N,'lost',lost,round(time.time()-t),'s')
