# La Palabra de hoy (app para el móvil)

Las lecturas de la misa de cada día, a partir del PDF mensual de la Archidiócesis de Madrid, para leer, escuchar y compartir por WhatsApp.

Es una **PWA** (*Progressive Web App*): una página web que se instala en la pantalla de inicio del móvil, se abre a pantalla completa como una app y funciona sin conexión. Uso familiar.

## Qué hay en cada fichero

| Fichero | Para qué sirve |
|---|---|
| `index.html` | La estructura de la pantalla (HTML) y el orden en que se cargan los ficheros de código. |
| `css/app.css` | El aspecto: colores, tipografías, tamaños, modo oscuro. |
| `js/` | El código, repartido por temas (ver abajo). |
| `manifest.webmanifest` | La ficha de la app para el móvil: nombre, icono, colores y que se abra sin barra del navegador. |
| `sw.js` | El *service worker*: un pequeño programa que el navegador ejecuta aparte y que guarda la app en el móvil para que abra sin conexión. |
| `vendor/pdfjs/` | pdf.js 4.10.38 (Mozilla, licencia Apache 2.0), la librería que lee el PDF. Va dentro de la app para no depender de internet. |
| `icons/` | Iconos de la app en los tamaños que piden Android e iPhone. |
| `data/santoral/` | Santoral: un fichero por mes (`12.json`…) con el santo de cada día, el propio de la diócesis (`getafe.json`) y sus imágenes en `img/` (ver «Santoral»). |
| `data/pdf/` | El PDF de cada mes, tal como se descarga de archimadrid. **Es lo único que hay que subir cada mes** (ver «Publicar el mes»). |
| `tests/` | Pruebas automáticas y PDF de prueba (ver «Pruebas automáticas»). |
| `.github/workflows/publicar.yml` | Prueba la app cada vez que se sube un cambio y la publica en Cloudflare (lapalabradehoy.org). |
| `.github/workflows/vigilio.yml` y `scripts/vigilio.mjs` | **Vigilio**: de noche, por la mañana, a mediodía y por la tarde, y después de cada publicación, abre la app publicada como un móvil y comprueba la versión, las lecturas y el santo de hoy y de mañana, que La capilla responde (`/api/salud`) y cuántos días quedan de cada cosa. Si hay algo grave, abre una nota (issue) asignada a Juan, que le llega por correo con qué pasa, qué nota la familia y qué hacer paso a paso (`carta()`), y la cierra cuando se arregla. No cuenta como visita, no entra en La capilla y no publica. La ronda de noche se pide a GitHub tres veces y la de la mañana, dos: la primera que sale, mira, y las demás terminan sin abrir la app. |
| `.claude/agents/segurio.md` y `tests/worker/seguridad.test.js` | **Segurio**: los ataques de quien quiere entrar sin permiso, contra una copia con personas inventadas. Se repiten en cada publicación y, si uno funciona, no se publica. Salen de la lista de direcciones del servidor (`RUTAS`): al añadir una, la prueba falla hasta que se apunta de quién es (`DE_QUIEN`). |
| `.claude/agents/privadio.md` y `tests/worker/privacidad.test.js` | **Privadio**: la tabla de qué guarda el servidor, quién lo ve y cuánto dura. Un dato nuevo hace fallar la prueba hasta que se apunta (`QUE_GUARDA`). Comprueba también que una baja no deja nada. |
| `.claude/agents/documentio.md` | **Documentio**: compara la app, los documentos y el panel, cada semana y después de cada publicación. |
| `.claude/settings.json` y `.claude/hooks/solo-mirar.mjs` | **El bloqueo de los agentes**: pueden mirar y probar, pero no cambiar la app ni publicar. Solo escriben en la carpeta temporal. Lo comprueba `tests/bloqueo-agentes.spec.js`. |
| `wrangler.jsonc` | Configuración de la copia en Cloudflare (`lapalabradehoy.org`). Ver «Dónde se publica». |
| `package.json`, `playwright.config.js` | Configuración de las pruebas. La app no los usa. |
| `scripts/vigilar-pdf.py` | Comprueba si archimadrid ha publicado el PDF que falta (primero el del mes en curso, por si llegó tarde; si no, el del mes siguiente) y si ya está en `data/pdf/`. Lo usa la tarea diaria que avisa a jTrifón. |
| `scripts/nueva-version.py` | Prepara cada versión antes de subirla (ver «Publicar cambios»). |
| `.nojekyll` | Indicaba a GitHub Pages que publicara los ficheros tal cual (dirección antigua). |

