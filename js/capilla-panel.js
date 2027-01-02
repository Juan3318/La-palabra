/* La capilla · Panel del administrador.
   Solo totales de la familia: nunca qué ha hecho cada persona (regla de Juan, 16 dic 2026).
   Las cifras de personas por debajo de 3 llegan del servidor como 'menos-de-3'. */

/* ---------- fechas: siempre 'AAAA-MM-DD', calculadas en UTC para no depender del huso ---------- */
const pIso = d => d.toISOString().slice(0, 10);
const pFecha = iso => new Date(iso + 'T00:00:00Z');
const pMas = (iso, n) => pIso(new Date(pFecha(iso).getTime() + n * 864e5));
const pDias = (a, b) => Math.round((pFecha(b) - pFecha(a)) / 864e5);
const pHoy = () => { const d = new Date(); return pIso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))); };
const pMeses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const pTri = ['1.er', '2.º', '3.er', '4.º'];
const pDia = (iso, conAño = true) => { const d = pFecha(iso); return `${d.getUTCDate()} de ${pMeses[d.getUTCMonth()]}${conAño ? ' de ' + d.getUTCFullYear() : ''}`; };
const pDiaCorto = iso => pDia(iso, false).replace(/ de (\w{3})\w*/, ' $1');   // «14 dic»
const pMayus = t => t.charAt(0).toUpperCase() + t.slice(1);

// Periodo natural que contiene el día «iso», o el que está «k» periodos antes.
function pPeriodo(tipo, iso, k = 0) {
  const d = pFecha(iso), a = d.getUTCFullYear(), m = d.getUTCMonth();
  if (tipo === 'semana') {
    const lunes = pMas(iso, -((d.getUTCDay() + 6) % 7) - 7 * k);
    return { desde: lunes, hasta: pMas(lunes, 7) };
  }
  const meses = { mes: 1, trimestre: 3, año: 12 }[tipo];
  const ini = Math.floor((a * 12 + m) / meses) * meses - k * meses;
  const f = n => pIso(new Date(Date.UTC(Math.floor(n / 12), n % 12, 1)));
  return { desde: f(ini), hasta: f(ini + meses) };
}
// Nombre del periodo, en minúscula (se pone la mayúscula al principio de la frase).
function pNombre(tipo, { desde, hasta }) {
  const d = pFecha(desde), a = d.getUTCFullYear();
  if (tipo === 'mes') return `${pMeses[d.getUTCMonth()]} de ${a}`;
  if (tipo === 'trimestre') return `${pTri[Math.floor(d.getUTCMonth() / 3)]} trimestre de ${a}`;
  if (tipo === 'año') return String(a);
  const ult = pMas(hasta, -1), mismoAño = pFecha(ult).getUTCFullYear() === a;
  if (tipo === 'semana') return `semana del ${pDia(desde, !mismoAño)} al ${pDia(ult)}`;
  return `del ${pDia(desde, !mismoAño)} al ${pDia(ult)}`;
}
// Con «de» delante: «de noviembre», «del 3.er trimestre».
const pDe = (tipo, r) => (tipo === 'trimestre' ? 'del ' : 'de ') + pNombre(tipo, r);
const pEnCurso = r => r.desde <= pHoy() && pHoy() < r.hasta;

