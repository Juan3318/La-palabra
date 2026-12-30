# «Mis intenciones»: lo escrito sin guardar no se pierde (T105)

Estado: **aprobado por Juan que se arregle** (30 dic 2026, en la habitación de Experiencio: «Arréglalo»). Sin construir.
Cambia una regla de `2026-12-26-mis-intenciones-design.md`: hasta ahora lo escrito se conservaba solo «mientras la app está abierta».

## Qué pasa hoy

- Se está escribiendo una intención y la app se cierra: al volver, el recuadro está vacío.
- Se cambia una que ya estaba y se sale con la × o con «atrás»: vuelve el texto antiguo, sin decir nada.

Es lo mismo que la T70 arregló en otros cinco sitios. Se hace igual, con los mismos textos.

## Cómo queda

1. Mientras se escribe, el texto se guarda solo en el móvil.
2. Al volver, está en su recuadro y encima pone: «Aquí sigue lo que estabas escribiendo.»
   - En una nueva, con el botón «Borrarlo»: vacía el recuadro.
   - Al cambiar una, con el botón «Dejarlo como estaba»: vuelve el texto guardado.
3. La nota no sale mientras se escribe por primera vez, solo al volver.
4. Al entrar en «Mis intenciones» no se abre nada por su cuenta: si lo que quedó a medias era el cambio de una intención, se ve al tocar «Cambiar» en ella.

## Qué se guarda

En `pl-intencion-borrador`, solo en el móvil: el texto (160 letras como mucho), la fecha y, si es nueva, si era «Pido por» o «Doy gracias por». Uno para la nueva y uno por cada intención que se esté cambiando.

Se borra:

- al guardar;
- con «Borrarlo» o «Dejarlo como estaba»;
- al dejar el recuadro vacío, o igual que estaba;
- al quitar esa intención, al pasarla a «Doy gracias por» o cuando desaparece sola al mes;
- a los siete días de la última letra escrita. Se comprueba al abrir la app y al volver a ella, aunque no se entre en «Mis intenciones».

Regla única: si la intención a la que pertenece ya no está en su lista, lo que quedó a medias se borra. Vale también si se quita desde «Orar». «Deshacer» recupera la intención, no lo que estaba a medias.

No sale del móvil, no se cuenta y no va en la copia de seguridad.

## Al construir

- Datos en `js/intenciones.js`; nota y botón en `formIntencion` (`js/intenciones-ui.js`). Vale el patrón de `js/eventos-ui.js` (`evBorradores`, `evPoner`).
- La clave de la que se cambia lleva la lista, porque la misma frase puede estar en «Pido por» y en «Doy gracias por».
- Si lo guardado está roto, se ignora. Si el móvil no deja guardar, se sigue pudiendo escribir.
- Guardar solo si el texto cambia: al abrir la hoja se lanza un `input` que renovaría la fecha, y los siete días no se cumplirían nunca.
- Borrar de verdad lo caducado. `evBorradores` solo lo ignora: en eso no se copia. Vaciar también el recuadro, que se crea una vez y sigue vivo.
- Al guardar, proteger como `fe.hecho` en `js/eventos-ui.js`: en iPhone puede llegar un aviso tardío que volvería a crear lo borrado.
- Pruebas: abrir la hoja cada día durante ocho días, quitar la intención desde «Orar», cerrar y volver a abrir la app, × y «atrás», los dos botones, quitar una con algo a medias, siete días, dato roto, que no va en la copia, 360 px con la letra al máximo y accesibilidad.

## Lo que ha dicho Privadio (30 dic 2026, antes de construir)

Nada grave y no sobra ningún dato. Se guarda solo en el móvil; puede leerlo quien lo coja desbloqueado, igual que ya puede leer la lista. La página de privacidad sigue siendo cierta. Sus cinco avisos están recogidos arriba.

## Relacionado, sin aprobar

El recuadro de «Orar» donde se añade una intención (`js/orar.js`) tampoco conserva lo escrito. Lo ha visto Privadio.


De la misma noche, en la colección `mejoras`: la petición larga que se guarda cortada y el tope de 160 letras sin aviso. No van aquí hasta que Juan lo decida.