## El código, por temas (`js/`)

Se cargan en este orden y **comparten las mismas variables**: cada fichero puede usar lo que definen los anteriores. Por eso el orden de `index.html` importa.

| Fichero | Qué hace |
|---|---|
| `lector-pdf.js` | Lee el PDF de archimadrid y lo convierte en días, misas y lecturas. **Es el que hay que tocar si cambia el formato del PDF.** |
| `base.js` | Utilidades comunes: estado de la app, avisos, fechas y carga de pdf.js. |
| `datos.js` | Guarda los meses en el móvil, arranque y carga de un PDF nuevo. |
| `pantalla.js` | Cabecera, días, pestañas y vista de texto seguido. |
| `camino.js` | Franja «camino» de la portada en Adviento y Cuaresma: semana, días que faltan para Navidad o Pascua y los domingos del tiempo. Las fechas se calculan solas cada año. |
| `fiestas.js` | La lista única de grandes fiestas: título y felicitación en la portada, misterios del Rosario y fiesta por delante en el santoral. Las fechas que dependen de la Pascua se calculan solas. |
| `voz.js` | Lectura en voz alta. |
| `meses.js` | Lista de meses cargados y sus avisos. |
| `ilustraciones.js` | Ilustraciones de cada tiempo litúrgico y velo de contraste. |
| `tarjetas-imagen.js` | Tarjetas como imagen para compartir. |
| `compartir.js` | Menú de compartir, PDF de tarjetas y texto para WhatsApp. |
| `recuerdos.js` | Tarjetas de cada evento en la portada (aniversario, cumpleaños, santo, boda, otra celebración), sus iconos y los avisos unos días antes. |
| `eventos.js` | «Mis eventos»: datos (solo en el móvil) y enlaces para compartirlos. |
| `santoral.js` | Santo del día (con el propio de la diócesis de Getafe por delante): fila en la portada, tarjeta propia y sección en «Texto seguido». |
| `biblia.js` | Enlaces al texto oficial de la Biblia: del final de cada lectura y de la pantalla «La Biblia». |
| `tarjetas-lectura.js` | Tarjetas de lectura deslizables y tamaño de letra. |
| `hoja-compartir.js` | Hoja de compartir y preparación de las imágenes. |
| `mas.js` | Hoja «Calendario y más»: calendario, próximo domingo y lecturas cargadas. |
| `eventos-ui.js` | Pantallas de «Mis eventos»: añadir o editar, la lista, compartir por WhatsApp y recibir. |
| `intenciones.js` | «Mis intenciones»: la lista, lo de hoy y lo de ayer, el reparto del Rosario y sus 20 peticiones. Solo datos. |
| `intenciones-ui.js` | La hoja «Mis intenciones», «Rezar ahora», su fila en el bloque «Orar» y la animación de gratitud. |
| `intenciones-papa.js` | La intención del Papa de cada mes, que se ofrece al terminar el Rosario. La lista se añade cada año; en diciembre Vigilio avisa si falta. |
| `capilla-reposo.js` | «¿Seguimos rezando por esto?» a los 14 días y las peticiones en reposo, que solo ve su autor. El plazo lo decide el servidor (`worker/peticiones.js`). |
| `a-solas.js` | «A solas con Él», en La capilla: cómo llegas, la hoja, el silencio y la Palabra. **Lo escrito no se guarda ni se envía nunca.** Está para todos, también sin cuenta y sin conexión. |
| `app.js` | Service worker, aviso de instalación y puesta en marcha. |

