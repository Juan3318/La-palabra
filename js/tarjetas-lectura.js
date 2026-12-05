/* tarjetas-lectura.js — Tarjetas de lectura (texto real, se pasan deslizando) y tamaño de letra.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- secciones de lectura (compartido por «Tarjetas» y «Texto seguido») ---------- */
function elx(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function buildSection(s, k, o = {}) {
  const sec = elx('section'); if (o.id) sec.id = o.id;
  if (o.head) { const hd = elx('div', 'shead'); hd.append(elx('h2', null, s.name), secPlayBtn(k, s.name)); sec.append(hd); }
  if (s.title) sec.append(elx('h3', null, s.title));
  if (s.ref) sec.append(elx('p', 'ref', s.ref));
  if (s.antiphon) sec.append(elx('p', 'ant', 'R. ' + s.antiphon));
  const di = s.kind === 'prose' ? s.body.findIndex((p, i) => i < 2 && p.length > 50 && /^[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(p)) : -1;
  if (s.kind === 'prose') s.body.forEach((p, j) => sec.append(elx('p', j === di ? 'first' : null, p)));
  else s.body.forEach(st => { const d = elx('div', 'st'); st.forEach((ln, j) => { const sp = elx('span', null, ln); if (s.antiphon && j === st.length - 1) { sp.append(' '); sp.append(elx('em', null, 'R.')); } d.append(sp); }); sec.append(d); });
  return sec;
}

/* ---------- tarjetas de lectura: una por lectura, se pasan deslizando ---------- */
const reader = { idx: 0, key: '', n: 0, scene: {} };
const SHORT = { 'Primera lectura': '1ª lectura', 'Segunda lectura': '2ª lectura', 'Salmo responsorial': 'Salmo' };
const cardStep = () => $('#rtrack').clientWidth + 12;
function goCard(i, smooth = true) { $('#rtrack').scrollTo({ left: i * cardStep(), behavior: smooth ? 'smooth' : 'auto' }); }
function fitTrack() { const t = $('#rtrack'), c = t.children[reader.idx]; if (c && c.offsetHeight) t.style.height = c.offsetHeight + 'px'; }
function markCard() {
  const prog = $('#rprog');
  [...prog.children].forEach((b, i) => { b.classList.toggle('on', i === reader.idx); b.classList.toggle('done', i < reader.idx); b.setAttribute('aria-current', i === reader.idx ? 'step' : 'false'); });
  const on = prog.children[reader.idx];   // la pestaña activa, siempre a la vista
  if (on) prog.scrollTo({ left: on.offsetLeft - prog.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
  // Para lectores de pantalla: solo se anuncia «Salmo, tarjeta 3 de 6», no el texto entero de la tarjeta
  const txt = reader.names && reader.names[reader.idx] ? `${reader.names[reader.idx]}, tarjeta ${reader.idx + 1} de ${reader.n}` : '';
  if ($('#rlive').textContent !== txt) $('#rlive').textContent = txt;
  fitTrack();
}
function renderReader(day, mass) {
  const track = $('#rtrack'), prog = $('#rprog'); track.innerHTML = ''; prog.innerHTML = '';
  const key = `${day.date}|${state.mass}|${state.alt}`;
  if (key !== reader.key) { reader.key = key; reader.idx = 0; }
  const santo = getSanto(day.date);
  const secs = visSecs(mass), n = secs.length + 1 + (santo ? 1 : 0);
  const names = ['Hoy', ...secs.map(s => SHORT[s.name] || s.name), ...(santo ? ['Santo del día'] : [])];
  const card = (label, i, extra) => {
    const a = elx('article', 'rcard'); a.setAttribute('aria-label', `${label}, tarjeta ${i + 1} de ${n}`);
    const band = elx('div', 'rband');
    const t = elx('div'); t.append(elx('b', null, label), elx('small', null, `${i + 1} de ${n}`)); band.append(t);
    if (extra) band.append(extra);
    a.append(band); return a;
  };
  const nav = i => {
    const box = elx('div', 'rnav');
    if (i > 0) { const b = elx('button', null, '‹'); b.setAttribute('aria-label', 'Tarjeta anterior'); b.addEventListener('click', () => goCard(i - 1)); box.append(b); }
    const last = i === n - 1;
    const g = elx('button', 'go', last ? 'Volver a Hoy' : `Siguiente: ${names[i + 1]} ›`);
    g.addEventListener('click', () => goCard(last ? 0 : i + 1)); box.append(g);
    return box;
  };
  // Primera tarjeta («Hoy»), en este orden: lo personal (recuerdo, cumpleaños, santo de alguien de la familia), el santo del día,
  // el índice de lecturas y, al final, los próximos días. La celebración y la frase del Evangelio ya están en la portada.
  const d0 = parseISO(day.date);
  const c0 = card(day.date === todayISO() ? 'Para hoy' : `Para el ${d0.getDate()} de ${MESES[d0.getMonth()]}`, 0);
  const b0 = elx('div', 'read');
  const rec = recuerdoDe(day.date); if (rec) b0.append(recuerdoBloque(rec, day.date));
  cumplesDe(day.date).forEach(c => b0.append(cumpleBloque(c)));
  onomasticasDe(day.date).forEach(o => b0.append(onomBloque(o)));
  if (santo) b0.append(santoFila(santo, n - 1));
  const ul = elx('ul', 'rindex');
  secs.forEach((s, k) => { const li = elx('li'), b = elx('button'); b.append(elx('b', null, s.name), elx('span', null, s.ref ? shortRef(s.ref) : '')); b.addEventListener('click', () => goCard(k + 1)); li.append(b); ul.append(li); });
  b0.append(elx('h4', 'rih', 'Lecturas de hoy'), ul);
  if (day.date === todayISO()) { const px = proximosBloque(proximosAvisos()); if (px) b0.append(px); }
  c0.append(b0); track.append(c0);
  // Una tarjeta por lectura
  secs.forEach((s, k) => {
    const c = card(s.name, k + 1, ('speechSynthesis' in window) ? secPlayBtn(k, s.name) : null);
    const b = elx('div', 'read'); b.append(buildSection(s, k), nav(k + 1)); c.append(b); track.append(c);
  });
  // Tarjeta del santo del día, al final
  if (santo) { const c = card('Santo del día', n - 1); const b = elx('div', 'read'); b.append(santoContenido(santo), nav(n - 1)); c.append(b); track.append(c); }
  names.forEach((nm, i) => { const b = elx('button', null, nm); b.addEventListener('click', () => goCard(i)); prog.append(b); });
  reader.n = n; reader.names = names; if (reader.idx >= n) reader.idx = 0;
  requestAnimationFrame(() => { goCard(reader.idx, false); markCard(); });
  refreshSecButtons();
}
$('#rtrack').addEventListener('scroll', () => {
  const i = Math.round($('#rtrack').scrollLeft / cardStep());
  if (i === reader.idx || i < 0 || i >= reader.n) return;
  reader.idx = i; markCard();
  // Si estabas leyendo al final de la tarjeta anterior, sube al principio de la nueva
  const box = $('#viewReader'); if (box.getBoundingClientRect().top < 0) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}, { passive: true });
addEventListener('resize', () => { if (state.view === 'cards') { goCard(reader.idx, false); fitTrack(); } });
document.fonts && document.fonts.ready.then(fitTrack);
try { if (localStorage.getItem('pl-view') === 'read') setView('read'); } catch {}

/* ---------- tamaño de letra ---------- */
const FS = [16, 17, 19, 21, 23, 26];
let fsI = 2; try { const v = Number(localStorage.getItem('pl-fs')); if (FS.includes(v)) fsI = FS.indexOf(v); } catch {}
function applyFs() {
  document.documentElement.style.setProperty('--fs', FS[fsI] + 'px');
  document.documentElement.style.setProperty('--ui', fsI >= 5 ? 1.18 : fsI >= 3 ? 1.08 : 1);   // con letra grande, también botones y etiquetas
  $('#fsDown').disabled = fsI === 0; $('#fsUp').disabled = fsI === FS.length - 1;
  try { localStorage.setItem('pl-fs', FS[fsI]); } catch {}
  requestAnimationFrame(fitTrack);
}
$('#fsDown').addEventListener('click', () => { if (fsI > 0) { fsI--; applyFs(); } });
$('#fsUp').addEventListener('click', () => { if (fsI < FS.length - 1) { fsI++; applyFs(); } });
applyFs();
