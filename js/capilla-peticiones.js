/* capilla-peticiones.js — La capilla por dentro, para quien ya forma parte (Fase 1B):
   listas de peticiones y acciones de gracias, velas, detalle y los números de cada tarjeta.
   La entrada, los cierres y «Un rato por todos» están en capilla-entrada.js.
   Usa lo común de capilla.js (api, capEl, capCabecera, pintarCapilla…). Todo texto que llega del
   servidor se pinta con textContent. Nada de esto se guarda en el móvil: sin conexión, se dice. */
'use strict';

/* ---------- navegación dentro de La capilla ----------
   Cada pantalla apila una entrada en el historial: el «atrás» del móvil vuelve a la anterior. */
const capNav = { pantalla: 'portada', datos: {}, n: 0 };
function capIr(pantalla, datos = {}) {
  capVelaEnviar();
  // Dónde estaba la pantalla que se deja: al volver a la lista, se sigue por la misma petición.
  try { if (history.state && history.state.capilla) history.replaceState({ ...history.state, y: Math.round(scrollY) }, ''); } catch {}
  capNav.y = 0;
  capNav.pantalla = pantalla; capNav.datos = datos; capNav.n++;
  try { history.pushState({ capilla: 1, pantalla, datos, n: capNav.n }, ''); } catch {}
  capNav.foco = true;
  pintarCapilla(); scrollTo(0, 0);
}
// Cambia la pantalla actual por otra sin apilar: «atrás» vuelve a donde se estaba antes.
function capSustituir(pantalla, datos = {}, aviso = '') {
  capVelaEnviar();
  capNav.pantalla = pantalla; capNav.datos = datos; capNav.aviso = aviso; capNav.foco = true;
  try { history.replaceState({ capilla: 1, pantalla, datos, n: capNav.n }, ''); } catch {}
  pintarCapilla(); scrollTo(0, 0);
}
// Llamada desde el popstate de capilla.js con el estado al que se ha vuelto.
function capVolverA(s) {
  capVelaEnviar();
  if (capNav.alLlegar && s && s.capilla) { const sigue = capNav.alLlegar; capNav.alLlegar = null; capNav.n = s.n || 0; sigue(); return; }   // tras enviar (capTrasEnviar)
  // «Un rato por todos» sale siempre a la entrada, también si se llegó desde «Ya no lo llevas solo», que invitaría otra vez al rato
  if (capNav.pantalla === 'rato') {
    if (capNav.ratoEmpezado) { capNav.ratoEmpezado = false; capNav.ratoAMedias = true; }   // lo dice la entrada, una vez
    capNav.aEntrada = true;
    if (s.n) { capNav.n = s.n; capNav.pantalla = 'cierre'; history.go(-s.n); return; }
  }
  if (capNav.siguiente && s && s.capilla) {
    const { pantalla, datos, aviso } = capNav.siguiente; capNav.siguiente = null;
    s = { ...s, pantalla, datos };
    try { history.replaceState(s, ''); } catch {}
    capNav.aviso = aviso;
  }
  // Tocar «La capilla» lleva a la entrada, aunque se hubiera entrado por otra pantalla («Mis grupos», desde los Ajustes)
  if (capNav.aEntrada) { capNav.aEntrada = false; s = { capilla: 1, n: s.n || 0 }; try { history.replaceState(s, ''); } catch {} }
  capNav.pantalla = s.pantalla || 'portada'; capNav.datos = s.datos || {}; capNav.n = s.n || 0; capNav.foco = true;
  capNav.y = capNav.pantalla === 'peticiones' ? s.y || 0 : 0;   // la lista baja hasta ahí cuando está pintada
  // Primero arriba y luego se pinta: así no se cambia la página bajo un desplazamiento a medias. Y otra vez, por si el móvil la mueve.
  if (cap.vista === 'miembro') { scrollTo(0, 0); pintarCapilla(); requestAnimationFrame(() => { if (cap.abierta && !capNav.y) scrollTo(0, 0); }); }
}
const capAtras = () => history.back();
// Tras quitar un Rosario o una novena: a su petición. Si se venía de ella, se vuelve atrás: si no, «atrás» la enseñaría dos veces.
function capAPeticion(id, aviso) {
  if (capNav.datos.de === id) { capNav.aviso = aviso; capAtras(); } else capSustituir('detalle', { id }, aviso);
}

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
  if (error && texto) capALaVista(m);
}
// Un aviso de error se tiene que ver: si queda fuera de la pantalla o debajo de la barra, se trae al centro.
// En los formularios largos no hace falta: el aviso va en el pie fijo, junto al botón que ha fallado.
function capALaVista(m) {
  const fija = document.querySelector('.cap-salir'), techo = fija ? fija.getBoundingClientRect().bottom : 0;   // «Salir», mientras se reza
  const r = m.getBoundingClientRect(), barra = document.querySelector('.tabbar');
  const suelo = barra && barra.offsetHeight ? barra.getBoundingClientRect().top : innerHeight;
  if (r.top < techo || r.bottom > suelo) m.scrollIntoView({ block: 'center' });
}

/* ---------- rezar sin distracciones (T104) ----------
   Mientras se reza («Un rato por todos», el misterio y el día de la novena) se quita la barra de abajo, «Salir» queda fijo arriba
   y la pantalla no se apaga. Se llama cuando ya hay algo que rezar: cargando, vacío o con error, la barra sigue. */
let capRezo = null;   // lo que se está rezando; vacío al terminar o salir
let capLuz = null;
const capApagarLuz = () => { const l = capLuz; capLuz = null; try { l?.release()?.catch?.(() => {}); } catch {} };
function capRezar(hueco) {
  if (capRezo === hueco || !hueco.isConnected) return;
  capRezo = hueco;
  if (audio.state !== 'idle') stopReading();   // las lecturas en voz alta: su botón de parar está en la barra que se quita (voz.js)
  let saliendo = false;   // dos toques seguidos no retroceden dos pantallas
  document.body.classList.add('cap-rezando');
  $('#capIn .cap-sub').before(capEl('div', { clase: 'cap-salir' },
    capEl('button', { type: 'button', on: () => { if (saliendo) return; saliendo = true; capAtras(); } }, capEl('span', { 'aria-hidden': 'true', texto: '‹ ' }), 'Salir')));
  capPedirLuz();
}
// Al salir o terminar, la barra y el «‹» de siempre aparecen justo bajo el dedo: el segundo toque de un doble toque, en el mismo sitio, no cuenta.
const capToque = { x: 0, y: 0, hasta: 0 };
document.addEventListener('click', e => {
  if (!e.detail) return;   // con el teclado o el lector de pantalla no hay dedo
  if (performance.now() < capToque.hasta && Math.hypot(e.clientX - capToque.x, e.clientY - capToque.y) < 40) { e.preventDefault(); e.stopPropagation(); return; }
  capToque.x = e.clientX; capToque.y = e.clientY;
}, true);
function capDejarDeRezar({ cambia = true } = {}) {   // cambia: se pasa a otra pantalla; el cierre del misterio sale en la misma, tras contestar el servidor
  if (capRezo && cambia) capToque.hasta = performance.now() + 400;
  capRezo = null; capApagarLuz();
  document.body.classList.remove('cap-rezando');
  $('#capIn .cap-salir')?.remove();
}
function capPedirLuz() {
  const h = capRezo, sigue = () => h && h === capRezo && h.isConnected;
  if (!sigue() || !navigator.wakeLock) return;
  try {
    navigator.wakeLock.request('screen').then(l => {
      if (!sigue()) { l.release().catch(() => {}); return; }   // ya se ha salido
      capApagarLuz(); capLuz = l;
    }).catch(() => {});
  } catch {}
}
// El móvil suelta la luz al cambiar de app: se vuelve a pedir al regresar.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') capPedirLuz(); });

