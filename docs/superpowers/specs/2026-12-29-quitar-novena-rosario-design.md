# Quitar una novena o un Rosario viviente (T75)

Estado: boceto aprobado por Juan (A100, 29 dic 2026), con los tres añadidos (A101, «Sí, las tres», 29 dic 2026). Lo han mirado las seis personas y Experiencio, que da el visto bueno para construir con las correcciones de «Lo que corrige Experiencio». Donde ese apartado difiera del resto, manda él. Las dos partes están construidas en la rama `jefe/t75-viviente` (30 dic). Se publican juntas.

## Cómo se ha construido la novena

- Servidor: `worker/novenas-solas.js` y `migrations/0019_novenas_a_solas.sql`. Pruebas: `tests/worker/novenas-solas.test.js` y las de «La capilla · Novenas» en `tests/app.spec.js`.
- El reposo se evita renovando el plazo de la petición (`renovada_en`) al quitar la novena.
- Toda novena nueva por una intención lleva un número al azar de nueve cifras, y su clave es `int-<número>`: la base repetía el de una que se había quitado. Así no se heredan los días rezados y quitar una intención no toca otra.
- Un tope nuevo, que no estaba en el diseño: cada persona puede proponer seis novenas al día, porque proponer y quitar sin parar avisaría a los demás cada vez.
- Si se pidió «sin mi nombre», la pregunta de quitar cuenta a quien pidió entre los unidos: si no, delataría que se ha unido.
- Las novenas a solas solo se envían a la app que sabe pintarlas (`?solas=1`).
- Por decidir (Juan): cuándo se borra la intención de una novena a solas. Hoy se queda hasta que la persona la quita o se da de baja.
- Las bajas siguen como estaban, hasta que Juan conteste la A104.
- Si se recupera una copia de antes de quitarla, la novena no reaparece, pero quienes se habían unido tampoco la tienen a solas.

## Cómo se ha construido el Rosario viviente (30 dic 2026)

- Servidor: `worker/rosarios-quitar.js`. Pruebas: `tests/worker/rosarios-quitar.test.js` y las de «La capilla · Rosario viviente».
- El número de un Rosario nuevo también es al azar, por lo mismo que el de la novena. Como mucho, seis convocados al día por persona.
- Con algo rezado se cierra; sin nada, se borra. Lo decide la base al hacerlo: si alguien reza un instante antes, se cierra y su misterio cuenta.
- **A104**: si se va quien pidió oración (o la da de baja la administración), su novena y su Rosario se tratan como los de una petición retirada. Si se va quien los ofreció, siguen y no se avisa. Al retirar la petición se borra su Rosario, también lo rezado.
- **A105**: la tarea horaria borra la intención de una novena a solas a los siete días de terminar.
- Si de noche se quita el Rosario y después se retira la petición, el «Gracias por unirte…» que esperaba a las 8:00 se conserva y lleva a La capilla.
- Textos que no estaban escritos y hay que mirar: «El Rosario ya no está en marcha. La petición sigue aquí.»; a quien ofreció el Rosario de una petición retirada, «Gracias por ofrecer el Rosario viviente, que termina aquí 📿»; y en la baja, «Si alguien reza contigo por lo que pides, sabrá que termina, sin decir por qué.»

**Queda por decidir o por hacer** (de Privadio y Segurio)

1. Si quien se da de baja había pedido «sin mi nombre» y el administrador rezaba con ella, le llegan a la vez «Gracias por unirte…» y «Ana se ha dado de baja»: puede deducir quién pidió. **Juan decide dejarlo como está (A110, 30 dic).**
2. En un Rosario ya cerrado nadie puede retirar su intención. Ya pasaba; propuesta aparte (T109).
3. Publicar y retirar peticiones sin parar no tiene tope. Ya pasaba (T78).

## Lo que corrige Experiencio (29 dic 2026, por la tarde)

**Tres cosas que hay que resolver al construir**

