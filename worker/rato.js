// «Un rato por todos»: las intenciones de la familia, de una en una, y la vela por todas.
// Rezar el rato no deja rastro: no se guarda ni se cuenta. Solo la vela por todas enciende velas, como una vela normal.
import { json, error } from './respuestas.js';
import { soloMiembro } from './familia.js';
import { hayClave } from './cifrado.js';
import { VISIBLE, EN_REPOSO, hoyMadrid, leerTexto } from './peticiones.js';
import { avisarVelas, despues } from './avisos.js';
import { sumar } from './resumen.js';

const MAX = 10, MAX_IDS = 20;

// Primero hasta 10 de otros (recientes primero); al final, hasta 10 mías. Sin las que no se pueden leer.
export async function intencionesDe(env, yo) {
  const sql = otros => `SELECT p.id, p.texto, p.anonima, p.autor_id, u.nombre AS autor FROM peticiones p JOIN usuarios u ON u.id = p.autor_id
    WHERE p.estado = 'pide' AND p.autor_id ${otros ? '!=' : '='} ? AND ${VISIBLE} AND NOT ${EN_REPOSO} ORDER BY p.creada_en DESC, p.id DESC LIMIT ${MAX * 2}`;
  const [de, mias] = (await env.DB.batch([env.DB.prepare(sql(true)).bind(yo, yo, yo), env.DB.prepare(sql(false)).bind(yo, yo, yo)])).map(r => r.results);
  const leer = async (filas, mia) => {
    const lista = [];
    for (const f of filas) {
      if (lista.length === MAX) break;
      const texto = await leerTexto(env, f.texto, f.id);
      if (texto !== null) lista.push({ id: f.id, texto, autor: mia || !f.anonima ? f.autor : null, mia });
    }
    return lista;
  };
  return [...await leer(de, false), ...await leer(mias, true)];
}

// GET /api/rato
export async function rato(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  if (!hayClave(env)) return error('sin-clave', 503);
  return json({ intenciones: await intencionesDe(env, usuario.id) });
}

// POST /api/rato/velas { ids }: mi vela de hoy en cada una de esas intenciones que veo, de otro y en «pide».
// Pocas consultas aunque sean 20 (límite de consultas por petición en D1): se filtra de una vez y se enciende de una vez.
export async function velasPorTodas(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const ids = (await request.json().catch(() => null) || {}).ids;
  if (!Array.isArray(ids) || ids.length > MAX_IDS || !ids.every(n => Number.isSafeInteger(n) && n > 0)) return error('ids', 400);
  if (!ids.length) return json({ encendidas: 0 });
  const yo = usuario.id;
  const { results } = await env.DB.prepare(`SELECT p.id FROM peticiones p WHERE p.id IN (SELECT value FROM json_each(?))
    AND p.estado = 'pide' AND p.autor_id != ? AND ${VISIBLE}`).bind(JSON.stringify([...new Set(ids)]), yo, yo, yo).all();
  const nuevas = await encenderVarias(env, usuario, results.map(f => f.id), ctx);
  return json({ encendidas: nuevas.length });
}

// Enciende la vela de hoy en cada petición de «ids» (ya comprobadas: las ve, piden y no son suyas).
// Una sola instrucción: RETURNING solo devuelve las que se han encendido ahora (no las que ya lo estaban hoy),
// y solo esas se cuentan y se avisan, como una vela normal. → ids encendidas ahora.
async function encenderVarias(env, usuario, ids, ctx) {
  if (!ids.length) return [];
  const hoy = hoyMadrid();
  const { results: hechas } = await env.DB.prepare(`INSERT OR IGNORE INTO velas (peticion_id, usuario_id, dia, creada_en)
    SELECT value, ?, ?, ? FROM json_each(?) RETURNING peticion_id`).bind(usuario.id, hoy, new Date().toISOString(), JSON.stringify(ids)).all();
  const nuevas = hechas.map(f => f.peticion_id);
  if (nuevas.length) {
    try {
      await env.DB.prepare('INSERT INTO resumen_dia (dia, velas) VALUES (?1, ?2) ON CONFLICT (dia) DO UPDATE SET velas = velas + ?2').bind(hoy, nuevas.length).run();
    } catch (e) { console.warn('resumen', 'velas', e); }   // contar nunca estropea la oración
    await despues(ctx, avisarVelas(env, nuevas, usuario));
  }
  return nuevas;
}

