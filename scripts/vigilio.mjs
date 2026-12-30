// Vigilio: abre la app publicada como lo haría un móvil y comprueba que nadie se la encuentre vacía.
// Ficha aprobada por Juan el 28 dic 2026 (A68). Lo lanza .github/workflows/vigilio.yml. A mano: node scripts/vigilio.mjs
// No entra en La capilla, no lee nada de la familia, no cuenta como visita y no publica nada.
// Grave → termina con error, y el proceso abre una nota que llega por correo. Lo demás son avisos: se leen en el informe.
import { execFileSync } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const WEB = 'https://lapalabradehoy.org/';
const AVISAR_CON = 7;      // días de antelación con que avisa de que algo se acaba
const ESPERA = 4 * 60_000; // antes de dar algo por grave, vuelve a mirar: puede ser un corte de un momento

// ---- Fechas, siempre en la hora de Madrid ('AAAA-MM-DD') ----
export const hoyEnMadrid = (ahora = new Date()) => ahora.toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
export const mas = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// Cuántos días seguidos hay desde hoy (hoy incluido). hay(dia) dice si ese día está.
export async function diasQueQuedan(hoy, hay, tope = 40) {
  let n = 0;
  while (n < tope && await hay(mas(hoy, n))) n++;
  return n;
}

// ---- Rondas que se piden varias veces (Juan, 29 dic 2026, A106) ----
// GitHub no promete la hora y a veces se salta una ronda: la de noche se le pide tres veces y la de la mañana, dos.
// El primer intento que sale, mira; los demás ven que ya está hecho y terminan.
// Horas UTC, para no distinguir verano e invierno. A las 23:00 ya es el día nuevo en Madrid. A las 4:52 han pasado más de 25 horas
// desde la copia de la víspera (se hace a las 3:47): si falta la de esta noche, /api/salud ya lo dice.
const RONDAS = [[23, 0], [4, 52]];
export function inicioDeRonda(ahora) {
  const de = (dias, [h, m]) => Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + dias, h, m);
  return new Date(Math.max(...[-1, 0].flatMap(n => RONDAS.map(x => de(n, x))).filter(t => t <= ahora)));
}
// Hecha: la última que llegó a mirar salió bien, dentro de esta ronda y después de la última publicación.
export function yaMirada(rondas, publicada, ahora) {
  const ultima = rondas.filter(x => ['success', 'failure', 'timed_out'].includes(x.conclusion)).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return !!ultima && !!publicada && ultima.conclusion === 'success' && Date.parse(ultima.created_at) >= Math.max(inicioDeRonda(ahora).getTime(), Date.parse(publicada));
}
export async function rondaHecha(repo, token, ahora = new Date(), traer = fetch) {
  const runs = async ruta => {
    const x = await traer(`https://api.github.com/repos/${repo}/actions/workflows/${ruta}`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(20_000) });
    if (!x.ok) throw new Error(`GitHub no responde (${x.status})`);
    return (await x.json()).workflow_runs || [];
  };
  try {
    const [rondas, [publicada]] = await Promise.all([runs('vigilio.yml/runs?branch=main&per_page=30'), runs('publicar.yml/runs?branch=main&status=success&per_page=1')]);
    return yaMirada(rondas, publicada && publicada.updated_at, ahora);
  } catch (e) { console.log(`No se sabe si la ronda está hecha, así que se mira: ${e.message}`); return false; }
}

// Las intenciones del Papa se publican cada año (T85). En diciembre se mira si ya está la lista del año que viene; el resto, la de este.
export function papaQueFalta(hoy, texto) {
  const toca = Number(hoy.slice(0, 4)) + (hoy.slice(5, 7) === '12' ? 1 : 0);
  return texto && !new RegExp(`^\\s*${toca}: \\[`, 'm').test(texto) ? toca : null;
}

