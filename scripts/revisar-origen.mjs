// Antes de publicar, comprueba que todo lo que ha entrado en main pasó por una pull request (norma de Juan, 25 dic 2026).
// Única excepción: la tarea de cada mes, que sube sola el PDF de las lecturas.
// Las meditaciones ya no: Juan las lee y las aprueba antes (Juan, 28 dic 2026, A67).
// Si algo no cumple, falla: no se publica y la app sigue con la versión anterior. Lo usa .github/workflows/publicar.yml.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const DE_CADA_MES = [/^data\/pdf\/[A-Za-zñÑ]+_\d{4}\.pdf$/];
export const soloDeCadaMes = ficheros => ficheros.length > 0 && ficheros.every(f => DE_CADA_MES.some(r => r.test(f)));

// cambios: [{ sha, titulo, ficheros, revisado }]. Devuelve los que no deberían publicarse.
export const sinRevisar = cambios => cambios.filter(c => !c.revisado && !soloDeCadaMes(c.ficheros));

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
async function vieneDePR(repo, sha, token) {
  const r = await fetch(`https://api.github.com/repos/${repo}/commits/${sha}/pulls`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`GitHub no responde (${r.status}); no se publica sin comprobarlo.`);
  return (await r.json()).some(p => p.merged_at && p.base.ref === 'main');
}

async function principal() {
  const { ANTES = '', GITHUB_SHA, GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;
  let rango = [GITHUB_SHA, '-1'];   // lanzado a mano: solo el último cambio
  if (/^[0-9a-f]{40}$/.test(ANTES) && !/^0+$/.test(ANTES)) {
    try { git('merge-base', '--is-ancestor', ANTES, GITHUB_SHA); } catch { throw new Error('La historia de main se ha reescrito. No se publica.'); }
    rango = [`${ANTES}..${GITHUB_SHA}`];
  }
  const cambios = [];
  for (const sha of git('rev-list', '--first-parent', ...rango).split('\n').filter(Boolean)) {
    cambios.push({ sha, titulo: git('log', '-1', '--format=%s', sha), ficheros: git('-c', 'core.quotePath=false', 'diff', '--no-renames', '--name-only', `${sha}^1`, sha).split('\n').filter(Boolean),
      revisado: await vieneDePR(GITHUB_REPOSITORY, sha, GITHUB_TOKEN) });
  }
  const mal = sinRevisar(cambios);
  for (const c of cambios) console.log(`${mal.includes(c) ? 'NO' : 'sí'}  ${c.sha.slice(0, 7)}  ${c.titulo}`);
  if (mal.length) throw new Error('Ha entrado en main algo que no pasó por una pull request. No se publica; la app sigue como estaba.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal().catch(e => { console.error(`::error::${e.message}`); process.exit(1); });
