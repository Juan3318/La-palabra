# «¿Cuándo es mi santo?» y llevar la fecha al calendario del móvil (T119 y T120)

**Estado (30 dic 2026): boceto, sin aprobar por Juan y sin construir.** Idea de una persona que usa la app: su hermano nunca sabe qué día es su santo, y le gustaría que el móvil le avisara para felicitar a sus amigos.

**Para qué:** recuperar la costumbre de felicitar por el santo. Empuja hacia fuera: a llamar o escribir a alguien.

![Boceto, de día](img/2026-12-30-buscador-santos.jpg)

![De noche, y con la letra al máximo](img/2026-12-30-buscador-santos-noche-y-letra.jpg)

## Recorrido

1. En «Más», debajo de «Mis eventos», una fila: «¿Cuándo es mi santo?».
2. Se escribe un nombre. Valen sin acentos y los familiares (Paco, Pepe, Lola).
3. **Un santo:** nombre, día, una línea sobre quién fue y dos botones: «Guardar en Mis eventos» y «Ponerlo en el calendario del móvil». Debajo, «¿Lo celebras otro día? Poner yo la fecha».
4. **Varios:** sale primero el más celebrado y se elige. «Ver otros» enseña el resto.
5. **Ninguno:** «No tenemos ese nombre todavía», con «Usar el 1 de noviembre», «Poner yo la fecha» y «Buscarlo en internet», que avisa de que sale de la app.
6. **Calendario del móvil:** se elige Google Calendar o el del iPhone. El mismo botón estaría en cada fecha de «Mis eventos», también en cumpleaños y aniversarios.

«Guardar en Mis eventos» abre el formulario de siempre ya relleno, para poner de quién es.

## Datos

- La lista va dentro de la app: funciona sin conexión y nadie sabe qué se busca. Lo que no se encuentra **no se guarda ni se envía**.
- «Mis eventos» sigue solo en el móvil.
- Al calendario del móvil pasan el nombre y el día, y solo si se toca el botón. Con Google Calendar llegan a la cuenta de Google de esa persona.
- «Buscarlo en internet» envía el nombre al buscador, y solo si se toca.

## La lista corta

`docs/santos/lista-corta.json`: 121 nombres y 132 fechas. 121 fechas coinciden con Romcal o con Wikipedia; 74, con las dos. **Quedan 11 sin contrastar:** Begoña, Consuelo, Diego, Eduardo, Eva, Laura, Manuel, Raquel, Raúl, Sara y Víctor. Qué santo va primero en cada nombre es una propuesta, no un dato. Antes de publicar la leen Textio y Juan.

## Sin comprobar

- Que el botón de Google Calendar deje la fecha para todos los años, y si avisa: depende de cómo tenga cada uno su calendario. Hasta probarlo, la frase «Te avisará cada año» no es segura.
- Que el iPhone abra el archivo de calendario desde la app instalada.

## Descartado

- Consultar una web en directo: sin conexión no funcionaría, y saldrían datos sin revisar.
- Avisos desde nuestro servidor: habría que guardar en él los nombres de los amigos.
- Permiso para escribir en el calendario de Google: asusta y Google exige revisión.
- Leer los contactos del teléfono.
- Guardar los nombres que no se encuentran.
