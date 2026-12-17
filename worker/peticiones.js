// Peticiones y acciones de gracias de La capilla, y sus velas.
// La visibilidad se decide aquí, nunca solo en la pantalla: quien no puede ver una petición recibe 404,
// para no revelar ni que existe. «Sin mi nombre»: el autor se guarda, pero nunca se envía a otro móvil.
import { sumar } from './resumen.js';
import { json, error } from './respuestas.js';
import { soloMiembro, textoValido } from './familia.js';
import { miembrosValidos } from './grupos.js';
import { cifrar, descifrar, hayClave } from './cifrado.js';
import { avisarPublicacion, avisarRespuesta, avisarVela, despues } from './avisos.js';

const MAX_DIA = 20;   // publicaciones por persona y día, para frenar abusos o errores

// Fecha de hoy en Madrid (AAAA-MM-DD): una vela por persona y día.
export const hoyMadrid = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

// Condición SQL «la puede ver ?» (el ? es el id de quien mira; se usa dos veces).
export const VISIBLE = `(p.autor_id = ? OR p.para_todos = 1
  OR EXISTS (SELECT 1 FROM destinatarios d WHERE d.peticion_id = p.id AND d.usuario_id = ?))`;

const SELECCION = `SELECT p.*, u.nombre AS autor_nombre,
  (SELECT COUNT(DISTINCT v.usuario_id) FROM velas v WHERE v.peticion_id = p.id) AS n_velas,
  EXISTS (SELECT 1 FROM velas v WHERE v.peticion_id = p.id AND v.usuario_id = ? AND v.dia = ?) AS vela_hoy,
  (SELECT COUNT(*) FROM destinatarios d WHERE d.peticion_id = p.id) AS n_dest
  FROM peticiones p JOIN usuarios u ON u.id = p.autor_id`;

// Descifra; si una fila no se puede leer (dañada o con otra clave), da null y esa fila se omite.
export async function leerTexto(env, t) { try { return await descifrar(env, t); } catch { return null; } }

// La petición tal como la ve esta persona, o null si su texto no se puede leer.
async function ficha(env, f, yo) {
  const texto = await leerTexto(env, f.texto);
  if (texto === null) return null;
  const mia = f.autor_id === yo;
  const para = f.para_todos ? { todos: true }
    : mia ? { n: f.n_dest, ...(f.grupo_nombre ? { grupo: f.grupo_nombre } : {}) }
    : { tu: true, otros: f.n_dest - 1 };
  return {
    id: f.id, estado: f.estado,
    texto,
    respuesta: f.respuesta ? await leerTexto(env, f.respuesta) : null,
    autor: mia || !f.anonima ? f.autor_nombre : null,
    mia, para, velas: f.n_velas, vela_hoy: !!f.vela_hoy,
    creada_en: f.creada_en, gracias_en: f.gracias_en,
  };
}

// La fila si esta persona puede verla, o null.
export async function puedeVer(env, peticionId, yo) {
  return env.DB.prepare(`${SELECCION} WHERE p.id = ? AND ${VISIBLE}`).bind(yo, hoyMadrid(), peticionId, yo, yo).first();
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
    return { todos: false, ids: results.map(r => r.id), grupo: g.nombre };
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
  if (!hayClave(env)) return error('sin-clave', 503);
  const c = await request.json().catch(() => null) || {};
  if (c.estado !== 'pide' && c.estado !== 'gracias') return error('estado', 400);
  // El anonimato no admite dudas: solo true o false. Otra cosa nunca se toma como «con mi nombre».
  if (c.anonima !== undefined && typeof c.anonima !== 'boolean') return error('anonima', 400);
  const texto = textoValido(c.texto);
  if (!texto) return error('texto', 400);
  const para = await leerPara(env, c.para, usuario.id);
  if (para.respuesta) return para.respuesta;
  const ahora = new Date(), desde = new Date(ahora - 864e5).toISOString();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM peticiones WHERE autor_id = ? AND creada_en > ?').bind(usuario.id, desde).first();
  if (n >= MAX_DIA) return error('muchas', 429);
  const iso = ahora.toISOString();
  const fila = await env.DB.prepare(`INSERT INTO peticiones (autor_id, estado, texto, para_todos, grupo_nombre, anonima, creada_en, gracias_en)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`).bind(usuario.id, c.estado, await cifrar(env, texto), para.todos ? 1 : 0,
    para.grupo || null, c.anonima === true ? 1 : 0, iso, c.estado === 'gracias' ? iso : null).first();
  if (para.ids.length) await env.DB.batch(para.ids.map(id => env.DB.prepare('INSERT INTO destinatarios (peticion_id, usuario_id) VALUES (?, ?)').bind(fila.id, id)));
  const avisados = para.todos
    ? (await env.DB.prepare("SELECT COUNT(*) AS n FROM usuarios WHERE estado = 'aprobado' AND id != ?").bind(usuario.id).first()).n
    : para.ids.length;
  await sumar(env, c.estado === 'gracias' ? 'gracias' : 'peticiones');
  await sumar(env, para.todos ? 'a_familia' : para.grupo ? 'a_grupo' : 'a_personas');
  if (c.anonima === true) await sumar(env, 'anonimas');
  await despues(ctx, avisarPublicacion(env, { id: fila.id, estado: c.estado, anonima: c.anonima === true, autor: usuario.nombre, autor_id: usuario.id, todos: para.todos, ids: para.ids }));
  return json({ id: fila.id, avisados }, 201);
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
  const binds = [yo, hoyMadrid(), yo, yo, ...mas];
  const { results } = await env.DB.prepare(`${sql} ORDER BY COALESCE(p.gracias_en, p.creada_en) DESC, p.id DESC LIMIT 100`).bind(...binds).all();
  return json((await Promise.all(results.map(f => ficha(env, f, yo)))).filter(Boolean));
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
  }
  return json(datos);
}