1. **«La petición sigue en La capilla» tiene que ser verdad.** El reposo de una petición cuenta desde el final de su novena (`PLAZO_DESDE`, `worker/peticiones.js`). Sin la novena, una petición antigua pasaría a reposo en ese momento y solo la vería quien la pidió. Al quitarla, el plazo empieza a contar ese día. Lo mismo al borrar un Rosario sin nada rezado.
2. **Otra novena por la misma petición no hereda los días de la primera.** La clave es siempre `int-<petición>` y el móvil guarda por ella los días rezados. La segunda lleva otra clave y la quitada conserva la suya; así un aviso antiguo tampoco abre la nueva.
3. **Quien pidió oración y además se unió** tiene que saber que puede seguir a solas: lleva su propio aviso (abajo). «Queda alguien unido» no cuenta a quien la quita ni a quien pidió.

**Textos que sustituyen a los de abajo**

| Dónde | Texto |
|---|---|
| Pregunta, novena | «Se avisará, sin decir tu nombre, a quien pidió oración y a quienes se han unido, que podrán seguir a solas. La petición seguirá en La capilla.» |
| Pregunta, Rosario | «Se avisará, sin decir tu nombre, a quien pidió oración y a quienes se han unido. Lo ya rezado se guarda. La petición seguirá en La capilla.» |
| Pregunta, si solo se avisa a quien pidió | «Se avisará a quien pidió oración, sin decir tu nombre. La petición seguirá en La capilla.» |
| Pregunta, si quien la quita es quien pidió | «Se avisará a quienes se han unido, sin decir tu nombre. Podrán seguir a solas. La petición seguirá en La capilla.» |
| Aviso a quien pidió, con alguien unido | «La novena a San José por lo que pides ya no se reza en común. Tu petición sigue en La capilla, y quienes se unieron pueden seguir a solas.» |
| Aviso a quien pidió, sin nadie unido | «La novena a San José por lo que pides no seguirá. Tu petición sigue en La capilla.» Sin santo: «La novena por lo que pides…» |
| Aviso a quien pidió y también se unió | «La novena a San José por lo que pides ya no se reza en común. Puedes seguir a solas, y tu petición sigue en La capilla.» Lleva a la novena a solas |
| Aviso a los unidos al Rosario | «Gracias por unirte al Rosario viviente, que termina aquí. Entre todos habéis rezado 2 misterios 📿» Sin nada rezado: «Gracias por unirte al Rosario viviente, que termina aquí 📿» |
| Aviso a quien pidió, Rosario sin nada rezado | «El Rosario viviente por lo que pides no seguirá. Tu petición sigue en La capilla.» |

**Casos que faltaban**

| Caso | Qué pasa |
|---|---|
| Sin empezar | «rezarla a solas» en lugar de «seguir a solas». En pantalla, «Empieza el lunes 4 de enero.» en lugar de «Día 5 de 9» |
| Quitada el día 9 por la noche (el aviso sale a las 8:00, ya acabada) | «Gracias por unirte a la novena a San José. Ya no se reza en común 🙏». La pregunta tampoco promete seguir |
| Ya acabada | No sale el botón. Si acaba con la pregunta abierta: «Esta novena ya ha terminado.» o «Este Rosario ya ha terminado.» Al abrir la de a solas ya acabada y sin días rezados, lo mismo |
| La petición ya es acción de gracias | Pregunta: «La acción de gracias seguirá en La capilla.» Aviso: «La novena a San José por lo que pediste ya no se reza en común. Tu acción de gracias sigue en La capilla.» |
| Se retira la petición y la novena la ofreció otra persona | A quien la ofreció: «Gracias por ofrecer la novena a San José. Ya no se reza en común, pero puedes seguir a solas 🙏» |
| Pregunta al retirar la petición | «Se borrará para todos, con sus velas. Se avisará a quienes se han unido a la novena, que podrán seguir a solas. No se puede deshacer.» Con Rosario: «…a quienes se han unido al Rosario.» |
| Petición sin nombre, en «Rezas por» | «Lo pide alguien de la familia». Si es tuya: «Lo pides tú» |
| Un solo misterio | «1 misterio» |
| Falla al quitar, o no hay red | «No se ha podido quitar. Inténtalo de nuevo.» / «Sin conexión. Inténtalo al volver a tener red.» |
| Fila en «Rezar juntos» | «Novena a San José» · «Día 5 de 9 · a solas». No suma en el contador |
| Alguien reza un misterio cuando se cierra o se borra el Rosario | «Este Rosario ya se ha cerrado. Tu oración ha acompañado igual.», también si se borró por no haber nada rezado |

