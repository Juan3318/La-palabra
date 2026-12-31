// T116 y T117: qué se comparte al terminar de orar, y los puntos con el color de la misa.
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const FIX = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const HOY = new Date('2026-12-02T10:00:00+01:00');

async function abrir(page, { letra, esquema = 'light', alto = 800, ancho = 390 } = {}) {
  await page.setViewportSize({ width: ancho, height: alto });
  await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' });
  if (letra) await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
  await page.clock.setFixedTime(HOY);
  await page.route('**/data/pdf/**', r => /Diciembre_2026/.test(r.request().url()) ? r.fulfill({ body: FIX('prueba-diciembre.pdf'), contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' }));
  const errores = []; page.on('pageerror', e => errores.push(e.message));
  await page.goto('/');
  await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
  return errores;
}
async function terminarDeOrar(page) {
  await page.locator('.orar-min').nth(1).click();
  await expect(page.locator('#orar')).toBeVisible();
  await page.evaluate(() => paso(orar.pasos.length - 1));
}
const boton = page => page.locator('.ov-btns').getByText('Compartir por WhatsApp');
const texto = async loc => new URL(await loc.getAttribute('href')).searchParams.get('text');
const axe = async (page, donde) => {
  await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
  return page.evaluate(async d => (await axe.run(d, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id), donde);
};

test.describe('compartir al terminar de orar', () => {
  test('pregunta qué enviar: el Evangelio entero o una frase, sin la dirección de la app', async ({ page }) => {
    const errores = await abrir(page); await terminarDeOrar(page);
    await boton(page).click();
    const hoja = page.locator('#orarCompartir');
    await expect(hoja.getByRole('heading', { name: '¿Qué quieres compartir?' })).toBeFocused();
    const ev = hoja.getByRole('link', { name: /El Evangelio de hoy/ }), fr = hoja.getByRole('link', { name: /Solo una frase/ });
    const datos = await page.evaluate(() => ({ cuerpo: orar.ev.body, frase: orar.med.frase, cita: orar.med.cita }));
    const te = await texto(ev), tf = await texto(fr);
    expect(te.startsWith('Hoy he rezado con esta palabra. Te la regalo.')).toBe(true);
    datos.cuerpo.forEach(p => expect(te).toContain(p));
    expect(te).toContain('miércoles, 2 de diciembre');
    expect(te).toContain('Lecturas: Archidiócesis de Madrid');
    expect(tf).toBe(`«${datos.frase}» (${datos.cita})\n\nHoy he rezado con esta palabra. Te la regalo.`);
    await expect(fr).toContainText(datos.frase);
    for (const t of [te, tf]) expect(t).not.toMatch(/https?:|lapalabradehoy/);
    expect(errores).toEqual([]);
  });

  for (const [como, cerrar] of [
    ['«Ahora no»', p => p.getByRole('button', { name: 'Ahora no' }).click()],
    ['la X', p => p.locator('#orarCompartir').getByRole('button', { name: 'Cerrar' }).click()],
    ['Escape', p => p.keyboard.press('Escape')],
    ['«Atrás» del móvil', p => p.goBack()],
  ]) test(`${como} cierra la hoja y deja en la oración`, async ({ page }) => {
    await abrir(page); await terminarDeOrar(page); await boton(page).click();
    await expect(page.locator('#orarCompartir')).toBeVisible();
    await cerrar(page);
    await expect(page.locator('#orarCompartir')).toHaveCount(0);
    await expect(page.locator('#orar')).toBeVisible();
    await expect(boton(page)).toBeFocused();
    // y el siguiente «atrás» sale de la oración, no de la app
    await page.waitForTimeout(150); await page.goBack();
    await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#home')).toBeVisible();
  });

  for (const [ancho, alto, letra] of [[390, 844], [390, 664], [360, 640], [360, 640, '26']]) test(`un doble toque solo abre la hoja, no elige por nadie (${ancho}×${alto}${letra ? ', letra máxima' : ''})`, async ({ page, context }) => {
    await context.route('https://api.whatsapp.com/**', r => r.fulfill({ body: 'wa' }));
    await abrir(page, { ancho, alto, letra }); await terminarDeOrar(page);
    await boton(page).scrollIntoViewIfNeeded();
    const b = await boton(page).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.click(x, y); await page.waitForTimeout(120); await page.mouse.click(x, y);
    await page.waitForTimeout(600);
    await expect(page.locator('#orarCompartir')).toBeVisible();
    expect(context.pages()).toHaveLength(1);
    await page.getByRole('button', { name: 'Ahora no' }).click();   // pasado ese momento, responde
    await expect(page.locator('#orarCompartir')).toHaveCount(0);
  });

  test('al elegir se abre WhatsApp aparte y la hoja se cierra', async ({ page, context }) => {
    await abrir(page); await context.route('https://api.whatsapp.com/**', r => r.fulfill({ body: 'wa' }));
    await terminarDeOrar(page); await boton(page).click();
    const [otra] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name: /El Evangelio de hoy/ }).click()]);
    expect(otra.url()).toContain('api.whatsapp.com/send');
    await expect(page.locator('#orarCompartir')).toHaveCount(0);
    await expect(page.locator('#orar')).toBeVisible();
  });

  // wa.me cambia los emojis por «�» al redirigir (visto el 30 dic 2026): ningún botón con texto puede usarla.
  test('los enlaces de WhatsApp van por la dirección que respeta los emojis', async ({ page }) => {
    await abrir(page);
    const url = await page.evaluate(() => enlaceWa('🙌 ¡Qué alegría! ✨🙏 ❤️'));
    expect(url).toBe('https://api.whatsapp.com/send?text=' + encodeURIComponent('🙌 ¡Qué alegría! ✨🙏 ❤️'));
    expect(await page.evaluate(() => { updateWa(); return $('#optWa').href; })).toMatch(/^https:\/\/api\.whatsapp\.com\/send\?text=./);
    expect(await page.evaluate(() => botonWa('🎂 Felicidades', 'Felicitar').href)).toBe('https://api.whatsapp.com/send?text=' + encodeURIComponent('🎂 Felicidades'));
    const guiones = await page.evaluate(async () => Promise.all([...document.scripts].filter(s => s.src.includes('/js/')).map(async s => (await fetch(s.src)).text())));
    for (const g of guiones) expect(g).not.toContain('wa.me/?text=');
  });

  test('sin meditación preparada no dice que la frase sea del Evangelio; sin Evangelio no pregunta', async ({ page }) => {
    await abrir(page); await terminarDeOrar(page);
    await page.evaluate(() => { orar.med = { ...orar.med, ia: false }; }); await boton(page).click();
    await expect(page.locator('#orarCompartir .opt b').nth(1)).toHaveText('Solo una frase');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { orar.ev = null; paso(orar.pasos.length - 1); });
    expect(await texto(boton(page))).toContain('Te la regalo.');
  });

  test('otro día: el Evangelio lleva su fecha, no «de hoy»', async ({ page }) => {
    await abrir(page); await page.locator('.day').nth(3).click(); await terminarDeOrar(page);
    await boton(page).click();
    await expect(page.locator('#orarCompartir .opt b').first()).toHaveText(/^El Evangelio del \d+ de \S+$/);
  });

  test('a 360×640 con la letra al máximo se llega a todo y es accesible', async ({ page }) => {
    await abrir(page, { letra: '26', ancho: 360, alto: 640 }); await terminarDeOrar(page); await boton(page).click();
    const no = page.getByRole('button', { name: 'Ahora no' }); await no.scrollIntoViewIfNeeded(); await expect(no).toBeInViewport({ ratio: 1 });
    expect(await axe(page, '#orarCompartir')).toEqual([]);
    expect(await page.evaluate(() => { const g = document.querySelector('#orarCompartir'); return g.scrollWidth <= g.clientWidth; })).toBe(true);
  });
});

