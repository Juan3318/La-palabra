# La Palabra de hoy: instrucciones para Claude

App web instalable (PWA) de lecturas y oración para la familia y la comunidad de fe de Juan. Juan dirige el proyecto; su experiencia técnica es limitada: explica en español claro qué haces y por qué.

## Para qué existe la app

Ayudar a la familia de fe a mantener la fe y la ilusión, a descansar en los brazos de Dios, a orar y a compartir. La app es el medio, no el fin. Cada decisión se juzga por eso.

## La experiencia de uso va primero (regla de Juan, 12 dic 2026)

Toda función nueva o cambio visible se diseña pensando en la experiencia (UX/UI) desde el principio, no al final:

1. **Recorridos completos, no pantallas sueltas**: la primera vez, el uso normal, y los estados vacío, de carga, de error, sin conexión y de espera. Si algo pide permiso al móvil (avisos, portapapeles), decide en qué momento se pide y por qué ahí.
2. **Criterios de la app**: sosiego, no obligación (nada de rachas, puntos ni reproches; nunca se señala lo que falta ni quién falta); sencillez antes que cantidad; compartir lo que une; empujar hacia fuera, no retener en la pantalla.
3. **Pensada para los mayores de la familia**: textos cortos y concretos, botones grandes (mínimo 44 px), nada que dependa de un gesto sin botón alternativo, instrucciones guiadas en iPhone.
4. **Accesibilidad WCAG 2.2 nivel AA**, como en `docs/revision-accesibilidad.md`: contraste, lector de pantalla, letra ampliada (A− / A+), modo noche y movimiento reducido. Toda pantalla nueva se comprueba en claro y en noche, a 360 px y con la letra al máximo (`scripts/capturas-revision.js`).
5. **Bocetos antes de programar** cuando cambia lo que se ve, y Juan los revisa. Cuando el cambio es grande, prueba con dos o tres familiares (uno mayor) antes de construir.
6. **Revisión UX al cerrar cada fase** con la herramienta del proyecto `revisar-app` (`.claude/skills/revisar-app`).

### Probar y comprobar (guía de experiencia, aprobada por Juan el 27 dic 2026)

Cada función se recorre como lo harían **seis personas** (Juan, 29 dic 2026): Sesento, la mayor; Ventio, el joven; Nuevo, que entra por primera vez; Tormento, que llega en un mal momento; Paz, que llega en paz; y una persona muy religiosa, que conoce bien las oraciones. Las coordina Experiencio (`.claude/agents/experiencio.md`). Si hay que elegir, gana la mayor.

Antes de publicar, cada cambio que se ve responde a **ocho preguntas**. Si una falla, no se publica sin que Juan lo sepa:

1. ¿Se entiende en tres segundos qué hacer?
2. ¿Están resueltos vacío, cargando, error y sin conexión?
3. ¿Se conserva lo escrito si algo falla?
4. ¿«Atrás» vuelve a donde se espera?
5. ¿Se ve bien de día, de noche, en un móvil estrecho y con la letra al máximo?
6. ¿Algún texto suena a reproche, a tarea o a informática?
7. En La capilla, ¿acoge antes de pedir y termina en paz?
8. ¿Coincide con lo acordado en el catálogo funcional?

Si hay una animación, se pregunta a Juan si respeta «Reducir movimiento»: lo decide en cada caso.

## La capilla es un lugar donde descansar (regla de Juan, 18 dic 2026)

Todo lo que se haga dentro de La capilla se orienta a una persona que llega cargada con su día y necesita **soltar** lo que lleva, **agradecer** lo que le pasa y **sentirse acompañada**. Se diseña pensando en su psicología, como lo haría un buen acompañante:

1. **Acoger antes de pedir nada**: lo primero es calma y presencia (la lámpara del Santísimo, siempre encendida), no botones ni listas.
2. **Ayudar a soltar y a agradecer** con pocas palabras y sin esfuerzo; que nada exija ni juzgue.
3. **Que se sienta escuchada y acompañada**: cada gesto termina con una respuesta que tranquiliza («Ya no lo llevas solo»).
4. **Invitar a quedarse a rezar**, con cosas que tienen principio y fin (como «Un rato por todos»); nunca retener mirando la pantalla.
5. **Despedir en paz, con alegría y con ganas de volver.**
6. **Siempre verdad**: nunca se inventan datos para aparentar compañía.

