/* Service worker: aset aplikasi cache-first (instan & bisa dibuka offline), API Apps Script selalu ke jaringan */
const VERSI = 'kkd-v1.1.0';
const ASET = ['./', './index.html', './css/style.css', './js/config.js', './js/core.js', './js/pages-a.js', './js/pages-b.js', './js/export.js', './js/app.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(ASET)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSI).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || /script\.google(usercontent)?\.com$/.test(url.hostname)) return;     // API: jangan di-cache
  if (url.origin === location.origin) {
    // config.js: jaringan dulu agar perubahan URL backend langsung terpakai
    if (url.pathname.endsWith('/js/config.js')) { e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); return r; }).catch(() => caches.match(req))); return; }
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); } return r; })));
    return;
  }
  // Font & pustaka CDN: stale-while-revalidate
  if (/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|cdn\.sheetjs\.com/.test(url.hostname)) {
    e.respondWith(caches.open(VERSI + '-cdn').then(c => c.match(req).then(hit => { const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit); return hit || net; })));
  }
});
