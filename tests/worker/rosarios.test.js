// Rosario viviente (parte 1, servidor): convocar, unirse, rezar, intenciones, cierre y avisos.
// Los avisos se miran en la cola de la noche (AVISOS_HORA = 23): ahí se guardan con su texto, sin cifrar para el móvil.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

const noche = { ...env, AVISOS_HORA: '23' };
const pedir = (ruta, m, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie: m.cookie, cuerpo, entorno: noche });
export const convocar = (m, extra = {}) => pedir('/api/rosarios', m, 'POST', { texto: 'Por mi madre, que la operan el jueves', para: { todos: true },
  anonima: false, misterios: 5, serie: 'dolorosos', plazo: { horas: 24 }, ...extra });
const ver = (m, id) => pedir(`/api/rosarios/${id}`, m);
const avisos = async m => (await env.DB.prepare('SELECT cuerpo, destino FROM avisos_pendientes WHERE usuario_id = ? ORDER BY id').bind(m.id).all()).results;
const filas = async (tabla, id) => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${tabla} WHERE rosario_id = ?`).bind(id).first()).n;

describe('convocar y ver un Rosario', () => {
  it('convocar crea la petición y el Rosario, y quien convoca tiene el 1.º', async () => {
    const a = await miembro('ro-a1', 'Ana'), b = await miembro('ro-b1', 'Bea');
    const r = await convocar(a, { para: { personas: [b.id] } });
    expect(r.estado).toBe(201);
    expect(r.datos).toEqual({ id: expect.any(Number), peticion_id: expect.any(Number) });
    const v = (await ver(a, r.datos.id)).datos;
    expect(v).toMatchObject({ id: r.datos.id, peticion_id: r.datos.peticion_id, autor: 'Ana', mio: true, misterios: 5, serie: 'dolorosos',
      abierto: true, completo: false, rezados: [], unido: true, unidos: { nombres: [], mas: 0 },
      mis: [{ numero: 1, rezado: false, con: [], ya_rezado_por: null }],
      intenciones: [{ texto: 'Por mi madre, que la operan el jueves', autor: 'Ana', mia: true }],
      convoca: { quedan: 5, puede_ayuda: true, puede_alargar: true } });
    expect(Date.parse(v.cierre_en)).toBeGreaterThan(Date.now());
    const vb = (await ver(b, r.datos.id)).datos;
    expect(vb).toMatchObject({ mio: false, unido: false, mis: [], unidos: { nombres: ['Ana'], mas: 0 } });
    expect(vb).not.toHaveProperty('convoca');
  });

  it('quien no la ve recibe 404', async () => {
    const a = await miembro('ro-a2', 'Ana'), b = await miembro('ro-b2'), c = await miembro('ro-c2');
    const { id } = (await convocar(a, { para: { personas: [b.id] } })).datos;
    expect((await ver(c, id)).estado).toBe(404);
    expect((await ver(c, 999999)).estado).toBe(404);
  });

  it('solo 5 o 20 misterios; con 20 no hay serie; plazos raros se rechazan', async () => {
    const a = await miembro('ro-a3', 'Ana');
    expect((await convocar(a, { misterios: 10 })).datos.error).toBe('misterios');
    expect((await convocar(a, { serie: 'otra' })).datos.error).toBe('serie');
    expect((await convocar(a, { plazo: { horas: 48 } })).datos.error).toBe('plazo');
    expect((await convocar(a, { texto: '' })).datos.error).toBe('texto');
    const { id } = (await convocar(a, { misterios: 20, serie: 'gozosos' })).datos;
    expect((await ver(a, id)).datos).toMatchObject({ misterios: 20, serie: null });
  });

  it('como mucho dos abiertos a la vez', async () => {
    const a = await miembro('ro-a4', 'Ana');
    expect((await convocar(a)).estado).toBe(201);
    expect((await convocar(a)).estado).toBe(201);
    const r = await convocar(a);
    expect(r.estado).toBe(429);
    expect(r.datos.error).toBe('muchos-rosarios');
  });

  it('la petición lleva su rosario_id y la lista de Rosarios lo muestra', async () => {
    const a = await miembro('ro-a5', 'Ana'), b = await miembro('ro-b5');
    const { id, peticion_id } = (await convocar(a)).datos;
    expect((await pedir(`/api/peticiones/${peticion_id}`, b)).datos.rosario_id).toBe(id);
    expect((await pedir('/api/peticiones', b)).datos.find(p => p.id === peticion_id).rosario_id).toBe(id);
    const lista = (await pedir('/api/rosarios', b)).datos;
    expect(lista.find(x => x.id === id)).toEqual({ id, peticion_id, abierto: true, misterio_pendiente: false, unido: false,
      texto: 'Por mi madre, que la operan el jueves', autor: 'Ana', misterios: 5, serie: 'dolorosos', rezados: 0,
      mis_rezados: [], cierre_en: expect.any(String), cerrado_en: null });
    expect((await pedir('/api/rosarios', a)).datos.find(x => x.id === id)).toMatchObject({ misterio_pendiente: true, unido: true });   // quien lo propone ya está unido
    expect((await pedir(`/api/rosarios/${id}/unirse`, b, 'POST')).estado).toBe(200);
    expect((await pedir('/api/rosarios', b)).datos.find(x => x.id === id).unido).toBe(true);
    const c = await miembro('ro-c5', 'Cloe');   // que se una otra persona no cambia lo suyo
    expect((await pedir('/api/rosarios', c)).datos.find(x => x.id === id).unido).toBe(false);
  });

  it('la invitación avisa sin el texto de la petición', async () => {
    const a = await miembro('ro-a6', 'Ana'), b = await miembro('ro-b6'), c = await miembro('ro-c6');
    const { id } = (await convocar(a, { para: { personas: [b.id] } })).datos;
    expect(await avisos(b)).toEqual([{ cuerpo: 'Ana te invita a rezar un Rosario 📿', destino: `rosario:${id}` }]);
    expect(await avisos(a)).toEqual([]);
    const anon = (await convocar(a, { para: { personas: [c.id] }, anonima: true })).datos.id;
    expect(await avisos(c)).toEqual([{ cuerpo: 'Alguien de la familia te invita a rezar un Rosario 📿', destino: `rosario:${anon}` }]);
    for (const x of [...await avisos(b), ...await avisos(c)]) expect(x.cuerpo).not.toContain('madre');
  });

  it('sin nombre: el convocante no sale ni como autor ni en la lista de unidos', async () => {
    const a = await miembro('ro-a7', 'Ana'), b = await miembro('ro-b7');
    const { id } = (await convocar(a, { anonima: true })).datos;
    const v = (await ver(b, id)).datos;
    expect(v.autor).toBeNull();
    expect(v.unidos.nombres).toEqual(['Alguien de la familia']);
    expect(v.intenciones[0].autor).toBeNull();
    expect(JSON.stringify(v)).not.toContain('Ana');
  });

  it('retirar la petición borra el Rosario entero', async () => {
    const a = await miembro('ro-a8', 'Ana');
    const { id, peticion_id } = (await convocar(a)).datos;
    expect((await pedir(`/api/peticiones/${peticion_id}`, a, 'DELETE')).estado).toBe(204);
    for (const t of ['rosario_unidos', 'rosario_misterios']) expect(await filas(t, id)).toBe(0);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM rosarios WHERE id = ?').bind(id).first()).n).toBe(0);
  });
});

import { avisarUniones } from '../../worker/rosarios.js';
const unirse = (m, id) => pedir(`/api/rosarios/${id}/unirse`, m, 'POST', {});
const cambiar = (m, id, numero) => pedir(`/api/rosarios/${id}/misterio`, m, 'POST', { numero });
const otro = (m, id) => pedir(`/api/rosarios/${id}/otro`, m, 'POST', {});
const poner = (id, sql, ...v) => env.DB.prepare(`UPDATE rosarios SET ${sql} WHERE id = ?`).bind(...v, id).run();
const gente = (p, n) => Promise.all(Array.from({ length: n }, (_, i) => miembro(`${p}-${i}`, `${p}${i}`)));

describe('unirse y repartir los misterios', () => {
  it('al unirse se recibe el siguiente libre, en orden', async () => {
    const a = await miembro('ru-a1', 'Ana'), b = await miembro('ru-b1'), c = await miembro('ru-c1');
    const { id } = (await convocar(a)).datos;
    const vb = (await unirse(b, id)).datos;
    expect(vb.unido).toBe(true);
    expect(vb.mis).toEqual([{ numero: 2, rezado: false, con: [], ya_rezado_por: null }]);
    expect((await unirse(c, id)).datos.mis[0].numero).toBe(3);
    expect((await unirse(c, id)).datos.mis).toHaveLength(1);   // unirse dos veces no da otro
  });

  it('con todos cogidos hay segunda vuelta, y se ve con quién se comparte', async () => {
    const a = await miembro('ru-a2', 'Ana'), [b, c, d, e, f] = await gente('ru2', 5);
    const { id } = (await convocar(a)).datos;
    for (const x of [b, c, d, e]) await unirse(x, id);
    expect((await unirse(f, id)).datos.mis).toEqual([{ numero: 1, rezado: false, con: ['Ana'], ya_rezado_por: null }]);
    const g = await miembro('ru2-g'), h = await miembro('ru2-h');
    const anon = (await convocar(g, { anonima: true })).datos.id;
    for (const x of [b, c, d, e]) await unirse(x, anon);
    expect((await unirse(h, anon)).datos.mis[0].con).toEqual(['Alguien de la familia']);
  });

  it('dos a la vez no reciben el mismo misterio libre', async () => {
    const a = await miembro('ru-a3', 'Ana'), [b, c] = await gente('ru3', 2);
    const { id } = (await convocar(a)).datos;
    const [rb, rc] = await Promise.all([unirse(b, id), unirse(c, id)]);
    expect(new Set([rb.datos.mis[0].numero, rc.datos.mis[0].numero]).size).toBe(2);
  });

  it('se cambia a uno libre, no a uno ocupado; tras la mitad del plazo, sí', async () => {
    const a = await miembro('ru-a4', 'Ana'), b = await miembro('ru-b4'), c = await miembro('ru-c4');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await unirse(c, id);   // b tiene el 2, c el 3
    const r = await cambiar(b, id, 3);
    expect(r.estado).toBe(400);
    expect(r.datos.error).toBe('ocupado');
    expect((await cambiar(b, id, 5)).datos.mis.map(m => m.numero)).toEqual([5]);
    expect((await unirse(await miembro('ru-d4'), id)).datos.mis[0].numero).toBe(2);   // el 2 quedó libre
    expect((await cambiar(b, id, 9)).datos.error).toBe('numero');
    await poner(id, 'libera_en = ?', new Date(Date.now() - 1000).toISOString());
    const v = (await cambiar(b, id, 3)).datos;
    expect(v.mis).toEqual([{ numero: 3, rezado: false, con: [c.nombre], ya_rezado_por: null }]);
  });

  it('rezar otro misterio: uno libre, o ninguno', async () => {
    const a = await miembro('ru-a5', 'Ana'), b = await miembro('ru-b5');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    expect((await otro(b, id)).datos.mis.map(m => m.numero)).toEqual([2, 3]);
    await otro(b, id); await otro(b, id);   // 4 y 5
    const r = await otro(b, id);
    expect(r.estado).toBe(409);
    expect(r.datos.error).toBe('ninguno');
  });

  it('el aviso de uniones va agrupado, como mucho uno cada 3 horas', async () => {
    const a = await miembro('ru-a6', 'Ana'), [b, c, d] = await gente('ru6', 3);
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    expect(await avisos(a)).toEqual([{ cuerpo: `${b.nombre} se ha unido a tu Rosario 📿`, destino: `rosario:${id}` }]);
    await unirse(c, id); await unirse(d, id);
    expect(await avisos(a)).toHaveLength(1);
    await avisarUniones(noche);
    expect(await avisos(a)).toHaveLength(1);   // aún no han pasado 3 horas
    await poner(id, 'union_avisada_en = ?', new Date(Date.now() - 4 * 36e5).toISOString());
    await avisarUniones(noche);
    expect((await avisos(a)).at(-1).cuerpo).toBe(`${c.nombre} y ${d.nombre} se han unido a tu Rosario 📿`);
    await avisarUniones(noche);
    expect(await avisos(a)).toHaveLength(2);
  });

  it('el aviso dice quién se une: tres nombres; si son más, dos y el resto en número. La vista los da todos, por orden', async () => {
    const a = await miembro('ru-n6', 'Ana'), g = await gente('rn6', 8);
    const { id } = (await convocar(a)).datos;
    const tanda = async l => { await poner(id, 'union_avisada_en = ?', new Date().toISOString()); for (const x of l) await unirse(x, id);
      await poner(id, 'union_avisada_en = ?', new Date(Date.now() - 4 * 36e5).toISOString()); await avisarUniones(noche); return (await avisos(a)).at(-1).cuerpo; };
    expect(await tanda(g.slice(0, 3))).toBe('rn60, rn61 y rn62 se han unido a tu Rosario 📿');
    expect((await ver(a, id)).datos.unidos).toEqual({ nombres: ['rn60', 'rn61', 'rn62'], mas: 0 });
    expect(await tanda(g.slice(3, 7))).toBe('rn63, rn64 y 2 personas más se han unido a tu Rosario 📿');
    expect((await ver(a, id)).datos.unidos).toEqual({ nombres: ['rn60', 'rn61', 'rn62'], mas: 4, todos: g.slice(0, 7).map(x => x.nombre) });
    // Solo le llega a quien convoca, y la lista no dice quién ha rezado
    for (const x of g.slice(0, 7)) expect((await avisos(x)).filter(v => v.cuerpo.includes('unido'))).toEqual([]);
  });

  it('con el Rosario cerrado no se une nadie ni se cambia; quien no lo ve, 404', async () => {
    const a = await miembro('ru-a7', 'Ana'), b = await miembro('ru-b7'), c = await miembro('ru-c7');
    const { id } = (await convocar(a, { para: { personas: [b.id] } })).datos;
    expect((await unirse(c, id)).estado).toBe(404);
    expect((await cambiar(c, id, 2)).estado).toBe(404);
    await poner(id, 'cerrado_en = ?', new Date().toISOString());
    for (const r of [await unirse(b, id), await cambiar(a, id, 2), await otro(a, id)]) {
      expect(r.estado).toBe(400);
      expect(r.datos.error).toBe('cerrado');
    }
  });

  it('cambiar u otro sin estar unido no vale', async () => {
    const a = await miembro('ru-a8', 'Ana'), b = await miembro('ru-b8');
    const { id } = (await convocar(a)).datos;
    expect((await cambiar(b, id, 2)).datos.error).toBe('no-unido');
    expect((await otro(b, id)).datos.error).toBe('no-unido');
  });

  it('darse de baja borra lo suyo del Rosario', async () => {
    const a = await miembro('ru-a9', 'Ana'), b = await miembro('ru-b9');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    expect((await pedir('/api/yo', b, 'DELETE')).estado).toBe(204);
    for (const t of ['rosario_unidos', 'rosario_misterios'])
      expect((await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE rosario_id = ? AND usuario_id = ?`).bind(id, b.id).first()).n).toBe(0);
  });
});

