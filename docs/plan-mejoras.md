# Plan de mejora de La Palabra de hoy

> **Documento histórico.** El plan vivo está en https://claude.ai/artifact/9GimKJ7tcfghbatLYTFai7 (27 dic 2026).

Revisión de diciembre de 2026, hecha sobre capturas de la app en un móvil de 390 px de ancho (modo claro y oscuro) y sobre las imágenes que genera.

## 1. Diagnóstico de fondo

La app sirve a **dos tipos de usuario con necesidades distintas**, y la interfaz actual los mezcla:

- **Lector** (la familia): abrir, leer o escuchar las lecturas de hoy y cerrar. Quiere rapidez, letra cómoda y nada que configurar.
- **Difusor** (jTrifón): preparar tarjetas, Estados y textos para WhatsApp, y escribir las reflexiones.

Hoy la pantalla principal está pensada para el difusor. Se abre en «Tarjetas», tiene una barra fija de tres botones para compartir y el editor de reflexiones aparece al final de la lectura. El lector tiene que atravesar todo eso para leer. **La idea que guía el plan es que la app sea primero para leer y que compartir quede a un toque.**

## 2. Hallazgos de UX/UI

Por gravedad: **alta** cuando dificulta el uso principal, **media** cuando molesta o confunde y **baja** cuando es un detalle de acabado.

| # | Hallazgo | Gravedad | Propuesta |
|---|---|---|---|
| U1 | La cabecera ocupa media pantalla (unos 400 px de 844). La primera lectura no se ve sin desplazar. | Alta | Cabecera compacta, de unos 200 px, que se reduce a una barra al desplazar. La ilustración se conserva como seña de identidad. |
| U2 | La app se abre en «Tarjetas», que son imágenes: letra de unos 11 pt en pantalla, sin poder ampliarla, sin modo oscuro ni lector de pantalla. | Alta | **Decidido**: tarjetas de lectura con texto real, una por lectura, que se pasan deslizando. Las imágenes se generan solo para compartir. |
| U3 | La barra fija de compartir (PDF, Texto, Estado) está siempre visible, también mientras se lee. Quita espacio y compite con la lectura. | Alta | Sustituirla por una barra de navegación inferior: **Hoy · Escuchar · Compartir · Más**. |
| U4 | Compartir está repartido en tres botones con lógicas distintas: «Texto» copia al portapapeles, mientras que «PDF» y «Estado» abren el menú de compartir. | Media | Un único «Compartir» que abra una hoja con vista previa y tres opciones claras: imagen para Estado, tarjetas en PDF y texto, este último también por el menú nativo y directo a WhatsApp. |
| U5 | No se puede cambiar el tamaño de letra. Es clave para los mayores de la familia. | Alta | Control A− / A+ en la vista de lectura, que se recuerde en cada móvil. |
| U6 | El panel «Para vivir hoy» aparece vacío y plegado al final de todo. El lector no sabe qué es y en realidad es una herramienta del autor. | Media | Mostrar la reflexión, si existe, dentro de la lectura (ya se hace) y llevar el editor a «Más → Escribir reflexiones». |
| U7 | «Meses cargados» usa lenguaje técnico («avisos», «Revisado: completo») y está al final de la página. | Media | Pasarlo a «Más → Lecturas del mes», con un lenguaje como «Diciembre listo ✓» o «Faltan 2 días, avisa a jTrifón». |
| U8 | Cargar el PDF obliga a salir a archimadrid, descargarlo y encontrarlo en «Archivos». Es el punto de abandono más probable, sobre todo en iPhone. | Alta | Guía paso a paso con capturas de iPhone y Android dentro de la app. La solución de fondo está en las medidas F1 y F2. |
| U9 | El carrusel de tarjetas deja mucho hueco en blanco bajo las imágenes, y los puntos indicadores son diminutos. | Media | Tarjetas a altura fija con vista previa uniforme, o una cuadrícula de miniaturas que se amplían al tocarlas. |
| U10 | ~~La imagen para Estados deja medio lienzo vacío.~~ | — | **Descartado**: se elimina la imagen para Estados (decisión del 2 dic 2026). |
| U11 | La portada deja un hueco grande entre la cita y la lista de lecturas. | Baja | Ajustar el espaciado. |
| U12 | La cabecera repite información: «Buenas noches · hoy», el día de la semana en el título y la celebración. | Baja | Un saludo, la fecha y la celebración. El color litúrgico se queda en la insignia. |
| U13 | En las escenas de fondo claro (Pascua, solemnidades de blanco), el texto blanco puede quedar con poco contraste. | Media | Velo oscuro mínimo garantizado bajo el texto y comprobación de contraste en cada escena. |
| U14 | Las 4 o 5 imágenes de las tarjetas se generan cada vez que se cambia de día, aunque no se vayan a compartir. En móviles antiguos esto va lento. | Media | Generarlas solo al entrar en «Compartir». |
| U15 | Cuando hay una versión nueva de la app, no se avisa. | Baja | Aviso discreto: «Hay mejoras. Toca para actualizar». |

