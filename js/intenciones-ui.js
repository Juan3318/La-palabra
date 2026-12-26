/* intenciones-ui.js — Pantallas de «Mis intenciones»: la fila del bloque «Orar», la hoja con
   «Pido por» y «Doy gracias por», «Rezar por ellos» y la animación de gratitud que se usa en toda la app.
   Es para rezar a solas: desde aquí no se avisa a nadie. Lo de rezar con los demás está en La capilla.
   Diseño: docs/superpowers/specs/2026-12-26-mis-intenciones-design.md
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const ICONO_INTENCIONES = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

/* Fila del bloque «Orar» de la portada */
function filaIntenciones() {
  const b = elx('button', 'orar-intenciones');
  const ic = elx('span', 'orar-rosario-i'); ic.innerHTML = ICONO_INTENCIONES;
  const tx = elx('span'); tx.append(elx('b', null, 'Mis intenciones'), elx('small', null, pidoPor().length || doyGracias().length ? `Pides por ${pidoPor().length} · Das gracias por ${doyGracias().length}` : 'Apunta por quién quieres rezar'));
  b.append(ic, tx, elx('span', 'orar-rosario-flecha', '›'));
  b.firstChild.setAttribute('aria-hidden', 'true'); b.lastChild.setAttribute('aria-hidden', 'true');
  b.addEventListener('click', abrirIntenciones);
  return b;
}

/* Gratitud: brillo, «Gracias, Señor» y chispas doradas que suben (sin chispas si se pide menos movimiento) */
const menosMovimiento = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function animarGracias(el) {
  if (!el || el.classList.contains('brilla')) return;
  el.classList.add('brilla');
  const txt = elx('span', 'gracias-txt', 'Gracias, Señor'); txt.setAttribute('aria-hidden', 'true'); el.append(txt);
  if (!menosMovimiento()) {
    for (let k = 0; k < 6; k++) {
      const c = elx('span', 'chispa'); c.setAttribute('aria-hidden', 'true');
      c.style.left = (25 + k * 11) + '%'; c.style.setProperty('--dx', ((k % 3) - 1) * 8 + 'px'); c.style.animationDelay = (k * 0.06) + 's';
      el.append(c);
    }
  }
  try { navigator.vibrate?.([15, 60, 15]); } catch {}
  setTimeout(() => { el.classList.remove('brilla'); el.querySelectorAll('.gracias-txt,.chispa').forEach(x => x.remove()); }, 1800);
}

/* ---------- la lista ---------- */
const inDlg = $('#intenciones'), in1Dlg = $('#intencion');
function pintarIntenciones(recien) {
  const pido = pidoPor(), agr = doyGracias().sort((a, b) => b.g.localeCompare(a.g));
  $('#inPido').replaceChildren(...pido.map(i => filaIntencion(i, i.m)));
  $('#inGracias').replaceChildren(...agr.map(i => {
    const li = filaIntencion(i, (i.m ? i.m + ' · ' : '') + 'desde el ' + Number(i.g.slice(8)) + ' de ' + MESES[Number(i.g.slice(5, 7)) - 1]);
    if (recien && claveIntencion(i) === recien) requestAnimationFrame(() => { li.scrollIntoView({ block: 'nearest' }); animarGracias(li); });
    return li;
  }));
  $('#inRezar').textContent = pido.length === 1 ? 'Rezar ahora' : 'Rezar por ellos';
  $('#inLlena').hidden = !pido.length; $('#inGraciasBloque').hidden = !agr.length;
  // Sin nada por lo que pedir, la pregunta está a la vista: no hay que buscar dónde se añade
  $('#inVacia').replaceChildren(...(pido.length ? [] : [formIntencion({ boton: 'Añadir', alGuardar: anadida })]));
}
// Cada fila es un solo botón: todo lo que se puede hacer con ella está dentro
function filaIntencion(i, detalle) {
  const li = elx('li'), b = elx('button', 'in-fila'), tx = elx('span', 'in-tx'), fl = elx('span', 'in-flecha', '›');
  b.type = 'button'; tx.append(elx('b', null, i.n)); if (detalle) tx.append(' ', elx('small', null, detalle));
  fl.setAttribute('aria-hidden', 'true'); b.append(tx, fl);
  b.addEventListener('click', () => abrirIntencion(i));
  li.append(b); return li;
}
// Lo que acaba de pasar, con «Deshacer» si se puede. Se queda hasta el siguiente cambio: no hay que darse prisa
function decirIntencion(texto, antes) {
  const e = $('#inEstado'); e.replaceChildren(); if (!texto) return;
  e.append(elx('span', null, texto));
  if (antes) {
    const b = elx('button', 'in-deshacer', 'Deshacer'); b.type = 'button';
    b.addEventListener('click', () => { guardarIntenciones(antes); pintarIntenciones(); decirIntencion('Vuelve a estar como antes.'); alaLista(); });
    e.append(b);
  }
}
const alaLista = () => $('#inT').focus({ preventScroll: true });
function abrirIntenciones() { decirIntencion(''); pintarIntenciones(); inDlg.showModal(); inDlg.scrollTop = 0; }
function anadida(n) { pintarIntenciones(); decirIntencion(`«${n}» ya está en tus intenciones.`); inDlg.scrollTop = 0; alaLista(); }

