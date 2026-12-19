// Fase 2, parte 1: «Contar cómo va» (novedades) y reacciones.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';
import { hoyMadrid } from '../../worker/peticiones.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
const publicar = (m, para, extra = {}) => pedir('/api/peticiones', m.cookie, 'POST', { estado: 'pide', texto: 'Por mi padre', anonima: false, para, ...extra }).then(r => r.datos.id);
const contar = (m, id, texto) => pedir(`/api/peticiones/${id}/novedades`, m.cookie, 'POST', { texto });
const total = campo => env.DB.prepare(`SELECT ${campo} AS n FROM resumen_dia WHERE dia = ?`).bind(hoyMadrid()).first().then(r => (r ? r.n : 0));

describe('contar cómo va', () => {
  it('solo el autor cuenta cómo va y lo ven quienes ven la petición', async () => {
    const a = await miembro('nv-a1', 'Ana'), b = await miembro('nv-b1', 'Bea'), c = await miembro('nv-c1', 'Carlos');
    const id = await publicar(a, { personas: [b.id] });
    const r = await contar(a, id, 'Ya está en planta');
    expect(r.estado).toBe(201);
    expect(r.datos.id).toEqual(expect.any(Number));
    const d = (await pedir(`/api/peticiones/${id}`, b.cookie)).datos;
    expect(d.novedades).toHaveLength(1);
    expect(d.novedades[0]).toMatchObject({ texto: 'Ya está en planta', mi_reaccion: null });
    expect(d.novedades[0]).not.toHaveProperty('reacciones');
    expect((await pedir(`/api/peticiones/${id}`, c.cookie)).estado).toBe(404);
    expect((await contar(c, id, 'Hola')).estado).toBe(404);
    expect((await contar(b, id, 'Hola')).estado).toBe(404);
  });

  it('se guarda cifrada y atada a su novedad', async () => {
    const a = await miembro('nv-a2', 'Ana'), b = await miembro('nv-b2');
    const id = await publicar(a, { todos: true });
    const n1 = (await contar(a, id, 'Ya está en planta')).datos.id;
    const n2 = (await contar(a, id, 'Mañana le dan el alta')).datos.id;
    const fila = await env.DB.prepare('SELECT texto FROM novedades WHERE id = ?').bind(n1).first();
    expect(fila.texto).toMatch(/^v2\./);
    expect(fila.texto).not.toContain('planta');
    await env.DB.prepare('UPDATE novedades SET texto = ? WHERE id = ?').bind(fila.texto, n2).run();
    const r = await pedir(`/api/peticiones/${id}`, b.cookie);
    expect(r.estado).toBe(200);
    expect(r.datos.novedades.map(n => n.id)).toEqual([n1]);
  });

  it('van de la más reciente a la más antigua y la petición lleva novedad_en', async () => {
    const a = await miembro('nv-a3', 'Ana'), b = await miembro('nv-b3');
    const id = await publicar(a, { todos: true });
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos.novedad_en).toBeNull();
    await contar(a, id, 'Primera'); await contar(a, id, 'Segunda');
    const d = (await pedir(`/api/peticiones/${id}`, b.cookie)).datos;
    expect(d.novedades.map(n => n.texto)).toEqual(['Segunda', 'Primera']);
    expect(d.novedad_en).toBe(d.novedades[0].creada_en);
    const enLista = (await pedir('/api/peticiones', b.cookie)).datos.find(p => p.id === id);
    expect(enLista.novedad_en).toBe(d.novedad_en);
  });

  it('en una acción de gracias no se cuentan novedades', async () => {
    const a = await miembro('nv-a4', 'Ana');
    const id = await publicar(a, { todos: true });
    await pedir(`/api/peticiones/${id}/gracias`, a.cookie, 'POST', {});
    const r = await contar(a, id, 'Algo');
    expect(r.estado).toBe(400);
    expect(r.datos.error).toBe('gracias');
  });

  it('texto vacío o largo no vale, y hay un tope de 10 al día', async () => {
    const a = await miembro('nv-a5', 'Ana');
    const id = await publicar(a, { todos: true });
    expect((await contar(a, id, '   ')).datos.error).toBe('texto');
    expect((await contar(a, id, 'x'.repeat(281))).datos.error).toBe('texto');
    for (let i = 0; i < 10; i++) expect((await contar(a, id, `N${i}`)).estado).toBe(201);
    const r = await contar(a, id, 'Una más');
    expect(r.estado).toBe(429);
    expect(r.datos.error).toBe('muchas');
  });

  it('retirar la petición borra sus novedades', async () => {
    const a = await miembro('nv-a6', 'Ana');
    const id = await publicar(a, { todos: true });
    await contar(a, id, 'Algo');
    expect((await pedir(`/api/peticiones/${id}`, a.cookie, 'DELETE')).estado).toBe(204);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM novedades WHERE peticion_id = ?').bind(id).first()).n).toBe(0);
  });

  it('el panel cuenta las novedades', async () => {
    const a = await miembro('nv-a7', 'Ana');
    const id = await publicar(a, { todos: true });
    const antes = await total('novedades');
    await contar(a, id, 'Algo');
    expect(await total('novedades')).toBe(antes + 1);
  });
});

