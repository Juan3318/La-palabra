/* pantalla.js — Portada en bloques (índice del día), lector a pantalla completa y vista de texto seguido.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

function render() {
  if (typeof audio !== 'undefined' && audio.state !== 'idle' && audio.day && audio.day !== state.date + state.mass + state.alt) stopReading();
  const days = allDays();
  const t = todayISO();
  const has = days.length > 0;
  const espera = !has && state.booting;   // la primera vez, mientras llegan
  $('#loading').classList.toggle('hidden', !espera);
  $('#main').classList.toggle('hidden', espera);
  $('#bar').classList.toggle('hidden', espera);
  renderMonths();
  if (espera) { $('#title').textContent = 'Cada día, la Palabra'; $('#cele').textContent = 'Las lecturas de la misa, listas para leer y compartir.'; $('#pill').classList.add('hidden'); $('#frase').classList.add('hidden'); $('#felicita').classList.add('hidden'); $('#eyebrow').textContent = 'Lecturas de la misa'; return; }
  // Sin día elegido se enseña siempre hoy, tenga o no lecturas: nunca otro día como si fuera el de hoy (T37)
  if (!diaVisto()) { state.date = t; state.mass = 0; }
  const day = diaVisto();
  const mass = day.masses[state.mass] || day.masses[0];
  const col = COLORS[mass.color] || COLORS.verde;
  const tiempo = tiempoDe(mass.season);
  document.documentElement.style.setProperty('--lit', col[0]); document.documentElement.dataset.tiempo = tiempo;
  requestAnimationFrame(() => { const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = getComputedStyle(document.body).backgroundColor; });
  const dd0 = parseISO(day.date);
  // Cabecera: «Hoy» (solo si es hoy), fecha completa, celebración y, discreto, color y tiempo litúrgico
  const wd = DIAS[dd0.getDay()][0].toUpperCase() + DIAS[dd0.getDay()].slice(1);
  const tNom = { adviento: 'Adviento', navidad: 'Navidad', cuaresma: 'Cuaresma', pascua: 'Pascua', ordinario: 'Tiempo ordinario' }[tiempo];
  const mes = MESES[dd0.getMonth()], anio = dd0.getFullYear() !== parseISO(t).getFullYear() ? ' de ' + dd0.getFullYear() : '';
  $('#eyebrow').textContent = day.date === t ? `Hoy · ${mes}${anio}` : mes[0].toUpperCase() + mes.slice(1) + anio;
  $('#title').textContent = `${wd} ${dd0.getDate()}`;
  $('#cele').textContent = day.falta ? 'Aún no están las lecturas de hoy' : mass.celebration.replace(/,\s*feria$/i, '');
  // En las grandes fiestas (fiestas.js) el título es la fiesta y debajo va la fecha completa
  const fiesta = granFiesta(day.date);
  if (fiesta) {
    $('#eyebrow').textContent = day.date === t ? 'Hoy' : '';
    $('#title').textContent = fiesta.nombre;
    $('#cele').textContent = `${wd}, ${longDate(day.date)}`;
  }
  $('#felicita').textContent = (fiesta && fiesta.felicitacion) || ''; $('#felicita').classList.toggle('hidden', !(fiesta && fiesta.felicitacion));
  $('#pill').classList.toggle('hidden', !!day.falta); $('#pill span').textContent = `${tNom}${mass.cycle ? ' · Ciclo ' + mass.cycle : ''}`; $('#pill i').dataset.lit = litDe(mass.color); $('#pill').title = 'Color litúrgico: ' + col[1];
  // La frase del Evangelio del día, bajo la luz de la portada
  const ev = visSecs(mass).find(s => s.name.startsWith('Evangelio'));
  $('#frase').classList.toggle('hidden', !(ev && ev.title));
  if (ev && ev.title) { $('#fraseT').textContent = ev.title; $('#fraseR').textContent = ev.ref ? shortRef(ev.ref) : ''; }
  $('#navToday').classList.toggle('on', state.date === t); $('#navToday').setAttribute('aria-current', state.date === t ? 'date' : 'false');
  if ($('#more').open) renderCal();
  $('#todayBtn').classList.toggle('hidden', state.date === t);
  const strip = $('#days'); strip.innerHTML = '';
  for (const d of days) {
    const b = document.createElement('button');
    const dd = parseISO(d.date);
    b.className = 'day' + (dd.getDay() === 0 ? ' sun' : '') + (d.date === t ? ' today' : ''); b.setAttribute('aria-current', d.date === state.date);
    b.setAttribute('aria-label', longDate(d.date) + (d.date === t ? ', hoy' : ''));
    const w = document.createElement('span'); w.textContent = d.date === t ? 'hoy' : DIAS[dd.getDay()].slice(0, 3);
    const n = document.createElement('b'); n.textContent = dd.getDate();
    const i = document.createElement('i'); i.dataset.lit = litDe(d.masses[0].color);
    b.append(w, n, i);
    b.addEventListener('click', () => { state.date = d.date; state.mass = 0; state.alt = false; render(); });
    strip.append(b);
  }
  const cur = strip.querySelector('[aria-current=true]');
  if (cur) strip.scrollTo({ left: cur.offsetLeft - strip.clientWidth / 2 + cur.offsetWidth / 2 });
  const ms = $('#masses'); ms.innerHTML = '';
  if (day.masses.length > 1) day.masses.forEach((m, k) => {
    const b = document.createElement('button');
    b.textContent = m.celebration.replace(/,\s*(solemnidad|fiesta|memoria|feria)$/i, '');
    b.setAttribute('aria-pressed', k === state.mass);
    b.addEventListener('click', () => { state.mass = k; state.alt = false; render(); });
    ms.append(b);
  });
  const ak = altKind(mass);
  if (ak) {
    const labels = ak === 'breve' ? ['Forma larga', 'Forma breve'] : ['Opción principal', 'Otra opción'];
    if (day.masses.length > 1) ms.append(Object.assign(document.createElement('span'), { style: 'flex-basis:100%;height:0' }));
    labels.forEach((t, k) => {
      const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', state.alt === !!k);
      b.addEventListener('click', () => { if (state.alt !== !!k) { state.alt = !!k; render(); } });
      ms.append(b);
    });
  }
  renderHome(day, mass); renderRead(day, mass); renderReader(day, mass); invalidateCards(); updateWa();
}

/* ---------- portada en bloques ---------- */
function renderHome(day, mass) {
  const t = todayISO();
  $('#lecturas').classList.toggle('hidden', !!day.falta); $('#semana').classList.toggle('hidden', !!day.falta);
  pintarFaltan();
  if (typeof pintarCamino === 'function') pintarCamino(day);   // Adviento y Cuaresma: el camino hasta Navidad o Pascua
  // Lo de la familia (recuerdo, cumpleaños, santo de alguien), justo después de la Palabra del día
  const fam = $('#familia'); fam.innerHTML = '';
  const pd = getPropio(day.date); if (pd && pd.grande) fam.append(diocesisBloque(pd));   // fiesta grande de la diócesis
  eventosDe(day.date).forEach(e => fam.append(tarjetaEvento(e, () => meditacionDe(day.date, mass))));
  fam.classList.toggle('hidden', !fam.children.length);
  // Índice de lecturas: cada fila abre el lector en esa lectura
  const ul = $('#rindex'); ul.innerHTML = '';
  visSecs(mass).forEach((s, k) => {
    const li = elx('li'), b = elx('button');
    const tx = elx('span', 'rx'); tx.append(elx('b', null, SHORT[s.name] || s.name), elx('small', null, s.ref ? shortRef(s.ref) : '')); b.append(tx);
    b.addEventListener('click', () => openReader(k)); li.append(b); ul.append(li);
  });
  const santo = getSanto(day.date), sh = $('#santoHome'); sh.innerHTML = '';
  if (santo) sh.append(santoFila(santo, visSecs(mass).length));
  sh.classList.toggle('hidden', !santo);
  renderOrarHome(day, mass);
  if (typeof pintarAccesoGuardadas === 'function') pintarAccesoGuardadas();
  const px = $('#proximos'); px.innerHTML = '';
  const pb = day.date === t ? proximosBloque(proximosAvisos()) : null; if (pb) px.append(pb);
  px.classList.toggle('hidden', !pb);
}

