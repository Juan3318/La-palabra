// Peticiones y acciones de gracias de La capilla, y sus velas.
// La visibilidad se decide aquí, nunca solo en la pantalla: quien no puede ver una petición recibe 404,
// para no revelar ni que existe. «Sin mi nombre»: el autor se guarda, pero nunca se envía a otro móvil.
import { borrarAnotando } from './borrados.js';
import { sumar } from './resumen.js';
import { cerrarRosario } from './rosarios.js';
import { alQuitar } from './horas.js';
import { alRetirar, diaConUnidos } from './novenas-solas.js';
import { alRetirar as alRetirarRosario, hayUnidos } from './rosarios-quitar.js';
import { json, error } from './respuestas.js';
import { soloMiembro, textoValido } from './familia.js';
import { miembrosValidos } from './grupos.js';
import { cifrar, leerCampo, esCifrado, hayClave } from './cifrado.js';
import { pasaTope } from './topes.js';
import { novedadesDe, quienReacciona } from './novedades.js';
import { avisosDe, lineaDe, marcarVista, ultimasMias, velasMias } from './vistas.js';
import { avisarPublicacion, avisarRespuesta, avisarVela, despues } from './avisos.js';

const MAX_DIA = 20;   // publicaciones por persona y día, para frenar abusos o errores

// Fecha de hoy en Madrid (AAAA-MM-DD).
export const hoyMadrid = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

// Desde cuándo cuenta el plazo de una petición: lo último entre pedirla, renovarla y terminar su Rosario o su novena.
// Con un Rosario abierto, el plazo no corre ('9999'); con una novena en marcha, tampoco (acaba en el futuro).
const PLAZO_DESDE = `MAX(COALESCE(p.renovada_en, p.creada_en),
  COALESCE((SELECT COALESCE(r.cerrado_en, '9999') FROM rosarios r WHERE r.peticion_id = p.id), ''),
  COALESCE((SELECT h.empieza_en FROM rosarios_hora h WHERE h.peticion_id = p.id), ''),
  COALESCE((SELECT n.hasta || 'T23:59:59.999Z' FROM novenas n WHERE n.peticion_id = p.id), ''))`;
const PREGUNTA_DIAS = 14, REPOSO_DIAS = 21;   // se pregunta a los 14; sin respuesta en 7 más, reposa
const vencida = dias => `(p.estado = 'pide' AND ${PLAZO_DESDE} <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${dias} days'))`;
export const EN_REPOSO = vencida(REPOSO_DIAS);
export const POR_RESPONDER = `(${vencida(PREGUNTA_DIAS)} AND NOT ${EN_REPOSO})`;

// Condiciones SQL «la puede ver ?» (el ? es el id de quien mira; se usa dos veces).
// ALCANZA: es mía o me la dirigieron. Solo para la memoria de Rosarios, que se conserva aunque la petición repose.
const DIRIGIDA = `(p.para_todos = 1 OR EXISTS (SELECT 1 FROM destinatarios d WHERE d.peticion_id = p.id AND d.usuario_id = ?))`;
export const ALCANZA = `(p.autor_id = ? OR ${DIRIGIDA})`;
// VISIBLE: lo mismo, pero en reposo solo la ve su autor. Es la que se usa en todo lo demás.
export const VISIBLE = `(p.autor_id = ? OR (${DIRIGIDA} AND NOT ${EN_REPOSO}))`;

// Una vela por persona y petición (Juan, 2 ene 2027). Se puede encender si no hay ninguna mía, o si después de la última
// quien pidió ha contado cómo va o ha dicho que sigamos rezando. El ? es el id de quien mira.
const NOVEDAD_EN = `COALESCE((SELECT MAX(n.creada_en) FROM novedades n WHERE n.peticion_id = p.id AND n.texto != ''), '')`;
export const PUEDE_ENCENDER = `NOT EXISTS (SELECT 1 FROM velas v WHERE v.peticion_id = p.id AND v.usuario_id = ?
  AND v.creada_en >= MAX(${NOVEDAD_EN}, COALESCE(p.sigue_en, '')))`;
