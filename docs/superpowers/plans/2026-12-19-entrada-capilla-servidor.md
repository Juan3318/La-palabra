# Nueva entrada de La capilla, parte 1: servidor. Plan de construcción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dar al servidor lo que necesita la nueva entrada: lo visto por persona y tarjeta, los números de cada tarjeta y de cada puerta, los datos de la entrada y las dos rutas de «Un rato por todos».

**Architecture:** una tabla nueva `vistas` guarda cuándo abrió cada persona cada petición. Un módulo `worker/vistas.js` calcula, a partir de ahí, lo nuevo de cada tarjeta. Dos módulos nuevos, `worker/capilla.js` y `worker/rato.js`, sirven la entrada y el rato. Esta parte **solo añade**: «Para ti» y sus rutas siguen funcionando hasta la parte 2, así que se puede publicar sin que la app actual note nada.

**Tech Stack:** Cloudflare Worker y D1 (SQLite), pruebas con Vitest y `@cloudflare/vitest-pool-workers` (`npx vitest run`).

**Spec:** `docs/superpowers/specs/2026-12-19-entrada-capilla-design.md` (apartados 3, 4, 5 y 9).

## Global Constraints

- Quien no puede ver una petición recibe 404 o no la ve contada en ninguna parte. Nada revela que existe (spec §9, §14).
- Las peticiones «sin mi nombre» nunca envían el nombre del autor a otro móvil: `autor: null`.
- Nunca se cuenta lo que yo he hecho ni lo que falta. Solo cuenta lo que otros han hecho por mí o me han contado (spec §4).
- Un cambio de reacción vuelve a contar como nuevo (decisión de Juan, 17 dic).
- Fecha del día: `hoyMadrid()` de `worker/peticiones.js`. Una vela por persona, petición y día.
- Sin datos nuevos en el panel. «Un rato por todos» no se guarda ni se cuenta (spec §5).
- Todo dato de una persona se borra con ella: `ON DELETE CASCADE`.

## Review Focus

1. **El día de la publicación nada antiguo sale como «Nueva»**, y a un miembro recién aprobado tampoco le salen como «Nueva» las peticiones de antes de su alta. Prueba en la Tarea 1.
2. **Las peticiones que no veo no se cuelan en ningún número** (`velas_hoy`, las puertas, «Acompaña ahora», el rato). Prueba en las Tareas 2 y 3.
3. **Lo anónimo sigue siendo anónimo** en «Acompaña ahora» y en el rato. Prueba en las Tareas 2 y 3.
4. **La vela por todas no enciende donde no debe**: ni en lo propio, ni en acciones de gracias, ni en lo que no veo, ni dos veces el mismo día. Tampoco se cae con una lista rara (no lista, no números, repetidos, más de 20). Prueba en la Tarea 3.
5. **Mirar no marca como visto**: ni `GET /api/capilla` ni la lista bajan ningún número. Solo `POST …/vista` lo hace. Prueba en las Tareas 1 y 2.

---

### Task 1: Lo visto por tarjeta y los números de cada tarjeta

**Files:**
- Create: `migrations/0010_vistas.sql`
- Create: `worker/vistas.js`
- Modify: `worker/peticiones.js` (`listar`, `detalle`), `worker/novedades.js` (`quienReacciona` devuelve `cuando`), `worker/index.js` (ruta nueva)
- Test: `tests/worker/vistas.test.js`

**Interfaces:**
- Produces:
  - `lineaSQL`: un fragmento SQL que da la línea de visto de `?` (yo) en `p.id`: `MAX(COALESCE((SELECT vista_en FROM vistas WHERE usuario_id = ? AND peticion_id = p.id), ''), <desde>)`, donde `<desde>` es `COALESCE(u2.vistas_desde, u2.aprobado_en, u2.creado_en)` de la persona que mira.
  - `async avisosDe(env, usuario, ids: number[]) -> Map<number, { nuevas: number, nueva: boolean }>`.
  - `async lineaDe(env, usuario, peticionId) -> string`, una fecha ISO.
  - `async marcarVista(env, usuarioId, peticionId) -> void`: guarda ahora; si ya había una fila, la cambia.
  - Ruta `POST /api/peticiones/:id/vista` → 204, o 404 si no la veo.
  - `listar`: cada ficha añade `nuevas` (número) y `nueva` (sí o no).
  - `detalle`: añade `vista_en` (mi línea **antes** de abrirla). En lo mío, `quienes[i].cuando` (ya existía) y cada reacción con `cuando`.

