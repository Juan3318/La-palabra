/* Siete arreglos de la versión 167 (A148): lo escrito no se pierde, la voz se calla, «Atrás» vuelve al calendario,
   la Anunciación en su día y el aviso de la inteligencia artificial en «Guardadas». */
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const fs = require('fs'), path = require('path');
const FIX = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const MIA = { id: 8, autor: 'Juan', mia: true, texto: 'Por mi padre', estado: 'pide', para: { todos: true }, creada_en: '2026-12-13T10:00:00Z', velas: 0, quienes: [], novedades: [] };
const VACIA = { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } };

async function abrir(page, { hoy = '2026-12-14', api = {}, antes } = {}) {
  await page.clock.setFixedTime(new Date(hoy + 'T10:00:00+01:00'));
  await page.route('**/data/pdf/**', r => /Diciembre_2026/.test(r.request().url()) ? r.fulfill({ body: FIX('prueba-diciembre.pdf'), contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' }));
  const enviado = [];
  await page.route('**/api/**', async r => {
    const q = r.request(), clave = `${q.method()} ${new URL(q.url()).pathname}`;
    if (q.method() === 'POST') enviado.push([clave, q.postDataJSON()]);
    let x = { 'GET /api/yo': [200, { nombre: 'Juan', estado: 'aprobado', es_admin: false }], 'GET /api/capilla': [200, VACIA], 'GET /api/peticiones/8': [200, MIA], ...api }[clave] || [200, []];
    if (typeof x === 'function') x = await x();
    return x === 'cortar' ? r.abort() : r.fulfill({ status: x[0], contentType: 'application/json', body: JSON.stringify(x[1]) });
  });
  await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); localStorage.setItem('pl-capilla-nombre', 'Juan'); });
  if (antes) await page.addInitScript(antes);
  await page.goto('/');
  return enviado;
}
const lista = page => expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
const mia = async page => { await page.click('#navCapilla'); await expect(page.locator('#capilla').getByRole('button', { name: 'Pedir oración' })).toBeVisible(); await page.evaluate(() => capIr('detalle', { id: 8 })); await expect(page.locator('#capilla')).toContainText('Por mi padre'); };

test('«Rezo por»: lo escrito sin añadir sigue ahí al salir y al cerrar la app; al añadirlo, se quita', async ({ page }) => {
  await abrir(page); await lista(page);
  const rezo = async () => { await page.evaluate(async () => { localStorage.removeItem('pl-a-medias'); await abrirOrar(5); paso(orar.pasos.indexOf('rezo')); }); await expect(page.locator('.ov-add input')).toBeVisible(); };
  await rezo(); await expect(page.locator('.ov-sigue')).toBeHidden();
  await page.fill('.ov-add input', 'la salud de Pepa'); await page.click('#ovX');
  await page.reload(); await lista(page); await rezo();
  await expect(page.locator('.ov-add input')).toHaveValue('la salud de Pepa'); await expect(page.locator('.ov-sigue')).toBeVisible();
  // Abrir «Mis intenciones» no lo borra, ni lo mezcla con lo que se escribe allí
  expect(await page.evaluate(() => { inLimpiar(); return Object.keys(inBorradores()); })).toEqual(['rezo']);
  await page.click('.ov-add button'); await expect(page.locator('.ov-lista')).toContainText('la salud de Pepa');
  await expect(page.locator('.ov-sigue')).toBeHidden(); expect(await page.evaluate(() => localStorage.getItem('pl-intencion-borrador'))).toBeNull();
});

