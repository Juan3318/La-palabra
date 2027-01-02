// Una vela por persona y petición (Juan, 2 ene 2027): las seis pantallas del boceto aprobado. Datos inventados.
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const PET = x => ({ id: 1, estado: 'pide', texto: 'Por mi madre, que está con el tratamiento.', respuesta: null, autor: 'Ana', mia: false, para: { todos: true }, velas: 4, vela_hoy: false, ya_cuento: true,
  mi_vela: '2026-12-28', otra: null, creada_en: '2026-12-19T08:00:00Z', gracias_en: null, novedades: [], vista_en: null, rosario_id: null, hora_id: null, novena: null, nuevas: 0, nueva: false, ...x });
const YA = PET({ vela_hoy: true }), SIGUE = PET({ otra: 'sigue' }), NOVEDAD = PET({ otra: 'novedad', novedad_en: '2027-01-01T08:00:00Z', novedades: [{ id: 3, texto: 'Ya ha terminado el tratamiento.', creada_en: '2027-01-01T08:00:00Z' }] });
const CAP = { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 3, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } };
const INT = (id, vela) => ({ id, texto: `Intención ${id}`, autor: 'Ana', mia: false, vela });

async function abrir(page, p, rutas = {}, { oscuro, letra } = {}) {
  const red = [];
  if (oscuro) await page.emulateMedia({ colorScheme: 'dark' });
  await page.clock.install({ time: new Date('2027-01-02T10:00:00+01:00') });
  await page.route('**/data/pdf/**', r => r.fulfill({ status: 404, body: '' }));
  await page.route(/goatcounter|accounts\.google/, r => r.fulfill({ status: 200, body: '' }));
  const d = { '/api/yo': { nombre: 'Juan', estado: 'aprobado', es_admin: false }, '/api/capilla': CAP, '/api/peticiones': [p], '/api/peticiones/1': p, '/api/peticiones/1/vela': { velas: 4, vela_hoy: true }, ...rutas };
  await page.route('**/api/**', r => {
    const ruta = new URL(r.request().url()).pathname, x = d[ruta]; red.push(`${r.request().method()} ${ruta} ${r.request().postData() || ''}`.trim());
    return x === 'cortar' ? r.abort('internetdisconnected') : r.fulfill({ contentType: 'application/json', body: JSON.stringify(x === undefined ? [] : x) });
  });
  await page.addInitScript(l => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); localStorage.setItem('pl-capilla-nombre', 'Juan'); if (l) localStorage.setItem('pl-fs', l); }, letra);
  await page.goto('/?capilla=1');
  if (!await page.locator('#capilla').isVisible()) await page.click('#navCapilla');
  await expect(page.locator('#capJuntos')).toBeVisible();
  return red;
}
const lista = async page => { await page.locator('.cap-puerta').first().click(); await expect(page.locator('.cap-tarjeta').first()).toBeVisible(); };
const t = page => page.locator('.cap-tarjeta').first();
const boton = (page, name) => page.locator('#capilla').getByRole('button', { name, exact: true });

test('ya encendida: sin botón, con su fecha, en la lista y dentro', async ({ page }) => {
  await abrir(page, YA); await lista(page);
  await expect(t(page)).toContainText('Tu vela está encendida desde el 28 de diciembre');
  await expect(t(page).locator('.cap-vela')).toHaveCount(0);
  await t(page).getByRole('button', { name: /Ver la petición/ }).click();
  await expect(page.locator('#capT')).toContainText('Ana');
  await expect(t(page)).toContainText('Tu vela está encendida desde el 28 de diciembre'); await expect(t(page).locator('.cap-vela')).toHaveCount(0);
});

