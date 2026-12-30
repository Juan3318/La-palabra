/* eventos-ui.js — Pantallas de «Mis eventos»: añadir o editar un evento (con la vista previa
   de su tarjeta), la lista de eventos para editar, borrar y compartir, y recibir los que
   comparten otros. Los datos y los enlaces están en eventos.js.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const NOMBRE_TIPO = { cumple: 'Cumpleaños', santo: 'Santo', aniv: 'Aniversario de fallecimiento', boda: 'Aniversario de boda', otra: 'Otra celebración' };
const ORDEN_FORM = ['cumple', 'santo', 'aniv', 'boda', 'otra'];
/* Lo que cambia en el formulario según el tipo */
const CAMPOS_TIPO = {
  cumple: { nombre: '¿De quién?', ej: 'Por ejemplo, Marta', texto: 'Texto para felicitar (opcional)' },
  santo: { nombre: '¿De quién?', ej: 'Por ejemplo, Javi', texto: 'Texto para felicitar (opcional)' },
  aniv: { nombre: '¿A quién recordamos?', ej: 'Por ejemplo, el abuelo Luis', texto: 'Unas palabras (opcional)' },
  boda: { nombre: '¿Quiénes?', ej: 'Por ejemplo, Pedro y Lucía', texto: 'Texto para felicitar (opcional)' },
  otra: { nombre: '¿Qué se celebra?', ej: 'Por ejemplo, el bautizo de Leo', texto: 'Unas palabras (opcional)' },
};
const evDlg = $('#evento');
const fe = { ev: null, tipo: 'cumple', ella: false, inicio: null, sinFecha: false };   // lo que se está editando (null: uno nuevo; «inicio»: lo que trae puesto el buscador de santos)

/* Botones de tipo, con su icono */
ORDEN_FORM.forEach(tipo => {
  const b = elx('button', 'ev-tipo'); b.type = 'button'; b.dataset.tipo = tipo;
  b.append(iconoEvento(tipo, 30), elx('span', null, NOMBRE_TIPO[tipo]));
  b.addEventListener('click', () => { fe.tipo = tipo; pintarForm(); });
  $('#evTipos').append(b);
});
MESES.forEach((m, k) => { const o = elx('option', null, mayus(m)); o.value = String(k + 1); $('#evMes').append(o); });
/* «Día» y «Mes», sin elegir: desde el buscador de santos no se pone la fecha de hoy, que se guardaría sin querer */
const evHueco = t => { const o = elx('option', null, t); o.value = '0'; return o; };
/* Los días del mes elegido (el 29 de febrero sí; el 31 de abril, no) */
function diasDelMes() {
  const sel = $('#evDia'), antes = Number(sel.value) || (fe.sinFecha ? 0 : 1), n = DIAS_MES[Number($('#evMes').value) - 1] || 31;
  sel.innerHTML = ''; if (fe.sinFecha) sel.append(evHueco('Día'));
  for (let d = 1; d <= n; d++) { const o = elx('option', null, String(d)); o.value = String(d); sel.append(o); }
  sel.value = String(Math.min(antes, n));
}

