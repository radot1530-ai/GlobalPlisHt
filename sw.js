const C = 'gp-v1';
const SHELL = ['./', 'index.html', 'gp-app.js', 'firebase-j.js', 'manifest.webmanifest', 'apropos.html', 'image/fom-sit.jpg', 'store/pwodui/produit.html', 'icon-192.png',
  ...['app', 'database', 'auth', 'messaging'].map(n => `https://www.gstatic.com/firebasejs/12.15.0/firebase-${n}.js`),
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), own = u.origin === location.origin;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  if (!own && !/gstatic|googleapis\.com$|cdnjs/.test(u.hostname)) return;
  const net = () => fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(C).then(c => c.put(r, copy)); } return res; });
  const hit = () => caches.match(r, { ignoreSearch: own });
  e.respondWith(own ? net().catch(() => hit().then(x => x || caches.match('index.html'))) : hit().then(x => x || net()));
});
self.addEventListener('push', e => {
  const d = e.data?.json().data || {};
  e.waitUntil(registration.showNotification(d.title || 'Global Plis', { body: d.body, tag: d.id, icon: 'icon-192.png' }));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.openWindow('./')); });