*Por qué así y no con módulos (`import`/`export`):* el código venía de un único fichero muy entrelazado. Repartirlo sin cambiar la lógica era lo más seguro. Si la app crece, el siguiente paso sería convertir cada fichero en un módulo que declare explícitamente qué usa de los demás.

## Diferencias con el artefacto de Claude

- **Compartir**: el botón de WhatsApp abre WhatsApp con las lecturas ya escritas. «Tarjetas en PDF» y «Guardar» abren el menú de compartir del móvil (WhatsApp, Fotos, Archivos…); en un ordenador, descargan el archivo.
- **Reflexiones «Para vivir hoy»**: retiradas (decisión del 2 dic 2026).
- **Almacenamiento**: las lecturas se guardan en cada móvil. Las lecturas llegan solas cuando se sube el PDF del mes a `data/pdf/`.
- **Voz**: usa la voz en español del propio móvil.
- **Datos**: los meses que tenías cargados en el artefacto no pasan a la app. Hay que volver a cargar el PDF.

## Publicar el mes (automático)

Una tarea programada de Claude («Subir el PDF mensual de archimadrid») se ejecuta cada día a las 9:54, hora de Madrid. Cuando archimadrid publica el PDF del mes siguiente:

1. Lo descarga con `scripts/vigilar-pdf.py --descargar`.
2. Comprueba con las pruebas que la app lo lee bien. Si no lo lee, no lo sube y avisa.
3. Lo sube a `data/pdf/`, espera a que GitHub lo publique y avisa al móvil de jTrifón: «Ya están las lecturas de… en la app».

Si la tarea fallara, se puede subir a mano, como se explica a continuación.

### Subirlo a mano (respaldo)


Cuando archimadrid publique el PDF de un mes nuevo:

1. Descárgalo de https://oracionyliturgia.archimadrid.org/ **sin cambiarle el nombre** (por ejemplo `Enero_2027.pdf`).
2. En GitHub, entra en la carpeta `data/pdf/` del repositorio.
3. Pulsa **Add file → Upload files**, elige el PDF y pulsa **Commit changes**. En el iPhone, si no ves «Add file», usa el menú «aA» de Safari → **Solicitar sitio web de escritorio**.

En uno o dos minutos está publicado. Cada móvil busca el PDF del mes en curso y el del siguiente cada vez que se abre con conexión, y lo guarda sin mostrar ningún aviso. El administrador ve en «Mi perfil» qué hay publicado (lecturas y meditaciones) de este mes y del siguiente. Puedes subir el del mes siguiente en cuanto salga, y llegará antes de que empiece. No hace falta `nueva-version.py` para esto.

Si archimadrid cambia el nombre de sus ficheros, renómbralo a `Mes_Año.pdf` (por ejemplo `Febrero_2027.pdf`) antes de subirlo.

**A tener en cuenta:** la web es pública (el repositorio, hasta el 30 de diciembre de 2026), así que cualquiera que dé con la dirección puede descargar estos PDF. Los textos tienen derechos de la Conferencia Episcopal Española. Se aceptó este riesgo por ser una app de uso familiar (decisión del 2 dic 2026). Si la app se difunde más, conviene revisarlo.

## Dónde se publica

Cada subida a `main` que pasa las pruebas se publica en **`https://lapalabradehoy.org`** (Cloudflare): trabajo `publicar-cloudflare` de `publicar.yml`, con la configuración de `wrangler.jsonc`. La dirección es pública: quien la conozca puede abrir la app y descargar los PDF de `data/pdf/` (ver «Publicar el mes»). No contiene datos personales.

**La dirección antigua**, `https://juan3318.github.io/La-palabra/` (GitHub Pages), ya no se actualiza desde el 25 de diciembre de 2026. Se cierra el 30 de diciembre de 2026, al pasar el repositorio a privado: con el plan gratuito, GitHub Pages solo funciona en repositorios públicos.

