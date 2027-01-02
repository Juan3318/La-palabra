/* ---------- una «Intención nueva» en un Rosario o una novena (T154; Juan, 2 ene 2027, A158 y A159) ----------
   Lo ya visto se guarda solo en este móvil (pl-int-vistos): { "ros:7": { v, a } }.
   - v: desde cuándo son «recién llegadas» las intenciones de los demás. Se manda al servidor, que contesta solo sí o no.
   - a: cuándo se vieron por primera vez las que hay; pasada una hora, al volver, pasa a ser la nueva v.
   - c: cuándo se abrió por última vez. Lo anterior ya no cuenta en «Lo nuevo» ni en el número (Versiono).
   El servidor contesta por horas en punto: solo marca lo escrito hasta la hora en punto anterior a hace 20 minutos.
   Por eso v y c guardan ese mismo borde, y no la hora del reloj: lo escrito después se marcará a la vuelta (Versiono).
   La etiqueta dice «Intención nueva» (Juan, 2 ene 2027: «Recién llegada» podía leerse como si fuera la persona).
   La marca no se quita al abrir: se queda hasta que vuelves, pasada al menos una hora de verla (Sesento: «si entro sin gafas, la pierdo»).
   Sin nada guardado (un Rosario que no se ha abierto en este móvil), nada sale marcado, salvo si se llega desde el aviso.
   Lo escrito en la última hora antes de abrir puede salir marcado una vez más al volver: es el precio de no perder ninguna
   sin dar la hora exacta (Versiono). */
// INT_SIN_NADA: lo que puede contar un aviso, noche incluida (de 22:00 a 8:00), más las 3 horas entre avisos (Versiono).
const INT_CLAVE = 'pl-int-vistos', INT_VUELTA = 36e5, INT_SIN_NADA = 24 * 36e5;
const intLeer = () => { const o = guardado(INT_CLAVE, {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
const intAhora = () => new Date().toISOString();
// Al llegar desde un aviso: se baja solo lo justo para que la intención quede a la vista, y el título no se pierde
// si caben los dos. Si no caben, gana la intención (Sesento; Juan, 2 ene 2027).
function capVerNueva(li) {
  // Lo que tapa abajo: toda la barra fija (con el reproductor y el hueco del iPhone), no solo los botones (Versiono).
  // offsetHeight, no offsetParent: la barra es fija y su offsetParent siempre es null (Experiencio).
  const barra = document.getElementById('bar'), arriba = barra && barra.offsetHeight ? barra.getBoundingClientRect().top : innerHeight;
  const alto = Math.min(innerHeight, arriba) - 16, caja = li.getBoundingClientRect();
  if (caja.top >= 0 && caja.bottom <= alto) return;   // ya se ve
  scrollBy(0, Math.min(caja.bottom - alto, caja.top - 16));   // lo justo; si no cabe entera, su principio arriba
}
const intBorde = (ms = Date.now()) => new Date(Math.floor((ms - 20 * 6e4) / 36e5) * 36e5).toISOString();

// Al abrir un Rosario («ros:7») o una novena («nov:navidad-2026»): desde cuándo pedir lo recién llegado, o null.
// Sin nada guardado (otro móvil, la primera vez tras esta versión), si se llega desde el aviso se marca lo del último día,
// que cubre todo lo que el aviso puede contar; si no, nada.
function intAlAbrir(k, desdeAviso = false) {
  const o = intLeer(), r = o[k];
  if (!r || typeof r.v !== 'string') {
    const v = desdeAviso ? new Date(Date.now() - INT_SIN_NADA).toISOString() : intBorde();
    o[k] = { v }; guardar(INT_CLAVE, o); return desdeAviso ? v : null;
  }
  if (r.a && Date.now() - Date.parse(r.a) >= INT_VUELTA) { r.v = intBorde(Date.parse(r.a)); delete r.a; guardar(INT_CLAVE, o); }
  return r.v;
}
// Después de pintarlo: lo que había ya se ha visto. Deja de contar en «Lo nuevo» y en el número.
const intAbiertos = new Map();   // lo abierto en esta visita: una cuenta que sale antes y llega después no lo vuelve a contar
function intVistas(k, hay) {
  const o = intLeer(), r = o[k];
  if (r) { if (hay && !r.a) r.a = intAhora(); r.c = intBorde(); guardar(INT_CLAVE, o); }
  intAbiertos.set(k, Date.now());
  const antes = capJuntos.intenciones.length;
  capJuntos.intenciones = capJuntos.intenciones.filter(x => x.clave !== k);
  if (capJuntos.intenciones.length !== antes) capPintarNumero();
}
// Para pedir una lista: { id: desde cuándo }. «ver» pinta las marcas (desde v); «contar», solo lo aún no visto (desde c, si lo hay).
function intVistosDe(pref, modo = 'ver') {
  const o = intLeer(), m = {};
  for (const [k, r] of Object.entries(o)) if (k.startsWith(pref + ':') && r && typeof r.v === 'string') m[k.slice(pref.length + 1)] = modo === 'contar' && typeof r.c === 'string' ? r.c : r.v;
  return Object.keys(m).length ? `vistos=${encodeURIComponent(JSON.stringify(m))}` : '';
}
const intRuta = (ruta, pref, modo) => { const q = intVistosDe(pref, modo); return q ? ruta + (ruta.includes('?') ? '&' : '?') + q : ruta; };
// Lo que ya terminó se olvida, solo si se sabe todo.
function intOlvidarSalvo(quedan) {
  const o = intLeer(), k = Object.keys(o).filter(x => !quedan.includes(x));
  if (k.length) { k.forEach(x => delete o[x]); guardar(INT_CLAVE, o); }
}
// Lo que se marcó al cargar se conserva si la pantalla se repinta con lo que contesta el servidor al unirse o escribir (Versiono).
const intMarcas = new Map();
function intConservar(k, intenciones, cargadas) {
  if (cargadas) intMarcas.set(k, new Set(intenciones.filter(i => i.nueva).map(i => `${i.autor}|${i.texto}`)));
  const m = intMarcas.get(k);
  if (m) intenciones.forEach(i => { if (!i.mia && m.has(`${i.autor}|${i.texto}`)) i.nueva = true; });
}
// La rosa y la línea «Intención nueva»: dorada, no roja; se dice con palabras, no solo con el color.
const intRecien = () => capEl('span', { clase: 'recien-t', texto: 'Intención nueva' });
// En «Lo nuevo»: dónde ha llegado, nunca qué ni quién.
const intDonde = x => x.tipo === 'ros' ? (x.tuyo ? 'tu Rosario' : x.autor ? `el Rosario que pidió ${x.autor}` : 'un Rosario en el que estás')
  : x.intencion ? (x.tuyo ? 'tu novena' : x.autor ? `la novena que pidió ${x.autor}` : 'una novena en la que estás')
  : `la ${x.nombre[0].toLowerCase()}${x.nombre.slice(1)}`;