/* Una fiesta móvil, al editarla o al guardar desde el buscador la de otra persona: la fecha la calcula la app */
const evEsMovil = () => fe.tipo === 'santo' && !!(fe.ev || fe.inicio || {}).movil;
/* El evento tal como está en el formulario (sin validar) */
function eventoDelForm() {
  const x = { tipo: fe.tipo, nombre: $('#evNombre').value, texto: $('#evTexto').value };
  if (evEsMovil()) x.movil = (fe.ev || fe.inicio).movil;
  else x.fecha = `${$('#evMes').value.padStart(2, '0')}-${$('#evDia').value.padStart(2, '0')}`;
  if (fe.tipo === 'santo') x.santo = $('#evSanto').value;
  if (fe.tipo === 'aniv') x.ella = fe.ella;
  return x;
}
function pintarForm() {
  const c = CAMPOS_TIPO[fe.tipo];
  $('#evTipos').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tipo === fe.tipo)));
  $('#evNomL').textContent = c.nombre; $('#evNombre').placeholder = c.ej;
  $('#evTextoL').textContent = c.texto;
  $('#evSantoC').classList.toggle('hidden', fe.tipo !== 'santo');
  $('#evEllaC').classList.toggle('hidden', fe.tipo !== 'aniv');
  $('#evEllaC').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.ella === '1') === fe.ella)));
  const movil = evEsMovil();
  $('#evMovil').classList.toggle('hidden', !movil); $('#evFechaC').querySelector('.ev-fecha').classList.toggle('hidden', movil);
  pintarPrevia();
}
/* Vista previa: la misma tarjeta que saldrá en la portada ese día */
function pintarPrevia() {
  const x = eventoDelForm(), prev = $('#evPrev');
  const e = normalizarEvento({ ...x, nombre: x.nombre.trim() || (fe.tipo === 'otra' ? 'Lo que celebráis' : '…') });
  prev.innerHTML = ''; if (e) prev.append(tarjetaEvento(e));
}
$('#evEllaC').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { fe.ella = b.dataset.ella === '1'; pintarForm(); }));
$('#evMes').addEventListener('change', () => { diasDelMes(); pintarPrevia(); });
['#evDia', '#evNombre', '#evSanto', '#evTexto'].forEach(s => $(s).addEventListener('input', pintarPrevia));
$('#evDia').addEventListener('change', pintarPrevia);

/* Abrir el formulario: sin evento, para uno nuevo (con la fecha dada o la de hoy); con evento, para editarlo */
/* Lo escrito sin guardar no se pierde al cerrar la hoja (Juan, 29 dic 2026): queda en este móvil, siete días como mucho,
   y vuelve al abrir el mismo evento (o «Añadir un evento»). Se quita al guardar, al borrar el evento o con «Borrarlo». */
const EV_BORRADOR = 'pl-evento-borrador', EV_BORRADOR_DIAS = 7;
const evClave = () => fe.ev ? fe.ev.id : fe.inicio ? `santo:${fe.inicio.nombre}|${fe.inicio.santo || ''}` : 'nuevo';   // cada evento guarda lo suyo; el que se está añadiendo es «nuevo», y desde el buscador, el nombre buscado
function evBorradores() {
  const x = guardado(EV_BORRADOR, {}), bueno = b => b && typeof b.cuando === 'number' && Date.now() - b.cuando < EV_BORRADOR_DIAS * 864e5 &&
    ORDEN_FORM.includes(b.tipo) && /^\d\d-\d\d$/.test(b.fecha) && [b.nombre, b.santo, b.texto].every(t => typeof t === 'string');
  return x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([, b]) => bueno(b))) : {};
}
function evPoner(b) {   // sin nada que recordar, se quita
  const x = evBorradores(); if (b) x[evClave()] = b; else delete x[evClave()];
  evGuardarBorradores(x);
}
function evGuardarBorradores(x) {
  if (Object.keys(x).length) guardar(EV_BORRADOR, x); else try { localStorage.removeItem(EV_BORRADOR); } catch {}
}
// Los que han cumplido los siete días se borran al abrir la app, no solo dejan de leerse
if (Object.keys(guardado(EV_BORRADOR, {}) || {}).length !== Object.keys(evBorradores()).length) evGuardarBorradores(evBorradores());
const evEscrito = () => ({ tipo: fe.tipo, ella: fe.ella, nombre: $('#evNombre').value, santo: $('#evSanto').value, texto: $('#evTexto').value,
  fecha: `${$('#evMes').value.padStart(2, '0')}-${$('#evDia').value.padStart(2, '0')}` });
