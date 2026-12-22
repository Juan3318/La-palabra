# Fase 1A: base técnica, entrar con Google y aprobación de Juan — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que una persona pueda pedir entrar en la comunidad con su cuenta de Google, que Juan le dé paso o la rechace desde la app, y que cualquiera pueda darse de baja borrando lo suyo. Es la base sobre la que irán las peticiones (1B) y los avisos (1C).

**Architecture:** El Worker de Cloudflare que hoy solo sirve ficheros pasa a tener código: atiende `/api/*` y deja todo lo demás a los ficheros de la app (`run_worker_first`). Los datos van en una base D1 creada con jurisdicción UE. Google confirma la identidad en el móvil (botón oficial, «prueba A» de la Fase 0); el Worker verifica el token con las claves públicas de Google y abre una sesión propia en una cookie `HttpOnly`. En la app, la pestaña «Comunidad» queda oculta tras un interruptor (`?comunidad=1`) hasta el estreno, para que la familia no vea nada a medias.

**Tech Stack:** Cloudflare Workers + D1, `jose` (verificar el token de Google), Vitest con `@cloudflare/vitest-pool-workers` (pruebas del servidor), Playwright + axe (pruebas de la app, como hoy), Google Identity Services (botón «Continuar con Google»).

**Spec:** `docs/superpowers/specs/2026-12-12-comunidad-design.md` (secciones 4, 6.2, 6.8, 6.9, 6.10, 8 y 9).

## Global Constraints

- Todo en Cloudflare; base de datos D1 creada con `--jurisdiction=eu` (la jurisdicción solo se puede fijar al crearla; documentación de Cloudflare D1, «Data location»).
- Identificador de cliente de Google (público): `261046088080-lmc9466beqmh3sj8dut079fu7ghdl8ed.apps.googleusercontent.com`. El secreto de cliente no se usa ni se guarda nunca.
- Nada personal en el repositorio: el correo del administrador va como secreto del Worker `ADMIN_CORREO`, puesto por Juan en el panel de Cloudflare.
- Solo se pide a Google nombre y correo. Se guarda lo mínimo: nombre, correo, estado, fecha y versión del consentimiento.
- La respuesta de la API nunca incluye el identificador de Google (`sub`) ni el correo de otras personas, salvo al administrador en su pantalla.
- Rechazar una solicitud o dar de baja **borra** a la persona y sus sesiones en el momento (spec 6.8 y 6.9).
- El service worker no guarda nunca `/api/` (ya hecho en la v45).
- La app sigue sin compilación: el JavaScript de `js/` se carga tal cual. Solo el Worker se empaqueta (lo hace `wrangler`).
- Textos exactos (spec 6.2 y 6.10):
  - «Únete a la comunidad»
  - Lo que guardamos: «Tu nombre, tu correo y lo que tú decidas compartir. Nada de esto es público: no aparece en internet ni lo ve nadie de fuera de la comunidad. Puedes darte de baja y borrar lo tuyo cuando quieras.»
  - En espera: «Juan revisará tu solicitud. Te avisaremos cuando te dé paso.»
  - Rechazado: «No se ha podido completar tu solicitud. Si crees que es un error, habla con Juan.»
  - Sin conexión: «Sin conexión. La comunidad necesita internet; lo demás de la app funciona»
  - Lenguaje: «entrar», no «iniciar sesión»; «darse de baja y borrar lo mío», no «eliminar cuenta»; «aviso», no «notificación».
- Accesibilidad WCAG 2.2 AA: claro y noche, 360 px, letra al máximo, botones de 44 px como mínimo, `role="status"` en los cambios de estado.
- Cada cambio visible sube la versión con `scripts/nueva-version.py`.
- Si una prueba existente falla, se arregla el cambio, no la prueba.

## Review Focus

