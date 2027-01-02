// Novenas, parte 2 (24 dic 2026): la novena del calendario rezada en familia, la que alguien propone por una
// intención y el aviso de la víspera. Requisitos: docs/superpowers/specs/2026-12-24-novenas-requisitos.md.
// Siempre verdad: se dice cuántas personas la rezan, nunca quién falta ni cuántos días ha rezado cada uno
// (eso se queda en su móvil). Solo cuenta una novena cuyos textos ha revisado el párroco («revisado»: true).
import { borrarAnotando, numeroNuevo } from './borrados.js';
import { json, error } from './respuestas.js';
import { soloMiembro, textoValido } from './familia.js';
import { crearPeticion, peticionDada, puedeVer, leerTexto } from './peticiones.js';
import { cifrar, hayClave, leerCampo } from './cifrado.js';
import { novenasDelAño, novenasDeHoy } from './novenas-fechas.js';
import { avisar, avisarNovena, despues } from './avisos.js';
import { pasaTope } from './topes.js';
import { sumar } from './resumen.js';
import { listarSolas, quitarIntencionSola } from './novenas-solas.js';
import { vistosDe, esNueva } from './intenciones-nuevas.js';

const DIA = 864e5, MAX_ABIERTAS = 2, DIAS_RECUERDO = 7, DIAS_ANTES = 30;
export const atadoIntencion = (novenaId, usuarioId) => `novena:${novenaId}:intencion:${usuarioId}`;
const isoMas = (iso, d) => new Date(Date.parse(iso + 'T00:00:00Z') + d * DIA).toISOString().slice(0, 10);
// El día de Madrid ('AAAA-MM-DD'). En las pruebas se fija con NOVENAS_HOY.
export const hoyDe = env => env.NOVENAS_HOY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
// El día de la novena: 0 si aún no ha empezado, null si ya terminó.
export const diaDe = (n, hoy) => hoy > n.hasta ? null : hoy < n.desde ? 0 : Math.round((Date.parse(hoy) - Date.parse(n.desde)) / DIA) + 1;
const horaDe = env => env.NOVENAS_HORA !== undefined ? Number(env.NOVENAS_HORA)
  : Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));

// Los textos de una novena (data/novenas/<id>.json, servidos como el resto de la app), solo si están revisados.
// Un fichero que falta, dañado o sin revisar cuenta como que no hay novena. Se lee una vez por petición.
export async function textosDe(env, id, cache = new Map()) {
  if (cache.has(id)) return cache.get(id);
  let t = null;
  try {
    const r = env.ASSETS && await env.ASSETS.fetch(new Request(`https://lapalabradehoy.org/data/novenas/${id}.json`));
    if (r && r.ok) { const d = await r.json(); if (d && d.revisado === true && typeof d.nombre === 'string') t = d; }
  } catch {}
  cache.set(id, t);
  return t;
}
// Las novenas del calendario de hoy (de la víspera al día 9) con sus textos revisados; su fila se crea si no está.
async function calendarioDeHoy(env, hoy, cache) {
  const hay = [];
  for (const n of novenasDeHoy(hoy)) {
    if (!await textosDe(env, n.id, cache)) continue;
    const clave = `${n.id}-${n.desde.slice(0, 4)}`;
    await env.DB.prepare(`INSERT OR IGNORE INTO novenas (clave, tipo, textos, desde, hasta, creada_en) VALUES (?, 'calendario', ?, ?, ?, ?)`)
      .bind(clave, n.id, n.desde, n.hasta, new Date().toISOString()).run();
    hay.push(clave);
  }
  return hay;
}

