// T120: llevar un santo al calendario del móvil (A123, probado por Juan en A125 y A126).
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const FIX = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function guardar(page, nombre, { letra, esquema = 'light', ancho = 390 } = {}) {
  await page.setViewportSize({ width: ancho, height: 800 }); await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' });
  if (letra) await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
  await page.clock.setFixedTime(new Date('2026-12-02T10:00:00+01:00'));
  await page.route('**/data/pdf/**', r => /Diciembre_2026/.test(r.request().url()) ? r.fulfill({ body: FIX('prueba-diciembre.pdf'), contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' }));
  await page.goto('/'); await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
  await page.click('#moreBtn'); await page.click('#verSantos'); await page.locator('#santosQ').fill(nombre);
  await page.locator('#santosRes').getByRole('button', { name: 'Guardar en Mis eventos' }).click();
  await expect(page.locator('#santosT')).toHaveText('Guardado');
}
const poner = page => page.locator('#santosRes').getByRole('button', { name: 'Ponerlo también en el calendario del móvil' });

test('Google Calendar se abre con el santo, el día y todos los años; «atrás» vuelve a «Guardado»', async ({ page, context }) => {
  await context.route('https://calendar.google.com/**', r => r.fulfill({ status: 200, body: 'ok' }));
  await guardar(page, 'César'); await poner(page).click();
  await expect(page.locator('#calRes')).toContainText('«Santo de César», 15 de abril, todos los años');
  await expect(page.locator('#calRes')).not.toContainText('iPhone'); await expect(page.locator('#calT')).toHaveText('Ponerlo en tu calendario');
  await page.waitForTimeout(600);
  const [otra] = await Promise.all([context.waitForEvent('page'), page.locator('#calRes a').click()]);
  const q = new URL(otra.url()).searchParams;
  expect([q.get('text'), q.get('dates'), q.get('recur'), q.get('details')]).toEqual(['Santo de César', '20270415/20270416', 'RRULE:FREQ=YEARLY', null]);
  await expect(page.locator('#calRes').getByRole('button', { name: 'Cerrar' })).toBeVisible();
  await page.goBack(); await expect(page.locator('#calendario')).toBeHidden(); await expect(page.locator('#santosT')).toHaveText('Guardado');
});

test('sin conexión no abre Google, y lo dice', async ({ page, context }) => {
  await guardar(page, 'César'); await poner(page).click(); await page.waitForTimeout(600); await context.setOffline(true);
  await page.locator('#calRes a').click();
  await expect(page.locator('#toast')).toContainText('Ahora no hay conexión'); expect(context.pages()).toHaveLength(1);
});

test('el archivo del iPhone: bien escrito, sin dedicatoria, y con el cambio de año', async ({ page }) => {
  await guardar(page, 'César');
  const r = await page.evaluate(() => ({
    a: calArchivo({ id: 'x1', tipo: 'santo', nombre: 'Ana, María; José', fecha: '12-31', texto: 'Privado' }),
    largo: calArchivo({ id: 'x2', tipo: 'santo', nombre: 'Ñ'.repeat(40), fecha: '01-01' }),
    f: ['12-01', '12-02', '12-31'].map(fecha => calFechas({ fecha }, '2026-12-02')), no: [{ fecha: '02-29' }, { movil: 'rocio' }, null].map(calSirve) }));
  expect(r.a).toContain('SUMMARY:Santo de Ana\\, María\\; José\r\n'); expect(r.a).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\nRRULE:FREQ=YEARLY');
  expect(r.a).not.toContain('Privado'); expect(r.a).not.toMatch(/palabra|x1/i);
  for (const l of r.largo.split('\r\n')) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75);
  expect(r.largo.replace(/\r\n /g, '')).toContain('Ñ'.repeat(40));
  expect(r.f).toEqual([['20271201', '20271202'], ['20261202', '20261203'], ['20261231', '20270101']]); expect(r.no).toEqual([false, false, false]);
});

test('una fiesta que cambia de día cada año no ofrece el calendario', async ({ page }) => {
  await guardar(page, 'Rocío'); await expect(poner(page)).toHaveCount(0);
});

test('quien dijo «Ahora no» lo encuentra al volver a buscarlo', async ({ page }) => {
  await guardar(page, 'César'); await page.locator('#santosRes').getByRole('button', { name: 'Listo' }).click();
  await expect(page.locator('#santos')).toBeHidden(); await page.waitForTimeout(600);
  await page.click('#verSantos'); await page.locator('#santosQ').fill('César'); await poner(page).click();
  await expect(page.locator('#calRes')).toContainText('«Santo de César»');
});

const dosToques = async (page, l, ms = 150) => { const b = await l.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.touchscreen.tap(x, y); await page.waitForTimeout(ms); await page.touchscreen.tap(x, y); await page.waitForTimeout(700); };
test('un doble toque al cerrar no pulsa lo de debajo, ni abre Google dos veces', async ({ page, context }) => {
  await context.route('https://calendar.google.com/**', r => r.fulfill({ status: 200, body: 'ok' }));
  await guardar(page, 'César');
  for (const [b, ms] of [['Ahora no', 60], ['Ahora no', 300], ['Cerrar', 150]]) {
    await poner(page).click(); await page.waitForTimeout(600);
    await dosToques(page, page.locator('#calendario').getByRole('button', { name: b }).last(), ms);
    await expect(page.locator('#calendario')).toBeHidden(); await expect(page.locator('#evento')).toBeHidden(); await expect(page.locator('#santosT')).toHaveText('Guardado');
  }
  await poner(page).click(); await page.waitForTimeout(600);
  await page.locator('#calRes a').evaluate(a => { a.click(); a.click(); }); await page.waitForTimeout(500); expect(context.pages()).toHaveLength(2);
});

test.describe('en un iPhone', () => {
  test.use({ userAgent: IPHONE });
  test('un doble toque con el menú abierto no descarga nada ni lo da por hecho', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.canShare = () => true; let dentro = false; window.veces = 0;
      navigator.share = () => { window.veces++; if (dentro) return Promise.reject(new DOMException('x', 'InvalidStateError')); dentro = true; return new Promise((_, no) => setTimeout(() => { dentro = false; no(new DOMException('x', 'AbortError')); }, 500)); };
    });
    await guardar(page, 'César'); await poner(page).click(); await page.waitForTimeout(600);
    await dosToques(page, page.locator('#calRes button.opt'));
    expect(await page.evaluate(() => window.veces)).toBe(1);
    await expect(page.locator('#calRes').getByRole('button', { name: 'Ahora no' })).toBeVisible(); await expect(page.locator('#toast')).not.toContainText('descargas');
  });
  test('sale primero su calendario, y comparte el archivo; si se cierra el menú, no dice que esté hecho', async ({ page }) => {
    await page.addInitScript(() => {
      window.compartido = []; navigator.canShare = () => true;
      navigator.share = async d => { if (window.cancela) throw new DOMException('x', 'AbortError'); window.compartido.push([d.files[0].name, d.files[0].type, await d.files[0].text()]); };
    });
    await guardar(page, 'César'); await poner(page).click(); await page.waitForTimeout(600);
    await expect(page.locator('#calRes .opt').first()).toContainText('Calendario del iPhone');
    await expect(page.locator('#calRes button.opt')).toContainText('elige «Calendario»');   // dentro del botón: se lee antes de tocar (Sesento)
    const correo = page.locator('#calRes').getByText('elige «Mail»'), tras = page.locator('#calRes').getByText('Si la has guardado allí, ya está.');
    await expect(correo).toBeHidden(); await expect(tras).toBeHidden();
    await page.evaluate(() => { window.cancela = true; }); await page.locator('#calRes button.opt').click();
    await expect(page.locator('#calRes').getByRole('button', { name: 'Ahora no' })).toBeVisible();
    await expect(correo).toBeVisible(); await expect(tras).toBeHidden();
    await page.evaluate(() => { window.cancela = false; }); await page.locator('#calRes button.opt').click();
    await expect(page.locator('#calRes').getByRole('button', { name: 'Cerrar' })).toBeVisible(); await expect(tras).toBeVisible();
    const [n, t, x] = (await page.evaluate(() => window.compartido))[0];
    expect([n, t]).toEqual(['santo.ics', 'text/calendar']); expect(x).toContain('SUMMARY:Santo de César');
  });
});

for (const [n, o] of [['de día', {}], ['de noche', { esquema: 'dark', ancho: 360 }], ['con la letra al máximo', { letra: '26', ancho: 360 }]])
  test(`accesible y sin desbordar, ${n}`, async ({ page }, info) => {
    await guardar(page, 'César', o); await page.screenshot({ path: info.outputPath('guardado.png') });
    await poner(page).click(); await page.waitForTimeout(600); await page.screenshot({ path: info.outputPath('calendario.png') });
    await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
    expect(await page.evaluate(async () => (await axe.run('#calendario', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id))).toEqual([]);
    const r = await page.locator('#calendario').evaluate(e => [e.scrollWidth - e.clientWidth, Math.min(...[...e.querySelectorAll('button,a')].map(x => x.offsetHeight))]);
    expect(r[0]).toBeLessThanOrEqual(0); expect(r[1]).toBeGreaterThanOrEqual(44);
  });
