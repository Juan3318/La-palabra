// T119: el buscador «Buscar un santo» (A123).
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const FIX = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));

async function abrir(page, { letra, esquema = 'light', ancho = 390, alto = 800, eventos } = {}) {
  await page.setViewportSize({ width: ancho, height: alto });
  await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' });
  if (letra) await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
  if (eventos) await page.addInitScript(e => { if (!localStorage.getItem('pl-eventos')) localStorage.setItem('pl-eventos', JSON.stringify(e)); }, eventos);
  await page.clock.setFixedTime(new Date('2026-12-02T10:00:00+01:00'));
  await page.route('**/data/pdf/**', r => /Diciembre_2026/.test(r.request().url()) ? r.fulfill({ body: FIX('prueba-diciembre.pdf'), contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' }));
  const errores = []; page.on('pageerror', e => errores.push(e.message));
  await page.goto('/');
  await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
  await page.click('#moreBtn'); await expect(page.locator('#verSantos')).toContainText('Buscar un santo'); await page.click('#verSantos'); await expect(page.locator('#santosT')).toHaveText('Buscar un santo');
  await expect(page.locator('#santosQ')).toBeFocused();
  return errores;
}
const buscar = (page, t) => page.locator('#santosQ').fill(t);
const guardados = page => page.evaluate(() => JSON.parse(localStorage.getItem('pl-eventos') || '[]').map(({ id, ...e }) => e));
const boton = (page, n) => page.locator('dialog[open]').getByRole('button', { name: n, exact: true }).last();
const axe = async (page, donde) => {
  await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
  return page.evaluate(async d => (await axe.run(d, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id), donde);
};

test('un santo: se busca sin acentos, se guarda y se confirma; al terminar se vuelve a «Más»', async ({ page }) => {
  const errores = await abrir(page);
  await expect(page.locator('#santosRes')).toHaveText('Prueba con César, Carmen o Paco.');
  await buscar(page, 'cesar');
  await expect(page.locator('#santosRes')).toContainText('San César de Bus');
  await expect(page.locator('#santosRes')).toContainText('15 de abril');
  await boton(page, 'Guardar en Mis eventos').click();
  await expect(page.locator('#santosT')).toHaveText('Guardado');
  await expect(page.locator('#santosT')).toBeFocused();
  await expect(page.locator('#santosRes')).toContainText('Santo de César');
  expect(await guardados(page)).toEqual([{ tipo: 'santo', nombre: 'César', fecha: '04-15', santo: 'San César de Bus' }]);
  await boton(page, 'Listo').click();
  await expect(page.locator('#santos')).toBeHidden();
  await expect(page.locator('#more')).toBeVisible();
  await expect(page.locator('#evVerN')).toHaveText('1 fecha');
  await page.goBack(); await expect(page.locator('#more')).toBeHidden();   // un solo «atrás»: no queda ninguno vacío
  expect(errores).toEqual([]);
});

test('varios santos: «atrás» vuelve a la lista, y después de guardar, a «Más»', async ({ page }) => {
  await abrir(page); await buscar(page, 'Teresa');
  const op = page.locator('#santosRes .opt'); await expect(op).toHaveCount(2);
  await expect(op.first()).toContainText('La más habitual');
  await op.nth(1).click(); await expect(page.locator('#santoFichaT')).toHaveText('Santa Teresa del Niño Jesús');
  await page.goBack(); await expect(page.locator('#santoFicha')).toBeHidden(); await expect(op).toHaveCount(2);
  await op.nth(1).click(); await boton(page, 'Guardar en Mis eventos').click();
  await expect(page.locator('#santoFichaT')).toHaveText('Guardado');
  await page.goBack();
  await expect(page.locator('#santoFicha')).toBeHidden(); await expect(page.locator('#santos')).toBeHidden(); await expect(page.locator('#more')).toBeVisible();
  expect((await guardados(page))[0].fecha).toBe('10-01');
  await page.waitForTimeout(300); await page.goBack(); await expect(page.locator('#more')).toBeHidden();
});

test('nombres familiares, compuestos y a medio escribir', async ({ page }) => {
  await abrir(page);
  const santos = t => page.evaluate(x => { const r = buscarSantos(x); return [r.nombre, r.santos.map(s => s.santo), r.parecidos || []]; }, t);
  expect((await santos('PACO'))[0]).toBe('Paco'); expect((await santos('paco'))[1][0]).toBe('San Francisco de Asís');
  expect((await santos('lola'))[1]).toEqual(['Nuestra Señora de los Dolores']);
  expect((await santos('mari carmen'))[0]).toBe('Mari Carmen'); expect((await santos('mari carmen'))[1][0]).toBe('Nuestra Señora del Carmen');
  expect((await santos('juan carlos'))[1]).toEqual(['San Juan Bautista', 'San Juan, apóstol', 'San Carlos Borromeo']);
  expect((await santos('francisco javier'))).toEqual(['Francisco Javier', ['San Francisco Javier'], []]);
  expect((await santos('Juan Pablo'))[1]).toEqual(['San Juan Pablo II']);
  expect((await santos('inmaculada concepcion'))[1]).toHaveLength(1);
  expect((await santos('JUANJO'))).toEqual(['Juanjo', ['San Juan Bautista', 'San Juan, apóstol', 'San José'], []]);
  expect((await santos('juan carl'))[2]).toEqual(['Juan Carlos']);
  expect((await santos('cesr'))[2]).toEqual(['César']); expect((await santos('yeray'))[2]).toEqual([]);
  await buscar(page, 'Lola'); await expect(page.locator('#santosRes')).toContainText('Lola se celebra como Dolores.');
  await buscar(page, 'Juan Carlos'); await expect(page.locator('#santosRes')).toContainText('Son dos nombres');
  expect((await santos('constructor'))[1]).toEqual([]);
  expect((await santos('maría de los ángeles'))[1][0]).toBe('Nuestra Señora de los Ángeles');
  expect((await santos('ces'))[2]).toEqual(['César']);
  expect((await santos('<b>x'))[1]).toEqual([]);
  await buscar(page, 'mar');
  await page.getByRole('button', { name: 'Marcos', exact: true }).click();
  await expect(page.locator('#santosQ')).toHaveValue('Marcos'); await expect(page.locator('#santosRes')).toContainText('25 de abril');
});

test('la lista está bien formada: fechas que existen, sin repetir y con su frase', async ({ page }) => {
  await abrir(page);
  const mal = await page.evaluate(() => {
    const v = new Set(), m = [];
    for (const s of SANTOS) {
      const k = s.nombre + (s.fecha || s.movil); if (v.has(k)) m.push('repetido ' + k); v.add(k);
      if (!eventoDeSanto(s.nombre, s)) m.push('no se puede guardar ' + s.nombre);
      if (!s.quien || s.quien.length > 90 || !/[.»]$/.test(s.quien)) m.push('frase ' + s.nombre);
    }
    const de = {}; for (const s of SANTOS) for (const o of s.otros) { if (de[o] || SANTOS.some(x => x.nombre === o)) m.push('forma repetida ' + o); de[o] = 1; }
    return m;
  });
  expect(mal).toEqual([]);
});

test('no está: poner la fecha conserva el nombre y no toca otro borrador', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pl-evento-borrador', JSON.stringify({ nuevo: { tipo: 'cumple', ella: false, nombre: 'Marta', santo: '', texto: 'hola', fecha: '05-05', cuando: Date.parse('2026-12-01T10:00:00Z') } })));
  await abrir(page); await buscar(page, 'yeray');
  await expect(page.locator('#santosRes')).toContainText('Ese nombre no está en nuestra lista');
  const g = page.getByRole('link', { name: 'Buscarlo en Google' });
  expect(new URL(await g.getAttribute('href')).searchParams.get('q')).toBe('cuándo es el santo de Yeray');
  await expect(g).toHaveAttribute('rel', /noreferrer/);
  await boton(page, 'Poner yo la fecha').click();
  const f = page.locator('#evento');
  await expect(f.getByLabel('¿De quién?')).toHaveValue('Yeray'); await expect(f.getByLabel('¿Qué santo?')).toBeVisible();
  await expect(f.locator('#evMes')).toBeFocused(); await expect(f.locator('#evDia')).toHaveValue('0');   // no se pone hoy sin querer
  await f.getByRole('button', { name: 'Guardar' }).click();
  await expect(f.locator('#evError')).toHaveText('Elige el día y el mes para guardarlo.'); expect(await guardados(page)).toEqual([]);
  await f.getByLabel('Mes').selectOption({ label: 'Marzo' }); await f.getByLabel('Día').selectOption('9');
  await page.click('#evX'); await expect(page.locator('#santos')).toBeVisible();          // sin guardar, el buscador sigue ahí
  await boton(page, 'Poner yo la fecha').click(); await expect(f.getByLabel('Día')).toHaveValue('9');   // y lo escrito, también
  await f.getByRole('button', { name: 'Guardar' }).click();
  await expect(f).toBeHidden(); await expect(page.locator('#santos')).toBeHidden(); await expect(page.locator('#more')).toBeVisible();
  await expect(page.locator('#toast')).toBeVisible(); await expect(page.locator('#toast')).toContainText('Guardado en «Mis eventos»');
  expect(await guardados(page)).toEqual([{ tipo: 'santo', nombre: 'Yeray', fecha: '03-09' }]);
  await page.click('#evAnadir'); await expect(f.locator('#evMes option')).toHaveCount(12);   // un evento normal sigue trayendo la fecha de hoy
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('pl-evento-borrador'))))).toEqual(['nuevo']);
});

