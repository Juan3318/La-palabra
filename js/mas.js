/* mas.js — Hoja «Calendario y más»: calendario de cualquier mes (con santos, aniversarios y
   cumpleaños aunque aún no haya lecturas), próximo domingo y lecturas cargadas.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const more = $('#more');
const cal = { key: null, sel: null };
const SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];   // la semana empieza en lunes, como en España
const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hasDay = iso => allDays().some(d => d.date === iso);

/* Ir a un día: cierra la hoja, lo muestra desde la portada y sube al principio */
function goDay(iso) {
  if (more.open) more.close();
  state.date = iso; state.mass = 0; state.alt = false;
  render();
  closeReader(); reader.idx = 0; requestAnimationFrame(() => scrollTo({ top: 0, behavior: 'smooth' }));
}

/* El domingo que viene (si hoy es domingo, el de la semana próxima: para hoy ya está el botón «Hoy») */
function nextSunday() {
  const t = parseISO(todayISO());
  return isoOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() + (7 - t.getDay() || 7)));
}

/* Meses a los que se puede ir: desde un año antes hasta dos años después del mes actual */
const mesDe = (key, k) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const limitesCal = () => { const hoy = todayISO().slice(0, 7); return [mesDe(hoy, -12), mesDe(hoy, 24)]; };

function renderCal() {
  if (!cal.key) cal.key = (state.date || todayISO()).slice(0, 7);
  const [y, m] = cal.key.split('-').map(Number), [desde, hasta] = limitesCal();
  $('#calTitle').textContent = `${mayus(MESES[m - 1])} ${y}`;
  $('#calPrev').disabled = cal.key <= desde; $('#calNext').disabled = cal.key >= hasta;
  const grid = $('#calGrid'); grid.innerHTML = '';
  SEMANA.forEach(d => grid.append(elx('span', 'cal-wd', d)));
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  for (let k = 0; k < lead; k++) grid.append(elx('span'));
  const days = new Map(allDays().filter(d => d.date.startsWith(cal.key)).map(d => [d.date, d]));
  const t = todayISO(), n = new Date(y, m, 0).getDate();
  for (let d = 1; d <= n; d++) {
    const iso = `${cal.key}-${String(d).padStart(2, '0')}`, day = days.get(iso);
    const b = elx('button', 'cal-day'); b.append(elx('b', null, String(d)));
    const dot = elx('i'); if (day) dot.style.background = (COLORS[day.masses[0].color] || COLORS.verde)[0]; b.append(dot);
    if (!day) b.classList.add('nolect');
    if (new Date(y, m - 1, d).getDay() === 0) b.classList.add('sun');
    if (iso === t) b.classList.add('today');
    if (iso === state.date) b.setAttribute('aria-current', 'date');
    if (iso === cal.sel) b.classList.add('sel');
    const rec = recuerdoDe(iso), cus = cumplesDe(iso);
    if (rec) { b.classList.add('rc'); b.append(elx('span', 'cal-vela')); }
    if (cus.length) { b.classList.add('cu'); b.append(elx('span', 'cal-tarta')); }
    const ons = onomasticasDe(iso);
    if (ons.some(o => !o.difunto)) { b.classList.add('on'); b.append(elx('span', 'cal-onom')); }   // santo de un vivo: aureola
    if (!rec && ons.some(o => o.difunto)) { b.classList.add('rc'); b.append(elx('span', 'cal-vela')); }   // de un difunto: vela
    // Miniatura de la persona (la vela, la tarta y la aureola se mantienen)
    const conFoto = (rec && rec.foto) ? rec : cus.find(c => c.foto) || ons.find(o => o.foto);
    if (conFoto) { const im = elx('img', 'cal-mini ' + (conFoto === rec ? 'av-aniv' : cus.includes(conFoto) ? 'av-cumple' : conFoto.difunto ? 'av-aniv' : 'av-onom')); im.src = `data/familia/${conFoto.foto}`; im.alt = ''; im.loading = 'lazy'; b.append(im); b.classList.add('con-mini'); }
    b.setAttribute('aria-label', longDate(iso) + (iso === t ? ', hoy' : '') + (rec ? `, aniversario ${deN(rec.nombre)}` : '') + cus.map(c => `, cumpleaños de ${c.nombre}`).join('') + ons.map(o => `, santo ${deN(o.nombre)}`).join('') + (day ? '' : ', sin lecturas todavía'));
    b.addEventListener('click', () => abrirDia(iso));
    grid.append(b);
  }
  renderEventosMes(y, m);
  if (cal.sel && cal.sel.startsWith(cal.key)) renderDiaCal(cal.sel); else { $('#calDia').classList.add('hidden'); cal.sel = null; }
  // Accesos rápidos (siempre activos: si el día no tiene lecturas, se muestra su ficha)
  const t0 = todayISO(), sun = nextSunday(), sd = parseISO(sun);
  $('#goToday').disabled = false;
  $("#goSunday").textContent = `Domingo ${sd.getDate()}`; $("#goSunday").setAttribute("aria-label", `Ir al domingo ${sd.getDate()} de ${MESES[sd.getMonth()]}`);
  $('#goSunday').disabled = false;
  $('#sundayNote').classList.add('hidden');
}

