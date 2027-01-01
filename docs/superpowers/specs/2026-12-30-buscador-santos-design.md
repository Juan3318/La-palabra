# «¿Cuándo es mi santo?» y llevar la fecha al calendario del móvil (T119 y T120)

**Estado (30 dic 2026): buscador (A123, A124) publicado en la versión 159. Botón del calendario (T120) construido; va en la versión 166, si el 1 de enero se ve que el aviso suena.** Juan probó la repetición anual en un iPhone y un Android (A125, A126). Que el aviso suene se ve el 1 de enero, así que la app no lo promete. Idea de una persona que usa la app: su hermano nunca sabe qué día es su santo, y le gustaría que el móvil le avisara para felicitar a sus amigos.

**Para qué:** recuperar la costumbre de felicitar por el santo. Empuja hacia fuera: a llamar o escribir a alguien.

![Boceto, de día](img/2026-12-30-buscador-santos.jpg)

![De noche, y con la letra al máximo](img/2026-12-30-buscador-santos-noche-y-letra.jpg)

## Recorrido

1. En «Más», debajo de «Mis eventos», una fila: «Buscar un santo». Hasta la versión 165 se llamaba «¿Cuándo es mi santo?»; lo cambió Juan (A145, 1 ene 2027), porque también se busca el de los demás.
2. Se escribe un nombre. Valen sin acentos y los familiares (Paco, Pepe, Lola).
3. **Un santo:** nombre, día, una línea sobre quién fue y dos botones: «Guardar en Mis eventos» y «Lo celebra otro día».
4. **Varios:** sale primero el más celebrado, y lo dice. Se ven todos (tres como mucho), con «Lo celebra otro día» debajo.
5. **Ninguno:** «Ese nombre no está en nuestra lista», con «Poner yo la fecha», «Usar el 1 de noviembre» y «Buscarlo en Google».
6. **Ya guardado:** «Ya lo tienes en Mis eventos», con «Verlo en Mis eventos» y «Guardar el de otra persona».
7. **Guardado:** el botón guarda de verdad, con el nombre buscado, y lo confirma. Desde ahí se puede cambiar el nombre o ponerlo también en el calendario del móvil.
8. **Calendario del móvil:** dice qué se guarda y quién lo verá, y se elige Google Calendar o el del iPhone.

## Datos

- La lista va dentro de la app: funciona sin conexión y nadie sabe qué se busca. Lo que no se encuentra **no se guarda ni se envía**, tampoco a las estadísticas.
- «Mis eventos» sigue solo en el móvil.
- Al calendario pasan **solo el nombre y el día**, nunca la dedicatoria, y solo si se toca el botón. Quedan en la cuenta de Google o en el iPhone (y en iCloud, si se usa) hasta que la persona los borre allí.
- «Buscarlo en Google» envía el nombre a Google, y lo dice antes.
- **A la vez que la función** se cambia la frase de privacidad en `index.html` y `privacidad/index.html`: «Se queda en tu móvil, salvo que lo compartas, lo pongas en tu calendario o lo busques en internet».
- Se empieza solo por los santos. Cumpleaños y bodas pueden venir después. Los fallecimientos los decide Juan: el aviso podría salir en la pantalla bloqueada o en un calendario compartido.

## Qué cambió tras la revisión (Sesento, Ventio, Nuevo, Tormento, Paz y Privadio)

- Fuera «Te avisará cada año, aunque no abras la app»: no está comprobado.
- «Guardar» abría un formulario; ahora guarda y lo confirma.
- «Poner yo la fecha» era un enlace pequeño; ahora es un botón, y el principal cuando no hay santo.
- Se dice qué sale del móvil, adónde va y que hay que borrarlo también allí.
- No recogido: preguntar al guardar «¿Le llamas hoy?». Ese día no suele ser su santo; el botón para felicitar ya sale en la portada cuando llega.

## Al construir (Experiencio)

