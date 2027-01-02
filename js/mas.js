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
let aHoyDesdeDia = false;   // «Hoy» deshace el paso del día elegido, sin abrir el calendario
const diaAHoy = () => { if (aHoyDesdeDia) return; aHoyDesdeDia = true; history.back(); };
// Al volver con «atrás» al paso marcado al abrir Mis grupos desde el perfil, se reabre el perfil.
addEventListener('popstate', () => {
  const aHoy = typeof capSaliendoAHoy !== 'undefined' && capSaliendoAHoy;
  if (aHoy) capSaliendoAHoy = false;
  const s = history.state;
  if (s && s.dia && aHoy && state.date === todayISO()) { diaAHoy(); return; }   // de La capilla a Hoy, con un día elegido debajo
  // «Atrás» desde un día elegido en el calendario vuelve al calendario (T124)
  if (s && s.volverCal && !s.hoja) {
    const { volverCal, ...queda } = s;
    try { history.replaceState(Object.keys(queda).length ? queda : null, ''); } catch {}
    const de = origenDia || volverCal; origenDia = null;
    if (!aHoy && !aHoyDesdeDia) setTimeout(() => volverDeDia(de));
    aHoyDesdeDia = false;
    return;
  }
  if (!(s && s.volverPerfil) || s.hoja) return;
  const { volverPerfil, ...resto } = s;
  try { history.replaceState(Object.keys(resto).length ? resto : null, ''); } catch {}
  if (aHoy) return;
  setTimeout(() => { abrirCalendario(); abrirPantallaMas($('#perfil')); });
});

/* Volver de un día elegido (T136): se abre lo que había, el calendario o «Guardadas», y al cerrarlo sin elegir otro se está en hoy. */
let origenDia = null, deVuelta = false;
function volverDeDia(de) {
  deVuelta = true;
  if (de.capilla) deVuelta = { capilla: 1 };
  if (de === 1 || de.cal) abrirCalendario();
  if (de.gd) abrirGuardadas(de.gd);
  if (de.hoy) hoyDeVuelta();
}
function hoyDeVuelta() {
  if (!deVuelta || more.open || $('#guardadas').open) return;
  const aCapilla = deVuelta.capilla; deVuelta = false;
  if (state.date !== todayISO()) { state.date = todayISO(); state.mass = 0; state.alt = false; render(); scrollTo(0, 0); }
  if (aCapilla) volverACapilla();
}
// Se venía de La capilla (T141): al cerrar el calendario se vuelve a ella. Antes se espera a que se deshaga el paso del calendario;
// si entretanto se ha abierto otra cosa, manda lo que se ha tocado.
async function volverACapilla() {
  for (let i = 0; i < 30 && history.state && history.state.hoja; i++) await new Promise(r => setTimeout(r, 16));
  if (cap.abierta || state.screen === 'leer' || !$('#orar').hidden || document.querySelector('dialog[open]')) return;
  return abrirCapilla();
}
[more, $('#guardadas')].forEach(d => d.addEventListener('close', hoyDeVuelta));

/* La capilla tapa Hoy: para enseñar un día hay que salir de ella. Si hay un grupo sin guardar, se pregunta antes; false si se queda. */
async function dejarCapilla() {
  if (!cap.abierta) return true;
  const g = cap.guardia, espera = async sigue => { for (let i = 0; i < 60 && sigue(); i++) await new Promise(r => setTimeout(r, 16)); };
  if (g && g.hayCambios()) {
    const que = await capPreguntarGuardar(g); if (!que) return false;
    await capSinHoja();
    if (que === 'si') await new Promise(ok => g.guardar(ok));
    cap.guardia = null;
  }
  cerrarCapilla();
  await espera(() => cap.abierta); await espera(() => aHoyDesdeDia);
  return true;
}

// `volver`: adónde lleva «atrás» desde ese día. 1, al calendario; { gd, cal }, a esa guardada (y debajo, el calendario); { hoy }, a hoy.
// Si se venía de La capilla, también se apunta, aunque después se haya elegido otro día.
async function goDay(iso, { volver = false } = {}) {
  if (volver && (cap.abierta || deVuelta.capilla || (origenDia && origenDia.capilla))) volver = { ...(volver === 1 ? { cal: 1 } : volver), capilla: 1 };
  deVuelta = false;
  // Primero se cierran el calendario y los Ajustes y se deshace su paso en el historial;
  // así closeReader() encuentra el paso del lector y lo quita, sin dejar un «atrás» vacío.
  const gd = $('#guardadas');
  if (gd.open) { gd.close(); for (let i = 0; i < 30 && history.state && history.state.hoja === 'guardadas'; i++) await new Promise(r => setTimeout(r, 16)); }
  await cerrarPantallasMas();
  if (volver && !await dejarCapilla()) return;
  state.date = iso; state.mass = 0; state.alt = false;
  render();
  const leia = history.state && history.state.leer;
  closeReader(); reader.idx = 0;
  for (let i = 0; leia && i < 30 && history.state && history.state.leer; i++) await new Promise(r => setTimeout(r, 16));
  if (!volver && history.state && history.state.dia) diaAHoy();
  if (volver) {
    // Se marca el paso de debajo y se añade el del día. Si ya se venía de otro día del calendario, sirve el mismo.
    origenDia = volver;
    const s = history.state;
    if (!(s && (s.dia || s.capilla || s.hoja || s.orar))) try { history.replaceState({ ...s, volverCal: volver }, ''); history.pushState({ dia: 1 }, ''); } catch {}
  }
   requestAnimationFrame(() => scrollTo({ top: 0, behavior: 'smooth' }));
}

