/* La app no pregunta lo mismo muchas veces y la lista de peticiones no espera a lo que tarda (T156). Datos inventados.
   En la 170, al abrir se pedían las mismas tres listas ocho o nueve veces, y la de peticiones las esperaba hasta tres segundos. */
const { test, expect } = require('@playwright/test');
const TRES = ['/api/rosarios', '/api/horas', '/api/novenas'];
const PET = (id, mas = {}) => ({ id, estado: 'pide', texto: `Petición ${id}`, respuesta: null, autor: 'Carmen', mia: false, para: { todos: true }, velas: 2, vela_hoy: false,
  creada_en: '2026-12-14T06:00:00Z', gracias_en: null, novedades: [], vista_en: null, rosario_id: null, hora_id: null, novena: null, ...mas });
const ROS = (mas = {}) => ({ id: 7, peticion_id: 1, abierto: true, misterio_pendiente: false, unido: false, texto: 'Petición 1', autor: 'Carmen', misterios: 5, serie: 'gozosos', rezados: 2, mis_rezados: [], cierre_en: '2026-12-16T18:00:00Z', cerrado_en: null, ...mas });
const CAP = { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } };

// Abre Hoy como miembro. `veces` cuenta lo que se pide; `rutas` cambia una respuesta (500, un valor o una función).
async function abrir(page, rutas = {}) {
  const veces = {};
  await page.clock.setFixedTime(new Date('2026-12-14T10:00:00+01:00'));
  await page.route('**/data/pdf/**', r => r.fulfill({ status: 404, body: '' }));
  const d = { '/api/yo': { nombre: 'Juan', estado: 'aprobado', es_admin: false }, '/api/capilla': CAP, '/api/peticiones': [PET(1, { rosario_id: 7 }), PET(2)], '/api/rosarios': [ROS()], ...rutas };
  await page.route('**/api/**', async r => {
    const ruta = new URL(r.request().url()).pathname; veces[ruta] = (veces[ruta] || 0) + 1;
    let x = d[ruta]; if (typeof x === 'function') x = await x(veces[ruta]);
    return r.fulfill(x === 500 ? { status: 500, body: '' } : { contentType: 'application/json', body: JSON.stringify(x === undefined ? [] : x) }).catch(() => {});
  });
  await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); localStorage.setItem('pl-capilla-nombre', 'Juan'); });
  await page.goto('/'); await page.waitForTimeout(1200);
  return veces;
}
const entrar = async page => { await page.click('#navCapilla'); await expect(page.locator('#capJuntos')).toBeVisible(); };
const lista = async page => { await page.locator('.cap-puerta').first().click(); await expect(page.locator('.cap-tarjeta').first()).toBeVisible(); };

