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
// Vuelve atrás y deja en ese sitio otra pantalla (sin apilar una entrada nueva en el historial).
function capVolverY(pantalla, datos, aviso) {
  capNav.siguiente = { pantalla, datos, aviso };
  capAtras();
}
// Llamada desde el popstate de capilla.js con el estado al que se ha vuelto.
function capVolverA(s) {
  if (capNav.siguiente && s && s.capilla) {
    const { pantalla, datos, aviso } = capNav.siguiente; capNav.siguiente = null;
    s = { ...s, pantalla, datos };
    try { history.replaceState(s, ''); } catch {}
    capNav.aviso = aviso;
  }
  capNav.pantalla = s.pantalla || 'portada'; capNav.datos = s.datos || {}; capNav.n = s.n || 0; capNav.foco = true;
  if (cap.vista === 'miembro') { pintarCapilla(); scrollTo(0, 0); }
}
const capAtras = () => history.back();

/* ---------- pequeñas piezas ---------- */
// En cada pestaña, dos filtros: lo de los demás que me llega y lo mío.
const CAP_FILTROS = [['familia', 'De la familia'], ['mias', 'Mías']];
const CAP_VACIO = {
  pide: { familia: ['Ahora nadie de la familia está pidiendo oración.', 'pide'],
    mias: ['Aún no has pedido oración. Cuando lo necesites, la familia está aquí.', 'pide'] },
  gracias: { familia: ['Cuando alguien de la familia dé gracias, aparecerá aquí.', null],
    mias: ['Aún no has dado gracias. Cuando llegue la respuesta a una petición, o quieras agradecer algo, hazlo aquí.', 'gracias'] },
};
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
  if (para.todos) return null;   // lo normal: no se repite en cada tarjeta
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
    // Hay red, pero el servidor no ha podido: no se dice «sin conexión», que confundiría.
    hueco.replaceChildren(capEl('p', { clase: 'cap-estado', role: 'status', texto: 'No se ha podido cargar ahora. Inténtalo de nuevo en un rato.' }),
      capBoton('Reintentar', reintentar, false));
    return null;
  } catch {}
  hueco.replaceChildren(capEl('p', { clase: 'cap-estado', role: 'status', texto: CAP_TXT.sinRed }),
    capBoton('Reintentar', reintentar, false));
  return null;
}
// Sesión caducada mientras se escribía: se avisa sin tocar el formulario, para no perder nada.
function capSesionCaducada() {
  capDecir('Tienes que volver a entrar. Lo que has escrito no se pierde: estará aquí al volver.', true);
  const m = $('#capMsg');
  if (m && !m.querySelector('button')) m.append(' ', capEl('button', { type: 'button', clase: 'btn link', texto: 'Volver a entrar', on: () => { cap.vista = 'volver'; pintarCapilla(); } }));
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
    capCabecera(CAP_LEMA),
    cap.aviso ? capEstado(cap.aviso, cap.avisoBien ? 'cap-estado' : 'cap-estado cap-error') : null,
    capEl('div', { clase: 'cap-acciones' },
      capBoton('Pedir oración', () => capIr('pedir', { estado: 'pide' }), true),
      capBoton('Dar gracias', () => capIr('pedir', { estado: 'gracias' }), false)),
    capEl('nav', { clase: 'cap-puertas', 'aria-label': 'La capilla' },
      puertaParaTi,
      puerta('Peticiones y gracias', pg, null, () => capIr('peticiones', { pest: 'pide', filtro: 'familia' }))),
    // Se usa poco: un enlace discreto, no otra puerta que compita con pedir o acompañar.
    capEl('div', { clase: 'cap-enlaces' },
      capEl('button', { type: 'button', clase: 'btn link cap-mis-grupos', id: 'capMisGrupos', texto: 'Mis grupos ›', 'aria-label': 'Mis grupos', on: () => capIr('grupos') }),
      typeof abrirAvisos === 'function' ? capEl('button', { type: 'button', clase: 'btn link cap-mis-grupos', id: 'capAvisos', texto: 'Avisos ›', 'aria-label': 'Avisos', on: abrirAvisos }) : null),
    typeof avisosOfertaPortada === 'function' ? avisosOfertaPortada() : null,   // capilla-avisos.js, una vez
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
    pg.textContent = `${capPlural(pide, 'petición', 'peticiones')} · ${capPlural(r.datos.length - pide, 'acción de gracias', 'acciones de gracias')}`;
  }).catch(() => {});
  return nodos;
};

