/* Cuatro arreglos de la versión 168: «Amén» añade lo escrito, un día elegido siempre se ve y «Atrás» vuelve a donde se estaba,
   y «Guardadas» con la × a la vista y su aviso sin tapar botones. (El tope de avisos al pedir entrar, en tests/worker.) */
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

test.describe('«Rezo por»: «Amén» con algo escrito', () => {
  const rezo = async page => { await page.evaluate(async () => { localStorage.removeItem('pl-a-medias'); await abrirOrar(5); paso(orar.pasos.indexOf('rezo')); }); await expect(page.locator('.ov-add input')).toBeVisible(); };
  const lista = page => page.evaluate(() => misIntenciones().map(i => i.n));
  test('lo añade, lo dice en el paso siguiente y no lo deja a medias', async ({ page }) => {
    await abrir(page); await rezo(page);
    await page.fill('.ov-add input', 'por la salud de Pepa'); await page.click('#ovSig');
    await expect(page.locator('.ov-aviso')).toHaveText('Lo que has escrito ya está en tus intenciones.'); await expect(page.locator('.ov-amen')).toBeVisible();
    expect(await lista(page)).toEqual(['la salud de Pepa']); expect(await page.evaluate(() => localStorage.getItem('pl-intencion-borrador'))).toBeNull();
  });
  test('sin nada escrito, o con algo que ya estaba, sigue sin decir nada', async ({ page }) => {
    await abrir(page); await rezo(page);
    await page.fill('.ov-add input', '   '); await page.click('#ovSig'); await expect(page.locator('.ov-amen')).toBeVisible(); await expect(page.locator('.ov-aviso')).toHaveCount(0);
    expect(await lista(page)).toEqual([]);
    await page.evaluate(() => { anadirIntencion('Ana'); cerrarOrar(); }); await expect(page.locator('#orar')).toBeHidden(); await rezo(page);
    await page.fill('.ov-add input', 'Ana'); await page.click('#ovSig'); await expect(page.locator('.ov-amen')).toBeVisible(); await expect(page.locator('.ov-aviso')).toHaveCount(0);
    expect(await lista(page)).toEqual(['Ana']);
  });
});

test.describe('elegir un día y volver', () => {
  test('el segundo «Atrás» desde el calendario lleva a hoy', async ({ page }) => {
    await abrir(page); await page.click('#moreBtn'); await dia(page, 10); await paso(page, 'dia'); expect(await fecha(page)).toBe('2026-12-10');
    await page.goBack(); await expect(page.locator('#more')).toBeVisible();
    await page.goBack(); await expect(page.locator('#more')).toBeHidden(); await expect.poll(() => fecha(page)).toBe(HOY); await expect(page.locator('#home')).toBeVisible();
  });
  test('al volver al calendario se puede elegir otro día, y se queda en él', async ({ page }) => {
    await abrir(page); await page.click('#moreBtn'); await dia(page, 10); await paso(page, 'dia'); await page.goBack(); await expect(page.locator('#more')).toBeVisible();
    await dia(page, 9); await paso(page, 'dia'); await page.waitForTimeout(200); expect(await fecha(page)).toBe('2026-12-09'); await expect(page.locator('#more')).toBeHidden();
    await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await page.goBack(); await expect.poll(() => fecha(page)).toBe(HOY);
  });
  test('desde La capilla, el día elegido se ve; «Atrás» vuelve al calendario', async ({ page }) => {
    await abrir(page); await page.click('#navCapilla'); await expect(page.locator('#capilla').getByRole('button', { name: 'Pedir oración' })).toBeVisible();
    await page.evaluate(() => capIr('peticiones', {})); await page.click('#moreBtn'); await dia(page, 10);
    await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#capilla')).toBeHidden(); await paso(page, 'dia'); expect(await fecha(page)).toBe('2026-12-10');
    await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await page.goBack(); await expect(page.locator('#more')).toBeHidden(); await expect(page.locator('#home')).toBeVisible(); await expect.poll(() => fecha(page)).toBe(HOY);
    expect(await page.evaluate(() => JSON.stringify(history.state))).toBe('null');
  });
  test('desde La capilla, con un grupo sin guardar, se pregunta: si se queda, no cambia nada', async ({ page }) => {
    await abrir(page); await page.click('#navCapilla'); await expect(page.locator('#capilla').getByRole('button', { name: 'Pedir oración' })).toBeVisible();
    await page.evaluate(() => { cap.guardia = { titulo: '¿Guardar?', texto: () => 'Hay cambios.', hayCambios: () => true, guardar: ok => ok() }; });
    await page.click('#moreBtn'); await dia(page, 10); await expect(page.locator('#capConfirma')).toBeVisible();
    await page.goBack(); await expect(page.locator('#capConfirma')).toBeHidden(); await page.waitForTimeout(200);
    await expect(page.locator('#capilla')).toBeVisible(); expect(await fecha(page)).toBe(HOY);
    await page.click('#moreBtn'); await dia(page, 10); await page.click('#capConfirmaNo');
    await expect(page.locator('#home')).toBeVisible(); await paso(page, 'dia'); expect(await fecha(page)).toBe('2026-12-10');
  });
  for (const cal of [false, true]) test(`desde «Guardadas»${cal ? ', abierta en el calendario' : ''}, «Atrás» vuelve a esa guardada y no sale de la app`, async ({ page }) => {
    await abrir(page); await guardar6(page); await page.evaluate(() => render());
    if (cal) { await page.click('#moreBtn'); await page.click('#verGuardadas'); } else await page.click('#verGuardadasHome');
    await page.locator('.gd-ir').nth(4).click(); await expect(page.locator('#guardadas')).toBeHidden(); await expect(page.locator('#more')).toBeHidden(); await paso(page, 'dia');
    const elegido = await fecha(page); expect(elegido).not.toBe(HOY);
    await page.goBack(); await expect(page.locator('#guardadas')).toBeVisible(); await expect(page.locator('.gd-ir').nth(4)).toBeFocused(); await expect(page.locator('.gd-ir').nth(4)).toBeInViewport();
    await page.goBack(); await expect(page.locator('#guardadas')).toBeHidden();
    if (cal) { await expect(page.locator('#more')).toBeVisible(); await page.goBack(); await expect(page.locator('#more')).toBeHidden(); }
    await expect.poll(() => fecha(page)).toBe(HOY); await expect(page.locator('#home')).toBeVisible();
  });
});

