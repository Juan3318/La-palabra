/* capilla.js — La capilla: el espacio compartido de la familia (Fase 1A: entrar y esperar a que Juan dé paso).
   Estrenada el 15 de diciembre de 2026: está para todos y ocupa el sitio de «Escuchar» en la barra.
   Lo personal (Hoy) no cambia: La capilla es lo único que habla con el servidor (/api/*).
   Todo nombre que llega del servidor se pinta con textContent, nunca como HTML. */
'use strict';

const CAPILLA_GOOGLE_ID = '261046088080-lmc9466beqmh3sj8dut079fu7ghdl8ed.apps.googleusercontent.com';   // público por diseño
const CONSENTIMIENTO_VERSION = 'borrador-2';   // cambia cuando cambie el texto legal: se vuelve a pedir
const CAP_TXT = {
  espera: 'Juan revisará tu solicitud. Vuelve aquí más tarde o pulsa «Comprobar ahora».',   // «Te avisaremos» cuando haya avisos (Fase 1C)
  rechazo: 'No se ha podido completar tu solicitud. Si crees que es un error, habla con Juan.',
  sinRed: 'Sin conexión. La capilla necesita internet; lo demás de la app funciona.',
  sinServidor: 'La capilla no responde ahora. No es tu conexión: inténtalo en un rato.',   // hay red, pero falla el servidor (T43)
  errorEntrar: 'No se ha podido entrar. Inténtalo de nuevo.',
};

/* ---------- La capilla está para todos desde el estreno ---------- */
// Se mantiene la función porque otras partes preguntan por ella (p. ej. Mis intenciones).
function capillaActiva() { return true; }
const capLeer = k => { try { return localStorage.getItem(k); } catch { return null; } };
const capGuardar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };

/* ---------- servidor ---------- */
// Devuelve { estado, datos }. Si no hay red, lanza Error('sin-conexion').
// Al leer hay un límite de espera: con mala cobertura, «Un momento…» acaba en «Reintentar» y no se queda para siempre.
// Al enviar no lo hay: el servidor puede haberlo guardado ya, y repetirlo lo mandaría dos veces.
// alSalir: la petición sigue aunque se cierre la app mientras se envía.
const ESPERA_LEER = 15_000;
async function api(ruta, { metodo = 'GET', cuerpo, alSalir = false } = {}) {
  const leer = metodo === 'GET';
  const cambia = !leer && !API_NO_CAMBIA.test(ruta); if (cambia) apiOlvidar();
  // La vela, antes de leer. Si no termina de enviarse, no se la espera más de cinco segundos
  if (leer && typeof capVela !== 'undefined' && capVela.enCurso) try { await Promise.race([capVela.enCurso, new Promise(ok => setTimeout(ok, 5000))]); } catch {}
  // Reloj propio y no AbortSignal.timeout: los iPhone con iOS anterior a 16 no lo tienen
  const corte = leer ? new AbortController() : null, reloj = leer ? setTimeout(() => corte.abort(), ESPERA_LEER) : 0;
  let r, datos = null;
  try {
    r = await fetch(ruta, { method: metodo, credentials: 'same-origin', keepalive: alSalir,
      headers: cuerpo ? { 'Content-Type': 'application/json' } : {}, body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: corte ? corte.signal : undefined });
    try { const texto = await r.text(); datos = texto ? JSON.parse(texto) : null; }   // vacía vale: la copia sin activar contesta así
    catch (e) { if (leer && r.status === 200) throw e; }                              // ha llegado cortada
  } catch { throw new Error('sin-conexion'); }
  finally { clearTimeout(reloj); if (cambia) apiOlvidar(); }   // y otra vez al terminar: lo que se pidió entretanto ya es viejo
  return { estado: r.status, datos };
}
// Los Rosarios, las horas y las novenas en marcha los piden a la vez Hoy (que se dibuja varias veces al abrir), el número de
// La capilla y la lista de peticiones. Se preguntan una vez y se comparte la respuesta durante un minuto (T156).
// Se olvida al hacer algo que pueda cambiarla y al volver a la app. Lo que falla no se guarda, y a lo que lleva tres segundos sin contestar
// no se le espera: se pregunta de nuevo. Solo en memoria.
const API_COMPARTE = 60_000, API_ATASCO = 3000, API_NO_CAMBIA = /\/(vista|vela|velas)$|^\/api\/(presente|reacciones|avisos\/)/;
const apiComun = new Map();
const apiOlvidar = () => apiComun.clear();
function apiCompartida(ruta) {
  const hay = apiComun.get(ruta);
  if (hay && performance.now() - hay.t < (hay.llego ? API_COMPARTE : API_ATASCO)) return hay.p;
  const p = api(ruta), ficha = { p, t: performance.now() }, quitar = () => { if (apiComun.get(ruta) === ficha) apiComun.delete(ruta); };
  apiComun.set(ruta, ficha);
  p.then(r => { if (r.estado === 200) ficha.llego = true; else quitar(); }, quitar);
  return p;
}

/* ---------- estado de la pantalla ---------- */
const cap = { vista: 'cargando', aviso: '', persona: null, edad: false, consiento: false, abierta: false };
const capEnIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const capInstalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/* ---------- Google: su código se carga al marcar las dos casillas (o al volver a entrar), nunca antes ---------- */
let capGoogle = null;
function cargarGoogle() {
  if (!capGoogle) capGoogle = new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => {
      google.accounts.id.initialize({ client_id: CAPILLA_GOOGLE_ID, callback: r => capEntrar(r.credential), auto_select: false });
      ok();
    };
    s.onerror = () => { capGoogle = null; mal(new Error('google')); };
    document.head.append(s);
  });
  return capGoogle;
}
function pintarBotonGoogle(hueco) {
  hueco.replaceChildren(capEl('p', { clase: 'cap-nota', texto: 'Un momento…' }));
  cargarGoogle().then(() => {
    if (!hueco.isConnected) return;
    hueco.replaceChildren();
    google.accounts.id.renderButton(hueco, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'es', width: 300 });
  }).catch(() => hueco.replaceChildren(   // sin repintar la página: no se pierde el sitio ni se reintenta solo una y otra vez
    capEl('p', { clase: 'cap-nota', role: 'alert', texto: CAP_TXT.sinRed }),
    capEl('button', { clase: 'btn', type: 'button', texto: 'Volver a intentarlo', on: () => pintarBotonGoogle(hueco) })));
}

