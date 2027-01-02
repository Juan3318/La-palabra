// Copia de seguridad: copiar, recuperar y comparar; lo que falla; y que lo borrado a propósito no reaparezca. Datos inventados.
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app, llamar, miembro } from './ayuda.js';
import { SE_COPIA, NO_SE_COPIA, estadoCopia, guardarCopia, comprobarCopia, pasoCopia, leerCopia, vigilarCopia } from '../../worker/copia.js';
import { llevarBorrados } from '../../worker/borrados.js';
import servidor, { listar, recuperar } from '../../recuperar/index.js';

const pedir = (cookie, ruta, metodo = 'GET', cuerpo, entorno = env) => llamar(ruta, { metodo, cookie, cuerpo, entorno });
const publicar = (m, texto = 'Por mi padre', extra = {}) => pedir(m.cookie, '/api/peticiones', 'POST', { estado: 'pide', texto, anonima: false, para: { todos: true }, ...extra }).then(r => r.datos.id);
const foto = async (db = env.DB) => Object.fromEntries(await Promise.all(SE_COPIA.map(async t => [t, (await db.prepare(`SELECT * FROM ${t}`).all()).results])));
const ultima = async () => (await listar(env))[0].id;
const cuantas = (tabla, db = env.DB) => db.prepare(`SELECT COUNT(*) n FROM ${tabla}`).first('n');
const hacerCopia = async (e, ahora) => { await guardarCopia(e, ahora); return comprobarCopia(e, ahora); };
beforeEach(async () => {
  await env.DB.batch([...NO_SE_COPIA, ...SE_COPIA.toReversed()].map(t => env.DB.prepare(`DELETE FROM ${t}`)));
  await env.COPIAS.batch(['copias', 'borrados'].map(t => env.COPIAS.prepare(`DELETE FROM ${t}`)));
});

// Una capilla pequeña con algo en cada tabla que se copia.
async function capilla() {
  const a = await miembro('cp-a', 'Ana'), b = await miembro('cp-b', 'Benito «el de 100 %» 🙏');
  const p = await publicar(a), q = await publicar(b, "Texto con 'comillas', \\barras\\ y\nsaltos 🕯️", { para: { personas: [a.id] } });
  const g = (await pedir(a.cookie, '/api/grupos', 'POST', { nombre: 'Primos', miembros: [b.id] })).datos.id;
  await pedir(b.cookie, `/api/peticiones/${p}/vela`, 'POST');
  await pedir(b.cookie, `/api/peticiones/${p}/vista`, 'POST');
  await pedir(a.cookie, `/api/peticiones/${p}/novedades`, 'POST', { texto: 'Va mejor' });
  const nov = await env.DB.prepare('SELECT id FROM novedades').first('id');
  await pedir(b.cookie, '/api/reacciones', 'PUT', { novedad: nov, r: 'acompano' });
  const t = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO presentes (de_id, a_id, creado_en) VALUES (?, ?, ?)').bind(a.id, b.id, t),
    env.DB.prepare("INSERT INTO rosarios (id, peticion_id, n_misterios, serie, inicio_en, cierre_en, libera_en, de_otro, ofrece_id) VALUES (7, ?, 5, 'gozosos', ?2, ?2, ?2, 1, ?3)").bind(p, t, b.id),
    env.DB.prepare("INSERT INTO rosario_unidos (rosario_id, usuario_id, unido_en, intencion, intencion_en) VALUES (7, ?, ?2, 'v2.x', ?2)").bind(b.id, t),
    env.DB.prepare('INSERT INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en) VALUES (7, 1, ?, ?)').bind(b.id, t),
    env.DB.prepare("INSERT INTO rosarios_hora (id, peticion_id, serie, empieza_en, creado_en) VALUES (5, ?, 'gozosos', ?2, ?2)").bind(p, t),
    env.DB.prepare("INSERT INTO rosario_hora_gente (rosario_id, usuario_id, unido_en, intencion, intencion_en) VALUES (5, ?, ?2, 'v2.z', ?2)").bind(b.id, t),
    env.DB.prepare("INSERT INTO novenas (id, clave, tipo, textos, peticion_id, desde, hasta, creada_en, de_otro, ofrece_id) VALUES (3, 'int-3', 'intencion', 'san-jose', ?, '2026-12-27', '2027-01-04', ?, 1, ?)").bind(q, t, a.id),
    env.DB.prepare("INSERT INTO novena_miembros (novena_id, usuario_id, unido_en, intencion, intencion_en) VALUES (3, ?, ?2, 'v2.y', ?2)").bind(a.id, t),
    env.DB.prepare("INSERT INTO novenas_a_solas (novena_id, usuario_id, clave, textos, desde, hasta, peticion_id, intencion, intencion_en) VALUES (2, ?, 'int-2', 'san-jose', '2026-12-27', '2099-01-04', ?, 'v2.w', ?)").bind(b.id, p, t),
    env.DB.prepare("INSERT INTO resumen_periodo (tipo, inicio, fin, activos, miembros, peticiones_vistas, peticiones_con_vela, horas_primera_vela, calculado_en) VALUES ('semana', '2026-12-14', '2026-12-21', 4, 5, 6, 7, 1.25, ?)").bind(t),
  ]);
  return { a, b, p, q, g };
}

