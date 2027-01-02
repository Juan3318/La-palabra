// Configuración de las pruebas automáticas (Playwright).
// Abren la app en un Chromium con tamaño de móvil, como si fuera un teléfono, y comprueban que funciona.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  testIgnore: 'worker/**',                 // las pruebas del servidor van con vitest (npm run test:worker)
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,          // en GitHub se repite una vez una prueba que falle, por si fue casualidad
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:8765',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    serviceWorkers: 'block',                 // solo la prueba «sin conexión» lo activa
    trace: 'off',
  },
  // Sirve la carpeta como una web, con las mismas cabeceras de seguridad que Cloudflare (_headers)
  webServer: {
    command: 'python3 tests/servidor.py 8765',
    url: 'http://localhost:8765/index.html',
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'ignore',
  },
});
