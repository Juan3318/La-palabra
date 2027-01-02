/* intenciones-ui.js — Pantallas de «Mis intenciones»: la fila del bloque «Orar», la hoja con
   «Pido por» y «Doy gracias por», «Rezar ahora» y la animación de gratitud que se usa en toda la app.
   Es para rezar a solas: desde aquí no se avisa a nadie. Lo de rezar con los demás está en La capilla.
   Diseño: docs/superpowers/specs/2026-12-26-mis-intenciones-design.md
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const ICONO_INTENCIONES = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

/* Fila del bloque «Orar» de la portada */
function filaIntenciones() {
  const b = elx('button', 'orar-intenciones');
  const ic = elx('span', 'orar-rosario-i'); ic.innerHTML = ICONO_INTENCIONES;
  const tx = elx('span'); tx.append(elx('b', null, 'Mis intenciones'), elx('small', null, [pidoPor().length ? `Pides por ${pidoPor().length}` : '', doyGracias().length ? `Das gracias por ${doyGracias().length}` : ''].filter(Boolean).join(' · ') || 'Lo que pides y lo que agradeces'));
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

/* ---------- lo que está a medias ----------
   Lo escrito sin guardar no se pierde al salir ni al cerrar la app (Juan, 30 dic 2026): queda solo en este móvil, siete días
   como mucho, y se quita al guardar, al borrarlo o al quitar la intención. No entra en la copia de seguridad.
   «nueva» es la que se está escribiendo; «rezo», la que se escribe en «Rezo por», dentro de Orar; las que se están cambiando llevan «pido:» o «gracias:» y la frase guardada. */
const IN_BORRADOR = 'pl-intencion-borrador', IN_BORRADOR_DIAS = 7;
const inClave = i => i ? (i.g ? 'gracias:' : 'pido:') + claveIntencion(i) : 'nueva';
const inTexto = i => i ? i.n + (i.m ? ', ' + i.m : '') : '';   // las de antes llevaban el motivo aparte: se juntan
function inBorradores() {
  const x = guardado(IN_BORRADOR, {});
  return Object.fromEntries(Object.entries(x && typeof x === 'object' && !Array.isArray(x) ? x : {}).filter(([, b]) =>
    b && typeof b.texto === 'string' && b.texto.trim() && Date.now() - b.cuando < IN_BORRADOR_DIAS * 864e5)
    .map(([k, b]) => [k, { ...b, cuando: Math.min(b.cuando, Date.now()) }]));   // con el reloj adelantado no dura más
}
function inApuntar(clave, b) {   // sin nada que recordar, se quita
  const x = inBorradores(); if (b) x[clave] = b; else delete x[clave];
  if (Object.keys(x).length) guardar(IN_BORRADOR, x); else try { localStorage.removeItem(IN_BORRADOR); } catch {}
}

// Al quitar una intención se va lo que tenía a medias. Devuelve cómo recuperarlo, para «Deshacer»
function inSoltar(i) {
  const k = inClave(i), b = inBorradores()[k]; inApuntar(k, null);
  return () => { if (b) inApuntar(k, b); };
}
// Al dar gracias, lo que tenía a medias va con ella. Al deshacer vuelve lo último que se haya escrito, no lo de antes
function inPasar(de, a) {
  const kd = inClave(de), ka = inClave(a), x = inBorradores(), suyo = x[kd], otro = x[ka], va = suyo || otro;
  inApuntar(kd, null); if (va) inApuntar(ka, va);
  return () => {
    const y = inBorradores()[ka], igual = JSON.stringify(y) === JSON.stringify(va);
    inApuntar(ka, otro); inApuntar(kd, igual ? suyo : y);
  };
}
// Lo que ya no tiene intención (se quitó, o se borró sola al mes) no se queda guardado
function inLimpiar() {
  if (!guardado(IN_BORRADOR, null)) return;
  const hay = misIntenciones().map(inClave); inApuntar('', null);
  for (const k of Object.keys(inBorradores())) if (k !== 'nueva' && k !== 'rezo' && !hay.includes(k)) inApuntar(k, null);
}

/* ---------- la hoja: escribir, y debajo las dos listas ---------- */
const inDlg = $('#intenciones'), in1Dlg = $('#intencion');
const agradecidas = () => doyGracias().sort((a, b) => b.g.localeCompare(a.g));
function pintarIntenciones(recien) {
  const pido = pidoPor(), agr = agradecidas();
  $('#inPido').replaceChildren(...pido.map(i => filaIntencion(i, i.m)));
  $('#inGracias').replaceChildren(...agr.map(i => {
    const li = filaIntencion(i, (i.m ? i.m + ' · ' : '') + 'desde el ' + Number(i.g.slice(8)) + ' de ' + MESES[Number(i.g.slice(5, 7)) - 1]);
    if (recien && claveIntencion(i) === recien) requestAnimationFrame(() => { li.scrollIntoView({ block: 'nearest' }); animarGracias(li); });
    return li;
  }));
  $('#inPidoBloque').hidden = !pido.length; $('#inGraciasBloque').hidden = !agr.length; $('#inRezar').hidden = !pido.length && !agr.length;
}
// Cada fila es un solo botón: todo lo que se puede hacer con ella está dentro
function filaIntencion(i, detalle) {
  const li = elx('li'), b = elx('button', 'in-fila'), tx = elx('span', 'in-tx'), fl = elx('span', 'in-flecha', '›');
  b.type = 'button'; tx.append(elx('b', null, i.n)); if (detalle) tx.append(' ', elx('small', null, detalle));
  if (inBorradores()[inClave(i)]) tx.append(' ', elx('small', 'in-pendiente', 'Cambio sin guardar'));   // si se cerró la app a mitad, que no lo dé por perdido
  fl.setAttribute('aria-hidden', 'true'); b.append(tx, fl);
  b.addEventListener('click', () => abrirIntencion(i));
  li.append(b); return li;
}
function repintarFilas() {
  const filas = () => [...inDlg.querySelectorAll('.in-fila')], k = filas().indexOf(document.activeElement);
  pintarIntenciones(); filas()[k]?.focus({ preventScroll: true });
}
// Al citarla en un aviso, una frase larga se recorta por una palabra: que no tape la lista
function inCorta(n) {
  const l = Array.from(n); if (l.length <= 44) return n;   // por letras enteras: un emoji no se parte
  const c = l.slice(0, 41).join(''), entera = c.replace(/\s+\S*$/, '');
  return (entera.length > 20 ? entera : c.trimEnd()) + '…';
}
// Lo que acaba de pasar, con «Deshacer» si se puede. Se queda hasta el siguiente cambio: no hay que darse prisa
function decirIntencion(texto, antes, alDeshacer) {
  const e = $('#inEstado'); e.replaceChildren(); if (!texto) return;
  e.append(elx('span', null, texto));
  if (antes) {
    const b = elx('button', 'in-deshacer', 'Deshacer'); b.type = 'button';
    b.addEventListener('click', () => { guardarIntenciones(antes); if (alDeshacer) alDeshacer(); pintarIntenciones(); decirIntencion('Vuelve a estar como antes.'); alaLista(); });
    e.append(b);
  }
}
const alaLista = () => $('#inT').focus({ preventScroll: true });
function abrirIntenciones() {
  decirIntencion(''); pintarIntenciones();
  $('#inEscribir').replaceChildren(formIntencion({ id: 'inN', alGuardar: (clave, gracias) => {
    pintarIntenciones(gracias ? clave : ''); decirIntencion(gracias ? 'Guardada en «Doy gracias por».' : 'Guardada en «Pido por».');
    if (!gracias) inDlg.scrollTop = 0; alaLista();
  } }));
  inDlg.showModal(); inDlg.scrollTop = 0;
}

/* ---------- una intención: agradecerla, cambiarla o quitarla ---------- */
function abrirHoja1(titulo, nodos) {
  $('#in1T').textContent = titulo; $('#in1C').replaceChildren(...nodos);
  if (!in1Dlg.open) in1Dlg.showModal();
  in1Dlg.scrollTop = 0; $('#in1T').focus({ preventScroll: true });
}
const rotuloDe = i => i.g ? 'Doy gracias por' : 'Pido por';
let inCambiando = null;   // la que se está cambiando: si se sale sin guardar, se dice
function abrirIntencion(i) {
  inCambiando = null;
  const clave = claveIntencion(i), nodos = [elx('p', 'in-frase', i.n)], medias = inBorradores()[inClave(i)];
  const boton = (texto, clase, f) => { const b = elx('button', 'btn in-ancho ' + clase, texto); b.type = 'button'; b.addEventListener('click', f); nodos.push(b); };
  if (i.m) nodos.push(elx('p', 'sh-sub', i.m));
  if (medias) nodos.push(elx('p', 'note in-sigue', 'El cambio que estabas escribiendo sigue aquí, sin guardar.'));
  const cambiar = () => boton(medias ? 'Seguir con el cambio' : 'Cambiar', '', () => { inCambiando = i; abrirHoja1(rotuloDe(i), [formIntencion({ id: 'in1N', de: i, alGuardar: () => {
    inCambiando = null; in1Dlg.close(); pintarIntenciones(); decirIntencion('Cambio guardado.'); inDlg.scrollTop = 0; alaLista();
  } })]); });
  if (medias) cambiar();   // lo que dejó a medias, lo primero
  if (!i.g) boton('Ahora doy gracias por esto', 'in-dar', () => {
    const antes = misIntenciones(); if (!agradecerIntencion(clave)) return;
    const volver = inPasar(i, { ...i, g: todayISO() });
    contar('intencion-gracias'); in1Dlg.close(); pintarIntenciones(clave);
    decirIntencion('Está ahora en «Doy gracias por».', antes, volver); alaLista();
  });
  if (!medias) cambiar();
  boton('Quitar', 'in-quitar', () => {
    const antes = misIntenciones(); quitarIntencion(clave, !!i.g); const volver = inSoltar(i);
    in1Dlg.close(); pintarIntenciones(); decirIntencion(`Has quitado «${inCorta(i.n)}».`, antes, volver); inDlg.scrollTop = 0; alaLista();
  });
  abrirHoja1(rotuloDe(i), nodos);
}
// «Pido por» o «Doy gracias por», y una frase con sus palabras. `de`: la que se está cambiando (no cambia de lista)
const IN_EJEMPLOS = ['la salud de Pepa, el examen de Luis…', 'el trabajo de Ana, un buen día en familia…'];
function formIntencion({ id, de = null, alGuardar }) {
  const f = elx('form', 'in-add'), t = elx('textarea'), fallo = elx('p', 'in-fallo'); f.noValidate = true;
  const mia = inClave(de), medias = inBorradores()[mia];
  let abierto = performance.now(), hecho = false;
  let gracias = !!(de ? de.g : medias && medias.gracias);
  t.id = id; t.rows = 2; t.maxLength = MAX_INTENCION; t.autocomplete = 'off'; t.setAttribute('autocapitalize', 'none'); t.enterKeyHint = 'done';
  t.value = medias ? medias.texto : inTexto(de);
  const apuntar = () => inApuntar(mia, t.value.trim() && t.value.trim() !== inTexto(de) ? { texto: t.value, gracias, cuando: Date.now() } : null);
  const sigue = elx('p', 'note in-sigue', 'Aquí sigue lo que estabas escribiendo. '), olvidar = elx('button', 'btn link', de ? 'Dejarlo como estaba' : 'Borrarlo');
  olvidar.type = 'button'; sigue.hidden = !medias; sigue.append(olvidar);
  olvidar.addEventListener('click', () => { t.value = inTexto(de); apuntar(); sigue.hidden = true; fallo.textContent = ''; destacar(); t.focus(); });
  fallo.id = id + 'F'; fallo.setAttribute('role', 'alert'); t.setAttribute('aria-describedby', fallo.id);
  const elegir = elx('div', 'in-tipo'); elegir.setAttribute('role', 'group'); elegir.setAttribute('aria-label', 'Pedir o dar gracias');
  const botones = ['Pido por', 'Doy gracias por'].map((x, k) => {
    const b = elx('button', null, x); b.type = 'button'; b.addEventListener('click', () => { gracias = !!k; marcar(); apuntar(); }); return b;
  });
  const marcar = () => {
    botones.forEach((b, k) => b.setAttribute('aria-pressed', String(gracias === !!k)));
    t.placeholder = IN_EJEMPLOS[+gracias]; t.setAttribute('aria-label', gracias ? 'Doy gracias por' : 'Pido por'); fallo.textContent = '';
  };
  elegir.append(...botones); marcar();
  const b = elx('button', 'btn primary in-ancho', 'Guardar'); b.type = 'submit';
  // Un solo botón destacado cada vez: «Guardar» al escribir; si no, «Rezar ahora»
  const destacar = () => b.classList.toggle('primary', !!de || !!t.value.trim() || !misIntenciones().length);
  if (!de) f.append(elegir);
  f.append(sigue, t, fallo, b); destacar();
  t.addEventListener('focus', () => { hecho = false; });
  t.addEventListener('input', () => {
    if (hecho) { t.value = ''; return; }   // ya guardada: el teclado del iPhone puede reponer el texto al soltar la caja
    abierto = -Infinity; if (!t.value.trim()) sigue.hidden = true;
    fallo.textContent = ''; apuntar(); destacar();
  });
  t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } });   // es una frase, no un texto con párrafos
  f.addEventListener('submit', e => {
    e.preventDefault();
    if (medias && performance.now() - abierto < 400) return;   // un doble toque al entrar no guarda lo que estaba a medias; si ya se ha escrito, sí
    const n = fraseIntencion(t.value), g = gracias;
    // El aviso va junto al botón y no tapa lo escrito
    if (!n) { fallo.textContent = g ? 'Escribe por qué das gracias.' : 'Escribe por qué pides.'; t.focus(); return; }
    if (de ? !cambiarIntencion(claveIntencion(de), n, g) : !anadirIntencion(n, g)) { fallo.textContent = 'Ya la tienes en la lista.'; return; }
    if (!de) contar(g ? 'intencion-gracias' : 'intencion-nueva');
    hecho = true; t.value = ''; t.blur(); gracias = false; marcar(); destacar();
    inApuntar(mia, null); sigue.hidden = true;
    alGuardar(claveIntencion({ n, m: '' }), g);
  });
  return f;
}

