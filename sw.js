/* ============================================================
   南京博物院网站 —— Service Worker（PWA 离线缓存）
   - 页面/样式/脚本：网络优先，失败回退缓存
   - 图片等静态资源：缓存优先，后台更新
   - /api/ 接口：直连网络，不缓存
   ============================================================ */
const CACHE_NAME = 'njm-site-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './history.html',
  './relic.html',
  './css/style.css',
  './css/history.css',
  './css/relic.css',
  './js/main.js',
  './js/history.js',
  './js/relic.js',
  './js/pwa.js',
  './manifest.webmanifest',
  './img/icons/icon-192.png',
  './img/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;   // 接口不缓存

  // 图片资源：缓存优先
  if (req.destination === 'image') {
    event.respondWith(
      caches.match(req).then(cached => {
        const fetchPromise = fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // 页面 / 样式 / 脚本：网络优先，失败回退缓存
  event.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')))
  );
});
