import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { app, entrar, llamar } from './ayuda.js';

const idDe = async sub => (await env.DB.prepare('SELECT id FROM usuarios WHERE google_sub = ?').bind(sub).first())?.id;
const admin = () => entrar({ sub: 'g-admin', email: 'admin@ejemplo.es', given_name: 'Juan' });
async function miembro(sub) {
  const r = await entrar({ sub });
  await env.DB.prepare("UPDATE usuarios SET estado = 'aprobado' WHERE google_sub = ?").bind(sub).run();
  return r;
}
// Para las pruebas que cuentan: la base de datos se comparte entre las pruebas de este fichero.
const limpiar = () => env.DB.batch([env.DB.prepare('DELETE FROM avisos_admin'), env.DB.prepare("DELETE FROM usuarios WHERE estado = 'pendiente'")]);
const post = (ruta, cookie) => llamar(ruta, { metodo: 'POST', cookie, cuerpo: {} });

describe('administración', () => {
  it('solo el administrador ve las solicitudes', async () => {
    const m = await miembro('g-m1'), p = await entrar({ sub: 'g-p1' });
    expect(await llamar('/api/admin/solicitudes', { cookie: m.cookie })).toMatchObject({ estado: 403, datos: { error: 'no-admin' } });
    expect((await llamar('/api/admin/solicitudes', { cookie: p.cookie })).estado).toBe(403);
    expect((await llamar('/api/admin/solicitudes')).estado).toBe(401);
  });

  it('la lista de solicitudes trae solo las que esperan, de la más antigua a la más reciente', async () => {
    const a = await admin();
    await entrar({ sub: 'g-s1', given_name: 'Primera' });
    await entrar({ sub: 'g-s2', given_name: 'Segunda' });
    await miembro('g-s3');
    const r = await llamar('/api/admin/solicitudes', { cookie: a.cookie });
    const nombres = r.datos.map(s => s.nombre);
    expect(nombres.indexOf('Primera')).toBeLessThan(nombres.indexOf('Segunda'));
    expect(r.datos.every(s => Object.keys(s).sort().join() === 'correo,creado_en,id,nombre')).toBe(true);
    expect(r.datos.map(s => s.id)).not.toContain(await idDe('g-s3'));
  });

  it('dar paso aprueba a la persona', async () => {
    const a = await admin(), p = await entrar({ sub: 'g-paso' });
    expect((await post(`/api/admin/solicitudes/${await idDe('g-paso')}/aprobar`, a.cookie)).estado).toBe(204);
    expect((await llamar('/api/yo', { cookie: p.cookie })).datos.estado).toBe('aprobado');
  });

  it('rechazar borra a la persona y su sesión deja de valer', async () => {
    const a = await admin(), p = await entrar({ sub: 'g-rech' });
    expect((await post(`/api/admin/solicitudes/${await idDe('g-rech')}/rechazar`, a.cookie)).estado).toBe(204);
    expect(await idDe('g-rech')).toBeUndefined();
    expect((await llamar('/api/yo', { cookie: p.cookie })).estado).toBe(401);
  });

  it('aprobar o rechazar a un miembro ya aprobado no hace nada', async () => {
    const a = await admin(); await miembro('g-ya');
    const id = await idDe('g-ya');
    expect((await post(`/api/admin/solicitudes/${id}/rechazar`, a.cookie)).estado).toBe(404);
    expect((await post(`/api/admin/solicitudes/${id}/aprobar`, a.cookie)).estado).toBe(404);
    expect(await idDe('g-ya')).toBe(id);
  });

  it('la lista de miembros trae solo aprobados, sin google_sub', async () => {
    const a = await admin(); await miembro('g-lista'); await entrar({ sub: 'g-espera' });
    const r = await llamar('/api/admin/miembros', { cookie: a.cookie });
    const ids = r.datos.map(m => m.id);
    expect(ids).toContain(await idDe('g-lista'));
    expect(ids).not.toContain(await idDe('g-espera'));
    expect(r.datos.every(m => Object.keys(m).sort().join() === 'aprobado_en,correo,es_admin,id,nombre,nombre_google,sesiones')).toBe(true);
  });

  it('dar de baja a un miembro lo borra con sus sesiones', async () => {
    const a = await admin(), m = await miembro('g-baja');
    const id = await idDe('g-baja');
    expect((await llamar(`/api/admin/miembros/${id}`, { metodo: 'DELETE', cookie: a.cookie })).estado).toBe(204);
    expect(await idDe('g-baja')).toBeUndefined();
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM sesiones WHERE usuario_id = ?').bind(id).first()).n).toBe(0);
    expect((await llamar('/api/yo', { cookie: m.cookie })).estado).toBe(401);
  });

  it('el administrador no puede darse de baja a sí mismo desde administración', async () => {
    const a = await admin();
    const r = await llamar(`/api/admin/miembros/${await idDe('g-admin')}`, { metodo: 'DELETE', cookie: a.cookie });
    expect(r).toMatchObject({ estado: 400, datos: { error: 'eres-tu' } });
  });

  it('un miembro que no existe → 404', async () => {
    const a = await admin();
    expect((await llamar('/api/admin/miembros/999999', { metodo: 'DELETE', cookie: a.cookie })).estado).toBe(404);
  });

  it('un miembro normal no puede dar de baja a otro', async () => {
    const m = await miembro('g-normal'); await miembro('g-victima');
    expect((await llamar(`/api/admin/miembros/${await idDe('g-victima')}`, { metodo: 'DELETE', cookie: m.cookie })).estado).toBe(403);
    expect(await idDe('g-victima')).toBeDefined();
  });

  it('baja voluntaria borra a la persona y caduca la cookie', async () => {
    const m = await miembro('g-mebajo');
    const r = await llamar('/api/yo', { metodo: 'DELETE', cookie: m.cookie });
    expect(r.estado).toBe(204);
    expect(r.setCookie).toContain('Max-Age=0');
    expect(await idDe('g-mebajo')).toBeUndefined();
  });

  it('dar paso con un nombre lo pone; el de Google se guarda aparte', async () => {
    const a = await admin(), p = await entrar({ sub: 'g-angra', given_name: 'angra' });
    const id = await idDe('g-angra');
    const r = await llamar(`/api/admin/solicitudes/${id}/aprobar`, { metodo: 'POST', cookie: a.cookie, cuerpo: { nombre: '  Ángela   García ' } });
    expect(r.estado).toBe(204);
    expect((await llamar('/api/yo', { cookie: p.cookie })).datos).toMatchObject({ nombre: 'Ángela García', estado: 'aprobado' });
    const m = (await llamar('/api/admin/miembros', { cookie: a.cookie })).datos.find(x => x.id === id);
    expect(m).toMatchObject({ nombre: 'Ángela García', nombre_google: 'angra' });
    expect(m.aprobado_en).toBeTruthy();
  });

  it('dar paso con un nombre vacío o de más de 60 caracteres → 400 y sigue esperando', async () => {
    const a = await admin(); await entrar({ sub: 'g-vacio' });
    const id = await idDe('g-vacio');
    for (const nombre of ['   ', 'x'.repeat(61), 42]) expect((await llamar(`/api/admin/solicitudes/${id}/aprobar`, { metodo: 'POST', cookie: a.cookie, cuerpo: { nombre } })).estado).toBe(400);
    expect((await env.DB.prepare('SELECT estado FROM usuarios WHERE id = ?').bind(id).first()).estado).toBe('pendiente');
  });

  it('el administrador cambia el nombre cuando quiere, y volver a entrar con Google no lo pisa', async () => {
    const a = await admin(); await miembro('g-ren');
    const id = await idDe('g-ren');
    expect(await llamar(`/api/admin/miembros/${id}`, { metodo: 'PATCH', cookie: a.cookie, cuerpo: { nombre: 'Tía Carmen' } })).toMatchObject({ estado: 200, datos: { nombre: 'Tía Carmen' } });
    expect(await llamar(`/api/admin/miembros/${id}`, { metodo: 'PATCH', cookie: a.cookie, cuerpo: { nombre: 'Carmen' } })).toMatchObject({ estado: 200, datos: { nombre: 'Carmen' } });
    const otra = await entrar({ sub: 'g-ren', given_name: 'carmencita88' });
    expect(otra.datos.nombre).toBe('Carmen');
    const fila = await env.DB.prepare('SELECT nombre, nombre_google FROM usuarios WHERE id = ?').bind(id).first();
    expect(fila).toEqual({ nombre: 'Carmen', nombre_google: 'carmencita88' });
  });

  it('cambiar el nombre: solo el administrador, con un nombre válido y de alguien de dentro', async () => {
    const a = await admin(), m = await miembro('g-ren2'); await entrar({ sub: 'g-ren-espera' });
    const id = await idDe('g-ren2');
    expect((await llamar(`/api/admin/miembros/${id}`, { metodo: 'PATCH', cookie: m.cookie, cuerpo: { nombre: 'Yo mismo' } })).estado).toBe(403);
    expect((await llamar(`/api/admin/miembros/${id}`, { metodo: 'PATCH', cookie: a.cookie, cuerpo: { nombre: '' } })).estado).toBe(400);
    expect((await llamar(`/api/admin/miembros/${await idDe('g-ren-espera')}`, { metodo: 'PATCH', cookie: a.cookie, cuerpo: { nombre: 'X' } })).estado).toBe(404);
    expect((await llamar(`/api/admin/miembros/${id}`, { metodo: 'PATCH', cookie: a.cookie, cuerpo: { nombre: 'Bien' }, origen: 'https://otra.web' })).estado).toBe(403);
  });

  it('una baja voluntaria deja un aviso para el administrador, que se borra al verlo', async () => {
    await limpiar();
    const a = await admin(), m = await miembro('g-adios'), p = await entrar({ sub: 'g-retira', given_name: 'Rita' });
    await env.DB.prepare("UPDATE usuarios SET nombre = 'Luisa' WHERE google_sub = 'g-adios'").run();
    await llamar('/api/yo', { metodo: 'DELETE', cookie: m.cookie });
    await llamar('/api/yo', { metodo: 'DELETE', cookie: p.cookie });
    expect((await llamar('/api/admin/resumen', { cookie: a.cookie })).datos).toEqual({ solicitudes: 0, bajas: 2 });
    const lista = (await llamar('/api/admin/bajas', { cookie: a.cookie })).datos;
    expect(lista.map(x => [x.tipo, x.nombre])).toEqual([['retira', 'Rita'], ['baja', 'Luisa']]);
    expect(Object.keys(lista[0]).sort().join()).toBe('creado_en,id,nombre,tipo');
    expect((await llamar('/api/admin/bajas/vistas', { metodo: 'POST', cookie: a.cookie, cuerpo: { hasta: lista[0].id } })).estado).toBe(204);
    expect((await llamar('/api/admin/bajas', { cookie: a.cookie })).datos).toEqual([]);
  });

  it('los avisos de baja de más de 30 días se borran solos; solo el administrador los ve', async () => {
    await limpiar();
    const a = await admin(), m = await miembro('g-mir');
    await env.DB.prepare("INSERT INTO avisos_admin (tipo, nombre, creado_en) VALUES ('baja', 'Antiguo', '2020-01-01T00:00:00Z')").run();
    expect((await llamar('/api/admin/bajas', { cookie: m.cookie })).estado).toBe(403);
    expect((await llamar('/api/admin/resumen', { cookie: m.cookie })).estado).toBe(403);
    expect((await llamar('/api/admin/bajas', { cookie: a.cookie })).datos).toEqual([]);
  });

  it('la tarea de cada hora borra los avisos de baja de más de 30 días aunque nadie entre en la administración', async () => {
    await limpiar();
    const hace = dias => new Date(Date.now() - dias * 864e5).toISOString();
    for (const [n, d] of [['Antiguo', 31], ['Reciente', 29]])
      await env.DB.prepare("INSERT INTO avisos_admin (tipo, nombre, creado_en) VALUES ('baja', ?, ?)").bind(n, hace(d)).run();
    const tareas = [];
    await app.scheduled({ cron: '7 * * * *' }, env, { waitUntil: t => tareas.push(t) });
    await Promise.all(tareas);
    expect((await env.DB.prepare('SELECT nombre FROM avisos_admin').all()).results.map(r => r.nombre)).toEqual(['Reciente']);
  });

  it('el resumen cuenta las solicitudes que esperan', async () => {
    await limpiar();
    const a = await admin(); await entrar({ sub: 'g-r1' }); await entrar({ sub: 'g-r2' });
    expect((await llamar('/api/admin/resumen', { cookie: a.cookie })).datos).toEqual({ solicitudes: 2, bajas: 0 });
  });

  it('baja voluntaria sin sesión → 401', async () => {
    expect((await llamar('/api/yo', { metodo: 'DELETE' })).estado).toBe(401);
  });
});
