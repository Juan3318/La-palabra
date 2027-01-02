// «Contar cómo va» (novedades) y reacciones. Cuelgan de la petición: quien no ve la petición
// recibe 404, igual que en el detalle. El texto de cada novedad va cifrado y atado a ella.
import { json, error } from './respuestas.js';
import { soloMiembro, textoValido } from './familia.js';
import { cifrar, leerCampo, esCifrado, hayClave } from './cifrado.js';
import { pasaTope } from './topes.js';
import { sumar } from './resumen.js';
import { VISIBLE } from './peticiones.js';
import { avisarNovedad, despues } from './avisos.js';

export const atadoNovedad = id => `novedad:${id}:texto`;

// POST /api/peticiones/:id/novedades { texto }: solo su autor y mientras pide oración.
export async function contarNovedad(request, env, _jwks, [id], ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const p = await env.DB.prepare('SELECT id, estado FROM peticiones WHERE id = ? AND autor_id = ?').bind(Number(id), usuario.id).first();
  if (!p) return error('no-existe', 404);
  if (p.estado !== 'pide') return error('gracias', 400);
  if (!hayClave(env)) return error('sin-clave', 503);
  const texto = textoValido((await request.json().catch(() => null) || {}).texto);
  if (!texto) return error('texto', 400);
  if (!await pasaTope(env, usuario.id, 'novedad')) return error('muchas', 429);
  // Primero la fila (para tener su número) y después el texto, cifrado y atado a ella.
  const fila = await env.DB.prepare("INSERT INTO novedades (peticion_id, texto, creada_en) VALUES (?, '', ?) RETURNING id")
    .bind(p.id, new Date().toISOString()).first();
  try {
    await env.DB.prepare('UPDATE novedades SET texto = ? WHERE id = ?').bind(await cifrar(env, texto, atadoNovedad(fila.id)), fila.id).run();
  } catch (e) { await env.DB.prepare('DELETE FROM novedades WHERE id = ?').bind(fila.id).run(); throw e; }
  await env.DB.prepare('UPDATE peticiones SET renovada_en = ? WHERE id = ?').bind(new Date().toISOString(), p.id).run();   // quien cuenta cómo va sigue pidiendo
  await sumar(env, 'novedades');
  await despues(ctx, avisarNovedad(env, p.id));
  return json({ id: fila.id }, 201);
}

// PATCH /api/novedades/:id { texto }: solo el autor de la petición, también ya dadas las gracias.
// Corrige lo contado; no vuelve a avisar a nadie.
export async function cambiarNovedad(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const n = await env.DB.prepare(`SELECT n.id FROM novedades n JOIN peticiones p ON p.id = n.peticion_id
      WHERE n.id = ? AND p.autor_id = ? AND n.texto != ''`).bind(Number(id), usuario.id).first();
  if (!n) return error('no-existe', 404);
  if (!hayClave(env)) return error('sin-clave', 503);
  const texto = textoValido((await request.json().catch(() => null) || {}).texto);
  if (!texto) return error('texto', 400);
  if (!await pasaTope(env, usuario.id, 'texto-cambiar')) return error('muchas', 429);
  await env.DB.prepare('UPDATE novedades SET texto = ? WHERE id = ?').bind(await cifrar(env, texto, atadoNovedad(n.id)), n.id).run();
  return json({ id: n.id });
}

// Las novedades de una petición tal como las ve esta persona: de la más reciente a la más antigua.
// Su autor ve además quién ha reaccionado; los demás, solo su propia reacción.
export async function novedadesDe(env, peticionId, yo, mia) {
  const { results } = await env.DB.prepare(`SELECT n.id, n.texto, n.creada_en,
      (SELECT r FROM reacciones x WHERE x.novedad_id = n.id AND x.usuario_id = ?) AS mi_reaccion
      FROM novedades n WHERE n.peticion_id = ? ORDER BY n.creada_en DESC, n.id DESC`).bind(yo, peticionId).all();
  const lista = [];
  for (const f of results) {
    const texto = esCifrado(f.texto) ? await leerCampo(env, f.texto, atadoNovedad(f.id)) : null;
    if (texto === null) continue;   // dañada o movida de sitio: se omite
    const n = { id: f.id, texto, creada_en: f.creada_en, mi_reaccion: f.mi_reaccion || null };
    if (mia) n.reacciones = await quienReacciona(env, 'novedad_id', f.id);
    lista.push(n);
  }
  return lista;
}

// [{ nombre, r }] de una novedad o de una acción de gracias (solo para su autor).
export async function quienReacciona(env, columna, id) {
  const { results } = await env.DB.prepare(`SELECT u.nombre, x.r, x.creada_en AS cuando FROM reacciones x JOIN usuarios u ON u.id = x.usuario_id
    WHERE x.${columna === 'novedad_id' ? 'novedad_id' : 'peticion_id'} = ? ORDER BY x.creada_en`).bind(id).all();
  return results;
}

const REACCIONES = new Set(['rezo', 'acompano', 'gracias']);

// PUT /api/reacciones { novedad: id } | { gracias: peticionId }, r: 'rezo'|'acompano'|'gracias'|null
// Una por persona y cosa: otra la cambia; null la quita. Nunca en lo propio ni en lo que no se ve.
// No avisa al móvil: le llega al autor en «Para ti».
export async function reaccionar(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const c = await request.json().catch(() => null) || {};
  const r = c.r === null ? null : c.r;
  if (r !== null && !REACCIONES.has(r)) return error('r', 400);
  const esNovedad = c.novedad !== undefined, esGracias = c.gracias !== undefined;
  if (esNovedad === esGracias || !Number.isInteger(esNovedad ? c.novedad : c.gracias)) return error('objeto', 400);
  const yo = usuario.id;
  // La petición de la que cuelga, si la veo y no es mía.
  const p = esNovedad
    ? await env.DB.prepare(`SELECT p.id, p.autor_id, p.estado FROM novedades n JOIN peticiones p ON p.id = n.peticion_id WHERE n.id = ? AND ${VISIBLE}`).bind(c.novedad, yo, yo).first()
    : await env.DB.prepare(`SELECT p.id, p.autor_id, p.estado FROM peticiones p WHERE p.id = ? AND ${VISIBLE}`).bind(c.gracias, yo, yo).first();
  if (!p || p.autor_id === yo || (esGracias && p.estado !== 'gracias')) return error('no-existe', 404);
  if (!await pasaTope(env, yo, 'reaccion')) return error('muchas', 429);
  const col = esNovedad ? 'novedad_id' : 'peticion_id', id = esNovedad ? c.novedad : c.gracias;
  const previa = await env.DB.prepare(`SELECT r FROM reacciones WHERE ${col} = ? AND usuario_id = ?`).bind(id, yo).first();
  const ordenes = [env.DB.prepare(`DELETE FROM reacciones WHERE ${col} = ? AND usuario_id = ?`).bind(id, yo)];
  if (r) ordenes.push(env.DB.prepare(`INSERT INTO reacciones (${col}, usuario_id, r, creada_en) VALUES (?, ?, ?, ?)`).bind(id, yo, r, new Date().toISOString()));
  await env.DB.batch(ordenes);
  if (r && !previa) await sumar(env, 'reacciones');   // el panel cuenta reacciones nuevas, no cambios
  return json({ r });
}
