const CACHE='musings-shell-v7';
const FILES=['./','./index.html','./styles/style.css','./scripts/core.js','./scripts/app.js','./scripts/playback.js','./scripts/i18n.js','./data/config.js','./data/local.js','./data/firebase.js','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/fonts/Lora_400Regular.ttf','./assets/fonts/Lora_700Bold.ttf','./assets/fonts/yanone-kaffeesatz.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('musings-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return}
 // Network first for same-origin assets, especially configuration after deployment.
 if(!FILES.some(f=>new URL(f,self.location.href).href===e.request.url))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const clone=r.clone();caches.open(CACHE).then(c=>c.put(e.request,clone))}return r}).catch(()=>caches.match(e.request)));
});
