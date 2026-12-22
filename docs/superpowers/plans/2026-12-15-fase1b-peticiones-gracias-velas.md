# La capilla, Fase 1B: peticiones, gracias, velas, grupos y cifrado. Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que los miembros de La capilla puedan pedir oración y dar gracias (a toda la familia, a un grupo suyo o a personas), encender velas, convertir una petición en acción de gracias y ver en «Para ti» lo que les llega, con el texto guardado cifrado en el servidor.

**Architecture:** el Worker de Cloudflare suma rutas bajo `/api/` con un módulo por tema (`cifrado`, `familia`, `grupos`, `peticiones`, `para-ti`). La base D1 recibe la migración `0003`. Toda la visibilidad se filtra en el servidor. La app suma dos scripts clásicos (`js/capilla-peticiones.js` y `js/capilla-compartir.js`) que pintan las pantallas dentro de `#capIn` y usan la misma `api()` y `capEl()` de `js/capilla.js`.

**Tech Stack:** Cloudflare Workers + D1, Web Crypto (AES-GCM, HKDF), Vitest con `@cloudflare/vitest-plugin`, JavaScript sin empaquetar, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-12-comunidad-design.md` (secciones 6.3–6.6, 6.9–6.11, 8 y 9). Bocetos: prototipo https://claude.ai/artifact/C2sY9964MoxKNNEUW7QLMF (validado por la familia el 13 dic).

## Global Constraints

- Fuera de esta fase: avisos al móvil (Fase 1C), novedades con reacciones, Rosario viviente, novenas y «Rezar juntos» (Fase 2), caducidad automática y deshacer vela (después del estreno). La puerta «Rezar juntos» **no se muestra** hasta la Fase 2.
- La capilla sigue oculta (`?capilla=1` o cinco toques en el pie). Para la familia no cambia nada.
- **El texto de peticiones y acciones de gracias se guarda cifrado** (AES-GCM, clave en el secreto `TEXTO_CLAVE` del Worker). Quién escribe, a quién va y quién enciende vela se guardan sin cifrar. Si falta la clave, el servidor **no guarda nada** y responde `503 { error: 'sin-clave' }`.
- La visibilidad se decide en el servidor. Quien no puede ver una petición recibe `404 no-existe`, nunca `403`: no se revela que exista.
- «Sin mi nombre»: el servidor guarda el autor, pero **nunca** lo envía a otro móvil, en ninguna respuesta.
- Grupos privados: solo los ve su dueño. Quien recibe algo dirigido a un grupo ve «Para ti y N personas más», nunca el nombre del grupo ni quiénes son los demás. Solo el autor ve los nombres de quien enciende vela.
- Los destinatarios se fijan al publicar. «Toda la familia» incluye a quien entre después.
- Toda baja (voluntaria o hecha por Juan) borra todo lo de esa persona: peticiones, velas, grupos, pertenencia a grupos y destinatarios (por `ON DELETE CASCADE`).
- Textos: de 1 a 280 caracteres, contados con `[...texto].length` para que un emoji cuente como uno; espacios recortados. Nombres de grupo: de 1 a 40.
- Copia fija (del diseño): «Encender una vela» / «Vela encendida» · autor: «N velas encendidas por ti» · «Alguien de la familia» (sin nombre) · «Para toda la familia» / «Para ti» / «Para ti y N personas más» · aviso de anonimato: «En un grupo pequeño, lo que escribes puede dar pistas de quién eres.» · «Ha llegado la respuesta: dar gracias» · «+ Llevarla a mis intenciones» · vacío de Peticiones: «Aún no hay peticiones. Puedes ser el primero en pedir oración.» · vacío de Gracias: «Cuando una petición tenga respuesta, aparecerá aquí.» · error al enviar: «No se ha podido enviar. Inténtalo de nuevo.»
- Lenguaje: tuteo, frases cortas, «aviso» y no «notificación». Sin reproches ni nada que señale lo que falta.
- Todo texto que venga del servidor se pinta con `textContent` (`capEl(..., { texto })`), nunca como HTML.
- Botones de 44 px como mínimo. Cada pantalla nueva pasa axe WCAG 2.2 AA en claro y en noche, y crece con A+ (ya lo hacen `#capIn>*` y las hojas).
- El service worker no guarda nada de `/api/` (ya es así). Los dos ficheros nuevos de `js/` se añaden a la lista de `sw.js` y a `index.html` antes de `js/app.js`.
- Cada publicación sube versión con `python3 scripts/nueva-version.py`. No se toca una petición de cambios después de pasar su enlace a Juan.
- Si un cambio rompe una prueba, se arregla el cambio, no la prueba.

