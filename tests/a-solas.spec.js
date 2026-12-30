// Pruebas de «A solas con Él» (js/a-solas.js): un rato privado en La capilla.
// Lo más importante que vigilan: lo que se escribe no sale nunca de la pantalla y no queda en ningún sitio.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { AxeBuilder } = require('@axe-core/playwright');

const GSI = fs.readFileSync(path.join(__dirname, 'stubs', 'gsi.js'), 'utf8');
const PDF = fs.readFileSync(path.join(__dirname, 'fixtures', 'prueba-diciembre.pdf'));
const HOY = new Date('2026-12-02T10:00:00+01:00');
const SECRETO = 'Zarzaparrilla: mañana me dan los resultados y tengo miedo';
const PORTADA = { velas_hoy: 3, presentes: { nombres: ['Luis'], mas: 0 }, acompanar: null, rato: 0,
  numeros: { peticiones: { familia: 2, mias: 0 }, gracias: { familia: 1, mias: 0 }, presentes: 1 } };
const YO = { miembro: { estado: 200, datos: { nombre: 'Ana', estado: 'aprobado', es_admin: false } },
  espera: { estado: 200, datos: { nombre: 'Ana', estado: 'pendiente', es_admin: false } },
  sin: { estado: 401, datos: { error: 'sin-sesion' } } };

// Los textos que Juan ha cotejado: aquí van escritos aparte, para que nadie cambie una letra sin que salte la prueba.
const PALABRAS = [
  ['En paz', '«La paz os dejo, mi paz os doy».', 'Juan 14, 27', 'Quédate en esta paz. Es un regalo suyo.'],
  ['Con gratitud', '«Dad gracias al Señor porque es bueno, porque es eterna su misericordia».', 'Salmo 136 (135), 1', 'Díselo con tus palabras. Él se alegra contigo.'],
  ['Con cansancio', '«Venid a mí todos los que estáis cansados y agobiados, y yo os aliviaré».', 'Mateo 11, 28', 'No tienes que poder con todo. Descansa un momento en Él.'],
  ['Con preocupación', '«Descargad en él todo vuestro agobio, porque él cuida de vosotros».', '1 Pedro 5, 7', 'Lo que te inquieta también le importa a Él.'],
  ['Con tristeza', '«El Señor está cerca de los atribulados».', 'Salmo 34 (33), 19', 'No tienes que disimular. Él se queda a tu lado.'],
  ['Con soledad', '«Yo estoy con vosotros todos los días, hasta el final de los tiempos».', 'Mateo 28, 20', 'Aunque hoy no lo sientas, Él está contigo.'],
  ['Con enfado', '«¿Hasta cuándo, Señor, seguirás olvidándome?».', 'Salmo 13 (12), 2', 'Esto también se le puede decir a Dios. El salmo que empieza así termina confiando.'],
  ['Con culpa', '«Cuando todavía estaba lejos, su padre lo vio y se le conmovieron las entrañas».', 'Lucas 15, 20', 'Él te ve venir de lejos y sale a tu encuentro.', 'Si algo te pesa de verdad, te espera en el sacramento de la Reconciliación.'],
  ['No lo sé', '«El Señor es mi pastor, nada me falta».', 'Salmo 23 (22), 1', 'No hace falta saberlo. Él te conoce.'],
];

