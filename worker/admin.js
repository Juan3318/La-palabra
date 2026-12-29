// Pantalla de administración (solo Juan): solicitudes en espera y miembros de la comunidad.
// Rechazar o dar de baja borra a la persona; sus sesiones se borran con ella (ON DELETE CASCADE).
import { sumarSql, datosPanel } from './resumen.js';
import { borrarColaDeAutor, despues } from './avisos.js';
import { alDarseDeBaja } from './horas.js';
import { borrarAnotando } from './borrados.js';
import { estadoCopia } from './copia.js';
import { json, error } from './respuestas.js';
import { leerSesion, cerrarTodas } from './sesion.js';
import { avisarPaso, despues } from './avisos.js';

// Los avisos de baja de más de 30 días desaparecen aunque nadie los haya visto. También cada hora (index.js).
export const limpiarAvisosAdmin = env => env.DB.prepare('DELETE FROM avisos_admin WHERE creado_en < ?')
  .bind(new Date(Date.now() - 30 * 864e5).toISOString()).run();

// Devuelve la persona administradora, o la respuesta de error que corresponda.
async function soloAdmin(request, env) {
  const usuario = await leerSesion(env, request);
  if (!usuario) return { respuesta: error('sin-sesion', 401) };
  if (usuario.es_admin !== 1 || usuario.estado !== 'aprobado') return { respuesta: error('no-admin', 403) };
  await limpiarAvisosAdmin(env);
  return { usuario };
}

// El nombre que ve la familia: sin espacios de sobra, entre 1 y 60 caracteres. null si no vale.
function nombreValido(n) {
  if (typeof n !== 'string') return null;
  const limpio = n.replace(/\s+/g, ' ').trim();
  return limpio && limpio.length <= 60 ? limpio : null;
}

// GET /api/admin/solicitudes
export async function solicitudes(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const { results } = await env.DB.prepare("SELECT id, nombre, correo, creado_en FROM usuarios WHERE estado = 'pendiente' ORDER BY creado_en, id").all();
  return json(results);
}

