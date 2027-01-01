/* orar.js — «Orar»: un rato de oración guiada con el Evangelio del día, y «Cerrar el día» por la noche.
   Pasos: respirar → qué llevas hoy → la Palabra (con el Evangelio entero) → meditar → para hoy (silencio) → rezo por → oración final.
   De noche: respirar → cómo ha ido el día → pedir perdón → buenas noches.
   Las meditaciones están en data/meditaciones/AAAA-MM.json (preparadas con ayuda de IA); si un día no tiene,
   se reza sin ella, con el Evangelio de ese día. Lo personal (lo que llevas, por quién rezas,
   los días que has orado) se guarda solo en este móvil.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const TEMAS_ORAR = [
  ['trabajo', 'Trabajo'], ['estudios', 'Estudios'], ['salud', 'Salud'], ['familia', 'Familia'], ['amigos', 'Amigos'],
  ['decision', 'Una decisión'], ['preocupa', 'Algo que me preocupa'], ['gracias', 'Dar gracias'], ['duelo', 'Alguien que ya no está'],
];
// «Y cómo estás»: van en su propia línea, aparte de las nueve de arriba. Son temas como los demás.
// 'perdon' es aquí un tema; no tiene que ver con el paso 'perdon' de «Cerrar el día».
// La alegría va la primera: no todo son penas (Juan, 27 dic 2026).
const ESTADOS_ORAR = [
  ['alegria', 'Con alegría'], ['cansancio', 'Con cansancio'], ['tristeza', 'Con tristeza'], ['soledad', 'Con soledad'], ['perdon', 'Con necesidad de perdón'],
];
// Cómo se dicen al ofrecer el Rosario: «Mi cansancio» en las listas y «Lo ofreces por tu cansancio» en el misterio
const ESTADO_ROSARIO = { alegria: 'alegría', cansancio: 'cansancio', tristeza: 'tristeza', soledad: 'soledad', perdon: 'necesidad de perdón' };
const TODO_ORAR = [...TEMAS_ORAR, ...ESTADOS_ORAR];
// La pregunta que va encima de cada recuadro. No va dentro: en gris parecía que ya estaba relleno (Juan, 27 dic 2026)
const PREGUNTA_ORAR = {
  trabajo: '¿Qué tienes hoy?', estudios: '¿Qué tienes hoy?', salud: '¿Por quién pides? También puedes ser tú.', familia: '¿Por quién pides?', amigos: '¿Por quién pides?',
  decision: '¿Qué te toca decidir?', preocupa: '¿Qué te preocupa?', gracias: '¿Por qué das gracias?', duelo: '¿A quién recuerdas?',
  alegria: '¿Qué te alegra hoy?', cansancio: '¿Qué te cansa?', tristeza: '¿Qué te entristece?', soledad: '¿A quién echas de menos?',
};
const MAX_CONCRETAR = 140;
const TEMA_GENERICO = {
  trabajo: 'Pon en manos del Señor tu trabajo de hoy: lo que te ilusiona y lo que te cuesta. Pídele hacerlo con paz y con amor.',
  estudios: 'Pon en manos del Señor tus estudios de hoy: lo que te cuesta entender, los exámenes, los nervios. Pídele constancia y calma.',
  salud: 'Pon ante el Señor la salud que te preocupa, tuya o de alguien que quieres. No tienes que ser fuerte delante de Él: deja que te acompañe.',
  familia: 'Encomienda a tu familia tal como es. Pide un gesto concreto de cariño para hoy.',
  amigos: 'Piensa en tus amigos, en los cercanos y en los que se han alejado. Ponlos ante el Señor y pregúntate a quién puedes acompañar hoy.',
  decision: 'Ante la decisión que tienes por delante, pide luz. Pregúntate qué opción te hace más libre para amar.',
  preocupa: 'Nombra ante el Señor lo que te preocupa, sin adornos. Haz hoy lo que esté en tu mano y deja el resto en las suyas.',
  gracias: 'Da gracias por tres cosas buenas de estos días, aunque sean pequeñas.',
  duelo: 'Pon en manos de Dios a la persona que ya no está. Di su nombre y pídele a Él que la tenga consigo. Y, si te apetece, piensa con quién podrías hablar hoy de ella.',
  // Los estados de ánimo no están en data/meditaciones: siempre se usa este texto
  alegria: 'Trae también tu alegría. Jesús quiso que su alegría estuviera en nosotros. Disfrútala con Él, y piensa con quién podrías compartirla hoy.',
  cansancio: 'Trae también tu cansancio. No tienes que rezar bien ni tener ganas: basta con estar. Deja que hoy sea Él quien te sostenga.',
  tristeza: 'No tienes que esconder la tristeza delante de Dios. Jesús también lloró. Déjate acompañar por Él y por alguien que te quiera.',
  soledad: 'Dile al Señor que te pesa la soledad, así, con esas palabras. Él está contigo. Y piensa a quién podrías llamar hoy.',
  perdon: 'Hay algo que te pesa y Dios ya lo conoce. No te espera para reñirte, sino para abrazarte. Ponlo en sus manos sin miedo.',
};
// Petición para cada cosa que se lleva en el corazón: vuelve en «Rezo por» y se recuerda al cerrar el día
const PETICION = {
  trabajo: 'Señor, te pongo delante mi trabajo. Dame paz y paciencia, y que lo haga con amor.',
  estudios: 'Señor, te pongo delante mis estudios. Dame constancia y calma, y que aprenda con ganas.',
  salud: 'Señor, te pongo delante esta salud que me preocupa. Danos fuerza y alivio, y acompáñanos, también a quienes cuidan.',
  familia: 'Señor, bendice a mi familia. Danos paciencia, unidad y cariño.',
  amigos: 'Señor, cuida de mis amigos. Que sepa estar cerca de quien me necesite.',
  decision: 'Señor, ilumina esta decisión. Que elija lo que me haga más libre para amar.',
  preocupa: 'Señor, dejo en tus manos lo que me preocupa. Haz tú lo que yo no puedo.',
  gracias: 'Señor, gracias por todo lo bueno que me has dado.',
  duelo: 'Señor, dale el descanso eterno a quien echo de menos, y consuélame con la esperanza del encuentro.',
  alegria: 'Señor, gracias por esta alegría. Enséñame a cuidarla y a llevarla a quien hoy la necesite.',
  cansancio: 'Señor, te doy mi cansancio. Dame descanso y fuerza para lo que toca hoy.',
  tristeza: 'Señor, quédate conmigo en esta tristeza. Que no me falte tu consuelo.',
  soledad: 'Señor, acompáñame en esta soledad y acércame a quien también la vive.',
  perdon: 'Señor, ten misericordia de mí. Dame un corazón nuevo y ayúdame a reparar lo que pueda.',
};
const SILENCIO = { 2: 30, 5: 60, 10: 180 };           // segundos de silencio en «Para hoy»
const PARRAFOS = { 2: 1, 5: 3, 10: 5 };               // párrafos de la meditación según el tiempo

const repintarAyer = [];   // filas de «Ayer pusiste en sus manos» que se repintan al tocar un tema
const orar = { meds: {}, pasos: [], i: 0, min: 5, t0: 0, tick: null, lock: null, med: null, noche: false, ev: null, evAbierto: false, enSilencio: false, finCerrado: false };
const guardado = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/* ---------- datos ---------- */
const pidiendo = {};   // lo que ya está en camino: quien llega después lo espera, no reza sin meditación
const cargarMeditaciones = mes => (pidiendo[mes] ||= pedirMeditaciones(mes).finally(() => { delete pidiendo[mes]; }));
async function pedirMeditaciones(mes) {
  if (mes in orar.meds) return orar.meds[mes];
  // Solo se apunta lo que se sabe: si no llega o llega cortado, se vuelve a pedir la próxima vez. Un 404 es que ese mes no hay
  try {
    const r = await fetch(`data/meditaciones/${mes}.json`);
    if (r.ok) orar.meds[mes] = (await r.json()).dias || null; else if (r.status === 404) orar.meds[mes] = null;
  } catch {}
  return orar.meds[mes] || null;
}
/* Al empezar a orar no se hace esperar: si la red tarda, vale la copia guardada en el móvil; si no hay, se ora con la Palabra */
const ESPERA_MEDITACION = 1500;
async function meditacionesPronto(mes) {
  await Promise.race([cargarMeditaciones(mes), new Promise(ok => setTimeout(ok, ESPERA_MEDITACION))]);
  if (mes in orar.meds || !self.caches) return;
  try { const c = await caches.match(`data/meditaciones/${mes}.json`, { ignoreSearch: true }), d = c && (await c.json()).dias; if (d && !(mes in orar.meds)) orar.meds[mes] = d; } catch {}
}
const meditacionLista = d => !!(d && d.frase && Array.isArray(d.meditacion) && d.meditacion.length);
function meditacionDe(iso, mass) {
  const m = orar.meds[iso.slice(0, 7)], d = m && m[iso];
  if (meditacionLista(d)) return { ...d, ia: true };
  // Sin meditación preparada se reza sin ella: el Evangelio entero, silencio y el Padrenuestro (A140)
  const ev = mass && visSecs(mass).find(s => s.name.startsWith('Evangelio'));
  return {
    frase: (ev && ev.title) || 'Tu palabra es lámpara para mis pasos', cita: ev && ev.ref ? shortRef(ev.ref) : 'Salmo 119 (118), 105', ia: false, sinCargar: !(iso.slice(0, 7) in orar.meds),
    noche: '¿Dónde has visto hoy a Dios?',
  };
}
const diasOrados = () => guardado('pl-orar', {});
const nochesCerradas = () => guardado('pl-orar-noche', {});
function marcarOrado(iso, min) {
  const d = diasOrados(), det = detalleOrar(), temas = temasDeHoy();
  const ya = (d[iso] && Array.isArray(d[iso].agradecido) ? d[iso].agradecido : []).filter(k => temas.includes(k));   // lo agradecido por la noche se conserva
  d[iso] = { min, temas, det: Object.fromEntries(temas.filter(k => det[k]).map(k => [k, det[k]])), ...(ya.length ? { agradecido: ya } : {}), ...(orar.solo && !(d[iso] && !d[iso].solo) ? { solo: true } : {}) };   // para recordarlo al cerrar el día. «solo»: ese día no se ha rezado ninguna vez con meditación
  guardar('pl-orar', d);
}
const nombreTema = k => (TODO_ORAR.find(x => x[0] === k) || [])[1] || k;
const esNoche = () => new Date().getHours() >= 22 || new Date().getHours() < 4;   // de 22:00 a 4:00
// De noche se puede seguir orando con la Palabra: la noche suma, no quita
function filaMinutos(txt) {
  const r = elx('div', 'orar-fila'), g = elx('div', 'orar-fila-min'); r.append(elx('span', null, txt), g);
  [2, 5, 10].forEach(m => { const b = elx('button', 'orar-min-s', m + ' min'); b.setAttribute('aria-label', `Orar ${m} minutos`); b.addEventListener('click', () => abrirOrar(m)); g.append(b); });
  return r;
}
// Un botón a todo lo ancho: icono, título y una línea. Lo usan «A solas con Él» y lo que espera en La capilla
function filaAncha(icono, titulo, texto, al) {
  const b = elx('button', 'orar-solas'), ic = elx('span', 'orar-solas-i', icono), fl = elx('span', 'orar-solas-f', '›');
  const tx = elx('span', 'orar-solas-t'); tx.append(elx('b', null, titulo), ' ', elx('small', null, texto));
  b.type = 'button'; ic.setAttribute('aria-hidden', 'true'); fl.setAttribute('aria-hidden', 'true');
  b.append(ic, tx, fl); b.addEventListener('click', al); return b;
}