- **La misma cuenta entra desde dos sitios** (Safari y la app instalada, o dos móviles): debe quedar una sola persona con dos sesiones válidas, sin solicitud duplicada ni aviso doble a Juan. Prueba en Task 2.
- **El correo del administrador con otras mayúsculas** (`Juan@Gmail.com`): debe reconocerse igual. Prueba en Task 2.
- **Alguien rechazado o dado de baja con la app abierta**: su siguiente petición recibe 401 y la app muestra el estado correcto («rechazado» si estaba en espera; «vuelve a entrar» si era miembro), sin quedarse colgada. Pruebas en Task 3 y Task 5.
- **Se corta la red justo al enviar el token de Google**: la app vuelve a la invitación con un mensaje de error y el botón utilizable, sin rueda infinita. Prueba en Task 5.
- **Un nombre con caracteres de HTML** (`<b>Ana</b>`): se muestra como texto, nunca como HTML, en la espera, la bienvenida y la pantalla de administración. Pruebas en Task 5 y Task 6.

## Antes de empezar

- Tareas 1 a 4 (servidor y publicación): pueden empezar ya.
- Tareas 5 y 6 (lo que se ve): según `CLAUDE.md`, **después de la prueba con tres familiares** (`docs/prueba-usuarios-comunidad.md`), por si cambia el recorrido de alta. El texto legal definitivo puede llegar más tarde: se construye con un borrador versionado (`CONSENTIMIENTO_VERSION = 'borrador-1'`) y se cambia sin tocar nada más.

---

### Task 1: El Worker atiende `/api/` y sus pruebas

**Files:**
- Create: `worker/index.js`, `worker/respuestas.js`, `migrations/0001_usuarios.sql`, `vitest.config.js`, `tests/worker/aplicar-migraciones.js`, `tests/worker/rutas.test.js`
- Modify: `package.json`, `wrangler.jsonc`, `playwright.config.js` (que ignore `tests/worker/`)

**Interfaces:**
- Produces:
  - `crearApp({ jwks }) -> { fetch(request, env, ctx) }` en `worker/index.js`; `export default crearApp({ jwks: JWKS_GOOGLE })`. `jwks` se inyecta para que las pruebas usen claves propias.
  - `json(datos, estado = 200, cabeceras = {}) -> Response` y `error(codigo, estado) -> Response` (cuerpo `{ error: codigo }`) en `worker/respuestas.js`.
  - Tabla `usuarios(id INTEGER PRIMARY KEY, google_sub TEXT UNIQUE NOT NULL, correo TEXT NOT NULL, nombre TEXT NOT NULL, estado TEXT NOT NULL CHECK (estado IN ('pendiente','aprobado')), es_admin INTEGER NOT NULL DEFAULT 0, consentimiento_version TEXT NOT NULL, consentimiento_en TEXT NOT NULL, creado_en TEXT NOT NULL)`.
  - Tabla `sesiones(token_hash TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, caduca_en TEXT NOT NULL)`.
  - Enlace de la base: `env.DB`; ficheros: `env.ASSETS`; variable `env.GOOGLE_CLIENT_ID`; secreto `env.ADMIN_CORREO`.

- [ ] **Step 1: Dependencias y configuración de pruebas.** `npm i jose` y `npm i -D wrangler@4 @cloudflare/vitest-pool-workers vitest` (la versión de `vitest` que pida `@cloudflare/vitest-pool-workers` como dependencia). Script `"test:worker": "vitest run"`. `vitest.config.js` con `defineWorkersConfig`, que lee `wrangler.jsonc` y pasa las migraciones con `readD1Migrations('migrations')` a `tests/worker/aplicar-migraciones.js` (que llama a `applyD1Migrations(env.DB, env.TEST_MIGRATIONS)`). En `playwright.config.js`, `testIgnore: 'worker/**'`.

