# Rosario viviente: catálogo de requisitos (borrador)

Toma de requisitos con Juan, 22 de diciembre de 2026. Estado: **requisitos de usuario cerrados el 22 dic 2026** (RU-01 a RU-10 y RNF-01). Aquí solo hay **requisitos de usuario** (RU), con sus criterios de aceptación. Cuando estén todos se traducirán a requisitos funcionales (RF), no funcionales (RNF) y técnicos (RT), y Juan los aprobará antes del boceto.

Formato de cada requisito: *Como [persona], quiero [qué], para [para qué]*, seguido de los **criterios de aceptación**, que son las condiciones que se comprueban para darlo por cumplido.

Marco que ya estaba decidido (diseño de comunidad, apartado 7): quien convoca propone el Rosario viviente por una intención y lo envía como una petición (a toda la familia, a un grupo o a personas elegidas). Los invitados se unen y suman su intención. Se aplican las reglas de La capilla: siempre verdad, nunca señalar lo que falta ni quién falta, nada que exija.

## RU-01. Recibir el misterio al unirse

*Como persona invitada a un Rosario viviente, quiero que la app me diga qué misterio me toca al unirme, para no tener que decidir y poder rezar enseguida.*

Criterios de aceptación:
- Con un solo toque («Me uno») recibo el siguiente misterio libre, en orden (1.º, 2.º, 3.º…).
- Veo cuál es y su texto.
- Puedo cambiarlo por otro misterio libre.
- Nunca me toca uno que ya tiene otra persona, salvo en la segunda vuelta (RU-03).
- Quien convoca recibe el primero.

## RU-02. Tamaño del Rosario: 5 o 20 misterios

*Como persona que convoca un Rosario viviente, quiero elegir si es de 5 misterios o el Rosario completo de 20, para que encaje con el número de personas a las que invito.*

Criterios de aceptación:
- Elijo entre dos botones grandes: «Un Rosario (5 misterios)» y «El Rosario completo (20 misterios)». No hay otros tamaños (decidido: 10 no tiene sentido en la tradición del Rosario).
- Viene propuesto el tamaño que encaja con los invitados: 5 si son menos de 10 personas, 20 si son 10 o más.
- Con 5 misterios, viene propuesta la serie del día (como en el Rosario personal) y puedo cambiarla.

## RU-03. Cuando no cuadran personas y misterios

*Como persona invitada, quiero poder unirme siempre a un Rosario viviente, y poder rezar más de un misterio si quiero, para que nadie se quede fuera y entre todos lo completemos.*

Criterios de aceptación:
- Si todos los misterios tienen a alguien, recibo uno en segunda vuelta (empezando por el 1.º) y veo con quién lo comparto: «Rezas el 1.º misterio junto con Ana».
- Al terminar mi misterio, si quedan libres, se me ofrece otro sin insistir: «¿Quieres rezar otro misterio?».
- Nunca se muestra cuántos faltan a los invitados. Al cerrar se dice lo rezado («Entre todos habéis rezado 17 misterios»), nunca lo que falta.
  - **Cambio (Juan, 23 dic):** se muestra a todos el avance en positivo, «3 de 5 misterios rezados», con todas las cuentas dibujadas: las rezadas encendidas y las demás muy tenues. Nunca «faltan» ni quién reza cada una.

## RU-04. Si alguien no reza su misterio a tiempo

*Como persona invitada que no ha podido rezar su misterio, quiero que nadie me lo quite ni me lo reproche, para volver cuando pueda sin sentirme mal.*

Criterios de aceptación:
- Cada misterio tiene un tope: **la mitad del plazo del Rosario**, contando solo el tiempo de día (RU-05). Pasado ese tope, el misterio sigue siendo mío y además se ofrece a los demás. (Primero se habló de 2 días fijos; Juan lo cambió a un porcentaje del plazo al decidir RU-05.)
- No recibo ningún aviso por no haberlo rezado.
- Si otra persona lo reza antes, veo: «Este misterio ya lo ha rezado Ana; puedes rezarlo igualmente o elegir otro».

## RU-04b. Pedir ayuda para terminarlo

*Como persona que convoca, quiero pedir ayuda para terminar el Rosario cuando se atasca, para que se complete pronto sin señalar a nadie.*

