// Lo común de La capilla para quien ya está dentro: comprobar que es miembro, validar textos
// y la lista de la familia (para elegir personas y hacer grupos).
import { json, error } from './respuestas.js';
import { leerSesion } from './sesion.js';

// La persona aprobada de esta sesión, o la respuesta de error que corresponda.
export async function soloMiembro(request, env) {
  const usuario = await leerSesion(env, request);
  if (!usuario) return { respuesta: error('sin-sesion', 401) };
  if (usuario.estado !== 'aprobado') return { respuesta: error('no-miembro', 403) };
  return { usuario };
}

// Texto sin espacios de sobra en los extremos, de 1 a max caracteres (un emoji cuenta como uno). null si no vale.
export function textoValido(t, max = 280) {
  if (typeof t !== 'string') return null;
  const limpio = t.trim();
  const n = [...limpio].length;
  return n >= 1 && n <= max ? limpio : null;
}

// GET /api/familia → [{ id, nombre }] de los demás miembros aprobados.
export async function familia(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const { results } = await env.DB.prepare("SELECT id, nombre FROM usuarios WHERE estado = 'aprobado' AND id != ? ")
    .bind(usuario.id).all();
  // Orden alfabético español (Ángela va con la A).
  return json(results.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) || a.id - b.id));
}
