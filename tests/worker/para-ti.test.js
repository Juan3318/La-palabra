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

  it('ver cada lista apaga solo lo suyo, nunca las velas ni «te tengo presente»', async () => {
    const a = await miembro('g-pt-l1'), b = await miembro('g-pt-l2');
    const mia = (await publicar(a.cookie, { texto: 'Lo mío' })).datos.id;
    await pedir(`/api/peticiones/${mia}/vela`, b.cookie, 'POST', {});
    await pedir('/api/presente', b.cookie, 'POST', { a: a.id });
    await publicar(b.cookie, { texto: 'Lo de Bea' });
    await publicar(b.cookie, { estado: 'gracias', texto: 'Gracias de Bea' });
    expect((await pedir('/api/para-ti/visto', a.cookie, 'POST', { que: 'peticiones' })).estado).toBe(204);
    let r = await paraTi(a.cookie);
    const nuevos = () => r.items.filter(i => i.nueva).map(i => i.texto || i.tipo).sort();
    // la acción de gracias aún no se ha visto
    expect(nuevos()).toEqual(['Gracias de Bea', 'Lo mío', 'presente']);
    expect((await pedir('/api/para-ti/visto', a.cookie, 'POST', { que: 'gracias' })).estado).toBe(204);
    r = await paraTi(a.cookie);
    expect(nuevos()).toEqual(['Lo mío', 'presente']);   // la vela en «Lo mío» y «te tengo presente» siguen
    expect(r.nuevas).toBe(2);
  });

  it('abrir mi petición apaga solo sus velas', async () => {
    const a = await miembro('g-pt-v1'), b = await miembro('g-pt-v2');
    const una = (await publicar(a.cookie, { texto: 'Una' })).datos.id;
    const otra = (await publicar(a.cookie, { texto: 'Otra' })).datos.id;
    await pedir(`/api/peticiones/${una}/vela`, b.cookie, 'POST', {});
    await pedir(`/api/peticiones/${otra}/vela`, b.cookie, 'POST', {});
    expect((await pedir(`/api/peticiones/${una}/visto`, a.cookie, 'POST', {})).estado).toBe(204);
    const r = await paraTi(a.cookie);
    const velas = r.items.filter(i => i.tipo === 'vela');
    expect(velas.find(i => i.peticion_id === una).nueva).toBe(false);
    expect(velas.find(i => i.peticion_id === otra).nueva).toBe(true);
    // una vela posterior vuelve a ser nueva
    const c = await miembro('g-pt-v3');
    await pedir(`/api/peticiones/${una}/vela`, c.cookie, 'POST', {});
    expect((await paraTi(a.cookie)).items.find(i => i.tipo === 'vela' && i.peticion_id === una && i.nueva)).toBeTruthy();
  });

  it('solo el autor puede marcar vistas las velas de una petición', async () => {
    const a = await miembro('g-pt-w1'), b = await miembro('g-pt-w2');
    const mia = (await publicar(a.cookie, {})).datos.id;
    expect((await pedir(`/api/peticiones/${mia}/visto`, b.cookie, 'POST', {})).estado).toBe(404);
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

  it('novedades de lo que veo y reacciones a lo mío; abrir mi petición apaga sus reacciones', async () => {
    const a = await miembro('g-pt-nv1', 'Ana'), b = await miembro('g-pt-nv2', 'Bea');
    const id = (await publicar(a.cookie, { texto: 'Por mi padre, que está ingresado' })).datos.id;
    const anon = (await publicar(a.cookie, { texto: 'Algo mío', anonima: true })).datos.id;
    const n = (await pedir(`/api/peticiones/${id}/novedades`, a.cookie, 'POST', { texto: 'Ya está en planta' })).datos.id;
    await pedir(`/api/peticiones/${anon}/novedades`, a.cookie, 'POST', { texto: 'Mejor' });
    const deB = (await paraTi(b.cookie)).items.filter(i => i.tipo === 'novedad');
    expect(deB.find(i => i.peticion_id === id)).toMatchObject({ quien: 'Ana', texto: 'Por mi padre, que está ingresado', nueva: true });
    expect(deB.find(i => i.peticion_id === anon).quien).toBeNull();
    expect(JSON.stringify(deB)).not.toContain('planta');
    expect((await paraTi(a.cookie)).items.filter(i => i.tipo === 'novedad')).toEqual([]);

    await pedir('/api/reacciones', b.cookie, 'PUT', { novedad: n, r: 'rezo' });
    const reac = (await paraTi(a.cookie)).items.find(i => i.tipo === 'reaccion');
    expect(reac).toMatchObject({ quien: 'Bea', r: 'rezo', sobre: 'novedad', peticion_id: id, nueva: true });
    expect((await pedir(`/api/peticiones/${id}/visto`, a.cookie, 'POST', {})).estado).toBe(204);
    expect((await paraTi(a.cookie)).items.find(i => i.tipo === 'reaccion').nueva).toBe(false);
  });
});