Criterios de aceptación:
- Veo cuántos misterios quedan por rezar, nunca de quién son. (Juan lo revisó y lo confirmó el 28 dic 2026, A75.)
- Con un botón, «Pedir ayuda para terminarlo», ofrezco a la vez todos los pendientes a los invitados, sin esperar a la mitad del plazo.
- Quienes tenían esos misterios los conservan y pueden rezarlos.
- Los invitados reciben una invitación en positivo, nunca una que diga quién falta: «Ana pide ayuda para terminar el Rosario por su madre. ¿Rezas un misterio más?».
- Puedo pedir ayuda como mucho una vez al día.

## RU-05. Plazo del Rosario

*Como persona que convoca, quiero que por defecto el Rosario dure un día y poder cambiarlo, para que me acompañen hoy en lo que pido.*

Criterios de aceptación:
- Viene propuesto «Un día». Puedo elegir «Tres días», «Una semana» o «Elegir fecha». En pantalla no se habla de horas.
- **La noche no cuenta**: el tiempo del Rosario solo avanza de 8:00 a 22:00 (el mismo horario en que suenan los avisos). «Un día» son 24 horas de día, así que puede durar algo más de un día y medio de calendario.
- Por eso siempre veo la hora real de cierre: «Termina el jueves a las 12:00».
- Un misterio parado se ofrece también a los demás al cumplirse la mitad del plazo (RU-04).
- Con 20 misterios, una línea suave sugiere más tiempo («Con 20 misterios suele venir bien más tiempo»). Decide quien convoca.
- Puedo alargar el plazo una vez, antes del cierre.
- Al llegar el cierre, o al completarse antes, el Rosario se cierra y todos los que se unieron reciben un único aviso con lo rezado, nunca con lo que falta: «Entre todos habéis rezado 17 misterios por la madre de Ana» o «¡Rosario completo! Entre todos habéis rezado los 20 misterios por la madre de Ana».
- Al cerrarse, quien convoca puede pasar su intención a «Dar gracias».

## RU-06. Ver que otros rezan conmigo

*Como persona que reza en un Rosario viviente, quiero ver que otros rezan conmigo, para sentirme acompañada sin que nadie quede señalado.*

Criterios de aceptación:
- Veo quién se ha unido: «Rezan contigo: Ana, Luis, María y 6 más». Unirse no es lo mismo que haber rezado. Con más de tres, «Ver a todos» abre la lista por orden de llegada (28 dic 2026, A60).
- **Un Rosario que crece**: solo se dibujan las cuentas de los misterios ya rezados, que se van encendiendo. Las que faltan no se dibujan (Juan eligió este término medio frente a las cuentas apagadas, que señalarían lo que falta).
- Veo mi propio misterio y su estado («Rezado» o «Cuando puedas»). Solo lo veo yo.
- Nunca veo quién ha rezado o no su misterio, ni cuántos faltan. Quien convoca ve solo el número de los que quedan (RU-04b).
- Si se convocó sin nombre, no se revela quién lo convocó.

## RU-07. Mi intención en el Rosario

*Como persona invitada, quiero añadir mi propia intención al Rosario y poder cambiarla o retirarla, para que se rece también por lo que llevo sin perder el control de lo que escribo.*