test.describe('los colores de la misa', () => {
  // Contraste de cada punto (o de su borde, si es blanco) con lo que tiene detrás
  const medir = page => page.evaluate(() => {
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = s => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const L = c => { const a = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
    const cr = (a, b) => { a = L(rgb(a)); b = L(rgb(b)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
    const dia = [...document.querySelectorAll('.cal-day:not([aria-current])')].find(x => !x.classList.contains('nolect'));
    const fondos = [getComputedStyle(dia).backgroundColor, getComputedStyle(document.querySelector('#more')).backgroundColor];
    return Object.keys(COLORS).map(c => {
      const i = document.createElement('i'); i.dataset.lit = c; dia.append(i); const s = getComputedStyle(i), v = c === 'blanco' ? s.borderTopColor : s.backgroundColor;
      const r = [c, Math.min(...fondos.map(f => cr(v, f)))]; i.remove(); return r;
    });
  });
  for (const esquema of ['light', 'dark']) test(`se distinguen en modo ${esquema === 'light' ? 'claro' : 'noche'}: 3 a 1 o más`, async ({ page }) => {
    const errores = await abrir(page, { esquema });
    await page.click('#moreBtn'); await expect(page.locator('#more')).toBeVisible();
    for (const [c, r] of await medir(page)) expect(r, c).toBeGreaterThanOrEqual(3);
    expect(await axe(page, '#more')).toEqual([]);
    expect(errores).toEqual([]);
  });

  test('el blanco es blanco y con borde, y la leyenda dice de qué son los colores', async ({ page }) => {
    await abrir(page); await page.click('#moreBtn');
    await expect(page.locator('#calColoresT')).toHaveText('El color de cada día en la misa');
    const usados = await page.locator('.cal-day i[data-lit]').evaluateAll(l => [...new Set(l.map(i => i.dataset.lit))].sort());
    const leyenda = await page.locator('#calColores i').evaluateAll(l => l.map(i => i.dataset.lit).sort());
    expect(leyenda).toEqual(usados);
    const b = await page.evaluate(() => { const i = document.createElement('i'); i.dataset.lit = 'blanco'; document.querySelector('.cal-day').append(i); const s = getComputedStyle(i); return [s.backgroundColor, s.borderTopStyle, i.offsetWidth]; });
    expect(b).toEqual(['rgb(255, 255, 255)', 'solid', 13]);
    await page.keyboard.press('Escape');
    await expect(page.locator('#pill i')).toHaveAttribute('data-lit', 'morado');
  });

  test('la tira de días y el camino llevan el color de cada día', async ({ page }) => {
    await abrir(page);
    const RGB = { verde: 'rgb(58, 122, 54)', morado: 'rgb(106, 63, 163)', rojo: 'rgb(208, 31, 31)', rosa: 'rgb(214, 86, 143)', azul: 'rgb(44, 108, 180)', blanco: 'rgb(255, 255, 255)' };
    const tira = await page.evaluate(() => [...document.querySelectorAll('.day')].map(b => {
      const dia = allDays().find(d => longDate(d.date) === b.getAttribute('aria-label').replace(', hoy', ''));
      return [dia.masses[0].color, getComputedStyle(b.querySelector('i')).backgroundColor];
    }));
    expect(tira.length).toBeGreaterThan(3);
    for (const [color, visto] of tira) expect(visto, color).toBe(RGB[color]);
    const tramos = () => page.locator('.cm-t').evaluateAll(l => l.map(b => { b.style.setProperty('--p', 1); const i = b.querySelector('i'); return [i.dataset.lit, getComputedStyle(i).backgroundImage]; }));
    const mira = async colores => { const t = await tramos(); expect(t.map(x => x[0])).toEqual(colores); for (const [c, fondo] of t) expect(fondo, c).toContain(RGB[c]); };
    await mira(['morado', 'morado', 'rosa', 'morado']);
    await page.evaluate(() => pintarCamino({ date: '2027-03-10' }));   // Cuaresma: aún no hay PDF, se pinta con una fecha de entonces
    await mira(['morado', 'morado', 'morado', 'morado', 'rosa', 'morado', 'rojo']);
  });
});