- **Lo cierra Juan** (tarea T1 del plan). Quienes la usaban están avisados. Quien no se haya mudado no debe borrar la app antigua: sus intenciones y eventos están solo en su móvil. Con internet le saldrá una página de error (404); en **modo avión** la app antigua se abre con lo que tenía, y desde ahí puede guardar su copia de seguridad (Más → Mi perfil) y recuperarla en la nueva. Esa copia no lleva los días de novena: la app antigua no los incluía. Comprobado en un ordenador, no en un iPhone.
- **Para volver a publicar en ella** habría que hacer público otra vez el repositorio y recuperar del historial de `publicar.yml` los trabajos `preparar` y `publicar` y los permisos `pages: write` e `id-token: write`.
- **Los datos de cada móvil no pasan de una dirección a otra.** Para el navegador son dos apps distintas. Se pueden llevar con la copia de seguridad.

**Lo que necesita.** Dos secretos en el repositorio (**Settings → Secrets and variables → Actions**):

- `CLOUDFLARE_API_TOKEN`: un token de Cloudflare creado con la plantilla «Edit Cloudflare Workers», limitado a esta cuenta y a la zona `lapalabradehoy.org`.
- `CLOUDFLARE_ACCOUNT_ID`: el identificador de la cuenta, que aparece en el panel de Cloudflare.

Sin ellos, el trabajo `publicar-cloudflare` sale en rojo y no se publica nada. Si el dominio tiene ya un registro DNS en la raíz (por ejemplo, uno de aparcamiento), Cloudflare no lo sustituye y el primer despliegue falla: hay que borrar ese registro. `www.lapalabradehoy.org` no está configurado.

## El servidor de la comunidad (`worker/`)

La comunidad de oración (diseño en `docs/superpowers/specs/2026-12-12-comunidad-design.md`) necesita un servidor. Es el mismo Worker de Cloudflare que sirve la app: Cloudflare solo ejecuta su código para las direcciones que empiezan por `/api/`, y todo lo demás son los ficheros de siempre.

- **Qué hace hoy (Fase 1A):** entrar con Google (el servidor comprueba el token con las claves públicas de Google y abre una sesión propia en una cookie), solicitudes en espera, aprobación o rechazo por el administrador, y baja con borrado.
- **Dónde están los datos:** en una base de datos D1 llamada `la-palabra`, creada con jurisdicción UE (los datos no salen de la Unión Europea). Las tablas están en `migrations/`; la publicación las aplica antes de desplegar.
- **Secretos:** `ADMIN_CORREO` (el correo de Google del administrador) se pone en el panel de Cloudflare (Workers → la-palabra → Ajustes → Variables y secretos), nunca en el repositorio. **Debe ser de tipo «Secreto», no «Texto»**: cada publicación sustituye las variables de texto por las de `wrangler.jsonc` y borraría el correo; sin él, nadie podría aprobar solicitudes. El identificador de Google de `wrangler.jsonc` es público.
- **Clave del cifrado:** `TEXTO_CLAVE`, también de tipo «Secreto» en Cloudflare. Es una contraseña de 32 caracteres o más (se recomiendan 48) creada con el generador del gestor de contraseñas del administrador y **guardada allí**: es la única copia. Con ella se cifra el texto de peticiones y acciones de gracias antes de guardarlo. Si se pierde, esos textos no se pueden recuperar; si falta, La capilla no guarda nada nuevo (responde «sin-clave»). Nunca se escribe en el repositorio ni en un chat.
- **Pruebas:** `npm run test:worker` (primero comprueba que el servidor se puede empaquetar, como al publicar; después, Vitest, dentro del mismo motor que Cloudflare y con una base de datos local vacía). La publicación no sigue si fallan.
- **Estreno (15 dic 2026):** La capilla está visible para todos y ocupa el sitio de «Escuchar» en la barra; «Escuchar las lecturas» está en Hoy. Ya no hay interruptor oculto.
- **Copia de seguridad:** ver el apartado siguiente.
- **La base de datos se creó una vez** con el flujo manual «Crear base de datos» (`.github/workflows/crear-base-datos.yml`).

## Copia de seguridad de La capilla