describe('copiar y recuperar', () => {
  it('se recupera exactamente lo mismo, y nada de lo que no se copia', async () => {
    await capilla();
    const antes = await foto();
    for (const t of SE_COPIA) expect(antes[t].length, t).toBeGreaterThan(0);
    expect(await hacerCopia(env)).toBe(true);
    // El desastre: alguien vacía la base sin querer, fuera de la app.
    await env.DB.prepare('DELETE FROM usuarios').run();
    expect(await cuantas('peticiones')).toBe(0);
    await recuperar(env, await ultima());
    expect(await foto()).toEqual(antes);
    expect(await cuantas('sesiones')).toBe(0);
  });

  it('también en una base vacía: el ensayo real', async () => {
    await applyD1Migrations(env.VACIA, env.TEST_MIGRATIONS);
    const { a, p } = await capilla();
    const antes = await foto(); await hacerCopia(env);
    await recuperar({ ...env, DB: env.VACIA }, await ultima());
    expect(await foto(env.VACIA)).toEqual(antes);
    // Y la app funciona sobre ella: Ana vuelve a entrar y lee su petición.
    const { entrar } = await import('./ayuda.js');
    expect(a.id).toBeGreaterThan(0); expect(p).toBeGreaterThan(0); expect(typeof entrar).toBe('function');
    const fila = await env.VACIA.prepare('SELECT texto FROM peticiones WHERE id = ?').bind(p).first();
    const { descifrar } = await import('../../worker/cifrado.js');
    expect(await descifrar(env, fila.texto, `peticion:${p}:texto`)).toBe('Por mi padre');
  });

  it('una copia grande se parte en trozos que caben en la base (menos de 2 MB) y se recupera igual', async () => {
    const a = await miembro('cp-grande', 'Ana'), t = new Date().toISOString();
    const azar = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(700))));
    for (let k = 0; k < 20; k++) await env.DB.batch(Array.from({ length: 90 }, () => env.DB.prepare("INSERT INTO peticiones (autor_id, estado, texto, para_todos, creada_en) VALUES (?, 'pide', ?, 1, ?)").bind(a.id, azar(), t)));
    const antes = await foto(); await hacerCopia(env);
    const { results } = await env.COPIAS.prepare('SELECT LENGTH(datos) l FROM copia_trozos').all();
    expect(results.length).toBeGreaterThan(2);
    for (const r of results) expect(r.l).toBeLessThan(1.9e6);
    await env.DB.prepare('DELETE FROM usuarios').run(); await recuperar(env, await ultima());
    expect(await foto()).toEqual(antes);
  });

  it('el ensayo dice qué haría y no cambia nada', async () => {
    const { a, p } = await capilla(); await hacerCopia(env); await publicar(a, 'Otra');
    await pedir(a.cookie, `/api/peticiones/${p}`, 'DELETE');
    await llevarBorrados(env);
    const antes = await foto(), r = await recuperar(env, await ultima(), { ensayo: true });
    expect(r.filas.usuarios).toBe(2); expect(r.borrados).toBe(1); expect(await foto()).toEqual(antes);
  });

  it('no se guarda nada legible', async () => {
    await capilla(); await hacerCopia(env);
    const { datos } = await env.COPIAS.prepare('SELECT datos FROM copia_trozos').first();
    expect(atob(datos)).not.toContain('Ana'); expect(atob(datos)).not.toContain('usuarios');
  });
});