import { cerrarRosario, cerrarVencidos } from '../../worker/rosarios.js';
const rezar = (m, id, numero) => pedir(`/api/rosarios/${id}/rezado`, m, 'POST', { numero });
const velasDe = async pid => (await env.DB.prepare('SELECT usuario_id FROM velas WHERE peticion_id = ?').bind(pid).all()).results.map(v => v.usuario_id);

describe('rezar y cerrar', () => {
  it('rezar enciende vela en la petición; el convocante cuenta sin vela', async () => {
    const a = await miembro('rz-a1', 'Ana'), b = await miembro('rz-b1');
    const { id, peticion_id } = (await convocar(a)).datos;
    await unirse(b, id);
    const v = (await rezar(b, id, 2)).datos;
    expect(v.mis[0].rezado).toBe(true);
    expect(v.rezados).toEqual([2]);
    expect(await velasDe(peticion_id)).toEqual([b.id]);
    expect((await rezar(a, id, 1)).datos.rezados).toEqual([1, 2]);
    expect(await velasDe(peticion_id)).toEqual([b.id]);
  });

  it('rezado por otro: se ve quién y se puede rezar igual', async () => {
    const a = await miembro('rz-a2', 'Ana'), b = await miembro('rz-b2'), c = await miembro('rz-c2', 'Carlos');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await unirse(c, id);   // b el 2, c el 3
    await poner(id, 'libera_en = ?', new Date(Date.now() - 1000).toISOString());
    expect((await rezar(c, id, 2)).estado).toBe(200);
    expect((await ver(b, id)).datos.mis[0]).toMatchObject({ numero: 2, rezado: false, ya_rezado_por: 'Carlos' });
    const v = (await rezar(b, id, 2)).datos;
    expect(v.rezados).toEqual([2]);
    expect(v.mis[0].rezado).toBe(true);
  });

  it('no se reza un misterio ajeno sin ofrecer', async () => {
    const a = await miembro('rz-a3', 'Ana'), b = await miembro('rz-b3');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    const r = await rezar(b, id, 1);
    expect(r.estado).toBe(400);
    expect(r.datos.error).toBe('no-tuyo');
  });

  it('al completarse se cierra y avisa una vez', async () => {
    const a = await miembro('rz-a4', 'Ana'), b = await miembro('rz-b4');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    for (const n of [2, 3, 4, 5]) { if (n > 2) await otro(b, id); await rezar(b, id, n); }
    const v = (await rezar(a, id, 1)).datos;
    expect(v).toMatchObject({ abierto: false, completo: true });
    const fin = '¡Rosario completo! Entre todos habéis rezado los 5 misterios 📿';
    expect((await avisos(b)).filter(x => x.cuerpo === fin)).toHaveLength(1);
    expect((await avisos(a)).filter(x => x.cuerpo === fin)).toHaveLength(1);
    await cerrarRosario(noche, id);
    expect((await avisos(b)).filter(x => x.cuerpo === fin)).toHaveLength(1);
  });

  it('al vencer se cierra con lo rezado, sin hablar de lo que falta', async () => {
    const a = await miembro('rz-a5', 'Ana'), b = await miembro('rz-b5');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    await rezar(a, id, 1); await rezar(b, id, 2);
    await poner(id, 'cierre_en = ?', new Date(Date.now() - 1000).toISOString());
    await cerrarVencidos(noche);
    expect((await ver(a, id)).datos.abierto).toBe(false);
    expect((await avisos(b)).at(-1).cuerpo).toBe('Entre todos habéis rezado 2 misterios 📿');
    for (const x of await avisos(b)) expect(x.cuerpo).not.toMatch(/falta|quedan/i);
  });

  it('con 0 rezados al vencer se cierra sin aviso', async () => {
    const a = await miembro('rz-a6', 'Ana'), b = await miembro('rz-b6');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    const antes = (await avisos(b)).length;
    await poner(id, 'cierre_en = ?', new Date(Date.now() - 1000).toISOString());
    await cerrarVencidos(noche);
    expect((await ver(a, id)).datos.abierto).toBe(false);
    expect(await avisos(b)).toHaveLength(antes);
  });

  it('dar gracias cierra el Rosario', async () => {
    const a = await miembro('rz-a7', 'Ana'), b = await miembro('rz-b7');
    const { id, peticion_id } = (await convocar(a)).datos;
    await unirse(b, id); await rezar(b, id, 2);
    expect((await pedir(`/api/peticiones/${peticion_id}/gracias`, a, 'POST', {})).estado).toBe(200);
    expect((await ver(b, id)).datos.abierto).toBe(false);
    expect((await avisos(b)).map(x => x.cuerpo)).toContain('Entre todos habéis rezado 1 misterio 📿');
  });

  it('rezar con el Rosario cerrado no vale', async () => {
    const a = await miembro('rz-a8', 'Ana');
    const { id } = (await convocar(a)).datos;
    await poner(id, 'cerrado_en = ?', new Date().toISOString());
    expect((await rezar(a, id, 1)).datos.error).toBe('cerrado');
  });
});

