// Rosario a una hora: alguien propone un día y una hora, y cada uno reza desde su casa viendo quién reza con él.
// Diseño: docs/superpowers/specs/2026-12-28-rosario-a-una-hora-design.md.
// Se ve quién reza ahora, nunca quién falta: desde la hora ya no se enseña quién dijo que vendría.
// Al cerrar solo queda cuántos rezaron.
import { borrarAnotando } from './borrados.js';
import { json, error } from './respuestas.js';
import { soloMiembro, textoValido } from './familia.js';
import { crearPeticion, puedeVer, leerTexto, ALCANZA } from './peticiones.js';
import { cifrar, hayClave, leerCampo } from './cifrado.js';
import { instanteMadrid } from './rosario-tiempo.js';
import { avisar, avisarHora, despues } from './avisos.js';
import { ANONIMO } from './rosarios.js';
import { pasaTope } from './topes.js';
import { sumar } from './resumen.js';

const SERIES = new Set(['gozosos', 'luminosos', 'dolorosos', 'gloriosos']);
const MIN = 6e4;
const ANTES = 15 * MIN, MAX_DIAS = 30;                // cuándo se puede convocar
const ENTRADA = 60 * MIN, CIERRE = 90 * MIN;          // hasta cuándo se entra y cuándo se cierra
const PRESENTE = 75e3;                                // sin noticias en este tiempo, ya no se ve
const MAX_PENDIENTES = 2;
const atadoIntencion = (id, uid) => `hora:${id}:intencion:${uid}`;
const iso = t => new Date(t).toISOString();

// «el lunes 28 a las 21:00»: con el día, porque el aviso puede esperar a las 8:00.
export function cuandoTxt(empieza) {
  const f = new Date(empieza), o = { timeZone: 'Europe/Madrid' };
  const hora = f.toLocaleTimeString('es-ES', { ...o, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });
  return `el ${f.toLocaleDateString('es-ES', { ...o, weekday: 'long' })} ${f.toLocaleDateString('es-ES', { ...o, day: 'numeric' })} a las ${hora}`;
}

// { dia: 'AAAA-MM-DD', hora: 'HH:MM' } de Madrid → instante, o null si no vale.
export function empiezaDe(c, ahora = Date.now()) {
  if (typeof c.dia !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(c.dia) || typeof c.hora !== 'string' || !/^\d{2}:(00|30)$/.test(c.hora)) return null;
  const medio = new Date(c.dia + 'T00:00:00Z');
  if (isNaN(medio) || medio.toISOString().slice(0, 10) !== c.dia || c.hora < '08:30' || c.hora > '22:00') return null;
  const t = instanteMadrid(`${c.dia}T${c.hora}`).getTime();
  return t >= ahora + ANTES && t <= ahora + MAX_DIAS * 864e5 ? t : null;
}

const faseDe = (h, ahora) => {
  const t = ahora - Date.parse(h.empieza_en);
  return h.cerrado_en || t >= ENTRADA ? 'despues' : t >= 0 ? 'ahora' : 'antes';
};
const resumirNombres = l => ({ nombres: l.slice(0, 3), mas: Math.max(0, l.length - 3), ...(l.length > 3 ? { todos: l } : {}) });

async function cargar(env, id, yo) {
  const h = await env.DB.prepare('SELECT * FROM rosarios_hora WHERE id = ?').bind(id).first();
  if (!h) return null;
  const p = await puedeVer(env, h.peticion_id, yo, ALCANZA);
  return p ? { h, p } : null;
}

const gente = async (env, id) => (await env.DB.prepare(`SELECT g.*, u.nombre FROM rosario_hora_gente g JOIN usuarios u ON u.id = g.usuario_id
  WHERE g.rosario_id = ? ORDER BY COALESCE(g.unido_en, g.entro_en, g.intencion_en), g.usuario_id`).bind(id).all()).results;

// Quién reza ahora, sin contarme, y cuántos han rezado contándome.
function presencia(p, g, yo, ahora) {
  const desde = iso(ahora - PRESENTE), nombre = x => (x.usuario_id === p.autor_id && p.anonima ? ANONIMO : x.nombre);
  return { rezan: resumirNombres(g.filter(x => x.usuario_id !== yo && x.visto_en && x.visto_en > desde).map(nombre)), rezaron: g.filter(x => x.entro_en).length };
}