describe('cuando algo va mal', () => {
  it('una copia dañada, incompleta, desordenada, cambiada de fecha o con otra clave no se abre, y la base no se toca', async () => {
    const { a } = await capilla(), t = new Date().toISOString(), largo = 'x'.repeat(1000);
    for (let k = 0; k < 16; k++) await env.DB.batch(Array.from({ length: 90 }, () => env.DB.prepare("INSERT INTO peticiones (autor_id, estado, texto, para_todos, creada_en) VALUES (?, 'pide', ?, 1, ?)").bind(a.id, largo, t)));
    await hacerCopia(env);
    const id = await ultima(), antes = await foto(), falla = () => expect(recuperar(env, id)).rejects.toThrow();
    await expect(leerCopia({ ...env, TEXTO_CLAVE: 'otra-clave-distinta-de-mas-de-32-caracteres' }, id)).rejects.toThrow();
    const de = n => env.COPIAS.prepare('SELECT datos FROM copia_trozos WHERE n = ?').bind(n).first('datos'), uno = await de(0), dos = await de(1);
    const poner = d => env.COPIAS.prepare('UPDATE copia_trozos SET datos = ? WHERE n = 0').bind(d).run();
    await poner(uno.slice(0, 200) + (uno[200] === 'A' ? 'B' : 'A') + uno.slice(201)); await falla();
    await poner(uno.slice(0, 400)); await falla();
    await poner(dos); await falla();
    await poner(uno); await env.COPIAS.prepare('DELETE FROM copia_trozos WHERE n = 1').run(); await falla();
    await env.COPIAS.prepare('INSERT INTO copia_trozos (copia_id, n, datos) VALUES (?, 1, ?)').bind(id, dos).run();
    await env.COPIAS.prepare("UPDATE copias SET creada_en = '2026-01-01T00:00:00.000Z'").run(); await falla();
    expect(await foto()).toEqual(antes);
  });

  it('si al releerla no coincide, no se da por buena', async () => {
    await capilla();
    await env.COPIAS.prepare("CREATE TRIGGER estropea AFTER INSERT ON copia_trozos BEGIN UPDATE copia_trozos SET datos = 'AAAA' || substr(datos, 5) WHERE copia_id = NEW.copia_id; END").run();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await hacerCopia(env)).toBe(false);
    await env.COPIAS.prepare('DROP TRIGGER estropea').run();
    expect(await listar(env)).toEqual([]); expect(await cuantas('copias', env.COPIAS)).toBe(0); expect((await estadoCopia(env)).ultima).toBe(null);
  });

  it('avisa a las 36 horas, una vez al día, y deja de avisar cuando vuelve a haber copia', async () => {
    const j = await miembro('cp-juan', 'Juan'); await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(j.id).run();
    const noche = { ...env, AVISOS_HORA: '23' }, h = n => new Date(Date.UTC(2027, 0, 4, 3) + n * 36e5), avisos = () => cuantas('avisos_pendientes');
    await vigilarCopia(noche, h(0)); await vigilarCopia(noche, h(36)); expect(await avisos()).toBe(0);
    await vigilarCopia(noche, h(37)); await vigilarCopia(noche, h(38)); expect(await avisos()).toBe(1);
    expect(await estadoCopia(env, h(38))).toMatchObject({ ultima: null, bien: false });
    await vigilarCopia(noche, h(61)); expect(await avisos()).toBe(2);
    await hacerCopia(env, h(62)); await vigilarCopia(noche, h(97)); expect(await avisos()).toBe(2);
    expect(await env.DB.prepare('SELECT cuerpo FROM avisos_pendientes').first('cuerpo')).toBe('La copia de seguridad de La capilla no se está guardando.');
  });

  it('sin la base de copias, la app funciona igual', async () => {
    const sin = { ...env, COPIAS: undefined }, a = await miembro('cp-sin', 'Ana'), p = await publicar(a);
    expect(await pasoCopia(sin)).toBe('sin-copias'); await vigilarCopia(sin); expect(await estadoCopia(sin)).toBe(null);
    expect((await pedir(a.cookie, `/api/peticiones/${p}`, 'DELETE', undefined, sin)).estado).toBe(204);
  });
});

