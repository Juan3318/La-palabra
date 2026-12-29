import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { app, entrar, llamar, miembro } from './ayuda.js';
import { mesesCerrados, calcularPeriodo, cerrarPeriodos, periodoAnterior, madridAUtc } from '../../worker/resumen.js';
import { hoyMadrid } from '../../worker/peticiones.js';

const hoy = async () => (await env.DB.prepare('SELECT * FROM resumen_dia WHERE dia = ?').bind(hoyMadrid()).first()) || {};
const post = (ruta, cookie, cuerpo = {}) => llamar(ruta, { metodo: 'POST', cookie, cuerpo });
const pedir = (cookie, estado = 'pide') => post('/api/peticiones', cookie, { estado, texto: 'Por mi tío', para: { todos: true }, anonima: false });

describe('totales del día (sin nombres)', () => {
  it('las tablas de resumen no tienen ninguna columna que identifique a nadie', async () => {
    for (const t of ['resumen_dia', 'resumen_periodo']) {
      const { results } = await env.DB.prepare(`PRAGMA table_info(${t})`).all();
      for (const c of results.map(r => r.name)) expect(c, t).not.toMatch(/id|nombre|correo|texto|sub/);
    }
  });

  it('pedir, dar gracias, contar la respuesta, encender una vela y avisar suman cada uno lo suyo', async () => {
    const a = await miembro('g-res-1', 'Ana'), b = await miembro('g-res-2', 'Blas');
    const antes = await hoy();
    const p = await pedir(a.cookie);
    await pedir(a.cookie, 'gracias');
    await post(`/api/peticiones/${p.datos.id}/vela`, b.cookie);
    await post(`/api/peticiones/${p.datos.id}/vela`, b.cookie);          // la segunda del mismo día no cuenta
    await post('/api/presente', b.cookie, { a: a.id });
    await post(`/api/peticiones/${p.datos.id}/gracias`, a.cookie);
    const d = await hoy();
    expect(d.peticiones - (antes.peticiones || 0)).toBe(1);
    expect(d.gracias - (antes.gracias || 0)).toBe(1);
    expect(d.velas - (antes.velas || 0)).toBe(1);
    expect(d.presentes - (antes.presentes || 0)).toBe(1);
    expect(d.respuestas - (antes.respuestas || 0)).toBe(1);
  });

  it('a quién va cada publicación, cuántas van sin nombre y cuántas se retiran', async () => {
    const a = await miembro('g-res-d1'), b = await miembro('g-res-d2');
    const g = (await post('/api/grupos', a.cookie, { nombre: 'Primos', miembros: [b.id] })).datos.id;
    const antes = await hoy();
    const pub = cuerpo => post('/api/peticiones', a.cookie, { estado: 'pide', texto: 'Por algo', anonima: false, ...cuerpo });
    await pub({ para: { todos: true } });
    await pub({ para: { todos: true }, anonima: true });
    await pub({ para: { grupo: g } });
    const q = await pub({ para: { personas: [b.id] } });
    await llamar(`/api/peticiones/${q.datos.id}`, { metodo: 'DELETE', cookie: a.cookie });
    const d = await hoy(), mas = c => d[c] - (antes[c] || 0);
    expect([mas('a_familia'), mas('a_grupo'), mas('a_personas'), mas('anonimas'), mas('retiradas')]).toEqual([2, 1, 1, 1, 1]);
  });

  it('pedir entrar, dar paso y darse de baja también se cuentan, y la baja no borra los totales', async () => {
    const adm = await entrar({ sub: 'g-res-adm', email: 'admin@ejemplo.es', given_name: 'Juan' });
    const antes = await hoy();
    await entrar({ sub: 'g-res-3' });
    await entrar({ sub: 'g-res-3' });                                     // volver a entrar no es otra solicitud
    const { id } = await env.DB.prepare('SELECT id FROM usuarios WHERE google_sub = ?').bind('g-res-3').first();
    await post(`/api/admin/solicitudes/${id}/aprobar`, adm.cookie);
    const m = await miembro('g-res-4');
    await pedir(m.cookie);
    const conPeticion = await hoy();
    await llamar('/api/yo', { metodo: 'DELETE', cookie: m.cookie });
    const d = await hoy();
    expect(d.solicitudes - (antes.solicitudes || 0)).toBe(2);           // g-res-3 y g-res-4
    expect(d.altas - (antes.altas || 0)).toBe(1);                        // solo la que se aprobó desde administración
    expect(d.bajas - (antes.bajas || 0)).toBe(1);
    expect(d.peticiones).toBe(conPeticion.peticiones);                   // su petición se borró, el total no
  });
});

