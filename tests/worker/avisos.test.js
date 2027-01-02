// Avisos al móvil (Fase 1C): quién recibe qué, con qué texto, y cuándo.
// Cada aviso se descifra aquí como lo haría el móvil (RFC 8291), para comprobar el texto real.
import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cookieDe, entrar, llamar, miembro } from './ayuda.js';
import { tokenDePrueba } from './claves-prueba.js';
import { avisarEspera, enviarPendientes } from '../../worker/avisos.js';

const b64 = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const unir = (...partes) => { const r = new Uint8Array(partes.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of partes) { r.set(p, i); i += p.length; } return r; };
const txt = s => new TextEncoder().encode(s);

// Un móvil de prueba: sus claves y la dirección de su servicio de avisos.
const moviles = new Map();
let siguiente = 0;
async function movil() {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const publica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const endpoint = `https://push.ejemplo/m${++siguiente}`;
  moviles.set(endpoint, { par, publica, auth });
  return { endpoint, keys: { p256dh: b64(publica), auth: b64(auth) } };
}
async function hkdf(ikm, salt, info, bits) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bits));
}
async function descifrar(endpoint, cuerpo) {
  const { par, publica, auth } = moviles.get(endpoint);
  const salt = cuerpo.slice(0, 16), largo = cuerpo[20], servidor = cuerpo.slice(21, 21 + largo), cifrado = cuerpo.slice(21 + largo);
  const clave = await crypto.subtle.importKey('raw', servidor, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: clave }, par.privateKey, 256));
  const ikm = await hkdf(comun, auth, unir(txt('WebPush: info\0'), publica, servidor), 256);
  const cek = await hkdf(ikm, salt, txt('Content-Encoding: aes128gcm\0'), 128), nonce = await hkdf(ikm, salt, txt('Content-Encoding: nonce\0'), 96);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const plano = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, k, cifrado));
  let fin = plano.length - 1; while (plano[fin] === 0) fin--;   // relleno: datos, 0x02 y ceros
  return JSON.parse(new TextDecoder().decode(plano.slice(0, fin)));
}

// Lo que llega a los servicios de avisos, ya descifrado: [{ a: endpoint, titulo, cuerpo, destino }].
let llegados, respuesta, fetchOriginal;
beforeEach(() => {
  llegados = []; respuesta = 201; fetchOriginal = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (!u.startsWith('https://push.ejemplo/')) return fetchOriginal(url, init);
    expect(init.headers.authorization).toMatch(/^vapid t=.+, k=.+/);
    expect(init.headers['content-encoding']).toBe('aes128gcm');
    llegados.push({ a: u, ttl: String(init.headers.ttl ?? init.headers.TTL), ...await descifrar(u, new Uint8Array(init.body)) });
    return new Response(null, { status: respuesta });
  };
});
afterEach(() => { globalThis.fetch = fetchOriginal; });

const post = (ruta, cookie, cuerpo = {}) => llamar(ruta, { metodo: 'POST', cookie, cuerpo });
// La hora de Madrid se fija en las pruebas con AVISOS_HORA (en Cloudflare no existe: se usa la hora real).
async function conMovil(m) { const s = await movil(); expect((await post('/api/avisos/suscripcion', m.cookie, s)).estado).toBe(204); return s.endpoint; }
const para = endpoint => llegados.filter(l => l.a === endpoint).map(l => l.cuerpo);

