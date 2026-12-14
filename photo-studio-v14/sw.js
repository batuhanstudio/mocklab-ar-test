'use strict';
const VERSION='14.0.0-test1',PREFIX='mocklab-precision-test-',CACHE=PREFIX+VERSION,ROOT=new URL('./',self.location);
const FILES=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./depth-worker.js'];
const urls=FILES.map(p=>new URL(p,ROOT).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(urls.map(u=>new Request(u,{cache:'reload'})))})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('message',e=>{if(e.data?.type==='ACTIVATE_UPDATE')e.waitUntil(self.skipWaiting())});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 const path=u.pathname.slice(ROOT.pathname.length);
 if(r.mode==='navigate'&&(path===''||path==='index.html')){
  e.respondWith((async()=>{const c=await caches.open(CACHE);return (await c.match(new URL('./index.html',ROOT).href))||fetch(r,{cache:'no-store'})})());return;
 }
 if(FILES.includes('./'+path))e.respondWith((async()=>{const c=await caches.open(CACHE);return (await c.match(new URL('./'+path,ROOT).href))||fetch(r)})());
});