Cada madrugada (4:47 en Madrid en invierno, 5:47 en verano) el servidor guarda una copia cifrada de La capilla en otra base de datos, `la-palabra-copias`, también en la Unión Europea. Diseño: `docs/superpowers/specs/2026-12-26-copia-base-datos-design.md`. Código: `worker/copia.js`, `worker/borrados.js` y `recuperar/`.

- **Se copia** todo lo que la familia comparte. **No se copian** los accesos abiertos, los avisos activados ni lo que solo vive unos días. Las dos listas están en `worker/copia.js`; una tabla nueva sin apuntar en una de ellas hace fallar una prueba.
- **La clave** sale de `TEXTO_CLAVE`: sin ella, las copias no se pueden abrir.
- **Se comprueba** releyéndola entera. Solo entonces vale. Se guardan 21 días.
- **Si falla** 36 horas seguidas, el administrador recibe un aviso al día. En su panel hay una línea con la última copia.
- **Lo borrado a propósito** se anota (tipo, número y fechas, sin nombres ni textos) y no reaparece al recuperar. Los cambios de texto posteriores a la copia sí se pierden.
- **No cubre** perder la cuenta de Cloudflare, donde están las dos bases, ni perder `TEXTO_CLAVE`.
- **Límite:** el plan gratuito da 10 ms de proceso por tarea. Con datos inventados, alcanza hasta unas 600 peticiones y 5.000 velas. Si se pasa, la copia falla y llega el aviso: habría que repartirla en más tareas.

**Se pone en marcha sola.** Al publicar, `scripts/preparar-copias.mjs` crea la base `la-palabra-copias` en la Unión Europea si no existe, y la publicación le aplica `migrations-copias/`. Si algo falla ahí, no se publica nada.

**Recuperar.** Antes de nada, probar la vuelta atrás de Cloudflare (Time Travel, 7 días): suele bastar. Si no:

1. Anotar el punto actual de la base real: `npx wrangler d1 time-travel info la-palabra`. Es lo que permite deshacer.
2. En `recuperar/wrangler.jsonc`, poner el identificador de `la-palabra-copias`. Desplegar con `npx wrangler deploy -c recuperar/wrangler.jsonc` y crear los secretos `TEXTO_CLAVE` (la de siempre) y `RECUPERAR_CLAVE` (nueva, de 32 caracteres o más).
3. Ver las copias (`GET /`), ensayar (`POST /?copia=ID`) y, si las cifras cuadran, recuperar (`POST /?copia=ID&hacer=si`). Siempre con la cabecera `Authorization: Bearer <RECUPERAR_CLAVE>`.
4. Borrar el servidor: `npx wrangler delete -c recuperar/wrangler.jsonc`. Cada persona tendrá que volver a entrar y a activar sus avisos.

Si la base de destino es nueva, hay que crear antes sus tablas (`npx wrangler d1 migrations apply <base> --remote`) y poner su identificador en `recuperar/wrangler.jsonc`: sin tablas, la recuperación falla.

**Para un ensayo no sirven estos pasos tal cual**: `recuperar/wrangler.jsonc` apunta a la base de verdad, y `hacer=si` la cambia. Ver `docs/superpowers/specs/2026-12-30-ensayo-recuperacion-design.md`.

## Instalarla en el móvil

- **iPhone**: abre la dirección en **Safari** → botón Compartir → **Añadir a pantalla de inicio**. En iPhone solo funciona desde Safari.
- **Android**: abre la dirección en **Chrome** → aparece el aviso «Instalar» (o menú ⋮ → **Instalar aplicación**).

Instalada, el sistema no borra los datos guardados. En Safari, si se usa como web sin instalar, iOS puede borrarlos tras unas semanas sin abrirla.

## Santoral

Cada día la app muestra un santo: en la portada (miniatura y nombre) y en una tarjeta propia al final, con imagen y biografía breve. También sale en «Texto seguido» y en el mensaje de WhatsApp.

