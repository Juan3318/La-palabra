// Avisos al móvil (Web Push) de La capilla — Fase 1C.
// Reglas (docs/superpowers/plans/2026-12-17-fase1c-avisos.md):
//  · El texto de una petición nunca va en el aviso: solo quién y qué ha pasado.
//  · Cada persona elige: «todo» (lo de la familia), «mio» (solo lo que es para ella) o «nada».
//  · De 22:00 a 8:00 (Madrid) no suena nada: se guarda y sale a las 8:00.
//  · Enviar un aviso nunca debe hacer fallar lo que la persona estaba haciendo.
// El cifrado de cada aviso (RFC 8291) y la firma del servidor (RFC 8292) los hace una biblioteca probada.
import { buildPushPayload } from '@block65/webcrypto-web-push';
import { json, error } from './respuestas.js';
import { leerSesion } from './sesion.js';
import { pasaTope } from './topes.js';

const TITULO = 'La capilla';
const ESPERA_VELAS = 3 * 36e5;   // como mucho un aviso de velas cada 3 horas por petición

/* ---------- claves del servidor ---------- */
const b64 = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
// AVISOS_CLAVE es un secreto de Cloudflare con la clave en formato JWK (lo crea el flujo «Crear claves de avisos»).
// Una clave mal guardada no rompe nada: es como si no hubiera avisos.
function claves(env) {
  if (!env.AVISOS_CLAVE) return null;
  try {
    const k = JSON.parse(env.AVISOS_CLAVE);
    const publica = b64(new Uint8Array([4, ...deB64(k.x), ...deB64(k.y)]));
    if (publica.length !== 87 || !k.d) return null;
    return { subject: 'https://lapalabradehoy.org', publicKey: publica, privateKey: k.d };
  } catch { return null; }
}

// GET /api/avisos/clave → { clave }: la parte pública, que el móvil necesita para suscribirse.
export async function clave(_request, env) {
  const c = claves(env);
  return c ? json({ clave: c.publicKey }) : error('sin-avisos', 503);
}