## Review Focus

1. **Una petición para un grupo nunca llega a quien no está en él** por ninguna vía: lista, detalle, vela, gracias, «Para ti». Se prueba en la Tarea 4 (lista y detalle), la 5 (vela) y la 6 («Para ti»).
2. **El autor de una petición «sin mi nombre» no aparece en ninguna respuesta a otros**, tampoco cuando pasa a acción de gracias ni en «Para ti». Tarea 4 y Tarea 6.
3. **Tras una baja desaparece todo lo suyo**: sus peticiones, sus velas (bajan los contadores ajenos), sus grupos y su presencia en los grupos de otros. Tarea 5.
4. **Si falla el envío** (sin red, error del servidor o sesión caducada), lo escrito sigue en el formulario. Tarea 8.
5. **Un doble toque en «Encender una vela»** no cuenta dos velas, y la misma persona cuenta una vez aunque encienda vela otro día. Tarea 5.

---

## Ficheros

| Fichero | Responsabilidad |
|---|---|
| `migrations/0003_peticiones.sql` | Tablas `peticiones`, `destinatarios`, `velas`, `grupos`, `grupo_miembros`, `presentes`; columna `usuarios.visto_en` |
| `worker/cifrado.js` | `cifrar`, `descifrar` del texto con la clave del secreto |
| `worker/familia.js` | `soloMiembro` (persona aprobada o error) y `GET /api/familia` |
| `worker/grupos.js` | Mis grupos |
| `worker/peticiones.js` | Peticiones, acciones de gracias, velas y su visibilidad |
| `worker/para-ti.js` | «Para ti», visto y «Te tengo presente» |
| `worker/index.js` | Rutas nuevas |
| `js/capilla-peticiones.js` | Portada de miembro, listas, detalle, vela, mi petición, «Para ti», número del icono |
| `js/capilla-compartir.js` | Pedir oración / dar gracias en dos pasos, Mis grupos |
| `js/capilla.js` | La vista `miembro` delega en `pintarPortadaMiembro()`; navegación interna con «atrás» |
| `js/intenciones-ui.js` | «Te tengo presente» al añadir una intención |
| `tests/worker/*.test.js`, `tests/app.spec.js`, `scripts/capturas-revision.js` | Pruebas y capturas |

---

### Task 1: Cifrado del texto

**Files:**
- Create: `worker/cifrado.js`, `tests/worker/cifrado.test.js`
- Modify: `vitest.config.js` (binding `TEXTO_CLAVE` de prueba: 48 caracteres aleatorios fijos), `wrangler.jsonc` (comentario del secreto), `README.md` (cómo crear el secreto)

**Interfaces:**
- Produces: `cifrar(env, texto: string): Promise<string>` → `'v1.' + base64(iv de 12 bytes) + '.' + base64(cifrado)`; `descifrar(env, guardado: string): Promise<string>`; `hayClave(env): boolean`.

