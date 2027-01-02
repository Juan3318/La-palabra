// Los ataques de Segurio (.claude/agents/segurio.md): lo que probaría quien quiere entrar sin permiso.
// Las direcciones salen de RUTAS. Una nueva hace fallar la prueba hasta que se apunta abajo de quién es. Todo con personas y textos inventados.
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { SignJWT, UnsecuredJWT, generateKeyPair } from 'jose';
import { RUTAS } from '../../worker/index.js';
import { CLIENTE } from './claves-prueba.js';
import { ORIGEN, app, entrar, llamar, miembro } from './ayuda.js';

const SECRETO = 'SECRETO-de-Ana';
const HOY = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
// Pasado mañana, contando días de calendario: sumar 24 horas falla en el cambio de hora y a medianoche.
const pasado = new Date(Date.parse(`${HOY}T12:00:00Z`) + 2 * 864e5).toISOString().slice(0, 10);
const entorno = { ...env, AVISOS_HORA: '23', NOVENAS_HOY: HOY, ASSETS: { fetch: async () => Response.json({ id: 'por-una-intencion', nombre: 'Novena', revisado: true }) } };
const pedir = (m, metodo, ruta, cuerpo) => llamar(ruta, { metodo, cookie: m && m.cookie, cuerpo: metodo === 'GET' ? undefined : cuerpo ?? {}, entorno });

