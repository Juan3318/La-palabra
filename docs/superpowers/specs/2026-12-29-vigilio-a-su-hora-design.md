# Vigilio, a su hora y también de noche (T94 y T95)

Estado: **aprobada la opción 1 por Juan el 29 de diciembre de 2026 (A106)** y construida.

Tres cambios al construirla:

- **La mañana empieza a las 4:52 UTC, no a las 3:30**, con intentos a las 4:53 y a las 5:31 (5:53 y 6:31 en Madrid en invierno; una hora más en verano). La copia se hace a las 3:47 UTC, y `/api/salud` da 25 horas antes de decir que falta. Con el horario que se propuso primero (3:53 y 4:53), la ronda de la mañana habría dado por buena la copia de la víspera.
- **Una ronda anterior a la última publicación no cuenta**: hay algo nuevo que mirar.
- Las franjas se calculan en UTC (noche desde las 23:00; mañana desde las 4:52), así que el cambio de hora no les afecta.

En verano, la noche empieza para Vigilio a la 1:00 de Madrid; en invierno, a medianoche. Si una ronda falla, los intentos que quedan vuelven a mirar, y cada uno puede enviar un correo: cinco como mucho antes del desayuno. Con los retrasos que se han visto (hasta dos horas), la ronda de la mañana puede llegar cuando la familia ya ha abierto la app; las lecturas las cubre la de noche. Si una ronda no puede comparar con lo publicado, cuenta como hecha: ha mirado todo lo demás, y la comparación la hace la siguiente.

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
| Noche (T95), de 23:00 a 4:52 UTC | 23:07, 0:07, 1:07 | 0:07, 1:07, 2:07 | 1:07, 2:07, 3:07 |
| Mañana, desde las 4:52 UTC | 4:53, 5:31 | 5:53, 6:31 | 6:53, 7:31 |
| Mediodía y tarde | como hoy | 12:41 y 19:37 | 13:41 y 20:37 |

- Antes de mirar, el proceso pregunta a GitHub si ya hay una ronda buena desde el comienzo de esa franja (`actions: read`, que ya tiene). Si la pregunta falla, mira: mejor dos veces que ninguna.
- Coste: no se paga nada, pero con el repositorio en privado sale del cupo de 2.000 minutos al mes, el mismo de las publicaciones (A81). Unos 2 minutos de GitHub por ronda y 1 por intento de sobra. De los 2.000 al mes, unos 330 para las rondas con hora, frente a los 180 de hoy. Quedan unos 1.670 para publicar: a unos 18 minutos por publicación con su ronda (media del 28 y el 29 de diciembre), unas 90 al mes, tres al día. En diciembre, hasta el día 29, hubo 172. Si el cupo se agota y no hay pago configurado, GitHub para a la vez las publicaciones y a Vigilio.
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
