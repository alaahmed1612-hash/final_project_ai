/* الدرع الرقمي - Service Worker للعمل دون اتصال بعد أول فتح
   - أول فتح يحتاج إنترنت: تُخزَّن كل ملفات الموقع والكتاب والخطوط.
   - بعدها تعمل الرحلة كاملة دون نت، والنتائج/المزامنة تنتظر عودة الاتصال. */
const CACHE = 'sec6-github-v19';
const ASSETS = [
  './',
  './index.html',
  './teacher.html',
  './manifest.json',
  './icon.svg',
  './assets/fonts.css',
  './css/style.css',
  './js/data.js',
  './js/engine.js',
  './js/supabase-config.js',
  './js/direct-results.js',
  './js/progress-sync.js',
  './js/soft-sound.js',
  './js/question-voice.js',
  './js/app.js',
  './js/guard-chat.js',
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
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  /* طلبات Supabase وأي طلب غير GET تمرّ للشبكة مباشرة دون تخزين */
  if (e.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
    if (cached) {
      /* تحديث هادئ بالخلفية لملفات الموقع عند توفر النت */
      if (navigator.onLine !== false) {
        fetch(e.request).then(res => {
          if (res && res.ok) cache.put(e.request, res.clone());
        }).catch(() => {});
      }
      return cached;
    }
    try {
      const res = await fetch(e.request);
      if (res && (res.ok || res.type === 'opaque')) cache.put(e.request, res.clone());
      return res;
    } catch (_) {
      if (e.request.mode === 'navigate') {
        const page = url.pathname.endsWith('teacher.html')
          ? await cache.match('./teacher.html')
          : await cache.match('./index.html');
        if (page) return page;
      }
      return Response.error();
    }
  })());
});