describe('al terminar, no queda quién se quedó un misterio sin rezar (A89)', () => {
  const cogidos = async id => (await env.DB.prepare('SELECT numero, usuario_id FROM rosario_misterios WHERE rosario_id = ? ORDER BY numero').bind(id).all()).results;
  it('al cerrarse, por plazo o completo, solo queda lo rezado', async () => {
    const a = await miembro('ru-q1', 'Ana'), b = await miembro('ru-q2', 'Luis');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await rezar(b, id, 2);
    expect(await cogidos(id)).toHaveLength(2);
    await cerrarRosario(noche, id);
    expect(await cogidos(id)).toEqual([{ numero: 2, usuario_id: b.id }]);
    expect((await ver(a, id)).datos).toMatchObject({ abierto: false, rezados: [2] });
  });
  it('si no rezó nadie, no queda ninguno; y los que ya estaban cerrados también se limpian', async () => {
    const a = await miembro('ru-q3', 'Ana'), c = await miembro('ru-q4', 'Eva');
    const uno = (await convocar(a)).datos.id, dos = (await convocar(c)).datos.id;
    await cerrarRosario(noche, uno); expect(await cogidos(uno)).toEqual([]);
    await poner(dos, 'cerrado_en = ?', new Date().toISOString()); expect(await cogidos(dos)).toHaveLength(1);
    await cerrarVencidos(noche); expect(await cogidos(dos)).toEqual([]);
  });
  it('si el Rosario se cierra justo mientras alguien marca el suyo como rezado, su misterio cuenta', async () => {
    const a = await miembro('ru-q6', 'Ana'), b = await miembro('ru-q7', 'Luis'), { id } = (await convocar(a)).datos;
    await unirse(b, id);
    const DB = new Proxy(env.DB, { get: (t, k) => k !== 'prepare' ? (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) : q => !q.includes('SET rezado_en') ? t.prepare(q)
      : { bind: (...v) => ({ run: async () => { await cerrarRosario(noche, id); return t.prepare(q).bind(...v).run(); } }) } });
    const r = await llamar(`/api/rosarios/${id}/rezado`, { metodo: 'POST', cookie: b.cookie, cuerpo: { numero: 2 }, entorno: { ...noche, DB } });
    expect(r.estado).toBe(200); expect(r.datos.rezados).toEqual([2]);
    expect(await cogidos(id)).toEqual([{ numero: 2, usuario_id: b.id }]);
  });
  it('los que siguen abiertos no se tocan', async () => {
    const a = await miembro('ru-q5', 'Ana'), { id } = (await convocar(a)).datos;
    await cerrarVencidos(noche); expect(await cogidos(id)).toHaveLength(1);
  });
});

