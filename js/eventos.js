/* eventos.js — «Mis eventos»: las fechas de cada persona (cumpleaños, santos, aniversarios,
   bodas y otras celebraciones), guardadas solo en este móvil, sin año.
   Aquí están los datos y los enlaces para compartirlas; las pantallas están en eventos-ui.js
   y las tarjetas de la portada, en recuerdos.js.
   Un evento: {id, tipo, nombre, fecha 'MM-DD' | movil: 'trinidad', santo?, ella?, texto?}.
   Hasta que las fechas de la familia pasen al móvil de cada uno, las de data/familia/ se
   suman a las personales con el mismo formato, sin repetir ninguna.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const TIPOS_EVENTO = ['aniv', 'cumple', 'santo', 'boda', 'otra'];   // también es el orden en la portada
const DIAS_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const fechaValida = f => {
  const m = typeof f === 'string' && /^(\d\d)-(\d\d)$/.exec(f);
  return !!m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= DIAS_MES[+m[1] - 1];
};

/* Comprueba que algo tiene forma de evento y lo deja limpio; si no encaja, null.
   No inventa el id: lo pone anadirEventos() al guardar. */
function normalizarEvento(x) {
  if (!x || typeof x !== 'object' || !TIPOS_EVENTO.includes(x.tipo)) return null;
  const txt = (v, max) => typeof v === 'string' && v.trim() ? (v.trim().length <= max ? v.trim() : false) : '';
  const nombre = txt(x.nombre, 40), santo = txt(x.santo, 60), texto = txt(x.texto, 260);
  if (!nombre || santo === false || texto === false) return null;
  const e = {};
  if (typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id)) e.id = x.id;
  e.tipo = x.tipo; e.nombre = nombre;
  if (x.tipo === 'santo' && x.movil === 'trinidad') e.movil = 'trinidad';
  else if (fechaValida(x.fecha)) e.fecha = x.fecha;
  else return null;
  if (x.tipo === 'santo' && santo) e.santo = santo;
  if (x.tipo === 'aniv' && x.ella === true) e.ella = true;
  if (texto) e.texto = texto;
  return e;
}

/* Clave para no repetir: tipo, nombre sin mayúsculas, tildes ni espacios de más, y fecha */
const sinTildes = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '');
const claveEvento = e => `${e.tipo}|${sinTildes(e.nombre).toLowerCase().replace(/\s+/g, ' ').trim()}|${e.movil || e.fecha}`;

const misEventos = () => { const l = guardado('pl-eventos', []); return Array.isArray(l) ? l.map(normalizarEvento).filter(Boolean) : []; };
const guardarMisEventos = lista => guardar('pl-eventos', lista);
const nuevoId = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* Añade los que no están ya (por su clave). Devuelve cuántos se añadieron y cuántos ya estaban. */
function anadirEventos(nuevos) {
  const lista = misEventos(), claves = new Set(lista.map(claveEvento));
  let anadidos = 0, repetidos = 0;
  for (const x of nuevos) {
    const e = normalizarEvento(x); if (!e) continue;
    if (claves.has(claveEvento(e))) { repetidos++; continue; }
    if (!e.id || lista.some(o => o.id === e.id)) e.id = nuevoId();
    lista.push(e); claves.add(claveEvento(e)); anadidos++;
  }
  if (anadidos) guardarMisEventos(lista);
  return { anadidos, repetidos };
}

/* Las fechas de data/familia/ con el formato de un evento (mientras sigan en la web) */
function eventosFamilia() {
  const out = [];
  (recuerdos.lista || []).forEach(a => out.push(normalizarEvento({ tipo: 'aniv', nombre: a.nombre, fecha: a.fecha, ella: a.ella === true })));
  (recuerdos.cumple || []).forEach(c => out.push(normalizarEvento({ tipo: 'cumple', nombre: c.nombre, fecha: c.fecha, texto: c.dedicatoria })));
  // El santo de un difunto ya no es un caso aparte (se recuerda en su aniversario): no se felicita
  (recuerdos.onom || []).filter(o => !o.difunto).forEach(o => out.push(normalizarEvento({
    tipo: 'santo', nombre: o.nombre, fecha: o.fecha, movil: o.movil, santo: o.santo + (o.porque ? `, por ${o.porque}` : ''), texto: o.dedicatoria })));
  return out.filter(Boolean);
}
/* Los personales primero; de la familia, solo los que no estén ya */
function todosLosEventos() {
  const mios = misEventos(), claves = new Set(mios.map(claveEvento));
  return [...mios, ...eventosFamilia().filter(e => !claves.has(claveEvento(e)))];
}

