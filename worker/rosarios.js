// Rosario viviente: cada uno reza un misterio desde su casa y entre todos se reza el Rosario (RU-01 a RU-09).
// Cuelga de una petición: quién lo ve, «sin mi nombre», la retirada y las bajas son los de esa petición.
// Reglas de La capilla: siempre verdad, nunca se señala lo que falta ni quién falta. Todos ven el avance en positivo
// («3 de 5 misterios rezados», Juan, 23 dic); nunca quién reza cada uno ni la palabra «faltan».
import { borrarAnotando, numeroNuevo } from './borrados.js';
import { json, error } from './respuestas.js';
import { soloMiembro, textoValido } from './familia.js';
import { crearPeticion, peticionDada, encenderVelaDe, puedeVer, leerTexto, ALCANZA } from './peticiones.js';
import { cifrar, hayClave, leerCampo } from './cifrado.js';
import { plazoDe, sumarHorasDeDia } from './rosario-tiempo.js';
import { avisar, avisarAyuda, avisarInvitacion, despues } from './avisos.js';
import { pasaTope } from './topes.js';
import { sumar } from './resumen.js';
import { vistoDe, vistosDe, esNueva, hastaVisible } from './intenciones-nuevas.js';

const SERIES = new Set(['gozosos', 'luminosos', 'dolorosos', 'gloriosos']);
const MAX_ABIERTOS = 2;
export const ANONIMO = 'Alguien de la familia';
export const atadoIntencion = (rosarioId, usuarioId) => `rosario:${rosarioId}:intencion:${usuarioId}`;
const hoyMadrid = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

// Quién convoca: quien escribió la petición o, si lo ofreció otra persona, esa (null si ya no está).
const convocaDe = (r, p) => (r.de_otro ? r.ofrece_id : p.autor_id);

// El Rosario y su petición, si esta persona puede verla; si no, null (la ruta responde 404).
export async function cargar(env, id, yo) {
  const r = await env.DB.prepare('SELECT * FROM rosarios WHERE id = ?').bind(id).first();
  if (!r) return null;
  const p = await puedeVer(env, r.peticion_id, yo, ALCANZA);   // lo ya rezado se recuerda aunque la petición repose
  return p ? { r, p } : null;
}

