/* datos.js — Datos: guardar los meses en el móvil, arranque y carga de un PDF nuevo.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- caché local (IndexedDB) ---------- */
const idb = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('lecturas', 2);
    // El almacén 'refl' guardaba las reflexiones (ya retiradas); se mantiene para no alterar las bases de datos existentes.
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('months')) d.createObjectStore('months'); if (!d.objectStoreNames.contains('refl')) d.createObjectStore('refl'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn, store = 'months') => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(store, mode); const st = t.objectStore(store); const r = fn(st); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); };
  const allOf = async store => { try { const db = await open(); return await new Promise(res => { const out = {}; const c = db.transaction(store).objectStore(store).openCursor(); c.onsuccess = () => { const k = c.result; if (k) { out[k.key] = k.value; k.continue(); } else res(out); }; c.onerror = () => res({}); }); } catch { return {}; } };
  return {
    all: async () => { try { const db = await open(); return await new Promise(res => { const out = {}; const c = db.transaction('months').objectStore('months').openCursor(); c.onsuccess = () => { const k = c.result; if (k) { out[k.key] = k.value; k.continue(); } else res(out); }; c.onerror = () => res({}); }); } catch { return {}; } },
    put: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => {}),
    del: k => tx('readwrite', s => s.delete(k)).catch(() => {})
  };
})();

function addMonth(days, source) {
  // Recalcula el color litúrgico (así los meses ya guardados recogen las mejoras del lector)
  LM.separarMisas(days);
  days.forEach(d => d.masses.forEach(ms => { ms.color = LM.colorFor(ms); }));
  const key = days[0].date.slice(0, 7);
  const prev = state.months[key];
  if (prev && prev.created > source.created) return key;
  state.months[key] = { key, days, ...source };
  return key;
}

async function boot() {
  const cached = await idb.all();
  for (const v of Object.values(cached)) addMonth(v.days, { id: v.id, created: v.created, warns: v.warns || LM.check(v.days) });
  if (Object.keys(state.months).length) state.booting = false;
  state.buscando = true; render();
  try { await autoMonths(); } finally { state.booting = false; state.buscando = false; render(); }
}
async function onPick(ev) {
  const f = ev.target.files[0]; ev.target.value = '';
  if (!f) return;
  msg('Leyendo el PDF…');
  try {
    const days = await parseBuffer(await f.arrayBuffer());
    const mk = days[0].date.slice(0, 7), prevM = state.months[mk];
    const [py, pm] = mk.split('-').map(Number), mName = `${MESES[pm - 1]} de ${py}`;
    if (prevM && JSON.stringify(prevM.days) === JSON.stringify(days)) {
      msg(`Este PDF ya estaba cargado (${mName}).`, true);
      state.date = days.find(d => d.date === todayISO()) ? todayISO() : state.date; render(); return;
    }
    const replacing = !!prevM;
    const id = 'local-' + Date.now(), created = new Date().toISOString();
    if (replacing) delete state.months[mk];
    const key = addMonth(days, { id, created });
    const warns = LM.check(days); state.months[key].warns = warns;
    idb.put(key, { id, created, days, warns });
    const [y, m] = key.split('-').map(Number);
    if (replacing && !warns.length) msg(`Ya tenías ${mName}, pero este PDF es distinto: lo he sustituido por el nuevo.`);
    else msg(warns.length ? `Cargado ${MESES[m - 1]}, con ${warns.length} aviso${warns.length > 1 ? 's' : ''}: míralos en «Más → Lecturas cargadas».` : `Cargado: ${MESES[m - 1]} de ${y}. Revisado: los ${days.length} días están completos.`, warns.length > 0);
    if (warns.length) $('#months').open = true;
    state.booting = false;
    const t0 = todayISO();
    state.date = days.find(d => d.date === t0) ? t0 : (t0 < days[0].date ? days[0].date : days[days.length - 1].date);
    state.mass = 0; render();
  } catch (e) { msg(e.message || 'No se pudo leer el PDF.', true); render(); }
}
document.querySelectorAll('.pick').forEach(i => i.addEventListener('change', onPick));