async function preparar(page, { quien = 'miembro', yo, portada = PORTADA, ruta } = {}) {
  const red = [], errores = [];
  page.on('request', r => red.push(`${r.method()} ${r.url()} ${r.postData() || ''}`));
  page.on('pageerror', e => errores.push(e.message));
  await page.clock.setFixedTime(HOY);
  await page.route('**/data/pdf/**', r => r.request().url().includes('Diciembre_2026') ? r.fulfill({ body: PDF, contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' }));
  await page.route('https://accounts.google.com/gsi/client', r => r.fulfill({ body: GSI, contentType: 'text/javascript' }));
  await page.route('https://lapalabrs.goatcounter.com/**', r => r.fulfill({ status: 200, body: '' }));
  await page.route('**/api/**', r => {
    const clave = new URL(r.request().url()).pathname;
    const resp = clave === '/api/yo' ? (yo || YO[quien]) : clave === '/api/capilla' ? { estado: 200, datos: portada } : { estado: 200, datos: [] };
    if (resp === 'cortar') return r.abort('internetdisconnected');
    return r.fulfill({ status: resp.estado, contentType: 'application/json', body: JSON.stringify(resp.datos) });
  });
  await page.addInitScript(m => { localStorage.setItem('pl-uso-prueba', '1');
    if (m) { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); } }, quien === 'miembro');
  await page.goto(ruta || '/');
  await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
  return { red, errores };
}
const capilla = async page => { await page.click('#navCapilla'); await expect(page.locator('#capilla')).toBeVisible(); };
const entrar = async page => { await capilla(page); await page.click('#capSolas'); await expect(page.getByRole('heading', { name: '¿Cómo llegas hoy?' })).toBeVisible(); };
const boton = (page, name) => page.locator('#orar').getByRole('button', { name, exact: true });
const escribir = async (page, como = 'Con preocupación') => { await entrar(page); await boton(page, como).click(); await page.fill('#asHoja', SECRETO); };
const recibir = async page => { await expect(boton(page, 'Recibir una palabra')).toBeVisible({ timeout: 8000 }); await page.waitForTimeout(450); await boton(page, 'Recibir una palabra').click(); await expect(page.locator('.as-palabra')).toBeVisible(); };

// Lo escrito no está en ningún sitio: ni en la página (tampoco en los campos), ni en lo que guarda el móvil, ni en el historial, ni en la red.
async function sinRastro(page, red) {
  const donde = await page.evaluate(async clave => {
    const mal = [], mira = (n, t) => { if (String(t).includes(clave)) mal.push(n); };
    mira('página', document.documentElement.outerHTML);
    document.querySelectorAll('input,textarea').forEach(e => mira('campo', e.value));
    mira('localStorage', JSON.stringify({ ...localStorage })); mira('sessionStorage', JSON.stringify({ ...sessionStorage }));
    mira('history.state', JSON.stringify(history.state)); mira('dirección', location.href);
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise(ok => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); });
      for (const s of db.objectStoreNames) { const v = await new Promise(ok => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); }); try { mira('indexedDB', JSON.stringify(v)); } catch {} }
      db.close();
    }
    for (const c of await caches.keys()) mira('caché', JSON.stringify((await (await caches.open(c)).keys()).map(r => r.url)));
    return mal;
  }, 'Zarzaparrilla');
  expect(donde).toEqual([]);
  expect(red.filter(x => decodeURIComponent(x).includes('Zarzaparrilla'))).toEqual([]);
}

test.describe('A solas con Él · para todos', () => {
  for (const quien of ['miembro', 'espera', 'sin']) test(`está sin activar nada, y no queda rastro del estreno (${quien})`, async ({ page }) => {
    await page.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('pl-solas', '1'); } });
    await preparar(page, { quien });
    await capilla(page); await expect(page.locator('#capSolas')).toHaveCount(1); await expect(page.locator('#capSolas')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('pl-solas'))).toBeNull();
  });

  test('la privacidad lo cuenta igual en la app y en la página pública', async () => {
    const frase = 'La app no guarda ni envía lo que escribes: se borra al ponerlo en sus manos o al salir. Solo contamos, de forma anónima, que se ha abierto.';
    for (const f of ['index.html', 'privacidad/index.html']) expect(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).toContain(frase);
  });
});

