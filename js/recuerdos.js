/* recuerdos.js — Aniversarios de la familia.
   En el aniversario de un ser querido, la portada muestra una tarjeta de recuerdo con
   una cruz con luz, una oración por los difuntos y un botón para
   enviarlo a la familia por WhatsApp. Unos días antes aparece un aviso para encargar una misa.
   Los datos están en data/familia/aniversarios.json (sin apellidos: esta web es pública).
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const recuerdos = { lista: null, cumple: [], onom: [] };
const DIAS_AVISO = 7;          // días de antelación del aviso de un aniversario
const DIAS_AVISO_CUMPLE = 2;   // y de un cumpleaños

async function cargarRecuerdos() {
  const leer = async (f, campo) => { try { const r = await fetch(`data/familia/${f}`); return r.ok ? (await r.json())[campo] || [] : []; } catch { return null; } };
  const [an, cu, on] = await Promise.all([leer('aniversarios.json', 'aniversarios'), leer('cumpleanos.json', 'cumpleanos'), leer('onomasticas.json', 'onomasticas')]);
  recuerdos.lista = an || recuerdos.lista || []; recuerdos.cumple = cu || recuerdos.cumple || []; recuerdos.onom = on || recuerdos.onom || [];
  repintarDia();
}
/* Vuelve a dibujar el día que se está viendo (tras llegar datos que antes no estaban) */
function repintarDia() {
  const day = state.date && allDays().find(d => d.date === state.date);
  if (!day) return;
  const mass = day.masses[state.mass] || day.masses[0];
  renderHome(day, mass); renderReader(day, mass); renderRead(day, mass); updateWa();
  if ($('#more').open) renderCal();
}

const recuerdoDe = iso => (recuerdos.lista || []).find(a => a.fecha === iso.slice(5)) || null;
const cumplesDe = iso => (recuerdos.cumple || []).filter(c => c.fecha === iso.slice(5));
/* Onomásticas: fecha fija (MM-DD) o fiesta móvil. La Santísima Trinidad es el domingo después
   de Pentecostés: 56 días después del domingo de Pascua (cálculo gregoriano de Meeus). */
function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
function fechaOnom(o, y) {
  if (o.movil !== 'trinidad') return o.fecha;
  const p = pascua(y), t = new Date(p.getFullYear(), p.getMonth(), p.getDate() + 56);
  return `${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
const onomasticasDe = iso => (recuerdos.onom || []).filter(o => fechaOnom(o, Number(iso.slice(0, 4))) === iso.slice(5));
const mayus = t => t[0].toUpperCase() + t.slice(1);
/* «de» y «a» delante del nombre: «del abuelo Ramón», «al abuelo Tomás», «de la abuela Carmen» */
const deN = n => /^el /i.test(n) ? 'del ' + n.slice(3) : 'de ' + n;
const aN = n => /^el /i.test(n) ? 'al ' + n.slice(3) : 'a ' + n;
/* Sin año en ningún sitio: solo el día y el mes («Nos dejó un 5 de enero») */
const diaMes = fecha => { const [m, d] = fecha.split('-').map(Number); return `${d} de ${MESES[m - 1]}`; };
const oracion = a => `Dale, Señor, el descanso eterno, y brille para ${a.ella ? 'ella' : 'él'} la luz perpetua. Descanse en paz. Amén.`;
function textoWhatsApp(a) {
  return `Hoy recordamos ${aN(a.nombre)}, que nos dejó un ${diaMes(a.fecha)}. Recordémosl${a.ella ? 'a' : 'o'} en nuestra oración:\n\n«${oracion(a)}»`;
}

/* Iconos de trazo fino, uno por tipo de evento. «currentColor» es el trazo principal:
   así el mismo icono se ve en la tarjeta oscura del recuerdo y en las claras. */
const ICONOS = {
  cumple: ['globos', '<ellipse cx="25" cy="22" rx="10" ry="12" fill="#f6d1dc" stroke="#c94f78" stroke-width="2.2"/><ellipse cx="40" cy="26" rx="9" ry="11" fill="#fbecc9" stroke="#c98a2b" stroke-width="2.2"/><path d="M25 34c0 6 4 10 7 20M40 37c0 6-4 10-8 17" fill="none" stroke="currentColor" stroke-width="1.8"/>'],
  santo: ['aureola', '<ellipse cx="32" cy="20" rx="16" ry="6" fill="none" stroke="#d4a63c" stroke-width="3"/><circle cx="32" cy="38" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M18 58c2-7 8-10 14-10s12 3 14 10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>'],
  aniv: ['cruz', '<circle cx="32" cy="24" r="16" fill="#fbecc9" opacity=".55"/><path d="M32 10v44M20 24h24" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'],
  boda: ['anillos', '<circle cx="25" cy="36" r="12" fill="none" stroke="#d4a63c" stroke-width="3"/><circle cx="39" cy="36" r="12" fill="none" stroke="currentColor" stroke-width="3"/><path d="M25 20l-3-5h6z" fill="#cfe3f2" stroke="#6b8aa8" stroke-width="1.5"/>'],
  otra: ['estrella', '<path d="M32 10l6 14 15 1-12 10 4 15-13-8-13 8 4-15-12-10 15-1z" fill="#efe7fb" stroke="#7a5af5" stroke-width="2.3" stroke-linejoin="round"/>'],
};
ICONOS.onom = ICONOS.santo;   // nombre antiguo del santo
function iconoEvento(tipo, px = 24) {
  const [nombre, dibujo] = ICONOS[tipo] || ICONOS.otra;
  const t = document.createElement('template');
  t.innerHTML = `<svg class="ev-ico ev-${nombre}" width="${px}" height="${px}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${dibujo}</svg>`;
  return t.content.firstChild;
}

