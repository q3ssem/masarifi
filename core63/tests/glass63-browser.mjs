import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdir,writeFile,mkdtemp,rm} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {resolve,join,extname} from "node:path";
import {chromium,webkit,devices} from "playwright";
const engine=process.env.BROWSER_ENGINE==="webkit"?"webkit":"chromium",out=resolve("dist/glass63-"+engine),root=await mkdtemp(join(tmpdir(),"glass63-")),dist=join(root,"package");
await mkdir(out,{recursive:true});let server,browser;const metrics=[],errors=[];
try{
 execFileSync(process.execPath,["core62/scripts/build-clean-release.mjs",dist],{stdio:"inherit"});
 const manifest=JSON.parse(await readFile(join(dist,"build-manifest.json"),"utf8"));
 const assets=new Map(await Promise.all(manifest.assets.map(async a=>["/"+a.path,await readFile(join(dist,a.path))])));
 assert.ok(assets.has("/app/glass63.css"));
 const mime={".html":"text/html;charset=utf-8",".mjs":"text/javascript;charset=utf-8",".css":"text/css;charset=utf-8",".ttf":"font/ttf",".png":"image/png",".webmanifest":"application/manifest+json"};
 server=createServer((req,res)=>{const body=assets.get(req.url);if(!body){res.writeHead(404);res.end();return;}res.writeHead(200,{"content-type":mime[extname(req.url)]||"text/plain"});res.end(body);});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));browser=await (engine==="webkit"?webkit:chromium).launch();
 const context=await browser.newContext({...devices["iPhone 13"],defaultBrowserType:undefined,reducedMotion:"reduce"}),page=await context.newPage();
 page.on("pageerror",e=>errors.push(String(e)));await page.goto("http://127.0.0.1:"+server.address().port+"/app/index.html");await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator("html").getAttribute("data-style"),"glass");assert.equal(await page.locator("html").getAttribute("data-theme"),"emerald63");
 const select=async(id,value)=>{if(await page.locator("#settingsPanel").isHidden())await page.locator("#openSettings").click();if(await page.locator("#settingsAppearancePage").isHidden()){if(await page.locator("#settingsBack").isVisible())await page.locator("#settingsBack").click();await page.locator("#settingsAppearance").click();}await page.locator("#"+id+"Choices [data-choice="+JSON.stringify(value)+"]").click();};
 const nav=async(id)=>{const primary=page.locator('#nav [data-section="'+id+'"]');if(await primary.count())await primary.click();else{await page.locator("#moreToggle").click();await page.locator('#moreNav [data-section="'+id+'"]').click();}};
 const chooseField=async(id,value)=>{const el=page.locator("#"+id);if(await el.evaluate(e=>e.tagName)==="SELECT"){if(await el.isVisible())await el.selectOption(value);else await page.locator("#"+id+"Choices [data-choice="+JSON.stringify(value)+"]").click();}else await el.fill(value);};
 const submit=async(action,fields)=>{await page.locator("#openOperations").click();await page.locator("#operationDialog [data-operation="+JSON.stringify(action)+"]").click();for(const [id,value] of Object.entries(fields))await chooseField(id,value);await page.locator("#submitOperation").click();await page.locator("#message").getByText(/تم التنفيذ/).waitFor();};
 await nav("cash");await submit("account",{name:"محفظة اختبار زجاجية",accountType:"bank",initial:"2500"});await submit("record",{direction:"in",amt:"6450.00",note:"راتب تجريبي للزجاج"});await submit("record",{direction:"out",amt:"123.45",category:"food",note:"مصروف تجريبي للزجاج"});
 await nav("schedule");await submit("obligation",{family:"installment",direction:"out",name:"قسط تجريبي",amt:"250"});
 await nav("plan");await submit("goal",{name:"هدف تجريبي",amt:"1000"});await submit("budget",{category:"food",amt:"500"});
 await nav("wealth");await submit("holding",{name:"صندوق تجريبي",category:"صندوق"});await submit("asset",{name:"أصل تجريبي",amt:"1200"});
 await nav("overview");const incomeGroup=page.locator("#view details.home-group").filter({has:page.locator("summary").filter({hasText:"تفاصيل الدخل"})});await incomeGroup.locator("summary").click();assert.equal(await incomeGroup.evaluate(e=>e.open),true);await incomeGroup.getByText("راتب تجريبي للزجاج",{exact:true}).waitFor();await page.locator("#view").getByText("مصروف تجريبي للزجاج",{exact:true}).waitFor();
 assert.equal(await page.locator("#nav button").count(),5);assert.equal(await page.locator(".life-tile").count(),6);assert.equal(await page.locator(".life-stat").count(),2);
 const group=page.locator('[data-life-group="daily"]');await group.click();assert.equal(await group.getAttribute("aria-expanded"),"true");await page.locator("#lifeGroupDetail").getByText(/123\.45/).first().waitFor();await group.click();assert.equal(await page.locator("#lifeGroupDetail").isHidden(),true);await nav("schedule");const today=await page.locator("#asOf").inputValue();await page.locator('.life-calendar-day[data-date="'+today+'"]').click();await page.locator("#lifeCalendarDetail").getByText("قسط تجريبي",{exact:true}).waitFor();assert.equal(await page.locator('.life-calendar-day[aria-pressed="true"]').count(),1);await nav("overview");
 const themes=["crystal63","aurora63","sunset63","royal63","emerald63","mono63","neon63","sandglass63"],sections=["overview","cash","schedule","plan","wealth","search","reports"];
 for(const theme of themes)for(const mode of ["light","dark"]){
  await page.setViewportSize({width:390,height:844});await select("theme",theme);await select("mode",mode);
  await page.locator("#settingsPanel").screenshot({path:join(out,theme+"-"+mode+"-settings.png"),animations:"disabled"});await page.locator("#closeSettings").click();
  for(const width of [320,430]){await page.setViewportSize({width,height:844});
   for(const section of sections){await nav(section);if(section==="overview"){const group=page.locator("#view details.home-group").filter({has:page.locator("summary").filter({hasText:"تفاصيل الدخل"})});if(!await group.evaluate(e=>e.open))await group.locator("summary").click();await group.getByText("راتب تجريبي للزجاج",{exact:true}).waitFor();}await page.evaluate(()=>{window.scrollTo(0,0);return document.fonts.ready;});
    const result=await page.evaluate(()=>{const h=document.documentElement,body=getComputedStyle(document.body),nav=document.querySelector("#nav"),s=getComputedStyle(nav),visible=e=>e.getClientRects().length>0;
     return {theme:h.dataset.theme,mode:h.dataset.mode,style:h.dataset.style,section:h.dataset.section,background:body.backgroundImage,navBackground:s.backgroundImage,overflow:h.scrollWidth>innerWidth+1,hiddenVisible:[...document.querySelectorAll("[hidden]")].filter(visible).length,short:[...document.querySelectorAll("button,input,select")].filter(e=>visible(e)&&e.getBoundingClientRect().height<43.5).map(e=>e.id||e.className)};});
    assert.equal(result.theme,theme);assert.equal(result.mode,mode);assert.equal(result.style,"glass");assert.equal(result.section,section);assert.ok(result.background.includes("radial-gradient"));assert.ok(!result.overflow&&!result.hiddenVisible&&!result.short.length,JSON.stringify(result));
    const file=theme+"-"+mode+"-"+width+"-"+section+".png";await page.screenshot({path:join(out,file),fullPage:true,animations:"disabled"});metrics.push({file,width,...result});
   }
   await nav("overview");for(const direction of ["Income","Expense"]){await page.locator("#quick"+direction).click();const d=page.locator("#entryDialog");const geometry=await d.evaluate(root=>{const a=root.querySelector("#date").getBoundingClientRect(),b=root.querySelector("#accountId").getBoundingClientRect(),input=getComputedStyle(root.querySelector("#date")),save=getComputedStyle(root.querySelector("#submitOperation"));return {gap:b.top-a.bottom,widthDiff:Math.abs(a.width-b.width),overflow:root.scrollWidth>root.clientWidth+1,inputSize:parseFloat(input.fontSize),saveGradient:save.backgroundImage.includes("gradient")};});assert.ok(geometry.gap>=8&&geometry.widthDiff<=1&&!geometry.overflow&&geometry.inputSize>=16&&geometry.saveGradient,JSON.stringify(geometry));await d.locator("#submitOperation").click({trial:true});await page.screenshot({path:join(out,theme+"-"+mode+"-"+width+"-"+direction+".png"),animations:"disabled"});await d.locator("#closeEditor").click();assert.equal(await d.evaluate(e=>e.open),false);}
  }
 }
 assert.equal(metrics.length,224);await page.reload();assert.equal(await page.locator("html").getAttribute("data-theme"),themes.at(-1));assert.equal(await page.locator("html").getAttribute("data-mode"),"dark");assert.deepEqual(errors,[]);await context.close();
}finally{await writeFile(join(out,"metrics.json"),JSON.stringify({engine,scope:"mobile browser emulation, not physical iPhone",screens:metrics.length,errors,metrics},null,2));if(browser)await browser.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(root,{recursive:true,force:true});}