test.describe('A solas con Él · en La capilla', () => {
  test('con cuenta: la familia primero, «A solas con Él» debajo, y nada sube por encima', async ({ page }) => {
    await preparar(page);
    await capilla(page);
    await expect(page.locator('.cap-abrazo')).toBeVisible();
    const y = async s => (await page.locator(s).first().boundingBox()).y;
    expect(await y('.cap-tiles')).toBeLessThan(await y('#capSolas'));
    for (const s of ['.cap-velas-hoy', '.cap-abrazo', '.cap-puerta']) expect(await y('#capSolas')).toBeLessThan(await y(s));
    await expect(page.getByRole('button', { name: 'Peticiones, 2 novedades' })).toBeVisible();   // conservan sus números
    await expect(page.locator('.cap-tile')).toHaveText([/Pedir oración/, /Dar gracias/, /Rezar juntos/]);
    await expect(page.locator('#capSolas')).toContainText('Cuéntale a Dios lo que llevas dentro. Nadie más lo ve.');
  });

  test('sin cuenta: sin lámpara, «A solas con Él» y debajo la invitación entera', async ({ page }) => {
    await preparar(page, { quien: 'sin' });
    await capilla(page);
    await expect(page.locator('#capEdad')).toBeVisible();
    await expect(page.locator('#capilla .cap-lampara')).toHaveCount(0);
    await expect(page.locator('#capilla .cap-tile')).toHaveCount(0);
    await expect(page.locator('#capilla h2')).toHaveText(['Deja aquí lo que traes', 'Y si quieres, con la familia']);
    for (const t of ['Aquí rezamos unos por otros', 'Qué se guarda.', 'Quién lo ve.', 'Tú decides.', 'Doy mi consentimiento expreso', 'Hasta que te dé paso no se comparte nada tuyo.']) await expect(page.locator('#capilla')).toContainText(t);
    await page.check('#capEdad'); await page.check('#capConsiento'); await expect(page.locator('#gsiBtn')).toBeVisible();
  });

  for (const [nombre, op] of [['sin cuenta', { quien: 'sin' }], ['en espera', { quien: 'espera' }], ['sin cuenta y sin red', { quien: 'sin', yo: 'cortar' }]]) test(`${nombre}: el recorrido entero, sin ofrecer la familia al final`, async ({ page }) => {
    const { errores } = await preparar(page, op);
    await entrar(page);
    await boton(page, 'Con soledad').click(); await boton(page, 'Prefiero decírselo en silencio').click();
    await recibir(page);
    await expect(page.locator('#orar .as-btns button')).toHaveText(['Volver a mi día, en paz', 'Quedarme un poco más']);
    await boton(page, 'Volver a mi día, en paz').click();
    await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('#home')).toBeVisible();
    expect(errores).toEqual([]);
  });

  test('sin red, el aviso no dice que todo necesita internet', async ({ page }) => {
    await preparar(page, { quien: 'sin', yo: 'cortar' });
    await capilla(page);
    await expect(page.locator('#capilla [role=status]')).toHaveText('Sin conexión. Para estar con la familia hace falta internet; «A solas con Él» funciona igual.');
  });
});