/* ---------- tarjeta de una petición ---------- */
function capTarjeta(p, { detalle = false, extra = null } = {}) {
  // En tu petición, «5 velas de 3 personas»: cada persona puede encender una al día.
  const personas = p.quienes && p.quienes.length && p.quienes.length !== p.velas ? ` de ${capPlural(p.quienes.length, 'persona', 'personas')}` : '';
  // El emoji es adorno: el lector de pantalla dice solo «5 velas».
  const velas = capEl('span', { clase: 'cap-velas' }, capEl('span', { 'aria-hidden': 'true', texto: '🕯️ ' }), `${capVelasTexto(p.velas)}${personas}`);
  if (!p.velas) velas.hidden = true;   // sin velas no se dice «0 velas»: aparece con la primera
  const acciones = capEl('div', { clase: 'cap-tarjeta-btns' });
  if (!p.mia && p.estado === 'pide') acciones.append(capBotonVela(p, velas));
  if (!detalle) acciones.append(capEl('button', { type: 'button', clase: 'btn link', texto: 'Ver la petición', on: () => capIr('detalle', { id: p.id }) }));
  for (const x of [].concat(extra)) if (x) acciones.append(x);
  return capEl('article', { clase: 'cap-tarjeta' + (p.estado === 'gracias' ? ' gracias' : '') },
    capEl('p', { clase: 'cap-quien' }, capEl('strong', { texto: capQuien(p) }), capEl('span', { texto: ` · ${capHace(p.estado === 'gracias' && p.gracias_en ? p.gracias_en : p.creada_en)}` }),
      !detalle && p.novedad_en && p.estado === 'pide' ? capEl('span', { clase: 'cap-hay-nov', texto: `Hay novedades · ${capDiaCorto(p.novedad_en)}` }) : null),
    capParaTexto(p) ? capEl('p', { clase: p.para && p.para.tu ? 'cap-para cap-para-ti' : 'cap-para', texto: capParaTexto(p) }) : null,
    capEl('p', { clase: 'cap-texto', texto: p.texto }),
    p.respuesta ? capEl('p', { clase: 'cap-respuesta', texto: p.respuesta }) : null,
    p.estado === 'pide' ? velas : null,
    acciones.children.length ? acciones : null);
}
// Reinicia una animación CSS aunque ya se hubiera hecho antes.
function capAnimar(el, clase) { el.classList.remove(clase); void el.offsetWidth; el.classList.add(clase); }
function capBotonVela(p, contador) {
  const b = capEl('button', { type: 'button', clase: 'btn cap-vela' });
  // aria-disabled y no disabled: así el foco se queda en el botón y nadie pierde el sitio.
  const poner = encendida => { b.textContent = encendida ? 'Vela encendida' : 'Encender una vela'; b.setAttribute('aria-disabled', String(encendida)); b.classList.toggle('on', encendida); };
  poner(p.vela_hoy);
  b.addEventListener('click', async () => {
    if (b.getAttribute('aria-disabled') === 'true') return;
    b.setAttribute('aria-disabled', 'true');
    try {
      const r = await api(`/api/peticiones/${p.id}/vela`, { metodo: 'POST', cuerpo: {} });
      if (r.estado === 200) {
        contar('capilla-vela');
        p.velas = r.datos.velas; p.vela_hoy = true; poner(true);
        contador.replaceChildren(capEl('span', { 'aria-hidden': 'true', texto: '🕯️ ' }), capVelasTexto(p.velas)); contador.hidden = false;
        capAnimar(contador, 'salta');
        // La vela «sube y se va» desde el botón (decisión de Juan: se ve aunque el móvil pida menos movimiento).
        const v = capEl('span', { clase: 'cap-vuela', 'aria-hidden': 'true', texto: '🕯️' });
        b.append(v); setTimeout(() => v.remove(), 1500);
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
  const pest = d.pest || 'pide', filtro = CAP_FILTROS.some(([v]) => v === d.filtro) ? d.filtro : 'familia';
  const hueco = capEl('div', { clase: 'cap-lista', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const cambiar = cambio => { Object.assign(capNav.datos, cambio); try { history.replaceState({ ...history.state, datos: capNav.datos }, ''); } catch {} pintarCapilla(); };
  const toggle = (texto, activo, on) => capEl('button', { type: 'button', clase: 'cap-toggle', 'aria-pressed': String(activo), texto, on });
  const cargar = async () => {
    const lista = await capTraer(`/api/peticiones?filtro=${filtro}`, hueco, cargar);
    if (!lista) return;
    const estas = lista.filter(p => p.estado === pest);
    hueco.removeAttribute('aria-busy');
    // Lo de la familia ya está a la vista: sus avisos dejan de ser novedad (las velas y
    // «te tengo presente» no, porque solo se ven en «Para ti»).
    if (filtro === 'familia') capAvisosVistos('/api/para-ti/visto', { que: pest === 'pide' ? 'peticiones' : 'gracias' });
    const [vacio, accion] = CAP_VACIO[pest][filtro];
    hueco.replaceChildren(...(estas.length ? estas.map(p => capTarjeta(p))
      : [capEl('div', { clase: 'cap-vacio-box' },
          capEl('p', { clase: 'cap-vacio', texto: vacio }),
          accion === 'pide' ? capBoton('Pedir oración', () => capIr('pedir', { estado: 'pide' }), true)
            : accion === 'gracias' ? capBoton('Dar gracias', () => capIr('pedir', { estado: 'gracias' }), false) : null)]));
  };
  cargar();
  return [
    capSubCab('Peticiones y gracias'),
    capEl('div', { clase: 'cap-pests', role: 'group', 'aria-label': 'Qué ver' },
      toggle('Peticiones', pest === 'pide', () => cambiar({ pest: 'pide', filtro: 'familia' })),
      toggle('Gracias', pest === 'gracias', () => cambiar({ pest: 'gracias', filtro: 'familia' }))),
    capEl('div', { clase: 'cap-filtros', role: 'group', 'aria-label': 'De quién' },
      ...CAP_FILTROS.map(([v, t]) => toggle(t, filtro === v, () => cambiar({ filtro: v })))),
    capMsg(),
    capNav.ofrecerAvisos && typeof avisosOfertaPeticion === 'function' ? (capNav.ofrecerAvisos = false, avisosOfertaPeticion()) : null,   // tras tu primera petición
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
    if (p.mia) capAvisosVistos(`/api/peticiones/${p.id}/visto`, {});   // sus velas ya están a la vista
    const llevar = p.mia || p.estado !== 'pide' ? null : capEl('button', { type: 'button', clase: 'btn link', texto: '+ Llevarla a mis intenciones', on: () => capLlevarAIntenciones(p) });
    // Una acción de gracias de otro se celebra con una reacción; quien la escribió ve quién reaccionó.
    const reac = p.estado === 'gracias' ? (p.mia ? capQuienReacciona(p.reacciones) : capReacciones({ gracias: p.id }, p.mi_reaccion)) : null;
    const wa = capWaDe(p, p.estado === 'gracias' ? 'gracias' : 'peticion');
    // Sin novedades no hay sección: replaceChildren pintaría «null» como texto.
    const mia = p.mia ? capMiPeticion(p) : {};
    hueco.replaceChildren(...[capTarjeta(p, { detalle: true, extra: [reac, llevar, wa] }), mia.acciones, capNovedades(p), mia.velas, mia.retirar].filter(Boolean));
  };
  cargar();
  return [cab, capMsg(), hueco];
};
// Lo propio, en el orden de uso: primero lo que puedes hacer (justo bajo la tarjeta), luego quién
// ha encendido vela y, al final y aparte, retirarla. Devuelve { acciones, velas, retirar }.
function capMiPeticion(p) {
  const quienes = p.quienes || [];
  const velas = capEl('section', { clase: 'cap-mias' },
    capEl('h2', { clase: 'cap-h2', texto: 'Quién ha encendido vela por ti' }),
    quienes.length ? capEl('ul', { clase: 'cap-quienes' }, ...quienes.map(q => capEl('li', {},
      capEl('span', { 'aria-hidden': 'true', texto: '🕯️ ' }), capEl('strong', { texto: q.nombre }), capEl('span', { clase: 'cap-cuando', texto: ` · ${capHace(q.cuando)}` }))))
      : capEl('p', { clase: 'cap-opc-sub', texto: 'Cuando alguien encienda una vela por ti, lo verás aquí.' }));
  const hueco = capEl('div', { clase: 'cap-mias-acc' });
  // Dadas las gracias no queda nada que hacer aquí (decisión de Juan, 18 dic): ni contar ni cambiar el texto.
  const botones = () => hueco.replaceChildren(
    // «Contar cómo va» y «Dar gracias» al mismo nivel (decisión de Juan): mismo aspecto, uno junto al otro.
    capEl('div', { clase: 'cap-par' },
      capBoton('Contar cómo va', () => capFormNovedad(p, hueco, botones), false, 'capContar'),
      capBoton('Dar gracias', () => capFormGracias(p, hueco, botones), false, 'capDarGracias')),
    capEl('button', { type: 'button', clase: 'btn link cap-cambiar', id: 'capCambiar', texto: 'Cambiar el texto', on: () => capFormCambiar(p, hueco, botones) }));
  if (p.estado === 'pide') botones();
  const retirar = capEl('div', { clase: 'cap-mias-acc cap-retirar' },
    capEl('button', { clase: 'btn cap-peligro', type: 'button', id: 'capRetirar', texto: 'Retirarla', on: () => capRetirar(p) }));
  return { acciones: p.estado === 'pide' ? hueco : null, velas, retirar };
}
function capFormGracias(p, hueco, volver) {
  const area = capEl('textarea', { id: 'capRespuesta', rows: '3' });
  const ok = capBoton('Dar gracias', async () => {
    const t = area.value.trim();
    if ([...t].length > 280) { capDecir('Es un poco largo: como mucho 280 letras.', true); return; }
    ok.disabled = true;
    let r = null;
    try { r = await api(`/api/peticiones/${p.id}/gracias`, { metodo: 'POST', cuerpo: t ? { respuesta: t } : {} }); } catch {}
    ok.disabled = false;
    if (r && (r.estado === 200 || r.estado === 409)) {
      if (r.estado === 200) contar('capilla-respuesta');
      // Se vuelve a la pantalla anterior convertida en la lista de «Gracias»: así «atrás» no pasa dos veces por la lista.
      capVolverY('peticiones', { pest: 'gracias', filtro: 'mias' }, '¡Gracias a Dios! Ya está en «Gracias» para que la familia lo celebre contigo.');
      return;
    }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir('No se ha podido guardar. Inténtalo de nuevo.', true);
  }, true, 'capGraciasOk');
  hueco.replaceChildren(capCampo('capRespuesta', '¿Quieres contar qué ha pasado? (si quieres)', area),
    capEl('div', { clase: 'cap-pie-btns' }, ok, capBoton('Ahora no', volver, false)));
  area.focus();
}
function capFormCambiar(p, hueco, volver) {
  const area = capEl('textarea', { id: 'capNuevoTexto', rows: '5' }); area.value = p.texto;
  const ok = capBoton('Guardar el texto', async () => {
    const t = area.value.trim(), n = [...t].length;
    if (!n) { capDecir('El texto no puede quedar vacío.', true); return; }
    if (n > 280) { capDecir('Es un poco largo: como mucho 280 letras.', true); return; }
    ok.disabled = true;
    let r = null;
    try { r = await api(`/api/peticiones/${p.id}`, { metodo: 'PATCH', cuerpo: { texto: t } }); } catch {}
    ok.disabled = false;
    if (r && r.estado === 200) { capNav.aviso = 'Texto cambiado.'; capNav.foco = true; pintarCapilla(); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir('No se ha podido guardar. Inténtalo de nuevo.', true);
  }, true, 'capCambiarOk');
  hueco.replaceChildren(capCampo('capNuevoTexto', 'El texto', area), capEl('div', { clase: 'cap-pie-btns' }, ok, capBoton('Cancelar', volver, false)));
  area.focus();
}
async function capRetirar(p) {
  if (!await capConfirmar('¿Retirarla?', 'Se borrará para todos, con sus velas. No se puede deshacer.', 'Retirarla')) return;
  let r = null;
  try { r = await api(`/api/peticiones/${p.id}`, { metodo: 'DELETE' }); } catch {}
  if (r && (r.estado === 204 || r.estado === 404)) { capNav.aviso = 'Se ha retirado.'; capAtras(); return; }
  if (r && r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return; }
  capDecir('No se ha podido retirar. Inténtalo de nuevo.', true);
}

// «+ Llevarla a mis intenciones»: pasa a la lista personal del móvil (pl-rezo), sin duplicar.
function capLlevarAIntenciones(p) {
  const nueva = { n: (p.autor || 'Alguien de la familia').slice(0, 40), m: [...p.texto].slice(0, 60).join('') };
  const lista = misIntenciones();
  if (!lista.some(i => !i.g && claveIntencion(i) === claveIntencion(nueva))) guardarIntenciones([...lista, nueva]);
  capDecir('Ya está en tus intenciones.');
}

/* ---------- «Para ti» ---------- */
const CAP_ICO_AVISO = { vela: '🕯️', peticion: '🙏', gracias: '🙌', presente: '❤️', novedad: '📝' };
function capFraseAviso(it) {
  const quien = it.quien || 'Alguien de la familia';
  if (it.tipo === 'vela') return `${quien} ha encendido una vela por «${it.texto}»`;
  if (it.tipo === 'presente') return `${quien} te tiene presente en su oración`;
  if (it.tipo === 'novedad') return `${quien} cuenta cómo va: «${it.texto}»`;
  if (it.tipo === 'reaccion') return `${quien}: ${capNombreReaccion(it.r)}, ${it.sobre === 'gracias' ? `en tu acción de gracias «${it.texto}»` : `en tu novedad de «${it.texto}»`}`;
  if (it.tipo === 'gracias') return `${quien} da gracias por lo que rezaste: «${it.texto}»`;
  return it.estado === 'gracias' ? `${quien} da gracias: «${it.texto}»` : `${quien} pide oración: «${it.texto}»`;
}
function capLineaAviso(it) {
  const ir = it.tipo === 'presente' ? () => capIr('presente', { quien: it.quien }) : () => capIr('detalle', { id: it.peticion_id });
  return capEl('li', {}, capEl('button', { type: 'button', clase: 'cap-aviso', on: ir },
    capEl('span', { clase: 'cap-aviso-ico', 'aria-hidden': 'true', texto: it.tipo === 'reaccion' ? (CAP_REACCIONES.find(x => x[0] === it.r) || [, '·'])[1] : CAP_ICO_AVISO[it.tipo] || '·' }),
    capEl('span', { clase: 'cap-aviso-txt' }, capEl('span', { texto: capFraseAviso(it) }), capEl('small', { texto: capHace(it.cuando) })),
    capEl('span', { 'aria-hidden': 'true', clase: 'adm-flecha', texto: '›' })));
}
CAP_PANTALLAS['para-ti'] = () => {
  const hueco = capEl('div', { 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const cargar = async () => {
    const d = await capTraer('/api/para-ti', hueco, cargar);
    if (!d) return;
    hueco.removeAttribute('aria-busy');
    const nuevos = d.items.filter(i => i.nueva), antes = d.items.filter(i => !i.nueva);
    const bloque = (titulo, items) => items.length ? [capEl('h2', { clase: 'cap-h2', texto: titulo }), capEl('ul', { clase: 'cap-avisos' }, ...items.map(capLineaAviso))] : [];
    hueco.replaceChildren(...(d.items.length ? [...bloque('Nuevo', nuevos), ...bloque('Antes', antes)]
      : [capEl('p', { clase: 'cap-vacio', texto: 'Aquí verás lo que te llega: lo que te piden a ti, las velas por lo tuyo y quien te tiene presente.' })]));
    if (d.nuevas) api('/api/para-ti/visto', { metodo: 'POST', cuerpo: {} }).catch(() => {});
    capNumero(0);
  };
  cargar();
  return [capSubCab('Para ti'), capMsg(), hueco];
};
CAP_PANTALLAS.presente = d => [
  capSubCab(`${d.quien || 'Alguien'} te tiene presente`),
  capEl('div', { clase: 'cap-presente' },
    capEl('p', { clase: 'cap-presente-ico salta', 'aria-hidden': 'true', texto: '❤️' }),
    capEl('p', { clase: 'cap-presente-txt', texto: 'Te lleva en su oración.' }),
    capEl('p', { texto: 'No sabes el motivo: queda entre quien reza y Dios. Basta con saber que te acompaña.' })),
];

// Marca vistos unos avisos y vuelve a pintar el número del icono. Sin red no pasa nada:
// los avisos siguen como nuevos y se apagarán la próxima vez.
function capAvisosVistos(ruta, cuerpo) {
  api(ruta, { metodo: 'POST', cuerpo }).then(r => { if (r.estado === 204) pintarNumeroCapilla(); }).catch(() => {});
}

// Número de novedades en el icono de La capilla (como mucho «9+»).
function capNumero(n) {
  const b = $('#navCapilla'); if (!b) return;
  let num = b.querySelector('.nav-num');
  if (!num) { num = capEl('span', { clase: 'nav-num', 'aria-hidden': 'true', hidden: '' }); b.append(num); }
  num.hidden = !n; num.textContent = n > 9 ? '9+' : String(n || '');
  // El mismo número sobre el icono de la app, donde el móvil lo permite.
  try { if (n && navigator.setAppBadge) navigator.setAppBadge(n).catch(() => {}); else if (!n && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); } catch {}
  if (n) b.setAttribute('aria-label', `La capilla, ${capPlural(n, 'novedad', 'novedades')}`); else b.removeAttribute('aria-label');
}
// Al abrir la app (y al volver a ella), un miembro ve si hay algo nuevo. Sin red, nada.
function pintarNumeroCapilla() {
  if (!$('#navCapilla') || capLeer('pl-capilla-estado') !== 'miembro') return;
  api('/api/para-ti').then(r => { if (r.estado === 200) capNumero(r.datos.nuevas); }).catch(() => {});
}
pintarNumeroCapilla();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pintarNumeroCapilla(); });