describe('cierre de periodos', () => {
  it('la hora de Madrid se convierte bien, también en verano', () => {
    expect(madridAUtc('2027-01-15')).toBe('2027-01-14T23:00:00.000Z');
    expect(madridAUtc('2027-07-15')).toBe('2027-07-14T22:00:00.000Z');
  });

  it('el periodo anterior: semana de lunes a lunes, mes, trimestre y año', () => {
    const ahora = new Date('2027-04-14T10:00:00Z');   // miércoles 14 de abril de 2027
    expect(periodoAnterior('semana', ahora)).toEqual({ inicio: '2027-04-05', fin: '2027-04-12' });
    expect(periodoAnterior('mes', ahora)).toEqual({ inicio: '2027-03-01', fin: '2027-04-01' });
    expect(periodoAnterior('trimestre', ahora)).toEqual({ inicio: '2027-01-01', fin: '2027-04-01' });
    expect(periodoAnterior('año', ahora)).toEqual({ inicio: '2026-01-01', fin: '2027-01-01' });
  });

  it('calcula personas activas, peticiones con vela y la mediana hasta la primera vela, y no repite', async () => {
    const a = await miembro('g-res-5'), b = await miembro('g-res-6'), c = await miembro('g-res-7');
    await env.DB.prepare("UPDATE usuarios SET aprobado_en = '2027-01-01T00:00:00.000Z' WHERE id IN (?, ?, ?)").bind(a.id, b.id, c.id).run();
    const mete = (autor, creada) => env.DB.prepare("INSERT INTO peticiones (autor_id, estado, texto, para_todos, anonima, creada_en) VALUES (?, 'pide', 'x', 1, 0, ?) RETURNING id").bind(autor, creada).first();
    const p1 = await mete(a.id, '2027-04-06T08:00:00.000Z'), p2 = await mete(a.id, '2027-04-07T08:00:00.000Z'), p3 = await mete(c.id, '2027-04-08T08:00:00.000Z');
    const vela = (p, u, creada) => env.DB.prepare('INSERT INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, ?, ?)').bind(p, u, creada.slice(0, 10), creada).run();
    await vela(p1.id, b.id, '2027-04-06T10:00:00.000Z');   // 2 h
    await vela(p2.id, b.id, '2027-04-07T12:00:00.000Z');   // 4 h
    await vela(p2.id, c.id, '2027-04-07T09:00:00.000Z');   // 1 h: la primera de p2
    await vela(p1.id, c.id, '2027-04-20T09:00:00.000Z');   // fuera de la semana: no cuenta como actividad
    await cerrarPeriodos(env, new Date('2027-04-14T03:00:00Z'));
    const s = await env.DB.prepare("SELECT * FROM resumen_periodo WHERE tipo = 'semana' AND inicio = '2027-04-05'").first();
    expect(s).toMatchObject({ fin: '2027-04-12', activos: 3, peticiones_vistas: 3, peticiones_con_vela: 2, horas_primera_vela: 1.5 });
    expect(s.miembros).toBeGreaterThanOrEqual(3);
    await env.DB.prepare('DELETE FROM peticiones WHERE id = ?').bind(p3.id).run();
    await cerrarPeriodos(env, new Date('2027-04-14T03:00:00Z'));          // una segunda vez no cambia lo cerrado
    expect(await env.DB.prepare("SELECT COUNT(*) n, MAX(peticiones_vistas) v FROM resumen_periodo WHERE tipo = 'semana' AND inicio = '2027-04-05'").first()).toEqual({ n: 1, v: 3 });
    expect(await env.DB.prepare("SELECT tipo FROM resumen_periodo WHERE inicio = '2027-03-01' AND tipo = 'mes'").first()).toEqual({ tipo: 'mes' });
  });

  it('mide días hasta dar gracias, peticiones con 3 personas o más, quién repite y cuánto se tarda en dar paso', async () => {
    const [a, b, c, d] = [await miembro('g-res-p1'), await miembro('g-res-p2'), await miembro('g-res-p3'), await miembro('g-res-p4')];
    const mete = (autor, creada, gracias = null) => env.DB.prepare("INSERT INTO peticiones (autor_id, estado, texto, para_todos, anonima, creada_en, gracias_en) VALUES (?, ?, 'x', 1, 0, ?, ?) RETURNING id")
      .bind(autor, gracias ? 'gracias' : 'pide', creada, gracias).first();
    const vela = (p, u, creada) => env.DB.prepare('INSERT INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, ?, ?)').bind(p, u, creada.slice(0, 10), creada).run();
    // Semana anterior (8-15 nov 2027): a y b acompañan.
    const vieja = await mete(a.id, '2027-11-09T08:00:00.000Z');
    await vela(vieja.id, b.id, '2027-11-09T09:00:00.000Z');
    // Semana que se cierra (15-22 nov 2027).
    const p1 = await mete(a.id, '2027-11-15T08:00:00.000Z', '2027-11-19T08:00:00.000Z');   // respondida a los 4 días
    const p2 = await mete(c.id, '2027-11-16T08:00:00.000Z', '2027-11-18T08:00:00.000Z');   // a los 2 días
    for (const u of [b, c, d]) await vela(p1.id, u.id, '2027-11-15T10:00:00.000Z');          // 3 personas
    await vela(p2.id, b.id, '2027-11-16T10:00:00.000Z');
    // Dos altas de esa semana: 10 h y 30 h de espera.
    await env.DB.prepare("UPDATE usuarios SET creado_en = '2027-11-15T00:00:00.000Z', aprobado_en = '2027-11-15T10:00:00.000Z' WHERE id = ?").bind(c.id).run();
    await env.DB.prepare("UPDATE usuarios SET creado_en = '2027-11-15T00:00:00.000Z', aprobado_en = '2027-11-16T06:00:00.000Z' WHERE id = ?").bind(d.id).run();
    await cerrarPeriodos(env, new Date('2027-11-24T03:00:00Z'));
    const s = await env.DB.prepare("SELECT * FROM resumen_periodo WHERE tipo = 'semana' AND inicio = '2027-11-15'").first();
    expect(s).toMatchObject({ dias_respuesta: 3, con_3_personas: 1, repiten: 2, horas_paso: 20 });   // repiten: a y b
  });

  it('48 horas de margen: una petición reciente no cuenta como «sin vela», y el periodo se cierra después', async () => {
    const a = await miembro('g-res-m1'), b = await miembro('g-res-m2');
    const mete = creada => env.DB.prepare("INSERT INTO peticiones (autor_id, estado, texto, para_todos, anonima, creada_en) VALUES (?, 'pide', 'x', 1, 0, ?) RETURNING id").bind(a.id, creada).first();
    const vela = (p, u, creada) => env.DB.prepare('INSERT INTO velas (peticion_id, usuario_id, dia, creada_en) VALUES (?, ?, ?, ?)').bind(p, u, creada.slice(0, 10), creada).run();
    await mete('2028-02-08T08:00:00.000Z');                              // semana del 7 al 13 de febrero de 2028, sin vela
    const p = await mete('2028-02-13T20:00:00.000Z');                     // domingo por la noche
    await vela(p.id, b.id, '2028-02-14T09:00:00.000Z');                   // la acompañan el lunes: a tiempo
    const semana = ahora => calcularPeriodo(env, '2028-02-07', '2028-02-14', new Date(ahora));
    expect(await semana('2028-02-14T03:00:00Z')).toMatchObject({ peticiones_vistas: 1, peticiones_recientes: 1, peticiones_con_vela: 0 });
    expect(await semana('2028-02-16T03:00:00Z')).toMatchObject({ peticiones_vistas: 2, peticiones_recientes: 0, peticiones_con_vela: 1 });
    await vela((await mete('2028-02-09T08:00:00.000Z')).id, b.id, '2028-03-20T09:00:00.000Z');   // semanas después: no cambia aquella semana
    expect(await semana('2028-04-01T03:00:00Z')).toMatchObject({ peticiones_vistas: 3, peticiones_con_vela: 1 });
    const guardada = () => env.DB.prepare("SELECT peticiones_con_vela n FROM resumen_periodo WHERE tipo = 'semana' AND inicio = '2028-02-07'").first();
    await cerrarPeriodos(env, new Date('2028-02-14T03:17:00Z')); expect(await guardada()).toBeNull();
    await cerrarPeriodos(env, new Date('2028-02-16T03:17:00Z')); expect(await guardada()).toEqual({ n: 1 });
  });

  it('el servidor tiene una tarea programada que cierra los periodos', async () => {
    expect(typeof app.scheduled).toBe('function');
  });
});

