// Una intención nueva en un Rosario o una novena (T154; Juan, 2 ene 2027, A158 y A159).
// Quien se ha unido se entera de que ha llegado una intención, y la ve «Intención nueva» dentro.
// - El aviso nunca dice qué se ha escrito ni quién, y nunca llega a quien la escribió.
// - No sale en el momento de escribir: en la vuelta de la hora, y solo lo que lleva ESPERA_ESCRITA esperando,
//   para que el momento no delate quién ha sido (Privadio). Como mucho uno cada 3 horas por Rosario o novena.
// - De noche no se encola: a las 8:00 se vuelve a mirar, y si la intención se retiró, no suena.
// - Lo que cada persona ya ha visto se guarda solo en su móvil: lo manda al pedir (visto/vistos) y aquí no se guarda.
import { avisar, horaMadrid } from './avisos.js';
import { novenasDelAño } from './novenas-fechas.js';
import { textosDe, hoyDe } from './novenas.js';

// MAX_VUELTA: la tarea de la hora comparte su tope de consultas con las demás (Segurio): lo que no cabe, a la vuelta siguiente.
// MAX_PERSONAS: además, la vuelta no pasa de tantas personas avisadas, salvo un Rosario o novena solo más grande (Segurio).
const ESPERA_AVISO = 3 * 36e5, ESPERA_ESCRITA = 20 * 6e4, TRAMO = 36e5, MAX_VUELTA = 8, MAX_PERSONAS = 24;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

// El servidor no contesta al milisegundo (Privadio y Segurio): preguntando muchas veces se sacaría a qué hora se escribió
// una intención «sin mi nombre». Todo va por horas en punto: cuenta lo escrito desde la hora en punto de la fecha que manda
// el móvil y hasta la hora en punto anterior a hace 20 minutos. El aviso usa el mismo borde, así que nunca llega antes que
// la marca (Versiono), y la respuesta solo puede cambiar una vez por hora: no se sabe más de lo que ya dice el aviso.
// El móvil guarda ese mismo borde como «ya visto», no la hora de su reloj (Versiono): así no se pierde nada.
const tramo = ms => Math.floor(ms / TRAMO) * TRAMO;
const desdeTramo = v => new Date(tramo(Date.parse(v))).toISOString();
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
// La rosa, solo en el Rosario: «una rosa más en la corona». En las novenas, sin ella (Juan, 2 ene 2027, a propuesta de Textio).
const cuerpoDe = (n, donde, cierre, rosa = true) => (n === 1 ? `Ha llegado una intención nueva ${donde}. ${cierre[0]}` : `Han llegado ${n} intenciones nuevas ${donde}. ${cierre[1]}`) + (rosa ? ' 🌹' : '.');

// Desde la tarea horaria. «enviar» es avisar (avisos.js); las pruebas lo cambian para leer los textos.
export async function avisarIntenciones(env, enviar = avisar) {
  if (deNoche(env)) return;
  // Se apunta «hasta», no «ahora»: lo escrito después entra en el aviso siguiente (Privadio). Entre dos avisos, 3 horas.
  const hasta = hastaVisible(), ahora = hasta, antes = new Date(Date.parse(hasta) - ESPERA_AVISO + 1).toISOString(), cuenta = { n: 0 };
  await rosarios(env, enviar, ahora, hasta, antes, cuenta);
  if (cuenta.n < MAX_PERSONAS) await novenas(env, enviar, ahora, hasta, antes, cuenta);
}

async function rosarios(env, enviar, ahora, hasta, antes, cuenta) {
  const { results } = await env.DB.prepare(`SELECT r.id, r.inicio_en, r.intencion_avisada_en, p.autor_id, p.anonima, u.nombre AS autor_nombre,
      CASE WHEN r.de_otro THEN r.ofrece_id ELSE p.autor_id END AS convoca_id
    FROM rosarios r JOIN peticiones p ON p.id = r.peticion_id JOIN usuarios u ON u.id = p.autor_id
    WHERE r.cerrado_en IS NULL AND (r.intencion_avisada_en IS NULL OR r.intencion_avisada_en < ?1)
      AND EXISTS (SELECT 1 FROM rosario_unidos ru WHERE ru.rosario_id = r.id AND ru.intencion IS NOT NULL AND ru.usuario_id != p.autor_id
        AND ru.intencion_en >= COALESCE(r.intencion_avisada_en, r.inicio_en) AND ru.intencion_en < ?2)
    ORDER BY r.intencion_avisada_en LIMIT ${MAX_VUELTA}`).bind(antes, hasta).all();
  for (const r of results) {
    const desde = r.intencion_avisada_en || r.inicio_en;
    const { results: us } = await env.DB.prepare(`SELECT usuario_id, intencion IS NOT NULL AND usuario_id != ?2 AND intencion_en >= ?3 AND intencion_en < ?4 AS nueva
      FROM rosario_unidos WHERE rosario_id = ?1`).bind(r.id, r.autor_id, desde, hasta).all();
    const autores = us.filter(u => u.nueva).map(u => u.usuario_id);
    // A cada uno, las de los demás: la suya no se la cuenta nadie.
    // A los unidos, a quien lo convoca y a quien lo pidió, también si lo convocó otra persona por su petición (Juan, 2 ene 2027).
    const a = [...new Set([...us.map(u => u.usuario_id), r.convoca_id, r.autor_id])].filter(Boolean).map(id => [id, autores.filter(x => x !== id).length]).filter(([, n]) => n);
    // El tope se mira antes de mover la fecha: lo que no cabe se queda entero para la vuelta siguiente (Segurio).
    if (cuenta.n && cuenta.n + a.length > MAX_PERSONAS) return;
    // Solo avisa quien consigue mover la fecha que leyó: dos tareas a la vez no avisan dos veces.
    const { meta } = await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ? WHERE id = ? AND intencion_avisada_en IS ?').bind(ahora, r.id, r.intencion_avisada_en).run();
    if (!meta.changes) continue;
    cuenta.n += a.length;
    // Se nombra por quien lo pidió, como en la lista; si lo pidió sin su nombre, no se nombra. Nunca por su texto.
    await enviar(env, a.map(([id, n]) => ({ a: id, nivel: 'mio', destino: `rosario:${r.id}`,
      cuerpo: cuerpoDe(n, id === r.autor_id ? 'a tu Rosario' : r.anonima ? 'a un Rosario en el que estás' : `al Rosario que pidió ${r.autor_nombre}`,
        ['Queda en manos de María', 'Quedan en manos de María']) })));
  }
}