Criterios de aceptación:
- Al unirme se me ofrece añadir una intención, sin obligación. Puedo añadirla después.
- Elijo con mi nombre o sin él («Alguien de la familia»).
- Todos los que rezan la ven.
- Puedo cambiarla o retirarla mientras el Rosario esté abierto. Cambiarla no avisa a nadie. Retirarla la borra para todos.
- **Una intención nueva avisa** (Juan, 2 ene 2027, A158 y A159; antes no avisaba a nadie): a quienes se han unido, a quien lo convoca y a quien lo pidió (también si lo convocó otra persona por su petición), nunca a quien la escribe. «Ha llegado una intención nueva al Rosario que pidió Ana. Queda en manos de María 🌹»; a quien lo pidió, «…a tu Rosario». Dice dónde, nunca qué ni quién. Sale en la vuelta de la hora, nunca en el momento de escribir (para no delatar a nadie), como mucho una vez cada 3 horas, nunca de noche ni con el Rosario cerrado; a las 8:00 se vuelve a mirar y, si se retiró, no suena. Dentro, su rosa brilla en la corona y en la lista con «Intención nueva» hasta que vuelves pasada una hora de verla. Lo ya visto se guarda solo en el móvil, y el servidor contesta por horas en punto, para que no se pueda saber a qué hora se escribió (Privadio y Segurio). En las novenas, igual y sin la rosa: «…a la novena de Navidad. La rezamos juntos estos días.»; en la de una intención, «…a la novena que pidió Ana» o «…a tu novena». El Rosario a una hora no entra: ya tiene su aviso (Juan, 2 ene 2027).
- Al cerrarse el Rosario ya no se puede cambiar.
- Las mismas reglas que las peticiones: cifrada, como mucho 280 caracteres.
- **Todas las intenciones tienen el mismo peso**, también la de quien convoca: mismo tamaño, mismo icono, misma letra. Ninguna va en el centro ni como título. La de quien convoca va la primera solo porque llegó la primera.
- **Forma visual (decidida por Juan en el boceto, 22 dic): corona de rosas.** Una rosa igual por cada intención, unidas por una corona verde; en el centro, María («Todas en manos de María»), no una intención. El Rosario se llama «Rosario de la familia», con «Lo inició Ana» como dato pequeño. Descartadas: velas en un altar (la vela ya significa en La capilla que alguien ha rezado por tu petición) y medallas (no dicen «intención» por sí solas). La figura de María es **el dibujo en línea que aportó Juan** (22 dic, hecho por él con IA; las condiciones de uso de la herramienta las ha revisado él): María de perfil, con la mirada baja, aureola y manos juntas en oración. Va en el centro de la corona en trazo dorado sobre el fondo oscuro, sin la rama de flores del original. Original y versión recortada en `img/rosario-maria-original.jpg` y `img/rosario-maria-centro.png`. Sustituye a la silueta de la Reina de la Paz que dibujé yo, que no convenció. La misma María, más grande y con un resplandor suave, es la imagen de la portada del Rosario viviente en lugar de la vela (Juan, 22 dic): la vela sigue siendo el símbolo de La capilla («alguien ha rezado por ti»). Antes de publicar, que la vea el párroco, como se hizo con la foto de la capilla.
- El cierre habla de todas: «Entre todos habéis rezado 17 misterios por vuestras intenciones».
- **Visto bueno de Juan** (corregido el 31 dic, A139) al dibujo de María y a los 20 misterios (ver `2026-12-22-rosario-pinturas.md`).
- La **invitación** sí lleva como titular la intención de quien convoca («Por mi madre, que la operan el jueves» · Lo pide Ana), porque explica por qué te invitan (Juan, 22 dic). Dentro del Rosario, una vez unido, todas las intenciones pesan igual.

## RU-08. Dónde y cómo se reza mi misterio

*Como persona invitada, quiero rezar mi misterio en La capilla y que Hoy me recuerde con discreción que lo tengo, para unir mi oración con la de la familia sin mezclar mi oración personal.*

Criterios de aceptación:
- El misterio se reza **dentro de La capilla**, el lugar de recogimiento. Hoy sigue siendo la oración personal (decisión de Juan de diciembre, confirmada el 22).
- En Hoy aparece una línea discreta, «Tienes un misterio en La capilla», que lleva allí con un toque. Sin cuenta atrás ni prisa. Desaparece al rezarlo o al cerrarse el Rosario.
- Se reza con la escena del misterio (imagen y frase del Evangelio), las cuentas que se iluminan al tocarlas (Padrenuestro, diez Avemarías y Gloria) y las intenciones alrededor.
- El texto de las oraciones está a un toque, para quien no las sabe.
- Al terminar, mi cuenta se une al Rosario de la familia (RNF-01) y se enciende una vela en la petición de quien convocó.
- Un cierre que tranquiliza: «Tu misterio está rezado. Ana ya sabe que la acompañas.» (Si se convocó sin nombre: «…Quien lo pidió ya sabe que le acompañas.»)

## RU-09. Avisos al móvil

*Como persona de La capilla, quiero que el móvil me avise solo de lo importante del Rosario viviente, para enterarme sin sentir presión.*

Criterios de aceptación (se respetan siempre la elección de avisos de cada uno, «Todo», «Solo lo que me piden a mí» o «Nada», y la noche de 22:00 a 8:00):

| Momento | Aviso al móvil | Texto |
|---|---|---|
| Me invitan a un Rosario | Sí | «Ana te invita a rezar un Rosario por su madre 📿» |
| Alguien ofrece un Rosario por mi petición | Sí, también con «Solo lo que me piden a mí» | «Ana ofrece un Rosario por lo que pides 📿» (28 dic 2026, A76) |
| Alguien se une a mi Rosario (a quien convoca) | Sí, agrupado: como mucho uno cada 3 horas | «Ana se ha unido a tu Rosario»; «Ana, Luis y 2 personas más se han unido a tu Rosario» (con nombres desde el 28 dic 2026, A60) |
| Mi misterio sigue sin rezar | **Nunca** | — |
| «Pedir ayuda para terminarlo» | Sí, como mucho una vez al día | «Ana pide ayuda para terminar el Rosario por su madre. ¿Rezas un misterio más?» |
| El Rosario se cierra o se completa | Sí, uno solo, a todos los que se unieron | «Entre todos habéis rezado 17 misterios por la madre de Ana» |
| Termina un Rosario que otra persona ofreció por mi petición | Sí, aunque no me haya unido; con 0 misterios, no | «Entre todos hemos rezado 5 misterios por ti 📿» (28 dic 2026, A76) |
| Alguien añade o cambia su intención | No | — |

