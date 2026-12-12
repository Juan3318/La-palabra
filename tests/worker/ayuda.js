// Ayuda común de las pruebas del servidor: llamar a la API como lo haría la app.
import { env } from 'cloudflare:workers';
import { crearApp } from '../../worker/index.js';
import { jwksDePrueba, tokenDePrueba } from './claves-prueba.js';

export const app = crearApp({ jwks: jwksDePrueba });
export const ORIGEN = 'https://lapalabradehoy.org';

export async function llamar(ruta, { metodo = 'GET', cuerpo, cookie, origen = ORIGEN } = {}) {
  const headers = {};
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (origen && metodo !== 'GET') headers.Origin = origen;
  const r = await app.fetch(new Request(ORIGEN + ruta, { method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }), env);
  const texto = await r.text();
  return { estado: r.status, datos: texto ? JSON.parse(texto) : null, setCookie: r.headers.get('Set-Cookie') };
}

// La parte «pl_sesion=...» de Set-Cookie, lista para mandarla de vuelta.
export const cookieDe = setCookie => setCookie.split(';')[0];

// Entra con una cuenta de Google de prueba y devuelve la respuesta con su cookie.
export async function entrar(campos = {}, consentimiento = 'borrador-1') {
  const credential = await tokenDePrueba(campos);
  const r = await llamar('/api/entrar', { metodo: 'POST', cuerpo: { credential, consentimiento } });
  return { ...r, cookie: r.setCookie ? cookieDe(r.setCookie) : null };
}