const poned = (m, id, cuerpo) => pedir(`/api/rosarios/${id}/intencion`, m, 'PUT', cuerpo);
const quitar = (m, id) => pedir(`/api/rosarios/${id}/intencion`, m, 'DELETE');

describe('las intenciones de cada uno', () => {
  it('añadir, ver, cambiar sin avisar y retirar', async () => {
    const a = await miembro('ri-a1', 'Ana'), b = await miembro('ri-b1', 'Bea'), c = await miembro('ri-c1');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await unirse(c, id);
    const antes = [(await avisos(a)).length, (await avisos(c)).length];
    const v = (await poned(b, id, { texto: 'Por mi entrevista', anonima: false })).datos;
    expect(v.intenciones.at(-1)).toEqual({ texto: 'Por mi entrevista', autor: 'Bea', mia: true });
    expect((await ver(c, id)).datos.intenciones.at(-1)).toEqual({ texto: 'Por mi entrevista', autor: 'Bea', mia: false });
    await poned(b, id, { texto: 'Por mi entrevista del lunes', anonima: true });
    expect((await ver(c, id)).datos.intenciones.at(-1)).toEqual({ texto: 'Por mi entrevista del lunes', autor: null, mia: false });
    expect([(await avisos(a)).length, (await avisos(c)).length]).toEqual(antes);
    await quitar(b, id);
    expect((await ver(c, id)).datos.intenciones).toHaveLength(1);
  });

  it('se guarda cifrada y atada a su persona', async () => {
    const a = await miembro('ri-a2', 'Ana'), b = await miembro('ri-b2'), c = await miembro('ri-c2');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await unirse(c, id);
    await poned(b, id, { texto: 'Por mi entrevista', anonima: false });
    const { intencion } = await env.DB.prepare('SELECT intencion FROM rosario_unidos WHERE rosario_id = ? AND usuario_id = ?').bind(id, b.id).first();
    expect(intencion.startsWith('v2.')).toBe(true);
    expect(intencion).not.toContain('entrevista');
    await env.DB.prepare('UPDATE rosario_unidos SET intencion = ? WHERE rosario_id = ? AND usuario_id = ?').bind(intencion, id, c.id).run();
    await quitar(b, id);
    expect((await ver(a, id)).datos.intenciones.map(i => i.texto)).toEqual(['Por mi madre, que la operan el jueves']);
  });

  it('texto vacío o largo, sin unirse, el convocante y cerrado no valen', async () => {
    const a = await miembro('ri-a3', 'Ana'), b = await miembro('ri-b3'), c = await miembro('ri-c3');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    expect((await poned(b, id, { texto: '', anonima: false })).datos.error).toBe('texto');
    expect((await poned(b, id, { texto: 'x'.repeat(281), anonima: false })).datos.error).toBe('texto');
    expect((await poned(c, id, { texto: 'Hola', anonima: false })).datos.error).toBe('no-unido');
    expect((await poned(a, id, { texto: 'Hola', anonima: false })).datos.error).toBe('propia');
    await poner(id, 'cerrado_en = ?', new Date().toISOString());
    expect((await poned(b, id, { texto: 'Hola', anonima: false })).datos.error).toBe('cerrado');
    expect((await quitar(b, id)).datos.error).toBe('cerrado');
  });

  it('todas pesan igual: en orden de llegada y con el mismo formato', async () => {
    const a = await miembro('ri-a4', 'Ana'), b = await miembro('ri-b4', 'Bea'), c = await miembro('ri-c4', 'Carlos');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await unirse(c, id);
    await poned(c, id, { texto: 'Por mi hijo', anonima: false });
    await poned(b, id, { texto: 'Por mi trabajo', anonima: false });
    const ints = (await ver(a, id)).datos.intenciones;
    expect(ints.map(i => i.texto)).toEqual(['Por mi madre, que la operan el jueves', 'Por mi hijo', 'Por mi trabajo']);
    for (const i of ints) expect(Object.keys(i).sort()).toEqual(['autor', 'mia', 'texto']);
  });
});

