# Mejoras de «Orar» y del Rosario (decisiones del 9 dic 2026)

Pendientes de diseño con bocetos y de plan. Orden acordado: 1) final del Rosario (ya con plan en `docs/superpowers/plans/2026-12-09-final-rosario.md`); 2) la noche y «lo de hoy» con dar gracias; 3) «Mis intenciones»; 4) ofrecimiento del Rosario.

## Problemas detectados
- De 21:00 a 4:00, si ya se ha orado, desaparecen los 2/5/10 minutos: la app quita opciones por la noche.
- Las cosas que «llevas en el corazón» no caducan: siguen ofreciéndose semanas después.
- Peticiones con tres nombres («Lo que llevas», «Rezo por», «Lo ofreces por») y solo editables dentro de la oración.
- Quien solo reza el Rosario no puede poner intenciones; el reparto entre misterios es automático y opaco.

## Decidido
1. **La noche suma, no quita.** «Cerrar el día» en primer plano; 2/5/10 min siguen disponibles debajo, también tras cerrar el día. Hora de noche: 22:00 fija (decidido el 10 dic).
2. **«Lo que llevas hoy» es solo de hoy.** La primera oración del día empieza sin marcar; dentro del mismo día se conserva. El texto concretado de cada categoría se recuerda si se vuelve a marcar.
3. **Lo de ayer, con «Sigue» o «Dar gracias».** Encima de las opciones, «Ayer pusiste en sus manos:» con cada cosa de la última oración (si fue en los últimos 7 días) y dos botones:
   - «Sigue»: vuelve a marcarla hoy con su texto.
   - «Dar gracias»: pasa a «Dar gracias · <texto>», y en «Rezo por» sale oración de gracias en vez de petición.
   - Sin tocar nada, no pasa a hoy. Lo que ya era «Dar gracias» no se vuelve a ofrecer. «Dar gracias» sigue siempre entre las opciones.
   - Lo mismo en «Cerrar el día» («Esta mañana pusiste en sus manos»).
4. **Animación de gratitud** (aprobada sin maqueta), al pulsar «Dar gracias» en cualquier sitio de la app:
   - Botón con brillo dorado de la llama y vibración suave de dos pulsos.
   - Seis a ocho chispas doradas que suben oscilando y se apagan (~1,2 s).
   - Brillo que recorre la fila; «Gracias, Señor» un instante; queda «Dar gracias · …» con tono dorado tenue.
   - Con «reducir movimiento»: solo brillo y cambio de texto, sin chispas. Nada de confeti.
5. **«Mis intenciones»** (apartado propio, desde el bloque «Orar» de la portada): personas y motivos duraderos; cada una puede pasar a «Doy gracias por» en vez de borrarse; lo agradecido se borra solo al cabo de un mes (decidido el 10 dic). La oración y el Rosario leen de aquí; en la oración se puede seguir añadiendo rápido. Requiere migrar `pl-rezo` y mantener la copia de seguridad compatible.
6. **Rosario: «Ofrecido por…» al empezar**: elegir todas o algunas intenciones y, opcionalmente, una por misterio. Depende de 5.


Bocetos (10 dic): https://claude.ai/artifact/5i8GaDW1SSRL9vKeZLq6R1 — portada de día y de noche, «Mis intenciones», «¿Qué llevas hoy?» con lo de ayer, Rosario «Ofrecido por…». Pendiente: cómo se reparten las intenciones entre los misterios.
