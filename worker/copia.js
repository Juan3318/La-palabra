// Copia de seguridad de La capilla: cada madrugada, cifrada entera, en otra base de datos (COPIAS) de la Unión Europea.
// Diseño: docs/superpowers/specs/2026-12-26-copia-base-datos-design.md. Recuperar: recuperar/index.js (servidor aparte).
// Sin la base COPIAS configurada, nada de esto hace nada.
import { avisar } from './avisos.js';
import { llevarBorrados } from './borrados.js';

// Qué se copia, en orden: primero las tablas de las que dependen las demás.
export const SE_COPIA = ['usuarios', 'peticiones', 'destinatarios', 'velas', 'grupos', 'grupo_miembros', 'presentes', 'novedades', 'reacciones',
  'vistas', 'rosarios', 'rosario_unidos', 'rosario_misterios', 'rosarios_hora', 'rosario_hora_gente', 'novenas', 'novena_miembros', 'novenas_a_solas', 'resumen_dia', 'resumen_periodo'];
// Qué no: accesos y avisos (tras recuperar, cada uno vuelve a entrar y a activarlos), y lo que solo vive unos días.
// Una tabla nueva tiene que ir en una de las dos listas: si no, falla una prueba.
export const NO_SE_COPIA = ['sesiones', 'suscripciones', 'avisos_pendientes', 'avisos_admin', 'topes', 'borrados', 'copia_estado'];

const GUARDA = 21 * 864e5, SIN_COPIA = 36 * 36e5;
const FILAS = { peticiones: 700, novedades: 700, rosario_unidos: 700, rosario_hora_gente: 700, novena_miembros: 700, novenas_a_solas: 700 };   // con textos largos: menos filas por trozo
const FILAS_NORMAL = 5000;   // D1 admite hasta 2 MB por fila
const b64 = u8 => { if (u8.toBase64) return u8.toBase64(); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const t = atob(s), u8 = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u8[i] = t.charCodeAt(i); return u8; };

// La clave sale de TEXTO_CLAVE con un uso distinto («copia-v1»): no hay otra que guardar.
async function claveCopia(env) {
  if (typeof env.TEXTO_CLAVE !== 'string' || env.TEXTO_CLAVE.length < 32) throw new Error('sin-clave');
  const t = new TextEncoder(), base = await crypto.subtle.importKey('raw', t.encode(env.TEXTO_CLAVE), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: t.encode('la-palabra'), info: t.encode('copia-v1') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
// Cada trozo va atado a su copia y a su sitio («3 de 17»): no se puede cambiar, quitar ni mezclar con otro día sin que se note.
const algo = (iv, creada, n, total) => ({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(`copia:${creada}:${n}/${total}`) });
async function cerrar(clave, texto, ...sitio) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt(algo(iv, ...sitio), clave, new TextEncoder().encode(texto)));
  const junto = new Uint8Array(12 + c.length); junto.set(iv); junto.set(c, 12);
  return b64(junto);
}
// Si algo ha cambiado o la clave no es la suya, el descifrado falla: no hace falta comparar nada más.
const abrir = (clave, sobre, ...sitio) => { const u8 = deB64(sobre); return crypto.subtle.decrypt(algo(u8.subarray(0, 12), ...sitio), clave, u8.subarray(12)); };

// Abre los trozos de una copia, uno a uno. Falla si falta alguno, está dañado o la clave no es la suya.
async function* trozosDe(env, { id, creada_en, trozos }) {
  const clave = await claveCopia(env);
  for (let n = 0; n < trozos; n++) {
    const datos = await env.COPIAS.prepare('SELECT datos FROM copia_trozos WHERE copia_id = ? AND n = ?').bind(id, n).first('datos');
    if (!datos) throw new Error('falta-trozo');
    yield await abrir(clave, datos, creada_en, n, trozos);
  }
}

// Una copia ya guardada → { creada_en, partes: [{ t: tabla, c: columnas, f: filas }] }, en el orden de SE_COPIA.
export async function leerCopia(env, id) {
  const c = await env.COPIAS.prepare('SELECT id, creada_en, trozos FROM copias WHERE id = ? AND buena = 1').bind(id).first();
  if (!c) throw new Error('no-existe');
  const partes = []; for await (const t of trozosDe(env, c)) partes.push(...JSON.parse(new TextDecoder().decode(t)));
  return { creada_en: c.creada_en, partes };
}

