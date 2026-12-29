/* XBA · الرئيسية وأدلة الاستخدام. لكل أداة عامل خدمة مستقل. */
var CACHE = 'xba-home-v75';
var FILES = new Set([
  '/ask/', '/ask/app.mjs', '/ask/engine.mjs', '/ask/select.mjs', '/ask/names.mjs', '/ask/words.mjs', '/ask/style.css',
  '/guides/assets/plex-42848.woff2', '/guides/assets/plex-19164.woff2', '/guides/assets/plex-45688.woff2', '/guides/assets/plex-20500.woff2', '/assets/load-script.mjs', '/assets/number-field.mjs', '/assets/counted.mjs', '/assets/show-error.mjs', '/assets/share.mjs', '/assets/theme.js', '/assets/old-browser.js', '/assets/theme.css', '/assets/result-card.mjs', '/assets/tasks/chevron.svg', '/assets/tasks/chevron-light.svg',
  '/packing/', '/guides/packing/', '/hotel/', '/guides/hotel/', '/exchange/', '/guides/exchange/', '/baggage/', '/guides/baggage/', '/travel-budget/', '/guides/travel-budget/', '/flashcards/', '/guides/flashcards/', '/self-quiz/', '/guides/self-quiz/', '/revision/', '/guides/revision/', '/reading-plan/', '/guides/reading-plan/', '/attendance/', '/guides/attendance/',
  '/hourly-rate/', '/guides/hourly-rate/', '/project-cost/', '/guides/project-cost/', '/milestones/', '/guides/milestones/', '/delivery/', '/guides/delivery/', '/client-offers/', '/guides/client-offers/', '/invitation/', '/guides/invitation/', '/guests/', '/guides/guests/', '/seating/', '/guides/seating/', '/event-cost/', '/guides/event-cost/', '/agenda/', '/guides/agenda/',
  '/order-profit/', '/guides/order-profit/', '/free-shipping/', '/guides/free-shipping/', '/reorder/', '/guides/reorder/', '/parcel/', '/guides/parcel/', '/ad-return/', '/guides/ad-return/', '/funnel/', '/guides/funnel/', '/campaign-link/', '/guides/campaign-link/', '/tags/', '/guides/tags/', '/publish-plan/', '/guides/publish-plan/', '/chapters/', '/guides/chapters/', '/aspect/', '/guides/aspect/', '/engagement/', '/guides/engagement/',
  '/floor-area/', '/guides/floor-area/', '/tiles/', '/guides/tiles/', '/paint/', '/guides/paint/', '/appliance/', '/guides/appliance/', '/stock/', '/guides/stock/', '/arrival/', '/guides/arrival/', '/mileage/', '/guides/mileage/', '/ride-share/', '/guides/ride-share/', '/transport/', '/guides/transport/', '/service-date/', '/guides/service-date/',
  '/recipe/', '/guides/recipe/', '/shift-time/', '/guides/shift-time/', '/sum-time/', '/guides/sum-time/', '/playback/', '/guides/playback/', '/depart/', '/guides/depart/', '/parking/', '/guides/parking/', '/commute/', '/guides/commute/', '/discounts/', '/guides/discounts/', '/transfer-time/', '/guides/transfer-time/', '/exam-time/', '/guides/exam-time/',
  '/assets/life/life.css', '/assets/life/entries.mjs',
  '/assets/life/security.mjs',
  '/assets/life/safety.mjs',
  '/assets/life/cities.mjs',
  '/assets/life/logic.mjs',
  '/assets/life/catalog.mjs',
  '/assets/life/qrcode.mjs',
  '/assets/life/app.mjs',
  '/bill/',
  '/guides/bill/',
  '/countdown/',
  '/guides/countdown/',
  '/fuel/',
  '/guides/fuel/',
  '/prices/',
  '/guides/prices/',
  '/choose/',
  '/guides/choose/',
  '/trip/',
  '/guides/trip/',
  '/focus/',
  '/guides/focus/',
  '/zones/',
  '/guides/zones/',
  '/shopping/',
  '/guides/shopping/',
  '/sleep/',
  '/guides/sleep/',
  '/wa/',
  '/guides/wa/',
  '/wa-link/',
  '/guides/wa-link/',
  '/qr/',
  '/guides/qr/',
  '/scan-qr/',
  '/guides/scan-qr/',
  '/thread/',
  '/guides/thread/',
  '/format-message/',
  '/guides/format-message/',
  '/bio/',
  '/guides/bio/',
  '/decorate/',
  '/guides/decorate/',
  '/post/',
  '/guides/post/',
  '/vcard/',
  '/guides/vcard/',
  '/vat/',
  '/guides/vat/',
  '/pricing/',
  '/guides/pricing/',
  '/offers/',
  '/guides/offers/',
  '/budget/',
  '/guides/budget/',
  '/savings/',
  '/guides/savings/',
  '/subs/',
  '/guides/subs/',
  '/break-even/',
  '/guides/break-even/',
  '/commission/',
  '/guides/commission/',
  '/quote/',
  '/guides/quote/',
  '/receipt/',
  '/guides/receipt/',
  '/leave/',
  '/guides/leave/',
  '/gpa/',
  '/guides/gpa/',
  '/jobs/',
  '/guides/jobs/',
  '/shifts/',
  '/guides/shifts/',
  '/lateness/',
  '/guides/lateness/',
  '/grades/',
  '/guides/grades/',
  '/assign/',
  '/guides/assign/',
  '/meeting/',
  '/guides/meeting/',
  '/priority/',
  '/guides/priority/',
  '/study/',
  '/guides/study/',
  '/keyboard/',
  '/guides/keyboard/',
  '/diff/',
  '/guides/diff/',
  '/sa-phone/',
  '/guides/sa-phone/',
  '/marks/',
  '/guides/marks/',
  '/stretch/',
  '/guides/stretch/',
  '/links/',
  '/guides/links/',
  '/phones/',
  '/guides/phones/',
  '/reading/',
  '/guides/reading/',
  '/bullets/',
  '/guides/bullets/',
  '/replace-all/',
  '/guides/replace-all/',
  '/url-check/',
  '/guides/url-check/',
  '/scam/',
  '/guides/scam/',
  '/strength/',
  '/guides/strength/',
  '/domain/',
  '/guides/domain/',
  '/encrypt/',
  '/guides/encrypt/',
  '/decrypt/',
  '/guides/decrypt/',
  '/invisible/',
  '/guides/invisible/',
  '/hash-match/',
  '/guides/hash-match/',
  '/phrase/',
  '/guides/phrase/',
  '/permissions/',
  '/guides/permissions/',
  '/assets/extra/visible.mjs', '/assets/extra/csv-text.mjs', '/assets/extra/daily.mjs', '/assets/extra/pdf.mjs', '/assets/extra/extra.css', '/assets/extra/sheets.mjs', '/password/', '/clean-link/', '/uuid/', '/digest/', '/age/', '/duration/', '/units/', '/colors/', '/draw/', '/percent/', '/split-sheet/', '/csv-ar/', '/inspect/', '/organize-pdf/', '/ocr-pdf/', '/guides/password/', '/guides/clean-link/', '/guides/uuid/', '/guides/digest/', '/guides/age/', '/guides/duration/', '/guides/units/', '/guides/colors/', '/guides/draw/', '/guides/percent/', '/guides/split-sheet/', '/guides/csv-ar/', '/guides/inspect/', '/guides/organize-pdf/', '/guides/ocr-pdf/',
  '/redact-pdf/vendor/pdfjs/iccs/CGATS001Compat-v2-micro.icc',
  '/redact-pdf/vendor/pdfjs/pdf.min.mjs',
  '/redact-pdf/vendor/pdfjs/pdf.worker.min.mjs',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitDingbats.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitFixed.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitFixedBold.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitFixedBoldItalic.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitFixedItalic.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitSerif.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitSerifBold.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitSerifBoldItalic.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitSerifItalic.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/FoxitSymbol.pfb',
  '/redact-pdf/vendor/pdfjs/standard_fonts/LiberationSans-Bold.ttf',
  '/redact-pdf/vendor/pdfjs/standard_fonts/LiberationSans-BoldItalic.ttf',
  '/redact-pdf/vendor/pdfjs/standard_fonts/LiberationSans-Italic.ttf',
  '/redact-pdf/vendor/pdfjs/standard_fonts/LiberationSans-Regular.ttf',
  '/redact-pdf/vendor/pdfjs/wasm/jbig2.wasm',
  '/redact-pdf/vendor/pdfjs/wasm/jbig2_nowasm_fallback.js',
  '/redact-pdf/vendor/pdfjs/wasm/openjpeg.wasm',
  '/redact-pdf/vendor/pdfjs/wasm/openjpeg_nowasm_fallback.js',
  '/redact-pdf/vendor/pdfjs/wasm/qcms_bg.wasm',
  '/redact-pdf/vendor/pdflib/pdf-lib.min.js',

  '/merge-pdf/', '/guides/merge-pdf/', '/split-pdf/', '/guides/split-pdf/', '/compress-pdf/', '/guides/compress-pdf/', '/pdf-images/', '/guides/pdf-images/', '/images-pdf/', '/guides/images-pdf/', '/join-images/', '/guides/join-images/', '/split-image/', '/guides/split-image/', '/compress-images/', '/guides/compress-images/', '/convert-images/', '/guides/convert-images/', '/zip-files/', '/guides/zip-files/',
  '/assets/media/media.css', '/assets/media/app.mjs', '/assets/media/core.mjs', '/assets/media/archive.mjs', '/assets/media/fflate.js',
  '/merge/', '/guides/merge/', '/lists/', '/guides/lists/', '/emails/', '/guides/emails/', '/count/', '/guides/count/', '/digits/', '/guides/digits/',
  '/check/', '/guides/check/', '/restore/', '/guides/restore/', '/names/', '/guides/names/', '/metadata/', '/guides/metadata/', '/document/', '/guides/document/', '/compare/', '/guides/compare/', '/dates/', '/guides/dates/', '/rename/', '/guides/rename/', '/invoice/', '/guides/invoice/', '/prompt/', '/guides/prompt/',
  '/assets/tasks/wheel.js', '/assets/tasks/search.js', '/assets/tasks/hub.js', '/assets/tasks/app.mjs', '/assets/tasks/logic.mjs', '/assets/tasks/word.mjs', '/assets/tasks/numbers.mjs', '/assets/tasks/style.css',
  '/assets/tasks/jsQR.js', '/screen-guide/zip.mjs', '/rattib/xlsx.full.min.js',
  '/', '/app.webmanifest', '/offline.js', '/guides/assets/guide.css', '/guides/assets/xba-logo.png',
  '/guides/clean/', '/guides/sheet/', '/guides/tafqeet/', '/guides/rattib/', '/guides/redact-image/', '/guides/redact-pdf/', '/guides/redact-video/', '/guides/screen-guide/',
  '/redact-image/', '/redact-image/redact.css', '/redact-image/redact.js'
]);

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    // Reserve bandwidth for the active page while installing the offline collection.
    const urls = [...FILES];
    return Promise.all(Array.from({length: 6}, async () => {
      while (urls.length) {
        const path = urls.shift();
        await cache.add(new Request(path, {cache:'no-cache', priority:'low'}));
      }
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) { return key.startsWith('xba-home-') && key !== CACHE; })
      .map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
  var req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  var path = url.pathname;
  if (req.mode === 'navigate') {
    path = path.replace(/\/index\.html$/, '/');
    if (!FILES.has(path) && FILES.has(path + '/')) path += '/';
  }
  if (path.startsWith('/redact-pdf/vendor/pdfjs/cmaps/') ||
      /^\/clean\/(?:worker.min.js|tesseract.min.js|tesseract-core[-a-z]+.wasm.js|(?:ara|eng).traineddata.gz)$/.test(path)) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const saved = await cache.match(path);
      if (saved) return saved;
      const response = await fetch(req);
      if (response.ok) await cache.put(path, response.clone());
      return response;
    }));
    return;
  }
  if (!FILES.has(path)) return;
  if (path.endsWith('.woff2')) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(path)) || fetch(req)));
    return;
  }
  event.respondWith(fetch(req, {cache:'no-cache'}).catch(function () {
    return caches.open(CACHE).then(function (cache) { return cache.match(path); });
  }));
});