- [ ] **Step 1: Write the failing tests** en `tests/worker/vistas.test.js`, con las ayudas `miembro` y `llamar` de `tests/worker/ayuda.js`, como en `para-ti.test.js`:

```js
it('en lo mío cuentan las velas y reacciones de otros desde que lo abrí; abrirlo lo deja a cero', async () => {
  // Ana publica; Bea enciende vela → la ficha de Ana en /api/peticiones trae nuevas: 1, nueva: false
  // POST /api/peticiones/:id/vista (Ana) → 204; otra vez la lista → nuevas: 0
  // Ana cuenta cómo va; Bea reacciona 'rezo' → nuevas: 1; Bea cambia a 'acompano' → sigue nuevas: 1 tras abrir y volver a reaccionar
});
it('en lo de otro: «nueva» hasta abrirla; luego cuentan sus novedades y que pase a gracias si encendí vela', async () => {
  // Bea publica para todos → en la lista de Ana: nueva: true, nuevas: 0
  // Ana la abre (POST /vista) → nueva: false; Bea cuenta cómo va → nuevas: 1
  // Ana la abre; Ana enciende vela; Bea da gracias → nuevas: 1 (en la ficha, ahora con estado 'gracias')
  // si Ana NO hubiera encendido vela, dar gracias no cuenta: comprobar con Carla, que no encendió → nuevas: 0
});
it('nunca cuenta lo mío: mis velas, mis reacciones ni mis novedades', async () => {});
it('el detalle trae vista_en de antes de abrir, y la lista no marca nada', async () => {
  // dos GET /api/peticiones seguidos dan el mismo número; GET /api/peticiones/:id también; solo POST /vista lo baja
  // vista_en del detalle es la fecha del POST /vista anterior
});
it('a quien entra nuevo no le salen como «Nueva» las peticiones de antes de su alta', async () => {
  // Bea publica; después se aprueba Dani (aprobado_en = ahora) → en la lista de Dani: nueva: false, nuevas: 0
});
it('POST /vista de una petición que no veo da 404 y no deja fila', async () => {});
it('al borrarse la persona o la petición, sus vistas se van con ella', async () => {});
```

