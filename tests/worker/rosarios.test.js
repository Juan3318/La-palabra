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
    expect(lista.find(x => x.id === id)).toEqual({ id, peticion_id, abierto: true, misterio_pendiente: false });
    expect((await pedir('/api/rosarios', a)).datos.find(x => x.id === id).misterio_pendiente).toBe(true);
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
