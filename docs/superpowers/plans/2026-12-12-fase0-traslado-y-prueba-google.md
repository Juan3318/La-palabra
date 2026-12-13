# Fase 0: traslado a lapalabradehoy.org y prueba de Google en iPhone. Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar la app solo en `lapalabradehoy.org`: la antigua (`juan3318.github.io/La-palabra`) se congela con un aviso de mudanza, y una prueba desechable aclara si «Continuar con Google» funciona en un iPhone con la app instalada.

**Architecture:** El aviso es un bloque fijo de la portada que solo se muestra cuando la app se abre desde la dirección antigua (`js/mudanza.js`). Se publica una última vez en GitHub Pages y después se quitan del flujo de publicación los trabajos de GitHub Pages, de modo que la antigua queda congelada con el aviso. La prueba de Google es una mini app aparte (`prueba-google/`) con su propio manifiesto, publicada solo en Cloudflare y retirada al terminar.

**Tech Stack:** JavaScript sin empaquetar, CSS, Playwright y axe (`tests/app.spec.js`), GitHub Actions (`.github/workflows/publicar.yml`), Cloudflare Workers solo con ficheros (`wrangler.jsonc`), Google Identity Services.

**Spec:** `docs/superpowers/specs/2026-12-12-comunidad-design.md` (sección 10, Fase 0) y `CLAUDE.md`.

## Global Constraints

- Sin paso de compilación: los ficheros se sirven tal cual.
- Cada versión que se publica pasa antes por `python3 scripts/nueva-version.py` (sube `VERSION` en `sw.js` y los `?v=N` de `index.html`).
- Todo fichero nuevo de `js/` se carga en `index.html` y figura en la lista `PRECACHE` de `sw.js` (lo comprueba la prueba «los números de versión coinciden…»).
- Las pruebas deben pasar: `npx playwright test --trace off`. Si una falla, se arregla el código, no la prueba.
- Se trabaja en la rama `claude/cool-pascal-hp4vnb`. A `main` solo llega mediante una petición de cambios que **fusiona Juan**.
- Textos en español de España, tuteo cálido. «Aviso», no «notificación».
- Accesibilidad WCAG 2.2 AA: contraste, botones de al menos 44 px, claro y noche, letra al máximo.
- Antes de programar lo que cambia la pantalla, boceto aprobado por Juan (`CLAUDE.md`).
- Nada de datos personales ni secretos en el repositorio. El identificador de cliente de Google es público por diseño y sí puede ir en el código.

## Review Focus

1. **El aviso no debe salir en la dirección nueva ni en local**: solo con `location.hostname === 'juan3318.github.io'`. Lo cubre la prueba de la Tarea 2.
2. **En la antigua no debe invitarse a instalar la app antigua**: con el aviso visible, el bloque `#install` queda oculto. Lo cubre la prueba de la Tarea 2.
3. **Contraste del aviso en noche y en claro**: axe sin fallos graves con el aviso visible. Lo cubre la prueba de la Tarea 2.
4. **La mini app de prueba no debe estropear la caché de la app**: hoy `sw.js` guarda cualquier navegación bajo la clave `index.html`, así que abrir `/prueba-google/` sustituiría la portada guardada. Lo mismo pasaría mañana con `/api/`. Lo cubre la prueba del service worker de la Tarea 1.
5. **La app antigua instalada en iPhone, al tocar el enlace**: debe abrir la nueva dirección en Safari, donde se puede instalar. Es una comprobación manual en la Tarea 3.

---

### Task 1: Prueba desechable de «Continuar con Google» en iPhone

**Files:**
- Create: `prueba-google/index.html`, `prueba-google/manifest.webmanifest`
- Modify: `sw.js` (no interceptar `api/` ni `prueba-google/`), `.github/workflows/publicar.yml` (añadir `prueba-google` solo al `cp` de `publicar-cloudflare`)
- Test: `tests/app.spec.js` (describe «App instalable»)

**Interfaces:**
- Produce: en `sw.js`, las peticiones cuya ruta relativa al ámbito empiece por `api/` o `prueba-google/` no se interceptan (`return` sin `respondWith`).

