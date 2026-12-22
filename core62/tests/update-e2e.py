# A phone that already holds an older release gets the new one. Usage: update-e2e.py OLD_DIR NEW_DIR NEXT_DIR (built packages)
from playwright.sync_api import sync_playwright
import functools,http.server,sys,threading
cur=[sys.argv[1]];R=[]
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,p):self.directory=cur[0];return super().translate_path(p)
    def send_head(self):
        del self.headers['If-Modified-Since']  # file times say nothing about release order
        return super().send_head()
    def log_message(self,*a):pass
S=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=S.serve_forever,daemon=True).start();U='http://127.0.0.1:%d/app/index.html'%S.server_port
def ck(n,ok,x=''):R.append(bool(ok));print('OK ' if ok else 'BAD',n,'' if ok else x)
ready='html[data-ready=true]';foot=lambda pg:pg.text_content('footer')
def wait(pg,f,n=100):
    for _ in range(n):
        try:
            if f():return True
        except Exception:pass
        pg.wait_for_timeout(100)
    return False
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':844});pg=c.new_page();pg.on('dialog',lambda d:d.accept());pg.goto(U);pg.wait_for_selector(ready);old=foot(pg)
    wait(pg,lambda:pg.evaluate('!!navigator.serviceWorker.controller'));pg.evaluate("()=>{document.querySelector('#quickExpense').click();document.querySelector('#amt').value='12.34';document.querySelector('#submitOperation').click()}");pg.wait_for_timeout(800)
    cur[0]=sys.argv[2];pg.reload();pg.wait_for_selector(ready);pg.wait_for_timeout(2500);pg.reload();pg.wait_for_selector(ready);new=foot(pg);ck('older release replaced on the second opening',new!=old,(old,new));ck('expense survived','12.34' in pg.inner_text('#view'))
    # From here on the app updates itself.
    cur[0]=sys.argv[3];pg.reload();ck('untouched page moves to the next release by itself',wait(pg,lambda:'NEXT' in foot(pg)),foot(pg));ck('expense still there',wait(pg,lambda:'12.34' in pg.inner_text('#view')))
    pg.wait_for_selector(ready);pg.click('#quickExpense');pg.fill('#amt','9');cur[0]=sys.argv[2];pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())");ck('in the middle of an entry it only offers',wait(pg,lambda:pg.locator('#updateReady').count()==1) and pg.input_value('#amt')=='9')
    pg.click('#closeEditor');pg.click('#updateReady button');ck('button applies it',wait(pg,lambda:foot(pg)==new));b.close()
print(sum(R),'/',len(R));sys.exit(0 if all(R) else 1)