/* ---------- bloque de la portada ---------- */
function renderOrarHome(day, mass) {
  const box = $('#orarHome'); if (!box) return;
  const iso = day.date, hoy = iso === todayISO();
  // Si llegan tarde, se repinta lo que se ve ahora, no lo de cuando se pidieron: entretanto pueden haber llegado las lecturas
  cargarMeditaciones(iso.slice(0, 7)).then(() => { const d = diaVisto(); if (state.date === iso && d) pintarOrarHome(d, d.masses[state.mass] || d.masses[0]); });
  pintarOrarHome(day, mass);
}
function pintarOrarHome(day, mass) {
  const box = $('#orarHome'), iso = day.date, hoy = iso === todayISO(), med = meditacionDe(iso, mass);
  const hecho = diasOrados()[iso], noche = hoy && esNoche();
  box.innerHTML = '';
  // «Tu palabra de hoy»: después de orar, la frase y la pregunta acompañan el resto del día
  const pal = $('#palT');
  $('#palabra').classList.toggle('hidden', !!day.falta && !hecho); $('#leerBtn').classList.toggle('hidden', !!day.falta); $('#escucharHoy').classList.toggle('hidden', !!day.falta);
  pal.textContent = hecho ? (hoy ? 'Tu palabra de hoy' : 'Tu palabra de este día') : 'Palabra del día';
  $('#fraseT').textContent = med.frase; $('#fraseR').textContent = med.cita || ''; $('#frase').classList.remove('hidden');
  let q = $('#palPreg'); if (!q) { q = elx('p', 'pal-preg'); q.id = 'palPreg'; $('#frase').after(q); }
  const conMed = !!hecho && !hecho.solo && med.ia;   // la pregunta es de la meditación: solo si se rezó con ella
  q.textContent = conMed ? med.pregunta : ''; q.classList.toggle('hidden', !conMed);
  let st = $('#palHecho'); if (!st) { st = elx('p', 'pal-hecho'); st.id = 'palHecho'; q.after(st); }
  st.textContent = hecho ? `Has orado ${hoy ? 'hoy' : 'este día'} · ${hecho.min} min` : ''; st.classList.toggle('hidden', !hecho);

  box.classList.toggle('compacto', !!hecho && !noche);
  if (noche && nochesCerradas()[iso]) {
    box.classList.add('compacto');
    box.append(elx('h2', 'k', 'Cerrar el día'), elx('p', 'orar-s', 'Has puesto el día en sus manos. Buenas noches.'), filaMinutos('O un rato con la Palabra'));
  } else if (noche) {
    box.append(elx('h2', 'k', 'Cerrar el día · 2 min'), elx('p', 'orar-t', (!soloEvangelio() && med.noche) || '¿Dónde has visto hoy a Dios?'),
      elx('p', 'orar-s', 'Da gracias por lo bueno de hoy y deja en sus manos lo que pesa.'));
    const b = elx('button', 'orar-go', 'Cerrar el día'); b.addEventListener('click', () => abrirOrar(2, true)); box.append(b);
    box.append(filaMinutos('O un rato con la Palabra'));
  } else if (hecho) {
    box.append(elx('h2', 'k', 'Orar'));
    box.append(filaMinutos('Volver a orar'));
  } else {
    box.append(elx('h2', 'k', 'Orar'), elx('p', 'orar-t', '¿Cuánto tiempo tienes para estar con Él?'));
    const r = elx('div', 'orar-mins');
    [2, 5, 10].forEach(m => {
      const b = elx('button', 'orar-min'); b.append(elx('b', null, String(m)), ' ', elx('span', null, 'min'));
      b.setAttribute('aria-label', `Orar ${m} minutos`); b.addEventListener('click', () => abrirOrar(m)); r.append(b);
    });
    box.append(r);
  }
  // Intenciones y Rosario, uno al lado del otro, para que las lecturas sigan a la vista
  const par = elx('div', 'orar-par');
  if (typeof filaIntenciones === 'function') par.append(filaIntenciones());
  if (typeof filaRosario === 'function') par.append(filaRosario());
  if (typeof filaSolas === 'function') par.append(filaSolas());
  box.append(par);
  if (hoy && typeof nvLineaHoy === 'function') nvLineaHoy(box);   // la novena del calendario, desde la víspera
  if (typeof horaLineaHoy === 'function') horaLineaHoy(box);   // el Rosario a una hora de hoy
  if (typeof rosLineaHoy === 'function') rosLineaHoy(box);   // «Tienes un misterio en La capilla», si es verdad
  if (typeof nvLineaCapillaHoy === 'function') nvLineaCapillaHoy(box);   // «Hoy toca el día 3 de tu novena en La capilla»
  // Antes de orar, la invitación va arriba; después, manda «Tu palabra de hoy»
  const home = $('#home'), palB = $('#palT').closest('section');
  if (hecho && !noche) palB.after(box); else home.insertBefore(box, palB);
}

/* ---------- seguir donde lo dejaste (boceto aprobado por Juan, 27 dic) ----------
   Una llamada o un hijo que entra no debe costar tres misterios. Se guarda solo en este móvil y solo por hoy:
   { dia, orar, rosario, viviente }. No recuerda ni reprocha nada: solo se ofrece al volver a entrar. */