const SELECCION = `SELECT n.*, p.autor_id, p.anonima, p.estado AS p_estado, p.texto AS p_texto, u.nombre AS autor_nombre,
    (SELECT o.nombre FROM usuarios o WHERE o.id = n.ofrece_id) AS ofrece_nombre,
    (SELECT COUNT(*) FROM novena_miembros m WHERE m.novena_id = n.id) AS personas,
    EXISTS (SELECT 1 FROM novena_miembros m WHERE m.novena_id = n.id AND m.usuario_id = ?1) AS unido,
    EXISTS (SELECT 1 FROM novena_miembros m WHERE m.novena_id = n.id AND m.usuario_id != ?1 AND (p.anonima = 1 OR m.usuario_id != p.autor_id)) AS otros
  FROM novenas n LEFT JOIN peticiones p ON p.id = n.peticion_id LEFT JOIN usuarios u ON u.id = p.autor_id
  WHERE (n.tipo = 'calendario' OR (p.id IS NOT NULL AND (p.autor_id = ?1 OR p.para_todos = 1
    OR EXISTS (SELECT 1 FROM destinatarios d WHERE d.peticion_id = p.id AND d.usuario_id = ?1))))`;

// La novena tal como la ve esta persona, o null si no debe verla (textos sin revisar, petición ilegible).
// visto: desde cuándo es «recién llegada» una intención para este móvil (T154); lo manda el móvil y aquí no se guarda.
async function vista(env, n, yo, hoy, cache, visto = null) {
  const t = await textosDe(env, n.textos, cache);
  if (!t) return null;
  const nombre = n.tipo === 'calendario'
    ? (novenasDelAño(Number(n.desde.slice(0, 4))).find(x => x.id === n.textos) || t).nombre : t.nombre;
  const intenciones = [];
  if (n.tipo === 'intencion') {
    const suya = await leerTexto(env, n.p_texto, n.peticion_id);
    if (suya === null) return null;
    intenciones.push({ texto: suya, autor: n.anonima ? null : n.autor_nombre, mia: n.autor_id === yo });
  }
  const { results } = await env.DB.prepare(`SELECT m.usuario_id, m.intencion, m.intencion_anonima, m.intencion_en, u.nombre FROM novena_miembros m
    JOIN usuarios u ON u.id = m.usuario_id WHERE m.novena_id = ? AND m.intencion IS NOT NULL ORDER BY m.intencion_en, m.usuario_id`).bind(n.id).all();
  for (const m of results) {
    if (n.tipo === 'intencion' && m.usuario_id === n.autor_id) continue;
    const texto = await leerCampo(env, m.intencion, atadoIntencion(n.id, m.usuario_id));
    if (texto !== null) intenciones.push({ texto, autor: m.intencion_anonima ? null : m.nombre, mia: m.usuario_id === yo,
      ...(m.usuario_id !== yo && hoy <= n.hasta && esNueva(m.intencion_en, visto) ? { nueva: true } : {}) });
  }
  const terminada = hoy > n.hasta, dia = diaDe(n, hoy), mia = n.tipo === 'intencion' && (n.de_otro ? n.ofrece_id : n.autor_id) === yo;   // la propongo yo
  return { clave: n.clave, tipo: n.tipo, textos: n.textos, nombre, desde: n.desde, hasta: n.hasta, dia, terminada,
    personas: n.personas, unido: !!n.unido, mia,
    // Si la ofrece alguien distinto de quien escribió la petición: quién, y si la petición es mía.
    ...(n.de_otro ? { de_otro: true, ofrece: n.ofrece_nombre || null, propia: n.autor_id === yo } : {}),
    // Para «Ver la petición» y «Quitar esta novena», solo a quien la propuso. «otros»: hay alguien unido, además de él y de quien pidió.
    // Si se pidió sin nombre, se cuenta también a quien pidió: si no, el dato delataría que se ha unido.
    ...(mia ? { peticion: !n.de_otro || await puedeVer(env, n.peticion_id, yo) ? n.peticion_id : null, gracias: n.p_estado === 'gracias', otros: !!n.otros } : {}),
    autor: n.tipo === 'intencion' && !n.anonima ? n.autor_nombre : null, intenciones,
    ...(visto && !terminada && intenciones.some(i => i.nueva) ? { intencion_nueva: true, ...(n.tipo === 'intencion' && n.autor_id === yo ? { tuyo: true } : {}) } : {}) };
}

