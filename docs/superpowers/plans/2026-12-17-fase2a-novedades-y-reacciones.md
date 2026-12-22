# Fase 2, parte 1: novedades y reacciones. Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quien pidió oración puede «Contar cómo va» (novedades que avisan a todos los que ven la petición) y los demás reaccionan con 🙏 / ❤️ / 🙌 a cada novedad y a cada acción de gracias; con «Decírselo por WhatsApp» como icono.

**Architecture:** Dos tablas nuevas (`novedades`, `reacciones`) colgadas de `peticiones` con borrado en cascada; quién ve y quién recibe se calcula siempre con la condición `VISIBLE` que ya existe, sin listas nuevas. El texto de la novedad va cifrado y atado (`novedad:<id>:texto`). En la app, un fichero nuevo `js/capilla-novedades.js` pinta novedades, reacciones y el icono de WhatsApp dentro del detalle que ya existe.

**Tech Stack:** Cloudflare Worker + D1 (vitest con `@cloudflare/vitest-pool-workers`), PWA en JS clásico (Playwright + axe).

**Spec:** `docs/superpowers/specs/2026-12-12-comunidad-design.md`, sección 7, «Fase 2, parte 1: novedades y reacciones» y 7.5–7.6. Boceto aprobado: https://claude.ai/artifact/5Rpm3WfqMLQ3Z83LBvsUAF

## Global Constraints

- Reacciones fijas: `rezo` = 🙏 «Sigo rezando», `acompano` = ❤️ «Te acompaño» (corazón rojo, nunca 🤍), `gracias` = 🙌 «¡Gracias a Dios!». Solo en novedades y en acciones de gracias; nunca en la propia; una por persona y cosa; tocar otra la cambia, tocar la misma la quita.
- Quien escribió ve quién reaccionó; los demás solo su propia reacción. **Ningún recuento visible para los demás.**
- Aviso de novedad: a todos los que ven la petición menos el autor; nivel `mio` si es destinatario directo o encendió vela, `todo` si solo la ve por ser para toda la familia. Texto: `«${quien} cuenta cómo va 🙏»`, `quien` = nombre o «Alguien de la familia». **Nunca el texto de la novedad en el aviso.** Destino `detalle:<id>`. Silencio nocturno y preferencias: los de `avisar()`.
- Las reacciones **no** avisan al móvil; van a «Para ti».
- Solo el autor cuenta novedades, y solo mientras la petición está en «pide». Texto 1–280 caracteres (`textoValido`). Tope diario `novedad`: 10.
- Tope diario `reaccion`: 60.
- «Contar cómo va» y «Dar gracias» al mismo nivel (mismo estilo, uno junto al otro). WhatsApp: botón redondo verde de 48 px con el SVG de `#optWa`, `aria-label="Decírselo por WhatsApp"`; abre `https://wa.me/?text=…`. No aparece si la petición va sin nombre ni en lo propio.
- Mensajes de WhatsApp (7.6, con ❤️ en lugar de 🤍):
  - petición: `🙏 ${nombre}, te tengo presente en mi oración. Que el Señor te dé paz y fuerza en estos días. Un abrazo grande ❤️`
  - novedad: `❤️ Gracias por contarnos, ${nombre}. Seguimos rezando contigo 🙏`
  - acción de gracias: `🙌 ¡Qué alegría, ${nombre}! Damos gracias a Dios contigo ✨🙏`
- Emojis decorativos en `aria-hidden`. Botones ≥ 44 px. A− / A+, claro y noche, 360 px.
- Panel: solo totales `novedades` y `reacciones`.
- `?v=N` con `python3 scripts/nueva-version.py`; fichero JS nuevo en `index.html` y en `PRECACHE` de `sw.js`.

## Review Focus

1. Alguien que **no** ve la petición intenta leer sus novedades, contar una o reaccionar → `404 no-existe`, igual que hoy con el detalle.
2. Petición **sin nombre**: la novedad y su aviso no revelan al autor; en «Para ti» sale «Alguien de la familia»; no hay icono de WhatsApp.
3. **Retirar** la petición o **darse de baja** borra sus novedades y las reacciones de esa persona (cascada).
4. Reaccionar dos veces rápido o cambiar de reacción deja **una sola** fila; el total del panel solo sube al crear, no al cambiar.
5. Novedad cuyo texto no se puede descifrar (fila movida/dañada) → se omite, no rompe el detalle.

---

### Task 1: Base de datos y novedades en el servidor

**Files:**
- Create: `migrations/0009_novedades.sql`, `worker/novedades.js`, `tests/worker/novedades.test.js`
- Modify: `worker/index.js` (rutas), `worker/peticiones.js` (`SELECCION`, `ficha`, `detalle`), `worker/topes.js` (`novedad: 10`, `reaccion: 60`), `worker/resumen.js` (`CAMPOS`, `totales`)

