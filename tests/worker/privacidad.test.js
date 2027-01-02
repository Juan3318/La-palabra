// La tabla de Privadio (.claude/agents/privadio.md): qué guarda el servidor, quién lo ve y cuánto dura.
// Todo con personas y textos inventados. Lo que alguien puede hacer sin permiso lo prueba Segurio (seguridad.test.js).
import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { entrar, llamar, miembro } from './ayuda.js';

// Un dato nuevo hace fallar la prueba hasta que se apunta aquí: ¿hace falta?, ¿quién lo ve?, ¿cuánto dura?
// [columnas, quién lo ve, cuánto dura]. «Nadie»: solo lo usa el servidor.
const QUE_GUARDA = {
  usuarios: ['id google_sub correo nombre estado es_admin consentimiento_version consentimiento_en creado_en nombre_google aprobado_en visto_en peticiones_vistas_en gracias_vistas_en avisos prueba_en vistas_desde',
    'El nombre, la familia. El correo y el nombre de Google, el administrador. Lo demás, nadie', 'Hasta la baja'],
  sesiones: ['token_hash usuario_id caduca_en', 'Cuántas tiene cada uno, el administrador', '180 días, o al cerrar'],
  peticiones: ['id autor_id estado texto respuesta para_todos grupo_nombre anonima creada_en gracias_en velas_vistas_en vela_avisada_en renovada_en sigue_en',
    'Quien elige el autor. El nombre del grupo, solo el autor. Si es sin nombre, nadie sabe de quién es', 'Hasta que se retira o la baja'],
  destinatarios: ['peticion_id usuario_id', 'El autor', 'Lo que la petición'],
  velas: ['peticion_id usuario_id dia creada_en', 'Quién, el autor. Cuántas, quien ve la petición', 'Lo que la petición'],
  novedades: ['id peticion_id texto creada_en', 'Quien ve la petición', 'Lo que la petición'],
  reacciones: ['novedad_id peticion_id usuario_id r creada_en', 'El autor', 'Lo que la petición'],
  vistas: ['usuario_id peticion_id vista_en', 'Nadie: sirve para pintar «Nuevo» a cada uno', 'Lo que la petición'],
  grupos: ['id dueno_id nombre creado_en', 'Su dueño', 'Hasta que lo borra o la baja'],
  grupo_miembros: ['grupo_id usuario_id', 'Su dueño', 'Lo que el grupo'],
  presentes: ['id de_id a_id creado_en', 'Quien lo recibe, 7 días', 'Hasta cerrar el año (11 de enero), o la baja de uno de los dos'],
  rosarios: ['id peticion_id n_misterios serie inicio_en cierre_en libera_en alargado ayuda_dia cerrado_en union_avisada_en unidos_sin_avisar de_otro ofrece_id intencion_avisada_en', 'Quien ve la petición', 'Lo que la petición'],
  rosario_unidos: ['rosario_id usuario_id unido_en intencion intencion_anonima intencion_en', 'Quien ve el Rosario', 'Lo que el Rosario'],
  rosario_misterios: ['rosario_id numero usuario_id asignado_en rezado_en', 'Quién reza cada uno, quien comparte misterio. Cuántos quedan, quien convoca, nunca de quién', 'Lo rezado, lo que el Rosario; lo que no se rezó, hasta que termina'],
  rosarios_hora: ['id peticion_id serie empieza_en creado_en avisado_en cerrado_en n_rezaron', 'Quien ve la petición', 'Lo que la petición'],
  rosario_hora_gente: ['rosario_id usuario_id unido_en intencion intencion_anonima intencion_en entro_en visto_en', 'Quien ve el Rosario', 'Hasta que se cierra: queda solo cuántos'],
  novenas: ['id clave tipo textos peticion_id desde hasta creada_en avisada_en de_otro ofrece_id intencion_avisada_en', 'Quien ve la petición; las del calendario, la familia', 'Lo que la petición'],
  novena_miembros: ['novena_id usuario_id unido_en intencion intencion_anonima intencion_en', 'Cuántos, y las intenciones, quien ve la novena', 'Lo que la novena, o la baja'],
  novenas_a_solas: ['novena_id usuario_id clave textos desde hasta peticion_id intencion intencion_en', 'Solo esa persona', 'La intención, siete días después de terminar; lo demás, hasta la baja. Si se retira la petición, de ella no queda texto ni enlace'],
  suscripciones: ['id usuario_id endpoint p256dh auth creada_en', 'Nadie', 'Hasta desactivar los avisos'],
  avisos_pendientes: ['id usuario_id cuerpo destino creado_en de_id', 'Quien lo recibe', 'Hasta las 8:00'],
  topes: ['usuario_id accion dia n', 'Nadie', 'Dos días'],
  avisos_admin: ['id tipo nombre creado_en', 'El administrador', 'Hasta verlo, o 30 días'],
  borrados: ['id tipo a_id b_id creado_en borrado_en', 'Nadie: números, sin nombres ni textos', '28 días'],
  copia_estado: ['clave valor', 'El administrador', 'Siempre: no es de nadie'],
  resumen_dia: ['dia peticiones gracias respuestas velas presentes solicitudes altas bajas a_familia a_grupo a_personas anonimas retiradas novedades reacciones rosarios novenas', 'El administrador: solo totales', 'Siempre: no es de nadie'],
  resumen_periodo: ['tipo inicio fin activos miembros peticiones_vistas peticiones_con_vela horas_primera_vela calculado_en dias_respuesta con_3_personas repiten horas_paso', 'El administrador: solo totales', 'Siempre: no es de nadie'],
};

