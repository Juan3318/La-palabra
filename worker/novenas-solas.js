// Quitar una novena por una intención (T75; A100 y A101, 29 dic 2026) y seguirla a solas.
// Quien la propuso la quita; la petición sigue. Quienes se habían unido la conservan para ellos solos.
// Los avisos nunca llevan el nombre de quien la quita, el motivo ni el texto de la petición.
import { borrarAnotando } from './borrados.js';
import { json, error } from './respuestas.js';
import { soloMiembro } from './familia.js';
import { puedeVer, leerTexto } from './peticiones.js';
import { leerCampo } from './cifrado.js';
import { A_QUIEN, atadoIntencion, diaDe, hoyDe, textosDe } from './novenas.js';
import { avisar, despues, horaMadrid } from './avisos.js';

const QUIEN_PROPONE = '(CASE WHEN n.de_otro THEN n.ofrece_id ELSE p.autor_id END)';

// Pasa a «a solas» a quienes se habían unido a la novena de esta petición (o a las de «donde»), menos a quien la quita. Solo si no ha terminado.
// Devuelve a quiénes, para avisar justo a esos. «cual» es la condición que además debe cumplir (de quién es).
const pasarASolas = (env, valor, yo, hoy, cual, donde = 'p.id = ?1') => env.DB.prepare(`INSERT INTO novenas_a_solas
    (novena_id, usuario_id, clave, textos, desde, hasta, peticion_id, intencion, intencion_en)
  SELECT n.id, m.usuario_id, n.clave, n.textos, n.desde, n.hasta, n.peticion_id, m.intencion, m.intencion_en
  FROM novenas n JOIN peticiones p ON p.id = n.peticion_id JOIN novena_miembros m ON m.novena_id = n.id
  WHERE ${donde} AND m.usuario_id != ?2 AND n.hasta >= ?3 AND ${cual} = ?2 RETURNING usuario_id AS id, novena_id AS novena`).bind(valor, yo, hoy);
const borrarCola = (env, clave) => env.DB.prepare('DELETE FROM avisos_pendientes WHERE destino = ?').bind(`novena:${clave}`).run();

// En qué momento de la novena lo leerán. Quitada la última noche, el aviso sale a las 8:00, ya acabada: no se promete seguir.
const momento = (env, n, hoy) => hoy < n.desde ? 'antes' : hoy === n.hasta && horaMadrid(env) >= 22 ? 'acaba' : 'marcha';
const seguir = { antes: 'rezarla a solas', marcha: 'seguir a solas' };
const graciasPor = (que, n, m) => `Gracias por ${que} la novena${A_QUIEN[n.textos] || ' por una intención'}. Ya no se reza en común${m === 'acaba' ? '' : `, pero puedes ${seguir[m]}`} 🙏`;

// Lo que se dice a quien pidió oración, si la novena la ofrecía otra persona.
function aQuienPidio(n, unidos, m) {
  const cual = `La novena${A_QUIEN[n.textos] || ''} por lo que`;
  if (n.p_estado === 'gracias') return `${cual} pediste ya no se reza en común. Tu acción de gracias sigue en La capilla.`;
  if (unidos.includes(n.autor_id)) return `${cual} pides ya no se reza en común. ${m === 'acaba' ? 'Tu' : `Puedes ${seguir[m]}, y tu`} petición sigue en La capilla.`;
  if (!unidos.length) return `${cual} pides no seguirá. Tu petición sigue en La capilla.`;
  return `${cual} pides ya no se reza en común. Tu petición sigue en La capilla${m === 'acaba' ? '' : `, y quienes se unieron pueden ${seguir[m]}`}.`;
}

// DELETE /api/novenas/:clave: la quita quien la propuso. Para los demás, como si no existiera.
export async function quitar(request, env, _jwks, [clave], ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const yo = usuario.id, hoy = hoyDe(env);
  const n = await env.DB.prepare(`SELECT n.*, p.autor_id, p.estado AS p_estado FROM novenas n JOIN peticiones p ON p.id = n.peticion_id
    WHERE n.clave = ? AND ${QUIEN_PROPONE} = ?`).bind(clave, yo).first();
  if (!n) return error('no-existe', 404);
  if (hoy > n.hasta) return error('terminada', 409);
  const [pasan, , { meta }] = await borrarAnotando(env, 'novena', n.id, 0, () => [
    pasarASolas(env, n.peticion_id, yo, hoy, QUIEN_PROPONE),
    // La petición sigue de verdad en La capilla: su plazo empieza a contar hoy (antes contaba desde el final de la novena).
    env.DB.prepare('UPDATE peticiones SET renovada_en = ? WHERE id = ? AND EXISTS (SELECT 1 FROM novenas WHERE id = ?)')
      .bind(new Date().toISOString(), n.peticion_id, n.id),
    env.DB.prepare('DELETE FROM novenas WHERE id = ?').bind(n.id)]);
  if (!meta.changes) return error('no-existe', 404);   // dos toques a la vez: avisa solo el que la quita
  const unidos = pasan.results.map(x => x.id), m = momento(env, n, hoy), destino = `novena:${clave}`;
  await borrarCola(env, clave);
  // Un solo aviso por persona: si quien pidió además se había unido, gana el suyo.
  const lista = unidos.filter(a => a !== n.autor_id).map(a => ({ a, nivel: 'mio', cuerpo: graciasPor('unirte a', n, m), destino }));
  if (n.autor_id !== yo) lista.push({ a: n.autor_id, nivel: 'mio', cuerpo: aQuienPidio(n, unidos, m),
    destino: unidos.includes(n.autor_id) && n.p_estado !== 'gracias' && m !== 'acaba' ? destino : `detalle:${n.peticion_id}` });
  await despues(ctx, avisar(env, lista));
  return json(null, 204);
}