function evApuntar() {
  if (fe.hecho) return;   // ya guardado o borrado: en iPhone, la caja avisa de su cambio al cerrarse la hoja
  const x = evEscrito();
  // En uno nuevo cuenta lo escrito: haber elegido solo el tipo o la fecha no es algo que recordar.
  evPoner(JSON.stringify(x) === fe.antes || !(fe.ev || (x.nombre + x.santo + x.texto).trim()) ? null : { ...x, cuando: Date.now() });
}
const evHecho = () => { fe.hecho = true; evPoner(null); };
$('#evForm').addEventListener('input', evApuntar); $('#evForm').addEventListener('change', evApuntar);
$('#evForm').addEventListener('click', e => { if (e.target.closest('.ev-tipo, [data-ella]')) evApuntar(); });
$('#evSigue').querySelector('button').addEventListener('click', () => { evPoner(null); evRellenar(fe.ev, fe.fecha, fe.inicio); $('#evNombre').focus(); });

function abrirFormEvento(ev, fecha, inicio) {
  evRellenar(ev, fecha, inicio);
  evDlg.showModal();
  if (!ev) $(inicio && inicio.nombre ? '#evMes' : '#evNombre').focus();   // con el nombre ya puesto, falta la fecha
}
function evRellenar(ev, fecha, inicio) {
  fe.hecho = false; fe.ev = ev || null; fe.inicio = inicio || null; fe.fecha = fecha; fe.tipo = ev ? ev.tipo : inicio ? 'santo' : 'cumple'; fe.ella = !!(ev && ev.ella);
  fe.sinFecha = !!inicio && !fecha;
  const hueco = $('#evMes').querySelector('[value="0"]'); if (hueco) hueco.remove(); if (fe.sinFecha) $('#evMes').prepend(evHueco('Mes'));
  const poner = f => { $('#evMes').value = String(Number(f.slice(0, 2))); $('#evDia').value = '1'; diasDelMes(); $('#evDia').value = String(Number(f.slice(3))); };
  poner((ev && ev.fecha) || fecha || (fe.sinFecha ? '00-00' : todayISO().slice(5)));
  const de = ev || inicio || {};
  $('#evNombre').value = de.nombre || ''; $('#evSanto').value = de.santo || ''; $('#evTexto').value = (ev && ev.texto) || '';
  fe.antes = JSON.stringify(evEscrito());
  const b = evBorradores()[evClave()];
  if (b) {
    fe.tipo = b.tipo; fe.ella = !!b.ella; $('#evNombre').value = b.nombre; $('#evSanto').value = b.santo; $('#evTexto').value = b.texto;
    if (!fecha || inicio) poner(b.fecha);   // si se ha tocado un día del calendario, manda ese día
  }
  $('#evSigue').classList.toggle('hidden', !b);
  $('#evSigue').querySelector('button').textContent = ev ? 'Dejarlo como estaba' : 'Borrarlo';
  $('#evT').textContent = ev ? 'Editar el evento' : 'Añadir un evento';
  $('#evAcciones').classList.toggle('hidden', !ev);
  limpiarErrorForm();
  pintarForm();
}

function limpiarErrorForm() { $('#evError').textContent = ''; $('#evNombreE').textContent = ''; $('#evNombre').removeAttribute('aria-invalid'); $('#evTexto').removeAttribute('aria-invalid'); $('#evDia').removeAttribute('aria-invalid'); $('#evMes').removeAttribute('aria-invalid'); }
// Lo del nombre se dice junto al nombre: abajo, con la letra grande, no se veía (A38)
function errorForm(t, campo) {
  $(campo && campo.id === 'evNombre' ? '#evNombreE' : '#evError').textContent = t;
  if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
}
$('#evForm').addEventListener('submit', ev => {
  ev.preventDefault();
  limpiarErrorForm();
  if (!$('#evNombre').value.trim()) return errorForm('Escribe un nombre para guardarlo.', $('#evNombre'));
  if (fe.sinFecha) for (const s of ['#evDia', '#evMes']) if ($(s).value === '0') return errorForm('Elige el día y el mes para guardarlo.', $(s));
  const e = normalizarEvento(eventoDelForm());
  if (!e) return errorForm('Revisa los datos: el texto es demasiado largo.', $('#evTexto'));
  const lista = misEventos(), id = fe.ev && fe.ev.id;
  if (lista.some(o => o.id !== id && claveEvento(o) === claveEvento(e))) return errorForm('Ya tienes esta fecha en «Mis eventos».', $('#evNombre'));
  if (id) { e.id = id; guardarMisEventos(lista.map(o => o.id === id ? e : o)); }
  else { e.id = nuevoId(); guardarMisEventos([...lista, e]); }
  // Si el móvil no tiene sitio no se dice «Guardado», y lo escrito sigue en la hoja
  if (!misEventos().some(o => o.id === e.id && JSON.stringify(o) === JSON.stringify(normalizarEvento(e)))) return errorForm('No se ha podido guardar en este móvil. Puede que no quede espacio.');
  fe.dice = id ? 'Cambios guardados.' : 'Guardado en «Mis eventos».';
  evHecho();
  contar(id ? 'evento-editado' : 'evento-nuevo');
  evDlg.close();
  repintarDia();
  msg(fe.dice);
});
$('#evX').addEventListener('click', () => evDlg.close());
evDlg.addEventListener('click', e => { if (e.target === evDlg) evDlg.close(); });
$('#evAnadir').addEventListener('click', () => abrirFormEvento());

