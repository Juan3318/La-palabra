/* voz.js — Lectura en voz alta.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- escuchar las lecturas ---------- */
const audio = { state: 'idle', rate: 1, ids: [], gen: 0 };
const RATES = [0.9, 1, 1.15];   // de más despacio a más deprisa
// El santo se escucha con su propio botón y no entra en «Escuchar las lecturas» (A39)
function lineasSanto() {
  const s = getSanto(state.date); if (!s) return [];
  return [s.nombre + '.', s.subtitulo && s.subtitulo + '.', ...String(s.bio || '').split(/\n\n+/), s.frase, invocacionSanto(s)]
    .map(x => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean).map(text => ({ text, id: 'secsanto' }));
}
function readingLines(only) {
  if (only === 'santo') return lineasSanto();
  const day = allDays().find(d => d.date === state.date); if (!day) return [];
  const mass = day.masses[state.mass] || day.masses[0];
  const out = []; const push = (text, k) => { text = text.replace(/\s+/g, ' ').trim(); if (!text) return;
    while (text.length > 1800) { let cut = text.lastIndexOf('. ', 1800); if (cut < 400) cut = 1800; out.push({ text: text.slice(0, cut + 1), id: 'sec' + k }); text = text.slice(cut + 1).trim(); }
    out.push({ text, id: 'sec' + k }); };
  visSecs(mass).forEach((s, k) => {
    if (only != null && only !== k) return;
    const isEv = s.name.startsWith('Evangelio');
    push(`${s.name.replace(' (forma breve)', '')}. ${s.ref ? s.ref.replace(/\s+\d+\s*,.*$/, '') + '.' : ''}`, k);
    if (s.antiphon) push('R. ' + s.antiphon, k);
    if (s.kind === 'prose') s.body.forEach(p => push(p, k));
    else s.body.forEach(st => push(st.join(' ') + (s.antiphon ? ' ' + s.antiphon : ''), k));
    if (s.kind === 'prose') push(isEv ? 'Palabra del Señor.' : 'Palabra de Dios.', k);
  });
  return out;
}
function markNow(id) {
  document.querySelectorAll('#viewRead section.now').forEach(e => e.classList.remove('now'));
  const sec = id && document.getElementById(id);
  if (id && state.view === 'cards' && audio.only == null) goCard(Number(id.slice(3)));
  if (id === 'secsanto') $('#pNow').textContent = 'Leyendo: el santo del día';
  if (sec) { sec.classList.add('now'); const h = sec.querySelector('h2'); $('#pNow').textContent = h ? 'Leyendo: ' + h.textContent : ''; if (state.view === 'read' && audio.only == null) sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
function setPlayUI(st) {
  audio.state = st;
  if (st === 'idle') audio.only = null;
  refreshSecButtons();
  const on = st !== 'idle' && audio.only == null;
  // Los mandos de abajo valen para lo que esté sonando, sea todo o una sola lectura
  const suena = st !== 'idle';
  $('#pPlay').classList.toggle('on', suena);
  $('#pPlay span').textContent = !suena ? 'Escuchar todo' : st === 'paused' ? 'Continuar' : 'Pausa';
  $('#pPlay svg').innerHTML = suena && (st === 'speaking' || st === 'starting') ? '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>' : '<path d="M8 5v14l11-7z" fill="currentColor"/>';
  $('#pStop').classList.toggle('hidden', st === 'idle');
  $('#player').classList.toggle('hidden', st === 'idle');
  $('#pPlay').classList.toggle('hidden', st === 'idle');
  const nl = $('#navListen'); nl.classList.toggle('on', on); nl.setAttribute('aria-pressed', on);
  nl.querySelector('span').textContent = !on ? 'Escuchar' : st === 'paused' ? 'Seguir' : 'Pausa';
  if (!suena) $('#pNow').textContent = '';
  if (st === 'idle') markNow(null);
}
function refreshSecButtons() {
  const playing = audio.state !== 'idle';
  document.querySelectorAll('[data-play]').forEach(b => {
    const mine = playing && String(audio.only) === b.dataset.play;
    b.classList.toggle('on', mine);
    b.querySelector('span').textContent = mine ? 'Parar' : 'Escuchar';
    b.querySelector('svg').innerHTML = mine ? '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>' : '<path d="M8 5v14l11-7z" fill="currentColor"/>';
  });
}
function secPlayBtn(k, label) {
  const b = document.createElement('button'); b.className = 'splay'; b.dataset.play = k; b.setAttribute('aria-label', 'Escuchar ' + label);
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><span></span>';
  b.addEventListener('click', async () => {
    if (audio.state !== 'idle' && audio.only === k) return stopReading();
    if (audio.state !== 'idle') await stopReading();
    startReading(k);
  });
  return b;
}
/* «Parar» la voz del móvil apuntando cuándo: justo después, el iPhone descarta lo que se le pida leer */
function hush() { audio.lastCancel = Date.now(); speechSynthesis.cancel(); }
function webVoice() { const vs = speechSynthesis.getVoices(); return vs.find(v => /^es[-_]ES/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null; }
async function startReading(only = null, desde = 0) {
  const lines = readingLines(only); if (!lines.length) return;
  contar('escuchar');
  audio.day = state.date + state.mass + state.alt; audio.only = only; audio.rehacer = false;
  const gen = ++audio.gen;
  /* Voz del propio móvil. Tres precauciones por el Safari del iPhone:
     - Los párrafos se leen de uno en uno (al acabar uno, se manda el siguiente), en vez de
       mandarlos todos a la cola a la vez, que en el iPhone falla a veces.
     - Solo se manda «parar» si de verdad está hablando, y entonces se espera un momento antes
       de volver a hablar: «parar» seguido al instante de «hablar» hace que el iPhone descarte la lectura.
     - Vigilante: si en 4 segundos no ha empezado, se avisa en vez de quedarse en silencio. */
  const ss = speechSynthesis, v = webVoice();
  audio.utts = []; audio.started = false; const retried = new Set();
  const speakAt = i => {
    if (gen !== audio.gen) return;
    if (i >= lines.length) { setPlayUI('idle'); return; }
    audio.linea = i;
    const l = lines[i];
    const u = new SpeechSynthesisUtterance(l.text); u.lang = 'es-ES'; if (v) u.voice = v; u.rate = audio.rate;
    u.onstart = () => { if (gen !== audio.gen) return; audio.started = true; if (audio.state !== 'paused') setPlayUI('speaking'); markNow(l.id); };
    u.onend = () => speakAt(i + 1);
    u.onerror = e => {
      if (gen !== audio.gen) return;
      // Descartado por el móvil sin que lo hayamos pedido: se reintenta una vez
      if (e.error === 'interrupted' || e.error === 'canceled') { if (!retried.has(i)) { retried.add(i); setTimeout(() => speakAt(i), 200); } return; }
      audio.gen++; hush(); setPlayUI('idle'); console.warn('voz', e.error);
      msg('Este móvil no ha podido leer en voz alta.', true);
    };
    audio.utts[i] = u;   // se guarda para que el navegador no la descarte antes de leerla
    ss.speak(u);
  };
  setPlayUI('starting');
  if (ss.speaking || ss.pending) hush();
  const wait = 180 - (Date.now() - (audio.lastCancel || 0));
  if (wait > 0) setTimeout(() => speakAt(desde), wait); else speakAt(desde);
  // En el iPhone, la voz del navegador no suena con el interruptor de silencio activado
  if (/iPhone|iPad/.test(navigator.userAgent)) {
    let n = 0; try { n = Number(localStorage.getItem('pl-voz-aviso')) || 0; } catch {}
    if (n < 2) { msg('Si no oyes nada, quita el modo silencio del iPhone (interruptor lateral) y sube el volumen.'); try { localStorage.setItem('pl-voz-aviso', n + 1); } catch {} }
  }
  setTimeout(() => {
    if (gen !== audio.gen || audio.started) return;
    audio.gen++; hush(); setPlayUI('idle');
    msg('La voz no ha arrancado. Vuelve a tocar «Escuchar». Si sigue sin sonar, cierra la app y ábrela de nuevo.', true);
  }, 4000);
}
async function stopReading() {
  audio.gen++;
  if ('speechSynthesis' in window) hush();
  setPlayUI('idle');
}
$('#pPlay').addEventListener('click', async () => {
  if (audio.state === 'idle') return startReading();
  if (audio.state === 'paused' && audio.rehacer) { const o = audio.only, i = audio.linea; await stopReading(); return startReading(o, i); }   // se cambió la velocidad en pausa
  if (audio.state === 'paused') { speechSynthesis.resume(); setPlayUI('speaking'); } else { speechSynthesis.pause(); setPlayUI('paused'); }
});
$('#pStop').addEventListener('click', stopReading);
// En los extremos el botón se apaga con aria-disabled, no con disabled, para que no se pierda el foco
function pintarVelocidad() {
  const i = RATES.indexOf(audio.rate);
  $('#pLento').setAttribute('aria-disabled', i === 0); $('#pRapido').setAttribute('aria-disabled', i === RATES.length - 1);
}
/* Al cambiar la velocidad se sigue por el párrafo que se estaba leyendo, no desde el principio */
function cambiarVelocidad(paso) {
  const i = RATES.indexOf(audio.rate) + paso; if (i < 0 || i >= RATES.length) return;
  audio.rate = RATES[i]; pintarVelocidad();
  $('#pVel').textContent = ['Velocidad: despacio', 'Velocidad: normal', 'Velocidad: deprisa'][i];
  try { localStorage.setItem('pl-rate', audio.rate); } catch {}
  if (audio.state === 'paused') { audio.rehacer = true; return; }
  if (audio.state !== 'idle') { const o = audio.only, n = audio.linea || 0; stopReading().then(() => startReading(o, n)); }
}
$('#pLento').addEventListener('click', () => cambiarVelocidad(-1));
$('#pRapido').addEventListener('click', () => cambiarVelocidad(1));
try { const r = Number(localStorage.getItem('pl-rate')); if (RATES.includes(r)) audio.rate = r; } catch {}
pintarVelocidad();
if ('speechSynthesis' in window) speechSynthesis.getVoices(); else $('#navListen').disabled = true;
$('#navListen').addEventListener('click', () => { if (state.screen !== 'leer' && audio.state === 'idle') openReader(0); if (audio.state !== 'idle' && audio.only != null) stopReading().then(() => startReading()); else $('#pPlay').click(); });