// GET /api/novenas: en marcha (desde la víspera) y las terminadas hace menos de una semana en las que alguien rezó.
// GET /api/novenas?terminadas=1: la memoria, las terminadas que he rezado.
export async function listar(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const yo = usuario.id, hoy = hoyDe(env), cache = new Map(), memoria = new URL(request.url).searchParams.get('terminadas') === '1';
  if (!memoria) await calendarioDeHoy(env, hoy, cache);
  const cuando = memoria ? 'AND n.hasta < ?2 AND EXISTS (SELECT 1 FROM novena_miembros m WHERE m.novena_id = n.id AND m.usuario_id = ?1) ORDER BY n.hasta DESC, n.id DESC'
    : 'AND n.hasta >= ?2 AND n.desde <= ?3 ORDER BY n.desde, n.id';
  const binds = memoria ? [yo, hoy] : [yo, isoMas(hoy, -DIAS_RECUERDO), isoMas(hoy, DIAS_ANTES + 1)];
  const { results } = await env.DB.prepare(`${SELECCION} ${cuando} LIMIT 50`).bind(...binds).all();
  const lista = [], vistos = vistosDe(request);
  for (const n of results) {
    // Una del calendario que nadie rezó no se recuerda: no hay nada que decir de ella.
    if (n.tipo === 'calendario' && !memoria && hoy > n.hasta && !n.personas) continue;
    // La del calendario antes de su víspera aún no se ve.
    if (n.tipo === 'calendario' && hoy < isoMas(n.desde, -1)) continue;
    const v = await vista(env, n, yo, hoy, cache, vistos.get(n.clave) || null);
    if (v) lista.push(v);
  }
  // Las que se quitaron y sigo yo solo. Solo a la app que sabe pintarlas: una versión anterior diría «La rezaron 0 personas».
  if (new URL(request.url).searchParams.get('solas') === '1') lista.push(...await listarSolas(env, yo, hoy, memoria, cache));
  return json(memoria ? lista.sort((a, b) => b.hasta.localeCompare(a.hasta)) : lista);
}

// La novena por su clave, si esta persona puede verla y unirse ahora. Si es del calendario y aún no tiene fila, se crea.
async function preparar(request, env, clave) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return { respuesta };
  const yo = usuario.id, hoy = hoyDe(env), cache = new Map();
  if (!/^[a-z0-9-]{1,40}$/.test(clave)) return { respuesta: error('no-existe', 404) };
  if (!clave.startsWith('int-')) await calendarioDeHoy(env, hoy, cache);
  const n = await env.DB.prepare(`${SELECCION} AND n.clave = ?2`).bind(yo, clave).first();
  if (!n || !await textosDe(env, n.textos, cache)) return { respuesta: error('no-existe', 404) };
  if (hoy > n.hasta) return { respuesta: error('terminada', 409) };
  return { usuario, n, hoy, cache };
}
const responder = async (env, x) => {
  const n = await env.DB.prepare(`${SELECCION} AND n.id = ?2`).bind(x.usuario.id, x.n.id).first();
  return n ? json(await vista(env, n, x.usuario.id, x.hoy, x.cache)) : error('no-existe', 404);
};
// Si justo ahora la han quitado, no hace nada: responder dirá que ya no está.
const unir = (env, novenaId, uid) => env.DB.prepare('INSERT OR IGNORE INTO novena_miembros (novena_id, usuario_id, unido_en) SELECT id, ?2, ?3 FROM novenas WHERE id = ?1')
  .bind(novenaId, uid, new Date().toISOString()).run();

// POST /api/novenas/:clave/unirme: «Me uno». Unirse otra vez no cuenta dos.
export async function unirme(request, env, _jwks, [clave]) {
  const x = await preparar(request, env, clave);
  if (x.respuesta) return x.respuesta;
  await unir(env, x.n.id, x.usuario.id);
  return responder(env, x);
}