describe('claves y suscripción', () => {
  it('la clave pública se puede pedir; la privada nunca sale', async () => {
    const r = await llamar('/api/avisos/clave');
    expect(r.estado).toBe(200);
    expect(deB64(r.datos.clave)).toHaveLength(65);
    expect(JSON.stringify(r.datos)).not.toContain(JSON.parse(env.AVISOS_CLAVE).d);
  });

  it('suscribirse pide sesión, valida la dirección y no duplica', async () => {
    const a = await miembro('g-av-s1');
    const s = await movil();
    expect((await post('/api/avisos/suscripcion', null, s)).estado).toBe(401);
    expect((await post('/api/avisos/suscripcion', a.cookie, { ...s, endpoint: 'http://inseguro/x' })).estado).toBe(400);
    expect((await post('/api/avisos/suscripcion', a.cookie, { endpoint: s.endpoint, keys: { p256dh: 'x', auth: 'y' } })).estado).toBe(400);
    expect((await post('/api/avisos/suscripcion', a.cookie, s)).estado).toBe(204);
    expect((await post('/api/avisos/suscripcion', a.cookie, s)).estado).toBe(204);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM suscripciones WHERE endpoint = ?').bind(s.endpoint).first()).n).toBe(1);
    expect((await llamar('/api/avisos/suscripcion', { metodo: 'DELETE', cookie: a.cookie, cuerpo: { endpoint: s.endpoint } })).estado).toBe(204);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM suscripciones WHERE endpoint = ?').bind(s.endpoint).first()).n).toBe(0);
  });

  it('la preferencia es «todo» de serie y solo admite las tres opciones', async () => {
    const a = await miembro('g-av-p1');
    expect((await llamar('/api/avisos/preferencia', { cookie: a.cookie })).datos).toEqual({ avisos: 'todo' });
    expect((await llamar('/api/avisos/preferencia', { metodo: 'PUT', cookie: a.cookie, cuerpo: { avisos: 'mucho' } })).estado).toBe(400);
    expect((await llamar('/api/avisos/preferencia', { metodo: 'PUT', cookie: a.cookie, cuerpo: { avisos: 'mio' } })).estado).toBe(204);
    expect((await llamar('/api/avisos/preferencia', { cookie: a.cookie })).datos).toEqual({ avisos: 'mio' });
  });

  it('el aviso de prueba llega solo a mis móviles', async () => {
    const a = await miembro('g-av-t1'), b = await miembro('g-av-t2');
    const ea = await conMovil(a), eb = await conMovil(b);
    expect((await post('/api/avisos/prueba', a.cookie)).estado).toBe(204);
    expect(para(ea)).toEqual(['Así te llegarán los avisos de La capilla.']);
    expect(para(eb)).toEqual([]);
  });

  it('darse de baja borra sus móviles', async () => {
    const a = await miembro('g-av-b1');
    const e = await conMovil(a);
    await llamar('/api/yo', { metodo: 'DELETE', cookie: a.cookie });
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM suscripciones WHERE endpoint = ?').bind(e).first()).n).toBe(0);
  });
});

