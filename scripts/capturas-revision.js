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
    p.on('pageerror', e => console.log(`[${v.nom}] ERROR JS:`, e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.log(`[${v.nom}] consola:`, m.text()); });
    if (v.letra) await p.addInitScript(l => localStorage.setItem('pl-fs', l), v.letra);
    await p.clock.setFixedTime(new Date(HORA));
    await p.goto('http://app.local/');
    await p.locator('#rindex button').first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1200);
    const foto = async (n, completa) => { await p.waitForTimeout(700); await p.screenshot({ path: path.join(SALIDA, `${v.nom}-${n}.png`), fullPage: !!completa }); };
    const intenta = async (n, f) => { try { await f(); } catch (e) { console.log(`[${v.nom}] no se pudo capturar ${n}: ${e.message.split('\n')[0]}`); } };

    await foto('01-portada');
    await foto('02-portada-entera', true);
    await intenta('lector', async () => { await p.click('#leerBtn'); await foto('03-lector'); await p.click('#backBtn'); });
    await intenta('compartir', async () => { await p.click('#shareBtn'); await foto('04-compartir'); await p.click('#shareX'); });
    await intenta('calendario', async () => { await p.click('#moreBtn'); await foto('05-calendario-y-mas'); await p.click('#moreX'); });
    await intenta('orar', async () => {
      await p.locator('.orar-min').nth(1).click(); await foto('06-orar-respira');
      await p.click('#ovSig'); await p.locator('.ov-chips button').first().click(); await foto('07-orar-temas');
      await p.click('#ovSig'); await foto('08-orar-palabra');
      await p.click('#ovSig'); await foto('09-orar-meditar');
      await p.click('#ovSig'); await foto('10-orar-hoy');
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
      await p.goto('http://app.local/?capilla=1');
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
        return r.fulfill({ status: 204, body: '' });
      });
      await p.goto('http://app.local/?capilla=1'); await p.locator('#rindex button').first().waitFor({ timeout: 30000 });
      await p.click('#moreBtn'); await p.locator('#abrirAdmin').waitFor();
      await p.locator('#capMas').scrollIntoViewIfNeeded(); await foto('18-mas-capilla');
      await p.click('#abrirAdmin'); await p.locator('#adminMiembros li').nth(1).waitFor(); await foto('19-administrar');
      await p.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Rechazar' }).click(); await foto('20-confirmar-rechazo');
      await p.click('#capConfirmaNo');
      await p.locator('#adminSolicitudes li').first().getByRole('button', { name: 'Dar paso' }).click(); await foto('21-dar-paso-nombre');
      await p.fill('#darPasoNombre', 'Ana María'); await p.click('#darPasoSi'); await foto('22-dado-paso');
      await p.getByRole('button', { name: 'Ángela García: ver su ficha' }).click(); await foto('23-ficha');
      await p.click('#fichaX'); await p.click('#adminX');
    });
    await ctx.close();
  }
  await b.close();
  console.log('Capturas en', SALIDA);
})();
