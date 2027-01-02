# Rosario viviente: las pantallas (parte 2 de 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que la familia pueda convocar, unirse y rezar un Rosario viviente desde La capilla, con las pantallas del boceto, sobre el servidor ya publicado (#47).

**Architecture:** Un script nuevo, `js/capilla-rosario.js`, con las pantallas del Rosario (`CAP_PANTALLAS.rosario`, `.misterio`, `.ros-cambiar`), cargado después de `capilla-entrada.js`. Convocar reutiliza la pantalla de pedir oración (`CAP_PANTALLAS.pedir`) con un tercer paso. El servidor solo gana una ruta pequeña para calcular la hora de cierre antes de convocar, para no duplicar en el móvil el cálculo de las horas de día.

**Tech Stack:** Scripts clásicos (`js/`, ámbito global, el orden de carga importa), CSS en `css/app.css`, pruebas Playwright + axe (`tests/app.spec.js`), vitest para la ruta nueva.

**Spec:** `docs/superpowers/specs/2026-12-22-rosario-viviente-requisitos.md` (RU-01 a RU-09 y RNF-01). Boceto aprobado: https://claude.ai/artifact/9tEhTY4jE7rYjjCjHBMgkU. RU-10 es la parte 3.

## Global Constraints

- Reglas de La capilla (CLAUDE.md): acoger antes de pedir, sosiego, nunca se señala lo que falta ni quién falta, siempre verdad, cierres que tranquilizan.
- **A quien no convoca nunca se le dice cuántos faltan**: solo se dibujan las cuentas rezadas; ningún texto con «faltan» o «quedan» salvo en la vista de quien convoca (RU-03, RU-06).
- Todo lo que llega del servidor se pinta con `textContent` (`capEl({ texto })`), nunca como HTML.
- Botones de 44 px o más; WCAG 2.2 AA en claro y en noche; 360 px y letra al máximo; con «Reducir movimiento», nada vuela ni brilla (solo cambia de estado).
- Lo visual se dice también con palabras para el lector de pantalla (RNF-01): la corona y el Rosario que crece llevan su texto («Se han rezado 3 misterios», «4 intenciones»).
- Textos fijos del spec, literales: «Me uno», «Cuando puedas», «Rezado», «Rezan contigo: …», «Rezas el 1.º misterio junto con Ana», «Este misterio ya lo ha rezado Ana; puedes rezarlo igualmente o elegir otro», «¿Quieres rezar otro misterio?», «Tu misterio está rezado. Ana ya sabe que la acompañas.» (sin nombre: «Quien lo pidió ya sabe que le acompañas.»), «Pedir ayuda para terminarlo», «Rosario de la familia», «Lo inició Ana», «Todas en manos de María», «Tienes un misterio en La capilla», «Con 20 misterios suele venir bien más tiempo», «Un Rosario (5 misterios)», «El Rosario completo (20 misterios)», «Un día», «Tres días», «Una semana», «Elegir fecha».
- Orden de los 20 misterios: gozosos (1–5), luminosos (6–10), dolorosos (11–15), gloriosos (16–20); con 5, el número n es el n.º de la serie elegida. Imagen: `img/misterios/NN.png` con ese mismo número global.
- Cada versión publicada sube `?v=N` con `scripts/nueva-version.py`; los scripts nuevos van en la lista `PRECACHE` de `sw.js`. Las 20 imágenes (unos 2 MB) no se guardan de antemano: se cargan al rezar.
- Si un cambio rompe una prueba, se arregla el cambio, no la prueba. Excepción ya decidida: la prueba de la invitación que exige «Pronto, también un Rosario entre todos» se cambia a la nueva frase, porque el Rosario ya existe.

## Review Focus

