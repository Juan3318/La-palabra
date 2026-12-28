// GET /api/salud: para Vigilio, que mira tres veces al día que la app funciona (scripts/vigilio.mjs).
// La puede pedir cualquiera, así que solo dice sí o no: ni horas, ni nombres, ni cuántos son.
import { estadoCopia } from './copia.js';
import { json } from './respuestas.js';

export async function salud(_request, env) {
  await env.DB.prepare('SELECT 1').first();   // si la base no contesta, falla: es lo que hay que saber
  const c = await estadoCopia(env);
  return json({ bien: true, copia: c && c.bien });
}
