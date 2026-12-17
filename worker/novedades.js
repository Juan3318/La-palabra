// «Contar cómo va» (novedades) y reacciones. Cuelgan de la petición: quien no ve la petición
// recibe 404, igual que en el detalle. El texto de cada novedad va cifrado y atado a ella.
import { json, error } from './respuestas.js';
import { soloMiembro, textoValido } from './familia.js';
import { cifrar, leerCampo, esCifrado, hayClave } from './cifrado.js';
import { pasaTope } from './topes.js';
import { sumar } from './resumen.js';

export const atadoNovedad = id => `novedad:${id}:texto`;

// POST /api/peticiones/:id/novedades { texto }: solo su autor y mientras pide oración.
export async function contarNovedad(request, env, _jwks, [id]) {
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
  await sumar(env, 'novedades');
  return json({ id: fila.id }, 201);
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
  const { results } = await env.DB.prepare(`SELECT u.nombre, x.r FROM reacciones x JOIN usuarios u ON u.id = x.usuario_id
    WHERE x.${columna === 'novedad_id' ? 'novedad_id' : 'peticion_id'} = ? ORDER BY x.creada_en`).bind(id).all();
  return results;
}
