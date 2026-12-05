/* WBBSE Smart Study — Service Worker
   অ্যাপের ফাইল ক্যাশ করে, যাতে ইন্টারনেট ছাড়াও অ্যাপ খোলে।
   (শিক্ষামূলক কনটেন্ট থাকে IndexedDB-তে, সেটা আলাদা।) */
var VERSION = 'wss-d5e846ba17';
var BOOKS = 'wss-books-v1';   // বুক প্যাক ক্যাশ — অ্যাপ হালনাগাদে মোছা হয় না
var APP_SHELL = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/db.js',
  './js/indexer.js',
  './js/search.js',
  './js/packs.js',
  './js/ai.js',
  './js/sample-data.js',
  './js/app.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

/* PDF রিডার (pdf.js) CDN থেকে আসে। প্রথমবার ইন্টারনেটে খোলার সময় ক্যাশ হয়, পরে অফলাইনেও চলে। */
var CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return c.addAll(APP_SHELL).then(function () {
        return Promise.all(CDN.map(function (u) { return c.add(new Request(u, { mode: 'no-cors' })).catch(function () { /* অফলাইনে ইনস্টল হলে পরে ক্যাশ হবে */ }); }));
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== BOOKS; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // পেজ খোলা: আগে নেটওয়ার্ক, না পেলে ক্যাশ, শেষে অফলাইন পেজ
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (m) { return m || caches.match('./index.html') || caches.match('./offline.html'); });
      })
    );
    return;
  }

  // CDN-এর pdf.js: ক্যাশ-ফার্স্ট
  if (url.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(
      caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
          return res;
        });
      })
    );
    return;
  }

  // ফন্ট: ক্যাশ থেকে দেখাও, পেছনে হালনাগাদ করো
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(VERSION).then(function (c) {
        return c.match(req).then(function (hit) {
          var net = fetch(req).then(function (res) { c.put(req, res.clone()); return res; }).catch(function () { return hit; });
          return hit || net;
        });
      })
    );
    return;
  }

  // books/ ফোল্ডার (বুক প্যাক ও বইয়ের PDF): আগে নেটওয়ার্ক (নতুন বই ধরতে), না পেলে ফোনের ক্যাশ। অ্যাপ হালনাগাদে এই ক্যাশ মোছা হয় না।
  if (url.origin === self.location.origin && /\/books\//.test(url.pathname)) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.status === 200) { var copy = res.clone(); caches.open(BOOKS).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () { return caches.match(req); })
    );
    return;
  }

  // নিজের ফাইল: ক্যাশ-ফার্স্ট
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
          return res;
        });
      })
    );
  }
});

/* অ্যাপ থেকে “এখনই সংরক্ষণ করো” চাপলে সব ফাইল আবার ক্যাশ করে জানায় */
self.addEventListener('message', function (e) {
  if (!e.data || e.data.type !== 'precache') return;
  var port = e.ports && e.ports[0];
  e.waitUntil(caches.open(VERSION).then(function (c) {
    var failed = 0;
    var jobs = APP_SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { failed++; }); })
      .concat(CDN.map(function (u) { return c.add(new Request(u, { mode: 'no-cors' })).catch(function () { failed++; }); }));
    return Promise.all(jobs).then(function () { if (port) port.postMessage({ ok: failed === 0, failed: failed }); });
  }));
});
