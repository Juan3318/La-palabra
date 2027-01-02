// Lo visto por persona y tarjeta, y lo nuevo de cada tarjeta para quien mira.
// Solo cuenta lo que otros han hecho por mí o me han contado; nunca lo mío ni lo que falta.

// Desde cuándo cuenta lo nuevo para esta persona: lo más tardío entre su alta, lo que ya había visto
// al estrenar las tarjetas y lo último que vio en las listas de la app anterior (ya no cambian).
// visto_en no entra: ahora solo dice hasta dónde ha visto los «te tiene presente».
const desde = u => [u.vistas_desde, u.aprobado_en || u.creado_en, u.peticiones_vistas_en, u.gracias_vistas_en]
  .filter(Boolean).sort().pop() || '';

// La línea de visto de una persona en una petición: lo que pasó después es nuevo.
// En lo mío cuenta también hasta dónde vi las velas en la app anterior (velas_vistas_en).
const LINEA = `MAX(COALESCE((SELECT vista_en FROM vistas WHERE usuario_id = ?1 AND peticion_id = p.id), ''), ?2,
  COALESCE(CASE WHEN p.autor_id = ?1 THEN p.velas_vistas_en END, ''))`;

// Map id → { nuevas, nueva, ultima? } para las peticiones dadas (ya comprobado que esta persona las ve).
export async function avisosDe(env, usuario, ids) {
  const mapa = new Map();
  if (!ids.length) return mapa;
  const yo = usuario.id, d = desde(usuario);
  const { results } = await env.DB.prepare(`SELECT p.id, p.autor_id, p.estado, p.creada_en, p.gracias_en, ${LINEA} AS linea,
      EXISTS (SELECT 1 FROM vistas WHERE usuario_id = ?1 AND peticion_id = p.id) AS abierta,
      (SELECT COUNT(*) FROM velas v WHERE v.peticion_id = p.id AND v.usuario_id != ?1 AND v.creada_en > ${LINEA}) AS velas,
      (SELECT COUNT(*) FROM reacciones x LEFT JOIN novedades n ON n.id = x.novedad_id
        WHERE COALESCE(n.peticion_id, x.peticion_id) = p.id AND x.usuario_id != ?1 AND x.creada_en > ${LINEA}) AS reacciones,
      (SELECT COUNT(*) FROM novedades n WHERE n.peticion_id = p.id AND n.texto != '' AND n.creada_en > ${LINEA}) AS novedades,
      EXISTS (SELECT 1 FROM velas v WHERE v.peticion_id = p.id AND v.usuario_id = ?1) AS acompane
    FROM peticiones p WHERE p.id IN (SELECT value FROM json_each(?3))`).bind(yo, d, JSON.stringify(ids)).all();   // D1: máx. 100 parámetros
  for (const f of results) {
    if (f.autor_id === yo) { mapa.set(f.id, { nuevas: f.velas + f.reacciones, nueva: false }); continue; }
    const gracias = f.estado === 'gracias' && f.gracias_en > f.linea && f.gracias_en !== f.creada_en && f.acompane ? 1 : 0;
    // Dadas las gracias ya no se cuenta cómo va: si hay gracias nuevas, son siempre lo último.
    const ultima = gracias ? { tipo: 'respuesta', n: 1 } : f.novedades ? { tipo: 'novedad', n: f.novedades } : null;
    mapa.set(f.id, { nuevas: f.novedades + gracias, nueva: !f.abierta && f.creada_en > d, ...(ultima ? { ultima } : {}) });
  }
  return mapa;
}