// La otra base: las copias de seguridad.
const EN_COPIAS = {
  copias: ['id creada_en filas trozos buena', 'Nadie: fechas y tamaño', '21 días'],
  copia_trozos: ['copia_id n datos', 'Nadie: cifrado entero, con lo de SE_COPIA (worker/copia.js)', '21 días'],
  borrados: ['tipo a_id b_id creado_en borrado_en', 'Nadie: números, sin nombres ni textos', '28 días'],
};

const HOY = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
const pasado = new Date(Date.parse(`${HOY}T12:00:00Z`) + 2 * 864e5).toISOString().slice(0, 10);
const entorno = { ...env, AVISOS_HORA: '23', NOVENAS_HOY: HOY, ASSETS: { fetch: async () => Response.json({ id: 'por-una-intencion', nombre: 'Novena', revisado: true }) } };
const pedir = (m, metodo, ruta, cuerpo) => llamar(ruta, { metodo, cookie: m.cookie, cuerpo: metodo === 'GET' ? undefined : cuerpo ?? {}, entorno });
const hecho = async (m, metodo, ruta, cuerpo) => { const r = await pedir(m, metodo, ruta, cuerpo); expect(r.estado, `${metodo} ${ruta}`).toBeLessThan(300); return r.datos; };
const filas = async t => (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results;

let ana, berta, caro, admin, p, r;
beforeAll(async () => {
  ana = await miembro('pri-ana', 'Ana Privada'); berta = await miembro('pri-berta', 'Berta Privada'); caro = await miembro('pri-caro', 'Caro Privada');
  admin = await entrar({ sub: 'pri-admin', email: 'admin@ejemplo.es' });
  const para = { personas: [berta.id, caro.id] };
  p = (await hecho(ana, 'POST', '/api/peticiones', { estado: 'pide', texto: 'PRIVADO de Ana', para })).id;
  const n = (await hecho(ana, 'POST', `/api/peticiones/${p}/novedades`, { texto: 'PRIVADO novedad' })).id;
  await hecho(ana, 'POST', '/api/grupos', { nombre: 'PRIVADO grupo', miembros: [berta.id] });
  // Berta hace de todo en lo de Ana.
  await hecho(berta, 'POST', `/api/peticiones/${p}/vela`); await hecho(berta, 'POST', `/api/peticiones/${p}/vista`); await hecho(berta, 'PUT', '/api/reacciones', { novedad: n, r: 'rezo' });
  await hecho(berta, 'POST', '/api/presente', { a: ana.id });
  r = (await hecho(ana, 'POST', '/api/rosarios', { peticion: p, misterios: 5, serie: 'gozosos', plazo: { fecha: pasado } })).id;
  await hecho(berta, 'POST', `/api/rosarios/${r}/unirse`); await hecho(berta, 'PUT', `/api/rosarios/${r}/intencion`, { texto: 'PRIVADO de Berta', anonima: true });
  const h = (await hecho(ana, 'POST', '/api/horas', { texto: 'PRIVADO hora', para, anonima: false, dia: pasado, hora: '21:00', serie: 'gozosos' })).id;
  await hecho(berta, 'POST', `/api/horas/${h}/unirse`);
  const v = (await hecho(ana, 'POST', '/api/novenas', { peticion: p, empieza: HOY })).clave;
  await hecho(berta, 'POST', `/api/novenas/${v}/unirme`); await hecho(berta, 'PUT', `/api/novenas/${v}/intencion`, { texto: 'PRIVADO de Berta', anonima: true });
  // Otra novena, que Ana quitó y Berta sigue a solas.
  const s = (await hecho(ana, 'POST', '/api/novenas', { texto: 'PRIVADO novena quitada', para, anonima: false, empieza: HOY })).clave;
  await hecho(berta, 'PUT', `/api/novenas/${s}/intencion`, { texto: 'PRIVADO de Berta', anonima: true }); await hecho(ana, 'DELETE', `/api/novenas/${s}`);
  // Y tiene lo suyo.
  await hecho(berta, 'POST', '/api/peticiones', { estado: 'pide', texto: 'PRIVADO suyo', para: { todos: true } }); await hecho(berta, 'POST', '/api/grupos', { nombre: 'PRIVADO', miembros: [caro.id] });
  await env.DB.prepare('INSERT INTO suscripciones (usuario_id, endpoint, p256dh, auth, creada_en) VALUES (?, ?, ?, ?, ?)').bind(berta.id, 'https://fcm.googleapis.com/fcm/send/pri-berta', 'x', 'y', HOY).run();
});

describe('Privadio: qué se guarda', () => {
  it('cada dato del servidor está en la tabla, con quién lo ve y cuánto dura', async () => {
    for (const [base, tabla] of [[env.DB, QUE_GUARDA], [env.COPIAS, EN_COPIAS]]) {
      const { results: tablas } = await base.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'd1_migrations'").all();
      const hay = {};
      for (const { name } of tablas) hay[name] = (await base.prepare(`SELECT name FROM pragma_table_info('${name}')`).all()).results.map(c => c.name).sort();
      expect(hay, 'apunta el dato nuevo en la tabla').toEqual(Object.fromEntries(Object.entries(tabla).map(([t, [c]]) => [t, c.split(' ').sort()])));
      for (const [t, [, quien, cuanto]] of Object.entries(tabla)) expect(quien && cuanto, t).toBeTruthy();
    }
  });
});

describe('Privadio: quién ve qué', () => {
  it('el administrador no ve lo que no es para él', async () => {
    expect((await pedir(admin, 'GET', `/api/peticiones/${p}`)).estado).toBe(404); expect((await pedir(admin, 'GET', `/api/rosarios/${r}`)).estado).toBe(404);
    for (const ruta of ['/api/peticiones', '/api/rosarios', '/api/horas', '/api/novenas', '/api/grupos', '/api/admin/miembros', '/api/admin/resumen', `/api/admin/panel?desde=${HOY}&hasta=${pasado}`])
      expect(JSON.stringify((await pedir(admin, 'GET', ruta)).datos), ruta).not.toMatch(/PRIVADO (de|novedad|grupo|hora)/);
  });

  it('de cada persona, el administrador ve estos datos y ninguno más', async () => {
    const m = (await pedir(admin, 'GET', '/api/admin/miembros')).datos.find(x => x.id === berta.id);
    expect(Object.keys(m).sort()).toEqual(['aprobado_en', 'correo', 'es_admin', 'id', 'nombre', 'nombre_google', 'sesiones']);
    expect(JSON.stringify((await pedir(admin, 'GET', `/api/admin/panel?desde=${HOY}&hasta=${pasado}`)).datos)).not.toMatch(/Privada|@ejemplo/);
  });

  it('la familia solo ve el nombre de los demás', async () => {
    for (const m of (await pedir(caro, 'GET', '/api/familia')).datos) expect(Object.keys(m).sort()).toEqual(['id', 'nombre']);
  });

  it('quién ha encendido una vela o ha respondido lo ve el autor, y nadie más', async () => {
    expect(JSON.stringify((await pedir(ana, 'GET', `/api/peticiones/${p}`)).datos)).toContain('Berta Privada');
    expect(JSON.stringify((await pedir(caro, 'GET', `/api/peticiones/${p}`)).datos)).not.toContain('Berta');
  });

  it('nunca se dice quién no ha rezado: rezar o no, no cambia nada de lo que se dice de una persona', async () => {
    const deBerta = async () => JSON.stringify((await pedir(ana, 'GET', `/api/rosarios/${r}`)).datos, (k, v) => typeof v === 'number' || typeof v === 'boolean' ? undefined : v).split('Berta').length;
    const antes = await deBerta(); expect(antes).toBeGreaterThan(1);   // se la ve entre quienes rezan con Ana
    const { numero } = await env.DB.prepare('SELECT numero FROM rosario_misterios WHERE rosario_id = ? AND usuario_id = ?').bind(r, berta.id).first();
    await hecho(berta, 'POST', `/api/rosarios/${r}/rezado`, { numero });
    expect(await deBerta()).toBe(antes);
  });
});

describe('Privadio: lo que se borra, se borra', () => {
  // Una persona recién llegada se une de noche a un Rosario y se va antes de la mañana. Otra se une después, en otro aviso.
  for (const [quien, irse] of [['se va ella', x => hecho(x, 'DELETE', '/api/yo')], ['la da de baja el administrador', x => hecho(admin, 'DELETE', `/api/admin/miembros/${x.id}`)]])
    it(`si ${quien}, su nombre no sale en el aviso de la mañana, y el de los demás sí`, async () => {
      const dora = await miembro('pri-dora', 'Dora Privada'), eva = await miembro('pri-eva', 'Eva Privada');
      const { id } = await hecho(caro, 'POST', '/api/rosarios', { texto: 'PRIVADO de Caro', para: { personas: [dora.id, eva.id] }, anonima: false, misterios: 5, serie: 'gozosos', plazo: { fecha: pasado } });
      for (const x of [dora, eva]) { await env.DB.prepare('UPDATE rosarios SET union_avisada_en = NULL WHERE id = ?').bind(id).run(); await hecho(x, 'POST', `/api/rosarios/${id}/unirse`); }
      const avisos = async () => (await filas('avisos_pendientes')).filter(f => f.destino === `rosario:${id}` && f.usuario_id === caro.id).map(f => f.cuerpo);
      expect(await avisos()).toEqual(['Dora Privada se ha unido a tu Rosario 📿', 'Eva Privada se ha unido a tu Rosario 📿']);
      await irse(dora);
      expect(await avisos()).toEqual(['Eva Privada se ha unido a tu Rosario 📿']);
      // Se recoge todo: la vuelta siguiente reutiliza el número del Rosario.
      await env.DB.prepare('DELETE FROM avisos_pendientes').run();
      await env.DB.prepare('DELETE FROM usuarios WHERE id = ?').bind(eva.id).run(); await env.DB.prepare('DELETE FROM peticiones WHERE autor_id = ?').bind(caro.id).run();
    });

  it('al darse de baja no queda nada suyo en ninguna tabla', async () => {
    const suyo = async () => {
      const donde = [];
      for (const [t, [columnas]] of Object.entries(QUE_GUARDA)) {
        const personas = columnas.split(' ').filter(c => /^(usuario|autor|dueno|de|a|ofrece)_id$/.test(c));
        for (const f of t === 'borrados' ? [] : await filas(t)) if (personas.some(c => f[c] === berta.id) || (t !== 'avisos_admin' && f.destino !== 'admin' && /pri-berta|Berta/.test(JSON.stringify(f)))) { donde.push(t); break; }
      }
      return donde;
    };
    expect((await suyo()).length).toBeGreaterThan(12);
    await hecho(berta, 'DELETE', '/api/yo');
    expect(await suyo()).toEqual([]);
    expect((await filas('avisos_admin')).map(f => f.nombre)).toContain('Berta Privada');   // lo único que queda es para Juan: el aviso al móvil y este, 30 días como mucho
    expect(JSON.stringify(await filas('borrados'))).not.toMatch(/Berta|PRIVADO/);
  });
});