const A_MEDIAS = 'pl-a-medias';
const mediasDeHoy = () => { const x = guardado(A_MEDIAS, null); return x && typeof x === 'object' && x.dia === todayISO() ? x : null; };
const aMedias = cual => { const x = mediasDeHoy(), v = x && x[cual]; return v && typeof v === 'object' ? v : null; };
function dejarAMedias(cual, v) {
  const x = mediasDeHoy() || { dia: todayISO() };
  if (v) x[cual] = v; else if (x[cual]) delete x[cual]; else return;
  if (Object.keys(x).length > 1) guardar(A_MEDIAS, x); else borrarMedias();
}
const borrarMedias = () => { try { localStorage.removeItem(A_MEDIAS); } catch {} };
if (!mediasDeHoy()) borrarMedias();   // de un día para otro no queda nada
const segundosRezados = () => orar.t0 ? Math.max(0, Math.round((Date.now() - orar.t0) / 1000)) : 0;
const reanudarVela = seg => Date.now() - (Number.isFinite(seg) && seg > 0 ? seg * 1000 : 0);
function preguntaSeguir(titulo, donde, seguir, nuevo) {
  const c = $('#ovC'); c.innerHTML = ''; c.className = 'ov-c ov-sigue';
  ['#ovAtras', '#ovSig', '#ovAlt'].forEach(b => $(b).hidden = true);
  $('#ovPaso').textContent = ''; $('#ovDots').innerHTML = '';
  const h = elx('h2', 'ov-preg', titulo), bs = elx('div', 'ov-btns');
  const a = elx('button', 'ov-prim', 'Seguir desde ahí'), b = elx('button', 'ov-sec', 'Empezar de nuevo');
  a.type = b.type = 'button'; a.addEventListener('click', seguir); b.addEventListener('click', nuevo);
  bs.append(a, b); c.append(h, elx('p', 'ov-mute izq', donde), bs);
  $('#ovLive').textContent = `${titulo} ${donde}`;
  h.tabIndex = -1; h.focus({ preventScroll: true });
}
// Orar sin meditación (A140): el Evangelio entero, silencio y oraciones de la Iglesia. Se elige para una oración, o para siempre en Ajustes
const soloEvangelio = () => guardado('pl-orar-solo', false) === true;
const pasosOrar = solo => ['respira', 'temas', 'palabra', ...(solo ? [] : ['meditar']), 'hoy', 'rezo', 'final'];
const SILENCIO_SOLO = { 2: 60, 5: 120, 10: 300 };
const NOMBRE_PASO = { palabra: 'La Palabra', meditar: 'Para meditar', hoy: 'Para hoy', rezo: 'Rezo por' };

/* ---------- el modo oración ---------- */
/* Mientras se espera a la meditación (segundo y medio como mucho): tocar lo mismo no la abre dos veces,
   y si se toca otra cosa o se cambia de día, manda lo último y esta oración ya no se abre encima */
let abriendoOrar = null;
async function esperarAbrir(min, noche, day) {
  const clave = min + (noche ? 'n' : '') + day.date;
  if (abriendoOrar && abriendoOrar.clave === clave) { abriendoOrar.vale = true; return false; }
  const yo = abriendoOrar = { clave, vale: true }, otro = e => { if (e.target.closest?.('button,a,input,summary,[role=button]')) yo.vale = false; };
  addEventListener('click', otro, true); const box = $('#orarHome'); box?.classList.add('abriendo');
  try { await meditacionesPronto(day.date.slice(0, 7)); }
  finally { removeEventListener('click', otro, true); if (abriendoOrar === yo) { abriendoOrar = null; box?.classList.remove('abriendo'); } }
  const d = diaVisto(); return yo.vale && $('#orar').hidden && !!d && d.date === day.date;
}
async function abrirOrar(min, noche = false) {
  const day = diaVisto(); if (!day) return;
  const mass = day.masses[state.mass] || day.masses[0];
  if (!await esperarAbrir(min, noche, day)) return;
  Object.assign(orar, { min, noche, rosario: null, novena: null, med: meditacionDe(day.date, mass),
    ev: visSecs(mass).find(s => s.name.startsWith('Evangelio')) || null, evAbierto: false, solo: false, aviso: '', iso: day.date, i: 0, t0: noche ? Date.now() : 0, diaTemas: todayISO() });
  temasDeHoy();   // un día nuevo empieza en blanco al abrir la oración, nunca a mitad
  orar.pasos = noche ? ['respira', 'noche', 'perdon', 'buenasnoches'] : pasosOrar(soloEvangelio() || !orar.med.ia);
  const m = noche ? null : aMedias('orar'), sigue = m && m.iso === day.date;
  const elegir = solo => { orar.solo = solo || !orar.med.ia; if (!noche) orar.pasos = pasosOrar(orar.solo); orar.evAbierto = orar.min >= 5 || orar.solo; };   // el día sin meditación se reza por el mismo camino
  elegir(soloEvangelio());
  const pasoDe = x => pasosOrar(m.solo || !orar.med.ia).indexOf(x);
  const k = !sigue || !NOMBRE_PASO[m.p] ? -1 : m.p === 'meditar' && pasoDe(m.p) < 0 ? pasoDe('palabra') : pasoDe(m.p);   // si hoy no carga la meditación, se sigue en la Palabra
  const empezar = () => { if (!noche) dejarAMedias('orar'); contar(noche ? 'orar-noche' : 'orar-' + min); paso(0); };
  abrirCapa();
  try { history.pushState({ orar: 1 }, ''); } catch {}
  pedirLuz();   // que la pantalla no se apague mientras rezas
  clearInterval(orar.tick); orar.tick = setInterval(vela, 1000);
  if (k < 0) { empezar(); return; }
  preguntaSeguir('Aquí sigue tu oración.', `La dejaste en «${m.solo && m.p === 'hoy' ? 'En silencio' : NOMBRE_PASO[m.p]}».`, () => {
    orar.min = [2, 5, 10].includes(m.min) ? m.min : min; elegir(m.solo === true); orar.t0 = reanudarVela(m.seg); orar.finCerrado = m.fin === true; paso(k);
  }, empezar);
}
/* La pantalla encendida mientras se reza. El móvil suelta la luz al cambiar de app: se vuelve a pedir al regresar. */
async function pedirLuz() {
  let l = null; try { l = await navigator.wakeLock?.request('screen'); } catch {}
  if (!l) return;
  const antes = orar.lock; orar.lock = null;
  if (antes) try { antes.release()?.catch?.(() => {}); } catch {}
  if ($('#orar').hidden) { try { l.release()?.catch?.(() => {}); } catch {} return; }   // se ha salido mientras se pedía
  orar.lock = l;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !$('#orar').hidden && !(typeof solas !== 'undefined' && solas.abierta)) pedirLuz();   // «A solas con Él» pide la suya
});
/* Al abrir la oración, el resto de la app queda inerte (ni el foco ni el lector de pantalla se escapan detrás) */
function abrirCapa() {
  pararVoz();
  const a = document.activeElement;
  // la portada se redibuja al salir: se recuerda qué botón era para volver a él
  orar.volver = a && a.closest && a.closest('#orarHome') && a.className ? '#orarHome .' + a.className.split(' ')[0] : a;
  $('#ovFin').hidden = true; orar.finCerrado = false;   // el aviso de «tu tiempo ha terminado» es de cada oración: no se arrastra a la siguiente
  const ov = $('#orar'); ov.hidden = false; document.body.classList.add('orando');
  [...document.body.children].forEach(e => { if (e !== ov && e.id !== 'toast' && e.tagName !== 'SCRIPT') e.inert = true; });
}
function cerrarOrar(desdeAtras = false) {
  const ov = $('#orar'); if (ov.hidden) return;
  pararVoz(); clearInterval(orar.tick); clearInterval(orar.sil);
  try { orar.lock && orar.lock.release(); } catch {} orar.lock = null;
  if (orar.alCerrar) { const f = orar.alCerrar; orar.alCerrar = null; f(); }   // «A solas con Él» borra aquí lo escrito
  ov.hidden = true; document.body.classList.remove('orando');
  [...document.body.children].forEach(e => e.inert = false);
  if (!desdeAtras && history.state && history.state.orar) history.back();
  const day = diaVisto(); if (day) pintarOrarHome(day, day.masses[state.mass] || day.masses[0]);
  const v = typeof orar.volver === 'string' ? $(orar.volver) : orar.volver;
  if (v && document.contains(v)) v.focus({ preventScroll: true });
  scrollTo({ top: 0, behavior: 'smooth' });
}
addEventListener('popstate', () => cerrarOrar(true));

