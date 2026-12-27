// Límites de Cloudflare D1 que la base local de pruebas no impone:
// como mucho 100 parámetros por consulta y pocas consultas por petición (plan gratuito: 50).
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';

// Un env que cuenta las consultas y el mayor número de parámetros de una sola consulta.
function contador() {
  const st = { consultas: 0, maxParams: 0 };
  const DB = new Proxy(env.DB, {
    get(t, k) {
      if (k === 'prepare') return sql => {
        st.consultas++;
        const s = t.prepare(sql), b = s.bind.bind(s);
        s.bind = (...a) => { st.maxParams = Math.max(st.maxParams, a.length); return b(...a); };
        return s;
      };
      const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
    },
  });
  return { st, entorno: { ...env, DB } };
}
const publicar = (m, extra = {}) => llamar('/api/peticiones', { metodo: 'POST', cookie: m.cookie, cuerpo: { estado: 'pide', texto: 'Por mi padre', anonima: false, para: { todos: true }, ...extra } }).then(r => r.datos.id);

describe('límites de D1', () => {
  it('la lista y la entrada no pasan de 100 parámetros aunque se vean muchas peticiones', async () => {
    const a = await miembro('ld-a1', 'Ana');
    // 20 por persona y día es el tope: 6 personas publican 20 cada una.
    for (let j = 0; j < 6; j++) { const b = await miembro(`ld-b1-${j}`, `B${j}`); for (let i = 0; i < 20; i++) await publicar(b, { texto: `Por ${i}` }); }
    for (const ruta of ['/api/peticiones', '/api/capilla']) {
      const { st, entorno } = contador();
      const r = await llamar(ruta, { cookie: a.cookie, entorno });
      expect(r.estado).toBe(200);
      expect(st.maxParams).toBeLessThanOrEqual(100);
    }
  });

  it('un aviso para toda la familia sale también con más de 100 personas', async () => {
    const a = await miembro('ld-a9', 'Ana'), b = await miembro('ld-b9', 'Bea'), t = new Date().toISOString();
    const cols = (await env.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(b.id).first());
    const { id, google_id, google_sub, email, ...resto } = cols, clave = google_id !== undefined ? 'google_id' : google_sub !== undefined ? 'google_sub' : null;
    await env.DB.batch(Array.from({ length: 110 }, (_, i) => { const x = { ...resto, ...(clave ? { [clave]: `ld-m-${i}` } : {}), ...(email !== undefined ? { email: `m${i}@ejemplo.org` } : {}) }, k = Object.keys(x);
      return env.DB.prepare(`INSERT INTO usuarios (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).bind(...Object.values(x)); }));
    await llamar('/api/peticiones', { metodo: 'POST', cookie: a.cookie, entorno: { ...env, AVISOS_HORA: '23' }, cuerpo: { estado: 'pide', texto: 'Por mi padre', anonima: false, para: { todos: true } } });
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM avisos_pendientes WHERE usuario_id = ? AND creado_en >= ?').bind(b.id, t).first()).n).toBe(1);
  });

  it('la vela por todas con 20 intenciones hace pocas consultas', async () => {
    const a = await miembro('ld-a2', 'Ana'), b = await miembro('ld-b2', 'Bea');
    const ids = [];
    for (let i = 0; i < 20; i++) ids.push(await publicar(b, { texto: `Por ${i}` }));
    const { st, entorno } = contador();
    const r = await llamar('/api/rato/velas', { metodo: 'POST', cookie: a.cookie, cuerpo: { ids }, entorno });
    expect(r.datos).toEqual({ encendidas: 20 });
    expect(st.consultas).toBeLessThanOrEqual(15);
  });
});
