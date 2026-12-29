// Quitar una novena por una intención y seguirla a solas (T75; A100 y A101). Todo inventado.
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

const NOMBRES = { 'por-una-intencion': 'Novena por una intención', 'san-jose': 'Novena a San José' };
const ASSETS = { fetch: async req => { const id = new URL(req.url).pathname.split('/').pop().replace('.json', ''); return NOMBRES[id] ? Response.json({ id, nombre: NOMBRES[id], revisado: true }) : new Response('no', { status: 404 }); } };
// Día 5 de la novena (empieza el 14). AVISOS_HORA 23: los avisos se quedan en la cola, donde se pueden mirar.
const pedir = (m, metodo, ruta, cuerpo, { hoy = '2026-12-18', hora = '23' } = {}) => llamar(ruta, { metodo, cookie: m.cookie, cuerpo, entorno: { ...env, AVISOS_HORA: hora, NOVENAS_HOY: hoy, ASSETS } });
const avisos = async m => (await env.DB.prepare('SELECT cuerpo, destino FROM avisos_pendientes WHERE usuario_id = ? ORDER BY id').bind(m.id).all()).results;
const lista = async (m, op, q = '?solas=1') => (await pedir(m, 'GET', `/api/novenas${q}`, undefined, op)).datos;
const sola = async (m, clave, op) => (await lista(m, op)).find(n => n.clave === clave);
const vaciarCola = () => env.DB.prepare('DELETE FROM avisos_pendientes').run();
let n = 0, ana, bea, luis, eva;
beforeEach(async () => {
  await env.DB.batch(['novenas', 'novenas_a_solas', 'peticiones', 'avisos_pendientes', 'topes'].map(t => env.DB.prepare(`DELETE FROM ${t}`))); n++;
  [ana, bea, luis, eva] = [await miembro(`so-a${n}`, 'Ana'), await miembro(`so-b${n}`, 'Bea'), await miembro(`so-l${n}`, 'Luis'), await miembro(`so-e${n}`, 'Eva')];
});
const pide = async (extra = {}) => (await pedir(ana, 'POST', '/api/peticiones', { estado: 'pide', texto: 'Por mi padre, que lo operan', para: { personas: [bea.id, luis.id, eva.id] }, anonima: false, ...extra })).datos.id;
// Bea ofrece una novena por lo que pide Ana; se unen los que se digan.
async function ofrecida(unidos = [], { textos = 'san-jose', empieza = '2026-12-14', ...extra } = {}) {
  const p = await pide(extra), r = await pedir(bea, 'POST', '/api/novenas', { peticion: p, textos, empieza }, { hoy: '2026-12-14' });
  expect(r.estado).toBe(201);
  for (const m of unidos) expect((await pedir(m, 'POST', `/api/novenas/${r.datos.clave}/unirme`)).estado).toBe(200);
  await vaciarCola();
  return { p, clave: r.datos.clave };
}
const quitar = (m, clave, op) => pedir(m, 'DELETE', `/api/novenas/${clave}`, undefined, op);

