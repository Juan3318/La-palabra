/* calendario.js — Llevar una fecha de «Mis eventos» al calendario del móvil (T120).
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

/* La clave del archivo: siempre la misma para cada evento, para que ponerlo dos veces no lo duplique, y sin decir de qué app sale ni cuándo se guardó */
function calClave(e) { let h = 2166136261; for (const c of `${e.id || ''}|${e.nombre}|${e.fecha}`) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return 'fecha-' + h.toString(36); }

/* El archivo de calendario. La norma pide escapar comas y puntos y comas, y partir las líneas de más de 75 bytes. */
function calArchivo(e) {
  const [desde, hasta] = calFechas(e), titulo = tituloEvento(e).replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ');
  const parte = l => { let r = '', n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { r += '\r\n '; n = 1; } r += c; n += b; } return r; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Calendario//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${calClave(e)}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${desde}`, `DTEND;VALUE=DATE:${hasta}`, 'RRULE:FREQ=YEARLY', `SUMMARY:${titulo}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${titulo}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(parte).join('\r\n') + '\r\n';
}

/* ---------- la hoja «¿En qué calendario?» ---------- */
// Un iPad se presenta como un Mac, pero con pantalla táctil
const calApple = () => capEnIphone() || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function llevarAlCalendario(e) {
  const caja = $('#calRes'); caja.innerHTML = '';
  $('#calT').textContent = calApple() ? '¿En qué calendario?' : 'Ponerlo en tu calendario';
  const no = elx('button', 'btn', 'Ahora no'); no.type = 'button'; no.addEventListener('click', () => calDlg.close());
  let abierto = 0, compartiendo = false;
  const tras = elx('p', 'note', 'Si la has guardado allí, ya está.'); tras.hidden = true; tras.setAttribute('role', 'status');
  const hecho = () => { no.textContent = 'Cerrar'; tras.hidden = false; };   // no «Listo»: la app no puede saber si se ha guardado allí
  const fila = (tag, titulo, nota) => {
    const b = elx(tag, 'opt'), t = elx('span'), ir = elx('span', 'ev-fila-ir', '›'); ir.setAttribute('aria-hidden', 'true');
    t.append(elx('b', null, titulo), elx('small', null, nota)); b.append(t, ir); return b;
  };
  const g = fila('a', 'Google Calendar', 'Sales de la app y se envían el nombre y el día. Allí, toca «Guardar».'); g.href = calGoogle(e); g.target = '_blank'; g.rel = 'noopener noreferrer';
  g.addEventListener('click', ev => {
    if (performance.now() - abierto < 1000) { ev.preventDefault(); return; }   // un doble toque abriría dos
    if (navigator.onLine === false) { ev.preventDefault(); msg('Ahora no hay conexión. Prueba más tarde.', true); } else { abierto = performance.now(); hecho(); }
  });
  const i = fila('button', 'Calendario del iPhone', 'En el menú que se abre, elige «Calendario». Se guarda en tu iPhone, y en iCloud si lo usas.'); i.type = 'button';
  i.addEventListener('click', async () => {
    if (compartiendo) return;   // con el menú ya abierto, un segundo toque lo daría por fallado
    compartiendo = true;
    try {
      const r = await shareFile('santo.ics', new Blob([calArchivo(e)], { type: 'text/calendar' }), tituloEvento(e));
      ayuda.hidden = false;   // también si se ha cerrado el menú: quizá «Calendario» no salía
      if (r !== 'cancelled') hecho();
      if (r === 'downloaded') msg('El archivo está en tus descargas. Ábrelo para añadir la fecha.');
    } catch (err) { console.warn(err); msg('No se ha podido abrir el calendario. La fecha sigue en «Mis eventos».', true); }
    finally { compartiendo = false; }
  });
  const ayuda = elx('p', 'note', 'Si «Calendario» no sale en el menú, elige «Mail», envíate la fecha y ábrela desde el correo.'); ayuda.hidden = true;
  caja.append(elx('p', 'santos-t', `Pasarán el nombre y el día: «${tituloEvento(e)}», ${diaMes(e.fecha)}, todos los años. Si compartes ese calendario con alguien, también lo verá.`),
    ...(calApple() ? [i, ayuda, g] : [g]),
    elx('p', 'note', 'Para que te avise, mira allí que la fecha tenga puesto un aviso. Si la cambias o la borras en «Mis eventos», hazlo también allí.'), tras, no);
  calDlg.showModal(); sanEspera(caja);
}
$('#calX').addEventListener('click', () => calDlg.close());
calDlg.addEventListener('click', ev => { if (ev.target === calDlg) calDlg.close(); });
// El segundo toque de un doble toque no pulsa lo que queda debajo
calDlg.addEventListener('close', () => { [sanFicha, sanDlg].filter(d => d.open).forEach(sanEspera); });
