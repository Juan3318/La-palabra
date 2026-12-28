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
  else s.body.forEach(st => { const d = elx('div', 'st'); st.forEach(ln => d.append(elx('span', null, ln))); sec.append(d); if (s.antiphon) sec.append(elx('p', 'ant ant-r', s.antiphon)); });   // la respuesta entera tras cada estrofa, como al escucharlo (idea de Borja, A30)
  return sec;
}

/* ---------- tarjetas de lectura: una por lectura, se pasan deslizando ---------- */
const reader = { idx: 0, key: '', n: 0, scene: {} };
const SHORT = { 'Primera lectura': '1ª lectura', 'Segunda lectura': '2ª lectura', 'Salmo responsorial': 'Salmo' };
const ICONO_COMPARTIR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
const cardStep = () => $('#rtrack').clientWidth + 12;
function goCard(i, smooth = true) { $('#rtrack').scrollTo({ left: i * cardStep(), behavior: smooth ? 'smooth' : 'auto' }); }
function fitTrack() { const t = $('#rtrack'), c = t.children[reader.idx]; if (c && c.offsetHeight) t.style.height = c.offsetHeight + 'px'; }
// Si las pestañas no caben, un degradado en el borde indica que se pueden deslizar
function bordesPestanas() {
  const p = $('#rprog'); if (!p) return;
  p.classList.toggle('mas-dcha', p.scrollLeft + p.clientWidth < p.scrollWidth - 2);
  p.classList.toggle('mas-izda', p.scrollLeft > 2);
}
function markCard() {
  const prog = $('#rprog');
  [...prog.children].forEach((b, i) => { b.classList.toggle('on', i === reader.idx); b.classList.toggle('done', i < reader.idx); b.setAttribute('aria-current', i === reader.idx ? 'step' : 'false'); });
  const on = prog.children[reader.idx];   // la pestaña activa, siempre a la vista
  if (on) prog.scrollTo({ left: on.offsetLeft - prog.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
  setTimeout(bordesPestanas, 400);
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
  const secs = visSecs(mass), n = secs.length + (santo ? 1 : 0);
  const names = [...secs.map(s => SHORT[s.name] || s.name), ...(santo ? [rotuloSanto(santo)] : [])];
  const card = (label, i, extra) => {
    const a = elx('article', 'rcard'); a.setAttribute('aria-label', `${label}, tarjeta ${i + 1} de ${n}`);
    const band = elx('div', 'rband');
    const t = elx('div'); t.append(elx('h2', 'rband-t', label), elx('small', null, `${i + 1} de ${n}`)); band.append(t);
    if (extra) band.append(extra);
    a.append(band); return a;
  };
  const nav = i => {
    const box = elx('div', 'rnav');
    if (i > 0) { const b = elx('button', null, '‹'); b.setAttribute('aria-label', 'Tarjeta anterior'); b.addEventListener('click', () => goCard(i - 1)); box.append(b); }
    const last = i === n - 1;
    const g = elx('button', 'go', last ? 'Volver a Hoy' : `Siguiente: ${names[i + 1]} ›`);
    g.addEventListener('click', () => last ? closeReader() : goCard(i + 1)); box.append(g);
    return box;
  };
  // Una tarjeta por lectura
  secs.forEach((s, k) => {
    // En la cabecera de cada lectura: guardar y escuchar
    const acc = elx('div', 'rband-acc');
    if (typeof botonGuardar === 'function') acc.append(botonGuardar(`l:${day.date}:${s.name}`, () => itemLectura(day.date, s), `«${s.name}»`));
    if ('speechSynthesis' in window) acc.append(secPlayBtn(k, s.name));
    const c = card(s.name, k, acc.childNodes.length ? acc : null);
    const b = elx('div', 'read');
    const av = k === 0 && avisoLecturas(day.date); if (av) b.append(elx('p', 'aviso-lect', av));   // fiesta grande diocesana
    const comp = elx('button', 'rcompartir'); comp.type = 'button'; comp.innerHTML = ICONO_COMPARTIR; comp.append('Compartir esta lectura');
    comp.addEventListener('click', () => compartirLectura(day.date, s));
    const bib = botonBiblia(s.ref);
    b.append(buildSection(s, k), ...(bib ? [bib] : []), comp, nav(k)); c.append(b); track.append(c);
  });
  // Tarjeta del santo del día, al final
  if (santo) { const oir = 'speechSynthesis' in window ? elx('div', 'rband-acc') : null; if (oir) oir.append(secPlayBtn('santo', santo.nombre));
    const c = card(rotuloSanto(santo), n - 1, oir); const b = elx('div', 'read'); b.append(santoContenido(santo), nav(n - 1)); c.append(b); track.append(c); }
  names.forEach((nm, i) => { const b = elx('button', null, nm); b.addEventListener('click', () => goCard(i)); prog.append(b); });
  if (!prog.dataset.bordes) { prog.dataset.bordes = '1'; prog.addEventListener('scroll', bordesPestanas, { passive: true }); addEventListener('resize', bordesPestanas); }
  requestAnimationFrame(bordesPestanas);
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
// Si una tarjeta cambia de alto (se despliega «Hoy también se celebra…», cambia la letra…), el carril la acompaña
$('#rtrack').addEventListener('toggle', () => requestAnimationFrame(fitTrack), true);
if ('ResizeObserver' in window) {
  const altoTarjetas = new ResizeObserver(() => fitTrack());
  new MutationObserver(() => { altoTarjetas.disconnect(); [...$('#rtrack').children].forEach(c => altoTarjetas.observe(c)); })
    .observe($('#rtrack'), { childList: true });
}
try { if (localStorage.getItem('pl-view') === 'read') setView('read'); } catch {}

/* ---------- tamaño de letra ---------- */
const FS = [16, 17, 19, 21, 23, 26];
let fsI = 2; try { const v = Number(localStorage.getItem('pl-fs')); if (FS.includes(v)) fsI = FS.indexOf(v); } catch {}
function applyFs() {
  document.documentElement.style.setProperty('--fs', FS[fsI] + 'px');
  document.documentElement.style.setProperty('--ui', fsI >= 5 ? 1.18 : fsI >= 3 ? 1.08 : 1);   // con letra grande, también botones y etiquetas
  document.documentElement.style.setProperty('--fsk', (1 + (FS[fsI] / 19 - 1) * 0.6).toFixed(3));   // la oración crece algo menos: su letra ya es grande
  document.documentElement.classList.toggle('letra-grande', fsI >= 4);
  $('#fsDown').disabled = fsI === 0; $('#fsUp').disabled = fsI === FS.length - 1;
  const od = $('#ovFsDown'), ou = $('#ovFsUp'); if (od) { od.disabled = fsI === 0; ou.disabled = fsI === FS.length - 1; }
  try { localStorage.setItem('pl-fs', FS[fsI]); } catch {}
  requestAnimationFrame(fitTrack);
}
$('#fsDown').addEventListener('click', () => { if (fsI > 0) { fsI--; applyFs(); } });
$('#fsUp').addEventListener('click', () => { if (fsI < FS.length - 1) { fsI++; applyFs(); } });
applyFs();