/* Si faltan las lecturas de hoy: por qué, volver a intentarlo o leer las de otro día (boceto aprobado, A32) */
function pintarFaltan() {
  const day = diaVisto(), falta = !!(day && day.falta), b = $('#faltanOtra');
  $('#empty').classList.toggle('hidden', !falta);
  if (!falta) return;
  const [tit, txt] = state.buscando ? ['Buscando las lecturas…', 'Un momento. Mientras tanto, puedes rezar igual.']
    : state.sinRed ? ['No hay conexión', 'Las lecturas llegarán solas cuando el móvil vuelva a tener red. Mientras tanto, puedes rezar igual.']
    : ['Aún no han llegado', 'Llegarán solas en cuanto se publiquen. Mientras tanto, aquí puedes rezar, conocer al santo o entrar en La capilla.'];
  if ($('#faltanT').textContent !== tit) { $('#faltanT').textContent = tit; $('#faltanS').textContent = txt; }   // el lector de pantalla lo dice solo si cambia
  b.setAttribute('aria-disabled', String(!!state.buscando));
  $('#faltanDia').classList.toggle('hidden', !allDays().length);
}
$('#faltanOtra').addEventListener('click', () => buscarLecturas());
$('#faltanDia').addEventListener('click', () => abrirCalendario());