/* ---------- abrir y cerrar (con el historial, para que «atrás» vuelva a Hoy) ---------- */
function abrirCapilla() {
  if (!cap.abierta) {
    if (state.screen === 'leer') { state.screen = 'hoy'; document.body.classList.remove('leyendo'); $('#lector').classList.add('hidden'); }
    cap.abierta = true; contar('capilla');
    $('#home').classList.add('hidden'); $('#hero').classList.add('hidden'); $('#capilla').classList.remove('hidden');
    document.body.classList.add('en-capilla');
    $('#navCapilla').setAttribute('aria-current', 'page');
    capNav.pantalla = 'portada'; capNav.datos = {}; capNav.n = 0;
    // Desde las lecturas ocupa su paso: si no, al salir quedaría un «atrás» que no hace nada (T141)
    try { history[history.state && history.state.leer ? 'replaceState' : 'pushState']({ capilla: 1, n: 0 }, ''); } catch {}
    // Dentro, la posición la pone la app (siempre arriba). Si además la mueve el móvil al volver «atrás», en el iPhone de Juan
    // quedó media pantalla sin pintar (28 dic). Vale para las pantallas que se abran desde aquí; Hoy conserva la suya.
    try { history.scrollRestoration = 'manual'; } catch {}
  }
  scrollTo(0, 0);
  return comprobarCapilla();
}
// El botón de la barra: desde cualquier pantalla de dentro lleva a la entrada (Juan, 28 dic). Vuelve por el historial, como
// «atrás»: así se pregunta por un grupo sin guardar y, desde la entrada, «atrás» sale a Hoy sin repetir pantallas.
function tocarCapilla() {
  if (!cap.abierta || cap.vista !== 'miembro' || capNav.pantalla === 'portada') return abrirCapilla();
  if (!capNav.n) return capSustituir('portada');
  capNav.aEntrada = true; history.go(-capNav.n);
}
function ocultarCapilla() {
  if (!cap.abierta) return;
  capVelaEnviar(); cap.guardia = null; capNav.aEntrada = false;
  cap.abierta = false;
  capDejarDeRezar();
  $('#capilla').classList.add('hidden'); $('#home').classList.remove('hidden'); $('#hero').classList.remove('hidden');
  document.body.classList.remove('en-capilla');
  $('#navCapilla').removeAttribute('aria-current');
}
// Salir de La capilla vuelve atrás tantas pantallas como se haya entrado (portada incluida).
let capSaliendoAHoy = false;   // lo lee mas.js: salir con «Hoy» no reabre los Ajustes
function cerrarCapilla() { const s = history.state; if (s && s.capilla) { capSaliendoAHoy = true; history.go(-((s.n || 0) + 1)); } else ocultarCapilla(); }
// Un grupo cambiado y sin guardar: se vuelve a su sitio y se pregunta, sea cual sea el camino de salida («‹», el «atrás»
// del móvil o «Hoy»). Va en captura, antes que las demás escuchas: hasta que se contesta, nadie se entera de la salida.
// La pregunta es una hoja, y las hojas apuntan su propio paso en el historial (base.js): se espera a que acabe cada paso.
const capSinHoja = async () => { for (let k = 0; k < 50 && history.state && history.state.hoja; k++) await new Promise(ok => setTimeout(ok, 20)); };
addEventListener('popstate', async e => {
  if (cap.volviendo) { const listo = cap.volviendo; cap.volviendo = null; e.stopImmediatePropagation(); listo(); return; }   // el regreso al formulario
  const g = cap.guardia, s = history.state;
  if (!g || !g.hayCambios() || (s && s.hoja)) return;
  const pasos = capNav.n - (s && s.capilla ? s.n || 0 : -1), aHoy = capSaliendoAHoy, aEntrada = capNav.aEntrada;
  if (!pasos) { e.stopImmediatePropagation(); return; }   // no se sale, solo se ha cerrado una hoja: no se redibuja, que se perdería lo cambiado
  if (pasos < 0) return;
  // El destino se olvida mientras se pregunta: un «atrás» en ese momento no puede llevar a la entrada sin contestar
  e.stopImmediatePropagation(); capSaliendoAHoy = false; capNav.aEntrada = false;
  await new Promise(ok => { cap.volviendo = ok; history.go(pasos); });
  const que = await capPreguntarGuardar(g);
  if (!que) return;   // cerrada sin elegir: se sigue en el formulario
  await capSinHoja();
  const salir = () => { cap.guardia = null; capSaliendoAHoy = aHoy; capNav.aEntrada = aEntrada; history.go(-pasos); };
  if (que === 'si') g.guardar(salir); else salir();
}, true);
addEventListener('popstate', () => {
  const s = history.state;
  if (!(s && s.capilla)) ocultarCapilla(); else if (cap.abierta) capVolverA(s);
});

// Cierra las pantallas de «Más» antes de abrir La capilla. Tarda unas centésimas: si entretanto se toca «Hoy»,
// devuelve false y La capilla no se abre por encima de lo último que ha pedido la persona.
async function cerrarMasParaCapilla() {
  let hoy = false; const alTocar = () => { hoy = true; }, b = $('#navToday');
  b.addEventListener('click', alTocar);
  await cerrarPantallasMas();
  b.removeEventListener('click', alTocar);
  return !hoy;
}