- [ ] **Step 2: `wrangler.jsonc`.** Añadir `"main": "worker/index.js"`; en `assets`, `"binding": "ASSETS"` y `"run_worker_first": ["/api/*"]`; `"vars": { "GOOGLE_CLIENT_ID": "<el de Global Constraints>" }`; `"d1_databases": [{ "binding": "DB", "database_name": "la-palabra", "database_id": "PENDIENTE", "migrations_dir": "migrations" }]` (el identificador real llega en Task 4). Actualizar el comentario de cabecera: ya no es «solo ficheros».

- [ ] **Step 3: Prueba que falla** — `tests/worker/rutas.test.js`:

```js
it('una ruta de la API que no existe responde 404 en JSON', async () => {
  const r = await app.fetch(new Request('https://lapalabradehoy.org/api/nada'), entorno);
  expect(r.status).toBe(404);
  expect(await r.json()).toEqual({ error: 'no-existe' });
});
it('lo que no es /api/ lo sirven los ficheros de la app', async () => {
  const r = await app.fetch(new Request('https://lapalabradehoy.org/'), { ...entorno, ASSETS: { fetch: () => new Response('portada') } });
  expect(await r.text()).toBe('portada');
});
it('las respuestas de la API no se guardan en caché', async () => {
  const r = await app.fetch(new Request('https://lapalabradehoy.org/api/nada'), entorno);
  expect(r.headers.get('Cache-Control')).toBe('no-store');
});
```

(`entorno` = `env` de `cloudflare:test`; `app` = `crearApp({ jwks })` con un `jwks` de prueba.)

- [ ] **Step 4:** `npm run test:worker` → FALLA (no existe `worker/index.js`).
- [ ] **Step 5: Implementar** `crearApp`, `json`, `error` y la migración `0001_usuarios.sql`. Toda respuesta de la API lleva `Cache-Control: no-store`.
- [ ] **Step 6:** `npm run test:worker` → PASA; `npx playwright test --trace off` → sigue todo en verde.
- [ ] **Step 7: Commit** «El Worker atiende /api/ (base de la comunidad)».

### Task 2: Entrar con Google y sesión

**Files:**
- Create: `worker/google.js`, `worker/sesion.js`, `worker/entrar.js`, `tests/worker/claves-prueba.js`, `tests/worker/entrar.test.js`
- Modify: `worker/index.js`

**Interfaces:**
- Consumes: `crearApp`, `json`, `error`, tablas de Task 1.
- Produces:
  - `verificarTokenGoogle(credential: string, { clientId, jwks }) -> Promise<{ sub, correo, nombre }>`; lanza si falla. Usa `jwtVerify` de `jose` con `issuer: ['https://accounts.google.com', 'accounts.google.com']`, `audience: clientId`, y exige `email_verified === true`. En producción, `JWKS_GOOGLE = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))`.
  - `abrirSesion(env, usuarioId) -> Promise<string>` (devuelve la cabecera `Set-Cookie`); `leerSesion(env, request) -> Promise<Usuario | null>`; `cerrarSesion(env, request) -> Promise<string>` (cookie caducada).
  - Cookie: `pl_sesion=<token>; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=15552000` (180 días). Token de 32 bytes aleatorios (`crypto.getRandomValues`), en base64url; en la base solo se guarda su SHA-256.
  - `comprobarOrigen(request, env) -> Response | null`: en POST y DELETE exige `Origin` igual al origen de la propia petición y `Content-Type: application/json`; si no, `error('origen', 403)`.
  - API:
    - `POST /api/entrar` con cuerpo `{ credential, consentimiento }` (`consentimiento` es la versión aceptada, p. ej. `'borrador-1'`) → `200 { nombre, estado, es_admin }` + `Set-Cookie`.
    - `GET /api/yo` → `200 { nombre, estado, es_admin }` o `401 { error: 'sin-sesion' }`.
    - `POST /api/salir` → `204` + cookie caducada.
  - `claves-prueba.js`: `tokenDePrueba(campos) -> Promise<string>` firma con una clave RS256 generada (`generateKeyPair`) y exporta `jwksDePrueba` (`createLocalJWKSet`).

