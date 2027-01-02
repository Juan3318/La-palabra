// Novenas, parte 2 (servidor): la del calendario en familia, la de una intención y el aviso de la víspera.
// Los avisos se miran en la cola de la noche (AVISOS_HORA = 23). El día lo fija NOVENAS_HOY y la hora de la víspera, NOVENAS_HORA.
// Los textos se leen de data/novenas/<id>.json (ASSETS): solo cuenta una novena cuyos textos ha revisado el párroco.
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';
import { avisarVisperas } from '../../worker/novenas.js';

const textos = (revisadas, roto = []) => ({ fetch: async req => {
  const id = new URL(req.url ?? req).pathname.match(/^\/data\/novenas\/([a-z-]+)\.json$/)?.[1];
  if (!id || !(id in revisadas)) return new Response('no', { status: 404 });
  if (roto.includes(id)) return new Response('{"id": roto', { headers: { 'Content-Type': 'application/json' } });
  const nombre = { 'por-una-intencion': 'Novena por una intención', 'san-jose': 'Novena a San José' }[id] || 'Novena de Navidad';
  return Response.json({ id, nombre, revisado: revisadas[id] });
} });
const REVISADAS = { navidad: true, 'por-una-intencion': true, 'san-jose': true };
const dia = (hoy, extra = {}) => ({ ...env, AVISOS_HORA: '23', NOVENAS_HOY: hoy, ASSETS: textos(REVISADAS), ...extra });
const pedir = (m, ruta, { metodo = 'GET', cuerpo, hoy = '2026-12-18', ...extra } = {}) =>
  llamar(ruta, { metodo, cookie: m.cookie, cuerpo, entorno: dia(hoy, extra) });
const lista = async (m, opciones) => (await pedir(m, '/api/novenas', opciones)).datos;
const navidad = async (m, opciones) => (await lista(m, opciones)).find(n => n.clave === 'navidad-2026');
const avisos = async m => (await env.DB.prepare('SELECT cuerpo, destino FROM avisos_pendientes WHERE usuario_id = ? ORDER BY id').bind(m.id).all()).results;
// Las pruebas comparten la base de datos: cada una empieza sin novenas (la de Navidad es la misma para todas).
beforeEach(async () => { await env.DB.prepare('DELETE FROM novenas').run(); });
const proponer = (m, extra = {}, opciones = {}) => pedir(m, '/api/novenas', { metodo: 'POST', ...opciones,
  cuerpo: { texto: 'Por mi padre, que lo operan', para: { todos: true }, anonima: false, empieza: '2026-12-19', ...extra } });

