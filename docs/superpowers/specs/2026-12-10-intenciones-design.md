# Mis intenciones y mejoras de «Orar» (bloque 9)

Decisiones de Juan del 9 y 10 dic 2026 (detalle en `docs/mejoras-oracion.md`). Bocetos: https://claude.ai/artifact/5i8GaDW1SSRL9vKeZLq6R1

> La hoja «Mis intenciones» (punto 1) se rediseñó el 26 dic: `2026-12-26-mis-intenciones-design.md`.

## Qué cambia para quien usa la app

1. **Mis intenciones**: fila nueva en el bloque «Orar» de la portada («Mis intenciones · Pides por N · Das gracias por M»), de día y de noche. Abre una hoja con:
   - «Pido por»: cada intención (nombre y motivo) con «Dar gracias» y quitar.
   - «Doy gracias por»: lo agradecido, en dorado; se borra solo a los 30 días del agradecimiento.
   - Añadir: nombre (≤40) y motivo opcional (≤60). Nota: «Solo en este móvil. Entran en la copia de seguridad.»
   - El paso «Rezo por» de la oración lee y escribe la misma lista (sigue pudiendo añadir rápido) y muestra solo «Pido por».
2. **Lo que llevas hoy empieza en blanco cada día.** Dentro del mismo día se conserva. Lo escrito para concretar cada tema no se pierde.
3. **Lo de ayer**: encima de los temas, «Ayer pusiste en sus manos:» con lo de la última oración de los 7 días anteriores (no hoy), sin lo que ya era «Dar gracias». Cada fila: «Sigue» (vuelve a marcar ese tema hoy con su texto) o «Dar gracias» (marca «Dar gracias» hoy con ese texto); después, «Cambiar» deshace. Sin tocar, no pasa a hoy. En «Cerrar el día», las cosas de esta mañana llevan solo «Dar gracias».
4. **Animación de gratitud** en todo «Dar gracias»: brillo que recorre la fila, «Gracias, Señor» un instante, 6 chispas doradas que suben; vibración corta si el móvil la tiene. Con «reducir movimiento», solo el cambio de color y de texto.
5. **La noche (de 22:00 a 4:00) suma, no quita**: «Cerrar el día» es el botón principal y debajo siguen 2, 5 y 10 min, también después de haber orado o de cerrar el día.
6. **Rosario «Ofrecido por…»** al empezar: «Todas mis intenciones», «Elegir algunas» (casillas) o «Por los que rezamos este Rosario». Se recuerda la última opción. Sin intenciones (ni de la lista ni de hoy) no se pregunta.
   - Reparto sin repetir: con 5 o menos, una por misterio en orden; con más, grupos seguidos lo más iguales posible. El misterio sin intención muestra «Por los que rezamos este Rosario» y su petición fija (las 20 aprobadas).
   - «Una intención para cada misterio» (plegable): cada misterio dice qué lleva; al tocarlo se elige qué intenciones van en él (casillas). El reparto elegido se recuerda; una intención nueva va al misterio con menos; una borrada desaparece.

## Datos (todo en el móvil)

- `pl-rezo` sigue siendo la lista: `[{n, m, g?}]`, con `g` = fecha ISO del agradecimiento. Las copias antiguas valen tal cual. Clave de una intención: nombre y motivo normalizados (sin acentos ni mayúsculas).
- `pl-orar-temas-dia`: fecha a la que pertenecen `pl-orar-temas`; si no es hoy, los temas se vacían al abrir la oración.
- `pl-rosario-ofrece`: `'todas' | 'algunas' | 'nos'`; `pl-rosario-elegidas`: claves elegidas; `pl-rosario-reparto`: `{clave: 0..4}`. Los tres en la copia de seguridad (ajustes).
- Lo de hoy entra en el Rosario como intenciones con clave `t:<tema>`.

## Fuera de alcance

Recordatorios, compartir intenciones, sincronizar entre móviles, peticiones generadas en el momento.
