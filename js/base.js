/* base.js — Utilidades comunes: estado de la app, avisos, fechas y carga de pdf.js.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* pdf.js va dentro de la app (carpeta vendor) para que funcione sin conexión.
   Se prueba primero la versión moderna y luego la "legacy" (móviles antiguos). Nada se carga de otros servidores. */
const PDFJS_SOURCES = [
  new URL('vendor/pdfjs/pdf.min.mjs', location.href).href,
  new URL('vendor/pdfjs/legacy/pdf.min.mjs', location.href).href
];
const $ = s => document.querySelector(s);
// Abre WhatsApp con el texto ya escrito. No se usa la dirección corta (wa.me): al redirigir cambia los emojis por «�» (30 dic 2026).
const enlaceWa = texto => 'https://api.whatsapp.com/send?text=' + encodeURIComponent(texto);
// Colores litúrgicos en tonos serenos, todos con contraste suficiente para texto blanco encima (WCAG AA)
const COLORS = { verde:['#4f6f4c','Verde'], morado:['#6b5a8e','Morado'], rojo:['#9a3a36','Rojo'], rosa:['#a8587a','Rosa'], blanco:['#8a6d24','Blanco'], azul:['#3f6690','Azul'] };
// Los puntos de color (calendario, tira de días, cabecera y camino) llevan su propia paleta, más viva y con otra para la noche:
// está en css/app.css, [data-lit]. COLORS sigue para los botones con letra blanca y las tarjetas (T117).
const litDe = color => COLORS[color] ? color : 'verde';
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
const msg = (t, err) => { const m = $('#toast'); const host = ['#evento', '#calendario', '#santoFicha', '#santos', '#recibir', '#eventos', '#intencion', '#intenciones', '#share'].map(s => $(s)).find(d => d && d.open) || document.body; if (m.parentNode !== host) host.append(m); clearTimeout(toastT); if (!t) { m.className = 'toast'; return; } delete m.dataset.junto; m.removeAttribute('style'); m.textContent = t; m.className = 'toast on' + (err ? ' err' : ''); toastT = setTimeout(() => { m.className = 'toast'; }, 6000); };
$('#toast').addEventListener('click', () => msg(''));
// El mismo aviso, a la izquierda del marcador que se ha tocado y a su altura: así no tapa ni los botones ni la frase (T137, T142)
const msgJunto = (t, b) => {
  msg(t); const m = $('#toast'), r = b.getBoundingClientRect();
  if (m.parentNode !== document.body || r.left < 160) return;   // sin sitio, sale abajo, como siempre
  m.dataset.junto = '1'; m.style.maxWidth = `${r.left - 12}px`; m.style.right = `${document.documentElement.clientWidth - r.left + 4}px`;
  m.style.top = `${Math.max(r.bottom - 12 - m.offsetHeight, 0) + scrollY}px`;
};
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
  const abrirModal = HTMLDialogElement.prototype.showModal, abrirSinModal = HTMLDialogElement.prototype.show;
  // Las pantallas «Calendario» y «Ajustes» se abren con show() (no modal, para que la barra de abajo
  // siga a la vista); apuntan su paso en el historial igual que las hojas.
  HTMLDialogElement.prototype.show = function () { return apuntar(this, abrirSinModal.apply(this, arguments)); };
  HTMLDialogElement.prototype.showModal = function () { return apuntar(this, abrirModal.apply(this, arguments)); };
  // El orden real en que se han abierto, para que «atrás» cierre siempre la de arriba
  // (una hoja abierta encima de los Ajustes puede estar antes que ellos en la página).
  const pila = [];
  function apuntar(d, r) {
    return (function () {
    if (this.classList.contains('sheet') && !this.dataset.paso) {
      this.dataset.paso = '1';
      pila.push(this);
      this.addEventListener('close', () => { const i = pila.lastIndexOf(this); if (i >= 0) pila.splice(i, 1); }, { once: true });
      try { history.pushState({ hoja: this.id }, ''); } catch {}
      this.addEventListener('close', () => {
        if (!this.dataset.paso) return;
        delete this.dataset.paso;
        if (history.state && history.state.hoja === this.id) { ignorar++; history.back(); }
      }, { once: true });
    }
    return r;
    }).call(d);
  }
  addEventListener('popstate', e => {
    if (ignorar) { ignorar--; e.stopImmediatePropagation(); return; }
    const abiertas = [...document.querySelectorAll('dialog.sheet[open][data-paso]')];
    if (!abiertas.length) return;
    e.stopImmediatePropagation();
    const d = [...pila].reverse().find(x => x.open && x.dataset.paso) || abiertas[abiertas.length - 1];
    delete d.dataset.paso;
    d.close();
  });
})();