test('Dar gracias: si el primer envío se queda sin respuesta, el segundo lo corrige', async ({ page }) => {
  let resp = 'cortar';
  const enviado = await abrir(page, { api: { 'POST /api/peticiones/8/gracias': () => resp } }); await lista(page); await mia(page);
  await page.click('#capDarGracias'); await page.fill('#capRespuesta', 'Está en casa'); await page.click('#capGraciasOk');
  await expect(page.locator('#capMsg')).toContainText('sigue aquí');
  resp = [200, { id: 8 }]; await page.fill('#capRespuesta', 'Está en casa y anda'); await page.click('#capGraciasOk');
  await expect.poll(() => enviado.filter(x => /gracias/.test(x[0])).map(x => x[1])).toEqual([{ respuesta: 'Está en casa' }, { respuesta: 'Está en casa y anda', corrige: true }]);
});

test('Dar gracias: salir del formulario y volver no pierde la corrección, ni un envío lento borra lo nuevo', async ({ page }) => {
  let resp = 'cortar', soltar; const lenta = new Promise(ok => { soltar = ok; });
  const P = { ...MIA }, enviado = await abrir(page, { api: { 'GET /api/peticiones/8': () => [200, P], 'POST /api/peticiones/8/gracias': async () => { if (resp === 'lenta') await lenta; return resp === 'lenta' ? [409, { error: 'ya-gracias' }] : resp; } } });
  const textos = () => enviado.filter(x => /gracias/.test(x[0])).map(x => x[1]);
  await lista(page); await mia(page);
  await page.click('#capDarGracias'); await page.fill('#capRespuesta', 'Está en casa'); await page.click('#capGraciasOk'); await expect(page.locator('#capMsg')).toContainText('sigue aquí');
  await page.getByRole('button', { name: 'Ahora no' }).click(); await page.click('#capDarGracias'); await page.fill('#capRespuesta', 'Está en casa y anda');
  resp = 'lenta'; await page.click('#capGraciasOk'); await page.goBack(); await mia(page); await page.click('#capDarGracias'); await page.fill('#capRespuesta', 'Ya pasea');
  soltar(); await page.waitForTimeout(400);
  await expect(page.locator('#capRespuesta')).toHaveValue('Ya pasea');   // no se la saca de donde está
  expect(textos().at(-1)).toEqual({ respuesta: 'Está en casa y anda' });   // y el envío lento no se repite: pisaría lo de ahora
  // Sale sin enviar. Al volver ya es una acción de gracias: lo que quedó a medias se enseña y se puede guardar
  Object.assign(P, { estado: 'gracias', respuesta: 'Está en casa y anda', gracias_en: '2026-12-14T08:59:00Z' }); resp = [200, { id: 8 }];
  await page.goBack(); await mia(page); await expect(page.locator('#capRespuesta')).toHaveValue('Ya pasea');
  await page.locator('#capGraciasOk').click(); await expect.poll(() => textos().at(-1)).toEqual({ respuesta: 'Ya pasea', corrige: true });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('pl-capilla-borradores'))).toBeNull();
});

test('Dar gracias: si ya habían llegado, lo escrito después de volver también se guarda', async ({ page }) => {
  const r = [[409, { error: 'ya-gracias' }], [200, { id: 8 }]];
  const todos = await abrir(page, { api: { 'POST /api/peticiones/8/gracias': () => r.shift() } }); await lista(page); await mia(page);
  await page.click('#capDarGracias'); await page.fill('#capRespuesta', 'Está en casa y anda'); await page.click('#capGraciasOk');
  await expect(page.locator('#capRespuesta')).toHaveCount(0);
  expect(todos.filter(x => /gracias/.test(x[0])).map(x => x[1])).toEqual([{ respuesta: 'Está en casa y anda' }, { respuesta: 'Está en casa y anda', corrige: true }]);
  expect(await page.evaluate(() => localStorage.getItem('pl-capilla-borradores'))).toBeNull();
});

