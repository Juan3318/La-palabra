// Que nadie espere en la puerta sin que Juan lo sepa (T143): un recordatorio al día, sin nombres, si alguien lleva 12 horas esperando.
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { avisarEspera } from '../../worker/avisos.js';
import { app, entrar, miembro } from './ayuda.js';

let admin;
const a = h => ({ ...env, AVISOS_HORA: String(h) });
const tope = async () => (await env.DB.prepare("SELECT n FROM topes WHERE usuario_id = ? AND accion = 'avisar-espera'").bind(admin.id).first())?.n ?? 0;
async function espera(sub, horas) {
  await entrar({ sub, given_name: `Nombre ${sub}` });
  await env.DB.prepare('UPDATE usuarios SET creado_en = ? WHERE google_sub = ?').bind(new Date(Date.now() - horas * 36e5).toISOString(), sub).run();
}
// Lo que sale hacia el servicio de avisos: se cuenta y se mira cuánto dura (el texto va cifrado).
let salidas;
beforeEach(async () => {
  await env.DB.prepare("DELETE FROM usuarios WHERE google_sub LIKE 'g-es-%'").run();
  admin = await miembro('g-es-admin'); await env.DB.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').bind(admin.id).run();
  salidas = [];
});
// Una base de datos que, al preguntar qué avisos quiere cada persona, deja ver a quién se le iba a mandar.
const mirando = e => ({ ...e, DB: new Proxy(env.DB, { get: (t, k) => k !== 'prepare' ? (typeof t[k] === 'function' ? t[k].bind(t) : t[k]) : sql => {
  const q = t.prepare(sql); if (!/FROM suscripciones WHERE usuario_id/.test(sql)) return q;
  return { bind: id => { salidas.push(id); return q.bind(id); } };
} }) });

describe('el recordatorio de quien espera', () => {
  it('suena una vez al día, solo a quien administra, aunque la tarea pase cada hora', async () => {
    await miembro('g-es-otro'); await espera('g-es-1', 13);
    for (const h of [10, 11, 12, 13]) await avisarEspera(mirando(a(h)));
    expect(salidas).toEqual([admin.id]);
  });
  it('fuera de las 10 a las 14 no suena ni apunta nada', async () => {
    await espera('g-es-1', 13); for (const h of [0, 7, 8, 9, 14, 18, 23]) await avisarEspera(mirando(a(h)));
    expect(salidas).toEqual([]); expect(await tope()).toBe(0);
  });
  it('si nadie lleva 12 horas esperando, no suena ni apunta nada', async () => {
    await avisarEspera(mirando(a(10))); await espera('g-es-1', 11); await avisarEspera(mirando(a(11)));
    expect(salidas).toEqual([]); expect(await tope()).toBe(0);
    await espera('g-es-2', 12.1); await avisarEspera(mirando(a(12))); expect(salidas).toEqual([admin.id]);
  });
  it('con «Nada» no suena; con «Solo lo mío», sí', async () => {
    await espera('g-es-1', 13); await env.DB.prepare("UPDATE usuarios SET avisos = 'nada' WHERE id = ?").bind(admin.id).run();
    await avisarEspera(mirando(a(10))); expect(salidas).toEqual([]);
    await env.DB.prepare('DELETE FROM topes').run(); await env.DB.prepare("UPDATE usuarios SET avisos = 'mio' WHERE id = ?").bind(admin.id).run();
    await avisarEspera(mirando(a(10))); expect(salidas).toEqual([admin.id]);
  });
  it('va en la tarea de cada hora, y no cuenta para los seis de «pide entrar»', async () => {
    await espera('g-es-1', 13); const tareas = []; await app.scheduled({ cron: '3 * * * *' }, mirando(a(10)), { waitUntil: t => tareas.push(t) }); await Promise.all(tareas);
    expect(await tope()).toBe(1);   // en esa tarea avisan también otros, como la vigilancia de la copia: aquí se mira solo lo suyo
  });
});