/* Tarjeta de recuerdo para la portada y para «Texto seguido» */
function recuerdoBloque(a, iso) {
  const box = elx('div', 'recuerdo');
  const top = elx('div', 'rc-top'); top.append(iconoEvento('aniv', 56));
  box.append(top, elx('small', null, 'Hoy recordamos a'), elx('b', null, mayus(a.nombre)));
  box.append(elx('p', 'rc-fecha', `Nos dejó un ${diaMes(a.fecha)}`));
  box.append(elx('p', 'rc-oracion', `«${oracion(a)}»`));
  const wa = elx('a', 'rc-wa'); wa.target = '_blank'; wa.rel = 'noopener';
  wa.href = 'https://wa.me/?text=' + encodeURIComponent(textoWhatsApp(a));
  wa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg><span></span>';
  wa.querySelector('span').textContent = 'Enviar a la familia';
  box.append(wa);
  return box;
}

/* Tarjeta de cumpleaños para la portada */
const bendicion = 'Que Dios te bendiga y te acompañe siempre.';
/* Cada persona tiene su propia dedicatoria; si falta, se usa una bendición general */
const dedicatoriaDe = c => c.dedicatoria || `${bendicion} ¡Muchas felicidades!`;
function cumpleBloque(c) {
  const box = elx('div', 'cumple');
  const top = elx('div', 'cu-top'); top.append(iconoEvento('cumple', 56)); box.append(top);   // sin fotos: cada celebración con su icono
  box.append(elx('small', null, 'Hoy es el cumpleaños de'), elx('b', null, c.nombre));
  box.append(elx('p', 'cu-texto', dedicatoriaDe(c)));
  const wa = elx('a', 'rc-wa'); wa.target = '_blank'; wa.rel = 'noopener';
  wa.href = 'https://wa.me/?text=' + encodeURIComponent(`¡Feliz cumpleaños, ${c.nombre}! ${dedicatoriaDe(c)}`);
  wa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg><span></span>';
  wa.querySelector('span').textContent = 'Felicitar por WhatsApp';
  box.append(wa);
  return box;
}

/* Tarjeta del santo de alguien de la familia: de felicitación si vive, de recuerdo si ya nos dejó */
const santoCorto = o => o.santo.replace(/,.*$/, '');
function onomBloque(o) {
  const vivo = !o.difunto, box = elx('div', vivo ? 'onom' : 'recuerdo onom-rc');
  const top = elx('div', vivo ? 'cu-top' : 'rc-top');
  top.append(iconoEvento(vivo ? 'santo' : 'aniv', 56));
  box.append(top, elx('small', null, 'Hoy es el santo de'), elx('b', null, mayus(o.nombre)));
  box.append(elx('p', 'on-santo', mayus(o.santo) + (o.porque ? `, por ${o.porque}` : '')));
  // Vivos: felicitación (o su dedicatoria propia). Difuntos: oración, como en el aniversario.
  const ruego = `«${mayus(santoCorto(o))}, ruega por ${o.ella ? 'ella' : 'él'}. ${oracion(o)}»`;
  const deseo = o.dedicatoria || `Que ${santoCorto(o)} interceda por ti y te acompañe siempre. ¡Felicidades!`;
  box.append(elx('p', vivo ? 'cu-texto' : 'rc-oracion', vivo ? deseo : ruego));
  const texto = vivo ? `¡Feliz santo, ${o.nombre}! Hoy es ${santoCorto(o)}. ${deseo}`
    : `Hoy es ${santoCorto(o)}, el santo ${deN(o.nombre)}. Recordémosl${o.ella ? 'a' : 'o'} en nuestra oración:\n\n${ruego}`;
  const wa = elx('a', 'rc-wa'); wa.target = '_blank'; wa.rel = 'noopener';
  wa.href = 'https://wa.me/?text=' + encodeURIComponent(texto);
  wa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg><span></span>';
  wa.querySelector('span').textContent = vivo ? 'Felicitar por WhatsApp' : 'Enviar a la familia';
  box.append(wa);
  return box;
}