Escribe los cuerpos con las llamadas reales (`/api/peticiones`, `/vela`, `/novedades`, `PUT /api/reacciones`, `/gracias`, `DELETE`, `/api/baja`) y los `expect` que dicen los comentarios.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/worker/vistas.test.js`
Expected: FAIL (ruta `/vista` 404, `nuevas` indefinido).

- [ ] **Step 3: Write `migrations/0010_vistas.sql`**

- `CREATE TABLE vistas (usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, peticion_id INTEGER NOT NULL REFERENCES peticiones(id) ON DELETE CASCADE, vista_en TEXT NOT NULL, PRIMARY KEY (usuario_id, peticion_id))`.
- `ALTER TABLE usuarios ADD COLUMN vistas_desde TEXT;`
- El relleno, que evita la inundación de «Nueva» el día de la publicación (spec §9):
  - `UPDATE usuarios SET vistas_desde = MAX(<lo más reciente de visto_en, peticiones_vistas_en, gracias_vistas_en; '' si no hay ninguno>, <hace 30 días en ISO>)`. Los 30 días son la ventana que ya usa «Para ti» (`DIAS` en `worker/para-ti.js`): quien tenía algo sin ver en su número lo sigue teniendo, y lo más antiguo no vuelve.
  - `INSERT INTO vistas SELECT autor_id, id, velas_vistas_en FROM peticiones WHERE velas_vistas_en IS NOT NULL`.

- [ ] **Step 4: Implement `worker/vistas.js`** con lo que dice Interfaces. Reglas de `avisosDe`, con `L` como la línea (`lineaSQL`):
  - **Mía**: velas de otros con `creada_en > L`, más las reacciones de otros a mis novedades y a mi acción de gracias con `creada_en > L`. `nueva` siempre `false`.
  - **De otro**:
    - `nueva` = no hay fila en `vistas` y `p.creada_en > desde`;
    - `nuevas` = las novedades con texto y `creada_en > L`, más 1 si `estado = 'gracias'`, `gracias_en > L`, `gracias_en != creada_en` y yo encendí vela alguna vez.
  - Una sola consulta por llamada, agrupada por `p.id`.

  Después, en `listar` y en `detalle`, mezcla el resultado en cada ficha. `detalle` calcula `vista_en` con `lineaDe` y **no marca nada**. Añade `cuando: x.creada_en` a `quienReacciona`. Pon la ruta `['POST', /^\/api\/peticiones\/(\d+)\/vista$/, …]` en `worker/index.js`: comprueba con `puedeVer` y después llama a `marcarVista`. La ruta antigua `/visto` y `velas_vistas_en` no se tocan.

- [ ] **Step 5: Run to verify they pass**

Run: `npx vitest run tests/worker/vistas.test.js`
Expected: PASS

- [ ] **Step 6: Run the whole server suite**

Run: `npx vitest run`
Expected: PASS (las pruebas de `para-ti.test.js` siguen en verde: no se ha tocado).

- [ ] **Step 7: Commit**

```bash
git add migrations/0010_vistas.sql worker/vistas.js worker/peticiones.js worker/novedades.js worker/index.js tests/worker/vistas.test.js
git commit -m "La capilla: lo visto por tarjeta y los números de cada tarjeta"
```

### Task 2: Los datos de la entrada

**Files:**
- Create: `worker/capilla.js`
- Modify: `worker/index.js`
- Test: `tests/worker/capilla.test.js`

**Interfaces:**
- Consumes: `avisosDe(env, usuario, ids)` (Tarea 1), `VISIBLE`, `hoyMadrid`, `leerTexto` de `worker/peticiones.js`.
- Produces:
  - `GET /api/capilla` → 200, con este cuerpo:
    ```
    { velas_hoy: number,
      presentes: { nombres: string[], mas: number },
      acompanar: null | { id, texto, autor: string|null, velas: number },
      numeros: { peticiones: { familia: number, mias: number }, gracias: { familia: number, mias: number }, presentes: number },
      rato: number }
    ```
  - `POST /api/capilla/vista` → 204: `usuarios.visto_en = ahora` (los «te tiene presente» quedan vistos).

- [ ] **Step 1: Write the failing tests** en `tests/worker/capilla.test.js`:

```js
it('velas_hoy cuenta las velas de hoy en lo que veo, también las mías, y no las de lo que no veo', async () => {
  // Ana publica para todos; Bea y Carla encienden → velas_hoy (para Ana) 2
  // Bea publica solo para Carla; Carla enciende → para Ana sigue en 2, para Carla 3
  // una vela de ayer (dia distinto, insertada a mano) no cuenta
});
it('presentes: los de 7 días sin ver, hasta 3 nombres y el resto contado; POST /vista los deja vistos', async () => {
  // 4 personas tienen presente a Ana → nombres.length 3, mas 1, numeros.presentes 4
  // POST /api/capilla/vista → presentes { nombres: [], mas: 0 }, numeros.presentes 0
  // uno de hace 8 días (a mano) no sale
});
it('acompanar: la más reciente de otro, en «pide», sin mi vela de hoy; anónima sin autor; null si no hay', async () => {
  // dos peticiones de Bea → la más reciente; Ana enciende en esa → ahora la otra; enciende en las dos → null
  // una anónima → autor: null; una en gracias o una mía nunca salen; texto recortado a 60 caracteres con «…»
});
it('numeros suma los avisos de tarjeta por puerta y por filtro, y las «Nueva» cuentan 1', async () => {
  // Bea publica para todos (nueva) → peticiones.familia 1; Bea enciende en una mía → peticiones.mias 1
  // una acción de gracias de Bea que Ana acompañó → gracias.familia 1
});
it('rato: las «pide» de otros que veo (hasta 10) más las mías', async () => {});
it('mirar no marca nada: dos GET seguidos dan lo mismo', async () => {});
it('sin sesión 401; pendiente 403', async () => {});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/worker/capilla.test.js`
Expected: FAIL (ruta 404).

- [ ] **Step 3: Implement `worker/capilla.js`**: las funciones `entrada(request, env)` y `vistaEntrada(request, env)`, con `soloMiembro`, y si falta la clave `sin-clave` 503, como `paraTi`. Las rutas van en `worker/index.js`.
  - `velas_hoy`: velas con `dia = hoyMadrid()` de las peticiones `VISIBLE` para mí.
  - `presentes`: `presentes.a_id = yo` y `creado_en > MAX(COALESCE(visto_en, ''), hace 7 días)`. Nombres sin repetir, del más reciente al más antiguo. `numeros.presentes` es el número de avisos, no de nombres.
  - `numeros`: `avisosDe` sobre todas las peticiones que veo. Cada tarjeta suma `nuevas`, o 1 si es `nueva`, a la puerta de su estado (`pide` → peticiones, `gracias` → gracias) y al filtro según sea mía o no.
  - `rato`: el mismo número de intenciones que devolverá `GET /api/rato` (Tarea 3). Reutiliza su consulta.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run tests/worker/capilla.test.js`
Expected: PASS

