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

## Forma de trabajar

- Cada versión publicada lleva su `?v=N` (`scripts/nueva-version.py`); ver «Publicar cambios» en el README.
- Pruebas automáticas en `tests/app.spec.js` (Playwright y axe). Si un cambio rompe una prueba, se arregla el cambio, no la prueba.
- Planes y diseños en `docs/` y `docs/superpowers/`.
- Lo personal de cada usuario vive solo en su móvil. Lo que se comparte con la comunidad sigue el diseño de `docs/superpowers/specs/2026-12-12-comunidad-design.md`.
