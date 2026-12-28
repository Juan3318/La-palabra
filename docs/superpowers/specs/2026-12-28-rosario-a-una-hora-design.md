# Rosario a una hora (T59)

Aprobado por Juan el 28 dic 2026 (A64, boceto «Rosario a una hora» del panel). Desarrolla la sección 7.4 de `2026-12-12-comunidad-design.md`.

**Qué es:** alguien propone un Rosario para un día y una hora. A esa hora cada uno reza en su casa, a su ritmo, y ve quién reza con él ahora.

## Reglas

1. **Convoca** cualquier miembro. Es una petición (texto, a quién va, con o sin nombre) con día y hora. Mismos pasos que el Rosario viviente: 1 por qué, 2 quién lo ve, 3 día y hora. Como mucho dos pendientes por persona.
2. **Horas:** en punto o y media, de 8:30 a 22:00 de Madrid, desde dentro de 15 minutos hasta dentro de 30 días. Fuera de ese horario el aviso previo no sonaría (silencio de 22:00 a 8:00).
3. **Misterios:** los cinco del día elegido, con las fiestas (los calcula la app, `misteriosDe`).
4. **Avisos:** la invitación, y uno 10 minutos antes a quien se ha unido. Nunca llevan el texto.
5. **Se entra** desde la hora hasta una hora después, unido o no. Se puede terminar con calma: se cierra a la hora y media, y hasta entonces quien lo dejó a medias lo sigue viendo en «Rezar juntos» y en Hoy.
6. **Se ve quién reza ahora, nunca quién falta.** Antes de la hora se ven los unidos; desde la hora, esa lista ya no se enseña: solo quién está rezando. La app avisa cada 25 s; quien lleva 75 s sin avisar deja de verse.
7. **Si está solo:** «De momento eres el primero». Al terminar solo se dice que ha rezado con otros si alguien rezaba a la vez que él.
8. **Intenciones:** cualquiera que lo vea puede añadir la suya, aunque no pueda a esa hora.
9. **Al cerrar solo queda cuántos rezaron.** Se borran quiénes y las intenciones añadidas. Si no rezó nadie, el Rosario se borra y la petición sigue: no se señala.
10. **Quien convoca puede quitarlo** antes de la hora. Se avisa a los unidos y la petición sigue en La capilla.
11. Sin red a mitad del Rosario se sigue rezando: solo deja de actualizarse quién acompaña, y se dice.

## Piezas

- `migrations/0018_rosario_hora.sql`: `rosarios_hora` y `rosario_hora_gente`. Las dos van en la copia de seguridad.
- `worker/horas.js` y rutas `/api/horas`. Tarea programada nueva a los minutos 20 y 50 (10 minutos antes de cada hora posible).
- `js/capilla-hora.js`: pantallas `hora`, `hora-rezar`, el paso 3 y las líneas de «Rezar juntos» y de Hoy.
- Presencia por consulta periódica, sin conexión permanente: basta para una familia y cabe en el plan gratuito.

## Cambios tras la revisión de Versiono (28 dic 2026)

Lo escrito en la intención se conserva al unirse o al reabrir; la invitación en espera se borra si quien convoca se da de baja; no se promete un aviso que no llegará; si la lista falla, se dice; quien ya lo ha rezado no vuelve a ver «Entrar a rezar».

**Por decidir con Juan:** si quien convoca se da de baja o da gracias antes de la hora, qué se dice a los unidos. Y el tope de dos Rosarios, que se salta si se convocan varios en el mismo instante.