/* ---------- qué ha elegido el administrador ---------- */
const PANEL_OPCIONES = { semana: 12, mes: 24, trimestre: 8, año: 3 };
function pintarCual() {
  const tipo = $('#panelTipo').value, s = $('#panelCual');
  const medida = tipo === 'medida';
  $('#panelCualCaja').hidden = medida; $('#panelFechas').hidden = !medida;
  if (medida) return;
  s.replaceChildren(...Array.from({ length: PANEL_OPCIONES[tipo] }, (_, k) => {
    const r = pPeriodo(tipo, pHoy(), k);
    return capEl('option', { value: r.desde, texto: pMayus(pNombre(tipo, r)) + (k === 0 ? ' (en curso)' : '') });
  }));
}
// Devuelve { actual, antes, frase } o { error }.
function panelEleccion() {
  const tipo = $('#panelTipo').value, comparar = $('#panelComparar').value;
  let actual;
  if (tipo === 'medida') {
    const d = $('#panelDesde').value, h = $('#panelHasta').value;
    if (!d || !h) return { error: 'Elige las dos fechas.' };
    if (h > pHoy()) return { error: 'La última fecha no puede ser posterior a hoy.' };
    actual = { desde: d, hasta: pMas(h, 1) };
  } else actual = pPeriodo(tipo, $('#panelCual').value);
  const nd = pDias(actual.desde, actual.hasta);
  if (nd < 7) return { error: 'Elige al menos 7 días: con menos, una cifra podría delatar quién ha hecho algo.' };
  if (nd > 3700) return { error: 'Elige un periodo de menos de diez años.' };
  let antes = null, nombreAntes = '', parcial = false;
  if (comparar === 'anterior') {
    antes = tipo === 'medida' ? { desde: pMas(actual.desde, -nd), hasta: actual.desde } : pPeriodo(tipo, pMas(actual.desde, -1));
    nombreAntes = tipo === 'medida' ? `los ${nd} días anteriores` : pNombre(tipo, antes);
  } else if (comparar === 'año') {
    const f = iso => { const x = pFecha(iso); return pIso(new Date(Date.UTC(x.getUTCFullYear() - 1, x.getUTCMonth(), x.getUTCDate()))); };
    antes = tipo === 'semana' ? { desde: pMas(actual.desde, -364), hasta: pMas(actual.hasta, -364) } : { desde: f(actual.desde), hasta: f(actual.hasta) };
    nombreAntes = tipo === 'medida' ? `las mismas fechas de ${pFecha(antes.desde).getUTCFullYear()}` : pNombre(tipo, antes);
  } else if (comparar === 'otro') {
    const d = $('#panelCDesde').value, h = $('#panelCHasta').value;
    if (!d || !h) return { error: 'Elige las dos fechas con las que comparar.' };
    antes = { desde: d, hasta: pMas(h, 1) };
    if (pDias(antes.desde, antes.hasta) < 7) return { error: 'Elige al menos 7 días también para comparar: con menos, una cifra podría delatar quién ha hecho algo.' };
    nombreAntes = pNombre('medida', antes);
  }
  // Un periodo a medias se compara con los mismos días del otro («del 1 al 12»), no con el otro entero.
  // Con menos de 7 días no se compara: es el mínimo del panel, para que una cifra no delate a nadie.
  let fraseAntes = antes ? `Comparado con ${nombreAntes}.` : '';
  if (antes && comparar !== 'otro' && tipo !== 'medida' && pEnCurso(actual)) {
    const llevamos = pDias(actual.desde, pHoy()) + 1, corte = pMas(antes.desde, llevamos);
    if (llevamos < 7) {
      antes = null; nombreAntes = '';
      fraseAntes = tipo === 'semana' ? 'Se podrá comparar cuando termine.' : 'Se podrá comparar cuando lleve al menos 7 días.';
    } else if (corte < antes.hasta) {
      const hastaDia = `(hasta el ${pDia(pMas(corte, -1), false)})`;
      fraseAntes = `Comparado con los mismos días ${pDe(tipo, antes)} ${hastaDia}.`;
      nombreAntes += ' ' + hastaDia; antes = { desde: antes.desde, hasta: corte }; parcial = true;
    }
  }
  const nombre = pNombre(tipo, actual) + (tipo === 'medida' ? ` (${nd} días)` : pEnCurso(actual) ? ' (en curso)' : '');
  const frase = `${pMayus(nombre)}. ${fraseAntes}`.trim();
  return { tipo, actual, antes, parcial, frase, fraseAntes, nombre: pMayus(nombre), nombreAntes: antes ? pMayus(nombreAntes) : '' };
}

