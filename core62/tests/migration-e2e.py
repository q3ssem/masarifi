# Old device data -> questions -> comparison -> approval -> reload, on a phone-sized page. Synthetic data only.
from playwright.sync_api import sync_playwright
import json,sys
U=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8804/app/index.html';SHOT=sys.argv[2] if len(sys.argv)>2 else None
R=[]
def ck(n,ok,x=''):R.append(bool(ok));print('OK ' if ok else 'BAD',n,'' if ok else x)
old=dict(expenses=[dict(id='e_%03d'%i,amount=45.5,cat='food',note='',date='2026-12-%02d'%(1+i),ts=1790000000000+i,cur='',orig=0,tag='',bnpl='',mood='',w='') for i in range(10)],incomes=[dict(id='n_001',amount=8000,src='salary',note='',date='2026-10-25',ts=5)],insts=[],goals=[],
 debts=[dict(id='d_1',who='خالد',dir='owe',amount=1000,due='',plan='due',monthly=0,note='',pays=[dict(a=300,d='2026-11-01',ts=0)],ts=9)],
 fixeds=[dict(id='f_rent',name='إيجار',amount=3000,cat='bills',start='2026-09',end='',trackFrom='2026-09',paidMonths=[],paidOn=[dict(m='2026-12',d='2026-12-02',ts=0)])],budget=5000,cats=None,cbud={},rates={'USD':3.75},prefs={'payday':27,'sg':0,'ri':[dict(id='r_1',name='راتب',src='salary',amount=8000,day=27,start='2026-10',stop='')],'ut':[{'k':'el','m':'2026-11','a':210}]})
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,timezone_id='Asia/Riyadh');pg=c.new_page();E=[];pg.on('pageerror',lambda e:E.append(str(e)))
    pg.clock.install(time='2026-12-22T12:00:00+03:00')
    pg.goto(U);pg.wait_for_selector('html[data-ready=true]');raw=json.dumps(old);pg.evaluate("v=>localStorage.setItem('masarifi.v2',v)",raw);pg.reload();pg.wait_for_selector('html[data-ready=true]')
    pg.click('#saveAlertOpen');pg.click('#startMigration');ck('asks instead of refusing',pg.locator('.migration-question').count()==5,pg.inner_text('#migration'))
    ck('no approval before answers',pg.locator('#approveMigration').count()==0)
    if SHOT:pg.locator('#migration').screenshot(path=SHOT+'1.png')
    pg.click('#allPaid');pg.locator('[data-question="debt:d_1"] input').fill('2027-01-15');pg.locator('[data-question="income:r_1"] select').select_option('yes');pg.wait_for_selector('#approveMigration')
    t=pg.inner_text('#migration');ck('comparison shown','ديون عليك' in t and '700' in t,t);ck('left-behind items listed','قراءات الكهرباء' in t and 'أسعار العملات' in t)
    ck('fits the phone',pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    if SHOT:pg.locator('#migration').screenshot(path=SHOT+'2.png')
    ck('nothing written yet',' ٠ ' in ' '+pg.text_content('#saveState').split('·')[1] ,pg.text_content('#saveState'))
    pg.click('#approveMigration');pg.wait_for_timeout(1200);ck('saved message','انحفظت على الجهاز' in pg.text_content('#dataStatus'),pg.text_content('#dataStatus'))
    pg.reload();pg.wait_for_selector('html[data-ready=true]');h=pg.inner_text('#view');ck('December total after reload','3,455' in h,h[:200]);ck('old data untouched',pg.evaluate("localStorage.getItem('masarifi.v2')")==raw);ck('no nagging alert',not pg.is_visible('#saveAlert'))
    # The saved file goes through the same review
    pg.evaluate("document.querySelector('#nav [data-section=reports],[data-section=reports]')?.click()");open('/tmp/old-masarifi.json','w').write(json.dumps({'app':'masarifi','version':2,**old}))
    pg.set_input_files('#importFile','/tmp/old-masarifi.json');pg.evaluate("document.querySelector('#inspectImport').click()");pg.wait_for_timeout(600);ck('file opens the same review',pg.locator('.migration-question').count()==5)
    pg.evaluate("document.querySelector('#cancelMigration').click()");ck('cancel leaves data',pg.locator('.migration-question').count()==0)
    ck('no page errors',E==[],E);b.close()
print(sum(R),'/',len(R));sys.exit(0 if all(R) else 1)