- [ ] **Step 1: Write the failing tests** (`cifrado.test.js`):
  - `descifrar(env, await cifrar(env, 'Por mi padre 🙏'))` devuelve `'Por mi padre 🙏'`.
  - Cifrar dos veces el mismo texto da resultados distintos (IV aleatorio), y ninguno contiene `'padre'`.
  - `descifrar` con otra clave (`{ TEXTO_CLAVE: 'x'.repeat(48) }`) lanza un error.
  - `hayClave({})` y `hayClave({ TEXTO_CLAVE: 'corta' })` son `false` (menos de 32 caracteres).
- [ ] **Step 2: Run** `npx vitest run tests/worker/cifrado.test.js`. Expected: FAIL (módulo no existe).
- [ ] **Step 3: Implement `worker/cifrado.js`.** La clave AES-GCM de 256 bits se deriva del secreto con HKDF-SHA-256 (`salt` = `'la-palabra'`, `info` = `'texto-v1'`), y se guarda en memoria una vez importada. Así Juan puede usar como secreto una contraseña larga de su gestor de contraseñas, que es también su copia de seguridad.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: README y wrangler.jsonc.** Contar que `TEXTO_CLAVE` es un secreto de tipo «Secreto» en Cloudflare, de 32 caracteres o más, creado con el generador del gestor de contraseñas de Juan y guardado allí. Sin esa copia, el texto no se recupera nunca.
- [ ] **Step 6: Commit.** `git commit -m "Cifrado del texto de La capilla"`

**Paso de Juan (antes de publicar la Tarea 4):** en su gestor de contraseñas, generar una contraseña de 48 caracteres y guardarla con el nombre «La Palabra · TEXTO_CLAVE». Pegarla en Cloudflare → Workers → la-palabra → Ajustes → Variables y secretos → Añadir → tipo **Secreto**, nombre `TEXTO_CLAVE`. Nunca se pega en el chat.

### Task 2: Base de datos y la familia

**Files:**
- Create: `migrations/0003_peticiones.sql`, `worker/familia.js`, `tests/worker/familia.test.js`
- Modify: `worker/index.js`

**Interfaces:**
- Produces: `soloMiembro(request, env): Promise<{ usuario } | { respuesta }>` (401 `sin-sesion`, 403 `no-miembro` si está pendiente); `textoValido(t, max = 280): string | null`; `GET /api/familia` → `[{ id, nombre }]`.

Esquema (decisión de este plan):

```sql
ALTER TABLE usuarios ADD COLUMN visto_en TEXT;          -- última vez que abrió «Para ti»
CREATE TABLE peticiones (
  id INTEGER PRIMARY KEY,
  autor_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  estado TEXT NOT NULL CHECK (estado IN ('pide', 'gracias')),
  texto TEXT NOT NULL,              -- cifrado
  respuesta TEXT,                   -- cifrado: lo que cuenta al dar gracias de una petición
  para_todos INTEGER NOT NULL,
  grupo_nombre TEXT,                -- solo lo ve el autor: «Solo para «Hermanos»»
  anonima INTEGER NOT NULL DEFAULT 0,
  creada_en TEXT NOT NULL,
  gracias_en TEXT
);
CREATE TABLE destinatarios (peticion_id INTEGER NOT NULL REFERENCES peticiones(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, PRIMARY KEY (peticion_id, usuario_id));
CREATE TABLE velas (peticion_id INTEGER NOT NULL REFERENCES peticiones(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, dia TEXT NOT NULL, creada_en TEXT NOT NULL,
  PRIMARY KEY (peticion_id, usuario_id, dia));
CREATE TABLE grupos (id INTEGER PRIMARY KEY, dueno_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL, creado_en TEXT NOT NULL);
CREATE TABLE grupo_miembros (grupo_id INTEGER NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, PRIMARY KEY (grupo_id, usuario_id));
CREATE TABLE presentes (id INTEGER PRIMARY KEY, de_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  a_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, creado_en TEXT NOT NULL);
-- más índices por autor_id, usuario_id y a_id
```

