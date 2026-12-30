# El Rosario termina por las intenciones del Papa (T85)

Estado: **borrador. Juan no lo ha visto ni aprobado.** Lo han mirado Textio, Fidelio, Sesento, Ventio y Tormento (29 dic 2026) y Nuevo (30 dic). Faltan Paz y Experiencio. Después va a «Decidir», en el panel.

## Qué pidió Juan (29 dic 2026)

Al terminar el Rosario, la app mira en qué mes estamos, dice la intención del Papa de ese mes y se reza un Padrenuestro, un Avemaría y un Gloria.

![Boceto](img/boceto-intenciones-papa.jpg)

## Propuesta

1. Al acabar la **última** oración (la Salve o las letanías, según el orden elegido): «Rezar por las intenciones del Papa» y, debajo, «Terminar». Quien no puede seguir termina, sin ningún reproche.
2. Pantalla nueva: el título, la intención del mes, «Un Padrenuestro, un Avemaría y un Gloria.» y las tres oraciones enteras. Al final, «Terminar».
3. La señal de la cruz pasa a la despedida de siempre, antes de «Tu Rosario está rezado». Así nadie se queda sin ella, termine por donde termine. Hoy falta si se acaba en las letanías.

En la primera conclusión no cambia nada: siguen los dos botones de hoy («Seguir con la Salve» o «Continuar con las letanías», y «Terminar»). Quien termina ahí no ve lo del Papa.

El Rosario cuenta como rezado igual que ahora, al terminar el quinto misterio.

## Textos

- Título: «Por las intenciones del Papa»
- «En enero, el Papa nos invita a rezar por el descubrimiento de la fuerza de la oración.» Cambian el mes y el final.
- Si falta la lista del año: «Rezamos por las intenciones que el Papa confía a la Iglesia.»
- Las tres oraciones son las que ya usa la app (`ORACIONES`, `js/rosario.js`).

Títulos de 2027, de la [Conferencia Episcopal](https://www.conferenciaepiscopal.es/papa-intenciones-de-oracion-2027/). **Hay que cotejarlos uno a uno con la página antes de publicar:** Textio no pudo abrirla.

| Mes | Por… |
|---|---|
| Enero | el descubrimiento de la fuerza de la oración |
| Febrero | el cuidado de quienes cuidan |
| Marzo | el respeto de la dignidad de la vida humana |
| Abril | el arte como don que humaniza |
| Mayo | las oportunidades laborales para todos |
| Junio | un buen uso de la inteligencia artificial |
| Julio | los abuelos y ancianos |
| Agosto | la vocación de los jóvenes |
| Septiembre | una conversión ecológica integral |
| Octubre | las comunidades cristianas |
| Noviembre | la integración de los migrantes |
| Diciembre | la vocación cristiana de la familia |

## Lo que han visto

| Qué | Quién | Qué se ha hecho en el boceto |
|---|---|---|
| Al tocar «Terminar» en la Salve se perdía la señal de la cruz | Los tres | Va en la despedida, para todos |
| Con las letanías pendientes podían juntarse tres botones | Fidelio y Sesento | Lo del Papa solo sale tras la última oración |
| No se sabe cuánto queda al entrar | Sesento | Se dice al principio qué se va a rezar |
| «Para terminar» arriba y «Terminar» abajo confunden | Sesento | Arriba dice «Santo Rosario» |
| Los dos puntos cortaban la frase de la intención | Textio | Una sola frase |
| No nombrar la indulgencia: tiene condiciones propias y parecería una promesa | Textio y Fidelio | No se nombra |

### Segunda mirada: Ventio y Tormento (29 dic 2026, noche)

Ninguno ve nada grave. Ventio lo rezaría casi siempre. **Está sin pasar al dibujo.**

| Qué | Quién | Propuesta |
|---|---|---|
| Antes de entrar no se sabe cuánto es, y parece otra tanda larga | Los dos | Bajo el botón, en pequeño: «Un Padrenuestro, un Avemaría y un Gloria.» |
| «Terminar» se ve apagado junto al del Papa: parece que lo correcto es seguir | Tormento | Los dos botones con el mismo peso |
| Quien llega cargado siente que lo suyo desaparece | Tormento | Una línea bajo la intención: «Y por lo que tú llevas hoy.» La revisa Textio |
| «Por el descubrimiento de la fuerza de la oración» suena a folleto | Ventio | «…para que descubramos la fuerza de la oración.» Solo si Textio lo ve fiel; si no, el título oficial |

**No están de acuerdo** en la frase «Un Padrenuestro, un Avemaría y un Gloria.» dentro de la pantalla nueva: a Tormento le suena a lista de tarea y a Ventio le ayuda a decidir. Propuesta: decirla en el botón y quitarla de dentro.

### Tercera mirada: Nuevo (30 dic 2026)

Nada grave. Coincide con Ventio y Tormento en decir en el botón cuánto es, en quitarlo de dentro y en el título de enero; y con Tormento en que los dos botones pesen lo mismo. **Está sin pasar al dibujo.**

| Qué | Propuesta |
|---|---|
| No sabe si ya ha acabado o le falta algo | Encima de los botones: «Tu Rosario ya está completo. Si quieres, reza también por el Papa.» La revisa Textio |
| Dentro no ve cómo parar sin perder lo rezado | La X lleva a la despedida, con el Rosario contado |
| En el botón, «intenciones del Papa» puede entenderse como «lo que piensa hacer» | «Rezar con el Papa este mes», solo si Textio lo ve fiel. Es una sola opinión: Fidelio no lo echó en falta |

Falta por definir y dibujar: el final de la pantalla nueva, la versión de día, qué hace «atrás» y qué pasa al cerrar con la X. Propuesta: «atrás» vuelve a la última oración, y la X lleva a la despedida, con el Rosario contado como rezado y sin preguntas.

Dudas para un sacerdote, que no frenan el boceto: si decir «las intenciones del Papa» o «la persona e intenciones del Santo Padre», y qué decir si no hay Papa.

## Lo que decide Juan

- Si lo quiere así, y si basta con ofrecerlo tras la última oración. El orden que la app propone la primera vez es letanías y después Salve, así que quien termina en las letanías no lo ve.
- Por ahora, solo en el Rosario personal. El Rosario a una hora va con todos a la vez y tiene los tiempos medidos; el viviente se reparte por misterios. Propuesta: dejarlos como están.

## Al construir

- Los doce títulos, en un fichero propio por año, sin conexión y sin servidor. Que Vigilio avise en diciembre si falta el año siguiente.
- El mes sale de la fecha con la que se empezó el Rosario (`orar.iso`), no de la hora al terminar.
- Pruebas: los dos órdenes, terminar sin rezarlo, año sin lista, señal de la cruz en todos los finales del Rosario personal, 360 px con la letra al máximo y accesibilidad.
