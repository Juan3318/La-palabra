// Pantalla de administración (solo Juan): solicitudes en espera y miembros de la comunidad.
// Rechazar o dar de baja borra a la persona; sus sesiones se borran con ella (ON DELETE CASCADE).
import { json, error } from './respuestas.js';
import { leerSesion } from './sesion.js';

// Devuelve la persona administradora, o la respuesta de error que corresponda.
async function soloAdmin(request, env) {
  const usuario = await leerSesion(env, request);
  if (!usuario) return { respuesta: error('sin-sesion', 401) };
  if (usuario.es_admin !== 1 || usuario.estado !== 'aprobado') return { respuesta: error('no-admin', 403) };
  return { usuario };
}

// GET /api/admin/solicitudes
export async function solicitudes(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const { results } = await env.DB.prepare("SELECT id, nombre, correo, creado_en FROM usuarios WHERE estado = 'pendiente' ORDER BY creado_en, id").all();
  return json(results);
}

// POST /api/admin/solicitudes/:id/aprobar | /rechazar
export async function decidir(request, env, _jwks, [id, decision]) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const sql = decision === 'aprobar'
    ? "UPDATE usuarios SET estado = 'aprobado' WHERE id = ? AND estado = 'pendiente'"
    : "DELETE FROM usuarios WHERE id = ? AND estado = 'pendiente'";
  const { meta } = await env.DB.prepare(sql).bind(Number(id)).run();
  return meta.changes ? json(null, 204) : error('no-existe', 404);
}

// GET /api/admin/miembros
export async function miembros(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const { results } = await env.DB.prepare("SELECT id, nombre, correo, es_admin FROM usuarios WHERE estado = 'aprobado' ORDER BY nombre COLLATE NOCASE").all();
  return json(results.map(m => ({ ...m, es_admin: m.es_admin === 1 })));
}

// DELETE /api/admin/miembros/:id
export async function darDeBaja(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  if (Number(id) === usuario.id) return error('eres-tu', 400);
  const { meta } = await env.DB.prepare("DELETE FROM usuarios WHERE id = ? AND estado = 'aprobado'").bind(Number(id)).run();
  return meta.changes ? json(null, 204) : error('no-existe', 404);
}