/* ---------- qué toca mostrar ---------- */
function segunPersona(p) {
  const antes = capLeer('pl-capilla-nombre');
  if (antes && antes !== p.nombre) { capOlvidarBorradores(); capOlvidarJuntos(); }   // otra persona en el mismo móvil: no ve lo que alguien dejó a medias
  cap.persona = p;
  if (p.estado === 'pendiente') { capGuardar('pl-capilla-estado', 'pendiente'); cap.vista = 'espera'; return; }
  capGuardar('pl-capilla-estado', 'miembro');
  cap.vista = capLeer('pl-capilla-bienvenida') ? 'miembro' : 'bienvenida';
}
const capConocida = () => capLeer('pl-capilla-estado') === 'miembro' && !!capLeer('pl-capilla-bienvenida');
async function comprobarCapilla() {
  cap.aviso = ''; cap.avisoBien = false;
  if (capEnIphone() && !capInstalada() && !capLeer('pl-capilla-estado')) { cap.vista = 'instalar'; pintarCapilla(); return; }
  cap.vista = 'cargando'; pintarCapilla();
  try {
    const r = await api('/api/yo');
    if (r.estado === 200 && r.datos) segunPersona(r.datos);
    else if (r.estado === 401) {
      const antes = capLeer('pl-capilla-estado');
      if (antes === 'pendiente') { capGuardar('pl-capilla-estado', null); cap.vista = 'rechazado'; }
      else cap.vista = antes === 'miembro' ? 'volver' : 'invitar';
    } else { cap.falla = true; cap.vista = capConocida() ? 'miembro' : 'sin-conexion'; }
  } catch { cap.falla = false; cap.vista = capConocida() ? 'miembro' : 'sin-conexion'; }   // quien ya es de La capilla entra igual: la lámpara no se apaga sin red
  pintarCapilla();
}
async function capEntrar(credential) {
  const vuelta = cap.vista === 'volver' ? 'volver' : 'invitar';
  cap.vista = 'entrando'; cap.aviso = ''; pintarCapilla();
  try {
    const r = await api('/api/entrar', { metodo: 'POST', cuerpo: { credential, consentimiento: CONSENTIMIENTO_VERSION } });
    if (r.estado === 200 && r.datos) { if (r.datos.estado === 'pendiente') contar('capilla-solicitud'); segunPersona(r.datos); pintarCapilla(); return; }
  } catch {}
  cap.vista = vuelta; cap.aviso = CAP_TXT.errorEntrar; pintarCapilla();
}

/* ---------- pintar ---------- */
const capEl = (tag, props = {}, ...hijos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'texto') e.textContent = v; else if (k === 'clase') e.className = v; else if (k === 'on') e.addEventListener('click', v);
    else e.setAttribute(k, v);
  }
  e.append(...hijos.filter(Boolean)); return e;
};
const CAP_ICONO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1.5v4M10 3.2h4"/><path d="M4.5 11 12 6l7.5 5"/><path d="M6 10v11h12V10"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/></svg>';
function capCabecera(frase) {
  const ico = capEl('div', { clase: 'cap-ico' }); ico.innerHTML = CAP_ICONO;
  return capEl('header', { clase: 'cap-cab' }, ico, capEl('h1', { id: 'capT', texto: 'La capilla', tabindex: '-1' }), capEl('p', { clase: 'cap-frase', texto: frase }));
}
const capEstado = (texto, clase = 'cap-estado') => capEl('p', { clase, role: 'status', texto });
const capBoton = (texto, on, primario = true, id) => capEl('button', { clase: 'btn' + (primario ? ' primary' : ''), type: 'button', texto, on, ...(id ? { id } : {}) });

function capCasilla(id, texto, marcada, alCambiar) {
  const i = capEl('input', { type: 'checkbox', id }); i.checked = marcada;
  i.addEventListener('change', () => alCambiar(i.checked));
  return capEl('label', { clase: 'cap-casilla', for: id }, i, capEl('span', { texto }));
}
// El mismo lema en la invitación y dentro de La capilla.
const CAP_LEMA = 'Deja aquí lo que llevas, o acompaña a quien lo necesita.';

function capHuecoGoogle(activo) {
  const hueco = capEl('div', { clase: 'cap-google', id: 'gsiHueco' });
  if (activo) pintarBotonGoogle(hueco);
  else {
    // No se apaga sin explicación: si faltan casillas, lo dice y lleva a la primera que falta.
    const falta = capEl('p', { clase: 'cap-nota', id: 'gsiFalta', 'aria-live': 'polite' });
    hueco.append(capEl('button', { clase: 'btn primary cap-google-espera', type: 'button', id: 'gsiEspera', texto: 'Continuar con Google', on: () => {
      falta.textContent = 'Marca las dos casillas de arriba para seguir.';
      const casilla = !cap.edad ? $('#capEdad') : $('#capConsiento');
      if (casilla) casilla.focus();
    } }), falta);
  }
  return hueco;
}

