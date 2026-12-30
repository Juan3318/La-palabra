// Quitar un Rosario viviente (T75; A100 y A101), y qué pasa si se retira la petición o alguien se da de baja (A104). Todo inventado.
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { llamar, miembro } from './ayuda.js';
import { limpiarIntencionesSolas } from '../../worker/novenas-solas.js';

const ASSETS = { fetch: async () => Response.json({ id: 'san-jose', nombre: 'Novena a San José', revisado: true }) };
// AVISOS_HORA 23: los avisos se quedan en la cola, donde se pueden mirar.
const entorno = (mas = {}) => ({ ...env, AVISOS_HORA: '23', NOVENAS_HOY: '2026-12-18', ASSETS, ...mas });
const pedir = (m, metodo, ruta, cuerpo, mas) => llamar(ruta, { metodo, cookie: m.cookie, cuerpo, entorno: entorno(mas) });
const avisos = async m => (await env.DB.prepare('SELECT cuerpo, destino FROM avisos_pendientes WHERE usuario_id = ? ORDER BY id').bind(m.id).all()).results;
const cuantas = async tabla => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).first()).n;
const vaciarCola = () => env.DB.prepare('DELETE FROM avisos_pendientes').run();
let n = 0, ana, bea, luis, eva;
beforeEach(async () => {
  await env.DB.batch(['peticiones', 'novenas_a_solas', 'avisos_pendientes', 'topes', 'borrados'].map(t => env.DB.prepare(`DELETE FROM ${t}`))); n++;
  [ana, bea, luis, eva] = [await miembro(`rq-a${n}`, 'Ana'), await miembro(`rq-b${n}`, 'Bea'), await miembro(`rq-l${n}`, 'Luis'), await miembro(`rq-e${n}`, 'Eva')];
});
const pide = async (extra = {}) => (await pedir(ana, 'POST', '/api/peticiones', { estado: 'pide', texto: 'Por mi padre, que lo operan', para: { personas: [bea.id, luis.id, eva.id] }, anonima: false, ...extra })).datos.id;
const convocar = (m, p) => pedir(m, 'POST', '/api/rosarios', { peticion: p, misterios: 5, serie: 'gozosos', plazo: { horas: 24 } });
// Bea ofrece un Rosario por lo que pide Ana. Se unen los que se digan y rezan su misterio los que se digan.
async function ofrecido(unidos = [], rezan = [], extra) {
  const p = await pide(extra), r = await convocar(bea, p), id = r.datos.id;
  expect(r.estado).toBe(201);
  for (const m of unidos) expect((await pedir(m, 'POST', `/api/rosarios/${id}/unirse`)).estado).toBe(200);
  for (const m of rezan) await rezar(m, id);
  await vaciarCola();
  return { p, id };
}
const ver = (m, id) => pedir(m, 'GET', `/api/rosarios/${id}`);
async function rezar(m, id) { const { mis } = (await ver(m, id)).datos; const r = await pedir(m, 'POST', `/api/rosarios/${id}/rezado`, { numero: mis[0].numero }); expect(r.estado).toBe(200); }
const quitar = (m, id, mas) => pedir(m, 'DELETE', `/api/rosarios/${id}`, undefined, mas);
const GRACIAS = 'Gracias por unirte al Rosario viviente, que termina aquí';

describe('ya cerrado, volver a la petición', () => {
  it('si la petición reposa, quien lo convocó no recibe adónde ir: solo quien pidió', async () => {
    const { p, id } = await ofrecido([luis], [luis]); await quitar(bea, id);
    for (const m of [ana, bea]) expect((await ver(m, id)).datos.peticion_id).toBe(p);
    const antes = '2026-10-01T08:00:00.000Z';
    await env.DB.batch([env.DB.prepare('UPDATE peticiones SET creada_en = ?, renovada_en = ? WHERE id = ?').bind(antes, antes, p), env.DB.prepare('UPDATE rosarios SET inicio_en = ?, cierre_en = ?, cerrado_en = ? WHERE id = ?').bind(antes, antes, antes, id)]);
    expect((await pedir(ana, 'GET', `/api/peticiones/${p}`)).datos.reposo).toBe(true);
    expect((await ver(bea, id)).datos.peticion_id).toBe(null); expect((await ver(ana, id)).datos.peticion_id).toBe(p);
  });
});