**Interfaces:**
- Produces:
  - Tabla `novedades (id INTEGER PRIMARY KEY, peticion_id INTEGER NOT NULL REFERENCES peticiones(id) ON DELETE CASCADE, texto TEXT NOT NULL, creada_en TEXT NOT NULL)` + índice por `peticion_id`.
  - Tabla `reacciones (novedad_id INTEGER REFERENCES novedades(id) ON DELETE CASCADE, peticion_id INTEGER REFERENCES peticiones(id) ON DELETE CASCADE, usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, r TEXT NOT NULL CHECK (r IN ('rezo','acompano','gracias')), creada_en TEXT NOT NULL, CHECK ((novedad_id IS NULL) != (peticion_id IS NULL)))` + índices únicos parciales `(novedad_id, usuario_id) WHERE novedad_id IS NOT NULL` y `(peticion_id, usuario_id) WHERE peticion_id IS NOT NULL`.
  - `ALTER TABLE resumen_dia ADD COLUMN novedades INTEGER NOT NULL DEFAULT 0;` y `… reacciones …`.
  - `POST /api/peticiones/:id/novedades { texto }` → `201 { id }` | 404 `no-existe` (no es tuya) | 400 `gracias` (ya en gracias) | 400 `texto` | 429 `muchas` | 503 `sin-clave`.
  - En `GET /api/peticiones` y en el detalle, cada petición lleva `novedad_en` (fecha de la última novedad o `null`).
  - En `GET /api/peticiones/:id`: `novedades: [{ id, texto, creada_en, mi_reaccion, reacciones? }]` de la más reciente a la más antigua; `reacciones` (solo si `mia`) = `[{ nombre, r }]`. La propia petición en «gracias» lleva `mi_reaccion` y, si `mia`, `reacciones`.
  - `export const atadoNovedad = id => \`novedad:${id}:texto\`` en `worker/novedades.js`.

- [ ] **Step 1: Escribir las pruebas que fallan** en `tests/worker/novedades.test.js`:
  - `solo el autor cuenta cómo va y lo ven quienes ven la petición`: A publica para `{ personas: [B] }`; A `POST …/novedades { texto: 'Ya está en planta' }` → 201; `GET` detalle de B → `novedades[0].texto === 'Ya está en planta'`, `mi_reaccion === null`, sin campo `reacciones`; C (no destinatario) → detalle 404 y `POST …/novedades` 404; B `POST …/novedades` → 404.
  - `la novedad se guarda cifrada y atada`: fila en `novedades` con `texto` que empieza por `v2.` y no contiene `planta`; copiar ese texto a otra novedad la hace desaparecer del detalle (no 500).
  - `en gracias no se cuentan novedades`: tras `POST …/gracias`, `POST …/novedades` → 400 `gracias`.
  - `texto vacío o de más de 280` → 400 `texto`; la 11.ª del día → 429 `muchas`.
  - `novedad_en` aparece en la lista y en el detalle tras contar.
  - `retirar la petición borra sus novedades`: `SELECT COUNT(*) FROM novedades WHERE peticion_id = ?` → 0.
  - `el panel cuenta las novedades`: `resumen_dia.novedades` de hoy sube en 1.

- [ ] **Step 2: Ejecutar y ver que fallan**
  Run: `npx vitest run tests/worker/novedades.test.js`
  Expected: FAIL (ruta 404 / tabla inexistente).

- [ ] **Step 3: Implementar** la migración, `contarNovedad(request, env, _jwks, [id], ctx)` en `worker/novedades.js` (mismo patrón que `publicar`: insertar con `texto = ''`, luego `UPDATE` con `cifrar(env, texto, atadoNovedad(id))`, borrar la fila si falla el cifrado), la ruta en `index.js`, `novedad_en` como subconsulta `(SELECT MAX(creada_en) FROM novedades n WHERE n.peticion_id = p.id)` en `SELECCION`, y en `detalle` la lista de novedades descifradas con `leerCampo` (las que den `null` se omiten). `sumar(env, 'novedades')`. El aviso llega en la Task 2: aquí todavía no se avisa.

- [ ] **Step 4: Ejecutar y ver que pasan**
  Run: `npx vitest run`
  Expected: todas pasan (las 126 de antes + las nuevas).

- [ ] **Step 5: Commit**
  `git add migrations/0009_novedades.sql worker tests/worker/novedades.test.js && git commit -m "Novedades: contar cómo va en el servidor, cifradas y con la misma visibilidad que la petición"`

### Task 2: Reacciones, aviso de novedad y «Para ti»