test('un borrador del buscador vuelve aunque se cambie el nombre, y los caducados se borran', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('puesto')) { sessionStorage.setItem('puesto', '1'); localStorage.setItem('pl-evento-borrador', JSON.stringify({ viejo: { tipo: 'cumple', ella: false, nombre: 'Marta', santo: '', texto: '', fecha: '05-05', cuando: Date.parse('2026-11-01T10:00:00Z') } })); } });
  await abrir(page);
  expect(await page.evaluate(() => localStorage.getItem('pl-evento-borrador'))).toBeNull();
  await buscar(page, 'Yeray'); await boton(page, 'Poner yo la fecha').click();
  await page.fill('#evNombre', 'Yeray, mi primo'); await page.fill('#evTexto', 'Un abrazo'); await page.click('#evX');
  await buscar(page, 'Ainhoa'); await boton(page, 'Poner yo la fecha').click();
  await expect(page.locator('#evNombre')).toHaveValue('Ainhoa'); await expect(page.locator('#evTexto')).toHaveValue(''); await page.click('#evX');
  await buscar(page, 'yeray'); await boton(page, 'Poner yo la fecha').click();
  await expect(page.locator('#evNombre')).toHaveValue('Yeray, mi primo'); await expect(page.locator('#evTexto')).toHaveValue('Un abrazo');
  await page.getByRole('button', { name: 'Borrarlo' }).click();
  await expect(page.locator('#evNombre')).toHaveValue('Yeray');
  expect(await page.evaluate(() => localStorage.getItem('pl-evento-borrador'))).toBeNull();
});

