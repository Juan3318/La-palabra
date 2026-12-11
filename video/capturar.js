// Capturas de la app para el vídeo, con datos de ejemplo inventados.
// Uso: node video/capturar.js [carpeta-de-salida]   (por defecto video/salida/capturas)
// No necesita servidor: sirve los ficheros del repositorio directamente, como scripts/capturas-revision.js.
// El reloj se fija el 11 de diciembre de 2026, fiesta de Santa Maravillas en la diócesis de Getafe,
// para que salgan el santo diocesano y la tarjeta «Hoy en nuestra diócesis».
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const SALIDA = process.argv[2] || path.join(__dirname, 'salida', 'capturas');
const DIA = '2026-12-11';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };

// Datos de ejemplo: nombres inventados, nunca de la familia
const DATOS = {
  'pl-rezo': JSON.stringify([{ n: 'Mamá', m: 'la operación' }, { n: 'Luis', m: 'busca trabajo' }, { n: 'Ana', m: 'el examen', g: '2026-12-05' }]),
  'pl-orar': JSON.stringify({ '2026-12-10': { min: 5, temas: ['salud', 'trabajo'], det: { salud: 'la operación de mi madre' } } }),
  'pl-eventos': JSON.stringify([
    { id: 'e1', tipo: 'cumple', nombre: 'Lucía', fecha: '12-13' },
    { id: 'e2', tipo: 'santo', nombre: 'Javi', fecha: '12-03', santo: 'San Francisco Javier' },
    { id: 'e3', tipo: 'aniv', nombre: 'el abuelo Pedro', fecha: '12-16' },
    { id: 'e4', tipo: 'boda', nombre: 'Pablo y Marta', fecha: '12-20' },
  ]),
};

async function sesion(navegador, hora, pasos) {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await ctx.route('http://app.local/**', r => {
    let f = decodeURIComponent(new URL(r.request().url()).pathname); if (f.endsWith('/')) f += 'index.html';
    const ruta = path.join(RAIZ, f);
    if (!fs.existsSync(ruta)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(ruta), contentType: TIPOS[path.extname(ruta)] || 'application/octet-stream' });
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERROR JS:', e.message));
  await p.addInitScript(d => { if (!localStorage.getItem('pl-rezo')) for (const k in d) localStorage.setItem(k, d[k]); }, DATOS);
  await p.clock.setFixedTime(new Date(hora));
  await p.goto('http://app.local/');
  await p.locator('#rindex button').first().waitFor({ timeout: 30000, state: 'attached' });
  await p.waitForTimeout(1500);
  const foto = async (nombre, espera = 900) => {
    await p.waitForTimeout(espera);
    await p.screenshot({ path: path.join(SALIDA, nombre + '.png') });
    console.log('ok', nombre);
  };
  const intenta = async (nombre, f) => { try { await f(); } catch (e) { console.log('FALLO', nombre + ':', e.message.split('\n')[0]); } };
  await pasos(p, foto, intenta);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const b = await chromium.launch();
  await sesion(b, `${DIA}T10:00`, async (p, foto, intenta) => {
    await foto('01-portada');
    await intenta('diócesis', async () => {
      await p.evaluate(() => document.querySelector('.recuerdo.dio').scrollIntoView({ block: 'center' }));
      await foto('02-diocesis');
      await p.evaluate(() => scrollTo(0, 0));
    });
    await intenta('lector', async () => { await p.click('#leerBtn'); await foto('03-lector'); await p.click('#backBtn'); });
    await intenta('santo', async () => {
      await p.click('#santoHome .rsanto');
      await p.waitForTimeout(800);
      await foto('04-santo');
      await p.click('#backBtn');
    });
    await intenta('intenciones', async () => { await p.click('#orarHome .orar-intenciones'); await foto('05-intenciones'); await p.click('#inX'); });
    await intenta('orar', async () => {
      await p.locator('.orar-min').nth(1).click(); await foto('06-orar-respira');
      await p.click('#ovSig'); await foto('07-orar-temas');
      await p.click('#ovSig'); await p.click('#ovSig'); await foto('08-orar-meditar', 3000);
      await p.click('#ovX');
    });
    await intenta('rosario', async () => {
      await p.click('.orar-rosario'); await foto('09-rosario-inicio');
      await p.click('#ovSig'); await p.click('.rs-tap'); await p.click('.rs-tap'); await foto('10-rosario-misterio');
      await p.click('#ovX');
    });
    await intenta('calendario', async () => { await p.click('#moreBtn'); await foto('11-calendario'); await p.click('#moreX'); });
    await intenta('compartir', async () => { await p.click('#shareBtn');
      await p.waitForFunction(() => !/Preparando/.test(document.querySelector('#shareSub').textContent), null, { timeout: 30000 });
      await foto('12-compartir'); await p.click('#shareX'); });
  });
  await sesion(b, `${DIA}T22:30`, async (p, foto) => { await foto('13-noche'); });
  await b.close();
  console.log('Capturas en', SALIDA);
})();
