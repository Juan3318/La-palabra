# «Mis intenciones»: para rezar a solas

Bocetos aprobados por Juan el 26 dic 2026. Código: `js/intenciones.js` (datos) y `js/intenciones-ui.js` (pantallas). Pruebas: «Mis intenciones: pantalla» en `tests/app.spec.js`.

## La regla
**«Mis intenciones» es para rezar a solas; La capilla, para rezar con los demás.** Desde aquí no se avisa a nadie. Quien escribe algo íntimo tiene que saber, sin pensarlo, que nadie se entera.

## Cómo es
1. **Sin intenciones**: una sola pregunta a la vista, «¿Por quién o por qué quieres rezar?».
2. **Con intenciones**: «Rezar por ellos» («Rezar ahora» si solo hay una), la lista sin botones en las filas, «+ Añadir» arriba y «Doy gracias por».
3. **Añadir**: la misma pregunta y el motivo, si se quiere. Los nombres de la familia son un atajo que rellena el campo («Carmen no recibe nada»). Solo los ve quien es miembro y tiene conexión; seis de entrada y «Ver más».
4. **Al tocar una**: dar gracias, cambiar o quitar. Dar gracias y quitar se pueden deshacer, sin límite de tiempo, hasta el siguiente cambio o hasta cerrar la hoja. Al cambiarla conserva su sitio y lo elegido para el Rosario.
5. **Rezar por ellos**: una cada vez, sobre la pantalla de «Orar», con final. No se guarda ni se cuenta. «Atrás» lleva a Hoy.

## Lo que se quitó
El desplegable «¿Es por alguien de la familia?» y la casilla «Decirle que le tengo presente». El servidor (`POST /api/presente`) y lo ya recibido siguen igual.

## Pendiente
Llevar «Te tengo presente» a La capilla, con su propio boceto. Hasta entonces no hay desde dónde enviarlo.
