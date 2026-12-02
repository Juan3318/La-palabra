/* compartir.js — Compartir: menú del móvil, PDF de tarjetas y texto para WhatsApp.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- guardar y compartir ---------- */
/* Fuera de Claude: abre el menú de compartir del móvil (WhatsApp, Fotos, Archivos…).
   Si el navegador no lo permite (p. ej. un ordenador), descarga el archivo. */
const localDownloads = {
  async save({ filename, data }) {
    const file = new File([data], filename, { type: data.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'La Palabra de hoy' }); return; }
      catch (e) { if (e && e.name === 'AbortError') throw { code: 'declined' }; console.warn('share', e); }
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: filename });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
};
const fname = ext => `La Palabra de hoy ${state.date}${allDays().find(d => d.date === state.date).masses.length > 1 ? ' misa ' + (state.mass + 1) : ''}.${ext}`;
const blobOf = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
async function save(filename, data) {
  try { await state.downloads.save({ filename, data }); msg('Listo. Si no se abrió el menú de compartir, está en tus descargas.'); }
  catch (e) {
    const c = e && e.code;
    if (c === 'declined') msg('');
    else if (c === 'host_unavailable') msg('Esta app no puede guardar archivos. Abre la página en el navegador.', true);
    else if (c === 'rate_limited') msg('Espera un momento y vuelve a intentarlo.', true);
    else msg('No se pudo guardar el archivo.', true);
  }
}
async function saveImage(k) {
  const b = await blobOf(state.cards[k].c, 'image/png');
  save(fname('png').replace('.png', ` (${k + 1}).png`), b);
}
async function buildPdf() {
  const enc = new TextEncoder(); const parts = []; let len = 0; const offs = [];
  const add = p => { const b = typeof p === 'string' ? enc.encode(p) : p; parts.push(b); len += b.length; };
  const obj = (n, body, stream) => { offs[n] = len; add(`${n} 0 obj\n${body}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); };
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const cards = state.cards;
  const n = cards.length; const kids = [];
  const imgs = [];
  for (const cv of cards) imgs.push(new Uint8Array(await (await blobOf(cv.c, 'image/jpeg', .88)).arrayBuffer()));
  imgs.forEach((jpg, i) => {
    const c = cards[i].c, pw = 540, ph = Math.round(c.height * pw / W);
    const pObj = 3 + i * 3, iObj = pObj + 1, cObj = pObj + 2; kids.push(`${pObj} 0 R`);
    const content = enc.encode(`q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`);
    obj(pObj, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${iObj} 0 R >> >> /Contents ${cObj} 0 R >>`);
    obj(iObj, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
    obj(cObj, `<< /Length ${content.length} >>`, content);
  });
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${n} >>`);
  const total = 3 + n * 3; const xref = len;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  add(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
$('#savePdf').addEventListener('click', async () => {
  await ensureCards(); if (state.blobs && state.blobs.pdf) save(fname('pdf'), state.blobs.pdf);
});
function whatsappText() {
  const day = allDays().find(d => d.date === state.date); const m = day.masses[state.mass] || day.masses[0];
  const d = parseISO(day.date);
  const rv = state.refl[`${day.date}_${state.mass}`];
  const out = [`*La Palabra de hoy* · ${DIAS[d.getDay()]}, ${longDate(day.date)}`, `_${m.celebration}_`, m.season, ''];
  if (rv && rv.dia) out.push(`_Para vivir hoy:_ ${rv.dia}`, '');
  for (const s of visSecs(m)) {
    out.push(`*${s.name.toUpperCase()}*`);
    if (s.title) out.push(`_${s.title}_`);
    if (s.ref) out.push(s.ref);
    if (s.antiphon) out.push(`*R. ${s.antiphon}*`);
    out.push('');
    if (s.kind === 'prose') s.body.forEach(p => out.push(p, ''));
    else s.body.forEach(st => out.push(st.join('\n') + (s.antiphon ? ' *R.*' : ''), ''));
    const k = visSecs(m).indexOf(s);
    if (rv && rv.items[k] && rv.items[k].frase) out.push(`_Para vivir hoy:_ ${rv.items[k].frase}`, '');
  }
  out.push(`— Preparado por ${AUTOR} para ${PARROQUIA}` + ' · Lecturas: Archidiócesis de Madrid (archimadrid.org)');
  return out.join('\n');
}
$('#copyTxt').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(whatsappText()); msg('Texto copiado. Pégalo en WhatsApp.'); }
  catch { msg('No se pudo copiar el texto en este navegador.', true); }
});
const cardsBox = $('#cards');
cardsBox.addEventListener('scroll', () => {
  const f = cardsBox.querySelector('figure'); if (!f) return;
  const k = Math.round(cardsBox.scrollLeft / (f.offsetWidth + 12));
  [...$('#dots').children].forEach((s, i) => s.classList.toggle('on', i === k));
}, { passive: true });
const step = dir => { const f = cardsBox.querySelector('figure'); if (f) cardsBox.scrollBy({ left: dir * (f.offsetWidth + 12), behavior: 'smooth' }); };
$('#prev').addEventListener('click', () => step(-1)); $('#next').addEventListener('click', () => step(1));
document.addEventListener('keydown', e => {
  const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (!d || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if ($('#share').open) step(d); else if (state.view === 'cards') goCard(Math.max(0, Math.min(reader.n - 1, reader.idx + d)));
});