// Por qué se ofrece otra: 'novedad' | 'sigue' (lo último que hizo quien pidió), o null si aún no hay vela mía o ya está al día.
export const OTRA_VELA = `(SELECT CASE WHEN MAX(v.creada_en) >= MAX(${NOVEDAD_EN}, COALESCE(p.sigue_en, '')) THEN NULL
  WHEN ${NOVEDAD_EN} > COALESCE(p.sigue_en, '') THEN 'novedad' ELSE 'sigue' END
  FROM velas v WHERE v.peticion_id = p.id AND v.usuario_id = ? HAVING COUNT(*) > 0)`;

const SELECCION = `SELECT p.*, u.nombre AS autor_nombre,
  (SELECT COUNT(DISTINCT v.usuario_id) FROM velas v WHERE v.peticion_id = p.id) AS n_velas,
  (SELECT MIN(v.dia) FROM velas v WHERE v.peticion_id = p.id AND v.usuario_id = ?) AS mi_vela,
  ${OTRA_VELA} AS otra,
  (SELECT COUNT(*) FROM destinatarios d WHERE d.peticion_id = p.id) AS n_dest,
  (SELECT MAX(n.creada_en) FROM novedades n WHERE n.peticion_id = p.id AND n.texto != '') AS novedad_en,
  (SELECT r.id FROM rosarios r WHERE r.peticion_id = p.id) AS rosario_id,
  (SELECT h.id FROM rosarios_hora h WHERE h.peticion_id = p.id) AS hora_id,
  (SELECT n.clave FROM novenas n WHERE n.peticion_id = p.id) AS novena_clave,
  ${POR_RESPONDER} AS pregunta, ${EN_REPOSO} AS reposo
  FROM peticiones p JOIN usuarios u ON u.id = p.autor_id`;

// Cada texto cifrado va atado a su petición y su campo: copiado a otra fila, no se lee.
export const atado = (id, campo) => `peticion:${id}:${campo}`;
// Descifra; si una fila no se puede leer (dañada, con otra clave o movida de sitio), da null y esa fila se omite.
export async function leerTexto(env, t, id, campo = 'texto') { return esCifrado(t) ? leerCampo(env, t, atado(id, campo)) : null; }

// La petición tal como la ve esta persona, o null si su texto no se puede leer.
async function ficha(env, f, yo) {
  const texto = await leerTexto(env, f.texto, f.id);
  if (texto === null) return null;
  const mia = f.autor_id === yo;
  const grupo = mia && f.grupo_nombre ? await leerCampo(env, f.grupo_nombre, atado(f.id, 'grupo')) : null;
  const para = f.para_todos ? { todos: true }
    : mia ? { n: f.n_dest, ...(grupo ? { grupo } : {}) }
    : { tu: true, otros: f.n_dest - 1 };
  return {
    id: f.id, estado: f.estado,
    texto,
    respuesta: f.respuesta ? await leerTexto(env, f.respuesta, f.id, 'respuesta') : null,
    autor: mia || !f.anonima ? f.autor_nombre : null,
    mia, para, velas: f.n_velas, vela_hoy: !!f.mi_vela && !f.otra, ya_cuento: !!f.mi_vela,   // vela_hoy: no hay nada que encender (el nombre se queda por las versiones anteriores). ya_cuento: otra vela mía no suma, se cuentan personas
    creada_en: f.creada_en, gracias_en: f.gracias_en, novedad_en: f.novedad_en || null, rosario_id: f.rosario_id || null, hora_id: f.hora_id || null, novena: f.novena_clave || null,
    ...(mia ? { pregunta: !!f.pregunta, reposo: !!f.reposo, sin_nombre: !!f.anonima } : { mi_vela: f.mi_vela || null, otra: f.otra || null }),   // lo primero, solo su autor; lo segundo, solo de quién es la vela
  };
}

// La fila si esta persona puede verla, o null.
export async function puedeVer(env, peticionId, yo, regla = VISIBLE) {
  return env.DB.prepare(`${SELECCION} WHERE p.id = ? AND ${regla}`).bind(yo, yo, peticionId, yo, yo).first();
}