describe('quién recibe qué (de día)', () => {
  const dia = { ...env, AVISOS_HORA: '12' };
  const pub = (m, cuerpo) => llamar('/api/peticiones', { metodo: 'POST', cookie: m.cookie, entorno: dia, cuerpo: { estado: 'pide', texto: 'Por mi padre, que está ingresado', anonima: false, para: { todos: true }, ...cuerpo } });

  it('una petición para toda la familia llega a todos menos al autor, sin su texto', async () => {
    const a = await miembro('g-av-q1', 'María'), b = await miembro('g-av-q2'), c = await miembro('g-av-q3');
    const [ea, eb, ec] = [await conMovil(a), await conMovil(b), await conMovil(c)];
    const r = await pub(a, {});
    expect(para(eb)).toEqual(['María pide oración.']); expect(para(ec)).toEqual(['María pide oración.']);
    expect(para(ea)).toEqual([]);
    expect(llegados.find(l => l.a === eb)).toMatchObject({ titulo: 'La capilla', destino: `detalle:${r.datos.id}` });
    expect(JSON.stringify(llegados)).not.toContain('ingresado');
  });

  it('para personas concretas llega solo a ellas y les dice que se la piden a ellas', async () => {
    const a = await miembro('g-av-r1', 'Pedro'), b = await miembro('g-av-r2'), c = await miembro('g-av-r3');
    const [eb, ec] = [await conMovil(b), await conMovil(c)];
    await pub(a, { para: { personas: [b.id] } });
    expect(para(eb)).toEqual(['Pedro te pide oración.']); expect(para(ec)).toEqual([]);
  });

  it('sin nombre no revela al autor', async () => {
    const a = await miembro('g-av-n1', 'Carmen'), b = await miembro('g-av-n2');
    const eb = await conMovil(b);
    await pub(a, { anonima: true });
    expect(para(eb)).toEqual(['Alguien de la familia pide oración.']);
    expect(JSON.stringify(llegados)).not.toContain('Carmen');
  });

  it('una novedad avisa a todos los que ven la petición, sin su texto; reaccionar no avisa', async () => {
    const a = await miembro('g-av-nv1', 'Ana'), b = await miembro('g-av-nv2', 'Bea'), c = await miembro('g-av-nv3'), d = await miembro('g-av-nv4');
    const [ea, eb, ec, ed] = [await conMovil(a), await conMovil(b), await conMovil(c), await conMovil(d)];
    await llamar('/api/avisos/preferencia', { metodo: 'PUT', cookie: c.cookie, cuerpo: { avisos: 'mio' } });
    await llamar('/api/avisos/preferencia', { metodo: 'PUT', cookie: d.cookie, cuerpo: { avisos: 'mio' } });
    const todos = (await pub(a, {})).datos.id, aD = (await pub(a, { para: { personas: [d.id] } })).datos.id;
    llegados.length = 0;
    const contar = id => llamar(`/api/peticiones/${id}/novedades`, { metodo: 'POST', cookie: a.cookie, entorno: dia, cuerpo: { texto: 'Ya está en planta' } });
    const n = (await contar(todos)).datos.id;
    expect(para(eb)).toEqual(['Ana cuenta cómo va 🙏']);
    expect(llegados.find(l => l.a === eb).destino).toBe(`detalle:${todos}`);
    expect(para(ec)).toEqual([]);           // «solo lo mío»: lo de toda la familia no le suena
    expect(para(ea)).toEqual([]);
    await contar(aD);
    expect(para(ed)).toEqual(['Ana cuenta cómo va 🙏']);   // a ella se la piden
    expect(JSON.stringify(llegados)).not.toContain('planta');
    const antes = llegados.length;
    await llamar('/api/reacciones', { metodo: 'PUT', cookie: b.cookie, entorno: dia, cuerpo: { novedad: n, r: 'rezo' } });
    expect(llegados.length).toBe(antes);
  });

  it('«Solo lo mío»: la novedad de lo que es para toda la familia no suena aunque encendiera vela', async () => {
    const a = await miembro('g-av-nv7', 'Ana'), b = await miembro('g-av-nv8');
    const eb = await conMovil(b);
    await llamar('/api/avisos/preferencia', { metodo: 'PUT', cookie: b.cookie, cuerpo: { avisos: 'mio' } });
    const id = (await pub(a, {})).datos.id;
    await llamar(`/api/peticiones/${id}/vela`, { metodo: 'POST', cookie: b.cookie, entorno: dia, cuerpo: {} });
    llegados.length = 0;
    await llamar(`/api/peticiones/${id}/novedades`, { metodo: 'POST', cookie: a.cookie, entorno: dia, cuerpo: { texto: 'Mejor' } });
    expect(para(eb)).toEqual([]);
  });

  it('la novedad de una petición sin nombre no revela al autor', async () => {
    const a = await miembro('g-av-nv5', 'Carmen'), b = await miembro('g-av-nv6');
    const eb = await conMovil(b);
    const id = (await pub(a, { anonima: true })).datos.id;
    llegados.length = 0;
    await llamar(`/api/peticiones/${id}/novedades`, { metodo: 'POST', cookie: a.cookie, entorno: dia, cuerpo: { texto: 'Mejor' } });
    expect(para(eb)).toEqual(['Alguien de la familia cuenta cómo va 🙏']);
    expect(JSON.stringify(llegados)).not.toContain('Carmen');
  });

  it('«Solo lo que me piden a mí» no recibe lo de toda la familia; «Nada» no recibe nada', async () => {
    const a = await miembro('g-av-m1', 'Ana'), b = await miembro('g-av-m2'), c = await miembro('g-av-m3');
    const [eb, ec] = [await conMovil(b), await conMovil(c)];
    await llamar('/api/avisos/preferencia', { metodo: 'PUT', cookie: b.cookie, cuerpo: { avisos: 'mio' } });
    await llamar('/api/avisos/preferencia', { metodo: 'PUT', cookie: c.cookie, cuerpo: { avisos: 'nada' } });
    await pub(a, {});
    await pub(a, { para: { personas: [b.id, c.id] } });
    expect(para(eb)).toEqual(['Ana te pide oración.']);
    expect(para(ec)).toEqual([]);
  });

  it('velas: al autor, como mucho un aviso cada 3 horas por petición', async () => {
    const a = await miembro('g-av-v1'), b = await miembro('g-av-v2', 'Luis'), c = await miembro('g-av-v3', 'Rosa');
    const ea = await conMovil(a);
    const id = (await pub(a, {})).datos.id;
    await llamar(`/api/peticiones/${id}/vela`, { metodo: 'POST', cookie: b.cookie, entorno: dia, cuerpo: {} });
    await llamar(`/api/peticiones/${id}/vela`, { metodo: 'POST', cookie: c.cookie, entorno: dia, cuerpo: {} });
    expect(para(ea)).toEqual(['Luis ha encendido una vela por ti 🕯️']);
    await env.DB.prepare("UPDATE peticiones SET vela_avisada_en = '2020-01-01T00:00:00.000Z' WHERE id = ?").bind(id).run();
    const d = await miembro('g-av-v4', 'Pilar');
    await llamar(`/api/peticiones/${id}/vela`, { metodo: 'POST', cookie: d.cookie, entorno: dia, cuerpo: {} });
    expect(para(ea)).toEqual(['Luis ha encendido una vela por ti 🕯️', 'Pilar ha encendido una vela por ti 🕯️']);
  });

  it('dar gracias llega a quien la veía; «te tengo presente» a esa persona', async () => {
    const a = await miembro('g-av-g1', 'Lucía'), b = await miembro('g-av-g2', 'Teresa');
    const eb = await conMovil(b), ea = await conMovil(a);
    const id = (await pub(a, {})).datos.id;
    llegados = [];
    await llamar(`/api/peticiones/${id}/gracias`, { metodo: 'POST', cookie: a.cookie, entorno: dia, cuerpo: { respuesta: 'Salió bien' } });
    expect(para(eb)).toEqual(['Lucía da gracias: ha llegado la respuesta 🙌']);
    await llamar('/api/presente', { metodo: 'POST', cookie: b.cookie, entorno: dia, cuerpo: { a: a.id } });
    expect(para(ea)).toEqual(['Teresa te tiene presente en su oración ❤️']);
    expect(llegados.filter(l => l.a === ea).at(-1).destino).toBe('capilla');   // «Para ti» ya no existe
  });

  it('Juan se entera de quien pide entrar y de las bajas; quien entra, de que tiene paso', async () => {
    const adm = await entrar({ sub: 'g-av-adm', email: 'admin@ejemplo.es', given_name: 'Juan' });
    const eAdm = await conMovil(adm);
    const nuevo = await llamar('/api/entrar', { metodo: 'POST', entorno: dia, cuerpo: { credential: await (await import('./claves-prueba.js')).tokenDePrueba({ sub: 'g-av-nuevo', given_name: 'Ana María' }), consentimiento: 'borrador-2' } });
    const cookieNuevo = nuevo.setCookie.split(';')[0];
    expect(para(eAdm)).toEqual(['Ana María pide entrar en La capilla.']);
    const eNuevo = await conMovil({ cookie: cookieNuevo });   // se suscribe mientras espera
    const { id } = await env.DB.prepare('SELECT id FROM usuarios WHERE google_sub = ?').bind('g-av-nuevo').first();
    await llamar(`/api/admin/solicitudes/${id}/aprobar`, { metodo: 'POST', cookie: adm.cookie, entorno: dia, cuerpo: {} });
    expect(para(eNuevo)).toEqual(['Juan te ha dado paso. Ya puedes entrar en La capilla.']);
    await llamar('/api/yo', { metodo: 'DELETE', cookie: cookieNuevo, entorno: dia });
    expect(para(eAdm)).toEqual(['Ana María pide entrar en La capilla.', 'Ana María se ha dado de baja.']);
  });

  it('un móvil que ya no existe (410) se borra', async () => {
    const a = await miembro('g-av-x1'), b = await miembro('g-av-x2');
    const eb = await conMovil(b);
    respuesta = 410;
    await pub(a, {});
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM suscripciones WHERE endpoint = ?').bind(eb).first()).n).toBe(0);
  });

  it('si el servicio de avisos falla, la petición se publica igual', async () => {
    const a = await miembro('g-av-f1'), b = await miembro('g-av-f2');
    await conMovil(b);
    respuesta = 500;
    expect((await pub(a, {})).estado).toBe(201);
  });
});

