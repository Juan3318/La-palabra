// Claves propias para las pruebas: firman tokens «de Google» falsos que el servidor acepta
// solo porque en las pruebas se le da este juego de claves en lugar del de Google.
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';

const { publicKey, privateKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'prueba', alg: 'RS256' };
export const jwksDePrueba = createLocalJWKSet({ keys: [jwk] });
export const CLIENTE = '261046088080-lmc9466beqmh3sj8dut079fu7ghdl8ed.apps.googleusercontent.com';

export function tokenDePrueba(campos = {}) {
  const ahora = Math.floor(Date.now() / 1000);
  const { aud = CLIENTE, iss = 'https://accounts.google.com', exp = ahora + 3600, ...resto } = campos;
  return new SignJWT({ email_verified: true, given_name: 'Ana', name: 'Ana López', email: 'ana@ejemplo.es', sub: 'g-ana', ...resto })
    .setProtectedHeader({ alg: 'RS256', kid: 'prueba' })
    .setIssuer(iss).setAudience(aud).setIssuedAt(ahora - 10).setExpirationTime(exp)
    .sign(privateKey);
}
