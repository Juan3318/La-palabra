// GET /api/salud: para Vigilio, que mira varias veces al día que la app funciona (scripts/vigilio.mjs).
// «copia» es si la de esta noche se ha hecho: 25 horas, no las 36 del aviso de la app, para saberlo por la mañana.
// La puede pedir cualquiera, así que solo dice sí o no: ni horas, ni nombres, ni cuántos son.
import { estadoCopia } from './copia.js';
import { json } from './respuestas.js';

export async function salud(_request, env) {
  await env.DB.prepare('SELECT 1').first();   // si la base no contesta, falla: es lo que hay que saber
  const c = await estadoCopia(env);
  const deAnoche = !!c && !!c.ultima && Date.now() - Date.parse(c.ultima) < 25 * 36e5;
  return json({ bien: true, copia: deAnoche });
}
