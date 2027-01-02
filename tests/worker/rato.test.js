// «Un rato por todos»: GET /api/rato y POST /api/rato/velas.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { entrar, llamar, miembro } from './ayuda.js';
import { hoyMadrid } from '../../worker/peticiones.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
const publicar = (m, extra = {}) => pedir('/api/peticiones', m.cookie, 'POST', { estado: 'pide', texto: 'Por mi padre', anonima: false, para: { todos: true }, ...extra }).then(r => r.datos.id);
const rato = async m => (await pedir('/api/rato', m.cookie)).datos.intenciones;
const porTodas = (m, ids) => pedir('/api/rato/velas', m.cookie, 'POST', { ids });
const espera = () => new Promise(r => setTimeout(r, 5));
const velasHoy = () => env.DB.prepare('SELECT velas AS n FROM resumen_dia WHERE dia = ?').bind(hoyMadrid()).first().then(r => (r ? r.n : 0));
const totalVelas = () => env.DB.prepare('SELECT COUNT(*) AS n FROM velas').first().then(r => r.n);

describe('Un rato por todos', () => {
  it('intenciones: primero las de otros (máx. 10, recientes primero), al final las mías; anónimas sin autor', async () => {
    const a = await miembro('ra-a1', 'Ana'), b = await miembro('ra-b1', 'Bea');
    const deB = [];
    for (let i = 0; i < 12; i++) { await espera(); deB.push(await publicar(b, { texto: `Por Bea ${i}`, anonima: i === 11 })); }
    await espera(); const mia = await publicar(a, { texto: 'Por mi trabajo' });
    const lista = await rato(a);
    const otras = lista.filter(x => !x.mia), mias = lista.filter(x => x.mia);
    expect(otras.length).toBe(10);
    expect(otras[0]).toEqual({ id: deB[11], texto: 'Por Bea 11', autor: null, mia: false, vela: false });
    expect(otras[1]).toMatchObject({ id: deB[10], autor: 'Bea' });
    expect(lista.at(-1)).toEqual({ id: mia, texto: 'Por mi trabajo', autor: 'Ana', mia: true });
    expect(lista.indexOf(mias[0])).toBe(otras.length);
  });

  it('no salen las de gracias ni las que no veo', async () => {
    const a = await miembro('ra-a2', 'Ana'), b = await miembro('ra-b2', 'Bea'), c = await miembro('ra-c2', 'Carla');
    const gracias = await publicar(b, { estado: 'gracias', texto: 'Gracias por todo' });
    const soloC = await publicar(b, { para: { personas: [c.id] } });
    const ids = (await rato(a)).map(x => x.id);
    expect(ids).not.toContain(gracias);
    expect(ids).not.toContain(soloC);
    expect((await rato(c)).map(x => x.id)).toContain(soloC);
  });

  it('vela por todas: enciende en las de otros que veo y en «pide», una por día, y avisa como una vela normal', async () => {
    const a = await miembro('ra-a3', 'Ana'), b = await miembro('ra-b3', 'Bea'), c = await miembro('ra-c3', 'Carla');
    const b1 = await publicar(b), b2 = await publicar(b), mia = await publicar(a);
    const gracias = await publicar(b, { estado: 'gracias', texto: 'Gracias' });
    const soloC = await publicar(b, { para: { personas: [c.id] } });
    const antes = await velasHoy();
    let r = await porTodas(a, [b1, b2, mia, gracias, soloC]);
    expect(r.estado).toBe(200);
    expect(r.datos).toEqual({ encendidas: 2 });
    r = await porTodas(a, [b1, b2, mia, gracias, soloC]);
    expect(r.datos).toEqual({ encendidas: 0 });
    expect(await velasHoy()).toBe(antes + 2);
    const det = (await pedir(`/api/peticiones/${b1}`, b.cookie)).datos;
    expect(det.velas).toBe(1);
    const sinVelas = await env.DB.prepare('SELECT COUNT(*) AS n FROM velas WHERE peticion_id IN (?, ?, ?)').bind(mia, gracias, soloC).first();
    expect(sinVelas.n).toBe(0);
  });

  it('vela por todas rechaza entradas raras sin encender nada', async () => {
    const a = await miembro('ra-a4', 'Ana'), b = await miembro('ra-b4', 'Bea');
    const b1 = await publicar(b);
    const antes = await totalVelas();
    for (const ids of ['x', [1.5], Array.from({ length: 21 }, (_, i) => i + 1), null, ['1']]) {
      const r = await porTodas(a, ids);
      expect(r.estado).toBe(400);
      expect(r.datos).toEqual({ error: 'ids' });
    }
    expect((await pedir('/api/rato/velas', a.cookie, 'POST', {})).estado).toBe(400);
    expect(await totalVelas()).toBe(antes);
    expect((await porTodas(a, [])).datos).toEqual({ encendidas: 0 });
    expect((await porTodas(a, [b1, b1])).datos).toEqual({ encendidas: 1 });
    expect((await porTodas(a, [999999])).datos).toEqual({ encendidas: 0 });
  });

  it('rezar el rato no deja rastro: GET /api/rato no cambia velas ni el resumen', async () => {
    const a = await miembro('ra-a5', 'Ana'), b = await miembro('ra-b5', 'Bea');
    await publicar(b);
    const resumen = await env.DB.prepare('SELECT * FROM resumen_dia WHERE dia = ?').bind(hoyMadrid()).first();
    const velas = await totalVelas();
    await rato(a); await rato(a);
    expect(await totalVelas()).toBe(velas);
    expect(await env.DB.prepare('SELECT * FROM resumen_dia WHERE dia = ?').bind(hoyMadrid()).first()).toEqual(resumen);
  });

  it('solo para miembros', async () => {
    expect((await llamar('/api/rato')).estado).toBe(401);
    expect((await llamar('/api/rato/velas', { metodo: 'POST', cuerpo: { ids: [] } })).estado).toBe(401);
    const { cookie } = await entrar({ sub: 'ra-pend' });
    expect((await pedir('/api/rato', cookie)).estado).toBe(403);
    expect((await pedir('/api/rato/velas', cookie, 'POST', { ids: [] })).estado).toBe(403);
  });
});

