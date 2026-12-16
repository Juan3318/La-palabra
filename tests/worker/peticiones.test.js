import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { entrar, llamar, miembro } from './ayuda.js';

const pedir = (ruta, cookie, metodo = 'GET', cuerpo) => llamar(ruta, { metodo, cookie, cuerpo });
const publicar = (cookie, cuerpo) => pedir('/api/peticiones', cookie, 'POST', { estado: 'pide', anonima: false, para: { todos: true }, ...cuerpo });
const lista = async (cookie, filtro = 'todas') => (await pedir(`/api/peticiones?filtro=${filtro}`, cookie)).datos;
const ids = l => l.map(p => p.id);

describe('peticiones y acciones de gracias', () => {
  it('el texto se guarda cifrado y se devuelve descifrado', async () => {
    const a = await miembro('g-pe-a1', 'Ana');
    const r = await publicar(a.cookie, { texto: 'Por mi padre, ingresado' });
    expect(r.estado).toBe(201);
    const fila = await env.DB.prepare('SELECT texto FROM peticiones WHERE id = ?').bind(r.datos.id).first();
    expect(fila.texto).not.toContain('padre');
    expect((await pedir(`/api/peticiones/${r.datos.id}`, a.cookie)).datos.texto).toBe('Por mi padre, ingresado');
  });

  it('sin clave no se guarda nada', async () => {
    const a = await miembro('g-pe-a2');
    const antes = (await env.DB.prepare('SELECT COUNT(*) n FROM peticiones').first()).n;
    const r = await llamar('/api/peticiones', { metodo: 'POST', cookie: a.cookie, entorno: { ...env, TEXTO_CLAVE: undefined },
      cuerpo: { estado: 'pide', texto: 'Hola', para: { todos: true }, anonima: false } });
    expect(r).toMatchObject({ estado: 503, datos: { error: 'sin-clave' } });
    expect((await env.DB.prepare('SELECT COUNT(*) n FROM peticiones').first()).n).toBe(antes);
  });

  it('una petición a un grupo solo la ven el autor y el grupo', async () => {
    const a = await miembro('g-pe-b1', 'Ana'), b = await miembro('g-pe-b2', 'Bea'), c = await miembro('g-pe-b3', 'Carla');
    const g = (await pedir('/api/grupos', a.cookie, 'POST', { nombre: 'Hermanos', miembros: [b.id] })).datos.id;
    const r = await publicar(a.cookie, { texto: 'Por la entrevista', para: { grupo: g } });
    expect(r.datos.avisados).toBe(1);
    const id = r.datos.id;
    expect(await pedir(`/api/peticiones/${id}`, c.cookie)).toMatchObject({ estado: 404, datos: { error: 'no-existe' } });
    expect(ids(await lista(c.cookie))).not.toContain(id);
    const vistaB = (await lista(b.cookie)).find(p => p.id === id);
    expect(vistaB.para).toEqual({ tu: true, otros: 0 });
    expect(JSON.stringify(vistaB)).not.toContain('Hermanos');
    const vistaA = (await pedir(`/api/peticiones/${id}`, a.cookie)).datos;
    expect(vistaA).toMatchObject({ mia: true, para: { n: 1, grupo: 'Hermanos' }, autor: 'Ana' });
    // cambiar el grupo después no cambia quién la ve
    await pedir(`/api/grupos/${g}`, a.cookie, 'PATCH', { nombre: 'Hermanos', miembros: [c.id] });
    expect((await pedir(`/api/peticiones/${id}`, c.cookie)).estado).toBe(404);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).estado).toBe(200);
  });

  it('a personas elegidas: cada una ve «para ti y N más»', async () => {
    const a = await miembro('g-pe-c1'), b = await miembro('g-pe-c2'), c = await miembro('g-pe-c3');
    const { id, avisados } = (await publicar(a.cookie, { texto: 'X', para: { personas: [b.id, c.id] } })).datos;
    expect(avisados).toBe(2);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos.para).toEqual({ tu: true, otros: 1 });
    expect((await pedir(`/api/peticiones/${id}`, a.cookie)).datos.para).toEqual({ n: 2 });
  });

  it('sin mi nombre: nadie más que el autor ve quién es, tampoco tras dar gracias', async () => {
    const a = await miembro('g-pe-d1', 'Anónimaautora'), b = await miembro('g-pe-d2');
    const { id } = (await publicar(a.cookie, { texto: 'Por algo difícil', anonima: true })).datos;
    const comprobar = async () => {
      for (const r of [await pedir(`/api/peticiones/${id}`, b.cookie), await pedir('/api/peticiones', b.cookie)]) {
        expect(JSON.stringify(r.datos)).not.toContain('Anónimaautora');
      }
      expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos.autor).toBeNull();
    };
    await comprobar();
    expect((await pedir(`/api/peticiones/${id}`, a.cookie)).datos).toMatchObject({ mia: true, autor: 'Anónimaautora' });
    expect((await pedir(`/api/peticiones/${id}/gracias`, a.cookie, 'POST', { respuesta: 'Todo bien' })).estado).toBe(200);
    await comprobar();
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos).toMatchObject({ estado: 'gracias', respuesta: 'Todo bien' });
  });

  it('«toda la familia» incluye a quien entra después', async () => {
    const a = await miembro('g-pe-e1');
    const { id } = (await publicar(a.cookie, { texto: 'Para todos' })).datos;
    const nuevo = await miembro('g-pe-e2');
    expect((await pedir(`/api/peticiones/${id}`, nuevo.cookie)).datos.para).toEqual({ todos: true });
  });

  it('filtros: «de la familia» es todo lo de los demás que me llega; «mías», lo mío', async () => {
    const a = await miembro('g-pe-f1'), b = await miembro('g-pe-f2'), c = await miembro('g-pe-f3');
    const mia = (await publicar(b.cookie, { texto: 'Mía' })).datos.id;
    const paraMi = (await publicar(a.cookie, { texto: 'Para B', para: { personas: [b.id] } })).datos.id;
    const paraOtro = (await publicar(a.cookie, { texto: 'Para C', para: { personas: [c.id] } })).datos.id;
    const todos = (await publicar(a.cookie, { texto: 'Para todos' })).datos.id;
    expect(ids(await lista(b.cookie, 'mias'))).toEqual([mia]);
    const fam = ids(await lista(b.cookie, 'familia'));
    expect(fam).toContain(paraMi); expect(fam).toContain(todos);
    expect(fam).not.toContain(mia); expect(fam).not.toContain(paraOtro);
    expect(fam.indexOf(todos)).toBeLessThan(fam.indexOf(paraMi));   // lo más reciente primero
    // Las versiones anteriores de la app piden «para-mi»: reciben lo mismo que «familia».
    expect(ids(await lista(b.cookie, 'para-mi'))).toEqual(fam);
  });

  it('solo el autor cambia, retira y da gracias', async () => {
    const a = await miembro('g-pe-g1'), b = await miembro('g-pe-g2');
    const { id } = (await publicar(a.cookie, { texto: 'Original' })).datos;
    expect((await pedir(`/api/peticiones/${id}`, b.cookie, 'PATCH', { texto: 'Otro' })).estado).toBe(404);
    expect((await pedir(`/api/peticiones/${id}/gracias`, b.cookie, 'POST', {})).estado).toBe(404);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie, 'DELETE')).estado).toBe(404);
    expect((await pedir(`/api/peticiones/${id}`, a.cookie, 'PATCH', { texto: ' Cambiado ' })).estado).toBe(200);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos.texto).toBe('Cambiado');
    expect((await pedir(`/api/peticiones/${id}/gracias`, a.cookie, 'POST', {})).estado).toBe(200);
    expect(await pedir(`/api/peticiones/${id}/gracias`, a.cookie, 'POST', {})).toMatchObject({ estado: 409, datos: { error: 'ya-gracias' } });
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).datos).toMatchObject({ estado: 'gracias', respuesta: null });
    expect((await pedir(`/api/peticiones/${id}`, a.cookie, 'DELETE')).estado).toBe(204);
    expect((await pedir(`/api/peticiones/${id}`, b.cookie)).estado).toBe(404);
  });

  it('una acción de gracias directa', async () => {
    const a = await miembro('g-pe-h1');
    const { id } = (await publicar(a.cookie, { estado: 'gracias', texto: '¡Gracias!' })).datos;
    const p = (await pedir(`/api/peticiones/${id}`, a.cookie)).datos;
    expect(p.estado).toBe('gracias'); expect(p.gracias_en).toBe(p.creada_en);
  });

  it('lo que no vale se rechaza', async () => {
    const a = await miembro('g-pe-i1'), otro = await miembro('g-pe-i2');
    await entrar({ sub: 'g-pe-i3' });
    const pend = (await env.DB.prepare("SELECT id FROM usuarios WHERE google_sub = 'g-pe-i3'").first()).id;
    const gAjeno = (await pedir('/api/grupos', otro.cookie, 'POST', { nombre: 'Suyo', miembros: [a.id] })).datos.id;
    expect(await publicar(a.cookie, { texto: '' })).toMatchObject({ estado: 400, datos: { error: 'texto' } });
    expect(await publicar(a.cookie, { texto: 'x'.repeat(281) })).toMatchObject({ estado: 400, datos: { error: 'texto' } });
    expect(await publicar(a.cookie, { texto: 'x', estado: 'otro' })).toMatchObject({ estado: 400, datos: { error: 'estado' } });
    for (const para of [null, {}, { todos: false }, { todos: true, grupo: 1 }, { grupo: 'x' }, { grupo: gAjeno }])
      expect(await publicar(a.cookie, { texto: 'x', para })).toMatchObject({ estado: 400, datos: { error: 'para' } });
    expect(await publicar(a.cookie, { texto: 'x', para: { personas: [pend] } })).toMatchObject({ estado: 400, datos: { error: 'miembros' } });
    expect((await pedir('/api/peticiones', null, 'POST', {})).estado).toBe(401);
  });

  it('como mucho 20 publicaciones al día', async () => {
    const a = await miembro('g-pe-j1');
    const ahora = new Date().toISOString();
    await env.DB.batch(Array.from({ length: 20 }, () => env.DB.prepare("INSERT INTO peticiones (autor_id, estado, texto, para_todos, creada_en) VALUES (?, 'pide', 'v1.x.y', 1, ?)").bind(a.id, ahora)));
    expect(await publicar(a.cookie, { texto: 'La 21' })).toMatchObject({ estado: 429, datos: { error: 'muchas' } });
    await env.DB.prepare('DELETE FROM peticiones WHERE autor_id = ?').bind(a.id).run();
  });
});

