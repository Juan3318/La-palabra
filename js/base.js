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
// Colores litúrgicos en tonos serenos, todos con contraste suficiente para texto blanco encima (WCAG AA)
const COLORS = { verde:['#4f6f4c','Verde'], morado:['#6b5a8e','Morado'], rojo:['#9a3a36','Rojo'], rosa:['#a8587a','Rosa'], blanco:['#8a6d24','Blanco'], azul:['#3f6690','Azul'] };
// Tiempo litúrgico a partir del texto del PDF: decide la paleta de fondo de toda la app (css: html[data-tiempo])
const tiempoDe = season => { const s = (season || '').toLowerCase(); return /advien/.test(s) ? 'adviento' : /navidad/.test(s) ? 'navidad' : /cuaresma|semana santa|triduo/.test(s) ? 'cuaresma' : /pascua/.test(s) ? 'pascua' : 'ordinario'; };
/* Modo noche: automático (lo que diga el móvil), siempre claro o siempre noche (html[data-theme]) */
function aplicarNoche(v) {
  if (v === 'si') document.documentElement.dataset.theme = 'dark'; else if (v === 'no') document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
  document.querySelectorAll('[data-noche]').forEach(b => b.setAttribute('aria-pressed', b.dataset.noche === (v || 'auto')));
}
try { aplicarNoche(localStorage.getItem('pl-noche') || 'auto'); } catch {}
document.querySelectorAll('[data-noche]').forEach(b => b.addEventListener('click', () => { aplicarNoche(b.dataset.noche); try { localStorage.setItem('pl-noche', b.dataset.noche); } catch {} }));
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const state = { alt: false, months: {}, date: null, mass: 0, cards: [], booting: true, view: 'cards' };
let pdfjsLib = null;

let toastT = null;
// Avisos: duran 6 segundos (tiempo para leerlos con calma) y se cierran al tocarlos
const msg = (t, err) => { const m = $('#toast'); const host = ['#evento', '#recibir', '#eventos', '#intenciones', '#share', '#more'].map(s => $(s)).find(d => d && d.open) || document.body; if (m.parentNode !== host) host.append(m); clearTimeout(toastT); if (!t) { m.className = 'toast'; return; } m.textContent = t; m.className = 'toast on' + (err ? ' err' : ''); toastT = setTimeout(() => { m.className = 'toast'; }, 6000); };
$('#toast').addEventListener('click', () => msg(''));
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
  if (!days.length) throw new Error('No reconozco el formato de este PDF. Puede que archimadrid haya cambiado la maquetación y haya que adaptar el lector.');
  return days;
}

/* «Atrás» del móvil en las hojas: al abrir una hoja se apunta un paso en el historial; Atrás la cierra
   sin salir de la pantalla en la que estabas. Si la hoja se cierra con la X, se deshace ese paso en silencio.
   Este fichero se carga antes que los demás, así que este oyente va primero y puede frenar a los otros. */
(() => {
  let ignorar = 0;
  const abrirModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    const r = abrirModal.apply(this, arguments);
    if (this.classList.contains('sheet') && !this.dataset.paso) {
      this.dataset.paso = '1';
      try { history.pushState({ hoja: this.id }, ''); } catch {}
      this.addEventListener('close', () => {
        if (!this.dataset.paso) return;
        delete this.dataset.paso;
        if (history.state && history.state.hoja === this.id) { ignorar++; history.back(); }
      }, { once: true });
    }
    return r;
  };
  addEventListener('popstate', e => {
    if (ignorar) { ignorar--; e.stopImmediatePropagation(); return; }
    const abiertas = [...document.querySelectorAll('dialog.sheet[open][data-paso]')];
    if (!abiertas.length) return;
    e.stopImmediatePropagation();
    const d = abiertas[abiertas.length - 1];
    delete d.dataset.paso;
    d.close();
  });
})();
