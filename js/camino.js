/* camino.js — Franja «camino» en la portada durante el Adviento y la Cuaresma: en qué semana estás,
   cuánto falta para Navidad o Pascua y los domingos del tiempo, que se pueden tocar para ir a sus lecturas.
   No necesita datos: las fechas se calculan solas cada año. Se carga después de pantalla.js. */
'use strict';

const cmMas = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const cmIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const cmDias = (a, b) => Math.round((b - a) / 864e5);   // redondeo: los cambios de hora no descuadran la cuenta
const CM_ORD = ['1.ª', '2.ª', '3.ª', '4.ª', '5.ª'];
const CM_DOM = ['1.er', '2.º', '3.er', '4.º', '5.º'];

// Domingo de Pascua (cálculo gregoriano «anónimo», válido para cualquier año)
function pascuaDe(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dia);
}

/* Devuelve el camino del día `iso`, o null si no es Adviento ni Cuaresma.
   tramos: cada semana (empieza en domingo, salvo la de Ceniza), con su color y su nombre. */
function caminoDe(iso) {
  const d = parseISO(iso), y = d.getFullYear();
  // Adviento: empieza el cuarto domingo antes de Navidad y acaba el 24 de diciembre
  const noche = new Date(y, 11, 24), dom4 = cmMas(noche, -noche.getDay()), ini = cmMas(dom4, -21);
  if (d >= ini && d <= noche) {
    const tramos = [0, 1, 2, 3].map(k => {
      const a = cmMas(ini, 7 * k);
      return { ini: a, fin: k < 3 ? cmMas(a, 6) : noche, color: k === 2 ? 'rosa' : 'morado', nombre: `${CM_DOM[k]} domingo de Adviento` };
    });
    return cmCompletar(d, tramos, { tiempo: 'adviento', titulo: 'Adviento', meta: 'Navidad', fecha: new Date(y, 11, 25), dia: cmDias(ini, d) + 1, total: cmDias(ini, noche) + 1 });
  }
  // Cuaresma: del Miércoles de Ceniza al Sábado Santo, con la Semana Santa al final
  const pas = pascuaDe(y), ceniza = cmMas(pas, -46), sabado = cmMas(pas, -1);
  if (d >= ceniza && d <= sabado) {
    const tramos = [{ ini: ceniza, fin: cmMas(ceniza, 3), color: 'morado', nombre: 'Miércoles de Ceniza' }];
    for (let k = 0; k < 5; k++) { const a = cmMas(pas, -42 + 7 * k); tramos.push({ ini: a, fin: cmMas(a, 6), color: k === 3 ? 'rosa' : 'morado', nombre: `${CM_DOM[k]} domingo de Cuaresma` }); }
    tramos.push({ ini: cmMas(pas, -7), fin: sabado, color: 'rojo', nombre: 'Domingo de Ramos' });
    return cmCompletar(d, tramos, { tiempo: 'cuaresma', titulo: 'Cuaresma', meta: 'Pascua', fecha: pas });
  }
  return null;
}

function cmCompletar(d, tramos, c) {
  const actual = tramos.findIndex(t => d >= t.ini && d <= t.fin), t = tramos[actual];
  c.tramos = tramos.map((x, k) => ({ ...x, ini: cmIso(x.ini), fin: cmIso(x.fin),
    lleno: k < actual ? 1 : k > actual ? 0 : (cmDias(x.ini, d) + 1) / (cmDias(x.ini, x.fin) + 1) }));
  c.actual = actual;
  c.faltan = cmDias(d, c.fecha); delete c.fecha;
  c.semana = c.tiempo === 'adviento' ? `${CM_ORD[actual]} semana`
    : actual === 0 ? 'Empieza el camino' : actual === 6 ? 'Semana Santa' : `${CM_ORD[actual - 1]} semana`;
  if (c.tiempo === 'cuaresma' && actual === 6) c.titulo = 'Semana Santa', c.semana = '';
  return c;
}

/* ---------- la franja en la portada ---------- */
function pintarCamino(day) {
  const sec = $('#camino'); if (!sec) return;
  const c = caminoDe(day.date);
  sec.classList.toggle('hidden', !c); sec.innerHTML = '';
  if (!c) return;
  sec.dataset.tiempo = c.tiempo;
  const cab = elx('div', 'w-h');
  const h = elx('h2', 'k', c.titulo + (c.semana ? ' · ' + c.semana : '')); h.id = 'caminoT';
  cab.append(h); if (c.dia) cab.append(elx('span', 'cm-dia', `Día ${c.dia} de ${c.total}`));
  const cargados = new Set(allDays().map(x => x.date));
  const fila = elx('div', 'cm-tramos'); fila.setAttribute('role', 'group'); fila.setAttribute('aria-labelledby', 'caminoT');
  c.tramos.forEach((t, k) => {
    const b = elx('button', 'cm-t' + (k === c.actual ? ' on' : ''));
    const di = parseISO(t.ini);
    b.style.setProperty('--p', t.lleno);
    const fe = elx('span'); fe.append(elx('b', null, String(di.getDate())), ' ', elx('small', null, MESES[di.getMonth()].slice(0, 3)));
    const barra = elx('i'); barra.dataset.lit = litDe(t.color); b.append(barra, fe);
    b.setAttribute('aria-label', `${di.getDate()} ${MESES[di.getMonth()].slice(0, 3)}, ${DIAS[di.getDay()]}, ${t.nombre}` + (k === c.actual ? ', semana actual' : ''));
    if (k === c.actual) b.setAttribute('aria-current', 'step');
    if (cargados.has(t.ini) && t.ini !== day.date) b.addEventListener('click', () => { state.date = t.ini; state.mass = 0; state.alt = false; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    else b.disabled = true;
    fila.append(b);
  });
  const pie = elx('p', 'cm-pie', c.faltan === 1 ? `Mañana es ${c.meta}` : `Faltan ${c.faltan} días para ${c.tiempo === 'adviento' ? '' : 'la '}${c.meta}`);
  sec.append(cab, fila, pie);
}
