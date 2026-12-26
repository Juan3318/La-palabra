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

describe('desde cuándo cuenta lo nuevo (revisión final)', () => {
  const pedirV = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
  const pub = (m, extra = {}) => pedirV('/api/peticiones', m.cookie, 'POST', { estado: 'pide', texto: 'Por mi padre', anonima: false, para: { todos: true }, ...extra }).then(r => r.datos.id);
  const tarjeta = async (m, id) => (await pedirV('/api/peticiones', m.cookie)).datos.find(p => p.id === id);
  const pausa = () => new Promise(r => setTimeout(r, 5));

  it('quien recibe paso después de estrenar no ve como nuevo lo anterior a su alta', async () => {
    const a = await miembro('vd-a1', 'Ana'), b = await miembro('vd-b1', 'Bea');
    const vieja = await pub(b);
    await pausa();
    const ahora = new Date().toISOString();
    await env.DB.prepare('UPDATE usuarios SET vistas_desde = ?, aprobado_en = ? WHERE id = ?').bind('2000-01-01T00:00:00.000Z', ahora, a.id).run();
    await pausa();
    const nueva = await pub(b);
    expect((await tarjeta(a, vieja)).nueva).toBe(false);
    expect((await tarjeta(a, nueva)).nueva).toBe(true);
  });

  it('mientras siga la app anterior, lo visto allí tampoco sale como nuevo', async () => {
    const a = await miembro('vd-a2', 'Ana'), b = await miembro('vd-b2', 'Bea');
    await env.DB.prepare('UPDATE usuarios SET vistas_desde = ? WHERE id IN (?, ?)').bind('2000-01-01T00:00:00.000Z', a.id, b.id).run();
    const deB = await pub(b), mia = await pub(a);
    await pedirV(`/api/peticiones/${mia}/vela`, b.cookie, 'POST', {});
    expect((await tarjeta(a, deB)).nueva).toBe(true);
    expect((await tarjeta(a, mia)).nuevas).toBe(1);
    await pausa();
    const ahora = new Date().toISOString();
    await env.DB.prepare('UPDATE usuarios SET peticiones_vistas_en = ? WHERE id = ?').bind(ahora, a.id).run();
    await env.DB.prepare('UPDATE peticiones SET velas_vistas_en = ? WHERE id = ?').bind(ahora, mia).run();
    expect((await tarjeta(a, deB)).nueva).toBe(false);
    expect((await tarjeta(a, mia)).nuevas).toBe(0);
  });
});