Una «acción de gracias directa» es una fila con `estado = 'gracias'`, `gracias_en = creada_en` y `respuesta` vacía.

- [ ] **Step 1: Write the failing tests:** `GET /api/familia` sin sesión → 401; con una sesión pendiente → 403 `no-miembro`; un miembro recibe a los aprobados **sin él mismo y sin pendientes**, ordenados por nombre, con solo las claves `id,nombre`. `textoValido('  hola  ')` → `'hola'`; `textoValido('')` → null; `textoValido('🙏'.repeat(280))` → válido; con 281 → null.
- [ ] **Step 2: Run** `npx vitest run tests/worker/familia.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** la migración, `worker/familia.js` y la ruta `['GET', /^\/api\/familia$/, familia]`.
- [ ] **Step 4: Run** `npx vitest run`. Expected: todas pasan (las 36 de antes y las nuevas).
- [ ] **Step 5: Commit.**

### Task 3: Mis grupos

**Files:** Create `worker/grupos.js`, `tests/worker/grupos.test.js`; Modify `worker/index.js`

**Interfaces:**
- Consumes: `soloMiembro`, `textoValido` (Task 2).
- Produces: `GET /api/grupos` → `[{ id, nombre, miembros: [id] }]` (solo los míos, por nombre) · `POST /api/grupos { nombre, miembros }` → `201 { id }` · `PATCH /api/grupos/:id { nombre, miembros }` → 200 · `DELETE /api/grupos/:id` → 204. `miembrosValidos(env, ids, yoId): Promise<number[] | null>`: de 1 a 50 ids de miembros aprobados distintos de mí, sin repetir; null si alguno no vale.

- [ ] **Step 1: Write the failing tests:** crear, listar, renombrar, cambiar miembros y borrar. Otro miembro **no ve** mis grupos y recibe 404 al cambiarlos o borrarlos. Se rechazan con 400 `miembros`: una lista vacía, un id pendiente, un id inexistente y yo mismo. Se rechaza con 400 `nombre`: un nombre vacío o de 41 caracteres. Si un miembro se da de baja, desaparece de `miembros` en mis grupos.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** con `env.DB.batch` para crear el grupo y sus miembros a la vez (y para sustituirlos en `PATCH`).
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 4: Peticiones y acciones de gracias

**Files:** Create `worker/peticiones.js`, `tests/worker/peticiones.test.js`; Modify `worker/index.js`

**Interfaces:**
- Consumes: `cifrar`, `descifrar`, `hayClave` (Task 1); `soloMiembro`, `textoValido` (Task 2); `miembrosValidos` (Task 3).
- Produces:
  - `POST /api/peticiones { estado: 'pide'|'gracias', texto, para: { todos: true } | { grupo: id } | { personas: [id] }, anonima: bool }` → `201 { id, avisados: n }`. Con `grupo`, los destinatarios son los miembros del grupo en ese momento y se guarda `grupo_nombre`. `avisados` es el número de personas que la verán (con `todos`, los aprobados menos el autor).
  - `GET /api/peticiones?filtro=todas|para-mi|mias` → lista ordenada por `COALESCE(gracias_en, creada_en)` de más reciente a más antigua, como mucho 100.
  - `GET /api/peticiones/:id` → la misma ficha y, si es mía, `quienes: [{ nombre, cuando }]` (velas de los demás, la última de cada persona primero).
  - `PATCH /api/peticiones/:id { texto }` (solo el autor) → 200 · `DELETE /api/peticiones/:id` (solo el autor) → 204 · `POST /api/peticiones/:id/gracias { respuesta? }` (solo el autor, solo si `estado = 'pide'`) → 200, con `estado = 'gracias'` y `gracias_en` = ahora.
  - Ficha que ve cada persona: `{ id, estado, texto, respuesta, autor: string|null, mia: bool, para, velas, vela_hoy: bool, creada_en, gracias_en }`, donde `para` es `{ todos: true }` · para quien la recibe, `{ tu: true, otros: n }` · para el autor, `{ n, grupo?: nombre }`.
  - `puedeVer(env, peticionId, usuarioId): Promise<fila|null>`: autor, o `para_todos = 1`, o fila en `destinatarios`.
  - Límite: 20 publicaciones por persona y día → `429 { error: 'muchas' }`.

- [ ] **Step 1: Write the failing tests:**
  - El texto guardado en `peticiones.texto` no contiene el texto original, y la API lo devuelve descifrado.
  - Sin `TEXTO_CLAVE` → `503 sin-clave`, y no queda ninguna fila.
  - Una petición a un grupo de A {B} la ven A y B. C recibe 404 en el detalle y no la ve en la lista. B la ve con `para: { tu: true, otros: 0 }` y sin `grupo`. A la ve con `para: { n: 1, grupo: 'Hermanos' }`.
  - **Anónima:** en la lista, el detalle y tras dar gracias, B y C reciben `autor: null`, y ninguna respuesta a ellos contiene el nombre de A (se comprueba buscando el nombre en `JSON.stringify` de cada respuesta). A recibe `mia: true`.
  - Una persona aprobada después de publicar ve lo de «toda la familia».
  - Cambiar el grupo después no cambia quién ve la petición.
  - Filtros: `mias` trae solo las mías; `para-mi` las dirigidas a mí (con destinatarios, no `todos`).
  - Solo el autor edita, retira y da gracias; los demás reciben 404. Dar gracias dos veces → 409 `ya-gracias`.
  - Validación: texto vacío o de 281 caracteres → 400 `texto`; `para` mal formado → 400 `para`; personas con un pendiente → 400 `miembros`; grupo de otra persona → 400 `para`.
  - La publicación número 21 del día → 429.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** La lista hace una sola consulta con la condición de visibilidad y el recuento de velas por personas distintas (`COUNT(DISTINCT usuario_id)`). El texto se descifra fila a fila.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 5: Velas y bajas

**Files:** Modify `worker/peticiones.js`, `worker/index.js`; Create `tests/worker/velas.test.js`

**Interfaces:**
- Produces: `POST /api/peticiones/:id/vela` → `200 { velas, vela_hoy: true }`. El día es la fecha de Madrid (`Europe/Madrid`, `YYYY-MM-DD`). No se puede encender vela en una petición propia (400 `propia`) ni en una acción de gracias (400 `gracias`).

- [ ] **Step 1: Write the failing tests:**
  - Dos POST seguidos el mismo día → `velas: 1`.
  - La misma persona otro día (se inserta a mano una vela de ayer) → sigue contando 1, y aparece en `quienes` una sola vez, con la fecha más reciente.
  - Quien no ve la petición → 404.
  - El autor ve en `quienes` el nombre de quien enciende vela; los demás no reciben `quienes`.
  - **Bajas:** tras darse de baja B (con `DELETE /api/yo`), la vela de B ya no cuenta en la petición de A; la petición de B ya no aparece a nadie; el grupo de B ya no existe; y B ya no está en los grupos de A. Lo mismo cuando la baja la hace el administrador.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** con `INSERT OR IGNORE` sobre la clave `(peticion_id, usuario_id, dia)`.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 6: «Para ti» y «Te tengo presente» (servidor)

**Files:** Create `worker/para-ti.js`, `tests/worker/para-ti.test.js`; Modify `worker/index.js`

**Interfaces:**
- Produces:
  - `GET /api/para-ti` → `{ nuevas: n, items: [{ tipo, cuando, nueva, peticion_id?, quien?, texto? }] }`, de los últimos 30 días, como mucho 30, de más reciente a más antiguo. `nueva` = `cuando > visto_en`. Tipos:
    - `vela`: alguien enciende vela en una petición mía (`quien` = su nombre, `texto` = los primeros 60 caracteres de mi petición). Una por persona y petición, la más reciente.
    - `peticion`: una petición o acción de gracias nueva que puedo ver y no es mía (`quien` = autor o null si es anónima).
    - `gracias`: una petición en la que encendí vela pasa a acción de gracias (`quien` como arriba).
    - `presente`: alguien me tiene presente (`quien`, sin texto).
  - `POST /api/para-ti/visto` → 204 y `visto_en` = ahora.
  - `POST /api/presente { a: id }` → 204; `a` debe ser un miembro aprobado distinto de mí (400 `miembros`); como mucho uno por pareja y día (el segundo devuelve 204 sin guardar).

- [ ] **Step 1: Write the failing tests:** cada tipo aparece a quien corresponde y no a otros. Una petición a un grupo no aparece en «Para ti» de quien no está en él. Una petición anónima llega con `quien: null`, y el nombre del autor no aparece en la respuesta. `nuevas` baja a 0 tras `visto`. Lo de más de 30 días no aparece. «Te tengo presente» no guarda texto: la tabla solo tiene `de_id`, `a_id` y `creado_en`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.** Una consulta por tipo, unidas y ordenadas en JavaScript.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit, subir versión y abrir la petición de cambios del servidor.** La familia no ve ningún cambio. Antes de fusionar, Juan crea `TEXTO_CLAVE` (Task 1).

### Task 7: Portada de miembro, listas y detalle (app)

**Files:**
- Create: `js/capilla-peticiones.js`
- Modify: `js/capilla.js` (vista `miembro` y navegación), `index.html`, `sw.js`, `css/app.css`, `tests/app.spec.js`, `scripts/capturas-revision.js`

**Interfaces:**
- Consumes: las rutas de las Tasks 4–6; `api`, `capEl`, `capCabecera`, `capEstado`, `capBoton`, `capFecha` (`js/capilla.js`); `misIntenciones`, `guardarIntenciones` (`js/intenciones.js`).
- Produces:
  - `capIr(pantalla: string, datos?: object)`: cambia de pantalla dentro de La capilla y apila una entrada en el historial (`history.pushState({ capilla: true, pantalla })`), para que el «atrás» del móvil vuelva a la pantalla anterior y, desde la portada, a Hoy. Pantallas: `portada`, `peticiones`, `detalle`, `para-ti`, `pedir`, `grupos`, `grupo`.
  - `pintarPortadaMiembro()`: título «La capilla», la frase «Deja aquí lo que llevas, o acompaña a quien lo necesita.», los botones «Pedir oración» y «Dar gracias», y **dos puertas** grandes: «Para ti» (con el número de nuevas) y «Peticiones y gracias» (con «N peticiones · N gracias»).
  - `pintarPeticiones(filtro)`: pestañas «Peticiones · Gracias», filtro «Todas · Para mí · Mías». Cada tarjeta lleva quién, cuándo, para quién, el texto y las velas, con **una sola acción**: «Encender una vela» (en las peticiones ajenas) y el enlace «Ver la petición».
  - `pintarDetalle(id)`: la ficha completa, «Encender una vela», «+ Llevarla a mis intenciones» (añade `{ n: autor || 'Alguien de la familia', m: texto.slice(0, 60) }` a `pl-rezo` sin duplicar, usando `claveIntencion`, y responde «Ya está en tus intenciones.»).

- [ ] **Step 1: Write the failing tests** (`tests/app.spec.js`, describe «La capilla · peticiones», con el servidor simulado como en «La capilla»):
  - Un miembro ve las dos puertas y no ve «Rezar juntos».
  - La lista pinta las tarjetas. Una anónima muestra «Alguien de la familia». Una dirigida dice «Para ti y 4 personas más».
  - «Encender una vela» manda `POST /api/peticiones/5/vela`, el botón pasa a «Vela encendida» y el contador sube. Un `role="status"` lo anuncia.
  - «+ Llevarla a mis intenciones» añade una entrada a `pl-rezo`. Repetido, no duplica.
  - El «atrás» del móvil vuelve del detalle a la lista y de ahí a la portada de La capilla.
  - Lista vacía: «Aún no hay peticiones. Puedes ser el primero en pedir oración.». Gracias vacía: «Cuando una petición tenga respuesta, aparecerá aquí.».
  - Un texto con `<img src=x onerror=alert(1)>` se ve como texto.
  - axe WCAG 2.2 AA en la portada, la lista y el detalle, en claro y en noche.
- [ ] **Step 2: Run** `npx playwright test -g "peticiones" --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement.** Tarjetas y velas con la estética del prototipo validado, con el tono cálido de La capilla.
- [ ] **Step 4: Run** `npx playwright test --trace off`. Expected: todas pasan.
- [ ] **Step 5: Capturas** (`scripts/capturas-revision.js`): portada de miembro, lista, detalle. Revisarlas en claro, noche, 360 px y letra máxima.
- [ ] **Step 6: Commit.**

