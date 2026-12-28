# Consultar la Biblia desde la app (T51)

Aprobado por Juan el 28 dic 2026 (A50).

## Qué hace
- Al final de cada lectura, «Leer más en la Biblia» abre su libro y su capítulo.
- En «Más», «La Biblia»: tres libros para empezar (Marcos, Lucas y Salmos) y, debajo, los 71 que ofrece la web, en tres grupos.
- Se abre en la web de la Conferencia Episcopal (CEE), fuera de la app, que se queda donde estaba. Sin conexión, se dice y no se abre nada.

## Por qué enlaces y no el texto
El aviso legal de la CEE (comprobado el 28 dic 2026, apartados 3.4 y 5.5) prohíbe copiar o distribuir sus contenidos sin autorización escrita. No dice nada en contra de enlazar. Tener la Biblia dentro exigiría pedirles permiso.

## La numeración de los salmos
La misa numera los salmos como la Biblia latina; la web de la CEE, como la hebrea. El salmo 22 de la misa es allí el «23 (22)», y su marca en la página es `#cap23 (22)`. `marcaSalmo` hace el cambio, con los casos especiales: 9, 113 A y B, 114-115 y 146-147.

## Reglas
- Si no se reconoce la cita, no sale el botón: mejor nada que un sitio equivocado.
- Judas, Filemón, Abdías, 2 Juan y 3 Juan abren su página, sin marca de capítulo.
- Las direcciones están en `js/biblia.js`. Comprobadas el 28 dic 2026: las 71 páginas responden. Si la CEE las cambia, solo hay que tocar ese fichero.

## Cambio del 28 dic 2026 (A59)

El botón sale también en «Todo seguido», al terminar cada lectura con cita (versión 139). Juan leía así y no lo encontraba. «Compartir esta lectura» sigue solo en «Por lecturas».