describe('quién puede quitarla', () => {
  it('solo quien la propuso; los demás, como si no existiera, y nadie más ve lo necesario para el botón', async () => {
    const { p, clave } = await ofrecida([luis, ana]);
    for (const m of [ana, luis, eva]) { expect((await quitar(m, clave)).estado).toBe(404); expect(await sola(m, clave)).not.toHaveProperty('otros'); }
    expect(await sola(bea, clave)).toMatchObject({ mia: true, peticion: p, gracias: false, otros: true });
    expect((await quitar(bea, clave)).estado).toBe(204);
    expect((await quitar(bea, clave)).estado).toBe(404);
    expect(await sola(bea, clave)).toBeUndefined();   // quien la quita no la sigue a solas
    expect((await pedir(luis, 'POST', `/api/novenas/${clave}/unirme`)).estado).toBe(404);
  });
  it('una del calendario o ya acabada, no', async () => {
    const { clave } = await ofrecida();
    expect((await quitar(bea, 'navidad-2026')).estado).toBe(404);
    expect((await quitar(bea, clave, { hoy: '2026-12-23' })).estado).toBe(409);
  });
  it('«otros» no cuenta a quien pidió', async () => {
    const { clave } = await ofrecida([ana]);
    expect(await sola(bea, clave)).toMatchObject({ otros: false });
  });
  it('si se pidió sin nombre, «otros» no delata que quien pidió se ha unido', async () => {
    const { clave } = await ofrecida([ana], { anonima: true });
    expect(await sola(bea, clave)).toMatchObject({ otros: true, autor: null });
  });
  it('dos toques a la vez avisan una sola vez', async () => {
    const { clave } = await ofrecida([luis]);
    expect((await Promise.all([quitar(bea, clave), quitar(bea, clave)])).map(r => r.estado).sort()).toEqual([204, 404]);
    expect(await avisos(luis)).toHaveLength(1);
  });
});

describe('los avisos: uno por persona, sin nombre, motivo ni texto', () => {
  const cuerpos = async m => (await avisos(m)).map(x => x.cuerpo);
  it('a quien pidió y a los unidos; nunca a quien la quita ni a quien no se unió', async () => {
    const { p, clave } = await ofrecida([luis]);
    await quitar(bea, clave);
    expect(await avisos(luis)).toEqual([{ cuerpo: 'Gracias por unirte a la novena a San José. Ya no se reza en común, pero puedes seguir a solas 🙏', destino: `novena:${clave}` }]);
    expect(await avisos(ana)).toEqual([{ cuerpo: 'La novena a San José por lo que pides ya no se reza en común. Tu petición sigue en La capilla, y quienes se unieron pueden seguir a solas.', destino: `detalle:${p}` }]);
    expect(await avisos(bea)).toEqual([]); expect(await avisos(eva)).toEqual([]);
  });
  it('si quien pidió se unió, un solo aviso, que la lleva a la suya', async () => {
    const { clave } = await ofrecida([ana, luis]);
    await quitar(bea, clave);
    expect(await avisos(ana)).toEqual([{ cuerpo: 'La novena a San José por lo que pides ya no se reza en común. Puedes seguir a solas, y tu petición sigue en La capilla.', destino: `novena:${clave}` }]);
  });
  it('sin nadie unido, y sin santo', async () => {
    const { clave } = await ofrecida([], { textos: 'por-una-intencion' });
    await quitar(bea, clave);
    expect(await cuerpos(ana)).toEqual(['La novena por lo que pides no seguirá. Tu petición sigue en La capilla.']);
  });
  it('sin empezar, «rezarla»; la que no lleva santo se nombra bien', async () => {
    const { clave } = await ofrecida([luis], { textos: 'por-una-intencion', empieza: '2026-12-20' });
    await quitar(bea, clave);
    expect(await cuerpos(luis)).toEqual(['Gracias por unirte a la novena por una intención. Ya no se reza en común, pero puedes rezarla a solas 🙏']);
    expect((await cuerpos(ana))[0]).toMatch(/pueden rezarla a solas\.$/);
  });
  it('la última noche no promete seguir: el aviso sale cuando ya ha acabado', async () => {
    const { clave } = await ofrecida([luis, ana]);
    await quitar(bea, clave, { hoy: '2026-12-22' });
    expect(await cuerpos(luis)).toEqual(['Gracias por unirte a la novena a San José. Ya no se reza en común 🙏']);
    expect(await cuerpos(ana)).toEqual(['La novena a San José por lo que pides ya no se reza en común. Tu petición sigue en La capilla.']);
  });
  it('si ya es acción de gracias, no habla de lo que pide', async () => {
    const { p, clave } = await ofrecida([luis]);
    await pedir(ana, 'POST', `/api/peticiones/${p}/gracias`, {}); await vaciarCola();
    expect(await sola(bea, clave)).toMatchObject({ gracias: true });
    await quitar(bea, clave);
    expect(await cuerpos(ana)).toEqual(['La novena a San José por lo que pediste ya no se reza en común. Tu acción de gracias sigue en La capilla.']);
  });
  it('la quita quien pidió: solo a los unidos. La invitación que esperaba a las 8:00 ya no sale', async () => {
    const r = await pedir(ana, 'POST', '/api/novenas', { texto: 'Por mi padre', para: { personas: [luis.id, eva.id] }, anonima: false, empieza: '2026-12-18' });
    await pedir(luis, 'POST', `/api/novenas/${r.datos.clave}/unirme`);
    expect(await avisos(eva)).toHaveLength(1);
    await quitar(ana, r.datos.clave);
    expect(await avisos(eva)).toEqual([]); expect(await avisos(ana)).toEqual([]);
    expect(await cuerpos(luis)).toEqual(['Gracias por unirte a la novena por una intención. Ya no se reza en común, pero puedes seguir a solas 🙏']);
  });
});

