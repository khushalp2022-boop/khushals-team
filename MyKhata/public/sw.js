self.oninstall=e=>e.waitUntil(caches.open('pb8').then(c=>c.addAll(['/','/style.css','/customer.js','/login.js','/ledger.js','/shop.svg'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/pb[1234567]$/.test(k)).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET'&&['/','/customer.js','/login.js','/ledger.js','/style.css','/shop.svg'].includes(new URL(e.request.url).pathname))e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))}
