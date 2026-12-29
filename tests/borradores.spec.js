/* Lo que se escribe no se pierde al dar «atrás», al cerrar la app ni si falla el envío (Juan, 29 dic 2026).
   Y las lecturas de enero: las dos misas del día 23 y los colores del calendario oficial. */
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const PDF = n => fs.readFileSync(path.join(__dirname, '..', 'data/pdf', n));
const DIC = fs.readFileSync(path.join(__dirname, 'fixtures', 'prueba-diciembre.pdf'));
const HOY = new Date('2026-12-14T10:00:00+01:00');
const MEDIAS = 'pl-capilla-borradores', SIGUE = 'Aquí sigue lo que estabas escribiendo.';
const FALLO = 'Lo que has escrito sigue aquí: inténtalo de nuevo.';
const MIA = { id: 8, autor: 'Juan', mia: true, texto: 'Por mi padre', estado: 'pide', para: { todos: true }, creada_en: '2026-12-13T10:00:00Z', velas: 0, encendida: false, quienes: [],
  novedades: [{ id: 40, texto: 'Sigue igual', creada_en: '2026-12-13T12:00:00Z', reacciones: [] }] };
const YO = { nombre: 'Juan', estado: 'aprobado', es_admin: false };
const VACIA = { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } };
const cap = page => page.locator('#capilla');
const medias = page => page.evaluate(k => localStorage.getItem(k), MEDIAS);

async function preparar(page, api = {}, hoy = HOY) {
  await page.clock.setFixedTime(hoy);
  await page.route('**/data/pdf/**', r => /Diciembre_2026/.test(r.request().url()) ? r.fulfill({ body: DIC, contentType: 'application/pdf' }) : r.fulfill({ status: 404, body: '' }));
  const pedidos = [];
  await page.route('**/api/**', r => {
    const q = r.request(), clave = `${q.method()} ${new URL(q.url()).pathname}`; pedidos.push(clave);
    let x = { 'GET /api/yo': [200, YO], 'GET /api/capilla': [200, VACIA], 'GET /api/peticiones/8': [200, MIA], ...api }[clave] || [200, []];
    if (typeof x === 'function') x = x();
    return x === 'cortar' ? r.abort() : r.fulfill({ status: x[0], contentType: 'application/json', body: x[1] === undefined ? '' : JSON.stringify(x[1]) });
  });
  await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); localStorage.setItem('pl-capilla-nombre', 'Juan'); });
  await page.goto('/'); await expect(page.locator('#rindex button').first()).toBeVisible({ timeout: 20_000 });
  return pedidos;
}
const mia = async page => { await page.click('#navCapilla'); await expect(cap(page).getByRole('button', { name: 'Pedir oración' })).toBeVisible(); await page.evaluate(() => capIr('detalle', { id: 8 })); await expect(cap(page)).toContainText('Por mi padre'); };

