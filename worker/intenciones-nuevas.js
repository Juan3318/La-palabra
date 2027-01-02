// Una intención nueva en un Rosario o una novena (T154; Juan, 2 ene 2027, A158 y A159).
// Quien se ha unido se entera de que ha llegado una intención, y la ve «Recién llegada» dentro.
// - El aviso nunca dice qué se ha escrito ni quién, y nunca llega a quien la escribió.
// - No sale en el momento de escribir: en la vuelta de la hora, y solo lo que lleva ESPERA_ESCRITA esperando,
//   para que el momento no delate quién ha sido (Privadio). Como mucho uno cada 3 horas por Rosario o novena.
// - De noche no se encola: a las 8:00 se vuelve a mirar, y si la intención se retiró, no suena.
// - Lo que cada persona ya ha visto se guarda solo en su móvil: lo manda al pedir (visto/vistos) y aquí no se guarda.
import { avisar, horaMadrid } from './avisos.js';
import { novenasDelAño } from './novenas-fechas.js';
import { textosDe, hoyDe } from './novenas.js';

// MAX_VUELTA: la tarea de la hora comparte su tope de consultas con las demás (Segurio): lo que no cabe, a la vuelta siguiente.
const ESPERA_AVISO = 3 * 36e5, ESPERA_ESCRITA = 20 * 6e4, TRAMO = 36e5, MAX_VUELTA = 8;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

// El servidor no contesta al milisegundo (Privadio y Segurio): preguntando muchas veces se sacaría a qué hora se escribió
// una intención «sin mi nombre». Los dos bordes van a la hora en punto: cuenta lo escrito desde la hora en punto siguiente
// a la que manda el móvil, y hasta la hora en punto anterior a hace 20 minutos. La respuesta solo puede cambiar a la hora
// en punto, así que no se sabe más de lo que ya dice el aviso.
const tramo = ms => Math.floor(ms / TRAMO) * TRAMO;
const desdeTramo = v => new Date(tramo(Date.parse(v)) + TRAMO).toISOString();
const hastaReciente = () => new Date(Date.now() - ESPERA_ESCRITA).toISOString();
export const hastaVisible = () => new Date(tramo(Date.now() - ESPERA_ESCRITA)).toISOString();
// Una intención de otra persona es «recién llegada» para este móvil (desde: lo que devuelve vistoDe o vistosDe).
export const esNueva = (en, desde) => !!(desde && en && en >= desde && en < hastaVisible());
// ?visto=ISO: desde cuándo es «recién llegada» para este móvil. Sin él (o mal escrito), nada lo es.
export const vistoDe = request => { const v = new URL(request.url).searchParams.get('visto'); return v && ISO.test(v) ? desdeTramo(v) : null; };
// ?vistos={"7":"ISO",…}: lo mismo para varios a la vez. Solo fechas bien escritas, como mucho 100.
export function vistosDe(request) {
  const m = new Map();
  try {
    const o = JSON.parse(new URL(request.url).searchParams.get('vistos') || '{}');
    if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o).slice(0, 100)) if (typeof v === 'string' && ISO.test(v)) m.set(String(k), desdeTramo(v));
  } catch {}
  return m;
}

const deNoche = env => { const h = horaMadrid(env); return h >= 22 || h < 8; };
const cuerpoDe = (n, donde, cierre) => n === 1 ? `Ha llegado una intención nueva ${donde}. ${cierre[0]} 🌹` : `Han llegado ${n} intenciones nuevas ${donde}. ${cierre[1]} 🌹`;

// Desde la tarea horaria. «enviar» es avisar (avisos.js); las pruebas lo cambian para leer los textos.
export async function avisarIntenciones(env, enviar = avisar) {
  if (deNoche(env)) return;
  // Se apunta «hasta», no «ahora»: lo escrito en los últimos 20 minutos entra en el aviso siguiente (Privadio).
  const hasta = hastaReciente(), ahora = hasta, antes = new Date(Date.now() - ESPERA_AVISO - ESPERA_ESCRITA).toISOString();
  await rosarios(env, enviar, ahora, hasta, antes);
  await novenas(env, enviar, ahora, hasta, antes);
}

