/* Offline support for the copy that runs on its own web address. Network first (always checked for changes), saved copy when offline.
   Raise CACHE when files change so phones pick up the new version. */
var CACHE = 'accounting-app-1.3.0';
var FILES = ['./', 'index.html', 'styles.css', 'config.js', 'changelog.js', 'i18n.js', 'core.js', 'app.js', 'icon.svg', 'manifest.webmanifest', 'vendor/qrcode.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  /* always ask the server whether the file changed, so a new version shows the next time the app is opened */
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
    if (r && r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
    return r;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
});
