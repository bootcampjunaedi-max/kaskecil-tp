/* Service worker Kas Kecil Digital.
   - Berkas aplikasi (HTML/JS/CSS/manifest): JARINGAN DULU, cache hanya cadangan saat offline → pembaruan di GitHub langsung terpakai.
   - Ikon & font/pustaka CDN: cache dulu (jarang berubah).
   - API Apps Script: tidak pernah di-cache.
   Naikkan VERSI setiap rilis agar cache lama dibersihkan. */
const VERSI = 'kkd-v1.2.0';
const ASET = ['./', './index.html', './css/style.css', './js/config.js', './js/core.js', './js/pages-a.js', './js/pages-b.js', './js/export.js', './js/app.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(ASET.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => {
    const lama = k.filter(x => x !== VERSI && x !== VERSI + '-cdn');
    return Promise.all(lama.map(x => caches.delete(x))).then(() => self.clients.claim()).then(() => {
      // Pembaruan dari versi lama: muat ulang tab yang terbuka agar langsung memakai berkas baru
      if (lama.some(x => /^kkd-v/.test(x))) return self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.navigate(c.url).catch(() => { })));
    });
  }));
});
const simpan = (req, r) => { if (r && r.ok) { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || /script\.google(usercontent)?\.com$/.test(url.hostname)) return;
  if (url.origin === location.origin) {
    if (/\/icons\//.test(url.pathname)) { e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => simpan(req, r)))); return; }
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => simpan(req, r)).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html'))));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|cdn\.sheetjs\.com/.test(url.hostname)) {
    e.respondWith(caches.open(VERSI + '-cdn').then(c => c.match(req).then(hit => { const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit); return hit || net; })));
  }
});
