/* santoral.js — Santo del día: nombre, imagen y biografía breve.
   Los datos están en data/santoral/MM.json (uno por mes, válido para todos los años)
   y las imágenes en data/santoral/img/. Se descargan al necesitarlas y el service worker
   las guarda para poder verlas sin conexión.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const santoral = { meses: {}, fallo: {} };

/* Devuelve el santo de una fecha (AAAA-MM-DD) si su mes ya está cargado; si no, lo pide y repinta al llegar */
function getSanto(iso) {
  const [, m, d] = iso.split('-');
  if (!(m in santoral.meses)) { cargarSantoral(m); return null; }
  const mes = santoral.meses[m];               // 'cargando' mientras se descarga
  return (mes && typeof mes === 'object' && mes.santos[d]) || null;
}

async function cargarSantoral(m) {
  if (santoral.meses[m] === 'cargando' || Date.now() - (santoral.fallo[m] || 0) < 60e3) return;
  santoral.meses[m] = 'cargando';
  try {
    const r = await fetch(`data/santoral/${m}.json`);
    santoral.meses[m] = r.ok ? await r.json() : null;   // null: ese mes aún no tiene santoral
  } catch {
    delete santoral.meses[m]; santoral.fallo[m] = Date.now();  // sin conexión: se reintenta más tarde
    return;
  }
  if ($('#more').open) renderCal();
  if (santoral.meses[m] && state.date && state.date.slice(5, 7) === m) {
    const day = allDays().find(d => d.date === state.date);
    if (day) { const mass = day.masses[state.mass] || day.masses[0]; renderHome(day, mass); renderReader(day, mass); renderRead(day, mass); updateWa(); }
    // Descarga por adelantado las imágenes de los próximos días, para tenerlas sin conexión
    const hoy = Number(state.date.slice(8, 10));
    Object.entries(santoral.meses[m].santos).filter(([d]) => Number(d) >= hoy && Number(d) < hoy + 7)
      .forEach(([, s]) => { if (s.imagen) fetch(santoImg(s)).catch(() => {}); });
  }
}
const santoImg = s => `data/santoral/img/${s.imagen}`;

/* Fila de la portada: miniatura + «Santo del día» + nombre; lleva a la tarjeta del santo */
function santoFila(s, irA) {
  const b = elx('button', 'rsanto');
  if (s.imagen) { const im = elx('img'); im.src = santoImg(s); im.alt = ''; im.loading = 'lazy'; b.append(im); }
  else b.append(elx('span', 'rsanto-ph', '✠'));   // sin imagen: círculo con el color litúrgico, nunca un hueco
  const t = elx('span'); t.append(elx('small', null, 'Santo del día'), elx('b', null, s.nombre)); b.append(t);
  b.addEventListener('click', () => openReader(irA));
  return b;
}

/* Contenido completo: imagen, nombre, quién fue, biografía y crédito de la imagen */
function santoContenido(s, conTitulo) {
  const sec = elx('section', 'santo');
  if (conTitulo) { const hd = elx('div', 'shead'); hd.append(elx('h2', null, 'Santo del día')); sec.append(hd); }
  if (s.imagen) {
    const f = elx('figure', 'santo-fig'); const im = elx('img'); im.src = santoImg(s); im.alt = s.nombre; im.loading = 'lazy';
    f.append(im); sec.append(f);
  }
  sec.append(elx('h3', null, s.nombre));
  if (s.subtitulo) sec.append(elx('p', 'ref', s.subtitulo));
  String(s.bio || '').split(/\n\n+/).forEach(p => sec.append(elx('p', null, p)));
  if (s.credito) sec.append(elx('p', 'santo-cred', s.credito));
  return sec;
}
