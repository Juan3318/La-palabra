// Capturas de todas las pantallas de la app, para revisarla de un vistazo.
// Uso: node scripts/capturas-revision.js <carpeta-de-salida> [AAAA-MM-DDTHH:MM]
// Saca cada pantalla en un móvil normal (390 px) y uno estrecho (360 px), en modo claro y noche,
// y la oración con la letra al máximo. No necesita servidor: sirve los ficheros del repositorio directamente.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };

const SALIDA = process.argv[2] || 'capturas';
const HORA = process.argv[3] || '2026-12-06T10:00';

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const b = await chromium.launch();
  const variantes = [
    { nom: '390-claro', w: 390, esquema: 'light' },
    { nom: '360-claro', w: 360, esquema: 'light' },
    { nom: '390-noche', w: 390, esquema: 'dark' },
    { nom: '360-letra-max', w: 360, esquema: 'light', letra: '26' },
  ];
  for (const v of variantes) {
    const ctx = await b.newContext({ viewport: { width: v.w, height: 844 }, deviceScaleFactor: 1, colorScheme: v.esquema });
    await ctx.route('http://app.local/**', r => {
      let f = decodeURIComponent(new URL(r.request().url()).pathname); if (f.endsWith('/')) f += 'index.html';
      const ruta = path.join(RAIZ, f);
      if (!fs.existsSync(ruta)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(ruta), contentType: TIPOS[path.extname(ruta)] || 'application/octet-stream' });
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => console.log(`[${v.nom}] ERROR JS:`, e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.log(`[${v.nom}] consola:`, m.text()); });
    if (v.letra) await p.addInitScript(l => localStorage.setItem('pl-fs', l), v.letra);
    await p.clock.setFixedTime(new Date(HORA));
    await p.goto('http://app.local/');
    await p.locator('#rindex button').first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1200);
    const foto = async (n, completa) => { await p.waitForTimeout(700); await p.screenshot({ path: path.join(SALIDA, `${v.nom}-${n}.png`), fullPage: !!completa }); };
    const intenta = async (n, f) => { try { await f(); } catch (e) { console.log(`[${v.nom}] no se pudo capturar ${n}: ${e.message.split('\n')[0]}`); } };

    await foto('01-portada');
    await foto('02-portada-entera', true);
    await intenta('lector', async () => { await p.click('#leerBtn'); await foto('03-lector'); await p.click('#backBtn'); });
    await intenta('compartir', async () => { await p.click('#shareBtn'); await foto('04-compartir'); await p.click('#shareX'); });
    await intenta('calendario', async () => { await p.click('#moreBtn'); await foto('05-calendario-y-mas'); await p.click('#moreX'); });
    await intenta('orar', async () => {
      await p.locator('.orar-min').nth(1).click(); await foto('06-orar-respira');
      await p.click('#ovSig'); await p.locator('.ov-chips button').first().click(); await foto('07-orar-temas');
      await p.click('#ovSig'); await foto('08-orar-palabra');
      await p.click('#ovSig'); await foto('09-orar-meditar');
      await p.click('#ovSig'); await foto('10-orar-hoy');
      await p.click('#ovSig'); await foto('11-orar-rezo-por');
      await p.click('#ovX');
    });
    await intenta('rosario', async () => {
      await p.click('.orar-rosario'); await foto('12-rosario-inicio');
      await p.click('#ovSig'); await p.click('.rs-tap'); await p.click('.rs-tap'); await foto('13-rosario-misterio');
      await p.click('#ovX');
    });
    await ctx.close();
  }
  await b.close();
  console.log('Capturas en', SALIDA);
})();
