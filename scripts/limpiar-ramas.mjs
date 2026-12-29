// Limpieza de ramas (T80; pedido por Juan, 29 dic 2026). Lo usa .github/workflows/limpiar-ramas.yml, que se lanza a mano.
// Sin BORRAR=si solo enseña la lista. Solo borra ramas que ya están enteras dentro de main: no se pierde trabajo.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DIA = 24 * 60 * 60 * 1000;
// ramas: [{ nombre, sha, dentro, fecha }]. Devuelve qué se borra y qué se queda, con el porqué.
// Las de hoy se quedan: una rama recién abierta todavía no tiene cambios propios y parece ya incorporada.
// «fecha» es cuándo se subió la rama, no la de su último cambio, que se hereda de main (lo vio Versiono).
export function clasificar(ramas, conPeticion, ahora) {
  const borrar = [], quedan = [];
  for (const r of ramas) {
    const porque = r.nombre === 'main' ? 'es la principal'
      : !r.dentro ? 'tiene trabajo que no está en main'
      : conPeticion.includes(r.nombre) ? 'tiene una petición de cambio abierta'
      : !r.fecha ? 'no se sabe cuándo se subió'
      : ahora - r.fecha < DIA ? 'se ha tocado en las últimas 24 horas' : '';
    if (porque) quedan.push({ ...r, porque }); else borrar.push(r);
  }
  return { borrar, quedan };
}

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const estaDentro = sha => { try { git('merge-base', '--is-ancestor', sha, 'refs/remotes/origin/main'); return true; } catch { return false; } };

async function pedir(ruta, { GITHUB_REPOSITORY, GITHUB_TOKEN }) {
  const r = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/${ruta}`, { headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`GitHub no responde (${r.status}). No se borra nada.`);
  return r.json();
}
// La rama de cada petición abierta y aquella a la que apunta
async function conPeticionAbierta(env) {
  const nombres = [];
  for (let pagina = 1; ; pagina++) {
    const lista = await pedir(`pulls?state=open&per_page=100&page=${pagina}`, env);
    nombres.push(...lista.flatMap(p => [p.head.ref, p.base.ref]));
    if (lista.length < 100) return nombres;
  }
}
async function cuandoSeSubio(nombre, env) {
  const [x] = await pedir(`activity?ref=${encodeURIComponent('refs/heads/' + nombre)}&per_page=1`, env);
  return x ? Date.parse(x.timestamp) : 0;
}

async function principal(env = process.env) {
  const escribir = t => { console.log(t); if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, t + '\n'); };
  const ramas = git('for-each-ref', '--format=%(refname:lstrip=3) %(objectname)', 'refs/remotes/origin').split('\n')
    .map(l => l.split(' ')).filter(([n]) => n && n !== 'HEAD').map(([nombre, sha]) => ({ nombre, sha, dentro: estaDentro(sha) }));
  if (!ramas.some(r => r.nombre === 'main')) throw new Error('No se encuentra main. No se borra nada.');
  const peticiones = await conPeticionAbierta(env);
  for (const r of ramas) r.fecha = r.dentro ? await cuandoSeSubio(r.nombre, env) : 0;
  const { borrar, quedan } = clasificar(ramas, peticiones, Date.now());
  // La lista sale antes de borrar: si algo se corta a medias, queda el punto exacto de cada rama para volver a crearla
  escribir([`# Ramas que ya están en main: ${borrar.length}`, '', ...borrar.map(r => `- ${r.nombre} (${r.sha})`), '',
    `# Se quedan: ${quedan.length}`, '', ...quedan.map(r => `- ${r.nombre}: ${r.porque}`), ''].join('\n'));
  if (env.BORRAR !== 'si') return escribir('# No se ha borrado ninguna');
  const fallos = [];
  for (const r of borrar) {
    // Con «lease», GitHub solo la borra si nadie la ha tocado desde que se ha comprobado
    try { git('push', `--force-with-lease=refs/heads/${r.nombre}:${r.sha}`, 'origin', `:refs/heads/${r.nombre}`); } catch { fallos.push(r.nombre); }
  }
  escribir([`# Borradas: ${borrar.length - fallos.length}`, ...(fallos.length ? ['', `# No se han podido borrar: ${fallos.length}`, '', ...fallos.map(n => `- ${n}`)] : [])].join('\n'));
  if (fallos.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal().catch(e => { console.error(e.message); process.exit(1); });
