// Baja voluntaria: «Darme de baja y borrar lo mío». Borra a la persona y todas sus sesiones.
import { json, error } from './respuestas.js';
import { cookieCaducada, leerSesion } from './sesion.js';

// DELETE /api/yo
export async function darmeDeBaja(request, env) {
  const usuario = await leerSesion(env, request);
  if (!usuario) return error('sin-sesion', 401);
  await env.DB.prepare('DELETE FROM usuarios WHERE id = ?').bind(usuario.id).run();
  return json(null, 204, { 'Set-Cookie': cookieCaducada() });
}
