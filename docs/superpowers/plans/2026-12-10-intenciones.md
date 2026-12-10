# Mis intenciones y mejoras de «Orar»: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lista propia de intenciones con «Dar gracias», «lo de hoy» diario con lo de ayer, noche que suma y Rosario ofrecido con reparto y peticiones fijas.

**Architecture:** Lógica pura en un archivo nuevo `js/intenciones.js` (datos, reparto, peticiones); pantallas en `js/intenciones-ui.js` (hoja «Mis intenciones», animación de gratitud) y cambios acotados en `js/orar.js` y `js/rosario.js`. Sin servidor: todo en `localStorage`.

**Tech Stack:** JavaScript sin librerías, PWA, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-intenciones-design.md` (y `docs/mejoras-oracion.md` para los textos de las 20 peticiones).

## Global Constraints

- Versión: v36 en `?v=` de `index.html` y en `VERSION` de `sw.js`; los js nuevos, en la lista de `sw.js` (lo comprueba una prueba).
- `pl-rezo` conserva su forma `[{n, m}]`; solo se añade `g` opcional. Las pruebas existentes de copia que esperan `[{ n, m }]` deben seguir pasando.
- Noche: `getHours() >= 22 || < 4`.
- Agradecidas: se borran al leer la lista si `g` tiene más de 30 días.
- Textos de las peticiones: literales de `docs/mejoras-oracion.md`, rótulo «Por los que rezamos este Rosario».
- Botones de 44 px como mínimo; `aria-pressed`/`aria-checked` en las opciones; `prefers-reduced-motion` respetado.
- Nada de datos personales en el repositorio; contador de uso solo con nombre de acción.

## Review Focus

- **Intenciones repetidas** (mismo nombre y motivo, con otras mayúsculas o acentos): no se duplican al añadir.
- **Datos guardados rotos** (`pl-rezo` que no es lista, elementos sin `n`): se leen como lista sin esas entradas, sin romper la oración ni el Rosario.
- **Reparto que apunta a intenciones borradas o a misterios fuera de 0..4**: se ignora esa entrada y se reparte de nuevo.
- **Cambio de día con la app abierta** (oras a las 23:50 y vuelves a las 0:10): los temas se vacían al abrir la oración siguiente, no a mitad de una.
- **Un solo «Dar gracias» pulsado dos veces seguidas**: una sola entrada agradecida y una sola animación.

---

### Task 1: Datos y reparto (`js/intenciones.js`)

**Files:** Create `js/intenciones.js`; Modify `index.html` (script tras `orar.js`), `sw.js`; Test `tests/app.spec.js` (describe «Intenciones: datos»).

**Interfaces — Produces:**
- `claveIntencion(i) -> string`, `misIntenciones() -> [{n,m,g?}]` (normaliza, quita rotas y agradecidas de más de 30 días y guarda si cambió), `guardarIntenciones(l)`, `anadirIntencion(n, m) -> boolean` (false si repetida), `agradecerIntencion(clave) -> boolean`, `quitarIntencion(clave)`, `pidoPor()`, `doyGracias()`.
- `temasDeHoy() -> string[]` (vacía `pl-orar-temas` si `pl-orar-temas-dia` no es hoy), `marcarTemasHoy(temas)`.
- `loDeAyer(hoyISO) -> [{k, det}]` (última entrada de `pl-orar` entre hoy-7 y hoy-1, sin `gracias`).
- `PETICIONES_ROSARIO = {gozosos:[5], luminosos:[5], dolorosos:[5], gloriosos:[5]}`.
- `itemsRosario(modo, elegidas) -> [{clave, texto}]` (temas de hoy `t:<k>` + pidoPor, filtrado por modo).
- `repartoRosario(items, guardado) -> string[][5]` (claves por misterio, sin repetir; algoritmo de la spec).

- [ ] **Step 1:** Pruebas en página con `page.evaluate`: `anadirIntencion('Luis','')` dos veces → 1 elemento; `'luís '` también repetido. `pl-rezo` = `'no'` → `misIntenciones()` = `[]`. Agradecida con `g` de hace 31 días desaparece; de hace 29 se queda. `repartoRosario` con 2 → `[[a],[b],[],[],[]]`; con 7 → tamaños `[2,2,1,1,1]`; con reparto guardado `{b:4}` → b en el 5.º; con `{x:9, borrada:1}` → se ignora. `temasDeHoy()` con día de ayer → `[]`. `loDeAyer` ignora lo de hace 8 días y el tema `gracias`.
- [ ] **Step 2:** `npx playwright test -g "Intenciones: datos" --trace off` → falla (funciones no definidas).
- [ ] **Step 3:** Implementar. Reparto: primero las claves del guardado válidas; las demás, en orden, al misterio con menos (empate: el primero); con 5 o menos y sin guardado, una por misterio.
- [ ] **Step 4:** La misma orden pasa; `npm test` entero pasa.
- [ ] **Step 5:** Commit «Intenciones: datos, reparto del Rosario y peticiones».

### Task 2: La noche suma (`js/orar.js`)

- [ ] **Step 1:** Prueba «por la noche, «Cerrar el día» y también los minutos» (hora fija 22:30): botón «Cerrar el día» y tres botones «Orar N minutos»; tras marcar el día como cerrado siguen los tres. A las 21:30 no sale «Cerrar el día». Ajustar la prueba existente de la línea ~567 a las 22:00.
- [ ] **Step 2:** Falla. **Step 3:** `esNoche` a las 22; en `pintarOrarHome`, la rama de noche (cerrado o no) añade debajo la fila de 2/5/10 («O un rato de oración con la Palabra:»). **Step 4:** Pasa todo. **Step 5:** Commit.

### Task 3: Hoja «Mis intenciones» y animación de gratitud

**Files:** Create `js/intenciones-ui.js`; Modify `index.html` (dialog `#intenciones`, script), `js/orar.js` (fila en el bloque), `css/app.css`, `sw.js`, `js/base.js` (host de avisos), `js/uso.js` (acciones `intencion-nueva`, `intencion-gracias`).
**Produces:** `abrirIntenciones()`, `filaIntenciones() -> HTMLElement`, `animarGracias(el: HTMLElement)`.