// PUT /api/novenas/:clave/intencion { texto, anonima }: poner o cambiar la mía (me une si aún no lo estaba). No avisa a nadie.
export async function ponerIntencion(request, env, _jwks, [clave]) {
  const x = await preparar(request, env, clave);
  if (x.respuesta) return x.respuesta;
  if (x.n.tipo === 'intencion' && x.n.autor_id === x.usuario.id) return error('propia', 400);
  const c = await request.json().catch(() => null) || {};
  const texto = textoValido(c.texto);
  if (!texto) return error('texto', 400);
  if (c.anonima !== undefined && typeof c.anonima !== 'boolean') return error('anonima', 400);
  if (!hayClave(env)) return error('sin-clave', 503);
  if (!await pasaTope(env, x.usuario.id, 'texto-cambiar')) return error('muchas', 429);
  await unir(env, x.n.id, x.usuario.id);
  await env.DB.prepare(`UPDATE novena_miembros SET intencion = ?, intencion_anonima = ?, intencion_en = COALESCE(intencion_en, ?)
    WHERE novena_id = ? AND usuario_id = ?`).bind(await cifrar(env, texto, atadoIntencion(x.n.id, x.usuario.id)), c.anonima === true ? 1 : 0,
    new Date().toISOString(), x.n.id, x.usuario.id).run();
  return responder(env, x);
}

// DELETE /api/novenas/:clave/intencion: retirar la mía; sigo unido.
export async function quitarIntencion(request, env, _jwks, [clave]) {
  const { usuario } = await soloMiembro(request, env), sola = usuario && await quitarIntencionSola(env, clave, usuario.id);
  if (sola) return sola;
  const x = await preparar(request, env, clave);
  if (x.respuesta) return x.respuesta;
  await borrarAnotando(env, 'intencion-novena', x.n.id, x.usuario.id, () => [env.DB.prepare('UPDATE novena_miembros SET intencion = NULL, intencion_anonima = 0, intencion_en = NULL WHERE novena_id = ? AND usuario_id = ?')
    .bind(x.n.id, x.usuario.id)]);
  return responder(env, x);
}

// POST /api/novenas { texto, para, anonima, empieza: 'AAAA-MM-DD' }: una novena por una intención, de hoy a 30 días.
// o { peticion, textos, empieza }: por una petición que ya existe. Si ya tiene novena, 409 { error: 'ya-hay', clave }.
// Cuelga de una petición, como el Rosario viviente; quien la propone queda unido y se avisa a los invitados.
// Las novenas que se pueden proponer por una intención: las que sirven para cualquier fecha (no las que preparan
// una fiesta, como Navidad, el Espíritu Santo o la Asunción). Cada una con cómo se nombra en la invitación.
export const A_QUIEN = { 'por-una-intencion': '', 'san-jose': ' a San José', 'sagrado-corazon': ' al Sagrado Corazón',
  misericordia: ' de la Divina Misericordia', medjugorje: ' a la Reina de la Paz', carmen: ' a la Virgen del Carmen', inmaculada: ' a la Inmaculada' };

