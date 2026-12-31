// Rosario a una hora (T59): convocar, antes, rezar a la vez, final, listas, avisos y Hoy. Datos inventados.
const { test, expect } = require('@playwright/test');
const AXE = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const AHORA = new Date('2026-12-14T20:50:00+01:00');   // lunes: misterios gozosos
const EN = min => new Date(+AHORA + min * 6e4).toISOString();
const V = (x = {}) => ({ id: 4, peticion_id: 5, autor: 'Ana', mio: false, serie: 'gozosos', empieza_en: EN(10), fase: 'antes', faltan: 6e5, unido: false,
  intenciones: [{ texto: 'Por mi madre, que la operan el jueves', autor: 'Ana', mia: false }], unidos: { nombres: ['Luis', 'Carmen', 'Pedro'], mas: 0 }, ...x });
const YA = (x = {}) => V({ fase: 'ahora', faltan: 0, empieza_en: EN(-5), unido: true, unidos: undefined, rezan: { nombres: ['Luis'], mas: 0 }, rezaron: 2, ...x });
const FILA = (x = {}) => ({ id: 4, peticion_id: 5, texto: 'Por mi madre, que la operan el jueves', autor: 'Ana', mio: false, serie: 'gozosos', empieza_en: EN(10), fase: 'antes', unido: false, ...x });
const NUM = { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 };
async function preparar(page, extra = {}, ruta = '/?aviso=hora%3A4') {
  const recibido = [];
  const rutas = { 'GET /api/yo': [200, { nombre: 'Bea', estado: 'aprobado', es_admin: false }], 'GET /api/peticiones': [200, []], 'GET /api/rosarios': [200, []], 'GET /api/novenas': [200, []],
    'GET /api/capilla': [200, { velas_hoy: 0, presentes: { nombres: [], mas: 0 }, acompanar: null, rato: 0, numeros: NUM }], 'POST /api/capilla/vista': [204], 'GET /api/familia': [200, []],
    'GET /api/grupos': [200, []], 'GET /api/horas': [200, []], 'GET /api/horas/4': [200, V()], ...extra };
  await page.route('**/api/**', async r => {
    const u = new URL(r.request().url()), clave = r.request().method() + ' ' + u.pathname, cuerpo = r.request().postData();
    recibido.push({ clave, cuerpo: cuerpo ? JSON.parse(cuerpo) : null });
    let x = rutas[clave + u.search] || rutas[clave] || [404, { error: 'no-existe' }];
    if (typeof x === 'function') x = x(cuerpo ? JSON.parse(cuerpo) : null);
    if (x === 'cortar') return r.abort('internetdisconnected');
    return r.fulfill({ status: x[0], contentType: 'application/json', body: x[1] === undefined ? '' : JSON.stringify(x[1]) });
  });
  await page.clock.setFixedTime(AHORA);
  await page.addInitScript(() => { localStorage.setItem('pl-capilla-estado', 'miembro'); localStorage.setItem('pl-capilla-bienvenida', '1'); });
  await page.goto(ruta);
  return recibido;
}
const auditar = async (page, donde) => {
  await page.waitForTimeout(1100); await page.evaluate(AXE);
  expect(await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }))
    .violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`)), donde).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), donde + ': nada se sale por los lados').toBeLessThanOrEqual(0);
};
const foto = (page, n) => process.env.FOTOS ? page.screenshot({ path: `${process.env.FOTOS}/${n}.png` }) : null;
const cap = page => page.locator('#capilla');

for (const esquema of ['light', 'dark']) test(`antes de la hora: quién se une, sin decir quién falta (${esquema})`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 }); await page.emulateMedia({ colorScheme: esquema });
  const rec = await preparar(page, { 'POST /api/horas/4/unirse': [200, V({ unido: true, unidos: { nombres: ['Luis', 'Carmen', 'Pedro'], mas: 1 } })], 'DELETE /api/horas/4/unirse': [200, V()] });
  await expect(page.locator('#capT')).toHaveText('Rosario de esta noche, a las 21:00');
  await expect(cap(page)).toContainText('Lo propone Ana'); await expect(cap(page)).toContainText('Se han unido: Luis, Carmen y Pedro');
  await expect(cap(page)).toContainText('Puedes entrar cuando quieras hasta las 22:00');
  await expect(cap(page)).not.toContainText(/faltan|no ha venido|sin unirse/i);
  await foto(page, `antes-${esquema}`); await auditar(page, 'antes');
  await page.click('#horaMeUno'); await expect(cap(page)).toContainText('Te has unido. Vuelve aquí a esa hora.');
  await expect(page.locator('#horaMeUno')).toHaveCount(0);
  await page.click('#horaNoPuedo'); await expect(page.locator('#horaMeUno')).toBeVisible();
  expect(rec.map(x => x.clave)).toContain('DELETE /api/horas/4/unirse');
});

test('añadir mi intención: va a su dirección, y si falla no se pierde lo escrito', async ({ page }) => {
  let n = 0;
  const rec = await preparar(page, { 'PUT /api/horas/4/intencion': () => (n++ ? [200, V({ intenciones: [...V().intenciones, { texto: 'Por mi hijo', autor: 'Bea', mia: true }] })] : [500, {}]) });
  await page.getByRole('button', { name: 'Añadir mi intención' }).click();
  await cap(page).locator('textarea').fill('Por mi hijo');
  const g = cap(page).getByRole('button', { name: /Guardar|Añadir/ }).last();
  await g.click(); await expect(page.locator('#capMsg')).not.toHaveText(''); await expect(cap(page).locator('textarea')).toHaveValue('Por mi hijo');
  await g.click(); await expect(cap(page)).toContainText('Por qué rezamos');
  expect(rec.filter(x => x.clave === 'PUT /api/horas/4/intencion')).toHaveLength(2);
  expect(rec.some(x => x.clave.includes('/api/rosarios/4'))).toBe(false);
});

test('rezar a la vez: quién reza ahora, retomar y terminar en paz', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const rec = await preparar(page, { 'GET /api/horas/4': [200, YA()], 'POST /api/horas/4/presente': [200, { rezan: { nombres: ['Luis', 'Carmen'], mas: 0 }, rezaron: 3 }] });
  await expect(cap(page)).toContainText('Rezan ahora: Luis');
  await page.click('#horaEntrar');
  await expect(page.locator('.hora-con')).toContainText('Rezan ahora contigo'); await expect(page.locator('.hora-con')).toContainText('Luis y Carmen');
  const pisa = () => page.evaluate(() => document.querySelector('.hora-con').getBoundingClientRect().bottom - document.querySelector('.hora-con+h2').getBoundingClientRect().top);
  await page.waitForTimeout(1100);
  expect(await pisa(), 'quién reza no se monta sobre el título').toBeLessThanOrEqual(0);
  await foto(page, 'rezar-inicio'); await auditar(page, 'inicio');
  await page.click('#ovSig'); await page.locator('.rs-tap').click(); await page.locator('.rs-tap').click();
  await expect(page.locator('#ovC')).toContainText('Lo ofrecéis por «Por mi madre, que la operan el jueves»');
  await page.waitForTimeout(1100); expect(await pisa()).toBeLessThanOrEqual(0);
  await foto(page, 'rezar-misterio'); await auditar(page, 'misterio');
  await page.click('#ovX'); await expect(page.locator('#orar')).toBeHidden();
  await expect.poll(() => rec.some(x => x.clave === 'POST /api/horas/4/presente' && x.cuerpo.fin === true)).toBe(true);   // deja de verse que reza
  await page.click('#horaEntrar'); await expect(page.locator('#ovC')).toContainText('Aquí sigue tu Rosario.');
  await page.getByRole('button', { name: 'Seguir desde ahí' }).click();
  await expect(page.locator('.rs-cuentas i.ya')).not.toHaveCount(0);
  await page.evaluate(() => { orar.rosario.cuenta = [12, 12, 12, 12, 12]; terminarRosario(); });
  await expect(page.locator('#ovC')).toContainText('Esta noche no has rezado solo'); await expect(page.locator('#ovC')).toContainText('Habéis rezado juntos tres personas, por lo que pide Ana.');
  await page.waitForTimeout(1100); await foto(page, 'rezar-fin'); await auditar(page, 'final');
  await page.getByRole('button', { name: 'Volver a mi día, en paz' }).click();
  await expect(page.locator('#orar')).toBeHidden(); await expect(cap(page)).toBeHidden(); await expect(page.locator('#home')).toBeVisible();
});

test('si nadie más reza, no se finge compañía; sin red se sigue rezando', async ({ page }) => {
  let red = true;
  await preparar(page, { 'GET /api/horas/4': [200, YA({ rezan: { nombres: [], mas: 0 }, rezaron: 0 })], 'POST /api/horas/4/presente': () => (red ? [200, { rezan: { nombres: [], mas: 0 }, rezaron: 1 }] : 'cortar') });
  await page.click('#horaEntrar'); await expect(page.locator('.hora-con')).toContainText('De momento eres el primero');
  red = false; await page.evaluate(() => horaLatido(orar.rosario.hora));
  await expect(page.locator('.hora-con')).toContainText('Sigue rezando');
  await page.click('#ovSig'); await expect(page.locator('.rs-tap')).toBeVisible();
  await page.evaluate(() => terminarRosario());
  await expect(page.locator('#ovC')).toContainText('Tu Rosario está rezado'); await expect(page.locator('#ovC')).not.toContainText('no has rezado solo');
});

for (const esquema of ['light', 'dark']) test(`convocar en tres pasos (${esquema})`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 }); await page.emulateMedia({ colorScheme: esquema });
  const rec = await preparar(page, { 'POST /api/horas': [201, { id: 4, peticion_id: 5 }], 'GET /api/horas/4': [200, V({ mio: true, unido: true, autor: 'Bea', unidos: { nombres: [], mas: 0 } })] }, '/');
  await page.click('#navCapilla'); await page.locator('#capJuntos').click();
  await foto(page, `juntos-${esquema}`);
  await page.getByRole('button', { name: /Rosario a una hora/ }).click();
  await expect(cap(page)).toContainText('Paso 1 de 3'); await cap(page).locator('textarea').fill('Por mi madre');
  await page.getByRole('button', { name: 'Siguiente' }).click(); await expect(cap(page)).toContainText('Paso 2 de 3');
  await page.getByRole('button', { name: 'Siguiente' }).click(); await expect(cap(page)).toContainText('Paso 3 de 3');
  await expect(page.locator('#horaHora')).toHaveValue('21:30');   // las 21:00 están demasiado cerca
  await page.getByRole('radio', { name: 'Mañana' }).check({ force: true }); await page.selectOption('#horaHora', '21:00');
  await expect(page.locator('#horaResumen')).toContainText('misterios dolorosos');
  await foto(page, `paso3-${esquema}`); await auditar(page, 'paso 3');
  await page.click('#horaConvocar');
  await expect(page.locator('#capMsg')).toContainText('Rosario convocado');
  expect(rec.find(x => x.clave === 'POST /api/horas').cuerpo).toMatchObject({ texto: 'Por mi madre', dia: '2026-12-15', hora: '21:00', serie: 'dolorosos', anonima: false });
  await foto(page, `mio-${esquema}`);
  await page.goBack(); await expect(page.locator('#capT')).toHaveText('Rezar juntos');
});

test('letra al máximo: convocar, antes y misterio caben a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.addInitScript(() => { localStorage.setItem('pl-fs', '30'); localStorage.setItem('pl-font', '30'); });
  await preparar(page, { 'GET /api/horas/4': [200, YA()], 'POST /api/horas/4/presente': [200, { rezan: { nombres: ['Luis', 'Carmen'], mas: 0 }, rezaron: 3 }] });
  for (let i = 0; i < 8; i++) await page.evaluate(() => document.querySelector('#ovFsUp').click());
  await foto(page, 'max-ahora');
  await page.click('#horaEntrar'); await page.click('#ovSig'); await page.waitForTimeout(1100); await foto(page, 'max-misterio'); await auditar(page, 'misterio, letra máxima');
  const tap = await page.locator('.rs-tap').boundingBox(); expect(tap.y + tap.height).toBeLessThanOrEqual(740);
  await page.click('#ovX');
  await page.evaluate(() => { capBorradorDe('hora').texto = 'Por mi madre'; capIr('pedir', { estado: 'hora', paso: 3 }); });
  await expect(page.locator('#horaConvocar')).toBeVisible(); await foto(page, 'max-paso3'); await auditar(page, 'paso 3, letra máxima');
});

test('listas, memoria y Hoy', async ({ page }) => {
  await preparar(page, { 'GET /api/horas': [200, [FILA({ unido: true })]], 'GET /api/horas?cerrados=1': [200, [FILA({ id: 2, fase: 'despues', rezaron: 5, empieza_en: EN(-9000) })]] }, '/');
  await expect(page.locator('.hora-hoy')).toContainText('Esta noche, a las 21:00');
  await page.click('.hora-hoy'); await expect(page.locator('#capT')).toHaveText('Rosario de esta noche, a las 21:00');
  await page.evaluate(() => capIr('juntos')); await expect(page.locator('.hora-fila')).toContainText('te has unido'); await expect(page.locator('.ros-invita')).toHaveCount(0);
  await page.evaluate(() => capIr('ros-memoria')); await expect(cap(page)).toContainText('Rezasteis a la vez cinco personas.');
});

test('ya no está, y sin conexión: se explica y hay salida', async ({ page }) => {
  let r = 'cortar';
  await preparar(page, { 'GET /api/horas/4': () => r });
  await expect(cap(page)).toContainText('Sin conexión'); r = [404, { error: 'no-existe' }];
  await page.getByRole('button', { name: 'Reintentar' }).click(); await expect(cap(page)).toContainText('ya no está en La capilla');
});

test('lo escrito en la intención no se pierde al unirse ni al reabrir el Rosario', async ({ page }) => {
  await preparar(page, { 'POST /api/horas/4/unirse': [200, V({ unido: true })], 'DELETE /api/horas/4/unirse': [200, V()] });
  const area = cap(page).locator('textarea');
  await page.getByRole('button', { name: 'Añadir mi intención' }).click(); await area.fill('Por mi hijo'); await cap(page).getByText('Sin mi nombre', { exact: true }).click();
  await page.click('#horaMeUno'); await expect(cap(page)).toContainText('Te has unido'); await expect(area).toHaveValue('Por mi hijo'); await expect(cap(page).locator('#rosSinNombre')).toBeChecked();
  await page.click('#horaNoPuedo'); await expect(page.locator('#horaMeUno')).toBeVisible(); await expect(area).toHaveValue('Por mi hijo');
  await page.evaluate(() => irAlAviso('hora:4')); await expect(area).toHaveValue('Por mi hijo');
  await page.getByRole('button', { name: 'Cancelar' }).click(); await page.click('#horaMeUno'); await expect(cap(page)).toContainText('Te has unido'); await expect(area).toHaveCount(0);
});

test('no se promete un aviso que no llegará', async ({ page }) => {
  await preparar(page, { 'GET /api/avisos/preferencia': [200, { avisos: 'nada' }], 'GET /api/horas/4': [200, V({ faltan: 9 * 6e4 })] });
  await expect(cap(page)).toContainText('Empieza en unos minutos.');
  await page.evaluate(() => { avisosEstado = async () => 'activado'; document.querySelector('#capIn').append(horaAviso({ faltan: 9e6 })); });
  await expect(cap(page)).toContainText('Has elegido no recibir avisos: apúntate la hora.'); await expect(cap(page)).not.toContainText('Te avisaremos');
});

test('«Rezar juntos»: si la lista falla se dice, y se puede reintentar', async ({ page }) => {
  let r = [500, {}];
  await preparar(page, { 'GET /api/horas': () => r }, '/');
  await page.click('#navCapilla'); await page.locator('#capJuntos').click();
  await expect(cap(page)).toContainText('No se ha podido ver si hay un Rosario a una hora.'); r = [200, [FILA()]];
  await page.getByRole('button', { name: 'Reintentar' }).click(); await expect(page.locator('.hora-fila')).toHaveCount(1);
});

test('ya rezado: al volver no se ofrece otra vez; y solo se dice «juntos» si alguien rezaba a la vez', async ({ page }) => {
  await preparar(page, { 'GET /api/horas': [200, [FILA({ fase: 'ahora', empieza_en: EN(-5), unido: true })]], 'GET /api/horas/4': [200, YA({ rezan: { nombres: [], mas: 0 }, rezaron: 1 })],
    'POST /api/horas/4/presente': [200, { rezan: { nombres: [], mas: 0 }, rezaron: 2 }] });
  await page.click('#horaEntrar'); await page.waitForFunction(() => typeof orar !== 'undefined' && orar && orar.rosario && orar.rosario.hora); await page.evaluate(() => terminarRosario());
  await expect(page.locator('#ovC')).toContainText('Tu Rosario está rezado');   // otro entró y se fue antes: no se dice que han rezado juntos
  await page.goBack(); await expect(cap(page)).toContainText('Ya lo has rezado. Quédate en paz.'); await expect(page.locator('#horaEntrar')).toHaveCount(0);
  await expect(cap(page)).not.toContainText('Si no puedes a esa hora');
  await page.click('#navToday'); await page.waitForTimeout(300); await expect(page.locator('.hora-hoy')).toHaveCount(0);
});

test('mientras se reza, se avisa cada 25 segundos y se deja de avisar al salir', async ({ page }) => {
  const rec = await preparar(page, { 'GET /api/horas/4': [200, YA()], 'POST /api/horas/4/presente': [200, { rezan: { nombres: ['Luis'], mas: 0 }, rezaron: 2 }] });
  await page.evaluate(() => { const s = setInterval; window.setInterval = (f, ms) => { if (ms === 25e3) window.__cada = f; return s(f, ms); }; });
  await page.click('#horaEntrar'); await expect(page.locator('.hora-con')).toBeVisible();
  const n = () => rec.filter(x => x.clave === 'POST /api/horas/4/presente').length, antes = n();
  await page.evaluate(() => window.__cada()); await expect.poll(n).toBe(antes + 1);
  await page.click('#ovX'); await expect.poll(n).toBe(antes + 2); await page.evaluate(() => window.__cada()); await page.waitForTimeout(200); expect(n()).toBe(antes + 2);
});

test('si se acaban las horas de hoy al convocar, se explica y se pone mañana', async ({ page }) => {
  await preparar(page, {}, '/');
  await page.click('#navCapilla'); await expect(page.locator('#capJuntos')).toBeVisible();
  await page.evaluate(() => { capBorradorDe('hora').texto = 'Por mi madre'; capIr('pedir', { estado: 'hora', paso: 3 }); });
  await expect(page.locator('#horaHora')).toHaveValue('21:30'); await page.clock.setFixedTime(new Date('2026-12-14T21:50:00+01:00'));
  await page.click('#horaConvocar'); await expect(page.locator('#capMsg')).toContainText('He puesto mañana'); await expect(page.getByRole('radio', { name: 'Mañana' })).toBeChecked();
});

test('la intención a medias no pasa a otra persona, ni cambia sola si va con nombre', async ({ page }) => {
  await preparar(page, { 'GET /api/horas/4': [200, V({ intenciones: [...V().intenciones, { texto: 'Por mi hijo', autor: null, mia: true }] })] });
  const cambiar = () => page.getByRole('button', { name: 'Cambiar mi intención' }).click(), reabrir = () => page.evaluate(() => irAlAviso('hora:4'));
  await cambiar(); await cap(page).getByText('Con mi nombre', { exact: true }).click(); await reabrir();   // sin escribir nada
  await cambiar(); await expect(cap(page).getByRole('radio', { name: 'Sin mi nombre' })).toBeChecked();
  await cap(page).locator('textarea').fill('Algo de Bea'); await page.evaluate(() => capOlvidarBorradores()); await reabrir();
  await expect(page.getByRole('button', { name: 'Cambiar mi intención' })).toBeVisible(); await expect(cap(page).locator('textarea')).toHaveCount(0);
});

test('quien cierra en las letanías ya lo ha rezado', async ({ page }) => {
  await preparar(page, { 'GET /api/horas/4': [200, YA()], 'POST /api/horas/4/presente': [200, { rezan: { nombres: ['Luis'], mas: 0 }, rezaron: 2 }] });
  await page.click('#horaEntrar'); await expect(page.locator('.hora-con')).toBeVisible(); await page.evaluate(() => marcarRezado()); await page.click('#ovX');
  await expect(cap(page)).toContainText('Ya lo has rezado. Quédate en paz.');
});

test('el Rosario a una hora lleva letanías y Salve, con la señal de la cruz al final y sin lo del Papa (T85 y T129)', async ({ page }) => {
  await preparar(page, { 'GET /api/horas/4': [200, YA()], 'POST /api/horas/4/presente': [200, { rezan: { nombres: ['Luis'], mas: 0 }, rezaron: 2 }] });
  await page.click('#horaEntrar'); await expect(page.locator('.hora-con')).toBeVisible();
  await page.evaluate(() => { paso(orar.pasos.indexOf('r-letanias')); });
  await expect(page.locator('#ovAlt')).toHaveText('Terminar aquí'); await expect(page.locator('#ovSig')).toHaveText('Salve');   // sin lo del Papa en medio
  await page.click('#ovSig');
  await expect(page.locator('#ovC')).toContainText('En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.');
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.locator('.rs-fin')).toBeVisible(); await expect(page.locator('#ovC')).not.toContainText('Papa');
  await expect(page.locator('.rs-fin')).not.toContainText('En el nombre del Padre');   // ya se dijo en la Salve
  await expect(page.getByRole('button', { name: 'Volver a mi día, en paz' })).toBeVisible();
});

test('a una hora: terminar en las letanías lleva a la despedida, con la señal de la cruz, y un toque doble no se la salta (T129)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 }); await page.addInitScript(() => localStorage.setItem('pl-fs', '26'));
  await preparar(page, { 'GET /api/horas/4': [200, YA()], 'POST /api/horas/4/presente': [200, { rezan: { nombres: ['Luis'], mas: 0 }, rezaron: 2 }] });
  await page.click('#horaEntrar'); await expect(page.locator('.hora-con')).toBeVisible();
  await page.evaluate(() => { paso(orar.pasos.indexOf('r-letanias')); }); await page.waitForTimeout(1000);
  const b = await page.locator('#ovAlt').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.click(x, y); await page.waitForTimeout(150); await page.mouse.click(x, y); await page.waitForTimeout(800);
  await expect(page.locator('.rs-fin')).toBeVisible(); await expect(page.locator('.rs-fin')).toContainText('En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.');
  await expect(page.getByRole('button', { name: 'Volver a mi día, en paz' })).toBeInViewport({ ratio: 1 });   // sin bajar, con la letra al máximo
  expect(await page.locator('#ovC').evaluate(e => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);   // «Quédate en paz» tampoco queda escondido (Experiencio)
  const dibujo = page.locator('.rs-fin .ros-cruz'); await expect(dibujo).toBeHidden();
  for (let k = 0; k < 4; k++) await page.click('#ovFsDown');
  await expect(dibujo).toBeVisible();   // con la letra pequeña cabe todo
  while (await page.locator('#ovFsUp').isEnabled() && await page.locator('#fsUp').isEnabled()) await page.click('#ovFsUp');
  await expect(dibujo).toBeHidden(); expect(await page.locator('#ovC').evaluate(e => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
  const v = await page.getByRole('button', { name: 'Volver a mi día, en paz' }).boundingBox(), vx = v.x + v.width / 2, vy = v.y + v.height / 2;
  await page.mouse.click(vx, vy); await page.waitForTimeout(150); await page.mouse.click(vx, vy); await page.waitForTimeout(900);   // tampoco al salir: debajo está «Compartir»
  await expect(page.locator('#orar')).toBeHidden(); await expect(page.locator('dialog[open]')).toHaveCount(0); await expect(page.locator('#home')).toBeVisible();
});
