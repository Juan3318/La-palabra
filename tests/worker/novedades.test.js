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