describe('la petición sigue', () => {
  it('con sus velas, y aunque sea antigua no pasa a reposo ese día', async () => {
    const { p, clave } = await ofrecida([luis]);
    await pedir(luis, 'POST', `/api/peticiones/${p}/vela`);
    await env.DB.prepare("UPDATE peticiones SET creada_en = '2026-01-01T00:00:00.000Z' WHERE id = ?").bind(p).run();
    await quitar(bea, clave);
    expect((await pedir(eva, 'GET', `/api/peticiones/${p}`)).datos).toMatchObject({ velas: 1, novena: null });
  });
  it('se puede ofrecer otra, con otra clave que cabe en la copia del móvil; la quitada conserva la suya', async () => {
    const { p, clave } = await ofrecida([luis]);
    await quitar(bea, clave);
    const r = await pedir(luis, 'POST', '/api/novenas', { peticion: p, textos: 'san-jose', empieza: '2026-12-18' });
    expect(r.estado).toBe(201); expect(r.datos.clave).toMatch(/^int-\d{9}$/); expect(r.datos.clave).not.toBe(clave);
    expect((await lista(luis)).map(x => [x.clave, x.tipo])).toEqual([[r.datos.clave, 'intencion'], [clave, 'a-solas']]);
    expect((await pedir(luis, 'GET', `/api/peticiones/${p}`)).datos.novena).toBe(r.datos.clave);
  });
  it('quitar la intención de una no toca la de otra, aunque se quitaran seguidas', async () => {
    const uno = await ofrecida([luis]); await pedir(luis, 'PUT', `/api/novenas/${uno.clave}/intencion`, { texto: 'UNO' }); await quitar(bea, uno.clave);
    const dos = await ofrecida([luis]); await pedir(luis, 'PUT', `/api/novenas/${dos.clave}/intencion`, { texto: 'DOS' }); await quitar(bea, dos.clave);
    await pedir(luis, 'DELETE', `/api/novenas/${uno.clave}/intencion`);
    expect((await sola(luis, uno.clave)).intencion).toBe(null); expect((await sola(luis, dos.clave)).intencion).toBe('DOS');
  });
  it('proponer con petición nueva y quitar sin parar también tiene tope', async () => {
    const estados = [];
    for (let k = 0; k < 7; k++) { const r = await pedir(ana, 'POST', '/api/novenas', { texto: 'Por mi padre', para: { personas: [luis.id] }, anonima: false, empieza: '2026-12-18' }); estados.push(r.estado); if (r.datos.clave) await quitar(ana, r.datos.clave); }
    expect(estados).toEqual([201, 201, 201, 201, 201, 201, 429]);
  });
  it('si la quitan mientras alguien se une o guarda su intención, ya no está y no se cuela en ninguna otra', async () => {
    const { clave } = await ofrecida([luis]), id = (await env.DB.prepare('SELECT id FROM novenas').first()).id;
    // La base la borra justo cuando el servidor va a escribir.
    const DB = new Proxy(env.DB, { get(t, k) { const v = t[k]; return k === 'prepare' ? q => { const s = t.prepare(q); return !/^INSERT OR IGNORE INTO novena_miembros/.test(q) ? s
      : { bind: (...b) => ({ run: async () => { await t.prepare('DELETE FROM novenas WHERE id = ?').bind(id).run(); return s.bind(...b).run(); } }) }; } : typeof v === 'function' ? v.bind(t) : v; } });
    const r = await llamar(`/api/novenas/${clave}/intencion`, { metodo: 'PUT', cookie: eva.cookie, cuerpo: { texto: 'Íntimo' }, entorno: { ...env, DB, AVISOS_HORA: '23', NOVENAS_HOY: '2026-12-18', ASSETS } });
    expect(r.estado).toBe(404); expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM novena_miembros').first()).n).toBe(0);
  });
  it('ofrecer y quitar sin parar tiene un tope', async () => {
    const { p, clave } = await ofrecida(); let c = clave, r;
    for (let k = 0; k < 6; k++) { await quitar(bea, c); r = await pedir(bea, 'POST', '/api/novenas', { peticion: p, textos: 'san-jose', empieza: '2026-12-18' }); if (r.estado !== 201) break; c = r.datos.clave; }
    expect(r).toMatchObject({ estado: 429, datos: { error: 'muchas' } });
  });
});