/* ---------- «Rezar ahora»: una intención cada vez, con principio y fin ----------
   Usa la pantalla de «Orar» con las escenas de «A solas con Él» (js/a-solas.js). Ni se guarda ni se cuenta. */
async function rezarIntenciones() {
  const lista = [...pidoPor(), ...agradecidas()]; if (!lista.length) return;   // primero lo que se pide; después se da gracias
  // La hoja se cierra y la oración ocupa su paso del historial: «atrás» lleva a Hoy
  const mia = history.state && history.state.hoja === 'intenciones';
  delete inDlg.dataset.paso; inDlg.close();
  pararVoz(); clearInterval(orar.tick); clearInterval(orar.sil); $('#ovLive').textContent = '';
  abrirCapa();
  orar.volver = '#orarHome .orar-intenciones'; orar.alCerrar = rezarAlCerrar;
  const ov = $('#orar'); ov.classList.add('solas'); ov.setAttribute('aria-label', 'Rezar por mis intenciones');
  try { history[mia ? 'replaceState' : 'pushState']({ orar: 1 }, ''); } catch {}
  rezarUna(lista, 0);
  pedirLuz();   // que la pantalla no se apague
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
  const i = lista[k], h = elx('h2', 'in-pido', i.g ? 'Señor, te doy gracias por ' : 'Señor, te pido por ');
  h.dataset.foco = ''; h.append(elx('b', null, i.n.replace(/^por\s+(?=\S)/i, '')));   // quien escribió «Por la abuela» no lee «por Por»
  solasEscena('in-rezo', [lista.length > 1 ? elx('p', 'in-paso', `${k + 1} de ${lista.length}`) : null, inLlama(), h, i.m ? elx('p', 'in-motivo', i.m) : null],
    [solasBtn(k + 1 < lista.length ? 'Amén · Siguiente' : 'Amén', solasSinPrisa(() => rezarUna(lista, k + 1)), true)]);
}