/* El domingo que viene (si hoy es domingo, el de la semana próxima: para hoy ya está el botón «Hoy») */
function nextSunday() {
  const t = parseISO(todayISO());
  return isoOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() + (7 - t.getDay() || 7)));
}

/* Meses a los que se puede ir: desde un año antes hasta dos años después del mes actual */
const mesDe = (key, k) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const limitesCal = () => { const hoy = todayISO().slice(0, 7); return [mesDe(hoy, -12), mesDe(hoy, 24)]; };

/* Qué significa cada color del mes (A39): solo los que salen, con lo que se celebra ese mes */
const ORDEN_COLOR = ['morado', 'rosa', 'blanco', 'azul', 'rojo', 'verde'];
function significadoColores(misas) {
  const de = new Map();
  misas.forEach(m => { const c = COLORS[m.color] ? m.color : 'verde'; if (!de.has(c)) de.set(c, []); de.get(c).push(m); });
  const hay = (l, re) => l.some(m => re.test(`${m.celebration} ${m.season}`));
  const junta = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0];
  return ORDEN_COLOR.filter(c => de.has(c)).map(c => {
    const l = de.get(c), q = [];
    if (c === 'morado') { if (hay(l, /adviento/i)) q.push('Adviento'); if (hay(l, /cuaresma/i)) q.push('Cuaresma'); if (hay(l, /semana santa/i)) q.push('Semana Santa'); if (hay(l, /difuntos/i)) q.push('fieles difuntos'); }
    if (c === 'rosa') q.push(hay(l, /cuaresma/i) ? '4.º domingo de Cuaresma' : '3.er domingo de Adviento');
    if (c === 'blanco') { if (hay(l, /navidad/i)) q.push('Navidad'); if (hay(l, /pascua/i)) q.push('Pascua'); q.push('fiestas', 'santos'); }
    if (c === 'azul') q.push('la Inmaculada');
    if (c === 'rojo') { if (hay(l, /ramos|pasión|viernes santo|santa cruz/i)) q.push('la Pasión'); if (hay(l, /pentecost/i)) q.push('Pentecostés'); if (hay(l, /ap[óo]stol/i)) q.push('apóstoles'); if (hay(l, /m[áa]rtir|inocentes/i) || !q.length) q.push('mártires'); }
    if (c === 'verde') q.push('tiempo ordinario');
    return [c, junta(q.length ? q : ['tiempo de preparación'])];
  });
}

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
    const dot = elx('i'); if (day) dot.dataset.lit = litDe(day.masses[0].color); b.append(dot);
    if (!day) b.classList.add('nolect');
    if (new Date(y, m - 1, d).getDay() === 0) b.classList.add('sun');
    if (iso === t) b.classList.add('today');
    if (iso === state.date) b.setAttribute('aria-current', 'date');
    if (iso === cal.sel) b.classList.add('sel');
    // Una marca pequeña por cada tipo de evento del día (cruz, globos, aureola, anillos, estrella)
    const evs = eventosDe(iso), marcas = elx('span', 'cal-marcas');
    [...new Set(evs.map(e => e.tipo))].slice(0, 3).forEach(tipo => {   // como mucho tres: la casilla es pequeña
      b.classList.add(CLASE_DIA[tipo]); const m = iconoEvento(tipo, 13); m.classList.add('cal-marca', 'cal-marca-' + tipo); marcas.append(m);
    });
    if (evs.length) b.append(marcas);
    b.setAttribute('aria-label', longDate(iso) + (iso === t ? ', hoy' : '') + (day ? `, color ${COLORS[day.masses[0].color] ? day.masses[0].color : 'verde'}` : '') + evs.map(e => ', ' + tituloEvento(e).replace(/^./, c => c.toLowerCase())).join('') + (day ? '' : ', sin lecturas todavía'));
    b.addEventListener('click', () => abrirDia(iso));
    grid.append(b);
  }
  const col = $('#calColores'), sig = significadoColores([...days.values()].map(x => x.masses[0])); col.innerHTML = '';
  sig.forEach(([c, txt]) => { const li = elx('li'), p = elx('i'); p.dataset.lit = c; p.setAttribute('aria-hidden', 'true'); li.append(p, `${COLORS[c][1]}: ${txt}`); col.append(li); });
  col.classList.toggle('hidden', !sig.length); $('#calColoresT').classList.toggle('hidden', !sig.length);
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
  if (hasDay(iso)) return goDay(iso, { volver: more.open && 1 });
  cal.key = iso.slice(0, 7); cal.sel = iso; renderCal();
  requestAnimationFrame(() => $('#calDia').scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
}

