# «A solas con Él»: diseño

**Aprobado por Juan el 25 dic 2026.** Código: `js/a-solas.js`. Pruebas: `tests/a-solas.spec.js`.

## Para qué
Un rato privado en La capilla para soltar lo que se lleva dentro, callar y recibir una Palabra. Cubre lo que uno no quiere contar a nadie: hasta ahora, todo en La capilla pasaba por los demás. «Orar» parte del Evangelio del día; esto parte de cómo llega cada uno, y casi todo es silencio.

## Reglas que no se negocian
1. Lo escrito no sale nunca de la pantalla: ni en el móvil, ni en el historial, ni en el servidor, ni en el recuento. Solo en memoria.
2. Se borra al ponerlo en sus manos, al salir, con «atrás» y al cerrar la app. Salir borra sin preguntar.
3. Nada de inteligencia artificial ni análisis de lo escrito. La Palabra depende solo de la opción tocada.
4. Sin reloj en el silencio y sin avisos para volver.
5. Funciona sin cuenta y sin conexión.

## Decisiones
- **Con cuenta, la familia primero** (Juan, 25 dic): «A solas con Él» va debajo de los tres botones, en la misma tarjeta y en claro, tras «O si lo prefieres, en privado:».
- **La lámpara de la entrada es solo para quien tiene cuenta** (Juan, 25 dic). Sin cuenta: cabecera de siempre, la tarjeta solo con «A solas con Él», «Y si quieres, con la familia» y la invitación entera. La lámpara sí aparece durante el silencio, para todos.
- «Deja aquí lo que traes» va siempre primero: ni los avisos ni las puertas suben por encima.
- «Volver a mi día, en paz» lleva a Hoy; × y «atrás» vuelven a La capilla.
- El formulario de la familia se abre vacío, aunque hubiera algo a medias.
- **Se explica en dos sitios**: la frase del botón y la de «¿Cómo llegas hoy?». Sin pantalla de bienvenida: sería un paso más para quien llega cargado.
- Recuento anónimo: solo `a-solas`, al abrirlo.

## «Llegar en paz» (Juan, 28 dic 2026, A48)
- «En paz» y «Con gratitud» van primero; las demás siguen en su orden.
- Al terminar, en esas dos, «Orar con el Evangelio de hoy» (cinco minutos) ocupa el sitio de «Quedarme un poco más», que vuelve si hoy no hay lecturas. En paz se ofrece «Rezar un rato por todos», solo si hay por quién; con gratitud, «Dar gracias con la familia».
- Lo de la familia sale solo dentro de La capilla. Si hay por quién rezar lo dice la entrada (`cap.rato`): durante «A solas con Él» no se pide nada a la red.
- Desde Hoy, «Volver a mi día» deshace un solo paso del historial. En la versión 133 deshacía dos y podía sacar de la app.

## Cómo se hace, y qué se descartó
Usa la capa de «Orar» (`#orar`) con sus propias escenas. Se descartó añadir pasos a `paso()` de `js/orar.js` (guarda lo que llevas y pinta los puntos y la vela: habría que esquivarlo) y una pantalla nueva (repetiría el cierre, el foco y el tamaño de letra).

## Para todos
Se estrenó solo en el iPhone de Juan y se abre a todos por decisión suya (25 dic): ya no hay que activarlo. En la portada, las velas del día, «te tiene presente» y las puertas con novedades quedan para todos debajo de «Deja aquí lo que traes». La privacidad se explica en `privacidad/index.html`, en la hoja `#privacidad` y en `docs/texto-legal-capilla.md`:

> «A solas con Él» no necesita cuenta. La app no guarda ni envía lo que escribes: se borra al ponerlo en sus manos o al salir. Solo contamos, de forma anónima, que se ha abierto.

## Límites conocidos
- El teclado del iPhone solo se puede imitar en las pruebas. La pantalla se ajusta una vez, con el teclado asentado; recolocarla con cada tecla la hacía parpadear (25 dic).
- El teclado y el dictado son del móvil: la app no controla lo que hacen con lo que se escribe.
- Al cambiar de app se tapa la hoja, pero no se puede garantizar que el iPhone no guarde antes la miniatura.
- La pantalla solo se mantiene encendida en los móviles que lo permiten.