// Rezar juntos por una petición que ya existe (A44): lo puede ofrecer cualquiera que la vea y siga pidiendo oración.
// Lo verán las mismas personas. → { id, todos, ids, deOtro, anonima } | { respuesta }. «ids»: a quién se avisa si no es para todos.
export async function peticionDada(env, usuario, id) {
  const p = Number.isInteger(id) ? await puedeVer(env, id, usuario.id) : null;
  if (!p) return { respuesta: error('no-existe', 404) };
  if (p.estado !== 'pide' || p.reposo) return { respuesta: error('no-pide', 409) };
  const { results } = p.para_todos ? { results: [] } : await env.DB.prepare('SELECT usuario_id AS id FROM destinatarios WHERE peticion_id = ?').bind(p.id).all();
  const deOtro = p.autor_id !== usuario.id;
  return { id: p.id, todos: !!p.para_todos, ids: [p.autor_id, ...results.map(x => x.id)].filter(x => x !== usuario.id), deOtro, pide: p.autor_id, anonima: !deOtro && p.anonima === 1 };
}

// Destinatarios según «para»: { todos: true } | { grupo: id } | { personas: [id] }.
async function leerPara(env, para, yo) {
  const claves = para && typeof para === 'object' ? Object.keys(para) : [];
  if (claves.length !== 1) return { respuesta: error('para', 400) };
  if (claves[0] === 'todos') return para.todos === true ? { todos: true, ids: [] } : { respuesta: error('para', 400) };
  if (claves[0] === 'grupo') {
    if (!Number.isInteger(para.grupo)) return { respuesta: error('para', 400) };
    const g = await env.DB.prepare('SELECT id, nombre FROM grupos WHERE id = ? AND dueno_id = ?').bind(para.grupo, yo).first();
    if (!g) return { respuesta: error('para', 400) };
    const { results } = await env.DB.prepare("SELECT gm.usuario_id AS id FROM grupo_miembros gm JOIN usuarios u ON u.id = gm.usuario_id WHERE gm.grupo_id = ? AND u.estado = 'aprobado'").bind(g.id).all();
    if (!results.length) return { respuesta: error('miembros', 400) };
    return { todos: false, ids: results.map(r => r.id), grupo: await leerCampo(env, g.nombre, `grupo:${g.id}:nombre`) };
  }
  if (claves[0] === 'personas') {
    const ids = await miembrosValidos(env, para.personas, yo);
    return ids ? { todos: false, ids } : { respuesta: error('miembros', 400) };
  }
  return { respuesta: error('para', 400) };
}

// POST /api/peticiones { estado, texto, para, anonima }
export async function publicar(request, env, _jwks, _p, ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const c = await request.json().catch(() => null) || {};
  const r = await crearPeticion(env, usuario, c, ctx);
  return r.respuesta || json({ id: r.id, avisados: r.avisados }, 201);
}

