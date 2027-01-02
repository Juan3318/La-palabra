// Capturas del vídeo «Qué es La Palabra de hoy» (scripts/video-presentacion): pantallas de verdad, servidor simulado, datos inventados.
// Uso: node scripts/video-presentacion/capturas.js <carpeta>
// La cabecera (servidor simulado) viene de scripts/video-app/capturas.js.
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
    if (u === '/api/capilla' && m === 'GET') return j({ velas_hoy: 14, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 4,   // «Te tengo presente» está en pausa: no sale
      numeros: { peticiones: { familia: 2, mias: 1 }, gracias: { familia: 1, mias: 0 }, presentes: 1 } });
    if (u === '/api/novenas' && m === 'GET') return j([{ clave: 'int-5', tipo: 'intencion', textos: 'por-una-intencion', nombre: 'Novena por una intención', desde: '2026-12-11', hasta: '2026-12-19', dia: 3, terminada: false,
      personas: 5, unido: true, mia: false, de_otro: true, ofrece: 'Carmen', propia: false, autor: 'María', intenciones: [{ texto: PET[0].texto, autor: 'María', mia: false }] }]);
    if (u === '/api/rosarios' && m === 'GET') return j([]);
    if (u === '/api/horas' && m === 'GET') return j([]);
    if (u === '/api/rato') return j({ intenciones: PET.filter(x => x.estado === 'pide' && !x.mia).map(x => ({ id: x.id, autor: x.autor, texto: x.texto, mia: false })) });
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
  const inicio = async () => { await p.waitForTimeout(300); await p.goto('http://app.local/').catch(() => p.waitForTimeout(500).then(() => p.goto('http://app.local/'))); await p.locator('#rindex button').first().waitFor({ timeout: 30000 }); await p.addStyleTag({ content: '#toast{display:none!important}' }); await p.waitForTimeout(800); };   // sin avisos sueltos («Ya están las lecturas de…») en las fotos


  await inicio();
  const fuera = () => p.evaluate(() => scrollTo(0, 0));
  // Lleva un apartado arriba del todo, justo debajo de la cabecera fija de la hoja
  const arriba = e => { e.scrollIntoView({ block: 'start' }); for (let x = e.parentElement; x; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 5 && getComputedStyle(x).overflowY !== 'visible') { x.scrollBy(0, -110); break; } };
  await paso('cada-dia', async () => {
    await shot('01-portada');
    await shot('02-leer', '#leerBtn');
    await p.click('#leerBtn'); await p.click('#fsUp'); await p.click('#fsUp'); await shot('03-lector-grande');
    await p.click('#fsDown'); await p.click('#fsDown'); await p.click('#backBtn'); await fuera();
    await shot('04-escuchar', '#escucharHoy');
    await p.click('#santoHome'); await shot('05-santo');
    await p.goBack().catch(() => {}); await p.waitForTimeout(400);
    if (await p.locator('#backBtn').isVisible()) await p.click('#backBtn');
    await fuera();
  });
  await paso('compartir', async () => {
    await shot('06-compartir-boton', '#shareBtn');
    await p.click('#shareBtn'); await p.waitForFunction(() => !/Preparando/.test(document.querySelector('#shareSub').textContent), null, { timeout: 30000 });
    await shot('07-compartir', '#optWa');
    await p.click('#shareX'); await fuera();
  });
  await paso('orar', async () => {
    await shot('08-orar', p.locator('.orar-min').nth(1));
    await p.locator('.orar-min').nth(1).click();
    for (let i = 0; i < 7; i++) { await shot('09-orar-paso' + i); if (!await p.locator('#ovSig').isVisible()) break; await p.click('#ovSig').catch(() => {}); if (i === 0) await p.locator('.ov-chips button').first().click().catch(() => {}); }
    await p.click('#ovX').catch(() => {}); await p.waitForTimeout(400); await fuera();
  });
  await paso('rosario', async () => {
    const ros = p.getByRole('button', { name: /Santo Rosario/ });
    await shot('10-rosario-boton', ros);
    await ros.click(); await p.click('#ovSig'); for (let i = 0; i < 4; i++) await p.click('.rs-tap');
    await shot('11-rosario');
    await p.click('#ovX'); await p.waitForTimeout(400); await fuera();
  });
  await paso('intenciones', async () => {
    const it = p.getByRole('button', { name: /Mis intenciones/ }).first();
    await shot('12-intenciones-boton', it);
    await it.click(); await p.waitForTimeout(800);
    const caja = p.locator('#inEscribir textarea, #inEscribir input').first();
    for (const t of ['la salud de la abuela', 'el trabajo de Pedro']) { await caja.fill(t); await p.locator('#inEscribir').getByRole('button', { name: 'Guardar' }).click(); await p.waitForTimeout(400); }
    await shot('13-intenciones');
    await inicio();
  });
  await paso('a-solas', async () => {
    const s = p.getByRole('button', { name: /A solas con Él/ }).first();
    await shot('14-asolas-boton', s);
    await s.click(); await p.waitForTimeout(1200); await shot('15-asolas');
    if (await p.locator('#ovSig').isVisible().catch(() => false)) { await p.click('#ovSig'); await shot('16-asolas-2'); }
    await p.click('#ovX').catch(() => {}); await inicio();
  });
  await paso('perfil', async () => {
    await p.click('#moreBtn'); await p.waitForTimeout(500); await shot('17-mas', '#perfilBtn');
    await p.click('#perfilBtn'); await p.waitForTimeout(300);
    await p.locator('#verUsoIA').scrollIntoViewIfNeeded(); await shot('19-perfil-abajo', '#verUsoIA');
    await p.click('#verUsoIA'); await p.waitForTimeout(500);
    await p.locator('#usoIA h3', { hasText: 'Tu oración no va' }).evaluate(arriba); await shot('20-ia');   // sin el nombre de Juan, que no quiere protagonismo
    await p.locator('#usoIA h3', { hasText: 'Lo que dice el Papa' }).evaluate(arriba); await shot('21-ia-papa');
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await inicio();
    await p.click('#moreBtn'); await p.waitForTimeout(500); await p.click('#ajustesBtn'); await shot('22-ajustes');
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await inicio();
  });
  await paso('capilla', async () => {
    await p.evaluate(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
    fase = 'dentro'; await inicio();
    await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor(); await p.waitForTimeout(1500); await shot('23-capilla');
    await shot('24-capilla-entera', null, { completa: true });
    await p.locator('#capRato').scrollIntoViewIfNeeded(); await shot('25-rato-boton', '#capRato');
    await p.click('#capRato'); await p.waitForTimeout(1200); await shot('26-rato');
    await inicio(); await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor();
    await p.getByRole('button', { name: /Rezar juntos/ }).first().click(); await p.waitForTimeout(1500); await shot('33-rezar-juntos');
    await shot('34-rezar-juntos-entera', null, { completa: true });
    await inicio(); await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor();
    await p.getByRole('button', { name: 'Pedir oración' }).first().click(); await p.locator('#capTexto').waitFor();
    await p.fill('#capTexto', 'Por mi entrevista de trabajo del jueves.'); await shot('27-pedir', p.getByRole('button', { name: 'Siguiente' }));
    await p.getByRole('button', { name: 'Siguiente' }).click(); await p.getByLabel('Uno de mis grupos').check();
    await p.getByLabel(/^Hermanos/).check(); await p.locator('#capResumen').evaluate(e => e.scrollIntoView({ block: 'end' })); await p.evaluate(() => scrollBy(0, 90)); await shot('28-quien-lo-ve');
    await p.goBack(); await p.goBack(); await p.waitForTimeout(300);
    await inicio(); await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor();
    await p.locator('.cap-puerta').first().click(); await p.locator('.cap-tarjeta').first().waitFor();
    const vela = p.locator('.cap-tarjeta').first().getByRole('button', { name: /Encender una vela/ });
    await shot('29-peticiones', vela);
    await vela.click(); await shot('30-vela', null, { espera: 450 });
    await inicio(); await p.click('#navCapilla'); await p.locator('.cap-puerta').nth(1).click(); await p.locator('.cap-tarjeta').first().waitFor(); await shot('31-gracias');
  });
  await paso('baja', async () => {
    await inicio(); await p.evaluate(() => { window.avisosEstado = async () => 'activado'; });   // en el navegador de pruebas no hay avisos: se enseña un móvil que los tiene activados
    await p.click('#moreBtn'); await p.waitForTimeout(400); await p.click('#perfilBtn'); await shot('18-perfil');
    await p.locator('#darmeDeBaja').scrollIntoViewIfNeeded(); await shot('32-perfil-capilla', '#darmeDeBaja');
  });

  fs.writeFileSync(path.join(SALIDA, 'manifiesto.json'), JSON.stringify(man, null, 1));
  await b.close();
  console.log('Capturas en', SALIDA);
})();