test('Contar cómo va: mientras se envía no se escribe, y lo escrito al volver no se borra', async ({ page }) => {
  let soltar; const espera = new Promise(ok => { soltar = ok; });
  await abrir(page, { api: { 'POST /api/peticiones/8/novedades': async () => { await espera; return [201, { id: 41 }]; } } }); await lista(page); await mia(page);
  await page.click('#capContar'); await page.fill('#capNovedad', 'Sigue igual'); await page.click('#capNovedadOk');
  await expect(page.locator('#capNovedad')).toHaveJSProperty('readOnly', true);
  await page.goBack(); await mia(page); await page.click('#capContar'); await page.fill('#capNovedad', 'Ya ha mejorado');
  soltar();
  await expect.poll(() => page.evaluate(() => capContando.size)).toBe(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-capilla-borradores'))['contar:8'].texto)).toBe('Ya ha mejorado');
});

test('un envío lento no saca a la persona de Hoy, del calendario ni de otra petición', async ({ page }) => {
  let soltar; const api = { 'GET /api/peticiones/9': [200, { ...MIA, id: 9, texto: 'Por mi hermana' }] };
  for (const [k, r] of [['novedades', [201, { id: 41 }]], ['gracias', [200, { id: 8 }]]]) api[`POST /api/peticiones/8/${k}`] = async () => { await new Promise(ok => { soltar = ok; }); return r; };
  await abrir(page, { api }); await lista(page);
  const suelta = async () => { await expect.poll(() => !!soltar).toBe(true); soltar(); soltar = null; await page.waitForTimeout(300); };
  await mia(page); await page.click('#capContar'); await page.fill('#capNovedad', 'Mejor'); await page.click('#capNovedadOk'); await page.click('#navToday'); await expect(page.locator('#home')).toBeVisible();
  await suelta(); expect(await page.evaluate(() => JSON.stringify(history.state))).toBe('null'); await expect(page.locator('#home')).toBeVisible();
  await mia(page); await page.click('#capContar'); await page.fill('#capNovedad', 'Mejor'); await page.click('#capNovedadOk'); await page.click('#moreBtn'); await expect(page.locator('#more')).toBeVisible();
  await suelta(); await expect(page.locator('#more')).toBeVisible(); await page.goBack(); await expect(page.locator('#more')).toBeHidden(); await expect(page.locator('#capilla')).toContainText('Por mi padre'); await expect(page.locator('#capNovedad')).toHaveCount(0);
  await page.click('#capDarGracias'); await page.click('#capGraciasOk'); await page.goBack(); await page.evaluate(() => capIr('detalle', { id: 9 })); await expect(page.locator('#capilla')).toContainText('Por mi hermana'); await page.click('#capDarGracias');
  await suelta(); await expect(page.locator('#capilla')).toContainText('Por mi hermana'); await expect(page.locator('#capRespuesta')).toBeVisible();
});

test('lo que queda a medias en La capilla se borra a los siete días con solo abrir la app', async ({ page }) => {
  await abrir(page, { antes: () => { if (!localStorage.getItem('pl-capilla-borradores')) localStorage.setItem('pl-capilla-borradores', JSON.stringify({
    'contar:8': { texto: 'viejo', cuando: Date.parse('2026-12-06') }, 'contar:9': { texto: 'adelantado', cuando: Date.parse('2027-06-01') }, pide: { texto: 'de ayer', cuando: Date.parse('2026-12-13') } })); } });
  await lista(page);
  const x = await page.evaluate(() => JSON.parse(localStorage.getItem('pl-capilla-borradores')));
  expect(Object.keys(x).sort()).toEqual(['contar:9', 'pide']); expect(x['contar:9'].cuando).toBe(Date.parse('2026-12-14T10:00:00+01:00'));
  // Con la app abierta en segundo plano, al volver a ella
  await page.clock.setFixedTime(new Date('2026-12-22T10:00:00+01:00')); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  expect(await page.evaluate(() => localStorage.getItem('pl-capilla-borradores'))).toBeNull();
});

test('«Sin mi nombre» se recuerda al volver, aunque no se toque el texto', async ({ page }) => {
  await abrir(page); await lista(page);
  const r = await page.evaluate(() => {
    const caja = () => { const a = document.createElement('textarea'); return capMediasEn('novena:x', a, 'Por Ana', false); };
    const m = caja(); m.nombre(true); const a = caja().anonima; caja().nombre(false); const b = localStorage.getItem('pl-capilla-borradores');
    // En el Rosario, igual; y al revés no: lo que va sin nombre nunca lo gana solo
    const ros = autor => { const v = { id: 7, abierto: true, unido: true, mio: false, autor: 'Ana', intenciones: [{ texto: 'Por Luis', autor, mia: true }] }; return rosMiIntencion(v, null, null, false, { clave: 'rosario:7' }); };
    const pulsa = (autor, cual) => { const c = ros(autor); document.body.append(c); c.querySelector('button')?.click(); c.querySelector(cual).click(); c.remove(); return JSON.parse(localStorage.getItem('pl-capilla-borradores') || '{}')['rosario:7']?.anonima; };
    const d = pulsa('Juan', '#rosSinNombre'), e = ros('Juan').querySelector('#rosSinNombre').checked; localStorage.removeItem('pl-capilla-borradores');
    return [a, b, d, e, pulsa(null, '#rosConNombre')];
  });
  expect(r).toEqual([true, null, true, true, undefined]);
});

test('al abrir Orar o «A solas con Él», las lecturas en voz alta se callan del todo', async ({ page }) => {
  await abrir(page, { antes: () => {
    window.dicho = []; let u = null;
    const ss = { get speaking() { return !!u; }, pending: false, paused: false, getVoices: () => [], resume() {}, pause() {},
      speak(x) { u = x; window.dicho.push(x.text); setTimeout(() => x.onstart && x.onstart()); }, cancel() { const x = u; u = null; if (x) setTimeout(() => x.onerror && x.onerror({ error: 'interrupted' })); } };
    Object.defineProperty(window, 'speechSynthesis', { value: ss });
  } });
  await lista(page);
  for (const abre of ['abrirOrar(5)', 'abrirSolas()']) {
    await page.evaluate(() => startReading()); await expect.poll(() => page.evaluate(() => audio.state)).toBe('speaking');
    const n = await page.evaluate(() => dicho.length);
    await page.evaluate(abre); await expect(page.locator('#orar')).toBeVisible(); await page.waitForTimeout(600);
    expect(await page.evaluate(() => [dicho.length, audio.state])).toEqual([n, 'idle']);
    await page.evaluate(() => cerrarOrar()); await expect(page.locator('#orar')).toBeHidden(); await page.waitForTimeout(100);
  }
});

test('calendario: «Atrás» desde el día elegido vuelve al calendario, y después a Hoy', async ({ page }) => {
  await abrir(page); await lista(page);
  const dia = n => page.locator('#calGrid .cal-day').nth(n - 1).click();
  const fecha = () => page.evaluate(() => state.date);
  await page.click('#moreBtn'); await dia(10); await expect(page.locator('#more')).toBeHidden(); await expect.poll(() => page.evaluate(() => history.state && history.state.dia)).toBe(1);
  expect(await fecha()).toBe('2026-12-10');
  // Otro día desde ahí no alarga el camino de vuelta
  await page.click('#moreBtn'); await dia(11); await expect(page.locator('#more')).toBeHidden(); await expect.poll(() => page.evaluate(() => history.state && history.state.dia)).toBe(1);
  // Leer y volver sigue dejando en el día
  await page.click('#leerBtn'); await expect(page.locator('#lector')).toBeVisible(); await page.goBack(); await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#more')).toBeHidden();
  await page.goBack(); await expect(page.locator('#more')).toBeVisible(); await expect(page.locator('#calTitle')).toHaveText('Diciembre 2026');
  await page.goBack(); await expect(page.locator('#more')).toBeHidden(); await expect(page.locator('#home')).toBeVisible();
  expect(await page.evaluate(() => location.pathname)).toBe('/');
  // Con las lecturas abiertas debajo también
  await page.click('#leerBtn'); await page.click('#moreBtn'); await dia(9); await expect(page.locator('#home')).toBeVisible();
  await expect.poll(() => page.evaluate(() => history.state && history.state.dia)).toBe(1); await page.goBack(); await expect(page.locator('#more')).toBeVisible();
});

test('calendario: después de tocar «Hoy», «Atrás» ya no abre el calendario', async ({ page }) => {
  await abrir(page); await lista(page);
  const elegir = async () => { await page.click('#moreBtn'); await page.locator('#calGrid .cal-day').nth(9).click(); await expect.poll(() => page.evaluate(() => history.state && history.state.dia)).toBe(1); };
  const limpio = async () => { await expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).toBe('null'); await page.waitForTimeout(150); await expect(page.locator('#more')).toBeHidden(); expect(await page.evaluate(() => state.date)).toBe('2026-12-14'); };
  await elegir(); await page.click('#navToday'); await limpio();
  await elegir(); await page.click('#leerBtn'); await page.click('#navToday'); await limpio();
  await elegir(); await page.evaluate(() => { const b = document.querySelector('#navToday'); b.click(); b.click(); }); await limpio(); expect(page.url()).toContain('localhost');   // dos toques seguidos no sacan de la app
  await elegir(); await page.click('#navCapilla'); await expect(page.locator('#capilla')).toBeVisible(); await page.click('#navToday'); await limpio(); await expect(page.locator('#home')).toBeVisible();
});