- [ ] **Step 1: Pruebas que fallan** — `tests/worker/entrar.test.js`. Cada una crea su token con `tokenDePrueba({ sub, email, email_verified, name, aud, iss, exp })`:
  - `'una persona nueva queda en espera y recibe su sesión'`: 200, `estado: 'pendiente'`, `es_admin: false`; `Set-Cookie` contiene `HttpOnly`, `Secure`, `SameSite=Lax` y `Path=/api`.
  - `'el correo de ADMIN_CORREO entra aprobado y como administrador, sin importar mayúsculas'`: con `ADMIN_CORREO = 'admin@ejemplo.es'` y un token con `email: 'Admin@Ejemplo.ES'` → `estado: 'aprobado'`, `es_admin: true`.
  - `'la misma cuenta desde dos móviles es una sola persona con dos sesiones'`: dos `POST /api/entrar` con el mismo `sub` → `SELECT COUNT(*) FROM usuarios` = 1, `FROM sesiones` = 2, y las dos cookies valen en `/api/yo`.
  - `'volver a entrar no cambia el estado'`: aprobado, entra otra vez → sigue `'aprobado'`.
  - `'token de otra aplicación, caducado o con correo sin verificar → 401'`: tres casos (`aud` distinto, `exp` pasado, `email_verified: false`); en los tres, `{ error: 'token' }` y ninguna fila nueva.
  - `'sin consentimiento no se registra'`: sin `consentimiento` → `400 { error: 'consentimiento' }`.
  - `'una petición desde otro origen se rechaza'`: `Origin: https://otro.ejemplo` → 403.
  - `'/api/yo sin cookie es 401 y con cookie devuelve nombre, estado y es_admin, nunca sub ni correo'`.
  - `'salir borra la sesión'`: después, `/api/yo` con la misma cookie → 401.
  - `'una sesión caducada no vale'`: con `caduca_en` en el pasado → 401.
- [ ] **Step 2:** `npm run test:worker` → FALLAN.
- [ ] **Step 3: Implementar** `google.js`, `sesion.js`, `entrar.js` y conectarlos en `crearApp`. El nombre que se guarda es `given_name` y, si falta, `name`, recortado a 60 caracteres.
- [ ] **Step 4:** `npm run test:worker` → PASA.
- [ ] **Step 5: Commit** «Entrar con Google: verificación en el servidor y sesión propia».

### Task 3: Administración y baja (servidor)

**Files:**
- Create: `worker/admin.js`, `worker/baja.js`, `tests/worker/admin.test.js`
- Modify: `worker/index.js`

**Interfaces:**
- Consumes: `leerSesion`, `comprobarOrigen`, `json`, `error`.
- Produces:
  - `GET /api/admin/solicitudes` → `200 [{ id, nombre, correo, creado_en }]` (solo `pendiente`, de la más antigua a la más reciente).
  - `POST /api/admin/solicitudes/:id/aprobar` → `204`.
  - `POST /api/admin/solicitudes/:id/rechazar` → `204` (borra a la persona).
  - `GET /api/admin/miembros` → `200 [{ id, nombre, correo, es_admin }]` (solo `aprobado`, por nombre).
  - `DELETE /api/admin/miembros/:id` → `204` (borra).
  - `DELETE /api/yo` → `204` + cookie caducada (baja voluntaria).
  - Sin sesión → 401; con sesión pero sin ser administrador → `403 { error: 'no-admin' }`; id que no existe → 404.