describe('la novena del calendario en familia', () => {
  it('sin sesión, 401', async () => {
    expect((await llamar('/api/novenas', { entorno: dia('2026-12-18') })).estado).toBe(401);
    expect((await llamar('/api/novenas/navidad-2026/unirme', { metodo: 'POST', entorno: dia('2026-12-18') })).estado).toBe(401);
  });

  it('aparece con su día y nadie unido; nunca dice quién falta', async () => {
    const a = await miembro('nv-a1', 'Ana');
    const n = await navidad(a);
    expect(n).toEqual({ clave: 'navidad-2026', tipo: 'calendario', textos: 'navidad', nombre: 'Novena de Navidad',
      desde: '2026-12-16', hasta: '2026-12-24', dia: 3, terminada: false, personas: 0, unido: false, mia: false, autor: null, intenciones: [] });
  });

  it('la víspera es el día 0; el día 25 ya no está en marcha', async () => {
    const a = await miembro('nv-a2');
    expect((await navidad(a, { hoy: '2026-12-15' })).dia).toBe(0);
    expect(await navidad(a, { hoy: '2026-12-14' })).toBeUndefined();
    expect(await navidad(a, { hoy: '2026-12-25' })).toBeUndefined();   // nadie se unió: no hay nada que recordar
  });

  it('sin revisar, con el fichero dañado o sin textos no aparece y no se puede unir nadie', async () => {
    const a = await miembro('nv-a3');
    for (const ASSETS of [textos({ navidad: false }), textos({ navidad: true }, ['navidad']), textos({}), undefined]) {
      const r = await pedir(a, '/api/novenas', { ASSETS });
      expect(r.estado).toBe(200);
      expect(r.datos).toEqual([]);
      expect((await pedir(a, '/api/novenas/navidad-2026/unirme', { metodo: 'POST', ASSETS })).estado).toBe(404);
    }
  });

  it('unirse dos veces cuenta una; los demás ven «la rezan 2»', async () => {
    const a = await miembro('nv-a4', 'Ana'), b = await miembro('nv-b4', 'Bea');
    const r = await pedir(a, '/api/novenas/navidad-2026/unirme', { metodo: 'POST' });
    expect(r.estado).toBe(200);
    expect(r.datos).toMatchObject({ clave: 'navidad-2026', personas: 1, unido: true });
    await pedir(a, '/api/novenas/navidad-2026/unirme', { metodo: 'POST' });
    await pedir(b, '/api/novenas/navidad-2026/unirme', { metodo: 'POST' });
    expect(await navidad(a)).toMatchObject({ personas: 2, unido: true });
    expect(await navidad(await miembro('nv-c4'))).toMatchObject({ personas: 2, unido: false });
  });

  it('se puede unir la víspera y cualquier día de la novena, pero no a una que no existe o ya terminó', async () => {
    const a = await miembro('nv-a5');
    expect((await pedir(a, '/api/novenas/navidad-2026/unirme', { metodo: 'POST', hoy: '2026-12-15' })).estado).toBe(200);
    expect((await pedir(a, '/api/novenas/navidad-2026/unirme', { metodo: 'POST', hoy: '2026-12-24' })).estado).toBe(200);
    expect((await pedir(a, '/api/novenas/navidad-2026/unirme', { metodo: 'POST', hoy: '2026-12-26' })).estado).toBe(409);
    expect((await pedir(a, '/api/novenas/carmen-2026/unirme', { metodo: 'POST' })).estado).toBe(404);
    expect((await pedir(a, '/api/novenas/nada/unirme', { metodo: 'POST' })).estado).toBe(404);
  });

  it('cada uno pone, cambia o retira su intención; «sin mi nombre» no lo delata; va cifrada', async () => {
    const a = await miembro('nv-a6', 'Ana'), b = await miembro('nv-b6', 'Bea');
    const r = await pedir(a, '/api/novenas/navidad-2026/intencion', { metodo: 'PUT', cuerpo: { texto: 'Por la paz en casa', anonima: false } });
    expect(r.estado).toBe(200);
    expect(r.datos).toMatchObject({ unido: true, personas: 1, intenciones: [{ texto: 'Por la paz en casa', autor: 'Ana', mia: true }] });
    await pedir(b, '/api/novenas/navidad-2026/intencion', { metodo: 'PUT', cuerpo: { texto: 'Por un trabajo', anonima: true } });
    expect((await navidad(a)).intenciones).toEqual([
      { texto: 'Por la paz en casa', autor: 'Ana', mia: true }, { texto: 'Por un trabajo', autor: null, mia: false }]);
    expect((await navidad(b)).intenciones[1]).toEqual({ texto: 'Por un trabajo', autor: null, mia: true });
    const guardado = await env.DB.prepare('SELECT intencion FROM novena_miembros WHERE usuario_id = ?').bind(a.id).first();
    // Con espacio: el cifrado son letras al azar, y «paz» sola salió una vez por casualidad (28 dic 2026)
    expect(guardado.intencion).toMatch(/^v2\./); expect(guardado.intencion).not.toContain('paz en casa');
    await pedir(a, '/api/novenas/navidad-2026/intencion', { metodo: 'PUT', cuerpo: { texto: 'Por la paz en casa y en el trabajo' } });
    expect((await navidad(b)).intenciones[0].texto).toBe('Por la paz en casa y en el trabajo');
    expect((await pedir(a, '/api/novenas/navidad-2026/intencion', { metodo: 'DELETE' })).datos).toMatchObject({ unido: true, personas: 2 });
    expect((await navidad(b)).intenciones).toEqual([{ texto: 'Por un trabajo', autor: null, mia: true }]);
    for (const cuerpo of [{ texto: '' }, { texto: 'x'.repeat(281) }, { texto: 'Bien', anonima: 'sí' }])
      expect((await pedir(a, '/api/novenas/navidad-2026/intencion', { metodo: 'PUT', cuerpo })).estado).toBe(400);
  });

  it('al darse de baja desaparece lo suyo', async () => {
    const a = await miembro('nv-a7'), b = await miembro('nv-b7');
    await pedir(a, '/api/novenas/navidad-2026/intencion', { metodo: 'PUT', cuerpo: { texto: 'Por mis hijos' } });
    await pedir(b, '/api/novenas/navidad-2026/unirme', { metodo: 'POST' });
    expect((await pedir(a, '/api/yo', { metodo: 'DELETE' })).estado).toBe(204);
    expect(await navidad(b)).toMatchObject({ personas: 1, intenciones: [] });
  });

  it('terminada, se recuerda la semana siguiente y en la memoria de quien la rezó', async () => {
    const a = await miembro('nv-a8'), b = await miembro('nv-b8');
    await pedir(a, '/api/novenas/navidad-2026/unirme', { metodo: 'POST' });
    expect(await navidad(b, { hoy: '2026-12-27' })).toMatchObject({ dia: null, terminada: true, personas: 1 });
    expect(await navidad(b, { hoy: '2027-01-02' })).toBeUndefined();
    expect((await lista(a, { hoy: '2027-03-01' })).length).toBe(0);
    expect((await pedir(a, '/api/novenas?terminadas=1', { hoy: '2027-03-01' })).datos.map(n => n.clave)).toEqual(['navidad-2026']);
    expect((await pedir(b, '/api/novenas?terminadas=1', { hoy: '2027-03-01' })).datos).toEqual([]);
  });
});

