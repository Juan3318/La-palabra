// Entrar, ver quién soy y salir.
import { sumar } from './resumen.js';
import { avisarSolicitud, despues } from './avisos.js';
import { verificarTokenGoogle } from './google.js';
import { json, error } from './respuestas.js';
import { abrirSesion, cerrarSesion, leerSesion, cerrarTodas, cookieCaducada } from './sesion.js';

// Lo único que la app ve de sí misma: nunca el identificador de Google ni el correo.
export const publico = u => ({ nombre: u.nombre, estado: u.estado, es_admin: u.es_admin === 1 });

const esAdmin = (env, correo) => {
  const admin = (env.ADMIN_CORREO || '').trim().toLowerCase();
  return admin !== '' && admin === correo.trim().toLowerCase();
};

// POST /api/entrar  { credential, consentimiento }
export async function entrar(request, env, jwks, ctx) {
  const cuerpo = await request.json().catch(() => null);
  if (!cuerpo || typeof cuerpo.credential !== 'string') return error('cuerpo', 400);
  if (typeof cuerpo.consentimiento !== 'string' || !cuerpo.consentimiento) return error('consentimiento', 400);

  let google;
  try { google = await verificarTokenGoogle(cuerpo.credential, { clientId: env.GOOGLE_CLIENT_ID, jwks }); }
  catch { return error('token', 401); }

  const admin = esAdmin(env, google.correo);
  const ahora = new Date().toISOString();
  // Una sola instrucción («insertar o, si ya existe, actualizar»): así dos toques seguidos en el
  // botón de Google no chocan. Si ya existía, se actualizan correo y consentimiento; el estado se
  // respeta, salvo para el administrador, que siempre queda aprobado.
  // El nombre que ve la familia («nombre») solo se pone al darse de alta: después es cosa del
  // administrador. El de Google («nombre_google») se actualiza en cada entrada.
  const usuario = await env.DB.prepare(`INSERT INTO usuarios (google_sub, correo, nombre, nombre_google, estado, es_admin, consentimiento_version, consentimiento_en, creado_en, aprobado_en)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (google_sub) DO UPDATE SET correo = excluded.correo, nombre_google = excluded.nombre_google,
      consentimiento_version = excluded.consentimiento_version, consentimiento_en = excluded.consentimiento_en, es_admin = excluded.es_admin,
      estado = CASE WHEN excluded.es_admin = 1 THEN 'aprobado' ELSE usuarios.estado END,
      aprobado_en = COALESCE(usuarios.aprobado_en, CASE WHEN excluded.es_admin = 1 THEN excluded.aprobado_en END)
    RETURNING *`)
    .bind(google.sub, google.correo, google.nombre, google.nombre, admin ? 'aprobado' : 'pendiente', admin ? 1 : 0, cuerpo.consentimiento, ahora, ahora, admin ? ahora : null).first();
  if (usuario.creado_en === ahora && usuario.estado === 'pendiente') {   // solo la primera vez
    await sumar(env, 'solicitudes');
    await despues(ctx, avisarSolicitud(env, usuario.nombre));
  }
  return json(publico(usuario), 200, { 'Set-Cookie': await abrirSesion(env, usuario.id) });
}

// GET /api/yo
export async function yo(request, env) {
  const usuario = await leerSesion(env, request);
  return usuario ? json(publico(usuario)) : error('sin-sesion', 401);
}

// POST /api/salir-todos: cierra la sesión en todos los móviles de la persona, también en este.
export async function salirTodos(request, env) {
  const usuario = await leerSesion(env, request);
  if (!usuario) return error('sin-sesion', 401);
  await cerrarTodas(env, usuario.id);
  return json(null, 204, { 'Set-Cookie': cookieCaducada() });
}

// POST /api/salir
export async function salir(request, env) {
  return json(null, 204, { 'Set-Cookie': await cerrarSesion(env, request) });
}
