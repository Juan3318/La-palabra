// Pruebas automáticas de La Palabra de hoy.
// Cada prueba abre la app como si fuera un móvil y comprueba una función de principio a fin.
// Se ejecutan solas en GitHub antes de publicar: si alguna falla, la versión nueva no se publica.
//
// Para ejecutarlas en tu ordenador:  npm install  →  npx playwright install chromium  →  npm test
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const FIX = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const HOY = new Date('2026-12-02T10:00:00+01:00');   // todas las pruebas «viven» el 2 de diciembre de 2026

/* Abre la app. `pdfs` simula lo que hay subido en data/pdf/ (nombre → contenido). */
async function abrir(page, { pdfs = { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf') }, esperar = true } = {}) {
  await page.clock.setFixedTime(HOY);
  await page.route('**/data/pdf/**', r => {
    const n = decodeURIComponent(r.request().url().split('/data/pdf/')[1].split('?')[0]);
    pdfs[n] ? r.fulfill({ body: pdfs[n], contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' });
  });
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.goto('/');
  if (esperar) await expect(page.locator('#rtrack .rcard').first()).toBeVisible({ timeout: 20_000 });
  return errores;
}

/* Voz simulada que imita al Safari del iPhone: descarta lo que se le pide justo después de «parar».
   Usa performance.now() porque las pruebas congelan Date.now() en el 2 de diciembre. */
const VOZ_IPHONE = (muda = false) => `(() => {
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  let ultimoParar = 0;
  const ss = { speaking: false, pending: false, leidos: 0, getVoices: () => [], pause() {}, resume() {},
    cancel() { ultimoParar = performance.now(); this.speaking = false; },
    speak(u) {
      if (${muda}) return;
      if (performance.now() - ultimoParar < 100) { setTimeout(() => u.onerror && u.onerror({ error: 'canceled' }), 10); return; }
      this.speaking = true;
      setTimeout(() => { u.onstart && u.onstart(); setTimeout(() => { this.speaking = false; this.leidos++; u.onend && u.onend(); }, 120); }, 20);
    } };
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
  Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', configurable: true });
})()`;

test.describe('Lector de PDF', () => {
  // Comprueba cada PDF real subido a data/pdf/: si archimadrid cambia el formato, salta aquí antes de publicar.
  const subidos = fs.readdirSync(path.join(RAIZ, 'data', 'pdf')).filter(f => f.toLowerCase().endsWith('.pdf'));
  for (const nombre of subidos) {
    test(`el PDF publicado «${nombre}» se lee completo y sin avisos`, async ({ page }) => {
      await page.clock.setFixedTime(HOY);
      await page.goto('/');
      const r = await page.evaluate(async n => {
        const days = await parseBuffer(await (await fetch('data/pdf/' + encodeURIComponent(n))).arrayBuffer());
        const [y, m] = days[0].date.split('-').map(Number);
        return { dias: days.length, delMes: new Date(y, m, 0).getDate(), avisos: LM.check(days),
          sinEvangelio: days.filter(d => d.masses.some(ms => !ms.sections.some(s => s.name.startsWith('Evangelio')))).map(d => d.date) };
      }, nombre);
      expect(r.avisos, 'avisos del lector').toEqual([]);
      expect(r.dias).toBe(r.delMes);
      expect(r.sinEvangelio).toEqual([]);
    });
  }

  test('colores litúrgicos: Adviento morado y la Inmaculada en azul', async ({ page }) => {
    await page.clock.setFixedTime(HOY);
    await page.goto('/');
    const colores = await page.evaluate(() => [
      LM.colorFor({ celebration: 'La Inmaculada Concepción de la Virgen María, patrona de España, solemnidad', season: 'Adviento · Semana 2 · Ciclo B' }),
      LM.colorFor({ celebration: 'Miércoles de la 1ª semana de Adviento, feria', season: 'Adviento · Semana 1 · Ciclo B' }),
      LM.colorFor({ celebration: 'Domingo de la 3ª semana de Adviento', season: 'Adviento · Semana 3 · Ciclo B' }),
      LM.colorFor({ celebration: 'San Esteban, protomártir, fiesta', season: 'Navidad · Ciclo B' }),
    ]);
    expect(colores).toEqual(['azul', 'morado', 'rosa', 'rojo']);
  });
});

test.describe('Lecturas que llegan solas', () => {
  test('un móvil nuevo recibe el mes sin hacer nada, y no lo vuelve a descargar', async ({ page }) => {
    const pedidos = [];
    page.on('request', r => { if (r.url().includes('/data/pdf/')) pedidos.push(decodeURIComponent(r.url().split('/data/pdf/')[1])); });
    const errores = await abrir(page);
    await expect(page.locator('#toast')).toContainText('Ya están las lecturas de diciembre de 2026');
    expect(pedidos).toContain('Diciembre_2026.pdf');
    const antes = pedidos.length;
    await page.reload();
    await expect(page.locator('#rtrack .rcard').first()).toBeVisible();
    await page.waitForTimeout(1000);
    expect(pedidos.slice(antes).filter(n => n.startsWith('Diciembre'))).toEqual([]);
    expect(errores).toEqual([]);
  });

  test('el mes siguiente subido con antelación también llega', async ({ page }) => {
    await abrir(page, { pdfs: { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf'), 'Enero_2027.pdf': FIX('prueba-enero.pdf') } });
    await expect.poll(() => page.evaluate(() => Object.keys(state.months).sort().join(','))).toBe('2026-12,2027-01');
  });

  test('sin nada publicado se explica y se puede cargar a mano', async ({ page }) => {
    await abrir(page, { pdfs: {}, esperar: false });
    await expect(page.locator('#empty h2')).toHaveText('Las lecturas aún no han llegado');
    await page.setInputFiles('#empty .pick', path.join(__dirname, 'fixtures', 'prueba-diciembre.pdf'));
    await expect(page.locator('#rtrack .rcard').first()).toBeVisible();
    await expect(page.locator('#toast')).toContainText('los 31 días están completos');
  });
});

test.describe('Lectura', () => {
  test('cabecera, tarjetas de lectura y tamaño de letra', async ({ page }) => {
    const errores = await abrir(page);
    await expect(page.locator('#eyebrow')).toHaveText('Hoy');
    await expect(page.locator('#title')).toHaveText('Miércoles, 2 de diciembre');
    await expect(page.locator('#rtrack .rcard')).toHaveCount(4);           // portada + 3 lecturas
    await page.locator('#rtrack .rcard').first().locator('.rnav .go').click();
    await expect(page.locator('#rprog button').nth(1)).toHaveClass(/on/);
    const tam = () => page.evaluate(() => getComputedStyle(document.querySelector('#rtrack .rcard:nth-child(2) section > p:not(.ref)')).fontSize);
    const antes = await tam();
    await page.click('#fsUp'); await page.click('#fsUp');
    expect(parseFloat(await tam())).toBeGreaterThan(parseFloat(antes));
    await page.click('#tabRead');
    await expect(page.locator('#viewRead section')).toHaveCount(3);
    expect(errores).toEqual([]);
  });

  test('barra inferior y calendario: hoy, próximo domingo y un día cualquiera', async ({ page }) => {
    await abrir(page);
    await expect(page.locator('.tabbar > *')).toHaveText(['Hoy', 'Escuchar', 'WhatsApp', 'Compartir', 'Más']);
    await page.click('#moreBtn');
    await expect(page.locator('#calTitle')).toHaveText('Diciembre 2026');
    await expect(page.locator('#goSunday')).toHaveText('Domingo 6 de diciembre');
    await page.click('#goSunday');
    await expect(page.locator('#title')).toHaveText('Domingo, 6 de diciembre');
    await page.click('#moreBtn');
    await page.locator('.cal-day', { hasText: /^15$/ }).click();
    await expect(page.locator('#title')).toHaveText('Martes, 15 de diciembre');
    await page.click('#navToday');
    await expect(page.locator('#title')).toHaveText('Miércoles, 2 de diciembre');
  });

  test('las nueve ilustraciones litúrgicas se dibujan sin errores', async ({ page }) => {
    const errores = await abrir(page, { pdfs: {}, esperar: false });
    await page.setInputFiles('#empty .pick', path.join(__dirname, 'fixtures', 'prueba-escenas.pdf'));
    await expect(page.locator('#rtrack .rcard').first()).toBeVisible();
    for (let i = 0; i < 9; i++) {
      await page.locator('#days .day').nth(i).click();
      await expect(page.locator('#pill')).toBeVisible();
    }
    await expect(page.locator('#pill span')).not.toContainText('Ciclo A · Ciclo A');
    expect(errores).toEqual([]);
  });
});

test.describe('Voz', () => {
  test('«Escuchar» lee todo y avanza las tarjetas (con los fallos del iPhone simulados)', async ({ page }) => {
    await page.addInitScript(VOZ_IPHONE(false));
    await abrir(page);
    await page.click('#navListen');
    await expect(page.locator('#navListen span')).toHaveText('Pausa');
    await expect(page.locator('#player')).toBeVisible();
    await expect.poll(() => page.evaluate(() => reader.idx), { timeout: 10_000 }).toBe(3);
    await expect.poll(() => page.evaluate(() => audio.state), { timeout: 10_000 }).toBe('idle');
    // Pulsar «Escuchar» en una tarjeta mientras ya está leyendo: el iPhone no debe quedarse mudo
    await page.click('#navListen');
    await page.evaluate(() => goCard(3, false));
    await page.locator('#rtrack .rcard').nth(3).locator('.splay').click();
    await expect.poll(() => page.evaluate(() => audio.state), { timeout: 3_000 }).toBe('speaking');
  });

  test('si la voz no arranca, la app lo dice en vez de quedarse callada', async ({ page }) => {
    await page.addInitScript(VOZ_IPHONE(true));
    await abrir(page);
    await page.click('#navListen');
    await expect(page.locator('#toast')).toContainText('La voz no ha arrancado', { timeout: 8_000 });
    await expect.poll(() => page.evaluate(() => audio.state)).toBe('idle');
  });
});

test.describe('Compartir', () => {
  test('WhatsApp, PDF de tarjetas y tarjetas sueltas', async ({ page }) => {
    await page.addInitScript(() => {
      window.__compartido = [];
      navigator.canShare = d => !!(d && d.files);
      navigator.share = async d => { window.__compartido.push(d.files.map(f => [f.name, f.type])); };
    });
    const errores = await abrir(page);
    expect(await page.getAttribute('#barWa', 'href')).toMatch(/^https:\/\/wa\.me\/\?text=.*La%20Palabra%20de%20hoy/);
    await page.click('#shareBtn');
    await expect(page.locator('#savePdf')).toBeEnabled({ timeout: 30_000 });
    await page.click('#savePdf');
    await expect.poll(() => page.evaluate(() => window.__compartido)).toEqual([[['La Palabra de hoy 2026-12-02.pdf', 'application/pdf']]]);
    await page.click('.sh-more summary');
    const alturas = await page.$$eval('#cards img', is => is.map(i => i.offsetHeight));
    expect(alturas.length).toBe(4);                                          // portada + una por lectura
    expect(new Set(alturas).size).toBe(1);                                   // todas con la misma altura
    expect(errores).toEqual([]);
  });
});

test.describe('App instalable', () => {
  test.use({ serviceWorkers: 'allow' });
  test('funciona sin conexión, también leyendo un PDF', async ({ page, context }) => {
    await abrir(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await expect(page.locator('#rtrack .rcard').first()).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#rtrack .rcard').first()).toBeVisible();
    await page.click('#moreBtn');
    await page.locator('#months summary').click();
    await page.setInputFiles('#months .pick', path.join(__dirname, 'fixtures', 'prueba-enero.pdf'));
    await expect(page.locator('#toast')).toContainText('enero');
  });

  test('los números de versión coinciden y todo el código está en la lista del service worker', () => {
    const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
    const version = sw.match(/const VERSION = 'v(\d+)'/)[1];
    const marcas = [...html.matchAll(/(?:href|src)="((?:css|js)\/[\w-]+\.(?:css|js))\?v=(\d+)"/g)];
    expect(marcas.length).toBeGreaterThan(0);
    for (const [, fichero, v] of marcas) expect(v, `${fichero} lleva ?v=${v}`).toBe(version);
    for (const f of fs.readdirSync(path.join(RAIZ, 'js'))) {
      expect(html, `index.html carga js/${f}`).toContain(`js/${f}?v=`);
      expect(sw, `sw.js guarda js/${f}`).toContain(`'${f.replace('.js', '')}'`);
    }
  });
});
