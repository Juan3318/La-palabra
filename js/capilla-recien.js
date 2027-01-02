/* ---------- una intención «Recién llegada» en un Rosario o una novena (T154; Juan, 2 ene 2027, A158 y A159) ----------
   Lo ya visto se guarda solo en este móvil (pl-int-vistos): { "ros:7": { v, a } }.
   - v: desde cuándo son «recién llegadas» las intenciones de los demás. Se manda al servidor, que contesta solo sí o no.
   - a: cuándo se vieron por primera vez las que hay. Desde entonces ya no cuentan en «Lo nuevo» ni en el número.
   La marca no se quita al abrir: se queda hasta que vuelves, pasada al menos una hora de verla (Sesento: «si entro sin gafas, la pierdo»).
   Sin nada guardado (un Rosario que no se ha abierto en este móvil), nada es «recién llegada». */
const INT_CLAVE = 'pl-int-vistos', INT_VUELTA = 36e5;
const intLeer = () => { const o = guardado(INT_CLAVE, {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
const intAhora = () => new Date().toISOString();

// Al abrir un Rosario («ros:7») o una novena («nov:navidad-2026»): desde cuándo pedir lo recién llegado, o null.
function intAlAbrir(k) {
  const o = intLeer(), r = o[k];
  if (!r || typeof r.v !== 'string') { o[k] = { v: intAhora() }; guardar(INT_CLAVE, o); return null; }
  if (r.a && Date.now() - Date.parse(r.a) >= INT_VUELTA) { r.v = r.a; delete r.a; guardar(INT_CLAVE, o); }
  return r.v;
}
// Después de pintarlo: lo que había ya se ha visto. Deja de contar en «Lo nuevo» y en el número.
function intVistas(k, hay) {
  if (hay) { const o = intLeer(), r = o[k]; if (r && !r.a) { r.a = intAhora(); guardar(INT_CLAVE, o); } }
  const antes = capJuntos.intenciones.length;
  capJuntos.intenciones = capJuntos.intenciones.filter(x => x.clave !== k);
  if (capJuntos.intenciones.length !== antes) capPintarNumero();
}
// Para pedir una lista: { id: desde cuándo }. «ver» pinta las marcas (desde v); «contar», solo lo aún no visto (desde a, si lo hay).
function intVistosDe(pref, modo = 'ver') {
  const o = intLeer(), m = {};
  for (const [k, r] of Object.entries(o)) if (k.startsWith(pref + ':') && r && typeof r.v === 'string') m[k.slice(pref.length + 1)] = modo === 'contar' && r.a ? r.a : r.v;
  return Object.keys(m).length ? `vistos=${encodeURIComponent(JSON.stringify(m))}` : '';
}
const intRuta = (ruta, pref, modo) => { const q = intVistosDe(pref, modo); return q ? ruta + (ruta.includes('?') ? '&' : '?') + q : ruta; };
// Lo que ya terminó se olvida, solo si se sabe todo.
function intOlvidarSalvo(quedan) {
  const o = intLeer(), k = Object.keys(o).filter(x => !quedan.includes(x));
  if (k.length) { k.forEach(x => delete o[x]); guardar(INT_CLAVE, o); }
}
// La rosa y la línea «Recién llegada»: dorada, no roja; se dice con palabras, no solo con el color.
const intRecien = () => capEl('span', { clase: 'recien-t', texto: 'Recién llegada' });
// En «Lo nuevo»: dónde ha llegado, nunca qué ni quién.
const intDonde = x => x.tipo === 'ros' ? (x.autor ? `el Rosario que pidió ${x.autor}` : 'un Rosario en el que estás') : `la ${x.nombre[0].toLowerCase()}${x.nombre.slice(1)}`;
