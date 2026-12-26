# Peticiones en reposo: diseño

26 de diciembre de 2026. Juan ha aprobado el enfoque y que lo no respondido quede en reposo. **Juan aprobó los bocetos y este documento el mismo día**, con las propuestas de Claude incluidas. Plan: `../plans/2026-12-26-peticiones-en-reposo.md`.

## Para qué
Que en La capilla se rece por lo que sigue vivo, y que quien pidió recuerde dar gracias si ya llegó la respuesta. Sustituye a la «caducidad» del apartado 6 de `2026-12-12-comunidad-design.md` (retirar a los 14 días), que no llegó a programarse.

## Cómo funciona
1. A los **14 días** sin novedades, solo su autor ve «¿Seguimos rezando por esto?», al entrar en La capilla y dentro de la petición. Sin aviso al móvil y sin número en la barra.
2. Tres respuestas: **«Sí, seguid rezando»** (otros 14 días), **«Dar gracias»** y **«Retirarla»** (con la confirmación de siempre).
3. **Contar cómo va** renueva el plazo. Cambiar el texto, también.
4. Si pasan **7 días más** sin respuesta, queda **en reposo**: los demás dejan de verla; su autor la conserva con sus velas y novedades.
5. En reposo puede **volver a compartirla** (con los mismos destinatarios), dar gracias o retirarla.
6. A nadie se le dice que una petición ha pasado a reposo ni que su autor no contestó.

## Casos particulares
- Con un Rosario viviente o una novena en marcha por ella, ni se pregunta ni pasa a reposo. Los 14 días cuentan desde que terminan.
- Si hay varias por responder, en la entrada sale una cada vez, la más antigua.
- Volver a compartirla no envía aviso ni la vuelve a marcar como «Nueva» a quien ya la abrió: no es una petición nueva.
- La pregunta va debajo de «Deja aquí lo que traes»: primero se acoge (regla de La capilla).
- Quien abra un aviso o enlace antiguo de una petición en reposo ve lo mismo que si se hubiera retirado.
- Sin velas, la pregunta no dice cuántas hay.
- Las acciones de gracias no cambian.
- **La memoria de «Rezar juntos» se conserva** (añadido al hacer el plan): un Rosario o una novena ya terminados se siguen viendo aunque su petición esté en reposo. Es algo que ya se rezó entre todos.

## Al estrenarlo
Las peticiones que ya tengan 14 días reciben los 7 días de margen completos desde la publicación.

## Privacidad
El texto se conserva más tiempo que si se borrara, siempre cifrado y mientras la persona sea miembro, como ya dice la página de privacidad. Añadir una frase: «Si una petición lleva semanas abierta y no dices si seguimos rezando, pasa a reposo: solo la ves tú, hasta que la retires o vuelvas a compartirla.» Conviene que la vea el área jurídica con el siguiente repaso.

## Enfoques
- **Elegido: calcular el reposo por fechas.** Cada petición guarda cuándo se renovó por última vez, y el servidor decide al consultarla. No depende de una tarea nocturna que pueda fallar, y volver a compartir es solo cambiar una fecha.
- Descartado: una tarea que cambie el estado cada noche. Más piezas y más formas de quedarse a medias.
- Descartado: retirar (borrar) a los 14 días. Quien pasa un mal momento puede no entrar en semanas.

La regla vive en un solo sitio del servidor, junto a la de «quién ve qué» (`VISIBLE`, en `worker/peticiones.js`), porque ahí un error enseñaría lo que no debe. Afecta a la lista, el detalle, las velas, «Acompaña ahora», «Un rato por todos», el Rosario personal y las reacciones.

## Bocetos
En `img/reposo/`, de día, de noche y a 360 px con la letra al máximo: `1-entrada`, `2-si`, `3-peticion`, `4-mias` y `5-reposo`. Las capturas no llevan la barra de abajo, para que se lea todo.

## Fuera
Avisos al móvil para preguntar, plazos a elegir por cada persona y contar en el panel cuántas quedan en reposo.
