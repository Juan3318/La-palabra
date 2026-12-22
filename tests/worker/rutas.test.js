import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../../worker/index.js';
import { jwksDePrueba } from './claves-prueba.js';

const app = crearApp({ jwks: jwksDePrueba });

describe('rutas', () => {
  it('una ruta de la API que no existe responde 404 en JSON', async () => {
    const r = await app.fetch(new Request('https://lapalabradehoy.org/api/nada'), env);
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: 'no-existe' });
  });

  it('lo que no es /api/ lo sirven los ficheros de la app', async () => {
    const r = await app.fetch(new Request('https://lapalabradehoy.org/'), { ...env, ASSETS: { fetch: () => new Response('portada') } });
    expect(await r.text()).toBe('portada');
  });

  it('las respuestas de la API no se guardan en caché', async () => {
    const r = await app.fetch(new Request('https://lapalabradehoy.org/api/nada'), env);
    expect(r.headers.get('Cache-Control')).toBe('no-store');
  });
});
