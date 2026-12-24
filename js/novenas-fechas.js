// Fechas de las novenas del año (requisitos del 24 dic 2026). Cada novena son los 9 días antes de su fiesta.
// Copia de worker/novenas-fechas.js (el servidor la usa para el aviso de la víspera); una prueba comprueba que dan lo mismo.
const NV_NOVENAS = [
  ['inmaculada', 'Novena de la Inmaculada'], ['navidad', 'Novena de Navidad'], ['san-jose', 'Novena a San José'],
  ['misericordia', 'Novena de la Divina Misericordia'], ['espiritu-santo', 'Novena al Espíritu Santo'],
  ['sagrado-corazon', 'Novena al Sagrado Corazón'], ['medjugorje', 'Novena a la Reina de la Paz'],
  ['carmen', 'Novena a la Virgen del Carmen'], ['asuncion', 'Novena de la Asunción'],
];
const NV_DIA = 864e5;
const nvIso = t => new Date(t).toISOString().slice(0, 10);
// Domingo de Pascua, en milisegundos UTC (cálculo gregoriano «anónimo», como pascuaDe en js/camino.js).
function nvPascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
function novenasDelAño(y) {
  const P = nvPascua(y), f = (m, d) => Date.UTC(y, m - 1, d);
  // San José en Semana Santa: se adelanta al sábado anterior al Domingo de Ramos (norma de 2008).
  let sj = f(3, 19); if (sj >= P - 7 * NV_DIA && sj < P) sj = P - 8 * NV_DIA;
  const fiesta = { inmaculada: f(12, 8), navidad: f(12, 25), 'san-jose': sj, misericordia: P + 7 * NV_DIA, 'espiritu-santo': P + 49 * NV_DIA,
    'sagrado-corazon': P + 68 * NV_DIA, medjugorje: f(6, 25), carmen: f(7, 16), asuncion: f(8, 15) };
  return NV_NOVENAS.map(([id, nombre]) => ({ id, nombre, desde: nvIso(fiesta[id] - 9 * NV_DIA), hasta: nvIso(fiesta[id] - NV_DIA), fiesta: nvIso(fiesta[id]) }))
    .sort((a, b) => a.desde.localeCompare(b.desde));
}
// Las novenas de un día 'AAAA-MM-DD': día 0 es la víspera; 1 a 9, los días de la novena. Puede haber dos a la vez.
function novenasDeHoy(iso) {
  const t = Date.parse(iso + 'T00:00:00Z'), y = Number(iso.slice(0, 4));
  return novenasDelAño(y).map(n => ({ ...n, dia: Math.round((t - Date.parse(n.desde + 'T00:00:00Z')) / NV_DIA) + 1 }))
    .filter(n => n.dia >= 0 && n.dia <= 9);
}