test.describe('A solas con Él · el recorrido', () => {
  test('con texto: lo entrega, las palabras se van, silencio y Palabra', async ({ page }) => {
    const { red, errores } = await preparar(page);
    await escribir(page);
    for (const [a, v] of [['autocomplete', 'off'], ['autocorrect', 'off'], ['spellcheck', 'false']]) await expect(page.locator('#asHoja')).toHaveAttribute(a, v);
    expect(await page.locator('#asHoja').evaluate(e => [e.maxLength, e.name])).toEqual([-1, '']);
    const t0 = Date.now();
    await boton(page, 'Ponerlo en sus manos').click();
    await expect(page.getByRole('heading', { name: 'En tus manos, Señor.' })).toBeFocused();
    await expect(page.locator('.as-palabras')).toHaveAttribute('aria-hidden', 'true');   // el lector de pantalla no lo vuelve a leer
    await expect(page.locator('#asHoja')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Descansa en Él.' })).toBeFocused({ timeout: 8000 });
    expect(Date.now() - t0).toBeGreaterThan(3500);
    await sinRastro(page, red);
    await expect(page.locator('#orar')).toContainText('Quédate lo que quieras. No hay reloj.');
    await expect(page.locator('#orar .cap-lampara')).toBeVisible();
    await recibir(page);
    await boton(page, 'Quedarme un poco más').click();
    await expect(page.getByRole('heading', { name: 'Descansa en Él.' })).toBeVisible();
    await recibir(page);
    await expect(page.locator('.as-palabra')).toContainText('Descargad en él todo vuestro agobio');
    await sinRastro(page, red);
    expect(errores).toEqual([]);
  });

  test('la hoja vacía también se puede poner en sus manos', async ({ page }) => {
    await preparar(page);
    await entrar(page); await boton(page, 'Con culpa').click();
    await boton(page, 'Ponerlo en sus manos').click();
    await expect(page.getByRole('heading', { name: 'En tus manos, Señor.' })).toBeVisible();
    await expect(page.locator('.as-palabras')).toHaveCount(0);
    await recibir(page);
  });

  test('«Solo quiero estar en silencio» va directo y recibe la Palabra de «No lo sé»', async ({ page }) => {
    await preparar(page);
    await entrar(page); await boton(page, 'Solo quiero estar en silencio').click();
    await expect(page.getByRole('heading', { name: 'Descansa en Él.' })).toBeVisible();
    await recibir(page);
    await expect(page.locator('.as-palabra')).toHaveText('«El Señor es mi pastor, nada me falta».');
  });

  test('cada opción tiene su Palabra, letra por letra', async ({ page }) => {
    test.setTimeout(120_000);
    await preparar(page);
    await entrar(page);
    await expect(page.locator('.as-opciones button')).toHaveText(PALABRAS.map(p => p[0]));
    await boton(page, 'Salir de la oración').click();
    for (const [como, texto, cita, frase, mas] of PALABRAS) {
      await page.click('#capSolas'); await boton(page, como).click(); await boton(page, 'Prefiero decírselo en silencio').click();
      await recibir(page);
      await expect(page.locator('#ovC p')).toHaveText([cita, frase, ...(mas ? [mas] : [])]);
      await expect(page.locator('.as-palabra')).toHaveText(texto);
      await expect(page.locator('.as-btns button')).toHaveText(['Volver a mi día, en paz',
        ...(como === 'En paz' ? ['Orar con el Evangelio de hoy'] : como === 'Con gratitud' ? ['Orar con el Evangelio de hoy', 'Dar gracias con la familia'] : ['Quedarme un poco más', 'Pedir a la familia que rece por mí'])]);
      await page.click('#ovX'); await expect(page.locator('#orar')).toBeHidden();
    }
  });

  // Quien llega en paz o agradecido puede seguir con algo que empieza y acaba (Juan, 28 dic 2026, A48)
  const llegar = async (page, como) => { await boton(page, como).click(); await boton(page, 'Prefiero decírselo en silencio').click(); await recibir(page); await page.waitForTimeout(450); };
  test('en paz: «Rezar un rato por todos» si hay por quién, y «atrás» vuelve a La capilla', async ({ page }) => {
    const { errores } = await preparar(page, { portada: { ...PORTADA, rato: 2 } });
    await page.route('**/api/rato', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ intenciones: [{ id: 1, autor: 'Luis', texto: 'Por un examen', mia: false }] }) }));
    await capilla(page); await expect(page.locator('#capRatoT')).toBeVisible();
    await page.click('#capSolas'); await llegar(page, 'En paz');
    await expect(page.locator('.as-btns button')).toHaveText(['Volver a mi día, en paz', 'Orar con el Evangelio de hoy', 'Rezar un rato por todos']);
    await boton(page, 'Rezar un rato por todos').click();
    await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('#capilla .cap-rato')).toContainText('Vamos a rezar por 1 intención de la familia.');
    await page.goBack(); await expect(page.locator('#capSolas')).toBeVisible();
    expect(errores).toEqual([]);
  });

  for (const desde of ['La capilla', 'Hoy']) test(`en paz, desde ${desde}: ora con el Evangelio de hoy, y al salir está en Hoy`, async ({ page }) => {
    const { errores } = await preparar(page);
    if (desde === 'Hoy') { await page.evaluate(() => { state.date = '2026-12-05'; render(); }); await page.locator('.orar-solas').click(); }   // viendo otro día
    else await entrar(page);
    await llegar(page, 'En paz');
    await boton(page, 'Orar con el Evangelio de hoy').click();
    await expect(page.locator('#orar')).toBeVisible(); await expect(page.locator('#ovDots')).toBeVisible();
    expect(await page.evaluate(() => [orar.min, orar.iso, document.querySelector('#orar').classList.contains('solas')])).toEqual([5, '2026-12-02', false]);
    await page.goBack(); await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#capilla')).toBeHidden();
    expect(errores).toEqual([]);
  });

  test('si hoy no hay lecturas, en paz ofrece «Quedarme un poco más»', async ({ page }) => {
    await preparar(page); await page.evaluate(() => { state.months = {}; });
    await entrar(page); await llegar(page, 'En paz');
    await expect(page.locator('.as-btns button')).toHaveText(['Volver a mi día, en paz', 'Quedarme un poco más']);
  });

  // Fallo de la versión 133: desde Hoy retrocedía dos pasos y podía sacar de la app
  for (const antes of [false, true]) test(`desde Hoy, «Volver a mi día» se queda en Hoy${antes ? ', también si antes se ha entrado en La capilla' : ''}`, async ({ page }) => {
    await page.goto('/privacidad/'); await preparar(page);
    if (antes) { await capilla(page); await expect(page.locator('.cap-abrazo')).toBeVisible(); await page.click('#navToday'); await expect(page.locator('#home')).toBeVisible(); }
    await page.locator('.orar-solas').click(); await llegar(page, 'Con cansancio');
    await expect(page.locator('.as-btns button')).toHaveText(['Volver a mi día, en paz', 'Quedarme un poco más']);
    await boton(page, 'Volver a mi día, en paz').click(); await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe('/'); await expect(page.locator('#home')).toBeVisible(); await expect(page.locator('#orar')).toBeHidden();
  });

  test('×, A− y A+ siempre a la vista, sin puntos de avance ni vela que se consume', async ({ page }) => {
    await preparar(page);
    const mirar = async () => { for (const b of ['#ovX', '#ovFsDown', '#ovFsUp']) await expect(page.locator(b)).toBeVisible();
      for (const b of ['#ovDots', '.ov-vela', '#ovPaso', '#ovFin', '#ovSig']) await expect(page.locator(b)).toBeHidden(); };
    await entrar(page); await mirar();
    await boton(page, 'En paz').click(); await mirar();
    await boton(page, 'Prefiero decírselo en silencio').click(); await mirar();
    await recibir(page); await mirar();
    await page.click('#ovX');
    // «Orar» sigue como estaba
    await page.click('#navToday'); await page.locator('#orarHome button').first().click();
    await expect(page.locator('#ovDots')).toBeVisible(); await expect(page.locator('.ov-vela')).toBeVisible(); await expect(page.locator('#ovSig')).toBeVisible();
  });

  test('la pantalla no se apaga mientras dura, y al salir se suelta', async ({ page }) => {
    await page.addInitScript(() => { window.luces = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { luces++; return { release: async () => { luces--; }, released: false }; } } }); });
    await preparar(page);
    await entrar(page); await expect.poll(() => page.evaluate(() => luces)).toBe(1);
    await page.click('#ovX'); await expect.poll(() => page.evaluate(() => luces)).toBe(0);
  });
});