1. **Convocante sin nombre**: en la invitación, en «Lo inició…», en «Rezas … junto con…», en el cierre de tu misterio y en la vista de la petición, debe salir «Alguien de la familia» o «Quien lo pidió», nunca su nombre. (Prueba en las Tareas 2 y 3.)
2. **Quien no convoca no puede contar lo que falta**: ni texto ni dibujo de cuentas sin rezar; el número de cuentas dibujadas es `rezados.length`. (Prueba en la Tarea 2.)
3. **Sin conexión o error a mitad de rezar**: si «Rezado» falla, el misterio no se da por rezado, las cuentas siguen encendidas y aparece «No se ha podido guardar. Inténtalo de nuevo.» con el botón. (Prueba en la Tarea 3.)
4. **Rosario cerrado o retirado abierto desde un aviso antiguo**: cerrado → se ve lo rezado y nada para tocar; retirado (404) → «Este Rosario ya no está en La capilla.» (Prueba en la Tarea 2.)
5. **Doble toque en «Me uno», «Rezado» o «Pedir ayuda»**: una sola llamada; el botón se desactiva mientras espera. (Prueba en las Tareas 2, 3 y 5.)

---

### Task 1: Hora de cierre prevista (servidor) y destino de los avisos

**Files:**
- Modify: `worker/rosarios.js`, `worker/index.js`, `js/capilla-avisos.js`, `sw.js`
- Test: `tests/worker/rosarios.test.js`, `tests/app.spec.js`

**Interfaces:**
- Produces:
  - `GET /api/rosarios/plazo?horas=24|72|168` o `?fecha=AAAA-MM-DD` → `200 { cierre: ISO }`; plazo no válido → `400 plazo`. Solo para miembros.
  - El destino de aviso `rosario:<id>` abre `capIr('rosario', { id })` (en `AVISO_DESTINO` de `capilla-avisos.js` y `DESTINOS` de `sw.js`).

- [ ] **Step 1: Write the failing tests.**
  - vitest `la hora de cierre prevista coincide con la de convocar`: `GET /api/rosarios/plazo?horas=24` devuelve el mismo `cierre` (±60 s) que `cierre_en` de un Rosario convocado justo después con `{ horas: 24 }`; `?horas=48` → 400 `plazo`; sin sesión → 401.
  - Playwright `un aviso rosario:7 abre el Rosario`: con el servidor falso, abrir `/?aviso=rosario:7` como miembro pide `GET /api/rosarios/7`.