- [ ] **Step 1: Pruebas que fallan** — `tests/worker/admin.test.js`:
  - `'solo el administrador ve las solicitudes'`: con la cookie de un miembro aprobado → 403; con la de alguien en espera → 403; sin cookie → 401.
  - `'dar paso aprueba a la persona'`: después, su `/api/yo` → `estado: 'aprobado'`.
  - `'rechazar borra a la persona y su sesión deja de valer'`: la fila desaparece y su `/api/yo` → 401.
  - `'dar de baja a un miembro lo borra con sus sesiones'`.
  - `'el administrador no puede darse de baja a sí mismo desde administración'`: `DELETE /api/admin/miembros/<su id>` → `400 { error: 'eres-tu' }`.
  - `'aprobar o rechazar a un miembro ya aprobado no hace nada'`: → 404 (solo actúa sobre solicitudes en espera).
  - `'baja voluntaria borra a la persona y caduca la cookie'`: `DELETE /api/yo` → 204; la fila desaparece; `Set-Cookie` con `Max-Age=0`.
  - `'las listas de administración no incluyen google_sub'`.
- [ ] **Step 2:** `npm run test:worker` → FALLAN.
- [ ] **Step 3: Implementar** `admin.js` y `baja.js`. El borrado se apoya en `ON DELETE CASCADE`. Si en D1 no se cumple, borrar las sesiones a mano en el mismo `batch`, y la prueba lo vigila.
- [ ] **Step 4:** `npm run test:worker` → PASA.
- [ ] **Step 5: Commit** «Administración de la comunidad y baja con borrado (servidor)».

### Task 4: Publicar el Worker con su base de datos

**Files:**
- Create: `.github/workflows/crear-base-datos.yml`
- Modify: `.github/workflows/publicar.yml`, `wrangler.jsonc` (identificador real), `README.md`, `tests/app.spec.js`

**Interfaces:**
- Consumes: `npm run test:worker`, `migrations/`.
- Produces: publicación que prueba el servidor, aplica las migraciones y despliega, en ese orden.

- [ ] **Step 1: Prueba que falla** en `tests/app.spec.js` (bloque de publicación), leyendo `publicar.yml` como texto:

```js
test('la publicación prueba el servidor y aplica las migraciones antes de desplegar', () => {
  const yml = fs.readFileSync('.github/workflows/publicar.yml', 'utf8');
  expect(yml).toContain('npm run test:worker');
  const migrar = yml.indexOf('d1 migrations apply DB --remote'), desplegar = yml.lastIndexOf('deploy');
  expect(migrar).toBeGreaterThan(-1);
  expect(migrar).toBeLessThan(desplegar);
});
```

- [ ] **Step 2:** `npx playwright test -g "aplica las migraciones" --trace off` → FALLA.
- [ ] **Step 3: Cambiar `publicar.yml`.** En `pruebas`, añadir `npm run test:worker` tras `npm ci`. En `publicar-cloudflare`, añadir `actions/setup-node` y `npm ci` antes de `wrangler-action` (el Worker importa `jose`). El `command` de `wrangler-action` pasa a tener dos líneas: `d1 migrations apply DB --remote` y `deploy`.
- [ ] **Step 4: `crear-base-datos.yml`**, solo manual (`workflow_dispatch`): ejecuta `wrangler d1 create la-palabra --jurisdiction=eu` con los secretos que ya existen y muestra el identificador en el registro. Comentario: «Se ejecuta una sola vez».
- [ ] **Step 5:** `npx playwright test --trace off` y `npm run test:worker` → PASA.
- [ ] **Step 6: README.** Añadir la sección «El servidor de la comunidad»: qué hace el Worker, dónde están los datos (D1, UE), los secretos (`ADMIN_CORREO`), cómo se prueba (`npm run test:worker`) y que la pestaña está oculta hasta el estreno.
- [ ] **Step 7: Commit** y subida a la rama.
- [ ] **Step 8 (Juan, guiado):**
  1. En Cloudflare, dar al token `CLOUDFLARE_API_TOKEN` el permiso «D1: Edit».
  2. GitHub solo muestra el botón «Run workflow» de un flujo que ya está en `main`. Por eso `crear-base-datos.yml` va antes en **una petición de cambios propia**, que solo añade ese fichero y no cambia la app. Juan la fusiona y ejecuta «Crear base de datos» desde la pestaña Actions.
  3. Pasar a Claude el identificador que aparece. Es un identificador interno, no un secreto.
  4. En Workers → la-palabra → Ajustes → Variables y secretos, crear el secreto `ADMIN_CORREO` con su correo de Google.
