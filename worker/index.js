// Servidor de la comunidad. Cloudflare solo llama a este código para /api/* (ver run_worker_first
// en wrangler.jsonc); cualquier otra dirección la sirven directamente los ficheros de la app.
import { createRemoteJWKSet } from 'jose';
import { error } from './respuestas.js';

// Claves públicas con las que Google firma sus tokens. jose las descarga y las guarda un rato.
const JWKS_GOOGLE = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

// jwks se recibe como parámetro para que las pruebas puedan usar claves propias.
export function crearApp({ jwks }) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
      return error('no-existe', 404);
    },
  };
}

export default crearApp({ jwks: JWKS_GOOGLE });