/* ---------- añadir, cambiar, dar gracias y quitar ---------- */
function abrirHoja1(titulo, nodos) {
  $('#in1T').textContent = titulo; $('#in1C').replaceChildren(...nodos);
  if (!in1Dlg.open) in1Dlg.showModal();
  in1Dlg.scrollTop = 0; $('#in1T').focus({ preventScroll: true });
}
function abrirAnadir() { abrirHoja1('Añadir', [formIntencion({ motivo: true, boton: 'Guardar', alGuardar: n => { in1Dlg.close(); anadida(n); } })]); }
function abrirCambiar(i) {
  abrirHoja1('Cambiar', [formIntencion({ motivo: true, boton: 'Guardar', de: i, alGuardar: () => { in1Dlg.close(); pintarIntenciones(); decirIntencion('Cambio guardado.'); inDlg.scrollTop = 0; alaLista(); } })]);
}
function abrirIntencion(i) {
  const clave = claveIntencion(i), nodos = [];
  const boton = (texto, clase, f) => { const b = elx('button', 'btn in-ancho ' + clase, texto); b.type = 'button'; b.addEventListener('click', f); nodos.push(b); };
  if (i.m) nodos.push(elx('p', 'sh-sub', i.m));
  if (!i.g) {
    boton('Dar gracias', 'in-dar', () => {
      const antes = misIntenciones(); if (!agradecerIntencion(clave)) return;
      contar('intencion-gracias'); in1Dlg.close(); pintarIntenciones(clave);
      decirIntencion(`«${i.n}» está ahora en «Doy gracias por».`, antes); alaLista();
    });
    nodos.push(elx('p', 'note in-centro', 'Cuando se cumpla, o cuando quieras agradecer.'));
    boton('Cambiar', '', () => abrirCambiar(i));
  }
  boton(i.g ? 'Quitar de «Doy gracias por»' : 'Quitar de mis intenciones', 'in-quitar', () => {
    const antes = misIntenciones(); quitarIntencion(clave, !!i.g);
    in1Dlg.close(); pintarIntenciones(); decirIntencion(`Has quitado «${i.n}».`, antes); inDlg.scrollTop = 0; alaLista();
  });
  abrirHoja1(i.n, nodos);
}
// Una sola pregunta. `motivo`: con el segundo campo, opcional; `de`: la que se está cambiando
function formIntencion({ motivo = false, boton, de = null, alGuardar }) {
  const f = elx('form', 'in-add'); f.id = 'inForm'; f.noValidate = true;
  const campo = (id, rotulo, max, ejemplo, valor) => {
    const l = elx('label', null, rotulo), c = elx('input'); l.htmlFor = c.id = id;
    c.maxLength = max; c.autocomplete = 'off'; c.placeholder = ejemplo; c.value = valor; return [l, c];
  };
  const [ln, n] = campo('inN', '¿Por quién o por qué quieres rezar?', 40, 'Mamá, el trabajo de Luis…', de ? de.n : '');
  const nota = elx('p', 'note in-centro'); nota.setAttribute('role', 'status');
  f.append(ln, n);
  if (!de) nombresFamilia(f, n, nota);
  let m = null;
  if (motivo) { const [lm, cm] = campo('inM', 'Motivo, si quieres', 60, 'Por ejemplo: la operación', de ? de.m : ''); m = cm; f.append(lm, m); }
  const b = elx('button', 'btn primary in-ancho', boton); b.type = 'submit';
  f.append(b, nota);
  f.addEventListener('submit', e => {
    e.preventDefault();
    const nn = n.value.trim(), mm = m ? m.value : '';
    if (!nn) { msg('Escribe por quién o por qué quieres rezar.', true); n.focus(); return; }
    if (de ? !cambiarIntencion(claveIntencion(de), nn, mm) : !anadirIntencion(nn, mm)) { msg('Ya la tienes en la lista.', true); return; }
    if (!de) contar('intencion-nueva');
    msg(''); alGuardar(nn);
  });
  return f;
}

/* Los nombres de la familia, para no tener que escribirlos. Solo para quien ya está en La capilla y con conexión;
   a los demás no se les dice nada. Es un atajo: se rellena el campo y nada más, a esa persona no le llega nada. */
