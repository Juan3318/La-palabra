/* a-solas.js — «A solas con Él»: un rato privado en La capilla para soltar lo que se lleva dentro, callar y recibir una Palabra.
   Diseño: docs/superpowers/specs/2026-12-25-a-solas-design.md

   REGLA QUE NO SE NEGOCIA: lo escrito no sale nunca de la pantalla. Vive solo en la hoja (#asHoja) mientras se escribe:
   no se guarda en el móvil, ni en el historial, ni en ninguna variable que dure, ni se envía, ni se cuenta. No añadas aquí
   ningún guardar(), localStorage, api() ni contar() que tenga que ver con la opción elegida o con lo escrito.

   Usa la pantalla de «Orar» (#orar, js/orar.js) con sus propias escenas, y las piezas de La capilla (capEl, capLampara…).
   Estreno discreto: solo aparece en los móviles que lo han activado (solasActiva). */
'use strict';

/* ---------- textos: citas cotejadas por Juan. No se cambia ni una letra ---------- */
// clave: [cómo llegas, Palabra, cita, frase que acompaña, otra línea (opcional)]
const SOLAS = {
  cansancio: ['Con cansancio', '«Venid a mí todos los que estáis cansados y agobiados, y yo os aliviaré».', 'Mateo 11, 28', 'No tienes que poder con todo. Descansa un momento en Él.'],
  preocupacion: ['Con preocupación', '«Descargad en él todo vuestro agobio, porque él cuida de vosotros».', '1 Pedro 5, 7', 'Lo que te inquieta también le importa a Él.'],
  tristeza: ['Con tristeza', '«El Señor está cerca de los atribulados».', 'Salmo 34 (33), 19', 'No tienes que disimular. Él se queda a tu lado.'],
  soledad: ['Con soledad', '«Yo estoy con vosotros todos los días, hasta el final de los tiempos».', 'Mateo 28, 20', 'Aunque hoy no lo sientas, Él está contigo.'],
  enfado: ['Con enfado', '«¿Hasta cuándo, Señor, seguirás olvidándome?».', 'Salmo 13 (12), 2', 'Esto también se le puede decir a Dios. El salmo que empieza así termina confiando.'],
  culpa: ['Con culpa', '«Cuando todavía estaba lejos, su padre lo vio y se le conmovieron las entrañas».', 'Lucas 15, 20', 'Él te ve venir de lejos y sale a tu encuentro.', 'Si algo te pesa de verdad, te espera en el sacramento de la Reconciliación.'],
  gratitud: ['Con gratitud', '«Dad gracias al Señor porque es bueno, porque es eterna su misericordia».', 'Salmo 136 (135), 1', 'Díselo con tus palabras. Él se alegra contigo.'],
  paz: ['En paz', '«La paz os dejo, mi paz os doy».', 'Juan 14, 27', 'Quédate en esta paz. Es un regalo suyo.'],
  nose: ['No lo sé', '«El Señor es mi pastor, nada me falta».', 'Salmo 23 (22), 1', 'No hace falta saberlo. Él te conoce.'],
};
const SOLAS_SUBE_MS = 4200;   // lo que tardan las palabras en irse (la animación, en app.css, dura 4 s)

/* ---------- estreno discreto ---------- */
function solasActiva() { return capLeer('pl-solas') === '1'; }
(() => {
  // Con ?solas=1 se activa en este navegador (y con ?solas=0 se quita). La dirección queda limpia.
  const q = new URLSearchParams(location.search), v = q.get('solas');
  if (v !== null) {
    capGuardar('pl-solas', v === '1' ? '1' : null);
    q.delete('solas');
    try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch {}
  }
  // La app instalada en el iPhone no tiene barra de direcciones ni comparte memoria con Safari:
  // allí se activa con cinco toques seguidos en el título «Ajustes». Es solo para quien prueba el estreno.
  let toques = [];
  $('#ajustesT').addEventListener('click', async () => {
    const ahora = performance.now();
    toques = [...toques.filter(t => ahora - t < 4000), ahora];
    if (toques.length < 5) return;
    toques = [];
    const estaba = solasActiva();
    const si = await capConfirmar(estaba ? '¿Quitar «A solas con Él»?' : '¿Probar «A solas con Él»?',
      estaba ? 'Dejará de verse en La capilla de este móvil.' : 'Aparecerá en La capilla, solo en este móvil. Se quita igual que se activa.', estaba ? 'Quitar' : 'Activar');
    if (!si) return;
    capGuardar('pl-solas', estaba ? null : '1');
    if (cap.abierta) pintarCapilla();
    msg(estaba ? 'Quitado. La capilla vuelve a estar como antes.' : 'Activado. Lo verás al abrir La capilla.');
  });
})();

