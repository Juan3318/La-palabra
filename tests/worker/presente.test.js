// «Te tengo presente» y el adiós a «Para ti» (sus avisos están ahora en la entrada y en cada tarjeta).
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });

describe('te tengo presente', () => {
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
  it('las rutas de «Para ti» ya no existen', async () => {
    const a = await miembro('g-pt-x1');
    expect((await pedir('/api/para-ti', a.cookie)).estado).toBe(404);
    expect((await pedir('/api/para-ti/visto', a.cookie, 'POST', {})).estado).toBe(404);
    expect((await pedir('/api/peticiones/1/visto', a.cookie, 'POST', {})).estado).toBe(404);
  });
});
