// Totales para el panel de La capilla: solo números, sin nombres, textos ni identificadores.
// Lo de cada día se suma en el momento (sumar); lo que necesita el periodo entero se calcula
// al cerrarlo, cada madrugada (cerrarPeriodos, desde la tarea programada de index.js).
import { hoyMadrid } from './peticiones.js';

const CAMPOS = new Set(['peticiones', 'gracias', 'respuestas', 'velas', 'presentes', 'solicitudes', 'altas', 'bajas',
  'a_familia', 'a_grupo', 'a_personas', 'anonimas', 'retiradas', 'novedades', 'reacciones', 'rosarios', 'novenas']);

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

// Lo que necesita el periodo entero: personas distintas que acompañaron, miembros al final,
// peticiones del periodo con y sin vela, y mediana de horas hasta la primera vela.
// Las personas que pidieron, dieron gracias, encendieron una vela o avisaron entre dos instantes (consulta interna).
const ACTIVOS = `SELECT autor_id AS u FROM peticiones WHERE creada_en >= ?1 AND creada_en < ?2
      UNION SELECT autor_id FROM peticiones WHERE gracias_en >= ?1 AND gracias_en < ?2
      UNION SELECT usuario_id FROM velas WHERE creada_en >= ?1 AND creada_en < ?2
      UNION SELECT de_id FROM presentes WHERE creado_en >= ?1 AND creado_en < ?2`;

// Cada petición tiene 48 horas para que alguien la acompañe (Juan, 25 dic 2026): antes no cuenta como «sin vela».
const MARGEN = 48 * 36e5;

export async function calcularPeriodo(env, inicio, fin, ahora = new Date()) {
  const desde = madridAUtc(inicio), hasta = madridAUtc(fin);
  // Las velas se miran hasta 48 horas después del periodo (o hasta ahora), para que todos los periodos se midan igual.
  const corte = Math.min(+ahora, Date.parse(hasta) + MARGEN), velasHasta = new Date(corte).toISOString();
  const { activos } = await env.DB.prepare(`SELECT COUNT(DISTINCT u) AS activos FROM (${ACTIVOS})`).bind(desde, hasta).first();
  // Quién repite: de las que acompañaron, cuántas lo hicieron también en el periodo anterior de la misma duración.
  const antes = new Date(Date.parse(desde) - (Date.parse(hasta) - Date.parse(desde))).toISOString();
  const { repiten } = await env.DB.prepare(`SELECT COUNT(*) AS repiten FROM (SELECT u FROM (${ACTIVOS}) INTERSECT
      SELECT u FROM (${ACTIVOS.replaceAll('?1', '?3').replaceAll('?2', '?1')}))`).bind(desde, hasta, antes).first();
  const resp = (await env.DB.prepare(`SELECT creada_en, gracias_en FROM peticiones WHERE gracias_en >= ? AND gracias_en < ? AND gracias_en > creada_en`)
    .bind(desde, hasta).all()).results.map(r => (Date.parse(r.gracias_en) - Date.parse(r.creada_en)) / 864e5);
  const paso = (await env.DB.prepare("SELECT creado_en, aprobado_en FROM usuarios WHERE aprobado_en >= ? AND aprobado_en < ? AND aprobado_en > creado_en")
    .bind(desde, hasta).all()).results.map(r => (Date.parse(r.aprobado_en) - Date.parse(r.creado_en)) / 36e5);
  const { miembros } = await env.DB.prepare("SELECT COUNT(*) AS miembros FROM usuarios WHERE estado = 'aprobado' AND aprobado_en < ?").bind(hasta).first();
  const { results: todas } = await env.DB.prepare(`SELECT p.creada_en AS creada, (SELECT MIN(v.creada_en) FROM velas v WHERE v.peticion_id = p.id AND v.creada_en < ?3) AS primera,
      (SELECT COUNT(DISTINCT v.usuario_id) FROM velas v WHERE v.peticion_id = p.id AND v.creada_en < ?3) AS personas
      FROM peticiones p WHERE p.creada_en >= ?1 AND p.creada_en < ?2
        AND (p.estado = 'pide' OR p.gracias_en > p.creada_en)`)   // peticiones de oración, no acciones de gracias publicadas como tales
    .bind(desde, hasta, velasHasta).all();
  const results = todas.filter(r => Date.parse(r.creada) <= corte - MARGEN);   // las que ya han tenido sus 48 horas
  const conVela = results.filter(r => r.primera);
  const horas = conVela.map(r => (Date.parse(r.primera) - Date.parse(r.creada)) / 36e5);
  return { activos, miembros, peticiones_vistas: results.length, peticiones_recientes: todas.length - results.length, peticiones_con_vela: conVela.length, horas_primera_vela: mediana(horas),
    dias_respuesta: mediana(resp), con_3_personas: results.filter(r => r.personas >= 3).length, repiten, horas_paso: mediana(paso) };
}