// ---- El juicio, aparte de la red, para poder probarlo ----
export function juzgar(d) {
  const graves = [], avisos = [];
  if (!d.version) graves.push('La web no abre.');
  else if (d.toca && d.version !== d.toca) graves.push(`La web sirve la versión ${d.version} y la última publicada es la ${d.toca}.`);
  if (d.distintos.length) graves.push(`No coinciden con lo publicado: ${d.distintos.slice(0, 5).join(', ')}${d.distintos.length > 5 ? ` y ${d.distintos.length - 5} más` : ''}.`);
  for (const x of d.dias) {
    if (x.fallo) { graves.push(`${x.cuando}: la app no ha podido abrirse (${x.fallo}).`); continue; }
    if (!x.lecturas) graves.push(`${x.cuando}: faltan las lecturas.`);
    if (x.errores.length) graves.push(`${x.cuando}: error en la app: ${x.errores[0]}.`);
    if (!x.santo) avisos.push(`${x.cuando}: no sale ningún santo.`);
  }
  if (d.version && !d.toca) avisos.push('No se ha podido comparar con lo publicado.');
  if (!d.capilla) graves.push('La capilla no responde.');
  else if (d.capilla.copia !== true) avisos.push('La copia de seguridad no está al día.');
  for (const [que, n] of Object.entries(d.quedan)) if (n < AVISAR_CON) avisos.push(`${que}: ${n ? n === 1 ? 'solo las de hoy' : `quedan ${n} días, contando hoy` : 'no hay para hoy'}.`);
  if (d.papa) avisos.push(`Faltan las intenciones del Papa de ${d.papa}: hay que añadirlas a js/intenciones-papa.js.`);
  return { graves, avisos };
}

export function informe(d, { graves, avisos }) {
  return [`# ${graves.length ? 'Hay algo que mirar ya' : avisos.length ? 'La app funciona, con avisos' : 'Todo bien'}`,
    `Versión ${d.version || 'desconocida'}. ${Object.entries(d.quedan).map(([k, n]) => `${k}: ${n >= 40 ? 'más de 40' : n} días`).join('. ')}.`,
    graves.length && `## Grave\n${lista(graves)}`, avisos.length && `## Avisos\n${lista(avisos)}`].filter(Boolean).join('\n\n') + '\n';
}

// ---- El correo (Juan, 28 dic 2026: con detalle del problema y con instrucciones) ----
// Cada fallo grave de juzgar(): qué nota la familia y qué mirar antes de pedir el arreglo. Se usa la primera que coincide.
const CAUSAS = [
  [/^La web no abre/, 'Quien abra la app puede encontrarse con que no carga. Quien ya la usaba quizá vea lo que tiene guardado en el móvil.',
    'Mira si Cloudflare, que es quien sirve la app, tiene una avería: https://www.cloudflarestatus.com. Si la tiene, solo queda esperar.'],
  [/^La web sirve la versión/, 'La app funciona, pero con una versión distinta de la última publicada. No corre prisa.',
    'Mira si hay una publicación a medias: https://github.com/Juan3318/La-palabra/actions. Si la hay, espera a que termine.'],
  [/^No coinciden con lo publicado/, 'Puede que alguna pantalla falle o se vea mal, porque hay piezas de la app que no son las publicadas.'],
  [/faltan las lecturas/, 'Ese día la app no enseña las lecturas. La portada lo explica y se puede seguir rezando.',
    'Mira si está publicado el PDF del mes en la web de archimadrid: https://oracionyliturgia.archimadrid.org. Sin él, no hay de dónde sacarlas.'],
  [/no ha podido abrirse/, 'La app contesta, pero no termina de abrirse. Puede que la familia vea la pantalla en blanco o a medias.'],
  [/error en la app/, 'La app abre, pero algo falla por dentro. Puede que un botón o una pantalla no respondan.'],
  [/^La capilla no responde/, 'No se puede entrar en La capilla: ni pedir oración, ni encender velas, ni rezar juntos. Las lecturas y Orar siguen funcionando.',
    'No cambies ninguna clave en Cloudflare: con otra clave no se puede leer lo que ya está guardado.'],
];
const causa = g => CAUSAS.find(([r]) => r.test(g)) || [null, 'No lo sé: es un fallo que no tengo descrito.'];
const lista = xs => xs.map(x => `- ${x}`).join('\n');
const unicos = xs => [...new Set(xs.filter(Boolean))];

