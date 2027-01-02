// Fotogramas sueltos del vídeo, para revisarlo sin hacerlo entero.
// Uso: node scripts/video-presentacion/prev.js <carpeta-de-trabajo> 5,20,58   -> <carpeta>/prev/t….png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const T = path.resolve(process.argv[2]);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.join(T, 'v.html')); await p.evaluate(() => document.fonts.ready);
  fs.mkdirSync(path.join(T, 'prev'), { recursive: true });
  for (const t of process.argv[3].split(',').map(Number)) {
    await p.evaluate(t => render(t), t);
    await p.screenshot({ path: path.join(T, 'prev', `t${String(t).padStart(5, '0')}.png`) });
  }
  console.log('errores', errs); await b.close();
})();
