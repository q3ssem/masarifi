const status=document.getElementById("offlineStatus");
// A new release is taken as soon as it is stored. If nothing was touched yet the page reloads by itself; otherwise the user chooses when.
let touched=false;for(const type of ["pointerdown","keydown","input"])addEventListener(type,()=>{touched=true;},{once:true,capture:true});
function offer(){if(document.getElementById("updateReady"))return;const box=document.createElement("div"),text=document.createElement("span"),go=document.createElement("button");box.id="updateReady";box.setAttribute("role","status");text.textContent="وصل تحديث للتطبيق";go.type="button";go.textContent="حدّث الآن";go.addEventListener("click",()=>location.reload());box.append(text,go);document.body.append(box);}
if("serviceWorker" in navigator&&window.isSecureContext){
 const sw=navigator.serviceWorker,ready=()=>{status.textContent="التطبيق جاهز للعمل بدون إنترنت.";};let had=!!sw.controller;
 sw.addEventListener("controllerchange",()=>{ready();if(!had){had=true;return;}if(!touched&&performance.now()<15000)location.reload();else offer();});
 sw.register("./offline-worker.mjs",{scope:"./",updateViaCache:"none"}).then(async reg=>{if(!sw.controller)status.textContent="جارٍ تجهيز العمل بدون إنترنت.";document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")reg.update().catch(()=>{});});await sw.ready;ready();}).catch(()=>{status.textContent="تعذر تجهيز العمل بدون إنترنت.";});
}else status.textContent="العمل بدون إنترنت يحتاج اتصال HTTPS.";
