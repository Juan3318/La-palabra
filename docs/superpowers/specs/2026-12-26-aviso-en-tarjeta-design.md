# La capilla: que cada aviso diga de dónde viene

Aprobado por Juan el 26 de diciembre de 2026, con boceto.

## Por qué

Juan vio un «1» en una petición suya y no supo qué era ni por qué estaba ahí. Era una vela. El número salía cuatro veces (tarjeta, filtro, pestaña y barra) y en ninguna decía qué había pasado. Debía ser una buena noticia («alguien reza por ti») y parecía una tarea pendiente.

## Qué cambia

1. **En la tarjeta de la lista**, el número deja la esquina y pasa a una franja resaltada con su explicación: «① Ana ha encendido una vela por ti ›». Al tocarla se abre la petición. La tarjeta lleva además el borde de color.
2. **En las pestañas y filtros**, el número solo sale en los que *no* se están viendo.
3. **Al abrir la petición**, lo nuevo lleva el mismo resalte, y «Quién ha encendido vela por ti» sube bajo la petición si hay una vela nueva.

La etiqueta «Nueva», la barra de abajo, las puertas de la entrada y cuándo se apaga el número (al abrir la petición) no cambian.

## Las frases

| Qué ha pasado | Una persona | Varias |
|---|---|---|
| Velas en lo mío | Ana ha encendido una vela por ti | Ana y Luis han encendido una vela por ti |
| Más velas que personas | Ana ha encendido 2 velas por ti | Ana y Luis han encendido 3 velas por ti |
| Reacción «Sigo rezando» | Luis sigue rezando por ti | Luis y Ana siguen rezando por ti |
| Reacción «Te acompaño» | Luis te acompaña | Luis y Ana te acompañan |
| Reacción «¡Gracias a Dios!» | Luis da gracias a Dios contigo | Luis y Ana dan gracias a Dios contigo |
| Otro cuenta cómo va | María cuenta cómo va | (varias veces) María ha contado cómo va 2 veces |
| Otro da gracias | María da gracias | |
| Petición de otro sin nombre | Hay noticias de esta petición | |

Se cuenta lo más reciente, junto con lo demás del mismo tipo. Si queda algo de otro tipo, se añade «, y 2 novedades más». Más de tres nombres: «Ana, Luis, Eva y 2 personas más».

## Datos

`GET /api/peticiones` añade `ultima: { tipo, n, nombres?, mas? }` a las tarjetas con `nuevas`. Los nombres van solo en lo propio (el autor ya los ve al abrirla). Si `ultima` falta, la franja dice «1 novedad». Sin migración.

## Enfoques

- **Número con su frase** (elegido por Juan): conserva el «como en WhatsApp» del 19 de diciembre y añade el motivo.
- Solo la frase, sin número: propuesta inicial de Claude; Juan prefirió mantener el número.
- «1 vela nueva»: se entiende, pero no dice quién acompaña. Descartado.
- Pantalla de notificaciones: un sitio más que atender. Descartado.

## Añadido del mismo día: quién, siempre a la vista

Juan: «A mí me gusta saber quién ha encendido una vela por mí». En la lista, sus peticiones dicen los nombres en lugar del contador («Ana y Luis han encendido una vela por ti»), también cuando el aviso ya se ha apagado. Quien sale en la franja no se repite en esta línea. En las peticiones de los demás sigue solo el número de velas: quién acompaña a cada uno lo sabe solo esa persona.

`GET /api/peticiones` añade `acompanan: { nombres, mas }` a lo propio que aún pide oración.
