/* Versión 170: en la lista de peticiones se ve si hay un Rosario o una novena en marcha (T148),
   y la invitación a un Rosario suma en el número de La capilla hasta que se ve (T147). Datos inventados. */
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const PET = (id, mas = {}) => ({ id, estado: 'pide', texto: `Petición ${id}`, respuesta: null, autor: 'Carmen', mia: false, para: { todos: true }, velas: 2, vela_hoy: false,
  creada_en: '2026-12-14T06:00:00Z', gracias_en: null, novedades: [], vista_en: null, rosario_id: null, hora_id: null, novena: null, ...mas });
const ROS = (mas = {}) => ({ id: 7, peticion_id: 1, abierto: true, misterio_pendiente: false, unido: false, texto: 'Petición 1', autor: 'Carmen', misterios: 5, serie: 'gozosos', rezados: 2, mis_rezados: [], cierre_en: '2026-12-16T18:00:00Z', cerrado_en: null, ...mas });
const HORA = (mas = {}) => ({ id: 4, peticion_id: 2, texto: 'Petición 2', autor: 'Carmen', mio: false, serie: 'gozosos', empieza_en: '2026-12-14T20:00:00Z', fase: 'antes', unido: false, ...mas });
const NOV = (mas = {}) => ({ clave: 'int-3', tipo: 'intencion', textos: 'por-una-intencion', nombre: 'Novena por una intención', desde: '2026-12-12', hasta: '2026-12-20', dia: 3, terminada: false, personas: 2, unido: false, mia: false, autor: 'Carmen', intenciones: [{ texto: 'Petición 3', autor: 'Carmen', mia: false }], ...mas });
const VISTA = { id: 7, peticion_id: 1, autor: 'Carmen', mio: false, propia: false, misterios: 5, serie: 'gozosos', cierre_en: '2026-12-16T18:00:00Z', abierto: true, completo: false, rezados: [1, 2], unidos: { nombres: ['Luis'], mas: 0 }, unido: false, mis: [], intenciones: [{ texto: 'Petición 1', autor: 'Carmen', mia: false }] };
const CAP = { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } };

async function abrir(page, rutas = {}) {
  await page.clock.setFixedTime(new Date('2026-12-14T10:00:00+01:00'));
  await page.route('**/data/pdf/**', r => r.fulfill({ status: 404, body: '' }));
  const d = { '/api/yo': { nombre: 'Juan', estado: 'aprobado', es_admin: false }, '/api/capilla': CAP, '/api/peticiones': [PET(1, { rosario_id: 7 }), PET(2, { hora_id: 4 }), PET(3, { novena: 'int-3' }), PET(5)],
    '/api/rosarios': [ROS()], '/api/horas': [HORA()], '/api/novenas': [NOV()], '/api/rosarios/7': VISTA, ...rutas };
  await page.route('**/api/**', async r => {
    let x = d[new URL(r.request().url()).pathname]; if (typeof x === 'function') x = await x();
    return r.fulfill(x === 500 ? { status: 500, body: '' } : { contentType: 'application/json', body: JSON.stringify(x === undefined ? [] : x) });
  });
  await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); localStorage.setItem('pl-capilla-nombre', 'Juan'); });
  await page.goto('/?capilla=1');
  if (!await page.locator('#capilla').isVisible()) await page.click('#navCapilla');
  await expect(page.locator('#capJuntos')).toBeVisible();
}
const lista = async page => { await page.locator('.cap-puerta').first().click(); await expect(page.locator('.cap-tarjeta').first()).toBeVisible(); };
const tarjeta = (page, n) => page.locator('.cap-tarjeta').filter({ has: page.locator('.cap-texto', { hasText: `Petición ${n}` }) });
const num = page => page.locator('#navCapilla .nav-num');