test('abrir la app, entrar en La capilla y ver las peticiones pide cada lista una sola vez', async ({ page }) => {
  const veces = await abrir(page);
  await entrar(page); await lista(page);
  await expect(page.locator('.cap-rezo')).toHaveCount(1);
  for (const r of TRES) expect(veces[r], r).toBe(1);
});
test('si una lista tarda, las peticiones salen enseguida sin ella', async ({ page }) => {
  await abrir(page, { '/api/novenas': () => new Promise(ok => setTimeout(ok, 9000, [])) });
  await entrar(page);
  const t = Date.now(); await lista(page);
  expect(Date.now() - t).toBeLessThan(2500);
});
test('después de hacer algo que lo cambia, o al volver a la app, se pregunta de nuevo', async ({ page }) => {
  const veces = await abrir(page);
  const pide = () => page.evaluate(async () => (await apiCompartida('/api/rosarios')).datos.length);
  await pide(); expect(veces['/api/rosarios']).toBe(1);
  await page.evaluate(() => api('/api/peticiones/1/vela', { metodo: 'POST', cuerpo: {} })); await pide();
  expect(veces['/api/rosarios']).toBe(1);   // una vela no cambia ningún Rosario
  await page.evaluate(() => api('/api/rosarios/7/unirse', { metodo: 'POST', cuerpo: {} })); await pide();
  expect(veces['/api/rosarios']).toBe(2);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pide();
  expect(veces['/api/rosarios']).toBe(3);
});
test('al salir en todos los móviles no queda nada de lo compartido', async ({ page }) => {
  await abrir(page);
  expect(await page.evaluate(() => apiComun.size)).toBe(3);
  await page.evaluate(() => api('/api/salir-todos', { metodo: 'POST', cuerpo: {} }));
  expect(await page.evaluate(() => apiComun.size)).toBe(0);
});
test('un fallo no se guarda: la siguiente vez se pregunta otra vez', async ({ page }) => {
  await abrir(page, { '/api/rosarios': 500 });
  expect(await page.evaluate(async () => { await apiCompartida('/api/rosarios'); return apiComun.has('/api/rosarios'); })).toBe(false);
});
test('un Rosario que empieza otra persona y ya he abierto no vuelve a salir como «Nuevo»', async ({ page }) => {
  const VISTA = { id: 7, peticion_id: 1, autor: 'Carmen', mio: false, propia: false, misterios: 5, serie: 'gozosos', cierre_en: '2026-12-16T18:00:00Z', abierto: true, completo: false, rezados: [1, 2], unidos: { nombres: ['Luis'], mas: 0 }, unido: false, mis: [], intenciones: [{ texto: 'Petición 1', autor: 'Carmen', mia: false }] };
  await abrir(page, { '/api/rosarios': n => (n === 1 ? [] : [ROS()]), '/api/rosarios/7': VISTA });   // al abrir la app aún no había empezado
  await entrar(page); await page.evaluate(() => capIr('rosario', { id: 7 }));
  await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible();
  await page.goBack(); await expect(page.locator('#capJuntos')).toBeVisible(); await lista(page);
  await expect(page.locator('.cap-rezo')).toHaveCount(1); await expect(page.locator('.cap-rezo-n')).toHaveCount(0);
});
test('con la red algo lenta, tras unirse y volver atrás la petición sigue diciendo que tiene un Rosario', async ({ page }) => {
  let lento = false;
  const VISTA = { id: 7, peticion_id: 1, autor: 'Carmen', mio: false, propia: false, misterios: 5, serie: 'gozosos', cierre_en: '2026-12-16T18:00:00Z', abierto: true, completo: false, rezados: [1, 2], unidos: { nombres: ['Luis'], mas: 0 }, unido: false, mis: [], intenciones: [{ texto: 'Petición 1', autor: 'Carmen', mia: false }] };
  const tarda = x => () => (lento ? new Promise(ok => setTimeout(ok, 1300, x)) : x);
  await abrir(page, { '/api/rosarios': tarda([ROS()]), '/api/horas': tarda([]), '/api/novenas': tarda([]), '/api/rosarios/7': VISTA, '/api/rosarios/7/unirse': { ...VISTA, unido: true } });
  await entrar(page); await lista(page);
  await page.locator('.cap-rezo').click(); await page.getByRole('button', { name: 'Me uno' }).click(); await page.waitForTimeout(300);
  lento = true; await page.goBack();
  await expect(page.locator('.cap-tarjeta').first()).toBeVisible(); await expect(page.locator('.cap-rezo')).toHaveCount(1);
});
test('si las peticiones tardan más que lo que se reza, no se tira lo que ya ha llegado', async ({ page }) => {
  await abrir(page, { '/api/peticiones': () => new Promise(ok => setTimeout(ok, 2200, [PET(1, { rosario_id: 7 })])) });
  await entrar(page); await page.evaluate(() => apiOlvidar()); await lista(page);
  await expect(page.locator('.cap-rezo')).toHaveCount(1);
});
test('una consulta atascada no frena a las siguientes', async ({ page }) => {
  await abrir(page, { '/api/novenas': n => (n === 1 ? new Promise(ok => setTimeout(ok, 12000, [])) : []) });
  await entrar(page); await page.waitForTimeout(2500); await lista(page);
  await expect(page.locator('.cap-rezo')).toHaveCount(1);
});
test('lo que se preguntó mientras se enviaba un cambio no se queda guardado', async ({ page }) => {
  const veces = await abrir(page, { '/api/rosarios/7/unirse': () => new Promise(ok => setTimeout(ok, 600, {})) });
  await page.evaluate(async () => { const envio = api('/api/rosarios/7/unirse', { metodo: 'POST', cuerpo: {} }); await apiCompartida('/api/rosarios'); await envio; await apiCompartida('/api/rosarios'); });
  expect(veces['/api/rosarios']).toBe(3);   // al abrir, a medias y después
});
