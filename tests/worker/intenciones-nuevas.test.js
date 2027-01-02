// Una intención nueva en un Rosario o una novena (T154; Juan, 2 ene 2027, A158 y A159).
// El aviso se lee con un «enviar» de prueba; la hora de Madrid la fija AVISOS_HORA.
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';
import { avisarIntenciones } from '../../worker/intenciones-nuevas.js';

const textos = { fetch: async req => {
  const id = new URL(req.url ?? req).pathname.match(/^\/data\/novenas\/([a-z-]+)\.json$/)?.[1];
  const nombre = { 'por-una-intencion': 'Novena por una intención' }[id] || 'Novena de Navidad';
  return id ? Response.json({ id, nombre, revisado: true }) : new Response('no', { status: 404 });
} };
const dia = { ...env, AVISOS_HORA: '10', NOVENAS_HOY: '2026-12-18', ASSETS: textos }, noche = { ...dia, AVISOS_HORA: '23' };
const pedir = (m, ruta, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie: m.cookie, cuerpo, entorno: dia });
const hace = min => new Date(Date.now() - min * 6e4).toISOString();
let enviados;
const enviar = async (_env, lista) => { enviados.push(...lista); };
const de = m => enviados.filter(x => x.a === m.id).map(x => x.cuerpo);
const vuelta = (e = dia) => avisarIntenciones(e, enviar);
beforeEach(() => { enviados = []; });

async function rosario(a, extra = {}) {
  const r = await pedir(a, '/api/rosarios', 'POST', { texto: 'Por mi madre, que la operan el jueves', para: { todos: true }, anonima: false,
    misterios: 5, serie: 'dolorosos', plazo: { horas: 24 }, ...extra });
  await env.DB.prepare('UPDATE rosarios SET inicio_en = ? WHERE id = ?').bind(hace(300), r.datos.id).run();
  return r.datos.id;
}
const unirse = (m, id) => pedir(m, `/api/rosarios/${id}/unirse`, 'POST');
const intencion = async (m, id, texto, anonima = false, min = 30) => {
  await pedir(m, `/api/rosarios/${id}/intencion`, 'PUT', { texto, anonima });
  await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(hace(min), id, m.id).run();
};

