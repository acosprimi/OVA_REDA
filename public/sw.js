/* Sinú Quest: red primero para navegación, caché de la compilación y recursos locales. */
const BUILD = '__BUILD_ID__';
const VERSION = BUILD.startsWith('__') ? 'dev' : BUILD;
const CACHE = `sinuquest-${VERSION}`;
const appUrl = new URL('index.html', self.registration.scope).href;
const CORE = ['index.html', /*__SHELL__*/ 'manifest.webmanifest', 'icon.svg', 'metadata.json'].map(p => new URL(p, self.registration.scope).href);
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.add(new Request(appUrl, {cache:'reload'}));
    await Promise.all(CORE.slice(1).map(u => c.add(new Request(u, {cache:'reload'}))));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => /^sinuquest-(?:[a-f0-9]{12}|dev|v[1-4](?:\.\d+)*|core-v[1-4](?:\.\d+)*|app-(?:[a-f0-9]+|fallback))$/.test(k) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      try {
        const res = await fetch(req, {cache:'no-cache'});
        if (res.ok && (res.headers.get('content-type') || '').includes('text/html') && (url.pathname === new URL(self.registration.scope).pathname || url.pathname === new URL(appUrl).pathname)) await c.put(appUrl, res.clone()).catch(() => {});
        if (res.ok) return res;
        const fallback = await c.match(appUrl); return fallback || res;
      } catch {
        return (await c.match(appUrl)) || new Response('<!doctype html><meta charset="utf-8"><h1>Sin conexión</h1><p>Conéctate una vez para descargar Sinú Quest.</p>', {status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
      }
    }
    // Los ficheros de la compilación son públicos e identificados por contenido.
    // Un servidor con Vary: Origin puede añadir Origin solo al segundo GET (módulo CORS).
    const compiledAsset = url.href.startsWith(new URL('assets/', self.registration.scope).href);
    const hit = await c.match(req, { ignoreVary: compiledAsset });
    if (hit) return hit;
    try { const res = await fetch(req); if (res.ok) await c.put(req,res.clone()).catch(() => {}); return res; }
    catch { return new Response('',{status:503}); }
  })());
});
