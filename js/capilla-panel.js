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
  let fraseAntes = antes ? `, comparado con ${nombreAntes}.` : '.';
  if (antes && comparar !== 'otro' && tipo !== 'medida' && pEnCurso(actual)) {
    const llevamos = pDias(actual.desde, pHoy()) + 1, corte = pMas(antes.desde, llevamos);
    if (llevamos < 7) {
      antes = null; nombreAntes = '';
      fraseAntes = tipo === 'semana' ? '. Se podrá comparar cuando termine.' : '. Se podrá comparar cuando lleve al menos 7 días.';
    } else if (corte < antes.hasta) {
      const hastaDia = `(hasta el ${pDia(pMas(corte, -1), false)})`;
      fraseAntes = `, comparado con los mismos días ${pDe(tipo, antes)} ${hastaDia}.`;
      nombreAntes += ' ' + hastaDia; antes = { desde: antes.desde, hasta: corte }; parcial = true;
    }
  }
  const nombre = pNombre(tipo, actual) + (tipo === 'medida' ? ` (${nd} días)` : pEnCurso(actual) ? ' (en curso)' : '');
  const frase = pMayus(nombre) + fraseAntes;
  return { tipo, actual, antes, parcial, frase, nombre: pMayus(nombre), nombreAntes: antes ? pMayus(nombreAntes) : '' };
}

/* ---------- pedir los datos ---------- */
const panel = { datos: null, eleccion: null, turno: 0 };
function panelAviso(texto, reintentar = false) {
  const e = $('#panelEstado'); e.textContent = texto; e.hidden = !texto;
  $('#panelReintentar').hidden = !reintentar;
}
async function cargarPanel() {
  const el = panelEleccion(), turno = ++panel.turno;
  panelAviso(''); $('#panelResumen').textContent = el.frase || '';
  if (el.error) { panel.datos = null; panelAviso(el.error); pintarPanel(); return; }
  const q = new URLSearchParams();
  if (el.tipo !== 'medida') q.set('tipo', el.tipo);
  q.set('desde', el.actual.desde); q.set('hasta', el.actual.hasta);
  if (el.antes) { q.set('cdesde', el.antes.desde); q.set('chasta', el.antes.hasta); }
  $('#panelDatos').setAttribute('aria-busy', 'true');
  let r;
  try { r = await api('/api/admin/panel?' + q); } catch { if (turno === panel.turno) { panel.datos = null; pintarPanel(); panelAviso(CAP_TXT.sinRed, true); } return; }
  if (turno !== panel.turno) return;   // ha cambiado la elección mientras tanto
  $('#panelDatos').removeAttribute('aria-busy');
  if (r.estado !== 200) {
    panel.datos = null; pintarPanel();
    panelAviso(r.estado === 400 ? 'Ese periodo no se puede consultar. Elige otro.' : 'No tienes permiso para ver el panel.');
    return;
  }
  // «Ya acompañaron el periodo anterior» mira hacia atrás tantos días como dura el periodo: si el otro va recortado, no es comparable.
  if (el.parcial && r.datos.antes) r.datos.antes.repiten = null;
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
  const dif = pDif(campo);
  return `Antes: ${pNum(antes[campo])}` + (dif ? ` · ${dif}` : '');
}
// La misma frase, partida en trozos que no se cortan por dentro (para que «%)» no quede sola en una línea).
function pAntesEl(campo) {
  const t = pAntes(campo); if (!t) return null;
  return capEl('small', {}, ...t.split(' · ').flatMap((x, k) => [k ? ' · ' : '', capEl('span', { clase: pSinDatos() ? '' : 'nowrap', texto: x })]));
}
const PANEL_CIFRAS = [
  ['peticiones', 'peticiones'],
  ['gracias', 'acciones de gracias'],
  ['velas', 'velas encendidas'],
  ['activos', 'personas han acompañado'],
];
// Filas para el PDF y la hoja de cálculo.
const PANEL_FILAS = [
  ['peticiones', 'Peticiones'], ['gracias', 'Acciones de gracias'], ['respuestas', 'Peticiones con respuesta'],
  ['velas', 'Velas encendidas'], ['presentes', 'Avisos de «te tengo presente»'], ['activos', 'Personas que han acompañado'],
  ['peticiones_con_vela', 'Peticiones con al menos una vela'], ['horas_primera_vela', 'Horas hasta la primera vela (mediana)'],
  ['con_3_personas', 'Peticiones acompañadas por 3 personas o más'], ['dias_respuesta', 'Días hasta dar gracias (mediana)'],
  ['a_familia', 'Para toda la familia'], ['a_grupo', 'Para un grupo'], ['a_personas', 'Para personas elegidas'],
  ['anonimas', 'Sin nombre'], ['retiradas', 'Retiradas por su autor'],
  ['solicitudes', 'Solicitudes para entrar'], ['altas', 'Altas'], ['bajas', 'Bajas'], ['miembros', 'Miembros al final'],
  ['repiten', 'Ya acompañaron el periodo anterior'], ['horas_paso', 'Horas hasta dar paso (mediana)'],
];