/* RU-10 (23 dic): el Rosario rezado solo, desde Hoy, ofrecido por lo que vive la familia.
   POST /api/rosario/ofrecido { pide?: [id], gracias?: [id], todas?: true }
   Al terminar el Rosario: la vela de hoy en cada petición elegida (o en todas las abiertas que veo, con
   «todas»), y «🙌 ¡Gracias a Dios!» en cada acción de gracias elegida, solo si no había reaccionado ya.
   Nada nuevo se avisa: quien pidió recibe la vela de siempre; la reacción no suena. Nadie sabe que fue un Rosario.
   → { velas: peticiones con mi vela de hoy encendida, gracias: acciones de gracias con mi «¡Gracias a Dios!» } */
const MAX_OFRECIDO = 100;
const idsValidos = v => v === undefined || (Array.isArray(v) && v.length <= MAX_OFRECIDO && v.every(n => Number.isSafeInteger(n) && n > 0));
export async function ofrecido(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const c = await request.json().catch(() => null) || {};
  if (!idsValidos(c.pide) || !idsValidos(c.gracias) || (c.todas !== undefined && c.todas !== true)) return error('ids', 400);
  if (!c.todas && !(c.pide || []).length && !(c.gracias || []).length) return error('ids', 400);
  const yo = usuario.id;
  const pide = c.todas
    ? (await env.DB.prepare(`SELECT p.id FROM peticiones p WHERE p.estado = 'pide' AND p.autor_id != ? AND ${VISIBLE}
        ORDER BY p.creada_en DESC LIMIT ${MAX_OFRECIDO}`).bind(yo, yo, yo).all()).results
    : (c.pide || []).length ? (await env.DB.prepare(`SELECT p.id FROM peticiones p WHERE p.id IN (SELECT value FROM json_each(?))
        AND p.estado = 'pide' AND p.autor_id != ? AND ${VISIBLE}`).bind(JSON.stringify([...new Set(c.pide)]), yo, yo, yo).all()).results : [];
  await encenderVarias(env, usuario, pide.map(f => f.id), ctx);
  const gracias = (c.gracias || []).length ? (await env.DB.prepare(`SELECT p.id FROM peticiones p WHERE p.id IN (SELECT value FROM json_each(?))
    AND p.estado = 'gracias' AND p.autor_id != ? AND ${VISIBLE}`).bind(JSON.stringify([...new Set(c.gracias)]), yo, yo, yo).all()).results : [];
  let conGracias = 0;
  if (gracias.length) {
    const { results: puestas } = await env.DB.prepare(`INSERT OR IGNORE INTO reacciones (peticion_id, usuario_id, r, creada_en)
      SELECT value, ?, 'gracias', ? FROM json_each(?) RETURNING peticion_id`).bind(yo, new Date().toISOString(), JSON.stringify(gracias.map(f => f.id))).all();
    for (let i = 0; i < puestas.length; i++) await sumar(env, 'reacciones');
    // Las que ya tenían mi «¡Gracias a Dios!» también cuentan; las que tenían otra reacción se respetan y no cuentan.
    conGracias = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM reacciones WHERE usuario_id = ? AND r = 'gracias'
      AND peticion_id IN (SELECT value FROM json_each(?))`).bind(yo, JSON.stringify(gracias.map(f => f.id))).first()).n;
  }
  const velas = pide.length ? (await env.DB.prepare(`SELECT COUNT(*) AS n FROM velas WHERE usuario_id = ? AND dia = ?
    AND peticion_id IN (SELECT value FROM json_each(?))`).bind(yo, hoyMadrid(), JSON.stringify(pide.map(f => f.id))).first()).n : 0;
  return json({ velas, gracias: conGracias });
}