async function vistaDe(env, { h, p }, yo) {
  const ahora = Date.now(), fase = faseDe(h, ahora), g = await gente(env, h.id), mia = g.find(x => x.usuario_id === yo);
  const v = { id: h.id, peticion_id: h.peticion_id, autor: p.anonima ? null : p.autor_nombre, mio: p.autor_id === yo, serie: h.serie, empieza_en: h.empieza_en,
    fase, faltan: Math.max(0, Date.parse(h.empieza_en) - ahora), unido: !!(mia && mia.unido_en), intenciones: [] };
  const suya = await leerTexto(env, p.texto, p.id);
  if (suya !== null) v.intenciones.push({ texto: suya, autor: v.autor, mia: v.mio });
  if (h.cerrado_en) return { ...v, rezaron: h.n_rezaron };
  for (const x of g.filter(y => y.intencion).sort((a, b) => a.intencion_en.localeCompare(b.intencion_en))) {
    const texto = await leerCampo(env, x.intencion, atadoIntencion(h.id, x.usuario_id));
    if (texto !== null) v.intenciones.push({ texto, autor: x.intencion_anonima ? null : x.nombre, mia: x.usuario_id === yo });
  }
  if (fase === 'antes') v.unidos = resumirNombres(g.filter(x => x.unido_en && x.usuario_id !== yo).map(x => (x.usuario_id === p.autor_id && p.anonima ? ANONIMO : x.nombre)));
  else Object.assign(v, presencia(p, g, yo, ahora));
  return v;
}
const responder = async (env, id, yo) => { const x = await cargar(env, id, yo); return x ? json(await vistaDe(env, x, yo)) : error('no-existe', 404); };