- [ ] **Step 9:** Poner el identificador en `wrangler.jsonc` y comprobar con `npx wrangler deploy --dry-run` que el Worker se empaqueta. Commit «Identificador de la base de datos de la comunidad».

## Revisión del 13 dic 2026 (antes de las Tareas 5 y 6)

Tras la prueba con la familia (sin cambios) y las decisiones de diseño posteriores (spec 6.11), las Tareas 5 y 6 cambian así; donde choque con el texto de abajo, manda esta revisión:

- **Nombre:** «La capilla», no «Comunidad». Interruptor oculto `?capilla=1` / `?capilla=0` (`localStorage['pl-capilla']`); claves `pl-capilla-estado` y `pl-capilla-bienvenida`.
- **Barra:** con el interruptor, el botón `#navCapilla` (icono de oratorio) **sustituye** a «Escuchar» (`#navListen` se oculta); la barra sigue con cuatro botones. En Hoy aparece el botón «Escuchar las lecturas» (`#escucharHoy`) junto a «Leer las lecturas», que hace lo mismo que el antiguo «Escuchar». Sin interruptor, la app no cambia en nada.
- **La capilla es una pantalla, no una hoja:** sección `#capilla` en `<main>`, hermana de `#home` y `#lector`, con su tono cálido (`body.en-capilla`), la barra visible y el botón «atrás» del móvil para volver (historial, como el lector).
- **Invitación** (texto del prototipo y del borrador legal, `docs/texto-legal-capilla.md`): frase de bienvenida, qué es, tres pasos, «Qué se guarda / Quién lo ve / Tú decides», responsable, enlace a la información completa (hoja `#privacidad`) y **dos casillas**: «Tengo 18 años o más» (cambiado de 14 a 18 por decisión de Juan, 14 dic) y el consentimiento expreso. El botón de Google no se pinta hasta marcar las dos (antes, un botón desactivado con el mismo texto).
- **Textos:** «La capilla» en lugar de «la comunidad» (espera, rechazo, sin conexión: «Sin conexión. La capilla necesita internet; lo demás de la app funciona.»).
- **Miembro (1A):** cabecera de La capilla y un estado vacío tranquilo; las tres puertas llegan en la 1B.
- **Administración y baja (Tarea 6):** en «Más», «Administrar La capilla» (solo administrador) y «Darme de baja y borrar lo mío» (solo con sesión).

### Task 5: Pestaña «Comunidad» oculta y recorrido de alta (app)

*(Empieza después de la prueba con familiares.)*

**Files:**
- Create: `js/comunidad.js`, `tests/stubs/gsi.js` (falso de Google para las pruebas)
- Modify: `index.html` (botón `#navComunidad` con `hidden`, hoja `<dialog class="sheet" id="comunidad">`, script `js/comunidad.js` antes de `js/app.js`), `css/app.css`, `sw.js` (`PRECACHE` con `comunidad`), `tests/app.spec.js`

**Interfaces:**
- Consumes: `POST /api/entrar`, `GET /api/yo`, `POST /api/salir` (Task 2).
- Produces (globales, como el resto de `js/`):
  - `api(ruta, { metodo = 'GET', cuerpo } = {}) -> Promise<{ estado: number, datos: any }>`: siempre `credentials: 'same-origin'` y `Content-Type: application/json` cuando hay cuerpo. Si falla la red, lanza `Error('sin-conexion')`.
  - `comunidadActiva() -> boolean`: es `true` si `localStorage['pl-comunidad'] === '1'`. Abrir la app con `?comunidad=1` lo pone a `'1'`, y con `?comunidad=0` lo quita.
  - `CONSENTIMIENTO_VERSION = 'borrador-1'`.
  - `localStorage['pl-comunidad-estado']`: `'pendiente' | 'miembro'`, para saber qué decir ante un 401.
  - `pintarComunidad()`: elige el estado de la hoja (`invitar`, `instalar`, `espera`, `rechazado`, `volver`, `bienvenida`, `miembro`, `sin-conexion`).
