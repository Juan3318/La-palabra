/* recuerdos.js — Tarjetas de los eventos en la portada y avisos de los próximos días.
   Cada tipo tiene su tarjeta: el aniversario de un ser querido (cruz con luz y oración por los
   difuntos), el cumpleaños, el santo, la boda y otras celebraciones, con un botón de WhatsApp.
   Unos días antes, un aviso (en un aniversario, para encargar una misa).
   Los eventos vienen de eventos.js y se guardan solo en cada móvil.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const DIAS_AVISO = 7;          // días de antelación del aviso de un aniversario
const DIAS_AVISO_CUMPLE = 2;   // y de un cumpleaños

/* Vuelve a dibujar el día que se está viendo (tras llegar datos que antes no estaban) */
function repintarDia() {
  const day = diaVisto();
  if (!day) return;
  const mass = day.masses[state.mass] || day.masses[0];
  renderHome(day, mass); renderReader(day, mass); renderRead(day, mass); updateWa();
  if ($('#more').open) renderCal();
}

/* Onomásticas: fecha fija (MM-DD) o fiesta móvil, a tantos días del domingo de Pascua (cálculo gregoriano de Meeus).
   La Santísima Trinidad es el domingo después de Pentecostés, y el Rocío, el lunes de Pentecostés. */
