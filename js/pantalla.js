/* pantalla.js — Pantalla principal: cabecera, días, pestañas y vista de texto seguido.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

function render() {
  if (typeof audio !== 'undefined' && audio.state !== 'idle' && audio.day && audio.day !== state.date + state.mass + state.alt) stopReading();
  const days = allDays();
  const t = todayISO();
  const has = days.length > 0;
  $('#loading').classList.toggle('hidden', has || !state.booting);
  $('#empty').classList.toggle('hidden', has || state.booting);
  $('#main').classList.toggle('hidden', !has);
  $('#bar').classList.toggle('hidden', !has);
  $('#months').classList.toggle('hidden', !has);
  renderMonths();
  const tKey = t.slice(0, 7);
  const missing = has && !state.booting && !state.months[tKey] && t > days[days.length - 1].date;
  $('#banner').classList.toggle('hidden', !missing);
  if (missing) { const d = parseISO(t); $('#bannerT').textContent = `Aún no han llegado las lecturas de ${MESES[d.getMonth()]}`; }
  if (!has) { $('#title').textContent = 'Cada día, la Palabra'; $('#cele').textContent = 'Las lecturas de la misa, listas para leer y compartir.'; $('#pill').classList.add('hidden'); $('#frase').classList.add('hidden'); $('#eyebrow').textContent = 'Lecturas de la misa'; return; }
  if (!state.date || !days.find(d => d.date === state.date)) {
    state.date = (days.find(d => d.date === t) || [...days].reverse().find(d => d.date <= t) || days[0]).date; state.mass = 0;
  }
  const day = days.find(d => d.date === state.date);
  const mass = day.masses[state.mass] || day.masses[0];
  const col = COLORS[mass.color] || COLORS.verde;
  const tiempo = tiempoDe(mass.season);
  document.documentElement.style.setProperty('--lit', col[0]); document.documentElement.dataset.tiempo = tiempo;
  requestAnimationFrame(() => { const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = getComputedStyle(document.body).backgroundColor; });
  const dd0 = parseISO(day.date);
  // Cabecera: «Hoy» (solo si es hoy), fecha completa, celebración y, discreto, color y tiempo litúrgico
  const wd = DIAS[dd0.getDay()][0].toUpperCase() + DIAS[dd0.getDay()].slice(1);
  const tNom = { adviento: 'Adviento', navidad: 'Navidad', cuaresma: 'Cuaresma', pascua: 'Pascua', ordinario: 'Tiempo ordinario' }[tiempo];
  $('#eyebrow').textContent = (day.date === t ? 'Hoy · ' : '') + tNom;
  $('#title').textContent = `${wd}, ${dd0.getDate()} de ${MESES[dd0.getMonth()]}`;
  $('#cele').textContent = mass.celebration.replace(/,\s*feria$/i, '');
  $('#pill').classList.remove('hidden'); $('#pill span').textContent = `${col[1]} · ${mass.season.replace(/\s*·\s*(Semana|Ciclo).*$/, '')}${mass.cycle ? ' · Ciclo ' + mass.cycle : ''}`;
  // La frase del Evangelio del día, bajo la luz de la portada
  const ev = visSecs(mass).find(s => s.name.startsWith('Evangelio'));
  $('#frase').classList.toggle('hidden', !(ev && ev.title));
  if (ev && ev.title) { $('#fraseT').textContent = ev.title; $('#fraseR').textContent = ev.ref ? shortRef(ev.ref) : ''; }
  $('#navToday').classList.toggle('on', state.date === t); $('#navToday').setAttribute('aria-current', state.date === t ? 'date' : 'false');
  if ($('#more').open) renderCal();
  $('#todayBtn').classList.toggle('hidden', state.date === t || !days.find(d => d.date === t));
  const strip = $('#days'); strip.innerHTML = '';
  for (const d of days) {
    const b = document.createElement('button');
    const dd = parseISO(d.date);
    b.className = 'day' + (dd.getDay() === 0 ? ' sun' : '') + (d.date === t ? ' today' : ''); b.setAttribute('aria-current', d.date === state.date);
    b.setAttribute('aria-label', longDate(d.date) + (d.date === t ? ', hoy' : ''));
    const w = document.createElement('span'); w.textContent = d.date === t ? 'hoy' : DIAS[dd.getDay()].slice(0, 3);
    const n = document.createElement('b'); n.textContent = dd.getDate();
    const i = document.createElement('i'); i.style.background = (COLORS[d.masses[0].color] || COLORS.verde)[0];
    b.append(w, n, i);
    b.addEventListener('click', () => { state.date = d.date; state.mass = 0; state.alt = false; render(); });
    strip.append(b);
  }
  const cur = strip.querySelector('[aria-current=true]');
  // Centra el día elegido midiendo en pantalla (offsetLeft se mide desde otro contenedor y lo dejaba cortado)
  if (cur) { const a = strip.getBoundingClientRect(), c = cur.getBoundingClientRect(); strip.scrollLeft += (c.left - a.left) - (a.width - c.width) / 2; }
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
  renderRead(day, mass); renderReader(day, mass); invalidateCards(); updateWa();
}

function renderRead(day, mass) {
  const v = $('#viewRead'); v.innerHTML = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const jump = el('nav', 'jump'); v.append(jump);
  const rec = recuerdoDe(day.date); if (rec) v.append(recuerdoBloque(rec, day.date));
  const short = { 'Primera lectura': '1ª lectura', 'Segunda lectura': '2ª lectura', 'Salmo responsorial': 'Salmo' };
  visSecs(mass).forEach((s, k) => {
    const id = 'sec' + k;
    const a = el('a', null, short[s.name] || s.name); a.href = '#'; a.addEventListener('click', e => { e.preventDefault(); document.getElementById(id).scrollIntoView({ behavior: 'smooth' }); }); jump.append(a);
    const sec = buildSection(s, k, { id, head: true });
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
