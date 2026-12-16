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
    actual = { desde: d, hasta: pMas(h, 1) };
  } else actual = pPeriodo(tipo, $('#panelCual').value);
  const nd = pDias(actual.desde, actual.hasta);
  if (nd < 7) return { error: 'Elige al menos 7 días: con menos, una cifra podría delatar quién ha hecho algo.' };
  if (nd > 3700) return { error: 'Elige un periodo de menos de diez años.' };
  let antes = null, nombreAntes = '';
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
  const nombre = pNombre(tipo, actual) + (tipo === 'medida' ? ` (${nd} días)` : pEnCurso(actual) ? ' (en curso)' : '');
  const frase = pMayus(nombre) + (antes ? `, comparado con ${nombreAntes}.` : '.');
  return { tipo, actual, antes, frase, nombre: pMayus(nombre), nombreAntes: antes ? pMayus(nombreAntes) : '' };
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
  panel.datos = r.datos; panel.eleccion = el; pintarPanel();
}

/* ---------- cifras y comparaciones (neutras: sin colores de «bien» o «mal») ---------- */
const POCO = 'menos-de-3';
const pNum = v => v === POCO ? 'menos de 3' : v == null ? '—' : String(v);
function pDiferencia(a, b) {
  if (typeof a !== 'number' || typeof b !== 'number') return '';
  const n = a - b;
  if (n === 0) return 'igual';
  const signo = n > 0 ? '+' : '−';
  return `${signo}${Math.abs(n)}` + (b >= 10 ? ` (${signo}${Math.round(Math.abs(n) / b * 100)} %)` : '');
}
const pSinDatos = () => panel.eleccion.antes && panel.eleccion.antes.hasta <= panel.datos.datos_desde;
function pAntes(campo) {
  const { antes } = panel.datos;
  if (!panel.eleccion.antes) return '';
  if (pSinDatos()) return 'Antes: sin datos de entonces';
  const a = panel.datos.actual[campo], b = antes[campo];
  const dif = pDiferencia(a, b);
  return `Antes: ${pNum(b)}` + (dif ? ` · ${dif}` : '');
}
// La misma frase, partida en trozos que no se cortan por dentro (para que «%)» no quede sola en una línea).
function pAntesEl(campo) {
  const t = pAntes(campo); if (!t) return null;
  return capEl('small', {}, ...t.split(' · ').flatMap((x, k) => [k ? ' · ' : '', capEl('span', { clase: 'nowrap', texto: x })]));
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
  ['solicitudes', 'Solicitudes para entrar'], ['altas', 'Altas'], ['bajas', 'Bajas'], ['miembros', 'Miembros al final'],
];

function pintarPanel() {
  const caja = $('#panelDatos');
  $('#panelAcciones').hidden = !panel.datos;
  if (!panel.datos) { caja.replaceChildren(); $('#panelNota').textContent = ''; return; }
  const { actual, semanas, datos_desde } = panel.datos;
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
    if (actual.horas_primera_vela != null) solos.append(capEl('p', { clase: 'adm-pista', texto: `La mitad recibió la primera vela en ${actual.horas_primera_vela} ${actual.horas_primera_vela === 1 ? 'hora' : 'horas'} o menos.` }));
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
  const fila = (texto, campo) => {
    return [capEl('dt', { texto }), capEl('dd', {}, capEl('b', { texto: pNum(actual[campo]) }), pAntesEl(campo))];
  };
  const familia = capEl('section', { clase: 'panel-tarjeta', 'aria-labelledby': 'panelFamT' }, capEl('h3', { id: 'panelFamT', texto: 'La familia' }),
    capEl('dl', { clase: 'panel-familia' }, ...fila('Miembros al final', 'miembros'), ...fila('Altas', 'altas'), ...fila('Bajas', 'bajas'), ...fila('Han pedido entrar', 'solicitudes')));
  caja.replaceChildren(cifras, solos, barras, familia);
  $('#panelNota').textContent = `Hay datos desde el ${pDia(datos_desde)}. Antes de esa fecha la app no contaba nada.`;
}

/* ---------- exportar ---------- */
function panelTabla() {
  const { actual, antes } = panel.datos, conAntes = !!panel.eleccion.antes, sinDatos = conAntes && pSinDatos();
  return PANEL_FILAS.map(([campo, texto]) => {
    const fila = [texto, pNum(actual[campo])];
    if (conAntes) fila.push(sinDatos ? 'sin datos' : pNum(antes[campo]), sinDatos ? '' : pDiferencia(actual[campo], antes[campo]));
    return fila;
  });
}
function exportarPdf() {
  if (!panel.datos) return;
  const el = panel.eleccion, conAntes = !!el.antes;
  document.querySelector('#informe')?.remove();
  const cab = conAntes ? ['Cifra', el.nombre, el.nombreAntes, 'Diferencia'] : ['Cifra', el.nombre];
  const tabla = capEl('table', {},
    capEl('thead', {}, capEl('tr', {}, ...cab.map(t => capEl('th', { texto: t, scope: 'col' })))),
    capEl('tbody', {}, ...panelTabla().map(f => capEl('tr', {}, capEl('th', { texto: f[0], scope: 'row' }), ...f.slice(1).map(v => capEl('td', { texto: v }))))));
  const logo = capEl('img', { alt: '', width: '44', height: '44' }); logo.src = 'icons/icon-192.png';
  const hoy = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const inf = capEl('div', { id: 'informe' },
    capEl('header', { clase: 'inf-cab' }, logo,
      capEl('div', {}, capEl('b', { texto: 'La Palabra de hoy' }), capEl('span', { texto: 'LA CAPILLA · INFORME DEL PANEL' })),
      capEl('span', { clase: 'inf-web', texto: 'lapalabradehoy.org' })),
    capEl('h1', { texto: `Cómo ha ido: ${el.nombre.replace(/ \(.*\)$/, '').replace(/^./, c => c.toLowerCase())}` }),
    capEl('p', { clase: 'inf-meta', texto: `${el.frase.replace(/\.$/, '')} · Exportado el ${hoy}` }),
    tabla,
    $('#panelDatos .panel-barras').closest('section').cloneNode(true),
    capEl('footer', { clase: 'inf-pie', texto: `Totales de la familia, sin nombres ni textos · Uso interno · ${$('#panelNota').textContent}` }));
  document.body.append(inf);
  document.body.classList.add('imprimiendo');
  addEventListener('afterprint', () => { document.body.classList.remove('imprimiendo'); inf.remove(); }, { once: true });
  window.print();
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
      f.push(sinDatos ? 'sin datos' : pNum(b), typeof a === 'number' && typeof b === 'number' ? String(a - b) : '');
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