describe('datos del panel (solo el administrador, solo totales)', () => {
  const adm = () => entrar({ sub: 'g-pan-adm', email: 'admin@ejemplo.es', given_name: 'Juan' });
  const dia = (d, campos) => env.DB.prepare(`INSERT OR REPLACE INTO resumen_dia (dia, ${Object.keys(campos).join(', ')}) VALUES (?, ${Object.keys(campos).map(() => '?').join(', ')})`).bind(d, ...Object.values(campos)).run();
  const panel = (cookie, q) => llamar('/api/admin/panel?' + new URLSearchParams(q), { cookie });

  it('un Rosario viviente cuenta en lo pedido y también aparte', async () => {
    const m = await miembro('g-pan-ros'), antes = await hoy();
    const r = await post('/api/rosarios', m.cookie, { texto: 'Por la paz', para: { todos: true }, anonima: false, misterios: 5, serie: 'gozosos', plazo: { horas: 24 } });
    expect(r.estado).toBe(201);
    const d = await hoy();
    expect(d.rosarios - (antes.rosarios || 0)).toBe(1); expect(d.peticiones - (antes.peticiones || 0)).toBe(1); expect(d.novenas - (antes.novenas || 0)).toBe(0);
  });

  it('nadie más que el administrador lo ve', async () => {
    const m = await miembro('g-pan-1');
    expect((await panel(m.cookie, { desde: '2026-03-01', hasta: '2026-04-01' })).estado).toBe(403);
    expect((await panel(undefined, { desde: '2026-03-01', hasta: '2026-04-01' })).estado).toBe(401);
  });

  it('suma los días del periodo y del periodo con el que se compara', async () => {
    const a = await adm();
    await dia('2026-03-02', { peticiones: 4, velas: 10, gracias: 1, altas: 1, bajas: 0 });
    await dia('2026-03-20', { peticiones: 3, velas: 5, respuestas: 2, altas: 3 });
    await dia('2026-04-01', { peticiones: 9 });                             // fuera: el fin no se incluye
    await dia('2026-02-10', { peticiones: 2, velas: 4 });
    const r = await panel(a.cookie, { desde: '2026-03-01', hasta: '2026-04-01', cdesde: '2026-02-01', chasta: '2026-03-01' });
    expect(r.estado).toBe(200);
    expect(r.datos.actual).toMatchObject({ peticiones: 7, velas: 15, gracias: 1, respuestas: 2, altas: 4 });
    expect(r.datos.antes).toMatchObject({ peticiones: 2, velas: 4 });
  });

  it('trae los datos nuevos, y «repiten» por debajo de 3 sale como «menos de 3»', async () => {
    const a = await adm();
    await dia('2025-07-07', { peticiones: 4, a_familia: 2, a_grupo: 1, a_personas: 1, anonimas: 1, retiradas: 0 });
    await env.DB.prepare("INSERT OR REPLACE INTO resumen_periodo (tipo, inicio, fin, activos, miembros, peticiones_vistas, peticiones_con_vela, horas_primera_vela, dias_respuesta, con_3_personas, repiten, horas_paso, calculado_en) VALUES ('mes', '2025-07-01', '2025-08-01', 6, 9, 4, 3, 2, 3.5, 2, 2, 12, 'x')").run();
    const r = await panel(a.cookie, { desde: '2025-07-01', hasta: '2025-08-01', tipo: 'mes' });
    expect(r.datos.actual).toMatchObject({ a_familia: 2, a_grupo: 1, a_personas: 1, anonimas: 'menos-de-3', retiradas: 'menos-de-3', dias_respuesta: 3.5, con_3_personas: 2, repiten: 'menos-de-3', horas_paso: 12 });
  });

  it('las cifras de personas por debajo de 3 se dan como «menos de 3», nunca la cifra', async () => {
    const a = await adm();
    await dia('2025-05-05', { altas: 2, bajas: 1, peticiones: 1 });
    await env.DB.prepare("INSERT OR REPLACE INTO resumen_periodo (tipo, inicio, fin, activos, miembros, peticiones_vistas, peticiones_con_vela, horas_primera_vela, calculado_en) VALUES ('mes', '2025-05-01', '2025-06-01', 2, 9, 1, 1, 3, 'x')").run();
    const r = await panel(a.cookie, { desde: '2025-05-01', hasta: '2025-06-01', tipo: 'mes' });
    expect(r.datos.actual).toMatchObject({ altas: 'menos-de-3', bajas: 'menos-de-3', activos: 'menos-de-3', miembros: 9, peticiones: 1 });
    expect(JSON.stringify(r.datos)).not.toMatch(/"(altas|bajas|activos)":[12]\b/);
  });

  it('las cifras delicadas, solo de meses, trimestres y años ya terminados, aunque la pantalla diga otra cosa', async () => {
    const a = await adm(), NADA = { activos: null, repiten: null, altas: null, bajas: null, solicitudes: null, anonimas: null, retiradas: null };
    await dia('2025-09-03', { altas: 4, bajas: 3, solicitudes: 5, anonimas: 3, retiradas: 3, peticiones: 6 });
    // Fechas a medida, una semana, y un trozo que dice ser «mes»: ni solas ni al comparar.
    for (const q of [{ desde: '2025-09-01', hasta: '2025-09-08' }, { desde: '2025-09-01', hasta: '2025-09-08', tipo: 'semana' }, { desde: '2025-09-01', hasta: '2025-09-09', tipo: 'mes' }, { desde: '2025-08-01', hasta: '2025-10-01', tipo: 'trimestre' }]) {
      const r = await panel(a.cookie, { ...q, cdesde: '2025-09-02', chasta: '2025-09-10' });
      expect(r.datos.actual, JSON.stringify(q)).toMatchObject({ ...NADA, peticiones: 6 }); expect(r.datos.antes).toMatchObject(NADA);
    }
    // Lo que aún no ha terminado, tampoco.
    const [y, m] = hoyMadrid().split('-').map(Number), curso = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    expect((await panel(a.cookie, { desde: `${hoyMadrid().slice(0, 7)}-01`, hasta: curso, tipo: 'mes' })).datos.actual).toMatchObject(NADA);
    // El mes, el trimestre y el año terminados, sí.
    for (const [desde, hasta, tipo] of [['2025-09-01', '2025-10-01', 'mes'], ['2025-07-01', '2025-10-01', 'trimestre']]) {
      const { actual } = (await panel(a.cookie, { desde, hasta, tipo })).datos;
      expect(actual.altas).toBeGreaterThanOrEqual(4); expect(actual.activos).not.toBeNull();
    }
    expect(mesesCerrados('2025-01-01', '2026-01-01')).toBe(true); expect(mesesCerrados('2025-02-01', '2026-02-01')).toBe(false);
  });

  it('no deja pedir menos de 7 días ni fechas mal escritas', async () => {
    const a = await adm();
    expect((await panel(a.cookie, { desde: '2026-03-01', hasta: '2026-03-05' })).datos).toEqual({ error: 'periodo' });
    expect((await panel(a.cookie, { desde: 'ayer', hasta: '2026-03-05' })).estado).toBe(400);
    expect((await panel(a.cookie, { desde: '2026-03-01', hasta: '2026-04-01', cdesde: '2026-02-27', chasta: '2026-03-01' })).estado).toBe(400);
  });

  it('la gráfica termina en la semana de hoy: nunca trae semanas que no han llegado', async () => {
    const a = await adm(), año = +hoyMadrid().slice(0, 4);
    const r = await panel(a.cookie, { desde: `${año}-01-01`, hasta: `${año + 2}-01-01` });
    expect(r.datos.semanas).toHaveLength(12);
    const ultima = r.datos.semanas.at(-1).inicio, dias = (Date.parse(hoyMadrid()) - Date.parse(ultima)) / 864e5;
    expect(dias).toBeGreaterThanOrEqual(0); expect(dias).toBeLessThan(7);
  });

  it('dice desde cuándo hay datos y trae las peticiones de las últimas 12 semanas', async () => {
    const a = await adm();
    const r = await panel(a.cookie, { desde: '2026-03-01', hasta: '2026-04-01' });
    expect(r.datos.datos_desde).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.datos.semanas).toHaveLength(12);
    expect(r.datos.semanas.every(s => /^\d{4}-\d{2}-\d{2}$/.test(s.inicio) && Number.isInteger(s.peticiones))).toBe(true);
  });
});

