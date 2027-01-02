/* Versión 169: desde La capilla, «Atrás» devuelve a La capilla, y los avisos de «Amén» y de «Guardada…» se ven mejor.
   (El recordatorio de quien espera para entrar, en tests/worker/espera-entrar.test.js.) */
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const fs = require('fs'), path = require('path');
const FIX = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const VACIA = { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } };
const HOY = '2026-12-14';

async function abrir(page, antes) {
  await page.clock.setFixedTime(new Date(HOY + 'T10:00:00+01:00'));
  await page.route('**/data/pdf/**', r => /Diciembre_2026/.test(r.request().url()) ? r.fulfill({ body: FIX('prueba-diciembre.pdf'), contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' }));
  await page.route('**/api/**', r => {
    const x = { '/api/yo': { nombre: 'Juan', estado: 'aprobado', es_admin: false }, '/api/capilla': VACIA }[new URL(r.request().url()).pathname] || [];
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
  });
  await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); localStorage.setItem('pl-capilla-nombre', 'Juan'); });
  if (antes) await page.addInitScript(antes);
  await page.goto('/'); await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
}
const fecha = page => page.evaluate(() => state.date);
const paso = (page, k) => expect.poll(() => page.evaluate(k => !!(history.state && history.state[k]), k)).toBe(true);
const dia = (page, n) => page.locator('#calGrid .cal-day').nth(n - 1).click();
const guardar6 = page => page.evaluate(() => guardar('pl-guardadas', allDays().slice(0, 6).map(d => ({ id: 'p:' + d.date, tipo: 'palabra', iso: d.date, titulo: 'Palabra del día', frase: 'Una frase guardada para volver a ella', cita: 'Mateo 1, 1', texto: [], t: '1' }))));

const capilla = async page => { await page.click('#navCapilla'); await expect(page.locator('#capilla').getByRole('button', { name: 'Pedir oración' })).toBeVisible(); };
const enCapilla = async page => { await expect(page.locator('#more')).toBeHidden(); await expect(page.locator('#capilla').getByRole('button', { name: 'Pedir oración' })).toBeVisible(); await expect(page.locator('#home')).toBeHidden(); await expect.poll(() => fecha(page)).toBe(HOY); };
const estado = page => page.evaluate(() => JSON.stringify(history.state));

test.describe('de La capilla a un día, y volver (T141)', () => {
  test('el segundo «Atrás» vuelve a La capilla; el tercero, a Hoy', async ({ page }) => {
    await abrir(page); await capilla(page); await page.click('#moreBtn'); await dia(page, 10); await paso(page, 'dia'); await expect(page.locator('#home')).toBeVisible();
    await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await page.goBack(); await enCapilla(page); await paso(page, 'capilla');
    await page.goBack(); await expect(page.locator('#capilla')).toBeHidden(); await expect(page.locator('#home')).toBeVisible(); expect(await estado(page)).toBe('null');
  });
  test('cerrar el calendario con Escape hace lo mismo, también tras elegir otro día', async ({ page }) => {
    await abrir(page); await capilla(page); await page.click('#moreBtn'); await dia(page, 10); await paso(page, 'dia');
    await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await dia(page, 9); await paso(page, 'dia'); await expect(page.locator('#more')).toBeHidden(); expect(await fecha(page)).toBe('2026-12-09');
    await page.click('#moreBtn'); await dia(page, 11); await expect.poll(() => fecha(page)).toBe('2026-12-11'); await paso(page, 'dia');
    await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await page.keyboard.press('Escape'); await enCapilla(page); await paso(page, 'capilla');
    await page.goBack(); await expect(page.locator('#home')).toBeVisible(); expect(await estado(page)).toBe('null');
  });
  test('si con el calendario abierto se toca «Hoy», se va a Hoy', async ({ page }) => {
    await abrir(page); await capilla(page); await page.click('#moreBtn'); await dia(page, 10); await paso(page, 'dia');
    await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await page.click('#navToday');
    await expect(page.locator('#more')).toBeHidden(); await expect.poll(() => fecha(page)).toBe(HOY); await page.waitForTimeout(400);
    await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#capilla')).toBeHidden(); expect(await estado(page)).toBe('null');
  });
  test('desde «Guardadas», abierta en el calendario sobre La capilla, también se vuelve a ella', async ({ page }) => {
    await abrir(page); await guardar6(page); await page.evaluate(() => render()); await capilla(page); await page.click('#moreBtn'); await page.click('#verGuardadas');
    await page.locator('.gd-ir').nth(4).click(); await paso(page, 'dia'); await expect(page.locator('#home')).toBeVisible();
    await page.goBack(); await expect(page.locator('#guardadas')).toBeVisible(); await page.goBack(); await expect(page.locator('#guardadas')).toBeHidden(); await expect(page.locator('#more')).toBeVisible();
    await page.goBack(); await enCapilla(page);
  });
  test('después de volver a La capilla, otra visita normal al calendario no la reabre', async ({ page }) => {
    await abrir(page); await capilla(page); await page.click('#moreBtn'); await dia(page, 10); await paso(page, 'dia'); await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await page.goBack(); await enCapilla(page); await paso(page, 'capilla');
    await page.goBack(); await expect(page.locator('#home')).toBeVisible(); await page.click('#moreBtn'); await dia(page, 9); await paso(page, 'dia');
    await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await page.goBack(); await expect(page.locator('#more')).toBeHidden(); await page.waitForTimeout(300); await expect(page.locator('#capilla')).toBeHidden(); expect(await fecha(page)).toBe(HOY);
  });
  test('Leer, La capilla y Hoy no dejan un «Atrás» vacío', async ({ page }) => {
    await abrir(page); await page.click('#leerBtn'); await expect(page.locator('#lector')).toBeVisible(); await capilla(page);
    await page.click('#navToday'); await expect(page.locator('#home')).toBeVisible(); await expect.poll(() => estado(page)).toBe('null');
    await page.click('#leerBtn'); await capilla(page); await page.goBack(); await expect(page.locator('#home')).toBeVisible(); expect(await estado(page)).toBe('null');
  });
});