import { sumarHorasDeDia } from '../../worker/rosario-tiempo.js';
const ayuda = (m, id) => pedir(`/api/rosarios/${id}/ayuda`, m, 'POST', {});
const alargar = (m, id, horas = 24) => pedir(`/api/rosarios/${id}/alargar`, m, 'POST', { horas });

describe('lo que puede hacer quien convoca', () => {
  it('solo quien convoca ve cuántos quedan', async () => {
    const a = await miembro('rc-a1', 'Ana'), b = await miembro('rc-b1');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await rezar(b, id, 2);
    expect((await ver(b, id)).datos).not.toHaveProperty('convoca');
    expect((await ver(a, id)).datos.convoca.quedan).toBe(4);
  });

  it('pedir ayuda una vez al día ofrece lo pendiente y avisa', async () => {
    const a = await miembro('rc-a2', 'Ana'), b = await miembro('rc-b2'), c = await miembro('rc-c2');
    const { id } = (await convocar(a, { para: { personas: [b.id, c.id] } })).datos;
    await unirse(b, id); await unirse(c, id);   // b el 2, c el 3
    expect((await cambiar(b, id, 3)).datos.error).toBe('ocupado');
    const v = (await ayuda(a, id)).datos;
    expect(v.convoca.puede_ayuda).toBe(false);
    expect((await cambiar(b, id, 3)).estado).toBe(200);
    expect((await avisos(b)).at(-1)).toEqual({ cuerpo: 'Ana pide ayuda para terminar el Rosario. ¿Rezas un misterio más? 📿', destino: `rosario:${id}` });
    expect((await avisos(a)).map(x => x.cuerpo)).not.toContain('Ana pide ayuda para terminar el Rosario. ¿Rezas un misterio más? 📿');
    const r = await ayuda(a, id);
    expect(r.estado).toBe(429);
    expect(r.datos.error).toBe('ayuda-hoy');
    const g = await miembro('rc-g2'), h = await miembro('rc-h2');
    const anon = (await convocar(g, { anonima: true, para: { personas: [h.id] } })).datos.id;
    await ayuda(g, anon);
    expect((await avisos(h)).at(-1).cuerpo).toBe('Alguien de la familia pide ayuda para terminar el Rosario. ¿Rezas un misterio más? 📿');
  });

  it('pedir ayuda o alargar no siendo el autor no vale', async () => {
    const a = await miembro('rc-a3', 'Ana'), b = await miembro('rc-b3');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id);
    for (const r of [await ayuda(b, id), await alargar(b, id)]) { expect(r.estado).toBe(403); expect(r.datos.error).toBe('no-tuyo'); }
  });

  it('alargar una sola vez, y nunca cerrado', async () => {
    const a = await miembro('rc-a4', 'Ana');
    const { id } = (await convocar(a)).datos;
    const antes = (await ver(a, id)).datos.cierre_en;
    const v = (await alargar(a, id, 24)).datos;
    expect(v.cierre_en).toBe(sumarHorasDeDia(new Date(antes), 24).toISOString());
    expect(v.convoca.puede_alargar).toBe(false);
    const r = await alargar(a, id, 72);
    expect(r.estado).toBe(409);
    expect(r.datos.error).toBe('ya-alargado');
    expect((await alargar(a, id, 48)).datos.error).toBe('horas');
    const otroR = (await convocar(a)).datos.id;
    await poner(otroR, 'cerrado_en = ?', new Date().toISOString());
    expect((await alargar(a, otroR)).datos.error).toBe('cerrado');
  });
});