// El Rosario tal como lo ve esta persona.
// visto: desde cuándo es «recién llegada» una intención para este móvil (T154); lo manda el móvil y aquí no se guarda.
export async function vistaDe(env, r, p, yo, visto = null) {
  const mio = convocaDe(r, p) === yo, propia = p.autor_id === yo;   // propia: la petición es mía
  const nombre = (uid, n) => (uid === p.autor_id && p.anonima ? ANONIMO : n);
  const { results: ms } = await env.DB.prepare(`SELECT m.numero, m.usuario_id, m.rezado_en, u.nombre FROM rosario_misterios m
    JOIN usuarios u ON u.id = m.usuario_id WHERE m.rosario_id = ? ORDER BY m.numero, m.asignado_en`).bind(r.id).all();
  const { results: us } = await env.DB.prepare(`SELECT ru.usuario_id, ru.intencion, ru.intencion_anonima, ru.intencion_en, u.nombre FROM rosario_unidos ru
    JOIN usuarios u ON u.id = ru.usuario_id WHERE ru.rosario_id = ? ORDER BY ru.unido_en, ru.usuario_id`).bind(r.id).all();
  const rezados = [...new Set(ms.filter(m => m.rezado_en).map(m => m.numero))].sort((a, b) => a - b);
  const mis = ms.filter(m => m.usuario_id === yo).map(m => {
    const otros = ms.filter(o => o.numero === m.numero && o.usuario_id !== yo);
    const rezo = !m.rezado_en && otros.find(o => o.rezado_en);
    return { numero: m.numero, rezado: !!m.rezado_en, con: otros.map(o => nombre(o.usuario_id, o.nombre)),
      ya_rezado_por: rezo ? nombre(rezo.usuario_id, rezo.nombre) : null };
  });
  const otros = us.filter(u => u.usuario_id !== yo).map(u => nombre(u.usuario_id, u.nombre));
  const intenciones = [];
  const suya = await leerTexto(env, p.texto, p.id);
  if (suya !== null) intenciones.push({ texto: suya, autor: p.anonima ? null : p.autor_nombre, mia: propia });
  for (const u of [...us].sort((x, y) => (x.intencion_en || '').localeCompare(y.intencion_en || ''))) {
    if (!u.intencion || u.usuario_id === p.autor_id) continue;
    const texto = await leerCampo(env, u.intencion, atadoIntencion(r.id, u.usuario_id));
    if (texto !== null) intenciones.push({ texto, autor: u.intencion_anonima ? null : u.nombre, mia: u.usuario_id === yo,
      ...(u.usuario_id !== yo && !r.cerrado_en && esNueva(u.intencion_en, visto) ? { nueva: true } : {}) });
  }
  const abierto = !r.cerrado_en;
  const v = {
    // En reposo solo la ve su autor: a los demás no se les dice adónde ir, que encontrarían «ya no está».
    id: r.id, peticion_id: p.reposo && !propia ? null : r.peticion_id, autor: p.anonima ? null : p.autor_nombre, mio, propia,
    misterios: r.n_misterios, serie: r.serie, cierre_en: r.cierre_en, abierto, completo: rezados.length === r.n_misterios,
    rezados, unidos: { nombres: otros.slice(0, 3), mas: Math.max(0, otros.length - 3), ...(otros.length > 3 ? { todos: otros } : {}) }, unido: us.some(u => u.usuario_id === yo),
    mis, intenciones,
  };
  if (r.de_otro) Object.assign(v, { de_otro: true, ofrece: (r.ofrece_id && (await env.DB.prepare('SELECT nombre FROM usuarios WHERE id = ?').bind(r.ofrece_id).first())?.nombre) || null });
  if (mio) v.convoca = { quedan: r.n_misterios - rezados.length, puede_ayuda: abierto && r.ayuda_dia !== hoyMadrid(), puede_alargar: abierto && !r.alargado,
    // Para la pregunta de «Quitar este Rosario»: hay alguien unido, además de quien convoca y de quien pidió.
    // Si se pidió sin nombre, se cuenta también a quien pidió: si no, el dato delataría que se ha unido.
    otros: us.some(u => u.usuario_id !== yo && (p.anonima || u.usuario_id !== p.autor_id)) };
  return v;
}

// Si justo ahora lo han quitado, ya no está.
const responderVista = async (env, id, yo, visto = null) => { const x = await cargar(env, id, yo); return x ? json(await vistaDe(env, x.r, x.p, yo, visto)) : error('no-existe', 404); };