describe('la novena por una intención', () => {
  it('se propone por una petición, quien la propone queda unido y avisa a los invitados', async () => {
    const a = await miembro('ni-a1', 'Ana'), b = await miembro('ni-b1', 'Bea'), c = await miembro('ni-c1');
    const r = await proponer(a, { para: { personas: [b.id] } });
    expect(r.estado).toBe(201);
    expect(r.datos).toEqual({ clave: expect.stringMatching(/^int-\d+$/), peticion_id: expect.any(Number) });
    expect((await env.DB.prepare('SELECT SUM(novenas) AS n FROM resumen_dia').first()).n).toBeGreaterThan(0);   // el panel la cuenta aparte
    const { clave } = r.datos;
    const vb = (await lista(b)).find(n => n.clave === clave);
    expect(vb).toEqual({ clave, tipo: 'intencion', textos: 'por-una-intencion', nombre: 'Novena por una intención', desde: '2026-12-19',
      hasta: '2026-12-27', dia: 0, terminada: false, personas: 1, unido: false, mia: false, autor: 'Ana',
      intenciones: [{ texto: 'Por mi padre, que lo operan', autor: 'Ana', mia: false }] });
    expect((await lista(a)).find(n => n.clave === clave)).toMatchObject({ unido: true, mia: true, intenciones: [{ mia: true }] });
    expect((await lista(c)).find(n => n.clave === clave)).toBeUndefined();
    expect((await pedir(c, `/api/novenas/${clave}/unirme`, { metodo: 'POST' })).estado).toBe(404);
    expect(await avisos(b)).toEqual([{ cuerpo: 'Ana te invita a una novena 🙏', destino: `novena:${clave}` }]);
    expect(await avisos(c)).toEqual([]);
    expect(await avisos(a)).toEqual([]);
  });

  it('se elige a quién se reza: San José; la invitación lo dice, sin el texto', async () => {
    const a = await miembro('ni-a9', 'Ana'), b = await miembro('ni-b9', 'Bea');
    const { clave } = (await proponer(a, { para: { personas: [b.id] }, textos: 'san-jose' })).datos;
    expect((await lista(b)).find(n => n.clave === clave)).toMatchObject({ textos: 'san-jose', nombre: 'Novena a San José' });
    expect(await avisos(b)).toEqual([{ cuerpo: 'Ana te invita a una novena a San José 🙏', destino: `novena:${clave}` }]);
  });

  it('solo las novenas que sirven para cualquier fecha, y con sus textos revisados', async () => {
    const a = await miembro('ni-a10', 'Ana');
    for (const textos of ['navidad', 'espiritu-santo', 'asuncion', 'otra', 5])
      expect((await proponer(a, { textos })).estado).toBe(400);
    expect((await proponer(a, { textos: 'carmen' })).estado).toBe(409);   // sin textos revisados (aquí, sin fichero)
  });

  it('a toda la familia y «sin mi nombre»: nadie sabe quién la propone', async () => {
    const a = await miembro('ni-a2', 'Ana'), b = await miembro('ni-b2', 'Bea');
    const { clave } = (await proponer(a, { anonima: true })).datos;
    const vb = (await lista(b)).find(n => n.clave === clave);
    expect(vb).toMatchObject({ autor: null, intenciones: [{ texto: 'Por mi padre, que lo operan', autor: null, mia: false }] });
    expect(JSON.stringify(vb)).not.toContain('Ana');
    expect(await avisos(b)).toEqual([{ cuerpo: 'Alguien de la familia invita a una novena 🙏', destino: `novena:${clave}` }]);
  });

  it('empieza hoy o en los próximos 30 días; nada más', async () => {
    const a = await miembro('ni-a3');
    for (const empieza of ['2026-12-17', '2027-01-18', '19-12-2026', '2026-02-30', null])
      expect((await proponer(a, { empieza })).estado).toBe(400);
    const hoy = (await proponer(a, { empieza: '2026-12-18' })).datos.clave;
    expect((await lista(a)).find(n => n.clave === hoy)).toMatchObject({ dia: 1, hasta: '2026-12-26' });
  });

  it('sin los textos revisados no se puede proponer', async () => {
    const a = await miembro('ni-a4');
    expect((await proponer(a, {}, { ASSETS: textos({ navidad: true, 'por-una-intencion': false }) })).estado).toBe(409);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM peticiones WHERE autor_id = ?').bind(a.id).first()).n).toBe(0);
  });

  it('como mucho dos a la vez por persona', async () => {
    const a = await miembro('ni-a5');
    expect((await proponer(a)).estado).toBe(201);
    expect((await proponer(a)).estado).toBe(201);
    expect((await proponer(a)).estado).toBe(429);
  });

  it('al retirar la petición desaparece la novena, y su aviso de la mañana también', async () => {
    const a = await miembro('ni-a6'), b = await miembro('ni-b6');
    const { clave, peticion_id } = (await proponer(a, { para: { personas: [b.id] } })).datos;
    expect(await avisos(b)).toHaveLength(1);
    expect((await pedir(a, `/api/peticiones/${peticion_id}`, { metodo: 'DELETE' })).estado).toBe(204);
    expect((await lista(b)).find(n => n.clave === clave)).toBeUndefined();
    expect((await pedir(b, `/api/novenas/${clave}/unirme`, { metodo: 'POST' })).estado).toBe(404);
    expect(await avisos(b)).toEqual([]);
  });

  it('quien la propone no pone otra intención aparte: la suya es la de la petición', async () => {
    const a = await miembro('ni-a7');
    const { clave } = (await proponer(a)).datos;
    expect((await pedir(a, `/api/novenas/${clave}/intencion`, { metodo: 'PUT', cuerpo: { texto: 'Otra' } })).estado).toBe(400);
  });
});