const reaccionar = (m, objeto, r) => pedir('/api/reacciones', m.cookie, 'PUT', { ...objeto, r });
const filas = novedad => env.DB.prepare('SELECT r FROM reacciones WHERE novedad_id = ?').bind(novedad).all().then(x => x.results.map(f => f.r));

describe('reacciones', () => {
  it('reaccionar, cambiar y quitar: una sola fila por persona', async () => {
    const a = await miembro('rx-a1', 'Ana'), b = await miembro('rx-b1', 'Bea');
    const id = await publicar(a, { todos: true });
    const n = (await contar(a, id, 'Ya está en planta')).datos.id;
    expect(await reaccionar(b, { novedad: n }, 'rezo')).toMatchObject({ estado: 200, datos: { r: 'rezo' } });
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos.novedades[0].mi_reaccion).toBe('rezo');
    await reaccionar(b, { novedad: n }, 'acompano');
    expect(await filas(n)).toEqual(['acompano']);
    expect(await reaccionar(b, { novedad: n }, null)).toMatchObject({ estado: 200, datos: { r: null } });
    expect(await filas(n)).toEqual([]);
  });

  it('el autor ve quién; los demás no ven recuentos', async () => {
    const a = await miembro('rx-a2', 'Ana'), b = await miembro('rx-b2', 'Bea'), c = await miembro('rx-c2', 'Carlos');
    const id = await publicar(a, { todos: true });
    const n = (await contar(a, id, 'Algo')).datos.id;
    await reaccionar(b, { novedad: n }, 'acompano');
    expect((await pedir(`/api/peticiones/${id}`, a.cookie)).datos.novedades[0].reacciones).toEqual([{ nombre: 'Bea', r: 'acompano', cuando: expect.any(String) }]);
    const deC = (await pedir(`/api/peticiones/${id}`, c.cookie)).datos.novedades[0];
    expect(deC).not.toHaveProperty('reacciones');
    expect(deC.mi_reaccion).toBeNull();
  });

  it('no se reacciona a lo propio ni a lo que no se ve', async () => {
    const a = await miembro('rx-a3', 'Ana'), b = await miembro('rx-b3'), c = await miembro('rx-c3');
    const id = await publicar(a, { personas: [b.id] });
    const n = (await contar(a, id, 'Algo')).datos.id;
    expect((await reaccionar(a, { novedad: n }, 'rezo')).estado).toBe(404);
    expect((await reaccionar(c, { novedad: n }, 'rezo')).estado).toBe(404);
    expect((await reaccionar(c, { novedad: 999999 }, 'rezo')).estado).toBe(404);
  });

  it('en una acción de gracias sí; en una petición que aún pide, no', async () => {
    const a = await miembro('rx-a4', 'Ana'), b = await miembro('rx-b4', 'Bea');
    const id = await publicar(a, { todos: true });
    expect((await reaccionar(b, { gracias: id }, 'gracias')).estado).toBe(404);
    await pedir(`/api/peticiones/${id}/gracias`, a.cookie, 'POST', {});
    expect((await reaccionar(b, { gracias: id }, 'gracias')).estado).toBe(200);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos.mi_reaccion).toBe('gracias');
    expect((await pedir(`/api/peticiones/${id}`, a.cookie)).datos.reacciones).toEqual([{ nombre: 'Bea', r: 'gracias', cuando: expect.any(String) }]);
  });

  it('una reacción desconocida o un objeto mal formado no vale', async () => {
    const a = await miembro('rx-a5', 'Ana'), b = await miembro('rx-b5');
    const id = await publicar(a, { todos: true });
    const n = (await contar(a, id, 'Algo')).datos.id;
    expect((await reaccionar(b, { novedad: n }, 'risa')).datos.error).toBe('r');
    expect((await pedir('/api/reacciones', b.cookie, 'PUT', { novedad: n, gracias: id, r: 'rezo' })).estado).toBe(400);
    expect((await pedir('/api/reacciones', b.cookie, 'PUT', { r: 'rezo' })).estado).toBe(400);
  });

  it('el panel solo cuenta al crear, no al cambiar', async () => {
    const a = await miembro('rx-a6', 'Ana'), b = await miembro('rx-b6');
    const id = await publicar(a, { todos: true });
    const n = (await contar(a, id, 'Algo')).datos.id;
    const antes = await total('reacciones');
    await reaccionar(b, { novedad: n }, 'rezo');
    await reaccionar(b, { novedad: n }, 'acompano');
    expect(await total('reacciones')).toBe(antes + 1);
  });

  it('darse de baja borra mis reacciones', async () => {
    const a = await miembro('rx-a7', 'Ana'), b = await miembro('rx-b7');
    const id = await publicar(a, { todos: true });
    const n = (await contar(a, id, 'Algo')).datos.id;
    await reaccionar(b, { novedad: n }, 'rezo');
    expect((await pedir('/api/yo', b.cookie, 'DELETE')).estado).toBe(204);
    expect(await filas(n)).toEqual([]);
  });
});