// POST /api/admin/solicitudes/:id/aprobar  { nombre? }  |  /rechazar
// Al dar paso se puede poner ya el nombre con el que la verá la familia.
export async function decidir(request, env, _jwks, [id, decision], ctx) {
  const { usuario: admin, respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  if (decision === 'rechazar') {
    const espera = await env.DB.prepare("SELECT 1 FROM usuarios WHERE id = ? AND estado = 'pendiente'").bind(Number(id)).first();
    if (!espera) return error('no-existe', 404);
    const [{ meta }] = await borrarAnotando(env, 'usuario', Number(id), 0, () => [env.DB.prepare("DELETE FROM usuarios WHERE id = ? AND estado = 'pendiente'").bind(Number(id))]);
    return meta.changes ? json(null, 204) : error('no-existe', 404);
  }
  const cuerpo = await request.json().catch(() => ({})) || {};
  const nombre = cuerpo.nombre === undefined ? undefined : nombreValido(cuerpo.nombre);
  if (nombre === null) return error('nombre', 400);
  const { meta } = await env.DB.prepare("UPDATE usuarios SET estado = 'aprobado', aprobado_en = ?, nombre = COALESCE(?, nombre) WHERE id = ? AND estado = 'pendiente'")
    .bind(new Date().toISOString(), nombre ?? null, Number(id)).run();
  if (meta.changes) {
    await sumarSql(env, 'altas').run().catch(() => {});
    await despues(ctx, avisarPaso(env, Number(id), admin));
  }
  return meta.changes ? json(null, 204) : error('no-existe', 404);
}

// GET /api/admin/miembros
export async function miembros(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const { results } = await env.DB.prepare(`SELECT id, nombre, nombre_google, correo, es_admin, aprobado_en,
      (SELECT COUNT(*) FROM sesiones s WHERE s.usuario_id = usuarios.id AND s.caduca_en > ?) AS sesiones
    FROM usuarios WHERE estado = 'aprobado' ORDER BY nombre COLLATE NOCASE`).bind(new Date().toISOString()).all();
  return json(results.map(m => ({ ...m, es_admin: m.es_admin === 1 })));
}

// DELETE /api/admin/miembros/:id
export async function darDeBaja(request, env, _jwks, [id], ctx) {
  const { usuario, respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  if (Number(id) === usuario.id) return error('eres-tu', 400);
  if (!await env.DB.prepare("SELECT 1 FROM usuarios WHERE id = ? AND estado = 'aprobado'").bind(Number(id)).first()) return error('no-existe', 404);
  const decirHoras = await alDarseDeBaja(env, Number(id));
  const [, { meta }] = await borrarAnotando(env, 'usuario', Number(id), 0, () => [borrarColaDeAutor(env, Number(id)), env.DB.prepare("DELETE FROM usuarios WHERE id = ? AND estado = 'aprobado'").bind(Number(id))]);
  if (meta.changes) { await despues(ctx, decirHoras()); await sumarSql(env, 'bajas').run().catch(() => {}); }
  return meta.changes ? json(null, 204) : error('no-existe', 404);
}

// POST /api/admin/miembros/:id/cerrar-sesiones: cierra sus sesiones sin borrarla (móvil perdido).
export async function cerrarSesionesDe(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  if (Number(id) === usuario.id) return error('eres-tu', 400);
  const m = await env.DB.prepare("SELECT id FROM usuarios WHERE id = ? AND estado = 'aprobado'").bind(Number(id)).first();
  if (!m) return error('no-existe', 404);
  await cerrarTodas(env, m.id);
  return json(null, 204);
}

// PATCH /api/admin/miembros/:id  { nombre }: el administrador cambia el nombre que ve la familia.
export async function cambiarNombre(request, env, _jwks, [id]) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const cuerpo = await request.json().catch(() => null);
  const nombre = nombreValido(cuerpo && cuerpo.nombre);
  if (!nombre) return error('nombre', 400);
  const { meta } = await env.DB.prepare("UPDATE usuarios SET nombre = ? WHERE id = ? AND estado = 'aprobado'").bind(nombre, Number(id)).run();
  return meta.changes ? json({ nombre }) : error('no-existe', 404);
}

// GET /api/admin/resumen: cuántas solicitudes esperan y cuántos avisos de baja hay (el número de «Más»).
export async function resumen(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const fila = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM usuarios WHERE estado = 'pendiente') AS solicitudes, (SELECT COUNT(*) FROM avisos_admin) AS bajas").first();
  return json({ solicitudes: fila.solicitudes, bajas: fila.bajas });
}

// GET /api/admin/copia: cómo va la copia de seguridad, para «Mi perfil». null si no está puesta en marcha.
export async function copia(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const c = await estadoCopia(env);
  return json(c && { ultima: c.ultima, bien: c.bien });
}

// GET /api/admin/bajas: los avisos de baja pendientes de ver.
export async function bajas(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const { results } = await env.DB.prepare('SELECT id, tipo, nombre, creado_en FROM avisos_admin ORDER BY id DESC').all();
  return json(results);
}

// POST /api/admin/bajas/vistas  { hasta }: el administrador ya los ha visto; se borran.
export async function bajasVistas(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const cuerpo = await request.json().catch(() => null);
  const hasta = Number(cuerpo && cuerpo.hasta);
  if (!Number.isInteger(hasta) || hasta < 1) return error('hasta', 400);
  await env.DB.prepare('DELETE FROM avisos_admin WHERE id <= ?').bind(hasta).run();
  return json(null, 204);
}

// GET /api/admin/panel?desde&hasta[&cdesde&chasta][&tipo]: totales del panel, sin nombres ni textos.
export async function panel(request, env) {
  const { respuesta } = await soloAdmin(request, env);
  if (respuesta) return respuesta;
  const d = await datosPanel(env, Object.fromEntries(new URL(request.url).searchParams));
  if (d.error) return error(d.error, 400);
  const c = await estadoCopia(env);
  return json(c ? { ...d, copia: { ultima: c.ultima, bien: c.bien } } : d);
}
