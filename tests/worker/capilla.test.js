// Nueva entrada de La capilla, parte 1: los datos de la entrada (GET /api/capilla).
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { entrar, llamar, miembro } from './ayuda.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
const publicar = (m, extra = {}) => pedir('/api/peticiones', m.cookie, 'POST', { estado: 'pide', texto: 'Por mi padre', anonima: false, para: { todos: true }, ...extra }).then(r => r.datos.id);
const capilla = async m => (await pedir('/api/capilla', m.cookie)).datos;
const vela = (m, id) => pedir(`/api/peticiones/${id}/vela`, m.cookie, 'POST', {});
const abrir = (m, id) => pedir(`/api/peticiones/${id}/vista`, m.cookie, 'POST', {});
const espera = () => new Promise(r => setTimeout(r, 5));

describe('la entrada de La capilla', () => {
  it('velas_hoy cuenta las velas de hoy en lo que veo, también las mías, y no las de lo que no veo', async () => {
    const a = await miembro('ca-a1', 'Ana'), b = await miembro('ca-b1', 'Bea'), c = await miembro('ca-c1', 'Carla');
    const base = (await capilla(a)).velas_hoy;
    const id = await publicar(a);
    await vela(b, id); await vela(c, id);
    expect((await capilla(a)).velas_hoy).toBe(base + 2);
    const soloC = await publicar(b, { para: { personas: [c.id] } });
    const baseC = (await capilla(c)).velas_hoy;
    await vela(c, soloC);
    expect((await capilla(a)).velas_hoy).toBe(base + 2);
    expect((await capilla(c)).velas_hoy).toBe(baseC + 1);
    // una vela de ayer no cuenta
    const otra = await publicar(b);
    await env.DB.prepare("INSERT INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, '2000-01-01', '2000-01-01T10:00:00.000Z')").bind(otra, c.id).run();
    expect((await capilla(a)).velas_hoy).toBe(base + 2);
  });

  it('presentes: los de 7 días sin ver, hasta 3 nombres y el resto contado; POST /vista los deja vistos', async () => {
    const a = await miembro('ca-a2', 'Ana');
    const otros = [];
    for (const n of ['Bea', 'Carla', 'Dani', 'Eva']) otros.push(await miembro(`ca-${n}2`, n));
    for (const o of otros) { await espera(); await pedir('/api/presente', o.cookie, 'POST', { a: a.id }); }
    await env.DB.prepare("INSERT INTO presentes (de_id, a_id, creado_en) VALUES (?, ?, ?)").bind(otros[0].id, a.id, new Date(Date.now() - 8 * 864e5).toISOString()).run();
    let r = await capilla(a);
    expect(r.presentes).toEqual({ nombres: ['Eva', 'Dani', 'Carla'], mas: 1 });
    expect(r.numeros.presentes).toBe(4);
    expect((await pedir('/api/capilla/vista', a.cookie, 'POST', {})).estado).toBe(204);
    r = await capilla(a);
    expect(r.presentes).toEqual({ nombres: [], mas: 0 });
    expect(r.numeros.presentes).toBe(0);
  });

  it('acompanar: la más reciente de otro, en «pide», sin mi vela de hoy; anónima sin autor; null si no hay', async () => {
    const a = await miembro('ca-a3', 'Ana'), b = await miembro('ca-b3', 'Bea');
    // Que solo cuenten las peticiones de esta prueba: Ana solo ve lo que es para todos y lo suyo,
    // así que se le encienden velas hoy en todo lo que ya había.
    const { results } = await env.DB.prepare("SELECT id FROM peticiones WHERE estado = 'pide' AND para_todos = 1 AND autor_id != ?").bind(a.id).all();
    for (const { id } of results) await vela(a, id);
    expect((await capilla(a)).acompanar).toBeNull();
    const mia = await publicar(a);
    const largo = 'Por mi hermano, que está pasando una temporada difícil en el trabajo y en casa, y necesita paz';
    const vieja = await publicar(b, { texto: largo });
    await espera(); const nueva = await publicar(b, { anonima: true, texto: 'Por una situación en casa' });
    let r = (await capilla(a)).acompanar;
    expect(r).toEqual({ id: nueva, texto: 'Por una situación en casa', autor: null, velas: 0 });
    await vela(a, nueva);
    r = (await capilla(a)).acompanar;
    expect(r).toMatchObject({ id: vieja, autor: 'Bea' });
    expect([...r.texto].length).toBe(61);
    expect(r.texto.endsWith('…')).toBe(true);
    await pedir(`/api/peticiones/${vieja}/gracias`, b.cookie, 'POST', {});
    expect((await capilla(a)).acompanar).toBeNull();
    expect(mia).toBeTruthy();
  });

  it('numeros suma los avisos de tarjeta por puerta y por filtro, y las «Nueva» cuentan 1', async () => {
    const a = await miembro('ca-a4', 'Ana'), b = await miembro('ca-b4', 'Bea');
    await espera();
    const deB = await publicar(b, { para: { personas: [a.id] } });
    const mia = await publicar(a, { para: { personas: [b.id] } });
    await espera(); await vela(b, mia);
    const deB2 = await publicar(b, { para: { personas: [a.id] } });
    await abrir(a, deB2); await vela(a, deB2);
    await espera(); await pedir(`/api/peticiones/${deB2}/gracias`, b.cookie, 'POST', { respuesta: 'Salió bien' });
    const n = (await capilla(a)).numeros;
    expect(n.peticiones).toEqual({ familia: 1, mias: 1 });   // deB nueva; la vela de Bea en lo mío
    expect(n.gracias).toEqual({ familia: 1, mias: 0 });      // deB2 pasó a gracias y Ana la acompañó
    expect(deB).toBeTruthy();
  });

  it('rato: las «pide» de otros que veo (hasta 10) más las mías', async () => {
    const a = await miembro('ca-a5', 'Ana'), b = await miembro('ca-b5', 'Bea');
    const antes = (await capilla(a)).rato;
    await publicar(a);
    expect((await capilla(a)).rato).toBe(antes + 1);
    expect((await capilla(a)).rato).toBe((await pedir('/api/rato', a.cookie)).datos.intenciones.length);
    expect(b).toBeTruthy();
  });

  it('mirar no marca nada: dos GET seguidos dan lo mismo', async () => {
    const a = await miembro('ca-a6', 'Ana'), b = await miembro('ca-b6', 'Bea');
    await espera(); await publicar(b, { para: { personas: [a.id] } });
    await pedir('/api/presente', b.cookie, 'POST', { a: a.id });
    const uno = await capilla(a), dos = await capilla(a);
    expect(dos.numeros).toEqual(uno.numeros);
    expect(uno.numeros.peticiones.familia).toBe(1);
    expect(uno.numeros.presentes).toBe(1);
  });

  it('sin sesión 401; pendiente 403', async () => {
    expect((await pedir('/api/capilla')).estado).toBe(401);
    const p = await entrar({ sub: 'ca-pend' });
    expect((await pedir('/api/capilla', p.cookie)).estado).toBe(403);
    expect((await pedir('/api/capilla/vista', p.cookie, 'POST', {})).estado).toBe(403);
  });
});