describe('a solas', () => {
  it('ve la petición y su intención, y no las de los demás; la puede quitar', async () => {
    const { p, clave } = await ofrecida([luis, eva]);
    await pedir(luis, 'PUT', `/api/novenas/${clave}/intencion`, { texto: 'Por mi hermana', anonima: false });
    await pedir(eva, 'PUT', `/api/novenas/${clave}/intencion`, { texto: 'Secreto de Eva', anonima: true });
    await quitar(bea, clave);
    const v = await sola(luis, clave);
    expect(v).toEqual({ clave, tipo: 'a-solas', textos: 'san-jose', nombre: 'Novena a San José', desde: '2026-12-14', hasta: '2026-12-22', dia: 5, terminada: false, personas: 0,
      unido: true, mia: false, autor: null, intenciones: [], peticion: { id: p, texto: 'Por mi padre, que lo operan', mia: false, autor: 'Ana', gracias: false }, intencion: 'Por mi hermana' });
    expect(await sola(ana, clave)).toBeUndefined();   // no se unió
    expect((await pedir(luis, 'DELETE', `/api/novenas/${clave}/intencion`)).datos).toMatchObject({ clave, intencion: null });
    expect(await sola(eva, clave)).toMatchObject({ intencion: 'Secreto de Eva' });
    expect((await pedir(luis, 'PUT', `/api/novenas/${clave}/intencion`, { texto: 'Otra' })).estado).toBe(404);
  });
  it('en reposo, o si ya no le llega, no ve la petición', async () => {
    const { p, clave } = await ofrecida([luis, eva]); await quitar(bea, clave);
    await env.DB.prepare('DELETE FROM destinatarios WHERE usuario_id = ?').bind(eva.id).run(); expect((await sola(eva, clave)).peticion).toBe(null);
    expect((await sola(luis, clave)).peticion).not.toBe(null);
    await env.DB.prepare("UPDATE peticiones SET creada_en = '2026-01-01T00:00:00.000Z', renovada_en = NULL WHERE id = ?").bind(p).run(); expect((await sola(luis, clave)).peticion).toBe(null);
  });
  it('«sin mi nombre» sigue sin nombre', async () => {
    const { clave } = await ofrecida([luis], { anonima: true });
    await quitar(bea, clave);
    const v = await sola(luis, clave);
    expect(v.peticion.autor).toBe(null); expect(JSON.stringify(v)).not.toContain('Ana');
  });
  it('acabada, pasa a la memoria sin decir por quién era', async () => {
    const { clave } = await ofrecida([luis]);
    await quitar(bea, clave);
    const op = { hoy: '2026-12-23' };
    expect(await lista(luis, op)).toEqual([]);
    expect(await lista(luis, op, '?terminadas=1')).toEqual([]);   // una versión anterior de la app no sabe pintarla
    expect(await lista(luis, op, '?terminadas=1&solas=1')).toMatchObject([{ clave, tipo: 'a-solas', terminada: true, dia: null, peticion: null }]);
    expect(await lista(eva, op, '?terminadas=1&solas=1')).toEqual([]);
  });
  it('quien se da de baja no deja nada', async () => {
    const { clave } = await ofrecida([luis]);
    await quitar(bea, clave); await pedir(luis, 'DELETE', '/api/yo');
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM novenas_a_solas').first()).n).toBe(0);
  });
});

