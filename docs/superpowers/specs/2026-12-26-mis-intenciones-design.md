# «Mis intenciones»: para rezar a solas

Bocetos aprobados por Juan el 26 dic 2026. Código: `js/intenciones.js` (datos) y `js/intenciones-ui.js` (pantallas). Pruebas: «Mis intenciones: pantalla» en `tests/app.spec.js`.

## La regla
**«Mis intenciones» es para rezar a solas; La capilla, para rezar con los demás.** Desde aquí no se avisa a nadie. Quien escribe algo íntimo tiene que saber, sin pensarlo, que nadie se entera.

## Una frase, con sus palabras (Juan, 26 dic; sustituye a «persona y/o motivo», de ese mismo día)
Se elige **Pido por** o **Doy gracias por** y se escribe la intención: «la salud de Pepa», «el examen de Luis», «tener más paciencia». No hay campos de persona y motivo ni nombres de la familia: Juan pidió simplificar tras varias maquetas. En `pl-rezo` la frase va en `n`; `m` (el motivo aparte) solo queda en las de antes y en las que se traen de La capilla, y se junta en la frase al cambiarlas.

## Cómo es
1. **Escribir, siempre arriba**: los dos botones, un recuadro y «Guardar». Se puede dar gracias directamente, sin haberlo pedido antes. Si se cierra sin guardar, lo escrito sigue ahí (ver «Lo que está a medias»).
2. **Debajo, las dos listas**, y «Rezar ahora» fijo abajo aunque la lista sea larga. Un solo botón destacado cada vez: «Guardar» al escribir; si no, «Rezar ahora».
3. **Los fallos** se dicen junto al botón, sin tapar lo escrito.
4. **Al tocar una**: «Ahora doy gracias por esto», cambiar o quitar. Dar gracias y quitar se pueden deshacer, sin límite de tiempo, hasta el siguiente cambio o hasta cerrar la hoja. Al cambiarla conserva su sitio y lo elegido para el Rosario.
5. **Rezar ahora**: una cada vez, primero lo que se pide y después lo que se agradece, con final. No se guarda ni se cuenta. «Atrás» lleva a Hoy.
6. **Lo agradecido** se borra solo al mes (10 dic).

## Lo que se quitó
El desplegable «¿Es por alguien de la familia?» y la casilla «Decirle que le tengo presente». El servidor (`POST /api/presente`) y lo ya recibido siguen igual.

El botón de WhatsApp de «Rezo por», en «Orar»: con una frase libre mandaría «La salud de Pepa, hoy he rezado por ti» (Juan, 26 dic).

## Pendiente
Hecho el 27 dic (A45): «Te tengo presente» es la tercera puerta de La capilla. Se elige a una persona, sin nadie marcado de antemano, y le llega solo «[nombre] te tiene presente en su oración».

## Lo que está a medias (Juan, 30 dic 2026, T105)
Lo encontraron Sesento y Ventio en su primera noche: si la app se cerraba, lo escrito se perdía, y al salir de «Cambiar» volvía el texto antiguo sin decir nada. Juan: «Arréglalo». Cambia la regla anterior, que lo conservaba solo «mientras la app está abierta». Es lo mismo que ya hacen «Pedir oración» y los eventos (T70).

- **Qué se guarda**: el texto, si es de pedir o de dar gracias, y la hora. En `pl-intencion-borrador`, uno para la intención nueva y otro por cada una que se está cambiando, con su frase de antes para saber cuál es.
- **Dónde y cuánto**: solo en este móvil, siete días desde la última letra. Lo caducado, y lo de una intención que ya no existe, se quita al abrir la app y al volver a ella (cerrada, una web no puede borrar nada). No entra en la copia de seguridad ni se envía.
- **Al volver a la nueva**: el texto en su caja y «Aquí sigue lo que estabas escribiendo.», con «Borrarlo».
- **Al tocar una con un cambio a medias**: «El cambio que estabas escribiendo sigue aquí, sin guardar.» y el botón «Seguir con el cambio» en lugar de «Cambiar», el primero. Dentro, «Dejarlo como estaba».
- **Al salir de un cambio sin guardarlo**: «El cambio en «…» sigue ahí, sin guardar.», para que no se dé por guardado (Sesento). Las frases largas se citan recortadas, para que el aviso no tape la lista.
- **En la lista**, debajo de esa intención: «Cambio sin guardar». Así se ve también si la app se cerró a mitad (Experiencio).
- **Se quita** al guardar, al borrarlo o al quitar la intención, también desde Orar. Si se da gracias por ella, la acompaña. «Deshacer» devuelve las dos cosas.
- Elegir «Doy gracias por» sin escribir nada no se recuerda.
