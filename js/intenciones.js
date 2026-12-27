/* intenciones.js — «Mis intenciones»: las personas y motivos por los que se reza, lo que se lleva hoy
   y cómo se ofrece el Rosario. Solo datos y cálculos; las pantallas están en intenciones-ui.js.
   Todo se guarda solo en este móvil. La lista sigue en 'pl-rezo' ([{n, m, g?}], g = día del agradecimiento),
   así las copias de seguridad antiguas valen tal cual.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const DIAS_GRACIAS = 30;   // lo agradecido se borra solo pasado un mes

// Días entre dos fechas ISO (b - a)
const diasEntre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const isoMas = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// Misma persona y motivo aunque cambien mayúsculas, tildes o espacios
const normaTexto = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const claveIntencion = i => normaTexto(i.n) + '|' + normaTexto(i.m);
// Una intención es una frase libre: «la salud de Pepa», «tener más paciencia» (Juan, 26 dic 2026). Va en «n».
// «m» es el motivo aparte que tenían las de antes, y el texto de las que se traen de La capilla: se conserva y se lee.
const MAX_INTENCION = 160, MAX_MOTIVO = 100;
// Sin el «por» del principio, que ya lo pone la pantalla («Pido por la abuela»)
const fraseIntencion = t => String(t || '').replace(/\s+/g, ' ').trim().replace(/^por\s+(?=\S)/i, '').slice(0, MAX_INTENCION).trim();
function misIntenciones() {
  const crudo = guardado('pl-rezo', []), hoy = todayISO();
  const lista = (Array.isArray(crudo) ? crudo : []).filter(i => i && typeof i.n === 'string' && i.n.trim()).map(i => {
    const x = { n: i.n.trim().slice(0, MAX_INTENCION), m: typeof i.m === 'string' ? i.m.trim().slice(0, MAX_MOTIVO) : '' };
    if (typeof i.g === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(i.g)) x.g = i.g;
    // p y av: de cuando se avisaba desde aquí con «Te tengo presente» (hasta el 26 dic 2026). Se conservan, pero ya no se ven
    if (Number.isInteger(i.p) && i.p > 0) x.p = i.p;   // por quién de La capilla es
    if (x.p && i.av === 1) x.av = 1;                  // y ya se le dijo «te tengo presente»
    return x;
  }).filter(i => !i.g || diasEntre(i.g, hoy) <= DIAS_GRACIAS)
    // Las repetidas que pudo haber antes (Luis y luís) cuentan una vez
    .filter((i, k, l) => l.findIndex(x => !!x.g === !!i.g && claveIntencion(x) === claveIntencion(i)) === k);
  if (JSON.stringify(lista) !== JSON.stringify(crudo)) guardar('pl-rezo', lista);
  return lista;
}
const guardarIntenciones = l => guardar('pl-rezo', l);
const pidoPor = () => misIntenciones().filter(i => !i.g);
const doyGracias = () => misIntenciones().filter(i => i.g);

// gracias: va directa a «Doy gracias por», sin haberla pedido antes
function anadirIntencion(texto, gracias = false) {
  const nueva = { n: fraseIntencion(texto), m: '' };
  if (!nueva.n) return false;
  const l = misIntenciones();
  if (l.some(i => !!i.g === gracias && claveIntencion(i) === claveIntencion(nueva))) return false;
  if (gracias) nueva.g = todayISO();
  l.unshift(nueva); guardarIntenciones(l); return true;   // la última, arriba: se ve que se ha guardado
}
function agradecerIntencion(clave) {
  const l = misIntenciones(), i = l.find(x => !x.g && claveIntencion(x) === clave);
  if (!i) return false;
  i.g = todayISO(); guardarIntenciones(l); return true;
}
// Corregir el texto, sin perder su sitio ni lo elegido para el Rosario. false: vacía, o ya hay otra igual
function cambiarIntencion(clave, texto, gracias = false) {
  const n = fraseIntencion(texto); if (!n) return false;
  const k = claveIntencion({ n, m: '' }), l = misIntenciones(), i = l.find(x => !!x.g === gracias && claveIntencion(x) === clave);
  if (!i || l.some(x => x !== i && !!x.g === gracias && claveIntencion(x) === k)) return false;
  i.n = n; i.m = ''; delete i.p; delete i.av; guardarIntenciones(l);
  if (k !== clave && !gracias) {
    const e = guardado('pl-rosario-elegidas', []), r = guardado('pl-rosario-reparto', {});
    if (Array.isArray(e) && e.includes(clave)) guardar('pl-rosario-elegidas', e.map(c => c === clave ? k : c));
    if (r && typeof r === 'object' && clave in r) { r[k] = r[clave]; delete r[clave]; guardar('pl-rosario-reparto', r); }
  }
  return true;
}
function quitarIntencion(clave, agradecida = false) {
  const l = misIntenciones(), k = l.findIndex(x => !!x.g === agradecida && claveIntencion(x) === clave);
  if (k >= 0) { l.splice(k, 1); guardarIntenciones(l); }
}

/* Lo que llevas hoy: los temas valen solo el día en que se marcaron. Durante una oración se pasa el día
   en que empezó (orar.diaTemas), para que la medianoche no borre lo elegido a mitad de rezar */
