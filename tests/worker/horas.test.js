// Rosario a una hora: convocar, unirse, rezar a la vez, intenciones, avisos y cierre.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';
import { borrarColaDeAutor } from '../../worker/avisos.js';
import { crearApp } from '../../worker/index.js';
import { avisarPronto, cerrarHoras, cuandoTxt, empiezaDe } from '../../worker/horas.js';

const noche = { ...env, AVISOS_HORA: '23' };
const pedir = (ruta, m, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie: m.cookie, cuerpo, entorno: noche });
const manana = () => new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
const convocar = (m, extra = {}) => pedir('/api/horas', m, 'POST', { texto: 'Por la operación de mi madre', para: { todos: true }, anonima: false, dia: manana(), hora: '21:00', serie: 'gozosos', ...extra });
const ver = async (m, id) => (await pedir(`/api/horas/${id}`, m)).datos;
const avisos = async m => (await env.DB.prepare('SELECT cuerpo, destino FROM avisos_pendientes WHERE usuario_id = ? ORDER BY id').bind(m.id).all()).results;
const mover = (id, min) => env.DB.prepare('UPDATE rosarios_hora SET empieza_en = ? WHERE id = ?').bind(new Date(Date.now() + min * 6e4).toISOString(), id).run();
const gente = async id => (await env.DB.prepare('SELECT COUNT(*) AS n FROM rosario_hora_gente WHERE rosario_id = ?').bind(id).first()).n;

const jefe = async i => { const x = await miembro(`ho-jefe-${i}`, 'Jefe'); await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(x.id).run(); return x; };