test('si cuenta cómo va: primero leerlo, después otra vela, sin repetir «Hay novedades»', async ({ page }) => {
  await abrir(page, NOVEDAD); await lista(page);
  await expect(t(page)).toContainText('Ana ha contado cómo va'); await expect(t(page)).not.toContainText('Hay novedades');
  const a = await boton(page, 'Leer lo que cuenta').boundingBox(), b = await boton(page, 'Encender otra vela').boundingBox();
  expect(b.y).toBeGreaterThan(a.y); for (const c of [a, b]) expect(c.height).toBeGreaterThanOrEqual(44);
  await boton(page, 'Leer lo que cuenta').click();
  const cuenta = page.getByText('Ya ha terminado el tratamiento.'); await expect(cuenta).toBeVisible();
  expect((await boton(page, 'Encender otra vela').boundingBox()).y).toBeGreaterThan((await cuenta.boundingBox()).y);   // primero se lee
});
test('a 360 px y con la letra al máximo, «Leer lo que cuenta» enseña lo que cuenta sin tener que bajar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 }); await abrir(page, NOVEDAD, {}, { letra: '26' }); await lista(page);
  await boton(page, 'Leer lo que cuenta').click();
  const c = await page.getByText('Ya ha terminado el tratamiento.').boundingBox(), barra = await page.locator('#bar').boundingBox();
  expect(c.y).toBeLessThan(barra.y - 20);
});
test('la pregunta dice la verdad: con velas, quién lo leerá; sin ninguna, no habla de «otra»', async ({ page }) => {
  await abrir(page, YA);
  const txt = (f, x) => page.evaluate(([g, d]) => window.eval(g)(d).textContent, [f, { id: 1, texto: 'x', creada_en: '2026-12-19T08:00:00Z', quienes: [], ...x }]);
  expect(await txt('capPregunta', { velas: 2 })).toContain('quien ya encendió una vela por ti leerá en La capilla que pides seguir rezando y podrá encender otra. No hace falta que contestes hoy.');
  for (const f of ['capPregunta', 'capEnReposo']) { const t0 = await txt(f, { velas: 0, sin_nombre: true }); expect(t0).not.toMatch(/otra\.|encendió/); expect(t0).toContain('Seguirá sin tu nombre.'); }
});

test('con la novedad sin leer, la franja lo dice una sola vez y las dos opciones siguen', async ({ page }) => {
  await abrir(page, { ...NOVEDAD, nuevas: 1, ultima: { tipo: 'novedad', n: 1 } }); await lista(page);
  await expect(t(page).locator('.cap-franja')).toContainText('Ana cuenta cómo va'); await expect(t(page).locator('.cap-otra')).toHaveCount(0);
  await expect(boton(page, 'Leer lo que cuenta')).toBeVisible(); await expect(boton(page, 'Encender otra vela')).toBeVisible();
});

test('si pide seguir: otra vela; el número no sube y «Deshacer» conserva la primera', async ({ page }) => {
  const red = await abrir(page, SIGUE); await lista(page);
  await expect(t(page)).toContainText('Ana pide que sigamos rezando');
  await boton(page, 'Encender otra vela').click();
  await expect(page.locator('#capMsg')).toContainText('Has encendido otra vela. Puedes deshacerlo.'); await expect(t(page)).toContainText('4 velas');
  await boton(page, 'Deshacer').click();
  await expect(page.locator('#capMsg')).toContainText('No se ha encendido otra vela. La tuya sigue encendida.');
  await expect(boton(page, 'Encender otra vela')).toBeVisible();
  expect(red.filter(x => /vela/.test(x))).toEqual([]);
});

test('sin conexión, la primera vela sigue y se puede reintentar', async ({ page }) => {
  await abrir(page, SIGUE, { '/api/peticiones/1/vela': 'cortar' }); await lista(page);
  await boton(page, 'Encender otra vela').click(); await page.clock.runFor(7000);
  await expect(page.locator('#capMsg')).toContainText('No se ha podido encender la vela');
  await expect(boton(page, 'Encender otra vela')).toBeVisible(); await expect(t(page)).toContainText('Tu vela está encendida desde');
});

test('sin nombre, nunca dice de quién es', async ({ page }) => {
  for (const [otra, frase] of [['sigue', 'Se pide que sigamos rezando'], ['novedad', 'Hay noticias de esta petición']]) {
    await page.unrouteAll(); await abrir(page, PET({ autor: null, otra })); await lista(page);
    await expect(t(page)).toContainText(frase); await expect(t(page)).not.toContainText('Ana');
  }
});

test('un servidor anterior, que no manda la fecha, deja el botón de siempre', async ({ page }) => {
  const vieja = PET({ ya_cuento: false }); delete vieja.mi_vela; delete vieja.otra;
  await abrir(page, vieja); await lista(page);
  await expect(boton(page, 'Encender una vela')).toBeVisible(); await expect(page.locator('.cap-vela-mia')).toHaveCount(0);
});

test('«Acompaña ahora» dice que es otra y por qué', async ({ page }) => {
  await abrir(page, SIGUE, { '/api/capilla': { ...CAP, acompanar: { id: 1, texto: 'Por mi madre', autor: 'Ana', velas: 4, otra: 'sigue' } }, '/api/peticiones/1/vela': { velas: 1, vela_hoy: true } });
  await expect(page.locator('.cap-acompana')).toContainText('Ana pide que sigamos rezando');
  await boton(page, 'Encender otra vela').click();
  await expect(page.locator('.cap-cierre')).toContainText('Has encendido otra por lo que pide Ana.');   // nunca «Es la primera»
});