describe('revisión final: anonimato estricto y textos ilegibles', () => {
  it('«anonima» que no es true ni false se rechaza (nunca se publica con nombre por error)', async () => {
    const a = await miembro('g-rf-a1', 'Ana');
    for (const v of ['true', 1, '1', null]) {
      const r = await publicar(a.cookie, { texto: 'Prueba', anonima: v });
      expect(r).toMatchObject({ estado: 400, datos: { error: 'anonima' } });
    }
    expect((await publicar(a.cookie, { texto: 'Sin campo', anonima: undefined })).estado).toBe(201);
  });

  it('una fila que no se puede descifrar no tumba la lista ni «Para ti»', async () => {
    const a = await miembro('g-rf-b1', 'Ana'), b = await miembro('g-rf-b2', 'Bea');
    const buena = (await publicar(a.cookie, { texto: 'Se lee bien' })).datos.id;
    const mala = (await publicar(a.cookie, { texto: 'Se romperá' })).datos.id;
    await env.DB.prepare('UPDATE peticiones SET texto = ? WHERE id = ?').bind('v1.AAAA.BBBB', mala).run();
    const r = await pedir('/api/peticiones', b.cookie);
    expect(r.estado).toBe(200);
    expect(ids(r.datos)).toContain(buena); expect(ids(r.datos)).not.toContain(mala);
    expect((await pedir('/api/para-ti', b.cookie)).estado).toBe(200);
    expect((await pedir(`/api/peticiones/${mala}`, b.cookie)).estado).toBe(404);
  });

  it('sin clave, leer responde 503 sin-clave y no un fallo del servidor', async () => {
    const a = await miembro('g-rf-c1', 'Ana');
    await publicar(a.cookie, { texto: 'Algo' });
    const r = await llamar('/api/peticiones', { cookie: a.cookie, entorno: { ...env, TEXTO_CLAVE: undefined } });
    expect(r).toMatchObject({ estado: 503, datos: { error: 'sin-clave' } });
  });
});