// Calcula y guarda un periodo cerrado. Si ya estaba guardado, no lo toca: lo cerrado no cambia.
// Se cierra pasadas las 48 horas de margen; hasta entonces el panel lo calcula al momento.
async function cerrar(env, tipo, { inicio, fin }, ahora) {
  if (+ahora < Date.parse(madridAUtc(fin)) + MARGEN) return false;
  if (await env.DB.prepare('SELECT 1 FROM resumen_periodo WHERE tipo = ? AND inicio = ?').bind(tipo, inicio).first()) return false;
  const c = await calcularPeriodo(env, inicio, fin, ahora);
  await env.DB.prepare(`INSERT OR IGNORE INTO resumen_periodo (tipo, inicio, fin, activos, miembros, peticiones_vistas, peticiones_con_vela, horas_primera_vela,
      dias_respuesta, con_3_personas, repiten, horas_paso, calculado_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(tipo, inicio, fin, c.activos, c.miembros, c.peticiones_vistas, c.peticiones_con_vela, c.horas_primera_vela,
      c.dias_respuesta, c.con_3_personas, c.repiten, c.horas_paso, new Date().toISOString()).run();
  return true;
}

// Cada madrugada: cierra la última semana, mes, trimestre y año terminados que falten.
export async function cerrarPeriodos(env, ahora = new Date()) {
  for (const tipo of ['semana', 'mes', 'trimestre', 'año']) {
    try { await cerrar(env, tipo, periodoAnterior(tipo, ahora), ahora); } catch (e) { console.warn('cerrar', tipo, e); }
  }
  try { await olvidarPresentes(env, ahora); } catch (e) { console.warn('olvidar', e); }
}

// «Te tengo presente»: quién avisó a quién solo hace falta 7 días, y para contar cuántos participan. Con el año cerrado,
// se borra (Juan, 29 dic, A89). El día 11, cuando ya se ha cerrado también la semana que empieza en un año y acaba en otro.
// Lo que se pierde: en «ya participaron el periodo anterior» de enero, del primer trimestre y del año, no cuenta quien solo hizo este gesto.
async function olvidarPresentes(env, ahora) {
  const { inicio, fin } = periodoAnterior('año', ahora);
  if (+ahora < Date.parse(madridAUtc(fin)) + 10 * 864e5) return;
  const y = +fin.slice(0, 4), lunes = texto(y, 1, -(new Date(Date.UTC(y, 0, 0)).getUTCDay() + 6) % 7);   // la semana del 31 de diciembre
  const { results } = await env.DB.prepare(`SELECT tipo FROM resumen_periodo WHERE (tipo = 'año' AND inicio = ?) OR (tipo = 'trimestre' AND inicio = ?)
    OR (tipo = 'mes' AND inicio = ?) OR (tipo = 'semana' AND inicio = ?)`).bind(inicio, texto(y - 1, 10, 1), texto(y - 1, 12, 1), lunes).all();
  // Todas las cifras que usan esos datos, guardadas. Pasados 91 días (el 1 o 2 de abril) basta con la del año: las que falten ya no se van a cerrar.
  if (!results.some(r => r.tipo === 'año') || (results.length < 4 && +ahora < Date.parse(madridAUtc(fin)) + 91 * 864e5)) return;
  await env.DB.prepare('DELETE FROM presentes WHERE creado_en < ?').bind(madridAUtc(fin)).run();
}

/* ---------- datos del panel (GET /api/admin/panel) ---------- */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const valida = d => FECHA.test(d || '') && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
const dias = (a, b) => (Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5;
const POCO = v => (typeof v === 'number' && v < 3 ? 'menos-de-3' : v);   // cifras de personas: nunca por debajo de 3

// Las cifras delicadas (cuántas personas, altas, bajas, sin nombre…) solo se dan por meses, trimestres y años ya
// terminados (Juan, 27 dic 2026). Con dos periodos casi iguales, restando se sabría qué pasó en un solo día.
// Se comprueba aquí, con las fechas, y no se confía en el «tipo» que mande la pantalla.
export function mesesCerrados(desde, hasta, hoy = hoyMadrid()) {
  if (!desde.endsWith('-01') || hasta > hoy) return false;
  const [y, m] = desde.split('-').map(Number);
  return [1, 3, 12].some(n => (m - 1) % n === 0 && hasta === texto(y, m + n, 1));
}

async function totales(env, desde, hasta) {
  const cerrado = mesesCerrados(desde, hasta), delicada = v => (cerrado && v != null ? POCO(v) : null);
  const suma = await env.DB.prepare(`SELECT COALESCE(SUM(peticiones),0) peticiones, COALESCE(SUM(gracias),0) gracias, COALESCE(SUM(respuestas),0) respuestas,
      COALESCE(SUM(velas),0) velas, COALESCE(SUM(presentes),0) presentes, COALESCE(SUM(solicitudes),0) solicitudes,
      COALESCE(SUM(altas),0) altas, COALESCE(SUM(bajas),0) bajas, COALESCE(SUM(a_familia),0) a_familia, COALESCE(SUM(a_grupo),0) a_grupo,
      COALESCE(SUM(a_personas),0) a_personas, COALESCE(SUM(anonimas),0) anonimas, COALESCE(SUM(retiradas),0) retiradas,
      COALESCE(SUM(novedades),0) novedades, COALESCE(SUM(reacciones),0) reacciones,
      COALESCE(SUM(rosarios),0) rosarios, COALESCE(SUM(novenas),0) novenas FROM resumen_dia WHERE dia >= ? AND dia < ?`).bind(desde, hasta).first();
  // Lo del periodo entero: el guardado si el periodo natural ya se cerró; si no, calculado ahora.
  let p = await env.DB.prepare('SELECT activos, miembros, peticiones_vistas, peticiones_con_vela, horas_primera_vela, dias_respuesta, con_3_personas, repiten, horas_paso FROM resumen_periodo WHERE inicio = ? AND fin = ?').bind(desde, hasta).first();
  if (!p) p = await calcularPeriodo(env, desde, hasta);
  return { desde, hasta, ...suma, altas: delicada(suma.altas), bajas: delicada(suma.bajas), solicitudes: delicada(suma.solicitudes),
    anonimas: delicada(suma.anonimas), retiradas: delicada(suma.retiradas),
    activos: delicada(p.activos),
    miembros: p.miembros, peticiones_vistas: p.peticiones_vistas, peticiones_recientes: p.peticiones_recientes || 0, peticiones_con_vela: p.peticiones_con_vela, horas_primera_vela: p.horas_primera_vela,
    dias_respuesta: p.dias_respuesta ?? null, con_3_personas: p.con_3_personas ?? null, horas_paso: p.horas_paso ?? null,
    repiten: delicada(p.repiten) };
}

export async function datosPanel(env, q) {
  const { desde, hasta, cdesde, chasta } = q;
  if (!valida(desde) || !valida(hasta) || dias(desde, hasta) < 7 || dias(desde, hasta) > 3700) return { error: 'periodo' };
  const compara = cdesde || chasta;
  if (compara && (!valida(cdesde) || !valida(chasta) || dias(cdesde, chasta) < 7 || dias(cdesde, chasta) > 3700)) return { error: 'periodo' };
  // Peticiones de las 12 semanas (de lunes a lunes) que terminan con la semana del último día del periodo.
  // Si el periodo sigue en curso, terminan en la semana de hoy: una semana que no ha llegado no es un cero.
  const ultimo = new Date(Math.min(Date.parse(hasta + 'T00:00:00Z') - 864e5, Date.parse(hoyMadrid() + 'T00:00:00Z')));
  const lunes = new Date(ultimo.getTime() - ((ultimo.getUTCDay() + 6) % 7) * 864e5);
  const semanas = [];
  for (let k = 11; k >= 0; k--) {
    const ini = new Date(lunes.getTime() - k * 7 * 864e5).toISOString().slice(0, 10), fin = new Date(lunes.getTime() - (k - 1) * 7 * 864e5).toISOString().slice(0, 10);
    const { n } = await env.DB.prepare('SELECT COALESCE(SUM(peticiones),0) n FROM resumen_dia WHERE dia >= ? AND dia < ?').bind(ini, fin).first();
    semanas.push({ inicio: ini, peticiones: n });
  }
  const primero = await env.DB.prepare('SELECT MIN(dia) d FROM resumen_dia').first();
  return {
    actual: await totales(env, desde, hasta),
    antes: compara ? await totales(env, cdesde, chasta) : null,
    semanas,
    datos_desde: primero.d || hoyMadrid(),
  };
}