// Valida y guarda una petición; la usan publicar y el Rosario viviente. «antes» puede rechazarla tras validar
// lo común y antes de guardar nada (devuelve una respuesta de error o null). Con avisar: false no se avisa.
// → { id, avisados, todos, ids } | { respuesta }
export async function crearPeticion(env, usuario, c, ctx, { avisar = true, antes } = {}) {
  if (!hayClave(env)) return { respuesta: error('sin-clave', 503) };
  const mal = (codigo, estado = 400) => ({ respuesta: error(codigo, estado) });
  if (c.estado !== 'pide' && c.estado !== 'gracias') return mal('estado');
  // El anonimato no admite dudas: solo true o false. Otra cosa nunca se toma como «con mi nombre».
  if (c.anonima !== undefined && typeof c.anonima !== 'boolean') return mal('anonima');
  const texto = textoValido(c.texto);
  if (!texto) return mal('texto');
  const para = await leerPara(env, c.para, usuario.id);
  if (para.respuesta) return para;
  const ahora = new Date(), desde = new Date(ahora - 864e5).toISOString();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM peticiones WHERE autor_id = ? AND creada_en > ?').bind(usuario.id, desde).first();
  if (n >= MAX_DIA) return mal('muchas', 429);
  if (antes) { const no = await antes(); if (no) return { respuesta: no }; }
  // La cuenta de arriba no ve lo retirado ni lo que llega a la vez; esta sí (T78).
  if (!await pasaTope(env, usuario.id, 'publicar')) return mal('muchas', 429);
  const iso = ahora.toISOString();
  // El texto se cifra atado al número de la petición, que da la base de datos: primero la fila, luego el texto.
  const fila = await env.DB.prepare(`INSERT INTO peticiones (autor_id, estado, texto, para_todos, grupo_nombre, anonima, creada_en, gracias_en)
    VALUES (?, ?, '', ?, NULL, ?, ?, ?) RETURNING id`).bind(usuario.id, c.estado, para.todos ? 1 : 0,
    c.anonima === true ? 1 : 0, iso, c.estado === 'gracias' ? iso : null).first();
  try {
    await env.DB.prepare('UPDATE peticiones SET texto = ?, grupo_nombre = ? WHERE id = ?').bind(await cifrar(env, texto, atado(fila.id, 'texto')),
      para.grupo ? await cifrar(env, para.grupo, atado(fila.id, 'grupo')) : null, fila.id).run();
  } catch (e) { await env.DB.prepare('DELETE FROM peticiones WHERE id = ?').bind(fila.id).run(); throw e; }
  if (para.ids.length) await env.DB.batch(para.ids.map(id => env.DB.prepare('INSERT INTO destinatarios (peticion_id, usuario_id) VALUES (?, ?)').bind(fila.id, id)));
  const avisados = para.todos
    ? (await env.DB.prepare("SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'aprobado' AND id != ?").bind(usuario.id).first()).n
    : para.ids.length;
  await sumar(env, c.estado === 'gracias' ? 'gracias' : 'peticiones');
  await sumar(env, para.todos ? 'a_familia' : para.grupo ? 'a_grupo' : 'a_personas');
  if (c.anonima === true) await sumar(env, 'anonimas');
  if (avisar && await pasaTope(env, usuario.id, 'avisar-publicar')) await despues(ctx, avisarPublicacion(env, { id: fila.id, estado: c.estado, anonima: c.anonima === true, autor: usuario.nombre, autor_id: usuario.id, todos: para.todos, ids: para.ids }));
  return { id: fila.id, avisados, todos: para.todos, ids: para.ids };
}

// GET /api/peticiones?filtro=familia|mias|todas
// «familia»: todo lo de los demás que me llega (a toda la familia, a un grupo donde estoy o a mí).
// «para-mi» lo piden las versiones anteriores de la app: recibe lo mismo que «familia».
// «todas»: lo de los demás y lo mío (para los números de la portada).
export async function listar(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  if (!hayClave(env)) return error('sin-clave', 503);
  const filtro = new URL(request.url).searchParams.get('filtro') || 'todas';
  const yo = usuario.id;
  const [extra, mas] = filtro === 'mias' ? [' AND p.autor_id = ?', [yo]]
    : filtro === 'familia' || filtro === 'para-mi' ? [' AND p.autor_id != ?', [yo]]
    : ['', []];
  const sql = `${SELECCION} WHERE ${VISIBLE}${extra}`;
  const binds = [yo, yo, yo, yo, ...mas];
  const { results } = await env.DB.prepare(`${sql} ORDER BY COALESCE(p.gracias_en, p.creada_en) DESC, p.id DESC LIMIT 100`).bind(...binds).all();
  const fichas = (await Promise.all(results.map(f => ficha(env, f, yo)))).filter(Boolean);
  const avisos = await avisosDe(env, usuario, fichas.map(f => f.id));
  // En lo mío, además, quién y qué: la tarjeta explica su número.
  const mias = await ultimasMias(env, usuario, fichas.filter(f => f.mia && avisos.get(f.id)?.nuevas).map(f => f.id));
  // Y quién ha encendido vela, por su nombre (Juan, 26 dic): solo lo sabe quien pidió.
  const acompanan = await velasMias(env, usuario, fichas.filter(f => f.mia && f.estado === 'pide').map(f => f.id), mias);
  return json(fichas.map(f => ({ ...f, ...(avisos.get(f.id) || { nuevas: 0, nueva: false }), ...(mias.has(f.id) ? { ultima: mias.get(f.id) } : {}),
    ...(acompanan.has(f.id) ? { acompanan: acompanan.get(f.id) } : {}) })));
}

