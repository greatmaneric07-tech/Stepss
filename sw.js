const C='ordered-steps-v21';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./manifest.webmanifest','./icon-192.png'])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).pathname.startsWith('/api/'))return;
e.respondWith(fetch(r).then(n=>{const c=n.clone();caches.open(C).then(x=>x.put(r,c));return n}).catch(()=>caches.match(r).then(m=>m||caches.match('./'))))});
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){}
e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const v=cs.find(c=>c.visibilityState==='visible');
if(v){v.postMessage({toast:(d.title||'Ordered Steps')+' · '+(d.body||'')});return}
return self.registration.showNotification(d.title||'Ordered Steps',{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag,vibrate:[120,60,120],data:{url:'./'}})}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>cs.length?cs[0].focus():self.clients.openWindow('./')))});
