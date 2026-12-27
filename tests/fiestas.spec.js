// Pruebas de las grandes fiestas (js/fiestas.js): portada, Rosario y santoral.
// Se ejecutan con las demás:  npm test
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const FIX = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const PDFS = { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf'), 'Enero_2027.pdf': FIX('prueba-enero.pdf') };
const json = datos => r => r.fulfill({ body: JSON.stringify(datos), contentType: 'application/json' });

/* Abre la app un día cualquiera. De diciembre y enero hay PDF de prueba; para el resto del año se ponen
   unas lecturas inventadas, porque esos PDF aún no existen. `santos` simula el santoral de ese mes. */
async function abrirDia(page, iso, { santos } = {}) {
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.clock.setFixedTime(new Date(iso + 'T10:00:00+01:00'));
  await page.route('**/data/pdf/**', r => {
    const n = decodeURIComponent(r.request().url().split('/data/pdf/')[1].split('?')[0]);
    return PDFS[n] ? r.fulfill({ body: PDFS[n], contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' });
  });
  if (santos) await page.route(`**/data/santoral/${iso.slice(5, 7)}.json*`, json({ santos }));
  await page.goto('/');
  if (!/^(2026-12|2027-01)/.test(iso)) {
    await page.waitForFunction(() => !state.booting);
    await page.evaluate(d => {
      const lectura = { name: 'Evangelio', title: 'Frase de prueba', ref: 'Jn 1, 1', kind: 'prose', body: ['Texto de prueba.'] };
      addMonth([{ date: d, masses: [{ celebration: 'CELEBRACIÓN DEL PDF', season: 'Pascua', sections: [lectura] }] }], { id: 'prueba', created: '2027-01-01' });
      render();
    }, iso);
  }
  await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
  return errores;
}
const enRosario = async page => { await page.click('.orar-rosario'); await expect(page.locator('.ov-preg')).toBeVisible(); };

test.describe('Lista de fiestas', () => {
  test('cada fiesta cae en su día y propone sus misterios', async ({ page }) => {
    await abrirDia(page, '2026-12-04');
    const ids = dias => page.evaluate(ds => ds.map(d => { const f = fiestaDe(d); return f && `${f.id}:${f.misterios}`; }), dias);
    expect(await ids(['2026-12-08', '2026-12-25', '2027-01-01', '2027-01-06', '2027-08-15'])).toEqual(
      ['inmaculada:gozosos', 'navidad:gozosos', 'madre-de-dios:gozosos', 'epifania:gozosos', 'asuncion:gloriosos']);
    // Las que dependen de la Pascua: 28 de marzo en 2027 y 16 de abril en 2028
    expect(await ids(['2027-03-26', '2027-03-28', '2027-05-09', '2027-05-16'])).toEqual(
      ['viernes-santo:dolorosos', 'resurreccion:gloriosos', 'ascension:gloriosos', 'pentecostes:gloriosos']);
    expect(await ids(['2028-04-14', '2028-04-16', '2028-05-28', '2028-06-04'])).toEqual(
      ['viernes-santo:dolorosos', 'resurreccion:gloriosos', 'ascension:gloriosos', 'pentecostes:gloriosos']);
  });
  test('la octava de Pascua llega hasta el domingo siguiente, incluido', async ({ page }) => {
    await abrirDia(page, '2026-12-04');
    const r = await page.evaluate(() => ['2027-03-27', '2027-03-29', '2027-04-02', '2027-04-04', '2027-04-05'].map(d => fiestaDe(d) && fiestaDe(d).id));
    expect(r).toEqual([null, 'octava-pascua', 'octava-pascua', 'octava-pascua', null]);
  });
});

test.describe('Portada en las fiestas', () => {
  for (const [iso, titulo, fecha, felicita] of [
    ['2026-12-25', 'Natividad del Señor', 'Viernes, 25 de diciembre de 2026', 'Feliz Navidad'],
    ['2027-01-01', 'Santa María, Madre de Dios', 'Viernes, 1 de enero de 2027', null],
    ['2027-01-06', 'Epifanía del Señor', 'Miércoles, 6 de enero de 2027', null],
    ['2027-03-26', 'Viernes Santo', 'Viernes, 26 de marzo de 2027', null],
    ['2027-03-28', 'Domingo de Resurrección', 'Domingo, 28 de marzo de 2027', 'Feliz Pascua'],
    ['2027-08-15', 'Asunción de la Virgen María', 'Domingo, 15 de agosto de 2027', null],
  ]) test(`${iso}: el título es «${titulo}» y la fecha va debajo`, async ({ page }) => {
    const errores = await abrirDia(page, iso);
    await expect(page.locator('#title')).toHaveText(titulo);
    await expect(page.locator('#cele')).toHaveText(fecha);
    await expect(page.locator('#eyebrow')).toHaveText('Hoy');
    if (felicita) await expect(page.locator('#felicita')).toHaveText(felicita);
    else await expect(page.locator('#felicita')).toBeHidden();
    // Al abrir las lecturas se sigue diciendo el día, no «Lecturas del natividad del señor»
    await page.click('#leerBtn');
    await expect(page.locator('#lectorT')).toHaveText('Lecturas del ' + fecha.toLowerCase().replace(/, (\d+).*/, ' $1'));
    expect(errores).toEqual([]);
  });

  test('si las meditaciones llegan tarde, un repintado antiguo no esconde «Leer las lecturas»', async ({ page }) => {
    let soltar; const espera = new Promise(ok => { soltar = ok; }); let primera = true;
    await page.route('**/data/meditaciones/2027-03*', async r => { if (primera) { primera = false; await espera; } await r.fulfill({ status: 404, body: '' }); });
    await abrirDia(page, '2027-03-28');
    await page.evaluate(() => render()); await expect(page.locator('#leerBtn')).toBeVisible();
    const llega = page.waitForResponse(/meditaciones\/2027-03/); soltar(); await llega; await page.waitForTimeout(300);
    await expect(page.locator('#leerBtn')).toBeVisible();
  });

  test('al pasar de Navidad a otro día vuelve el título normal y se va la felicitación', async ({ page }) => {
    await abrirDia(page, '2026-12-25');
    await page.locator('#days button').nth(27).click();
    await expect(page.locator('#title')).toHaveText('Lunes 28');
    await expect(page.locator('#eyebrow')).toHaveText('Diciembre');
    await expect(page.locator('#felicita')).toBeHidden();
  });

  test('dentro de la octava de Pascua la portada no cambia', async ({ page }) => {
    await abrirDia(page, '2027-04-02', { santos: { '02': { nombre: 'San Francisco de Paula', bio: 'Biografía.' } } });
    await expect(page.locator('#title')).toHaveText('Viernes 2');
    await expect(page.locator('#felicita')).toBeHidden();
    await expect(page.locator('#santoHome .rsanto small')).toHaveText('Santo del día');
    await expect(page.locator('.orar-rosario')).toContainText('Misterios gloriosos');
  });

  for (const letra of ['19', '26']) test(`los títulos largos no se cortan en 360 px (letra ${letra})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
    await abrirDia(page, '2027-01-01');
    for (const nombre of await page.evaluate(() => FIESTAS.map(f => f.nombre))) {
      const cabe = await page.evaluate(n => {
        const h = document.querySelector('#title'); h.textContent = n;
        const r = document.createRange(); r.selectNodeContents(h);
        return [...r.getClientRects()].every(x => x.left >= 0 && x.right <= innerWidth - 8) && h.scrollWidth <= h.clientWidth && document.documentElement.scrollWidth <= innerWidth;
      }, nombre);
      expect(cabe, nombre).toBe(true);
    }
  });
});

test.describe('Accesibilidad en las fiestas', () => {
  for (const esquema of ['light', 'dark']) for (const iso of ['2026-12-25', '2027-03-26']) test(`${iso}: sin fallos WCAG 2.2 AA en ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' });
    await abrirDia(page, iso);
    const auditar = async () => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(v => `${v.id}: ${v.nodes[0].target}`);
    expect(await auditar()).toEqual([]);
    await enRosario(page); await page.waitForTimeout(800);
    expect(await auditar()).toEqual([]);
  });
});

test.describe('Rosario en las fiestas', () => {
  for (const [iso, tipo, motivo] of [
    ['2026-12-25', 'gozosos', 'Hoy es Navidad'],
    ['2027-01-01', 'gozosos', 'Hoy es Santa María, Madre de Dios'],
    ['2027-01-06', 'gozosos', 'Hoy es la Epifanía del Señor'],
    ['2027-03-26', 'dolorosos', 'Hoy es Viernes Santo'],
    ['2027-03-28', 'gloriosos', 'Hoy es Domingo de Resurrección'],
    ['2027-04-02', 'gloriosos', 'Estamos en la octava de Pascua'],
    ['2027-08-15', 'gloriosos', 'Hoy es la Asunción de la Virgen María'],
  ]) test(`${iso}: misterios ${tipo}, y dice por qué`, async ({ page }) => {
    await abrirDia(page, iso);
    await expect(page.locator('.orar-rosario')).toContainText(`Misterios ${tipo}`);
    await enRosario(page);
    await expect(page.locator('.ov-preg')).toHaveText(`Misterios ${tipo}`);
    await expect(page.locator('#rsPorque')).toContainText(`${motivo}: se proponen los misterios ${tipo}`);
    await expect(page.locator('#rsPorque')).not.toContainText('Se rezan los');
  });

  test('en Navidad se pueden elegir otros misterios', async ({ page }) => {
    await abrirDia(page, '2026-12-25');
    await enRosario(page);
    await page.locator('.rs-tipos button', { hasText: 'Dolorosos' }).click();
    await expect(page.locator('.ov-preg')).toHaveText('Misterios dolorosos');
    await expect(page.locator('#rsPorque')).toHaveText('Hoy es Navidad y se proponen los misterios gozosos. Has elegido los dolorosos.');
    await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Primer misterio doloroso');
  });

  test('un viernes normal sigue con los dolorosos y su frase de siempre', async ({ page }) => {
    await abrirDia(page, '2026-12-04');
    await expect(page.locator('#title')).toHaveText('Viernes 4');
    await enRosario(page);
    await expect(page.locator('.ov-preg')).toHaveText('Misterios dolorosos');
    await expect(page.locator('#rsPorque')).toHaveText('Se rezan los martes y viernes. Si prefieres otros, elígelos:');
  });

  test('quien está en La capilla lee el motivo al elegir cómo rezarlo', async ({ page }) => {
    await page.route('**/api/**', r => r.fulfill({ status: 503, body: '' }));
    await page.addInitScript(() => localStorage.setItem('pl-capilla-estado', 'miembro'));
    await abrirDia(page, '2026-12-25');
    await enRosario(page);
    await expect(page.locator('.ov-preg')).toHaveText('¿Cómo quieres rezar el Rosario hoy?');
    await expect(page.locator('#rsPorque')).toHaveText('Hoy es Navidad: se proponen los misterios gozosos.');
  });
});

test.describe('Santoral en las fiestas', () => {
  const dic = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'santoral', '12.json'), 'utf8'));

  test('la ficha de la Natividad: longitud, imagen y crédito', () => {
    const n = dic.fiestas.navidad;
    const palabras = n.bio.split(/\s+/).length;
    expect(palabras).toBeGreaterThanOrEqual(40); expect(palabras).toBeLessThanOrEqual(140);
    if (n.imagen) {
      expect(fs.statSync(path.join(RAIZ, 'data', 'santoral', 'img', n.imagen)).size).toBeLessThan(160 * 1024);
      expect(n.credito).toBeTruthy();
    }
  });

  test('25 de diciembre: la Natividad delante y santa Anastasia en «También hoy»', async ({ page }) => {
    const errores = await abrirDia(page, '2026-12-25');
    const fila = page.locator('#santoHome .rsanto');
    await expect(fila.locator('small')).toHaveText('Hoy celebramos');
    await expect(fila.locator('b')).toHaveText('La Natividad del Señor');
    await expect(fila.locator('em')).toHaveText('También hoy: Santa Anastasia');
    await expect.poll(() => fila.locator('img').evaluate(i => i.naturalWidth)).toBeGreaterThan(0);   // la imagen se carga de verdad
    await fila.click();
    const ficha = page.locator('#rtrack .rcard').last();
    await expect(ficha.locator('h2')).toHaveText('Hoy celebramos');
    await expect(ficha.locator('h3')).toHaveText('La Natividad del Señor');
    await expect(ficha.locator('.santo-dio')).toHaveCount(0);
    await expect(ficha.locator('.santo-tb summary')).toHaveText('Hoy también se celebra a Santa Anastasia');
    await page.click('#backBtn');
    const wa = decodeURIComponent(await page.getAttribute('#optWa', 'href'));
    expect(wa).toContain('Hoy celebramos: La Natividad del Señor (también Santa Anastasia)');
    expect(wa).not.toContain('en nuestra diócesis');
    expect(errores).toEqual([]);
  });

  test('si el santoral ya trae la fiesta, no se repite', async ({ page }) => {
    await abrirDia(page, '2027-01-06');
    await expect(page.locator('#santoHome .rsanto b')).toHaveText('La Epifanía del Señor');
    await expect(page.locator('#santoHome .rsanto small')).toHaveText('Hoy celebramos');
    await expect(page.locator('#santoHome .rsanto em')).toHaveCount(0);
  });

  test('una fiesta móvil pasa delante del santo que traiga el santoral', async ({ page }) => {
    await abrirDia(page, '2027-03-28', { santos: { 28: { nombre: 'San Sixto III', bio: 'Biografía.' } } });
    await expect(page.locator('#santoHome .rsanto b')).toHaveText('Domingo de Resurrección');
    await expect(page.locator('#santoHome .rsanto em')).toHaveText('También hoy: San Sixto III');
  });
});