- [ ] **Step 1: Juan crea el permiso en Google (guiado por Claude en el chat).** En https://console.cloud.google.com: proyecto nuevo «La Palabra de hoy»; «Pantalla de consentimiento de OAuth»: tipo Externo, en modo Prueba, con el correo de Juan como usuario de prueba, y solo los permisos `openid`, `email` y `profile`; «Credenciales → Crear ID de cliente de OAuth → Aplicación web», con orígenes JavaScript autorizados `https://lapalabradehoy.org` y URI de redirección autorizada `https://lapalabradehoy.org/prueba-google/`. Juan pega el **ID de cliente** en el chat (es público). Hecho cuando el ID termina en `.apps.googleusercontent.com`.

- [ ] **Step 2: Escribe la prueba del service worker que debe fallar**

En el describe «App instalable», `test('el service worker no intercepta /api/ ni /prueba-google/', …)`: carga `sw.js` en `vm` de Node con un `self` simulado (`addEventListener` guarda el manejador de `fetch`; `registration.scope = 'https://lapalabradehoy.org/'`; `location.origin` igual) y lanza el manejador con peticiones `GET` falsas (`{ request: { method: 'GET', mode, url }, respondWith }`):
```js
expect(respondió('https://lapalabradehoy.org/prueba-google/', 'navigate')).toBe(false);
expect(respondió('https://lapalabradehoy.org/api/peticiones', 'cors')).toBe(false);
expect(respondió('https://lapalabradehoy.org/', 'navigate')).toBe(true);
expect(respondió('https://lapalabradehoy.org/js/app.js', 'no-cors')).toBe(true);
```

- [ ] **Step 3: Ejecútala y comprueba que falla**

Run: `npx playwright test -g "no intercepta" --trace off`
Expected: FAIL en la primera aserción (hoy sí responde).

- [ ] **Step 4: En `sw.js`, tras calcular `path`, sal sin responder si `path` empieza por `api/` o `prueba-google/`.** Comentario de una línea: lo de la comunidad no se guarda sin conexión (diseño 8) y la prueba de Google no debe tocar la caché de la app.

- [ ] **Step 5: Ejecuta todas las pruebas y comprueba que pasan**

Run: `python3 scripts/nueva-version.py && npx playwright test --trace off`
Expected: todas PASS.

- [ ] **Step 6: Crea la mini app `prueba-google/`.** `manifest.webmanifest` con `name` «Prueba Google», `start_url` y `scope` `/prueba-google/`, `display` `standalone` y los iconos de `../icons/`. `index.html` (un solo fichero, con estilos y código dentro) muestra:
  - «Abierta como: app instalada / Safari» (`matchMedia('(display-mode: standalone)')` o `navigator.standalone`).
  - Prueba A, botón oficial de Google Identity Services (`https://accounts.google.com/gsi/client`, `google.accounts.id.initialize({ client_id, callback })` y `renderButton`), en ventana emergente.
  - Prueba B, redirección OpenID: enlace a `https://accounts.google.com/o/oauth2/v2/auth` con `client_id`, `redirect_uri=https://lapalabradehoy.org/prueba-google/`, `response_type=id_token`, `scope=openid email profile` y un `nonce` aleatorio guardado en `sessionStorage`. Al volver, lee `id_token` del fragmento `#`.
  - Para cada prueba: «Funcionó» u «Ocurrió: …», el nombre y el correo leídos del token y dónde terminó (app instalada o Safari). Sin enviar nada a ningún servidor.
  - Un aviso arriba: «Página de prueba temporal».

- [ ] **Step 7: Añade `prueba-google` al `cp` del trabajo `publicar-cloudflare` (no al de GitHub Pages).**

- [ ] **Step 8: Commit, push y petición de cambios**

```bash
git add sw.js index.html tests/app.spec.js prueba-google .github/workflows/publicar.yml
git commit -m "Prueba temporal de inicio de sesión con Google y el service worker no toca api/ ni prueba-google/"
git push -u origin claude/cool-pascal-hp4vnb
```
Juan fusiona en `main`. Hecho cuando `https://lapalabradehoy.org/prueba-google/` abre.

- [ ] **Step 9: Juan prueba en su iPhone (con guía en el chat).** (1) En Safari: pruebas A y B. (2) Instala la página desde Safari con Compartir → «Añadir a pantalla de inicio», ábrela desde el icono y repite A y B. (3) Si puede, lo mismo en un Android. Apunta lo que ve en cada caso.