// GET /api/peticiones/:id  (el autor recibe además quiénes han encendido vela)
export async function detalle(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const f = await puedeVer(env, Number(id), usuario.id);
  if (!f) return error('no-existe', 404);
  if (!hayClave(env)) return error('sin-clave', 503);
  const datos = await ficha(env, f, usuario.id);
  if (!datos) return error('no-existe', 404);
  if (datos.mia) {
    const { results } = await env.DB.prepare(`SELECT u.nombre, MAX(v.creada_en) AS cuando FROM velas v JOIN usuarios u ON u.id = v.usuario_id
      WHERE v.peticion_id = ? GROUP BY v.usuario_id ORDER BY cuando DESC`).bind(f.id).all();
    datos.quienes = results;
    if (datos.novena) { const dia = await diaConUnidos(env, f.id, usuario.id); if (dia !== null) datos.novena_dia = dia; }   // al retirarla, a quién se avisa
    if (datos.rosario_id && await hayUnidos(env, f.id, usuario.id)) datos.rosario_unidos = true;
  }
  datos.novedades = await novedadesDe(env, f.id, usuario.id, datos.mia);
  datos.vista_en = await lineaDe(env, usuario, f.id);   // lo posterior se pinta como «Nuevo»; abrir no marca: eso es POST /vista
  if (f.estado === 'gracias') {   // la acción de gracias también recibe reacciones
    if (datos.mia) datos.reacciones = await quienReacciona(env, 'peticion_id', f.id);
    else datos.mi_reaccion = (await env.DB.prepare('SELECT r FROM reacciones WHERE peticion_id = ? AND usuario_id = ?').bind(f.id, usuario.id).first())?.r || null;
  }
  return json(datos);
}

// La fila si es de esta persona, o null.
const mia = (env, id, yo) => env.DB.prepare('SELECT * FROM peticiones WHERE id = ? AND autor_id = ?').bind(Number(id), yo).first();

// PATCH /api/peticiones/:id { texto }
export async function cambiar(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const fila = await mia(env, id, usuario.id);
  if (!fila) return error('no-existe', 404);
  if (fila.estado !== 'pide') return error('gracias', 400);   // dadas las gracias, lo pedido ya no se cambia
  if (!hayClave(env)) return error('sin-clave', 503);
  const texto = textoValido((await request.json().catch(() => null) || {}).texto);
  if (!texto) return error('texto', 400);
  if (!await pasaTope(env, usuario.id, 'texto-cambiar')) return error('muchas', 429);
  await env.DB.prepare(`UPDATE peticiones AS p SET texto = ?, renovada_en = CASE WHEN ${EN_REPOSO} THEN p.renovada_en ELSE ? END WHERE p.id = ?`)
    .bind(await cifrar(env, texto, atado(Number(id), 'texto')), new Date().toISOString(), Number(id)).run();   // en reposo, corregirla no la vuelve a compartir
  return json({ id: Number(id) });
}

// POST /api/peticiones/:id/seguir: «Sí, seguid rezando» y «Volver a compartirla». Otros 14 días, sin avisar a nadie.
// Quienes la ven leen que se pide seguir rezando, y quien ya encendió su vela puede encender otra.
export async function seguir(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const p = await mia(env, id, usuario.id);
  if (!p) return error('no-existe', 404);
  if (p.estado !== 'pide') return error('gracias', 400);
  const ahora = new Date().toISOString();
  await env.DB.prepare('UPDATE peticiones SET renovada_en = ?, sigue_en = ? WHERE id = ?').bind(ahora, ahora, p.id).run();
  return json({ id: p.id });
}