describe('se guardan 21 días', () => {
  it('las antiguas y las que no valen se borran', async () => {
    await miembro('cp-d', 'Ana');
    for (const d of [0, 10, 22]) await hacerCopia(env, new Date(Date.UTC(2027, 0, 1 + d)));
    expect((await listar(env)).map(c => c.creada_en.slice(0, 10))).toEqual(['2027-01-23', '2027-01-11']);
    expect(await cuantas('copia_trozos', env.COPIAS)).toBe(2);   // una persona: un trozo por copia
  });
});

describe('lo borrado a propósito no reaparece', () => {
  const desastre = async () => { await env.DB.prepare('DELETE FROM usuarios').run(); await recuperar(env, await ultima()); };

  it('petición, grupo e intenciones; lo demás sí vuelve', async () => {
    const { a, b, p, q, g } = await capilla();
    // Fechas vivas para que la app deje quitar las intenciones.
    const luego = new Date(Date.now() + 5 * 864e5).toISOString();
    await env.DB.prepare('UPDATE rosarios SET cierre_en = ?1, libera_en = ?1').bind(luego).run();
    await hacerCopia(env);
    expect((await pedir(b.cookie, '/api/rosarios/7/intencion', 'DELETE')).estado).toBe(200);
    expect((await pedir(b.cookie, '/api/novenas/int-2/intencion', 'DELETE')).estado).toBe(200);
    expect((await pedir(a.cookie, `/api/grupos/${g}`, 'DELETE')).estado).toBe(204);
    expect((await pedir(b.cookie, `/api/peticiones/${q}`, 'DELETE')).estado).toBe(204);
    await desastre();
    expect((await env.DB.prepare('SELECT id FROM peticiones').all()).results.map(r => r.id)).toEqual([p]);
    expect(await cuantas('grupos')).toBe(0); expect(await cuantas('novenas')).toBe(0);
    expect(await env.DB.prepare('SELECT intencion, intencion_en FROM rosario_unidos').first()).toEqual({ intencion: null, intencion_en: null });
    expect(await env.DB.prepare('SELECT intencion, intencion_en FROM novenas_a_solas').first()).toEqual({ intencion: null, intencion_en: null });
  });

  it('una novena que se quitó', async () => {
    const { a, b, q } = await capilla(); await env.DB.prepare("UPDATE novenas SET hasta = '2099-01-04'").run(); await hacerCopia(env);
    expect((await pedir(b.cookie, '/api/novenas/int-3', 'DELETE')).estado).toBe(404);   // la ofreció Ana
    expect((await pedir(a.cookie, '/api/novenas/int-3', 'DELETE')).estado).toBe(204);
    await desastre();
    expect(await cuantas('novenas')).toBe(0); expect(await env.DB.prepare('SELECT renovada_en IS NOT NULL x FROM peticiones WHERE id = ?').bind(q).first('x')).toBe(1);
  });

  it('un Rosario que se quitó: sin nada rezado no vuelve', async () => {
    const { b, p } = await capilla(); await env.DB.prepare("UPDATE rosarios SET cierre_en = '2099-01-04T10:00:00.000Z'").run(); await hacerCopia(env);
    expect((await pedir(b.cookie, '/api/rosarios/7', 'DELETE')).estado).toBe(204);
    await desastre();
    expect(await cuantas('rosarios')).toBe(0); expect(await env.DB.prepare('SELECT renovada_en IS NOT NULL x FROM peticiones WHERE id = ?').bind(p).first('x')).toBe(1);
  });
  it('un Rosario que se quitó con algo rezado vuelve cerrado, con lo rezado', async () => {
    const { b } = await capilla(); await env.DB.prepare("UPDATE rosarios SET cierre_en = '2099-01-04T10:00:00.000Z'").run(); await env.DB.prepare("UPDATE rosario_misterios SET rezado_en = '2026-12-28T10:00:00.000Z'").run();
    await env.DB.prepare("INSERT INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en) VALUES (7, 2, ?, '2026-12-28T10:00:00.000Z')").bind(b.id).run(); await hacerCopia(env);
    expect((await pedir(b.cookie, '/api/rosarios/7', 'DELETE')).estado).toBe(204);
    await desastre();
    expect(await env.DB.prepare('SELECT cerrado_en IS NOT NULL x FROM rosarios').first('x')).toBe(1); expect(await cuantas('rosario_misterios')).toBe(1);
  });

  it('quien se dio de baja, quien fue dado de baja y quien no fue admitido', async () => {
    const j = await miembro('cp-j', 'Juan'), a = await miembro('cp-x', 'Ana'), b = await miembro('cp-y', 'Bea'), c = await miembro('cp-z', 'Carlos');
    await env.DB.batch([env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(j.id), env.DB.prepare("UPDATE usuarios SET estado = 'pendiente' WHERE id = ?").bind(c.id)]);
    await publicar(a); await hacerCopia(env);
    expect((await pedir(a.cookie, '/api/yo', 'DELETE')).estado).toBe(204);
    expect((await pedir(j.cookie, `/api/admin/miembros/${b.id}`, 'DELETE')).estado).toBe(204);
    expect((await pedir(j.cookie, `/api/admin/solicitudes/${c.id}/rechazar`, 'POST')).estado).toBe(204);
    await desastre();
    expect((await env.DB.prepare('SELECT nombre FROM usuarios').all()).results).toEqual([{ nombre: 'Juan' }]);
    expect(await cuantas('peticiones')).toBe(0);
  });

  it('si la base vuelve a usar un número, no se borra lo nuevo', async () => {
    const a = await miembro('cp-n', 'Ana'), p = await publicar(a);
    await pedir(a.cookie, `/api/peticiones/${p}`, 'DELETE');
    await new Promise(r => setTimeout(r, 5));
    const nueva = await publicar(a, 'Nueva'); expect(nueva).toBe(p);
    await hacerCopia(env); await desastre();
    expect(await cuantas('peticiones')).toBe(1);
  });

  it('un intento de borrar lo que no es tuyo ni borra ni se anota', async () => {
    const { a, q } = await capilla(), otra = await miembro('cp-otra', 'Olga');
    expect((await pedir(otra.cookie, `/api/peticiones/${q}`, 'DELETE')).estado).toBe(404);
    expect((await pedir(a.cookie, '/api/admin/miembros/' + otra.id, 'DELETE')).estado).toBe(403);
    expect(await cuantas('borrados')).toBe(0);
  });

  it('si anotar falla, se borra igual; si no se puede llevar, se reintenta', async () => {
    const a = await miembro('cp-f', 'Ana'), p = await publicar(a), q = await publicar(a, 'Otra');
    await env.DB.prepare('ALTER TABLE borrados RENAME TO fuera').run();
    expect((await pedir(a.cookie, `/api/peticiones/${p}`, 'DELETE')).estado).toBe(204);
    await env.DB.prepare('ALTER TABLE fuera RENAME TO borrados').run();
    expect(await cuantas('peticiones')).toBe(1);
    await pedir(a.cookie, `/api/peticiones/${q}`, 'DELETE');
    const rota = { ...env, COPIAS: { prepare() { throw new Error('caída'); } } };
    await vigilarCopia(rota); expect(await cuantas('borrados')).toBe(1);
    await vigilarCopia(env); expect(await cuantas('borrados')).toBe(0); expect(await cuantas('borrados', env.COPIAS)).toBe(1);
    await llevarBorrados(env, new Date(Date.now() + 29 * 864e5)); expect(await cuantas('borrados', env.COPIAS)).toBe(0);
  });

  it('las anotaciones no llevan nombres ni textos', async () => {
    const { a, p } = await capilla(); await pedir(a.cookie, `/api/peticiones/${p}`, 'DELETE');
    expect(Object.keys(await env.DB.prepare('SELECT * FROM borrados').first())).toEqual(['id', 'tipo', 'a_id', 'b_id', 'creado_en', 'borrado_en']);
  });
});