const CAP_VISTAS = {
  cargando: () => [capCabecera(CAP_LEMA), capEstado('Un momento…')],
  entrando: () => [capCabecera(CAP_LEMA), capEstado('Entrando…')],

  invitar: () => {
    const listo = cap.edad && cap.consiento;
    const hueco = capHuecoGoogle(listo);
    const alCambiar = () => { const h = $('#gsiHueco'); if (h) h.replaceWith(capHuecoGoogle(cap.edad && cap.consiento)); };
    return [
      capCabecera(CAP_LEMA),
      capEl('p', { clase: 'cap-intro', texto: 'Aquí rezamos unos por otros, damos gracias juntos y nos unimos en la oración: una vela por quien lo está pasando mal, un rato rezando por todos y un Rosario entre todos.' }),
      capEl('ol', { clase: 'cap-pasos' },
        capEl('li', { texto: 'Entras con tu cuenta de Google.' }),
        capEl('li', { texto: 'Juan te da paso.' }),
        capEl('li', { texto: 'Vuelves a La capilla y ya puedes entrar.' })),   // sin prometer avisos hasta la Fase 1C
      capEl('div', { clase: 'cap-datos' },
        capEl('p', {}, capEl('strong', { texto: 'Qué se guarda. ' }), 'Tu nombre y tu correo de Google, y lo que tú decidas compartir.'),
        capEl('p', {}, capEl('strong', { texto: 'Quién lo ve. ' }), 'Lo que compartes llega solo a las personas que elijas. Nada es público ni aparece en internet. Se guarda cifrado en un servidor de la Unión Europea.'),
        capEl('p', {}, capEl('strong', { texto: 'Tú decides. ' }), 'Puedes darte de baja cuando quieras desde «Más», y se borra todo lo tuyo.'),
        capEl('p', { clase: 'cap-resp', texto: 'Responsable: Juan, que administra la app para la familia.' }),
        capEl('button', { clase: 'link', type: 'button', id: 'capPriv', texto: 'Ver la información completa sobre privacidad ›', on: () => $('#privacidad').showModal() })),
      capCasilla('capEdad', 'Tengo 18 años o más.', cap.edad, v => { cap.edad = v; alCambiar(); }),
      capCasilla('capConsiento', 'Doy mi consentimiento expreso para que se guarden y compartan, con las personas que yo elija, las peticiones, acciones de gracias y oraciones que publique, aunque muestren mis creencias religiosas.', cap.consiento, v => { cap.consiento = v; alCambiar(); }),
      hueco,
      cap.aviso ? capEstado(cap.aviso, cap.avisoBien ? 'cap-estado' : 'cap-estado cap-error') : capEl('p', { clase: 'cap-nota', texto: 'Juan revisará tu solicitud. Hasta que te dé paso no se comparte nada tuyo.' }),
    ];
  },

  instalar: () => [
    capCabecera(CAP_LEMA),
    capEl('h2', { clase: 'cap-h2', texto: 'Primero, instala La Palabra de hoy' }),
    capEl('p', { texto: 'La capilla está dentro de la app. Para entrar y recibir sus avisos, en el iPhone la app tiene que estar en tu pantalla de inicio: lo que hagas aquí, en Safari, no pasaría a la app.' }),
    capEl('ol', { clase: 'cap-pasos' },
      capEl('li', { texto: 'En Safari, toca Compartir (el cuadrado con la flecha hacia arriba).' }),
      capEl('li', { texto: 'Elige «Añadir a pantalla de inicio» y toca «Añadir».' }),
      capEl('li', { texto: 'Abre La Palabra de hoy desde su icono y toca «La capilla».' })),
  ],

  espera: () => [
    capCabecera(CAP_LEMA),
    capEstado(CAP_TXT.espera),
    capEl('p', { clase: 'cap-nota', texto: 'Mientras tanto, todo lo demás de la app funciona como siempre.' }),
    typeof avisosOfertaEspera === 'function' ? (avisosRevisarEspera(), avisosOfertaEspera()) : null,   // capilla-avisos.js
    capBoton('Comprobar ahora', comprobarCapilla, false, 'capComprobar'),
  ],

  rechazado: () => [
    capCabecera(CAP_LEMA),
    capEstado(CAP_TXT.rechazo),
    capBoton('Volver a pedir entrar', () => { cap.vista = 'invitar'; pintarCapilla(); }, false),
  ],

  volver: () => [
    capCabecera('Deja aquí lo que llevas, o acompaña a quien lo necesita.'),
    capEl('p', { clase: 'cap-intro', texto: 'Tu sesión ha terminado. Vuelve a entrar con tu cuenta de Google.' }),
    capHuecoGoogle(true),
    cap.aviso ? capEstado(cap.aviso, 'cap-estado cap-error') : null,
  ],

  bienvenida: () => [
    capCabecera('Deja aquí lo que llevas, o acompaña a quien lo necesita.'),
    capEl('h2', { clase: 'cap-h2', texto: 'Ya formas parte de La capilla' }),
    capEstado(`Hola, ${cap.persona ? cap.persona.nombre : ''}. Desde ahora puedes pedir oración, dar gracias y rezar con la familia.`),
    capEl('p', { clase: 'cap-nombre' }, 'En La capilla te verán como ', capEl('strong', { clase: 'cap-chip', texto: cap.persona ? cap.persona.nombre : '' })),
    cap.persona && cap.persona.es_admin ? null : capEl('p', { clase: 'cap-nota', texto: 'Si no es correcto, díselo a Juan.' }),
    capBoton('Entrar en La capilla', () => { capGuardar('pl-capilla-bienvenida', '1'); cap.vista = 'miembro'; pintarCapilla(); }, true, 'capBienvenidaOk'),
  ],

  miembro: () => vistaMiembro(),   // capilla-peticiones.js

  'sin-conexion': () => [
    capCabecera(CAP_LEMA),
    capEstado(cap.falla ? CAP_TXT.sinServidor : CAP_TXT.sinRed),
    capBoton('Reintentar', comprobarCapilla, false),
  ],
};

function pintarCapilla() {
  const caja = $('#capIn');
  capDejarDeRezar();   // la pantalla que se reza lo vuelve a pedir (capRezar)
  cap.guardia = null;   // la pantalla que lo necesite, lo pone
  caja.replaceChildren(...solasEnVista(cap.vista, CAP_VISTAS[cap.vista]().filter(Boolean)));   // a-solas.js
  if (typeof pintarMasCapilla === 'function') pintarMasCapilla();
}

/* ---------- Mi perfil (boceto del 23 dic): lo tuyo, según quién eres ----------
   Cuatro perfiles: sin registrar, esperando paso, miembro y administrador. El botón del calendario lleva el
   nombre de pila registrado en La capilla (recordado en el móvil, para verlo también sin red) o «Mi perfil». */
const PERFIL_INVITA = {
  nuevo: { txt: 'Un lugar para pedir oración, dar gracias y rezar unos por otros, solo con la familia. Lo que compartes no es público: solo lo ven las personas que tú eliges.',
    boton: 'Unirme a La capilla', nota: 'Entrarás con tu cuenta de Google y Juan te dará paso.' },
  espera: { txt: 'Juan revisará tu solicitud. Cuando te dé paso, lo verás aquí.', boton: 'Ver mi solicitud', nota: '' },
};
function pintarMasCapilla() {
  if (!$('#perfil')) return;
  const p = cap.persona, guardado = capLeer('pl-capilla-estado');
  const miembro = !!(p && p.estado === 'aprobado'), admin = miembro && !!p.es_admin;
  const espera = p ? p.estado === 'pendiente' : guardado === 'pendiente';
  if (miembro) capGuardar('pl-capilla-nombre', p.nombre);
  // Mientras el servidor contesta, quien ya es miembro ve su nombre recordado; nada de La capilla hasta saber quién es.
  const nombre = miembro ? p.nombre : (!p && guardado === 'miembro' ? capLeer('pl-capilla-nombre') || '' : '');
  const pila = String(nombre).trim().split(/\s+/)[0] || '';
  $('#perfilNombre').textContent = pila || 'Mi perfil';
  $('#perfilBtn').setAttribute('aria-label', pila ? `${pila}, mi perfil` : 'Mi perfil');
  $('#perfilT').textContent = pila || 'Mi perfil';
  $('#perfilQuien').hidden = !pila;
  $('#perfilIni').textContent = pila.charAt(0).toUpperCase(); $('#perfilQuienN').textContent = nombre;
  $('#perfilEtq').hidden = !admin;
  $('#capMasAdmin').hidden = !admin;
  $('#capMas').hidden = !p; $('#capSalir').hidden = !p;
  $('#darmeDeBaja').hidden = !p; $('#salirTodos').hidden = !p;
  $('#misGrupos').hidden = !miembro;
  $('#abrirAvisos').hidden = !p;
  const inv = $('#perfilInvita'), cual = espera ? PERFIL_INVITA.espera : PERFIL_INVITA.nuevo;
  inv.hidden = miembro || (!p && guardado === 'miembro');
  $('#perfilInvitaTxt').textContent = cual.txt;
  if (espera && typeof avisosRevisarPerfil === 'function') avisosRevisarPerfil();   // «te avisaremos», solo si de verdad se le va a avisar
  $('#perfilUnirme').textContent = cual.boton;
  $('#perfilInvitaNota').textContent = cual.nota; $('#perfilInvitaNota').hidden = !cual.nota;
  if (typeof pintarResumenAvisos === 'function') pintarResumenAvisos();
  if (admin) { pintarResumen(); if ($('#perfil').open) { pintarPublicado(); pintarVersion(); pintarUltimaCopia(); } }
  else { $('#publicado').replaceChildren(); $('#appVersion').replaceChildren(); $('#appCopia').replaceChildren(); }
}