/* ---------- pedir los datos ---------- */
const panel = { datos: null, eleccion: null, turno: 0, abiertos: new Set() };   // abiertos: qué «Ver…» se han desplegado
function panelAviso(texto, reintentar = false) {
  const e = $('#panelEstado'); e.textContent = texto; e.hidden = !texto;
  $('#panelReintentar').hidden = !reintentar;
}
async function cargarPanel() {
  const el = panelEleccion(), turno = ++panel.turno;
  panelAviso('');
  $('#panelResumen').replaceChildren(...(el.frase ? [capEl('b', { texto: el.nombre + '.' }), ' ', ...(el.fraseAntes ? [capEl('small', { texto: el.fraseAntes })] : [])] : []));
  if (el.error) { panel.datos = null; panelAviso(el.error); pintarPanel(); return; }
  const q = new URLSearchParams();
  if (el.tipo !== 'medida') q.set('tipo', el.tipo);
  q.set('desde', el.actual.desde); q.set('hasta', el.actual.hasta);
  if (el.antes) { q.set('cdesde', el.antes.desde); q.set('chasta', el.antes.hasta); }
  $('#panelDatos').setAttribute('aria-busy', 'true');
  if (!panel.datos) panelAviso('Cargando…');
  let r;
  try { r = await api('/api/admin/panel?' + q); } catch { if (turno === panel.turno) { panel.datos = null; pintarPanel(); panelAviso(CAP_TXT.sinRed, true); } return; }
  if (turno !== panel.turno) return;   // ha cambiado la elección mientras tanto
  $('#panelDatos').removeAttribute('aria-busy'); panelAviso('');
  if (r.estado !== 200) {
    panel.datos = null; pintarPanel();
    panelAviso(r.estado === 400 ? 'Ese periodo no se puede consultar. Elige otro.' : 'No tienes permiso para ver el panel.');
    return;
  }
  // «Ya acompañaron el periodo anterior» mira hacia atrás tantos días como dura el periodo: si el otro va recortado, no es comparable.
  if (el.parcial && r.datos.antes) r.datos.antes.repiten = null;
  // Lo pedido es la suma de tres cosas: las peticiones, los Rosarios entre todos y las novenas por una intención.
  for (const d of [r.datos.actual, r.datos.antes]) if (d) d.solas = d.peticiones - (d.rosarios || 0) - (d.novenas || 0);
  panel.datos = r.datos; panel.eleccion = el; pintarPanel();
}

/* ---------- cifras y comparaciones (neutras: sin colores de «bien» o «mal») ---------- */
const POCO = 'menos-de-3';
// Como mucho un decimal (horas y días), con coma.
const pRed = v => Math.round(v * 10) / 10;
const pTxt = v => String(pRed(v)).replace('.', ',');
const pNum = v => v === POCO ? 'menos de 3' : v == null ? '—' : pTxt(v);
function pDiferencia(a, b) {
  if (typeof a !== 'number' || typeof b !== 'number') return '';
  const n = pRed(pRed(a) - pRed(b));
  if (n === 0) return 'igual';
  const signo = n > 0 ? '+' : '−';
  return `${signo}${pTxt(Math.abs(n))}` + (b >= 10 ? ` (${signo}${Math.round(Math.abs(n) / b * 100)} %)` : '');
}
const pSinDatos = () => panel.eleccion.antes && panel.eleccion.antes.hasta <= panel.datos.datos_desde;
// ¿Alguno de los dos periodos empezó antes de que la app contara? Entonces la diferencia engañaría.
const pIncompleto = () => !!panel.eleccion.antes && !pSinDatos()
  && (panel.eleccion.antes.desde < panel.datos.datos_desde || panel.eleccion.actual.desde < panel.datos.datos_desde);
