# Rosario viviente, parte 1 (servidor): plan de programación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el servidor de La capilla sepa convocar un Rosario viviente, repartir los misterios, recoger las intenciones, apuntar lo rezado, cerrarlo y avisar, siguiendo RU-01 a RU-09.

**Architecture:** Un Rosario viviente **cuelga de una petición** (`peticion_id`, con borrado en cascada). Así reutiliza sin repetirla la lógica delicada que ya existe: quién puede verlo (`VISIBLE`), «sin mi nombre», destinatarios, retirada y baja. Rezar tu misterio enciende una vela normal en esa petición. El cálculo de plazos «la noche no cuenta» vive en un módulo puro aparte, con sus propias pruebas. Los nombres e imágenes de los misterios son cosa de la pantalla (parte 2): el servidor solo maneja números (1 a 5, o 1 a 20).

**Tech Stack:** Cloudflare Worker + D1 (SQLite), pruebas con vitest y `@cloudflare/vitest-pool-workers` (`tests/worker/`).

**Spec:** `docs/superpowers/specs/2026-12-22-rosario-viviente-requisitos.md` (y el boceto aprobado, https://claude.ai/artifact/9tEhTY4jE7rYjjCjHBMgkU).

**Fuera de este plan:** las pantallas (parte 2) y RU-10, el Rosario personal ofrecido por la familia (parte 3). El servidor de esta parte se puede publicar solo, igual que se hizo con la #37, porque la app actual no lo usa. **No se publica nada entre el 24 y el 26 de diciembre.**

## Global Constraints

- Siempre verdad; nunca se señala lo que falta ni quién falta. A los invitados nunca se les da el número de misterios que quedan. Solo quien convoca recibe `quedan`.
- **Los avisos nunca llevan el texto de la petición ni de las intenciones** (regla de toda La capilla: la pantalla de bloqueo la ve cualquiera).
- «Sin mi nombre»: si la petición es `anonima`, ni el nombre del convocante ni nada que lo delate sale hacia otro móvil (lista de unidos, «junto con», intenciones, avisos). En su lugar: «Alguien de la familia».
- Intenciones: cifradas con `cifrar(env, texto, atado)`, como mucho 280 caracteres (`textoValido`), atadas a `rosario:<id>:intencion:<usuario_id>`.
- Tamaños: solo 5 o 20 misterios. Series para 5: `gozosos`, `luminosos`, `dolorosos`, `gloriosos`. Con 20, `serie` es `null` y el orden es gozosos 1-5, luminosos 6-10, dolorosos 11-15, gloriosos 16-20.
- Plazos: `{ horas: 24 | 72 | 168 }` de tiempo de día, o `{ fecha: 'AAAA-MM-DD' }` (cierre ese día a las 22:00 de Madrid; de mañana a dentro de 30 días). El tiempo solo corre de 8:00 a 22:00 de Madrid.
- Como mucho **2 Rosarios abiertos** a la vez por convocante.
- Pedir ayuda: como mucho **una vez al día** (día de Madrid). Alargar: **una vez**, antes del cierre.
- Aviso de uniones a quien convoca: como mucho **uno cada 3 horas**.
- Textos exactos de los avisos (sin texto de la petición, ver regla de arriba):
  - invitación: `${quien} te invita a rezar un Rosario 📿` (a toda la familia: `${quien} invita a rezar un Rosario 📿`);
  - uniones: `1 persona se ha unido a tu Rosario 📿` / `${n} personas se han unido a tu Rosario 📿`;
  - ayuda: `${quien} pide ayuda para terminar el Rosario. ¿Rezas un misterio más? 📿`;
  - cierre: `Entre todos habéis rezado ${n} misterios 📿` / `¡Rosario completo! Entre todos habéis rezado los ${N} misterios 📿`;
  - `quien` = nombre del autor, o `Alguien de la familia` si es anónima.
- Todas las rutas: `soloMiembro`; si no se puede ver la petición, **404** `no-existe` (no revelar que existe).
- Destino de los avisos: `rosario:<id>`.
- Si un cambio rompe una prueba existente, se arregla el cambio, no la prueba.

## Review Focus

1. **Convocante anónimo que se delata**: en la lista «Rezan contigo», en «Rezas el 1.º misterio junto con…», en la intención de quien convoca y en los avisos debe salir «Alguien de la familia», nunca su nombre. (Pruebas en las Tareas 3, 4 y 6.)
2. **Dos personas que se unen a la vez** no deben recibir el mismo misterio libre: la asignación es una sola orden SQL. (Prueba en la Tarea 3.)
3. **Cambio de hora (último domingo de marzo y de octubre)**: el plazo de día no debe ganar ni perder una hora. (Prueba en la Tarea 1.)
4. **Acciones con el Rosario cerrado** (rezar, cambiar misterio, intención, ayuda, alargar) devuelven 400 `cerrado` y no cambian nada. (Pruebas en las Tareas 4, 5 y 6.)
5. **Retirar la petición o darse de baja** borra el Rosario, sus misterios y las intenciones de esa persona, sin dejar filas sueltas. (Prueba en la Tarea 2.)

---

## Ficheros

- Crear `worker/rosario-tiempo.js`: cálculo de plazos con la noche excluida (puro, sin base de datos).
- Crear `migrations/0011_rosarios.sql`: tablas `rosarios`, `rosario_unidos` y `rosario_misterios`.
- Crear `worker/rosarios.js`: rutas y reglas del Rosario viviente.
- Modificar `worker/peticiones.js`: sacar de `publicar` una función reutilizable `crearPeticion`; añadir `rosario_id` a la ficha; cerrar el Rosario al dar gracias.
- Modificar `worker/avisos.js`: los cuatro avisos del Rosario.
- Modificar `worker/topes.js`: tope `rosario: 60`.
- Modificar `worker/index.js`: rutas y tarea horaria.
- Crear `tests/worker/rosario-tiempo.test.js` y `tests/worker/rosarios.test.js`.

Comando de pruebas del servidor completo: `npx vitest run` (esperado: todas en verde, unas 167 más las nuevas).

---

### Task 1: El tiempo de día

**Files:**
- Create: `worker/rosario-tiempo.js`
- Test: `tests/worker/rosario-tiempo.test.js`

**Interfaces:**
- Produces:
  - `sumarHorasDeDia(desde: Date, horas: number) -> Date`: avanza `horas` contando solo de 8:00 a 22:00 de Madrid. Si `desde` cae de noche, empieza a contar a las 8:00 siguientes.
  - `horasDeDiaEntre(desde: Date, hasta: Date) -> number`: horas de día entre dos instantes.
  - `cierreDeFecha(dia: 'AAAA-MM-DD') -> Date`: ese día a las 22:00 de Madrid.
  - `plazoDe(plazo, ahora: Date) -> { cierre: Date, libera: Date } | null`: con `{horas}` o `{fecha}`; `libera` = la mitad del tiempo de día. Devuelve null si el plazo no vale.

- [ ] **Step 1: Write the failing tests** (las horas son de Madrid; usa un ayudante `madrid('2027-01-11T10:00')` que construya el instante con el desfase de Madrid de ese día):
  - `sumarHorasDeDia(lun 10:00, 24)` → `mar 20:00` (12 h el lunes y 12 el martes).
  - `sumarHorasDeDia(lun 23:00, 24)` → `mié 18:00` (empieza el martes a las 8:00: 14 h, más 10 el miércoles).
  - `sumarHorasDeDia(lun 21:00, 1)` → `lun 22:00`; `sumarHorasDeDia(lun 21:30, 1)` → `mar 08:30`.
  - Cambio de hora: `sumarHorasDeDia(sáb 2027-03-27 20:00, 4)` → `dom 2027-03-28 10:00` hora de Madrid, y lo mismo con el 30 de octubre de 2027.
  - `horasDeDiaEntre(lun 10:00, mar 20:00)` → `24`.
  - `cierreDeFecha('2027-01-13')` → miércoles 22:00 de Madrid.
  - `plazoDe({ horas: 24 }, lun 10:00)` → `{ cierre: mar 20:00, libera: mar 08:00 }`.
  - `plazoDe({ horas: 48 })`, `plazoDe({ fecha: hoy })`, `plazoDe({ fecha: dentro de 31 días })` y `plazoDe({})` → `null`.

- [ ] **Step 2: Run and see them fail.** Run: `npx vitest run tests/worker/rosario-tiempo.test.js`. Expected: FAIL, no se encuentra el módulo.

- [ ] **Step 3: Implement `worker/rosario-tiempo.js`.** Convierte entre instante y hora local de Madrid con `Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', … })`, como `desfase()` en `worker/resumen.js`. Avanza por tramos (hasta las 22:00, o salta a las 8:00) y nunca de hora en hora con milisegundos fijos, porque el cambio de hora hace que un día no tenga 24 horas. `{fecha}` vale desde mañana hasta dentro de 30 días.

- [ ] **Step 4: Run and see them pass.** Run: `npx vitest run tests/worker/rosario-tiempo.test.js`. Expected: PASS.

- [ ] **Step 5: Commit** `Rosario viviente: plazos que no cuentan la noche`.

---

### Task 2: Tablas, convocar y ver un Rosario

**Files:**
- Create: `migrations/0011_rosarios.sql`, `worker/rosarios.js`
- Modify: `worker/peticiones.js`, `worker/avisos.js`, `worker/index.js`, `worker/topes.js`
- Test: `tests/worker/rosarios.test.js`

**Interfaces:**
- Consumes: `plazoDe` (Task 1); `VISIBLE`, `puedeVer`, `leerPara` (peticiones.js); `soloMiembro`, `textoValido`.
- Produces:
  - Tablas:
    - `rosarios(id, peticion_id UNIQUE → peticiones ON DELETE CASCADE, n_misterios CHECK IN (5,20), serie TEXT NULL CHECK IN (gozosos, luminosos, dolorosos, gloriosos), inicio_en, cierre_en, libera_en, alargado INT DEFAULT 0, ayuda_dia TEXT NULL, cerrado_en TEXT NULL, union_avisada_en TEXT NULL, unidos_sin_avisar INT DEFAULT 0)`.
    - `rosario_unidos(rosario_id → rosarios CASCADE, usuario_id → usuarios CASCADE, unido_en, intencion TEXT NULL, intencion_anonima INT DEFAULT 0, PK(rosario_id, usuario_id))`.
    - `rosario_misterios(rosario_id → rosarios CASCADE, numero INT, usuario_id → usuarios CASCADE, asignado_en, rezado_en TEXT NULL, PK(rosario_id, numero, usuario_id))`, con índice por `usuario_id`.
  - `crearPeticion(env, usuario, c, ctx, { avisar = true }) -> { id, avisados } | { respuesta }` en peticiones.js: lo que hoy hace `publicar` desde validar hasta avisar, sin construir la respuesta HTTP. `publicar` pasa a llamarla.
  - La ficha de una petición gana `rosario_id: number | null`.
  - `POST /api/rosarios { texto, para, anonima, misterios: 5|20, serie, plazo }` → `201 { id, peticion_id }`.
  - `GET /api/rosarios/:id` → `200 Vista`:
    ```
    Vista = { id, peticion_id, autor: string|null, mio: bool, misterios: 5|20, serie, cierre_en, abierto: bool, completo: bool,
              rezados: number[],                       // números ya rezados por alguien, para dibujar las cuentas
              unidos: { nombres: string[] (hasta 3), mas: number }, unido: bool,
              mis: [{ numero, rezado: bool, con: string[], ya_rezado_por: string|null }],
              intenciones: [{ texto, autor: string|null, mia: bool }],
              convoca?: { quedan, puede_ayuda, puede_alargar } }   // solo si mio
    ```
  - `GET /api/rosarios` → `200 [{ id, peticion_id, abierto, misterio_pendiente: bool }]`: los visibles para mí, abiertos o cerrados hace menos de 7 días.
  - Aviso `avisarInvitacion(env, { rosario_id, peticion })` en avisos.js.

- [ ] **Step 1: Write the failing tests** en `tests/worker/rosarios.test.js` (con `miembro`, `llamar` de `./ayuda.js`):
  - `convocar crea la petición y el rosario, y quien convoca tiene el 1.º`: `POST /api/rosarios { texto: 'Por mi madre', para: { personas: [b.id] }, anonima: false, misterios: 5, serie: 'dolorosos', plazo: { horas: 24 } }` → 201. `GET /api/rosarios/:id` como `a` → `mio: true`, `misterios: 5`, `serie: 'dolorosos'`, `mis: [{ numero: 1, rezado: false, con: [] , ya_rezado_por: null }]`, `intenciones: [{ texto: 'Por mi madre', autor: 'Ana', mia: true }]`, `convoca: { quedan: 5, puede_ayuda: true, puede_alargar: true }`.
  - `quien no la ve recibe 404`: `c`, sin acceso, en `GET /api/rosarios/:id` → 404.
  - `con 20 misterios la serie es null; tamaños y series raros se rechazan`: `misterios: 10` → 400 `misterios`; `misterios: 5, serie: 'otra'` → 400 `serie`; `misterios: 20, serie: 'gozosos'` → se guarda `serie: null`; `plazo: { horas: 48 }` → 400 `plazo`.
  - `como mucho dos abiertos`: el tercero → 429 `muchos-rosarios`.
  - `la petición lleva rosario_id`: en `GET /api/peticiones/:pid` como `b`, `rosario_id` = id.
  - `invitación sin texto`: con avisos de prueba (como en `avisos.test.js`), `b` recibe `Ana te invita a rezar un Rosario 📿` con destino `rosario:<id>`; si es anónima, `Alguien de la familia te invita a rezar un Rosario 📿`. El cuerpo no contiene `madre`.
  - `retirar la petición o darse de baja no deja nada`: `DELETE /api/peticiones/:pid` → las tres tablas quedan sin filas de ese rosario. Darse de baja `b` tras unirse (Task 3 lo completa: aquí basta comprobar que `rosario_unidos` de `b` desaparece con `DELETE /api/yo`).

- [ ] **Step 2: Run and see them fail.** Run: `npx vitest run tests/worker/rosarios.test.js`. Expected: FAIL (404 `no-existe` en las rutas nuevas).

- [ ] **Step 3: Implement.**
  - Migración `0011`.
  - `crearPeticion` sacada de `publicar`, sin cambiar su comportamiento: las pruebas existentes de peticiones deben seguir en verde.
  - En `convocar`:
    - valida tamaño, serie y plazo con `plazoDe` y el máximo de 2 abiertos (`cerrado_en IS NULL`) antes de crear nada;
    - crea la petición con `crearPeticion(..., { avisar: false })`, inserta el rosario, une al convocante con el misterio 1 y envía `avisarInvitacion` con `despues(ctx, …)`;
    - si falla el rosario, borra la petición.
  - Añade `rosario_id` a `SELECCION` con una subconsulta y a `ficha`.
  - Las intenciones de la Vista: primero la de la petición (`leerTexto`), con `autor` el del convocante o null si es anónima; luego las de `rosario_unidos` con `intencion` no nula, por `unido_en`, descifradas con su atado y omitiendo las que no se lean.
  - `unidos.nombres`: los tres primeros por `unido_en`, sin contarme a mí y cambiando al convocante anónimo por «Alguien de la familia»; `mas` = el resto.
  - Topes: `rosario: 60`.

- [ ] **Step 4: Run and see them pass.** Run: `npx vitest run`. Expected: PASS, todas, también las antiguas.

- [ ] **Step 5: Commit** `Rosario viviente: convocar y ver un Rosario`.

---

### Task 3: Unirse, cambiar de misterio y rezar otro

**Files:**
- Modify: `worker/rosarios.js`, `worker/avisos.js`, `worker/index.js`
- Test: `tests/worker/rosarios.test.js`

**Interfaces:**
- Consumes: tablas y Vista (Task 2).
- Produces:
  - `POST /api/rosarios/:id/unirse` → `200 Vista`. Ya unido: devuelve la Vista sin cambiar nada.
  - `POST /api/rosarios/:id/misterio { numero }` → `200 Vista`: cambia mi misterio sin rezar por otro **libre** (sin nadie) u **ofrecido** (pasado `libera_en`, o pedida ayuda, y sin rezar).
  - `POST /api/rosarios/:id/otro` → `200 Vista` o `409 { error: 'ninguno' }`: un misterio más, libre u ofrecido, sin soltar los que tengo.
  - `avisarUniones(env)` para la tarea horaria, y el aviso inmediato al unirse si ya han pasado 3 horas.

- [ ] **Step 1: Write the failing tests:**
  - `al unirse recibe el siguiente libre en orden`: con 5 misterios, `b` → `mis[0].numero === 2`, `c` → 3.
  - `segunda vuelta`: con los 5 cogidos, el sexto recibe el 1 y `con: ['Ana']`; si Ana convocó sin nombre, `con: ['Alguien de la familia']`.
  - `dos a la vez no comparten el libre`: `Promise.all` de dos `unirse` → números distintos.
  - `cambiar a un libre sí, a uno ocupado no`: a uno con dueño, sin ofrecer → 400 `ocupado`; a uno libre → 200, y el anterior queda libre.
  - `tras la mitad del plazo se ofrece`: con `libera_en` puesto en el pasado (UPDATE en la prueba), cambiar a uno ocupado y sin rezar → 200, y los dos lo tienen.
  - `rezar otro`: con libres → 200 con dos entradas en `mis`; sin libres ni ofrecidos → 409 `ninguno`.
  - `aviso de uniones agrupado`: la primera unión avisa a Ana `1 persona se ha unido a tu Rosario 📿`. Dos uniones más dentro de 3 horas no avisan. Con `union_avisada_en` hace 4 horas, `avisarUniones(env)` envía `2 personas se han unido a tu Rosario 📿` y pone el contador a 0.
  - `unirse con el Rosario cerrado`: con `cerrado_en` puesto → 400 `cerrado`.

- [ ] **Step 2: Run and see them fail.** Run: `npx vitest run tests/worker/rosarios.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** La asignación al unirse es **una sola orden** `INSERT … SELECT`, que elige el número más bajo sin dueño (y si no hay, el que tenga menos dueños empezando por el 1), para que dos llamadas a la vez no se pisen. Unirse, cambiar y otro gastan el tope `rosario`. En `rosario_unidos` incrementa `unidos_sin_avisar`. Si `union_avisada_en` es null o tiene más de 3 horas, avisa ahora (nivel `mio`) y pone el contador a 0. Añade `avisarUniones` a la tarea horaria de `index.js`.

- [ ] **Step 4: Run and see them pass.** Run: `npx vitest run`. Expected: PASS.

- [ ] **Step 5: Commit** `Rosario viviente: unirse y repartir los misterios`.

---

### Task 4: Rezar el misterio, completar y cerrar

**Files:**
- Modify: `worker/rosarios.js`, `worker/peticiones.js`, `worker/avisos.js`, `worker/index.js`
- Test: `tests/worker/rosarios.test.js`

**Interfaces:**
- Consumes: Tasks 2 y 3; el encendido de vela de `encenderVela`, sacado a `encenderVelaDe(env, peticion, usuario, ctx) -> bool` en peticiones.js y reutilizado por las dos rutas.
- Produces:
  - `POST /api/rosarios/:id/rezado { numero }` → `200 Vista`. Solo un número que tengo, o uno ofrecido.
  - `cerrarRosario(env, rosarioId, ctx)`: pone `cerrado_en` y avisa una sola vez a todos los unidos (solo si `cerrado_en` era null, con `UPDATE … WHERE cerrado_en IS NULL RETURNING`).
  - `cerrarVencidos(env)` para la tarea horaria: cierra los de `cierre_en` pasado.

- [ ] **Step 1: Write the failing tests:**
  - `rezar enciende vela en la petición`: `b` reza su misterio → `mis[0].rezado: true`, `rezados` incluye su número y la petición tiene 1 vela de `b`. Si reza el convocante, no hay vela (`propia`) pero sí cuenta como rezado.
  - `rezado por otro`: con su misterio ofrecido y rezado por `c`, `b` ve `ya_rezado_por: 'Carlos'` y puede rezarlo igualmente (200, sin duplicar en `rezados`).
  - `no se reza un misterio ajeno sin ofrecer`: 400 `no-tuyo`.
  - `al completarse se cierra y avisa una vez`: con los 5 rezados → `abierto: false`, `completo: true`; los unidos reciben `¡Rosario completo! Entre todos habéis rezado los 5 misterios 📿`, una sola vez aunque se llame otra vez a `cerrarRosario`.
  - `al vencer se cierra con lo rezado`: con `cierre_en` en el pasado y 2 rezados, `cerrarVencidos(env)` → aviso `Entre todos habéis rezado 2 misterios 📿`. Ningún texto habla de lo que falta.
  - `con 0 rezados al vencer no se avisa` (nada que celebrar y nunca se señala lo que falta): se cierra sin aviso.
  - `dar gracias cierra el Rosario`: `POST /api/peticiones/:pid/gracias` → rosario cerrado y aviso de cierre.
  - `rezar con el Rosario cerrado` → 400 `cerrado`.

- [ ] **Step 2: Run and see them fail.** Run: `npx vitest run tests/worker/rosarios.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** `completo` = todos los números del 1 a N tienen al menos un `rezado_en`. Tras cada rezado, si está completo, llama a `cerrarRosario`. Añade `cerrarVencidos` a la tarea horaria. `darGracias` llama a `cerrarRosario` si la petición tiene Rosario abierto.

- [ ] **Step 4: Run and see them pass.** Run: `npx vitest run`. Expected: PASS.

- [ ] **Step 5: Commit** `Rosario viviente: rezar el misterio y cerrar el Rosario`.

---

### Task 5: Las intenciones de cada uno

**Files:**
- Modify: `worker/rosarios.js`, `worker/index.js`
- Test: `tests/worker/rosarios.test.js`

**Interfaces:**
- Produces:
  - `PUT /api/rosarios/:id/intencion { texto, anonima }` → `200 Vista`. Solo unidos y no convocante: el convocante cambia su intención con «Cambiar el texto» de la petición, como siempre.
  - `DELETE /api/rosarios/:id/intencion` → `200 Vista`.

- [ ] **Step 1: Write the failing tests:**
  - `añadir, ver, cambiar y retirar`: `b` añade «Por mi entrevista» → `c` la ve con `autor: 'Bea'`. Con `anonima: true` → `autor: null`. Cambiarla no avisa a nadie. Retirarla → desaparece para todos.
  - `cifrada y atada`: en la base de datos empieza por `v2.` y no contiene el texto. Copiada a la fila de otro unido, no se muestra.
  - `más de 280 caracteres o vacía` → 400 `texto`.
  - `sin unirse` → 400 `no-unido`; `el convocante` → 400 `propia`.
  - `con el Rosario cerrado` → 400 `cerrado`, para PUT y para DELETE.
  - `todas pesan igual`: la Vista devuelve las intenciones en orden de llegada, con el mismo formato para todas.

- [ ] **Step 2: Run and see them fail.** Run: `npx vitest run tests/worker/rosarios.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** Cifra con `cifrar(env, texto, \`rosario:${id}:intencion:${usuario.id}\`)` y gasta el tope `texto-cambiar`.

- [ ] **Step 4: Run and see them pass.** Run: `npx vitest run`. Expected: PASS.

- [ ] **Step 5: Commit** `Rosario viviente: la intención de cada uno`.

---

### Task 6: Lo que puede hacer quien convoca

**Files:**
- Modify: `worker/rosarios.js`, `worker/avisos.js`, `worker/index.js`
- Test: `tests/worker/rosarios.test.js`

**Interfaces:**
- Produces:
  - `POST /api/rosarios/:id/ayuda` → `200 Vista`: ofrece todos los pendientes ya (`libera_en` pasa a ahora), guarda `ayuda_dia` con el día de Madrid y avisa a quienes ven la petición, menos al autor.
  - `POST /api/rosarios/:id/alargar { horas: 24|72|168 }` → `200 Vista`: suma tiempo de día a `cierre_en`, una sola vez.
  - `convoca: { quedan, puede_ayuda, puede_alargar }` en la Vista, solo para el autor.

- [ ] **Step 1: Write the failing tests:**
  - `solo quien convoca ve quedan`: `b` no recibe `convoca`; `a` recibe `quedan` = N − rezados.
  - `pedir ayuda una vez al día`: la primera → 200, se ofrecen los pendientes (otro puede cambiar a ellos) y `b` recibe `Ana pide ayuda para terminar el Rosario. ¿Rezas un misterio más? 📿`. La segunda el mismo día → 429 `ayuda-hoy` y `puede_ayuda: false`. Anónima: `Alguien de la familia pide ayuda…`.
  - `pedir ayuda o alargar no siendo el autor` → 403 `no-tuyo`.
  - `alargar una vez`: la primera suma 24 horas de día a `cierre_en`; la segunda → 409 `ya-alargado`; tras el cierre → 400 `cerrado`.

- [ ] **Step 2: Run and see them fail.** Run: `npx vitest run tests/worker/rosarios.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** El aviso de ayuda va con nivel `mio` a los destinatarios y `todo` si es para toda la familia, igual que `avisarPublicacion`.

- [ ] **Step 4: Run and see them pass.** Run: `npx vitest run`. Expected: PASS, toda la batería.

- [ ] **Step 5: Commit** `Rosario viviente: pedir ayuda y alargar el plazo`.

---

## Al terminar

- `npx vitest run` → todo en verde.
- `pkill -f "http.server 8765"; npx playwright test --trace off --reporter=line --workers=4` → las 293 pruebas de la app siguen en verde, porque la app no cambia.
- Revisión independiente de toda la rama, con la lista de Review Focus.
- Petición de cambios para Juan, **sin publicar entre el 24 y el 26 de diciembre**.