/* La vela se consume en el tiempo elegido: dice cuánto queda sin mostrar un reloj */
function vela() {
  // Elegir y escribir lo que llevas no gasta tiempo de oración: la vela espera entera hasta «La Palabra» (t0 a cero)
  const total = orar.min * 60_000, f = orar.t0 ? Math.min(1, (Date.now() - orar.t0) / total) : 0;
  $('#ovCera').style.height = (8 + 62 * (1 - f)) + 'px';
  const fin = $('#ovFin');
  if (orar.enSilencio) fin.hidden = true;   // nada interrumpe el silencio: el aviso espera al paso siguiente
  else if (f >= 1 && fin.hidden && !orar.finCerrado && !orar.noche && !orar.rosario && !orar.novena) { fin.hidden = false; }
}

function paso(i) {
  pararVoz(); clearInterval(orar.sil); orar.enSilencio = false; orar.alSeguir = null;
  orar.i = Math.max(0, Math.min(orar.pasos.length - 1, i));
  const p = orar.pasos[orar.i], med = orar.med, c = $('#ovC'); c.innerHTML = ''; c.className = 'ov-c ov-' + p;
  const zona = $('#rsZona'); zona.innerHTML = ''; zona.hidden = true;   // las cuentas del Rosario, solo en los misterios
  const atras = $('#ovAtras'), sig = $('#ovSig'), alt = $('#ovAlt'); sig.disabled = alt.disabled = false; alt.classList.remove('rs-acabar', 'ov-elige');
  atras.hidden = orar.i === 0 || p === 'final' || p === 'buenasnoches' || p === 'r-salve' || p === 'r-letanias' || p === 'r-fin' || p === 'r-papa' || p === 'n-fin' || p === 'n-vispera'; alt.hidden = true; sig.hidden = false; sig.classList.remove('rs-saltar');
  $('#ovPaso').textContent = { respira: '', temas: 'Antes de empezar', palabra: 'La Palabra', meditar: 'Para meditar', hoy: orar.solo ? 'En silencio' : 'Para hoy', rezo: 'Rezo por', final: '', noche: 'Cerrar el día', perdon: 'Cerrar el día', buenasnoches: '' }[p];
  const t = (tag, cls, txt) => { const e = elx(tag, cls, txt); c.append(e); return e; };
  if (orar.aviso) { t('p', 'ov-mute peq ov-aviso', orar.aviso); orar.aviso = ''; }   // lo que acaba de elegir: «Sin meditación, solo esta vez.»
  if (p.startsWith('r-')) {
    pasoRosario(p, c, sig, alt);
  } else if (p.startsWith('n-')) {
    pasoNovena(p, c, sig);
  } else if (p === 'respira') {
    const luz = t('div', 'ov-resp'); luz.setAttribute('aria-hidden', 'true');
    if (orar.noche) {
      t('p', 'ov-big', 'Respira despacio.');
      t('p', 'ov-mute', 'Ha terminado el día. Estás en presencia de Dios.');
      t('p', 'ov-mute', 'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.');
      sig.textContent = 'Estoy listo';
    } else {
      luz.classList.add('menor');
      t('p', 'ov-suave', 'Respira despacio. Estás en presencia de Dios.');
      t('p', 'ov-big', 'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.');
      t('p', 'ov-suave', orar.solo ? 'Ven, Espíritu Santo, llena los corazones de tus fieles y enciende en ellos el fuego de tu amor.' : 'Ven, Espíritu Santo. Abre mi corazón a tu Palabra.');
      sig.textContent = 'Empezar';
    }
  } else if (p === 'temas') {
    t('h2', 'ov-preg', '¿Qué llevas hoy en el corazón?');
    t('p', 'ov-mute izq', 'Elige lo que quieras. Luego lo pondrás en manos de Dios.');
    const sel = new Set(temasDeHoy());
    const ayerBox = t('div', 'ov-ayer'), box = t('div', 'ov-chips');
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Lo que llevas hoy');
    const lineas = t('div', 'ov-concretar');   // lo que se escribe va justo debajo del grupo donde se ha tocado
    const rotulo = t('h3', 'ov-estados-t', 'Y cómo estás'), estados = t('div', 'ov-chips ov-estados');
    rotulo.id = 'ovEstadosT'; estados.setAttribute('role', 'group'); estados.setAttribute('aria-labelledby', rotulo.id);
    const botones = {};   // clave del tema → su botón, esté en el grupo que esté
    const det = detalleOrar(), lineasEstados = t('div', 'ov-concretar');
    // Al entrar se olvida lo escrito en temas sin elegir: al pulsarlos, la línea empieza vacía.
    // Se hace aquí y no al desmarcar, para que un toque sin querer no borre lo que se acaba de escribir
    Object.keys(det).forEach(k => { if (!sel.has(k)) delete det[k]; });
    guardar('pl-orar-detalle', det);
    // Si quieres, concreta cada cosa en una línea: volverá en «Rezo por» y al cerrar el día
    const pintaConcretar = () => {
      alt.hidden = sel.size > 0;   // con algo elegido, «Nada en especial» lo borraría todo
      [[TEMAS_ORAR, lineas], [ESTADOS_ORAR, lineasEstados]].forEach(([grupo, donde]) => {
        donde.innerHTML = '';
        // «Con necesidad de perdón» no pide escribir nada, por delicadeza. Si ya había algo escrito, se ve para poder borrarlo
        grupo.map(x => x[0]).filter(k => sel.has(k) && (k !== 'perdon' || det[k])).forEach(k => donde.append(lineaConcretar(k, det)));
      });
      const primera = [lineas, lineasEstados].find(d => d.firstChild);   // se dice una vez, no en cada grupo
      if (primera) primera.append(elx('p', 'ov-mute izq peq', 'Escribe solo si quieres. Se guarda en tu móvil y nadie más lo ve.'));
    };
    const opcion = donde => ([k, nom]) => {
      const b = elx('button', null, nom); b.setAttribute('aria-pressed', sel.has(k));
      b.addEventListener('click', () => { sel.has(k) ? sel.delete(k) : sel.add(k); b.setAttribute('aria-pressed', sel.has(k)); marcarTemasHoy([...sel]); pintaConcretar(); repintarAyer.forEach(f => f()); if (sel.has(k)) verLinea(c, k); });
      donde.append(b); botones[k] = b;
    };
    TEMAS_ORAR.forEach(opcion(box)); ESTADOS_ORAR.forEach(opcion(estados));
    alt.textContent = 'Nada en especial';
    alt.onclick = () => { marcarTemasHoy([]); paso(orar.i + 1); };
    pintaConcretar();
    // Lo de la última oración: «Sigue» lo vuelve a marcar hoy; «Dar gracias» lo convierte en agradecimiento
    const refrescar = () => { Object.entries(botones).forEach(([k, b]) => b.setAttribute('aria-pressed', sel.has(k))); marcarTemasHoy([...sel]); guardar('pl-orar-detalle', det); pintaConcretar(); };
    const graciasDe = () => (det.gracias || '').split(' · ').filter(Boolean);
    const ayer = loDeAyer(orar.iso); repintarAyer.length = 0;
    if (ayer.length) {
      // Puede ser de hace hasta siete días: «Ayer» solo se dice si fue ayer
      const deAyer = ((diasOrados()[isoMas(orar.iso, -1)] || {}).temas || []).length > 0;
      ayerBox.append(elx('h3', 'k', (deAyer ? 'Ayer' : 'La última vez') + ' pusiste en sus manos'));
      ayer.forEach(({ k, det: dtx }) => {
        const texto = dtx || nombreTema(k), fila = elx('div', 'ov-ayer-fila');
        const pinta = () => {
          fila.innerHTML = '';
          const estado = graciasDe().includes(texto) && sel.has('gracias') ? 'gracias' : sel.has(k) && (!dtx || det[k]) ? 'sigue' : '';   // con la línea vacía, «Sigue» aún puede traer lo de ayer
          fila.classList.toggle('dorada', estado === 'gracias');
          fila.append(elx('p', null, (estado === 'gracias' ? 'Dar gracias' : nombreTema(k)) + (dtx ? ' · ' + dtx : '')));
          const bs = elx('div', 'ov-ayer-bs'); fila.append(bs);
          if (!estado) {
            const si = elx('button', 'ov-ayer-sigue', 'Sigue'), gr = elx('button', 'ov-ayer-gracias', 'Dar gracias');
            si.addEventListener('click', () => { sel.add(k); if (dtx && !det[k]) det[k] = dtx; refrescar(); pinta(); });
            gr.addEventListener('click', () => { sel.add('gracias'); det.gracias = [...graciasDe(), texto].join(' · '); refrescar(); pinta(); animarGracias(fila); });
            bs.append(si, gr);
          } else {
            bs.append(elx('span', null, estado === 'gracias' ? 'Das gracias por esto hoy' : 'Lo sigues llevando hoy'));
            const c = elx('button', 'link ov-ayer-cambiar', 'Cambiar');
            c.addEventListener('click', () => {
              if (estado === 'gracias') { det.gracias = graciasDe().filter(x => x !== texto).join(' · '); if (!det.gracias) sel.delete('gracias'); }
              else { sel.delete(k); if (det[k] === dtx) delete det[k]; }
              refrescar(); pinta();
            });
            bs.append(c);
          }
        };
        pinta(); ayerBox.append(fila); repintarAyer.push(pinta);
      });
    }
    sig.textContent = 'Seguir';
  } else if (p === 'palabra') {
    if (!orar.t0) orar.t0 = Date.now();   // aquí empieza a contar el tiempo elegido
    const entero = orar.ev && (orar.solo || orar.min >= 5);   // el Evangelio, lo primero: la frase va marcada dentro
    if (med.sinCargar && !soloEvangelio()) t('p', 'ov-mute peq ov-aviso', 'No se ha podido cargar la meditación. Puedes orar con la Palabra.');
    t('p', 'ov-ev' + (entero ? ' ov-ev-menor' : ''), `«${med.frase}»`); t('p', 'ov-ref', med.cita || '');
    c.classList.toggle('ov-primero', !!entero);
    pasoEvangelio(c, med.frase);
    sig.textContent = orar.solo ? 'Seguir' : 'Meditar';
    if (med.ia) {   // se elige aquí, solo para esta oración; «siempre» está en Ajustes
      const solo = !orar.solo;
      alt.textContent = solo ? 'Sin meditación' : 'Con meditación'; alt.hidden = false; alt.classList.add('ov-elige');
      esperarToque(alt);   // está donde «Nada en especial»: un toque doble allí no puede elegir aquí
      alt.onclick = () => {
        const leido = orar.evAbierto; orar.solo = solo; orar.pasos = pasosOrar(solo);
        if (solo) orar.evAbierto = true;
        orar.aviso = `${solo ? 'Sin' : 'Con'} meditación, ${solo === soloEvangelio() ? 'como siempre' : 'solo esta vez'}.`;
        paso(orar.pasos.indexOf(!solo ? 'meditar' : leido || !orar.ev ? 'hoy' : 'palabra'));   // en 2 minutos, primero se abre el Evangelio
      };
    }
  } else if (p === 'meditar') {
    const ps = med.meditacion.slice(0, PARRAFOS[orar.min] || 3);
    botonOir(c, ps); c.lastChild.classList.add('arriba');
    ps.forEach((x, k) => { const e = t('p', 'ov-med', x); e.style.animationDelay = (k * 0.6) + 's'; });
    // Lo que llevas en el corazón, a la luz de la Palabra. Va aquí para que la pantalla del silencio quede limpia
    const temas = med.temas || TEMA_GENERICO;
    temasDeHoy().forEach(k => {
      const nom = (TODO_ORAR.find(x => x[0] === k) || [])[1]; const txt = temas[k] || TEMA_GENERICO[k]; if (!nom || !txt) return;
      const dt = guardado('pl-orar-detalle', {})[k]; const f = t('div', 'ov-tema'); f.append(elx('h3', 'k', 'Lo que llevas · ' + nom), ...(dt ? [elx('p', 'ov-tema-det', dt)] : []), elx('p', null, txt));
    });
    if (med.ia) {   // una sola línea, al final, que abre la página que lo explica (A131)
      const b = t('button', 'ov-ia', 'Hecho con ayuda de inteligencia artificial. '); b.type = 'button';
      b.append(elx('span', null, 'Saber más')); b.addEventListener('click', abrirUsoIA);
    }
    sig.textContent = 'Seguir';
  } else if (p === 'hoy') {
    if (orar.solo) {   // sin fuente en la pantalla: está en la página que explica cómo usamos la IA
      pantallaSilencio(c, `¿Qué me dice ${orar.ev ? 'este Evangelio' : 'esta Palabra'}? ¿Qué le digo yo al Señor?`, SILENCIO_SOLO[orar.min] || 120);
    } else pantallaSilencio(c, med.pregunta, SILENCIO[orar.min] || 60);
    sig.textContent = 'Seguir';
  } else if (p === 'rezo') {
    rezoPor(c);
    sig.textContent = 'Amén';
  } else if (p === 'final') {
    contar('orar-terminada');
    marcarOrado(orar.iso, orar.min);
    tarjetaAlegria(c);
    if (orar.solo) t('p', 'ov-amen ov-padre', ORACIONES.padrenuestro); else t('p', 'ov-amen', med.oracion);
    const bs = t('div', 'ov-btns');
    const a = elx('button', 'ov-prim', 'Volver a mi día, en paz'); a.addEventListener('click', () => cerrarOrar());
    const g = typeof botonGuardar === 'function' ? botonGuardar('p:' + orar.iso, () => itemPalabra(orar.iso, orar.solo), 'esta palabra', true) : '';
    // Con Evangelio se pregunta qué se envía (T116): quien toca aquí suele esperar el Evangelio, no solo la frase
    const w = elx(orar.ev ? 'button' : 'a', 'ov-sec', 'Compartir por WhatsApp');
    if (orar.ev) { w.type = 'button'; w.addEventListener('click', abrirQueCompartir); }
    else { w.href = enlaceWa(textoFrase(med)); w.target = '_blank'; w.rel = 'noopener'; }
    if (orar.solo) { bs.append(g, w); botonFijo(sig, 'Volver a mi día, en paz', () => cerrarOrar()); }   // el Padrenuestro es largo: el botón, siempre a la vista
    else { bs.append(a, g, w); sig.hidden = true; }
  } else if (p === 'noche') {
    t('h2', 'ov-preg', (!orar.solo && med.noche) || '¿Dónde has visto hoy a Dios?');
    const hoyR = diasOrados()[orar.iso];
    if (hoyR && hoyR.temas && hoyR.temas.length) {
      const r = t('div', 'ov-tema'); r.append(elx('h3', 'k', 'Esta mañana pusiste en sus manos'));
      const ul = elx('ul', 'ov-recuerda');
      hoyR.temas.forEach(k => {
        const li = elx('li'); li.append(elx('span', null, nombreTema(k) + (hoyR.det && hoyR.det[k] ? ' · ' + hoyR.det[k] : ''))); ul.append(li);
        if (k === 'gracias') return;
        if ((hoyR.agradecido || []).includes(k)) { li.classList.add('dorada'); return; }
        const g = elx('button', 'ov-ayer-gracias', 'Dar gracias');
        g.addEventListener('click', () => {
          const d = diasOrados(), r = d[orar.iso]; if (!r) return;
          r.agradecido = [...new Set([...(r.agradecido || []), k])]; guardar('pl-orar', d);
          g.remove(); li.classList.add('dorada'); animarGracias(li);
        });
        li.append(g);
      });
      r.append(ul, elx('p', null, 'Da gracias por lo que ha ido bien y vuelve a dejarle lo que sigue pesando.'));
      silencio(c, 30, 'Quédate un momento en silencio.');
    } else silencio(c, 30, 'Da gracias por lo bueno de hoy y deja en sus manos lo que pesa.');
    sig.textContent = 'Seguir';
  } else if (p === 'perdon') {
    pedirPerdon(c, t, alt);
    sig.textContent = 'Seguir';
  } else if (p === 'buenasnoches') {
    const nc = nochesCerradas(); nc[orar.iso] = true; guardar('pl-orar-noche', nc);
    t('p', 'ov-amen', orar.solo ? 'A tus manos, Señor, encomiendo mi espíritu.' : 'En tus manos, Señor, pongo este día y a los que quiero. Dame una noche tranquila. Amén.');
    if (orar.solo) t('p', 'ov-mute peq', 'De la oración de la Iglesia para la noche.');
    const bs = t('div', 'ov-btns'); const a = elx('button', 'ov-prim', 'Buenas noches'); a.addEventListener('click', () => cerrarOrar()); bs.append(a);
    sig.hidden = true;
  }
  if (!orar.rosario && !orar.novena && !orar.noche) {
    if (p === 'final') dejarAMedias('orar'); else if (NOMBRE_PASO[p]) dejarAMedias('orar', { iso: orar.iso, min: orar.min, p, seg: segundosRezados(), ...(orar.solo ? { solo: true } : {}), ...(orar.finCerrado ? { fin: true } : {}) });
  }
  // Puntos discretos de avance y foco al principio del paso (para lectores de pantalla)
  const dots = $('#ovDots'); dots.innerHTML = '';
  orar.pasos.forEach((_, k) => dots.append(elx('i', k === orar.i ? 'on' : k < orar.i ? 'ya' : '')));
  if (!orar.enSilencio) $('#ovLive').textContent = ($('#ovPaso').textContent || '') + ' ' + (c.querySelector('h2,p') || {}).textContent;
  quedarseArriba(c);
  requestAnimationFrame(() => { const h = c.querySelector('h2,p'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } });
}