describe('el aviso de la víspera', () => {
  const hora = (hoy, h, extra = {}) => avisarVisperas(dia(hoy, { NOVENAS_HORA: String(h), ...extra }));
  const CUERPO = 'Mañana empieza la novena de Navidad. ¿La rezamos juntos? 🙏';

  it('a las 17 no avisa; a las 18 sí, una sola vez; a las 19 no lo repite', async () => {
    const a = await miembro('nva-a1'), b = await miembro('nva-b1');
    await env.DB.prepare("UPDATE usuarios SET avisos = 'mio' WHERE id = ?").bind(b.id).run();
    await hora('2026-12-15', 17);
    expect(await avisos(a)).toEqual([]);
    await hora('2026-12-15', 18);
    await hora('2026-12-15', 18);
    await hora('2026-12-15', 19);
    expect(await avisos(a)).toEqual([{ cuerpo: CUERPO, destino: 'novena:navidad-2026' }]);
    expect(await avisos(b)).toEqual([]);   // eligió «Solo lo que me piden a mí»
  });

  it('otro día a las 18 no avisa, y sin textos revisados tampoco', async () => {
    const a = await miembro('nva-a2');
    await hora('2026-12-16', 18);
    await hora('2026-12-15', 18, { ASSETS: textos({ navidad: false }) });
    expect(await avisos(a)).toEqual([]);
  });
});

