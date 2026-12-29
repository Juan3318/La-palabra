// Limpieza de ramas (T80; pedido por Juan, 29 dic 2026). Lo usa .github/workflows/limpiar-ramas.yml, que se lanza a mano.
// Sin BORRAR=si solo enseña la lista. Solo borra ramas que ya están enteras dentro de main: no se pierde trabajo.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DIA = 24 * 60 * 60 * 1000;
// ramas: [{ nombre, sha, dentro, fecha }]. Devuelve qué se borra y qué se queda, con el porqué.
// Las de hoy se quedan: una rama recién abierta todavía no tiene cambios propios y parece ya incorporada.
export function clasificar(ramas, conPeticion, ahora) {
  const borrar = [], quedan = [];
  for (const r of ramas) {
    const porque = r.nombre === 'main' ? 'es la principal'
      : !r.dentro ? 'tiene trabajo que no está en main'
      : conPeticion.includes(r.nombre) ? 'tiene una petición de cambio abierta'
      : ahora - r.fecha < DIA ? 'se ha tocado en las últimas 24 horas' : '';
    if (porque) quedan.push({ ...r, porque }); else borrar.push(r);
  }
  return { borrar, quedan };
}

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const estaDentro = sha => { try { git('merge-base', '--is-ancestor', sha, 'origin/main'); return true; } catch { return false; } };

async function conPeticionAbierta(repo, token) {
  const nombres = [];
  for (let pagina = 1; ; pagina++) {
    const r = await fetch(`https://api.github.com/repos/${repo}/pulls?state=open&per_page=100&page=${pagina}`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(`GitHub no responde (${r.status}). No se borra nada.`);
    const lista = await r.json();
    nombres.push(...lista.map(p => p.head.ref));
    if (lista.length < 100) return nombres;
  }
}

async function principal() {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_STEP_SUMMARY, BORRAR } = process.env;
  const ramas = git('for-each-ref', '--format=%(refname:lstrip=3) %(objectname) %(committerdate:unix)', 'refs/remotes/origin').split('\n')
    .map(l => l.split(' ')).filter(([n]) => n && n !== 'HEAD')
    .map(([nombre, sha, s]) => ({ nombre, sha, fecha: Number(s) * 1000, dentro: estaDentro(sha) }));
  if (!ramas.some(r => r.nombre === 'main')) throw new Error('No se encuentra main. No se borra nada.');
  const { borrar, quedan } = clasificar(ramas, await conPeticionAbierta(GITHUB_REPOSITORY, GITHUB_TOKEN), Date.now());
  const hecho = [], fallos = [];
  if (BORRAR === 'si') for (const r of borrar) {
    // Con «lease», GitHub solo la borra si nadie la ha tocado desde que se ha comprobado
    try { git('push', `--force-with-lease=refs/heads/${r.nombre}:${r.sha}`, 'origin', `:refs/heads/${r.nombre}`); hecho.push(r); } catch { fallos.push(r); }
  }
  const lineas = [
    BORRAR === 'si' ? `# Borradas: ${hecho.length}` : `# Se borrarían ${borrar.length} ramas. Todavía no se ha borrado ninguna`, '',
    ...(BORRAR === 'si' ? hecho : borrar).map(r => `- ${r.nombre} (${r.sha})`), '',
    ...(fallos.length ? [`# No se han podido borrar: ${fallos.length}`, '', ...fallos.map(r => `- ${r.nombre}`), ''] : []),
    `# Se quedan: ${quedan.length}`, '', ...quedan.map(r => `- ${r.nombre}: ${r.porque}`), ''].join('\n');
  console.log(lineas);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, lineas);
  if (fallos.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal().catch(e => { console.error(e.message); process.exit(1); });
