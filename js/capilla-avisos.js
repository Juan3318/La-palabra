/* capilla-avisos.js — Avisos al móvil de La capilla (Fase 1C).
   - El permiso del móvil nunca se pide al abrir la app: solo cuando la persona pulsa
     «Sí, avisadme» (en la espera, tras su primera petición) o «Activar los avisos» en «Más».
   - Este móvil se apunta en el servidor con su dirección de avisos; el servidor nunca
     manda el texto de una petición, solo quién y qué ha pasado.
   - La elección (todo, solo lo mío, nada) vale para todos los móviles de la persona;
     el permiso, para cada móvil. */
'use strict';

const AVISOS_TXT = {
  noSoporta: 'Este móvil no puede recibir avisos de la app. En un iPhone hace falta iOS 16.4 o posterior. Lo verás todo al abrir La capilla.',
  error: 'No se han podido activar. Inténtalo de nuevo dentro de un rato.',
};
const AVISOS_OPCIONES = [
  ['todo', 'Todo lo de la familia', 'Cada petición y acción de gracias que te llega, y lo que es para ti.'],
  ['mio', 'Solo lo que me piden a mí', 'Lo que te dirigen a ti, las velas por lo tuyo y quien te tiene presente.'],
  ['nada', 'Nada; ya entro yo', 'Lo verás todo al abrir La capilla.'],
];

/* ---------- el móvil ---------- */
const avisosSoporta = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// El service worker puede tardar en estar listo; sin él, no hay avisos (nunca se queda colgado).
function avisosRegistro() {
  return Promise.race([navigator.serviceWorker.ready, new Promise((_, mal) => setTimeout(() => mal(new Error('sw')), 8000))]);
}
async function avisosSuscripcion() {
  try { return await (await avisosRegistro()).pushManager.getSubscription(); } catch { return null; }
}
// 'instalar' | 'no-soporta' | 'bloqueado' | 'activado' | 'apagado'
async function avisosEstado() {
  if (capEnIphone() && !capInstalada()) return 'instalar';
  if (!avisosSoporta()) return 'no-soporta';
  if (Notification.permission === 'denied') return 'bloqueado';
  if (Notification.permission === 'granted' && await avisosSuscripcion()) return 'activado';
  return 'apagado';
}
const avisosClave = b64 => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
};
// Pide el permiso del móvil y apunta este móvil en el servidor. Devuelve el estado final.
async function activarAvisos() {
  if (!avisosSoporta()) return 'no-soporta';
  const permiso = await Notification.requestPermission();
  if (permiso === 'denied') return 'bloqueado';
  if (permiso !== 'granted') return 'apagado';
  try {
    const c = await api('/api/avisos/clave');
    if (c.estado !== 200 || !c.datos || !c.datos.clave) return 'error';
    const reg = await avisosRegistro();
    const sub = await reg.pushManager.getSubscription()
      || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: avisosClave(c.datos.clave) });
    const j = sub.toJSON();
    const r = await api('/api/avisos/suscripcion', { metodo: 'POST', cuerpo: { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } } });
    if (r.estado !== 204) return 'error';
    contar('capilla-avisos-activar');
    return 'activado';
  } catch { return 'error'; }
}
async function desactivarAvisos() {
  const sub = await avisosSuscripcion();
  if (!sub) return;
  const endpoint = sub.endpoint;
  try { await sub.unsubscribe(); } catch {}
  try { await api('/api/avisos/suscripcion', { metodo: 'DELETE', cuerpo: { endpoint } }); } catch {}
}