describe('lo que llega mientras la tarjeta espera a ser vista (A98)', () => {
  it('se da por visto hasta donde se enseñó: lo posterior sigue nuevo, y nunca se vuelve atrás', async () => {
    const a = await miembro('ca-h1', 'Ana'), b = await miembro('ca-h2', 'Bea'), c = await miembro('ca-h3', 'Celia');
    await pedir('/api/presente', b.cookie, 'POST', { a: a.id });
    const hasta = (await capilla(a)).presentes_hasta;
    await espera(); await pedir('/api/presente', c.cookie, 'POST', { a: a.id });
    await pedir('/api/capilla/vista', a.cookie, 'POST', { hasta });
    expect((await capilla(a)).presentes.nombres).toEqual(['Celia']);
    await pedir('/api/capilla/vista', a.cookie, 'POST', {});
    expect((await capilla(a)).presentes.nombres).toEqual([]);
    await pedir('/api/capilla/vista', a.cookie, 'POST', { hasta });
    expect((await capilla(a)).presentes.nombres).toEqual([]);
    await pedir('/api/capilla/vista', a.cookie, 'POST', { hasta: '9999-01-01T00:00:00.000Z' });
    await espera(); await env.DB.prepare('INSERT INTO presentes (de_id, a_id, creado_en) VALUES (?, ?, ?)').bind(b.id, a.id, new Date().toISOString()).run();
    expect((await capilla(a)).presentes.nombres).toEqual(['Bea']);
  });
});

describe('el número de quienes te tienen presente', () => {
  it('cuenta personas, como la tarjeta, aunque una lo haya dicho varios días', async () => {
    const a = await miembro('ca-np', 'Ana'), b = await miembro('ca-nq', 'Bea');
    for (const dias of [2, 1, 0]) await env.DB.prepare('INSERT INTO presentes (de_id, a_id, creado_en) VALUES (?, ?, ?)').bind(b.id, a.id, new Date(Date.now() - dias * 864e5).toISOString()).run();
    const r = await capilla(a);
    expect(r.presentes.nombres).toEqual(['Bea']);
    expect(r.numeros.presentes).toBe(1);
  });
});

describe('la fecha que manda el móvil al ver la entrada', () => {
  it('si no es una fecha exacta no se guarda: lo que queda mide siempre 24 letras', async () => {
    const a = await miembro('ca-lg', 'Ana'), visto = async () => (await env.DB.prepare('SELECT visto_en FROM usuarios WHERE id = ?').bind(a.id).first()).visto_en;
    for (const hasta of [`2026-01-01T${'0'.repeat(5000)}Z`, '2026-01-01T10Z', 'hola']) {
      await pedir('/api/capilla/vista', a.cookie, 'POST', { hasta });
      expect((await visto()).length).toBe(24);
      await env.DB.prepare('UPDATE usuarios SET visto_en = NULL WHERE id = ?').bind(a.id).run();
    }
  });
});

describe('revisión final de la parte 2a', () => {
  it('ver los «te tiene presente» no apaga los números de las tarjetas ni de las puertas', async () => {
    const a = await miembro('ca-rf-a', 'Ana'), b = await miembro('ca-rf-b', 'Bea');
    const id = await publicar(b);
    await pedir('/api/presente', b.cookie, 'POST', { a: a.id });
    const antes = (await capilla(a)).numeros.peticiones.familia;
    expect(antes).toBeGreaterThan(0);
    expect((await pedir('/api/capilla/vista', a.cookie, 'POST', {})).estado).toBe(204);
    expect((await capilla(a)).numeros.peticiones.familia).toBe(antes);
    expect((await pedir('/api/peticiones', a.cookie)).datos.find(p => p.id === id).nueva).toBe(true);
  });
});