describe('revisión final', () => {
  it('una novedad a medio escribir (sin texto cifrado) no aparece en la lista ni en «Para ti»', async () => {
    const a = await miembro('rv-a1', 'Ana'), b = await miembro('rv-b1');
    const id = await publicar(a, { todos: true });
    await env.DB.prepare("INSERT INTO novedades (peticion_id, texto, creada_en) VALUES (?, '', ?)").bind(id, new Date().toISOString()).run();
    expect((await pedir('/api/peticiones', b.cookie)).datos.find(p => p.id === id).novedad_en).toBeNull();
    expect((await pedir('/api/para-ti', b.cookie)).datos.items.filter(i => i.tipo === 'novedad' && i.peticion_id === id)).toEqual([]);
  });
});

describe('captura de Juan (18 dic): cambiar lo contado y no cambiar una acción de gracias', () => {
  const cambiarNov = (m, id, texto) => pedir(`/api/novedades/${id}`, m.cookie, 'PATCH', { texto });

  it('el autor cambia el texto de lo que contó, también ya dadas las gracias, sin aviso nuevo', async () => {
    const a = await miembro('nv-ed1', 'Ana'), b = await miembro('nv-ed2', 'Bea');
    const id = await publicar(a, { personas: [b.id] });
    const n = (await contar(a, id, 'Copoto esta bein')).datos.id;
    await pedir(`/api/peticiones/${id}/gracias`, a.cookie, 'POST', {});
    const r = await cambiarNov(a, n, 'Copito está bien');
    expect(r.estado).toBe(200);
    const d = (await pedir(`/api/peticiones/${id}`, b.cookie)).datos;
    expect(d.novedades.map(x => x.texto)).toEqual(['Copito está bien']);
    const fila = await env.DB.prepare('SELECT texto FROM novedades WHERE id = ?').bind(n).first();
    expect(fila.texto).toMatch(/^v2\./); expect(fila.texto).not.toContain('Copito');
  });

  it('nadie más puede cambiarlo, y no vale vacío', async () => {
    const a = await miembro('nv-ed3', 'Ana'), b = await miembro('nv-ed4', 'Bea'), c = await miembro('nv-ed5');
    const id = await publicar(a, { personas: [b.id] });
    const n = (await contar(a, id, 'Algo')).datos.id;
    expect((await cambiarNov(b, n, 'Otra cosa')).estado).toBe(404);
    expect((await cambiarNov(c, n, 'Otra cosa')).estado).toBe(404);
    expect((await cambiarNov(a, 999999, 'Otra cosa')).estado).toBe(404);
    expect((await cambiarNov(a, n, '   ')).estado).toBe(400);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos.novedades[0].texto).toBe('Algo');
  });

  it('una acción de gracias ya no cambia su texto', async () => {
    const a = await miembro('nv-ed6', 'Ana');
    const id = await publicar(a, { todos: true });
    await pedir(`/api/peticiones/${id}/gracias`, a.cookie, 'POST', {});
    const r = await pedir(`/api/peticiones/${id}`, a.cookie, 'PATCH', { texto: 'Otro texto' });
    expect(r.estado).toBe(400); expect(r.datos.error).toBe('gracias');
  });
});