// RU-10 (23 dic): el Rosario rezado solo, ofrecido por lo que pide o agradece la familia.
describe('Rosario personal ofrecido por la familia', () => {
  const ofrecer = (m, cuerpo) => pedir('/api/rosario/ofrecido', m.cookie, 'POST', cuerpo);
  const reaccionDe = (m, id) => env.DB.prepare('SELECT r FROM reacciones WHERE peticion_id = ? AND usuario_id = ?').bind(id, m.id).first().then(f => f?.r || null);
  const velaDe = (m, id) => env.DB.prepare('SELECT COUNT(*) AS n FROM velas WHERE peticion_id = ? AND usuario_id = ? AND dia = ?').bind(id, m.id, hoyMadrid()).first().then(f => f.n);

  it('enciende la vela en lo elegido y pone «¡Gracias a Dios!» en las acciones de gracias', async () => {
    const a = await miembro('ro-a1', 'Ana'), b = await miembro('ro-b1', 'Bea');
    const p1 = await publicar(b, { texto: 'Por la operación' }), p2 = await publicar(b, { texto: 'Por el trabajo' });
    const g = await publicar(b, { estado: 'gracias', texto: 'Ya está en casa' });
    const r = await ofrecer(a, { pide: [p1], gracias: [g] });
    expect(r.estado).toBe(200);
    expect(r.datos).toEqual({ velas: 1, nuevas: 1, gracias: 1 });
    expect(await velaDe(a, p1)).toBe(1); expect(await velaDe(a, p2)).toBe(0);
    expect(await reaccionDe(a, g)).toBe('gracias');
  });

  it('«por todo lo que pide la familia»: todas las peticiones abiertas que veo, no las mías ni las de gracias', async () => {
    const a = await miembro('ro-a2', 'Ana'), b = await miembro('ro-b2', 'Bea'), c = await miembro('ro-c2', 'Carla');
    const p1 = await publicar(b), p2 = await publicar(b, { texto: 'Por la salud' });
    const soloC = await publicar(b, { para: { personas: [c.id] } }), mia = await publicar(a);
    const g = await publicar(b, { estado: 'gracias', texto: 'Gracias' });
    const r = await ofrecer(a, { todas: true });
    expect(r.datos.velas).toBeGreaterThanOrEqual(2);
    expect(await velaDe(a, p1)).toBe(1); expect(await velaDe(a, p2)).toBe(1);
    expect(await velaDe(a, soloC)).toBe(0); expect(await velaDe(a, mia)).toBe(0);
    expect(await reaccionDe(a, g)).toBeNull();
  });

  it('no cambia una reacción que ya tenía, ni vale para lo que no veo, ni lo mío', async () => {
    const a = await miembro('ro-a3', 'Ana'), b = await miembro('ro-b3', 'Bea'), c = await miembro('ro-c3', 'Carla');
    const g = await publicar(b, { estado: 'gracias', texto: 'Gracias' });
    await pedir('/api/reacciones', a.cookie, 'PUT', { gracias: g, r: 'acompano' });
    const ajena = await publicar(b, { para: { personas: [c.id] } }), mia = await publicar(a);
    const r = await ofrecer(a, { pide: [ajena, mia], gracias: [g] });
    expect(r.datos).toEqual({ velas: 0, nuevas: 0, gracias: 0 });
    expect(await reaccionDe(a, g)).toBe('acompano');
    expect(await velaDe(a, ajena)).toBe(0);
  });

  it('dos veces el mismo día no duplica nada; una vela ya encendida hoy cuenta como encendida', async () => {
    const a = await miembro('ro-a4', 'Ana'), b = await miembro('ro-b4', 'Bea');
    const p = await publicar(b);
    await pedir(`/api/peticiones/${p}/vela`, a.cookie, 'POST', {});
    const antes = await totalVelas();
    expect((await ofrecer(a, { pide: [p] })).datos).toEqual({ velas: 1, nuevas: 0, gracias: 0 });
    expect((await ofrecer(a, { pide: [p] })).datos).toEqual({ velas: 1, nuevas: 0, gracias: 0 });
    expect(await totalVelas()).toBe(antes);
  });

  it('rechaza lo que no vale y pide estar dentro', async () => {
    const a = await miembro('ro-a5', 'Ana');
    for (const c of [{}, { pide: 'x' }, { pide: [0] }, { gracias: [1.5] }, { todas: 'si' }, { pide: Array.from({ length: 101 }, (_, i) => i + 1) }])
      expect((await ofrecer(a, c)).estado).toBe(400);
    expect((await llamar('/api/rosario/ofrecido', { metodo: 'POST', cuerpo: { todas: true } })).estado).toBe(401);
  });
});