// Pide algo al servidor y pinta lo que toque si falla. Devuelve los datos o null.
async function capTraer(ruta, hueco, repetir) {
  // Al reintentar vuelve «Un momento…»: se ve que está cargando y no se puede tocar dos veces
  const reintentar = () => { hueco.replaceChildren(capEl('p', { clase: 'cap-estado', role: 'status', texto: 'Un momento…' })); repetir(); };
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
function capSesionCaducada(texto = 'Tienes que volver a entrar. Lo que has escrito no se pierde: estará aquí al volver.') {
  capDecir(texto, true);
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

/* ---------- números de la entrada y de la barra ---------- */
// Lo que suma cada puerta y la barra (con los «te tiene presente» sin ver).
const CAP_SIN_SALTO_MS = 400;   // hasta aquí, los avisos aún pueden ir arriba sin que se note
function capTotales(n) {
  const peticiones = n.peticiones.familia + n.peticiones.mias, gracias = n.gracias.familia + n.gracias.mias;
  return { peticiones, gracias, barra: peticiones + gracias + (n.presentes || 0) };
}
const capNovedadesTxt = n => capPlural(n, 'novedad', 'novedades');
// «Luis», «Luis y Ana», «Luis, Ana, Eva y 2 personas más».
function capNombres({ nombres, mas }) {
  const partes = [...nombres];
  if (mas) partes.push(capPlural(mas, 'persona más', 'personas más'));
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0];
}
// La entrada (CAP_PANTALLAS.portada) está en capilla-entrada.js.

/* ---------- lo nuevo dentro de una tarjeta ---------- */
// Nuevo = posterior a la última vez que la abrí (vista_en, del servidor). Sin dato, nada es nuevo.
const capEsNuevo = (p, cuando) => !!(p && p.vista_en !== undefined && cuando && cuando > (p.vista_en || ''));
const capEtiquetaNuevo = () => capEl('span', { clase: 'cap-nuevo', texto: 'Nuevo' });
const capNuevosPrimero = (p, lista, fecha) => [...lista.filter(x => capEsNuevo(p, fecha(x))), ...lista.filter(x => !capEsNuevo(p, fecha(x)))];

/* ---------- la explicación del número de una tarjeta ---------- */
// Qué ha pasado, en una frase: «Ana ha encendido una vela por ti». Lo más reciente (p.ultima, del servidor);
// si queda algo de otro tipo, «y 2 novedades más». Sin dato (servidor anterior), solo cuántas.
function capQueHaPasado(p) {
  const u = p.ultima, cuantas = capNovedadesTxt(p.nuevas);
  if (!u) return cuantas;
  const nombres = u.nombres && u.nombres.length ? capNombres({ nombres: u.nombres, mas: u.mas || 0 }) : null;
  const personas = nombres ? u.nombres.length + (u.mas || 0) : 0, v = (una, varias) => (personas === 1 ? una : varias);
  const velas = u.n > personas ? `${u.n} velas` : 'una vela';
  const frase = {
    vela: () => nombres && `${nombres} ${v('ha', 'han')} encendido ${velas} por ti`,
    rezo: () => nombres && `${nombres} ${v('sigue', 'siguen')} rezando por ti`,
    acompano: () => nombres && `${nombres} te ${v('acompaña', 'acompañan')}`,
    gracias: () => nombres && `${nombres} ${v('da', 'dan')} gracias a Dios contigo`,
    novedad: () => (!p.autor ? 'Hay noticias de esta petición' : u.n > 1 ? `${p.autor} ha contado cómo va ${u.n} veces` : `${p.autor} cuenta cómo va`),
    respuesta: () => (p.autor ? `${p.autor} da gracias` : 'Hay noticias de esta petición'),
  }[u.tipo];
  const texto = frase && frase();
  if (!texto) return cuantas;
  const resto = p.nuevas - u.n;
  return resto > 0 ? `${texto}, y ${capPlural(resto, 'novedad', 'novedades')} más` : texto;
}
// La franja: el número junto a su explicación. Al tocarla se abre la petición, con lo nuevo resaltado igual.
const capFranja = p => capEl('button', { type: 'button', clase: 'cap-franja', on: () => capIr('detalle', { id: p.id }) },
  capEl('span', { clase: 'num-nov cap-tarjeta-num', role: 'img', 'aria-label': `${capNovedadesTxt(p.nuevas)}:`, texto: capNumTexto(p.nuevas) }),
  capEl('span', { clase: 'cap-franja-t', texto: capQueHaPasado(p) }),
  capEl('span', { clase: 'cap-franja-f', 'aria-hidden': 'true', texto: '›' }));

/* ---------- «se reza por esto»: el Rosario o la novena en marcha, en la tarjeta (T148) ----------
   Dorada, no roja: el rojo dice «ha pasado algo desde tu última visita». No dice quién reza ni quién lo propone.
   «Nuevo» hasta que se abre una vez; lo abierto se guarda solo en este móvil (pl-juntos-abiertos). */
const capClaves = k => { const l = guardado(k, []); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; };
const capAbiertos = () => capClaves('pl-juntos-abiertos');
// Se ha abierto este Rosario o esta novena: deja de ser nuevo en la lista y su invitación deja de contar.
function capAbierto(clave) {
  // Si es nuevo, lo compartido puede ser de antes de que empezara: se olvida, para que la lista no lo dé por terminado (T156)
  if (!capAbiertos().includes(clave)) { guardar('pl-juntos-abiertos', [...capAbiertos(), clave]); apiOlvidar(); }
  if (!capJuntos.nuevas.includes(`inv-${clave}`)) return;
  guardar('pl-juntos-vistos', [...new Set([...capJuntosLeer(), `inv-${clave}`])]);
  capJuntos.nuevas = capJuntos.nuevas.filter(k => k !== `inv-${clave}`); capJuntos.invitaciones--;
  capPintarNumero();
}
// Lo que está en marcha, de las tres listas que ya filtran lo que cada persona puede ver. Lo que no llega no se dice.
async function capEnMarcha() {
  const traer = ruta => apiCompartida(ruta).then(r => (r.estado === 200 && Array.isArray(r.datos) ? r.datos : null), () => null);
  const [ros, hor, nov] = await Promise.all(['/api/rosarios', '/api/horas', '/api/novenas'].map(traer));
  const marcha = { ros: (ros || []).filter(x => x.abierto), hor: (hor || []).filter(x => x.fase !== 'despues'), nov: (nov || []).filter(x => x.tipo === 'intencion' && !x.terminada) };
  if (ros && hor && nov) {   // lo que ya terminó se olvida, solo si se sabe todo
    const quedan = [...marcha.ros.map(x => `ros:${x.id}`), ...marcha.hor.map(x => `hora:${x.id}`), ...nov.map(x => `nov:${x.clave}`)];
    const antes = capAbiertos(), ahora = antes.filter(k => quedan.includes(k));
    if (ahora.length !== antes.length) guardar('pl-juntos-abiertos', ahora);
  }
  return marcha;
}
function capFranjasRezo(p, marcha, callado) {
  if (!marcha) return [];
  const de = p.mia ? 'tu petición' : 'esta petición', abiertos = capAbiertos(), lista = [];
  const ros = marcha.ros.find(x => x.peticion_id === p.id), hora = marcha.hor.find(x => x.peticion_id === p.id), nov = p.novena && marcha.nov.find(x => x.clave === p.novena);
  if (ros) lista.push({ clave: `ros:${ros.id}`, ico: '📿', texto: p.mia && ros.rezados > (ros.mis_rezados || []).length ? 'Rezan un Rosario por lo tuyo' : `Rosario por ${de}`, como: ros.rezados ? `${ros.rezados} de ${ros.misterios} misterios` : 'Acaba de empezar', unido: ros.unido, ir: () => capIr('rosario', { id: ros.id }) });
  if (hora) lista.push({ clave: `hora:${hora.id}`, ico: '🕯️', texto: `Rosario por ${de}`, como: horaEstado(hora), unido: hora.unido, ir: () => capIr('hora', { id: hora.id }) });
  if (nov) lista.push({ clave: `nov:${nov.clave}`, ico: '🙏', texto: `Novena por ${de}`, como: nov.dia ? `Día ${nov.dia} de 9` : `Empieza el ${nvFechaLarga(nov.desde)}`, unido: nov.unido, ir: () => capIr('novena', { clave: nov.clave }) });
  return lista.map(x => {
    const nuevo = !callado && !x.unido && !abiertos.includes(x.clave);
    if (nuevo) callado = true;   // un solo reclamo por tarjeta: con otro aviso, sin «Nuevo»
    return capEl('button', { type: 'button', clase: 'cap-rezo' + (nuevo ? ' nuevo' : ''), on: x.ir },
      capEl('span', { clase: 'cap-rezo-i', 'aria-hidden': 'true', texto: x.ico }),
      capEl('span', { clase: 'cap-rezo-t' }, nuevo ? capEl('span', { clase: 'cap-rezo-n', texto: 'Nuevo' }) : null, nuevo ? ' ' : null,
        capEl('span', { clase: 'cap-rezo-q', texto: x.texto }), ' ', capEl('span', { clase: 'cap-rezo-s', texto: x.como }), ' ',
        capEl('span', { clase: 'cap-rezo-u', texto: x.unido ? 'Ver' : 'Ver y unirme' })),
      capEl('span', { clase: 'cap-rezo-f', 'aria-hidden': 'true', texto: '›' }));
  });
}

/* ---------- tu vela: una por petición (Juan, 2 ene 2027) ----------
   Encendida, una frase con su fecha en lugar del botón. Se puede encender otra solo si quien pidió cuenta cómo va o dice
   que sigamos rezando (p.otra, del servidor). Un servidor anterior no manda mi_vela: se ve el botón de siempre. */
function capDesde(dia) {
  const d = new Date(`${dia}T12:00:00`), hoy = new Date();
  if (d.toDateString() === hoy.toDateString()) return 'hoy';
  return `el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(d.getFullYear() !== hoy.getFullYear() && hoy - d > 180 * 864e5 ? { year: 'numeric' } : {}) })}`;
}
const capVelaMia = p => capEl('p', { clase: 'cap-vela-mia', texto: `Tu vela está encendida desde ${capDesde(p.mi_vela)}` });
// Sin nombre, nunca se dice de quién es.
const capPorqueOtra = p => (p.otra === 'novedad' ? (p.autor ? `${p.autor} ha contado cómo va` : 'Hay noticias de esta petición')
  : p.autor ? `${p.autor} pide que sigamos rezando` : 'Se pide que sigamos rezando');

/* ---------- tarjeta de una petición ---------- */
function capTarjeta(p, { detalle = false, extra = null, marcha = null } = {}) {
  // «5 velas de 3 personas», si el número no coincide con las personas (servidor anterior).
  const personas = p.quienes && p.quienes.length && p.quienes.length !== p.velas ? ` de ${capPlural(p.quienes.length, 'persona', 'personas')}` : '';
  // El emoji es adorno: el lector de pantalla dice solo «5 velas».
  const velas = capEl('span', { clase: 'cap-velas' }, capEl('span', { 'aria-hidden': 'true', texto: '🕯️ ' }), `${capVelasTexto(p.velas)}${personas}`);
  // En la lista, lo mío dice quién y no cuántas: «Ana y Luis han encendido una vela por ti».
  if (!detalle && p.mia && p.acompanan) {
    const a = p.acompanan;
    if (a.nombres.length) velas.lastChild.textContent = `${capNombres(a)} ${a.nombres.length + a.mas === 1 ? 'ha' : 'han'} encendido una vela por ti`;
    else velas.hidden = true;   // nadie aún, o ya lo dice la franja
  }
  if (!p.velas) velas.hidden = true;   // sin velas no se dice «0 velas»: aparece con la primera
  const acciones = capEl('div', { clase: 'cap-tarjeta-btns' });
  const pideVela = !p.mia && p.estado === 'pide', conVela = pideVela && !!p.mi_vela, otra = conVela ? p.otra : null;
  const leer = otra === 'novedad' && !detalle;   // primero, leer lo que cuenta; dentro de la petición ya se lee más abajo
  if (leer) acciones.append(capEl('button', { type: 'button', clase: 'btn primary cap-leer', texto: 'Leer lo que cuenta', on: () => capIr('detalle', { id: p.id }) }));
  if (pideVela && (!conVela || otra)) acciones.append(capBotonVela(p, velas));
  if (!detalle && !leer) acciones.append(capEl('button', { type: 'button', clase: 'btn link', texto: 'Ver la petición', on: () => capIr('detalle', { id: p.id }) }));
  for (const x of [].concat(extra)) if (x) acciones.append(x);
  // La respuesta de otro que llega después de la última vez es nueva; la mía, nunca.
  const graciasNuevas = detalle && !p.mia && capEsNuevo(p, p.gracias_en) && p.gracias_en !== p.creada_en;
  const nueva = !detalle && p.nueva ? capEl('span', { clase: 'cap-nueva', texto: 'Nueva' }) : null;
  const franja = !detalle && !p.nueva && p.nuevas ? capFranja(p) : null;
  return capEl('article', { clase: 'cap-tarjeta' + (p.estado === 'gracias' ? ' gracias' : '') + (nueva || franja ? ' con-aviso' : '') + (franja ? ' con-franja' : '') },
    nueva,
    capEl('p', { clase: 'cap-quien' }, capEl('strong', { texto: capQuien(p) }), capEl('span', { texto: ` · ${capHace(p.estado === 'gracias' && p.gracias_en ? p.gracias_en : p.creada_en)}` }),
      !detalle && !franja && !leer && p.novedad_en && p.estado === 'pide' ? capEl('span', { clase: 'cap-hay-nov', texto: `Hay novedades · ${capDiaCorto(p.novedad_en)}` }) : null),
    capParaTexto(p) ? capEl('p', { clase: p.para && p.para.tu ? 'cap-para cap-para-ti' : 'cap-para', texto: capParaTexto(p) }) : null,
    capEl('p', { clase: 'cap-texto', texto: p.texto }),
    p.respuesta ? capEl('p', { clase: 'cap-respuesta' + (graciasNuevas ? ' cap-es-nuevo' : '') }, graciasNuevas ? capEtiquetaNuevo() : null, p.respuesta) : null,
    p.estado === 'pide' ? velas : null,
    conVela ? capVelaMia(p) : null,
    franja,
    ...capFranjasRezo(p, marcha, !!(nueva || franja)),
    otra && !(franja && leer) ? capEl('p', { clase: 'cap-otra', texto: capPorqueOtra(p) }) : null,   // la franja ya dice que ha contado cómo va
    acciones.children.length ? acciones : null);
}
// Reinicia una animación CSS aunque ya se hubiera hecho antes.
function capAnimar(el, clase) { el.classList.remove(clase); void el.offsetWidth; el.classList.add(clase); }
// La vela se ve encendida al momento, pero se envía unos segundos después: así «Deshacer» llega antes que el aviso a
// quien pidió (Juan, 27 dic). Se envía ya si se enciende otra, se cambia de pantalla o se sale de la app.
const CAP_VELA_ESPERA = 6000;
const capVela = { enviar: null, enCurso: null };   // enCurso: la espera api() antes de leer, para no pintar la vela apagada
function capVelaEnviar() { if (capVela.enviar) capVela.enviar(); }
addEventListener('pagehide', capVelaEnviar);
document.addEventListener('visibilitychange', () => { if (document.hidden) capVelaEnviar(); });
function capBotonVela(p, contador) {
  const b = capEl('button', { type: 'button', clase: 'btn cap-vela' });
  // aria-disabled y no disabled: así el foco se queda en el botón y nadie pierde el sitio.
  const otra = !!p.otra && !!p.mi_vela;
  const poner = encendida => { b.textContent = encendida ? 'Vela encendida' : otra ? 'Encender otra vela' : 'Encender una vela'; b.setAttribute('aria-disabled', String(encendida)); b.classList.toggle('on', encendida); };
  const contarla = n => { p.velas = n; contador.replaceChildren(capEl('span', { 'aria-hidden': 'true', texto: '🕯️ ' }), capVelasTexto(n)); contador.hidden = !n; };
  poner(p.vela_hoy);
  b.addEventListener('click', () => {
    if (b.getAttribute('aria-disabled') === 'true') return;
    capVelaEnviar();   // la de otra petición, si aún esperaba
    const antes = p.velas;
    let reloj = 0;
    const apagar = () => { p.vela_hoy = false; poner(false); contarla(antes); };
    const quitarDeshacer = () => { if (document.activeElement === deshacer) b.focus(); deshacer.remove(); };
    const deshacer = capEl('button', { type: 'button', clase: 'btn link cap-deshacer', texto: 'Deshacer', on: () => {
      clearTimeout(reloj); capVela.enviar = null;
      apagar(); quitarDeshacer(); capDecir(otra ? 'No se ha encendido otra vela. La tuya sigue encendida.' : 'La vela no se ha encendido.');
    } });
    const enviar = async () => {
      clearTimeout(reloj); capVela.enviar = null; quitarDeshacer();
      let r = null;
      const envio = api(`/api/peticiones/${p.id}/vela`, { metodo: 'POST', cuerpo: {}, alSalir: true });
      capVela.enCurso = envio;
      try { r = await envio; } catch {}
      if (capVela.enCurso === envio) capVela.enCurso = null;
      if (r && r.estado === 200) { contar('capilla-vela'); if (r.datos.velas !== p.velas) contarla(r.datos.velas); return; }
      apagar();
      if (r && r.estado === 401) { if (b.isConnected) { cap.vista = 'volver'; pintarCapilla(); } return; }
      capDecir('No se ha podido encender la vela. Inténtalo de nuevo.', true);
    };
    // Quien está sobre «Deshacer» con el teclado o el lector de pantalla no lo pierde por ir despacio.
    const esperar = () => { reloj = setTimeout(() => (document.activeElement === deshacer ? esperar() : enviar()), CAP_VELA_ESPERA); };
    p.vela_hoy = true; poner(true);
    contarla(antes + (p.ya_cuento ? 0 : 1)); capAnimar(contador, 'salta');
    // La vela «sube y se va» desde el botón (decisión de Juan: se ve aunque el móvil pida menos movimiento).
    const v = capEl('span', { clase: 'cap-vuela', 'aria-hidden': 'true', texto: '🕯️' });
    b.append(v); setTimeout(() => v.remove(), 1500);
    const sitio = b.getBoundingClientRect().top;
    b.after(deshacer);
    capDecir(`Has encendido ${otra ? 'otra' : 'una'} vela. Puedes deshacerlo.`);
    // El mensaje de arriba empuja la tarjeta: se compensa, para que el botón no se mueva del dedo, y «Deshacer» se tiene que ver.
    scrollBy({ top: b.getBoundingClientRect().top - sitio, behavior: 'instant' }); capALaVista(deshacer);
    capVela.enviar = enviar; esperar();
  });
  return b;
}

/* ---------- lista: Peticiones · Gracias, con filtro ---------- */
// Lo que suma una tarjeta: «Nueva» cuenta 1; si no, sus novedades.
const capAvisoDe = p => (p.nueva ? 1 : p.nuevas || 0);
const capNumTexto = n => (n > 9 ? '9+' : String(n));
CAP_PANTALLAS.peticiones = d => {
  const pest = d.pest || 'pide';
  const hueco = capEl('div', { clase: 'cap-lista', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const guardar = cambio => { Object.assign(capNav.datos, cambio); try { history.replaceState({ ...history.state, datos: capNav.datos }, ''); } catch {} };
  const cambiar = cambio => { capNav.y = 0; capVelaEnviar(); guardar(cambio); pintarCapilla(); };
  // Un botón de pestaña o filtro con su número (para la vista y para el lector de pantalla).
  const toggle = (texto, activo, on) => {
    const num = capEl('span', { clase: 'num-nov', 'aria-hidden': 'true', hidden: '' });
    const b = capEl('button', { type: 'button', clase: 'cap-toggle', 'aria-pressed': String(activo), on }, texto, num);
    b.poner = n => { num.hidden = !n; num.textContent = n ? capNumTexto(n) : ''; if (n) b.setAttribute('aria-label', `${texto}, ${capPlural(n, 'novedad', 'novedades')}`); else b.removeAttribute('aria-label'); };
    return b;
  };
  const tPide = toggle('Peticiones', pest === 'pide', () => cambiar({ pest: 'pide', filtro: 'familia', orden: null }));
  const tGracias = toggle('Gracias', pest === 'gracias', () => cambiar({ pest: 'gracias', filtro: 'familia', orden: null }));
  const filtros = capEl('div', { clase: 'cap-filtros', role: 'group', 'aria-label': 'De quién' });
  const cargar = async () => {
    // Al entrar por una puerta (sin filtro elegido) se abre el filtro que tiene avisos; con los dos, «De la familia».
    let numeros = null;
    try { const r = await api('/api/capilla'); if (r.estado === 200 && r.datos && r.datos.numeros) numeros = r.datos.numeros; } catch {}
    if (!hueco.isConnected) return;   // ya se ha salido de la lista: no tocar otra pantalla
    if (!d.filtro) guardar({ filtro: numeros && !numeros[pest === 'pide' ? 'peticiones' : 'gracias'].familia && numeros[pest === 'pide' ? 'peticiones' : 'gracias'].mias ? 'mias' : 'familia' });
    const filtro = CAP_FILTROS.some(([v]) => v === d.filtro) ? d.filtro : 'familia';
    const bs = CAP_FILTROS.map(([v, t]) => toggle(t, filtro === v, () => cambiar({ filtro: v, orden: null })));
    filtros.replaceChildren(...bs);
    if (numeros) {
      const t = capTotales(numeros), de = numeros[pest === 'pide' ? 'peticiones' : 'gracias'];
      // Solo en lo que no se está viendo: aquí, cada tarjeta ya dice lo suyo.
      (pest === 'pide' ? tGracias : tPide).poner(pest === 'pide' ? t.gracias : t.peticiones);
      bs.forEach((b, i) => { const v = CAP_FILTROS[i][0]; if (v !== filtro) b.poner(de[v]); });
    }
    // Lo que se reza se pide a la vez que la lista. Si tarda más que ella, se le espera segundo y medio (nada aparece después bajo el dedo).
    const enMarcha = capEnMarcha();
    const lista = await capTraer(`/api/peticiones?filtro=${filtro}`, hueco, cargar);
    if (!lista || !hueco.isConnected) return;
    const marcha = pest === 'pide' ? await Promise.race([enMarcha, new Promise(ok => setTimeout(ok, 1500, null))]) : null;
    if (!hueco.isConnected) return;
    let estas = lista.filter(p => p.estado === pest);
    // Las que tienen avisos, primero; el orden se queda mientras no se salga de la lista, para que nada salte bajo el dedo.
    const orden = d.orden && d.orden.clave === pest + filtro ? d.orden.ids : null;
    if (orden) estas.sort((a, b) => (orden.indexOf(a.id) + 1 || 1e9) - (orden.indexOf(b.id) + 1 || 1e9));
    else { estas = [...estas.filter(p => capAvisoDe(p)), ...estas.filter(p => !capAvisoDe(p))]; guardar({ orden: { clave: pest + filtro, ids: estas.map(p => p.id) } }); }
    hueco.removeAttribute('aria-busy');
    // Mirar la lista no marca nada como visto: solo abrir cada tarjeta.
    const [vacio, accion] = CAP_VACIO[pest][filtro];
    const reposan = estas.filter(p => p.reposo), activas = estas.filter(p => !p.reposo);
    hueco.replaceChildren(...(estas.length ? [...activas.map(p => capTarjeta(p, { marcha })), ...(reposan.length ? [capListaReposo(reposan)] : [])]
      : [capEl('div', { clase: 'cap-vacio-box' },
          capEl('p', { clase: 'cap-vacio', texto: vacio }),
          accion === 'pide' ? capBoton('Pedir oración', () => capIr('pedir', { estado: 'pide' }), true)
            : accion === 'gracias' ? capBoton('Dar gracias', () => capIr('pedir', { estado: 'gracias' }), false) : null)]));
    if (capNav.y) { scrollTo({ top: capNav.y, behavior: 'instant' }); requestAnimationFrame(() => { capNav.y = 0; }); }
  };
  cargar();
  return [
    capSubCab(pest === 'gracias' ? 'Gracias' : 'Peticiones'),
    capEl('div', { clase: 'cap-pests', role: 'group', 'aria-label': 'Qué ver' }, tPide, tGracias),
    filtros,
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
    capAvisosVistos(`/api/peticiones/${p.id}/vista`, {});   // abrirla la marca vista: su número vuelve a cero
    const llevar = p.mia || p.estado !== 'pide' ? null : capEl('button', { type: 'button', clase: 'btn link', texto: '+ Llevarla a mis intenciones', on: () => capLlevarAIntenciones(p) });
    // Una acción de gracias de otro se celebra con una reacción; quien la escribió ve quién reaccionó.
    const reac = p.estado === 'gracias' ? (p.mia ? capQuienReacciona(p.reacciones, p) : capReacciones({ gracias: p.id }, p.mi_reaccion)) : null;
    const wa = p.estado === 'gracias' ? capWaDe(p, 'gracias', p.gracias_en || p.creada_en) : capWaDe(p, 'peticion', p.creada_en);
    // Sin novedades no hay sección: replaceChildren pintaría «null» como texto.
    const mia = p.mia ? capMiPeticion(p) : {};
    // A los 14 días, la pregunta; sin respuesta, en reposo (capilla-reposo.js). «gracias»: se viene de tocar «Dar gracias» en la entrada.
    const pregunta = p.reposo ? capEnReposo(p) : p.pregunta ? capPregunta(p, { conGracias: !!d.gracias }) : null;
    if (d.gracias) { delete d.gracias; try { history.replaceState({ ...history.state, datos: d }, ''); } catch {} }
    // Con una vela nueva, quién la ha encendido sube justo bajo la petición: es a lo que se viene.
    const velaNueva = (p.quienes || []).some(q => capEsNuevo(p, q.cuando));
    const tarjeta = capTarjeta(p, { detalle: true, extra: [reac, llevar, wa] });
    // Si quien pidió ha contado cómo va, primero se lee, justo bajo la petición, y después se ofrece la otra vela (Sesento, 2 ene 2027).
    const antesLeer = !p.mia && p.estado === 'pide' && p.otra === 'novedad' ? capNovedades(p) : null;
    const luego = antesLeer ? capEl('div', { clase: 'cap-otra-luego' }, tarjeta.querySelector('.cap-otra'), (tarjeta.querySelector('.cap-vela') || {}).parentNode) : null;
    hueco.replaceChildren(...[tarjeta, antesLeer, luego, velaNueva ? mia.velas : null, ...capJuntosPor(p), pregunta, mia.acciones, antesLeer ? null : capNovedades(p), velaNueva ? null : mia.velas, mia.retirar].filter(Boolean));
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
    quienes.length ? capEl('ul', { clase: 'cap-quienes' }, ...capNuevosPrimero(p, quienes, q => q.cuando).map(q => capEl('li', { clase: capEsNuevo(p, q.cuando) ? 'cap-es-nuevo' : '' },
      capEsNuevo(p, q.cuando) ? capEtiquetaNuevo() : null,
      capEl('span', { 'aria-hidden': 'true', texto: '🕯️ ' }), capEl('strong', { texto: q.nombre }))))   // sin la fecha: «hace 3 semanas» parecería un olvido (Juan, 2 ene 2027)
      : capEl('p', { clase: 'cap-opc-sub', texto: 'Cuando alguien encienda una vela por ti, lo verás aquí.' }));
  const hueco = capEl('div', { clase: 'cap-mias-acc' });
  // Dadas las gracias no queda nada que hacer aquí (decisión de Juan, 18 dic): ni contar ni cambiar el texto. Única excepción, más abajo: lo que quedó a medias (T74).
  const botones = () => hueco.replaceChildren(
    // «Contar cómo va» y «Dar gracias» al mismo nivel (decisión de Juan): mismo aspecto, uno junto al otro.
    // Cuando la app ya pregunta si se sigue rezando, «Dar gracias» y «Retirarla» están en la pregunta y aquí no se repiten.
    p.pregunta ? capBoton('Contar cómo va', () => capFormNovedad(p, hueco, botones), false, 'capContar')
      : capEl('div', { clase: 'cap-par' },
        capBoton('Contar cómo va', () => capFormNovedad(p, hueco, botones), false, 'capContar'),
        capBoton('Dar gracias', () => capFormGracias(p, hueco, botones), false, 'capDarGracias')),
    capEl('button', { type: 'button', clase: 'btn link cap-cambiar', id: 'capCambiar', texto: 'Cambiar el texto', on: () => capFormCambiar(p, hueco, botones) }));
  if (p.estado === 'pide') botones();
  const retirar = capEl('div', { clase: 'cap-mias-acc cap-retirar' },
    capEl('button', { clase: 'btn cap-peligro', type: 'button', id: 'capRetirar', texto: 'Retirarla', on: () => capRetirar(p) }));
  // Las gracias llegaron, pero quedó un texto distinto a medias: se enseña, para guardarlo o dejarlo (T74). Solo mientras se puede corregir.
  const medias = p.estado === 'gracias' && p.gracias_en !== p.creada_en && Date.now() - Date.parse(p.gracias_en) < 864e5 ? capMedias(`gracias:${p.id}`) : null;
  const pendiente = !!medias && !!medias.texto && medias.texto.trim() !== (p.respuesta || '').trim();
  if (pendiente) capFormGracias(p, hueco, () => hueco.remove()); else if (medias) medias.olvidar();
  return { acciones: pendiente || (p.estado === 'pide' && !p.reposo) ? hueco : null, velas, retirar: p.pregunta ? null : retirar };
}
// Al llegar la respuesta de un envío: ¿sigue a la vista, en esa petición, lo que se envió? Vale también si se ha salido y vuelto
// sin cambiarlo. Si no, no se la saca de donde está: ni de Hoy, ni del calendario, ni de otra petición.
function capSigueAqui(area, t, id) {
  if (!cap.abierta || capNav.pantalla !== 'detalle' || Number(capNav.datos.id) !== Number(id) || document.querySelector('dialog[open]')) return false;
  const a = area.isConnected ? area : document.getElementById(area.id);
  return !!a && a.value.trim() === t;
}
// Ya enviado y con algo encima (el calendario): debajo se redibuja, para que no quede un formulario que parezca sin enviar.
const capRepintarDebajo = area => { if (cap.abierta && area.isConnected) pintarCapilla(); };
function capFormGracias(p, hueco, volver) {
  const area = capEl('textarea', { id: 'capRespuesta', rows: '3' }), medias = capMediasEn(`gracias:${p.id}`, area);
  let sinSaber = false;   // un envío sin respuesta
  const ok = capBoton(p.estado === 'gracias' ? 'Guardar' : 'Dar gracias', async () => {
    const t = area.value.trim();
    if ([...t].length > 280) { capDecir('Es un poco largo: como mucho 280 letras.', true); return; }
    ok.disabled = area.readOnly = true;
    let r = null;
    const enviar = corrige => api(`/api/peticiones/${p.id}/gracias`, { metodo: 'POST', cuerpo: { ...(t ? { respuesta: t } : {}), ...(corrige ? { corrige: true } : {}) } });
    try {
      r = await enviar(sinSaber || p.estado === 'gracias');
      // Un envío anterior llegó sin que el móvil lo supiera: vale lo escrito ahora, aunque se haya salido y vuelto (T74).
      // Solo si es lo que sigue a la vista: un envío lento no pisa lo que se ha corregido después.
      if (r.estado === 409 && t && capSigueAqui(area, t, p.id)) { r = null; r = await enviar(true); }
    } catch {}
    ok.disabled = area.readOnly = false;
    if (!r || r.estado >= 500) sinSaber = true;
    if (r && r.estado === 409 && t && !capSigueAqui(area, t, p.id)) return;
    if (r && r.estado === 409 && t) { capDecir('Tus gracias ya llegaron y ya no se pueden cambiar. Lo que has escrito sigue aquí, por si quieres copiarlo.', true); return; }
    if (r && (r.estado === 200 || r.estado === 409)) {
      medias.enviado(t);
      if (r.estado === 200 && p.estado === 'pide') contar('capilla-respuesta');
      if (!capSigueAqui(area, t, p.id)) { capRepintarDebajo(area); return; }
      if (p.estado === 'gracias') { capNav.aviso = 'Cambiado.'; capNav.foco = true; pintarCapilla(); return; }
      // Se vuelve a la pantalla anterior convertida en la lista de «Gracias»: así «atrás» no pasa dos veces por la lista.
      // Solo se habla de «la familia» si la petición era para toda la familia.
      if (p.para && p.para.todos) capCierre('gracias', 'Ya está en «Gracias» para que la familia lo celebre contigo.');
      else capCierre('gracias', 'Ya está en «Gracias» para que lo celebren contigo.', { base: 'Tu alegría ya es también la de quienes te acompañan.' });
      return;
    }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir(CAP_FALLO_GUARDAR, true);
  }, true, 'capGraciasOk');
  hueco.replaceChildren(...[medias.nota, capCampo('capRespuesta', '¿Quieres contar qué ha pasado? (si quieres)', area),
    capEl('div', { clase: 'cap-pie-btns' }, ok, capBoton(p.estado === 'gracias' ? 'Dejarlo como está' : 'Ahora no', () => { medias.olvidar(); volver(); }, false))].filter(Boolean));
  if (p.estado === 'pide') area.focus();
}
function capFormCambiar(p, hueco, volver) {
  const area = capEl('textarea', { id: 'capNuevoTexto', rows: '5' }), medias = capMediasEn(`texto:${p.id}`, area, p.texto);
  const ok = capBoton('Guardar el texto', async () => {
    const t = area.value.trim(), n = [...t].length;
    if (!n) { capDecir('El texto no puede quedar vacío.', true); return; }
    if (n > 280) { capDecir('Es un poco largo: como mucho 280 letras.', true); return; }
    ok.disabled = true;
    let r = null;
    try { r = await api(`/api/peticiones/${p.id}`, { metodo: 'PATCH', cuerpo: { texto: t } }); } catch {}
    ok.disabled = false;
    if (r && r.estado === 200) { medias.olvidar(); capNav.aviso = 'Texto cambiado.'; capNav.foco = true; pintarCapilla(); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir(CAP_FALLO_GUARDAR, true);
  }, true, 'capCambiarOk');
  hueco.replaceChildren(...[medias.nota, capCampo('capNuevoTexto', 'El texto', area), capEl('div', { clase: 'cap-pie-btns' }, ok, capBoton('Cancelar', () => { medias.olvidar(); volver(); }, false))].filter(Boolean));
  area.focus();
}
// Si su novena (novena_dia) o su Rosario (rosario_unidos) siguen en marcha y hay alguien más unido, se dice que se les avisará.
function capTextoRetirar(p) {
  const nov = p.novena_dia === undefined ? '' : `a quienes se han unido a la novena${nvAcaba(p.novena_dia) ? '' : p.novena_dia === 0 ? ', que podrán rezarla a solas' : ', que podrán seguir a solas'}`;
  const ros = p.rosario_unidos ? 'a quienes se han unido al Rosario' : '';
  const quienes = nov && ros ? `${nov}${nov.includes(',') ? ',' : ''} y ${ros}` : nov || ros;
  return `Se borrará para todos, con sus velas. ${quienes && `Se avisará ${quienes}. `}No se puede deshacer.`;
}
// alRetirar: qué hacer después, en lugar de volver atrás (en la entrada no hay adónde volver).
async function capRetirar(p, alRetirar = null) {
  if (!await capConfirmar('¿Retirarla?', capTextoRetirar(p), 'Retirarla')) return;
  let r = null;
  try { r = await api(`/api/peticiones/${p.id}`, { metodo: 'DELETE' }); } catch {}
  if (r && (r.estado === 204 || r.estado === 404)) { if (alRetirar) alRetirar(); else { capNav.aviso = 'Se ha retirado.'; capAtras(); } return; }
  if (r && r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return; }
  capDecir('No se ha podido retirar. Inténtalo de nuevo.', true);
}

// «+ Llevarla a mis intenciones»: pasa a la lista personal del móvil (pl-rezo), sin duplicar.
function capLlevarAIntenciones(p) {
  const nueva = { n: (p.autor || 'Alguien de la familia').slice(0, 40), m: [...p.texto].slice(0, MAX_MOTIVO).join('') };
  const lista = misIntenciones();
  if (!lista.some(i => !i.g && claveIntencion(i) === claveIntencion(nueva))) guardarIntenciones([...lista, nueva]);
  capDecir('Ya está en tus intenciones.');
}

/* ---------- «Para ti» ---------- */
CAP_PANTALLAS.presente = d => [
  capSubCab(d.titulo || `${d.quien || 'Alguien'} te tiene presente`),
  capEl('div', { clase: 'cap-presente' },
    capEl('p', { clase: 'cap-presente-ico salta', 'aria-hidden': 'true', texto: '❤️' }),
    capEl('p', { clase: 'cap-presente-txt', texto: d.varios ? 'Te llevan en su oración.' : 'Te lleva en su oración.' }),
    capEl('p', { texto: d.varios ? 'No sabes el motivo: queda entre quien reza y Dios. Basta con saber que te acompañan.' : 'No sabes el motivo: queda entre quien reza y Dios. Basta con saber que te acompaña.' })),
];

// Enviarlo: se elige a una persona y le llega solo «Ana te tiene presente en su oración» (A45).
// Nadie viene marcado: tocar por error el botón no debe decirle nada a nadie.
CAP_PANTALLAS['presente-a'] = () => {
  let a = null;
  const hueco = capEl('div', { 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const pie = capEl('div', { clase: 'cap-pie-fijo', hidden: '' });
  const que = capEl('p', { clase: 'cap-resumen', 'aria-live': 'polite', texto: 'Le llegará solo que está en tu oración. El motivo queda entre Dios y tú.' });
  const enviar = capBoton('Decírselo', async () => {
    if (!a) { capDecir('Elige primero a quién.', true); hueco.querySelector('input').focus(); return; }
    if (enviar.disabled) return;
    enviar.disabled = true;
    let r = null; const quien = a;
    try { r = await api('/api/presente', { metodo: 'POST', cuerpo: { a: quien.id } }); } catch {}
    enviar.disabled = false;
    if (!hueco.isConnected) return;
    if (r && r.estado >= 200 && r.estado < 300) { capCierre('presente', '', { titulo: `${quien.nombre} lo sabrá` }); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir(!r ? 'Sin conexión. Inténtalo cuando vuelvas a tener red.' : r.estado === 429 ? 'Por hoy ya se lo has dicho a muchas personas. Mañana podrás seguir; tu oración les llega igual.'
      : r.estado === 400 ? 'Esa persona ya no está en La capilla.' : 'No se ha podido enviar. Inténtalo de nuevo.', true);
  }, true, 'capPresenteOk');
  const cargar = async () => {
    const familia = await capTraer('/api/familia', hueco, cargar);
    if (!familia || !hueco.isConnected) return;
    hueco.removeAttribute('aria-busy');
    if (!familia.length) { hueco.replaceChildren(capEl('p', { clase: 'cap-vacio', texto: 'Aún no hay nadie más en La capilla. Mientras tanto, puedes rezar a solas con Él.' })); return; }
    hueco.replaceChildren(capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿A quién llevas en tu oración?' }),
      ...familia.map(p => capOpcion('radio', 'capPresenteA', `capPr-${p.id}`, p.nombre, false, () => {
        a = p; enviar.textContent = `Decírselo a ${p.nombre}`; capDecir('');
        const yo = cap.persona && cap.persona.nombre;
        que.textContent = `A ${p.nombre} le llegará solo esto: «${yo || 'Alguien'} te tiene presente en su oración». El motivo queda entre Dios y tú.`;
      }))), que);
    pie.hidden = false;
  };
  pie.append(capMsg(), capEl('div', { clase: 'cap-pie-btns' }, enviar));
  cargar();
  return [capSubCab('Te tengo presente'), hueco, pie];
};

// Marca vistos unos avisos y vuelve a pintar el número del icono. Sin red no pasa nada:
// los avisos siguen como nuevos y se apagarán la próxima vez.
function capAvisosVistos(ruta, cuerpo) {
  api(ruta, { metodo: 'POST', cuerpo }).then(r => { if (r.estado === 204) pintarNumeroCapilla(); }).catch(() => {});
}

// Número de novedades en el icono de La capilla (como mucho «9+»): las de peticiones y gracias (n), más lo de
// «Rezar juntos» que avisa una sola vez (capJuntos: tu misterio del Rosario, el primer día de una novena).
let capBaseN = 0;
function capNumero(n) { capBaseN = n || 0; capPintarNumero(); }
function capPintarNumero() {
  const b = $('#navCapilla'); if (!b) return;
  const n = capBaseN + capJuntos.nuevas.length + capJuntos.intenciones.length;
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
  api('/api/capilla').then(r => { if (r.estado === 200 && r.datos && r.datos.numeros) capNumero(capTotales(r.datos.numeros).barra); }).catch(() => {});
  capContarJuntos();
}

/* ---------- «Rezar juntos» avisa una sola vez ----------
   Tu misterio del Rosario, cuando te toca, una novena el primer día y la invitación a un Rosario (T147). Cuenta en el icono de La capilla y en «Rezar juntos»
   hasta que entras en «Rezar juntos» (la invitación, también al abrir ese Rosario); después no vuelve. Lo ya visto se guarda solo en este móvil (pl-juntos-vistos). */
// intenciones: los Rosarios y novenas con una intención recién llegada que aún no se ha visto (T154). Esas no se dan por vistas al entrar
// en «Rezar juntos»: solo al abrir ese Rosario o esa novena (capilla-recien.js).
const capJuntos = { nuevas: [], rosarios: 0, novenas: 0, invitaciones: 0, intenciones: [], claves: [], contando: 0, alLlegar: false, vez: 0 };
const capJuntosLeer = () => capClaves('pl-juntos-vistos');
async function capContarJuntos() {
  capJuntos.contando++;
  try { await capContarJuntosYa(); } finally { capJuntos.contando--; }
  // Se entró en «Rezar juntos» antes de que llegara la cuenta: también está visto.
  if (capJuntos.alLlegar && !capJuntos.contando) { capJuntos.alLlegar = false; capJuntosVistos(); }
  return capJuntos;
}
async function capContarJuntosYa() {
  const vez = capJuntos.vez, empezo = Date.now();
  let r, v, h;
  // Compartidas, como en la 171 (T156), y con lo ya visto de cada una (T154).
  try { [r, v, h] = await Promise.all([apiCompartida(intRuta('/api/rosarios', 'ros', 'contar')), apiCompartida(intRuta('/api/novenas', 'nov', 'contar')), apiCompartida('/api/horas').catch(() => null)]); } catch { return capJuntos; }
  if (vez !== capJuntos.vez) return capJuntos;   // se ha salido mientras llegaba: no se cuenta ni se guarda nada
  const ros = r && r.estado === 200 && Array.isArray(r.datos) ? r.datos : null, nov = v && v.estado === 200 && Array.isArray(v.datos) ? v.datos : null,
    hor = h && h.estado === 200 && Array.isArray(h.datos) ? h.datos : null;
  if (!ros && !nov) return capJuntos;
  const claves = [...(ros || []).filter(x => x.misterio_pendiente).map(x => `ros:${x.id}`),
    ...(nov || []).filter(x => x.dia === 1 && !x.terminada && x.tipo !== 'a-solas').map(x => `nov:${x.clave}`),
    // Te invitan y aún no te has unido. «unido» falta si el servidor es anterior: entonces no se cuenta.
    ...(ros || []).filter(x => x.abierto && x.unido === false).map(x => `inv-ros:${x.id}`),
    ...(hor || []).filter(x => x.fase !== 'despues' && x.unido === false).map(x => `inv-hora:${x.id}`)];
  let vistos = capJuntosLeer();
  if (ros && nov && hor) { vistos = vistos.filter(k => claves.includes(k)); guardar('pl-juntos-vistos', vistos); }   // lo que ya pasó se olvida
  const abiertos = capAbiertos();   // lo que ya se abrió no vuelve a avisar, tampoco si se dijo «No voy a poder»
  capJuntos.claves = claves;
  capJuntos.nuevas = claves.filter(k => !vistos.includes(k) && !(k.startsWith('inv-') && abiertos.includes(k.slice(4))));
  capJuntos.rosarios = capJuntos.nuevas.filter(k => k.startsWith('ros:')).length;
  capJuntos.novenas = capJuntos.nuevas.filter(k => k.startsWith('nov:')).length;
  capJuntos.invitaciones = capJuntos.nuevas.length - capJuntos.rosarios - capJuntos.novenas;
  const abiertoYa = k => (intAbiertos.get(k) || 0) >= empezo;
  capJuntos.intenciones = [...(ros || []).filter(x => x.intencion_nueva).map(x => ({ clave: `ros:${x.id}`, tipo: 'ros', autor: x.autor, tuyo: !!x.tuyo, ir: () => capIr('rosario', { id: x.id, ver: 'nueva' }) })),
    ...(nov || []).filter(x => x.intencion_nueva).map(x => ({ clave: `nov:${x.clave}`, tipo: 'nov', nombre: x.nombre, intencion: x.tipo === 'intencion', autor: x.autor, tuyo: !!x.tuyo, ir: () => capIr('novena', { clave: x.clave, ver: 'nueva' }) }))]
    .filter(x => !abiertoYa(x.clave));
  if (ros && nov) intOlvidarSalvo([...ros.filter(x => x.abierto).map(x => `ros:${x.id}`), ...nov.filter(x => !x.terminada).map(x => `nov:${x.clave}`)]);
  capPintarNumero();
  return capJuntos;
}
// Al entrar en «Rezar juntos», lo que avisaba ya se ha visto: deja de contar.
function capJuntosVistos() {
  if (capJuntos.contando) capJuntos.alLlegar = true;
  if (!capJuntos.claves.length) return;
  guardar('pl-juntos-vistos', [...new Set([...capJuntosLeer(), ...capJuntos.claves])]);
  capJuntos.nuevas = []; capJuntos.rosarios = capJuntos.novenas = capJuntos.invitaciones = 0;
  capPintarNumero();
}
// Al salir o darse de baja (o si entra otra persona), no queda en el móvil qué Rosarios y novenas se habían visto.
function capOlvidarJuntos() {
  capGuardar('pl-juntos-vistos', null); capGuardar('pl-juntos-abiertos', null); capGuardar('pl-int-vistos', null);
  Object.assign(capJuntos, { nuevas: [], rosarios: 0, novenas: 0, invitaciones: 0, intenciones: [], claves: [], alLlegar: false, vez: capJuntos.vez + 1 });
}
pintarNumeroCapilla();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { apiOlvidar(); pintarNumeroCapilla(); } });