test('no está: el 1 de noviembre se guarda sin inventar un santo', async ({ page }) => {
  await abrir(page); await buscar(page, 'Yeray');
  await boton(page, 'Usar el 1 de noviembre').click();
  await expect(page.locator('#santosT')).toHaveText('Guardado');
  expect(await guardados(page)).toEqual([{ tipo: 'santo', nombre: 'Yeray', fecha: '11-01' }]);
});

test('ya guardado: lo dice y lleva a «Mis eventos»; no se duplica', async ({ page }) => {
  await abrir(page, { eventos: [{ id: 'a', tipo: 'santo', nombre: 'César', fecha: '04-15' }] }); await buscar(page, 'César');
  await expect(page.locator('#santosRes')).toContainText('Ya lo tienes en «Mis eventos».');
  await boton(page, 'Guardar el de otra persona').click();
  await expect(page.locator('#evNombre')).toHaveValue(''); await expect(page.locator('#evNombre')).toBeFocused();
  await expect(page.locator('#evSanto')).toHaveValue('San César de Bus'); await expect(page.locator('#evDia')).toHaveValue('15');
  await page.click('#evX');
  await boton(page, 'Verlo en Mis eventos').click();
  await expect(page.locator('#eventos')).toBeVisible(); await expect(page.locator('#santos')).toBeHidden();
  expect(await guardados(page)).toHaveLength(1);
});