- **Datos:** `data/santoral/MM.json`, un fichero por mes, válido para todos los años. Cada día tiene `nombre`, `subtitulo`, `bio` (unas 60-110 palabras) y, si hay imagen, `imagen` y `credito`.
- **Criterio:** el santo que celebra la liturgia en España ese día o, si no hay celebración, el más conocido de la fecha.
- **Biografías:** redactadas para la app a partir de fuentes fiables y revisadas por jTrifón antes de publicarse.
- **Imágenes:** obras de dominio público o con licencia libre de Wikimedia Commons, reducidas a formato WebP (menos de 160 KB). El crédito de cada una se muestra bajo la biografía.
- **Corregir un santo:** edita su entrada en el JSON del mes desde GitHub. Las pruebas comprueban que el mes tiene todos los días y que cada imagen existe.

Un mes sin fichero simplemente no muestra santo.

### Propio de la diócesis de Getafe

`data/santoral/getafe.json` recoge los santos y fiestas propios de la diócesis (clave `MM-DD`). Ese día pasan por delante del santo general, que queda debajo («También hoy: …» en la portada y plegado al final de la ficha).

- **Campos:** los del santoral (`nombre`, `subtitulo`, `bio`, `imagen`, `credito`) y además `lugar`, `frase` (lema o cita breve del santo), `enlace` (su página en diocesisgetafe.es) y `wa` (frase para el WhatsApp).
- **`grande: true`** añade en la portada la tarjeta marrón «Hoy en nuestra diócesis», con botón de WhatsApp. Solo para las fiestas grandes (Santa Maravillas, la patrona, la dedicación de la catedral); los demás santos diocesanos salen solo en la fila del santo.
- **Fechas:** del calendario litúrgico diocesano. **Biografías:** propias y revisadas, como el resto del santoral. No se copian textos de la web de la diócesis: su aviso legal lo prohíbe sin autorización; se enlaza.

## Mis eventos

Cada persona añade sus fechas desde «Calendario y más» → «Añadir un evento»: cumpleaños, santo, aniversario de fallecimiento, aniversario de boda u otra celebración. Solo día y mes, **sin año**. Se guardan **solo en ese móvil** (clave `pl-eventos`) y entran en la copia de seguridad.

El día del evento, la portada muestra su tarjeta con un botón para felicitar o recordar por WhatsApp; unos días antes, un aviso (siete en los aniversarios, para encargar una misa; dos en los demás). El calendario marca cada día con un icono pequeño: cruz con luz, globos, aureola, anillos o estrella.

**Compartir.** Desde la ficha de un evento («Compartir») o desde la lista («Compartir varios»), la app prepara un WhatsApp con un enlace. El enlace lleva las fechas dentro, en base64url, dos veces: tras «#», que no sale del móvil, y tras «?», porque en iPhone a veces se pierde lo de «#». **Consecuencia:** GitHub, que sirve la web, ve en sus registros internos el nombre de pila y el día y mes al abrirse el enlace. No hay servidor propio ni cuentas.

**Recibir.** Si el enlace se abre dentro de la app, se eligen las fechas y se añaden. En iPhone, WhatsApp lo abre en Safari, que no comparte datos con la app instalada: ahí se toca «Copiar y abrir La Palabra» y, ya en la app, «Añadir los eventos recibidos». Una fecha que ya se tiene (mismo tipo, nombre y día, sin importar mayúsculas ni tildes) no se repite. Un enlace roto o manipulado se ignora.

## Mis intenciones y el Rosario