function pintarPanel() {
  const caja = $('#panelDatos');
  $('#panelAcciones').hidden = !panel.datos;
  if (!panel.datos) { caja.replaceChildren(); $('#panelNota').textContent = ''; return; }
  const { actual, datos_desde } = panel.datos, semanas = pSemanas();
  const cifras = capEl('ul', { clase: 'panel-cifras' }, ...PANEL_CIFRAS.map(([campo, texto]) => {
    const li = capEl('li', { clase: 'panel-cifra' },
      capEl('b', { texto: pNum(actual[campo]) }), capEl('span', { texto }));
    if (campo === 'activos' && actual.activos == null) li.append(capEl('small', { texto: 'Solo en semanas, meses, trimestres y años completos.' }));
    else { const a = pAntesEl(campo); if (a) li.append(a); }
    return li;
  }));
  const solos = capEl('section', { clase: 'panel-tarjeta', 'aria-labelledby': 'panelSolosT' }, capEl('h3', { id: 'panelSolosT', texto: 'Nadie se queda solo' }));
  if (actual.peticiones_vistas) {
    solos.append(capEl('p', { texto: `${actual.peticiones_con_vela} de ${actual.peticiones_vistas} peticiones tuvieron al menos una vela.` }));
    if (actual.horas_primera_vela != null) solos.append(capEl('p', { clase: 'adm-pista', texto: `La mitad recibió la primera vela ${pPlazo(actual.horas_primera_vela, 'una hora', ['hora', 'horas'])}.` }));
    if (actual.con_3_personas != null) solos.append(capEl('p', { texto: `${actual.con_3_personas} de ${actual.peticiones_vistas} peticiones las acompañaron 3 personas o más.` }));
    if (actual.dias_respuesta != null) solos.append(capEl('p', { clase: 'adm-pista', texto: `La mitad dio gracias ${pPlazo(actual.dias_respuesta, 'un día', ['día', 'días'])}.` }));
  } else solos.append(capEl('p', { clase: 'adm-pista', texto: 'No hubo peticiones en este periodo.' }));
  const max = Math.max(1, ...semanas.map(s => s.peticiones));
  const barras = capEl('section', { clase: 'panel-tarjeta', 'aria-labelledby': 'panelBarrasT' }, capEl('h3', { id: 'panelBarrasT', texto: 'Peticiones por semana' }),
    capEl('ol', { clase: 'panel-barras' }, ...semanas.map(s => {
      const etiqueta = pDia(s.inicio, false).replace(/ de (\w{3})\w*/, ' $1');
      const li = capEl('li', { 'aria-label': `Semana del ${pDia(s.inicio, false)}: ${s.peticiones} ${s.peticiones === 1 ? 'petición' : 'peticiones'}` },
        capEl('span', { clase: 'pb-et', texto: etiqueta, 'aria-hidden': 'true' }),
        capEl('span', { clase: 'pb-barra', 'aria-hidden': 'true' }),
        capEl('span', { clase: 'pb-n', texto: String(s.peticiones), 'aria-hidden': 'true' }));
      li.querySelector('.pb-barra').style.setProperty('--ancho', `${Math.round(s.peticiones / max * 100)}%`);
      return li;
    })));
  if (!semanas.length) barras.append(capEl('p', { clase: 'adm-pista', texto: 'Aún no se contaba en esas semanas.' }));
  else if (pSemanaAbierta()) barras.append(capEl('p', { clase: 'adm-pista', texto: 'La última semana aún no ha terminado.' }));
  const fila = (texto, campo) => {
    return [capEl('dt', { texto }), capEl('dd', {}, capEl('b', { texto: pNum(actual[campo]) }), pAntesEl(campo))];
  };
  const familia = capEl('section', { clase: 'panel-tarjeta', 'aria-labelledby': 'panelFamT' }, capEl('h3', { id: 'panelFamT', texto: 'La familia' }),
    capEl('dl', { clase: 'panel-familia' }, ...fila('Miembros al final', 'miembros'), ...fila('Altas', 'altas'), ...fila('Bajas', 'bajas'), ...fila('Han pedido entrar', 'solicitudes')));
  // A quién se dirige lo que se comparte: ¿se usan los grupos?, ¿se pide en privado?
  const comparte = capEl('section', { clase: 'panel-tarjeta', 'aria-labelledby': 'panelComparteT' }, capEl('h3', { id: 'panelComparteT', texto: 'Cómo se comparte' }),
    capEl('dl', { clase: 'panel-familia' }, ...fila('Para toda la familia', 'a_familia'), ...fila('Para un grupo', 'a_grupo'),
      ...fila('Para personas elegidas', 'a_personas'), ...fila('Sin nombre', 'anonimas'), ...fila('Retiradas por su autor', 'retiradas')));
  familia.querySelector('dl').append(...fila('Ya acompañaron el periodo anterior', 'repiten'), ...fila('Horas hasta dar paso (mediana)', 'horas_paso'));
  caja.replaceChildren(...(pIncompleto() ? [capEl('p', { clase: 'adm-pista', texto: pAvisoIncompleto() })] : []), cifras, solos, comparte, barras, familia);
  $('#panelNota').textContent = `Hay datos desde el ${pDia(datos_desde)}. Antes de esa fecha la app no contaba nada.`;
}