- [ ] **Step 10: Anota el resultado** en el diseño (sección 10, bajo la tabla de fases): qué prueba funcionó en la app instalada de iPhone y la decisión: Google con la forma que funcionó, o llaves de acceso si ninguna funciona dentro de la app instalada. Commit: `git commit -m "Resultado de la prueba de Google en iPhone" -- docs/superpowers/specs/2026-12-12-comunidad-design.md`.

- [ ] **Step 11: Retira la prueba.** Borra `prueba-google/` y quítala del `cp`. En Google, quita la URI de redirección de prueba (el ID de cliente se conserva para la Fase 1). `nueva-version.py`, pruebas, commit «Retirar la prueba de Google», push. Juan fusiona.

---

### Task 2: Aviso de mudanza en la app

**Files:**
- Create: `js/mudanza.js`
- Modify: `index.html` (bloque `#mudanza` al principio de `.wrap`, `<script>` de `js/mudanza.js` antes de `js/app.js`), `css/app.css`, `js/app.js` (llamada y aviso de instalar), `sw.js` (`'mudanza'` en `PRECACHE`), `js/uso.js` (contar en la dirección nueva)
- Test: `tests/app.spec.js` (describe nuevo «Mudanza»)

**Interfaces:**
- Produce: `esDireccionAntigua(): boolean` es `true` si `location.hostname === 'juan3318.github.io'`, o si `localStorage['pl-mudanza-prueba'] === '1'` (solo para las pruebas, igual que `pl-uso-prueba`). `mostrarMudanza(): void` quita `hidden` a `#mudanza` cuando `esDireccionAntigua()`.
- Consume: el IIFE del aviso de instalar de `js/app.js`, que sale sin mostrar nada cuando `esDireccionAntigua()`.