/* El paso empieza arriba. Si la app aún movía el anterior (llevaMov), el último trozo de ese movimiento puede llegar tarde y cortar la frase:
   entonces, durante un momento, se vuelve arriba, salvo que la persona toque algo. Si no se movía nada, no se toca: desharía lo que baje un lector de pantalla */
let llevaMov = -Infinity;
const suave = () => { if (menosMovimiento()) return 'auto'; llevaMov = performance.now(); return 'smooth'; };
function quedarseArriba(c) {
  const arriba = () => c.scrollTo({ top: 0, behavior: 'instant' });
  arriba(); requestAnimationFrame(arriba);
  if (performance.now() - llevaMov > 1000) return;
  llevaMov = -Infinity;
  const fin = new AbortController(), o = { signal: fin.signal, passive: true };
  c.addEventListener('scroll', () => { if (c.scrollTop) arriba(); }, o);
  ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(ev => document.addEventListener(ev, () => fin.abort(), { ...o, capture: true }));
  setTimeout(() => fin.abort(), 300);
}

/* Una línea para concretar un tema. Crece con lo escrito (lo hace el CSS con la copia de data-t), así que siempre se ve entero */
function lineaConcretar(k, det) {
  const f = elx('div', 'ov-linea'), l = elx('label', null, nombreTema(k)), caja = elx('div', 'ov-crece'), i = elx('textarea'), quedan = elx('span', 'ov-quedan');
  f.dataset.k = k; i.id = 'ovLinea-' + k; l.htmlFor = i.id; quedan.setAttribute('aria-live', 'polite');
  i.value = det[k] || ''; i.rows = 1; i.maxLength = MAX_CONCRETAR; i.autocomplete = 'off';
  i.setAttribute('enterkeyhint', 'done');
  const mide = () => {
    caja.dataset.t = i.value;
    const n = MAX_CONCRETAR - i.value.length;   // solo se avisa cuando queda poco
    quedan.textContent = n > 20 ? '' : n > 0 ? 'Queda poco sitio.' : 'Ya no cabe más.';
  };
  i.addEventListener('input', () => {
    if (/\n/.test(i.value)) i.value = i.value.replace(/\s*\n\s*/g, ' ');   // al pegar varias líneas, una sola frase
    det[k] = i.value.trim(); guardar('pl-orar-detalle', det); mide(); acercar(f);   // al crecer, no se mete bajo el velo
  });
  i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); i.blur(); } });   // «Intro» cierra el teclado
  mide(); caja.append(i); f.append(l);
  if (PREGUNTA_ORAR[k]) { const q = elx('p', 'ov-pregunta', PREGUNTA_ORAR[k]); q.id = i.id + '-q'; i.setAttribute('aria-describedby', q.id); f.append(q); }
  f.append(caja, quedan); return f;
}
/* Al elegir algo, su línea se acerca a la vista si ha quedado fuera. No se le da el foco: abriría el teclado sin pedirlo */
function verLinea(c, k) {
  const l = c.querySelector(`.ov-concretar [data-k="${k}"]`); if (!l) return;
  $('#ovLive').textContent = `Debajo puedes escribir, si quieres. ${PREGUNTA_ORAR[k] || ''}`;
  acercar(l);
}
function acercar(l) {
  const c = $('#ovC'), falta = l.getBoundingClientRect().bottom - (c.getBoundingClientRect().bottom - 30);   // 30: el velo de abajo
  if (falta > 0) c.scrollBy({ top: falta, behavior: suave() });
}

