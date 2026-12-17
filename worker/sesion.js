// Sesiones propias: tras entrar con Google, el móvil guarda una cookie con un número aleatorio
// largo. En la base de datos solo se guarda su huella (SHA-256): quien viera la base de datos
// no podría hacerse pasar por nadie.
import { error } from './respuestas.js';

const NOMBRE = 'pl_sesion';
const DURACION = 180 * 24 * 3600;               // 180 días, en segundos
const ATRIBUTOS = 'HttpOnly; Secure; SameSite=Lax; Path=/api';

async function huella(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tokenDe(request) {
  const cookies = request.headers.get('Cookie') || '';
  const par = cookies.split(';').map(c => c.trim()).find(c => c.startsWith(NOMBRE + '='));
  return par ? par.slice(NOMBRE.length + 1) : null;
}

// Abre una sesión para la persona y devuelve la cabecera Set-Cookie.
export async function abrirSesion(env, usuarioId) {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const ahora = new Date();
  const caduca = new Date(ahora.getTime() + DURACION * 1000).toISOString();
  await env.DB.batch([
    // De paso se borran las sesiones caducadas de todos: no sirven y no hay por qué guardarlas.
    env.DB.prepare('DELETE FROM sesiones WHERE caduca_en <= ?').bind(ahora.toISOString()),
    env.DB.prepare('INSERT INTO sesiones (token_hash, usuario_id, caduca_en) VALUES (?, ?, ?)').bind(await huella(token), usuarioId, caduca),
  ]);
  return `${NOMBRE}=${token}; ${ATRIBUTOS}; Max-Age=${DURACION}`;
}

// La persona de la sesión (fila de usuarios), o null si no hay sesión válida.
export async function leerSesion(env, request) {
  const token = tokenDe(request);
  if (!token) return null;
  return env.DB.prepare('SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ? AND s.caduca_en > ?')
    .bind(await huella(token), new Date().toISOString()).first();
}

// Borra la sesión de esta petición y devuelve la cookie ya caducada.
export async function cerrarSesion(env, request) {
  const token = tokenDe(request);
  if (token) await env.DB.prepare('DELETE FROM sesiones WHERE token_hash = ?').bind(await huella(token)).run();
  return cookieCaducada();
}

// Cierra todas las sesiones de una persona (móvil perdido, por ejemplo).
export async function cerrarTodas(env, usuarioId) {
  // También sus avisos: un móvil perdido no debe seguir enseñando novedades de la familia.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(usuarioId),
    env.DB.prepare('DELETE FROM suscripciones WHERE usuario_id = ?').bind(usuarioId),
  ]);
}

export const cookieCaducada = () => `${NOMBRE}=; ${ATRIBUTOS}; Max-Age=0`;

// Las peticiones que cambian algo (POST, DELETE) solo se aceptan desde la propia app:
// el navegador siempre envía Origin en ellas, y una web ajena no puede falsearlo.
export function comprobarOrigen(request) {
  if (request.method === 'GET') return null;
  return request.headers.get('Origin') === new URL(request.url).origin ? null : error('origen', 403);
}
