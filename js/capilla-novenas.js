/* capilla-novenas.js — Novenas, parte 3 (24 dic 2026): la novena en La capilla.
   «Rezar juntos» la muestra en marcha; su pantalla deja unirse, rezar el día y poner una intención;
   se puede proponer una por una intención y queda en «Novenas ya rezadas».
   Siempre verdad: cuántas personas la rezan, nunca quién falta. Lo rezado por cada uno se guarda solo en su móvil.
   Usa los textos y el rezo de novenas.js. */
'use strict';

const NV_MESES = n => new Date(n + 'T12:00:00Z');
const nvFechaLarga = iso => { const d = NV_MESES(iso);
  return `${d.toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'UTC' })} ${d.getUTCDate()} de ${d.toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' })}`; };
const nvMasDias = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const nvPersonas = (n, pasado = false) => pasado ? (n === 1 ? 'La rezó 1 persona' : `La rezaron ${n} personas`) : (n === 1 ? 'La reza 1 persona' : `La rezan ${n} personas`);
const nvTitulo = v => v.tipo === 'intencion' && v.intenciones[0] ? v.intenciones[0].texto : v.nombre;
const nvMinuscula = s => s.charAt(0).toLowerCase() + s.slice(1);
// «Del 16 al 24 de diciembre», o «Del 28 de diciembre al 5 de enero» si cambia de mes.
function nvDelAl(desde, hasta) {
  const f = (iso, o) => new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', o);
  return desde.slice(5, 7) === hasta.slice(5, 7) ? `Del ${f(desde, { day: 'numeric' })} al ${f(hasta, { day: 'numeric', month: 'long' })}`
    : `Del ${f(desde, { day: 'numeric', month: 'long' })} al ${f(hasta, { day: 'numeric', month: 'long' })}`;
}
// Una novena que se quitó y sigues tú (T75): «rezarla» si aún no ha empezado, «seguir» si ya va en marcha.
const nvSola = v => v.tipo === 'a-solas';
const nvSeguir = dia => dia === 0 ? 'rezarla a solas' : 'seguir a solas';
// La última noche no se promete seguir: el aviso llegará a las 8:00, con la novena ya acabada.
const nvAcaba = dia => dia === 9 && Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(new Date())) >= 22;
const NV_YA_NO = 'Esta novena ya no se reza en común.';   // la quitaron con esta pantalla abierta
let nvVistas = new Map();   // la última vista de cada novena, para pasar de su pantalla al rezo sin volver a pedirla

// La novena por su clave: entre las de ahora y, si no, entre las ya rezadas. null si ya no está.
async function nvCargar(clave) {
  for (const ruta of ['/api/novenas?solas=1', '/api/novenas?terminadas=1&solas=1']) {
    let r = null;
    try { r = await api(intRuta(ruta, 'nov')); } catch { return { sinRed: true }; }
    if (r.estado === 401) return { sesion: true };
    if (r.estado !== 200 || !Array.isArray(r.datos)) return { error: true };
    r.datos.forEach(v => nvVistas.set(v.clave, v));
    const v = r.datos.find(x => x.clave === clave);
    if (v) return { v };
  }
  return { v: null };
}

/* ---------- la fila de «Rezar juntos» ---------- */
function nvFila(v) {
  const partes = [v.dia === 0 ? `Empieza el ${nvFechaLarga(v.desde)}` : `Día ${v.dia} de 9`];
  if (nvSola(v)) partes.push('a solas');
  else if (v.personas) partes.push(v.personas === 1 ? 'la reza 1' : `la rezan ${v.personas}`);
  if (v.unido && !nvSola(v)) partes.push('tú, unido');
  return capEl('button', { type: 'button', clase: 'ros-fila nv-fila', on: () => capIr('novena', v.intencion_nueva ? { clave: v.clave, ver: 'nueva' } : { clave: v.clave }) },   // lleva a la intención nueva (Sesento)
    capEl('span', { clase: 'nv-fila-i', 'aria-hidden': 'true', texto: '🕯️' }),
    capEl('span', { clase: 'ros-fila-c' },
      capEl('span', { clase: 'ros-fila-t', texto: nvTitulo(v) }),
      capEl('span', { clase: 'ros-fila-s', texto: (v.tipo === 'intencion' ? `${v.nombre} · ` : '') + partes.join(' · ') }),
      v.intencion_nueva ? capEl('span', { clase: 'ros-fila-s recien-t', texto: 'Una intención nueva' }) : null),
    capEl('span', { clase: 'ros-fila-fl', 'aria-hidden': 'true', texto: '›' }));
}
// Lo que «Rezar juntos» añade: las novenas en marcha, «Novena por una intención» (solo con sus textos revisados) y la memoria.
function nvEnJuntos(hueco, tiles) {
  api(intRuta('/api/novenas?solas=1', 'nov')).then(r => {
    if (!r || r.estado !== 200 || !Array.isArray(r.datos) || !hueco.isConnected) return;
    r.datos.forEach(v => nvVistas.set(v.clave, v));
    const filas = r.datos.filter(v => !v.terminada).map(nvFila);
    hueco.replaceChildren(...filas);
    if (filas.length) hueco.parentElement?.querySelector('.ros-invita')?.remove();   // ya hay algo en marcha
  }).catch(() => {});
  nvTextos('por-una-intencion').then(t => {
    if (!t || !tiles.isConnected) return;
    tiles.insertBefore(capEl('button', { type: 'button', clase: 'cap-tile ancho', on: () => capIr('pedir', { estado: 'novena' }) },
      capEl('span', { clase: 'cap-tile-i', 'aria-hidden': 'true', texto: '🕯️' }), capEl('span', { clase: 'cap-tile-x', texto: 'Novena' }),
      capEl('span', { clase: 'cap-tile-s', texto: 'Nueve días, cada uno desde su casa' })), tiles.querySelector('.hora'));
  });
}