const diaOracion = () => (typeof orar === 'object' && orar.diaTemas) || todayISO();
function temasDeHoy(dia = diaOracion()) {
  if (guardado('pl-orar-temas-dia', '') !== dia) {
    guardar('pl-orar-temas', []); guardar('pl-orar-temas-dia', dia);
    guardar('pl-orar-detalle', {});   // lo escrito ayer no pasa a hoy: queda en el registro del día y vuelve solo con «Sigue»
  }
  const t = guardado('pl-orar-temas', []);
  return Array.isArray(t) ? t : [];
}
function marcarTemasHoy(temas, dia = diaOracion()) { guardar('pl-orar-temas', temas); guardar('pl-orar-temas-dia', dia); }
// Lo escrito para concretar cada tema, aunque lo guardado esté roto
const detalleOrar = () => { const x = guardado('pl-orar-detalle', {}); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; };

// Lo de la última oración de los 7 días anteriores, sin lo que ya era dar gracias
function loDeAyer(hoyISO) {
  const d = guardado('pl-orar', {});
  for (let k = 1; k <= 7; k++) {
    const r = d[isoMas(hoyISO, -k)];
    if (r && Array.isArray(r.temas) && r.temas.length) {
      const ya = Array.isArray(r.agradecido) ? r.agradecido : [];
      return r.temas.filter(t => t !== 'gracias' && !ya.includes(t)).map(t => ({ k: t, det: (r.det && r.det[t]) || '' }));
    }
  }
  return [];
}

/* Rosario: una petición fija por misterio para los que lo rezan (revisadas por Juan el 10 dic 2026) */
const PETICIONES_ROSARIO = {
  gozosos: [
    'Que, como María, sepamos decir «sí» a lo que Dios nos pida, aunque no lo entendamos todo.',
    'Que llevemos alegría a quien nos necesita y sepamos acompañar sin esperar nada a cambio.',
    'Que hagamos sitio a Jesús en nuestra vida y lo reconozcamos en lo pequeño y lo sencillo.',
    'Que pongamos en manos de Dios lo que somos y lo que más queremos.',
    'Que, cuando sintamos a Dios lejos, no dejemos de buscarlo: Él siempre se deja encontrar.'],
  luminosos: [
    'Que recordemos que somos hijos amados de Dios y vivamos con esa confianza.',
    'Que, como María, sepamos llevar a Jesús lo que nos falta y esperar de Él lo mejor.',
    'Que nuestro corazón se abra a la Palabra y se convierta un poco más cada día.',
    'Que en los días oscuros no perdamos de vista la luz de Cristo.',
    'Que en la Eucaristía encontremos la fuerza para cada día.'],
  dolorosos: [
    'Que en la angustia sepamos rezar como Jesús y confiar en el Padre.',
    'Que no nos falte fuerza en el dolor y sepamos aliviar el de los demás.',
    'Que soportemos con paciencia la incomprensión y no devolvamos mal por mal.',
    'Que llevemos nuestra cruz de cada día sin desanimarnos y, como el Cireneo, ayudemos a otros con la suya.',
    'Que nunca dudemos del amor de Dios, que nos ha amado hasta el extremo.'],
  gloriosos: [
    'Que la alegría de Cristo resucitado venza nuestros miedos y tristezas.',
    'Que vivamos con los pies en la tierra y el corazón puesto en el cielo.',
    'Que el Espíritu Santo nos dé valor para vivir y compartir nuestra fe.',
    'Que María nos acompañe en el camino y nos ayude a llegar a la casa del Padre.',
    'Que confiemos en la intercesión de María, Madre y Reina, en todo lo que vivimos.'],
};
const ROTULO_PETICION = 'Por los que rezamos este Rosario';

// Intenciones que se pueden ofrecer: lo de hoy y la lista «Pido por»
function todasParaRosario() {
  const det = detalleOrar();
  const hoy = temasDeHoy().filter(k => typeof nombreTema === 'function').map(k => {
    const e = ESTADO_ROSARIO[k], d = det[k] ? ' · ' + det[k] : '';
    return { clave: 't:' + k, texto: (e ? 'Mi ' + e : nombreTema(k)) + d, frase: (e ? 'tu ' + e : nombreTema(k)) + d };   // frase: dentro de «Lo ofreces por…»
  });
  return [...hoy, ...pidoPor().map(i => ({ clave: claveIntencion(i), texto: i.n + (i.m ? ' · ' + i.m : '') }))];
}
function itemsRosario(modo, elegidas = []) {
  if (modo === 'nos') return [];
  const todas = todasParaRosario();
  return modo === 'algunas' ? todas.filter(i => elegidas.includes(i.clave)) : todas;
}

// Reparto sin repetir: primero lo que eligió la persona; el resto, en orden, al misterio que menos lleva
function repartoRosario(items, guardadoR = {}) {
  const r = [[], [], [], [], []], g = guardadoR && typeof guardadoR === 'object' ? guardadoR : {};
  const libres = [];
  items.forEach(i => {
    const m = g[i.clave];
    if (Number.isInteger(m) && m >= 0 && m <= 4) r[m].push(i.clave); else libres.push(i.clave);
  });
  libres.forEach(c => {
    let min = 0; for (let k = 1; k < 5; k++) if (r[k].length < r[min].length) min = k;
    r[min].push(c);
  });
  // Con más de cinco, que cada misterio lleve un grupo seguido (como se apuntaron)
  if (!items.some(i => i.clave in g) && items.length > 5) {
    const t = items.map(i => i.clave), out = [];
    let p = 0; for (let k = 0; k < 5; k++) { const n = Math.ceil((t.length - p) / (5 - k)); out.push(t.slice(p, p + n)); p += n; }
    return out;
  }
  return r;
}
