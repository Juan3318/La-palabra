// Peticiones en reposo (js/capilla-reposo.js): «¿Seguimos rezando por esto?», solo para quien pidió.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { AxeBuilder } = require('@axe-core/playwright');

const PDF = fs.readFileSync(path.join(__dirname, 'fixtures', 'prueba-diciembre.pdf'));
const HOY = new Date('2026-12-30T10:00:00+01:00');
const hace = d => new Date(HOY - d * 864e5).toISOString();
const PET = x => ({ id: 8, estado: 'pide', texto: 'Por mi madre, que está con el tratamiento.', respuesta: null, autor: 'Ana', mia: true, para: { todos: true },
  velas: 3, vela_hoy: false, creada_en: hace(14), gracias_en: null, novedades: [], quienes: [], pregunta: true, reposo: false, ...x });
const QUIETA = PET({ id: 4, texto: 'Por mi hermano, que busca trabajo.', creada_en: hace(22), pregunta: false, reposo: true });
const NUEVA = PET({ id: 10, texto: 'Por mi examen de enero.', creada_en: hace(3), pregunta: false });
const PREGUNTA = { id: 8, texto: PET().texto, velas: 3, creada_en: PET().creada_en };

async function preparar(page, { pregunta = PREGUNTA, mia = PET(), lista = [NUEVA, PET(), QUIETA], rutas = {}, letra, oscuro } = {}) {
  const red = [], errores = [], e = { pregunta };
  page.on('pageerror', x => errores.push(x.message));
  if (oscuro) await page.emulateMedia({ colorScheme: 'dark' });
  await page.clock.setFixedTime(HOY);
  await page.route('**/data/pdf/**', r => r.request().url().includes('Diciembre_2026') ? r.fulfill({ body: PDF, contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' }));
  await page.route(/goatcounter|accounts\.google/, r => r.fulfill({ status: 200, body: '' }));
  await page.route('**/api/**', r => {
    const u = new URL(r.request().url()), clave = `${r.request().method()} ${u.pathname}`, j = (datos, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(datos) });
    red.push(clave);
    if (clave in rutas) return rutas[clave] === 'cortar' ? r.abort('internetdisconnected') : j({}, rutas[clave]);
    if (clave === 'GET /api/yo') return j({ nombre: 'Ana', estado: 'aprobado', es_admin: false });
    if (clave === 'GET /api/capilla') return j({ velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, pregunta: e.pregunta,
      numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } });
    if (clave === 'GET /api/peticiones') return j(lista);
    const d = clave.match(/^GET \/api\/peticiones\/(\d+)$/);
    if (d) return j([NUEVA, mia, QUIETA].find(p => p.id === +d[1]));
    if (/seguir$/.test(clave)) { e.pregunta = null; return j({ id: 8 }); }
    if (/gracias$/.test(clave)) return j({ id: 8 });
    if (/^DELETE/.test(clave)) return r.fulfill({ status: 204, body: '' });
    return j([]);
  });
  await page.addInitScript(l => { localStorage.setItem('pl-uso-prueba', '1'); localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1');
    if (l) localStorage.setItem('pl-fs', l); }, letra);
  await page.goto('/');
  await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
  await page.click('#navCapilla'); await expect(page.locator('#capilla')).toBeVisible();
  return { red, errores };
}
const caja = page => page.locator('.cap-pregunta');
const boton = (page, name) => page.locator('#capilla').getByRole('button', { name, exact: true });
const abrirMia = async (page, id) => { await page.evaluate(i => capIr('detalle', { id: i }), id); await expect(page.locator('#capT')).toHaveText('Tu petición'); };

test('en la entrada pregunta debajo de «Deja aquí lo que traes», con las velas; «Sí» cierra en paz y no repite la pregunta', async ({ page }) => {
  const { red, errores } = await preparar(page);
  await expect(caja(page)).toContainText('¿Seguimos rezando por esto?');
  await expect(caja(page)).toContainText('«Por mi madre, que está con el tratamiento.»');
  await expect(caja(page)).toContainText('Lo pediste el 16 de diciembre. 3 personas han encendido una vela por ti, y siguen encendidas.');
  const y = async s => (await page.locator(s).boundingBox()).y;
  expect(await y('.cap-pregunta')).toBeGreaterThan(await y('.cap-traes'));
  await boton(page, 'Sí, seguid rezando').click();
  await expect(page.locator('#capT')).toHaveText('Seguimos rezando contigo');
  await expect(page.locator('#capT')).toBeFocused();
  await expect(page.locator('.cap-cierre')).toContainText('Tu petición sigue en La capilla. No la llevas a solas.');
  expect(red).toContain('POST /api/peticiones/8/seguir');
  await boton(page, 'Volver a la capilla').click();
  await expect(page.locator('.cap-traes')).toBeVisible(); await page.waitForTimeout(300);
  await expect(caja(page)).toHaveCount(0);
  expect(errores).toEqual([]);
});

test('sin velas no dice cuántas hay; con una, en singular; sin nada que preguntar (o con el servidor anterior), no sale', async ({ page, browser }) => {
  await preparar(page, { pregunta: { ...PREGUNTA, velas: 0 } });
  await expect(caja(page)).toContainText('Lo pediste el 16 de diciembre.');
  await expect(caja(page)).not.toContainText('una vela por ti');
  for (const [pregunta, n] of [[{ ...PREGUNTA, velas: 1 }, 1], [null, 0], [undefined, 0]]) {
    const c = await browser.newContext({ baseURL: 'http://localhost:8765', serviceWorkers: 'block', timezoneId: 'Europe/Madrid' }), p = await c.newPage();
    // «undefined» en las opciones pondría la de serie: el servidor anterior se imita quitando la clave.
    await preparar(p, pregunta === undefined ? { pregunta: null } : { pregunta });
    await expect(p.locator('.cap-puerta').first()).toBeVisible(); await p.waitForTimeout(300);
    await expect(caja(p)).toHaveCount(n);
    if (n) await expect(caja(p)).toContainText('1 persona ha encendido una vela por ti, y sigue encendida.');
    await c.close();
  }
});

test('sin red al responder: lo dice con calma, el botón sigue ahí y se puede repetir', async ({ page }) => {
  await preparar(page, { rutas: { 'POST /api/peticiones/8/seguir': 'cortar' } });
  await boton(page, 'Sí, seguid rezando').click();
  await expect(page.locator('#capMsg')).toHaveText('No se ha podido guardar. Inténtalo de nuevo.');
  await expect(boton(page, 'Sí, seguid rezando')).toBeEnabled();
});

test('«Dar gracias» en la entrada abre la petición con el formulario; «Ahora no» devuelve la pregunta', async ({ page }) => {
  const { red } = await preparar(page);
  await caja(page).getByRole('button', { name: 'Dar gracias' }).click();
  await expect(page.locator('#capRespuesta')).toBeFocused();
  await boton(page, 'Ahora no').click();
  await expect(boton(page, 'Sí, seguid rezando')).toBeVisible();
  await caja(page).getByRole('button', { name: 'Dar gracias' }).click();
  await page.click('#capGraciasOk');
  await expect(page.locator('#capT')).toHaveText('Gracias a Dios');
  expect(red).toContain('POST /api/peticiones/8/gracias');
});

test('«Retirarla» en la entrada pide confirmación y se queda en La capilla', async ({ page }) => {
  const { red } = await preparar(page);
  await caja(page).getByRole('button', { name: 'Retirarla' }).click();
  await page.click('#capConfirmaNo');
  expect(red.some(x => x.startsWith('DELETE'))).toBe(false);
  await caja(page).getByRole('button', { name: 'Retirarla' }).click();
  await page.click('#capConfirmaSi');
  await expect(caja(page)).toHaveText('Se ha retirado.');
  await expect(caja(page)).toBeFocused();
  await expect(page.locator('.cap-traes')).toBeVisible();
  expect(red).toContain('DELETE /api/peticiones/8');
});

test('dentro de la petición: la pregunta, «Contar cómo va» y ningún botón repetido', async ({ page }) => {
  await preparar(page); await abrirMia(page, 8);
  await expect(caja(page)).toContainText('¿Seguimos rezando por esto?');
  await expect(caja(page)).not.toContainText('«Por mi madre');
  for (const n of ['Dar gracias', 'Retirarla', 'Contar cómo va', 'Cambiar el texto']) await expect(boton(page, n)).toHaveCount(1);
  await boton(page, 'Sí, seguid rezando').click();
  await expect(page.locator('#capT')).toHaveText('Seguimos rezando contigo');
});

test('con una vela nueva: primero quién la ha encendido y, debajo, la pregunta', async ({ page }) => {
  await preparar(page, { mia: PET({ vista_en: hace(2), quienes: [{ nombre: 'Luis', cuando: hace(1) }] }) }); await abrirMia(page, 8);
  const vela = page.locator('.cap-mias', { hasText: 'Quién ha encendido vela por ti' });
  await expect(vela).toHaveCount(1); await expect(vela).toContainText('Luis');
  expect((await vela.boundingBox()).y).toBeLessThan((await caja(page).boundingBox()).y);
  await expect(boton(page, 'Sí, seguid rezando')).toBeVisible();
});

test('en «Mías», lo que reposa va aparte y al final; se puede volver a compartir', async ({ page }) => {
  await preparar(page);
  await page.evaluate(() => capIr('peticiones', { pest: 'pide', filtro: 'mias' }));
  const r = page.locator('.cap-reposo');
  await expect(r).toContainText('Ahora solo las ves tú. Puedes volver a compartirlas cuando quieras.');
  await expect(r.locator('.cap-tarjeta')).toHaveCount(1); await expect(page.locator('.cap-tarjeta')).toHaveCount(3);
  await r.getByRole('button', { name: 'Ver la petición' }).click();
  await expect(caja(page)).toContainText('En reposo');
  await expect(boton(page, 'Contar cómo va')).toHaveCount(0); await expect(boton(page, 'Cambiar el texto')).toHaveCount(0);
  await expect(boton(page, 'Retirarla')).toHaveCount(1);
  await boton(page, 'Volver a compartirla').click();
  await expect(page.locator('#capT')).toHaveText('Volvemos a rezar contigo');
});

test('si todas reposan, no se dice «Aún no has pedido oración»', async ({ page }) => {
  await preparar(page, { lista: [QUIETA] });
  await page.evaluate(() => capIr('peticiones', { pest: 'pide', filtro: 'mias' }));
  await expect(page.locator('.cap-reposo .cap-tarjeta')).toHaveCount(1);
  await expect(page.locator('.cap-vacio')).toHaveCount(0);
});

for (const [nombre, ancho, op] of [['claro', 390, {}], ['noche', 390, { oscuro: true }], ['360 px con la letra al máximo', 360, { letra: '26' }]]) {
  test(`accesibilidad: ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    const { errores } = await preparar(page, op);
    const revisar = async donde => {
      await page.waitForTimeout(900);
      const { violations } = await new AxeBuilder({ page }).include('#capilla').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map(v => `${v.id} ${v.nodes.map(n => n.target)}`), donde).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), donde).toBeLessThanOrEqual(0);
      for (const b of await page.locator('.cap-pregunta button').all()) expect((await b.boundingBox()).height, donde).toBeGreaterThanOrEqual(44);
      if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${nombre.slice(0, 5).trim()}-${donde}.png`, fullPage: true });
    };
    await expect(caja(page)).toBeVisible(); await revisar('entrada');
    await abrirMia(page, 8); await expect(caja(page)).toBeVisible(); await revisar('peticion');
    await abrirMia(page, 4); await expect(caja(page)).toBeVisible(); await revisar('reposo');
    await page.evaluate(() => capIr('peticiones', { pest: 'pide', filtro: 'mias' })); await expect(page.locator('.cap-reposo')).toBeVisible(); await revisar('mias');
    expect(errores).toEqual([]);
  });
}
