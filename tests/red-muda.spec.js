// Con una red que acepta la conexión y no contesta (mala cobertura), la app se abre con lo que ya está guardado en el móvil.
// Antes, la página salía de la copia a los cuatro segundos, pero los estilos y el código se esperaban sin límite: pantalla en blanco.
const { test, expect } = require('@playwright/test');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.woff2': 'font/woff2' };

test.use({ serviceWorkers: 'allow' });

test('si internet no contesta, la app se abre con la copia guardada y no se queda en blanco', async ({ page }) => {
  let muda = false;
  const web = http.createServer((q, r) => {
    if (muda) return;                                            // ni responde ni corta
    const ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(RAIZ, ruta === '/' ? 'index.html' : ruta);
    if (ruta.startsWith('/api/')) { r.writeHead(401, { 'content-type': 'application/json' }); return r.end('{}'); }
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => web.listen(0, '127.0.0.1', ok));
  const url = `http://localhost:${web.address().port}/`;
  try {
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();                                         // ya con la copia al mando
    await expect(page.locator('#rindex button').first()).toBeVisible();
    muda = true;
    await page.goto(url, { waitUntil: 'commit' });
    await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 12_000 });
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#toast')).position)).toBe('fixed');   // con sus estilos
  } finally { web.closeAllConnections(); web.close(); }
});
