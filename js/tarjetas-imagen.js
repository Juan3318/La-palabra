/* tarjetas-imagen.js — Tarjetas como imagen para compartir (portada y una por lectura).
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- tarjetas en canvas ---------- */
const W = 1080, PAD = 92, BAND = 176, TOP = 250, BOT = 150, MINH = 1350, MAXH = 1920;
const F = {
  label: '600 30px Inter, sans-serif', small: '500 27px Inter, sans-serif', foot: '400 23px Inter, sans-serif', footB: '600 23px Inter, sans-serif',
  title: 'italic 500 50px "EB Garamond", Georgia, serif', body: '400 35px "Source Serif 4", Georgia, serif',
  bodyB: '600 35px "Source Serif 4", Georgia, serif', big: '500 96px "EB Garamond", Georgia, serif', brand: '600 38px "EB Garamond", Georgia, serif',
  cele: '600 50px "EB Garamond", Georgia, serif', quote: 'italic 500 58px "EB Garamond", Georgia, serif', ref: '400 31px "Source Serif 4", Georgia, serif',
  drop: '600 120px "EB Garamond", Georgia, serif', reflL: '600 23px Inter, sans-serif', refl: 'italic 500 43px "EB Garamond", Georgia, serif'
};
const INK = '#1b1a17', MUTE = '#6b675e';
const AUTOR = 'jTrifón', PARROQUIA = 'PSVP';
/* Insignia «para PSVP» dibujada en las imágenes (borde y texto blancos, sobre fondo oscuro) */
function badge(x, right, y, size) {
  const t1 = 'para ', t2 = PARROQUIA;
  const f1 = `500 ${size}px Inter, sans-serif`, f2 = `600 ${Math.round(size * 1.2)}px "EB Garamond", Georgia, serif`;
  x.font = f1; const w1 = x.measureText(t1).width; x.font = f2; const w2 = x.measureText(t2).width + size * .3;
  const padX = size * .8, h = size * 2, w = w1 + w2 + padX * 2, X = right - w, Y = y - h * .68;
  x.save(); x.shadowColor = 'transparent';
  rrect(x, X, Y, w, h, h / 2); x.fillStyle = 'rgba(255,255,255,.16)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 2; x.stroke();
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = f1; x.fillText(t1, X + padX, y);
  x.font = f2; x.letterSpacing = '0.08em'; x.fillText(t2, X + padX + w1, y + size * .05); x.letterSpacing = '0px'; x.restore();
}
let fontsReady = null;
const ensureFonts = () => fontsReady || (fontsReady = Promise.all(Object.values(F).map(f => document.fonts.load(f).catch(() => {}))).then(() => document.fonts.ready));

