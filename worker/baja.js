// Baja voluntaria: «Darme de baja y borrar lo mío». Borra a la persona y todas sus sesiones.
import { sumarSql } from './resumen.js';
import { avisarBaja, borrarColaDeAutor, despues } from './avisos.js';
import { alDarseDeBaja as horas } from './horas.js';
import { alDarseDeBaja as novenas } from './novenas-solas.js';
import { alDarseDeBaja as rosarios } from './rosarios-quitar.js';
import { borrarAnotando } from './borrados.js';
import { json, error } from './respuestas.js';
import { cookieCaducada, leerSesion } from './sesion.js';

// Borra a la persona y, si alguien rezaba por lo que ella pedía, prepara cómo decírselo, sin nombre ni motivo (A80 y A104).
// Quienes seguían su novena la conservan a solas. La usan «Darme de baja» y la administración.
// Si algo de esto falla, la baja sigue adelante sin aviso: irse no puede depender de ello.
// Devuelve null si no había a quién borrar.
export async function borrarPersona(env, uid, extra = [], soloMiembro = false) {
  const fallo = e => { console.warn('baja', e && e.message); return null; };
  const decirHoras = await horas(env, uid), nov = await novenas(env, uid).catch(fallo), decirRosarios = await rosarios(env, uid).catch(fallo);
  const borrar = antes => borrarAnotando(env, 'usuario', uid, 0, () => [...antes(), borrarColaDeAutor(env, uid),
    env.DB.prepare(`DELETE FROM usuarios WHERE id = ?${soloMiembro ? " AND estado = 'aprobado'" : ''}`).bind(uid), ...extra]);
  let pasan = [], r;
  try { r = await borrar(nov ? nov.ordenes : () => []); if (nov) pasan = r[0].results; } catch (e) { if (!nov) throw e; fallo(e); r = await borrar(() => []); }
  if (!r.at(-1 - extra.length).meta.changes) return null;   // con dos bajas a la vez, avisa la que borra
  return () => Promise.all([decirHoras(), nov && nov.decir(pasan), decirRosarios && decirRosarios()].map(p => Promise.resolve(p).catch(fallo)));
}

// DELETE /api/yo
export async function darmeDeBaja(request, env, _jwks, _p, ctx) {
  const usuario = await leerSesion(env, request);
  if (!usuario) return error('sin-sesion', 401);
  // Juan se entera: solo queda su nombre y la fecha, y se borra al verlo (o a los 30 días).
  const avisos = usuario.es_admin === 1 ? [] : [env.DB.prepare('INSERT INTO avisos_admin (tipo, nombre, creado_en) VALUES (?, ?, ?)')
    .bind(usuario.estado === 'aprobado' ? 'baja' : 'retira', usuario.nombre, new Date().toISOString())];
  // Solo cuenta como baja quien ya era miembro; retirar una solicitud no es una baja.
  const total = usuario.estado === 'aprobado' ? [sumarSql(env, 'bajas')] : [];
  const decir = await borrarPersona(env, usuario.id, [...avisos, ...total]);
  if (decir) await despues(ctx, decir());
  if (usuario.estado === 'aprobado' && usuario.es_admin !== 1) await despues(ctx, avisarBaja(env, usuario.nombre));
  return json(null, 204, { 'Set-Cookie': cookieCaducada() });
}