/* Ficha de un día sin lecturas: santo, aniversarios, cumpleaños y onomásticas */
function renderDiaCal(iso) {
  const box = $('#calDia'); box.innerHTML = ''; box.classList.remove('hidden');
  const d = parseISO(iso);
  box.append(elx('h3', null, `${mayus(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}`));
  eventosDe(iso).forEach(e => box.append(filaEvento(e.tipo, tituloEvento(e), subDia(e))));
  const santo = getSanto(iso);
  if (santo) { const r = elx('div', 'read'); r.append(santoContenido(santo, true)); box.append(r); }
  const add = elx('button', 'btn ev-este-dia', 'Añadir un evento este día'); add.addEventListener('click', () => abrirFormEvento(undefined, iso.slice(5))); box.append(add);
  box.append(elx('p', 'note', `Las lecturas de este día llegarán cuando archimadrid publique el PDF de ${MESES[d.getMonth()]}.`));
}
/* Círculo con el icono de lo que se celebra (sin fotos: la web es pública) */
function avatarEvento(tipo) {
  const w = elx('span', 'cal-av sin-foto'); w.append(iconoEvento(tipo, 28)); return w;
}
const CLASE_DIA = { aniv: 'rc', cumple: 'cu', santo: 'on', boda: 'bo', otra: 'ot' };
const subDia = e => e.tipo === 'aniv' ? 'Que descanse en paz' : e.tipo === 'santo' ? (e.santo ? mayus(e.santo) : '¡Que no se os pase felicitar!')
  : e.tipo === 'otra' ? (e.texto || '') : '¡Que no se os pase felicitar!';
function filaEvento(tipo, titulo, sub) {
  const f = elx('div', 'cal-ev');
  f.append(avatarEvento(tipo));
  const t = elx('div'); t.append(elx('b', null, titulo), elx('small', null, sub)); f.append(t);
  return f;
}

/* Lista «Este mes» con los aniversarios y cumpleaños del mes que se está viendo */
function renderEventosMes(y, m) {
  const box = $('#calEventos'); box.innerHTML = '';
  const mm = String(m).padStart(2, '0');
  const ev = eventosDelMes(y, m).map(e => ({ d: e.d, tipo: e.tipo, t: tituloEvento(e), s: e.tipo === 'santo' ? santoCorto(e) : '' }));
  if (!ev.length) return;
  box.append(elx('h3', null, 'Este mes'));
  const ul = elx('ul');
  ev.forEach(e => {
    const li = elx('li'), b = elx('button');
    b.append(elx('span', 'cal-ev-dia', `${e.d} ${MESES[m - 1].slice(0, 3)}`), avatarEvento(e.tipo));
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

// «Más» abre el calendario como pantalla; la rueda de arriba, los Ajustes (boceto del 22 dic).
// Con «Más» se empieza en el mes del día que se está viendo; desde un «próximo evento» se respeta el día ya elegido.
function abrirCalendario({ reiniciar = false } = {}) {
  for (const id of ['#ajustes', '#perfil', '#biblia']) { const d = $(id); if (d.open) d.close(); }
  if (!more.open) { if (reiniciar || !cal.key) { cal.key = (state.date || todayISO()).slice(0, 7); cal.sel = null; } renderCal(); }
  abrirPantallaMas(more);
  $('#moreBtn').setAttribute('aria-current', 'page');
}
$('#moreBtn').addEventListener('click', () => abrirCalendario({ reiniciar: true }));
more.addEventListener('close', () => { $('#moreBtn').removeAttribute('aria-current'); for (const id of ['#ajustes', '#perfil', '#biblia']) { const d = $(id); if (d.open) d.close(); } });
$('#ajustesBtn').addEventListener('click', () => abrirPantallaMas($('#ajustes')));
$('#ajustesX').addEventListener('click', () => $('#ajustes').close());
$('#perfilBtn').addEventListener('click', () => abrirPantallaMas($('#perfil')));
$('#perfilX').addEventListener('click', () => $('#perfil').close());
// Tocar otra parte de la barra con el calendario o los Ajustes abiertos: primero se cierran (y se
// deshace su paso en el historial), luego se va adonde se ha tocado.
let cerrando = null;
$('.tabbar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.id === 'moreBtn' || b.dataset.reenvio) return;
  if (!more.open && !$('#ajustes').open && !$('#perfil').open && !$('#biblia').open && !cerrando) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (cerrando) return;   // un segundo toque mientras se cierran no hace nada
  cerrando = cerrarPantallasMas().then(() => { b.dataset.reenvio = '1'; b.click(); delete b.dataset.reenvio; }).finally(() => { cerrando = null; });
}, true);
$('#navToday').addEventListener('click', () => goDay(todayISO()));
