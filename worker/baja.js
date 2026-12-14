// Baja voluntaria: «Darme de baja y borrar lo mío». Borra a la persona y todas sus sesiones.
import { json, error } from './respuestas.js';
import { cookieCaducada, leerSesion } from './sesion.js';

// DELETE /api/yo
export async function darmeDeBaja(request, env) {
  const usuario = await leerSesion(env, request);
  if (!usuario) return error('sin-sesion', 401);
  // Juan se entera: solo queda su nombre y la fecha, y se borra al verlo (o a los 30 días).
  const avisos = usuario.es_admin === 1 ? [] : [env.DB.prepare('INSERT INTO avisos_admin (tipo, nombre, creado_en) VALUES (?, ?, ?)')
    .bind(usuario.estado === 'aprobado' ? 'baja' : 'retira', usuario.nombre, new Date().toISOString())];
  await env.DB.batch([env.DB.prepare('DELETE FROM usuarios WHERE id = ?').bind(usuario.id), ...avisos]);
  return json(null, 204, { 'Set-Cookie': cookieCaducada() });
}