describe('si se retira la petición entera', () => {
  it('los unidos y quien la ofreció lo saben y pueden seguir; de la petición no queda nada', async () => {
    const { p, clave } = await ofrecida([luis, ana]);
    expect((await pedir(ana, 'GET', `/api/peticiones/${p}`)).datos.novena_dia).toBe(5);
    expect((await pedir(luis, 'GET', `/api/peticiones/${p}`)).datos).not.toHaveProperty('novena_dia');
    expect((await pedir(luis, 'DELETE', `/api/peticiones/${p}`)).estado).toBe(404);   // no es suya: no pasa nada
    expect(await sola(luis, clave)).toMatchObject({ tipo: 'intencion' }); expect(await avisos(bea)).toEqual([]);
    expect((await pedir(ana, 'DELETE', `/api/peticiones/${p}`)).estado).toBe(204);
    expect(await avisos(luis)).toEqual([{ cuerpo: 'Gracias por unirte a la novena a San José. Ya no se reza en común, pero puedes seguir a solas 🙏', destino: `novena:${clave}` }]);
    expect(await avisos(bea)).toEqual([{ cuerpo: 'Gracias por ofrecer la novena a San José. Ya no se reza en común, pero puedes seguir a solas 🙏', destino: `novena:${clave}` }]);
    expect(await avisos(ana)).toEqual([]); expect(await sola(ana, clave)).toBeUndefined();
    expect(await sola(luis, clave)).toMatchObject({ tipo: 'a-solas', peticion: null });
    expect((await env.DB.prepare('SELECT peticion_id FROM novenas_a_solas').all()).results.every(x => x.peticion_id === null)).toBe(true);
  });
  it('después de quitarla, la petición retirada desaparece también de la de a solas', async () => {
    const { p, clave } = await ofrecida([luis]);
    await quitar(bea, clave); await pedir(ana, 'DELETE', `/api/peticiones/${p}`);
    expect(await sola(luis, clave)).toMatchObject({ peticion: null });
    expect(await avisos(luis)).toHaveLength(1);   // el de antes sigue valiendo: no se borra ni se repite
  });
  it('si quien pidió también la seguía a solas, su aviso en espera no dice que la petición sigue', async () => {
    const { p, clave } = await ofrecida([ana, luis]);
    await quitar(bea, clave); expect(await avisos(ana)).toHaveLength(1);
    await pedir(luis, 'DELETE', `/api/peticiones/${p}`); expect(await avisos(luis)).toHaveLength(1);   // no es suya: nada cambia
    await pedir(ana, 'DELETE', `/api/peticiones/${p}`);
    expect(await avisos(ana)).toEqual([]); expect(await avisos(luis)).toHaveLength(1);
  });
  it('si la novena ya había acabado, no se avisa', async () => {
    const { p } = await ofrecida([luis]);
    expect((await pedir(ana, 'DELETE', `/api/peticiones/${p}`, undefined, { hoy: '2026-12-23' })).estado).toBe(204);
    expect(await avisos(luis)).toEqual([]);
  });
});