const IN_NOMBRES = 6;   // los que se ven de entrada; el resto, con «Ver más»
function nombresFamilia(f, n, nota) {
  if (typeof capillaActiva !== 'function' || !capillaActiva() || localStorage.getItem('pl-capilla-estado') !== 'miembro') return;
  const hueco = elx('div'); f.append(hueco);
  api('/api/familia').then(r => {
    if (r.estado !== 200 || !Array.isArray(r.datos) || !r.datos.length) return;
    const nombres = [...new Set(r.datos.map(x => String(x.nombre || '').trim().slice(0, 40)).filter(Boolean))];
    const p = elx('p', 'in-o', 'O toca un nombre de la familia'), g = elx('div', 'in-nombres'); p.id = 'inO';
    g.setAttribute('role', 'group'); g.setAttribute('aria-labelledby', 'inO');
    const botones = nombres.map((x, k) => {
      const b = elx('button', null, x); b.type = 'button'; b.hidden = k >= IN_NOMBRES && nombres.length > IN_NOMBRES + 1;
      b.addEventListener('click', () => { n.value = n.value.trim() === x ? '' : x; marcar(); });
      return b;
    });
    const marcar = () => {
      const v = n.value.trim(), es = nombres.includes(v);
      botones.forEach((b, k) => b.setAttribute('aria-pressed', String(nombres[k] === v)));
      const t = es ? `Se queda en este móvil. ${v} no recibe nada.` : ''; if (nota.textContent !== t) nota.textContent = t;
    };
    g.append(...botones);
    if (botones.some(b => b.hidden)) {
      const mas = elx('button', 'in-vermas', 'Ver más'); mas.type = 'button';
      mas.addEventListener('click', () => { const primero = botones.find(b => b.hidden); botones.forEach(b => { b.hidden = false; }); mas.remove(); primero.focus({ preventScroll: true }); });
      g.append(mas);
    }
    n.addEventListener('input', marcar); marcar(); hueco.append(p, g);
  }).catch(() => {});
}

/* ---------- «Rezar por ellos»: una intención cada vez, con principio y fin ----------
   Usa la pantalla de «Orar» con las escenas de «A solas con Él» (js/a-solas.js). Ni se guarda ni se cuenta. */
async function rezarIntenciones() {
  const lista = pidoPor(); if (!lista.length) return;
  // La hoja se cierra y la oración ocupa su paso del historial: «atrás» lleva a Hoy
  const mia = history.state && history.state.hoja === 'intenciones';
  delete inDlg.dataset.paso; inDlg.close();
  pararVoz(); clearInterval(orar.tick); clearInterval(orar.sil); $('#ovLive').textContent = '';
  abrirCapa();
  orar.volver = '#orarHome .orar-intenciones'; orar.alCerrar = rezarAlCerrar;
  const ov = $('#orar'); ov.classList.add('solas'); ov.setAttribute('aria-label', 'Rezar por mis intenciones');
  try { history[mia ? 'replaceState' : 'pushState']({ orar: 1 }, ''); } catch {}
  rezarUna(lista, 0);
  let luz = null; try { luz = await navigator.wakeLock?.request('screen'); } catch {}   // que la pantalla no se apague
  if (luz) { if (orar.alCerrar === rezarAlCerrar) orar.lock = luz; else luz.release().catch(() => {}); }
}
function rezarAlCerrar() {
  const ov = $('#orar'); ov.classList.remove('solas'); ov.setAttribute('aria-label', 'Orar');
  $('#ovC').replaceChildren(); const pie = $('#asPie'); if (pie) pie.remove();
}
const inLlama = () => { const s = elx('div', 'in-llama'); s.setAttribute('aria-hidden', 'true'); return s; };
function rezarUna(lista, k) {
  if (k >= lista.length) {
    solasEscena('in-rezo', [inLlama(), solasTitulo('En tus manos, Señor.', 'ov-big'), elx('p', 'ov-suave', 'Él cuida de todo lo que le confías.')],
      [solasBtn('Volver a mi día, en paz', solasSinPrisa(() => cerrarOrar()), true)]);
    return;
  }
  const i = lista[k], h = elx('h2', 'in-pido', 'Señor, te pido por ');
  h.dataset.foco = ''; h.append(elx('b', null, i.n.replace(/^por\s+(?=\S)/i, '')));   // quien escribió «Por la abuela» no lee «por Por»
  solasEscena('in-rezo', [lista.length > 1 ? elx('p', 'in-paso', `${k + 1} de ${lista.length}`) : null, inLlama(), h, i.m ? elx('p', 'in-motivo', i.m) : null],
    [solasBtn(k + 1 < lista.length ? 'Amén · Siguiente' : 'Amén', solasSinPrisa(() => rezarUna(lista, k + 1)), true)]);
}

$('#inX').addEventListener('click', () => inDlg.close());
$('#in1X').addEventListener('click', () => in1Dlg.close());
$('#inMas').addEventListener('click', abrirAnadir);
$('#inRezar').addEventListener('click', rezarIntenciones);
inDlg.addEventListener('close', () => { msg(''); if (typeof repintarDia === 'function') repintarDia(); });
in1Dlg.addEventListener('close', () => msg(''));
