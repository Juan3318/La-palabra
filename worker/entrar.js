// Entrar, ver quién soy y salir.
import { verificarTokenGoogle } from './google.js';
import { json, error } from './respuestas.js';
import { abrirSesion, cerrarSesion, leerSesion } from './sesion.js';

// Lo único que la app ve de sí misma: nunca el identificador de Google ni el correo.
export const publico = u => ({ nombre: u.nombre, estado: u.estado, es_admin: u.es_admin === 1 });

const esAdmin = (env, correo) => {
  const admin = (env.ADMIN_CORREO || '').trim().toLowerCase();
  return admin !== '' && admin === correo.trim().toLowerCase();
};

// POST /api/entrar  { credential, consentimiento }
export async function entrar(request, env, jwks) {
  const cuerpo = await request.json().catch(() => null);
  if (!cuerpo || typeof cuerpo.credential !== 'string') return error('cuerpo', 400);
  if (typeof cuerpo.consentimiento !== 'string' || !cuerpo.consentimiento) return error('consentimiento', 400);

  let google;
  try { google = await verificarTokenGoogle(cuerpo.credential, { clientId: env.GOOGLE_CLIENT_ID, jwks }); }
  catch { return error('token', 401); }

  const admin = esAdmin(env, google.correo);
  const ahora = new Date().toISOString();
  let usuario = await env.DB.prepare('SELECT * FROM usuarios WHERE google_sub = ?').bind(google.sub).first();
  if (!usuario) {
    usuario = await env.DB.prepare(`INSERT INTO usuarios (google_sub, correo, nombre, estado, es_admin, consentimiento_version, consentimiento_en, creado_en)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`)
      .bind(google.sub, google.correo, google.nombre, admin ? 'aprobado' : 'pendiente', admin ? 1 : 0, cuerpo.consentimiento, ahora, ahora).first();
  } else {
    // Ya existía: se actualiza el correo (puede cambiar en Google) y el consentimiento; el estado se respeta.
    usuario = await env.DB.prepare(`UPDATE usuarios SET correo = ?, consentimiento_version = ?, consentimiento_en = ?,
      estado = CASE WHEN ? THEN 'aprobado' ELSE estado END, es_admin = ? WHERE id = ? RETURNING *`)
      .bind(google.correo, cuerpo.consentimiento, ahora, admin ? 1 : 0, admin ? 1 : 0, usuario.id).first();
  }
  return json(publico(usuario), 200, { 'Set-Cookie': await abrirSesion(env, usuario.id) });
}

// GET /api/yo
export async function yo(request, env) {
  const usuario = await leerSesion(env, request);
  return usuario ? json(publico(usuario)) : error('sin-sesion', 401);
}

// POST /api/salir
export async function salir(request, env) {
  return json(null, 204, { 'Set-Cookie': await cerrarSesion(env, request) });
}