/* ---------- en La capilla ---------- */
// Con cuenta el botón es claro, para no competir con rezar con la familia; sin cuenta es lo único que se puede usar ya.
const solasBoton = claro => capEl('button', { type: 'button', id: 'capSolas', clase: 'cap-solas' + (claro ? ' claro' : ''), on: abrirSolas },
  capEl('span', { clase: 'cap-solas-i', 'aria-hidden': 'true', texto: '🕯️' }),
  capEl('span', {}, capEl('b', { texto: 'A solas con Él' }), ' ', capEl('span', { clase: 'cap-solas-s', texto: 'Cuéntale a Dios lo que llevas dentro. Nadie más lo ve.' })));
// Con cuenta: al final de «Deja aquí lo que traes», debajo de los tres botones de siempre (capilla-entrada.js)
const solasConCuenta = () => [capEl('p', { clase: 'cap-solas-o', texto: 'O si lo prefieres, en privado:' }), solasBoton(true)];
// Sin cuenta, o esperando paso: la misma tarjeta, solo con «A solas con Él», entre la cabecera y lo de siempre (pintarCapilla, capilla.js)
function solasEnVista(vista, nodos) {
  if (!['invitar', 'espera', 'volver', 'instalar', 'rechazado', 'sin-conexion'].includes(vista) && !(vista === 'cargando' && !capConocida())) return nodos;
  if (vista === 'sin-conexion') nodos[1].textContent = 'Sin conexión. Para estar con la familia hace falta internet; «A solas con Él» funciona igual.';
  const tarjeta = capEl('section', { clase: 'cap-traes', 'aria-labelledby': 'capTraesT' },
    capEl('h2', { clase: 'cap-traes-k', id: 'capTraesT', texto: 'Deja aquí lo que traes' }),
    capEl('p', { clase: 'cap-traes-t', texto: '¿Qué quieres poner en manos de Dios?' }), solasBoton(false));
  const conFamilia = ['invitar', 'espera', 'volver', 'instalar'].includes(vista)
    ? [capEl('h2', { clase: 'cap-h2 cap-solas-fam', texto: 'Y si quieres, con la familia' })] : [];
  return [nodos[0], tarjeta, ...conFamilia, ...nodos.slice(1)];
}

/* ---------- abrir y cerrar ---------- */
const solas = { abierta: false, como: 'nose', reloj: 0, pintadoEn: 0, foco: false };
async function abrirSolas() {
  if (solas.abierta) return;
  contar('a-solas');   // solo que se ha abierto: nunca la opción, ni si se escribe, ni si se termina
  solas.abierta = true; solas.como = 'nose';
  pararVoz(); clearInterval(orar.tick); clearInterval(orar.sil); $('#ovLive').textContent = '';
  abrirCapa();
  orar.volver = null; orar.alCerrar = solasAlCerrar;
  $('#orar').classList.add('solas'); $('#orar').setAttribute('aria-label', 'A solas con Él');
  try { history.pushState({ orar: 1 }, ''); } catch {}
  solasLlegar();
  await solasLuz();
}
// Que la pantalla no se apague. El móvil suelta la luz al cambiar de app: se vuelve a pedir al regresar.
async function solasLuz() {
  let l = null; try { l = await navigator.wakeLock?.request('screen'); } catch {}
  if (!l) return;
  if (!solas.abierta) { l.release().catch(() => {}); return; }   // se ha salido mientras se pedía
  const antes = orar.lock; orar.lock = l;
  if (antes) antes.release().catch(() => {});
}
// Borra lo escrito, esté en la hoja o subiendo.
function solasBorrar() {
  const h = $('#asHoja'); if (h) h.value = '';
  document.querySelectorAll('.as-palabras').forEach(e => e.remove());
}
// La llama cerrarOrar (js/orar.js) salga por donde salga: ×, «atrás», Escape o los botones del final.
function solasAlCerrar() {
  clearTimeout(solas.reloj); solasBorrar();
  const ov = $('#orar'); ov.classList.remove('solas', 'as-tapada'); ov.setAttribute('aria-label', 'Orar');
  solasSinTeclado();
  $('#ovC').replaceChildren(); const pie = $('#asPie'); if (pie) pie.remove();
  solas.abierta = false; solas.foco = true;
}
// Al volver a La capilla la entrada se repinta (popstate, capilla.js); después (requestAnimationFrame, como ella), el foco vuelve al botón.
addEventListener('popstate', () => { if (!solas.foco) return; solas.foco = false; requestAnimationFrame(() => { const b = cap.abierta && $('#capSolas'); if (b) b.focus({ preventScroll: true }); }); });