// Al abrir la app y al volver a ella (puede quedarse días en segundo plano): lo que ha pasado de siete días o ya no tiene intención.
// Si la hoja está abierta no se toca lo que se está viendo: sigue ahí y se volverá a apuntar si se escribe
inLimpiar();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  inLimpiar(); if (!inDlg.open || in1Dlg.open) return;
  // Que ni la lista ni el aviso anuncien un cambio que ya ha caducado
  repintarFilas(); if (!inDlg.querySelector('.in-pendiente')) $('#inEstado').querySelector('.in-aviso')?.remove();
});

$('#inX').addEventListener('click', () => inDlg.close());
$('#in1X').addEventListener('click', () => in1Dlg.close());
$('#inRezar').addEventListener('click', rezarIntenciones);
inDlg.addEventListener('close', () => { msg(''); if (typeof repintarDia === 'function') repintarDia(); });
in1Dlg.addEventListener('close', () => {
  msg('');
  // Que un cambio sin guardar no se dé por guardado. Si hay un «Deshacer» a la vista, se dice encima y no se quita
  const e = $('#inEstado'), aviso = e.querySelector('.in-aviso'); if (aviso) aviso.remove();
  if (inCambiando && inBorradores()[inClave(inCambiando)]) {
    if (!e.querySelector('.in-deshacer')) e.replaceChildren();
    e.prepend(elx('span', 'in-aviso', `El cambio en «${inCorta(inCambiando.n)}» sigue ahí, sin guardar.`));
  }
  // La lista dice cuál tiene un cambio pendiente. Al repintarla se vuelve a la misma fila, no al principio
  if (inCambiando) repintarFilas();
  inCambiando = null;
});
