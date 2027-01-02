/* Service worker de «La Palabra de hoy».
   Es un pequeño programa que el navegador ejecuta aparte de la página y que
   intercepta sus peticiones. Sirve para que la app abra sin conexión.

   Estrategias:
   - La página, las lecturas y los demás textos (meditaciones, santos, novenas): primero la red,
     para coger siempre lo último; si no hay conexión, o si internet no contesta en 4 segundos,
     la copia guardada.
   - Los estilos y el código (css/, js/) de la misma versión que este fichero: primero la copia
     guardada. Con mala cobertura, esperarlos dejaba la pantalla en blanco (2 ene 2027). Los de una
     versión nueva llevan otro ?v= y se piden a la red.
   - La página se guarda con la dirección «./», no «index.html»: en lapalabradehoy.org (Cloudflare)
     «index.html» redirige a «/», y el móvil se niega a abrir una página guardada que es una
     redirección («el servidor no responde» en el icono del iPhone, 20 dic 2026).
   - pdf.js, fuentes e iconos (vendor/, icons/): primero la copia guardada (no cambian).

   Antes de subir cualquier cambio, ejecuta  python3 scripts/nueva-version.py
   (sube VERSION y marca los ficheros de index.html con ?v=, para que el móvil
   nunca mezcle una versión nueva de la página con estilos o código antiguos). */
const VERSION = 'v173';
const CACHE = `palabra-${VERSION}`;
const NUMERO = VERSION.slice(1);

const PRECACHE = [
  './',
  'manifest.webmanifest',
  'css/app.css',
  'css/capilla-fondo.jpg',
  'img/rosario-maria.png',
  ...['lector-pdf', 'base', 'datos', 'pantalla', 'voz', 'meses', 'ilustraciones', 'tarjetas-imagen',
      'uso', 'camino', 'fiestas', 'novenas-fechas', 'compartir', 'santoral', 'recuerdos', 'eventos', 'biblia', 'tarjetas-lectura', 'orar', 'intenciones', 'intenciones-ui', 'intenciones-papa', 'rosario', 'novenas', 'copia', 'guardadas', 'hoja-compartir', 'mas', 'eventos-ui', 'santos', 'santos-ui', 'calendario', 'capilla', 'capilla-peticiones', 'capilla-novedades', 'capilla-reposo', 'capilla-compartir', 'capilla-panel', 'capilla-avisos', 'capilla-entrada', 'capilla-rosario', 'capilla-hora', 'capilla-novenas', 'capilla-recien', 'a-solas', 'app'].map(f => `js/${f}.js`),
  'vendor/pdfjs/pdf.min.mjs',
  'vendor/pdfjs/pdf.worker.min.mjs',
  'vendor/fuentes/fuentes.css',
  ...['fraunces-normal', 'fraunces-italic', 'inter-normal', 'pinyon-script-normal'].map(f => `vendor/fuentes/${f}-latin.woff2`),
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);   // también la antigua copia de las fuentes de Google
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  const scope = new URL(self.registration.scope);
  const path = url.pathname.slice(scope.pathname.length);
  // Lo de la comunidad (api/) nunca se guarda sin conexión, y las páginas sueltas (privacidad) no deben tocar la copia de la app
  if (/^(api|prueba-google|privacidad)\//.test(path)) return;
  if (path === 'sw.js') return;   // «Mi perfil» lo lee para saber qué versión hay publicada: nunca de la copia
  // Estilos y código de otra versión (acaba de salir una nueva): directos a la red, sin dar por buena la copia de la vieja.
  const v = url.origin === location.origin && url.searchParams.get('v');
  if (v && v !== NUMERO) return;
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, './', ESPERA_PAGINA));
  } else if (url.origin === location.origin && /^(vendor|icons)\//.test(path)) {
    event.respondWith(cacheFirst(req));
  } else if (v) {
    event.respondWith(cacheFirst(req));   // los estilos y el código de esta misma versión: ya están guardados y no cambian
  } else if (url.origin === location.origin) {
    event.respondWith(networkFirst(req, req, ESPERA_PAGINA));
  }
  // El resto (Google al entrar en La capilla, el recuento de uso) va directo a la red.
});