function visSecs(mass) {
  const out = [];
  for (const s of mass.sections) {
    if (!s.alt) { out.push(s); continue; }
    if (!state.alt) continue;
    let i = -1; out.forEach((x, j) => { if (x.name === s.name && !x._alt) i = j; });
    if (i >= 0) out[i] = { ...s, _alt: true, title: s.title || out[i].title, name: s.name + (s.alt === 'breve' ? ' (forma breve)' : '') };
  }
  return out;
}
const altKind = mass => { const a = mass.sections.filter(s => s.alt); return !a.length ? null : a.some(s => s.alt === 'breve') ? 'breve' : 'obien'; };
/* ---------- lecturas publicadas por jTrifón: llegan solas ----------
   jTrifón sube a GitHub, a la carpeta data/pdf/, el PDF de cada mes tal como lo descarga de
   archimadrid (por ejemplo «Enero_2027.pdf»). Al abrir la app con conexión, cada móvil busca el PDF
   del mes en curso y el del siguiente; si existe y aún no lo tiene, lo descarga y lo lee, igual que si
   lo hubiera cargado a mano. Un mes cargado a mano no se toca. */
let autoLast = 0;
function pdfNames(y, m) {
  const mes = MESES[m - 1];
  return [`${mes[0].toUpperCase() + mes.slice(1)}_${y}.pdf`, `${mes}_${y}.pdf`, `${y}-${String(m).padStart(2, '0')}.pdf`];
}
async function autoMonths() {
  state.sinRed = !navigator.onLine;   // para decir en la portada por qué faltan
  if (state.sinRed) return;
  autoLast = Date.now();
  const t = parseISO(todayISO());
  const wanted = [0, 1].map(k => new Date(t.getFullYear(), t.getMonth() + k, 1));
  let llegan = false;
  for (const [k, d] of wanted.entries()) {
    const y = d.getFullYear(), m = d.getMonth() + 1, key = `${y}-${String(m).padStart(2, '0')}`;
    if (state.months[key]) continue;   // ya lo tiene (descargado o cargado a mano)
    for (const name of pdfNames(y, m)) {
      try {
        let res; try { res = await fetch('data/pdf/' + encodeURIComponent(name), { cache: 'no-cache' }); } catch (e) { if (!k) state.sinRed = true; throw e; }
        if (!res.ok) continue;         // aún no publicado con este nombre
        const days = await parseBuffer(await res.arrayBuffer());
        const real = days[0].date.slice(0, 7);
        if (real !== key) console.warn(`data/pdf/${name} contiene en realidad ${real}`);
        if (state.months[real]) break;
        const id = 'repo:' + name, created = new Date().toISOString();
        addMonth(days, { id, created });
        const warns = LM.check(days); state.months[real].warns = warns;
        idb.put(real, { id, created, days, warns });
        llegan = true;
        break;
      } catch (e) { console.warn('Descarga automática de', name, e); }
    }
  }
  // Llegan en silencio, sin aviso (Juan, 26 dic 2026). Qué meses hay publicados lo ve el administrador en su perfil.
  if (llegan) { state.booting = false; render(); }
}
// Si la app se queda abierta en segundo plano, vuelve a mirar al recuperarla (como mucho cada 6 horas)
// Si lo que falta es lo de hoy, no espera: mira en cuanto se vuelve a la app (como mucho cada minuto) o vuelve la red
document.addEventListener('visibilitychange', () => {
  if (document.hidden || state.booting) return;
  if (faltaHoy()) { if (Date.now() - autoLast > 60e3) buscarLecturas(); }
  else if (Date.now() - autoLast > 6 * 3600e3) autoMonths();
});
addEventListener('online', () => { if (!state.booting && faltaHoy()) buscarLecturas(); });
async function buscarLecturas() {
  if (state.buscando) return;
  state.buscando = true; pintarFaltan();
  try { await autoMonths(); } finally { state.buscando = false; }
  if (faltaHoy()) pintarFaltan(); else render();
}

function allDays() { return Object.values(state.months).sort((a, b) => a.key < b.key ? -1 : 1).flatMap(m => m.days); }
const faltaHoy = () => !allDays().some(d => d.date === todayISO());
/* El día que se está viendo. Si es hoy y aún no hay lecturas, un día sin lecturas: así se puede rezar y ver el santo igual */
function diaVisto() {
  const d = allDays().find(x => x.date === state.date);
  if (d || !state.date || state.date !== todayISO()) return d;
  return { date: state.date, falta: true, masses: [{ celebration: '', color: '', season: '', sections: [] }] };
}