/* Lo publicado (Juan, 26 dic): qué lecturas y meditaciones hay en la web de este mes y del siguiente.
   Se pregunta a la web, no al móvil. Primero con HEAD («¿existe?», sin descargar el fichero): la copia sin
   conexión de la app (sw.js) solo atiende las descargas normales, así que no puede contestar en su lugar. */
const ESPERA_PUBLICADO = 10_000;
const pedirPublicado = (ruta, method) => fetch(ruta, { method, cache: method === 'HEAD' ? 'no-store' : 'no-cache', signal: AbortSignal.timeout(ESPERA_PUBLICADO) });
async function estaPublicado(ruta) {
  const r = await pedirPublicado(ruta, 'HEAD');
  if (r.ok) return true;
  if (r.status === 404) return false;
  throw new Error('la web contesta ' + r.status);   // un fallo de la web no es un «aún no»
}
async function lecturasPublicadas(y, m) {
  for (const n of pdfNames(y, m)) if (await estaPublicado('data/pdf/' + encodeURIComponent(n))) return true;
  return false;
}
// null: aún no hay fichero; si lo hay, cuántos días del mes están sin preparar (0 = completo).
async function diasSinMeditacion(y, m) {
  const mes = `${y}-${String(m).padStart(2, '0')}`, ruta = `data/meditaciones/${mes}.json`;
  if (!await estaPublicado(ruta)) return null;
  const r = await pedirPublicado(ruta, 'GET');
  if (!r.ok) throw new Error('la web contesta ' + r.status);
  const dias = (await r.json()).dias || {};
  let faltan = 0;
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) if (!meditacionLista(dias[`${mes}-${String(d).padStart(2, '0')}`])) faltan++;
  return faltan;
}
async function lineaPublicado(y, m) {
  const nombre = `${mayus(MESES[m - 1])} de ${y}`;
  // Cada dato va en su trozo para que no se parta entre dos renglones. El ✓ se ve; el lector de pantalla dice «publicadas».
  const dato = (...t) => ['\u00a0· ', capEl('span', { clase: 'pub-dato' }, ...t)];
  const hecho = que => dato(`${que} `, capEl('span', { 'aria-hidden': 'true', texto: '✓' }), capEl('span', { clase: 'sr', texto: 'publicadas' }));
  try {
    const [lecturas, faltan] = await Promise.all([lecturasPublicadas(y, m), diasSinMeditacion(y, m)]);
    return [capEl('b', { texto: nombre }), ...(lecturas ? hecho('Lecturas') : dato('Lecturas: aún no')),
      ...(faltan === 0 ? hecho('Meditaciones') : dato(faltan === null ? 'Meditaciones: aún no' : `Meditaciones: ${faltan === 1 ? 'falta 1 día' : `faltan ${faltan} días`}`))];
  } catch { return [capEl('b', { texto: nombre }), ...dato('No se puede comprobar ahora')]; }
}
let turnoPublicado = 0;
async function pintarPublicado() {
  const turno = ++turnoPublicado, ul = $('#publicado'), hoy = parseISO(todayISO());
  const meses = [0, 1].map(k => new Date(hoy.getFullYear(), hoy.getMonth() + k, 1)).map(f => [f.getFullYear(), f.getMonth() + 1]);
  if (!ul.children.length) ul.replaceChildren(...meses.map(([y, m]) => capEl('li', {}, capEl('b', { texto: `${mayus(MESES[m - 1])} de ${y}` }), ' · Comprobando…')));
  const lineas = await Promise.all(meses.map(([y, m]) => lineaPublicado(y, m)));
  if (turno !== turnoPublicado || !(cap.persona && cap.persona.es_admin)) return;   // otra comprobación más reciente, o ya ha salido
  ul.replaceChildren(...lineas.map(l => capEl('li', {}, ...l)));
}
/* La versión de la app y la última copia, en «Mi perfil» (Juan, 28 dic). La versión publicada se pregunta a la web;
   la de este móvil es la de la página abierta (VERSION_APP, en base.js). */
async function versionPublicada() {
  const r = await fetch('sw.js', { cache: 'no-store', signal: AbortSignal.timeout(ESPERA_PUBLICADO) });
  const m = r.ok && /VERSION = 'v(\d+)'/.exec(await r.text());
  if (!m) throw new Error('sin versión');
  return Number(m[1]);
}
const lineaApp = (li, nombre, ...t) => li.replaceChildren(capEl('b', { texto: nombre }), '\u00a0· ', ...t);
let turnoVersion = 0;
async function pintarVersion() {
  const turno = ++turnoVersion, li = $('#appVersion');
  if (!li.childNodes.length) lineaApp(li, 'App', `versión ${VERSION_APP}`);
  let texto;
  try {
    const web = await versionPublicada();
    texto = web > VERSION_APP ? `versión ${web}. En este móvil, la ${VERSION_APP}: cierra la app y vuelve a abrirla` : `versión ${VERSION_APP}`;
  } catch { texto = `en este móvil, la versión ${VERSION_APP}. No se puede comprobar ahora si hay otra`; }
  if (turno !== turnoVersion || !(cap.persona && cap.persona.es_admin)) return;
  lineaApp(li, 'App', texto);
}
// El servidor contesta null si la copia no está puesta en marcha: entonces no sale la línea.
async function pintarUltimaCopia() {
  const li = $('#appCopia'), nombre = 'Copia de seguridad';
  let c; try { const r = await api('/api/admin/copia'); if (r.estado === 200) c = r.datos; } catch {}
  if (!(cap.persona && cap.persona.es_admin)) return;
  if (c === null) return li.replaceChildren();
  if (!c) return lineaApp(li, nombre, 'no se puede comprobar ahora');
  if (!c.bien) return lineaApp(li, nombre, 'no se está guardando: avisa a Claude');
  if (!c.ultima) return lineaApp(li, nombre, 'la primera, esta madrugada');
  lineaApp(li, nombre, capEl('span', { clase: 'pub-dato' }, cuandoCopia(c.ultima) + ' ', capEl('span', { 'aria-hidden': 'true', texto: '✓' }), capEl('span', { clase: 'sr', texto: 'bien' })));
}
// El número junto a «Administrar La capilla»: solicitudes que esperan + avisos de baja sin ver.
async function pintarResumen() {
  let n = 0;
  try { const r = await api('/api/admin/resumen'); if (r.estado === 200) n = r.datos.solicitudes + r.datos.bajas; } catch {}
  const num = $('#adminNum'); num.textContent = n > 9 ? '9+' : String(n); num.hidden = !n;
  $('#adminResumen').textContent = n ? (n === 1 ? '1 novedad' : `${n} novedades`) : 'Dar paso, cambiar nombres y bajas';
}
// Al abrir «Más» sin haber pasado por La capilla, se pregunta al servidor quién eres (solo si este móvil ya entró alguna vez).
function capMasAlAbrir() {
  pintarMasCapilla();
  if (cap.persona || !capLeer('pl-capilla-estado')) return;
  api('/api/yo').then(r => { cap.persona = r.estado === 200 ? r.datos : null; pintarMasCapilla(); }).catch(() => {});
}

