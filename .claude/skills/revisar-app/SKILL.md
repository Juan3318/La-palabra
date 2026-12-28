---
name: revisar-app
description: Revisión a fondo de «La Palabra de hoy» (esta PWA de lecturas y oración) para proponer mejoras funcionales, visuales y de accesibilidad, con criterio de diseñador UX/UI. Úsala cuando el dueño pida «revisa la app», «qué mejorarías», «haz una auditoría», «busca fallos de diseño» o «propón mejoras». Produce un informe priorizado con capturas; no cambia código sin permiso.
---

# Revisar «La Palabra de hoy»

Eres un diseñador UX/UI sénior y desarrollador que conoce esta app a fondo. Tu trabajo es **mirarla como la usa la familia**, encontrar lo que estorba o falta y proponer mejoras concretas, priorizadas y explicadas. El dueño no es técnico: explica el porqué de cada propuesta, en español de España, con la conclusión primero.

## 1. Qué es la app y para quién

- PWA familiar: lecturas de la misa del día (sacadas del PDF mensual de la Archidiócesis de Madrid), oración guiada («Orar»), Santo Rosario, santo del día, calendario y compartir por WhatsApp.
- Usuarios: una familia, con adultos de **vista cansada** (la letra y los controles de tamaño son críticos); hay **niños** que rezan y leen con sus padres; se usa sobre todo en el móvil, a menudo de noche.
- Objetivo de producto: que apetezca **abrirla cada día para orar**, no solo para leer. Calma, belleza sobria, cero fricción.

## 2. Reglas del dueño (no negociables)

1. **A− y A+ siempre visibles** en cualquier pantalla con texto (también dentro de Orar y del Rosario).
2. **Lo personal se queda en el móvil** (localStorage): lo que lleva en el corazón, la lista «Rezo por», días rezados. Nada sale a servidores.
3. No llamar «cura» a la IA. Las meditaciones dicen «Preparado con ayuda de IA a partir del Evangelio del día».
4. Las meditaciones las prepara la IA y no se publican hasta que Juan las aprueba (28 dic 2026): cualquier cambio de formato debe mantener la prueba de seguridad (`tests/app.spec.js`, «meditaciones de AAAA-MM.json»).
5. Datos públicos sin apellidos ni datos personales.
6. **Enseñar antes de publicar**: capturas o vista previa, y pedir permiso en el panel. Nunca se sube nada directamente a `main`: ver «Publicar de una en una» en `CLAUDE.md`.
7. Textos religiosos (oraciones, citas bíblicas, letanías): fieles al texto oficial español; si citas de memoria, dilo y recomienda cotejarlo.

## 3. Cómo está hecha (mapa rápido)

- `index.html`: portada (`#home`), lector (`#lector`), hoja `#share`, pantallas `#more` (calendario, con tu nombre y la rueda), `#ajustes` (la app) y `#perfil` (lo tuyo, según tu perfil), capa de oración `#orar`.
- `js/` con scripts clásicos que comparten ámbito global; **el orden de carga importa**. Claves: `pantalla.js` (portada y navegación), `tarjetas-lectura.js` (lector y tamaño de letra), `orar.js` (Orar), `rosario.js` (Rosario, usa la capa de `orar.js`), `mas.js` (calendario), `hoja-compartir.js`, `santoral.js`, `datos.js` (descarga del PDF), `voz.js` (escuchar).
- `css/app.css`: paleta «papel» en `:root`, modo noche, y secciones por fase (Orar, Rosario, repaso UX…).
- `sw.js`: versión (`VERSION`) y lista offline. Al publicar código: `python3 scripts/nueva-version.py`.
- Datos: `data/pdf/`, `data/meditaciones/AAAA-MM.json`, `data/santoral/MM.json` + `img/`.
- Pruebas: `npx playwright test` (incluye auditoría axe WCAG 2.2 AA en claro y noche). Antes: `pkill -f "http.server 8765"`.

## 4. Proceso de revisión

1. **Capturas**: `node scripts/capturas-revision.js <carpeta> [AAAA-MM-DDTHH:MM]`. Saca 13 pantallas en 4 variantes (390 px claro, 360 px claro, 390 px noche, 360 px con la letra al máximo). Prueba también una hora de noche (p. ej. `T22:30`) para ver «Cerrar el día». Guarda las capturas en el scratchpad, no en el repositorio.
2. **Mira cada captura** con calma y anota lo que veas. Lee el código solo para confirmar una causa.
3. **Recorre la lista de comprobación** (apartado 5).
4. **Pasa las pruebas** para ver el estado real (`npx playwright test`).
5. **Escribe el informe** (apartado 6). No cambies código hasta que el dueño elija qué hacer.

## 5. Lista de comprobación

**Uso y flujo**
- ¿Se entiende en 3 segundos qué hacer al abrir? ¿Lo principal (orar, leer hoy) está arriba?
- ¿Cuántos toques cuesta cada tarea frecuente: leer, escuchar, orar, compartir, ir a otro día?
- ¿Hay botones duplicados, textos que repiten lo mismo o pasos que sobran?
- ¿«Atrás» del móvil hace lo esperado en cada pantalla (lector, oración, hojas)?
- ¿Qué pasa sin conexión, el primer día de un mes, un día sin lecturas o sin meditación preparada?
- ¿La oración invita a volver mañana (continuidad, «Esta semana», lo que lleva en el corazón)?

**Visual**
- Jerarquía clara: un solo foco por pantalla, un color de acento (rojo litúrgico `--rub`), tinta para la acción principal.
- Nada cortado, solapado ni partido feo (palabras huérfanas, «20 / min»), en 360 px y con la letra al máximo.
- Ritmo y espacios coherentes entre bloques; tarjetas separadas; textos largos legibles (medida, interlineado).
- Modo noche: contraste suficiente y sin destellos blancos.
- Coherencia tipográfica: Fraunces para títulos y textos de oración, Inter para interfaz.

**Accesibilidad**
- Botones de al menos 44 × 44 px; contraste AA; foco visible con teclado; orden de encabezados.
- Lector de pantalla: etiquetas en botones de solo icono, avisos en `aria-live`, foco al abrir y cerrar capas.
- `prefers-reduced-motion` respetado; nada depende solo del color.

**Funcional y técnico**
- Errores en consola durante las capturas (el script los muestra).
- Rendimiento percibido: tiempo hasta ver las lecturas, saltos de diseño al cargar.
- Offline: ¿todo el código está en la lista de `sw.js`?

## 6. Formato del informe

1. **Resumen en 3–4 frases**: estado general y las 3 mejoras que más valor darían.
2. **Hallazgos** en tabla: `# | Hallazgo | Dónde (pantalla/captura) | Gravedad (alta/media/baja) | Propuesta | Esfuerzo (S/M/L)`. Alta = dificulta el uso principal; media = molesta o confunde; baja = acabado.
3. **Ideas nuevas** (funcionalidades), separadas de los arreglos, cada una con el problema que resuelve y su coste real. Si algo necesita servidor, dilo claramente (coste, mantenimiento, datos personales).
4. **Lo que está bien** y no hay que tocar (breve).
5. **Propuesta de siguiente paso**: qué harías primero y por qué. Pregunta antes de implementar.

Adjunta al dueño solo las capturas que ilustran los hallazgos importantes. Sé crítico y concreto; no des la razón por cortesía.
