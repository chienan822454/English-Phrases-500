/* 日常英語片語 500：離線快取。改版時一定要改快取名稱。
   安裝時一律向伺服器拿最新的檔案（cache:'reload'），不用瀏覽器快取裡的舊檔案；
   GitHub Pages 讓瀏覽器快取 10 分鐘，不這樣做的話，剛發布的新版可能裝進舊檔案。 */
const CACHE='phrases500-v1-6-1';
const FILES=['./','index.html','app.js','data.js','styles.css','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('phrases500-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
/* 只從這一版的快取拿檔案；快取沒有的才上網拿 */
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{if(res.ok)c.put(e.request,res.clone());return res}).catch(()=>c.match('index.html')))));
});