### Task 8: Pedir oración, dar gracias y Mis grupos (app)

**Files:** Create `js/capilla-compartir.js`; Modify `index.html`, `sw.js`, `css/app.css`, `tests/app.spec.js`, `scripts/capturas-revision.js`

**Interfaces:**
- Consumes: `capIr` (Task 7); `/api/peticiones`, `/api/grupos`, `/api/familia`.
- Produces:
  - `pintarPedir(estado: 'pide'|'gracias')`, en dos pasos:
    - Paso 1: «¿Por qué quieres que recemos?» (o «¿Por qué das gracias?»), con un área de texto de 280 caracteres y un contador.
    - Paso 2: «¿Quién lo ve?» (Toda la familia · Uno de mis grupos · Elegir personas) y «¿Con tu nombre?» (Con mi nombre · Sin mi nombre, este último con el aviso de anonimato). Antes de enviar, la frase de resumen («Lo verán los 5 de «Hermanos», sin tu nombre»). Al enviar, «Compartido con …» y vuelta a la lista con la petición arriba.
  - El borrador vive en `capBorrador = { estado, texto, para, anonima }` mientras no se envía. Si falla el envío por cualquier motivo, se queda en el formulario con «No se ha podido enviar. Inténtalo de nuevo.». Con 401 se pide volver a entrar sin perderlo.
  - `pintarGrupos()` / `pintarGrupo(id?)`: lista de mis grupos, «+ Nuevo grupo», nombre y casillas con las personas de `/api/familia`, «Guardar» y «Borrar el grupo» (con confirmación). Se llega desde el paso 2 («Crear un grupo») y desde «Más».

