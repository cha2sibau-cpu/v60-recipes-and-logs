/* V60 Brew service worker — auto-updating PWA + offline support.
   Strategy:
   - App page (navigation / .html): NETWORK-FIRST, so the newest code
     loads whenever you're online; falls back to cache when offline.
   - Icons, manifest, Supabase CDN lib: STALE-WHILE-REVALIDATE.
   - Supabase REST API (and any other cross-origin): not intercepted,
     so live data always goes straight to the network, never cached. */
const VERSION='v1';
const CACHE='v60-'+VERSION;
const SHELL=['./','./index.html','./manifest.webmanifest','./icon.png','./icon-hot.png','./icon-iced.png'];
const CDN='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    await c.addAll(SHELL);
    try{await c.add(CDN);}catch(_){}   // don't fail install if the CDN is unreachable
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  const url=new URL(req.url);
  const sameOrigin=url.origin===self.location.origin;
  const isCDN=url.href.startsWith('https://cdn.jsdelivr.net/');

  // Cross-origin that isn't the CDN (e.g. Supabase REST) → leave to the network, no caching.
  if(!sameOrigin && !isCDN) return;

  // App page → network-first, cache fallback.
  if(req.mode==='navigate' || (sameOrigin && url.pathname.endsWith('.html'))){
    e.respondWith((async()=>{
      try{
        const res=await fetch(req);
        const c=await caches.open(CACHE);
        c.put('./index.html',res.clone());
        return res;
      }catch(_){
        return (await caches.match('./index.html')) || (await caches.match('./'));
      }
    })());
    return;
  }

  // Static assets + CDN lib → stale-while-revalidate.
  e.respondWith((async()=>{
    const cached=await caches.match(req);
    const net=fetch(req).then(res=>{
      if(res&&res.status===200){caches.open(CACHE).then(c=>c.put(req,res.clone()));}
      return res;
    }).catch(()=>cached);
    return cached||net;
  })());
});