describe('silencio de 22:00 a 8:00', () => {
  const noche = { ...env, AVISOS_HORA: '23' };
  it('de noche no suena: se guarda y sale a las 8:00, junto si hay varios', async () => {
    const a = await miembro('g-av-z1', 'María'), b = await miembro('g-av-z2'), c = await miembro('g-av-z3');
    const [eb, ec] = [await conMovil(b), await conMovil(c)];
    const pub = cuerpo => llamar('/api/peticiones', { metodo: 'POST', cookie: a.cookie, entorno: noche, cuerpo: { estado: 'pide', texto: 'x', anonima: false, para: { todos: true }, ...cuerpo } });
    await pub({}); await pub({ para: { personas: [b.id] } });
    expect(llegados).toEqual([]);
    await enviarPendientes({ ...env, AVISOS_HORA: '7' });
    expect(llegados).toEqual([]);                                   // a las 7 sigue esperando
    await enviarPendientes({ ...env, AVISOS_HORA: '8' });
    expect(para(eb)).toEqual(['Mientras descansabas: 2 novedades en La capilla.']);
    expect(llegados.filter(l => l.a === eb).at(-1).destino).toBe('capilla');
    expect(para(ec)).toEqual(['María pide oración.']);
    await enviarPendientes({ ...env, AVISOS_HORA: '9' });
    expect([...para(eb), ...para(ec)]).toHaveLength(2);             // no se repite
  });
});