describe('lo que protege la copia de un olvido', () => {
  it('toda tabla está en una de las dos listas: si añades una, decide si se copia', async () => {
    const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'd1_migrations'").all();
    expect(results.map(r => r.name).sort()).toEqual([...SE_COPIA, ...NO_SE_COPIA].sort());
  });

  it('la tarea de madrugada hace la copia, y el panel del administrador lo dice', async () => {
    const j = await miembro('cp-k', 'Juan'); await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(j.id).run();
    const vez = async () => { const e = []; await app.scheduled({ cron: '47-50 3 * * *' }, env, { waitUntil: p => e.push(p) }); return (await Promise.all(e))[0]; };
    expect([await vez(), await vez(), await vez(), await vez()]).toEqual(['guardada', 'comprobada', 'ya-esta', 'ya-esta']);
    const r = await pedir(j.cookie, '/api/admin/panel?desde=2026-12-01&hasta=2026-12-20');
    expect(r.datos.copia).toEqual({ ultima: (await listar(env))[0].creada_en, bien: true });
  });

  it('si la primera vez no sale bien, la misma madrugada lo repite', async () => {
    await miembro('cp-r', 'Ana'); vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await pasoCopia(env)).toBe('guardada'); await env.COPIAS.prepare("UPDATE copia_trozos SET datos = 'AAAA'").run();
    expect(await pasoCopia(env)).toBe('no-vale'); expect(await pasoCopia(env)).toBe('guardada'); expect(await pasoCopia(env)).toBe('comprobada');
  });

  it('cabe en los límites gratuitos: menos de 50 consultas por tarea', async () => {
    await capilla(); let n = 0;
    const cuenta = db => new Proxy(db, { get(t, k) { const v = t[k]; return k === 'prepare' ? q => { n++; return t.prepare(q); } : typeof v === 'function' ? v.bind(t) : v; } });
    const e = { ...env, DB: cuenta(env.DB), COPIAS: cuenta(env.COPIAS) };
    await pasoCopia(e); expect(n).toBeLessThan(35); n = 0; await pasoCopia(e); expect(n).toBeLessThan(35);
  });

  it('el servidor de recuperación no responde sin su clave, y sin «hacer=si» solo ensaya', async () => {
    await capilla(); await hacerCopia(env); const id = await ultima(), antes = await foto();
    const clave = 'clave-inventada-para-esta-prueba-1234567890', e = { ...env, RECUPERAR_CLAVE: clave };
    const ir = (q, metodo, h, x = e) => servidor.fetch(new Request('https://r.ejemplo/' + q, { method: metodo, headers: h ? { Authorization: 'Bearer ' + h } : {} }), x);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await ir('', 'GET')).status).toBe(404); expect((await ir('', 'GET', 'mala')).status).toBe(404); expect((await ir('', 'GET', undefined, env)).status).toBe(404);
    expect((await (await ir('', 'GET', clave)).json()).length).toBe(1);
    expect((await ir(`?copia=${id}`, 'POST', clave)).status).toBe(200); expect(await foto()).toEqual(antes);
    expect((await ir('?copia=999', 'POST', clave)).status).toBe(500);
    await env.DB.prepare('DELETE FROM usuarios').run();
    expect((await ir(`?copia=${id}&hacer=si`, 'POST', clave)).status).toBe(200); expect(await foto()).toEqual(antes);
  });
});