/* ---------- Lista «Mis eventos» ---------- */
const evLista = $('#eventos');
const lst = { marcar: false, sel: new Set() };
const fechaLegible = e => e.movil ? `Fiesta móvil (${MOVILES[e.movil].nombre})` : diaMes(e.fecha);
const ordenados = () => misEventos().sort((a, b) => (a.movil ? '05-99' : a.fecha).localeCompare(b.movil ? '05-99' : b.fecha) || ordenTipo(a, b));
/* La fila del calendario: «Mis eventos · 2 fechas» */
function pintarAccesoEventos() {
  const n = misEventos().length;
  $('#evVerN').textContent = n ? plural(n, 'fecha', 'fechas') : 'Ninguna fecha todavía';
}
function pintarMisEventos() {
  const lista = ordenados(), ul = $('#evLista'); ul.innerHTML = '';
  $('#evVacio').classList.toggle('hidden', lista.length > 0);
  $('#evPie').classList.toggle('hidden', !lista.length);
  $('#evListaSub').textContent = lst.marcar ? 'Marca las que quieras enviar en un solo mensaje.' : 'Toca uno para cambiarlo, borrarlo o compartirlo.';
  lst.sel = new Set([...lst.sel].filter(id => lista.some(e => e.id === id)));
  for (const e of lista) {
    const li = elx('li');
    const cont = elx(lst.marcar ? 'label' : 'button', 'ev-fila');
    if (lst.marcar) {
      const c = document.createElement('input'); c.type = 'checkbox'; c.checked = lst.sel.has(e.id);
      c.addEventListener('change', () => { c.checked ? lst.sel.add(e.id) : lst.sel.delete(e.id); pintarSeleccion(); });
      cont.append(c);
    } else cont.addEventListener('click', () => abrirFormEvento(e));
    const t = elx('span', 'ev-fila-txt'); t.append(elx('b', null, tituloEvento(e)), elx('small', null, fechaLegible(e)));
    cont.append(avatarEvento(e.tipo), t);
    if (!lst.marcar) cont.append(elx('span', 'ev-fila-ir', '›'));
    li.append(cont); ul.append(li);
  }
  $('#evVarios').classList.toggle('hidden', lst.marcar || lista.length < 2);
  $('#evSel').classList.toggle('hidden', !lst.marcar);
  const nom = guardado('pl-mi-nombre', '');
  $('#evNombreNota').textContent = nom ? `En los mensajes sales como «${nom}». ` : '';
  if (nom) { const b = elx('button', 'link', 'Cambiar'); b.addEventListener('click', () => { if (pedirNombre(true)) pintarMisEventos(); }); $('#evNombreNota').append(b); }
  pintarSeleccion();
}
function pintarSeleccion() {
  const n = lst.sel.size, b = $('#evCompartirSel');
  b.disabled = !n; b.textContent = n ? `Compartir ${n} por WhatsApp` : 'Compartir por WhatsApp';
}
function abrirMisEventos() { lst.marcar = false; lst.sel.clear(); pintarMisEventos(); evLista.showModal(); }