// DELETE /api/peticiones/:id
export async function retirar(request, env, _jwks, [id], ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const ros = await env.DB.prepare('SELECT r.id FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id WHERE p.id = ? AND p.autor_id = ?').bind(Number(id), usuario.id).first();
  const hora = await env.DB.prepare('SELECT h.* FROM rosarios_hora h JOIN peticiones p ON p.id = h.peticion_id WHERE p.id = ? AND p.autor_id = ?').bind(Number(id), usuario.id).first();
  const decirHora = hora && await alQuitar(env, hora, usuario.id, 'capilla');   // quien iba a rezar a esa hora se entera
  const novena = await alRetirar(env, Number(id), usuario.id), rosario = alRetirarRosario(env, Number(id), usuario.id);   // quienes se unieron lo saben, y la novena pueden seguirla a solas
  const [pasan, , unidos, , { meta }] = await borrarAnotando(env, 'peticion', Number(id), usuario.id, () => [...novena.ordenes(), ...rosario.ordenes(), env.DB.prepare('DELETE FROM peticiones WHERE id = ? AND autor_id = ?').bind(Number(id), usuario.id)]);
  if (!meta.changes) return error('no-existe', 404);
  // Los avisos de esta petición (y de su Rosario; los de su novena, en decir) que esperaban a las 8:00 ya no tienen adónde llevar.
  await env.DB.prepare('DELETE FROM avisos_pendientes WHERE destino IN (?, ?)')
    .bind(`detalle:${Number(id)}`, ros ? `rosario:${ros.id}` : '').run();
  await despues(ctx, novena.decir(pasan.results));
  await despues(ctx, rosario.decir(unidos.results));
  if (decirHora) await despues(ctx, decirHora());
  await sumar(env, 'retiradas');
  return json(null, 204);
}

// POST /api/peticiones/:id/vista: esta persona ha abierto la tarjeta; su número vuelve a cero.
export async function vista(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const f = await puedeVer(env, Number(id), usuario.id);
  if (!f) return error('no-existe', 404);
  await marcarVista(env, usuario.id, f.id);
  return json(null, 204);
}

// POST /api/peticiones/:id/gracias { respuesta?, corrige? }: la petición pasa a acción de gracias.
// «corrige»: el móvil ya lo intentó y no le llegó la respuesta. Si aquel envío sí llegó, vale el texto de ahora, sin
// avisar ni contar otra vez (T74). Solo durante 24 horas: después, lo agradecido ya no se cambia.
export async function darGracias(request, env, _jwks, [id], ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const p = await mia(env, id, usuario.id);
  if (!p) return error('no-existe', 404);
  const c = await request.json().catch(() => null) || {}, crudo = c.respuesta;
  if (crudo !== undefined && crudo !== null && typeof crudo !== 'string') return error('texto', 400);
  // Lo que se publicó ya como acción de gracias (las dos fechas son la misma) nunca fue petición: ahí no hay nada que corregir.
  const corrige = c.corrige === true && (p.estado === 'pide' || (p.gracias_en !== p.creada_en && Date.now() - Date.parse(p.gracias_en) < 864e5));
  if (p.estado === 'gracias' && !corrige) return error('ya-gracias', 409);
  let texto = null;
  if (crudo && crudo.trim()) {
    texto = textoValido(crudo);
    if (!texto) return error('texto', 400);
    if (!hayClave(env)) return error('sin-clave', 503);
  }
  const cifrado = texto ? await cifrar(env, texto, atado(p.id, 'respuesta')) : null;
  // Solo la primera la convierte: si llegan dos a la vez, la otra no pisa el texto ni avisa.
  const { meta } = await env.DB.prepare("UPDATE peticiones SET estado = 'gracias', gracias_en = ?, respuesta = ?, sigue_en = NULL WHERE id = ? AND estado = 'pide'")
    .bind(new Date().toISOString(), cifrado, p.id).run();
  if (!meta.changes) {
    if (!corrige) return error('ya-gracias', 409);
    if (!await pasaTope(env, usuario.id, 'texto-cambiar')) return error('muchas', 429);
    await env.DB.prepare("UPDATE peticiones SET respuesta = ? WHERE id = ? AND estado = 'gracias'").bind(cifrado, p.id).run();
    return json({ id: p.id });
  }
  await sumar(env, 'respuestas');
  if (await pasaTope(env, usuario.id, 'avisar-gracias')) await despues(ctx, avisarRespuesta(env, p.id));
  // Dar gracias cierra su Rosario viviente, si lo tiene: ya llegó la respuesta.
  const r = await env.DB.prepare('SELECT id FROM rosarios WHERE peticion_id = ? AND cerrado_en IS NULL').bind(p.id).first();
  if (r) await cerrarRosario(env, r.id, ctx);
  return json({ id: p.id });
}

