/* capilla-rosario.js — Rosario viviente en La capilla (parte 2: las pantallas).
   Cada uno reza un misterio desde su casa y entre todos se reza el Rosario (RU-01 a RU-09).
   Reglas: todos ven el avance en positivo («3 de 5 misterios rezados», Juan, 23 dic), nunca «faltan» ni quién reza cada uno;
   todo lo que llega del servidor se pinta con textContent. Usa lo común de capilla.js,
   capilla-peticiones.js y los misterios de rosario.js (MISTERIOS, ORDINAL). */
'use strict';

const ROS_SERIES = ['gozosos', 'luminosos', 'dolorosos', 'gloriosos'];
const ROS_SINGULAR = { gozosos: 'gozoso', luminosos: 'luminoso', dolorosos: 'doloroso', gloriosos: 'glorioso' };

// El misterio n.º «numero» de un Rosario: con 5, de su serie; con 20, en orden gozosos, luminosos, dolorosos, gloriosos.
// → { global (1–20, para su dibujo), serie, n (1–5), titulo, cita, ref, idea }
function rosMisterio(serie, numero) {
  const s = serie || ROS_SERIES[Math.floor((numero - 1) / 5)], n = serie ? numero : (numero - 1) % 5 + 1;
  const [titulo, cita, ref, idea] = MISTERIOS[s][n - 1];
  return { global: ROS_SERIES.indexOf(s) * 5 + n, serie: s, n, titulo, cita, ref, idea };
}
// «Tercer misterio doloroso · La coronación de espinas»
const rosNombre = (serie, numero) => { const m = rosMisterio(serie, numero); return `${ORDINAL[m.n - 1]} misterio ${ROS_SINGULAR[m.serie]} · ${m.titulo}`; };
const rosOrdinal = numero => `${numero}.º`;
const rosQuien = v => v.autor || 'alguien de la familia';
// Quién lo ofrece: quien pide o, si lo ha ofrecido otra persona, esa.
const rosOfrece = v => (v.de_otro ? v.ofrece || 'alguien de la familia' : rosQuien(v));
const rosPropia = v => v.propia ?? v.mio;   // la petición por la que se reza es mía
// Quién lo pidió, con el mismo verbo que el aviso: «Lo pidió Ana», o «Lo pediste tú» si es tuyo (Juan, 2 ene 2027, a propuesta de Textio).
const rosPidio = v => !v.de_otro ? (rosPropia(v) ? 'Lo pediste tú' : `Lo pidió ${rosQuien(v)}`)
  : rosPropia(v) ? `${mayus(rosOfrece(v))} lo ofrece por lo que pediste` : `Lo pidió ${rosQuien(v)} · ${v.mio ? 'lo ofreces tú' : `lo ofrece ${rosOfrece(v)}`}`;   // «lo ofreces tú» (Juan, 2 ene 2027, a propuesta de Versiono)

// «Termina hoy a las 21:00», «Termina mañana a las 12:00», «Termina el lunes 14 a las 12:00».
function rosCierreTxt(iso) {
  const f = new Date(iso); if (isNaN(f)) return '';
  const opc = { timeZone: 'Europe/Madrid' };
  const dia = d => d.toLocaleDateString('en-CA', opc);
  const hora = f.toLocaleTimeString('es-ES', { ...opc, hour: '2-digit', minute: '2-digit' });
  const hoy = new Date(), manana = new Date(hoy.getTime() + 864e5);
  if (dia(f) === dia(hoy)) return `Termina hoy a las ${hora}`;
  if (dia(f) === dia(manana)) return `Termina mañana a las ${hora}`;
  const semana = f.toLocaleDateString('es-ES', { ...opc, weekday: 'long' }), n = f.toLocaleDateString('es-ES', { ...opc, day: 'numeric' });
  return `Termina el ${semana} ${n} a las ${hora}`;
}

const ROS_ROSA = '<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="#b8243f"><ellipse cx="20" cy="10" rx="9" ry="8"/><ellipse cx="30" cy="18" rx="8" ry="9"/><ellipse cx="26" cy="30" rx="9" ry="8"/><ellipse cx="13" cy="30" rx="9" ry="8"/><ellipse cx="10" cy="18" rx="8" ry="9"/></g><circle cx="20" cy="21" r="9" fill="#d63a55"/><path d="M20 15c-4 2-4 8 0 10 4-2 4-8 0-10z" fill="#f07a8c" opacity=".6"/></svg>';
const ROS_HOJA = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 16C2 7 8 2 16 2c0 8-5 14-14 14z" fill="#4f8a45"/></svg>';
const rosSvg = (clase, svg, estilo) => { const e = capEl('span', { clase, 'aria-hidden': 'true', ...(estilo ? { style: estilo } : {}) }); e.innerHTML = svg; return e; };

// Corona de rosas: una rosa igual por intención, unidas por una corona verde; en el centro, María.
function rosCorona(intenciones) {
  const n = intenciones.length, piezas = [];
  intenciones.forEach((x, k) => {
    const a = -Math.PI / 2 + k * 2 * Math.PI / n, b = a + Math.PI / n;
    piezas.push(rosSvg(x.nueva ? 'ros-rosa recien' : 'ros-rosa', ROS_ROSA, `left:${(50 + 33 * Math.cos(a)).toFixed(1)}%;top:${(44 + 38 * Math.sin(a)).toFixed(1)}%`));
    if (n > 1) piezas.push(rosSvg('ros-hoja', ROS_HOJA, `left:${(50 + 33 * Math.cos(b)).toFixed(1)}%;top:${(44 + 38 * Math.sin(b)).toFixed(1)}%`));
  });
  const etiqueta = `Corona de ${capPlural(n, 'rosa', 'rosas')}, una por cada intención, alrededor de María`;
  return capEl('div', { clase: 'ros-corona', role: 'img', 'aria-label': etiqueta },
    capEl('span', { clase: 'ros-aro', 'aria-hidden': 'true' }),
    capEl('img', { clase: 'ros-maria', src: 'img/rosario-maria.png', alt: '' }),
    ...piezas,
    capEl('span', { clase: 'ros-manos', texto: 'Todas en manos de María' }));
}

// El avance, para todos (Juan, 23 dic): todas las cuentas dibujadas y encendidas las primeras tantas como se han rezado,
// sin delatar cuáles ni quién. Se dice en positivo («3 de 5 misterios rezados»), nunca «faltan».
function rosFilaCuentas(n, total, clase = 'ros-cuentas') {
  return capEl('div', { clase, 'aria-hidden': 'true' },
    ...Array.from({ length: total }, (_, k) => capEl('span', { clase: k < n ? 'ros-cuenta' : 'ros-cuenta apagada' })));
}
function rosCuentas(rezados, completo, abierto = true, total = 5) {
  const n = rezados.length, acabado = !abierto && !completo;   // acabado sin completar: ni «2 de 5» ni cuentas apagadas, que señalarían lo que faltó
  // Sin ninguno rezado no se dice «0 de 5»: sería señalar lo que falta.
  const texto = completo ? '¡Rosario completo!' : acabado ? 'Este Rosario ha terminado' : n ? `${n} de ${total} misterios rezados` : 'El Rosario acaba de empezar';
  const fila = rosFilaCuentas(n, acabado ? n : total);
  if (completo) fila.append(capEl('span', { clase: 'ros-cruz' }));
  return capEl('div', { clase: 'ros-crece' }, fila, capEl('p', { clase: 'ros-crece-txt', texto }));
}

