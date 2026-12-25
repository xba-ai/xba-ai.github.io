/* XBA AI · نظّف نصك — ملفات الصفحة وقارئ الصور المحلي */
var CACHE = 'xba-clean-v14';
var FILES = [
  './', 'index.html', 'tesseract.min.js', 'worker.min.js',
  'tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js', 'ara.traineddata.gz', 'eng.traineddata.gz'
];
var SCOPE = new URL(self.registration.scope);
var ASSETS = new Set(FILES.map(function (file) { return new URL(file, SCOPE).href; }));

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(FILES.map(function (file) { return new Request(new URL(file, SCOPE), { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) { return key.startsWith('xba-clean-') && key !== CACHE; })
      .map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
  var req = event.request, url = new URL(req.url);
  url.search = '';
  if (req.method !== 'GET' || !ASSETS.has(url.href)) return;
  event.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(url.href).then(function (hit) { return hit || fetch(req); });
  }));
});
