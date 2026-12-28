// Vigilio (scripts/vigilio.mjs): que avise cuando falta algo, y que no avise cuando no falta.
const { test, expect } = require('@playwright/test');
const path = require('path'), url = require('url');
const vigilio = () => import(url.pathToFileURL(path.join(__dirname, '..', 'scripts', 'vigilio.mjs')).href);
const LOCAL = 'http://localhost:8765/index.html', DIA = '2027-01-04';
const bien = { version: '144', toca: '144', distintos: [], dias: [{ cuando: 'Hoy', lecturas: true, santo: true, errores: [] }], capilla: { bien: true, copia: true }, quedan: { Lecturas: 20, Santos: 40 } };

test('Vigilio: si todo está bien, no dice nada', async () => {
  const { juzgar, informe } = await vigilio(), j = juzgar(bien);
  expect(j).toEqual({ graves: [], avisos: [] });
  expect(informe(bien, j)).toContain('Todo bien');
});

test('Vigilio: lo que deja a la familia sin app es grave; lo que se acaba, un aviso', async () => {
  const { juzgar } = await vigilio(), graves = d => juzgar({ ...bien, ...d }).graves, avisos = d => juzgar({ ...bien, ...d }).avisos;
  expect(graves({ version: null })).toEqual(['La web no abre.']);
  expect(graves({ version: '143' })[0]).toContain('sirve la versión 143');
  expect(graves({ distintos: ['js/orar.js'] })[0]).toContain('js/orar.js');
  expect(graves({ dias: [{ cuando: 'Mañana', lecturas: false, santo: true, errores: [] }] })).toEqual(['Mañana: faltan las lecturas.']);
  expect(graves({ dias: [{ cuando: 'Hoy', fallo: 'no carga', errores: [] }] })).toHaveLength(1);
  expect(graves({ capilla: null })).toEqual(['La capilla no responde.']);
  expect(avisos({ capilla: { bien: true, copia: false } })).toEqual(['La copia de seguridad no está al día.']);
  expect(avisos({ quedan: { Lecturas: 6 } })).toEqual(['Lecturas: quedan 6 días, contando hoy.']);
  expect(avisos({ quedan: { Lecturas: 1 } })).toEqual(['Lecturas: solo las de hoy.']);
  expect(avisos({ quedan: { Lecturas: 7 } })).toEqual([]);
  expect(avisos({ quedan: { Santos: 0 } })).toEqual(['Santos: no hay para hoy.']);
  expect(avisos({ toca: null })).toEqual(['No se ha podido comparar con lo publicado.']);
});

test('Vigilio: cuenta los días en la hora de Madrid y pasa bien de mes', async () => {
  const { hoyEnMadrid, mas, diasQueQuedan } = await vigilio();
  expect(hoyEnMadrid(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  expect(mas('2026-12-31', 1)).toBe('2027-01-01'); expect(mas('2027-03-27', 2)).toBe('2027-03-29');
  expect(await diasQueQuedan('2026-12-28', d => d < '2027-01-03')).toBe(6);
});

test('Vigilio: abre la app como un móvil; ve las lecturas y el santo, y no sale a ningún otro sitio', async ({ browser }) => {
  const { abrir } = await vigilio(), fuera = [];
  const r = await abrir(browser, DIA, 'Hoy', { web: LOCAL, antes: c => c.on('requestfinished', q => { if (!q.url().startsWith('http://localhost:8765')) fuera.push(q.url()); }) });
  expect(r).toMatchObject({ cuando: 'Hoy', lecturas: true, santo: true, errores: [] }); expect(r.dias).toContain('2027-01-31'); expect(fuera).toEqual([]);
});

test('Vigilio: se entera si faltan las lecturas, si falta el santo y si la app da un error', async ({ browser }) => {
  const { abrir } = await vigilio();
  const [sin, roto] = await Promise.all([
    abrir(browser, DIA, 'Hoy', { web: LOCAL, espera: 10_000, antes: c => c.route(/data\/(pdf|santoral)\//, r => r.fulfill({ status: 404, body: '' })) }),
    abrir(browser, DIA, 'Hoy', { web: LOCAL, antes: c => c.addInitScript(() => { throw new Error('roto a propósito'); }) })]);
  expect(sin).toMatchObject({ lecturas: false, santo: false }); expect(roto.errores[0]).toContain('roto a propósito');
});

for (const [que, primera, bien] of [
  ['basta que una esté entera (Domingo de Ramos)', "d.masses[0].sections.filter(s => s.name === 'Evangelio')", true],
  ['se entera si la primera, que es la que se ve, llega vacía', '[]', false]])
test(`Vigilio: con dos misas, ${que}`, async ({ browser }) => {
  const { abrir } = await vigilio();
  const r = await abrir(browser, DIA, 'Hoy', { web: LOCAL, espera: 10_000, antes: c => c.route(/js\/datos\.js/, async ruta => {
    const res = await ruta.fetch(), js = await res.text(), a = 'const days = await parseBuffer(await res.arrayBuffer());';
    if (!js.includes(a)) throw new Error('ha cambiado js/datos.js');
    await ruta.fulfill({ response: res, body: js.replace(a, `${a}\nfor (const d of days) d.masses.unshift({ ...d.masses[0], sections: ${primera} });`) });
  }) });
  expect(r).toMatchObject({ lecturas: bien, errores: [] });
});

// Versiono, 28 dic 2026: con los títulos y los botones bastaba para dar las lecturas por buenas.
for (const [que, estropear] of [
  ['llegan sin texto', "for (const s of m.sections) s.body = [];"],
  ['solo llega el Evangelio', "m.sections = m.sections.filter(s => s.name === 'Evangelio');"]])
  test(`Vigilio: se entera si las lecturas ${que}`, async ({ browser }) => {
    const { abrir } = await vigilio();
    const r = await abrir(browser, DIA, 'Hoy', { web: LOCAL, espera: 10_000, antes: c => c.route(/js\/datos\.js/, async ruta => {
      const res = await ruta.fetch(), js = await res.text(), a = 'const days = await parseBuffer(await res.arrayBuffer());';
      if (!js.includes(a)) throw new Error('ha cambiado js/datos.js');
      await ruta.fulfill({ response: res, body: js.replace(a, `${a}\nfor (const d of days) for (const m of d.masses) { ${estropear} }`) });
    }) });
    expect(r).toMatchObject({ lecturas: false, dias: [], errores: [] });
  });