- [ ] **Step 2: Run and see them fail.** `npx vitest run tests/worker/rosarios.test.js` y `npx playwright test -g "aviso rosario" --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement.** La ruta usa `plazoDe` de `rosario-tiempo.js` con `new Date()`. El destino se añade a las dos expresiones regulares (`rosario:\d{1,9}`).
- [ ] **Step 4: Run and see them pass.** Expected: PASS.
- [ ] **Step 5: Commit** `Rosario viviente: hora de cierre prevista y avisos que abren el Rosario`.

---

### Task 2: Ver el Rosario y unirse

**Files:**
- Create: `js/capilla-rosario.js`, `img/misterios/01.png` … `20.png` (copiadas de `docs/superpowers/specs/img/misterios/`), `img/rosario-maria.png` (de `docs/superpowers/specs/img/rosario-maria-centro.png`)
- Modify: `index.html` (script tras `capilla-entrada.js`), `sw.js` (PRECACHE), `css/app.css`, `js/capilla-peticiones.js` (enlace desde la petición)
- Test: `tests/app.spec.js`

**Interfaces:**
- Consumes: `GET /api/rosarios/:id` (Vista: `{ id, peticion_id, autor, mio, misterios, serie, cierre_en, abierto, completo, rezados, unidos:{nombres,mas}, unido, mis:[{numero,rezado,con,ya_rezado_por}], intenciones:[{texto,autor,mia}], convoca? }`), `POST /api/rosarios/:id/unirse`.
- Produces:
  - `CAP_PANTALLAS.rosario = d => nodos` con `d.id`.
  - `rosMisterio(serie, numero) -> { global, titulo, cita, ref, idea }` (global 1–20 para la imagen), a partir de `MISTERIOS` de `rosario.js`.
  - `rosCorona(intenciones) -> HTMLElement`: corona de rosas, una por intención, María en el centro, «Todas en manos de María»; `aria-label` «N intenciones».
  - `rosCuentas(rezados, completo) -> HTMLElement`: solo las cuentas rezadas; la cruz si `completo`; texto para el lector «Se han rezado N misterios» (o «Aún no se ha rezado ningún misterio» sin dibujo).
  - `rosCierreTxt(cierre_en) -> string`: «Termina el jueves a las 12:00» (hoy/mañana: «Termina hoy a las 21:00», «Termina mañana a las 12:00»).
  - En el detalle de una petición con `rosario_id`: botón «📿 Rosario de la familia ›» que abre `capIr('rosario', { id })`.

- [ ] **Step 1: Write the failing tests** (servidor falso con `GET /api/rosarios/7`):
  - `invitación: la intención de quien convoca como titular y «Me uno»`: con `unido:false`, se ve «Por mi madre, que la operan el jueves», «Lo pide Ana», «Rezan contigo: Ana», el botón «Me uno», y `rosCierreTxt`; no se ve la corona.
  - `unirse: un toque y se ve mi misterio`: pulsar «Me uno» dos veces seguidas manda un solo `POST /api/rosarios/7/unirse`; después se ve «Tu misterio: Tercer misterio doloroso · La coronación de espinas» y «Cuando puedas», con botón «Rezar mi misterio».
  - `segunda vuelta`: con `mis:[{numero:1,con:['Ana']}]` se ve «Rezas el 1.º misterio junto con Ana».
  - `unido: corona de rosas y Rosario que crece`: con 3 intenciones y `rezados:[1,4]`, hay 3 rosas, «Todas en manos de María», 2 cuentas dibujadas y el texto «Se han rezado 2 misterios»; en toda la pantalla no aparece /faltan|quedan/i.
  - `sin nombre`: con `autor:null`, se ve «Lo inició alguien de la familia» y la invitación dice «Lo pide alguien de la familia»; no aparece ningún nombre de quien convoca.
  - `cerrado`: con `abierto:false` y `rezados:[1,2,3]` se ve «Entre todos habéis rezado 3 misterios» y no hay «Me uno» ni «Rezar mi misterio»; con `completo:true`, «¡Rosario completo!» y la cruz.
  - `retirado`: `GET /api/rosarios/7` → 404 → «Este Rosario ya no está en La capilla.» con «Volver a la capilla».
  - `sin conexión`: la ruta corta → «Sin conexión. Lo verás al volver a tener red.» con «Reintentar».
  - `desde la petición`: un detalle con `rosario_id:7` muestra «📿 Rosario de la familia ›» y lo abre.
  - axe sin fallos en claro y en noche en la invitación y en la vista unida.
- [ ] **Step 2: Run and see them fail.** `npx playwright test -g "Rosario viviente" --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement** con las piezas del boceto (corona y cuentas en SVG en línea, dorado sobre el fondo de La capilla; animación de encendido solo sin «Reducir movimiento»). Ordinales del 1.º al 20.º con `ORDINAL` de `rosario.js` para 1–5 y «6.º»…«20.º» para el resto.
- [ ] **Step 4: Run and see them pass**, y la batería entera: `pkill -f "http.server 8765"; npx playwright test --trace off --reporter=line --workers=4`. Expected: PASS.
- [ ] **Step 5: Commit** `Rosario viviente: ver el Rosario y unirse`.

---

### Task 3: Rezar mi misterio

**Files:**
- Modify: `js/capilla-rosario.js`, `css/app.css`
- Test: `tests/app.spec.js`

**Interfaces:**
- Consumes: Task 2 (`rosMisterio`), `CUENTA_NOMBRE`, `CUENTA_TEXTO` de `rosario.js`; `POST /api/rosarios/:id/rezado {numero}`, `POST /api/rosarios/:id/otro`.
- Produces: `CAP_PANTALLAS.misterio = d => nodos` con `d.id`, `d.numero`, `d.vista` (la Vista ya cargada, para no pedirla otra vez).