- [ ] **Step 1:** Pruebas: la fila dice «Mis intenciones» y «Pides por 1 · Das gracias por 0»; añadir «Ana» con motivo; repetida muestra «Ya la tienes en la lista.»; «Dar gracias» la pasa a «Doy gracias por» con clase de brillo y texto «Gracias, Señor»; con `reducedMotion: 'reduce'` no hay `.chispa`; quitar la borra; la fila de la portada se actualiza al cerrar.
- [ ] **Step 2:** Falla. **Step 3:** Implementar con los estilos del boceto (dorado `#f3c46b`/`#b8862f`). **Step 4:** Pasa todo. **Step 5:** Commit.

### Task 4: Lo de hoy, lo de ayer y «Rezo por»

**Files:** Modify `js/orar.js` (paso `temas`, `noche`, `rezoPor`, `marcarOrado`), `css/app.css`.

- [ ] **Step 1:** Pruebas: con temas de ayer guardados, al orar hoy los temas salen sin marcar y aparecen dos filas «Ayer pusiste en sus manos»; «Sigue» marca Salud con su texto; «Dar gracias» marca «Dar gracias» con el texto «la operación de mi madre» y anima; «Cambiar» lo deshace; volver a orar el mismo día conserva lo marcado; en «Cerrar el día», «Dar gracias» en lo de esta mañana; en «Rezo por» no salen las agradecidas y añadir rápido usa `anadirIntencion`. Ajustar la prueba de la línea ~527 si cambia el orden.
- [ ] **Step 2:** Falla. **Step 3:** Implementar. **Step 4:** Pasa todo. **Step 5:** Commit.

### Task 5: Rosario «Ofrecido por…»

**Files:** Modify `js/rosario.js` (`ofrecimientos`, paso `r-inicio`, misterios), `css/app.css`, `js/copia.js` (ajustes `pl-rosario-ofrece`, `pl-rosario-elegidas`, `pl-rosario-reparto`).

- [ ] **Step 1:** Pruebas: con 2 intenciones, al empezar salen las tres opciones con «Todas mis intenciones» marcada; misterio 1 «Lo ofreces por Luis», misterio 3 muestra «Por los que rezamos este Rosario» y la petición de ese misterio; «Por los que rezamos» → los cinco con petición y se recuerda al volver a abrir; «Elegir algunas» con una casilla → solo esa; en el plegable, mover Luis al misterio 5 se recuerda; sin intenciones no aparece «Ofrecido por…» y hay peticiones en los cinco. Ajustar la prueba del Rosario existente (~577).
- [ ] **Step 2:** Falla. **Step 3:** Implementar. **Step 4:** Pasa todo. **Step 5:** Commit.

### Task 6: Cierre

- [ ] v36 (`index.html`, `sw.js`), README (apartados «Mis intenciones» y Rosario), `docs/plan-actuacion.md` (bloque 9 hecho), capturas a 390 px de las pantallas nuevas en claro y oscuro, `npm test` entero, revisión independiente final centrada en el Review Focus. Commit y push a la rama.