const pAvisoIncompleto = () => `Solo hay datos desde el ${pDia(panel.datos.datos_desde)}: las cifras ${panel.eleccion.antes.desde < panel.datos.datos_desde ? 'de antes' : 'de este periodo'} están incompletas y no se calcula la diferencia.`;
const pDif = campo => pIncompleto() ? '' : pDiferencia(panel.datos.actual[campo], panel.datos.antes[campo]);
// Las semanas de la gráfica en las que ya se contaba (antes de eso no hubo cero: no se sabe).
const pSemanas = () => panel.datos.semanas.filter(s => pMas(s.inicio, 7) > panel.datos.datos_desde);
const pSemanaAbierta = () => { const s = pSemanas().at(-1); return !!s && pMas(s.inicio, 7) > pHoy(); };
const pPlazo = (n, una, varias) => n < 1 ? `en menos de ${una}` : `en ${pTxt(n)} ${pRed(n) === 1 ? varias[0] : varias[1]} o menos`;
function pAntes(campo) {
  const { antes } = panel.datos;
  if (!panel.eleccion.antes) return '';
  if (pSinDatos()) return 'Antes: sin datos de entonces';
  if (PANEL_DELICADAS.has(campo) && antes[campo] == null) return '';
  const dif = pDif(campo);
  return `Antes: ${pNum(antes[campo])}` + (dif ? ` · ${dif}` : '');
}
// La misma frase, con la diferencia en un trozo que no se corta por dentro (para que «%)» no quede sola en una línea).
function pAntesEl(campo) {
  const t = pAntes(campo); if (!t) return null;
  return capEl('small', {}, ...t.split(' · ').flatMap((x, k) => [k ? ' · ' : '', capEl('span', { clase: k ? 'nowrap' : '', texto: x })]));
}
// Filas para el PDF y la hoja de cálculo, en el orden de las tres preguntas.
const PANEL_FILAS = [
  ['peticiones_vistas', 'Peticiones con 48 horas cumplidas'], ['con_3_personas', 'De ellas, acompañadas por 3 personas o más'],
  ['peticiones_con_vela', 'De ellas, con al menos una vela'], ['horas_primera_vela', 'Horas hasta la primera vela (mediana)'],
  ['activos', 'Personas que han pedido, dado gracias o acompañado'],
  ['solas', 'Peticiones'], ['rosarios', 'Rosarios entre todos'], ['novenas', 'Novenas por una intención'],
  ['gracias', 'Acciones de gracias'], ['respuestas', 'Peticiones con respuesta'], ['dias_respuesta', 'Días hasta dar gracias (mediana)'],
  ['miembros', 'Miembros al final'], ['altas', 'Altas'], ['bajas', 'Bajas'], ['repiten', 'Ya participaron el periodo anterior'],
  ['solicitudes', 'Solicitudes para entrar'], ['horas_paso', 'Horas hasta dar paso (mediana)'],
  ['velas', 'Velas encendidas'], ['presentes', 'Avisos de «te tengo presente»'], ['novedades', 'Novedades contadas'], ['reacciones', 'Reacciones'],
  ['a_familia', 'Para toda la familia'], ['a_grupo', 'Para un grupo'], ['a_personas', 'Para personas elegidas'],
  ['anonimas', 'Sin nombre'], ['retiradas', 'Retiradas por su autor'],
];

// Las delicadas solo llegan de meses, trimestres y años ya terminados (worker/resumen.js, mesesCerrados).
// Si no llegan, no se pinta una fila vacía: una frase dice cuándo se ven.
const PANEL_DELICADAS = new Set(['activos', 'repiten', 'altas', 'bajas', 'solicitudes', 'anonimas', 'retiradas']);
const pSeDa = campo => !(PANEL_DELICADAS.has(campo) && panel.datos.actual[campo] == null);

/* ---------- pintar: tres preguntas, y lo demás en «Ver más detalle» ---------- */
const pTarjeta = (id, titulo, ...dentro) => capEl('section', { clase: 'panel-tarjeta', 'aria-labelledby': id }, capEl('h3', { id, texto: titulo }), ...dentro.filter(Boolean));
const pGrande = (cifra, texto) => capEl('p', { clase: 'panel-grande' }, capEl('b', { texto: cifra }), ' ' + texto);
const pPista = texto => capEl('p', { clase: 'adm-pista', texto });
const pFilas = filas => capEl('dl', { clase: 'panel-familia' }, ...filas.filter(([campo]) => pSeDa(campo)).flatMap(([campo, texto]) =>
  [capEl('dt', { texto }), capEl('dd', {}, capEl('b', { texto: pNum(panel.datos.actual[campo]) }), pAntesEl(campo))]));
