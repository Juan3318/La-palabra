// Bloque de mantenimiento (auditoría del 15 dic): S6, S7 y S8.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';
import { cifrar } from '../../worker/cifrado.js';
import { recifrar } from '../../worker/peticiones.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
const fila = id => env.DB.prepare('SELECT * FROM peticiones WHERE id = ?').bind(id).first();

describe('S6: el nombre del grupo nunca se guarda en claro', () => {
  it('ni en el grupo ni en la petición; su dueño lo sigue viendo', async () => {
    const a = await miembro('g-mt-a', 'Ana'), b = await miembro('g-mt-b');
    const g = (await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'Por la quimio de mamá', miembros: [b.id] })).datos;
    const enBD = await env.DB.prepare('SELECT nombre FROM grupos WHERE id = ?').bind(g.id).first();
    expect(enBD.nombre).not.toContain('quimio');
    expect((await pedir('/api/grupos', a.cookie)).datos[0].nombre).toBe('Por la quimio de mamá');
    const p = (await pedir('/api/peticiones', a.cookie, 'POST', { estado: 'pide', texto: 'Por mamá', anonima: false, para: { grupo: g.id } })).datos;
    expect((await fila(p.id)).grupo_nombre).not.toContain('quimio');
    expect((await pedir(`/api/peticiones/${p.id}`, a.cookie)).datos.para).toEqual({ n: 1, grupo: 'Por la quimio de mamá' });
    expect((await pedir(`/api/grupos/${g.id}`, a.cookie, 'PATCH', { nombre: 'Primos', miembros: [b.id] })).estado).toBe(200);
    expect((await env.DB.prepare('SELECT nombre FROM grupos WHERE id = ?').bind(g.id).first()).nombre).not.toContain('Primos');
    expect((await pedir('/api/grupos', a.cookie)).datos[0].nombre).toBe('Primos');
  });
});

describe('S7: cada texto cifrado está atado a su petición', () => {
  it('copiar el texto de una petición a otra no lo hace legible en la otra', async () => {
    const a = await miembro('g-mt-c', 'Ana'), b = await miembro('g-mt-d');
    const pub = texto => pedir('/api/peticiones', a.cookie, 'POST', { estado: 'pide', texto, anonima: false, para: { todos: true } }).then(r => r.datos.id);
    const x = await pub('Secreto de X'), y = await pub('Texto de Y');
    expect((await fila(x)).texto).toMatch(/^v2\./);
    await env.DB.prepare('UPDATE peticiones SET texto = ? WHERE id = ?').bind((await fila(x)).texto, y).run();
    const r = await pedir(`/api/peticiones/${y}`, b.cookie);
    expect(r.estado).toBe(404);
    const lista = (await pedir('/api/peticiones', b.cookie)).datos;
    expect(lista.filter(p => p.texto === 'Secreto de X').map(p => p.id)).toEqual([x]);
  });

  it('lo antiguo (sin atar, o el nombre del grupo en claro) se sigue leyendo y la tarea horaria lo actualiza', async () => {
    const a = await miembro('g-mt-e', 'Ana'), b = await miembro('g-mt-f');
    const p = (await pedir('/api/peticiones', a.cookie, 'POST', { estado: 'pide', texto: 'Nuevo', anonima: false, para: { personas: [b.id] } })).datos;
    await env.DB.prepare('UPDATE peticiones SET texto = ?, grupo_nombre = ? WHERE id = ?').bind(await cifrar(env, 'Antiguo'), 'Hermanos', p.id).run();
    const g = (await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'x', miembros: [b.id] })).datos;
    await env.DB.prepare('UPDATE grupos SET nombre = ? WHERE id = ?').bind('Primas', g.id).run();
    expect((await pedir(`/api/peticiones/${p.id}`, a.cookie)).datos).toMatchObject({ texto: 'Antiguo', para: { grupo: 'Hermanos' } });
    expect((await pedir('/api/grupos', a.cookie)).datos.find(x => x.id === g.id).nombre).toBe('Primas');
    await recifrar(env);
    const f = await fila(p.id);
    expect(f.texto).toMatch(/^v2\./); expect(f.grupo_nombre).toMatch(/^v2\./);
    expect((await env.DB.prepare('SELECT nombre FROM grupos WHERE id = ?').bind(g.id).first()).nombre).toMatch(/^v2\./);
    expect((await pedir(`/api/peticiones/${p.id}`, a.cookie)).datos).toMatchObject({ texto: 'Antiguo', para: { grupo: 'Hermanos' } });
    expect((await pedir('/api/grupos', a.cookie)).datos.find(x => x.id === g.id).nombre).toBe('Primas');
  });

  it('la respuesta al dar gracias también va atada', async () => {
    const a = await miembro('g-mt-g', 'Ana');
    const p = (await pedir('/api/peticiones', a.cookie, 'POST', { estado: 'pide', texto: 'Por Luis', anonima: false, para: { todos: true } })).datos;
    await pedir(`/api/peticiones/${p.id}/gracias`, a.cookie, 'POST', { respuesta: 'Ya está bien' });
    expect((await fila(p.id)).respuesta).toMatch(/^v2\./);
    expect((await pedir(`/api/peticiones/${p.id}`, a.cookie)).datos.respuesta).toBe('Ya está bien');
  });
});

describe('S8: topes diarios', () => {
  it('crear grupos: como mucho 10 al día', async () => {
    const a = await miembro('g-mt-h'), b = await miembro('g-mt-i');
    for (let i = 0; i < 10; i++) expect((await pedir('/api/grupos', a.cookie, 'POST', { nombre: `G${i}`, miembros: [b.id] })).estado).toBe(201);
    expect((await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'G10', miembros: [b.id] })).estado).toBe(429);
  });

  it('cambiar textos: como mucho 30 al día', async () => {
    const a = await miembro('g-mt-j');
    const p = (await pedir('/api/peticiones', a.cookie, 'POST', { estado: 'pide', texto: 'x', anonima: false, para: { todos: true } })).datos;
    for (let i = 0; i < 30; i++) expect((await pedir(`/api/peticiones/${p.id}`, a.cookie, 'PATCH', { texto: `v${i}` })).estado).toBe(200);
    expect((await pedir(`/api/peticiones/${p.id}`, a.cookie, 'PATCH', { texto: 'otra' })).estado).toBe(429);
  });

  it('«te tengo presente»: como mucho a 20 personas al día', async () => {
    const a = await miembro('g-mt-k');
    const otros = []; for (let i = 0; i < 21; i++) otros.push(await miembro(`g-mt-k${i}`));
    for (let i = 0; i < 20; i++) expect((await pedir('/api/presente', a.cookie, 'POST', { a: otros[i].id })).estado).toBe(204);
    expect((await pedir('/api/presente', a.cookie, 'POST', { a: otros[20].id })).estado).toBe(429);
  });
});