test('el Rocío es fiesta móvil: se calcula cada año, se guarda y viaja en el enlace', async ({ page }) => {
  await abrir(page); await buscar(page, 'Rocío');
  await expect(page.locator('#santosRes')).toContainText('17 de mayo de 2027');
  await boton(page, 'Guardar en Mis eventos').click();
  const r = await page.evaluate(() => { const e = misEventos()[0]; return [fechaEvento(e, 2026), fechaEvento(e, 2027), leerEventosDe(codificarEventos('J', [e])).eventos[0].movil, fechaLegible(e), normalizarEvento({ tipo: 'santo', nombre: 'x', movil: 'toString' })]; });
  expect(r).toEqual(['05-25', '05-17', 'rocio', 'Fiesta móvil (lunes de Pentecostés)', null]);
});

test('el Rocío de otra persona también se calcula cada año', async ({ page }) => {
  await abrir(page, { eventos: [{ id: 'a', tipo: 'santo', nombre: 'Rocío', movil: 'rocio' }] }); await buscar(page, 'Rocío');
  await boton(page, 'Guardar el de otra persona').click();
  await expect(page.locator('#evMovil')).toBeVisible(); await page.fill('#evNombre', 'Rocío, mi vecina');
  await page.locator('#evento').getByRole('button', { name: 'Guardar' }).click(); await expect(page.locator('#santos')).toBeHidden();
  expect((await guardados(page))[1]).toEqual({ tipo: 'santo', nombre: 'Rocío, mi vecina', movil: 'rocio', santo: 'Nuestra Señora del Rocío' });
});

test('un doble toque no elige un santo ni se salta el «Guardado»', async ({ page }) => {
  await abrir(page);
  for (const [n, i] of [['Teresa', 0], ['Teresa', 1], ['Juan', 1], ['Mari Carmen', 2], ['Mari Carmen', 0]]) {
    await buscar(page, n); const c = await page.locator('#santosRes .opt').nth(i).boundingBox(), x = c.x + c.width / 2, y = c.y + c.height / 2;
    await page.touchscreen.tap(x, y); await page.waitForTimeout(150); await page.touchscreen.tap(x, y); await page.waitForTimeout(700);
    expect(await guardados(page), n).toEqual([]); await expect(page.locator('#santoFicha')).toBeVisible();
    await page.goBack(); await expect(page.locator('#santoFicha')).toBeHidden();
  }
  await buscar(page, 'César'); const b = await boton(page, 'Guardar en Mis eventos').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.touchscreen.tap(x, y); await page.waitForTimeout(150); await page.touchscreen.tap(x, y); await page.waitForTimeout(700);
  await expect(page.locator('#santosT')).toHaveText('Guardado'); await expect(page.locator('#santos')).toBeVisible();
  const l = await boton(page, 'Listo').boundingBox(), lx = l.x + l.width / 2, ly = l.y + l.height / 2;
  await page.touchscreen.tap(lx, ly); await page.waitForTimeout(150); await page.touchscreen.tap(lx, ly); await page.waitForTimeout(700);
  await expect(page.locator('#more')).toBeVisible(); await expect(page.locator('dialog[open]')).toHaveCount(1);   // no abre lo que hay debajo
});

