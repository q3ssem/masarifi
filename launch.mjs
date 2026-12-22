if("serviceWorker" in navigator&&isSecureContext)navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(()=>{});
location.replace("./app/index.html");