const MOVILES = { trinidad: { dias: 56, nombre: 'Santísima Trinidad' }, rocio: { dias: 50, nombre: 'lunes de Pentecostés' } };
function pascua(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
function fechaOnom(o, y) {
  if (!Object.keys(MOVILES).includes(o.movil)) return o.fecha;
  const p = pascua(y), t = new Date(p.getFullYear(), p.getMonth(), p.getDate() + MOVILES[o.movil].dias);
  return `${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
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
  aniv: ['cruz', '<circle cx="32" cy="24" r="16" fill="#fbecc9" opacity=".35"/><path d="M32 10v44M20 24h24" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'],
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

/* Botón de WhatsApp de las tarjetas */
function botonWa(texto, etiqueta) {
  const wa = elx('a', 'rc-wa'); wa.target = '_blank'; wa.rel = 'noopener';
  wa.href = 'https://wa.me/?text=' + encodeURIComponent(texto);
  wa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg><span></span>';
  wa.querySelector('span').textContent = etiqueta;
  return wa;
}

/* Tarjeta de recuerdo (aniversario) para la portada y para «Texto seguido» */
function recuerdoBloque(a) {
  const box = elx('div', 'recuerdo');
  const top = elx('div', 'rc-top'); top.append(iconoEvento('aniv', 56));
  box.append(top, elx('small', null, 'Hoy recordamos a'), elx('b', null, mayus(a.nombre)));
  box.append(elx('p', 'rc-fecha', `Nos dejó un ${diaMes(a.fecha)}`));
  if (a.texto) box.append(elx('p', 'rc-texto', a.texto));   // unas palabras propias, si las hay
  box.append(elx('p', 'rc-oracion', `«${oracion(a)}»`));
  box.append(botonWa(textoWhatsApp(a), 'Enviar a la familia'));
  return box;
}

/* Tarjeta de cumpleaños */
const bendicion = 'Que Dios te bendiga y te acompañe siempre.';
/* Cada persona tiene su propio texto; si falta, se usa una bendición general */
const dedicatoriaDe = c => c.texto || `${bendicion} ¡Muchas felicidades!`;
function cumpleBloque(c) {
  const box = elx('div', 'cumple');
  const top = elx('div', 'cu-top'); top.append(iconoEvento('cumple', 56)); box.append(top);   // sin fotos: cada celebración con su icono
  box.append(elx('small', null, 'Hoy es el cumpleaños de'), elx('b', null, c.nombre));
  box.append(elx('p', 'cu-texto', dedicatoriaDe(c)));
  box.append(botonWa(`¡Feliz cumpleaños, ${c.nombre}! ${dedicatoriaDe(c)}`, 'Felicitar por WhatsApp'));
  return box;
}

/* Tarjeta del santo de alguien */
const santoCorto = o => (o.santo || '').replace(/,.*$/, '');
function onomBloque(o) {
  const box = elx('div', 'onom');
  const top = elx('div', 'cu-top'); top.append(iconoEvento('santo', 56));
  box.append(top, elx('small', null, 'Hoy es el santo de'), elx('b', null, mayus(o.nombre)));
  if (o.santo) box.append(elx('p', 'on-santo', mayus(o.santo)));
  const deseo = o.texto || (o.santo ? `Que ${santoCorto(o)} interceda por ti y te acompañe siempre. ¡Felicidades!` : `${bendicion} ¡Felicidades!`);
  box.append(elx('p', 'cu-texto', deseo));
  box.append(botonWa(`¡Feliz santo, ${o.nombre}! ${o.santo ? `Hoy es ${santoCorto(o)}. ` : ''}${deseo}`, 'Felicitar por WhatsApp'));
  return box;
}

/* Tarjeta de un aniversario de boda o de otra celebración */
const CELEBRA = {
  boda: { titulo: 'Hoy celebran su boda', texto: 'Que el Señor siga bendiciendo vuestro amor.', wa: (e, t) => `¡Feliz aniversario de boda, ${e.nombre}! ${t}` },
  otra: { titulo: 'Hoy celebramos', texto: 'Damos gracias a Dios por este día.', wa: (e, t) => `Hoy celebramos: ${e.nombre}. ${t}` },
};
function celebraBloque(e) {
  const c = CELEBRA[e.tipo], box = elx('div', 'celebra ' + e.tipo), t = e.texto || c.texto;
  const top = elx('div', 'cu-top'); top.append(iconoEvento(e.tipo, 56));
  box.append(top, elx('small', null, c.titulo), elx('b', null, mayus(e.nombre)), elx('p', 'cu-texto', t));
  box.append(botonWa(c.wa(e, t), 'Felicitar por WhatsApp'));
  return box;
}
/* «Rezar por Ana» (Juan, 27 dic): una oración breve y la palabra del día. Los textos los aprobó Juan (A43).
   El aniversario de un difunto no lo lleva: su tarjeta ya es una oración. */
const REZAR_POR = {
  cumple: { boton: e => `Rezar por ${e.nombre}`, titulo: e => `Por ${e.nombre}, en su cumpleaños`,
    texto: e => `Gracias, Señor, por la vida de ${e.nombre}. Acompaña cada paso de su nuevo año y que nunca le falte tu alegría.` },
  santo: { boton: e => `Rezar por ${e.nombre}`, titulo: e => `Por ${e.nombre}, en su santo`,
    // Solo se nombra a quien es santo o santa: «Santísima Trinidad» o «Nuestra Señora» no encajan en la frase.
    texto: e => `Gracias, Señor, por ${e.nombre}. ` + (/^(San|Santa|Santo) /.test(santoCorto(e)) && !/ y /.test(santoCorto(e))
      ? `Que ${santoCorto(e)}, cuyo nombre lleva, interceda por su vida y le acerque siempre a ti.` : 'Cuida su vida y acércale siempre a ti.') },
  boda: { boton: e => `Rezar por ${e.nombre}`, titulo: e => `Por ${e.nombre}, en su aniversario`,
    texto: e => `Gracias, Señor, por el amor de ${e.nombre}. Renueva hoy su sí y sé tú el descanso de su casa.` },
  otra: { boton: () => 'Rezar por este día', titulo: e => mayus(e.nombre),
    texto: () => 'Gracias, Señor, por este día. Quédate con nosotros y con quienes hoy celebran.' },
};
function abrirRezarPor(e, palabra) {
  const r = REZAR_POR[e.tipo];
  $('#rezarPorT').textContent = r.titulo(e); $('#rezarPorTxt').textContent = r.texto(e);
  $('#rezarPorPal').hidden = !palabra.frase;
  $('#rezarPorFrase').textContent = palabra.frase ? `«${palabra.frase}»` : ''; $('#rezarPorCita').textContent = palabra.cita || '';
  $('#rezarPor').showModal(); $('#rezarPorT').focus({ preventScroll: true });
}
// palabra: función que da la frase del día que se está viendo. Sin ella (vista previa al crear un evento) no hay botón.
function tarjetaEvento(e, palabra = null) {
  const box = tarjetaDe(e);
  if (!palabra || !REZAR_POR[e.tipo]) return box;
  const b = elx('button', 'btn ev-rezar', REZAR_POR[e.tipo].boton(e)); b.type = 'button';
  b.addEventListener('click', () => abrirRezarPor(e, palabra()));
  box.querySelector('.rc-wa').before(b);
  return box;
}
function tarjetaDe(e) {
  return e.tipo === 'aniv' ? recuerdoBloque(e) : e.tipo === 'cumple' ? cumpleBloque(e) : e.tipo === 'santo' ? onomBloque(e) : celebraBloque(e);
}

/* Títulos y frases cortas de cada tipo, para avisos, calendario y WhatsApp */
function tituloEvento(e) {
  return e.tipo === 'aniv' ? `Aniversario ${deN(e.nombre)}` : e.tipo === 'cumple' ? `Cumpleaños ${deN(e.nombre)}`
    : e.tipo === 'santo' ? `Santo ${deN(e.nombre)}` : e.tipo === 'boda' ? `Aniversario de boda ${deN(e.nombre)}` : mayus(e.nombre);
}
function lineaCompartir(e) {
  return e.tipo === 'aniv' ? `Hoy recordamos ${aN(e.nombre)}` : e.tipo === 'cumple' ? `Hoy es el cumpleaños de ${e.nombre}`
    : e.tipo === 'santo' ? `Hoy es el santo ${deN(e.nombre)}` : e.tipo === 'boda' ? `Hoy es el aniversario de boda ${deN(e.nombre)}` : `Hoy celebramos: ${e.nombre}`;
}

/* Avisos de los próximos días (solo en la portada del día de hoy) */
function diasHastaEvento(e) {
  const t = parseISO(todayISO()), y = t.getFullYear();
  for (const yy of [y, y + 1]) {
    const [m, d] = fechaEvento(e, yy).split('-').map(Number), f = new Date(yy, m - 1, d);
    if (f >= t) return { dias: Math.round((f - t) / 864e5), d, m, y: yy };
  }
}
function proximosAvisos() {
  const out = [];
  for (const e of todosLosEventos()) {
    const p = diasHastaEvento(e), max = e.tipo === 'aniv' ? DIAS_AVISO : DIAS_AVISO_CUMPLE;
    if (p.dias >= 1 && p.dias <= max) out.push({ e, ...p });
  }
  return out.sort((x, y) => x.dias - y.dias || ordenTipo(x.e, y.e));
}
const cuando = n => n === 1 ? 'mañana' : n === 2 ? 'pasado mañana' : `dentro de ${n} días`;
const CLASE_AVISO = { aniv: '', cumple: ' cu-aviso', santo: ' on-aviso', boda: ' bo-aviso', otra: ' ot-aviso' };
function subAviso(e, fe) {
  if (e.tipo === 'aniv') return `${fe}. Buen momento para encargar una misa por ${e.ella ? 'ella' : 'él'}.`;
  if (e.tipo === 'santo' && e.santo) return `${fe}, ${santoCorto(e)}. ¡Que no se os pase felicitar!`;
  return e.tipo === 'otra' ? `${fe}.` : `${fe}. ¡Que no se os pase felicitar!`;
}
/* Bloque compacto «Próximos días» al final de la portada: una línea por aviso, con su icono.
   Al tocarla se abre ese día (o su ficha en el calendario si aún no tiene lecturas). */
function proximosBloque(lista) {
  if (!lista.length) return null;
  const box = elx('div', 'proximos'); box.append(elx('h4', null, 'Próximos días'));
  const ul = elx('ul');
  for (const p of lista) {
    const li = elx('li', 'rc-aviso' + CLASE_AVISO[p.e.tipo]), btn = elx('button');
    btn.append(avatarEvento(p.e.tipo));
    const t = elx('span', 'px-txt');
    t.append(elx('b', null, `${mayus(cuando(p.dias))} · ${tituloEvento(p.e)}`), elx('small', null, subAviso(p.e, `${p.d} de ${MESES[p.m - 1]}`)));
    btn.append(t);
    const iso = `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
    btn.addEventListener('click', () => { if (hasDay(iso)) goDay(iso); else { cal.key = iso.slice(0, 7); cal.sel = iso; abrirCalendario(); } });
    li.append(btn); ul.append(li);
  }
  box.append(ul); return box;
}