- [ ] **Step 1: Write the failing tests:**
  - El recorrido completo para un grupo, sin nombre, envía exactamente `{ estado: 'pide', texto, para: { grupo: 2 }, anonima: true }`, y el resumen dice «Lo verán los 5 de «Hermanos», sin tu nombre».
  - «Sin mi nombre» muestra el aviso de anonimato.
  - Con 281 caracteres no se puede seguir. Con 0 caracteres, «Siguiente» no avanza y explica por qué.
  - **Si falla el envío (red cortada, 500 o 401), el texto sigue en el área de texto y aparece el error.**
  - Crear un grupo con dos personas envía `POST /api/grupos`, y el grupo aparece para elegirlo.
  - Borrar un grupo pide confirmación.
  - axe en los dos pasos y en el grupo, en claro y en noche.
- [ ] **Step 2: Run** `npx playwright test -g "pedir|grupos" --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx playwright test --trace off`. Expected: PASS.
- [ ] **Step 5: Capturas** de los dos pasos y del grupo, revisadas.
- [ ] **Step 6: Commit.**

### Task 9: Mi petición, «Para ti», número del icono y «Te tengo presente» (app)

**Files:** Modify `js/capilla-peticiones.js`, `js/intenciones-ui.js`, `css/app.css`, `tests/app.spec.js`, `scripts/capturas-revision.js`