**Pantallas**

- En la novena a solas vuelve «Ver la petición», debajo de «Rezas por»: estaba en el boceto que aprobó Juan y se había perdido en el último.
- «Novenas ya rezadas»: se guarda, como pide Paz, solo cuando ha pasado el día 9 y si en ese móvil consta algún día rezado. El título es el nombre de la novena, no la petición. La entrada dice «Lo que hemos rezado. Para dar gracias.»
- «Novena por una intención»: su propósito dice «Para pedir juntos…», así que a solas no se enseña. Su oración inicial dice «nos unimos para rezar juntos»: la mira Textio, sin tocarla por nuestra cuenta.
- Destino de los avisos del Rosario: con algo rezado, al Rosario; sin nada, a la petición; petición retirada, a La capilla.

**Falta que decida Juan (no impide empezar por la novena)**

1. Si se da de baja quien ofreció la novena, o quien pidió oración. La A80 solo habla del Rosario a una hora. Recomendación: si se va quien la ofreció, sigue como hoy, sin aviso; si se va quien pidió, como una petición retirada.
2. Si se retira la petición con un Rosario ya empezado: hoy se borra también lo rezado, y la A101 no habla de este caso. Recomendación: que se borre, porque quien pidió tiene derecho a retirar lo suyo.

## Lo acordado (A100)

- Quien propuso la novena o el Rosario viviente puede quitarlo, también si lo ofreció por lo que pide otra persona.
- Abajo del todo, solo para esa persona: «Ver la petición» y «Quitar esta novena». Se pregunta antes de quitar.
- La petición sigue, con sus velas, y la app deja a la persona en ella.
- A quienes se han unido les llega un aviso, sin nombre ni motivo. Si se retira la petición entera, también.

## Lo que han visto Sesento, Tormento y Fidelio

| Qué | Quién | Qué hacemos |
|---|---|---|
| El aviso no dice qué novena es: con dos, no se sabe cuál | Sesento | Nombrarla (A101) |
| Si la petición es de otro y esa persona no se unió, no se entera | Tormento | Avisarla siempre (A101) |
| Quien va por el día 5 no puede terminarla | Fidelio | Que pueda, a solas (A101) |
| Un misterio ya rezado desaparece de «Rosarios ya rezados» | Fidelio | Cerrar el Rosario, no borrarlo (A101) |
| «Tu petición» no es verdad si es de otra persona | Los tres | Decir «La petición» |
| Si se retira la petición, el aviso no puede decir que sigue | Los tres | El aviso acaba antes de esa frase |
| «Cancelar» se confunde con cancelar la novena | Sesento | «No, dejarla» y «Quitarla» |
| Los dos botones de abajo están muy juntos | Sesento | Uno debajo del otro, a todo lo ancho |

## Lo que han visto Ventio, Nuevo y Paz

Lo que coincide en dos o tres va primero. Son propuestas de Claude a partir de lo suyo, comprobadas por Experiencio.

| Qué | Quién | Qué hacemos |
|---|---|---|
| «2 de 5 misterios rezados» señala lo que faltó | Los tres | La frase que ya usa la app: «Entre todos rezasteis 2 misterios.» |
| Falta la pregunta y los avisos del Rosario viviente | Los tres | Textos escritos abajo |
| Al rezar a solas, la app diría «Gracias por rezar con la familia» | Los tres | «Día 5 rezado. Queda en manos de Dios.» |
| La pregunta habla de avisar aunque no se haya unido nadie | Los tres | Cambia según a quién haya que avisar |
| A solas ya no se ve por quién se reza | Nuevo y Paz | «Rezas por», con la petición, mientras siga y se pueda ver |
| «Terminarla» no encaja si aún no ha empezado | Ventio y Paz | «Rezarla a solas» |
| Quien la quita teme que salga su nombre | Ventio y Nuevo | «Sin decir tu nombre». No se promete que nadie lo sepa: quien se unió pudo ver «La propone…» |
| Quien pidió oración cree que ya nadie reza | Ventio y Paz | Si queda alguien unido, se le dice que pueden seguir a solas. Nunca «siguen rezando»: no lo sabemos |
| La novena que sale elegida al proponer no lleva santo: el aviso diría «La novena no seguirá» | Nuevo | «La novena por una intención» |
| Cada día saldría en Hoy «Hoy toca el día 5», sin poder dejarla | Nuevo | Una novena quitada no sale en Hoy. Se entra por el aviso o por «Rezar juntos» |
| Los avisos solo dan la mala noticia | Paz | Empiezan dando las gracias |