test('la Anunciación de 2027 es el 5 de abril, no el Jueves Santo', async ({ page }) => {
  await abrir(page); await lista(page);
  expect(await page.evaluate(() => [2024, 2025, 2026, 2027, 2028, 2029, 2035].map(anunciacionDe))).toEqual(
    ['2024-04-08', '2025-03-25', '2026-03-25', '2027-04-05', '2028-03-25', '2029-04-09', '2035-04-02']);
  await page.evaluate(() => getSanto('2027-04-05'));
  await expect.poll(() => page.evaluate(() => getSanto('2027-04-05')?.nombre)).toBe('La Anunciación del Señor');
  expect(await page.evaluate(() => [getSanto('2027-03-25'), getSanto('2026-03-25').nombre, getSanto('2027-03-24') !== null])).toEqual([null, 'La Anunciación del Señor', true]);
});

test('Guardadas: una meditación dice que está hecha con ayuda de la IA; una lectura y una frase sola, no', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await abrir(page, { antes: () => localStorage.setItem('pl-guardadas', JSON.stringify([
    { id: 'p:2026-12-10', tipo: 'palabra', iso: '2026-12-10', titulo: 'Palabra del día', frase: 'Una', cita: '', texto: ['Meditación de prueba.'], pregunta: '¿Y tú?', oracion: 'Amén.', t: '1' },
    { id: 'p:2026-12-09', tipo: 'palabra', iso: '2026-12-09', titulo: 'Palabra del día', frase: 'Dos', cita: '', texto: [], t: '1' },
    { id: 'l:2026-12-08:Evangelio', tipo: 'lectura', iso: '2026-12-08', titulo: 'Evangelio', frase: 'Tres', cita: '', texto: ['Texto.'], t: '1' }])) });
  await lista(page); await page.evaluate(() => abrirGuardadas());
  for (const s of await page.locator('#guardList summary').all()) await s.click();
  await expect(page.locator('.gd-ia')).toHaveCount(1);
  expect((await page.locator('.gd-ia').boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect((await new AxeBuilder({ page }).include('#guardadas').analyze()).violations).toEqual([]);
  await page.locator('.gd-ia').click(); await expect(page.locator('#usoIA')).toBeVisible();
  await page.goBack(); await expect(page.locator('#usoIA')).toBeHidden(); await expect(page.locator('#guardadas')).toBeVisible();
});