/* ---------- escenas ---------- */
// Cambia lo que se ve y lleva el foco (y el lector de pantalla) al título.
function solasEscena(clase, nodos, pie) {
  clearTimeout(solas.reloj); solasBorrar();
  const c = $('#ovC'), antes = $('#asPie'); if (antes) antes.remove();
  c.className = 'ov-c ' + clase; c.replaceChildren(...nodos.filter(Boolean));
  if (pie) c.after(capEl('div', { id: 'asPie', clase: 'as-pie' }, ...pie));
  solas.pintadoEn = performance.now();
  c.scrollTop = 0; solasSinTeclado();
  const t = c.querySelector('[data-foco]'); t.tabIndex = -1; t.focus({ preventScroll: true });
}
const solasTitulo = (texto, clase = 'ov-preg') => capEl('h2', { clase, texto, 'data-foco': '' });
const solasBtn = (texto, on, primario) => capEl('button', { type: 'button', clase: primario ? 'ov-prim' : 'ov-sec', texto, on });
// Un doble toque sin querer no se salta el silencio ni la Palabra.
const solasSinPrisa = f => () => { if (performance.now() - solas.pintadoEn > 400) f(); };

// 1. ¿Cómo llegas hoy?
function solasLlegar() {
  const elegir = k => () => { solas.como = k; solasHoja(); };
  solasEscena('as-llegar', [
    solasTitulo('¿Cómo llegas hoy?'),
    capEl('p', { clase: 'as-exp', texto: 'Un rato a solas con Dios: le cuentas lo que llevas, te quedas en silencio y recibes una palabra de la Biblia. Nadie más lo ve.' }),
    capEl('div', { clase: 'as-opciones', role: 'group', 'aria-label': 'Cómo llegas hoy' },
      ...Object.entries(SOLAS).map(([k, [nombre]]) => capEl('button', { type: 'button', texto: nombre, on: elegir(k) }))),
    capEl('button', { type: 'button', clase: 'as-silencio', texto: 'Solo quiero estar en silencio', on: () => { solas.como = 'nose'; solasSilencio(); } }),
  ]);
}
// 2. La hoja: sin límite, sin corrector ni autocompletar, y sin nombre, para que el navegador no la recuerde
function solasHoja() {
  const hoja = capEl('textarea', { id: 'asHoja', 'aria-labelledby': 'asHojaT', 'aria-describedby': 'asHojaN', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'sentences', spellcheck: 'false', writingsuggestions: 'false', 'data-gramm': 'false' });
  hoja.addEventListener('focus', solasAlEscribir);
  hoja.addEventListener('blur', () => solasTeclado(250));   // con un respiro, para que el botón no se mueva bajo el dedo
  const titulo = solasTitulo('Cuéntaselo como te salga'); titulo.id = 'asHojaT';
  solasEscena('as-hoja', [titulo, capEl('p', { clase: 'as-exp', id: 'asHojaN', texto: 'Nadie lo va a leer y no se guarda en ningún sitio.' }), hoja],
    [solasBtn('Ponerlo en sus manos', solasEntregar, true), solasBtn('Prefiero decírselo en silencio', solasSilencio)]);
}
// 3a. Las palabras suben y se desvanecen. Van ocultas al lector de pantalla y se quitan de la página al terminar.
function solasEntregar() {
  const h = $('#asHoja'), texto = h ? h.value.trim() : '';
  const palabras = texto ? capEl('p', { clase: 'as-palabras', 'aria-hidden': 'true', texto }) : null;
  solasEscena('as-entrega', [solasTitulo('En tus manos, Señor.', 'ov-big')]);
  if (palabras) $('#ovC').prepend(palabras);
  solas.reloj = setTimeout(solasSilencio, SOLAS_SUBE_MS);
}
// 3b. Silencio, sin reloj ni cuenta de ningún tipo: dura lo que cada uno quiera
function solasSilencio() {
  solasEscena('as-calma', [capLampara(), solasTitulo('Descansa en Él.', 'ov-big'),
    capEl('p', { clase: 'ov-suave', texto: 'Quédate lo que quieras. No hay reloj.' }),
    capEl('div', { clase: 'ov-btns as-btns' }, solasBtn('Recibir una palabra', solasSinPrisa(solasPalabra), true))]);
}
// 4. La Palabra depende solo de la opción tocada; lo escrito ya no existe
function solasPalabra() {
  const [, texto, cita, frase, mas] = SOLAS[solas.como], gracias = ['gratitud', 'paz'].includes(solas.como);
  solasEscena('as-final', [
    capEl('h2', { clase: 'ov-ev as-palabra', texto, 'data-foco': '' }), capEl('p', { clase: 'ov-ref', texto: cita }),
    capEl('p', { clase: 'as-frase', texto: frase }), mas ? capEl('p', { clase: 'as-frase', texto: mas }) : null,
    capEl('div', { clase: 'ov-btns as-btns' },
      solasBtn('Volver a mi día, en paz', solasSinPrisa(solasAMiDia), true),
      solasBtn('Quedarme un poco más', solasSilencio),
      cap.vista === 'miembro' ? solasBtn(gracias ? 'Dar gracias con la familia' : 'Pedir a la familia que rece por mí', () => solasFamilia(gracias ? 'gracias' : 'pide')) : null),
  ]);
}
// A «Hoy»: se deshacen de una vez el paso de esta pantalla y los de La capilla
function solasAMiDia() {
  cerrarOrar(true); solas.foco = false; capSaliendoAHoy = true;
  history.go(-(capNav.n + 2));
  $('#navToday').focus({ preventScroll: true });
}
// Al formulario de siempre, VACÍO: ni lo escrito aquí ni algo que hubiera a medias
async function solasFamilia(estado) {
  const vuelto = new Promise(ok => addEventListener('popstate', ok, { once: true }));
  cerrarOrar(); await vuelto;
  delete capBorradores[estado];
  capIr('pedir', { estado });
}

