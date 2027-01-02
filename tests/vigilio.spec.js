// Vigilio (scripts/vigilio.mjs): que avise cuando falta algo, y que no avise cuando no falta.
const { test, expect } = require('@playwright/test');
const path = require('path'), url = require('url');
const vigilio = () => import(url.pathToFileURL(path.join(__dirname, '..', 'scripts', 'vigilio.mjs')).href);
const LOCAL = 'http://localhost:8765/index.html', DIA = '2027-01-04';
const bien = { version: '144', toca: '144', distintos: [], dias: [{ cuando: 'Hoy', lecturas: true, santo: true, errores: [] }], capilla: { bien: true, copia: true }, quedan: { Lecturas: 20, Santos: 40 } };

test('Vigilio: si todo está bien, no dice nada', async () => {
  const { juzgar, informe } = await vigilio(), j = juzgar(bien);
  expect(j).toEqual({ graves: [], avisos: [] });
  expect(informe(bien, j)).toContain('Todo bien');
});

test('Vigilio: lo que deja a la familia sin app es grave; lo que se acaba, un aviso', async () => {
  const { juzgar } = await vigilio(), graves = d => juzgar({ ...bien, ...d }).graves, avisos = d => juzgar({ ...bien, ...d }).avisos;
  expect(graves({ version: null })).toEqual(['La web no abre.']);
  expect(graves({ version: '143' })[0]).toContain('sirve la versión 143');
  expect(graves({ distintos: ['js/orar.js'] })[0]).toContain('js/orar.js');
  expect(graves({ dias: [{ cuando: 'Mañana', lecturas: false, santo: true, errores: [] }] })).toEqual(['Mañana: faltan las lecturas.']);
  expect(graves({ dias: [{ cuando: 'Hoy', fallo: 'no carga', errores: [] }] })).toHaveLength(1);
  expect(graves({ capilla: null })).toEqual(['La capilla no responde.']);
  expect(avisos({ capilla: { bien: true, copia: false } })).toEqual(['La copia de seguridad no está al día.']);
  expect(avisos({ quedan: { Lecturas: 6 } })).toEqual(['Lecturas: quedan 6 días, contando hoy.']);
  expect(avisos({ quedan: { Lecturas: 1 } })).toEqual(['Lecturas: solo las de hoy.']);
  expect(avisos({ quedan: { Lecturas: 7 } })).toEqual([]);
  expect(avisos({ quedan: { Santos: 0 } })).toEqual(['Santos: no hay para hoy.']);
  expect(avisos({ toca: null })).toEqual(['No se ha podido comparar con lo publicado.']);
});

