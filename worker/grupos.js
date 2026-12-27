// Mis grupos: listas de personas que cada miembro crea para sí. Solo las ve su dueño.
import { borrarAnotando } from './borrados.js';
import { json, error } from './respuestas.js';
import { soloMiembro, textoValido } from './familia.js';
import { cifrar, leerCampo, hayClave } from './cifrado.js';
import { pasaTope } from './topes.js';

// El nombre del grupo («Por la quimio de mamá») puede decir mucho: se guarda cifrado y atado al grupo.
const atadoGrupo = id => `grupo:${id}:nombre`;

const MAX_MIEMBROS = 50;

// De 1 a 50 miembros aprobados, distintos de mí. Devuelve los ids sin repetir, o null si alguno no vale.
export async function miembrosValidos(env, ids, yoId) {
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) return null;
  const unicos = [...new Set(ids)];
  if (!unicos.length || unicos.length > MAX_MIEMBROS || unicos.includes(yoId)) return null;
  const { results } = await env.DB.prepare(`SELECT id FROM usuarios WHERE estado = 'aprobado' AND id IN (${unicos.map(() => '?').join(',')})`)
    .bind(...unicos).all();
  return results.length === unicos.length ? unicos.sort((a, b) => a - b) : null;
}

async function leerCuerpo(request, env, usuario) {
  const cuerpo = await request.json().catch(() => null) || {};
  const nombre = textoValido(cuerpo.nombre, 40);
  if (!nombre) return { respuesta: error('nombre', 400) };
  const miembros = await miembrosValidos(env, cuerpo.miembros, usuario.id);
  if (!miembros) return { respuesta: error('miembros', 400) };
  return { nombre, miembros };
}

const insertarMiembros = (env, grupoId, miembros) =>
  miembros.map(m => env.DB.prepare('INSERT INTO grupo_miembros (grupo_id, usuario_id) VALUES (?, ?)').bind(grupoId, m));

// GET /api/grupos
export async function misGrupos(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const { results } = await env.DB.prepare(`SELECT g.id, g.nombre, gm.usuario_id FROM grupos g
    LEFT JOIN grupo_miembros gm ON gm.grupo_id = g.id WHERE g.dueno_id = ? ORDER BY g.id, gm.usuario_id`).bind(usuario.id).all();
  const grupos = new Map();
  for (const f of results) {
    if (!grupos.has(f.id)) grupos.set(f.id, { id: f.id, nombre: await leerCampo(env, f.nombre, atadoGrupo(f.id)), miembros: [] });
    if (f.usuario_id != null) grupos.get(f.id).miembros.push(f.usuario_id);
  }
  return json([...grupos.values()].filter(g => g.nombre !== null).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })));
}

// POST /api/grupos { nombre, miembros }
export async function crearGrupo(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  if (!hayClave(env)) return error('sin-clave', 503);
  const c = await leerCuerpo(request, env, usuario);
  if (c.respuesta) return c.respuesta;
  if (!await pasaTope(env, usuario.id, 'grupo-crear')) return error('muchos', 429);
  const g = await env.DB.prepare("INSERT INTO grupos (dueno_id, nombre, creado_en) VALUES (?, '', ?) RETURNING id")
    .bind(usuario.id, new Date().toISOString()).first();
  await env.DB.batch([env.DB.prepare('UPDATE grupos SET nombre = ? WHERE id = ?').bind(await cifrar(env, c.nombre, atadoGrupo(g.id)), g.id),
    ...insertarMiembros(env, g.id, c.miembros)]);
  return json({ id: g.id }, 201);
}

// PATCH /api/grupos/:id { nombre, miembros }
export async function cambiarGrupo(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const g = await env.DB.prepare('SELECT id FROM grupos WHERE id = ? AND dueno_id = ?').bind(Number(id), usuario.id).first();
  if (!g) return error('no-existe', 404);
  if (!hayClave(env)) return error('sin-clave', 503);
  const c = await leerCuerpo(request, env, usuario);
  if (c.respuesta) return c.respuesta;
  if (!await pasaTope(env, usuario.id, 'grupo-cambiar')) return error('muchos', 429);
  await env.DB.batch([
    env.DB.prepare('UPDATE grupos SET nombre = ? WHERE id = ?').bind(await cifrar(env, c.nombre, atadoGrupo(g.id)), g.id),
    env.DB.prepare('DELETE FROM grupo_miembros WHERE grupo_id = ?').bind(g.id),
    ...insertarMiembros(env, g.id, c.miembros),
  ]);
  return json({ id: g.id });
}

// DELETE /api/grupos/:id
export async function borrarGrupo(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const [{ meta }] = await borrarAnotando(env, 'grupo', Number(id), usuario.id, () => [env.DB.prepare('DELETE FROM grupos WHERE id = ? AND dueno_id = ?').bind(Number(id), usuario.id)]);
  return meta.changes ? json(null, 204) : error('no-existe', 404);
}