// Qué ha pasado en lo mío, para explicar su número: lo más reciente, junto con todo lo nuevo del mismo tipo.
// Map id → { tipo: 'vela'|'rezo'|'acompano'|'gracias', n, nombres (como mucho 3), mas }.
// Solo peticiones mías (se vuelve a comprobar aquí): quién me acompaña no lo sabe nadie más.
const NOMBRES = 3;
export async function ultimasMias(env, usuario, ids) {
  const mapa = new Map();
  if (!ids.length) return mapa;
  const { results } = await env.DB.prepare(`WITH mias AS (SELECT p.id, ${LINEA} AS linea FROM peticiones p
      WHERE p.autor_id = ?1 AND p.id IN (SELECT value FROM json_each(?3)))
    SELECT s.id, s.tipo, s.cuando, s.quien, u.nombre FROM (
      SELECT m.id, 'vela' AS tipo, v.creada_en AS cuando, v.usuario_id AS quien FROM mias m JOIN velas v ON v.peticion_id = m.id WHERE v.creada_en > m.linea
      UNION ALL SELECT m.id, x.r, x.creada_en, x.usuario_id FROM mias m JOIN novedades n ON n.peticion_id = m.id JOIN reacciones x ON x.novedad_id = n.id WHERE x.creada_en > m.linea
      UNION ALL SELECT m.id, x.r, x.creada_en, x.usuario_id FROM mias m JOIN reacciones x ON x.peticion_id = m.id WHERE x.creada_en > m.linea
    ) s JOIN usuarios u ON u.id = s.quien WHERE s.quien != ?1 ORDER BY s.cuando DESC`).bind(usuario.id, desde(usuario), JSON.stringify(ids)).all();
  const grupos = new Map();
  for (const f of results) {
    if (!grupos.has(f.id)) grupos.set(f.id, { tipo: f.tipo, n: 0, personas: new Map() });
    const g = grupos.get(f.id);
    if (f.tipo === g.tipo) { g.n++; g.personas.set(f.quien, f.nombre); }
  }
  for (const [id, { tipo, n, personas }] of grupos) mapa.set(id, { tipo, n, nombres: [...personas.values()].slice(0, NOMBRES), mas: Math.max(0, personas.size - NOMBRES) });
  return mapa;
}

// Quién ha encendido vela en lo mío, de la vela más reciente a la más antigua: Map id → { nombres (como mucho 3), mas }.
// Si la explicación del número ya habla de velas (ultimas), quien sale allí no se repite aquí. Solo peticiones mías.
export async function velasMias(env, usuario, ids, ultimas) {
  const personas = new Map(ids.map(id => [id, []]));
  if (!ids.length) return personas;
  const { results } = await env.DB.prepare(`SELECT p.id, u.nombre, MAX(v.creada_en) > ${LINEA} AS nueva
    FROM peticiones p JOIN velas v ON v.peticion_id = p.id JOIN usuarios u ON u.id = v.usuario_id
    WHERE p.autor_id = ?1 AND v.usuario_id != ?1 AND p.id IN (SELECT value FROM json_each(?3))
    GROUP BY p.id, v.usuario_id ORDER BY MAX(v.creada_en) DESC`).bind(usuario.id, desde(usuario), JSON.stringify(ids)).all();
  for (const f of results) if (!(f.nueva && ultimas.get(f.id)?.tipo === 'vela')) personas.get(f.id).push(f.nombre);
  return new Map([...personas].map(([id, l]) => [id, { nombres: l.slice(0, NOMBRES), mas: Math.max(0, l.length - NOMBRES) }]));
}

// La línea de visto de esta persona en una petición (fecha ISO, o '' si nada).
export async function lineaDe(env, usuario, peticionId) {
  const f = await env.DB.prepare(`SELECT ${LINEA} AS linea FROM peticiones p WHERE p.id = ?3`).bind(usuario.id, desde(usuario), peticionId).first();
  return f ? f.linea : '';
}

export const marcarVista = (env, usuarioId, peticionId) => env.DB.prepare(`INSERT INTO vistas (usuario_id, peticion_id, vista_en) VALUES (?, ?, ?)
  ON CONFLICT (usuario_id, peticion_id) DO UPDATE SET vista_en = excluded.vista_en`).bind(usuarioId, peticionId, new Date().toISOString()).run();
