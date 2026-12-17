// «Para ti»: lo que llega a cada persona en La capilla, y «Te tengo presente».
// Solo cuentan novedades, nunca tareas: no se avisa de nada que «falte».
import { sumar } from './resumen.js';
import { avisarPresente, despues } from './avisos.js';
import { json, error } from './respuestas.js';
import { soloMiembro } from './familia.js';
import { hayClave } from './cifrado.js';
import { pasaTope } from './topes.js';
import { VISIBLE, leerTexto } from './peticiones.js';

const DIAS = 30, MAX = 30;
const corto = t => { const c = [...t]; return c.length > 60 ? c.slice(0, 60).join('') + '…' : t; };

// GET /api/para-ti → { nuevas, items: [{ tipo, cuando, nueva, peticion_id?, quien?, texto? }] }
export async function paraTi(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  if (!hayClave(env)) return error('sin-clave', 503);
  const yo = usuario.id, desde = new Date(Date.now() - DIAS * 864e5).toISOString();
  const [velas, peticiones, gracias, presentes, novedades, reacciones] = (await env.DB.batch([
    // Velas que otros encienden en lo mío: la más reciente de cada persona en cada petición.
    env.DB.prepare(`SELECT p.id AS peticion_id, p.texto, p.velas_vistas_en AS vista, u.nombre AS quien, MAX(v.creada_en) AS cuando FROM velas v
      JOIN peticiones p ON p.id = v.peticion_id JOIN usuarios u ON u.id = v.usuario_id
      WHERE p.autor_id = ? AND v.usuario_id != ? AND v.creada_en > ? GROUP BY v.peticion_id, v.usuario_id`).bind(yo, yo, desde),
    // Peticiones y acciones de gracias nuevas que puedo ver y no son mías.
    env.DB.prepare(`SELECT p.id AS peticion_id, p.estado, p.texto, p.anonima, u.nombre AS autor, p.creada_en AS cuando FROM peticiones p
      JOIN usuarios u ON u.id = p.autor_id WHERE p.autor_id != ? AND p.creada_en > ? AND ${VISIBLE}`).bind(yo, desde, yo, yo),
    // Peticiones en las que encendí vela y que han pasado a acción de gracias.
    env.DB.prepare(`SELECT p.id AS peticion_id, p.texto, p.anonima, u.nombre AS autor, p.gracias_en AS cuando FROM peticiones p
      JOIN usuarios u ON u.id = p.autor_id WHERE p.estado = 'gracias' AND p.gracias_en > ? AND p.gracias_en != p.creada_en
      AND p.autor_id != ? AND EXISTS (SELECT 1 FROM velas v WHERE v.peticion_id = p.id AND v.usuario_id = ?) AND ${VISIBLE}`).bind(desde, yo, yo, yo, yo),
    env.DB.prepare(`SELECT u.nombre AS quien, pr.creado_en AS cuando FROM presentes pr JOIN usuarios u ON u.id = pr.de_id
      WHERE pr.a_id = ? AND pr.creado_en > ?`).bind(yo, desde),
    // Novedades («cuenta cómo va») de lo que veo y no es mío. Se muestra el texto de la petición, no el de la novedad.
    env.DB.prepare(`SELECT p.id AS peticion_id, p.texto, p.anonima, u.nombre AS autor, n.creada_en AS cuando FROM novedades n
      JOIN peticiones p ON p.id = n.peticion_id JOIN usuarios u ON u.id = p.autor_id
      WHERE p.autor_id != ? AND n.texto != '' AND n.creada_en > ? AND ${VISIBLE}`).bind(yo, desde, yo, yo),
    // Reacciones de otros a mis novedades y a mis acciones de gracias.
    env.DB.prepare(`SELECT p.id AS peticion_id, p.texto, p.velas_vistas_en AS vista, u.nombre AS quien, x.r,
        CASE WHEN x.novedad_id IS NULL THEN 'gracias' ELSE 'novedad' END AS sobre, x.creada_en AS cuando FROM reacciones x
      LEFT JOIN novedades n ON n.id = x.novedad_id JOIN peticiones p ON p.id = COALESCE(n.peticion_id, x.peticion_id)
      JOIN usuarios u ON u.id = x.usuario_id WHERE p.autor_id = ? AND x.usuario_id != ? AND x.creada_en > ?`).bind(yo, yo, desde),
  ])).map(r => r.results);

  const quien = f => f.anonima ? null : f.autor;
  const items = [
    ...await Promise.all(velas.map(async f => ({ tipo: 'vela', vista: f.vista, cuando: f.cuando, peticion_id: f.peticion_id, quien: f.quien, texto: await leerTexto(env, f.texto, f.peticion_id) }))),
    ...await Promise.all(peticiones.map(async f => ({ tipo: 'peticion', estado: f.estado, cuando: f.cuando, peticion_id: f.peticion_id, quien: quien(f), texto: await leerTexto(env, f.texto, f.peticion_id) }))),
    ...await Promise.all(gracias.map(async f => ({ tipo: 'gracias', cuando: f.cuando, peticion_id: f.peticion_id, quien: quien(f), texto: await leerTexto(env, f.texto, f.peticion_id) }))),
    ...presentes.map(f => ({ tipo: 'presente', cuando: f.cuando, quien: f.quien })),
    ...await Promise.all(novedades.map(async f => ({ tipo: 'novedad', cuando: f.cuando, peticion_id: f.peticion_id, quien: quien(f), texto: await leerTexto(env, f.texto, f.peticion_id) }))),
    ...await Promise.all(reacciones.map(async f => ({ tipo: 'reaccion', vista: f.vista, cuando: f.cuando, peticion_id: f.peticion_id, quien: f.quien, r: f.r, sobre: f.sobre, texto: await leerTexto(env, f.texto, f.peticion_id) }))),
  ].filter(i => i.tipo === 'presente' || i.texto !== null).map(i => i.texto ? { ...i, texto: corto(i.texto) } : i).sort((a, b) => b.cuando.localeCompare(a.cuando)).slice(0, MAX)
    .map(({ vista, ...i }) => ({ ...i, nueva: i.cuando > ultimaVista(usuario, i, vista) }));
  return json({ nuevas: items.filter(i => i.nueva).length, items });
}

// Cada pantalla apaga solo lo que enseña: «Para ti» todo; «Peticiones y gracias» las peticiones
// y acciones de gracias; abrir una petición propia, sus velas.
function ultimaVista(usuario, item, velasVistas) {
  const fechas = [usuario.visto_en];
  if (item.tipo === 'gracias' || (item.tipo === 'peticion' && item.estado === 'gracias')) fechas.push(usuario.gracias_vistas_en);
  else if (item.tipo === 'peticion' || item.tipo === 'novedad') fechas.push(usuario.peticiones_vistas_en);
  if (item.tipo === 'vela' || item.tipo === 'reaccion') fechas.push(velasVistas);
  return fechas.filter(Boolean).sort().pop() || '';
}

// POST /api/para-ti/visto { que?: 'peticiones' | 'gracias' }  (sin «que»: todo lo de «Para ti»)
export async function visto(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const que = (await request.json().catch(() => null) || {}).que;
  const columna = { peticiones: 'peticiones_vistas_en', gracias: 'gracias_vistas_en' }[que] || 'visto_en';
  await env.DB.prepare(`UPDATE usuarios SET ${columna} = ? WHERE id = ?`).bind(new Date().toISOString(), usuario.id).run();
  return json(null, 204);
}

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
