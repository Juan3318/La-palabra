import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { tokenDePrueba } from './claves-prueba.js';
import { entrar, llamar } from './ayuda.js';

const cuenta = async sub => (await env.DB.prepare('SELECT COUNT(*) AS n FROM usuarios WHERE google_sub = ?').bind(sub).first()).n;

describe('entrar con Google', () => {
  it('una persona nueva queda en espera y recibe su sesión', async () => {
    const r = await entrar({ sub: 'g-nueva' });
    expect(r.estado).toBe(200);
    expect(r.datos).toEqual({ nombre: 'Ana', estado: 'pendiente', es_admin: false });
    for (const parte of ['pl_sesion=', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/api', 'Max-Age=15552000']) expect(r.setCookie).toContain(parte);
  });

  it('el correo de ADMIN_CORREO entra aprobado y como administrador, sin importar mayúsculas', async () => {
    const r = await entrar({ sub: 'g-admin', email: 'Admin@Ejemplo.ES', given_name: 'Juan' });
    expect(r.datos).toEqual({ nombre: 'Juan', estado: 'aprobado', es_admin: true });
  });

  it('la misma cuenta desde dos móviles es una sola persona con dos sesiones', async () => {
    const a = await entrar({ sub: 'g-dos' }), b = await entrar({ sub: 'g-dos' });
    expect(await cuenta('g-dos')).toBe(1);
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE u.google_sub = ?').bind('g-dos').first();
    expect(n).toBe(2);
    expect((await llamar('/api/yo', { cookie: a.cookie })).estado).toBe(200);
    expect((await llamar('/api/yo', { cookie: b.cookie })).estado).toBe(200);
  });

  it('dos toques seguidos en «Continuar con Google» no fallan ni duplican a la persona', async () => {
    const [a, b] = await Promise.all([entrar({ sub: 'g-doble' }), entrar({ sub: 'g-doble' })]);
    expect([a.estado, b.estado]).toEqual([200, 200]);
    expect(await cuenta('g-doble')).toBe(1);
  });

  it('volver a entrar no cambia el estado', async () => {
    await entrar({ sub: 'g-vuelve' });
    await env.DB.prepare("UPDATE usuarios SET estado = 'aprobado' WHERE google_sub = 'g-vuelve'").run();
    expect((await entrar({ sub: 'g-vuelve' })).datos.estado).toBe('aprobado');
  });

  it('token de otra aplicación, caducado o con correo sin verificar → 401', async () => {
    const casos = [{ sub: 'g-mal1', aud: 'otra-app' }, { sub: 'g-mal2', exp: Math.floor(Date.now() / 1000) - 60 }, { sub: 'g-mal3', email_verified: false }];
    for (const campos of casos) {
      const r = await entrar(campos);
      expect(r.estado).toBe(401);
      expect(r.datos).toEqual({ error: 'token' });
      expect(await cuenta(campos.sub)).toBe(0);
    }
  });

  it('un token mal formado → 401', async () => {
    const r = await llamar('/api/entrar', { metodo: 'POST', cuerpo: { credential: 'no-es-un-token', consentimiento: 'borrador-1' } });
    expect(r.estado).toBe(401);
  });

  it('sin consentimiento no se registra', async () => {
    const credential = await tokenDePrueba({ sub: 'g-sin' });
    const r = await llamar('/api/entrar', { metodo: 'POST', cuerpo: { credential } });
    expect(r).toMatchObject({ estado: 400, datos: { error: 'consentimiento' } });
    expect(await cuenta('g-sin')).toBe(0);
  });

  it('una petición desde otro origen se rechaza', async () => {
    const credential = await tokenDePrueba({ sub: 'g-otro' });
    const r = await llamar('/api/entrar', { metodo: 'POST', cuerpo: { credential, consentimiento: 'borrador-1' }, origen: 'https://otro.ejemplo' });
    expect(r).toMatchObject({ estado: 403, datos: { error: 'origen' } });
    expect(await cuenta('g-otro')).toBe(0);
  });

  it('/api/yo sin cookie es 401 y con cookie devuelve nombre, estado y es_admin, nunca sub ni correo', async () => {
    expect(await llamar('/api/yo')).toMatchObject({ estado: 401, datos: { error: 'sin-sesion' } });
    const { cookie } = await entrar({ sub: 'g-yo' });
    const r = await llamar('/api/yo', { cookie });
    expect(r.datos).toEqual({ nombre: 'Ana', estado: 'pendiente', es_admin: false });
  });

  it('una cookie inventada no vale', async () => {
    expect((await llamar('/api/yo', { cookie: 'pl_sesion=inventada' })).estado).toBe(401);
  });

  it('salir borra la sesión', async () => {
    const { cookie } = await entrar({ sub: 'g-sale' });
    const r = await llamar('/api/salir', { metodo: 'POST', cookie, cuerpo: {} });
    expect(r.estado).toBe(204);
    expect(r.setCookie).toContain('Max-Age=0');
    expect((await llamar('/api/yo', { cookie })).estado).toBe(401);
  });

  it('una sesión caducada no vale', async () => {
    const { cookie } = await entrar({ sub: 'g-caduca' });
    await env.DB.prepare("UPDATE sesiones SET caduca_en = '2000-01-01T00:00:00.000Z' WHERE usuario_id = (SELECT id FROM usuarios WHERE google_sub = 'g-caduca')").run();
    expect((await llamar('/api/yo', { cookie })).estado).toBe(401);
  });

  it('el nombre se recorta a 60 caracteres y, sin nombre de pila, usa el completo', async () => {
    expect((await entrar({ sub: 'g-largo', given_name: 'x'.repeat(80) })).datos.nombre).toHaveLength(60);
    expect((await entrar({ sub: 'g-sinpila', given_name: undefined, name: 'Pedro Ruiz' })).datos.nombre).toBe('Pedro Ruiz');
  });
});
