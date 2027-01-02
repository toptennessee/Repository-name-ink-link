'use strict';
const VERSION='ink-link-shell-06-10';
const BASE=new URL(self.registration.scope);
const FILES=['studio.html','index.html','pass.html','arrival.html','studio.css','studio-config.js','studio-api.js','studio-calendar.js','studio.js','artist-hub.js','studio-bridge.js','arrival.js','pass.js','pass-store.js','pwa.js','site-access.js','push.js','manifest.webmanifest','pass.webmanifest','icon-192.png','icon-512.png'];
const safe=new Set(FILES.map(p=>new URL(p,BASE).pathname));
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(VERSION);await cache.addAll(FILES.map(p=>new Request(new URL(p,BASE).href,{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('ink-link-shell-')&&name!==VERSION)await caches.delete(name);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 const root=u.pathname===BASE.pathname,canonical=root?new URL('index.html',BASE).href:u.href;
 if(r.method!=='GET'||u.origin!==BASE.origin||(!root&&!safe.has(u.pathname))||u.search||r.headers.has('authorization'))return;
 // Static files only. No API, request URLs, auth redirects or client data enter CacheStorage.
 event.respondWith((async()=>{const cache=await caches.open(VERSION);try{const result=await fetch(r,{cache:'no-store'});if(result.ok&&!result.redirected)try{await cache.put(canonical,result.clone())}catch{}return result}catch{const cached=await cache.match(canonical);return cached||Response.error()}})());
});

self.addEventListener('push',event=>{let data={};try{data=event.data?.json()||{}}catch{};const route=typeof data.route==='string'&&/^(pass[.]html|studio[.]html#request-[0-9a-f-]{36})$/.test(data.route)?data.route:'studio.html';event.waitUntil(self.registration.showNotification('Ink Link',{body:route==='pass.html'?'Your tattoo pass has an update.':'You have a studio update.',icon:new URL('icon-192.png',BASE).href,tag:'ink-link-update',data:{route}}))});
self.addEventListener('notificationclick',event=>{event.notification.close();const route=event.notification.data?.route;const destination=new URL(typeof route==='string'&&/^(pass[.]html|studio[.]html#request-[0-9a-f-]{36})$/.test(route)?route:'studio.html',BASE);event.waitUntil(self.clients.openWindow(destination.href))});