/* ---------- en Hoy: «Hoy toca el día 3 de tu novena en La capilla» ----------
   Una línea por cada novena por una intención a la que te has unido, si aún no has rezado el día de hoy.
   Solo lleva a La capilla: en Hoy no se reza por nadie. Sin red o con error no se dice nada. */
function nvLineaCapillaHoy(box) {
  if (capLeer('pl-capilla-estado') !== 'miembro') return;
  apiCompartida('/api/novenas').then(r => {
    if (!r || r.estado !== 200 || !Array.isArray(r.datos) || !box.isConnected) return;
    r.datos.filter(v => v.tipo === 'intencion' && v.unido && !v.terminada && v.dia >= 1 && !(nvRezadas()[v.clave] || []).includes(v.dia))
      .forEach(v => {
        if ([...box.querySelectorAll('.nv-hoy')].some(e => e.dataset.clave === v.clave)) return;   // Hoy puede dibujarse dos veces
        const b = filaAncha('🕯️', 'Tu novena', `Hoy toca el día ${v.dia}, en La capilla`, async () => {
          await abrirCapilla();
          if (cap.vista === 'miembro') capIr('novena', { clave: v.clave });
        });
        b.classList.add('ros-hoy', 'nv-hoy'); b.dataset.clave = v.clave;
        box.append(b);
      });
  }).catch(() => {});
}

