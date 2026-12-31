/* santos-ui.js — Pantallas de «¿Cuándo es mi santo?»: buscar un nombre, elegir su santo y guardarlo en «Mis eventos»
   (A123, 30 dic 2026). La lista y la búsqueda están en santos.js.
   Lo que se busca no se guarda ni se envía a ningún sitio, salvo que se toque «Buscarlo en Google».
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const sanDlg = $('#santos'), sanFicha = $('#santoFicha');
const san = { hecho: false, avisa: 0, abierta: 0 };   // hecho: ya se ha guardado, y al cerrar se vuelve a «Más»
const sanBoton = (texto, clase, fn) => { const b = elx('button', clase, texto); b.type = 'button'; b.addEventListener('click', fn); return b; };
// Una fiesta móvil dice la próxima vez que toca, con su año
function sanDia(s) {
  if (!s.movil) return diaMes(s.fecha);
  const hoy = todayISO(); let y = Number(hoy.slice(0, 4)); if (fechaOnom(s, y) < hoy.slice(5)) y++;
  return `${diaMes(fechaOnom(s, y))} de ${y}`;
}
/* Un doble toque no elige por nadie: lo que aparece bajo el dedo tarda medio segundo en atender toques (como en «Orar») */
function sanEspera(caja) { caja.classList.add('santos-espera'); setTimeout(() => caja.classList.remove('santos-espera'), 500); }

/* Cerrar una hoja y esperar a que se deshaga su paso en el historial: si no, el «atrás» pendiente se llevaría lo siguiente */
async function sanCerrar(d) {
  if (d.open) d.close();
  for (let i = 0; i < 30 && history.state && history.state.hoja === d.id; i++) await new Promise(r => setTimeout(r, 16));
}
async function sanSalir() { sanEspera(more); await sanCerrar(sanFicha); await sanCerrar(sanDlg); }

function abrirSantos() {
  san.hecho = false; $('#santosQ').value = ''; sanPintar();
  sanDlg.showModal(); $('#santosQ').focus();
}

/* ---------- La hoja del buscador ---------- */
function sanPintar() {
  const caja = $('#santosRes'), r = buscarSantos($('#santosQ').value);
  $('#santosT').textContent = '¿Cuándo es mi santo?'; $('#santosCampo').classList.remove('hidden'); caja.innerHTML = '';
  let dice = '';
  if (!r.nombre) caja.append(elx('p', 'note', 'Prueba con César, Carmen o Paco.'));
  else if (r.santos.length === 1) { sanComo(caja, r); sanCaja(caja, r.nombre, r.santos[0]); dice = `${r.santos[0].santo}, ${sanDia(r.santos[0])}`; }
  else if (r.santos.length) {
    dice = `${r.santos.length} fechas para ${r.nombre}`;
    sanComo(caja, r);
    caja.append(elx('p', 'santos-t', r.compuesto ? 'Son dos nombres, y cada uno tiene su día. Elige el que celebráis.' : 'Hay más de una fecha para este nombre. Elige la que celebráis.'));
    r.santos.forEach((s, i) => {
      const b = sanBoton('', 'opt', () => sanAbrirFicha(r.nombre, s)), t = elx('span'), ir = elx('span', 'ev-fila-ir', '›'); ir.setAttribute('aria-hidden', 'true');
      t.append(elx('b', null, s.santo), elx('small', null, sanDia(s) + (!i && !r.compuesto ? ' · La más habitual' : '')), elx('small', 'santos-q', s.quien));
      b.append(t, ir); caja.append(b);
    });
    caja.append(sanBoton('Elegir otro día', 'btn', () => abrirFormEvento(null, null, { nombre: r.nombre })));
  } else if (r.parecidos.length) {
    dice = `Nombres parecidos: ${r.parecidos.join(', ')}`;
    caja.append(elx('p', 'santos-t', '¿Es uno de estos?'));
    const g = elx('div', 'santos-nombres');
    r.parecidos.forEach(n => g.append(sanBoton(n, 'btn', () => { $('#santosQ').value = n; sanPintar(); sanEspera(caja); $('#santosQ').focus(); })));
    caja.append(g);
    if (r.nombre.length > 2) caja.append(sanBoton('No, es otro nombre', 'btn', () => { caja.innerHTML = ''; sanNoEsta(caja, r.nombre).focus(); sanEspera(caja); }));
  } else { sanNoEsta(caja, r.nombre); dice = 'Ese nombre no está en nuestra lista'; }
  // El lector de pantalla lo dice al dejar de escribir, no en cada letra
  clearTimeout(san.avisa); san.avisa = setTimeout(() => { $('#santosDice').textContent = dice; }, 600);
}

/* «Lola se celebra como Dolores»: para que se entienda por qué sale ese santo */
function sanComo(caja, r) { if (r.como) caja.append(elx('p', 'santos-t', `${r.nombre} se celebra como ${r.como}.`)); }

// Se ofrece al guardarlo y cada vez que se vuelve a buscar
const sanCalendario = e => calSirve(e) ? [sanBoton('Ponerlo también en el calendario del móvil', 'btn', () => llevarAlCalendario(e))] : [];

