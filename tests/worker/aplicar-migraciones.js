// Antes de cada fichero de pruebas, crea las tablas en la base de datos local de prueba.
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
await applyD1Migrations(env.COPIAS, env.COPIAS_MIGRATIONS);