// Juan, 28 dic 2026: «Envía el correo con detalle del problema y con instrucciones».
test('Vigilio: el correo dice qué pasa, qué nota la familia y qué hacer', async () => {
  const { juzgar, carta } = await vigilio(), ahora = new Date('2027-01-04T05:23:00Z');
  const de = (d, mas = {}) => carta({ ...bien, ...d }, juzgar({ ...bien, ...d }), { ahora, ...mas });
  const sin = de({ dias: [{ cuando: 'Mañana', lecturas: false, santo: true, errores: [] }], capilla: { bien: true, copia: false } });
  for (const x of ['## Qué pasa', 'Mañana: faltan las lecturas.', '## Qué nota la familia', '## Qué hacer', '## Lo demás', 'La capilla responde', 'La copia de seguridad no está al día.', '4 de enero a las 6:23', 'dos veces']) expect(sin).toContain(x);
  expect(sin).toMatch(/^1\. /m);
  expect(sin).toMatch(/```\n[^`]*Mañana: faltan las lecturas\.[^`]*No publiques nada sin mi permiso[^`]*\n```/);   // el texto para pegar en Claude Code
  expect(de({ capilla: null }, { repetido: false })).not.toContain('dos veces');
  expect(de({ capilla: null })).not.toContain('La capilla responde');
  expect(de({ version: null, dias: [{ cuando: 'Hoy', fallo: 'no carga', errores: [] }] })).not.toContain('La web abre');
  // Cada fallo grave tiene su explicación y su paso, no una frase para todo
  const todos = [{ version: null }, { version: '143' }, { distintos: ['js/orar.js'] }, { capilla: null }, ...[{ fallo: 'no carga' }, { lecturas: false }, { errores: ['x'] }].map(x => ({ dias: [{ cuando: 'Hoy', lecturas: true, santo: true, errores: [], ...x }] }))];
  const familia = todos.map(d => de(d).split('## Qué nota la familia')[1].split('##')[0].trim());
  expect(familia.every(x => x.length > 30)).toBe(true); expect(new Set(familia).size).toBe(todos.length);
});

test('Vigilio: el correo de una prueba lo dice lo primero, y enseña un ejemplo', async () => {
  const { juzgar, carta } = await vigilio(), t = carta(bien, juzgar(bien), { ensayo: true });
  expect(t.split('\n')[0]).toBe('# Esto es una prueba: la app está bien');
  expect(t).toContain('No tienes que hacer nada'); expect(t).toContain('## Ejemplo'); expect(t).toContain('### Qué hacer');
  expect(t).not.toContain('# Hay un problema');
  const roto = { ...bien, capilla: null };   // si durante la prueba hay un fallo de verdad, manda el fallo
  expect(carta(roto, juzgar(roto), { ensayo: true })).toContain('# Hay un problema en la app');
});

// 28 dic 2026: la nota de la prueba se quedó abierta. «gh issue list --author app/github-actions» no la encontraba.
test('Vigilio: encuentra sus notas abiertas; no las repite, y las cierra cuando todo vuelve a estar bien', async ({}, info) => {
  const fs = require('fs'), { execFileSync } = require('child_process');
  const yml = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'vigilio.yml'), 'utf8');
  const paso = yml.split('- name: Avisar, o cerrar')[1].split('run: |\n')[1].replace(/^ {10}/gm, '');
  const dir = info.outputPath('bin'), inf = info.outputPath('informe.md'); fs.mkdirSync(dir, { recursive: true });
  // Un «gh» de mentira que contesta como GitHub: solo da las notas si se le pregunta por la API y por el autor de verdad
  fs.writeFileSync(path.join(dir, 'gh'), `#!/bin/bash
if [ "$1" = api ]; then case "$2" in *state=open*creator=github-actions%5Bbot%5D*) printf '%s' "$ABIERTAS_EN_GITHUB";; esac
elif [ "$2" != list ]; then echo "$2 $3 $4"; fi\n`, { mode: 0o755 });
  const correr = (resultado, abiertas, informe) => {
    fs.writeFileSync(inf, informe);
    return execFileSync('bash', ['-e', '-c', paso], { encoding: 'utf8', env: { PATH: `${dir}:${process.env.PATH}`, RESULTADO: resultado, COMPARADO: 'si', INFORME: inf, RONDA: 'x', GH_REPO: 'a/b', GITHUB_REPOSITORY_OWNER: 'yo', ABIERTAS_EN_GITHUB: abiertas } }).trim();
  };
  const mal = '# Hay un problema en la app\n', prueba = '7 Vigilio: prueba del correo, la app está bien\n', problema = '8 Vigilio: hay un problema en la app\n';
  expect(correr('failure', '', mal)).toBe('create --title Vigilio: hay un problema en la app');
  expect(correr('failure', problema, mal)).toBe('comment 8 --body-file');
  expect(correr('failure', prueba, mal)).toBe('create --title Vigilio: hay un problema en la app');   // un problema de verdad no se esconde en la nota de una prueba
  expect(correr('success', prueba + problema, '# Todo bien\n')).toBe('close 7 --comment\nclose 8 --comment');
  expect(correr('success', '', '# Todo bien\n')).toBe('');
  // 29 dic 2026: falló su propio programa y el asunto decía que el problema era de la app
  const ciego = '9 Vigilio: no ha podido mirar la app\n';
  expect(correr('failure', '', '')).toBe('create --title Vigilio: no ha podido mirar la app');
  expect(correr('failure', ciego, '')).toBe('comment 9 --body-file');
  expect(correr('failure', ciego, mal)).toBe('create --title Vigilio: hay un problema en la app');
  expect(correr('success', ciego, '# Todo bien\n')).toBe('close 9 --comment');
});

test('Vigilio: para mirar no depende de descargar nada de Ubuntu, y si el navegador no baja lo intenta otra vez', async () => {
  const fs = require('fs'), path = require('path');
  const yml = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'vigilio.yml'), 'utf8');
  expect(yml).not.toMatch(/run:.*(--with-deps|apt-get)/);
  expect(yml.match(/playwright install/g)).toHaveLength(2);
});

// Juan, 29 dic 2026 (A106): GitHub se salta rondas, así que se le piden varias veces. La primera que sale, mira; las demás se van.
test('Vigilio: sabe si la ronda de noche o la de la mañana ya está hecha', async () => {
  const { yaMirada } = await vigilio();
  const r = (cuando, conclusion = 'success') => ({ created_at: cuando, conclusion }), antes = '2027-01-03T10:00:00Z';
  const noche = (rondas, publicada = antes, ahora = '2027-01-04T01:07:00Z') => yaMirada(rondas, publicada, new Date(ahora));
  expect(noche([])).toBe(false);
  expect(noche([r('2027-01-03T23:09:00Z')])).toBe(true);
  expect(noche([r('2027-01-03T22:50:00Z')])).toBe(false);                 // la de la tarde no vale: aún no habían cambiado las lecturas
  expect(noche([r('2027-01-03T23:09:00Z', 'failure')])).toBe(false);      // si falló, se vuelve a mirar
  expect(noche([r('2027-01-04T00:09:00Z', 'failure'), r('2027-01-03T23:09:00Z')])).toBe(false);   // manda la última
  expect(noche([r('2027-01-03T23:09:00Z'), r('2027-01-04T00:09:00Z', 'failure')])).toBe(false);   // vengan en el orden que vengan
  expect(noche([r('2027-01-04T01:07:00Z', null), r('2027-01-04T00:30:00Z', 'skipped'), r('2027-01-04T00:20:00Z', 'cancelled'), r('2027-01-03T23:09:00Z')])).toBe(true);   // las que no llegaron a mirar no cuentan
  expect(noche([r('2027-01-03T23:09:00Z')], '2027-01-04T00:30:00Z')).toBe(false);   // se ha publicado después: hay algo nuevo que mirar
  expect(noche([r('2027-01-03T23:09:00Z')], null)).toBe(false);           // sin saber cuándo se publicó, se mira
  // La mañana empieza cuando ya se nota si falta la copia de esta noche: se hace a las 3:47 UTC y /api/salud da 25 horas
  const manana = rondas => noche(rondas, antes, '2027-01-04T05:31:00Z');
  expect(manana([r('2027-01-04T01:07:00Z')])).toBe(false);
  expect(manana([r('2027-01-04T04:40:00Z')])).toBe(false);
  expect(manana([r('2027-01-04T04:55:00Z')])).toBe(true);
});

test('Vigilio: las horas valen en invierno, en verano y el día que cambia la hora', async () => {
  const { inicioDeRonda, hoyEnMadrid } = await vigilio(), fs = require('fs');
  const yml = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'vigilio.yml'), 'utf8');
  const horarios = [...yml.matchAll(/- cron: '([^']+)'/g)].map(m => m[1]);
  const repetidos = JSON.parse(/contains\(fromJSON\('(\[.*?\])'\), github\.event\.schedule\)/.exec(yml)[1]);
  expect(horarios).toHaveLength(5); for (const h of repetidos) expect(horarios).toContain(h);   // si no coinciden letra a letra, no se saltaría ninguna
  const intentos = repetidos.flatMap(h => { const [m, horas] = h.split(' '); return horas.split(',').map(x => [+x, +m]); });
  expect(intentos).toHaveLength(5);
  for (const dia of ['2027-01-04', '2027-07-05', '2027-03-28', '2027-10-31']) for (const [h, m] of intentos) {
    const t = new Date(Date.parse(dia + 'T00:00:00Z') + ((h === 23 ? -1 : h) * 60 + m) * 60_000), hora = +t.toLocaleString('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hour12: false }) % 24;
    expect(hoyEnMadrid(t)).toBe(dia);                    // ya es el día nuevo, y no es la hora de haber abierto la app
    expect(hora).toBeLessThan(8);
    expect(inicioDeRonda(t).toISOString()).toBe(h === 23 || h < 4 ? new Date(Date.parse(dia + 'T00:00:00Z') - 36e5).toISOString() : dia + 'T04:52:00.000Z');
  }
  expect(inicioDeRonda(new Date('2027-01-04T12:00:00Z')).toISOString()).toBe('2027-01-04T04:52:00.000Z');   // un intento de la mañana que llega a mediodía
});

test('Vigilio: si no puede preguntar a GitHub, mira; mejor dos veces que ninguna', async () => {
  const { rondaHecha } = await vigilio(), ahora = new Date('2027-01-04T01:07:00Z');
  const github = (rondas, publicaciones, ok = true) => async u => ({ ok, status: ok ? 200 : 500, json: async () => ({ workflow_runs: !u.includes('branch=main') ? [] : u.includes('vigilio.yml') ? rondas : publicaciones }) });
  const buena = [{ created_at: '2027-01-03T23:09:00Z', conclusion: 'success' }], salio = [{ updated_at: '2027-01-03T10:00:00Z' }];
  expect(await rondaHecha('a/b', 'x', ahora, github(buena, salio))).toBe(true);
  expect(await rondaHecha('a/b', 'x', ahora, github(buena, []))).toBe(false);
  expect(await rondaHecha('a/b', 'x', ahora, github(buena, salio, false))).toBe(false);
  expect(await rondaHecha('a/b', 'x', ahora, async () => { throw new Error('sin red'); })).toBe(false);
  // En el proceso: todo lo que cuesta tiempo se salta solo si la respuesta es «si», y el fallo de esta pregunta no corta la ronda
  const yml = require('fs').readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'vigilio.yml'), 'utf8');
  expect(yml.match(/if: steps\.ronda\.outputs\.hecha != 'si'/g)).toHaveLength(4);
  expect(yml.split('id: ronda')[1].split('- uses')[0]).toContain('continue-on-error: true');
  expect(yml.split('id: ronda')[1].split('\n')[1]).toContain("github.event_name == 'schedule'");   // tras publicar o a mano, se mira siempre
});

test('Vigilio: le dice al proceso «si» solo cuando la ronda está hecha', async ({}, info) => {
  const fs = require('fs'), { execFileSync } = require('child_process'), salida = info.outputPath('salida'), falso = info.outputPath('github.mjs');
  const decir = conclusion => {   // un GitHub de mentira: la última ronda es de ahora mismo y la publicación, de hace un día
    fs.writeFileSync(salida, '');
    fs.writeFileSync(falso, `globalThis.fetch = async u => ({ ok: true, json: async () => ({ workflow_runs: u.includes('vigilio.yml') ? [{ created_at: new Date().toISOString(), conclusion: '${conclusion}' }] : [{ updated_at: new Date(Date.now() - 864e5).toISOString() }] }) });`);
    execFileSync(process.execPath, ['--import', url.pathToFileURL(falso).href, path.join(__dirname, '..', 'scripts', 'vigilio.mjs'), 'hecha'], { env: { ...process.env, GITHUB_OUTPUT: salida, GITHUB_REPOSITORY: 'a/b', GITHUB_TOKEN: 'x' } });
    return fs.readFileSync(salida, 'utf8');
  };
  expect(decir('success')).toBe('hecha=si\n');
  expect(decir('failure')).toBe('hecha=no\n');
});

test('Vigilio: cuenta los días en la hora de Madrid y pasa bien de mes', async () => {
  const { hoyEnMadrid, mas, diasQueQuedan } = await vigilio();
  expect(hoyEnMadrid(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  expect(mas('2026-12-31', 1)).toBe('2027-01-01'); expect(mas('2027-03-27', 2)).toBe('2027-03-29');
  expect(await diasQueQuedan('2026-12-28', d => d < '2027-01-03')).toBe(6);
});

test('Vigilio: abre la app como un móvil; ve las lecturas y el santo, y no sale a ningún otro sitio', async ({ browser }) => {
  const { abrir } = await vigilio(), fuera = [];
  const r = await abrir(browser, DIA, 'Hoy', { web: LOCAL, antes: c => c.on('requestfinished', q => { if (!q.url().startsWith('http://localhost:8765')) fuera.push(q.url()); }) });
  expect(r).toMatchObject({ cuando: 'Hoy', lecturas: true, santo: true, errores: [] }); expect(r.dias).toContain('2027-01-31'); expect(fuera).toEqual([]);
});

test('Vigilio: se entera si faltan las lecturas, si falta el santo y si la app da un error', async ({ browser }) => {
  const { abrir } = await vigilio();
  const [sin, roto] = await Promise.all([
    abrir(browser, DIA, 'Hoy', { web: LOCAL, espera: 10_000, antes: c => c.route(/data\/(pdf|santoral)\//, r => r.fulfill({ status: 404, body: '' })) }),
    abrir(browser, DIA, 'Hoy', { web: LOCAL, antes: c => c.addInitScript(() => { throw new Error('roto a propósito'); }) })]);
  expect(sin).toMatchObject({ lecturas: false, santo: false }); expect(roto.errores[0]).toContain('roto a propósito');
});

for (const [que, primera, bien] of [
  ['basta que una esté entera (Domingo de Ramos)', "d.masses[0].sections.filter(s => s.name === 'Evangelio')", true],
  ['se entera si la primera, que es la que se ve, llega vacía', '[]', false]])
test(`Vigilio: con dos misas, ${que}`, async ({ browser }) => {
  const { abrir } = await vigilio();
  const r = await abrir(browser, DIA, 'Hoy', { web: LOCAL, espera: 10_000, antes: c => c.route(/js\/datos\.js/, async ruta => {
    const res = await ruta.fetch(), js = await res.text(), a = 'const days = await parseBuffer(await res.arrayBuffer());';
    if (!js.includes(a)) throw new Error('ha cambiado js/datos.js');
    await ruta.fulfill({ response: res, body: js.replace(a, `${a}\nfor (const d of days) d.masses.unshift({ ...d.masses[0], sections: ${primera} });`) });
  }) });
  expect(r).toMatchObject({ lecturas: bien, errores: [] });
});

// Versiono, 28 dic 2026: con los títulos y los botones bastaba para dar las lecturas por buenas.
for (const [que, estropear] of [
  ['llegan sin texto', "for (const s of m.sections) s.body = [];"],
  ['solo llega el Evangelio', "m.sections = m.sections.filter(s => s.name === 'Evangelio');"]])
  test(`Vigilio: se entera si las lecturas ${que}`, async ({ browser }) => {
    const { abrir } = await vigilio();
    const r = await abrir(browser, DIA, 'Hoy', { web: LOCAL, espera: 10_000, antes: c => c.route(/js\/datos\.js/, async ruta => {
      const res = await ruta.fetch(), js = await res.text(), a = 'const days = await parseBuffer(await res.arrayBuffer());';
      if (!js.includes(a)) throw new Error('ha cambiado js/datos.js');
      await ruta.fulfill({ response: res, body: js.replace(a, `${a}\nfor (const d of days) for (const m of d.masses) { ${estropear} }`) });
    }) });
    expect(r).toMatchObject({ lecturas: false, dias: [], errores: [] });
  });

test('Vigilio: en diciembre avisa si faltan las intenciones del Papa del año que viene (T85)', async () => {
  const { papaQueFalta, juzgar } = await vigilio(), texto = require('fs').readFileSync(path.join(__dirname, '..', 'js', 'intenciones-papa.js'), 'utf8');
  expect(papaQueFalta('2026-12-30', texto)).toBe(null);
  expect(papaQueFalta('2027-11-30', texto)).toBe(null);
  expect(papaQueFalta('2027-12-01', texto)).toBe(2028);
  expect(papaQueFalta('2028-01-02', texto)).toBe(2028);
  expect(papaQueFalta('2027-12-01', null)).toBe(null);   // sin red no se inventa un aviso
  const j = juzgar({ ...bien, papa: 2028 });
  expect(j.graves).toEqual([]); expect(j.avisos[0]).toContain('intenciones del Papa de 2028');
});