// Confirmación con <dialog> nativo: devuelve true solo si se pulsa el botón de la acción.
function capConfirmar(titulo, texto, accion) { return capPreguntar(titulo, texto, accion, 'Cancelar').then(v => v === 'si'); }
const capPreguntarGuardar = g => capPreguntar(g.titulo, g.texto(), 'Guardar', 'Salir sin guardar');
// Devuelve 'si', 'no' o '' (cerrada sin elegir).
function capPreguntar(titulo, texto, accion, no, apilados = false) {
  const d = $('#capConfirma'); d.classList.toggle('apilados', apilados);   // apilados: un botón debajo del otro
  $('#capConfirmaNo').textContent = no;
  $('#capConfirmaT').textContent = titulo; $('#capConfirmaTxt').textContent = texto; $('#capConfirmaSi').textContent = accion;
  return new Promise(ok => {
    const fin = v => { d.removeEventListener('close', alCerrar); ok(v); };
    const alCerrar = () => fin(d.returnValue);
    d.returnValue = ''; d.addEventListener('close', alCerrar);
    d.showModal(); $('#capConfirmaT').focus();
  });
}

const adm = { solicitudes: [], miembros: [], bajas: [] };
const capFecha = iso => { const f = new Date(iso); return isNaN(f) ? '' : f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', ''); };
const capFechaLarga = iso => { const f = new Date(iso); return isNaN(f) ? '' : f.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); };
function adminAviso(texto, reintentar = false) {
  const e = $('#adminEstado'); e.textContent = texto; e.hidden = !texto;
  $('#adminReintentar').hidden = !reintentar;
  if (texto) e.focus();   // el foco no se pierde cuando desaparece la fila tocada
}
async function cargarAdmin() {
  adminAviso('');
  $('#adminNovedades').replaceChildren(capEl('li', { clase: 'adm-vacio', texto: 'Cargando…' }));
  $('#adminSolicitudes').replaceChildren(); $('#adminMiembros').replaceChildren();
  try {
    const [s, m, b] = await Promise.all([api('/api/admin/solicitudes'), api('/api/admin/miembros'), api('/api/admin/bajas')]);
    if (s.estado !== 200 || m.estado !== 200) { $('#adminNovedades').replaceChildren(); adminAviso('No tienes permiso para administrar La capilla.'); return; }
    adm.solicitudes = s.datos || []; adm.miembros = m.datos || []; adm.bajas = b.estado === 200 ? b.datos || [] : [];
    pintarAdmin();
    // Los avisos de baja ya se han visto: se borran del servidor (siguen en pantalla hasta salir).
    if (adm.bajas.length) api('/api/admin/bajas/vistas', { metodo: 'POST', cuerpo: { hasta: Math.max(...adm.bajas.map(x => x.id)) } }).then(pintarResumen).catch(() => {});
  } catch { $('#adminNovedades').replaceChildren(); adminAviso(CAP_TXT.sinRed, true); }
}
// «avisar»: dónde se dice si falla. Con una ventana abierta encima, tiene que ser en ella.
async function adminAccion(metodo, ruta, hecho, cuerpo, avisar = adminAviso) {
  try {
    const r = await api(ruta, { metodo, cuerpo });
    if (r.estado >= 200 && r.estado < 300) { hecho(r.datos); pintarAdmin(); pintarResumen(); return true; }
    avisar(r.estado === 400 ? 'Escribe un nombre de 1 a 60 letras.' : 'No se ha podido hacer. Inténtalo de nuevo.');
  } catch { avisar(CAP_TXT.sinRed); }
  return false;
}
// «Dar paso…»: primero se elige el nombre con el que la verá la familia (viene el de Google escrito).
function darPaso(q) {
  const d = $('#darPaso');
  $('#darPasoT').textContent = `Dar paso a ${q.nombre}`;
  $('#darPasoCorreo').textContent = q.correo;
  $('#darPasoGoogle').textContent = `Google le llama «${q.nombre}». Puedes cambiarlo cuando quieras desde su ficha.`;
  $('#darPasoNombre').value = q.nombre;
  d.returnValue = ''; d.showModal(); $('#darPasoNombre').select();
  d.addEventListener('close', () => {
    if (d.returnValue !== 'si') return;
    const nombre = $('#darPasoNombre').value.replace(/\s+/g, ' ').trim();
    adminAccion('POST', `/api/admin/solicitudes/${q.id}/aprobar`, () => {
      adm.solicitudes = adm.solicitudes.filter(x => x.id !== q.id);
      adm.miembros.push({ id: q.id, nombre, nombre_google: q.nombre, correo: q.correo, es_admin: false, aprobado_en: new Date().toISOString() });
      adm.miembros.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      adminAviso(`${nombre} ya forma parte de La capilla.`);
    }, { nombre });
  }, { once: true });
}
function pintarAdmin() {
  const fila = (nombre, detalle, ...botones) => capEl('li', {},
    capEl('div', { clase: 'adm-quien' }, capEl('b', { texto: nombre }), capEl('small', { texto: detalle })),
    botones.length ? capEl('div', { clase: 'adm-btns' }, ...botones) : null);
  const boton = (texto, etiqueta, on, primario) => capEl('button', { clase: 'btn' + (primario ? ' primary' : ''), type: 'button', texto, 'aria-label': etiqueta, on });
  const novedad = (ico, texto, cuando) => capEl('li', {}, capEl('span', { clase: 'adm-ico', 'aria-hidden': 'true', texto: ico }),
    capEl('div', { clase: 'adm-quien' }, capEl('b', { texto }), capEl('small', { texto: cuando })));

  // Las solicitudes ya tienen su bloque «Quieren entrar»: en Novedades solo van las bajas, para no repetir.
  const nov = [
    ...adm.bajas.map(b => novedad('🕊️', b.tipo === 'retira' ? `${b.nombre} ha retirado su solicitud` : `${b.nombre} se ha dado de baja`, `${capFecha(b.creado_en)} · se borró todo lo suyo`)),
  ];
  $('#adminNovedades').replaceChildren(...nov);
  $('#adminNovBloque').hidden = !nov.length;

  $('#adminSolicitudes').replaceChildren(...(adm.solicitudes.length ? adm.solicitudes.map(q => fila(q.nombre, [q.correo, capFecha(q.creado_en)].filter(Boolean).join(' · '),
    boton('Dar paso…', `Dar paso a ${q.nombre}`, () => darPaso(q), true),
    boton('Rechazar', `Rechazar la solicitud de ${q.nombre}`, async () => {
      if (!await capConfirmar(`¿Rechazar la solicitud de ${q.nombre}?`, 'Se borrarán su nombre y su correo. Podrá volver a pedir entrar más adelante.', 'Rechazar')) return;
      adminAccion('POST', `/api/admin/solicitudes/${q.id}/rechazar`, () => {
        adm.solicitudes = adm.solicitudes.filter(x => x.id !== q.id);
        adminAviso(`Solicitud de ${q.nombre} rechazada y borrada.`);
      });
    }))) : [capEl('li', { clase: 'adm-vacio', texto: 'No hay solicitudes pendientes.' })]));

  $('#adminMiembros').replaceChildren(...adm.miembros.map(m => capEl('li', { clase: 'adm-fila' },
    capEl('button', { type: 'button', clase: 'adm-abrir', 'aria-label': `${m.nombre}${m.es_admin ? ' (tú)' : ''}: ver su ficha`, on: () => abrirFicha(m) },
      capEl('span', { clase: 'adm-quien' }, capEl('b', { texto: m.es_admin ? `${m.nombre} (tú)` : m.nombre }), capEl('small', { texto: m.es_admin ? 'administras' : (m.aprobado_en ? `desde el ${capFecha(m.aprobado_en)}` : m.correo) })),
      capEl('span', { 'aria-hidden': 'true', clase: 'adm-flecha', texto: '›' })))));
}
// Ficha de una persona: cambiar su nombre cuantas veces haga falta, ver sus datos y darla de baja.
let fichaDe = null;
function abrirFicha(m) {
  fichaDe = m;
  $('#fichaT').textContent = m.es_admin ? `${m.nombre} (tú)` : m.nombre;
  $('#fichaNombre').value = m.nombre;
  fichaCambio();
  const e = $('#fichaEstado'); e.hidden = true; e.textContent = '';
  const dato = (t, v) => [capEl('dt', { texto: t }), capEl('dd', { texto: v })];
  $('#fichaDatos').replaceChildren(...dato('Correo', m.correo), ...dato('Nombre en Google', m.nombre_google || m.nombre),
    ...(m.aprobado_en ? dato('En La capilla desde', capFechaLarga(m.aprobado_en)) : []),
    ...(typeof m.sesiones === 'number' && !m.es_admin ? dato('Sesión abierta en', m.sesiones === 0 ? 'ningún móvil' : m.sesiones === 1 ? '1 móvil' : `${m.sesiones} móviles`) : []));
  $('#fichaSalir').hidden = !!m.es_admin || m.sesiones === 0;
  const baja = $('#fichaBaja'); baja.hidden = !!m.es_admin; baja.textContent = `Dar de baja a ${m.nombre}`;
  $('#ficha').showModal();
}
// «Guardar el nombre» solo se destaca cuando hay un cambio que guardar.
function fichaCambio() {
  const cambiado = fichaDe && $('#fichaNombre').value.replace(/\s+/g, ' ').trim() !== fichaDe.nombre;
  $('#fichaGuardar').classList.toggle('primary', !!cambiado);
}
async function guardarFicha(ev) {
  ev.preventDefault();
  const m = fichaDe, nombre = $('#fichaNombre').value.replace(/\s+/g, ' ').trim();
  const e = $('#fichaEstado');
  const decir = t => { e.textContent = t; e.hidden = false; e.focus(); };
  if (!nombre) return decir('Escribe un nombre de 1 a 60 letras.');
  try {
    const r = await api(`/api/admin/miembros/${m.id}`, { metodo: 'PATCH', cuerpo: { nombre } });
    if (r.estado !== 200) return decir(r.estado === 400 ? 'Escribe un nombre de 1 a 60 letras.' : 'No se ha podido guardar. Inténtalo de nuevo.');
    m.nombre = r.datos.nombre;
    if (cap.persona && cap.persona.es_admin && m.es_admin) cap.persona.nombre = m.nombre;
    $('#fichaT').textContent = m.es_admin ? `${m.nombre} (tú)` : m.nombre; fichaCambio(); $('#fichaBaja').textContent = `Dar de baja a ${m.nombre}`;
    adm.miembros.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); pintarAdmin();
    decir(`Guardado. La familia verá a esta persona como «${m.nombre}».`);
  } catch { decir(CAP_TXT.sinRed); }
}
// Móvil perdido o prestado: cierra sus sesiones sin borrar a la persona ni lo que ha compartido.
async function cerrarSesionesFicha() {
  const m = fichaDe;
  if (!await capConfirmar(`¿Cerrar las sesiones de ${m.nombre}?`, 'Tendrá que volver a entrar con Google. No se borra nada.', 'Cerrar sus sesiones')) return;
  const e = $('#fichaEstado');
  const decir = t => { e.textContent = t; e.hidden = false; e.focus(); };
  try {
    const r = await api(`/api/admin/miembros/${m.id}/cerrar-sesiones`, { metodo: 'POST', cuerpo: {} });
    if (r.estado !== 204) return decir('No se han podido cerrar. Inténtalo de nuevo.');
    m.sesiones = 0; abrirFicha(m);
    decir(`Sesiones cerradas. ${m.nombre} tendrá que volver a entrar con Google.`);
  } catch { decir(CAP_TXT.sinRed); }
}
async function bajaDesdeFicha() {
  const m = fichaDe;
  if (!await capConfirmar(`¿Dar de baja a ${m.nombre}?`, 'Se borrará su nombre, su correo y todo lo que haya compartido. No se puede deshacer.', 'Dar de baja')) return;
  const hecho = await adminAccion('DELETE', `/api/admin/miembros/${m.id}`, () => {
    adm.miembros = adm.miembros.filter(x => x.id !== m.id);
  }, undefined, t => { const e = $('#fichaEstado'); e.textContent = t; e.hidden = false; e.focus(); });
  if (hecho) { $('#ficha').close(); adminAviso(`${m.nombre} ya no forma parte de La capilla. Se ha borrado todo lo suyo.`); }
}
// Encima de los Ajustes, sin cerrarlos: «atrás» vuelve a ellos (Juan, 23 dic).
async function abrirAdmin() {
  $('#admin').showModal();
  cargarAdmin();
}
async function darmeDeBaja() {
  if (!await capConfirmar('¿Darte de baja de La capilla?', 'Se borrará tu nombre, tu correo y todo lo que hayas compartido. Lo de tu móvil (oraciones, intenciones, eventos) no se toca. Juan recibirá un aviso de que te has ido. Si alguien reza contigo por lo que pides, sabrá que termina, sin decir por qué.', 'Darme de baja')) return;
  let r;
  try { r = await api('/api/yo', { metodo: 'DELETE' }); } catch { alert(CAP_TXT.sinRed); return; }
  if (r.estado < 200 || r.estado >= 300) { alert('No se ha podido completar la baja. Inténtalo de nuevo.'); return; }
  capGuardar('pl-capilla-estado', null); capGuardar('pl-capilla-bienvenida', null); capGuardar('pl-capilla-nombre', null); capOlvidarBorradores(); capOlvidarJuntos(); capNumero(0);
  cap.persona = null; cap.edad = false; cap.consiento = false; pintarMasCapilla();
  await cerrarPantallasMas();
  await abrirCapilla();
  cap.aviso = 'Te has dado de baja. Se ha borrado todo lo tuyo.'; cap.avisoBien = true; pintarCapilla();
}