/* Avisos de los próximos días (solo en la portada del día de hoy) */
function diasHasta(fecha) {
  const t = parseISO(todayISO()), [m, d] = fecha.split('-').map(Number);
  let f = new Date(t.getFullYear(), m - 1, d); if (f < t) f = new Date(t.getFullYear() + 1, m - 1, d);
  return { dias: Math.round((f - t) / 864e5), d, m };
}
function proximosAvisos() {
  const out = [];
  for (const a of recuerdos.lista || []) { const p = diasHasta(a.fecha); if (p.dias >= 1 && p.dias <= DIAS_AVISO) out.push({ tipo: 'aniv', a, ...p }); }
  for (const c of recuerdos.cumple || []) { const p = diasHasta(c.fecha); if (p.dias >= 1 && p.dias <= DIAS_AVISO_CUMPLE) out.push({ tipo: 'cumple', c, ...p }); }
  const y = Number(todayISO().slice(0, 4));
  for (const o of recuerdos.onom || []) {   // el santo, con el mismo aviso que un cumpleaños (la fiesta móvil, la de este año o la del siguiente)
    let p = diasHasta(fechaOnom(o, y)); if (o.movil && p.dias > 300) p = diasHasta(fechaOnom(o, y + 1));
    if (p.dias >= 1 && p.dias <= DIAS_AVISO_CUMPLE) out.push({ tipo: 'onom', o, ...p });
  }
  return out.sort((x, y) => x.dias - y.dias);
}
const cuando = n => n === 1 ? 'mañana' : n === 2 ? 'pasado mañana' : `dentro de ${n} días`;
/* Bloque compacto «Próximos días» al final de la portada: una línea por aviso, con miniatura.
   Al tocarla se abre ese día (o su ficha en el calendario si aún no tiene lecturas). */
function proximosBloque(lista) {
  if (!lista.length) return null;
  const box = elx('div', 'proximos'); box.append(elx('h4', null, 'Próximos días'));
  const ul = elx('ul');
  for (const p of lista) {
    const esCumple = p.tipo === 'cumple', esOnom = p.tipo === 'onom', per = esCumple ? p.c : esOnom ? p.o : p.a;
    const li = elx('li', 'rc-aviso' + (esCumple ? ' cu-aviso' : esOnom ? ' on-aviso' : '')), btn = elx('button');
    btn.append(avatarEvento(esOnom ? (per.difunto ? 'aniv' : 'onom') : esCumple ? 'cumple' : 'aniv'));
    const t = elx('span', 'px-txt'), fe = `${p.d} de ${MESES[p.m - 1]}`;
    t.append(elx('b', null, `${mayus(cuando(p.dias))} · ${esCumple ? 'Cumpleaños' : esOnom ? 'Santo' : 'Aniversario'} ${deN(per.nombre)}`));
    t.append(elx('small', null, esCumple ? `${fe}. ¡Que no se os pase felicitar!` : esOnom ? `${fe}, ${santoCorto(per)}.${per.difunto ? '' : ' ¡Que no se os pase felicitar!'}` : `${fe}. Buen momento para encargar una misa por ${per.ella ? 'ella' : 'él'}.`));
    btn.append(t);
    const y = Number(todayISO().slice(0, 4)) + (p.m < Number(todayISO().slice(5, 7)) ? 1 : 0);
    const iso = `${y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
    btn.addEventListener('click', () => { if (hasDay(iso)) goDay(iso); else { cal.key = iso.slice(0, 7); cal.sel = iso; renderCal(); more.showModal(); } });
    li.append(btn); ul.append(li);
  }
  box.append(ul); return box;
}