describe('Rosario a una hora', () => {
  it('la hora: en punto o y media, de día, con 15 minutos de margen y hasta 30 días', () => {
    const ahora = Date.parse('2026-12-28T18:00:00Z');   // 19:00 en Madrid
    expect(new Date(empiezaDe({ dia: '2026-12-28', hora: '21:00' }, ahora)).toISOString()).toBe('2026-12-28T20:00:00.000Z');
    expect(new Date(empiezaDe({ dia: '2027-01-02', hora: '08:30' }, ahora)).toISOString()).toBe('2027-01-02T07:30:00.000Z');
    for (const [dia, hora] of [['2026-12-28', '19:00'], ['2026-12-28', '21:10'], ['2026-12-28', '22:30'], ['2026-12-29', '08:00'], ['2027-02-15', '21:00'], ['2027-02-30', '21:00'], ['x', '21:00'], ['2026-12-29', null]])
      expect(empiezaDe({ dia, hora }, ahora)).toBe(null);
    expect(cuandoTxt('2026-12-28T20:00:00.000Z')).toBe('el lunes 28 a las 21:00');
    expect(cuandoTxt('2027-07-01T07:30:00.000Z')).toBe('el jueves 1 a las 9:30');   // horario de verano
  });

  it('convocar avisa sin el texto; quien no lo ve recibe 404', async () => {
    const a = await miembro('ho-a1', 'Ana'), b = await miembro('ho-b1', 'Luis'), c = await miembro('ho-c1', 'Eva');
    const r = await convocar(a, { para: { personas: [b.id] } });
    expect(r.estado).toBe(201);
    const [aviso] = await avisos(b);
    expect(aviso.cuerpo).toMatch(/^Ana te invita a rezar el Rosario el \S+ \d+ a las 21:00 📿$/);
    expect(aviso.destino).toBe(`hora:${r.datos.id}`);
    expect(await avisos(c)).toEqual([]);
    expect((await pedir(`/api/horas/${r.datos.id}`, c)).estado).toBe(404);
    expect((await pedir(`/api/horas/${r.datos.id}/presente`, c, 'POST', {})).estado).toBe(404);
    expect(await ver(b, r.datos.id)).toMatchObject({ autor: 'Ana', mio: false, fase: 'antes', unido: false, unidos: { nombres: ['Ana'], mas: 0 }, intenciones: [{ autor: 'Ana', mia: false }] });
    expect((await pedir('/api/horas', c)).datos).toEqual([]);
    expect((await pedir('/api/horas', b)).datos).toMatchObject([{ id: r.datos.id, unido: false, fase: 'antes' }]);
    expect((await pedir(`/api/peticiones/${r.datos.peticion_id}`, b)).datos.hora_id).toBe(r.datos.id);
  });

  it('datos raros se rechazan y no dejan una petición suelta; dos pendientes como mucho', async () => {
    const a = await miembro('ho-a2', 'Ana');
    expect((await convocar(a, { hora: '21:10' })).datos.error).toBe('hora');
    expect((await convocar(a, { serie: 'x' })).datos.error).toBe('serie');
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM peticiones WHERE autor_id = ?').bind(a.id).first()).n).toBe(0);
    await convocar(a); await convocar(a);
    expect((await convocar(a)).datos.error).toBe('muchos-rosarios');
  });

  it('unirse y dejar de unirse; antes de la hora no se puede rezar', async () => {
    const a = await miembro('ho-a3', 'Ana'), b = await miembro('ho-b3', 'Luis');
    const { id } = (await convocar(a)).datos;
    expect((await pedir(`/api/horas/${id}/unirse`, b, 'POST', {})).datos.unido).toBe(true);
    await pedir(`/api/horas/${id}/unirse`, b, 'POST', {});
    expect((await ver(a, id)).unidos).toEqual({ nombres: ['Luis'], mas: 0 });
    expect((await pedir(`/api/horas/${id}/presente`, b, 'POST', {})).estado).toBe(409);
    expect((await pedir(`/api/horas/${id}/unirse`, b, 'DELETE')).datos.unido).toBe(false);
    expect(await gente(id)).toBe(1);   // no queda rastro de quien se echa atrás
  });

  it('a la hora se ve quién reza, nunca quién falta; quien se va deja de verse', async () => {
    const a = await miembro('ho-a4', 'Ana'), b = await miembro('ho-b4', 'Luis'), c = await miembro('ho-c4', 'Eva');
    const { id } = (await convocar(a)).datos;
    await pedir(`/api/horas/${id}/unirse`, b, 'POST', {});
    await mover(id, -1);
    const antes = await ver(c, id);
    expect(antes).toMatchObject({ fase: 'ahora', rezan: { nombres: [], mas: 0 }, rezaron: 0 });
    expect(antes).not.toHaveProperty('unidos');
    expect((await pedir(`/api/horas/${id}/presente`, a, 'POST', {})).datos).toEqual({ rezan: { nombres: [], mas: 0 }, rezaron: 1 });
    expect((await pedir(`/api/horas/${id}/presente`, c, 'POST', {})).datos).toEqual({ rezan: { nombres: ['Ana'], mas: 0 }, rezaron: 2 });   // sin haberse unido
    await env.DB.prepare('UPDATE rosario_hora_gente SET visto_en = ? WHERE rosario_id = ? AND usuario_id = ?').bind(new Date(Date.now() - 9e4).toISOString(), id, a.id).run();
    expect((await pedir(`/api/horas/${id}/presente`, c, 'POST', {})).datos.rezan.nombres).toEqual([]);
    expect((await pedir(`/api/horas/${id}/presente`, a, 'POST', {})).datos.rezan.nombres).toEqual(['Eva']);
    await pedir(`/api/horas/${id}/presente`, c, 'POST', { fin: true });
    expect((await pedir(`/api/horas/${id}/presente`, a, 'POST', {})).datos).toEqual({ rezan: { nombres: [], mas: 0 }, rezaron: 2 });
  });

  it('pasada una hora no se entra, pero quien está dentro termina; al cerrar solo queda cuántos', async () => {
    const a = await miembro('ho-a5', 'Ana'), b = await miembro('ho-b5', 'Luis'), c = await miembro('ho-c5', 'Eva');
    const { id } = (await convocar(a)).datos;
    await pedir(`/api/horas/${id}/intencion`, c, 'PUT', { texto: 'Por mi hijo' });
    await mover(id, -30);
    await pedir(`/api/horas/${id}/presente`, a, 'POST', {}); await pedir(`/api/horas/${id}/presente`, b, 'POST', {});
    await mover(id, -65);
    expect((await pedir(`/api/horas/${id}/presente`, c, 'POST', {})).datos.error).toBe('fuera-de-hora');
    expect((await pedir(`/api/horas/${id}/presente`, b, 'POST', {})).estado).toBe(200);
    await cerrarHoras(env); expect(await gente(id)).toBe(3);
    await mover(id, -91); await cerrarHoras(env);
    expect(await gente(id)).toBe(0);
    expect(await ver(b, id)).toMatchObject({ fase: 'despues', rezaron: 2, intenciones: [{ autor: 'Ana' }] });
    expect((await pedir(`/api/horas/${id}/presente`, b, 'POST', {})).estado).toBe(409);
    expect((await pedir('/api/horas?cerrados=1', b)).datos).toMatchObject([{ id, rezaron: 2 }]);
    expect((await pedir('/api/horas', b)).datos.filter(x => x.id === id)).toEqual([]);
  });

  it('si no reza nadie, no queda nada que lo señale y la petición sigue', async () => {
    const a = await miembro('ho-a6', 'Ana');
    const { id, peticion_id } = (await convocar(a)).datos;
    await mover(id, -91); await cerrarHoras(env);
    expect((await pedir(`/api/horas/${id}`, a)).estado).toBe(404);
    expect((await pedir(`/api/peticiones/${peticion_id}`, a)).datos.hora_id).toBe(null);
  });

  it('las intenciones: cifradas, con nombre o sin él, y se pueden retirar', async () => {
    const a = await miembro('ho-a7', 'Ana'), b = await miembro('ho-b7', 'Luis'), c = await miembro('ho-c7', 'Eva');
    const { id } = (await convocar(a)).datos;
    await pedir(`/api/horas/${id}/intencion`, b, 'PUT', { texto: 'Por mi trabajo' });
    await pedir(`/api/horas/${id}/intencion`, c, 'PUT', { texto: 'Por mi hijo', anonima: true });
    expect((await ver(a, id)).intenciones.map(i => [i.texto, i.autor])).toEqual([['Por la operación de mi madre', 'Ana'], ['Por mi trabajo', 'Luis'], ['Por mi hijo', null]]);
    expect((await ver(a, id)).unidos.nombres).toEqual([]);   // añadir intención no es unirse
    expect(JSON.stringify((await env.DB.prepare('SELECT * FROM rosario_hora_gente WHERE rosario_id = ?').bind(id).all()).results)).not.toContain('trabajo');
    expect((await pedir(`/api/horas/${id}/intencion`, a, 'PUT', { texto: 'x' })).datos.error).toBe('propia');
    expect((await pedir(`/api/horas/${id}/intencion`, b, 'DELETE')).datos.intenciones).toHaveLength(2);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM borrados WHERE tipo = 'intencion-hora' AND a_id = ?").bind(id).first()).n).toBe(1);
  });

  it('el aviso de 10 minutos antes, una vez y solo a los unidos', async () => {
    const a = await miembro('ho-a8', 'Ana'), b = await miembro('ho-b8', 'Luis'), c = await miembro('ho-c8', 'Eva');
    const { id } = (await convocar(a)).datos;
    await pedir(`/api/horas/${id}/unirse`, b, 'POST', {});
    await avisarPronto(noche); await mover(id, 10); await avisarPronto(noche); await avisarPronto(noche);
    const pronto = async m => (await avisos(m)).filter(x => x.cuerpo.startsWith('Dentro de'));
    expect(await pronto(b)).toEqual([{ cuerpo: 'Dentro de 10 minutos rezáis juntos el Rosario 📿', destino: `hora:${id}` }]);
    expect(await pronto(a)).toHaveLength(1); expect(await pronto(c)).toEqual([]);
  });

  it('quitarlo avisa a los unidos y deja la petición; solo quien convoca', async () => {
    const a = await miembro('ho-a9', 'Ana'), b = await miembro('ho-b9', 'Luis');
    const { id, peticion_id } = (await convocar(a)).datos;
    await pedir(`/api/horas/${id}/unirse`, b, 'POST', {});
    expect((await pedir(`/api/horas/${id}`, b, 'DELETE')).estado).toBe(403);
    expect((await pedir(`/api/horas/${id}`, a, 'DELETE')).estado).toBe(204);
    const l = await avisos(b);
    expect(l).toHaveLength(1);   // la invitación que esperaba ya no sale
    expect(l[0].cuerpo).toMatch(/^No habrá Rosario el /); expect(l[0].destino).toBe(`detalle:${peticion_id}`);
    expect((await pedir(`/api/peticiones/${peticion_id}`, b)).estado).toBe(200);
  });

  it('retirar la petición también avisa a quien iba a rezar', async () => {
    const a = await miembro('ho-a10', 'Ana'), b = await miembro('ho-b10', 'Luis');
    const { id, peticion_id } = (await convocar(a)).datos;
    await pedir(`/api/horas/${id}/unirse`, b, 'POST', {});
    expect((await pedir(`/api/peticiones/${peticion_id}`, a, 'DELETE')).estado).toBe(204);
    expect((await avisos(b)).map(x => x.cuerpo)).toEqual([expect.stringMatching(/^No habrá Rosario el /)]);
    expect((await pedir(`/api/horas/${id}`, b)).estado).toBe(404);
  });

  for (const [quien, baja] of [['se da de baja', a => pedir('/api/yo', a, 'DELETE')], ['recibe la baja del administrador', async (a, i) => pedir(`/api/admin/miembros/${a.id}`, await jefe(i), 'DELETE')]])
    it(`si quien convoca ${quien}, los unidos saben que no lo habrá, sin nombre ni motivo (A80)`, async () => {
      const i = quien.length, a = await miembro(`ho-a80-${i}`, 'Ana'), b = await miembro(`ho-b80-${i}`, 'Luis'), c = await miembro(`ho-c80-${i}`, 'Eva');
      const { id } = (await convocar(a)).datos;
      await pedir(`/api/horas/${id}/unirse`, b, 'POST', {});
      const pasado = (await convocar(a, { hora: '20:00' })).datos.id;
      await pedir(`/api/horas/${pasado}/unirse`, b, 'POST', {}); await mover(pasado, -10);   // ya empezó: no se anuncia
      expect((await baja(a, i)).estado).toBe(204);
      const l = await avisos(b);
      expect(l).toEqual([{ cuerpo: expect.stringMatching(/^No habrá Rosario el \S+ \d+ a las 21:00\.$/), destino: 'capilla' }]);
      expect(await avisos(c)).toEqual([]);   // quien no se había unido no recibe nada
    });

  it('la baja se hace aunque falle el aviso, y dos bajas a la vez avisan una sola vez', async () => {
    const a = await miembro('ho-f1', 'Ana'), b = await miembro('ho-f2', 'Luis'), c = await miembro('ho-f3', 'Eva'), d = await miembro('ho-f4', 'Rut');
    const sinHoras = new Proxy(env.DB, { get: (t, k) => k !== 'prepare' ? (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) : q => { if (q.includes('SELECT h.*')) throw new Error('roto'); return t.prepare(q); } });
    for (const [quien, ruta, m] of [[a, '/api/yo', a], [d, `/api/admin/miembros/${d.id}`, await jefe('f')]]) {
      await convocar(quien);
      expect((await llamar(ruta, { metodo: 'DELETE', cookie: m.cookie, entorno: { ...noche, DB: sinHoras } })).estado).toBe(204);
      expect(await env.DB.prepare('SELECT 1 FROM usuarios WHERE id = ?').bind(quien.id).first()).toBe(null);
    }
    const { id } = (await convocar(c)).datos;
    await pedir(`/api/horas/${id}/unirse`, b, 'POST', {});
    await Promise.all([pedir('/api/yo', c, 'DELETE'), pedir('/api/yo', c, 'DELETE')]);
    expect((await avisos(b)).filter(x => x.cuerpo.startsWith('No habrá'))).toHaveLength(1);
  });

  it('sin su nombre, quien convoca no aparece en ningún sitio', async () => {
    const a = await miembro('ho-a11', 'Ana'), b = await miembro('ho-b11', 'Luis');
    const { id } = (await convocar(a, { anonima: true })).datos;
    expect((await avisos(b))[0].cuerpo).toMatch(/^Alguien de la familia invita/);
    const v = await ver(b, id); await mover(id, -1); await pedir(`/api/horas/${id}/presente`, a, 'POST', {});
    expect(JSON.stringify([v, await ver(b, id), (await pedir('/api/horas', b)).datos.filter(x => x.id === id)])).not.toContain('Ana');
  });

  it('al darse de baja, su invitación en espera se borra', async () => {
    const a = await miembro('ho-a20', 'Ana'), b = await miembro('ho-b20', 'Luis');
    await convocar(a, { para: { personas: [b.id] } }); expect(await avisos(b)).toHaveLength(1);
    await borrarColaDeAutor(env, a.id).run(); expect(await avisos(b)).toEqual([]);
  });

  it('pasada la hora de entrar, solo sigue en la lista de quien entró', async () => {
    const a = await miembro('ho-a21', 'Ana'), b = await miembro('ho-b21', 'Luis'), { id } = (await convocar(a, { para: { personas: [b.id] } })).datos;
    await mover(id, -1); await pedir(`/api/horas/${id}/presente`, b, 'POST', {}); await mover(id, -70);
    const este = async m => (await pedir('/api/horas', m)).datos.filter(x => x.id === id);   // hay otros, de otras pruebas
    expect(await este(b)).toMatchObject([{ fase: 'despues' }]);
    expect(await este(a)).toEqual([]);
    await mover(id, -95); expect(await este(b)).toEqual([]);
  });

  it('la tarea programada de y 20 y menos 10 es la que avisa', async () => {
    const a = await miembro('ho-a22', 'Ana'), { id } = (await convocar(a)).datos, tareas = [];
    await mover(id, 10); await crearApp({ jwks: null }).scheduled({ cron: '20,50 6-20 * * *' }, noche, { waitUntil: t => tareas.push(t) }); await Promise.all(tareas);
    expect((await env.DB.prepare('SELECT avisado_en FROM rosarios_hora WHERE id = ?').bind(id).first()).avisado_en).not.toBe(null);
  });
});