/* ---------- la pantalla de la novena ---------- */
function nvIntenciones(v, repintar) {
  const lista = capEl('ul', { clase: 'nv-ints' });
  const propia = v.tipo === 'intencion' && (v.propia ?? v.mia);
  for (const x of v.intenciones) {
    const quien = x.mia ? (x.autor ? 'Tú' : 'Tú, sin tu nombre') : x.autor || 'Alguien de la familia';
    const li = capEl('li', x.nueva ? { clase: 'recien' } : {}, capEl('span', { clase: 'nv-int-t', texto: `«${x.texto}»` }),
      capEl('small', { clase: 'nv-int-q' }, quien, ...(x.nueva ? [' · ', intRecien()] : [])));
    if (x.mia && !v.terminada && !(propia && x === v.intenciones[0])) {
      li.append(capEl('span', { clase: 'nv-int-acc' },
        capEl('button', { type: 'button', clase: 'btn', 'aria-label': 'Cambiar mi intención', texto: 'Cambiar', on: () => formulario(x) }),
        capEl('button', { type: 'button', clase: 'btn', 'aria-label': 'Quitar mi intención', texto: 'Quitar', on: quitar })));
    }
    lista.append(li);
  }
  const caja = capEl('section', { clase: 'nv-rezamos', 'aria-labelledby': 'nvRezamosT' },
    capEl('h2', { clase: 'ros-k', id: 'nvRezamosT', texto: 'Rezamos por' }),
    v.intenciones.length ? lista : capEl('p', { clase: 'ros-invita', texto: 'Cada uno puede añadir aquí su intención. Todas pesan igual.' }));
  const mia = v.intenciones.find(x => x.mia);
  if (!v.terminada && !propia && !mia) caja.append(capEl('button', { type: 'button', clase: 'btn nv-anadir', on: () => formulario(null) },
    capEl('span', { 'aria-hidden': 'true', texto: '+ ' }), 'Añadir mi intención'));
  async function quitar() {
    let r = null;
    try { r = await api(`/api/novenas/${v.clave}/intencion`, { metodo: 'DELETE' }); } catch {}
    if (r && r.estado === 200) { repintar(r.datos); return; }
    capDecir('No se ha podido. Inténtalo de nuevo.', true);
  }
  function formulario(x) {
    const area = capEl('textarea', { id: 'nvIntTexto', rows: '3', maxlength: '280' }), medias = capMediasEn(`novena:${v.clave}`, area, x ? x.texto : '', x ? !x.autor : false);
    let anonima = medias.anonima;
    // Como en el Rosario: siendo pocos, una intención sin nombre se puede adivinar. Se dice al elegirlo.
    const aviso = capEl('p', { clase: 'cap-aviso-anon', id: 'nvAvisoAnon', texto: 'No se dirá que es tuya. Si sois pocos en esta novena, alguien podría imaginarlo.' });
    aviso.hidden = !anonima;
    const sinNombre = capOpcion('checkbox', 'nvAnon', 'nvAnon', 'Sin mi nombre', anonima, s => { anonima = s; medias.nombre(s); aviso.hidden = !s; });
    sinNombre.querySelector('input').setAttribute('aria-describedby', 'nvAvisoAnon');
    const guardar = capBoton('Guardar', async () => {
      const texto = area.value.trim();
      if (!texto) { capDecir('Escribe primero tu intención.', true); area.focus(); return; }
      if (guardar.disabled) return;
      guardar.disabled = true;
      let r = null;
      try { r = await api(`/api/novenas/${v.clave}/intencion`, { metodo: 'PUT', cuerpo: { texto, anonima } }); } catch {}
      guardar.disabled = false;
      // Se dice que avisaremos, nunca cuándo: así no delata la hora (Tormento; Juan, 2 ene 2027). Solo si es nueva y hay a quién
      // avisar: a solas, al cambiarla o siendo la única persona en una del calendario, no se avisa a nadie (Versiono).
      const n = r && r.estado === 200 && r.datos ? r.datos : v, hayQuien = !nvSola(n) && (n.tipo === 'intencion' || n.personas > 1);
      if (r && r.estado === 200) { medias.olvidar(); repintar(r.datos); if (!x && hayQuien) { capDecir('Tu intención ya está en la novena. Avisaremos a quienes la rezan; el aviso no dice qué has pedido.'); capALaVista($('#capMsg')); } return; }
      if (r && r.estado === 401) { capSesionCaducada(); return; }
      capDecir(r && r.estado === 404 ? NV_YA_NO : CAP_FALLO_GUARDAR, true);   // lo escrito sigue a la vista
    });
    const form = capEl('div', { clase: 'nv-form' }, medias.nota, capCampo('nvIntTexto', 'Tu intención', area),
      sinNombre, capEl('div', { 'aria-live': 'polite' }, aviso),
      capEl('div', { clase: 'cap-pie-btns' }, guardar, capBoton('Cancelar', () => { medias.olvidar(); repintar(v); }, false)));
    caja.replaceChildren(caja.firstChild, form);
    area.focus();
  }
  return caja;
}

// Los días pasados, sin marcar cuáles se rezaron (como en Hoy): no hay huecos que señalen lo que falta.
function nvOtrosDias(v) {
  const g = capEl('div', { clase: 'nv-otros', role: 'group', 'aria-labelledby': 'nvOtrosT' });
  for (let k = 1; k < v.dia; k++) g.append(capEl('button', { type: 'button', on: () => capIr('nv-dia', { clave: v.clave, dia: k }) }, `Día ${k}`));
  return [capEl('p', { clase: 'ros-k nv-otros-t', id: 'nvOtrosT', texto: 'Otro día de la novena' }), g];
}
const nvHoyToca = v => (nvRezadas()[v.clave] || []).includes(v.dia) ? capEl('p', { clase: 'nv-hecho', texto: `Hoy ya has rezado el día ${v.dia}.` })
  : capBoton(`Rezar el día ${v.dia}`, () => capIr('nv-dia', { clave: v.clave, dia: v.dia }));
const nvVerPeticion = id => capBoton('Ver la petición', () => capIr('detalle', { id }), false);

