import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { entrar, llamar, miembro } from './ayuda.js';

const admin = () => entrar({ sub: 'g-ses-admin', email: 'admin@ejemplo.es', given_name: 'Juan' });
const sesionesDe = async id => (await env.DB.prepare('SELECT COUNT(*) AS n FROM sesiones WHERE usuario_id = ?').bind(id).first()).n;

describe('cerrar sesiones a distancia', () => {
  it('«cerrar en todos mis móviles» cierra todas las sesiones de la persona y solo las suyas', async () => {
    const a = await miembro('g-ses-1', 'Ana');
    const otroMovil = await entrar({ sub: 'g-ses-1' });
    const b = await miembro('g-ses-2', 'Blas');
    expect(await sesionesDe(a.id)).toBe(2);
    const r = await llamar('/api/salir-todos', { metodo: 'POST', cookie: a.cookie, cuerpo: {} });
    expect(r.estado).toBe(204);
    expect(r.setCookie).toContain('Max-Age=0');
    expect(await sesionesDe(a.id)).toBe(0);
    expect((await llamar('/api/yo', { cookie: otroMovil.cookie })).estado).toBe(401);
    expect((await llamar('/api/yo', { cookie: b.cookie })).estado).toBe(200);
  });

  it('sin sesión no se puede cerrar nada', async () => {
    expect((await llamar('/api/salir-todos', { metodo: 'POST', cuerpo: {} })).estado).toBe(401);
  });

  it('el administrador cierra las sesiones de otra persona sin borrarla', async () => {
    const a = await admin();
    const m = await miembro('g-ses-3', 'Carmen');
    const r = await llamar(`/api/admin/miembros/${m.id}/cerrar-sesiones`, { metodo: 'POST', cookie: a.cookie, cuerpo: {} });
    expect(r.estado).toBe(204);
    expect((await llamar('/api/yo', { cookie: m.cookie })).estado).toBe(401);
    expect(await env.DB.prepare('SELECT estado FROM usuarios WHERE id = ?').bind(m.id).first()).toMatchObject({ estado: 'aprobado' });
    expect((await llamar('/api/yo', { cookie: a.cookie })).estado).toBe(200);
  });

  it('nadie más que el administrador puede cerrar sesiones ajenas', async () => {
    const m = await miembro('g-ses-4'), o = await miembro('g-ses-5');
    const r = await llamar(`/api/admin/miembros/${o.id}/cerrar-sesiones`, { metodo: 'POST', cookie: m.cookie, cuerpo: {} });
    expect(r.estado).toBe(403);
    expect((await llamar('/api/yo', { cookie: o.cookie })).estado).toBe(200);
  });

  it('la lista de miembros dice en cuántos móviles tiene la sesión abierta cada uno', async () => {
    const a = await admin();
    const m = await miembro('g-ses-6', 'Dora');
    await entrar({ sub: 'g-ses-6' });
    const r = await llamar('/api/admin/miembros', { cookie: a.cookie });
    expect(r.datos.find(x => x.id === m.id).sesiones).toBe(2);
  });

  it('al entrar se borran las sesiones caducadas de todos', async () => {
    const m = await miembro('g-ses-7');
    await env.DB.prepare('UPDATE sesiones SET caduca_en = ? WHERE usuario_id = ?').bind('2000-01-01T00:00:00.000Z', m.id).run();
    await entrar({ sub: 'g-ses-8' });
    expect(await sesionesDe(m.id)).toBe(0);
  });
});
