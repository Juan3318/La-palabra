# Versión 169: tres mejoras pequeñas (A153)

Salen de la revisión de la 168. Juan las aprobó el 1 de enero de 2027.

## T143. Que nadie espere en la puerta sin que Juan lo sepa

La T133 puso un tope de seis avisos al día para «pide entrar». Si alguien de fuera los gasta, una solicitud de verdad no suena.

- **Qué hace:** una vez al día, entre las 10:00 y las 14:00 de Madrid, si alguien lleva 12 horas o más esperando, suena un aviso.
- **A quién:** solo a quien administra La capilla, y según lo que haya elegido en sus avisos (con «Nada», no suena).
- **Qué dice:** «Hay una persona esperando para entrar en La capilla.» o «Hay 3 personas esperando para entrar en La capilla.» Sin nombres ni correos. Al tocarlo se abre «Administrar».
- **Cuándo para:** cuando se da paso o se rechaza a todos. Si no, vuelve al día siguiente.
- **Qué se guarda:** un contador en `topes` (persona que administra, acción «avisar-espera», día y número). Se borra a los dos días, como los demás. No hay tabla ni dato nuevos sobre quien espera: se cuenta con lo que ya se guarda.
- **Retoques de Privadio:** cuenta solo a quien lleva 12 horas o más; el aviso caduca a las 4 horas; si no espera nadie, no se apunta nada; llega también con «Solo lo que me piden a mí».
- **Por qué 12 horas:** quien acaba de pedir entrar ya ha sonado con su nombre; sin la espera, sonaría dos veces seguidas.

## T141. Volver a La capilla con «Atrás»

- Desde La capilla, «Más», un día del calendario: el primer «Atrás» vuelve al calendario y el segundo, a la entrada de La capilla. Cerrarlo con Escape hace lo mismo.
- Si con el calendario abierto se toca «Hoy», «Compartir» u otra cosa, manda lo que se ha tocado.
- Leer, La capilla, Hoy: no queda un «Atrás» que no hace nada.

## T142. Dos avisos que se vean mejor

- La línea tras «Amén» pasa de 13 a 16 puntos y con más contraste. Crece con A+.
- «Guardada…» sale a la izquierda del marcador, a su altura, y no tapa la frase.
- Al guardar al final de Orar, el propio botón dice «La tienes en «Guardadas»», y el lector de pantalla lo dice. No hay aviso flotante: quedaba debajo de la pantalla de Orar.
