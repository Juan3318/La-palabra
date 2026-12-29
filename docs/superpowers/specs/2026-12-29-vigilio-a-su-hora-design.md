# Vigilio, a su hora y también de noche (T94 y T95)

Estado: **propuesta. Juan la decide en el panel (A106).** Nada construido.

## Qué pasa hoy

Las tres rondas con hora las lanza GitHub (`schedule` en `.github/workflows/vigilio.yml`), que no garantiza la hora y a veces se salta una. Lo visto el 29 de diciembre, hora de Madrid:

| Tenía que mirar | Miró |
|---|---|
| 6:23 | No salió |
| 12:41 | 14:43 |
| 19:37 | 20:09 |

Las rondas que siguen a una publicación salen siempre, al momento. El hueco está en los días sin publicaciones: nadie comprueba las lecturas de hoy antes de que la familia abra la app.

## Opción 1, la recomendada: varios intentos y que valga el primero

- Cada ronda se pide a GitHub varias veces, separadas. La primera que sale, mira. Las siguientes ven que ya está hecha y terminan sin abrir la app.
- GitHub usa la hora UTC. Con estas horas no hay que distinguir verano e invierno, y ninguna cae antes de medianoche:

| Ronda | Intentos (UTC) | En Madrid, invierno | En Madrid, verano |
|---|---|---|---|
| Noche (T95), de 0:00 a 4:30 | 23:07, 0:07, 1:07 | 0:07, 1:07, 2:07 | 1:07, 2:07, 3:07 |
| Mañana, de 4:30 a 9:00 | 3:53, 4:53 | 4:53, 5:53 | 5:53, 6:53 |
| Mediodía y tarde | como hoy | 12:41 y 19:37 | 13:41 y 20:37 |

- Antes de mirar, el proceso pregunta a GitHub si ya hay una ronda buena desde el comienzo de esa franja (`actions: read`, que ya tiene). Si la pregunta falla, mira: mejor dos veces que ninguna.
- Coste: gratis. Unos 2 minutos de GitHub por ronda y 1 por intento de sobra. De los 2.000 al mes, unos 330 para las rondas con hora, frente a los 180 de hoy.
- En invierno la primera de la noche puede salir a las 0:07 y no a la una, como pidió Juan: las lecturas ya han cambiado, así que sirve igual.
- Límite: no promete la hora exacta, y si GitHub falla entero no sale ninguna.

## Opción 2: que lo lance Cloudflare

- Cloudflare ya hace a su hora la copia de la noche, y podría lanzar las rondas en punto.
- Necesita una llave de GitHub guardada en Cloudflare, con permiso para poner en marcha procesos del repositorio. Quien la consiguiera podría lanzar también los demás, como el de publicar o el de las claves de los avisos. Caduca y hay que renovarla: si se olvida, Vigilio se para. La crea Juan.
- La miraría Segurio antes de construirla.

## Por qué la 1

Lo que importa es que alguien mire antes de que la familia abra la app, no el minuto. La opción 1 lo consigue sin una llave nueva y sin que nadie tenga que acordarse de renovarla. Si después de dos semanas sigue saltándose rondas, se pasa a la 2.

## Pruebas, al construir

- «¿Ya está hecha esta ronda?»: sin rondas, con una buena, con una fallida (se vuelve a mirar), con la pregunta a GitHub fallida.
- Las franjas en invierno, en verano y en los dos días del cambio de hora.
- La ronda tras cada publicación mira siempre.
- Una ronda lanzada a mano mira siempre.

## Lo que no resuelve

Que el resultado de cada ronda llegue al panel (T97). Propuesta: que lo recoja la ronda diaria del jefe de proyecto, que ya lee el último resultado, y que el correo siga solo para cuando algo falle.
