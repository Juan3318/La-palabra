# Plan de actuación (9 dic 2026)

> **Documento histórico.** El plan vivo está en https://claude.ai/artifact/9GimKJ7tcfghbatLYTFai7 (27 dic 2026).

Hoja de ruta de lo acordado. Cada bloque se publica por separado: así un fallo en uno no bloquea los demás y la familia recibe mejoras poco a poco.

## Orden y dependencias

| # | Bloque | Depende de | Tamaño | Quién interviene |
|---|---|---|---|---|
| 1 | Final del Rosario (Salve / letanías) | — | Pequeño. Plan listo | Claude |
| 2 | Prueba de enlaces en móviles reales | — | Muy pequeño | Juan + un móvil Android |
| 3 | Iconos en lugar de fotos | — | Pequeño | Claude |
| 4 | Mis eventos (crear, editar, borrar; calendario y portada) — **hecho (v35)** | 3 | Medio | Claude; Juan revisa bocetos |
| 5 | Compartir y recibir eventos (uno o varios por WhatsApp) — **hecho (v35), falta probar en móviles** | 2, 4 | Medio | Claude; Juan prueba en móviles |
| 6 | Pasar las fechas actuales al móvil de Juan y quitarlas de la web | 5 publicado | Pequeño | Juan importa y comprueba; Claude borra |
| 7 | Oración breve el día del evento | 4 | Pequeño | Claude; Juan revisa las plantillas |
| 8 | Reescribir el historial del repositorio | 6 publicado | Pequeño, delicado | Juan autoriza; Claude ejecuta |
| 9 | Mejoras de «Orar» y «Mis intenciones» — **hecho (v36)** | — | Medio | Claude; Juan revisa bocetos |

El bloque 2 solo necesita a Juan unos minutos y puede hacerse en paralelo al 1 y al 3. El 9 puede adelantarse si la noche molesta mucho, porque es independiente.

## Bloques

**1. Final del Rosario.** Plan en `docs/superpowers/plans/2026-12-09-final-rosario.md`. Corrige también la versión `?v=` de `index.html`.

**2. Prueba de enlaces. Hecha el 9 dic 2026 en iPhone (Safari 27.2); Android sin probar.** Resultado: el enlace de WhatsApp abre Safari, no la app instalada; el evento llega tanto por «#e=» como por «?e=» al tocar el texto o la tarjeta (una vez, con solo «#», no llegó, sin causa clara); el portapapeles funciona (leer pide «Pegar»). *Decisión:* el enlace lleva el evento por las dos vías (base64url, «?e=…#e=…»); la app lee primero «#». Coste aceptado: GitHub ve en sus registros internos el nombre y la fecha al abrirse el enlace. Recibir es igual en todos los móviles: si se abre dentro de la app, se añade directamente; si se abre en el navegador, «Copiar y abrir La Palabra» y, en la app, «Añadir el evento recibido».

Planteamiento original: Página mínima y desechable, fuera de la app. Comprueba en iPhone y en Android qué ocurre al tocar un enlace de WhatsApp: si se abre la app instalada o el navegador, y si el portapapeles funciona con un toque. *Punto de decisión:* según el resultado, recibir es un toque (los dos móviles) o dos toques en iPhone («Copiar y abrir La Palabra» → «Añadir el evento recibido»).

**3. Iconos en lugar de fotos.** Vela para aniversarios de fallecimiento, tarta para cumpleaños, aureola para santos, anillos para aniversario de boda, estrella para otra celebración. Se quitan las fotos del código, de las tarjetas y de la imagen para WhatsApp. Las fotos de los santos del santoral no cambian.

**4. Mis eventos.** Tipos: cumpleaños, santo, aniversario de fallecimiento, aniversario de boda, otra celebración. Campos: tipo, nombre, fecha (día y mes), año opcional (para «hace N años») y nota o dedicatoria opcional. Se guardan solo en el móvil (`pl-eventos`) y entran en la copia de seguridad. Se mantienen la tarjeta del día, los avisos previos (7 días para aniversarios, 2 para cumpleaños y santos) y las marcas del calendario. *Punto de decisión:* bocetos de las pantallas «Añadir evento» y «Mis eventos» antes de programar.

**5. Compartir y recibir.** El evento viaja dentro del enlace, en la parte que no llega a ningún servidor (`#…`). Se puede compartir uno o varios a la vez; quien lo recibe ve la lista, desmarca lo que no quiera y añade. Si ya tiene el evento, no se duplica.

**6. Migración de las fechas actuales.** Claude prepara un enlace de importación con las 14 fechas actuales y sus dedicatorias, y lo da por el chat: nunca se guarda en el repositorio. Juan lo abre en su móvil y comprueba que están todas. Solo entonces se borran `data/familia/` (JSON y fotos), sus pruebas y la documentación. Aviso a la familia: desde esa versión, el calendario solo muestra lo que cada uno añade o recibe. **Hecho en v39 (11 dic 2026):** Juan importó las 14 fechas en su móvil; `data/familia/` borrado y pruebas con fechas inventadas.

**7. Oración del día del evento.** En la portada: «Hoy es el cumpleaños de Ana · Rezar por ella ›». Al tocar, una oración de tres líneas como máximo, compuesta en el móvil con la plantilla del tipo de evento y la frase del Evangelio del día, sin inteligencia artificial en el momento. *Punto de decisión:* Juan revisa las plantillas.

**8. Reescritura del historial.** Elimina de todas las versiones anteriores `data/familia/` y los datos personales de la documentación, con `git filter-repo`. **Hecho el 11 dic 2026:** `data/familia/` fuera de todas las versiones y nombres reales sustituidos por inventados (también en los mensajes de los cambios), en las 16 ramas. Copia previa entregada a Juan. Pendiente: pedir a GitHub que borre sus copias en caché.
- Exige subir forzando la rama principal (`main`): necesita autorización expresa de Juan en ese momento.
- Otras ramas o copias del repositorio quedarían desfasadas y habría que borrarlas o rehacerlas.
- GitHub puede conservar un tiempo las versiones antiguas en caché o en peticiones de cambio cerradas. Para borrarlas del todo hay que pedírselo al soporte de GitHub.

**9. Mejoras de «Orar».** Por este orden: la noche suma; «lo de hoy» con «Sigue» / «Dar gracias» y la animación; «Mis intenciones»; ofrecimiento del Rosario.

## Riesgos

- **iPhone y enlaces.** Si recibir exige dos toques, parte de la familia puede no completarlo. Mitigación: la prueba del bloque 2 antes de diseñar, y textos muy guiados.
- **Pérdida de fechas.** Si alguien cambia de móvil sin copia de seguridad, pierde sus eventos. Mitigación: recordar la copia al añadir los primeros eventos.
- **Orden de publicación.** Si el bloque 6 se publica antes que el 5, la familia pierde el calendario sin poder recibir las fechas. El 6 va siempre después.
- **Historial.** La reescritura es irreversible en la práctica: antes se descarga una copia completa del repositorio para Juan.

## Idea aparcada: voz propia en la app (11 dic 2026)

Juan prefiere la voz del vídeo (Piper, `es_ES-davefx-medium`) a la del móvil. Decidió no hacerlo de momento.
Si se retoma: generar los audios por adelantado en GitHub Actions, guardarlos fuera del historial (adjuntos de una
release) y usar la voz del móvil como respaldo. Empezar por las meditaciones (texto propio, ~5 MB/mes).
Las lecturas tienen derechos de la Conferencia Episcopal: consultar antes de publicarlas en audio.
