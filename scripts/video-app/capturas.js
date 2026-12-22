// Capturas reales de la app para el vídeo de presentación (pantallas de verdad, servidor simulado).
// Uso: node scripts/video-app/capturas.js <carpeta>
// Cada captura guarda además dónde se toca a continuación (tap), para dibujar el dedo en el vídeo.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..', '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };
const SALIDA = process.argv[2] || 'capturas-video';
const HORA = '2026-12-13T10:00';

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await ctx.route('http://app.local/**', r => {
    let f = decodeURIComponent(new URL(r.request().url()).pathname); if (f.endsWith('/')) f += 'index.html';
    const ruta = path.join(RAIZ, f);
    if (!fs.existsSync(ruta)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(ruta), contentType: TIPOS[path.extname(ruta)] || 'application/octet-stream' });
  });
  await ctx.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(RAIZ, 'tests/stubs/gsi.js')) }));

  // Servidor simulado: «fase» decide quién soy.
  const hace = m => new Date(new Date(HORA + ':00+01:00').getTime() - m * 60000).toISOString();
  let fase = 'fuera';
  const PET = [
    { id: 5, estado: 'pide', texto: 'Por mi padre, que está ingresado en el hospital. Que tenga fuerzas.', respuesta: null, autor: 'María', mia: false, para: { todos: true }, velas: 6, vela_hoy: false, creada_en: hace(120), gracias_en: null },
    { id: 6, estado: 'pide', texto: 'Por una situación difícil en mi familia. Paz y luz para saber qué hacer.', respuesta: null, autor: null, mia: false, para: { todos: true }, velas: 4, vela_hoy: false, creada_en: hace(300), gracias_en: null },
    { id: 7, estado: 'pide', texto: 'Por mi hijo, que empieza en un colegio nuevo.', respuesta: null, autor: 'Pedro', mia: false, para: { tu: true, otros: 4 }, velas: 3, vela_hoy: false, creada_en: hace(1500), gracias_en: null },
    { id: 8, estado: 'pide', texto: 'Por mi entrevista de trabajo del jueves.', respuesta: null, autor: 'Ana', mia: true, para: { n: 5, grupo: 'Hermanos' }, velas: 3, vela_hoy: false, creada_en: hace(2900), gracias_en: null,
      quienes: [{ nombre: 'Luis', cuando: hace(10) }, { nombre: 'María', cuando: hace(90) }, { nombre: 'Carmen', cuando: hace(400) }] },
    { id: 9, estado: 'gracias', texto: 'Por las pruebas de mi madre.', respuesta: '¡Han salido bien! Gracias por vuestras velas.', autor: 'Lucía', mia: false, para: { todos: true }, velas: 9, vela_hoy: false, creada_en: hace(6000), gracias_en: hace(240) },
  ];
  const PARA_TI = { nuevas: 3, items: [
    { tipo: 'vela', cuando: hace(10), nueva: true, peticion_id: 8, quien: 'Luis', texto: 'Por mi entrevista de trabajo del jueves.' },
    { tipo: 'presente', cuando: hace(60), nueva: true, quien: 'Teresa' },
    { tipo: 'peticion', estado: 'pide', cuando: hace(1500), nueva: true, peticion_id: 7, quien: 'Pedro', texto: 'Por mi hijo, que empieza en un colegio nuevo.' },
    { tipo: 'gracias', cuando: hace(2000), nueva: false, peticion_id: 9, quien: 'Lucía', texto: 'Por las pruebas de mi madre.' },
  ] };
  await ctx.route('**/api/**', r => {
    const url = new URL(r.request().url()), u = url.pathname, m = r.request().method();
    const j = (d, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(d) });
    if (u === '/api/yo') return fase === 'fuera' ? j({ error: 'sin-sesion' }, 401) : j({ nombre: 'Ana', estado: fase === 'espera' ? 'pendiente' : 'aprobado', es_admin: false });
    if (u === '/api/entrar') return j({ nombre: 'Ana', estado: 'pendiente', es_admin: false });
    if (u === '/api/peticiones' && m === 'GET') { const f = url.searchParams.get('filtro'); return j(f === 'mias' ? PET.filter(x => x.mia) : PET); }
    if (u === '/api/peticiones' && m === 'POST') return j({ id: 20, avisados: 5 }, 201);
    const d = u.match(/^\/api\/peticiones\/(\d+)$/); if (d && m === 'GET') return j(PET.find(x => x.id === +d[1]));
    const v = u.match(/^\/api\/peticiones\/(\d+)\/vela$/); if (v) { const x = PET.find(y => y.id === +v[1]); x.velas++; x.vela_hoy = true; return j({ velas: x.velas, vela_hoy: true }); }
    if (u === '/api/para-ti') return j(PARA_TI);
    // Entrada de La capilla (v70 en adelante): números de cada puerta, velas de hoy y quién te tiene presente
    if (u === '/api/capilla' && m === 'GET') return j({ velas_hoy: 14, presentes: { nombres: ['Teresa'], mas: 0 }, acompanar: null, rato: 0,
      numeros: { peticiones: { familia: 2, mias: 1 }, gracias: { familia: 1, mias: 0 }, presentes: 1 } });
    if (u === '/api/familia') return j([{ id: 2, nombre: 'Carmen' }, { id: 3, nombre: 'Jorge' }, { id: 4, nombre: 'Luis' }, { id: 5, nombre: 'María' }, { id: 6, nombre: 'Pedro' }, { id: 7, nombre: 'Teresa' }]);
    if (u === '/api/grupos' && m === 'GET') return j([{ id: 2, nombre: 'Hermanos', miembros: [2, 3, 4, 5, 6] }]);
    return r.fulfill({ status: 204, body: '' });
  });

  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERROR JS:', e.message));
  await p.clock.setFixedTime(new Date(HORA));
  const man = {};
  // shot(nombre, tap?): foto de la pantalla actual y caja del sitio que se toca después.
  const shot = async (n, tap, { completa = false, espera = 700 } = {}) => {
    await p.waitForTimeout(espera);
    let caja = null;
    if (tap) { const l = typeof tap === 'string' ? p.locator(tap).first() : tap; await l.evaluate(e => { const r = e.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 110) e.scrollIntoView({ block: 'center' }); }).catch(() => {}); await p.waitForTimeout(350); caja = await l.boundingBox(); }
    await p.screenshot({ path: path.join(SALIDA, n + '.png'), fullPage: completa });
    man[n] = { tap: caja && { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2, w: caja.width, h: caja.height }, completa };
    console.log('ok', n);
  };
  const paso = async (n, f) => { try { await f(); } catch (e) { console.log('FALLO', n, e.message.split('\n')[0]); } };
  const inicio = async () => { await p.goto('http://app.local/'); await p.locator('#rindex button').first().waitFor({ timeout: 30000 }); await p.addStyleTag({ content: '#toast{display:none!important}' }); await p.waitForTimeout(800); };   // sin avisos sueltos («Ya están las lecturas de…») en las fotos

  await inicio();
  await paso('portada', async () => {
    await shot('01-portada');
    await p.evaluate(() => scrollTo(0, 0));
    await shot('02-portada-entera', null, { completa: true });
  });
  await paso('lecturas', async () => {
    await shot('03-leer', '#leerBtn');
    await p.click('#leerBtn'); await shot('04-lector', '#fsUp');
    await p.click('#fsUp'); await p.click('#fsUp'); await shot('05-lector-grande');
    await p.click('#fsDown'); await p.click('#fsDown');
    await p.locator('#rtrack .rcard').nth(1).scrollIntoViewIfNeeded().catch(() => {});
    await p.evaluate(() => goCard(1, false)); await shot('06-lector-salmo', '#backBtn');
    await p.click('#backBtn'); await p.evaluate(() => scrollTo(0, 0));
  });
  await paso('escuchar', async () => {
    await shot('07-escuchar', '#escucharHoy');
  });
  await paso('santo', async () => {
    await shot('08-santo', '#santoHome');
    await p.click('#santoHome'); await shot('09-santo-tarjeta');
    await p.goBack().catch(() => {}); await p.waitForTimeout(400);
    if (await p.locator('#backBtn').isVisible()) await p.click('#backBtn');
    await p.evaluate(() => scrollTo(0, 0));
  });
  await paso('orar', async () => {
    await shot('10-orar', p.locator('.orar-min').nth(1));
    await p.locator('.orar-min').nth(1).click(); await shot('11-orar-respira', '#ovSig');
    await p.click('#ovSig'); await p.locator('.ov-chips button').first().click(); await shot('12-orar-temas', '#ovSig');
    await p.click('#ovSig'); await shot('13-orar-palabra', '#ovSig');
    await p.click('#ovSig'); await shot('14-orar-meditar', '#ovSig');
    await p.click('#ovSig'); await shot('15-orar-hoy', '#ovSig');
    await p.click('#ovSig'); await shot('16-orar-rezo-por');
    await p.click('#ovX');
  });
  await paso('rosario', async () => {
    const ros = p.getByRole('button', { name: /Santo Rosario/ });
    await shot('17-rosario-boton', ros);
    await ros.click(); await shot('18-rosario-inicio', '#ovSig');
    await p.click('#ovSig'); await shot('19-rosario-misterio', '.rs-tap');
    for (let i = 0; i < 4; i++) await p.click('.rs-tap');
    await shot('20-rosario-cuentas');
    await p.click('#ovX');
  });
  await paso('intenciones', async () => {
    const it = p.getByRole('button', { name: /Mis intenciones/ }).first();
    await shot('21-intenciones-boton', it);
    await it.click(); await p.locator('#inN').waitFor();
    const anadir = p.locator('#inForm').getByRole('button', { name: 'Añadir' });
    await p.fill('#inN', 'Por la salud de la abuela'); await shot('22-intenciones', anadir);
    await anadir.click(); await p.locator('#inPido').scrollIntoViewIfNeeded(); await shot('23-intenciones-lista');
    await p.click('#inX');
  });
  await paso('compartir', async () => {
    await shot('24-compartir-boton', '#shareBtn');
    await p.click('#shareBtn'); await p.waitForFunction(() => !/Preparando/.test(document.querySelector('#shareSub').textContent), null, { timeout: 30000 }); await shot('25-compartir', '#optWa');
    await p.click('#shareX');
  });
  await paso('mas', async () => {
    await shot('26-mas-boton', '#moreBtn');
    await p.click('#moreBtn'); await shot('27-calendario', '#goSunday');
    await p.locator('#evAccesos').scrollIntoViewIfNeeded(); await shot('28-mas-eventos', '#evAnadir');
    await p.click('#evAnadir'); await p.locator('#evForm').waitFor(); await shot('29-evento-nuevo');
    await p.click('#evX'); await p.waitForTimeout(400);
    if (!await p.locator('#more').isVisible()) await p.click('#moreBtn');
    await p.locator('[data-noche="si"]').scrollIntoViewIfNeeded(); await shot('30-mas-noche', '[data-noche="si"]');
    await p.click('[data-noche="si"]'); await p.waitForTimeout(400);
    await p.locator('#copiaGuardar').scrollIntoViewIfNeeded(); await shot('31-mas-copia', '#copiaGuardar');
    await p.click('#moreX'); await p.evaluate(() => scrollTo(0, 0)); await shot('32-noche-portada');
    await p.click('#moreBtn'); await p.click('[data-noche="auto"]'); await p.click('#moreX');
  });
  await paso('capilla-unirse', async () => {
    fase = 'fuera'; await inicio();
    await shot('33-capilla-barra', '#navCapilla');
    await p.click('#navCapilla'); await p.locator('#capEdad').waitFor(); await p.evaluate(() => scrollTo(0, 0)); await shot('34a-capilla-invitacion-arriba', null, { espera: 900 });
    await shot('34-capilla-invitacion', '#capEdad');
    await p.check('#capEdad'); await p.check('#capConsiento'); await p.locator('#gsiBtn').waitFor(); await shot('35-capilla-casillas', '#gsiBtn');
    fase = 'espera'; await p.evaluate(() => window.__gsiResponder('x')); await shot('36-capilla-espera');
    fase = 'dentro'; await p.click('#navToday'); await p.click('#navCapilla'); await shot('37-capilla-bienvenida');
  });
  await paso('capilla-dentro', async () => {
    await p.evaluate(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    await inicio();
    await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor(); await shot('38-capilla-portada', p.locator('.cap-puerta').first());   // la primera puerta es «Peticiones»
    await p.locator('.cap-puerta').first().click(); await p.locator('.cap-tarjeta').first().waitFor();
    const vela = p.locator('.cap-tarjeta').first().getByRole('button', { name: /Encender una vela/ });
    await shot('39-peticiones', vela);
    await vela.click(); await shot('40-vela-1', null, { espera: 150 }); await shot('41-vela-2', null, { espera: 300 }); await shot('42-vela-3', null, { espera: 700 });
    await shot('43-peticiones-ver', p.locator('.cap-tarjeta').nth(2).getByRole('button', { name: 'Ver la petición' }), { espera: 300 });
    await p.locator('.cap-tarjeta').nth(2).getByRole('button', { name: 'Ver la petición' }).click(); await p.locator('#capT').waitFor(); await shot('44-detalle');
    // «Gracias» es la segunda puerta de la entrada
    await p.click('#navToday'); await p.click('#navCapilla'); await p.locator('.cap-puerta').nth(1).click(); await p.locator('.cap-tarjeta').first().waitFor(); await shot('45-gracias');
    await p.click('#navToday'); await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor();
    const pedir = p.getByRole('button', { name: 'Pedir oración' });
    await shot('46-capilla-pedir', pedir);
    await pedir.click(); await p.locator('#capTexto').waitFor();
    await p.fill('#capTexto', 'Por mi entrevista de trabajo del jueves.'); await shot('47-pedir-paso1', p.getByRole('button', { name: 'Siguiente' }));
    await p.getByRole('button', { name: 'Siguiente' }).click(); await p.getByLabel('Uno de mis grupos').check();
    await p.getByLabel(/^Hermanos/).check(); await p.getByLabel('Sin mi nombre').check(); await p.locator('#capResumen').evaluate(e => e.scrollIntoView({ block: 'end' })); await p.evaluate(() => scrollBy(0, 90)); await shot('48-pedir-paso2');
    await p.getByRole('button', { name: '+ Crear un grupo' }).click(); await p.getByLabel('Carmen').waitFor(); await shot('49-grupo-nuevo');
    await p.goBack(); await p.goBack(); await p.waitForTimeout(300);
    await p.click('#navToday'); await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor();
    await shot('50-capilla-parati', p.locator('.cap-puerta').first());
    await p.locator('.cap-puerta').first().click(); await p.locator('#capT').waitFor(); await shot('51-para-ti', p.locator('.cap-aviso').nth(1));
    await p.locator('.cap-aviso').nth(1).click(); await p.locator('#capT').waitFor(); await shot('52-presente');
    await p.goBack(); await p.goBack(); await p.locator('.cap-puerta').nth(1).click(); await p.getByRole('button', { name: 'Mías' }).click();
    await p.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click(); await p.locator('#capT').waitFor(); await shot('53-mi-peticion', '#capDarGracias');
  });
  await paso('presente-intenciones', async () => {
    await p.click('#navToday'); await p.evaluate(() => scrollTo(0, 0));
    await p.getByRole('button', { name: /Mis intenciones/ }).first().click(); await p.locator('#inN').waitFor();
    await p.fill('#inN', 'Por Teresa, que pasa una mala racha');
    await p.selectOption('#inFamQuien', { label: 'Teresa' }).catch(() => {});
    await p.check('#inPresente').catch(() => {});
    await shot('54-te-tengo-presente', '#inPresente');
    await p.click('#inX');
  });
  await paso('mis-grupos', async () => {
    await p.click('#moreBtn'); await p.locator('#misGrupos').scrollIntoViewIfNeeded(); await shot('55-mas-grupos', '#misGrupos');
    await p.click('#moreX');
  });

  fs.writeFileSync(path.join(SALIDA, 'manifiesto.json'), JSON.stringify(man, null, 1));
  await b.close();
  console.log('Capturas en', SALIDA);
})();
