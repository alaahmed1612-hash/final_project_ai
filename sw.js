/* الدرع الرقمي - Service Worker للعمل دون اتصال */
const CACHE = 'sec6-github-v15';
const ASSETS = [
  './',
  './index.html',
  './teacher.html',
  './manifest.json',
  './icon.svg',
  './css/style.css',
  './js/data.js',
  './js/engine.js',
  './js/supabase-config.js',
  './js/direct-results.js',
  './js/progress-sync.js',
  './js/soft-sound.js',
  './js/app.js',
  './js/teacher.js',
  './assets/vendor/lz-string.min.js',
  './assets/vendor/xlsx.full.min.js',
  './book/index.html',
  './book/book-core.css',
  './book/theme.css',
  './book/pages.js',
  './book/book-engine.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then(cached => cached || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
