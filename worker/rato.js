// «Un rato por todos»: las intenciones de la familia, de una en una, y la vela por todas.
// Rezar el rato no deja rastro: no se guarda ni se cuenta. Solo la vela por todas enciende velas, como una vela normal.
import { json, error } from './respuestas.js';
import { soloMiembro } from './familia.js';
import { hayClave } from './cifrado.js';
import { VISIBLE, hoyMadrid, leerTexto, puedeVer } from './peticiones.js';
import { sumar } from './resumen.js';
import { avisarVela, despues } from './avisos.js';

const MAX = 10, MAX_IDS = 20;

// Primero hasta 10 de otros (recientes primero); al final, hasta 10 mías. Sin las que no se pueden leer.
export async function intencionesDe(env, yo) {
  const sql = otros => `SELECT p.id, p.texto, p.anonima, p.autor_id, u.nombre AS autor FROM peticiones p JOIN usuarios u ON u.id = p.autor_id
    WHERE p.estado = 'pide' AND p.autor_id ${otros ? '!=' : '='} ? AND ${VISIBLE} ORDER BY p.creada_en DESC, p.id DESC LIMIT ${MAX * 2}`;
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
export async function velasPorTodas(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const ids = (await request.json().catch(() => null) || {}).ids;
  if (!Array.isArray(ids) || ids.length > MAX_IDS || !ids.every(Number.isInteger)) return error('ids', 400);
  let encendidas = 0;
  for (const id of new Set(ids)) {
    const f = await puedeVer(env, id, usuario.id);
    if (!f || f.autor_id === usuario.id || f.estado !== 'pide') continue;
    const { meta } = await env.DB.prepare('INSERT OR IGNORE INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, ?, ?)')
      .bind(f.id, usuario.id, hoyMadrid(), new Date().toISOString()).run();
    if (!meta.changes) continue;
    encendidas++;
    await sumar(env, 'velas');
    await despues(ctx, avisarVela(env, f.id, usuario.nombre));
  }
  return json({ encendidas });
}