- «Poner yo la fecha» y «Lo celebra otro día» abren el formulario en «Santo» y con el nombre puesto. Hoy se abre en «Cumpleaños», y un borrador anterior taparía el nombre (`js/eventos-ui.js`).
- Se guarda también qué santo es: sale en la felicitación.
- «Atrás»: de un santo a la lista; después de guardar, a «Más», sin duplicar.
- La frase «Se guarda solo en este móvil» (`index.html`) también cambia.
- Sin conexión el buscador funciona; «Buscarlo en Google» lo dice.
- Probar con el teclado abierto.
- Si el calendario no repite la fecha cada año, ese botón no sale.

## La lista corta

`docs/santos/lista-corta.json`: 119 nombres y 130 fechas. 119 fechas coinciden con Romcal o con Wikipedia; 74, con las dos. **Diez siguen sin contrastar:** Begoña, Consuelo, Diego (las fuentes dan el 12 de noviembre, no el 13), Eduardo (dan el 5 de enero), Eva, Laura, Raquel, Raúl, Sara y Víctor. El Rocío es fiesta móvil: la fecha se calcula cada año.

Fidelio propuso quitar Gloria y Manuel, que no tienen un santo claro con ese nombre: quitados. También dudaba de Borja; las dos fuentes confirman el 3 de octubre. De Rafael hay que decidir si se añade el 24 de octubre, que él recuerda de algunos calendarios españoles.

Qué santo va primero en cada nombre es una propuesta, no un dato. Los que no se contrasten no entran. **Falta escribir** los nombres familiares (Paco, Pepe, Lola) y la línea sobre quién fue cada santo. Antes de publicar la leen Textio y Juan.

## Sin comprobar

- Si el aviso suena: se ve el 1 de enero. Depende de cómo tenga cada uno su calendario, y la app no lo promete. La repetición anual está comprobada (A125, A126).
- Que el iPhone abra el archivo de calendario desde la app instalada.

## Descartado

- Consultar una web en directo: sin conexión no funcionaría, y saldrían datos sin revisar.
- Avisos desde nuestro servidor: habría que guardar en él los nombres de los amigos.
- Permiso para escribir en el calendario de Google: asusta y Google exige revisión.
- Leer los contactos del teléfono.
- Guardar los nombres que no se encuentran.

## Cómo quedó construido (30 dic 2026)

- `js/santos.js`: la lista (123 nombres, 141 fechas, una línea por santo) y la búsqueda. `js/santos-ui.js`: las pantallas. `tests/santos.spec.js`: las pruebas. `docs/santos/lista-corta.py` contrasta las fechas con los volcados.
- La lista de santos es la primera hoja, y el santo elegido, la segunda: así «Atrás» vuelve a la lista sin hacer nada especial.
- A medio escribir salen hasta cinco nombres parecidos («¿Es uno de estos?»).
- Dos nombres juntos («Mari Carmen», «Juan Carlos») enseñan los santos de los dos; María va la última.
- El Rocío es la segunda fiesta móvil de la app: lunes de Pentecostés (`MOVILES`, en `js/recuerdos.js`). Una app antigua que reciba ese evento por enlace no lo entiende y no lo añade.
- A las estadísticas solo va `santo-guardado`, nunca el nombre.
- Sin fecha confirmada y por eso fuera: Consuelo, Eva, Raúl y Víctor.
- Cambios tras leerlo Textio: «La más celebrada» pasa a «La más habitual»; se añaden Almudena, Laura, Juan Pablo, Francisca, Micaela, Rafaela, Vicente Ferrer, Guadalupe de Extremadura y el 24 de octubre de San Rafael.

## Cómo quedó construido el calendario (T120)

- `js/calendario.js`: Google Calendar se abre con el título, el día y «todos los años»; para el iPhone se comparte un archivo `.ics`.
- En un iPhone o iPad sale primero su calendario, con una línea de ayuda, y después Google. En los demás, solo Google: a Sesento le confundía ver «Calendario del iPhone» en un Android (cambia el boceto).
- Se ofrece al guardar y también al volver a buscar un santo ya guardado.
- El archivo no dice de qué app sale (Privadio).
- No se ofrece en las fiestas que cambian de día (Rocío) ni el 29 de febrero.
- **Sin comprobar:** que el menú de compartir del iPhone enseñe «Calendario» desde la app instalada. Juan probó el archivo, no el botón. Si no sale, la ayuda dice cómo hacerlo por correo.
