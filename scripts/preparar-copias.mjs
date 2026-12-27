// Lo ejecuta GitHub antes de publicar (publicar.yml): se asegura de que existe la base de datos de las copias de
// seguridad, en la Unión Europea, y la añade a wrangler.jsonc para esa publicación. Si ya existe, no la toca.
// Si algo no cuadra, falla antes de publicar: la app sigue con la versión anterior.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const NOMBRE = 'la-palabra-copias', FICHERO = 'wrangler.jsonc', MARCA = '    // [COPIAS]';
const wrangler = (...a) => execFileSync(process.env.WRANGLER || 'npx', [...(process.env.WRANGLER ? [] : ['wrangler']), ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
function buscar() {
  const l = JSON.parse(wrangler('d1', 'list', '--json'));
  if (!Array.isArray(l)) throw new Error('No se ha podido leer la lista de bases de datos.');
  return l.find(b => b.name === NOMBRE);
}

const texto = readFileSync(FICHERO, 'utf8');
if (texto.split(MARCA).length !== 2) throw new Error('wrangler.jsonc no tiene la marca [COPIAS].');
let base = buscar();
if (!base) {   // la jurisdicción solo se puede elegir al crearla
  wrangler('d1', 'create', NOMBRE, '--jurisdiction=eu');
  base = buscar();
  console.log('Base de copias creada en la Unión Europea.');
} else console.log('La base de copias ya existía.');
if (!/^[0-9a-f-]{36}$/.test(base?.uuid || '')) throw new Error('No se ha encontrado la base de copias.');
writeFileSync(FICHERO, texto.replace(MARCA, `    , { "binding": "COPIAS", "database_name": "${NOMBRE}", "database_id": "${base.uuid}", "migrations_dir": "migrations-copias" }`));