describe('ofrecer una novena por la petición de otro (A44)', () => {
  it('se dice quién la ofrece, la ven los mismos y una petición no tiene dos', async () => {
    const a = await miembro('on-a1', 'Ana'), b = await miembro('on-b1', 'Bea'), c = await miembro('on-c1', 'Carlos'), x = await miembro('on-x1', 'Ximena');
    const p = (await pedir(a, '/api/peticiones', { metodo: 'POST', cuerpo: { estado: 'pide', texto: 'Por mi padre', para: { personas: [b.id, c.id] }, anonima: false } })).datos.id;
    await env.DB.prepare('DELETE FROM avisos_pendientes').run();
    const ofrecer = m => pedir(m, '/api/novenas', { metodo: 'POST', cuerpo: { peticion: p, textos: 'san-jose', empieza: '2026-12-18' } });
    expect((await ofrecer(x)).estado).toBe(404);
    const r = await ofrecer(b);
    expect(r).toMatchObject({ estado: 201, datos: { clave: expect.stringMatching(/^int-\d{9}$/), peticion_id: p } }); const { clave } = r.datos;
    expect((await avisos(a)).map(x => x.cuerpo)).toEqual(['Bea ofrece una novena por lo que pides 🙏']); expect((await avisos(c)).map(x => x.cuerpo)).toEqual(['Bea te invita a una novena a San José 🙏']); expect(await avisos(b)).toEqual([]);
    const de = async m => (await lista(m)).find(n => n.clave === clave);
    expect(await de(b)).toMatchObject({ mia: true, propia: false, de_otro: true, ofrece: 'Bea', autor: 'Ana', personas: 1 });
    expect(await de(a)).toMatchObject({ mia: false, propia: true, ofrece: 'Bea' }); expect(await de(x)).toBeUndefined();
    expect(await ofrecer(c)).toMatchObject({ estado: 409, datos: { error: 'ya-hay', clave: clave } });
    expect((await pedir(c, `/api/peticiones/${p}`)).datos).toMatchObject({ novena: clave, rosario_id: null });
  });

  it('quien pidió para toda la familia lo sabe también con «Solo lo que me piden a mí»', async () => {
    const a = await miembro('on-a2', 'Ana'), b = await miembro('on-b2', 'Bea');
    const p = (await pedir(a, '/api/peticiones', { metodo: 'POST', cuerpo: { estado: 'pide', texto: 'Por mi padre', para: { todos: true }, anonima: false } })).datos.id;
    await env.DB.prepare("UPDATE usuarios SET avisos = 'mio' WHERE id = ?").bind(a.id).run();
    await env.DB.prepare('DELETE FROM avisos_pendientes').run();
    const { clave } = (await pedir(b, '/api/novenas', { metodo: 'POST', cuerpo: { peticion: p, textos: 'san-jose', empieza: '2026-12-18' } })).datos;
    expect(await avisos(a)).toEqual([{ cuerpo: 'Bea ofrece una novena por lo que pides 🙏', destino: `novena:${clave}` }]);
  });
});