/* ---------- pasar de la portada al lector y volver ---------- */
// Se usa el historial del navegador para que el botón «atrás» del móvil vuelva a la portada
function openReader(i = 0) {
  contar('leer');
  if (state.screen !== 'leer') {
    state.screen = 'leer'; document.body.classList.add('leyendo');
    $('#home').classList.add('hidden'); $('#hero').classList.add('hidden'); $('#lector').classList.remove('hidden');
    try { history.pushState({ leer: 1 }, ''); } catch {}
    const d = parseISO(state.date); $('#lectorT').textContent = `${(diaVisto() || {}).falta ? 'Santo' : 'Lecturas'} del ${DIAS[d.getDay()]} ${d.getDate()}`;
    requestAnimationFrame(() => $('#lectorT').focus({ preventScroll: true }));   // quien usa lector de pantalla sabe dónde está
  }
  scrollTo(0, 0);
  reader.idx = Math.max(0, Math.min(reader.n - 1, i));
  if (state.view === 'cards') requestAnimationFrame(() => { goCard(reader.idx, false); markCard(); });
  else { const sec = document.getElementById('sec' + i); if (sec) requestAnimationFrame(() => sec.scrollIntoView()); }
}
function showHome() {
  if (state.screen !== 'leer') return;
  state.screen = 'hoy'; document.body.classList.remove('leyendo');
  $('#home').classList.remove('hidden'); $('#hero').classList.remove('hidden'); $('#lector').classList.add('hidden');
  scrollTo(0, 0);
  $('#title').tabIndex = -1; $('#title').focus({ preventScroll: true });
}
function closeReader() { if (history.state && history.state.leer) history.back(); else showHome(); }
addEventListener('popstate', showHome);
$('#backBtn').addEventListener('click', closeReader);
$('#leerBtn').addEventListener('click', () => openReader(0));
$('#verMes').addEventListener('click', () => $('#moreBtn').click());

function renderRead(day, mass) {
  const v = $('#viewRead'); v.innerHTML = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const jump = el('nav', 'jump'); v.append(jump);
  eventosDe(day.date).filter(e => e.tipo === 'aniv').forEach(e => v.append(recuerdoBloque(e)));
  const short = { 'Primera lectura': '1ª lectura', 'Segunda lectura': '2ª lectura', 'Salmo responsorial': 'Salmo' };
  visSecs(mass).forEach((s, k) => {
    const id = 'sec' + k;
    const a = el('a', null, short[s.name] || s.name); a.href = '#'; a.addEventListener('click', e => { e.preventDefault(); document.getElementById(id).scrollIntoView({ behavior: 'smooth' }); }); jump.append(a);
    const sec = buildSection(s, k, { id, head: true });
    const bib = botonBiblia(s.ref); if (bib) sec.append(bib);   // también aquí (Juan, 28 dic)
    v.append(sec);
  });
  const santo = getSanto(day.date); if (santo) v.append(santoContenido(santo, true));
  v.append(el('p', 'src', 'Fuente: Archidiócesis de Madrid · archimadrid.org'));
  refreshSecButtons();
}
function setView(vw) {
  state.view = vw;
  $('#tabCards').setAttribute('aria-selected', vw === 'cards'); $('#tabRead').setAttribute('aria-selected', vw === 'read');
  $('#viewReader').classList.toggle('hidden', vw !== 'cards'); $('#viewRead').classList.toggle('hidden', vw !== 'read');
  try { localStorage.setItem('pl-view', vw); } catch {}
  if (vw === 'cards') requestAnimationFrame(() => { goCard(reader.idx, false); fitTrack(); });
}
$('#tabCards').addEventListener('click', () => setView('cards'));
$('#tabRead').addEventListener('click', () => setView('read'));
$('#todayBtn').addEventListener('click', () => { state.date = todayISO(); state.mass = 0; render(); });