async function rosarios(env, enviar, ahora, hasta, antes) {
  const { results } = await env.DB.prepare(`SELECT r.id, r.inicio_en, r.intencion_avisada_en, p.autor_id, p.anonima, u.nombre AS autor_nombre,
      CASE WHEN r.de_otro THEN r.ofrece_id ELSE p.autor_id END AS convoca_id
    FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id JOIN usuarios u ON u.id = p.autor_id
    WHERE r.cerrado_en IS NULL AND (r.intencion_avisada_en IS NULL OR r.intencion_avisada_en < ?1)
      AND EXISTS (SELECT 1 FROM rosario_unidos ru WHERE ru.rosario_id = r.id AND ru.intencion IS NOT NULL AND ru.usuario_id != p.autor_id
        AND ru.intencion_en > COALESCE(r.intencion_avisada_en, r.inicio_en) AND ru.intencion_en <= ?2)
    ORDER BY r.intencion_avisada_en LIMIT ${MAX_VUELTA}`).bind(antes, hasta).all();
  for (const r of results) {
    const desde = r.intencion_avisada_en || r.inicio_en;
    // Solo avisa quien consigue mover la fecha que leyó: dos tareas a la vez no avisan dos veces.
    const { meta } = await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ? WHERE id = ? AND intencion_avisada_en IS ?').bind(ahora, r.id, r.intencion_avisada_en).run();
    if (!meta.changes) continue;
    const { results: us } = await env.DB.prepare(`SELECT usuario_id, intencion IS NOT NULL AND usuario_id != ?2 AND intencion_en > ?3 AND intencion_en <= ?4 AS nueva
      FROM rosario_unidos WHERE rosario_id = ?1`).bind(r.id, r.autor_id, desde, hasta).all();
    const autores = us.filter(u => u.nueva).map(u => u.usuario_id);
    // A cada uno, las de los demás: la suya no se la cuenta nadie.
    const a = [...new Set([...us.map(u => u.usuario_id), r.convoca_id])].filter(Boolean).map(id => [id, autores.filter(x => x !== id).length]).filter(([, n]) => n);
    // Se nombra por quien lo pidió, como en la lista; si lo pidió sin su nombre, no se nombra. Nunca por su texto.
    await enviar(env, a.map(([id, n]) => ({ a: id, nivel: 'mio', destino: `rosario:${r.id}`,
      cuerpo: cuerpoDe(n, id === r.autor_id ? 'a tu Rosario' : r.anonima ? 'a un Rosario en el que estás' : `al Rosario que pidió ${r.autor_nombre}`,
        ['Queda en manos de María', 'Quedan en manos de María']) })));
  }
}

async function novenas(env, enviar, ahora, hasta, antes) {
  const hoy = hoyDe(env), cache = new Map();
  const { results } = await env.DB.prepare(`SELECT n.id, n.clave, n.tipo, n.textos, n.desde, n.creada_en, n.intencion_avisada_en, p.autor_id, p.anonima, u.nombre AS autor_nombre
    FROM novenas n LEFT JOIN peticiones p ON p.id = n.peticion_id LEFT JOIN usuarios u ON u.id = p.autor_id
    WHERE n.hasta >= ?3 AND (n.intencion_avisada_en IS NULL OR n.intencion_avisada_en < ?1)
      AND EXISTS (SELECT 1 FROM novena_miembros m WHERE m.novena_id = n.id AND m.intencion IS NOT NULL AND (p.autor_id IS NULL OR m.usuario_id != p.autor_id)
        AND m.intencion_en > COALESCE(n.intencion_avisada_en, n.creada_en) AND m.intencion_en <= ?2)
    ORDER BY n.intencion_avisada_en LIMIT ${MAX_VUELTA}`).bind(antes, hasta, hoy).all();
  for (const x of results) {
    const desde = x.intencion_avisada_en || x.creada_en;
    const { meta } = await env.DB.prepare('UPDATE novenas SET intencion_avisada_en = ? WHERE id = ? AND intencion_avisada_en IS ?').bind(ahora, x.id, x.intencion_avisada_en).run();
    if (!meta.changes) continue;
    const t = await textosDe(env, x.textos, cache);
    if (!t) continue;
    const nombre = x.tipo === 'calendario' ? (novenasDelAño(Number(x.desde.slice(0, 4))).find(c => c.id === x.textos) || t).nombre : t.nombre;
    const { results: ms } = await env.DB.prepare(`SELECT usuario_id, intencion IS NOT NULL AND (?2 IS NULL OR usuario_id != ?2) AND intencion_en > ?3 AND intencion_en <= ?4 AS nueva
      FROM novena_miembros WHERE novena_id = ?1`).bind(x.id, x.autor_id ?? null, desde, hasta).all();
    const autores = ms.filter(m => m.nueva).map(m => m.usuario_id);
    const a = ms.map(m => [m.usuario_id, autores.filter(x => x !== m.usuario_id).length]).filter(([, n]) => n);
    // La del calendario, por su nombre («a la novena de Navidad»); la pedida por una intención, como el Rosario (Textio):
    // por quien la pidió, nunca por la intención por la que se reza.
    const donde = id => x.tipo !== 'intencion' ? `a la ${nombre[0].toLowerCase()}${nombre.slice(1)}`
      : id === x.autor_id ? 'a tu novena' : x.anonima ? 'a una novena en la que estás' : `a la novena que pidió ${x.autor_nombre}`;
    await enviar(env, a.map(([id, n]) => ({ a: id, nivel: 'mio', destino: `novena:${x.clave}`,
      cuerpo: cuerpoDe(n, donde(id), ['La rezamos juntos estos días', 'Las rezamos juntos estos días']) })));
  }
}