// Un desplegable que sigue abierto aunque se cambie de periodo.
function pDesplegable(clave, titulo, ...dentro) {
  const d = capEl('details', {}, capEl('summary', { texto: titulo }), ...dentro.filter(Boolean));
  d.open = panel.abiertos.has(clave);
  d.addEventListener('toggle', () => { panel.abiertos[d.open ? 'add' : 'delete'](clave); });
  return d;
}
// Un punto por petición (o una barra, si son muchas): lleno, acompañada por 3 personas o más. Lo mismo ya va escrito al lado.
function pPuntos(n, total) {
  if (total <= 30) return capEl('div', { clase: 'panel-puntos', 'aria-hidden': 'true' }, ...Array.from({ length: total }, (_, k) => capEl('i', { clase: k < n ? 'si' : '' })));
  const barra = capEl('span', { clase: 'pb-barra' }); barra.style.setProperty('--ancho', `${Math.round(n / total * 100)}%`);
  return capEl('div', { clase: 'panel-puntos', 'aria-hidden': 'true' }, barra);
}
function pAcompana() {
  const { actual: a, antes: b } = panel.datos, n = a.peticiones_vistas, r = a.peticiones_recientes || 0;
  const titulo = '¿Se acompaña a quien pide?';
  if (!n) return pTarjeta('panelSolosT', titulo, pPista(!r ? 'No hubo peticiones en este periodo.'
    : r === 1 ? 'La única petición es de las últimas 48 horas: aún está a tiempo.' : `Las ${r} peticiones son de las últimas 48 horas: aún están a tiempo.`));
  const con3 = a.con_3_personas != null;
  const antes = con3 && b && !pSinDatos() && b.peticiones_vistas && b.con_3_personas != null ? `Antes: ${b.con_3_personas} de ${b.peticiones_vistas}.` : '';
  return pTarjeta('panelSolosT', titulo,
    con3 && pGrande(String(a.con_3_personas), `de ${n}`),
    con3 && capEl('p', { texto: `${n === 1 ? 'petición la' : 'peticiones las'} acompañaron 3 personas o más.` }),
    antes && pPista(antes), con3 && pPuntos(a.con_3_personas, n),
    capEl('p', { texto: `${a.peticiones_con_vela} de ${n} ${n === 1 ? 'tuvo' : 'tuvieron'} al menos una vela.`
      + (a.horas_primera_vela != null ? ` La mitad recibió la primera ${pPlazo(a.horas_primera_vela, 'una hora', ['hora', 'horas'])}.` : '') }),
    r > 0 && pPista(r === 1 ? 'Otra es de las últimas 48 horas: aún está a tiempo.' : `Otras ${r} son de las últimas 48 horas: aún están a tiempo.`));
}
function pSemanal() {
  const semanas = pSemanas(), max = Math.max(1, ...semanas.map(s => s.peticiones));
  return pDesplegable('semanas', 'Ver lo que se ha pedido cada semana',
    capEl('ol', { clase: 'panel-barras' }, ...semanas.map(s => {
      const li = capEl('li', { 'aria-label': `Semana del ${pDia(s.inicio, false)}: ${s.peticiones}` },
        capEl('span', { clase: 'pb-et', texto: pDiaCorto(s.inicio), 'aria-hidden': 'true' }),
        capEl('span', { clase: 'pb-barra', 'aria-hidden': 'true' }),
        capEl('span', { clase: 'pb-n', texto: String(s.peticiones), 'aria-hidden': 'true' }));
      li.querySelector('.pb-barra').style.setProperty('--ancho', `${Math.round(s.peticiones / max * 100)}%`);
      return li;
    })),
    pPista(!semanas.length ? 'Aún no se contaba en esas semanas.' : 'Peticiones, Rosarios y novenas.' + (pSemanaAbierta() ? ' La última semana aún no ha terminado.' : '')));
}
function pViva() {
  const { actual: a } = panel.datos;
  // «menos de 3 personas»; en semanas, fechas a medida y periodos sin terminar, esa cifra no se da.
  const personas = a.activos == null ? [pPista('Cuántas personas han participado solo se dice de meses, trimestres y años ya terminados. Así ninguna cifra señala a nadie.')]
    : [pGrande(pNum(a.activos), 'personas'), capEl('p', { texto: 'han pedido, dado gracias o acompañado.' }), panel.eleccion.antes && capEl('p', {}, pAntesEl('activos'))];
  return pTarjeta('panelVivaT', '¿Está viva La capilla?', ...personas,
    pFilas([['solas', 'Peticiones'], ['rosarios', 'Rosarios entre todos'], ['novenas', 'Novenas por una intención'], ['gracias', 'Acciones de gracias']]), pSemanal());
}
// Cómo va la copia de seguridad (worker/copia.js). El servidor no dice nada si aún no está puesta en marcha.
function cuandoCopia(ultima) {   // «hoy, 4:47»; también en «Mi perfil»
  const f = ultima && new Date(ultima), dia = f && f.toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
  return f && `${dia === pHoy() ? 'hoy' : 'el ' + pDia(dia)}, ${f.toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: 'numeric', minute: '2-digit' })}`;
}
function pintarCopiaServidor() {
  const c = panel.datos && panel.datos.copia, p = $('#panelCopia');
  p.hidden = !c; if (!c) { p.textContent = ''; return; }
  const cuando = cuandoCopia(c.ultima), f = !!cuando;
  p.textContent = c.bien ? (f ? `Última copia: ${cuando}. Todo bien.` : 'La primera copia de seguridad se hará esta madrugada.')
    : f ? `Última copia: ${cuando}. No se está guardando: avisa a Claude.` : 'La copia de seguridad no se está guardando: avisa a Claude.';
}
function pintarPanel() {
  const caja = $('#panelDatos');
  $('#panelAcciones').hidden = !panel.datos;
  pintarCopiaServidor();
  if (!panel.datos) { caja.replaceChildren(); $('#panelNota').textContent = ''; return; }
  const { actual, datos_desde } = panel.datos;
  const familia = pTarjeta('panelFamT', '¿Cómo está la familia?', pGrande(pNum(actual.miembros), actual.miembros === 1 ? 'miembro' : 'miembros'),
    panel.eleccion.antes && capEl('p', {}, pAntesEl('miembros')),
    pFilas([['altas', 'Altas'], ['bajas', 'Bajas'], ['repiten', 'Ya participaron el periodo anterior']]),
    !pSeDa('altas') && pPista('Las altas y las bajas, solo de meses, trimestres y años ya terminados.'));
  const detalle = capEl('section', { clase: 'panel-tarjeta', 'aria-label': 'Más detalle' }, pDesplegable('detalle', 'Ver más detalle', pFilas([
    ['velas', 'Velas encendidas'], ['presentes', 'Avisos de «te tengo presente»'], ['novedades', 'Novedades contadas'], ['reacciones', 'Reacciones'],
    ['respuestas', 'Peticiones con respuesta'], ['dias_respuesta', 'Días hasta dar gracias (mediana)'],
    ['a_familia', 'Para toda la familia'], ['a_grupo', 'Para un grupo'], ['a_personas', 'Para personas elegidas'], ['anonimas', 'Sin nombre'], ['retiradas', 'Retiradas por su autor'],
    ['solicitudes', 'Han pedido entrar'], ['horas_paso', 'Horas hasta dar paso (mediana)']])));
  caja.replaceChildren(...(pIncompleto() ? [pPista(pAvisoIncompleto())] : []), pAcompana(), pViva(), familia, detalle);
  $('#panelNota').textContent = `Hay datos desde el ${pDia(datos_desde)}. Antes de esa fecha la app no contaba nada.`;
}
// Los filtros se recogen tras «Cambiar»: lo primero que se ve es la respuesta.
function panelFiltros(abrir) {
  $('#panelFiltros').hidden = !abrir;
  $('#panelCambiar').setAttribute('aria-expanded', String(abrir)); $('#panelCambiar').textContent = abrir ? 'Cerrar' : 'Cambiar';
}