// La fila si es de esta persona, o null.
const mia = (env, id, yo) => env.DB.prepare('SELECT * FROM peticiones WHERE id = ? AND autor_id = ?').bind(Number(id), yo).first();

// PATCH /api/peticiones/:id { texto }
export async function cambiar(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  if (!await mia(env, id, usuario.id)) return error('no-existe', 404);
  if (!hayClave(env)) return error('sin-clave', 503);
  const texto = textoValido((await request.json().catch(() => null) || {}).texto);
  if (!texto) return error('texto', 400);
  await env.DB.prepare('UPDATE peticiones SET texto = ? WHERE id = ?').bind(await cifrar(env, texto), Number(id)).run();
  return json({ id: Number(id) });
}

// DELETE /api/peticiones/:id
export async function retirar(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const { meta } = await env.DB.prepare('DELETE FROM peticiones WHERE id = ? AND autor_id = ?').bind(Number(id), usuario.id).run();
  if (!meta.changes) return error('no-existe', 404);
  await sumar(env, 'retiradas');
  return json(null, 204);
}

// POST /api/peticiones/:id/visto: el autor ha abierto su petición; sus velas dejan de ser novedad.
export async function velasVistas(request, env, _jwks, [id]) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const { meta } = await env.DB.prepare('UPDATE peticiones SET velas_vistas_en = ? WHERE id = ? AND autor_id = ?')
    .bind(new Date().toISOString(), Number(id), usuario.id).run();
  return meta.changes ? json(null, 204) : error('no-existe', 404);
}

// POST /api/peticiones/:id/gracias { respuesta? }: la petición pasa a acción de gracias.
export async function darGracias(request, env, _jwks, [id], ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const p = await mia(env, id, usuario.id);
  if (!p) return error('no-existe', 404);
  if (p.estado === 'gracias') return error('ya-gracias', 409);
  const crudo = (await request.json().catch(() => null) || {}).respuesta;
  let texto = null;
  if (typeof crudo === 'string' && crudo.trim()) {
    texto = textoValido(crudo);
    if (!texto) return error('texto', 400);
    if (!hayClave(env)) return error('sin-clave', 503);
  }
  await env.DB.prepare("UPDATE peticiones SET estado = 'gracias', gracias_en = ?, respuesta = ? WHERE id = ?")
    .bind(new Date().toISOString(), texto ? await cifrar(env, texto) : null, p.id).run();
  await sumar(env, 'respuestas');
  await despues(ctx, avisarRespuesta(env, p.id));
  return json({ id: p.id });
}

// POST /api/peticiones/:id/vela: una por persona y día; cuenta una vez por persona.
export async function encenderVela(request, env, _jwks, [id], ctx) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const f = await puedeVer(env, Number(id), usuario.id);
  if (!f) return error('no-existe', 404);
  if (f.autor_id === usuario.id) return error('propia', 400);
  if (f.estado === 'gracias') return error('gracias', 400);
  const { meta } = await env.DB.prepare('INSERT OR IGNORE INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, ?, ?)')
    .bind(f.id, usuario.id, hoyMadrid(), new Date().toISOString()).run();
  if (meta.changes) {   // la segunda del mismo día no se guarda, no se cuenta ni se avisa
    await sumar(env, 'velas');
    await despues(ctx, avisarVela(env, f.id, usuario.nombre));
  }
  const { n } = await env.DB.prepare('SELECT COUNT(DISTINCT usuario_id) AS n FROM velas WHERE peticion_id = ?').bind(f.id).first();
  return json({ velas: n, vela_hoy: true });
}
