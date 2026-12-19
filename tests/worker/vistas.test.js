// Nueva entrada de La capilla, parte 1: lo visto por tarjeta y los números de cada tarjeta.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
const publicar = (m, extra = {}) => pedir('/api/peticiones', m.cookie, 'POST', { estado: 'pide', texto: 'Por mi padre', anonima: false, para: { todos: true }, ...extra }).then(r => r.datos.id);
const ficha = async (m, id) => (await pedir('/api/peticiones', m.cookie)).datos.find(p => p.id === id);
const abrir = (m, id) => pedir(`/api/peticiones/${id}/vista`, m.cookie, 'POST', {});
const vela = (m, id) => pedir(`/api/peticiones/${id}/vela`, m.cookie, 'POST', {});
const contar = (m, id, texto = 'Va mejor') => pedir(`/api/peticiones/${id}/novedades`, m.cookie, 'POST', { texto }).then(r => r.datos?.id);
const reaccionar = (m, objeto, r) => pedir('/api/reacciones', m.cookie, 'PUT', { ...objeto, r });
const espera = () => new Promise(r => setTimeout(r, 5));   // que cada paso tenga su propia hora

describe('lo visto por tarjeta', () => {
  it('en lo mío cuentan las velas y reacciones de otros desde que lo abrí; abrirlo lo deja a cero', async () => {
    const a = await miembro('vi-a1', 'Ana'), b = await miembro('vi-b1', 'Bea');
    const id = await publicar(a);
    await espera(); await vela(b, id);
    expect(await ficha(a, id)).toMatchObject({ nuevas: 1, nueva: false });
    await espera(); expect((await abrir(a, id)).estado).toBe(204);
    expect((await ficha(a, id)).nuevas).toBe(0);
    await espera(); const n = await contar(a, id);
    await espera(); await reaccionar(b, { novedad: n }, 'rezo');
    expect((await ficha(a, id)).nuevas).toBe(1);
    await espera(); await abrir(a, id);
    await espera(); await reaccionar(b, { novedad: n }, 'acompano');   // cambiar la reacción vuelve a contar
    expect((await ficha(a, id)).nuevas).toBe(1);
  });

  it('en lo de otro: «nueva» hasta abrirla; luego cuentan sus novedades y que pase a gracias si encendí vela', async () => {
    const a = await miembro('vi-a2', 'Ana'), b = await miembro('vi-b2', 'Bea'), c = await miembro('vi-c2', 'Carla');
    await espera(); const id = await publicar(b);
    expect(await ficha(a, id)).toMatchObject({ nueva: true, nuevas: 0 });
    await espera(); await abrir(a, id); await abrir(c, id);
    expect(await ficha(a, id)).toMatchObject({ nueva: false, nuevas: 0 });
    await espera(); await contar(b, id);
    expect((await ficha(a, id)).nuevas).toBe(1);
    await espera(); await abrir(a, id); await abrir(c, id);
    await vela(a, id);
    await espera(); await pedir(`/api/peticiones/${id}/gracias`, b.cookie, 'POST', { respuesta: '¡Ya está bien!' });
    expect(await ficha(a, id)).toMatchObject({ estado: 'gracias', nuevas: 1 });
    expect((await ficha(c, id)).nuevas).toBe(0);   // Carla no encendió vela: no se la avisa
  });

  it('nunca cuenta lo mío: mis velas, mis reacciones ni mis novedades', async () => {
    const a = await miembro('vi-a3', 'Ana'), b = await miembro('vi-b3', 'Bea');
    await espera(); const deB = await publicar(b);
    await abrir(a, deB);
    await espera(); await vela(a, deB);
    expect((await ficha(a, deB)).nuevas).toBe(0);
    const mia = await publicar(a);
    await espera(); await contar(a, mia);
    expect((await ficha(a, mia)).nuevas).toBe(0);
    const deB2 = await publicar(b);
    await espera(); await abrir(a, deB2);
    await pedir(`/api/peticiones/${deB2}/gracias`, b.cookie, 'POST', {});
    await espera(); await abrir(a, deB2);
    await espera(); await reaccionar(a, { gracias: deB2 }, 'gracias');
    expect((await ficha(a, deB2)).nuevas).toBe(0);
  });

  it('el detalle trae vista_en de antes de abrir, y mirar no marca nada', async () => {
    const a = await miembro('vi-a4', 'Ana'), b = await miembro('vi-b4', 'Bea');
    const id = await publicar(a);
    await espera(); await abrir(a, id);
    const marca = (await env.DB.prepare('SELECT vista_en FROM vistas WHERE usuario_id = ? AND peticion_id = ?').bind(a.id, id).first()).vista_en;
    await espera(); await vela(b, id);
    expect((await ficha(a, id)).nuevas).toBe(1);
    expect((await ficha(a, id)).nuevas).toBe(1);
    const d = (await pedir(`/api/peticiones/${id}`, a.cookie)).datos;
    expect(d.vista_en).toBe(marca);
    expect(d.quienes[0].cuando > d.vista_en).toBe(true);
    expect((await ficha(a, id)).nuevas).toBe(1);   // abrir el detalle no marca; solo POST /vista
  });

  it('las reacciones de mi detalle llevan su hora', async () => {
    const a = await miembro('vi-a5', 'Ana'), b = await miembro('vi-b5', 'Bea');
    const id = await publicar(a);
    const n = await contar(a, id);
    await reaccionar(b, { novedad: n }, 'rezo');
    const d = (await pedir(`/api/peticiones/${id}`, a.cookie)).datos;
    expect(d.novedades[0].reacciones[0]).toMatchObject({ nombre: 'Bea', r: 'rezo' });
    expect(typeof d.novedades[0].reacciones[0].cuando).toBe('string');
  });

  it('a quien entra nuevo no le salen como «Nueva» las peticiones de antes de su alta', async () => {
    const b = await miembro('vi-b6', 'Bea');
    const id = await publicar(b);
    await espera(); const d = await miembro('vi-d6', 'Dani');
    expect(await ficha(d, id)).toMatchObject({ nueva: false, nuevas: 0 });
  });

  it('POST /vista de una petición que no veo da 404 y no deja fila', async () => {
    const a = await miembro('vi-a7', 'Ana'), b = await miembro('vi-b7', 'Bea'), c = await miembro('vi-c7', 'Carla');
    const id = await publicar(b, { para: { personas: [c.id] } });
    expect((await abrir(a, id)).estado).toBe(404);
    expect(await env.DB.prepare('SELECT 1 FROM vistas WHERE usuario_id = ? AND peticion_id = ?').bind(a.id, id).first()).toBeNull();
  });

  it('al borrarse la persona o la petición, sus vistas se van con ella', async () => {
    const a = await miembro('vi-a8', 'Ana'), b = await miembro('vi-b8', 'Bea');
    const id1 = await publicar(b), id2 = await publicar(b);
    await abrir(a, id1); await abrir(a, id2);
    await pedir(`/api/peticiones/${id1}`, b.cookie, 'DELETE');
    const cuenta = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM vistas WHERE usuario_id = ?').bind(a.id).first()).n;
    expect(await cuenta()).toBe(1);
    await pedir('/api/yo', a.cookie, 'DELETE');
    expect(await cuenta()).toBe(0);
  });
});
