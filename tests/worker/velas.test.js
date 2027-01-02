import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { entrar, llamar, miembro } from './ayuda.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
const publicar = (cookie, cuerpo) => pedir('/api/peticiones', cookie, 'POST', { estado: 'pide', anonima: false, para: { todos: true }, texto: 'Por algo', ...cuerpo });
const vela = (id, cookie) => pedir(`/api/peticiones/${id}/vela`, cookie, 'POST', {});

describe('velas', () => {
  it('un doble toque cuenta una vela', async () => {
    const a = await miembro('g-ve-a1'), b = await miembro('g-ve-a2');
    const { id } = (await publicar(a.cookie)).datos;
    expect(await vela(id, b.cookie)).toMatchObject({ estado: 200, datos: { velas: 1, vela_hoy: true } });
    expect((await vela(id, b.cookie)).datos.velas).toBe(1);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos).toMatchObject({ velas: 1, vela_hoy: true });
  });

  it('la misma persona otro día no enciende otra, y sigue contando una', async () => {
    const a = await miembro('g-ve-b1'), b = await miembro('g-ve-b2', 'Bea');
    const { id } = (await publicar(a.cookie)).datos;
    await env.DB.prepare("INSERT INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, '2000-01-01', '2000-01-01T10:00:00Z')").bind(id, b.id).run();
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos).toMatchObject({ vela_hoy: true, ya_cuento: true });   // una por persona (Juan, 2 ene 2027); vela-unica.test.js
    await vela(id, b.cookie);
    const d = (await pedir(`/api/peticiones/${id}`, a.cookie)).datos;
    expect(d.velas).toBe(1);
    expect(d.quienes.length).toBe(1);
    expect(d.quienes[0].nombre).toBe('Bea');
    expect(d.quienes[0].cuando).toBe('2000-01-01T10:00:00Z');
  });

  it('el autor ve quién; los demás no', async () => {
    const a = await miembro('g-ve-c1'), b = await miembro('g-ve-c2', 'Bruno'), c = await miembro('g-ve-c3');
    const { id } = (await publicar(a.cookie)).datos;
    await vela(id, b.cookie);
    expect((await pedir(`/api/peticiones/${id}`, a.cookie)).datos.quienes.map(q => q.nombre)).toEqual(['Bruno']);
    const ajena = (await pedir(`/api/peticiones/${id}`, c.cookie)).datos;
    expect(ajena.quienes).toBeUndefined();
    expect(JSON.stringify(ajena)).not.toContain('Bruno');
  });

  it('no en lo propio, ni en una acción de gracias, ni en lo que no se ve', async () => {
    const a = await miembro('g-ve-d1'), b = await miembro('g-ve-d2'), c = await miembro('g-ve-d3');
    const { id } = (await publicar(a.cookie, { para: { personas: [b.id] } })).datos;
    expect(await vela(id, a.cookie)).toMatchObject({ estado: 400, datos: { error: 'propia' } });
    expect((await vela(id, c.cookie)).estado).toBe(404);
    const g = (await publicar(a.cookie, { estado: 'gracias' })).datos.id;
    expect(await vela(g, b.cookie)).toMatchObject({ estado: 400, datos: { error: 'gracias' } });
  });
});

describe('bajas', () => {
  async function escenario(prefijo) {
    const a = await miembro(`${prefijo}-a`), b = await miembro(`${prefijo}-b`, 'Baja'), c = await miembro(`${prefijo}-c`);
    const deA = (await publicar(a.cookie)).datos.id;
    await vela(deA, b.cookie); await vela(deA, c.cookie);
    const deB = (await publicar(b.cookie, { texto: 'De B' })).datos.id;
    await pedir('/api/grupos', b.cookie, 'POST', { nombre: 'De B', miembros: [a.id] });
    await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'De A', miembros: [b.id, c.id] });
    return { a, b, c, deA, deB };
  }
  async function comprobar({ a, b, c, deA, deB }) {
    expect((await pedir(`/api/peticiones/${deA}`, a.cookie)).datos.velas).toBe(1);
    expect((await pedir(`/api/peticiones/${deB}`, c.cookie)).estado).toBe(404);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM grupos WHERE dueno_id = ?').bind(b.id).first()).n).toBe(0);
    expect((await pedir('/api/grupos', a.cookie)).datos.find(g => g.nombre === 'De A').miembros).toEqual([c.id]);
  }

  it('al darse de baja desaparece todo lo suyo', async () => {
    const e = await escenario('g-ba1');
    expect((await pedir('/api/yo', e.b.cookie, 'DELETE')).estado).toBe(204);
    await comprobar(e);
  });

  it('también cuando le da de baja el administrador', async () => {
    const e = await escenario('g-ba2');
    const adm = await entrar({ sub: 'g-ba-admin', email: 'admin@ejemplo.es', given_name: 'Juan' });
    expect((await pedir(`/api/admin/miembros/${e.b.id}`, adm.cookie, 'DELETE')).estado).toBe(204);
    await comprobar(e);
  });
});