/* ---------- suscribirse y elegir ---------- */
async function conSesion(request, env) {
  const usuario = await leerSesion(env, request);
  return usuario ? { usuario } : { respuesta: error('sin-sesion', 401) };
}
// Solo los servicios de avisos de los móviles (Google, Apple, Mozilla, Microsoft): así nadie puede usar
// el servidor para mandar peticiones a otras webs.
const SERVICIOS = /^(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
const MAX_MOVILES = 5;
const valida = (s, env) => {
  try {
    if (typeof s.endpoint !== 'string' || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return false;
    const u = new URL(s.endpoint);
    const servicio = SERVICIOS.test(u.hostname) || (env.AVISOS_HOST_PRUEBA && u.hostname === env.AVISOS_HOST_PRUEBA);
    return u.protocol === 'https:' && servicio && !u.port && !u.username && !u.password && s.endpoint.length <= 1000
      && deB64(s.keys.p256dh).length === 65 && deB64(s.keys.auth).length === 16;
  } catch { return false; }
};

// POST /api/avisos/suscripcion { endpoint, keys: { p256dh, auth } }. Vale para quien espera a que le den paso.
export async function suscribir(request, env) {
  const { usuario, respuesta } = await conSesion(request, env);
  if (respuesta) return respuesta;
  const s = await request.json().catch(() => null);
  if (!s || !s.keys || !valida(s, env)) return error('suscripcion', 400);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO suscripciones (usuario_id, endpoint, p256dh, auth, creada_en) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (endpoint) DO UPDATE SET usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth`)
      .bind(usuario.id, s.endpoint, s.keys.p256dh, s.keys.auth, new Date().toISOString()),
    // Como mucho MAX_MOVILES por persona: el más antiguo deja sitio al nuevo.
    env.DB.prepare(`DELETE FROM suscripciones WHERE usuario_id = ?1 AND id NOT IN (SELECT id FROM suscripciones WHERE usuario_id = ?1 ORDER BY id DESC LIMIT ${MAX_MOVILES})`).bind(usuario.id),
  ]);
  return json(null, 204);
}

// DELETE /api/avisos/suscripcion { endpoint }: «Desactivar en este móvil».
export async function desuscribir(request, env) {
  const { usuario, respuesta } = await conSesion(request, env);
  if (respuesta) return respuesta;
  const s = await request.json().catch(() => null) || {};
  await env.DB.prepare('DELETE FROM suscripciones WHERE endpoint = ? AND usuario_id = ?').bind(String(s.endpoint || ''), usuario.id).run();
  return json(null, 204);
}

// GET / PUT /api/avisos/preferencia { avisos: 'todo' | 'mio' | 'nada' }: vale para todos sus móviles.
export async function preferencia(request, env) {
  const { usuario, respuesta } = await conSesion(request, env);
  if (respuesta) return respuesta;
  if (request.method === 'GET') return json({ avisos: usuario.avisos || 'todo' });
  const { avisos } = await request.json().catch(() => null) || {};
  if (!['todo', 'mio', 'nada'].includes(avisos)) return error('avisos', 400);
  await env.DB.prepare('UPDATE usuarios SET avisos = ? WHERE id = ?').bind(avisos, usuario.id).run();
  return json(null, 204);
}

// POST /api/avisos/prueba: un aviso solo a mis móviles, de día o de noche.
export async function prueba(request, env) {
  const { usuario, respuesta } = await conSesion(request, env);
  if (respuesta) return respuesta;
  // Como mucho uno por minuto (cuenta solo si se apunta la hora: dos toques a la vez no pasan los dos).
  const hace = new Date(Date.now() - 60e3).toISOString();
  const ok = await env.DB.prepare('UPDATE usuarios SET prueba_en = ? WHERE id = ? AND (prueba_en IS NULL OR prueba_en < ?) RETURNING id')
    .bind(new Date().toISOString(), usuario.id, hace).first();
  if (!ok) return error('espera', 429);
  await enviarA(env, usuario.id, { cuerpo: 'Así te llegarán los avisos de La capilla.', destino: 'capilla' });
  return json(null, 204);
}

/* ---------- enviar ---------- */
// Hora de Madrid (0-23). En las pruebas se fija con AVISOS_HORA.
export function horaMadrid(env) {
  if (env.AVISOS_HORA !== undefined) return Number(env.AVISOS_HORA);
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
}
const deNoche = env => { const h = horaMadrid(env); return h >= 22 || h < 8; };

// Envía un aviso a todos los móviles de una persona. Los que ya no existen (404/410) se borran.
async function enviarA(env, usuarioId, { cuerpo, destino, ttl = 24 * 3600 }) {
  const c = claves(env);
  if (!c) return;
  const { results } = await env.DB.prepare('SELECT endpoint, p256dh, auth FROM suscripciones WHERE usuario_id = ?').bind(usuarioId).all();
  await Promise.all(results.map(async s => {
    try {
      const carga = await buildPushPayload({ data: JSON.stringify({ titulo: TITULO, cuerpo, destino }), options: { ttl, urgency: 'normal' } },
        { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } }, c);
      const r = await fetch(s.endpoint, carga);
      if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM suscripciones WHERE endpoint = ?').bind(s.endpoint).run();
    } catch (e) { console.warn('aviso', e && e.message); }
  }));
}

// Reparte avisos: [{ a, nivel: 'todo' | 'mio', cuerpo, destino, de }]. «de» es el id de quien lo provoca, si el aviso
// lleva su nombre: si se va antes de las 8:00, su aviso en espera se borra con él (migrations/0014). «todo» solo llega a quien eligió «Todo
// lo de la familia»; «mio» también a quien eligió «Solo lo que me piden a mí». Nunca lanza errores.
export async function avisar(env, lista) {
  try {
    lista = lista.filter(x => x && x.a);
    if (!lista.length || !claves(env)) return;
    const ids = [...new Set(lista.map(x => x.a))];
    // La lista va en un solo parámetro: D1 admite 100 por consulta, y con más personas no saldría ningún aviso.
    const { results } = await env.DB.prepare('SELECT id, avisos FROM usuarios WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).all();
    const quiere = new Map(results.map(u => [u.id, u.avisos || 'todo']));
    const van = lista.filter(x => { const q = quiere.get(x.a); return q === 'todo' || (q === 'mio' && x.nivel === 'mio'); });
    if (!van.length) return;
    if (deNoche(env)) {
      const ahora = new Date().toISOString();
      await env.DB.batch(van.map(x => env.DB.prepare('INSERT INTO avisos_pendientes (usuario_id, cuerpo, destino, creado_en, de_id) VALUES (?, ?, ?, ?, ?)').bind(x.a, x.cuerpo, x.destino, ahora, x.de ?? null)));
      return;
    }
    await Promise.all(van.map(x => enviarA(env, x.a, x)));
  } catch (e) { console.warn('avisar', e && e.message); }
}

// Los dos gestos de compañía. Su final sirve también para reconocerlos en la cola de la noche.
const PRESENTE = ' te tiene presente en su oración ❤️', VELA = ' ha encendido una vela por ti 🕯️';

// Si todo lo que esperaba era compañía, un solo aviso que dice de quién (A98); si hay algo más, null.
function acompanado(avisos) {
  const personas = new Map();
  for (const x of avisos) {
    const fin = [PRESENTE, VELA].find(f => x.cuerpo.endsWith(f));
    if (!fin || x.de_id === null) return null;
    personas.set(x.de_id, x.cuerpo.slice(0, -fin.length));
  }
  const partes = [...new Set(personas.values())].slice(0, 3), mas = personas.size - partes.length;
  if (mas) partes.push(mas === 1 ? '1 persona más' : `${mas} personas más`);
  const quien = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0];
  return { cuerpo: `${quien} ${personas.size > 1 ? 'te han' : 'te ha'} acompañado esta noche en su oración ❤️`,
    destino: avisos.every(x => x.destino === avisos[0].destino) ? avisos[0].destino : 'capilla' };
}

// Desde la tarea horaria: a partir de las 8:00 sale lo que esperaba de la noche. Varios avisos de la misma
// persona se juntan en uno («Mientras descansabas: 3 novedades»), para no despertar el móvil a ráfagas.
export async function enviarPendientes(env) {
  if (deNoche(env) || !claves(env)) return;   // sin clave, la cola espera
  // La elección de cada persona se mira ahora: si a las 8:00 ya ha elegido «Nada», no suena.
  const { results } = await env.DB.prepare(`SELECT a.id, a.usuario_id, a.cuerpo, a.destino, a.de_id, u.avisos FROM avisos_pendientes a
    JOIN usuarios u ON u.id = a.usuario_id ORDER BY a.id`).all();
  if (!results.length) return;
  const porPersona = new Map();
  for (const r of results) porPersona.set(r.usuario_id, [...(porPersona.get(r.usuario_id) || []), r]);
  // Cada persona: primero se intenta enviar y después se borra lo suyo (si algo falla, no se pierde lo de los demás).
  await Promise.all([...porPersona].map(async ([a, avisos]) => {
    try {
      if (avisos[0].avisos !== 'nada') await enviarA(env, a, avisos.length === 1 ? avisos[0]
        : acompanado(avisos) || { cuerpo: `Mientras descansabas: ${avisos.length} novedades en La capilla.`, destino: 'capilla' });
      await env.DB.prepare('DELETE FROM avisos_pendientes WHERE usuario_id = ? AND id <= ?').bind(a, avisos.at(-1).id).run();
    } catch (e) { console.warn('pendientes', e && e.message); }
  }));
}

// Los avisos se envían cuando la respuesta ya ha salido (ctx.waitUntil): la persona no espera por ellos.
// Sin ctx (en las pruebas), se espera a que terminen.
export async function despues(ctx, promesa) {
  const segura = Promise.resolve(promesa).catch(e => console.warn('avisos', e && e.message));   // nunca hace fallar la acción
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(segura); else await segura;
}

/* ---------- los avisos de cada momento ---------- */
const quienEs = p => p.anonima ? 'Alguien de la familia' : p.autor;
const miembrosMenos = async (env, id) => (await env.DB.prepare("SELECT id FROM usuarios WHERE estado = 'aprobado' AND id != ?").bind(id).all()).results.map(r => r.id);
const admins = async env => (await env.DB.prepare("SELECT id FROM usuarios WHERE es_admin = 1 AND estado = 'aprobado'").all()).results.map(r => r.id);

// Una petición o acción de gracias nueva: { id, estado, anonima, autor, autor_id, todos, ids }.
export async function avisarPublicacion(env, p) {
  const quien = quienEs(p);
  if (p.todos) {
    const cuerpo = p.estado === 'gracias' ? `${quien} da gracias 🙌` : `${quien} pide oración.`;
    return avisar(env, (await miembrosMenos(env, p.autor_id)).map(a => ({ a, nivel: 'todo', cuerpo, destino: `detalle:${p.id}` })));
  }
  const cuerpo = p.estado === 'gracias' ? `${quien} da gracias contigo 🙌` : `${quien} te pide oración.`;
  return avisar(env, p.ids.filter(a => a !== p.autor_id).map(a => ({ a, nivel: 'mio', cuerpo, destino: `detalle:${p.id}` })));
}

// Una petición pasa a acción de gracias: a quien la veía; para quien encendió vela o era destinatario es «suyo».
export async function avisarRespuesta(env, peticionId) {
  const p = await env.DB.prepare('SELECT p.id, p.autor_id, p.anonima, p.para_todos, u.nombre AS autor FROM peticiones p JOIN usuarios u ON u.id = p.autor_id WHERE p.id = ?').bind(peticionId).first();
  if (!p) return;
  const suyos = new Set((await env.DB.prepare(`SELECT usuario_id AS id FROM velas WHERE peticion_id = ?1 UNION SELECT usuario_id FROM destinatarios WHERE peticion_id = ?1`).bind(p.id).all()).results.map(r => r.id));
  const ven = p.para_todos ? await miembrosMenos(env, p.autor_id) : [...suyos];
  const cuerpo = `${quienEs(p)} da gracias: ha llegado la respuesta 🙌`;
  return avisar(env, ven.filter(a => a !== p.autor_id).map(a => ({ a, nivel: suyos.has(a) ? 'mio' : 'todo', cuerpo, destino: `detalle:${p.id}` })));
}

// Una novedad («Contar cómo va»): a todos los que ven la petición menos su autor. Es «suyo» solo para quien
// la recibió directamente (diseño, sección 7): lo de toda la familia no suena a quien eligió «Solo lo mío». Nunca lleva el texto.
export async function avisarNovedad(env, peticionId) {
  const p = await env.DB.prepare('SELECT p.id, p.autor_id, p.anonima, p.para_todos, u.nombre AS autor FROM peticiones p JOIN usuarios u ON u.id = p.autor_id WHERE p.id = ?').bind(peticionId).first();
  if (!p) return;
  const suyos = new Set((await env.DB.prepare('SELECT usuario_id AS id FROM destinatarios WHERE peticion_id = ?').bind(p.id).all()).results.map(r => r.id));
  const ven = p.para_todos ? await miembrosMenos(env, p.autor_id) : [...suyos];
  const cuerpo = `${quienEs(p)} cuenta cómo va 🙏`;
  return avisar(env, ven.filter(a => a !== p.autor_id).map(a => ({ a, nivel: suyos.has(a) ? 'mio' : 'todo', cuerpo, destino: `detalle:${p.id}` })));
}

// Hasta cuándo tiene que ser el último aviso de vela para que salga otro. De noche no hay espera: nada suena, y a las
// 8:00 sale un solo aviso que tiene que nombrar a todos los que han acompañado (A98).
const sinRepetirDesde = env => new Date(Date.now() - (deNoche(env) ? 0 : ESPERA_VELAS)).toISOString();

// Una vela por lo de otro («quien» es la persona, { id, nombre }): al autor, como mucho una vez cada 3 horas por petición.
export async function avisarVela(env, peticionId, quien) {
  const desde = sinRepetirDesde(env);
  const p = await env.DB.prepare(`UPDATE peticiones SET vela_avisada_en = ? WHERE id = ? AND (vela_avisada_en IS NULL OR vela_avisada_en <= ?) RETURNING autor_id`)
    .bind(new Date().toISOString(), peticionId, desde).first();
  if (p) return avisar(env, [{ a: p.autor_id, nivel: 'mio', de: quien.id, cuerpo: quien.nombre + VELA, destino: `detalle:${peticionId}` }]);
}

// La vela por todas (Un rato por todos): un solo aviso por autor, aunque haya encendido en varias peticiones suyas,
// y con la misma espera entre avisos de vela que una vela normal. Pocas consultas, sea cual sea el número de velas.
export async function avisarVelas(env, ids, quien) {
  if (!ids.length) return;
  const desde = sinRepetirDesde(env);
  const { results } = await env.DB.prepare(`UPDATE peticiones SET vela_avisada_en = ?1 WHERE id IN (SELECT value FROM json_each(?2))
    AND (vela_avisada_en IS NULL OR vela_avisada_en <= ?3) RETURNING id, autor_id`).bind(new Date().toISOString(), JSON.stringify(ids), desde).all();
  const porAutor = new Map();
  for (const r of results) porAutor.set(r.autor_id, [...(porAutor.get(r.autor_id) || []), r.id]);
  return avisar(env, [...porAutor].map(([a, suyas]) => ({ a, nivel: 'mio', de: quien.id, cuerpo: quien.nombre + VELA,
    destino: suyas.length === 1 ? `detalle:${suyas[0]}` : 'capilla' })));
}

export const avisarPresente = (env, a, quien) => avisar(env, [{ a, nivel: 'mio', de: quien.id, cuerpo: quien.nombre + PRESENTE, destino: 'capilla' }]);
// Entrar y borrarse una y otra vez no hace sonar el móvil sin parar: seis al día como mucho. La solicitud sale igual en la lista (T133).
export async function avisarSolicitud(env, quien) {
  const a = [];
  for (const id of await admins(env)) if (await pasaTope(env, id, 'avisar-solicitud')) a.push(id);
  return avisar(env, a.map(x => ({ a: x, nivel: 'mio', de: quien.id, cuerpo: `${quien.nombre} pide entrar en La capilla.`, destino: 'admin' })));
}
// Un recordatorio al día, entre las 10 y las 14 de Madrid, si alguien lleva 12 horas o más esperando: si se han gastado los seis
// avisos de arriba, una solicitud de verdad no suena (T143). Sin nombres. Caduca en 4 horas: que no llegue cuando ya no espera nadie.
export async function avisarEspera(env) {
  const h = horaMadrid(env); if (h < 10 || h >= 14) return;
  const { n } = await env.DB.prepare("SELECT COUNT(*) n FROM usuarios WHERE estado = 'pendiente' AND creado_en <= ?").bind(new Date(Date.now() - 12 * 36e5).toISOString()).first();
  if (!n) return;   // sin nadie esperando, no se apunta nada
  const a = [];
  for (const id of await admins(env)) if (await pasaTope(env, id, 'avisar-espera')) a.push(id);
  const cuerpo = `Hay ${n === 1 ? 'una persona' : `${n} personas`} esperando para entrar en La capilla.`;
  return avisar(env, a.map(x => ({ a: x, nivel: 'mio', cuerpo, destino: 'admin', ttl: 4 * 3600 })));
}
// Sin «de»: tiene que llegar aunque la persona ya no esté.
export const avisarBaja = async (env, nombre) => avisar(env, (await admins(env)).map(a => ({ a, nivel: 'mio', cuerpo: `${nombre} se ha dado de baja.`, destino: 'admin' })));
export const avisarPaso = (env, a, admin) => avisar(env, [{ a, nivel: 'mio', de: admin.id, cuerpo: `${admin.nombre} te ha dado paso. Ya puedes entrar en La capilla.`, destino: 'capilla' }]);

/* ---------- Rosario viviente (nunca con el texto de la petición) ---------- */
// Reparte la invitación a rezar juntos. Si se ofrece por la petición de otra persona (x.deOtro), a quien pidió (x.pide)
// se le dice que es por lo suyo, y le llega también con «Solo lo que me piden a mí» (Juan, 28 dic, A76).
async function invitar(env, x, { todos, tuya, ofrece, destino }) {
  const de = x.deOtro ? x.autor_id : null;   // si quien ofrece se va, su aviso en espera se va con él
  const ids = (x.todos ? await miembrosMenos(env, x.autor_id) : x.ids).filter(a => a !== x.autor_id && !(x.deOtro && a === x.pide));
  const lista = ids.map(a => ({ a, nivel: x.todos ? 'todo' : 'mio', cuerpo: x.todos ? todos : tuya, destino, de }));
  if (x.deOtro) lista.push({ a: x.pide, nivel: 'mio', cuerpo: ofrece, destino, de });
  return avisar(env, lista);
}

// La invitación a un Rosario a una hora: { id, cuando, anonima, autor, autor_id, todos, ids }.
export async function avisarHora(env, x) {
  const quien = quienEs(x), destino = `hora:${x.id}`;
  if (x.todos) return avisar(env, (await miembrosMenos(env, x.autor_id)).map(a => ({ a, nivel: 'todo', cuerpo: `${quien} invita a rezar el Rosario ${x.cuando} 📿`, destino })));
  return avisar(env, x.ids.filter(a => a !== x.autor_id).map(a => ({ a, nivel: 'mio', cuerpo: `${quien} te invita a rezar el Rosario ${x.cuando} 📿`, destino })));
}

// La invitación: { rosario, anonima, autor, autor_id, todos, ids, deOtro, pide }.
export function avisarInvitacion(env, x) {
  const quien = quienEs(x);
  return invitar(env, x, { todos: `${quien} invita a rezar un Rosario 📿`, tuya: `${quien} te invita a rezar un Rosario 📿`,
    ofrece: `${quien} ofrece un Rosario por lo que pides 📿`, destino: `rosario:${x.rosario}` });
}

// La invitación a una novena por una intención: { clave, a, anonima, autor, autor_id, todos, ids, deOtro, pide }.
export function avisarNovena(env, x) {
  // x.a: a quién se reza, «» o « a San José»; nunca el texto de la intención.
  const quien = quienEs(x), a_quien = x.a || '';
  return invitar(env, x, { todos: `${quien} invita a una novena${a_quien} 🙏`, tuya: `${quien} te invita a una novena${a_quien} 🙏`,
    ofrece: `${quien} ofrece una novena por lo que pides 🙏`, destino: `novena:${x.clave}` });
}

// «Pedir ayuda para terminar»: a quienes ven la petición, menos a quien convoca. { rosario, peticion, ofrece }:
// ofrece es la persona que lo convoca ({ id, nombre }) si no es quien escribió la petición.
export async function avisarAyuda(env, { rosario, peticion, ofrece = null }) {
  const p = await env.DB.prepare('SELECT p.autor_id, p.anonima, p.para_todos, u.nombre FROM peticiones p JOIN usuarios u ON u.id = p.autor_id WHERE p.id = ?').bind(peticion).first();
  if (!p) return;
  const quien = ofrece ? ofrece.nombre : quienEs({ anonima: p.anonima === 1, autor: p.nombre }), yo = ofrece ? ofrece.id : p.autor_id, de = ofrece ? yo : null;
  const cuerpo = `${quien} pide ayuda para terminar el Rosario. ¿Rezas un misterio más? 📿`, destino = `rosario:${rosario}`;
  if (p.para_todos) return avisar(env, (await miembrosMenos(env, yo)).map(a => ({ a, nivel: 'todo', cuerpo, destino, de })));
  const { results } = await env.DB.prepare('SELECT usuario_id FROM destinatarios WHERE peticion_id = ?').bind(peticion).all();
  return avisar(env, [p.autor_id, ...results.map(x => x.usuario_id)].filter(a => a !== yo).map(a => ({ a, nivel: 'mio', cuerpo, destino, de })));
}

// Los avisos en cola (esperando a las 8:00) de lo que ha escrito esta persona: sus peticiones y sus Rosarios.
// (Los que llevan su nombre por un gesto suyo, como una vela, se borran solos: ver «de» en avisar.)
// Se borran con ella al darse de baja, para que nadie reciba por la mañana un aviso de algo que ya no existe.
export const borrarColaDeAutor = (env, uid) => env.DB.prepare(`DELETE FROM avisos_pendientes WHERE destino IN (
  SELECT 'detalle:' || id FROM peticiones WHERE autor_id = ?1
  UNION SELECT 'rosario:' || r.id FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id WHERE p.autor_id = ?1
  UNION SELECT 'hora:' || h.id FROM rosarios_hora h JOIN peticiones p ON p.id = h.peticion_id WHERE p.autor_id = ?1
  UNION SELECT 'novena:' || n.clave FROM novenas n JOIN peticiones p ON p.id = n.peticion_id WHERE p.autor_id = ?1)
  -- «Ana y Luis se han unido»: lleva su nombre y no se puede deshacer en parte. Quien convoca lo sigue viendo al abrir el Rosario.
  OR (cuerpo LIKE '% unido a tu Rosario%' AND instr(cuerpo, (SELECT nombre FROM usuarios WHERE id = ?1)) > 0 AND destino IN (SELECT 'rosario:' || rosario_id FROM rosario_unidos WHERE usuario_id = ?1))`).bind(uid);