function wrap(ctx, text, maxW) {
  const words = String(text).split(' '), out = []; let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
function shortRef(ref) {
  const m = ref.match(/^(.*?)\s(\d+\s*,.*)$/);
  if (!m) return ref;
  const head = m[1];
  if (/^(Sal|Aleluya|Versículo)\b/.test(head) || head.split(' ').length <= 2) return ref.replace(/^Aleluya\s+/, '');
  const toks = head.split(' '); const book = [];
  for (let i = toks.length - 1; i >= 0 && /^[A-ZÁÉÍÓÚ]/.test(toks[i]); i--) book.unshift(toks[i]);
  const n = /primera carta/i.test(head) ? '1 ' : /segunda carta/i.test(head) ? '2 ' : /tercera carta/i.test(head) ? '3 ' : '';
  return (book.length ? n + book.join(' ') : head) + ' ' + m[2];
}

function sectionLines(ctx, s, reflText) {
  const L = []; const width = W - PAD * 2;
  const push = (font, color, text, lh, opts = {}) => { ctx.font = font; wrap(ctx, text, width - (opts.indent || 0) - (opts.box ? 72 : 0)).forEach((t, k) => L.push({ font, color, text: t, lh, x: PAD + (k ? (opts.hang || 0) : 0) + (opts.indent || 0) + (opts.box ? 36 : 0), gap: k ? 0 : (opts.gap || 0), keep: opts.keep, box: opts.box, suffix: null })); };
  if (s.title) push(F.title, INK, s.title, 62, { keep: true });
  if (s.ref) push(F.small, MUTE, s.ref, 40, { gap: s.title ? 18 : 0, keep: true });
  if (s.antiphon) push(F.bodyB, RUBRICA, 'R. ' + s.antiphon, 50, { gap: 34, keep: true });
  const dropIdx = s.kind === 'prose' ? s.body.findIndex((p, i) => i < 2 && p.length > 50 && /^[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(p)) : -1;
  if (s.kind === 'prose') s.body.forEach((p, k) => {
    const m = k === dropIdx && p.match(/^()(\S)(.*)$/s);
    if (!m) return push(F.body, INK, p, 53, { gap: k ? 20 : 34 });
    const lead = m[1] + m[2]; ctx.font = F.drop; const dw = ctx.measureText(lead).width + 16;
    ctx.font = F.body; const words = m[3].split(' '); const lines = []; let line = '';
    for (const w of words) { const lim = lines.length < 2 ? width - dw : width; const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > lim && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line);
    lines.forEach((t, i) => L.push({ font: F.body, color: INK, text: t, lh: 53, x: PAD + (i < 2 ? dw : 0), gap: i ? 0 : 34, keep: i === 0, drop: i === 0 ? lead : null, suffix: null }));
  });
  else s.body.forEach((st, k) => {
    st.forEach((ln, j) => push(F.body, INK, ln, 51, { gap: j ? 0 : (k || !s.antiphon ? 32 : 30), hang: 36 }));
    if (s.antiphon) L[L.length - 1].suffix = 'R.';
  });
  L.push({ cross: true, lh: 46, gap: 18, text: '', x: PAD });
  if (reflText) {
    push(F.reflL, 'ACCENT', 'PARA VIVIR HOY', 34, { gap: 64, keep: true, box: true });
    push(F.refl, INK, reflText, 56, { gap: 12, keep: true, box: true });
  }
  return L;
}
function paginate(L) {
  const pages = []; let cur = [], h = 0; const avail = MAXH - TOP - BOT - 60;
  for (let l of L) {
    const need = l.gap + l.lh;
    if (h + need > avail && cur.length) {
      let carry = [];
      while (cur.length && cur[cur.length - 1].keep) carry.unshift(cur.pop());
      if (!cur.length) { cur = carry; carry = []; }
      pages.push(cur); cur = carry; h = carry.reduce((a, b) => a + b.gap + b.lh, 0);
      if (cur.length && !cur[0].box) cur[0] = { ...cur[0], gap: 0 };
      if (!cur.length && !l.box) l = { ...l, gap: 0 };
    }
    cur.push(l); h += l.gap + l.lh;
  }
  if (cur.length) pages.push(cur);
  const hOf = p => p.reduce((a, b) => a + b.gap + b.lh, 0);
  if (pages.length > 1 && hOf(pages[pages.length - 1]) < 330) { const last = pages.pop(); if (!last[0].box) last[0] = { ...last[0], gap: last[0].lh > 55 ? 0 : 20 }; pages[pages.length - 1] = pages[pages.length - 1].concat(last); }
  return pages;
}
function canvasFor(h) { const c = document.createElement('canvas'); c.width = W; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, h); x.textBaseline = 'alphabetic'; return [c, x]; }
function footer(ctx, h, i, n) {
  ctx.fillStyle = '#e7e2d6'; ctx.fillRect(PAD, h - 118, W - PAD * 2, 2);
  ctx.textAlign = 'left';
  ctx.font = F.footB; ctx.fillStyle = INK; const t1 = 'La Palabra de hoy';
  ctx.fillText(t1, PAD, h - 74); const w1 = ctx.measureText(t1 + ' ').width;
  ctx.font = F.foot; ctx.fillStyle = MUTE; ctx.fillText(`· por ${AUTOR} para ${PARROQUIA}`, PAD + w1, h - 74);
  ctx.fillText('Lecturas: Archidiócesis de Madrid · archimadrid.org', PAD, h - 40);
  ctx.textAlign = 'right'; ctx.fillText(`${i} / ${n}`, W - PAD, h - 74); ctx.textAlign = 'left';
}
function rrect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function bandOverlay(x, h, accent) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(25,18,12,.16)'); g.addColorStop(1, 'rgba(25,18,12,.44)');
  x.globalAlpha = .12; x.fillStyle = accent; x.fillRect(0, 0, W, h); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, W, h);
}

