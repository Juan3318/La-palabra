import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { entrar, llamar } from './ayuda.js';

async function miembro(sub, nombre = sub) {
  const r = await entrar({ sub, given_name: nombre });
  await env.DB.prepare("UPDATE usuarios SET estado = 'aprobado', nombre = ? WHERE google_sub = ?").bind(nombre, sub).run();
  const { id } = await env.DB.prepare('SELECT id FROM usuarios WHERE google_sub = ?').bind(sub).first();
  return { ...r, id };
}
const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });

describe('mis grupos', () => {
  it('crear, listar, renombrar, cambiar miembros y borrar', async () => {
    const a = await miembro('g-gr-a', 'Ana'), b = await miembro('g-gr-b', 'Bea'), c = await miembro('g-gr-c', 'Carla');
    const r = await pedir('/api/grupos', a.cookie, 'POST', { nombre: '  Hermanos ', miembros: [b.id, c.id] });
    expect(r.estado).toBe(201);
    let lista = (await pedir('/api/grupos', a.cookie)).datos;
    expect(lista).toEqual([{ id: r.datos.id, nombre: 'Hermanos', miembros: [b.id, c.id].sort((x, y) => x - y) }]);
    expect((await pedir(`/api/grupos/${r.datos.id}`, a.cookie, 'PATCH', { nombre: 'Primas', miembros: [c.id] })).estado).toBe(200);
    lista = (await pedir('/api/grupos', a.cookie)).datos;
    expect(lista).toEqual([{ id: r.datos.id, nombre: 'Primas', miembros: [c.id] }]);
    expect((await pedir(`/api/grupos/${r.datos.id}`, a.cookie, 'DELETE')).estado).toBe(204);
    expect((await pedir('/api/grupos', a.cookie)).datos).toEqual([]);
  });

  it('nadie más ve, cambia ni borra mis grupos', async () => {
    const a = await miembro('g-gr-d'), b = await miembro('g-gr-e');
    const { datos } = await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'Míos', miembros: [b.id] });
    expect((await pedir('/api/grupos', b.cookie)).datos).toEqual([]);
    expect((await pedir(`/api/grupos/${datos.id}`, b.cookie, 'PATCH', { nombre: 'X', miembros: [a.id] })).estado).toBe(404);
    expect((await pedir(`/api/grupos/${datos.id}`, b.cookie, 'DELETE')).estado).toBe(404);
    expect((await pedir('/api/grupos', a.cookie)).datos[0].nombre).toBe('Míos');
  });

  it('miembros y nombre deben valer', async () => {
    const a = await miembro('g-gr-f'), b = await miembro('g-gr-g');
    await entrar({ sub: 'g-gr-pend' });
    const pend = (await env.DB.prepare("SELECT id FROM usuarios WHERE google_sub = 'g-gr-pend'").first()).id;
    for (const miembros of [[], [pend], [999999], [a.id], 'x', [b.id, b.id].slice(0, 0)])
      expect(await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'G', miembros })).toMatchObject({ estado: 400, datos: { error: 'miembros' } });
    for (const nombre of ['', '   ', 'x'.repeat(41), 7])
      expect(await pedir('/api/grupos', a.cookie, 'POST', { nombre, miembros: [b.id] })).toMatchObject({ estado: 400, datos: { error: 'nombre' } });
    expect((await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'Dos veces', miembros: [b.id, b.id] })).estado).toBe(201);
    expect((await pedir('/api/grupos', a.cookie)).datos.find(g => g.nombre === 'Dos veces').miembros).toEqual([b.id]);
  });

  it('quien se da de baja sale de mis grupos', async () => {
    const a = await miembro('g-gr-h'), b = await miembro('g-gr-i'), c = await miembro('g-gr-j');
    await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'Todos', miembros: [b.id, c.id] });
    expect((await pedir('/api/yo', b.cookie, 'DELETE')).estado).toBe(204);
    expect((await pedir('/api/grupos', a.cookie)).datos[0].miembros).toEqual([c.id]);
  });

  it('sin sesión o pendiente no hay grupos', async () => {
    expect((await llamar('/api/grupos')).estado).toBe(401);
    const p = await entrar({ sub: 'g-gr-p2' });
    expect((await pedir('/api/grupos', p.cookie)).estado).toBe(403);
  });
});
