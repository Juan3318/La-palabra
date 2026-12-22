// Rosario viviente: cada uno reza un misterio desde su casa y entre todos se reza el Rosario (RU-01 a RU-09).
// Cuelga de una petición: quién lo ve, «sin mi nombre», la retirada y las bajas son los de esa petición.
// Reglas de La capilla: siempre verdad, nunca se señala lo que falta ni quién falta. Solo quien convoca
// sabe cuántos misterios quedan; a los demás nunca se les da ese número.
import { json, error } from './respuestas.js';
import { soloMiembro } from './familia.js';
import { crearPeticion, puedeVer, leerTexto, VISIBLE } from './peticiones.js';
import { leerCampo } from './cifrado.js';
import { plazoDe } from './rosario-tiempo.js';
import { avisarInvitacion, despues } from './avisos.js';

const SERIES = new Set(['gozosos', 'luminosos', 'dolorosos', 'gloriosos']);
const MAX_ABIERTOS = 2;
export const ANONIMO = 'Alguien de la familia';
export const atadoIntencion = (rosarioId, usuarioId) => `rosario:${rosarioId}:intencion:${usuarioId}`;
const hoyMadrid = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

// El Rosario y su petición, si esta persona puede verla; si no, null (la ruta responde 404).
export async function cargar(env, id, yo) {
  const r = await env.DB.prepare('SELECT * FROM rosarios WHERE id = ?').bind(id).first();
  if (!r) return null;
  const p = await puedeVer(env, r.peticion_id, yo);
  return p ? { r, p } : null;
}

// El Rosario tal como lo ve esta persona.
export async function vistaDe(env, r, p, yo) {
  const mio = p.autor_id === yo;
  const nombre = (uid, n) => (uid === p.autor_id && p.anonima ? ANONIMO : n);
  const { results: ms } = await env.DB.prepare(`SELECT m.numero, m.usuario_id, m.rezado_en, u.nombre FROM rosario_misterios m
    JOIN usuarios u ON u.id = m.usuario_id WHERE m.rosario_id = ? ORDER BY m.numero, m.asignado_en`).bind(r.id).all();
  const { results: us } = await env.DB.prepare(`SELECT ru.usuario_id, ru.intencion, ru.intencion_anonima, u.nombre FROM rosario_unidos ru
    JOIN usuarios u ON u.id = ru.usuario_id WHERE ru.rosario_id = ? ORDER BY ru.unido_en, ru.usuario_id`).bind(r.id).all();
  const rezados = [...new Set(ms.filter(m => m.rezado_en).map(m => m.numero))].sort((a, b) => a - b);
  const mis = ms.filter(m => m.usuario_id === yo).map(m => {
    const otros = ms.filter(o => o.numero === m.numero && o.usuario_id !== yo);
    const rezo = !m.rezado_en && otros.find(o => o.rezado_en);
    return { numero: m.numero, rezado: !!m.rezado_en, con: otros.map(o => nombre(o.usuario_id, o.nombre)),
      ya_rezado_por: rezo ? nombre(rezo.usuario_id, rezo.nombre) : null };
  });
  const otros = us.filter(u => u.usuario_id !== yo).map(u => nombre(u.usuario_id, u.nombre));
  const intenciones = [];
  const suya = await leerTexto(env, p.texto, p.id);
  if (suya !== null) intenciones.push({ texto: suya, autor: p.anonima ? null : p.autor_nombre, mia: mio });
  for (const u of us) {
    if (!u.intencion || u.usuario_id === p.autor_id) continue;
    const texto = await leerCampo(env, u.intencion, atadoIntencion(r.id, u.usuario_id));
    if (texto !== null) intenciones.push({ texto, autor: u.intencion_anonima ? null : u.nombre, mia: u.usuario_id === yo });
  }
  const abierto = !r.cerrado_en;
  const v = {
    id: r.id, peticion_id: r.peticion_id, autor: p.anonima ? null : p.autor_nombre, mio,
    misterios: r.n_misterios, serie: r.serie, cierre_en: r.cierre_en, abierto, completo: rezados.length === r.n_misterios,
    rezados, unidos: { nombres: otros.slice(0, 3), mas: Math.max(0, otros.length - 3) }, unido: us.some(u => u.usuario_id === yo),
    mis, intenciones,
  };
  if (mio) v.convoca = { quedan: r.n_misterios - rezados.length, puede_ayuda: abierto && r.ayuda_dia !== hoyMadrid(), puede_alargar: abierto && !r.alargado };
  return v;
}

