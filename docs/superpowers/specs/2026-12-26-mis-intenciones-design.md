# «Mis intenciones»: para rezar a solas

Bocetos aprobados por Juan el 26 dic 2026. Código: `js/intenciones.js` (datos) y `js/intenciones-ui.js` (pantallas). Pruebas: «Mis intenciones: pantalla» en `tests/app.spec.js`.

## La regla
**«Mis intenciones» es para rezar a solas; La capilla, para rezar con los demás.** Desde aquí no se avisa a nadie. Quien escribe algo íntimo tiene que saber, sin pensarlo, que nadie se entera.

## Por alguien, por un motivo, o por las dos cosas (Juan, 26 dic, tras probar la versión 123)
Una intención no tiene por qué ser por una persona. Con rellenar uno de los dos campos basta. En `pl-rezo`, la que solo tiene motivo lo guarda en `n` con `s: 1`: así la leen igual la oración, el Rosario y las copias, y se sabe que no es una persona (sin WhatsApp en «Rezo por»). Se descartó pasar a un solo campo libre sin nombres de la familia: Juan prefirió mantener la pantalla.

## Cómo es
1. **Sin intenciones**: el formulario a la vista: «Por alguien» y «Por un motivo». Los nombres de la familia son un atajo que rellena el campo («Carmen no recibe nada»); solo los ve quien es miembro y tiene conexión; seis de entrada y «Ver más».
2. **Con intenciones**: «Rezar ahora», la lista sin botones en las filas, «+ Añadir» arriba y «Doy gracias por».
3. **Los fallos** se dicen junto al botón, sin tapar lo escrito.
4. **Al tocar una**: dar gracias, cambiar o quitar. Dar gracias y quitar se pueden deshacer, sin límite de tiempo, hasta el siguiente cambio o hasta cerrar la hoja. Al cambiarla conserva su sitio y lo elegido para el Rosario.
5. **Rezar ahora**: una cada vez, sobre la pantalla de «Orar», con final. «Señor, te pido por…» si es por alguien; «Señor, te confío…» si es un motivo. No se guarda ni se cuenta. «Atrás» lleva a Hoy.

## Lo que se quitó
El desplegable «¿Es por alguien de la familia?» y la casilla «Decirle que le tengo presente». El servidor (`POST /api/presente`) y lo ya recibido siguen igual.

## Pendiente
Llevar «Te tengo presente» a La capilla, con su propio boceto. Hasta entonces no hay desde dónde enviarlo.
