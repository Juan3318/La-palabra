/* capilla-peticiones.js — La capilla por dentro, para quien ya forma parte (Fase 1B):
   portada con sus puertas, peticiones y acciones de gracias, velas, detalle y «Para ti».
   Usa lo común de capilla.js (api, capEl, capCabecera, pintarCapilla…). Todo texto que llega del
   servidor se pinta con textContent. Nada de esto se guarda en el móvil: sin conexión, se dice. */
'use strict';

/* ---------- navegación dentro de La capilla ----------
   Cada pantalla apila una entrada en el historial: el «atrás» del móvil vuelve a la anterior. */
const capNav = { pantalla: 'portada', datos: {}, n: 0 };
function capIr(pantalla, datos = {}) {
  capNav.pantalla = pantalla; capNav.datos = datos; capNav.n++;
  try { history.pushState({ capilla: 1, pantalla, datos, n: capNav.n }, ''); } catch {}
  capNav.foco = true;
  pintarCapilla(); scrollTo(0, 0);
}
// Llamada desde el popstate de capilla.js con el estado al que se ha vuelto.
function capVolverA(s) {
  capNav.pantalla = s.pantalla || 'portada'; capNav.datos = s.datos || {}; capNav.n = s.n || 0; capNav.foco = true;
  if (cap.vista === 'miembro') { pintarCapilla(); scrollTo(0, 0); }
}
const capAtras = () => history.back();

/* ---------- pequeñas piezas ---------- */
const CAP_FILTROS = [['todas', 'Todas'], ['para-mi', 'Para mí'], ['mias', 'Mías']];
const capPlural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
function capHace(iso) {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!(min >= 0)) return capFecha(iso);
  if (min < 2) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ayer' : d < 7 ? `hace ${d} días` : capFecha(iso);
}
function capParaTexto(p) {
  const para = p.para || {};
  if (para.todos) return 'Para toda la familia';
  if (para.tu) return para.otros ? `Para ti y ${capPlural(para.otros, 'persona más', 'personas más')}` : 'Para ti';
  if (para.grupo) return `Solo para «${para.grupo}»`;
  return `Para ${capPlural(para.n || 0, 'persona', 'personas')}`;
}
const capQuien = p => p.mia ? 'Tú' : (p.autor || 'Alguien de la familia');
const capVelasTexto = n => capPlural(n, 'vela', 'velas');
// Cabecera de las pantallas de dentro: «‹», «LA CAPILLA» y el título.
function capSubCab(titulo, atras = capAtras) {
  return capEl('header', { clase: 'cap-sub' },
    capEl('button', { clase: 'pa-atras', type: 'button', 'aria-label': 'Volver', texto: '‹', on: atras }),
    capEl('div', {}, capEl('p', { clase: 'cap-sitio', texto: 'La capilla' }), capEl('h1', { id: 'capT', tabindex: '-1', texto: titulo })));
}
const capMsg = () => capEl('p', { clase: 'cap-msg', role: 'status', id: 'capMsg' });
function capDecir(texto, error = false) {
  const m = $('#capMsg'); if (!m) return;
  m.textContent = texto; m.classList.toggle('cap-error', error);
}

// Pide algo al servidor y pinta lo que toque si falla. Devuelve los datos o null.
async function capTraer(ruta, hueco, reintentar) {
  try {
    const r = await api(ruta);
    if (r.estado === 200) return r.datos;
    if (r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return null; }
    if (r.estado === 404) { hueco.replaceChildren(capEl('p', { clase: 'cap-vacio', texto: 'Esto ya no está en La capilla.' })); return null; }
  } catch {}
  hueco.replaceChildren(capEl('p', { clase: 'cap-estado', role: 'status', texto: CAP_TXT.sinRed }),
    capBoton('Reintentar', reintentar, false));
  return null;
}

/* ---------- vista de miembro: elige la pantalla ---------- */
const CAP_PANTALLAS = {};
function vistaMiembro() {
  const f = CAP_PANTALLAS[capNav.pantalla] || CAP_PANTALLAS.portada;
  const nodos = f(capNav.datos);
  // Un aviso que deja la pantalla anterior («Compartido con…», «Grupo guardado.») se dice aquí.
  if (capNav.aviso) { const t = capNav.aviso; capNav.aviso = ''; requestAnimationFrame(() => capDecir(t)); }
  if (capNav.foco) { capNav.foco = false; requestAnimationFrame(() => { const t = $('#capT'); if (t) t.focus({ preventScroll: true }); }); }
  return nodos;
}

