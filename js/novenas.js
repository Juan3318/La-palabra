/* Novenas, parte 1 (24 dic 2026): la novena del calendario, rezada a solas desde Hoy.
   Solo aparecen las que el párroco ha revisado («revisado»: true en data/novenas/<id>.json).
   Lo rezado se guarda solo en este móvil (pl-novenas). Nunca se señala un día sin rezar: no hay
   puntos ni huecos, solo «Día 3 de 9», y se pueden rezar los días pasados. Usa la capa de orar.js. */
const nv = { textos: {} };
// Se guarda la lectura en curso: si Hoy se dibuja dos veces seguidas, las dos esperan a la misma respuesta.
function nvTextos(id) {
  if (!(id in nv.textos)) nv.textos[id] = (async () => {
    try {
      const r = await fetch(`data/novenas/${id}.json`);
      if (r.ok) { const d = await r.json(); if (d && d.revisado === true && Array.isArray(d.dias) && d.dias.length === 9) return d; }
    } catch {}
    return null;
  })();
  return nv.textos[id];
}
// Una novena por una intención se reza en cualquier fecha: si sus textos hablan de la fiesta, trae otros en «libre».
function nvLibre(t, cual = 'libre') {
  if (!t || !t[cual]) return t;
  const { dias = {}, ...resto } = t[cual];
  return { ...t, ...resto, dias: t.dias.map((d, i) => dias[i + 1] ? { ...d, linea: dias[i + 1] } : d) };
}
// Y si se quitó y se sigue a solas, lo que decía «juntos» ya no es verdad: esas frases vienen en «solas» (T75).
const nvSolas = t => nvLibre(t, 'solas');
const nvRezadas = () => { const g = guardado('pl-novenas', {}); return g && typeof g === 'object' && !Array.isArray(g) ? g : {}; };
const nvClave = n => `${n.id}-${n.desde.slice(0, 4)}`;
const nvHechos = n => { const l = nvRezadas()[nvClave(n)]; return Array.isArray(l) ? l : []; };
const nvFecha = iso => new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

/* La línea dentro de «Orar», en Hoy: desde la víspera hasta el último día. Puede haber dos novenas a la vez. */
function nvLineaHoy(box) {
  const hoy = novenasDeHoy(todayISO());
  if (!hoy.length) return;
  const caja = elx('div', 'orar-novenas'); box.append(caja);
  hoy.forEach(async n => { const t = await nvTextos(n.id); if (t && caja.isConnected) caja.append(filaNovena(n, t)); });
}
function filaNovena(n, t) {
  const b = elx('button', 'orar-novena'), hecho = nvHechos(n).includes(n.dia);
  const ic = elx('span', 'orar-novena-i', '🕯️'), fl = elx('span', 'orar-rosario-flecha', '›');
  ic.setAttribute('aria-hidden', 'true'); fl.setAttribute('aria-hidden', 'true');
  const tx = elx('span');
  tx.append(elx('b', null, t.nombre), elx('small', null, n.dia === 0 ? 'Empieza mañana' : hecho ? `Día ${n.dia} rezado · gracias` : `Día ${n.dia} de 9 · 10 min`));
  b.append(ic, tx, fl);
  b.addEventListener('click', () => abrirNovena(n, t));
  return b;
}

async function abrirNovena(n, t, dia = n.dia) {
  Object.assign(orar, { min: 10, noche: false, rosario: null, novena: { n, t, dia }, iso: todayISO(), i: 0, t0: Date.now() });
  orar.pasos = n.dia === 0 ? ['n-vispera'] : ['n-dia', 'n-fin'];
  contar('novena');
  abrirCapa();
  try { history.pushState({ orar: 1 }, ''); } catch {}
  pedirLuz();
  clearInterval(orar.tick); orar.tick = setInterval(vela, 1000);
  paso(0);
}
function nvPlegable(c, titulo, texto) {
  const d = elx('details', 'rs-texto'); d.open = guardado('pl-novena-texto', false);
  d.append(elx('summary', null, titulo));
  texto.split('\n\n').forEach(p => d.append(elx('p', null, p)));
  d.addEventListener('toggle', () => guardar('pl-novena-texto', d.open));
  c.append(d);
}

