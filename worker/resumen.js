// Totales para el panel de La capilla: solo números, sin nombres, textos ni identificadores.
// Lo de cada día se suma en el momento (sumar); lo que necesita el periodo entero se calcula
// al cerrarlo, cada madrugada (cerrarPeriodos, desde la tarea programada de index.js).
import { hoyMadrid } from './peticiones.js';

const CAMPOS = new Set(['peticiones', 'gracias', 'respuestas', 'velas', 'presentes', 'solicitudes', 'altas', 'bajas']);

// La instrucción que suma 1 a un total de hoy (para meterla en un batch o ejecutarla sola).
export function sumarSql(env, campo) {
  if (!CAMPOS.has(campo)) throw new Error('campo de resumen desconocido: ' + campo);
  return env.DB.prepare(`INSERT INTO resumen_dia (dia, ${campo}) VALUES (?, 1) ON CONFLICT (dia) DO UPDATE SET ${campo} = ${campo} + 1`).bind(hoyMadrid());
}
// Un fallo al contar nunca debe estropear lo que la persona estaba haciendo.
export async function sumar(env, campo) {
  try { await sumarSql(env, campo).run(); } catch (e) { console.warn('resumen', campo, e); }
}

/* ---------- fechas de Madrid ---------- */
const MADRID = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
// Minutos que Madrid va por delante de UTC en ese instante (60 en invierno, 120 en verano).
function desfase(fecha) {
  const p = Object.fromEntries(MADRID.formatToParts(fecha).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - fecha.getTime()) / 60000;
}
// Las 00:00 de un día de Madrid, como instante UTC en ISO (así se guardan las fechas en la base de datos).
export function madridAUtc(dia) {
  const [y, m, d] = dia.split('-').map(Number);
  const aprox = new Date(Date.UTC(y, m - 1, d));
  return new Date(aprox.getTime() - desfase(aprox) * 60000).toISOString();
}
const diaDe = fecha => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(fecha);
const texto = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);

// El último periodo natural ya terminado (semana de lunes a lunes, mes, trimestre o año).
export function periodoAnterior(tipo, ahora = new Date()) {
  const [y, m, d] = diaDe(ahora).split('-').map(Number);
  if (tipo === 'semana') {
    const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;   // lunes = 0
    return { inicio: texto(y, m, d - dow - 7), fin: texto(y, m, d - dow) };
  }
  if (tipo === 'mes') return { inicio: texto(y, m - 1, 1), fin: texto(y, m, 1) };
  if (tipo === 'trimestre') { const q = Math.floor((m - 1) / 3) * 3 + 1; return { inicio: texto(y, q - 3, 1), fin: texto(y, q, 1) }; }
  if (tipo === 'año') return { inicio: texto(y - 1, 1, 1), fin: texto(y, 1, 1) };
  throw new Error('tipo de periodo desconocido: ' + tipo);
}

const mediana = v => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

// Calcula y guarda un periodo cerrado. Si ya estaba guardado, no lo toca: lo cerrado no cambia.
async function cerrar(env, tipo, { inicio, fin }) {
  if (await env.DB.prepare('SELECT 1 FROM resumen_periodo WHERE tipo = ? AND inicio = ?').bind(tipo, inicio).first()) return false;
  const desde = madridAUtc(inicio), hasta = madridAUtc(fin);
  const { activos } = await env.DB.prepare(`SELECT COUNT(DISTINCT u) AS activos FROM (
      SELECT autor_id AS u FROM peticiones WHERE creada_en >= ?1 AND creada_en < ?2
      UNION SELECT autor_id FROM peticiones WHERE gracias_en >= ?1 AND gracias_en < ?2
      UNION SELECT usuario_id FROM velas WHERE creada_en >= ?1 AND creada_en < ?2
      UNION SELECT de_id FROM presentes WHERE creado_en >= ?1 AND creado_en < ?2)`).bind(desde, hasta).first();
  const { miembros } = await env.DB.prepare("SELECT COUNT(*) AS miembros FROM usuarios WHERE estado = 'aprobado' AND aprobado_en < ?").bind(hasta).first();
  const { results } = await env.DB.prepare(`SELECT p.creada_en AS creada, (SELECT MIN(v.creada_en) FROM velas v WHERE v.peticion_id = p.id) AS primera
      FROM peticiones p WHERE p.creada_en >= ? AND p.creada_en < ?
        AND (p.estado = 'pide' OR p.gracias_en > p.creada_en)`)   // peticiones de oración, no acciones de gracias publicadas como tales
    .bind(desde, hasta).all();
  const conVela = results.filter(r => r.primera);
  const horas = conVela.map(r => (Date.parse(r.primera) - Date.parse(r.creada)) / 36e5);
  await env.DB.prepare(`INSERT OR IGNORE INTO resumen_periodo (tipo, inicio, fin, activos, miembros, peticiones_vistas, peticiones_con_vela, horas_primera_vela, calculado_en)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(tipo, inicio, fin, activos, miembros, results.length, conVela.length, mediana(horas), new Date().toISOString()).run();
  return true;
}

// Cada madrugada: cierra la última semana, mes, trimestre y año terminados que falten.
export async function cerrarPeriodos(env, ahora = new Date()) {
  for (const tipo of ['semana', 'mes', 'trimestre', 'año']) {
    try { await cerrar(env, tipo, periodoAnterior(tipo, ahora)); } catch (e) { console.warn('cerrar', tipo, e); }
  }
}
