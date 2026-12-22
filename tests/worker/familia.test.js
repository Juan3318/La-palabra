import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { entrar, llamar } from './ayuda.js';
import { textoValido } from '../../worker/familia.js';

async function miembro(sub, nombre) {
  const r = await entrar({ sub, given_name: nombre });
  await env.DB.prepare("UPDATE usuarios SET estado = 'aprobado', nombre = ? WHERE google_sub = ?").bind(nombre, sub).run();
  return r;
}

describe('la familia', () => {
  it('sin sesión, 401; pendiente, 403', async () => {
    expect((await llamar('/api/familia')).estado).toBe(401);
    const p = await entrar({ sub: 'g-fam-p', given_name: 'Pendiente' });
    expect(await llamar('/api/familia', { cookie: p.cookie })).toMatchObject({ estado: 403, datos: { error: 'no-miembro' } });
  });

  it('un miembro ve a los demás aprobados, por nombre, sin él mismo ni pendientes', async () => {
    const yo = await miembro('g-fam-1', 'Zoe');
    await miembro('g-fam-2', 'Bea'); await miembro('g-fam-3', 'Ana'); await miembro('g-fam-5', 'Ángela');
    await entrar({ sub: 'g-fam-4', given_name: 'Espera' });
    const r = await llamar('/api/familia', { cookie: yo.cookie });
    expect(r.estado).toBe(200);
    const nombres = r.datos.map(p => p.nombre);
    expect(nombres).not.toContain('Zoe'); expect(nombres).not.toContain('Espera');
    expect(nombres.indexOf('Ana')).toBeLessThan(nombres.indexOf('Bea'));
    expect(nombres.indexOf('Ángela')).toBeLessThan(nombres.indexOf('Bea'));
    expect(r.datos.every(p => Object.keys(p).sort().join() === 'id,nombre')).toBe(true);
  });

  it('textoValido recorta y cuenta un emoji como un carácter', () => {
    expect(textoValido('  hola  ')).toBe('hola');
    expect(textoValido('')).toBeNull();
    expect(textoValido('   ')).toBeNull();
    expect(textoValido(42)).toBeNull();
    expect(textoValido('🙏'.repeat(280))).toBe('🙏'.repeat(280));
    expect(textoValido('a'.repeat(281))).toBeNull();
    expect(textoValido('a'.repeat(41), 40)).toBeNull();
  });
});
