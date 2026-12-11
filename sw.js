/* Balance offline shell. Never cache API calls, release probes or user records. */
const CACHE='balance-shell-v0.13.30';
const FILES=['./','./index.html','./assets/v0.13.30/entry.js','./assets/v0.13.30/view.mjs','./assets/v0.13.30/design.css','./assets/v0.13.30/styles.css','./assets/v0.13.30/visual-system.css','./assets/v0.13.30/audio.js','./assets/v0.13.30/release.js','./assets/v0.13.30/state.js','./assets/v0.13.30/sync.js','./assets/v0.13.30/app.js','./assets/v0.13.30/startup.js','./icon.svg','./branding/balance-emblem-v03-transparent.svg','./favicon-32.png','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./manifest.webmanifest','./assets/v0.13.30/owner-host.js','./assets/v0.13.30/owner/index.html','./assets/v0.13.30/owner/checkins.js','./assets/v0.13.30/owner/checkins.css','./assets/v0.13.30/privacy/owner-vault-crypto.js','./assets/v0.13.30/privacy/owner-vault-client.js','./assets/v0.13.30/privacy/private-record-envelope.js','./assets/v0.13.30/personal/report-layout.js','./assets/v0.13.30/personal/report-png.js','./assets/v0.13.30/personal/report-pdf.js'];
const allowed=new Set(FILES.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('balance-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  const shellURL=url.origin+url.pathname;
  if(!allowed.has(shellURL))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    // Versioned assets are immutable; a cached shell must use its matching scripts.
    if(url.pathname.includes('/assets/v')){const stored=await cache.match(shellURL);if(stored)return stored;}
    try {
      const response=await fetch(request,{cache:'no-store'});
      if(response.ok){await cache.put(shellURL,response.clone());return response}
      return await cache.match(shellURL)||response;
    } catch(error) {
      const stored=await cache.match(shellURL);
      if(stored)return stored;
      if(request.mode==='navigate')return await cache.match(new URL('./index.html',self.registration.scope).href)||Response.error();
      return Response.error();
    }
  })());
});