test('solo dice «Guardado» si lo está: al borrar, dice «Borrado»; sin espacio, avisa y conserva lo escrito', async ({ page }) => {
  page.on('dialog', d => d.accept());
  await abrir(page); await buscar(page, 'César'); await boton(page, 'Guardar en Mis eventos').click();
  await boton(page, 'Cambiar el nombre').click(); await page.click('#evBorrar');
  await expect(page.locator('#santos')).toBeHidden(); await expect(page.locator('#toast')).toHaveText('Borrado.'); expect(await guardados(page)).toEqual([]);
  await page.click('#verSantos'); await buscar(page, 'César'); await boton(page, 'Elegir otro día').click();
  await page.evaluate(() => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'pl-eventos') throw new DOMException('x', 'QuotaExceededError'); return f.call(this, k, v); }; });
  await page.selectOption('#evMes', '8'); await page.selectOption('#evDia', '27');
  await page.locator('#evento').getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('#evError')).toContainText('No se ha podido guardar'); await expect(page.locator('#evento')).toBeVisible();
  await expect(page.locator('#evNombre')).toHaveValue('César'); expect(await page.evaluate(() => localStorage.getItem('pl-evento-borrador'))).toContain('08-27');
});

test('lo que se busca no sale del móvil, ni sin conexión deja de funcionar', async ({ page, context }) => {
  await page.route(/goatcounter/, r => r.fulfill({ status: 200, body: '' }));   // nunca a las estadísticas de verdad
  const errores = await abrir(page); const salidas = [];
  await page.evaluate(() => localStorage.setItem('pl-uso-prueba', '1'));
  page.on('request', r => salidas.push(r.url()));
  await buscar(page, 'Yeray'); await buscar(page, 'César'); await boton(page, 'Guardar en Mis eventos').click();
  await page.waitForTimeout(300);
  expect(salidas.filter(u => /yeray|c(%C3%A9|e|é)sar/i.test(u))).toEqual([]);
  await boton(page, 'Listo').click(); await context.setOffline(true);
  await page.click('#verSantos'); await buscar(page, 'Yeray');
  await page.getByRole('link', { name: 'Buscarlo en Google' }).click();
  await expect(page.locator('#toast')).toContainText('Ahora no hay conexión'); expect(context.pages()).toHaveLength(1);
  expect(errores).toEqual([]);
});

for (const [n, o] of [['de día', {}], ['de noche', { esquema: 'dark', ancho: 360 }], ['con la letra al máximo', { letra: '26', ancho: 360 }]])
  test(`accesible y sin desbordar, ${n}`, async ({ page }, info) => {
    await abrir(page, o);
    const mira = async (que, d = '#santos') => {
      await page.waitForTimeout(150); await page.screenshot({ path: info.outputPath(que + '.png') });
      expect(await axe(page, d), que).toEqual([]);
      const r = await page.locator(d).evaluate(e => [e.scrollWidth - e.clientWidth, Math.min(...[...e.querySelectorAll('button,a,input')].filter(x => x.offsetHeight).map(x => x.offsetHeight))]);
      expect(r[0], que).toBeLessThanOrEqual(0); expect(r[1], que).toBeGreaterThanOrEqual(44);
    };
    await mira('vacio');
    for (const t of ['César', 'Teresa', 'Mar', 'Yeray']) { await buscar(page, t); await mira(t); }
    await buscar(page, 'Teresa'); await page.locator('#santosRes .opt').first().click(); await mira('ficha', '#santoFicha');
    await boton(page, 'Guardar en Mis eventos').click(); await mira('guardado', '#santoFicha');
  });
