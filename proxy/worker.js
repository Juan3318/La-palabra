/* Intermediario de «La Palabra de hoy» (Cloudflare Worker).

   Para qué sirve: por seguridad, el navegador no deja que la app (en github.io) descargue
   ficheros de otra web (archimadrid) si esa web no lo autoriza expresamente. Este pequeño
   programa, alojado gratis en Cloudflare, descarga el PDF oficial de archimadrid y se lo pasa
   a la app con la autorización necesaria.

   No guarda ni publica ninguna copia: cada móvil recibe el PDF tal cual lo sirve archimadrid.

   Límites de seguridad, para que nadie pueda usarlo con otros fines:
   - Solo descarga de los dominios de ALLOWED_HOSTS, solo por https y solo PDF.
   - Solo responde a peticiones hechas desde la app (ALLOWED_ORIGINS).
   - Tamaño máximo: MAX_BYTES.

   Uso:  https://<tu-intermediario>.workers.dev/?url=<dirección del PDF en archimadrid> */

const ALLOWED_HOSTS = /(^|\.)archimadrid\.(org|es)$/i;
const ALLOWED_ORIGINS = ['https://juan3318.github.io'];
const MAX_BYTES = 30 * 1024 * 1024;

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const cors = { 'Access-Control-Allow-Origin': ALLOWED_ORIGINS[0], 'Vary': 'Origin' };
    const fail = (status, text) => new Response(text, { status, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });

    if (origin && !ALLOWED_ORIGINS.includes(origin)) return fail(403, 'Origen no permitido');
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
    }
    if (request.method !== 'GET') return fail(405, 'Método no permitido');

    let target;
    try { target = new URL(new URL(request.url).searchParams.get('url')); } catch { return fail(400, 'Falta una dirección válida (?url=...)'); }
    if (target.protocol !== 'https:' || !ALLOWED_HOSTS.test(target.hostname)) return fail(403, 'Solo se permiten PDF de archimadrid');

    let res;
    try {
      // Cloudflare guarda la respuesta un día: así archimadrid recibe muy pocas peticiones.
      res = await fetch(target.toString(), { redirect: 'follow', cf: { cacheTtl: 86400, cacheEverything: true } });
    } catch { return fail(502, 'No se pudo contactar con archimadrid'); }

    if (res.url && !ALLOWED_HOSTS.test(new URL(res.url).hostname)) return fail(403, 'La dirección redirige fuera de archimadrid');
    if (!res.ok) return fail(502, `archimadrid respondió ${res.status}`);
    const type = res.headers.get('Content-Type') || '';
    if (!/pdf|octet-stream/i.test(type)) return fail(415, 'La dirección no es un PDF');
    if (Number(res.headers.get('Content-Length') || 0) > MAX_BYTES) return fail(413, 'El PDF es demasiado grande');

    return new Response(res.body, { headers: { ...cors, 'Content-Type': 'application/pdf', 'Cache-Control': 'public, max-age=3600' } });
  }
};