const SITIOS = [
  ['contar cómo va', 'Contar cómo va', '#capNovedad', '#capNovedadOk', 'POST /api/peticiones/8/novedades', [201, { id: 41 }], ''],
  ['contar una alegría', 'Dar gracias', '#capRespuesta', '#capGraciasOk', 'POST /api/peticiones/8/gracias', [200, {}], ''],
  ['cambiar el texto', 'Cambiar el texto', '#capNuevoTexto', '#capCambiarOk', 'PATCH /api/peticiones/8', [200, {}], 'Por mi padre'],
  ['corregir lo contado', 'Cambiar lo que contaste', '#capNovEd40', '.cap-novedad .btn.primary', 'PATCH /api/novedades/40', [200, {}], 'Sigue igual'],
];
for (const [que, boton, campo, ok, ruta, bien, antes] of SITIOS) {
  test(`${que}: lo escrito sigue ahí al volver y si falla; al enviarlo o cancelar, se quita`, async ({ page }) => {
    let resp = 'cortar';
    await preparar(page, { [ruta]: () => resp });
    await mia(page);
    const abrir = () => page.getByRole('button', { name: boton, exact: true }).click();
    await abrir(); await expect(page.locator(campo)).toHaveValue(antes); await expect(cap(page)).not.toContainText(SIGUE);
    await page.locator(campo).fill('Ya está en planta'); await page.goBack();
    await mia(page); await abrir();
    await expect(page.locator(campo)).toHaveValue('Ya está en planta'); await expect(cap(page)).toContainText(SIGUE);
    await page.reload(); await mia(page); await abrir(); await expect(page.locator(campo)).toHaveValue('Ya está en planta');   // tampoco al cerrar la app
    await page.locator(ok).click(); await expect(page.locator('#capMsg')).toContainText(FALLO);
    await expect(page.locator(campo)).toHaveValue('Ya está en planta');
    await page.getByRole('button', { name: /^(Cancelar|Ahora no)$/ }).click(); expect(await medias(page)).toBeNull();
    await abrir(); await expect(page.locator(campo)).toHaveValue(antes);
    await page.locator(campo).fill('Ya está en casa'); expect(await medias(page)).not.toBeNull();
    resp = bien; await page.locator(ok).click(); await expect.poll(() => medias(page)).toBeNull();
  });
}

const ROS = { id: 7, peticion_id: 5, autor: 'Ana', mio: false, misterios: 5, serie: 'dolorosos', cierre_en: '2026-12-15T12:00:00Z', abierto: true, completo: false, rezados: [], unidos: { nombres: ['Ana'], mas: 0 },
  unido: true, mis: [{ numero: 3, rezado: false, con: [], ya_rezado_por: null }], intenciones: [{ texto: 'Por mi madre', autor: 'Ana', mia: false }] };
const NOV = { clave: 'int-9', tipo: 'intencion', textos: 'por-una-intencion', nombre: 'Novena por una intención', desde: '2026-12-12', hasta: '2026-12-20', dia: 3, terminada: false, unido: true, mia: false, propia: false,
  personas: 2, unidos: { nombres: ['Ana'], mas: 0 }, autor: 'Ana', intenciones: [{ texto: 'Por mi madre', autor: 'Ana', mia: false }] };
const HORA = { id: 4, peticion_id: 5, empieza_en: '2026-12-14T20:30:00.000Z', faltan: 36e6, serie: 'gozosos', autor: 'Ana', mio: false, unido: false, unidos: { nombres: ['Luis'], mas: 0 }, fase: 'antes',
  intenciones: [{ texto: 'Por mi madre', autor: 'Ana', mia: false }] };
for (const [que, pantalla, datos, vista, campo, ruta, guardar] of [['un Rosario a una hora', 'hora', { id: 4 }, HORA, '#rosIntencion', '/api/horas/4', 'Guardar mi intención'], ['un Rosario', 'rosario', { id: 7 }, ROS, '#rosIntencion', '/api/rosarios/7', 'Guardar mi intención'], ['una novena', 'novena', { clave: 'int-9' }, NOV, '#nvIntTexto', '/api/novenas/int-9', 'Guardar']]) {
  test(`mi intención en ${que}: lo escrito, y si va sin nombre, siguen ahí al volver y si falla`, async ({ page }) => {
    let resp = 'cortar';
    await preparar(page, { [`GET ${ruta}`]: [200, vista], 'GET /api/novenas': [200, [NOV]], [`PUT ${ruta}/intencion`]: () => resp });
    const ir = async () => { await page.click('#navCapilla'); await expect(cap(page).getByRole('button', { name: 'Pedir oración' })).toBeVisible(); await page.evaluate(([p, d]) => capIr(p, d), [pantalla, datos]); await expect(cap(page)).toContainText('Por mi madre'); };
    const abrir = async () => { const b = page.getByRole('button', { name: 'Añadir mi intención' }); if (await b.count()) await b.click(); };
    await ir(); await abrir(); await page.locator(campo).fill('Por mi hijo'); await page.getByLabel('Sin mi nombre').check(); await page.goBack();
    await page.reload(); await ir(); await abrir();
    await expect(page.locator(campo)).toHaveValue('Por mi hijo'); await expect(page.getByLabel('Sin mi nombre')).toBeChecked(); await expect(cap(page)).toContainText(SIGUE);
    await page.getByRole('button', { name: guardar, exact: true }).click(); await expect(page.locator('#capMsg')).toContainText(FALLO); await expect(page.locator(campo)).toHaveValue('Por mi hijo');
    await page.getByRole('button', { name: 'Cancelar' }).click(); expect(await medias(page)).toBeNull();
    await abrir(); await expect(page.locator(campo)).toHaveValue(''); await expect(page.getByLabel('Sin mi nombre')).not.toBeChecked();
    await page.locator(campo).fill('Por mi hija'); resp = [200, { ...vista, intenciones: [...vista.intenciones, { texto: 'Por mi hija', autor: 'Juan', mia: true }] }];
    await page.getByRole('button', { name: guardar, exact: true }).click(); await expect(page.locator(campo)).toHaveCount(0); expect(await medias(page)).toBeNull();
  });
}