const ESPERA_PAGINA = 4000;   // milisegundos que se espera a internet antes de abrir con la copia guardada

async function networkFirst(req, key = req, espera = 0) {
  const cache = await caches.open(CACHE);
  // 'no-cache': pregunta siempre al servidor si hay versión nueva, sin fiarse de la copia
  // que el navegador guarda unos minutos (si no ha cambiado, la respuesta es mínima).
  const red = fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok && !res.redirected) guardarCopia(cache, key, res.clone());
    return res;
  });
  const copia = () => cache.match(key, { ignoreSearch: true }).then(limpia);
  if (espera) {
    // Lo que llegue antes: la red, o la copia guardada pasados unos segundos (si la hay).
    const tarde = new Promise(ok => setTimeout(ok, espera)).then(copia);
    const conCopia = tarde.then(c => c || red);   // sin copia guardada, se sigue esperando a la red
    return Promise.race([red, conCopia]).catch(async () => (await copia()) || Response.error());
  }
  try { return await red; } catch { return (await copia()) || Response.error(); }
}

// La página solo se guarda si es de esta misma versión: la de una nueva la guarda su propio sw.js, con todo su código.
// Si no, una actualización a medias dejaría la página nueva con el código viejo.
async function guardarCopia(cache, key, res) {
  try {
    if (key === './' && !(await res.clone().text()).includes(`js/app.js?v=${NUMERO}"`)) return;
    await cache.put(key, res);
  } catch {}   // se cortó a medias o no queda sitio: sigue valiendo la copia que había
}

// Una copia guardada que vino de una redirección no se puede abrir como página: se rehace limpia.
async function limpia(res) {
  if (!res || !res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}


/* ---------- Avisos de La capilla (Fase 1C) ----------
   El servidor manda un aviso cifrado que solo este móvil puede leer. Trae quién y qué ha
   pasado («María pide oración.»), nunca el texto de una petición, y adónde llevar al tocarlo. */
const DESTINOS = /^(detalle:\d{1,9}|rosario:\d{1,9}|hora:\d{1,9}|novena:[a-z0-9-]{1,40}|para-ti|admin|capilla)$/;

self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = {}; }
  const destino = DESTINOS.test(d.destino) ? d.destino : 'capilla';   // «para-ti» se sigue aceptando: avisos antiguos ya enviados
  const cuerpo = typeof d.cuerpo === 'string' && d.cuerpo ? d.cuerpo.slice(0, 200) : 'Hay novedades en La capilla.';
  event.waitUntil(Promise.all([
    self.registration.showNotification(typeof d.titulo === 'string' ? d.titulo.slice(0, 60) : 'La capilla', {
      body: cuerpo,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      // Dos avisos de la misma petición se juntan en uno (y el nuevo vuelve a sonar); los demás
      // (dos personas que piden entrar, dos «te tengo presente») no se pisan.
      tag: destino.startsWith('detalle:') ? destino : `${destino}-${Date.now()}-${Math.random()}`,
      renotify: true,
      data: { destino },
    }),
    // Un punto en el icono de la app; al abrirla, la app pone el número exacto.
    'setAppBadge' in navigator ? navigator.setAppBadge().catch(() => {}) : null,
  ]));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const d = event.notification.data || {};
  const destino = DESTINOS.test(d.destino) ? d.destino : 'capilla';
  event.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const abierta = ventanas.find(v => v.url.startsWith(self.registration.scope));
    if (abierta) {
      await abierta.focus();
      abierta.postMessage({ tipo: 'aviso', destino });
      return;
    }
    await self.clients.openWindow(self.registration.scope + '?aviso=' + encodeURIComponent(destino));
  })());
});
