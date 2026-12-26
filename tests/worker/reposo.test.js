// Peticiones en reposo: a los 14 días se pregunta solo a su autor; 7 días después, sin respuesta, solo la ve él.
// Diseño: docs/superpowers/specs/2026-12-26-peticiones-en-reposo-design.md
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

const pedir = (ruta, m, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie: m.cookie, cuerpo });
const hace = dias => new Date(Date.now() - dias * 864e5).toISOString();
const dia = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const envejecer = (id, dias) => env.DB.prepare('UPDATE peticiones SET creada_en = ?, renovada_en = NULL WHERE id = ?').bind(hace(dias), id).run();
const publicar = async (m, dias = 0, extra = {}) => {
  const { id } = (await pedir('/api/peticiones', m, 'POST', { estado: 'pide', anonima: false, para: { todos: true }, texto: 'Por mi madre', ...extra })).datos;
  if (dias) await envejecer(id, dias);
  return id;
};
const ver = (m, id) => pedir(`/api/peticiones/${id}`, m);
const lista = async (m, filtro) => (await pedir(`/api/peticiones?filtro=${filtro}`, m)).datos.map(p => p.id);
const seguir = (m, id) => pedir(`/api/peticiones/${id}/seguir`, m, 'POST', {});
const pareja = async n => [await miembro(`g-rp-${n}a`, 'Ana'), await miembro(`g-rp-${n}b`, 'Bea')];