export async function proponer(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const c = await request.json().catch(() => null) || {};
  const hoy = hoyDe(env), e = c.empieza;
  const valida = typeof e === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e) && isoMas(e, 0) === e;
  if (!valida || e < hoy || e > isoMas(hoy, DIAS_ANTES)) return error('empieza', 400);
  const textos = c.textos === undefined ? 'por-una-intencion' : c.textos;
  if (typeof textos !== 'string' || !Object.hasOwn(A_QUIEN, textos)) return error('textos', 400);
  if (!await textosDe(env, textos)) return error('sin-textos', 409);
  const antes = async () => {   // cuántas a la vez y, porque se pueden quitar, cuántas al día: cada una avisa a los demás
    const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM novenas n JOIN peticiones p ON p.id = n.peticion_id
      WHERE (CASE WHEN n.de_otro THEN n.ofrece_id ELSE p.autor_id END) = ? AND n.hasta >= ?`).bind(usuario.id, hoy).first();
    return n >= MAX_ABIERTAS ? error('muchas-novenas', 429) : await pasaTope(env, usuario.id, 'novena') ? null : error('muchas', 429);
  };
  const dada = c.peticion !== undefined;
  const hecha = dada ? await peticionDada(env, usuario, c.peticion)
    : await crearPeticion(env, usuario, { estado: 'pide', texto: c.texto, para: c.para, anonima: c.anonima }, ctx, { avisar: false, antes });
  if (hecha.respuesta) return hecha.respuesta;
  const yaHay = async () => { const n = await env.DB.prepare('SELECT clave FROM novenas WHERE peticion_id = ?').bind(hecha.id).first(); return n && json({ error: 'ya-hay', clave: n.clave }, 409); };
  if (dada) { const no = await yaHay() || await antes(); if (no) return no; }
  const numero = numeroNuevo(), clave = `int-${numero}`, iso = new Date().toISOString();
  let id;
  try {
    ({ id } = await env.DB.prepare(`INSERT INTO novenas (id, clave, tipo, textos, peticion_id, desde, hasta, creada_en, de_otro, ofrece_id)
      VALUES (?, ?, 'intencion', ?, ?, ?, ?, ?, ?, ?) RETURNING id`).bind(numero, clave, textos, hecha.id, e, isoMas(e, 8), iso, hecha.deOtro ? 1 : 0, hecha.deOtro ? usuario.id : null).first());
    await unir(env, id, usuario.id);
  } catch (err) {
    // La petición que ya existía no se toca: solo se quita la novena a medio crear.
    if (!dada) await env.DB.prepare('DELETE FROM peticiones WHERE id = ?').bind(hecha.id).run();
    else if (id) await env.DB.prepare('DELETE FROM novenas WHERE id = ?').bind(id).run();
    else { const ya = await yaHay(); if (ya) return ya; }
    throw err;
  }
  await sumar(env, 'novenas');
  await despues(ctx, avisarNovena(env, { clave, a: A_QUIEN[textos], anonima: dada ? hecha.anonima : c.anonima === true, deOtro: hecha.deOtro, pide: hecha.pide, autor: usuario.nombre, autor_id: usuario.id, todos: hecha.todos, ids: hecha.ids }));
  return json({ clave, peticion_id: hecha.id }, 201);
}

// Tarea horaria: a las 18:00 de Madrid, si mañana empieza una novena del calendario con sus textos revisados,
// se avisa una sola vez a quien eligió «Todo»: la fila guarda avisada_en, y solo avisa quien la marca.
export async function avisarVisperas(env) {
  if (horaDe(env) !== 18) return;
  const manana = isoMas(hoyDe(env), 1), cache = new Map();
  for (const n of novenasDelAño(Number(manana.slice(0, 4))).filter(x => x.desde === manana)) {
    if (!await textosDe(env, n.id, cache)) continue;
    const clave = `${n.id}-${n.desde.slice(0, 4)}`, iso = new Date().toISOString();
    await env.DB.prepare(`INSERT OR IGNORE INTO novenas (clave, tipo, textos, desde, hasta, creada_en) VALUES (?, 'calendario', ?, ?, ?, ?)`)
      .bind(clave, n.id, n.desde, n.hasta, iso).run();
    const { meta } = await env.DB.prepare('UPDATE novenas SET avisada_en = ? WHERE clave = ? AND avisada_en IS NULL').bind(iso, clave).run();
    if (!meta.changes) continue;
    const { results } = await env.DB.prepare("SELECT id FROM usuarios WHERE estado = 'aprobado'").all();
    const cuerpo = `Mañana empieza la ${n.nombre[0].toLowerCase()}${n.nombre.slice(1)}. ¿La rezamos juntos? 🙏`;
    await avisar(env, results.map(u => ({ a: u.id, nivel: 'todo', cuerpo, destino: `novena:${clave}` })));
  }
}
