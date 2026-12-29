// Baja voluntaria: «Darme de baja y borrar lo mío». Borra a la persona y todas sus sesiones.
import { sumarSql } from './resumen.js';
import { avisarBaja, borrarColaDeAutor, despues } from './avisos.js';
import { alDarseDeBaja } from './horas.js';
import { borrarAnotando } from './borrados.js';
import { json, error } from './respuestas.js';
import { cookieCaducada, leerSesion } from './sesion.js';

// DELETE /api/yo
export async function darmeDeBaja(request, env, _jwks, _p, ctx) {
  const usuario = await leerSesion(env, request);
  if (!usuario) return error('sin-sesion', 401);
  // Juan se entera: solo queda su nombre y la fecha, y se borra al verlo (o a los 30 días).
  const avisos = usuario.es_admin === 1 ? [] : [env.DB.prepare('INSERT INTO avisos_admin (tipo, nombre, creado_en) VALUES (?, ?, ?)')
    .bind(usuario.estado === 'aprobado' ? 'baja' : 'retira', usuario.nombre, new Date().toISOString())];
  // Solo cuenta como baja quien ya era miembro; retirar una solicitud no es una baja.
  const total = usuario.estado === 'aprobado' ? [sumarSql(env, 'bajas')] : [];
  const decirHoras = await alDarseDeBaja(env, usuario.id);
  const [, { meta }] = await borrarAnotando(env, 'usuario', usuario.id, 0, () => [borrarColaDeAutor(env, usuario.id), env.DB.prepare('DELETE FROM usuarios WHERE id = ?').bind(usuario.id), ...avisos, ...total]);
  if (meta.changes) await despues(ctx, decirHoras());   // con dos bajas a la vez, avisa la que borra
  if (usuario.estado === 'aprobado' && usuario.es_admin !== 1) await despues(ctx, avisarBaja(env, usuario.nombre));
  return json(null, 204, { 'Set-Cookie': cookieCaducada() });
}