/* Tocar un día: si tiene lecturas, se abre; si no, se enseña su ficha dentro del calendario */
function abrirDia(iso) {
  if (hasDay(iso)) return goDay(iso);
  cal.key = iso.slice(0, 7); cal.sel = iso; renderCal();
  requestAnimationFrame(() => $('#calDia').scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
}

/* Ficha de un día sin lecturas: santo, aniversarios, cumpleaños y onomásticas */
function renderDiaCal(iso) {
  const box = $('#calDia'); box.innerHTML = ''; box.classList.remove('hidden');
  const d = parseISO(iso);
  box.append(elx('h3', null, `${mayus(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}`));
  const rec = recuerdoDe(iso);
  if (rec) box.append(filaEvento('aniv', `Aniversario ${deN(rec.nombre)}`, `${haceAnios(Number(iso.slice(0, 4)) - rec.anio)} · que descanse en paz`, rec.foto));
  cumplesDe(iso).forEach(c => box.append(filaEvento('cumple', `Cumpleaños de ${c.nombre}`, '¡Que no se os pase felicitar!', c.foto)));
  onomasticasDe(iso).forEach(o => box.append(filaEvento(o.difunto ? 'aniv' : 'onom', `Santo ${deN(o.nombre)}`, mayus(o.santo) + (o.difunto ? ' · que descanse en paz' : ''), o.foto)));
  const santo = getSanto(iso);
  if (santo) { const r = elx('div', 'read'); r.append(santoContenido(santo, true)); box.append(r); }
  box.append(elx('p', 'note', `Las lecturas de este día llegarán cuando archimadrid publique el PDF de ${MESES[d.getMonth()]}.`));
}
/* Foto en miniatura (o, si no hay, la vela o la tarta) */
function avatarEvento(tipo, foto) {
  const icono = elx('span', tipo === 'aniv' ? 'cal-vela' : tipo === 'onom' ? 'cal-onom' : 'cal-tarta');
  if (!foto) { const w = elx('span', 'cal-av sin-foto'); w.append(icono); return w; }   // sin foto: círculo con el icono
  const w = elx('span', 'cal-av ' + (tipo === 'aniv' ? 'av-aniv' : tipo === 'onom' ? 'av-onom' : 'av-cumple')); const im = elx('img'); im.src = `data/familia/${foto}`; im.alt = ''; im.loading = 'lazy';
  w.append(im, icono); return w;
}
function filaEvento(tipo, titulo, sub, foto) {
  const f = elx('div', 'cal-ev');
  f.append(avatarEvento(tipo, foto));
  const t = elx('div'); t.append(elx('b', null, titulo), elx('small', null, sub)); f.append(t);
  return f;
}

/* Lista «Este mes» con los aniversarios y cumpleaños del mes que se está viendo */
function renderEventosMes(y, m) {
  const box = $('#calEventos'); box.innerHTML = '';
  const mm = String(m).padStart(2, '0'), ev = [];
  (recuerdos.lista || []).filter(a => a.fecha.startsWith(mm)).forEach(a => ev.push({ d: Number(a.fecha.slice(3)), tipo: 'aniv', foto: a.foto, t: `Aniversario ${deN(a.nombre)}`, s: `${y - a.anio === 1 ? '1 año' : (y - a.anio) + ' años'}` }));
  (recuerdos.cumple || []).filter(c => c.fecha.startsWith(mm)).forEach(c => ev.push({ d: Number(c.fecha.slice(3)), tipo: 'cumple', foto: c.foto, t: `Cumpleaños de ${c.nombre}`, s: '' }));
  (recuerdos.onom || []).forEach(o => { const f = fechaOnom(o, y); if (f.startsWith(mm)) ev.push({ d: Number(f.slice(3)), tipo: o.difunto ? 'aniv' : 'onom', foto: o.foto, t: `Santo ${deN(o.nombre)}`, s: santoCorto(o) }); });
  if (!ev.length) return;
  box.append(elx('h3', null, 'Este mes'));
  const ul = elx('ul');
  ev.sort((a, b) => a.d - b.d).forEach(e => {
    const li = elx('li'), b = elx('button');
    b.append(elx('span', 'cal-ev-dia', `${e.d} ${MESES[m - 1].slice(0, 3)}`), avatarEvento(e.tipo, e.foto));
    const t = elx('span', 'cal-ev-txt', e.t); if (e.s) t.append(elx('small', null, ` · ${e.s}`)); b.append(t);
    b.addEventListener('click', () => abrirDia(`${y}-${mm}-${String(e.d).padStart(2, '0')}`));
    li.append(b); ul.append(li);
  });
  box.append(ul);
}
$('#calPrev').addEventListener('click', () => { cal.key = mesDe(cal.key, -1); cal.sel = null; renderCal(); });
$('#calNext').addEventListener('click', () => { cal.key = mesDe(cal.key, 1); cal.sel = null; renderCal(); });
$('#goToday').addEventListener('click', () => abrirDia(todayISO()));
$('#goSunday').addEventListener('click', () => abrirDia(nextSunday()));

$('#moreBtn').addEventListener('click', () => {
  cal.key = (state.date || todayISO()).slice(0, 7); cal.sel = null;
  renderCal();
  more.showModal();
});
$('#moreX').addEventListener('click', () => more.close());
more.addEventListener('click', e => { if (e.target === more) more.close(); });
$('#navToday').addEventListener('click', () => goDay(todayISO()));