No están de acuerdo en una cosa: Nuevo no llevaría la novena a «Novenas ya rezadas», y Paz sí. Se guarda, porque la A101 dice que lo rezado no se pierde, pero sin la frase del grupo, y solo si en ese móvil consta algún día rezado.

## Textos

Los avisos no llevan nunca el nombre de quien la quita, el motivo ni el texto de la petición.

**La pregunta**, por partes: solo salen las frases que son verdad.

- «¿Quitar esta novena?» · «Se avisará a quien lo pidió y a quienes se han unido, sin decir tu nombre. Podrán seguir a solas. La petición seguirá en La capilla.»
- Si solo hay que avisar a uno de los dos, se nombra solo a ese. Si no hay nadie a quien avisar: «La petición seguirá en La capilla.»
- «¿Quitar este Rosario?» · «Se avisará a quien lo pidió y a quienes se han unido, sin decir tu nombre. Lo ya rezado se guarda. La petición seguirá en La capilla.» Sin nada rezado, sin la frase de guardar.
- Botones: «No, dejarla» o «No, dejarlo», y «Quitarla» o «Quitarlo».

**Avisos de la novena**

- A quienes se unieron: «Gracias por unirte a la novena a San José. Ya no se reza en común, pero puedes seguir a solas 🙏». Si no ha empezado: «…pero puedes rezarla a solas 🙏». Lleva a la novena a solas.
- A quien pidió, si queda alguien unido además de quien la quita: «La novena que ofrecieron por lo que pides ya no se reza en común. Quienes se unieron pueden seguir a solas, y tu petición sigue en La capilla.» Si no queda nadie: «La novena que ofrecieron por lo que pides no seguirá. Tu petición sigue en La capilla.» Lleva a la petición.

**Avisos del Rosario viviente**

- A quienes se unieron: «El Rosario al que te uniste termina aquí. No tienes que hacer nada más. Gracias por unirte 📿»
- A quien pidió, con algo rezado: «Entre todos hemos rezado 2 misterios por ti 📿 El Rosario termina aquí, y tu petición sigue en La capilla.» Sin nada rezado: «El Rosario que ofrecieron por lo que pides no seguirá. Tu petición sigue en La capilla.»

**Si se retira la petición entera**, a quienes se unieron les llega el mismo aviso. No sale «Ver la petición» ni su texto en ningún sitio.

**La novena a solas**

- «Esta novena ya no se reza en común. Si quieres, puedes seguir a solas.»
- «Rezas por», con la petición, si sigue y la persona puede verla. Debajo, «Tu intención», con «Desde ahora solo la ves tú» y su botón «Quitar»; sin intención, el apartado no sale.
- Se conserva «Otro día de la novena». Al rezar: «Día 5 rezado. Queda en manos de Dios.»
- En «Novenas ya rezadas»: «🌹 Gracias por lo que rezaste.», sin contar los días.

**Para quien la quita**: «La novena ya no está. La petición sigue aquí.»

![Boceto con lo que han visto las seis personas](img/boceto-quitar-novena-3.jpg)

## Cómo está hoy el código

- `worker/novenas.js` no tiene ruta para quitar la novena. `proponer` solo une a quien la propone, no a quien escribió la petición.
- `novenas` y `rosarios` cuelgan de la petición: al borrar esta, desaparecen con ellas las intenciones y lo rezado.
- El modelo a seguir es el Rosario a una hora: `quitar` y `alQuitar` en `worker/horas.js`, y la retirada en `worker/peticiones.js`.

## Propuesta técnica