test('lo que quedó a medias caduca a los siete días, no se mezcla entre peticiones y se borra al salir', async ({ page }) => {
  await preparar(page); await mia(page);
  const poner = (clave, dias) => page.evaluate(([k, c, d]) => localStorage.setItem(k, JSON.stringify({ [c]: { texto: 'Algo mío', cuando: Date.now() - d * 864e5 } })), [MEDIAS, clave, dias]);
  const ver = async () => { await page.evaluate(() => pintarCapilla()); await page.getByRole('button', { name: 'Contar cómo va' }).click(); return page.locator('#capNovedad').inputValue(); };
  await poner('contar:8', 1); expect(await ver()).toBe('Algo mío');
  await poner('contar:9', 1); expect(await ver()).toBe('');
  await poner('contar:8', 8); expect(await ver()).toBe(''); expect(await medias(page)).toBeNull();
  await poner('contar:8', 1); await page.evaluate(() => capOlvidarBorradores()); expect(await medias(page)).toBeNull();
});

test('añadir un evento: al cerrarlo sin guardar, lo escrito sigue ahí; se puede borrar y no se guarda dos veces', async ({ page }) => {
  await preparar(page); const f = page.locator('#evento');
  const abrir = async () => { if (!await page.locator('#evAnadir').isVisible()) await page.click('#moreBtn'); await page.click('#evAnadir'); await expect(f).toBeVisible(); };
  await abrir(); await expect(f.locator('#evSigue')).toBeHidden(); await page.click('#evX');
  await abrir(); await expect(f.locator('#evSigue')).toBeHidden();   // sin escribir nada, no hay nada que recordar
  await f.getByRole('button', { name: 'Santo' }).click(); await f.getByLabel('¿De quién?').fill('Marta'); await f.getByLabel('¿Qué santo?').fill('Santa Marta');
  await f.getByLabel('Mes').selectOption({ label: 'Julio' }); await f.getByLabel('Día').selectOption('29'); await f.locator('#evTexto').fill('Felicidades'); await page.goBack();
  await expect(f).toBeHidden(); await page.reload(); await abrir();
  await expect(f.locator('#evSigue')).toContainText(SIGUE); await expect(f.getByLabel('¿De quién?')).toHaveValue('Marta'); await expect(f.getByLabel('¿Qué santo?')).toHaveValue('Santa Marta');
  await expect(f.getByLabel('Mes')).toHaveValue('7'); await expect(f.getByLabel('Día')).toHaveValue('29'); await expect(f.locator('#evTexto')).toHaveValue('Felicidades');
  await f.locator('#evSigue button').click(); await expect(f.getByLabel('¿De quién?')).toHaveValue(''); await expect(f.locator('#evSigue')).toBeHidden(); await expect(f.getByLabel('¿De quién?')).toBeFocused();
  await f.getByLabel('¿De quién?').fill('Leo'); await page.click('#evGuardar'); await expect(f).toBeHidden();
  await abrir(); await expect(f.getByLabel('¿De quién?')).toHaveValue(''); await page.click('#evX');
  // Al editar uno guardado, lo cambiado sin guardar vuelve en ese, no en uno nuevo.
  const editar = () => page.evaluate(() => abrirFormEvento(misEventos()[0]));
  await editar(); await f.getByLabel('¿De quién?').fill('Leonor'); await page.click('#evX');
  await editar(); await expect(f.getByLabel('¿De quién?')).toHaveValue('Leonor'); await f.locator('#evSigue button').click(); await expect(f.getByLabel('¿De quién?')).toHaveValue('Leo'); await page.click('#evX');
  await abrir(); await expect(f.getByLabel('¿De quién?')).toHaveValue('');
});