/* Al terminar, lo que has agradecido o te alegra, con tus palabras (boceto aprobado por Juan, 27 dic 2026).
   Si hoy no hay nada de eso no sale nada: nunca se señala lo que falta. Se queda aquí: no va en el mensaje de WhatsApp */
function tarjetaAlegria(c) {
  const temas = temasDeHoy(), det = detalleOrar(), hay = ['gracias', 'alegria'].filter(k => temas.includes(k));
  if (!hay.length) return;
  const caja = elx('div', 'ov-alegria'), dichas = hay.filter(k => det[k]);
  dichas.forEach(k => {
    caja.append(elx('h2', null, k === 'gracias' ? 'Hoy das gracias por' : 'Hoy te alegra'));
    det[k].split(' · ').filter(Boolean).forEach(x => caja.append(elx('p', 'ov-alegria-t', x)));   // lo agradecido de ayer llega unido con « · »
  });
  if (!dichas.length) caja.append(elx('h2', null, orar.solo ? 'Demos gracias al Señor, nuestro Dios.' : 'Gracias, Señor, por lo bueno de hoy'));
  if (!orar.solo) caja.append(elx('p', 'ov-alegria-c', 'Él se alegra contigo.'));
  c.append(caja);
}

/* ---------- compartir al terminar de orar (T116, boceto aprobado por Juan, 30 dic 2026) ----------
   Ningún mensaje lleva la dirección de la app (Juan, 27 dic). */
const REGALO = 'Hoy he rezado con esta palabra. Te la regalo.';
const textoFrase = med => `«${med.frase}» (${med.cita})\n\n${REGALO}`;
// La dedicatoria va al principio: al final de un texto largo, WhatsApp la esconde detrás de «Leer más»
function textoEvangelio(iso, ev) {
  const d = parseISO(iso);
  return [REGALO, '', ...lecturaTexto(ev, `*${ev.name}* · ${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`), 'Lecturas: Archidiócesis de Madrid'].join('\n');
}
function abrirQueCompartir() {
  const { ev, med, iso } = orar, d = parseISO(iso);
  // Se crea al abrirla y se quita al cerrarla: mientras se ora, todo lo demás de la página está inerte
  const g = elx('dialog', 'sheet oscura'); g.id = 'orarCompartir'; g.setAttribute('aria-labelledby', 'orarCompartirT');
  const caja = elx('div', 'sh-in'), cab = elx('div', 'sh-head'), h = elx('h2', null, '¿Qué quieres compartir?'), x = elx('button', 'x', '×');
  h.id = 'orarCompartirT'; h.tabIndex = -1; h.autofocus = true; x.type = 'button'; x.setAttribute('aria-label', 'Cerrar');
  cab.append(h, x);
  const opcion = (titulo, texto, mensaje) => {
    const a = elx('a', 'opt wa'), t = elx('span'); a.href = enlaceWa(mensaje); a.target = '_blank'; a.rel = 'noopener';
    t.append(elx('b', null, titulo), elx('small', null, texto)); a.append($('#optWa .ico').cloneNode(true), t);
    a.addEventListener('click', () => setTimeout(() => g.close()));   // al volver de WhatsApp espera la oración, no la hoja
    return a;
  };
  // Sin meditación preparada, la frase es el título de la lectura: entonces no se dice que sea del Evangelio
  const delEvangelio = med.ia && /^(Mateo|Marcos|Lucas|Juan) \d/.test(med.cita || '');
  const no = elx('button', 'btn', 'Ahora no'); no.type = 'button';
  [x, no].forEach(b => b.addEventListener('click', () => g.close()));
  caja.append(elx('div', 'sh-grab'), cab, elx('p', 'sh-sub', 'Se abrirá WhatsApp para que elijas a quién.'),
    opcion(iso === todayISO() ? 'El Evangelio de hoy' : `El Evangelio del ${d.getDate()} de ${MESES[d.getMonth()]}`, (ev.ref ? shortRef(ev.ref) + ', completo' : 'Completo'), textoEvangelio(iso, ev)),
    opcion(delEvangelio ? 'Solo una frase del Evangelio' : 'Solo una frase', `«${med.frase}» (${med.cita})`, textoFrase(med)), no);
  g.append(caja); g.addEventListener('close', () => g.remove());
  // Un doble toque en el botón caía en la opción que se abre justo debajo del dedo: medio segundo sin atender toques (Versiono)
  caja.style.pointerEvents = 'none'; setTimeout(() => { caja.style.pointerEvents = ''; }, 500);
  document.body.append(g); g.showModal();
}