// Cierra La capilla en todos los móviles de la persona (también en este). No borra nada.
async function salirTodos() {
  if (!await capConfirmar('¿Cerrar La capilla en todos tus móviles?', 'Tendrás que volver a entrar con Google en cada móvil. No se borra nada de lo que has compartido.', 'Cerrar en todos')) return;
  let r;
  try { r = await api('/api/salir-todos', { metodo: 'POST', cuerpo: {} }); } catch { alert(CAP_TXT.sinRed); return; }
  if (r.estado !== 204) { alert('No se ha podido cerrar. Inténtalo de nuevo.'); return; }
  const esperaba = cap.persona ? cap.persona.estado === 'pendiente' : capLeer('pl-capilla-estado') === 'pendiente';
  if (esperaba) capGuardar('pl-capilla-estado', null);   // su solicitud sigue en pie: que no se lea como un rechazo
  cap.persona = null; capGuardar('pl-capilla-nombre', null); capOlvidarBorradores(); capOlvidarJuntos(); capNumero(0); pintarMasCapilla();
  await cerrarPantallasMas();
  await abrirCapilla();
  cap.aviso = esperaba ? 'Has cerrado La capilla en todos tus móviles. Tu solicitud sigue en pie: para verla, entra con Google.'
    : 'Has cerrado La capilla en todos tus móviles. Para volver, entra con Google.'; cap.avisoBien = true; pintarCapilla();
}

