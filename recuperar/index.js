// Servidor aparte para recuperar La capilla desde una copia de seguridad. NO se publica con la app: se despliega solo
// cuando hace falta y se borra al terminar (pasos en el README, «Copia de seguridad»). La app no tiene acceso a él.
import { SE_COPIA, NO_SE_COPIA, leerCopia } from '../worker/copia.js';
import { llevarBorrados } from '../worker/borrados.js';

const LOTE = 400_000;   // caracteres por orden: D1 admite hasta 2 MB por parámetro
const REPETIR = {       // cómo se vuelve a borrar cada cosa que alguien borró a propósito
  usuario: 'DELETE FROM usuarios WHERE id = ?1 AND creado_en = ?3 AND ?2 = 0',
  peticion: 'DELETE FROM peticiones WHERE id = ?1 AND creada_en = ?3 AND ?2 = 0',
  grupo: 'DELETE FROM grupos WHERE id = ?1 AND creado_en = ?3 AND ?2 = 0',
  // Al quitarla, el plazo de su petición empezó a contar de nuevo: si no, pasaría a reposo de golpe.
  novena: ["UPDATE peticiones SET renovada_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = (SELECT peticion_id FROM novenas WHERE id = ?1 AND creada_en = ?3 AND ?2 = 0)", 'DELETE FROM novenas WHERE id = ?1 AND creada_en = ?3 AND ?2 = 0'],
  // Con algo rezado se cerró; sin nada, se borró. El plazo de su petición, igual que la novena.
  rosario: ["UPDATE peticiones SET renovada_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = (SELECT peticion_id FROM rosarios WHERE id = ?1 AND inicio_en = ?3 AND ?2 = 0)",
    "UPDATE rosarios SET cerrado_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?1 AND inicio_en = ?3 AND ?2 = 0 AND cerrado_en IS NULL AND EXISTS (SELECT 1 FROM rosario_misterios m WHERE m.rosario_id = ?1 AND m.rezado_en IS NOT NULL)",
    'DELETE FROM rosarios WHERE id = ?1 AND inicio_en = ?3 AND ?2 = 0 AND cerrado_en IS NULL',
    'DELETE FROM rosario_misterios WHERE rezado_en IS NULL AND rosario_id IN (SELECT id FROM rosarios WHERE id = ?1 AND inicio_en = ?3 AND ?2 = 0)'],
  'intencion-rosario': 'UPDATE rosario_unidos SET intencion = NULL, intencion_anonima = 0, intencion_en = NULL WHERE rosario_id = ?1 AND usuario_id = ?2 AND intencion_en = ?3',
  'intencion-hora': 'UPDATE rosario_hora_gente SET intencion = NULL, intencion_anonima = 0, intencion_en = NULL WHERE rosario_id = ?1 AND usuario_id = ?2 AND intencion_en = ?3',
  'intencion-novena': 'UPDATE novena_miembros SET intencion = NULL, intencion_anonima = 0, intencion_en = NULL WHERE novena_id = ?1 AND usuario_id = ?2 AND intencion_en = ?3',
  'intencion-a-solas': 'UPDATE novenas_a_solas SET intencion = NULL, intencion_en = NULL WHERE novena_id = ?1 AND usuario_id = ?2 AND intencion_en = ?3',
};

// Las copias que se pueden recuperar, de la más nueva a la más antigua. Solo fechas y números.
export const listar = async env => (await env.COPIAS.prepare('SELECT id, creada_en, filas FROM copias WHERE buena = 1 ORDER BY id DESC').all()).results;

// Deja env.DB como estaba en esa copia, sin lo que se ha borrado después. Todo en una sola operación: o entero o nada.
// Con «ensayo» no cambia nada: abre la copia y dice qué haría.
export async function recuperar(env, id, { ensayo = false } = {}) {
  const { creada_en, partes } = await leerCopia(env, id);
  if (!ensayo) await llevarBorrados(env).catch(e => console.warn('borrados', e && e.message));   // la base dañada puede no tener esa tabla
  const { results: borrados } = await env.COPIAS.prepare('SELECT tipo, a_id, b_id, creado_en FROM borrados WHERE borrado_en >= ? ORDER BY borrado_en').bind(creada_en).all();
  const filas = Object.fromEntries(SE_COPIA.map(t => [t, partes.reduce((n, x) => n + (x.t === t ? x.f.length : 0), 0)]));
  if (ensayo) return { copia: creada_en, filas, borrados: borrados.length };
  const ordenes = [...NO_SE_COPIA, ...SE_COPIA.toReversed()].map(t => env.DB.prepare(`DELETE FROM ${t}`));
  for (const { t, c, f } of partes) {   // van en el orden de SE_COPIA
    if (!SE_COPIA.includes(t)) throw new Error('tabla-desconocida');
    const sql = `INSERT INTO ${t} (${c.join(', ')}) SELECT ${c.map((_, i) => `value->>'$[${i}]'`).join(', ')} FROM json_each(?)`;
    let lote = [], largo = 0;
    const suelta = () => { if (lote.length) ordenes.push(env.DB.prepare(sql).bind(`[${lote.join(',')}]`)); lote = []; largo = 0; };
    for (const fila of f) { const j = JSON.stringify(fila); if (largo + j.length > LOTE) suelta(); lote.push(j); largo += j.length; }
    suelta();
  }
  for (const b of borrados) for (const sql of [REPETIR[b.tipo]].flat()) ordenes.push(env.DB.prepare(sql).bind(b.a_id, b.b_id, b.creado_en));
  await env.DB.batch(ordenes);
  return { copia: creada_en, filas, borrados: borrados.length };
}

const igual = async (a, b) => {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))));
  const [x, y] = await Promise.all([h(a), h(b)]); return x.every((v, i) => v === y[i]);
};
// GET / → las copias que hay. POST /?copia=ID → ensayo. POST /?copia=ID&hacer=si → recuperar.
// Siempre con la cabecera «Authorization: Bearer <RECUPERAR_CLAVE>», un secreto que se crea para la ocasión.
export default {
  async fetch(request, env) {
    if (!env.RECUPERAR_CLAVE || env.RECUPERAR_CLAVE.length < 32 || !await igual(request.headers.get('Authorization'), 'Bearer ' + env.RECUPERAR_CLAVE)) return new Response(null, { status: 404 });
    const q = new URL(request.url).searchParams;
    try {
      if (request.method === 'GET') return Response.json(await listar(env));
      if (request.method === 'POST') return Response.json(await recuperar(env, Number(q.get('copia')), { ensayo: q.get('hacer') !== 'si' }));
      return new Response(null, { status: 405 });
    } catch (e) { console.warn('recuperar', e && e.message); return Response.json({ error: 'no-se-ha-podido' }, { status: 500 }); }
  },
};