describe('a las 8:00, si lo que esperaba era compañía, el aviso dice de quién (A98)', () => {
  const noche = { ...env, AVISOS_HORA: '23' };
  const deNoche = (ruta, quien, cuerpo = {}) => llamar(ruta, { metodo: 'POST', cookie: quien.cookie, entorno: noche, cuerpo });
  const publicar = async quien => (await deNoche('/api/peticiones', quien, { estado: 'pide', texto: 'x', anonima: false, para: { todos: true } })).datos.id;
  const amanece = async e => { await enviarPendientes({ ...env, AVISOS_HORA: '8' }); return llegados.filter(l => l.a === e).map(l => [l.cuerpo, l.destino]); };

  it('«te tengo presente» y velas de varias personas: sus nombres', async () => {
    const a = await miembro('g-av-n1', 'Ana'), luis = await miembro('g-av-n2', 'Luis'), maria = await miembro('g-av-n3', 'María');
    const e = await conMovil(a), id = await publicar(a);
    await deNoche('/api/presente', luis, { a: a.id }); await deNoche(`/api/peticiones/${id}/vela`, maria);
    expect(await amanece(e)).toEqual([['Luis y María te han acompañado esta noche en su oración ❤️', 'capilla']]);
  });

  it('una persona con dos gestos por la misma petición: en singular, y abre la petición si todo era por ella', async () => {
    const a = await miembro('g-av-n4', 'Ana'), luis = await miembro('g-av-n5', 'Luis');
    const e = await conMovil(a), id = await publicar(a);
    await deNoche('/api/presente', luis, { a: a.id }); await deNoche(`/api/peticiones/${id}/vela`, luis);
    expect(await amanece(e)).toEqual([['Luis te ha acompañado esta noche en su oración ❤️', 'capilla']]);
    llegados = [];
    const eva = await miembro('g-av-n6', 'Eva'), pablo = await miembro('g-av-n7', 'Pablo');
    await deNoche(`/api/peticiones/${id}/vela`, eva);
    await deNoche(`/api/peticiones/${id}/vela`, pablo);
    expect(await amanece(e)).toEqual([['Eva y Pablo te han acompañado esta noche en su oración ❤️', `detalle:${id}`]]);
  });

  it('muchas personas: tres nombres y cuántas más; dos con el mismo nombre cuentan como dos', async () => {
    const a = await miembro('g-av-n8', 'Ana'), e = await conMovil(a);
    for (const [i, n] of ['Luis', 'Luis', 'Eva', 'Rita', 'Pablo'].entries()) await deNoche('/api/presente', await miembro(`g-av-n9${i}`, n), { a: a.id });
    expect(await amanece(e)).toEqual([['Luis, Eva, Rita y 2 personas más te han acompañado esta noche en su oración ❤️', 'capilla']]);
  });

  it('si hay algo más, se queda como estaba', async () => {
    const a = await miembro('g-av-na', 'Ana'), luis = await miembro('g-av-nb', 'Luis'), e = await conMovil(a);
    await deNoche('/api/presente', luis, { a: a.id }); await publicar(luis);
    expect(await amanece(e)).toEqual([['Mientras descansabas: 2 novedades en La capilla.', 'capilla']]);
  });
});