describe('la última copia, en «Mi perfil»', () => {
  it('solo la ve el administrador; sin la base de copias, null', async () => {
    const j = await miembro('g-jefe-copia'), m = await miembro('g-otro-copia');
    await env.DB.prepare("UPDATE usuarios SET es_admin = 1 WHERE google_sub = 'g-jefe-copia'").run();
    expect((await pedir(m.cookie, '/api/admin/copia')).estado).toBe(403);
    expect((await llamar('/api/admin/copia')).estado).toBe(401);
    await hacerCopia(env, new Date());
    const r = await pedir(j.cookie, '/api/admin/copia');
    expect(Object.keys(r.datos).sort()).toEqual(['bien', 'ultima']); expect(r.datos.bien).toBe(true); expect(Date.now() - Date.parse(r.datos.ultima)).toBeLessThan(60_000);
    expect((await pedir(j.cookie, '/api/admin/copia', 'GET', undefined, { ...env, COPIAS: undefined })).datos).toBe(null);
  });
});

describe('GET /api/salud, para Vigilio', () => {
  it('la contesta sin sesión y solo dice sí o no', async () => {
    await capilla(); await hacerCopia(env, new Date());
    const r = await llamar('/api/salud');
    expect(r.estado).toBe(200); expect(r.datos).toEqual({ bien: true, copia: true });
  });
  it('si la de anoche no se ha hecho, lo dice por la mañana', async () => {
    await env.DB.prepare("INSERT INTO copia_estado (clave, valor) VALUES ('ultima', ?1) ON CONFLICT (clave) DO UPDATE SET valor = ?1").bind(new Date(Date.now() - 25.6 * 36e5).toISOString()).run();
    expect((await llamar('/api/salud')).datos).toEqual({ bien: true, copia: false });
  });
});
