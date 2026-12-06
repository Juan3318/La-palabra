// Saca las lecturas de un mes en JSON, leyendo el PDF con el mismo lector que usa la app.
// Sirve para que el agente que escribe las meditaciones parta del Evangelio real de cada día.
// Uso:  node scripts/lecturas-mes.js 2027-01 > lecturas.json
const { chromium } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.pdf': 'application/pdf', '.webp': 'image/webp', '.png': 'image/png' };
(async () => {
  const mes = process.argv[2];
  if (!/^\d{4}-\d{2}$/.test(mes || '')) { console.error('Indica el mes: node scripts/lecturas-mes.js 2027-01'); process.exit(1); }
  const b = await chromium.launch();
  const ctx = await b.newContext({ serviceWorkers: 'block' });
  await ctx.route('http://app.local/**', r => {
    let f = decodeURIComponent(new URL(r.request().url()).pathname); if (f.endsWith('/')) f += 'index.html';
    const ruta = path.join(RAIZ, f);
    if (!fs.existsSync(ruta)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(ruta), contentType: TIPOS[path.extname(ruta)] || 'application/octet-stream' });
  });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date(mes + '-15T10:00:00+01:00'));   // «hoy» dentro del mes pedido, para que lo descargue
  await p.goto('http://app.local/');
  await p.waitForFunction(m => typeof state !== 'undefined' && state.months && state.months[m], mes, { timeout: 60000 });
  const dias = await p.evaluate(m => allDays().filter(d => d.date.startsWith(m)).map(d => ({
    fecha: d.date,
    misas: d.masses.map(ms => ({ celebracion: ms.celebration, tiempo: ms.season, color: ms.color,
      lecturas: visSecs(ms).map(s => ({ nombre: s.name, cita: s.ref, titulo: s.title || '', texto: s.kind === 'prose' ? s.body.join('\n') : s.body.map(st => st.join('\n')).join('\n\n') })) })),
  })), mes);
  process.stdout.write(JSON.stringify({ mes, dias }, null, 1));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
