/* hoja-compartir.js — Hoja de compartir: opciones y preparación de las imágenes.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- hoja de compartir ---------- */
const sheet = $('#share');
function updateWa() {
  let h = 'https://wa.me/'; try { h += '?text=' + encodeURIComponent(whatsappText()); } catch {}
  $('#optWa').href = h;
}
let cardsTok = null;
function invalidateCards() { state.cardsReady = false; state.cards = []; state.blobs = null; cardsTok = null; if (sheet.open) ensureCards(); }
function setShareBusy(b) {
  ['#savePdf'].forEach(q => { $(q).disabled = b; });
  const day = allDays().find(d => d.date === state.date); const m = day && (day.masses[state.mass] || day.masses[0]);
  $('#shareSub').textContent = b ? 'Preparando las imágenes…' : (m ? `${longDate(state.date)} · ${m.celebration}` : '');
}
/* Las imágenes y el PDF se preparan al abrir la hoja: así, al tocar, el menú de compartir se abre al instante
   (el iPhone solo permite abrirlo justo después del toque). */
function ensureCards() {
  if (state.cardsReady) return Promise.resolve();
  if (cardsTok) return cardsTok.p;
  const tok = {}; cardsTok = tok;
  const day = allDays().find(d => d.date === state.date); const mass = day.masses[state.mass] || day.masses[0];
  setShareBusy(true);
  tok.p = (async () => {
    await drawCards(day, mass);
    if (cardsTok !== tok || !state.cards.length) return;
    const blobs = { pdf: await buildPdf() };
    if (cardsTok !== tok) return;
    state.blobs = blobs; state.cardsReady = true;
  })().catch(e => console.warn('tarjetas', e)).finally(() => { if (cardsTok === tok) { cardsTok = null; setShareBusy(false); } });
  return tok.p;
}
$('#optWa').addEventListener('click', () => contar('compartir-whatsapp'));
$('#shareBtn').addEventListener('click', () => {
  if ((diaVisto() || {}).falta) { msg('Cuando lleguen las lecturas podrás compartirlas.'); return; }
  contar('compartir'); updateWa(); sheet.showModal(); setShareBusy(!state.cardsReady); ensureCards(); });
$('#shareX').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
