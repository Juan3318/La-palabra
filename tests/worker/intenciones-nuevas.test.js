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
const intencion = async (m, id, texto, anonima = false, min = 90) => {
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
    await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ? WHERE id = ?').bind(hace(300), id).run();
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(hace(320), id, b.id).run();   // ya avisada
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(hace(100), id, c.id).run();
    await intencion(d, id, 'Por mi abuela', false, 85);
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
    await vuelta(); expect([...de(a), ...de(b)]).toEqual([]);
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ?').bind(hace(90), id).run();
    await vuelta(); expect(de(a)).toHaveLength(1);
  });

  it('de noche no sale ni se encola; a las 8:00 se vuelve a mirar, y si se retiró, no suena', async () => {
    const a = await miembro('in-a4', 'Ana'), b = await miembro('in-b4');
    const id = await rosario(a);
    await unirse(b, id); await intencion(b, id, 'Por mi hijo');
    await vuelta(noche); expect(enviados).toEqual([]);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM avisos_pendientes WHERE usuario_id = ?').bind(a.id).first()).n).toBe(0);
    await pedir(b, `/api/rosarios/${id}/intencion`, 'DELETE');
    await vuelta(); expect([...de(a), ...de(b)]).toEqual([]);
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
    enviados = []; await vuelta(); expect(enviados.filter(x => x.destino === `rosario:${otro}`)).toEqual([]);
  });

  it('lo escrito en los 20 minutos antes de un aviso no se pierde: va en el siguiente', async () => {
    const a = await miembro('in-a8', 'Ana'), b = await miembro('in-b8'), c = await miembro('in-c8'), d = await miembro('in-d8');
    const id = await rosario(a);
    for (const m of [b, c, d]) await unirse(m, id);
    await intencion(b, id, 'Por la paz', false, 90); await intencion(c, id, 'Por los enfermos', false, 10);   // la de Bea cuenta; la de Carlos, aún no
    await vuelta(); expect(de(d)).toEqual(['Ha llegado una intención nueva al Rosario que pidió Ana. Queda en manos de María 🌹']);
    // Cuatro horas después: la de Carlos ya tiene más de 20 minutos y aún no se había contado.
    await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ? WHERE id = ?').bind(hace(300), id).run();
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(hace(320), id, b.id).run();
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(hace(250), id, c.id).run();
    await vuelta(); expect(de(d)).toHaveLength(2);
  });

  it('la respuesta solo puede cambiar a la hora en punto, también en el borde de los 20 minutos', async () => {
    const a = await miembro('in-a10', 'Ana'), b = await miembro('in-b10'), c = await miembro('in-c10');
    const id = await rosario(a);
    await unirse(b, id); await unirse(c, id); await intencion(b, id, 'Por mi hijo', true);
    const si = async () => (await pedir(c, `/api/rosarios/${id}?visto=${hace(300)}`)).datos.intenciones.some(i => i.nueva);
    const borde = Math.floor((Date.now() - 20 * 6e4) / 36e5) * 36e5;   // la última hora en punto que ya cuenta
    const poner = ms => env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(new Date(ms).toISOString(), id, b.id).run();
    await poner(borde - 1); expect(await si()).toBe(true);
    await poner(borde + 1); expect(await si()).toBe(false);   // por cerca que esté de hace 20 minutos
    await poner(Date.now() - 21 * 6e4); expect(await si()).toBe(borde > Date.now() - 21 * 6e4);
  });

  it('lo escrito después del borde que guardó el móvil no se pierde, y el aviso nunca llega antes que la marca', async () => {
    const a = await miembro('in-a13', 'Ana'), b = await miembro('in-b13'), c = await miembro('in-c13');
    const id = await rosario(a);
    await unirse(b, id); await unirse(c, id);
    const borde = Math.floor((Date.now() - 20 * 6e4) / 36e5) * 36e5;   // lo que el móvil guarda al abrir ahora
    const poner = ms => env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(new Date(ms).toISOString(), id, b.id).run();
    const marcada = async v => (await pedir(c, `/api/rosarios/${id}?visto=${new Date(v).toISOString()}`)).datos.intenciones.some(i => i.nueva);
    await intencion(b, id, 'Por mi hijo', false, 0);
    // Justo antes del borde: el aviso sale y la marca ya se ve desde la vez anterior.
    await poner(borde - 60e3); await vuelta();
    expect(de(c)).toHaveLength(1); expect(await marcada(borde - 36e5)).toBe(true);
    // Justo después del borde: ni aviso ni marca todavía; desde ese borde contará a la vuelta siguiente.
    await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ? WHERE id = ?').bind(new Date(borde - 4 * 36e5).toISOString(), id).run();
    await poner(borde + 60e3); await vuelta();
    expect(de(c)).toHaveLength(1); expect(await marcada(borde)).toBe(false);
  });

  it('la lista nunca marca la propia', async () => {
    const a = await miembro('in-a14', 'Ana'), b = await miembro('in-b14');
    const id = await rosario(a);
    await unirse(b, id); await intencion(b, id, 'Por mi hijo');
    const x = (await pedir(b, `/api/rosarios?vistos=${encodeURIComponent(JSON.stringify({ [id]: hace(300) }))}`)).datos.find(r => r.id === id);
    expect(x).not.toHaveProperty('intencion_nueva');
  });

  it('una vuelta avisa como mucho 8 Rosarios; los demás, en la siguiente', async () => {
    await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ?').bind(new Date().toISOString()).run();   // lo de otras pruebas ya está avisado
    const c = await miembro('in-lc', 'Carlos'), b = await miembro('in-lb');
    for (let k = 0; k < 10; k++) { const a = await miembro(`in-l${k}`, `Ana${k}`); const id = await rosario(a); await unirse(b, id); await unirse(c, id); await intencion(b, id, 'Por la paz'); }
    await vuelta(); expect(de(c)).toHaveLength(8);
    await vuelta(); expect(de(c)).toHaveLength(10);
  });

  it('si lo convocó otra persona por la petición de Ana, a Ana también le llega, «a tu Rosario»', async () => {
    const a = await miembro('in-o1', 'Ana'), e = await miembro('in-o2', 'Eva'), b = await miembro('in-o3');
    const p = await pedir(a, '/api/peticiones', 'POST', { estado: 'pide', texto: 'Por mi madre', anonima: false, para: { todos: true } });
    const r = await pedir(e, '/api/rosarios', 'POST', { peticion: p.datos.id, misterios: 5, serie: 'dolorosos', plazo: { horas: 24 } });
    expect(r.estado).toBe(201);
    const id = r.datos.id;
    await env.DB.prepare('UPDATE rosarios SET inicio_en = ? WHERE id = ?').bind(hace(300), id).run();
    await unirse(b, id); await intencion(b, id, 'Por la paz');
    await vuelta();
    expect(de(a)).toEqual(['Ha llegado una intención nueva a tu Rosario. Queda en manos de María 🌹']);
    expect(de(e)).toEqual(['Ha llegado una intención nueva al Rosario que pidió Ana. Queda en manos de María 🌹']);
  });

  it('una vuelta no pasa de 24 personas avisadas; lo que no cabe espera entero a la siguiente', async () => {
    await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ?').bind(new Date().toISOString()).run();
    const b = await miembro('in-pb'), gente = [];
    for (let k = 0; k < 14; k++) gente.push(await miembro(`in-pg${k}`));
    const ids = [];
    for (let k = 0; k < 3; k++) {   // tres Rosarios de 15 personas cada uno: 14 unidos y quien lo pidió
      const a = await miembro(`in-pa${k}`, `Ana${k}`), id = await rosario(a); ids.push(id);
      for (const m of gente) await unirse(m, id);
      await unirse(b, id); await intencion(b, id, 'Por la paz');
    }
    await vuelta(); expect(de(gente[0])).toHaveLength(1);   // 15 + 15 pasaría de 24: el segundo espera entero
    await vuelta(); expect(de(gente[0])).toHaveLength(2);
    await vuelta(); expect(de(gente[0])).toHaveLength(3);
  });

  it('entre dos avisos pasan 3 horas, aunque cambie la hora', async () => {
    const a = await miembro('in-ta', 'Ana'), b = await miembro('in-tb'), c = await miembro('in-tc'), d = await miembro('in-td');
    const id = await rosario(a);
    for (const m of [b, c, d]) await unirse(m, id);
    await intencion(b, id, 'Por la paz', false, 100); await intencion(c, id, 'Por los enfermos', false, 90);
    const borde = Date.parse(new Date(Math.floor((Date.now() - 20 * 6e4) / 36e5) * 36e5).toISOString());
    const avisado = ms => env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ? WHERE id = ?').bind(new Date(ms).toISOString(), id).run();
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(new Date(borde - 30 * 6e4).toISOString(), id, c.id).run();
    await avisado(borde - 2 * 36e5); await vuelta(); expect(de(d)).toHaveLength(0);   // avisado hace 2 horas: espera
    await avisado(borde - 3 * 36e5); await vuelta(); expect(de(d)).toHaveLength(1);   // hace 3: ya sí
  });

  it('dos vueltas a la vez no avisan dos veces', async () => {
    const a = await miembro('in-a11', 'Ana'), b = await miembro('in-b11'), c = await miembro('in-c11');
    const id = await rosario(a);
    await unirse(b, id); await unirse(c, id); await intencion(b, id, 'Por la paz');
    await Promise.all([vuelta(), vuelta()]);
    expect(de(c)).toHaveLength(1);
  });

  it('a las 8:00 sí suena si la intención sigue puesta; cambiar el texto no vuelve a avisar', async () => {
    const a = await miembro('in-a12', 'Ana'), b = await miembro('in-b12'), c = await miembro('in-c12');
    const id = await rosario(a);
    await unirse(b, id); await unirse(c, id); await intencion(b, id, 'Por mi hijo');
    await vuelta(noche); expect(enviados).toEqual([]);
    await vuelta({ ...dia, AVISOS_HORA: '8' }); expect(de(c)).toHaveLength(1);
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(hace(500), id, b.id).run();
    await env.DB.prepare('UPDATE rosarios SET intencion_avisada_en = ? WHERE id = ?').bind(hace(400), id).run();
    await pedir(b, `/api/rosarios/${id}/intencion`, 'PUT', { texto: 'Por mi hijo y su familia', anonima: false });
    await vuelta(); expect(de(c)).toHaveLength(1);
  });

  it('el servidor no contesta al milisegundo: ni lo de los últimos 20 minutos ni antes de la hora en punto siguiente', async () => {
    const a = await miembro('in-a9', 'Ana'), b = await miembro('in-b9'), c = await miembro('in-c9');
    const id = await rosario(a);
    await unirse(b, id); await unirse(c, id); await intencion(b, id, 'Por mi hijo', true, 5);
    const nueva = async q => (await pedir(c, `/api/rosarios/${id}${q}`)).datos.intenciones.some(i => i.nueva);
    expect(await nueva(`?visto=${hace(180)}`)).toBe(false);   // aún no han pasado 20 minutos
    const en = new Date(Date.now() - 90 * 6e4);
    await env.DB.prepare('UPDATE rosario_unidos SET intencion_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(en.toISOString(), id, b.id).run();
    const enPunto = new Date(Math.floor(en.getTime() / 36e5) * 36e5);
    expect(await nueva(`?visto=${new Date(enPunto.getTime() - 1).toISOString()}`)).toBe(true);
    expect(await nueva(`?visto=${new Date(en.getTime() + 1).toISOString()}`)).toBe(true);   // dentro de la misma hora: no se distingue
    expect(await nueva(`?visto=${new Date(enPunto.getTime() + 36e5).toISOString()}`)).toBe(false);
  });

  it('«recién llegada»: solo con la fecha que manda el móvil, nunca la propia, y la lista dice solo sí o no', async () => {
    const a = await miembro('in-a7', 'Ana'), b = await miembro('in-b7'), c = await miembro('in-c7');
    const id = await rosario(a);
    await unirse(b, id); await unirse(c, id); await intencion(b, id, 'Por mi hijo');
    const ints = async (m, q = '') => (await pedir(m, `/api/rosarios/${id}${q}`)).datos.intenciones;
    expect((await ints(c)).some(i => 'nueva' in i)).toBe(false);   // sin fecha, nada es «recién llegada»
    expect((await ints(c, `?visto=${hace(180)}`)).find(i => i.texto === 'Por mi hijo').nueva).toBe(true);
    expect((await ints(c, `?visto=${hace(1)}`)).some(i => i.nueva)).toBe(false);
    expect((await ints(b, `?visto=${hace(180)}`)).some(i => i.nueva)).toBe(false);   // la mía, nunca
    expect((await ints(c, '?visto=ayer')).some(i => i.nueva)).toBe(false);
    const lista = async (m, v) => (await pedir(m, `/api/rosarios?vistos=${encodeURIComponent(JSON.stringify(v))}`)).datos.find(x => x.id === id);
    expect((await lista(c, { [id]: hace(180) })).intencion_nueva).toBe(true);
    expect(await lista(c, { [id]: hace(1) })).not.toHaveProperty('intencion_nueva');
    expect(await lista(c, {})).not.toHaveProperty('intencion_nueva');
    expect(await lista(c, { [id]: hace(180) })).not.toHaveProperty('tuyo');
    expect((await lista(a, { [id]: hace(180) })).tuyo).toBe(true);
    expect(JSON.stringify(await pedir(c, `/api/rosarios/${id}?visto=${hace(60)}`))).not.toMatch(/intencion_en/);
  });
});