describe('quién puede quitarlo', () => {
  it('solo quien lo convocó; para los demás, como si no existiera', async () => {
    const { id } = await ofrecido([luis, ana]);
    for (const m of [ana, luis, eva]) { expect((await quitar(m, id)).estado).toBe(404); expect((await ver(m, id)).datos).not.toHaveProperty('convoca'); }
    expect((await quitar(bea, id)).estado).toBe(204);
    expect((await quitar(bea, id)).estado).toBe(404);
  });
  it('ya cerrado, no', async () => {
    const { id } = await ofrecido([luis], [luis]); await quitar(bea, id);
    expect((await quitar(bea, id)).estado).toBe(409); expect(await avisos(luis)).toHaveLength(1);
  });
  it('dos toques a la vez avisan una sola vez', async () => {
    for (const rezan of [[], [luis]]) {
      const { id } = await ofrecido([luis], rezan);
      expect((await Promise.all([quitar(bea, id), quitar(bea, id)])).map(r => r.estado)).toContain(204);
      expect(await avisos(luis)).toHaveLength(1);
    }
  });
  it('«otros» no cuenta a quien pidió, salvo si pidió sin nombre: no delata que se ha unido', async () => {
    const otros = async (...x) => { await env.DB.prepare('DELETE FROM peticiones').run(); return (await ver(bea, (await ofrecido(...x)).id)).datos.convoca.otros; };
    expect(await otros([])).toBe(false); expect(await otros([ana])).toBe(false); expect(await otros([ana, luis])).toBe(true);
    expect(await otros([ana], [], { anonima: true })).toBe(true);
  });
});

describe('con algo rezado se cierra, y lo rezado se guarda', () => {
  it('sale en «Rosarios ya rezados», sin decir quién dejó un misterio sin rezar', async () => {
    const { p, id } = await ofrecido([luis, eva], [luis, eva]);
    await quitar(bea, id);
    expect((await pedir(luis, 'GET', '/api/rosarios?cerrados=1')).datos).toMatchObject([{ id, abierto: false, rezados: 2, mis_rezados: [2] }]);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM rosario_misterios WHERE rosario_id = ? AND rezado_en IS NULL').bind(id).first()).n).toBe(0);
    expect((await pedir(eva, 'GET', `/api/peticiones/${p}`)).datos).toMatchObject({ rosario_id: id, velas: 2 });
  });
  it('los avisos: uno por persona, sin nombre, motivo ni texto; nunca a quien lo quita ni a quien no se unió', async () => {
    const { id } = await ofrecido([luis, ana], [luis, ana]);
    await quitar(bea, id);
    expect(await avisos(luis)).toEqual([{ cuerpo: `${GRACIAS}. Entre todos habéis rezado 2 misterios 📿`, destino: `rosario:${id}` }]);
    expect(await avisos(ana)).toEqual([{ cuerpo: 'Entre todos hemos rezado 2 misterios por ti 📿 El Rosario termina aquí, y tu petición sigue en La capilla.', destino: `rosario:${id}` }]);
    expect(await avisos(bea)).toEqual([]); expect(await avisos(eva)).toEqual([]);
  });
  it('un solo misterio', async () => {
    const { id } = await ofrecido([luis], [luis]); await quitar(bea, id);
    expect((await avisos(luis))[0].cuerpo).toBe(`${GRACIAS}. Entre todos habéis rezado 1 misterio 📿`);
    expect((await avisos(ana))[0].cuerpo).toMatch(/^Entre todos hemos rezado 1 misterio por ti/);
  });
});