**Files:**
- Modify: `worker/novedades.js`, `worker/index.js`, `worker/avisos.js`, `worker/para-ti.js`
- Test: `tests/worker/novedades.test.js`, `tests/worker/avisos.test.js`, `tests/worker/para-ti.test.js`

**Interfaces:**
- Consumes: tablas y `atadoNovedad` de la Task 1; `puedeVer`, `leerTexto` de `peticiones.js`; `avisar`, `despues` de `avisos.js`.
- Produces:
  - `PUT /api/reacciones { novedad: id } | { gracias: peticionId }, r: 'rezo'|'acompano'|'gracias'|null` → `200 { r }`. 404 si no la ves, si es tuya, si `gracias` apunta a una petición que no está en «gracias»; 400 `r` si `r` no es válida; 429 `muchas`.
  - `export async function avisarNovedad(env, peticionId)` en `avisos.js`.
  - En `GET /api/para-ti`, dos tipos nuevos:
    - `{ tipo: 'novedad', peticion_id, quien, texto, cuando, nueva }`: novedades de peticiones que veo y no son mías; `quien` null si anónima; `texto` = texto corto de la **petición**. Nueva según `ultimaVista` como una petición (`visto_en` o `peticiones_vistas_en`).
    - `{ tipo: 'reaccion', peticion_id, quien, r, sobre: 'novedad'|'gracias', texto, cuando, nueva }`: reacciones de otros a mis novedades y a mis acciones de gracias. Nueva según `visto_en` o el `velas_vistas_en` de esa petición.

- [ ] **Step 1: Escribir las pruebas que fallan**
  - En `novedades.test.js`: `reaccionar, cambiar y quitar` (B pone `rezo` → detalle de B `mi_reaccion: 'rezo'`; pone `acompano` → una sola fila con `acompano`; pone `null` → 0 filas); `el autor ve quién; los demás no ven recuentos` (detalle de A: `reacciones: [{ nombre: 'Bea', r: 'acompano' }]`; detalle de C, que también la ve: sin `reacciones`); `no se reacciona a lo propio ni a lo que no se ve` (404); `en una acción de gracias sí, en una petición en «pide» no` (`{ gracias: id }` → 200 tras dar gracias, 404 antes); `r inválida` → 400; `el panel solo cuenta al crear` (`resumen_dia.reacciones` +1 al poner, +0 al cambiar); `la baja borra mis reacciones`.
  - En `avisos.test.js`: `una novedad avisa a todos los que ven la petición, sin su texto`: petición para toda la familia de A; B (avisos «todo»), C (avisos «mio») y D (destinatario no hay; usa una segunda petición `{ personas: [D] }` con D en «mio»): B recibe `'Ana cuenta cómo va 🙏'` con destino `detalle:<id>`, C no recibe nada en la de toda la familia, D sí en la suya, A nunca; con `anonima: true` el cuerpo es `'Alguien de la familia cuenta cómo va 🙏'`; ningún cuerpo contiene el texto de la novedad. `reaccionar no avisa al móvil`: `llegados` no cambia tras `PUT /api/reacciones`.
  - En `para-ti.test.js`: B ve `{ tipo: 'novedad', quien: 'Ana' }` (y `quien: null` si anónima) y A ve `{ tipo: 'reaccion', quien: 'Bea', r: 'rezo', sobre: 'novedad' }`; abrir su petición (`POST …/visto`) apaga la reacción como nueva.

- [ ] **Step 2: Ejecutar y ver que fallan**
  Run: `npx vitest run tests/worker/novedades.test.js tests/worker/avisos.test.js tests/worker/para-ti.test.js`
  Expected: FAIL.

- [ ] **Step 3: Implementar** `reaccionar` (borrar la reacción previa de esa persona en ese objeto y, si `r` no es null, insertar, en un solo `batch`; `sumar('reacciones')` solo si antes no había), `avisarNovedad` (patrón de `avisarRespuesta`: `suyos` = destinatarios ∪ quienes encendieron vela; si `para_todos`, ven todos los miembros menos el autor), su llamada con `despues(ctx, …)` desde `contarNovedad`, y las dos consultas nuevas de «Para ti» dentro del `batch` que ya existe.

- [ ] **Step 4: Ejecutar y ver que pasan**
  Run: `npx vitest run`
  Expected: todas pasan.

- [ ] **Step 5: Commit**
  `git commit -am "Reacciones, aviso de novedad a quien ve la petición y novedades en «Para ti»"`

### Task 3: La app: contar cómo va, novedades, reacciones y WhatsApp