/* ---------- la tarjeta que ofrece los avisos (espera y tras la primera petición) ---------- */
// Solo se ofrece si tiene sentido: el móvil puede, aún no están activados y no está bloqueado.
function avisosOferta(titulo, texto, clave) {
  const caja = capEl('section', { clase: 'cap-avisos-oferta', 'aria-labelledby': 'capOfertaT', hidden: '' });
  avisosEstado().then(e => {
    if (e !== 'apagado' || !caja.isConnected) return;
    const msg = capEl('p', { clase: 'cap-oferta-msg', 'aria-live': 'polite' });
    const si = capBoton('Sí, avisadme', async () => {
      si.disabled = true;
      const fin = await activarAvisos();
      capGuardar(clave, '1');
      if (fin === 'activado') {
        caja.replaceChildren(capEl('p', { clase: 'cap-oferta-msg', 'aria-live': 'polite', texto: 'Listo: te avisaremos en este móvil.' }));
        avisosEsperaActivada();
        return;
      }
      si.disabled = false;
      msg.textContent = fin === 'bloqueado' ? 'El móvil no ha dado permiso. Puedes activarlo cuando quieras en «Más» → «Avisos».' : fin === 'apagado' ? 'De acuerdo. Puedes activarlos cuando quieras en «Más» → «Avisos».' : AVISOS_TXT.error;
      if (fin !== 'error') { si.remove(); no.remove(); }
    }, true);
    const no = capBoton('Ahora no', () => { capGuardar(clave, '1'); capGuardar('pl-avisos-no', '1'); caja.remove(); }, false);
    caja.replaceChildren(
      capEl('h2', { clase: 'cap-oferta-t', id: 'capOfertaT', texto: titulo }),
      capEl('p', { texto }),
      capEl('div', { clase: 'cap-oferta-btns' }, si, no),
      msg);
    caja.hidden = false;
  });
  return caja;
}
// En la espera: la primera vez que el aviso tiene sentido (que Juan te dé paso).
function avisosOfertaEspera() {
  if (capLeer('pl-avisos-oferta1')) return null;
  return avisosOferta('¿Te avisamos cuando Juan te dé paso?', 'Y también cuando alguien de la familia pida oración. Puedes cambiarlo cuando quieras en «Más» → «Avisos».', 'pl-avisos-oferta1');
}
// A quien ya estaba dentro antes de los avisos (no pasó por la espera): una vez, en la portada.
function avisosOfertaPortada() {
  if (capLeer('pl-avisos-oferta1')) return null;
  const caja = avisosOferta('¿Te avisamos de lo que pasa en La capilla?', 'Cuando alguien pida oración o encienda una vela por ti. Puedes cambiarlo cuando quieras en «Más» → «Avisos».', 'pl-avisos-oferta1');
  capGuardar('pl-avisos-oferta1', '1');   // se ofrece una sola vez, aunque no conteste
  return caja;
}
// Tras la primera petición: segunda y última oferta. Después, solo desde «Avisos».
function avisosOfertaPeticion() {
  if (capLeer('pl-avisos-oferta2')) return null;
  return avisosOferta('¿Quieres saber cuándo rezan por ti?', 'Te llegará un aviso cuando alguien encienda una vela por tu petición.', 'pl-avisos-oferta2');
}

// En la espera, con los avisos activados ya no hace falta «vuelve más tarde».
const AVISOS_ESPERA = 'Juan revisará tu solicitud. Te avisaremos en este móvil cuando te dé paso.';
function avisosEsperaActivada() {
  const e = document.querySelector('#capIn [role=status]');
  if (e && cap.vista === 'espera') e.textContent = AVISOS_ESPERA;
}
function avisosRevisarEspera() { avisosEstado().then(e => { if (e === 'activado') avisosEsperaActivada(); }); }

function avisosRevisarPerfil() {
  avisosEstado().then(e => { if (e === 'activado' && $('#perfilUnirme').textContent === PERFIL_INVITA.espera.boton) $('#perfilInvitaTxt').textContent = AVISOS_ESPERA; });
}

// La línea pequeña de «Más» → «Avisos» dice cómo están en este móvil.
const AVISOS_RESUMEN = { activado: 'Activados en este móvil', apagado: 'Apagados en este móvil', bloqueado: 'Bloqueados en los ajustes del móvil',
  instalar: 'Instala la app para recibirlos', 'no-soporta': 'Este móvil no puede recibirlos' };
