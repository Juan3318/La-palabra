/* reflexiones.js — Reflexiones «Para vivir hoy»: guardarlas y editarlas.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- reflexiones (Para vivir hoy) ---------- */
const reflKey = () => `${state.date}_${state.mass}${state.alt ? '_alt' : ''}`;
const getRefl = () => state.refl[reflKey()] || null;
async function loadRefl(key) {
  if (key in state.refl) return;
  state.refl[key] = null;
  let v = null;
  if (state.db) { try { const s = await state.db.doc('reflexiones/' + key).get(); if (s.exists) v = s.data(); } catch (e) { console.warn(e); } }
  if (!v) { const all = await idb.allRefl(); v = all[key] || null; }
  if (v) { state.refl[key] = v; if (key === reflKey()) { drawCurrent(); renderReflPanel(); } if (key.startsWith(todayISO())) prepareWeek(); }
  else if (key === reflKey() && state.sample && !state.autoTried[key] && !pendingWeek.has(key)) { state.autoTried[key] = true; generateRefl(); }
}
async function saveRefl(key, v) {
  state.refl[key] = v;
  idb.putRefl(key, v);
  if (state.db) { try { await state.db.doc('reflexiones/' + key).set(JSON.parse(JSON.stringify(v))); } catch (e) { console.warn(e); } }
}
const RULES = `Para cada lectura escribe una frase breve titulada «Para vivir hoy»: una invitación concreta a llevar a la vida de hoy el mensaje de ESA lectura.
Reglas para cada frase:
- Español de España, segunda persona del singular, entre 10 y 22 palabras.
- Fiel a la fe y a la enseñanza de la Iglesia católica; sin interpretaciones dudosas.
- Sencilla, cálida y concreta (un gesto, una actitud para hoy); nada cursi, sin frases hechas, sin emojis, sin comillas, sin exclamaciones en cadena.
- No copies el texto bíblico; inspírate en él con tus palabras.
- Para la Aclamación antes del Evangelio no escribas frase: pon "" en frase.
Escribe también "dia": una frase con las mismas reglas que una todo el mensaje del día.
Para cada lectura elige además el tema visual que mejor la evoca, solo de esta lista: ${'luz, agua, camino, monte, trigo, cielo, fuego, arbol, desierto, ciudad, cruz, corazon'}.`;
function secsText(sections, max) {
  return sections.map((s, k) => {
    const txt = s.kind === 'prose' ? s.body.join(' ') : s.body.map(st => st.join(' / ')).join(' // ');
    return `[${k + 1}] ${s.name}${s.title ? ' — «' + s.title + '»' : ''}${s.ref ? ' (' + s.ref + ')' : ''}\n${s.antiphon ? 'R. ' + s.antiphon + '\n' : ''}${txt.slice(0, max)}`;
  }).join('\n\n');
}
function buildPrompt(day, mass) {
  return `Vas a acompañar las lecturas de la misa católica del ${longDate(day.date)} (${mass.celebration}; ${mass.season}).

${RULES}

Responde solo con JSON, con una entrada por lectura y en el mismo orden:
{"dia":"...","lecturas":[{"n":1,"frase":"...","tema":"luz"}]}

Lecturas:

${secsText(visSecs(mass), 2600)}`;
}
function itemsFrom(sections, lecturas) {
  return sections.map((s, k) => {
    const it = (Array.isArray(lecturas) && (lecturas.find(z => Number(z && z.n) === k + 1) || lecturas[k])) || {};
    return { frase: s.name === 'Aclamación' ? '' : String(it.frase || '').trim(), tema: TEMAS.includes(it.tema) ? it.tema : guessTheme(s) };
  });
}
/* Prepara de una vez las reflexiones de los próximos días */
let weekDone = false; const pendingWeek = new Set();
async function prepareWeek() {
  if (weekDone || !state.sample) return; weekDone = true;
  const t = todayISO(); const days = allDays().filter(d => d.date > t).slice(0, 6);
  const todo = []; const cachedR = await idb.allRefl();
  for (const d of days) {
    const key = `${d.date}_0`; if (state.refl[key]) continue;
    let v = null;
    if (state.db) { try { const s = await state.db.doc('reflexiones/' + key).get(); if (s.exists) v = s.data(); } catch {} }
    if (!v) v = cachedR[key] || null;
    if (v) state.refl[key] = v; else { todo.push(d); pendingWeek.add(key); }
  }
  if (!todo.length) return;
  const base = d => d.masses[0].sections.filter(s => !s.alt);
  const prompt = `Vas a acompañar las lecturas de la misa católica de varios días.

${RULES}

Responde solo con JSON, con una entrada por día y, dentro, una entrada por lectura en el mismo orden:
{"dias":[{"fecha":"AAAA-MM-DD","dia":"...","lecturas":[{"n":1,"frase":"...","tema":"luz"}]}]}

` + todo.map(d => `=== DÍA ${d.date} (${d.masses[0].celebration}) ===\n${secsText(base(d), 1100)}`).join('\n\n');
  try {
    const r = await state.sample.json(prompt, { cache: false });
    const arr = (r && Array.isArray(r.dias)) ? r.dias : [];
    for (const [i, d] of todo.entries()) {
      const e = arr.find(z => z && z.fecha === d.date) || arr[i]; if (!e) continue;
      const key = `${d.date}_0`;
      await saveRefl(key, { dia: String(e.dia || '').trim(), items: itemsFrom(base(d), e.lecturas), reviewed: true, auto: true, updated: new Date().toISOString() });
      if (key === reflKey()) drawCurrent();
    }
  } catch (e) { console.warn('semana', e); }
  finally {
    for (const d of todo) { const key = `${d.date}_0`; pendingWeek.delete(key); if (!state.refl[key]) { delete state.autoTried[key]; delete state.refl[key]; if (key === reflKey()) loadRefl(key); } }
  }
}
let genCtl = null;
async function generateRefl() {
  if (!state.sample) return;
  const days = allDays(); const day = days.find(d => d.date === state.date); const mass = day.masses[state.mass] || day.masses[0];
  const key = reflKey();
  genCtl?.abort(); genCtl = new AbortController();
  state.generating = key; renderReflPanel();
  try {
    const r = await state.sample.json(buildPrompt(day, mass), { signal: genCtl.signal, cache: false });
    const items = itemsFrom(visSecs(mass), r && r.lecturas);
    await saveRefl(key, { dia: String((r && r.dia) || '').trim(), items, reviewed: true, auto: true, updated: new Date().toISOString() });
    if (key === reflKey()) drawCurrent();
    prepareWeek();
  } catch (e) {
    if (e && e.code === 'cancelled') {}
    else if (e && ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(e.code)) { state.sample = null; }
    else console.warn('reflexiones', e);
  } finally { if (state.generating === key) state.generating = null; renderReflPanel(); }
}
function renderReflPanel() {
  const box = $('#refl'); if (!box) return;
  const days = allDays(); const day = days.find(d => d.date === state.date); if (!day) return;
  const mass = day.masses[state.mass] || day.masses[0];
  const key = reflKey(); const v = getRefl();
  const st = $('#reflStatus'); const list = $('#reflList'); list.innerHTML = '';
  $('#reflGen').classList.toggle('hidden', !state.sample);
  $('#reflGen').textContent = v ? 'Generar otras' : 'Generar reflexiones';
  $('#reflGen').disabled = state.generating === key;
  $('#reflOk').classList.add('hidden');
  if (state.generating === key) { st.textContent = 'Escribiendo las reflexiones del día…'; st.className = 'rstat busy'; }
  else if (!v) { st.textContent = state.sample ? 'Aún no hay reflexiones para este día.' : 'Escribe aquí tus propias reflexiones para este día.'; st.className = 'rstat'; }
  else { st.textContent = v.auto ? 'Generadas automáticamente. Puedes cambiarlas cuando quieras.' : 'Escritas por ti.'; st.className = 'rstat ok'; }
  const field = (label, val, k) => {
    const wrapEl = document.createElement('label'); wrapEl.className = 'rf';
    const s = document.createElement('span'); s.textContent = label;
    const ta = document.createElement('textarea'); ta.rows = 3; ta.value = val || ''; ta.dataset.k = k;
    ta.placeholder = 'Para vivir hoy…';
    wrapEl.append(s, ta); list.append(wrapEl);
  };
  if (state.generating === key) return;
  field('Del día (portada)', v ? v.dia : '', 'dia');
  visSecs(mass).forEach((s, k) => { if (s.name !== 'Aclamación') field(s.name, v && v.items[k] ? v.items[k].frase : '', k); });
}
async function saveEdits() {
  const days = allDays(); const day = days.find(d => d.date === state.date); const mass = day.masses[state.mass] || day.masses[0];
  const key = reflKey(); const old = getRefl();
  const v = { dia: '', items: visSecs(mass).map((s, k) => ({ frase: '', tema: old && old.items[k] ? old.items[k].tema : guessTheme(s) })), reviewed: true, auto: old ? old.auto : false, updated: new Date().toISOString() };
  document.querySelectorAll('#reflList textarea').forEach(ta => { const t = ta.value.trim().replace(/\s+/g, ' '); if (ta.dataset.k === 'dia') v.dia = t; else v.items[Number(ta.dataset.k)].frase = t; });
  await saveRefl(key, v); drawCurrent(); renderReflPanel(); msg('Reflexiones guardadas.');
}
function drawCurrent() {
  const day = allDays().find(d => d.date === state.date); if (!day) return;
  const mass = day.masses[state.mass] || day.masses[0];
  invalidateCards(); renderRead(day, mass); renderReader(day, mass); renderHeroRefl(); updateWa();
}
function renderHeroRefl() { const v = getRefl(); const el = $('#heroRefl'); el.classList.toggle('hidden', !(v && v.dia)); if (v && v.dia) $('#heroReflT').textContent = v.dia; }

$('#reflSave').addEventListener('click', saveEdits);