test('añadir un evento: guardado con el teclado abierto no reaparece, y cada evento conserva lo suyo', async ({ page }) => {
  await preparar(page); const f = page.locator('#evento'), nombre = f.getByLabel('¿De quién?');
  const abrir = i => page.evaluate(i => abrirFormEvento(i == null ? undefined : misEventos()[i]), i), queda = () => page.evaluate(() => localStorage.getItem('pl-evento-borrador'));
  // En iPhone, tocar «Guardar» no quita el foco de la caja: el «change» salta al cerrarse la hoja.
  const guardar = () => page.evaluate(() => { document.querySelector('#evForm').requestSubmit(); document.querySelector('#evNombre').dispatchEvent(new Event('change', { bubbles: true })); });
  for (const n of ['Ana', 'Leo']) { await abrir(); await nombre.pressSequentially(n); await guardar(); await expect(f).toBeHidden(); expect(await queda()).toBeNull(); }
  await abrir(); await nombre.fill('Marta'); await page.click('#evX');
  await abrir(0); await nombre.fill('Anabel'); await page.click('#evX');
  await abrir(1); await page.click('#evGuardar'); await expect(f).toBeHidden();
  await abrir(); await expect(nombre).toHaveValue('Marta'); await page.click('#evX');
  await abrir(0); await expect(nombre).toHaveValue('Anabel');
  page.on('dialog', d => d.accept()); await page.click('#evBorrar'); await expect(f).toBeHidden();
  await abrir(); await expect(nombre).toHaveValue('Marta'); expect(Object.keys(JSON.parse(await queda()))).toEqual(['nuevo']);
});

test('contar cómo va: si el envío tarda y se vuelve a entrar, no se cuenta dos veces', async ({ page }) => {
  await preparar(page); let n = 0, soltar; const espera = new Promise(r => { soltar = r; });
  await page.route('**/api/peticiones/8/novedades', async r => { n++; await espera; await r.fulfill({ status: 201, contentType: 'application/json', body: '{"id":41}' }); });
  const abrir = async () => { await mia(page); await page.getByRole('button', { name: 'Contar cómo va' }).click(); };
  await abrir(); await page.fill('#capNovedad', 'Ya en casa'); await page.click('#capNovedadOk'); await page.goBack();
  await abrir(); await page.click('#capNovedadOk'); await expect(page.locator('#capMsg')).toHaveText('Se está enviando. Un momento…');
  soltar(); await expect(page.locator('#capT')).toHaveText('Gracias por contarlo'); expect(n).toBe(1); expect(await medias(page)).toBeNull();
});