function pintarResumenAvisos() {
  const s = $('#avisosResumen'); if (!s || $('#abrirAvisos').hidden) return;
  avisosEstado().then(e => { s.textContent = AVISOS_RESUMEN[e]; });
}

const avisosNoche = () => capEl('p', { clase: 'cap-nota' }, capEl('span', { 'aria-hidden': 'true', texto: '🌙 ' }), 'De 22:00 a 8:00 no suena nada: lo de la noche te llega a las 8:00.');

/* ---------- «Más» → «Avisos» ---------- */
// Se abre encima de los Ajustes, sin cerrarlos: «atrás» y «‹» vuelven a ellos (Juan, 23 dic).
async function abrirAvisos() {
  $('#avisos').showModal();
  await pintarAvisos();
}
const avisosDecir = (t, error = false) => { const e = $('#avisosEstado'); e.textContent = t; e.classList.toggle('cap-error', error); };
async function pintarAvisos() {
  const caja = $('#avisosIn');
  caja.setAttribute('aria-busy', 'true');
  caja.replaceChildren(capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  avisosDecir('');
  const estado = await avisosEstado();
  const nodos = await AVISOS_VISTAS[estado]();
  caja.removeAttribute('aria-busy');
  caja.replaceChildren(...nodos.filter(Boolean));
}
const AVISOS_VISTAS = {
  instalar: async () => [
    capEl('h3', { clase: 'adm-h', texto: 'Primero, instala La Palabra de hoy' }),
    capEl('p', { texto: 'En el iPhone, los avisos solo llegan a la app instalada en la pantalla de inicio.' }),
    capEl('ol', { clase: 'cap-pasos' },
      capEl('li', { texto: 'En Safari, toca Compartir (el cuadrado con la flecha hacia arriba).' }),
      capEl('li', { texto: 'Elige «Añadir a pantalla de inicio» y toca «Añadir».' }),
      capEl('li', { texto: 'Abre La Palabra de hoy desde su icono y vuelve a «Más» → «Avisos».' })),
  ],
  'no-soporta': async () => [capEl('p', { clase: 'cap-estado', texto: AVISOS_TXT.noSoporta })],
  bloqueado: async () => [
    capEl('h3', { clase: 'adm-h', texto: 'Este móvil tiene los avisos bloqueados' }),
    capEl('p', { texto: 'Se activan en los ajustes del teléfono:' }),
    capEl('ol', { clase: 'cap-pasos' },
      capEl('li', { texto: 'Abre Ajustes → Notificaciones.' }),
      capEl('li', { texto: 'Busca «La Palabra de hoy».' }),
      capEl('li', { texto: 'Activa «Permitir notificaciones» y vuelve aquí.' })),
    capEl('p', { clase: 'cap-nota', texto: 'En Android: mantén pulsado el icono de la app → «Información de la app» → «Notificaciones».' }),
    capBoton('Ya los he activado', pintarAvisos, false),
  ],
  apagado: async () => {
    const activar = capBoton('Activar los avisos', async () => {
      activar.disabled = true;
      const fin = await activarAvisos();
      if (fin === 'error') { activar.disabled = false; avisosDecir(AVISOS_TXT.error, true); return; }
      await pintarAvisos();
      if (fin === 'activado') avisosDecir('Avisos activados en este móvil.');
    }, true, 'avisosActivar');
    return [
      capEl('h3', { clase: 'adm-h', texto: 'Los avisos están apagados en este móvil' }),
      capEl('p', { texto: 'Actívalos para saber al momento cuándo alguien pide oración, enciende una vela por ti o te tiene presente. Nunca se ve en la pantalla de bloqueo lo que alguien ha escrito.' }),
      activar,
      avisosNoche(),
    ];
  },
  activado: async () => {
    let actual = 'todo';
    if (!(cap.persona && cap.persona.estado === 'pendiente')) try { const r = await api('/api/avisos/preferencia'); if (r.estado === 200 && r.datos) actual = r.datos.avisos; } catch {}
    const elegir = async valor => {
      try {
        const r = await api('/api/avisos/preferencia', { metodo: 'PUT', cuerpo: { avisos: valor } });
        avisosDecir(r.estado === 204 ? 'Guardado. Vale para todos tus móviles.' : 'No se ha podido guardar. Inténtalo de nuevo.', r.estado !== 204);
      } catch { avisosDecir(CAP_TXT.sinRed, true); }
    };
    const espera = cap.persona && cap.persona.estado === 'pendiente';
    return [
      capEl('p', { clase: 'avisos-ok' }, capEl('span', { 'aria-hidden': 'true', texto: '✓ ' }), 'Activados en este móvil'),
      // Quien aún espera solo recibirá el aviso de que tiene paso: elegir más no le afecta todavía.
      espera ? capEl('p', { texto: 'Te llegará un aviso cuando Juan te dé paso. Después podrás elegir qué más quieres que te avise.' })
        : capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿Qué quieres que te avise?' }),
          ...AVISOS_OPCIONES.map(([v, t, sub]) => capOpcion('radio', 'avisosQue', `avisos-${v}`, t, actual === v, () => elegir(v), sub))),
      avisosNoche(),
      capBoton('Enviarme un aviso de prueba', async () => {
        try {
          const r = await api('/api/avisos/prueba', { metodo: 'POST', cuerpo: {} });
          avisosDecir(r.estado === 204 ? 'Te hemos enviado un aviso de prueba. Puede tardar unos segundos.' : 'No se ha podido enviar. Inténtalo de nuevo.', r.estado !== 204);
        } catch { avisosDecir(CAP_TXT.sinRed, true); }
      }, false, 'avisosPrueba'),
      capEl('button', { type: 'button', clase: 'btn link mas-discreto', id: 'avisosApagar', texto: 'Desactivar en este móvil', on: async () => {
        await desactivarAvisos(); await pintarAvisos(); avisosDecir('Avisos desactivados en este móvil.');
      } }),
    ];
  },
};