/* La Palabra: la frase y, debajo, el Evangelio entero. En 5 y 10 minutos ya está abierto; en 2 lo abre un botón (A140).
   Si ese día no hay Evangelio cargado, queda solo la frase. */
function pasoEvangelio(c, frase) {
  const ev = orar.ev;
  // «Escuchar» lee lo que se ve en ese momento. Al oído, el libro sin los números de los versículos.
  botonOir(c, () => [frase, ...(ev && orar.evAbierto ? [ev.ref.replace(/\s+\d+\s*,.*$/, '') + '.', ...ev.body].flatMap(trozosVoz) : [])]);
  if (!ev) return;
  const mostrar = () => {
    const box = elx('div', 'ov-evangelio'), h = elx('h2', null, ev.ref); box.append(h);
    let resaltada = false;
    ev.body.forEach(txt => {
      const p = elx('p'), i = resaltada ? -1 : buscarFrase(txt, frase);
      if (i < 0) p.textContent = txt;
      else { resaltada = true; p.append(txt.slice(0, i), elx('mark', null, txt.slice(i, i + frase.length)), txt.slice(i + frase.length)); }
      box.append(p);
    });
    c.append(box); return h;
  };
  if (orar.evAbierto) { mostrar(); return; }
  const b = elx('button', 'ov-leer', 'Leer el Evangelio entero');
  b.addEventListener('click', () => {
    pararVoz(); orar.evAbierto = true; b.remove();   // queda abierto si se vuelve atrás a releerlo
    const h = mostrar(); h.tabIndex = -1; h.focus({ preventScroll: true });
    h.scrollIntoView({ block: 'start', behavior: suave() });
  });
  c.append(b);
}
/* Dónde está la frase, palabra por palabra, en un párrafo (-1 si no está). Solo se admite que cambie la mayúscula inicial. */
function buscarFrase(txt, frase) {
  const i = txt.indexOf(frase);
  return i >= 0 ? i : txt.indexOf(frase[0].toLowerCase() + frase.slice(1));
}
/* Los párrafos muy largos se leen por partes: algunas voces del móvil se cortan con textos largos */
function trozosVoz(txt) {
  const out = [];
  while (txt.length > 1800) { let k = txt.lastIndexOf('. ', 1800); if (k < 400) k = 1800; out.push(txt.slice(0, k + 1)); txt = txt.slice(k + 1).trim(); }
  return [...out, txt];
}

/* Una pantalla solo para el silencio: la pregunta, una luz y un aro que se completa en `seg` segundos.
   Al terminar no avanza sola: ofrece «Quedarme más» (otro silencio igual) junto a «Seguir», que está siempre.
   Se puede usar desde cualquier paso de la oración: pantallaSilencio(c, pregunta, segundos). */
function pantallaSilencio(c, pregunta, seg) {
  const h = elx('h2', 'ov-preg sil-preg', pregunta), sil = elx('div', 'sil'), txt = elx('p', 'sil-txt'), mas = $('#ovAlt');
  sil.setAttribute('aria-hidden', 'true'); sil.append(elx('span', 'sil-aro'), elx('span', 'sil-luz'));
  c.classList.add('ov-silencio'); c.append(h, sil, txt);
  orar.enSilencio = true; $('#ovFin').hidden = true;
  const dicho = seg < 60 ? `${seg} segundos` : seg === 60 ? '1 minuto' : `${seg / 60} minutos`;
  const empezar = () => {
    const t0 = Date.now();
    mas.hidden = true; sil.classList.remove('fin');
    txt.textContent = orar.solo ? 'Quédate en silencio con Él. No hace falta encontrar palabras.' : 'Quédate en silencio con esta pregunta.';
    $('#ovLive').textContent = `Empieza el silencio: ${dicho}.`;   // al lector de pantalla, solo el principio y el final
    const pinta = () => {
      const f = Math.min(1, (Date.now() - t0) / (seg * 1000)); sil.style.setProperty('--f', f);
      if (f < 1) return;
      clearInterval(orar.sil); sil.classList.add('fin'); mas.hidden = false;
      txt.textContent = 'Cuando quieras, sigue.';
      $('#ovLive').textContent = 'Ha terminado el silencio. Cuando quieras, sigue.';
    };
    clearInterval(orar.sil); orar.sil = setInterval(pinta, 250); pinta();
  };
  mas.textContent = 'Quedarme más';
  mas.onclick = () => { empezar(); h.focus({ preventScroll: true }); };   // el botón desaparece: el foco vuelve a la pregunta
  empezar();
}

/* Pedir perdón, al cerrar el día. Textos aprobados por el párroco: no se cambia ni una palabra.
   Aquí no se guarda, no se cuenta y no se envía nada, ni siquiera si se ha saltado: es solo entre cada uno y Dios. */
function pedirPerdon(c, t, alt) {
  t('h2', 'ov-preg', '¿Hay algo de hoy por lo que quieras pedir perdón?');
  const misericordia = elx('p', 'ov-misericordia espera', 'Dios es rico en misericordia y sale a tu encuentro. Si algo te pesa de verdad, te espera en el sacramento de la Reconciliación.');
  // Sale al terminar el silencio o con el primer «Seguir»: nadie se va sin leerlo. El segundo «Seguir» ya pasa a buenas noches.
  const mostrar = () => {
    if (!orar.alSeguir) return;
    orar.alSeguir = null;
    misericordia.classList.remove('espera');
    $('#ovLive').textContent = misericordia.textContent;   // el lector de pantalla lo dice sin mover el foco
    misericordia.scrollIntoView({ block: 'end', behavior: suave() });   // con letra grande queda abajo
  };
  silencio(c, 30, 'Díselo a Dios con tus palabras. No hace falta escribirlo.', mostrar);
  t('p', 'ov-jesus', 'Señor Jesús, Hijo de Dios, ten compasión de mí, que soy pecador.');
  c.append(misericordia);
  orar.alSeguir = mostrar;
  alt.hidden = false; alt.textContent = 'Hoy no';
  alt.onclick = () => paso(orar.i + 1);
}

/* Silencio sugerido: un aro que se completa despacio. No obliga: «Seguir» está siempre disponible.
   `alTerminar` (opcional) se llama una vez, cuando el aro se completa. */
function silencio(c, seg, txt, alTerminar) {
  const box = elx('div', 'ov-sil'), aro = elx('span', 'ov-aro'); box.append(aro, elx('span', null, txt)); c.append(box);
  const t0 = Date.now();
  const pinta = () => { const f = Math.min(1, (Date.now() - t0) / (seg * 1000)); aro.style.setProperty('--f', f); if (f >= 1) { clearInterval(orar.sil); box.classList.add('fin'); if (alTerminar) alTerminar(); } };
  pinta(); orar.sil = setInterval(pinta, 250);
}

