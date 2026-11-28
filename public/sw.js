/* Service worker de Sinú Quest V4.
   - NAVEGACIÓN: estrategia network-first con respaldo offline (la app siempre se sirve recién
     compilada si hay red; sin red, se sirve la última compilación cacheada).
   - VERSIONADO AUTOMÁTICO POR COMPILACIÓN: cada index.html descargado se cachea bajo un nombre
     derivado de su propio hash SHA-256; al llegar una compilación nueva, las cachés de
     compilaciones anteriores se eliminan en la activación y al guardar la nueva.
   - El resto de recursos del mismo origen usan stale-while-revalidate.
   - LocalStorage NO se toca: el sw solo gestiona peticiones de red.
   - Solo se registra en producción (ver src/App.tsx): en desarrollo no interfiere con HMR. */
'use strict';
var VERSION = 'v4.0.0'; // mantener en sincronía con public/metadata.json
var CORE_CACHE = 'sinuquest-core-' + VERSION;
var APP_PREFIX = 'sinuquest-app-'; // + hash de la compilación
var CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './metadata.json'];

function cacheNameFor(text) {
  // hash de contenido de la compilación (versionado automático); respaldo si crypto no existe
  try {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      var h = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 16);
      return APP_PREFIX + h;
    });
  } catch (e) {
    return Promise.resolve(APP_PREFIX + 'fallback');
  }
}

function pruneOldAppCaches(keep) {
  return caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(APP_PREFIX) === 0 && k !== keep; }).map(function (k) { return caches.delete(k); }));
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CORE_CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        // elimina cachés de núcleo antiguas y TODAS las cachés de compilaciones previas
        return Promise.all(keys.filter(function (k) { return (k.indexOf('sinuquest') === 0 && k !== CORE_CACHE) || k.indexOf(APP_PREFIX) === 0; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  var url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('sw.js') !== -1) return; // el propio sw nunca se sirve de caché

  if (req.mode === 'navigate') {
    // NETWORK-FIRST: red cuando hay; si falla, la última compilación cacheada (offline)
    e.respondWith(
      fetch(req)
        .then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            e.waitUntil(
              copy.text().then(function (text) {
                return cacheNameFor(text).then(function (name) {
                  return caches.open(name).then(function (c) {
                    return Promise.all([c.put('./index.html', copy.clone()), c.put('./', copy)]).then(function () { return pruneOldAppCaches(name); });
                  });
                });
              })
            );
          }
          return res;
        })
        .catch(function () {
          return caches.keys()
            .then(function (keys) {
              var app = keys.filter(function (k) { return k.indexOf(APP_PREFIX) === 0; }).sort().pop();
              return app ? caches.match('./index.html').then(function (hit) { return hit || caches.open(app).then(function (c) { return c.match('./index.html'); }); }) : null;
            })
            .then(function (hit) { return hit || caches.match('./index.html'); });
        })
    );
    return;
  }

  // resto de recursos: stale-while-revalidate
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req)
        .then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CORE_CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        })
        .catch(function () { return hit || caches.match('./index.html'); });
      return hit || net;
    })
  );
});