// POST /api/rosarios { texto, para, anonima, misterios: 5|20, serie, plazo }
// o { peticion, misterios, serie, plazo }: por una petición que ya existe. Si ya tiene Rosario, 409 { error: 'ya-hay', id }.
export async function convocar(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const c = await request.json().catch(() => null) || {};
  if (c.misterios !== 5 && c.misterios !== 20) return error('misterios', 400);
  if (c.misterios === 5 && !SERIES.has(c.serie)) return error('serie', 400);
  const ahora = new Date();
  const plazo = plazoDe(c.plazo, ahora);
  if (!plazo) return error('plazo', 400);
  const antes = async () => {   // cuántos a la vez y, porque se pueden quitar, cuántos al día: cada uno avisa a los demás
    const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id
      WHERE (CASE WHEN r.de_otro THEN r.ofrece_id ELSE p.autor_id END) = ? AND r.cerrado_en IS NULL`).bind(usuario.id).first();
    return n >= MAX_ABIERTOS ? error('muchos-rosarios', 429) : await pasaTope(env, usuario.id, 'rosario-nuevo') ? null : error('muchas', 429);
  };
  const dada = c.peticion !== undefined;
  const hecha = dada ? await peticionDada(env, usuario, c.peticion)
    : await crearPeticion(env, usuario, { estado: 'pide', texto: c.texto, para: c.para, anonima: c.anonima }, ctx, { avisar: false, antes });
  if (hecha.respuesta) return hecha.respuesta;
  const yaHay = async () => { const r = await env.DB.prepare('SELECT id FROM rosarios WHERE peticion_id = ?').bind(hecha.id).first(); return r && json({ error: 'ya-hay', id: r.id }, 409); };
  if (dada) { const no = await yaHay() || await antes(); if (no) return no; }
  const iso = ahora.toISOString();
  let id;
  try {
    ({ id } = await env.DB.prepare(`INSERT INTO rosarios (id, peticion_id, n_misterios, serie, inicio_en, cierre_en, libera_en, de_otro, ofrece_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`)
      .bind(numeroNuevo(), hecha.id, c.misterios, c.misterios === 5 ? c.serie : null, iso, plazo.cierre.toISOString(), plazo.libera.toISOString(), hecha.deOtro ? 1 : 0, hecha.deOtro ? usuario.id : null).first());
    await env.DB.batch([
      env.DB.prepare('INSERT INTO rosario_unidos (rosario_id, usuario_id, unido_en) VALUES (?, ?, ?)').bind(id, usuario.id, iso),
      env.DB.prepare('INSERT INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en) VALUES (?, 1, ?, ?)').bind(id, usuario.id, iso),
    ]);
  } catch (e) {
    // La petición que ya existía no se toca: solo se quita el Rosario a medio crear.
    if (!dada) await env.DB.prepare('DELETE FROM peticiones WHERE id = ?').bind(hecha.id).run();
    else if (id) await env.DB.prepare('DELETE FROM rosarios WHERE id = ?').bind(id).run();
    else { const ya = await yaHay(); if (ya) return ya; }   // dos personas a la vez: se va al que ha llegado antes
    throw e;
  }
  await sumar(env, 'rosarios');
  await despues(ctx, avisarInvitacion(env, { rosario: id, anonima: dada ? hecha.anonima : c.anonima === true, deOtro: hecha.deOtro, pide: hecha.pide, autor: usuario.nombre, autor_id: usuario.id, todos: hecha.todos, ids: hecha.ids }));
  return json({ id, peticion_id: hecha.id }, 201);
}

// GET /api/rosarios/:id
export async function ver(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  if (!await cargar(env, Number(id), usuario.id)) return error('no-existe', 404);
  return responderVista(env, Number(id), usuario.id, vistoDe(request));
}

// GET /api/rosarios: los que puedo ver, abiertos o cerrados hace menos de 7 días.
// GET /api/rosarios?cerrados=1: la memoria, solo los terminados, también los antiguos.
// Cada uno con su intención, quién lo pide, cuántos misterios se han rezado (todos ven el avance, «3 de 5»; Juan, 23 dic)
// y cuáles he rezado yo. misterio_pendiente: tengo uno sin rezar en un Rosario abierto (la línea de Hoy, RU-08).
export async function listar(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const yo = usuario.id, memoria = new URL(request.url).searchParams.get('cerrados') === '1';
  const cuando = memoria ? 'r.cerrado_en IS NOT NULL' : '(r.cerrado_en IS NULL OR r.cerrado_en > ?)';
  const orden = memoria ? 'r.cerrado_en DESC, r.id DESC' : 'r.inicio_en DESC, r.id DESC';
  const binds = memoria ? [yo, yo, yo, yo, yo] : [yo, yo, yo, yo, yo, new Date(Date.now() - 7 * 864e5).toISOString()];
  const { results } = await env.DB.prepare(`SELECT r.id, r.peticion_id, r.n_misterios, r.serie, r.cierre_en, r.cerrado_en,
      p.texto, p.anonima, p.autor_id, u.nombre AS autor_nombre,
      EXISTS (SELECT 1 FROM rosario_misterios m WHERE m.rosario_id = r.id AND m.usuario_id = ? AND m.rezado_en IS NULL) AS pendiente,
      (SELECT COUNT(DISTINCT m.numero) FROM rosario_misterios m WHERE m.rosario_id = r.id AND m.rezado_en IS NOT NULL) AS rezados,
      (SELECT GROUP_CONCAT(m.numero) FROM rosario_misterios m WHERE m.rosario_id = r.id AND m.usuario_id = ? AND m.rezado_en IS NOT NULL) AS mios,
      EXISTS (SELECT 1 FROM rosario_unidos ru WHERE ru.rosario_id = r.id AND ru.usuario_id = ?) AS unido
    FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id JOIN usuarios u ON u.id = p.autor_id
    WHERE ${ALCANZA} AND ${cuando} ORDER BY ${orden} LIMIT 50`).bind(...binds).all();
  const lista = [], propios = new Set(results.filter(x => x.autor_id === yo).map(x => x.id));
  for (const x of results) {
    lista.push({ id: x.id, peticion_id: x.peticion_id, abierto: !x.cerrado_en, misterio_pendiente: !x.cerrado_en && !!x.pendiente, unido: !!x.unido,
      texto: await leerTexto(env, x.texto, x.peticion_id), autor: x.anonima ? null : x.autor_nombre,
      misterios: x.n_misterios, serie: x.serie, rezados: x.rezados,
      mis_rezados: x.mios ? [...new Set(String(x.mios).split(',').map(Number))].sort((a, b) => a - b) : [],
      cierre_en: x.cierre_en, cerrado_en: x.cerrado_en });
  }
  // ?vistos={id: fecha}: si hay una intención de otro llegada después (T154). Solo sí o no, nunca la fecha ni de quién.
  // Una sola consulta para todos: la lista no pasa del tope de consultas por petición (Segurio).
  const vistos = vistosDe(request), pares = lista.filter(x => x.abierto && vistos.has(String(x.id))).map(x => [x.id, vistos.get(String(x.id))]);
  if (pares.length) {
    const { results: hay } = await env.DB.prepare(`SELECT DISTINCT ru.rosario_id AS id FROM json_each(?1) j JOIN rosario_unidos ru
        ON ru.rosario_id = json_extract(j.value, '$[0]') AND ru.intencion_en >= json_extract(j.value, '$[1]')
      WHERE ru.intencion IS NOT NULL AND ru.usuario_id != ?2 AND ru.intencion_en < ?3`).bind(JSON.stringify(pares), yo, hastaVisible()).all();
    const con = new Set(hay.map(h => h.id));
    // tuyo: «en tu Rosario», como el aviso. La intención de quien pidió es la petición: no está en rosario_unidos con texto propio.
    for (const x of lista) if (con.has(x.id)) Object.assign(x, { intencion_nueva: true }, propios.has(x.id) ? { tuyo: true } : {});
  }
  return json(lista);
}

/* ---------- unirse y repartir ---------- */
const ESPERA_UNIONES = 3 * 36e5;

// Comprobaciones comunes de las acciones sobre un Rosario: lo veo, está abierto y (si hace falta) estoy unido.
async function preparar(request, env, id, { unido = true } = {}) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return { respuesta };
  const x = await cargar(env, Number(id), usuario.id);
  if (!x) return { respuesta: error('no-existe', 404) };
  if (x.r.cerrado_en) return { respuesta: error('cerrado', 400) };
  if (unido && !await env.DB.prepare('SELECT 1 FROM rosario_unidos WHERE rosario_id = ? AND usuario_id = ?').bind(x.r.id, usuario.id).first())
    return { respuesta: error('no-unido', 400) };
  if (!await pasaTope(env, usuario.id, 'rosario')) return { respuesta: error('muchas', 429) };
  return { usuario, ...x };
}

// Un misterio sin rezar se ofrece a los demás pasada la mitad del plazo (o al pedir ayuda, que adelanta esa hora).
const ofrecido = r => Date.parse(r.libera_en) <= Date.now();

// Números del 1 a N con cuántos lo tienen y si alguien lo ha rezado.
async function estado(env, r) {
  const { results } = await env.DB.prepare(`SELECT numero, COUNT(*) AS duenos, MAX(rezado_en IS NOT NULL) AS rezado
    FROM rosario_misterios WHERE rosario_id = ? GROUP BY numero`).bind(r.id).all();
  const por = new Map(results.map(x => [x.numero, x]));
  return Array.from({ length: r.n_misterios }, (_, i) => ({ numero: i + 1, duenos: por.get(i + 1)?.duenos || 0, rezado: !!por.get(i + 1)?.rezado }));
}
const asignar = (env, r, numero, yo) => env.DB.prepare('INSERT OR IGNORE INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en) SELECT id, ?2, ?3, ?4 FROM rosarios WHERE id = ?1')
  .bind(r.id, numero, yo, new Date().toISOString()).run();

// POST /api/rosarios/:id/unirse: el siguiente libre en orden; si no queda ninguno, segunda vuelta empezando por el 1.
// La elección y la asignación son una sola orden: dos personas que se unen a la vez no reciben el mismo.
export async function unirse(request, env, _jwks, [id], ctx) {
  const x = await preparar(request, env, id, { unido: false });
  if (x.respuesta) return x.respuesta;
  const { r, usuario } = x, ahora = new Date().toISOString();
  const { meta } = await env.DB.prepare('INSERT OR IGNORE INTO rosario_unidos (rosario_id, usuario_id, unido_en) SELECT id, ?2, ?3 FROM rosarios WHERE id = ?1').bind(r.id, usuario.id, ahora).run();
  if (meta.changes) {
    await env.DB.prepare(`WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < ?1)
      INSERT OR IGNORE INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en)
      SELECT ?2, x, ?3, ?4 FROM n WHERE EXISTS (SELECT 1 FROM rosarios WHERE id = ?2) ORDER BY (SELECT COUNT(*) FROM rosario_misterios m WHERE m.rosario_id = ?2 AND m.numero = n.x), x LIMIT 1`)
      .bind(r.n_misterios, r.id, usuario.id, ahora).run();
    await env.DB.prepare('UPDATE rosarios SET unidos_sin_avisar = unidos_sin_avisar + 1 WHERE id = ?').bind(r.id).run();
    await despues(ctx, avisarUnionesDe(env, r.id));
  }
  return responderVista(env, r.id, usuario.id);
}

// POST /api/rosarios/:id/misterio { de, numero }: cambia mi misterio sin rezar «de» por uno libre o uno ya ofrecido.
// Solo se suelta el misterio que se cambia; «de» hace falta si tengo más de uno sin rezar.
export async function cambiarMisterio(request, env, _jwks, [id]) {
  const x = await preparar(request, env, id);
  if (x.respuesta) return x.respuesta;
  const { r, usuario } = x;
  const c = await request.json().catch(() => null) || {};
  if (!Number.isInteger(c.numero) || c.numero < 1 || c.numero > r.n_misterios) return error('numero', 400);
  const m = (await estado(env, r))[c.numero - 1];
  const mio = await env.DB.prepare('SELECT 1 FROM rosario_misterios WHERE rosario_id = ? AND numero = ? AND usuario_id = ?').bind(r.id, c.numero, usuario.id).first();
  if (!mio) {
    const { results: sin } = await env.DB.prepare('SELECT numero FROM rosario_misterios WHERE rosario_id = ? AND usuario_id = ? AND rezado_en IS NULL').bind(r.id, usuario.id).all();
    const de = c.de === undefined && sin.length === 1 ? sin[0].numero : c.de;
    if (!sin.some(s => s.numero === de)) return error('de', 400);
    if (m.duenos > 0 && !(ofrecido(r) && !m.rezado)) return error('ocupado', 400);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM rosario_misterios WHERE rosario_id = ? AND numero = ? AND usuario_id = ? AND rezado_en IS NULL').bind(r.id, de, usuario.id),
      env.DB.prepare('INSERT INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en) SELECT id, ?2, ?3, ?4 FROM rosarios WHERE id = ?1').bind(r.id, c.numero, usuario.id, new Date().toISOString()),
    ]);
  }
  return responderVista(env, r.id, usuario.id);
}

// POST /api/rosarios/:id/otro: un misterio más (libre; si no hay, uno ofrecido sin rezar), sin soltar los míos.
export async function otro(request, env, _jwks, [id]) {
  const x = await preparar(request, env, id);
  if (x.respuesta) return x.respuesta;
  const { r, usuario } = x;
  const { results } = await env.DB.prepare('SELECT numero FROM rosario_misterios WHERE rosario_id = ? AND usuario_id = ?').bind(r.id, usuario.id).all();
  const mios = new Set(results.map(m => m.numero));
  const todos = (await estado(env, r)).filter(m => !mios.has(m.numero));
  const elegido = todos.find(m => m.duenos === 0) || (ofrecido(r) && todos.find(m => !m.rezado));
  if (!elegido) return error('ninguno', 409);
  await asignar(env, r, elegido.numero, usuario.id);
  return responderVista(env, r.id, usuario.id);
}

// Quiénes se han unido desde el último aviso: hasta tres nombres; si son más, dos y «N personas más» (Juan, 28 dic).
async function quienesSeUnen(env, r) {
  const { results } = await env.DB.prepare(`SELECT ru.usuario_id, u.nombre FROM rosario_unidos ru JOIN usuarios u ON u.id = ru.usuario_id
    WHERE ru.rosario_id = ? AND ru.usuario_id <> ? ORDER BY ru.unido_en DESC, ru.usuario_id DESC LIMIT ?`).bind(r.id, r.convoca_id, r.n).all();
  const l = results.reverse().map(u => (u.usuario_id === r.autor_id && r.anonima ? ANONIMO : u.nombre));   // quien pidió sin nombre, tampoco sale aquí
  if (!l.length) return null;   // se han dado de baja entretanto
  const partes = l.length > 3 ? [...l.slice(0, 2), `${l.length - 2} personas más`] : l;
  return { nombres: partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0], varios: l.length > 1 };
}

// «Ana se ha unido a tu Rosario», a quien convoca: como mucho un aviso cada 3 horas.
async function avisarUnionesDe(env, rosarioId) {
  const desde = new Date(Date.now() - ESPERA_UNIONES).toISOString();
  const r = await env.DB.prepare(`SELECT r.id, r.unidos_sin_avisar AS n, p.autor_id, p.anonima, CASE WHEN r.de_otro THEN r.ofrece_id ELSE p.autor_id END AS convoca_id FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id
    WHERE r.id = ? AND r.cerrado_en IS NULL AND r.unidos_sin_avisar > 0 AND (r.union_avisada_en IS NULL OR r.union_avisada_en < ?)`).bind(rosarioId, desde).first();
  if (!r) return;
  // Solo avisa quien consigue poner el contador a 0 con el número que leyó: dos llamadas a la vez no avisan dos veces.
  const { meta } = await env.DB.prepare('UPDATE rosarios SET unidos_sin_avisar = 0, union_avisada_en = ? WHERE id = ? AND unidos_sin_avisar = ?')
    .bind(new Date().toISOString(), r.id, r.n).run();
  if (!meta.changes) return;
  const q = await quienesSeUnen(env, r);
  if (!q) return;
  const cuerpo = `${q.nombres} ${q.varios ? 'se han' : 'se ha'} unido a tu Rosario 📿`;
  return avisar(env, [{ a: r.convoca_id, nivel: 'mio', cuerpo, destino: `rosario:${r.id}` }]);
}

// Desde la tarea horaria: lo que esperaba por la regla de las 3 horas.
export async function avisarUniones(env) {
  const desde = new Date(Date.now() - ESPERA_UNIONES).toISOString();
  const { results } = await env.DB.prepare(`SELECT id FROM rosarios WHERE cerrado_en IS NULL AND unidos_sin_avisar > 0
    AND (union_avisada_en IS NULL OR union_avisada_en < ?)`).bind(desde).all();
  for (const r of results) await avisarUnionesDe(env, r.id);
}

/* ---------- rezar y cerrar ---------- */
// POST /api/rosarios/:id/rezado { numero }: un misterio que tengo, o uno ofrecido sin rezar (que entonces paso a tener).
// Rezar enciende la vela de hoy en la petición, salvo a quien la pidió (es suya).
export async function rezado(request, env, _jwks, [id], ctx) {
  const x = await preparar(request, env, id);
  if (x.respuesta) return x.respuesta;
  const { r, p, usuario } = x;
  const c = await request.json().catch(() => null) || {};
  if (!Number.isInteger(c.numero) || c.numero < 1 || c.numero > r.n_misterios) return error('numero', 400);
  const mio = await env.DB.prepare('SELECT 1 FROM rosario_misterios WHERE rosario_id = ? AND numero = ? AND usuario_id = ?').bind(r.id, c.numero, usuario.id).first();
  if (!mio) {
    if (!ofrecido(r)) return error('no-tuyo', 400);
    await asignar(env, r, c.numero, usuario.id);
  }
  // Si el Rosario se cierra en este instante, su fila ya no está (sinRezar): se vuelve a crear, para que lo rezado cuente siempre.
  await env.DB.prepare(`INSERT INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en, rezado_en) SELECT id, ?2, ?3, ?4, ?4 FROM rosarios WHERE id = ?1
    ON CONFLICT DO UPDATE SET rezado_en = ?4 WHERE rezado_en IS NULL`).bind(r.id, c.numero, usuario.id, new Date().toISOString()).run();
  if (p.autor_id !== usuario.id) await encenderVelaDe(env, p, usuario, ctx);
  if ((await estado(env, r)).every(m => m.rezado)) await cerrarRosario(env, r.id, ctx);
  return responderVista(env, r.id, usuario.id);
}

// Terminado el Rosario, quién se quedó un misterio sin rezarlo ya no sirve para nada, y aquí nunca se señala quién falta: no se guarda (Juan, 29 dic, A89).
const sinRezar = env => env.DB.prepare('DELETE FROM rosario_misterios WHERE rezado_en IS NULL AND rosario_id IN (SELECT id FROM rosarios WHERE cerrado_en IS NOT NULL)');

// Cierra el Rosario una sola vez y avisa a todos los unidos de lo rezado (nunca de lo que falta; con 0, sin aviso).
// Si lo ofreció otra persona, quien pidió también lo sabe, aunque no se haya unido, con sus propias palabras (Juan, 28 dic, A76).
export async function cerrarRosario(env, rosarioId, ctx) {
  const r = await env.DB.prepare('UPDATE rosarios SET cerrado_en = ? WHERE id = ? AND cerrado_en IS NULL RETURNING id, n_misterios, de_otro, peticion_id')
    .bind(new Date().toISOString(), rosarioId).first();
  if (!r) return false;
  await sinRezar(env).run();
  const { n } = await env.DB.prepare('SELECT COUNT(DISTINCT numero) AS n FROM rosario_misterios WHERE rosario_id = ? AND rezado_en IS NOT NULL').bind(r.id).first();
  if (!n) return true;
  const cuerpo = n === r.n_misterios ? `¡Rosario completo! Entre todos habéis rezado los ${n} misterios 📿`
    : n === 1 ? 'Entre todos habéis rezado 1 misterio 📿' : `Entre todos habéis rezado ${n} misterios 📿`;
  const { results } = await env.DB.prepare('SELECT usuario_id FROM rosario_unidos WHERE rosario_id = ?').bind(r.id).all();
  const pide = r.de_otro ? (await env.DB.prepare('SELECT autor_id FROM peticiones WHERE id = ?').bind(r.peticion_id).first())?.autor_id : null;
  const lista = results.filter(u => u.usuario_id !== pide).map(u => ({ a: u.usuario_id, cuerpo }));
  if (pide) lista.push({ a: pide, cuerpo: `Entre todos hemos rezado ${n === 1 ? '1 misterio' : `${n} misterios`} por ti 📿` });
  await despues(ctx, avisar(env, lista.map(x => ({ ...x, nivel: 'mio', destino: `rosario:${r.id}` }))));
  return true;
}

// Desde la tarea horaria: los que han llegado a su plazo.
export async function cerrarVencidos(env) {
  const { results } = await env.DB.prepare('SELECT id FROM rosarios WHERE cerrado_en IS NULL AND cierre_en <= ?').bind(new Date().toISOString()).all();
  for (const r of results) await cerrarRosario(env, r.id);
  await sinRezar(env).run();   // los cerrados antes de esta norma, y quien se uniera justo al cerrarse
}

/* ---------- la intención de cada uno ---------- */
// Quien escribió la petición cambia la suya con «Cambiar el texto»; aquí solo los demás unidos.
async function prepararIntencion(request, env, id) {
  const x = await preparar(request, env, id);
  if (x.respuesta) return x;
  if (x.p.autor_id === x.usuario.id) return { respuesta: error('propia', 400) };
  return x;
}

// PUT /api/rosarios/:id/intencion { texto, anonima }: añadir o cambiar la mía. No avisa a nadie.
export async function ponerIntencion(request, env, _jwks, [id]) {
  const x = await prepararIntencion(request, env, id);
  if (x.respuesta) return x.respuesta;
  const { r, usuario } = x;
  const c = await request.json().catch(() => null) || {};
  const texto = textoValido(c.texto);
  if (!texto) return error('texto', 400);
  if (c.anonima !== undefined && typeof c.anonima !== 'boolean') return error('anonima', 400);
  if (!hayClave(env)) return error('sin-clave', 503);
  if (!await pasaTope(env, usuario.id, 'texto-cambiar')) return error('muchas', 429);
  await env.DB.prepare(`UPDATE rosario_unidos SET intencion = ?, intencion_anonima = ?, intencion_en = COALESCE(intencion_en, ?)
    WHERE rosario_id = ? AND usuario_id = ?`).bind(await cifrar(env, texto, atadoIntencion(r.id, usuario.id)), c.anonima === true ? 1 : 0,
    new Date().toISOString(), r.id, usuario.id).run();
  return responderVista(env, r.id, usuario.id);
}

// DELETE /api/rosarios/:id/intencion: retirar la mía; desaparece para todos.
export async function quitarIntencion(request, env, _jwks, [id]) {
  const x = await prepararIntencion(request, env, id);
  if (x.respuesta) return x.respuesta;
  await borrarAnotando(env, 'intencion-rosario', x.r.id, x.usuario.id, () => [env.DB.prepare('UPDATE rosario_unidos SET intencion = NULL, intencion_anonima = 0, intencion_en = NULL WHERE rosario_id = ? AND usuario_id = ?')
    .bind(x.r.id, x.usuario.id)]);
  return responderVista(env, x.r.id, x.usuario.id);
}

/* ---------- lo que puede hacer quien convoca ---------- */
async function prepararConvoca(request, env, id) {
  const x = await preparar(request, env, id, { unido: false });
  if (x.respuesta) return x;
  if (convocaDe(x.r, x.p) !== x.usuario.id) return { respuesta: error('no-tuyo', 403) };
  return x;
}

// POST /api/rosarios/:id/ayuda: una vez al día. Ofrece ya todo lo pendiente y avisa a quienes ven la petición.
export async function pedirAyuda(request, env, _jwks, [id], ctx) {
  const x = await prepararConvoca(request, env, id);
  if (x.respuesta) return x.respuesta;
  const hoy = hoyMadrid(), ahora = new Date().toISOString();
  const { meta } = await env.DB.prepare(`UPDATE rosarios SET ayuda_dia = ?, libera_en = MIN(libera_en, ?) WHERE id = ? AND (ayuda_dia IS NULL OR ayuda_dia != ?)`)
    .bind(hoy, ahora, x.r.id, hoy).run();
  if (!meta.changes) return error('ayuda-hoy', 429);
  await despues(ctx, avisarAyuda(env, { rosario: x.r.id, peticion: x.p.id, ofrece: x.r.de_otro ? x.usuario : null }));
  return responderVista(env, x.r.id, x.usuario.id);
}

// POST /api/rosarios/:id/alargar { horas: 24|72|168 }: más tiempo de día, una sola vez.
export async function alargar(request, env, _jwks, [id]) {
  const x = await prepararConvoca(request, env, id);
  if (x.respuesta) return x.respuesta;
  const c = await request.json().catch(() => null) || {};
  if (![24, 72, 168].includes(c.horas)) return error('horas', 400);
  const cierre = sumarHorasDeDia(new Date(x.r.cierre_en), c.horas).toISOString();
  const { meta } = await env.DB.prepare('UPDATE rosarios SET cierre_en = ?, alargado = 1 WHERE id = ? AND alargado = 0').bind(cierre, x.r.id).run();
  if (!meta.changes) return error('ya-alargado', 409);
  return responderVista(env, x.r.id, x.usuario.id);
}

// GET /api/rosarios/plazo?horas=24|72|168 o ?fecha=AAAA-MM-DD: la hora de cierre antes de convocar,
// con el mismo cálculo que al convocar (la noche no cuenta). → { cierre }
export async function plazoPrevisto(request, env) {
  const { respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const q = new URL(request.url).searchParams;
  const plazo = q.has('horas') ? { horas: Number(q.get('horas')) } : q.has('fecha') ? { fecha: q.get('fecha') } : null;
  const p = plazoDe(plazo);
  return p ? json({ cierre: p.cierre.toISOString() }) : error('plazo', 400);
}