/* ---------- las lecturas de enero ---------- */
const leer = (page, n) => page.evaluate(async n => parseBuffer(await (await fetch('data/pdf/' + n)).arrayBuffer()), n);
test('el 23 de enero son dos misas, cada una con su Evangelio y sin el rótulo dentro', async ({ page }) => {
  await page.goto('/');
  const dia = (await leer(page, 'Enero_2027.pdf')).find(d => d.date === '2027-01-23');
  expect(dia.masses.map(m => m.celebration)).toEqual(['Sábado de la 2ª semana de Tiempo Ordinario. San Ildefonso, obispo, memoria', 'San Ildefonso, obispo, memoria']);
  expect(dia.masses.map(m => m.sections.map(s => s.name))).toEqual(Array(2).fill(['Primera lectura', 'Salmo responsorial', 'Aclamación', 'Evangelio']));
  expect(dia.masses.map(m => m.sections[3].ref)).toEqual([expect.stringContaining('Marcos 3, 20-21'), expect.stringContaining('Lucas 6, 43-49')]);
  expect(dia.masses.map(m => m.color)).toEqual(['blanco', 'blanco']); expect(dia.masses[1].season).toBe(dia.masses[0].season);
  expect(JSON.stringify(dia)).not.toContain('OTRA MISA');
});

test('en un móvil que ya tenía enero guardado, el día 23 también se arregla solo', async ({ page }) => {
  await preparar(page);
  const r = await page.evaluate(() => {
    const s = (name, ...body) => ({ name, kind: 'prose', title: '', ref: '', antiphon: '', body });
    const days = [{ date: '2027-01-23', masses: [{ variant: '', celebration: 'Sábado de la 2ª semana de Tiempo Ordinario. San Ildefonso, obispo, memoria', season: 'Tiempo Ordinario · Semana 2 · Ciclo B', color: 'blanco', cycle: 'B',
      sections: [s('Primera lectura', 'a'), s('Evangelio', 'b', 'Palabra del Señor. OTRA MISA DE ESTE DÍA: SAN ILDEFONSO, OBISPO'), s('Primera lectura', 'c'), s('Evangelio', 'd')] }] }];
    const antes = LM.check(days); addMonth(days, { id: 'repo:x', created: '2026-12-28' }); addMonth(days, { id: 'repo:x', created: '2026-12-28' });
    return { antes, avisos: LM.check(days).filter(a => a.includes('23')), misas: days[0].masses.map(m => [m.celebration, m.sections.map(x => x.body.join('|'))]) };
  });
  expect(r.antes.join(' ')).toContain('Día 23: ha quedado un letrero dentro de «Evangelio»');   // la revisión de cada mes lo dice
  expect(r.avisos).toEqual([]);
  expect(r.misas).toEqual([['Sábado de la 2ª semana de Tiempo Ordinario. San Ildefonso, obispo, memoria', ['a', 'b|Palabra del Señor.']], ['San Ildefonso, obispo, memoria', ['c', 'd']]]);
});

test('colores de las fiestas, según el calendario de la Conferencia Episcopal 2026-2027', async ({ page }) => {
  await page.goto('/');
  const F = { 'La Conversión de san Pablo, apóstol, fiesta': 'blanco', 'La Cátedra de san Pedro, apóstol, fiesta': 'blanco', 'San Marcos, evangelista, fiesta': 'rojo', 'San Lucas, evangelista, fiesta': 'rojo',
    'San Mateo, apóstol y evangelista, fiesta': 'rojo', 'San Juan, apóstol y evangelista, fiesta': 'blanco', 'Santos Pedro y Pablo, apóstoles, solemnidad': 'rojo', 'San Andrés, apóstol, fiesta': 'rojo',
    'Dedicación de las basílicas de los apóstoles san Pedro y san Pablo, memoria': 'blanco', 'Natividad de san Juan Bautista, solemnidad': 'blanco', 'Santa María Magdalena, fiesta': 'blanco' };
  expect(await page.evaluate(l => Object.fromEntries(l.map(c => [c, LM.colorFor({ celebration: c, season: 'Tiempo Ordinario · Semana 3 · Ciclo B' })])), Object.keys(F))).toEqual(F);
});
