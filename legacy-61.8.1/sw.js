// The 61.x app is retired. Remove only this scope's worker; stored financial data is never touched.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.registration.unregister()));