/* ---------- exportar ---------- */
function panelTabla() {
  const { actual, antes } = panel.datos, conAntes = !!panel.eleccion.antes, sinDatos = conAntes && pSinDatos();
  return PANEL_FILAS.map(([campo, texto]) => {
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
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  for (const f of panelTabla()) {
    y += 6.2; doc.text(f[0], M, y); f.slice(1).forEach((v, k) => doc.text(pPdfTxt(v), cols[k], y, { align: 'right' }));
    y += 2.3; doc.setDrawColor(225, 225, 225); doc.line(M, y, ANCHO - M, y);
  }
  const sem = pSemanas();
  // Peticiones por semana: si no caben debajo de la tabla, en una hoja nueva.
  if (y + 11 + sem.length * 6 + 6 > 272) { pie(); doc.addPage(); y = 14; }
  y += 11; doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Peticiones por semana', M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  const max = Math.max(1, ...sem.map(s => s.peticiones)), x0 = M + 20, ancho = ANCHO - M - 10 - x0;
  for (const s of sem) {
    y += 6; doc.setTextColor(34, 34, 34);
    doc.text(pDia(s.inicio, false).replace(/ de (\w{3})\w*/, ' $1'), M, y);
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
  const filas = PANEL_FILAS.map(([campo, texto]) => {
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
  pintarCual(); $('#panelOtro').hidden = true;
  $('#panel').showModal();
  prepararPdf().catch(() => {});
  cargarPanel();
}
(() => {
  if (!$('#panel')) return;   // sin La capilla no hay panel
  $('#abrirPanel').addEventListener('click', abrirPanel);
  $('#panelX').addEventListener('click', () => $('#panel').close());
  $('#panelTipo').addEventListener('change', () => { pintarCual(); cargarPanel(); });
  $('#panelComparar').addEventListener('change', () => { $('#panelOtro').hidden = $('#panelComparar').value !== 'otro'; cargarPanel(); });
  for (const id of ['#panelCual', '#panelDesde', '#panelHasta', '#panelCDesde', '#panelCHasta']) $(id).addEventListener('change', cargarPanel);
  $('#panelReintentar').addEventListener('click', cargarPanel);
  $('#panelPdf').addEventListener('click', exportarPdf);
  $('#panelCsv').addEventListener('click', descargarCsv);
})();
