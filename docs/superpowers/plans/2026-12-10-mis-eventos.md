# Mis eventos: plan de implementación (bloques 4 y 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada persona crea, edita, borra, comparte y recibe sus propias fechas (5 tipos, sin año), guardadas solo en su móvil, y estas salen en la portada, los avisos y el calendario como las de la familia.

**Architecture:**
- **Datos y enlaces:** `js/eventos.js` guarda los eventos personales en `pl-eventos`, los une con los de `data/familia/` (que siguen hasta el bloque 6, convertidos al mismo formato y sin repetir), responde «qué hay este día o este mes» y codifica o lee los enlaces.
- **Pantallas:** `js/eventos-ui.js` dibuja las tres hojas nuevas: lista, formulario y recepción.
- **Lo que ya existe:** `recuerdos.js` y `mas.js` pasan a leer la lista unificada y a dibujar una tarjeta por tipo con los iconos nuevos.

**Tech Stack:** JavaScript sin framework (PWA), `<dialog class="sheet">`, Playwright (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-09-mis-eventos-design.md` (bocetos: https://claude.ai/artifact/4NSkNn7c8NUDF2kRtpqDep)

## Global Constraints

- **Tipos y textos:** `'cumple' | 'santo' | 'aniv' | 'boda' | 'otra'`, con los nombres «Cumpleaños», «Santo», «Aniversario de fallecimiento», «Aniversario de boda» y «Otra celebración».
- **Iconos** de trazo fino en SVG en línea, copiados del tablero «Iconos» del lienzo: globos (cumpleaños), aureola (santo), cruz con luz (aniversario), anillos (boda), estrella (otra).
- **Sin año en ningún sitio.** Desaparecen «Hace N años» y «de AAAA». El aniversario dice «Nos dejó un 5 de enero».
- **Formato del evento:** `{id: string, tipo, nombre: string(1–40), fecha: 'MM-DD' | movil: 'trinidad', santo?: string(≤60, solo tipo santo), ella?: boolean (solo tipo aniv), texto?: string(≤260)}`.
- **Claves en el móvil:** `pl-eventos` (la lista) y `pl-mi-nombre` (el nombre de quien comparte). Las dos entran en la copia de seguridad.
- **Enlace:** `<origen><ruta>?e=<t>#e=<t>`, donde `t` es base64url de `{"d": de, "e": [[tipo, nombre, fecha|"trinidad", santo|"", ella?1:0, texto|""], …]}`. Al leer, primero lo de «#» y, si no llega, lo de «?». Al abrirlo, la dirección se limpia con `history.replaceState`.
- **Portapapeles:** `LAPALABRA:` + `t`.
- **Avisos:** 7 días antes para `aniv`; 2 días antes para los demás tipos.
- **Versión** `v35` en `sw.js` y en todas las marcas `?v=` de `index.html`; `eventos.js` y `eventos-ui.js` también en la lista del service worker.
- **Sin datos personales nuevos en el repositorio.** Las pruebas usan nombres inventados.

## Review Focus

1. Un enlace manipulado o truncado (base64 roto, JSON sin forma, tipos desconocidos, nombres de 5.000 caracteres) se ignora sin errores y sin guardar nada. Lo cubre la prueba `enlace roto` (Task 2).
2. Un evento recibido que ya está, aunque cambien mayúsculas o tildes («ana» frente a «Ana»), no se duplica. Lo cubre la prueba `recibir sin duplicar` (Task 5).
3. Un evento del 29 de febrero en un año no bisiesto no rompe los avisos ni el calendario. Se trata como el 28. Lo cubre la prueba `29 de febrero` (Task 2).
4. Borrar el último evento personal deja la portada y el calendario sin restos. Lo cubre la prueba `crear, editar y borrar` (Task 4).
5. Una copia de seguridad antigua sin `pl-eventos` se recupera igual; una con eventos se une sin repetir. Lo cubre la prueba `copia con eventos` (Task 2).

---

### Task 1: Iconos y tarjetas por tipo, sin año

**Files:**
- Modify: `js/recuerdos.js` (bloques de tarjeta y avisos), `js/mas.js` (`avatarEvento`, marcas del calendario), `css/app.css`
- Test: `tests/app.spec.js` (describe «Recuerdos de la familia», «Onomásticas…», «Calendario completo…»)

**Interfaces:**
- Produces:
  - `iconoEvento(tipo, px = 24): SVGElement`, en `recuerdos.js`.
  - Clases CSS `ev-ico` (círculo con el icono) y `cal-marca-<tipo>` (marca pequeña en la casilla del calendario).

- [ ] **Step 1: Ajusta las pruebas existentes.**
  - Aniversario:
    - `rc.locator('.rc-fecha')` = «Nos dejó un 5 de enero», sin ningún «Hace».
    - El WhatsApp contiene «Hoy recordamos a la abuela Carmen, que nos dejó un 5 de enero».
    - `rc.locator('svg.ev-cruz')` cuenta 1 y no hay `.vela`.
  - Calendario: `.cal-day.rc .cal-marca-aniv` cuenta 2.
  - Cumpleaños: `cu.locator('svg.ev-globos')` cuenta 1 y no hay `.cu-tarta`.
  - Santo: `svg.ev-aureola` cuenta 1.
  - La prueba de concordancia («el abuelo Tomás al año») pasa a comprobar solo la oración y `deN`/`aN`, porque `haceAnios` desaparece.
- [ ] **Step 2:** Ejecuta `npx playwright test -g "Recuerdos|Onomásticas|Calendario completo"`. Esperado: FAIL.
- [ ] **Step 3: Implementa.**
  - `iconoEvento` con los cinco SVG del tablero; clases `ev-ico ev-<nombre>`, donde nombre es globos, aureola, cruz, anillos o estrella.
  - Las tarjetas usan `iconoEvento(tipo, 56)` en lugar de `.vela`, `.cu-tarta` y `.on-aureola`.
  - Se quitan `aniosDe`, `haceAnios` y `anio` de los textos.
  - `avatarEvento` y las marcas del calendario usan los iconos nuevos.
- [ ] **Step 4:** Ejecuta las mismas pruebas y después `npm test`. Esperado: PASS.
- [ ] **Step 5:** Haz commit con el mensaje «Iconos nuevos por tipo y sin año en los eventos».

### Task 2: Datos de los eventos, unión con la familia, enlaces y copia

**Files:**
- Create: `js/eventos.js`, que se carga después de `recuerdos.js` en `index.html` y va en la lista de `sw.js`
- Modify: `js/recuerdos.js` (`recuerdoDe`, `cumplesDe`, `onomasticasDe` y `proximosAvisos` pasan a leer de `eventosDe`/`todosLosEventos`), `js/mas.js` (`renderCal`, `renderDiaCal`, `renderEventosMes`), `js/pantalla.js:87-89,141`, `js/copia.js`
- Test: `tests/app.spec.js` (nuevo describe «Mis eventos: datos»)

**Interfaces:**
- Consumes: `iconoEvento` (Task 1); `fechaOnom`, `guardado` y `guardar` (existentes).
- Produces, en `js/eventos.js`:
  - `misEventos(): Evento[]` lee `pl-eventos`; `guardarMisEventos(lista: Evento[]): void`.
  - `claveEvento(e): string`, de la forma `tipo|nombre en minúsculas sin tildes ni espacios dobles|fecha o movil`.
  - `normalizarEvento(x): Evento | null` valida tipos y longitudes según Global Constraints; si algo no encaja, devuelve null.
  - `anadirEventos(nuevos: Evento[]): {anadidos: number, repetidos: number}` no duplica según `claveEvento`.
  - `todosLosEventos(): Evento[]` reúne los personales y los de `recuerdos.*` convertidos (`lista` → aniv, `cumple` → cumple con `dedicatoria` como texto, `onom` → santo, y difunto → aniv), sin repetir.
  - `fechaEvento(e, anio: number): 'MM-DD'`, donde el 02-29 pasa a 02-28 en los años no bisiestos.
  - `eventosDe(iso): Evento[]` y `eventosDelMes(anio, mes): Array<Evento & {d: number}>`.
  - `codificarEventos(de: string, evs: Evento[]): string` devuelve `t`; `enlaceEventos(de, evs): string` devuelve la URL completa; `leerEventosDe(texto: string): {de: string, eventos: Evento[]} | null` acepta `t` suelto o `LAPALABRA:t`.
  - `eventosDelEnlace(): {de, eventos} | null` lee `location.hash` y después `location.search`.
- `copia.js`: `pl-eventos` y `pl-mi-nombre` entran en la copia.
  - `pl-eventos` se valida con `normalizarEvento`.
  - `pl-eventos` se une con `anadirEventos`.
  - `pl-mi-nombre` se trata como los ajustes.

- [ ] **Step 1: Pruebas nuevas.** Cada una se ejecuta con `page.evaluate` sobre la app abierta.
  - `codificar y leer ida y vuelta`: `leerEventosDe(codificarEventos('Juan', [ev]))` es `{de: 'Juan', eventos: [ev sin id]}` y el resultado de `codificarEventos` cumple `/^[A-Za-z0-9_-]+$/`.
  - `enlace roto`: `leerEventosDe('###')`, `leerEventosDe(btoa('{"x":1}'))` y un enlace con un nombre de 5.000 caracteres devuelven `null` o `{eventos: []}`, y `pageerror` queda vacío.
  - `29 de febrero`: `fechaEvento({fecha: '02-29'}, 2027) === '02-28'` y `fechaEvento({fecha: '02-29'}, 2028) === '02-29'`.
  - `un evento personal sale en portada y calendario`: con `pl-eventos = [{id: 'a', tipo: 'boda', nombre: 'Pedro y Lucía', fecha: '12-02'}]` el día 2 de diciembre, `#familia` contiene «Pedro y Lucía» y `svg.ev-anillos`, y el calendario de diciembre tiene `.cal-marca-boda` en el día 2.
  - `copia con eventos`: guardar una copia y recuperarla en otro contexto donde ya hay un evento igual con otras mayúsculas deja un solo evento. Una copia sin `pl-eventos` se recupera sin error.
- [ ] **Step 2:** Ejecuta `npx playwright test -g "Mis eventos: datos"`. Esperado: FAIL.
- [ ] **Step 3: Implementa `js/eventos.js` y repunta los consumidores.**
  - base64url con `TextEncoder`, como en la prueba de enlaces del bloque 2.
  - Las tarjetas de `boda` y `otra`:
    - boda: «Hoy celebran su boda», nombre, `texto` o «Que el Señor siga bendiciendo vuestro amor.», y WhatsApp «¡Feliz aniversario de boda, {nombre}! {texto}».
    - otra: «Hoy celebramos», nombre, `texto` o «Damos gracias a Dios por este día.», y WhatsApp «Hoy celebramos: {nombre}. {texto}».
- [ ] **Step 4:** Ejecuta `npm test`. Esperado: todo PASS.
- [ ] **Step 5:** Haz commit con el mensaje «Mis eventos: datos, unión con la familia, enlaces y copia».

### Task 3: Hoja «Añadir o editar evento»

**Files:**
- Create: `js/eventos-ui.js`, que va después de `mas.js` en `index.html` y en la lista de `sw.js`
- Modify: `index.html` (`<dialog class="sheet" id="evento">`), `js/mas.js` (botones en «Este mes» y en la ficha del día), `css/app.css`
- Test: `tests/app.spec.js` (describe «Mis eventos: pantallas»)

**Interfaces:**
- Consumes: `misEventos`, `guardarMisEventos`, `normalizarEvento`, `claveEvento`, `iconoEvento` y `repintarDia`.
- Produces: `abrirFormEvento(ev?: Evento, fecha?: 'MM-DD'): void`. Sin `ev` crea un evento nuevo; con `ev` lo edita y muestra «Compartir» y «Borrar».

- [ ] **Step 1: Prueba `crear un cumpleaños desde el calendario`.**
  - `#moreBtn` → «Añadir un evento» → elige el tipo «Cumpleaños» → nombre «Marta» → día 4, mes «Diciembre» → «Guardar».
  - `pl-eventos` tiene un elemento con `{tipo: 'cumple', nombre: 'Marta', fecha: '12-04'}`.
  - `#calEventos` contiene «Cumpleaños de Marta».
  - La vista previa mostraba «Hoy es el cumpleaños de» y «Marta» antes de guardar.
  - Al elegir «Santo» aparece «¿Qué santo?»; al elegir «Aniversario de fallecimiento» aparece «Ella» / «Él».
  - Un nombre vacío no guarda nada y el foco vuelve al campo.
- [ ] **Step 2:** Ejecuta la prueba. Esperado: FAIL.
- [ ] **Step 3: Implementa el formulario** según el boceto «2 · Añadir evento».
  - Los tipos se eligen con botones `aria-pressed`, con su icono.
  - Etiquetas: «¿De quién?» (cumple, santo), «¿A quién recordamos?» (aniv), «¿Quiénes?» (boda), «¿Qué se celebra?» (otra).
  - Día y mes en `select`.
  - «Texto para felicitar» o «Unas palabras (opcional)».
  - La vista previa se dibuja con la misma tarjeta de la portada.
  - Nota bajo «Guardar»: «Se guarda solo en este móvil. Después podrás compartirlo.».
  - «Añadir un evento este día» en la ficha del día llama a `abrirFormEvento(undefined, 'MM-DD')`.
- [ ] **Step 4:** Ejecuta la prueba y después `npm test`, que incluye axe. Esperado: PASS.
- [ ] **Step 5:** Haz commit con el mensaje «Mis eventos: añadir y editar».

### Task 4: Hoja «Mis eventos», editar, borrar y compartir

**Files:**
- Modify: `js/eventos-ui.js`, `index.html` (`<dialog class="sheet" id="eventos">`), `js/mas.js` («Mis eventos · N ›» junto a «Este mes»), `css/app.css`
- Test: `tests/app.spec.js`

**Interfaces:**
- Consumes: `abrirFormEvento`, `enlaceEventos`, `misEventos` y `guardarMisEventos`.
- Produces: `abrirMisEventos(): void`; `compartirEventos(evs: Evento[]): void`. Este último pide el nombre si falta `pl-mi-nombre`, con el texto «¿Cómo te llamas? Saldrá en el mensaje: "Juan te comparte…"», y abre `https://wa.me/?text=` con «{de} te comparte {N} fecha(s) de la familia para La Palabra de hoy: {enlace}».

- [ ] **Step 1: Prueba `crear, editar y borrar`.**
  - Con dos eventos guardados, «Mis eventos · 2 ›» abre la lista, ordenada por mes y día.
  - Tocar un evento abre el formulario; cambiar el nombre y «Guardar» lo actualiza.
  - «Borrar» pide confirmación y lo quita.
  - Al borrar el último, la lista muestra un mensaje vacío con «Añadir un evento», `#familia` ya no tiene la tarjeta y el calendario no tiene la marca.
- [ ] **Step 2: Prueba `compartir varios`.**
  - Con `pl-mi-nombre = '"Juan"'`, «Compartir varios» → marcar 2 → «Compartir 2 por WhatsApp».
  - Intercepta `window.open`, o el `href` del enlace, y comprueba que el texto contiene «Juan te comparte 2 fechas» y un enlace con `?e=` y `#e=` que, leído con `leerEventosDe`, da los 2 eventos.
- [ ] **Step 3:** Ejecuta las dos pruebas. Esperado: FAIL.
- [ ] **Step 4: Implementa** según el boceto «3 · Mis eventos».
  - El modo de marcar lleva casillas reales (`input type=checkbox`).
  - El botón inferior cuenta los marcados y se desactiva con 0.
- [ ] **Step 5:** Ejecuta las pruebas y después `npm test`. Esperado: PASS.
- [ ] **Step 6:** Haz commit con el mensaje «Mis eventos: lista, borrar y compartir».

### Task 5: Recibir eventos

**Files:**
- Modify: `js/eventos-ui.js`, `index.html` (`<dialog class="sheet" id="recibir">`), `js/app.js` (al arrancar, si `eventosDelEnlace()` devuelve algo, abre la recepción), `js/mas.js` (botón «Añadir los eventos recibidos» bajo «Añadir un evento»), `css/app.css`
- Test: `tests/app.spec.js`

**Interfaces:**
- Consumes: `eventosDelEnlace`, `leerEventosDe`, `anadirEventos`, `claveEvento` y `misEventos`.
- Produces:
  - `abrirRecepcion(datos: {de, eventos}, modo: 'app' | 'navegador'): void`.
  - `recibirDelPortapapeles(): Promise<void>`. Si falla o no hay nada, avisa con «No hay eventos copiados. Abre otra vez el enlace y toca "Copiar y abrir La Palabra".».

- [ ] **Step 1: Prueba `recibir dentro de la app`.**
  - `page.goto('/?e=<t>#e=<t>')` con 3 eventos, 1 de ellos ya guardado con otras mayúsculas, y `matchMedia('(display-mode: standalone)')` simulado como verdadero.
  - Aparece «Juan te comparte 3 fechas».
  - La fecha repetida sale como «ya lo tienes», sin marcar y desactivada.
  - El botón dice «Añadir 2»; al pulsarlo, `pl-eventos` tiene 3 y la URL ya no lleva `e=`.
- [ ] **Step 2: Prueba `recibir en el navegador`.**
  - Sin modo instalado, la misma URL muestra los «Dos pasos» y «Copiar y abrir La Palabra».
  - Con `context.grantPermissions(['clipboard-read', 'clipboard-write'])`, al pulsarlo el portapapeles contiene `LAPALABRA:` seguido de `t`, con solo los marcados.
  - Después, en una página nueva, «Más» → «Añadir los eventos recibidos» muestra la lista y añade.
- [ ] **Step 3: Prueba `recibir sin duplicar`.** Recibir el mismo enlace dos veces deja el mismo número de eventos y la segunda vez el botón dice «Ya tienes todas».
- [ ] **Step 4:** Ejecuta las tres pruebas. Esperado: FAIL.
- [ ] **Step 5: Implementa** según los bocetos «4» y «5».
  - En el navegador, «Copiar y abrir La Palabra» copia el texto y muestra «Copiado. Ahora abre La Palabra desde la pantalla de inicio.». Una web no puede abrir la app instalada.
  - Incluye el enlace «¿Aún no tienes la app? Cómo instalarla», que muestra el aviso de instalación existente.
- [ ] **Step 6:** Ejecuta `npm test`. Esperado: todo PASS.
- [ ] **Step 7:** Haz commit con el mensaje «Mis eventos: recibir por enlace y portapapeles».

### Task 6: Versión, documentación y comprobación visual

**Files:**
- Modify: `sw.js` y `index.html` (v35), `README.md` (sección «Mis eventos»: cómo se añaden, comparten y reciben; qué datos salen del móvil), `docs/plan-actuacion.md` (bloques 4 y 5 hechos)

- [ ] **Step 1:** Sube la versión a v35 y ejecuta `npx playwright test -g "números de versión"`. Esperado: PASS.
- [ ] **Step 2:** Captura en 390×844, modo claro y modo noche: el formulario de cada tipo, la lista, el modo «Compartir varios», las dos recepciones y una tarjeta de cada tipo en la portada. Revisa contraste, solapes y que todos los botones midan al menos 44 px.
- [ ] **Step 3:** Ejecuta `npm test`. Esperado: todo PASS. Haz commit con el mensaje «Versión v35: Mis eventos».