describe('peticiones en reposo', () => {
  it('antes de 14 días no se pregunta; a los 14, solo a su autor', async () => {
    const [a, b] = await pareja(1), id = await publicar(a, 13.9);
    expect((await ver(a, id)).datos).toMatchObject({ pregunta: false, reposo: false });
    expect((await pedir('/api/capilla', a)).datos.pregunta).toBeNull();
    await envejecer(id, 14.1);
    expect((await ver(a, id)).datos).toMatchObject({ pregunta: true, reposo: false });
    expect((await pedir('/api/capilla', a)).datos.pregunta).toMatchObject({ id, texto: 'Por mi madre', velas: 0 });
    const deB = (await ver(b, id)).datos;
    expect(deB).not.toHaveProperty('pregunta'); expect(deB).not.toHaveProperty('reposo');
    expect((await pedir('/api/capilla', b)).datos.pregunta).toBeNull();
  });

  it('en reposo la ve su autor y nadie más, por ningún camino', async () => {
    const [a, b] = await pareja(2), id = await publicar(a, 1);
    await pedir(`/api/peticiones/${id}/novedades`, a, 'POST', { texto: 'Va mejor' });
    const nov = (await ver(a, id)).datos.novedades[0].id;
    await envejecer(id, 21.1);
    expect((await ver(a, id)).datos).toMatchObject({ pregunta: false, reposo: true });
    expect(await lista(a, 'mias')).toContain(id);
    expect((await ver(b, id)).estado).toBe(404);
    expect(await lista(b, 'familia')).not.toContain(id);
    expect(await lista(b, 'todas')).not.toContain(id);
    expect((await pedir(`/api/peticiones/${id}/vela`, b, 'POST', {})).estado).toBe(404);
    expect((await pedir('/api/rato/velas', b, 'POST', { ids: [id] })).datos).toEqual({ encendidas: 0 });
    await pedir('/api/rosario/ofrecido', b, 'POST', { todas: true });
    await pedir('/api/rosario/ofrecido', b, 'POST', { pide: [id] });
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM velas WHERE peticion_id = ?').bind(id).first()).n).toBe(0);
    expect((await pedir('/api/reacciones', b, 'PUT', { novedad: nov, r: 'rezo' })).estado).toBe(404);
    const e = (await pedir('/api/capilla', b)).datos;
    expect(e.acompanar?.id).not.toBe(id);
    for (const m of [a, b]) expect((await pedir('/api/rato', m)).datos.intenciones.map(i => i.id)).not.toContain(id);
  });

  it('a personas elegidas, también deja de verla quien la recibió', async () => {
    const [a, b] = await pareja(3), id = await publicar(a, 21.1, { para: { personas: [b.id] } });
    expect((await ver(b, id)).estado).toBe(404);
    expect((await seguir(a, id)).estado).toBe(200);
    expect((await ver(b, id)).estado).toBe(200);
  });

  it('«Sí, seguid rezando» y «Volver a compartirla» dan otros 14 días, sin avisar a nadie', async () => {
    const [a, b] = await pareja(4);
    // De noche los avisos esperan en la cola: ahí se ve si «seguir» añade alguno a los de haberla publicado, sea la hora que sea
    const noche = { ...env, AVISOS_HORA: '23' };
    const enCola = async id => (await env.DB.prepare('SELECT COUNT(*) n FROM avisos_pendientes WHERE destino = ?').bind(`detalle:${id}`).first()).n;
    for (const dias of [15, 40]) {
      const id = await publicar(a, dias), antes = await enCola(id);
      expect(await llamar(`/api/peticiones/${id}/seguir`, { metodo: 'POST', cookie: a.cookie, cuerpo: {}, entorno: noche })).toMatchObject({ estado: 200, datos: { id } });
      expect((await ver(a, id)).datos).toMatchObject({ pregunta: false, reposo: false });
      expect((await ver(b, id)).estado).toBe(200);
      expect(await enCola(id)).toBe(antes);
    }
  });

  it('solo su autor puede renovarla, y solo si pide oración', async () => {
    const [a, b] = await pareja(5), id = await publicar(a, 15), g = await publicar(a, 0, { estado: 'gracias' });
    expect((await seguir(b, id)).estado).toBe(404);
    expect((await seguir(a, g)).estado).toBe(400);
    expect((await llamar(`/api/peticiones/${id}/seguir`, { metodo: 'POST', cuerpo: {} })).estado).toBe(401);
  });

  it('contar cómo va y cambiar el texto renuevan; en reposo, cambiar el texto no la vuelve a compartir', async () => {
    const [a, b] = await pareja(6), id = await publicar(a, 15), otra = await publicar(a, 15), quieta = await publicar(a, 30);
    await pedir(`/api/peticiones/${id}/novedades`, a, 'POST', { texto: 'Va mejor' });
    await pedir(`/api/peticiones/${otra}`, a, 'PATCH', { texto: 'Otro texto' });
    for (const x of [id, otra]) expect((await ver(a, x)).datos.pregunta).toBe(false);
    expect((await pedir(`/api/peticiones/${quieta}`, a, 'PATCH', { texto: 'Otro texto' })).estado).toBe(200);
    expect((await ver(a, quieta)).datos).toMatchObject({ texto: 'Otro texto', reposo: true });
    expect((await ver(b, quieta)).estado).toBe(404);
  });

  it('dar gracias desde el reposo la enseña de nuevo; una acción de gracias nunca reposa', async () => {
    const [a, b] = await pareja(7), id = await publicar(a, 60);
    await pedir(`/api/peticiones/${id}/gracias`, a, 'POST', {});
    const p = (await ver(b, id)).datos;
    expect(p.estado).toBe('gracias');
    const mia = (await ver(a, id)).datos;
    expect(mia.pregunta).toBe(false); expect(mia.reposo).toBe(false);
  });

  it('en la entrada, una cada vez: la más antigua; las personas se cuentan una vez', async () => {
    const [a, b] = await pareja(8);
    await publicar(a, 15); const vieja = await publicar(a, 1);
    await pedir(`/api/peticiones/${vieja}/vela`, b, 'POST', {});
    await envejecer(vieja, 18); await publicar(a, 30);
    expect((await pedir('/api/capilla', a)).datos.pregunta).toMatchObject({ id: vieja, velas: 1 });
  });

  it('con un Rosario abierto no se pregunta; terminado, se cuenta desde su cierre y sigue en la memoria de todos', async () => {
    const [a, b] = await pareja(9);
    const r = (await pedir('/api/rosarios', a, 'POST', { texto: 'Por mi madre', para: { todos: true }, anonima: false, misterios: 5, serie: 'gozosos', plazo: { horas: 24 } })).datos;
    expect(r.id).toBeTruthy();
    await envejecer(r.peticion_id, 60);
    expect((await ver(a, r.peticion_id)).datos).toMatchObject({ pregunta: false, reposo: false });
    const cerrar = d => env.DB.prepare('UPDATE rosarios SET cerrado_en = ? WHERE id = ?').bind(hace(d), r.id).run();
    await cerrar(15); expect((await ver(a, r.peticion_id)).datos.pregunta).toBe(true);
    await cerrar(22); expect((await ver(b, r.peticion_id)).estado).toBe(404);
    expect((await pedir('/api/rosarios?cerrados=1', b)).datos.map(x => x.id)).toContain(r.id);
    expect((await pedir(`/api/rosarios/${r.id}`, b)).estado).toBe(200);
  });

  it('con una novena en marcha no se pregunta; terminada, se cuenta desde su último día', async () => {
    const [a, b] = await pareja(10), id = await publicar(a, 60);
    await env.DB.prepare(`INSERT INTO novenas (clave, tipo, textos, peticion_id, desde, hasta, creada_en) VALUES (?, 'intencion', 'por-una-intencion', ?, ?, ?, ?)`)
      .bind(`int-${id}`, id, dia(-3), dia(5), hace(3)).run();
    expect((await ver(b, id)).estado).toBe(200);
    expect((await ver(a, id)).datos).toMatchObject({ pregunta: false, reposo: false });
    const hasta = d => env.DB.prepare('UPDATE novenas SET hasta = ? WHERE peticion_id = ?').bind(dia(d), id).run();
    await hasta(-16); expect((await ver(a, id)).datos.pregunta).toBe(true);
    await hasta(-23); expect((await ver(a, id)).datos.reposo).toBe(true);
  });

  it('al publicarse, las que ya eran antiguas tienen 7 días de margen y las recientes no cambian', async () => {
    const [a] = await pareja(11), vieja = await publicar(a, 90), nueva = await publicar(a, 3), conNov = await publicar(a, 13);
    await env.DB.prepare("INSERT INTO novedades (peticion_id, texto, creada_en) VALUES (?, 'x', ?)").bind(conNov, hace(2)).run();
    const sql = env.TEST_MIGRATIONS.find(m => m.name.startsWith('0015')).queries.filter(q => /^\s*(--.*\n\s*)*UPDATE/i.test(q));
    expect(sql.length).toBe(1);
    await env.DB.prepare(sql[0]).run();
    expect((await ver(a, vieja)).datos).toMatchObject({ pregunta: true, reposo: false });
    const f = async id => Date.parse((await env.DB.prepare('SELECT renovada_en r FROM peticiones WHERE id = ?').bind(id).first()).r);
    expect(Math.abs(await f(vieja) - Date.parse(hace(14)))).toBeLessThan(6e4);
    expect(Math.abs(await f(nueva) - Date.parse(hace(3)))).toBeLessThan(6e4);
    expect(Math.abs(await f(conNov) - Date.parse(hace(2)))).toBeLessThan(6e4);
  });
});