test.describe('«Guardadas», a 360 y con la letra al máximo', () => {
  const grande = () => localStorage.setItem('pl-fs', '26');
  test('la × sigue a la vista al bajar, y funciona', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await abrir(page, grande); await guardar6(page); await page.evaluate(() => abrirGuardadas());
    await page.evaluate(() => { const g = document.querySelector('#guardadas'); g.scrollTop = g.scrollHeight; });
    await expect.poll(() => page.evaluate(() => document.querySelector('#guardadas').scrollTop)).toBeGreaterThan(200);
    await expect(page.locator('#guardX')).toBeInViewport({ ratio: 1 }); expect((await new AxeBuilder({ page }).include('#guardadas').analyze()).violations).toEqual([]);
    await page.click('#guardX'); await expect(page.locator('#guardadas')).toBeHidden();
  });
  test('el aviso «Guardada…» no tapa ningún botón', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await abrir(page, grande); await page.click('#palGuardar');
    await expect(page.locator('#toast')).toHaveText('Guardada. La tienes en «Guardadas».'); await expect(page.locator('#toast')).toHaveClass(/on/); await page.waitForTimeout(300);
    const tapados = await page.evaluate(() => { const t = document.querySelector('#toast').getBoundingClientRect(); return [t.top >= 0 && t.left >= 0 && t.right <= innerWidth && t.bottom <= innerHeight, [...document.querySelectorAll('#home button, .tabbar button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.left < t.right && r.right > t.left && r.top < t.bottom - 1 && r.bottom > t.top + 1; }).map(b => b.id || b.textContent)]; });
    expect(tapados).toEqual([true, []]);
    // Con el marcador abajo del todo, el aviso va encima: no tapa la barra ni se sale
    for (const abajo of [600, 640, 664]) {
      await page.evaluate(y => { msg(''); const b = document.querySelector('#palGuardar'); scrollBy({ top: b.getBoundingClientRect().bottom - y, behavior: 'instant' }); b.click(); }, abajo); await page.waitForTimeout(300);
      const [t, barra, m] = await page.evaluate(() => ['#toast', '.tabbar', '#palGuardar'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top, r.bottom]; }));
      expect(m[1]).toBeGreaterThan(abajo - 30); expect(t[0]).toBeGreaterThanOrEqual(0); expect(t[1], `marcador en ${abajo}`).toBeLessThanOrEqual(barra[0] + 1);
    }
    // El aviso siguiente vuelve a su sitio de siempre
    await page.evaluate(() => msg('Otro aviso')); expect(await page.evaluate(() => getComputedStyle(document.querySelector('#toast')).position)).toBe('fixed');
  });
});

test('la ficha de la Anunciación es cierta también cuando la fiesta cambia de día', async ({ page }) => {
  await abrir(page); await page.evaluate(() => getSanto('2027-04-05')); await expect.poll(() => page.evaluate(() => getSanto('2027-04-05')?.nombre)).toBe('La Anunciación del Señor');
  expect(await page.evaluate(() => JSON.stringify(getSanto('2027-04-05')))).toContain('la fecha de la fiesta es el 25 de marzo, nueve meses antes de Navidad.');
});