export function carta(d, { graves, avisos }, { ahora = new Date(), ensayo = false, repetido = true } = {}) {
  if (!graves.length && ensayo) {
    const malo = { ...d, dias: d.dias.map((x, i) => (i ? { ...x, lecturas: false } : x)) };
    const ejemplo = carta(malo, { graves: ['Mañana: faltan las lecturas.'], avisos }, { ahora }).replace(/^# .*\n+/, '').replace(/^## /gm, '### ');
    return `# Esto es una prueba: la app está bien\n\nNo tienes que hacer nada. Sirve para comprobar que el correo te llega.\n\n## Ejemplo\n\nSi un día faltaran las lecturas, te llegaría esto:\n\n${ejemplo}`;
  }
  const cuando = ahora.toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  const pasos = ['Abre la app en tu móvil y mira si a ti también te pasa.', ...unicos(graves.map(g => causa(g)[2])),
    'Abre Claude Code en el proyecto y pega el texto de abajo. Buscará la causa y preparará el arreglo.', 'Cuando te pida permiso para publicarlo, contéstale en el panel. Esta nota se cierra sola cuando todo vuelva a estar bien.'];
  const hoy = d.dias.find(x => x.cuando === 'Hoy');
  const bien = [d.version && 'La web abre.', hoy && hoy.lecturas && 'Hay lecturas para hoy.', d.capilla && 'La capilla responde.', d.capilla && d.capilla.copia === true && 'La copia de esta noche está hecha.'].filter(Boolean);
  const pegar = ['Vigilio ha encontrado esto en la app publicada:', ...graves.map(g => `- ${g}`), `Lo vio el ${cuando} (hora de Madrid), con la versión ${d.version || 'desconocida'}.`,
    'Busca la causa, explícamela en palabras sencillas y prepara el arreglo. No publiques nada sin mi permiso.'].join('\n').replace(/`/g, "'");
  return [`# Hay un problema en la app`, `Visto el ${cuando} (hora de Madrid)${repetido ? ', dos veces con unos minutos de diferencia' : '. No he podido volver a mirar'}.`,
    `## Qué pasa\n${lista(graves)}`, `## Qué nota la familia\n${lista(unicos(graves.map(g => causa(g)[1])))}`,
    `## Qué hacer\n${pasos.map((x, i) => `${i + 1}. ${x}`).join('\n')}`, `Texto para pegar en Claude Code:\n\n\`\`\`\n${pegar}\n\`\`\``,
    bien.length + avisos.length && `## Lo demás\n${[bien.length && `Funciona:\n${lista(bien)}`, avisos.length && `Sin prisa, pero conviene mirarlo:\n${lista(avisos)}`].filter(Boolean).join('\n\n')}`].filter(Boolean).join('\n\n') + '\n';
}

// ---- Mirar ----
const pedir = ruta => fetch(new URL(ruta, WEB), { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
const git = (...a) => execFileSync('git', a, { maxBuffer: 50e6 });
const versionDe = texto => (/const VERSION = 'v(\d+)'/.exec(texto) || [])[1] || null;

// Lo mismo que reúne publicar.yml, menos _headers, que no se puede pedir
const LO_PUBLICADO = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons', 'img', 'vendor', 'data', 'privacidad'];
async function ficheros(sha) {
  const web = await pedir('sw.js').then(r => (r.ok ? r.text() : ''), () => '');
  if (!web || !sha) return { version: versionDe(web), toca: null, distintos: [] };
  const lista = git('ls-tree', '-r', '-z', '--name-only', sha, ...LO_PUBLICADO).toString().split('\0').filter(f => f && !f.endsWith('.md'));
  const distintos = [];
  const uno = async f => {
    const bien = await pedir(encodeURI(f.replace(/(^|\/)index\.html$/, '$1'))).then(async r => r.ok && Buffer.from(await r.arrayBuffer()).equals(git('show', `${sha}:${f}`)), () => false);
    if (!bien) distintos.push(f);
  };
  await Promise.all(Array.from({ length: 12 }, async () => { while (lista.length) await uno(lista.pop()); }));   // de doce en doce
  return { version: versionDe(web), toca: versionDe(git('show', `${sha}:sw.js`).toString()), distintos };
}

const llano = t => t.replace(/\s+/g, '');
// Dentro de la app: qué días tienen de verdad 1ª lectura, salmo y Evangelio, cada uno con su texto, y cómo empieza el Evangelio
// del día. Contar letras de la pantalla no basta: los títulos y los botones ya son muchas (lo vio Versiono, 28 dic 2026).
function leidas(dia) {
  const texto = s => (s ? s.body.flat(3).join(' ') : ''), de = (misa, nombre) => texto(misa.sections.find(s => nombre.test(s.name)));
  const entera = misa => de(misa, /^primera lectura/i).length > 80 && de(misa, /^salmo/i).length > 30 && de(misa, /^(evangelio|pasión)/i).length > 80;
  // Basta una misa entera: en Ramos, por ejemplo, la procesión puede traer solo su Evangelio
  const todos = Object.values(state.months).flatMap(m => m.days);
  const misa = (todos.find(x => x.date === dia) || { masses: [] }).masses[0];
  return { completos: todos.filter(x => x.masses.some(entera)).map(x => x.date), evangelio: misa ? de(misa, /^(evangelio|pasión)/i).slice(0, 60) : '' };
}

// «web», «antes» y «espera» son para las pruebas: otra dirección, preparar el fallo que se quiere ver y no esperar tanto.
export async function abrir(navegador, dia, cuando, { web = WEB, antes = null, espera = 40_000 } = {}) {
  const c = await navegador.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES', timezoneId: 'Europe/Madrid', serviceWorkers: 'block' });
  try {
    await c.route(u => u.origin !== new URL(web).origin, r => r.abort());   // ni contador de visitas ni nada de fuera
    if (antes) await antes(c);
    const p = await c.newPage(), errores = [];
    p.on('pageerror', e => errores.push(e.message.slice(0, 160)));
    await p.clock.install({ time: new Date(dia + 'T09:00:00Z') });
    await p.goto(web, { waitUntil: 'load', timeout: 40_000 });
    let lecturas = false, dias = [];
    try {
      await p.waitForFunction(d => state.months[d.slice(0, 7)], dia, { timeout: espera });
      await Promise.race([p.evaluate(() => autoMonths()), new Promise(r => setTimeout(r, espera))]);   // termina cuando también ha mirado el mes que viene
      const { completos, evangelio } = await p.evaluate(leidas, dia);
      dias = completos;
      if (completos.includes(dia) && evangelio) {   // la app enseña primero la primera misa: esa tiene que traer su Evangelio
        await p.locator('#leerBtn').click();
        await p.locator('#lector').waitFor({ timeout: 10_000 });
        lecturas = llano(await p.locator('#lector').textContent()).includes(llano(evangelio));   // y que se ve en la pantalla
      }
    } catch { /* faltan */ }
    // getSanto pide el mes la primera vez y contesta cuando ha llegado
    const santo = await p.waitForFunction(d => !!getSanto(d), dia, { timeout: Math.min(espera, 15_000) }).then(() => true, () => false);
    return { cuando, lecturas, santo, errores, dias };
  } catch (e) { return { cuando, fallo: e.message.split('\n')[0].slice(0, 160), errores: [] }; } finally { await c.close(); }
}

// Las lecturas se cuentan como las ha leído la app, no por los ficheros: un PDF puede traer días de menos.
async function quedan(hoy, leidos) {
  const guardado = {}, una = (k, f) => (guardado[k] ??= f().catch(() => null));
  const datos = ruta => una(ruta, async () => { const r = await pedir(ruta); return r.ok ? r.json() : null; });
  return {
    Lecturas: await diasQueQuedan(hoy, d => leidos.includes(d)),
    Meditaciones: await diasQueQuedan(hoy, async d => !!(await datos(`data/meditaciones/${d.slice(0, 7)}.json`))?.dias?.[d]),
    Santos: await diasQueQuedan(hoy, async d => !!(await datos(`data/santoral/${d.slice(5, 7)}.json`))?.santos?.[d.slice(8)]),
  };
}

export async function mirar(sha) {
  const { chromium } = await import('playwright');
  const navegador = await chromium.launch(), hoy = hoyEnMadrid();
  try {
    const [f, dia1, dia2, capilla, papa] = await Promise.all([ficheros(sha), abrir(navegador, hoy, 'Hoy'), abrir(navegador, mas(hoy, 1), 'Mañana'),
      pedir('api/salud').then(r => (r.ok ? r.json() : null), () => null),
      pedir('js/intenciones-papa.js').then(r => (r.ok ? r.text() : null), () => null)]);
    return { ...f, dias: [dia1, dia2], capilla, papa: papaQueFalta(hoy, papa), quedan: await quedan(hoy, dia1.dias || []) };
  } finally { await navegador.close(); }
}

const directo = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (directo && process.argv[2] === 'hecha') {   // solo pregunta si hace falta mirar
  const hecha = await rondaHecha(process.env.GITHUB_REPOSITORY, process.env.GITHUB_TOKEN);
  console.log(hecha ? 'Esta ronda ya está hecha: no hace falta mirar otra vez.' : 'Toca mirar.');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `hecha=${hecha ? 'si' : 'no'}\n`);
} else if (directo) {
  // Con qué comparar: el cambio de la última publicación que salió bien. Si GitHub no lo dice, se mira todo lo demás.
  const { ultimaPublicada } = await import('./revisar-origen.mjs');
  const cual = async () => process.env.SHA || (process.env.GITHUB_TOKEN ? ultimaPublicada(process.env.GITHUB_REPOSITORY, process.env.GITHUB_TOKEN).catch(() => null) : null);
  let d = await mirar(await cual()), j = juzgar(d);
  const apuntar = texto => { if (process.env.INFORME) writeFileSync(process.env.INFORME, texto); };   // para la nota que llega por correo
  if (j.graves.length) {
    apuntar(carta(d, j, { repetido: false }));   // por si la segunda mirada no llega a terminar
    console.log(`Repito en ${ESPERA / 60_000} minutos:\n${j.graves.join('\n')}`);
    await new Promise(r => setTimeout(r, process.env.SIN_ESPERA ? 0 : ESPERA));
    d = await mirar(await cual()); j = juzgar(d);
  }
  const ensayo = process.env.ENSAYO === 'true';
  apuntar(carta(d, j, { ensayo }));
  if (ensayo) j.graves.push('Es un ensayo, para comprobar que el correo llega.');
  const texto = informe(d, j);
  console.log(texto);
  if (process.env.GITHUB_OUTPUT && d.toca) appendFileSync(process.env.GITHUB_OUTPUT, 'comparado=si\n');   // sin comparar no se cierra un aviso
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, texto);
  for (const x of j.graves) console.log(`::error::${x}`);
  for (const x of j.avisos) console.log(`::warning::${x}`);
  if (j.graves.length) process.exitCode = 1;
}