- Comportamiento:
  - Barra: con `comunidadActiva()`, `#navComunidad` aparece tercero (Hoy · Escuchar · Comunidad · Compartir · Más) y `.tabbar` pasa a cinco columnas.
  - `invitar`: muestra «Únete a la comunidad», los tres pasos, el texto «Lo que guardamos», la casilla de consentimiento y el botón de Google. El script de Google (`https://accounts.google.com/gsi/client`) **se carga solo al mostrar este estado**, nunca al abrir la app. El botón no se activa hasta marcar la casilla.
  - `instalar`: en iPhone (`/iPhone|iPad/` en `navigator.userAgent`), si la app no está instalada, aparece primero la guía «Añádela a tu pantalla de inicio», con los tres pasos de los bocetos y sin botón de Google. En Android se ofrece instalar, pero no se obliga.
  - `bienvenida`: solo la primera vez (`localStorage['pl-comunidad-bienvenida']`).
  - `miembro`: en 1A, el estado vacío de 6.10 sin el botón Compartir. Lo completa la 1B.
  - Todo nombre se pinta con `textContent`.

- [ ] **Step 1: Pruebas que fallan** en `tests/app.spec.js`, nuevo `describe('Comunidad')`. `/api/*` se simula con `page.route`, y `accounts.google.com/gsi/client` se sirve desde `tests/stubs/gsi.js`. Ese falso define `google.accounts.id.initialize`/`renderButton` y expone `window.__gsiResponder(credential)`.
  - `'sin interruptor no aparece la pestaña Comunidad'`: `#navComunidad` oculto; la barra sigue con cuatro botones.
  - `'con ?comunidad=1 aparece y se recuerda'`: visible, y sigue visible al recargar sin el parámetro.
  - `'sin cuenta invita a unirse y el botón de Google espera al consentimiento'`: encabezado «Únete a la comunidad»; el texto «Lo que guardamos» exacto; el botón de Google desactivado hasta marcar la casilla.
  - `'el script de Google no se carga al abrir la app'`: ninguna petición a `accounts.google.com` hasta abrir Comunidad.
  - `'en iPhone sin instalar, primero la guía de instalación'`: contexto con agente de usuario de iPhone; aparece «Añádela a tu pantalla de inicio» y no el botón de Google.
  - `'al entrar con Google queda en espera'`: `__gsiResponder('tok')` → el cuerpo enviado a `/api/entrar` es `{ credential: 'tok', consentimiento: 'borrador-1' }`, y aparece el texto exacto de espera en un `role="status"`.
  - `'si se corta la red al entrar, vuelve a la invitación con aviso'`: `/api/entrar` aborta; aparece «No se ha podido entrar. Inténtalo de nuevo» y el botón vuelve a estar activo.
  - `'rechazado: 401 estando en espera muestra el texto de rechazo'` (texto exacto) y `'401 siendo miembro pide volver a entrar'`.
  - `'aprobado ve la bienvenida una sola vez'`.
  - `'sin conexión lo dice con calma'`: el `fetch` falla → texto exacto de sin conexión.
  - `'un nombre con HTML se muestra como texto'`: `nombre: '<b>Ana</b>'` → aparece el texto literal y no hay ningún elemento `b`.
  - axe sin fallos en `invitar`, `espera` y `bienvenida`, en claro y en noche.