test('cada petición dice lo que se reza por ella, y la que no tiene nada no dice nada', async ({ page }) => {
  await abrir(page); await lista(page);
  await expect(tarjeta(page, 1).locator('.cap-rezo')).toHaveText(/Nuevo Rosario por esta petición 2 de 5 misterios Ver y unirme/);
  await expect(tarjeta(page, 2).locator('.cap-rezo')).toHaveText(/Nuevo Rosario por esta petición Esta noche, a las 21:00 Ver y unirme/);
  await expect(tarjeta(page, 3).locator('.cap-rezo')).toHaveText(/Nuevo Novena por esta petición Día 3 de 9 Ver y unirme/);
  await expect(tarjeta(page, 5).locator('.cap-rezo')).toHaveCount(0);
  await expect(page.locator('.cap-tarjeta').filter({ hasText: 'Luis' })).toHaveCount(0);   // no dice quién reza
});
test('al tocarla se abre el Rosario sin unirse; «Atrás» vuelve a la lista y ya no es nuevo, tampoco al recargar', async ({ page }) => {
  const posts = []; page.on('request', r => { if (r.method() === 'POST' && /unirse/.test(r.url())) posts.push(r.url()); });
  await abrir(page); await lista(page);
  await tarjeta(page, 1).locator('.cap-rezo').click();
  await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible(); expect(posts).toEqual([]);
  await page.goBack(); await expect(page.locator('#capT')).toHaveText('Peticiones');
  await expect(tarjeta(page, 1).locator('.cap-rezo')).toBeVisible(); await expect(tarjeta(page, 1).locator('.cap-rezo-n')).toHaveCount(0);
  await expect(tarjeta(page, 2).locator('.cap-rezo-n')).toHaveCount(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-juntos-abiertos')))).toEqual(['ros:7']);
});
test('lo terminado no sale, y lo que se abrió se olvida', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pl-juntos-abiertos', '["ros:7","ros:99"]'));
  await abrir(page, { '/api/rosarios': [ROS({ abierto: false, cerrado_en: '2026-12-13T10:00:00Z' })], '/api/novenas': [NOV({ terminada: true, dia: null })], '/api/horas': [] });
  await lista(page); await expect(page.locator('.cap-rezo')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-juntos-abiertos')))).toEqual([]);
});
test('si una de las tres listas falla, se ve lo demás y no se olvida nada', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pl-juntos-abiertos', '["nov:int-3"]'));
  await abrir(page, { '/api/novenas': 500 }); await lista(page);
  await expect(tarjeta(page, 1).locator('.cap-rezo')).toBeVisible(); await expect(tarjeta(page, 3).locator('.cap-rezo')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-juntos-abiertos')))).toEqual(['nov:int-3']);
});
test('si lo que se reza tarda, la lista sale igual', async ({ page }) => {
  // Tarda desde que se abre la app: lo que ya ha llegado se comparte y no se vuelve a esperar (T156)
  await abrir(page, { '/api/novenas': () => new Promise(ok => setTimeout(ok, 9000, [NOV()])) });
  await page.locator('.cap-puerta').first().click();
  await expect(tarjeta(page, 5)).toBeVisible({ timeout: 6000 }); await expect(page.locator('.cap-rezo')).toHaveCount(0);
});
test('mi petición, lo que acaba de empezar y lo que ya sigo', async ({ page }) => {
  await abrir(page, { '/api/peticiones': [PET(1, { mia: true, rosario_id: 7, novena: 'int-3' }), PET(2, { rosario_id: 8 })],
    '/api/rosarios': [ROS({ unido: true }), ROS({ id: 8, peticion_id: 2, rezados: 0 })], '/api/horas': [] });
  await lista(page);
  await expect(tarjeta(page, 1).locator('.cap-rezo')).toHaveText([/^📿Rezan un Rosario por lo tuyo 2 de 5 misterios Ver›$/, /Novena por tu petición Día 3 de 9 Ver y unirme/]);
  await expect(tarjeta(page, 2).locator('.cap-rezo')).toHaveText(/Rosario por esta petición Acaba de empezar/);
});
test('con novedades o petición nueva, un solo reclamo: la franja dorada va debajo y sin «Nuevo»', async ({ page }) => {
  await abrir(page, { '/api/peticiones': [PET(1, { rosario_id: 7, nuevas: 1, ultima: { tipo: 'novedad', n: 1 } }), PET(2, { hora_id: 4, nueva: true })] }); await lista(page);
  await expect(tarjeta(page, 1).locator('.cap-franja + .cap-rezo')).toBeVisible();
  await expect(page.locator('.cap-rezo')).toHaveCount(2); await expect(page.locator('.cap-rezo-n')).toHaveCount(0);
});
test('Rosario y novena nuevos a la vez: «Nuevo» sale una sola vez', async ({ page }) => {
  await abrir(page, { '/api/peticiones': [PET(1, { rosario_id: 7, novena: 'int-3' })] }); await lista(page);
  await expect(page.locator('.cap-rezo')).toHaveCount(2); await expect(page.locator('.cap-rezo-n')).toHaveCount(1);
});
test('la invitación suma en La capilla y en «Rezar juntos» hasta entrar a verla (T147)', async ({ page }) => {
  await abrir(page, { '/api/novenas': [NOV({ dia: 1 })] });
  await expect(num(page)).toHaveText('3'); await expect(page.locator('#capJuntos .cap-tile-n')).toHaveText('3');
  await expect(page.locator('#capJuntos')).toHaveAttribute('aria-label', 'Rezar juntos, hoy empieza una novena y te invitan a 2 Rosarios');
  await page.click('#capJuntos'); await expect(num(page)).toBeHidden();
  await page.reload(); await page.waitForTimeout(800); await expect(num(page)).toBeHidden();
});
test('también deja de sumar al abrir ese Rosario, y no suma si ya me he unido', async ({ page }) => {
  await abrir(page, { '/api/horas': [HORA({ unido: true })] });
  await expect(num(page)).toHaveText('1'); await lista(page);
  await tarjeta(page, 1).locator('.cap-rezo').click(); await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible(); await expect(num(page)).toBeHidden();
});
test('al darse de baja no queda en el móvil qué se había visto, ni el número', async ({ page }) => {
  await abrir(page); await lista(page); await tarjeta(page, 1).locator('.cap-rezo').click(); await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible();
  await expect(num(page)).toHaveText('1');
  await page.evaluate(() => { window.capConfirmar = async () => true; darmeDeBaja(); });
  await expect.poll(() => page.evaluate(() => [localStorage.getItem('pl-juntos-abiertos'), localStorage.getItem('pl-juntos-vistos'), localStorage.getItem('pl-int-vistos')])).toEqual([null, null, null]);
  await expect(num(page)).toBeHidden();
});
test('«Rezan un Rosario por lo tuyo» solo si ha rezado alguien más que yo', async ({ page }) => {
  await abrir(page, { '/api/peticiones': [PET(1, { mia: true, rosario_id: 7 })], '/api/rosarios': [ROS({ unido: true, rezados: 1, mis_rezados: [1] })] }); await lista(page);
  await expect(page.locator('.cap-rezo')).toHaveText(/Rosario por tu petición 1 de 5 misterios Ver/);
});
test('una invitación ya abierta no vuelve a sumar, tampoco tras unirse y decir «No voy a poder»', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pl-juntos-abiertos', '["hora:4"]'));
  await abrir(page, { '/api/rosarios': [] }); await page.waitForTimeout(600); await expect(num(page)).toBeHidden();
});
test('al abrir desde el aviso con la red lenta, el número no se queda', async ({ page }) => {
  let lento = true; const lista7 = () => (lento ? new Promise(ok => setTimeout(ok, 1500, [ROS()])) : [ROS()]);
  await abrir(page, { '/api/rosarios': lista7, '/api/horas': [] });
  await page.evaluate(() => capIr('rosario', { id: 7 })); await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible();
  await page.waitForTimeout(2000); await expect(num(page)).toBeHidden();
});
test('entrar en «Rezar juntos» antes de que llegue la cuenta también la da por vista', async ({ page }) => {
  await abrir(page, { '/api/rosarios': () => new Promise(ok => setTimeout(ok, 1200, [ROS()])), '/api/horas': [] });
  await page.click('#capJuntos'); await page.waitForTimeout(2600); await expect(num(page)).toBeHidden();
});
test('«Atrás» vuelve a la misma petición de la lista', async ({ page }) => {
  await abrir(page, { '/api/peticiones': [...[11, 12, 13, 14, 15, 16].map(n => PET(n)), PET(1, { rosario_id: 7 })] }); await lista(page);
  const b = page.locator('.cap-rezo'); await b.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); const y = await page.evaluate(() => scrollY); expect(y).toBeGreaterThan(300);
  await b.click(); await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible(); expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.goBack(); await expect(b).toBeVisible(); await page.waitForTimeout(300); expect(Math.abs(await page.evaluate(() => scrollY) - y)).toBeLessThan(40);   // «Nuevo» ya no está: la tarjeta mide unos 26 px menos
  await expect(b).toBeInViewport();
});
test('si tras «Atrás» se toca «Mías», se abre desde arriba', async ({ page }) => {
  let lento = false; const l = [...[11, 12, 13, 14, 15, 16].map(n => PET(n)), PET(1, { rosario_id: 7 })];
  await abrir(page, { '/api/peticiones': () => (lento ? new Promise(ok => setTimeout(ok, 700, l)) : l) }); await lista(page);
  await page.locator('.cap-rezo').click(); await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible();
  lento = true; await page.goBack(); await page.getByRole('button', { name: /^Mías/ }).click();
  await expect(tarjeta(page, 11)).toBeVisible(); await page.waitForTimeout(900); expect(await page.evaluate(() => scrollY)).toBe(0);
});
test('darse de baja con la cuenta aún en camino no deja número ni marcas', async ({ page }) => {
  let lento = false;
  await abrir(page, { '/api/rosarios': () => (lento ? new Promise(ok => setTimeout(ok, 1200, [ROS()])) : [ROS()]) }); await expect(num(page)).toHaveText('2');
  lento = true; await page.click('#capJuntos');
  await page.evaluate(() => { capContarJuntos(); capJuntosVistos(); window.capConfirmar = async () => true; darmeDeBaja(); });
  await page.waitForTimeout(2500); await expect(num(page)).toBeHidden();
  expect(await page.evaluate(() => [localStorage.getItem('pl-juntos-abiertos'), localStorage.getItem('pl-juntos-vistos'), localStorage.getItem('pl-int-vistos')])).toEqual([null, null, null]);
});
for (const [nombre, tema, ancho, letra] of [['de día', 'light', 390, 19], ['de noche', 'dark', 390, 19], ['estrecho y letra máxima', 'light', 360, 26]])
  test(`accesible y sin desbordar: ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.addInitScript(([t, l]) => { localStorage.setItem('pl-tema', JSON.stringify(t)); localStorage.setItem('pl-theme', t); localStorage.setItem('pl-fs', String(l)); }, [tema, letra]);
    await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' });
    await abrir(page, { '/api/peticiones': [PET(1, { rosario_id: 7, novena: 'int-3' }), PET(2, { hora_id: 4, nuevas: 1, ultima: { tipo: 'novedad', n: 1 } })] }); await lista(page); await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const b of await page.locator('.cap-rezo').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await new AxeBuilder({ page }).include('#capilla').analyze()).violations.map(v => v.id)).toEqual([]);
    if (process.env.FOTO) await page.screenshot({ path: `${process.env.FOTO}/170-${nombre.replace(/ /g, '-')}.png`, fullPage: true });
  });
