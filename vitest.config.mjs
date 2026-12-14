// Pruebas del servidor de la comunidad (worker/). Se ejecutan dentro del mismo motor que usa
// Cloudflare (workerd), con una base de datos D1 local y vacía para cada prueba.
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => {
  const migraciones = await readD1Migrations('./migrations');
  return {
    plugins: [cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: { bindings: { TEST_MIGRATIONS: migraciones, ADMIN_CORREO: 'admin@ejemplo.es', TEXTO_CLAVE: 'prueba-9fK2mQ7xL4vR8tW1zY6bN3cH5jD0gS7aE2uP9iO4' } },
    })],
    test: {
      include: ['tests/worker/**/*.test.js'],
      setupFiles: ['./tests/worker/aplicar-migraciones.js'],
    },
  };
});
