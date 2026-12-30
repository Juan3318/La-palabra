// Lo que alguien borra a propósito se anota (tipo, número y fechas; ni nombres ni textos) para que no reaparezca
// si un día se recupera una copia de seguridad. La tarea horaria lleva las anotaciones a la base de copias.
const ORIGEN = {
  usuario: 'SELECT id, 0, creado_en FROM usuarios WHERE id = ?3',
  peticion: 'SELECT id, 0, creada_en FROM peticiones WHERE id = ?3 AND autor_id = ?4',
  grupo: 'SELECT id, 0, creado_en FROM grupos WHERE id = ?3 AND dueno_id = ?4',
  rosario: 'SELECT id, 0, inicio_en FROM rosarios WHERE id = ?3 AND cerrado_en IS NULL',
  novena: 'SELECT id, 0, creada_en FROM novenas WHERE id = ?3',
  'intencion-rosario': 'SELECT rosario_id, usuario_id, intencion_en FROM rosario_unidos WHERE rosario_id = ?3 AND usuario_id = ?4 AND intencion_en IS NOT NULL',
  'intencion-hora': 'SELECT rosario_id, usuario_id, intencion_en FROM rosario_hora_gente WHERE rosario_id = ?3 AND usuario_id = ?4 AND intencion_en IS NOT NULL',
  'intencion-novena': 'SELECT novena_id, usuario_id, intencion_en FROM novena_miembros WHERE novena_id = ?3 AND usuario_id = ?4 AND intencion_en IS NOT NULL',
  'intencion-a-solas': 'SELECT novena_id, usuario_id, intencion_en FROM novenas_a_solas WHERE novena_id = ?3 AND usuario_id = ?4 AND intencion_en IS NOT NULL',
};

// El número de una novena o de un Rosario viviente, al azar y nunca repetido: la base volvería a usar el de uno que se quitó,
// y por él se guardan en el móvil lo empezado y lo escrito, se atan las intenciones y se abren los avisos ya enviados.
// Nueve cifras: es lo que admite la copia del móvil.
export const numeroNuevo = () => 1e8 + crypto.getRandomValues(new Uint32Array(1))[0] % 9e8;

// Ejecuta las órdenes de un borrado y, a la vez, lo anota: o las dos cosas o ninguna.
// Si anotar falla, el borrado se hace igual: lo que la persona quiere borrar se borra siempre.
// Devuelve los resultados de las órdenes, como env.DB.batch.
export async function borrarAnotando(env, tipo, a, b, ordenes) {
  const p = [tipo, new Date().toISOString(), a, b].slice(0, ORIGEN[tipo].includes('?4') ? 4 : 3);
  const anota = env.DB.prepare(`INSERT INTO borrados (tipo, borrado_en, a_id, b_id, creado_en) SELECT ?1, ?2, * FROM (${ORIGEN[tipo]})`).bind(...p);
  try { return (await env.DB.batch([anota, ...ordenes()])).slice(1); } catch (e) {
    console.warn('borrados', tipo, e && e.message);
    return env.DB.batch(ordenes());
  }
}

const VIVE = 28 * 864e5;   // lo que tarda en desaparecer del todo la última copia que lo contenía

// Lleva las anotaciones a la base de copias. Lo que no se pueda llevar se queda aquí y se reintenta.
export async function llevarBorrados(env, ahora = new Date()) {
  const viejo = new Date(+ahora - VIVE).toISOString();
  await env.DB.prepare('DELETE FROM borrados WHERE borrado_en < ?').bind(viejo).run();
  if (!env.COPIAS) return;
  const { results } = await env.DB.prepare('SELECT * FROM borrados ORDER BY id LIMIT 500').all();
  if (results.length) {
    await env.COPIAS.prepare(`INSERT OR IGNORE INTO borrados (tipo, a_id, b_id, creado_en, borrado_en)
      SELECT value->>'tipo', value->>'a_id', value->>'b_id', value->>'creado_en', value->>'borrado_en' FROM json_each(?)`).bind(JSON.stringify(results)).run();
    await env.DB.prepare('DELETE FROM borrados WHERE id <= ?').bind(results.at(-1).id).run();
  }
  await env.COPIAS.prepare('DELETE FROM borrados WHERE borrado_en < ?').bind(viejo).run();
}