describe('«Te tengo presente», al cerrar el año (A89)', () => {
  it('se borran los del año cerrado, el 11 de enero, y nunca antes de guardar la cifra del año', async () => {
    const a = await miembro('g-res-p1', 'Ana'), b = await miembro('g-res-p2', 'Blas');
    await env.DB.prepare('DELETE FROM presentes').run();
    for (const f of ['2030-06-01T10:00:00.000Z', '2030-12-31T22:59:00.000Z', '2030-12-31T23:01:00.000Z', '2031-01-05T10:00:00.000Z'])
      await env.DB.prepare('INSERT INTO presentes (de_id, a_id, creado_en) VALUES (?, ?, ?)').bind(a.id, b.id, f).run();
    const quedan = async () => (await env.DB.prepare('SELECT creado_en FROM presentes ORDER BY creado_en').all()).results.map(x => x.creado_en.slice(0, 16));
    await cerrarPeriodos(env, new Date('2031-01-10T03:17:00Z')); expect(await quedan()).toHaveLength(4);   // la primera semana del año aún los necesita
    await cerrarPeriodos(env, new Date('2031-01-11T03:17:00Z')); expect(await quedan()).toEqual(['2030-12-31T23:01', '2031-01-05T10:00']);   // las 00:01 en Madrid ya es 2031
    expect((await env.DB.prepare("SELECT activos FROM resumen_periodo WHERE tipo = 'año' AND inicio = '2030-01-01'").first()).activos).toBe(1);
  });

  it('si el año no se ha podido cerrar, no se borra nada', async () => {
    await env.DB.prepare("INSERT INTO presentes (de_id, a_id, creado_en) SELECT MIN(id), MAX(id), '2032-05-01T10:00:00.000Z' FROM usuarios").run();
    const roto = { DB: { prepare: q => { if (q.includes('INTO resumen_periodo')) throw new Error('no'); return env.DB.prepare(q); } } };
    await cerrarPeriodos(roto, new Date('2033-01-20T03:17:00Z'));
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM presentes WHERE creado_en LIKE '2032%'").first()).n).toBe(1);
  });

  it('si falta cerrar diciembre o el trimestre, espera; el 1 de abril ya no se podrían cerrar y se borra', async () => {
    const quedan = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM presentes WHERE creado_en LIKE '2034%'").first()).n;
    await env.DB.prepare("INSERT INTO presentes (de_id, a_id, creado_en) SELECT MIN(id), MAX(id), '2034-12-30T10:00:00.000Z' FROM usuarios").run();
    for (const [tipo, inicio] of [['mes', '2034-12-01'], ['trimestre', '2034-10-01'], ['semana', '2034-12-25']]) {
      const roto = { DB: { prepare: q => { const s = env.DB.prepare(q); return !q.includes('INTO resumen_periodo') ? s : { bind: (...v) => { if (v[0] === tipo && v[1] === inicio) throw new Error('no'); return s.bind(...v); } }; } } };
      await env.DB.prepare("DELETE FROM resumen_periodo WHERE inicio >= '2034-01-01'").run();
      for (const dia of ['01-04', '01-12', '03-30']) await cerrarPeriodos(roto, new Date(`2035-${dia}T03:17:00Z`));
      expect(await quedan(), tipo).toBe(1);
    }
    await env.DB.prepare("DELETE FROM resumen_periodo WHERE tipo = 'mes' AND inicio = '2034-12-01'").run();
    await cerrarPeriodos(env, new Date('2035-04-02T03:17:00Z')); expect(await quedan()).toBe(0);
  });

  it('la semana que cruza el año también se espera', async () => {
    await env.DB.prepare("INSERT INTO presentes (de_id, a_id, creado_en) SELECT MIN(id), MAX(id), '2035-12-31T10:00:00.000Z' FROM usuarios").run();
    const quedan = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM presentes WHERE creado_en LIKE '2035-12%'").first()).n;
    const roto = { DB: { prepare: q => { const s = env.DB.prepare(q); return !q.includes('INTO resumen_periodo') ? s : { bind: (...v) => { if (v[0] === 'semana') throw new Error('no'); return s.bind(...v); } }; } } };
    await cerrarPeriodos(roto, new Date('2036-01-12T03:17:00Z')); expect(await quedan()).toBe(1);   // 31 dic 2035 es lunes: esa semana acaba el 7 de enero
    await cerrarPeriodos(env, new Date('2036-01-12T03:17:00Z')); expect(await quedan()).toBe(0);
  });

  it('un mes ya cerrado da la cifra guardada también en «a medida»', async () => {
    const jefe = await miembro('g-res-pj', 'Jefe'); await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(jefe.id).run();
    await env.DB.prepare("INSERT OR REPLACE INTO resumen_periodo (tipo, inicio, fin, activos, miembros, peticiones_vistas, peticiones_con_vela, repiten, calculado_en) VALUES ('mes', '2025-03-01', '2025-04-01', 9, 9, 0, 0, 5, 'x')").run();
    const r = await llamar('/api/admin/panel?desde=2025-03-01&hasta=2025-04-01', { cookie: jefe.cookie });
    expect(JSON.stringify(r.datos)).toContain('"activos":9');
  });
});