describe('sin nada rezado se borra, y la petición sigue', () => {
  it('los avisos llevan a la petición, y se puede convocar otro, con otro número', async () => {
    const { p, id } = await ofrecido([luis]);
    await quitar(bea, id);
    expect((await ver(luis, id)).estado).toBe(404);
    expect(await avisos(luis)).toEqual([{ cuerpo: `${GRACIAS} 📿`, destino: `detalle:${p}` }]);
    expect(await avisos(ana)).toEqual([{ cuerpo: 'El Rosario viviente por lo que pides no seguirá. Tu petición sigue en La capilla.', destino: `detalle:${p}` }]);
    const otro = await convocar(luis, p); expect(otro.estado).toBe(201); expect(otro.datos.id).not.toBe(id); expect(String(otro.datos.id)).toMatch(/^\d{9}$/);
  });
  it('aunque la petición sea antigua, no pasa a reposo ese día', async () => {
    const { p, id } = await ofrecido();
    await env.DB.prepare("UPDATE peticiones SET creada_en = '2026-01-01T00:00:00.000Z' WHERE id = ?").bind(p).run();
    await quitar(bea, id);
    expect((await pedir(eva, 'GET', `/api/peticiones/${p}`)).datos).toMatchObject({ rosario_id: null });
  });
  it('si lo quita quien pidió, solo se avisa a los unidos; la invitación que esperaba a las 8:00 ya no sale', async () => {
    const p = await pide(), { id } = (await convocar(ana, p)).datos;
    await pedir(luis, 'POST', `/api/rosarios/${id}/unirse`);
    expect(await avisos(eva)).not.toEqual([]); await env.DB.prepare("DELETE FROM avisos_pendientes WHERE destino LIKE 'detalle:%'").run();
    await quitar(ana, id);
    expect(await avisos(eva)).toEqual([]); expect(await avisos(ana)).toEqual([]); expect(await avisos(luis)).toHaveLength(1);
  });
  it('convocar y quitar sin parar tiene un tope', async () => {
    const p = await pide(), estados = [];
    for (let k = 0; k < 7; k++) { const r = await convocar(bea, p); estados.push(r.estado); if (r.estado === 201) await quitar(bea, r.datos.id); }
    expect(estados).toEqual([201, 201, 201, 201, 201, 201, 429]);
  });
});

describe('si lo quitan justo cuando alguien hace algo', () => {
  // La base lo borra cuando el servidor va a escribir por primera vez en esa tabla.
  const alEscribir = (tabla, id) => { let hecho = false; const cual = new RegExp(`INTO ${tabla}\\b`);
    return new Proxy(env.DB, { get(t, k) { const v = t[k]; if (k !== 'prepare') return typeof v === 'function' ? v.bind(t) : v;
      return q => { const s = t.prepare(q); if (hecho || !cual.test(q)) return s;
        return { bind: (...b) => ({ run: async () => { hecho = true; await t.prepare('DELETE FROM rosarios WHERE id = ?').bind(id).run(); return s.bind(...b).run(); } }) }; }; } }); };
  it('unirse o rezar responde que ya no está, sin error y sin dejar nada suelto', async () => {
    for (const [ruta, tabla, cuerpo] of [['unirse', 'rosario_unidos'], ['rezado', 'rosario_misterios', { numero: 2 }], ['otro', 'rosario_misterios']]) {
      const { id } = await ofrecido(ruta === 'unirse' ? [] : [luis]);
      expect((await pedir(luis, 'POST', `/api/rosarios/${id}/${ruta}`, cuerpo, { DB: alEscribir(tabla, id) })).estado, ruta).toBe(404);
      expect(await cuantas('rosario_unidos') + await cuantas('rosario_misterios')).toBe(0);
    }
  });
  it('si alguien reza un instante antes, se cierra en lugar de borrarse, y su misterio cuenta', async () => {
    const { id } = await ofrecido([luis]); let hecho = false;
    const DB = new Proxy(env.DB, { get(t, k) { const v = t[k]; if (k === 'batch' && !hecho) return async o => { hecho = true; await rezar(luis, id); await vaciarCola(); return t.batch(o); }; return typeof v === 'function' ? v.bind(t) : v; } });
    expect((await quitar(bea, id, { DB })).estado).toBe(204);
    expect((await ver(luis, id)).datos).toMatchObject({ abierto: false, rezados: [2] });
    expect((await avisos(luis))[0].cuerpo).toContain('1 misterio');
  });
});

