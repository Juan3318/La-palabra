/* recuerdos.js — Aniversarios de la familia.
   En el aniversario de un ser querido, la portada muestra una tarjeta de recuerdo con su foto,
   una vela encendida, los años transcurridos, una oración por los difuntos y un botón para
   enviarlo a la familia por WhatsApp. Unos días antes aparece un aviso para encargar una misa.
   Los datos están en data/familia/aniversarios.json (sin apellidos: esta web es pública).
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const recuerdos = { lista: null, cumple: [] };
const DIAS_AVISO = 7;          // días de antelación del aviso de un aniversario
const DIAS_AVISO_CUMPLE = 2;   // y de un cumpleaños

async function cargarRecuerdos() {
  const leer = async (f, campo) => { try { const r = await fetch(`data/familia/${f}`); return r.ok ? (await r.json())[campo] || [] : []; } catch { return null; } };
  const [an, cu] = await Promise.all([leer('aniversarios.json', 'aniversarios'), leer('cumpleanos.json', 'cumpleanos')]);
  recuerdos.lista = an || recuerdos.lista || []; recuerdos.cumple = cu || recuerdos.cumple || [];
  repintarDia();
}
/* Vuelve a dibujar el día que se está viendo (tras llegar datos que antes no estaban) */
function repintarDia() {
  const day = state.date && allDays().find(d => d.date === state.date);
  if (!day) return;
  const mass = day.masses[state.mass] || day.masses[0];
  renderReader(day, mass); renderRead(day, mass); updateWa();
  if ($('#more').open) renderCal();
}

const recuerdoDe = iso => (recuerdos.lista || []).find(a => a.fecha === iso.slice(5)) || null;
const cumplesDe = iso => (recuerdos.cumple || []).filter(c => c.fecha === iso.slice(5));
const mayus = t => t[0].toUpperCase() + t.slice(1);
/* «de» y «a» delante del nombre: «del abuelo Nicolás», «al abuelo Antonio», «de la abuela Tere» */
const deN = n => /^el /i.test(n) ? 'del ' + n.slice(3) : 'de ' + n;
const aN = n => /^el /i.test(n) ? 'al ' + n.slice(3) : 'a ' + n;
const aniosDe = (a, iso) => Number(iso.slice(0, 4)) - a.anio;
const fechaDe = a => { const [m, d] = a.fecha.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a.anio}`; };
const haceAnios = n => n === 1 ? 'Hace 1 año' : `Hace ${n} años`;
const oracion = a => `Dale, Señor, el descanso eterno, y brille para ${a.ella ? 'ella' : 'él'} la luz perpetua. Descanse en paz. Amén.`;
function textoWhatsApp(a, iso) {
  const n = aniosDe(a, iso);
  return `Hoy hace ${n === 1 ? '1 año' : n + ' años'} que nos dejó ${a.nombre}. Recordémosl${a.ella ? 'a' : 'o'} en nuestra oración:\n\n«${oracion(a)}»`;
}

/* Tarjeta de recuerdo para la portada y para «Texto seguido» */
function recuerdoBloque(a, iso) {
  const box = elx('div', 'recuerdo');
  const top = elx('div', 'rc-top');
  if (a.foto) { const im = elx('img', 'rc-foto'); im.src = `data/familia/${a.foto}`; im.alt = mayus(a.nombre); top.append(im); }
  const vela = elx('div', 'vela'); vela.setAttribute('aria-hidden', 'true'); vela.append(elx('i', 'llama')); top.append(vela);
  box.append(top, elx('small', null, 'Hoy recordamos a'), elx('b', null, mayus(a.nombre)));
  const fe = elx('p', 'rc-fecha', `Nos dejó el ${fechaDe(a)}`); fe.append(elx('span', null, haceAnios(aniosDe(a, iso)))); box.append(fe);
  box.append(elx('p', 'rc-oracion', `«${oracion(a)}»`));
  const wa = elx('a', 'rc-wa'); wa.target = '_blank'; wa.rel = 'noopener';
  wa.href = 'https://wa.me/?text=' + encodeURIComponent(textoWhatsApp(a, iso));
  wa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg><span></span>';
  wa.querySelector('span').textContent = 'Enviar a la familia';
  box.append(wa);
  return box;
}

/* Tarjeta de cumpleaños para la portada */
const bendicion = 'Que Dios te bendiga y te acompañe siempre.';
function cumpleBloque(c) {
  const box = elx('div', 'cumple');
  if (c.foto) {   // con foto: su cara en un círculo y la tarta pequeña al lado
    const top = elx('div', 'cu-top'); const im = elx('img', 'cu-foto'); im.src = `data/familia/${c.foto}`; im.alt = c.nombre;
    top.append(im, elx('span', 'cu-tarta')); box.append(top);
  } else box.append(elx('span', 'cu-tarta'));
  box.append(elx('small', null, 'Hoy es el cumpleaños de'), elx('b', null, c.nombre));
  box.append(elx('p', 'cu-texto', c.mascota ? '¡Muchas felicidades al mejor amigo de la casa!' : `${bendicion} ¡Muchas felicidades!`));
  const wa = elx('a', 'rc-wa'); wa.target = '_blank'; wa.rel = 'noopener';
  wa.href = 'https://wa.me/?text=' + encodeURIComponent(c.mascota ? `¡Hoy es el cumpleaños de ${c.nombre}! Muchas felicidades al mejor amigo de la casa.` : `¡Feliz cumpleaños, ${c.nombre}! ${bendicion}`);
  wa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg><span></span>';
  wa.querySelector('span').textContent = 'Felicitar por WhatsApp';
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
  return out.sort((x, y) => x.dias - y.dias);
}
const cuando = n => n === 1 ? 'mañana' : n === 2 ? 'pasado mañana' : `faltan ${n} días`;
function avisoBloque(p) {
  if (p.tipo === 'cumple') {
    const t = `${mayus(cuando(p.dias))} es el cumpleaños de ${p.c.nombre} (${p.d} de ${MESES[p.m - 1]}). ¡Que no se os pase!`;
    return elx('p', 'rc-aviso cu-aviso', t);
  }
  const t = `El ${p.d} de ${MESES[p.m - 1]} es el aniversario ${deN(p.a.nombre)} (${cuando(p.dias)}). Buen momento para encargar una misa por ${p.a.ella ? 'ella' : 'él'}.`;
  return elx('p', 'rc-aviso', t);
}
