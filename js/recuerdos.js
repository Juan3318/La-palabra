/* recuerdos.js — Aniversarios de la familia.
   En el aniversario de un ser querido, la portada muestra una tarjeta de recuerdo con su foto,
   una vela encendida, los años transcurridos, una oración por los difuntos y un botón para
   enviarlo a la familia por WhatsApp. Unos días antes aparece un aviso para encargar una misa.
   Los datos están en data/familia/aniversarios.json (sin apellidos: esta web es pública).
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const recuerdos = { lista: null };
const DIAS_AVISO = 7;   // días de antelación del aviso

async function cargarRecuerdos() {
  try { const r = await fetch('data/familia/aniversarios.json'); recuerdos.lista = r.ok ? (await r.json()).aniversarios || [] : []; }
  catch { recuerdos.lista = recuerdos.lista || []; }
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
const mayus = t => t[0].toUpperCase() + t.slice(1);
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

/* Aviso unos días antes (solo en la portada del día de hoy) */
function proximoRecuerdo() {
  const t = parseISO(todayISO());
  for (const a of recuerdos.lista || []) {
    const [m, d] = a.fecha.split('-').map(Number);
    let f = new Date(t.getFullYear(), m - 1, d); if (f < t) f = new Date(t.getFullYear() + 1, m - 1, d);
    const dias = Math.round((f - t) / 864e5);
    if (dias >= 1 && dias <= DIAS_AVISO) return { a, dias, d, m };
  }
  return null;
}
function avisoBloque(p) {
  const t = `El ${p.d} de ${MESES[p.m - 1]} es el aniversario de ${p.a.nombre} (${p.dias === 1 ? 'mañana' : 'faltan ' + p.dias + ' días'}). Buen momento para encargar una misa por ${p.a.ella ? 'ella' : 'él'}.`;
  return elx('p', 'rc-aviso', t);
}