/* La versión de la página abierta: el número que scripts/nueva-version.py pone detrás de cada fichero («?v=138»).
   Sale al final de «Mi perfil», para que quien cuente un fallo pueda decir cuál tiene (Juan, 28 dic). */
const VERSION_APP = Number((/[?&]v=(\d+)/.exec(document.querySelector('script[src*="js/base.js"]').getAttribute('src')) || [])[1]) || 0;
if (VERSION_APP) $('#perfilVersion').textContent = `Versión ${VERSION_APP} de la app`;

/* ---------- Pantallas «Calendario» y «Ajustes» (boceto del 22 dic) ----------
   Son <dialog> no modales a pantalla completa, por encima del contenido y por debajo de la barra:
   la barra sigue a la vista y se vuelve con «‹», con el «atrás» del móvil o con Escape. */
// Mientras están abiertas, lo que queda debajo es inerte: ni el foco ni el lector de pantalla llegan a ello.
function inertesMas() {
  const m = $('#more'), a = $('#ajustes'), p = $('#perfil'), bi = $('#biblia'), alguna = m.open || a.open || p.open || bi.open;
  ['#hero', '#home', '#lector', '#capilla', 'footer'].forEach(s => { const e = $(s); if (e) e.inert = alguna; });
  m.inert = a.open || p.open || bi.open;
}
function abrirPantallaMas(d) {
  if (!d.dataset.inerte) { d.dataset.inerte = '1'; d.addEventListener('close', () => {
    inertesMas();
    // Al cerrar los Ajustes o el perfil, el foco vuelve al botón que los abrió.
    if (d.id === 'ajustes' && $('#more').open) $('#ajustesBtn').focus({ preventScroll: true });
    if (d.id === 'perfil' && $('#more').open) $('#perfilBtn').focus({ preventScroll: true });
    if (d.id === 'biblia' && $('#more').open) $('#verBiblia').focus({ preventScroll: true });
  }); }
  if (!d.open) d.show();
  inertesMas();
  const h = d.querySelector('h2'); if (h) h.focus({ preventScroll: true });
  d.scrollTop = 0;
}
// Cierra las dos pantallas y espera a que su paso en el historial se deshaga, para que lo que se
// abra después (La capilla, una hoja) no se lo lleve el «atrás» pendiente.
async function cerrarPantallasMas() {
  if (deVuelta) deVuelta = true;   // se cierran porque se va a otro sitio: ya no se vuelve a La capilla (mas.js, T141)
  // De una en una: cada cierre deshace su propio paso, y el siguiente espera a que termine.
  for (const id of ['ajustes', 'perfil', 'biblia', 'more']) {
    const d = $('#' + id); if (!d || !d.open) continue;
    d.close();
    for (let i = 0; i < 30 && history.state && history.state.hoja === id; i++) await new Promise(r => setTimeout(r, 16));
  }
}
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const d = ['#ajustes', '#perfil', '#biblia', '#more'].map(s => $(s)).find(x => x && x.open);
  if (d && !document.querySelector('dialog[open]:modal')) { e.preventDefault(); d.close(); }
});