## 3. Medidas funcionales

| # | Medida | Valor | Esfuerzo | Comentario |
|---|---|---|---|---|
| F1 | **Lecturas del mes sin PDF para la familia.** jTrifón carga el PDF una vez, la app publica el mes ya procesado y los demás móviles lo descargan solos. | Muy alto | Medio | **Bloqueo legal**: los textos son de la CEE, y publicarlos en una web abierta es redistribuirlos. Requiere permiso de la CEE o de la Archidiócesis, o un alojamiento con acceso restringido. Ver el apartado 5. |
| F2 | **Abrir el PDF desde WhatsApp.** Se reenvía el PDF al grupo familiar y se abre con «La Palabra». | Alto | Bajo | Funciona en Android (*Web Share Target*). iPhone no lo permite a las PWA, así que allí sigue siendo «Guardar en Archivos» y cargar. |
| F3 | **Reflexiones publicadas por jTrifón.** Las escribes tú (o te las propone Claude y tú las revisas) y llegan solas a toda la familia. | Alto | Bajo-medio | Es texto propio, sin problema de derechos. Se guardan en el repositorio (`data/reflexiones/2026-12.json`). |
| F4 | **Reflexiones generadas automáticamente cada mes** mediante una tarea programada en GitHub (*GitHub Action*) que llama a la API de Claude. | Medio | Medio | Sin servidor propio. La clave de la API se guarda como secreto de GitHub y no viaja en la app. Coste de céntimos al mes. Siempre con tu revisión antes de publicar. |
| F5 | **Tamaño de letra y modo noche o sepia.** | Alto | Bajo | Ver U5. |
| F6 | **Calendario mensual y acceso a «Próximo domingo»**, para preparar la misa dominical. | Medio | Bajo | |
| F7 | ~~Notas personales por día~~ | — | — | **Descartado** (decisión del 2 dic 2026): poco valor para el uso real de la app. |
| F8 | **Información de la parroquia PSVP**: horarios de misa y avisos. | Medio | Bajo | Un fichero que mantienes tú en el repositorio. Convierte la app en una herramienta parroquial (ver la decisión del apartado 5). |
| F9 | **«Avisar a jTrifón»**: botón que prepara un WhatsApp con el mes y los avisos cuando un PDF no se lee bien. | Medio | Bajo | Mejora el mantenimiento: te enteras del fallo y del mes exacto. |
| F10 | **Copia de seguridad**: exportar e importar notas y reflexiones (cambio de móvil). | Bajo | Bajo | |
| F11 | **Recordatorio diario** («Ya están las lecturas de hoy»). | Medio | Alto | En iPhone exige tener la app instalada y un servidor de notificaciones. Lo aplazaría. |
| — | Estadísticas de uso | — | — | **No recomendado**: exige recoger datos de uso y para una app familiar no compensa. |

## 4. Plan por fases

Las estimaciones son en **sesiones de trabajo conmigo** (unas 1–2 horas cada una, incluida tu prueba en el móvil).

**Fase 1 — Lectura cómoda y compartir claro (2–3 sesiones).**
U1, U2, U5, U4, U6, U10, U11, U13 y U14.

