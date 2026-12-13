/* capilla.js — La capilla: el espacio compartido de la familia (Fase 1A: entrar y esperar a que Juan dé paso).
   Está oculta hasta el estreno: solo aparece al abrir la app con ?capilla=1 (y se quita con ?capilla=0).
   Lo personal (Hoy) no cambia: La capilla es lo único que habla con el servidor (/api/*).
   Todo nombre que llega del servidor se pinta con textContent, nunca como HTML. */
'use strict';

const CAPILLA_GOOGLE_ID = '261046088080-lmc9466beqmh3sj8dut079fu7ghdl8ed.apps.googleusercontent.com';   // público por diseño
const CONSENTIMIENTO_VERSION = 'borrador-1';   // cambia cuando cambie el texto legal: se vuelve a pedir
const CAP_TXT = {
  espera: 'Juan revisará tu solicitud. Te avisaremos cuando te dé paso.',
  rechazo: 'No se ha podido completar tu solicitud. Si crees que es un error, habla con Juan.',
  sinRed: 'Sin conexión. La capilla necesita internet; lo demás de la app funciona.',
  errorEntrar: 'No se ha podido entrar. Inténtalo de nuevo.',
};

/* ---------- interruptor oculto ---------- */
function capillaActiva() {
  const q = new URLSearchParams(location.search).get('capilla');
  try {
    if (q === '1') localStorage.setItem('pl-capilla', '1');
    if (q === '0') localStorage.removeItem('pl-capilla');
    return localStorage.getItem('pl-capilla') === '1';
  } catch { return q === '1'; }
}
const capLeer = k => { try { return localStorage.getItem(k); } catch { return null; } };
const capGuardar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };

/* ---------- servidor ---------- */
// Devuelve { estado, datos }. Si no hay red, lanza Error('sin-conexion').
async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  let r;
  try {
    r = await fetch(ruta, { method: metodo, credentials: 'same-origin',
      headers: cuerpo ? { 'Content-Type': 'application/json' } : {}, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  } catch { throw new Error('sin-conexion'); }
  let datos = null; try { datos = await r.json(); } catch {}
  return { estado: r.status, datos };
}

/* ---------- estado de la pantalla ---------- */
const cap = { vista: 'cargando', aviso: '', persona: null, edad: false, consiento: false, abierta: false };
const capEnIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const capInstalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/* ---------- Google: el script se carga solo cuando hace falta, nunca al abrir la app ---------- */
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
  cargarGoogle().then(() => {
    if (!hueco.isConnected) return;
    google.accounts.id.renderButton(hueco, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'es', width: 300 });
  }).catch(() => { cap.aviso = CAP_TXT.sinRed; pintarCapilla(); });
}

/* ---------- abrir y cerrar (con el historial, para que «atrás» vuelva a Hoy) ---------- */
function abrirCapilla() {
  if (!cap.abierta) {
    if (state.screen === 'leer') { state.screen = 'hoy'; document.body.classList.remove('leyendo'); $('#lector').classList.add('hidden'); }
    cap.abierta = true;
    $('#home').classList.add('hidden'); $('#hero').classList.add('hidden'); $('#capilla').classList.remove('hidden');
    document.body.classList.add('en-capilla');
    $('#navCapilla').setAttribute('aria-current', 'page');
    try { history.pushState({ capilla: 1 }, ''); } catch {}
  }
  scrollTo(0, 0);
  comprobarCapilla();
}
function ocultarCapilla() {
  if (!cap.abierta) return;
  cap.abierta = false;
  $('#capilla').classList.add('hidden'); $('#home').classList.remove('hidden'); $('#hero').classList.remove('hidden');
  document.body.classList.remove('en-capilla');
  $('#navCapilla').removeAttribute('aria-current');
}
function cerrarCapilla() { if (history.state && history.state.capilla) history.back(); else ocultarCapilla(); }
addEventListener('popstate', () => { if (!(history.state && history.state.capilla)) ocultarCapilla(); });

