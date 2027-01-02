// Una vela por persona y petición (Juan, 2 ene 2027). Otra, solo si quien pidió cuenta cómo va o dice que sigamos rezando.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

const pedir = (m, ruta, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie: m.cookie, cuerpo: metodo === 'GET' ? undefined : cuerpo ?? {} });
const publicar = async (m, x) => (await pedir(m, '/api/peticiones', 'POST', { estado: 'pide', anonima: false, para: { todos: true }, texto: 'Por algo', ...x })).datos.id;
const ver = async (m, id) => (await pedir(m, `/api/peticiones/${id}`)).datos;
const vela = (m, id) => pedir(m, `/api/peticiones/${id}/vela`, 'POST');
const hace = d => new Date(Date.now() - d * 864e5).toISOString();
const deAntes = (id, m, d = 5) => env.DB.prepare('INSERT INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, ?, ?)').bind(id, m.id, hace(d).slice(0, 10), hace(d)).run();
const filas = async (id, m) => (await env.DB.prepare('SELECT COUNT(*) n FROM velas WHERE peticion_id = ? AND usuario_id = ?').bind(id, m.id).first()).n;
const avisada = async id => (await env.DB.prepare('SELECT vela_avisada_en v FROM peticiones WHERE id = ?').bind(id).first()).v;
const espera = () => new Promise(r => setTimeout(r, 5));
const caso = async clave => { const a = await miembro(`vu-${clave}-a`, 'Ana'), b = await miembro(`vu-${clave}-b`, 'Bea'); return { a, b, id: await publicar(a) }; };