- [ ] **Step 1: Write the failing tests:**
  - `la escena del misterio`: se ve la imagen `img/misterios/13.png` con su `alt` (el título del misterio), la frase del Evangelio y su cita, y las intenciones alrededor (la corona pequeña).
  - `las cuentas se iluminan al tocarlas`: 12 botones (Padrenuestro, Avemaría 1 de 10 … 10 de 10, Gloria); cada uno al tocarlo queda `aria-pressed="true"`; «Ver el texto» de cada oración se abre y se cierra (`aria-expanded`).
  - `al terminar se guarda y tranquiliza`: con las 12 tocadas aparece «Rezado»; pulsarlo dos veces manda un solo `POST …/rezado {numero:13}`; luego se ve «Tu misterio está rezado. Ana ya sabe que la acompañas.» y «¿Quieres rezar otro misterio?».
  - `sin nombre`: el cierre dice «Tu misterio está rezado. Quien lo pidió ya sabe que le acompañas.»
  - `otro misterio`: «Sí, otro» → `POST …/otro` → abre el nuevo misterio; si responde 409 `ninguno`, se ve «Ya están todos los misterios repartidos. Gracias por tu oración.» y no se vuelve a ofrecer.
  - `ya rezado por otra persona`: con `ya_rezado_por:'Carlos'` se ve «Este misterio ya lo ha rezado Carlos; puedes rezarlo igualmente o elegir otro».
  - `si falla al guardar`: `…/rezado` responde 500 o corta → las cuentas siguen encendidas, «No se ha podido guardar. Inténtalo de nuevo.» y el botón «Rezado» vuelve a estar activo.
  - `con «Reducir movimiento»`: la cuenta que se engarza no tiene animación (`animation-name: none`).
  - axe en claro y noche.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.** La pantalla pide la wakeLock como el Rosario personal y la suelta al salir. Al guardar, la cuenta brilla, sube y se engarza (CSS, 900 ms).
- [ ] **Step 4: Run and see them pass** (batería entera). Expected: PASS.
- [ ] **Step 5: Commit** `Rosario viviente: rezar mi misterio`.

---

### Task 4: Mi intención y cambiar de misterio

**Files:**
- Modify: `js/capilla-rosario.js`
- Test: `tests/app.spec.js`

**Interfaces:**
- Consumes: `PUT`/`DELETE /api/rosarios/:id/intencion`, `POST /api/rosarios/:id/misterio {de, numero}`.
- Produces: `CAP_PANTALLAS['ros-cambiar'] = d => nodos` (lista de los N misterios por su nombre; al elegir uno se intenta el cambio).

- [ ] **Step 1: Write the failing tests:**
  - `al unirse se ofrece la intención sin obligar`: tras «Me uno» se ve «¿Quieres añadir tu intención?» con «Añadir mi intención» y «Ahora no»; «Ahora no» la cierra.
  - `añadir con o sin nombre, cambiar y retirar`: escribir y elegir «Sin mi nombre» manda `PUT …/intencion {texto, anonima:true}`; la corona suma una rosa; «Cambiar mi intención» y «Retirar mi intención» (con confirmación «Se borrará para todos») funcionan.
  - `más de 280 caracteres`: el contador y el botón desactivado, como en pedir oración.
  - `quien convoca no la ve`: con `mio:true` no hay «Añadir mi intención» (cambia su texto en la petición).
  - `cambiar de misterio`: «Elegir otro misterio» abre la lista; elegir el 5.º manda `{ de: 3, numero: 5 }`; con 400 `ocupado` se ve «Ese misterio ya lo reza otra persona. Elige otro.» sin salir de la lista.
  - `cerrado`: sin botones de intención ni de cambiar.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run and see them pass** (batería entera). Expected: PASS.
- [ ] **Step 5: Commit** `Rosario viviente: mi intención y cambiar de misterio`.

---

### Task 5: Convocar y lo que ve quien convoca

**Files:**
- Modify: `js/capilla-compartir.js` (paso 3 de pedir), `js/capilla-entrada.js` (entrada a convocar), `js/capilla-rosario.js`
- Test: `tests/app.spec.js`

**Interfaces:**
- Consumes: `GET /api/rosarios/plazo`, `POST /api/rosarios`, `POST …/ayuda`, `POST …/alargar`, `POST /api/peticiones/:id/gracias` (flujo de dar gracias ya existente).
- Produces: `capIr('pedir', { estado: 'pide', rosario: true })` — los pasos 1 y 2 de siempre (intención, quién lo ve, con o sin nombre) y un paso 3 «Paso 3 de 3».

