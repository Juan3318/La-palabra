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
const fe = { ev: null, tipo: 'cumple', ella: false };   // lo que se está editando (null: uno nuevo)

/* Botones de tipo, con su icono */
ORDEN_FORM.forEach(tipo => {
  const b = elx('button', 'ev-tipo'); b.type = 'button'; b.dataset.tipo = tipo;
  b.append(iconoEvento(tipo, 30), elx('span', null, NOMBRE_TIPO[tipo]));
  b.addEventListener('click', () => { fe.tipo = tipo; pintarForm(); });
  $('#evTipos').append(b);
});
MESES.forEach((m, k) => { const o = elx('option', null, mayus(m)); o.value = String(k + 1); $('#evMes').append(o); });
/* Los días del mes elegido (el 29 de febrero sí; el 31 de abril, no) */
function diasDelMes() {
  const sel = $('#evDia'), antes = Number(sel.value) || 1, n = DIAS_MES[Number($('#evMes').value) - 1];
  sel.innerHTML = '';
  for (let d = 1; d <= n; d++) { const o = elx('option', null, String(d)); o.value = String(d); sel.append(o); }
  sel.value = String(Math.min(antes, n));
}

/* El evento tal como está en el formulario (sin validar) */
function eventoDelForm() {
  const x = { tipo: fe.tipo, nombre: $('#evNombre').value, texto: $('#evTexto').value };
  if (fe.ev && fe.ev.movil && fe.tipo === 'santo') x.movil = fe.ev.movil;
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
  const movil = !!(fe.ev && fe.ev.movil && fe.tipo === 'santo');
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
function abrirFormEvento(ev, fecha) {
  fe.ev = ev || null; fe.tipo = ev ? ev.tipo : 'cumple'; fe.ella = !!(ev && ev.ella);
  const f = (ev && ev.fecha) || fecha || todayISO().slice(5);
  $('#evMes').value = String(Number(f.slice(0, 2))); $('#evDia').value = '1'; diasDelMes(); $('#evDia').value = String(Number(f.slice(3)));
  $('#evNombre').value = ev ? ev.nombre : ''; $('#evSanto').value = (ev && ev.santo) || ''; $('#evTexto').value = (ev && ev.texto) || '';
  $('#evT').textContent = ev ? 'Editar el evento' : 'Añadir un evento';
  $('#evAcciones').classList.toggle('hidden', !ev);
  $('#evError').textContent = ''; $('#evNombre').removeAttribute('aria-invalid');
  pintarForm();
  evDlg.showModal();
  if (!ev) $('#evNombre').focus();
}

function errorForm(t, campo) {
  $('#evError').textContent = t;
  if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
}
$('#evForm').addEventListener('submit', ev => {
  ev.preventDefault();
  $('#evNombre').removeAttribute('aria-invalid');
  if (!$('#evNombre').value.trim()) return errorForm('Escribe un nombre.', $('#evNombre'));
  const e = normalizarEvento(eventoDelForm());
  if (!e) return errorForm('Revisa los datos: el texto es demasiado largo.', $('#evTexto'));
  const lista = misEventos(), id = fe.ev && fe.ev.id;
  if (lista.some(o => o.id !== id && claveEvento(o) === claveEvento(e))) return errorForm('Ya tienes esta fecha en «Mis eventos».', $('#evNombre'));
  if (id) { e.id = id; guardarMisEventos(lista.map(o => o.id === id ? e : o)); }
  else { e.id = nuevoId(); guardarMisEventos([...lista, e]); }
  contar(id ? 'evento-editado' : 'evento-nuevo');
  evDlg.close();
  repintarDia();
  msg(id ? 'Cambios guardados.' : 'Guardado en «Mis eventos».');
});
$('#evX').addEventListener('click', () => evDlg.close());
evDlg.addEventListener('click', e => { if (e.target === evDlg) evDlg.close(); });
$('#evAnadir').addEventListener('click', () => abrirFormEvento());

/* ---------- Lista «Mis eventos» ---------- */
const evLista = $('#eventos');
const lst = { marcar: false, sel: new Set() };
const fechaLegible = e => e.movil ? 'Fiesta móvil (Santísima Trinidad)' : diaMes(e.fecha);
const ordenados = () => misEventos().sort((a, b) => (a.movil ? '05-99' : a.fecha).localeCompare(b.movil ? '05-99' : b.fecha) || ordenTipo(a, b));
/* La fila del calendario: «Mis eventos · 2 fechas» */
function pintarAccesoEventos() {
  const n = misEventos().length;
  $('#evVerN').textContent = n ? plural(n, 'fecha', 'fechas') : 'Ninguna todavía';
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
  const de = pedirNombre(); if (!de) return;
  const lineas = evs.map(e => `• ${tituloEvento(e)} · ${fechaLegible(e)}`).join('\n');
  const texto = `${de} te comparte ${evs.length === 1 ? 'una fecha' : evs.length + ' fechas'} para La Palabra de hoy:\n${lineas}\n\nToca el enlace para ${evs.length === 1 ? 'añadirla' : 'añadirlas'} a tu calendario:\n${enlaceEventos(de, evs)}`;
  contar('evento-compartido');
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank');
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
  evDlg.close(); repintarDia(); msg('Borrado.');
});
/* Al cerrar el formulario, la lista y el calendario se ponen al día */
evDlg.addEventListener('close', () => { if (evLista.open) pintarMisEventos(); pintarAccesoEventos(); });
$('#moreBtn').addEventListener('click', pintarAccesoEventos);