describe('una vela por persona y petición', () => {
  it('otro día no se enciende otra, por ninguno de los caminos, ni se avisa', async () => {
    const { a, b, id } = await caso('dia'); await deAntes(id, b);
    expect(await ver(b, id)).toMatchObject({ vela_hoy: true, mi_vela: hace(5).slice(0, 10), otra: null, velas: 1 });
    expect(await vela(b, id)).toMatchObject({ estado: 200, datos: { velas: 1, vela_hoy: true } });
    expect((await pedir(b, '/api/rato/velas', 'POST', { ids: [id] })).datos).toEqual({ encendidas: 0 });
    expect((await pedir(b, '/api/rosario/ofrecido', 'POST', { pide: [id] })).datos).toEqual({ velas: 1, nuevas: 0, gracias: 0 });
    const ros = await pedir(a, '/api/rosarios', 'POST', { peticion: id, misterios: 5, serie: 'dolorosos', plazo: { horas: 24 } });
    expect(ros.estado).toBe(201);
    expect((await pedir(b, `/api/rosarios/${ros.datos.id}/unirse`, 'POST')).estado).toBe(200);
    const mio = (await env.DB.prepare('SELECT numero FROM rosario_misterios WHERE rosario_id = ? AND usuario_id = ?').bind(ros.datos.id, b.id).first()).numero;
    expect((await pedir(b, `/api/rosarios/${ros.datos.id}/rezado`, 'POST', { numero: mio })).estado).toBe(200);
    expect(await filas(id, b)).toBe(1); expect(await avisada(id)).toBeNull();
  });

  it('dos envíos a la vez encienden una', async () => {
    const { b, id } = await caso('dos');
    await Promise.all([vela(b, id), vela(b, id), pedir(b, '/api/rato/velas', 'POST', { ids: [id] })]);
    expect(await filas(id, b)).toBe(1);
  });

  it('si quien pidió cuenta cómo va, se puede encender otra, una sola vez; el número cuenta personas', async () => {
    const { a, b, id } = await caso('nov'); await deAntes(id, b);
    await pedir(a, `/api/peticiones/${id}/novedades`, 'POST', { texto: 'Va mejor' });
    expect(await ver(b, id)).toMatchObject({ vela_hoy: false, otra: 'novedad', mi_vela: hace(5).slice(0, 10) });
    await espera(); await vela(b, id); await vela(b, id);
    expect(await filas(id, b)).toBe(2);
    expect(await ver(b, id)).toMatchObject({ vela_hoy: true, otra: null, velas: 1, mi_vela: hace(5).slice(0, 10) });
  });

  it('también el mismo día: la segunda vela se guarda y deja de ofrecerse', async () => {
    const { a, b, id } = await caso('mismo'); await vela(b, id); await espera();
    await pedir(a, `/api/peticiones/${id}/novedades`, 'POST', { texto: 'Ya ha salido' }); await espera();
    expect((await ver(b, id)).otra).toBe('novedad');
    await vela(b, id);
    expect(await ver(b, id)).toMatchObject({ vela_hoy: true, otra: null, velas: 1 });
  });

  it('«Sí, seguid rezando» la ofrece; corregir el texto, no; lo último manda', async () => {
    const { a, b, id } = await caso('sigue'); await deAntes(id, b);
    await pedir(a, `/api/peticiones/${id}`, 'PATCH', { texto: 'Por algo, corregido' });
    expect((await ver(b, id)).otra).toBeNull();
    await vela(b, id); expect(await filas(id, b)).toBe(1);   // tampoco se guarda otra (Segurio)
    await pedir(a, `/api/peticiones/${id}/seguir`, 'POST');
    expect((await ver(b, id)).otra).toBe('sigue');
    await espera(); await pedir(a, `/api/peticiones/${id}/novedades`, 'POST', { texto: 'Cuento' });
    expect((await ver(b, id)).otra).toBe('novedad');
  });

  it('la fecha del «sí» no sale al móvil, y se borra al dar gracias', async () => {
    const { a, b, id } = await caso('fecha'); await deAntes(id, b);
    await pedir(a, `/api/peticiones/${id}/seguir`, 'POST');
    for (const m of [a, b]) expect(JSON.stringify(await ver(m, id))).not.toContain('sigue_en');
    expect(await ver(a, id)).not.toHaveProperty('otra'); expect(await ver(a, id)).not.toHaveProperty('mi_vela');
    await pedir(a, `/api/peticiones/${id}/gracias`, 'POST');
    expect((await env.DB.prepare('SELECT sigue_en s FROM peticiones WHERE id = ?').bind(id).first()).s).toBeNull();
  });

  it('quien nunca encendió la enciende cuando quiera, sin «otra»', async () => {
    const { a, b, id } = await caso('nunca'); await pedir(a, `/api/peticiones/${id}/seguir`, 'POST');
    expect(await ver(b, id)).toMatchObject({ vela_hoy: false, otra: null, mi_vela: null });
  });

  it('«Acompaña ahora» no la propone; si pide seguir, sí, y dice que es otra', async () => {
    const { a, b, id } = await caso('ahora'); await deAntes(id, b);
    const { results } = await env.DB.prepare("SELECT id FROM peticiones WHERE estado = 'pide' AND para_todos = 1 AND autor_id != ? AND id != ?").bind(b.id, id).all();
    for (const f of results) await vela(b, f.id);
    expect((await pedir(b, '/api/capilla')).datos.acompanar).toBeNull();
    await pedir(a, `/api/peticiones/${id}/seguir`, 'POST');
    expect((await pedir(b, '/api/capilla')).datos.acompanar).toMatchObject({ id, otra: 'sigue' });
  });

  it('«Un rato por todos» dice cuáles ya tienen tu vela', async () => {
    const { a, b, id } = await caso('rato'), id2 = await publicar(a); await vela(b, id);
    const l = (await pedir(b, '/api/rato')).datos.intenciones, de = x => l.find(i => i.id === x);
    expect(de(id).vela).toBe(true); expect(de(id2).vela).toBe(false);
    await espera(); await pedir(a, `/api/peticiones/${id}/seguir`, 'POST');
    expect((await pedir(b, '/api/rato')).datos.intenciones.find(i => i.id === id)).toMatchObject({ vela: false, otra: 'sigue' });
  });
});
