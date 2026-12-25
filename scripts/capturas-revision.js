// Capturas de todas las pantallas de la app, para revisarla de un vistazo.
// Uso: node scripts/capturas-revision.js <carpeta-de-salida> [AAAA-MM-DDTHH:MM]
// Saca cada pantalla en un móvil normal (390 px) y uno estrecho (360 px), en modo claro y noche,
// y la oración con la letra al máximo. No necesita servidor: sirve los ficheros del repositorio directamente.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };

const SALIDA = process.argv[2] || 'capturas';
const HORA = process.argv[3] || '2026-12-06T10:00';

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const b = await chromium.launch();
  const variantes = [
    { nom: '390-claro', w: 390, esquema: 'light' },
    { nom: '360-claro', w: 360, esquema: 'light' },
    { nom: '390-noche', w: 390, esquema: 'dark' },
    { nom: '360-letra-max', w: 360, esquema: 'light', letra: '26' },
  ];
  for (const v of variantes) {
    const ctx = await b.newContext({ viewport: { width: v.w, height: 844 }, deviceScaleFactor: 1, colorScheme: v.esquema });
    await ctx.route('http://app.local/**', r => {
      let f = decodeURIComponent(new URL(r.request().url()).pathname); if (f.endsWith('/')) f += 'index.html';
      const ruta = path.join(RAIZ, f);
      if (!fs.existsSync(ruta)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(ruta), contentType: TIPOS[path.extname(ruta)] || 'application/octet-stream' });
    });
    const p = await ctx.newPage();
    // La app puede recargarse sola al estrenar su copia sin conexión: eso corta la carga en curso (ERR_ABORTED), pero la página llega igual.
    const ir = async url => { try { await p.goto(url); } catch (e) { if (!/ERR_ABORTED|interrupted/.test(e.message)) throw e; await p.waitForLoadState('load'); } };
    p.on('pageerror', e => console.log(`[${v.nom}] ERROR JS:`, e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.log(`[${v.nom}] consola:`, m.text()); });
    if (v.letra) await p.addInitScript(l => localStorage.setItem('pl-fs', l), v.letra);
    await p.clock.setFixedTime(new Date(HORA));
    await ir('http://app.local/');
    await p.locator('#rindex button').first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1200);
    const foto = async (n, completa) => { await p.waitForTimeout(700); await p.screenshot({ path: path.join(SALIDA, `${v.nom}-${n}.png`), fullPage: !!completa }); };
    const intenta = async (n, f) => { try { await f(); } catch (e) { console.log(`[${v.nom}] no se pudo capturar ${n}: ${e.message.split('\n')[0]}`); } };

    await foto('01-portada');
    await foto('02-portada-entera', true);
    await intenta('lector', async () => { await p.click('#leerBtn'); await foto('03-lector'); await p.click('#backBtn'); });
    await intenta('compartir', async () => { await p.click('#shareBtn'); await foto('04-compartir'); await p.click('#shareX'); });
    await intenta('calendario', async () => { await p.click('#moreBtn'); await foto('05-calendario'); await p.click('#ajustesBtn'); await foto('05b-ajustes', true); await p.keyboard.press('Escape'); await p.click('#perfilBtn'); await foto('05c-perfil', true); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); });
    await intenta('orar', async () => {
      await p.locator('.orar-min').nth(1).click(); await foto('06-orar-respira');
      await p.click('#ovSig'); await p.locator('.ov-chips button').first().click(); await foto('07-orar-temas');
      await p.click('#ovSig'); await foto('08-orar-palabra');
      await p.click('.ov-leer'); await foto('08b-orar-evangelio');
      await p.click('#ovSig'); await foto('09-orar-meditar');
      await p.click('#ovSig'); await foto('10-orar-hoy');
      await p.clock.setFixedTime(new Date(new Date(HORA).getTime() + 61_000)); await p.locator('#ovAlt').waitFor(); await foto('10b-orar-fin-silencio');
      await p.click('#ovSig'); await foto('11-orar-rezo-por');
      await p.click('#ovX');
    });
    await intenta('rosario', async () => {
      await p.click('.orar-rosario'); await foto('12-rosario-inicio');
      await p.click('#ovSig'); await p.click('.rs-tap'); await p.click('.rs-tap'); await foto('13-rosario-misterio');
      await p.click('#ovX');
    });
    // La capilla (oculta tras ?capilla=1): invitación, espera y bienvenida, con un servidor simulado.
    await intenta('capilla', async () => {
      let yo = { status: 401, body: '{"error":"sin-sesion"}' };
      await p.route('**/api/**', r => r.fulfill({ status: yo.status, contentType: 'application/json', body: yo.body }));
      await p.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(RAIZ, 'tests/stubs/gsi.js')) }));
      await ir('http://app.local/?capilla=1');
      await p.locator('#rindex button').first().waitFor({ timeout: 30000 });
      await foto('14-capilla-barra');
      await p.click('#navCapilla'); await p.locator('#capEdad').waitFor(); await foto('15-capilla-invitacion', true);
      yo = { status: 200, body: '{"nombre":"Ana","estado":"pendiente","es_admin":false}' };
      await p.check('#capEdad'); await p.check('#capConsiento'); await p.locator('#gsiBtn').waitFor();
      await p.evaluate(() => window.__gsiResponder('x')); await foto('16-capilla-espera');
      yo = { status: 200, body: '{"nombre":"Ana","estado":"aprobado","es_admin":false}' };
      await p.click('#navToday'); await p.click('#navCapilla'); await foto('17-capilla-bienvenida');
    });
    await intenta('administración', async () => {
      await p.unroute('**/api/**');
      await p.route('**/api/**', r => {
        const u = new URL(r.request().url()).pathname, j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify(d) });
        if (u === '/api/yo') return j({ nombre: 'Juan', estado: 'aprobado', es_admin: true });
        if (u === '/api/admin/solicitudes') return j([{ id: 7, nombre: 'Ana María Pérez', correo: 'anamaria.perez@ejemplo.es', creado_en: '2026-12-13T09:30:00Z' }]);
        if (u === '/api/admin/miembros') return j([{ id: 1, nombre: 'Juan', nombre_google: 'Juan', correo: 'juan@ejemplo.es', es_admin: true, aprobado_en: '2026-12-13T08:00:00Z' }, { id: 3, nombre: 'Ángela García', nombre_google: 'angra', correo: 'angra@ejemplo.es', es_admin: false, aprobado_en: '2026-12-14T08:00:00Z' }]);
        if (u === '/api/admin/bajas') return j([{ id: 5, tipo: 'baja', nombre: 'Luisa', creado_en: '2026-12-13T09:00:00Z' }]);
        if (u === '/api/admin/resumen') return j({ solicitudes: 1, bajas: 1 });
        if (u === '/api/admin/panel') {
          const q = new URL(r.request().url()).searchParams;
          const t = (x = {}) => ({ peticiones: 22, gracias: 6, respuestas: 4, velas: 147, presentes: 9, solicitudes: 'menos-de-3', altas: 3, bajas: 'menos-de-3', activos: q.get('tipo') ? 14 : null, miembros: 18, peticiones_vistas: 22, peticiones_con_vela: 21, a_familia: 15, a_grupo: 5, a_personas: 8, anonimas: 'menos-de-3', retiradas: 1, dias_respuesta: 6, con_3_personas: 17, repiten: q.get('tipo') ? 11 : null, horas_paso: 5, horas_primera_vela: 2, ...x });
          return j({ actual: t(), antes: q.get('cdesde') ? t({ peticiones: 18, gracias: 3, velas: 121, activos: q.get('tipo') ? 11 : null, miembros: 15 }) : null,
            semanas: [1, 0, 2, 3, 1, 4, 2, 5, 3, 6, 4, 5].map((n, k) => ({ inicio: new Date(Date.UTC(2026, 8, 21 + 7 * k)).toISOString().slice(0, 10), peticiones: n })), datos_desde: '2026-11-20' });
        }
        return r.fulfill({ status: 204, body: '' });
      });
      await ir('http://app.local/?capilla=1'); await p.locator('#rindex button').first().waitFor({ timeout: 30000 });
      await p.click('#moreBtn'); await p.click('#perfilBtn'); await p.locator('#abrirAdmin').waitFor();
      await p.locator('#capMas').scrollIntoViewIfNeeded(); await foto('18-mas-capilla');
      await p.click('#abrirAdmin'); await p.locator('#adminMiembros li').nth(1).waitFor(); await foto('19-administrar');
      await p.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Rechazar' }).click(); await foto('20-confirmar-rechazo');
      await p.click('#capConfirmaNo');
      await p.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Dar paso' }).click(); await foto('21-dar-paso-nombre');
      await p.fill('#darPasoNombre', 'Ana María'); await p.click('#darPasoSi'); await foto('22-dado-paso');
      await p.getByRole('button', { name: 'Ángela García: ver su ficha' }).click(); await foto('23-ficha');
      await p.click('#fichaX'); await p.click('#abrirPanel'); await p.locator('.panel-cifra').first().waitFor(); await foto('23b-panel');
      // El PDF del panel, una sola vez, para revisarlo como lo verá Juan.
      if (v === variantes[0]) {
        const b64 = await p.evaluate(async () => { const f = crearPdf(await prepararPdf()); const b = new Uint8Array(await f.arrayBuffer()); let s = ''; b.forEach(x => { s += String.fromCharCode(x); }); return btoa(s); });
        fs.writeFileSync(path.join(SALIDA, 'panel-informe.pdf'), Buffer.from(b64, 'base64'));
      }
      await p.selectOption('#panelTipo', 'medida'); await p.fill('#panelDesde', '2026-11-03'); await p.fill('#panelHasta', '2026-11-05'); await foto('23c-panel-pocos-dias');
      await p.click('#panelX'); await p.click('#adminX');
    });
    // La capilla por dentro (Fase 1B): entrada con números, lista, detalle con «Nuevo», pedir, grupos y mi petición.
    await intenta('peticiones', async () => {
      const hace = m => new Date(Date.now() - m * 60000).toISOString();
      const PET = [
        { id: 5, estado: 'pide', texto: 'Por mi padre, que está ingresado en el hospital. Que tenga fuerzas.', respuesta: null, autor: 'María', mia: false, para: { todos: true }, velas: 7, vela_hoy: false, creada_en: hace(120), gracias_en: null, novedad_en: hace(30),
          novedades: [{ id: 31, texto: 'Ya está en planta y ha comido algo. Gracias por vuestras velas.', creada_en: hace(30), mi_reaccion: null }, { id: 30, texto: 'Le operan mañana a primera hora.', creada_en: hace(1500), mi_reaccion: 'rezo' }] },
        { id: 6, estado: 'pide', texto: 'Por una situación difícil en mi familia. Paz y luz para saber qué hacer.', respuesta: null, autor: null, mia: false, para: { todos: true }, velas: 4, vela_hoy: true, creada_en: hace(300), gracias_en: null },
        { id: 7, estado: 'pide', texto: 'Por mi hijo, que empieza en un colegio nuevo.', respuesta: null, autor: 'Pedro', mia: false, para: { tu: true, otros: 4 }, velas: 3, vela_hoy: false, creada_en: hace(1500), gracias_en: null },
        { id: 8, estado: 'pide', texto: 'Por mi entrevista de trabajo del jueves.', respuesta: null, autor: 'Ana', mia: true, para: { n: 5, grupo: 'Hermanos' }, velas: 5, vela_hoy: false, creada_en: hace(2900), gracias_en: null,
          quienes: [{ nombre: 'Luis', cuando: hace(10) }, { nombre: 'María', cuando: hace(90) }, { nombre: 'Carmen', cuando: hace(400) }],
          novedades: [{ id: 40, texto: 'Me han llamado para una segunda entrevista.', creada_en: hace(200), mi_reaccion: null, reacciones: [{ nombre: 'Luis', r: 'rezo' }, { nombre: 'Carmen', r: 'rezo' }, { nombre: 'María', r: 'acompano' }] }] },
        { id: 9, estado: 'gracias', texto: 'Por las pruebas de mi madre.', respuesta: '¡Han salido bien! Gracias por vuestras velas.', autor: 'Lucía', mia: false, para: { todos: true }, velas: 9, vela_hoy: false, creada_en: hace(6000), gracias_en: hace(240), novedades: [], mi_reaccion: 'gracias' },
      ];
      const CAPILLA = { velas_hoy: 12, presentes: { nombres: ['Teresa'], mas: 0 }, acompanar: { id: 3, texto: 'Por mi madre, que empieza el tratamiento el lunes.', autor: 'Carmen', velas: 4 }, rato: 4,
        numeros: { peticiones: { familia: 3, mias: 1 }, gracias: { familia: 1, mias: 0 }, presentes: 1 } };
      // Números de cada tarjeta y la última vez que se abrió (lo posterior sale como «Nuevo»).
      Object.assign(PET[0], { nuevas: 1, vista_en: hace(60) }); Object.assign(PET[2], { nueva: true }); Object.assign(PET[3], { nuevas: 1, vista_en: hace(60) });
      await p.unroute('**/api/**');
      await p.route('**/api/**', r => {
        const u = new URL(r.request().url()).pathname, m = r.request().method(), j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify(d) });
        if (u === '/api/yo') return j({ nombre: 'Ana', estado: 'aprobado', es_admin: false });
        if (u === '/api/peticiones' && m === 'GET') return j(new URL(r.request().url()).searchParams.get('filtro') === 'mias' ? PET.filter(x => x.mia) : PET);
        const d = u.match(/^\/api\/peticiones\/(\d+)$/); if (d && m === 'GET') return j(PET.find(x => x.id === +d[1]));
        if (u === '/api/capilla') return j(CAPILLA);
        if (u === '/api/rato') return j({ intenciones: [{ id: 3, texto: 'Por mi madre, que empieza el tratamiento el lunes.', autor: 'Carmen', mia: false }, { id: 8, texto: 'Por el trabajo nuevo.', autor: 'Ana', mia: true }] });
        if (u === '/api/peticiones/3/vela') return j({ velas: 5, vela_hoy: true });
        if (u === '/api/familia') return j([{ id: 2, nombre: 'Carmen' }, { id: 3, nombre: 'Jorge' }, { id: 4, nombre: 'Luis' }, { id: 5, nombre: 'María' }, { id: 6, nombre: 'Pedro' }]);
        if (u === '/api/grupos') return j([{ id: 2, nombre: 'Hermanos', miembros: [2, 3, 4, 5, 6] }]);
        return r.fulfill({ status: 204, body: '' });
      });
      await ir('http://app.local/?capilla=1'); await p.evaluate(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
      await ir('http://app.local/?capilla=1'); await p.locator('#rindex button').first().waitFor({ timeout: 30000 });
      await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor(); await p.locator('.cap-acompana').waitFor(); await foto('24-capilla-portada', true);
      await p.evaluate(() => capIr('rato')); await p.locator('.cap-rato-texto').waitFor(); await foto('24b-rato');
      await p.getByRole('button', { name: 'Salir' }).click(); await p.getByRole('button', { name: 'Encender una vela' }).click(); await p.locator('.cap-cierre').waitFor(); await foto('24c-cierre-vela');
      await p.getByRole('button', { name: 'Volver a la capilla' }).click(); await p.locator('.cap-puerta').first().waitFor();
      await p.locator('.cap-puerta').first().click(); await p.locator('.cap-tarjeta').first().waitFor(); await foto('25-peticiones', true);
      await p.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click(); await p.locator('#capT').waitFor(); await foto('26-detalle');
      await p.goBack(); await p.locator('.cap-tarjeta').first().waitFor();
      await p.getByRole('button', { name: /^Gracias/ }).click(); await p.locator('.cap-tarjeta').first().waitFor(); await foto('27-gracias');
      if (await p.evaluate(() => !!CAP_PANTALLAS.pedir)) {
        await p.click('#navToday'); await p.click('#navCapilla'); await p.locator('.cap-puerta').first().waitFor();
        await p.getByRole('button', { name: 'Pedir oración' }).click(); await p.locator('#capTexto').waitFor();
        await p.fill('#capTexto', 'Por mi entrevista de trabajo del jueves.'); await foto('28-pedir-paso1');
        await p.getByRole('button', { name: 'Siguiente' }).click(); await p.getByLabel('Uno de mis grupos').check();
        await p.getByLabel(/^Hermanos/).check(); await p.getByLabel('Sin mi nombre').check(); await foto('29-pedir-paso2', true);
        await p.getByRole('button', { name: '+ Crear un grupo' }).click(); await p.getByLabel('Carmen').waitFor(); await foto('29b-grupo-nuevo', true);
        await p.goBack(); await p.goBack();
      }
      {
        await p.click('#navToday'); await p.click('#navCapilla'); await p.locator('.cap-puerta').first().click(); await p.getByRole('button', { name: /^Mías/ }).click();
        await p.locator('.cap-tarjeta').first().getByRole('button', { name: 'Ver la petición' }).click(); await p.locator('#capT').waitFor(); await foto('31-mi-peticion', true);
      }
    });
    // Rosario viviente: invitación, el Rosario de la familia, rezar mi misterio, convocar y lo que ve quien convoca.
    await intenta('rosario', async () => {
      const cierre = new Date(Date.now() + 30 * 3600e3).toISOString();
      const INTS = [{ texto: 'Por mi madre, que la operan el jueves', autor: 'Carmen', mia: false }, { texto: 'Por mi trabajo, que está difícil', autor: 'Luis', mia: false },
        { texto: 'Por un hijo que se ha alejado', autor: null, mia: false }, { texto: 'Por los enfermos de la parroquia', autor: 'María', mia: false }];
      const V = x => ({ id: 7, peticion_id: 5, autor: 'Carmen', mio: false, misterios: 5, serie: 'dolorosos', cierre_en: cierre, abierto: true, completo: false,
        rezados: [1, 2], unidos: { nombres: ['Carmen', 'Luis', 'María'], mas: 3 }, unido: true, mis: [{ numero: 3, rezado: false, con: [], ya_rezado_por: null }], intenciones: INTS, ...x });
      let vista = V({ unido: false, mis: [], rezados: [] });
      await p.unroute('**/api/**');
      await p.route('**/api/**', r => {
        const u = new URL(r.request().url()).pathname, j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify(d) });
        if (u === '/api/yo') return j({ nombre: 'Ana', estado: 'aprobado', es_admin: false });
        if (u === '/api/rosarios/7') return j(vista);
        if (u === '/api/rosarios') return j([{ id: 7, peticion_id: 5, abierto: true, misterio_pendiente: true }]);
        if (u === '/api/rosarios/plazo') return j({ cierre });
        if (u === '/api/capilla') return j({ velas_hoy: 3, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } });
        if (u === '/api/familia') return j([{ id: 2, nombre: 'Carmen' }, { id: 3, nombre: 'Jorge' }, { id: 4, nombre: 'Luis' }]);
        if (u === '/api/grupos' || u === '/api/peticiones') return j([]);
        return r.fulfill({ status: 204, body: '' });
      });
      await ir('http://app.local/?capilla=1'); await p.evaluate(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
      await ir('http://app.local/?capilla=1'); await p.locator('.ros-hoy').waitFor({ timeout: 30000 }); await foto('40-hoy-misterio');
      await p.click('.ros-hoy'); await p.locator('#rosMeUno').waitFor(); await foto('41-rosario-invitacion', true);
      vista = V();
      await p.evaluate(() => capIr('rosario', { id: 7 })); await p.locator('.ros-corona').waitFor(); await foto('42-rosario-familia', true);
      await p.getByRole('button', { name: 'Rezar mi misterio' }).click(); await p.locator('.ros-cuenta-btn').first().waitFor();
      for (let k = 0; k < 4; k++) await p.locator('.ros-cuenta-btn').nth(k).click();
      await p.getByRole('button', { name: 'Ver el texto' }).click(); await foto('43-rosario-rezar', true);
      vista = V({ mio: true, convoca: { quedan: 3, puede_ayuda: true, puede_alargar: true } });
      await p.evaluate(() => capIr('rosario', { id: 7 })); await p.locator('.ros-convoca').waitFor(); await foto('44-rosario-convoca', true);
      vista = V({ abierto: false, completo: true, rezados: [1, 2, 3, 4, 5] });
      await p.evaluate(() => capIr('rosario', { id: 7 })); await p.locator('.ros-cruz').waitFor(); await foto('45-rosario-completo', true);
      await p.evaluate(() => capIr('pedir', { estado: 'rosario' })); await p.fill('#capTexto', 'Por mi madre, que la operan el jueves');
      await p.getByRole('button', { name: 'Siguiente' }).click(); await p.getByRole('button', { name: 'Siguiente' }).click();
      await p.locator('#rosConvocar').waitFor(); await p.waitForTimeout(300); await foto('46-rosario-convocar', true);
    });
    await ctx.close();
  }
  await b.close();
  console.log('Capturas en', SALIDA);
})();