/* ---------- la pantalla del Rosario ---------- */
CAP_PANTALLAS.rosario = d => {
  const cab = capSubCab('Rosario de la familia');
  const hueco = capEl('div', { clase: 'ros', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const cargar = async () => {
    let r = null;
    const visto = intAlAbrir(`ros:${d.id}`, d.ver === 'nueva');
    try { r = await api(`/api/rosarios/${d.id}` + (visto ? `?visto=${encodeURIComponent(visto)}` : '')); } catch {}
    if (!hueco.isConnected && r) return;
    hueco.removeAttribute('aria-busy');
    if (!r) { hueco.replaceChildren(capEstado('Sin conexión. Lo verás al volver a tener red.'), capBoton('Reintentar', cargar, false)); return; }
    if (r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return; }
    if (r.estado === 404) {
      cab.querySelector('h1').textContent = 'Rosario de la familia';
      hueco.replaceChildren(capEl('p', { clase: 'cap-vacio', texto: 'Este Rosario ya no está en La capilla.' }), capBoton('Volver a la capilla', capAPortada, false));
      return;
    }
    if (r.estado !== 200) { hueco.replaceChildren(capEstado('No se ha podido cargar ahora. Inténtalo de nuevo en un rato.'), capBoton('Reintentar', cargar, false)); return; }
    capAbierto(`ros:${d.id}`);
    rosPintar(r.datos, cab, hueco, { cargada: true });
    const nueva = (r.datos.intenciones || []).some(i => i.nueva);
    intVistas(`ros:${d.id}`, nueva);
    // Desde el aviso, a la intención recién llegada, sin sobresaltos.
    if (nueva && d.ver === 'nueva') { const li = hueco.querySelector('.ros-lista li.recien'); if (li) capVerNueva(li); }
  };
  cargar();
  return [cab, capMsg(), hueco];
};

// Pinta la Vista: la invitación si aún no me he unido y está abierto; si no, el Rosario de la familia.
function rosPintar(v, cab, hueco, op = {}) {
  const h1 = cab.querySelector('h1');
  intConservar(`ros:${v.id}`, v.intenciones || [], op.cargada);
  if (!v.unido && v.abierto) {
    h1.textContent = v.intenciones[0] ? v.intenciones[0].texto : 'Te invitan a rezar un Rosario';
    const meUno = capBoton('Me uno', async () => {
      if (meUno.disabled) return;
      meUno.disabled = true;
      let r = null;
      try { r = await api(`/api/rosarios/${v.id}/unirse`, { metodo: 'POST', cuerpo: {} }); } catch {}
      meUno.disabled = false;
      if (r && r.estado === 200) { rosPintar(r.datos, cab, hueco, { ofrecer: true }); rosDespuesDeUnirse(r.datos); return; }
      if (r && r.estado === 401) { capSesionCaducada(); return; }
      capDecir(rosFallo(r), true);
    }, true, 'rosMeUno');
    hueco.replaceChildren(...[
      capEl('p', { clase: 'ros-lo-pide', texto: rosPidio(v) }),   // el mismo verbo que el aviso (Juan, 2 ene 2027, a propuesta de Textio)
      capEl('p', { clase: 'ros-invita', texto: `Te invitan a rezar un Rosario en familia: cada uno reza un misterio desde su casa, cuando puede.` }),
      rosRezanContigo(v), capEl('p', { clase: 'ros-cierre', texto: rosCierreTxt(v.cierre_en) }),
      capEl('div', { clase: 'cap-acciones' }, meUno)].filter(Boolean));
    return;
  }
  h1.textContent = 'Rosario de la familia';
  const serie = v.serie ? ` · misterios ${v.serie}` : ' · los 20 misterios';
  const nodos = [
    // Como el aviso, «que pidió Ana»: el mismo verbo en el aviso, la fila y aquí (Sesento; Juan, 2 ene 2027).
    capEl('p', { clase: 'ros-lo-inicio', texto: rosPidio(v) + serie }),
    capEl('section', { clase: 'ros-escena' }, rosCuentas(v.rezados, v.completo, v.abierto, v.misterios), rosRezanContigo(v, v.abierto ? undefined : 'Se unieron')),
  ];
  if (!v.abierto) nodos.push(capEl('p', { clase: 'ros-fin', texto: v.completo ? 'Entre todos habéis rezado el Rosario completo por vuestras intenciones.'
    : v.rezados.length ? `Entre todos habéis rezado ${capPlural(v.rezados.length, 'misterio', 'misterios')} por vuestras intenciones.` : 'Gracias por uniros en oración.' }));
  else nodos.push(capEl('p', { clase: 'ros-cierre', texto: rosCierreTxt(v.cierre_en) }));
  if (v.abierto) for (const m of v.mis) nodos.push(rosMiMisterio(v, m));
  // «Rezar otro misterio», siempre a mano mientras siga abierto y el mío esté rezado (no solo justo al terminar).
  if (v.abierto && v.unido && !v.completo && v.mis.length && v.mis.every(m => m.rezado)) nodos.push(rosOtroBoton(v));
  if (typeof rosConvoca === 'function' && v.mio) nodos.push(rosConvoca(v, cab, hueco));
  nodos.push(rosPorQue(v.intenciones));
  nodos.push(rosMiIntencion(v, cab, hueco, op.ofrecer, { clave: `rosario:${v.id}` }));
  // Abajo del todo y solo para quien lo convocó, uno debajo del otro, como en la novena.
  if (v.mio && v.abierto) nodos.push(capEl('div', { clase: 'nv-pie' }, nvVerPeticion(v.peticion_id), rosQuitar(v)));
  // Ya cerrado, quien pidió y quien lo convocó pueden volver a la petición. Si se viene de ella, ya está «atrás».
  if (!v.abierto && (v.mio || rosPropia(v)) && v.peticion_id && capNav.datos.de !== v.peticion_id) nodos.push(capEl('div', { clase: 'nv-pie' }, nvVerPeticion(v.peticion_id)));
  hueco.replaceChildren(...nodos.filter(Boolean));
}

/* ---------- quitar el Rosario: solo quien lo convocó, preguntando antes (T75; A100 y A101) ---------- */
// Solo salen las frases que son verdad: a quién se avisa y si ya hay algo rezado que guardar.
function rosTextoQuitar(v) {
  const pidio = !!v.de_otro && !v.propia, otros = !!(v.convoca && v.convoca.otros);
  const aviso = pidio && otros ? 'Se avisará, sin decir tu nombre, a quien pidió oración y a quienes se han unido. '
    : pidio ? 'Se avisará a quien pidió oración, sin decir tu nombre. ' : otros ? 'Se avisará a quienes se han unido, sin decir tu nombre. ' : '';
  return `${aviso}${v.rezados.length ? 'Lo ya rezado se guarda. ' : ''}La petición seguirá en La capilla.`;
}
function rosQuitar(v) {
  const b = capEl('button', { type: 'button', clase: 'btn cap-peligro', id: 'rosQuitar', texto: 'Quitar este Rosario', on: async () => {
    if (b.disabled || await capPreguntar('¿Quitar este Rosario?', rosTextoQuitar(v), 'Quitarlo', 'No, dejarlo', true) !== 'si') return;
    await capSinHoja();
    b.disabled = true;
    let r = null;
    try { r = await api(`/api/rosarios/${v.id}`, { metodo: 'DELETE' }); } catch {}
    b.disabled = false;
    // 404: ya no estaba. Puede que se retirara la petición entera, así que de ella no se dice nada.
    if (r && r.estado === 404) { rosSustituir('juntos', {}, 'Este Rosario ya no está en La capilla.'); return; }
    if (r && r.estado === 204) { capAPeticion(v.peticion_id, 'El Rosario ya no está en marcha. La petición sigue aquí.'); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir(!r ? 'Sin conexión. Inténtalo al volver a tener red.' : r.estado === 409 ? 'Este Rosario ya ha terminado.' : 'No se ha podido quitar. Inténtalo de nuevo.', true);
  } });
  return b;
}

// Mientras lo tenías abierto lo han quitado (404) o se ha cerrado: volver a intentarlo no serviría.
const rosYaNo = r => !!r && (r.estado === 404 || (r.estado === 400 && !!r.datos && r.datos.error === 'cerrado'));
const ROS_YA_NO = 'Este Rosario ya se ha cerrado.';
const rosFallo = r => (rosYaNo(r) ? ROS_YA_NO : 'No se ha podido. Inténtalo de nuevo.');

// Por qué rezamos: la corona y las intenciones, con quién las trae.
const rosPorQue = intenciones => capEl('section', { clase: 'ros-escena ros-intenciones', 'aria-labelledby': 'rosIntT' },
  capEl('h2', { clase: 'cap-h2', id: 'rosIntT', texto: 'Por qué rezamos' }), rosCorona(intenciones),
  capEl('ul', { clase: 'ros-lista' }, ...intenciones.map(i => capEl('li', i.nueva ? { clase: 'recien' } : {},
    rosSvg('ros-rosa-mini', ROS_ROSA), capEl('span', {}, capEl('span', { texto: i.texto }),
      capEl('small', {}, i.mia ? 'Tú' : i.autor || 'Alguien de la familia', ...(i.nueva ? [' · ', intRecien()] : [])))))));

// Pide otro misterio y, si lo hay, lleva a rezarlo; si ya están todos repartidos, lo dice con calma.
function rosOtroBoton(v) {
  const caja = capEl('div', { clase: 'ros-otro' });
  const b = capBoton('Rezar otro misterio', async () => {
    if (b.disabled) return;
    b.disabled = true;
    let r = null;
    try { r = await api(`/api/rosarios/${v.id}/otro`, { metodo: 'POST', cuerpo: {} }); } catch {}
    b.disabled = false;
    const nuevo = r && r.estado === 200 && r.datos.mis.find(x => !x.rezado);
    if (nuevo) { capIr('misterio', { id: v.id, numero: nuevo.numero }); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    if (r && (r.estado === 409 || r.estado === 200)) { caja.replaceChildren(capEl('p', { clase: 'ros-fin', texto: 'Ya están todos los misterios repartidos. Gracias por tu oración.' })); return; }
    capDecir(rosFallo(r), true);
  }, true, 'rosOtro');
  caja.append(capEl('div', { clase: 'cap-acciones' }, b));
  return caja;
}

// Cambia la pantalla actual por otra sin apilar: «atrás» vuelve a donde se estaba antes.
const rosSustituir = (pantalla, datos, aviso = '') => capSustituir(pantalla, datos, aviso);

// Con más de tres, «Ver a todos» abre la lista por orden de llegada (Juan, 28 dic). Solo quién se ha unido; nunca quién ha rezado.
function rosRezanContigo(v, rotulo = 'Rezan contigo') {
  if (!v.unidos.nombres.length) return null;
  const linea = capEl('p', { clase: 'ros-contigo', texto: `${rotulo}: ${capNombres(v.unidos)}` });
  if (!v.unidos.todos) return linea;
  const lista = capEl('ul', { clase: 'ros-todos', id: 'rosTodos', hidden: '' }, ...v.unidos.todos.map(n => capEl('li', { texto: n })));
  const b = capEl('button', { type: 'button', clase: 'ros-ver', 'aria-expanded': 'false', 'aria-controls': 'rosTodos', texto: 'Ver a todos', on: () => {
    lista.hidden = !lista.hidden; b.setAttribute('aria-expanded', String(!lista.hidden));
    b.textContent = lista.hidden ? 'Ver a todos' : 'Cerrar';
    linea.textContent = lista.hidden ? `${rotulo}: ${capNombres(v.unidos)}` : rotulo;
  } });
  return capEl('div', { clase: 'ros-quienes' }, linea, lista, b);
}

// Mi misterio, solo para mí: su nombre, con quién lo comparto y su estado.
function rosMiMisterio(v, m) {
  const caja = capEl('section', { clase: 'ros-mio', 'aria-label': 'Tu misterio' },
    capEl('p', { clase: 'ros-mio-t', texto: `Tu misterio: ${rosNombre(v.serie, m.numero)}` }),
    m.con.length ? capEl('p', { clase: 'ros-mio-con', texto: `Rezas el ${rosOrdinal(m.numero)} misterio junto con ${capNombres({ nombres: m.con, mas: 0 })}` }) : null,
    m.ya_rezado_por ? capEl('p', { clase: 'ros-mio-con', texto: `Este misterio ya lo ha rezado ${m.ya_rezado_por}; puedes rezarlo igualmente o elegir otro` }) : null,
    capEl('p', { clase: 'ros-mio-estado', texto: m.rezado ? 'Rezado. Gracias por acompañar.' : 'Cuando puedas, a tu ritmo.' }));
  if (!m.rezado) caja.append(capEl('div', { clase: 'cap-acciones' },
    capBoton('Rezar mi misterio', () => capIr('misterio', { id: v.id, numero: m.numero }), true)),
    capEl('button', { type: 'button', clase: 'btn link', texto: 'Elegir otro misterio', on: () => capIr('ros-cambiar', { id: v.id, de: m.numero }) }));
  return caja;
}

// Tras «Me uno»: se anuncia el misterio (y, con la Tarea 4, se ofrece la intención).
function rosDespuesDeUnirse(v) {
  const m = v.mis[0];
  if (m) capDecir(`Te toca el ${rosOrdinal(m.numero)} misterio: ${rosMisterio(v.serie, m.numero).titulo}.`);
}

/* ---------- rezar mi misterio ----------
   La escena del misterio (su dibujo y su frase del Evangelio), las 12 cuentas que se iluminan al tocarlas
   y las intenciones alrededor. Al terminar se guarda; si falla, nada se pierde y se puede volver a intentar. */
const ROS_CUENTAS = ['Padrenuestro', ...Array.from({ length: 10 }, (_, k) => `Avemaría ${k + 1} de 10`), 'Gloria'];

CAP_PANTALLAS.misterio = d => {
  const cab = capSubCab('Tu misterio');
  const hueco = capEl('div', { clase: 'ros', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  (async () => {
    let r = null;
    try { r = await api(`/api/rosarios/${d.id}`); } catch {}
    hueco.removeAttribute('aria-busy');
    if (!r || r.estado !== 200) { hueco.replaceChildren(capEstado(r && r.estado === 404 ? 'Este Rosario ya no está en La capilla.' : r ? CAP_TXT.sinServidor : 'Sin conexión. Lo verás al volver a tener red.'),
      capBoton('Volver al Rosario', () => capIr('rosario', { id: d.id }), false)); return; }
    rosRezar(r.datos, d.numero, cab, hueco);
  })();
  return [cab, capMsg(), hueco];
};

function rosRezar(v, numero, cab, hueco, desde = null) {
  const m = rosMisterio(v.serie, numero), mio = v.mis.find(x => x.numero === numero);
  cab.querySelector('h1').textContent = m.titulo;
  if (mio && mio.rezado) {   // ya rezado (p. ej. al volver atrás): no se vuelven a ofrecer las cuentas
    hueco.replaceChildren(capEl('p', { clase: 'ros-fin', texto: 'Ya has rezado este misterio. Gracias por acompañar.' }),
      capBoton('Volver al Rosario', () => rosSustituir('rosario', { id: v.id }), false));
    return;
  }
  // Lo dejó a medias hoy: se pregunta antes, como en el Rosario y la oración
  const medias = aMedias('viviente');
  if (desde === null && medias && medias.id === v.id && medias.numero === numero && Number.isInteger(medias.n) && medias.n > 0 && medias.n <= 12) {
    const h = capEl('h2', { clase: 'ros-sigue', tabindex: '-1', texto: 'Aquí sigue tu misterio.' });
    hueco.replaceChildren(h, capEl('p', { clase: 'cap-nota', texto: medias.n < 12 ? `Lo dejaste en: ${ROS_CUENTAS[medias.n]}.` : 'Ya habías rezado las 12 oraciones.' }),
      capEl('div', { clase: 'cap-acciones' }, capBoton('Seguir desde ahí', () => rosRezar(v, numero, cab, hueco, medias.n)),
        capBoton('Empezar de nuevo', () => { dejarAMedias('viviente'); rosRezar(v, numero, cab, hueco, 0); }, false)));
    h.focus({ preventScroll: true });
    return;
  }
  capRezar(hueco);   // sin la barra, con «Salir» siempre arriba y la pantalla encendida (capilla-peticiones.js)
  let hechas = desde || 0;
  const texto = capEl('div', { clase: 'ros-texto', id: 'rosTexto', hidden: '' });
  const ver = capEl('button', { type: 'button', clase: 'btn link ros-ver', 'aria-expanded': 'false', 'aria-controls': 'rosTexto', texto: 'Ver el texto' });
  const pintarTexto = () => {
    const k = Math.min(hechas, 11);
    texto.replaceChildren(capEl('p', { clase: 'ros-texto-t', texto: ROS_CUENTAS[k] }), ...CUENTA_TEXTO(k).split('\n\n').map(p => capEl('p', { texto: p })));
  };
  ver.addEventListener('click', () => { const abrir = texto.hidden; texto.hidden = !abrir; ver.setAttribute('aria-expanded', String(abrir)); if (abrir) pintarTexto(); });
  const guardar = capBoton('Rezado', null, true, 'rosRezado'); guardar.hidden = true;
  const aviso = capEl('p', { clase: 'cap-msg cap-error', role: 'status', id: 'rosAviso' });
  const cuentas = ROS_CUENTAS.map((nombre, k) => {
    const b = capEl('button', { type: 'button', clase: 'ros-cuenta-btn' + (k === 0 || k === 11 ? ' grande' : ''), 'aria-label': nombre, 'aria-pressed': 'false' });
    b.addEventListener('click', () => {
      if (hechas >= 12) return;
      const sig = cuentas[hechas]; sig.setAttribute('aria-pressed', 'true'); hechas++;   // siempre en orden, se toque la que se toque
      dejarAMedias('viviente', { id: v.id, numero, n: hechas });
      decirPaso();
      if (!texto.hidden) pintarTexto();
      if (hechas === 12) { guardar.hidden = false; guardar.focus(); }
    });
    return b;
  });
  const decirPaso = () => { estado.textContent = hechas < 12 ? `${hechas} de 12 · Ahora: ${ROS_CUENTAS[hechas]}` : 'Has rezado las 12 oraciones.'; };
  const estado = capEl('p', { clase: 'ros-paso', role: 'status', texto: `Toca cada cuenta al rezarla · Ahora: ${ROS_CUENTAS[0]}` });
  if (hechas) { cuentas.slice(0, hechas).forEach(b => b.setAttribute('aria-pressed', 'true')); decirPaso(); guardar.hidden = hechas < 12; }
  guardar.addEventListener('click', async () => {
    if (guardar.disabled) return;
    guardar.disabled = true; aviso.textContent = ''; capDecir('');
    let r = null;
    try { r = await api(`/api/rosarios/${v.id}/rezado`, { metodo: 'POST', cuerpo: { numero } }); } catch {}
    guardar.disabled = false;
    const medias = aMedias('viviente');   // si la respuesta tarda y ya se reza otro, lo de ese otro no se toca
    if (r && r.estado === 200 && medias && medias.id === v.id && medias.numero === numero) dejarAMedias('viviente');
    if (!hueco.isConnected) return;   // se ha salido mientras se guardaba: no se toca lo que esté rezando ahora
    if (r && r.estado === 200) { capDejarDeRezar({ cambia: false }); rosRezadoCierre(r.datos, hueco); return; }
    if (r && r.estado === 401) { capSesionCaducada('Para guardarlo, tienes que volver a entrar. Lo que has rezado no se pierde.'); return; }
    aviso.textContent = rosYaNo(r) ? 'Este Rosario ya se ha cerrado. Tu oración ha acompañado igual.' : 'No se ha podido guardar. Inténtalo de nuevo.';
    aviso.scrollIntoView({ block: 'nearest' });   // junto al botón: arriba, la pantalla saltaba y el botón se perdía de vista (Sesento y Fidelio)
  });
  hueco.replaceChildren(...[
    capEl('section', { clase: 'ros-escena ros-misterio' },
      capEl('img', { clase: 'ros-dibujo', src: `img/misterios/${String(m.global).padStart(2, '0')}.png`, alt: m.titulo, width: '520', height: '390' }),
      capEl('p', { clase: 'ros-nombre', texto: rosNombre(v.serie, numero).split(' · ')[0] }),
      capEl('blockquote', { clase: 'ros-cita' }, capEl('p', { texto: `«${m.cita}»` }), capEl('cite', { texto: m.ref })),
      capEl('p', { clase: 'ros-idea', texto: m.idea })),
    mio && mio.con.length ? capEl('p', { clase: 'ros-mio-con', texto: `Rezas el ${rosOrdinal(numero)} misterio junto con ${capNombres({ nombres: mio.con, mas: 0 })}` }) : null,
    mio && mio.ya_rezado_por ? capEl('p', { clase: 'ros-mio-con', texto: `Este misterio ya lo ha rezado ${mio.ya_rezado_por}; puedes rezarlo igualmente o elegir otro` }) : null,
    capEl('section', { clase: 'ros-rezo', 'aria-label': 'Las cuentas del misterio' },
      capEl('div', { clase: 'ros-decena' }, ...cuentas), estado, ver, texto, capEl('div', { clase: 'cap-acciones' }, guardar), aviso),
    capEl('section', { clase: 'ros-escena ros-intenciones', 'aria-label': 'Por qué rezamos' }, rosCorona(v.intenciones))].filter(Boolean));
}

// Cierre que tranquiliza; la cuenta sube y se engarza (sin vuelo con «Reducir movimiento»).
function rosRezadoCierre(v, hueco) {
  const gracias = rosPropia(v) ? 'Tu misterio está rezado. Gracias por rezar con la familia.'
    : v.autor ? `Tu misterio está rezado. ${v.autor} ya sabe que le acompañas.` : 'Tu misterio está rezado. Quien lo pidió ya sabe que le acompañas.';
  const pregunta = capEl('div', { clase: 'ros-otro' });
  if (v.abierto && !v.completo) {
    const si = capBoton('Sí, otro', async () => {
      if (si.disabled) return;
      si.disabled = true;
      let r = null;
      try { r = await api(`/api/rosarios/${v.id}/otro`, { metodo: 'POST', cuerpo: {} }); } catch {}
      si.disabled = false;
      const nuevo = r && r.estado === 200 && r.datos.mis.find(x => !x.rezado);
      if (nuevo) { rosSustituir('misterio', { id: v.id, numero: nuevo.numero }); return; }
      if (r && (r.estado === 409 || r.estado === 200)) { pregunta.replaceChildren(capEl('p', { clase: 'ros-fin', texto: 'Ya están todos los misterios repartidos. Gracias por tu oración.' })); return; }
      capDecir(rosFallo(r), true);
    }, true);
    pregunta.append(capEl('p', { clase: 'ros-pregunta', texto: '¿Quieres rezar otro misterio?' }), capEl('div', { clase: 'cap-acciones' }, si,
      capBoton('Volver al Rosario', () => rosSustituir('rosario', { id: v.id }), false)));
  } else pregunta.append(capBoton('Volver al Rosario', () => rosSustituir('rosario', { id: v.id }), false));
  hueco.replaceChildren(
    capEl('section', { clase: 'ros-escena ros-cierre-escena' },
      capEl('span', { clase: 'ros-cuenta ros-engarza', 'aria-hidden': 'true' }),
      capEl('p', { clase: 'ros-crece-txt', role: 'status', texto: gracias }),
      v.completo ? capEl('p', { clase: 'ros-contigo', texto: '¡Rosario completo! Entre todos habéis rezado el Rosario.' }) : null),
    pregunta);
  const t = hueco.querySelector('.ros-crece-txt'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
}

/* ---------- mi intención ----------
   Quien escribió la petición cambia la suya con «Cambiar el texto»; aquí, los demás unidos.
   El Rosario a una hora (capilla-hora.js) la usa con su propia dirección. */
function rosMiIntencion(v, cab, hueco, ofrecer, { base = `/api/rosarios/${v.id}`, pintar = x => rosPintar(x, cab, hueco), guardada = 'Tu intención ya es una rosa más en la corona.', avisaremos = ' Avisaremos a quienes rezan este Rosario; el aviso no dice qué has pedido.', clave } = {}) {
  if (!v.abierto || !v.unido || rosPropia(v)) return null;
  const mia = v.intenciones.find(i => i.mia);
  // Lo escrito se guarda en el móvil (capMedias) con la clave de este Rosario, para que no se pierda al dar «atrás».
  const medias = capMedias(clave), borrador = medias.texto ? { texto: medias.texto, anonima: medias.anonima } : {};
  let recuperado = !!medias.texto;
  const apuntar = () => { if (borrador.texto) medias.guardar(borrador.texto, borrador.anonima); else medias.olvidar(); };
  const caja = capEl('section', { clase: 'ros-mia', 'aria-label': 'Lo que llevas' });
  const botones = () => {
    caja.replaceChildren();
    if (ofrecer && !mia) caja.append(capEl('p', { clase: 'ros-pregunta', texto: '¿Quieres añadir tu intención?' }),
      capEl('p', { clase: 'cap-opc-sub', texto: 'Se rezará también por lo que llevas. Puedes hacerlo ahora o más tarde.' }));
    const fila = capEl('div', { clase: 'cap-acciones' });
    if (!mia) {
      fila.append(capBoton('Añadir mi intención', abrir, !!ofrecer));
      if (ofrecer) fila.append(capBoton('Ahora no', () => { ofrecer = false; botones(); }, false));
    } else fila.append(capBoton('Cambiar mi intención', abrir, false),
      capBoton('Retirar mi intención', retirar, false));
    caja.append(fila);
  };
  // «Sin mi nombre» se recuerda aunque no se haya tocado el texto; «Con mi nombre», no: una intención sin nombre nunca lo gana sola
  const elegirNombre = (s, texto) => {
    const igual = texto.trim() === (mia ? mia.texto.trim() : '');
    borrador.anonima = s; if (texto.trim() && (!igual || (s && !(mia && mia.autor === null)))) borrador.texto = texto; else delete borrador.texto;
    apuntar();
  };
  const olvidar = () => { delete borrador.texto; delete borrador.anonima; recuperado = false; medias.olvidar(); };
  const abrir = () => formulario(true);
  const formulario = enfocar => {
    const area = capEl('textarea', { id: 'rosIntencion', rows: '4', 'aria-describedby': 'rosCuenta' });
    area.value = borrador.texto || (mia ? mia.texto : '');
    const contador = capEl('p', { clase: 'cap-contador', id: 'rosCuenta' });
    const contar = () => { const n = capLargo(area.value); contador.textContent = `${n} de ${CAP_MAX}`; contador.classList.toggle('cap-error', n > CAP_MAX); area.setAttribute('aria-invalid', String(n > CAP_MAX)); };
    area.addEventListener('input', () => { borrador.texto = area.value; apuntar(); contar(); }); contar();
    if (!borrador.texto) delete borrador.anonima;   // sin nada escrito, manda lo que está guardado
    let anonima = borrador.anonima ?? (mia ? mia.autor === null : false);
    // Se ve quién se ha unido: siendo pocos, una intención sin nombre se puede adivinar. Se dice al elegirlo.
    const aviso = capEl('p', { clase: 'cap-aviso-anon', id: 'rosAvisoAnon', texto: 'No se dirá que es tuya. Si sois pocos en este Rosario, alguien podría imaginarlo.' });
    aviso.hidden = !anonima;
    const sinNombre = capOpcion('radio', 'rosNombre', 'rosSinNombre', 'Sin mi nombre', anonima, () => { anonima = true; elegirNombre(true, area.value); aviso.hidden = false; });
    sinNombre.querySelector('input').setAttribute('aria-describedby', 'rosAvisoAnon');
    const guardar = capBoton('Guardar mi intención', async () => {
      const n = capLargo(area.value);
      if (!n) { capDecir('Escribe primero tu intención.', true); area.focus(); return; }
      if (n > CAP_MAX) { capDecir(`Es un poco largo: como mucho ${CAP_MAX} letras.`, true); area.focus(); return; }
      if (guardar.disabled) return;
      guardar.disabled = true;
      let r = null;
      try { r = await api(`${base}/intencion`, { metodo: 'PUT', cuerpo: { texto: area.value.trim(), anonima } }); } catch {}
      guardar.disabled = false;
      // «Avisaremos» solo con una intención nueva: al cambiarla no se avisa, y no se promete lo que no pasa (Versiono).
      if (r && r.estado === 200) { olvidar(); pintar(r.datos); capDecir(guardada + (mia ? '' : avisaremos)); if (!mia && avisaremos) capALaVista($('#capMsg')); return; }   // que se vea (Experiencio)
      if (r && r.estado === 401) { capSesionCaducada(); return; }
      if (rosYaNo(r) || (r && r.estado === 409)) { capDecir('Este Rosario ya ha terminado y no admite más intenciones. Puedes copiar lo escrito y pedir oración con ello.', true); return; }
      capDecir(CAP_FALLO_GUARDAR, true);
    }, true);
    caja.replaceChildren(...(recuperado ? [capNotaSigue()] : []),
      capCampo('rosIntencion', 'Tu intención', area, contador),
      capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿Con tu nombre?' }),
        capOpcion('radio', 'rosNombre', 'rosConNombre', 'Con mi nombre', !anonima, () => { anonima = false; elegirNombre(false, area.value); aviso.hidden = true; }),
        sinNombre, capEl('div', { 'aria-live': 'polite' }, aviso)),
      capEl('div', { clase: 'cap-acciones' }, guardar, capBoton('Cancelar', () => { olvidar(); botones(); }, false)));
    if (enfocar) area.focus();
  };
  const retirar = async () => {
    if (!await capConfirmar('¿Retirar tu intención?', 'Se borrará para todos los que rezan este Rosario.', 'Retirar')) return;
    let r = null;
    try { r = await api(`${base}/intencion`, { metodo: 'DELETE' }); } catch {}
    if (r && r.estado === 200) { pintar(r.datos); capDecir('Has retirado tu intención.'); return; }
    capDecir(rosFallo(r), true);
  };
  if (borrador.texto) formulario(false); else botones();   // lo que se estaba escribiendo sigue ahí al redibujar
  return caja;
}

/* ---------- elegir otro misterio ----------
   Se ven todos por su nombre, sin marcar cuáles están libres: marcarlos diría cuántos faltan.
   Si el elegido ya lo reza otra persona, se dice con calma y se elige otro. */
CAP_PANTALLAS['ros-cambiar'] = d => {
  const hueco = capEl('div', { clase: 'ros', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  (async () => {
    let r = null;
    try { r = await api(`/api/rosarios/${d.id}`); } catch {}
    hueco.removeAttribute('aria-busy');
    if (!r || r.estado !== 200) { hueco.replaceChildren(capEstado(r ? CAP_TXT.sinServidor : 'Sin conexión. Lo verás al volver a tener red.')); return; }
    const v = r.datos;
    const elegir = async (numero, boton) => {
      if (numero === d.de) { history.back(); return; }
      if (boton.disabled) return;
      boton.disabled = true;
      let x = null;
      try { x = await api(`/api/rosarios/${v.id}/misterio`, { metodo: 'POST', cuerpo: { de: d.de, numero } }); } catch {}
      boton.disabled = false;
      if (x && x.estado === 200) {
        capNav.siguiente = { pantalla: 'rosario', datos: { id: v.id }, aviso: `Ahora tu misterio es el ${rosOrdinal(numero)}: ${rosMisterio(v.serie, numero).titulo}.` };
        history.back(); return;
      }
      capDecir(x && x.datos && x.datos.error === 'ocupado' ? 'Ese misterio ya lo reza otra persona. Elige otro.' : rosFallo(x), true);
    };
    hueco.replaceChildren(capEl('p', { clase: 'cap-opc-sub', texto: 'Elige el misterio que quieres rezar.' }),
      capEl('div', { clase: 'ros-elegir' }, ...Array.from({ length: v.misterios }, (_, k) => {
        const b = capEl('button', { type: 'button', clase: 'btn ros-elegir-btn' + (k + 1 === d.de ? ' actual' : ''), texto: rosNombre(v.serie, k + 1) + (k + 1 === d.de ? ' (el tuyo)' : '') });
        b.addEventListener('click', () => elegir(k + 1, b));
        return b;
      })));
  })();
  return [capSubCab('Elegir otro misterio'), capMsg(), hueco];
};

/* ---------- convocar: el paso 3 de «Rezar un Rosario juntos» ----------
   Tamaño (5 o 20), serie (con 5) y plazo, con la hora real de cierre que da el servidor. */
const ROS_PLAZOS = [['dia', 'Un día', 24], ['tres', 'Tres días', 72], ['semana', 'Una semana', 168], ['fecha', 'Elegir fecha', null]];
function rosConvocarPaso3(b) {
  if (!b.misterios) b.misterios = (b.invitados || 1) >= 10 ? 20 : 5;
  if (!b.serie) b.serie = misteriosDeHoy();
  if (!b.plazo) b.plazo = 'dia';
  const hoy = todayISO(), mas = n => { const d = new Date(hoy + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const cierre = capEl('p', { clase: 'ros-cierre', 'aria-live': 'polite' });
  const sugerencia = capEl('p', { clase: 'cap-opc-sub', texto: 'Con 20 misterios suele venir bien más tiempo.' });
  const fecha = capEl('input', { type: 'date', id: 'rosFecha', min: mas(1), max: mas(30) });
  if (b.fecha) fecha.value = b.fecha;
  const campoFecha = capCampo('rosFecha', 'Día del cierre', fecha);
  const series = capEl('div', { clase: 'cap-sub-opc' }, ...ROS_SERIES.map(s => capOpcion('radio', 'rosSerie', `rosS-${s}`, `Misterios ${s}`, b.serie === s, () => { b.serie = s; })));
  const plazoDe = () => { const p = ROS_PLAZOS.find(x => x[0] === b.plazo); return p[2] ? { horas: p[2] } : b.fecha ? { fecha: b.fecha } : null; };
  let pedido = 0;
  const actualizar = async () => {
    series.hidden = b.misterios !== 5; sugerencia.hidden = b.misterios !== 20; campoFecha.hidden = b.plazo !== 'fecha';
    const p = plazoDe(), mio = ++pedido;
    if (!p) { cierre.textContent = 'Elige el día en que termina.'; return; }
    let r = null;
    try { r = await api('/api/rosarios/plazo?' + new URLSearchParams(p)); } catch {}
    if (mio !== pedido) return;
    cierre.textContent = r && r.estado === 200 ? rosCierreTxt(r.datos.cierre) + '. La noche no cuenta: el tiempo solo corre de día.' : '';
  };
  fecha.addEventListener('change', () => { b.fecha = fecha.value; actualizar(); });
  const enviar = capBoton('Convocar el Rosario', async () => {
    const plazo = plazoDe();
    if (!plazo) { capDecir('Elige el día en que termina.', true); fecha.focus(); return; }
    if (enviar.disabled) return;
    enviar.disabled = true;
    const cuerpo = { ...(b.peticion ? { peticion: b.peticion } : { texto: b.texto, para: b.para, anonima: b.anonima }), misterios: b.misterios, ...(b.misterios === 5 ? { serie: b.serie } : {}), plazo };
    let r = null;
    try { r = await api('/api/rosarios', { metodo: 'POST', cuerpo }); } catch {}
    enviar.disabled = false;
    if (r && r.estado === 201) {
      contar('capilla-rosario-convocar');
      enviar.disabled = true;
      // El Rosario ocupa el sitio del formulario: «atrás» vuelve a la entrada.
      capTrasEnviar('rosario', () => rosSustituir('rosario', { id: r.datos.id }, 'Rosario convocado. Ya puedes rezar el primer misterio.')); return;
    }
    if (r && r.estado === 409 && r.datos.error === 'ya-hay') { capSustituir('rosario', { id: r.datos.id }, 'Ya hay un Rosario por esta petición: es este.'); return; }
    if (r && (r.estado === 404 || r.estado === 409)) { capDecir('Esta petición ya no está pidiendo oración.', true); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    if (r && r.estado === 429) { capDecir(r.datos && r.datos.error === 'muchos-rosarios' ? 'Ya tienes dos Rosarios abiertos. Cuando se cierre uno, podrás convocar otro.'
      : 'Por hoy ya has compartido bastante. Podrás hacerlo de nuevo mañana; lo escrito sigue aquí.', true); return; }
    capDecir('No se ha podido convocar. Inténtalo de nuevo.', true);
  }, true, 'rosConvocar');
  const nodos = [
    capSubCab('Rezar un Rosario juntos', b.peticion ? capAtras : () => capPaso(2)),
    b.peticion ? null : capEl('p', { clase: 'cap-paso', texto: 'Paso 3 de 3' }),
    capEl('blockquote', { clase: 'cap-cita', texto: b.texto }),
    capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿Cuántos misterios?' }),
      capOpcion('radio', 'rosTam', 'rosT5', 'Un Rosario (5 misterios)', b.misterios === 5, () => { b.misterios = 5; actualizar(); }),
      series,
      capOpcion('radio', 'rosTam', 'rosT20', 'El Rosario completo (20 misterios)', b.misterios === 20, () => { b.misterios = 20; actualizar(); }),
      sugerencia),
    capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿Hasta cuándo?' }),
      ...ROS_PLAZOS.map(([k, t]) => capOpcion('radio', 'rosPlazo', `rosP-${k}`, t, b.plazo === k, () => { b.plazo = k; actualizar(); })),
      campoFecha, cierre),
    capEl('p', { clase: 'cap-resumen', texto: 'Cada uno rezará un misterio desde su casa, cuando pueda.' }),
    // Fijo, solo el botón: con la letra grande, la frase taparía las opciones.
    capEl('div', { clase: 'cap-pie-fijo' }, capMsg(), capEl('div', { clase: 'cap-pie-btns' }, enviar)),
  ];
  actualizar();
  return nodos;
}

/* ---------- lo que ve quien convoca ---------- */
function rosConvoca(v, cab, hueco) {
  const c = v.convoca; if (!c) return null;
  if (!v.abierto && !rosPropia(v)) return null;   // dar gracias es cosa de quien pidió
  const caja = capEl('section', { clase: 'ros-convoca', 'aria-label': 'Tu Rosario' });
  if (!v.abierto) {
    caja.append(capEl('p', { texto: '¿Quieres dar gracias por lo que ha pasado?' }),
      capEl('button', { type: 'button', clase: 'btn', on: () => capIr('detalle', { id: v.peticion_id }) }, capEl('span', { 'aria-hidden': 'true', texto: '🙌 ' }), 'Dar gracias'));
    return caja;
  }
  if (c.quedan > 0) caja.append(capEl('p', { clase: 'ros-quedan', texto: `Quedan ${capPlural(c.quedan, 'misterio', 'misterios')} por rezar` }),
    capEl('p', { clase: 'cap-opc-sub', texto: 'Solo lo ves tú. Nadie sabe de quién son.' }));
  const fila = capEl('div', { clase: 'cap-acciones' });
  if (c.quedan > 0 && c.puede_ayuda) {
    const ayuda = capBoton('Pedir ayuda para terminarlo', async () => {
      if (ayuda.disabled) return;
      ayuda.disabled = true;
      let r = null;
      try { r = await api(`/api/rosarios/${v.id}/ayuda`, { metodo: 'POST', cuerpo: {} }); } catch {}
      ayuda.disabled = false;
      if (r && (r.estado === 200 || r.estado === 429)) { if (r.estado === 200) rosPintar(r.datos, cab, hueco); capDecir('Has pedido ayuda. Mañana podrás volver a pedirla.'); return; }
      capDecir('No se ha podido. Inténtalo de nuevo.', true);
    }, true);
    fila.append(ayuda);
  } else if (c.quedan > 0) caja.append(capEl('p', { clase: 'cap-opc-sub', texto: 'Has pedido ayuda hoy. Mañana podrás volver a pedirla.' }));
  if (c.puede_alargar) {
    const alargar = capBoton('Alargar el plazo', () => {
      let ocupado = false;
      const elegir = horas => async () => {
        if (ocupado) return;
        ocupado = true; opciones.querySelectorAll('button').forEach(b => { b.disabled = true; });
        let r = null;
        try { r = await api(`/api/rosarios/${v.id}/alargar`, { metodo: 'POST', cuerpo: { horas } }); } catch {}
        ocupado = false; opciones.querySelectorAll('button').forEach(b => { b.disabled = false; });
        if (r && r.estado === 200) { rosPintar(r.datos, cab, hueco); capDecir(rosCierreTxt(r.datos.cierre_en) + '.'); return; }
        if (r && r.estado === 409) {   // ya estaba alargado: se vuelve a pintar como está, sin error
          let x = null; try { x = await api(`/api/rosarios/${v.id}`); } catch {}
          if (x && x.estado === 200) { rosPintar(x.datos, cab, hueco); return; }
        }
        capDecir('No se ha podido. Inténtalo de nuevo.', true);
      };
      const opciones = capEl('div', { clase: 'ros-alargar' }, capEl('p', { clase: 'cap-opc-sub', texto: 'Solo se puede alargar una vez.' }),
        capBoton('Un día más', elegir(24), false), capBoton('Tres días más', elegir(72), false), capBoton('Una semana más', elegir(168), false));
      alargar.replaceWith(opciones);
    }, false);
    fila.append(alargar);
  }
  if (fila.childElementCount) caja.append(fila);
  return caja;
}

/* ---------- Rezar juntos: los Rosarios en marcha, empezar uno y la memoria (Juan, 23 dic) ---------- */
// Una línea de la lista: la intención, el avance y lo mío. Toda la línea abre el Rosario.
function rosFila(x) {
  const quien = x.tuyo ? 'lo pediste tú' : x.autor ? `lo pidió ${x.autor}` : 'lo pidió alguien de la familia';
  const mio = x.misterio_pendiente ? ' · tu misterio, pendiente' : x.mis_rezados.length ? ' · tu misterio, rezado' : '';
  const avance = x.rezados ? `${x.rezados} de ${x.misterios} rezados` : 'Acaba de empezar';
  return capEl('button', { type: 'button', clase: 'ros-fila', on: () => capIr('rosario', x.intencion_nueva ? { id: x.id, ver: 'nueva' } : { id: x.id }) },   // si dice «Una intención nueva», lleva a ella (Sesento)
    capEl('span', { clase: 'ros-fila-c' },
      capEl('span', { clase: 'ros-fila-t', texto: x.texto || 'Rosario de la familia' }),
      rosFilaCuentas(x.rezados, x.misterios, 'ros-cuentas ros-mini'),
      capEl('span', { clase: 'ros-fila-s', texto: `${avance} · ${quien}${mio}` }),
      x.intencion_nueva ? capEl('span', { clase: 'ros-fila-s recien-t', texto: 'Una intención nueva' }) : null),
    capEl('span', { clase: 'ros-fila-fl', 'aria-hidden': 'true', texto: '›' }));
}

// Carga una lista y la pinta; sin red o con error, un aviso tranquilo y «Reintentar».
function rosCargarLista(ruta, hueco, pintar) {
  const cargar = async () => {
    hueco.setAttribute('aria-busy', 'true');
    hueco.replaceChildren(capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
    let r = null;
    try { r = await api(ruta); } catch {}
    if (!hueco.isConnected) return;
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    if (!r || r.estado !== 200 || !Array.isArray(r.datos)) {
      hueco.removeAttribute('aria-busy');
      hueco.replaceChildren(capEstado(r ? 'No se ha podido cargar ahora. Inténtalo de nuevo en un rato.' : 'Sin conexión. Lo verás al volver a tener red.'), capBoton('Reintentar', cargar, false));
      return;
    }
    const nodos = await pintar(r.datos);
    if (!hueco.isConnected) return;
    hueco.removeAttribute('aria-busy'); hueco.replaceChildren(...nodos);
  };
  cargar();
}

CAP_PANTALLAS.juntos = () => {
  capJuntosVistos();   // lo que avisaba (tu misterio, el primer día de una novena) ya se ha visto
  // Las novenas (capilla-novenas.js) van delante de los Rosarios, y su «Empezar» entre los dos de siempre.
  const novenas = capEl('div', { clase: 'nv-lista-marcha' });
  const enMarcha = capEl('div', { clase: 'ros-lista-marcha' });
  rosCargarLista(intRuta('/api/rosarios', 'ros'), enMarcha, async lista => {
    const h = await horasLista(), horas = h || [], abiertos = lista.filter(x => x.abierto);   // capilla-hora.js: van primero, tienen hora
    // La invitación solo si no hay nada en marcha: ni Rosarios ni novenas (que pueden llegar antes o después).
    if (!h) return [horaNoSeSabe(), ...abiertos.map(rosFila)];
    return horas.length || abiertos.length ? [...horas.map(horaFila), ...abiertos.map(rosFila)] : novenas.childElementCount ? []
      : [capEl('p', { clase: 'ros-invita', texto: 'Cada uno reza desde su casa, un misterio del Rosario o un día de una novena, y entre todos se completa.' })];
  });
  const tiles = capEl('div', { clase: 'cap-tiles dos' },
    capEl('button', { type: 'button', clase: 'cap-tile ancho', on: () => capIr('pedir', { estado: 'rosario' }) },
      capEl('span', { clase: 'cap-tile-i', 'aria-hidden': 'true', texto: '📿' }), capEl('span', { clase: 'cap-tile-x', texto: 'Rosario viviente' }),
      capEl('span', { clase: 'cap-tile-s', texto: 'Cada uno su misterio, a su ritmo' })),
    capEl('button', { type: 'button', clase: 'cap-tile ancho hora', on: () => capIr('pedir', { estado: 'hora' }) },
      capEl('span', { clase: 'cap-tile-i', 'aria-hidden': 'true', texto: '🕯️' }), capEl('span', { clase: 'cap-tile-x', texto: 'Rosario a una hora' }),
      capEl('span', { clase: 'cap-tile-s', texto: 'Todos a la vez, cada uno desde su casa' })));
  if (typeof nvEnJuntos === 'function') nvEnJuntos(novenas, tiles);
  const enlace = (texto, pantalla) => capEl('button', { type: 'button', clase: 'ros-memoria-enl', on: () => capIr(pantalla) },
    capEl('span', { texto }), capEl('span', { 'aria-hidden': 'true', texto: '›' }));
  return [capSubCab('Rezar juntos'), capMsg(),
    capEl('section', { 'aria-labelledby': 'rosMarchaT' }, capEl('h2', { clase: 'ros-k', id: 'rosMarchaT', texto: 'En marcha' }), novenas, enMarcha),
    capEl('section', { 'aria-labelledby': 'rosEmpezarT' }, capEl('h2', { clase: 'ros-k', id: 'rosEmpezarT', texto: 'Empezar uno' }), tiles),
    enlace('Rosarios ya rezados', 'ros-memoria'), enlace('Novenas ya rezadas', 'nv-memoria')];
};

// La memoria: lo rezado entre todos y lo mío, para dar gracias. Nunca lo que faltó.
function rosMem(x) {
  const mes = new Date(x.cerrado_en).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', month: 'long' });
  const quien = x.tuyo ? 'lo pediste tú' : x.autor ? `lo pidió ${x.autor}` : 'lo pidió alguien de la familia';
  const juntos = x.rezados === x.misterios ? 'Entre todos rezasteis el Rosario completo.'
    : x.rezados ? `Entre todos rezasteis ${capPlural(x.rezados, 'misterio', 'misterios')}.` : 'Gracias por uniros en oración.';
  const mios = x.mis_rezados.map(n => rosMisterio(x.serie, n).titulo);
  return capEl('button', { type: 'button', clase: 'ros-mem', on: () => capIr('rosario', { id: x.id }) },
    capEl('span', { clase: 'ros-mem-f', texto: `${mes.charAt(0).toUpperCase()}${mes.slice(1)} · ${quien}` }),
    capEl('span', { clase: 'ros-mem-t', texto: x.texto || 'Rosario de la familia' }),
    capEl('span', { clase: 'ros-mem-p' }, capEl('span', { 'aria-hidden': 'true', texto: '🌹 ' }), juntos),
    mios.length ? capEl('span', { clase: 'ros-mem-mio', texto: `Tú rezaste: ${mios.join('; ')}` }) : null);
}

CAP_PANTALLAS['ros-memoria'] = () => {
  const lista = capEl('div', { clase: 'ros-lista-mem' });
  rosCargarLista('/api/rosarios?cerrados=1', lista, async l => {
    const h = await horasLista(true), horas = h || [], cuando = x => x.cerrado_en || x.empieza_en;
    const todo = [...l.map(x => [cuando(x), rosMem(x)]), ...horas.map(x => [cuando(x), horaMem(x)])].sort((a, b) => b[0].localeCompare(a[0])).map(x => x[1]);
    if (!h) return [...todo, horaNoSeSabe('No se han podido ver los Rosarios a una hora.')];
    return todo.length ? todo : [capEl('p', { clase: 'ros-invita', texto: 'Aquí quedarán los Rosarios que recéis juntos, para dar gracias por ellos.' })];
  });
  return [capSubCab('Rosarios ya rezados'), capMsg(), capEl('p', { clase: 'ros-mem-intro', texto: 'Lo que hemos rezado juntos. Para dar gracias.' }), lista];
};

/* ---------- en Hoy: «Tienes un misterio en La capilla» ----------
   Una línea discreta, sin cuenta atrás ni prisa, solo para quien está en La capilla y solo si es verdad.
   Sin red o con error no se dice nada: Hoy sigue siendo la oración personal. */
function rosLineaHoy(box) {
  if (capLeer('pl-capilla-estado') !== 'miembro') return;
  apiCompartida('/api/rosarios').then(r => {
    if (!r || r.estado !== 200 || !Array.isArray(r.datos) || !box.isConnected) return;
    const pendiente = r.datos.find(x => x.misterio_pendiente);
    if (!pendiente || box.querySelector('.ros-misterio')) return;   // Hoy puede dibujarse dos veces
    const b = filaAncha('📿', 'Rosario viviente', 'Tienes un misterio en La capilla', async () => {
      await abrirCapilla();
      if (cap.vista === 'miembro') capIr('rosario', { id: pendiente.id });
    });
    b.classList.add('ros-hoy', 'ros-misterio'); box.append(b);
  }).catch(() => {});
}
