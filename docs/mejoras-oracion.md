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

## Rosario: reparto de intenciones y peticiones de fe (decidido el 10 dic)

- Al empezar, «Ofrecido por…»: «Todas mis intenciones», «Elegir algunas» o «Por los que rezamos este Rosario». Queda marcada la última elección; sin intenciones apuntadas no se pregunta y se usa la tercera.
- Cada misterio recibe intenciones repartidas lo más igualado posible, sin repetir. El que se queda sin ninguna muestra la petición fija de ese misterio, bajo el rótulo «Por los que rezamos este Rosario».
- El reparto se ve y se cambia en «Una intención para cada misterio»; se recuerda mientras esas intenciones existan.
- Peticiones fijas (20), en plural, preparadas con las reglas de `scripts/meditaciones-instrucciones.md` y revisadas por Juan antes de publicar. Nada se genera en el móvil ni sale de él.

### Borrador de las 20 peticiones (pendiente de revisión)

**Gozosos**
1. Anunciación: Que, como María, sepamos decir «sí» a lo que Dios nos pida, aunque no lo entendamos todo.
2. Visitación: Que llevemos alegría a quien nos necesita y sepamos acompañar sin esperar nada a cambio.
3. Nacimiento: Que hagamos sitio a Jesús en nuestra vida y lo reconozcamos en lo pequeño y lo sencillo.
4. Presentación: Que pongamos en manos de Dios lo que somos y lo que más queremos.
5. Niño perdido y hallado: Que, cuando sintamos a Dios lejos, no dejemos de buscarlo: Él siempre se deja encontrar.

**Luminosos**
1. Bautismo: Que recordemos que somos hijos amados de Dios y vivamos con esa confianza.
2. Caná: Que, como María, sepamos llevar a Jesús lo que nos falta y esperar de Él lo mejor.
3. Anuncio del Reino: Que nuestro corazón se abra a la Palabra y se convierta un poco más cada día.
4. Transfiguración: Que en los días oscuros no perdamos de vista la luz de Cristo.
5. Eucaristía: Que en la Eucaristía encontremos la fuerza para cada día.

**Dolorosos**
1. Oración en el huerto: Que en la angustia sepamos rezar como Jesús y confiar en el Padre.
2. Flagelación: Que no nos falte fuerza en el dolor y sepamos aliviar el de los demás.
3. Coronación de espinas: Que soportemos con paciencia la incomprensión y no devolvamos mal por mal.
4. Cruz a cuestas: Que llevemos nuestra cruz de cada día sin desanimarnos y, como el Cireneo, ayudemos a otros con la suya.
5. Crucifixión: Que nunca dudemos del amor de Dios, que nos ha amado hasta el extremo.

**Gloriosos**
1. Resurrección: Que la alegría de Cristo resucitado venza nuestros miedos y tristezas.
2. Ascensión: Que vivamos con los pies en la tierra y el corazón puesto en el cielo.
3. Pentecostés: Que el Espíritu Santo nos dé valor para vivir y compartir nuestra fe.
4. Asunción: Que María nos acompañe en el camino y nos ayude a llegar a la casa del Padre.
5. Coronación de María: Que confiemos en la intercesión de María, Madre y Reina, en todo lo que vivimos.