- [ ] **Step 1: Write the failing tests:**
  - `se convoca desde la entrada`: en la entrada de La capilla hay «📿 Rezar un Rosario juntos» bajo «Deja aquí lo que traes»; abre pedir oración con «Paso 1 de 3».
  - `tamaño propuesto por los invitados`: con «Toda la familia» y 12 personas viene marcado «El Rosario completo (20 misterios)» y se ve «Con 20 misterios suele venir bien más tiempo»; con 3 personas elegidas, «Un Rosario (5 misterios)» con la serie del día marcada (la de `misteriosDeHoy()`), que se puede cambiar.
  - `plazo y hora real`: viene marcado «Un día» y se ve la frase de `rosCierreTxt` con el `cierre` de `GET /api/rosarios/plazo?horas=24`; al elegir «Una semana» se pide `?horas=168`; «Elegir fecha» abre un campo de fecha de mañana a 30 días. En pantalla no aparece la palabra «horas».
  - `enviar`: manda `POST /api/rosarios { texto, para, anonima, misterios, serie, plazo }` y abre el Rosario recién creado (`capIr('rosario', { id })`); 429 `muchos-rosarios` → «Ya tienes dos Rosarios abiertos. Cuando se cierre uno, podrás convocar otro.»
  - `quien convoca ve cuántos quedan`: con `convoca:{quedan:3, puede_ayuda:true, puede_alargar:true}` se ve «Quedan 3 misterios por rezar», «Pedir ayuda para terminarlo» y «Alargar el plazo»; doble toque en ayuda → una sola llamada; luego «Has pedido ayuda. Mañana podrás volver a pedirla.»; con `puede_alargar:false` no hay «Alargar el plazo».
  - `cerrado, quien convoca`: con `abierto:false` y la petición aún sin gracias, se ve «🙌 Dar gracias» que abre el dar gracias de esa petición.
  - axe en claro y noche en el paso 3.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement.** Propuesta de tamaño: 5 si son menos de 10 personas, 20 si son 10 o más (con «Toda la familia», el número de `/api/familia` + 1).
- [ ] **Step 4: Run and see them pass** (batería entera). Expected: PASS.
- [ ] **Step 5: Commit** `Rosario viviente: convocar y lo que ve quien convoca`.

---

### Task 6: Hoy, la invitación a La capilla y publicar

**Files:**
- Modify: `js/orar.js` o `js/rosario.js` (línea en Hoy), `js/capilla.js` (invitación), `tests/app.spec.js`, todas las `?v=` (`scripts/nueva-version.py`)
- Test: `tests/app.spec.js`

**Interfaces:**
- Consumes: `GET /api/rosarios` (`[{ id, peticion_id, abierto, misterio_pendiente }]`).

- [ ] **Step 1: Write the failing tests:**
  - `Hoy recuerda con discreción mi misterio`: como miembro con un `misterio_pendiente:true`, la portada muestra «📿 Tienes un misterio en La capilla ›», que abre ese Rosario; sin pendientes, o sin ser miembro, no aparece y no se llama a `/api/rosarios` si no es miembro; sin red, no aparece y nada se rompe.
  - `la invitación ya no dice «Pronto»`: el texto de quien aún no ha entrado dice «…una vela por quien lo está pasando mal, un rato rezando por todos y un Rosario entre todos.» (la prueba de «Pronto» se cambia a esta frase: el Rosario ya existe) y no nombra las novenas.
- [ ] **Step 2: Run and see them fail.** Expected: FAIL.
- [ ] **Step 3: Implement**, y `python3 scripts/nueva-version.py`.
- [ ] **Step 4: Run and see them pass** (batería entera). Expected: PASS.
- [ ] **Step 5: Commit** `Rosario viviente: aviso discreto en Hoy y la invitación sin «Pronto»`.

---

## Al terminar

- `npx vitest run` y la batería de Playwright enteras en verde.
- Capturas con `node scripts/capturas-revision.js` (añadiendo las pantallas del Rosario) en claro, noche, 360 px y letra al máximo, y revisión UX de cierre con `revisar-app`.
- Revisión independiente de toda la rama, con la lista de Review Focus.
- Petición de cambios para Juan.