**Interfaces:**
- Consumes: `GET /api/peticiones/:id` (con `quienes`), `PATCH`, `DELETE`, `POST …/gracias`, `GET /api/para-ti`, `POST /api/para-ti/visto`, `POST /api/presente`, `GET /api/familia`.
- Produces:
  - **En el detalle de una petición mía:**
    - «N velas encendidas por ti», con los nombres y cuándo;
    - «Ha llegado la respuesta: dar gracias», con un texto opcional «¿Quieres contar qué ha pasado?»;
    - «Cambiar el texto»;
    - «Retirarla», que pide confirmación y dice «Se borrará para todos».
  - `pintarParaTi()`: separa «Nuevo» y «Antes», con un icono por tipo y frases como «Ana ha encendido una vela por «Por mi entrevista…»» o «Teresa te tiene presente en su oración». Cada línea lleva a su sitio; la de «presente» lleva a una pantalla breve con «No sabes el motivo: es algo entre ella y Dios. Basta con saber que te acompaña.». Al pintarla, llama a `visto`.
  - `pintarNumeroCapilla()`: al abrir la app, para un miembro, `GET /api/para-ti` → el número en `#navCapilla` (como mucho «9+»), con `aria-label` «La capilla, N novedades». Se apaga al abrir «Para ti». Si no hay red, no se muestra nada.
  - **En «Mis intenciones»**, solo para miembros: al añadir una intención, «¿Es por alguien de la familia?» (lista de `/api/familia`). Si eliges a alguien, aparece la casilla «Decirle que le tengo presente», desmarcada de serie, con la explicación «Le llegará: «Tu nombre te tiene presente en su oración». El motivo no sale de tu móvil.». Al guardar marcada, se manda `POST /api/presente { a }` una vez, y la intención guarda `p: id` para no volver a avisar.