/* ---------- exportar ---------- */
function panelTabla() {
  const { actual, antes } = panel.datos, conAntes = !!panel.eleccion.antes, sinDatos = conAntes && pSinDatos();
  return PANEL_FILAS.filter(([campo]) => pSeDa(campo)).map(([campo, texto]) => {
    const fila = [texto, pNum(actual[campo])];
    if (conAntes) fila.push(sinDatos ? 'sin datos' : pNum(antes[campo]), sinDatos ? '' : pDif(campo));
    return fila;
  });
}
// El PDF lo crea la propia app (jsPDF, en vendor/): en el iPhone, una app instalada no puede imprimir.
// La biblioteca (420 KB) y el icono se cargan al abrir el panel, para que al pulsar el botón todo esté listo
// y el menú de compartir se abra en el mismo toque (si no, Safari lo bloquea).
let pdfListo = null;
function prepararPdf() {
  if (!pdfListo) pdfListo = Promise.all([
    window.jspdf ? null : new Promise((ok, mal) => {
      const s = document.createElement('script'); s.src = 'vendor/jspdf/jspdf.umd.min.js';
      s.onload = ok; s.onerror = () => { pdfListo = null; mal(new Error('sin-conexion')); }; document.head.append(s);
    }),
    new Promise(ok => {   // el icono, como JPEG (el formato que el PDF entiende sin más)
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 192, 192); x.drawImage(img, 0, 0, 192, 192); ok(c.toDataURL('image/jpeg', 0.92)); };
      img.onerror = () => ok(null); img.src = 'icons/icon-192.png';
    }),
  ]).then(([, logo]) => ({ logo }));
  return pdfListo;
}
// El PDF usa la tipografía Helvetica, que no tiene el signo «−»: se cambia por el guion.
const pPdfTxt = t => String(t).replace(/−/g, '-');
function crearPdf({ logo }) {
  // El pie de cada hoja: qué es y que es de uso interno.
  const pie = () => {
    doc.setDrawColor(200, 200, 200); doc.line(M, 280, ANCHO - M, 280);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GRIS);
    doc.text(doc.splitTextToSize(`Totales de la familia, sin nombres ni textos · Uso interno · ${$('#panelNota').textContent}`, ANCHO - 2 * M), M, 285);
  };
  const el = panel.eleccion, conAntes = !!el.antes;
  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const R = [142, 47, 42], GRIS = [85, 85, 85], ANCHO = 210, M = 16;
  doc.setProperties({ title: `La capilla · Informe del panel · ${el.nombre}`, creator: 'La Palabra de hoy' });
  // Cabecera de la app
  doc.setFillColor(243, 238, 229); doc.rect(0, 0, ANCHO, 26, 'F');
  doc.setFillColor(...R); doc.rect(0, 26, ANCHO, 1, 'F');
  if (logo) doc.addImage(logo, 'JPEG', M, 6, 14, 14);
  doc.setTextColor(34, 34, 34); doc.setFont('times', 'bold'); doc.setFontSize(15); doc.text('La Palabra de hoy', M + 18, 12.5);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GRIS); doc.text('LA CAPILLA · INFORME DEL PANEL', M + 18, 17.5);
  doc.text('lapalabradehoy.org', ANCHO - M, 14.5, { align: 'right' });
  // Título y qué se compara
  let y = 40;
  doc.setTextColor(34, 34, 34); doc.setFont('times', 'bold'); doc.setFontSize(18);
  doc.text(`Cómo ha ido: ${el.nombre.replace(/ \(.*\)$/, '').replace(/^./, c => c.toLowerCase())}`, M, y);
  y += 7; doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...GRIS);
  const hoy = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const intro = doc.splitTextToSize(el.frase + (pIncompleto() ? ' ' + pAvisoIncompleto() : ''), ANCHO - 2 * M);
  doc.text(intro, M, y);
  y += 4.5 * intro.length; doc.text(`Exportado el ${hoy}`, M, y);
  // Tabla de cifras
  y += 10;
  const cols = conAntes ? [ANCHO - M - 72, ANCHO - M - 40, ANCHO - M] : [ANCHO - M];
  const cab = conAntes ? [el.nombre, el.nombreAntes, 'Diferencia'] : [el.nombre];
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(34, 34, 34);
  doc.text('Cifra', M, y); cab.forEach((t, k) => doc.text(doc.splitTextToSize(t, 34), cols[k], y, { align: 'right' }));
  y += 2.5 + 3.5 * (Math.max(...cab.map(t => doc.splitTextToSize(t, 34).length)) - 1);
  doc.setDrawColor(200, 200, 200); doc.line(M, y, ANCHO - M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  for (const f of panelTabla()) {   // 26 filas: caben justas en una hoja
    y += 5; doc.text(f[0], M, y); f.slice(1).forEach((v, k) => doc.text(pPdfTxt(v), cols[k], y, { align: 'right' }));
    y += 2.1; doc.setDrawColor(225, 225, 225); doc.line(M, y, ANCHO - M, y);
  }
  const sem = pSemanas();
  // Lo pedido cada semana: si no caben debajo de la tabla, en una hoja nueva.
  if (y + 11 + sem.length * 6 + 6 > 272) { pie(); doc.addPage(); y = 14; }
  y += 11; doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Lo pedido cada semana (peticiones, Rosarios y novenas)', M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  const max = Math.max(1, ...sem.map(s => s.peticiones)), x0 = M + 20, ancho = ANCHO - M - 10 - x0;
  for (const s of sem) {
    y += 6; doc.setTextColor(34, 34, 34);
    doc.text(pDiaCorto(s.inicio), M, y);
    doc.setFillColor(236, 228, 214); doc.rect(x0, y - 2.8, ancho, 3.2, 'F');
    if (s.peticiones) { doc.setFillColor(...R); doc.rect(x0, y - 2.8, ancho * s.peticiones / max, 3.2, 'F'); }
    doc.text(String(s.peticiones), ANCHO - M, y, { align: 'right' });
  }
  if (pSemanaAbierta()) { y += 6; doc.setTextColor(...GRIS); doc.text('La última semana aún no ha terminado.', M, y); }
  pie();
  return new File([doc.output('blob')], `la-capilla-informe-${el.actual.desde}.pdf`, { type: 'application/pdf' });
}
async function exportarPdf() {
  if (!panel.datos) return;
  let pdf;
  try { pdf = crearPdf(await prepararPdf()); } catch { panelAviso('No se ha podido crear el PDF. Comprueba la conexión e inténtalo de nuevo.'); return; }
  try {
    if (navigator.canShare && navigator.canShare({ files: [pdf] })) { await navigator.share({ files: [pdf], title: 'Informe del panel de La capilla' }); return; }
  } catch (e) {
    if (e && e.name === 'AbortError') return;   // ha cerrado el menú de compartir
    if (e && e.name === 'NotAllowedError') { panelAviso('El PDF está listo. Toca otra vez «Exportar a PDF» para guardarlo o enviarlo.'); return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(pdf); a.download = pdf.name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function descargarCsv() {
  if (!panel.datos) return;
  const el = panel.eleccion;
  const cab = el.antes ? ['Cifra', el.nombre, el.nombreAntes, 'Diferencia'] : ['Cifra', el.nombre];
  const limpia = v => /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  // En la hoja, la diferencia va como número (sin «+» ni porcentaje), para poder calcular con ella.
  const { actual, antes } = panel.datos, sinDatos = el.antes && pSinDatos();
  const filas = PANEL_FILAS.filter(([campo]) => pSeDa(campo)).map(([campo, texto]) => {
    const a = actual[campo], f = [texto, pNum(a)];
    if (el.antes) {
      const b = sinDatos ? null : antes[campo];
      f.push(sinDatos ? 'sin datos' : pNum(b), !pIncompleto() && typeof a === 'number' && typeof b === 'number' ? String(pRed(pRed(a) - pRed(b))).replace('.', ',') : '');
    }
    return f;
  });
  const texto = '\ufeff' + [cab, ...filas].map(f => f.map(v => limpia(String(v))).join(';')).join('\r\n') + '\r\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  a.download = `la-capilla-panel-${el.actual.desde}.csv`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- abrir ---------- */
function abrirPanel() {
  $('#panelTipo').value = 'mes'; $('#panelComparar').value = 'anterior';
  pintarCual(); $('#panelOtro').hidden = true; panelFiltros(false); panel.datos = null; panel.abiertos.clear(); pintarPanel();
  $('#panel').showModal();
  prepararPdf().catch(() => {});
  cargarPanel();
}
(() => {
  if (!$('#panel')) return;   // sin La capilla no hay panel
  $('#abrirPanel').addEventListener('click', abrirPanel);
  $('#panelX').addEventListener('click', () => $('#panel').close());
  $('#panelCambiar').addEventListener('click', () => panelFiltros($('#panelFiltros').hidden));
  $('#panelTipo').addEventListener('change', () => { pintarCual(); cargarPanel(); });
  $('#panelComparar').addEventListener('change', () => { $('#panelOtro').hidden = $('#panelComparar').value !== 'otro'; cargarPanel(); });
  for (const id of ['#panelCual', '#panelDesde', '#panelHasta', '#panelCDesde', '#panelCHasta']) $(id).addEventListener('change', cargarPanel);
  $('#panelReintentar').addEventListener('click', cargarPanel);
  $('#panelPdf').addEventListener('click', exportarPdf);
  $('#panelCsv').addEventListener('click', descargarCsv);
})();