// Al retirar la petición (peticiones.js) o darse de baja quien la escribió (baja.js y admin.js; A104): las órdenes que van
// con el borrado, y cómo avisar cuando ya está hecho. «donde» es la condición sobre la petición, con el parámetro ?1.
async function alBorrar(env, donde, valor, yo) {
  const hoy = hoyDe(env);
  const { results: novenas } = await env.DB.prepare(`SELECT n.* FROM novenas n JOIN peticiones p ON p.id = n.peticion_id WHERE ${donde} AND p.autor_id = ?2`).bind(valor, yo).all();
  return {
    // Y si ya la seguía a solas, su aviso en espera («…tu petición sigue en La capilla») dejaría de ser verdad.
    ordenes: () => [pasarASolas(env, valor, yo, hoy, 'p.autor_id', donde), env.DB.prepare(`DELETE FROM avisos_pendientes WHERE usuario_id = ?2 AND destino IN (SELECT 'novena:' || s.clave
      FROM novenas_a_solas s JOIN peticiones p ON p.id = s.peticion_id WHERE s.usuario_id = ?2 AND ${donde} AND p.autor_id = ?2)`).bind(valor, yo)],
    // pasan: lo que devuelve la primera de esas órdenes, quién sigue cada novena a solas.
    decir: async pasan => {
      for (const n of novenas) {
        await borrarCola(env, n.clave);
        const m = momento(env, n, hoy);
        await avisar(env, pasan.filter(x => x.novena === n.id).map(({ id: a }) => ({ a, nivel: 'mio', destino: `novena:${n.clave}`,
          cuerpo: a === n.ofrece_id ? graciasPor('ofrecer', n, m) : graciasPor('unirte a', n, m) })));
      }
    },
  };
}
export const alRetirar = (env, peticion, yo) => alBorrar(env, 'p.id = ?1', peticion, yo);
export const alDarseDeBaja = (env, uid) => alBorrar(env, 'p.autor_id = ?1', uid, uid);

// Tarea horaria: la intención de una novena a solas se borra a los siete días de terminar (Juan, 29 dic, A105).
export async function limpiarIntencionesSolas(env) {
  const hasta = new Date(Date.parse(hoyDe(env) + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
  await env.DB.prepare('UPDATE novenas_a_solas SET intencion = NULL, intencion_en = NULL WHERE hasta <= ? AND intencion IS NOT NULL').bind(hasta).run();
}

// Para la pregunta «¿Retirarla?»: en qué día va su novena, si hay alguien más unido a quien se avisará. Si no, null.
export async function diaConUnidos(env, peticion, yo) {
  const hoy = hoyDe(env), n = await env.DB.prepare(`SELECT n.desde, n.hasta FROM novenas n WHERE n.peticion_id = ? AND n.hasta >= ?
    AND EXISTS (SELECT 1 FROM novena_miembros m WHERE m.novena_id = n.id AND m.usuario_id != ?)`).bind(peticion, hoy, yo).first();
  return n ? diaDe(n, hoy) : null;
}

// Las mías a solas: las que siguen o, en la memoria, las que ya han acabado (el móvil decide si enseñarlas: solo él sabe si rezó).
export async function listarSolas(env, yo, hoy, memoria, cache) {
  const { results } = await env.DB.prepare(`SELECT * FROM novenas_a_solas WHERE usuario_id = ? AND hasta ${memoria ? '<' : '>='} ? ORDER BY hasta ${memoria ? 'DESC' : ''} LIMIT 20`).bind(yo, hoy).all();
  const lista = [];
  for (const n of results) {
    const t = await textosDe(env, n.textos, cache);
    if (!t) continue;
    // La petición se lee de la de verdad, con el permiso de siempre: si se retiró o ya no la ve, no se dice nada de ella.
    const p = !memoria && n.peticion_id ? await puedeVer(env, n.peticion_id, yo) : null, texto = p ? await leerTexto(env, p.texto, p.id) : null;
    lista.push({ clave: n.clave, tipo: 'a-solas', textos: n.textos, nombre: t.nombre, desde: n.desde, hasta: n.hasta, dia: diaDe(n, hoy), terminada: hoy > n.hasta,
      personas: 0, unido: true, mia: false, autor: null, intenciones: [],
      peticion: texto === null ? null : { id: p.id, texto, mia: p.autor_id === yo, autor: p.anonima ? null : p.autor_nombre, gracias: p.estado === 'gracias' },
      intencion: n.intencion ? await leerCampo(env, n.intencion, atadoIntencion(n.novena_id, yo)) : null });
  }
  return lista;
}

// Quitar mi intención de una novena que sigo a solas. null si no la tengo a solas.
export async function quitarIntencionSola(env, clave, yo) {
  const n = await env.DB.prepare('SELECT novena_id, hasta FROM novenas_a_solas WHERE clave = ? AND usuario_id = ?').bind(clave, yo).first();
  if (!n) return null;
  await borrarAnotando(env, 'intencion-a-solas', n.novena_id, yo, () => [env.DB.prepare('UPDATE novenas_a_solas SET intencion = NULL, intencion_en = NULL WHERE novena_id = ? AND usuario_id = ?').bind(n.novena_id, yo)]);
  const hoy = hoyDe(env);
  return json((await listarSolas(env, yo, hoy, hoy > n.hasta, new Map())).find(x => x.clave === clave) || null);
}
