/* ==========================================================================
   XBA AI · رتّب جدولك (أداة 04) — sw.js
   يحفظ ملفات الأداة في المتصفح عشان تفتح وتشتغل حتى بدون نت.
   ما يتصل بأي موقع خارجي: يخدم ملفات نفس المجلد بس.
   إذا عدّلت أي ملف من ملفات الأداة، غيّر رقم النسخة تحت عشان المتصفح ياخذ الجديد.
   ========================================================================== */
var VERSION = 'xba-tool04-v10';
var FILES = ['./', 'index.html', 'xlsx.full.min.js', 'LICENSES.txt'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
      // كل ملف لحاله: لو واحد فشل ما يخرب الباقي
      return Promise.all(FILES.map(function (f) {
        return cache.add(new Request(f, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        // نحذف النسخ القديمة لهذي الأداة بس، وما نلمس كاش الأدوات الثانية
        if (k.indexOf('xba-tool04-') === 0 && k !== VERSION) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;                         // أي موقع ثاني: ما نتدخل
  var scope = new URL('./', self.location.href).pathname;
  if (url.pathname.indexOf(scope) !== 0) return;                           // ملفات خارج مجلد الأداة: ما نتدخل

  event.respondWith(
    caches.open(VERSION).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        // نجيب النسخة الجديدة من الموقع بهدوء ونحدّث الكاش (إذا فيه نت)
        var fresh = fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        });
        if (hit) { fresh.catch(function () {}); return hit; }               // الكاش أول: يفتح فورًا وبدون نت
        return fresh.catch(function () {
          if (req.mode === 'navigate') return cache.match('index.html');
          return new Response('', { status: 504, statusText: 'offline' });
        });
      });
    })
  );
});
