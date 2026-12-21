/* Offline support and updates for the copy that runs on its own web address, done the way Map Notes does it.
   V must be 'accounting-app-v' + APP_VERSION (changelog.js): the page compares the two to know a new version came. */
var V = 'accounting-app-v1.8.0';
var SHELL = ['./', 'index.html', 'styles.css', 'config.js', 'changelog.js', 'i18n.js', 'core.js', 'cloud.js', 'app.js', 'icon.svg', 'manifest.webmanifest', 'vendor/qrcode.js', 'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js'];
/* install: fetch every file straight from the server (past the HTTP cache, under an address no cache has seen)
   so a new version is really new, and all its files belong to the same version */
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(new Request(u + '?v=' + encodeURIComponent(V), { cache: 'reload' })).then(function (r) { if (!r.ok) throw new Error(u); return c.put(new URL(u, self.location).href, r); });
    }));
  }));
  self.skipWaiting();
});
/* the page asks which version this worker is, to know whether it is already running it */
self.addEventListener('message', function (e) { if (e.data === 'version' && e.source) e.source.postMessage({ version: V }); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
/* The app's files come from this version's saved copy, so every file on screen is from one version and the app opens
   at once, online or not. A new version arrives as a new worker, and the page then says "New version". */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return;
  var key = e.request.mode === 'navigate' ? new URL('./', self.location).href : u.origin + u.pathname;
  e.respondWith(caches.open(V).then(function (c) {
    return c.match(key).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (r) { if (r && r.ok && e.request.mode !== 'navigate') c.put(key, r.clone()); return r; });
    });
  }));
});