describe('revisión de seguridad', () => {
  it('cerrar la sesión en todos los móviles (o que Juan las cierre) apaga sus avisos', async () => {
    const a = await miembro('g-av-r1'), b = await miembro('g-av-r2');
    const ea = await conMovil(a), eb = await conMovil(b);
    expect((await post('/api/salir-todos', a.cookie)).estado).toBe(204);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM suscripciones WHERE endpoint = ?').bind(ea).first()).n).toBe(0);
    const juan = await entrar({ sub: 'g-av-r-admin', email: env.ADMIN_CORREO, given_name: 'Juan' });
    expect((await post(`/api/admin/miembros/${b.id}/cerrar-sesiones`, juan.cookie)).estado).toBe(204);
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM suscripciones WHERE endpoint = ?').bind(eb).first()).n).toBe(0);
  });

  it('solo se aceptan direcciones de los servicios de avisos conocidos', async () => {
    const a = await miembro('g-av-r3');
    const s = await movil();
    for (const endpoint of ['https://victima.example/x', 'https://fcm.googleapis.com:8443/x', 'https://u:p@fcm.googleapis.com/x', 'https://fcm.googleapis.com.malo.example/x'])
      expect((await post('/api/avisos/suscripcion', a.cookie, { ...s, endpoint })).estado, endpoint).toBe(400);
    expect((await post('/api/avisos/suscripcion', a.cookie, { ...s, endpoint: [s.endpoint] })).estado).toBe(400);
    for (const endpoint of ['https://fcm.googleapis.com/fcm/send/abc', 'https://web.push.apple.com/QAbc', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-db5p.notify.windows.com/w/?token=x'])
      expect((await post('/api/avisos/suscripcion', a.cookie, { ...s, endpoint })).estado, endpoint).toBe(204);
  });

  it('como mucho 5 móviles por persona: el sexto sustituye al más antiguo', async () => {
    const a = await miembro('g-av-r4');
    const es = []; for (let i = 0; i < 6; i++) es.push(await conMovil(a));
    const { results } = await env.DB.prepare('SELECT endpoint FROM suscripciones WHERE usuario_id = ? ORDER BY id').bind(a.id).all();
    expect(results.map(r => r.endpoint)).toEqual(es.slice(1));
  });

  it('el aviso de prueba, como mucho uno por minuto', async () => {
    const a = await miembro('g-av-r5'); await conMovil(a);
    expect((await post('/api/avisos/prueba', a.cookie)).estado).toBe(204);
    expect((await post('/api/avisos/prueba', a.cookie)).estado).toBe(429);
    expect(llegados).toHaveLength(1);
  });

  it('a las 8:00 se respeta la elección de ese momento, y sin clave no se pierde la cola', async () => {
    const a = await miembro('g-av-r6', 'María'), b = await miembro('g-av-r7');
    const eb = await conMovil(b);
    await llamar('/api/peticiones', { metodo: 'POST', cookie: a.cookie, entorno: { ...env, AVISOS_HORA: '23' }, cuerpo: { estado: 'pide', texto: 'x', anonima: false, para: { personas: [b.id] } } });
    const cola = () => env.DB.prepare('SELECT COUNT(*) n FROM avisos_pendientes WHERE usuario_id = ?').bind(b.id).first().then(r => r.n);
    expect(await cola()).toBe(1);
    await enviarPendientes({ ...env, AVISOS_HORA: '8', AVISOS_CLAVE: 'no es json' });   // clave rota: no lanza y no borra
    expect(await cola()).toBe(1);
    await llamar('/api/avisos/preferencia', { metodo: 'PUT', cookie: b.cookie, cuerpo: { avisos: 'nada' } });
    await enviarPendientes({ ...env, AVISOS_HORA: '8' });
    expect(para(eb)).toEqual([]);
    expect(await cola()).toBe(0);
  });

  it('retirar una petición de noche borra sus avisos que esperaban a las 8:00, y solo esos', async () => {
    const a = await miembro('g-av-r8', 'María'), b = await miembro('g-av-r9');
    const eb = await conMovil(b), noche = { ...env, AVISOS_HORA: '23' };
    const pub = async texto => (await llamar('/api/peticiones', { metodo: 'POST', cookie: a.cookie, entorno: noche, cuerpo: { estado: 'pide', texto, anonima: false, para: { personas: [b.id] } } })).datos.id;
    const id1 = await pub('se retira'), id2 = await pub('se queda');
    const cola = () => env.DB.prepare('SELECT destino FROM avisos_pendientes WHERE usuario_id = ? ORDER BY id').bind(b.id).all().then(r => r.results.map(x => x.destino));
    expect(await cola()).toEqual([`detalle:${id1}`, `detalle:${id2}`]);
    expect((await llamar(`/api/peticiones/${id1}`, { metodo: 'DELETE', cookie: a.cookie })).estado).toBe(204);
    expect(await cola()).toEqual([`detalle:${id2}`]);
    await enviarPendientes({ ...env, AVISOS_HORA: '8' });
    expect(llegados.filter(l => l.a === eb).map(l => [l.cuerpo, l.destino])).toEqual([['María te pide oración.', `detalle:${id2}`]]);
  });

  it('con la clave rota, pedir la clave no rompe el servidor', async () => {
    const r = await llamar('/api/avisos/clave', { entorno: { ...env, AVISOS_CLAVE: '{' } });
    expect(r.estado).toBe(503);
  });
});

describe('al irse una persona, los avisos en espera que llevan su nombre se van con ella', () => {
  const noche = { ...env, AVISOS_HORA: '23' };
  const cola = async id => (await env.DB.prepare('SELECT cuerpo FROM avisos_pendientes WHERE usuario_id = ? ORDER BY id').bind(id).all()).results.map(r => r.cuerpo);
  const publicar = async quien => (await llamar('/api/peticiones', { metodo: 'POST', cookie: quien.cookie, entorno: noche, cuerpo: { estado: 'pide', texto: 'x', anonima: false, para: { todos: true } } })).datos.id;
  const deNoche = (ruta, quien, cuerpo = {}) => llamar(ruta, { metodo: 'POST', cookie: quien.cookie, entorno: noche, cuerpo });
  const admin = async sub => { const j = await miembro(sub, 'Juan'); await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(j.id).run(); return j; };

  it('la vela y «te tengo presente», y no los de otra persona con el mismo nombre', async () => {
    const a = await miembro('g-av-ir-a', 'Ana'), luis = await miembro('g-av-ir-b', 'Luis'), otroLuis = await miembro('g-av-ir-c', 'Luis');
    const id = await publicar(a);
    await conMovil(a);
    expect((await deNoche(`/api/peticiones/${id}/vela`, luis)).estado).toBeLessThan(300);
    expect((await deNoche('/api/presente', luis, { a: a.id })).estado).toBe(204);
    expect((await deNoche('/api/presente', otroLuis, { a: a.id })).estado).toBe(204);
    expect(await cola(a.id)).toHaveLength(3);
    expect((await llamar('/api/yo', { metodo: 'DELETE', cookie: luis.cookie })).estado).toBe(204);
    expect(await cola(a.id)).toEqual(['Luis te tiene presente en su oración ❤️']);
  });

  it('la vela por todas, también cuando es el administrador quien da de baja', async () => {
    const j = await admin('g-av-ir-j1'), a = await miembro('g-av-ir-d', 'Ana'), luis = await miembro('g-av-ir-e', 'Luis');
    const id = await publicar(a);
    expect((await deNoche('/api/rato/velas', luis, { ids: [id] })).estado).toBeLessThan(300);
    expect((await cola(a.id)).filter(c => c.startsWith('Luis'))).toHaveLength(1);
    expect((await llamar(`/api/admin/miembros/${luis.id}`, { metodo: 'DELETE', cookie: j.cookie })).estado).toBe(204);
    expect((await cola(a.id)).filter(c => c.startsWith('Luis'))).toEqual([]);
  });

  it('quien retira su solicitud: ya no queda «pide entrar»', async () => {
    const j = await admin('g-av-ir-j2');
    const credential = await tokenDePrueba({ sub: 'g-av-ir-f', given_name: 'Rita' });
    const r = await llamar('/api/entrar', { metodo: 'POST', entorno: noche, cuerpo: { credential, consentimiento: 'borrador-1' } });
    expect(await cola(j.id)).toContain('Rita pide entrar en La capilla.');
    expect((await llamar('/api/yo', { metodo: 'DELETE', cookie: cookieDe(r.setCookie) })).estado).toBe(204);
    expect(await cola(j.id)).not.toContain('Rita pide entrar en La capilla.');
  });

  it('el aviso de la propia baja sí espera: Juan se entera', async () => {
    const j = await admin('g-av-ir-j3'), luis = await miembro('g-av-ir-g', 'Lucas');
    await llamar('/api/yo', { metodo: 'DELETE', cookie: luis.cookie, entorno: noche });
    expect(await cola(j.id)).toContain('Lucas se ha dado de baja.');
  });
});

it('el recordatorio de quien espera dice cuántos son, sin nombres, y lleva a «Administrar» (T143)', async () => {
  const j = await miembro('g-av-esp-j'), e = await conMovil(j), otro = await conMovil(await miembro('g-av-esp-o'));
  await env.DB.prepare('UPDATE usuarios SET es_admin = 0').run(); await env.DB.prepare("DELETE FROM usuarios WHERE estado = 'pendiente'").run();
  await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(j.id).run();
  // Se pide entrar de noche, a una hora fija: así «… pide entrar» espera en la cola y aquí solo llega el recordatorio, a cualquier hora del día.
  const pide = async sub => { await llamar('/api/entrar', { metodo: 'POST', entorno: { ...env, AVISOS_HORA: '23' }, cuerpo: { credential: await tokenDePrueba({ sub, given_name: 'Inventada' }), consentimiento: 'borrador-1' } }); await env.DB.prepare('UPDATE usuarios SET creado_en = ? WHERE google_sub = ?').bind(new Date(Date.now() - 13 * 36e5).toISOString(), sub).run(); };
  const diez = { ...env, AVISOS_HORA: '10' }, mios = () => llegados.filter(l => l.a === e).map(l => [l.cuerpo, l.destino]);
  await pide('g-av-esp-1'); await avisarEspera(diez); expect(mios()).toEqual([['Hay una persona esperando para entrar en La capilla.', 'admin']]);
  expect(llegados.find(l => l.a === e).ttl).toBe('14400');   // 4 horas: que no llegue cuando ya no espera nadie
  await pide('g-av-esp-2'); await pide('g-av-esp-3'); await env.DB.prepare('DELETE FROM topes').run(); await avisarEspera(diez);
  expect(mios()[1]).toEqual(['Hay 3 personas esperando para entrar en La capilla.', 'admin']); expect(para(otro)).toEqual([]);
});
