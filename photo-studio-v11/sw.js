'use strict';
const CACHE='mocklab-photo-studio-v11-1',ROOT=new URL('./',self.location),shell=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./apple-touch-icon.png'].map(p=>new URL(p,ROOT).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(shell))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mocklab-photo-studio-v11-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data?.type==='ACTIVATE_UPDATE')self.skipWaiting()});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 const path=u.pathname.slice(ROOT.pathname.length);
 if(r.mode==='navigate'&&(path===''||path==='index.html')){
  e.respondWith(fetch(r,{cache:'no-store'}).then(async res=>{if(res.ok){const c=await caches.open(CACHE);await c.put(new URL('./index.html',ROOT).href,res.clone())}return res}).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(new URL('./index.html',ROOT).href))||Response.error()}));return;
 }
 if(path==='manifest.webmanifest'||['icon.svg','icon-192.png','icon-512.png','apple-touch-icon.png'].includes(path))e.respondWith(caches.match(new URL(path,ROOT).href).then(res=>res||fetch(r)));
});