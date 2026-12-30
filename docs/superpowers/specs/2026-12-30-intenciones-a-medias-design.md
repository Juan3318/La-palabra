# «Mis intenciones»: que no se pierda lo que se está escribiendo (T105)

Estado: **Juan aprobó el arreglo el 30 dic 2026** (H-n1230-intenciones, «Arréglalo»). Este es el diseño para construirlo. Privadio lo ha mirado ese mismo día: **se puede construir**, con las cinco correcciones que ya están aquí abajo. No hay nada construido.

## Qué pasa hoy

- Si se escribe una intención nueva y la app se cierra, al volver el recuadro está vacío.
- Si se cambia una que ya estaba y se sale con la × o con «atrás», vuelve el texto antiguo sin decir nada.

Lo encontró Sesento en la noche del 29 al 30 de diciembre.

![Boceto](img/boceto-intenciones-a-medias.jpg)

## Qué cambia para la familia

1. **Una nueva, a medias.** Al volver, el recuadro conserva el texto y si era «Pido por» o «Doy gracias por». Encima: «Aquí sigue lo que estabas escribiendo.», con «Borrarlo».
2. **Un cambio, a medias.** Al salir sin guardar, la lista dice: «El cambio de «la salud de Pepa» no está guardado todavía.», con «Seguir». Al volver a «Cambiar», sale lo escrito, con «Dejarlo como estaba».
3. No se pregunta nada al cerrar ni se guarda solo: la intención de la lista solo cambia con «Guardar».

Las palabras son las que ya usa la app en «Pedir oración» y en «Mis eventos».

## Qué se guarda

| Qué | Dónde | Quién lo ve | Cuándo se borra |
|---|---|---|---|
| El texto a medias y la hora en que se escribió por última vez. En una nueva, si pide o agradece. En un cambio, también la frase de antes, que sirve para saber cuál es | Solo en este móvil, en `pl-rezo-medias` | Quien tenga el móvil, igual que la lista | Al guardarlo, con «Borrarlo» o «Dejarlo como estaba», al vaciar el recuadro, al quitar o agradecer esa intención, o a los siete días de la última vez que se escribió |

- Una entrada para la nueva (`nueva`) y una por cada intención que se esté cambiando. La clave de cada una es la de `claveIntencion`, con su lista delante (`p:` o `g:`), porque la misma frase puede estar en las dos.
- No va en la copia de seguridad (`COPIA_CLAVES`), ni a La capilla, ni al servidor. Lo que queda a medias no se cuenta; al guardar una nueva se sigue contando, como hoy, que se ha añadido una, sin el texto.
- Los siete días se comprueban al abrir la app, **al volver a ella** (`visibilitychange`: puede quedarse días en segundo plano) y al abrir la hoja. Al caducar se vacía también el recuadro.

## Al construir

- `js/intenciones.js`: leer, guardar y limpiar. `js/intenciones-ui.js`: `formIntencion` y `abrirIntenciones`.
- **Abrir la hoja no cuenta como escribir.** Hoy `abrirIntenciones` simula un `input`: si se guardara ahí, cada visita pondría los siete días a cero. Basta con llamar a `destacar()`.
- **La limpieza va dentro de `quitarIntencion`, `agradecerIntencion` y `cambiarIntencion`** (esta, con la clave antigua), porque también se quitan intenciones desde la oración (`js/orar.js`).
- Al limpiar se quita también todo cambio cuya intención ya no esté en la lista: lo agradecido se borra solo a los 30 días.
- Después de guardar no se apunta nada más: en iPhone el recuadro avisa de su cambio al cerrarse. La misma marca que en «Mis eventos» (`fe.hecho`). Si el texto vuelve a ser el de antes, no queda nada guardado.
- No sirve `capMedias` tal cual: se borra al cerrar la sesión de La capilla, al darse de baja o si entra otra persona, y esto es de la parte personal, que se usa sin sesión.
- Si lo guardado no se puede leer, se empieza de cero sin error. Si el móvil no deja guardar, se sigue como hoy.
- Cambia la regla de la ficha de la función: decía que lo escrito se conserva «mientras la app está abierta».

## Pruebas

Cerrar y abrir la app con una nueva a medias (en las dos listas); salir de un cambio con la × y con «atrás»; «Seguir», «Borrarlo» y «Dejarlo como estaba»; guardar, quitar y agradecer no dejan rastro; «Deshacer» no lo resucita; siete días, abriendo solo Hoy y también volviendo sin cargar la app de nuevo; abrir la hoja el día 6 sin escribir no alarga el plazo; quitarla desde la oración, y su «Deshacer»; una agradecida que caduca con un cambio a medias; no aparece en la copia; 360 px con la letra al máximo, de día y de noche, y accesibilidad.

Con la versión terminada la miran Versiono, Privadio (cambia lo que se guarda), Sesento y después Experiencio.

## Tres ramas para lo mismo (30 dic 2026)

Esa mañana trabajaron varias sesiones a la vez. Para no hacerlo dos veces:

- **`jefe/t104-intenciones` ya lo tiene construido.** Es la que sigue. Lleva por error la clave T104, que en el plan es «Rezar en La capilla sin distracciones»: esta es la T105.
- `jefe/t105-intenciones` y esta, `jefe/t105-diseno`, son solo diseño y dicen casi lo mismo.

Probada la construida (commit `af612b5`) con datos inventados, le faltan tres casos antes de darla por terminada. En los tres, lo escrito sigue guardado cuando debería haberse borrado:

1. Al quitar la intención desde «Orar» (`js/orar.js` llama a `quitarIntencion`, que no limpia).
2. Cuando una intención agradecida desaparece sola al mes.
3. Si la app se queda abierta en segundo plano más de siete días: solo se comprueba al cargarla.

También hay que elegir una cosa: allí, al dar gracias por una intención, el cambio a medias se conserva con ella; aquí se borra. Recomendación: conservarlo, porque así no se pierde nada de lo escrito.