describe('revisión final', () => {
  const enCola = async id => (await env.DB.prepare('SELECT COUNT(*) AS n FROM avisos_pendientes WHERE destino = ?').bind(`rosario:${id}`).first()).n;

  it('retirar la petición borra los avisos del Rosario que esperaban a la mañana', async () => {
    const a = await miembro('rf-a1', 'Ana'), b = await miembro('rf-b1');
    const { id, peticion_id } = (await convocar(a, { para: { personas: [b.id] } })).datos;
    expect(await enCola(id)).toBe(1);
    await pedir(`/api/peticiones/${peticion_id}`, a, 'DELETE');
    expect(await enCola(id)).toBe(0);
  });

  it('darse de baja quien convoca borra sus avisos en cola', async () => {
    const a = await miembro('rf-a2', 'Ana'), b = await miembro('rf-b2');
    const { id } = (await convocar(a, { para: { personas: [b.id] } })).datos;
    expect((await pedir('/api/yo', a, 'DELETE')).estado).toBe(204);
    expect(await enCola(id)).toBe(0);
  });

  it('cambiar un misterio no suelta los demás que tengo', async () => {
    const a = await miembro('rf-a3', 'Ana'), b = await miembro('rf-b3');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await otro(b, id);   // b tiene el 2 y el 3
    const v = (await pedir(`/api/rosarios/${id}/misterio`, b, 'POST', { de: 2, numero: 5 })).datos;
    expect(v.mis.map(m => m.numero)).toEqual([3, 5]);
    expect((await pedir(`/api/rosarios/${id}/misterio`, b, 'POST', { numero: 4 })).datos.error).toBe('de');
  });
});

describe('hora de cierre prevista', () => {
  it('coincide con la de convocar y rechaza lo que no vale', async () => {
    const a = await miembro('rp-a1', 'Ana');
    const r = await pedir('/api/rosarios/plazo?horas=24', a);
    expect(r.estado).toBe(200);
    const { cierre_en } = (await ver(a, (await convocar(a)).datos.id)).datos;
    expect(Math.abs(Date.parse(r.datos.cierre) - Date.parse(cierre_en))).toBeLessThan(60000);
    expect((await pedir('/api/rosarios/plazo?horas=48', a)).datos.error).toBe('plazo');
    expect((await pedir('/api/rosarios/plazo?fecha=2020-01-01', a)).datos.error).toBe('plazo');
    expect((await llamar('/api/rosarios/plazo?horas=24', { entorno: noche })).estado).toBe(401);
  });
});