const responderVista = async (env, id, yo) => { const x = await cargar(env, id, yo); return json(await vistaDe(env, x.r, x.p, yo)); };

// POST /api/rosarios { texto, para, anonima, misterios: 5|20, serie, plazo }
export async function convocar(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const c = await request.json().catch(() => null) || {};
  if (c.misterios !== 5 && c.misterios !== 20) return error('misterios', 400);
  if (c.misterios === 5 && !SERIES.has(c.serie)) return error('serie', 400);
  const ahora = new Date();
  const plazo = plazoDe(c.plazo, ahora);
  if (!plazo) return error('plazo', 400);
  const hecha = await crearPeticion(env, usuario, { estado: 'pide', texto: c.texto, para: c.para, anonima: c.anonima }, ctx, {
    avisar: false,
    antes: async () => {
      const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id
        WHERE p.autor_id = ? AND r.cerrado_en IS NULL`).bind(usuario.id).first();
      return n >= MAX_ABIERTOS ? error('muchos-rosarios', 429) : null;
    },
  });
  if (hecha.respuesta) return hecha.respuesta;
  const iso = ahora.toISOString();
  let id;
  try {
    ({ id } = await env.DB.prepare(`INSERT INTO rosarios (peticion_id, n_misterios, serie, inicio_en, cierre_en, libera_en) VALUES (?, ?, ?, ?, ?, ?) RETURNING id`)
      .bind(hecha.id, c.misterios, c.misterios === 5 ? c.serie : null, iso, plazo.cierre.toISOString(), plazo.libera.toISOString()).first());
    await env.DB.batch([
      env.DB.prepare('INSERT INTO rosario_unidos (rosario_id, usuario_id, unido_en) VALUES (?, ?, ?)').bind(id, usuario.id, iso),
      env.DB.prepare('INSERT INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en) VALUES (?, 1, ?, ?)').bind(id, usuario.id, iso),
    ]);
  } catch (e) { await env.DB.prepare('DELETE FROM peticiones WHERE id = ?').bind(hecha.id).run(); throw e; }
  await despues(ctx, avisarInvitacion(env, { rosario: id, anonima: c.anonima === true, autor: usuario.nombre, autor_id: usuario.id, todos: hecha.todos, ids: hecha.ids }));
  return json({ id, peticion_id: hecha.id }, 201);
}

// GET /api/rosarios/:id
export async function ver(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  if (!await cargar(env, Number(id), usuario.id)) return error('no-existe', 404);
  return responderVista(env, Number(id), usuario.id);
}

// GET /api/rosarios: los que puedo ver, abiertos o cerrados hace menos de 7 días.
// misterio_pendiente: tengo un misterio sin rezar en un Rosario abierto (la línea discreta de Hoy, RU-08).
export async function listar(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const yo = usuario.id, hace7 = new Date(Date.now() - 7 * 864e5).toISOString();
  const { results } = await env.DB.prepare(`SELECT r.id, r.peticion_id, r.cerrado_en,
      EXISTS (SELECT 1 FROM rosario_misterios m WHERE m.rosario_id = r.id AND m.usuario_id = ? AND m.rezado_en IS NULL) AS pendiente
    FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id
    WHERE ${VISIBLE} AND (r.cerrado_en IS NULL OR r.cerrado_en > ?) ORDER BY r.inicio_en DESC, r.id DESC LIMIT 50`).bind(yo, yo, yo, hace7).all();
  return json(results.map(x => ({ id: x.id, peticion_id: x.peticion_id, abierto: !x.cerrado_en, misterio_pendiente: !x.cerrado_en && !!x.pendiente })));
}