/* ---------- teclado, cambio de app y cierre ---------- */
// El teclado del iPhone no encoge la página, la tapa. La pantalla no se mueve ni cambia de tamaño: solo se deja libre,
// por abajo, lo que tapa el teclado. Y se hace UNA vez, cuando el teclado se ha asentado: si se recolocara con cada tecla,
// el iPhone y la app se perseguirían y la pantalla parpadearía (le pasó a Juan el 25 dic).
const tecla = { reloj: 0, hueco: 0, desde: 0, subida: false };
function solasTeclado(espera = 150) { clearTimeout(tecla.reloj); if (solas.abierta) tecla.reloj = setTimeout(solasAsentar, espera); }
function solasAsentar() {
  const vv = window.visualViewport, h = $('#asHoja'), ov = $('#orar');
  if (!solas.abierta || !h || !vv) return;
  if (document.activeElement !== h) { solasSinTeclado(); return; }
  if (vv.scale > 1.05) return;   // página ampliada con los dedos: no se toca nada
  const tapa = Math.round(ov.getBoundingClientRect().bottom - vv.offsetTop - vv.height);
  if (tapa < 120) {   // no hay teclado, o aún está subiendo
    const falta = tecla.desde + 800 - performance.now();
    if (falta > 0) solasTeclado(falta); else solasSinTeclado();
    return;
  }
  if (!ov.classList.contains('as-teclado')) ov.classList.add('as-teclado');
  // El hueco solo crece (si asoma la barra de sugerencias, por ejemplo): así no puede haber vaivén
  if (tapa > tecla.hueco) { tecla.hueco = tapa; ov.style.setProperty('--as-hueco', tapa + 'px'); }
  // Si el iPhone había subido la página para enseñar la hoja, se baja, una sola vez
  if (vv.offsetTop > 1 && !tecla.subida) { tecla.subida = true; scrollTo(0, 0); solasTeclado(); }
}
function solasSinTeclado() {
  clearTimeout(tecla.reloj); tecla.hueco = 0; tecla.subida = false;
  $('#orar').classList.remove('as-teclado'); $('#orar').style.removeProperty('--as-hueco');
}
// Al tocar la hoja se recoge el título antes de que suba el teclado: la hoja queda arriba y el iPhone no tiene que mover nada
function solasAlEscribir() {
  if (!matchMedia('(pointer:coarse)').matches) return;   // en un ordenador no hay teclado que tape
  tecla.desde = performance.now(); $('#orar').classList.add('as-teclado'); solasTeclado();
}
if (window.visualViewport) ['resize', 'scroll'].forEach(e => visualViewport.addEventListener(e, () => solasTeclado()));
// Al cambiar de app se tapa la hoja, para que no quede a la vista en la lista de apps abiertas.
document.addEventListener('visibilitychange', () => {
  if (!solas.abierta) return;
  const fuera = document.visibilityState === 'hidden';
  $('#orar').classList.toggle('as-tapada', fuera);
  if (!fuera) solasLuz();
});
addEventListener('pagehide', solasBorrar);   // al cerrar, recargar o ir a otra página
