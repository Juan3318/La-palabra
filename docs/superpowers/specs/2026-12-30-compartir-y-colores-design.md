# Compartir al terminar de orar, y colores del calendario

**Estado (30 dic 2026): bocetos aprobados por Juan (A120 y A121) y construidos (T116 y T117). Publicados en la versión 159.** Los pidió Juan a partir de lo que contó una persona que usa la app. Pruebas en `tests/compartir-colores.spec.js`.

Al construir cambió un detalle: de noche, el aro del día elegido es oscuro y no blanco, para que se vea sobre el fondo claro de esa casilla.

## 1. Compartir al terminar de orar

![Boceto](img/2026-12-30-compartir-al-orar.jpg)

**Qué pasa hoy.** «Compartir la palabra por WhatsApp» envía solo la frase del día. Quien lo toca espera enviar el Evangelio.

**Boceto.** El botón dice «Compartir por WhatsApp» y abre una hoja, siempre oscura: «¿Qué quieres compartir?».

- «El Evangelio de hoy», con su cita, completo.
- «Solo una frase del Evangelio», con la frase y su cita a la vista.
- «Ahora no», al final (falta en la imagen; lo pide Sesento y lo respalda Experiencio).

En el mensaje del Evangelio, «Hoy he rezado con esta palabra. Te la regalo.» va al principio. Ninguno lleva la dirección de la app (Juan, 27 dic). «Guardar esta palabra» no cambia: guarda también la meditación y la oración.

**Al construir**

- Sin meditación preparada, `js/orar.js` usa el título del Evangelio o el Salmo 119: el rótulo de la frase tiene que seguir siendo verdad. Sin Evangelio, esa opción no sale.
- El Evangelio es el del día rezado (`orar.iso`), no el del día que se mira.
- «Atrás» cierra solo la hoja. A 360×640 con la letra al máximo se llega a todo.
- Probar un Evangelio largo en WhatsApp de verdad.

## 2. Colores del calendario

![Antes y después, de día y de noche](img/2026-12-30-colores-calendario.jpg)

**Qué pasa hoy.** El blanco se pinta marrón y el punto mide 6 px. De noche, el rojo (2,4), el morado (2,8) y el azul (2,8) no llegan al contraste 3 a 1.

**Boceto.** Punto de 13 px, colores más vivos y otros para la noche. El blanco es blanco con borde dorado. La leyenda lleva el título «El color de cada día en la misa». De noche, el número del día elegido va oscuro.

| | Día | Noche |
|---|---|---|
| Morado | `#6a3fa3` | `#b08bea` |
| Rojo | `#d01f1f` | `#ff5a50` |
| Rosa | `#d6568f` | `#f7a8cb` |
| Azul | `#2c6cb4` | `#6fb0f0` |
| Verde | `#3a7a36` | `#7cc077` |
| Blanco, con borde | `#ffffff`, `#a87a00` | `#ffffff`, `#d9b45a` |

**Al construir**

- No tocar `COLORS` (`js/base.js`): da color a botones con letra blanca y a las tarjetas que se comparten. Los puntos llevan su propia paleta.
- Usarla también en la tira de días, en el punto de la cabecera de Hoy y en los tramos de `js/camino.js`.
- Mirar el rojo y el blanco en el día elegido y las casillas con eventos.

## Descartado

- «Versículo» en lugar de «frase»: menos llano.
- «Palabra del Señor» al final del mensaje: es de la misa.
- Avisar de que va una dedicatoria: se ve en WhatsApp antes de enviar.
- Cambiar «Te la regalo»: no hay acuerdo entre las personas y ya existe.

## Duda aparte

Fidelio, de memoria: san Ambrosio (7 dic) sería blanco y santa Eulalia de Mérida (10 dic), quizá rojo. El PDF de Madrid pone «feria». Sin comprobar.