describe('si se retira la petición entera (A104)', () => {
  it('se borra también lo rezado; los unidos y quien lo ofreció lo saben, y ningún aviso habla de la petición', async () => {
    const { p, id } = await ofrecido([luis, ana], [luis]);
    expect((await pedir(ana, 'GET', `/api/peticiones/${p}`)).datos.rosario_unidos).toBe(true);
    expect((await pedir(luis, 'GET', `/api/peticiones/${p}`)).datos).not.toHaveProperty('rosario_unidos');
    expect((await pedir(luis, 'DELETE', `/api/peticiones/${p}`)).estado).toBe(404); expect(await avisos(bea)).toEqual([]);   // no es suya
    expect((await pedir(ana, 'DELETE', `/api/peticiones/${p}`)).estado).toBe(204);
    expect((await ver(luis, id)).estado).toBe(404); expect(await cuantas('rosario_misterios')).toBe(0);
    expect(await avisos(luis)).toEqual([{ cuerpo: `${GRACIAS}. Entre todos habéis rezado 1 misterio 📿`, destino: 'capilla' }]);
    expect(await avisos(bea)).toEqual([{ cuerpo: 'Gracias por ofrecer el Rosario viviente, que termina aquí. Entre todos habéis rezado 1 misterio 📿', destino: 'capilla' }]);
    expect(await avisos(ana)).toEqual([]);
  });
  it('sin nadie más unido, la pregunta no promete avisar; ya cerrado, tampoco se avisa', async () => {
    const p = await pide(), { id } = (await convocar(ana, p)).datos;
    expect((await pedir(ana, 'GET', `/api/peticiones/${p}`)).datos).not.toHaveProperty('rosario_unidos');
    await pedir(luis, 'POST', `/api/rosarios/${id}/unirse`); await rezar(luis, id); await quitar(ana, id); await vaciarCola();
    await pedir(ana, 'DELETE', `/api/peticiones/${p}`); expect(await avisos(luis)).toEqual([]);
  });
});

describe('de noche, primero se quita y luego se retira la petición o se va quien pidió', () => {
  it('los unidos conservan su aviso, que ya no lleva a la petición; el de quien pidió desaparece', async () => {
    for (const rezan of [[], [luis]]) for (const ruta of ['peticion', 'baja']) {
      const m = await miembro(`rq-x${n}${ruta}${rezan.length}`, 'Marta'); ana = m;
      const { p, id } = await ofrecido([luis, ana], rezan); await quitar(bea, id); expect(await avisos(ana)).toHaveLength(1);
      expect((await pedir(ana, 'DELETE', ruta === 'baja' ? '/api/yo' : `/api/peticiones/${p}`)).estado).toBe(204);
      expect(await avisos(luis)).toEqual([{ cuerpo: `${GRACIAS}${rezan.length ? '. Entre todos habéis rezado 1 misterio' : ''} 📿`, destino: 'capilla' }]);
      expect(await avisos(ana)).toEqual([]);
    }
  });
});