// POST /api/peticiones/:id/vela: una por persona (PUEDE_ENCENDER dice cuándo cabe otra); cuenta una vez por persona.
export async function encenderVela(request, env, _jwks, [id], ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const f = await puedeVer(env, Number(id), usuario.id);
  if (!f) return error('no-existe', 404);
  if (f.autor_id === usuario.id) return error('propia', 400);
  if (f.estado === 'gracias') return error('gracias', 400);
  await encenderVelaDe(env, f, usuario, ctx);
  const { n } = await env.DB.prepare('SELECT COUNT(DISTINCT usuario_id) AS n FROM velas WHERE peticion_id = ?').bind(f.id).first();
  return json({ velas: n, vela_hoy: true });
}

// Enciende la vela de esta persona en cada petición de «ids» (ya comprobadas: las ve, piden y no son suyas), si cabe.
// Una sola instrucción: dos envíos a la vez no encienden dos. Si la novedad llega el mismo día que la vela, la fila de hoy
// se pone al día. → ids encendidas ahora; las demás no se guardan, no se cuentan ni se avisan.
export async function encender(env, yo, ids) {
  const { results } = await env.DB.prepare(`INSERT INTO velas (peticion_id, usuario_id, dia, creada_en)
    SELECT p.id, ?, ?, ? FROM peticiones p WHERE p.id IN (SELECT value FROM json_each(?)) AND ${PUEDE_ENCENDER}
    ON CONFLICT (peticion_id, usuario_id, dia) DO UPDATE SET creada_en = excluded.creada_en RETURNING peticion_id`)
    .bind(yo, hoyMadrid(), new Date().toISOString(), JSON.stringify(ids), yo).all();
  return results.map(f => f.peticion_id);
}

// La vela de esta persona por la petición «f» (ya comprobado que la ve y que no es suya). → true si se encendió ahora.
export async function encenderVelaDe(env, f, usuario, ctx) {
  if (!(await encender(env, usuario.id, [f.id])).length) return false;
  await sumar(env, 'velas');
  await despues(ctx, avisarVela(env, f.id, usuario));
  return true;
}

// Desde la tarea horaria: lo guardado antes del 17 dic (texto sin atar, nombre del grupo en claro)
// se vuelve a cifrar atado a su fila. Unas pocas filas cada vez, hasta que no quede ninguna.
export async function recifrar(env, lote = 50) {
  if (!hayClave(env)) return;
  const { results: ps } = await env.DB.prepare(`SELECT id, texto, respuesta, grupo_nombre FROM peticiones WHERE texto LIKE 'v1.%' OR respuesta LIKE 'v1.%'
    OR (grupo_nombre IS NOT NULL AND grupo_nombre NOT LIKE 'v2.%') LIMIT ?`).bind(lote).all();
  for (const f of ps) {
    const campo = async (valor, nombre) => {
      if (valor == null || valor.startsWith('v2.')) return valor;
      const claro = await leerCampo(env, valor, atado(f.id, nombre));
      return claro === null ? valor : cifrar(env, claro, atado(f.id, nombre));   // ilegible: se deja como está
    };
    await env.DB.prepare('UPDATE peticiones SET texto = ?, respuesta = ?, grupo_nombre = ? WHERE id = ?')
      .bind(await campo(f.texto, 'texto'), await campo(f.respuesta, 'respuesta'), await campo(f.grupo_nombre, 'grupo'), f.id).run();
  }
  const { results: gs } = await env.DB.prepare("SELECT id, nombre FROM grupos WHERE nombre NOT LIKE 'v2.%' LIMIT ?").bind(lote).all();
  for (const g of gs) {
    const claro = await leerCampo(env, g.nombre, `grupo:${g.id}:nombre`);
    if (claro !== null) await env.DB.prepare('UPDATE grupos SET nombre = ? WHERE id = ?').bind(await cifrar(env, claro, `grupo:${g.id}:nombre`), g.id).run();
  }
}
