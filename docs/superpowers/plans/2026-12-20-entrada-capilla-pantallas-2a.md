# Nueva entrada de La capilla, parte 2a: tarjetas, números y adiós a «Para ti»

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que cada tarjeta lleve su número, que las puertas 🙏 Peticiones y 🙌 Gracias sumen lo suyo, que lo nuevo se vea en negrita dentro de la tarjeta y que «Para ti» desaparezca, sin tocar todavía la lámpara, la foto, las frases ni «Un rato por todos» (dependen de la prueba con la familia).

**Architecture:** La app usa los datos que ya da el servidor publicado en la parte 1 (`GET /api/capilla`, `nuevas`/`nueva` en cada tarjeta de `GET /api/peticiones`, `vista_en` en el detalle, `POST /api/peticiones/:id/vista`, `POST /api/capilla/vista`). En el servidor solo se retiran las rutas de «Para ti» y cambian dos destinos de aviso. La entrada actual conserva su cabecera y sus botones; cambian sus puertas y se añaden dos líneas.

**Tech Stack:** JS clásico en `js/` (ámbito global compartido), Cloudflare Worker + D1, Playwright + axe, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-entrada-capilla-design.md` (apartados 2, 3, 4, 6, 7 y 8).

## Global Constraints

- Calma: nunca se señala lo que falta ni quién falta; sin «0 velas» ni «no hay novedades».
- Números rojos como mucho «9+», con texto para el lector («Peticiones, 3 novedades»).
- Botones de al menos 44 px; WCAG 2.2 AA en claro y noche; 360 px y letra al máximo.
- Iconos de las puertas y botones: 🙏 para peticiones y 🙌 para gracias (`aria-hidden`).
- Mirar no marca nada: solo abrir una tarjeta (`POST /api/peticiones/:id/vista`) o la entrada con «te tiene presente» visible (`POST /api/capilla/vista`).
- Cada versión publicada lleva su `?v=N` (`python3 scripts/nueva-version.py`).
- Si un cambio rompe una prueba, se arregla el cambio; solo se reescriben las pruebas de lo que el diseño retira («Para ti»), y eso se anota en el registro.

## Review Focus

1. **Sin conexión o con error del servidor** la entrada sigue sirviendo: cabecera y botones al momento, puertas sin número; nada roto ni «undefined».
2. **La lista no salta bajo el dedo**: al abrir una tarjeta con aviso y volver, sigue en su sitio aunque ya no tenga número; al salir de la lista y volver a entrar, se reordena.
3. **Un aviso antiguo con destino `para-ti`** (ya enviado a los móviles) abre la entrada, no una pantalla que ya no existe.
4. **El número de la barra baja** al abrir la tarjeta o la entrada, sin esperar a recargar la app.
5. **«Nueva» y los números nunca aparecen en lo que es mío por algo que hice yo** (lo garantiza el servidor; la app no suma nada por su cuenta).

---

### Task 1: Servidor: adiós a «Para ti»

**Files:**
- Modify: `worker/index.js`, `worker/avisos.js`, `worker/para-ti.js` (se queda solo con `presente`, que sigue en uso)
- Modify/Delete: `tests/worker/para-ti.test.js`, `tests/worker/avisos*.test.js` (lo que esperaba `'para-ti'`)

**Interfaces:**
- Produces: ya no existen `GET /api/para-ti`, `POST /api/para-ti/visto` ni `POST /api/peticiones/:id/visto` (responden 404 como cualquier ruta desconocida). `avisarPresente` y el aviso de «Mientras descansabas» llevan `destino: 'capilla'`.

- [ ] **Step 1:** En las pruebas del servidor, cambiar lo que esperaba `destino: 'para-ti'` por `'capilla'` y añadir `it('las rutas de «Para ti» ya no existen')`: las tres rutas devuelven 404 con un miembro.
- [ ] **Step 2:** `npx vitest run` → falla esa prueba y las de destino.
- [ ] **Step 3:** Quitar las tres rutas de `RUTAS` y sus funciones (`paraTi`, `visto` de para-ti.js y `visto` de peticiones.js); cambiar los dos destinos. Borrar las pruebas que solo probaban lo retirado.
- [ ] **Step 4:** `npx vitest run` → en verde.
- [ ] **Step 5:** Commit «Servidor: retirar «Para ti»».

### Task 2: La entrada: puertas con número, velas de hoy y «te tiene presente»

**Files:**
- Modify: `js/capilla-peticiones.js` (portada, `pintarNumeroCapilla`, pantalla `para-ti` fuera), `js/capilla-avisos.js` (`irAlAviso`), `css/app.css`
- Test: `tests/app.spec.js` (bloque «La capilla · entrada»)

**Interfaces:**
- Consumes: `GET /api/capilla` → `{ velas_hoy, presentes:{nombres,mas}, acompanar, numeros:{peticiones:{familia,mias},gracias:{familia,mias},presentes}, rato }`.
- Produces: `capTotales(numeros) -> { peticiones, gracias, barra }` (peticiones = familia+mias; barra = peticiones+gracias+presentes); `capNumero(n)` como ahora; `capIr('peticiones', { pest, filtro })` acepta `filtro` ausente (lo decide la Tarea 3).

- [ ] **Step 1: Pruebas** (servidor falso con `GET /api/capilla`):
  - `entrada: dos puertas 🙏 Peticiones y 🙌 Gracias, sin «Para ti»`.
  - `entrada: con avisos las puertas van antes de «Pedir oración» y llevan su número` (peticiones {familia:2,mias:1} → «3», etiqueta «Peticiones, 3 novedades»; gracias 0 → sin número); sin avisos van después de los botones.
  - `entrada: «Hoy la familia ha encendido 4 velas»` con `velas_hoy: 4`; con 1 → «1 vela»; con 0 no aparece.
  - `entrada: te tiene presente` con `{nombres:['Luis'],mas:0}` → «Luis te tiene presente en su oración»; `['Luis','Ana']` → «Luis y Ana te tienen presente en su oración»; `['Luis','Ana','Eva'],mas:2` → «Luis, Ana, Eva y 2 personas más te tienen presente en su oración»; al mostrarse se envía `POST /api/capilla/vista` una vez; tocarla abre la pantalla «… te tiene presente» de siempre.
  - `entrada: sin conexión` (`GET /api/capilla` aborta) → cabecera y botones, puertas sin número, sin bloques nuevos, sin errores en consola.
  - `barra: el número suma las dos puertas y los presentes` (3 + 1 + 2 → «6»), y tras `POST /api/capilla/vista` se vuelve a pedir y baja.
  - `aviso con destino para-ti o capilla abre la entrada`.
- [ ] **Step 2:** Correr esas pruebas → fallan.
- [ ] **Step 3:** Implementar. Orden de la entrada: cabecera, aviso, [velas de hoy], [puertas con avisos], [te tiene presente], botones «Pedir oración»/«Dar gracias» (con 🙏/🙌), [puertas sin avisos], enlaces. Los bloques del servidor se pintan al llegar los datos; mientras, las puertas van abajo sin número. Subtítulos: Peticiones «Lo que pide la familia y lo tuyo»; Gracias «Lo que agradece la familia». `pintarNumeroCapilla` usa `GET /api/capilla`. `irAlAviso`: `para-ti` y `capilla` → entrada. Se retiran la pantalla `para-ti` y sus funciones (`capFraseAviso`, `capLineaAviso`, `CAP_ICO_AVISO` si quedan sin uso).
- [ ] **Step 4:** Reescribir o borrar las pruebas de app que probaban «Para ti» (anotar en el registro cuáles). Toda la suite de Playwright en verde.
- [ ] **Step 5:** Commit «La capilla: puertas con número y «te tiene presente» en la entrada».

### Task 3: Las listas y la tarjeta: número, «Nueva», orden y lo nuevo en negrita

**Files:**
- Modify: `js/capilla-peticiones.js` (`CAP_PANTALLAS.peticiones`, `capTarjeta`, `CAP_PANTALLAS.detalle`, `capMiPeticion`), `js/capilla-novedades.js`, `css/app.css`
- Test: `tests/app.spec.js` (bloque «La capilla · tarjetas»)

**Interfaces:**
- Consumes: cada tarjeta de `GET /api/peticiones` trae `nuevas` (número) y `nueva` (bool); el detalle trae `vista_en` y las fechas `quienes[].cuando`, `novedades[].creada_en`, `reacciones[].cuando`.
- Produces: `capAvisoDe(p) -> number` (1 si `nueva`, si no `nuevas`).

- [ ] **Step 1: Pruebas:**
  - `lista: cada puerta abre su lista` (Peticiones → título «Peticiones», sin pestañas; Gracias → «Gracias»).
  - `lista: los filtros llevan su número y se abre el que tiene avisos` (avisos solo en «Mías» → se abre «Mías»; en los dos → «De la familia»).
  - `lista: tarjeta con número o «Nueva»` (número rojo con «3 novedades» para el lector; «Nueva» como etiqueta).
  - `lista: las de avisos primero y el orden se queda al volver` (orden inicial [sin, con] → [con, sin]; abrir «con» y volver con el servidor ya sin avisos → sigue primero; salir a la entrada y volver → orden por fecha).
  - `detalle: abrir marca vista y baja el número de la barra` (`POST /api/peticiones/7/vista` una vez; luego se vuelve a pedir `GET /api/capilla`).
  - `detalle: lo posterior a vista_en va en negrita con «Nuevo» y arriba` (en las velas de quién, novedades y reacciones; lo anterior, normal).
  - axe sin fallos en claro y noche en la lista con números y en el detalle con «Nuevo».
- [ ] **Step 2:** Correr → fallan.
- [ ] **Step 3:** Implementar. El orden se guarda en `capNav.datos.orden` (lista de ids) al pintar la lista por primera vez y se reutiliza mientras no se salga de la lista; las ids nuevas van al final. El detalle llama a `POST /api/peticiones/:id/vista` al cargar (sustituye la llamada a `/visto`) y después `pintarNumeroCapilla()`. «Nuevo» es una etiqueta de texto, no solo color.
- [ ] **Step 4:** Toda la suite de Playwright y Vitest en verde; capturas de revisión (`scripts/capturas-revision.js`) de entrada, lista y detalle en claro, noche, 360 px y letra al máximo, revisadas.
- [ ] **Step 5:** `python3 scripts/nueva-version.py`; commit «La capilla: números por tarjeta y lo nuevo en negrita».

## Cierre de la parte 2a

- [ ] `npx vitest run` y `pkill -f "http.server 8765"; npx playwright test --trace off --reporter=line` en verde.
- [ ] Revisión independiente de toda la rama con la lista de Review Focus.
- [ ] Una petición de cambios solo con esta parte.

## Queda para después de la prueba con la familia (parte 2b y 3)

Lámpara, foto o fondo dibujado, frases del día y despedida, sello, «Acompaña ahora», «Un rato por todos», cierres nuevos, «Llama quieta» y la revisión UX con `revisar-app`.
