/* capilla-hora.js — Rosario a una hora en La capilla (T59; boceto aprobado por Juan, 28 dic).
   Alguien propone un día y una hora; a esa hora cada uno reza desde su casa, a su ritmo, y ve quién reza con él ahora.
   Reglas: se ve quién reza, nunca quién falta; todo lo que llega del servidor se pinta con textContent.
   Se reza en la capa de oración de siempre (orar.js y rosario.js), con R.hora puesto. */
'use strict';

/* ---------- días y horas: siempre los de Madrid ---------- */
const HORA_TZ = { timeZone: 'Europe/Madrid' };
const horaDia = t => new Date(t).toLocaleDateString('en-CA', HORA_TZ);
const horaReloj = (t, o = HORA_TZ) => new Date(t).toLocaleTimeString('es-ES', { ...o, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });
// En Canarias o fuera de España, el reloj del móvil marca otra hora: se dice cuál es esta.
const horaTxt = t => horaReloj(t) + (horaReloj(t) === horaReloj(t, {}) ? '' : ' (hora peninsular)');
const horaMas = (dia, n) => { const d = new Date(dia + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const horaHasta = t => horaTxt(Date.parse(t) + 36e5);   // se entra hasta una hora después
const horaMomento = t => { const h = Number(horaReloj(t).split(':')[0]); return h < 14 ? 'esta mañana' : h < 20 ? 'esta tarde' : 'esta noche'; };
// «de esta noche», «de mañana», «del sábado 2 de enero»; y suelto: «Esta noche», «Mañana», «El sábado 2 de enero».
function horaCuando(t) {
  const dia = horaDia(t), hoy = horaDia(Date.now());
  if (dia === hoy) return horaMomento(t);
  if (dia === horaMas(hoy, 1)) return 'mañana';
  return 'el ' + new Date(t).toLocaleDateString('es-ES', { ...HORA_TZ, weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
}
const horaTitulo = t => `Rosario de ${horaCuando(t)}, a las ${horaTxt(t)}`.replace('de el ', 'del ');
const HORA_NUM = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const horaPersonas = n => `${HORA_NUM[n] || n} ${n === 1 ? 'persona' : 'personas'}`;

/* ---------- la pantalla del Rosario ---------- */
let horaEspera = null;   // para pasar sola de «antes» a «ahora»
CAP_PANTALLAS.hora = d => {
  const cab = capSubCab('Rosario a una hora');
  const hueco = capEl('div', { clase: 'ros', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const cargar = async () => {
    let r = null;
    try { r = await api(`/api/horas/${d.id}`); } catch {}
    if (capNav.pantalla !== 'hora' || capNav.datos.id !== d.id) return;
    hueco.removeAttribute('aria-busy');
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    if (r && r.estado === 404) {
      hueco.replaceChildren(capEl('p', { clase: 'cap-vacio', texto: 'Este Rosario ya no está en La capilla.' }), capBoton('Volver a la capilla', capAPortada, false));
      return;
    }
    if (!r || r.estado !== 200) {
      hueco.replaceChildren(capEstado(r ? 'No se ha podido cargar ahora. Inténtalo de nuevo en un rato.' : 'Sin conexión. Lo verás al volver a tener red.'), capBoton('Reintentar', cargar, false));
      return;
    }
    capAbierto(`hora:${d.id}`);
    horaPintar(r.datos, cab, hueco);
  };
  hueco.horaCargar = cargar;
  cargar();
  return [cab, capMsg(), hueco];
};
// Mientras alguien escribe su intención no se redibuja nada: se perdería lo escrito.
const horaEscribiendo = hueco => !!hueco.querySelector('textarea');
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !cap.abierta || capNav.pantalla !== 'hora' || !$('#orar').hidden) return;
  const h = document.querySelector('#capIn .ros');
  if (h && h.horaCargar && !horaEscribiendo(h)) h.horaCargar();
});

function horaPintar(v, cab, hueco) {
  clearTimeout(horaEspera);
  cab.querySelector('h1').textContent = horaTitulo(v.empieza_en);
  const pide = v.intenciones[0], nodos = [];
  if (pide) nodos.push(capEl('blockquote', { clase: 'cap-cita', texto: pide.texto }));
  nodos.push(capEl('p', { clase: 'ros-lo-inicio', texto: v.mio ? 'Lo propones tú' : `Lo propone ${v.autor || 'alguien de la familia'}` }));
  if (v.fase === 'antes') nodos.push(...horaAntes(v, cab, hueco));
  else if (v.fase === 'ahora') nodos.push(...horaAhora(v));
  else nodos.push(...horaDespues(v));
  if (v.fase !== 'despues') {
    if (!v.mio && !horaHecha(v.id)) {
      nodos.push(capEl('h2', { clase: 'cap-h2 hora-h2', texto: 'Si no puedes a esa hora' }),
        capEl('p', { clase: 'hora-txt', texto: `No pasa nada. Puedes entrar cuando quieras hasta las ${horaHasta(v.empieza_en)}, o añadir tu intención y la llevarán ellos.` }));
    }
    nodos.push(rosMiIntencion({ ...v, abierto: true, unido: true }, cab, hueco, false,
      { base: `/api/horas/${v.id}`, pintar: x => horaPintar(x, cab, hueco), guardada: 'Tu intención ya va en este Rosario.', avisaremos: '', clave: `hora:${v.id}` }));
    if (v.intenciones.length > 1) nodos.push(rosPorQue(v.intenciones));
  }
  hueco.replaceChildren(...nodos.filter(Boolean));
  if (v.fase === 'antes') horaEspera = setTimeout(() => {
    if (!hueco.isConnected) return;
    if (horaEscribiendo(hueco)) capDecir('Ya es la hora. Guarda tu intención y podrás entrar a rezar.'); else hueco.horaCargar();
  }, Math.min(v.faltan + 1000, 2e9));
}

function horaAntes(v, cab, hueco) {
  const pedir = async (boton, metodo, ruta, bien) => {
    if (boton.disabled) return;
    boton.disabled = true;
    let r = null;
    try { r = await api(`/api/horas/${v.id}${ruta}`, metodo === 'POST' ? { metodo, cuerpo: {} } : { metodo }); } catch {}
    boton.disabled = false;
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    if (r && (r.estado === 200 || r.estado === 204)) { bien(r.datos); return; }
    if (r && (r.estado === 409 || r.estado === 404)) { hueco.horaCargar(); return; }   // ya es la hora, o lo han quitado
    capDecir('No se ha podido. Inténtalo de nuevo.', true);
  };
  const nodos = [rosRezanContigo({ unidos: v.unidos }, 'Se han unido')];
  if (!v.unido) {
    const uno = capBoton('Me uno', () => pedir(uno, 'POST', '/unirse', x => { horaPintar(x, cab, hueco); capDecir('Te has unido.'); }), true, 'horaMeUno');
    nodos.push(capEl('div', { clase: 'cap-acciones' }, uno), horaAviso(v));
    return nodos;
  }
  nodos.push(capEl('p', { clase: 'ros-mio-estado hora-unido', texto: v.mio ? 'Está convocado. Vuelve aquí a esa hora.' : 'Te has unido. Vuelve aquí a esa hora.' }), horaAviso(v));
  if (v.mio) {
    const quitar = capEl('button', { type: 'button', clase: 'btn link', id: 'horaQuitar', texto: 'Quitar este Rosario', on: async () => {
      if (!await capConfirmar('¿Quitar este Rosario?', 'Se avisará a quienes se han unido. Tu petición seguirá en La capilla.', 'Quitarlo')) return;
      await capSinHoja();
      pedir(quitar, 'DELETE', '', () => capSustituir('detalle', { id: v.peticion_id }, 'Has quitado el Rosario. Tu petición sigue aquí.'));
    } });
    nodos.push(quitar);
  } else {
    const no = capEl('button', { type: 'button', clase: 'btn link', id: 'horaNoPuedo', texto: 'No voy a poder', on: () => pedir(no, 'DELETE', '/unirse', x => { horaPintar(x, cab, hueco); capDecir('De acuerdo. Si al final puedes, entra cuando quieras.'); }) });
    nodos.push(no);
  }
  return nodos;
}
// «Te avisaremos» solo si es verdad en este móvil.
function horaAviso(v) {
  const caja = capEl('div', { clase: 'hora-aviso', 'aria-live': 'polite' });
  if (v.faltan <= 10 * 6e4) { caja.append(capEl('p', { texto: 'Empieza en unos minutos.' })); return caja; }   // ese aviso ya ha salido
  const pintar = async e => {
    if (e === 'activado') {
      let que = null; try { const r = await api('/api/avisos/preferencia'); if (r.estado === 200 && r.datos) que = r.datos.avisos; } catch {}
      caja.replaceChildren(capEl('p', { texto: que === 'nada' ? 'Has elegido no recibir avisos: apúntate la hora.' : 'Te avisaremos 10 minutos antes.' })); return;
    }
    if (e !== 'apagado') { caja.replaceChildren(capEl('p', { texto: 'Este móvil no recibe avisos: apúntate la hora.' })); return; }
    const b = capBoton('Activar los avisos', async () => {
      b.disabled = true;
      const fin = await activarAvisos();
      if (fin === 'activado' || fin === 'bloqueado') { pintar(fin); return; }
      b.disabled = false;
    }, false, 'horaAvisos');
    caja.replaceChildren(capEl('p', { texto: 'Si activas los avisos, te avisaremos 10 minutos antes.' }), b);
  };
  if (typeof avisosEstado === 'function') avisosEstado().then(pintar).catch(() => {});
  return caja;
}
const horaMedias = id => { const m = aMedias('hora'); return m && m.id === id && Number.isInteger(m.m) && m.m >= 0 && m.m <= 4 && Array.isArray(m.cuenta) && m.cuenta.length === 5
  && m.cuenta.every(n => Number.isInteger(n) && n >= 0 && n <= 12) ? m : null; };
const horaHecha = id => { const h = aMedias('horaHecha'); return !!h && h.id === id; };
function horaBotonEntrar(v, texto) {
  const b = capBoton(texto, async () => {
    if (b.disabled) return;
    b.disabled = true;
    let r = null;
    try { r = await api(`/api/horas/${v.id}/presente`, { metodo: 'POST', cuerpo: {} }); } catch {}
    b.disabled = false;
    if (!b.isConnected || !cap.abierta) return;
    if (r && r.estado === 200) { horaRezar(v, r.datos); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    if (r && (r.estado === 409 || r.estado === 404)) { document.querySelector('#capIn .ros').horaCargar(); return; }
    capDecir(r ? 'No se ha podido entrar. Inténtalo de nuevo.' : 'Sin conexión. Inténtalo de nuevo en un momento.', true);
  }, true, 'horaEntrar');
  return capEl('div', { clase: 'cap-acciones' }, b);
}
function horaAhora(v) {
  if (horaHecha(v.id)) return [capEl('p', { clase: 'ros-mio-estado hora-unido', texto: 'Ya lo has rezado. Quédate en paz.' }),
    v.rezan.nombres.length ? capEl('p', { clase: 'ros-contigo hora-rezan', texto: `Rezan ahora: ${capNombres(v.rezan)}` }) : null];
  return [v.rezan.nombres.length ? capEl('p', { clase: 'ros-contigo hora-rezan', texto: `Rezan ahora: ${capNombres(v.rezan)}` }) : null,
    horaBotonEntrar(v, horaMedias(v.id) ? 'Seguir rezando' : 'Entrar a rezar'),
    capEl('p', { clase: 'hora-aviso', texto: `Son los misterios ${v.serie}. Cada uno los reza a su ritmo, en unos 20 minutos.` })];
}
function horaDespues(v) {
  const nodos = [];
  if (v.rezan && horaMedias(v.id)) nodos.push(horaBotonEntrar(v, 'Seguir rezando'));   // entró a tiempo y aún no ha terminado
  nodos.push(capEl('p', { clase: 'ros-fin', texto: v.rezaron > 1 ? `Habéis rezado juntos ${horaPersonas(v.rezaron)}.` : v.rezaron ? 'Este Rosario está rezado.' : 'Ya ha pasado la hora. Siempre puedes rezar por esta intención.' }),
    capBoton('Ver la petición', () => capIr('detalle', { id: v.peticion_id }), false));
  return nodos;
}

/* ---------- rezar a la vez ----------
   La capa del Rosario de siempre: cuentas, deshacer, letra, luz y «Aquí sigue tu Rosario». Aquí, solo lo que se añade.
   R.hora = { id, v, rezan, rezaron, red }. Cada 25 s se dice al servidor que se sigue rezando. */
function horaRezar(v, presentes) {
  const H = { id: v.id, v, ...presentes, red: true, conOtros: presentes.rezan.nombres.length > 0 };
  Object.assign(orar, { min: 20, noche: false, novena: null, iso: todayISO(), i: 0, t0: Date.now(), diaTemas: todayISO(),
    rosario: { tipo: v.serie, cuenta: [0, 0, 0, 0, 0], como: null, famModo: 'nada', famSel: new Set(), famVer: null, fam: null, famRes: undefined, hora: H } });
  ponerPasosRosario();
  const m = horaMedias(v.id), empezar = () => { dejarAMedias('hora'); contar('capilla-hora-rezar'); orar.t0 = Date.now(); paso(0); };
  abrirCapa();
  try { history.pushState({ orar: 1 }, ''); } catch {}
  pedirLuz();
  clearInterval(orar.tick); orar.tick = setInterval(vela, 1000);
  H.reloj = setInterval(() => horaLatido(H), 25e3);
  orar.alCerrar = () => { clearInterval(H.reloj); if (!H.fin) horaLatido(H, true); const h = document.querySelector('#capIn .ros'); if (h && h.horaCargar && !horaEscribiendo(h)) h.horaCargar(); };   // al salir deja de verse que reza
  if (!m) { empezar(); return; }
  preguntaSeguir('Aquí sigue tu Rosario.', `Lo dejaste en el ${ORDINAL[m.m].toLowerCase()} misterio.`, () => {
    orar.rosario.cuenta = m.cuenta; orar.t0 = reanudarVela(m.seg); paso(1 + m.m);
  }, empezar);
}
async function horaLatido(H, fin = false) {
  if (H.fin) return;
  if (fin) { H.fin = true; clearInterval(H.reloj); }
  let r = null;
  try { r = await api(`/api/horas/${H.id}/presente`, { metodo: 'POST', cuerpo: fin ? { fin: true } : {} }); } catch {}
  if (r && r.estado === 200) { H.rezan = r.datos.rezan; H.rezaron = r.datos.rezaron; H.red = true; H.conOtros ||= H.rezan.nombres.length > 0; }
  else if (!r) H.red = false;
  else if ([401, 404, 409].includes(r.estado)) { clearInterval(H.reloj); H.sinSaber = true; }   // se ha cerrado: se sigue rezando igual
  if (!orar.rosario || orar.rosario.hora !== H) return;
  const c = $('#ovC .hora-con'); if (c) horaPintarCon(H, c);
  const f = $('#horaFin'); if (f) { horaPintarFin(H, f); horaCaber(); }
}
document.addEventListener('visibilitychange', () => {
  const H = orar.rosario && orar.rosario.hora;
  if (H && document.visibilityState === 'visible' && !$('#orar').hidden) horaLatido(H);
});
// Quién reza ahora. Sin aria-live: no se interrumpe la oración cada vez que entra alguien.
function horaPintarCon(H, caja) {
  const n = H.rezan.nombres.length;
  const [t, s] = !H.red ? ['Sin conexión', 'Sigue rezando: no se pierde nada.']
    : H.sinSaber ? ['Sigue con calma', 'Termina tu Rosario cuando quieras.']
    : n ? ['Rezan ahora contigo', capNombres(H.rezan)]
    : H.rezaron > 1 ? ['Habéis rezado juntos', `Ya sois ${horaPersonas(H.rezaron)} en este Rosario.`]
    : ['De momento eres el primero', 'Quien vaya entrando aparecerá aquí.'];
  caja.replaceChildren(capEl('b', { texto: t }), capEl('span', { texto: s }));
  caja.classList.toggle('acompanado', H.red && n > 0);
}
function horaCon(t) { const c = t('div', 'hora-con'); horaPintarCon(orar.rosario.hora, c); }
const horaFrase = i => `«${i.texto}»`;

// Los pasos que cambian respecto al Rosario a solas. Los llama pasoRosario (rosario.js).
function horaInicio(t, sig) {
  const R = orar.rosario, H = R.hora;
  $('#ovPaso').textContent = 'Rosario a una hora';
  horaCon(t);
  t('h2', 'ov-preg', `Misterios ${R.tipo}`);
  t('p', 'ov-mute izq', 'Los cinco misterios, cada uno a su ritmo. No hace falta ir a la vez.');
  if (H.v.intenciones.length) {
    const caja = t('div', 'ov-tema'); caja.append(elx('h3', 'k', 'Rezáis por'));
    H.v.intenciones.forEach(i => caja.append(elx('p', 'hora-int', i.texto)));
  }
  rosarioComienzo(t);
  sig.textContent = 'Empezar';
}
// Las intenciones se reparten entre los misterios; el que se queda sin ninguna lleva la de quien lo propuso.
function horaPorQuien(t, m) {
  const l = orar.rosario.hora.v.intenciones; if (!l.length) return;
  const suyas = l.filter((_, k) => k % 5 === m);
  t('p', 'rs-ofr', 'Lo ofrecéis por ' + (suyas.length ? suyas : [l[0]]).map(horaFrase).join(', '));
}
function horaDejar(m) {
  const R = orar.rosario;
  if (R.rezado || (!m && !R.cuenta[0])) { dejarAMedias('hora'); return; }
  dejarAMedias('hora', { id: R.hora.id, m, cuenta: R.cuenta, seg: segundosRezados() });
}
function horaFin(t, sig) {
  const H = orar.rosario.hora, f = t('div', 'rs-fin');
  dejarAMedias('hora'); dejarAMedias('horaHecha', { id: H.id });
  const cuentas = rosFilaCuentas(5, 5); cuentas.append(capEl('span', { clase: 'ros-cruz' })); f.append(cuentas);
  if (!orar.rosario.cruz) f.append(elx('p', 'rs-fin-paz', SENAL_CRUZ));   // quien termina en las letanías también cierra con la señal de la cruz
  const que = elx('div'); que.id = 'horaFin'; f.append(que); horaPintarFin(H, que);
  f.append(elx('p', 'rs-fin-paz', 'María lo lleva a su Hijo. Quédate en paz.'));
  // Abajo y siempre a la vista, también con la letra al máximo (T129). Cae donde estaba «Terminar»: botonFijo espera, por si es un toque doble
  botonFijo(sig, 'Volver a mi día, en paz', horaAMiDia);
  horaCaber();
  horaLatido(H, true);
}
// Si la despedida no cabe, sobran el dibujo y los huecos, no «Quédate en paz». Se mide otra vez si cambia el texto o la letra.
function horaCaber() {
  const e = $('#horaFin'), f = e && e.closest('.rs-fin'); if (!f) return;
  const dibujo = f.firstElementChild, caja = f.parentElement;
  dibujo.hidden = false; f.classList.remove('justo');
  if (caja.scrollHeight > caja.clientHeight) { dibujo.hidden = true; f.classList.add('justo'); }
}
['#fsUp', '#fsDown'].forEach(s => $(s).addEventListener('click', horaCaber));
// Solo se dice que ha rezado con otros si es verdad: si alguien estaba rezando mientras él rezaba.
function horaPintarFin(H, e) {
  const l = H.v.intenciones, por = l.length > 1 ? 'por vuestras intenciones' : H.v.mio ? 'por lo que pides' : `por lo que pide ${H.v.autor || 'alguien de la familia'}`;
  const m = horaMomento(H.v.empieza_en), juntos = H.conOtros && H.rezaron > 1;
  e.replaceChildren(elx('h2', null, juntos ? `${mayus(m)} no has rezado solo` : 'Tu Rosario está rezado'),
    elx('p', 'hora-fin-t', juntos ? `Habéis rezado juntos ${horaPersonas(H.rezaron)}, ${por}.` : `Lo has ofrecido ${l.length > 1 ? 'por las intenciones de la familia' : por}.`));
}
// Deshace de una vez el paso de la oración y los de La capilla.
function horaAMiDia() {
  sinDobleToque();
  const pasos = capNav.n + 2;
  cerrarOrar(true); capSaliendoAHoy = true;
  history.go(-pasos);
  $('#navToday').focus({ preventScroll: true });
}

/* ---------- convocar: el paso 3 (día y hora) ---------- */
const HORAS_POSIBLES = Array.from({ length: 28 }, (_, k) => { const m = 510 + k * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${m % 60 ? '30' : '00'}`; });   // de 8:30 a 22:00
// Las que aún se pueden elegir ese día: con un cuarto de hora de margen.
function horasDe(dia) {
  const desde = new Date(Date.now() + 16 * 6e4), min = `${horaDia(desde)} ${horaReloj(desde).padStart(5, '0')}`;
  return HORAS_POSIBLES.filter(h => `${dia} ${h}` >= min);
}
function horaConvocarPaso3(b) {
  const hoy = horaDia(Date.now()), manana = horaMas(hoy, 1), hayHoy = horasDe(hoy).length > 0;
  if (!b.cuando || (b.cuando === 'hoy' && !hayHoy)) b.cuando = hayHoy ? 'hoy' : 'manana';
  const diaDe = () => (b.cuando === 'hoy' ? hoy : b.cuando === 'manana' ? manana : b.fecha || '');
  const fecha = capEl('input', { type: 'date', id: 'horaFecha', min: horaMas(hoy, 2), max: horaMas(hoy, 29) });
  if (b.fecha) fecha.value = b.fecha;
  const campoFecha = capCampo('horaFecha', 'Elige el día', fecha);
  const hora = capEl('select', { id: 'horaHora' }), que = capEl('p', { clase: 'cap-resumen', id: 'horaResumen', 'aria-live': 'polite' });
  const actualizar = () => {
    const dia = diaDe(), libres = dia ? horasDe(dia) : HORAS_POSIBLES;
    campoFecha.hidden = b.cuando !== 'otro';
    if (!libres.includes(b.hora)) b.hora = libres.includes('21:00') ? '21:00' : libres[0];
    hora.replaceChildren(...libres.map(h => capEl('option', { value: h, texto: h.replace(/^0/, '') }))); hora.value = b.hora;
    que.textContent = dia ? `Son los cinco misterios ${misteriosDe(dia)}. Duran unos 20 minutos.` : 'Elige el día.';
  };
  fecha.addEventListener('change', () => { b.fecha = fecha.value; actualizar(); });
  hora.addEventListener('change', () => { b.hora = hora.value; });
  const op = (v, texto) => capOpcion('radio', 'horaDia', `horaD-${v}`, texto, b.cuando === v, () => { b.cuando = v; actualizar(); if (v === 'otro') fecha.focus(); });
  const enviar = capBoton('Convocar', async () => {
    const dia = diaDe();
    if (b.cuando === 'hoy' && !horasDe(dia).length) { b.cuando = 'manana'; $('#horaD-manana').checked = true; actualizar(); capDecir('Hoy ya no quedan horas. He puesto mañana: compruébalo.', true); return; }
    if (!dia || dia < hoy || dia > horaMas(hoy, 29)) { capDecir(dia ? 'Elige un día de aquí a un mes.' : 'Elige el día en el calendario.', true); fecha.focus(); return; }
    if (!horasDe(dia).includes(b.hora)) { actualizar(); capDecir('Esa hora ya está muy cerca. He puesto otra: compruébala.', true); hora.focus(); return; }
    if (enviar.disabled) return;
    enviar.disabled = true;
    let r = null;
    try { r = await api('/api/horas', { metodo: 'POST', cuerpo: { texto: b.texto, para: b.para, anonima: b.anonima, dia, hora: b.hora, serie: misteriosDe(dia) } }); } catch {}
    enviar.disabled = false;
    if (r && r.estado === 201) {
      contar('capilla-hora-convocar'); enviar.disabled = true;
      capTrasEnviar('hora', () => capSustituir('hora', { id: r.datos.id }, 'Rosario convocado. Ya lo saben.')); return;   // «atrás» vuelve a «Rezar juntos»
    }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    if (r && r.estado === 429) { capDecir(r.datos && r.datos.error === 'muchos-rosarios' ? 'Ya tienes dos Rosarios convocados. Cuando pase uno, podrás convocar otro.'
      : 'Por hoy ya has compartido bastante. Podrás hacerlo de nuevo mañana; lo escrito sigue aquí.', true); return; }
    if (r && r.estado === 400 && r.datos && r.datos.error === 'hora') { actualizar(); capDecir('A esa hora no se puede. Elige otra.', true); hora.focus(); return; }
    capDecir('No se ha podido convocar. Inténtalo de nuevo; lo escrito sigue aquí.', true);
  }, true, 'horaConvocar');
  const nodos = [
    capSubCab('Rosario a una hora', () => capPaso(2)), capEl('p', { clase: 'cap-paso', texto: 'Paso 3 de 3' }),
    capEl('blockquote', { clase: 'cap-cita', texto: b.texto }),
    capEl('p', { clase: 'hora-txt', texto: 'Todos a la vez, cada uno desde su casa.' }),
    capEl('fieldset', { clase: 'cap-opciones hora-dias' }, capEl('legend', { texto: '¿Qué día?' }),
      capEl('div', { clase: 'hora-dias-f' }, hayHoy ? op('hoy', 'Hoy') : null, op('manana', 'Mañana'), op('otro', 'Otro día')), campoFecha),
    capCampo('horaHora', horaReloj(Date.now()) === horaReloj(Date.now(), {}) ? '¿A qué hora?' : '¿A qué hora? (hora peninsular)', hora),
    que,
    capEl('div', { clase: 'cap-pie-fijo' }, capMsg(), capEl('div', { clase: 'cap-pie-btns' }, enviar)),
  ];
  actualizar();
  return nodos;
}

/* ---------- en «Rezar juntos», en la memoria y en Hoy ---------- */
// null: no se ha podido saber. Los pasados de hora, solo si los dejé a medias.
async function horasLista(memoria = false, traer = api) {
  try {
    const r = await traer('/api/horas' + (memoria ? '?cerrados=1' : ''));
    return r.estado === 200 && Array.isArray(r.datos) ? r.datos.filter(x => memoria || x.fase !== 'despues' || horaMedias(x.id)) : null;
  } catch { return null; }
}
const horaNoSeSabe = (texto = 'No se ha podido ver si hay un Rosario a una hora.') => capEl('div', { clase: 'hora-nose' }, capEl('p', { clase: 'cap-estado', texto }),
  capBoton('Reintentar', () => pintarCapilla(), false));
const horaEstado = x => (horaHecha(x.id) ? 'Ya lo has rezado' : x.fase === 'despues' ? 'Lo dejaste a medias. Puedes terminarlo' : x.fase === 'ahora' ? `Ha empezado. Puedes entrar hasta las ${horaHasta(x.empieza_en)}` : `${mayus(horaCuando(x.empieza_en))}, a las ${horaTxt(x.empieza_en)}`);
function horaFila(x) {
  const quien = x.mio ? 'lo propones tú' : x.autor ? `lo propone ${x.autor}` : 'lo propone alguien de la familia';
  return capEl('button', { type: 'button', clase: 'ros-fila hora-fila', on: () => capIr('hora', { id: x.id }) },
    capEl('span', { clase: 'ros-fila-c' }, capEl('span', { clase: 'hora-fila-h', texto: horaEstado(x) }),
      capEl('span', { clase: 'ros-fila-t', texto: x.texto || 'Rosario de la familia' }),
      capEl('span', { clase: 'ros-fila-s', texto: `Rosario a una hora · ${quien}${x.unido && !x.mio ? ' · te has unido' : ''}` })),
    capEl('span', { clase: 'ros-fila-fl', 'aria-hidden': 'true', texto: '›' }));
}
function horaMem(x) {
  const mes = new Date(x.empieza_en).toLocaleDateString('es-ES', { ...HORA_TZ, month: 'long' });
  return capEl('button', { type: 'button', clase: 'ros-mem', on: () => capIr('hora', { id: x.id }) },
    capEl('span', { clase: 'ros-mem-f', texto: `${mayus(mes)} · ${x.mio ? 'lo propusiste tú' : `lo propuso ${x.autor || 'alguien de la familia'}`}` }),
    capEl('span', { clase: 'ros-mem-t', texto: x.texto || 'Rosario de la familia' }),
    capEl('span', { clase: 'ros-mem-p' }, capEl('span', { 'aria-hidden': 'true', texto: '🕯️ ' }), x.rezaron > 1 ? `Rezasteis a la vez ${horaPersonas(x.rezaron)}.` : 'Este Rosario está rezado.'));
}
// Una línea en Hoy: el que ya ha empezado, o el de hoy al que te has unido. Sin red no se dice nada.
function horaLineaHoy(box) {
  const d = diaVisto();
  if (capLeer('pl-capilla-estado') !== 'miembro' || (d && d.date !== todayISO())) return;
  horasLista(false, apiCompartida).then(todas => {
    const l = (todas || []).filter(h => !horaHecha(h.id)), hoy = horaDia(Date.now()), x = l.find(h => h.fase !== 'antes') || l.find(h => h.unido && horaDia(h.empieza_en) === hoy);
    if (!x || !box.isConnected || box.querySelector('.hora-hoy')) return;   // Hoy puede dibujarse dos veces
    const b = filaAncha('🕯️', 'Rosario a una hora', horaEstado(x), async () => {
      await abrirCapilla();
      if (cap.vista === 'miembro') capIr('hora', { id: x.id });
    });
    b.classList.add('ros-hoy', 'hora-hoy'); box.append(b);
  });
}