- [ ] **Step 5: Run the whole server suite**

Run: `npx vitest run`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add worker/capilla.js worker/index.js tests/worker/capilla.test.js
git commit -m "La capilla: datos de la nueva entrada"
```

> Si haces la Tarea 2 antes que la 3, deja `rato` a 0 y su prueba como `it.todo` hasta la Tarea 3. Anótalo en el registro.

### Task 3: «Un rato por todos»

**Files:**
- Create: `worker/rato.js`
- Modify: `worker/index.js`, `worker/capilla.js` (`rato` usa `intencionesDe`)
- Test: `tests/worker/rato.test.js`

**Interfaces:**
- Consumes: `VISIBLE`, `hoyMadrid`, `leerTexto`, `puedeVer` de `worker/peticiones.js`; `avisarVela`, `despues` de `worker/avisos.js`; `sumar` de `worker/resumen.js`.
- Produces:
  - `async intencionesDe(env, yo) -> [{ id, texto, autor: string|null, mia: boolean }]`: primero hasta 10 de otros, en «pide» y visibles, de la más reciente a la más antigua; después hasta 10 mías en «pide», también de la más reciente a la más antigua. El texto va completo y descifrado; las filas que no se pueden leer se omiten.
  - `GET /api/rato` → `{ intenciones }`.
  - `POST /api/rato/velas { ids: number[] }` → `{ encendidas: number }`.

- [ ] **Step 1: Write the failing tests** en `tests/worker/rato.test.js`:

```js
it('intenciones: primero las de otros (máx. 10, recientes primero), al final las mías; anónimas sin autor', async () => {
  // 12 de Bea para todos + 1 mía → 11 intenciones; la primera, la más reciente de Bea; la última, mia: true
});
it('no salen las de gracias ni las que no veo', async () => {});
it('vela por todas: enciende en las de otros que veo y en «pide», una por día, y avisa como una vela normal', async () => {
  // ids [deB1, deB2, mía, deB_gracias, deC_soloParaCarla] → encendidas 2
  // repetir la misma llamada → encendidas 0; el resumen del día suma 2 velas, no 4
});
it('vela por todas rechaza entradas raras sin encender nada', async () => {
  // { ids: 'x' } 400; { ids: [1.5] } 400; 21 ids 400; [] → encendidas 0; ids repetidos [deB1, deB1] → encendidas 1
});
it('rezar el rato no deja rastro: GET /api/rato no cambia velas ni el resumen', async () => {});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/worker/rato.test.js`
Expected: FAIL (ruta 404).

- [ ] **Step 3: Implement `worker/rato.js`** y sus dos rutas en `worker/index.js`. `POST /api/rato/velas`:
  - valida que `ids` sea una lista de enteros de 0 a 20 elementos, sin repetidos (los repetidos se quitan); si no, `error('ids', 400)`;
  - para cada id: `puedeVer`; que no sea mía; que esté en `pide`; `INSERT OR IGNORE` en `velas` con `hoyMadrid()`;
  - si se guardó: `sumar(env, 'velas')` y `despues(ctx, avisarVela(env, id, usuario.nombre))`, igual que `encenderVela`.

  Devuelve cuántas se encendieron. En `worker/capilla.js`, `rato` pasa a ser `(await intencionesDe(env, yo)).length`.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run tests/worker/rato.test.js tests/worker/capilla.test.js`
Expected: PASS

- [ ] **Step 5: Run the whole server suite**

Run: `npx vitest run`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add worker/rato.js worker/capilla.js worker/index.js tests/worker/rato.test.js
git commit -m "La capilla: «Un rato por todos» y la vela por todas"
```

## Cierre de la parte 1

- [ ] `npx vitest run` en verde, y `pkill -f "http.server 8765"; npx playwright test --trace off --reporter=line` en verde. La app no ha cambiado, así que tiene que dar lo mismo que antes.
- [ ] Revisión independiente de toda la rama, con la lista de Review Focus.
- [ ] Una petición de cambios solo con esta parte. Es segura de publicar, porque solo añade: la app actual sigue usando «Para ti».

## Para la parte 2 (pantallas), no en este plan

- Retirar `GET /api/para-ti`, `POST /api/para-ti/visto` y `POST /api/peticiones/:id/visto`, junto con sus pruebas, en la misma petición de cambios que las pantallas nuevas.
- En `worker/avisos.js`, cambiar el `destino` de `avisarPresente` y del aviso de «Mientras descansabas» de `'para-ti'` a `'capilla'`.
- Desde ese momento, el número del icono se calcula con `GET /api/capilla`.