const fin = async (page, intenciones) => {
  const red = await abrir(page, YA, { '/api/rato': { intenciones }, '/api/rato/velas': { encendidas: 1 } });
  await page.evaluate(() => capIr('rato'));
  for (let i = 0; i < 12 && !await page.locator('#capAmenFin').count(); i++) { await page.clock.runFor(500); await page.locator('.cap-rato-pie button').last().click(); await page.clock.runFor(100); }
  await expect(page.locator('#capAmenFin')).toBeVisible(); return red;
};
test('«Un rato por todos»: con todas encendidas no ofrece vela', async ({ page }) => {
  await fin(page, [INT(1, true), INT(2, true)]);
  await expect(page.locator('.cap-rato')).toContainText('Tus velas siguen encendidas.'); await expect(page.locator('#capVelaTodas')).toHaveCount(0);
  await expect(page.locator('.cap-rato-quien')).toHaveText('Por todas estas intenciones, y por lo que tú traes');
  await expect(page.locator('.cap-rato-oracion').first()).toContainText('Padre nuestro');
});
test('«Un rato por todos»: si falta una, ofrece solo esa', async ({ page }) => {
  const red = await fin(page, [INT(1, true), INT(2, false)]);
  await expect(page.locator('.cap-rato')).toContainText('Tu vela ya está encendida por una de estas intenciones.');
  await page.clock.runFor(500); await page.locator('#capVelaTodas').click();
  await expect(page.locator('#capT')).toHaveText('Tu vela está encendida');
  expect(red).toContain('POST /api/rato/velas {"ids":[2]}');
});

test('«Un rato por todos»: si quien pidió pide seguir, la vela es «otra» y dice por qué', async ({ page }) => {
  await fin(page, [INT(1, true), { ...INT(2, false), otra: 'sigue' }]);
  await expect(page.locator('.cap-rato')).toContainText('Ana pide que sigamos rezando.'); await expect(page.locator('#capVelaTodas')).toHaveText('Encender otra vela');
  await expect(page.locator('.cap-rato')).toContainText('Tus velas siguen encendidas.'); await expect(page.locator('.cap-rato')).toContainText('Si enciendes otra vela, verá tu nombre');
  await page.clock.runFor(500); await page.locator('#capVelaTodas').click();
  await expect(page.locator('.cap-cierre')).toContainText('Junto a las que ya tenías, por todas las intenciones que has rezado.');
});
test('«Un rato por todos» con una sola intención, sin nombre: la vela sigue y no dice de quién es', async ({ page }) => {
  await fin(page, [{ ...INT(1, false), autor: null, otra: 'novedad' }]); const r = page.locator('.cap-rato');
  for (const x of ['Tu vela sigue encendida.', 'Hay noticias de esta petición.', 'Si enciendes otra vela, quien lo pidió verá tu nombre']) await expect(r).toContainText(x);
  await page.clock.runFor(500); await page.locator('#capVelaTodas').click();
  await expect(page.locator('.cap-cierre')).toContainText('Junto a la que ya tenías, por la intención que has rezado.');
});

test('el Rosario ofrecido, con todas encendidas, no dice que ya no están', async ({ page }) => {
  await abrir(page, YA);
  const texto = datos => page.evaluate(d => { const e = document.createElement('div'); orar.rosario = { famRes: d }; pintarFinFamilia(e); return e.textContent; }, datos);
  expect(await texto({ velas: 2, nuevas: 0, gracias: 0 })).toBe('Tus velas siguen encendidas.');
  expect(await texto({ velas: 1, nuevas: 1, gracias: 0 })).toContain('Tu vela ya está encendida en 1 petición');
  expect(await texto({ velas: 1, gracias: 0 })).toContain('Tu vela ya está encendida en 1 petición');
});

test('quien pidió ve los nombres, sin la fecha', async ({ page }) => {
  await abrir(page, PET({ mia: true, autor: 'Juan', quienes: [{ nombre: 'Luis', cuando: '2026-12-12T08:00:00Z' }], vista_en: '2026-12-30T08:00:00Z' }));
  await page.evaluate(() => capIr('detalle', { id: 1 }));
  await expect(page.locator('.cap-quienes li')).toHaveText('🕯️ Luis');
});

for (const oscuro of [false, true]) test(`360 px, letra al máximo, ${oscuro ? 'noche' : 'día'}: cabe, botones de 44 px y sin fallos de accesibilidad`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await abrir(page, NOVEDAD, { '/api/peticiones': [NOVEDAD, { ...YA, id: 2 }, { ...SIGUE, id: 3 }] }, { oscuro, letra: '26' }); await lista(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  for (const b of await page.locator('.cap-tarjeta button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect((await new AxeBuilder({ page }).include('#capilla').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(v => v.id)).toEqual([]);
});
