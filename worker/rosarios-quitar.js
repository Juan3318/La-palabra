// Quitar un Rosario viviente (T75; A100, A101 y A104, 29 dic 2026). La petición sigue.
// Con algún misterio rezado se cierra, y lo rezado se guarda en «Rosarios ya rezados»; sin ninguno, se borra.
// Los avisos nunca llevan el nombre de quien lo quita, el motivo ni el texto de la petición.
import { borrarAnotando } from './borrados.js';
import { json, error } from './respuestas.js';
import { soloMiembro } from './familia.js';
import { avisar, despues } from './avisos.js';

const QUIEN_CONVOCA = '(CASE WHEN r.de_otro THEN r.ofrece_id ELSE p.autor_id END)';
const REZADO = 'EXISTS (SELECT 1 FROM rosario_misterios m WHERE m.rosario_id = rosarios.id AND m.rezado_en IS NOT NULL)';
const misterios = n => (n === 1 ? '1 misterio' : `${n} misterios`);
const graciasPor = (que, n) => `Gracias por ${que} Rosario viviente, que termina aquí${n ? `. Entre todos habéis rezado ${misterios(n)}` : ''} 📿`;
const borrarCola = (env, id) => env.DB.prepare('DELETE FROM avisos_pendientes WHERE destino = ?').bind(`rosario:${id}`);

// Quiénes se han unido y cuántos misterios se han rezado: las dos preguntas van juntas, en la misma orden que el borrado.
const unidosDe = (env, id) => env.DB.prepare('SELECT usuario_id AS id FROM rosario_unidos WHERE rosario_id = ? ORDER BY unido_en, usuario_id').bind(id);
const rezadosDe = (env, id) => env.DB.prepare('SELECT COUNT(DISTINCT numero) AS n FROM rosario_misterios WHERE rosario_id = ? AND rezado_en IS NOT NULL').bind(id);

// DELETE /api/rosarios/:id: lo quita quien lo convocó. Para los demás, como si no existiera.
export async function quitar(request, env, _jwks, [id], ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const yo = usuario.id;
  const r = await env.DB.prepare(`SELECT r.id, r.peticion_id, r.cerrado_en, p.autor_id FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id
    WHERE r.id = ? AND ${QUIEN_CONVOCA} = ?`).bind(Number(id), yo).first();
  if (!r) return error('no-existe', 404);
  if (r.cerrado_en) return error('cerrado', 409);
  const ahora = new Date().toISOString();
  // Todo a la vez: si alguien reza su misterio en este instante, o cuenta y se cierra, o llega cuando ya no está.
  const [unidos, rezados, cerrado, , borrado] = await borrarAnotando(env, 'rosario', r.id, 0, () => [
    unidosDe(env, r.id), rezadosDe(env, r.id),
    env.DB.prepare(`UPDATE rosarios SET cerrado_en = ? WHERE id = ? AND cerrado_en IS NULL AND ${REZADO}`).bind(ahora, r.id),
    // Si se borra, la petición sigue de verdad en La capilla: su plazo empieza a contar hoy (cerrado, ya cuenta desde el cierre).
    env.DB.prepare('UPDATE peticiones SET renovada_en = ? WHERE id = ? AND EXISTS (SELECT 1 FROM rosarios WHERE id = ? AND cerrado_en IS NULL)').bind(ahora, r.peticion_id, r.id),
    env.DB.prepare('DELETE FROM rosarios WHERE id = ? AND cerrado_en IS NULL').bind(r.id),
    // Quién se quedó un misterio sin rezarlo no se guarda (A89).
    env.DB.prepare('DELETE FROM rosario_misterios WHERE rosario_id = ? AND rezado_en IS NULL AND EXISTS (SELECT 1 FROM rosarios WHERE id = ?1 AND cerrado_en IS NOT NULL)').bind(r.id)]);
  if (!cerrado.meta.changes && !borrado.meta.changes) return error('cerrado', 409);   // dos toques a la vez, o se ha completado: no se avisa otra vez
  const n = cerrado.meta.changes ? rezados.results[0].n : 0, destino = n ? `rosario:${r.id}` : `detalle:${r.peticion_id}`;
  await borrarCola(env, r.id).run();
  // Un solo aviso por persona: si quien pidió además se había unido, gana el suyo.
  const lista = unidos.results.map(u => u.id).filter(a => a !== yo && a !== r.autor_id).map(a => ({ a, nivel: 'mio', cuerpo: graciasPor('unirte al', n), destino }));
  if (r.autor_id !== yo) lista.push({ a: r.autor_id, nivel: 'mio', destino, cuerpo: n
    ? `Entre todos hemos rezado ${misterios(n)} por ti 📿 El Rosario termina aquí, y tu petición sigue en La capilla.`
    : 'El Rosario viviente por lo que pides no seguirá. Tu petición sigue en La capilla.' });
  await despues(ctx, avisar(env, lista));
  return json(null, 204);
}

// Al retirar una petición, o en la baja de quien la escribió: el Rosario se borra con ella (A104).
// Las órdenes van con el borrado, y «decir», cuando ya está hecho, recibe lo que devuelve la primera: a quién se avisa.
// «donde» es la condición sobre la petición, con el parámetro ?1.
const alBorrar = (env, donde, valor, yo) => ({
  ordenes: () => [
    env.DB.prepare(`SELECT u.usuario_id AS a, r.id AS rosario, u.usuario_id = r.ofrece_id AS ofrecio,
        (SELECT COUNT(DISTINCT m.numero) FROM rosario_misterios m WHERE m.rosario_id = r.id AND m.rezado_en IS NOT NULL) AS n
      FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id JOIN rosario_unidos u ON u.rosario_id = r.id
      WHERE ${donde} AND p.autor_id = ?2 AND r.cerrado_en IS NULL AND u.usuario_id != ?2 ORDER BY r.id, u.unido_en, u.usuario_id`).bind(valor, yo),
    // Si se quitó antes, esta misma noche, su «Gracias por unirte…» sigue esperando a las 8:00: se conserva, pero ya no puede llevar a la petición.
    env.DB.prepare(`UPDATE avisos_pendientes SET destino = 'capilla' WHERE instr(cuerpo, ?3) = 1 AND destino IN (
      SELECT 'detalle:' || p.id FROM peticiones p WHERE ${donde} AND p.autor_id = ?2
      UNION SELECT 'rosario:' || r.id FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id WHERE ${donde} AND p.autor_id = ?2)`).bind(valor, yo, graciasPor('unirte al', 0).slice(0, -3))],
  decir: async filas => {
    for (const id of new Set(filas.map(f => f.rosario))) await borrarCola(env, id).run();
    await avisar(env, filas.map(f => ({ a: f.a, nivel: 'mio', destino: 'capilla', cuerpo: graciasPor(f.ofrecio ? 'ofrecer el' : 'unirte al', f.n) })));
  },
});
export const alRetirar = (env, peticion, yo) => alBorrar(env, 'p.id = ?1', peticion, yo);
export const alDarseDeBaja = (env, uid) => alBorrar(env, 'p.autor_id = ?1', uid, uid);

// Para la pregunta «¿Retirarla?»: si su Rosario sigue abierto y hay alguien más unido, a quien se avisará.
export const hayUnidos = async (env, peticion, yo) => !!await env.DB.prepare(`SELECT 1 FROM rosarios r JOIN rosario_unidos u ON u.rosario_id = r.id
  WHERE r.peticion_id = ? AND r.cerrado_en IS NULL AND u.usuario_id != ?`).bind(peticion, yo).first();
