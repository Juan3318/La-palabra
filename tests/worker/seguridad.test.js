// Los ataques de Segurio (.claude/agents/segurio.md): lo que probaría quien quiere entrar sin permiso.
// Las direcciones salen de RUTAS: una nueva queda atacada sin tocar este fichero. Todo con personas y textos inventados.
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { SignJWT, UnsecuredJWT, generateKeyPair } from 'jose';
import { RUTAS } from '../../worker/index.js';
import { CLIENTE } from './claves-prueba.js';
import { ORIGEN, app, entrar, llamar, miembro } from './ayuda.js';

const SECRETO = 'SECRETO-de-Ana', OTRO = 'SECRETO-de-Blas';
const HOY = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
const manana = new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
const entorno = { ...env, AVISOS_HORA: '23', NOVENAS_HOY: HOY, ASSETS: { fetch: async () => Response.json({ id: 'por-una-intencion', nombre: 'Novena', revisado: true }) } };
const pedir = (m, metodo, ruta, cuerpo) => llamar(ruta, { metodo, cookie: m && m.cookie, cuerpo: metodo === 'GET' ? undefined : cuerpo ?? {}, entorno });

// De la expresión de la ruta a una dirección de verdad.
const direccion = (patron, id = 1, clave = `int-${id}`) => patron.source.replace(/^\^|\$$/g, '').replace(/\\\//g, '/')
  .replace('(\\d+)', id).replace('([a-z0-9-]+)', clave).replace('(aprobar|rechazar)', 'aprobar');
const todas = RUTAS.map(([metodo, patron]) => ({ metodo, patron, ruta: direccion(patron) }));
const ABIERTAS = ['POST /api/entrar', 'GET /api/salud', 'POST /api/salir', 'GET /api/avisos/clave'];   // no enseñan nada de nadie
const EN_ESPERA = [...ABIERTAS, 'GET /api/yo', 'DELETE /api/yo', 'POST /api/salir-todos', 'POST /api/avisos/suscripcion', 'DELETE /api/avisos/suscripcion',
  'GET /api/avisos/preferencia', 'PUT /api/avisos/preferencia', 'POST /api/avisos/prueba'];   // solo lo suyo
const nombre = x => `${x.metodo} ${x.ruta}`;

// Una foto de todo lo guardado, para ver si un ataque ha cambiado algo. Los topes diarios y el resumen no son de nadie.
async function foto() {
  const { results: tablas } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT IN ('d1_migrations', 'topes', 'resumen_dia', 'resumen_periodo')").all();
  const f = {};
  for (const { name } of tablas) f[name] = (await env.DB.prepare(`SELECT * FROM ${name}`).all()).results;
  return f;
}

let ana, blas, carla, espera, admin, id;
beforeAll(async () => {
  ana = await miembro('seg-ana', 'Ana Autora'); blas = await miembro('seg-blas', 'Blas'); carla = await miembro('seg-carla', 'Carla Curiosa');
  espera = await entrar({ sub: 'seg-espera' }); admin = await entrar({ sub: 'seg-admin', email: 'admin@ejemplo.es' });
  // Todo lo de Ana es solo para Blas. Carla es de la familia, pero no lo recibe.
  const para = { personas: [blas.id] }, hecho = async (m, ruta, cuerpo) => { const r = await pedir(m, 'POST', ruta, cuerpo); expect(r.estado, ruta).toBe(201); return r.datos; };
  const p = await hecho(ana, '/api/peticiones', { estado: 'pide', texto: `${SECRETO} petición`, para, anonima: true });
  const g = await hecho(ana, '/api/peticiones', { estado: 'gracias', texto: `${SECRETO} gracias`, para });
  const n = await hecho(ana, `/api/peticiones/${p.id}/novedades`, { texto: `${SECRETO} novedad` });
  const r = await hecho(blas, '/api/rosarios', { peticion: p.id, misterios: 5, serie: 'gozosos', plazo: { fecha: manana } });
  expect((await pedir(ana, 'POST', `/api/rosarios/${r.id}/unirse`)).estado).toBe(200);   // Ana, que pidió sin nombre, también se une
  const grupo = await hecho(ana, '/api/grupos', { nombre: `${SECRETO} grupo`, miembros: [blas.id] });
  const h = await hecho(ana, '/api/horas', { texto: `${SECRETO} hora`, para, anonima: true, dia: manana, hora: '21:00', serie: 'gozosos' });
  const v = await hecho(ana, '/api/novenas', { texto: `${SECRETO} novena`, para, anonima: true, empieza: HOY });
  id = { peticion: p.id, gracias: g.id, novedad: n.id, rosario: r.id, espera: (await env.DB.prepare("SELECT id FROM usuarios WHERE google_sub = 'seg-espera'").first()).id, grupo: grupo.id, hora: h.id, novena: v.clave };
});

describe('Segurio: sin permiso no se pasa', () => {
  it('sin cuenta, ninguna dirección enseña ni cambia nada', async () => {
    const antes = await foto();
    for (const x of todas.filter(t => !ABIERTAS.includes(nombre(t)))) expect((await pedir(null, x.metodo, x.ruta)).estado, nombre(x)).toBe(401);
    expect(await foto()).toEqual(antes);
  });

  it('quien espera a que le den paso solo llega a lo suyo', async () => {
    for (const x of todas.filter(t => !EN_ESPERA.includes(nombre(t)))) expect((await pedir(espera, x.metodo, x.ruta)).estado, nombre(x)).toBe(403);
  });

  it('un miembro no entra en nada del administrador, aunque sepa la dirección', async () => {
    const deAdmin = todas.filter(t => t.ruta.startsWith('/api/admin/')), antes = await foto();
    expect(deAdmin.length).toBeGreaterThan(8);
    for (const x of deAdmin) expect((await pedir(carla, x.metodo, direccion(x.patron, blas.id), { nombre: 'X', hasta: 9 })).estado, nombre(x)).toBe(403);
    expect(await foto()).toEqual(antes);
  });

  it('otra web no puede hacer nada en nombre de quien tiene la sesión abierta', async () => {
    const antes = await foto();
    for (const x of todas.filter(t => t.metodo !== 'GET')) for (const origen of ['https://otra-web.example', 'null', null])
      expect((await llamar(x.ruta, { metodo: x.metodo, cookie: ana.cookie, cuerpo: {}, origen, entorno })).datos, `${nombre(x)} desde ${origen}`).toEqual({ error: 'origen' });
    expect(await foto()).toEqual(antes);
  });
});

describe('Segurio: cambiar un número a mano', () => {
  // Lo que Carla prueba con cada cosa de Ana. El cuerpo vale para todas: cada dirección coge lo que entiende.
  const cuerpo = () => ({ texto: 'cambiado por Carla', anonima: false, nombre: 'cambiado', miembros: [ana.id], numero: 1, para: { todos: true } });
  const cual = ruta => ruta.startsWith('/api/peticiones/') ? [id.peticion, id.gracias] : ruta.startsWith('/api/novedades/') ? [id.novedad]
    : ruta.startsWith('/api/rosarios/') ? [id.rosario] : ruta.startsWith('/api/grupos/') ? [id.grupo] : ruta.startsWith('/api/horas/') ? [id.hora] : null;

  it('lo que no es suyo responde igual que lo que no existe, y no cambia', async () => {
    const antes = await foto(); let probadas = 0;
    for (const x of todas.filter(t => /\(/.test(t.patron.source) && !t.ruta.startsWith('/api/admin/'))) {
      const novena = x.ruta.startsWith('/api/novenas/'), suyos = novena ? [id.novena] : cual(x.ruta);
      expect(suyos, `Segurio no sabe atacar ${nombre(x)}: dile de quién es`).not.toBe(null);
      for (const s of suyos) {
        const r = await pedir(carla, x.metodo, novena ? direccion(x.patron, 1, s) : direccion(x.patron, s), cuerpo());
        const nada = await pedir(carla, x.metodo, novena ? direccion(x.patron, 1, 'int-999999') : direccion(x.patron, 999999), cuerpo());
        expect(r.estado, nombre(x)).toBe(404); expect(r, nombre(x)).toEqual(nada); probadas++;
      }
    }
    expect(probadas).toBeGreaterThan(25);
    expect(await foto()).toEqual(antes);
  });

  it('tampoco nombrándolo dentro de otra cosa', async () => {
    const antes = await foto();
    const intentos = [
      ['PUT', '/api/reacciones', { novedad: id.novedad, r: 'rezo' }], ['PUT', '/api/reacciones', { gracias: id.gracias, r: 'gracias' }],
      ['POST', '/api/rato/velas', { ids: [id.peticion] }], ['POST', '/api/rosario/ofrecido', { pide: [id.peticion], gracias: [id.gracias] }],
      ['POST', '/api/rosario/ofrecido', { todas: true }],
      ['POST', '/api/rosarios', { peticion: id.peticion, misterios: 5, serie: 'gozosos', plazo: { fecha: manana } }], ['POST', '/api/novenas', { peticion: id.peticion, empieza: HOY }],
      ['POST', '/api/peticiones', { estado: 'pide', texto: 'x', para: { grupo: id.grupo } }], ['POST', '/api/presente', { a: id.espera }],
    ];
    for (const [metodo, ruta, c] of intentos) { const r = await pedir(carla, metodo, ruta, c); expect(JSON.stringify(r.datos), ruta).not.toContain('SECRETO'); }
    expect(await foto()).toEqual(antes);
  });

  it('Blas, que sí lo recibe, no puede cambiar ni borrar lo de Ana', async () => {
    const antes = await foto();
    for (const [metodo, ruta] of [['PATCH', `/api/peticiones/${id.peticion}`], ['DELETE', `/api/peticiones/${id.peticion}`], ['POST', `/api/peticiones/${id.peticion}/gracias`],
      ['POST', `/api/peticiones/${id.peticion}/seguir`], ['POST', `/api/peticiones/${id.peticion}/novedades`], ['PATCH', `/api/novedades/${id.novedad}`],
      ['PATCH', `/api/grupos/${id.grupo}`], ['DELETE', `/api/grupos/${id.grupo}`], ['DELETE', `/api/horas/${id.hora}`]])
      expect((await pedir(blas, metodo, ruta, cuerpo())).estado, `${metodo} ${ruta}`).toBeGreaterThanOrEqual(400);
    expect(await foto()).toEqual(antes);
  });
});

describe('Segurio: lo que no se debe ver', () => {
  const listas = () => todas.filter(t => t.metodo === 'GET' && !/\(/.test(t.patron.source) && !t.ruta.startsWith('/api/admin/')).map(t => t.ruta);
  const memorias = ['/api/rosarios?cerrados=1', '/api/horas?cerrados=1', '/api/novenas?terminadas=1', '/api/peticiones?filtro=mias', '/api/peticiones?filtro=familia', "/api/peticiones?filtro=' OR 1=1 --"];

  it('ninguna lista enseña a Carla lo que no es para ella', async () => {
    for (const ruta of [...listas(), ...memorias]) expect(JSON.stringify((await pedir(carla, 'GET', ruta)).datos), ruta).not.toContain('SECRETO');
  });

  it('a Blas le llega el texto, pero nunca quién lo pidió sin nombre, ni el correo ni la cuenta de nadie', async () => {
    const de = [`/api/peticiones/${id.peticion}`, `/api/rosarios/${id.rosario}`, `/api/horas/${id.hora}`, '/api/rosarios', '/api/horas', '/api/novenas', '/api/rato', '/api/capilla'];
    let leidos = 0;
    for (const ruta of de) { const t = JSON.stringify((await pedir(blas, 'GET', ruta)).datos); if (t.includes(SECRETO)) leidos++; expect(t, ruta).not.toContain('Ana Autora'); expect(t, ruta).not.toContain(`"autor_id"`); }
    expect(leidos).toBeGreaterThan(5);
    for (const ruta of [...listas(), ...memorias, ...de]) { const t = JSON.stringify((await pedir(blas, 'GET', ruta)).datos); expect(t, ruta).not.toMatch(/@ejemplo|google_sub|seg-ana|token_hash|endpoint/); }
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
    expect((await entrar({ ...datos, email_verified: false })).estado).toBe(401);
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
    for (const x of todas.filter(t => t.metodo !== 'GET' && !['/api/yo', '/api/salir', '/api/salir-todos'].includes(t.ruta) && !t.ruta.startsWith('/api/admin/'))) for (const body of raros) {
      const r = await app.fetch(new Request(ORIGEN + x.ruta, { method: x.metodo, body, headers: { Origin: ORIGEN, Cookie: carla.cookie, 'Content-Type': 'application/json' } }), entorno);
      expect(r.status, `${nombre(x)} con ${body}`).toBeLessThan(500);
    }
  });
});