describe('la lista de Rosarios: avance para todos y memoria (Juan, 23 dic)', () => {
  it('todos ven «3 de 5»: cuántos se han rezado y cuáles he rezado yo', async () => {
    const a = await miembro('rl-a1', 'Ana'), b = await miembro('rl-b1'), c = await miembro('rl-c1');
    const { id } = (await convocar(a)).datos;
    await unirse(b, id); await unirse(c, id);
    await rezar(a, id, 1); await rezar(b, id, 2); await rezar(c, id, 3);
    const deB = (await pedir('/api/rosarios', b)).datos.find(x => x.id === id);
    expect(deB).toMatchObject({ rezados: 3, misterios: 5, mis_rezados: [2], misterio_pendiente: false });
    const deA = (await pedir('/api/rosarios', a)).datos.find(x => x.id === id);
    expect(deA.mis_rezados).toEqual([1]);
  });

  it('sin nombre: la lista no delata a quien convoca', async () => {
    const a = await miembro('rl-a2', 'Ana'), b = await miembro('rl-b2');
    const { id } = (await convocar(a, { anonima: true })).datos;
    const x = (await pedir('/api/rosarios', b)).datos.find(y => y.id === id);
    expect(x.autor).toBeNull();
    expect(JSON.stringify(x)).not.toContain('Ana');
  });

  it('?cerrados=1 da la memoria: solo los terminados, también los antiguos, y nunca los que no veo', async () => {
    const a = await miembro('rl-a3', 'Ana'), b = await miembro('rl-b3'), c = await miembro('rl-c3');
    const abierto = (await convocar(a)).datos.id;
    const viejo = (await convocar(a, { para: { personas: [b.id] } })).datos.id;
    await unirse(b, viejo); await rezar(b, viejo, 2);
    await cerrarRosario(env, viejo);
    await env.DB.prepare('UPDATE rosarios SET cerrado_en = ? WHERE id = ?').bind(new Date(Date.now() - 40 * 864e5).toISOString(), viejo).run();
    const memB = (await pedir('/api/rosarios?cerrados=1', b)).datos;
    expect(memB.map(x => x.id)).toContain(viejo);
    expect(memB.map(x => x.id)).not.toContain(abierto);
    expect(memB.find(x => x.id === viejo)).toMatchObject({ abierto: false, rezados: 1, mis_rezados: [2] });
    expect((await pedir('/api/rosarios?cerrados=1', c)).datos.map(x => x.id)).not.toContain(viejo);
    expect((await pedir('/api/rosarios', b)).datos.map(x => x.id)).not.toContain(viejo);
  });
});