// El plan gratuito da 10 ms de proceso y 50 consultas por tarea. Por eso:
//  · el JSON lo monta la base de datos (json_group_array), que no gasta ese tiempo, y aquí solo se cifra y se guarda;
//  · no se comprime: ocupa poco, y comprimir era lo más caro;
//  · guardar y comprobar van en dos tareas seguidas (ver pasoCopia).
export async function guardarCopia(env, ahora = new Date()) {
  await llevarBorrados(env, ahora);
  const creada = ahora.toISOString();
  const cuantas = await env.DB.prepare(`SELECT ${SE_COPIA.map(t => `(SELECT COUNT(*) FROM ${t}) AS n_${t}, (SELECT group_concat(name) FROM pragma_table_info('${t}')) AS c_${t}`).join(', ')}`).first();
  const partes = SE_COPIA.flatMap(t => {
    const por = FILAS[t] || FILAS_NORMAL, veces = Math.max(1, Math.ceil(cuantas['n_' + t] / por));
    return Array.from({ length: veces }, (_, k) => ({ t, c: cuantas['c_' + t].split(','), desde: k * por, por: k === veces - 1 ? -1 : por }));   // el último, hasta el final
  });
  // Todo en un solo «batch»: es la foto de un mismo instante.
  const leidas = await env.DB.batch(partes.map(p => env.DB.prepare(`SELECT COUNT(*) n, json_group_array(json_array(${p.c.join(',')})) f FROM (SELECT * FROM ${p.t} ORDER BY rowid LIMIT ? OFFSET ?)`).bind(p.por, p.desde)));
  let filas = 0; const textos = [];
  for (const [i, r] of leidas.entries()) {
    const { n, f } = r.results[0], { t, c } = partes[i];
    if (!n) continue;
    filas += n;
    const parte = `{"t":"${t}","c":${JSON.stringify(c)},"f":${f}}`;
    if (textos.length && textos.at(-1).length + parte.length < 600_000) textos[textos.length - 1] += ',' + parte; else textos.push(parte);
  }
  const clave = await claveCopia(env);
  const { id } = await env.COPIAS.prepare('INSERT INTO copias (creada_en, filas, trozos) VALUES (?, ?, ?) RETURNING id').bind(creada, filas, textos.length).first();
  for (const [n, x] of textos.entries()) await env.COPIAS.prepare('INSERT INTO copia_trozos (copia_id, n, datos) VALUES (?, ?, ?)')
    .bind(id, n, await cerrar(clave, `[${x}]`, creada, n, textos.length)).run();
  return id;
}

// Solo vale si, al volver a leerla de la base de copias, se abre entera. Entonces se borran las antiguas y las que no valen.
export async function comprobarCopia(env, ahora = new Date()) {
  const c = await env.COPIAS.prepare('SELECT id, creada_en, trozos FROM copias WHERE buena = 0 ORDER BY id DESC LIMIT 1').first();
  if (!c) return false;
  let abiertos = 0;
  try { for await (const t of trozosDe(env, c)) if (t.byteLength) abiertos++; } catch (e) { console.warn('copia', e && e.message); }
  const buena = abiertos === c.trozos && c.trozos > 0;
  await env.COPIAS.batch([
    env.COPIAS.prepare('UPDATE copias SET buena = 1 WHERE id = ? AND ?').bind(c.id, buena ? 1 : 0),
    env.COPIAS.prepare('DELETE FROM copias WHERE creada_en < ? OR buena = 0').bind(new Date(+ahora - GUARDA).toISOString()),
  ]);
  if (buena) await anotar(env, 'ultima', c.creada_en);
  return buena;
}

// La tarea de madrugada se ejecuta cuatro veces seguidas (wrangler.jsonc): una guarda, la siguiente comprueba, y las
// otras dos solo hacen algo si la primera vez no salió bien.
export async function pasoCopia(env, ahora = new Date()) {
  if (!env.COPIAS) return 'sin-copias';
  if (await env.COPIAS.prepare('SELECT 1 FROM copias WHERE buena = 0 LIMIT 1').first()) return await comprobarCopia(env, ahora) ? 'comprobada' : 'no-vale';
  const hace = new Date(+ahora - 12 * 36e5).toISOString();
  if (await env.COPIAS.prepare('SELECT 1 FROM copias WHERE buena = 1 AND creada_en > ? LIMIT 1').bind(hace).first()) return 'ya-esta';
  await guardarCopia(env, ahora);
  return 'guardada';
}
const anotar = (env, clave, valor) => env.DB.prepare('INSERT INTO copia_estado (clave, valor) VALUES (?1, ?2) ON CONFLICT (clave) DO UPDATE SET valor = ?2').bind(clave, valor).run();

// Para el panel: { ultima, bien }. null si la copia no está puesta en marcha. «bien» es false tras 36 horas sin una copia buena.
export async function estadoCopia(env, ahora = new Date()) {
  if (!env.COPIAS) return null;
  const e = Object.fromEntries((await env.DB.prepare('SELECT clave, valor FROM copia_estado').all()).results.map(r => [r.clave, r.valor]));
  return { ultima: e.ultima || null, bien: +ahora - Date.parse(e.ultima || e.desde || ahora.toISOString()) <= SIN_COPIA, desde: e.desde, avisado: e.avisado };
}

// Cada hora: lleva los borrados y, si hace 36 horas que no hay una copia buena, avisa a Juan (una vez al día).
export async function vigilarCopia(env, ahora = new Date()) {
  try { await llevarBorrados(env, ahora); } catch (e) { console.warn('borrados', e && e.message); }
  const e = await estadoCopia(env, ahora);
  if (!e) return;
  if (!e.desde) await anotar(env, 'desde', ahora.toISOString());   // las 36 horas cuentan desde que se puso en marcha
  const dia = ahora.toISOString().slice(0, 10);
  if (e.bien || e.avisado === dia) return;
  await anotar(env, 'avisado', dia);
  const { results } = await env.DB.prepare("SELECT id FROM usuarios WHERE es_admin = 1 AND estado = 'aprobado'").all();
  await avisar(env, results.map(r => ({ a: r.id, nivel: 'mio', cuerpo: 'La copia de seguridad de La capilla no se está guardando.', destino: 'admin' })));
}