- [ ] **Step 1: Write the failing tests:**
  - El autor ve los nombres de quienes encienden vela; un no autor no los ve.
  - Dar gracias manda `POST …/gracias` con la respuesta, y la petición pasa a la pestaña «Gracias».
  - Retirar pide confirmación y manda `DELETE`.
  - «Para ti» pinta los cuatro tipos y llama a `visto`.
  - Con 4 nuevas, el icono dice «4» y su nombre accesible es «La capilla, 4 novedades». Con 12, «9+».
  - Sin ser miembro, «Mis intenciones» no ofrece «¿Es por alguien de la familia?».
  - Siendo miembro, marcar «Decirle que le tengo presente» manda `{ a: 3 }` una sola vez, y **el cuerpo enviado no contiene el motivo**.
  - axe en mi petición y en «Para ti», en claro y en noche.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx playwright test --trace off`. Expected: PASS.
- [ ] **Step 5: Capturas revisadas. Commit, subir versión y abrir la petición de cambios de la app.**

### Task 10: Cierre de la fase

- [ ] **Step 1: Revisión UX** con `revisar-app`, centrada en las pantallas nuevas (claro, noche, 360 px, letra máxima). Arreglar lo que Juan elija.
- [ ] **Step 2: Revisión de seguridad** del servidor nuevo, con un revisor independiente. Puntos: visibilidad en cada ruta, anonimato, cifrado y gestión de la clave, límites de uso, borrado en las bajas.
- [ ] **Step 3: Prueba real con Juan y un familiar** (iPhone y Android):
  - A pide oración a un grupo y sin nombre; B la ve, enciende vela y la lleva a sus intenciones;
  - A ve la vela en «Para ti» y da gracias;
  - B recibe la acción de gracias;
  - una tercera persona que no está en el grupo no ve nada.
- [ ] **Step 4: Anotar en el diseño** lo que salga, y preparar el plan de la Fase 1C (avisos al móvil).
