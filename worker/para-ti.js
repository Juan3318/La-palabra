// «Te tengo presente». («Para ti» se retiró: sus avisos están en la entrada y en cada tarjeta.)
import { sumar } from './resumen.js';
import { avisarPresente, despues } from './avisos.js';
import { json, error } from './respuestas.js';
import { soloMiembro } from './familia.js';
import { pasaTope } from './topes.js';

// POST /api/presente { a }: «[tu nombre] te tiene presente en su oración». Sin texto; una vez cada 24 h por persona.
export async function presente(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const a = (await request.json().catch(() => null) || {}).a;
  if (!Number.isInteger(a) || a === usuario.id) return error('miembros', 400);
  const otro = await env.DB.prepare("SELECT id FROM usuarios WHERE id = ? AND estado = 'aprobado'").bind(a).first();
  if (!otro) return error('miembros', 400);
  const ahora = new Date();
  const reciente = await env.DB.prepare('SELECT 1 FROM presentes WHERE de_id = ? AND a_id = ? AND creado_en > ?')
    .bind(usuario.id, a, new Date(ahora - 864e5).toISOString()).first();
  if (!reciente) {
    if (!await pasaTope(env, usuario.id, 'presente')) return error('muchos', 429);
    await env.DB.prepare('INSERT INTO presentes (de_id, a_id, creado_en) VALUES (?, ?, ?)').bind(usuario.id, a, ahora.toISOString()).run();
    await sumar(env, 'presentes');
    await despues(ctx, avisarPresente(env, a, usuario.nombre));   // como mucho uno al día por persona
  }
  return json(null, 204);
}
