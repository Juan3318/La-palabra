/* Service worker de «La Palabra de hoy».
   Es un pequeño programa que el navegador ejecuta aparte de la página y que
   intercepta sus peticiones. Sirve para que la app abra sin conexión.

   Estrategias:
   - El código de la app (index.html, css/, js/, manifiesto): primero la red, para coger
     siempre la última versión; si no hay conexión, la copia guardada.
   - pdf.js e iconos (vendor/, icons/): primero la copia guardada (no cambian).
   - Tipografías de Google: la copia guardada al instante y se refresca por detrás.

   Si cambias pdf.js, los iconos o este fichero, sube el número de VERSION
   para que los móviles descarguen la versión nueva. */
const VERSION = 'v3';
const CACHE = `palabra-${VERSION}`;
const FONTS = 'palabra-fuentes';

const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  ...['lector-pdf', 'base', 'datos', 'pantalla', 'voz', 'meses', 'ilustraciones', 'tarjetas-imagen',
      'reflexiones', 'compartir', 'tarjetas-lectura', 'hoja-compartir', 'mas', 'app'].map(f => `js/${f}.js`),
  'vendor/pdfjs/pdf.min.mjs',
  'vendor/pdfjs/pdf.worker.min.mjs',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE && key !== FONTS) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  const scope = new URL(self.registration.scope);
  const path = url.pathname.slice(scope.pathname.length);
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, 'index.html'));
  } else if (url.origin === location.origin && /^(vendor|icons)\//.test(path)) {
    event.respondWith(cacheFirst(req));
  } else if (url.origin === location.origin) {
    event.respondWith(networkFirst(req));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(req));
  }
  // El resto (enlaces a archimadrid, CDN de reserva) va directo a la red.
});

async function networkFirst(req, key = req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(key, res.clone());
    return res;
  } catch {
    return (await cache.match(key, { ignoreSearch: true })) || Response.error();
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(req);
  const fresh = fetch(req).then(res => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await fresh) || Response.error();
}