function drawCover(day, mass, accent, colName, sections, refl, theme) {
  const [c, x] = canvasFor(MINH + 500);
  const d = parseISO(day.date);
  const sc0 = sceneImage(mass, W, 460); const v0 = veilFor(sc0, .05);
  x.drawImage(sc0, 0, 0); shadeLeft(x, W, 460, .62); drawVeil(x, W, 460, v0);
  x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 14;
  x.fillStyle = '#fff'; x.font = F.brand; x.fillText('La Palabra de hoy', PAD, 112);
  badge(x, W - PAD, 108, 26);
  x.fillStyle = '#fff'; x.font = F.big; x.fillText(`${d.getDate()} de ${MESES[d.getMonth()]}`, PAD, 262);
  x.font = F.small; x.fillStyle = 'rgba(255,255,255,.92)';
  x.fillText(`${DIAS[d.getDay()][0].toUpperCase() + DIAS[d.getDay()].slice(1)} · ${d.getFullYear()} · ${mass.season.replace(/\s*·\s*Ciclo.*$/, '')}${mass.cycle ? ' · Ciclo ' + mass.cycle : ''}`, PAD, 338);
  x.beginPath(); x.arc(PAD + 12, 396, 12, 0, 7); x.fillStyle = '#fff'; x.fill();
  x.fillStyle = 'rgba(255,255,255,.92)'; x.fillText(`Color litúrgico: ${colName}`, PAD + 36, 406);
  x.shadowBlur = 0; x.shadowColor = 'transparent';
  let y = 552; x.fillStyle = INK; x.font = F.cele;
  wrap(x, mass.celebration, W - PAD * 2).slice(0, 3).forEach(t => { x.fillText(t, PAD, y); y += 60; });
  const ev = sections.find(s => s.name.startsWith('Evangelio'));
  if (ev && ev.title) {
    y += 36; x.fillStyle = accent; x.font = '500 140px "EB Garamond", Georgia, serif'; x.fillText('“', PAD - 8, y + 70);
    x.font = F.quote; x.fillStyle = INK; y += 20;
    wrap(x, ev.title, W - PAD * 2 - 70).slice(0, 4).forEach(t => { x.fillText(t, PAD + 70, y + 40); y += 68; });
    y += 20;
  }
  if (refl && refl.dia) {
    x.font = F.refl; const lines = wrap(x, refl.dia, W - PAD * 2 - 72);
    const bh = 34 + 40 + lines.length * 56 + 34;
    y += 24; rrect(x, PAD, y, W - PAD * 2, bh, 22); x.globalAlpha = .09; x.fillStyle = accent; x.fill(); x.globalAlpha = 1;
    x.fillStyle = accent; x.fillRect(PAD, y + 22, 5, bh - 44);
    x.font = F.reflL; x.fillText('PARA VIVIR HOY', PAD + 36, y + 58);
    x.font = F.refl; x.fillStyle = INK; lines.forEach((t, k) => x.fillText(t, PAD + 36, y + 58 + 52 + k * 56));
    y += bh + 20;
  }
  y += 40;
  sections.filter(s => s.ref).forEach(s => {
    x.font = '600 25px Inter, sans-serif'; x.fillStyle = accent; x.fillText(s.name, PAD, y);
    x.font = F.ref; x.fillStyle = INK; x.textAlign = 'right'; x.fillText(shortRef(s.ref), W - PAD, y); x.textAlign = 'left';
    y += 56;
  });
  const h = Math.max(1080, y + BOT);
  const [out, o] = canvasFor(h); o.drawImage(c, 0, 0, W, h, 0, 0, W, h);
  return out;
}