describe('qué ha pasado: la explicación del número de cada tarjeta', () => {
  it('en lo mío: quién encendió vela, de la más reciente a la más antigua, y cuántas', async () => {
    const a = await miembro('ul-a1', 'Ana'), b = await miembro('ul-b1', 'Bea'), c = await miembro('ul-c1', 'Carla');
    const id = await publicar(a);
    expect(await ficha(a, id)).not.toHaveProperty('ultima');
    await espera(); await vela(b, id); await espera(); await vela(c, id);
    expect((await ficha(a, id)).ultima).toEqual({ tipo: 'vela', n: 2, nombres: ['Carla', 'Bea'], mas: 0 });
    // Otra vela de Bea, de otro día: tres velas de dos personas.
    await env.DB.prepare('INSERT INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, ?, ?)').bind(id, b.id, '2020-01-01', new Date().toISOString()).run();
    expect(await ficha(a, id)).toMatchObject({ nuevas: 3, ultima: { tipo: 'vela', n: 3, nombres: ['Bea', 'Carla'], mas: 0 } });
    await espera(); await abrir(a, id);
    expect(await ficha(a, id)).not.toHaveProperty('ultima');
  });

  it('con cosas distintas manda la más reciente; el resto queda en el número', async () => {
    const a = await miembro('ul-a2', 'Ana'), b = await miembro('ul-b2', 'Bea');
    const id = await publicar(a), n = await contar(a, id);
    await espera(); await vela(b, id); await espera(); await reaccionar(b, { novedad: n }, 'acompano');
    expect(await ficha(a, id)).toMatchObject({ nuevas: 2, ultima: { tipo: 'acompano', n: 1, nombres: ['Bea'], mas: 0 } });
  });

  it('como mucho tres nombres', async () => {
    const a = await miembro('ul-a3', 'Ana'), id = await publicar(a);
    for (const n of [1, 2, 3, 4, 5]) { await espera(); await vela(await miembro(`ul-v${n}`, `V${n}`), id); }
    expect((await ficha(a, id)).ultima).toEqual({ tipo: 'vela', n: 5, nombres: ['V5', 'V4', 'V3'], mas: 2 });
  });

  it('en lo de otro: cuenta cómo va o da gracias, sin nombres de nadie', async () => {
    const a = await miembro('ul-a4', 'Ana'), b = await miembro('ul-b4', 'Bea'), c = await miembro('ul-c4', 'Carla');
    await espera(); const id = await publicar(b, { anonima: true });
    await espera(); await abrir(a, id); await vela(a, id); await vela(c, id);
    expect(await ficha(a, id)).not.toHaveProperty('ultima');   // las velas de otros en lo de otro no se cuentan
    await espera(); await contar(b, id);
    expect((await ficha(a, id)).ultima).toEqual({ tipo: 'novedad', n: 1 });
    await espera(); await pedir(`/api/peticiones/${id}/gracias`, b.cookie, 'POST', {});
    expect(await ficha(a, id)).toMatchObject({ nuevas: 2, ultima: { tipo: 'respuesta', n: 1 } });
  });
});

describe('quién ha encendido vela, por su nombre, en la lista de lo mío', () => {
  it('siempre a la vista, sin repetir a quien ya sale junto al número', async () => {
    const a = await miembro('qv-a1', 'Ana'), b = await miembro('qv-b1', 'Bea'), c = await miembro('qv-c1', 'Carla');
    const id = await publicar(a);
    expect((await ficha(a, id)).acompanan).toEqual({ nombres: [], mas: 0 });
    await espera(); await vela(b, id); await espera(); await abrir(a, id);
    expect((await ficha(a, id)).acompanan).toEqual({ nombres: ['Bea'], mas: 0 });
    await espera(); await vela(c, id);
    expect(await ficha(a, id)).toMatchObject({ ultima: { nombres: ['Carla'] }, acompanan: { nombres: ['Bea'], mas: 0 } });
    await espera(); await abrir(a, id);
    expect((await ficha(a, id)).acompanan).toEqual({ nombres: ['Carla', 'Bea'], mas: 0 });
  });

  it('si el número habla de otra cosa, las velas nuevas también salen aquí', async () => {
    const a = await miembro('qv-a2', 'Ana'), b = await miembro('qv-b2', 'Bea');
    const id = await publicar(a), n = await contar(a, id);
    await espera(); await vela(b, id); await espera(); await reaccionar(b, { novedad: n }, 'rezo');
    expect(await ficha(a, id)).toMatchObject({ ultima: { tipo: 'rezo' }, acompanan: { nombres: ['Bea'], mas: 0 } });
  });

  it('como mucho tres nombres, y en lo de otro nunca llegan', async () => {
    const a = await miembro('qv-a3', 'Ana'), id = await publicar(a);
    let otro;
    for (const n of [1, 2, 3, 4, 5]) { otro = await miembro(`qv-v${n}`, `V${n}`); await espera(); await vela(otro, id); }
    await espera(); await abrir(a, id);
    expect((await ficha(a, id)).acompanan).toEqual({ nombres: ['V5', 'V4', 'V3'], mas: 2 });
    expect(await ficha(otro, id)).not.toHaveProperty('acompanan');
    expect(JSON.stringify(await ficha(otro, id))).not.toContain('V4');
  });
});
