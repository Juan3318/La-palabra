// Pruebas del servidor de la comunidad (worker/). Se ejecutan dentro del mismo motor que usa
// Cloudflare (workerd), con una base de datos D1 local y vacía para cada prueba.
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => {
  const migraciones = await readD1Migrations('./migrations'), copias = await readD1Migrations('./migrations-copias');
  return {
    plugins: [cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: { d1Databases: { COPIAS: 'copias-prueba', VACIA: 'vacia-prueba' }, bindings: { TEST_MIGRATIONS: migraciones, COPIAS_MIGRATIONS: copias, ADMIN_CORREO: 'admin@ejemplo.es', TEXTO_CLAVE: 'prueba-9fK2mQ7xL4vR8tW1zY6bN3cH5jD0gS7aE2uP9iO4',
        // Clave de avisos solo para las pruebas (la real es el secreto AVISOS_CLAVE de Cloudflare).
        AVISOS_HOST_PRUEBA: 'push.ejemplo',   // el servicio de avisos falso de las pruebas
        AVISOS_CLAVE: '{"kty":"EC","crv":"P-256","x":"XrcarO_uznH2AIugaomtaFUJ3BWhwawhCpz7SOerO-w","y":"9a4NiLRmszH6E8oQzm4qOLcPEkciSg78QjVLuO_0EOw","d":"7QamtEtfto6f8RtXZoXO9K5NkOvvx7OQLIwtikwMQYI"}' } },
    })],
    test: {
      include: ['tests/worker/**/*.test.js'],
      setupFiles: ['./tests/worker/aplicar-migraciones.js'],
    },
  };
});
