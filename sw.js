const PREFIX='diary-shell-';
const CACHE=PREFIX+'v8';
const BASE=['/','/manifest.json','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/icon-maskable.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const response=await fetch('/precache.json',{cache:'no-store'});
  const assets=response.ok?await response.json():[];
  await cache.addAll([...new Set([...BASE,...assets])].map(path=>new Request(path,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if((key.startsWith(PREFIX)&&key!==CACHE)||key==='diary-cache-v1')await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  if(req.mode==='navigate')event.respondWith(fetch(req).catch(()=>caches.match('/')));
  else if(url.pathname.startsWith('/assets/')||BASE.includes(url.pathname))event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});
