/* Service worker de Sinú Quest V2: cachea la aplicación (un solo index.html autocontenido + iconos + manifiesto) para uso sin conexión.
   Solo funciona sobre HTTPS o localhost (requisito de los navegadores). La narración usa las voces del dispositivo (Web Speech API),
   por lo que no hay audios que precargar; los subtítulos y el texto completo funcionan siempre. */
const CACHE = 'sinuquest-v3';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './metadata.json'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit || caches.match('./index.html'));
      return hit || net;
    }),
  );
});