// Lo rezado de un día, solo en este móvil. La clave es la de la novena: «navidad-2026» o «int-9».
function nvGuardarRezado(clave, dia) {
  const r = nvRezadas(), l = Array.isArray(r[clave]) ? r[clave] : [];
  if (!l.includes(dia)) { r[clave] = [...l, dia].sort((a, b) => a - b); guardar('pl-novenas', r); }
}
// El rezo de un día: también lo usa La capilla (capilla-novenas.js), con las intenciones de la familia.
function nvDiaContenido(c, tx, dia, intenciones, nivel = 'h3', titulo = 'Rezamos por', sinNada = '') {
  const d = tx.dias[dia - 1], t = (tag, cls, txt) => { const e = elx(tag, cls, txt); c.append(e); return e; };
  t('p', 'nv-tema', d.tema);
  nvPlegable(c, 'Oración para empezar', tx.inicio);
  const q = t('blockquote', 'rs-ev nv-cita'); q.append(elx('p', null, `«${d.cita}»`), elx('cite', null, d.ref));
  t('p', 'nv-linea', d.linea);
  if (intenciones && intenciones.length) {
    const f = t('div', 'ov-tema nv-fam'); f.append(elx(nivel, 'k', titulo));
    const ul = elx('ul'); intenciones.forEach(x => ul.append(elx('li', null, `«${x}»`))); f.append(ul);
  } else if (sinNada) t('div', 'ov-tema').append(elx(nivel, 'k', titulo), elx('p', null, sinNada));   // sin comillas: no son palabras de nadie
  const tu = t('div', 'ov-tema'); tu.append(elx(nivel, 'k', 'Lo tuyo'), elx('p', null, 'En silencio, pon en manos de Dios lo que llevas hoy.'));
  nvPlegable(c, 'Padre nuestro · Ave María · Gloria', [ORACIONES.padrenuestro, ORACIONES.avemaria, ORACIONES.gloria].join('\n\n'));
  t('p', 'nv-final', tx.final);
}
async function nvConFamilia(n) {
  const espera = history.state && history.state.orar ? new Promise(ok => addEventListener('popstate', ok, { once: true })) : null;
  cerrarOrar();
  if (espera) await espera;
  await abrirCapilla();
  capIr('novena', { clave: nvClave(n) });
}

/* Lo llama paso() de orar.js para los pasos de la novena */
function pasoNovena(p, c, sig) {
  const N = orar.novena, { n, t: tx } = N, t = (tag, cls, txt) => { const e = elx(tag, cls, txt); c.append(e); return e; };
  if (p === 'n-vispera') {
    $('#ovPaso').textContent = tx.nombre;
    t('h2', 'ov-preg', tx.nombre);
    t('p', 'ov-mute izq', tx.proposito);
    t('p', 'nv-cuando', `Empieza mañana, ${nvFecha(n.desde)}, y dura nueve días.`);
    t('p', 'ov-mute izq peq', 'Cada día son unos diez minutos. La encontrarás aquí, en Hoy.');
    const bs = t('div', 'ov-btns'), v = elx('button', 'ov-prim', 'Volver a Hoy'); v.addEventListener('click', () => cerrarOrar()); bs.append(v);
    if (typeof rosarioEnCapilla === 'function' && rosarioEnCapilla()) {   // quien está en La capilla puede unirse ya, con la familia
      const u = elx('button', 'ov-sec', 'Unirme con la familia'); u.type = 'button'; u.addEventListener('click', () => nvConFamilia(n)); bs.append(u);
    }
    sig.hidden = true;
  } else if (p === 'n-dia' && !N.como && typeof rosarioEnCapilla === 'function' && rosarioEnCapilla()) {
    // Quien está en La capilla elige: a solas, aquí, o con la familia, en La capilla (como el Rosario, RU-10).
    $('#ovPaso').textContent = tx.nombre;
    t('h2', 'ov-preg', '¿Cómo quieres rezar la novena hoy?');
    t('p', 'ov-mute izq', `Día ${N.dia} de 9.`);
    const box = t('div', 'rs-como');
    const op = (ico, tit, sub, fn) => {
      const b = elx('button'); b.type = 'button';
      const i = elx('span', 'rs-como-i', ico); i.setAttribute('aria-hidden', 'true');
      b.append(i, elx('b', null, tit), elx('small', null, sub)); b.addEventListener('click', fn); box.append(b);
    };
    op('🙏', 'Rezarla yo', 'A tu ritmo, en este momento', () => { N.como = 'yo'; paso(0); });
    op('🕯️', 'Rezarla con la familia', 'Juntos, en La capilla', () => nvConFamilia(n));   // la vela, como en el Rosario
    sig.hidden = true;
  } else if (p === 'n-dia') {
    $('#ovPaso').textContent = `Día ${N.dia} de 9`;
    t('h2', 'ov-preg', tx.nombre);
    nvDiaContenido(c, tx, N.dia);
    // Los días pasados, sin marcar cuáles se rezaron: no hay huecos que señalen lo que falta.
    if (n.dia > 1) {
      t('h3', 'k nv-otros-t', 'Otro día de la novena');
      const g = t('div', 'ov-chips nv-otros'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Otro día de la novena');
      for (let k = 1; k <= n.dia; k++) {
        if (k === N.dia) continue;
        const b = elx('button', null, `Día ${k}`); b.type = 'button';
        b.addEventListener('click', () => { N.dia = k; N.como = 'yo'; paso(0); c.scrollTop = 0; });
        g.append(b);
      }
    }
    sig.textContent = `Amén · Día ${N.dia} rezado`;
  } else if (p === 'n-fin') {
    nvGuardarRezado(nvClave(n), N.dia);
    $('#ovPaso').textContent = '';
    const f = t('div', 'nv-fin');
    const ic = elx('div', 'rs-fin-i', '🕯️'); ic.setAttribute('aria-hidden', 'true');
    f.append(ic, elx('h2', null, `Día ${N.dia} rezado`));
    f.append(elx('p', null, N.dia < n.dia ? `Hoy toca el día ${n.dia}.` : n.dia < 9 ? `Mañana, el día ${n.dia + 1}.` : 'Has rezado la novena. Mañana es la fiesta.'));
    const bs = t('div', 'ov-btns'), v = elx('button', 'ov-prim', 'Volver a Hoy'); v.addEventListener('click', () => cerrarOrar()); bs.append(v);
    sig.hidden = true;
  }
}