La experiencia de uso es lo primero: cada pantalla de La capilla se revisa con esta mirada antes de darla por buena.

## Proponer, no solo ejecutar (regla de Juan, 13 dic 2026)

En cada fase, Claude propone por iniciativa propia mejoras que sirvan al propósito de la app, sin esperar a que Juan las pida. Cada propuesta dice a qué parte del propósito sirve (fe e ilusión, descansar en Dios, orar, compartir), cuánto cuesta y si choca con algún criterio. Se proponen pocas y bien pensadas, y se marcan como propuesta hasta que Juan decide. Lo descartado se anota para no volver a proponerlo.

## Avisar cuando algo choca con un acuerdo (regla de Juan, 26 dic 2026)

Si Juan pide algo que contradice una decisión ya tomada, Claude se lo dice **antes de hacerlo**: qué se acordó, cuándo, y qué cambiaría. Después decide Juan, y la decisión nueva se anota donde estaba la antigua. Vale también para lo que propone Claude: antes de proponer, se comprueba en `docs/`.

## Todo se autoriza en el panel, y después se documenta (regla de Juan, 27 dic 2026)

1. **Lo que necesita el visto bueno de Juan se le pregunta en el [panel](https://claude.ai/artifact/9U7BhNKYqkuvRRcow32bLQ), en «Decidir»**, con las opciones y la recomendación. También el permiso para publicar cada pull request. En el chat solo se le avisa de que lo tiene allí.
2. **Una vez aprobado, se actualiza la documentación** en la misma respuesta: el plan, el registro de decisiones, el documento que cambie y el panel. Hasta entonces no se da por cerrado.
3. **El panel es el único sitio donde Juan responde y opina** (28 dic 2026): decisiones, comentarios y resultado de sus pruebas. En el chat Juan da las instrucciones y avisa con «mira el panel». Si algo llega por el chat, Claude lo anota en el panel. Cada comentario se contesta allí, con lo que se ha hecho.

## Cuándo se llama a cada agente (Juan, A97, 29 dic 2026)

Sus instrucciones están en `.claude/agents/`. Si no pasa nada de esto, no se llama a nadie: cada uno gasta uso del plan de Juan. Quien construye no se revisa a sí mismo.

| Qué pasa | A quién |
|---|---|
| Un cambio pequeño que la familia nota y que no viene de Experiencio | Miran el boceto **antes** de construir Sesento, una o dos personas afectadas y después Experiencio (A117, 30 dic 2026) |
| Un cambio grande que la familia nota y que no viene de Experiencio. Si hay duda, es grande | Las seis personas y después Experiencio, también antes de construir |
| Un boceto que guarda o enseña datos | También Privadio, antes de construir: qué se guarda, quién lo ve y cuándo se borra (T101) |
| Una versión está terminada | Versiono y Textio, siempre. Textio la mira con la encíclica (A138): en corto si no toca nada de ella, y a fondo si cambia el uso de la IA, la forma de orar, los datos o el trato a las personas. Si después se arregla algo, vuelve a mirar ese arreglo **antes** de pedir permiso a Juan (T96) |
| La versión cambia qué se guarda o quién ve algo | También Privadio |
| La versión cambia la entrada, los permisos o el servidor | También Segurio |
| La versión cambia una pantalla o un aviso | Las personas afectadas y después Experiencio |
| Hay textos nuevos que se rezan | Textio, antes que Juan |
| Un boceto cambia el uso de la IA o la forma de orar | También Textio, con la encíclica (A135). El responsable es Juan |
| Se ha publicado una versión, y cada lunes | Documentio |
| Cada lunes, para la reunión con Juan | Se lee la tabla de riesgos de Segurio: los altos que siguen abiertos y qué falta (T100). No hace falta llamarlo |
| Se cierra una fase | Las seis personas y después Experiencio, con `revisar-app`. Textio repasa la encíclica (A135) |
| El primer lunes de mes | Segurio y Privadio |
| Vigilio avisa de un fallo | A nadie: se busca la causa y se prepara el arreglo |

Un fallo urgente no espera al boceto ni a las personas: lo miran después. Las pruebas y Versiono no se saltan nunca; la encíclica, en ese caso, se mira justo después.

**Las seis personas miran los bocetos con el modelo más barato** (A119, 30 dic 2026): al llamarlas para un boceto se pone `model: "sonnet"`. Cuando recorren la app (una versión terminada, el cierre de una fase, las noches de Experiencio) siguen con el modelo de siempre. Experiencio, Versiono, Segurio, Privadio, Textio y Documentio no cambian.

**Los agentes miran, no cambian** (A115, 30 dic 2026). Un bloqueo (`.claude/hooks/solo-mirar.mjs`) les impide subir, publicar o enviar nada, y escribir fuera de la carpeta temporal. Vale para todos los de `.claude/agents/`, también para uno nuevo. Si un agente necesita estropear algo para probarlo, lo hace en una copia en la carpeta temporal. No es una caja fuerte: un programa puede escaparse, y entonces el bloqueo avisa de que el proyecto ha cambiado. Ese aviso llega a Juan.

## Una ronda cada vez, por turnos (Juan, A109, 30 dic 2026)

Cada respuesta de Juan en el panel pone en marcha una ronda del jefe de proyecto. Para que no coincidan varias haciendo lo mismo, el turno se apunta en `avisos/turno`, en la base de datos del panel:

1. **Lo primero es mirar el turno.** Si dice `trabajando` y la hora de `caduca` no ha pasado, la ronda se retira sin hacer nada.
2. **Si está libre o caducado, se coge**: `estado: "trabajando"`, `tarea`, `desde` y `caduca` (45 minutos), con la versión recién leída (`ifVersion`). Si el guardado falla, otra se ha adelantado: se retira.
3. **Si hace falta más tiempo, se renueva `caduca`** antes de que llegue.
4. **Al terminar, primero se deja `libre` y después se vuelve a mirar** lo que Juan haya contestado. Si hay algo nuevo, se coge otra vez. En ese orden: al revés, una respuesta podría quedarse sin nadie.
5. **Lo urgente no espera turno**: esa ronda hace solo el arreglo urgente.

## Las tres reglas del jefe de proyecto (Juan, A108, 30 dic 2026)

1. Una conversación no se cierra hasta que lo pendiente está en el panel.
2. Una tarea no está hecha hasta que está probada, publicada, con su rama borrada y documentada.
3. Cada lunes dice a Juan cuántas ramas quedan abiertas y de qué son.

Además (Juan, 30 dic 2026, T108): **el panel se pone al día en cada paso de una publicación**, no al final. Al recibir el permiso, al empezar a publicar y cuando Vigilio la ha visto en la app.

## Sin tiempos muertos (regla de Juan, 27 dic 2026)

Mientras queden tareas aprobadas en el plan, siempre hay una en marcha. Si una espera a Juan o a una publicación, se empieza la siguiente, en el orden aprobado. No cambia lo demás: nada se publica sin su visto bueno, y lo que no está aprobado no se construye.

## Publicar de una en una (regla de Juan, 25 dic 2026)

Todo lo que entra en `main` se publica solo y llega a toda la familia. Como puede haber varias sesiones trabajando a la vez:

1. **Nunca se sube nada directamente a `main`**, ni siquiera un arreglo pequeño. Cada tarea va en su rama y entra por pull request. **Única excepción**: la tarea programada de cada mes sube y publica sola el PDF de las lecturas, con sus pruebas pasadas y respetando la regla 3. **Las meditaciones no** (Juan, 28 dic 2026): la IA las prepara, y no se publican hasta que Juan las lee y las aprueba en el panel. El día que no tenga una aprobada sale el texto fijo.
2. **Juan decide cuándo se publica**: Claude no fusiona una pull request sin que Juan lo pida para esa en concreto.
   **Antes de decidir, Juan ve la revisión del equipo en el panel** (29 dic 2026), de forma muy visual: quién la ha mirado y qué dice, qué ha encontrado, qué se ha arreglado y qué queda, capturas, las ocho preguntas y las pruebas. Siempre la miran Versiono, Textio con la encíclica (A138, 31 dic 2026) y las pruebas; Experiencio, si cambia lo que se ve; Privadio, si se guardan o enseñan datos; Segurio, si cambian la entrada, los permisos o el servidor; Textio, además, lee los textos que se rezan. De quien no la mira se dice por qué. Va en `publicacion.revision` de `datos.json`; sin revisión terminada, el panel no ofrece publicar.
3. **Una publicación cada vez**: antes de fusionar, comprobar que «Probar y publicar» no está en marcha ni en cola. Si lo está, esperar a que termine: GitHub guarda un solo turno de espera, y otra subida cancela la que aguarda.
4. **El número de versión se pone al final**: justo antes de fusionar, traer `main` a la rama, ejecutar `scripts/nueva-version.py` y repetir las pruebas. Si `main` se mueve después, se repite este paso.
5. **Al resolver un conflicto se conservan las dos partes.** Si dos decisiones de Juan se contradicen, se le pregunta.
6. **Publicado es cuando se ve en la web**: se comprueba que lapalabradehoy.org sirve la versión nueva (`sw.js`) antes de decir que está publicada. La dirección antigua (GitHub Pages) ya no se actualiza.
7. **Al publicar una versión, la siguiente ya está propuesta** (Juan, 1 ene 2027). En la misma ronda se deja en `publicacion` de `datos.json` qué entra en la próxima, con la clave de cada tarea y por qué esas (`trae`, `porque`, `resumen`), y la idea de la que va detrás (`siguiente`). Si alguna tarea no está aprobada, la carta para construirla va en «Decidir» y su clave en `publicacion.carta`. Nunca se deja «Sin empezar» con la lista vacía. Proponer no es construir: se sigue esperando el sí de Juan.

## Dónde está cada cosa

Estos documentos mandan sobre lo que diga una conversación antigua. Si un documento y la app no coinciden, no se elige: se anota como diferencia y se pregunta a Juan. Solo los puede abrir Juan (y Claude con su cuenta).

| Qué | Dónde | Se actualiza cuando cambia |
|---|---|---|
| Panel | https://claude.ai/artifact/9U7BhNKYqkuvRRcow32bLQ | Siempre |
| Plan y tareas (T1, T2…) | https://claude.ai/artifact/9GimKJ7tcfghbatLYTFai7 | Una tarea, su orden o su fecha |
| Registro de decisiones | https://claude.ai/artifact/6KM5ouCLyCbJBoP4BAeLCm | Juan decide algo |
| Catálogo funcional | https://claude.ai/artifact/Hj2f9C8LTm9rPKdwMG5nvp | Lo que hace una función o sus reglas |
| Guía de experiencia | https://claude.ai/artifact/HuAwBakJiUmXNm2JJ76QDw | Cómo se diseña |
| Arquitectura y datos | https://claude.ai/artifact/KLwJmYGCnrJDrR7XrGCKBe | Piezas, datos o seguridad |
| Operación y copias | https://claude.ai/artifact/3DB2oxYpnEQ8YLCTevgTnS | Copias, publicación, claves o averías |
| Ficha del proyecto | https://claude.ai/artifact/BM4c9vEndZRuL4pQdiU5Fv | Propósito, alcance o riesgos |
| Guía de uso para la familia | https://claude.ai/artifact/PjK5uDP8nXL3RwckqVwbnT | Algo que ve la familia. Capturas: `scripts/capturas-guia` |

## Forma de trabajar

- Cada versión publicada lleva su `?v=N` (`scripts/nueva-version.py`); ver «Publicar cambios» en el README.
- Pruebas automáticas en `tests/app.spec.js` (Playwright y axe). Si un cambio rompe una prueba, se arregla el cambio, no la prueba.
- Planes y diseños en `docs/` y `docs/superpowers/`.
- Lo personal de cada usuario vive solo en su móvil. Lo que se comparte con la comunidad sigue el diseño de `docs/superpowers/specs/2026-12-12-comunidad-design.md`.
