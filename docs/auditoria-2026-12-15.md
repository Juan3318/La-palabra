# Auditoría de La capilla (v55): usabilidad, accesibilidad y seguridad

15 de diciembre de 2026. Revisión hecha con las capturas de `scripts/capturas-revision.js` (390 y 360 px, claro, noche y letra al máximo), las 172 pruebas de la app (con axe, WCAG 2.2 AA), las 73 del servidor, la lectura del código del servidor, las cabeceras del sitio publicado y `npm audit`.


**Estado (16 dic 2026):** hechos U1, U2, U3, U4, S2 (cabeceras; la política de contenido completa, en modo informe), S3 (fuentes dentro de la app y sin cdnjs), S4 (cerrar sesiones a distancia y borrar las caducadas) y S5 (app publicada en Google, con página de privacidad). Pendientes: S1 (verificación en dos pasos, Juan), S6–S9, U5–U8 y A1.

## Resumen

No hay nada grave en ninguna de las tres partes. La seguridad del servidor está bien resuelta y la accesibilidad cumple AA. Lo que más valor daría:

1. **Proteger las tres cuentas** (Google, Cloudflare y GitHub) con verificación en dos pasos. Es lo que más protege a la familia y no cuesta nada.
2. **Añadir cabeceras de seguridad al sitio y no cargar código de fuera.** Hoy no hay ninguna cabecera, y las fuentes de Google y una copia de reserva de pdf.js vienen de otros servidores.
3. **Pulir cuatro detalles de La capilla:** el pie repetido, el botón «Retirarla», la lista vacía y el «atrás» de más tras dar gracias.

## Usabilidad (UX)

| # | Hallazgo | Dónde | Gravedad | Propuesta | Esfuerzo |
|---|---|---|---|---|---|
| U1 | El pie «La Palabra de hoy · Hecha por…» sale en todas las pantallas de La capilla y queda entre el contenido y la barra de abajo. | Todas | Media | Ocultarlo dentro de La capilla. | S |
| U2 | «Retirarla» tiene el mismo aspecto que «Cambiar el texto», aunque borra la petición. | Tu petición | Media | Texto en rojo, sin fondo y separado al final. | S |
| U3 | Si la lista está vacía no hay botón para pedir oración: hay que volver atrás. | Peticiones vacía | Media | Añadir «Pedir oración» en el mensaje vacío. | S |
| U4 | Después de dar gracias hay que pulsar «atrás» una vez de más. | Dar gracias | Media | Sustituir la entrada del historial en vez de añadir otra. | S |
| U5 | «+ Llevarla a mis intenciones» aparece también en las acciones de gracias de otros. | Detalle de gracias | Baja | Mostrarlo solo en peticiones. | S |
| U6 | Con el móvil pequeño, el filtro «Mías» baja a una segunda línea. | Peticiones (360 px) | Baja | Filtros más compactos en una fila. | S |
| U7 | En Mis intenciones, la pregunta «¿Es por alguien de la familia?» va al final y después no queda rastro de que se le avisó. | Mis intenciones | Baja | Subirla y mostrar «❤️ Sabe que le tienes presente». | S |
| U8 | Cambiar entre «Pedir oración» y «Dar gracias» a medio escribir reemplaza el borrador. | Pedir | Baja | Un borrador por cada tipo. | S |

## Accesibilidad (UI, WCAG 2.2 AA)

- **Cumple AA:** axe no encuentra fallos en claro ni en noche; todos los controles de La capilla miden 44 px o más (solo los días del calendario miden 43 px, por encima del mínimo AA de 24); la letra grande llega a todas las pantallas; el foco va al título al cambiar de pantalla y la vela se anuncia al lector de pantalla.
- **A1 · Baja · S:** el lector de pantalla lee los emojis decorativos: «vela, 7 velas», «corazón rojo, Teresa te tiene presente». Marcarlos como decorativos (`aria-hidden`).
- **A2 · Nota:** las animaciones no respetan «Reducir movimiento», por decisión de Juan. Es compatible con AA (la pauta de animaciones por interacción, 2.3.3, es de nivel AAA): son cortas, sin destellos y solo ocurren al tocar.

## Seguridad

| # | Hallazgo | Gravedad | Propuesta | Esfuerzo |
|---|---|---|---|---|
| S1 | **Las cuentas son la llave de todo.** Quien entre en tu Google es administrador; en Cloudflare ve la clave y la base de datos; en GitHub puede publicar código que lee La capilla. | Media | Verificación en dos pasos (mejor con llave de acceso) en las tres cuentas y revisar quién más tiene acceso. | S (tú) |
| S2 | **El sitio no envía ninguna cabecera de seguridad**: otra web podría mostrar la app dentro de la suya y engañar los toques (*clickjacking*); no hay política de contenido (CSP) ni HSTS. | Media | Fichero `_headers`: HSTS, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; la CSP primero en modo informe. | S |
| S3 | **Código de otros servidores con acceso a La capilla.** Todo script que corre en la app podría leer las peticiones ya descifradas. Hoy: pdf.js desde cdnjs como último recurso (ya hay copia local) y las fuentes de Google, que además envían la dirección IP de cada visitante a Google, algo que un tribunal alemán consideró contrario al RGPD en 2022. | Media | Quitar la reserva de cdnjs y alojar las fuentes dentro de la app. | S |
| S4 | Las sesiones duran 180 días y no se pueden cerrar a distancia: con un móvil perdido, quien lo abra entra en La capilla. Las caducadas no se borran. | Media | «Cerrar sesión en todos mis móviles», «Cerrar sus sesiones» en la ficha del administrador y borrado de caducadas. | S–M |
| S5 | Google sigue en modo «Prueba»: máximo 100 cuentas de prueba y aviso de «app no verificada». | Media (estreno) | Publicar la app en Google antes del estreno (pide una página de privacidad). | S |
| S6 | El nombre del grupo se guarda sin cifrar en cada petición («Por la quimio de mamá» lo revelaría). | Baja | Cifrarlo como el texto. | S |
| S7 | El cifrado no ata cada texto a su fila: quien pudiera escribir en la base de datos podría cambiar textos de sitio. Exige entrar en Cloudflare. | Baja | Añadir «datos asociados» (id de la fila) al cifrar. | S |
| S8 | Sin tope diario para crear grupos, cambiar textos ni «te tengo presente» a muchas personas. | Baja | Topes como el de publicar (20 al día). | S |
| S9 | El repositorio sigue público y las acciones de GitHub se cargan por etiqueta, no por versión fija. | Baja | Hacerlo privado (Fase 0, tarea 5) y fijar las acciones. | S |

**Lo que está bien:** la cookie de sesión no la puede leer el código de la página y solo viaja por HTTPS; en la base de datos solo se guarda la huella de la sesión; toda petición que cambia algo comprueba que viene de la propia app; quién ve qué se decide en el servidor (y quien no puede ver algo recibe «no existe»); el token de Google se comprueba entero (firma, destinatario, caducidad y correo verificado); el texto va cifrado con AES-256-GCM; la API no deja copias en caché; ningún texto de usuario se pinta como HTML; `npm audit` no encuentra vulnerabilidades.
