// عدد نسخه رو دوباره یکی زیاد کن (مثلاً v15)
const CACHE_NAME = 'social-studies-v232';

// لیست فایل‌هایی که برای حالت آفلاین ذخیره میشن
const urlsToCache = [
  './',
  './index.html',
  './haftom.html',
  './hashtom.html',
  './nohom.html',
  './telegram.js',
  './theme-plus.css',
  './theme-plus.js',
  './lesson-polish.css',
  './ai-bot.js',
  './vazirmatn-local.css',
  './design-v2.css',
  './design-v2.js',
  './fonts/Vazirmatn-Variable.woff2'
];

// ۱. نصب: به مرورگر میگه فوراً خودت رو فعال کن و منتظر نمون!
self.addEventListener('install', event => {
  self.skipWaiting(); // 👈 این خط جادوییه! (نادیده گرفتن کش قدیمی)
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
  );
});

// ۲. فعال‌سازی: فایل‌های قدیمی رو پاک میکنه و کنترل صفحه رو در دست میگیره
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName); // پاک کردن کش‌های قدیمی
          }
        })
      );
    }).then(() => self.clients.claim()) // 👈 کنترل فوری صفحه
  );
});

// ۳. دریافت (Fetch)
//  - صفحه‌ها: اول اینترنت، ولی اگر بیش از ۳ ثانیه طول کشید (اینترنت ضعیف/بدون فیلترشکن) نسخهٔ ذخیره‌شده نشان داده می‌شود
//  - فایل‌های سایت (js/css/عکس): از کش بخوان و پشت صحنه تازه کن (سریع و همیشه به‌روز می‌شود)
//  - درخواست‌های سایت‌های دیگر (api و ...) دست‌نخورده می‌مانند
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; });
      const timeout = new Promise(resolve => setTimeout(() => resolve(null), 3000));
      try {
        const first = await Promise.race([net, timeout]);
        if (first) return first;
        const cached = await caches.match(req);
        return cached || net;
      } catch (e) {
        return (await caches.match(req)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);
    const refresh = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (cached) { event.waitUntil(refresh); return cached; }
    return (await refresh) || Response.error();
  })());
});