/* ---------- portada: frase, dos botones y las puertas ---------- */
CAP_PANTALLAS.portada = () => {
  const paraTi = capEl('span', { clase: 'cap-puerta-sub', texto: 'Lo que te llega a ti' });
  const numero = capEl('span', { clase: 'num-nov', hidden: '' });
  const pg = capEl('span', { clase: 'cap-puerta-sub', texto: 'Lo que pide y agradece la familia' });
  const puerta = (titulo, sub, extra, on) => capEl('button', { type: 'button', clase: 'cap-puerta', on },
    capEl('span', { clase: 'cap-puerta-txt' }, capEl('b', { texto: titulo }), sub), extra, capEl('span', { 'aria-hidden': 'true', clase: 'adm-flecha', texto: '›' }));
  const puertaParaTi = puerta('Para ti', paraTi, numero, () => capIr('para-ti'));
  const nodos = [
    capCabecera('Deja aquí lo que llevas, o acompaña a quien lo necesita.'),
    cap.aviso ? capEstado(cap.aviso, cap.avisoBien ? 'cap-estado' : 'cap-estado cap-error') : null,
    capEl('div', { clase: 'cap-acciones' },
      capBoton('Pedir oración', () => capIr('pedir', { estado: 'pide' }), true),
      capBoton('Dar gracias', () => capIr('pedir', { estado: 'gracias' }), false)),
    capEl('nav', { clase: 'cap-puertas', 'aria-label': 'La capilla' },
      puertaParaTi,
      puerta('Peticiones y gracias', pg, null, () => capIr('peticiones', { pest: 'pide', filtro: 'todas' }))),
  ];
  // Los números son un adorno: si no llegan, las puertas siguen sirviendo.
  api('/api/para-ti').then(r => {
    if (r.estado !== 200) return;
    capNumero(r.datos.nuevas);
    if (r.datos.nuevas) {
      numero.textContent = r.datos.nuevas > 9 ? '9+' : String(r.datos.nuevas); numero.hidden = false;
      puertaParaTi.setAttribute('aria-label', `Para ti, ${capPlural(r.datos.nuevas, 'novedad', 'novedades')}`);
    }
  }).catch(() => {});
  api('/api/peticiones?filtro=todas').then(r => {
    if (r.estado !== 200) return;
    const pide = r.datos.filter(p => p.estado === 'pide').length;
    pg.textContent = `${capPlural(pide, 'petición', 'peticiones')} · ${r.datos.length - pide} gracias`;
  }).catch(() => {});
  return nodos;
};

/* ---------- tarjeta de una petición ---------- */
function capTarjeta(p, { detalle = false } = {}) {
  const velas = capEl('span', { clase: 'cap-velas', texto: `🕯️ ${capVelasTexto(p.velas)}` });
  const acciones = capEl('div', { clase: 'cap-tarjeta-btns' });
  if (!p.mia && p.estado === 'pide') acciones.append(capBotonVela(p, velas));
  if (!detalle) acciones.append(capEl('button', { type: 'button', clase: 'btn link', texto: 'Ver la petición', on: () => capIr('detalle', { id: p.id }) }));
  return capEl('article', { clase: 'cap-tarjeta' + (p.estado === 'gracias' ? ' gracias' : '') },
    capEl('p', { clase: 'cap-quien' }, capEl('strong', { texto: capQuien(p) }), capEl('span', { texto: ` · ${capHace(p.estado === 'gracias' && p.gracias_en ? p.gracias_en : p.creada_en)}` })),
    capEl('p', { clase: 'cap-para', texto: capParaTexto(p) }),
    capEl('p', { clase: 'cap-texto', texto: p.texto }),
    p.respuesta ? capEl('p', { clase: 'cap-respuesta', texto: p.respuesta }) : null,
    p.estado === 'pide' ? velas : null,
    acciones.children.length ? acciones : null);
}
function capBotonVela(p, contador) {
  const b = capEl('button', { type: 'button', clase: 'btn cap-vela' });
  const poner = encendida => { b.textContent = encendida ? 'Vela encendida' : 'Encender una vela'; b.disabled = encendida; b.classList.toggle('on', encendida); };
  poner(p.vela_hoy);
  b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      const r = await api(`/api/peticiones/${p.id}/vela`, { metodo: 'POST', cuerpo: {} });
      if (r.estado === 200) {
        p.velas = r.datos.velas; p.vela_hoy = true; poner(true);
        contador.textContent = `🕯️ ${capVelasTexto(p.velas)}`;
        b.classList.add('brillo');
        capDecir('Has encendido una vela.');
        return;
      }
      if (r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return; }
    } catch {}
    poner(false); capDecir('No se ha podido encender la vela. Inténtalo de nuevo.', true);
  });
  return b;
}