describe('el aviso de una intención nueva en un Rosario', () => {
  it('llega a los unidos y a quien lo pidió, nunca a quien la escribió, sin decir qué ni quién', async () => {
    const a = await miembro('in-a1', 'Ana'), b = await miembro('in-b1', 'Bea'), c = await miembro('in-c1', 'Carlos');
    const id = await rosario(a);
    await unirse(b, id); await unirse(c, id);
    await intencion(b, id, 'Por mi hermano, que busca trabajo');
    await vuelta();
    expect(de(c)).toEqual(['Ha llegado una intención nueva al Rosario que pidió Ana. Queda en manos de María 🌹']);
    expect(de(a)).toEqual(['Ha llegado una intención nueva a tu Rosario. Queda en manos de María 🌹']);
    expect(de(b)).toEqual([]);
    expect(enviados.every(x => x.nivel === 'mio' && x.destino === `rosario:${id}`)).toBe(true);
    expect(JSON.stringify(enviados)).not.toMatch(/hermano|Bea/);
  });

  it('como mucho uno cada 3 horas; varias en ese rato van en un solo aviso', async () => {
    const a = await miembro('in-a2', 'Ana'), b = await miembro('in-b2'), c = await miembro('in-c2'), d = await miembro('in-d2');
    const id = await rosario(a);
    for (const m of [b, c, d]) await unirse(m, id);
    await intencion(b, id, 'Por la paz');
    await vuelta(); expect(de(d)).toHaveLength(1);
    await intencion(c, id, 'Por los enfermos');
    await vuelta(); expect(de(d)).toHaveLength(1);   // dentro de las 3 horas, nada
    await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ? WHERE id = ?').bind(hace(200), id).run();
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(hace(250), id, b.id).run();   // ya avisada
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(hace(100), id, c.id).run();
    await intencion(d, id, 'Por mi abuela', false, 60);
    await vuelta();
    expect(de(a).at(-1)).toBe('Han llegado 2 intenciones nuevas a tu Rosario. Quedan en manos de María 🌹');
    expect(de(b).at(-1)).toBe('Han llegado 2 intenciones nuevas al Rosario que pidió Ana. Quedan en manos de María 🌹');
    expect(de(c).at(-1)).toBe('Ha llegado una intención nueva al Rosario que pidió Ana. Queda en manos de María 🌹');   // la suya no se la cuenta
    expect(de(d)).toHaveLength(2);   // d escribió la otra: le llega la de c
  });

  it('no sale en el momento de escribir: espera a que pasen 20 minutos', async () => {
    const a = await miembro('in-a3', 'Ana'), b = await miembro('in-b3');
    const id = await rosario(a);
    await unirse(b, id); await intencion(b, id, 'Por mi hijo', false, 5);
    await vuelta(); expect(enviados).toEqual([]);
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ?').bind(hace(25), id).run();
    await vuelta(); expect(de(a)).toHaveLength(1);
  });

  it('de noche no sale ni se encola; a las 8:00 se vuelve a mirar, y si se retiró, no suena', async () => {
    const a = await miembro('in-a4', 'Ana'), b = await miembro('in-b4');
    const id = await rosario(a);
    await unirse(b, id); await intencion(b, id, 'Por mi hijo');
    await vuelta(noche); expect(enviados).toEqual([]);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM avisos_pendientes WHERE usuario_id = ?').bind(a.id).first()).n).toBe(0);
    await pedir(b, `/api/rosarios/${id}/intencion`, 'DELETE');
    await vuelta(); expect(enviados).toEqual([]);
  });

  it('si lo pidió sin su nombre, no se nombra; con el Rosario cerrado, no se avisa', async () => {
    const a = await miembro('in-a5', 'Ana'), b = await miembro('in-b5'), c = await miembro('in-c5');
    const id = await rosario(a, { anonima: true });
    await unirse(b, id); await unirse(c, id); await intencion(b, id, 'Por mi hijo');
    await vuelta();
    expect(de(c)).toEqual(['Ha llegado una intención nueva a un Rosario en el que estás. Queda en manos de María 🌹']);
    expect(JSON.stringify(enviados)).not.toContain('Ana');
    const otro = await rosario(await miembro('in-a6', 'Eva')); await unirse(b, otro); await unirse(c, otro); await intencion(b, otro, 'Por la paz');
    await env.DB.prepare('UPDATE rosarios SET cerrado_en = ? WHERE id = ?').bind(hace(1), otro).run();
    enviados = []; await vuelta(); expect(enviados).toEqual([]);
  });

  it('«recién llegada»: solo con la fecha que manda el móvil, nunca la propia, y la lista dice solo sí o no', async () => {
    const a = await miembro('in-a7', 'Ana'), b = await miembro('in-b7'), c = await miembro('in-c7');
    const id = await rosario(a);
    await unirse(b, id); await unirse(c, id); await intencion(b, id, 'Por mi hijo');
    const ints = async (m, q = '') => (await pedir(m, `/api/rosarios/${id}${q}`)).datos.intenciones;
    expect((await ints(c)).some(i => 'nueva' in i)).toBe(false);   // sin fecha, nada es «recién llegada»
    expect((await ints(c, `?visto=${hace(60)}`)).find(i => i.texto === 'Por mi hijo').nueva).toBe(true);
    expect((await ints(c, `?visto=${hace(1)}`)).some(i => i.nueva)).toBe(false);
    expect((await ints(b, `?visto=${hace(60)}`)).some(i => i.nueva)).toBe(false);   // la mía, nunca
    expect((await ints(c, '?visto=ayer')).some(i => i.nueva)).toBe(false);
    const lista = async (m, v) => (await pedir(m, `/api/rosarios?vistos=${encodeURIComponent(JSON.stringify(v))}`)).datos.find(x => x.id === id);
    expect((await lista(c, { [id]: hace(60) })).intencion_nueva).toBe(true);
    expect(await lista(c, { [id]: hace(1) })).not.toHaveProperty('intencion_nueva');
    expect(await lista(c, {})).not.toHaveProperty('intencion_nueva');
    expect(JSON.stringify(await pedir(c, `/api/rosarios/${id}?visto=${hace(60)}`))).not.toMatch(/intencion_en/);
  });
});

describe('el aviso de una intención nueva en una novena', () => {
  it('llega a los demás con el nombre de la novena, nunca con la intención por la que se reza', async () => {
    const a = await miembro('in-na1', 'Ana'), b = await miembro('in-nb1', 'Bea'), c = await miembro('in-nc1');
    const r = await pedir(a, '/api/novenas', 'POST', { texto: 'Por mi padre, que lo operan', para: { todos: true }, anonima: false, empieza: '2026-12-19' });
    const clave = r.datos.clave;
    await env.DB.prepare('UPDATE novenas SET creada_en = ? WHERE clave = ?').bind(hace(300), clave).run();
    await pedir(b, `/api/novenas/${clave}/unirme`, 'POST'); await pedir(c, `/api/novenas/${clave}/unirme`, 'POST');
    await pedir(b, `/api/novenas/${clave}/intencion`, 'PUT', { texto: 'Por la paz en casa', anonima: true });
    await env.DB.prepare('UPDATE novena_miembros SET intencion_en = ? WHERE usuario_id = ?').bind(hace(30), b.id).run();
    await vuelta();
    expect(de(c)).toEqual(['Ha llegado una intención nueva a la novena por una intención. La rezamos juntos estos días 🌹']);
    expect(de(b)).toEqual([]);
    expect(de(a)).toHaveLength(1);
    expect(JSON.stringify(enviados)).not.toMatch(/padre|paz en casa|Bea/);
    const nov = async v => (await pedir(c, `/api/novenas?vistos=${encodeURIComponent(JSON.stringify(v))}`)).datos.find(n => n.clave === clave);
    const x = await nov({ [clave]: hace(60) });
    expect(x.intencion_nueva).toBe(true);
    expect(x.intenciones.find(i => i.texto === 'Por la paz en casa').nueva).toBe(true);
    expect(await nov({})).not.toHaveProperty('intencion_nueva');
  });
});