/* ---------- qué toca mostrar ---------- */
function segunPersona(p) {
  cap.persona = p;
  if (p.estado === 'pendiente') { capGuardar('pl-capilla-estado', 'pendiente'); cap.vista = 'espera'; return; }
  capGuardar('pl-capilla-estado', 'miembro');
  cap.vista = capLeer('pl-capilla-bienvenida') ? 'miembro' : 'bienvenida';
}
async function comprobarCapilla() {
  cap.aviso = '';
  if (capEnIphone() && !capInstalada() && !capLeer('pl-capilla-estado')) { cap.vista = 'instalar'; pintarCapilla(); return; }
  cap.vista = 'cargando'; pintarCapilla();
  try {
    const r = await api('/api/yo');
    if (r.estado === 200 && r.datos) segunPersona(r.datos);
    else if (r.estado === 401) {
      const antes = capLeer('pl-capilla-estado');
      if (antes === 'pendiente') { capGuardar('pl-capilla-estado', null); cap.vista = 'rechazado'; }
      else cap.vista = antes === 'miembro' ? 'volver' : 'invitar';
    } else { cap.vista = 'sin-conexion'; }
  } catch { cap.vista = 'sin-conexion'; }
  pintarCapilla();
}
async function capEntrar(credential) {
  const vuelta = cap.vista === 'volver' ? 'volver' : 'invitar';
  cap.vista = 'entrando'; cap.aviso = ''; pintarCapilla();
  try {
    const r = await api('/api/entrar', { metodo: 'POST', cuerpo: { credential, consentimiento: CONSENTIMIENTO_VERSION } });
    if (r.estado === 200 && r.datos) { segunPersona(r.datos); pintarCapilla(); return; }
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
function capHuecoGoogle(activo) {
  const hueco = capEl('div', { clase: 'cap-google', id: 'gsiHueco' });
  if (activo) pintarBotonGoogle(hueco);
  else hueco.append(capEl('button', { clase: 'btn primary', type: 'button', id: 'gsiEspera', disabled: '', texto: 'Continuar con Google' }));
  return hueco;
}

const CAP_VISTAS = {
  cargando: () => [capCabecera('Un lugar para dejar lo que llevas en el corazón y acompañar a quien lo necesita.'), capEstado('Un momento…')],
  entrando: () => [capCabecera('Un lugar para dejar lo que llevas en el corazón y acompañar a quien lo necesita.'), capEstado('Entrando…')],

  invitar: () => {
    const listo = cap.edad && cap.consiento;
    const hueco = capHuecoGoogle(listo);
    const alCambiar = () => { const h = $('#gsiHueco'); if (h) h.replaceWith(capHuecoGoogle(cap.edad && cap.consiento)); };
    cargarGoogle().catch(() => {});   // se adelanta la carga mientras se leen las casillas
    return [
      capCabecera('Un lugar para dejar lo que llevas en el corazón y acompañar a quien lo necesita.'),
      capEl('p', { clase: 'cap-intro', texto: 'Aquí rezamos unos por otros, damos gracias juntos y nos unimos en la oración: una vela por quien lo está pasando mal, un Rosario o una novena entre todos.' }),
      capEl('ol', { clase: 'cap-pasos' },
        capEl('li', { texto: 'Entras con tu cuenta de Google.' }),
        capEl('li', { texto: 'Juan te da paso.' }),
        capEl('li', { texto: 'Te llega un aviso y ya puedes entrar.' })),
      capEl('div', { clase: 'cap-datos' },
        capEl('p', {}, capEl('strong', { texto: 'Qué se guarda. ' }), 'Tu nombre y tu correo de Google, y lo que tú decidas compartir.'),
        capEl('p', {}, capEl('strong', { texto: 'Quién lo ve. ' }), 'Lo que compartes llega solo a las personas que elijas. Nada es público ni aparece en internet. Se guarda cifrado en un servidor de la Unión Europea.'),
        capEl('p', {}, capEl('strong', { texto: 'Tú decides. ' }), 'Puedes darte de baja cuando quieras desde «Más», y se borra todo lo tuyo.'),
        capEl('p', { clase: 'cap-resp', texto: 'Responsable: Juan, que administra la app para la familia.' }),
        capEl('button', { clase: 'link', type: 'button', id: 'capPriv', texto: 'Ver la información completa sobre privacidad ›', on: () => $('#privacidad').showModal() })),
      capCasilla('capEdad', 'Tengo 14 años o más.', cap.edad, v => { cap.edad = v; alCambiar(); }),
      capCasilla('capConsiento', 'Doy mi consentimiento expreso para que se guarden y compartan, con las personas que yo elija, las peticiones, acciones de gracias y oraciones que publique, aunque muestren mis creencias religiosas.', cap.consiento, v => { cap.consiento = v; alCambiar(); }),
      hueco,
      cap.aviso ? capEstado(cap.aviso, 'cap-estado cap-error') : capEl('p', { clase: 'cap-nota', texto: 'Juan revisará tu solicitud. Hasta que te dé paso no se comparte nada tuyo.' }),
    ];
  },

  instalar: () => [
    capCabecera('Un lugar para dejar lo que llevas en el corazón y acompañar a quien lo necesita.'),
    capEl('h2', { clase: 'cap-h2', texto: 'Añádela a tu pantalla de inicio' }),
    capEl('p', { texto: 'Para entrar en La capilla y recibir sus avisos, en el iPhone la app tiene que estar instalada.' }),
    capEl('ol', { clase: 'cap-pasos' },
      capEl('li', { texto: 'En Safari, toca Compartir (el cuadrado con la flecha hacia arriba).' }),
      capEl('li', { texto: 'Elige «Añadir a pantalla de inicio» y toca «Añadir».' }),
      capEl('li', { texto: 'Abre La Palabra de hoy desde su icono y vuelve a La capilla.' })),
  ],

  espera: () => [
    capCabecera('Un lugar para dejar lo que llevas en el corazón y acompañar a quien lo necesita.'),
    capEstado(CAP_TXT.espera),
    capEl('p', { clase: 'cap-nota', texto: 'Mientras tanto, todo lo demás de la app funciona como siempre.' }),
    capBoton('Comprobar ahora', comprobarCapilla, false, 'capComprobar'),
  ],

  rechazado: () => [
    capCabecera('Un lugar para dejar lo que llevas en el corazón y acompañar a quien lo necesita.'),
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
    capBoton('Entrar en La capilla', () => { capGuardar('pl-capilla-bienvenida', '1'); cap.vista = 'miembro'; pintarCapilla(); }, true, 'capBienvenidaOk'),
  ],

  miembro: () => [
    capCabecera('Deja aquí lo que llevas, o acompaña a quien lo necesita.'),
    capEl('div', { clase: 'cap-vacio' },
      capEl('p', { texto: 'Aún no hay nada aquí.' }),
      capEl('p', { texto: 'Muy pronto podrás pedir oración, dar gracias y rezar con la familia desde este lugar.' })),
  ],

  'sin-conexion': () => [
    capCabecera('Un lugar para dejar lo que llevas en el corazón y acompañar a quien lo necesita.'),
    capEstado(CAP_TXT.sinRed),
    capBoton('Reintentar', comprobarCapilla, false),
  ],
};

function pintarCapilla() {
  const caja = $('#capIn');
  caja.replaceChildren(...CAP_VISTAS[cap.vista]().filter(Boolean));
  if (typeof pintarMasCapilla === 'function') pintarMasCapilla();
}

/* ---------- puesta en marcha ---------- */
(() => {
  if (!capillaActiva()) return;
  document.body.classList.add('con-capilla');
  // El botón solo existe con el interruptor: sin él, la barra queda exactamente como siempre.
  const nc = document.createElement('button'); nc.id = 'navCapilla';
  nc.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1.5v4M10 3.2h4"/><path d="M4.5 11 12 6l7.5 5"/><path d="M6 10v11h12V10"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/></svg><span>La capilla</span>';
  $('#navToday').after(nc);
  $('#navListen').hidden = true;
  const eh = $('#escucharHoy'); eh.hidden = false;
  eh.disabled = $('#navListen').disabled;
  eh.addEventListener('click', () => $('#navListen').click());
  $('#navCapilla').addEventListener('click', abrirCapilla);
  $('#navToday').addEventListener('click', cerrarCapilla);
  $('#privX').addEventListener('click', () => $('#privacidad').close());
})();