*Estado (2 dic 2026): **Fase 1 cerrada** y probada en iPhone. U13 resuelto con un velo adaptativo que garantiza contraste ≥ 4,5:1 en todas las escenas.* Es el mayor salto de calidad con el menor riesgo: no cambia cómo se guardan los datos.

**Fase 2 — Navegación y orden (2–3 sesiones).**

*Estado (2 dic 2026): hechos U3 (barra inferior Hoy · Escuchar · WhatsApp · Compartir · Más, con mini reproductor), U7 (lecturas cargadas en «Más»), F6 (calendario y próximo domingo) y F9 (avisar a jTrifón, retirado después). U15 deja de ser necesario: el código se pide primero a la red. Pendientes: U8, U9, U12 y F2. F7 descartado.*

*Incidencia (2 dic 2026): al publicar la Fase 2, un iPhone mezcló la página nueva con estilos y código antiguos guardados por el navegador. Corregido con `?v=N` en los ficheros y `scripts/nueva-version.py`.*
U3 (barra inferior), U7, U8, U9, U12 y U15, más F6, F9 y F2. Antes de empezarla conviene **dividir `index.html` (1 600 líneas) en varios ficheros**: lector del PDF, dibujo de tarjetas, voz e interfaz. *(Hecho el 2 dic 2026: `css/app.css` y 13 ficheros en `js/`.)* Hoy cualquier cambio toca un fichero enorme, y esa es la principal deuda técnica (el coste futuro de haber ido rápido al principio).

**Fase 3 — Contenido compartido (según las decisiones del apartado 5).**

*Estado (2 dic 2026): F1 hecho con la **opción A sencilla**, por decisión de jTrifón: los PDF se suben a `data/pdf/` y cada móvil los descarga solo. Riesgo aceptado: los textos quedan en una web pública. La opción B (intermediario en Cloudflare) se descartó por depender de más piezas.*
F3, después F4, F8 y, si se resuelve lo legal, F1. F10 y F11 cuando haya demanda.

Después de cada fase: prueba en un iPhone y un Android reales con el PDF del mes en curso, antes de dar la fase por cerrada.

## 5. Decisiones pendientes

1. **Alcance: ¿familia o parroquia?** La insignia «para PSVP» apunta a la parroquia. Si la app va a circular entre feligreses, cambian tres cosas: la cuestión de derechos (F1) pesa mucho más, la información parroquial (F8) gana valor, y conviene que la parroquia esté de acuerdo con el uso de sus siglas.
2. **Derechos de los textos.** Antes de F1, consultar a la CEE o a la Archidiócesis de Madrid. Esto es criterio mío, no un análisis jurídico: si la app es parroquial, conviene que lo vea alguien con conocimiento del tema o la propia diócesis.
3. **Reflexiones**: ¿las escribes tú (F3), las genera Claude con tu revisión (F4), o ambas?

## 6. Riesgos

- **Crecer sin orden**: añadir funciones sin la división en ficheros de la Fase 2 hará cada cambio más lento y frágil.
- **Dependencia del formato del PDF**: si archimadrid cambia la maquetación, el lector falla. Ya hay avisos; F9 acorta el tiempo de reacción.
- **iPhone**: Apple limita las PWA (notificaciones, abrir archivos desde otras apps). Hay que probar ahí cada fase.

## 7. Cambios de alcance

- **2 dic 2026**: se retiran las reflexiones «Para vivir hoy» (U6, F3, F4) y «Avisar a jTrifón» (F9), por no aportar utilidad en el uso real.
- **2 dic 2026**: limpieza del código heredado del artefacto, cabecera simplificada (U12), tarjetas sueltas con marco de altura fija (U9) y **pruebas automáticas**: GitHub ejecuta 13 pruebas antes de cada publicación (incluida la lectura de cada PDF de `data/pdf/`) y solo publica si pasan.
- **3 dic 2026**: santoral con imagen y biografía breve (un santo cada día). Diciembre preparado; el resto del año, mes a mes y revisado por jTrifón.