describe('el aviso de una intención nueva en una novena', () => {
  it('terminada o recién escrita, no avisa', async () => {
    const a = await miembro('in-nt1', 'Ana'), b = await miembro('in-nt2'), c = await miembro('in-nt3');
    const clave = (await pedir(a, '/api/novenas', 'POST', { texto: 'Por mi padre', para: { todos: true }, anonima: false, empieza: '2026-12-19' })).datos.clave;
    await env.DB.prepare('UPDATE novenas SET creada_en = ? WHERE clave = ?').bind(hace(300), clave).run();
    await pedir(b, `/api/novenas/${clave}/unirme`, 'POST'); await pedir(c, `/api/novenas/${clave}/unirme`, 'POST');
    await pedir(b, `/api/novenas/${clave}/intencion`, 'PUT', { texto: 'Por la paz', anonima: false });
    await env.DB.prepare('UPDATE novena_miembros SET intencion_en = ? WHERE usuario_id = ?').bind(hace(5), b.id).run();
    await vuelta(); expect([...de(a), ...de(c)]).toEqual([]);   // aún no han pasado 20 minutos
    await env.DB.prepare('UPDATE novena_miembros SET intencion_en = ? WHERE usuario_id = ?').bind(hace(90), b.id).run();
    await env.DB.prepare("UPDATE novenas SET hasta = '2026-12-17' WHERE clave = ?").bind(clave).run();
    await vuelta(); expect([...de(a), ...de(c)]).toEqual([]);   // terminada
  });

  it('si la propuso otra persona por la petición de Ana, a Ana también le llega, «a tu novena»', async () => {
    const a = await miembro('in-no1', 'Ana'), e = await miembro('in-no2', 'Eva'), b = await miembro('in-no3');
    const p = await pedir(a, '/api/peticiones', 'POST', { estado: 'pide', texto: 'Por mi padre', anonima: false, para: { todos: true } });
    const r = await pedir(e, '/api/novenas', 'POST', { peticion: p.datos.id, textos: 'san-jose', empieza: '2026-12-19' });
    expect(r.estado).toBe(201);
    const clave = r.datos.clave;
    await env.DB.prepare('UPDATE novenas SET creada_en = ? WHERE clave = ?').bind(hace(300), clave).run();
    await pedir(b, `/api/novenas/${clave}/unirme`, 'POST');
    await pedir(b, `/api/novenas/${clave}/intencion`, 'PUT', { texto: 'Por la paz', anonima: false });
    await env.DB.prepare('UPDATE novena_miembros SET intencion_en = ? WHERE usuario_id = ?').bind(hace(90), b.id).run();
    await vuelta();
    expect(de(a)).toEqual(['Ha llegado una intención nueva a tu novena. La rezamos juntos estos días.']);
    expect(de(e)).toHaveLength(1);
    expect(de(b)).toEqual([]);
  });

  it('si la pidió sin su nombre, no se nombra a nadie', async () => {
    const a = await miembro('in-na1', 'Ana'), b = await miembro('in-na2'), c = await miembro('in-na3');
    const clave = (await pedir(a, '/api/novenas', 'POST', { texto: 'Por mi padre', para: { todos: true }, anonima: true, empieza: '2026-12-19' })).datos.clave;
    await env.DB.prepare('UPDATE novenas SET creada_en = ? WHERE clave = ?').bind(hace(300), clave).run();
    await pedir(b, `/api/novenas/${clave}/unirme`, 'POST'); await pedir(c, `/api/novenas/${clave}/unirme`, 'POST');
    await pedir(b, `/api/novenas/${clave}/intencion`, 'PUT', { texto: 'Por la paz', anonima: false });
    await env.DB.prepare('UPDATE novena_miembros SET intencion_en = ? WHERE usuario_id = ?').bind(hace(90), b.id).run();
    await vuelta();
    expect(de(c)).toEqual(['Ha llegado una intención nueva a una novena en la que estás. La rezamos juntos estos días.']);
    expect(de(a)).toEqual(['Ha llegado una intención nueva a tu novena. La rezamos juntos estos días.']);
  });

  it('llega a los demás con el nombre de la novena, nunca con la intención por la que se reza', async () => {
    const a = await miembro('in-na1', 'Ana'), b = await miembro('in-nb1', 'Bea'), c = await miembro('in-nc1');
    const r = await pedir(a, '/api/novenas', 'POST', { texto: 'Por mi padre, que lo operan', para: { todos: true }, anonima: false, empieza: '2026-12-19' });
    const clave = r.datos.clave;
    await env.DB.prepare('UPDATE novenas SET creada_en = ? WHERE clave = ?').bind(hace(300), clave).run();
    await pedir(b, `/api/novenas/${clave}/unirme`, 'POST'); await pedir(c, `/api/novenas/${clave}/unirme`, 'POST');
    await pedir(b, `/api/novenas/${clave}/intencion`, 'PUT', { texto: 'Por la paz en casa', anonima: true });
    await env.DB.prepare('UPDATE novena_miembros SET intencion_en = ? WHERE usuario_id = ?').bind(hace(90), b.id).run();
    await vuelta();
    expect(de(c)).toEqual(['Ha llegado una intención nueva a la novena que pidió Ana. La rezamos juntos estos días.']);
    expect(de(b)).toEqual([]);
    expect(de(a)).toEqual(['Ha llegado una intención nueva a tu novena. La rezamos juntos estos días.']);
    expect(JSON.stringify(enviados)).not.toMatch(/padre|paz en casa|Bea/);
    const nov = async v => (await pedir(c, `/api/novenas?vistos=${encodeURIComponent(JSON.stringify(v))}`)).datos.find(n => n.clave === clave);
    const x = await nov({ [clave]: hace(180) });
    expect(x.intencion_nueva).toBe(true);
    expect(x.intenciones.find(i => i.texto === 'Por la paz en casa').nueva).toBe(true);
    expect(await nov({})).not.toHaveProperty('intencion_nueva');
    expect(x).not.toHaveProperty('tuyo');
    expect((await (await pedir(a, `/api/novenas?vistos=${encodeURIComponent(JSON.stringify({ [clave]: hace(180) }))}`)).datos.find(n => n.clave === clave)).tuyo).toBe(true);
  });
});
