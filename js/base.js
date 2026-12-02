/* base.js — Utilidades comunes: estado de la app, avisos, fechas y carga de pdf.js.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* pdf.js va dentro de la app (carpeta vendor) para que funcione sin conexión.
   Se prueba primero la versión moderna, luego la "legacy" (móviles antiguos) y, por último, la CDN. */
const PDFJS_SOURCES = [
  new URL('vendor/pdfjs/pdf.min.mjs', location.href).href,
  new URL('vendor/pdfjs/legacy/pdf.min.mjs', location.href).href,
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs'
];
const $ = s => document.querySelector(s);
const COLORS = { verde:['#2e6a45','Verde'], morado:['#5a2d6e','Morado'], rojo:['#a42a2e','Rojo'], rosa:['#c06386','Rosa'], blanco:['#b58b2e','Blanco'] };
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const state = { alt: false, months: {}, date: null, mass: 0, cards: [], assets: null, downloads: null, booting: true, view: 'cards', refl: {}, autoTried: {}, sample: null, db: null, generating: null };
let pdfjsLib = null;

let toastT = null;
/* Teléfono para «Avisar a jTrifón» (formato internacional sin +, p. ej. 34600111222).
   Vacío: WhatsApp pide elegir el contacto. Ojo: lo que se ponga aquí queda público en la web. */
const AVISO_TEL = '';
/* Dirección del intermediario de Cloudflare (ver proxy/worker.js), sin barra final.
   Vacío: la app intenta descargar el PDF directamente de archimadrid (solo funciona si archimadrid lo permite). */
const PROXY = '';
const msg = (t, err) => { const m = $('#toast'); const host = $('#share').open ? $('#share') : $('#more').open ? $('#more') : document.body; if (m.parentNode !== host) host.append(m); clearTimeout(toastT); if (!t) { m.className = 'toast'; return; } m.textContent = t; m.className = 'toast on' + (err ? ' err' : ''); toastT = setTimeout(() => { m.className = 'toast'; }, err ? 6000 : 3500); };
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = s => { const d = parseISO(s); return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

async function loadPdfjs() {
  if (pdfjsLib) return pdfjsLib;
  for (const base of PDFJS_SOURCES) {
    try {
      const lib = await import(base);
      lib.GlobalWorkerOptions.workerSrc = base.replace('pdf.min.mjs', 'pdf.worker.min.mjs');
      pdfjsLib = lib; return lib;
    } catch (e) { console.warn('pdf.js', base, e); }
  }
  try {
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
    const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    pdfjsLib = lib; return lib;
  } catch (e) { console.warn('pdf.js 3', e); }
  throw new Error('No se pudo cargar el lector de PDF. Comprueba la conexión y vuelve a intentarlo.');
}
async function parseBuffer(buf) {
  const lib = await loadPdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  const days = LM.parse(await LM.extract(doc));
  if (!days.length) throw new Error('No reconozco el formato de este PDF. Si archimadrid ha cambiado la maquetación, pásaselo a Claude para adaptar el lector.');
  return days;
}
