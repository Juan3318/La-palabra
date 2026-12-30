/* calendario.js — Llevar una fecha de «Mis eventos» al calendario del móvil (T120; idea de Pablo).
   Dos caminos: Google Calendar, que se abre con todo escrito, y un archivo .ics, que es el que entiende el iPhone.
   Solo pasan el título («Santo de César») y el día, nunca la dedicatoria, y solo si la persona lo toca.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const calDlg = $('#calendario');

/* Las fiestas que cambian de día cada año (y el 29 de febrero) no se ofrecen: «todos los años, el mismo día» sería falso */
const calSirve = e => !!e && !e.movil && /^\d\d-\d\d$/.test(e.fecha || '') && e.fecha !== '02-29';

/* La próxima vez que toca y el día siguiente, que es como se escribe «todo el día»: 20270415 y 20270416 */
function calFechas(e, hoy = todayISO()) {
  const anio = Number(hoy.slice(0, 4)) + (e.fecha < hoy.slice(5) ? 1 : 0), [m, d] = e.fecha.split('-').map(Number);
  const junta = f => f.toISOString().slice(0, 10).replace(/-/g, '');
  return [junta(new Date(Date.UTC(anio, m - 1, d))), junta(new Date(Date.UTC(anio, m - 1, d + 1)))];
}

function calGoogle(e) {
  const q = { action: 'TEMPLATE', text: tituloEvento(e), dates: calFechas(e).join('/'), recur: 'RRULE:FREQ=YEARLY' };
  return 'https://calendar.google.com/calendar/render?' + Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

/* El archivo de calendario. La norma pide escapar comas y puntos y comas, y partir las líneas de más de 75 bytes. */
function calArchivo(e) {
  const [desde, hasta] = calFechas(e), titulo = tituloEvento(e).replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ');
  const parte = l => { let r = '', n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { r += '\r\n '; n = 1; } r += c; n += b; } return r; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//La Palabra de hoy//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${e.id || desde + '-' + Date.now()}@lapalabradehoy.org`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${desde}`, `DTEND;VALUE=DATE:${hasta}`, 'RRULE:FREQ=YEARLY', `SUMMARY:${titulo}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${titulo}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(parte).join('\r\n') + '\r\n';
}

/* ---------- la hoja «¿En qué calendario?» ---------- */
function llevarAlCalendario(e) {
  const caja = $('#calRes'); caja.innerHTML = '';
  const no = elx('button', 'btn', 'Ahora no'); no.type = 'button'; no.addEventListener('click', () => calDlg.close());
  const hecho = () => { no.textContent = 'Listo'; };
  const fila = (tag, titulo, nota) => {
    const b = elx(tag, 'opt'), t = elx('span'), ir = elx('span', 'ev-fila-ir', '›'); ir.setAttribute('aria-hidden', 'true');
    t.append(elx('b', null, titulo), elx('small', null, nota)); b.append(t, ir); return b;
  };
  const g = fila('a', 'Google Calendar', 'Se guarda en tu cuenta de Google'); g.href = calGoogle(e); g.target = '_blank'; g.rel = 'noopener noreferrer';
  g.addEventListener('click', ev => { if (navigator.onLine === false) { ev.preventDefault(); msg('Ahora no hay conexión. Prueba más tarde.', true); } else hecho(); });
  const i = fila('button', 'Calendario del iPhone', 'Se guarda en tu iPhone, y en iCloud si lo usas'); i.type = 'button';
  i.addEventListener('click', async () => {
    try {
      const r = await shareFile('santo.ics', new Blob([calArchivo(e)], { type: 'text/calendar' }));
      if (r !== 'cancelled') hecho();
      if (r === 'downloaded') msg('El archivo está en tus descargas. Ábrelo para añadir la fecha.');
    } catch (err) { console.warn(err); msg('No se ha podido abrir el calendario. La fecha sigue en «Mis eventos».', true); }
  });
  const ayuda = elx('p', 'note', 'En el iPhone, elige «Calendario» en el menú que se abre. Si no sale, envíatelo por correo y ábrelo desde allí.');
  caja.append(elx('p', 'santos-t', `Se guardarán el nombre y el día: «${tituloEvento(e)}», ${diaMes(e.fecha)}, todos los años. Los verá quien comparta contigo ese calendario.`),
    ...(capEnIphone() ? [i, ayuda, g] : [g, i]),
    elx('p', 'note', 'El aviso depende de cómo tengas puesto tu calendario. Si cambias o borras la fecha en «Mis eventos», hazlo también allí.'), no);
  calDlg.showModal(); sanEspera(caja);
}
$('#calX').addEventListener('click', () => calDlg.close());
calDlg.addEventListener('click', ev => { if (ev.target === calDlg) calDlg.close(); });
