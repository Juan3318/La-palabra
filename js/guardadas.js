/* Guardadas: la palabra del día (con su meditación) o una lectura que te ha tocado, para volver a ella.
   Se guarda el texto completo, así se puede releer aunque ese mes ya no esté cargado.
   Solo en este móvil (localStorage «pl-guardadas»), y entra en la copia de seguridad. */

const guardadas = () => guardado('pl-guardadas', []);
const estaGuardada = id => guardadas().some(g => g.id === id);
const ICONO_GUARDAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.5L5 21V4.5a1 1 0 0 1 1-1z"/></svg>';

// Al final de Orar lo dice el propio botón; un aviso quedaría debajo de esa pantalla (T142)
const avisoGuardada = (t, b) => { if (b.closest('#orar')) $('#ovLive').textContent = t; else msgJunto(t, b); };
function alternarGuardada(item, b) {
  const l = guardadas(), i = l.findIndex(g => g.id === item.id);
  if (i >= 0) { l.splice(i, 1); avisoGuardada('Quitada de Guardadas.', b); }
  else { contar('guardar'); l.unshift({ ...item, t: new Date().toISOString() }); avisoGuardada('Guardada. La tienes en «Guardadas».', b); }
  guardar('pl-guardadas', l);
  pintarBotonesGuardar(); pintarAccesoGuardadas();
}

/* Botón de marcador: relleno cuando está guardada. hazItem() se llama al tocarlo, con los datos de ese momento */
function botonGuardar(id, hazItem, etiqueta, conTexto = false) {
  const b = elx('button', 'guardar' + (conTexto ? ' con-texto' : '')); b.type = 'button';
  b.dataset.gid = id; b.dataset.etq = etiqueta;
  b.innerHTML = ICONO_GUARDAR + (conTexto ? '<span></span>' : '');
  b.addEventListener('click', e => { e.stopPropagation(); const it = hazItem(); if (it) alternarGuardada(it, b); });
  pintarBoton(b);
  return b;
}
function pintarBoton(b) {
  const si = estaGuardada(b.dataset.gid);
  b.setAttribute('aria-pressed', si);
  b.setAttribute('aria-label', si ? `Quitar ${b.dataset.etq} de Guardadas` : `Guardar ${b.dataset.etq}`);
  const s = b.querySelector('span'); if (s) s.textContent = si ? 'La tienes en «Guardadas»' : 'Guardar esta palabra';
}
const pintarBotonesGuardar = () => document.querySelectorAll('button.guardar').forEach(pintarBoton);

/* Qué se guarda de cada cosa */
function itemPalabra(iso, solo = soloEvangelio()) {
  const day = allDays().find(d => d.date === iso); if (!day) return null;
  const m = meditacionDe(iso, day.masses[state.mass] || day.masses[0]), med = solo ? { ...m, ia: false } : m;
  return { id: 'p:' + iso, tipo: 'palabra', iso, titulo: 'Palabra del día', frase: med.frase, cita: med.cita || '',
    texto: med.ia ? med.meditacion : [], pregunta: med.ia ? med.pregunta : '', oracion: med.ia ? med.oracion : '' };
}
function itemLectura(iso, s) {
  const texto = s.kind === 'prose' ? s.body.slice() : s.body.map(st => st.join('\n'));
  return { id: `l:${iso}:${s.name}`, tipo: 'lectura', iso, titulo: s.name, frase: s.title || '', cita: s.ref || '',
    antifona: s.antiphon || '', texto };
}

/* En la portada: el marcador en «Palabra del día» y el acceso a Guardadas cuando hay alguna */
function pintarAccesoGuardadas() {
  const n = guardadas().length;
  const pal = $('#palT').closest('section');
  let b = $('#palGuardar');
  if (!b) {
    b = botonGuardar('p:' + state.date, () => itemPalabra(state.date), 'la palabra del día'); b.id = 'palGuardar';
    pal.classList.add('con-guardar'); pal.prepend(b);
  }
  b.dataset.gid = 'p:' + state.date; pintarBoton(b);
  let a = $('#verGuardadasHome');
  if (!a) { a = elx('button', 'link ver-guardadas'); a.id = 'verGuardadasHome'; a.addEventListener('click', abrirGuardadas); $('#leerBtn').after(a); }
  a.textContent = `Tus guardadas · ${n} ›`; a.hidden = !n;
  const m = $('#verGuardadas'); if (m) { m.querySelector('small').textContent = n ? (n === 1 ? '1 guardada' : `${n} guardadas`) : 'Aún no has guardado nada'; }
}