/* ---------- Compartir por WhatsApp ---------- */
const MAX_ENLACE = 6000;   // caracteres de los datos: la copia tras «?» llega al servidor, que no admite direcciones de más de unos 8 000
/* El nombre de quien comparte («Juan te comparte…»): se pregunta una vez y se recuerda */
function pedirNombre(cambiar) {
  const actual = guardado('pl-mi-nombre', '');
  if (actual && !cambiar) return actual;
  const r = prompt('¿Cómo te llamas? Saldrá en el mensaje: «Juan te comparte…»', actual);
  const n = (r || '').trim().slice(0, 40);
  if (!n) return cambiar ? '' : null;
  guardar('pl-mi-nombre', n); return n;
}
function compartirEventos(evs) {
  if (!evs.length) return;
  // Con demasiadas fechas, la web no abriría el enlace
  if (codificarEventos('', evs).length > MAX_ENLACE) { msg('Son demasiadas fechas para un solo mensaje. Compártelas en dos o más veces.', true); return; }
  const de = pedirNombre(); if (!de) return;
  const lineas = evs.map(e => `• ${tituloEvento(e)} · ${fechaLegible(e)}`).join('\n');
  const texto = `${de} te comparte ${evs.length === 1 ? 'una fecha' : evs.length + ' fechas'} para La Palabra de hoy:\n${lineas}\n\nToca el enlace para ${evs.length === 1 ? 'añadirla' : 'añadirlas'} a tu calendario:\n${enlaceEventos(de, evs)}`;
  contar('evento-compartido');
  const url = 'https://wa.me/?text=' + encodeURIComponent(texto);
  // Tras preguntar el nombre, el móvil puede bloquear la ventana nueva: entonces se abre en esta
  if (!window.open(url, '_blank')) location.href = url;
}

$('#evVer').addEventListener('click', abrirMisEventos);
$('#evVacioAnadir').addEventListener('click', () => abrirFormEvento());
$('#evVarios').addEventListener('click', () => { lst.marcar = true; lst.sel.clear(); pintarMisEventos(); });
$('#evSelNo').addEventListener('click', () => { lst.marcar = false; lst.sel.clear(); pintarMisEventos(); });
$('#evCompartirSel').addEventListener('click', () => compartirEventos(ordenados().filter(e => lst.sel.has(e.id))));
$('#evListaX').addEventListener('click', () => evLista.close());
evLista.addEventListener('click', e => { if (e.target === evLista) evLista.close(); });
/* Desde la ficha de un evento: compartirlo o borrarlo */
$('#evCompartir').addEventListener('click', () => { if (fe.ev) compartirEventos([fe.ev]); });
$('#evBorrar').addEventListener('click', () => {
  if (!fe.ev || !confirm(`¿Borrar «${tituloEvento(fe.ev)}»?\n\nSe borra solo de este móvil.`)) return;
  guardarMisEventos(misEventos().filter(o => o.id !== fe.ev.id));
  fe.dice = 'Borrado.'; evHecho(); evDlg.close(); repintarDia(); msg(fe.dice);
});
/* Al cerrar el formulario, la lista y el calendario se ponen al día */
evDlg.addEventListener('close', () => { if (evLista.open) pintarMisEventos(); pintarAccesoEventos(); });
$('#moreBtn').addEventListener('click', pintarAccesoEventos);

/* ---------- Recibir eventos ----------
   Dentro de la app (instalada) se añaden directamente. En el navegador (en iPhone, el enlace de
   WhatsApp se abre en Safari, que no comparte datos con la app instalada) se copian, y en la app
   se recogen con «Añadir los eventos recibidos». */
