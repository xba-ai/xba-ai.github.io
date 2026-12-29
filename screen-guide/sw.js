const CACHE = 'xba-screen-guide-v12';
const ROOT = '/screen-guide/';
const ASSETS = new Set([
  '/guides/assets/plex-42848.woff2', '/guides/assets/plex-19164.woff2', '/guides/assets/plex-45688.woff2', '/guides/assets/plex-20500.woff2',
  '/assets/number-field.mjs', '/assets/show-error.mjs', '/assets/share.mjs', '/assets/theme.js', '/assets/theme.css',
  ROOT, ROOT + 'guide.css', ROOT + 'editor.css', ROOT + 'app.mjs', ROOT + 'video.mjs',
  ROOT + 'analysis.mjs', ROOT + 'run-analysis.mjs', ROOT + 'analysis-worker.mjs',
  ROOT + 'editor.mjs', ROOT + 'annotations.mjs', ROOT + 'export.mjs', ROOT + 'zip.mjs',
  '/guides/screen-guide/', '/guides/assets/guide.css', '/guides/assets/xba-logo.png', '/offline.js',
  '/redact-pdf/vendor/pdflib/pdf-lib.min.js',
]);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll([...ASSETS].map((path) => new Request(path, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith('xba-screen-guide-') && key !== CACHE)
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname === ROOT + 'index.html' ? ROOT : url.pathname;
  if (!ASSETS.has(path)) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    try {
      const response = await fetch(event.request, { cache: 'no-cache' });
      if (response.ok) {
        await cache.put(path, response.clone()).catch(() => {});
        return response;
      }
      return (await cache.match(path)) || response;
    } catch {
      return (await cache.match(path)) || Response.error();
    }
  }));
});