/* La hoja de Guardadas: de la más reciente a la más antigua; cada una se despliega para releerla */
// Encima del calendario, sin cerrarlo: «atrás» vuelve a él (Juan, 23 dic).
// `id`: la guardada desde la que se fue a un día; al volver con «atrás» se queda en ella (T136)
async function abrirGuardadas(id) {
  msg('');   // el aviso de haber guardado ya no hace falta
  pintarListaGuardadas();
  $('#guardadas').showModal();
  const li = typeof id === 'string' && [...$('#guardList').children].find(x => x.dataset.id === id);
  if (li) { li.scrollIntoView({ block: 'center' }); const ir = li.querySelector('.gd-ir'); if (ir) ir.focus({ preventScroll: true }); }
}
function pintarListaGuardadas() {
  const ul = $('#guardList'); ul.innerHTML = '';
  const l = guardadas();
  $('#guardVacio').hidden = !!l.length;
  l.forEach(g => {
    const li = elx('li', 'gd'); li.dataset.id = g.id;
    const cab = elx('p', 'gd-k', `${g.titulo} · ${longDate(g.iso)}`);
    const det = elx('details');
    const sum = elx('summary');
    if (g.frase) sum.append(elx('span', 'gd-frase', g.tipo === 'palabra' ? `«${g.frase}»` : g.frase));
    if (g.cita) sum.append(elx('small', null, g.cita));
    det.append(sum);
    const cuerpo = elx('div', 'gd-texto');
    if (g.antifona) cuerpo.append(elx('p', 'ant', 'R. ' + g.antifona));
    (g.texto || []).forEach(p => cuerpo.append(elx('p', null, p)));
    if (g.pregunta) cuerpo.append(elx('p', 'gd-preg', g.pregunta));
    if (g.oracion) cuerpo.append(elx('p', 'gd-or', g.oracion));
    if (!cuerpo.childNodes.length) cuerpo.append(elx('p', 'note', 'Aquí guardaste solo la frase.'));
    // Solo la meditación se guarda con texto en «palabra»: si lo hay, está hecha con ayuda de IA, también en las de antes (T132)
    if (g.tipo === 'palabra' && (g.texto || []).length) {
      const ia = elx('button', 'link gd-ia', 'Hecho con ayuda de inteligencia artificial. Saber más'); ia.type = 'button';
      ia.addEventListener('click', abrirUsoIA); cuerpo.append(ia);
    }
    det.append(cuerpo);
    const acc = elx('div', 'gd-acc');
    if (hasDay(g.iso)) { const ir = elx('button', 'link gd-ir', 'Ir a ese día ›'); ir.addEventListener('click', () => goDay(g.iso, { volver: { gd: g.id, cal: more.open } })); acc.append(ir); }
    const q = elx('button', 'link gd-quitar', 'Quitar'); q.setAttribute('aria-label', `Quitar de Guardadas: ${g.titulo} del ${longDate(g.iso)}`);
    q.addEventListener('click', () => { guardar('pl-guardadas', guardadas().filter(x => x.id !== g.id)); pintarListaGuardadas(); pintarBotonesGuardar(); pintarAccesoGuardadas(); });
    acc.append(q);
    li.append(cab, det, acc); ul.append(li);
  });
}

$('#guardX').addEventListener('click', () => $('#guardadas').close());
$('#guardadas').addEventListener('click', e => { if (e.target === $('#guardadas')) $('#guardadas').close(); });
$('#verGuardadas').addEventListener('click', abrirGuardadas);
