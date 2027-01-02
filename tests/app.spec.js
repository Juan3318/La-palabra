// Pruebas automáticas de La Palabra de hoy.
// Cada prueba abre la app como si fuera un móvil y comprueba una función de principio a fin.
// Se ejecutan solas en GitHub antes de publicar: si alguna falla, la versión nueva no se publica.
//
// Para ejecutarlas en tu ordenador:  npm install  →  npx playwright install chromium  →  npm test
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const FIX = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const HOY = new Date('2026-12-02T10:00:00+01:00');   // todas las pruebas «viven» el 2 de diciembre de 2026

/* Abre la app. `pdfs` simula lo que hay subido en data/pdf/ (nombre → contenido). */
// Fechas de prueba, inventadas: ya no hay fechas de la familia en la web; cada uno guarda las suyas
const FECHAS = [
  { id: 'f1', tipo: 'aniv', nombre: 'la abuela Carmen', fecha: '01-05', ella: true },
  { id: 'f2', tipo: 'aniv', nombre: 'el abuelo Ramón', fecha: '01-14' },
  { id: 'f3', tipo: 'aniv', nombre: 'el abuelo Tomás', fecha: '10-28' },
];
const conFechas = (page, lista = FECHAS) => page.addInitScript(l => { if (!localStorage.getItem('pl-eventos')) localStorage.setItem('pl-eventos', JSON.stringify(l)); }, lista);

async function abrir(page, { pdfs = { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf') }, esperar = true, hoy = HOY, ruta = '/' } = {}) {
  await page.clock.setFixedTime(hoy);
  await page.route('**/data/pdf/**', r => {
    const n = decodeURIComponent(r.request().url().split('/data/pdf/')[1].split('?')[0]);
    pdfs[n] ? r.fulfill({ body: pdfs[n], contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' });
  });
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  await page.goto(ruta);
  if (esperar) await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
  return errores;
}

/* Abre el lector y elige «Todo seguido» en «Calendario y más» */
async function todoSeguido(page) {
  await page.click('#leerBtn'); await page.click('#moreBtn'); await page.click('#ajustesBtn'); await page.click('#tabRead'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
}

/* Voz simulada que imita al Safari del iPhone: descarta lo que se le pide justo después de «parar».
   Usa performance.now() porque las pruebas congelan Date.now() en el 2 de diciembre. */
const VOZ_IPHONE = (muda = false) => `(() => {
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  let ultimoParar = 0;
  const ss = { speaking: false, pending: false, leidos: 0, getVoices: () => [], pause() {}, resume() {},
    cancel() { ultimoParar = performance.now(); this.speaking = false; },
    speak(u) {
      if (${muda}) return;
      if (performance.now() - ultimoParar < 100) { setTimeout(() => u.onerror && u.onerror({ error: 'canceled' }), 10); return; }
      this.speaking = true;
      setTimeout(() => { u.onstart && u.onstart(); setTimeout(() => { this.speaking = false; this.leidos++; u.onend && u.onend(); }, 120); }, 20);
    } };
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
  Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', configurable: true });
})()`;

// Red de seguridad (capturas de Juan, 18 dic): tras cada prueba, en pantalla nunca puede quedar
// la palabra técnica «null», «undefined» o «NaN» de un dato que falta.
test.afterEach(async ({ page }) => {
  const texto = await page.evaluate(() => document.body ? document.body.innerText : '').catch(() => '');
  expect(texto, 'En pantalla ha quedado un «null», «undefined» o «NaN»').not.toMatch(/\b(null|undefined|NaN)\b/);
});

test.describe('Lector de PDF', () => {
  // Comprueba cada PDF real subido a data/pdf/: si archimadrid cambia el formato, salta aquí antes de publicar.
  const subidos = fs.readdirSync(path.join(RAIZ, 'data', 'pdf')).filter(f => f.toLowerCase().endsWith('.pdf'));
  for (const nombre of subidos) {
    test(`el PDF publicado «${nombre}» se lee completo y sin avisos`, async ({ page }) => {
      await page.clock.setFixedTime(HOY);
      await page.goto('/');
      const r = await page.evaluate(async n => {
        const days = await parseBuffer(await (await fetch('data/pdf/' + encodeURIComponent(n))).arrayBuffer());
        const [y, m] = days[0].date.split('-').map(Number);
        return { dias: days.length, delMes: new Date(y, m, 0).getDate(), avisos: LM.check(days),
          sinEvangelio: days.filter(d => d.masses.some(ms => !ms.sections.some(s => s.name.startsWith('Evangelio')))).map(d => d.date) };
      }, nombre);
      expect(r.avisos, 'avisos del lector').toEqual([]);
      expect(r.dias).toBe(r.delMes);
      expect(r.sinEvangelio).toEqual([]);
    });
  }

  test('colores litúrgicos: Adviento morado y la Inmaculada en azul', async ({ page }) => {
    await page.clock.setFixedTime(HOY);
    await page.goto('/');
    const colores = await page.evaluate(() => [
      LM.colorFor({ celebration: 'La Inmaculada Concepción de la Virgen María, patrona de España, solemnidad', season: 'Adviento · Semana 2 · Ciclo B' }),
      LM.colorFor({ celebration: 'Miércoles de la 1ª semana de Adviento, feria', season: 'Adviento · Semana 1 · Ciclo B' }),
      LM.colorFor({ celebration: 'Domingo de la 3ª semana de Adviento', season: 'Adviento · Semana 3 · Ciclo B' }),
      LM.colorFor({ celebration: 'San Esteban, protomártir, fiesta', season: 'Navidad · Ciclo B' }),
    ]);
    expect(colores).toEqual(['azul', 'morado', 'rosa', 'rojo']);
  });
});

test.describe('Lecturas que llegan solas', () => {
  test('un móvil nuevo recibe el mes sin hacer nada, y no lo vuelve a descargar', async ({ page }) => {
    const pedidos = [];
    page.on('request', r => { if (r.url().includes('/data/pdf/')) pedidos.push(decodeURIComponent(r.url().split('/data/pdf/')[1])); });
    const errores = await abrir(page);
    await expect(page.locator('#rindex button').first()).toBeVisible();
    await expect(page.locator('#toast')).not.toHaveClass(/on/);                       // la primera vez no hace falta avisar: ya se ven
    expect(pedidos).toContain('Diciembre_2026.pdf');
    const antes = pedidos.length;
    await page.reload();
    await expect(page.locator('#rindex button').first()).toBeVisible();
    await page.waitForTimeout(1000);
    expect(pedidos.slice(antes).filter(n => n.startsWith('Diciembre'))).toEqual([]);
    expect(errores).toEqual([]);
  });

  test('el mes siguiente subido con antelación también llega', async ({ page }) => {
    await abrir(page, { pdfs: { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf'), 'Enero_2027.pdf': FIX('prueba-enero.pdf') } });
    await expect.poll(() => page.evaluate(() => Object.keys(state.months).sort().join(','))).toBe('2026-12,2027-01');
  });

  // Juan, 26 dic: las lecturas llegan en silencio; el estado de cada mes lo ve solo el administrador en su perfil.
  test('un móvil nuevo que descarga dos meses no ve ningún aviso', async ({ page }) => {
    await abrir(page, { pdfs: { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf'), 'Enero_2027.pdf': FIX('prueba-enero.pdf') } });
    await expect.poll(() => page.evaluate(() => Object.keys(state.months).sort().join(','))).toBe('2026-12,2027-01');
    await page.waitForTimeout(500);
    await expect(page.locator('#toast')).not.toHaveClass(/on/);
    await expect(page.locator('#toast')).toHaveText('');
  });

  test('cuando llega el mes siguiente a un móvil que ya tenía el actual, tampoco hay aviso', async ({ page }) => {
    const pdfs = { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf') };
    await abrir(page, { pdfs });
    pdfs['Enero_2027.pdf'] = FIX('prueba-enero.pdf');
    await page.reload();
    await expect.poll(() => page.evaluate(() => Object.keys(state.months).sort().join(','))).toBe('2026-12,2027-01');
    await page.waitForTimeout(500);
    await expect(page.locator('#toast')).toHaveText('');
  });

  test('sin nada publicado se explica y se puede cargar a mano', async ({ page }) => {
    await abrir(page, { pdfs: {}, esperar: false });
    await expect(page.locator('#faltanT')).toHaveText('Aún no han llegado');
    await expect(page.locator('#home .pick')).toHaveCount(0);   // «Cargar PDF» no está en la portada: queda en Más (Juan, A32)
    await page.setInputFiles('#months .pick', path.join(__dirname, 'fixtures', 'prueba-diciembre.pdf'));
    await expect(page.locator('#rindex button').first()).toBeVisible();
    await expect(page.locator('#toast')).toContainText('los 31 días están completos');
  });
});

test.describe('Citas abreviadas', () => {
  const CITAS = {
    'Lectura del libro de los Hechos de los Apóstoles 6, 8-10; 7, 54-59': 'Hechos 6, 8-10; 7, 54-59',
    'Lectura del primer libro de Samuel 1, 24-28': '1 Samuel 1, 24-28',
    'Lectura del segundo libro de Samuel 7, 1-5. 8b-12. 14a. 16': '2 Samuel 7, 1-5. 8b-12. 14a. 16',
    'Lectura del primer libro de los Reyes 19, 4-8': '1 Reyes 19, 4-8',
    'Lectura del segundo libro de los Reyes 5, 14-17': '2 Reyes 5, 14-17',
    'Lectura del primer libro de las Crónicas 15, 3-4. 15-16': '1 Crónicas 15, 3-4. 15-16',
    'Lectura del segundo libro de las Crónicas 36, 14-16. 19-23': '2 Crónicas 36, 14-16. 19-23',
    'Lectura del primer libro de los Macabeos 1, 10-15': '1 Macabeos 1, 10-15',
    'Lectura del segundo libro de los Macabeos 7, 1-2. 9-14': '2 Macabeos 7, 1-2. 9-14',
    'Lectura del libro del Cantar de los cantares 2, 8-14': 'Cantar de los Cantares 2, 8-14',
    'Lectura de la primera carta del apóstol san Pablo a los Corintios 6, 13c-15a. 17-20': '1 Corintios 6, 13c-15a. 17-20',
    'Lectura de la segunda carta del apóstol san Pedro 3, 8-14': '2 Pedro 3, 8-14',
    'Lectura de la primera carta del apóstol san Juan 1, 5 — 2, 2': '1 Juan 1, 5 — 2, 2',
    // Las que ya salían bien siguen igual
    'Lectura del libro de Isaías 11, 1-10': 'Isaías 11, 1-10',
    'Lectura de la carta del apóstol san Pablo a los Romanos 16, 25-27': 'Romanos 16, 25-27',
    'Comienzo de la carta a los Hebreos 1, 1-6': 'Hebreos 1, 1-6',
    'Lectura del santo Evangelio según san Mateo 9, 35 — 10, 1. 5a. 6-8': 'Mateo 9, 35 — 10, 1. 5a. 6-8',
    '1 Sam 2, 1. 4-5. 6-7. 8abcd': '1 Sam 2, 1. 4-5. 6-7. 8abcd',
    'Sal 22, 1b-3a. 3bc-4. 5. 6': 'Sal 22, 1b-3a. 3bc-4. 5. 6',
    'Aleluya Is 55, 6': 'Is 55, 6',
  };
  test('cada libro sale con su nombre corto y su número', async ({ page }) => {
    await abrir(page);
    expect(await page.evaluate(l => Object.fromEntries(l.map(r => [r, shortRef(r)])), Object.keys(CITAS))).toEqual(CITAS);
  });

  for (const letra of ['', '26']) {
    test(`caben en la lista de «Hoy» a 360 px, con la letra ${letra ? 'al máximo' : 'normal'}`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      if (letra) await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
      const pdfs = { 'Diciembre_2026.pdf': fs.readFileSync(path.join(RAIZ, 'data/pdf/Diciembre_2026.pdf')) };
      await abrir(page, { hoy: new Date('2026-12-26T10:00:00+01:00'), pdfs });
      await expect(page.locator('#rindex')).toContainText('Hechos 6, 8-10; 7, 54-59');
      const fuera = () => page.evaluate(() => [...document.querySelectorAll('#rindex button, #rindex .rx, #rindex small')]
        .filter(e => { const b = e.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth || e.scrollWidth > e.clientWidth + 1; }).map(e => e.textContent));
      expect(await fuera()).toEqual([]);
      for (const [dia, cita] of [['2026-12-21', 'Cantar de los Cantares 2, 8-14'], ['2026-12-20', '2 Samuel 7, 1-5. 8b-12. 14a. 16']]) {
        await page.evaluate(d => goDay(d), dia);
        await expect(page.locator('#rindex')).toContainText(cita);
        expect(await fuera(), dia).toEqual([]);
      }
    });
  }
});

test.describe('Lectura', () => {
  test('cabecera, tarjetas de lectura y tamaño de letra', async ({ page }) => {
    const errores = await abrir(page);
    await expect(page.locator('#eyebrow')).toHaveText('Hoy · diciembre');
    await expect(page.locator('#title')).toHaveText('Miércoles 2');
    await expect(page.locator('#pill span')).toHaveText(/^Adviento/);
    await expect(page.locator('#fraseT')).not.toBeEmpty();                            // frase del Evangelio en la portada
    await expect(page.locator('#rindex button')).toHaveCount(3);                      // índice: las tres lecturas
    await expect(page.locator('#lector')).toBeHidden();
    // Al tocar la segunda lectura se abre el lector en ella
    await page.locator('#rindex button').nth(1).click();
    await expect(page.locator('#lector')).toBeVisible();
    await expect(page.locator('#home')).toBeHidden();
    const haySantoral = fs.existsSync(path.join(RAIZ, 'data', 'santoral', '12.json'));
    await expect(page.locator('#rtrack .rcard')).toHaveCount(haySantoral ? 4 : 3);   // 3 lecturas (+ santo)
    await expect(page.locator('#rprog button').nth(1)).toHaveClass(/on/);
    await expect(page.locator('#rlive')).toHaveText(/tarjeta 2 de \d/);              // solo se anuncia la posición
    await expect(page.locator('#rtrack')).not.toHaveAttribute('aria-live', /./);
    const tam = () => page.evaluate(() => getComputedStyle(document.querySelector('#rtrack .rcard:nth-child(1) section > p:not(.ref)')).fontSize);
    const antes = await tam();
    await page.click('#fsUp'); await page.click('#fsUp');
    expect(parseFloat(await tam())).toBeGreaterThan(parseFloat(antes));
    // «‹ Hoy» (o el botón atrás del móvil) vuelve a la portada
    await page.click('#backBtn');
    await expect(page.locator('#home')).toBeVisible();
    await page.locator('#rindex button').first().click(); await page.goBack();
    await expect(page.locator('#home')).toBeVisible();
    await page.click('#moreBtn'); await page.click('#ajustesBtn'); await page.click('#tabRead'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.click('#leerBtn');
    await expect(page.locator('#viewRead section:not(.santo)')).toHaveCount(3);   // las tres lecturas
    expect(errores).toEqual([]);
  });

  test('barra inferior y calendario: hoy, próximo domingo y un día cualquiera', async ({ page }) => {
    await abrir(page);
    await expect(page.locator('.tabbar > :visible')).toHaveText(['Hoy', 'La capilla', 'Compartir', 'Más']);
    await page.click('#moreBtn');
    await expect(page.locator('#calTitle')).toHaveText('Diciembre 2026');
    await expect(page.locator('#goSunday')).toHaveText('Domingo 6');
    await page.click('#goSunday');
    await expect(page.locator('#title')).toHaveText('Domingo 6');
    await page.click('#moreBtn');
    await page.locator('.cal-day', { hasText: /^15$/ }).click();
    await expect(page.locator('#title')).toHaveText('Martes 15');
    await page.click('#navToday');
    await expect(page.locator('#title')).toHaveText('Miércoles 2');
  });

  test('«Compartir esta lectura»: solo esa, con su cita y la fuente, sin la dirección de la app; si se cierra el menú, no dice nada', async ({ page }) => {
    await page.addInitScript(() => { window.__comp = []; navigator.share = async d => { window.__comp.push(d); if (window.__cierra) throw new DOMException('x', 'AbortError'); }; });
    await abrir(page);
    await page.locator('#rindex button').nth(1).click();                   // el salmo
    const botones = page.getByRole('button', { name: 'Compartir esta lectura' });
    await expect(botones).toHaveCount(await page.evaluate(() => visSecs(allDays().find(d => d.date === state.date).masses[0]).length));
    await botones.nth(1).click();
    await expect.poll(() => page.evaluate(() => window.__comp.length)).toBe(1);
    const { d, s } = await page.evaluate(() => ({ d: window.__comp[0], s: visSecs(allDays().find(x => x.date === state.date).masses[0])[1] }));
    expect(Object.keys(d)).toEqual(['text']);
    expect(d.text.split('\n')[0]).toBe('*Salmo responsorial* · miércoles, 2 de diciembre');
    expect(d.text).toContain(s.ref); expect(d.text.split(`_${s.antiphon}_`).length - 1).toBe(s.body.length);
    expect(d.text.endsWith('Lecturas: Archidiócesis de Madrid')).toBe(true);
    expect(d.text).not.toMatch(/lapalabradehoy|http|PRIMERA|EVANGELIO/i);
    await page.evaluate(() => { window.__cierra = true; }); await botones.nth(1).click();
    await expect.poll(() => page.evaluate(() => window.__comp.length)).toBe(2);
    await expect(page.locator('#toast')).not.toContainText(/copiad|No se pudo/);
  });

  test('la Biblia: cada cita lleva a su libro y capítulo; los salmos, con su numeración; lo que no se reconoce, a ninguno', async ({ page }) => {
    await abrir(page);
    const casos = {
      'Lectura del libro de Isaías 11, 1-10': 'isaias/#cap11', 'Lectura del santo Evangelio según san Juan 1, 1-18': 'juan/#cap1',
      'Lectura de la primera carta del apóstol san Juan 3, 7-10': 'juan-cartas-1-3/#cap3', 'Lectura de la segunda carta del apóstol san Juan 4-9': 'juan-cartas-1-3/',
      'Lectura de la primera carta del apóstol san Pablo a los Corintios 7, 29-31': '1-corintios/#cap7', 'Lectura de la carta del apóstol san Pablo a los Gálatas 4, 4-7': 'galatas/#cap4',
      'Lectura del segundo libro de Samuel 7, 1-5': '2-samuel/#cap7', 'Lectura del primer libro de los Reyes 19, 4-8': '1-reyes/#cap19', 'Lectura del libro de los Hechos de los Apóstoles 6, 8-10; 7, 54-59': 'hechos-de-los-apostoles/#cap6',
      'Lectura del libro del Eclesiástico 3, 2-6': 'eclesiastico/#cap3', 'Lectura del libro del Eclesiastés 1, 2': 'eclesiastes/#cap1', 'Lectura de la carta del apóstol Santiago 5, 7-10': 'santiago/#cap5',
      'Pasión de nuestro Señor Jesucristo según san Marcos 14, 1 — 15, 47': 'marcos/#cap14', 'Lectura de la carta del apóstol san Judas 17. 20b-25': 'judas/',
      'Sal 8, 2a y 5': 'salmos/#cap8', 'Sal 22, 1b-3a': 'salmos/#cap23 (22)', 'Sal 113 A, 1-2': 'salmos/#cap114 (113a)', 'Sal 113 B, 1-2': 'salmos/#cap115 (113b)', 'Flm 7-20': 'filemon/', 'Sal 115, 10 y 15': 'salmos/#cap116 (114-115)', 'Sal 146, 1bc-2': 'salmos/#cap147 (146-147)', 'Sal 147, 12-13': 'salmos/#cap147 (146-147)', 'Sal 150, 1-2': 'salmos/#cap150',
      '1 Sam 2, 1. 4-5': '1-samuel/#cap2', 'Lc 1, 46-48': 'lucas/#cap1', 'Aleluya Cf. Is 61, 1 (Lc 4, 18ac)': 'isaias/#cap61', 'Aleluya Cf. 1 Tes 2, 13': '1-tesalonicenses/#cap2',
      'Aleluya': null, '': null, 'Secuencia 3': null,
    };
    const r = await page.evaluate(l => l.map(c => { const u = bibliaDeCita(c); return u && decodeURIComponent(u).replace('https://www.conferenciaepiscopal.es/biblia/', ''); }), Object.keys(casos));
    expect(Object.fromEntries(Object.keys(casos).map((c, i) => [c, r[i]]))).toEqual(casos);
    // Todas las lecturas cargadas tienen su sitio, salvo las aclamaciones sin cita
    const sin = await page.evaluate(() => allDays().flatMap(d => d.masses.flatMap(m => visSecs(m).map(s => s.ref))).filter(c => c !== 'Aleluya' && !bibliaDeCita(c)));
    expect(sin.filter(Boolean)).toEqual([]);
  });

  test('«Leer más en la Biblia» se abre fuera de la app; sin conexión, lo dice y no abre nada', async ({ page, context }) => {
    await context.route('https://www.conferenciaepiscopal.es/**', r => r.fulfill({ body: 'biblia', contentType: 'text/html' }));
    await abrir(page);
    await page.locator('#rindex button').first().click();
    const b = page.getByRole('link', { name: /^Leer más en la Biblia/ }).first();
    const url = await page.evaluate(() => bibliaDeCita(visSecs(diaVisto().masses[0])[0].ref));
    await expect(b).toHaveAttribute('href', url);
    const [otra] = await Promise.all([context.waitForEvent('page'), b.click()]);
    expect(otra.url()).toBe(url); await otra.close();
    await expect(page.locator('#rtrack')).toBeVisible();
    await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }));
    await b.click();
    await expect(page.locator('#toast')).toContainText('Para abrir la Biblia hace falta internet.');
    expect(context.pages()).toHaveLength(1);
  });

  for (const [ancho, letra, noche] of [[360, '17', 'no'], [320, '26', 'si']]) test(`«Leer más en la Biblia», también en «Todo seguido» (${ancho} px, letra ${letra}, noche: ${noche})`, async ({ page }) => {
    const { AxeBuilder } = require('@axe-core/playwright');
    await page.setViewportSize({ width: ancho, height: 740 });
    await page.addInitScript(([l, n]) => { localStorage.setItem('pl-view', 'read'); localStorage.setItem('pl-fs', l); localStorage.setItem('pl-noche', n); }, [letra, noche]);
    await abrir(page); await page.click('#leerBtn');
    const v = page.locator('#viewRead'); await expect(v).toBeVisible();
    // Una por cada lectura con cita, al final de su texto y con el mismo destino que en «Por lecturas»; en la Aclamación, ninguna
    const r = await page.evaluate(() => ({ seguido: [...document.querySelectorAll('#viewRead .rbiblia')].map(a => a.href), tarjetas: [...document.querySelectorAll('#rtrack .rbiblia')].map(a => a.href),
      alFinal: [...document.querySelectorAll('#viewRead section')].every(s => !s.querySelector('.rbiblia') || s.lastElementChild.matches('.rbiblia')), alto: Math.min(...[...document.querySelectorAll('#viewRead .rbiblia')].map(a => a.offsetHeight)),
      cabe: document.documentElement.scrollWidth <= innerWidth }));
    expect(r.seguido.length).toBeGreaterThan(1); expect(r.seguido).toEqual(r.tarjetas);
    expect(r.alFinal).toBe(true); expect(r.alto).toBeGreaterThanOrEqual(44); expect(r.cabe).toBe(true);
    expect((await new AxeBuilder({ page }).include('#viewRead').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(x => x.id)).toEqual([]);
  });

  for (const [ancho, letra, noche] of [[360, '17', 'no'], [320, '26', 'si']]) test(`La Biblia, en «Más»: los 71 libros, y «atrás» vuelve (${ancho} px, letra ${letra}, noche ${noche})`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 760 });
    await page.addInitScript(([l, n]) => { localStorage.setItem('pl-fs', l); localStorage.setItem('pl-noche', n); }, [letra, noche]);
    await abrir(page);
    await page.click('#moreBtn'); await page.click('#verBiblia');
    const bib = page.locator('#biblia'); await expect(bib).toBeVisible(); await expect(page.locator('#bibliaT')).toBeFocused();
    await expect(bib.getByRole('link', { name: /^(Marcos|Lucas|Salmos)/ })).toHaveCount(3);
    await expect(bib.locator('.biblia-libros a')).toHaveCount(71);
    for (const g of ['Los cuatro Evangelios', 'Hechos, cartas y Apocalipsis', 'Antiguo Testamento']) await bib.getByText(g, { exact: true }).click();
    await expect(bib.getByRole('link', { name: 'Isaías' })).toHaveAttribute('href', 'https://www.conferenciaepiscopal.es/biblia/isaias/');
    const m = await bib.evaluate(d => ({ ancho: d.scrollWidth <= d.clientWidth, alto: Math.min(...[...d.querySelectorAll('a,summary,button')].map(x => x.offsetHeight)) }));
    expect(m.ancho).toBe(true); expect(m.alto).toBeGreaterThanOrEqual(44);
    const { AxeBuilder } = require('@axe-core/playwright');
    expect((await new AxeBuilder({ page }).include('#biblia').analyze()).violations).toEqual([]);
    await page.goBack(); await expect(bib).toBeHidden(); await expect(page.locator('#more')).toBeVisible(); await expect(page.locator('#verBiblia')).toBeFocused();
    await page.click('#verBiblia'); await page.click('#bibliaX'); await expect(bib).toBeHidden(); await expect(page.locator('#more')).toBeVisible();
  });

  test('«Compartir esta lectura»: sin menú de compartir, copia el texto y lo dice', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copiado = t; } } }); });
    await abrir(page);
    await page.locator('#rindex button').first().click();
    await page.getByRole('button', { name: 'Compartir esta lectura' }).first().click();
    await expect(page.locator('#toast')).toContainText('Lectura copiada. Pégala en WhatsApp.');
    expect(await page.evaluate(() => window.__copiado)).toMatch(/^\*Primera lectura\* · miércoles, 2 de diciembre\n/);
  });

  test('el salmo repite la respuesta entera tras cada estrofa, más pequeña, y crece con la letra; también en WhatsApp', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await abrir(page);
    const r = await page.evaluate(() => {
      const s = diaVisto().masses[0].sections.find(x => x.name.startsWith('Salmo'));
      s.body = [...s.body, ['Otra estrofa,', 'con dos versos.']];   // el salmo de ejemplo solo trae una
      const sec = buildSection(s, 0), wa = whatsappText();
      const caja = document.createElement('div'); caja.className = 'read'; caja.append(sec); document.body.append(caja);
      return { estrofas: s.body.length, tras: [...sec.querySelectorAll('.st')].map(e => e.nextElementSibling.textContent === s.antiphon), texto: sec.textContent,
        letra: getComputedStyle(sec.querySelector('.ant-r')).fontSize, wa: wa.split(`_${s.antiphon}_`).length - 1, suelta: / \*R\.\*/.test(wa) };
    });
    expect(r.estrofas).toBeGreaterThan(1); expect(r.tras).toEqual(Array(r.estrofas).fill(true));
    expect(r.texto.match(/R\./g)).toHaveLength(1);   // solo la primera, que dice cuál es la respuesta
    expect(r.wa).toBe(r.estrofas); expect(r.suelta).toBe(false);
    expect(parseFloat(r.letra)).toBeCloseTo(26 * .8, 1);   // de apoyo: más pequeña que el salmo (Juan, 27 dic)
  });

  // T37: sin las lecturas de hoy, la app sigue sirviendo y no enseña otro día como si fuera hoy (boceto aprobado, A32)
  const FEBRERO = new Date('2027-02-03T10:00:00+01:00');
  test('faltan las de hoy: enseña la fecha de hoy, lo dice y deja rezar y ver el santo', async ({ page }) => {
    const errores = await abrir(page, { hoy: FEBRERO, esperar: false });
    await page.setInputFiles('#months .pick', path.join(__dirname, 'fixtures', 'prueba-diciembre.pdf'));   // tiene otro mes, no el de hoy
    await expect(page.locator('#toast')).toContainText('Cargado');   // sin esperar, se recargaría antes de leerlo
    await expect.poll(() => page.evaluate(async () => Object.keys(await idb.all()).join())).toBe('2026-12');
    await page.reload();
    await expect(page.locator('#faltanT')).toHaveText('Aún no han llegado');
    await expect(page.locator('#title')).toHaveText('Miércoles 3'); await expect(page.locator('#eyebrow')).toContainText('Hoy');
    await expect(page.locator('#cele')).toHaveText('Aún no están las lecturas de hoy');
    for (const q of ['#palabra', '#lecturas', '#semana', '#pill']) await expect(page.locator(q)).toBeHidden();
    await expect(page.locator('#santoHome')).toBeVisible();
    await page.locator('.orar-min').first().click(); await expect(page.locator('#orar')).toBeVisible(); await page.click('#ovX');
    await page.click('#shareBtn'); await expect(page.locator('#toast')).toContainText('Cuando lleguen las lecturas');
    await page.locator('#santoHome button').click(); await expect(page.locator('#lectorT')).toHaveText('Santo del miércoles 3'); await page.click('#backBtn');
    await page.click('#faltanDia'); await expect(page.locator('#more')).toBeVisible();
    await page.evaluate(() => goDay('2026-12-02'));
    await expect(page.locator('#title')).toHaveText('Miércoles 2'); await expect(page.locator('#empty')).toBeHidden(); await expect(page.locator('#lecturas')).toBeVisible();
    await page.click('#navToday'); await expect(page.locator('#title')).toHaveText('Miércoles 3'); await expect(page.locator('#empty')).toBeVisible();
    expect(errores).toEqual([]);
  });

  test('la primera vez sin lecturas también se puede rezar, y «Volver a intentarlo» las trae', async ({ page }) => {
    const pdfs = {};
    await abrir(page, { pdfs, esperar: false });
    await expect(page.locator('#faltanT')).toHaveText('Aún no han llegado'); await expect(page.locator('#faltanDia')).toBeHidden();
    await expect(page.locator('.orar-min')).toHaveCount(3); await expect(page.locator('#bar')).toBeVisible();
    await page.click('#faltanOtra'); await expect(page.locator('#faltanT')).toHaveText('Aún no han llegado');
    pdfs['Diciembre_2026.pdf'] = FIX('prueba-diciembre.pdf');
    await page.click('#faltanOtra');
    await expect(page.locator('#rindex button').first()).toBeVisible(); await expect(page.locator('#empty')).toBeHidden();
  });

  test('sin conexión lo dice, y al volver la red llegan solas', async ({ page }) => {
    const pdfs = {};
    await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { get: () => window.__red === true }));
    await abrir(page, { pdfs, esperar: false });
    await expect(page.locator('#faltanT')).toHaveText('No hay conexión');
    pdfs['Diciembre_2026.pdf'] = FIX('prueba-diciembre.pdf');
    await page.evaluate(() => { window.__red = true; dispatchEvent(new Event('online')); });
    await expect(page.locator('#rindex button').first()).toBeVisible();
  });

  for (const esquema of ['light', 'dark']) test(`la portada sin lecturas, sin fallos WCAG 2.2 AA (${esquema}, 360 px, letra máxima)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: esquema }); await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await abrir(page, { pdfs: {}, esperar: false });
    await expect(page.locator('#empty')).toBeVisible();
    const { AxeBuilder } = require('@axe-core/playwright');
    const { violations } = await new AxeBuilder({ page }).include('#empty').include('#santoHome').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map(v => v.id + ': ' + v.nodes[0].target)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('las nueve ilustraciones litúrgicas se dibujan sin errores', async ({ page }) => {
    const errores = await abrir(page, { pdfs: {}, esperar: false });
    await page.setInputFiles('#months .pick', path.join(__dirname, 'fixtures', 'prueba-escenas.pdf'));
    await expect(page.locator('#rindex button').first()).toBeVisible();
    for (let i = 0; i < 9; i++) {
      await page.locator('#days .day').nth(i).click();
      await expect(page.locator('#pill')).toBeVisible();
    }
    await expect(page.locator('#pill span')).not.toContainText('Ciclo A · Ciclo A');
    expect(errores).toEqual([]);
  });
});

test.describe('Firma', () => {
  test('dentro de La capilla no se repite el pie', async ({ page }) => {
    await page.route('**/api/**', r => r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"sin-sesion"}' }));
    await page.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await abrir(page);
    await expect(page.locator('footer .credit')).toBeVisible();
    await page.click('#navCapilla'); await expect(page.locator('#capilla')).toBeVisible();
    await expect(page.locator('footer .credit')).toBeHidden();
  });

  test('el pie firma «jtrifón» en negrita y nombra a los grupos, en caligrafía antigua', async ({ page }) => {
    await abrir(page);
    const pie = page.locator('footer .credit');
    expect((await pie.innerText()).split('\n').map(l => l.trim())).toEqual(['La Palabra de hoy', 'Hecha por jtrifón para mis grupos de', 'Emaús, Effetá y PAC Valdemoro', 'Lecturas de la Archidiócesis de Madrid']);
    const letras = await pie.locator('.firma').evaluateAll(es => es.map(e => { const c = getComputedStyle(e); return [e.textContent, c.fontWeight, c.fontFamily.includes('Pinyon Script')]; }));
    expect(letras).toEqual([['jtrifón', '700', true], ['Emaús', '400', true], ['Effetá', '400', true], ['PAC', '400', true]]);
    await expect(page.locator('footer')).not.toContainText('jTrifón');
  });

  test('«jtrifón» va en negrita en todos los sitios de la página', async ({ page }) => {
    await abrir(page);
    const pesos = await page.locator('.firma', { hasText: 'jtrifón' }).evaluateAll(es => es.map(e => getComputedStyle(e).fontWeight));
    expect(pesos).toEqual(['700']);   // el pie: el aviso y la página vacía dejaron de existir con la A32
  });

  for (const tema of ['claro', 'noche']) for (const letra of ['normal', 'al máximo']) test(`el pie cabe a 360 px, sin partir líneas (${tema}, letra ${letra})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.addInitScript(([t, l]) => { localStorage.setItem('pl-noche', t); localStorage.setItem('pl-fs', l); }, [tema === 'noche' ? 'si' : 'no', letra === 'normal' ? '19' : '26']);
    await abrir(page);
    const r = await page.locator('footer .credit').evaluate(p => {
      const rango = document.createRange(); rango.selectNodeContents(p);
      const cajas = [...rango.getClientRects()], fin = [...p.querySelectorAll('.firma')].map(e => e.getBoundingClientRect());
      return { izq: Math.min(...cajas.map(c => c.left)), der: Math.max(...cajas.map(c => c.right)), grupos: new Set(fin.slice(1).map(c => Math.round(c.top))).size, ancho: document.documentElement.scrollWidth };
    });
    expect(r.izq).toBeGreaterThanOrEqual(0); expect(r.der).toBeLessThanOrEqual(360); expect(r.ancho).toBe(360);
    expect(r.grupos, 'los tres grupos, en la misma línea').toBe(1);
    expect((await page.locator('footer .credit').innerText()).split('\n').length).toBe(4);
  });

  test('el texto para WhatsApp firma «jtrifón» en negrita y cursiva, para los grupos', async ({ page }) => {
    await abrir(page);
    const t = await page.evaluate(() => whatsappText());
    expect(t).toContain('Preparado por *_jtrifón_* para mis grupos de _Emaús_, _Effetá_ y _PAC_ Valdemoro');
    expect(t).not.toContain('jTrifón'); expect(t).not.toContain('PSVP');
  });

  test('las imágenes llevan el pie de tres líneas y no pisa el texto, tampoco con un Evangelio largo', async ({ page }) => {
    // Se apunta todo lo que se escribe en cada imagen; la raya del pie separa el texto del pie.
    await page.addInitScript(() => {
      const P = CanvasRenderingContext2D.prototype, fT = P.fillText, fR = P.fillRect; window.__lienzos = new Map();
      const de = x => { if (!window.__lienzos.has(x.canvas)) window.__lienzos.set(x.canvas, { alto: x.canvas.height, raya: null, texto: [], pie: [] }); return window.__lienzos.get(x.canvas); };
      P.fillText = function (t, X, y) { const l = de(this); (l.raya == null ? l.texto : l.pie).push({ t, X, y, font: this.font, der: X + this.measureText(t).width, alin: this.textAlign }); return fT.apply(this, arguments); };
      P.fillRect = function (X, y, w, h) { if (h === 2 && w === 896) de(this).raya = y; return fR.apply(this, arguments); };
    });
    await abrir(page);
    const lienzos = await page.evaluate(async () => {
      const dia = allDays().find(d => d.date === state.date), misa = structuredClone(dia.masses[0]);
      const ev = misa.sections.find(s => s.name.startsWith('Evangelio'));
      ev.body = Array.from({ length: 14 }, () => 'En aquel tiempo, Jesús subió al monte, se sentó y se acercaron sus discípulos; y él se puso a hablar, enseñándoles con muchas parábolas y diciendo a todos los que le seguían desde Galilea que no tuvieran miedo.');
      window.__lienzos.clear(); await drawCards(dia, misa);
      return [...window.__lienzos.values()];
    });
    const conPie = lienzos.filter(l => l.raya != null);
    expect(conPie.length).toBeGreaterThan(4);                                   // el Evangelio ocupa varias imágenes
    const portada = lienzos.find(l => l.texto.some(x => x.t.startsWith('Color litúrgico')));
    conPie.forEach((l, i) => {
      const texto = l.texto.length ? l.texto : portada.texto;                   // la portada se dibuja aparte y se copia
      expect(Math.max(...texto.map(x => x.y)) + 20, `imagen ${i + 1}: el texto acaba antes de la raya`).toBeLessThan(l.raya);
      const filas = [...new Set(l.pie.map(x => x.y))].sort((a, b) => a - b);
      expect(filas.length).toBe(3); expect(filas[0] - 34).toBeGreaterThan(l.raya); expect(filas[2]).toBeLessThan(l.alto - 20);
      const linea = y => l.pie.filter(x => x.y === y && x.alin !== 'right').map(x => x.t).join('').replace(/\s+/g, ' ').trim();
      expect(filas.map(linea)).toEqual(['La Palabra de hoy · por jtrifón', 'para mis grupos de Emaús, Effetá y PAC Valdemoro', 'Lecturas: Archidiócesis de Madrid · archimadrid.org']);
      expect(l.pie.find(x => x.alin === 'right')).toMatchObject({ t: expect.stringMatching(/^\d+ \/ \d+$/), y: filas[0] });
      const f = t => l.pie.find(x => x.t === t).font;
      expect(f('jtrifón')).toMatch(/^(bold|700) .*Pinyon Script/);
      for (const g of ['Emaús', 'Effetá', 'PAC']) { expect(f(g)).toContain('Pinyon Script'); expect(f(g)).not.toMatch(/bold|700/); }
      for (const x of l.pie.filter(x => x.alin !== 'right')) expect(x.der).toBeLessThanOrEqual(1080 - 92);
    });
    const todo = lienzos.flatMap(l => [...l.texto, ...l.pie]).map(x => x.t);
    expect(todo.filter(t => /PSVP/.test(t) || t === 'para ')).toEqual([]);     // sin etiqueta en la portada
  });

  test('«PSVP» no queda en ningún fichero de la app', () => {
    const mirar = d => fs.readdirSync(path.join(RAIZ, d)).filter(f => /\.(js|css|html)$/.test(f)).map(f => path.join(d, f));
    for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', ...mirar('js'), ...mirar('css'), ...mirar('privacidad'), ...mirar('worker')]) expect(fs.readFileSync(path.join(RAIZ, f), 'utf8'), f).not.toMatch(/psvp/i);
  });
});

test.describe('Voz', () => {
  test('«Escuchar» lee todo y avanza las tarjetas (con los fallos del iPhone simulados)', async ({ page }) => {
    await page.addInitScript(VOZ_IPHONE(false));
    await abrir(page);
    await page.click('#escucharHoy');   // desde el estreno de La capilla, «Escuchar» está en Hoy
    await expect(page.locator('#navListen span')).toHaveText('Pausa');
    await expect(page.locator('#player')).toBeVisible();
    await expect.poll(() => page.evaluate(() => reader.idx), { timeout: 10_000 }).toBe(2);
    await expect.poll(() => page.evaluate(() => audio.state), { timeout: 10_000 }).toBe('idle');
    // Pulsar «Escuchar» en una tarjeta mientras ya está leyendo: el iPhone no debe quedarse mudo
    await page.evaluate(() => $('#navListen').click());   // lo que hace «Escuchar las lecturas» por dentro
    await page.evaluate(() => goCard(2, false));
    await page.locator('#rtrack .rcard').nth(2).locator('.splay').click();
    await expect.poll(() => page.evaluate(() => audio.state), { timeout: 3_000 }).toBe('speaking');
  });

  test('los mandos van con palabras; la velocidad sigue por donde iba y en los extremos se apaga (A39)', async ({ page }) => {
    await page.addInitScript(VOZ_IPHONE(false));
    const errores = await abrir(page);
    await page.locator('#rindex button').first().click();
    await page.evaluate(() => { const h = speechSynthesis.speak; speechSynthesis.speak = function (u) { (window.dicho = window.dicho || []).push([u.text, u.rate]); if (window.dicho.length !== 3) h.call(this, u); else { this.speaking = true; u.onstart && u.onstart(); } }; });
    await page.locator('#rtrack .rcard').first().locator('.splay').click();
    await expect.poll(() => page.evaluate(() => (window.dicho || []).length)).toBe(3);   // el tercer párrafo se queda sonando
    await expect(page.locator('#player .pbtn:visible')).toHaveText(['Pausa', 'Parar', 'Más despacio', 'Más deprisa']);
    await expect(page.locator('#pNow')).toHaveText('Leyendo: Primera lectura');
    await page.click('#pLento');
    await expect.poll(() => page.evaluate(() => window.dicho.length)).toBeGreaterThan(3);
    const d = await page.evaluate(() => window.dicho); expect(d[3][0]).toBe(d[2][0]); expect(d[3][1]).toBe(0.9);
    await expect(page.locator('#pVel')).toHaveText('Velocidad: despacio');
    await expect(page.locator('#pLento')).toHaveAttribute('aria-disabled', 'true'); await expect(page.locator('#pRapido')).toHaveAttribute('aria-disabled', 'false');
    await page.click('#pStop'); await expect(page.locator('#player')).toBeHidden();
    expect(errores).toEqual([]);
  });

  test('el santo se escucha con su propio botón, y «Escuchar las lecturas» no lo incluye (A39)', async ({ page }) => {
    await page.addInitScript(VOZ_IPHONE(false));
    const errores = await abrir(page, { hoy: new Date('2026-12-03T10:00:00+01:00') });
    await page.locator('#rindex button').last().click();
    const c = page.locator('#rtrack .rcard').last(); await expect(c.locator('.santo-inv')).toHaveText('San Francisco Javier, ruega por nosotros.');
    await c.locator('.splay').click(); await expect(c.locator('.splay')).toHaveText('Parar'); await expect(page.locator('#pNow')).toHaveText('Leyendo: el santo del día');
    await c.locator('.splay').click(); await expect(page.locator('#player')).toBeHidden();
    const [todo, santo, inv] = await page.evaluate(() => [readingLines(null), readingLines('santo'), ['Santos Timoteo y Tito', 'San Pablo Miki y compañeros', 'Nuestra Señora de Lourdes', 'San Juan, apóstol y evangelista', 'La Natividad del Señor', 'Los Santos Inocentes'].map(nombre => invocacionSanto({ nombre }))]);
    expect(todo.some(l => l.id === 'secsanto')).toBe(false); expect(santo.at(-1).text).toBe('San Francisco Javier, ruega por nosotros.');
    expect(inv).toEqual(['Santos Timoteo y Tito, rogad por nosotros.', 'San Pablo Miki y compañeros, rogad por nosotros.', 'Nuestra Señora de Lourdes, ruega por nosotros.', 'San Juan, ruega por nosotros.', '', '']);
    expect(errores).toEqual([]);
  });

  test('el calendario dice qué significa cada color, y «Mi perfil» no tapa el título con la letra al máximo (A39)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    const errores = await abrir(page); await page.click('#moreBtn');
    await expect(page.locator('#calColores li')).toHaveText(['Morado: Adviento']);   // solo los colores de los días cargados
    await expect(page.locator('.cal-day', { hasText: /^2$/ })).toHaveAttribute('aria-label', /color morado/);
    const m = (color, celebration, season) => ({ color, celebration, season });
    expect(await page.evaluate(l => significadoColores(l), [m('blanco', 'La Natividad del Señor', 'Navidad'), m('rojo', 'San Esteban, protomártir', 'Navidad'), m('azul', 'La Inmaculada Concepción', 'Adviento'), m('rosa', 'Domingo de la 3ª semana de Adviento', 'Adviento'), m('morado', 'Lunes', 'Adviento'), m('verde', 'Lunes', 'Tiempo Ordinario')]))
      .toEqual([['morado', 'Adviento'], ['rosa', '3.er domingo de Adviento'], ['blanco', 'Navidad, fiestas y santos'], ['azul', 'la Inmaculada'], ['rojo', 'mártires'], ['verde', 'tiempo ordinario']]);
    const t = await page.locator('#moreT').evaluate(e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; });
    const p = await page.locator('#perfilBtn').boundingBox();
    expect(p.x >= t[2] || p.y >= t[3] || p.y + p.height <= t[1]).toBe(true);
    expect(await page.evaluate(() => document.querySelector('#more').scrollWidth <= document.querySelector('#more').clientWidth)).toBe(true);
    await page.click('#calNext'); await page.click('#calNext'); await page.click('#calNext'); await page.click('#calNext');   // un mes sin lecturas: sin colores
    await expect(page.locator('#calColores')).toBeHidden();
    expect(errores).toEqual([]);
  });

  test('si la voz no arranca, la app lo dice en vez de quedarse callada', async ({ page }) => {
    await page.addInitScript(VOZ_IPHONE(true));
    await abrir(page);
    await page.click('#escucharHoy');
    await expect(page.locator('#toast')).toContainText('La voz no ha arrancado', { timeout: 8_000 });
    await expect.poll(() => page.evaluate(() => audio.state)).toBe('idle');
  });
});

test.describe('Santoral', () => {
  const dir = path.join(RAIZ, 'data', 'santoral');
  const meses = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^\d\d\.json$/.test(f)) : [];
  for (const f of meses) {
    test(`santoral de ${f}: un santo por día, con biografía e imagen`, () => {
      const m = Number(f.slice(0, 2));
      const datos = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const dias = m === 2 ? 29 : new Date(2026, m, 0).getDate();
      expect(Object.keys(datos.santos).sort()).toEqual(Array.from({ length: dias }, (_, i) => String(i + 1).padStart(2, '0')));
      for (const [d, s] of Object.entries(datos.santos)) {
        const donde = `${f} día ${d}`;
        expect(s.nombre, donde).toBeTruthy();
        const palabras = String(s.bio).split(/\s+/).length;
        expect(palabras, `${donde}: biografía de ${palabras} palabras`).toBeGreaterThanOrEqual(40);
        expect(palabras, `${donde}: biografía de ${palabras} palabras`).toBeLessThanOrEqual(140);
        if (s.imagen) {
          const img = path.join(dir, 'img', s.imagen);
          expect(fs.existsSync(img), `${donde}: falta la imagen ${s.imagen}`).toBe(true);
          expect(fs.statSync(img).size, `${donde}: imagen demasiado pesada`).toBeLessThan(160 * 1024);
          expect(s.credito, `${donde}: falta el crédito de la imagen`).toBeTruthy();
        }
      }
    });
  }

  test('el santo del día sale en la portada, tiene su tarjeta y va en el WhatsApp', async ({ page }) => {
    test.skip(!fs.existsSync(path.join(dir, '12.json')), 'aún no hay santoral de diciembre');
    const santo = JSON.parse(fs.readFileSync(path.join(dir, '12.json'), 'utf8')).santos['02'];
    const errores = await abrir(page);
    await expect(page.locator('#santoHome .rsanto b')).toHaveText(santo.nombre);
    await page.locator('#santoHome .rsanto').click();
    await expect(page.locator('#rtrack .rcard')).toHaveCount(4);              // 3 lecturas + santo
    await expect(page.locator('#rprog button').nth(3)).toHaveClass(/on/);
    await expect(page.locator('#rtrack .rcard').nth(3).locator('h3')).toHaveText(santo.nombre);
    await page.click('#backBtn');
    expect(decodeURIComponent(await page.getAttribute('#optWa', 'href'))).toContain(`Santo del día: ${santo.nombre}`);
    await todoSeguido(page);
    await expect(page.locator('#viewRead section.santo h3')).toHaveText(santo.nombre);
    expect(errores).toEqual([]);
  });
});

test.describe('Propio de la diócesis de Getafe', () => {
  const fichero = path.join(RAIZ, 'data', 'santoral', 'getafe.json');
  const propio = JSON.parse(fs.readFileSync(fichero, 'utf8'));

  test('getafe.json: fechas válidas, biografía de longitud correcta e imagen si la hay', () => {
    for (const [k, s] of Object.entries(propio.santos)) {
      expect(k, `${k}: la clave debe ser MM-DD`).toMatch(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
      expect(s.nombre, k).toBeTruthy();
      const palabras = String(s.bio).split(/\s+/).length;
      expect(palabras, `${k}: biografía de ${palabras} palabras`).toBeGreaterThanOrEqual(40);
      expect(palabras, `${k}: biografía de ${palabras} palabras`).toBeLessThanOrEqual(140);
      if (s.enlace) expect(s.enlace, k).toMatch(/^https:\/\//);
      if (s.imagen) {
        expect(fs.existsSync(path.join(RAIZ, 'data', 'santoral', 'img', s.imagen)), `${k}: falta la imagen`).toBe(true);
        expect(s.credito, `${k}: falta el crédito de la imagen`).toBeTruthy();
      }
    }
    expect(propio.santos['12-11'].nombre).toBe('Santa Maravillas de Jesús');
  });

  test('una fiesta grande: tarjeta en la portada, la santa por delante y el santo general debajo', async ({ page }) => {
    const general = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'santoral', '12.json'), 'utf8')).santos['02'];
    const datos = { santos: { '12-02': { ...propio.santos['12-11'] } } };          // la traemos al día de las pruebas
    await page.route('**/data/santoral/getafe.json*', r => r.fulfill({ body: JSON.stringify(datos), contentType: 'application/json' }));
    const errores = await abrir(page);
    const tarjeta = page.locator('#familia .recuerdo.dio');
    await expect(tarjeta.locator('b')).toHaveText('Santa Maravillas de Jesús');
    await expect(tarjeta).toContainText('Hoy en nuestra diócesis');
    await expect(tarjeta.locator('.rc-nota')).toContainText('lecturas propias');
    const wa = decodeURIComponent(await tarjeta.locator('a').getAttribute('href'));
    expect(wa).toContain('Hoy celebramos a Santa Maravillas de Jesús, santa de nuestra diócesis de Getafe.');
    await expect(page.locator('#santoHome .rsanto small')).toHaveText('En nuestra diócesis');
    await expect(page.locator('#santoHome .rsanto b')).toHaveText('Santa Maravillas de Jesús');
    await expect(page.locator('#santoHome .rsanto em')).toHaveText(`También hoy: ${general.nombre}`);
    await page.locator('#santoHome .rsanto').click();
    const ficha = page.locator('#rtrack .rcard').last();
    await expect(ficha.locator('h3')).toHaveText('Santa Maravillas de Jesús');
    await expect(ficha.locator('.santo-dio')).toHaveText('Santa de nuestra diócesis de Getafe');
    await expect(ficha.locator('.santo-frase')).toContainText('Lo que Dios quiera');
    await expect(ficha.locator('.santo-tb summary')).toHaveText(`Hoy también se celebra a ${general.nombre}`);
    // Al desplegarlo, la tarjeta crece: el texto del santo general se puede leer entero (no queda cortado)
    await ficha.locator('.santo-tb summary').click();
    await expect.poll(() => page.evaluate(() => { const t = document.querySelector('#rtrack'), c = t.lastElementChild; return t.offsetHeight >= c.offsetHeight - 1; })).toBe(true);
    // Aviso de lecturas propias: en la tarjeta de la portada y al principio de la primera lectura
    await expect(page.locator('#rtrack .rcard').first().locator('.aviso-lect')).toHaveText('En nuestra diócesis, la misa de hoy puede tener lecturas propias de Santa Maravillas de Jesús.');
    await expect(page.locator('#rtrack .aviso-lect')).toHaveCount(1);
    await page.click('#backBtn');
    expect(decodeURIComponent(await page.getAttribute('#optWa', 'href'))).toContain(`Santo del día: Santa Maravillas de Jesús (en nuestra diócesis; también ${general.nombre})`);
    expect(errores).toEqual([]);
  });

  test('un santo diocesano que no es fiesta grande: solo la fila, sin tarjeta', async ({ page }) => {
    const datos = { santos: { '12-02': { ...propio.santos['12-11'], grande: false } } };
    await page.route('**/data/santoral/getafe.json*', r => r.fulfill({ body: JSON.stringify(datos), contentType: 'application/json' }));
    await abrir(page);
    await expect(page.locator('#santoHome .rsanto b')).toHaveText('Santa Maravillas de Jesús');
    await expect(page.locator('#familia .recuerdo.dio')).toHaveCount(0);
    await page.locator('#rindex button').first().click();
    await expect(page.locator('#rtrack .aviso-lect')).toHaveCount(0);           // sin fiesta grande, sin aviso
  });
});

test('un santo sin imagen muestra un círculo con el color litúrgico, nunca un hueco', async ({ page }) => {
  const dir = path.join(RAIZ, 'data', 'santoral');
  test.skip(!fs.existsSync(path.join(dir, '12.json')), 'aún no hay santoral de diciembre');
  const datos = JSON.parse(fs.readFileSync(path.join(dir, '12.json'), 'utf8'));
  delete datos.santos['02'].imagen;
  await page.route('**/data/santoral/12.json*', r => r.fulfill({ body: JSON.stringify(datos), contentType: 'application/json' }));
  await abrir(page);
  await expect(page.locator('#santoHome .rsanto .rsanto-ph')).toBeVisible();
  await expect(page.locator('#santoHome .rsanto img')).toHaveCount(0);
});

test.describe('Aniversarios', () => {
  const DOS_MESES = { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf'), 'Enero_2027.pdf': FIX('prueba-enero.pdf') };

  test('en el aniversario sale la tarjeta de recuerdo con la cruz (sin foto ni año) y WhatsApp', async ({ page }) => {
    await conFechas(page);
    const errores = await abrir(page, { pdfs: DOS_MESES });
    await expect(page.locator('#familia .recuerdo')).toHaveCount(0);           // un día normal, sin recuerdo
    await expect.poll(() => page.evaluate(() => Object.keys(state.months).length)).toBe(2);
    await page.evaluate(() => goDay('2027-01-05'));
    const rc = page.locator('#familia .recuerdo');
    await expect(rc.locator('b')).toHaveText('La abuela Carmen');
    await expect(rc.locator('.rc-fecha')).toHaveText('Nos dejó un 5 de enero');       // sin año
    await expect(rc).not.toContainText('Hace');
    await expect(rc.locator('img')).toHaveCount(0);                              // sin fotos: solo el icono
    await expect(rc.locator('svg.ev-cruz')).toHaveCount(1);
    await expect(rc.locator('.vela')).toHaveCount(0);
    expect(decodeURIComponent(await rc.locator('.rc-wa').getAttribute('href'))).toContain('Hoy recordamos a la abuela Carmen, que nos dejó un 5 de enero');
    expect(decodeURIComponent(await page.getAttribute('#optWa', 'href'))).toContain('Hoy recordamos a la abuela Carmen');
    await todoSeguido(page);
    await expect(page.locator('#viewRead .recuerdo b')).toHaveText('La abuela Carmen');
    expect(errores).toEqual([]);
  });

  test('unos días antes, la portada avisa para encargar una misa', async ({ page }) => {
    await conFechas(page);
    await abrir(page, { hoy: new Date('2026-12-31T10:00:00+01:00') });
    const av = page.locator('#proximos .proximos .rc-aviso');
    await expect(av).toContainText('Dentro de 5 días · Aniversario de la abuela Carmen');
    await expect(av).toContainText('Buen momento para encargar una misa por ella');
    await expect(av.locator('.cal-av img')).toHaveCount(0);
    await expect(av.locator('.cal-av svg.ev-cruz')).toHaveCount(1);
  });

  test('textos bien concordados: masculino (el abuelo Tomás)', async ({ page }) => {
    await conFechas(page);
    await abrir(page);
    const r = await page.evaluate(() => { const a = misEventos().find(x => x.nombre === 'el abuelo Tomás'); return [textoWhatsApp(a), oracion(a), typeof haceAnios]; });
    expect(r[0]).toContain('Hoy recordamos al abuelo Tomás, que nos dejó un 28 de octubre. Recordémoslo en nuestra oración');
    expect(r[1]).toContain('brille para él la luz perpetua');
    expect(r[2]).toBe('undefined');                                             // sin años en ningún sitio
    expect(await page.evaluate(() => [deN('el abuelo Ramón'), aN('el abuelo Tomás'), deN('la abuela Carmen'), aN('la abuela Rosa')]))
      .toEqual(['del abuelo Ramón', 'al abuelo Tomás', 'de la abuela Carmen', 'a la abuela Rosa']);
  });

  test('el calendario marca el aniversario con la cruz', async ({ page }) => {
    await conFechas(page);
    await abrir(page, { pdfs: DOS_MESES });
    await expect.poll(() => page.evaluate(() => Object.keys(state.months).length)).toBe(2);
    await page.click('#moreBtn');
    await page.click('#calNext');
    await expect(page.locator('#calTitle')).toHaveText('Enero 2027');
    await expect(page.locator('.cal-day.rc b')).toHaveText(['5', '14']);   // la abuela Carmen y el abuelo Ramón
    await expect(page.locator('.cal-day.rc .cal-marca-aniv')).toHaveCount(2);
    await expect(page.locator('.cal-day img')).toHaveCount(0);               // sin miniaturas de fotos
  });
});

test.describe('Santos', () => {
  test('el santo se felicita', async ({ page }) => {
    await conFechas(page, [{ id: 's1', tipo: 'santo', nombre: 'Fran', fecha: '12-03', santo: 'San Francisco Javier' }]);
    const errores = await abrir(page);
    const px = page.locator('#proximos .proximos .on-aviso');                    // hoy es 2 dic: mañana, San Francisco Javier
    await expect(px).toContainText('Mañana · Santo de Fran');
    await page.evaluate(() => goDay('2026-12-03'));
    const on = page.locator('#familia .onom');
    await expect(on.locator('b')).toHaveText('Fran');
    await expect(on.locator('.on-santo')).toHaveText('San Francisco Javier');
    await expect(on.locator('img')).toHaveCount(0);
    await expect(on.locator('svg.ev-aureola')).toHaveCount(1);
    expect(decodeURIComponent(await on.locator('.rc-wa').getAttribute('href'))).toContain('¡Feliz santo, Fran! Hoy es San Francisco Javier.');
    expect(decodeURIComponent(await page.getAttribute('#optWa', 'href'))).toContain('Hoy es el santo de Fran');
    await page.click('#moreBtn');
    await expect(page.locator('.cal-day.on .cal-marca-santo')).toHaveCount(1); // 3 dic: aureola (Fran)
    expect(errores).toEqual([]);
  });

  test('la Santísima Trinidad cambia de fecha cada año', async ({ page }) => {
    await abrir(page);
    const f = await page.evaluate(() => [2026, 2027, 2028].map(y => fechaOnom({ movil: 'trinidad' }, y)));
    expect(f).toEqual(['05-31', '05-23', '06-11']);
  });
});

test.describe('Calendario completo y cumpleaños', () => {
  const CUMPLES = [...FECHAS, { id: 'c1', tipo: 'cumple', nombre: 'Lucía', fecha: '12-02' }, { id: 'c2', tipo: 'cumple', nombre: 'Toby', fecha: '12-02', texto: '¡Feliz día, campeón!' },
    { id: 'c3', tipo: 'cumple', nombre: 'Pablo', fecha: '12-04' }, { id: 'c4', tipo: 'cumple', nombre: 'Marta', fecha: '01-05' }];

  test('se puede ir a un mes sin lecturas y ver el santo y los aniversarios de un día', async ({ page }) => {
    await conFechas(page);
    const errores = await abrir(page);                        // solo hay lecturas de diciembre
    await page.click('#moreBtn');
    await page.click('#calNext');
    await expect(page.locator('#calTitle')).toHaveText('Enero 2027');
    await page.click('#calNext');
    await expect(page.locator('#calTitle')).toHaveText('Febrero 2027');      // más allá de los meses cargados
    await page.click('#calPrev');
    await expect(page.locator('.cal-day.nolect')).toHaveCount(31);
    await expect(page.locator('#calEventos')).toContainText('Aniversario de la abuela Carmen');
    await page.locator('.cal-day', { hasText: /^5$/ }).click();
    const dia = page.locator('#calDia');
    await expect(dia.locator('h3').first()).toHaveText('Martes, 5 de enero');
    await expect(dia).toContainText('Aniversario de la abuela Carmen');
    await expect(dia.locator('.cal-av img')).toHaveCount(0);                     // con su icono, sin foto
    await expect(dia.locator('.cal-av svg.ev-cruz')).toHaveCount(1);
    await expect(page.locator('#calEventos img')).toHaveCount(0);
    const santoEnero = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'santoral', '01.json'), 'utf8')).santos['05'].nombre;
    await expect(dia.locator('.santo h3')).toHaveText(santoEnero);
    await expect(dia).toContainText('Las lecturas de este día llegarán');
    expect(errores).toEqual([]);
  });

  for (const esquema of ['light', 'dark']) test(`«Rezar por Ana»: una oración por cada celebración, en modo ${esquema === 'light' ? 'claro' : 'noche'} y con la letra al máximo (A43)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 }); await page.emulateMedia({ colorScheme: esquema });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await conFechas(page, [
      { id: 'r1', tipo: 'cumple', nombre: 'Ana', fecha: '12-02' }, { id: 'r2', tipo: 'santo', nombre: 'Bibiana', fecha: '12-02', santo: 'Santa Bibiana, mártir' },
      { id: 'r3', tipo: 'santo', nombre: 'Pilar', fecha: '12-02', santo: 'Nuestra Señora del Pilar' }, { id: 'r4', tipo: 'boda', nombre: 'Luis y Marta', fecha: '12-02' },
      { id: 'r5', tipo: 'otra', nombre: 'Bautizo de Leo', fecha: '12-02' }, { id: 'r6', tipo: 'aniv', nombre: 'el abuelo', fecha: '12-02' }]);
    const errores = await abrir(page);
    const hoja = page.locator('#rezarPor');
    await expect(page.locator('#familia .recuerdo .ev-rezar')).toHaveCount(0);   // su tarjeta ya es una oración
    if (process.env.CAPTURAS) { await page.locator('#familia .ev-rezar').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.CAPTURAS}/tarjeta-${esquema}.png` }); }
    const casos = [['.cumple', 'Rezar por Ana', 'la vida de Ana. Acompaña cada paso'], ['.onom >> nth=0', 'Rezar por Bibiana', 'Que Santa Bibiana, cuyo nombre lleva,'],
      ['.onom >> nth=1', 'Rezar por Pilar', 'Cuida su vida y acércale siempre a ti.'], ['.celebra.boda', 'Rezar por Luis y Marta', 'el amor de Luis y Marta'], ['.celebra.otra', 'Rezar por este día', 'por este día']];
    for (const [donde, boton, texto] of casos) {
      const b = page.locator('#familia').locator(donde).getByRole('button', { name: boton, exact: true });
      await expect.poll(async () => ((await b.boundingBox()) || { height: 0 }).height).toBeGreaterThanOrEqual(44);   // la portada puede estar repintándose
      await b.click(); await expect(hoja).toContainText(texto); await expect(page.locator('#rezarPorFrase')).toHaveText(await page.locator('#fraseT').evaluate(e => `«${e.textContent}»`));
      if (donde === '.cumple') {
        if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/rezar-${esquema}.png` });
        expect((await new (require('@axe-core/playwright').AxeBuilder)({ page }).include('#rezarPor').analyze()).violations.map(v => v.id + ' ' + v.nodes[0].target)).toEqual([]);
        expect(await hoja.evaluate(e => e.scrollWidth <= e.clientWidth), 'nada se sale por los lados').toBe(true);
      }
      await hoja.getByRole('button', { name: 'Amén' }).click(); await expect(hoja).toBeHidden(); await expect(b).toBeFocused();
    }
    expect(errores).toEqual([]);
  });
  test('cumpleaños: tarjeta para felicitar, aviso previo, calendario y WhatsApp', async ({ page }) => {
    await conFechas(page, CUMPLES);
    const errores = await abrir(page);                        // hoy: 2 de diciembre
    const cu = page.locator('#familia .cumple').first();
    await expect(page.locator('#familia .cumple').nth(1).locator('.cu-texto')).toHaveText('¡Feliz día, campeón!');   // texto propio
    expect(decodeURIComponent(await page.locator('#familia .cumple').nth(1).locator('.rc-wa').getAttribute('href'))).toContain('¡Feliz cumpleaños, Toby! ¡Feliz día, campeón!');
    await expect(cu.locator('b')).toHaveText('Lucía');
    await expect(cu.locator('img')).toHaveCount(0);
    await expect(cu.locator('svg.ev-globos')).toHaveCount(1);
    await expect(cu.locator('.cu-tarta')).toHaveCount(0);
    expect(decodeURIComponent(await cu.locator('.rc-wa').getAttribute('href'))).toContain('¡Feliz cumpleaños, Lucía!');
    await expect(page.locator('#proximos .proximos .cu-aviso')).toContainText('Pasado mañana · Cumpleaños de Pablo');
    // Orden de la portada: lo personal arriba, las lecturas y, al final, los próximos días
    const antes = (a, b) => page.evaluate(([a, b]) => !!(document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & Node.DOCUMENT_POSITION_FOLLOWING), [a, b]);
    expect(await antes('#familia .cumple', '#rindex')).toBe(true);
    expect(await antes('#rindex', '#proximos .proximos')).toBe(true);
    expect(decodeURIComponent(await page.getAttribute('#optWa', 'href'))).toContain('Hoy es el cumpleaños de Lucía');
    await page.click('#moreBtn');
    await expect(page.locator('#calEventos')).toContainText('Cumpleaños de Lucía');
    await expect(page.locator('.cal-day.cu')).toHaveCount(2);   // el 2 (Lucía y Toby) y el 4
    await page.click('#calNext');
    await page.locator('.cal-day', { hasText: /^5$/ }).click();
    await expect(page.locator('#calDia')).toContainText('Cumpleaños de Marta');
    await expect(page.locator('#calDia')).toContainText('Aniversario de la abuela Carmen');
    expect(errores).toEqual([]);
  });
});

test.describe('Compartir', () => {
  test('WhatsApp, PDF de tarjetas y tarjetas sueltas', async ({ page }) => {
    await page.addInitScript(() => {
      window.__compartido = [];
      navigator.canShare = d => !!(d && d.files);
      navigator.share = async d => { window.__compartido.push(d.files.map(f => [f.name, f.type])); };
    });
    const errores = await abrir(page);
    expect(await page.getAttribute('#optWa', 'href')).toMatch(/^https:\/\/api\.whatsapp\.com\/send\?text=.*La%20Palabra%20de%20hoy/);
    await page.click('#shareBtn');
    await expect(page.locator('#savePdf')).toBeEnabled({ timeout: 30_000 });
    await page.click('#savePdf');
    await expect.poll(() => page.evaluate(() => window.__compartido)).toEqual([[['La Palabra de hoy 2026-12-02.pdf', 'application/pdf']]]);
    await page.click('.sh-more summary');
    const alturas = await page.$$eval('#cards img', is => is.map(i => i.offsetHeight));
    expect(alturas.length).toBe(4);                                          // portada + una por lectura
    expect(new Set(alturas).size).toBe(1);                                   // todas con la misma altura
    expect(errores).toEqual([]);
  });
});

test.describe('App instalable', () => {
  test.use({ serviceWorkers: 'allow' });
  test('funciona sin conexión, también leyendo un PDF', async ({ page, context }) => {
    await abrir(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await expect(page.locator('#rindex button').first()).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#rindex button').first()).toBeVisible();
    await page.click('#moreBtn'); await page.click('#ajustesBtn');
    await page.locator('#months summary').click();
    await page.setInputFiles('#months .pick', path.join(__dirname, 'fixtures', 'prueba-enero.pdf'));
    await expect(page.locator('#toast')).toContainText('enero');
  });

  // En lapalabradehoy.org (Cloudflare) «index.html» no es la página: redirige a «/». El icono de la
  // pantalla de inicio debe abrir igual sin conexión (el 20 dic 2026 quedó en «el servidor no responde»).
  test('sin conexión abre también donde index.html redirige, como en Cloudflare', async ({ page, context }) => {
    await context.route(/\/index\.html(\?.*)?$/, r => r.fulfill({ status: 307, headers: { location: '/' } }));
    await abrir(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Justo tras instalar (o actualizar) la copia: la siguiente vez que se abre ya no hay internet
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#rindex button').first()).toBeVisible();
  });

  test('si internet no contesta, abre en unos segundos con la copia guardada', async ({ page, context }) => {
    await abrir(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await expect(page.locator('#rindex button').first()).toBeVisible();
    // A partir de aquí la página nunca contesta (wifi que conecta pero no deja pasar nada)
    await context.route(u => u.pathname === '/', () => {});
    const inicio = Date.now();
    await page.reload({ timeout: 15_000 });
    await expect(page.locator('#rindex button').first()).toBeVisible();
    expect(Date.now() - inicio).toBeLessThan(10_000);
  });

  test('el service worker no intercepta /api/ ni /prueba-google/', () => {
    // Carga sw.js aparte, con un navegador simulado, y mira a qué peticiones responde.
    const vm = require('vm');
    let alPedir;
    const self = { addEventListener: (tipo, f) => { if (tipo === 'fetch') alPedir = f; }, registration: { scope: 'https://lapalabradehoy.org/' } };
    vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8'), { self, location: { origin: 'https://lapalabradehoy.org' }, URL, caches: { open: () => new Promise(() => {}) }, fetch: () => new Promise(() => {}), Response: {}, Request: function () {} });
    const respondió = (url, mode) => { let r = false; alPedir({ request: { method: 'GET', mode, url }, respondWith: () => { r = true; } }); return r; };
    expect(respondió('https://lapalabradehoy.org/prueba-google/', 'navigate')).toBe(false);
    expect(respondió('https://lapalabradehoy.org/api/peticiones', 'cors')).toBe(false);
    expect(respondió('https://lapalabradehoy.org/', 'navigate')).toBe(true);
    expect(respondió('https://lapalabradehoy.org/js/app.js', 'no-cors')).toBe(true);
  });

  // Carga sw.js con un navegador simulado que guarda los avisos mostrados y las ventanas abiertas.
  function swSimulado({ ventanas = [] } = {}) {
    const vm = require('vm');
    const oyentes = {}, mostrados = [], abiertas = [], numeros = [];
    const self = {
      addEventListener: (tipo, f) => { oyentes[tipo] = f; },
      registration: {
        scope: 'https://lapalabradehoy.org/',
        showNotification: (titulo, op) => { mostrados.push({ titulo, ...op }); return Promise.resolve(); },
      },
      clients: {
        matchAll: () => Promise.resolve(ventanas),
        openWindow: url => { abiertas.push(url); return Promise.resolve(null); },
      },
    };
    const navigator = { setAppBadge: n => { numeros.push(n); return Promise.resolve(); } };
    vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8'), { self, navigator, location: { origin: 'https://lapalabradehoy.org' }, URL, caches: { open: () => new Promise(() => {}) }, fetch: () => new Promise(() => {}), Response: {}, Request: function () {} });
    const esperar = f => new Promise(ok => f({ waitUntil: p => p.then(ok, ok) }));
    return {
      mostrados, abiertas, numeros,
      push: datos => esperar(ev => oyentes.push({ ...ev, data: datos === undefined ? null : { json: () => JSON.parse(datos) } })),
      tocar: datosAviso => esperar(ev => oyentes.notificationclick({ ...ev, notification: { data: datosAviso, close() {} } })),
    };
  }

  test('el service worker muestra el aviso con el icono, sin texto de nadie, y pone número al icono', async () => {
    const sw = swSimulado();
    await sw.push(JSON.stringify({ titulo: 'La capilla', cuerpo: 'María pide oración.', destino: 'detalle:7' }));
    expect(sw.mostrados).toHaveLength(1);
    expect(sw.mostrados[0]).toMatchObject({ titulo: 'La capilla', body: 'María pide oración.', icon: 'icons/icon-192.png', data: { destino: 'detalle:7' } });
    expect(sw.numeros.length).toBe(1);
    // Un aviso vacío o roto no se queda sin mostrar (los móviles lo exigen), con un texto genérico
    await sw.push(undefined);
    await sw.push('no es json');
    expect(sw.mostrados.slice(1).map(m => m.body)).toEqual(['Hay novedades en La capilla.', 'Hay novedades en La capilla.']);
    expect(sw.mostrados[2].data.destino).toBe('capilla');
    // Los de una misma petición se juntan; los demás (dos personas que piden entrar) no se pisan
    await sw.push(JSON.stringify({ cuerpo: 'a', destino: 'detalle:7' }));
    await sw.push(JSON.stringify({ cuerpo: 'b', destino: 'admin' }));
    await sw.push(JSON.stringify({ cuerpo: 'c', destino: 'admin' }));
    expect(sw.mostrados[3].tag).toBe(sw.mostrados[0].tag);
    expect(sw.mostrados[4].tag).not.toBe(sw.mostrados[5].tag);
  });

  test('al tocar el aviso se abre la app en su sitio, o se avisa a la que ya está abierta', async () => {
    const sw = swSimulado();
    await sw.tocar({ destino: 'detalle:7' });
    expect(sw.abiertas).toEqual(['https://lapalabradehoy.org/?aviso=detalle%3A7']);
    // Un destino desconocido lleva a la portada de La capilla, nunca a otra web
    await sw.tocar({ destino: 'https://malo.example' });
    expect(sw.abiertas[1]).toBe('https://lapalabradehoy.org/?aviso=capilla');
    const mensajes = [];
    const abierta = { url: 'https://lapalabradehoy.org/', focus: () => Promise.resolve(), postMessage: m => mensajes.push(m) };
    const sw2 = swSimulado({ ventanas: [abierta] });
    await sw2.tocar({ destino: 'para-ti' });
    expect(sw2.abiertas).toEqual([]);
    expect(mensajes).toEqual([{ tipo: 'aviso', destino: 'para-ti' }]);
  });

  test('la página de privacidad está publicada aparte y el service worker no la toca', () => {
    const vm = require('vm');
    let alPedir;
    const self = { addEventListener: (tipo, f) => { if (tipo === 'fetch') alPedir = f; }, registration: { scope: 'https://lapalabradehoy.org/' } };
    vm.runInNewContext(fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8'), { self, location: { origin: 'https://lapalabradehoy.org' }, URL, caches: { open: () => new Promise(() => {}) }, fetch: () => new Promise(() => {}), Response: {}, Request: function () {} });
    let r = false; alPedir({ request: { method: 'GET', mode: 'navigate', url: 'https://lapalabradehoy.org/privacidad/' }, respondWith: () => { r = true; } });
    expect(r).toBe(false);
    const pag = fs.readFileSync(path.join(RAIZ, 'privacidad', 'index.html'), 'utf8');
    expect(pag).toContain('Privacidad en La capilla');
    expect(pag).toContain('GoatCounter cuenta de forma anónima');
    expect(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8')).toContain('GoatCounter cuenta de forma anónima');
    expect(fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'publicar.yml'), 'utf8').match(/data privacidad( _headers)? _site/g)).toHaveLength(1);
  });

  test('la privacidad dice lo mismo en la app y en la página pública, también lo de Rosarios, bajas y avisos', () => {
    const apartados = f => { const h = fs.readFileSync(path.join(RAIZ, f), 'utf8'); return h.slice(h.indexOf('<h3>Quién es el responsable'), h.indexOf('</p>', h.indexOf('<h3>Menores</h3>'))); };
    const app = apartados('index.html');
    expect(app).toBe(apartados('privacidad/index.html'));
    for (const frase of ['quienes pueden verlo ven también el nombre de quienes se unen', 'si sois pocos, alguien podría imaginar que es tuya',
      'Solo queda un aviso para Juan con tu nombre y la fecha de la baja, que se borra cuando lo ve o, como mucho, a los 30 días.',
      'Apple, Google, Mozilla o Microsoft', 'Solo se cuenta, de forma anónima, qué partes se usan.']) expect(app).toContain(frase);
    expect(app).not.toContain('no envía datos a ningún sitio');
  });

  test('la página de privacidad pasa la revisión de accesibilidad', async ({ page }) => {
    const { AxeBuilder } = require('@axe-core/playwright');
    await page.goto('/privacidad/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacidad en La capilla');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map(v => v.id)).toEqual([]);
  });

  test('ningún código ni fuente se carga de otros servidores salvo Google al entrar en La capilla', () => {
    const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
    expect(html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    expect(html).toContain('vendor/fuentes/fuentes.css');
    for (const f of fs.readdirSync(path.join(RAIZ, 'js'))) expect(fs.readFileSync(path.join(RAIZ, 'js', f), 'utf8'), f).not.toContain('cdnjs');
    const sw = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
    expect(sw).not.toMatch(/fonts\.(googleapis|gstatic)/);
    expect(sw).toContain("'vendor/fuentes/fuentes.css'");
  });

  test('las fuentes propias cargan (Fraunces, Inter y la firma)', async ({ page }) => {
    const fuera = [];
    page.on('request', r => { if (!r.url().startsWith('http://localhost') && !r.url().startsWith('http://127.0.0.1')) fuera.push(r.url()); });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const ok = await page.evaluate(async () => {
      await Promise.all(['16px Fraunces', 'italic 16px Fraunces', '16px Inter', '16px "Pinyon Script"'].map(f => document.fonts.load(f)));
      return ['16px Fraunces', 'italic 16px Fraunces', '16px Inter', '16px "Pinyon Script"'].map(f => document.fonts.check(f));
    });
    expect(ok).toEqual([true, true, true, true]);
    expect(fuera.filter(u => /fonts\.g/.test(u))).toEqual([]);
  });

  test('las cabeceras de seguridad están en _headers y se publican en Cloudflare', () => {
    const h = fs.readFileSync(path.join(RAIZ, '_headers'), 'utf8');
    for (const c of ['Strict-Transport-Security: max-age=31536000', 'X-Content-Type-Options: nosniff', "frame-ancestors 'none'", 'Referrer-Policy:', 'Permissions-Policy:', "Content-Security-Policy: default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client;"]) expect(h).toContain(c);
    expect(fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'publicar.yml'), 'utf8')).toMatch(/privacidad _headers _site\//);
  });

  test('con la política de contenido completa, los recorridos no tienen bloqueos', async ({ page }) => {
    const h = fs.readFileSync(path.join(RAIZ, '_headers'), 'utf8');
    const csp = h.match(/Content-Security-Policy: (.+)/)[1].trim();
    await page.route('**/*', async route => {
      const r = await route.fetch();
      const cab = { ...r.headers() };
      if ((cab['content-type'] || '').includes('text/html')) cab['content-security-policy'] = csp;
      await route.fulfill({ response: r, headers: cab });
    });
    const fallos = [];
    page.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) fallos.push(m.text()); });
    await abrir(page);   // lee el PDF con pdf.js y su worker
    await page.locator('#rindex button').first().click();
    await page.waitForTimeout(500);
    expect(fallos).toEqual([]);
    // Y lo ajeno se bloquea de verdad: ni un script de fuera ni uno escrito dentro de la página
    const ajeno = await page.evaluate(() => new Promise(ok => {
      const d = document.createElement('script'); d.textContent = 'window.__dentro = 1'; document.head.append(d);
      const f = document.createElement('script'); f.src = 'https://ejemplo.invalid/x.js'; f.onerror = () => ok({ dentro: window.__dentro }); document.head.append(f);
    }));
    expect(ajeno.dentro).toBeUndefined();
    await expect.poll(() => fallos.length).toBeGreaterThanOrEqual(2); fallos.length = 0;
    await page.goto('/privacidad/');
    expect(fallos).toEqual([]);
    await page.unrouteAll({ behavior: 'ignoreErrors' });   // una imagen a medias no debe tirar las demás pruebas
  });

  test('en la web ya no hay fechas ni fotos de la familia (la web es pública)', () => {
    expect(fs.existsSync(path.join(RAIZ, 'data', 'familia'))).toBe(false);
  });

  test('los números de versión coinciden y todo el código está en la lista del service worker', () => {
    const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
    const version = sw.match(/const VERSION = 'v(\d+)'/)[1];
    const marcas = [...html.matchAll(/(?:href|src)="((?:css|js)\/[\w-]+\.(?:css|js))\?v=(\d+)"/g)];
    expect(marcas.length).toBeGreaterThan(0);
    for (const [, fichero, v] of marcas) expect(v, `${fichero} lleva ?v=${v}`).toBe(version);
    for (const f of fs.readdirSync(path.join(RAIZ, 'js'))) {
      expect(html, `index.html carga js/${f}`).toContain(`js/${f}?v=`);
      expect(sw, `sw.js guarda js/${f}`).toContain(`'${f.replace('.js', '')}'`);
    }
  });
});

test.describe('Publicación', () => {
  test('solo se publica lo que pasó por una pull request, o el PDF de cada mes; las meditaciones, solo aprobadas', async () => {
    const { sinRevisar } = await import(require('url').pathToFileURL(path.join(RAIZ, 'scripts', 'revisar-origen.mjs')).href);
    const c = (revisado, ...ficheros) => ({ revisado, ficheros }), mal = x => sinRevisar([x]).length;
    expect(mal(c(true, 'js/orar.js', 'sw.js'))).toBe(0);
    for (const f of ['data/pdf/Febrero_2027.pdf']) expect(mal(c(false, f)), f).toBe(0);
    for (const f of ['js/orar.js', 'index.html', '.github/workflows/publicar.yml', 'data/santoral/03.json', 'data/pdf/x.js', 'data/pdf/../../js/a_2027.pdf', 'data/meditaciones/2027-02.json', 'data/meditaciones/2027-02.json.js']) expect(mal(c(false, f)), f).toBe(1);
    expect(mal(c(false, 'data/pdf/Febrero_2027.pdf', 'js/orar.js'))).toBe(1);   // mezclado, tampoco
    expect(mal(c(false))).toBe(1);
    // Lo que se quedó bloqueado sigue bloqueando la publicación siguiente, hasta que una pull request lo quita o lo corrige
    const colada = c(false, 'data/meditaciones/2027-02.json');
    expect(sinRevisar([c(true, 'js/orar.js'), colada])).toEqual([colada]);
    expect(sinRevisar([c(true, 'data/meditaciones/2027-02.json'), colada])).toEqual([colada]);   // tocarlo no basta
    expect(sinRevisar([{ ...colada, deshechos: ['data/meditaciones/2027-02.json'] }])).toEqual([]);
    const { deshechos } = await import(require('url').pathToFileURL(path.join(RAIZ, 'scripts', 'revisar-origen.mjs')).href);
    const F = 'data/meditaciones/2027-02.json', dos = [{ sha: 'pr', revisado: true, ficheros: [F] }, { sha: 'mal', revisado: false, ficheros: [F] }];
    const en = x => sha => ({ 'mal^1': '', base: '', mal: 'todo el mes', pr: x })[sha];
    expect(deshechos(dos, 1, 'base', en('todo el mes, con una línea corregida'))).toEqual([]);
    expect(deshechos(dos, 1, 'base', en(''))).toEqual([F]);
    const { ultimaPublicada } = await import(require('url').pathToFileURL(path.join(RAIZ, 'scripts', 'revisar-origen.mjs')).href);
    const responde = runs => async url => { expect(url).toContain('branch=main&status=success'); return { ok: true, json: async () => ({ workflow_runs: runs }) }; };
    expect(await ultimaPublicada('a/b', 't', responde([{ head_sha: 'a'.repeat(40) }]))).toBe('a'.repeat(40));
    await expect(ultimaPublicada('a/b', 't', responde([]))).rejects.toThrow(/no se publica/i);
    await expect(ultimaPublicada('a/b', 't', async () => ({ ok: false, status: 500 }))).rejects.toThrow(/no se publica/i);
    for (const f of fs.readdirSync(path.join(RAIZ, 'data', 'pdf')).filter(f => f.endsWith('.pdf'))) expect(mal(c(false, 'data/pdf/' + f)), f).toBe(0);
    const yml = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'publicar.yml'), 'utf8');
    expect(yml).toContain('parte: [1, 2]'); expect(yml).toContain('--shard=${{ matrix.parte }}/2');   // las dos mitades: ninguna prueba se queda sin pasar
    expect(yml).toContain('actions: read');
    expect(yml).toContain('node scripts/revisar-origen.mjs'); expect(yml).toContain('needs: [origen, pruebas]');
  });

  test('la publicación prueba el servidor y aplica las migraciones antes de desplegar', () => {
    const yml = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'publicar.yml'), 'utf8');
    expect(yml).toContain('npm run test:worker');
    const migrar = yml.indexOf('d1 migrations apply DB --remote'), desplegar = yml.lastIndexOf('deploy');
    expect(migrar).toBeGreaterThan(-1);
    expect(migrar).toBeLessThan(desplegar);
  });
});

test.describe('Estilo y accesibilidad', () => {
  test('modo noche: automático, siempre claro o siempre noche, y se recuerda', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn'); await page.click('#ajustesBtn');
    await page.click('[data-noche="si"]');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(27, 21, 17)');   // ámbar oscuro
    await page.reload(); await page.locator('#rindex button').first().waitFor();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.click('#moreBtn'); await page.click('#ajustesBtn'); await page.click('[data-noche="auto"]');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
  });

  test('los avisos se cierran al tocarlos', async ({ page }) => {
    await abrir(page);
    await page.evaluate(() => msg('Prueba de aviso'));
    await expect(page.locator('#toast')).toHaveClass(/on/);
    await page.click('#toast');
    await expect(page.locator('#toast')).not.toHaveClass(/on/);
  });

  test('sin fallos graves de accesibilidad (axe), de día y de noche', async ({ page }) => {
    const { AxeBuilder } = require('@axe-core/playwright');
    await abrir(page);
    for (const tema of ['light', 'dark']) {
      await page.evaluate(t => { document.documentElement.dataset.theme = t; }, tema);
      await page.waitForTimeout(700);   // fin de la transición de color
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('.luz').analyze();
      const graves = r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${tema}: ${v.id} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
      expect(graves).toEqual([]);
    }
  });
});

test.describe('Orar', () => {
  const DOMINGO = new Date('2026-12-06T10:00:00+01:00');

  // Quien está enfermo creía que solo podía pedir por otro (Tormento; A143, Juan, 31 dic 2026)
  test('al elegir «Salud» se dice que también puedes pedir por ti', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await page.locator('#orarHome .orar-min').nth(0).click();
    await page.click('#ovSig');
    await page.locator('.ov-chips button', { hasText: 'Salud' }).click();
    await expect(page.locator('.ov-pregunta')).toHaveText('¿Por quién pides? También puedes ser tú.');
    await expect(page.getByLabel('Salud')).toHaveAccessibleDescription('¿Por quién pides? También puedes ser tú.');
    await page.locator('.ov-chips button', { hasText: 'Familia' }).click();
    await expect(page.locator('.ov-pregunta').last()).toHaveText('¿Por quién pides?');   // las demás no cambian
    // y la oración vale para quien está enfermo y para quien cuida (A144)
    expect(await page.evaluate(() => PETICION.salud)).toBe('Señor, te pongo delante esta salud que me preocupa. Danos fuerza y alivio, y acompáñanos, también a quienes cuidan.');
  });

  test('recorrido completo: tiempo, lo que llevas, meditación, rezo por y tu palabra de hoy', async ({ page }) => {
    const errores = await abrir(page, { hoy: DOMINGO });
    await expect(page.locator('#orarHome .orar-min')).toHaveCount(3);
    await expect(page.locator('#orarHome .orar-sem')).toHaveCount(0);                // sin recuento de días: nada de rachas (auditoría de finalidad, 22 dic)
    await page.locator('#orarHome .orar-min').nth(1).click();                        // 5 minutos
    await expect(page.locator('#orar')).toBeVisible();
    await expect(page.locator('#ovC .ov-big')).toHaveText('En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.');
    await page.click('#ovSig');
    await page.locator('.ov-chips button', { hasText: 'Salud' }).click();
    await expect(page.locator('.ov-chips button', { hasText: 'Salud' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByLabel('Salud').fill('la operación de mi madre');                  // concretar, opcional
    await page.locator('.ov-chips button', { hasText: 'Dar gracias' }).click();
    await page.getByLabel('Dar gracias').fill('el nacimiento de mi sobrina');
    await page.click('#ovSig');
    await expect(page.locator('.ov-ev')).toContainText('Preparad el camino del Señor');
    await page.click('#ovSig');
    await expect(page.locator('.ov-med')).toHaveCount(3);                             // 5 min: tres párrafos
    await expect(page.locator('.ov-ia')).toBeVisible();                               // se dice que hay IA
    // Lo que llevas, al final de «Meditar» (decisión de Juan, 25 dic): la pantalla del silencio queda limpia
    await expect(page.locator('.ov-tema')).toHaveCount(2);
    await expect(page.locator('.ov-tema').first()).toContainText('Lo que llevas · Salud');
    await expect(page.locator('.ov-tema').first()).toContainText('la operación de mi madre');
    await expect(page.locator('.ov-tema').nth(1)).toContainText('Lo que llevas · Dar gracias');
    await page.click('#ovSig');
    await expect(page.locator('.ov-tema')).toHaveCount(0);
    await page.click('#ovSig');
    await expect(page.locator('.ov-peticion').first()).toContainText('Salud · la operación de mi madre');   // lo que llevas, en «Rezo por»
    await expect(page.locator('.ov-peticion').first()).toContainText('Danos fuerza y alivio, y acompáñanos, también a quienes cuidan.');
    await expect(page.locator('.ov-peticion').nth(1)).toContainText('Dar gracias · el nacimiento de mi sobrina');
    await page.fill('.ov-add input', 'el trabajo de Luis'); await page.click('.ov-add button');
    await expect(page.locator('.ov-lista li')).toHaveCount(1);
    await page.click('#ovSig');
    await expect(page.locator('.ov-amen')).toContainText('Amén');
    await expect(page.locator('.ov-prim')).toHaveText('Volver a mi día, en paz');
    await page.click('.ov-prim');
    await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#palT')).toHaveText('Tu palabra de hoy');
    await expect(page.locator('#palPreg')).toHaveText('¿Qué piedra puedes quitar hoy del camino?');
    await expect(page.locator('#orarHome .orar-sem')).toHaveCount(0);                // rezar no suma días ni puntos
    // Lo personal se queda solo en el móvil, y se recuerda
    await page.reload(); await page.locator('#rindex button').first().waitFor();
    await expect(page.locator('#palT')).toHaveText('Tu palabra de hoy');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-rezo')))).toEqual([{ n: 'el trabajo de Luis', m: '' }]);
    // Si se vuelve a orar el mismo día, sigue elegido, para no tener que volver a escribirlo
    await page.locator('#orarHome .orar-min-s').first().click(); await page.click('#ovSig');
    await expect(page.locator('.ov-chips button', { hasText: 'Salud' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Salud')).toHaveValue('la operación de mi madre');
    expect(errores).toEqual([]);
  });

  test('por la noche se recuerda lo que pusiste en sus manos por la mañana', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-06': { min: 5, temas: ['salud', 'gracias'], det: { salud: 'la operación de mi madre' } } }));
    });
    await abrir(page, { hoy: new Date('2026-12-06T22:00:00+01:00') });
    await page.click('#orarHome .orar-go'); await page.click('#ovSig');
    await expect(page.locator('.ov-recuerda li > span')).toHaveText(['Salud · la operación de mi madre', 'Dar gracias']);
  });

  test('A− y A+ también dentro de la oración, y el texto crece', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await page.locator('#orarHome .orar-min').first().click();
    const alto = () => page.locator('#ovC .ov-big').evaluate(e => e.getBoundingClientRect().height);
    const antes = await alto();
    await page.click('#ovFsUp'); await page.click('#ovFsUp');
    expect(await alto()).toBeGreaterThan(antes);
    expect(await page.evaluate(() => localStorage.getItem('pl-fs'))).toBe('23');          // el mismo ajuste que en las lecturas
  });

  // La línea del final de la meditación y la página que la explica (T84, A131)
  test('«Cómo usamos la inteligencia artificial»: se abre al meditar, y al volver la oración sigue donde estaba', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    const errores = await abrir(page, { hoy: new Date('2026-12-06T10:00:00+01:00') });
    await page.locator('#orarHome .orar-min').nth(1).click();
    await page.click('#ovSig'); await page.click('#ovAlt'); await page.click('#ovSig');
    const linea = page.getByRole('button', { name: 'Hecho con ayuda de inteligencia artificial. Saber más' });
    await expect(linea).toHaveCount(1); expect((await linea.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await linea.evaluate(b => b === b.parentNode.lastElementChild)).toBe(true);   // al final, detrás del texto
    const pagina = page.locator('#usoIA'), meditar = async () => { await expect(pagina).toBeHidden(); await expect(page.locator('#ovPaso')).toHaveText('Para meditar'); await expect(linea).toBeFocused(); };
    await linea.click(); await expect(pagina).toBeVisible(); await expect(page.locator('#usoIAT')).toBeFocused();
    expect((await new (require('@axe-core/playwright').AxeBuilder)({ page }).include('#usoIA').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(v => v.id)).toEqual([]);
    expect(await pagina.evaluate(d => d.scrollWidth - d.clientWidth)).toBe(0);
    const y = await page.evaluate(() => document.querySelector('#ovC').scrollTop);
    await page.click('#usoIAVolver'); await meditar(); await page.waitForTimeout(650); expect(await page.evaluate(() => document.querySelector('#ovC').scrollTop)).toBe(y);
    // Un toque doble al volver no sale de la oración ni pasa de pantalla (Versiono)
    for (const [s, k] of [['#usoIAX', 0.5], ['#usoIAVolver', 0.9]]) {
      await linea.click(); await page.locator(s).scrollIntoViewIfNeeded(); const b = await page.locator(s).boundingBox(), x = b.x + b.width * k, y = b.y + b.height / 2;
      await page.mouse.click(x, y); await page.waitForTimeout(120); await page.mouse.click(x, y); await page.waitForTimeout(700);
      await expect(pagina).toBeHidden(); await expect(page.locator('#orar')).toBeVisible(); await expect(page.locator('#ovPaso')).toHaveText('Para meditar');
    }
    await linea.click(); await page.evaluate(() => { document.querySelector('#usoIA').scrollTop = 600; }); await expect(page.locator('#usoIAX')).toBeInViewport({ ratio: 1 });   // la flecha, siempre a la vista
    await page.click('#usoIAX'); await meditar(); await page.waitForTimeout(650);
    await linea.click(); await expect(pagina).toBeVisible(); await page.goBack(); await meditar();   // «atrás» cierra solo la página
    await linea.click(); await expect(pagina).toBeVisible(); await page.keyboard.press('Escape'); await meditar();
    await page.click('#ovSig'); await expect(page.locator('#ovPaso')).not.toHaveText('Para meditar');   // y se puede seguir
    expect(errores).toEqual([]);
  });

  test('«Cómo usamos la inteligencia artificial», también en «Mi perfil»; al volver, el foco sigue allí', async ({ page }) => {
    await abrir(page); await page.click('#moreBtn'); await page.click('#perfilBtn');
    for (const volver of [() => page.click('#usoIAX'), () => page.goBack()]) {
      await page.click('#verUsoIA'); await expect(page.locator('#usoIA')).toBeVisible();
      await expect(page.locator('#usoIA a')).toHaveAttribute('href', /^https:\/\/www\.vatican\.va\/.*magnifica-humanitas/);
      await volver(); await expect(page.locator('#usoIA')).toBeHidden(); await expect(page.locator('#perfil')).toBeVisible(); await expect(page.locator('#verUsoIA')).toBeFocused(); await page.waitForTimeout(650);
    }
  });

  // El Evangelio primero y orar sin meditación (T84, A140)
  const CON_MED = { hoy: DOMINGO, pdfs: { 'Diciembre_2026.pdf': fs.readFileSync(path.join(RAIZ, 'data/pdf/Diciembre_2026.pdf')) } };
  const aLaPalabra = async (page, cual) => { await page.locator('#orarHome .orar-min').nth(cual).click(); await page.click('#ovSig'); await page.click('#ovAlt'); await expect(page.locator('#ovPaso')).toHaveText('La Palabra'); };
  const enlace = (page, nombre) => page.locator('.ov-nav').getByRole('button', { name: nombre, exact: true });

  test('un día sin meditación preparada se reza sin ella, y «atrás» sale de la oración', async ({ page }) => {
    await abrir(page);                                                                // 2 de diciembre: sin meditación preparada
    await aLaPalabra(page, 0);                                                        // 2 minutos, «Nada en especial»
    await expect(page.locator('.ov-ev')).not.toBeEmpty(); await expect(page.locator('.ov-evangelio')).toBeVisible();
    await expect(page.locator('#ovAlt')).toBeHidden(); await expect(page.locator('#ovSig')).toHaveText('Seguir');   // no hay nada que elegir
    await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('En silencio'); await expect(page.locator('#ovC')).toContainText('¿Qué me dice este Evangelio?');
    await expect(page.locator('.ov-med, .ov-ia')).toHaveCount(0);
    await page.goBack();
    await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#home')).toBeVisible();
  });

  test('el Evangelio sale entero en 5 y 10 minutos, con la frase arriba; en 2, solo la frase', async ({ page }) => {
    await abrir(page, CON_MED);
    for (const [cual, entero] of [[0, false], [1, true], [2, true]]) {
      await aLaPalabra(page, cual);
      await expect(page.locator('.ov-ev')).toContainText('Preparad el camino del Señor'); await expect(enlace(page, 'Sin meditación')).toBeVisible();
      await expect(page.locator('.ov-evangelio')).toHaveCount(entero ? 1 : 0); await expect(page.locator('.ov-leer')).toHaveCount(entero ? 0 : 1);
      if (entero) await expect(page.locator('.ov-evangelio mark').first()).toBeAttached();
      await page.evaluate(() => { cerrarOrar(); localStorage.removeItem('pl-a-medias'); }); await expect(page.locator('#orar')).toBeHidden();
      await page.reload(); await page.locator('#orarHome .orar-min').first().waitFor();
    }
  });

  test('«Sin meditación»: en 2 minutos abre antes el Evangelio, y nada de la IA hasta volver a la portada', async ({ page }) => {
    const errores = await abrir(page, CON_MED);
    await page.locator('#orarHome .orar-min').first().click(); await page.click('#ovSig');
    await page.locator('.ov-chips button', { hasText: 'Salud' }).click(); await page.getByLabel('Salud').fill('Mi hermana');
    await page.locator('.ov-chips button', { hasText: 'Dar gracias' }).click(); await page.click('#ovSig');
    await enlace(page, 'Sin meditación').click();
    await expect(page.locator('#ovPaso')).toHaveText('La Palabra'); await expect(page.locator('.ov-evangelio')).toBeVisible(); await expect(enlace(page, 'Con meditación')).toBeVisible();
    await page.click('#ovSig'); await expect(page.locator('#ovC')).toContainText('¿Qué me dice este Evangelio? ¿Qué le digo yo al Señor?');
    await page.click('#ovSig');
    await expect(page.locator('.ov-rogamos')).toHaveText(['Te damos gracias, Señor.', 'Te rogamos, óyenos.']);   // dar gracias no es pedir
    await expect(page.locator('.ov-peticion').nth(1)).toHaveText('Salud · Mi hermana');
    await page.click('#ovSig'); await expect(page.locator('.ov-amen')).toContainText('Padre nuestro, que estás en el cielo');
    await page.locator('#ovC').getByRole('button', { name: /esta palabra/i }).click();
    expect(await page.evaluate(() => { const g = guardadas()[0]; return [g.texto, g.pregunta, g.oracion]; })).toEqual([[], '', '']);
    await page.click('#ovSig'); await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#palHecho')).toBeVisible(); await expect(page.locator('#palPreg')).toBeHidden();
    expect(errores).toEqual([]);
  });

  test('«Sin meditación» se recuerda al salir y seguir, y se puede cambiar de idea', async ({ page }) => {
    await abrir(page, CON_MED); await aLaPalabra(page, 1);
    await enlace(page, 'Sin meditación').click(); await expect(page.locator('#ovPaso')).toHaveText('En silencio');
    await page.click('#ovX'); await expect(page.locator('#orar')).toBeHidden();
    await page.locator('#orarHome .orar-min').nth(1).click(); await expect(page.locator('#ovC')).toContainText('La dejaste en «En silencio».');
    await page.getByRole('button', { name: 'Seguir desde ahí' }).click(); await expect(page.locator('#ovC')).toContainText('¿Qué me dice este Evangelio?');
    await page.click('#ovAtras'); await expect(page.locator('.ov-ev')).toBeVisible();
    await enlace(page, 'Con meditación').click(); await expect(page.locator('#ovPaso')).toHaveText('Para meditar'); await expect(page.locator('.ov-ia')).toBeVisible();
    // Con «Sin meditación» en Ajustes, lo elegido en la oración manda, también en la portada
    await page.evaluate(() => localStorage.setItem('pl-orar-solo', 'true')); await page.click('#ovX'); await expect(page.locator('#orar')).toBeHidden();
    await page.locator('#orarHome .orar-min').nth(1).click(); await page.getByRole('button', { name: 'Seguir desde ahí' }).click(); await expect(page.locator('#ovPaso')).toHaveText('Para meditar');
    for (let k = 0; k < 3; k++) await page.click('#ovSig');
    await page.locator('.ov-prim').click(); await expect(page.locator('#palPreg')).toBeVisible();
  });

  test('elegir «Sin meditación», en la oración o en Ajustes, no se cuenta: se envía lo mismo', async ({ browser }) => {
    const rezar = async modo => {   // una visita nueva cada vez; se mira la red, no solo «contar»
      const c = await browser.newContext({ serviceWorkers: 'block' }), page = await c.newPage(), enviados = [], otros = [];
      page.on('request', r => { const u = new URL(r.url()); if (/solo|meditaci/i.test(u.search) || (r.method() !== 'GET' && !u.host.endsWith('goatcounter.com'))) otros.push(r.url()); });
      await page.route('https://lapalabrs.goatcounter.com/**', r => { enviados.push(new URL(r.request().url()).searchParams.get('p')); r.fulfill({ status: 204, body: '' }); });
      await page.addInitScript(() => localStorage.setItem('pl-uso-prueba', '1')); await abrir(page, CON_MED);
      if (modo === 'ajustes') { await page.click('#moreBtn'); await page.click('#ajustesBtn'); await page.locator('#ajustes').getByRole('button', { name: 'Sin meditación' }).click(); await page.click('#navToday'); }
      await aLaPalabra(page, 1); await page.click(modo === 'enlace' ? '#ovAlt' : '#ovSig');
      for (let k = 0; k < (modo === 'con' ? 3 : 2); k++) await page.click('#ovSig');
      await expect(page.locator('.ov-amen')).toContainText(modo === 'con' ? 'Amén' : 'Padre nuestro'); await page.getByRole('button', { name: 'Volver a mi día, en paz' }).click();
      await expect.poll(() => enviados.at(-1)).toBe('orar-terminada'); await page.waitForTimeout(300); await c.close(); return [enviados, otros];
    };
    const con = await rezar('con'); expect(con).toEqual([['/navegador', 'orar-5', 'orar-terminada'], []]);
    expect(await rezar('enlace')).toEqual(con); expect(await rezar('ajustes')).toEqual(con);
  });

  test('«Sin meditación» en Ajustes se queda puesto, y va y vuelve en la copia de seguridad', async ({ page, browser }) => {
    await abrir(page, CON_MED); await page.click('#moreBtn'); await page.click('#ajustesBtn');
    const boton = p => p.locator('#ajustes').getByRole('button', { name: 'Sin meditación' }); await boton(page).click(); await expect(boton(page)).toHaveAttribute('aria-pressed', 'true');
    await page.reload(); await page.locator('#orarHome button').first().waitFor(); await aLaPalabra(page, 1); await expect(page.locator('#ovSig')).toHaveText('Seguir');
    for (let k = 0; k < 3; k++) await page.click('#ovSig'); await page.getByRole('button', { name: 'Volver a mi día, en paz' }).click();
    await page.click('#moreBtn'); await page.click('#perfilBtn');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#copiaGuardar')]), ruta = await descarga.path();
    const c = await browser.newContext(), p2 = await c.newPage(); await abrir(p2, CON_MED); await p2.click('#moreBtn'); await p2.click('#perfilBtn');   // otro móvil
    p2.once('dialog', d => d.accept()); await p2.setInputFiles('#copiaFile', ruta); await expect(p2.locator('#toast')).toContainText('Copia recuperada');
    await p2.waitForLoadState('load'); await p2.locator('#orarHome button').first().waitFor();
    expect(await p2.evaluate(() => [soloEvangelio(), diasOrados()['2026-12-06'].solo])).toEqual([true, true]); await expect(p2.locator('#palPreg')).toBeHidden(); await c.close();
  });

  for (const tema of ['light', 'dark']) test(`Orar sin meditación, accesible a 320 px con la letra al máximo (${tema})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 }); await page.emulateMedia({ colorScheme: tema }); await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await abrir(page, CON_MED);
    const mirar = async d => { await page.waitForTimeout(900); expect((await new (require('@axe-core/playwright').AxeBuilder)({ page }).include(d).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map(v => v.id + ' ' + v.nodes[0].target)).toEqual([]); };
    await page.click('#moreBtn'); await page.click('#ajustesBtn'); await mirar('#ajustes'); await page.click('#navToday');
    await aLaPalabra(page, 1); await mirar('#orar');
    const a = await page.locator('#ovAlt').boundingBox(), s = await page.locator('#ovSig').boundingBox();
    expect(a.height).toBeGreaterThanOrEqual(44); expect(s.x).toBeGreaterThanOrEqual(a.x + a.width); expect(s.x + s.width).toBeLessThanOrEqual(320);
    await page.click('#ovAlt'); for (let k = 0; k < 2; k++) { await mirar('#orar'); await page.click('#ovSig'); }
    await mirar('#orar'); await expect(page.locator('#ovSig')).toBeInViewport({ ratio: 1 });   // cómo terminar, siempre a la vista
  });

  test('un doble toque en «Nada en especial» no se salta la Palabra, ni en «Sin meditación» devuelve la meditación', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await abrir(page, CON_MED);
    const doble = async () => { const b = await page.locator('#ovAlt').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.click(x, y); await page.waitForTimeout(100); await page.mouse.click(x, y); await page.waitForTimeout(700); };
    for (const cual of [1, 2, 0]) {   // 5, 10 y 2 minutos
      await page.locator('#orarHome .orar-min').nth(cual).click(); await page.click('#ovSig'); await page.waitForTimeout(700); await doble();
      await expect(page.locator('#ovPaso')).toHaveText('La Palabra'); expect(await page.evaluate(() => orar.solo)).toBe(false); await expect(enlace(page, 'Sin meditación')).toBeEnabled();
      if (cual === 0) { await doble(); await expect(page.locator('#ovPaso')).toHaveText('La Palabra'); expect(await page.evaluate(() => orar.solo)).toBe(true); await expect(page.locator('.ov-evangelio')).toBeVisible(); }
      await page.evaluate(() => { cerrarOrar(); localStorage.removeItem('pl-a-medias'); }); await expect(page.locator('#orar')).toBeHidden(); await page.reload(); await page.locator('#orarHome .orar-min').first().waitFor();
    }
  });

  test('al elegir en la oración se dice que es solo esta vez, y la pregunta de la mañana no se borra', async ({ page }) => {
    await abrir(page, CON_MED); await aLaPalabra(page, 0); await page.click('#ovSig');
    await expect(page.locator('.ov-med')).toHaveCount(1);                              // en 2 minutos, un solo párrafo
    for (let k = 0; k < 3; k++) await page.click('#ovSig'); await page.getByRole('button', { name: 'Volver a mi día, en paz' }).click(); await expect(page.locator('#palPreg')).toBeVisible();
    await page.locator('#orarHome .orar-min, #orarHome .orar-min-s').first().click(); await page.click('#ovSig'); await page.click('#ovAlt');
    await enlace(page, 'Sin meditación').click(); await expect(page.locator('#ovC')).toContainText('Sin meditación, solo esta vez.');
    await enlace(page, 'Con meditación').click(); await expect(page.locator('#ovC')).toContainText('Con meditación, como siempre.');
    await page.click('#ovAtras'); await expect(page.locator('#ovC')).not.toContainText('como siempre');
    await enlace(page, 'Sin meditación').click(); await page.click('#ovSig');   // el Evangelio ya estaba abierto: va al silencio
    await page.click('#ovSig'); await page.getByRole('button', { name: 'Volver a mi día, en paz' }).click();
    await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('#palPreg')).toBeVisible();
  });

  test('si la meditación no llega, se dice y se vuelve a pedir la próxima vez', async ({ page }) => {
    let corta = true; await page.route('**/data/meditaciones/**', r => corta ? r.abort() : r.continue());
    await abrir(page, CON_MED); await aLaPalabra(page, 1);
    await expect(page.locator('#ovC')).toContainText('No se ha podido cargar la meditación. Puedes orar con la Palabra.'); await expect(page.locator('.ov-evangelio')).toBeVisible();
    corta = false; await page.evaluate(() => { cerrarOrar(); localStorage.removeItem('pl-a-medias'); }); await expect(page.locator('#orar')).toBeHidden();
    await aLaPalabra(page, 1); await expect(page.locator('#ovC')).not.toContainText('No se ha podido'); await expect(enlace(page, 'Sin meditación')).toBeVisible();
  });

  test('con la red lenta se empieza a orar enseguida, y tocar otra vez no la abre dos veces', async ({ page }) => {
    let soltar; const espera = new Promise(ok => { soltar = ok; });
    await page.route('**/data/meditaciones/**', async r => { await espera; await r.continue().catch(() => {}); });
    await page.addInitScript(() => localStorage.setItem('pl-a-medias', JSON.stringify({ dia: '2026-12-06', orar: { iso: '2026-12-06', min: 5, p: 'meditar', seg: 60 } })));
    await abrir(page, CON_MED); const antes = await page.evaluate(() => history.length), t0 = Date.now();
    await page.locator('#orarHome .orar-min').nth(1).click(); await page.locator('#orarHome .orar-min').nth(1).click({ timeout: 1000 }).catch(() => {});
    await expect(page.locator('#orar')).toBeVisible({ timeout: 4000 }); expect(Date.now() - t0).toBeLessThan(4000); expect(await page.evaluate(() => history.length)).toBe(antes + 1);
    await page.getByRole('button', { name: 'Seguir desde ahí' }).click();              // lo dejó en «Para meditar», que hoy no llega
    await expect(page.locator('#ovPaso')).toHaveText('La Palabra'); await expect(page.locator('#ovC')).toContainText('No se ha podido cargar la meditación.');
    soltar(); await expect.poll(() => page.evaluate(() => !!orar.meds['2026-12'])).toBe(true);
    await page.click('#ovX'); await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('#home')).toBeVisible();
  });

  test('con la red lenta, si se toca otra cosa la oración no se abre encima', async ({ page }) => {
    await page.route('**/data/meditaciones/**', () => {}); await abrir(page, CON_MED);
    const cinco = page.locator('#orarHome .orar-min').nth(1);
    await cinco.click(); await expect(page.locator('#orarHome')).toHaveClass(/abriendo/); await page.click('.orar-rosario'); await page.waitForTimeout(1800);
    await expect(page.locator('#orar')).toBeVisible(); expect(await page.evaluate(() => !!orar.rosario)).toBe(true); await page.evaluate(() => cerrarOrar()); await expect(page.locator('#orar')).toBeHidden();
    await cinco.click(); await page.click('#navCapilla'); await page.waitForTimeout(1800); await expect(page.locator('#orar')).toBeHidden(); await page.click('#navToday');
    await cinco.click(); await page.locator('#orarHome .orar-min').nth(2).click(); await expect(page.locator('#orar')).toBeVisible({ timeout: 4000 });   // manda lo último: 10 minutos
    expect(await page.evaluate(() => orar.min)).toBe(10); await expect(page.locator('#orarHome')).not.toHaveClass(/abriendo/);
  });

  test('con la red lenta sirve la meditación guardada en el móvil, y una cortada se vuelve a pedir', async ({ page }) => {
    const buena = fs.readFileSync(path.join(RAIZ, 'data/meditaciones/2026-12.json'), 'utf8'); let modo = 'cortada';
    await page.route('**/data/meditaciones/**', r => modo === 'cortada' ? r.fulfill({ status: 200, contentType: 'application/json', body: buena.slice(0, 500) }) : modo === 'lenta' ? undefined : r.continue());
    await abrir(page, CON_MED); await aLaPalabra(page, 1); await expect(page.locator('#ovC')).toContainText('No se ha podido cargar la meditación.');
    await page.evaluate(async t => { cerrarOrar(); localStorage.removeItem('pl-a-medias'); await (await caches.open('prueba')).put('data/meditaciones/2026-12.json', new Response(t)); }, buena); modo = 'lenta';
    await expect(page.locator('#orar')).toBeHidden(); await aLaPalabra(page, 1);
    await expect(enlace(page, 'Sin meditación')).toBeVisible(); await expect(page.locator('#ovC')).not.toContainText('No se ha podido');
  });

  test('por la noche, con «Sin meditación» en Ajustes, se cierra el día igual', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pl-orar-solo', 'true')); const errores = await abrir(page, { ...CON_MED, hoy: new Date('2026-12-06T22:00:00+01:00') });
    await page.click('#orarHome .orar-go'); await page.click('#ovSig'); await expect(page.locator('.ov-preg')).toHaveText('¿Dónde has visto hoy a Dios?');
    await page.click('#ovSig'); await page.click('#ovAlt'); await expect(page.locator('#ovC')).toContainText('A tus manos, Señor'); expect(errores).toEqual([]);
  });

  test('al cambiar de paso muy deprisa, la frase no sale cortada por arriba', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 }); await page.addInitScript(() => localStorage.setItem('pl-fs', '26')); await abrir(page, CON_MED);
    await page.locator('#orarHome .orar-min').nth(1).click(); await page.click('#ovSig');
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1100);   // la pantalla ya quieta
    // «Seguir» se toca con la pantalla aún moviéndose hacia la línea del tema elegido
    const mientras = await page.evaluate(async () => {
      const c = document.querySelector('#ovC'), antes = c.scrollTop, cuadro = () => new Promise(requestAnimationFrame);
      [...document.querySelectorAll('.ov-chips button')].find(b => b.textContent === 'Salud').click();
      for (let k = 0; k < 240 && c.scrollTop === antes; k++) await cuadro();
      const movia = c.scrollTop !== antes; document.querySelector('#ovSig').click();
      const vistos = []; for (let k = 0; k < 40; k++) { await cuadro(); await cuadro(); vistos.push(c.scrollTop); }
      return { movia, max: Math.max(...vistos.slice(1)), fin: c.scrollTop };
    });
    await expect(page.locator('#ovPaso')).toHaveText('La Palabra'); expect(mientras).toEqual({ movia: true, max: 0, fin: 0 });
  });

  // Volver arriba no puede deshacer lo que baje otra cosa, como un lector de pantalla, ni frenar el dedo (versión 166)
  test('al llegar a un paso se puede bajar enseguida', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 }); await page.addInitScript(() => localStorage.setItem('pl-fs', '26')); await abrir(page, CON_MED);
    await page.locator('#orarHome .orar-min').nth(1).click();
    const baja = toca => page.evaluate(async toca => {
      const espera = ms => new Promise(r => setTimeout(r, ms)), c = document.querySelector('#ovC');
      if (toca) llevaMov = performance.now();   // como si el paso anterior aún se moviera
      paso(orar.pasos.indexOf('palabra')); await espera(60);
      if (toca) document.dispatchEvent(new PointerEvent('pointerdown'));
      c.scrollTo({ top: 120, behavior: 'instant' }); await espera(400); return c.scrollTop;
    }, toca);
    expect(await baja(false)).toBe(120); expect(await baja(true)).toBe(120);
  });

  test('por la noche, «Cerrar el día»', async ({ page }) => {
    await abrir(page, { hoy: new Date('2026-12-06T22:00:00+01:00') });
    await expect(page.locator('#orarHome h2')).toHaveText('Cerrar el día · 2 min');
    await page.click('#orarHome .orar-go');
    await expect(page.locator('#ovC')).toContainText('Ha terminado el día. Estás en presencia de Dios.');
    await expect(page.locator('#ovC p').last()).toHaveText('En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.');
    await page.click('#ovSig');
    await expect(page.locator('.ov-preg')).toHaveText('¿Qué piedra del camino quieres dejar esta noche en manos de Dios?');
    await page.click('#ovSig');
    await expect(page.locator('.ov-preg')).toHaveText(PERDON.titulo);
    await page.click('#ovAlt'); await page.click('.ov-prim');
    await expect(page.locator('#orarHome')).toContainText('Buenas noches');
    // La noche suma: tras cerrar el día siguen los minutos
    await expect(page.locator('#orarHome [aria-label^="Orar "]')).toHaveCount(3);
  });

  /* Pedir perdón, dentro de «Cerrar el día». Textos aprobados por el párroco: si una prueba falla por una palabra, se corrige la app. */
  const NOCHE = new Date('2026-12-06T22:30:00+01:00');
  const PERDON = {
    titulo: '¿Hay algo de hoy por lo que quieras pedir perdón?',
    texto: 'Díselo a Dios con tus palabras. No hace falta escribirlo.',
    oracion: 'Señor Jesús, Hijo de Dios, ten compasión de mí, que soy pecador.',
    misericordia: 'Dios es rico en misericordia y sale a tu encuentro. Si algo te pesa de verdad, te espera en el sacramento de la Reconciliación.',
  };
  const BUENAS_NOCHES = 'En tus manos, Señor, pongo este día y a los que quiero. Dame una noche tranquila. Amén.';
  const misericordia = page => page.locator('#ovC').getByText(PERDON.misericordia, { exact: true });
  async function hastaPerdon(page) {
    const errores = await abrir(page, { hoy: NOCHE });
    await page.click('#orarHome .orar-go'); await page.click('#ovSig'); await page.click('#ovSig');
    await expect(page.locator('#ovC h2')).toHaveText(PERDON.titulo);
    return errores;
  }

  test('de día, al empezar a orar no salen los textos de la noche', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await page.locator('#orarHome .orar-min').first().click();
    await expect(page.locator('#ovC')).toContainText('Ven, Espíritu Santo. Abre mi corazón a tu Palabra.');
    await expect(page.locator('#ovC')).not.toContainText('Ha terminado el día');
  });

  test('pedir perdón: tras 30 segundos de silencio aparece la misericordia, y «Seguir» lleva a buenas noches', async ({ page }) => {
    const errores = await hastaPerdon(page);
    await expect(page.locator('#ovC').getByText(PERDON.texto, { exact: true })).toBeVisible();
    await expect(page.locator('#ovC').getByText(PERDON.oracion, { exact: true })).toBeVisible();
    await expect(page.locator('#ovC .ov-aro')).toBeVisible();
    await page.clock.setFixedTime(new Date(+NOCHE + 28_000)); await page.waitForTimeout(600);
    await expect(misericordia(page)).toBeHidden();                                    // aún en silencio
    await page.clock.setFixedTime(new Date(+NOCHE + 31_000));
    await expect(misericordia(page)).toBeVisible();
    await page.click('#ovSig');                                                       // un solo toque: el texto ya se ha visto
    await expect(page.locator('.ov-amen')).toHaveText(BUENAS_NOCHES);
    expect(errores).toEqual([]);
  });

  test('pedir perdón: «Seguir» antes de tiempo muestra primero la misericordia; con otro toque, buenas noches', async ({ page }) => {
    await hastaPerdon(page);
    await page.click('#ovSig');
    await expect(misericordia(page)).toBeVisible();
    await expect(page.locator('#ovC h2')).toHaveText(PERDON.titulo);
    await page.click('#ovSig');
    await expect(page.locator('.ov-amen')).toHaveText(BUENAS_NOCHES);
  });

  test('pedir perdón: «Hoy no» va directo a buenas noches; y al volver atrás el paso empieza de nuevo', async ({ page }) => {
    await hastaPerdon(page);
    await page.click('#ovSig'); await page.click('#ovAtras'); await page.click('#ovSig');
    await expect(misericordia(page)).toBeHidden();
    await expect(page.locator('#ovAlt')).toHaveText('Hoy no');
    await page.click('#ovAlt');
    await expect(page.locator('.ov-amen')).toHaveText(BUENAS_NOCHES);
    await expect(page.locator('#ovAlt')).toBeHidden();
  });

  test('pedir perdón: sin campos ni listas, y no se guarda, cuenta ni envía nada, tampoco si se salta', async ({ page, context }) => {
    const guardadoEn = p => p.evaluate(async () => JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort(), document.cookie, (await indexedDB.databases()).map(d => d.name).sort()]));
    const recorrer = async (p, saltar) => {
      await p.addInitScript(() => { window.__contado = []; });
      await hastaPerdon(p);
      await p.evaluate(() => { const c = contar; contar = a => { window.__contado.push(a); return c(a); }; });
      await expect(p.locator('#ovC').locator('input, textarea, select, ul, ol, [contenteditable]')).toHaveCount(0);
      const antes = await guardadoEn(p), pedidas = [];
      p.on('request', r => pedidas.push(r.url()));
      if (!saltar) { await p.click('#ovSig'); await expect(misericordia(p)).toBeVisible(); expect(await guardadoEn(p)).toBe(antes); }
      await expect(p.locator('#ovC')).not.toContainText(/perdonad[oa]/i);
      await p.click(saltar ? '#ovAlt' : '#ovSig');
      await expect(p.locator('.ov-amen')).toHaveText(BUENAS_NOCHES);
      expect(pedidas).toEqual([]);
      expect(await p.evaluate(() => window.__contado)).toEqual([]);
      return p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    };
    const hecho = await recorrer(page, false);
    await page.evaluate(() => localStorage.clear());
    const p2 = await context.newPage();
    expect(await recorrer(p2, true)).toBe(hecho);                                     // en el móvil no se distingue si se ha saltado
  });

  test('pedir perdón con lector de pantalla: el foco va al título y la misericordia se anuncia sin mover el foco', async ({ page }) => {
    await hastaPerdon(page);
    await expect(page.locator('#ovC h2')).toBeFocused();
    await expect(page.locator('#ovLive')).toContainText(PERDON.titulo);
    await expect(page.locator('#ovC')).not.toMatchAriaSnapshot(`- paragraph: ${PERDON.misericordia}`);   // antes de tiempo tampoco se lee
    await page.locator('#ovSig').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('#ovLive')).toHaveText(PERDON.misericordia);
    await expect(page.locator('#ovC')).toMatchAriaSnapshot(`- paragraph: ${PERDON.misericordia}`);
    await expect(page.locator('#ovSig')).toBeFocused();
    await expect(page.getByRole('button', { name: 'Hoy no', exact: true })).toBeVisible();
  });

  for (const esquema of ['light', 'dark']) {
    test(`pedir perdón a 360 px con la letra al máximo cumple WCAG 2.2 AA (${esquema === 'dark' ? 'noche' : 'claro'})`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' });
      await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
      await hastaPerdon(page);
      await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
      const revisar = async () => {
        expect(await page.evaluate(async () => (await axe.run('#orar', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(', ')))).toEqual([]);
        expect(await page.evaluate(() => { const c = document.querySelector('#ovC'); return Math.max(c.scrollWidth - c.clientWidth, document.documentElement.scrollWidth - innerWidth); })).toBeLessThanOrEqual(0);
        for (const b of ['#ovSig', '#ovAlt', '#ovAtras', '#ovX']) {
          const r = await page.locator(b).boundingBox();
          expect(Math.min(r.width, r.height), b).toBeGreaterThanOrEqual(44);
          expect(r.x >= 0 && r.x + r.width <= 360 && r.y + r.height <= 740, b).toBe(true);
        }
      };
      await revisar();
      await page.click('#ovSig');
      await expect(misericordia(page)).toBeVisible();
      await expect.poll(() => misericordia(page).evaluate(e => Math.round(e.getBoundingClientRect().bottom - document.querySelector('#ovC').getBoundingClientRect().bottom))).toBeLessThanOrEqual(0);   // se ve entera sin buscarla
      await revisar();
    });
  }

  test('de noche también se puede orar 2, 5 o 10 minutos; a las 21:30 aún es de día', async ({ page }) => {
    await abrir(page, { hoy: new Date('2026-12-06T22:30:00+01:00') });
    await expect(page.locator('#orarHome .orar-go')).toHaveText('Cerrar el día');
    await expect(page.locator('#orarHome [aria-label="Orar 5 minutos"]')).toBeVisible();
    await page.click('#orarHome [aria-label="Orar 5 minutos"]');
    await expect(page.locator('#orar')).toBeVisible();
    const p2 = await page.context().newPage();
    await abrir(p2, { hoy: new Date('2026-12-06T21:30:00+01:00') });
    await expect(p2.locator('#orarHome .orar-go')).toHaveCount(0);
    await expect(p2.locator('#orarHome h2')).toHaveText('Orar');
  });

  test('Santo Rosario: misterios del día, cuentas, ofrecimientos y Salve', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('pl-rezo')) {
        localStorage.setItem('pl-orar-temas', JSON.stringify(['salud']));
        localStorage.setItem('pl-orar-temas-dia', JSON.stringify('2026-12-06'));
        localStorage.setItem('pl-orar-detalle', JSON.stringify({ salud: 'la operación de mi madre' }));
        localStorage.setItem('pl-rezo', JSON.stringify([{ n: 'Luis', m: '' }]));
      }
    });
    const errores = await abrir(page, { hoy: DOMINGO });
    await expect(page.locator('.orar-rosario')).toContainText('Misterios gloriosos');      // domingo: gloriosos
    await page.click('.orar-rosario');
    await expect(page.locator('.ov-tema')).toContainText('Salud · la operación de mi madre');
    await page.locator('.rs-tipos button', { hasText: 'Dolorosos' }).click();               // se pueden elegir otros
    await expect(page.locator('.ov-preg')).toHaveText('Misterios dolorosos');
    await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Primer misterio doloroso');
    await expect(page.locator('.rs-ev')).toContainText('No se haga mi voluntad, sino la tuya');
    await expect(page.locator('.rs-ofr')).toHaveText('Lo ofreces por Salud · la operación de mi madre');
    await expect(page.locator('.rs-peticion')).toHaveCount(0);                                 // ya lleva una intención: sin la petición fija
    await expect(page.locator('.rs-tap b')).toHaveText('Padrenuestro');
    await page.click('.rs-tap'); await page.click('.rs-tap');
    await expect(page.locator('.rs-tap b')).toHaveText('Avemaría 2 de 10');
    await page.click('#ovAlt');                                                              // deshacer un toque de más
    await expect(page.locator('.rs-tap b')).toHaveText('Avemaría 1 de 10');
    for (let k = 0; k < 10; k++) await page.click('.rs-tap');
    await expect(page.locator('.rs-tap b')).toHaveText('Gloria');
    await expect(page.locator('.rs-texto')).toContainText('María, Madre de gracia, Madre de piedad, amor y misericordia, defiéndenos de nuestros enemigos y ampáranos ahora y en la hora de nuestra muerte. Amén.');   // las palabras que eligió Juan (30 dic)
    await expect(page.locator('.rs-texto')).toContainText('especialmente a las más necesitadas de tu Divina Misericordia. Amén.', { useInnerText: false });
    await page.click('.rs-tap');
    await expect(page.locator('.rs-tap')).toBeDisabled();
    await expect(page.locator('#ovSig')).toHaveText('Siguiente misterio');
    await page.click('#ovSig');
    await expect(page.locator('.rs-ofr')).toHaveText('Lo ofreces por Luis');                 // el segundo misterio, por la segunda intención
    await page.click('#ovSig');
    await expect(page.locator('.rs-peticion')).toContainText('Por los que rezamos este Rosario');   // el tercero, sin intención: petición
    await page.click('#ovAtras');
    for (let k = 0; k < 3; k++) await page.click('#ovSig');                                  // «Saltar» hasta el quinto misterio
    await expect(page.locator('#ovPaso')).toHaveText('Quinto misterio doloroso');
    for (let k = 0; k < 12; k++) await page.click('.rs-tap');
    // El final, siempre en el mismo orden (T129): letanías, intenciones del Papa, Salve y despedida
    await expect(page.locator('#ovSig')).toHaveText('Letanías'); await expect(page.locator('#ovAlt')).toHaveText('Deshacer');
    await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Letanías');
    await expect(page.locator('#ovSig')).toHaveText('Intenciones del Papa'); await expect(page.locator('#ovAlt')).toHaveText('Terminar aquí');
    const let_ = await page.locator('.rs-let li').allTextContents();
    expect(let_.indexOf('Madre de Emaús')).toBe(let_.indexOf('Madre de la esperanza') + 1);
    await expect(page.locator('.rs-salve')).toHaveText('Te pedimos, Señor, nos concedas a nosotros, tus siervos, gozar de perpetua salud de alma y cuerpo, y, por la gloriosa intercesión de la bienaventurada siempre Virgen María, seamos librados de las tristezas presentes y gocemos de la eterna alegría. Por Jesucristo, nuestro Señor. Amén.');   // la que eligió Juan (31 dic)
    await page.click('#ovSig');
    await expect(page.locator('#ovC h2')).toHaveText('Por las intenciones del Papa');
    await expect(page.locator('#ovSig')).toHaveText('Salve'); await expect(page.locator('#ovAlt')).toHaveText('Terminar aquí');
    await page.click('#ovSig');
    await expect(page.locator('.rs-salve')).toContainText('Dios te salve, Reina y Madre de misericordia');
    await expect(page.locator('#ovAlt')).toBeHidden(); await expect(page.locator('#ovSig')).toHaveText('Terminar');                              // siempre a la vista (T85)
    await page.getByRole('button', { name: 'Terminar' }).click();
    await page.getByRole('button', { name: 'Volver a Hoy' }).click();                        // la despedida, siempre (A38)
    await expect(page.locator('.orar-rosario')).toContainText('Rezado hoy');
    await expect(page.locator('#orarHome .orar-sem')).toHaveCount(0);                // rezar no suma días ni puntos
    expect(errores).toEqual([]);
  });

  test('Rosario: el orden es fijo aunque antes se eligiera la Salve, deshacer devuelve las cuentas y con prisa cuenta como rezado', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pl-rosario-final', '"salve"'));     // lo que quedó guardado en versiones anteriores
    const errores = await abrir(page, { hoy: DOMINGO });
    await page.click('.orar-rosario');
    for (let k = 0; k < 5; k++) await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Quinto misterio glorioso');
    for (let k = 0; k < 12; k++) await page.click('.rs-tap');
    await expect(page.locator('#ovSig')).toHaveText('Letanías');
    await page.click('#ovAlt');                                                              // «Deshacer», en su sitio de siempre
    await expect(page.locator('.rs-tap b')).toHaveText('Gloria');
    await expect(page.locator('#ovSig')).toHaveText('Saltar');
    await page.click('.rs-tap');
    await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Letanías');
    await page.click('#ovX');                                                                // salir con prisa: ya cuenta como rezado
    await expect(page.locator('.orar-rosario')).toContainText('Rezado hoy');
    // Con «Saltar» y sin tocar cuentas también se llega a las letanías
    await page.click('.orar-rosario');
    for (let k = 0; k < 6; k++) await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Letanías');
    expect(errores).toEqual([]);
  });

  test('Rosario: con la última cuenta del quinto misterio ya cuenta como rezado, aunque se salga', async ({ page }) => {
    const errores = await abrir(page, { hoy: DOMINGO });
    await page.click('.orar-rosario');
    for (let k = 0; k < 5; k++) await page.click('#ovSig');
    for (let k = 0; k < 12; k++) await page.click('.rs-tap');
    await page.click('#ovX');
    await expect(page.locator('.orar-rosario')).toContainText('Rezado hoy');
    expect(errores).toEqual([]);
  });

  test('Rosario: con la letra al máximo en un móvil pequeño, las cuentas se ven sin bajar, y al terminar hay despedida (A38)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    const errores = await abrir(page, { hoy: DOMINGO });
    await page.click('.orar-rosario'); await expect(page.locator('#rsZona')).toBeHidden(); await page.click('#ovSig');
    const caja = await page.locator('.rs-tap').boundingBox(), nav = await page.locator('.ov-nav').boundingBox(), texto = await page.locator('#ovC').boundingBox();
    expect(caja.y + caja.height).toBeLessThanOrEqual(nav.y + 1); expect(nav.y + nav.height).toBeLessThanOrEqual(641);
    expect(texto.height).toBeGreaterThan(200);   // y queda sitio para leer el misterio
    await page.waitForTimeout(1200);   // fin de la aparición: el contraste se mide con el texto ya visible
    expect((await new (require('@axe-core/playwright').AxeBuilder)({ page }).include('#orar').analyze()).violations.map(v => v.id + ' ' + v.nodes[0].target)).toEqual([]);
    for (let k = 0; k < 5; k++) await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Letanías'); await expect(page.locator('#rsZona')).toBeHidden();
    // «Terminar aquí» y lo que sigue, a la vista sin bajar (T129)
    for (const n of ['#ovAlt', '#ovSig']) { await expect(page.locator(n)).toBeInViewport({ ratio: 1 }); expect((await page.locator(n).boundingBox()).height).toBeGreaterThanOrEqual(44); }
    expect((await page.locator('#ovAlt').boundingBox()).width).toBeLessThan(160);              // solo responde donde se ve: no hay vuelta atrás
    await page.getByRole('button', { name: 'Terminar aquí' }).click();
    await expect(page.locator('.rs-fin')).toContainText('Tu Rosario está rezado'); await expect(page.locator('.rs-fin')).toContainText('María lo lleva a su Hijo. Quédate en paz.');
    await page.getByRole('button', { name: 'Volver a Hoy' }).click();
    await expect(page.locator('#orar')).toBeHidden(); expect(errores).toEqual([]);
  });

  // ---------- T85 y T129: las intenciones del Papa, dentro del Rosario, entre las letanías y la Salve (Juan, 31 dic 2026) ----------
  const CRUZ = 'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.';
  const hastaElFinal = async page => { await page.click('.orar-rosario'); for (let k = 0; k < 6; k++) await page.click('#ovSig'); };
  const aLoDelPapa = async page => { await hastaElFinal(page); await page.click('#ovSig'); await expect(page.locator('.rs-papa-int')).toBeVisible(); };

  test('T129: por las intenciones del Papa se reza después de las letanías, y la despedida ya no lo ofrece', async ({ page }) => {
    const errores = await abrir(page, { hoy: DOMINGO });
    await hastaElFinal(page);
    await page.evaluate(() => { orar.iso = '2027-01-05'; });
    const puntos = await page.locator('#ovDots i').count();
    await page.click('#ovSig');
    await expect(page.locator('.rs-papa-int')).toHaveText('En enero, el Papa nos invita a rezar para que descubramos la fuerza de la oración.');
    await expect(page.locator('#ovC h3')).toHaveText(['Padrenuestro', 'Avemaría', 'Gloria']);
    await expect(page.locator('#ovAtras')).toBeHidden(); await expect(page.locator('#ovDots i')).toHaveCount(puntos);
    await page.click('#ovSig'); await expect(page.locator('#ovPaso')).toHaveText('Salve');
    await page.click('#ovSig');
    const fin = page.locator('.rs-fin');
    await expect(fin.locator('p').first()).toHaveText(CRUZ + 'Se hace la señal de la cruz');
    await expect(fin).toContainText('María lo lleva a su Hijo. Quédate en paz.'); await expect(fin).not.toContainText('Papa');
    await page.getByRole('button', { name: 'Volver a Hoy' }).click();
    await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('.orar-rosario')).toContainText('Rezado hoy');
    expect(errores).toEqual([]);
  });

  test('T129: se puede terminar desde las letanías o desde lo del Papa, y la señal de la cruz sale una sola vez', async ({ page }) => {
    const errores = await abrir(page, { hoy: DOMINGO });
    for (const llegar of [hastaElFinal, aLoDelPapa, async p => { await aLoDelPapa(p); await p.click('#ovSig'); }]) {
      await llegar(page);
      await expect(page.locator('#ovC')).not.toContainText(CRUZ);
      await page.getByRole('button', { name: 'Terminar' }).click();
      await expect(page.locator('.rs-fin')).toContainText('Tu Rosario está rezado');
      expect((await page.locator('#ovC').textContent()).split(CRUZ).length).toBe(2);
      await page.getByRole('button', { name: 'Volver a Hoy' }).click(); await expect(page.locator('#orar')).toBeHidden();
    }
    expect(errores).toEqual([]);
  });

  test('T129: un toque doble no se salta ninguna oración ni la despedida', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await page.click('.orar-rosario'); for (let k = 0; k < 5; k++) await page.click('#ovSig');
    const doble = async () => { const b = await page.locator('#ovSig').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.mouse.click(x, y); await page.waitForTimeout(150); await page.mouse.click(x, y); await page.waitForTimeout(800); };
    await doble(); await expect(page.locator('#ovPaso')).toHaveText('Letanías');
    await doble(); await expect(page.locator('.rs-papa-int')).toBeVisible();
    await doble(); await expect(page.locator('#ovPaso')).toHaveText('Salve');
    await doble(); await expect(page.locator('.rs-fin')).toBeVisible();
  });

  test('T85: salir con la X o con «atrás» cierra del todo y el Rosario queda rezado', async ({ page }) => {
    const errores = await abrir(page, { hoy: DOMINGO });
    for (const salir of [() => page.click('#ovX'), () => page.goBack()]) {
      await aLoDelPapa(page);
      await salir();
      await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('.orar-rosario')).toContainText('Rezado hoy');
    }
    expect(errores).toEqual([]);
  });

  test('T85: la frase de cada mes, el año sin lista y el Rosario que pasa de medianoche', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    const r = await page.evaluate(() => ({ meses: INTENCIONES_PAPA[2027].length, bien: INTENCIONES_PAPA[2027].every(x => /^(por|para que) .*[^.]$/.test(x)),
      dic: intencionPapa('2027-12-31'), sin: intencionPapa('2026-12-31') }));
    expect(r).toEqual({ meses: 12, bien: true, dic: 'En diciembre, el Papa nos invita a rezar por la vocación cristiana de la familia.', sin: 'Rezamos por las intenciones que el Papa confía a la Iglesia.' });
    await hastaElFinal(page);
    await page.evaluate(() => { orar.iso = '2027-01-31'; });                                  // se empezó el 31 de enero: sigue siendo la de enero
    await page.click('#ovSig');
    await expect(page.locator('.rs-papa-int')).toContainText('En enero,');
  });

  test('T129: letra al máximo y 360 px: los botones se ven enteros en todo el final, y pasa accesibilidad', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    const errores = await abrir(page, { hoy: DOMINGO });
    const revisar = async (...botones) => { await page.waitForTimeout(1200);
      for (const n of botones) { const b = page.getByRole('button', { name: n, exact: true }); await expect(b).toBeInViewport({ ratio: 1 }); expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44); }
      expect((await new (require('@axe-core/playwright').AxeBuilder)({ page }).include('#orar').analyze()).violations.map(v => v.id + ' ' + v.nodes[0].target)).toEqual([]);
      expect(await page.locator('#ovC').evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true); };
    await hastaElFinal(page); await page.evaluate(() => { orar.iso = '2027-06-05'; }); await revisar('Terminar aquí', 'Intenciones del Papa');
    await page.click('#ovSig'); await revisar('Terminar aquí', 'Salve');
    await page.click('#ovSig'); await revisar('Terminar');
    await page.click('#ovSig'); await revisar('Volver a Hoy');
    expect(errores).toEqual([]);
  });

  test('«A solas con Él» se abre desde Hoy, sin estar en La capilla, y al salir el foco vuelve (A38)', async ({ page }) => {
    const errores = await abrir(page, { hoy: DOMINGO });
    await page.locator('.orar-solas').focus(); await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: '¿Cómo llegas hoy?' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('.orar-solas')).toBeFocused();
    expect(errores).toEqual([]);
  });

  test('el lunes tocan los misterios gozosos, y el jueves los luminosos', async ({ page }) => {
    await abrir(page, { hoy: new Date('2026-12-07T10:00:00+01:00') });
    await expect(page.locator('.orar-rosario')).toContainText('Misterios gozosos');
    const p2 = await page.context().newPage();
    await abrir(p2, { hoy: new Date('2026-12-10T10:00:00+01:00') });
    await expect(p2.locator('.orar-rosario')).toContainText('Misterios luminosos');
  });

  // Las meditaciones se publican sin revisión humana: esta prueba es la salvaguarda de que están completas
  const dirM = path.join(RAIZ, 'data', 'meditaciones');
  const ficheros = fs.existsSync(dirM) ? fs.readdirSync(dirM).filter(f => /^\d{4}-\d{2}\.json$/.test(f)) : [];
  const palabras = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;
  for (const f of ficheros) {
    test(`meditaciones de ${f}: completas y con la longitud adecuada`, () => {
      const datos = JSON.parse(fs.readFileSync(path.join(dirM, f), 'utf8'));
      expect(datos.mes).toBe(f.slice(0, 7));
      for (const [dia, m] of Object.entries(datos.dias)) {
        const d = `${f} ${dia}`;
        expect(dia.startsWith(datos.mes), d).toBe(true);
        expect(palabras(m.frase), `${d}: frase`).toBeGreaterThanOrEqual(2);
        expect(palabras(m.frase), `${d}: frase`).toBeLessThanOrEqual(25);
        expect(m.cita, `${d}: cita`).toMatch(/\d/);
        expect(m.meditacion, `${d}: cinco párrafos`).toHaveLength(5);
        m.meditacion.forEach((p, i) => { expect(palabras(p), `${d}: párrafo ${i + 1}`).toBeGreaterThanOrEqual(12); expect(palabras(p), `${d}: párrafo ${i + 1}`).toBeLessThanOrEqual(90); });
        expect(m.pregunta, `${d}: pregunta`).toMatch(/^¿.+\?$/);
        expect(m.noche, `${d}: pregunta de la noche`).toMatch(/^¿.+\?$/);
        // Desde febrero de 2027, la pregunta de la noche no se contesta con sí o no: suena a examen (Juan, 29 dic 2026, A95)
        if (datos.mes >= '2027-02') expect(m.noche, `${d}: la pregunta de la noche no suena a examen`).not.toMatch(/^¿((te|le|lo|la|se|os|nos) )?(has|ha|han)(?=\s)/i);
        expect(Object.keys(m.temas).sort(), `${d}: temas`).toEqual(['amigos', 'decision', 'duelo', 'estudios', 'familia', 'gracias', 'preocupa', 'salud', 'trabajo']);
        for (const [k, t] of Object.entries(m.temas)) { expect(palabras(t), `${d}: ${k}`).toBeGreaterThanOrEqual(12); expect(palabras(t), `${d}: ${k}`).toBeLessThanOrEqual(80); }
        expect(m.oracion, `${d}: oración`).toMatch(/Amén\.?$/);
      }
    });
  }
});

// Novenas, parte 1 (24 dic): la novena del calendario rezada a solas desde Hoy.
test.describe('Novenas: rezarla a solas', () => {
  // Los textos de San José hacen de relleno para la novena de Navidad (16–24 dic), que tiene lecturas en la app.
  const SJ = { ...JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'novenas', 'san-jose.json'), 'utf8')), id: 'navidad', nombre: 'Novena de Navidad' };
  const textos = (page, revisado) => page.route('**/data/novenas/navidad.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...SJ, revisado }) }));
  const revisada = page => textos(page, true);
  const dia = d => new Date(`2026-12-${15 + d}T10:00:00+01:00`);
  const fila = page => page.locator('.orar-novena');

  test('sin revisar por el párroco no aparece en ningún sitio', async ({ page }) => {
    await textos(page, false);
    const errores = await abrir(page, { hoy: dia(3) });
    await page.waitForTimeout(500);
    await expect(fila(page)).toHaveCount(0);
    expect(errores).toEqual([]);
  });

  test('un fichero dañado tampoco aparece y no rompe Hoy', async ({ page }) => {
    await page.route('**/data/novenas/navidad.json', r => r.fulfill({ contentType: 'application/json', body: '{"id":"navidad", roto' }));
    const errores = await abrir(page, { hoy: dia(3) });
    await page.waitForTimeout(500);
    await expect(fila(page)).toHaveCount(0);
    await expect(page.locator('.orar-rosario')).toBeVisible();
    expect(errores).toEqual([]);
  });

  test('la víspera dice «Empieza mañana» y no deja rezar todavía', async ({ page }) => {
    await revisada(page);
    await abrir(page, { hoy: dia(0) });
    await expect(fila(page)).toContainText('Novena de Navidad');
    await expect(fila(page)).toContainText('Empieza mañana');
    await fila(page).click();
    await expect(page.locator('#orar')).toContainText('Empieza mañana, 16 de diciembre, y dura nueve días.');
    await expect(page.getByRole('button', { name: /Amén/ })).toHaveCount(0);
  });

  test('día 3: se reza, se guarda solo en el móvil y Hoy lo agradece', async ({ page }) => {
    await revisada(page);
    const errores = await abrir(page, { hoy: dia(3) });
    await expect(fila(page)).toContainText('Día 3 de 9 · 10 min');
    await fila(page).click();
    await expect(page.locator('#ovPaso')).toHaveText('Día 3 de 9');
    await expect(page.locator('.nv-tema')).toHaveText(SJ.dias[2].tema);
    await expect(page.locator('.nv-cita')).toContainText(SJ.dias[2].cita);
    await expect(page.locator('.nv-cita')).toContainText('Mt 1, 24');
    await expect(page.locator('.nv-linea')).toHaveText(SJ.dias[2].linea);
    await expect(page.locator('summary', { hasText: 'Oración para empezar' })).toBeVisible();
    await expect(page.locator('summary', { hasText: 'Padre nuestro · Ave María · Gloria' })).toBeVisible();
    await expect(page.locator('#ovSig')).toHaveText('Amén · Día 3 rezado');
    await page.click('#ovSig');
    await expect(page.locator('.nv-fin h2')).toHaveText('Día 3 rezado');
    await expect(page.locator('.nv-fin')).toContainText('Mañana, el día 4.');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-novenas')))).toEqual({ 'navidad-2026': [3] });
    await page.getByRole('button', { name: 'Volver a Hoy' }).click();
    await expect(page.locator('#orar')).toBeHidden();
    await expect(fila(page)).toContainText('Día 3 rezado · gracias');
    expect(errores).toEqual([]);
  });

  test('un día sin rezar no se señala; se pueden rezar los pasados', async ({ page }) => {
    await revisada(page);
    await page.addInitScript(() => { if (!sessionStorage.getItem('ini')) { sessionStorage.setItem('ini', 1); localStorage.setItem('pl-novenas', JSON.stringify({ 'navidad-2026': [3] })); } });
    await abrir(page, { hoy: dia(5) });
    await expect(fila(page)).toContainText('Día 5 de 9');
    await fila(page).click();
    await expect(page.locator('#orar')).not.toContainText(/faltan|perdido|sin rezar|no rezaste/i);
    const otros = page.getByRole('group', { name: 'Otro día de la novena' });
    await expect(otros.getByRole('button')).toHaveText(['Día 1', 'Día 2', 'Día 3', 'Día 4']);
    await expect(otros.locator('[aria-pressed=true], .hecho')).toHaveCount(0);   // nada marca los rezados: no hay huecos
    await otros.getByRole('button', { name: 'Día 4' }).click();
    await expect(page.locator('#ovPaso')).toHaveText('Día 4 de 9');
    await expect(page.locator('.nv-tema')).toHaveText(SJ.dias[3].tema);
    await page.click('#ovSig');
    await expect(page.locator('.nv-fin h2')).toHaveText('Día 4 rezado');
    await expect(page.locator('.nv-fin')).toContainText('Hoy toca el día 5.');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-novenas')))).toEqual({ 'navidad-2026': [3, 4] });
  });

  test('el último día despide la novena; fuera de sus fechas no hay nada', async ({ page }) => {
    await revisada(page);
    await abrir(page, { hoy: dia(9) });
    await fila(page).click();
    await expect(page.locator('#ovPaso')).toHaveText('Día 9 de 9');
    await page.click('#ovSig');
    await expect(page.locator('.nv-fin')).toContainText('Has rezado la novena. Mañana es la fiesta.');
    const p2 = await page.context().newPage();
    await revisada(p2);
    await abrir(p2, { hoy: dia(10) });
    await p2.waitForTimeout(500);
    await expect(fila(p2)).toHaveCount(0);
  });

  for (const esquema of ['light', 'dark']) {
    test(`accesible a 360 px con la letra al máximo (${esquema === 'light' ? 'claro' : 'noche'})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await page.setViewportSize({ width: 360, height: 780 });
      await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
      await revisada(page);
      await abrir(page, { hoy: dia(3) });
      await expect(fila(page)).toBeVisible(); await page.waitForTimeout(400);   // como auditar(): sin animaciones a medias
      const b = await fila(page).boundingBox(); expect(b.height).toBeGreaterThanOrEqual(44); expect(b.x + b.width).toBeLessThanOrEqual(360);
      await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
      // Solo lo nuevo (el bloque «Orar» y la capa): la portada entera ya se audita en «Accesibilidad».
      const fallos = async sel => page.evaluate(async s => (await axe.run(s, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ')), sel);
      expect(await fallos('#orarHome'), 'Hoy').toEqual([]);
      await fila(page).click(); await page.waitForTimeout(300);
      expect(await fallos('#orar'), 'día de la novena').toEqual([]);
    });
  }
});

// Novenas (24 dic): los textos se publican solo revisados por el párroco; esta prueba vigila que estén completos.
test.describe('Novenas: textos', () => {
  const dirN = path.join(RAIZ, 'data', 'novenas');
  const IDS = ['inmaculada', 'navidad', 'san-jose', 'misericordia', 'espiritu-santo', 'sagrado-corazon', 'medjugorje', 'carmen', 'asuncion', 'por-una-intencion'];
  const palabras = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;
  const ficheros = fs.existsSync(dirN) ? fs.readdirSync(dirN).filter(f => f.endsWith('.json')) : [];
  test('hay al menos una novena', () => expect(ficheros.length).toBeGreaterThan(0));
  for (const f of ficheros) {
    test(`novena ${f}: completa, sin código y con la longitud adecuada`, () => {
      const crudo = fs.readFileSync(path.join(dirN, f), 'utf8');
      expect(crudo, 'sin HTML').not.toMatch(/[<>]/);
      const n = JSON.parse(crudo);
      expect(n.id + '.json').toBe(f);
      expect(IDS).toContain(n.id);
      expect(typeof n.revisado).toBe('boolean');
      expect(palabras(n.nombre)).toBeLessThanOrEqual(8);
      expect(palabras(n.proposito)).toBeLessThanOrEqual(40);
      // Las que se pueden pedir en cualquier fecha no hablan de su fiesta ni de su tiempo del año.
      if (['san-jose', 'misericordia', 'sagrado-corazon', 'medjugorje', 'carmen', 'inmaculada', 'por-una-intencion'].includes(n.id)) {
        const l = n.libre || {}, t = JSON.stringify([l.proposito || n.proposito, l.inicio || n.inicio, n.dias.map((d, i) => (l.dias || {})[i + 1] || d.linea)]);
        expect(t, n.id).not.toMatch(/fiesta|prepararnos|Adviento|días santos|Mañana celebramos|de junio|de diciembre/);
      }
      expect(palabras(n.inicio)).toBeGreaterThanOrEqual(10); expect(palabras(n.inicio)).toBeLessThanOrEqual(120);
      expect(palabras(n.final)).toBeGreaterThanOrEqual(5); expect(palabras(n.final)).toBeLessThanOrEqual(120);
      expect(n.dias).toHaveLength(9);
      n.dias.forEach((d, i) => {
        const q = `${f} día ${i + 1}`;
        expect(palabras(d.tema), `${q}: tema`).toBeLessThanOrEqual(8);
        expect(d.ref, `${q}: referencia`).toMatch(/^(Sal (\d|\d+ \(\d+\))|(?!Sal )(\d )?[A-ZÁÉÍÓÚ][a-záéíóú]+ \d+), \d+(-\d+)?$/);   // los salmos, con doble numeración: «Sal 23 (22), 4»
        expect(palabras(d.cita), `${q}: cita`).toBeGreaterThanOrEqual(3); expect(palabras(d.cita), `${q}: cita`).toBeLessThanOrEqual(45);
        expect(palabras(d.linea), `${q}: línea`).toBeGreaterThanOrEqual(6); expect(palabras(d.linea), `${q}: línea`).toBeLessThanOrEqual(45);
      });
    });
  }
});

test.describe('Recuento de uso', () => {
  test('cuenta visitas y acciones de la lista, y nunca envía lo que se escribe', async ({ page }) => {
    const enviados = [];
    await page.route('https://lapalabrs.goatcounter.com/**', r => { enviados.push(r.request().url()); r.fulfill({ status: 204, body: '' }); });
    await page.addInitScript(() => localStorage.setItem('pl-uso-prueba', '1'));
    const errores = await abrir(page, { hoy: new Date('2026-12-06T10:00:00+01:00') });
    await page.locator('#orarHome .orar-min').nth(1).click();
    await page.click('#ovSig');
    await page.locator('.ov-chips button', { hasText: 'Salud' }).click();
    await page.getByLabel('Salud').fill('TEXTO-PRIVADO');
    await page.click('#ovSig'); await page.click('#ovSig'); await page.click('#ovSig'); await page.click('#ovSig');
    await page.fill('.ov-add input >> nth=0', 'NOMBRE-PRIVADO'); await page.click('.ov-add button');
    await page.click('#ovSig');
    await expect(page.locator('.ov-amen')).toBeVisible();
    await page.click('.ov-prim');
    await page.locator('#orarHome .orar-min-s').nth(1).click(); await page.click('#ovX');   // la misma acción solo cuenta una vez por visita
    await expect.poll(() => enviados.length).toBeGreaterThanOrEqual(3);
    const ps = enviados.map(u => new URL(u).searchParams.get('p'));
    expect(ps).toEqual(['/navegador', 'orar-5', 'intencion-nueva', 'orar-terminada']);
    for (const u of enviados) {
      expect(u).not.toMatch(/PRIVADO/);
      expect([...new URL(u).searchParams.keys()].sort()).toEqual(expect.arrayContaining(['p', 'rnd']));
      expect([...new URL(u).searchParams.keys()].every(k => ['p', 't', 'e', 'rnd'].includes(k))).toBe(true);
    }
    expect(errores).toEqual([]);
  });

  test('cuenta en la dirección nueva (lapalabradehoy.org), no solo en la antigua', async ({ page }) => {
    await abrir(page);
    expect(await page.evaluate(() => [...USO_SITIOS])).toEqual(expect.arrayContaining(['lapalabradehoy.org', 'juan3318.github.io']));
  });

  test('en local, sin el permiso de prueba, no se envía nada', async ({ page }) => {
    const enviados = [];
    await page.route('https://lapalabrs.goatcounter.com/**', r => { enviados.push(r.request().url()); r.fulfill({ status: 204, body: '' }); });
    await abrir(page);
    await page.click('#leerBtn');
    await page.waitForTimeout(300);
    expect(enviados).toEqual([]);
  });
});

test.describe('Guardadas', () => {
  test('guardar la palabra del día y una lectura, releerlas y quitarlas', async ({ page }) => {
    const errores = await abrir(page, { hoy: new Date('2026-12-06T10:00:00+01:00') });
    await expect(page.locator('#verGuardadasHome')).toBeHidden();                       // sin guardadas, no se ve el acceso
    await page.click('#palGuardar');
    await expect(page.locator('#palGuardar')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#verGuardadasHome')).toHaveText('Tus guardadas · 1 ›');
    // Una lectura desde su tarjeta
    await page.click('#leerBtn');
    await page.locator('.rcard').first().locator('button.guardar').click();
    await page.click('#backBtn');
    await expect(page.locator('#verGuardadasHome')).toHaveText('Tus guardadas · 2 ›');
    await page.click('#verGuardadasHome');
    await expect(page.locator('#guardadas')).toBeVisible();
    await expect(page.locator('.gd')).toHaveCount(2);
    await expect(page.locator('.gd').first()).toContainText('Primera lectura');       // la más reciente, arriba
    await expect(page.locator('.gd').nth(1)).toContainText('«Preparad el camino del Señor');
    await page.locator('.gd').nth(1).locator('summary').click();
    await expect(page.locator('.gd').nth(1).locator('.gd-texto')).toContainText('Amén');  // con su meditación y oración
    await page.locator('.gd').first().locator('.gd-quitar').click();
    await expect(page.locator('.gd')).toHaveCount(1);
    await page.click('#guardX');
    await expect(page.locator('#verGuardadasHome')).toHaveText('Tus guardadas · 1 ›');
    // Al terminar de orar se puede guardar también, y se ve que ya lo está
    await page.locator('.orar-min').first().click();
    for (let k = 0; k < 6; k++) await page.click('#ovSig');
    await expect(page.locator('.ov button.guardar')).toHaveText('La tienes en «Guardadas»');   // T142
    expect(errores).toEqual([]);
  });
});

test.describe('Copia de seguridad', () => {
  test('guardar lo personal en un archivo y recuperarlo en otro móvil sin borrar lo que ya hay', async ({ page, browser }) => {
    await page.addInitScript(() => {
      if (localStorage.getItem('pl-rezo')) return;
      localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-01': { min: 5 }, '2026-12-02': { min: 2 } }));
      localStorage.setItem('pl-rosario', JSON.stringify({ '2026-12-02': true }));
      localStorage.setItem('pl-rezo', JSON.stringify([{ n: 'Luis', m: 'Busca trabajo' }]));
      localStorage.setItem('pl-orar-temas', JSON.stringify(['salud']));
      localStorage.setItem('pl-orar-detalle', JSON.stringify({ salud: 'la operación de mi madre' }));
      localStorage.setItem('pl-fs', '23');
    });
    await abrir(page);
    await page.click('#moreBtn'); await page.click('#perfilBtn');
    await expect(page.locator('#copiaNota')).toContainText('2 días de oración, 1 intención y lo que llevas en el corazón');
    await expect(page.locator('#copiaEstado')).toHaveText('Te recomendamos guardar una copia de vez en cuando.');
    await expect(page.locator('#copiaEstado')).not.toHaveCSS('color', 'rgb(142, 47, 42)');   // sin reproches en rojo
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#copiaGuardar')]);
    expect(descarga.suggestedFilename()).toBe('la-palabra-copia-2026-12-02.json');
    const ruta = await descarga.path();
    const copia = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    expect(copia.app).toBe('la-palabra-de-hoy');
    expect(Object.keys(copia.datos).sort()).toEqual(['pl-fs', 'pl-orar', 'pl-orar-detalle', 'pl-orar-temas', 'pl-rezo', 'pl-rosario']);
    await expect(page.locator('#copiaEstado')).toHaveText('Última copia: 2 de diciembre de 2026.');

    // Otro móvil, que ya tiene una intención y un día rezado
    const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage();
    await p2.addInitScript(() => {
      if (localStorage.getItem('pl-rezo')) return;
      localStorage.setItem('pl-rezo', JSON.stringify([{ n: 'Ana', m: '' }]));
      localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-02': { min: 10 } }));
    });
    await abrir(p2);
    await p2.click('#moreBtn'); await p2.click('#perfilBtn');
    let pregunta = '';
    p2.once('dialog', d => { pregunta = d.message(); d.accept(); });
    await p2.setInputFiles('#copiaFile', ruta);
    await expect(p2.locator('#toast')).toContainText('Copia recuperada');
    expect(pregunta).toContain('Se añadirán 1 día de oración y 1 intención a «Mis intenciones»');
    expect(pregunta).toContain('No se borra nada');
    await p2.waitForLoadState('load'); await p2.locator('#rindex button').first().waitFor();
    const datos = await p2.evaluate(() => ({ rezo: JSON.parse(localStorage.getItem('pl-rezo')), orar: JSON.parse(localStorage.getItem('pl-orar')), fs: localStorage.getItem('pl-fs') }));
    expect(datos.rezo.map(p => p.n)).toEqual(['Ana', 'Luis']);
    expect(datos.orar['2026-12-02']).toEqual({ min: 10 });                               // lo de este móvil manda
    expect(datos.orar['2026-12-01']).toEqual({ min: 5 });
    expect(datos.fs).toBe('23');
    await ctx2.close();
  });

  test('se puede guardar aunque solo haya una palabra guardada, algo ya agradecido o una novena', async ({ page, browser }) => {
    for (const [k, v, texto] of [['pl-guardadas', [{ id: 'x', iso: '2026-12-01', titulo: 'Evangelio' }], '1 en «Guardadas»'],
      ['pl-rezo', [{ n: 'Luis', m: '', g: '2026-12-01' }], '1 intención'], ['pl-novenas', { 'navidad-2026': [1, 2] }, '2 días de novena']]) {
      const ctx = await browser.newContext(), p = await ctx.newPage();
      await p.addInitScript(([a, b]) => localStorage.setItem(a, JSON.stringify(b)), [k, v]);
      await abrir(p); await p.click('#moreBtn'); await p.click('#perfilBtn');
      await expect(p.locator('#copiaNota')).toContainText(texto); await expect(p.locator('#copiaGuardar')).toBeEnabled();
      await ctx.close();
    }
    await abrir(page); await page.click('#moreBtn'); await page.click('#perfilBtn');
    await expect(page.locator('#copiaGuardar')).toBeDisabled(); await expect(page.locator('#copiaNota')).not.toContainText('Rezo por');
  });

  test('los días de novena van en la copia, se suman a los del móvil y lo raro se ignora', async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('pl-novenas')) localStorage.setItem('pl-novenas', JSON.stringify({ 'navidad-2026': [2] })); });
    await abrir(page); await page.click('#moreBtn');
    page.once('dialog', d => d.accept());
    const datos = { 'pl-novenas': JSON.stringify({ 'navidad-2026': [1, 2, 40, 'x'], 'int-9': [3], '<b>': [1] }) };
    await page.setInputFiles('#copiaFile', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'la-palabra-de-hoy', tipo: 'copia', version: 1, fecha: '2026-12-01', datos })) });
    await expect(page.locator('#toast')).toContainText('Copia recuperada');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-novenas')))).toEqual({ 'navidad-2026': [1, 2], 'int-9': [3] });
  });

  // T44: una copia nunca se recupera incompleta sin decirlo.
  async function recuperar(page, datos, { movil = {}, antes } = {}) {
    await page.addInitScript(m => { if (!sessionStorage.getItem('puesto')) { sessionStorage.setItem('puesto', '1'); for (const [k, v] of Object.entries(m)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } }, movil);
    await abrir(page); await page.click('#moreBtn'); await page.click('#perfilBtn');
    if (antes) await page.evaluate(antes);
    let pregunta = ''; page.once('dialog', d => { pregunta = d.message(); d.accept(); });
    const texto = JSON.stringify({ app: 'la-palabra-de-hoy', tipo: 'copia', version: 1, fecha: '2026-12-01', datos: Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])) });
    await page.setInputFiles('#copiaFile', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
    await expect(page.locator('#toast')).toContainText(/Copia recuperada|No se ha podido recuperar/);
    return { pregunta, leer: k => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k) };
  }

  test('una lista muy larga se recupera entera', async ({ page }) => {
    const muchas = Array.from({ length: 2500 }, (_, k) => ({ n: `Intención número ${k} ${'a'.repeat(60)}`, m: 'motivo' }));
    expect(JSON.stringify(muchas).length).toBeGreaterThan(200_000);
    const { pregunta, leer } = await recuperar(page, { 'pl-rezo': muchas });
    expect(pregunta).toContain('2500 intenciones'); expect(pregunta).not.toContain('Atención');
    expect((await leer('pl-rezo')).length).toBe(2500);
  });

  test('lo que no se puede leer se dice antes de recuperar, y lo demás entra', async ({ page }) => {
    const { pregunta, leer } = await recuperar(page, { 'pl-rezo': [{ n: 'Luis', m: '' }, { m: 'sin nombre' }], 'pl-orar': { '2026-12-01': { min: 5 }, 'ayer': { min: 2 } }, 'pl-eventos': 'roto' });
    expect(pregunta).toContain('Atención'); expect(pregunta).toContain('intenciones, días de oración y fechas de «Mis eventos»');
    await expect(page.locator('#toast')).toContainText('menos lo que no se podía leer');
    expect((await leer('pl-rezo')).map(p => p.n)).toEqual(['Luis']); expect(Object.keys(await leer('pl-orar'))).toEqual(['2026-12-01']);
  });

  test('lo ya agradecido en este móvil no vuelve a pedirse', async ({ page }) => {
    const { leer } = await recuperar(page, { 'pl-rezo': [{ n: 'Luis', m: '' }, { n: 'Ana', m: '' }] }, { movil: { 'pl-rezo': [{ n: 'Luis', m: '', g: '2026-12-01' }] } });
    expect(await leer('pl-rezo')).toEqual([{ n: 'Luis', m: '', g: '2026-12-01' }, { n: 'Ana', m: '' }]);
  });

  test('dice todo lo que cambia: novenas, guardadas, el corazón y los ajustes', async ({ page }) => {
    const { pregunta } = await recuperar(page, { 'pl-novenas': { 'navidad-2026': [1, 2] }, 'pl-guardadas': [{ id: 'x', iso: '2026-12-01', titulo: 'Evangelio' }], 'pl-orar-temas': ['Luis'], 'pl-fs': '23' });
    expect(pregunta).toContain('Se añadirán 2 días de novena y 1 a «Guardadas».');
    expect(pregunta).toContain('También vendrá lo que llevas en el corazón.');
    expect(pregunta).toContain('Los ajustes (letra, modo noche y otros) quedarán como en la copia.');
  });

  test('si el móvil no tiene sitio, no se cambia nada y se dice', async ({ page }) => {
    const { leer } = await recuperar(page, { 'pl-orar': { '2026-12-01': { min: 5 } }, 'pl-guardadas': [{ id: 'x', iso: '2026-12-01', titulo: 'Evangelio' }] }, { movil: { 'pl-orar': { '2026-12-02': { min: 10 } } },
      antes: () => { const f = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'pl-guardadas') throw new DOMException('lleno', 'QuotaExceededError'); return f.call(this, k, v); }; } });
    await expect(page.locator('#toast')).toContainText('Todo sigue como estaba');
    expect(await leer('pl-orar')).toEqual({ '2026-12-02': { min: 10 } }); expect(await leer('pl-guardadas')).toBeNull();
  });

  test('un archivo que no es una copia se rechaza sin tocar nada', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn');
    await page.setInputFiles('#copiaFile', { name: 'otra.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}') });
    await expect(page.locator('#toast')).toContainText('no es una copia de La Palabra de hoy');
  });
});

// Orar con más hondura (boceto aprobado por Juan, 25 dic 2026)
test.describe('Orar con más hondura', () => {
  const DOMINGO = new Date('2026-12-06T10:00:00+01:00');
  const PDF_REAL = { 'Diciembre_2026.pdf': fs.readFileSync(path.join(RAIZ, 'data/pdf/Diciembre_2026.pdf')) };
  // Abre la oración de `min` minutos y avanza hasta un paso (respira 0, temas 1, palabra 2, meditar 3, hoy 4)
  const orarHasta = async (page, min, pasoN) => {
    await page.click(`#orarHome [aria-label="Orar ${min} minutos"]`);
    for (let k = 0; k < pasoN; k++) await page.click('#ovSig');
  };
  const masTarde = (page, seg) => page.clock.setFixedTime(new Date(DOMINGO.getTime() + seg * 1000));
  // Voz simulada que apunta lo que se le pide leer
  const VOZ_APUNTA = () => {
    window.__leido = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, pending: false, getVoices: () => [], cancel() {}, pause() {}, resume() {},
      speak(u) { window.__leido.push(u.text); setTimeout(() => u.onend && u.onend(), 5); } } });
  };

  test('«respira» empieza en el nombre del Padre, con la señal de la cruz en grande', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await orarHasta(page, 5, 0);
    await expect(page.locator('#ovC p')).toHaveText(['Respira despacio. Estás en presencia de Dios.',
      'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.', 'Ven, Espíritu Santo. Abre mi corazón a tu Palabra.']);
    const letra = await page.locator('#ovC p').evaluateAll(ps => ps.map(p => parseFloat(getComputedStyle(p).fontSize)));
    expect(letra[1]).toBeGreaterThan(Math.max(letra[0], letra[2]));
    expect(await page.locator('.ov-resp').evaluate(e => e.offsetWidth)).toBeLessThan(200);
    await expect(page.locator('#ovSig')).toHaveText('Empezar');
  });

  test('Cerrar el día conserva su propio comienzo y su silencio', async ({ page }) => {
    await abrir(page, { hoy: new Date('2026-12-06T22:00:00+01:00') });
    await page.click('#orarHome .orar-go');
    await expect(page.locator('#ovC p')).toHaveText(['Respira despacio.', 'Ha terminado el día. Estás en presencia de Dios.',
      'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.']);
    expect(await page.locator('.ov-resp').evaluate(e => e.offsetWidth)).toBe(200);
    await expect(page.locator('#ovSig')).toHaveText('Estoy listo');
    await page.click('#ovSig');
    await expect(page.locator('.ov-sil')).toHaveText('Da gracias por lo bueno de hoy y deja en sus manos lo que pesa.');
    await expect(page.locator('.sil')).toHaveCount(0);
  });

  test('en 2 minutos, la frase y un botón que abre el Evangelio entero', async ({ page }) => {   // en 5 y 10 ya sale entero (A140)
    await abrir(page, { hoy: DOMINGO, pdfs: PDF_REAL });
    await orarHasta(page, 2, 2);
    await expect(page.locator('.ov-ev')).toHaveText('«Preparad el camino del Señor, enderezad sus senderos»');
    await expect(page.locator('.ov-evangelio')).toHaveCount(0);
    await page.getByRole('button', { name: 'Leer el Evangelio entero' }).click();
    await expect(page.locator('.ov-evangelio h2')).toHaveText('Lectura del santo Evangelio según san Marcos 1, 1-8');
    await expect(page.locator('.ov-evangelio h2')).toBeFocused();                     // el lector de pantalla sigue por el Evangelio
    await expect(page.locator('.ov-evangelio p')).toHaveCount(5);
    await expect(page.locator('.ov-evangelio mark')).toHaveText('Preparad el camino del Señor, enderezad sus senderos');
    await expect(page.getByRole('button', { name: 'Leer el Evangelio entero' })).toHaveCount(0);
    await page.click('#ovSig'); await page.click('#ovAtras');                         // al volver atrás para releerlo, sigue abierto
    await expect(page.locator('.ov-evangelio')).toBeVisible();
  });

  test('en 10 minutos, el Evangelio ya está abierto; sin la frase literal, no se resalta nada', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });                                              // el PDF de prueba trae otro Evangelio
    await orarHasta(page, 10, 2);
    await expect(page.locator('.ov-ev')).toContainText('Preparad el camino del Señor');
    await expect(page.locator('.ov-evangelio p')).toContainText('En aquella hora, Jesús se llenó de la alegría');
    await expect(page.locator('.ov-evangelio mark')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Leer el Evangelio entero' })).toHaveCount(0);
  });

  test('el resaltado admite que la frase empiece en mayúscula y en el texto no', async ({ page }) => {
    await abrir(page, { hoy: new Date('2026-12-08T10:00:00+01:00'), pdfs: PDF_REAL });
    await orarHasta(page, 10, 2);
    await expect(page.locator('.ov-evangelio mark')).toHaveText('hágase en mí según tu palabra');
  });

  test('«Escuchar» lee lo que se ve: la frase sola, o la frase y el Evangelio', async ({ page }) => {
    await page.addInitScript(VOZ_APUNTA);
    await abrir(page, { hoy: DOMINGO });
    await orarHasta(page, 2, 2);
    const leido = () => page.evaluate(() => window.__leido);
    await page.click('.ov-oir');
    await expect.poll(leido).toEqual(['Preparad el camino del Señor, enderezad sus senderos']);
    await expect(page.locator('.ov-oir')).toHaveText('Escuchar', { timeout: 3000 });
    await page.getByRole('button', { name: 'Leer el Evangelio entero' }).click();
    await page.evaluate(() => { window.__leido = []; });
    await page.click('.ov-oir');
    await expect.poll(leido).toEqual(['Preparad el camino del Señor, enderezad sus senderos', 'Lectura del santo evangelio según san Lucas.',
      expect.stringContaining('En aquella hora, Jesús se llenó')]);
  });

  for (const min of [5, 10]) test(`un día sin Evangelio, en ${min} minutos queda solo la frase, sin botón`, async ({ page }) => {
    const errores = await abrir(page, { hoy: DOMINGO });
    await page.evaluate(() => { allDays().forEach(d => d.masses.forEach(m => { m.sections = m.sections.filter(s => !s.name.startsWith('Evangelio')); })); render(); });
    await orarHasta(page, min, 2);
    await expect(page.locator('.ov-ev')).toContainText('Preparad el camino del Señor');
    await expect(page.locator('.ov-evangelio')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Leer el Evangelio entero' })).toHaveCount(0);
    expect(errores).toEqual([]);
  });

  for (const [min, seg, dicho] of [[2, 30, '30 segundos'], [5, 60, '1 minuto'], [10, 180, '3 minutos']]) test(`el silencio de ${min} minutos dura ${dicho}, y no avanza solo`, async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await orarHasta(page, min, 4);
    await expect(page.locator('.sil-preg')).toHaveText('¿Qué piedra puedes quitar hoy del camino?');
    await expect(page.locator('#ovLive')).toHaveText(`Empieza el silencio: ${dicho}.`);
    await expect(page.locator('#ovSig')).toHaveText('Seguir'); await expect(page.locator('#ovSig')).toBeVisible();
    await expect(page.locator('#ovFsDown')).toBeVisible(); await expect(page.locator('#ovFsUp')).toBeVisible();
    await expect(page.locator('#ovX')).toBeVisible();
    await masTarde(page, seg - 1); await page.waitForTimeout(600);
    await expect(page.locator('#ovC')).not.toContainText('Cuando quieras, sigue.');
    await expect(page.locator('#ovAlt')).toBeHidden();
    await expect(page.locator('#ovLive')).toHaveText(`Empieza el silencio: ${dicho}.`);   // entre medias no se anuncia nada
    await masTarde(page, seg + 1);
    await expect(page.locator('.sil-txt')).toHaveText('Cuando quieras, sigue.');
    await expect(page.locator('#ovLive')).toHaveText('Ha terminado el silencio. Cuando quieras, sigue.');
    await expect(page.locator('.sil-preg')).toBeVisible();                            // sigue en la misma pantalla
    await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Rezo por');
  });

  test('«Quedarme más» empieza otro silencio igual, las veces que se quiera', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await orarHasta(page, 2, 4);
    await masTarde(page, 31);
    await page.getByRole('button', { name: 'Quedarme más' }).click();
    await expect(page.locator('#ovAlt')).toBeHidden();
    await expect(page.locator('.sil-txt')).toHaveText('Quédate en silencio con esta pregunta.');
    await expect(page.locator('#ovLive')).toHaveText('Empieza el silencio: 30 segundos.');
    await expect(page.locator('.sil-preg')).toBeFocused();                            // el foco no se pierde al irse el botón
    await masTarde(page, 60); await page.waitForTimeout(600);
    await expect(page.locator('#ovAlt')).toBeHidden();
    await masTarde(page, 62);
    await expect(page.getByRole('button', { name: 'Quedarme más' })).toBeVisible();
  });

  test('«Tu tiempo ha terminado» no interrumpe el silencio y sale en el paso siguiente', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await orarHasta(page, 2, 3);
    await masTarde(page, 125);
    await expect(page.locator('#ovFin')).toBeVisible();                               // ya había salido antes de llegar al silencio
    await page.click('#ovSig');
    await expect(page.locator('#ovFin')).toBeHidden();
    await page.waitForTimeout(1300);                                                  // la vela se mira cada segundo
    await expect(page.locator('#ovFin')).toBeHidden();
    await page.click('#ovSig');
    await expect(page.locator('#ovFin')).toBeVisible();
  });

  test('«Tu tiempo ha terminado», una vez cerrado, no vuelve a salir en esa oración; en la siguiente, sí (T86)', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await orarHasta(page, 2, 3);
    await masTarde(page, 125);
    await page.click('#ovFin');
    await page.waitForTimeout(1300);                                                  // la vela se mira cada segundo
    await expect(page.locator('#ovFin')).toBeHidden();
    await page.click('#ovSig'); await page.click('#ovSig');                           // tampoco al salir del silencio
    await page.waitForTimeout(1300);
    await expect(page.locator('#ovFin')).toBeHidden();
    await page.click('#ovX');
    await expect(page.locator('#orar')).toBeHidden();
    await page.click('#orarHome [aria-label="Orar 2 minutos"]');
    await page.getByRole('button', { name: 'Seguir desde ahí' }).click();             // es la misma oración: sigue cerrado
    await page.waitForTimeout(1300);
    await expect(page.locator('#ovFin')).toBeHidden();
    await page.click('#ovX');
    await expect(page.locator('#orar')).toBeHidden();
    await page.click('#orarHome [aria-label="Orar 2 minutos"]');
    await page.getByRole('button', { name: 'Empezar de nuevo' }).click();             // quedó a medias: pregunta (A34)
    for (let k = 0; k < 3; k++) await page.click('#ovSig');
    await masTarde(page, 260);
    await expect(page.locator('#ovFin')).toBeVisible();
  });

  test('con «Reducir movimiento», ni el círculo ni la luz se mueven', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrir(page, { hoy: DOMINGO });
    await orarHasta(page, 5, 0);
    const mueve = s => page.locator(s).evaluate(e => getComputedStyle(e).animationName);
    expect(await mueve('.ov-resp')).toBe('none');
    for (let k = 0; k < 4; k++) await page.click('#ovSig');
    expect(await mueve('.sil-luz')).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await mueve('.sil-luz')).toBe('respira');                                  // y sin ese ajuste, sí respira
  });
});

// La barra de abajo deja ver un poco lo que pasa por debajo: aun con lo más oscuro (o, de noche, lo más claro)
// detrás, sus textos se tienen que leer (contraste de 4,5, norma AA). 25 dic 2026
test.describe('Barra de abajo', () => {
  for (const esquema of ['light', 'dark']) test(`se lee pase lo que pase por debajo, en ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: esquema });
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page);
    const contrastes = await page.evaluate(debajo => {
      const lienzo = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const pinta = (...colores) => { colores.forEach(c => { lienzo.fillStyle = c; lienzo.fillRect(0, 0, 1, 1); }); return [...lienzo.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const luz = rgb => { const [r, g, b] = rgb.map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      const fondo = luz(pinta(debajo, getComputedStyle(document.querySelector('#bar')).backgroundColor));
      return [...document.querySelectorAll('.tabbar>*')].filter(x => x.offsetWidth).map(x => {
        const t = luz(pinta(getComputedStyle(x).color)); return [x.textContent.trim(), (Math.max(t, fondo) + .05) / (Math.min(t, fondo) + .05)];
      });
    }, esquema === 'light' ? '#000' : '#fff');
    expect(contrastes.length).toBeGreaterThanOrEqual(3);
    expect(contrastes.filter(([, c]) => c < 4.5)).toEqual([]);
  });
});

// Con la letra al máximo en un móvil estrecho, «Mis intenciones» se salía de su recuadro (25 dic 2026)
test.describe('Mis intenciones y Santo Rosario en la portada', () => {
  for (const ancho of [320, 360, 390]) for (const letra of ['19', '26']) test(`los textos caben en su recuadro a ${ancho} px con letra ${letra}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
    await abrir(page);
    await page.evaluate(() => document.fonts.ready);
    const fuera = await page.evaluate(() => [...document.querySelectorAll('.orar-par>button')].flatMap(b => {
      const caja = b.getBoundingClientRect(), par = b.parentElement.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(b);
      return [...r.getClientRects()].some(x => x.width && (x.right > caja.right - 4 || x.left < caja.left)) || caja.right > par.right + 1 ? [b.textContent] : [];
    }));
    expect(fuera).toEqual([]);
  });

  // Visto por Juan en su móvil (28 dic 2026, A51): con la letra algo grande se apilaban y la tarjeta parecía una lista
  for (const [ancho, letra, juntos] of [[360, '17', true], [360, '26', true], [393, '21', true], [393, '26', true], [320, '19', true], [320, '26', false]]) test(`${juntos ? 'van en pareja' : 'solo aquí se apilan'}: ${ancho} px, letra ${letra}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
    await abrir(page); await page.evaluate(() => document.fonts.ready);
    // Los dos a la vez: la tarjeta se repinta al llegar las meditaciones, y entre dos medidas podría no estar
    const [a, b] = await page.evaluate(() => ['.orar-intenciones', '.orar-rosario'].map(q => document.querySelector(q).getBoundingClientRect().toJSON()));
    if (!juntos) { expect(b.y).toBeGreaterThan(a.y + a.height); return; }
    expect(b.y).toBeCloseTo(a.y, 0); expect(b.height).toBeCloseTo(a.height, 0); expect(Math.abs(a.width - b.width)).toBeLessThan(2);
  });

  for (const [ancho, letra] of [[360, '17'], [393, '21'], [360, '26'], [320, '26']]) test(`de noche, «O un rato con la Palabra» no se rompe y los tres minutos van juntos: ${ancho} px, letra ${letra}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
    await page.addInitScript(() => localStorage.setItem('pl-orar-noche', '{"2026-12-02":1}'));
    await abrir(page, { hoy: new Date('2026-12-02T23:00:00+01:00') }); await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('#orarHome')).toContainText('Buenas noches');
    const r = await page.evaluate(() => { const t = document.querySelector('.orar-fila>span'), g = document.createRange(); g.selectNodeContents(t);
      return { lineas: new Set([...g.getClientRects()].map(x => Math.round(x.top))).size, filas: new Set([...document.querySelectorAll('.orar-min-s')].map(b => Math.round(b.getBoundingClientRect().top))).size,
        alto: Math.min(...[...document.querySelectorAll('.orar-min-s')].map(b => b.getBoundingClientRect().height)), fuera: [...document.querySelectorAll('.orar-min-s')].some(b => b.getBoundingClientRect().right > document.querySelector('.orar-fila').getBoundingClientRect().right + 1) }; });
    expect(r).toMatchObject({ lineas: 1, filas: 1, fuera: false }); expect(r.alto).toBeGreaterThanOrEqual(44);
  });
});

// Accesibilidad: auditoría automática (axe, normas WCAG 2.2 AA) de las pantallas principales, en claro y en noche
test.describe('Accesibilidad', () => {
  const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const auditar = async (page, donde) => {
    await page.waitForTimeout(600); await page.evaluate(AXE);
    const fallos = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }))
      .violations.map(v => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    expect(fallos, donde).toEqual([]);
  };
  for (const esquema of ['light', 'dark']) {
    test(`sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await abrir(page, { hoy: new Date('2026-12-06T10:00:00+01:00') });
      await auditar(page, 'portada');
      await page.click('#leerBtn'); await auditar(page, 'lector');
      await page.click('#backBtn'); await page.click('#moreBtn'); await auditar(page, 'calendario');
      await page.click('#ajustesBtn'); await auditar(page, 'ajustes');
      await page.goBack(); await page.click('#perfilBtn'); await auditar(page, 'perfil');
      await page.goBack(); await page.goBack(); await expect(page.locator('#more')).toBeHidden(); await page.locator('.orar-min').first().click(); await page.click('#ovSig'); await auditar(page, 'orar');
      await page.click('#ovX'); await page.click('.orar-rosario'); await page.click('#ovSig'); await auditar(page, 'rosario');
    });
  }
  for (const esquema of ['light', 'dark']) {
    test(`la oración entera, a 360 px y con la letra al máximo, en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.emulateMedia({ colorScheme: esquema });
      await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
      const T0 = new Date('2026-12-06T10:00:00+01:00');
      await abrir(page, { hoy: T0, pdfs: { 'Diciembre_2026.pdf': fs.readFileSync(path.join(RAIZ, 'data/pdf/Diciembre_2026.pdf')) } });
      const revisar = async donde => {
        await page.waitForTimeout(1200);                                              // fin de la aparición: el contraste se mide con el texto ya visible
        await auditar(page, donde);
        const fuera = await page.evaluate(() => [...document.querySelectorAll('#orar button, #orar .ov-c *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.left < -1 || b.right > innerWidth + 1); }).map(e => e.className || e.tagName));
        expect(fuera, donde + ': nada se sale por los lados').toEqual([]);
        const chicos = await page.evaluate(() => [...document.querySelectorAll('#orar button')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.height < 44 || b.width < 44); }).map(e => e.id || e.className));
        expect(chicos, donde + ': botones de 44 px').toEqual([]);
      };
      await page.locator('.orar-min').nth(1).click(); await revisar('respira');
      expect(await page.locator('.ov-resp').evaluate(e => e.offsetWidth - e.offsetHeight), 'el círculo sigue siendo redondo').toBe(0);
      expect(await page.locator('#ovC').evaluate(e => e.scrollHeight - e.clientHeight), 'el comienzo cabe sin desplazar').toBeLessThanOrEqual(0);
      await page.click('#ovSig'); await page.locator('.ov-chips button', { hasText: 'Salud' }).click();
      await page.click('#ovSig'); await revisar('palabra');
      await expect(page.locator('.ov-evangelio')).toBeVisible();                      // en 5 minutos ya sale entero
      await page.click('#ovSig'); await revisar('meditar');
      await page.click('#ovSig'); await revisar('silencio');
      await page.clock.setFixedTime(new Date(T0.getTime() + 61_000)); await expect(page.locator('#ovAlt')).toBeVisible(); await revisar('fin del silencio');
      const mas = await page.locator('#ovAlt').evaluate(e => ({ borde: getComputedStyle(e).borderTopStyle, lineas: e.scrollWidth <= e.clientWidth && e.offsetHeight <= 56 }));
      expect(mas, '«Quedarme más» se ve como un botón y cabe en una línea').toEqual({ borde: 'solid', lineas: true });
    });
  }
  for (const esquema of ['light', 'dark']) for (const letra of ['', '26']) {
    test(`«Y cómo estás», a 360 px, letra ${letra ? 'al máximo' : 'normal'}, en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.emulateMedia({ colorScheme: esquema });
      if (letra) await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
      await abrir(page, { hoy: new Date('2026-12-06T10:00:00+01:00') });
      const revisar = async donde => {
        await page.waitForTimeout(1200);
        await auditar(page, donde);
        const mal = await page.evaluate(() => [...document.querySelectorAll('#orar button, #orar .ov-c *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.left < -1 || b.right > innerWidth + 1 || (e.tagName === 'BUTTON' && (b.height < 44 || b.width < 44)) || (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1)); }).map(e => e.textContent || e.className));
        expect(mal, donde + ': nada se sale ni se corta, botones de 44 px').toEqual([]);
      };
      await page.locator('.orar-min').nth(1).click(); await page.click('#ovSig');
      await revisar('elegir, en blanco');
      for (const b of await page.getByRole('group', { name: 'Y cómo estás' }).getByRole('button').all()) await b.click();
      await revisar('elegir, con todas');
      await page.click('#ovSig'); await page.click('#ovSig'); await revisar('meditar');
      await page.click('#ovSig'); await page.click('#ovSig'); await revisar('rezo por');
    });
  }
  for (const esquema of ['light', 'dark']) test(`final con alegría, a 360 px con la letra al máximo, en modo ${esquema === 'light' ? 'claro' : 'noche'}, se lee entera`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.emulateMedia({ colorScheme: esquema });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await abrir(page, { hoy: new Date('2026-12-06T10:00:00+01:00') });
    await page.locator('.orar-min').nth(1).click(); await page.click('#ovSig');
    await page.getByRole('button', { name: 'Dar gracias', exact: true }).click(); await page.getByLabel('Dar gracias', { exact: true }).fill('x'.repeat(60) + ' ' + 'mi hermano y los suyos '.repeat(3));
    for (let k = 0; k < 5; k++) await page.click('#ovSig');
    await page.waitForTimeout(1200);
    await auditar(page, 'final con alegría');
    expect(await page.locator('.ov-alegria').evaluate(e => { const b = e.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1; })).toBe(true);
    await page.locator('.ov-prim').scrollIntoViewIfNeeded(); await expect(page.locator('.ov-prim')).toBeInViewport();
  });
  test('la oración atrapa el foco y al salir lo devuelve al botón que la abrió', async ({ page }) => {
    await abrir(page, { hoy: new Date('2026-12-06T10:00:00+01:00') });
    await page.locator('.orar-rosario').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('#orar')).toBeVisible();
    expect(await page.evaluate(() => !!document.querySelector('#main').closest('[inert]'))).toBe(true);   // lo de detrás, inerte
    await page.keyboard.press('Escape');
    await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('.orar-rosario')).toBeFocused();
  });
});

test.describe('Mis eventos: datos', () => {
  const EV = { tipo: 'cumple', nombre: 'Ana María', fecha: '01-25', texto: '¡Felicidades, «guapa»! & más' };

  test('codificar y leer ida y vuelta', async ({ page }) => {
    await abrir(page);
    const r = await page.evaluate(ev => { const t = codificarEventos('Juan', [{ id: 'x1', ...ev }]); return { t, l: leerEventosDe(t), l2: leerEventosDe('LAPALABRA:' + t) }; }, EV);
    expect(r.t).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(r.l).toEqual({ de: 'Juan', eventos: [EV] });
    expect(r.l2).toEqual({ de: 'Juan', eventos: [EV] });
    const santo = await page.evaluate(() => leerEventosDe(codificarEventos('', [{ tipo: 'santo', nombre: 'Trinidad', movil: 'trinidad', santo: 'Santísima Trinidad' }, { tipo: 'aniv', nombre: 'la abuela Carmen', fecha: '01-05', ella: true }])));
    expect(santo.eventos).toEqual([{ tipo: 'santo', nombre: 'Trinidad', movil: 'trinidad', santo: 'Santísima Trinidad' }, { tipo: 'aniv', nombre: 'la abuela Carmen', fecha: '01-05', ella: true }]);
  });

  test('enlace roto', async ({ page }) => {
    const errores = await abrir(page);
    const r = await page.evaluate(() => {
      const b64 = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const vacio = x => x === null || (x && Array.isArray(x.eventos) && x.eventos.length === 0);
      return [
        leerEventosDe('###'), leerEventosDe(''), leerEventosDe(btoa('{"x":1}')), leerEventosDe(b64({ d: 'J', e: 'no' })),
        leerEventosDe(b64({ d: 'J', e: [['cumple', 'x'.repeat(5000), '01-01', '', 0, '']] })),
        leerEventosDe(b64({ d: 'J', e: [['raro', 'Ana', '01-01', '', 0, '']] })),
        leerEventosDe(b64({ d: 'J', e: [['cumple', 'Ana', '13-40', '', 0, '']] })),
        leerEventosDe(b64({ d: 'J', e: [['cumple', '<img src=x onerror=alert(1)>', '02-31', '', 0, '']] })),
      ].map(vacio);
    });
    expect(r).toEqual([true, true, true, true, true, true, true, true]);
    const mixto = await page.evaluate(() => leerEventosDe(codificarEventos('J', [{ tipo: 'boda', nombre: 'Pedro y Lucía', fecha: '06-12' }]).slice(0, 10)));
    expect(mixto === null || mixto.eventos.length === 0).toBe(true);           // un enlace cortado no deja nada a medias
    expect(errores).toEqual([]);
  });

  test('29 de febrero', async ({ page }) => {
    await abrir(page);
    expect(await page.evaluate(() => [fechaEvento({ fecha: '02-29' }, 2027), fechaEvento({ fecha: '02-29' }, 2028), fechaEvento({ movil: 'trinidad' }, 2027)])).toEqual(['02-28', '02-29', '05-23']);
    expect(await page.evaluate(() => normalizarEvento({ tipo: 'cumple', nombre: 'Leo', fecha: '02-29' }))).toEqual({ tipo: 'cumple', nombre: 'Leo', fecha: '02-29' });
  });

  test('un evento personal sale en portada y calendario', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pl-eventos', JSON.stringify([
      { id: 'a', tipo: 'boda', nombre: 'Pedro y Lucía', fecha: '12-02' }, { id: 'b', tipo: 'otra', nombre: 'Bautizo de Leo', fecha: '12-04', texto: 'Bienvenido a la familia de Dios.' }])));
    const errores = await abrir(page);                        // hoy: 2 de diciembre
    const fam = page.locator('#familia');
    await expect(fam).toContainText('Pedro y Lucía');
    await expect(fam.locator('svg.ev-anillos')).toHaveCount(1);
    await expect(fam).toContainText('Que el Señor siga bendiciendo vuestro amor.');
    expect(decodeURIComponent(await fam.locator('.rc-wa').first().getAttribute('href'))).toContain('¡Feliz aniversario de boda, Pedro y Lucía!');
    await expect(page.locator('#proximos .proximos')).toContainText('Pasado mañana · Bautizo de Leo');
    await page.click('#moreBtn');
    await expect(page.locator('.cal-day', { hasText: /^2$/ }).locator('.cal-marca-boda')).toHaveCount(1);
    await expect(page.locator('.cal-day', { hasText: /^4$/ }).locator('.cal-marca-otra')).toHaveCount(1);
    await expect(page.locator('#calEventos')).toContainText('Aniversario de boda de Pedro y Lucía');
    await expect(page.locator('#calEventos')).toContainText('Bautizo de Leo');
    expect(errores).toEqual([]);
  });

  test('un evento igual a uno que ya tienes no se repite', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pl-eventos', JSON.stringify([{ id: 'a', tipo: 'aniv', nombre: 'LA ABUELA  CARMEN', fecha: '01-05', ella: true }])));
    await abrir(page);
    expect(await page.evaluate(() => eventosDe('2027-01-05').filter(e => e.tipo === 'aniv').length)).toBe(1);
    expect(await page.evaluate(() => [claveEvento({ tipo: 'aniv', nombre: 'La abuela Cármen ', fecha: '01-05' }), anadirEventos([{ tipo: 'aniv', nombre: 'la abuela carmen', fecha: '01-05' }, { tipo: 'cumple', nombre: 'Leo', fecha: '03-01' }])]))
      .toEqual(['aniv|la abuela carmen|01-05', { anadidos: 1, repetidos: 1 }]);
    expect(await page.evaluate(() => misEventos().map(e => [e.nombre, typeof e.id]))).toEqual([['LA ABUELA  CARMEN', 'string'], ['Leo', 'string']]);
  });

  test('copia con eventos', async ({ page, browser }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('pl-eventos')) { localStorage.setItem('pl-eventos', JSON.stringify([{ id: 'a', tipo: 'cumple', nombre: 'Leo', fecha: '03-01' }, { id: 'b', tipo: 'boda', nombre: 'Pedro y Lucía', fecha: '06-12' }])); localStorage.setItem('pl-mi-nombre', '"Juan"'); } });
    await abrir(page);
    await page.click('#moreBtn'); await page.click('#perfilBtn');
    await expect(page.locator('#copiaNota')).toContainText('2 fechas en «Mis eventos»');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#copiaGuardar')]);
    const ruta = await descarga.path();
    expect(Object.keys(JSON.parse(fs.readFileSync(ruta, 'utf8')).datos)).toEqual(expect.arrayContaining(['pl-eventos', 'pl-mi-nombre']));
    const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage();
    await p2.addInitScript(() => { if (!localStorage.getItem('pl-eventos')) localStorage.setItem('pl-eventos', JSON.stringify([{ id: 'z', tipo: 'cumple', nombre: 'LEO', fecha: '03-01' }])); });
    await abrir(p2);
    await p2.click('#moreBtn'); await p2.click('#perfilBtn');
    // La respuesta al diálogo se espera: si no, cerrar la página con ella en camino falla (y pasaba a veces con el equipo cargado).
    let pregunta = '', acepta; p2.once('dialog', d => { pregunta = d.message(); acepta = d.accept(); });
    const recargada = p2.waitForEvent('load');   // al recuperar, la app se recarga sola: si no se espera, lo siguiente se haría en la página vieja, con el aviso viejo
    await p2.setInputFiles('#copiaFile', ruta);
    await expect(p2.locator('#toast')).toContainText('Copia recuperada');
    await acepta;
    expect(pregunta).toContain('1 fecha a «Mis eventos»');
    await recargada; await p2.locator('#rindex button').first().waitFor();
    expect(await p2.evaluate(() => JSON.parse(localStorage.getItem('pl-eventos')).map(e => e.nombre))).toEqual(['LEO', 'Pedro y Lucía']);
    expect(await p2.evaluate(() => localStorage.getItem('pl-mi-nombre'))).toBe('"Juan"');
    // Una copia antigua, sin eventos, se recupera igual
    const vieja = { app: 'la-palabra-de-hoy', tipo: 'copia', version: 1, fecha: '2026-11-01', datos: { 'pl-rezo': JSON.stringify([{ n: 'Luis', m: '' }]) } };
    await p2.click('#moreBtn'); await p2.click('#perfilBtn');
    let acepta2; p2.once('dialog', d => { acepta2 = d.accept(); });
    await p2.setInputFiles('#copiaFile', { name: 'vieja.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(vieja)) });
    await expect(p2.locator('#toast')).toContainText('Copia recuperada');
    expect(acepta2, 'la app tiene que haber preguntado también esta vez').toBeDefined(); await acepta2;
    await ctx2.close();
  });
});

test.describe('Mis eventos: pantallas', () => {
  test('crear un cumpleaños desde el calendario', async ({ page }) => {
    const errores = await abrir(page);
    await page.click('#moreBtn');
    await page.getByRole('button', { name: 'Añadir un evento' }).click();
    const f = page.locator('#evento');
    await expect(f).toBeVisible();
    await f.getByRole('button', { name: 'Santo' }).click();
    await expect(f.getByLabel('¿Qué santo?')).toBeVisible();
    await f.getByRole('button', { name: 'Aniversario de fallecimiento' }).click();
    await expect(f.getByRole('button', { name: 'Ella' })).toBeVisible();
    await expect(f.getByRole('button', { name: 'Él', exact: true })).toBeVisible();
    await expect(f.getByLabel('¿Qué santo?')).toBeHidden();
    await f.getByRole('button', { name: 'Cumpleaños' }).click();
    await expect(f.getByRole('button', { name: 'Cumpleaños' })).toHaveAttribute('aria-pressed', 'true');
    await f.getByRole('button', { name: 'Guardar' }).click();                     // sin nombre: no guarda
    await expect(f.locator('#evNombreE')).toHaveText('Escribe un nombre para guardarlo.');   // junto al nombre (A38)
    await expect(f.getByLabel('¿De quién?')).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('pl-eventos'))).toBeNull();
    await f.getByLabel('¿De quién?').fill('Marta');
    await f.getByLabel('Día').selectOption('4');
    await f.getByLabel('Mes').selectOption({ label: 'Diciembre' });
    await expect(f.locator('#evPrev')).toContainText('Hoy es el cumpleaños de');
    await expect(f.locator('#evPrev')).toContainText('Marta');
    await f.getByRole('button', { name: 'Guardar' }).click();
    await expect(f).toBeHidden();
    const ev = await page.evaluate(() => JSON.parse(localStorage.getItem('pl-eventos')));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ tipo: 'cumple', nombre: 'Marta', fecha: '12-04' });
    await expect(page.locator('#calEventos')).toContainText('Cumpleaños de Marta');
    await expect(page.locator('.cal-day', { hasText: /^4$/ }).locator('.cal-marca-cumple')).toHaveCount(1);
    // El 29 de febrero se puede elegir; el 31 de abril, no
    await page.getByRole('button', { name: 'Añadir un evento' }).click();
    await f.getByLabel('Mes').selectOption({ label: 'Abril' });
    await expect(f.getByLabel('Día').locator('option')).toHaveCount(30);
    await f.getByLabel('Mes').selectOption({ label: 'Febrero' });
    await expect(f.getByLabel('Día').locator('option')).toHaveCount(29);
    // La misma fecha dos veces no se guarda
    await f.getByLabel('¿De quién?').fill('marta');
    await f.getByLabel('Día').selectOption('4');
    await f.getByLabel('Mes').selectOption({ label: 'Diciembre' });
    await f.getByRole('button', { name: 'Guardar' }).click();
    await expect(f.locator('#evNombreE')).toHaveText('Ya tienes esta fecha en «Mis eventos».');
    expect(errores).toEqual([]);
  });

  const DOS = [{ id: 'a', tipo: 'cumple', nombre: 'Leo', fecha: '12-02' }, { id: 'b', tipo: 'boda', nombre: 'Pedro y Lucía', fecha: '06-12' }];

  test('crear, editar y borrar', async ({ page }) => {
    await page.addInitScript(d => { if (!localStorage.getItem('pl-eventos')) localStorage.setItem('pl-eventos', JSON.stringify(d)); }, DOS);
    const errores = await abrir(page);                        // hoy: 2 de diciembre, cumpleaños de Leo
    await expect(page.locator('#familia .cumple b')).toHaveText('Leo');
    await page.click('#moreBtn');
    await expect(page.locator('#evVer')).toContainText('Mis eventos');
    await expect(page.locator('#evVer')).toContainText('2 fechas');
    await page.click('#evVer');
    const l = page.locator('#eventos');
    await expect(l).toBeVisible();
    await expect(l.locator('#evLista li')).toHaveText([/Aniversario de boda de Pedro y Lucía.*12 de junio/, /Cumpleaños de Leo.*2 de diciembre/]);
    await l.locator('#evLista li').nth(1).getByRole('button').click();
    const f = page.locator('#evento');
    await expect(f.locator('#evT')).toHaveText('Editar el evento');
    await f.getByLabel('¿De quién?').fill('Leonardo');
    await f.getByRole('button', { name: 'Guardar' }).click();
    await expect(f).toBeHidden();
    await expect(l.locator('#evLista li').nth(1)).toContainText('Cumpleaños de Leonardo');
    await expect(page.locator('#familia .cumple b')).toHaveText('Leonardo');
    // Borrar, con confirmación
    for (const k of [1, 0]) {
      await l.locator('#evLista li').nth(k).getByRole('button').click();
      let pregunta = ''; page.once('dialog', d => { pregunta = d.message(); d.accept(); });
      await f.getByRole('button', { name: 'Borrar' }).click();
      await expect(f).toBeHidden();
      expect(pregunta).toContain('Se borra solo de este móvil');
    }
    await expect(l.locator('#evLista li')).toHaveCount(0);
    await expect(l.locator('#evVacio')).toBeVisible();
    await expect(l.getByRole('button', { name: 'Añadir un evento' })).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-eventos')))).toEqual([]);
    await l.locator('#evListaX').click();
    await expect(page.locator('#familia .cumple')).toHaveCount(0);
    await expect(page.locator('.cal-marca-cumple, .cal-marca-boda')).toHaveCount(0);
    await expect(page.locator('#evVer')).toContainText('Ninguna fecha todavía');
    expect(errores).toEqual([]);
  });

  test('compartir varios', async ({ page }) => {
    await page.addInitScript(d => { localStorage.setItem('pl-eventos', JSON.stringify(d)); localStorage.setItem('pl-mi-nombre', '"Juan"'); }, [...DOS, { id: 'c', tipo: 'otra', nombre: 'Bautizo de Leo', fecha: '04-20' }]);
    await abrir(page);
    await page.evaluate(() => { window.abierto = []; window.open = u => { window.abierto.push(u); return {}; }; });
    await page.click('#moreBtn');
    await page.click('#evVer');
    const l = page.locator('#eventos');
    await l.getByRole('button', { name: 'Compartir varios' }).click();
    const boton = l.locator('#evCompartirSel');
    await expect(boton).toBeDisabled();
    await l.getByRole('checkbox', { name: /Pedro y Lucía/ }).check();
    await l.getByRole('checkbox', { name: /Cumpleaños de Leo/ }).check();
    await expect(boton).toHaveText('Compartir 2 por WhatsApp');
    await boton.click();
    const url = await page.evaluate(() => window.abierto[0]);
    expect(url).toMatch(/^https:\/\/api\.whatsapp\.com\/send\?text=/);
    const texto = decodeURIComponent(url.split('text=')[1]);
    expect(texto).toContain('Juan te comparte 2 fechas');
    const enlace = texto.match(/https?:\S+/)[0];
    expect(enlace).toMatch(/\?e=[\w-]+#e=[\w-]+$/);
    const leido = await page.evaluate(t => leerEventosDe(t), enlace.split('#e=')[1]);
    expect(leido.de).toBe('Juan');
    expect(leido.eventos.map(e => e.nombre)).toEqual(['Pedro y Lucía', 'Leo']);
    // Uno solo, desde su ficha; sin nombre guardado, se pregunta una vez
    await page.evaluate(() => localStorage.removeItem('pl-mi-nombre'));
    await l.getByRole('button', { name: 'Cancelar' }).click();
    await l.locator('#evLista li').first().getByRole('button').click();
    page.once('dialog', d => d.accept('Ana'));
    await page.locator('#evento').getByRole('button', { name: 'Compartir' }).click();
    const t2 = decodeURIComponent((await page.evaluate(() => window.abierto[1])).split('text=')[1]);
    expect(t2).toContain('Ana te comparte una fecha');
    expect(await page.evaluate(() => localStorage.getItem('pl-mi-nombre'))).toBe('"Ana"');
  });

  const TRES = [{ tipo: 'cumple', nombre: 'Marta', fecha: '03-14' }, { tipo: 'aniv', nombre: 'la abuela Rosa', fecha: '09-30', ella: true }, { tipo: 'santo', nombre: 'Javi', fecha: '12-03', santo: 'San Francisco Javier' }];
  const comoApp = () => { const mm = window.matchMedia.bind(window); window.matchMedia = q => /standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q); };
  const enlaceDe = async (page, evs) => { const t = await page.evaluate(e => codificarEventos('Juan', e), evs); return `/?e=${t}#e=${t}`; };

  test('recibir dentro de la app', async ({ page }) => {
    await page.addInitScript(comoApp);
    await page.addInitScript(() => { if (!localStorage.getItem('pl-eventos')) localStorage.setItem('pl-eventos', JSON.stringify([{ id: 'z', tipo: 'cumple', nombre: 'MARTA', fecha: '03-14' }])); });
    const errores = await abrir(page);
    await page.goto(await enlaceDe(page, TRES));
    const r = page.locator('#recibir');
    await expect(r).toBeVisible({ timeout: 20_000 });              // tras cargar la página: la app tarda en arrancar
    await expect(r.locator('#recT')).toHaveText('Juan te comparte 3 fechas');
    const repetida = r.getByRole('checkbox', { name: /Cumpleaños de Marta/ });
    await expect(repetida).toBeDisabled();
    await expect(repetida).not.toBeChecked();
    await expect(r.locator('#recLista li').first()).toContainText('ya lo tienes');
    await expect(r.locator('#recPasos')).toBeHidden();
    await expect(r.locator('#recAnadir')).toHaveText('Añadir 2');
    await r.locator('#recAnadir').click();
    await expect(r).toBeHidden();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-eventos')).length)).toBe(3);
    expect(page.url()).not.toContain('e=');
    await expect(page.locator('#toast')).toContainText('Añadidas 2 fechas');
    expect(errores).toEqual([]);
  });

  test('recibir en el navegador', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await abrir(page);
    await page.goto(await enlaceDe(page, TRES));
    const r = page.locator('#recibir');
    await expect(r).toBeVisible({ timeout: 20_000 });              // tras cargar la página: la app tarda en arrancar
    await expect(r.locator('#recPasos')).toBeVisible();
    await r.getByRole('checkbox', { name: /abuela Rosa/ }).uncheck();
    await r.getByRole('button', { name: 'Copiar y abrir La Palabra' }).click();
    await expect(r.locator('#recHecho')).toContainText('Copiado');
    const copiado = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiado).toMatch(/^LAPALABRA:[\w-]+$/);
    expect((await page.evaluate(t => leerEventosDe(t), copiado)).eventos.map(e => e.nombre)).toEqual(['Marta', 'Javi']);
    expect(await page.evaluate(() => localStorage.getItem('pl-eventos'))).toBeNull();   // en el navegador no se guarda nada solo
    // Ya en la app: «Añadir los eventos recibidos»
    const p2 = await context.newPage();
    await p2.addInitScript(comoApp);
    await abrir(p2);
    await p2.click('#moreBtn');
    await p2.getByRole('button', { name: 'Añadir los eventos recibidos' }).click();
    const r2 = p2.locator('#recibir');
    await expect(r2.locator('#recT')).toHaveText('Juan te comparte 2 fechas');
    await r2.locator('#recAnadir').click();
    expect(await p2.evaluate(() => JSON.parse(localStorage.getItem('pl-eventos')).map(e => e.nombre))).toEqual(['Marta', 'Javi']);
    // Sin nada copiado, un aviso claro
    await p2.evaluate(() => navigator.clipboard.writeText('hola'));
    await p2.getByRole('button', { name: 'Añadir los eventos recibidos' }).click();
    await expect(p2.locator('#toast')).toContainText('No hay eventos copiados');
  });

  test('recibir sin duplicar', async ({ page }) => {
    await page.addInitScript(comoApp);
    await abrir(page);
    const url = await enlaceDe(page, TRES);
    for (const k of [0, 1]) {
      await page.goto(url);
      const r = page.locator('#recibir');
      await expect(r).toBeVisible({ timeout: 20_000 });
      if (k === 0) await r.locator('#recAnadir').click();
      else { await expect(r.locator('#recAnadir')).toHaveText('Ya tienes todas'); await expect(r.locator('#recAnadir')).toBeDisabled(); }
    }
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-eventos')).length)).toBe(3);
  });

  test('un envío demasiado largo para un enlace se avisa y no se manda', async ({ page }) => {
    const MUCHOS = Array.from({ length: 30 }, (_, k) => ({ id: 'm' + k, tipo: 'cumple', nombre: 'Persona número ' + k, fecha: '03-' + String(k % 28 + 1).padStart(2, '0'), texto: 'x'.repeat(240) }));
    await page.addInitScript(d => { localStorage.setItem('pl-eventos', JSON.stringify(d)); localStorage.setItem('pl-mi-nombre', '"Juan"'); }, MUCHOS);
    await abrir(page);
    await page.evaluate(() => { window.abierto = []; window.open = u => { window.abierto.push(u); return {}; }; });
    expect(await page.evaluate(() => enlaceEventos('Juan', misEventos().slice(0, 2)).length)).toBeLessThan(2000);
    await page.evaluate(() => compartirEventos(misEventos()));
    expect(await page.evaluate(() => window.abierto.length)).toBe(0);
    await expect(page.locator('#toast')).toContainText('Son demasiadas fechas para un solo mensaje');
  });

  test('si el móvil bloquea la ventana de WhatsApp, se abre en la misma', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('pl-eventos', JSON.stringify([{ id: 'a', tipo: 'cumple', nombre: 'Leo', fecha: '12-02' }])); localStorage.setItem('pl-mi-nombre', '"Juan"'); });
    await page.route('https://api.whatsapp.com/**', r => r.fulfill({ body: 'whatsapp', contentType: 'text/plain' }));
    await abrir(page);
    await page.evaluate(() => { window.open = () => null; });   // ventana bloqueada
    await page.evaluate(() => compartirEventos(misEventos()));
    await expect.poll(() => page.url()).toMatch(/^https:\/\/api\.whatsapp\.com\/send\?text=/);
  });

  test('añadir un evento desde la ficha de un día sin lecturas', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn');
    await page.click('#calNext');
    await page.locator('.cal-day', { hasText: /^20$/ }).click();
    await page.locator('#calDia').getByRole('button', { name: 'Añadir un evento este día' }).click();
    const f = page.locator('#evento');
    await expect(f.getByLabel('Día')).toHaveValue('20');
    await expect(f.getByLabel('Mes')).toHaveValue('1');
  });
});

test.describe('Intenciones: datos', () => {
  test('lista, repetidas, datos rotos y agradecidas que caducan', async ({ page }) => {
    await abrir(page);
    const r = await page.evaluate(() => {
      const out = {};
      localStorage.setItem('pl-rezo', '"no"'); out.rota = misIntenciones();
      localStorage.setItem('pl-rezo', JSON.stringify([{ n: 'Luis', m: '' }, { m: 'sin nombre' }, null]));
      out.limpia = misIntenciones();
      out.otra = anadirIntencion('luís ');
      out.ana = anadirIntencion('la salud de Ana');
      out.n = misIntenciones().length;
      localStorage.setItem('pl-rezo', JSON.stringify([
        { n: 'Vieja', m: '', g: '2026-11-01' }, { n: 'Reciente', m: '', g: '2026-11-04' }, { n: 'Pide', m: '' }]));
      out.tras = misIntenciones().map(i => i.n);
      out.gracias = agradecerIntencion(claveIntencion({ n: 'Pide', m: '' }));
      out.otraVez = agradecerIntencion(claveIntencion({ n: 'Pide', m: '' }));
      out.pido = pidoPor().length; out.doy = doyGracias().map(i => i.g);
      return out;
    });
    expect(r.rota).toEqual([]);
    expect(r.limpia).toEqual([{ n: 'Luis', m: '' }]);
    expect(r.otra).toBe(false);
    expect(r.ana).toBe(true);
    expect(r.n).toBe(2);
    expect(r.tras).toEqual(['Reciente', 'Pide']);
    expect(r.gracias).toBe(true);
    expect(r.otraVez).toBe(false);
    expect(r.pido).toBe(0);
    expect(r.doy).toEqual(['2026-11-04', '2026-12-02']);
  });

  test('reparto del Rosario sin repetir', async ({ page }) => {
    await abrir(page);
    const r = await page.evaluate(() => {
      const it = n => Array.from({ length: n }, (_, i) => ({ clave: 'c' + i, texto: 'C' + i }));
      return {
        dos: repartoRosario(it(2), {}),
        siete: repartoRosario(it(7), {}).map(x => x.length),
        guardado: repartoRosario(it(2), { c1: 4 }),
        malo: repartoRosario(it(2), { c0: 9, borrada: 1 }),
        peticiones: Object.values(PETICIONES_ROSARIO).map(x => x.length),
      };
    });
    expect(r.dos).toEqual([['c0'], ['c1'], [], [], []]);
    expect(r.siete).toEqual([2, 2, 1, 1, 1]);
    expect(r.guardado).toEqual([['c0'], [], [], [], ['c1']]);
    expect(r.malo).toEqual([['c0'], ['c1'], [], [], []]);
    expect(r.peticiones).toEqual([5, 5, 5, 5]);
  });

  test('lo de hoy empieza en blanco y lo de ayer se recuerda', async ({ page }) => {
    await abrir(page);
    const r = await page.evaluate(() => {
      localStorage.setItem('pl-orar-temas', JSON.stringify(['salud']));
      localStorage.setItem('pl-orar-temas-dia', JSON.stringify('2026-12-01'));
      const vacio = temasDeHoy();
      marcarTemasHoy(['familia']);
      const hoy = temasDeHoy();
      localStorage.setItem('pl-orar', JSON.stringify({
        '2026-11-20': { min: 2, temas: ['trabajo'], det: {} },
        '2026-11-29': { min: 5, temas: ['salud', 'gracias'], det: { salud: 'la operación de mi madre', gracias: 'x' } },
        '2026-12-02': { min: 2, temas: ['familia'], det: {} } }));
      return { vacio, hoy, ayer: loDeAyer('2026-12-02'), lejos: loDeAyer('2026-12-12') };
    });
    expect(r.vacio).toEqual([]);
    expect(r.hoy).toEqual(['familia']);
    expect(r.ayer).toEqual([{ k: 'salud', det: 'la operación de mi madre' }]);
    expect(r.lejos).toEqual([]);
  });
});

test.describe('Mis intenciones: pantalla', () => {
  const conLista = (page, l) => page.addInitScript(x => { if (!localStorage.getItem('pl-rezo')) localStorage.setItem('pl-rezo', JSON.stringify(x)); }, l);
  const guardadas = page => page.evaluate(() => JSON.parse(localStorage.getItem('pl-rezo')));
  const abrirLista = async page => { await page.click('#orarHome .orar-intenciones'); await expect(page.locator('#intenciones')).toBeVisible(); };
  const TRES = [{ n: 'Mamá', m: 'La operación' }, { n: 'Por Luis', m: '' }, { n: 'Los abuelos', m: '' }];

  test('«Pido por» o «Doy gracias por», con sus palabras', async ({ page }) => {
    await abrir(page); await abrirLista(page);
    const hoja = page.locator('#intenciones'), guardar = hoja.getByRole('button', { name: 'Guardar' });
    await expect(hoja.getByRole('button', { name: 'Rezar ahora' })).toHaveCount(0);
    await expect(hoja.getByRole('button', { name: 'Pido por' })).toHaveAttribute('aria-pressed', 'true');
    await expect(guardar).toHaveClass(/primary/);
    await guardar.click();
    await expect(hoja.getByRole('alert')).toHaveText('Escribe por qué pides.');
    await hoja.getByRole('textbox', { name: 'Pido por' }).fill('  por la salud   de Pepa ');
    await expect(hoja.getByRole('alert')).toBeEmpty();
    await guardar.click();
    await expect(hoja.locator('#inEstado')).toHaveText('Guardada en «Pido por».');
    await expect(hoja.locator('#inPido li')).toContainText('la salud de Pepa');
    await expect(guardar).not.toHaveClass(/primary/);   // ahora lo principal es rezar
    await hoja.getByRole('button', { name: 'Doy gracias por' }).click();
    await hoja.getByRole('textbox', { name: 'Doy gracias por' }).fill('el examen de Luis');
    await expect(guardar).toHaveClass(/primary/);
    await page.keyboard.press('Enter');   // también se guarda desde el teclado
    await expect(hoja.locator('#inGracias li')).toContainText('el examen de Luis');
    await expect(hoja.getByRole('button', { name: 'Pido por' })).toHaveAttribute('aria-pressed', 'true');
    const TODAS = [{ n: 'el examen de Luis', m: '', g: '2026-12-02' }, { n: 'la salud de Pepa', m: '' }];
    expect(await guardadas(page)).toEqual(TODAS);
    expect(await page.evaluate(() => validarCopia({ app: COPIA_APP, tipo: 'copia', datos: { 'pl-rezo': localStorage.getItem('pl-rezo') } })['pl-rezo'])).toEqual(TODAS);
    // Una de las gracias también se puede cambiar, y conserva su fecha
    await hoja.locator('#inGracias button').click(); await page.locator('#intencion').getByRole('button', { name: 'Cambiar' }).click();
    await page.fill('#in1N', 'el aprobado de Luis'); await page.locator('#intencion').getByRole('button', { name: 'Guardar' }).click();
    expect((await guardadas(page))[0]).toEqual({ n: 'el aprobado de Luis', m: '', g: '2026-12-02' });
  });

  // Lo que está a medias (Juan, 30 dic 2026): solo en este móvil, siete días como mucho
  const medias = page => page.evaluate(() => JSON.parse(localStorage.getItem('pl-intencion-borrador')));
  const SIGUE = 'Aquí sigue lo que estabas escribiendo.';

  test('lo escrito sin guardar no se pierde al cerrar la hoja ni la app; se puede borrar', async ({ page }) => {
    await abrir(page); await abrirLista(page);
    const hoja = page.locator('#intenciones'), gracias = hoja.getByRole('button', { name: 'Doy gracias por' });
    await expect(hoja.getByText(SIGUE)).toBeHidden();
    await gracias.click(); expect(await medias(page)).toBeNull();   // elegir sin escribir no es algo que recordar
    await page.locator('#inN').pressSequentially('a medias'); await page.click('#inX'); await abrirLista(page);
    await expect(page.locator('#inN')).toHaveValue('a medias'); await expect(hoja.getByText(SIGUE)).toBeVisible();
    await page.reload(); await abrirLista(page);
    await expect(page.locator('#inN')).toHaveValue('a medias'); await expect(gracias).toHaveAttribute('aria-pressed', 'true');
    await expect(hoja.getByRole('button', { name: 'Guardar' })).toHaveClass(/primary/);
    expect(await guardadas(page)).toBeNull();
    await hoja.getByRole('button', { name: 'Borrarlo' }).click();
    await expect(page.locator('#inN')).toHaveValue(''); await expect(page.locator('#inN')).toBeFocused(); await expect(hoja.getByText(SIGUE)).toBeHidden();
    expect(await medias(page)).toBeNull();
    // Guardado con el teclado abierto: el móvil puede avisar de un último cambio al soltar la caja, y no reaparece
    await page.locator('#inN').pressSequentially('la salud de Ana'); expect(await medias(page)).not.toBeNull();
    await page.keyboard.press('Enter'); await expect(hoja.locator('#inEstado')).toContainText('Guardada'); expect(await medias(page)).toBeNull();
    await page.click('#inX'); await abrirLista(page); await expect(page.locator('#inN')).toHaveValue('');
    // El teclado del iPhone puede reponer el texto al soltar la caja, y también un poco después
    for (const cuando of ['blur', 'despues']) {
      await page.locator('#inN').pressSequentially('por ' + cuando); await page.click('#inX'); await abrirLista(page); await expect(hoja.getByText(SIGUE)).toBeVisible(); await page.waitForTimeout(450);
      await page.evaluate(c => {
        const t = document.querySelector('#inN'), v = t.value, reponer = () => { t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); };
        t.focus(); if (c === 'blur') t.addEventListener('blur', reponer, { once: true });
        t.form.requestSubmit(); if (c === 'despues') reponer();
      }, cuando);
      await expect(page.locator('#inN')).toHaveValue(''); expect(await medias(page)).toBeNull(); await expect(hoja.getByText(SIGUE)).toBeHidden();
    }
    // Cambiar a «Doy gracias por» con texto se recuerda; y si se borra a mano, la nota se va
    await page.locator('#inN').pressSequentially('el sol'); await gracias.click(); expect((await medias(page)).nueva.gracias).toBe(true);
    await page.click('#inX'); await abrirLista(page); await expect(hoja.getByText(SIGUE)).toBeVisible();
    await page.fill('#inN', ''); await expect(hoja.getByText(SIGUE)).toBeHidden();
  });

  test('un doble toque al entrar no guarda lo que estaba a medias', async ({ page }) => {
    await abrir(page); await abrirLista(page); await page.fill('#inN', 'la salud de An'); await page.click('#inX');
    await page.evaluate(() => { abrirIntenciones(); document.querySelector('#inEscribir form').requestSubmit(); });
    expect(await guardadas(page)).toBeNull(); await expect(page.locator('#inN')).toHaveValue('la salud de An');
    await page.waitForTimeout(450); await page.locator('#intenciones').getByRole('button', { name: 'Guardar' }).click(); await expect(page.locator('#inPido li')).toHaveCount(1);
  });

  test('un cambio sin guardar vuelve en su intención, y no en otra ni en la lista', async ({ page }) => {
    await conLista(page, TRES);
    await abrir(page); await abrirLista(page);
    const una = page.locator('#intencion'), caja = page.locator('#in1N'), abrirla = k => page.locator('#inPido button').nth(k).click();
    const boton = n => una.getByRole('button', { name: n, exact: true });
    await abrirla(0); await boton('Cambiar').click(); await expect(caja).toHaveValue('Mamá, La operación');
    await page.click('#in1X'); expect(await medias(page)).toBeNull();   // mirarla no deja nada
    await abrirla(0); await boton('Cambiar').click(); await caja.fill('Mamá, que ya está en casa'); await page.goBack(); await expect(una).toBeHidden();
    await expect(page.locator('#inEstado')).toHaveText('El cambio en «Mamá» sigue ahí, sin guardar.');   // que no se dé por guardado
    await page.reload(); await abrirLista(page);
    expect(await guardadas(page)).toEqual(TRES); await expect(page.locator('#inN')).toHaveValue('');
    await abrirla(1); await expect(boton('Cambiar')).toBeVisible(); await page.click('#in1X');
    await abrirla(0); await expect(una).toContainText('El cambio que estabas escribiendo sigue aquí, sin guardar.');
    await boton('Seguir con el cambio').click(); await expect(caja).toHaveValue('Mamá, que ya está en casa'); await expect(una.getByText(SIGUE)).toBeVisible();
    await boton('Dejarlo como estaba').click(); await expect(caja).toHaveValue('Mamá, La operación'); expect(await medias(page)).toBeNull();
    await caja.fill('Mamá, en casa'); await boton('Guardar').click(); await expect(una).toBeHidden(); expect(await medias(page)).toBeNull();
    expect((await guardadas(page))[0]).toEqual({ n: 'Mamá, en casa', m: '' });
  });

  test('un cambio a medias acompaña a la intención al dar gracias, y se va al quitarla; «Deshacer» lo devuelve', async ({ page }) => {
    await conLista(page, [{ n: 'Luis', m: '' }]);
    await abrir(page); await abrirLista(page);
    const hoja = page.locator('#intenciones'), una = page.locator('#intencion'), claves = async () => Object.keys(await medias(page) || {});
    await page.locator('#inPido button').click(); await una.getByRole('button', { name: 'Cambiar' }).click(); await page.fill('#in1N', 'Luis y Ana'); await page.click('#in1X');
    await page.locator('#inPido button').click(); await una.getByRole('button', { name: 'Ahora doy gracias por esto' }).click(); expect(await claves()).toEqual(['gracias:luis|']);
    await hoja.getByRole('button', { name: 'Deshacer' }).click(); expect(await claves()).toEqual(['pido:luis|']);
    await page.locator('#inPido button').click(); await una.getByRole('button', { name: 'Quitar' }).click(); expect(await medias(page)).toBeNull();
    await hoja.getByRole('button', { name: 'Deshacer' }).click(); expect(await claves()).toEqual(['pido:luis|']);
  });

  test('salir de un cambio sin guardar no quita el «Deshacer» que hubiera, y el aviso se va cuando ya no es verdad', async ({ page }) => {
    await conLista(page, [{ n: 'Luis', m: '' }, { n: 'Ana', m: '' }]);
    await abrir(page); await abrirLista(page);
    const hoja = page.locator('#intenciones'), una = page.locator('#intencion'), estado = page.locator('#inEstado'), fila = n => page.locator('#inPido button', { hasText: n }).click(), AVISO = 'El cambio en «Luis» sigue ahí, sin guardar.';
    await fila('Ana'); await una.getByRole('button', { name: 'Quitar' }).click();
    await fila('Luis'); await una.getByRole('button', { name: 'Cambiar' }).click(); await page.fill('#in1N', 'Luis y Eva'); await page.click('#in1X');
    await expect(estado).toContainText(AVISO); await expect(estado).toContainText('Has quitado «Ana».');
    await fila('Luis'); await una.getByRole('button', { name: 'Seguir con el cambio' }).click(); await page.click('#in1X'); await expect(estado.locator('.in-aviso')).toHaveCount(1);
    await fila('Luis'); await una.getByRole('button', { name: 'Seguir con el cambio' }).click(); await una.getByRole('button', { name: 'Dejarlo como estaba' }).click(); await page.click('#in1X');
    await expect(estado).not.toContainText(AVISO);
    await hoja.getByRole('button', { name: 'Deshacer' }).click(); await expect(page.locator('#inPido li')).toHaveCount(2);
    // Con los botones: lo que se escribe después de dar gracias vuelve con ella al deshacer
    await fila('Luis'); await una.getByRole('button', { name: 'Ahora doy gracias por esto' }).click();
    await page.locator('#inGracias button').click(); await una.getByRole('button', { name: 'Cambiar' }).click(); await page.fill('#in1N', 'Luis, ya en casa'); await page.click('#in1X');
    await hoja.getByRole('button', { name: 'Deshacer' }).click(); await fila('Luis'); await una.getByRole('button', { name: 'Seguir con el cambio' }).click(); await expect(page.locator('#in1N')).toHaveValue('Luis, ya en casa');
  });

  test('la lista dice qué intención tiene un cambio sin guardar, también al volver a abrir la app', async ({ page }) => {
    const LARGA = 'la salud de toda la familia de Pepa, que está pasando unos días muy difíciles en el hospital';
    await conLista(page, [{ n: LARGA, m: '' }, { n: 'Luis', m: 'el examen' }]);
    await abrir(page); await abrirLista(page);
    const una = page.locator('#intencion'), filas = page.locator('#inPido button'), estado = page.locator('#inEstado'), SIN = 'Cambio sin guardar';
    await expect(page.locator('#inPido')).not.toContainText(SIN);
    await filas.nth(1).click(); await una.getByRole('button', { name: 'Cambiar' }).click(); await page.fill('#in1N', 'Luis y Ana'); await page.click('#in1X');
    await expect(filas.nth(1)).toContainText(SIN); await expect(filas.nth(0)).not.toContainText(SIN); await expect(filas.nth(1)).toBeFocused();   // se vuelve al mismo sitio
    await page.reload(); await abrirLista(page); await expect(filas.nth(1)).toContainText(SIN); await expect(filas.nth(1)).toContainText('el examen');
    // Lo primero que se ofrece es seguir con él
    await filas.nth(1).click(); await expect(page.locator('#in1C button').first()).toHaveText('Seguir con el cambio');
    await una.getByRole('button', { name: 'Seguir con el cambio' }).click(); await una.getByRole('button', { name: 'Dejarlo como estaba' }).click(); await page.click('#in1X');
    await expect(page.locator('#inPido')).not.toContainText(SIN);
    // Una frase larga se cita recortada: el aviso no tapa la lista
    await filas.nth(0).click(); await una.getByRole('button', { name: 'Cambiar' }).click(); await page.fill('#in1N', 'otra cosa'); await page.click('#in1X');
    await expect(estado).toHaveText('El cambio en «la salud de toda la familia de Pepa, que…» sigue ahí, sin guardar.');
    await filas.nth(0).click(); await una.getByRole('button', { name: 'Quitar' }).click(); await expect(estado).toContainText('Has quitado «la salud de toda la familia de Pepa, que…».');
    // Ni un emoji partido ni una cita casi vacía
    expect(await page.evaluate(() => ['🙏'.repeat(60), 'y ' + 'x'.repeat(60), 'corta'].map(inCorta))).toEqual(['🙏'.repeat(41) + '…', 'y ' + 'x'.repeat(39) + '…', 'corta']);
    // Con la hoja abierta en segundo plano más de siete días, la lista no anuncia lo que ya ha caducado
    await filas.nth(0).click(); await una.getByRole('button', { name: 'Cambiar' }).click(); await page.fill('#in1N', 'Luis y Ana'); await page.click('#in1X'); await expect(filas.nth(0)).toContainText(SIN);
    await page.clock.setFixedTime(new Date(await page.evaluate(() => Date.now()) + 8 * 864e5)); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('#inPido')).not.toContainText(SIN); await expect(estado).not.toContainText('sin guardar'); await expect(estado).toContainText('Has quitado');
  });

  test('«Deshacer» no pierde lo escrito después, y dos con la misma frase conservan cada una lo suyo', async ({ page }) => {
    await abrir(page);
    const r = await page.evaluate(() => {
      const L = { n: 'Luis', m: '' }, G = { ...L, g: '2026-12-02' }, b = t => ({ texto: t, gracias: false, cuando: Date.now() }), ver = () => Object.fromEntries(Object.entries(inBorradores()).map(([k, x]) => [k, x.texto]));
      const caso = (antes, despues) => { localStorage.removeItem(IN_BORRADOR); for (const [i, t] of antes) inApuntar(inClave(i), b(t)); const volver = inPasar(L, G), medio = ver(); if (despues !== undefined) inApuntar(inClave(G), despues && b(despues)); volver(); return [medio, ver()]; };
      return [caso([], 'nuevo'), caso([[L, 'viejo']], 'nuevo'), caso([[L, 'viejo']], null), caso([[L, 'uno'], [G, 'otro']]), caso([[G, 'otro']])];
    });
    expect(r).toEqual([[{}, { 'pido:luis|': 'nuevo' }], [{ 'gracias:luis|': 'viejo' }, { 'pido:luis|': 'nuevo' }], [{ 'gracias:luis|': 'viejo' }, {}],
      [{ 'gracias:luis|': 'uno' }, { 'pido:luis|': 'uno', 'gracias:luis|': 'otro' }], [{ 'gracias:luis|': 'otro' }, { 'gracias:luis|': 'otro' }]]);
  });

  test('al quitarla desde Orar también se va su cambio a medias, y «Deshacer» lo devuelve', async ({ page }) => {
    await conLista(page, [{ n: 'Luis', m: '' }]);
    await abrir(page); await page.evaluate(() => inApuntar('pido:luis|', { texto: 'Luis y Ana', gracias: false, cuando: Date.now() }));
    await page.click('#orarHome [aria-label="Orar 2 minutos"]'); for (let k = 0; k < 4; k++) await page.click('#ovSig');
    await page.getByRole('button', { name: 'Quitar de la lista: Luis' }).click(); expect(await medias(page)).toBeNull();
    await page.locator('.ov-deshacer').click(); expect(Object.keys(await medias(page))).toEqual(['pido:luis|']);
  });

  test('lo que está a medias se quita a los siete días, aunque no se abra la hoja, y no entra en la copia de seguridad', async ({ page }) => {
    const HOY = new Date('2026-12-02T10:00:00+01:00').getTime(), poner = x => page.addInitScript(v => { if (!sessionStorage.getItem('ya')) { sessionStorage.setItem('ya', '1'); localStorage.setItem('pl-intencion-borrador', JSON.stringify(v)); } }, x);
    await poner({ nueva: { texto: 'de hace ocho días', gracias: false, cuando: HOY - 8 * 864e5 }, 'pido:luis|': { texto: 'de ayer', gracias: false, cuando: HOY - 864e5 },
      'pido:ana|': { texto: 'con el reloj adelantado', gracias: false, cuando: HOY + 9 * 864e5 }, 'gracias:leo|': { texto: 'de una que ya no está', gracias: true, cuando: HOY }, roto: 3 });
    await conLista(page, [{ n: 'Luis', m: '' }, { n: 'Ana', m: '' }]);
    await abrir(page);
    const queda = await medias(page); expect(Object.keys(queda)).toEqual(['pido:luis|', 'pido:ana|']); expect(queda['pido:ana|'].cuando).toBeLessThanOrEqual(HOY);
    expect(await page.evaluate(() => COPIA_CLAVES.includes('pl-intencion-borrador'))).toBe(false);
    await abrirLista(page); await expect(page.locator('#inN')).toHaveValue(''); await page.click('#inX');
    // También al volver a la app después de días en segundo plano, sin cargarla de nuevo
    await page.clock.setFixedTime(new Date(HOY + 6.5 * 864e5)); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(Object.keys(await medias(page))).toEqual(['pido:ana|']);
    await page.clock.setFixedTime(new Date(HOY + 8 * 864e5)); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(await medias(page)).toBeNull();
  });

  test('con la lista larga, «Rezar ahora» sigue a la vista', async ({ page }) => {
    await conLista(page, Array.from({ length: 20 }, (_, k) => ({ n: 'Intención ' + k, m: '' })));
    await abrir(page); await abrirLista(page);
    await expect(page.locator('#inRezar')).toBeInViewport({ ratio: 1 });
  });

  test('en «Orar» se añade con una frase y no hay WhatsApp', async ({ page }) => {
    await conLista(page, [{ n: 'Luis', m: 'Busca trabajo' }]);
    await abrir(page);
    await page.click('#orarHome [aria-label="Orar 2 minutos"]');
    for (let k = 0; k < 4; k++) await page.click('#ovSig');
    await page.locator('.ov-add').getByLabel('Pido por').fill('mi casa'); await page.locator('.ov-add button').click();
    await expect(page.locator('.ov-lista li')).toHaveCount(2);
    await expect(page.locator('.ov-lista a')).toHaveCount(0);
  });

  test('los avisos de error se leen también de noche', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await abrir(page);
    await page.evaluate(() => msg('Prueba', true));
    expect(await page.locator('#toast').evaluate(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor])).toEqual(['rgb(255, 255, 255)', 'rgb(140, 29, 24)']);
  });

  test('añadir, repetida, dar gracias con animación y quitar con «Deshacer»', async ({ page }) => {
    await conLista(page, [{ n: 'Luis', m: '' }]);
    await abrir(page);
    const fila = page.locator('#orarHome .orar-intenciones'), hoja = page.locator('#intenciones'), una = page.locator('#intencion');
    await expect(fila).toContainText('Pides por 1'); await expect(fila).not.toContainText('Das gracias');   // solo lo que hay: un cero señala lo que falta (A51)
    await abrirLista(page);
    await page.fill('#inN', 'luis'); await hoja.getByRole('button', { name: 'Guardar' }).click();
    await expect(hoja.locator('.in-fallo')).toHaveText('Ya la tienes en la lista.');
    await page.fill('#inN', 'la salud de Ana'); await hoja.getByRole('button', { name: 'Guardar' }).click();
    await expect(hoja.locator('#inPido li')).toHaveCount(2);
    await hoja.getByRole('button', { name: 'la salud de Ana' }).click();
    await una.getByRole('button', { name: 'Ahora doy gracias por esto' }).click();
    const agr = hoja.locator('#inGracias li').first();
    await expect(agr).toContainText('Ana');
    await expect(agr).toHaveClass(/brilla/);
    await expect(agr.locator('.gracias-txt')).toHaveText('Gracias, Señor');
    await expect(agr.locator('.chispa')).toHaveCount(6);
    await hoja.getByRole('button', { name: 'Luis' }).click();
    await una.getByRole('button', { name: 'Quitar' }).click();
    await expect(hoja.locator('#inEstado')).toContainText('Has quitado «Luis».');
    expect(await guardadas(page)).toEqual([{ n: 'la salud de Ana', m: '', g: '2026-12-02' }]);
    await hoja.getByRole('button', { name: 'Deshacer' }).click();
    await expect(hoja.locator('#inPido li')).toHaveCount(1);
    expect(await guardadas(page)).toEqual([{ n: 'la salud de Ana', m: '', g: '2026-12-02' }, { n: 'Luis', m: '' }]);
    await hoja.getByRole('button', { name: 'Cerrar' }).click();
    await expect(fila).toContainText('Pides por 1 · Das gracias por 1');
  });

  test('cambiar una intención conserva su sitio y lo elegido para el Rosario', async ({ page }) => {
    await conLista(page, TRES);
    await page.addInitScript(() => { localStorage.setItem('pl-rosario-elegidas', JSON.stringify(['mama|la operacion'])); localStorage.setItem('pl-rosario-reparto', JSON.stringify({ 'mama|la operacion': 3 })); });
    await abrir(page); await abrirLista(page);
    await page.locator('#inPido button').first().click();
    await page.locator('#intencion').getByRole('button', { name: 'Cambiar' }).click();
    await expect(page.locator('#in1N')).toHaveValue('Mamá, La operación');   // las de antes, con motivo aparte, se juntan
    await page.fill('#in1N', 'los abuelos');
    await page.click('#intencion .btn.primary');
    await expect(page.locator('#intencion .in-fallo')).toHaveText('Ya la tienes en la lista.');   // no se junta con otra sin querer
    await page.fill('#in1N', 'la salud de Mamá');
    await page.click('#intencion .btn.primary');
    await expect(page.locator('#inPido li').first()).toContainText('la salud de Mamá');
    expect(await guardadas(page)).toEqual([{ n: 'la salud de Mamá', m: '' }, ...TRES.slice(1)]);
    expect(await page.evaluate(() => [guardado('pl-rosario-elegidas'), guardado('pl-rosario-reparto')])).toEqual([['la salud de mama|'], { 'la salud de mama|': 3 }]);
  });

  test('«Atrás» del móvil vuelve de una intención a la lista, y después a Hoy', async ({ page }) => {
    await conLista(page, TRES);
    await abrir(page); await abrirLista(page);
    await page.locator('#inPido button').first().click();
    await expect(page.locator('#intencion')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#intencion')).toBeHidden(); await expect(page.locator('#intenciones')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#intenciones')).toBeHidden(); await expect(page.locator('#orarHome')).toBeVisible();
  });

  test('«Rezar ahora»: de una en una, con final, y vuelve a Hoy sin dejar pasos de más', async ({ page }) => {
    await conLista(page, [...TRES, { n: 'Marta', m: '', g: '2026-12-01' }]);
    const errores = await abrir(page);
    const pasos = await page.evaluate(() => history.length);
    await abrirLista(page);
    await page.getByRole('button', { name: 'Rezar ahora' }).click();
    const ov = page.locator('#orar'), amen = ov.getByRole('button', { name: /^Amén/ });
    await expect(page.locator('#intenciones')).toBeHidden();
    await expect(ov).toContainText('1 de 4');
    await expect(ov.getByRole('heading')).toHaveText('Señor, te pido por Mamá');
    await expect(ov.getByRole('heading')).toBeFocused();
    await expect(ov).toContainText('La operación');
    await expect(ov.getByRole('button', { name: 'A+, letra más grande' })).toBeVisible();
    await page.waitForTimeout(450); await amen.dblclick();   // un doble toque no se salta a nadie
    await expect(ov.getByRole('heading')).toHaveText('Señor, te pido por Luis');   // «Por Luis» no se lee «por Por Luis»
    await page.waitForTimeout(450); await amen.click();
    await expect(ov.getByRole('heading')).toHaveText('Señor, te pido por Los abuelos');
    await page.waitForTimeout(450); await amen.click();
    await expect(ov.getByRole('heading')).toHaveText('Señor, te doy gracias por Marta');
    await page.waitForTimeout(450); await amen.click();
    await expect(ov.getByRole('heading')).toHaveText('En tus manos, Señor.');
    await page.waitForTimeout(450); await ov.getByRole('button', { name: 'Volver a mi día, en paz' }).click();
    await expect(ov).toBeHidden();
    await expect(page.locator('#orarHome')).toBeVisible();
    expect(await page.evaluate(() => [history.state, history.length])).toEqual([null, pasos + 1]);
    // La oración de siempre no hereda nada de esta
    await page.click('#orarHome [aria-label="Orar 2 minutos"]');
    await expect(ov).not.toHaveClass(/solas/); await expect(page.locator('#asPie')).toHaveCount(0); await expect(page.locator('#ovSig')).toBeVisible();
    expect(errores).toEqual([]);
  });

  test('«Atrás» a mitad de «Rezar ahora» lleva a Hoy', async ({ page }) => {
    await conLista(page, TRES);
    await abrir(page); await abrirLista(page);
    await page.click('#inRezar'); await expect(page.locator('#orar')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('#intenciones')).toBeHidden();
    await expect(page.locator('#orarHome')).toBeVisible();
  });

  test('con «reducir movimiento» no hay chispas', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await conLista(page, [{ n: 'Luis', m: '' }]);
    await abrir(page); await abrirLista(page);
    await page.locator('#inPido button').click();
    await page.getByRole('button', { name: 'Ahora doy gracias por esto' }).click();
    await expect(page.locator('#inGracias li').first()).toContainText('Gracias, Señor');
    await expect(page.locator('#inGracias .chispa')).toHaveCount(0);
  });

  for (const tema of ['light', 'dark']) test(`accesible y sin nada cortado a 360 px con la letra al máximo (${tema})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await conLista(page, [...TRES, { n: 'Electroencefalogramas pendientes de Ana', m: 'Que todo salga bien y no tenga que volver al hospital' }, { n: 'Marta', m: '', g: '2026-12-01' }]);
    await abrir(page);
    await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
    const bien = async (sel, donde) => {
      await page.waitForTimeout(300);
      expect(await page.evaluate(async s => (await axe.run(s, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(' | ')), sel), donde).toEqual([]);
      expect(await page.locator(sel).evaluate(d => d.scrollWidth - d.clientWidth), donde).toBeLessThanOrEqual(1);
      expect(await page.locator(sel).evaluate(d => [...d.querySelectorAll('button,input,textarea')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.outerHTML.slice(0, 80))), donde).toEqual([]);
    };
    await abrirLista(page); await bien('#intenciones', 'lista');
    await page.locator('#inPido button').last().click(); await bien('#intencion', 'una intención');
    await page.getByRole('button', { name: 'Cambiar' }).click(); await bien('#intencion', 'cambiar');
    await page.fill('#in1N', 'Las pruebas de Ana, que ya tienen fecha'); await page.click('#in1X'); await bien('#intenciones', 'la lista con un cambio sin guardar');
    await page.locator('#inPido button').last().click(); await bien('#intencion', 'con un cambio a medias');
    await page.getByRole('button', { name: 'Seguir con el cambio' }).click(); await bien('#intencion', 'seguir con el cambio'); await page.click('#in1X');
    await page.fill('#inN', 'la entrevista de Luis'); await page.click('#inX'); await abrirLista(page); await bien('#intenciones', 'con algo a medias');
    await page.locator('#inPido button').first().click(); await page.getByRole('button', { name: 'Quitar', exact: true }).click(); await bien('#intenciones', 'con «Deshacer»');
    await page.click('#inRezar'); await expect(page.locator('#orar')).toBeVisible(); await bien('#orar', 'rezar');
  });
});

test.describe('Lo de hoy y lo de ayer', () => {
  const AYER = () => {
    if (localStorage.getItem('pl-orar')) return;
    localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-01': { min: 5, temas: ['salud', 'trabajo'], det: { salud: 'la operación de mi madre', trabajo: 'la reunión del lunes' } } }));
    localStorage.setItem('pl-orar-temas', JSON.stringify(['salud']));
    localStorage.setItem('pl-orar-temas-dia', JSON.stringify('2026-12-01'));
    localStorage.setItem('pl-orar-detalle', JSON.stringify({ salud: 'la operación de mi madre', trabajo: 'la reunión del lunes' }));
  };
  const chip = (page, t) => page.locator('.ov-chips button', { hasText: new RegExp('^' + t + '$') });
  const concretar = (page, t) => page.locator('.ov-linea', { hasText: t }).locator('textarea');

  test('cada día en blanco, con «Sigue» y «Dar gracias» para lo de ayer', async ({ page }) => {
    await page.addInitScript(AYER);
    await abrir(page);
    await page.click('#orarHome [aria-label="Orar 2 minutos"]'); await page.click('#ovSig');
    await expect(chip(page, 'Salud')).toHaveAttribute('aria-pressed', 'false');
    const filas = page.locator('.ov-ayer-fila');
    await expect(page.locator('.ov-ayer h3')).toHaveText('Ayer pusiste en sus manos');
    await expect(filas).toHaveCount(2);
    await filas.nth(0).getByRole('button', { name: 'Sigue' }).click();
    await expect(chip(page, 'Salud')).toHaveAttribute('aria-pressed', 'true');
    await expect(concretar(page, 'Salud')).toHaveValue('la operación de mi madre');
    await filas.nth(1).getByRole('button', { name: 'Dar gracias' }).click();
    await expect(filas.nth(1)).toHaveClass(/brilla/);
    await expect(chip(page, 'Dar gracias')).toHaveAttribute('aria-pressed', 'true');
    await expect(concretar(page, 'Dar gracias')).toHaveValue('la reunión del lunes');
    await filas.nth(1).getByRole('button', { name: 'Cambiar' }).click();
    await expect(chip(page, 'Dar gracias')).toHaveAttribute('aria-pressed', 'false');
    // El mismo día se conserva lo marcado
    await page.goBack();
    await page.click('#orarHome [aria-label="Orar 2 minutos"]'); await page.click('#ovSig');
    await expect(chip(page, 'Salud')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.ov-ayer-fila').nth(0)).toContainText('Lo sigues llevando hoy');
  });

  test('al elegir un tema otro día, la línea está vacía; lo de ayer solo vuelve con «Sigue»', async ({ page }) => {
    await page.addInitScript(AYER);
    await abrir(page);
    await page.click('#orarHome [aria-label="Orar 2 minutos"]'); await page.click('#ovSig');
    const fila = page.locator('.ov-ayer-fila').nth(0);
    await chip(page, 'Salud').click();
    await expect(concretar(page, 'Salud')).toHaveValue('');
    await expect(fila).not.toContainText('Lo sigues llevando hoy');                   // con la línea vacía, lo de ayer aún se puede recuperar
    await fila.getByRole('button', { name: 'Sigue' }).click();
    await expect(concretar(page, 'Salud')).toHaveValue('la operación de mi madre');
    await fila.getByRole('button', { name: 'Cambiar' }).click();
    await chip(page, 'Salud').click();
    await expect(concretar(page, 'Salud')).toHaveValue('');
  });

  test('el mismo día, lo que se dejó sin elegir no vuelve en la oración siguiente', async ({ page }) => {
    await abrir(page);
    const temas = async () => { await page.click('#orarHome [aria-label="Orar 2 minutos"]'); await page.click('#ovSig'); };
    await temas();
    await chip(page, 'Familia').click(); await concretar(page, 'Familia').fill('el examen de Ana');
    await chip(page, 'Familia').click(); await chip(page, 'Familia').click();          // un toque sin querer no borra lo escrito
    await expect(concretar(page, 'Familia')).toHaveValue('el examen de Ana');
    await chip(page, 'Familia').click(); await page.click('#ovAlt');                  // sin nada elegido, «Nada en especial»
    await page.goBack();
    await page.click('#orarHome [aria-label="Orar 2 minutos"]');
    await page.getByRole('button', { name: 'Empezar de nuevo' }).click(); await page.click('#ovSig');   // quedó a medias: pregunta (A34)
    await chip(page, 'Familia').click();
    await expect(concretar(page, 'Familia')).toHaveValue('');
  });

  test('al cerrar el día se puede dar gracias por lo de esta mañana', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('pl-orar')) localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-06': { min: 5, temas: ['salud'], det: { salud: 'la operación' } } }));
    });
    await abrir(page, { hoy: new Date('2026-12-06T22:30:00+01:00') });
    await page.click('#orarHome .orar-go'); await page.click('#ovSig');
    const li = page.locator('.ov-recuerda li').first();
    await li.getByRole('button', { name: 'Dar gracias' }).click();
    await expect(li).toContainText('Gracias, Señor');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-orar'))['2026-12-06'].agradecido)).toEqual(['salud']);
    expect(await page.evaluate(() => loDeAyer('2026-12-07'))).toEqual([]);
  });

  test('Orar: al quitar una intención queda «Deshacer» en su sitio, y la devuelve tal como estaba', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await page.addInitScript(() => { localStorage.setItem('pl-fs', '26'); localStorage.setItem('pl-rezo', JSON.stringify([{ n: 'Ana' }, { n: 'la salud de Pepa', m: '' }, { n: 'Luis' }])); });
    await abrir(page);
    await page.evaluate(async () => { await abrirOrar(2); paso(orar.pasos.indexOf('rezo')); });
    const filas = page.locator('.ov-lista li'), antes = await page.evaluate(() => JSON.stringify(misIntenciones()));
    await page.getByRole('button', { name: 'Quitar de la lista: la salud de Pepa' }).click();
    await expect(filas).toHaveCount(3); await expect(filas.nth(1)).toContainText('Has quitado «la salud de Pepa».');
    expect(await page.evaluate(() => pidoPor().map(p => p.n))).toEqual(['Ana', 'Luis']);   // se quita de verdad: si no se deshace, no vuelve
    const b = page.getByRole('button', { name: 'Deshacer: volver a poner la salud de Pepa' });
    await expect(b).toBeFocused(); expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.querySelector('#ovC')?.scrollWidth > innerWidth || document.documentElement.scrollWidth > innerWidth)).toBe(false);
    const r = await new (require('@axe-core/playwright').AxeBuilder)({ page }).include('.ov-lista').analyze(); expect(r.violations.map(v => v.id)).toEqual([]);
    await b.click();
    expect(await page.evaluate(() => JSON.stringify(misIntenciones()))).toBe(antes);
    await expect(filas.nth(1)).toContainText('la salud de Pepa'); await expect(page.locator('.ov-quitada')).toHaveCount(0);
    // La última, y la única: el aviso también sale; y al añadir otra desaparece sin perder nada
    for (const n of ['Luis', 'la salud de Pepa', 'Ana']) await page.getByRole('button', { name: `Quitar de la lista: ${n}` }).click();
    await expect(filas).toHaveCount(1); await expect(filas.first()).toContainText('Has quitado «Ana».');
    await page.fill('.ov-add input', 'Marta'); await page.click('.ov-add button');
    await expect(page.locator('.ov-quitada')).toHaveCount(0); expect(await page.evaluate(() => pidoPor().map(p => p.n))).toEqual(['Marta']);
  });

  test('«Rezo por» usa «Mis intenciones»: sin las agradecidas y sin repetidas', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('pl-rezo')) localStorage.setItem('pl-rezo', JSON.stringify([{ n: 'Vieja', m: '', g: '2026-12-01' }, { n: 'Luis', m: '' }]));
    });
    await abrir(page);
    await page.click('#orarHome [aria-label="Orar 2 minutos"]');
    for (let k = 0; k < 4; k++) await page.click('#ovSig');
    await expect(page.locator('.ov-lista li')).toHaveCount(1);
    await expect(page.locator('.ov-lista li')).toContainText('Luis');
    await page.locator('.ov-add').getByLabel('Pido por').fill('luis'); await page.locator('.ov-add button').click();
    await expect(page.locator('#toast')).toHaveText('Ya la tienes en la lista.');
    await expect(page.locator('.ov-lista li')).toHaveCount(1);
  });
});

test.describe('Seguir donde lo dejaste', () => {
  const orarA = (page, p) => page.evaluate(async p => { await abrirOrar(5); paso(orar.pasos.indexOf(p)); }, p);
  const auditarCapa = async page => { const r = await new (require('@axe-core/playwright').AxeBuilder)({ page }).include('#orar').analyze(); expect(r.violations.map(v => v.id)).toEqual([]); };

  test('Rosario: al volver el mismo día sigue en su misterio y su cuenta, aunque se cierre la app', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await abrir(page);
    await page.click('.orar-rosario'); await expect(page.getByRole('button', { name: 'Seguir desde ahí' })).toHaveCount(0);
    for (let k = 0; k < 3; k++) await page.click('#ovSig');
    for (let k = 0; k < 4; k++) await page.click('.rs-tap');
    await page.reload(); await page.click('.orar-rosario');
    await expect(page.locator('#ovC h2')).toHaveText('Aquí sigue tu Rosario.'); await expect(page.locator('#ovC h2')).toBeFocused();
    await expect(page.locator('#ovC')).toContainText('Lo dejaste en el tercer misterio.');
    await page.waitForTimeout(700); await auditarCapa(page);
    for (const n of ['Seguir desde ahí', 'Empezar de nuevo']) { const b = page.getByRole('button', { name: n }); await expect(b).toBeInViewport({ ratio: 1 }); expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44); }
    await page.getByRole('button', { name: 'Seguir desde ahí' }).click();
    await expect(page.locator('#ovPaso')).toContainText('Tercer misterio');
    expect(await page.evaluate(() => orar.rosario.cuenta)).toEqual([0, 0, 4, 0, 0]);
    await expect(page.locator('#ovSig')).toBeVisible();
    for (let k = 0; k < 3; k++) await page.click('#ovSig');   // al terminarlo ya no queda nada a medias
    expect(await page.evaluate(() => localStorage.getItem('pl-a-medias'))).toBeNull();
  });

  test('Rosario: «Empezar de nuevo» empieza de cero; al día siguiente no queda nada', async ({ page }) => {
    await abrir(page);
    const dejar = async () => { await page.click('#ovSig'); await page.click('#ovSig'); await page.click('.rs-tap'); await page.keyboard.press('Escape'); await page.evaluate(() => cerrarOrar()); };
    await page.click('.orar-rosario'); await dejar();
    await page.click('.orar-rosario'); await page.getByRole('button', { name: 'Empezar de nuevo' }).click();
    await expect(page.locator('#ovC h2')).toContainText('Misterios'); expect(await page.evaluate(() => orar.rosario.cuenta)).toEqual([0, 0, 0, 0, 0]);
    expect(await page.evaluate(() => localStorage.getItem('pl-a-medias'))).toBeNull();
    await dejar(); expect(await page.evaluate(() => localStorage.getItem('pl-a-medias'))).not.toBeNull();
    await page.clock.setFixedTime(new Date(HOY.getTime() + 864e5)); await page.reload();
    await expect(page.locator('.orar-rosario')).toBeVisible({ timeout: 20000 });
    expect(await page.evaluate(() => localStorage.getItem('pl-a-medias'))).toBeNull();
    await page.click('.orar-rosario'); await expect(page.getByRole('button', { name: 'Seguir desde ahí' })).toHaveCount(0);
  });

  test('Orar: sigue en el paso donde se dejó, con el tiempo elegido entonces; al terminar no queda nada', async ({ page }) => {
    await abrir(page);
    await orarA(page, 'temas'); await page.evaluate(() => cerrarOrar());
    await page.evaluate(() => abrirOrar(2)); await expect(page.getByRole('button', { name: 'Seguir desde ahí' })).toHaveCount(0);   // antes de «La Palabra» no hay nada que seguir
    await page.evaluate(() => cerrarOrar());
    await orarA(page, 'hoy'); await page.evaluate(() => cerrarOrar());
    await page.evaluate(() => abrirOrar(2));
    await expect(page.locator('#ovC')).toContainText('La dejaste en «En silencio».');
    await page.getByRole('button', { name: 'Seguir desde ahí' }).click();
    await expect(page.locator('#ovPaso')).toHaveText('En silencio'); expect(await page.evaluate(() => orar.min)).toBe(5);
    await page.click('#ovSig'); await page.click('#ovSig');
    expect(await page.evaluate(() => localStorage.getItem('pl-a-medias'))).toBeNull();
    // Cerrar el día no se mezcla con la oración de la mañana
    await page.evaluate(() => cerrarOrar()); await orarA(page, 'rezo'); await page.evaluate(() => cerrarOrar());
    await page.evaluate(() => abrirOrar(2, true)); await expect(page.getByRole('button', { name: 'Seguir desde ahí' })).toHaveCount(0);
  });

  test('lo guardado que no tiene sentido se ignora', async ({ page }) => {
    await abrir(page);
    for (const x of ['"x"', '{"dia":"HOY","rosario":{"tipo":"nada","m":9}}', '{"dia":"HOY","rosario":{"tipo":"gozosos","m":2,"cuenta":[1,99]},"orar":{"p":"final"}}']) {
      await page.evaluate(x => localStorage.setItem('pl-a-medias', x.replace('HOY', todayISO())), x);
      await page.click('.orar-rosario'); await expect(page.getByRole('button', { name: 'Seguir desde ahí' })).toHaveCount(0);
      await page.evaluate(() => cerrarOrar());
    }
  });
});

test.describe('Rosario: ofrecido por', () => {
  const DOM = new Date('2026-12-06T10:00:00+01:00');
  const DOS = () => { if (!localStorage.getItem('pl-rezo')) localStorage.setItem('pl-rezo', JSON.stringify([{ n: 'Luis', m: '' }, { n: 'Ana', m: '' }])); };
  const radio = (page, n) => page.getByRole('radio', { name: n });

  test('por todas: una por misterio y petición en los que quedan libres', async ({ page }) => {
    await page.addInitScript(DOS);
    await abrir(page, { hoy: DOM });
    await page.click('.orar-rosario');
    await expect(page.getByRole('radio')).toHaveCount(3);
    await expect(radio(page, 'Todas mis intenciones')).toHaveAttribute('aria-checked', 'true');
    await page.click('#ovSig');
    await expect(page.locator('.rs-ofr')).toHaveText('Lo ofreces por Luis');
    await page.click('#ovSig'); await page.click('#ovSig');
    await expect(page.locator('#ovPaso')).toHaveText('Tercer misterio glorioso');
    await expect(page.locator('.rs-ofr')).toHaveCount(0);
    await expect(page.locator('.rs-peticion')).toContainText('Que el Espíritu Santo nos dé valor para vivir y compartir nuestra fe.');
  });

  test('«Por los que rezamos» se recuerda y pone petición en los cinco', async ({ page }) => {
    await page.addInitScript(DOS);
    await abrir(page, { hoy: DOM });
    await page.click('.orar-rosario');
    await radio(page, 'Por los que rezamos este Rosario').click();
    await page.click('#ovSig');
    await expect(page.locator('.rs-peticion')).toContainText('Que la alegría de Cristo resucitado venza nuestros miedos y tristezas.');
    await expect(page.locator('.rs-ofr')).toHaveCount(0);
    await page.goBack();
    await page.click('.orar-rosario');
    await expect(radio(page, 'Por los que rezamos este Rosario')).toHaveAttribute('aria-checked', 'true');
  });

  test('elegir algunas y cambiar el reparto', async ({ page }) => {
    await page.addInitScript(DOS);
    await abrir(page, { hoy: DOM });
    await page.click('.orar-rosario');
    await radio(page, 'Elegir algunas').click();
    await page.locator('.rs-elegir button', { hasText: 'Ana' }).click();
    await page.locator('.rs-reparto summary').click();
    await page.locator('.rs-mover', { hasText: 'Ana' }).locator('select').selectOption('4');
    await expect(page.locator('.rs-reparto-m li').nth(4)).toContainText('Ana');
    await expect(page.locator('.rs-reparto-m li').nth(0)).toContainText('Petición');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-rosario-reparto')))).toEqual({ 'ana|': 4 });
    await page.click('#ovSig');
    await expect(page.locator('.rs-peticion')).toBeVisible();
    await page.click('#ovSig'); await page.click('#ovSig'); await page.click('#ovSig'); await page.click('#ovSig');
    await expect(page.locator('.rs-ofr')).toHaveText('Lo ofreces por Ana');
  });

  test('sin intenciones no se pregunta y cada misterio lleva su petición', async ({ page }) => {
    await abrir(page, { hoy: DOM });
    await page.click('.orar-rosario');
    await expect(page.getByRole('radio')).toHaveCount(0);
    await page.click('#ovSig');
    await expect(page.locator('.rs-peticion')).toContainText('Por los que rezamos este Rosario');
  });
});

test.describe('Mis intenciones: arreglos de la revisión', () => {
  test('la medianoche durante la oración no borra lo elegido', async ({ page }) => {
    await abrir(page, { hoy: new Date('2026-12-02T23:58:00+01:00') });
    await page.click('#orarHome [aria-label="Orar 2 minutos"]'); await page.click('#ovSig');
    await page.locator('.ov-chips button', { hasText: /^Salud$/ }).click();
    await page.clock.setFixedTime(new Date('2026-12-03T00:01:00+01:00'));
    for (let k = 0; k < 4; k++) await page.click('#ovSig');
    await expect(page.locator('.ov-amen')).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-orar'))['2026-12-02'].temas)).toEqual(['salud']);
  });

  test('un día nuevo limpia el agradecimiento de ayer y «Dar gracias» de lo de ayer se marca bien', async ({ page }) => {
    await page.addInitScript(() => {
      if (localStorage.getItem('pl-orar')) return;
      localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-01': { min: 5, temas: ['salud', 'gracias'], det: { salud: 'la operación de mi madre en el hospital', gracias: 'el aprobado de Ana en el examen' } } }));
      localStorage.setItem('pl-orar-temas', JSON.stringify(['salud', 'gracias']));
      localStorage.setItem('pl-orar-temas-dia', JSON.stringify('2026-12-01'));
      localStorage.setItem('pl-orar-detalle', JSON.stringify({ salud: 'la operación de mi madre en el hospital', gracias: 'el aprobado de Ana en el examen' }));
    });
    await abrir(page);
    await page.click('#orarHome [aria-label="Orar 2 minutos"]'); await page.click('#ovSig');
    const fila = page.locator('.ov-ayer-fila').first();
    await fila.getByRole('button', { name: 'Dar gracias' }).click();
    await expect(fila).toContainText('Das gracias por esto hoy');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-orar-detalle')).gracias)).toBe('la operación de mi madre en el hospital');
    await fila.getByRole('button', { name: 'Cambiar' }).click();
    await expect(page.locator('.ov-chips button', { hasText: /^Dar gracias$/ })).toHaveAttribute('aria-pressed', 'false');
  });

  test('orar después de cerrar el día no olvida lo agradecido por la noche', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('pl-orar')) localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-06': { min: 5, temas: ['salud'], det: { salud: 'x' }, agradecido: ['salud'] } }));
    });
    await abrir(page, { hoy: new Date('2026-12-06T22:30:00+01:00') });
    await page.evaluate(() => { marcarTemasHoy(['salud']); marcarOrado('2026-12-06', 2); });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-orar'))['2026-12-06'].agradecido)).toEqual(['salud']);
  });

  test('las repetidas de antes se unen, y la copia conserva lo agradecido sin duplicar', async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('pl-rezo')) localStorage.setItem('pl-rezo', JSON.stringify([{ n: 'Luis', m: '' }, { n: 'luís', m: '' }])); });
    await abrir(page);
    expect(await page.evaluate(() => misIntenciones())).toEqual([{ n: 'Luis', m: '' }]);
    const d = await page.evaluate(() => validarCopia({ app: COPIA_APP, tipo: 'copia', datos: { 'pl-rezo': JSON.stringify([{ n: 'Ana', m: '', g: '2026-12-01' }]) } }));
    expect(d['pl-rezo']).toEqual([{ n: 'Ana', m: '', g: '2026-12-01' }]);
  });
});

test.describe('Hojas', () => {
  // La × salía con un cuadro rojo (la marca de foco) nada más abrir la hoja (Juan, 26 dic 2026)
  test('al abrir una hoja, el foco va al título y la × no sale recuadrada', async ({ page }) => {
    await abrir(page);
    for (const id of ['share', 'guardadas', 'privacidad', 'intenciones', 'intencion', 'eventos', 'recibir', 'evento']) {
      const hoja = page.locator('#' + id);
      await hoja.evaluate(d => d.showModal());
      const titulo = hoja.locator('.sh-head h2');
      await expect(titulo, id).toBeFocused();
      expect(await titulo.evaluate(e => getComputedStyle(e).outlineStyle), id).toBe('none');
      // Con teclado, la × sigue mostrando su marca
      await page.keyboard.press('Tab');
      await expect(hoja.locator('.sh-head .x'), id).toBeFocused();
      expect(await hoja.locator('.sh-head .x').evaluate(e => getComputedStyle(e).outlineStyle), id).toBe('solid');
      await hoja.evaluate(d => d.close());
    }
  });

  test('con una hoja abierta, el fondo no se desplaza', async ({ page }) => {
    await abrir(page);
    const fondo = () => page.evaluate(() => [getComputedStyle(document.documentElement).overflow, getComputedStyle(document.body).overflow]);
    expect(await fondo()).not.toContain('hidden');
    await page.click('#orarHome .orar-intenciones');
    expect(await fondo()).toEqual(['hidden', 'hidden']);
    expect(await page.locator('#intenciones').evaluate(e => getComputedStyle(e).overscrollBehaviorY)).toBe('contain');
    await page.click('#inX');
    expect(await fondo()).not.toContain('hidden');
  });

  test('«Atrás» del móvil cierra la hoja y no sale de la pantalla', async ({ page }) => {
    await abrir(page);
    // Desde la portada: Atrás cierra la hoja y la portada sigue
    await page.click('#orarHome .orar-intenciones');
    await expect(page.locator('#intenciones')).toHaveAttribute('open', '');
    await page.goBack();
    await expect(page.locator('#intenciones')).not.toHaveAttribute('open', '');
    await expect(page.locator('#orarHome')).toBeVisible();
    // Cerrar con la X no deja un paso de más: Atrás después no hace nada raro
    await page.click('#orarHome .orar-intenciones');
    await page.click('#inX');
    await expect(page.locator('#orarHome')).toBeVisible();
    // Desde el lector: Atrás cierra la hoja de compartir y el lector sigue abierto
    await page.getByRole('button', { name: 'Leer las lecturas' }).click();
    await expect(page.locator('#lector')).toBeVisible();
    await page.click('#shareBtn');
    await expect(page.locator('#share')).toHaveAttribute('open', '');
    await page.goBack();
    await expect(page.locator('#share')).not.toHaveAttribute('open', '');
    await expect(page.locator('#lector')).toBeVisible();
    // Y un segundo Atrás sí vuelve a la portada, como antes
    await page.goBack();
    await expect(page.locator('#lector')).toBeHidden();
  });

  test('las pestañas del lector avisan de que hay más a la derecha', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await abrir(page);
    await page.getByRole('button', { name: 'Leer las lecturas' }).click();
    await expect(page.locator('#rprog')).toHaveClass(/mas-dcha/);
    await page.locator('#rprog').evaluate(e => { e.scrollLeft = e.scrollWidth; });
    await expect(page.locator('#rprog')).not.toHaveClass(/mas-dcha/);
  });
});

test.describe('Camino de Adviento y Cuaresma', () => {
  test('en Adviento, la portada dice la semana, el día y lo que falta, y lleva a cada domingo', async ({ page }) => {
    const errores = await abrir(page);   // 2 de diciembre de 2026: miércoles de la 1.ª semana
    const cm = page.locator('#camino');
    await expect(cm).toBeVisible();
    await expect(cm.locator('h2')).toHaveText('Adviento · 1.ª semana');
    await expect(cm.locator('.cm-dia')).toHaveText('Día 4 de 26');
    await expect(cm.locator('.cm-pie')).toHaveText('Faltan 23 días para Navidad');
    await expect(cm.locator('.cm-t')).toHaveText(['29 nov', '6 dic', '13 dic', '20 dic']);
    await expect(cm.locator('.cm-t').first()).toBeDisabled();            // 29 de noviembre: no está en el PDF de diciembre
    await expect(cm.locator('.cm-t').first()).toHaveAttribute('aria-current', 'step');
    await cm.locator('.cm-t').nth(1).click();
    await expect(page.locator('#title')).toHaveText('Domingo 6');
    await expect(cm.locator('h2')).toHaveText('Adviento · 2.ª semana');
    expect(errores).toEqual([]);
  });

  test('las fechas se calculan solas cada año, también las de Cuaresma y Semana Santa', async ({ page }) => {
    await abrir(page);
    const r = await page.evaluate(() => {
      const f = iso => { const c = caminoDe(iso); return c && [c.titulo, c.semana, c.dia || 0, c.total || 0, c.faltan, c.tramos.length, c.tramos[0].ini]; };
      return ['2026-11-28', '2026-12-24', '2026-12-25', '2027-11-28', '2028-12-03', '2027-02-09', '2027-02-10', '2027-03-07', '2027-03-21', '2027-03-27', '2027-03-28'].map(f);
    });
    expect(r).toEqual([
      null,                                                              // la víspera del Adviento
      ['Adviento', '4.ª semana', 26, 26, 1, 4, '2026-11-29'],            // Nochebuena: último día
      null,                                                              // Navidad: ya no
      ['Adviento', '1.ª semana', 1, 27, 27, 4, '2027-11-28'],            // 2027: Navidad en sábado
      ['Adviento', '1.ª semana', 1, 22, 22, 4, '2028-12-03'],            // 2028: el 4.º domingo es el 24
      null,                                                              // Martes de Carnaval de 2027
      ['Cuaresma', 'Empieza el camino', 0, 0, 46, 7, '2027-02-10'],      // Miércoles de Ceniza (Pascua: 28 de marzo)
      ['Cuaresma', '4.ª semana', 0, 0, 21, 7, '2027-02-10'],             // domingo Laetare
      ['Semana Santa', '', 0, 0, 7, 7, '2027-02-10'],                    // Domingo de Ramos
      ['Semana Santa', '', 0, 0, 1, 7, '2027-02-10'],                    // Sábado Santo
      null,                                                              // Pascua
    ]);
  });

  test('fuera de Adviento y Cuaresma no aparece', async ({ page }) => {
    await abrir(page, { hoy: new Date('2026-12-26T10:00:00+01:00') });
    await expect(page.locator('#camino')).toBeHidden();
  });
});

// La capilla (estrenada el 15 dic). El servidor (/api/*) y Google se simulan.
test.describe('La capilla', () => {
  const GSI = fs.readFileSync(path.join(__dirname, 'stubs', 'gsi.js'), 'utf8');
  const ESPERA = 'Juan revisará tu solicitud. Vuelve aquí más tarde o pulsa «Comprobar ahora».';   // sin prometer avisos hasta la Fase 1C
  const RECHAZO = 'No se ha podido completar tu solicitud. Si crees que es un error, habla con Juan.';
  const SIN_RED = 'Sin conexión. La capilla necesita internet; lo demás de la app funciona.';
  // Servidor falso: cada ruta responde lo que se le diga ({ estado, datos } o 'cortar'); guarda lo recibido.
  async function servidor(page, respuestas = {}) {
    const recibido = [];
    await page.route('https://accounts.google.com/gsi/client', r => r.fulfill({ body: GSI, contentType: 'text/javascript' }));
    await page.route('**/api/**', async r => {
      const url = new URL(r.request().url()), clave = r.request().method() + ' ' + url.pathname;
      recibido.push({ clave, cuerpo: r.request().postData(), busqueda: url.search });
      let resp = respuestas[clave];
      if (typeof resp === 'function') resp = resp(r.request());
      if (resp === 'cortar') return r.abort('internetdisconnected');
      if (!resp) resp = { estado: 401, datos: { error: 'sin-sesion' } };
      return r.fulfill({ status: resp.estado, contentType: 'application/json', body: resp.datos === undefined ? '' : JSON.stringify(resp.datos) });
    });
    return recibido;
  }
  const abrirCapilla = async page => { await page.click('#navCapilla'); await expect(page.locator('#capilla')).toBeVisible(); };
  const aceptar = async page => { await page.check('#capEdad'); await page.check('#capConsiento'); await expect(page.locator('#gsiBtn')).toBeVisible(); };

  test('la invitación solo promete lo que ya existe (siempre verdad)', async ({ page }) => {
    await page.route('**/api/yo', r => r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"sin-sesion"}' }));
    await page.goto('/?capilla=1'); await page.locator('#rindex button').first().waitFor();
    await page.click('#navCapilla');
    const intro = page.locator('.cap-intro');
    await expect(intro).toContainText('una vela por quien lo está pasando mal, un rato rezando por todos y un Rosario entre todos.');
    // El Rosario viviente ya existe (23 dic): se nombra sin «Pronto». Las novenas aún no.
    await expect(intro).toContainText('un rato rezando por todos y un Rosario entre todos.');
    await expect(intro).not.toContainText('Pronto');
    await expect(intro).not.toContainText('novena');
  });

  test('La capilla está para todos: sustituye a «Escuchar» sin ningún interruptor', async ({ page }) => {
    await servidor(page);
    await abrir(page);
    await expect(page.locator('#navCapilla')).toBeVisible();
    await expect(page.locator('#navListen')).toBeHidden();
    await expect(page.locator('.tabbar > :visible')).toHaveCount(4);
    await expect(page.locator('#escucharHoy')).toBeVisible();
  });

  test('el pie ya no esconde La capilla con cinco toques', async ({ page }) => {
    page.on('dialog', d => { throw new Error('no debería salir ningún aviso: ' + d.message()); });
    await servidor(page);
    await abrir(page);
    for (let i = 0; i < 5; i++) await page.click('footer .credit');
    await page.waitForTimeout(500);
    await expect(page.locator('#navCapilla')).toBeVisible();
  });

  test('«Escuchar las lecturas» en Hoy abre el lector y empieza a leer', async ({ page }) => {
    await page.addInitScript(VOZ_IPHONE());
    await servidor(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await page.click('#escucharHoy');
    await expect(page.locator('#lector')).toBeVisible();
    await expect.poll(() => page.evaluate(() => speechSynthesis.leidos)).toBeGreaterThan(0);
  });

  test('el código de Google no se carga hasta marcar las dos casillas', async ({ page }) => {
    const google = []; page.on('request', r => { if (r.url().includes('accounts.google.com')) google.push(r.url()); });
    await servidor(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await page.waitForTimeout(300);
    expect(google).toEqual([]);
    await abrirCapilla(page);
    await expect(page.locator('#capEdad')).toBeVisible();
    await page.click('#gsiEspera'); await page.check('#capEdad'); await page.waitForTimeout(300);
    expect(google).toEqual([]);   // leer la invitación, o marcar solo una, no avisa a Google
    await page.check('#capConsiento');
    await expect(page.locator('#gsiBtn')).toBeVisible(); expect(google.length).toBeGreaterThan(0);
  });

  test('si Google no carga, lo dice sin perder las casillas y se puede volver a intentar', async ({ page }) => {
    let red = false, veces = 0;
    await servidor(page);
    await page.route('https://accounts.google.com/gsi/client', r => { veces++; red ? r.fulfill({ body: GSI, contentType: 'text/javascript' }) : r.abort(); });
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await page.check('#capEdad'); await page.check('#capConsiento');
    await expect(page.locator('#gsiHueco')).toContainText(SIN_RED);
    await page.waitForTimeout(400); expect(veces).toBe(1);   // no insiste solo
    await expect(page.locator('#capEdad')).toBeChecked(); await expect(page.locator('#capConsiento')).toBeChecked();
    red = true; await page.getByRole('button', { name: 'Volver a intentarlo' }).click();
    await expect(page.locator('#gsiBtn')).toBeVisible(); await expect(page.locator('#gsiHueco')).not.toContainText('Sin conexión');
  });

  test('la invitación no promete avisos que todavía no existen', async ({ page }) => {
    await servidor(page);
    await abrir(page);
    await abrirCapilla(page);
    await expect(page.locator('#capilla')).not.toContainText('Te llega un aviso');
    await expect(page.locator('#capilla')).toContainText('Vuelves a La capilla y ya puedes entrar.');
  });

  test('sin cuenta invita a unirse; el botón de Google espera a las dos casillas', async ({ page }) => {
    await servidor(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await expect(page.locator('label[for=capEdad]')).toHaveText('Tengo 18 años o más.');
    await expect(page.locator('body')).toHaveClass(/en-capilla/);
    await expect(page.locator('#capilla h1')).toHaveText('La capilla');
    await expect(page.locator('#capilla')).toContainText('Nada es público ni aparece en internet.');
    await expect(page.locator('#capilla')).toContainText('Deja aquí lo que llevas, o acompaña a quien lo necesita.');
    // El botón no está apagado sin explicación: si faltan casillas, lo dice y lleva a la que falta.
    await expect(page.locator('#gsiEspera')).toBeEnabled();
    await expect(page.locator('#gsiBtn')).toHaveCount(0);
    await page.click('#gsiEspera');
    await expect(page.locator('#gsiFalta')).toHaveText('Marca las dos casillas de arriba para seguir.');
    await expect(page.locator('#capEdad')).toBeFocused();
    await page.check('#capEdad');
    await expect(page.locator('#gsiBtn')).toHaveCount(0);
    await page.check('#capConsiento');
    await expect(page.locator('#gsiBtn')).toBeVisible();
    expect(await page.evaluate(() => window.__gsiClientId)).toBe('261046088080-lmc9466beqmh3sj8dut079fu7ghdl8ed.apps.googleusercontent.com');
    await page.click('#capPriv'); await expect(page.locator('#privacidad')).toBeVisible();
    await expect(page.locator('#privacidad')).toContainText('Agencia Española de Protección de Datos');
    await expect(page.locator('#privacidad')).not.toContainText('Borrador');   // revisado por jurídico (Juan, 25 dic)
  });

  test('en iPhone sin instalar, primero la guía para añadirla a la pantalla de inicio', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', configurable: true }));
    await servidor(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await expect(page.locator('#capilla')).toContainText('Primero, instala La Palabra de hoy');
    await expect(page.locator('#capEdad')).toHaveCount(0);
  });

  test('al entrar con Google queda en espera', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/entrar': { estado: 200, datos: { nombre: 'Ana', estado: 'pendiente', es_admin: false } } });
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page); await aceptar(page);
    await page.evaluate(() => window.__gsiResponder('tok'));
    await expect(page.locator('#capilla [role=status]')).toHaveText(ESPERA);
    expect(JSON.parse(recibido.find(x => x.clave === 'POST /api/entrar').cuerpo)).toEqual({ credential: 'tok', consentimiento: 'borrador-2' });
    expect(await page.evaluate(() => localStorage.getItem('pl-capilla-estado'))).toBe('pendiente');
  });

  test('si se corta la red al entrar, vuelve a la invitación con aviso y el botón sirve', async ({ page }) => {
    await servidor(page, { 'POST /api/entrar': 'cortar' });
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page); await aceptar(page);
    await page.evaluate(() => window.__gsiResponder('tok'));
    await expect(page.locator('#capilla [role=status]')).toHaveText('No se ha podido entrar. Inténtalo de nuevo.');
    await expect(page.locator('#gsiBtn')).toBeVisible();
  });

  test('rechazado: 401 estando en espera lo dice con calma', async ({ page }) => {
    await page.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.setItem('pl-capilla-estado', 'pendiente'); } });
    await servidor(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await expect(page.locator('#capilla [role=status]')).toHaveText(RECHAZO);
  });

  test('401 siendo miembro pide volver a entrar, sin repetir las casillas', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pl-capilla-estado', 'miembro'));
    await servidor(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await expect(page.locator('#capilla')).toContainText('Vuelve a entrar');
    await expect(page.locator('#gsiBtn')).toBeVisible();
    await expect(page.locator('#capEdad')).toHaveCount(0);
  });

  test('aprobado ve la bienvenida una sola vez', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: { nombre: 'Ana', estado: 'aprobado', es_admin: false } },
      // la entrada pide sus datos; este servidor falso contesta «sin sesión» a lo que no conoce
      'GET /api/capilla': { estado: 200, datos: { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } } } });
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await expect(page.locator('#capilla')).toContainText('Ya formas parte de La capilla');
    await expect(page.locator('.cap-nombre')).toHaveText('En La capilla te verán como Ana');   // sabe con qué nombre aparece
    await expect(page.locator('#capilla')).toContainText('Si no es correcto, díselo a Juan.');
    await page.click('#capBienvenidaOk');
    await expect(page.locator('#capilla')).not.toContainText('Ya formas parte de La capilla');
    await page.click('#navToday'); await expect(page.locator('#home')).toBeVisible();
    await abrirCapilla(page);
    await expect(page.locator('#capilla')).not.toContainText('Ya formas parte de La capilla');
    await expect(page.locator('#capilla')).toContainText('Deja aquí lo que traes');
  });

  test('sin conexión lo dice con calma', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': 'cortar' });
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await expect(page.locator('#capilla [role=status]')).toHaveText('Sin conexión. Para estar con la familia hace falta internet; «A solas con Él» funciona igual.');
  });

  test('un nombre con HTML se muestra como texto', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: { nombre: '<b>Ana</b>', estado: 'aprobado', es_admin: false } } });
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await expect(page.locator('#capilla')).toContainText('<b>Ana</b>');
    await expect(page.locator('#capilla b')).toHaveCount(0);
  });

  test('el botón «atrás» del móvil vuelve de La capilla a Hoy', async ({ page }) => {
    await servidor(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await abrirCapilla(page);
    await page.goBack();
    await expect(page.locator('#capilla')).toBeHidden();
    await expect(page.locator('#home')).toBeVisible();
    await expect(page.locator('body')).not.toHaveClass(/en-capilla/);
  });

  const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const auditar = async (page, donde) => {
    await page.waitForTimeout(500); await page.evaluate(AXE);
    const fallos = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }))
      .violations.map(v => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    expect(fallos, donde).toEqual([]);
  };
  for (const esquema of ['light', 'dark']) {
    test(`La capilla sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      let yo = { estado: 401, datos: { error: 'sin-sesion' } };
      await servidor(page, { 'GET /api/yo': () => yo, 'POST /api/entrar': { estado: 200, datos: { nombre: 'Ana', estado: 'pendiente', es_admin: false } } });
      await abrir(page, { ruta: '/?capilla=1' });
      await abrirCapilla(page); await auditar(page, 'invitación');
      await aceptar(page); await page.evaluate(() => window.__gsiResponder('tok')); await expect(page.locator('#capilla [role=status]')).toHaveText(ESPERA);
      await auditar(page, 'espera');
      yo = { estado: 200, datos: { nombre: 'Ana', estado: 'aprobado', es_admin: false } };
      await page.click('#navToday'); await abrirCapilla(page);
      await expect(page.locator('#capilla')).toContainText('Ya formas parte de La capilla');
      await auditar(page, 'bienvenida');
    });
  }

  // ---------- Tarea 6: administración y baja, desde «Más» ----------
  const JUAN = { nombre: 'Juan', estado: 'aprobado', es_admin: true };
  const ANA = { nombre: 'Ana', estado: 'aprobado', es_admin: false };
  const SOLICITUD = { id: 7, nombre: 'Ana', correo: 'ana@ejemplo.es', creado_en: '2026-12-13T09:30:00Z' };
  const MIEMBROS = [{ id: 1, nombre: 'Juan', nombre_google: 'Juan', correo: 'juan@ejemplo.es', es_admin: true, aprobado_en: '2026-12-13T08:00:00Z' }, { id: 3, nombre: 'Pedro', nombre_google: 'pedrito', correo: 'pedro@ejemplo.es', es_admin: false, aprobado_en: '2026-12-14T08:00:00Z' }];
  // Abre «Más» con La capilla activa y una sesión recordada en el móvil (sin pasar por La capilla).
  const abrirMas = async (page, hoy = HOY) => {
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page, { ruta: '/?capilla=1', hoy });
    await page.click('#moreBtn'); await expect(page.locator('#more')).toBeVisible();
    await page.click('#perfilBtn'); await expect(page.locator('#perfil')).toBeVisible();
  };
  const conAdmin = (extra = {}) => ({ 'GET /api/yo': { estado: 200, datos: JUAN }, 'GET /api/admin/solicitudes': { estado: 200, datos: [SOLICITUD] },
    'GET /api/admin/miembros': { estado: 200, datos: MIEMBROS.map(m => ({ ...m })) }, 'GET /api/admin/bajas': { estado: 200, datos: [] },
    'GET /api/admin/resumen': { estado: 200, datos: { solicitudes: 1, bajas: 0 } }, ...extra });

  // Juan, 23 dic: al entrar en una opción desde los Ajustes (o desde el calendario), «atrás» vuelve ahí, no a la portada.
  const CAPILLA0 = { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } };
  test('desde el perfil, Avisos y Administrar vuelven al perfil con «atrás» y con «‹»', async ({ page }) => {
    await servidor(page, conAdmin());
    await abrirMas(page);
    await page.click('#abrirAvisos'); await expect(page.locator('#avisos')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#avisos')).toBeHidden();
    await expect(page.locator('#perfil')).toBeVisible();
    await page.click('#abrirAvisos'); await expect(page.locator('#avisos')).toBeVisible();
    await page.click('#avisosX');
    await expect(page.locator('#avisos')).toBeHidden();
    await expect(page.locator('#perfil')).toBeVisible();
    await expect(page.locator('#abrirAvisos')).toBeFocused();
    await page.click('#abrirAdmin'); await expect(page.locator('#admin')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#admin')).toBeHidden();
    await expect(page.locator('#perfil')).toBeVisible();
    // Y de ahí, como siempre: al calendario y a la portada, sin pasos que no hagan nada.
    await page.goBack(); await expect(page.locator('#perfil')).toBeHidden(); await expect(page.locator('#more')).toBeVisible();
    await page.goBack(); await expect(page.locator('#more')).toBeHidden();
    expect(await page.evaluate(() => history.state && (history.state.hoja || history.state.capilla) || null)).toBeNull();
  });

  test('desde el calendario, Guardadas vuelve al calendario', async ({ page }) => {
    await servidor(page);
    await abrir(page);
    await page.click('#moreBtn'); await expect(page.locator('#more')).toBeVisible();
    await page.click('#verGuardadas'); await expect(page.locator('#guardadas')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#guardadas')).toBeHidden();
    await expect(page.locator('#more')).toBeVisible();
  });

  /* Lo publicado (Juan, 26 dic): dos líneas en el perfil del administrador, este mes y el siguiente.
     `medit` dice qué hay en data/meditaciones/ (mes → días sin preparar); lo que no está, da 404. */
  const DIAS = (mes, sin = []) => { const [y, m] = mes.split('-').map(Number), dias = {};
    for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) if (!sin.includes(d)) dias[`${mes}-${String(d).padStart(2, '0')}`] = { frase: 'f', meditacion: ['m'] };
    return JSON.stringify({ mes, dias }); };
  const conMeditaciones = (page, medit) => page.route('**/data/meditaciones/**', r => {
    const mes = r.request().url().match(/(\d{4}-\d{2})\.json/)[1];
    return medit[mes] ? r.fulfill({ contentType: 'application/json', body: DIAS(mes, medit[mes]) }) : r.fulfill({ status: 404, body: '' });
  });
  const ENERO = new Date('2027-01-10T10:00:00+01:00');
  const lineas = page => page.locator('#publicado li');
  // Lo que se ve, sin el texto que solo oye el lector de pantalla; y lo que se oye, sin el ✓.
  const seVe = (page, sin = '.sr') => lineas(page).evaluateAll((l, q) => l.map(e => { const c = e.cloneNode(true); c.querySelectorAll(q).forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }), sin);
  const seOye = page => seVe(page, '[aria-hidden="true"]');

  test('el administrador ve qué hay publicado de este mes y del siguiente, aunque su móvil no lo tenga', async ({ page }) => {
    await servidor(page, conAdmin());
    await conMeditaciones(page, { '2027-01': [] });
    const pdfs = { 'Enero_2027.pdf': FIX('prueba-enero.pdf') };
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page, { ruta: '/?capilla=1', hoy: ENERO, pdfs });
    await page.evaluate(() => { state.months = {}; });                         // el móvil, vacío: solo cuenta lo publicado
    await page.click('#moreBtn'); await page.click('#perfilBtn');
    await expect.poll(() => seVe(page)).toEqual(['Enero de 2027 · Lecturas ✓ · Meditaciones ✓', 'Febrero de 2027 · Lecturas: aún no · Meditaciones: aún no']);
    expect(await seOye(page)).toEqual(['Enero de 2027 · Lecturas publicadas · Meditaciones publicadas', 'Febrero de 2027 · Lecturas: aún no · Meditaciones: aún no']);
  });

  test('las lecturas guardadas en el móvil no cuentan como publicadas', async ({ page }) => {
    await servidor(page, conAdmin());
    await conMeditaciones(page, {});
    const pdfs = { 'Diciembre_2026.pdf': FIX('prueba-diciembre.pdf') };
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page, { ruta: '/?capilla=1', pdfs });
    delete pdfs['Diciembre_2026.pdf'];
    await page.click('#moreBtn'); await page.click('#perfilBtn');
    await expect.poll(async () => (await seVe(page))[0]).toBe('Diciembre de 2026 · Lecturas: aún no · Meditaciones: aún no');
  });

  test('si a las meditaciones les faltan días, se dice cuántos; y en diciembre el siguiente es enero', async ({ page }) => {
    await servidor(page, conAdmin());
    await conMeditaciones(page, { '2026-12': [3, 4, 9], '2027-01': [31] });
    await abrirMas(page);
    await expect.poll(() => seVe(page)).toEqual(['Diciembre de 2026 · Lecturas ✓ · Meditaciones: faltan 3 días', 'Enero de 2027 · Lecturas: aún no · Meditaciones: falta 1 día']);
  });

  test('sin conexión, o si la web falla, no se afirma nada: «No se puede comprobar ahora»', async ({ page }) => {
    await servidor(page, conAdmin());
    await conMeditaciones(page, { '2026-12': [], '2027-01': [] });
    await abrirMas(page);
    await expect.poll(async () => (await seVe(page))[0]).toContain('Lecturas ✓');
    const NO = ['Diciembre de 2026 · No se puede comprobar ahora', 'Enero de 2027 · No se puede comprobar ahora'];
    const reabrir = async () => { await page.click('#perfilX'); await page.click('#perfilBtn'); };
    await page.route('**/data/**', r => r.abort('internetdisconnected'));
    await reabrir(); await expect.poll(() => seVe(page)).toEqual(NO);
    await page.unroute('**/data/**'); await conMeditaciones(page, { '2026-12': [], '2027-01': [] });
    await page.route('**/data/pdf/**', r => r.fulfill({ status: 503, body: '' }));
    await expect(async () => { await reabrir(); await page.waitForTimeout(300); expect(await seVe(page)).toEqual(NO); }).toPass();
  });

  test.describe('con la copia sin conexión de la app', () => {
    test.use({ serviceWorkers: 'allow' });
    test('una copia guardada en el móvil no se hace pasar por lo publicado', async ({ page, context }) => {
      await servidor(page, conAdmin());
      await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
      await abrir(page, { ruta: '/?capilla=1' });
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload(); await expect(page.locator('#rindex button').first()).toBeVisible();
      await page.evaluate(() => fetch('data/meditaciones/2026-12.json').then(r => r.text()));   // queda guardada en el móvil
      await context.setOffline(true);
      expect(await page.evaluate(() => fetch('data/meditaciones/2026-12.json').then(r => r.ok))).toBe(true);
      await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: true }));   // con wifi, pero sin internet
      await page.click('#moreBtn'); await page.click('#perfilBtn');
      await expect.poll(async () => (await seVe(page))[0]).toBe('Diciembre de 2026 · No se puede comprobar ahora');
    });
  });

  // La versión y la última copia, en «Mi perfil» (Juan, 28 dic)
  const conWeb = (page, version) => page.route('**/sw.js', r => version ? r.fulfill({ contentType: 'text/javascript', body: `const VERSION = 'v${version}';` }) : r.fulfill({ status: 503, body: '' }));
  const mia = page => page.evaluate(() => VERSION_APP);
  const texto = (page, id) => page.locator(id).evaluate(e => e.textContent.replace(/\s+/g, ' ').trim());

  test('el administrador ve la versión y la última copia; si su móvil va por detrás, se le dice qué hacer', async ({ page }) => {
    await servidor(page, conAdmin({ 'GET /api/admin/copia': { estado: 200, datos: { ultima: '2026-12-02T03:47:00.000Z', bien: true } } }));
    await abrirMas(page);
    const v = await mia(page); expect(v).toBeGreaterThan(130);
    await expect.poll(() => texto(page, '#appVersion')).toBe(`App · versión ${v}`);
    await expect.poll(() => texto(page, '#appCopia')).toBe('Copia de seguridad · hoy, 4:47 ✓bien');
    const reabrir = async () => { await page.click('#perfilX'); await page.click('#perfilBtn'); };
    await conWeb(page, v + 1); await reabrir();
    await expect.poll(() => texto(page, '#appVersion')).toBe(`App · versión ${v + 1}. En este móvil, la ${v}: cierra la app y vuelve a abrirla`);
    await page.unroute('**/sw.js'); await conWeb(page, 0); await reabrir();
    await expect.poll(() => texto(page, '#appVersion')).toBe(`App · en este móvil, la versión ${v}. No se puede comprobar ahora si hay otra`);
  });

  for (const [caso, datos, sale] of [['falla', { ultima: '2026-11-29T03:47:00.000Z', bien: false }, 'Copia de seguridad · no se está guardando: avisa a Claude'],
    ['aún no hay ninguna', { ultima: null, bien: true }, 'Copia de seguridad · la primera, esta madrugada'], ['no está puesta en marcha', null, ''], ['el servidor no contesta', undefined, 'Copia de seguridad · no se puede comprobar ahora']])
    test(`la copia en el perfil, cuando ${caso}`, async ({ page }) => {
      await servidor(page, conAdmin({ 'GET /api/admin/copia': datos === undefined ? { estado: 500, datos: { error: 'x' } } : { estado: 200, datos } }));
      await abrirMas(page);
      await expect.poll(() => texto(page, '#appVersion')).toContain('versión');
      await expect.poll(() => texto(page, '#appCopia')).toBe(sale);
    });

  test('la versión, al final de «Mi perfil», la ve cualquiera; lo del administrador, no', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn'); await page.click('#perfilBtn');
    await expect(page.locator('#perfilVersion')).toHaveText(`Versión ${await mia(page)} de la app`);
    await expect(page.locator('#perfilVersion')).toBeVisible();
    await expect(page.locator('#appVersion')).toBeHidden(); await expect(page.locator('#appVersion')).toBeEmpty();
  });

  test('un miembro normal no ve lo publicado ni se comprueba en su móvil', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: ANA } });
    const pedidos = []; page.on('request', r => { if (r.method() === 'HEAD') pedidos.push(r.url()); });
    await abrirMas(page);
    await expect(page.locator('#capMas')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.locator('#publicado')).toBeHidden();
    await expect(lineas(page)).toHaveCount(0);
    expect(pedidos).toEqual([]);
  });

  // El hueco entre cerrar el perfil y abrir La capilla dura unas centésimas: aquí se toca «Hoy» justo dentro de él
  for (const [boton, extra] of [['#misGrupos', {}], ['#perfilUnirme', { 'GET /api/yo': { estado: 401, datos: { error: 'sesion' } } }]]) {
    test(`si se toca «Hoy» mientras se abre La capilla desde ${boton}, manda «Hoy»`, async ({ page }) => {
      await servidor(page, { 'GET /api/yo': { estado: 200, datos: ANA }, 'GET /api/grupos': { estado: 200, datos: [] }, 'GET /api/familia': { estado: 200, datos: [] },
        'GET /api/capilla': { estado: 200, datos: CAPILLA0 }, 'GET /api/peticiones': { estado: 200, datos: [] }, 'GET /api/rosarios': { estado: 200, datos: [] },
        'POST /api/capilla/vista': { estado: 204 }, ...extra });
      const errores = [];
      page.on('pageerror', e => errores.push(e.message));
      await abrirMas(page);
      await page.evaluate(b => new Promise(fin => {
        const original = cerrarPantallasMas;
        cerrarPantallasMas = async () => { cerrarPantallasMas = original; await original(); document.querySelector('#navToday').click(); fin(); };
        document.querySelector(b).click();
      }), boton);
      await page.waitForTimeout(600);
      await expect(page.locator('#capilla')).toBeHidden();
      await expect(page.locator('#home')).toBeVisible();
      await expect(page.locator('#more')).toBeHidden();
      await expect(page.locator('#perfil')).toBeHidden();
      expect(errores).toEqual([]);
    });
  }

  test('desde el perfil, Mis grupos vuelve al perfil; «Hoy» en la barra sigue llevando a Hoy', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: ANA }, 'GET /api/grupos': { estado: 200, datos: [] }, 'GET /api/familia': { estado: 200, datos: [] },
      'GET /api/capilla': { estado: 200, datos: CAPILLA0 }, 'GET /api/peticiones': { estado: 200, datos: [] }, 'GET /api/rosarios': { estado: 200, datos: [] },
      'POST /api/capilla/vista': { estado: 204 } });
    await abrirMas(page);
    await page.click('#misGrupos');
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    await page.goBack();
    await expect(page.locator('#capilla')).toBeHidden();
    await expect(page.locator('#perfil')).toBeVisible();
    await page.click('#misGrupos');
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(page.locator('#perfil')).toBeVisible();
    await page.click('#misGrupos');
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    await page.click('#navToday');
    await expect(page.locator('#capilla')).toBeHidden();
    await expect(page.locator('#home')).toBeVisible();
    await page.waitForTimeout(300);
    await expect(page.locator('#perfil')).toBeHidden();
    await expect(page.locator('#more')).toBeHidden();
  });

  // ---------- Mi perfil (boceto del 23 dic): tu nombre arriba y la rueda debajo ----------
  const abrirPerfil = async (page, estado = 'miembro') => {
    if (estado) await page.addInitScript(e => { localStorage.setItem('pl-capilla-estado', e); localStorage.setItem('pl-capilla-bienvenida', '1'); }, estado);
    await abrir(page, { ruta: '/?capilla=1' });
    await page.click('#moreBtn'); await expect(page.locator('#more')).toBeVisible();
  };
  test('perfil del administrador: su nombre arriba y la rueda debajo; administrar primero', async ({ page }) => {
    await servidor(page, conAdmin());
    await abrirPerfil(page);
    const perfil = page.locator('#perfilBtn'), rueda = page.locator('#ajustesBtn');
    await expect(perfil).toHaveText('Juan');
    await expect(perfil).toHaveAccessibleName('Juan, mi perfil');
    const bp = await perfil.boundingBox(), br = await rueda.boundingBox();
    expect(br.y, 'la rueda va debajo del nombre').toBeGreaterThanOrEqual(bp.y + bp.height - 1);
    expect(Math.abs((bp.x + bp.width) - (br.x + br.width)), 'los dos a la derecha').toBeLessThan(3);
    expect(bp.height).toBeGreaterThanOrEqual(44);
    await perfil.click();
    await expect(page.locator('#perfilT')).toHaveText('Juan');
    await expect(page.locator('#perfil .perfil-etq')).toHaveText('Administrador');
    for (const id of ['#abrirAdmin', '#perfilPanel', '#abrirAvisos', '#misGrupos', '#copiaGuardar', '#salirTodos', '#darmeDeBaja'])
      await expect(page.locator(`#perfil ${id}`)).toBeVisible();
    await expect(page.locator('#perfil #adminNum')).toHaveText('1');
    const y = async sel => (await page.locator(sel).boundingBox()).y;
    expect(await y('#abrirAdmin')).toBeLessThan(await y('#abrirAvisos'));
    expect(await y('#abrirAvisos')).toBeLessThan(await y('#copiaGuardar'));
    expect(await y('#copiaGuardar')).toBeLessThan(await y('#darmeDeBaja'));
    await auditar(page, 'perfil administrador');
    await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'perfil administrador noche');
    await page.click('#perfilPanel'); await expect(page.locator('#panel')).toBeVisible();
    await page.goBack(); await expect(page.locator('#perfil')).toBeVisible();
    await page.goBack(); await expect(page.locator('#perfil')).toBeHidden(); await expect(page.locator('#more')).toBeVisible();
    await expect(perfil).toBeFocused();
  });

  test('la rueda: solo los ajustes de la app, sin lo tuyo ni La capilla', async ({ page }) => {
    await servidor(page, conAdmin());
    await abrirPerfil(page);
    await page.click('#ajustesBtn'); await expect(page.locator('#ajustes')).toBeVisible();
    for (const g of ['Forma de leer', 'Modo noche', 'Llama de La capilla']) await expect(page.locator('#ajustes').getByRole('group', { name: g })).toBeVisible();
    for (const id of ['#copiaGuardar', '#abrirAvisos', '#abrirAdmin', '#misGrupos', '#darmeDeBaja']) await expect(page.locator(`#ajustes ${id}`)).toHaveCount(0);
  });

  test('perfil de un miembro: lo suyo de La capilla, sin administrar', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: ANA } });
    await abrirPerfil(page);
    await expect(page.locator('#perfilBtn')).toHaveText('Ana');
    await page.click('#perfilBtn');
    await expect(page.locator('#perfilT')).toHaveText('Ana');
    await expect(page.locator('#perfil .perfil-etq')).toBeHidden();
    await expect(page.locator('#abrirAdmin')).toBeHidden();
    await expect(page.locator('#perfilPanel')).toBeHidden();
    await expect(page.locator('#perfilInvita')).toBeHidden();
    for (const id of ['#abrirAvisos', '#misGrupos', '#copiaGuardar']) await expect(page.locator(`#perfil ${id}`)).toBeVisible();
  });

  test('sin registrar: «Mi perfil», con la invitación a La capilla y su copia', async ({ page }) => {
    const recibido = await servidor(page);
    await abrirPerfil(page, null);
    await expect(page.locator('#perfilBtn')).toHaveText('Mi perfil');
    await expect(page.locator('#perfilBtn')).toHaveAccessibleName('Mi perfil');
    await page.click('#perfilBtn');
    await expect(page.locator('#perfilT')).toHaveText('Mi perfil');
    await expect(page.locator('#perfilInvita')).toContainText('Un lugar para pedir oración, dar gracias y rezar unos por otros, solo con la familia.');
    await expect(page.locator('#perfil #copiaGuardar')).toBeVisible();
    for (const id of ['#abrirAvisos', '#misGrupos', '#darmeDeBaja', '#perfilQuien']) await expect(page.locator(id)).toBeHidden();
    expect(recibido.some(x => x.clave === 'GET /api/yo'), 'no pregunta al servidor si nunca entró').toBe(false);
    await auditar(page, 'mi perfil sin registrar');
    await page.getByRole('button', { name: 'Unirme a La capilla' }).click();
    await expect(page.locator('#capilla')).toBeVisible();
    await expect(page.locator('#perfil')).toBeHidden();
  });

  test('esperando paso: «te avisaremos» solo se dice si los avisos están activados', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: { nombre: 'Bea', estado: 'pendiente', es_admin: false } } });
    await abrirPerfil(page, 'pendiente');
    await page.evaluate(() => { window.avisosEstado = async () => 'activado'; pintarMasCapilla(); });
    await expect(page.locator('#perfilInvitaTxt')).toHaveText('Juan revisará tu solicitud. Te avisaremos en este móvil cuando te dé paso.');
  });

  test('quien espera y cierra La capilla en todos sus móviles no lee que se le ha rechazado', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/yo': () => recibido.some(r => r.clave === 'POST /api/salir-todos') ? { estado: 401, datos: { error: 'sin-sesion' } } : { estado: 200, datos: { nombre: 'Bea', estado: 'pendiente', es_admin: false } },
      'POST /api/salir-todos': { estado: 204 } });
    await abrirPerfil(page, 'pendiente'); await page.click('#perfilBtn');
    await page.click('#salirTodos'); await page.click('#capConfirmaSi');
    await expect(page.locator('#capilla [role=status]')).toHaveText('Has cerrado La capilla en todos tus móviles. Tu solicitud sigue en pie: para verla, entra con Google.');
    await expect(page.locator('#capilla')).not.toContainText('No se ha podido completar tu solicitud');
  });

  test('esperando paso: «Mi perfil» dice que Juan revisará la solicitud', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: { nombre: 'Bea', estado: 'pendiente', es_admin: false } } });
    await abrirPerfil(page, 'pendiente');
    await page.click('#perfilBtn');
    await expect(page.locator('#perfilBtn')).toHaveText('Mi perfil');
    await expect(page.locator('#perfilInvita')).toContainText('Juan revisará tu solicitud. Cuando te dé paso, lo verás aquí.');
    await expect(page.getByRole('button', { name: 'Ver mi solicitud' })).toBeVisible();
    await expect(page.locator('#misGrupos')).toBeHidden();
  });

  test('el nombre se recuerda sin conexión y uno largo no se sale', async ({ page }) => {
    let red = true;
    await servidor(page, { 'GET /api/yo': () => (red ? { estado: 200, datos: { ...ANA, nombre: 'Maximiliano Alejandro de la Cruz' } } : 'cortar') });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await abrirPerfil(page);
    await expect(page.locator('#perfilBtn')).toHaveText('Maximiliano');
    const b = await page.locator('#perfilBtn').boundingBox();
    expect(b.x + b.width).toBeLessThanOrEqual(360);
    await expect(page.locator('#moreT')).toBeVisible();
    red = false;
    await page.reload(); await page.click('#moreBtn');
    await expect(page.locator('#perfilBtn')).toHaveText('Maximiliano');
  });

  test('«Llama de La capilla: Quieta» para la llama del todo y se recuerda', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: ANA } });
    await abrirMas(page);
    await page.click('#perfilX'); await page.click('#ajustesBtn');   // la llama es un ajuste de la app: está en la rueda
    await expect(page.getByRole('group', { name: 'Llama de La capilla' })).toBeVisible();
    await expect(page.locator('[data-llama=mueve]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-llama=quieta]').click();
    await expect(page.locator('[data-llama=quieta]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveClass(/llama-quieta/);
    expect(await page.evaluate(() => localStorage.getItem('pl-llama-quieta'))).toBe('1');
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/llama-quieta/);
    await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', capLampara().outerHTML); });
    expect(await page.locator('.cap-lampara .llama').last().evaluate(e => getComputedStyle(e).animationName)).toBe('none');
    await page.click('#moreBtn'); await page.click('#ajustesBtn'); await page.locator('[data-llama=mueve]').click();
    await expect(page.locator('html')).not.toHaveClass(/llama-quieta/);
    expect(await page.locator('.cap-lampara .llama').last().evaluate(e => getComputedStyle(e).animationName)).toMatch(/cap-llama-viva/);
  });

  test('«Administrar La capilla» solo aparece al administrador', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: ANA } });
    await abrirMas(page);
    await expect(page.locator('#darmeDeBaja')).toBeVisible();
    // Son acciones raras: enlaces discretos al final, no botones como los de cada día.
    await expect(page.locator('#darmeDeBaja')).toHaveClass(/link/);
    await expect(page.locator('#salirTodos')).toHaveClass(/link/);
    await expect(page.locator('#abrirAdmin')).toBeHidden();
  });

  test('sin La capilla activa, «Más» no cambia', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn');
    await expect(page.locator('#abrirAdmin')).toBeHidden();
    await expect(page.locator('#darmeDeBaja')).toBeHidden();
  });

  test('sin sesión no se ofrece darse de baja', async ({ page }) => {
    await servidor(page);
    await abrirMas(page);
    await expect(page.locator('#darmeDeBaja')).toBeHidden();
  });

  test('dar paso a una solicitud, eligiendo el nombre con el que la verá la familia', async ({ page }) => {
    const recibido = await servidor(page, conAdmin({ 'POST /api/admin/solicitudes/7/aprobar': { estado: 204 } }));
    await abrirMas(page);
    await page.click('#abrirAdmin');
    await expect(page.locator('#adminT')).toBeFocused();   // el foco va al título, no a la ×
    await expect(page.locator('#adminNovBloque')).toBeHidden();   // la solicitud no se repite en Novedades: ya está en «Quieren entrar»
    const fila = page.locator('#adminSolicitudes li').first();
    await expect(fila).toContainText('Ana'); await expect(fila).toContainText('ana@ejemplo.es'); await expect(fila).toContainText('13 dic');
    await fila.getByRole('button', { name: 'Dar paso' }).click();
    await expect(page.locator('#darPaso')).toBeVisible();
    await expect(page.locator('#darPasoNombre')).toHaveValue('Ana');
    await page.fill('#darPasoNombre', '  Ana   María ');
    await page.click('#darPasoSi');
    await expect(page.locator('#adminEstado')).toHaveText('Ana María ya forma parte de La capilla.');
    await expect(page.locator('#adminSolicitudes li:not(.adm-vacio)')).toHaveCount(0);
    await expect(page.locator('#adminSolicitudes')).toContainText('No hay solicitudes pendientes.');
    await expect(page.locator('#adminMiembros')).toContainText('Ana María');
    const env = recibido.find(r => r.clave === 'POST /api/admin/solicitudes/7/aprobar');
    expect(JSON.parse(env.cuerpo)).toEqual({ nombre: 'Ana María' });
  });

  test('«Dar paso» se puede cancelar sin admitir a nadie', async ({ page }) => {
    const recibido = await servidor(page, conAdmin());
    await abrirMas(page); await page.click('#abrirAdmin');
    await page.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Dar paso' }).click();
    await page.locator('#darPaso').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#darPaso')).toBeHidden();
    expect(recibido.map(r => r.clave)).not.toContain('POST /api/admin/solicitudes/7/aprobar');
  });

  test('cambiar el nombre de alguien desde su ficha, cuantas veces haga falta', async ({ page }) => {
    let nombre = 'Pedro';
    const recibido = await servidor(page, conAdmin({ 'PATCH /api/admin/miembros/3': () => {
      nombre = JSON.parse(recibido.filter(r => r.clave === 'PATCH /api/admin/miembros/3').at(-1).cuerpo).nombre; return { estado: 200, datos: { nombre } }; } }));
    await abrirMas(page); await page.click('#abrirAdmin');
    await page.getByRole('button', { name: 'Pedro: ver su ficha' }).click();
    await expect(page.locator('#ficha')).toBeVisible();
    await expect(page.locator('#fichaDatos')).toContainText('pedro@ejemplo.es');
    await expect(page.locator('#fichaDatos')).toContainText('pedrito');
    await expect(page.locator('#fichaDatos')).toContainText('14 de diciembre de 2026');
    await page.fill('#fichaNombre', 'Tío Pedro'); await page.click('#fichaGuardar');
    await expect(page.locator('#fichaEstado')).toHaveText('Guardado. La familia verá a esta persona como «Tío Pedro».');
    await page.fill('#fichaNombre', 'Pedro González'); await page.click('#fichaGuardar');
    await expect(page.locator('#fichaT')).toHaveText('Pedro González');
    await page.click('#fichaX');
    await expect(page.locator('#adminMiembros')).toContainText('Pedro González');
    expect(recibido.filter(r => r.clave === 'PATCH /api/admin/miembros/3').map(r => JSON.parse(r.cuerpo).nombre)).toEqual(['Tío Pedro', 'Pedro González']);
  });

  test('un nombre vacío no se guarda', async ({ page }) => {
    const recibido = await servidor(page, conAdmin());
    await abrirMas(page); await page.click('#abrirAdmin');
    await page.getByRole('button', { name: 'Pedro: ver su ficha' }).click();
    await page.fill('#fichaNombre', '   '); await page.click('#fichaGuardar');
    await expect(page.locator('#fichaEstado')).toHaveText('Escribe un nombre de 1 a 60 letras.');
    expect(recibido.map(r => r.clave)).not.toContain('PATCH /api/admin/miembros/3');
  });

  test('las bajas llegan a Novedades y el número de «Más» las cuenta', async ({ page }) => {
    const recibido = await servidor(page, conAdmin({ 'GET /api/admin/solicitudes': { estado: 200, datos: [] },
      'GET /api/admin/resumen': { estado: 200, datos: { solicitudes: 0, bajas: 2 } },
      'GET /api/admin/bajas': { estado: 200, datos: [{ id: 5, tipo: 'baja', nombre: 'Luisa', creado_en: '2026-12-14T09:00:00Z' }, { id: 4, tipo: 'retira', nombre: 'Rita', creado_en: '2026-12-13T09:00:00Z' }] },
      'POST /api/admin/bajas/vistas': { estado: 204 } }));
    await abrirMas(page);
    await expect(page.locator('#adminNum')).toHaveText('2');
    await expect(page.locator('#adminResumen')).toHaveText('2 novedades');
    await page.click('#abrirAdmin');
    await expect(page.locator('#adminNovedades')).toContainText('Luisa se ha dado de baja');
    await expect(page.locator('#adminNovedades')).toContainText('Rita ha retirado su solicitud');
    await expect.poll(() => recibido.find(r => r.clave === 'POST /api/admin/bajas/vistas')?.cuerpo).toBe(JSON.stringify({ hasta: 5 }));
  });

  test('sin novedades no hay número y lo dice con calma', async ({ page }) => {
    await servidor(page, conAdmin({ 'GET /api/admin/solicitudes': { estado: 200, datos: [] }, 'GET /api/admin/resumen': { estado: 200, datos: { solicitudes: 0, bajas: 0 } } }));
    await abrirMas(page);
    await expect(page.locator('#adminResumen')).toHaveText('Dar paso, cambiar nombres y bajas');
    await expect(page.locator('#adminNum')).toBeHidden();
    await page.click('#abrirAdmin');
    await expect(page.locator('#adminNovBloque')).toBeHidden();
    await expect(page.locator('#adminSolicitudes')).toContainText('No hay solicitudes pendientes.');
  });

  test('el administrador se reconoce como «(tú)» y «Guardar el nombre» solo se destaca con un cambio', async ({ page }) => {
    await servidor(page, conAdmin());
    await abrirMas(page); await page.click('#abrirAdmin');
    await expect(page.locator('#adminMiembros')).toContainText('Juan (tú)');
    await page.getByRole('button', { name: 'Juan (tú): ver su ficha' }).click();
    await expect(page.locator('#fichaT')).toHaveText('Juan (tú)');
    await expect(page.locator('#fichaNombre')).toHaveValue('Juan');
    await expect(page.locator('#fichaGuardar')).not.toHaveClass(/primary/);
    await page.fill('#fichaNombre', 'Juan T.');
    await expect(page.locator('#fichaGuardar')).toHaveClass(/primary/);
    await page.fill('#fichaNombre', 'Juan');
    await expect(page.locator('#fichaGuardar')).not.toHaveClass(/primary/);
  });

  test('«Más» y la administración crecen con la letra grande', async ({ page }) => {
    await servidor(page, conAdmin());
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await abrirMas(page);
    const zoom = sel => page.locator(sel).evaluate(e => Number(getComputedStyle(e).zoom));
    expect(await zoom('#more .sh-in > *:first-child')).toBeGreaterThan(1.15);
    await page.click('#abrirAdmin');
    expect(await zoom('#admin .sh-in > .pa-head')).toBeGreaterThan(1.15);
  });

  test('rechazar pide confirmación', async ({ page }) => {
    const recibido = await servidor(page, conAdmin({ 'POST /api/admin/solicitudes/7/rechazar': { estado: 204 } }));
    await abrirMas(page); await page.click('#abrirAdmin');
    await page.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Rechazar' }).click();
    await expect(page.locator('#capConfirma')).toBeVisible();
    await expect(page.locator('#capConfirma')).toContainText('Se borrarán su nombre y su correo');
    await page.click('#capConfirmaNo');
    await expect(page.locator('#capConfirma')).toBeHidden();
    expect(recibido.map(r => r.clave)).not.toContain('POST /api/admin/solicitudes/7/rechazar');
    await page.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Rechazar' }).click();
    await page.click('#capConfirmaSi');
    await expect(page.locator('#adminEstado')).toHaveText('Solicitud de Ana rechazada y borrada.');
    expect(recibido.map(r => r.clave)).toContain('POST /api/admin/solicitudes/7/rechazar');
  });

  test('dar de baja a un miembro, desde su ficha, pide confirmación y dice qué se borra', async ({ page }) => {
    const recibido = await servidor(page, conAdmin({ 'DELETE /api/admin/miembros/3': { estado: 204 } }));
    await abrirMas(page); await page.click('#abrirAdmin');
    const lista = page.locator('#adminMiembros li');
    await expect(lista).toHaveCount(2);
    await page.getByRole('button', { name: 'Juan (tú): ver su ficha' }).click();
    await expect(page.locator('#fichaBaja')).toBeHidden();   // a uno mismo no se le da de baja desde aquí
    await page.click('#fichaX');
    await page.getByRole('button', { name: 'Pedro: ver su ficha' }).click();
    await page.click('#fichaBaja');
    await expect(page.locator('#capConfirma')).toContainText('Se borrará su nombre, su correo y todo lo que haya compartido.');
    await page.click('#capConfirmaSi');
    await expect(page.locator('#ficha')).toBeHidden();
    await expect(page.locator('#adminEstado')).toHaveText('Pedro ya no forma parte de La capilla. Se ha borrado todo lo suyo.');
    await expect(lista).toHaveCount(1);
    expect(recibido.map(r => r.clave)).toContain('DELETE /api/admin/miembros/3');
  });

  // T45: la ficha es una ventana encima de la administración; el aviso tiene que salir en ella, no detrás.
  for (const [caso, resp, dice] of [['sin red', 'cortar', /Sin conexión|conexión/], ['error del servidor', { estado: 500, datos: { error: 'x' } }, 'No se ha podido hacer. Inténtalo de nuevo.']]) {
    test(`si falla la baja de un miembro (${caso}), se dice en su ficha y sigue en la lista`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
      await servidor(page, conAdmin({ 'DELETE /api/admin/miembros/3': resp }));
      await abrirMas(page); await page.click('#abrirAdmin');
      await page.getByRole('button', { name: 'Pedro: ver su ficha' }).click();
      await page.click('#fichaBaja'); await page.click('#capConfirmaSi');
      await expect(page.locator('#fichaEstado')).toHaveText(dice);
      await expect(page.locator('#fichaEstado')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#ficha')).toBeVisible();
      await expect(page.locator('#adminEstado')).toBeHidden();
      await expect(page.locator('#adminMiembros li')).toHaveCount(2);
    });
  }

  test('la pantalla de administración no muestra peticiones', async ({ page }) => {
    await servidor(page, conAdmin());
    await abrirMas(page); await page.click('#abrirAdmin');
    await expect(page.locator('#adminMiembros li')).toHaveCount(2);
    await expect(page.locator('#admin')).not.toContainText(/petici|gracias por/i);
  });

  test('si no hay conexión, la administración lo dice y deja reintentar', async ({ page }) => {
    let corte = true;
    await servidor(page, conAdmin({ 'GET /api/admin/solicitudes': () => corte ? 'cortar' : { estado: 200, datos: [] } }));
    await abrirMas(page); await page.click('#abrirAdmin');
    await expect(page.locator('#adminEstado')).toHaveText(SIN_RED);
    corte = false; await page.click('#adminReintentar');
    await expect(page.locator('#adminSolicitudes')).toContainText('No hay solicitudes pendientes.');
  });

  test('darme de baja y borrar lo mío', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/yo': () => recibido.some(r => r.clave === 'DELETE /api/yo') ? { estado: 401, datos: { error: 'sin-sesion' } } : { estado: 200, datos: ANA },
      'DELETE /api/yo': { estado: 204 } });
    await abrirMas(page);
    await page.click('#darmeDeBaja');
    await expect(page.locator('#capConfirma')).toContainText('Se borrará tu nombre, tu correo y todo lo que hayas compartido. Lo de tu móvil (oraciones, intenciones, eventos) no se toca. Juan recibirá un aviso de que te has ido.');
    await page.click('#capConfirmaSi');
    await expect(page.locator('#capilla')).toBeVisible();
    await expect(page.locator('#capilla [role=status]')).toHaveText('Te has dado de baja. Se ha borrado todo lo tuyo.');
    await expect(page.locator('#capEdad')).toBeVisible();   // vuelve a la invitación
    expect(recibido.map(r => r.clave)).toContain('DELETE /api/yo');
    expect(await page.evaluate(() => [localStorage.getItem('pl-capilla-estado'), localStorage.getItem('pl-capilla-bienvenida')])).toEqual([null, null]);
  });

  test('cerrar la sesión en todos mis móviles pide confirmación y no borra nada', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/yo': () => recibido.some(r => r.clave === 'POST /api/salir-todos') ? { estado: 401, datos: { error: 'sin-sesion' } } : { estado: 200, datos: ANA },
      'POST /api/salir-todos': { estado: 204 } });
    await abrirMas(page);
    await page.click('#salirTodos');
    await expect(page.locator('#capConfirma')).toContainText('Tendrás que volver a entrar con Google en cada móvil. No se borra nada de lo que has compartido.');
    await page.click('#capConfirmaSi');
    await expect(page.locator('#capilla')).toBeVisible();
    await expect(page.locator('#capilla [role=status]')).toHaveText('Has cerrado La capilla en todos tus móviles. Para volver, entra con Google.');
    expect(recibido.map(r => r.clave)).toContain('POST /api/salir-todos');
    expect(recibido.map(r => r.clave)).not.toContain('DELETE /api/yo');
  });

  test('sin sesión no se ofrece cerrar sesiones', async ({ page }) => {
    await servidor(page);
    await abrirMas(page);
    await expect(page.locator('#salirTodos')).toBeHidden();
  });

  test('desde la ficha, el administrador cierra las sesiones de otra persona (móvil perdido)', async ({ page }) => {
    const recibido = await servidor(page, conAdmin({ 'GET /api/admin/miembros': { estado: 200, datos: MIEMBROS.map(m => ({ ...m, sesiones: m.es_admin ? 1 : 2 })) },
      'POST /api/admin/miembros/3/cerrar-sesiones': { estado: 204 } }));
    await abrirMas(page); await page.click('#abrirAdmin');
    await page.getByRole('button', { name: 'Juan (tú): ver su ficha' }).click();
    await expect(page.locator('#fichaSalir')).toBeHidden();   // las suyas, desde «Más»
    await page.click('#fichaX');
    await page.getByRole('button', { name: 'Pedro: ver su ficha' }).click();
    await expect(page.locator('#fichaDatos')).toContainText('Sesión abierta en2 móviles');
    await page.click('#fichaSalir');
    await expect(page.locator('#capConfirma')).toContainText('Tendrá que volver a entrar con Google. No se borra nada.');
    await page.click('#capConfirmaSi');
    await expect(page.locator('#fichaEstado')).toHaveText('Sesiones cerradas. Pedro tendrá que volver a entrar con Google.');
    await expect(page.locator('#fichaDatos')).toContainText('Sesión abierta enningún móvil');
    await expect(page.locator('#fichaSalir')).toBeHidden();
    expect(recibido.map(r => r.clave)).toContain('POST /api/admin/miembros/3/cerrar-sesiones');
  });

  test('un nombre con HTML en administración se muestra como texto', async ({ page }) => {
    const malo = '<img src=x onerror="window.__xss=1">';
    await servidor(page, conAdmin({ 'GET /api/admin/solicitudes': { estado: 200, datos: [{ ...SOLICITUD, nombre: malo }] } }));
    await abrirMas(page); await page.click('#abrirAdmin');
    await expect(page.locator('#adminSolicitudes li').first()).toContainText(malo);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    await expect(page.locator('#adminSolicitudes img')).toHaveCount(0);
  });

  // ---------- Panel: totales de la familia, por periodo y con comparación ----------
  const TOT = (extra = {}) => ({ peticiones: 22, gracias: 6, respuestas: 4, velas: 147, presentes: 9, solicitudes: 'menos-de-3', altas: 3, bajas: 'menos-de-3',
    activos: 14, miembros: 18, peticiones_vistas: 22, peticiones_con_vela: 21, horas_primera_vela: 2,
    a_familia: 15, a_grupo: 5, a_personas: 8, anonimas: 'menos-de-3', retiradas: 1, dias_respuesta: 6, con_3_personas: 17, repiten: 11, horas_paso: 5, ...extra });
  // Como el servidor: lo delicado, solo de meses, trimestres y años ya terminados (hoy es 20 de diciembre de 2026).
  const SIN_DELICADAS = { activos: null, repiten: null, altas: null, bajas: null, solicitudes: null, anonimas: null, retiradas: null };
  const tapa = (desde, hasta) => {
    const [a, m] = desde.split('-').map(Number), fin = n => new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 10);
    return desde.endsWith('-01') && hasta <= '2026-12-20' && [1, 3, 12].some(n => (m - 1) % n === 0 && fin(n) === hasta) ? {} : SIN_DELICADAS;
  };
  const PANEL = q => ({ estado: 200, datos: {
    actual: { desde: q.get('desde'), hasta: q.get('hasta'), ...TOT(tapa(q.get('desde'), q.get('hasta'))) },
    antes: q.get('cdesde') ? { desde: q.get('cdesde'), hasta: q.get('chasta'), ...TOT({ peticiones: 18, gracias: 3, velas: 121, activos: 11, peticiones_vistas: 18, peticiones_con_vela: 17, horas_primera_vela: 3, miembros: 15, ...tapa(q.get('cdesde'), q.get('chasta')) }) } : null,
    semanas: Array.from({ length: 12 }, (_, k) => ({ inicio: '2026-09-' + String(7 + k).padStart(2, '0'), peticiones: k })),
    datos_desde: '2026-09-01' } });
  const conPanel = (extra = {}) => conAdmin({ 'GET /api/admin/panel': r => PANEL(new URL(r.url()).searchParams), ...extra });
  // El panel se prueba el 20 de diciembre: con 20 días de mes ya se puede comparar (hacen falta 7).
  const DIA20 = new Date('2026-12-20T10:00:00+01:00');
  const abrirPanel = async (page, hoy = DIA20) => { await abrirMas(page, DIA20); await page.clock.setFixedTime(hoy); await page.click('#abrirAdmin'); await page.click('#abrirPanel'); await expect(page.locator('#panel')).toBeVisible(); await page.click('#panelCambiar'); };
  // El dato que acompaña a un nombre («Peticiones» → 22 y su comparación) y las tres preguntas.
  const fila = (page, nombre) => page.locator('#panelDatos dt').filter({ hasText: new RegExp(`^${nombre}$`) }).locator('xpath=following-sibling::dd[1]');
  const pregunta = (page, id) => page.locator('#' + id).locator('..');
  const desplegar = (page, titulo) => page.locator('#panelDatos summary', { hasText: titulo }).click();
  const consultas = recibido => recibido.filter(r => r.clave === 'GET /api/admin/panel').map(r => Object.fromEntries(new URLSearchParams(r.busqueda)));

  test('panel: por defecto, este mes comparado con el anterior', async ({ page }) => {
    const recibido = await servidor(page, conPanel());
    await abrirPanel(page);
    await expect(page.locator('#panelResumen')).toHaveText('Diciembre de 2026 (en curso). Comparado con los mismos días de noviembre de 2026 (hasta el 20 de noviembre).');
    await expect.poll(() => consultas(recibido).at(-1)).toEqual({ tipo: 'mes', desde: '2026-12-01', hasta: '2027-01-01', cdesde: '2026-11-01', chasta: '2026-11-21' });
    await expect(fila(page, 'Peticiones')).toContainText('22'); await expect(fila(page, 'Peticiones')).toContainText('Antes: 18 · +4 (+22 %)');
    await expect(fila(page, 'Acciones de gracias')).toContainText('Antes: 3 · +3');
    await expect(fila(page, 'Acciones de gracias')).not.toContainText('%');   // con menos de 10 antes, sin porcentaje
    await expect(page.locator('#panel')).toContainText('21 de 22 tuvieron al menos una vela');
    // Noviembre, ya terminado: ahora sí se dan las cifras delicadas, y se comparan con octubre.
    await page.selectOption('#panelCual', { index: 1 });
    await expect(pregunta(page, 'panelVivaT')).toContainText('14 personas'); await expect(pregunta(page, 'panelVivaT')).toContainText('Antes: 11 · +3 (+27 %)');
    await expect(fila(page, 'Bajas')).toContainText('menos de 3');
    await expect(page.locator('#panel')).not.toContainText('menos-de-3');
  });

  test('panel: las cifras delicadas no salen en periodos sin terminar, semanas ni fechas a medida, y dice por qué', async ({ page }) => {
    await servidor(page, conPanel());
    await abrirPanel(page);
    const sinDelicadas = async () => {
      await expect(pregunta(page, 'panelVivaT')).toContainText('Cuántas personas han participado solo se dice de meses, trimestres y años ya terminados. Así ninguna cifra señala a nadie.');
      await expect(pregunta(page, 'panelFamT')).toContainText('Las altas y las bajas, solo de meses, trimestres y años ya terminados.');
      for (const f of ['Altas', 'Bajas', 'Sin nombre', 'Retiradas por su autor', 'Han pedido entrar', 'Ya participaron el periodo anterior']) await expect(fila(page, f)).toHaveCount(0);
      await expect(fila(page, 'Peticiones')).toContainText('22');
    };
    await sinDelicadas();                                                  // el mes en curso
    const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#panelCsv')]);
    expect(fs.readFileSync(await csv.path(), 'utf8')).not.toMatch(/Altas|Bajas|Sin nombre|Personas que han pedido/);
    await page.selectOption('#panelTipo', 'semana'); await page.selectOption('#panelCual', { index: 1 }); await expect(page.locator('#panelResumen')).toContainText('Semana del 7'); await sinDelicadas();
    // Un mes terminado comparado con fechas sueltas: se da la del mes, sin «Antes».
    await page.selectOption('#panelTipo', 'mes'); await page.selectOption('#panelCual', { index: 1 }); await page.selectOption('#panelComparar', 'otro');
    await page.fill('#panelCDesde', '2026-10-05'); await page.fill('#panelCHasta', '2026-10-20');
    await expect(fila(page, 'Altas')).toHaveText('3');
    await expect(fila(page, 'Peticiones')).toContainText('Antes: 18');
  });

  test('panel: una línea dice cómo va la copia de seguridad', async ({ page }) => {
    let copia; await servidor(page, conPanel({ 'GET /api/admin/panel': r => { const x = PANEL(new URL(r.url()).searchParams); return { ...x, datos: copia ? { ...x.datos, copia } : x.datos }; } }));
    await abrirPanel(page); const linea = page.locator('#panelCopia');
    await expect(page.locator('#panelNota')).toContainText('Hay datos desde'); await expect(linea).toBeHidden();
    const ver = async (c, texto) => { copia = c; await page.selectOption('#panelTipo', await page.locator('#panelTipo').inputValue() === 'mes' ? 'semana' : 'mes'); await expect(linea).toHaveText(texto); };
    await ver({ ultima: '2026-12-20T03:47:10.000Z', bien: true }, 'Última copia: hoy, 4:47. Todo bien.');
    await ver({ ultima: '2026-12-18T03:47:10.000Z', bien: false }, 'Última copia: el 18 de diciembre de 2026, 4:47. No se está guardando: avisa a Claude.');
    await ver({ ultima: null, bien: true }, 'La primera copia de seguridad se hará esta madrugada.');
    await ver({ ultima: null, bien: false }, 'La copia de seguridad no se está guardando: avisa a Claude.');
  });

  test('panel: elegir año y compararlo con el año anterior', async ({ page }) => {
    const recibido = await servidor(page, conPanel());
    await abrirPanel(page);
    await page.selectOption('#panelTipo', 'año');
    await page.selectOption('#panelComparar', 'año');
    await expect(page.locator('#panelResumen')).toHaveText('2026 (en curso). Comparado con los mismos días de 2025 (hasta el 20 de diciembre).');
    await expect.poll(() => consultas(recibido).at(-1)).toEqual({ tipo: 'año', desde: '2026-01-01', hasta: '2027-01-01', cdesde: '2025-01-01', chasta: '2025-12-21' });
    await page.selectOption('#panelTipo', 'trimestre');
    await page.selectOption('#panelCual', { index: 1 });
    await expect(page.locator('#panelResumen')).toHaveText('3.er trimestre de 2026. Comparado con 3.er trimestre de 2025.');
    await page.selectOption('#panelComparar', 'nada');
    await expect(page.locator('#panelResumen')).toHaveText('3.er trimestre de 2026.');
    await expect(fila(page, 'Peticiones')).toContainText('22'); await expect(page.locator('#panelDatos')).not.toContainText('Antes');
  });

  test('panel: fechas concretas, al menos 7 días y sin «personas que han acompañado»', async ({ page }) => {
    const recibido = await servidor(page, conPanel());
    await abrirPanel(page);
    await page.selectOption('#panelTipo', 'medida');
    await page.fill('#panelDesde', '2026-11-03'); await page.fill('#panelHasta', '2026-11-05');
    await expect(page.locator('#panelEstado')).toHaveText('Elige al menos 7 días: con menos, una cifra podría delatar quién ha hecho algo.');
    await page.fill('#panelHasta', '2026-11-16');
    await expect(page.locator('#panelResumen')).toHaveText('Del 3 de noviembre al 16 de noviembre de 2026 (14 días). Comparado con los 14 días anteriores.');
    await expect.poll(() => consultas(recibido).at(-1)).toEqual({ desde: '2026-11-03', hasta: '2026-11-17', cdesde: '2026-10-20', chasta: '2026-11-03' });
    await expect(pregunta(page, 'panelVivaT')).toContainText('solo se dice de meses, trimestres y años ya terminados');
  });

  test('panel: antes de que hubiera datos lo dice, en vez de mostrar ceros', async ({ page }) => {
    await servidor(page, conPanel());
    await abrirPanel(page);
    await page.selectOption('#panelComparar', 'año');
    await expect(fila(page, 'Peticiones')).toContainText('sin datos de entonces');
    await expect(page.locator('#panel')).toContainText('Hay datos desde el 1 de septiembre de 2026');
  });

  test('panel: exportar a PDF crea el fichero y lo abre en el menú de compartir del móvil', async ({ page }) => {
    await servidor(page, conPanel());
    // Como en el iPhone: hay menú de compartir con ficheros (y no hay impresora).
    await page.addInitScript(() => {
      window.__compartido = [];
      navigator.canShare = d => !!(d && d.files);
      navigator.share = async d => { const f = d.files[0]; window.__compartido.push({ nombre: f.name, tipo: f.type, texto: new TextDecoder('latin1').decode(await f.arrayBuffer()) }); };
      window.print = () => { throw new Error('no se debe imprimir'); };
    });
    await abrirPanel(page); await page.selectOption('#panelCual', { index: 1 });   // noviembre, ya terminado: con todas las filas
    await expect(fila(page, 'Bajas')).toContainText('menos de 3');
    await page.click('#panelPdf');
    await expect.poll(() => page.evaluate(() => window.__compartido.length)).toBe(1);
    const [pdf] = await page.evaluate(() => window.__compartido);
    expect(pdf.nombre).toBe('la-capilla-informe-2026-11-01.pdf');
    expect(pdf.tipo).toBe('application/pdf');
    expect(pdf.texto.startsWith('%PDF-')).toBe(true);
    for (const t of ['La Palabra de hoy', 'LA CAPILLA · INFORME DEL PANEL', 'lapalabradehoy.org', 'Noviembre de 2026. Comparado con octubre de 2026.', 'Exportado el 20 de diciembre de 2026',
      'Peticiones', '+4 \\(+22 %\\)', 'Rosarios entre todos', 'Novedades contadas', 'Totales de la familia, sin nombres ni textos', '/DCTDecode', 'Retiradas por su autor', 'Lo pedido cada semana']) expect(pdf.texto).toContain(t);
    // Con todas las filas no cabe en una hoja: las semanas pasan a la segunda, y las dos llevan el pie.
    expect(pdf.texto).toContain('/Count 2');
    expect(pdf.texto.split('Totales de la familia, sin nombres ni textos').length - 1).toBe(2);
  });

  test('panel: sin menú de compartir, el PDF se descarga', async ({ page }) => {
    await servidor(page, conPanel());
    await page.addInitScript(() => { navigator.canShare = () => false; });
    await abrirPanel(page);
    await expect(fila(page, 'Peticiones')).toContainText('22');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#panelPdf')]);
    expect(descarga.suggestedFilename()).toBe('la-capilla-informe-2026-12-01.pdf');
    expect(fs.readFileSync(await descarga.path(), 'latin1').startsWith('%PDF-')).toBe(true);
  });

  test('panel: descargar en una hoja de cálculo', async ({ page }) => {
    await servidor(page, conPanel());
    await abrirPanel(page); await page.selectOption('#panelCual', { index: 1 });   // noviembre, ya terminado
    await expect(fila(page, 'Bajas')).toContainText('menos de 3');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#panelCsv')]);
    expect(descarga.suggestedFilename()).toBe('la-capilla-panel-2026-11-01.csv');
    const csv = fs.readFileSync(await descarga.path(), 'utf8');
    expect(csv).toContain('Cifra;Noviembre de 2026;Octubre de 2026;Diferencia');
    expect(csv).toContain('Peticiones;22;18;4');
    expect(csv).toContain('Bajas;menos de 3;menos de 3;');
    expect(csv).toContain('Para un grupo;5;5;0');
    expect(csv).toContain('Días hasta dar gracias (mediana);6;6;0');
  });

  test('panel: a quién se pide, si se acompaña de verdad y quién repite', async ({ page }) => {
    await servidor(page, conPanel());
    await abrirPanel(page); await page.selectOption('#panelCual', { index: 1 });   // noviembre, ya terminado
    const p = page.locator('#panel');
    await expect(pregunta(page, 'panelSolosT')).toContainText(/17 de 22\s*peticiones las acompañaron 3 personas o más\./);
    await desplegar(page, 'Ver más detalle');
    await expect(fila(page, 'Días hasta dar gracias \\(mediana\\)')).toContainText('6');
    const comparte = page.locator('section[aria-label="Más detalle"]');
    await expect(comparte).toContainText('Para toda la familia'); await expect(comparte).toContainText('15');
    await expect(comparte).toContainText('Para un grupo'); await expect(comparte).toContainText('Para personas elegidas');
    await expect(comparte).toContainText('Sin nombre'); await expect(comparte).toContainText('menos de 3');
    await expect(comparte).toContainText('Retiradas por su autor');
    await expect(p).toContainText('Ya participaron el periodo anterior');
    await expect(p).toContainText('Horas hasta dar paso (mediana)');
  });

  // ---------- Panel: que diga la verdad (revisión del 25 dic 2026) ----------
  const conDatos = cambia => conPanel({ 'GET /api/admin/panel': r => { const x = PANEL(new URL(r.url()).searchParams); cambia(x.datos); return x; } });

  test('panel: con menos de 7 días de periodo en curso no compara, y dice por qué', async ({ page }) => {
    const recibido = await servidor(page, conPanel());
    await abrirPanel(page, HOY);                                          // 2 de diciembre
    await expect(page.locator('#panelResumen')).toHaveText('Diciembre de 2026 (en curso). Se podrá comparar cuando lleve al menos 7 días.');
    await expect.poll(() => consultas(recibido).at(-1)).toEqual({ tipo: 'mes', desde: '2026-12-01', hasta: '2027-01-01' });
    await expect(fila(page, 'Peticiones')).toContainText('22');
    await expect(page.locator('#panelDatos')).not.toContainText('Antes');
    await page.selectOption('#panelTipo', 'semana');
    await expect(page.locator('#panelResumen')).toContainText('(en curso). Se podrá comparar cuando termine.');
    await page.selectOption('#panelCual', { index: 1 });                  // una semana ya terminada se compara entera
    await expect.poll(() => consultas(recibido).at(-1)).toEqual({ tipo: 'semana', desde: '2026-11-23', hasta: '2026-11-30', cdesde: '2026-11-16', chasta: '2026-11-23' });
  });

  test('panel: el 30 de marzo se compara con febrero entero, sin pasarse a marzo', async ({ page }) => {
    const recibido = await servidor(page, conPanel());
    await abrirPanel(page, new Date('2027-03-30T10:00:00+02:00'));
    await expect.poll(() => consultas(recibido).at(-1)).toMatchObject({ cdesde: '2027-02-01', chasta: '2027-03-01' });
    await expect(page.locator('#panelResumen')).toHaveText('Marzo de 2027 (en curso). Comparado con febrero de 2027.');
  });

  test('panel: si del periodo anterior solo hay una parte, enseña la cifra pero no la diferencia', async ({ page }) => {
    await servidor(page, conDatos(d => { d.datos_desde = '2026-11-10'; }));
    await abrirPanel(page);
    await expect(page.locator('#panelDatos')).toContainText('Solo hay datos desde el 10 de noviembre de 2026: las cifras de antes están incompletas y no se calcula la diferencia.');
    await expect(fila(page, 'Peticiones')).toContainText('Antes: 18');
    await expect(page.locator('#panelDatos')).not.toContainText('%');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#panelCsv')]);
    expect(fs.readFileSync(await descarga.path(), 'utf8')).toContain('Peticiones;22;18;\r\n');
  });

  test('panel: la gráfica no pinta ceros de cuando no se contaba, y avisa de la semana en curso', async ({ page }) => {
    const semanas = ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'].map((inicio, k) => ({ inicio, peticiones: k }));
    await servidor(page, conDatos(d => { d.datos_desde = '2026-12-03'; d.semanas = semanas; }));
    await abrirPanel(page);
    await expect(page.locator('.panel-barras li')).toHaveCount(3);        // fuera la del 23 al 29 de noviembre
    await expect(page.locator('.panel-barras li').first()).toContainText('30 nov');
    await expect(page.locator('.panel-barras').locator('..')).toContainText('La última semana aún no ha terminado.');
  });

  test('panel: horas y días con un decimal como mucho, también en la hoja de cálculo', async ({ page }) => {
    await servidor(page, conDatos(d => { Object.assign(d.actual, { horas_primera_vela: 3.1666666666666665, dias_respuesta: 0.4, horas_paso: 5.216666666666667 }); d.antes.horas_paso = 2.04; }));
    await abrirPanel(page);
    const p = page.locator('#panel');
    await expect(p).toContainText('La mitad recibió la primera en 3,2 horas o menos.');
    await expect(fila(page, 'Días hasta dar gracias \\(mediana\\)')).toContainText('0,4');
    await expect(p).toContainText('Antes: 2 · +3,2');
    const textos = await p.locator('#panelDatos b, #panelDatos p, #panelDatos small').allTextContents();   // cada texto por separado
    expect(textos.filter(t => /\d[.,]\d{2}/.test(t))).toEqual([]);
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#panelCsv')]);
    expect(fs.readFileSync(await descarga.path(), 'utf8')).toContain('Horas hasta dar paso (mediana);5,2;2;3,2');
  });

  test('panel: a 360 px y con la letra al máximo, ningún texto se sale de su tarjeta', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await servidor(page, conPanel());
    await abrirPanel(page);
    await page.selectOption('#panelComparar', 'año');
    await expect(fila(page, 'Peticiones')).toContainText('sin datos de entonces');
    await desplegar(page, 'Ver más detalle'); await desplegar(page, 'cada semana');
    for (const [comparar, letra] of [['año', '100%'], ['año', '150%'], ['anterior', '100%'], ['anterior', '150%']]) {
      await page.selectOption('#panelComparar', comparar);
      await expect(fila(page, 'Velas encendidas')).toContainText(comparar === 'año' ? 'sin datos' : '+26 (+21 %)');
      const fuera = await page.evaluate(l => {
        document.querySelector('#panel').style.fontSize = l;
        return [...document.querySelectorAll('.panel-tarjeta')].flatMap(t => {
          const limite = t.getBoundingClientRect().right;
          const textos = document.createTreeWalker(t, NodeFilter.SHOW_TEXT), mal = [];   // se miden las letras, no las cajas
          while (textos.nextNode()) { const r = document.createRange(); r.selectNodeContents(textos.currentNode); if (r.getBoundingClientRect().right > limite + 0.5) mal.push(textos.currentNode.data); }
          const letras = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
          for (const dt of t.querySelectorAll('dt')) if (letras(dt).right > letras(dt.nextElementSibling).left) mal.push('se pisa: ' + dt.textContent);
          return mal;
        });
      }, letra);
      expect(fuera, letra).toEqual([]);
    }
  });

  test('uso: toda acción que el código cuenta está en la lista permitida (si no, se pierde sin avisar)', () => {
    const dir = path.join(RAIZ, 'js');
    const lista = fs.readFileSync(path.join(dir, 'uso.js'), 'utf8').match(/USO_ACCIONES = new Set\(\[([\s\S]*?)\]\)/)[1];
    const permitidas = new Set([...lista.matchAll(/'([a-z0-9-]+)'/g)].map(m => m[1]));
    const usadas = fs.readdirSync(dir).flatMap(f => [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/\bcontar\(([^)]*)\)/g)])
      .flatMap(m => [...m[1].matchAll(/'([a-z]+(?:-[a-z0-9]+)*)'/g)].map(x => x[1])).filter(a => a !== 'gracias');   // «estado === 'gracias'» es la condición, no una acción
    expect(usadas.length).toBeGreaterThan(20);
    expect(usadas.filter(a => !permitidas.has(a))).toEqual([]);
  });

  // ---------- Panel en tres preguntas (fase 2, 25 dic 2026) ----------
  test('panel: tres preguntas a la vista; los filtros y el detalle, recogidos', async ({ page }) => {
    await servidor(page, conPanel());
    await abrirPanel(page);
    await page.click('#panelCambiar');                                    // abrirPanel los despliega: se vuelven a recoger
    await expect(page.locator('#panelFiltros')).toBeHidden(); await expect(page.locator('#panelCambiar')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#panelDatos h3')).toHaveText(['¿Se acompaña a quien pide?', '¿Está viva La capilla?', '¿Cómo está la familia?']);
    await expect(fila(page, 'Velas encendidas')).toBeHidden();
    await desplegar(page, 'Ver más detalle');
    await expect(fila(page, 'Velas encendidas')).toContainText('147');
    await page.click('#panelCambiar'); await page.selectOption('#panelComparar', 'nada');
    await expect(page.locator('#panelDatos')).not.toContainText('Antes');
    await expect(fila(page, 'Velas encendidas')).toBeVisible();            // al cambiar el periodo, el detalle sigue abierto
  });

  test('panel: Rosarios y novenas aparte de las peticiones; novedades y reacciones a la vista', async ({ page }) => {
    await servidor(page, conDatos(d => { Object.assign(d.actual, { rosarios: 4, novenas: 1, novedades: 8, reacciones: 31 }); Object.assign(d.antes, { rosarios: 3, novenas: 0, novedades: 5, reacciones: 22 }); }));
    await abrirPanel(page);
    await expect(fila(page, 'Peticiones')).toContainText('17'); await expect(fila(page, 'Peticiones')).toContainText('Antes: 15 · +2');
    await expect(fila(page, 'Rosarios entre todos')).toContainText('4'); await expect(fila(page, 'Novenas por una intención')).toContainText('1');
    await desplegar(page, 'Ver más detalle');
    await expect(fila(page, 'Novedades contadas')).toContainText('Antes: 5 · +3'); await expect(fila(page, 'Reacciones')).toContainText('31');
  });

  test('panel: las peticiones de las últimas 48 horas se dicen aparte, sin contarlas como «sin vela»', async ({ page }) => {
    let datos = { peticiones_vistas: 20, con_3_personas: 16, peticiones_con_vela: 19, peticiones_recientes: 2 };
    await servidor(page, conDatos(d => { Object.assign(d.actual, datos); }));
    await abrirPanel(page);
    const p = pregunta(page, 'panelSolosT');
    await expect(p).toContainText('Otras 2 son de las últimas 48 horas: aún están a tiempo.');
    await expect(p.locator('.panel-puntos i')).toHaveCount(20); await expect(p.locator('.panel-puntos i.si')).toHaveCount(16);
    datos = { peticiones_vistas: 0, con_3_personas: 0, peticiones_con_vela: 0, peticiones_recientes: 1 };
    await page.selectOption('#panelComparar', 'nada');
    await expect(p).toContainText('La única petición es de las últimas 48 horas: aún está a tiempo.');
    datos = { peticiones_vistas: 0, con_3_personas: 0, peticiones_con_vela: 0, peticiones_recientes: 0 };
    await page.selectOption('#panelComparar', 'anterior');
    await expect(p).toContainText('No hubo peticiones en este periodo.');
  });

  test('panel: sin conexión lo dice y deja reintentar', async ({ page }) => {
    let corte = true;
    await servidor(page, conPanel({ 'GET /api/admin/panel': r => corte ? 'cortar' : PANEL(new URL(r.url()).searchParams) }));
    await abrirPanel(page);
    await expect(page.locator('#panelEstado')).toHaveText(SIN_RED);
    corte = false; await page.click('#panelReintentar');
    await expect(fila(page, 'Peticiones')).toContainText('22');
  });

  for (const esquema of ['light', 'dark']) {
    test(`administración sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page, conPanel());
      await abrirMas(page); await auditar(page, '«Más» con La capilla');
      await page.click('#abrirAdmin'); await expect(page.locator('#adminMiembros li')).toHaveCount(2);
      await auditar(page, 'administración');
      await page.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Rechazar' }).click();
      await auditar(page, 'confirmación');
      await page.click('#capConfirmaNo');
      await page.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Dar paso' }).click();
      await auditar(page, 'dar paso');
      await page.locator('#darPaso').getByRole('button', { name: 'Cancelar' }).click();
      await page.getByRole('button', { name: 'Pedro: ver su ficha' }).click();
      await auditar(page, 'ficha');
      await page.click('#fichaX'); await page.click('#abrirPanel');
      await expect(page.locator('#panelDatos h3')).toHaveCount(3);
      await page.click('#panelCambiar'); for (const x of await page.locator('#panelDatos summary').all()) await x.click();
      await auditar(page, 'panel');
    });

    test(`dentro de La capilla se resalta su pestaña, no «Hoy» (${esquema === 'light' ? 'claro' : 'noche'})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page);
      await abrir(page, { ruta: '/?capilla=1' });
      const color = sel => page.locator(sel).evaluate(e => getComputedStyle(e).color);
      const hoyFuera = await color('#navToday');
      await abrirCapilla(page);
      expect(await color('#navCapilla')).not.toBe(await color('#navToday'));
      expect(await color('#navToday')).not.toBe(hoyFuera);
      await expect(page.locator('#navCapilla')).toHaveAttribute('aria-current', 'page');
    });
  }
});

// La capilla, Fase 1B: peticiones, gracias, velas y grupos (y la entrada con números). El servidor se simula.
// Novenas (24 dic): la app y el servidor calculan las mismas fechas (js/ y worker/novenas-fechas.js).
test('novenas: las fechas de la app coinciden con las del servidor', async ({ page }) => {
  const { novenasDelAño } = await import('../worker/novenas-fechas.js');
  await abrir(page);
  for (let y = 2026; y <= 2050; y++) expect(await page.evaluate(a => novenasDelAño(a), y), String(y)).toEqual(novenasDelAño(y));
  expect(await page.evaluate(() => novenasDeHoy('2026-12-18').map(n => [n.id, n.dia]))).toEqual([['navidad', 3]]);
});

test.describe('La capilla · peticiones', () => {
  const ANA = { nombre: 'Ana', estado: 'aprobado', es_admin: false };
  const HACE = m => new Date(Date.parse('2026-12-13T10:00:00+01:00') - m * 60000).toISOString();
  const PET = (id, extra = {}) => ({ id, estado: 'pide', texto: `Petición ${id}`, respuesta: null, autor: 'María', mia: false,
    para: { todos: true }, velas: 2, vela_hoy: false, creada_en: HACE(id * 10), gracias_en: null, ...extra });
  const LISTA = [
    PET(5, { texto: 'Por mi padre, que está ingresado' }),
    PET(6, { autor: null, texto: 'Por una situación difícil' }),
    PET(7, { autor: 'Pedro', para: { tu: true, otros: 4 } }),
    PET(8, { autor: 'Ana', mia: true, para: { n: 5, grupo: 'Hermanos' }, texto: 'Por mi entrevista' }),
    PET(9, { estado: 'gracias', autor: 'Lucía', texto: '¡Las pruebas han salido bien!', gracias_en: HACE(5) }),
  ];
  // Lo que da GET /api/capilla: sin avisos ni velas, salvo lo que se cambie.
  const CAPILLA = (extra = {}) => ({ velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0,
    numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 }, ...extra });
  const NUMEROS = (pf, pm, gf, gm, presentes = 0) => ({ peticiones: { familia: pf, mias: pm }, gracias: { familia: gf, mias: gm }, presentes });
  // Servidor falso con un miembro dentro; cada ruta se puede sustituir.
  async function servidor(page, extra = {}) {
    const recibido = [];
    const rutas = {
      'GET /api/yo': { estado: 200, datos: ANA },
      'GET /api/peticiones': { estado: 200, datos: LISTA },
      'GET /api/capilla': { estado: 200, datos: CAPILLA() },
      'POST /api/capilla/vista': { estado: 204 },
      'GET /api/familia': { estado: 200, datos: [{ id: 2, nombre: 'Luis' }, { id: 3, nombre: 'María' }, { id: 4, nombre: 'Pedro' }] },
      'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [2, 3, 4, 5, 6] }] },
      ...extra,
    };
    await page.route('**/api/**', async r => {
      const url = new URL(r.request().url()), clave = r.request().method() + ' ' + url.pathname;
      recibido.push({ clave, cuerpo: r.request().postData(), busqueda: url.search });
      let resp = rutas[clave];
      if (typeof resp === 'function') resp = resp(r.request());
      if (resp === 'cortar') return r.abort('internetdisconnected');
      if (!resp) resp = { estado: 404, datos: { error: 'no-existe' } };
      return r.fulfill({ status: resp.estado, contentType: 'application/json', body: resp.datos === undefined ? '' : JSON.stringify(resp.datos) });
    });
    return recibido;
  }
  const entrarEnCapilla = async page => {
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page, { ruta: '/?capilla=1' });
    await page.click('#navCapilla'); await expect(page.locator('#capilla')).toBeVisible();
  };
  const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const auditar = async (page, donde) => {
    // Se mira la pantalla ya quieta: los pasos de la oración entran con un fundido de un segundo, y a medias el texto aún está tenue.
    await page.waitForTimeout(400);
    await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    await page.evaluate(AXE);
    const fallos = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }))
      .violations.map(v => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    expect(fallos, donde).toEqual([]);
  };
  const abrirLista = async page => { await page.getByRole('button', { name: /^Peticiones/ }).click(); await expect(page.locator('.cap-tarjeta').first()).toBeVisible(); };

  // ---------- RU-10 (boceto del 23 dic): ofrecer el Rosario personal por la familia ----------
  const abrirRosarioHoy = async (page, miembro = true) => {
    if (miembro) await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page, { ruta: '/?capilla=1' });
    await page.click('.orar-rosario');
  };
  const saltarHastaElFinal = async page => { for (let k = 0; k < 6; k++) await page.click('#ovSig'); await expect(page.locator('#ovPaso')).toHaveText('Letanías'); };
  const cuerpoDe = (recibido, clave) => recibido.filter(x => x.clave === clave).map(x => JSON.parse(x.cuerpo));

  test('RU-10: quien está en La capilla elige cómo rezar; «Y por la familia» empieza en «solo por lo mío»', async ({ page }) => {
    const recibido = await servidor(page);
    await abrirRosarioHoy(page);
    await expect(page.locator('.ov-preg')).toHaveText('¿Cómo quieres rezar el Rosario hoy?');
    const yo = page.getByRole('button', { name: /^Rezarlo yo/ }), fam = page.getByRole('button', { name: /^Rezarlo con la familia/ });
    await expect(yo).toBeVisible(); await expect(fam).toBeVisible();
    const a = await yo.boundingBox(), b = await fam.boundingBox();
    expect(Math.abs(a.width - b.width)).toBeLessThan(2); expect(Math.abs(a.height - b.height)).toBeLessThan(2);
    await expect(page.locator('#ovSig')).toBeHidden();
    await auditar(page, 'rosario: cómo rezarlo');
    await yo.click();
    await expect(page.locator('.ov-preg')).toHaveText(/^Misterios /);
    const grupo = page.getByRole('radiogroup', { name: 'Ofrecer también por la familia' });
    await expect(grupo.getByRole('radio', { name: 'No, solo por lo mío' })).toHaveAttribute('aria-checked', 'true');
    await auditar(page, 'rosario: y por la familia');
    await saltarHastaElFinal(page);
    await page.getByRole('button', { name: 'Terminar' }).click();
    await expect(page.locator('.rs-fin')).toContainText('Quédate en paz.'); await expect(page.locator('#rsFinRes')).toBeEmpty();   // la despedida, siempre (A38)
    await page.getByRole('button', { name: 'Volver a Hoy' }).click();
    await expect(page.locator('#orar')).toBeHidden();
    expect(cuerpoDe(recibido, 'POST /api/rosario/ofrecido')).toEqual([]);   // solo por lo mío: nada sale del móvil
  });

  test('RU-10: elegir qué ofrecer; al terminar llega la vela y el «¡Gracias a Dios!», y se dice de verdad', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/rosario/ofrecido': { estado: 200, datos: { velas: 1, gracias: 1 } } });
    await abrirRosarioHoy(page);
    await page.getByRole('button', { name: /^Rezarlo yo/ }).click();
    await page.getByRole('radio', { name: 'Elegir qué ofrecer' }).click();
    const pide = page.getByRole('group', { name: 'Pedimos por' }), gracias = page.getByRole('group', { name: 'Damos gracias por' });
    await expect(pide.getByRole('button')).toHaveText(['Por mi padre, que está ingresado', 'Por una situación difícil', 'Petición 7']);   // no salen las mías
    await expect(gracias.getByRole('button')).toHaveText(['¡Las pruebas han salido bien!']);
    await pide.getByRole('button', { name: 'Por mi padre, que está ingresado' }).click();
    await gracias.getByRole('button', { name: '¡Las pruebas han salido bien!' }).click();
    await expect(pide.getByRole('button', { name: 'Por mi padre, que está ingresado' })).toHaveAttribute('aria-pressed', 'true');
    await page.click('#ovSig');
    await expect(page.locator('.rs-fam-ofr')).toHaveText('Y por la familia: «Por mi padre, que está ingresado» y 1 más');
    for (let k = 0; k < 5; k++) await page.click('#ovSig');
    await page.getByRole('button', { name: 'Terminar' }).click();
    await expect(page.locator('.rs-fin h2')).toHaveText('Tu Rosario está rezado');
    await expect(page.locator('.rs-fin')).toContainText('Tu vela ya está encendida en 1 petición de la familia.');
    await expect(page.locator('.rs-fin')).toContainText('Y tu «¡Gracias a Dios!», en 1 acción de gracias.');
    expect(cuerpoDe(recibido, 'POST /api/rosario/ofrecido')).toEqual([{ pide: [5], gracias: [9] }]);
    await auditar(page, 'rosario: final con la familia');
    await page.getByRole('button', { name: 'Volver a Hoy' }).click();
    await expect(page.locator('#orar')).toBeHidden();
  });

  test('Rosario a medias: lo elegido de la familia no se pierde, ni se guardan sus textos en el móvil', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/rosario/ofrecido': { estado: 200, datos: { velas: 1, gracias: 0 } } });
    await abrirRosarioHoy(page);
    await page.getByRole('button', { name: /^Rezarlo yo/ }).click();
    await page.getByRole('radio', { name: 'Elegir qué ofrecer' }).click();
    await page.getByRole('button', { name: 'Por mi padre, que está ingresado' }).click();
    await page.click('#ovSig'); await page.click('#ovSig');
    expect(await page.evaluate(() => localStorage.getItem('pl-a-medias'))).not.toContain('padre');
    await page.evaluate(() => cerrarOrar()); await page.evaluate(() => abrirRosario());
    await page.getByRole('button', { name: 'Seguir desde ahí' }).click();
    await expect(page.locator('.rs-fam-ofr')).toHaveText('Y por la familia: «Por mi padre, que está ingresado»');
    for (let k = 0; k < 4; k++) await page.click('#ovSig');
    await page.getByRole('button', { name: 'Terminar' }).click();
    await expect(page.locator('.rs-fin')).toContainText('Tu vela ya está encendida en 1 petición de la familia.');
    expect(cuerpoDe(recibido, 'POST /api/rosario/ofrecido')).toEqual([{ pide: [5] }]);
  });

  test('RU-10: «Por todo lo que pide la familia» y «Ver todas»', async ({ page }) => {
    const muchas = [...Array.from({ length: 7 }, (_, i) => PET(20 + i, { texto: `Por la familia ${i}` })), LISTA[4]];
    const recibido = await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: muchas }, 'POST /api/rosario/ofrecido': { estado: 200, datos: { velas: 7, gracias: 0 } } });
    await abrirRosarioHoy(page);
    await page.getByRole('button', { name: /^Rezarlo yo/ }).click();
    await page.getByRole('radio', { name: 'Elegir qué ofrecer' }).click();
    await expect(page.getByRole('group', { name: 'Pedimos por' }).getByRole('button')).toHaveCount(5);
    await page.getByRole('button', { name: 'Ver todas las peticiones (7)' }).click();
    await expect(page.getByRole('checkbox')).toHaveCount(7);
    await page.getByRole('checkbox', { name: /Por la familia 6/ }).check();
    await page.getByRole('button', { name: /^Listo/ }).click();
    await expect(page.getByRole('group', { name: 'Pedimos por' })).toContainText('Por la familia 6');
    await page.getByRole('radio', { name: 'Por todo lo que pide la familia' }).click();
    await saltarHastaElFinal(page);
    await page.getByRole('button', { name: 'Terminar' }).click();
    await expect(page.locator('.rs-fin')).toContainText('Tu vela ya está encendida en 7 peticiones de la familia.');
    expect(cuerpoDe(recibido, 'POST /api/rosario/ofrecido')).toEqual([{ todas: true }]);
  });

  test('RU-10: sin conexión al terminar, se dice y se puede reintentar', async ({ page }) => {
    let red = false;
    const recibido = await servidor(page, { 'POST /api/rosario/ofrecido': () => (red ? { estado: 200, datos: { velas: 1, gracias: 0 } } : 'cortar') });
    await abrirRosarioHoy(page);
    await page.getByRole('button', { name: /^Rezarlo yo/ }).click();
    await page.getByRole('radio', { name: 'Elegir qué ofrecer' }).click();
    await page.getByRole('group', { name: 'Pedimos por' }).getByRole('button').first().click();
    await saltarHastaElFinal(page);
    await page.getByRole('button', { name: 'Terminar' }).click();
    await expect(page.locator('.rs-fin')).toContainText('Sin conexión: tu vela no ha llegado todavía a la familia.');
    await expect(page.locator('.rs-fin')).not.toContainText('encendida');
    red = true;
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.locator('.rs-fin')).toContainText('Tu vela ya está encendida en 1 petición de la familia.');
    expect(cuerpoDe(recibido, 'POST /api/rosario/ofrecido').length).toBe(2);
  });

  test('T85: si la vela no llega, el aviso y «Reintentar» se ven sin bajar, también con la letra al máximo', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    let red = false;
    await servidor(page, { 'POST /api/rosario/ofrecido': () => (red ? { estado: 200, datos: { velas: 1, gracias: 0 } } : 'cortar') });
    await abrirRosarioHoy(page);
    await page.getByRole('button', { name: /^Rezarlo yo/ }).click();
    await page.getByRole('radio', { name: 'Por todo lo que pide la familia' }).click();
    await saltarHastaElFinal(page);
    await page.getByRole('button', { name: 'Terminar' }).click();
    const otra = page.getByRole('button', { name: 'Reintentar' });
    await expect(page.locator('.rs-fin')).toContainText('Sin conexión: tu vela no ha llegado'); await page.waitForTimeout(1200);
    const b = await otra.boundingBox(), c = await page.locator('#ovC').boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(c.y + c.height - 22);
    red = true; await otra.click();
    await expect(page.locator('.rs-fin')).toContainText('Tu vela ya está encendida en 1 petición de la familia.');
  });

  test('RU-10: «Rezarlo con la familia» lleva a «Rezar juntos»; sin La capilla, el Rosario empieza como siempre', async ({ page, browser }) => {
    await servidor(page, { 'GET /api/rosarios': { estado: 200, datos: [] } });
    await abrirRosarioHoy(page);
    await page.getByRole('button', { name: /^Rezarlo con la familia/ }).click();
    await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#capilla')).toBeVisible();
    await expect(page.locator('#capT')).toHaveText('Rezar juntos');
    await page.goBack(); await expect(page.locator('#capT')).not.toHaveText('Rezar juntos');
    const p2 = await browser.newPage();
    await servidor(p2);
    await abrirRosarioHoy(p2, false);
    await expect(p2.locator('.ov-preg')).toHaveText(/^Misterios /);
    await expect(p2.getByRole('radiogroup', { name: 'Ofrecer también por la familia' })).toHaveCount(0);
    await p2.close();
  });

  // ---------- Tarea 7 ----------
  test('entrada: dos puertas 🙏 Peticiones y 🙌 Gracias, sin «Para ti»; «Rezar juntos» solo en «Deja aquí lo que traes»', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toContainText('Lo que pide la familia y lo tuyo');
    await expect(page.getByRole('button', { name: /^Gracias/ })).toContainText('Lo que agradece la familia');
    await expect(page.getByRole('button', { name: /Para ti/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Deja aquí lo que traes' })).toBeVisible();
    // Juan, 23 dic: «Rezar juntos» es el tercer botón de «Deja aquí lo que traes», y no aparece en ningún otro sitio de la entrada.
    await expect(page.locator('#capilla').getByText('Rezar juntos')).toHaveCount(1);
    await expect(page.locator('.cap-traes #capJuntos')).toBeVisible();
  });

  test('entrada: las puertas llevan su número y van siempre debajo de «Pedir oración», con avisos y sin ellos', async ({ page }) => {
    let datos = CAPILLA({ numeros: NUMEROS(2, 1, 0, 0) });
    await servidor(page, { 'GET /api/capilla': () => ({ estado: 200, datos }) });
    await entrarEnCapilla(page);
    await expect(page.getByRole('button', { name: 'Peticiones, 3 novedades' })).toBeVisible();
    await expect(page.locator('.cap-puerta').first().locator('.num-nov')).toHaveText('3');
    await expect(page.locator('.cap-puerta').nth(1).locator('.num-nov')).toBeHidden();
    const y = async sel => (await page.locator(sel).first().boundingBox()).y;
    expect(await y('.cap-puerta')).toBeGreaterThan(await y('.cap-traes .cap-tiles'));   // Juan, 25 dic: «Deja aquí lo que traes» va siempre primero
    datos = CAPILLA();
    await page.getByRole('button', { name: 'Peticiones, 3 novedades' }).click(); await page.goBack();
    await expect(page.locator('.cap-puerta').first()).toBeVisible();
    await expect(page.locator('.cap-puerta .num-nov:visible')).toHaveCount(0);
    expect(await y('.cap-puerta')).toBeGreaterThan(await y('.cap-traes .cap-tiles'));
  });

  // ---------- T153 (A157, elegido por Juan el 2 ene 2027): «Hay algo nuevo» bajo la frase del día ----------
  test('T153: «Hay algo nuevo» se ve sin bajar, abre «Lo nuevo» y cada línea lleva a su sitio; «atrás» vuelve a la entrada', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ presentes: { nombres: ['Luis'], mas: 0 }, numeros: NUMEROS(2, 1, 1, 0, 1) }) } });
    await entrarEnCapilla(page);
    const boton = page.getByRole('button', { name: 'Hay algo nuevo' });
    await expect(boton).toBeInViewport();
    const y = async sel => (await page.locator(sel).first().boundingBox()).y;
    expect(await y('#capNuevoBtn')).toBeLessThan(await y('.cap-traes'));   // lo único que va por encima de «Deja aquí lo que traes»
    await boton.click();
    const hoja = page.locator('#capNuevo');
    await expect(hoja).toBeVisible();
    await expect(page.locator('#capNuevoT')).toBeFocused();
    await expect(hoja.locator('.cap-nuevo-linea')).toHaveText(['❤️Luis te tiene presente›', '🙏La familia reza por lo que pediste›',
      '🙏La familia pide oración›', '🙌La familia da gracias›']);   // dicen qué ha pasado, sin cifras; suman lo mismo que la barra: 5
    await expect(page.locator('#navCapilla .nav-num')).toHaveText('5');
    await hoja.getByRole('button', { name: 'La familia pide oración' }).click();
    await expect(hoja).toBeHidden();
    await expect(page.locator('#capT')).toHaveText('Peticiones');
    await expect(page.getByRole('button', { name: 'De la familia' })).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Deja aquí lo que traes' })).toBeVisible();
    await expect(hoja).toBeHidden();
    // «Cerrar» y «atrás» cierran la hoja y dejan la entrada donde estaba
    await page.getByRole('button', { name: 'Hay algo nuevo' }).click(); await expect(hoja).toBeVisible();
    await hoja.getByRole('button', { name: 'Cerrar' }).click(); await expect(hoja).toBeHidden();
    await expect(page.locator('#capNuevoBtn')).toBeFocused();
    await page.getByRole('button', { name: 'Hay algo nuevo' }).click(); await expect(hoja).toBeVisible();
    await page.goBack(); await expect(hoja).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Deja aquí lo que traes' })).toBeVisible();
  });

  test('T153: sin nada nuevo no hay botón, y la entrada no cambia de sitio', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    await expect(page.getByRole('heading', { name: 'Deja aquí lo que traes' })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.locator('#capNuevoBtn')).toHaveCount(0);
    await expect(page.locator('.cap-nuevo-hueco')).toHaveClass(/vacio/);
  });

  test('T153: si los datos tardan, el hueco de «Hay algo nuevo» ya está reservado y nada salta', async ({ page }) => {
    await servidor(page);
    await page.route('**/api/capilla', async r => { await new Promise(x => setTimeout(x, 900)); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(CAPILLA({ numeros: NUMEROS(1, 0, 0, 0) })) }); });
    await entrarEnCapilla(page);
    await expect(page.getByRole('heading', { name: 'Deja aquí lo que traes' })).toBeVisible();
    const antes = (await page.locator('.cap-traes').boundingBox()).y;
    await expect(page.getByRole('button', { name: 'Hay algo nuevo' })).toBeVisible();
    expect((await page.locator('.cap-traes').boundingBox()).y).toBe(antes);
  });

  test('T153: desde un aviso que abre La capilla (el resumen de la mañana), primero la lámpara: «Lo nuevo» no se abre solo', async ({ page }) => {
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ numeros: NUMEROS(0, 0, 2, 0) }) } });
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page, { ruta: '/?capilla=1&aviso=capilla', esperar: false });
    await expect(page.getByRole('button', { name: 'Hay algo nuevo' })).toBeVisible();
    await page.waitForTimeout(400);
    await expect(page.locator('#capNuevo')).toBeHidden();
    await page.getByRole('button', { name: 'Hay algo nuevo' }).click();
    await expect(page.locator('#capNuevo .cap-nuevo-linea')).toHaveText(['🙌La familia da gracias›']);
  });

  test('T153: «Tus peticiones» y «Tus gracias» abren lo tuyo; «Rezar juntos» suma con la barra', async ({ page }) => {
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ numeros: NUMEROS(0, 1, 0, 1) }) },
      'GET /api/rosarios': { estado: 200, datos: [{ id: 7, abierto: true, misterio_pendiente: true, unido: true, mis_rezados: [], rezados: 0, misterios: 5 }] } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Hay algo nuevo' }).click();
    const hoja = page.locator('#capNuevo');
    await expect(hoja.locator('.cap-nuevo-linea')).toHaveText(['🙏La familia reza por lo que pediste›', '🙌La familia se alegra contigo›',
      '📿La familia reza el Rosario: hay un misterio para ti›']);
    await expect(page.locator('#navCapilla .nav-num')).toHaveText('3');
    await hoja.getByRole('button', { name: 'La familia se alegra contigo' }).click();
    await expect(page.locator('#capT')).toHaveText('Gracias');
    await expect(page.getByRole('button', { name: 'Mías', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await page.getByRole('button', { name: 'Hay algo nuevo' }).click();
    await hoja.getByRole('button', { name: 'La familia reza por lo que pediste' }).click();
    await expect(page.getByRole('button', { name: 'Mías', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('T153: visto «te tiene presente» al bajar, deja de estar en «Lo nuevo» y, si no queda nada, el botón se va sin que nada salte', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ presentes: { nombres: ['Luis'], mas: 0 }, numeros: NUMEROS(0, 0, 0, 0, 1) }) } });
    await entrarEnCapilla(page);
    await expect(page.getByRole('button', { name: 'Hay algo nuevo' })).toBeVisible();
    const antes = (await page.locator('.cap-traes').boundingBox()).y;
    await page.locator('.cap-abrazo').evaluate(e => e.scrollIntoView({ block: 'center' }));
    await expect(page.locator('#capNuevoBtn')).toHaveCount(0);
    await page.evaluate(() => scrollTo(0, 0));
    expect((await page.locator('.cap-traes').boundingBox()).y).toBe(antes);
  });

  test('T153: si el servidor falla tarde, el hueco se queda y nada salta', async ({ page }) => {
    await servidor(page);
    await page.route('**/api/capilla', async r => { await new Promise(x => setTimeout(x, 900)); r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }); });
    await entrarEnCapilla(page);
    await expect(page.getByRole('heading', { name: 'Deja aquí lo que traes' })).toBeVisible();
    const antes = (await page.locator('.cap-traes').boundingBox()).y;
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    expect((await page.locator('.cap-traes').boundingBox()).y).toBe(antes);
  });

  for (const esquema of ['light', 'dark']) {
    test(`T153: «Hay algo nuevo» y «Lo nuevo» sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}, con la letra al máximo`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await page.setViewportSize({ width: 360, height: 640 });
      await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
      await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ presentes: { nombres: ['Luis', 'Ana', 'Eva'], mas: 2 }, numeros: NUMEROS(12, 3, 4, 1, 1) }) } });
      await entrarEnCapilla(page);
      await auditar(page, 'entrada con «Hay algo nuevo»');
      await page.getByRole('button', { name: 'Hay algo nuevo' }).click();
      await expect(page.locator('#capNuevo')).toBeVisible();
      await expect(page.locator('#capNuevo').getByRole('button', { name: 'Cerrar' })).toBeInViewport();
      // Con la letra al máximo ninguna línea se encoge ni se sale de su tarjeta (Sesento, 2 ene)
      const cortes = await page.locator('#capNuevo .cap-nuevo-linea').evaluateAll(ls => ls.filter(l => l.scrollHeight > l.clientHeight + 1 || l.querySelector('.cap-nuevo-txt').getBoundingClientRect().top < l.getBoundingClientRect().top).length);
      expect(cortes).toBe(0);
      await auditar(page, 'hoja «Lo nuevo»');
    });
  }

  test('entrada: «Hoy la familia ha encendido N velas» solo si las hay', async ({ page }) => {
    let datos = CAPILLA({ velas_hoy: 4 });
    await servidor(page, { 'GET /api/capilla': () => ({ estado: 200, datos }) });
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-velas-hoy')).toHaveText('🕯️ Hoy la familia ha encendido 4 velas.');
    datos = CAPILLA({ velas_hoy: 1 });
    await page.getByRole('button', { name: /^Peticiones/ }).click(); await page.goBack();
    await expect(page.locator('.cap-velas-hoy')).toHaveText('🕯️ Hoy la familia ha encendido 1 vela.');
    datos = CAPILLA();
    await page.getByRole('button', { name: /^Peticiones/ }).click(); await page.goBack();
    await expect(page.locator('.cap-puerta').first()).toBeVisible();
    await page.waitForTimeout(300);
    await expect(page.locator('.cap-velas-hoy')).toHaveCount(0);
    await expect(page.locator('#capilla')).not.toContainText('0 velas');
  });

  test('entrada: te tiene presente, con uno, dos o varios nombres; se da por visto y abre su pantalla', async ({ page }) => {
    let datos = CAPILLA({ presentes: { nombres: ['Luis'], mas: 0 }, numeros: NUMEROS(0, 0, 0, 0, 1) });
    const recibido = await servidor(page, { 'GET /api/capilla': () => ({ estado: 200, datos }) });
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-abrazo')).toHaveText('❤️Luis te tiene presente en su oración.');
    await page.locator('.cap-abrazo').evaluate(e => e.scrollIntoView({ block: 'center' }));   // con «Hay algo nuevo» (T153) queda más abajo: al borde, la barra lo tapa
    await expect.poll(() => recibido.filter(r => r.clave === 'POST /api/capilla/vista').length).toBe(1);
    datos = CAPILLA({ presentes: { nombres: ['Luis', 'Ana'], mas: 0 } });
    await page.getByRole('button', { name: /^Peticiones/ }).click(); await page.goBack();
    await expect(page.locator('.cap-abrazo')).toContainText('Luis y Ana te tienen presente en su oración.');
    datos = CAPILLA({ presentes: { nombres: ['Luis', 'Ana', 'Eva'], mas: 2 } });
    await page.getByRole('button', { name: /^Peticiones/ }).click(); await page.goBack();
    await expect(page.locator('.cap-abrazo')).toContainText('Luis, Ana, Eva y 2 personas más te tienen presente en su oración.');
    await page.locator('.cap-abrazo').click();
    await expect(page.locator('#capT')).toHaveText('Luis, Ana, Eva y 2 personas más te tienen presente');
    await expect(page.locator('#capilla')).toContainText('Te llevan en su oración.');   // en plural cuando son varios
  });

  test('entrada: quien te tiene presente no se da por visto hasta que sale en la pantalla (A98)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const HASTA = '2026-12-14T08:00:00.000Z';
    const recibido = await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ presentes: { nombres: ['Luis'], mas: 0 }, presentes_hasta: HASTA, numeros: NUMEROS(0, 0, 0, 0, 1) }) } });
    const vistas = () => recibido.filter(r => r.clave === 'POST /api/capilla/vista');
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-abrazo')).toHaveCount(1);
    await expect(page.locator('.cap-abrazo')).not.toBeInViewport();
    await page.waitForTimeout(500);
    expect(vistas()).toHaveLength(0);
    await expect(page.locator('#navCapilla .nav-num')).toHaveText('1');   // sigue esperando, y se nota
    await page.locator('.cap-abrazo').evaluate(e => e.scrollIntoView({ block: 'center' }));
    await expect.poll(() => vistas().length).toBe(1);
    expect(JSON.parse(vistas()[0].cuerpo)).toEqual({ hasta: HASTA });
    await page.locator('.cap-abrazo').click(); await page.waitForTimeout(300);
    expect(vistas()).toHaveLength(1);   // una sola vez
  });

  test('entrada: en un iPhone, si solo asoma el borde de la tarjeta, no se da por vista (A98)', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } });   // la franja de abajo del iPhone
    const recibido = await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ presentes: { nombres: ['Luis'], mas: 0 } }) } });
    const vistas = () => recibido.filter(r => r.clave === 'POST /api/capilla/vista').length;
    const visible = () => page.evaluate(() => { const t = document.querySelector('.cap-abrazo').getBoundingClientRect(), b = document.querySelector('#bar').getBoundingClientRect(); return (Math.min(t.bottom, b.top) - Math.max(t.top, 0)) / t.height; });
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-abrazo')).toHaveCount(1);
    // Se coloca con la mitad a la vista por encima de la barra: aún no se lee
    await page.evaluate(() => { const t = document.querySelector('.cap-abrazo').getBoundingClientRect(), b = document.querySelector('#bar').getBoundingClientRect(); scrollBy(0, t.top + t.height / 2 - b.top); });
    await page.waitForTimeout(500);
    expect(await visible()).toBeLessThan(.7);
    expect(vistas()).toBe(0);
    await page.locator('.cap-abrazo').evaluate(e => e.scrollIntoView({ block: 'center' }));
    await expect.poll(vistas).toBe(1);
  });

  test('entrada: sin conexión sigue sirviendo, con las puertas sin número', async ({ page }) => {
    const errores = []; page.on('pageerror', e => errores.push(e.message));
    await servidor(page, { 'GET /api/capilla': 'cortar' });
    await entrarEnCapilla(page);
    await expect(page.getByRole('button', { name: /Pedir oración/ })).toBeVisible();
    await expect(page.locator('.cap-puerta')).toHaveCount(3);   // Peticiones, Gracias y «Te tengo presente» (A45)
    await page.waitForTimeout(300);
    await expect(page.locator('.cap-puerta .num-nov:visible')).toHaveCount(0);
    await expect(page.locator('.cap-velas-hoy, .cap-abrazo')).toHaveCount(0);
    await expect(page.locator('#capilla')).not.toContainText('undefined');
    expect(errores).toEqual([]);
  });

  test('barra: el número suma las dos puertas y los «te tiene presente», y baja al verlos', async ({ page }) => {
    let datos = CAPILLA({ presentes: { nombres: ['Luis', 'Ana'], mas: 0 }, numeros: NUMEROS(2, 1, 1, 0, 2) });
    await servidor(page, {
      'GET /api/capilla': () => ({ estado: 200, datos }),
      'POST /api/capilla/vista': () => { datos = CAPILLA({ numeros: NUMEROS(2, 1, 1, 0, 0) }); return { estado: 204 }; },
    });
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page, { ruta: '/?capilla=1' });
    await expect(page.locator('#navCapilla .nav-num')).toHaveText('6');
    await page.click('#navCapilla');
    await page.locator('.cap-abrazo').evaluate(e => e.scrollIntoView({ block: 'center' }));   // con «Hay algo nuevo» (T153) queda más abajo
    await expect(page.locator('#navCapilla .nav-num')).toHaveText('4');
    await expect(page.locator('#navCapilla')).toHaveAttribute('aria-label', 'La capilla, 4 novedades');
  });

  test('la lista dice de quién y para quién es cada petición', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page); await abrirLista(page);
    const t = page.locator('.cap-tarjeta');
    await expect(t).toHaveCount(4);   // en «Peticiones» no están las gracias
    await expect(t.nth(0)).toContainText('María'); await expect(t.nth(0).locator('.cap-para')).toHaveCount(0);   // «para toda la familia» es lo normal: no se repite
    await expect(t.nth(1)).toContainText('Alguien de la familia');
    await expect(t.nth(2)).toContainText('Para ti y 4 personas más');
    await expect(t.nth(3)).toContainText('Solo para «Hermanos»');
    await expect(t.nth(3).getByRole('button', { name: /Encender una vela/ })).toHaveCount(0);   // en lo propio no
    await page.getByRole('button', { name: 'Gracias', exact: true }).click();
    await expect(page.locator('.cap-tarjeta')).toHaveCount(1);
    await expect(page.locator('.cap-tarjeta')).toContainText('¡Las pruebas han salido bien!');
  });

  test('los filtros: «De la familia» por defecto, «Mías», y al cambiar de pestaña se vuelve a «De la familia»', async ({ page }) => {
    const recibido = await servidor(page);
    await entrarEnCapilla(page); await abrirLista(page);
    const busquedas = () => recibido.filter(r => r.clave === 'GET /api/peticiones').map(r => r.busqueda);
    await expect(page.getByRole('button', { name: 'De la familia' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Todas' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Me las piden/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Mías' }).click();
    await expect(page.getByRole('button', { name: 'Mías' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(busquedas).toEqual(expect.arrayContaining(['?filtro=familia', '?filtro=mias']));
    await page.getByRole('button', { name: 'Gracias', exact: true }).click();
    await expect(page.getByRole('button', { name: 'De la familia' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Mías' })).toHaveAttribute('aria-pressed', 'false');
  });

  test('lo que te piden a ti en concreto se distingue en la tarjeta', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: [PET(31, { para: { tu: true } }), PET(32)] } });
    await entrarEnCapilla(page); await abrirLista(page);
    await expect(page.locator('.cap-tarjeta').nth(0).locator('.cap-para')).toHaveClass(/cap-para-ti/);
    await expect(page.locator('.cap-tarjeta').nth(1).locator('.cap-para')).toHaveCount(0);   // para toda la familia: sin etiqueta
  });

  test('encender una vela: cambia el botón, sube el contador y se anuncia', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 3, vela_hoy: true } } });
    await entrarEnCapilla(page); await abrirLista(page);
    const t = page.locator('.cap-tarjeta').first();
    await t.getByRole('button', { name: 'Encender una vela' }).click();
    await expect(t.getByRole('button', { name: 'Vela encendida' })).toBeVisible();
    await expect(t).toContainText('3 velas');
    await expect(page.locator('#capilla [role=status]').first()).toContainText('Has encendido una vela');
    // Se envía unos segundos después, para que dé tiempo a deshacerla (A41).
    await expect.poll(() => recibido.map(r => r.clave), { timeout: 12_000 }).toContain('POST /api/peticiones/5/vela');
    await expect(t.getByRole('button', { name: 'Deshacer' })).toHaveCount(0);
  });

  test('vela sin querer: «Deshacer» la apaga y no se envía nada; al salir de la pantalla se envía ya (A41)', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 3, vela_hoy: true } } });
    const enviadas = () => recibido.filter(r => r.clave === 'POST /api/peticiones/5/vela').length;
    await entrarEnCapilla(page); await abrirLista(page);
    const t = page.locator('.cap-tarjeta').first(), encender = t.getByRole('button', { name: 'Encender una vela' });
    await encender.click();
    const deshacer = t.getByRole('button', { name: 'Deshacer' });
    expect((await deshacer.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await auditar(page, 'vela con «Deshacer»');
    await deshacer.click();
    await expect(encender).toBeFocused(); await expect(t).toContainText('2 velas');
    await expect(page.locator('#capMsg')).toHaveText('La vela no se ha encendido.');
    await page.getByRole('button', { name: 'Volver', exact: true }).click();
    await expect(page.locator('.cap-umbral')).toBeVisible();
    expect(enviadas()).toBe(0);
    await abrirLista(page); await encender.click();
    await page.getByRole('button', { name: 'Volver', exact: true }).click();
    await expect.poll(enviadas, { timeout: 2000 }).toBe(1);
  });

  test('vela con la letra al máximo en un móvil pequeño: «Deshacer» queda a la vista y el botón no se mueve (A41)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 }); await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await servidor(page, { 'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 3, vela_hoy: true } } });
    await entrarEnCapilla(page); await abrirLista(page);
    const b = page.locator('.cap-vela').first(); await b.evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(300);
    const antes = (await b.boundingBox()).y; await b.click(); await page.waitForTimeout(600);
    expect(Math.abs((await b.boundingBox()).y - antes)).toBeLessThanOrEqual(2);
    // Y si el botón estaba al borde de la barra, «Deshacer» se trae a la vista.
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await b.evaluate(e => scrollBy({ top: e.getBoundingClientRect().bottom - document.querySelector('.tabbar').getBoundingClientRect().top + 4, behavior: 'instant' }));
    await b.click(); await page.waitForTimeout(900);
    const d = await page.getByRole('button', { name: 'Deshacer' }).boundingBox(), barra = await page.locator('.tabbar').boundingBox();
    expect(d.y).toBeGreaterThanOrEqual(0); expect(d.y + d.height).toBeLessThanOrEqual(barra.y + 1);
  });

  test('vela: si ya encendiste otra otro día, el número no sube; si falla el envío, se apaga y se dice (A41)', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: [{ ...LISTA[0], ya_cuento: true }, ...LISTA.slice(1)] }, 'POST /api/peticiones/5/vela': { estado: 500, datos: {} } });
    await entrarEnCapilla(page); await abrirLista(page);
    const t = page.locator('.cap-tarjeta').first();
    await t.getByRole('button', { name: 'Encender una vela' }).click();
    await expect(t.getByRole('button', { name: 'Vela encendida' })).toBeVisible(); await expect(t).toContainText('2 velas');
    await expect(page.locator('#capMsg')).toContainText('No se ha podido encender la vela', { timeout: 12_000 });
    await expect(t.getByRole('button', { name: 'Encender una vela' })).toBeVisible(); await expect(t).toContainText('2 velas');
  });

  test('recuento anónimo: cuenta abrir La capilla, la vela y pedir, sin textos ni nombres', async ({ page }) => {
    const enviados = [];
    await page.route('https://lapalabrs.goatcounter.com/**', r => { enviados.push(r.request().url()); r.fulfill({ status: 204, body: '' }); });
    await page.addInitScript(() => localStorage.setItem('pl-uso-prueba', '1'));
    await servidor(page, { 'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 3, vela_hoy: true } }, 'POST /api/peticiones': { estado: 201, datos: { id: 21, avisados: 3 } } });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Encender una vela' }).click();
    await expect(page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Vela encendida' })).toBeVisible();
    await page.getByRole('button', { name: 'Volver', exact: true }).click();
    await page.getByRole('button', { name: 'Pedir oración' }).click();
    await page.locator('#capTexto').fill('TEXTO-PRIVADO por mi tío');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.click('#capEnviar');
    await expect(page.locator('#capT')).toHaveText('Ya no lo llevas solo');
    await expect.poll(() => enviados.map(u => new URL(u).searchParams.get('p'))).toEqual(expect.arrayContaining(['capilla', 'capilla-vela', 'capilla-pedir']));
    for (const u of enviados) { expect(u).not.toMatch(/PRIVADO|Mar%C3%ADa|María|Ana/); }
  });

  test('el detalle permite llevarla a mis intenciones, sin duplicar', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: LISTA[0] } });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    await expect(page.locator('#capT')).toHaveText('María pide oración');
    await expect(page.locator('.cap-tarjeta').getByRole('button', { name: '+ Llevarla a mis intenciones' })).toBeVisible();   // dentro de la tarjeta
    await page.getByRole('button', { name: '+ Llevarla a mis intenciones' }).click();
    await expect(page.locator('#capilla [role=status]').first()).toContainText('Ya está en tus intenciones.');
    await page.getByRole('button', { name: '+ Llevarla a mis intenciones' }).click();
    const rezo = await page.evaluate(() => JSON.parse(localStorage.getItem('pl-rezo')));
    expect(rezo).toEqual([{ n: 'María', m: 'Por mi padre, que está ingresado' }]);
  });

  test('«atrás» vuelve del detalle a la lista, de la lista a la portada y de ahí a Hoy', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: LISTA[0] } });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    await expect(page.locator('#capT')).toHaveText('María pide oración');
    await page.goBack(); await expect(page.locator('.cap-tarjeta').first()).toBeVisible();
    await page.goBack(); await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();
    await page.goBack(); await expect(page.locator('#home')).toBeVisible();
  });

  test('«Hoy» sale de La capilla aunque se esté dentro de una petición', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: LISTA[0] } });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    await page.click('#navToday');
    await expect(page.locator('#home')).toBeVisible();
    await page.click('#navCapilla');
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();   // vuelve a la portada
  });

  test('listas vacías: cada filtro dice la verdad, con calma', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: [] } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: /^Peticiones/ }).click();
    const caja = page.locator('.cap-vacio-box');
    await expect(caja).toContainText('Ahora nadie de la familia está pidiendo oración.');
    await expect(page.locator('#capilla')).not.toContainText('Aún no hay peticiones');
    await page.getByRole('button', { name: 'Mías' }).click();
    await expect(caja).toContainText('Aún no has pedido oración. Cuando lo necesites, la familia está aquí.');
    await caja.getByRole('button', { name: 'Pedir oración' }).click();
    await expect(page.getByLabel(/¿Qué traes hoy\?/)).toBeVisible();
    await page.goBack();
    await page.getByRole('button', { name: 'Gracias', exact: true }).click();
    await expect(caja).toContainText('Cuando alguien de la familia dé gracias, aparecerá aquí.');
    await expect(caja.getByRole('button')).toHaveCount(0);
    await page.getByRole('button', { name: 'Mías' }).click();
    await expect(caja).toContainText('Aún no has dado gracias. Cuando llegue la respuesta a una petición, o quieras agradecer algo, hazlo aquí.');
    await expect(caja.getByRole('button', { name: 'Dar gracias' })).toBeVisible();
  });

  test('sin conexión en la lista lo dice y deja reintentar', async ({ page }) => {
    let corta = true;
    await servidor(page, { 'GET /api/peticiones': () => corta ? 'cortar' : { estado: 200, datos: LISTA } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: /^Peticiones/ }).click();
    await expect(page.locator('#capilla')).toContainText('Sin conexión');
    corta = false;
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.locator('.cap-tarjeta').first()).toBeVisible();
  });

  test('un texto con HTML se ve como texto', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: [PET(5, { texto: '<img src=x onerror="window.__xss=1">', autor: '<b>X</b>' })] } });
    await entrarEnCapilla(page); await abrirLista(page);
    await expect(page.locator('.cap-tarjeta')).toContainText('<img src=x');
    await expect(page.locator('.cap-tarjeta img, .cap-tarjeta b')).toHaveCount(0);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  });

  for (const esquema of ['light', 'dark']) {
    test(`portada, lista y detalle sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page, { 'GET /api/peticiones/9': { estado: 200, datos: { ...LISTA[4], respuesta: 'Todo ha ido bien' } } });
      await entrarEnCapilla(page); await auditar(page, 'portada');
      await abrirLista(page); await auditar(page, 'lista');
      await page.getByRole('button', { name: 'Gracias', exact: true }).click();
      await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
      await expect(page.locator('#capilla')).toContainText('Todo ha ido bien');
      await auditar(page, 'detalle');
    });
  }

  // ---------- Tarea 8: pedir oración, dar gracias y Mis grupos ----------
  const empezarPedir = async (page, texto = 'Por mi madre') => {
    await page.getByRole('button', { name: 'Pedir oración' }).click();
    await expect(page.locator('#capT')).toHaveText('Pedir oración');
    if (texto !== null) await page.locator('#capTexto').fill(texto);
  };
  const siguiente = page => page.getByRole('button', { name: 'Siguiente' }).click();
  const cuerpos = (recibido, clave) => recibido.filter(r => r.clave === clave).map(r => JSON.parse(r.cuerpo));

  test('pedir: para un grupo y sin nombre envía justo eso y lo resume antes', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 20, avisados: 5 } } });
    await entrarEnCapilla(page); await empezarPedir(page);
    await siguiente(page);
    await expect(page.locator('#capilla')).toContainText('Paso 2 de 2');
    await expect(page.locator('.cap-cita')).toHaveText('Por mi madre');
    await page.getByLabel('Uno de mis grupos').check();
    await page.getByLabel(/^Hermanos/).check();
    await page.getByLabel('Sin mi nombre').check();
    await expect(page.locator('#capResumen')).toContainText('Lo verán los 5 de «Hermanos», sin tu nombre');
    await page.click('#capEnviar');
    await expect(page.locator('#capT')).toHaveText('Ya no lo llevas solo');   // el cierre que tranquiliza
    await expect(page.locator('#capilla')).toContainText('Se lo has confiado a «Hermanos».');
    expect(cuerpos(recibido, 'POST /api/peticiones')).toEqual([{ estado: 'pide', texto: 'Por mi madre', para: { grupo: 2 }, anonima: true }]);
  });

  for (const [caso, elegir, dice] of [
    ['toda la familia', async () => {}, 'Se lo has confiado a toda la familia.'],
    ['un grupo', async page => { await page.getByLabel('Uno de mis grupos').check(); await page.getByLabel(/^Hermanos/).check(); }, 'Se lo has confiado a «Hermanos».'],
    ['una persona', async page => { await page.getByLabel('Elegir personas').check(); await page.getByLabel('Luis').check(); }, 'Se lo has confiado a Luis.'],
    ['varias personas', async page => { await page.getByLabel('Elegir personas').check(); await page.getByLabel('Luis').check(); await page.getByLabel('Pedro').check(); }, 'Se lo has confiado a 2 personas.'],
  ]) {
    test(`pedir: el cierre dice a quién se lo has confiado (${caso}), una sola vez`, async ({ page }) => {
      await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 20, avisados: 1 } } });
      await entrarEnCapilla(page); await empezarPedir(page); await siguiente(page);
      await elegir(page);
      await page.click('#capEnviar');
      await expect(page.locator('#capT')).toHaveText('Ya no lo llevas solo');
      await expect(page.getByText(`${dice} Descansa: está en buenas manos.`, { exact: true })).toHaveCount(1);
      await expect(page.locator('#capilla')).not.toContainText('Compartido con');   // repetiría lo mismo
    });
  }

  for (const [caso, elegir, dice] of [
    ['toda la familia', async () => {}, ['Tu alegría ya es la de toda la familia.']],
    ['un grupo', async page => { await page.getByLabel('Uno de mis grupos').check(); await page.getByLabel(/^Hermanos/).check(); }, ['Compartido con «Hermanos». Tu alegría ya es también la suya.']],
    ['una persona', async page => { await page.getByLabel('Elegir personas').check(); await page.getByLabel('Luis').check(); }, ['Compartido con Luis. Tu alegría ya es también la suya.']],
  ]) {
    test(`dar gracias: el cierre solo habla de quien lo ve (${caso})`, async ({ page }) => {
      await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 21, avisados: 1 } } });
      await entrarEnCapilla(page);
      await page.getByRole('button', { name: 'Dar gracias' }).click();
      await page.locator('#capTexto').fill('Por el trabajo nuevo'); await siguiente(page);
      await elegir(page);
      await page.click('#capEnviar');
      await expect(page.locator('#capT')).toHaveText('Gracias a Dios');
      await expect(page.locator('.cap-cierre > p')).toHaveText(dice);
    });
  }

  test('pedir: «Sin mi nombre» avisa de que en un grupo pequeño se puede adivinar', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page); await empezarPedir(page); await siguiente(page);
    const aviso = page.getByText('En un grupo pequeño, lo que escribes puede dar pistas de quién eres.');
    await expect(aviso).toBeHidden();
    await page.getByLabel('Sin mi nombre').check(); await expect(aviso).toBeVisible();
    await expect(aviso).not.toHaveCSS('color', 'rgb(142, 47, 42)');   // informa, no es un error
    await page.getByLabel('Con mi nombre').check(); await expect(aviso).toBeHidden();
    await expect(page.locator('#capResumen')).toContainText('Lo verá toda la familia (3 personas), con tu nombre');
    // «Enviar» se ve sin desplazarse y no queda debajo de la barra de abajo.
    await expect(page.locator('#capEnviar')).toBeInViewport({ ratio: 1 });
    const boton = await page.locator('#capEnviar').boundingBox(), barra = await page.locator('.tabbar').boundingBox();
    expect(boton.y + boton.height).toBeLessThanOrEqual(barra.y + 1);
  });

  const BORRADOR = 'pl-capilla-borradores';
  test('pedir (T19): pregunta «¿Qué traes hoy?» y, si se cierra la app, lo escrito sigue ahí con quién lo vería', async ({ page }) => {
    await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 21, avisados: 1 } } });
    await entrarEnCapilla(page); await empezarPedir(page, null);
    await expect(page.getByLabel('¿Qué traes hoy?')).toBeVisible();
    await expect(page.locator('#capGuia')).toContainText('Con pocas palabras basta');
    await expect(page.locator('.cap-sigue-aqui')).toHaveCount(0);
    await page.locator('#capTexto').fill('Por mi madre'); await siguiente(page);
    await page.getByLabel('Elegir personas').check(); await page.getByLabel('Luis').check(); await page.getByLabel('Sin mi nombre').check();
    await page.reload(); await page.click('#navCapilla');
    await page.getByRole('button', { name: 'Pedir oración' }).click();
    await expect(page.locator('#capTexto')).toHaveValue('Por mi madre');
    await expect(page.locator('.cap-sigue-aqui')).toContainText('Aquí sigue lo que estabas escribiendo.');
    await siguiente(page);
    await expect(page.locator('#capResumen')).toContainText('Lo verá Luis, sin tu nombre');   // nunca vuelve a «toda la familia» sin decirlo
    await page.click('#capEnviar');
    await expect(page.locator('#capT')).toHaveText('Ya no lo llevas solo');
    expect(await page.evaluate(k => localStorage.getItem(k), BORRADOR)).toBeNull();   // enviado: no queda en el móvil
  });

  test('pedir (T19): lo que quedó a medias se puede borrar, caduca a los 7 días y no lo ve otra persona', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    const poner = (dias, nombre) => page.evaluate(([k, d, n]) => { localStorage.setItem(k, JSON.stringify({ pide: { texto: 'Algo mío', para: { todos: true }, anonima: false, cuando: Date.now() - d * 864e5 } })); if (n) localStorage.setItem('pl-capilla-nombre', n); }, [BORRADOR, dias, nombre]);
    const abrirPedir = async () => { await page.reload(); await page.click('#navCapilla'); await page.getByRole('button', { name: 'Pedir oración' }).click(); };
    const queda = () => page.evaluate(k => localStorage.getItem(k), BORRADOR);
    await poner(1); await abrirPedir();
    await page.getByRole('button', { name: 'Borrarlo' }).click();
    await expect(page.locator('#capTexto')).toHaveValue(''); expect(await queda()).toBeNull();
    await poner(8); await abrirPedir();
    await expect(page.locator('#capTexto')).toHaveValue(''); expect(await queda()).toBeNull();
    await poner(1, 'Otra persona'); await abrirPedir();
    await expect(page.locator('#capTexto')).toHaveValue(''); expect(await queda()).toBeNull();
    // Y al cerrar la sesión o darse de baja, tampoco queda.
    await poner(1); await page.evaluate(() => capOlvidarBorradores()); expect(await queda()).toBeNull();
  });

  for (const [que, abrirlo] of [['pedir oración', null], ['dar gracias', 'Dar gracias']]) {
    test(`${que} (T20): «atrás» y «‹» vuelven al paso anterior; después de enviar, a la entrada`, async ({ page }) => {
      await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 21, avisados: 1 } } });
      await entrarEnCapilla(page);
      await page.getByRole('button', { name: abrirlo || 'Pedir oración' }).click();
      await page.locator('#capTexto').fill('Por mi madre'); await siguiente(page);
      await expect(page.locator('#capilla')).toContainText('Paso 2 de 2');
      await page.goBack(); await expect(page.locator('#capilla')).toContainText('Paso 1 de 2');
      await expect(page.locator('#capTexto')).toHaveValue('Por mi madre');
      await siguiente(page); await page.click('.cap-sub .pa-atras'); await expect(page.locator('#capilla')).toContainText('Paso 1 de 2');
      await siguiente(page); await page.click('#capEnviar');
      await expect(page.locator('#capVolverCapilla')).toBeVisible();
      await page.goBack(); await expect(page.getByRole('button', { name: 'Pedir oración' })).toBeVisible();   // la entrada, no un formulario ya enviado
      await page.goBack(); await expect(page.locator('#home')).toBeVisible();
    });
  }

  for (const esquema of ['light', 'dark']) test(`pedir (T19): a 360 px con la letra al máximo, con lo que quedó a medias, en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: esquema }); await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(k => { localStorage.setItem('pl-fs', '26'); localStorage.setItem(k, JSON.stringify({ pide: { texto: 'Por mi madre', para: { todos: true }, anonima: false, cuando: Date.now() } })); }, BORRADOR);
    await servidor(page); await entrarEnCapilla(page); await empezarPedir(page, null);
    await expect(page.locator('.cap-sigue-aqui')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await auditar(page, 'paso 1');
    await page.screenshot({ path: info.outputPath('paso-1.png'), fullPage: true });
  });

  test('pedir (T20): la cuenta de letras solo sale cuando queda poco sitio', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page); await empezarPedir(page, 'Por mi madre');
    await expect(page.locator('#capCuenta')).toBeHidden();
    await page.locator('#capTexto').fill('a'.repeat(241)); await expect(page.locator('#capCuenta')).toHaveText('241 de 280');
  });

  test('pedir: vacío o con más de 280 letras no se sigue, y se dice por qué', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page); await empezarPedir(page, null);
    await siguiente(page);
    await expect(page.locator('#capMsg')).toContainText('Escribe primero por qué quieres que recemos');
    await expect(page.locator('#capilla')).toContainText('Paso 1 de 2');
    await page.locator('#capTexto').fill('a'.repeat(281));
    await expect(page.locator('#capCuenta')).toHaveText('281 de 280');
    await siguiente(page);
    await expect(page.locator('#capMsg')).toContainText('como mucho 280');
    await expect(page.locator('#capilla')).toContainText('Paso 1 de 2');
    await page.locator('#capTexto').fill('🙏'.repeat(280));   // un emoji cuenta como una
    await siguiente(page);
    await expect(page.locator('#capilla')).toContainText('Paso 2 de 2');
  });

  for (const [caso, resp, dice] of [['sin red', 'cortar', 'No se ha podido enviar. Inténtalo de nuevo.'],
    ['error del servidor', { estado: 500, datos: { error: 'x' } }, 'No se ha podido enviar. Inténtalo de nuevo.'],
    ['sesión caducada', { estado: 401, datos: { error: 'sin-sesion' } }, 'Tienes que volver a entrar']]) {
    test(`pedir: si falla el envío (${caso}) lo escrito no se pierde`, async ({ page }) => {
      await servidor(page, { 'POST /api/peticiones': resp });
      await entrarEnCapilla(page); await empezarPedir(page, 'Por mi abuela'); await siguiente(page);
      await page.click('#capEnviar');
      await expect(page.locator('#capMsg')).toContainText(dice);
      await expect(page.locator('.cap-cita')).toHaveText('Por mi abuela');
      await page.getByRole('button', { name: 'Volver', exact: true }).click();
      await expect(page.locator('#capTexto')).toHaveValue('Por mi abuela');
    });
  }

  // T18: si falla el envío, el aviso se ve entero, junto al botón, también en un móvil bajo y con la letra al máximo.
  for (const [nombre, clave, abrir] of [
    ['pedir oración', 'POST /api/peticiones', async page => { await empezarPedir(page); await siguiente(page); await page.click('#capEnviar'); }],
    ['dar gracias', 'POST /api/peticiones', async page => { await page.getByRole('button', { name: 'Dar gracias' }).click(); await page.locator('#capTexto').fill('Por el trabajo'); await siguiente(page); await page.click('#capEnviar'); }],
    ['convocar un Rosario', 'POST /api/rosarios', async page => { await page.locator('#capJuntos').click(); await page.getByRole('button', { name: /Rosario viviente/ }).click(); await page.locator('#capTexto').fill('Por mi madre'); await siguiente(page); await siguiente(page); await page.click('#rosConvocar'); }],
    ['proponer una novena', 'POST /api/novenas', async page => { await page.locator('#capJuntos').click(); await page.getByRole('button', { name: /^Novena Nueve días/ }).click(); await page.locator('#capTexto').fill('Por mi padre'); await siguiente(page); await siguiente(page); await siguiente(page); await page.click('#nvProponer'); }],
  ]) for (const [ancho, alto, letra] of [[390, 844, '19'], [360, 640, '19'], [360, 640, '26']]) {
    test(`si falla ${nombre}, el aviso se ve entero (${ancho} × ${alto}, letra ${letra})`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
      await servidor(page, { [clave]: { estado: 500, datos: { error: 'x' } } });
      await entrarEnCapilla(page); await abrir(page);
      await expect(page.locator('#capMsg')).toContainText('No se ha podido');
      expect(await avisoALaVista(page)).toBe(true);
      await expect(page.locator('#capMsg')).toHaveCount(1);
    });
  }
  // Ni fuera de la pantalla ni debajo de otra cosa: se mira qué hay de verdad arriba, en el centro y abajo del aviso.
  const avisoALaVista = page => page.locator('#capMsg').evaluate(m => {
    const r = m.getBoundingClientRect(), x = r.left + r.width / 2;
    return r.height > 0 && [r.top + 2, r.top + r.height / 2, r.bottom - 2].every(y => m.contains(document.elementFromPoint(x, y)));
  });

  test('dar gracias usa su propia pregunta y envía estado «gracias»', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 21, avisados: 3 } } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Dar gracias' }).click();
    await expect(page.getByLabel('¿Por qué das gracias?')).toBeVisible();
    await page.locator('#capTexto').fill('Por el trabajo nuevo'); await siguiente(page);
    await page.getByLabel('Elegir personas').check();
    await page.getByLabel('Luis').check(); await page.getByLabel('Pedro').check();
    await expect(page.locator('#capResumen')).toContainText('Lo verán 2 personas: Luis y Pedro, con tu nombre');
    await page.click('#capEnviar');
    await expect(page.locator('#capT')).toHaveText('Gracias a Dios');
    await expect(page.locator('.cap-cierre-extra')).toHaveText('Compartido con 2 personas. Tu alegría ya es también la suya.');
    await expect(page.locator('#capilla')).not.toContainText('toda la familia');   // siempre verdad: solo lo ven dos
    expect(cuerpos(recibido, 'POST /api/peticiones')).toEqual([{ estado: 'gracias', texto: 'Por el trabajo nuevo', para: { personas: [2, 4] }, anonima: false }]);
  });

  test('un grupo que se ha quedado sin nadie: lo dice y no deja enviar', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [] }] } });
    await entrarEnCapilla(page); await empezarPedir(page); await siguiente(page);
    await page.getByLabel('Uno de mis grupos').check();
    const texto = 'Ya no queda nadie en «Hermanos». Pulsa «Cambiar» para añadir a alguien, o elige otra opción.';
    await expect(page.locator('#capResumen')).toHaveText(texto);
    await page.getByRole('button', { name: 'Enviar' }).click();
    await expect(page.locator('#capMsg')).toHaveText(texto);
    expect(cuerpos(recibido, 'POST /api/peticiones')).toEqual([]);
  });

  test('grupos: crear uno desde «Pedir» lo deja elegido', async ({ page }) => {
    const grupos = [{ id: 2, nombre: 'Hermanos', miembros: [2, 3, 4, 5, 6] }];
    const recibido = await servidor(page, {
      'GET /api/grupos': () => ({ estado: 200, datos: grupos }),
      'POST /api/grupos': () => { grupos.push({ id: 7, nombre: 'Primos', miembros: [2, 3] }); return { estado: 201, datos: { id: 7 } }; },
    });
    await entrarEnCapilla(page); await empezarPedir(page); await siguiente(page);
    await page.getByLabel('Uno de mis grupos').check();
    await page.getByRole('button', { name: '+ Crear un grupo' }).click();
    await expect(page.locator('#capT')).toHaveText('Nuevo grupo');
    await page.getByLabel('Nombre del grupo').fill('Primos');
    await page.getByLabel('Luis').check(); await page.getByLabel('María').check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#capilla')).toContainText('Paso 2 de 2');
    await expect(page.getByLabel(/^Primos/)).toBeChecked();
    await expect(page.locator('#capResumen')).toContainText('Lo verán los 2 de «Primos»');
    expect(cuerpos(recibido, 'POST /api/grupos')).toEqual([{ nombre: 'Primos', miembros: [2, 3] }]);
  });

  test('grupos: sin nombre o sin nadie no se guarda', async ({ page }) => {
    const recibido = await servidor(page);
    await entrarEnCapilla(page);
    await page.click('#moreBtn'); await page.click('#perfilBtn'); await page.click('#misGrupos');
    await page.getByRole('button', { name: '+ Nuevo grupo' }).click();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#capMsg')).toContainText('Ponle un nombre al grupo.');
    await page.getByLabel('Nombre del grupo').fill('Primos');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#capMsg')).toContainText('Elige al menos una persona.');
    expect(recibido.filter(r => r.clave === 'POST /api/grupos')).toHaveLength(0);
  });

  test('grupos: quien lo creó puede cambiar el nombre, añadir y quitar personas', async ({ page }) => {
    const recibido = await servidor(page, {
      'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [2, 3] }] },
      'PATCH /api/grupos/2': { estado: 200, datos: { id: 2 } },
    });
    await entrarEnCapilla(page);
    await page.click('#moreBtn'); await page.click('#perfilBtn'); await page.click('#misGrupos');
    await page.getByRole('button', { name: /Hermanos/ }).click();
    await expect(page.getByLabel('Luis')).toBeChecked();
    await expect(page.getByLabel('María')).toBeChecked();
    await expect(page.getByLabel('Pedro')).not.toBeChecked();
    await page.getByLabel('Nombre del grupo').fill('Mis hermanos');
    await page.getByLabel('Luis').uncheck();
    await page.getByLabel('Pedro').check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    await expect(page.locator('#capMsg')).toHaveText('Grupo guardado.');
    const [cuerpo] = recibido.filter(r => r.clave === 'PATCH /api/grupos/2').map(r => JSON.parse(r.cuerpo));
    expect({ ...cuerpo, miembros: [...cuerpo.miembros].sort() }).toEqual({ nombre: 'Mis hermanos', miembros: [3, 4] });
  });

  test('grupos: salir con cambios sin guardar pregunta antes, con «‹», con «atrás» y con Hoy (A41)', async ({ page }) => {
    const recibido = await servidor(page, {
      'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [2, 3] }] },
      'PATCH /api/grupos/2': { estado: 200, datos: { id: 2 } },
    });
    const guardados = () => recibido.filter(r => r.clave === 'PATCH /api/grupos/2').length;
    await entrarEnCapilla(page); await page.click('#capMisGrupos');
    const abrirlo = async () => { await page.getByRole('button', { name: /Hermanos/ }).click(); await expect(page.getByLabel('Luis')).toBeChecked(); };
    const hoja = page.locator('#capConfirma'), volver = page.getByRole('button', { name: 'Volver', exact: true });
    await abrirlo(); await volver.click();   // sin cambios, no pregunta
    await expect(page.locator('#capT')).toHaveText('Mis grupos'); await expect(hoja).toBeHidden();
    await abrirlo(); await page.getByLabel('Pedro').check(); await volver.click();
    await expect(hoja).toContainText('Has cambiado «Hermanos» y aún no se ha guardado.');
    await auditar(page, 'guardar los cambios del grupo');
    await page.keyboard.press('Escape');   // cerrar la pregunta: se sigue donde se estaba, sin perder nada
    await expect(hoja).toBeHidden(); await expect(page.getByLabel('Pedro')).toBeChecked();
    await page.goBack(); await hoja.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page.locator('#capT')).toHaveText('Mis grupos'); expect(guardados()).toBe(0);
    await abrirlo(); await page.getByLabel('Pedro').check(); await page.goBack();
    await hoja.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.locator('#capT')).toHaveText('Mis grupos'); await expect(page.locator('#capMsg')).toHaveText('Grupo guardado.'); expect(guardados()).toBe(1);
    await abrirlo(); await page.getByLabel('Luis').uncheck(); await page.click('#navToday');
    await hoja.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page.locator('#capilla')).toBeHidden(); await expect(page.locator('#rindex')).toBeVisible(); expect(guardados()).toBe(1);
  });

  // Juan, 28 dic: tocar «La capilla» en la barra lleva a su entrada desde cualquier pantalla de dentro.
  test('tocar «La capilla» vuelve a la entrada desde dentro; después, «atrás» sale a Hoy', async ({ page }) => {
    await servidor(page, { 'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [2, 3] }] } });
    await entrarEnCapilla(page);
    const entrada = page.locator('#capMisGrupos'), titulo = page.locator('#capT');
    await page.click('#capMisGrupos'); await page.getByRole('button', { name: /Hermanos/ }).click(); await expect(page.getByLabel('Luis')).toBeChecked();
    await page.click('#navCapilla');                                  // dos pantallas adentro
    await expect(entrada).toBeVisible(); await expect(titulo).not.toHaveText('Mis grupos');
    await page.click('#navCapilla'); await expect(entrada).toBeVisible();   // en la entrada, se queda en ella
    await empezarPedir(page, 'Por la operación de mi tía'); await page.click('#navCapilla');
    await expect(entrada).toBeVisible();
    await page.getByRole('button', { name: /Pedir oración/ }).first().click();
    await expect(page.locator('#capTexto')).toHaveValue('Por la operación de mi tía');   // lo escrito no se pierde
    await page.click('#navCapilla'); await expect(entrada).toBeVisible();
    await page.goBack(); await expect(page.locator('#capilla')).toBeHidden(); await expect(page.locator('#rindex')).toBeVisible();
  });

  test('dentro de La capilla la posición la pone la app, no el móvil; al salir, Hoy vuelve a donde estaba', async ({ page }) => {
    await servidor(page, { 'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [2, 3] }] } });
    await entrarEnCapilla(page); await page.click('#navToday'); await expect(page.locator('#capilla')).toBeHidden();
    const modo = () => page.evaluate(() => history.scrollRestoration), y = () => page.evaluate(() => Math.round(scrollY));
    expect(await modo()).toBe('auto');
    await page.evaluate(() => scrollTo(0, 300)); await expect.poll(y).toBe(300);
    await page.click('#navCapilla'); await expect(page.locator('#capMisGrupos')).toBeVisible(); expect(await modo()).toBe('manual');
    await page.click('#capMisGrupos'); await expect(page.locator('#capT')).toHaveText('Mis grupos'); expect(await modo()).toBe('manual');
    await page.goBack(); await expect(page.locator('#capMisGrupos')).toBeVisible(); expect(await modo()).toBe('manual'); expect(await y()).toBe(0);
    await page.goBack(); await expect(page.locator('#capilla')).toBeHidden(); expect(await modo()).toBe('auto'); await expect.poll(y).toBe(300);
  });

  test('tocar «La capilla» con un grupo sin guardar pregunta antes; y desde «Mis grupos» de los Ajustes también lleva a la entrada', async ({ page }) => {
    await servidor(page, { 'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [2, 3] }] } });
    await entrarEnCapilla(page); await page.click('#navToday');
    await page.click('#moreBtn'); await page.click('#perfilBtn'); await page.click('#misGrupos');
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    const hoja = page.locator('#capConfirma');
    await page.getByRole('button', { name: /Hermanos/ }).click(); await page.getByLabel('Pedro').check();
    await page.click('#navCapilla'); await expect(hoja).toContainText('aún no se ha guardado');
    await page.keyboard.press('Escape'); await expect(hoja).toBeHidden(); await expect(page.getByLabel('Pedro')).toBeChecked();
    await page.waitForFunction(() => !(history.state && history.state.hoja));   // la hoja cerrada ya ha deshecho su paso
    await page.goBack(); await hoja.getByRole('button', { name: 'Salir sin guardar' }).click();   // «atrás» sigue yendo a la anterior, no a la entrada
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    await page.getByRole('button', { name: /Hermanos/ }).click(); await page.getByLabel('Pedro').check();
    await page.click('#navCapilla'); await hoja.getByRole('button', { name: 'Salir sin guardar' }).click();
    await expect(page.locator('#capMisGrupos')).toBeVisible();
    await page.locator('#capMisGrupos').click(); await page.click('#navCapilla'); await expect(page.locator('#capMisGrupos')).toBeVisible();
  });

  test('un «atrás» en el mismo instante en que se cierra la pregunta del grupo no se lleva los cambios', async ({ page }) => {
    await servidor(page, { 'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [2, 3] }] } });
    await entrarEnCapilla(page); await page.click('#navToday');
    await page.click('#moreBtn'); await page.click('#perfilBtn'); await page.click('#misGrupos');
    await page.getByRole('button', { name: /Hermanos/ }).click(); await page.getByLabel('Pedro').check();
    await page.click('#navCapilla'); await expect(page.locator('#capConfirma')).toContainText('aún no se ha guardado');
    // Lo que veía la app: la hoja ya no está abierta, su aviso de cierre aún no ha llegado y entra un «atrás»
    await page.evaluate(() => {
      const d = document.querySelector('#capConfirma'); d.close();
      history.replaceState({ capilla: 1, pantalla: 'grupo', datos: { id: 2 }, n: 1 }, '');
      dispatchEvent(new PopStateEvent('popstate', { state: { capilla: 1, pantalla: 'grupo', datos: { id: 2 }, n: 1 } }));
    });
    await expect(page.locator('#capT')).toHaveText('Hermanos');
    await expect(page.getByLabel('Pedro')).toBeVisible(); await expect(page.getByLabel('Pedro')).toBeChecked();
  });

  test('grupos: «Cambiar» desde «Pedir» y al guardar se vuelve con lo escrito y el grupo elegido', async ({ page }) => {
    const grupos = [{ id: 2, nombre: 'Hermanos', miembros: [2, 3] }, { id: 7, nombre: 'Primos', miembros: [4] }];
    const recibido = await servidor(page, {
      'GET /api/grupos': () => ({ estado: 200, datos: grupos }),
      'PATCH /api/grupos/7': () => { grupos[1].miembros = [3, 4]; return { estado: 200, datos: { id: 7 } }; },
    });
    await entrarEnCapilla(page); await empezarPedir(page, 'Por la operación de mi tía'); await siguiente(page);
    await page.getByLabel('Uno de mis grupos').check();
    await page.getByRole('button', { name: 'Cambiar el grupo «Primos»' }).click();
    await expect(page.locator('#capT')).toHaveText('Primos');
    await page.getByLabel('María').check();
    await page.getByRole('button', { name: 'Guardar los cambios' }).click();
    await expect(page.locator('#capilla')).toContainText('Paso 2 de 2');
    await expect(page.getByLabel(/^Primos/)).toBeChecked();
    await expect(page.locator('#capResumen')).toContainText('Lo verán los 2 de «Primos»');
    expect(cuerpos(recibido, 'PATCH /api/grupos/7')).toEqual([{ nombre: 'Primos', miembros: [4, 3] }]);
    await page.locator('#capilla').getByRole('button', { name: 'Volver' }).click();   // al paso 1: lo escrito sigue ahí
    await expect(page.locator('#capTexto')).toHaveValue('Por la operación de mi tía');
  });

  test('grupos: la pantalla del grupo explica cómo añadir y quitar, y que es privado', async ({ page }) => {
    await servidor(page, { 'GET /api/grupos': { estado: 200, datos: [{ id: 2, nombre: 'Hermanos', miembros: [2, 3] }] } });
    await entrarEnCapilla(page);
    await page.click('#moreBtn'); await page.click('#perfilBtn'); await page.click('#misGrupos');
    await page.getByRole('button', { name: /Hermanos/ }).click();
    await expect(page.locator('#capilla')).toContainText('Marca para añadir a alguien y desmarca para quitarle.');
    await expect(page.locator('#capilla')).toContainText('Solo lo ves tú: nadie sabe que está en este grupo. Los cambios valen para lo que compartas a partir de ahora; lo ya enviado sigue llegando a las mismas personas.');
    await expect(page.getByRole('button', { name: 'Guardar los cambios' })).toBeVisible();
  });

  test('captura de Juan (18 dic): un grupo nuevo sin nadie más en La capilla no muestra «null»', async ({ page }) => {
    await servidor(page, { 'GET /api/familia': { estado: 200, datos: [] }, 'GET /api/grupos': { estado: 200, datos: [] } });
    await entrarEnCapilla(page); await empezarPedir(page); await siguiente(page);
    await page.getByLabel('Uno de mis grupos').check();
    await page.getByRole('button', { name: '+ Crear un grupo' }).click();
    await expect(page.locator('#capilla')).toContainText('Aún no hay nadie más en La capilla.');
    await expect(page.locator('#capilla')).not.toContainText('null');
  });

  test('grupos: «Mis grupos» también se abre desde La capilla', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Mis grupos' }).click();
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    await expect(page.getByRole('button', { name: /Hermanos/ })).toBeVisible();
  });

  test('grupos: borrar uno pide confirmación', async ({ page }) => {
    const recibido = await servidor(page, { 'DELETE /api/grupos/2': { estado: 204 } });
    await entrarEnCapilla(page);
    await page.click('#moreBtn'); await page.click('#perfilBtn'); await page.click('#misGrupos');
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    await page.getByRole('button', { name: /Hermanos/ }).click();
    await expect(page.getByLabel('Nombre del grupo')).toHaveValue('Hermanos');
    await page.getByRole('button', { name: 'Borrar el grupo' }).click();
    await expect(page.locator('#capConfirmaT')).toHaveText('¿Borrar el grupo «Hermanos»?');
    await page.click('#capConfirmaNo');
    expect(recibido.filter(r => r.clave === 'DELETE /api/grupos/2')).toHaveLength(0);
    await page.getByRole('button', { name: 'Borrar el grupo' }).click();
    await page.click('#capConfirmaSi');
    await expect(page.locator('#capT')).toHaveText('Mis grupos');
    await expect(page.locator('#capMsg')).toHaveText('Grupo borrado.');
    expect(recibido.filter(r => r.clave === 'DELETE /api/grupos/2')).toHaveLength(1);
  });

  for (const esquema of ['light', 'dark']) {
    test(`pedir y grupos sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page);
      await entrarEnCapilla(page); await empezarPedir(page); await auditar(page, 'pedir, paso 1');
      await siguiente(page);
      await page.getByLabel('Uno de mis grupos').check(); await page.getByLabel('Sin mi nombre').check();
      await auditar(page, 'pedir, paso 2');
      await page.getByRole('button', { name: '+ Crear un grupo' }).click();
      await expect(page.getByLabel('Luis')).toBeVisible();
      await auditar(page, 'grupo');
    });
  }

  // ---------- Tarea 9: mi petición, número del icono y «Te tengo presente» ----------
  const MIA = { ...LISTA[3], quienes: [{ nombre: 'Luis', cuando: HACE(10) }, { nombre: 'Carmen', cuando: HACE(90) }] };
  const abrirMia = async page => {
    await abrirLista(page);
    await page.locator('.cap-tarjeta').nth(3).getByRole('button', { name: 'Ver la petición' }).click();
    await expect(page.locator('#capT')).toHaveText('Tu petición');
  };

  test('mi petición: veo quién ha encendido vela; en la de otro no hay nombres', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, velas: 5 } }, 'GET /api/peticiones/5': { estado: 200, datos: LISTA[0] } });
    await entrarEnCapilla(page); await abrirMia(page);
    await expect(page.getByRole('heading', { name: 'Quién ha encendido vela por ti' })).toBeVisible();
    await expect(page.locator('.cap-tarjeta .cap-velas')).toHaveText('🕯️ 5 velas de 2 personas');
    await expect(page.locator('.cap-quienes')).toContainText('Luis'); await expect(page.locator('.cap-quienes')).toContainText('Carmen');
    await page.getByRole('button', { name: 'Volver', exact: true }).click();
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    await expect(page.locator('#capT')).toHaveText('María pide oración');
    await expect(page.locator('.cap-quienes')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /dar gracias/ })).toHaveCount(0);
  });

  test('mi petición: dar gracias envía la respuesta y cierra con «Gracias a Dios»', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA }, 'POST /api/peticiones/8/gracias': { estado: 200, datos: { id: 8 } } });
    await entrarEnCapilla(page); await abrirMia(page);
    await page.getByRole('button', { name: 'Dar gracias', exact: true }).click();
    await page.getByLabel(/¿Quieres contar qué ha pasado\?/).fill('¡Me han cogido!');
    await page.click('#capGraciasOk');
    await expect(page.locator('#capT')).toHaveText('Gracias a Dios');
    await expect(page.locator('#capT')).toBeFocused();   // el lector de pantalla lo lee
    // La petición 8 es solo para «Hermanos»: no se dice que lo vea toda la familia.
    await expect(page.locator('.cap-cierre > p')).toHaveText(['Tu alegría ya es también la de quienes te acompañan.', 'Ya está en «Gracias» para que lo celebren contigo.']);
    expect(cuerpos(recibido, 'POST /api/peticiones/8/gracias')).toEqual([{ respuesta: '¡Me han cogido!' }]);
  });

  test('mi petición: si era para toda la familia, el cierre de dar gracias lo dice', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, para: { todos: true } } }, 'POST /api/peticiones/8/gracias': { estado: 200, datos: { id: 8 } } });
    await entrarEnCapilla(page); await abrirMia(page);
    await page.getByRole('button', { name: 'Dar gracias', exact: true }).click();
    await page.click('#capGraciasOk');
    await expect(page.locator('.cap-cierre > p')).toHaveText(['Tu alegría ya es la de toda la familia.', 'Ya está en «Gracias» para que la familia lo celebre contigo.']);
  });

  test('mi petición: tras dar gracias, «atrás» lleva a la portada sin pasos de más', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA }, 'POST /api/peticiones/8/gracias': { estado: 200, datos: { id: 8 } } });
    await entrarEnCapilla(page); await abrirMia(page);
    await page.getByRole('button', { name: 'Dar gracias', exact: true }).click();
    await page.click('#capGraciasOk');
    await page.getByRole('button', { name: 'Volver a la capilla' }).click();
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();   // la portada, a la primera
    await page.goBack(); await expect(page.locator('#home')).toBeVisible();          // sin pasos de más
  });

  test('mi petición: «Retirarla» se distingue de lo demás (en rojo, al final y aparte)', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA } });
    await entrarEnCapilla(page); await abrirMia(page);
    const ret = page.locator('#capRetirar');
    await expect(ret).toHaveClass(/cap-peligro/);
    const [c, cambiar] = await Promise.all([ret.evaluate(b => getComputedStyle(b).color), page.locator('#capCambiar').evaluate(b => getComputedStyle(b).color)]);
    expect(c).not.toBe(cambiar);
    expect(await ret.evaluate(b => b === b.parentElement.lastElementChild)).toBe(true);
    const [a, b] = await Promise.all([page.locator('#capCambiar').boundingBox(), ret.boundingBox()]);
    expect(b.y - (a.y + a.height)).toBeGreaterThanOrEqual(20);
    expect(b.height).toBeGreaterThanOrEqual(44);
  });

  test('mi petición: cambiar el texto manda PATCH', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA }, 'PATCH /api/peticiones/8': { estado: 200, datos: { id: 8 } } });
    await entrarEnCapilla(page); await abrirMia(page);
    await page.getByRole('button', { name: 'Cambiar el texto' }).click();
    await page.getByLabel('El texto').fill('Por mi entrevista del viernes');
    await page.click('#capCambiarOk');
    await expect(page.locator('#capMsg')).toHaveText('Texto cambiado.');
    expect(cuerpos(recibido, 'PATCH /api/peticiones/8')).toEqual([{ texto: 'Por mi entrevista del viernes' }]);
  });

  test('mi petición: retirarla pide confirmación y manda DELETE', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA }, 'DELETE /api/peticiones/8': { estado: 204 } });
    await entrarEnCapilla(page); await abrirMia(page);
    await page.getByRole('button', { name: 'Retirarla' }).click();
    await expect(page.locator('#capConfirmaTxt')).toContainText('Se borrará para todos');
    await page.click('#capConfirmaNo');
    expect(recibido.filter(r => r.clave === 'DELETE /api/peticiones/8')).toHaveLength(0);
    await page.getByRole('button', { name: 'Retirarla' }).click(); await page.click('#capConfirmaSi');
    await expect(page.locator('#capT')).toHaveText(/^(Peticiones|Gracias)$/);
    await expect(page.locator('#capMsg')).toHaveText('Se ha retirado.');
    expect(recibido.filter(r => r.clave === 'DELETE /api/peticiones/8')).toHaveLength(1);
  });

  for (const [n, ve] of [[4, '4'], [12, '9+']]) {
    test(`el icono de La capilla dice ${ve} con ${n} novedades`, async ({ page }) => {
      await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ numeros: NUMEROS(n, 0, 0, 0) }) } });
      await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
      await abrir(page, { ruta: '/?capilla=1' });
      await expect(page.locator('#navCapilla .nav-num')).toHaveText(ve);
      await expect(page.locator('#navCapilla')).toHaveAccessibleName(`La capilla, ${n} novedades`);
    });
  }

  // «Mis intenciones» es para rezar a solas (Juan, 26 dic 2026): lo escrito no sale del móvil, tampoco siendo miembro
  test('«Mis intenciones» no envía nada ni pide los nombres de la familia', async ({ page }) => {
    const recibido = await servidor(page);
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await abrir(page, { ruta: '/?capilla=1' });
    await page.evaluate(() => abrirIntenciones());
    await page.fill('#inN', 'la salud de María'); await page.locator('#inEscribir').getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#inPido')).toContainText('la salud de María');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-rezo')))).toEqual([{ n: 'la salud de María', m: '' }]);
    expect(recibido.filter(r => !r.clave.startsWith('GET ') || r.clave === 'GET /api/familia')).toEqual([]);
  });

  // ---------- Mantenimiento (auditoría del 15 dic) ----------
  test('una acción de gracias de otro no se lleva a mis intenciones', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/9': { estado: 200, datos: LISTA[4] } });
    await entrarEnCapilla(page);
    await page.evaluate(() => capIr('detalle', { id: 9 }));
    await expect(page.locator('#capT')).toHaveText('Lucía da gracias');
    await expect(page.getByRole('button', { name: '+ Llevarla a mis intenciones' })).toHaveCount(0);
  });

  test('pedir oración y dar gracias guardan cada uno su borrador', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    await empezarPedir(page, 'Por mi madre');
    await page.click('.cap-sub .pa-atras');
    await page.getByRole('button', { name: 'Dar gracias' }).click();
    await expect(page.locator('#capTexto')).toHaveValue('');
    await page.locator('#capTexto').fill('Por el trabajo');
    await page.click('.cap-sub .pa-atras');
    await page.getByRole('button', { name: 'Pedir oración' }).click();
    await expect(page.locator('#capTexto')).toHaveValue('Por mi madre');
    await page.click('.cap-sub .pa-atras');
    await page.getByRole('button', { name: 'Dar gracias' }).click();
    await expect(page.locator('#capTexto')).toHaveValue('Por el trabajo');
  });

  test('el lector de pantalla no lee los emojis decorativos de las velas', async ({ page }) => {
    await servidor(page, { 'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 3, vela_hoy: true } } });
    await entrarEnCapilla(page); await abrirLista(page);
    const leido = await page.locator('.cap-velas').first().evaluate(e => { const c = e.cloneNode(true); c.querySelectorAll('[aria-hidden=true]').forEach(x => x.remove()); return c.textContent.trim(); });
    expect(leido).toBe('2 velas');
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Encender una vela' }).click();
    await expect(page.locator('.cap-velas').first()).toContainText('3 velas');
    const despues = await page.locator('.cap-velas').first().evaluate(e => { const c = e.cloneNode(true); c.querySelectorAll('[aria-hidden=true]').forEach(x => x.remove()); return c.textContent.trim(); });
    expect(despues).toBe('3 velas');
  });

  for (const esquema of ['light', 'dark']) {
    test(`mi petición y la entrada con avisos sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA },
        'GET /api/capilla': { estado: 200, datos: CAPILLA({ velas_hoy: 3, presentes: { nombres: ['Teresa'], mas: 0 }, numeros: NUMEROS(2, 1, 1, 0, 1) }) } });
      await entrarEnCapilla(page); await expect(page.locator('.cap-abrazo')).toBeVisible(); await auditar(page, 'entrada con avisos');
      await abrirMia(page); await auditar(page, 'mi petición');
      await page.getByRole('button', { name: 'Dar gracias', exact: true }).click(); await auditar(page, 'dar gracias');
    });
  }

  // ---------- Revisión final ----------
  test('si el servidor falla al leer, no dice «sin conexión» y deja reintentar', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones': { estado: 503, datos: { error: 'sin-clave' } } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: /^Peticiones/ }).click();
    await expect(page.locator('#capilla')).toContainText('No se ha podido cargar');
    await expect(page.locator('#capilla')).not.toContainText('Sin conexión');
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  });

  for (const [que, boton, campo, ok] of [['cambiar el texto', 'Cambiar el texto', '#capNuevoTexto', '#capCambiarOk'],
    ['dar gracias', 'Dar gracias', '#capRespuesta', '#capGraciasOk']]) {
    test(`mi petición: ${que} con la sesión caducada no pierde lo escrito`, async ({ page }) => {
      await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA }, 'PATCH /api/peticiones/8': { estado: 401, datos: { error: 'sin-sesion' } },
        'POST /api/peticiones/8/gracias': { estado: 401, datos: { error: 'sin-sesion' } } });
      await entrarEnCapilla(page); await abrirMia(page);
      await page.getByRole('button', { name: boton }).click();
      await page.locator(campo).fill('Lo que acabo de escribir');
      await page.click(ok);
      await expect(page.locator('#capMsg')).toContainText('Tienes que volver a entrar');
      await expect(page.locator(campo)).toHaveValue('Lo que acabo de escribir');
    });
  }

  test('al encender una vela el foco no se pierde', async ({ page }) => {
    await servidor(page, { 'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 3, vela_hoy: true } } });
    await entrarEnCapilla(page); await abrirLista(page);
    const b = page.locator('.cap-tarjeta').first().locator('.cap-vela');
    await b.focus(); await page.keyboard.press('Enter');
    await expect(b).toHaveText('Vela encendida');
    expect(await page.evaluate(() => document.activeElement.classList.contains('cap-vela'))).toBe(true);
  });

  // ---------- Auditoría UX: animaciones y arreglos 1–5 ----------
  test('encender una vela: el emoji sube y el número salta, también con «reducir movimiento»', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await servidor(page, { 'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 3, vela_hoy: true } } });
    await entrarEnCapilla(page); await abrirLista(page);
    const t = page.locator('.cap-tarjeta').first();
    await t.getByRole('button', { name: 'Encender una vela' }).click();
    await expect(t.locator('.cap-vuela')).toHaveText('🕯️');
    expect(await t.locator('.cap-vuela').evaluate(e => getComputedStyle(e).animationName)).toBe('capSube');
    expect(await t.locator('.cap-velas').evaluate(e => e.classList.contains('salta'))).toBe(true);
  });

  for (const esquema of ['light', 'dark']) test(`«Te tengo presente»: se elige a alguien y lo sabrá, sin el motivo, en modo ${esquema === 'light' ? 'claro' : 'noche'} y con la letra al máximo (A45)`, async ({ page }) => {
    const foto = async n => { if (process.env.CAPTURAS) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.CAPTURAS}/a45-${n}-${esquema}.png` }); } };
    await page.setViewportSize({ width: 360, height: 640 }); await page.emulateMedia({ colorScheme: esquema });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    let resp = { estado: 429, datos: { error: 'muchos' } };
    const recibido = await servidor(page, { 'POST /api/presente': () => resp });
    await entrarEnCapilla(page);
    const puerta = page.getByRole('button', { name: /Te tengo presente/ });
    await puerta.scrollIntoViewIfNeeded(); await foto('puerta'); await puerta.click();
    await expect(page.locator('#capT')).toHaveText('Te tengo presente');
    await expect(page.locator('#capilla input[type=radio]:checked')).toHaveCount(0);
    await page.click('#capPresenteOk'); await expect(page.locator('#capMsg')).toHaveText('Elige primero a quién.');
    expect(recibido.filter(r => r.clave === 'POST /api/presente')).toHaveLength(0);
    await page.getByLabel('Luis').check(); await foto('elegir');
    await expect(page.locator('.cap-resumen')).toContainText('A Luis le llegará solo esto: «Ana te tiene presente en su oración».');
    await auditar(page, 'te tengo presente');
    await page.getByRole('button', { name: 'Decírselo a Luis' }).click();
    await expect(page.locator('#capMsg')).toContainText('Mañana podrás seguir'); await expect(page.getByLabel('Luis')).toBeChecked();
    resp = { estado: 200, datos: {} };
    await page.getByRole('button', { name: 'Decírselo a Luis' }).click();
    await expect(page.locator('#capT')).toHaveText('Luis lo sabrá'); await foto('cierre');
    await expect(page.locator('#capilla')).toContainText('En La capilla verá que está en tu oración. El motivo queda entre Dios y tú.');
    expect(JSON.parse(recibido.filter(r => r.clave === 'POST /api/presente').at(-1).cuerpo)).toEqual({ a: 2 });
    await page.goBack(); await expect(page.locator('.cap-umbral')).toBeVisible();
  });
  test('«Te tengo presente» con la letra al máximo: el corazón del aviso no pisa el texto (A45)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 }); await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ presentes: { nombres: ['Teresa'], mas: 0 }, numeros: NUMEROS(0, 0, 0, 0, 1) }) } });
    await entrarEnCapilla(page);
    const [ico, txt] = await page.locator('.cap-abrazo').evaluate(e => { const r = n => { const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect(); }; const i = e.querySelector('.cap-abrazo-ico'); return [r(i).right, r(i.nextElementSibling).left]; });
    expect(ico).toBeLessThanOrEqual(txt);
  });
  test('«presente»: corazón rojo y sin repetir la frase', async ({ page }) => {
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ presentes: { nombres: ['Teresa'], mas: 0 }, numeros: NUMEROS(0, 0, 0, 0, 1) }) } });
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-abrazo-ico')).toHaveText('❤️');
    await page.getByRole('button', { name: /Teresa/ }).click();
    await expect(page.locator('.cap-presente-ico')).toHaveText('❤️');
    const texto = await page.locator('#capilla').innerText();
    expect(texto.match(/te tiene presente/g)).toHaveLength(1);
    await expect(page.locator('.cap-presente-txt')).toHaveText('Te lleva en su oración.');   // frase completa, no un trozo suelto
  });

  test('pedir: el paso 1 avisa de que luego se elige quién lo ve', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page); await empezarPedir(page);
    await expect(page.locator('#capilla')).toContainText('En el siguiente paso eliges quién lo ve y si va con tu nombre.');
  });

  test('pedir: sin grupos, el paso 2 lo dice claro y ofrece crearlo', async ({ page }) => {
    await servidor(page, { 'GET /api/grupos': { estado: 200, datos: [] } });
    await entrarEnCapilla(page); await empezarPedir(page); await siguiente(page);
    await page.getByLabel('Uno de mis grupos').check();
    await expect(page.locator('#capResumen')).toHaveText('Crea un grupo o elige otra opción.');
    await expect(page.getByRole('button', { name: '+ Crear un grupo' })).toHaveClass(/primary/);
  });

  // ---------- Fase 2, parte 1: novedades y reacciones ----------
  const NOV = (id, texto, extra = {}) => ({ id, texto, creada_en: HACE(1), mi_reaccion: null, ...extra });
  const DE_MARIA = { ...LISTA[0], novedad_en: HACE(1), novedades: [NOV(31, 'Ya está en planta'), NOV(30, 'Le operan mañana', { creada_en: HACE(600), mi_reaccion: 'rezo' })] };
  const abrirDeMaria = async page => {
    await abrirLista(page);
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    await expect(page.locator('#capT')).toHaveText('María pide oración');
  };

  test('tu petición: «Contar cómo va» y «Dar gracias» al mismo nivel', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, novedades: [] } } });
    await entrarEnCapilla(page); await abrirMia(page);
    const contar = page.getByRole('button', { name: 'Contar cómo va' }), gracias = page.getByRole('button', { name: 'Dar gracias', exact: true });
    await expect(contar).toBeVisible(); await expect(gracias).toBeVisible();
    expect(await contar.getAttribute('class')).toBe(await gracias.getAttribute('class'));
    const [a, b] = [await contar.boundingBox(), await gracias.boundingBox()];
    expect(Math.abs(a.height - b.height)).toBeLessThan(1); expect(Math.abs(a.y - b.y)).toBeLessThan(1);
    await expect(page.getByRole('button', { name: 'Cambiar el texto' })).toBeVisible();
  });

  test('contar cómo va envía el texto y cierra con «Gracias por contarlo»', async ({ page }) => {
    let enviada = false;
    const recibido = await servidor(page, {
      'GET /api/peticiones/8': () => ({ estado: 200, datos: { ...MIA, novedades: enviada ? [NOV(40, 'Ya está en planta', { reacciones: [] })] : [] } }),
      'POST /api/peticiones/8/novedades': () => { enviada = true; return { estado: 201, datos: { id: 40 } }; },
    });
    await entrarEnCapilla(page); await abrirMia(page);
    await page.getByRole('button', { name: 'Contar cómo va' }).click();
    await expect(page.locator('#capilla')).toContainText('Lo verán las mismas personas que tu petición, y les llegará un aviso.');
    await page.getByLabel('¿Cómo va?').fill('Ya está en planta');
    await page.getByRole('button', { name: 'Contar', exact: true }).click();
    await expect(page.locator('#capT')).toHaveText('Gracias por contarlo');
    await expect(page.locator('#capilla')).toContainText('Quienes te acompañan ya saben cómo va.');
    expect(recibido.find(x => x.clave === 'POST /api/peticiones/8/novedades').cuerpo).toBe('{"texto":"Ya está en planta"}');
  });

  test('contar cómo va vacío o largo avisa sin enviar', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, novedades: [] } } });
    await entrarEnCapilla(page); await abrirMia(page);
    await page.getByRole('button', { name: 'Contar cómo va' }).click();
    await page.getByRole('button', { name: 'Contar', exact: true }).click();
    await expect(page.locator('#capilla')).toContainText('Escribe cómo va antes de contarlo.');
    await page.getByLabel('¿Cómo va?').fill('x'.repeat(281));
    await page.getByRole('button', { name: 'Contar', exact: true }).click();
    await expect(page.locator('#capilla')).toContainText('Es un poco largo: como mucho 280 letras.');
    expect(recibido.some(x => x.clave.endsWith('/novedades'))).toBe(false);
  });

  test('en la petición de otro se reacciona, se cambia y se quita', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: DE_MARIA },
      'PUT /api/reacciones': r => ({ estado: 200, datos: { r: JSON.parse(r.postData()).r } }) });
    await entrarEnCapilla(page); await abrirDeMaria(page);
    const nov = page.locator('.cap-novedad').first();
    await expect(page.locator('.cap-novedad .cap-nov-texto')).toHaveText(['Ya está en planta', 'Le operan mañana']);
    await expect(page.locator('.cap-novedad').nth(1).getByRole('button', { name: 'Sigo rezando' })).toHaveAttribute('aria-pressed', 'true');
    const rezo = nov.getByRole('button', { name: 'Sigo rezando' });
    await expect(rezo).toHaveAttribute('aria-pressed', 'false');
    await rezo.click();
    await expect(rezo).toHaveAttribute('aria-pressed', 'true');
    await nov.getByRole('button', { name: 'Te acompaño' }).click();
    await expect(rezo).toHaveAttribute('aria-pressed', 'false');
    await nov.getByRole('button', { name: 'Te acompaño' }).click();
    await expect(nov.getByRole('button', { name: 'Te acompaño' })).toHaveAttribute('aria-pressed', 'false');
    expect(recibido.filter(x => x.clave === 'PUT /api/reacciones').map(x => x.cuerpo))
      .toEqual(['{"novedad":31,"r":"rezo"}', '{"novedad":31,"r":"acompano"}', '{"novedad":31,"r":null}']);
    await expect(nov).not.toContainText(/\d+ (reacciones|personas)/);
  });

  test('el autor ve quién ha reaccionado', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, novedades: [NOV(40, 'Ya está en planta', { reacciones: [{ nombre: 'Bea', r: 'rezo' }, { nombre: 'Luis', r: 'rezo' }, { nombre: 'Ana', r: 'acompano' }] })] } } });
    await entrarEnCapilla(page); await abrirMia(page);
    await expect(page.locator('.cap-novedad .cap-reac-quien')).toHaveText('Sigo rezando: Bea, Luis · Te acompaño: Ana');
    await expect(page.locator('.cap-novedad').getByRole('button', { name: 'Sigo rezando' })).toHaveCount(0);
  });

  test('acción de gracias de otro: reacciones en la tarjeta', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/9': { estado: 200, datos: { ...LISTA[4], novedades: [], mi_reaccion: null } },
      'PUT /api/reacciones': { estado: 200, datos: { r: 'gracias' } } });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.getByRole('button', { name: 'Gracias', exact: true }).click();
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    await page.locator('.cap-tarjeta').getByRole('button', { name: '¡Gracias a Dios!' }).click();
    expect(recibido.find(x => x.clave === 'PUT /api/reacciones').cuerpo).toBe('{"gracias":9,"r":"gracias"}');
  });

  test('WhatsApp: «Decírselo a» con el nombre; el mensaje dice a qué responde sin copiarlo; no en lo anónimo ni en lo propio', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: DE_MARIA },
      'GET /api/peticiones/6': { estado: 200, datos: { ...LISTA[1], novedades: [NOV(50, 'Mejor')] } },
      'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, novedades: [NOV(40, 'Algo', { reacciones: [] })] } } });
    await page.addInitScript(() => { window.open = u => { window.__abierto = u; return null; }; });
    await entrarEnCapilla(page); await abrirDeMaria(page);
    const wa = page.getByRole('button', { name: 'Decírselo a María por WhatsApp' });
    await expect(wa).toHaveCount(3);   // la petición y sus dos novedades
    await expect(wa.first()).toHaveText('Decírselo a María');
    const dia = iso => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' });
    const mensaje = async () => decodeURIComponent((await page.evaluate(() => window.__abierto)).split('text=')[1]);
    await wa.nth(1).click();
    const url = await page.evaluate(() => window.__abierto);
    expect(url.startsWith('https://api.whatsapp.com/send?text=')).toBe(true);
    const segunda = [...DE_MARIA.novedades].sort((a, b) => b.creada_en.localeCompare(a.creada_en))[1];
    expect(await mensaje()).toBe(`❤️ Gracias por contarnos cómo va, María. He leído en La capilla lo que escribiste el ${dia(segunda.creada_en)}. Seguimos rezando contigo 🙏`);
    await wa.first().click();
    expect(await mensaje()).toBe(`🙏 María, he leído tu petición del ${dia(DE_MARIA.creada_en)} en La capilla y te tengo presente en mi oración. Que el Señor te dé paz y fuerza en estos días. Un abrazo grande ❤️`);
    // Lo que escribió la otra persona nunca sale de La capilla.
    for (const t of [DE_MARIA.texto, ...DE_MARIA.novedades.map(n => n.texto)]) expect(await mensaje()).not.toContain(t);
    await page.getByRole('button', { name: 'Volver', exact: true }).click();
    await page.locator('.cap-tarjeta').nth(1).getByRole('button', { name: 'Ver la petición' }).click();
    await expect(page.locator('.cap-novedad')).toHaveCount(1);
    await expect(page.getByRole('button', { name: /Decírselo a/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Volver', exact: true }).click();
    await page.locator('.cap-tarjeta').nth(3).getByRole('button', { name: 'Ver la petición' }).click();
    await expect(page.locator('.cap-novedad')).toHaveCount(1);
    await expect(page.getByRole('button', { name: /Decírselo a/ })).toHaveCount(0);
  });

  test('WhatsApp en una acción de gracias: usa el día en que se dieron las gracias', async ({ page }) => {
    const gracias = { ...LISTA[4], autor: 'Juan', mia: false, creada_en: '2026-12-02T10:00:00.000Z', gracias_en: '2026-12-15T10:00:00.000Z', novedades: [], mi_reaccion: null };
    await servidor(page, { 'GET /api/peticiones/9': { estado: 200, datos: gracias } });
    await page.addInitScript(() => { window.open = u => { window.__abierto = u; return null; }; });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.getByRole('button', { name: 'Gracias', exact: true }).click();
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    const wa = page.getByRole('button', { name: 'Decírselo a Juan por WhatsApp' });
    await wa.click();
    expect(decodeURIComponent((await page.evaluate(() => window.__abierto)).split('text=')[1]))
      .toBe('🙌 ¡Qué alegría, Juan! He leído tu acción de gracias del 15 de diciembre en La capilla. Damos gracias a Dios contigo ✨🙏');
    expect((await wa.boundingBox()).height).toBeGreaterThanOrEqual(44);
  });

  test('la lista marca «Hay novedades»', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: [{ ...LISTA[0], novedad_en: new Date(HOY - 5 * 60000).toISOString() }, ...LISTA.slice(1)] } });
    await entrarEnCapilla(page); await abrirLista(page);
    await expect(page.locator('.cap-tarjeta').first().locator('.cap-hay-nov')).toHaveText('Hay novedades · hoy');
    await expect(page.locator('.cap-hay-nov')).toHaveCount(1);
  });

  test('captura de Juan (18 dic): sin novedades no sale «null» y no se dice «0 velas»', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, velas: 0, quienes: [], novedades: [] } },
      'GET /api/peticiones': { estado: 200, datos: [{ ...LISTA[0], velas: 0 }, ...LISTA.slice(1)] } });
    await entrarEnCapilla(page); await abrirLista(page);
    await expect(page.locator('.cap-tarjeta').first().locator('.cap-velas')).toBeHidden();
    await page.getByRole('button', { name: 'Volver', exact: true }).click(); await abrirMia(page);
    await expect(page.locator('#capilla')).not.toContainText('null');
    await expect(page.locator('#capilla .cap-velas')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Cambiar el texto' })).toHaveClass(/link/);
  });

  test('captura de Juan (18 dic): en tu petición lo que puedes hacer va justo debajo de la tarjeta, y retirarla al final', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, novedades: [NOV(40, 'Algo', { reacciones: [] })] } } });
    await entrarEnCapilla(page); await abrirMia(page);
    const y = async l => (await l.boundingBox()).y;
    const tarjeta = await y(page.locator('.cap-tarjeta')), contar = await y(page.getByRole('button', { name: 'Contar cómo va' }));
    const novedades = await y(page.getByRole('heading', { name: 'Novedades' })), velas = await y(page.getByRole('heading', { name: 'Quién ha encendido vela por ti' }));
    const retirar = await y(page.getByRole('button', { name: 'Retirarla' })), cambiar = page.getByRole('button', { name: 'Cambiar el texto' });
    expect(tarjeta).toBeLessThan(contar); expect(contar).toBeLessThan(novedades); expect(novedades).toBeLessThan(velas); expect(velas).toBeLessThan(retirar);
    const caja = await cambiar.boundingBox(), ancho = page.viewportSize().width;
    expect(Math.abs(caja.x + caja.width / 2 - ancho / 2)).toBeLessThan(30);   // centrado, como «Retirarla»
    await page.getByRole('button', { name: 'Contar cómo va' }).click();
    await expect(page.getByRole('button', { name: 'Retirarla' })).toBeVisible();
  });

  const MIA_GRACIAS = { ...MIA, estado: 'gracias', gracias_en: HACE(5), respuesta: 'Copito está bien, gracias a Dios', reacciones: [],
    novedades: [NOV(40, 'Copoto esta bein', { reacciones: [] })] };
  test('captura de Juan (18 dic): tu acción de gracias no lleva «null» ni «Cambiar el texto»', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA_GRACIAS } });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.locator('.cap-tarjeta').nth(3).getByRole('button', { name: 'Ver la petición' }).click();
    await expect(page.locator('#capT')).toHaveText('Tu acción de gracias');
    await expect(page.locator('#capilla')).not.toContainText('null');
    await expect(page.getByRole('button', { name: 'Cambiar el texto' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Retirarla' })).toBeVisible();
  });

  test('captura de Juan (18 dic): puedes cambiar lo que contaste, también ya dadas las gracias', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: MIA_GRACIAS }, 'PATCH /api/novedades/40': { estado: 200, datos: { id: 40 } } });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.locator('.cap-tarjeta').nth(3).getByRole('button', { name: 'Ver la petición' }).click();
    const nov = page.locator('.cap-novedad').first();
    await nov.getByRole('button', { name: 'Cambiar lo que contaste' }).click();
    const area = page.getByLabel('Lo que contaste');
    await expect(area).toHaveValue('Copoto esta bein');
    await area.fill('Copito está bien');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect.poll(() => cuerpos(recibido, 'PATCH /api/novedades/40')).toEqual([{ texto: 'Copito está bien' }]);
    await expect(page.locator('#capilla')).toContainText('Cambiado.');
  });

  test('captura de Juan (18 dic): quien no la escribió no puede cambiar lo contado', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: DE_MARIA } });
    await entrarEnCapilla(page); await abrirDeMaria(page);
    await expect(page.getByRole('button', { name: 'Cambiar lo que contaste' })).toHaveCount(0);
  });

  test('captura de Juan (18 dic): con la primera vela aparece el contador', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: [{ ...LISTA[0], velas: 0 }, ...LISTA.slice(1)] },
      'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 1, vela_hoy: true } } });
    await entrarEnCapilla(page); await abrirLista(page);
    const t = page.locator('.cap-tarjeta').first();
    await t.getByRole('button', { name: 'Encender una vela' }).click();
    await expect(t.locator('.cap-velas')).toBeVisible(); await expect(t.locator('.cap-velas')).toHaveText('🕯️ 1 vela');
  });

  test('revisión: contar cómo va, reaccionar y WhatsApp se cuentan, sin textos ni nombres', async ({ page }) => {
    const enviados = [];
    await page.route('https://lapalabrs.goatcounter.com/**', r => { enviados.push(r.request().url()); r.fulfill({ status: 204, body: '' }); });
    await page.addInitScript(() => { localStorage.setItem('pl-uso-prueba', '1'); window.open = () => null; });
    await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: DE_MARIA }, 'PUT /api/reacciones': { estado: 200, datos: { r: 'acompano' } } });
    await entrarEnCapilla(page); await abrirDeMaria(page);
    await page.locator('.cap-novedad').first().getByRole('button', { name: 'Te acompaño' }).click();
    await page.getByRole('button', { name: 'Decírselo a María por WhatsApp' }).first().click();
    await expect.poll(() => enviados.map(u => new URL(u).searchParams.get('p'))).toEqual(expect.arrayContaining(['capilla-reaccion', 'capilla-whatsapp']));
    for (const u of enviados) { expect(u).not.toMatch(/planta|Mar%C3%ADa|María/); }
  });

  test('revisión: mientras se guarda una reacción, el grupo espera (no se adelanta a la respuesta)', async ({ page }) => {
    let soltar; const espera = new Promise(r => { soltar = r; });
    const recibido = await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: DE_MARIA } });
    await page.route('**/api/reacciones', async r => { recibido.push({ clave: 'PUT /api/reacciones', cuerpo: r.request().postData() }); await espera; r.fulfill({ status: 200, contentType: 'application/json', body: '{"r":"rezo"}' }); });
    await entrarEnCapilla(page); await abrirDeMaria(page);
    const nov = page.locator('.cap-novedad').first();
    await nov.getByRole('button', { name: 'Sigo rezando' }).click();
    await expect(nov.getByRole('button', { name: 'Te acompaño' })).toBeDisabled();
    soltar();
    await expect(nov.getByRole('button', { name: 'Te acompaño' })).toBeEnabled();
    expect(recibido.filter(x => x.clave === 'PUT /api/reacciones')).toHaveLength(1);
  });

  test('revisión: el autor sin reacciones no ve una ausencia señalada', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, novedades: [NOV(40, 'Algo', { reacciones: [] })] } } });
    await entrarEnCapilla(page); await abrirMia(page);
    await expect(page.locator('.cap-novedad')).not.toContainText('Aún no hay');
    await expect(page.locator('.cap-novedad .cap-reac-quien')).toHaveText('Cuando alguien reaccione, lo verás aquí.');
  });

  test('revisión: la letra de las novedades crece como el resto de La capilla, no el doble', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: DE_MARIA } });
    await entrarEnCapilla(page); await abrirDeMaria(page);
    const css = await page.evaluate(() => [...document.styleSheets].flatMap(h => { try { return [...h.cssRules]; } catch { return []; } })
      .filter(r => /cap-nov-texto|cap-reac-btn|cap-reac-quien/.test(r.selectorText || '')).map(r => r.cssText).join(' '));
    expect(css).not.toContain('--ui');
  });

  for (const esquema of ['light', 'dark']) {
    test(`novedades sin fallos WCAG en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: DE_MARIA },
        'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, novedades: [NOV(40, 'Ya está en planta', { reacciones: [{ nombre: 'Bea', r: 'rezo' }] })] } } });
      await entrarEnCapilla(page); await abrirDeMaria(page); await auditar(page, 'petición de otro con novedades');
      await page.getByRole('button', { name: 'Volver', exact: true }).click();   // ya en la lista
      await page.locator('.cap-tarjeta').nth(3).getByRole('button', { name: 'Ver la petición' }).click();
      await page.getByRole('button', { name: 'Contar cómo va' }).click(); await auditar(page, 'mi petición, contar cómo va');
    });
  }
  // ---------- Parte 2a: números por tarjeta y lo nuevo en negrita ----------
  test('lista: cada puerta abre su pestaña y el título lo dice', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: /^Gracias/ }).click();
    await expect(page.locator('#capT')).toHaveText('Gracias');
    await expect(page.getByRole('button', { name: 'Gracias', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await page.getByRole('button', { name: /^Peticiones/ }).click();
    await expect(page.locator('#capT')).toHaveText('Peticiones');
    await expect(page.locator('.cap-tarjeta')).toHaveCount(4);
  });

  test('lista: los filtros y las pestañas llevan su número, y se abre el filtro que tiene avisos', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ numeros: NUMEROS(0, 2, 1, 0) }) } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Peticiones, 2 novedades' }).click();
    // Lo que se está viendo no repite el número: ya lo explica cada tarjeta (Juan, 26 dic).
    await expect(page.getByRole('button', { name: 'Mías', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Peticiones', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'De la familia', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: 'Gracias, 1 novedad' })).toBeVisible();
    await expect.poll(() => recibido.filter(r => r.clave === 'GET /api/peticiones').map(r => r.busqueda)).toContain('?filtro=mias');
  });

  test('lista: con avisos en los dos filtros se abre «De la familia»', async ({ page }) => {
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ numeros: NUMEROS(1, 2, 0, 0) }) } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Peticiones, 3 novedades' }).click();
    await expect(page.getByRole('button', { name: 'De la familia', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Mías, 2 novedades' })).toHaveAttribute('aria-pressed', 'false');
  });

  test('lista: cada tarjeta lleva su número o «Nueva», y las que tienen avisos van primero', async ({ page }) => {
    let lista = [PET(5), PET(6, { nuevas: 3 }), PET(7, { nueva: true })];
    await servidor(page, { 'GET /api/peticiones': () => ({ estado: 200, datos: lista }), 'GET /api/peticiones/6': { estado: 200, datos: { ...PET(6), novedades: [] } } });
    await entrarEnCapilla(page); await abrirLista(page);
    const t = page.locator('.cap-tarjeta');
    await expect(t.nth(0)).toContainText('Petición 6'); await expect(t.nth(1)).toContainText('Petición 7'); await expect(t.nth(2)).toContainText('Petición 5');
    await expect(t.nth(0).locator('.cap-tarjeta-num')).toHaveText('3');
    await expect(t.nth(0).locator('.cap-tarjeta-num')).toHaveAccessibleName('3 novedades:');
    await expect(t.nth(1).locator('.cap-nueva')).toHaveText('Nueva');
    await expect(t.nth(2).locator('.cap-tarjeta-num, .cap-nueva')).toHaveCount(0);
    // Al abrir una y volver, el orden se queda aunque ya no tenga aviso
    lista = [PET(5), PET(6), PET(7, { nueva: true })];
    await t.nth(0).getByRole('button', { name: 'Ver la petición' }).click();
    await page.goBack();
    await expect(t.nth(0)).toContainText('Petición 6');
    await expect(t.nth(0).locator('.cap-tarjeta-num')).toHaveCount(0);
    // Al salir de la lista y volver a entrar, se ordena de nuevo
    await page.goBack(); await abrirLista(page);
    await expect(t.nth(0)).toContainText('Petición 7'); await expect(t.nth(1)).toContainText('Petición 5');
  });

  test('lista: el número va con su explicación, y al tocarla se abre la petición con la vela nueva arriba', async ({ page }) => {
    const mia = { ...MIA, vista_en: HACE(50), quienes: [{ nombre: 'Luis', cuando: HACE(10) }, { nombre: 'Carmen', cuando: HACE(90) }], novedades: [] };
    await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: [{ ...mia, nuevas: 1, ultima: { tipo: 'vela', n: 1, nombres: ['Luis'], mas: 0 } }] }, 'GET /api/peticiones/8': { estado: 200, datos: mia } });
    await entrarEnCapilla(page); await abrirLista(page);
    const franja = page.getByRole('button', { name: '1 novedad: Luis ha encendido una vela por ti' });
    await expect(franja.locator('.num-nov')).toHaveText('1');
    expect((await franja.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await franja.click();
    await expect(page.locator('#capT')).toHaveText('Tu petición');
    await expect(page.locator('.cap-tarjeta + .cap-mias')).toBeVisible();   // justo bajo la petición
    await expect(page.locator('.cap-quienes li').first()).toContainText('Luis');
  });

  test('lista: en lo mío se dice quién ha encendido vela; en lo de otros, solo cuántas', async ({ page }) => {
    const m = (id, x) => ({ ...MIA, id, velas: 2, ...x });
    await servidor(page, { 'GET /api/peticiones': { estado: 200, datos: [
      m(21, { acompanan: { nombres: ['Ana', 'Luis'], mas: 0 } }), m(22, { acompanan: { nombres: ['Ana'], mas: 0 } }),
      m(23, { acompanan: { nombres: ['Ana', 'Luis', 'Eva'], mas: 4 } }), m(24, { acompanan: { nombres: [], mas: 0 } }), m(25, {}), PET(26, { velas: 2 })] } });
    await entrarEnCapilla(page); await abrirLista(page);
    const v = page.locator('.cap-tarjeta .cap-velas');
    await expect(v.nth(0)).toContainText('Ana y Luis han encendido una vela por ti');
    await expect(v.nth(1)).toContainText('Ana ha encendido una vela por ti');
    await expect(v.nth(2)).toContainText('Ana, Luis, Eva y 4 personas más han encendido una vela por ti');
    await expect(v.nth(3)).toBeHidden();   // ya lo dice la franja
    await expect(v.nth(4)).toContainText('2 velas');   // servidor anterior
    await expect(v.nth(5)).toContainText('2 velas');
  });

  test('lista: cada cosa que pasa tiene su frase', async ({ page }) => {
    await servidor(page); await entrarEnCapilla(page);
    const frase = p => page.evaluate(x => capQueHaPasado(x), p);
    const m = (tipo, n, nombres, mas = 0, nuevas = n) => ({ mia: true, autor: 'Ana', nuevas, ultima: { tipo, n, nombres, mas } });
    expect(await frase(m('vela', 2, ['Luis', 'Eva']))).toBe('Luis y Eva han encendido una vela por ti');
    expect(await frase(m('vela', 2, ['Luis']))).toBe('Luis ha encendido 2 velas por ti');
    expect(await frase(m('vela', 5, ['Luis', 'Eva', 'Bea'], 2))).toBe('Luis, Eva, Bea y 2 personas más han encendido una vela por ti');
    expect(await frase(m('rezo', 1, ['Luis'], 0, 3))).toBe('Luis sigue rezando por ti, y 2 novedades más');
    expect(await frase(m('acompano', 2, ['Luis', 'Eva']))).toBe('Luis y Eva te acompañan');
    expect(await frase(m('gracias', 1, ['Luis']))).toBe('Luis da gracias a Dios contigo');
    const o = (tipo, n, autor) => ({ mia: false, autor, nuevas: n, ultima: { tipo, n } });
    expect(await frase(o('novedad', 1, 'María'))).toBe('María cuenta cómo va');
    expect(await frase(o('novedad', 2, 'María'))).toBe('María ha contado cómo va 2 veces');
    expect(await frase(o('respuesta', 1, 'María'))).toBe('María da gracias');
    expect(await frase(o('novedad', 1, null))).toBe('Hay noticias de esta petición');   // sin nombre, sigue sin nombre
    expect(await frase({ mia: true, nuevas: 2 })).toBe('2 novedades');   // servidor anterior: sin explicación
  });

  test('detalle: abrir la tarjeta la marca vista y el número de la barra se vuelve a pedir', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: { ...LISTA[0], novedades: [], vista_en: HACE(1000) } }, 'POST /api/peticiones/5/vista': { estado: 204 } });
    await entrarEnCapilla(page); await abrirLista(page);
    const pedidas = () => recibido.filter(r => r.clave === 'GET /api/capilla').length;
    const antes = pedidas();
    expect(recibido.filter(r => r.clave.endsWith('/vista') && r.clave.includes('/peticiones/'))).toHaveLength(0);   // mirar la lista no marca
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    await expect.poll(() => recibido.filter(r => r.clave === 'POST /api/peticiones/5/vista').length).toBe(1);
    await expect.poll(pedidas).toBeGreaterThan(antes);
    expect(recibido.filter(r => r.clave.includes('/visto'))).toHaveLength(0);
  });

  test('detalle: lo posterior a la última vez va en negrita, con «Nuevo» y arriba', async ({ page }) => {
    const mia = { ...MIA, estado: 'gracias', gracias_en: HACE(200), respuesta: 'Ya está', vista_en: HACE(50),
      quienes: [{ nombre: 'Luis', cuando: HACE(10) }, { nombre: 'Carmen', cuando: HACE(90) }],
      reacciones: [{ nombre: 'Bea', r: 'rezo', cuando: HACE(5) }, { nombre: 'Eva', r: 'gracias', cuando: HACE(100) }], novedades: [] };
    const otra = { ...LISTA[0], vista_en: HACE(50), novedades: [{ id: 1, texto: 'Ya en planta', creada_en: HACE(5), mi_reaccion: null }, { id: 2, texto: 'Ingresado', creada_en: HACE(300), mi_reaccion: null }] };
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: mia }, 'GET /api/peticiones/5': { estado: 200, datos: otra },
      'GET /api/peticiones': { estado: 200, datos: LISTA } });
    await entrarEnCapilla(page); await abrirLista(page);
    await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
    const nov = page.locator('.cap-novedad');
    await expect(nov.nth(0)).toHaveClass(/cap-es-nuevo/); await expect(nov.nth(0).locator('.cap-nuevo')).toHaveText('Nuevo');
    await expect(nov.nth(1)).not.toHaveClass(/cap-es-nuevo/);
    await page.goBack();
    await page.getByRole('button', { name: 'Gracias', exact: true }).click(); await page.getByRole('button', { name: /^Mías/ }).click();
    await page.evaluate(() => capIr('detalle', { id: 8 }));
    await expect(page.locator('#capT')).toHaveText('Tu acción de gracias');
    const quien = page.locator('.cap-quienes li');
    await expect(quien.nth(0)).toHaveClass(/cap-es-nuevo/); await expect(quien.nth(0)).toContainText('Nuevo');
    await expect(quien.nth(1)).not.toHaveClass(/cap-es-nuevo/);
    await expect(page.locator('.cap-reac-nuevas')).toContainText('Nuevo');
    await expect(page.locator('.cap-reac-nuevas')).toContainText('Sigo rezando: Bea');
    await expect(page.locator('.cap-reac-quien').last()).toContainText('¡Gracias a Dios!: Eva');
  });

  for (const esquema of ['light', 'dark']) {
    test(`lista con números y detalle con «Nuevo» sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ numeros: NUMEROS(4, 0, 0, 0) }) },
        'GET /api/peticiones': { estado: 200, datos: [PET(5, { nuevas: 3 }), PET(6, { nueva: true }), PET(7)] },
        'GET /api/peticiones/5': { estado: 200, datos: { ...PET(5), vista_en: HACE(50), novedades: [{ id: 1, texto: 'Ya en planta', creada_en: HACE(5), mi_reaccion: null }] } } });
      await entrarEnCapilla(page);
      await page.getByRole('button', { name: 'Peticiones, 4 novedades' }).click(); await expect(page.locator('.cap-tarjeta-num')).toBeVisible();
      await auditar(page, 'lista con números');
      await page.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click();
      await expect(page.locator('.cap-nuevo')).toBeVisible();
      await auditar(page, 'detalle con «Nuevo»');
      await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: { ...MIA, vista_en: HACE(50), quienes: [{ nombre: 'Luis', cuando: HACE(10) }], novedades: [] } } });
      await page.evaluate(() => capIr('detalle', { id: 8 }));
      await expect(page.locator('.cap-quienes .cap-nuevo')).toBeVisible();
      await auditar(page, 'mi petición con una vela nueva');
    });
  }

  test('revisión: en mi acción de gracias, mi propia respuesta nunca sale como «Nuevo»', async ({ page }) => {
    const mia = { ...MIA, estado: 'gracias', gracias_en: HACE(5), respuesta: 'Me han cogido', vista_en: HACE(100), reacciones: [], novedades: [] };
    await servidor(page, { 'GET /api/peticiones/8': { estado: 200, datos: mia } });
    await entrarEnCapilla(page);
    await page.evaluate(() => capIr('detalle', { id: 8 }));
    await expect(page.locator('.cap-respuesta')).toHaveText('Me han cogido');
    await expect(page.locator('.cap-respuesta')).not.toHaveClass(/cap-es-nuevo/);
  });

  // ---------- Parte 2b: lámpara, frase del día, «Acompaña ahora», cierres y «Un rato por todos» ----------
  test('entrada: la lámpara, la foto y el sello son adorno; se leen el título, la presencia y la frase del día', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-umbral .cap-lampara')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.cap-fondo')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.cap-sello')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.getByRole('heading', { level: 1, name: 'La capilla' })).toHaveCount(1);
    await expect(page.locator('.cap-presencia')).toHaveText('Dios está contigo, también aquí.');
    const frase = await page.evaluate(() => capFraseDelDia(false));
    await expect(page.locator('.cap-frase-dia')).toHaveText(frase);
    expect(frase).not.toMatch(/★/);
    // La despedida del día: una de las 30 citas cotejadas por Juan con la Biblia de la CEE (21 dic 2026)
    const desp = await page.evaluate(() => capDespedidaDelDia());
    await expect(page.locator('.cap-despedida')).toContainText(`«${desp.texto}»`);
    await expect(page.locator('.cap-desp-cita')).toHaveText(desp.cita);
    await expect(page.locator('.cap-foto')).toHaveCSS('background-image', /capilla-fondo\.jpg/);
  });

  test('despedida: las 30 citas están cotejadas, con el texto oficial donde cambiaba', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    const r = await page.evaluate(() => ({ todas: CAP_DESPEDIDAS.length, cotejadas: CAP_DESPEDIDAS.filter(d => d.cotejada).length,
      fil: CAP_DESPEDIDAS.find(d => d.cita === 'Filipenses 4, 4').texto, luc: CAP_DESPEDIDAS.find(d => d.cita === 'Lucas 7, 50').texto,
      otro: (() => { const real = capDiaDelAno; window.capDiaDelAno = () => 0; const a = capDespedidaDelDia().cita; window.capDiaDelAno = () => 1; const b = capDespedidaDelDia().cita; window.capDiaDelAno = real; return a !== b; })() }));
    expect(r).toEqual({ todas: 30, cotejadas: 30, fil: 'Alegraos siempre en el Señor; os lo repito, alegraos.', luc: 'Tu fe te ha salvado, vete en paz.', otro: true });
  });

  test('salmos: las citas llevan la numeración hebrea y, entre paréntesis, la litúrgica', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    const r = await page.evaluate(async () => {
      const refs = async n => JSON.stringify(await (await fetch(`data/novenas/${n}.json`)).json()).match(/"Sal \d[^"]*"/g).map(x => x.slice(1, -1));
      return { despedida: CAP_DESPEDIDAS.filter(d => d.cita.startsWith('Salmo')).map(d => d.cita), orar: meditacionDe('2000-01-01', null).cita,
        asuncion: await refs('asuncion'), espiritu: await refs('espiritu-santo'), intencion: await refs('por-una-intencion') };
    });
    expect(r).toEqual({
      despedida: ['Salmo 118 (117), 24', 'Salmo 23 (22), 1', 'Salmo 37 (36), 5', 'Salmo 62 (61), 2', 'Salmo 23 (22), 4', 'Salmo 136 (135), 1', 'Salmo 4, 9'],
      orar: 'Salmo 119 (118), 105', asuncion: ['Sal 45 (44), 10'], espiritu: ['Sal 104 (103), 24', 'Sal 111 (110), 10'], intencion: ['Sal 23 (22), 4'],
    });
  });

  test('frase del día: cambia cada día y la de las velas solo sale si hoy hay velas', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    const r = await page.evaluate(() => {
      const i = CAP_BIENVENIDAS.findIndex(f => f.startsWith('★')), real = capDiaDelAno;
      window.capDiaDelAno = () => i; const sin = capFraseDelDia(false), con = capFraseDelDia(true);
      window.capDiaDelAno = () => i + 1; const otra = capFraseDelDia(false);
      window.capDiaDelAno = real;
      return { sin, con, otra, siguiente: CAP_BIENVENIDAS[i + 1], n: CAP_BIENVENIDAS.length, vengas: CAP_BIENVENIDAS.includes('Vengas como vengas, Él te espera.') && !CAP_BIENVENIDAS.some(f => /siempre está encendida/.test(f)), alguna16: CAP_BIENVENIDAS.some(f => /Alguna también es por ti/.test(f)) };
    });
    expect(r.con).toBe('Hoy ya hay velas encendidas en la capilla.');
    expect(r.sin).not.toMatch(/velas/); expect(r.sin).not.toBe(r.siguiente);   // sin velas, nunca se dice que las hay, ni se adelanta la de mañana
    expect(r.otra).not.toBe(r.con);
    expect(r.n).toBe(29);
    expect(r.vengas).toBe(true);
    expect(r.alguna16).toBe(false);     // la 16 espera la revisión de Juan
  });

  for (const [velas, autor, dice] of [[3, 'María', 'Junto a la de 2 personas más, por lo que pide María.'], [2, 'María', 'Junto a la de 1 persona más, por lo que pide María.'],
    [1, 'María', 'Es la primera vela por lo que pide María.'], [1, null, 'Es la primera vela por esta petición.']]) {
    test(`Acompaña ahora: la vela cierra diciendo la verdad (${velas} velas, ${autor || 'sin nombre'})`, async ({ page }) => {
      const recibido = await servidor(page, {
        'GET /api/capilla': { estado: 200, datos: CAPILLA({ acompanar: { id: 5, texto: 'Por mi padre, que está ingresado', autor, velas: velas - 1 } }) },
        'POST /api/peticiones/5/vela': { estado: 200, datos: { velas, vela_hoy: true } },
      });
      await entrarEnCapilla(page);
      const sec = page.getByRole('region', { name: 'Acompaña ahora' });
      await expect(sec).toContainText(`Por lo que pide ${autor || 'alguien de la familia'}`);
      await expect(sec).toContainText('Por mi padre, que está ingresado');
      await sec.getByRole('button', { name: 'Encender una vela' }).click();
      await expect(page.locator('#capT')).toHaveText('Tu vela está encendida');
      await expect(page.locator('.cap-cierre-extra')).toHaveText(dice);
      expect(recibido.filter(x => x.clave === 'POST /api/peticiones/5/vela')).toHaveLength(1);
      await page.getByRole('button', { name: 'Volver a la capilla' }).click();
      await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();
    });
  }

  test('Acompaña ahora: no aparece si no hay a quién acompañar, y si falla la vela lo dice sin cerrar', async ({ page }) => {
    let datos = CAPILLA();
    await servidor(page, { 'GET /api/capilla': () => ({ estado: 200, datos }), 'POST /api/peticiones/5/vela': { estado: 500, datos: {} } });
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-puerta').first()).toBeVisible(); await page.waitForTimeout(300);
    await expect(page.locator('.cap-acompana')).toHaveCount(0);
    datos = CAPILLA({ acompanar: { id: 5, texto: 'Por mi padre', autor: 'María', velas: 0 } });
    await page.getByRole('button', { name: /^Peticiones/ }).click(); await page.goBack();
    await page.getByRole('button', { name: 'Encender una vela' }).click();
    await expect(page.locator('#capilla')).toContainText('No se ha podido encender la vela. Inténtalo de nuevo.');
    await expect(page.locator('.cap-cierre')).toHaveCount(0);
  });

  test('pedir oración: con intenciones de la familia ofrece «Un rato por todos» y «Volver a la capilla»', async ({ page }) => {
    await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 30 } },
      'GET /api/rato': { estado: 200, datos: { intenciones: [{ id: 1, texto: 'Por Luis', autor: 'Luis', mia: false }] } } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Pedir oración' }).click();
    await page.locator('#capTexto').fill('Por mi madre'); await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.click('#capEnviar');
    await expect(page.locator('#capT')).toHaveText('Ya no lo llevas solo');
    await expect(page.locator('#capT')).toBeFocused();
    await expect(page.locator('#capilla')).toContainText('Se lo has confiado a toda la familia. Descansa: está en buenas manos.');
    await expect(page.locator('#capilla')).toContainText('¿Te quedas un momento? Reza tú también por lo que pide la familia.');
    await expect(page.getByRole('button', { name: 'Un rato por todos' })).toHaveClass(/primary/);
    await page.getByRole('button', { name: 'Volver a la capilla' }).click();
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();
    await page.goBack(); await expect(page.locator('#home')).toBeVisible();   // el formulario enviado no vuelve
  });

  const RATO = [{ id: 1, texto: 'Por mi tío Pedro', autor: 'Luis', mia: false }, { id: 2, texto: 'Por un examen', autor: null, mia: false },
    { id: 3, texto: 'Por mi madre', autor: 'Ana', mia: true }];
  test('Un rato por todos: de una en una, lo tuyo al final, Padre nuestro y vela solo por lo de los demás', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ rato: 3 }) },
      'GET /api/rato': { estado: 200, datos: { intenciones: RATO } }, 'POST /api/rato/velas': { estado: 200, datos: { encendidas: 2 } } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Un rato por todos' }).click();
    await expect(page.locator('#capT')).toHaveText('Un rato por todos');
    await expect(page.locator('#capRatoP')).toHaveText('En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.'); await expect(page.locator('#capRatoP')).toBeFocused();
    await expect(page.locator('.cap-rato')).toContainText('Vamos a rezar por 2 intenciones de la familia, y al final por la tuya.');
    await expect(page.locator('.cap-rato')).toContainText('Puedes parar cuando quieras.');
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Empezar', exact: true }).click();
    await expect(page.locator('.cap-rato-paso')).toHaveText('1 de 2');   // cuenta lo de los demás; lo tuyo va aparte
    await expect(page.locator('.cap-rato-quien')).toHaveText('Por lo que pide Luis');
    await expect(page.locator('.cap-rato-quien')).toBeFocused();
    await expect(page.locator('.cap-rato-texto')).toHaveText('Por mi tío Pedro'); await expect(page.locator('.cap-rato')).toContainText('Reza un momento en silencio.');
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Amén · Siguiente' }).click();
    await expect(page.locator('.cap-rato-quien')).toHaveText('Por lo que pide alguien de la familia');
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Amén · Siguiente' }).click();
    await expect(page.locator('.cap-rato-paso')).toHaveText('Lo tuyo');
    await expect(page.locator('.cap-rato-quien')).toHaveText('Lo pones en manos de Dios'); await expect(page.locator('.cap-rato')).toContainText('Déjalo aquí un momento. No lo llevas solo.');
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Amén · Siguiente' }).click();
    await expect(page.locator('.cap-rato-paso')).toHaveText('Para terminar');
    await expect(page.locator('.cap-rato-quien')).toHaveText('Por todas estas intenciones de la familia');
    await expect(page.locator('.cap-rato-oracion')).toHaveText(/^Padre nuestro, que estás en el cielo.*líbranos del mal\. Amén\.$/);
    await expect(page.locator('.cap-rato')).toContainText('Si enciendes una vela, quienes lo pidieron verán tu nombre y sabrán que los acompañas.');
    const cVela = await page.locator('#capVelaTodas').boundingBox(), cAmen = await page.locator('#capAmenFin').boundingBox();
    expect(cAmen.y - cVela.y - cVela.height).toBeGreaterThanOrEqual(24);   // la vela, antes del Amén y separada
    await expect(page.locator('#capilla h1')).toHaveCount(1);
    await page.getByRole('button', { name: 'Encender una vela por todas' }).click();
    await expect(page.locator('#capT')).toHaveText('Tu vela está encendida');
    await expect(page.locator('#capilla')).toContainText('Por todas las intenciones que has rezado.');
    expect(cuerpos(recibido, 'POST /api/rato/velas')).toEqual([{ ids: [1, 2] }]);
    await page.getByRole('button', { name: 'Volver a la capilla' }).click();
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();
  });

  test('Un rato por todos: se puede salir cuando quieras, y terminar sin encender nada', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/rato': { estado: 200, datos: { intenciones: RATO } } });
    await entrarEnCapilla(page);
    await page.evaluate(() => capIr('rato'));
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible(); await expect(page.locator('.cap-rato-amedias')).toHaveCount(0);   // no había empezado
    await page.evaluate(() => capIr('rato'));
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Empezar', exact: true }).click();
    for (let i = 0; i < 3; i++) { await page.waitForTimeout(450); await page.getByRole('button', { name: 'Amén · Siguiente' }).click(); }
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Amén · Volver a la capilla' }).click();
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible(); await expect(page.locator('.cap-rato-amedias')).toHaveCount(0);   // ha terminado
    expect(recibido.filter(x => x.clave === 'POST /api/rato/velas')).toHaveLength(0);   // rezar no deja rastro
  });

  test('rezar sin distracciones: el rato quita la barra, «Salir» sigue a la vista y la pantalla no se apaga (T104)', async ({ page }) => {
    await luzFalsa(page);
    let r = { estado: 200, datos: { intenciones: [{ id: 1, texto: 'Que todo vaya bien. '.repeat(24).trim(), autor: 'Luis', mia: false }, RATO[1]] } };
    await servidor(page, { 'GET /api/rato': () => r });
    await entrarEnCapilla(page);
    const barra = page.locator('#bar'), salir = page.getByRole('button', { name: 'Salir' }), linea = page.locator('.cap-rato-amedias');
    await expect(barra).toBeVisible();
    await page.evaluate(() => capIr('rato'));
    await expect(page.locator('.cap-rato')).toContainText('Vamos a rezar por 2 intenciones de la familia. Lo que tú traes también cabe aquí.');
    await expect(barra).toBeHidden(); await expect(page.getByRole('button', { name: 'Volver', exact: true })).toHaveCount(0);
    await expect.poll(() => encendidas(page)).toBe(1); await otraApp(page); await expect.poll(() => encendidas(page)).toBe(1);
    await expect(page.locator('#capRatoEmpezar')).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(450); await page.click('#capRatoEmpezar');
    // Una petición larga: el botón va detrás del texto, y al bajar «Salir» no se va
    const amen = page.locator('#capAmen'), sigue = page.locator('.cap-rato-sigue'); await expect(amen).not.toBeInViewport(); await expect(sigue).toBeVisible();
    await sigue.click(); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);   // al tocar la flecha, baja
    await amen.scrollIntoViewIfNeeded(); await expect(sigue).toBeHidden(); await expect(salir).toBeInViewport({ ratio: 1 });
    expect((await salir.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.waitForTimeout(450); await amen.click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0); await expect(amen).toBeInViewport({ ratio: 1 });   // la siguiente empieza arriba
    await salir.click();
    await expect(linea).toHaveText('Lo que has rezado ya está en manos de Dios.'); await expect(barra).toBeVisible();
    await expect.poll(() => encendidas(page)).toBe(0); await otraApp(page); await page.waitForTimeout(200); expect(await encendidas(page)).toBe(0);
    await page.evaluate(() => capIr('peticiones')); await page.goBack(); await expect(page.locator('.cap-puerta').first()).toBeVisible(); await expect(linea).toHaveCount(0);   // se dice una vez
    for (const otra of [{ estado: 200, datos: { intenciones: [] } }, { estado: 500, datos: {} }, 'cortar']) {   // sin nada que rezar, la barra sigue
      r = otra; await page.evaluate(() => capIr('rato')); await expect(page.locator('.cap-rato .btn')).toBeVisible(); await expect(barra).toBeVisible(); expect(await encendidas(page)).toBe(0);
      await page.goBack(); await expect(page.locator('.cap-puerta').first()).toBeVisible();
    }
  });

  test('al empezar a rezar se calla la lectura en voz alta, y no vuelve sola (T104, Versiono)', async ({ page }) => {
    await page.addInitScript(() => { window.dicho = 0; window.SpeechSynthesisUtterance = function (t) { this.text = t; };   // como el navegador: al cortar, avisa de que se ha interrumpido
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, pending: false, getVoices: () => [], pause() {}, resume() {},
        speak(u) { window.dicho++; this.speaking = true; this.u = u; u.onstart && u.onstart(); }, cancel() { const u = this.u; this.speaking = false; this.u = null; if (u) setTimeout(() => u.onerror && u.onerror({ error: 'interrupted' })); } } }); });
    await servidor(page, { 'GET /api/rato': { estado: 200, datos: { intenciones: RATO } } });
    await entrarEnCapilla(page);
    await page.evaluate(() => startReading()); await expect.poll(() => page.evaluate(() => window.dicho)).toBe(1);
    await page.evaluate(() => capIr('rato')); await expect(page.locator('#capRatoEmpezar')).toBeVisible();
    await page.waitForTimeout(700); expect(await page.evaluate(() => [window.dicho, audio.state, speechSynthesis.speaking])).toEqual([1, 'idle', false]);
  });

  test('«Salir»: 44 px también con la letra pequeña, y dos toques seguidos no retroceden dos pantallas (T104, Versiono)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pl-fs', '16'));
    await servidor(page, { 'GET /api/rato': { estado: 200, datos: { intenciones: RATO } } });
    await entrarEnCapilla(page);
    await page.evaluate(() => capIr('rato')); const salir = page.getByRole('button', { name: 'Salir' });
    expect(await page.evaluate(() => +getComputedStyle(document.documentElement).getPropertyValue('--fsk'))).toBeLessThan(1);
    expect((await salir.boundingBox()).height).toBeGreaterThanOrEqual(43.9);
    await page.evaluate(() => { const b = document.querySelector('.cap-salir button'); b.click(); b.click(); });
    await page.waitForTimeout(400); await expect(page.locator('.cap-puerta').first()).toBeVisible();
  });

  test('el rato, desde «Ya no lo llevas solo»: «Salir» y «atrás» llevan a la entrada (T104)', async ({ page }) => {
    await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 30 } }, 'GET /api/rato': { estado: 200, datos: { intenciones: RATO } } });
    await entrarEnCapilla(page);
    for (const irse of [() => page.goBack(), () => page.getByRole('button', { name: 'Salir' }).click()]) {
      await page.evaluate(() => { capIr('peticiones'); capIr('grupos'); capCierre('pedir', '', { rato: 2 }); });
      await page.click('#capRato'); await page.waitForTimeout(450); await page.click('#capRatoEmpezar');
      await irse();
      await expect(page.locator('.cap-puerta').first()).toBeVisible(); await expect(page.locator('.cap-rato-amedias')).toHaveText('Lo que has rezado ya está en manos de Dios.');
      expect(await page.evaluate(() => [capNav.pantalla, capNav.n, history.state.n])).toEqual(['portada', 0, 0]);
    }
    await page.goBack(); await expect(page.locator('#home')).toBeVisible();
  });

  test('el rato con una sola intención, o solo con lo mío: las frases son verdad (T104)', async ({ page }) => {
    let lista = [RATO[0]];
    await servidor(page, { 'GET /api/rato': () => ({ estado: 200, datos: { intenciones: lista } }) });
    await entrarEnCapilla(page);
    const rato = page.locator('.cap-rato'), alFinal = async () => { await page.waitForTimeout(450); await page.click('#capRatoEmpezar'); for (const _ of lista) { await page.waitForTimeout(450); await page.click('#capAmen'); } await expect(page.locator('.cap-rato-oracion')).toBeVisible(); };
    await page.evaluate(() => capIr('rato')); await expect(rato).toContainText('por 1 intención de la familia. Lo que tú traes también cabe aquí.');
    await alFinal(); await expect(page.locator('#capRatoP')).toHaveText('Por esta intención, y por lo que tú traes');
    await expect(rato).toContainText('quien lo pidió verá tu nombre y sabrá que le acompañas.'); await expect(page.locator('#capVelaTodas')).toHaveText('Encender una vela');
    await page.goBack(); lista = [RATO[2], { ...RATO[2], id: 9 }];
    await page.evaluate(() => capIr('rato')); await expect(rato).toContainText('Vamos a poner lo tuyo en manos de Dios.');
    await alFinal(); await expect(page.locator('#capRatoP')).toHaveText('Por lo que has puesto en manos de Dios');
    await expect(page.locator('#capVelaTodas')).toHaveCount(0); await expect(rato).not.toContainText('vela');
    await page.goBack(); lista = [...RATO, { ...RATO[2], id: 9 }];
    await page.evaluate(() => capIr('rato')); await expect(rato).toContainText('y al final por las tuyas.');
  });

  test('Un rato por todos: vacío y sin conexión, con calma', async ({ page }) => {
    let r = { estado: 200, datos: { intenciones: [] } };
    await servidor(page, { 'GET /api/rato': () => r });
    await entrarEnCapilla(page);
    await page.evaluate(() => capIr('rato'));
    await expect(page.locator('#capilla')).toContainText('Ahora no hay intenciones que rezar. Puedes quedarte en silencio un momento.');
    await expect(page.getByRole('button', { name: 'Volver a la capilla' })).toBeVisible();
    await page.getByRole('button', { name: 'Volver a la capilla' }).click();
    r = 'cortar';
    await page.evaluate(() => capIr('rato'));
    await expect(page.locator('#capilla [role=status]').last()).toContainText('Sin conexión');
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  });

  for (const esquema of ['light', 'dark']) {
    test(`entrada nueva, cierre y rato sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ rato: 3, velas_hoy: 2, acompanar: { id: 5, texto: 'Por mi padre', autor: 'María', velas: 1 } }) },
        'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 2, vela_hoy: true } }, 'GET /api/rato': { estado: 200, datos: { intenciones: RATO } } });
      await entrarEnCapilla(page); await expect(page.locator('.cap-acompana')).toBeVisible(); await auditar(page, 'entrada');
      await page.evaluate(() => capIr('rato')); await expect(page.locator('#capRatoEmpezar')).toBeVisible(); await auditar(page, 'rato: empezar');
      await page.waitForTimeout(450); await page.getByRole('button', { name: 'Empezar', exact: true }).click(); await expect(page.locator('.cap-rato-paso')).toHaveText('1 de 2'); await auditar(page, 'rato');
      for (let i = 0; i < 3; i++) { await page.waitForTimeout(450); await page.getByRole('button', { name: 'Amén · Siguiente' }).click(); }
      await expect(page.locator('.cap-rato-oracion')).toBeVisible(); await auditar(page, 'rato: terminar');
      await page.getByRole('button', { name: 'Salir' }).click();
      await page.getByRole('button', { name: 'Encender una vela' }).click(); await expect(page.locator('.cap-cierre')).toBeVisible(); await auditar(page, 'cierre');
    });
  }

  // ---------- Repaso de pequeños arreglos (21 dic) ----------
  test('repaso: un doble toque en «Amén · Siguiente» no se salta ninguna intención', async ({ page }) => {
    await servidor(page, { 'GET /api/rato': { estado: 200, datos: { intenciones: RATO } } });
    await entrarEnCapilla(page);
    await page.evaluate(() => capIr('rato'));
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Empezar', exact: true }).click();
    await expect(page.locator('.cap-rato-paso')).toHaveText('1 de 2');
    await page.waitForTimeout(450);   // el tiempo de leer la intención
    await page.getByRole('button', { name: 'Amén · Siguiente' }).dblclick();
    await expect(page.locator('.cap-rato-paso')).toHaveText('2 de 2');
    await page.waitForTimeout(500);
    await expect(page.locator('.cap-rato-paso')).toHaveText('2 de 2');
  });

  test('repaso: en el rato, todo lo tuyo sale como «Lo tuyo», sin cuentas que no cuadran', async ({ page }) => {
    await servidor(page, { 'GET /api/rato': { estado: 200, datos: { intenciones: [...RATO, { id: 4, texto: 'Por el trabajo', autor: 'Ana', mia: true }] } } });
    await entrarEnCapilla(page);
    await page.evaluate(() => capIr('rato'));
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Empezar', exact: true }).click();
    await expect(page.locator('.cap-rato-paso')).toHaveText('1 de 2');   // solo cuenta lo de los demás
    for (const esperado of ['2 de 2', 'Lo tuyo', 'Lo tuyo']) {
      await page.waitForTimeout(450); await page.getByRole('button', { name: 'Amén · Siguiente' }).click();
      await expect(page.locator('.cap-rato-paso')).toHaveText(esperado);
    }
  });

  test('repaso: el cierre se lee una vez (el foco va al título, sin una región que lo repita)', async ({ page }) => {
    await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 30 } } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Pedir oración' }).click();
    await page.locator('#capTexto').fill('Por mi madre'); await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.click('#capEnviar');
    await expect(page.locator('#capT')).toBeFocused();
    await expect(page.locator('.cap-cierre')).not.toHaveAttribute('role', /./);
  });

  for (const [estado, datos] of [[404, { error: 'no-existe' }], [400, { error: 'gracias' }]]) {
    test(`repaso: «Acompaña ahora» con una petición que ya no está (${estado}) lo dice y no invita a reintentar`, async ({ page }) => {
      await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ acompanar: { id: 5, texto: 'Por mi padre', autor: 'María', velas: 0 } }) },
        'POST /api/peticiones/5/vela': { estado, datos } });
      await entrarEnCapilla(page);
      await page.getByRole('button', { name: 'Encender una vela' }).click();
      await expect(page.locator('.cap-acompana')).toContainText('Esta petición ya no está entre las peticiones.');
      await expect(page.locator('.cap-acompana')).not.toContainText('Inténtalo de nuevo');
      await expect(page.getByRole('button', { name: 'Encender una vela' })).toHaveCount(0);
    });
  }

  test('repaso: si falla la vela por todas, el aviso sale junto al botón', async ({ page }) => {
    await servidor(page, { 'GET /api/rato': { estado: 200, datos: { intenciones: RATO } }, 'POST /api/rato/velas': { estado: 500, datos: {} } });
    await entrarEnCapilla(page);
    await page.evaluate(() => capIr('rato'));
    await page.waitForTimeout(450); await page.getByRole('button', { name: 'Empezar', exact: true }).click();
    for (let i = 0; i < 3; i++) { await page.waitForTimeout(450); await page.getByRole('button', { name: 'Amén · Siguiente' }).click(); }
    await page.getByRole('button', { name: 'Encender una vela por todas' }).click();
    await expect(page.locator('.cap-rato')).toContainText('No se ha podido encender. Inténtalo de nuevo.');
    await expect(page.locator('#capAmenFin')).toBeInViewport({ ratio: 1 }); await expect(page.locator('.cap-rato-sigue')).toBeHidden();   // el aviso no esconde el Amén
  });

  test('repaso: el día de la frase de las velas, sin velas no se repite la de mañana', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    const r = await page.evaluate(() => {
      const i = CAP_BIENVENIDAS.findIndex(f => f.startsWith('★')), real = capDiaDelAno;
      window.capDiaDelAno = () => i; const hoy = capFraseDelDia(false);
      window.capDiaDelAno = () => i + 1; const manana = capFraseDelDia(false);
      window.capDiaDelAno = () => i - 1; const ayer = capFraseDelDia(false);
      window.capDiaDelAno = real; return { hoy, manana, ayer };
    });
    expect(r.hoy).not.toBe(r.manana); expect(r.hoy).not.toBe(r.ayer); expect(r.hoy).not.toMatch(/★|velas/);
  });

  test('repaso: con la letra al máximo a 360 px, ninguna palabra de los tres botones se parte ni se sale', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await servidor(page);
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-traes')).toBeVisible();
    // Los botones son como los de «Orar»: el nombre puede ir en dos líneas, pero cada palabra entera y dentro del botón.
    const tiles = page.locator('.cap-traes .cap-tile');
    await expect(tiles).toHaveCount(3);
    for (const b of await tiles.all()) {
      const r = await b.evaluate(el => {
        const x = el.querySelector('.cap-tile-x'), t = x.firstChild, partidas = [];
        let i = 0;
        for (const w of t.textContent.split(' ')) {
          const rg = document.createRange(); rg.setStart(t, i); rg.setEnd(t, i + w.length); i += w.length + 1;
          if (new Set([...rg.getClientRects()].map(q => Math.round(q.top))).size > 1) partidas.push(w);
        }
        return { partidas, sale: x.scrollWidth > x.clientWidth + 1 || el.scrollWidth > el.clientWidth + 1 };
      });
      expect(r.partidas).toEqual([]);
      expect(r.sale).toBe(false);
    }
  });

  test('repaso: con el móvil en modo oscuro («Automático»), la foto lleva el velo oscuro', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await servidor(page);
    await entrarEnCapilla(page);
    expect(await page.locator('.cap-foto').evaluate(e => getComputedStyle(e, '::after').backgroundImage)).toContain('rgba(13, 8, 5');
  });

  test('repaso: una lista que llega tarde no toca la pantalla a la que ya has vuelto', async ({ page }) => {
    await servidor(page);
    await page.route('**/api/peticiones?**', async r => { await new Promise(x => setTimeout(x, 900)); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(LISTA) }); });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: /^Peticiones/ }).click();
    await page.goBack(); await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();
    await page.waitForTimeout(1300);
    expect(await page.evaluate(() => ({ p: history.state && history.state.pantalla, orden: !!(history.state && history.state.datos && history.state.datos.orden) }))).toEqual({ p: undefined, orden: false });
  });

  // ---------- Revisión final de la parte 2b ----------
  test('revisión 2b: tras la vela de «Acompaña ahora», «atrás» no vuelve a mostrar el cierre', async ({ page }) => {
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: CAPILLA({ acompanar: { id: 5, texto: 'Por mi padre', autor: 'María', velas: 0 } }) },
      'POST /api/peticiones/5/vela': { estado: 200, datos: { velas: 1, vela_hoy: true } } });
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Encender una vela' }).click();
    await page.getByRole('button', { name: 'Volver a la capilla' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'La capilla' })).toBeFocused();
    await page.getByRole('button', { name: /^Peticiones/ }).click(); await expect(page.locator('.cap-tarjeta').first()).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();
    await expect(page.locator('.cap-cierre')).toHaveCount(0);
  });

  test('revisión 2b: el cierre de pedir sale enseguida aunque tarde el rato, y solo ofrece rezar si otros piden', async ({ page }) => {
    let intenciones = [{ id: 30, texto: 'Por mi madre', autor: 'Ana', mia: true }];
    await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 30 } } });
    await page.route('**/api/rato', async r => { await new Promise(x => setTimeout(x, 1500)); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ intenciones }) }); });
    await entrarEnCapilla(page);
    const pedir = async () => {
      await page.getByRole('button', { name: 'Pedir oración' }).click();
      await page.locator('#capTexto').fill('Por mi madre'); await page.getByRole('button', { name: 'Siguiente' }).click();
      await page.click('#capEnviar');
      await expect(page.locator('#capT')).toHaveText('Ya no lo llevas solo', { timeout: 800 });   // sin esperar al rato
    };
    await pedir();
    await page.waitForTimeout(1900);
    await expect(page.getByRole('button', { name: 'Un rato por todos' })).toHaveCount(0);   // solo lo mío: no se promete «lo que pide la familia»
    await expect(page.locator('#capilla')).not.toContainText('¿Te quedas un momento?');
    await expect(page.getByRole('button', { name: 'Volver a la capilla' })).toHaveClass(/primary/);
    await page.getByRole('button', { name: 'Volver a la capilla' }).click();
    intenciones = [{ id: 1, texto: 'Por Luis', autor: 'Luis', mia: false }, ...intenciones];
    await pedir();
    await expect(page.getByRole('button', { name: 'Un rato por todos' })).toBeVisible({ timeout: 3000 });
    await expect(page.locator('#capilla')).toContainText('¿Te quedas un momento? Reza tú también por lo que pide la familia.');
  });

  test('revisión 2b: sin conexión, quien ya es de La capilla ve la lámpara, la frase y los botones, con el aviso', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': 'cortar', 'GET /api/capilla': 'cortar' });
    await entrarEnCapilla(page);
    await expect(page.locator('.cap-umbral .cap-lampara')).toBeVisible();
    await expect(page.locator('.cap-frase-dia')).not.toBeEmpty();
    await expect(page.getByRole('button', { name: 'Pedir oración' })).toBeVisible();
    await expect(page.locator('#capilla')).toContainText('Sin conexión. Lo verás al volver a tener red.');
    await expect(page.locator('.cap-acompana, .cap-rato-inv')).toHaveCount(0);
  });

  test('T43: si falla el servidor no se dice «Sin conexión», tampoco a quien aún no es de La capilla', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 503, datos: {} } });
    await abrir(page); await page.evaluate(() => abrirCapilla());
    await expect(page.locator('#capilla [role=status]')).toHaveText('La capilla no responde ahora. No es tu conexión: inténtalo en un rato. «A solas con Él» funciona igual.');
    await expect(page.locator('#capilla')).not.toContainText('Sin conexión');
  });

  test('revisión 2b: si el servidor falla, la entrada lo dice y deja reintentar', async ({ page }) => {
    let r = { estado: 500, datos: {} };
    await servidor(page, { 'GET /api/capilla': () => r });
    await entrarEnCapilla(page);
    await expect(page.locator('#capilla')).toContainText('La capilla no responde ahora. No es tu conexión: inténtalo en un rato.');
    r = { estado: 200, datos: CAPILLA({ velas_hoy: 2 }) };
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.locator('.cap-velas-hoy')).toBeVisible();
    await expect(page.locator('#capilla')).not.toContainText('no responde ahora');
  });

  test('revisión 2b: el texto que escribes se ve normal en el paso 2 de pedir (no como una cita de despedida)', async ({ page }) => {
    await servidor(page);
    await entrarEnCapilla(page);
    await page.getByRole('button', { name: 'Pedir oración' }).click();
    await page.locator('#capTexto').fill('Por mi madre'); await page.getByRole('button', { name: 'Siguiente' }).click();
    const est = await page.locator('.cap-cita').evaluate(e => getComputedStyle(e).fontStyle);
    expect(est).toBe('normal');
  });

  test('revisión: si los números tardan en llegar, las puertas no saltan por encima de «Pedir oración»', async ({ page }) => {
    await servidor(page);
    await page.route('**/api/capilla', async r => { await new Promise(x => setTimeout(x, 900)); r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify(CAPILLA({ velas_hoy: 3, presentes: { nombres: ['Luis'], mas: 0 }, numeros: NUMEROS(2, 0, 0, 0, 1) })) }); });
    await entrarEnCapilla(page);
    const y = async sel => (await page.locator(sel).first().boundingBox()).y;
    const antes = await y('.cap-traes .cap-tiles');
    await expect(page.locator('.cap-puerta .num-nov').first()).toHaveText('2');
    await expect(page.locator('.cap-abrazo')).toBeVisible();
    expect(await y('.cap-traes .cap-tiles')).toBe(antes);   // lo principal no se mueve
  });

});

test.describe('La capilla · avisos al móvil', () => {
  const ANA = { nombre: 'Ana', estado: 'aprobado', es_admin: false };
  const CLAVE = Buffer.alloc(65, 4).toString('base64url');
  async function servidor(page, extra = {}) {
    const recibido = [];
    const rutas = {
      'GET /api/yo': { estado: 200, datos: ANA },
      'GET /api/peticiones': { estado: 200, datos: [] },
      'GET /api/capilla': { estado: 200, datos: { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } } },
      'POST /api/capilla/vista': { estado: 204 },
      'GET /api/familia': { estado: 200, datos: [] },
      'GET /api/grupos': { estado: 200, datos: [] },
      'GET /api/avisos/clave': { estado: 200, datos: { clave: CLAVE } },
      'POST /api/avisos/suscripcion': { estado: 204 },
      'DELETE /api/avisos/suscripcion': { estado: 204 },
      'GET /api/avisos/preferencia': { estado: 200, datos: { avisos: 'todo' } },
      'PUT /api/avisos/preferencia': { estado: 204 },
      'POST /api/avisos/prueba': { estado: 204 },
      ...extra,
    };
    await page.route('**/api/**', async r => {
      const url = new URL(r.request().url()), clave = r.request().method() + ' ' + url.pathname;
      recibido.push({ clave, cuerpo: r.request().postData() });
      let resp = rutas[clave];
      if (typeof resp === 'function') resp = resp(r.request());
      if (!resp) resp = { estado: 404, datos: { error: 'no-existe' } };
      return r.fulfill({ status: resp.estado, contentType: 'application/json', body: resp.datos === undefined ? '' : JSON.stringify(resp.datos) });
    });
    return recibido;
  }
  // Un móvil simulado: permiso de avisos, suscripción y número en el icono.
  async function movil(page, { permiso = 'default', suscrito = false, responde = 'granted', soporta = true } = {}) {
    await page.addInitScript(({ permiso, suscrito, responde, soporta }) => {
      window.__m = { pedidos: 0, badge: null, desuscrito: false, oyentes: {} };
      if (!soporta) { delete window.PushManager; return; }
      let p = permiso;
      const nueva = () => ({ endpoint: 'https://push.ejemplo.es/abc', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'P256', auth: 'AUTH' } }; },
        unsubscribe() { sub = null; window.__m.desuscrito = true; return Promise.resolve(true); } });
      let sub = suscrito ? nueva() : null;
      window.Notification = function () {};
      Object.defineProperty(window.Notification, 'permission', { get: () => p });
      window.Notification.requestPermission = () => { window.__m.pedidos++; p = responde; return Promise.resolve(p); };
      window.PushManager = function () {};
      const reg = { pushManager: { getSubscription: () => Promise.resolve(sub),
        subscribe: op => { window.__m.clave = op.applicationServerKey && op.applicationServerKey.length; sub = nueva(); return Promise.resolve(sub); } } };
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
        ready: Promise.resolve(reg), register: () => Promise.resolve(reg),
        addEventListener: (t, f) => { window.__m.oyentes[t] = f; } } });
      navigator.setAppBadge = n => { window.__m.badge = n; return Promise.resolve(); };
      navigator.clearAppBadge = () => { window.__m.badge = 0; return Promise.resolve(); };
    }, { permiso, suscrito, responde, soporta });
  }
  const recordar = (page, estado = 'miembro') => page.addInitScript(e => { localStorage.setItem('pl-capilla-estado', e); localStorage.setItem('pl-capilla-bienvenida', '1'); }, estado);
  const entrar = async (page, ruta = '/') => { await abrir(page, { ruta }); await page.click('#navCapilla'); await expect(page.locator('#capilla')).toBeVisible(); };
  const abrirAvisos = async page => {
    await abrir(page); await page.click('#moreBtn'); await page.click('#perfilBtn');
    await page.getByRole('button', { name: /^Avisos/ }).click();
    await expect(page.locator('#avisos')).toBeVisible();
  };
  const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const auditar = async (page, donde) => {
    await page.waitForTimeout(400); await page.evaluate(AXE);
    const fallos = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }))
      .violations.map(v => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    expect(fallos, donde).toEqual([]);
  };

  test('nunca se pide el permiso al abrir; a quien ya estaba dentro se le ofrece una vez en La capilla', async ({ page }) => {
    await servidor(page); await movil(page); await recordar(page);
    await entrar(page);
    await expect(page.locator('.cap-avisos-oferta')).toContainText('¿Te avisamos de lo que pasa en La capilla?');
    expect(await page.evaluate(() => window.__m.pedidos)).toBe(0);
    await page.reload(); await page.click('#navCapilla');
    await expect(page.locator('#capMisGrupos')).toBeVisible();
    await expect(page.locator('.cap-avisos-oferta')).toHaveCount(0);
    expect(await page.evaluate(() => window.__m.pedidos)).toBe(0);
  });

  test('«Más» y La capilla dicen si los avisos están activados en este móvil', async ({ page }) => {
    await servidor(page); await movil(page, { permiso: 'granted', suscrito: true }); await recordar(page);
    await abrir(page); await page.click('#moreBtn'); await page.click('#perfilBtn');
    await expect(page.locator('#abrirAvisos')).toContainText('Activados en este móvil');
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.click('#navCapilla');
    await page.getByRole('button', { name: 'Avisos', exact: true }).click();
    await expect(page.locator('#avisos')).toContainText('Activados en este móvil');
  });

  test('«Más» dice cuando los avisos están apagados', async ({ page }) => {
    await servidor(page); await movil(page); await recordar(page);
    await abrir(page); await page.click('#moreBtn'); await page.click('#perfilBtn');
    await expect(page.locator('#abrirAvisos')).toContainText('Apagados en este móvil');
  });

  test('quien aún espera no ve las opciones que todavía no le afectan', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: { nombre: 'Ana', estado: 'pendiente', es_admin: false } } });
    await movil(page, { permiso: 'granted', suscrito: true }); await recordar(page, 'pendiente');
    await abrirAvisos(page);
    await expect(page.locator('#avisos')).toContainText('Activados en este móvil');
    await expect(page.getByRole('radio')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Enviarme un aviso de prueba' })).toBeVisible();
  });

  test('en la espera se ofrecen los avisos; «Sí, avisadme» pide el permiso y guarda este móvil', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/yo': { estado: 200, datos: { nombre: 'Ana', estado: 'pendiente', es_admin: false } } });
    await movil(page); await recordar(page, 'pendiente');
    await entrar(page);
    const oferta = page.locator('.cap-avisos-oferta');
    await expect(oferta).toContainText('¿Te avisamos cuando Juan te dé paso?');
    // La oferta va antes de «Comprobar ahora», para que se vea sin bajar
    expect(await page.evaluate(() => !!(document.querySelector('.cap-avisos-oferta').compareDocumentPosition(document.querySelector('#capComprobar')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await oferta.getByRole('button', { name: 'Sí, avisadme' }).click();
    await expect(oferta).toContainText('Listo: te avisaremos en este móvil.');
    await expect(page.locator('#capilla [role=status]')).toHaveText('Juan revisará tu solicitud. Te avisaremos en este móvil cuando te dé paso.');
    expect(await page.evaluate(() => window.__m.pedidos)).toBe(1);
    expect(await page.evaluate(() => window.__m.clave)).toBe(65);
    const s = recibido.find(x => x.clave === 'POST /api/avisos/suscripcion');
    expect(JSON.parse(s.cuerpo)).toEqual({ endpoint: 'https://push.ejemplo.es/abc', keys: { p256dh: 'P256', auth: 'AUTH' } });
  });

  test('«Ahora no» no pide nada y la tarjeta no vuelve a la espera', async ({ page }) => {
    await servidor(page, { 'GET /api/yo': { estado: 200, datos: { nombre: 'Ana', estado: 'pendiente', es_admin: false } } });
    await movil(page); await recordar(page, 'pendiente');
    await entrar(page);
    await page.locator('.cap-avisos-oferta').getByRole('button', { name: 'Ahora no' }).click();
    await expect(page.locator('.cap-avisos-oferta')).toHaveCount(0);
    await page.reload(); await page.click('#navCapilla');
    await expect(page.locator('#capilla')).toContainText('Juan revisará tu solicitud');
    await expect(page.locator('.cap-avisos-oferta')).toHaveCount(0);
    expect(await page.evaluate(() => window.__m.pedidos)).toBe(0);
  });

  test('tras la primera petición se ofrecen una sola vez', async ({ page }) => {
    await servidor(page, { 'POST /api/peticiones': { estado: 201, datos: { id: 30 } } });
    await movil(page); await recordar(page);
    await entrar(page);
    const pedir = async () => {
      await page.getByRole('button', { name: 'Pedir oración' }).first().click();
      await page.fill('#capTexto', 'Por mi madre'); await page.click('#capSeguir');
      await page.click('#capEnviar');
      await expect(page.locator('#capT')).toHaveText('Ya no lo llevas solo');
    };
    await pedir();
    await expect(page.locator('.cap-avisos-oferta')).toContainText('¿Quieres saber cuándo rezan por ti?');
    await page.locator('.cap-avisos-oferta').getByRole('button', { name: 'Ahora no' }).click();
    await page.click('#capVolverCapilla');
    await pedir();
    await expect(page.locator('.cap-avisos-oferta')).toHaveCount(0);
  });

  test('«Más» → «Avisos»: activar, elegir, probar y desactivar', async ({ page }) => {
    const recibido = await servidor(page); await movil(page); await recordar(page);
    await abrirAvisos(page);
    await expect(page.locator('#avisos')).toContainText('Los avisos están apagados en este móvil');
    await page.getByRole('button', { name: 'Activar los avisos' }).click();
    await expect(page.locator('#avisos')).toContainText('Activados en este móvil');
    await expect(page.getByRole('radio', { name: /Todo lo de la familia/ })).toBeChecked();
    await expect(page.locator('#avisos')).toContainText('De 22:00 a 8:00 no suena nada');
    await page.getByRole('radio', { name: /Solo lo que me piden a mí/ }).check();
    await expect(page.locator('#avisosEstado')).toHaveText('Guardado. Vale para todos tus móviles.');
    expect(JSON.parse(recibido.find(x => x.clave === 'PUT /api/avisos/preferencia').cuerpo)).toEqual({ avisos: 'mio' });
    await page.getByRole('button', { name: 'Enviarme un aviso de prueba' }).click();
    await expect(page.locator('#avisosEstado')).toContainText('Te hemos enviado un aviso de prueba');
    expect(recibido.some(x => x.clave === 'POST /api/avisos/prueba')).toBe(true);
    await page.getByRole('button', { name: 'Desactivar en este móvil' }).click();
    await expect(page.locator('#avisos')).toContainText('Los avisos están apagados en este móvil');
    expect(await page.evaluate(() => window.__m.desuscrito)).toBe(true);
    expect(JSON.parse(recibido.find(x => x.clave === 'DELETE /api/avisos/suscripcion').cuerpo)).toEqual({ endpoint: 'https://push.ejemplo.es/abc' });
  });

  test('si el móvil los bloqueó, se explica cómo activarlos en los ajustes, sin volver a pedir', async ({ page }) => {
    await servidor(page); await movil(page, { permiso: 'denied' }); await recordar(page);
    await abrirAvisos(page);
    await expect(page.locator('#avisos')).toContainText('Este móvil tiene los avisos bloqueados');
    await expect(page.getByRole('button', { name: 'Activar los avisos' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Ya los he activado' }).click();
    expect(await page.evaluate(() => window.__m.pedidos)).toBe(0);
  });

  test('si el móvil no puede recibir avisos, se dice sin más', async ({ page }) => {
    await servidor(page); await movil(page, { soporta: false }); await recordar(page);
    await abrirAvisos(page);
    await expect(page.locator('#avisos')).toContainText('Este móvil no puede recibir avisos de la app');
  });

  test('al abrir desde un aviso, la app va a su sitio', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: { id: 5, estado: 'pide', texto: 'Por mi padre', respuesta: null, autor: 'María', mia: false, para: { todos: true }, velas: 0, vela_hoy: false, quienes: [], creada_en: '2026-12-13T08:00:00Z', gracias_en: null } } });
    await movil(page); await recordar(page);
    await abrir(page, { ruta: '/?aviso=detalle%3A5', esperar: false });   // La capilla tapa la portada
    await expect(page.locator('#capilla')).toBeVisible();
    await expect(page.locator('#capT')).toHaveText('María pide oración');
    expect(recibido.some(x => x.clave === 'GET /api/peticiones/5')).toBe(true);
    expect(new URL(page.url()).search).toBe('');
    // Con la app ya abierta, el aviso llega como mensaje del service worker
    // Un aviso antiguo de «Para ti» (ya retirado) abre la entrada de La capilla
    await page.evaluate(() => window.__m.oyentes.message({ data: { tipo: 'aviso', destino: 'para-ti' } }));
    await expect(page.getByRole('button', { name: /^Peticiones/ })).toBeVisible();
    await page.getByRole('button', { name: /^Peticiones/ }).click();
    await page.evaluate(() => window.__m.oyentes.message({ data: { tipo: 'aviso', destino: 'capilla' } }));
    await expect(page.getByRole('button', { name: /^Gracias/ })).toBeVisible();
  });

  test('el número de novedades se pone también en el icono de la app', async ({ page }) => {
    await servidor(page, { 'GET /api/capilla': { estado: 200, datos: { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0,
      numeros: { peticiones: { familia: 1, mias: 1 }, gracias: { familia: 0, mias: 0 }, presentes: 1 } } } });
    await movil(page); await recordar(page);
    await abrir(page);
    await expect.poll(() => page.evaluate(() => window.__m.badge)).toBe(3);
    await page.evaluate(() => capNumero(0));
    expect(await page.evaluate(() => window.__m.badge)).toBe(0);
  });

  for (const esquema of ['light', 'dark']) {
    test(`avisos sin fallos WCAG 2.2 AA en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await servidor(page); await movil(page, { permiso: 'granted', suscrito: true }); await recordar(page);
      await abrirAvisos(page);
      await expect(page.locator('#avisos')).toContainText('Activados en este móvil');
      await auditar(page, 'avisos activados');
    });
  }
});

test.describe('La capilla · avisos en iPhone sin instalar', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1' });
  test('en Safari se explica cómo instalar la app en vez de pedir el permiso', async ({ page }) => {
    await page.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ nombre: 'Ana', estado: 'aprobado', es_admin: false }) }));
    await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); window.Notification = function () {}; window.Notification.requestPermission = () => { window.__pedido = true; }; });
    await abrir(page); await page.click('#moreBtn'); await page.click('#perfilBtn');
    await page.getByRole('button', { name: /^Avisos/ }).click();
    await expect(page.locator('#avisos')).toContainText('Primero, instala La Palabra de hoy');
    expect(await page.evaluate(() => window.__pedido)).toBeUndefined();
  });
});

test.describe('Tarea mensual: qué PDF busca', () => {
  // vigilar-pdf.py decide qué mes buscar. Si el PDF del mes en curso no ha llegado (publicado tarde),
  // lo busca antes que el del mes siguiente. Se prueba sin conectarse (--que-mes) y con una carpeta inventada.
  const { execFileSync } = require('child_process');
  const os = require('os');
  const busca = (hoy, pdfs) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vigilar-'));
    pdfs.forEach(n => fs.writeFileSync(path.join(dir, n), '%PDF'));
    const salida = execFileSync('python3', [path.join(RAIZ, 'scripts', 'vigilar-pdf.py'), '--que-mes'],
      { env: { ...process.env, VIGILAR_HOY: hoy, VIGILAR_CARPETA: dir }, encoding: 'utf8' });
    fs.rmSync(dir, { recursive: true });
    return salida.match(/Mes buscado: (.+?) \(/)[1];
  };
  test('con el mes en curso ya subido, busca el siguiente (también en diciembre)', () => {
    expect(busca('2026-12-22', ['Diciembre_2026.pdf'])).toBe('enero de 2027');
    expect(busca('2027-01-25', ['Enero_2027.pdf', 'Diciembre_2026.pdf'])).toBe('febrero de 2027');
  });
  test('si el mes en curso no ha llegado, lo busca primero', () => {
    expect(busca('2027-02-01', ['Enero_2027.pdf'])).toBe('febrero de 2027');
    expect(busca('2027-01-01', ['Diciembre_2026.pdf'])).toBe('enero de 2027');
  });
});

test.describe('La capilla · Rosario viviente', () => {
  const ANA = { nombre: 'Ana', estado: 'aprobado', es_admin: false };
  const NUMEROS0 = { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 };
  const CIERRE = new Date(Date.parse('2026-12-14T12:00:00+01:00')).toISOString();
  // La Vista de GET /api/rosarios/:id, como la ve Bea (invitada) salvo lo que se cambie.
  const VISTA = (extra = {}) => ({ id: 7, peticion_id: 5, autor: 'Ana', mio: false, misterios: 5, serie: 'dolorosos', cierre_en: CIERRE,
    abierto: true, completo: false, rezados: [], unidos: { nombres: ['Ana'], mas: 0 }, unido: false, mis: [],
    intenciones: [{ texto: 'Por mi madre, que la operan el jueves', autor: 'Ana', mia: false }], ...extra });
  const UNIDA = (extra = {}) => VISTA({ unido: true, mis: [{ numero: 3, rezado: false, con: [], ya_rezado_por: null }], ...extra });
  async function servidor(page, extra = {}) {
    const recibido = [];
    const rutas = {
      'GET /api/yo': { estado: 200, datos: ANA },
      'GET /api/peticiones': { estado: 200, datos: [] },
      'GET /api/capilla': { estado: 200, datos: { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: NUMEROS0 } },
      'POST /api/capilla/vista': { estado: 204 },
      'GET /api/familia': { estado: 200, datos: [] },
      'GET /api/grupos': { estado: 200, datos: [] },
      'GET /api/rosarios': { estado: 200, datos: [] },
      'GET /api/horas': { estado: 200, datos: [] },
      'GET /api/rosarios/7': { estado: 200, datos: VISTA() },
      ...extra,
    };
    await page.route('**/api/**', async r => {
      const url = new URL(r.request().url()), clave = r.request().method() + ' ' + url.pathname;
      recibido.push({ clave, cuerpo: r.request().postData(), busqueda: url.search });
      let resp = rutas[clave];
      if (typeof resp === 'function') resp = await resp(r.request());
      if (resp === 'cortar') return r.abort('internetdisconnected');
      if (!resp) resp = { estado: 404, datos: { error: 'no-existe' } };
      return r.fulfill({ status: resp.estado, contentType: 'application/json', body: resp.datos === undefined ? '' : JSON.stringify(resp.datos) });
    });
    return recibido;
  }
  const comoMiembro = page => page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
  const abrirRosarioViviente = async page => {
    await comoMiembro(page);
    await abrir(page, { ruta: '/?aviso=rosario%3A7', esperar: false });
    await expect(page.locator('#capilla')).toBeVisible();
  };
  const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const auditar = async (page, donde) => {
    await page.waitForTimeout(400); await page.evaluate(AXE);
    const fallos = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }))
      .violations.map(v => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    expect(fallos, donde).toEqual([]);
  };
  const cap = page => page.locator('#capilla');

  // ---------- Tarea 2 ----------
  test('un aviso rosario:7 abre el Rosario', async ({ page }) => {
    const recibido = await servidor(page);
    await abrirRosarioViviente(page);
    await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible();
    expect(recibido.some(x => x.clave === 'GET /api/rosarios/7')).toBe(true);
  });

  test('invitación: la intención de quien convoca como titular y «Me uno»', async ({ page }) => {
    await servidor(page);
    await abrirRosarioViviente(page);
    await expect(page.locator('#capT')).toHaveText('Por mi madre, que la operan el jueves');
    await expect(cap(page)).toContainText('Lo pidió Ana');
    await expect(cap(page)).toContainText('Rezan contigo: Ana');
    await expect(cap(page)).toContainText('Termina el lunes 14 a las 12:00');
    await expect(cap(page).locator('.ros-corona')).toHaveCount(0);
    await auditar(page, 'invitación');
  });

  test('unirse: un toque, una sola llamada, y se ve mi misterio', async ({ page }) => {
    let veces = 0;
    const recibido = await servidor(page, { 'POST /api/rosarios/7/unirse': async () => { veces++; await new Promise(x => setTimeout(x, 300)); return { estado: 200, datos: UNIDA() }; } });
    await abrirRosarioViviente(page);
    const b = page.getByRole('button', { name: 'Me uno' });
    await b.dblclick();
    await expect(cap(page)).toContainText('Tu misterio: Tercer misterio doloroso · La coronación de espinas');
    await expect(cap(page)).toContainText('Cuando puedas');
    await expect(page.getByRole('button', { name: 'Rezar mi misterio' })).toBeVisible();
    expect(veces).toBe(1);
    expect(recibido.filter(x => x.clave === 'POST /api/rosarios/7/unirse')).toHaveLength(1);
  });

  test('segunda vuelta: se ve con quién se comparte', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ mis: [{ numero: 1, rezado: false, con: ['Ana'], ya_rezado_por: null }] }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page)).toContainText('Rezas el 1.º misterio junto con Ana');
  });

  test('unida: corona de rosas y Rosario que crece, sin decir lo que falta', async ({ page }) => {
    const ints = [{ texto: 'Por mi madre, que la operan el jueves', autor: 'Ana', mia: false }, { texto: 'Por mi trabajo', autor: 'Luis', mia: false }, { texto: 'Por un hijo', autor: null, mia: false }];
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ rezados: [1, 4], intenciones: ints }) } });
    await abrirRosarioViviente(page);
    await expect(page.locator('#capT')).toHaveText('Rosario de la familia');
    await expect(cap(page)).toContainText('Lo pidió Ana');
    await expect(cap(page).locator('.ros-rosa')).toHaveCount(3);
    await expect(cap(page)).toContainText('Todas en manos de María');
    // Juan, 23 dic: todos ven el avance en positivo; las cuentas se dibujan todas y se encienden las primeras, sin delatar cuáles.
    await expect(cap(page).locator('.ros-crece .ros-cuenta')).toHaveCount(5);
    await expect(cap(page).locator('.ros-crece .ros-cuenta.apagada')).toHaveCount(3);
    await expect(cap(page)).toContainText('2 de 5 misterios rezados');
    await expect(cap(page)).not.toContainText(/faltan|quedan/i);
    await expect(cap(page)).toContainText('Alguien de la familia');
    await auditar(page, 'unida');
    await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'unida noche');
  });

  // ---------- Quitar un Rosario viviente (T75) ----------
  const OFRECIDO = (extra = {}) => UNIDA({ mio: true, propia: false, de_otro: true, ofrece: 'Luis', peticion_id: 9, rezados: [1, 4], convoca: { quedan: 3, puede_ayuda: true, puede_alargar: true, otros: true }, ...extra });
  const PIDE9 = { id: 9, estado: 'pide', texto: 'Por mi madre, que la operan el jueves', respuesta: null, autor: 'Ana', mia: false, para: { todos: true }, velas: 2, vela_hoy: false, creada_en: '2026-12-13T08:00:00Z', gracias_en: null, novedades: [], vista_en: null, rosario_id: 7, hora_id: null, novena: null };
  const conRosario = (v, mas = {}) => ({ 'GET /api/rosarios/7': { estado: 200, datos: v }, 'GET /api/peticiones/9': { estado: 200, datos: PIDE9 }, 'POST /api/peticiones/9/vista': { estado: 204 }, ...mas });

  test('quitar un Rosario: pregunta, «No, dejarlo» no hace nada, y al quitarlo te deja en la petición', async ({ page }) => {
    const recibido = await servidor(page, conRosario(OFRECIDO(), { 'DELETE /api/rosarios/7': { estado: 204 } }));
    await abrirRosarioViviente(page);
    const quitar = page.getByRole('button', { name: 'Quitar este Rosario' }), ver = page.getByRole('button', { name: 'Ver la petición' });
    await expect(quitar).toBeVisible();
    const [a, b] = [await ver.boundingBox(), await quitar.boundingBox()];
    expect(a.y + a.height).toBeLessThan(b.y); expect(b.height).toBeGreaterThanOrEqual(44);
    await quitar.click();
    const hoja = page.locator('#capConfirma');
    await expect(hoja).toContainText('¿Quitar este Rosario?');
    await expect(page.locator('#capConfirmaTxt')).toHaveText('Se avisará, sin decir tu nombre, a quien pidió oración y a quienes se han unido. Lo ya rezado se guarda. La petición seguirá en La capilla.');
    await auditar(page, 'quitar el Rosario');
    await hoja.getByRole('button', { name: 'No, dejarlo' }).click();
    await expect(hoja).toBeHidden();
    expect(recibido.some(x => x.clave.startsWith('DELETE'))).toBe(false);
    await quitar.click(); await hoja.getByRole('button', { name: 'Quitarlo' }).click();
    await expect(page.locator('#capMsg')).toHaveText('El Rosario ya no está en marcha. La petición sigue aquí.');
    await expect(cap(page)).toContainText('Por mi madre, que la operan el jueves');
    expect(recibido.filter(x => x.clave === 'DELETE /api/rosarios/7')).toHaveLength(1);
  });

  test('la pregunta de quitar un Rosario, y la de retirar la petición, solo dicen lo que es verdad', async ({ page }) => {
    await servidor(page, conRosario(OFRECIDO())); await abrirRosarioViviente(page);
    const texto = extra => page.evaluate(v => rosTextoQuitar(v), OFRECIDO(extra)), solo = { convoca: { quedan: 5, otros: false } };
    expect(await texto({ rezados: [] })).toBe('Se avisará, sin decir tu nombre, a quien pidió oración y a quienes se han unido. La petición seguirá en La capilla.');
    expect(await texto(solo)).toBe('Se avisará a quien pidió oración, sin decir tu nombre. Lo ya rezado se guarda. La petición seguirá en La capilla.');
    expect(await texto({ de_otro: undefined, propia: true })).toBe('Se avisará a quienes se han unido, sin decir tu nombre. Lo ya rezado se guarda. La petición seguirá en La capilla.');
    expect(await texto({ de_otro: undefined, propia: true, rezados: [], ...solo })).toBe('La petición seguirá en La capilla.');
    const retirar = p => page.evaluate(x => capTextoRetirar(x), p);
    expect(await retirar({})).toBe('Se borrará para todos, con sus velas. No se puede deshacer.');
    expect(await retirar({ rosario_unidos: true })).toBe('Se borrará para todos, con sus velas. Se avisará a quienes se han unido al Rosario. No se puede deshacer.');
    expect(await retirar({ novena_dia: 5, rosario_unidos: true })).toBe('Se borrará para todos, con sus velas. Se avisará a quienes se han unido a la novena, que podrán seguir a solas, y a quienes se han unido al Rosario. No se puede deshacer.');
  });

  test('quitar un Rosario: solo lo ve quien lo convocó y mientras dura; si falla, lo dice y no se mueve de ahí', async ({ page }) => {
    let resp = 'cortar';
    await servidor(page, conRosario(OFRECIDO(), { 'DELETE /api/rosarios/7': () => resp }));
    await abrirRosarioViviente(page);
    const quitar = page.getByRole('button', { name: 'Quitar este Rosario' }), tocar = async () => { await quitar.click(); await page.getByRole('button', { name: 'Quitarlo' }).click(); };
    for (const [r, texto] of [['cortar', 'Sin conexión. Inténtalo al volver a tener red.'], [{ estado: 500 }, 'No se ha podido quitar. Inténtalo de nuevo.'], [{ estado: 409, datos: { error: 'cerrado' } }, 'Este Rosario ya ha terminado.']]) {
      resp = r; await tocar(); await expect(page.locator('#capMsg')).toHaveText(texto);
    }
    for (const v of [UNIDA(), OFRECIDO({ abierto: false })]) {
      await page.evaluate(x => rosPintar(x, document.querySelector('.cap-subcab') || document.querySelector('#capT').parentElement, document.querySelector('.ros')), v);
      await expect(cap(page)).toContainText('Lo pidió'); await expect(quitar).toHaveCount(0); await expect(page.getByRole('button', { name: 'Ver la petición' })).toHaveCount(v.abierto ? 0 : 1);
    }
    await page.evaluate(x => rosPintar(x, document.querySelector('.cap-subcab') || document.querySelector('#capT').parentElement, document.querySelector('.ros')), OFRECIDO());
    resp = { estado: 404 }; await tocar();
    await expect(page.locator('#capMsg')).toHaveText('Este Rosario ya no está en La capilla.'); await expect(cap(page)).not.toContainText('La petición sigue aquí');
  });

  test('si lo quitan mientras rezas tu misterio, se dice que tu oración ha acompañado igual', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() }, 'POST /api/rosarios/7/rezado': { estado: 404, datos: { error: 'no-existe' } } });
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Rezar mi misterio' }).click();
    for (let k = 0; k < 12; k++) await page.locator('.ros-cuenta-btn').nth(k).click();
    await page.locator('#rosRezado').click();
    await expect(page.locator('#rosAviso')).toHaveText('Este Rosario ya se ha cerrado. Tu oración ha acompañado igual.');
  });

  test('si lo quitan mientras escribes tu intención, se dice la verdad y lo escrito sigue a la vista', async ({ page }) => {
    let resp;
    await servidor(page, conRosario(UNIDA(), { 'PUT /api/rosarios/7/intencion': () => resp, 'POST /api/rosarios/7/otro': { estado: 404, datos: { error: 'no-existe' } } }));
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Añadir mi intención' }).click(); await page.locator('#rosIntencion').fill('Por mi hermana');
    for (const r of [{ estado: 404, datos: { error: 'no-existe' } }, { estado: 400, datos: { error: 'cerrado' } }]) {
      resp = r; await page.getByRole('button', { name: 'Guardar mi intención' }).click();
      await expect(page.locator('#capMsg')).toHaveText(/^Este Rosario ya ha terminado .*Puedes copiar lo escrito/); await expect(page.locator('#rosIntencion')).toHaveValue('Por mi hermana');
    }
    await page.evaluate(v => rosPintar(v, document.querySelector('#capT').parentElement, document.querySelector('.ros')), UNIDA({ rezados: [3], mis: [{ numero: 3, rezado: true, con: [], ya_rezado_por: null }] }));
    await page.getByRole('button', { name: 'Rezar otro misterio' }).click(); await expect(page.locator('#capMsg')).toHaveText('Este Rosario ya se ha cerrado.');
  });

  test('quitarlo viniendo de la petición: «atrás» no la enseña dos veces', async ({ page }) => {
    await servidor(page, conRosario(OFRECIDO(), { 'DELETE /api/rosarios/7': { estado: 204 } }));
    await comoMiembro(page); await abrir(page, { ruta: '/?aviso=detalle%3A9', esperar: false });
    await page.getByRole('button', { name: /Rosario de la familia/ }).click();
    const n = await page.evaluate(() => capNav.n);
    await page.getByRole('button', { name: 'Quitar este Rosario' }).click(); await page.getByRole('button', { name: 'Quitarlo' }).click();
    await expect(page.locator('#capMsg')).toHaveText('El Rosario ya no está en marcha. La petición sigue aquí.');
    expect(await page.evaluate(() => [capNav.pantalla, capNav.n])).toEqual(['detalle', n - 1]);
  });

  test('Rosario cerrado: dice que ha terminado, sin señalar lo que faltó, y quien pidió o lo convocó vuelve a la petición', async ({ page }) => {
    const cerrado = extra => OFRECIDO({ abierto: false, unidos: { nombres: ['Luis', 'Pedro'], mas: 0 }, ...extra });
    await servidor(page, conRosario(cerrado())); await abrirRosarioViviente(page);
    const ver = page.getByRole('button', { name: 'Ver la petición' }), pintar = v => page.evaluate(x => rosPintar(x, document.querySelector('#capT').parentElement, document.querySelector('.ros')), v);
    await expect(cap(page)).toContainText('Este Rosario ha terminado'); await expect(cap(page)).toContainText('Entre todos habéis rezado 2 misterios por vuestras intenciones.');
    await expect(cap(page)).not.toContainText(/2 de 5|Rezan contigo/); await expect(cap(page)).toContainText('Se unieron: Luis y Pedro');
    await expect(cap(page).locator('.ros-cuenta')).toHaveCount(2); await expect(cap(page).locator('.ros-cuenta.apagada')).toHaveCount(0);
    await expect(ver).toBeVisible(); await auditar(page, 'Rosario cerrado');
    await pintar(cerrado({ mio: false, propia: true, convoca: undefined })); await expect(ver).toBeVisible();      // quien pidió
    await pintar(cerrado({ mio: false, propia: false, convoca: undefined })); await expect(ver).toHaveCount(0);    // los demás
    await pintar(cerrado({ rezados: [] })); await expect(cap(page)).toContainText('Este Rosario ha terminado'); await expect(cap(page).locator('.ros-cuenta')).toHaveCount(0);
    await pintar(cerrado({ completo: true, rezados: [1, 2, 3, 4, 5] })); await expect(cap(page)).toContainText('¡Rosario completo!'); await expect(cap(page).locator('.ros-cuenta')).toHaveCount(5);
    await pintar(cerrado()); await ver.click(); await expect(cap(page)).toContainText('Por mi madre, que la operan el jueves');
    await page.getByRole('button', { name: /Rosario de la familia/ }).click(); await expect(cap(page)).toContainText('Este Rosario ha terminado');
    await expect(ver).toHaveCount(0);   // viniendo de la petición, «atrás» ya lleva a ella
  });

  test('quitar un Rosario, a 360 px, de noche y con la letra al máximo: cabe todo', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await servidor(page, conRosario(OFRECIDO())); await abrirRosarioViviente(page);
    const cabe = () => page.evaluate(() => { const c = document.querySelector('#capilla'); return c.scrollWidth <= c.clientWidth && document.documentElement.scrollWidth <= innerWidth; });
    const quitar = page.getByRole('button', { name: 'Quitar este Rosario' });
    await quitar.scrollIntoViewIfNeeded(); expect(await cabe()).toBe(true); await auditar(page, 'Rosario mío, de noche');
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/noche-1.png` });
    await quitar.click(); await auditar(page, 'pregunta, de noche');
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/noche-2.png` });
  });

  test('quién se ha unido: con más de tres, «Ver a todos» abre la lista y «Cerrar» la recoge', async ({ page }) => {
    const todos = ['Ana', 'Luis', 'Pedro', 'Carmen', 'Teresa'];
    const v = UNIDA({ unidos: { nombres: todos.slice(0, 3), mas: 2, todos } });
    await page.setViewportSize({ width: 320, height: 740 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: v } });
    await abrirRosarioViviente(page);
    const linea = cap(page).locator('.ros-contigo'), lista = cap(page).locator('#rosTodos');
    await expect(linea).toHaveText('Rezan contigo: Ana, Luis, Pedro y 2 personas más'); await expect(lista).toBeHidden();
    const b = page.getByRole('button', { name: 'Ver a todos' });
    await expect(b).toHaveAttribute('aria-expanded', 'false'); expect(await b.evaluate(e => e.offsetHeight)).toBeGreaterThanOrEqual(44);
    await b.click(); await expect(lista.locator('li')).toHaveText(todos); await expect(linea).toHaveText('Rezan contigo');
    const c = page.getByRole('button', { name: 'Cerrar', exact: true }); await expect(c).toBeFocused(); await expect(c).toHaveAttribute('aria-expanded', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await auditar(page, 'todos los unidos'); await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'todos los unidos, noche');
    await c.click(); await expect(lista).toBeHidden(); await expect(linea).toContainText('y 2 personas más');
  });

  test('quién se ha unido: con tres o menos, sin botón', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ unidos: { nombres: ['Ana', 'Luis', 'Pedro'], mas: 0 } }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page).locator('.ros-contigo')).toHaveText('Rezan contigo: Ana, Luis y Pedro');
    await expect(page.getByRole('button', { name: 'Ver a todos' })).toHaveCount(0);
  });

  test('sin nombre: no aparece quien convoca', async ({ page }) => {
    const sin = VISTA({ autor: null, unidos: { nombres: ['Alguien de la familia'], mas: 0 }, intenciones: [{ texto: 'Por mi madre', autor: null, mia: false }] });
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: sin }, 'POST /api/rosarios/7/unirse': { estado: 200, datos: { ...sin, unido: true, mis: [{ numero: 2, rezado: false, con: [], ya_rezado_por: null }] } } });
    await abrirRosarioViviente(page);
    await expect(cap(page)).toContainText('Lo pidió alguien de la familia');
    await page.getByRole('button', { name: 'Me uno' }).click();
    await expect(cap(page)).toContainText('Lo pidió alguien de la familia');
    await expect(cap(page)).not.toContainText('Ana');
  });

  test('cerrado y completo', async ({ page }) => {
    let datos = UNIDA({ abierto: false, rezados: [1, 2, 3] });
    await servidor(page, { 'GET /api/rosarios/7': () => ({ estado: 200, datos }) });
    await abrirRosarioViviente(page);
    await expect(cap(page)).toContainText('Entre todos habéis rezado 3 misterios');
    await expect(page.getByRole('button', { name: /Me uno|Rezar mi misterio/ })).toHaveCount(0);
    datos = UNIDA({ abierto: false, completo: true, rezados: [1, 2, 3, 4, 5] });
    await page.getByRole('button', { name: 'Volver' }).click();
    await page.evaluate(() => capIr('rosario', { id: 7 }));
    await expect(cap(page)).toContainText('¡Rosario completo!');
    await expect(cap(page).locator('.ros-cruz')).toHaveCount(1);
  });

  test('retirado o sin conexión', async ({ page }) => {
    let resp = { estado: 404, datos: { error: 'no-existe' } };
    await servidor(page, { 'GET /api/rosarios/7': () => resp });
    await abrirRosarioViviente(page);
    await expect(cap(page)).toContainText('Este Rosario ya no está en La capilla.');
    await expect(page.getByRole('button', { name: 'Volver a la capilla' })).toBeVisible();
    resp = 'cortar';
    await page.evaluate(() => capIr('rosario', { id: 7 }));
    await expect(cap(page)).toContainText('Sin conexión. Lo verás al volver a tener red.');
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
  });

  test('desde la petición se abre su Rosario', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: { id: 5, estado: 'pide', texto: 'Por mi madre', respuesta: null, autor: 'Ana', mia: false,
      para: { todos: true }, velas: 0, vela_hoy: false, quienes: [], creada_en: '2026-12-13T08:00:00Z', gracias_en: null, rosario_id: 7 } } });
    await comoMiembro(page);
    await abrir(page, { ruta: '/?aviso=detalle%3A5', esperar: false });
    await page.getByRole('button', { name: /Rosario de la familia/ }).click();
    await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible();
    expect(recibido.some(x => x.clave === 'GET /api/rosarios/7')).toBe(true);
  });

  // ---------- Rezar juntos por una petición que ya existe (A44) ----------
  const PET_LUIS = { id: 5, estado: 'pide', texto: 'Por mi hermano, que empieza un trabajo nuevo el lunes', respuesta: null, autor: 'Luis', mia: false,
    para: { todos: true }, velas: 0, vela_hoy: false, quienes: [], creada_en: '2026-12-13T08:00:00Z', gracias_en: null, rosario_id: null, novena: null };
  const foto = async (page, n) => { if (process.env.CAPTURAS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.CAPTURAS}/${n}.png` }); } };
  for (const esquema of ['light', 'dark']) test(`desde la petición de otro se ofrece un Rosario sin escribir nada, en modo ${esquema === 'light' ? 'claro' : 'noche'} y con la letra al máximo (A44)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 }); await page.emulateMedia({ colorScheme: esquema });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    const recibido = await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: PET_LUIS }, 'POST /api/rosarios': { estado: 201, datos: { id: 7, peticion_id: 5 } },
      'GET /api/rosarios/plazo': { estado: 200, datos: { cierre: '2026-12-15T09:00:00Z' } } });
    await comoMiembro(page);
    await abrir(page, { ruta: '/?aviso=detalle%3A5', esperar: false });
    const boton = page.getByRole('button', { name: 'Rezar juntos por esto' }), hoja = page.locator('#capJuntosPor');
    await boton.scrollIntoViewIfNeeded(); await foto(page, `a44-boton-${esquema}`);
    await boton.click();
    await expect(hoja).toContainText('Lo verán las mismas personas que ya ven la petición.');
    await foto(page, `a44-hoja-${esquema}`);
    expect((await new (require('@axe-core/playwright').AxeBuilder)({ page }).include('#capJuntosPor').analyze()).violations.map(v => v.id + ' ' + v.nodes[0].target)).toEqual([]);
    for (const b of await hoja.getByRole('button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await hoja.getByRole('button', { name: 'Ahora no' }).click();
    await expect(hoja).toBeHidden(); await expect(page.locator('#capT')).toHaveText('Luis pide oración');
    await boton.click(); await hoja.getByRole('button', { name: 'Un Rosario entre todos' }).click();
    await expect(page.locator('#capT')).toHaveText('Rezar un Rosario juntos'); await expect(cap(page)).not.toContainText('Paso 3');
    await expect(page.locator('.cap-cita').last()).toContainText('Por mi hermano');
    await page.goBack(); await expect(page.locator('#capT')).toHaveText('Luis pide oración');   // «atrás» vuelve a la petición
    await boton.click(); await hoja.getByRole('button', { name: 'Un Rosario entre todos' }).click();
    await page.click('#rosConvocar');
    await expect(page.locator('#capT')).not.toHaveText('Rezar un Rosario juntos');
    const cuerpo = JSON.parse(recibido.find(x => x.clave === 'POST /api/rosarios').cuerpo);
    expect(cuerpo).toMatchObject({ peticion: 5, misterios: 5, plazo: { horas: 24 } }); expect(cuerpo).not.toHaveProperty('texto'); expect(cuerpo).not.toHaveProperty('para');
    await page.goBack(); await expect(page.locator('#capT')).toHaveText('Luis pide oración');
  });

  test('ofrecer una novena: dos pasos, y «atrás» después vuelve a la petición (A44)', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: { ...PET_LUIS, rosario_id: 7 } }, 'POST /api/novenas': { estado: 409, datos: { error: 'ya-hay', clave: 'int-5' } },
      'GET /api/novenas': { estado: 200, datos: [{ clave: 'int-5', tipo: 'intencion', textos: 'por-una-intencion', nombre: 'Novena por una intención', desde: '2026-12-14', hasta: '2026-12-22', dia: 0, terminada: false,
        personas: 1, unido: false, mia: false, de_otro: true, ofrece: 'Bea', propia: false, autor: 'Luis', intenciones: [{ texto: PET_LUIS.texto, autor: 'Luis', mia: false }] }] } });
    await comoMiembro(page);
    await abrir(page, { ruta: '/?aviso=detalle%3A5', esperar: false });
    await expect(page.getByRole('button', { name: /Rosario de la familia/ })).toBeVisible();   // el que ya hay, y se puede ofrecer lo otro
    await page.getByRole('button', { name: 'Rezar juntos por esto' }).click();
    await expect(page.locator('#capJuntosRos')).toBeHidden();
    await page.click('#capJuntosNov');
    await expect(cap(page)).toContainText('Paso 1 de 2'); await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(cap(page)).toContainText('Paso 2 de 2'); await page.goBack(); await expect(cap(page)).toContainText('Paso 1 de 2');
    await page.getByRole('button', { name: 'Siguiente' }).click(); await page.click('#nvProponer');
    await expect(cap(page)).toContainText('La propone Bea por lo que pide Luis');   // alguien la propuso antes: se va a esa
    await expect(page.locator('#capMsg')).toHaveText('Ya hay una novena por esta petición: es esta.');
    expect(JSON.parse(recibido.find(x => x.clave === 'POST /api/novenas').cuerpo)).toMatchObject({ peticion: 5, textos: 'por-una-intencion' });
    await page.goBack(); await expect(page.locator('#capT')).toHaveText('Luis pide oración');
  });

  test('con Rosario y novena, solo los enlaces; quien pidió ve quién lo ofrece y no le toca convocar (A44)', async ({ page }) => {
    await servidor(page, { 'GET /api/peticiones/5': { estado: 200, datos: { ...PET_LUIS, rosario_id: 7, novena: 'int-5' } },
      'GET /api/rosarios/7': { estado: 200, datos: { ...UNIDA(), autor: 'Ana', mio: false, propia: true, de_otro: true, ofrece: 'Bea' } } });
    await comoMiembro(page);
    await abrir(page, { ruta: '/?aviso=detalle%3A5', esperar: false });
    await expect(page.getByRole('button', { name: /Novena de la familia/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Rezar juntos por esto' })).toHaveCount(0);
    await page.getByRole('button', { name: /Rosario de la familia/ }).click();
    await expect(cap(page)).toContainText('Bea lo ofrece por lo que pediste'); await expect(page.locator('.ros-convoca')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /mi intención/ })).toHaveCount(0);
  });

  // ---------- Tarea 3 ----------
  const abrirMisterio = async (page, vista = UNIDA()) => {
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Rezar mi misterio' }).click();
    await expect(page.locator('.ros-cuenta-btn')).toHaveCount(12);
  };
  const rezarTodas = async page => { for (let k = 0; k < 12; k++) await page.locator('.ros-cuenta-btn').nth(k).click(); };

  test('tu misterio a medias: se sigue en la misma cuenta, o se empieza de nuevo', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirMisterio(page);
    for (let k = 0; k < 5; k++) await page.locator('.ros-cuenta-btn').nth(k).click();
    const volver = async () => { await page.evaluate(() => capAtras()); await page.getByRole('button', { name: 'Rezar mi misterio' }).click(); await expect(cap(page)).toContainText('Aquí sigue tu misterio.'); };
    await volver(); await expect(cap(page)).toContainText('Lo dejaste en: Avemaría 5 de 10.');
    await expect(page.locator('#bar')).toBeVisible();   // la barra solo se quita al empezar o al seguir (T104)
    const r = await new (require('@axe-core/playwright').AxeBuilder)({ page }).include('#capilla').analyze(); expect(r.violations.map(v => v.id)).toEqual([]);
    await page.getByRole('button', { name: 'Seguir desde ahí' }).click();
    await expect(page.locator('.ros-cuenta-btn[aria-pressed="true"]')).toHaveCount(5); await expect(page.locator('.ros-paso')).toContainText('5 de 12');
    await volver(); await page.getByRole('button', { name: 'Empezar de nuevo' }).click();
    await expect(page.locator('.ros-cuenta-btn')).toHaveCount(12); await expect(page.locator('.ros-cuenta-btn[aria-pressed="true"]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('pl-a-medias'))).toBeNull();
  });

  test('la escena del misterio', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirMisterio(page);
    const img = page.locator('.ros-dibujo');
    await expect(img).toHaveAttribute('src', /img\/misterios\/13\.png/);
    await expect(img).toHaveAttribute('alt', 'La coronación de espinas');
    await expect(cap(page)).toContainText('Los soldados trenzaron una corona de espinas');
    await expect(cap(page)).toContainText('Juan 19, 2');
    await expect(cap(page).locator('.ros-corona')).toHaveCount(1);
    await auditar(page, 'misterio');
    await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'misterio noche');
  });

  test('el misterio, sin la barra: «Salir» sigue arriba al bajar, y al terminar vuelve todo (T104)', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() }, 'POST /api/rosarios/7/rezado': { estado: 200, datos: UNIDA({ rezados: [3], mis: [{ numero: 3, rezado: true, con: [], ya_rezado_por: null }] }) } });
    await abrirMisterio(page);
    const barra = page.locator('#bar'), salir = page.getByRole('button', { name: 'Salir' });
    await expect(barra).toBeHidden(); await page.evaluate(() => scrollTo(0, 9999)); await expect(salir).toBeInViewport({ ratio: 1 });
    await salir.click(); await expect(page.locator('#capT')).toHaveText('Rosario de la familia'); await expect(barra).toBeVisible();
    await page.getByRole('button', { name: 'Rezar mi misterio' }).click(); await rezarTodas(page); await expect(barra).toBeHidden();
    await page.getByRole('button', { name: 'Rezado' }).click(); await expect(page.locator('.ros-cierre-escena')).toBeVisible();
    await expect(barra).toBeVisible(); await expect(salir).toHaveCount(0); await expect(page.getByRole('button', { name: 'Volver', exact: true })).toBeVisible();
  });

  test('si «Rezado» falla, el aviso sale junto al botón; si tarda y ya se reza otra cosa, no la toca (T104)', async ({ page }) => {
    let soltar, resp = { estado: 500, datos: {} };
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() }, 'GET /api/rato': { estado: 200, datos: { intenciones: [{ id: 1, texto: 'Por Luis', autor: 'Luis', mia: false }] } },
      'POST /api/rosarios/7/rezado': async () => { if (resp === 'tarde') { await new Promise(x => { soltar = x; }); return { estado: 200, datos: UNIDA({ rezados: [3] }) }; } return resp; } });
    await abrirMisterio(page); await rezarTodas(page);
    const rezado = page.getByRole('button', { name: 'Rezado' });
    await rezado.click(); await expect(page.locator('#rosAviso')).toHaveText('No se ha podido guardar. Inténtalo de nuevo.');
    await expect(page.locator('#rosAviso')).toBeInViewport({ ratio: 1 }); await expect(rezado).toBeInViewport({ ratio: 1 });
    resp = 'tarde'; await rezado.click(); await expect.poll(() => !!soltar).toBe(true);
    await page.evaluate(() => capIr('rato')); await expect(page.locator('#capRatoEmpezar')).toBeVisible();
    soltar(); await page.waitForTimeout(400);
    await expect(page.locator('#bar')).toBeHidden(); await expect(page.getByRole('button', { name: 'Salir' })).toBeVisible(); await expect(page.locator('#capRatoEmpezar')).toBeVisible();
  });

  test('las cuentas se iluminan al tocarlas y el texto está a un toque', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirMisterio(page);
    const c = page.locator('.ros-cuenta-btn');
    await expect(c.nth(0)).toHaveAttribute('aria-label', 'Padrenuestro');
    await expect(c.nth(1)).toHaveAttribute('aria-label', 'Avemaría 1 de 10');
    await expect(c.nth(11)).toHaveAttribute('aria-label', 'Gloria');
    await c.nth(0).click();
    await expect(c.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(c.nth(1)).toHaveAttribute('aria-pressed', 'false');
    const ver = page.getByRole('button', { name: 'Ver el texto' });
    await ver.click();
    await expect(ver).toHaveAttribute('aria-expanded', 'true');
    await expect(cap(page)).toContainText('Dios te salve, María');
    await ver.click();
    await expect(ver).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('button', { name: 'Rezado' })).toHaveCount(0);
  });

  test('la última cuenta trae el Gloria y las dos oraciones, cada una con su «Amén»', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirMisterio(page); await page.getByRole('button', { name: 'Ver el texto' }).click(); await rezarTodas(page);
    await expect(page.locator('#rosTexto')).toContainText('defiéndenos de nuestros enemigos y ampáranos ahora y en la hora de nuestra muerte. Amén.');
    await expect(page.locator('#rosTexto')).toContainText('las más necesitadas de tu Divina Misericordia. Amén.');
  });

  test('al terminar se guarda una vez y tranquiliza', async ({ page }) => {
    let veces = 0;
    const recibido = await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() },
      'POST /api/rosarios/7/rezado': async () => { veces++; await new Promise(x => setTimeout(x, 300)); return { estado: 200, datos: UNIDA({ rezados: [3], mis: [{ numero: 3, rezado: true, con: [], ya_rezado_por: null }] }) }; } });
    await abrirMisterio(page); await rezarTodas(page);
    await page.getByRole('button', { name: 'Rezado' }).dblclick();
    await expect(cap(page)).toContainText('Tu misterio está rezado. Ana ya sabe que le acompañas.');
    await expect(cap(page)).toContainText('¿Quieres rezar otro misterio?');
    expect(veces).toBe(1);
    expect(JSON.parse(recibido.find(x => x.clave === 'POST /api/rosarios/7/rezado').cuerpo)).toEqual({ numero: 3 });
  });

  test('sin nombre: el cierre no nombra a quien lo pidió', async ({ page }) => {
    const v = UNIDA({ autor: null, unidos: { nombres: [], mas: 0 } });
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: v }, 'POST /api/rosarios/7/rezado': { estado: 200, datos: v } });
    await abrirMisterio(page); await rezarTodas(page);
    await page.getByRole('button', { name: 'Rezado' }).click();
    await expect(cap(page)).toContainText('Tu misterio está rezado. Quien lo pidió ya sabe que le acompañas.');
  });

  test('rezar otro misterio, o ya no queda ninguno', async ({ page }) => {
    let otro = { estado: 200, datos: UNIDA({ rezados: [3], mis: [{ numero: 3, rezado: true, con: [], ya_rezado_por: null }, { numero: 5, rezado: false, con: [], ya_rezado_por: null }] }) };
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() }, 'POST /api/rosarios/7/rezado': { estado: 200, datos: UNIDA({ rezados: [3] }) },
      'POST /api/rosarios/7/otro': () => otro });
    await abrirMisterio(page); await rezarTodas(page);
    await page.getByRole('button', { name: 'Rezado' }).click();
    await page.getByRole('button', { name: 'Sí, otro' }).click();
    await expect(page.locator('.ros-dibujo')).toHaveAttribute('src', /15\.png/);
    otro = { estado: 409, datos: { error: 'ninguno' } };
    await rezarTodas(page);
    await page.getByRole('button', { name: 'Rezado' }).click();
    await page.getByRole('button', { name: 'Sí, otro' }).click();
    await expect(cap(page)).toContainText('Ya están todos los misterios repartidos. Gracias por tu oración.');
    await expect(page.getByRole('button', { name: 'Sí, otro' })).toHaveCount(0);
  });

  test('ya rezado por otra persona: se puede rezar igual', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ mis: [{ numero: 3, rezado: false, con: [], ya_rezado_por: 'Carlos' }] }) } });
    await abrirMisterio(page);
    await expect(cap(page)).toContainText('Este misterio ya lo ha rezado Carlos; puedes rezarlo igualmente o elegir otro');
  });

  test('si falla al guardar, nada se pierde', async ({ page }) => {
    let resp = { estado: 500, datos: { error: 'x' } };
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() }, 'POST /api/rosarios/7/rezado': () => resp });
    await abrirMisterio(page); await rezarTodas(page);
    const b = page.getByRole('button', { name: 'Rezado' });
    await b.click();
    await expect(cap(page)).toContainText('No se ha podido guardar. Inténtalo de nuevo.');
    await expect(b).toBeEnabled();
    await expect(page.locator('.ros-cuenta-btn[aria-pressed="true"]')).toHaveCount(12);
    resp = 'cortar';
    await b.click();
    await expect(cap(page)).toContainText('No se ha podido guardar. Inténtalo de nuevo.');
    await expect(cap(page)).not.toContainText('Tu misterio está rezado');
  });

  test('con «Reducir movimiento», la cuenta no vuela', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() }, 'POST /api/rosarios/7/rezado': { estado: 200, datos: UNIDA({ rezados: [3] }) } });
    await abrirMisterio(page); await rezarTodas(page);
    await page.getByRole('button', { name: 'Rezado' }).click();
    await expect(page.locator('.ros-engarza')).toHaveCSS('animation-name', 'none');
  });

  // ---------- Tarea 4 ----------
  test('al unirse se ofrece la intención sin obligar', async ({ page }) => {
    await servidor(page, { 'POST /api/rosarios/7/unirse': { estado: 200, datos: UNIDA() } });
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Me uno' }).click();
    await expect(cap(page)).toContainText('¿Quieres añadir tu intención?');
    await page.getByRole('button', { name: 'Ahora no' }).click();
    await expect(cap(page)).not.toContainText('¿Quieres añadir tu intención?');
    await expect(page.getByRole('button', { name: 'Añadir mi intención' })).toBeVisible();
  });

  test('mi intención: añadir sin nombre, cambiar y retirar', async ({ page }) => {
    const mia = t => UNIDA({ intenciones: [VISTA().intenciones[0], { texto: t, autor: null, mia: true }] });
    const recibido = await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() },
      'PUT /api/rosarios/7/intencion': r => ({ estado: 200, datos: mia(JSON.parse(r.postData()).texto) }),
      'DELETE /api/rosarios/7/intencion': { estado: 200, datos: UNIDA() } });
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Añadir mi intención' }).click();
    await page.getByLabel('Tu intención').fill('Por mi entrevista');
    await page.getByLabel('Sin mi nombre').check();
    await page.getByRole('button', { name: 'Guardar mi intención' }).click();
    await expect(cap(page).locator('.ros-rosa')).toHaveCount(2);
    expect(JSON.parse(recibido.find(x => x.clave === 'PUT /api/rosarios/7/intencion').cuerpo)).toEqual({ texto: 'Por mi entrevista', anonima: true });
    await expect(page.locator('#capMsg')).toHaveText('Tu intención ya es una rosa más en la corona. Avisaremos a quienes rezan este Rosario; el aviso no dice qué has pedido.');   // T154
    await page.getByRole('button', { name: 'Cambiar mi intención' }).click();
    await expect(page.getByLabel('Tu intención')).toHaveValue('Por mi entrevista');
    await page.getByLabel('Tu intención').fill('Por mi entrevista del lunes');
    await page.getByRole('button', { name: 'Guardar mi intención' }).click();
    await expect(cap(page)).toContainText('Por mi entrevista del lunes');
    await expect(page.locator('#capMsg')).toHaveText('Tu intención ya es una rosa más en la corona.');   // al cambiarla no se avisa: no se promete (Versiono)
    await page.getByRole('button', { name: 'Retirar mi intención' }).click();
    await expect(page.locator('#capConfirmaTxt')).toContainText('Se borrará para todos');
    await page.locator('#capConfirmaSi').click();
    await expect(cap(page).locator('.ros-rosa')).toHaveCount(1);
  });

  test('al elegir «Sin mi nombre» avisa de que, siendo pocos, alguien podría imaginarlo', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Añadir mi intención' }).click();
    const aviso = page.getByText('No se dirá que es tuya. Si sois pocos en este Rosario, alguien podría imaginarlo.');
    await expect(aviso).toBeHidden();
    await page.getByLabel('Sin mi nombre').check();
    await expect(aviso).toBeVisible();
    await expect(page.getByLabel('Sin mi nombre')).toHaveAccessibleDescription(/Si sois pocos/);
    await auditar(page, 'intención sin mi nombre');
    await page.getByLabel('Con mi nombre').check();
    await expect(aviso).toBeHidden();
  });

  test('al cambiar una intención que ya iba sin nombre, el aviso se ve desde el principio', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ intenciones: [{ texto: 'Por mi entrevista', autor: null, mia: true }] }) } });
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Cambiar mi intención' }).click();
    await expect(page.getByText('Si sois pocos en este Rosario, alguien podría imaginarlo.')).toBeVisible();
  });

  test('intención demasiado larga', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Añadir mi intención' }).click();
    await page.getByLabel('Tu intención').fill('x'.repeat(281));
    await expect(cap(page).locator('.cap-contador')).toHaveText('281 de 280');
    await page.getByRole('button', { name: 'Guardar mi intención' }).click();
    await expect(cap(page)).toContainText('Es un poco largo: como mucho 280 letras.');
    expect(recibido.some(x => x.clave === 'PUT /api/rosarios/7/intencion')).toBe(false);
  });

  test('quien convoca y el Rosario cerrado no tienen botones de intención', async ({ page }) => {
    let datos = UNIDA({ mio: true, convoca: { quedan: 4, puede_ayuda: true, puede_alargar: true } });
    await servidor(page, { 'GET /api/rosarios/7': () => ({ estado: 200, datos }) });
    await abrirRosarioViviente(page);
    await expect(page.getByRole('button', { name: /mi intención/ })).toHaveCount(0);
    datos = UNIDA({ abierto: false, rezados: [1, 2] });
    await page.evaluate(() => capIr('rosario', { id: 7 }));
    await expect(cap(page)).toContainText('Entre todos habéis rezado');
    await expect(page.getByRole('button', { name: /mi intención|Elegir otro misterio/ })).toHaveCount(0);
  });

  test('cambiar de misterio', async ({ page }) => {
    let resp = { estado: 400, datos: { error: 'ocupado' } };
    const recibido = await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() }, 'POST /api/rosarios/7/misterio': () => resp });
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Elegir otro misterio' }).click();
    await expect(page.getByRole('button', { name: /misterio doloroso/ })).toHaveCount(5);
    await page.getByRole('button', { name: /^Quinto misterio doloroso/ }).click();
    await expect(cap(page)).toContainText('Ese misterio ya lo reza otra persona. Elige otro.');
    expect(JSON.parse(recibido.find(x => x.clave === 'POST /api/rosarios/7/misterio').cuerpo)).toEqual({ de: 3, numero: 5 });
    resp = { estado: 200, datos: UNIDA({ mis: [{ numero: 5, rezado: false, con: [], ya_rezado_por: null }] }) };
    await page.getByRole('button', { name: /^Quinto misterio doloroso/ }).click();
    await expect(page.locator('#capT')).toHaveText('Rosario de la familia');
  });

  // ---------- Rezar juntos (Juan, 23 dic) ----------
  const LISTADO = (extra = {}) => ({ id: 7, peticion_id: 5, abierto: true, misterio_pendiente: false, texto: 'Por mi madre, que la operan el jueves',
    autor: 'Ana', misterios: 5, serie: 'dolorosos', rezados: 3, mis_rezados: [], cierre_en: CIERRE, cerrado_en: null, ...extra });
  const aLaCapilla = async page => {
    await comoMiembro(page);
    await abrir(page, { esperar: false });
    await page.click('#navCapilla'); await expect(cap(page)).toBeVisible();
  };

  test('entrada: tres botones iguales, y «Rezar juntos» con número si tengo un misterio', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios': { estado: 200, datos: [LISTADO({ misterio_pendiente: true }), LISTADO({ id: 8, misterio_pendiente: false })] } });
    await aLaCapilla(page);
    const tiles = cap(page).locator('.cap-traes .cap-tile');
    await expect(tiles).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Pedir oración' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Dar gracias' })).toBeVisible();
    await expect(page.locator('#capJuntos .cap-tile-n')).toHaveText('1');
    await expect(page.locator('#capJuntos')).toHaveAttribute('aria-label', 'Rezar juntos, hay un misterio para ti en el Rosario de la familia');
    await expect(page.getByRole('button', { name: 'Rezar un Rosario juntos' })).toHaveCount(0);
    const altos = await tiles.evaluateAll(b => b.map(x => Math.round(x.getBoundingClientRect().height)));
    expect(new Set(altos).size, 'los tres botones miden igual').toBe(1);
    expect(altos[0]).toBeGreaterThanOrEqual(44);
    await auditar(page, 'entrada con tres botones');
    await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'entrada con tres botones, noche');
  });

  test('Rezar juntos: los Rosarios en marcha con su avance, sin «faltan»', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/rosarios': { estado: 200, datos: [LISTADO({ misterio_pendiente: true }),
      LISTADO({ id: 9, abierto: false, cerrado_en: '2026-12-12T10:00:00Z', texto: 'Ya cerrado' })] } });
    await aLaCapilla(page);
    await page.locator('#capJuntos').click();
    await expect(page.locator('#capT')).toHaveText('Rezar juntos');
    const fila = cap(page).locator('.ros-fila');
    await expect(fila).toHaveCount(1);
    await expect(fila).toContainText('Por mi madre, que la operan el jueves');
    await expect(fila).toContainText('3 de 5 rezados');
    await expect(fila).toContainText('lo pidió Ana');
    await expect(fila).toContainText('tu misterio, pendiente');
    await expect(fila.locator('.ros-cuenta')).toHaveCount(5);
    await expect(fila.locator('.ros-cuenta.apagada')).toHaveCount(2);
    await expect(cap(page)).not.toContainText(/faltan|quedan|Ya cerrado/i);
    await expect(cap(page)).toContainText('Rosario a una hora');
    await expect(cap(page)).not.toContainText('próximamente');   // desde la 142 ya se puede (A64)
    await expect(page.getByRole('button', { name: /Rosario a una hora/ })).toHaveCount(1);
    await auditar(page, 'rezar juntos');
    await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'rezar juntos noche');
    await fila.click();
    await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible();
    expect(recibido.some(x => x.clave === 'GET /api/rosarios/7')).toBe(true);
    await page.goBack();
    await expect(page.locator('#capT')).toHaveText('Rezar juntos');
  });

  test('Rezar juntos sin ninguno en marcha: invita, sin decir que no hay nada', async ({ page }) => {
    await servidor(page);
    await aLaCapilla(page);
    await page.locator('#capJuntos').click();
    await expect(cap(page)).toContainText('Cada uno reza desde su casa, un misterio del Rosario o un día de una novena, y entre todos se completa.');
    await expect(cap(page)).not.toContainText(/no hay|ningún/i);
    await expect(page.locator('#capJuntos .cap-tile-n')).toHaveCount(0);
    await page.getByRole('button', { name: /Rosario viviente/ }).click();
    await expect(cap(page)).toContainText('Paso 1 de 3');
  });

  test('Rezar juntos sin conexión: aviso tranquilo y Reintentar', async ({ page }) => {
    let red = false;
    await servidor(page, { 'GET /api/rosarios': () => (red ? { estado: 200, datos: [LISTADO()] } : 'cortar') });
    await aLaCapilla(page);
    await page.locator('#capJuntos').click();
    await expect(cap(page)).toContainText('Sin conexión. Lo verás al volver a tener red.');
    await expect(page.getByRole('button', { name: /Rosario viviente/ })).toBeVisible();   // empezar uno sigue a mano
    red = true;
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(cap(page).locator('.ros-fila')).toHaveCount(1);
  });

  test('la memoria: lo rezado entre todos y lo mío, nunca lo que faltó', async ({ page }) => {
    const MEMORIA = [
      LISTADO({ id: 9, abierto: false, cerrado_en: '2026-12-10T10:00:00Z', texto: 'Por mi trabajo', autor: 'Luis', serie: 'gozosos', rezados: 5, mis_rezados: [1] }),
      LISTADO({ id: 10, abierto: false, cerrado_en: '2026-11-20T10:00:00Z', texto: 'Por un hijo', autor: null, rezados: 0 }),
      LISTADO({ id: 11, abierto: false, cerrado_en: '2026-11-02T10:00:00Z', texto: 'Por los enfermos', misterios: 20, serie: null, rezados: 12, mis_rezados: [3, 15] }),
    ];
    const recibido = await servidor(page, { 'GET /api/rosarios': r => ({ estado: 200, datos: new URL(r.url()).searchParams.get('cerrados') === '1' ? MEMORIA : [] }) });
    await aLaCapilla(page);
    await page.locator('#capJuntos').click();
    await page.getByRole('button', { name: /Rosarios ya rezados/ }).click();
    await expect(page.locator('#capT')).toHaveText('Rosarios ya rezados');
    expect(recibido.some(x => x.clave === 'GET /api/rosarios' && x.busqueda === '?cerrados=1')).toBe(true);
    const items = cap(page).locator('.ros-mem');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText('lo pidió Luis');
    await expect(items.nth(0)).toContainText('Entre todos rezasteis el Rosario completo.');
    await expect(items.nth(0)).toContainText('Tú rezaste: La Anunciación');
    await expect(items.nth(1)).toContainText('lo pidió alguien de la familia');
    await expect(items.nth(1)).toContainText('Gracias por uniros en oración.');
    await expect(items.nth(2)).toContainText('Entre todos rezasteis 12 misterios.');
    await expect(items.nth(2)).toContainText('Tú rezaste: ');
    await expect(cap(page)).not.toContainText(/faltan|quedan|0 misterios/i);
    await auditar(page, 'memoria');
    await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'memoria noche');
  });

  test('la memoria vacía: dice para qué servirá', async ({ page }) => {
    await servidor(page);
    await aLaCapilla(page);
    await page.locator('#capJuntos').click();
    await page.getByRole('button', { name: /Rosarios ya rezados/ }).click();
    await expect(cap(page)).toContainText('Aquí quedarán los Rosarios que recéis juntos, para dar gracias por ellos.');
  });

  test('dentro del Rosario: «Rezar otro misterio» siempre a mano si el mío ya está rezado', async ({ page }) => {
    const hecho = { numero: 3, rezado: true, con: [], ya_rezado_por: null };
    const recibido = await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ rezados: [3], mis: [hecho] }) },
      'POST /api/rosarios/7/otro': { estado: 200, datos: UNIDA({ rezados: [3], mis: [hecho, { numero: 4, rezado: false, con: [], ya_rezado_por: null }] }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page)).toContainText('1 de 5 misterios rezados');
    await page.getByRole('button', { name: 'Rezar otro misterio' }).click();
    await expect(page.locator('.ros-cuenta-btn')).toHaveCount(12);
    expect(recibido.filter(x => x.clave === 'POST /api/rosarios/7/otro')).toHaveLength(1);
  });

  test('dentro del Rosario: sin «Rezar otro misterio» si aún tengo uno, si está completo o si se cerró', async ({ page }) => {
    let datos = UNIDA();
    await servidor(page, { 'GET /api/rosarios/7': () => ({ estado: 200, datos }) });
    await abrirRosarioViviente(page);
    await expect(page.getByRole('button', { name: 'Rezar mi misterio' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Rezar otro misterio' })).toHaveCount(0);
    datos = UNIDA({ rezados: [1, 2, 3, 4, 5], completo: true, mis: [{ numero: 3, rezado: true, con: [], ya_rezado_por: null }] });
    await abrir(page, { ruta: '/?aviso=rosario%3A7', esperar: false });
    await expect(cap(page)).toContainText('¡Rosario completo!');
    await expect(page.getByRole('button', { name: 'Rezar otro misterio' })).toHaveCount(0);
  });

  // ---------- Tarea 5 ----------
  const FAMILIA = n => Array.from({ length: n }, (_, k) => ({ id: k + 2, nombre: `Persona${k + 2}` }));
  const PLAZO = r => { const h = new URL(r.url()).searchParams.get('horas'); return { estado: 200, datos: { cierre: h === '168' ? '2026-12-09T13:00:00Z' : '2026-12-03T19:00:00Z' } }; };
  const empezarConvocar = async (page, texto = 'Por mi madre, que la operan el jueves') => {
    await comoMiembro(page);
    await abrir(page, { esperar: false });
    await page.click('#navCapilla'); await expect(cap(page)).toBeVisible();
    await page.locator('#capJuntos').click();
    await page.getByRole('button', { name: /Rosario viviente/ }).click();
    await expect(cap(page)).toContainText('Paso 1 de 3');
    await page.locator('#capTexto').fill(texto);
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(cap(page)).toContainText('Paso 2 de 3');
  };

  test('convocar: tamaño propuesto por los invitados y la serie del día', async ({ page }) => {
    await servidor(page, { 'GET /api/familia': { estado: 200, datos: FAMILIA(11) }, 'GET /api/rosarios/plazo': PLAZO });
    await empezarConvocar(page);
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(cap(page)).toContainText('Paso 3 de 3');
    await expect(cap(page)).toContainText('Cada uno rezará un misterio desde su casa, cuando pueda.');
    await expect(page.locator('.cap-pie-fijo')).toHaveText('Convocar el Rosario');   // fijo, solo el botón
    await expect(page.getByLabel('El Rosario completo (20 misterios)')).toBeChecked();
    await expect(cap(page)).toContainText('Con 20 misterios suele venir bien más tiempo');
    await page.getByRole('button', { name: 'Volver' }).click();
    await page.getByLabel('Elegir personas').check();
    for (const n of ['Persona2', 'Persona3', 'Persona4']) await page.getByLabel(n).check();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.getByLabel('Un Rosario (5 misterios)')).toBeChecked();
    await expect(page.getByLabel('Misterios gloriosos')).toBeChecked();
    await page.getByLabel('Misterios dolorosos').check();
    await expect(page.getByText('Con 20 misterios suele venir bien más tiempo')).toBeHidden();
    await auditar(page, 'convocar paso 3');
    await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'convocar paso 3 noche');
  });

  test('convocar: plazo con la hora real, sin hablar de horas, y enviar', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/familia': { estado: 200, datos: FAMILIA(3) }, 'GET /api/rosarios/plazo': PLAZO,
      'POST /api/rosarios': { estado: 201, datos: { id: 7, peticion_id: 5 } }, 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ mio: true, convoca: { quedan: 5, puede_ayuda: true, puede_alargar: true } }) } });
    await empezarConvocar(page);
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.getByLabel('Un día')).toBeChecked();
    await expect(cap(page)).toContainText('Termina mañana a las 20:00');
    await page.getByLabel('Una semana').check();
    await expect(cap(page)).toContainText('Termina el miércoles 9 a las 14:00');
    expect(recibido.some(x => x.clave === 'GET /api/rosarios/plazo' && x.busqueda === '?horas=168')).toBe(true);
    await page.getByLabel('Elegir fecha').check();
    const fecha = page.getByLabel('Día del cierre');
    await expect(fecha).toHaveAttribute('min', '2026-12-03');
    await expect(fecha).toHaveAttribute('max', '2027-01-01');
    await page.getByLabel('Un día').check();
    await expect(cap(page)).not.toContainText(/\bhoras?\b/);
    await page.getByRole('button', { name: 'Convocar el Rosario' }).click();
    await expect(page.locator('#capT')).toHaveText('Rosario de la familia');
    expect(JSON.parse(recibido.find(x => x.clave === 'POST /api/rosarios').cuerpo)).toEqual({ texto: 'Por mi madre, que la operan el jueves', para: { todos: true }, anonima: false, misterios: 5, serie: 'gloriosos', plazo: { horas: 24 } });
  });

  test('convocar: con dos abiertos se dice con calma', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/plazo': PLAZO, 'POST /api/rosarios': { estado: 429, datos: { error: 'muchos-rosarios' } } });
    await empezarConvocar(page);
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Convocar el Rosario' }).click();
    await expect(cap(page)).toContainText('Ya tienes dos Rosarios abiertos. Cuando se cierre uno, podrás convocar otro.');
  });

  test('quien convoca ve cuántos quedan, pide ayuda una vez y alarga', async ({ page }) => {
    let veces = 0, datos = UNIDA({ mio: true, convoca: { quedan: 3, puede_ayuda: true, puede_alargar: true } });
    const recibido = await servidor(page, { 'GET /api/rosarios/7': () => ({ estado: 200, datos }),
      'POST /api/rosarios/7/ayuda': async () => { veces++; await new Promise(x => setTimeout(x, 300)); return { estado: 200, datos: { ...datos, convoca: { quedan: 3, puede_ayuda: false, puede_alargar: true } } }; },
      'POST /api/rosarios/7/alargar': { estado: 200, datos: UNIDA({ mio: true, convoca: { quedan: 3, puede_ayuda: false, puede_alargar: false } }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page)).toContainText('Quedan 3 misterios por rezar');
    await page.getByRole('button', { name: 'Pedir ayuda para terminarlo' }).dblclick();
    await expect(cap(page)).toContainText('Has pedido ayuda. Mañana podrás volver a pedirla.');
    expect(veces).toBe(1);
    await page.getByRole('button', { name: 'Alargar el plazo' }).click();
    await page.getByRole('button', { name: 'Un día más' }).click();
    await expect(page.getByRole('button', { name: 'Alargar el plazo' })).toHaveCount(0);   // sale cuando contesta el servidor
    expect(JSON.parse(recibido.find(x => x.clave === 'POST /api/rosarios/7/alargar').cuerpo)).toEqual({ horas: 24 });
  });

  test('cerrado: quien convoca puede dar gracias', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ mio: true, abierto: false, rezados: [1, 2], convoca: { quedan: 3, puede_ayuda: false, puede_alargar: false } }) },
      'GET /api/peticiones/5': { estado: 200, datos: { id: 5, estado: 'pide', texto: 'Por mi madre', respuesta: null, autor: 'Ana', mia: true, para: { todos: true }, velas: 1, vela_hoy: false, quienes: [], creada_en: '2026-12-01T08:00:00Z', gracias_en: null, rosario_id: 7 } } });
    await abrirRosarioViviente(page);
    await expect(cap(page)).not.toContainText('Quedan');
    await page.getByRole('button', { name: 'Dar gracias' }).click();
    await expect(page.locator('#capT')).toHaveText('Tu petición');
    await expect(page.getByRole('button', { name: /Dar gracias/ }).first()).toBeVisible();
  });

  // ---------- Tarea 6 ----------
  test('Hoy recuerda con discreción el misterio pendiente', async ({ page }) => {
    let lista = [{ id: 7, peticion_id: 5, abierto: true, misterio_pendiente: true }];
    await servidor(page, { 'GET /api/rosarios': () => ({ estado: 200, datos: lista }), 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await comoMiembro(page);
    await abrir(page);
    const linea = page.getByRole('button', { name: /Tienes un misterio en La capilla/ });
    await expect(linea).toBeVisible();
    await linea.click();
    await expect(page.locator('#capT')).toHaveText('Rosario de la familia');
  });

  test('con una novena y un misterio a la vez, Hoy recuerda los dos, responda antes quien responda', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [{ clave: 'i-3', tipo: 'intencion', unido: true, terminada: false, dia: 4 }] },
      'GET /api/rosarios': async () => { await new Promise(x => setTimeout(x, 400)); return { estado: 200, datos: [{ id: 7, peticion_id: 5, abierto: true, misterio_pendiente: true }] }; } });
    await comoMiembro(page); await abrir(page);
    await expect(page.getByRole('button', { name: 'Tu novena Hoy toca el día 4, en La capilla' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Rosario viviente Tienes un misterio en La capilla' })).toHaveCount(1);
  });

  test('sin misterio pendiente, sin ser miembro o sin red, Hoy no dice nada', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/rosarios': { estado: 200, datos: [{ id: 7, peticion_id: 5, abierto: true, misterio_pendiente: false }] } });
    await comoMiembro(page);
    await abrir(page);
    await page.waitForTimeout(500);
    await expect(page.getByText('Tienes un misterio en La capilla')).toHaveCount(0);
    expect(recibido.some(x => x.clave === 'GET /api/rosarios')).toBe(true);
  });

  test('quien no es de La capilla no pregunta por los Rosarios', async ({ page }) => {
    const recibido = await servidor(page);
    await abrir(page);
    await page.waitForTimeout(500);
    expect(recibido.some(x => x.clave === 'GET /api/rosarios')).toBe(false);
  });

  test('sin red, Hoy sigue igual', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios': 'cortar' });
    await comoMiembro(page);
    await abrir(page);
    await page.waitForTimeout(500);
    await expect(page.getByText('Tienes un misterio en La capilla')).toHaveCount(0);
    await expect(page.locator('#home')).not.toContainText(/\b(null|undefined|NaN)\b/);
  });

  // ---------- Revisión final ----------
  test('tras convocar, «atrás» vuelve a «Rezar juntos», de donde se venía', async ({ page }) => {
    await servidor(page, { 'GET /api/familia': { estado: 200, datos: FAMILIA(3) }, 'GET /api/rosarios/plazo': PLAZO,
      'POST /api/rosarios': { estado: 201, datos: { id: 7, peticion_id: 5 } }, 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ mio: true, convoca: { quedan: 5, puede_ayuda: true, puede_alargar: true } }) } });
    await empezarConvocar(page);
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Convocar el Rosario' }).click();
    await expect(page.locator('#capT')).toHaveText('Rosario de la familia');
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(page.locator('#capT')).toHaveText('Rezar juntos');
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(page.locator('#capJuntos')).toBeVisible();
  });

  test('tras rezar, «Volver al Rosario» y «atrás» no reabren las cuentas', async ({ page }) => {
    let datos = UNIDA();
    await servidor(page, { 'GET /api/rosarios/7': () => ({ estado: 200, datos }), 'POST /api/rosarios/7/rezado': () => { datos = UNIDA({ rezados: [3], mis: [{ numero: 3, rezado: true, con: [], ya_rezado_por: null }] }); return { estado: 200, datos }; } });
    await abrirMisterio(page); await rezarTodas(page);
    await page.getByRole('button', { name: 'Rezado' }).click();
    await page.getByRole('button', { name: 'Volver al Rosario' }).click();
    await expect(page.locator('#capT')).toHaveText('Rosario de la familia');
    await page.goBack();
    await expect(page.locator('.ros-cuenta-btn')).toHaveCount(0);
    await page.evaluate(() => capIr('misterio', { id: 7, numero: 3 }));
    await expect(cap(page)).toContainText('Ya has rezado este misterio. Gracias por acompañar.');
    await expect(page.locator('.ros-cuenta-btn')).toHaveCount(0);
  });

  test('la pantalla deja de mantenerse encendida al salir con el «atrás» del móvil', async ({ page }) => {
    await page.addInitScript(() => { window.__luz = { pedidas: 0, sueltas: 0 };
      Object.defineProperty(navigator, 'wakeLock', { value: { request: () => { window.__luz.pedidas++; return Promise.resolve({ release() { window.__luz.sueltas++; return Promise.resolve(); } }); } } }); });
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirMisterio(page);
    await expect.poll(() => page.evaluate(() => window.__luz.pedidas)).toBe(1);
    await page.goBack();
    await expect(page.locator('#capT')).toHaveText('Rosario de la familia');
    await expect.poll(() => page.evaluate(() => window.__luz.sueltas)).toBe(1);
  });

  test('misterio: al volver de otra app la pantalla sigue encendida, y al salir se suelta', async ({ page }) => {
    await luzFalsa(page);
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirMisterio(page);
    await expect.poll(() => encendidas(page)).toBe(1);
    await otraApp(page);
    await expect.poll(() => encendidas(page)).toBe(1);
    await page.goBack();
    await expect(page.locator('#capT')).toHaveText('Rosario de la familia');
    await expect.poll(() => encendidas(page)).toBe(0);
    await otraApp(page);   // fuera del misterio ya no se pide
    await page.waitForTimeout(200); expect(await encendidas(page)).toBe(0);
  });

  test('alargar: un doble toque hace una sola llamada y no da un error falso', async ({ page }) => {
    let veces = 0;
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ mio: true, convoca: { quedan: 3, puede_ayuda: false, puede_alargar: true } }) },
      'POST /api/rosarios/7/alargar': async () => { veces++; await new Promise(x => setTimeout(x, 300)); return veces > 1 ? { estado: 409, datos: { error: 'ya-alargado' } } : { estado: 200, datos: UNIDA({ mio: true, convoca: { quedan: 3, puede_ayuda: false, puede_alargar: false } }) }; } });
    await abrirRosarioViviente(page);
    await page.getByRole('button', { name: 'Alargar el plazo' }).click();
    await page.getByRole('button', { name: 'Un día más' }).dblclick();
    await expect(page.getByRole('button', { name: 'Alargar el plazo' })).toHaveCount(0);
    expect(veces).toBe(1);
    await expect(cap(page)).not.toContainText('No se ha podido');
  });

  test('si lo ofreces tú por lo que pidió otra persona, dice «lo ofreces tú», no tu nombre (Versiono)', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ de_otro: true, propia: false, mio: true, autor: 'Ana', ofrece: 'Bea' }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page).locator('.ros-lo-inicio')).toContainText('Lo pidió Ana · lo ofreces tú');
    await expect(cap(page).locator('.ros-lo-inicio')).not.toContainText('Bea');
  });

  test('T154: si el Rosario lo pediste tú, dice «Lo pediste tú», no tu nombre (Textio)', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ mio: true, autor: 'Carmen' }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page).locator('.ros-lo-inicio')).toContainText('Lo pediste tú');
    await expect(cap(page).locator('.ros-lo-inicio')).not.toContainText('Carmen');
  });

  test('cerrado sin ningún misterio rezado: nada de «0 misterios»', async ({ page }) => {
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ abierto: false, rezados: [] }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page)).toContainText('Gracias por uniros en oración.');
    await expect(cap(page)).not.toContainText(/0 misterios|ningún misterio/);
  });

  // ---------- T154 (A158 y A159, 2 ene 2027): una intención «Recién llegada» en el Rosario ----------
  const FILA = (extra = {}) => ({ id: 7, peticion_id: 5, abierto: true, misterio_pendiente: false, unido: true, texto: 'Por mi madre, que la operan el jueves', autor: 'Ana',
    misterios: 5, serie: 'dolorosos', rezados: 1, mis_rezados: [3], cierre_en: CIERRE, cerrado_en: null, ...extra });
  const NUEVAS = [{ texto: 'Por mi madre, que la operan el jueves', autor: 'Ana', mia: false }, { texto: 'Por mi hermano, que busca trabajo', autor: 'Bea', mia: false, nueva: true }];
  const hace = h => new Date(HOY.getTime() - h * 36e5).toISOString();
  const conVistos = (page, o) => page.addInitScript(o => { if (!localStorage.getItem('pl-int-vistos')) localStorage.setItem('pl-int-vistos', JSON.stringify(o)); }, o);

  test('T154: sin nada guardado en el móvil, desde el aviso se pide lo del último día; si no, nada es «recién llegada»', async ({ page }) => {
    const recibido = await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirRosarioViviente(page);
    await expect(cap(page).locator('.ros-lista li')).toHaveCount(1);
    expect(recibido.find(x => x.clave === 'GET /api/rosarios/7').busqueda).toBe(`?visto=${encodeURIComponent(hace(24))}`);
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem('pl-int-vistos'))))['ros:7'].v).toBe(hace(24));
    // Sin venir del aviso, la primera vez no se pide nada y se apunta desde ahora.
    await page.evaluate(() => { localStorage.removeItem('pl-int-vistos'); capIr('juntos'); }); await page.evaluate(() => capIr('rosario', { id: 7 }));
    await expect(cap(page).locator('.ros-lista li')).toHaveCount(1);
    expect(recibido.filter(x => x.clave === 'GET /api/rosarios/7').at(-1).busqueda).toBe('');
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem('pl-int-vistos'))))['ros:7'].v).toBe(hace(1));   // el borde del servidor, no el reloj
    await expect(cap(page)).not.toContainText('Intención nueva');
  });

  test('T154: la intención recién llegada brilla en la corona y en la lista, con «Intención nueva», y la marca sigue al volver pronto', async ({ page }) => {
    await conVistos(page, { 'ros:7': { v: hace(5) } });
    const recibido = await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ intenciones: NUEVAS }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page).locator('.ros-lista li.recien')).toHaveCount(1);
    expect(recibido.find(x => x.clave === 'GET /api/rosarios/7').busqueda).toBe(`?visto=${encodeURIComponent(hace(5))}`);
    await expect(cap(page).locator('.ros-lista li.recien')).toContainText('Por mi hermano, que busca trabajo');
    await expect(cap(page).locator('.ros-lista li.recien small')).toHaveText('Bea · Intención nueva');
    await expect(cap(page).locator('.ros-corona .ros-rosa.recien')).toHaveCount(1);
    await expect(cap(page).locator('.ros-lista li.recien')).toBeInViewport();   // desde el aviso, a la intención nueva
    let g = await page.evaluate(() => JSON.parse(localStorage.getItem('pl-int-vistos')));
    expect(g['ros:7']).toEqual({ v: hace(5), a: HOY.toISOString(), c: hace(1) });
    await auditar(page, 'Rosario con una intención recién llegada');
    // Al volver enseguida, la marca se pide igual: no se quita al abrir.
    await page.goBack(); await expect(page.locator('#capT')).not.toHaveText('Rosario de la familia');
    await page.evaluate(() => capIr('rosario', { id: 7 }));
    await expect(cap(page).locator('.ros-lista li.recien')).toHaveCount(1);
    expect(recibido.filter(x => x.clave === 'GET /api/rosarios/7').at(-1).busqueda).toBe(`?visto=${encodeURIComponent(hace(5))}`);
    g = await page.evaluate(() => JSON.parse(localStorage.getItem('pl-int-vistos')));
    expect(g['ros:7'].v).toBe(hace(5));
  });

  test('T154: al volver pasada una hora de verla, lo ya visto deja de ser «recién llegada»', async ({ page }) => {
    await conVistos(page, { 'ros:7': { v: hace(5), a: hace(2) } });
    const recibido = await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA() } });
    await abrirRosarioViviente(page);
    await expect(cap(page).locator('.ros-lista li')).toHaveCount(1);
    expect(recibido.find(x => x.clave === 'GET /api/rosarios/7').busqueda).toBe(`?visto=${encodeURIComponent(hace(3))}`);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-int-vistos'))['ros:7'])).toEqual({ v: hace(3), c: hace(1) });
  });

  test('T154: a quien pidió el Rosario, «Lo nuevo» le dice «en tu Rosario», como el aviso', async ({ page }) => {
    await conVistos(page, { 'ros:7': { v: hace(5) } });
    await servidor(page, { 'GET /api/rosarios': { estado: 200, datos: [FILA({ intencion_nueva: true, tuyo: true })] }, 'GET /api/novenas': { estado: 200, datos: [] } });
    await comoMiembro(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await page.click('#navCapilla'); await page.getByRole('button', { name: 'Hay algo nuevo' }).click();
    await expect(page.locator('#capNuevo .cap-nuevo-linea')).toHaveText(/Una intención nueva en tu Rosario/);
  });

  test('T154: la marca sigue si la pantalla se repinta con lo que contesta el servidor al unirse o escribir', async ({ page }) => {
    await conVistos(page, { 'ros:7': { v: hace(5) } });
    await servidor(page, { 'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ intenciones: NUEVAS }) } });
    await abrirRosarioViviente(page);
    await expect(cap(page).locator('.ros-lista li.recien')).toHaveCount(1);
    // La respuesta de unirse o de guardar la intención llega sin marcas: se conservan las de la carga.
    const sin = NUEVAS.map(({ nueva, ...i }) => i);
    expect(await page.evaluate(l => { intConservar('ros:7', l, false); return l.map(i => !!i.nueva); }, sin)).toEqual([false, true]);
  });

  test('T154: «Lo nuevo» dice dónde ha llegado una intención, nunca qué ni quién, y lleva a ese Rosario; «Rezar juntos» también lo dice', async ({ page }) => {
    await conVistos(page, { 'ros:7': { v: hace(5) } });
    const recibido = await servidor(page, {
      'GET /api/rosarios': req => ({ estado: 200, datos: [FILA(new URL(req.url()).searchParams.get('vistos') ? { intencion_nueva: true } : {})] }),
      'GET /api/novenas': { estado: 200, datos: [] },
      'GET /api/rosarios/7': { estado: 200, datos: UNIDA({ intenciones: NUEVAS }) },
    });
    await comoMiembro(page);
    await abrir(page, { ruta: '/?capilla=1' });
    await page.click('#navCapilla'); await expect(cap(page)).toBeVisible();
    await expect(page.locator('#navCapilla .nav-num')).toHaveText('1');
    await expect(page.locator('#capJuntos')).toHaveAttribute('aria-label', 'Rezar juntos, ha llegado una intención nueva');
    await page.getByRole('button', { name: 'Hay algo nuevo' }).click();
    const linea = page.locator('#capNuevo .cap-nuevo-linea');
    await expect(linea).toHaveCount(1);
    await expect(linea).toHaveText(/Una intención nueva en el Rosario que pidió Ana/);
    await expect(page.locator('#capNuevo')).not.toContainText(/hermano|Bea/);
    const pedida = recibido.find(x => x.clave === 'GET /api/rosarios' && x.busqueda);
    expect(JSON.parse(new URLSearchParams(pedida.busqueda).get('vistos'))).toEqual({ 7: hace(5) });
    await linea.click();
    await expect(cap(page).locator('.ros-lista li.recien')).toHaveCount(1);
    await expect(page.locator('#navCapilla .nav-num')).toBeHidden();   // ya se ha visto: deja de contar
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Hay algo nuevo' })).toHaveCount(0);
    await page.locator('#capJuntos').click();
    await expect(cap(page).locator('.ros-fila')).toContainText('Una intención nueva');
    await cap(page).locator('.ros-fila').click();   // la fila también lleva a la intención nueva (Sesento)
    await expect(cap(page).locator('.ros-lista li.recien')).toBeInViewport();
    // Entera por encima de la barra fija, no debajo de ella (Versiono y Experiencio)
    await expect.poll(() => page.evaluate(() => document.querySelector('.ros-lista li.recien').getBoundingClientRect().bottom <= document.getElementById('bar').getBoundingClientRect().top)).toBe(true);
  });
});

// ---------- La pantalla encendida al rezar (T40) ----------
// Imita al móvil: al irse a otra app el sistema apaga la luz concedida, y la app tiene que volver a pedirla.
function luzFalsa(page) {
  return page.addInitScript(() => { window.__luces = new Set();
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { const l = { release: async () => { window.__luces.delete(l); } }; window.__luces.add(l); return l; } } }); });
}
const encendidas = page => page.evaluate(() => window.__luces.size);
const otraApp = page => page.evaluate(() => {
  const ver = v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
  ver('hidden'); window.__luces.clear(); ver('visible');
});
test.describe('La pantalla no se apaga al rezar', () => {
  const rezos = {
    'orar': page => page.evaluate(() => { abrirOrar(5); }),
    'el Rosario': page => page.evaluate(() => { abrirRosario(); }),
    'la novena': page => page.evaluate(() => { nvTextos('navidad').then(t => abrirNovena({ id: 'navidad', desde: '2026-12-16', dia: 1 }, t)); }),
  };
  for (const [nombre, entrar] of Object.entries(rezos)) test(`${nombre}: vuelve a encenderse al regresar de otra app, y al salir se suelta`, async ({ page }) => {
    await luzFalsa(page); await abrir(page);
    await entrar(page); await expect(page.locator('#orar')).toBeVisible();
    await expect.poll(() => encendidas(page)).toBe(1);
    await otraApp(page); await expect.poll(() => encendidas(page)).toBe(1);
    await page.click('#ovX'); await expect(page.locator('#orar')).toBeHidden();
    await expect.poll(() => encendidas(page)).toBe(0);
    await otraApp(page); await page.waitForTimeout(200); expect(await encendidas(page)).toBe(0);
  });
});

// ---------- Calendario y Ajustes como pantallas (boceto aprobado el 22 dic) ----------
test.describe('Calendario y Ajustes', () => {
  test('«Más» abre el calendario como pantalla: la barra sigue a la vista y no hay «×»', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn');
    await expect(page.locator('#moreT')).toHaveText('Calendario');
    await expect(page.locator('#moreX')).toHaveCount(0);
    await expect(page.locator('#moreBtn')).toHaveAttribute('aria-current', 'page');
    // Se marca «Más», no «Hoy».
    const color = sel => page.locator(sel).evaluate(e => getComputedStyle(e).color);
    expect(await color('#moreBtn')).not.toBe(await color('#navToday'));
    expect(await color('#navToday')).toBe(await color('#shareBtn'));
    // La barra de abajo se ve y se puede tocar: «Hoy» vuelve a la portada.
    const hoy = page.locator('#navToday'); await expect(hoy).toBeVisible();
    const caja = await hoy.boundingBox();
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('#navToday') !== null, [caja.x + caja.width / 2, caja.y + caja.height / 2])).toBe(true);
    // El calendario ya no lleva los ajustes.
    await expect(page.locator('#more [data-noche]')).toHaveCount(0);
    await expect(page.locator('#more #tabRead')).toHaveCount(0);
    await hoy.click();
    await expect(page.locator('#more')).toBeHidden();
    await expect(page.locator('#moreBtn')).not.toHaveAttribute('aria-current', 'page');
  });

  test('la rueda abre los Ajustes por apartados; «‹» y el «atrás» del móvil vuelven', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn');
    const rueda = page.getByRole('button', { name: 'Ajustes' });
    const t = await rueda.boundingBox(); expect(t.width).toBeGreaterThanOrEqual(44); expect(t.height).toBeGreaterThanOrEqual(44);
    await rueda.click();
    await expect(page.locator('#ajustesT')).toHaveText('Ajustes');
    for (const h of ['Lectura', 'Aspecto']) await expect(page.locator('#ajustes').getByRole('heading', { name: h })).toBeVisible();
    await expect(page.locator('#ajustes').getByRole('heading', { name: 'Lo tuyo, a salvo' })).toHaveCount(0);   // pasa al perfil (23 dic)
    await expect(page.getByRole('group', { name: 'Forma de leer' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Modo noche' })).toBeVisible();
    await page.getByRole('button', { name: 'Volver al calendario' }).click();
    await expect(page.locator('#ajustes')).toBeHidden();
    await expect(page.locator('#moreT')).toBeVisible();
    await page.click('#ajustesBtn');
    await page.goBack();
    await expect(page.locator('#ajustes')).toBeHidden();
    await expect(page.locator('#more')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#more')).toBeHidden();
    await expect(page.locator('#home')).toBeVisible();
  });

  test('desde Ajustes, la barra lleva a otra parte y cierra las dos pantallas', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn'); await page.click('#ajustesBtn');
    await page.click('#shareBtn');
    await expect(page.locator('#ajustes')).toBeHidden();
    await expect(page.locator('#more')).toBeHidden();
    await expect(page.locator('#share')).toBeVisible();
  });

  test('Escape cierra los Ajustes y después el calendario', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn'); await page.click('#ajustesBtn');
    await page.keyboard.press('Escape');
    await expect(page.locator('#ajustes')).toBeHidden(); await expect(page.locator('#more')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#more')).toBeHidden();
  });

  // ---------- Revisión del cambio ----------
  test('abrir el calendario desde un «próximo evento» conserva el día elegido', async ({ page }) => {
    await abrir(page);
    await page.evaluate(() => { cal.key = '2027-01'; cal.sel = '2027-01-05'; abrirCalendario(); });
    await expect(page.locator('#calTitle')).toContainText(/enero/i);
    await page.keyboard.press('Escape');
    await page.click('#moreBtn');
    await expect(page.locator('#calTitle')).toContainText(/diciembre/i);
  });

  test('lo que queda tapado no recibe el foco ni el lector de pantalla', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn');
    for (const s of ['#hero', '#home', 'footer']) await expect(page.locator(s)).toHaveAttribute('inert', '');
    await expect(page.locator('.tabbar')).not.toHaveAttribute('inert', '');
    await page.click('#ajustesBtn');
    await expect(page.locator('#more')).toHaveAttribute('inert', '');
    await page.goBack();
    await expect(page.locator('#more')).not.toHaveAttribute('inert', '');
    await expect(page.locator('#ajustesBtn')).toBeFocused();
    await page.goBack();
    for (const s of ['#hero', '#home', 'footer']) await expect(page.locator(s)).not.toHaveAttribute('inert', '');
  });

  test('dos toques seguidos en la barra no dejan pasos huérfanos en el historial', async ({ page }) => {
    await abrir(page);
    await page.click('#moreBtn'); await page.click('#ajustesBtn');
    await page.evaluate(() => { $('#shareBtn').click(); $('#shareBtn').click(); });
    await expect(page.locator('#share')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#share')).toBeHidden();
    expect(await page.evaluate(() => history.state && history.state.hoja)).toBeFalsy();
  });

  test('desde el lector, ir a un día del calendario no deja un «atrás» vacío', async ({ page }) => {
    await abrir(page);
    await page.click('#leerBtn'); await page.click('#moreBtn'); await page.click('#ajustesBtn');
    await page.evaluate(() => goDay('2026-12-15'));
    await expect(page.locator('#home')).toBeVisible();
    await expect.poll(() => page.evaluate(() => history.state && (history.state.leer || history.state.hoja))).toBeFalsy();
  });
});

// Novenas, parte 3 (24 dic): la novena en La capilla. El servidor es falso; los textos, una copia revisada de San José.
test.describe('La capilla · Novenas', () => {
  const ANA = { nombre: 'Ana', estado: 'aprobado', es_admin: false };
  const NUMEROS0 = { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 };
  const SJ = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'novenas', 'san-jose.json'), 'utf8'));
  const NAV = (extra = {}) => ({ clave: 'navidad-2026', tipo: 'calendario', textos: 'navidad', nombre: 'Novena de Navidad', desde: '2026-12-16',
    hasta: '2026-12-24', dia: 3, terminada: false, personas: 2, unido: false, mia: false, autor: null,
    intenciones: [{ texto: 'Por la paz en casa', autor: 'Luis', mia: false }, { texto: 'Por un trabajo', autor: null, mia: false }], ...extra });
  const INT = (extra = {}) => ({ clave: 'int-9', tipo: 'intencion', textos: 'por-una-intencion', nombre: 'Novena por una intención', desde: '2026-12-17',
    hasta: '2026-12-25', dia: 2, terminada: false, personas: 3, unido: true, mia: false, autor: 'Bea',
    intenciones: [{ texto: 'Por mi padre, que lo operan', autor: 'Bea', mia: false }], ...extra });
  const HOY_NOV = new Date('2026-12-18T10:00:00+01:00');
  async function servidor(page, extra = {}, textos = { navidad: true, 'por-una-intencion': true }) {
    const recibido = [];
    const rutas = {
      'GET /api/yo': { estado: 200, datos: ANA },
      'GET /api/peticiones': { estado: 200, datos: [] },
      'GET /api/capilla': { estado: 200, datos: { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: NUMEROS0 } },
      'POST /api/capilla/vista': { estado: 204 },
      'GET /api/familia': { estado: 200, datos: [{ id: 2, nombre: 'Bea' }, { id: 3, nombre: 'Luis' }] },
      'GET /api/grupos': { estado: 200, datos: [] },
      'GET /api/rosarios': { estado: 200, datos: [] },
      'GET /api/novenas': { estado: 200, datos: [NAV()] },
      ...extra,
    };
    await page.route('**/api/**', async r => {
      const url = new URL(r.request().url()), clave = r.request().method() + ' ' + url.pathname + (url.searchParams.get('terminadas') === '1' ? '?terminadas=1' : '');
      recibido.push({ clave, cuerpo: r.request().postData() });
      let resp = rutas[clave];
      if (typeof resp === 'function') resp = await resp(r.request());
      if (resp === 'cortar') return r.abort('internetdisconnected');
      if (!resp) resp = { estado: 404, datos: { error: 'no-existe' } };
      return r.fulfill({ status: resp.estado, contentType: 'application/json', body: resp.datos === undefined ? '' : JSON.stringify(resp.datos) });
    });
    await page.route('**/data/novenas/*.json', r => {
      const id = r.request().url().split('/data/novenas/')[1].split('.json')[0];
      if (!(id in textos)) return r.fulfill({ status: 404, body: 'no' });
      const nombre = id === 'por-una-intencion' ? 'Novena por una intención' : 'Novena de Navidad';
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...SJ, id, nombre, revisado: textos[id] }) });
    });
    return recibido;
  }
  const comoMiembro = page => page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
  const abrirNovena = async (page, clave = 'navidad-2026') => {
    await comoMiembro(page);
    await abrir(page, { ruta: '/?aviso=' + encodeURIComponent('novena:' + clave), esperar: false, hoy: HOY_NOV });
    await expect(page.locator('#capilla')).toBeVisible();
  };
  const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const auditar = async (page, donde) => {
    await page.waitForTimeout(400); await page.evaluate(AXE);
    const fallos = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }))
      .violations.map(v => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    expect(fallos, donde).toEqual([]);
  };
  const cap = page => page.locator('#capilla');

  test('el aviso novena:navidad-2026 abre la novena; «Me uno» con un toque y una sola llamada', async ({ page }) => {
    let veces = 0;
    const recibido = await servidor(page, { 'POST /api/novenas/navidad-2026/unirme': async () => {
      veces++; await new Promise(x => setTimeout(x, 300)); return { estado: 200, datos: NAV({ unido: true, personas: 3 }) }; } });
    await abrirNovena(page);
    await expect(page.locator('#capT')).toHaveText('Novena de Navidad');
    await expect(cap(page)).toContainText('Día 3 de 9');
    await expect(cap(page)).toContainText('La rezan 2 personas');
    await expect(cap(page)).toContainText('Puedes unirte cualquier día y empezar desde ese día.');
    await expect(cap(page)).not.toContainText(/faltan|perdido|sin rezar/i);
    await auditar(page, 'novena, invitación');
    await page.getByRole('button', { name: 'Me uno' }).dblclick();
    await expect(cap(page)).toContainText('Estás unido');
    await expect(cap(page)).toContainText('La rezan 3 personas');
    await expect(page.getByRole('button', { name: 'Rezar el día 3' })).toBeVisible();
    expect(veces).toBe(1);
    expect(recibido.filter(x => x.clave === 'POST /api/novenas/navidad-2026/unirme')).toHaveLength(1);
  });

  test('rezar el día desde La capilla: se guarda solo en el móvil y vuelve a la novena', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ unido: true })] } });
    await abrirNovena(page);
    await page.getByRole('button', { name: 'Rezar el día 3' }).click();
    await expect(page.locator('#capT')).toHaveText('Día 3 de 9');
    await expect(cap(page)).toContainText(SJ.dias[2].cita);
    await expect(cap(page)).toContainText('Rezamos por');
    await expect(cap(page)).toContainText('Por la paz en casa');
    await auditar(page, 'novena, rezar un día');
    await page.getByRole('button', { name: 'Amén · Día 3 rezado' }).click();
    await expect(page.locator('#capT')).toHaveText('Novena de Navidad');
    await expect(cap(page)).toContainText('Día 3 rezado. Gracias por rezar con la familia.');
    await expect(cap(page)).toContainText('Hoy ya has rezado el día 3.');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-novenas')))).toEqual({ 'navidad-2026': [3] });
  });

  test('T154: «Avisaremos» no sale al cambiar la intención ni siendo la única persona en la novena (Versiono)', async ({ page }) => {
    const con = t => NAV({ unido: true, personas: 1, intenciones: [{ texto: t, autor: 'Carmen', mia: true }] });
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ unido: true, personas: 1, intenciones: [] })] },
      'PUT /api/novenas/navidad-2026/intencion': r => ({ estado: 200, datos: con(JSON.parse(r.postData()).texto) }) });
    await abrirNovena(page);
    await page.getByRole('button', { name: 'Añadir mi intención' }).click();
    await page.getByLabel('Tu intención').fill('Por mis hijos');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(cap(page).locator('.nv-ints li')).toContainText('Por mis hijos');
    await expect(page.locator('#capMsg')).not.toContainText('Avisaremos');   // sola en la del calendario: no hay a quién
  });

  test('las intenciones: las de todos pesan igual; añadir la mía «sin mi nombre», cambiarla y quitarla', async ({ page }) => {
    const mia = NAV({ unido: true, intenciones: [...NAV().intenciones, { texto: 'Por mis hijos', autor: null, mia: true }] });
    const recibido = await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ unido: true })] },
      'PUT /api/novenas/navidad-2026/intencion': { estado: 200, datos: mia }, 'DELETE /api/novenas/navidad-2026/intencion': { estado: 200, datos: NAV({ unido: true }) } });
    await abrirNovena(page);
    const lista = cap(page).locator('.nv-ints li');
    await expect(lista).toHaveText([/Por la paz en casa.*Luis/, /Por un trabajo.*Alguien de la familia/]);
    await page.getByRole('button', { name: 'Añadir mi intención' }).click();
    await page.getByLabel('Tu intención').fill('Por mis hijos');
    await page.getByLabel('Sin mi nombre').check();
    await auditar(page, 'novena, añadir intención');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(lista).toHaveCount(3);
    await expect(lista.nth(2)).toContainText('Por mis hijos');
    await expect(lista.nth(2)).toContainText('Tú, sin tu nombre');
    await expect(page.getByRole('button', { name: 'Añadir mi intención' })).toHaveCount(0);
    expect(JSON.parse(recibido.find(x => x.clave === 'PUT /api/novenas/navidad-2026/intencion').cuerpo)).toEqual({ texto: 'Por mis hijos', anonima: true });
    await expect(page.locator('#capMsg')).toHaveText('Tu intención ya está en la novena. Avisaremos a quienes la rezan; el aviso no dice qué has pedido.');   // T154: somos dos
    await expect(page.locator('#capMsg')).toBeInViewport();   // se ve al guardar (Experiencio)
    await page.getByRole('button', { name: 'Quitar mi intención' }).click();
    await expect(lista).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Añadir mi intención' })).toBeVisible();
  });

  test('en la novena, «Sin mi nombre» también avisa de que, siendo pocos, alguien podría imaginarlo', async ({ page }) => {
    const sinNombre = NAV({ unido: true, intenciones: [{ texto: 'Por mis hijos', autor: null, mia: true }] });
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ unido: true })] }, 'PUT /api/novenas/navidad-2026/intencion': { estado: 200, datos: sinNombre } });
    await abrirNovena(page);
    const aviso = page.getByText('No se dirá que es tuya. Si sois pocos en esta novena, alguien podría imaginarlo.'), casilla = page.getByLabel('Sin mi nombre');
    await page.getByRole('button', { name: 'Añadir mi intención' }).click();
    await expect(casilla).toBeVisible(); await expect(aviso).toBeHidden();
    await casilla.check(); await expect(aviso).toBeVisible();
    await expect(casilla).toHaveAccessibleDescription(/Si sois pocos/);
    await auditar(page, 'novena, intención sin mi nombre');
    await casilla.uncheck(); await expect(aviso).toBeHidden();
    await casilla.check(); await page.getByLabel('Tu intención').fill('Por mis hijos');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await page.getByRole('button', { name: 'Cambiar mi intención' }).click();
    await expect(aviso).toBeVisible();   // al cambiar una que ya iba sin nombre, desde el principio
  });

  test('la de una intención «sin mi nombre» no delata a quien la propone; quien la propone no añade otra', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [INT({ autor: null, mia: true, intenciones: [{ texto: 'Por mi padre, que lo operan', autor: null, mia: true }] })] } });
    await abrirNovena(page, 'int-9');
    await expect(page.locator('#capT')).toHaveText('Por mi padre, que lo operan');
    await expect(cap(page)).toContainText('Novena por una intención · Día 2 de 9');
    await expect(cap(page)).toContainText('La has propuesto tú, sin tu nombre');
    await expect(cap(page)).not.toContainText('Bea');
    await expect(page.getByRole('button', { name: 'Añadir mi intención' })).toHaveCount(0);
  });

  test('antes de empezar dice cuándo; terminada, da gracias sin decir lo que faltó; si ya no está, lo dice con calma', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ dia: 0, unido: true }), INT({ clave: 'int-4', dia: null, terminada: true, personas: 5 })] },
      'GET /api/novenas?terminadas=1': { estado: 200, datos: [] } });
    await abrirNovena(page);
    await expect(cap(page)).toContainText('Empieza el miércoles 16 de diciembre.');
    await expect(page.getByRole('button', { name: /Rezar el día/ })).toHaveCount(0);
    await page.evaluate(() => capIr('novena', { clave: 'int-4' }));
    await expect(cap(page)).toContainText('Entre todos rezasteis la novena. La rezaron 5 personas.');
    await expect(page.getByRole('button', { name: 'Me uno' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Añadir mi intención' })).toHaveCount(0);
    await page.evaluate(() => capIr('novena', { clave: 'int-77' }));
    await expect(cap(page)).toContainText('Esta novena ya no está en La capilla.');
  });

  test('«Rezar juntos»: la novena en marcha y «Novena por una intención» solo con sus textos revisados', async ({ page, browser }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ unido: true }), INT()] } });
    await comoMiembro(page);
    await abrir(page, { esperar: false, hoy: HOY_NOV });
    await page.click('#navCapilla'); await page.locator('#capJuntos').click();
    const filas = cap(page).locator('.nv-fila');
    await expect(filas).toHaveCount(2);
    await expect(filas.nth(0)).toContainText('Novena de Navidad');
    await expect(filas.nth(0)).toContainText('Día 3 de 9 · la rezan 2 · tú, unido');
    await expect(filas.nth(1)).toContainText('Por mi padre, que lo operan');
    await expect(filas.nth(1)).toContainText('Novena por una intención · Día 2 de 9 · la rezan 3 · tú, unido');
    await expect(page.getByRole('button', { name: /^Novena Nueve días/ })).toBeVisible();
    await auditar(page, 'rezar juntos con novenas');
    await filas.nth(0).click();
    await expect(page.locator('#capT')).toHaveText('Novena de Navidad');
    const p2 = await browser.newPage();
    await servidor(p2, {}, { navidad: true, 'por-una-intencion': false });
    await comoMiembro(p2);
    await abrir(p2, { esperar: false, hoy: HOY_NOV });
    await p2.click('#navCapilla'); await p2.locator('#capJuntos').click();
    await expect(p2.locator('.nv-fila')).toHaveCount(1);
    await p2.waitForTimeout(400);
    await expect(p2.getByRole('button', { name: /^Novena Nueve días/ })).toHaveCount(0);
    await p2.close();
  });

  test('proponer una novena: empieza hoy, mañana o el día que elijas, con el día en que termina', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/novenas': { estado: 201, datos: { clave: 'int-9', peticion_id: 9 } },
      'GET /api/novenas': { estado: 200, datos: [INT({ mia: true, autor: 'Ana', intenciones: [{ texto: 'Por mi padre, que lo operan', autor: 'Ana', mia: true }] })] } });
    await comoMiembro(page);
    await abrir(page, { esperar: false, hoy: HOY_NOV });
    await page.click('#navCapilla'); await page.locator('#capJuntos').click();
    await page.getByRole('button', { name: /^Novena Nueve días/ }).click();
    await expect(cap(page)).toContainText('Paso 1 de 4');
    await page.locator('#capTexto').fill('Por mi padre, que lo operan');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(cap(page)).toContainText('Paso 2 de 4');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(cap(page)).toContainText('Paso 3 de 4');
    await expect(cap(page).getByLabel(/Confianza en Dios/)).toBeChecked();   // a quién se reza: por defecto, la general
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(cap(page)).toContainText('Paso 4 de 4');
    await expect(cap(page).getByLabel('Hoy', { exact: true })).toBeChecked();
    await expect(cap(page)).toContainText('Termina el sábado 26 de diciembre.');
    await expect(cap(page)).toContainText('Nueve días: cada uno la rezará desde su casa, cuando pueda.');
    await expect(page.locator('.cap-pie-fijo')).toHaveText('Proponer la novena');   // fijo, solo el botón: con letra grande no tapa las opciones
    await page.getByLabel('Mañana').check();
    await expect(cap(page)).toContainText('Termina el domingo 27 de diciembre.');
    await page.getByLabel('Elegir día').check();
    const fecha = page.getByLabel('Día en que empieza');
    await expect(fecha).toHaveAttribute('min', '2026-12-18');
    await expect(fecha).toHaveAttribute('max', '2027-01-17');
    await auditar(page, 'proponer novena paso 3');
    await page.getByLabel('Mañana').check();
    await page.getByRole('button', { name: 'Proponer la novena' }).click();
    await expect(page.locator('#capT')).toHaveText('Por mi padre, que lo operan');
    expect(JSON.parse(recibido.find(x => x.clave === 'POST /api/novenas').cuerpo)).toEqual({ texto: 'Por mi padre, que lo operan', para: { todos: true }, anonima: false, textos: 'por-una-intencion', empieza: '2026-12-19' });
  });

  // Captura de Juan (25 dic): con la letra ampliada, la lista asomaba entre el pie fijo y la barra de abajo.
  for (const letra of [16, 19, 21, 26]) test(`proponer, con la letra a ${letra}: nada asoma bajo el pie fijo y los títulos quedan dentro de su tarjeta`, async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });   // como un iPhone sin botón
    await page.setViewportSize({ width: 360, height: 640 });
    await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
    await servidor(page, { 'GET /api/familia': { estado: 200, datos: Array.from({ length: 9 }, (_, i) => ({ id: i + 2, nombre: `Persona ${i + 1}` })) } });
    await comoMiembro(page);
    await abrir(page, { esperar: false, hoy: HOY_NOV });
    await page.click('#navCapilla'); await page.locator('#capJuntos').click();
    await page.getByRole('button', { name: /^Novena Nueve días/ }).click();
    await page.locator('#capTexto').fill('Por mi padre'); await page.click('#capSeguir');
    await page.getByLabel('Elegir personas').check(); await page.getByLabel('Persona 1').check();
    await page.evaluate(() => scrollTo(0, 0));
    const m = await page.evaluate(() => {
      const r = x => x.getBoundingClientRect(), centro = c => c.top + c.height / 2, caja = document.querySelector('.cap-opciones');
      const texto = document.createRange(); texto.selectNodeContents(caja.querySelector('.cap-casilla span'));
      return { hueco: r(document.querySelector('.bar')).top - r(document.querySelector('.cap-pie-fijo')).bottom,
        titulo: r(caja.querySelector('legend')).top - r(caja).top,
        desvio: Math.abs(centro(r(caja.querySelector('.cap-casilla input'))) - centro(texto.getClientRects()[0])) };
    });
    expect(Math.abs(m.hueco), 'hueco entre el pie y la barra').toBeLessThanOrEqual(1);
    expect(m.titulo, 'el título, dentro de la tarjeta').toBeGreaterThan(0);
    expect(m.desvio, 'el círculo, a la altura de su texto').toBeLessThanOrEqual(1);
  });

  test('proponer: «¿A quién rezamos?» ofrece solo las novenas para cualquier fecha con sus textos revisados', async ({ page }) => {
    const recibido = await servidor(page, { 'POST /api/novenas': { estado: 201, datos: { clave: 'int-9', peticion_id: 9 } },
      'GET /api/novenas': { estado: 200, datos: [INT({ textos: 'san-jose', nombre: 'Novena a San José', mia: true })] } },
      { navidad: true, 'por-una-intencion': true, 'san-jose': true, carmen: true });
    await comoMiembro(page);
    await abrir(page, { esperar: false, hoy: HOY_NOV });
    await page.click('#navCapilla'); await page.locator('#capJuntos').click();
    await page.getByRole('button', { name: /^Novena Nueve días/ }).click();
    await page.locator('#capTexto').fill('Por mi padre, que lo operan');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(cap(page).getByRole('group', { name: '¿A quién rezamos?' })).toBeVisible();
    await expect(cap(page).getByLabel(/San José/)).toBeVisible();
    await expect(cap(page).getByLabel(/Virgen del Carmen/)).toBeVisible();
    await expect(cap(page).getByLabel(/Sagrado Corazón/)).toBeHidden();   // sin textos revisados, no se ofrece
    await expect(cap(page)).not.toContainText(/Navidad|Espíritu Santo|Asunción/);
    await auditar(page, 'a quién rezamos');
    await page.emulateMedia({ colorScheme: 'dark' }); await auditar(page, 'a quién rezamos, noche');
    await cap(page).getByLabel(/San José/).check();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Proponer la novena' }).click();
    await expect(page.locator('#capT')).toHaveText('Por mi padre, que lo operan');
    await expect(cap(page)).toContainText('Novena a San José');
    expect(JSON.parse(recibido.find(x => x.clave === 'POST /api/novenas').cuerpo).textos).toBe('san-jose');
  });

  // Quitar una novena y seguirla a solas (T75; A100 y A101).
  const MIA = (extra = {}) => INT({ mia: true, de_otro: true, propia: false, ofrece: 'Ana', peticion: 9, gracias: false, otros: true, textos: 'san-jose', nombre: 'Novena a San José', ...extra });
  const SOLA = (extra = {}) => ({ clave: 'int-9', tipo: 'a-solas', textos: 'san-jose', nombre: 'Novena a San José', desde: '2026-12-14', hasta: '2026-12-22', dia: 5, terminada: false, personas: 0, unido: true,
    mia: false, autor: null, intenciones: [], peticion: { id: 9, texto: 'Por mi padre, que lo operan', mia: false, autor: 'Bea', gracias: false }, intencion: 'Por mi hermana', ...extra });
  const PET = { id: 9, estado: 'pide', texto: 'Por mi padre, que lo operan', respuesta: null, autor: 'Bea', mia: false, para: { todos: true }, velas: 2, vela_hoy: false, creada_en: '2026-12-13T08:00:00Z', gracias_en: null, novedades: [], vista_en: null, rosario_id: null, hora_id: null, novena: null };
  const CON_SJ = { 'san-jose': true, 'por-una-intencion': true };
  const conNovena = (v, mas = {}) => ({ 'GET /api/novenas': { estado: 200, datos: [v] }, 'GET /api/novenas?terminadas=1': { estado: 200, datos: [] }, 'GET /api/peticiones/9': { estado: 200, datos: PET }, 'POST /api/peticiones/9/vista': { estado: 204 }, ...mas });

  test('quitar una novena: pregunta, «No, dejarla» no hace nada, y al quitarla te deja en la petición', async ({ page }) => {
    const recibido = await servidor(page, conNovena(MIA(), { 'DELETE /api/novenas/int-9': { estado: 204 } }), CON_SJ);
    await abrirNovena(page, 'int-9');
    const quitar = page.getByRole('button', { name: 'Quitar esta novena' }), ver = page.getByRole('button', { name: 'Ver la petición' });
    await expect(quitar).toBeVisible();
    const [a, b] = [await ver.boundingBox(), await quitar.boundingBox()];
    expect(a.y + a.height).toBeLessThan(b.y); expect(b.height).toBeGreaterThanOrEqual(44);
    await quitar.click();
    const hoja = page.locator('#capConfirma');
    await expect(hoja).toContainText('¿Quitar esta novena?');
    await expect(page.locator('#capConfirmaTxt')).toHaveText('Se avisará, sin decir tu nombre, a quien pidió oración y a quienes se han unido, que podrán seguir a solas. La petición seguirá en La capilla.');
    const [no, si] = [await hoja.getByRole('button', { name: 'No, dejarla' }).boundingBox(), await hoja.getByRole('button', { name: 'Quitarla' }).boundingBox()];
    expect(no.y + no.height).toBeLessThanOrEqual(si.y);   // uno debajo del otro, como en el boceto
    await auditar(page, 'quitar la novena');
    await hoja.getByRole('button', { name: 'No, dejarla' }).click();
    await expect(hoja).toBeHidden();
    expect(recibido.some(x => x.clave.startsWith('DELETE'))).toBe(false);
    await quitar.click(); await hoja.getByRole('button', { name: 'Quitarla' }).click();
    await expect(page.locator('#capMsg')).toHaveText('La novena ya no está. La petición sigue aquí.');
    await expect(cap(page)).toContainText('Por mi padre, que lo operan');
    expect(recibido.filter(x => x.clave === 'DELETE /api/novenas/int-9')).toHaveLength(1);
  });

  test('la pregunta de quitar solo dice lo que es verdad en cada caso', async ({ page }) => {
    await servidor(page, conNovena(MIA()), CON_SJ); await abrirNovena(page, 'int-9');
    const texto = extra => page.evaluate(v => nvTextoQuitar(v), MIA(extra)), propia = { de_otro: undefined, propia: undefined };
    expect(await texto({ otros: false })).toBe('Se avisará a quien pidió oración, sin decir tu nombre. La petición seguirá en La capilla.');
    expect(await texto(propia)).toBe('Se avisará a quienes se han unido, sin decir tu nombre. Podrán seguir a solas. La petición seguirá en La capilla.');
    expect(await texto({ ...propia, dia: 0 })).toContain('Podrán rezarla a solas.');
    expect(await texto({ ...propia, otros: false })).toBe('La petición seguirá en La capilla.');
    expect(await texto({ gracias: true })).toMatch(/La acción de gracias seguirá en La capilla\.$/);
    await page.clock.setFixedTime(new Date('2026-12-18T22:30:00+01:00'));   // la última noche, no se promete seguir
    expect(await texto({ dia: 9 })).toBe('Se avisará, sin decir tu nombre, a quien pidió oración y a quienes se han unido. La petición seguirá en La capilla.');
    expect(await texto({ ...propia, dia: 9 })).toBe('Se avisará a quienes se han unido, sin decir tu nombre. La petición seguirá en La capilla.');
  });

  test('quitar: solo lo ve quien la propuso y mientras dura; si falla, lo dice y no se mueve de ahí', async ({ page }) => {
    let resp = 'cortar';
    await servidor(page, conNovena(MIA(), { 'DELETE /api/novenas/int-9': () => resp }), CON_SJ);
    await abrirNovena(page, 'int-9');
    for (const [r, texto] of [['cortar', 'Sin conexión. Inténtalo al volver a tener red.'], [{ estado: 500 }, 'No se ha podido quitar. Inténtalo de nuevo.'], [{ estado: 409, datos: { error: 'terminada' } }, 'Esta novena ya ha terminado.']]) {
      resp = r;
      await page.getByRole('button', { name: 'Quitar esta novena' }).click(); await page.getByRole('button', { name: 'Quitarla' }).click();
      await expect(page.locator('#capMsg')).toHaveText(texto);
    }
    for (const v of [INT({ textos: 'san-jose' }), MIA({ terminada: true, dia: null })]) {
      await page.evaluate(x => nvPintar(x, document.querySelector('#capT'), document.querySelector('.nv-pantalla')), v);
      await expect(page.locator('.nv-pantalla')).toContainText('Por mi padre');
      await expect(page.getByRole('button', { name: 'Quitar esta novena' })).toHaveCount(0);
    }
  });

  test('si la han quitado con la pantalla abierta, se dice, y lo escrito sigue a la vista', async ({ page }) => {
    const recibido = await servidor(page, conNovena(MIA(), {}), CON_SJ);   // todo lo demás responde 404
    await abrirNovena(page, 'int-9');
    await page.getByRole('button', { name: 'Añadir mi intención' }).click(); await page.locator('#nvIntTexto').fill('Por mi hermana'); await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#capMsg')).toHaveText('Esta novena ya no se reza en común.'); await expect(page.locator('#nvIntTexto')).toHaveValue('Por mi hermana');
    const pintar = v => page.evaluate(x => nvPintar(x, document.querySelector('#capT'), document.querySelector('.nv-pantalla')), v);
    await pintar(INT({ unido: false })); await page.getByRole('button', { name: 'Me uno' }).click(); await expect(page.locator('#capMsg')).toHaveText('Esta novena ya no se reza en común.');
    await pintar(MIA()); await page.getByRole('button', { name: 'Quitar esta novena' }).click(); await page.getByRole('button', { name: 'Quitarla' }).click();
    await expect(page.locator('#capMsg')).toHaveText('Esta novena ya no está en La capilla.'); await expect(cap(page)).not.toContainText('La petición sigue aquí');
    expect(recibido.filter(x => x.clave === 'DELETE /api/novenas/int-9')).toHaveLength(1);
  });

  test('a solas: el día de hoy, por quién rezas y tu intención; nunca «con la familia» ni «entre todos»', async ({ page }) => {
    await servidor(page, conNovena(SOLA(), { 'DELETE /api/novenas/int-9/intencion': { estado: 200, datos: SOLA({ intencion: null }) } }), CON_SJ);
    await abrirNovena(page, 'int-9');
    await expect(page.locator('#capT')).toHaveText('Novena a San José');
    await expect(cap(page)).toContainText('Día 5 de 9');
    await expect(cap(page)).toContainText('Esta novena ya no se reza en común. Si quieres, puedes seguir a solas.');
    await expect(cap(page)).toContainText('Lo pide Bea'); await expect(cap(page)).toContainText('Desde ahora solo la ves tú');
    await expect(page.getByRole('button', { name: 'Ver la petición' })).toBeVisible();
    for (const no of ['Me uno', 'Añadir mi intención', 'Quitar esta novena']) await expect(page.getByRole('button', { name: no })).toHaveCount(0);
    await auditar(page, 'novena a solas');
    await page.getByRole('button', { name: 'Rezar el día 5' }).click();
    await expect(cap(page)).toContainText('Rezas por'); await expect(cap(page)).toContainText('Por mi hermana');
    await page.getByRole('button', { name: 'Amén · Día 5 rezado' }).click();
    await expect(page.locator('#capMsg')).toHaveText('Día 5 rezado. Queda en manos de Dios.');
    await expect(cap(page)).toContainText('Hoy ya has rezado el día 5.');
    await expect(cap(page)).not.toContainText(/con la familia|entre todos|la rezan|juntos/i);
    await page.getByRole('button', { name: 'Quitar mi intención' }).click();
    await page.getByRole('button', { name: 'Quitarla' }).click();
    await expect(cap(page)).not.toContainText('Tu intención');
  });

  test('a solas: quitar tu intención pregunta antes, porque no se puede volver a escribir, y al quitarla se lee arriba', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 560 });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    let resp = { estado: 200, datos: SOLA({ intencion: null }) };
    const recibido = await servidor(page, conNovena(SOLA(), { 'DELETE /api/novenas/int-9/intencion': () => resp }), CON_SJ);
    await abrirNovena(page, 'int-9');
    const quitar = page.getByRole('button', { name: 'Quitar mi intención' }), hoja = page.locator('#capConfirma');
    await quitar.click();
    await expect(hoja).toContainText('¿Quitar tu intención?');
    await expect(page.locator('#capConfirmaTxt')).toHaveText('Se borrará, y en esta novena no podrás escribir otra. La novena sigue.');
    await auditar(page, 'quitar mi intención');
    await hoja.getByRole('button', { name: 'No, dejarla' }).click();
    await expect(hoja).toBeHidden(); await expect(cap(page)).toContainText('Por mi hermana');
    expect(recibido.some(x => x.clave.startsWith('DELETE'))).toBe(false);
    resp = 'cortar'; await quitar.click(); await hoja.getByRole('button', { name: 'Quitarla' }).click();
    await expect(page.locator('#capMsg')).toHaveText('No se ha podido. Inténtalo de nuevo.'); await expect(cap(page)).toContainText('Por mi hermana');
    resp = { estado: 200, datos: SOLA({ intencion: null }) }; await quitar.click(); await hoja.getByRole('button', { name: 'Quitarla' }).click();
    await expect(page.locator('#capMsg')).toHaveText('Intención quitada.'); await expect(page.locator('#capMsg')).toBeInViewport();
    await expect(cap(page)).not.toContainText('Por mi hermana');
  });

  test('a solas, ya terminada: la pregunta no dice que la novena sigue', async ({ page }) => {
    await servidor(page, conNovena(SOLA({ dia: null, terminada: true })), CON_SJ); await abrirNovena(page, 'int-9');
    await page.getByRole('button', { name: 'Quitar mi intención' }).click();
    await expect(page.locator('#capConfirmaTxt')).toHaveText('Se borrará y no podrás escribir otra.');
  });

  test('a solas, la «Novena por una intención» no dice que se reza juntos, y sin nada que enseñar lo dice con calma', async ({ page }) => {
    const real = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/novenas/por-una-intencion.json'), 'utf8'));
    const v = SOLA({ textos: 'por-una-intencion', nombre: 'Novena por una intención', dia: 1 });
    let datos = v;
    await servidor(page, { ...conNovena(v), 'GET /api/novenas': () => ({ estado: 200, datos: [datos] }) }, CON_SJ);
    await page.route('**/data/novenas/por-una-intencion.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(real) }));
    await abrirNovena(page, 'int-9');
    await page.getByRole('button', { name: 'Rezar el día 1' }).click();
    const rezo = page.locator('.nv-rezo');
    await expect(rezo).toContainText('Señor Jesús, vengo a rezar por esta intención. Tú conoces lo que pido mejor que yo. Te lo confío con fe, sabiendo que me escuchas y que nunca nos dejas solos.');
    await expect(rezo).toContainText('Señor, recibe a quien llega cansado, y danos a todos tu descanso.');
    await expect(rezo).not.toContainText(/juntos|nos ha pedido/); await expect(rezo).toContainText('«Por mi hermana»');
    datos = { ...v, peticion: null, intencion: null };   // se retiró la petición y no dejó intención
    await page.evaluate(() => { nvVistas.clear(); capIr('nv-dia', { clave: 'int-9', dia: 2 }); });
    await expect(rezo).toContainText('Rezas por'); await expect(rezo).toContainText('La intención por la que te uniste. Dios ya la conoce.'); await expect(rezo).not.toContainText('«La intención');
    await expect(rezo).toContainText(real.dias[1].linea); await auditar(page, 'rezar a solas sin intención');
    datos = INT({ dia: 1, textos: 'por-una-intencion' });   // en común no cambia nada
    await page.evaluate(() => { nvVistas.clear(); capIr('nv-dia', { clave: 'int-9', dia: 1 }); });
    await expect(rezo).toContainText('nos unimos para rezar juntos'); await expect(rezo).toContainText('quien nos ha pedido esta oración');
  });

  test('el día de la novena, sin la barra y con la pantalla encendida; al salir o decir amén, vuelve todo (T104)', async ({ page }) => {
    await luzFalsa(page);
    await servidor(page, conNovena(SOLA()), CON_SJ); await abrirNovena(page, 'int-9'); await expect(cap(page)).toContainText('Día 5 de 9');
    const barra = page.locator('#bar'), salir = page.getByRole('button', { name: 'Salir' }), rezar = () => page.evaluate(() => capIr('nv-dia', { clave: 'int-9', dia: 5 }));
    await rezar(); await expect(barra).toBeHidden(); await expect.poll(() => encendidas(page)).toBe(1);
    await otraApp(page); await expect.poll(() => encendidas(page)).toBe(1);
    const amen = page.getByRole('button', { name: 'Amén · Día 5 rezado' });
    await amen.scrollIntoViewIfNeeded(); await expect(salir).toBeInViewport({ ratio: 1 });
    await salir.click(); await expect(page.locator('.nv-rezo')).toHaveCount(0); await expect(barra).toBeVisible(); await expect.poll(() => encendidas(page)).toBe(0);
    await rezar(); await amen.click(); await expect(page.locator('#capMsg')).toContainText('Día 5 rezado.'); await expect(barra).toBeVisible(); await expect.poll(() => encendidas(page)).toBe(0);
    await page.evaluate(() => capIr('nv-dia', { clave: 'int-9', dia: 12 })); await expect(cap(page)).toContainText('Ahora no se puede rezar este día.'); await expect(barra).toBeVisible();
  });

  test('dos toques seguidos en «Salir» o en el Amén no pulsan lo que aparece debajo (T104, Versiono)', async ({ page }) => {
    await servidor(page, conNovena(SOLA(), { 'GET /api/rato': { estado: 200, datos: { intenciones: [{ id: 1, texto: 'Por Luis', autor: 'Luis', mia: false }] } } }), CON_SJ); await abrirNovena(page, 'int-9'); await expect(cap(page)).toContainText('Día 5 de 9');
    const dosToques = async (sel, dx) => { const b = page.locator(sel); await b.scrollIntoViewIfNeeded(); await page.waitForTimeout(450); const c = await b.boundingBox(), x = c.x + c.width * dx, y = c.y + c.height / 2;
      await page.touchscreen.tap(x, y); await page.waitForTimeout(120); await page.touchscreen.tap(x, y); await page.waitForTimeout(500); };
    const sitio = () => page.evaluate(() => [cap.abierta, capNav.pantalla]), rezar = () => page.evaluate(() => capIr('nv-dia', { clave: 'int-9', dia: 5 }));
    await rezar(); await page.locator('.nv-amen').waitFor(); await dosToques('.cap-salir button', .5); expect(await sitio()).toEqual([true, 'novena']);
    for (const dx of [.08, .5, .92]) {
      await rezar(); await page.locator('.nv-amen').waitFor(); await page.evaluate(() => scrollTo(0, 99999)); await dosToques('.nv-amen .btn', dx);
      expect(await sitio()).toEqual([true, 'novena']); await expect(page.locator('#capMsg')).toContainText('Día 5 rezado.');
      await page.evaluate(() => capIr('rato')); await page.waitForTimeout(500); await page.click('#capRatoEmpezar'); await page.waitForTimeout(450); await page.click('#capAmen');
      await page.locator('#capAmenFin').waitFor(); await page.evaluate(() => scrollTo(0, 99999)); await dosToques('#capAmenFin', dx);
      expect(await sitio()).toEqual([true, 'portada']); await expect(page.locator('#sheetMas, dialog[open]')).toHaveCount(0);
      await page.locator('#navCapilla').click();   // un toque a propósito, en otro sitio, sí cuenta
      await page.evaluate(() => capIr('novena', { clave: 'int-9' })); await expect(cap(page)).toContainText('Día 5 de 9');
    }
  });

  test('a solas: sin la petición, sin nombre, sin empezar o ya acabada', async ({ page }) => {
    await servidor(page, conNovena(SOLA()), CON_SJ); await abrirNovena(page, 'int-9');
    await expect(cap(page)).toContainText('Día 5 de 9');
    const pintar = v => page.evaluate(x => nvPintar(x, document.querySelector('#capT'), document.querySelector('.nv-pantalla')), SOLA(v));
    await pintar({ peticion: null, intencion: null });
    await expect(cap(page)).not.toContainText('Rezas por'); await expect(cap(page)).not.toContainText('Tu intención'); await expect(page.getByRole('button', { name: 'Ver la petición' })).toHaveCount(0);
    await pintar({ peticion: { id: 9, texto: 'Algo', mia: false, autor: null } }); await expect(cap(page)).toContainText('Lo pide alguien de la familia');
    await pintar({ peticion: { id: 9, texto: 'Algo', mia: true, autor: 'Ana' } }); await expect(cap(page)).toContainText('Lo pides tú');
    await pintar({ dia: 0, desde: '2026-12-21' });
    await expect(cap(page)).toContainText('Empieza el lunes 21 de diciembre.'); await expect(cap(page)).toContainText('puedes rezarla a solas.'); await expect(page.getByRole('button', { name: /Rezar el día/ })).toHaveCount(0);
    await pintar({ dia: null, terminada: true, peticion: null }); await expect(cap(page)).toContainText('Esta novena ya ha terminado.');
    await page.evaluate(() => nvGuardarRezado('int-9', 4)); await pintar({ dia: null, terminada: true, peticion: null });
    await expect(cap(page)).toContainText('Gracias por lo que rezaste.');
  });

  test('a solas: sale en «Rezar juntos», pero no en Hoy ni en el número; en la memoria, solo si aquí consta que rezaste', async ({ page }) => {
    const acabada = clave => SOLA({ clave, dia: null, terminada: true, peticion: null, desde: '2026-12-01', hasta: '2026-12-09' });
    await servidor(page, conNovena(SOLA({ dia: 1 }), { 'GET /api/novenas?terminadas=1': { estado: 200, datos: [acabada('int-3'), acabada('int-4')] } }), CON_SJ);
    await page.addInitScript(() => localStorage.setItem('pl-novenas', JSON.stringify({ 'int-3': [1, 2] })));
    await comoMiembro(page); await abrir(page, { esperar: false, hoy: HOY_NOV });
    await expect(page.locator('.orar-min').first()).toBeVisible(); await page.waitForTimeout(500);
    await expect(page.locator('.nv-hoy')).toHaveCount(0);
    await page.click('#navCapilla'); await expect(page.locator('#capJuntos')).not.toHaveAttribute('aria-label', /novena/);
    await page.locator('#capJuntos').click();
    await expect(cap(page).locator('.nv-fila')).toContainText('Día 1 de 9 · a solas'); await expect(cap(page).locator('.nv-fila')).not.toContainText('unido');
    await page.getByRole('button', { name: 'Novenas ya rezadas' }).click();
    await expect(cap(page).locator('.nv-mem')).toHaveCount(1);
    await expect(cap(page).locator('.nv-mem')).toContainText('Novena a San José'); await expect(cap(page).locator('.nv-mem')).toContainText('Gracias por lo que rezaste.');
    await expect(cap(page)).toContainText('Lo que hemos rezado. Para dar gracias.');
  });

  test('retirar una petición con su novena en marcha dice que se avisará a quienes se han unido', async ({ page }) => {
    const mia = { ...PET, mia: true, autor: 'Ana', para: { todos: true }, quienes: [], novena: 'int-9', novena_dia: 5 };
    await servidor(page, conNovena(INT(), { 'GET /api/peticiones/9': () => ({ estado: 200, datos: mia }) }), CON_SJ);
    await comoMiembro(page); await abrir(page, { ruta: '/?aviso=' + encodeURIComponent('detalle:9'), esperar: false, hoy: HOY_NOV });
    await page.locator('#capRetirar').click();
    await expect(page.locator('#capConfirmaTxt')).toHaveText('Se borrará para todos, con sus velas. Se avisará a quienes se han unido a la novena, que podrán seguir a solas. No se puede deshacer.');
    expect(await page.evaluate(() => [capTextoRetirar({}), capTextoRetirar({ novena_dia: 0 })])).toEqual(['Se borrará para todos, con sus velas. No se puede deshacer.',
      'Se borrará para todos, con sus velas. Se avisará a quienes se han unido a la novena, que podrán rezarla a solas. No se puede deshacer.']);
  });

  test('quitar y a solas caben a 360 px, de noche y con la letra al máximo', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await servidor(page, conNovena(MIA()), CON_SJ); await abrirNovena(page, 'int-9');
    const cabe = () => page.evaluate(() => { const c = document.querySelector('#capilla'); return c.scrollWidth <= c.clientWidth && document.documentElement.scrollWidth <= innerWidth; });
    await page.getByRole('button', { name: 'Quitar esta novena' }).scrollIntoViewIfNeeded(); expect(await cabe()).toBe(true); await auditar(page, 'novena mía, de noche');
    await page.getByRole('button', { name: 'Quitar esta novena' }).click(); await auditar(page, 'pregunta, de noche');
    await page.getByRole('button', { name: 'No, dejarla' }).click();
    await page.evaluate(x => nvPintar(x, document.querySelector('#capT'), document.querySelector('.nv-pantalla')), SOLA());
    expect(await cabe()).toBe(true); await auditar(page, 'a solas, de noche');
  });

  test('acabados: la memoria dice el año si no es este, y al proponer se ve qué se reza cada día', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas?terminadas=1': { estado: 200, datos: [NAV({ dia: null, terminada: true, personas: 4, clave: 'navidad-2025', desde: '2025-12-16', hasta: '2025-12-24' })] } });
    await comoMiembro(page);
    await abrir(page, { esperar: false, hoy: HOY_NOV });
    await page.click('#navCapilla'); await page.locator('#capJuntos').click();
    await page.getByRole('button', { name: 'Novenas ya rezadas' }).click();
    await expect(cap(page).locator('.nv-mem .ros-mem-f')).toHaveText('Diciembre de 2025');
    await page.goBack();
    await page.getByRole('button', { name: /^Novena Nueve días/ }).click();
    await page.locator('#capTexto').fill('Por mi padre');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await cap(page).getByText('Ver qué se reza cada día').click();
    await expect(cap(page).locator('.nv-ver-l li')).toHaveCount(9);
    await expect(cap(page).locator('.nv-ver-l li').first()).toContainText(SJ.dias[0].tema);
    await auditar(page, 'ver qué se reza');
  });

  test('acabados: «¿Cómo quieres rezar la novena?» usa la vela para «con la familia» y no repite el nombre', async ({ page }) => {
    await servidor(page);
    await comoMiembro(page);
    await abrir(page, { hoy: HOY_NOV });
    await page.locator('.orar-novena').click();
    await expect(page.locator('#orar .ov-mute.izq').first()).toHaveText('Día 3 de 9.');
    await expect(page.getByRole('button', { name: /Rezarla con la familia/ }).locator('.rs-como-i')).toHaveText('🕯️');
    await expect(page.getByRole('button', { name: /Rezarla yo/ }).locator('.rs-como-i')).toHaveText('🙏');
  });

  test('«Rezar juntos»: con una novena en marcha no sale la invitación, que habla del Rosario y la novena', async ({ page }) => {
    await servidor(page);
    await comoMiembro(page);
    await abrir(page, { esperar: false, hoy: HOY_NOV });
    await page.click('#navCapilla'); await page.locator('#capJuntos').click();
    await expect(cap(page).locator('.nv-fila')).toHaveCount(1);
    await page.waitForTimeout(500);
    await expect(cap(page).locator('.ros-invita')).toHaveCount(0);
  });

  test('una novena a San José por una intención no habla de su fiesta', async ({ page }) => {
    const real = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'novenas', 'san-jose.json'), 'utf8'));
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [INT({ textos: 'san-jose', nombre: 'Novena a San José' })] } }, { 'san-jose': true });
    await page.route('**/data/novenas/san-jose.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(real) }));
    await comoMiembro(page); await abrir(page, { esperar: false, hoy: HOY_NOV });
    await page.click('#navCapilla'); await page.locator('#capJuntos').click(); await cap(page).locator('.nv-fila').click();
    await expect(cap(page).locator('.nv-proposito')).toHaveText('Para pedir la ayuda de San José, esposo de la Virgen María y custodio de la Sagrada Familia.');
  });

  test('la novena dice sus fechas y para qué es, y deja rezar un día pasado sin marcar cuáles', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ unido: true })] } });
    await page.addInitScript(() => localStorage.setItem('pl-novenas', JSON.stringify({ 'navidad-2026': [1] })));
    await abrirNovena(page);
    await expect(cap(page).locator('.nv-fechas')).toHaveText('Del 16 al 24 de diciembre');
    await expect(cap(page).locator('.nv-proposito')).toHaveText(SJ.proposito);
    const otros = cap(page).getByRole('group', { name: 'Otro día de la novena' });
    await expect(otros.getByRole('button')).toHaveText(['Día 1', 'Día 2']);   // el 1 ya rezado, sin señalarlo
    await auditar(page, 'novena con fechas y otro día');
    await otros.getByRole('button', { name: 'Día 2' }).click();
    await expect(page.locator('#capT')).toHaveText('Día 2 de 9');
  });

  test('añadir mi intención: «Guardar» va primero', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ unido: true })] } });
    await abrirNovena(page);
    await page.getByRole('button', { name: 'Añadir mi intención' }).click();
    await expect(cap(page).locator('.nv-pantalla .cap-pie-btns button')).toHaveText(['Guardar', 'Cancelar']);
  });

  test('la víspera, en Hoy, quien está en La capilla puede unirse con la familia', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV({ dia: 0 })] } });
    await comoMiembro(page);
    await abrir(page, { hoy: new Date('2026-12-15T10:00:00+01:00') });
    await page.locator('.orar-novena').click();
    await expect(page.locator('#orar')).toContainText('Empieza mañana, 16 de diciembre, y dura nueve días.');
    await page.getByRole('button', { name: 'Unirme con la familia' }).click();
    await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#capT')).toHaveText('Novena de Navidad');
    await expect(page.getByRole('button', { name: 'Me uno' })).toBeVisible();
  });

  test('en Hoy, una línea lleva a la novena por una intención si aún no has rezado el día de hoy', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV(), INT(), INT({ clave: 'int-10', unido: false })] } });
    await comoMiembro(page);
    await abrir(page, { hoy: HOY_NOV });
    const linea = page.locator('.nv-hoy');
    await expect(linea).toHaveCount(1);   // solo la novena a la que te has unido
    await expect(linea).toContainText('Tu novena Hoy toca el día 2, en La capilla');
    await linea.click();
    await expect(page.locator('#capT')).toHaveText('Por mi padre, que lo operan');
  });

  test('en Hoy no sale la línea si el día de hoy ya está rezado', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV(), INT()] } });
    await comoMiembro(page);
    await page.addInitScript(() => localStorage.setItem('pl-novenas', JSON.stringify({ 'int-9': [2] })));
    await abrir(page, { hoy: HOY_NOV });
    await expect(page.locator('.orar-novena')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.locator('.nv-hoy')).toHaveCount(0);
  });

  test('el número avisa una sola vez: tu misterio y el primer día de una novena, hasta entrar en «Rezar juntos»', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas': { estado: 200, datos: [NAV(), INT({ dia: 1 })] },
      'GET /api/rosarios': { estado: 200, datos: [{ id: 7, abierto: true, misterio_pendiente: true, texto: 'Por la abuela', autor: 'Ana', misterios: 5, rezados: 1, mis_rezados: [], serie: 'gozosos' }] } });
    await comoMiembro(page);
    await abrir(page, { esperar: false, hoy: HOY_NOV });
    await expect(page.locator('#navCapilla .nav-num')).toHaveText('2');   // el día 3 de Navidad no cuenta: solo el primer día
    await page.click('#navCapilla');
    await expect(page.locator('#capJuntos .cap-tile-n')).toHaveText('2');
    await expect(page.locator('#capJuntos')).toHaveAttribute('aria-label', 'Rezar juntos, hay un misterio para ti en el Rosario de la familia y hoy empieza una novena');
    await page.locator('#capJuntos').click();
    await expect(page.locator('#navCapilla .nav-num')).toBeHidden();
    await page.reload();
    await page.waitForTimeout(800);
    await expect(page.locator('#navCapilla .nav-num')).toBeHidden();   // ya visto: no vuelve
  });

  test('en Hoy, quien está en La capilla elige «Rezarla yo» o «Rezarla con la familia»', async ({ page }) => {
    await servidor(page);
    await comoMiembro(page);
    await abrir(page, { hoy: HOY_NOV });
    await page.locator('.orar-novena').click();
    await expect(page.locator('#orar')).toContainText('¿Cómo quieres rezar la novena hoy?');
    await page.getByRole('button', { name: /Rezarla con la familia/ }).click();
    await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#capT')).toHaveText('Novena de Navidad');
  });

  test('«Novenas ya rezadas»: lo rezado entre todos, para dar gracias', async ({ page }) => {
    await servidor(page, { 'GET /api/novenas?terminadas=1': { estado: 200, datos: [NAV({ dia: null, terminada: true, personas: 7, unido: true })] } });
    await comoMiembro(page);
    await abrir(page, { esperar: false, hoy: HOY_NOV });
    await page.click('#navCapilla'); await page.locator('#capJuntos').click();
    await page.getByRole('button', { name: 'Novenas ya rezadas' }).click();
    await expect(page.locator('#capT')).toHaveText('Novenas ya rezadas');
    await expect(cap(page).locator('.nv-mem')).toContainText('Entre todos rezasteis la novena de Navidad. La rezaron 7 personas.');
    await expect(cap(page).locator('.nv-mem')).toContainText('Diciembre');
  });

  // ---------- T154 (A158 y A159, 2 ene 2027): una intención «Recién llegada» en la novena ----------
  test('T154: en la novena, la intención recién llegada lleva borde dorado e «Intención nueva»; lo visto solo en el móvil', async ({ page }) => {
    const antes = new Date(HOY_NOV.getTime() - 5 * 36e5).toISOString();
    await page.addInitScript(v => { if (!localStorage.getItem('pl-int-vistos')) localStorage.setItem('pl-int-vistos', JSON.stringify({ 'nov:navidad-2026': { v } })); }, antes);
    const busquedas = [];
    await servidor(page, { 'GET /api/novenas': req => { busquedas.push(new URL(req.url()).search);
      return { estado: 200, datos: [NAV({ unido: true, intenciones: [{ texto: 'Por la paz en casa', autor: 'Luis', mia: false }, { texto: 'Por un trabajo', autor: null, mia: false, nueva: true }] })] }; } });
    await abrirNovena(page);
    await expect(page.locator('#capT')).toHaveText('Novena de Navidad');
    const conVistos = busquedas.map(b => new URLSearchParams(b).get('vistos')).filter(Boolean);   // Hoy también pide la lista, sin nada
    expect(conVistos.map(v => JSON.parse(v))).toContainEqual({ 'navidad-2026': antes });   // solo la fecha; nada de quién ni qué
    const li = cap(page).locator('.nv-ints li.recien');
    await expect(li).toHaveCount(1);
    await expect(li).toContainText('Por un trabajo');
    await expect(li).toContainText('Alguien de la familia · Intención nueva');
    const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('pl-int-vistos')));
    expect(guardado['nov:navidad-2026'].v).toBe(antes);
    expect(typeof guardado['nov:navidad-2026'].a).toBe('string');   // ya se ha visto: deja de contar, pero la marca sigue
    await auditar(page, 'novena con una intención recién llegada');
  });
});

// «Y cómo estás»: estados de ánimo aparte de las nueve opciones (cuatro aprobados por Juan el 25 dic 2026; la alegría, pedida el 27)
test.describe('Orar: «Y cómo estás»', () => {
  const DOMINGO = new Date('2026-12-06T10:00:00+01:00');
  const NUEVE = ['Trabajo', 'Estudios', 'Salud', 'Familia', 'Amigos', 'Una decisión', 'Algo que me preocupa', 'Dar gracias', 'Alguien que ya no está'];
  const ESTADOS = [
    { k: 'alegria', nom: 'Con alegría', med: 'Trae también tu alegría. Jesús quiso que su alegría estuviera en nosotros. Disfrútala con Él, y piensa con quién podrías compartirla hoy.', rezo: 'Señor, gracias por esta alegría. Enséñame a cuidarla y a llevarla a quien hoy la necesite.' },
    { k: 'cansancio', nom: 'Con cansancio', med: 'Trae también tu cansancio. No tienes que rezar bien ni tener ganas: basta con estar. Deja que hoy sea Él quien te sostenga.', rezo: 'Señor, te doy mi cansancio. Dame descanso y fuerza para lo que toca hoy.' },
    { k: 'tristeza', nom: 'Con tristeza', med: 'No tienes que esconder la tristeza delante de Dios. Jesús también lloró. Déjate acompañar por Él y por alguien que te quiera.', rezo: 'Señor, quédate conmigo en esta tristeza. Que no me falte tu consuelo.' },
    { k: 'soledad', nom: 'Con soledad', med: 'Dile al Señor que te pesa la soledad, así, con esas palabras. Él está contigo. Y piensa a quién podrías llamar hoy.', rezo: 'Señor, acompáñame en esta soledad y acércame a quien también la vive.' },
    { k: 'perdon', nom: 'Con necesidad de perdón', med: 'Hay algo que te pesa y Dios ya lo conoce. No te espera para reñirte, sino para abrazarte. Ponlo en sus manos sin miedo.', rezo: 'Señor, ten misericordia de mí. Dame un corazón nuevo y ayúdame a reparar lo que pueda.' },
  ];
  const op = (page, nombre) => page.locator('#ovC').getByRole('button', { name: nombre, exact: true });
  const abrirTemas = async (page, min) => { await page.click(`#orarHome [aria-label="Orar ${min} minutos"]`); await page.click('#ovSig'); };
  const aMeditar = async page => { await page.click('#ovSig'); await page.click('#ovSig'); };
  const aRezo = async page => { await page.click('#ovSig'); await page.click('#ovSig'); };
  const comprobar = async (page, elegidos) => {
    await aMeditar(page);
    const temas = page.locator('.ov-tema');
    await expect(temas.locator('h3')).toHaveText(elegidos.map(e => 'Lo que llevas · ' + e.nom));
    for (const [n, e] of elegidos.entries()) if (e.med) await expect(temas.nth(n).locator('p')).toHaveText(e.med);
    // Van al final del paso: detrás de ellos no queda ningún párrafo de la meditación
    expect(await page.evaluate(() => [...document.querySelectorAll('.ov-med')].every(m => m.compareDocumentPosition(document.querySelector('.ov-tema')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    await aRezo(page);
    await expect(page.locator('.ov-peticion b')).toHaveText(elegidos.map(e => e.nom));
    for (const [n, e] of elegidos.entries()) if (e.rezo) await expect(page.locator('.ov-peticion').nth(n).locator('p')).toHaveText(e.rezo);
    await page.click('#ovSig');
    await expect(page.locator('.ov-amen')).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-orar'))['2026-12-06'].temas)).toEqual(elegidos.map(e => e.k));
  };

  test('van en un grupo aparte, con su rótulo, después de las nueve de siempre', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await abrirTemas(page, 5);
    // Como lo oye un lector de pantalla: dos grupos con nombre
    await expect(page.getByRole('group', { name: 'Lo que llevas hoy' }).getByRole('button')).toHaveText(NUEVE);
    await expect(page.getByRole('heading', { name: 'Y cómo estás' })).toBeVisible();
    const grupo = page.getByRole('group', { name: 'Y cómo estás' });
    await expect(grupo.getByRole('button')).toHaveText(ESTADOS.map(e => e.nom));
    await expect(page.locator('#ovC').getByRole('button')).toHaveText([...NUEVE, ...ESTADOS.map(e => e.nom)]);
    const b = grupo.getByRole('button', { name: 'Con tristeza' });
    await expect(b).toHaveAttribute('aria-pressed', 'false');
    await b.focus(); await page.keyboard.press('Enter');
    await expect(b).toHaveAttribute('aria-pressed', 'true');
    await expect(b).toBeFocused();
    await expect(page.locator('#ovC button[aria-pressed=true]')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(b).toHaveAttribute('aria-pressed', 'false');
  });

  for (const min of [2, 5, 10]) {
    for (const e of ESTADOS) test(`${e.nom}, en ${min} minutos`, async ({ page }) => {
      const errores = await abrir(page, { hoy: DOMINGO });
      await abrirTemas(page, min);
      await op(page, e.nom).click();
      await comprobar(page, [e]);
      expect(errores).toEqual([]);
    });
    test(`todas a la vez y mezcladas con las de siempre, en ${min} minutos`, async ({ page }) => {
      const errores = await abrir(page, { hoy: DOMINGO });
      await abrirTemas(page, min);
      const mezcla = [{ k: 'salud', nom: 'Salud' }, ...ESTADOS, { k: 'gracias', nom: 'Dar gracias' }];
      for (const e of mezcla) await op(page, e.nom).click();
      await comprobar(page, mezcla);
      expect(errores).toEqual([]);
    });
  }

  test('un día sin meditación preparada también las acompaña, y lo concretado vuelve', async ({ page }) => {
    await abrir(page);                                                                // 2 de diciembre: sin meditación preparada
    await abrirTemas(page, 2);
    await op(page, 'Con cansancio').click();
    await page.getByLabel('Con cansancio').fill('la semana de guardias');
    for (let k = 0; k < 3; k++) await page.click('#ovSig');                          // La Palabra, en silencio y «Rezo por»: no hay «Para meditar»
    await expect(page.locator('.ov-peticion b')).toHaveText('Con cansancio · la semana de guardias');
    await expect(page.locator('.ov-rogamos')).toHaveText('Te rogamos, óyenos.');
  });

  test('lo de ayer: «Sigue» y «Dar gracias» marcan la opción que toca, y «Cambiar» la quita', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('pl-orar')) localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-05': { min: 5, temas: ['cansancio', 'tristeza', 'soledad', 'perdon'], det: { tristeza: 'la mudanza' } } }));
    });
    await abrir(page, { hoy: DOMINGO });
    await abrirTemas(page, 5);
    const filas = page.locator('.ov-ayer-fila'), marcadas = page.locator('#ovC button[aria-pressed=true]');
    await expect(filas.locator('p')).toHaveText(['Con cansancio', 'Con tristeza · la mudanza', 'Con soledad', 'Con necesidad de perdón']);
    for (const n of [0, 2, 3]) await filas.nth(n).getByRole('button', { name: 'Sigue' }).click();
    await expect(marcadas).toHaveText(['Con cansancio', 'Con soledad', 'Con necesidad de perdón']);
    await filas.nth(1).getByRole('button', { name: 'Dar gracias' }).click();
    await expect(marcadas).toHaveText(['Dar gracias', 'Con cansancio', 'Con soledad', 'Con necesidad de perdón']);
    await expect(page.getByLabel('Dar gracias', { exact: true })).toHaveValue('la mudanza');
    await filas.nth(2).getByRole('button', { name: 'Cambiar' }).click();
    await expect(marcadas).toHaveText(['Dar gracias', 'Con cansancio', 'Con necesidad de perdón']);
    // Tocar la opción de abajo repinta su fila de ayer
    await op(page, 'Con soledad').click();
    await expect(filas.nth(2)).toContainText('Lo sigues llevando hoy');
  });

  test('Cerrar el día las recuerda, se puede dar gracias y el paso de pedir perdón sigue siendo el suyo', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('pl-orar')) localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-06': { min: 5, temas: ['alegria', 'cansancio', 'tristeza', 'soledad', 'perdon'], det: {} } }));
    });
    const errores = await abrir(page, { hoy: new Date('2026-12-06T22:30:00+01:00') });
    await page.click('#orarHome .orar-go'); await page.click('#ovSig');
    const li = page.locator('.ov-recuerda li');
    await expect(li.locator('> span')).toHaveText(ESTADOS.map(e => e.nom));
    await li.nth(4).getByRole('button', { name: 'Dar gracias' }).click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-orar'))['2026-12-06'].agradecido)).toEqual(['perdon']);
    expect(await page.evaluate(() => loDeAyer('2026-12-07').map(x => x.k))).toEqual(['alegria', 'cansancio', 'tristeza', 'soledad']);
    await page.click('#ovSig');
    await expect(page.locator('.ov-preg')).toHaveText('¿Hay algo de hoy por lo que quieras pedir perdón?');
    await expect(page.locator('.ov-jesus')).toBeVisible();
    await page.click('#ovAlt');
    await expect(page.locator('.ov-amen')).toContainText('En tus manos, Señor, pongo este día');
    expect(errores).toEqual([]);
  });

  test('una copia de seguridad antigua se recupera bien, y una nueva guarda y devuelve todos', async ({ page, browser }) => {
    const restaurar = async (p, copia) => {
      await p.click('#moreBtn'); await p.click('#perfilBtn');
      p.once('dialog', d => d.accept());
      await Promise.all([p.waitForEvent('load'), p.setInputFiles('#copiaFile', { name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia)) })]);
      await p.locator('#rindex button').first().waitFor();
    };
    // Antigua: solo con temas de siempre
    const orarViejo = { '2026-12-05': { min: 5, temas: ['salud', 'gracias'], det: { salud: 'la operación' } }, '2026-11-01': { min: 2 } };
    await abrir(page, { hoy: DOMINGO });
    await restaurar(page, { app: 'la-palabra-de-hoy', tipo: 'copia', version: 1, fecha: '2026-12-05', datos: { 'pl-orar': JSON.stringify(orarViejo), 'pl-orar-temas': '["salud","gracias"]', 'pl-orar-detalle': '{"salud":"la operación"}' } });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pl-orar')))).toEqual(orarViejo);
    await abrirTemas(page, 5);
    await expect(page.locator('.ov-ayer-fila p')).toHaveText(['Salud · la operación']);
    for (const e of ESTADOS) await op(page, e.nom).click();
    await page.getByLabel('Con soledad').fill('los domingos');
    for (let k = 0; k < 5; k++) await page.click('#ovSig');
    await page.click('.ov-prim');
    // Nueva: se guarda aquí y se recupera en otro móvil
    await page.click('#moreBtn'); await page.click('#perfilBtn');
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#copiaGuardar')]);
    const copia = JSON.parse(fs.readFileSync(await descarga.path(), 'utf8'));
    const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage();
    await abrir(p2, { hoy: new Date('2026-12-07T10:00:00+01:00') });
    await restaurar(p2, copia);
    expect(await p2.evaluate(() => JSON.parse(localStorage.getItem('pl-orar'))['2026-12-06'].temas)).toEqual(ESTADOS.map(e => e.k));
    await abrirTemas(p2, 2);
    await expect(p2.locator('.ov-ayer-fila p')).toHaveText(['Con alegría', 'Con cansancio', 'Con tristeza', 'Con soledad · los domingos', 'Con necesidad de perdón']);
    await ctx2.close();
  });

  test('en el Rosario se ofrecen con palabras propias: «Lo ofreces por tu cansancio»', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('pl-orar-temas', JSON.stringify(['alegria', 'cansancio', 'tristeza', 'soledad', 'salud']));
      localStorage.setItem('pl-orar-temas-dia', JSON.stringify('2026-12-06'));
      localStorage.setItem('pl-orar-detalle', JSON.stringify({ tristeza: 'la mudanza', salud: 'la operación' }));
    });
    await abrir(page, { hoy: DOMINGO });
    await page.click('.orar-rosario');
    await expect(page.locator('.rs-ofrece .ov-recuerda li')).toHaveText(['Mi alegría', 'Mi cansancio', 'Mi tristeza · la mudanza', 'Mi soledad', 'Salud · la operación']);
    for (const x of ['tu alegría', 'tu cansancio', 'tu tristeza · la mudanza', 'tu soledad', 'Salud · la operación']) {
      await page.click('#ovSig');
      await expect(page.locator('.rs-ofr')).toHaveText('Lo ofreces por ' + x);
    }
  });

  test('«Con necesidad de perdón» no pide escribir nada; las demás, sí', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await abrirTemas(page, 5);
    await op(page, 'Con necesidad de perdón').click();
    await expect(page.locator('.ov-concretar label')).toHaveCount(0);
    await op(page, 'Con soledad').click();
    await expect(page.locator('.ov-concretar label')).toHaveText(['Con soledad']);
  });

  test('si alguien ya escribió algo en «Con necesidad de perdón», lo ve y puede borrarlo', async ({ page }) => {
    await page.addInitScript(() => { if (localStorage.getItem('pl-orar-detalle')) return; localStorage.setItem('pl-orar-detalle', JSON.stringify({ perdon: 'algo mío' })); localStorage.setItem('pl-orar-temas', '["perdon"]'); localStorage.setItem('pl-orar-temas-dia', '"2026-12-06"'); });
    await abrir(page, { hoy: DOMINGO });
    await abrirTemas(page, 5);                                                        // elegido hoy: lo escrito otro día ya no vuelve
    await expect(page.getByLabel('Con necesidad de perdón')).toHaveValue('algo mío');
    await page.getByLabel('Con necesidad de perdón').fill('');
    await page.click('#ovSig'); await page.click('#ovAtras');
    await expect(page.locator('.ov-concretar label')).toHaveCount(0);
  });

  for (const [ancho, alto, letra] of [[390, 844, ''], [390, 664, ''], [360, 740, ''], [360, 740, '26']]) {
    test(`al elegir, la línea para escribir queda a la vista y nada se corta (${ancho}x${alto}${letra ? ', letra al máximo' : ''})`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      if (letra) await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
      await abrir(page, { hoy: DOMINGO });
      await abrirTemas(page, 5);
      for (const nom of [...NUEVE, ...ESTADOS.map(e => e.nom)].filter(n => n !== 'Con necesidad de perdón')) {
        await op(page, nom).click();
        await page.waitForTimeout(500);                                               // el desplazamiento suave
        const caja = page.getByLabel(nom, { exact: true });
        const r = await caja.evaluate(e => { const b = e.getBoundingClientRect(), c = document.querySelector('#ovC').getBoundingClientRect(), q = document.getElementById(e.getAttribute('aria-describedby')).getBoundingClientRect(); return { dentro: b.top >= c.top && b.bottom <= c.bottom, pregunta: q.top >= c.top && q.bottom <= b.top, vacio: !e.value && !e.placeholder }; });
        expect(r, nom).toEqual({ dentro: true, pregunta: true, vacio: true });
        await op(page, nom).click();
      }
      await op(page, 'Dar gracias').click();
      const g = page.getByLabel('Dar gracias', { exact: true }), largo = 'Mi mujer y su reunión, mi hija y su examen, y la llamada de mi hermano';
      await g.pressSequentially(largo);
      await expect(g).toHaveValue(largo);
      expect(await g.evaluate(e => e.scrollHeight <= e.clientHeight + 1), 'se ve entero').toBe(true);
      await page.waitForTimeout(500);
      expect(await g.evaluate(e => e.getBoundingClientRect().bottom <= document.querySelector('#ovC').getBoundingClientRect().bottom - 22), 'al crecer no se mete bajo el velo').toBe(true);
      await g.press('Enter');                                                         // cierra el teclado, no parte la línea
      await expect(g).not.toBeFocused(); await expect(g).toHaveValue(largo);
      await g.fill('a'.repeat(140));
      await expect(page.locator('.ov-quedan')).toHaveText('Ya no cabe más.');
    });
  }

  test('«Nada en especial» solo está cuando no hay nada elegido', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await abrirTemas(page, 5);
    await expect(page.locator('#ovAlt')).toHaveText('Nada en especial');
    await op(page, 'Con alegría').click(); await expect(page.locator('#ovAlt')).toBeHidden();
    await page.click('#ovSig'); await page.click('#ovAtras'); await expect(page.locator('#ovAlt')).toBeHidden();
    await op(page, 'Con alegría').click(); await expect(page.locator('#ovAlt')).toBeVisible();
  });

  test('la vela espera a «La Palabra»: elegir y escribir no gasta el tiempo', async ({ page }) => {
    await abrir(page, { hoy: DOMINGO });
    await abrirTemas(page, 2);
    await page.clock.setFixedTime(new Date(DOMINGO.getTime() + 180_000)); await page.waitForTimeout(1300);
    await expect(page.locator('#ovFin')).toBeHidden();
    expect(await page.locator('#ovCera').evaluate(e => e.style.height)).toBe('70px');
    await page.click('#ovSig');
    await page.clock.setFixedTime(new Date(DOMINGO.getTime() + 180_000 + 125_000));
    await expect(page.locator('#ovFin')).toBeVisible();
  });

  test('si no fue ayer, dice «La última vez»', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pl-orar', JSON.stringify({ '2026-12-01': { min: 5, temas: ['salud'], det: {} } })));
    await abrir(page, { hoy: DOMINGO });
    await abrirTemas(page, 5);
    await expect(page.locator('.ov-ayer h3')).toHaveText('La última vez pusiste en sus manos');
  });

  test.describe('al terminar, la alegría', () => {
    const alFinal = async page => { for (let k = 0; k < 5; k++) await page.click('#ovSig'); await expect(page.locator('.ov-amen')).toBeVisible(); };
    const tarjeta = page => page.locator('.ov-alegria');

    test('recoge lo escrito, y no lo manda por WhatsApp', async ({ page }) => {
      const errores = await abrir(page, { hoy: DOMINGO });
      await abrirTemas(page, 5);
      await op(page, 'Dar gracias').click(); await page.getByLabel('Dar gracias', { exact: true }).fill('mi hija y su examen');
      await op(page, 'Con alegría').click(); await page.getByLabel('Con alegría').fill('volver a casa');
      await alFinal(page);
      await expect(tarjeta(page).locator('h2, p')).toHaveText(['Hoy das gracias por', 'mi hija y su examen', 'Hoy te alegra', 'volver a casa', 'Él se alegra contigo.']);
      await page.locator('.ov-btns').getByText('Compartir por WhatsApp').click();   // desde la T116 se elige: ninguno de los dos mensajes lleva lo escrito
      const enlaces = await page.locator('#orarCompartir a').evaluateAll(l => l.map(a => decodeURIComponent(a.getAttribute('href'))));
      expect(enlaces).toHaveLength(2);
      for (const wa of enlaces) { expect(wa).toContain('Hoy he rezado con esta palabra'); expect(wa).not.toMatch(/examen|volver a casa/); }
      expect(errores).toEqual([]);
    });
    test('sin nada escrito, una sola frase', async ({ page }) => {
      await abrir(page, { hoy: DOMINGO });
      await abrirTemas(page, 5); await op(page, 'Con alegría').click(); await alFinal(page);
      await expect(tarjeta(page).locator('h2, p')).toHaveText(['Gracias, Señor, por lo bueno de hoy', 'Él se alegra contigo.']);
    });
    test('si no toca, no aparece ni se señala', async ({ page }) => {
      await abrir(page, { hoy: DOMINGO });
      await abrirTemas(page, 5); await op(page, 'Con tristeza').click(); await alFinal(page);
      await expect(tarjeta(page)).toHaveCount(0);
    });
  });

  test('el recuento de uso no dice qué estado se eligió', async ({ page }) => {
    const enviados = [];
    await page.route('https://lapalabrs.goatcounter.com/**', r => { enviados.push(r.request().url()); r.fulfill({ status: 204, body: '' }); });
    await page.addInitScript(() => localStorage.setItem('pl-uso-prueba', '1'));
    await abrir(page, { hoy: DOMINGO });
    await abrirTemas(page, 5);
    for (const e of ESTADOS) await op(page, e.nom).click();
    for (let k = 0; k < 5; k++) await page.click('#ovSig');
    await expect.poll(() => enviados.length).toBe(3);
    expect(enviados.map(u => new URL(u).searchParams.get('p'))).toEqual(['/navegador', 'orar-5', 'orar-terminada']);
  });
});

// Mudanza a lapalabradehoy.org (boceto aprobado por Juan, 25 dic 2026): el aviso solo sale en la dirección antigua
test.describe('Mudanza', () => {
  const ANTIGUA = 'https://juan3318.github.io/La-palabra/';
  const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
  const IPHONE = () => Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', configurable: true });
  // Sirve los ficheros del proyecto en la dirección antigua, sin salir a internet ni contar visitas de verdad
  const servirAntigua = async page => {
    await page.route('https://lapalabrs.goatcounter.com/**', r => r.fulfill({ status: 204, body: '' }));
    await page.route(ANTIGUA + '**', r => {
      const f = decodeURIComponent(new URL(r.request().url()).pathname.replace('/La-palabra/', '')) || 'index.html', ruta = path.join(RAIZ, f);
      return fs.existsSync(ruta) && fs.statSync(ruta).isFile() ? r.fulfill({ body: fs.readFileSync(ruta), contentType: TIPOS[path.extname(ruta)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
    });
  };

  test('en la dirección antigua avisa, lleva a la nueva y no invita a instalar la antigua', async ({ page }) => {
    await page.addInitScript(IPHONE);
    await servirAntigua(page);
    const errores = await abrir(page, { ruta: ANTIGUA });
    const aviso = page.getByRole('region', { name: 'Nos hemos mudado' });
    await expect(aviso).toBeVisible();
    await expect(aviso.locator('p')).toHaveText('La Palabra de hoy está ahora en lapalabradehoy.org. Aquí dejarán de llegar lecturas nuevas.');
    await expect(aviso.getByRole('link', { name: 'Abrir la nueva' })).toHaveAttribute('href', 'https://lapalabradehoy.org/');
    await expect(page.locator('#install')).toBeHidden();
    await page.click('#leerBtn');                                                     // leyendo no estorba
    await expect(aviso).toBeHidden();
    await page.click('#backBtn');
    await expect(aviso).toBeVisible();
    await page.locator('.orar-min').first().click();                                  // y se puede seguir rezando
    await expect(page.locator('#orar')).toBeVisible();
    expect(errores).toEqual([]);
  });

  test('sigue avisando cuando a la antigua ya no le queden lecturas', async ({ page }) => {
    await servirAntigua(page);
    await abrir(page, { ruta: ANTIGUA, pdfs: {}, esperar: false, hoy: new Date('2027-03-10T10:00:00+01:00') });
    await expect(page.locator('#empty')).toBeVisible();
    await expect(page.locator('#mudanza')).toBeVisible();
  });

  test('solo se publica en lapalabradehoy.org: la antigua queda congelada con su aviso', () => {
    const yml = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'publicar.yml'), 'utf8');
    expect([...yml.split('\njobs:')[1].matchAll(/^  ([\w-]+):$/gm)].map(m => m[1])).toEqual(['origen', 'pruebas', 'publicar-cloudflare']);
    expect(yml).not.toMatch(/deploy-pages|pages: write|id-token: write/);
  });

  test('en las demás direcciones no sale, y la × de instalar está dentro de su aviso', async ({ page }) => {
    await page.addInitScript(IPHONE);
    await abrir(page);
    await expect(page.locator('#mudanza')).toBeHidden();
    const caja = await page.locator('#install').boundingBox(), x = await page.locator('#installX').boundingBox();
    expect(x.y).toBeGreaterThanOrEqual(caja.y);
    expect(x.y + x.height).toBeLessThanOrEqual(caja.y + caja.height + 1);
    expect(x.x + x.width).toBeLessThanOrEqual(caja.x + caja.width + 1);
    await page.click('#installX');
    await expect(page.locator('#install')).toBeHidden();
  });

  for (const esquema of ['light', 'dark']) test(`a 360 px y con la letra al máximo, en modo ${esquema === 'light' ? 'claro' : 'noche'}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.emulateMedia({ colorScheme: esquema });
    await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
    await servirAntigua(page);
    await abrir(page, { ruta: ANTIGUA });
    await page.waitForTimeout(700);
    await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
    const fallos = await page.evaluate(async () => (await axe.run('#mudanza', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id));
    expect(fallos).toEqual([]);
    const b = await page.locator('#mudanza a').boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.x + b.width).toBeLessThanOrEqual(360);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});