// POST /api/horas { texto, para, anonima, dia, hora, serie }
export async function convocar(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const c = await request.json().catch(() => null) || {};
  if (!SERIES.has(c.serie)) return error('serie', 400);
  const t = empiezaDe(c);
  if (!t) return error('hora', 400);
  const antes = async () => {
    const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM rosarios_hora h JOIN peticiones p ON p.id = h.peticion_id
      WHERE p.autor_id = ? AND h.cerrado_en IS NULL AND h.empieza_en > ?`).bind(usuario.id, iso(Date.now())).first();
    return n >= MAX_PENDIENTES ? error('muchos-rosarios', 429) : await pasaTope(env, usuario.id, 'hora-nueva') ? null : error('muchas', 429);
  };
  const p = await crearPeticion(env, usuario, { estado: 'pide', texto: c.texto, para: c.para, anonima: c.anonima }, ctx, { avisar: false, antes });
  if (p.respuesta) return p.respuesta;
  const ya = iso(Date.now());
  let id;
  try {
    ({ id } = await env.DB.prepare('INSERT INTO rosarios_hora (peticion_id, serie, empieza_en, creado_en) VALUES (?, ?, ?, ?) RETURNING id').bind(p.id, c.serie, iso(t), ya).first());
    await env.DB.prepare('INSERT INTO rosario_hora_gente (rosario_id, usuario_id, unido_en) VALUES (?, ?, ?)').bind(id, usuario.id, ya).run();
  } catch (e) { await env.DB.prepare('DELETE FROM peticiones WHERE id = ?').bind(p.id).run(); throw e; }
  await sumar(env, 'rosarios');
  await despues(ctx, avisarHora(env, { id, cuando: cuandoTxt(t), anonima: c.anonima === true, autor: usuario.nombre, autor_id: usuario.id, todos: p.todos, ids: p.ids }));
  return json({ id, peticion_id: p.id }, 201);
}

// GET /api/horas: los que vienen o están en marcha, y los pasados de hora a quien entró, para que pueda terminar. ?cerrados=1: la memoria.
export async function listar(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const yo = usuario.id, ahora = Date.now(), memoria = new URL(request.url).searchParams.get('cerrados') === '1';
  const { results } = await env.DB.prepare(`SELECT h.*, p.texto, p.anonima, p.autor_id, u.nombre AS autor_nombre,
      EXISTS (SELECT 1 FROM rosario_hora_gente g WHERE g.rosario_id = h.id AND g.usuario_id = ? AND g.unido_en IS NOT NULL) AS unido
    FROM rosarios_hora h JOIN peticiones p ON p.id = h.peticion_id JOIN usuarios u ON u.id = p.autor_id
    WHERE ${ALCANZA} AND ${memoria ? 'h.cerrado_en IS NOT NULL' : `h.cerrado_en IS NULL AND (h.empieza_en > ? OR (h.empieza_en > ?
      AND EXISTS (SELECT 1 FROM rosario_hora_gente g WHERE g.rosario_id = h.id AND g.usuario_id = ? AND g.entro_en IS NOT NULL)))`}
    ORDER BY h.empieza_en ${memoria ? 'DESC' : ''}, h.id LIMIT 50`).bind(yo, yo, yo, ...(memoria ? [] : [iso(ahora - ENTRADA), iso(ahora - CIERRE), yo])).all();
  return json(await Promise.all(results.map(async h => ({ id: h.id, peticion_id: h.peticion_id, texto: await leerTexto(env, h.texto, h.peticion_id),
    autor: h.anonima ? null : h.autor_nombre, mio: h.autor_id === yo, serie: h.serie, empieza_en: h.empieza_en, fase: faseDe(h, ahora),
    ...(memoria ? { rezaron: h.n_rezaron } : { unido: !!h.unido }) }))));
}

// GET /api/horas/:id
export async function ver(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  return respuesta || responder(env, Number(id), usuario.id);
}

async function preparar(request, env, id, fases) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return { respuesta };
  const x = await cargar(env, Number(id), usuario.id);
  if (!x) return { respuesta: error('no-existe', 404) };
  if (!fases.includes(faseDe(x.h, Date.now()))) return { respuesta: error('fuera-de-hora', 409) };
  if (!await pasaTope(env, usuario.id, 'rosario')) return { respuesta: error('muchas', 429) };
  return { usuario, ...x };
}
const apuntar = (env, id, yo, campos, valores) => env.DB.prepare(`INSERT INTO rosario_hora_gente (rosario_id, usuario_id, ${campos.join(', ')}) VALUES (?, ?, ${campos.map(() => '?').join(', ')})
  ON CONFLICT (rosario_id, usuario_id) DO UPDATE SET ${campos.map(k => (k.endsWith('o_en') || k === 'intencion_en') && k !== 'visto_en' ? `${k} = COALESCE(${k}, excluded.${k})` : `${k} = excluded.${k}`).join(', ')}`)
  .bind(id, yo, ...valores).run();
// Quien ya no se une, no ha dejado intención ni ha rezado, no deja rastro.
const limpiar = (env, id) => env.DB.prepare('DELETE FROM rosario_hora_gente WHERE rosario_id = ? AND unido_en IS NULL AND intencion IS NULL AND entro_en IS NULL').bind(id);

// POST y DELETE /api/horas/:id/unirse: antes de la hora.
export async function unirse(request, env, _jwks, [id]) {
  const x = await preparar(request, env, id, ['antes']);
  if (x.respuesta) return x.respuesta;
  if (request.method === 'DELETE') {
    await env.DB.batch([env.DB.prepare('UPDATE rosario_hora_gente SET unido_en = NULL WHERE rosario_id = ? AND usuario_id = ?').bind(x.h.id, x.usuario.id), limpiar(env, x.h.id)]);
  } else await apuntar(env, x.h.id, x.usuario.id, ['unido_en'], [iso(Date.now())]);
  return responder(env, x.h.id, x.usuario.id);
}

// POST /api/horas/:id/presente { fin? }: estoy rezando (o acabo de terminar). → { rezan, rezaron }
// Se entra hasta una hora después; quien ya ha entrado puede terminar con calma.
export async function presente(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const x = await cargar(env, Number(id), usuario.id);
  if (!x) return error('no-existe', 404);
  const { h, p } = x, ahora = Date.now(), yo = usuario.id, { fin } = await request.json().catch(() => null) || {};
  const fase = faseDe(h, ahora);
  const dentro = !h.cerrado_en && await env.DB.prepare('SELECT 1 FROM rosario_hora_gente WHERE rosario_id = ? AND usuario_id = ? AND entro_en IS NOT NULL').bind(h.id, yo).first();
  if (fase !== 'ahora' && !dentro) return error('fuera-de-hora', 409);
  await apuntar(env, h.id, yo, ['entro_en', 'visto_en'], [iso(ahora), fin === true ? null : iso(ahora)]);
  return json(presencia(p, await gente(env, h.id), yo, ahora));
}

// PUT /api/horas/:id/intencion { texto, anonima } y DELETE: la mía. Quien convoca cambia la suya en su petición.
export async function intencion(request, env, _jwks, [id]) {
  const x = await preparar(request, env, id, ['antes', 'ahora']);
  if (x.respuesta) return x.respuesta;
  const { h, p, usuario } = x;
  if (p.autor_id === usuario.id) return error('propia', 400);
  if (request.method === 'DELETE') {
    await borrarAnotando(env, 'intencion-hora', h.id, usuario.id, () => [env.DB.prepare(`UPDATE rosario_hora_gente SET intencion = NULL, intencion_anonima = 0, intencion_en = NULL
      WHERE rosario_id = ? AND usuario_id = ?`).bind(h.id, usuario.id), limpiar(env, h.id)]);
    return responder(env, h.id, usuario.id);
  }
  const c = await request.json().catch(() => null) || {}, texto = textoValido(c.texto);
  if (!texto) return error('texto', 400);
  if (c.anonima !== undefined && typeof c.anonima !== 'boolean') return error('anonima', 400);
  if (!hayClave(env)) return error('sin-clave', 503);
  if (!await pasaTope(env, usuario.id, 'texto-cambiar')) return error('muchas', 429);
  await apuntar(env, h.id, usuario.id, ['intencion', 'intencion_anonima', 'intencion_en'],
    [await cifrar(env, texto, atadoIntencion(h.id, usuario.id)), c.anonima === true ? 1 : 0, iso(Date.now())]);
  return responder(env, h.id, usuario.id);
}

const unidosMenos = async (env, id, yo) => (await env.DB.prepare('SELECT usuario_id AS id FROM rosario_hora_gente WHERE rosario_id = ? AND unido_en IS NOT NULL AND usuario_id != ?').bind(id, yo).all()).results.map(u => u.id);
const borrarCola = (env, id) => env.DB.prepare('DELETE FROM avisos_pendientes WHERE destino = ?').bind(`hora:${id}`);

// Antes de quitarlo (o de retirar su petición): a quién hay que decírselo. Devuelve cómo avisar, para hacerlo ya borrado.
export async function alQuitar(env, h, yo, destino) {
  if (h.cerrado_en || faseDe(h, Date.now()) !== 'antes') return () => borrarCola(env, h.id).run();
  const ids = await unidosMenos(env, h.id, yo);
  return async () => {
    await borrarCola(env, h.id).run();
    await avisar(env, ids.map(a => ({ a, nivel: 'mio', cuerpo: `No habrá Rosario ${cuandoTxt(h.empieza_en)}.`, destino })));
  };
}

// Antes de una baja: los Rosarios que convocó y aún no han empezado. Los unidos lo sabrán, sin nombre ni motivo (Juan, 29 dic, A80).
// Si algo falla, la baja sigue adelante sin aviso: irse no puede depender de esto.
export async function alDarseDeBaja(env, uid) {
  try {
    const { results } = await env.DB.prepare('SELECT h.* FROM rosarios_hora h JOIN peticiones p ON p.id = h.peticion_id WHERE p.autor_id = ? AND h.cerrado_en IS NULL').bind(uid).all();
    const decir = await Promise.all(results.map(h => alQuitar(env, h, uid, 'capilla')));
    return () => Promise.all(decir.map(d => d())).catch(e => console.warn('horas baja', e && e.message));
  } catch (e) { console.warn('horas baja', e && e.message); return async () => {}; }
}

// DELETE /api/horas/:id: quien convoca lo quita antes de la hora. La petición sigue.
export async function quitar(request, env, _jwks, [id], ctx) {
  const x = await preparar(request, env, id, ['antes']);
  if (x.respuesta) return x.respuesta;
  if (x.p.autor_id !== x.usuario.id) return error('no-tuyo', 403);
  const decir = await alQuitar(env, x.h, x.usuario.id, `detalle:${x.p.id}`);
  await env.DB.prepare('DELETE FROM rosarios_hora WHERE id = ?').bind(x.h.id).run();
  await despues(ctx, decir());
  return json(null, 204);
}

// Tarea programada, a y 20 y a menos 10: el aviso de 10 minutos antes. Cada Rosario avisa una sola vez.
export async function avisarPronto(env) {
  const ahora = Date.now();
  const { results } = await env.DB.prepare(`UPDATE rosarios_hora SET avisado_en = ? WHERE avisado_en IS NULL AND cerrado_en IS NULL
    AND empieza_en > ? AND empieza_en <= ? RETURNING id, empieza_en`).bind(iso(ahora), iso(ahora), iso(ahora + 15 * MIN)).all();
  for (const h of results) {
    const min = Math.max(1, Math.round((Date.parse(h.empieza_en) - ahora) / MIN));
    await avisar(env, (await unidosMenos(env, h.id, 0)).map(a => ({ a, nivel: 'mio', ttl: 3600, cuerpo: `Dentro de ${min === 1 ? '1 minuto' : `${min} minutos`} rezáis juntos el Rosario 📿`, destino: `hora:${h.id}` })));
  }
}

// Tarea horaria: a la hora y media se cierra. Queda cuántos; si no rezó nadie, no queda nada que lo señale.
export async function cerrarHoras(env) {
  const ahora = Date.now();
  await env.DB.batch([
    env.DB.prepare(`UPDATE rosarios_hora SET cerrado_en = ?, n_rezaron = (SELECT COUNT(*) FROM rosario_hora_gente g WHERE g.rosario_id = rosarios_hora.id AND g.entro_en IS NOT NULL)
      WHERE cerrado_en IS NULL AND empieza_en <= ?`).bind(iso(ahora), iso(ahora - CIERRE)),
    env.DB.prepare('DELETE FROM rosario_hora_gente WHERE rosario_id IN (SELECT id FROM rosarios_hora WHERE cerrado_en IS NOT NULL)'),
    env.DB.prepare('DELETE FROM rosarios_hora WHERE cerrado_en IS NOT NULL AND n_rezaron = 0'),
  ]);
}
