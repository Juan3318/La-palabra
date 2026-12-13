// Comprueba el «token» que da el botón «Continuar con Google»: que lo firmó Google, que es para
// nuestra app (audience), que no ha caducado y que Google ha verificado el correo.
import { createRemoteJWKSet, jwtVerify } from 'jose';

// Claves públicas con las que Google firma sus tokens. jose las descarga y las guarda un rato.
export const JWKS_GOOGLE = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

const EMISORES = ['https://accounts.google.com', 'accounts.google.com'];

// Devuelve { sub, correo, nombre } o lanza un error si el token no vale.
export async function verificarTokenGoogle(credential, { clientId, jwks }) {
  const { payload } = await jwtVerify(credential, jwks, { issuer: EMISORES, audience: clientId });
  if (payload.email_verified !== true || !payload.email || !payload.sub) throw new Error('correo sin verificar');
  const nombre = (payload.given_name || payload.name || payload.email.split('@')[0]).trim().slice(0, 60);
  return { sub: payload.sub, correo: payload.email, nombre };
}