describe('ofrecer un Rosario por la petición de otro (A44)', () => {
  const pide = async (m, extra = {}) => (await pedir('/api/peticiones', m, 'POST', { estado: 'pide', texto: 'Por mi hermano', para: { todos: true }, anonima: false, ...extra })).datos.id;
  const ofrecer = (m, peticion, extra = {}) => pedir('/api/rosarios', m, 'POST', { peticion, misterios: 5, serie: 'gozosos', plazo: { horas: 24 }, ...extra });

  it('lo ve quien ya veía la petición, se dice quién lo ofrece y manda quien lo ofrece', async () => {
    const a = await miembro('of-a1', 'Ana'), b = await miembro('of-b1', 'Bea'), c = await miembro('of-c1', 'Carlos'), x = await miembro('of-x1', 'Ximena');
    const p = await pide(a, { para: { personas: [b.id, c.id] }, anonima: true });
    await env.DB.prepare('DELETE FROM avisos_pendientes').run();
    expect((await ofrecer(x, p)).estado).toBe(404);
    const r = await ofrecer(b, p);
    expect(r).toMatchObject({ estado: 201, datos: { peticion_id: p } });
    const texto = 'Bea te invita a rezar un Rosario 📿', destino = `rosario:${r.datos.id}`;
    expect(await avisos(a)).toEqual([{ cuerpo: 'Bea ofrece un Rosario por lo que pides 📿', destino }]); expect(await avisos(c)).toEqual([{ cuerpo: texto, destino }]); expect(await avisos(b)).toEqual([]);
    const vb = (await ver(b, r.datos.id)).datos;
    expect(vb).toMatchObject({ mio: true, propia: false, de_otro: true, ofrece: 'Bea', autor: null, unido: true, convoca: { quedan: 5 } });
    expect(vb.intenciones).toEqual([{ texto: 'Por mi hermano', autor: null, mia: false }]);
    const va = (await ver(a, r.datos.id)).datos;
    expect(va).toMatchObject({ mio: false, propia: true, ofrece: 'Bea' }); expect(va).not.toHaveProperty('convoca');
    expect(JSON.stringify((await ver(c, r.datos.id)).datos)).not.toContain('Ana');   // la petición sigue siendo anónima
    expect((await pedir(`/api/rosarios/${r.datos.id}/ayuda`, a, 'POST', {})).estado).toBe(403);
    expect((await pedir(`/api/rosarios/${r.datos.id}/ayuda`, b, 'POST', {})).estado).toBe(200);
    expect((await avisos(a)).at(-1).cuerpo).toContain('Bea pide ayuda'); expect(await avisos(b)).toEqual([]);
    await pedir(`/api/rosarios/${r.datos.id}/unirse`, a, 'POST', {});
    expect((await avisos(b)).at(-1).cuerpo).toBe('Alguien de la familia se ha unido a tu Rosario 📿');   // pidió sin nombre: tampoco sale en el aviso
    expect((await pedir(`/api/rosarios/${r.datos.id}/intencion`, a, 'PUT', { texto: 'Otra' })).datos.error).toBe('propia');
    expect((await pedir(`/api/rosarios/${r.datos.id}/intencion`, b, 'PUT', { texto: 'Por mi trabajo' })).estado).toBe(200);
    expect((await pedir(`/api/peticiones/${p}`, c)).datos).toMatchObject({ rosario_id: r.datos.id, novena: null });
  });

  it('quien pidió sabe que es por lo suyo, también con «Solo lo que me piden a mí»; con «Nada», no', async () => {
    const a = await miembro('of-a5', 'Ana'), b = await miembro('of-b5', 'Bea'), c = await miembro('of-c5', 'Carlos'), n = await miembro('of-n5', 'Nuria');
    const deA = await pide(a), deN = await pide(n);
    await env.DB.prepare("UPDATE usuarios SET avisos = 'mio' WHERE id = ?").bind(a.id).run();
    await env.DB.prepare("UPDATE usuarios SET avisos = 'nada' WHERE id = ?").bind(n.id).run();
    await env.DB.prepare('DELETE FROM avisos_pendientes').run();
    const { id } = (await ofrecer(b, deA)).datos;
    expect(await avisos(a)).toEqual([{ cuerpo: 'Bea ofrece un Rosario por lo que pides 📿', destino: `rosario:${id}` }]);
    expect(await avisos(c)).toEqual([{ cuerpo: 'Bea invita a rezar un Rosario 📿', destino: `rosario:${id}` }]);
    await ofrecer(b, deN);
    expect(await avisos(n)).toEqual([]);
  });

  // Un Rosario de b por la petición de a, con los misterios que se digan ya rezados, que llega a su plazo.
  const terminar = async (a, b, rezados, antes = async () => {}) => {
    const { id } = (await ofrecer(b, await pide(a))).datos;
    await antes(id);
    const ya = new Date().toISOString();
    for (let i = 1; i <= rezados; i++) await env.DB.prepare('INSERT INTO rosario_misterios (rosario_id, numero, usuario_id, asignado_en, rezado_en) VALUES (?1, ?2, ?3, ?4, ?4) ON CONFLICT DO UPDATE SET rezado_en = ?4').bind(id, i, b.id, ya).run();
    await env.DB.prepare('DELETE FROM avisos_pendientes').run();
    await env.DB.prepare('UPDATE rosarios SET cierre_en = ? WHERE id = ?').bind('2020-01-01T10:00:00.000Z', id).run();
    await cerrarVencidos(noche);
    return id;
  };

  it('al terminar, quien pidió sabe cuánto se ha rezado por él, aunque no se haya unido', async () => {
    const a = await miembro('of-a6', 'Ana'), b = await miembro('of-b6', 'Bea');
    const id = await terminar(a, b, 5);
    expect(await avisos(a)).toEqual([{ cuerpo: 'Entre todos hemos rezado 5 misterios por ti 📿', destino: `rosario:${id}` }]);
    expect((await avisos(b)).map(x => x.cuerpo)).toEqual(['¡Rosario completo! Entre todos habéis rezado los 5 misterios 📿']);
    await terminar(a, b, 1);
    expect((await avisos(a)).map(x => x.cuerpo)).toEqual(['Entre todos hemos rezado 1 misterio por ti 📿']);
  });

  it('al terminar, si quien pidió se había unido recibe un solo aviso; si no se ha rezado nada, ninguno', async () => {
    const a = await miembro('of-a7', 'Ana'), b = await miembro('of-b7', 'Bea');
    await terminar(a, b, 2, id => pedir(`/api/rosarios/${id}/unirse`, a, 'POST', {}));
    expect((await avisos(a)).map(x => x.cuerpo)).toEqual(['Entre todos hemos rezado 2 misterios por ti 📿']);
    await terminar(a, b, 0);
    expect(await avisos(a)).toEqual([]);
  });

  it('una petición, un Rosario: el segundo lleva al que hay y nada se borra', async () => {
    const a = await miembro('of-a2', 'Ana'), b = await miembro('of-b2', 'Bea');
    const p = await pide(a), { id } = (await ofrecer(b, p)).datos;
    expect(await ofrecer(a, p)).toMatchObject({ estado: 409, datos: { error: 'ya-hay', id } });
    expect((await pedir(`/api/peticiones/${p}`, a)).estado).toBe(200);
    const dos = await pide(a), tres = await pide(a);
    const [x, y] = await Promise.all([ofrecer(a, dos), ofrecer(b, dos)]);
    expect([x.estado, y.estado].sort()).toEqual([201, 409]);
    await pide(b).then(q => ofrecer(b, q)); expect((await ofrecer(b, tres)).datos.error).toBe('muchos-rosarios');
    expect((await pedir(`/api/peticiones/${tres}`, a)).estado).toBe(200);
  });

  it('quien la escribió lo ofrece como suyo; en gracias o en reposo ya no se ofrece', async () => {
    const a = await miembro('of-a3', 'Ana'), b = await miembro('of-b3', 'Bea');
    const p = await pide(a, { anonima: true }); await env.DB.prepare('DELETE FROM avisos_pendientes').run();
    const { id } = (await ofrecer(a, p)).datos, v = (await ver(b, id)).datos;
    expect(v).not.toHaveProperty('de_otro'); expect(v.autor).toBe(null); expect((await avisos(b))[0].cuerpo).toBe('Alguien de la familia invita a rezar un Rosario 📿');
    const g = await pide(a); await pedir(`/api/peticiones/${g}/gracias`, a, 'POST', {});
    expect((await ofrecer(b, g)).datos.error).toBe('no-pide');
    expect((await ofrecer(b, 'x')).estado).toBe(404);
  });

  it('si quien lo ofreció se va, lo rezado sigue y no se le atribuye a otra persona', async () => {
    const a = await miembro('of-a4', 'Ana'), b = await miembro('of-b4', 'Bea'), c = await miembro('of-c4', 'Carlos');
    const p = await pide(a); await env.DB.prepare('DELETE FROM avisos_pendientes').run();
    const { id } = (await ofrecer(b, p)).datos;
    await pedir(`/api/rosarios/${id}/unirse`, c, 'POST', {});
    await env.DB.prepare('DELETE FROM usuarios WHERE id = ?').bind(b.id).run();
    expect((await ver(c, id)).datos).toMatchObject({ unido: true, de_otro: true, ofrece: null, autor: 'Ana' });
    expect((await ver(a, id)).datos.mio).toBe(false); expect(await avisos(a)).toEqual([]);
  });
});
