/* mas.js — Hoja «Calendario y más»: calendario del mes, próximo domingo, lecturas cargadas,
   reflexiones y «Avisar a jTrifón».
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const more = $('#more');
const cal = { key: null };
const SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];   // la semana empieza en lunes, como en España
const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hasDay = iso => allDays().some(d => d.date === iso);

/* Ir a un día: cierra la hoja, lo muestra desde la portada y sube al principio */
function goDay(iso) {
  if (more.open) more.close();
  state.date = iso; state.mass = 0; state.alt = false;
  render();
  requestAnimationFrame(() => { goCard(0, false); scrollTo({ top: 0, behavior: 'smooth' }); });
}

/* El domingo que viene (o hoy, si hoy es domingo) */
function nextSunday() {
  const t = parseISO(todayISO());
  return isoOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() + (7 - t.getDay()) % 7));
}

function renderCal() {
  const keys = Object.keys(state.months).sort(); if (!keys.length) return;
  if (!keys.includes(cal.key)) cal.key = (state.date || todayISO()).slice(0, 7);
  if (!keys.includes(cal.key)) cal.key = keys[keys.length - 1];
  const [y, m] = cal.key.split('-').map(Number);
  $('#calTitle').textContent = `${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} ${y}`;
  const i = keys.indexOf(cal.key);
  $('#calPrev').disabled = i <= 0; $('#calNext').disabled = i >= keys.length - 1;
  const grid = $('#calGrid'); grid.innerHTML = '';
  SEMANA.forEach(d => grid.append(elx('span', 'cal-wd', d)));
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  for (let k = 0; k < lead; k++) grid.append(elx('span'));
  const days = new Map(state.months[cal.key].days.map(d => [d.date, d]));
  const t = todayISO(), n = new Date(y, m, 0).getDate();
  for (let d = 1; d <= n; d++) {
    const iso = `${cal.key}-${String(d).padStart(2, '0')}`, day = days.get(iso);
    const b = elx('button', 'cal-day'); b.append(elx('b', null, String(d)));
    const dot = elx('i'); if (day) dot.style.background = (COLORS[day.masses[0].color] || COLORS.verde)[0]; b.append(dot);
    if (new Date(y, m - 1, d).getDay() === 0) b.classList.add('sun');
    if (iso === t) b.classList.add('today');
    if (iso === state.date) b.setAttribute('aria-current', 'date');
    b.setAttribute('aria-label', longDate(iso) + (iso === t ? ', hoy' : '') + (day ? '' : ', sin lecturas'));
    if (day) b.addEventListener('click', () => goDay(iso)); else b.disabled = true;
    grid.append(b);
  }
  // Accesos rápidos
  const t0 = todayISO(), sun = nextSunday(), sd = parseISO(sun);
  $('#goToday').disabled = !hasDay(t0);
  const gs = $('#goSunday'), note = $('#sundayNote');
  gs.textContent = sun === t0 ? 'Hoy es domingo' : `Domingo ${sd.getDate()} de ${MESES[sd.getMonth()]}`;
  gs.disabled = !hasDay(sun);
  note.classList.toggle('hidden', !gs.disabled);
  note.textContent = gs.disabled ? `Para ver el domingo falta el PDF de ${MESES[sd.getMonth()]}.` : '';
}
$('#calPrev').addEventListener('click', () => { const k = Object.keys(state.months).sort(); cal.key = k[k.indexOf(cal.key) - 1] || cal.key; renderCal(); });
$('#calNext').addEventListener('click', () => { const k = Object.keys(state.months).sort(); cal.key = k[k.indexOf(cal.key) + 1] || cal.key; renderCal(); });
$('#goToday').addEventListener('click', () => goDay(todayISO()));
$('#goSunday').addEventListener('click', () => goDay(nextSunday()));

/* «Avisar a jTrifón»: WhatsApp con lo necesario para entender el fallo */
function avisoText() {
  const ua = navigator.userAgent;
  const dev = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : 'ordenador';
  const inst = navigator.standalone || matchMedia('(display-mode: standalone)').matches ? 'app instalada' : 'en el navegador';
  const meses = Object.values(state.months).sort((a, b) => a.key < b.key ? -1 : 1).map(m => {
    const [y, mo] = m.key.split('-').map(Number), w = m.warns || [];
    return `• ${MESES[mo - 1]} ${y}: ${w.length ? `${w.length} aviso${w.length > 1 ? 's' : ''}. ${w.slice(0, 5).join(' ')}` : 'sin avisos'}`;
  });
  return ['Hola, te aviso de un problema con La Palabra de hoy.', '',
    `Estaba viendo: ${state.date ? longDate(state.date) : '—'}`,
    'Lecturas cargadas:', ...(meses.length ? meses : ['• ninguna']),
    `Móvil: ${dev}, ${inst}`, '', 'Qué ha pasado: '].join('\n');
}
const avisoHref = () => `https://wa.me/${AVISO_TEL}?text=${encodeURIComponent(avisoText())}`;

$('#moreBtn').addEventListener('click', () => {
  cal.key = (state.date || todayISO()).slice(0, 7);
  renderCal(); $('#optAviso').href = avisoHref();
  more.showModal();
});
$('#moreX').addEventListener('click', () => more.close());
more.addEventListener('click', e => { if (e.target === more) more.close(); });
$('#navToday').addEventListener('click', () => goDay(todayISO()));
