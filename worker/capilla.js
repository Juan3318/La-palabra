// La entrada de La capilla (GET /api/capilla): solo lo que hace falta para acoger.
// Mirar no marca nada como visto: eso lo hacen POST /api/capilla/vista y POST /api/peticiones/:id/vista.
import { json, error } from './respuestas.js';
import { soloMiembro } from './familia.js';
import { hayClave } from './cifrado.js';
import { VISIBLE, POR_RESPONDER, PUEDE_ENCENDER, OTRA_VELA, hoyMadrid, leerTexto } from './peticiones.js';
import { avisosDe } from './vistas.js';
import { intencionesDe } from './rato.js';

const DIAS_PRESENTE = 7, NOMBRES = 3;
const corto = t => { const c = [...t]; return c.length > 60 ? c.slice(0, 60).join('') + '…' : t; };

export async function entrada(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  if (!hayClave(env)) return error('sin-clave', 503);
  const yo = usuario.id, hoy = hoyMadrid();
  const desde = [usuario.visto_en || '', new Date(Date.now() - DIAS_PRESENTE * 864e5).toISOString()].sort().pop();
  const [velasHoy, presentes, visibles, candidatas, porResponder] = (await env.DB.batch([
    // Velas de hoy en lo que veo: lo que no veo no se cuenta, para no revelar que existe.
    env.DB.prepare(`SELECT COUNT(*) AS n FROM velas v JOIN peticiones p ON p.id = v.peticion_id WHERE v.dia = ? AND ${VISIBLE}`).bind(hoy, yo, yo),
    env.DB.prepare(`SELECT u.nombre, pr.creado_en FROM presentes pr JOIN usuarios u ON u.id = pr.de_id
      WHERE pr.a_id = ? AND pr.creado_en > ? ORDER BY pr.creado_en DESC`).bind(yo, desde),
    env.DB.prepare(`SELECT p.id, p.autor_id, p.estado FROM peticiones p WHERE ${VISIBLE}`).bind(yo, yo),
    // «Acompaña ahora»: de otro, en «pide», si puedo encender mi vela; la más reciente primero.
    env.DB.prepare(`SELECT p.id, p.texto, p.anonima, u.nombre AS autor,
        (SELECT COUNT(DISTINCT v.usuario_id) FROM velas v WHERE v.peticion_id = p.id) AS velas, ${OTRA_VELA} AS otra
      FROM peticiones p JOIN usuarios u ON u.id = p.autor_id
      WHERE p.estado = 'pide' AND p.autor_id != ? AND ${VISIBLE}
        AND ${PUEDE_ENCENDER}
      ORDER BY p.creada_en DESC, p.id DESC LIMIT 5`).bind(yo, yo, yo, yo, yo),
    // «¿Seguimos rezando por esto?»: las mías con 14 días sin novedades; se pregunta por la más antigua.
    env.DB.prepare(`SELECT p.id, p.texto, p.creada_en, p.anonima, (SELECT COUNT(DISTINCT v.usuario_id) FROM velas v WHERE v.peticion_id = p.id) AS velas
      FROM peticiones p WHERE p.autor_id = ? AND ${POR_RESPONDER} ORDER BY p.creada_en, p.id LIMIT 5`).bind(yo),
  ])).map(r => r.results);

  const nombres = [...new Set(presentes.map(f => f.nombre))];
  let acompanar = null;
  for (const f of candidatas) {
    const texto = await leerTexto(env, f.texto, f.id);
    if (texto !== null) { acompanar = { id: f.id, texto: corto(texto), autor: f.anonima ? null : f.autor, velas: f.velas, ...(f.otra ? { otra: f.otra } : {}) }; break; }
  }
  let pregunta = null;
  for (const f of porResponder) {
    const texto = await leerTexto(env, f.texto, f.id);
    if (texto !== null) { pregunta = { id: f.id, texto, velas: f.velas, creada_en: f.creada_en, ...(f.anonima ? { sin_nombre: true } : {}) }; break; }
  }
  const avisos = await avisosDe(env, usuario, visibles.map(f => f.id));
  const numeros = { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: nombres.length };
  for (const f of visibles) {
    const a = avisos.get(f.id);
    const n = a ? (a.nueva ? 1 : a.nuevas) : 0;
    numeros[f.estado === 'gracias' ? 'gracias' : 'peticiones'][f.autor_id === yo ? 'mias' : 'familia'] += n;
  }
  return json({
    velas_hoy: velasHoy[0].n,
    presentes: { nombres: nombres.slice(0, NOMBRES), mas: Math.max(0, nombres.length - NOMBRES) },
    presentes_hasta: presentes.length ? presentes[0].creado_en : null,
    acompanar, pregunta, numeros,
    rato: (await intencionesDe(env, yo)).length,
  });
}

// POST /api/capilla/vista { hasta }: se han leído los «te tiene presente» de la entrada, hasta el último que se enseñó.
// Lo que llegó después sigue nuevo. Sin «hasta» (versiones anteriores de la app), hasta ahora mismo. Nunca vuelve atrás.
export async function vistaEntrada(request, env) {
  const { usuario, respuesta } = await soloMiembro(request, env);
  if (respuesta) return respuesta;
  const { hasta } = await request.json().catch(() => null) || {}, ahora = new Date().toISOString();
  const visto = typeof hasta === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(hasta) && hasta < ahora ? hasta : ahora;
  await env.DB.prepare("UPDATE usuarios SET visto_en = MAX(COALESCE(visto_en, ''), ?) WHERE id = ?").bind(visto, usuario.id).run();
  return json(null, 204);
}