describe('las bajas (A104)', () => {
  it('varias bajas a la vez de la misma persona cuentan y avisan una sola vez', async () => {
    await ofrecido([luis]); await env.DB.prepare('DELETE FROM avisos_admin').run();
    const admin = await miembro(`rq-k${n}`, 'Juan'); await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(admin.id).run();
    await Promise.all(Array.from({ length: 6 }, () => pedir(ana, 'DELETE', '/api/yo')));
    expect(await cuantas('avisos_admin')).toBe(1); expect(await avisos(admin)).toHaveLength(1); expect(await avisos(luis)).toHaveLength(1);
  });
  const novena = async p => { const r = await pedir(bea, 'POST', '/api/novenas', { peticion: p, textos: 'san-jose', empieza: '2026-12-18' }); await pedir(luis, 'PUT', `/api/novenas/${r.datos.clave}/intencion`, { texto: 'Por mi hermana' }); return r.datos.clave; };
  const sola = async (m, clave) => (await pedir(m, 'GET', '/api/novenas?solas=1')).datos.find(x => x.clave === clave);
  it('si se va quien pidió, se avisa sin decir por qué, y la novena se puede seguir a solas', async () => {
    const { p, id } = await ofrecido([luis]), clave = await novena(p); await vaciarCola();
    expect((await pedir(ana, 'DELETE', '/api/yo')).estado).toBe(204);
    expect((await avisos(luis)).map(x => [x.cuerpo, x.destino]).sort()).toEqual([
      [`${GRACIAS} 📿`, 'capilla'], ['Gracias por unirte a la novena a San José. Ya no se reza en común, pero puedes seguir a solas 🙏', `novena:${clave}`]].sort());
    expect((await avisos(bea)).every(x => !x.cuerpo.includes('Ana'))).toBe(true); expect(await avisos(bea)).toHaveLength(2);
    expect(await sola(luis, clave)).toMatchObject({ tipo: 'a-solas', peticion: null, intencion: 'Por mi hermana' });
    expect((await ver(luis, id)).estado).toBe(404); expect(await cuantas('peticiones')).toBe(0);
  });
  it('lo mismo si la da de baja la administración', async () => {
    const { p } = await ofrecido([luis]), clave = await novena(p); await vaciarCola();
    const admin = await miembro(`rq-j${n}`, 'Juan'); await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(admin.id).run();
    expect((await pedir(admin, 'DELETE', `/api/admin/miembros/${ana.id}`)).estado).toBe(204);
    expect(await avisos(luis)).toHaveLength(2); expect(await sola(luis, clave)).toMatchObject({ tipo: 'a-solas' });
  });
  it('si se va quien los ofreció, siguen como estaban y no se avisa a nadie', async () => {
    const { p, id } = await ofrecido([luis]), clave = await novena(p); await vaciarCola();
    await pedir(bea, 'DELETE', '/api/yo');
    expect(await avisos(luis)).toEqual([]); expect(await avisos(ana)).toEqual([]);
    expect((await ver(luis, id)).datos).toMatchObject({ abierto: true, ofrece: null }); expect(await sola(luis, clave)).toMatchObject({ tipo: 'intencion' });
  });
  it('si preparar los avisos falla, la baja sigue adelante', async () => {
    const { p } = await ofrecido([luis]); await novena(p);
    const DB = new Proxy(env.DB, { get(t, k) { const v = t[k]; return k === 'prepare' ? q => t.prepare(/INTO novenas_a_solas|r\.ofrece_id AS ofrecio/.test(q) ? 'SELECT * FROM no_existe WHERE a = ? AND b = ? AND c = ?' : q) : typeof v === 'function' ? v.bind(t) : v; } });
    expect((await pedir(ana, 'DELETE', '/api/yo', undefined, { DB })).estado).toBe(204);
    expect(await env.DB.prepare('SELECT 1 FROM usuarios WHERE id = ?').bind(ana.id).first()).toBe(null);
  });
  it('la intención de una novena a solas se borra a los siete días de terminar, no antes (A105)', async () => {
    const { p } = await ofrecido([]), clave = await novena(p); await pedir(bea, 'DELETE', `/api/novenas/${clave}`);   // acaba el 26
    const queda = async hoy => { await limpiarIntencionesSolas({ ...env, NOVENAS_HOY: hoy }); return (await env.DB.prepare('SELECT intencion IS NOT NULL AS x, intencion_en IS NOT NULL AS y FROM novenas_a_solas WHERE clave = ?').bind(clave).first()); };
    expect(await queda('2026-12-26')).toEqual({ x: 1, y: 1 }); expect(await queda('2027-01-01')).toEqual({ x: 1, y: 1 }); expect(await queda('2027-01-02')).toEqual({ x: 0, y: 0 });
  });
});
