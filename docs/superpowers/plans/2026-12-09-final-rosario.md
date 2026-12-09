# Final del Rosario: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Al terminar el quinto misterio, poder elegir entre letanías y Salve (en cualquier orden), con salida a la Salve o a terminar desde las letanías y «Rezado hoy» marcado al acabar los misterios.

**Architecture:** Todo vive en `js/rosario.js` (`pasoRosario`). El paso `r-final` se divide en dos pasos de conclusión, `r-salve` y `r-letanias`, que se añaden a `orar.pasos` según lo que se elija. La elección se guarda con `guardar('pl-rosario-final', …)` y entra en la copia mediante `COPIA_AJUSTES` en `js/copia.js`.

**Tech Stack:** JavaScript sin framework (PWA), pruebas con Playwright (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-09-final-rosario-design.md`

## Global Constraints

- Clave de almacenamiento: `pl-rosario-final`, con valores `'salve'` o `'letanias'`. Si no hay valor, se usa `'letanias'`.
- Textos exactos: «Letanías», «Salve», «Pasar a la Salve», «Seguir con la Salve», «Continuar con las letanías», «Terminar».
- «Rezado hoy» (`pl-rosario[iso] = true`) y `contar('rosario-terminado')` se registran una sola vez, al entrar en la conclusión.
- `contar('letanias')` se mantiene al mostrar las letanías.
- Versión `v33` en `sw.js` y en todas las marcas `?v=` de `index.html` (hoy `index.html` sigue en `?v=32`).
- Sin estilos nuevos salvo que hagan falta. Se reutilizan `ov-prim`, `ov-sec`, `ov-btns` y `#ovSig`/`#ovAlt`.

## Review Focus

1. Tocar «Deshacer» con el quinto misterio ya terminado: deben volver «Deshacer» (en `#ovAlt`) y «Saltar». Cubierto en la Task 2, Step 2.
2. Llegar a la conclusión con «Saltar» sin haber tocado ninguna cuenta: debe marcar «Rezado hoy» igualmente.
3. Volver a pasar por la conclusión no debe duplicar pasos en `orar.pasos` (por ejemplo, letanías → Salve no debe ofrecer otra vez las letanías).
4. Cerrar el Rosario con la X durante las letanías: «Rezado hoy» ya debe estar marcado.
5. Con la elección guardada como `'salve'`, el flujo debe ser igual que el de antes (Salve → «Continuar con las letanías» / «Terminar»).

---

### Task 1: Versión coherente

**Files:**
- Modify: `index.html` (las 21 marcas `?v=32` pasan a `?v=33`)

- [ ] **Step 1:** Ejecuta `npx playwright test -g "números de versión"`. Esperado: FAIL (`?v=32` frente a `v33`).
- [ ] **Step 2:** Ejecuta `sed -i 's/?v=32/?v=33/g' index.html`.
- [ ] **Step 3:** Repite la prueba del paso 1. Esperado: PASS.
- [ ] **Step 4:** Haz commit con el mensaje «Versión v33 también en index.html».

### Task 2: Elegir la conclusión y el nuevo orden

**Files:**
- Modify: `js/rosario.js` (`abrirRosario`; ramas `r-m*` y `r-final` de `pasoRosario`)
- Modify: `js/orar.js:192` (la condición de `atras.hidden` cambia `'r-final'` por `'r-salve'`/`'r-letanias'`)
- Modify: `js/copia.js:12` (añadir `'pl-rosario-final'` a `COPIA_AJUSTES`)
- Test: `tests/app.spec.js` (describe «Orar»)

**Interfaces:**
- `#ovSig` siempre hace `paso(orar.i + 1)` (`js/orar.js:356`). Por eso, para elegir adónde lleva, hay que poner en `orar.pasos` el paso siguiente que corresponde.
- En `js/rosario.js`:
  - `const PASOS_ROSARIO = ['r-inicio','r-m0','r-m1','r-m2','r-m3','r-m4']`.
  - `finalElegido(): 'salve'|'letanias'` devuelve `guardado('pl-rosario-final', 'letanias')`.
  - `ponerConclusion(cual: 'salve'|'letanias'): void` hace `orar.pasos = [...PASOS_ROSARIO, 'r-' + cual]`.
- Pasos nuevos `r-salve` y `r-letanias`, que sustituyen a `r-final`.
  - Al entrar en el primero que se rece (`orar.i === 6`), se guarda `pl-rosario-final` con ese valor.
  - Si `!orar.rosario.rezado`, se marcan `rezado = true`, `pl-rosario[iso]` y `contar('rosario-terminado')`.

- [ ] **Step 1: Ajusta la prueba existente** «Santo Rosario: misterios del día, cuentas, ofrecimientos y Salve». Desde el bucle de 4 «Saltar», debe quedar así:
  - En el quinto misterio, pulsa `.rs-tap` 12 veces. Debe cumplirse `#ovSig` = «Letanías» y `#ovAlt` = «Salve».
  - Pulsa `#ovSig`. Debe cumplirse `#ovPaso` = «Letanías», `#ovSig` = «Pasar a la Salve» y que exista el botón «Seguir con la Salve». Se mantiene la comprobación de «Madre de Emaús» y de «Por Jesucristo, nuestro Señor. Amén.».
  - Pulsa «Seguir con la Salve». Debe verse `.rs-salve` con «Dios te salve, Reina y Madre de misericordia», con 0 botones «Continuar con las letanías» y `#ovSig` oculto.
  - Pulsa «Terminar». Debe verse «Rezado hoy», mantenerse «1 día» y cumplirse `await page.evaluate(() => localStorage.getItem('pl-rosario-final'))` = `'"letanias"'`.
- [ ] **Step 2: Nueva prueba** «Rosario: se propone lo último elegido, deshacer devuelve las cuentas y con prisa cuenta como rezado». Con `addInitScript`, pon `pl-rosario-final = '"salve"'`. Abre el DOMINGO, pulsa `.orar-rosario` y pulsa `#ovSig` 5 veces hasta el quinto misterio. Después:
  - Pulsa `.rs-tap` 12 veces. Debe cumplirse `#ovSig` = «Salve», `#ovAlt` = «Letanías» y que `.rs-deshacer` sea visible.
  - Pulsa `.rs-deshacer`. Debe cumplirse `.rs-tap b` = «Gloria», `#ovSig` = «Saltar», `#ovAlt` = «Deshacer» y que `.rs-deshacer` esté oculto.
  - Pulsa `.rs-tap` y después `#ovSig`. Debe verse `#ovPaso` = «Salve» y los botones «Continuar con las letanías» y «Terminar».
  - Pulsa «Continuar con las letanías». Debe cumplirse `#ovSig` oculto y que haya un solo botón «Terminar», sin «Seguir con la Salve».
  - Pulsa `#ovX`. Debe verse `.orar-rosario` con «Rezado hoy».
  - En un `page` nuevo, abre el Rosario y pulsa `#ovSig` 5 veces sin tocar cuentas. Así se llega con «Saltar» a la Salve, y debe verse `#ovPaso` = «Salve» (la elección guardada sigue siendo `salve`).
  - `errores` debe ser `[]`.
- [ ] **Step 3:** Ejecuta `npx playwright test -g "Rosario"`. Esperado: las dos pruebas FAIL.
- [ ] **Step 4: Implementación.**
  - **`abrirRosario`:** `ponerConclusion(finalElegido())`.
  - **Rama `r-m*`, solo `m === 4`:**
    - En cada `pinta()`, `ponerConclusion(finalElegido())`.
    - Con `n > 11`: `sig.textContent` = etiqueta de `finalElegido()` («Letanías»/«Salve»). `alt.textContent` = la otra, con `alt.onclick = () => { ponerConclusion(otra); paso(orar.i + 1); }`. Se muestra `.rs-deshacer` (un `button` pequeño con el texto «Deshacer», debajo de `.rs-tap`), que resta una cuenta y repinta.
    - Con `n <= 11`: `alt` = «Deshacer», como ahora, y `.rs-deshacer` oculto.
    - Los misterios 0 a 3 quedan sin cambios.
  - **`r-salve`:** es el contenido actual de `r-final`, sin marcar el rezado allí, más el registro común de la conclusión.
    - Si `!orar.pasos.includes('r-letanias')`: «Continuar con las letanías» (`ov-prim`, hace `orar.pasos.push('r-letanias'); paso(orar.i + 1)`) y «Terminar» (`ov-sec`).
    - Si no, solo «Terminar» (`ov-prim`).
    - `sig.hidden = true`.
  - **`r-letanias`:** la lista actual más el registro común.
    - Si `!orar.pasos.includes('r-salve')`: `orar.pasos.push('r-salve')`, `sig.textContent = 'Pasar a la Salve'`, y al final «Seguir con la Salve» (`ov-prim`, hace `paso(orar.i + 1)`) y «Terminar» (`ov-sec`).
    - Si no, `sig.hidden = true` y solo «Terminar» (`ov-prim`).
  - **`js/orar.js`:** oculta «Atrás» también en `r-salve` y `r-letanias`.
  - **`js/copia.js`:** añade `'pl-rosario-final'` a `COPIA_AJUSTES`.
- [ ] **Step 5:** Ejecuta `npx playwright test -g "Rosario"`. Esperado: PASS.
- [ ] **Step 6:** Ejecuta `npm test` completo (incluye axe). Esperado: todo PASS.
- [ ] **Step 7:** Haz commit con el mensaje «Rosario: elegir letanías o Salve al final; rezado al terminar los misterios».

### Task 3: Comprobación visual

- [ ] **Step 1:** Abre la app en móvil (390×844) con Playwright y captura tres pantallas: el quinto misterio terminado, las letanías (arriba y al final) y la Salve tras las letanías. Comprueba que los botones no se solapan y que «Deshacer» se lee como secundario.
- [ ] **Step 2:** Si hay que retocar estilos, hazlo en `css/app.css`, repite `npm test` y haz commit.