/* «Rezo por»: personas y motivos, guardados solo en este móvil */
function rezoPor(c) {
  c.append(elx('h2', 'ov-preg', 'Pon en sus manos lo que llevas y a quienes llevas contigo.'));
  const temas = temasDeHoy(), det = detalleOrar();
  if (temas.length) {
    const box = elx('div', 'ov-peticiones'); box.append(elx('h3', 'k', 'Lo que llevas hoy'));
    const agradece = k => k === 'gracias' || k === 'alegria';   // dar gracias no es pedir (Textio)
    const orden = orar.solo ? [...temas.filter(agradece), ...temas.filter(k => !agradece(k))] : temas;
    orden.forEach((k, i) => {
      const d = elx('div', 'ov-peticion'), h = elx('b', null, nombreTema(k));
      if (det[k]) h.append(elx('span', null, ' · ' + det[k]));
      d.append(h); if (!orar.solo) d.append(elx('p', null, PETICION[k] || '')); box.append(d);
      if (orar.solo && (i === orden.length - 1 || agradece(orden[i + 1]) !== agradece(k))) box.append(elx('p', 'ov-rogamos', agradece(k) ? 'Te damos gracias, Señor.' : 'Te rogamos, óyenos.'));
    });
    c.append(box, elx('h3', 'k ov-personas', 'Y por tus intenciones'));
  }
  const ul = elx('ul', 'ov-lista'); c.append(ul);
  // Al quitar una, en su mismo sitio queda «Deshacer» hasta el siguiente cambio: no hay que darse prisa
  const pinta = quitada => {
    ul.innerHTML = '';
    const lista = pidoPor();
    const hueco = () => {
      const li = elx('li', 'ov-quitada'), b = elx('button', 'ov-deshacer', 'Deshacer'); b.type = 'button';
      b.setAttribute('aria-label', `Deshacer: volver a poner ${quitada.n}`);
      b.addEventListener('click', () => {
        guardarIntenciones(quitada.antes); quitada.volver(); pinta(); $('#ovLive').textContent = 'Vuelve a estar en la lista.';
        ul.querySelectorAll('.ov-quitar')[quitada.k]?.focus({ preventScroll: true });
      });
      li.append(elx('span', null, `Has quitado «${quitada.n}».`), b); ul.append(li);
      b.focus({ preventScroll: true }); $('#ovLive').textContent = `Has quitado «${quitada.n}».`;
    };
    lista.forEach((p, k) => {
      if (quitada && quitada.k === k) hueco();
      const li = elx('li'), tx = elx('div'); tx.append(elx('b', null, p.n)); if (p.m) tx.append(elx('small', null, p.m));
      const x = elx('button', 'ov-quitar', '×'); x.setAttribute('aria-label', `Quitar de la lista: ${p.n}`);
      x.addEventListener('click', () => { const antes = misIntenciones(); quitarIntencion(claveIntencion(p)); pinta({ n: p.n, k, antes, volver: inSoltar(p) }); });
      li.append(tx, x); ul.append(li);
    });
    if (quitada && quitada.k >= lista.length) hueco();
    if (!lista.length && !quitada) ul.append(elx('li', 'ov-vacio', 'Escribe lo que quieras pedir: la salud de un enfermo, el trabajo de un amigo, tener más paciencia.'));
  };
  pinta();
  const f = elx('form', 'ov-add'); f.setAttribute('aria-label', 'Añadir una intención');
  const n = elx('input'); n.placeholder = 'Pido por… la salud de Pepa'; n.maxLength = MAX_INTENCION; n.setAttribute('aria-label', 'Pido por'); n.autocomplete = 'off'; n.setAttribute('autocapitalize', 'none');
  const b = elx('button', null, 'Añadir'); b.type = 'submit';
  // Lo escrito sin añadir no se pierde al salir: se guarda como en «Mis intenciones» (intenciones-ui.js), aparte (T112)
  const medias = inBorradores().rezo, sigue = elx('p', 'ov-mute izq peq ov-sigue', 'Aquí sigue lo que estabas escribiendo.');
  if (medias) n.value = medias.texto; sigue.hidden = !medias;
  n.addEventListener('input', () => { if (!n.value.trim()) sigue.hidden = true; inApuntar('rezo', n.value.trim() ? { texto: n.value, cuando: Date.now() } : null); });
  f.append(n, b); c.append(sigue, f, elx('p', 'ov-mute izq peq', 'Esta lista solo se guarda en tu móvil. Nadie más la ve.'));
  f.addEventListener('submit', e => { e.preventDefault(); if (!fraseIntencion(n.value)) { n.focus(); return; } if (!anadirIntencion(n.value)) { msg('Ya la tienes en la lista.', true); return; } contar('intencion-nueva'); n.value = ''; inApuntar('rezo', null); sigue.hidden = true; pinta(); n.focus(); });
  // «Amén» sin tocar «Añadir»: lo escrito también entra en la lista, y se dice en el paso siguiente (T135)
  orar.alSeguir = () => {
    const frase = fraseIntencion(n.value);
    if (frase) {
      if (anadirIntencion(n.value)) { contar('intencion-nueva'); orar.aviso = `«${frase}» queda en tus intenciones.`; }
      inApuntar('rezo', null);
    }
    paso(orar.i + 1);
  };
}

/* Escuchar el paso en voz alta, con la voz del móvil. `leer`: los textos, o una función que los da al tocar */
function botonOir(c, leer) {
  if (!('speechSynthesis' in window)) return;
  const b = elx('button', 'ov-oir'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span>Escuchar</span>';
  b.addEventListener('click', () => {
    if (b.classList.contains('on')) { pararVoz(); return; }
    pararVoz(); b.classList.add('on'); b.querySelector('span').textContent = 'Parar';
    let i = 0; const v = webVoice(), textos = typeof leer === 'function' ? leer() : leer;
    const sig = () => {
      if (!b.classList.contains('on')) return;
      if (i >= textos.length) { b.classList.remove('on'); b.querySelector('span').textContent = 'Escuchar'; return; }
      const u = new SpeechSynthesisUtterance(textos[i++]); u.lang = 'es-ES'; if (v) u.voice = v; u.rate = 0.9;
      u.onend = () => setTimeout(sig, 700); u.onerror = () => { b.classList.remove('on'); b.querySelector('span').textContent = 'Escuchar'; };
      speechSynthesis.speak(u);
    };
    setTimeout(sig, speechSynthesis.speaking ? 250 : 0);
  });
  c.append(b);
}
/* «Cómo usamos la inteligencia artificial»: se abre encima de la oración sin tocar el paso, así que al volver
   todo sigue igual (la vela, lo escrito y por dónde se iba leyendo), y el foco vuelve solo a donde estaba. */
function abrirUsoIA() {
  const d = $('#usoIA'); if (d.open) return;
  pararVoz();
  d.inert = false;   // mientras se ora, todo lo demás de la página está inerte: esta hoja no puede estarlo
  $('#usoSoloCuando').hidden = true;   // sale solo al cambiarlo durante la oración
  d.showModal(); d.scrollTop = 0;
}
document.querySelectorAll('[data-solo]').forEach(b => b.addEventListener('click', () => { guardar('pl-orar-solo', b.dataset.solo === 'si'); pintaSolo(); $('#usoSoloCuando').hidden = $('#orar').hidden; const d = diaVisto(); if (d && $('#orar').hidden) pintarOrarHome(d, d.masses[state.mass] || d.masses[0]); }));
function pintaSolo() {
  const s = soloEvangelio();
  document.querySelectorAll('[data-solo]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.solo === 'si') === s)));
  document.querySelectorAll('.solo-nota').forEach(n => { n.textContent = s ? 'El Evangelio entero, más silencio y oraciones de la Iglesia. Las frases cortas que te guían son de la app. El Rosario y las novenas no cambian.' : 'Después de la Palabra, una meditación hecha con ayuda de inteligencia artificial.'; });
}
pintaSolo();
$('#verUsoIA').addEventListener('click', abrirUsoIA);
['#usoIAX', '#usoIAVolver'].forEach(s => $(s).addEventListener('click', () => { sinDobleToque(); $('#usoIA').close(); }));

/* Al cerrar una pantalla, lo que había debajo queda justo bajo el dedo: durante un momento no se atienden más toques,
   para que uno doble no pulse la × de la oración, «Seguir» o la barra de abajo. El teclado (detail 0) no se frena. */
function sinDobleToque() {
  const freno = e => { if (e.detail) { e.preventDefault(); e.stopImmediatePropagation(); } };
  addEventListener('click', freno, true);
  setTimeout(() => removeEventListener('click', freno, true), 600);
}

function pararVoz() {
  if (audio.state !== 'idle') stopReading();   // las lecturas en voz alta se callan del todo: solo cortarlas las hacía volver a empezar el párrafo (T114)
  document.querySelectorAll('.ov-oir.on').forEach(b => { b.classList.remove('on'); b.querySelector('span').textContent = 'Escuchar'; });
  try { if ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending)) hush(); } catch {}
}

$('#ovSig').addEventListener('click', () => orar.alSeguir ? orar.alSeguir() : paso(orar.i + 1));   // un paso puede tener algo que mostrar antes de seguir
$('#ovAtras').addEventListener('click', () => paso(orar.i - 1));
$('#ovX').addEventListener('click', () => cerrarOrar());
// A− y A+ también dentro de la oración: mismo ajuste que en las lecturas
$('#ovFsDown').addEventListener('click', () => $('#fsDown').click());
$('#ovFsUp').addEventListener('click', () => $('#fsUp').click());
$('#ovFin').addEventListener('click', () => { $('#ovFin').hidden = true; orar.finCerrado = true;   // cerrado, no vuelve a salir en esta oración, tampoco al seguirla después (T86)
  const m = aMedias('orar'); if (m) dejarAMedias('orar', { ...m, fin: true });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#orar').hidden && !$('#orarCompartir') && !$('#usoIA').open) cerrarOrar(); });   // con la hoja abierta, Escape cierra solo la hoja