**Files:**
- Create: `js/capilla-novedades.js`
- Modify: `js/capilla-peticiones.js` (`capMiPeticion`, `CAP_PANTALLAS.detalle`, `capTarjeta` para la etiqueta, `CAP_ICO_AVISO` y `capFraseAviso`), `css/app.css`, `index.html` (script después de `capilla-peticiones.js`), `sw.js` (`PRECACHE`), `js/capilla-panel.js` (filas `novedades` y `reacciones`)
- Test: `tests/app.spec.js`, nuevo `test.describe('La capilla · novedades')` con el `servidor()` de «La capilla · peticiones»

**Interfaces:**
- Consumes: la API de las Tasks 1 y 2.
- Produces (globales en `js/capilla-novedades.js`):
  - `capNovedades(p) → HTMLElement | null`: la sección «Novedades» del detalle (null si no hay).
  - `capReacciones(objeto, actual, alCambiar) → HTMLElement`: grupo de tres botones con `aria-pressed`; `objeto` = `{ novedad: id }` o `{ gracias: id }`.
  - `capBotonWhatsApp(texto) → HTMLButtonElement`.
  - `capFormNovedad(p, hueco, volver)`.
  - `CAP_REACCIONES = [['rezo','🙏','Sigo rezando'], ['acompano','❤️','Te acompaño'], ['gracias','🙌','¡Gracias a Dios!']]`.

- [ ] **Step 1: Escribir las pruebas que fallan** en `tests/app.spec.js`:
  - `tu petición: «Contar cómo va» y «Dar gracias» al mismo nivel`: los dos botones existen, tienen la misma clase y la misma altura (`boundingBox().height`), y «Cambiar el texto» sigue.
  - `contar cómo va envía el texto y lo muestra`: rellenar, pulsar «Contar» → `POST /api/peticiones/8/novedades` con `{"texto":"Ya está en planta"}`; tras recargar el detalle aparece en «Novedades».
  - `contar cómo va vacío o largo avisa sin enviar` (mensaje «Es un poco largo: como mucho 280 letras.»).
  - `en la petición de otro se reacciona, se cambia y se quita`: pulsar «Sigo rezando» → `PUT /api/reacciones` con `{"novedad":31,"r":"rezo"}` y `aria-pressed="true"`; pulsar otra vez → `r: null` y `false`.
  - `el autor ve quién ha reaccionado y nadie más ve recuentos`: en lo propio sale «Sigo rezando: Bea»; en lo ajeno no hay ningún número junto a las reacciones.
  - `acción de gracias de otro: reacciones en la tarjeta`.
  - `WhatsApp: icono con nombre accesible y texto ya escrito`: `getByRole('button', { name: 'Decírselo por WhatsApp' })` abre `https://wa.me/?text=` con `Gracias por contarnos, María` en la novedad; no existe en una petición sin nombre ni en la propia.
  - `la lista marca «Hay novedades»` cuando `novedad_en` es de hoy (`Hay novedades · hoy`).
  - `Para ti: novedad y reacción` con sus frases «María cuenta cómo va: «…»» y «Bea: Sigo rezando» + «en tu novedad».
  - `axe sin fallos en el detalle con novedades, en claro y en noche` (con el ayudante de auditoría que ya usan las demás pruebas de La capilla).

- [ ] **Step 2: Ejecutar y ver que fallan**
  Run: `pkill -f "http.server 8765"; npx playwright test -g "La capilla · novedades" --trace off --reporter=line`
  Expected: FAIL.

- [ ] **Step 3: Implementar** `js/capilla-novedades.js` y los cambios: en `capMiPeticion`, un contenedor `.cap-par` (rejilla de dos columnas iguales) con «Contar cómo va» y «Dar gracias», ambos `capBoton(…, false)`; tras enviar una novedad, mensaje «Lo verán las mismas personas que tu petición, y les llegará un aviso.» y recarga del detalle. Animación `salta` al poner una reacción (la de las velas). El icono de WhatsApp reutiliza el SVG de `#optWa` y el color `#25D366`.

- [ ] **Step 4: Ejecutar y ver que pasan**
  Run: `pkill -f "http.server 8765"; npx playwright test --trace off --reporter=line`
  Expected: todas pasan.

- [ ] **Step 5: Capturas y versión**
  `node scripts/capturas-revision.js /tmp/…/fase2a 2026-12-13T10:00` y revisar detalle propio, detalle ajeno con novedades, lista y «Para ti» en claro, noche, 360 px y letra máxima. Luego `python3 scripts/nueva-version.py`.

- [ ] **Step 6: Commit**
  `git add -A js css index.html sw.js tests && git commit -m "La capilla: contar cómo va, novedades, reacciones y WhatsApp"`

### Final

- [ ] `npx vitest run` y `npx playwright test --trace off` en verde.
- [ ] Revisión final de seguridad y visibilidad (Review Focus).
- [ ] Anotar el estado en el diseño (sección 10) y abrir la petición de cambios.
