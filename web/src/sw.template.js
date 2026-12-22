const CACHE = "app-__VERSION__", FILES = __FILES__;
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("app-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Solo los archivos de la app salen de la copia guardada; los datos siempre van a la red.
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !FILES.includes(u.pathname)) return;
  e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request)));
});