/* Día y mes de un evento en un año: la fiesta móvil se calcula; el 29 de febrero, el 28 si no es bisiesto */
function fechaEvento(e, anio) {
  if (e.movil) return fechaOnom(e, anio);
  const bisiesto = (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
  return e.fecha === '02-29' && !bisiesto ? '02-28' : e.fecha;
}
const ordenTipo = (a, b) => TIPOS_EVENTO.indexOf(a.tipo) - TIPOS_EVENTO.indexOf(b.tipo);
const eventosDe = iso => todosLosEventos().filter(e => fechaEvento(e, Number(iso.slice(0, 4))) === iso.slice(5)).sort(ordenTipo);
function eventosDelMes(anio, mes) {
  const mm = String(mes).padStart(2, '0');
  return todosLosEventos().map(e => ({ ...e, f: fechaEvento(e, anio) })).filter(e => e.f.startsWith(mm))
    .map(({ f, ...e }) => ({ ...e, d: Number(f.slice(3)) })).sort((a, b) => a.d - b.d || ordenTipo(a, b));
}

/* ---------- Enlaces para compartir ----------
   Los eventos viajan en el propio enlace, en base64url (solo letras, números, «-» y «_», que
   WhatsApp no corta). Van dos veces: tras «#», que no sale del móvil, y tras «?», por si el
   enlace llega sin lo de «#» (pasa a veces en iPhone). Formato compacto:
   {"d": quien lo comparte, "e": [[tipo, nombre, fecha|"trinidad", santo|"", ella?1:0, texto|""], …]} */
function aBase64url(texto) {
  const bytes = new TextEncoder().encode(texto); let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function deBase64url(t) {
  if (typeof t !== 'string' || !/^[A-Za-z0-9_-]{1,20000}$/.test(t)) return null;
  try {
    const bin = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
  } catch { return null; }
}
function codificarEventos(de, evs) {
  const e = evs.map(normalizarEvento).filter(Boolean).map(x => [x.tipo, x.nombre, x.movil || x.fecha, x.santo || '', x.ella ? 1 : 0, x.texto || '']);
  return aBase64url(JSON.stringify({ d: String(de || '').slice(0, 40), e }));
}
const enlaceEventos = (de, evs) => { const t = codificarEventos(de, evs), u = location.origin + location.pathname; return `${u}?e=${t}#e=${t}`; };
const PREFIJO_PORTAPAPELES = 'LAPALABRA:';
/* Lee lo que trae un enlace o el portapapeles. Lo que no encaja se descarta; si no queda nada útil, null. */
function leerEventosDe(texto) {
  if (typeof texto !== 'string') return null;
  const t = texto.trim().replace(new RegExp('^' + PREFIJO_PORTAPAPELES), '');
  let o = null;
  try { o = JSON.parse(deBase64url(t)); } catch { return null; }
  if (!o || typeof o !== 'object' || !Array.isArray(o.e) || o.e.length > 200) return null;
  const eventos = o.e.filter(Array.isArray).map(([tipo, nombre, fecha, santo, ella, texto]) =>
    normalizarEvento({ tipo, nombre, ...(fecha === 'trinidad' ? { movil: 'trinidad' } : { fecha }), santo, ella: ella === 1, texto })).filter(Boolean);
  if (!eventos.length) return null;
  return { de: typeof o.d === 'string' ? o.d.trim().slice(0, 40) : '', eventos };
}
/* Lo que trae la dirección con la que se ha abierto la app: primero lo de «#», después lo de «?» */
function eventosDelEnlace() {
  const de = s => { const m = /(?:^|[?#&])e=([A-Za-z0-9_-]+)/.exec(s); return m ? leerEventosDe(m[1]) : null; };
  return de(location.hash) || de(location.search);
}
