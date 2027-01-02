/* La capilla no se queda en «Un momento…» para siempre (Juan, 30 dic 2026): si el servidor no contesta,
   la respuesta llega cortada o una vela no termina de enviarse, sale «Reintentar» o se sigue cargando. */
const { test, expect } = require('@playwright/test');
const YO = { nombre: 'Juan', estado: 'aprobado', es_admin: false };
const VACIA = { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } };

// modo.familia: 'colgar' (nunca contesta), 'cortada' (contesta a medias) o 'bien'
async function entrar(page, modo) {
  await page.route('**/api/**', r => {
    const ruta = new URL(r.request().url()).pathname;
    if (ruta === '/api/familia' && modo.familia === 'colgar') return;
    if (ruta === '/api/familia' && modo.familia === 'cortada') return r.fulfill({ status: 200, contentType: 'application/json', body: '[{"id":2,"nom' });
    const datos = { '/api/yo': YO, '/api/capilla': VACIA, '/api/familia': [{ id: 2, nombre: 'Ana' }] }[ruta] || [];
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(datos) });
  });
  await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); localStorage.setItem('pl-capilla-nombre', 'Juan'); });
  await page.goto('/');
  await page.click('#navCapilla');
  await expect(page.getByRole('button', { name: /Te tengo presente/ })).toBeVisible({ timeout: 20_000 });
}
const abrir = page => page.getByRole('button', { name: /Te tengo presente/ }).click();

for (const [que, familia] of [['no contesta', 'colgar'], ['contesta a medias', 'cortada']]) {
  test(`si el servidor ${que}, sale «Reintentar», y al tocarlo carga`, async ({ page }) => {
    const modo = { familia };
    await entrar(page, modo); await abrir(page);
    const otra = page.locator('#capilla').getByRole('button', { name: 'Reintentar' });
    await expect(otra).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#capilla')).not.toContainText('Un momento…');
    modo.familia = 'bien'; await otra.click();
    await expect(page.getByRole('radio', { name: 'Ana' })).toBeVisible();
  });
}

test('en un iPhone antiguo, sin AbortSignal.timeout, La capilla carga igual', async ({ page }) => {
  await page.addInitScript(() => { delete AbortSignal.timeout; });
  await entrar(page, { familia: 'bien' }); await abrir(page);
  await expect(page.getByRole('radio', { name: 'Ana' })).toBeVisible();
});

test('una respuesta vacía del servidor vale: no se confunde con una cortada', async ({ page }) => {
  await entrar(page, { familia: 'bien' });
  await page.route('**/api/admin/copia', r => r.fulfill({ status: 200, body: '' }));
  expect(await page.evaluate(() => api('/api/admin/copia'))).toEqual({ estado: 200, datos: null });
});

test('al reintentar se ve que está cargando, y dos toques no lo piden dos veces', async ({ page }) => {
  const modo = { familia: 'cortada' };
  await entrar(page, modo); await abrir(page);
  const otra = page.locator('#capilla').getByRole('button', { name: 'Reintentar' });
  await expect(otra).toBeVisible();
  modo.familia = 'colgar'; await otra.click();
  await expect(page.locator('#capilla')).toContainText('Un momento…'); await expect(otra).toHaveCount(0);
});

for (const [que, familia, dice] of [['no llega', 'cortada', 'No se ha podido cargar la lista.'], ['está cargando', 'colgar', 'Un momento…']]) test(`al pedir oración, si la familia ${que} se dice; nunca «no hay nadie más»`, async ({ page }) => {
  await entrar(page, { familia });
  await page.getByRole('button', { name: 'Pedir oración' }).click();
  await page.locator('#capTexto').fill('Por un amigo'); await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('radio', { name: 'Elegir personas' }).click();
  await expect(page.locator('#capilla')).toContainText(dice);
  await expect(page.locator('#capilla')).not.toContainText('Aún no hay nadie más');
});

test('una vela que no termina de enviarse no deja parada la pantalla siguiente', async ({ page }) => {
  await entrar(page, { familia: 'bien' });
  await page.evaluate(() => { capVela.enCurso = new Promise(() => {}); });
  await abrir(page);
  await expect(page.getByRole('radio', { name: 'Ana' })).toBeVisible({ timeout: 10_000 });
});