/* ---------- quitar la novena: solo quien la propuso, preguntando antes (A100 y A101) ---------- */
// Solo salen las frases que son verdad: a quién se avisa depende de quién pidió y de si hay alguien más unido.
function nvTextoQuitar(v) {
  const pidio = !!v.de_otro && !v.propia, podran = nvAcaba(v.dia) ? '' : v.dia === 0 ? 'podrán rezarla a solas' : 'podrán seguir a solas';
  const aviso = pidio && v.otros ? `Se avisará, sin decir tu nombre, a quien pidió oración y a quienes se han unido${podran && `, que ${podran}`}. `
    : pidio ? 'Se avisará a quien pidió oración, sin decir tu nombre. '
    : v.otros ? `Se avisará a quienes se han unido, sin decir tu nombre. ${podran && `P${podran.slice(1)}. `}` : '';
  return `${aviso}${v.gracias ? 'La acción de gracias' : 'La petición'} seguirá en La capilla.`;
}
function nvQuitar(v) {
  const b = capEl('button', { type: 'button', clase: 'btn cap-peligro', id: 'nvQuitar', texto: 'Quitar esta novena', on: async () => {
    if (b.disabled || await capPreguntar('¿Quitar esta novena?', nvTextoQuitar(v), 'Quitarla', 'No, dejarla', true) !== 'si') return;
    await capSinHoja();
    b.disabled = true;
    let r = null;
    try { r = await api(`/api/novenas/${v.clave}`, { metodo: 'DELETE' }); } catch {}
    b.disabled = false;
    // 404: ya no estaba. Puede que se retirara la petición entera, así que de ella no se dice nada.
    if (r && r.estado === 404) { capSustituir('juntos', {}, 'Esta novena ya no está en La capilla.'); return; }
    if (r && r.estado === 204) { nvVistas.delete(v.clave); capAPeticion(v.peticion, `La novena ya no está. La ${v.gracias ? 'acción de gracias' : 'petición'} sigue aquí.`); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir(!r ? 'Sin conexión. Inténtalo al volver a tener red.' : r.estado === 409 ? 'Esta novena ya ha terminado.' : 'No se ha podido quitar. Inténtalo de nuevo.', true);
  } });
  return b;
}

/* ---------- la novena a solas ---------- */
function nvPintarSola(v, cab, hueco) {
  cab.textContent = v.nombre;
  const nodos = [], rezada = (nvRezadas()[v.clave] || []).length > 0, p = v.peticion;
  const seccion = (id, titulo, texto, pie, boton) => capEl('section', { clase: 'nv-rezamos', 'aria-labelledby': id }, capEl('h2', { clase: 'ros-k', id, texto: titulo }),
    capEl('ul', { clase: 'nv-ints' }, capEl('li', {}, capEl('span', { clase: 'nv-int-t', texto: `«${texto}»` }), capEl('small', { clase: 'nv-int-q', texto: pie }), boton)));
  if (v.terminada) nodos.push(rezada ? capEl('p', { clase: 'nv-gracias' }, capEl('span', { 'aria-hidden': 'true', texto: '🌹 ' }), 'Gracias por lo que rezaste.')
    : capEl('p', { clase: 'nv-gracias', texto: 'Esta novena ya ha terminado.' }));
  else {
    const proposito = capEl('p', { clase: 'nv-proposito', hidden: '' });
    // El de «Novena por una intención» dice «Para pedir juntos»: a solas no sería verdad.
    if (v.textos !== 'por-una-intencion') nvTextos(v.textos).then(nvLibre).then(t => { if (t && t.proposito && proposito.isConnected) { proposito.textContent = t.proposito; proposito.hidden = false; } });
    nodos.push(capEl('p', { clase: v.dia ? 'nv-sub' : 'nv-cuando', texto: v.dia ? `Día ${v.dia} de 9` : `Empieza el ${nvFechaLarga(v.desde)}.` }), proposito,
      capEl('p', { clase: 'nv-gracias', texto: `Esta novena ya no se reza en común. Si quieres, puedes ${nvSeguir(v.dia)}.` }));
    if (v.dia) nodos.push(capEl('div', { clase: 'nv-unido' }, nvHoyToca(v), ...(v.dia > 1 ? nvOtrosDias(v) : [])));
  }
  if (p) {
    const pide = p.gracias ? 'pidió' : 'pide';
    nodos.push(seccion('nvRezasT', 'Rezas por', p.texto, p.mia ? (p.gracias ? 'Lo pediste tú' : 'Lo pides tú') : `Lo ${pide} ${p.autor || 'alguien de la familia'}`),
      capEl('div', { clase: 'nv-pie' }, nvVerPeticion(p.id)));
  }
  if (v.intencion) nodos.push(seccion('nvTuyaT', 'Tu intención', v.intencion, 'Desde ahora solo la ves tú', capEl('span', { clase: 'nv-int-acc' },
    capEl('button', { type: 'button', clase: 'btn', 'aria-label': 'Quitar mi intención', texto: 'Quitar', on: async () => {
      // A solas no se puede escribir otra: se pregunta antes, y al quitarla se sube para que se lea el aviso.
      const queda = v.terminada ? 'Se borrará y no podrás escribir otra.' : 'Se borrará, y en esta novena no podrás escribir otra. La novena sigue.';
      if (await capPreguntar('¿Quitar tu intención?', queda, 'Quitarla', 'No, dejarla', true) !== 'si') return;
      await capSinHoja();
      let r = null;
      try { r = await api(`/api/novenas/${v.clave}/intencion`, { metodo: 'DELETE' }); } catch {}
      if (r && r.estado === 200 && r.datos) { nvPintar(r.datos, cab, hueco); capDecir('Intención quitada.'); scrollTo(0, 0); return; }
      if (r && r.estado === 401) { capSesionCaducada(); return; }
      capDecir('No se ha podido. Inténtalo de nuevo.', true);
    } }))));
  hueco.replaceChildren(...nodos);
}

function nvPintar(v, cab, hueco, cargada = false) {
  intConservar(`nov:${v.clave}`, v.intenciones || [], cargada);
  nvVistas.set(v.clave, v);
  if (nvSola(v)) { nvPintarSola(v, cab, hueco); return; }
  cab.textContent = nvTitulo(v);
  const repintar = nv => nvPintar(nv, cab, hueco);
  const nodos = [];
  const cuando = v.terminada ? null : v.dia === 0 ? `Empieza el ${nvFechaLarga(v.desde)}.` : `Día ${v.dia} de 9`;
  const proposito = capEl('p', { clase: 'nv-proposito', hidden: '' });
  nvTextos(v.textos).then(t => { if (v.tipo === 'intencion') t = nvLibre(t); if (t && t.proposito && proposito.isConnected) { proposito.textContent = t.proposito; proposito.hidden = false; } });
  if (v.tipo === 'intencion') {
    nodos.push(capEl('p', { clase: 'nv-sub', texto: v.nombre + (cuando && v.dia ? ` · ${cuando}` : '') }));
    nodos.push(capEl('p', { clase: 'nv-quien', texto: v.de_otro ? `${v.mia ? 'La has propuesto tú' : `La propone ${v.ofrece || 'alguien de la familia'}`} por lo que ${v.propia ? 'pides' : `pide ${v.autor || 'alguien de la familia'}`}`
      : v.mia ? (v.autor ? 'La has propuesto tú' : 'La has propuesto tú, sin tu nombre')
      : v.autor ? `La propone ${v.autor}` : 'La propone alguien de la familia' }));
    if (v.dia === 0) nodos.push(capEl('p', { clase: 'nv-cuando', texto: cuando }));
  } else if (cuando) nodos.push(capEl('p', { clase: v.dia ? 'nv-sub' : 'nv-cuando', texto: cuando }));
  nodos.push(capEl('p', { clase: 'nv-fechas', texto: nvDelAl(v.desde, v.hasta) }), proposito);
  if (v.terminada) {
    nodos.push(capEl('p', { clase: 'nv-gracias' }, capEl('span', { 'aria-hidden': 'true', texto: '🌹 ' }),
      `Entre todos rezasteis la novena. ${nvPersonas(v.personas, true)}.`));
  } else {
    nodos.push(capEl('p', { clase: 'nv-personas', texto: v.personas ? nvPersonas(v.personas) : 'Únete y rézala con la familia.' }));
    if (!v.unido) {
      const uno = capBoton('Me uno', async () => {
        if (uno.disabled) return;
        uno.disabled = true;
        let r = null;
        try { r = await api(`/api/novenas/${v.clave}/unirme`, { metodo: 'POST' }); } catch {}
        uno.disabled = false;
        if (r && r.estado === 200) { contar('capilla-novena-unirme'); repintar(r.datos); return; }
        if (r && r.estado === 401) { capSesionCaducada(); return; }
        if (r && r.estado === 404) { capDecir(NV_YA_NO, true); return; }
        capDecir(r ? 'No se ha podido. Inténtalo de nuevo.' : 'Sin conexión. Inténtalo al volver a tener red.', true);
      });
      nodos.push(capEl('div', { clase: 'nv-unirme' }, uno, capEl('p', { clase: 'cap-opc-sub', texto: 'Puedes unirte cualquier día y empezar desde ese día.' })));
    } else {
      const caja = capEl('div', { clase: 'nv-unido' }, capEl('p', { clase: 'nv-ok' }, capEl('span', { 'aria-hidden': 'true', texto: '✓ ' }), 'Estás unido'));
      if (v.dia >= 1) caja.append(nvHoyToca(v));
      if (v.dia > 1) caja.append(...nvOtrosDias(v));
      else caja.append(capEl('p', { clase: 'cap-opc-sub', texto: 'La rezaréis aquí desde el primer día.' }));
      nodos.push(caja);
    }
  }
  nodos.push(nvIntenciones(v, repintar));
  // Abajo del todo y solo para quien la propuso, uno debajo del otro.
  if (v.mia && (v.peticion || !v.terminada)) nodos.push(capEl('div', { clase: 'nv-pie' }, v.peticion ? nvVerPeticion(v.peticion) : null, v.terminada ? null : nvQuitar(v)));
  hueco.replaceChildren(...nodos);
}

CAP_PANTALLAS.novena = d => {
  const sub = capSubCab('Novena'), cab = sub.querySelector('#capT');
  const hueco = capEl('div', { clase: 'nv-pantalla', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  (async function cargar() {
    intAlAbrir(`nov:${d.clave}`, d.ver === 'nueva');
    const x = await nvCargar(d.clave);
    if (!hueco.isConnected) return;
    hueco.removeAttribute('aria-busy');
    if (x.sesion) { capSesionCaducada(); return; }
    if (x.sinRed || x.error) { hueco.replaceChildren(capEstado(x.sinRed ? 'Sin conexión. Lo verás al volver a tener red.' : 'No se ha podido cargar ahora. Inténtalo de nuevo en un rato.'), capBoton('Reintentar', cargar, false)); return; }
    if (!x.v) { hueco.replaceChildren(capEstado('Esta novena ya no está en La capilla.'), capBoton('Ir a Rezar juntos', () => capSustituir('juntos'), false)); return; }
    capAbierto(`nov:${d.clave}`);
    nvPintar(x.v, cab, hueco, true);
    const nueva = (x.v.intenciones || []).some(i => i.nueva);
    intVistas(`nov:${d.clave}`, nueva);
    // Se baja cuando ha llegado el propósito de la novena, que empuja la lista hacia abajo (Experiencio).
    if (nueva && d.ver === 'nueva') { const li = hueco.querySelector('.nv-ints li.recien'); if (li) nvTextos(x.v.textos).catch(() => {}).then(() => requestAnimationFrame(() => { if (li.isConnected) capVerNueva(li); })); }
  })();
  return [sub, capMsg(), hueco];
};

/* ---------- rezar un día, dentro de La capilla, con las intenciones de la familia ---------- */
CAP_PANTALLAS['nv-dia'] = d => {
  const hueco = capEl('div', { clase: 'nv-pantalla nv-rezo', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  (async () => {
    let v = nvVistas.get(d.clave);
    if (!v) { const x = await nvCargar(d.clave); v = x.v; }
    const crudo = v && await nvTextos(v.textos), comun = v && v.tipo !== 'calendario' ? nvLibre(crudo) : crudo;
    const t = v && nvSola(v) ? nvSolas(comun) : comun;
    if (!hueco.isConnected) return;
    hueco.removeAttribute('aria-busy');
    if (!v || !t || !(d.dia >= 1 && d.dia <= 9)) { hueco.replaceChildren(capEstado('Ahora no se puede rezar este día.'), capBoton('Volver a la novena', () => capSustituir('novena', { clave: d.clave }), false)); return; }
    hueco.replaceChildren(capEl('p', { clase: 'nv-sub', texto: v.nombre }));
    const sola = nvSola(v);
    nvDiaContenido(hueco, t, d.dia, sola ? [v.peticion?.texto, v.intencion].filter(Boolean) : v.intenciones.map(x => x.texto), 'h2', sola ? 'Rezas por' : 'Rezamos por',
      sola ? 'La intención por la que te uniste. Dios ya la conoce.' : '');
    const amen = capBoton(`Amén · Día ${d.dia} rezado`, () => {
      nvGuardarRezado(v.clave, d.dia);
      capSustituir('novena', { clave: v.clave }, `Día ${d.dia} rezado. ${sola ? 'Queda en manos de Dios.' : 'Gracias por rezar con la familia.'}`);
    });
    hueco.append(capEl('div', { clase: 'cap-pie-btns nv-amen' }, amen));
    capRezar(hueco);
  })();
  return [capSubCab(`Día ${d.dia} de 9`), capMsg(), hueco];
};

/* ---------- proponer: el paso 3 de «Rezar una novena juntos», a quién se reza ----------
   Solo las novenas que sirven para cualquier fecha (el servidor guarda la misma lista) y cuyos textos ha revisado el párroco. */
const NV_A_QUIEN = [
  ['por-una-intencion', '🕊️', 'Confianza en Dios', 'Para cualquier intención'],
  ['san-jose', '🔨', 'San José', 'Trabajo, familia, buena muerte'],
  ['sagrado-corazon', '❤️', 'Sagrado Corazón de Jesús', 'Confiar en su amor'],
  ['misericordia', '✨', 'Divina Misericordia', 'Perdón y misericordia'],
  ['medjugorje', '🌹', 'Reina de la Paz', 'Paz en casa y en el mundo', true],
  ['carmen', '⚓', 'Virgen del Carmen', 'Amparo en el camino', true],
  ['inmaculada', '💙', 'Inmaculada', 'Pureza y esperanza', true],
];
function nvProponerAQuien(b) {
  if (!b.textos) b.textos = 'por-una-intencion';
  const opcion = ([id, ico, nombre, sub]) => {
    const o = capOpcion('radio', 'nvAQuien', `nvQ-${id}`, nombre, b.textos === id, () => { b.textos = id; pintarVer(); }, sub);
    o.classList.add('nv-quien-op');
    o.insertBefore(capEl('span', { clase: 'nv-quien-i', 'aria-hidden': 'true', texto: ico }), o.lastChild);
    o.hidden = id !== 'por-una-intencion';
    nvTextos(id).then(t => { if (t) o.hidden = false; });   // sin los textos revisados, no se ofrece
    return o;
  };
  const virgen = capEl('p', { clase: 'nv-quien-g', texto: 'La Virgen' });
  // Qué se reza en la novena elegida: los nueve días, plegados, para quien quiera mirarlo antes de proponerla.
  const ver = capEl('details', { clase: 'nv-ver' }), lista = capEl('ol', { clase: 'nv-ver-l' });
  ver.append(capEl('summary', { texto: 'Ver qué se reza cada día' }), lista);
  const pintarVer = (id = b.textos) => nvTextos(id).then(t => {
    if (!t || b.textos !== id) return;   // si se cambió de novena mientras llegaba, manda la última
    lista.replaceChildren(...t.dias.map(x => capEl('li', {}, capEl('b', { texto: x.tema }), ' · ', capEl('span', { texto: x.ref }))));
  });
  pintarVer();
  return [
    capSubCab('Rezar una novena juntos', b.peticion ? capAtras : () => capPaso(2)),
    capEl('p', { clase: 'cap-paso', texto: b.peticion ? 'Paso 1 de 2' : 'Paso 3 de 4' }),
    capEl('blockquote', { clase: 'cap-cita', texto: b.texto }),
    capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿A quién rezamos?' }),
      ...NV_A_QUIEN.filter(x => !x[4]).map(opcion), virgen, ...NV_A_QUIEN.filter(x => x[4]).map(opcion)),
    ver,
    capEl('div', { clase: 'cap-pie-fijo' }, capMsg(), capEl('div', { clase: 'cap-pie-btns' }, capBoton('Siguiente', () => (b.peticion ? capIr('nv-ofrecer', { id: b.peticion, paso: 2 }) : capPaso(4)), true, 'capEnviar'))),
  ];
}

/* ---------- proponer: el paso 4, cuándo empieza ---------- */
const NV_EMPIEZA = [['hoy', 'Hoy'], ['manana', 'Mañana'], ['fecha', 'Elegir día']];
function nvProponerPaso4(b) {
  if (!b.empieza) b.empieza = 'hoy';
  const hoy = todayISO();
  const termina = capEl('p', { clase: 'nv-termina', 'aria-live': 'polite' });
  const fecha = capEl('input', { type: 'date', id: 'nvFecha', min: hoy, max: nvMasDias(hoy, 30) });
  if (b.fecha) fecha.value = b.fecha;
  const campoFecha = capCampo('nvFecha', 'Día en que empieza', fecha);
  const empiezaDe = () => b.empieza === 'hoy' ? hoy : b.empieza === 'manana' ? nvMasDias(hoy, 1) : b.fecha || null;
  const actualizar = () => {
    campoFecha.hidden = b.empieza !== 'fecha';
    const e = empiezaDe();
    termina.textContent = e ? `Termina el ${nvFechaLarga(nvMasDias(e, 8))}.` : 'Elige el día en que empieza.';
  };
  fecha.addEventListener('change', () => { b.fecha = fecha.value; actualizar(); });
  const enviar = capBoton('Proponer la novena', async () => {
    const empieza = empiezaDe();
    if (!empieza) { capDecir('Elige el día en que empieza.', true); fecha.focus(); return; }
    if (enviar.disabled) return;
    enviar.disabled = true;
    let r = null;
    try { r = await api('/api/novenas', { metodo: 'POST', cuerpo: { ...(b.peticion ? { peticion: b.peticion } : { texto: b.texto, para: b.para, anonima: b.anonima }), textos: b.textos || 'por-una-intencion', empieza } }); } catch {}
    enviar.disabled = false;
    if (r && r.estado === 201) {
      contar('capilla-novena-proponer');
      enviar.disabled = true;
      capTrasEnviar('novena', () => capSustituir('novena', { clave: r.datos.clave }, 'Novena propuesta. Ya la rezáis juntos.')); return;
    }
    if (r && r.estado === 409 && r.datos.error === 'ya-hay') { capTrasEnviar('novena', () => capSustituir('novena', { clave: r.datos.clave }, 'Ya hay una novena por esta petición: es esta.')); return; }
    if (r && (r.estado === 404 || (r.estado === 409 && r.datos.error === 'no-pide'))) { capDecir('Esta petición ya no está pidiendo oración.', true); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    if (r && r.estado === 429) { capDecir(r.datos && r.datos.error === 'muchas-novenas' ? 'Ya tienes dos novenas en marcha. Cuando termine una, podrás proponer otra.'
      : 'Por hoy ya has compartido bastante. Podrás hacerlo de nuevo mañana; lo escrito sigue aquí.', true); return; }
    capDecir(r ? 'No se ha podido proponer. Inténtalo de nuevo.' : 'Sin conexión. Lo escrito sigue aquí.', true);
  }, true, 'nvProponer');
  const nodos = [
    capSubCab('Rezar una novena juntos', b.peticion ? capAtras : () => capPaso(3)),
    capEl('p', { clase: 'cap-paso', texto: b.peticion ? 'Paso 2 de 2' : 'Paso 4 de 4' }),
    capEl('blockquote', { clase: 'cap-cita', texto: b.texto }),
    capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿Cuándo empieza?' }),
      ...NV_EMPIEZA.map(([k, t]) => capOpcion('radio', 'nvEmpieza', `nvE-${k}`, t, b.empieza === k, () => { b.empieza = k; actualizar(); })),
      campoFecha, termina),
    capEl('p', { clase: 'cap-resumen', texto: 'Nueve días: cada uno la rezará desde su casa, cuando pueda.' }),
    // Fijo, solo el botón: con la letra grande, la frase taparía las opciones.
    capEl('div', { clase: 'cap-pie-fijo' }, capMsg(), capEl('div', { clase: 'cap-pie-btns' }, enviar)),
  ];
  actualizar();
  return nodos;
}

/* ---------- la memoria: lo rezado entre todos, para dar gracias ---------- */
function nvMem(v) {
  const d = NV_MESES(v.hasta), otroAño = v.hasta.slice(0, 4) !== todayISO().slice(0, 4);
  const mes = d.toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC', ...(otroAño ? { year: 'numeric' } : {}) });
  const quien = v.tipo === 'intencion' ? (v.autor ? ` · lo pidió ${v.autor}` : ' · lo pidió alguien de la familia') : '';
  const sola = nvSola(v), que = v.tipo === 'calendario' ? `la ${nvMinuscula(v.nombre)}` : 'la novena';
  return capEl('button', { type: 'button', clase: 'ros-mem nv-mem', on: () => capIr('novena', { clave: v.clave }) },
    capEl('span', { clase: 'ros-mem-f', texto: `${mes.charAt(0).toUpperCase()}${mes.slice(1)}${quien}` }),
    capEl('span', { clase: 'ros-mem-t', texto: nvTitulo(v) }),
    capEl('span', { clase: 'ros-mem-p' }, capEl('span', { 'aria-hidden': 'true', texto: '🌹 ' }), sola ? 'Gracias por lo que rezaste.' : `Entre todos rezasteis ${que}. ${nvPersonas(v.personas, true)}.`));
}
CAP_PANTALLAS['nv-memoria'] = () => {
  const lista = capEl('div', { clase: 'ros-lista-mem' });
  rosCargarLista('/api/novenas?terminadas=1&solas=1', lista, todas => { const l = todas.filter(v => !nvSola(v) || (nvRezadas()[v.clave] || []).length);   // a solas, solo si en este móvil consta algún día rezado
    return l.length ? l.map(nvMem) : [capEl('p', { clase: 'ros-invita', texto: 'Aquí quedarán las novenas que recéis juntos, para dar gracias por ellas.' })]; });
  return [capSubCab('Novenas ya rezadas'), capMsg(), capEl('p', { clase: 'ros-mem-intro', texto: 'Lo que hemos rezado. Para dar gracias.' }), lista];
};
