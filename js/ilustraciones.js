/* ilustraciones.js — Ilustraciones del tiempo litúrgico (cabecera y tarjetas) y velo de contraste.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- ilustraciones difusas ---------- */
const TEMAS = ['luz','agua','camino','monte','trigo','cielo','fuego','arbol','desierto','ciudad','cruz','corazon'];
const TEMA_RE = [
  ['agua', /\b(agua|aguas|río|fuente|mar|lago|barca|red(es)?|pesca|bautiz|lluvia|ola)/i],
  ['trigo', /\b(trigo|pan|panes|cosecha|siembr|sembr|semilla|grano|mies|segador)/i],
  ['arbol', /\b(árbol|viña|vid|higuera|olivo|fruto|rama|raíz|renuevo|tronco|cedro)/i],
  ['monte', /\b(monte|montaña|colina|sión|cumbre)/i],
  ['camino', /\b(camino|senda|sendero|peregrin|calzada|preparad)/i],
  ['cielo', /\b(estrella|cielo|noche|nube|ángel)/i],
  ['fuego', /\b(fuego|llama|espíritu|lámpara|lámparas|aceite|antorcha)/i],
  ['desierto', /\b(desierto|arena|estepa|yermo)/i],
  ['ciudad', /\b(ciudad|jerusalén|templo|casa|muralla|puerta)/i],
  ['cruz', /\b(cruz|crucific|sangre|cordero)/i],
  ['corazon', /\b(corazón|amor|amad|misericordia|perdón|compasión)/i],
  ['luz', /\b(luz|sol|resplandor|brill|ilumin|aurora|amanecer)/i]
];
function guessTheme(s) {
  const txt = [s.title, s.antiphon, ...(s.kind === 'prose' ? s.body : s.body.flat())].join(' ').slice(0, 1800);
  let best = 'luz', n = 0;
  for (const [t, re] of TEMA_RE) { const c = (txt.match(new RegExp(re.source, 'gi')) || []).length; if (c > n) { n = c; best = t; } }
  return best;
}
const TEMA_COL = {
  luz: ['#f7e3a6', '#fbf3dc', '#e9b85a'], agua: ['#9cc7d8', '#d8ecf2', '#3f7f9c'], camino: ['#e8d6b4', '#c9a57a', '#8aa37a'],
  monte: ['#b9c6d6', '#7d8fa8', '#e9e2d4'], trigo: ['#f0d08a', '#e2b25c', '#fbefcf'], cielo: ['#2c3a66', '#4b5d94', '#f4e7b8'],
  fuego: ['#f6b26b', '#e2763b', '#fde3b8'], arbol: ['#9fbf8f', '#5f8a5a', '#e7efd9'], desierto: ['#ecc99a', '#d39d68', '#fbe8cc'],
  ciudad: ['#d9cfc2', '#a99a8a', '#f3e2bd'], cruz: ['#e8dcc8', '#b88a5a', '#fff4dc'], corazon: ['#f2c4b4', '#d98a7a', '#fbe6dc']
};
function rng(seed) { let a = 0; for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) | 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function illus(theme, W2, H2, accent, seed) {
  const S = 11, w = Math.ceil(W2 / S), h = Math.ceil(H2 / S);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); const r = rng(seed + theme);
  const [a, b, d] = TEMA_COL[theme] || TEMA_COL.luz;
  const lg = x.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, b); lg.addColorStop(1, a); x.fillStyle = lg; x.fillRect(0, 0, w, h);
  const clear = col => { const v = parseInt(col.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},0)`; };
  const blob = (cx, cy, rad, col, al) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, col); g.addColorStop(1, clear(col)); x.globalAlpha = al; x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); x.globalAlpha = 1; };
  const hills = (n, col, base, amp) => { for (let k = 0; k < n; k++) { x.fillStyle = col[k % col.length]; x.globalAlpha = .55 + .15 * k; x.beginPath(); x.moveTo(0, h); let y0 = h * (base + k * .1); x.lineTo(0, y0); for (let i = 0; i <= 6; i++) x.quadraticCurveTo(w * (i - .5) / 6, y0 - amp * h * r(), w * i / 6, y0 + (r() - .5) * amp * h * .4); x.lineTo(w, h); x.fill(); } x.globalAlpha = 1; };
  switch (theme) {
    case 'luz': blob(w * (.55 + r() * .3), h * .35, w * .6, d, .9); blob(w * .7, h * .3, w * .25, '#fff', .9); break;
    case 'agua': blob(w * .7, h * .25, w * .4, d, .4); for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? d : a; x.globalAlpha = .35; x.fillRect(0, h * (.45 + k * .09), w, h * .05); } x.globalAlpha = 1; break;
    case 'camino': blob(w * .5, h * .2, w * .5, '#fff', .7); hills(2, [d, b], .5, .25); x.fillStyle = '#f6ead3'; x.globalAlpha = .9; x.beginPath(); x.moveTo(w * .47, h * .55); x.lineTo(w * .53, h * .55); x.lineTo(w * .85, h); x.lineTo(w * .15, h); x.fill(); x.globalAlpha = 1; break;
    case 'monte': blob(w * .3, h * .25, w * .4, '#fff', .8); x.fillStyle = b; x.globalAlpha = .8; x.beginPath(); x.moveTo(w * .05, h); x.lineTo(w * .45, h * .25); x.lineTo(w * .9, h); x.fill(); x.fillStyle = a; x.beginPath(); x.moveTo(w * .4, h); x.lineTo(w * .75, h * .4); x.lineTo(w * 1.1, h); x.fill(); x.globalAlpha = 1; break;
    case 'trigo': blob(w * .75, h * .3, w * .45, '#fff8e2', .9); hills(2, [b, a], .6, .15); for (let i = 0; i < 40; i++) { x.fillStyle = b; x.globalAlpha = .5; x.fillRect(r() * w, h * (.55 + r() * .2), 1, h * .3); } x.globalAlpha = 1; break;
    case 'cielo': for (let i = 0; i < 40; i++) blob(r() * w, r() * h * .8, 1.5 + r() * 2, d, .9); blob(w * .7, h * .3, w * .3, d, .35); break;
    case 'fuego': for (let i = 0; i < 6; i++) blob(w * (.3 + r() * .4), h * (.5 + r() * .4), w * (.15 + r() * .2), i % 2 ? b : d, .8); break;
    case 'arbol': blob(w * .6, h * .3, w * .5, d, .8); for (let i = 0; i < 9; i++) blob(w * (.2 + r() * .6), h * (.35 + r() * .35), w * (.1 + r() * .14), i % 2 ? b : a, .85); break;
    case 'desierto': blob(w * .5, h * .3, w * .4, d, .9); hills(3, [a, b, d], .55, .18); break;
    case 'ciudad': blob(w * .5, h * .25, w * .5, d, .8); for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? b : a; x.globalAlpha = .7; const bw = w * (.07 + r() * .08), bh = h * (.2 + r() * .35); x.fillRect(w * i / 9, h - bh, bw, bh); } x.globalAlpha = 1; break;
    case 'cruz': blob(w * .5, h * .4, w * .5, d, .9); x.fillStyle = '#fff'; x.globalAlpha = .7; x.fillRect(w * .48, h * .1, w * .04, h * .8); x.fillRect(w * .36, h * .3, w * .28, h * .05); x.globalAlpha = 1; break;
    case 'corazon': for (let i = 0; i < 7; i++) blob(w * (.2 + r() * .6), h * (.2 + r() * .6), w * (.18 + r() * .2), i % 2 ? b : d, .75); break;
  }
  x.globalAlpha = .1; x.fillStyle = accent; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
  const mid = document.createElement('canvas'); mid.width = w * 3; mid.height = h * 3; const m = mid.getContext('2d'); m.imageSmoothingQuality = 'high'; m.drawImage(c, 0, 0, mid.width, mid.height);
  const out = document.createElement('canvas'); out.width = W2; out.height = H2; const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(mid, 0, 0, W2, H2);
  return out;
}

/* ---------- ambientación por tiempo litúrgico ---------- */
const RUBRICA = '#a3201d';
function sceneKind(mass) {
  const c = mass.celebration.toLowerCase(), s = mass.season.toLowerCase();
  const saint = c.split(/\.\s+/).slice(1).join(' ') || (/^(lunes|martes|miércoles|jueves|viernes|sábado|domingo) de la/.test(c) ? '' : c);
  if (/difuntos/.test(c)) return 'difuntos';
  if (/semana santa|ramos|jueves santo|viernes santo/.test(s + ' ' + c)) return 'pasion';
  if (/virgen|maría|señora|inmaculada/.test(saint)) return 'virgen';
  if (mass.color === 'rojo' && saint) return 'martir';
  if (/adviento/.test(s)) return 'adviento';
  if (/navidad/.test(s)) return 'navidad';
  if (/cuaresma/.test(s)) return 'cuaresma';
  if (/pascua/.test(s)) return 'pascua';
  if (mass.color === 'blanco') return 'gloria';
  return 'ordinario';
}
function adventWeek(mass) { const m = mass.season.match(/Semana\s+(\d)/i); return Math.max(1, Math.min(4, m ? Number(m[1]) : 1)); }

function scene(kind, W2, H2, o = {}) {
  const c = document.createElement('canvas'); c.width = W2; c.height = H2; const x = c.getContext('2d');
  const k = o.k || Math.min(W2 / 1080, H2 / 460);
  const ax = o.ax != null ? o.ax : W2 * .74, ay = o.ay != null ? o.ay : H2 * .9;
  const r = rng(o.seed || kind);
  const sky = (a, b) => { const g = x.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W2, H2); };
  const glow = (cx, cy, rad, col, al = 1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.globalAlpha = al; x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); x.globalAlpha = 1; };
  const hill = (col, y0, amp, seed) => { const rr = rng(seed); x.fillStyle = col; x.beginPath(); x.moveTo(0, H2); x.lineTo(0, y0); const n = 5; for (let i = 1; i <= n; i++) { const xe = W2 * i / n; x.quadraticCurveTo(xe - W2 / n / 2, y0 - amp * (0.4 + rr()), xe, y0 + amp * (rr() - .5) * .5); } x.lineTo(W2, H2); x.closePath(); x.fill(); };
  const stars = (n, maxY) => { for (let i = 0; i < n; i++) { x.globalAlpha = .3 + r() * .6; x.fillStyle = '#fff'; const s = (r() * 1.6 + .6) * Math.max(1, k); x.fillRect(r() * W2, r() * maxY, s, s); } x.globalAlpha = 1; };
  const cross = (cx, cy, h, col) => { x.fillStyle = col; x.fillRect(cx - h * .045, cy - h, h * .09, h); x.fillRect(cx - h * .28, cy - h * .74, h * .56, h * .08); };
  const flames = [];
  switch (kind) {
    case 'adviento': {
      const wk = o.week || 1, rose = wk === 3;
      sky(rose ? '#3a1d33' : '#1d1330', rose ? '#7a3f5f' : '#4a2a5c'); stars(Math.round(40 * W2 / 1080), H2 * .5);
      const rx = 250 * k, ry = 62 * k, ch = 150 * k, cw = 32 * k;
      const cand = [{ dx: -.72, dy: .2, col: '#6b3a8a' }, { dx: -.26, dy: -.5, col: '#6b3a8a', s: .9 }, { dx: .26, dy: -.5, col: '#d27ba0', s: .9 }, { dx: .72, dy: .2, col: '#6b3a8a' }];
      const order = [0, 1, 2, 3];
      const drawCandle = (cd, i) => {
        const s = cd.s || 1, cx = ax + rx * cd.dx, by = ay + ry * cd.dy, h = ch * s, w = cw * s;
        const g = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); g.addColorStop(0, cd.col); g.addColorStop(.45, '#fff3'); g.addColorStop(1, cd.col);
        x.fillStyle = cd.col; x.fillRect(cx - w / 2, by - h, w, h); x.fillStyle = g; x.globalAlpha = .55; x.fillRect(cx - w / 2, by - h, w, h); x.globalAlpha = 1;
        x.fillStyle = '#00000033'; x.fillRect(cx + w * .15, by - h, w * .35, h);
        x.strokeStyle = '#2a1a10'; x.lineWidth = Math.max(1, 2.5 * k); x.beginPath(); x.moveTo(cx, by - h); x.lineTo(cx, by - h - 10 * k * s); x.stroke();
        if (order.indexOf(i) < wk) { flames.push({ x: cx, y: by - h - 8 * k * s, s: k * s }); glow(cx, by - h - 30 * k, 170 * k, 'rgba(255,190,110,.55)', .8); }
      };
      [1, 2].forEach(i => drawCandle(cand[i], i));
      const greens = ['#2f5a3a', '#3f7449', '#24472e', '#4f8a55', '#1d3a26'];
      for (let i = 0; i < 260; i++) {
        const t = r() * Math.PI * 2, rr2 = 1 + (r() - .5) * .28; const lx = ax + Math.cos(t) * rx * rr2, ly = ay + Math.sin(t) * ry * rr2 + (r() - .5) * 18 * k;
        x.save(); x.translate(lx, ly); x.rotate(t + Math.PI / 2 + (r() - .5)); x.fillStyle = greens[i % greens.length];
        x.beginPath(); x.ellipse(0, 0, 26 * k, 8 * k, 0, 0, Math.PI * 2); x.fill(); x.restore();
      }
      for (let i = 0; i < 14; i++) { const t = r() * Math.PI * 2; x.fillStyle = '#b3352c'; x.beginPath(); x.arc(ax + Math.cos(t) * rx * 1.02, ay + Math.sin(t) * ry * 1.05, 7 * k, 0, 7); x.fill(); }
      [0, 3].forEach(i => drawCandle(cand[i], i));
      break;
    }
    case 'navidad': {
      sky('#0b1633', '#25396b'); stars(Math.round(90 * W2 / 1080), H2 * .75);
      const sx = ax, sy = Math.min(H2 * .32, ay - 220 * k);
      glow(sx, sy, 260 * k, 'rgba(255,221,150,.55)');
      x.fillStyle = '#fff3d0'; x.beginPath();
      const pts = [[0, -1.9], [.16, -.16], [1, 0], [.16, .16], [0, 2.6], [-.16, .16], [-1, 0], [-.16, -.16]];
      pts.forEach(([px, py], i) => { const X = sx + px * 55 * k, Y = sy + py * 55 * k; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); x.fill();
      hill('#14204a', H2 * .82, 70 * k, 3); hill('#0a1330', H2 * .9, 50 * k, 7);
      break;
    }
    case 'cuaresma': {
      sky('#3b2a4a', '#c08a5e'); glow(ax, H2 * .62, 220 * k, 'rgba(255,200,140,.6)', .7);
      hill('#b98652', H2 * .72, 60 * k, 11); cross(ax + 40 * k, H2 * .72 - 6 * k, 120 * k, '#4a2c1c');
      hill('#9a6a3c', H2 * .82, 50 * k, 13); hill('#7a4f2a', H2 * .92, 40 * k, 17);
      break;
    }
    case 'pasion': {
      sky('#26101a', '#7a2a2a'); glow(ax, H2 * .7, 260 * k, 'rgba(255,140,90,.45)', .8);
      hill('#1a0a10', H2 * .78, 80 * k, 21);
      [[-110, .8], [0, 1.15], [110, .8]].forEach(([dx, s]) => cross(ax + dx * k, H2 * .78 - 30 * k + (s < 1 ? 14 * k : 0), 190 * k * s, '#120609'));
      break;
    }
    case 'pascua': {
      sky('#9cc3e0', '#f7dc9c'); glow(ax, H2 * .78, 330 * k, 'rgba(255,236,170,.9)');
      x.fillStyle = '#ffe9a8'; x.beginPath(); x.arc(ax, H2 * .8, 70 * k, Math.PI, 0); x.fill();
      hill('#8fae74', H2 * .8, 50 * k, 31);
      const tx = ax - 260 * k, ty = H2 * .8; x.fillStyle = '#6f8f5c'; x.beginPath(); x.ellipse(tx, ty, 150 * k, 90 * k, 0, Math.PI, 0); x.fill();
      x.fillStyle = '#2c2a22'; x.beginPath(); x.ellipse(tx, ty, 38 * k, 50 * k, 0, Math.PI, 0); x.fill();
      x.fillStyle = '#c9c3b2'; x.beginPath(); x.arc(tx + 85 * k, ty - 34 * k, 40 * k, 0, 7); x.fill();
      hill('#6f9a5e', H2 * .9, 30 * k, 37);
      break;
    }
    case 'martir': {
      sky('#4e1116', '#a42a2e'); glow(ax - 60 * k, ay - 220 * k, 300 * k, 'rgba(255,190,140,.35)');
      x.strokeStyle = '#e2bb63'; x.fillStyle = '#e2bb63'; x.lineWidth = 6 * k; x.lineCap = 'round';
      const p0 = [ax + 120 * k, ay + 40 * k], p1 = [ax - 40 * k, ay - 230 * k], p2 = [ax - 220 * k, ay - 380 * k];
      x.beginPath(); x.moveTo(...p0); x.quadraticCurveTo(...p1, ...p2); x.stroke();
      for (let i = 2; i < 18; i++) { const t = i / 18, it = 1 - t; const px = it * it * p0[0] + 2 * it * t * p1[0] + t * t * p2[0], py = it * it * p0[1] + 2 * it * t * p1[1] + t * t * p2[1]; const L = (1 - t) * 120 * k + 30 * k;
        [-1, 1].forEach(sd => { x.save(); x.translate(px, py); x.rotate(-.9 + sd * .9 - t * .4); x.beginPath(); x.ellipse(L / 2, 0, L / 2, 6 * k, 0, 0, 7); x.fill(); x.restore(); }); }
      break;
    }
    case 'virgen': {
      sky('#a9c6e4', '#f6f1e6');
      for (let i = 0; i < 12; i++) { const t = Math.PI * (1.08 + i * .07); const sx = ax + Math.cos(t) * 210 * k, sy = ay - 210 * k + Math.sin(t) * 210 * k; x.fillStyle = '#e8c45e'; x.beginPath(); for (let j = 0; j < 10; j++) { const rr2 = j % 2 ? 4 * k : 10 * k, a2 = j * Math.PI / 5 - Math.PI / 2; j ? x.lineTo(sx + Math.cos(a2) * rr2, sy + Math.sin(a2) * rr2) : x.moveTo(sx + Math.cos(a2) * rr2, sy + Math.sin(a2) * rr2); } x.fill(); }
      x.strokeStyle = '#5f8a55'; x.lineWidth = 6 * k; x.beginPath(); x.moveTo(ax, H2); x.quadraticCurveTo(ax + 20 * k, ay - 100 * k, ax, ay - 190 * k); x.stroke();
      const fy = ay - 200 * k; x.fillStyle = '#fffdf6'; x.strokeStyle = '#d8d0bd'; x.lineWidth = 2 * k;
      [[-1, -.5], [0, -1], [1, -.5]].forEach(([dx, dy]) => { x.beginPath(); x.ellipse(ax + dx * 34 * k, fy + dy * 40 * k, 22 * k, 58 * k, dx * .6, 0, 7); x.fill(); x.stroke(); });
      x.fillStyle = '#e2b84a'; for (let i = -1; i <= 1; i++) { x.beginPath(); x.arc(ax + i * 9 * k, fy - 30 * k, 5 * k, 0, 7); x.fill(); }
      x.fillStyle = '#5f8a55'; [[-1], [1]].forEach(([sd]) => { x.beginPath(); x.ellipse(ax + sd * 30 * k, ay - 70 * k, 10 * k, 46 * k, sd * .7, 0, 7); x.fill(); });
      break;
    }
    case 'difuntos': {
      sky('#1a1626', '#3e3550');
      const cx = ax, by = ay, h = 170 * k, w = 40 * k; glow(cx, by - h - 30 * k, 220 * k, 'rgba(255,190,110,.5)');
      x.fillStyle = '#efe6d2'; x.fillRect(cx - w / 2, by - h, w, h); flames.push({ x: cx, y: by - h - 8 * k, s: k * 1.2 });
      break;
    }
    case 'gloria': {
      sky('#6b4f1c', '#d9b25a');
      for (let i = 0; i < 14; i++) { const a2 = Math.PI * (.55 + i * .06); x.globalAlpha = .12; x.fillStyle = '#fff6da'; x.beginPath(); x.moveTo(ax + 120 * k, -20); x.lineTo(ax + 120 * k + Math.cos(a2) * 1400 * k, -20 + Math.sin(a2) * 1400 * k); x.lineTo(ax + 120 * k + Math.cos(a2 + .025) * 1400 * k, -20 + Math.sin(a2 + .025) * 1400 * k); x.fill(); }
      x.globalAlpha = 1; glow(ax + 120 * k, 0, 360 * k, 'rgba(255,246,218,.7)');
      break;
    }
    default: {
      sky('#a9cbe0', '#eef0dc'); glow(ax - 120 * k, H2 * .35, 200 * k, 'rgba(255,250,225,.8)');
      hill('#8dbb76', H2 * .7, 60 * k, 41); hill('#6c9f58', H2 * .8, 50 * k, 43);
      x.fillStyle = '#efe4c6'; x.beginPath(); x.moveTo(ax - 40 * k, H2 * .74); x.quadraticCurveTo(ax - 140 * k, H2 * .9, ax - 300 * k, H2); x.lineTo(ax - 140 * k, H2); x.quadraticCurveTo(ax - 40 * k, H2 * .9, ax - 20 * k, H2 * .74); x.fill();
      hill('#55884a', H2 * .9, 30 * k, 47);
      x.strokeStyle = '#c8a24a'; x.fillStyle = '#d9b25a'; x.lineWidth = 3 * k;
      for (let i = 0; i < 9; i++) { const bx = ax + (40 + i * 26) * k, h = (150 + r() * 70) * k, bend = (r() - .3) * 30 * k; x.beginPath(); x.moveTo(bx, H2); x.quadraticCurveTo(bx, H2 - h / 2, bx + bend, H2 - h); x.stroke();
        for (let j = 0; j < 6; j++) [-1, 1].forEach(sd => { x.beginPath(); x.ellipse(bx + bend + sd * 6 * k, H2 - h + j * 11 * k, 4 * k, 8 * k, sd * .5, 0, 7); x.fill(); }); }
    }
  }
  return { base: c, flames };
}
function drawFlames(x, flames, t) {
  for (const f of flames) {
    const j = t ? Math.sin(t / 130 + f.x) * .08 + Math.sin(t / 57 + f.y) * .05 : 0;
    const h = 34 * f.s * (1 + j), w = 11 * f.s * (1 - j * .5);
    const g = x.createRadialGradient(f.x, f.y - h * .35, 0, f.x, f.y - h * .35, h * .8);
    g.addColorStop(0, '#fffbe8'); g.addColorStop(.35, '#ffd36b'); g.addColorStop(1, 'rgba(240,120,40,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(f.x, f.y - h); x.quadraticCurveTo(f.x + w * 1.4, f.y - h * .3, f.x, f.y); x.quadraticCurveTo(f.x - w * 1.4, f.y - h * .3, f.x, f.y - h); x.fill();
  }
}
/* Velo adaptativo: mide lo clara que es la ilustración donde va el texto y la oscurece lo justo
   para que el texto blanco tenga un contraste de al menos 4,5:1 (referencia de accesibilidad WCAG).
   `base` es lo que ya oscurece el degradado fijo que hay encima. */
function veilFor(cv, base = .5) {
  const s = document.createElement('canvas'); s.width = 48; s.height = 24;
  const x = s.getContext('2d'); x.drawImage(cv, 0, 0, cv.width * .8, cv.height, 0, 0, 48, 24);
  const d = x.getImageData(0, 0, 48, 24).data, L = [];
  const lin = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  for (let i = 0; i < d.length; i += 4) L.push(.2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]));
  L.sort((a, b) => a - b); const p90 = L[Math.floor(L.length * .9)];
  const target = 1.05 / 4.5 - .05;
  if (p90 <= target) return 0;
  return Math.max(0, Math.min(.6, 1 - Math.pow(target / p90, 1 / 2.2) / (1 - base)));
}
function drawVeil(x, W2, H2, a) {
  if (!a) return;
  const g = x.createLinearGradient(0, 0, W2, 0);
  g.addColorStop(0, `rgba(14,10,8,${a})`); g.addColorStop(.8, `rgba(14,10,8,${a * .7})`); g.addColorStop(1, `rgba(14,10,8,${a * .3})`);
  x.fillStyle = g; x.fillRect(0, 0, W2, H2);
}
function shadeLeft(x, W2, H2, strength = .55) {
  const g = x.createLinearGradient(0, 0, W2, 0); g.addColorStop(0, `rgba(14,10,8,${strength})`); g.addColorStop(.6, `rgba(14,10,8,${strength * .35})`); g.addColorStop(1, 'rgba(14,10,8,0)');
  x.fillStyle = g; x.fillRect(0, 0, W2, H2);
}
function sceneImage(mass, W2, H2, o = {}) {
  const kind = sceneKind(mass);
  const s = scene(kind, W2, H2, { week: adventWeek(mass), seed: kind + W2, ...o });
  const x = s.base.getContext('2d'); drawFlames(x, s.flames, 0);
  return s.base;
}
/* Cabecera animada (llamas que oscilan en Adviento) */
let heroAnim = null;
function paintHero(day, mass) {
  const hero = $('#hero'), cv = $('#heroArt'); if (!cv) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W2 = Math.round((hero.clientWidth || 390) * dpr), H2 = Math.round((hero.clientHeight || 420) * dpr);
  cv.width = W2; cv.height = H2;
  const k = Math.min(W2 * .19 / 250, 1.05 * dpr);
  const sc = scene(sceneKind(mass), W2, H2, { week: adventWeek(mass), k, ax: W2 * .82, ay: H2 - 14 * dpr, seed: 'hero' });
  const x = cv.getContext('2d');
  const veil = veilFor(sc.base, .05);
  const frame = t => { x.drawImage(sc.base, 0, 0); drawFlames(x, sc.flames, t); drawVeil(x, W2, H2, veil); };
  if (heroAnim) cancelAnimationFrame(heroAnim.id);
  frame(0);
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!sc.flames.length || reduce) { heroAnim = null; return; }
  heroAnim = { last: 0 };
  const loop = t => { if (!heroAnim) return; if (!document.hidden && t - heroAnim.last > 70) { heroAnim.last = t; frame(t); } heroAnim.id = requestAnimationFrame(loop); };
  heroAnim.id = requestAnimationFrame(loop);
}