/* ---------- abrir la app desde un aviso ---------- */
const AVISO_DESTINO = /^(detalle:\d{1,9}|rosario:\d{1,9}|hora:\d{1,9}|novena:[a-z0-9-]{1,40}|para-ti|admin|capilla)$/;
async function irAlAviso(destino) {
  if (!AVISO_DESTINO.test(destino || '')) return;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  if (destino === 'admin') { if (typeof abrirAdmin === 'function') abrirAdmin(); return; }
  await abrirCapilla();
  if (cap.vista !== 'miembro') return;
  if (destino.startsWith('detalle:')) capIr('detalle', { id: Number(destino.slice(8)) });
  else if (destino.startsWith('rosario:')) capIr('rosario', { id: Number(destino.slice(8)) });
  else if (destino.startsWith('hora:')) capIr('hora', { id: Number(destino.slice(5)) });
  else if (destino.startsWith('novena:')) capIr('novena', { clave: destino.slice(7) });
  // «capilla», y también «para-ti» de avisos enviados antes de retirar «Para ti»: la entrada, con «Lo nuevo» ya abierto si hay algo (T153).
  else { capNav.abrirNuevo = true; if (capNav.pantalla !== 'portada') capIr('portada'); else pintarCapilla(); }
}
// Llamada desde app.js al terminar el arranque: si se abrió tocando un aviso, va a su sitio.
function avisoAlArrancar() { const d = avisoAlArrancar.destino; avisoAlArrancar.destino = null; if (d) irAlAviso(d); }
(() => {
  $('#abrirAvisos').addEventListener('click', abrirAvisos);
  $('#avisosX').addEventListener('click', () => $('#avisos').close());
  $('#avisos').addEventListener('close', pintarResumenAvisos);
  const q = new URLSearchParams(location.search), destino = q.get('aviso');
  if (destino) {
    q.delete('aviso');
    try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch {}
    avisoAlArrancar.destino = destino;   // app.js lo abre cuando la app ha arrancado
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.tipo === 'aviso') irAlAviso(e.data.destino);
  });
})();
