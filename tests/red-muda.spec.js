// Con una red que acepta la conexión y no contesta (mala cobertura), la app se abre con lo que ya está guardado en el móvil.
// Antes, la página salía de la copia a los cuatro segundos, pero los estilos y el código se esperaban sin límite: pantalla en blanco.
const { test, expect } = require('@playwright/test');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.woff2': 'font/woff2' };

test.use({ serviceWorkers: 'allow' });

// Un servidor propio, que puede callarse, ir lento o publicar la versión siguiente (mismo código, otro número).
const AHORA = Number(fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8').match(/VERSION = 'v(\d+)'/)[1]);
const servir = async fn => {
  const red = { muda: false, version: AHORA, lento: null, sinSw: false, pedidos: [] };
  const web = http.createServer((q, r) => {
    if (red.muda) return;                                        // ni responde ni corta
    const ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(RAIZ, ruta === '/' ? 'index.html' : ruta);
    red.pedidos.push(q.url);
    if (ruta.startsWith('/api/')) { r.writeHead(401, { 'content-type': 'application/json' }); return r.end('{}'); }
    if (red.sinSw && ruta === '/sw.js') { r.writeHead(503); return r.end(); }
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    let cuerpo = fs.readFileSync(f);
    if (ruta === '/') cuerpo = cuerpo.toString().replaceAll(`?v=${AHORA}"`, `?v=${red.version}"`);
    if (ruta === '/sw.js') cuerpo = cuerpo.toString().replace(`'v${AHORA}'`, `'v${red.version}'`);
    if (ruta === '/js/app.js') cuerpo = `window.codigoDe = ${red.version};\n${cuerpo}`;
    const contesta = () => { r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(cuerpo); };
    red.lento && red.lento.test(q.url) ? setTimeout(contesta, 5500) : contesta();
  });
  await new Promise(ok => web.listen(0, '127.0.0.1', ok));
  try { await fn(red, `http://localhost:${web.address().port}/`); } finally { web.closeAllConnections(); web.close(); }
};
const abierta = page => expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 15_000 });
const instalar = async (page, url) => {
  await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await abierta(page);                      // ya con la copia al mando
};
const versiones = page => page.evaluate(() => [Number(document.querySelector('script[src*="app.js"]').src.split('v=')[1]), window.codigoDe]);

test('si internet no contesta, la app se abre con la copia guardada y no se queda en blanco', async ({ page }) => {
  await servir(async (red, url) => {
    await instalar(page, url);
    red.muda = true;
    await page.goto(url, { waitUntil: 'commit' }); await abierta(page);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#toast')).position)).toBe('fixed');   // con sus estilos
  });
});

test('sale una versión nueva y la red va lenta: todo es de la nueva, sin mezclar (Versiono)', async ({ page }) => {
  await servir(async (red, url) => {
    await instalar(page, url);
    red.version = AHORA + 1; red.lento = /app\.(js|css)\?v=/;
    await page.goto(url, { waitUntil: 'commit' }); await abierta(page);
    expect(await versiones(page)).toEqual([AHORA + 1, AHORA + 1]);
  });
});

test('actualización a medias y después una red muda: se abre la versión anterior entera (Versiono)', async ({ page }) => {
  await servir(async (red, url) => {
    await instalar(page, url);
    red.version = AHORA + 1; red.sinSw = true;                   // llega la página nueva, pero no su sw.js
    await page.goto(url); await abierta(page);
    expect(await versiones(page)).toEqual([AHORA + 1, AHORA + 1]);
    red.muda = true;
    await page.goto(url, { waitUntil: 'commit' }); await abierta(page);
    expect(await versiones(page)).toEqual([AHORA, AHORA]);
  });
});

test('sw.js se lee siempre de la web: «Mi perfil» no da por publicada una versión vieja (Versiono)', async ({ page }) => {
  await servir(async (red, url) => {
    await instalar(page, url);
    await page.evaluate(() => fetch('sw.js', { cache: 'no-store' }).then(r => r.text()));
    red.version = AHORA + 1; red.lento = /sw\.js/;
    expect(await page.evaluate(() => fetch('sw.js', { cache: 'no-store' }).then(r => r.text()))).toContain(`'v${AHORA + 1}'`);
  });
});
