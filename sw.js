const C='ordered-med-v103',F=['./','./index.html','./cloud.js','./hub.js','./premade.js','./tour.js','./mcq.js','./push.js','./arena.js','./lecture.js','./content/lectures.json','./content/mcq.json','./content/essays.json','./content/osce.json','./content/proj.json','./content/curriculum.json','./content/config.json','./firebase-config.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./badge-96.png','./avatars/av0.webp','./avatars/av1.webp','./avatars/gm.webp','./avatars/gf.webp'];
/* Install: download fresh copies (never from the browser's own cache). */
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(F.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
/* Pages, code and content: newest version first when online (saved copy if offline or after 5 s).
   Pictures and icons: saved copy first (they rarely change). */
const NET=/(\.(html|js|json|webmanifest)|\/)$/;
function keep(r,n){if(n&&n.ok&&n.type==='basic'){const c=n.clone();caches.open(C).then(k=>k.put(r,c))}return n}
function saved(r){return caches.match(r,{ignoreSearch:true}).then(x=>x||(r.mode==='navigate'?caches.match('./index.html'):undefined))}
function netFirst(r){return new Promise(res=>{let done=false;const give=x=>{if(!done&&x){done=true;res(x)}};
  const t=setTimeout(()=>saved(r).then(give),5000);
  (r.mode==='navigate'?fetch(r):fetch(r,{cache:'no-cache'})).then(n=>{clearTimeout(t);give(keep(r,n))})
  .catch(()=>{clearTimeout(t);saved(r).then(x=>{if(!done){done=true;res(x||Response.error())}})})})}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
  if(r.mode==='navigate'||NET.test(u.pathname)){e.respondWith(netFirst(r));return}
  e.respondWith(caches.match(r).then(x=>x||fetch(r).then(n=>keep(r,n))).catch(()=>caches.match('./index.html')))});
/* The app asks which version is running (Check for updates). */
self.addEventListener('message',e=>{if(e.data==='ver'&&e.source)e.source.postMessage({ver:C})});
/* Tapping a notification opens the app; a study-session notification opens that session. */
self.addEventListener('notificationclick',e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||'./index.html',room=/#room=/.test(u);e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c){if(room&&'navigate' in c)return c.focus().then(()=>c.navigate(new URL(u,self.registration.scope).href)).catch(()=>c.focus());return c.focus()}}return self.clients.openWindow(u)}))});
/* Web Push: notifications sent by the server (api/push.js) arrive here even when the app is closed. */
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data?e.data.text():''}}
const o={body:d.body||'',icon:'./icon-192.png',badge:'./badge-96.png',data:{url:d.url||'./index.html'},vibrate:[500,200,500,200,800],requireInteraction:true};if(d.tag){o.tag=d.tag;o.renotify=false}
e.waitUntil(self.registration.showNotification(d.title||'Ordered Med',o))});