async function novenas(env, enviar, ahora, hasta, antes, cuenta) {
  const hoy = hoyDe(env), cache = new Map();
  const { results } = await env.DB.prepare(`SELECT n.id, n.clave, n.tipo, n.textos, n.desde, n.creada_en, n.intencion_avisada_en, n.de_otro, n.ofrece_id, p.autor_id, p.anonima, u.nombre AS autor_nombre
    FROM novenas n LEFT JOIN peticiones p ON p.id = n.peticion_id LEFT JOIN usuarios u ON u.id = p.autor_id
    WHERE n.hasta >= ?3 AND (n.intencion_avisada_en IS NULL OR n.intencion_avisada_en < ?1)
      AND EXISTS (SELECT 1 FROM novena_miembros m WHERE m.novena_id = n.id AND m.intencion IS NOT NULL AND (p.autor_id IS NULL OR m.usuario_id != p.autor_id)
        AND m.intencion_en >= COALESCE(n.intencion_avisada_en, n.creada_en) AND m.intencion_en < ?2)
    ORDER BY n.intencion_avisada_en LIMIT ${MAX_VUELTA}`).bind(antes, hasta, hoy).all();
  for (const x of results) {
    const desde = x.intencion_avisada_en || x.creada_en;
    const t = await textosDe(env, x.textos, cache);
    // Sin sus textos no se puede nombrar: se da por avisada para que no ocupe la vuelta cada hora (Versiono).
    if (!t) { await env.DB.prepare('UPDATE novenas SET intencion_avisada_en = ? WHERE id = ? AND intencion_avisada_en IS ?').bind(ahora, x.id, x.intencion_avisada_en).run(); continue; }
    const nombre = x.tipo === 'calendario' ? (novenasDelAño(Number(x.desde.slice(0, 4))).find(c => c.id === x.textos) || t).nombre : t.nombre;
    const { results: ms } = await env.DB.prepare(`SELECT usuario_id, intencion IS NOT NULL AND (?2 IS NULL OR usuario_id != ?2) AND intencion_en >= ?3 AND intencion_en < ?4 AS nueva
      FROM novena_miembros WHERE novena_id = ?1`).bind(x.id, x.autor_id ?? null, desde, hasta).all();
    const autores = ms.filter(m => m.nueva).map(m => m.usuario_id);
    // A los unidos y, en la de una intención, también a quien la pidió y a quien la propuso (Juan, 2 ene 2027).
    const a = [...new Set([...ms.map(m => m.usuario_id), x.tipo === 'intencion' ? x.autor_id : null, x.de_otro ? x.ofrece_id : null])].filter(Boolean)
      .map(id => [id, autores.filter(y => y !== id).length]).filter(([, n]) => n);
    if (cuenta.n && cuenta.n + a.length > MAX_PERSONAS) return;
    const { meta } = await env.DB.prepare('UPDATE novenas SET intencion_avisada_en = ? WHERE id = ? AND intencion_avisada_en IS ?').bind(ahora, x.id, x.intencion_avisada_en).run();
    if (!meta.changes) continue;
    cuenta.n += a.length;
    // La del calendario, por su nombre («a la novena de Navidad»); la pedida por una intención, como el Rosario (Textio):
    // por quien la pidió, nunca por la intención por la que se reza.
    const donde = id => x.tipo !== 'intencion' ? `a la ${nombre[0].toLowerCase()}${nombre.slice(1)}`
      : id === x.autor_id ? 'a tu novena' : x.anonima ? 'a una novena en la que estás' : `a la novena que pidió ${x.autor_nombre}`;
    await enviar(env, a.map(([id, n]) => ({ a: id, nivel: 'mio', destino: `novena:${x.clave}`,
      cuerpo: cuerpoDe(n, donde(id), ['Rezamos juntos por ella', 'Rezamos juntos por ellas'], false) })));   // «La rezamos» se leía como la novena (Experiencio; Juan, 2 ene 2027)
  }
}