- **Mis intenciones** se abre desde el bloque «Orar» de la portada. Es para rezar a solas: desde ahí no se avisa a nadie. Al tocar una se puede dar gracias, cambiarla o quitarla, y «Rezar ahora» las pasa de una en una. Se elige «Pido por» o «Doy gracias por» y se escribe la intención en una frase; «Dar gracias» la pasa a «Doy gracias por», que se borra sola al mes. Se guarda solo en el móvil (clave `pl-rezo`, la de siempre) y entra en la copia de seguridad.
- **Lo que llevas hoy** empieza en blanco cada día. Lo de la última oración de la semana aparece arriba con «Sigue» o «Dar gracias».
- **De noche** (de 22:00 a 4:00) «Cerrar el día» va primero y los 2, 5 y 10 minutos siguen disponibles. Pasos: respirar, cómo ha ido el día, pedir perdón (30 segundos de silencio; «Hoy no» lo salta) y buenas noches. Del paso de pedir perdón no se guarda, cuenta ni envía nada, y sus textos están aprobados por el párroco: no cambiarlos sin revisión.
- **Rosario**: al empezar, «Ofrecido por…» (todas, algunas o «por los que rezamos este Rosario»). Las intenciones se reparten entre los misterios sin repetir; el que queda libre lleva su petición fija (`PETICIONES_ROSARIO` en `js/intenciones.js`, revisadas a mano: no cambiarlas sin revisión).

## Las fechas de cada uno

La web no guarda fechas de nadie: cada persona añade las suyas en «Mis eventos» o las recibe por WhatsApp, y se quedan solo en su móvil (entran en la copia de seguridad). Desde la versión v39 ya no existe `data/familia/`.

## Calendario y cumpleaños

El calendario de «Más» permite ir a cualquier mes, desde un año antes hasta dos después del actual, aunque todavía no tenga lecturas. Los días sin lecturas se ven en tono suave. Al tocarlos se abre una ficha con su santo (si ese mes tiene santoral), sus eventos y el botón «Añadir un evento este día». Bajo el calendario, la lista «Este mes» recoge los eventos del mes.

Un santo admite una fiesta que cambia cada año: `movil: "trinidad"` en lugar de `fecha` (la Santísima Trinidad, 56 días después de Pascua). El santo de un difunto ya no es un caso aparte: se recuerda en su aniversario.

## Pruebas automáticas

Cada vez que se sube un cambio, GitHub ejecuta las pruebas de `tests/app.spec.js` en un móvil simulado y **solo publica si todas pasan**. Antes comprueba que el cambio llegó por una pull request; la única excepción es el PDF de cada mes (`scripts/revisar-origen.mjs`). Las meditaciones no se publican hasta que Juan las lee y las aprueba. Si alguna falla, la app sigue con la versión anterior y GitHub avisa por correo. El detalle está en la pestaña **Actions** del repositorio.

Qué se comprueba:

- **Cada PDF de `data/pdf/`** se lee completo y sin avisos. Si archimadrid cambia el formato, salta aquí antes de que la familia vea lecturas rotas.
- Que las lecturas llegan solas, la carga manual, las tarjetas, el tamaño de letra, la barra y el calendario.
- La voz, con los fallos del iPhone simulados.
- Compartir (WhatsApp y PDF), las nueve ilustraciones, el funcionamiento sin conexión y que los números de versión coinciden.

Las pruebas viven siempre el 2 de diciembre de 2026, para que el resultado no dependa del día en que se ejecutan.

Para ejecutarlas en un ordenador (hace falta Node.js): `npm install`, `npx playwright install chromium` y `npm test`.

## Probarla en tu ordenador

```bash
python3 -m http.server 8000
# y abre http://localhost:8000
```

El *service worker* solo funciona en `https://` o en `localhost`, no abriendo el fichero con doble clic.

## Publicar cambios

1. Antes de cada subida, ejecuta `python3 scripts/nueva-version.py`. Sube el número de versión y marca los ficheros de estilos y código con `?v=N`.
2. Sube los cambios. La app coge la versión nueva la próxima vez que se abra con conexión.

*Por qué el paso 1:* GitHub Pages deja que el navegador guarde cada fichero hasta 10 minutos. Sin el `?v=N`, el móvil puede mezclar la página nueva con estilos o código antiguos y la pantalla se descoloca (pasó el 2 de diciembre de 2026).

## Si el PDF de un mes no se lee bien

Si archimadrid cambia la maquetación del PDF, la app avisa en «Meses cargados». El lector está en `js/lector-pdf.js`. Pásale el PDF a Claude junto con ese fichero para ajustarlo.