/* Tarjeta «Hoy en nuestra diócesis»: solo en las fiestas grandes del propio de Getafe («grande»: true) */
function diocesisBloque(p) {
  const box = elx('div', 'recuerdo dio');
  const top = elx('div', 'rc-top'); top.append(iconoEvento('santo', 56));
  box.append(top, elx('small', null, 'Hoy en nuestra diócesis'), elx('b', null, p.nombre));
  if (p.subtitulo) box.append(elx('p', 'rc-fecha', p.subtitulo));
  if (p.lugar) { const l = elx('p', 'rc-fecha'); l.append(elx('span', null, p.lugar)); box.append(l); }
  if (p.frase) box.append(elx('p', 'rc-oracion', `«${p.frase}»`));
  const quien = /^Santa /.test(p.nombre) ? 'santa' : 'santo';
  const texto = [`Hoy celebramos a ${p.nombre}, ${quien} de nuestra diócesis de Getafe.`, p.wa, p.frase ? `Su lema: «${p.frase}»` : ''].filter(Boolean).join(' ');
  box.append(botonWa(texto, 'Compartir por WhatsApp'));
  box.append(elx('p', 'rc-nota', 'La misa de hoy puede tener lecturas propias de la fiesta, distintas de las que trae la app.'));
  return box;
}