- [ ] **Step 1: Boceto del aviso.** Añádelo al lienzo de bocetos (https://claude.ai/artifact/VZGKr9dpi5LVB52rXfaWxV, fila nueva «Mudanza»): la portada actual con el aviso arriba, en claro y en noche, y con «Cómo instalarla» desplegado. Texto propuesto (el que apruebe Juan es el definitivo):
  - Título: «La Palabra de hoy se ha mudado»
  - «Desde ahora está en lapalabradehoy.org. Esta dirección ya no se actualiza.»
  - Botón-enlace: «Abrir la nueva dirección» → `https://lapalabradehoy.org/` (`target="_blank" rel="noopener"`)
  - Desplegable «Cómo instalarla»: «En iPhone: ábrela en Safari, toca Compartir y luego «Añadir a pantalla de inicio».» / «En Android: ábrela en Chrome y toca «Instalar».»
  - «Lo que tienes guardado aquí no pasa solo a la nueva. Si quieres conservarlo, haz antes una copia en «Calendario y más» → «Lo tuyo, a salvo».»
  - «Después puedes borrar esta app de tu pantalla de inicio.»
  - Sin botón de cerrar: el aviso es fijo.
  Hecho cuando Juan aprueba el boceto.

- [ ] **Step 2: Escribe las pruebas que deben fallar** (describe «Mudanza»):
```js
test('en la dirección antigua, la portada avisa de la mudanza y no invita a instalar la antigua', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pl-mudanza-prueba', '1'));
  const errores = await abrir(page);
  await expect(page.locator('#mudanza')).toBeVisible();
  await expect(page.locator('#mudanza h2')).toHaveText('La Palabra de hoy se ha mudado');
  await expect(page.locator('#mudanza a.btn')).toHaveAttribute('href', 'https://lapalabradehoy.org/');
  await expect(page.locator('#install')).toBeHidden();
  expect(errores).toEqual([]);
});
test('en la dirección nueva (y en local) no hay aviso de mudanza', async ({ page }) => {
  await abrir(page);
  await expect(page.locator('#mudanza')).toBeHidden();
});
test('el aviso de mudanza pasa axe de día y de noche', async ({ page }) => { /* como «sin fallos graves de accesibilidad», con pl-mudanza-prueba = '1' */ });
test('el recuento de uso cuenta en lapalabradehoy.org y ya no en github.io', () => {
  const uso = fs.readFileSync(path.join(RAIZ, 'js', 'uso.js'), 'utf8');
  expect(uso).toContain("location.hostname === 'lapalabradehoy.org'");
  expect(uso).not.toContain('juan3318.github.io');
});
```

- [ ] **Step 3: Ejecútalas y comprueba que fallan**

Run: `npx playwright test -g "Mudanza|recuento de uso cuenta" --trace off`
Expected: FAIL (`#mudanza` no existe; `uso.js` aún nombra github.io).

- [ ] **Step 4: Implementa.** Marcado `<section id="mudanza" class="mudanza hidden" aria-labelledby="mudanzaT">` con `<h2 id="mudanzaT">`, el texto aprobado, el enlace con clase `btn primary` y un `<details>` para «Cómo instalarla». `js/mudanza.js` con `esDireccionAntigua` y `mostrarMudanza`. En `js/app.js`, `mostrarMudanza()` antes del IIFE de instalar, y ese IIFE sale si `esDireccionAntigua()`. Estilos en `css/app.css` con las variables de color existentes (`--soft`, `--lit`, `--ink`) para que el modo noche funcione solo. Sin la franja lateral de `.banner`: fondo `--card`, borde `--line`, radio 16 px. En `js/uso.js`, el nombre de la dirección pasa a `'lapalabradehoy.org'`. Añade `'mudanza'` al `PRECACHE` de `sw.js`.

- [ ] **Step 5: Ejecuta todas las pruebas y comprueba que pasan**

Run: `python3 scripts/nueva-version.py && npx playwright test --trace off`
Expected: todas PASS.

- [ ] **Step 6: Capturas para Juan.** `node scripts/capturas-revision.js <scratchpad>/caps-mudanza` con `pl-mudanza-prueba` activado (añádelo temporalmente al `addInitScript` o con un parámetro). Revisa claro, noche, 360 px y letra al máximo, y envía a Juan la portada clara y la de noche.

- [ ] **Step 7: Commit y push**

```bash
git add js/mudanza.js js/app.js js/uso.js index.html css/app.css sw.js tests/app.spec.js
git commit -m "Aviso de mudanza a lapalabradehoy.org en la dirección antigua, y el recuento de uso pasa a la nueva"
git push origin claude/cool-pascal-hp4vnb
```

---

### Task 3: Última publicación en GitHub Pages (Juan, con guía)

**Files:** ninguno.

- [ ] **Step 1: Juan fusiona en `main`** la petición de cambios con la Tarea 2.
- [ ] **Step 2: Comprueba que la publicación sale en verde.** Run: `gh api "repos/juan3318/la-palabra/actions/runs?per_page=1" --jq '.workflow_runs[0] | {conclusion, head_sha}'` y los trabajos con `.../runs/<id>/jobs`. Expected: `pruebas`, `preparar`, `publicar` y `publicar-cloudflare` en `success`.
- [ ] **Step 3: Comprobación en móviles (Juan).** En `https://juan3318.github.io/La-palabra/`, abierta en el navegador y como app instalada, sale el aviso. Al tocar «Abrir la nueva dirección» desde la app instalada en iPhone, se abre Safari en `lapalabradehoy.org`. En `https://lapalabradehoy.org` no sale el aviso. Si algo falla, se corrige y se repite la Tarea 3 **antes** de la Tarea 4: después ya no se puede cambiar la antigua.

---

### Task 4: Dejar de publicar en GitHub Pages y documentar el traslado

**Files:**
- Modify: `.github/workflows/publicar.yml`, `README.md`
- Delete: `.nojekyll`
- Create: `docs/plan-traslado.md`

- [ ] **Step 1: Escribe la prueba que debe fallar** (describe «App instalable»):
```js
test('solo se publica en Cloudflare: el flujo no tiene trabajos de GitHub Pages', () => {
  const yml = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'publicar.yml'), 'utf8');
  expect(yml).not.toMatch(/deploy-pages|upload-pages-artifact|configure-pages/);
  expect(yml).toContain('cloudflare/wrangler-action');
});
```
Run: `npx playwright test -g "solo se publica en Cloudflare" --trace off`. Expected: FAIL.

- [ ] **Step 2: Edita `publicar.yml`.** Quita los trabajos `preparar` y `publicar`, los permisos `pages: write` e `id-token: write` (queda `contents: read`) y `.nojekyll` del `cp`. Renombra el grupo de `concurrency` a `publicar`. Actualiza el comentario de cabecera: un solo sitio. Borra `.nojekyll`. **No** se desactiva GitHub Pages en Settings del repositorio: la última publicación tiene que seguir sirviendo el aviso a quien abra la antigua.

- [ ] **Step 3: Ejecuta todas las pruebas.** Run: `npx playwright test --trace off`. Expected: todas PASS. Este paso no cambia la app: no hace falta `nueva-version.py`.

- [ ] **Step 4: README.** «Dónde se publica»: una sola dirección, `https://lapalabradehoy.org` (Cloudflare), y una nota: «La dirección antigua (juan3318.github.io/La-palabra) quedó congelada el <fecha> con un aviso de mudanza; no se publica más en ella.» Cambia «Publicarla (GitHub Pages, gratis)» por «Publicarla (Cloudflare)», con los secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` y `wrangler.jsonc`. En «Mis eventos», «GitHub, que sirve la web» pasa a «Cloudflare, que sirve la web». En «Publicar cambios», el porqué del `?v=N` habla del navegador en general, no de GitHub Pages. Quita de la tabla de ficheros la fila de `.nojekyll`.

- [ ] **Step 5: `docs/plan-traslado.md`.** Una página: qué se decidió (la antigua se congela con aviso, no se mantiene, no se pasan datos y está hablado con los usuarios), el orden seguido (Tareas 2 a 4) con fechas, cómo deshacerlo (volver a añadir los trabajos de GitHub Pages desde el historial) y los cabos pendientes: renovación automática del dominio, verificación en dos pasos en Cloudflare y Google, segundo administrador de las cuentas, y pedir a GitHub que borre las cachés del historial reescrito (pendiente del bloque 8 de `docs/plan-actuacion.md`).

- [ ] **Step 6: Commit, push y fusión**

```bash
git add .github/workflows/publicar.yml README.md docs/plan-traslado.md tests/app.spec.js
git rm .nojekyll
git commit -m "Publicar solo en lapalabradehoy.org: fuera GitHub Pages; plan del traslado"
git push origin claude/cool-pascal-hp4vnb
```
Juan fusiona en `main`. Comprueba con `gh api` que la ejecución sale en verde, con solo `pruebas` y `publicar-cloudflare`, y que `juan3318.github.io/La-palabra/` sigue mostrando el aviso.

### Task 5: Hacer privado el repositorio, sin coste (Juan, con guía)

Decisión de Juan (13 dic 2026): el repositorio pasa a privado para que no se vean el código del servidor, los planes de `docs/` ni el historial. Con el plan gratuito de GitHub no cuesta nada: los repositorios privados son gratis y los 2.000 minutos mensuales de GitHub Actions sobran (cada publicación tarda unos 4–5 minutos). Cloudflare y `lapalabradehoy.org` no cambian. Lo que se sirve en el navegador (HTML, CSS, JS y los PDF) sigue siendo visible para quien abre la web; eso no se puede evitar en una app web.

**Cuidado: al hacerlo privado con el plan gratuito, GitHub retira la web de GitHub Pages**, así que la dirección antigua deja de mostrar el aviso de mudanza (quien la tenga instalada verá la copia guardada en su móvil mientras dure, y los enlaces de eventos antiguos darán error). Por eso va después de la Tarea 4, y con una de estas dos opciones:

- **Opción A (recomendada, la más sencilla): esperar.** Se hace cuando el recuento de visitas de GoatCounter muestre que casi nadie entra ya por `juan3318.github.io` (por ejemplo, dos semanas seguidas sin visitas).
- **Opción B (si se quiere privado cuanto antes):** renombrar este repositorio (por ejemplo, `la-palabra-app`) y hacerlo privado; crear un repositorio público nuevo llamado `La-palabra` que contenga solo la página del aviso, publicada con GitHub Pages. Así la dirección antigua sigue mostrando el aviso. También es gratis, pero requiere más pasos y actualizar el acceso de las sesiones de trabajo al nuevo nombre.

- [ ] **Step 1:** Comprobar en GoatCounter las visitas a la dirección antigua y elegir la opción.
- [ ] **Step 2 (Juan):** en GitHub, repositorio → Settings → General → «Danger Zone» → «Change repository visibility» → «Make private». Confirmar escribiendo el nombre del repositorio.
- [ ] **Step 3:** Comprobar que la publicación en Cloudflare sigue en verde en el siguiente cambio y que `lapalabradehoy.org` funciona.
- [ ] **Step 4:** Anotarlo en `docs/plan-traslado.md` y en el README (la sección que dice que el repositorio es público).