test.describe('avisos que se ven (T142)', () => {
  for (const [ancho, fs] of [[390, 0], [360, 26]]) test(`«Guardada…» no tapa la frase ni botones, a ${ancho}${fs ? ' y con la letra al máximo' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 740 }); await abrir(page); if (fs) { await page.evaluate(f => localStorage.setItem('pl-fs', f), String(fs)); await page.reload(); await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 }); }
    await page.click('#palGuardar'); await expect(page.locator('#toast')).toHaveClass(/on/); await page.waitForTimeout(300);
    const r = await page.evaluate(() => { const c = s => document.querySelector(s).getBoundingClientRect(), t = c('#toast'), toca = x => x.width && x.left < t.right && x.right > t.left && x.top < t.bottom - 1 && x.bottom > t.top + 1;
      const g = document.createRange(); g.selectNodeContents(document.querySelector('#frase'));
      return { frase: [...g.getClientRects()].some(toca), botones: [...document.querySelectorAll('#home button, .tabbar button')].filter(b => toca(b.getBoundingClientRect())).map(b => b.id || b.textContent), dentro: t.left >= 0 && t.right <= innerWidth && t.top >= 0 }; });
    expect(r).toEqual({ frase: false, botones: [], dentro: true });
    await page.evaluate(() => msg('Otro aviso')); const o = await page.evaluate(() => { const t = document.querySelector('#toast'), r = t.getBoundingClientRect(); return [getComputedStyle(t).position, Math.round(r.left + r.width / 2), t.getAttribute('style') || '']; });
    expect(o[0]).toBe('fixed'); expect(o[2]).toBe(''); await expect.poll(() => page.evaluate(() => { const r = document.querySelector('#toast').getBoundingClientRect(); return Math.round(r.left + r.width / 2); })).toBe(ancho / 2);
  });
  test('al guardar al final de Orar, lo dice el botón, y el lector de pantalla', async ({ page }) => {
    await abrir(page); await page.evaluate(async () => { await abrirOrar(5); paso(orar.pasos.indexOf('final')); });
    const b = page.locator('#orar .guardar'); await b.click(); await expect(b).toHaveText('La tienes en «Guardadas»'); await expect(page.locator('#ovLive')).toHaveText('Guardada. La tienes en «Guardadas».'); await expect(page.locator('#toast')).not.toHaveClass(/on/);
    await b.click(); await expect(b).toHaveText('Guardar esta palabra'); await expect(page.locator('#ovLive')).toHaveText('Quitada de Guardadas.');
  });
  test('la línea tras «Amén» se lee bien y crece con la letra', async ({ page }) => {
    await abrir(page); await page.evaluate(async () => { await abrirOrar(5); paso(orar.pasos.indexOf('rezo')); }); await page.fill('.ov-add input', 'por Pepa'); await page.click('#ovSig');
    const l = page.locator('.ov-aviso'); await expect(l).toBeVisible(); expect(await l.evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
    await page.waitForTimeout(900); expect((await new AxeBuilder({ page }).include('#orar').analyze()).violations).toEqual([]);
  });
});