Cambia la primera idea, que era marcar la novena como quitada sin borrarla. Al mirar el código, esa vía choca con tres cosas: la petición solo admite una novena (`peticion_id` y `clave` son únicos), así que no se podría proponer otra; al retirar la petición se borra también la novena; y la regla que deja reposar las peticiones cuenta la fecha final de su novena.

**Novena: pasarla a una tabla propia, `novenas_a_solas`, y borrar la de siempre.** Una fila por persona unida, menos quien la quita: persona, novena original, qué textos se rezan, desde, hasta, su intención y la petición, que se queda vacía sola si se retira (`ON DELETE SET NULL`). Con eso:

- Se puede proponer otra novena por la misma petición, y las quitadas no cuentan para el tope de dos.
- Sirve igual al quitar la novena y al retirar la petición, y ningún texto de la petición se copia.
- «Rezas por» se lee de la petición viva, con el mismo permiso de siempre para verla.
- La intención está cifrada con el número de la novena original: por eso se guarda ese número.
- Copiar y borrar va en una sola operación: o las dos cosas o ninguna.

No hay que olvidar:

- `worker/copia.js`: la tabla nueva entra en la copia de seguridad.
- `worker/borrados.js`: quitar la intención y quitar la novena se anotan, para que no reaparezcan al recuperar una copia.
- `retirar` en `worker/peticiones.js` borra los avisos en espera que llevan a `novena:int-…`. El aviso nuevo se manda después, con otro destino.
- Los avisos antiguos que apuntan a la novena quitada tienen que llevar a la de a solas, no a un error.
- Una baja borra las filas de esa persona. Falta decidir, con el mismo criterio de la A80, si quien ofrece una novena y se da de baja provoca también el aviso.

**Rosario viviente**: con algún misterio rezado se cierra con `cerrado_en`, sin pasar por `cerrarRosario`, que manda el aviso de siempre. Hay que borrar aparte los misterios sin rezar. Sin ninguno rezado se borra. Uno cerrado sigue ocupando su petición, como hoy.

**Un solo aviso por persona**, aunque haya pedido oración y también se haya unido: gana el de quien pidió.

Hace falta una migración: la miran Versiono, Privadio y Segurio. Es un cambio mediano. Se puede construir en dos partes, primero la novena y después el Rosario, y publicarlas juntas.

## Pruebas

- Solo puede quitarla quien la propuso; los demás reciben 404 y no ven el botón.
- Avisos: a los unidos y a quien pidió, uno por persona, nunca a quien la quita; sin nombre ni motivo.
- La petición y sus velas siguen. Retirada la petición, su texto no aparece en ningún sitio.
- Quien se unió reza el día que toca después de quitada, y no ve intenciones ajenas.
- Se puede proponer otra novena por la misma petición después de quitar la primera.
- La novena sin santo se nombra bien, y la que no ha empezado dice «rezarla».
- Una novena quitada no sale en Hoy, y a solas nunca se dice «con la familia» ni «entre todos».
- Lo quitado no reaparece al recuperar una copia.
- En claro y de noche, a 360 px y con la letra al máximo.

Boceto anterior, el que Juan aprobó en la A101. Donde difiera, manda el apartado de Experiencio:

![Boceto de los añadidos](img/boceto-quitar-novena-2.jpg)

## Lo que cambió tras Experiencio, Textio, Privadio y Versiono (30 dic 2026)

- **Quitar «Tu intención» a solas** pregunta antes, porque no se puede volver a escribir. Ya terminada la novena, la pregunta no dice que sigue.
- **Un Rosario cerrado sin completar** dice «Este Rosario ha terminado», solo con las cuentas encendidas, y «Se unieron: …». Vale también para los que se cierran por su hora. El abierto no cambia («3 de 5», Juan, 23 dic).
- **«Ver la petición» en el Rosario cerrado**, para quien pidió y para quien lo convocó. No sale si se viene de ella, ni a quien lo convocó si la petición reposa: el servidor no le manda el número.
- **«Novena por una intención», a solas**: otra oración para empezar y otra línea el día 1 (campo `solas` de `data/novenas/por-una-intencion.json`). Sin petición ni intención que enseñar: «La intención por la que te uniste. Dios ya la conoce.» El párroco no ha visto estas tres frases; las decide Juan.