let drawSeq = 0;
async function drawCards(day, mass) {
  const seq = ++drawSeq;
  if (!state.cards.length) $('#cards').innerHTML = '<div class="skel" style="flex:1"></div>';
  await ensureFonts();
  if (seq !== drawSeq) return;
  const col = COLORS[mass.color] || COLORS.verde, accent = col[0];
  const refl = getRefl();
  const themes = visSecs(mass).map((s, k) => (refl && refl.items[k] && TEMAS.includes(refl.items[k].tema)) ? refl.items[k].tema : guessTheme(s));
  const scratch = canvasFor(10)[1];
  const pages = [];
  visSecs(mass).forEach((s, k) => {
    const pg = paginate(sectionLines(scratch, s, refl && refl.items[k] ? refl.items[k].frase : ''));
    pg.forEach((p, j) => pages.push({ s, k, lines: p, cont: j > 0, more: j < pg.length - 1 }));
  });
  const total = pages.length + 1;
  const evIdx = visSecs(mass).findIndex(s => s.name.startsWith('Evangelio'));
  const canvases = [{ c: drawCover(day, mass, accent, col[1], visSecs(mass), refl, themes[evIdx] || 'luz'), name: 'Portada' }];
  const bands = {};
  pages.forEach((p, k) => {
    const used = p.lines.reduce((a, l) => a + l.gap + l.lh, 0);
    const h = Math.max(1080, TOP + used + BOT + (p.more ? 70 : 30));
    const [c, x] = canvasFor(h);
    bands.b = bands.b || sceneImage(mass, W, BAND, { k: .42, ax: W * .78, ay: BAND * .97 });
    x.drawImage(bands.b, 0, 0); shadeLeft(x, W, BAND, .62);
    x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 12;
    x.font = F.label; x.fillStyle = '#fff'; x.fillText(p.s.name + (p.cont ? ' (continuación)' : ''), PAD, 92);
    x.font = F.foot; x.fillStyle = 'rgba(255,255,255,.88)';
    const d = parseISO(day.date); x.fillText(`${DIAS[d.getDay()][0].toUpperCase() + DIAS[d.getDay()].slice(1)}, ${d.getDate()} de ${MESES[d.getMonth()]}`, PAD, 132);
    x.shadowBlur = 0; x.shadowColor = 'transparent';
    let y = TOP - 40; const pos = [];
    for (const l of p.lines) { y += l.gap + l.lh; pos.push(y); }
    const bi = p.lines.map((l, i) => l.box ? i : -1).filter(i => i >= 0);
    if (bi.length) {
      const y0 = pos[bi[0]] - p.lines[bi[0]].lh - 22, y1 = pos[bi[bi.length - 1]] + 18;
      rrect(x, PAD, y0, W - PAD * 2, y1 - y0, 22); x.globalAlpha = .09; x.fillStyle = accent; x.fill(); x.globalAlpha = 1;
      x.fillStyle = accent; x.fillRect(PAD, y0 + 22, 5, y1 - y0 - 44);
    }
    p.lines.forEach((l, i) => {
      if (l.cross) { const cx = W / 2, cy = pos[i] - 10, h = 26; x.fillStyle = RUBRICA; x.fillRect(cx - 2.5, cy - h, 5, h); x.fillRect(cx - 9, cy - h * .72, 18, 5); return; }
      x.font = l.font; x.fillStyle = l.color === 'ACCENT' ? accent : l.color;
      x.fillText(l.text, l.x, pos[i] - 14);
      if (l.drop) { x.font = F.drop; x.fillStyle = RUBRICA; x.fillText(l.drop, PAD - 4, pos[i] - 14 + 53); }
      if (l.suffix) { const w = x.measureText(l.text + ' ').width; x.font = F.bodyB; x.fillStyle = RUBRICA; x.fillText(l.suffix, l.x + w, pos[i] - 14); }
    });
    if (p.more) { x.font = 'italic 400 28px "Source Serif 4", Georgia, serif'; x.fillStyle = MUTE; x.textAlign = 'right'; x.fillText('continúa →', W - PAD, y + 50); x.textAlign = 'left'; }
    footer(x, h, k + 2, total);
    canvases.push({ c, k: p.k, name: p.s.name + (p.cont ? ' (cont.)' : '') });
  });
  footer(canvases[0].c.getContext('2d'), canvases[0].c.height, 1, total);
  if (seq !== drawSeq) return;
  state.cards = canvases;
  const box = $('#cards'); const keepLeft = box.dataset.key === day.date + state.mass ? box.scrollLeft : 0; box.dataset.key = day.date + state.mass; box.innerHTML = '';
  canvases.forEach((cv, k) => {
    const fig = document.createElement('figure');
    const img = document.createElement('img'); img.alt = cv.name; img.src = cv.c.toDataURL('image/jpeg', .9);
    const cap = document.createElement('figcaption');
    const t = document.createElement('span'); t.textContent = `${k + 1}. ${cv.name}`;
    cap.append(t);
    const acts = document.createElement('div'); acts.className = 'acts';
    if (cv.k != null && (audio.tts || 'speechSynthesis' in window)) acts.append(secPlayBtn(cv.k, cv.name));
    cap.append(acts);
    if (state.downloads) {
      const b = document.createElement('button'); b.textContent = 'Guardar imagen'; b.setAttribute('aria-label', 'Guardar imagen ' + (k + 1));
      b.addEventListener('click', () => saveImage(k));
      b.innerHTML = '<span>Guardar</span>'; acts.append(b);
    }
    fig.append(img, cap); box.append(fig);
  });
  box.scrollTo({ left: keepLeft });
  refreshSecButtons();
  const dots = $('#dots'); dots.innerHTML = '';
  canvases.forEach((_, k) => { const s = document.createElement('span'); if (!k) s.className = 'on'; dots.append(s); });
}