/* ---------- lista: Peticiones · Gracias, con filtro ---------- */
CAP_PANTALLAS.peticiones = d => {
  const pest = d.pest || 'pide', filtro = d.filtro || 'todas';
  const hueco = capEl('div', { clase: 'cap-lista', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const cambiar = cambio => { Object.assign(capNav.datos, cambio); try { history.replaceState({ ...history.state, datos: capNav.datos }, ''); } catch {} pintarCapilla(); };
  const toggle = (texto, activo, on) => capEl('button', { type: 'button', clase: 'cap-toggle', 'aria-pressed': String(activo), texto, on });
  const cargar = async () => {
    const lista = await capTraer(`/api/peticiones?filtro=${filtro}`, hueco, cargar);
    if (!lista) return;
    const estas = lista.filter(p => p.estado === pest);
    hueco.removeAttribute('aria-busy');
    hueco.replaceChildren(...(estas.length ? estas.map(p => capTarjeta(p))
      : [capEl('p', { clase: 'cap-vacio', texto: pest === 'pide' ? 'Aún no hay peticiones. Puedes ser el primero en pedir oración.' : 'Cuando una petición tenga respuesta, aparecerá aquí.' })]));
  };
  cargar();
  return [
    capSubCab('Peticiones y gracias'),
    capEl('div', { clase: 'cap-pests', role: 'group', 'aria-label': 'Qué ver' },
      toggle('Peticiones', pest === 'pide', () => cambiar({ pest: 'pide' })),
      toggle('Gracias', pest === 'gracias', () => cambiar({ pest: 'gracias' }))),
    capEl('div', { clase: 'cap-filtros', role: 'group', 'aria-label': 'De quién' },
      ...CAP_FILTROS.map(([v, t]) => toggle(t, filtro === v, () => cambiar({ filtro: v })))),
    capMsg(),
    hueco,
  ];
};

/* ---------- detalle de una petición ---------- */
function capTituloDe(p) {
  const quien = p.mia ? 'Tu petición' : `${p.autor || 'Alguien de la familia'} pide oración`;
  if (p.estado === 'gracias') return p.mia ? 'Tu acción de gracias' : `${p.autor || 'Alguien de la familia'} da gracias`;
  return quien;
}
CAP_PANTALLAS.detalle = d => {
  const cab = capSubCab('Una petición');
  const hueco = capEl('div', { 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const cargar = async () => {
    const p = await capTraer(`/api/peticiones/${d.id}`, hueco, cargar);
    if (!p) return;
    cab.querySelector('h1').textContent = capTituloDe(p);
    hueco.removeAttribute('aria-busy');
    hueco.replaceChildren(capTarjeta(p, { detalle: true }),
      ...(p.mia ? capMiPeticion(p) : [capBoton('+ Llevarla a mis intenciones', () => capLlevarAIntenciones(p), false)]));
  };
  cargar();
  return [cab, capMsg(), hueco];
};
// Para lo propio, Tarea 9 completa este hueco (velas, dar gracias, cambiar, retirar).
function capMiPeticion() { return []; }

// «+ Llevarla a mis intenciones»: pasa a la lista personal del móvil (pl-rezo), sin duplicar.
function capLlevarAIntenciones(p) {
  const nueva = { n: (p.autor || 'Alguien de la familia').slice(0, 40), m: [...p.texto].slice(0, 60).join('') };
  const lista = misIntenciones();
  if (!lista.some(i => !i.g && claveIntencion(i) === claveIntencion(nueva))) guardarIntenciones([...lista, nueva]);
  capDecir('Ya está en tus intenciones.');
}

// Número de novedades en el icono de La capilla (como mucho «9+»). Se completa en la Tarea 9.
function capNumero() {}