// De quién es cada dirección. Al añadir una al servidor hay que decidirlo aquí:
// libre: sin cuenta, y no enseña nada de nadie · propio: también quien espera, solo lo suyo · admin: solo el administrador
// familia: cualquier miembro · recibe: solo a quien le llega (con número) · dueño: solo quien lo creó, aunque a otros les llegue
const DE_QUIEN = {
  libre: ['POST /api/entrar', 'GET /api/salud', 'POST /api/salir', 'GET /api/avisos/clave'],
  propio: ['GET /api/yo', 'DELETE /api/yo', 'POST /api/salir-todos', 'POST /api/avisos/suscripcion', 'DELETE /api/avisos/suscripcion',
    'GET /api/avisos/preferencia', 'PUT /api/avisos/preferencia', 'POST /api/avisos/prueba'],
  admin: ['GET /api/admin/solicitudes', 'POST /api/admin/solicitudes/:id/:decision', 'GET /api/admin/miembros', 'DELETE /api/admin/miembros/:id', 'PATCH /api/admin/miembros/:id',
    'POST /api/admin/miembros/:id/cerrar-sesiones', 'GET /api/admin/resumen', 'GET /api/admin/copia', 'GET /api/admin/panel', 'GET /api/admin/bajas', 'POST /api/admin/bajas/vistas'],
  familia: ['GET /api/familia', 'GET /api/grupos', 'POST /api/grupos', 'GET /api/peticiones', 'POST /api/peticiones', 'PUT /api/reacciones', 'GET /api/capilla', 'POST /api/capilla/vista',
    'GET /api/rosarios', 'GET /api/rosarios/plazo', 'POST /api/rosarios', 'GET /api/horas', 'POST /api/horas', 'GET /api/rato', 'POST /api/rato/velas', 'GET /api/novenas', 'POST /api/novenas',
    'POST /api/rosario/ofrecido', 'POST /api/presente'],
  recibe: ['GET /api/peticiones/:id', 'POST /api/peticiones/:id/vela', 'POST /api/peticiones/:id/vista', 'GET /api/rosarios/:id', 'POST /api/rosarios/:id/unirse', 'POST /api/rosarios/:id/misterio',
    'POST /api/rosarios/:id/otro', 'POST /api/rosarios/:id/rezado', 'PUT /api/rosarios/:id/intencion', 'DELETE /api/rosarios/:id/intencion', 'GET /api/horas/:id', 'POST /api/horas/:id/unirse',
    'DELETE /api/horas/:id/unirse', 'POST /api/horas/:id/presente', 'PUT /api/horas/:id/intencion', 'DELETE /api/horas/:id/intencion', 'POST /api/novenas/:clave/unirme',
    'PUT /api/novenas/:clave/intencion', 'DELETE /api/novenas/:clave/intencion'],
  dueño: ['PATCH /api/grupos/:id', 'DELETE /api/grupos/:id', 'PATCH /api/peticiones/:id', 'DELETE /api/peticiones/:id', 'POST /api/peticiones/:id/gracias', 'POST /api/peticiones/:id/seguir',
    'POST /api/peticiones/:id/novedades', 'PATCH /api/novedades/:id', 'POST /api/rosarios/:id/ayuda', 'POST /api/rosarios/:id/alargar', 'DELETE /api/horas/:id', 'DELETE /api/novenas/:clave', 'DELETE /api/rosarios/:id'],
};
const CLASE = new Map(Object.entries(DE_QUIEN).flatMap(([clase, rutas]) => rutas.map(r => [r, clase])));
// De la expresión de la ruta a su nombre («/api/horas/:id»), y de su nombre a una dirección de verdad.
const plantilla = patron => patron.source.replace(/^\^|\$$/g, '').replace(/\\\//g, '/').replace('(\\d+)', ':id').replace('([a-z0-9-]+)', ':clave').replace('(aprobar|rechazar)', ':decision');
const direccion = (x, id = 1, clave = `int-${id}`) => x.modelo.replace(':id', id).replace(':clave', clave);
const todas = RUTAS.flatMap(([metodo, patron]) => {
  const p = plantilla(patron), clase = CLASE.get(`${metodo} ${p}`);
  return (p.includes(':decision') ? ['aprobar', 'rechazar'] : ['']).map(d => { const modelo = p.replace(':decision', d); return { metodo, modelo, clase, ruta: direccion({ modelo }) }; });
});
const de = (...clases) => todas.filter(t => clases.includes(t.clase));
const nombre = x => `${x.metodo} ${x.modelo}`;

// Lo que tiene Ana de cada cosa (el Rosario, de Blas por la petición de Ana).
const cual = ruta => ruta.startsWith('/api/peticiones/') ? [id.peticion, id.gracias] : ruta.startsWith('/api/novedades/') ? [id.novedad]
  : ruta.startsWith('/api/rosarios/') ? [id.rosario] : ruta.startsWith('/api/grupos/') ? [id.grupo] : ruta.startsWith('/api/horas/') ? [id.hora] : /^\/api\/novenas\/[^/]+$/.test(ruta) ? [id.novena.slice(4)] : null;

// Una foto de todo lo guardado, para ver si un ataque ha cambiado algo. Los topes diarios y el resumen no son de nadie.
async function foto() {
  const { results: tablas } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT IN ('d1_migrations', 'topes', 'resumen_dia', 'resumen_periodo')").all();
  const f = {};
  for (const { name } of tablas) f[name] = (await env.DB.prepare(`SELECT * FROM ${name}`).all()).results;
  return f;
}

let ana, blas, carla, espera, admin, id;
const MOVIL_ANA = 'https://fcm.googleapis.com/fcm/send/movil-de-ana';
beforeAll(async () => {
  ana = await miembro('seg-ana', 'Ana Autora'); blas = await miembro('seg-blas', 'Blas'); carla = await miembro('seg-carla', 'Carla Curiosa');
  espera = await entrar({ sub: 'seg-espera' }); admin = await entrar({ sub: 'seg-admin', email: 'admin@ejemplo.es' });
  // Todo lo de Ana es solo para Blas. Carla es de la familia, pero no lo recibe.
  const para = { personas: [blas.id] }, hecho = async (m, ruta, cuerpo) => { const r = await pedir(m, 'POST', ruta, cuerpo); expect(r.estado, ruta).toBe(201); return r.datos; };
  const p = await hecho(ana, '/api/peticiones', { estado: 'pide', texto: `${SECRETO} petición`, para, anonima: true });
  const g = await hecho(ana, '/api/peticiones', { estado: 'gracias', texto: `${SECRETO} gracias`, para, anonima: true });
  const n = await hecho(ana, `/api/peticiones/${p.id}/novedades`, { texto: `${SECRETO} novedad` });
  const r = await hecho(blas, '/api/rosarios', { peticion: p.id, misterios: 5, serie: 'gozosos', plazo: { fecha: pasado } });
  expect((await pedir(ana, 'POST', `/api/rosarios/${r.id}/unirse`)).estado).toBe(200);   // Ana, que pidió sin nombre, también se une
  const grupo = await hecho(ana, '/api/grupos', { nombre: `${SECRETO} grupo`, miembros: [blas.id] });
  const hora = () => hecho(ana, '/api/horas', { texto: `${SECRETO} hora`, para, anonima: true, dia: pasado, hora: '21:00', serie: 'gozosos' });
  const pasada = await hora(); await env.DB.prepare('UPDATE rosarios_hora SET cerrado_en = ?, n_rezaron = 2 WHERE id = ?').bind(new Date().toISOString(), pasada.id).run();   // una ya rezada, para la memoria
  const h = await hora();
  expect((await pedir(blas, 'POST', `/api/peticiones/${p.id}/vela`)).estado).toBeLessThan(300);
  await env.DB.prepare('INSERT INTO suscripciones (usuario_id, endpoint, p256dh, auth, creada_en) VALUES (?, ?, ?, ?, ?)').bind(ana.id, MOVIL_ANA, 'x', 'y', HOY).run();
  const v = await hecho(ana, '/api/novenas', { texto: `${SECRETO} novena`, para, anonima: true, empieza: HOY });
  id = { peticion: p.id, gracias: g.id, novedad: n.id, rosario: r.id, espera: (await env.DB.prepare("SELECT id FROM usuarios WHERE google_sub = 'seg-espera'").first()).id, grupo: grupo.id, hora: h.id, novena: v.clave };
});

describe('Segurio: sin permiso no se pasa', () => {
  it('sabe de quién es cada dirección del servidor', () => {
    expect(RUTAS.map(([metodo, patron]) => `${metodo} ${plantilla(patron)}`).sort(), 'apunta en DE_QUIEN la dirección nueva').toEqual([...CLASE.keys()].sort());
    expect(de('recibe', 'dueño').every(t => /:(id|clave)/.test(t.modelo))).toBe(true);
  });

  it('sin cuenta, ninguna dirección enseña ni cambia nada', async () => {
    const antes = await foto();
    for (const x of de('propio', 'admin', 'familia', 'recibe', 'dueño')) expect((await pedir(null, x.metodo, x.ruta)).estado, nombre(x)).toBe(401);
    expect(await foto()).toEqual(antes);
  });

  it('quien espera a que le den paso solo llega a lo suyo', async () => {
    for (const x of de('admin', 'familia', 'recibe', 'dueño')) expect((await pedir(espera, x.metodo, x.ruta)).estado, nombre(x)).toBe(403);
  });

  it('un miembro no entra en nada del administrador, aunque sepa la dirección', async () => {
    const antes = await foto();
    for (const x of de('admin')) for (const n of [blas.id, id.espera]) expect((await pedir(carla, x.metodo, direccion(x, n), { nombre: 'X', hasta: 9 })).estado, nombre(x)).toBe(403);
    expect(await foto()).toEqual(antes);
  });

  it('otra web no puede hacer nada en nombre de quien tiene la sesión abierta', async () => {
    const antes = await foto();
    for (const x of todas.filter(t => t.metodo !== 'GET')) for (const origen of ['https://otra-web.example', `${ORIGEN}.otra-web.example`, 'https://otralapalabradehoy.org', 'http://lapalabradehoy.org', 'null', null])
      expect((await llamar(x.ruta, { metodo: x.metodo, cookie: ana.cookie, cuerpo: {}, origen, entorno })).datos, `${nombre(x)} desde ${origen}`).toEqual({ error: 'origen' });
    expect(await foto()).toEqual(antes);
  });
});

describe('Segurio: cambiar un número a mano', () => {
  // Lo que Carla prueba con cada cosa de Ana. El cuerpo vale para todas: cada dirección coge lo que entiende.
  const cuerpo = () => ({ texto: 'cambiado por Carla', anonima: false, nombre: 'cambiado', miembros: [ana.id], numero: 1, para: { todos: true } });

  it('lo que no es suyo responde igual que lo que no existe, y no cambia', async () => {
    const antes = await foto(); let probadas = 0;
    for (const x of de('recibe', 'dueño')) {
      const novena = x.ruta.startsWith('/api/novenas/'), suyos = novena ? [id.novena] : cual(x.ruta);
      expect(suyos, `Segurio no sabe atacar ${nombre(x)}: dile de quién es`).not.toBe(null);
      for (const s of suyos) {
        const r = await pedir(carla, x.metodo, novena ? direccion(x, 1, s) : direccion(x, s), cuerpo());
        const nada = await pedir(carla, x.metodo, novena ? direccion(x, 1, 'int-999999') : direccion(x, 999999), cuerpo());
        expect(r.estado, nombre(x)).toBe(404); expect(r, nombre(x)).toEqual(nada); probadas++;
      }
    }
    expect(probadas).toBeGreaterThan(25);
    expect(await foto()).toEqual(antes);
  });

  it('tampoco nombrándolo dentro de otra cosa', async () => {
    const antes = await foto();
    // Cada intento, con lo de Ana y con un número que no existe: la respuesta es la misma, para no revelar que está.
    const intentos = [
      ['PUT', '/api/reacciones', n => ({ novedad: n, r: 'rezo' }), id.novedad], ['PUT', '/api/reacciones', n => ({ gracias: n, r: 'gracias' }), id.gracias],
      ['POST', '/api/rato/velas', n => ({ ids: [n] }), id.peticion], ['POST', '/api/rosario/ofrecido', n => ({ pide: [n] }), id.peticion], ['POST', '/api/rosario/ofrecido', n => ({ gracias: [n] }), id.gracias],
      ['POST', '/api/rosarios', n => ({ peticion: n, misterios: 5, serie: 'gozosos', plazo: { fecha: pasado } }), id.peticion], ['POST', '/api/novenas', n => ({ peticion: n, empieza: HOY }), id.peticion],
      ['POST', '/api/peticiones', n => ({ estado: 'pide', texto: 'x', para: { grupo: n } }), id.grupo], ['POST', '/api/presente', n => ({ a: n }), id.espera],
      ['DELETE', '/api/avisos/suscripcion', n => ({ endpoint: n }), MOVIL_ANA],
    ];
    for (const [metodo, ruta, c, n] of intentos) expect(await pedir(carla, metodo, ruta, c(n)), ruta).toEqual(await pedir(carla, metodo, ruta, c(999999)));
    expect((await pedir(carla, 'POST', '/api/rosario/ofrecido', { todas: true })).datos).toEqual({ velas: 0, nuevas: 0, gracias: 0 });
    expect(await foto()).toEqual(antes);
  });

  it('Blas, que sí lo recibe, no puede cambiar ni borrar lo de Ana', async () => {
    const antes = await foto();
    for (const x of de('dueño')) for (const s of cual(x.ruta)) {
      const quien = x.ruta.startsWith('/api/rosarios/') ? ana : blas;   // el Rosario lo convoca Blas: ahí la que no manda es Ana
      expect((await pedir(quien, x.metodo, direccion(x, s), cuerpo())).estado, nombre(x)).toBeGreaterThanOrEqual(400);
    }
    expect(await foto()).toEqual(antes);
  });
});

describe('Segurio: lo que no se debe ver', () => {
  const listas = () => de('libre', 'propio', 'familia').filter(t => t.metodo === 'GET').map(t => t.ruta);
  const memorias = ['/api/rosarios?cerrados=1', '/api/horas?cerrados=1', '/api/novenas?terminadas=1', '/api/peticiones?filtro=mias', '/api/peticiones?filtro=familia', "/api/peticiones?filtro=' OR 1=1 --"];

  it('ninguna lista enseña a Carla lo que no es para ella', async () => {
    for (const ruta of [...listas(), ...memorias]) expect(JSON.stringify((await pedir(carla, 'GET', ruta)).datos), ruta).not.toContain('SECRETO');
  });

  it('los números de La capilla no cuentan lo que Carla no ve', async () => {
    expect((await pedir(carla, 'GET', '/api/capilla')).datos).toMatchObject({ velas_hoy: 0, acompanar: null, pregunta: null, rato: 0, presentes: { nombres: [], mas: 0 },
      numeros: { peticiones: { familia: 0, mias: 0 }, gracias: { familia: 0, mias: 0 }, presentes: 0 } });
  });

  it('ningún aviso descubre a quien pidió sin nombre', async () => {
    const { results } = await env.DB.prepare('SELECT cuerpo FROM avisos_pendientes WHERE usuario_id = ?').bind(blas.id).all();
    expect(results.length).toBeGreaterThan(2); expect(JSON.stringify(results)).not.toMatch(/Ana Autora|SECRETO/);
  });

  it('a Blas le llega el texto, pero nunca quién lo pidió sin nombre, ni el correo ni la cuenta de nadie', async () => {
    const suyas = [`/api/peticiones/${id.peticion}`, `/api/rosarios/${id.rosario}`, `/api/horas/${id.hora}`, '/api/rosarios', '/api/horas', '/api/novenas', '/api/rato', '/api/capilla'];
    let leidos = 0;
    for (const ruta of suyas) { const t = JSON.stringify((await pedir(blas, 'GET', ruta)).datos); if (t.includes(SECRETO)) leidos++; expect(t, ruta).not.toContain('Ana Autora'); expect(t, ruta).not.toContain(`"autor_id"`); }
    expect(leidos).toBeGreaterThan(5);
    for (const ruta of [...listas(), ...memorias, ...suyas]) { const t = JSON.stringify((await pedir(blas, 'GET', ruta)).datos); expect(t, ruta).not.toMatch(/@ejemplo|google_sub|seg-ana|token_hash|endpoint/); }
  });

  it('en la base de datos los textos están cifrados', async () => {
    expect(JSON.stringify(await foto())).not.toContain('SECRETO');
  });
});

describe('Segurio: hacerse pasar por otro', () => {
  const con = credential => llamar('/api/entrar', { metodo: 'POST', cuerpo: { credential, consentimiento: 'x' } });
  const datos = { email: 'admin@ejemplo.es', email_verified: true, sub: 'seg-falso', name: 'Falso' };
  const firmar = (j, alg) => j.setProtectedHeader({ alg, kid: 'prueba' }).setIssuer('https://accounts.google.com').setAudience(CLIENTE).setIssuedAt().setExpirationTime('1h');

  it('una entrada sin firma, o firmada por otro, no vale', async () => {
    const { privateKey } = await generateKeyPair('RS256');
    const falsas = [new UnsecuredJWT(datos).setIssuer('https://accounts.google.com').setAudience(CLIENTE).setExpirationTime('1h').encode(),
      await firmar(new SignJWT(datos), 'RS256').sign(privateKey), await firmar(new SignJWT(datos), 'HS256').sign(new TextEncoder().encode(CLIENTE.padEnd(32, 'x')))];
    for (const f of falsas) { const r = await con(f); expect(r.estado).toBe(401); expect(r.setCookie).toBe(null); }
    for (const mal of [{ email_verified: false }, { iss: 'https://otro-emisor.example' }, { aud: 'otra-app' }, { exp: 1 }]) expect((await entrar({ ...datos, ...mal })).estado, JSON.stringify(mal)).toBe(401);
    expect(await env.DB.prepare("SELECT 1 FROM usuarios WHERE google_sub = 'seg-falso'").first()).toBe(null);
  });

  it('una sesión inventada, caducada, cerrada o copiada de la base de datos no vale', async () => {
    const yo = cookie => llamar('/api/yo', { cookie });
    const { token_hash } = await env.DB.prepare('SELECT token_hash FROM sesiones WHERE usuario_id = ?').bind(ana.id).first();
    for (const c of ['pl_sesion=', 'pl_sesion=1', `pl_sesion=${token_hash}`, "pl_sesion=' OR '1'='1", 'pl_sesion=null']) expect((await yo(c)).estado, c).toBe(401);
    const vieja = await entrar({ sub: 'seg-vieja' }), fuera = await entrar({ sub: 'seg-carla' });
    await llamar('/api/salir', { metodo: 'POST', cookie: fuera.cookie, cuerpo: {} }); expect((await yo(fuera.cookie)).estado).toBe(401);
    await env.DB.prepare("UPDATE sesiones SET caduca_en = '2020-01-01T00:00:00.000Z' WHERE usuario_id = (SELECT id FROM usuarios WHERE google_sub = 'seg-vieja')").run();
    expect((await yo(vieja.cookie)).estado).toBe(401);
  });

  it('la sesión no se puede leer desde una página, y «cerrar en todos» las cierra todas', async () => {
    const a = await entrar({ sub: 'seg-movil' }), b = await entrar({ sub: 'seg-movil' });
    for (const x of ['HttpOnly', 'Secure', 'SameSite=Lax']) expect(a.setCookie).toContain(x);
    await llamar('/api/salir-todos', { metodo: 'POST', cookie: a.cookie, cuerpo: {} });
    for (const x of [a, b]) expect((await llamar('/api/yo', { cookie: x.cookie })).estado).toBe(401);
  });

  it('nadie se hace administrador ni se da paso a sí mismo al entrar', async () => {
    const credential = await (await import('./claves-prueba.js')).tokenDePrueba({ sub: 'seg-listo', email: 'listo@ejemplo.es', es_admin: 1, estado: 'aprobado' });
    const r = await llamar('/api/entrar', { metodo: 'POST', cuerpo: { credential, consentimiento: 'x', es_admin: true, estado: 'aprobado' } });
    expect(r.datos).toMatchObject({ estado: 'pendiente', es_admin: false });
  });
});

describe('Segurio: textos con trampa', () => {
  it('se guardan y vuelven tal cual, como texto, y no rompen nada', async () => {
    const trampas = ["'); DROP TABLE usuarios; --", '<script>alert(1)</script>', '{"$ne":null}', '%27%20OR%201=1', '\u202Eoirartnoc la'];
    for (const texto of trampas) {
      const r = await pedir(carla, 'POST', '/api/peticiones', { estado: 'pide', texto, para: { personas: [blas.id] } });
      expect((await pedir(blas, 'GET', `/api/peticiones/${r.datos.id}`)).datos.texto).toBe(texto);
    }
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM usuarios').first()).n).toBeGreaterThan(3);
  });

  it('un cuerpo raro da un error, nunca una avería', async () => {
    const raros = ['', 'null', '[]', '"hola"', '7', '{', '{"texto":{"a":1},"para":[],"ids":"x","a":{},"numero":"1","r":[]}', '{"__proto__":{"es_admin":1}}'];
    const mandar = async (quien, x, ruta, body) => { const r = await app.fetch(new Request(ORIGEN + ruta, { method: x.metodo, body, headers: { Origin: ORIGEN, Cookie: quien.cookie, 'Content-Type': 'application/json' } }), entorno);
      expect(r.status, `${nombre(x)} con ${body}`).toBeLessThan(500); };
    // Con lo suyo, para que el cuerpo se llegue a leer. Lo que da las gracias o borra va al final: después ya no se lee nada.
    const orden = x => x.metodo === 'DELETE' ? 3 : /gracias$/.test(x.modelo) ? 2 : /rezado$/.test(x.modelo) ? 1 : 0;
    const rutas = todas.filter(t => t.metodo !== 'GET' && !['/api/yo', '/api/salir', '/api/salir-todos'].includes(t.ruta)).sort((a, b) => orden(a) - orden(b));
    for (const x of rutas) for (const body of raros) {
      await env.DB.prepare('DELETE FROM topes').run();   // con el tope gastado, el cuerpo no llega a leerse
      if (x.clase === 'admin') { if (x.metodo !== 'DELETE') await mandar(admin, x, direccion(x, id.espera), body); continue; }
      const suyos = x.modelo.includes(':clave') ? [direccion(x, 1, id.novena)] : x.modelo.includes(':id') ? cual(x.ruta).map(n => direccion(x, n)) : [x.ruta];
      for (const ruta of suyos) for (const quien of [ana, blas]) await mandar(quien, x, ruta, body);
    }
  }, 20_000);
});