const recDlg = $('#recibir');
const rec = { datos: null, sel: new Set(), modo: 'app' };
const enApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function abrirRecepcion(datos, modo) {
  rec.datos = datos; rec.modo = modo;
  const tengo = new Set(misEventos().map(claveEvento));
  rec.sel = new Set(datos.eventos.map((e, k) => k).filter(k => !tengo.has(claveEvento(datos.eventos[k]))));
  const n = datos.eventos.length;
  $('#recT').textContent = `${datos.de ? datos.de + ' te comparte' : 'Te comparten'} ${n === 1 ? 'una fecha' : n + ' fechas'}`;
  const ul = $('#recLista'); ul.innerHTML = '';
  datos.eventos.forEach((e, k) => {
    const ya = tengo.has(claveEvento(e)), li = elx('li'), lab = elx('label', 'ev-fila' + (ya ? ' ya' : ''));
    const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !ya; c.disabled = ya;
    c.addEventListener('change', () => { c.checked ? rec.sel.add(k) : rec.sel.delete(k); pintarRecepcion(); });
    const t = elx('span', 'ev-fila-txt'); t.append(elx('b', null, tituloEvento(e)), elx('small', null, fechaLegible(e) + (ya ? ' · ya lo tienes' : '')));
    lab.append(c, avatarEvento(e.tipo), t); li.append(lab); ul.append(li);
  });
  $('#recApp').classList.toggle('hidden', modo !== 'app');
  $('#recPasos').classList.toggle('hidden', modo === 'app');
  $('#recHecho').textContent = '';
  pintarRecepcion();
  if (!recDlg.open) recDlg.showModal();
}
function pintarRecepcion() {
  const n = rec.sel.size, b = $('#recAnadir');
  b.disabled = !n;
  b.textContent = n ? `Añadir ${n}` : (rec.datos.eventos.every(e => misEventos().some(o => claveEvento(o) === claveEvento(e))) ? 'Ya tienes todas' : 'Añadir');
  $('#recCopiar').disabled = !n; $('#recAqui').disabled = !n;
}
const elegidos = () => rec.datos.eventos.filter((e, k) => rec.sel.has(k));
function anadirRecibidos() {
  const r = anadirEventos(elegidos());
  limpiarEnlace();   // ya, no al terminar de cerrarse la hoja: volver a abrir el enlace debe recargar
  contar('evento-recibido');
  recDlg.close(); repintarDia(); pintarAccesoEventos();
  msg(r.anadidos === 1 ? 'Añadida 1 fecha a «Mis eventos».' : `Añadidas ${r.anadidos} fechas a «Mis eventos».`);
}
/* Lo copiado lleva delante «LAPALABRA:» para reconocerlo al pegarlo en la app */
async function copiarRecibidos() {
  try {
    await navigator.clipboard.writeText(PREFIJO_PORTAPAPELES + codificarEventos(rec.datos.de, elegidos()));
    $('#recHecho').textContent = 'Copiado. Ahora abre La Palabra desde la pantalla de inicio y, en el calendario, toca «Añadir los eventos recibidos».';
  } catch {
    $('#recHecho').textContent = 'No se ha podido copiar. Si usas La Palabra en este navegador, toca «añadirlas aquí».';
  }
}
async function recibirDelPortapapeles() {
  let t = '';
  try { t = await navigator.clipboard.readText(); } catch {}
  const d = leerEventosDe(t);
  if (!d) { msg('No hay eventos copiados. Abre otra vez el enlace y toca «Copiar y abrir La Palabra».', true); return; }
  abrirRecepcion(d, 'app');
}
$('#recAnadir').addEventListener('click', anadirRecibidos);
$('#recAqui').addEventListener('click', anadirRecibidos);
$('#recCopiar').addEventListener('click', copiarRecibidos);
$('#evRecibidos').addEventListener('click', recibirDelPortapapeles);
$('#recX').addEventListener('click', () => recDlg.close());
recDlg.addEventListener('click', e => { if (e.target === recDlg) recDlg.close(); });
/* Al cerrar, la dirección queda limpia: recargar no vuelve a abrir la hoja */
function limpiarEnlace() { if (/[?#&]e=/.test(location.search + location.hash)) history.replaceState(null, '', location.pathname); }
recDlg.addEventListener('close', limpiarEnlace);
