/* XBA · ملفات محرّر الفيديو المحلي، ضمن مساره فقط. */
const CACHE = 'xba-redact-video-v26';
const ROOT = '/redact-video/';
const FILES = new Set([
  '/guides/assets/plex-42848.woff2', '/guides/assets/plex-19164.woff2', '/guides/assets/plex-45688.woff2', '/guides/assets/plex-20500.woff2', '/assets/load-script.mjs', '/assets/number-field.mjs', '/assets/show-error.mjs', '/assets/share.mjs', '/assets/theme.js', '/assets/old-browser.js', '/assets/theme.css',
  ROOT, ROOT + 'video.css', ROOT + 'video.mjs', ROOT + 'filters.mjs', ROOT + 'time-left.mjs', ROOT + 'mp4.mjs', ROOT + 'fast-video.mjs', ROOT + 'paint.mjs',
  ROOT + 'tracking.mjs', ROOT + 'tracking-worker.mjs',
  ROOT + 'vendor/pico.js', ROOT + 'vendor/facefinder.js',
  ROOT + 'vendor/wrapper/index.js', ROOT + 'vendor/wrapper/classes.js',
  ROOT + 'vendor/wrapper/const.js', ROOT + 'vendor/wrapper/errors.js',
  ROOT + 'vendor/wrapper/types.js', ROOT + 'vendor/wrapper/utils.js',
  ROOT + 'vendor/wrapper/worker.js', ROOT + 'vendor/core/ffmpeg-core.js',
  ROOT + 'vendor/core/ffmpeg-core.wasm',
  '/redact-image/redact.css', '/guides/assets/guide.css', '/guides/assets/xba-logo.png'
]);

// Refresh the small application shell online. Large, pinned codec assets stay cache-first.
const APP_FILES = new Set([
  ROOT, ROOT + 'video.css', ROOT + 'video.mjs', ROOT + 'filters.mjs', ROOT + 'time-left.mjs', ROOT + 'mp4.mjs', ROOT + 'fast-video.mjs', ROOT + 'paint.mjs',
  ROOT + 'tracking.mjs', ROOT + 'tracking-worker.mjs'
]);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll([...FILES].map((path) => new Request(path, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith('xba-redact-video-') && key !== CACHE)
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname === ROOT + 'index.html' ? ROOT : url.pathname;
  if (!FILES.has(path)) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    if (APP_FILES.has(path)) {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok) return response;
      } catch {
        // Use the installed app shell when offline.
      }
    }
    return (await cache.match(path)) || fetch(request);
  }));
});
