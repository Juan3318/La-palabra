// Nadie recibe decenas de avisos seguidos (T78), y una acción de gracias que se corrige porque no llegó la respuesta (T74).
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo, entorno = env) => llamar(ruta, { metodo, cookie, cuerpo, entorno });
// De noche los avisos no salen: se guardan en la cola, y ahí se cuentan.
const noche = () => ({ ...env, AVISOS_HORA: '23' });
const enCola = async id => (await env.DB.prepare('SELECT COUNT(*) n FROM avisos_pendientes WHERE usuario_id = ?').bind(id).first()).n;

describe('muchos a la vez', () => {
  it('treinta «te tengo presente» a la vez: uno guardado y un aviso', async () => {
    const a = await miembro('g-at-1'), b = await miembro('g-at-2');
    const r = await Promise.all(Array.from({ length: 30 }, () => pedir('/api/presente', a.cookie, 'POST', { a: b.id }, noche())));
    expect(r.every(x => x.estado === 204)).toBe(true);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM presentes WHERE a_id = ?').bind(b.id).first()).n).toBe(1);
    expect(await enCola(b.id)).toBe(1);
  });
  it('pasado el tope del día, no queda guardado ninguno de más', async () => {
    const a = await miembro('g-at-3'), b = await miembro('g-at-4');
    await env.DB.prepare("INSERT INTO topes (usuario_id, accion, dia, n) VALUES (?, 'presente', ?, 20)").bind(a.id, new Date().toISOString().slice(0, 10)).run();
    expect((await pedir('/api/presente', a.cookie, 'POST', { a: b.id })).estado).toBe(429);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM presentes WHERE a_id = ?').bind(b.id).first()).n).toBe(0);
  });
  it('pedir oración y retirarla una y otra vez: seis avisos como mucho, y veinte al día', async () => {
    const a = await miembro('g-at-5'), b = await miembro('g-at-6');
    // Solo cuentan los avisos que salen: retirarla borra de la cola el que aún esperaba, así que se suman uno a uno.
    let avisos = 0; const estados = [];
    for (let i = 0; i < 22; i++) {
      const r = await pedir('/api/peticiones', a.cookie, 'POST', { estado: 'pide', texto: `Por ${i}`, para: { personas: [b.id] } }, noche());
      estados.push(r.estado); avisos += await enCola(b.id);
      if (r.estado === 201) expect((await pedir(`/api/peticiones/${r.datos.id}`, a.cookie, 'DELETE', undefined, noche())).estado).toBe(204);
    }
    expect(avisos).toBe(6);
    expect(estados.filter(x => x === 201)).toHaveLength(20); expect(estados.slice(-2)).toEqual([429, 429]);
  });
  it('la séptima petición del día se publica igual', async () => {
    const a = await miembro('g-at-7'), b = await miembro('g-at-8');
    for (let i = 0; i < 7; i++) expect((await pedir('/api/peticiones', a.cookie, 'POST', { estado: 'pide', texto: `Por ${i}`, para: { personas: [b.id] } }, noche())).estado).toBe(201);
    expect(await enCola(b.id)).toBe(6);
    expect((await pedir('/api/peticiones?filtro=familia', b.cookie)).datos.filter(p => p.autor === a.nombre)).toHaveLength(7);
  });
});

describe('dar gracias cuando no llegó la respuesta', () => {
  const nueva = async (a, b) => (await pedir('/api/peticiones', a.cookie, 'POST', { estado: 'pide', texto: 'Por mi madre', para: { personas: [b.id] } })).datos.id;
  it('con «corrige» vale el texto nuevo, sin otro aviso; sin él, sigue el primero', async () => {
    const a = await miembro('g-at-9'), b = await miembro('g-at-10'), id = await nueva(a, b), ruta = `/api/peticiones/${id}/gracias`;
    expect((await pedir(ruta, a.cookie, 'POST', { respuesta: 'Ya está en casa' }, noche())).estado).toBe(200);
    const antes = await enCola(b.id);
    expect((await pedir(ruta, a.cookie, 'POST', { respuesta: 'Otro' }, noche())).estado).toBe(409);
    expect((await pedir(ruta, a.cookie, 'POST', { respuesta: 'Ya está en casa, y anda', corrige: true }, noche())).estado).toBe(200);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos.respuesta).toBe('Ya está en casa, y anda');
    expect(await enCola(b.id)).toBe(antes);
    expect((await pedir(ruta, b.cookie, 'POST', { respuesta: 'No es mía', corrige: true })).estado).toBe(404);
  });
  it('al día siguiente ya no se cambia', async () => {
    const a = await miembro('g-at-11'), b = await miembro('g-at-12'), id = await nueva(a, b), ruta = `/api/peticiones/${id}/gracias`;
    await pedir(ruta, a.cookie, 'POST', { respuesta: 'Gracias' });
    await env.DB.prepare('UPDATE peticiones SET gracias_en = ? WHERE id = ?').bind(new Date(Date.now() - 25 * 36e5).toISOString(), id).run();
    expect((await pedir(ruta, a.cookie, 'POST', { respuesta: 'Tarde', corrige: true })).estado).toBe(409);
  });
});