/* Un santo: su día, quién fue y guardarlo. Si ya está guardado, se dice. */
function sanCaja(caja, nombre, s, sinTitulo) {
  const e = eventoDeSanto(nombre, s), ya = misEventos().find(o => claveEvento(o) === claveEvento(e)), c = elx('div', 'santos-r');
  if (!sinTitulo) c.append(elx('h3', null, s.santo));
  c.append(elx('p', 'santos-d', sanDia(s)));
  // Para otra persona, el mismo santo y el mismo día; «otro día» se abre sin fecha, para elegirla
  const otro = n => abrirFormEvento(null, n ? null : s.fecha || fechaOnom(s, Number(todayISO().slice(0, 4))), n ? { nombre: n } : { nombre: '', santo: e.santo || '', movil: s.movil });
  if (ya) c.append(elx('p', null, 'Ya lo tienes en «Mis eventos».'),
    sanBoton('Verlo en Mis eventos', 'btn primary', async () => { await sanSalir(); abrirMisEventos(); }), ...sanCalendario(ya), sanBoton('Guardar el de otra persona', 'btn', () => otro('')));
  else {
    const tiene = misEventos().find(o => o.tipo === 'santo' && claveNombre(o.nombre) === claveNombre(nombre));
    c.append(elx('p', null, s.quien));
    if (tiene) c.append(elx('p', null, `Ya tienes un santo de ${tiene.nombre} en «Mis eventos»: ${sanDia(tiene)}.`));
    c.append( sanBoton('Guardar en Mis eventos', 'btn primary', () => sanGuardar(e)), sanBoton('Elegir otro día', 'btn', () => otro(nombre)));
  }
  caja.append(c);
}
function sanAbrirFicha(nombre, s) {
  $('#santoFichaT').textContent = s.santo; $('#santoFichaRes').innerHTML = '';
  sanCaja($('#santoFichaRes'), nombre, s, true);
  sanFicha.showModal(); san.abierta = performance.now(); sanEspera($('#santoFichaRes'));
}

/* El nombre no está en la lista */
function sanNoEsta(caja, nombre) {
  const c = elx('div', 'santos-r'), h = elx('h3', null, 'Ese nombre no está en nuestra lista'); h.tabIndex = -1;
  const g = elx('a', 'btn', 'Buscarlo en Google'); g.target = '_blank'; g.rel = 'noopener noreferrer';
  g.href = 'https://www.google.com/search?q=' + encodeURIComponent(`cuándo es el santo de ${nombre}`);
  g.addEventListener('click', ev => { if (navigator.onLine === false) { ev.preventDefault(); msg('Ahora no hay conexión. Puedes poner tú la fecha.', true); } });
  c.append(h, elx('p', null, 'Puede que tenga su día y no lo tengamos aquí. Si no tiene santo propio, se suele celebrar el 1 de noviembre, Todos los Santos.'),
    sanBoton('Poner yo la fecha', 'btn primary', () => abrirFormEvento(null, null, { nombre: nombre.slice(0, 40) })),
    sanBoton('Usar el 1 de noviembre', 'btn', () => sanGuardar(normalizarEvento({ tipo: 'santo', nombre: nombre.slice(0, 40), fecha: '11-01' }))),
    elx('p', 'note', 'Al buscarlo en Google sales de la app y se envía el nombre. Lo que salga no lo hemos revisado.'), g);
  caja.append(c); return h;
}

/* Guardar, y decir que está guardado en la misma hoja desde la que se ha tocado */
function sanGuardar(e) {
  const r = anadirEventos([e]), guardada = misEventos().find(o => claveEvento(o) === claveEvento(e));
  if (!guardada) { msg('No se ha podido guardar en este móvil.', true); return; }
  if (r.anadidos) contar('santo-guardado');
  repintarDia(); pintarAccesoEventos();
  const enFicha = sanFicha.open, h = $(enFicha ? '#santoFichaT' : '#santosT'), caja = $(enFicha ? '#santoFichaRes' : '#santosRes');
  san.hecho = true; clearTimeout(san.avisa); $('#santosDice').textContent = '';
  if (!enFicha) $('#santosCampo').classList.add('hidden');
  h.textContent = r.anadidos ? 'Guardado' : 'Ya lo tenías guardado'; caja.innerHTML = '';
  const c = elx('div', 'santos-r');
  c.append(elx('h3', null, tituloEvento(guardada)), elx('p', 'santos-d', guardada.movil ? sanDia(guardada) : diaMes(guardada.fecha)),
    elx('p', null, 'Lo tienes en «Mis eventos». Ese día lo verás en la app, con un botón para felicitar. La app no te avisa.'),
    sanBoton('Listo', 'btn primary', sanSalir),
    ...sanCalendario(guardada), sanBoton('Cambiar el nombre', 'btn', () => abrirFormEvento(guardada)));
  caja.append(c); h.focus(); sanEspera(caja);
}

$('#verSantos').addEventListener('click', abrirSantos);
$('#santosQ').addEventListener('input', sanPintar);
$('#santosQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });   // esconde el teclado y deja ver el resultado
$('#santosX').addEventListener('click', () => sanDlg.close());
$('#santoFichaX').addEventListener('click', () => sanFicha.close());
sanDlg.addEventListener('click', e => { if (e.target === sanDlg) sanDlg.close(); });
sanFicha.addEventListener('click', e => { if (e.target === sanFicha && performance.now() - san.abierta > 500) sanFicha.close(); });   // el segundo toque de un doble toque puede caer fuera
sanFicha.addEventListener('close', async () => { if (san.hecho) { await sanCerrar(sanFicha); await sanCerrar(sanDlg); } });   // guardado: no se vuelve a la lista
/* Al guardar desde el formulario se vuelve a «Más»; si se cierra sin guardar, el buscador sigue donde estaba */
evDlg.addEventListener('close', async () => { if (sanDlg.open && fe.hecho) { await sanCerrar(evDlg); await sanSalir(); msg(fe.dice); } });