- Nunca se dice quién falta.
- Como mucho dos Rosarios abiertos a la vez por persona que convoca, para que no se acumulen las invitaciones.

## RU-10. Ofrecer mi Rosario personal por lo que vive la familia

*Como persona de La capilla que reza el Rosario sola desde Hoy, quiero poder ofrecerlo por lo que pide o agradece la familia, para que mi oración personal también acompañe.*

Criterios de aceptación:
- Solo para quien está en La capilla. Es opcional: se puede saltar con un toque y seguir como siempre.
- Al empezar el Rosario personal se ofrece, en dos grupos: «Pedimos por» (🙏, las cinco peticiones más recientes que puedo ver y «Ver todas») y «Damos gracias por» (🙌, las tres más recientes y «Ver todas»). Además, «Por todas las intenciones de la familia» y «Solo por lo mío» (lo de siempre).
- Puedo elegir una, varias o todas.
- Al terminar: en cada petición elegida se enciende mi vela; en cada acción de gracias elegida se pone mi reacción «🙌 ¡Gracias a Dios!» (si no la había puesto); con «Por todas», mi vela se enciende en todas las peticiones abiertas, como la vela por todas de «Un rato por todos».
- No se crea ningún aviso nuevo: quien pidió o dio gracias recibe lo de siempre (la vela o la reacción). Nada se inventa.
- Une un poco Hoy con La capilla; Juan lo acepta porque es opcional y no saca de la oración personal (22 dic).
- Cubre el resto del hallazgo 2 de la auditoría de finalidad.
- **Antes de empezar, la app pregunta cómo rezarlo (Juan, 22 dic):** «¿Cómo quieres rezar el Rosario hoy?» con dos opciones del mismo tamaño:
  - **«Rezarlo yo»**: sigue el Rosario personal de siempre, con la oferta de arriba (por qué peticiones o acciones de gracias, por todas o solo por lo mío). Por defecto es privado: nadie ve que lo rezas; solo llega la vela o la reacción de lo que elijas.
  - **«Rezarlo con la familia»**: lleva a La capilla. Si hay un Rosario viviente abierto al que puedo unirme, lo propone primero («Unirme al Rosario de la familia»); si no, o si prefiero, «Convocar un Rosario» con su paso de tamaño y plazo.
  - La pregunta solo sale a quien está en La capilla; a los demás se les abre el Rosario como hasta ahora. **La app recuerda la última elección** y no vuelve a preguntar cada día; junto al Rosario queda a la vista un enlace pequeño para cambiarla («Rezarlo con la familia» / «Rezarlo yo») (Juan, 22 dic). La elección se guarda solo en el móvil.

## Requisitos no funcionales

### RNF-01. Muy visual y que enamore

*Abrir el Rosario viviente debe dar ganas de rezar: belleza, luz y movimiento suave, no listas ni formularios.* Juan lo pide expresamente («muy, muy visual, encantador, que quiera rezar el Rosario»).

Ideas propuestas para el boceto (por decidir):
- El Rosario que crece, con cuentas de luz cálida. Al completarse aparece la cruz y se ilumina entero un momento.
- Al terminar tu misterio, tu cuenta brilla, sube y se engarza con las demás.
- Una imagen para cada misterio, con pinturas clásicas de dominio público, comprobando la licencia de cada una.
- El mismo lenguaje visual que La capilla: fondo oscuro y cálido, lámpara y luz de vela.
- Accesible: con «Reducir movimiento», sin vuelos; todo lo visual se dice también con palabras para el lector de pantalla.
- Coste: la animación y las imágenes suman alrededor de una sesión de trabajo.

## Siguiente paso

Juan decide (22 dic) que no hace falta un catálogo aparte de requisitos funcionales, no funcionales y técnicos: se derivan al preparar el boceto y el plan de programación. El boceto hace de punto de control: en él Juan elige también la forma visual (RU-07, RNF-01).
