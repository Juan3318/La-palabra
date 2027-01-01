/* santoral.js — Santo del día: nombre, imagen y biografía breve.
   Los datos están en data/santoral/MM.json (uno por mes, válido para todos los años)
   y las imágenes en data/santoral/img/. Se descargan al necesitarlas y el service worker
   las guarda para poder verlas sin conexión.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const santoral = { meses: {}, fallo: {} };

/* Propio de la diócesis de Getafe (data/santoral/getafe.json): un solo fichero para todo el año.
   Si ese día hay celebración diocesana, va por delante y el santo general queda en «general». */
const propio = { santos: null, cargando: false, fallo: 0 };
async function cargarPropio() {
  if (propio.cargando || Date.now() - propio.fallo < 60e3) return;
  propio.cargando = true;
  try {
    const r = await fetch('data/santoral/getafe.json');
    propio.santos = r.ok ? (await r.json()).santos || {} : {};
  } catch { propio.fallo = Date.now(); return; }                // sin conexión: se reintenta más tarde
  finally { propio.cargando = false; }
  if (state.date) repintarDia();
}
function getPropio(iso) {
  if (!propio.santos) { cargarPropio(); return null; }
  return propio.santos[iso.slice(5)] || null;
}

/* En las fiestas grandes de la diócesis, la misa puede llevar lecturas propias del santo,
   distintas de las del PDF de Madrid. La app no tiene esos textos: solo lo avisa. */
function avisoLecturas(iso) {
  const p = getPropio(iso);
  return p && p.grande ? `En nuestra diócesis, la misa de hoy puede tener lecturas propias de ${p.nombre}.` : null;
}

/* Santo de una fecha (AAAA-MM-DD): el diocesano si lo hay, con el general dentro; si no, el general.
   En las grandes fiestas (fiestas.js) la fiesta va delante y el santo queda en «general». Su ficha, si la
   tiene, está en el fichero del mes, en «fiestas»; si el santoral ya trae la fiesta ese día, vale la suya. */
function getSanto(iso) {
  const anun = anunciacionDe(Number(iso.slice(0, 4))), trasladada = !anun.endsWith('-03-25');
  // La Anunciación, cuando se traslada: su ficha es la del 25 de marzo. Ese día no se enseña otro santo.
  if (trasladada && iso === anun) {
    const a = santoGeneral(iso.slice(0, 4) + '-03-25'), otro = getPropio(iso) || santoGeneral(iso);
    if (a) return { ...a, fiesta: true, ...(otro ? { general: otro } : {}) };
  }
  const g = trasladada && iso.endsWith('-03-25') ? null : santoGeneral(iso), p = getPropio(iso), f = granFiesta(iso);
  if (f && g) {
    if (f.santoral.test(g.nombre)) return { ...g, fiesta: true, general: p };
    const fichas = santoral.meses[iso.slice(5, 7)].fiestas || {};
    return { nombre: f.nombre, ...fichas[f.id], fiesta: true, general: p || g };
  }
  return p ? { ...p, diocesano: true, general: g } : g;
}
const rotuloSanto = s => s.fiesta ? 'Hoy celebramos' : 'Santo del día';

/* Santo general de una fecha si su mes ya está cargado; si no, lo pide y repinta al llegar */
function santoGeneral(iso) {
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
  if (m === '03' && state.date && state.date === anunciacionDe(Number(state.date.slice(0, 4))) && state.date.slice(5, 7) !== m) repintarDia();
  if (santoral.meses[m] && state.date && state.date.slice(5, 7) === m) {
    const day = diaVisto();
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
  const t = elx('span'); t.append(elx('small', null, s.diocesano ? 'En nuestra diócesis' : rotuloSanto(s)), elx('b', null, s.nombre));
  if (s.general) t.append(elx('em', 'rsanto-tb', `También hoy: ${s.general.nombre}`));
  b.append(t);
  b.addEventListener('click', () => openReader(irA));
  return b;
}

/* Contenido completo: imagen, nombre, quién fue, biografía y crédito de la imagen.
   Un santo diocesano añade su lema, el enlace a la web de la diócesis y, plegado, el santo general. */
/* La invocación de siempre (A39). Solo para santos, beatos y la Virgen: en fiestas como la Navidad no sale */
function invocacionSanto(s) {
  const n = String(s.nombre || '').split(',')[0].trim();
  if (!/^(San|Santa|Santo|Santos|Santas|Beat[oa]s?|Nuestra Señora) /.test(n)) return '';
  return `${n}, ${/^(Santos|Santas|Beat[oa]s) | y compañer/.test(n) ? 'rogad' : 'ruega'} por nosotros.`;
}
function santoContenido(s, conTitulo) {
  const sec = elx('section', 'santo');
  if (conTitulo) { const hd = elx('div', 'shead'); hd.append(elx('h2', null, rotuloSanto(s))); sec.append(hd); }
  if (s.imagen) {
    const f = elx('figure', 'santo-fig'); const im = elx('img'); im.src = santoImg(s); im.alt = s.nombre; im.loading = 'lazy';
    f.append(im); sec.append(f);
  }
  if (s.diocesano) sec.append(elx('p', 'santo-dio', `${/^Santa /.test(s.nombre) ? 'Santa' : 'Santo'} de nuestra diócesis de Getafe`));
  sec.append(elx('h3', null, s.nombre));
  if (s.subtitulo) sec.append(elx('p', 'ref', s.subtitulo));
  String(s.bio || '').split(/\n\n+/).forEach(p => sec.append(elx('p', null, p)));
  if (s.frase) sec.append(elx('blockquote', 'santo-frase', `«${s.frase}»`));
  if (s.enlace) {
    const a = elx('a', 'santo-link', 'Su historia en la web de la diócesis ›');
    a.href = s.enlace; a.target = '_blank'; a.rel = 'noopener'; sec.append(a);
  }
  if (s.credito) sec.append(elx('p', 'santo-cred', s.credito));
  const inv = invocacionSanto(s); if (inv) sec.append(elx('p', 'santo-inv', inv));
  if (s.general) {
    const d = elx('details', 'santo-tb');
    d.append(elx('summary', null, `Hoy también se celebra a ${s.general.nombre}`));
    if (s.general.subtitulo) d.append(elx('p', 'ref', s.general.subtitulo));
    String(s.general.bio || '').split(/\n\n+/).forEach(p => d.append(elx('p', null, p)));
    sec.append(d);
  }
  return sec;
}