- [ ] **Step 2:** `npx playwright test -g "Comunidad" --trace off` → FALLAN.
- [ ] **Step 3: Implementar** `js/comunidad.js`, el HTML y el CSS (variables existentes, botones de 44 px como mínimo), siguiendo los bocetos «Unirse», «Instalar», «Espera», «Bienvenida» y «Estados».
- [ ] **Step 4:** `npx playwright test --trace off` → todo en verde.
- [ ] **Step 5:** `python3 scripts/nueva-version.py`; capturas con `scripts/capturas-revision.js` a 360 px, en claro y noche y con la letra al máximo. Revisarlas.
- [ ] **Step 6: Commit** «Comunidad (oculta): recorrido de alta con Google».

### Task 6: Administración y baja (app)

**Files:**
- Modify: `index.html` (botón `#abrirAdmin` en la hoja «Más» con `hidden`; hoja `<dialog class="sheet" id="admin">`; botón `#darmeDeBaja` en «Más» con `hidden`), `js/comunidad.js`, `css/app.css`, `tests/app.spec.js`

**Interfaces:**
- Consumes: `api()`, `/api/admin/*` y `DELETE /api/yo` (Task 3).
- Produces: `pintarAdmin()`, y confirmaciones con `<dialog>` nativo, como el resto de la app.

- [ ] **Step 1: Pruebas que fallan:**
  - `'«Administrar la comunidad» solo aparece al administrador'`: con `es_admin: false` queda oculto, y con `true` se ve.
  - `'dar paso a una solicitud'`: la lista muestra nombre, correo y fecha; «Dar paso» llama a `POST /api/admin/solicitudes/7/aprobar` y la quita de la lista con el mensaje «Ana ya forma parte de la comunidad» en `role="status"`.
  - `'rechazar pide confirmación'`: el diálogo dice «Se borrarán su nombre y su correo»; con «Cancelar» no se llama a la API, y con «Rechazar» sí.
  - `'dar de baja a un miembro pide confirmación y dice qué se borra'`.
  - `'la pantalla de administración no muestra peticiones'`: no hay ningún elemento de petición.
  - `'darme de baja y borrar lo mío'`: visible solo con sesión. Confirmación con el texto «Se borrará tu nombre, tu correo y todo lo que hayas compartido. Lo de tu móvil (oraciones, intenciones, eventos) no se toca.» Llama a `DELETE /api/yo` y vuelve a la invitación.
  - `'un nombre con HTML en administración se muestra como texto'`.
  - axe en la hoja de administración, en claro y en noche.
- [ ] **Step 2:** FALLAN.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** `npx playwright test --trace off` → verde; `python3 scripts/nueva-version.py`; capturas y revisión.
- [ ] **Step 5: Commit** «Comunidad (oculta): administración y baja».

### Task 7: Prueba real y revisión

- [ ] **Step 1:** Petición de cambios a `main` con todo lo anterior. Juan la fusiona. Comprobar que la publicación sale en verde y que `https://lapalabradehoy.org/api/yo` responde `401` en JSON.
- [ ] **Step 2 (Juan):** en Google Cloud → «Público», añadir como usuario de prueba la cuenta de una segunda persona: un familiar con Android o una segunda cuenta suya. Mientras el proyecto esté en modo prueba, solo pueden entrar esas cuentas.
- [ ] **Step 3 (Juan, iPhone instalado + un Android):** abrir `lapalabradehoy.org/?comunidad=1`. Entrar con Google, comprobar que queda en espera, darle paso desde su propio móvil (Más → Administrar), ver la bienvenida y probar la baja. Repetir el rechazo con la segunda cuenta.
- [ ] **Step 4:** Revisión UX con `revisar-app` sobre las pantallas nuevas, y revisión de seguridad del Worker (`/security-review`) antes de cerrar la fase.
- [ ] **Step 5:** Anotar el resultado (y la prueba de Android de la Fase 0, que quedaba pendiente) en el diseño, sección 10.