test.describe('A solas con Él · no queda rastro', () => {
  const salidas = {
    'con ×': async page => { await page.click('#ovX'); await expect(page.locator('#capSolas')).toBeFocused(); },
    'con «atrás»': async page => { await page.goBack(); await expect(page.locator('#capilla')).toBeVisible(); await expect(page.locator('#capSolas')).toBeFocused(); },
    'con Escape': page => page.keyboard.press('Escape'),
    'mientras las palabras suben': async page => { await boton(page, 'Ponerlo en sus manos').click(); await expect(page.locator('.as-palabras')).toBeVisible(); await page.click('#ovX'); },
    'al preferir el silencio': async page => { await boton(page, 'Prefiero decírselo en silencio').click(); },
    'al recargar': async page => { await page.reload(); await expect(page.locator('#rindex button').first()).toBeVisible(); },
    'al irse a otra página y volver': async page => { await page.goto('/privacidad/'); await page.goBack(); await expect(page.locator('#rindex button').first()).toBeVisible(); },
  };
  for (const [nombre, salir] of Object.entries(salidas)) test(nombre, async ({ page }) => {
    const { red, errores } = await preparar(page);
    await escribir(page); await salir(page);
    await sinRastro(page, red);
    if (/×|atrás|Escape/.test(nombre)) {   // al volver a entrar, la hoja está en blanco
      await expect(page.locator('#orar')).toBeHidden();
      await page.click('#capSolas'); await boton(page, 'Con preocupación').click(); await expect(page.locator('#asHoja')).toHaveValue('');
    }
    expect(errores).toEqual([]);
  });

  test('al cambiar de aplicación, la hoja se tapa; al volver, sigue lo escrito', async ({ page }) => {
    await preparar(page); await escribir(page);
    const ocultar = h => page.evaluate(h => { Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
    await ocultar(true); await expect(page.locator('#asHoja')).toBeHidden();
    await ocultar(false); await expect(page.locator('#asHoja')).toBeVisible(); await expect(page.locator('#asHoja')).toHaveValue(SECRETO);
  });

  for (const [como, texto, titulo] of [['Con preocupación', 'Pedir a la familia que rece por mí', 'Pedir oración'], ['Con gratitud', 'Dar gracias con la familia', 'Dar gracias']]) test(`el formulario de la familia se abre vacío (${titulo})`, async ({ page }) => {
    const { red } = await preparar(page);
    // Aunque hubiera algo a medias en ese formulario
    await capilla(page); await page.locator('.cap-tile', { hasText: titulo }).click(); await page.fill('#capTexto', 'algo a medias'); await page.goBack();
    await page.click('#capSolas'); await boton(page, como).click(); await page.fill('#asHoja', SECRETO);
    await boton(page, 'Ponerlo en sus manos').click(); await recibir(page);
    await boton(page, texto).click();
    await expect(page.locator('#orar')).toBeHidden();
    await expect(page.locator('#capT')).toHaveText(titulo); await expect(page.locator('#capTexto')).toHaveValue('');
    await sinRastro(page, red);
    await page.goBack(); await expect(page.locator('#capSolas')).toBeVisible();   // «atrás» vuelve a La capilla
  });

  test('el recuento solo dice «a-solas», una vez, al abrirlo', async ({ page }) => {
    const { red } = await preparar(page);
    await page.evaluate(() => { navigator.sendBeacon = u => { fetch(u, { mode: 'no-cors' }); return true; }; });
    await capilla(page); await page.waitForTimeout(300); red.length = 0;
    await page.click('#capSolas'); await boton(page, 'Con culpa').click(); await page.fill('#asHoja', SECRETO);
    await boton(page, 'Ponerlo en sus manos').click(); await recibir(page); await page.waitForTimeout(200);
    const envios = red.filter(x => x.includes('goatcounter'));
    expect(envios.map(x => new URL(x.split(' ')[1]).searchParams.get('p'))).toEqual(['a-solas']);
    expect(red.filter(x => !x.includes('goatcounter'))).toEqual([]);   // en todo el recorrido no se pide nada más
  });
});

test.describe('A solas con Él · sin conexión de verdad', () => {
  test.use({ serviceWorkers: 'allow' });
  test('con la app ya guardada en el móvil, abre y se recorre sin red', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
    await context.setOffline(true); await page.reload();
    await entrar(page); await boton(page, 'Solo quiero estar en silencio').click(); await recibir(page);
    await expect(page.locator('.as-palabra')).toContainText('El Señor es mi pastor');
  });
});

test.describe('A solas con Él · para todos', () => {
  test('con «Reducir movimiento» las palabras se van sin subir y la lámpara está quieta', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await preparar(page); await escribir(page);
    await boton(page, 'Ponerlo en sus manos').click();
    const p = page.locator('.as-palabras');
    const y0 = (await p.boundingBox()).y, o0 = +(await p.evaluate(e => getComputedStyle(e).opacity));
    await page.waitForTimeout(1800);
    expect((await p.boundingBox()).y).toBeCloseTo(y0, 0);
    expect(+(await p.evaluate(e => getComputedStyle(e).opacity))).toBeLessThan(o0);
    await expect(page.locator('#orar .cap-lampara')).toBeVisible({ timeout: 8000 });
    expect(await page.locator('#orar .cap-lampara').evaluate(l => l.getAnimations({ subtree: true }).length)).toBe(0);
  });

  test('sin «Reducir movimiento», las palabras suben', async ({ page }) => {
    await preparar(page); await escribir(page); await boton(page, 'Ponerlo en sus manos').click();
    const p = page.locator('.as-palabras'), y0 = (await p.boundingBox()).y;
    await page.waitForTimeout(1800); expect((await p.boundingBox()).y).toBeLessThan(y0 - 20);
  });

  // El teclado del iPhone no encoge la página: tapa la parte de abajo y solo lo dice visualViewport. Aquí se imita.
  for (const [w, h, visible, letra] of [[390, 844, 430, null], [375, 667, 330, null], [360, 740, 390, '26']]) test(`con el teclado abierto, «Ponerlo en sus manos» sigue a mano (${w}×${h}${letra ? ', letra al máximo' : ''})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    if (letra) await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
    await preparar(page); await entrar(page); await boton(page, 'Con enfado').click(); await page.locator('#asHoja').focus();
    await page.evaluate(v => { Object.defineProperty(visualViewport, 'height', { value: v, configurable: true }); visualViewport.dispatchEvent(new Event('resize')); }, visible);
    await page.fill('#asHoja', (SECRETO + '\n').repeat(20)); await page.waitForTimeout(400);   // la pantalla se ajusta una vez, con el teclado ya asentado
    const b = await boton(page, 'Ponerlo en sus manos').boundingBox(), a = await page.locator('#asHoja').boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(visible); expect(b.height).toBeGreaterThanOrEqual(44);
    expect(Math.min(a.y + a.height, b.y) - a.y).toBeGreaterThan(80);   // y queda sitio para ver lo que se escribe
    await page.evaluate(v => { Object.defineProperty(visualViewport, 'height', { value: v, configurable: true }); visualViewport.dispatchEvent(new Event('resize')); }, h);
    await expect(boton(page, 'Prefiero decírselo en silencio')).toBeVisible();
  });

  // Visto por Juan en su iPhone (25 dic): al escribir, la pantalla parpadeaba. Con cada tecla el iPhone mueve un poco
  // lo que queda a la vista (visualViewport); si la app se recoloca cada vez, los dos se persiguen. Aquí se imita ese vaivén.
  test('al escribir con el teclado abierto, la pantalla no se mueve ni parpadea', async ({ page }) => {
    await preparar(page); await entrar(page); await boton(page, 'Con enfado').click(); await page.locator('#asHoja').focus();
    const cambios = await page.evaluate(async () => {
      const vv = visualViewport, poner = (alto, top) => { for (const [k, v] of [['height', alto], ['offsetTop', top]]) Object.defineProperty(vv, k, { value: v, configurable: true });
        vv.dispatchEvent(new Event('resize')); vv.dispatchEvent(new Event('scroll')); };
      const espera = ms => new Promise(ok => setTimeout(ok, ms));
      poner(430, 0); await espera(1000);
      let n = 0; const o = new MutationObserver(l => { n += l.length; });
      o.observe(document.querySelector('#orar'), { attributes: true, attributeFilter: ['class', 'style'], subtree: true });
      const h = document.querySelector('#asHoja'), sitio = () => { const r = h.getBoundingClientRect(); return `${r.top},${r.height}`; }, sitios = new Set([sitio()]);
      for (let i = 0; i < 20; i++) {   // teclas con pausas normales: a veces asoma la barra de sugerencias, a veces la vista se desplaza
        h.value += 'a'; h.dispatchEvent(new Event('input', { bubbles: true }));
        poner(i % 2 ? 474 : 430, i % 3 ? 0 : 30); sitios.add(sitio()); await espera(30); sitios.add(sitio());
        poner(430, 0); await espera(i % 4 ? 60 : 300); sitios.add(sitio());
      }
      return { n, sitios: sitios.size };
    });
    expect(cambios).toEqual({ n: 0, sitios: 1 });
  });

  for (const [nombre, esquema, w, letra] of [['claro', 'light', 390], ['noche', 'dark', 390], ['360 px y letra al máximo', 'light', 360, '26'], ['360 px, noche y letra al máximo', 'dark', 360, '26']]) test(`WCAG 2.2 AA y nada se sale: ${nombre}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' }); await page.setViewportSize({ width: w, height: 740 });
    if (letra) await page.addInitScript(l => localStorage.setItem('pl-fs', l), letra);
    await preparar(page, { quien: 'miembro' });
    const mirar = async donde => {
      const r = await new AxeBuilder({ page }).include(donde).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map(v => [v.id, v.nodes.map(n => n.target.join())])).toEqual([]);
      expect(await page.evaluate(d => { const e = document.querySelector(d === '#orar' ? '#ovC' : d); return e.scrollWidth - e.clientWidth; }, donde)).toBeLessThanOrEqual(0);
      expect(await page.locator(donde).getByRole('button').evaluateAll(bs => bs.filter(b => b.offsetParent && b.closest('.cap-traes,#orar')).map(b => [b.textContent, b.getBoundingClientRect()]).filter(([, r]) => r.height < 44 || r.right > innerWidth || r.left < 0).map(x => x[0]))).toEqual([]);
    };
    await capilla(page); await expect(page.locator('.cap-abrazo')).toBeVisible(); await mirar('#capilla');
    await page.click('#capSolas'); await mirar('#orar');
    await boton(page, 'Con culpa').click(); await page.fill('#asHoja', SECRETO); await mirar('#orar');
    await boton(page, 'Prefiero decírselo en silencio').click(); await mirar('#orar');
    await recibir(page); await mirar('#orar');
    await boton(page, 'Volver a mi día, en paz').scrollIntoViewIfNeeded(); await boton(page, 'Volver a mi día, en paz').click();
    await expect(page.locator('#home')).toBeVisible();
    await page.unroute('**/api/**'); await page.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(YO.espera.datos) }));
    await capilla(page); await expect(page.locator('#capComprobar')).toBeVisible(); await mirar('#capilla');
  });
});
