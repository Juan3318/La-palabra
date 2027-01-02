// Rosario viviente: plazos en los que la noche no cuenta. El tiempo solo corre de 8:00 a 22:00 de Madrid,
// el mismo horario en que suenan los avisos. Todo se calcula por días de Madrid, nunca sumando 24 horas
// fijas: el día del cambio de hora no tiene 24 horas.
const ABRE = 8, CIERRA = 22;
const H = 36e5;
const PARTES = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function partes(fecha) {
  const p = Object.fromEntries(PARTES.formatToParts(fecha).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute };
}
// Minutos que Madrid va por delante de UTC en ese instante.
const desfase = fecha => { const p = partes(fecha); return (Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - fecha.getTime()) / 6e4; };

// 'AAAA-MM-DDTHH:MM' en hora de Madrid → instante.
export function instanteMadrid(texto) {
  const [dia, hora = '00:00'] = texto.split('T');
  const [y, m, d] = dia.split('-').map(Number), [h, min] = hora.split(':').map(Number);
  const local = Date.UTC(y, m - 1, d, h, min);
  let t = local;
  for (let i = 0; i < 3; i++) t = local - desfase(new Date(t)) * 6e4;
  return new Date(t);
}

const diaTexto = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
const aLas = (dia, h) => instanteMadrid(`${dia}T${String(h).padStart(2, '0')}:00`);
const diaDe = fecha => { const p = partes(fecha); return diaTexto(p.y, p.m, p.d); };
const siguiente = dia => { const [y, m, d] = dia.split('-').map(Number); return diaTexto(y, m, d + 1); };

// Avanza «horas» de día desde «desde». Si «desde» cae de noche, empieza a contar a las 8:00 siguientes.
export function sumarHorasDeDia(desde, horas) {
  let resto = horas * H, dia = diaDe(desde), t = desde.getTime();
  for (;;) {
    const abre = aLas(dia, ABRE).getTime(), cierra = aLas(dia, CIERRA).getTime();
    if (t < abre) t = abre;
    if (t >= cierra) { dia = siguiente(dia); t = aLas(dia, ABRE).getTime(); continue; }
    if (resto <= cierra - t) return new Date(t + resto);
    resto -= cierra - t;
    dia = siguiente(dia); t = aLas(dia, ABRE).getTime();
  }
}

// Horas de día entre dos instantes (0 si «hasta» no es posterior).
export function horasDeDiaEntre(desde, hasta) {
  let total = 0, dia = diaDe(desde);
  const a = desde.getTime(), b = hasta.getTime();
  while (aLas(dia, ABRE).getTime() < b) {
    const ini = Math.max(a, aLas(dia, ABRE).getTime()), fin = Math.min(b, aLas(dia, CIERRA).getTime());
    if (fin > ini) total += fin - ini;
    dia = siguiente(dia);
  }
  return total / H;
}

// Ese día a las 22:00 de Madrid.
export const cierreDeFecha = dia => aLas(dia, CIERRA);

const HORAS = new Set([24, 72, 168]);
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaReal = f => FECHA.test(f) && new Date(f + 'T00:00:00Z').toISOString().slice(0, 10) === f;
const diasEntre = (a, b) => (Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5;

// { horas: 24|72|168 } o { fecha: 'AAAA-MM-DD' } (de mañana a dentro de 30 días) → { cierre, libera } o null.
// «libera» es la mitad del tiempo de día: entonces un misterio sin rezar se ofrece también a los demás.
export function plazoDe(plazo, ahora = new Date()) {
  if (!plazo || typeof plazo !== 'object' || Object.keys(plazo).length !== 1) return null;
  if ('horas' in plazo) {
    if (!HORAS.has(plazo.horas)) return null;
    return { cierre: sumarHorasDeDia(ahora, plazo.horas), libera: sumarHorasDeDia(ahora, plazo.horas / 2) };
  }
  if ('fecha' in plazo) {
    if (typeof plazo.fecha !== 'string' || !fechaReal(plazo.fecha)) return null;
    const n = diasEntre(diaDe(ahora), plazo.fecha);
    if (n < 1 || n > 30) return null;
    const cierre = cierreDeFecha(plazo.fecha);
    return { cierre, libera: sumarHorasDeDia(ahora, horasDeDiaEntre(ahora, cierre) / 2) };
  }
  return null;
}
