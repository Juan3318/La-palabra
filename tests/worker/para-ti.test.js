import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
const publicar = (cookie, cuerpo) => pedir('/api/peticiones', cookie, 'POST', { estado: 'pide', anonima: false, para: { todos: true }, texto: 'Por algo', ...cuerpo });
const paraTi = async cookie => (await pedir('/api/para-ti', cookie)).datos;

describe('para ti', () => {
  it('velas en lo mío, peticiones que me llegan, gracias de lo que acompañé y quien me tiene presente', async () => {
    const a = await miembro('g-pt-a1', 'Ana'), b = await miembro('g-pt-a2', 'Bea');
    const deA = (await publicar(a.cookie, { texto: 'Por mi entrevista de trabajo del jueves' })).datos.id;
    await pedir(`/api/peticiones/${deA}/vela`, b.cookie, 'POST', {});
    const deB = (await publicar(b.cookie, { texto: 'Por mi hijo', para: { personas: [a.id] } })).datos.id;
    await pedir(`/api/peticiones/${deB}/vela`, a.cookie, 'POST', {});
    await pedir(`/api/peticiones/${deB}/gracias`, b.cookie, 'POST', { respuesta: '¡Bien!' });
    expect((await pedir('/api/presente', b.cookie, 'POST', { a: a.id })).estado).toBe(204);

    const r = await paraTi(a.cookie);
    const tipo = t => r.items.filter(i => i.tipo === t);
    expect(tipo('vela')[0]).toMatchObject({ quien: 'Bea', peticion_id: deA, texto: 'Por mi entrevista de trabajo del jueves', nueva: true });
    expect(tipo('peticion').map(i => i.peticion_id)).toContain(deB);
    expect(tipo('gracias')[0]).toMatchObject({ peticion_id: deB, quien: 'Bea' });
    expect(tipo('presente')[0]).toMatchObject({ quien: 'Bea' });
    expect(tipo('presente')[0].texto).toBeUndefined();
    expect(r.nuevas).toBe(r.items.filter(i => i.nueva).length);
    expect(r.nuevas).toBeGreaterThanOrEqual(4);
    // lo propio no llega como petición nueva
    expect(tipo('peticion').map(i => i.peticion_id)).not.toContain(deA);
  });

  it('tras «visto», nada es nuevo', async () => {
    const a = await miembro('g-pt-b1'), b = await miembro('g-pt-b2');
    await publicar(b.cookie, { para: { personas: [a.id] } });
    expect((await paraTi(a.cookie)).nuevas).toBeGreaterThan(0);
    expect((await pedir('/api/para-ti/visto', a.cookie, 'POST', {})).estado).toBe(204);
    const r = await paraTi(a.cookie);
    expect(r.nuevas).toBe(0); expect(r.items.every(i => !i.nueva)).toBe(true);
  });

  it('lo de un grupo no llega a quien no está, y lo anónimo llega sin nombre', async () => {
    const a = await miembro('g-pt-c1', 'Autoraoculta'), b = await miembro('g-pt-c2'), c = await miembro('g-pt-c3');
    const g = (await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'Solo B', miembros: [b.id] })).datos.id;
    const priv = (await publicar(a.cookie, { para: { grupo: g } })).datos.id;
    const anon = (await publicar(a.cookie, { anonima: true, texto: 'Sin nombre' })).datos.id;
    expect((await paraTi(c.cookie)).items.map(i => i.peticion_id)).not.toContain(priv);
    const deB = await paraTi(b.cookie);
    expect(deB.items.map(i => i.peticion_id)).toContain(priv);
    expect(deB.items.find(i => i.peticion_id === anon).quien).toBeNull();
    for (const r of [deB, await paraTi(c.cookie)]) {
      const anonimas = r.items.filter(i => i.peticion_id === anon);
      expect(JSON.stringify(anonimas)).not.toContain('Autoraoculta');
    }
  });

  it('lo de hace más de 30 días ya no aparece', async () => {
    const a = await miembro('g-pt-d1'), b = await miembro('g-pt-d2');
    const id = (await publicar(b.cookie, { para: { personas: [a.id] } })).datos.id;
    await env.DB.prepare("UPDATE peticiones SET creada_en = '2000-01-01T00:00:00Z' WHERE id = ?").bind(id).run();
    expect((await paraTi(a.cookie)).items.map(i => i.peticion_id)).not.toContain(id);
  });

  it('«Te tengo presente»: a un miembro, una vez al día, sin texto', async () => {
    const a = await miembro('g-pt-e1'), b = await miembro('g-pt-e2');
    await pedir('/api/presente', a.cookie, 'POST', { a: b.id, motivo: 'no debe guardarse' });
    await pedir('/api/presente', a.cookie, 'POST', { a: b.id });
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM presentes WHERE de_id = ? AND a_id = ?').bind(a.id, b.id).first()).n).toBe(1);
    const columnas = (await env.DB.prepare('PRAGMA table_info(presentes)').all()).results.map(c => c.name).sort();
    expect(columnas).toEqual(['a_id', 'creado_en', 'de_id', 'id']);
    for (const a2 of [a.id, 999999, 'x'])
      expect(await pedir('/api/presente', a.cookie, 'POST', { a: a2 })).toMatchObject({ estado: 400, datos: { error: 'miembros' } });
  });
});