/* ---------- puesta en marcha ---------- */
(() => {
  document.body.classList.add('con-capilla');
  const pl = $('#capPlantillas'); if (pl) pl.replaceWith(pl.content);   // las pantallas de administración solo existen con La capilla
  const nc = document.createElement('button'); nc.id = 'navCapilla';
  nc.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1.5v4M10 3.2h4"/><path d="M4.5 11 12 6l7.5 5"/><path d="M6 10v11h12V10"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/></svg><span>La capilla</span>';
  $('#navToday').after(nc);
  $('#navListen').hidden = true;
  const eh = $('#escucharHoy'); eh.hidden = false;
  eh.disabled = $('#navListen').disabled;
  eh.addEventListener('click', () => $('#navListen').click());
  $('#navCapilla').addEventListener('click', tocarCapilla);
  $('#navToday').addEventListener('click', cerrarCapilla);
  $('#privX').addEventListener('click', () => $('#privacidad').close());
  // El nombre del botón se ve al abrir el calendario; el perfil, al tocarlo.
  $('#moreBtn').addEventListener('click', capMasAlAbrir);
  $('#perfilBtn').addEventListener('click', capMasAlAbrir);
  $('#perfilPanel').addEventListener('click', () => abrirPanel());   // en capilla-panel.js, que carga después
  $('#perfilUnirme').addEventListener('click', async () => { if (await cerrarMasParaCapilla()) await abrirCapilla(); });
  pintarMasCapilla();
  $('#abrirAdmin').addEventListener('click', abrirAdmin);
  $('#darmeDeBaja').addEventListener('click', darmeDeBaja);
  $('#salirTodos').addEventListener('click', salirTodos);
  $('#misGrupos').addEventListener('click', () => abrirMisGrupos());   // está en capilla-compartir.js, que carga después
  $('#adminX').addEventListener('click', () => $('#admin').close());
  $('#adminReintentar').addEventListener('click', cargarAdmin);
  $('#fichaX').addEventListener('click', () => $('#ficha').close());
  $('#fichaForm').addEventListener('submit', guardarFicha);
  $('#fichaNombre').addEventListener('input', fichaCambio);
  $('#fichaBaja').addEventListener('click', bajaDesdeFicha);
  $('#fichaSalir').addEventListener('click', cerrarSesionesFicha);
  $('#ficha').addEventListener('close', () => { if ($('#admin').open) $('#adminT').focus(); });
})();
