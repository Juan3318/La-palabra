# Comunidad de oración en la nueva app (lapalabradehoy.org)

Diseño acordado con Juan el 12 dic 2026. Bocetos: https://claude.ai/artifact/VZGKr9dpi5LVB52rXfaWxV

Las decisiones de Juan van tal cual. Lo que es propuesta de Claude, aún sin confirmar, va marcado **[propuesta]**. Lo que falta por definir va en «Pendiente».

## 1. Para qué

La app es un medio, no el fin. El fin es **ayudar a la familia de fe de Juan a mantener la fe y la ilusión, a descansar en los brazos de Dios, a orar y a compartir**. Hoy el grupo comparte por WhatsApp y reza unos por otros; lo que importa es la sensación de **no estar solo, de sentirse arropado**. WhatsApp no se queda corto: la nueva app reúne en un solo sitio el rezo personal, el rezo en común y lo que preocupa a cada uno, y hace visible que nos tenemos presentes en la oración.

**Para quién.** Unas 20 personas que se conocen: familia y comunidad parroquial. No es una app para el público general. (Juan valoró reducirlo solo a la familia por el RGPD; queda abierto, ver «Pendiente».)

**Contexto.** La app se traslada de `juan3318.github.io/La-palabra` a `lapalabradehoy.org` (Cloudflare) antes de enero de 2027. La antigua se congela con un aviso de mudanza y no se mantiene. No se pasan datos entre las dos: está hablado con los usuarios. La comunidad solo existe en la nueva.

## 2. Criterios que guían cada decisión

1. **Sosiego, no obligación.** Nada de rachas, puntos ni reproches. Se celebra lo rezado y nunca se señala lo que falta ni quién falta.
2. **Sencillez antes que cantidad.** Pocas funciones, bien acabadas. Pensado también para los mayores de la familia.
3. **Compartir lo que une.** «Rezo por ti», no contadores de popularidad ni publicaciones.
4. **Empujar hacia fuera**: hacia la misa, la familia y la comunidad, no a pasar más rato en la pantalla.

## 3. Objetivos, no objetivos y antiobjetivos

**Objetivos**
- Pedir oración y dar gracias dentro de la app, eligiendo quién lo ve y si aparece el nombre.
- Que quien pide sepa que otros rezan por él, y que todos reciban la respuesta como acción de gracias.
- Avisos en el móvil para lo que importa.
- Rezar juntos por una intención (Fase 2): Rosario viviente con plazo, novenas en comunidad y Rosario en directo en ocasiones. Ver sección 7.
- Que Juan decida quién entra.

**No objetivos**
- Sustituir el grupo de WhatsApp.
- Chat, comentarios o mensajes entre personas.
- Abrir la comunidad al público.
- Pasar a la nueva app los datos guardados en los móviles con la antigua.

**Antiobjetivos** (fracaso aunque funcione)
- Que alguien se sienta vigilado o en falta por no haber rezado.
- Que una petición íntima llegue a quien no debía.
- Que los avisos agobien o suenen de noche.
- Que entrar sea tan difícil que los mayores se queden fuera.

## 4. Restricciones

- **Todo en Cloudflare** (decisión de Juan): la app ya se sirve allí desde un Worker solo de ficheros (`wrangler.jsonc`, trabajo `publicar-cloudflare` de `.github/workflows/publicar.yml`).
- **Inicio de sesión con Google** (decisión de Juan). Juan aprueba siempre cada alta.
- La parte personal sigue funcionando **sin registrarse y sin conexión**, como hoy: lecturas, Orar, Rosario, Mis intenciones, Mis eventos. Lo personal sigue solo en el móvil.
- App web instalable (PWA), sin tienda de aplicaciones. En **iPhone, los avisos solo llegan con la app instalada en la pantalla de inicio desde Safari** (iOS 16.4 o posterior) y con permiso aceptado.
- Las creencias religiosas son **categoría especial de datos (RGPD, art. 9)**.
- Juan tiene experiencia técnica limitada: el código debe ser entendible y mantenible, con pruebas automáticas, como el resto del proyecto (Playwright en `tests/app.spec.js`).
- Plazo deseado: estreno de la comunidad en torno a enero. Es justo; si se aprieta, se estrena con menos.

## 5. Enfoques considerados

| | A. Todo en Cloudflare | B. Supabase + Cloudflare | C. Firebase |
|---|---|---|---|
| Qué es | El Worker que ya sirve la app hace también de servidor, con base de datos de Cloudflare | Base de datos, identificación y tiempo real de Supabase; la app sigue en Cloudflare | Plataforma de Google con casi todo hecho |
| A favor | Un solo proveedor, ya funcionando; gratis a esta escala; todo bajo control | Menos código propio de base de datos y tiempo real | Lo más completo, avisos incluidos |
| En contra | Más código propio en identificación y avisos, y más responsabilidad de seguridad | Segundo proveedor; reglas de seguridad mal puestas, causa clásica de fugas; los avisos siguen siendo nuestros | Dependencia fuerte de Google y datos de fe de la familia en Google |

**Elegido: A, con inicio de sesión de Google** (Juan). Motivo: un proveedor, una cuenta y un sitio donde mirar si algo falla. Las piezas delicadas se hacen con bibliotecas conocidas, pruebas y una revisión de seguridad antes del estreno. Google solo confirma la identidad; aprobación, grupos y peticiones viven en Cloudflare.

Alternativa de respaldo: si el inicio de sesión de Google no funciona bien en un iPhone con la app instalada (ver Fase 0), se usan **llaves de acceso** (*passkeys*: huella o cara, sin contraseña).

## 6. Lo que ve cada persona

Las pantallas siguen los bocetos. Textos e iconos se afinarán al construir.

### 6.1 Navegación
- Barra inferior de cinco pestañas: **Hoy · Escuchar · Comunidad · Compartir · Más**. «Comunidad» es nueva. «Compartir» sigue siendo lo de hoy (compartir las lecturas); pedir oración y dar gracias se hace desde el botón «Compartir» de la pestaña Comunidad.
- **Portada**: bloque nuevo «Nuestra comunidad» encima de «Orar», con el avance de la oración compartida en curso (Rosario viviente o novena) y tu misterio si tienes uno, la última petición y la última acción de gracias que puedes ver, y el próximo Rosario en directo. Sin registrarse, el bloque invita a unirse en una línea [propuesta].

### 6.2 Unirse (registro)
- «Únete a la comunidad»: explicación breve, tres pasos (entras con Google, Juan te da paso, te llega un aviso) y el botón «Continuar con Google».
- Texto «Lo que guardamos»: «Tu nombre, tu correo y lo que tú decidas compartir. Nada de esto es público: no aparece en internet ni lo ve nadie de fuera de la comunidad. Puedes darte de baja y borrar lo tuyo cuando quieras.» (Juan decidió **no** incluir un compromiso de que el administrador no lee las peticiones.)
- Casilla de consentimiento y texto legal: pendiente de revisión jurídica (ver «Pendiente»).
- Tras entrar con Google, la persona queda **en espera**: «Juan revisará tu solicitud». No ve nada de la comunidad hasta que la aprueba.
- Nombre visible: el nombre de pila de Google, editable por la persona [propuesta].

### 6.3 Comunidad: peticiones y acciones de gracias
- Pestañas: **Peticiones · Gracias · Rosario**.
- Cada tarjeta: quién (o «Alguien de la comunidad»), cuándo, para quién, el texto y cuántas personas rezan.
- **Para quién** [decisión de Claude, porque los grupos son privados]: quien recibe una petición dirigida a un grupo o a personas ve «Para ti» o «Para ti y N personas más», nunca el nombre del grupo ni quiénes son los demás. Solo el autor ve «Solo para «Hermanos»». (El boceto de la lista muestra el nombre del grupo: se corregirá.)
- **Quién reza** [decisión de Claude]: los nombres de quienes rezan solo los ve el autor, también en una petición sin su nombre. Los demás ven solo el número.
- **«Rezo por ella/él/esto»**: un toque; queda marcado («Ya rezas»). Se puede deshacer [propuesta]. [decisión de Claude] El contador cuenta **personas distintas**. Al día siguiente el botón vuelve a estar disponible: cada vez que se reza queda en el historial del autor («Ana ha rezado por ti · hace 10 min»), pero la misma persona sigue contando una vez.
- **«+ A mis intenciones»**: copia la petición a «Mis intenciones» del móvil (lista local `pl-rezo`), para llevarla a la oración y al Rosario personal.
- Acciones de gracias en dorado, con «Doy gracias».
- Orden: lo más reciente primero.

### 6.4 Compartir
- «Pido oración» / «Doy gracias».
- Texto libre (hasta 280 caracteres [propuesta]).
- **¿Quién lo ve?**: toda la comunidad · uno de mis grupos · elegir personas.
- [decisión de Claude] Con un grupo o con personas, **los destinatarios se fijan al publicar**: cambiar después el grupo no cambia quién ve esa petición, y la acción de gracias llega a esas mismas personas. «Toda la comunidad» incluye a quien entre después mientras la petición siga activa.
- **¿Cómo aparece?**: con mi nombre · sin mi nombre. Con «sin mi nombre», aviso: «En un grupo pequeño, lo que escribes puede dar pistas de quién eres.»
- Abajo, a quién llegará el aviso: «Los 5 de «Hermanos» recibirán un aviso».

### 6.5 Mi petición
- «5 personas rezan por ti», con los nombres de quienes rezan y las últimas oraciones («Ana ha rezado por ti · hace 10 min»; «Luis la ha ofrecido en el Rosario»).
- **«Ha llegado la respuesta: dar gracias»**: la petición pasa a acción de gracias, la ven las mismas personas y les llega aviso.
- Editar y retirar.
- *(26 dic: sustituido por `2026-12-26-peticiones-en-reposo-design.md`.)* **Caducidad** [propuesta]: se retira sola a los 14 días de crearse o de renovarse, salvo que se pulse «Mantenerla más tiempo». Lo agradecido se retira a los 30 días, como en «Mis intenciones».

### 6.6 Mis grupos
- Cada persona crea **sus propios grupos** con usuarios registrados (decisión de Juan). Solo ella los ve.
- Crear, renombrar, cambiar miembros y borrar.
- **Los grupos siguen siendo privados y no se pueden abandonar** (decisión de Juan, 16 dic 2026). Quien está en un grupo no lo sabe, así que no se le enseña el nombre que puso otro, y nadie rechaza las peticiones de una persona concreta ni se señala quién falta. Para no sentirse agobiado, cada uno elige sus avisos (6.7).
- **Quien entra en un grupo solo ve lo que se envía a partir de entonces** (decisión de Juan, 16 dic 2026). Lo enviado antes sigue llegando a las mismas personas de entonces, como dice el punto 6.2.
- **Cambiar un grupo debe estar a mano** (Juan, 16 dic 2026): hoy solo se llega desde «Más» → «Mis grupos». Pendiente: «Cambiar» junto a cada grupo en «¿Quién lo ve?», «Mis grupos» dentro de La capilla y una pantalla del grupo que explique cómo añadir y quitar.
- Si un miembro se da de baja, sale de todos los grupos y de los destinatarios de las peticiones activas.

### 6.7 Avisos
- Qué se avisa (decisión de Juan):
  - Petición o acción de gracias **para todos** → a todos los registrados.
  - Dirigida a **personas o a un grupo** → solo a esas personas.
  - **Nueva solicitud de registro** → a Juan.
  - [propuesta] A quien pidió, cuando alguien reza por lo suyo (agrupado, como mucho un aviso cada pocas horas); a quien solicitó entrar, cuando Juan le da paso; convocatoria de Rosario en directo.
- **Cada persona elige qué avisos le llegan, y entra en la Fase 1C** (decisión de Juan, 16 dic 2026): «Todo lo de la familia», «Solo lo que me piden a mí» o «Nada; ya entro yo». Esto sustituye la idea de poder abandonar un grupo.
- **Silencio de 22:00 a 8:00** activado de serie: los avisos de esa franja se envían a las 8:00 [propuesta]. El aviso de registro a Juan sigue la misma regla.
- Quien no autoriza avisos o no tiene la app instalada (iPhone) lo ve todo igualmente al abrir la app. La app guía para instalarla y activar los avisos.
- Nunca se envía a quien no puede ver la petición. Nunca se avisa a alguien de su propia petición.

### 6.8 Administración (solo Juan)
- Desde «Más», visible solo para el administrador.
- **Solicitudes**: nombre, correo y fecha, con «Dar paso» o «Rechazar».
- **Comunidad**: lista de miembros; desde «⋯», dar de baja.
- [decisión de Claude] **Una solicitud rechazada se borra** (nombre y correo) en el momento. Esa cuenta puede volver a pedir entrar más adelante, y Juan recibiría otro aviso.
- La pantalla no muestra peticiones.
- Un solo administrador (Juan) [propuesta: prever un segundo para no depender de una persona].

### 6.9 Baja voluntaria
- Desde «Más», cualquiera puede darse de baja.
- [decisión de Claude, para guardar lo mínimo] **Toda baja, voluntaria o hecha por Juan, borra todo lo de esa persona**: peticiones, oraciones registradas (desaparece de los contadores y de los historiales de otros), grupos y suscripciones a avisos. No hay baja que conserve datos.

### Iconos y animaciones de las reacciones (decisión de Juan, 15 dic)

- **Iconos**: los emojis del propio móvil (🕯️ ❤️ 🙏 🙌). En iPhone son los mismos que en WhatsApp. La app no incluye dibujos de WhatsApp ni de Apple: no se pueden copiar. El corazón es rojo ❤️, no blanco.
- **Animaciones**: «como WhatsApp» para todas las reacciones (el emoji o el número da un salto y vuelve, menos de medio segundo) y «sube y se va» para encender una vela (la 🕯️ sale del botón, sube y se desvanece en algo más de un segundo).
- Se ven también con «Reducir movimiento» activado en el móvil. Juan acepta ese coste: son cortas, solo ocurren al tocar y no parpadean.
- Descartados: los iconos Fluent 3D y las animaciones con halos, confeti y corazones por la tarjeta.

### 6.10 Experiencia: recorridos, estados y accesibilidad

Regla del proyecto (`CLAUDE.md`): se diseñan los recorridos completos y sus estados, no solo las pantallas. Bocetos de esta sección en la fila «Recorridos y estados» del lienzo.

**Primera vez (alta)**
1. Sin registrarse, la pestaña Comunidad muestra la invitación «Únete a la comunidad» (6.2). Lo personal sigue igual.
2. **En iPhone, primero instalar.** Si la app está abierta en Safari y no instalada, antes de Google aparece la guía «Añádela a tu pantalla de inicio», con tres pasos dibujados. Motivo: en iPhone, la app instalada no comparte datos con Safari, así que quien se registra en Safari tendría que volver a entrar desde la app instalada, y además solo la instalada recibe avisos. En Android se ofrece instalar, pero no se obliga.
3. «Continuar con Google» → casilla de consentimiento → **en espera**: «Juan revisará tu solicitud. Te avisaremos cuando te dé paso.»
4. **Ahí se piden los avisos** (ver más abajo): es el primer momento en que su valor se entiende solo.
5. **Aprobado**: aviso y, al abrir, una bienvenida de una pantalla (pedir oración, rezar por otros, Rosario en común) que lleva a la Comunidad.
6. **Rechazado**: «No se ha podido completar tu solicitud. Si crees que es un error, habla con Juan.» Sin más detalle ni tono de culpa.

**Permiso de avisos**
- Nunca al abrir la app. El diálogo del móvil solo se puede mostrar una vez: si se rechaza, ya no se puede volver a preguntar desde la app.
- Antes del diálogo del sistema, una tarjeta propia explica para qué sirve: «¿Te avisamos cuando Juan te dé paso y cuando alguien pida oración?», con «Sí, avisadme» y «Ahora no». Solo «Sí» abre el diálogo del móvil.
- Si dijo «Ahora no», se le vuelve a ofrecer una vez al publicar su primera petición («¿Quieres saber cuándo rezan por ti?»), y desde «Avisos» cuando quiera.
- Si el móvil ya los tiene bloqueados, «Avisos» explica en tres pasos cómo activarlos en los ajustes del teléfono (iPhone y Android).

**Estados**
- **Vacío**: «Aún no hay peticiones. Puedes ser el primero en pedir oración», con el botón Compartir. En Gracias: «Cuando una petición tenga respuesta, aparecerá aquí.»
- **Cargando**: tarjetas en gris claro sin animación brusca; con movimiento reducido, estáticas.
- **Sin conexión**: aviso suave arriba («Sin conexión. La comunidad necesita internet; lo demás de la app funciona»). Lo que se está escribiendo no se pierde y se puede enviar al volver.
- **Error al enviar**: el texto se queda en el formulario, con «No se ha podido enviar. Inténtalo de nuevo».
- **Sesión caducada**: «Vuelve a entrar» con un toque de Google, sin perder lo escrito.

**Respuesta a cada acción**
- Tras compartir: «Compartido con los 5 de «Hermanos»» y la petición aparece arriba.
- «Rezo por»: el botón cambia a «Ya rezas» con un brillo breve. «Doy gracias» y «dar gracias» usan la animación de gratitud que ya tiene la app.
- Retirar una petición y darse de baja piden confirmación y dicen qué se borra.

**Lenguaje**
- Tuteo cálido y frases cortas. Se dice «aviso», no «notificación»; «entrar», no «iniciar sesión»; «darse de baja y borrar lo mío», no «eliminar cuenta».

**Accesibilidad (WCAG 2.2 AA, como `docs/revision-accesibilidad.md`)**
- Todas las pantallas nuevas en modo claro y noche, a 360 px y con la letra al máximo. Botones de 44 px como mínimo.
- El dibujo de cuentas del Rosario se lee como «14 de 20 misterios rezados hoy». Los contadores cambian con `role="status"`. No se usa solo el color para transmitir información: lo rezado se distingue también por la forma.
- Formularios con etiqueta visible y error junto al campo. Hojas y diálogos nativos, como el resto de la app.

**Validación con personas**: antes de programar la Fase 1, prueba con el prototipo navegable con tres familiares, uno de ellos mayor (guion en `docs/prueba-usuarios-comunidad.md`). Se cambia el diseño con lo que salga.

### 6.11 La capilla (decisiones de Juan, 13 dic 2026)
- El espacio compartido se llama **«La capilla»**: el lugar al que se acude a pedir, dar gracias o sumarse a lo de otros, y del que se vuelve a la vida. Donde este documento dice «Comunidad», léase «La capilla». El grupo se nombra en los textos como «la familia».
- **Pestaña «La capilla», con icono de oratorio, en lugar de «Escuchar»**. La barra se queda en cuatro botones (Hoy · La capilla · Compartir · Más). «Escuchar» pasa a un botón grande «Escuchar las lecturas» en Hoy; cada lectura conserva su propio botón. Hay que dejar en el lector un botón para empezar a escuchar todo, porque hoy solo lo arranca la pestaña (`js/voz.js`). Se comprueba en la prueba con familiares (tarea 1). Escuchar solo existe para las lecturas (las de hoy y las de otro día abiertas desde el calendario); La capilla no lee en voz alta, y el lector de pantalla del móvil cubre la accesibilidad. «Orar» conserva su botón «Escuchar» de cada paso.
- **Velas en lugar de «Rezo por»**: «Encender una vela» y, en cada petición, las velas encendidas. Quien pidió ve «5 velas encendidas por ti» y quiénes. Mismo funcionamiento que el contador.
- La capilla tiene tres secciones: **Peticiones · Gracias · Rezar juntos** (Rosario viviente, novenas y Rosario en directo). El botón principal es «+ Pedir o dar gracias». Al entrar, bajo el título, la frase de bienvenida «Deja aquí lo que llevas, o acompaña a quien lo necesita» (aprobada por Juan; se quita si en la prueba estorba).
- Boceto aprobado de la memoria de gracias (Navidad), en el lienzo.
- **Hoy es lo personal; La capilla es lo compartido** (Juan, 13 dic 2026). Hoy: lecturas, Orar, mi Rosario, Mis intenciones y la novena rezada a solas. Nada de la familia aparece en Hoy; La capilla solo se asoma con el número de su icono. Puentes, siempre por decisión de cada uno: «+ Llevarla a mis intenciones» (de la capilla a lo personal) y, en Hoy, «Rezarla con la familia en La capilla».
- **Prueba con la familia (13 dic):** la familia vio el prototipo y no pidió cambios. Se mantiene el diseño tal cual.
- **Estructura de La capilla, validada por Juan el 13 dic a falta de la prueba con familiares** (prototipo del 13 dic; lo que salga de la prueba puede cambiarla): cada pantalla lleva «LA CAPILLA» arriba y su título; La capilla tiene un tono propio, cálido. Entrada con **tres puertas** (Para ti · Peticiones y gracias · Rezar juntos) y dos botones (Pedir oración · Dar gracias). Las listas muestran poco y una sola acción («Encender una vela»); el resto va en el detalle de cada petición. Pedir oración en **dos pasos** (qué pides; quién lo ve y con qué nombre, con una frase de resumen). La memoria de gracias llega a «Para ti». Lo que sigue sobre la portada de bloques queda sustituido por esto si Juan lo aprueba.
- **Portada de La capilla para miembros** (sustituye a las tres secciones fijas, 13 dic 2026), de arriba abajo:
  1. Título, frase de bienvenida y «+ Pedir o dar gracias».
  2. **Para ti**: las últimas novedades dirigidas a ti (velas por lo tuyo, novedades y peticiones que te llegan, invitaciones a rezar juntos). Cada una lleva a su sitio. Lo no visto se marca con un punto.
  3. **Rezando juntos**: todas las oraciones compartidas en marcha (cada Rosario viviente, cada novena, el Rosario en directo), una fila por oración con su avance y tu estado («Tu misterio: …», «Puedes unirte», «✓ Te has unido»), y «+ Proponer». Cada fila abre su detalle.
  - **«Te tengo presente»** (propuesta de Claude, aprobada por Juan el 13 dic). **Cambio del 26 dic: ya no se envía desde «Mis intenciones», que es solo para rezar a solas (`2026-12-26-mis-intenciones-design.md`); desde el 27 dic (A45) es la tercera puerta de La capilla: se elige a una persona, sin escribir nada, y se dice qué le llegará.** Diseño original: Al guardar una intención en «Mis intenciones» (que sigue siendo personal y solo en el móvil), quien es miembro puede indicar, si quiere, que es por alguien de la familia y marcar «Decirle que le tengo presente» (desmarcado de serie). A esa persona solo le llega «[nombre] te tiene presente en su oración», en «Para ti» y en el número del icono; el motivo nunca sale del móvil. Un único aviso por intención; solo para personas concretas, nunca para grupos. Quien lo recibe puede darle las gracias por WhatsApp. El servidor solo guarda quién avisa a quién y cuándo, sin texto.
  - **Rezar juntos por una petición que ya existe** (decisión de Juan, 27 dic, A44): desde una petición, «Rezar juntos por esto» ofrece un Rosario o una novena sin escribir nada. Puede ofrecerlo cualquiera que la vea; lo ven las mismas personas y se dice quién lo ofrece. Si la petición es anónima, lo sigue siendo. Cada petición tiene como mucho un Rosario y una novena: si ya los hay, se llega a ellos. Convoca (pedir ayuda, alargar) quien lo ofrece; dar gracias sigue siendo de quien pidió. A quien pidió se le avisa de que es por lo suyo, y al terminar el Rosario, de cuánto se ha rezado por él (28 dic, A76). Si quien lo ofreció se da de baja, lo rezado no se borra (`migrations/0017_ofrecer.sql`).
  - **Vela sin querer** (decisión de Juan, 27 dic, A41): al encender una vela sale «Deshacer» unos segundos, y se envía después; por eso quien pidió no recibe un aviso equivocado.
  - **Proponer una oración** (decisión de Juan, 13 dic): arriba de «Rezar juntos», un solo botón «+ Proponer una oración» que abre una pantalla para elegir entre las tres formas (Rosario viviente, novena o Rosario en directo), cada una con una frase que la explica. El paso 1 pide lo propio de cada forma (Rosario: por qué y fecha límite; novena: cuál y cuándo empieza; directo: cuándo); el paso 2 es el mismo que en las peticiones (quién lo ve, con o sin nombre, resumen). Va arriba y no al final porque, al crecer la lista, un botón al final queda escondido.
  4. **Peticiones**: las 3 más recientes y «Ver todas», con filtro Todas · Para mí · Mías. Una petición que también se reza en un Rosario o novena lo indica y enlaza.
  5. **Gracias**: la más reciente y «Ver todas».
- **Avisos dentro de la app**: número en el icono de La capilla (como mucho «9+»), con el lector de pantalla diciendo «La capilla, 4 novedades»; y en Hoy, «Hay 4 novedades para ti». Al entrar en La capilla se dan por vistas (la insignia se apaga) y «Para ti» las resalta esa vez. **Solo cuentan novedades, nunca tareas**: no se avisa de un misterio sin rezar ni de nada que «falte».
- **Invitación a quien no se ha unido**: qué es La capilla (con la frase de bienvenida en otras palabras), «Lo que compartes, a salvo» (se guarda cifrado y no es público; solo lo ven las personas que eliges; puedes pedir sin tu nombre; te vas cuando quieras y se borra lo tuyo), cómo entrar en tres pasos, casilla de aceptación con enlace al texto legal, «Continuar con Google» y «Las lecturas, Orar y tu Rosario siguen igual aunque no entres». No se dice «inaccesible»: el texto legal tiene que contar que el responsable puede acceder técnicamente (RGPD art. 13).

## 7. Oración compartida (Fase 2)

Decisiones de Juan del 13 dic 2026. Sustituyen al Rosario viviente diario y permanente del primer borrador. **Lo funcional sigue abierto en detalle**: lo que no está aquí se decide al planificar la Fase 2.

### 7.1 Un único modelo: la oración compartida

> **Al publicar el Rosario viviente (22 dic 2026):** la invitación a La capilla dice «Pronto, también un Rosario entre todos.» Ese «Pronto» se quita el mismo día, y la prueba «la invitación solo promete lo que ya existe» se actualiza con él. Las novenas no se nombran hasta que existan.

El Rosario viviente, la novena en comunidad y el Rosario en directo son tres formas de lo mismo: alguien propone una oración **por una intención** y otros se unen.
- **Se lanza como una petición**: a toda la comunidad, a uno de mis grupos o a personas elegidas; con mi nombre o sin él. Puede nacer desde cero o desde una petición existente («Ofrecer un Rosario / una novena por esto»).
- **Las intenciones se suman**: quien se une puede añadir la suya (con su nombre o sin él), y se reza por todas. Cada persona solo escribe y actualiza **su propia** intención.
- Todos ven **cuántos la rezan** y la lista de intenciones. Nunca se muestra quién falta.

### 7.2 Rosario viviente
- Quien lo lanza pone la **fecha límite** para completar el Rosario entero (los 20 misterios).
- Al unirse, a cada persona se le asigna un misterio. **Lo reza a su ritmo**, dentro del plazo; no hay obligación diaria. [propuesta] Plazo orientativo por misterio de 2 días, sin avisos de reproche.
- [propuesta] «No voy a poder»: devuelve el misterio sin explicaciones, y queda libre para otro.
- [propuesta] Si quedan misterios libres cerca del final, se ofrecen con calma a quien quiera rezar otro («Quedan 3 misterios por rezar, ¿te animas?»), sin nombres.
- El rezo del misterio es **interactivo**: las 12 cuentas (Padrenuestro, diez Avemarías, Gloria), se avanza tocando la cuenta que brilla o con un botón grande, y solo se muestra el nombre de la oración que toca, no el texto (validado por Juan en el prototipo).
- Al terminar el plazo: «Se rezaron 18 de 20 misterios», sin nombres de quien no pudo.

### 7.3 Novenas
- [propuesta] Lista de novenas del año litúrgico, con fecha calculada por el calendario que ya tiene la app (las que dependen de la Pascua salen solas). **Verificar la lista y las fechas con la diócesis** antes de construir, y añadir las locales si Juan quiere.
- Se **anuncian en «Hoy»** unos días antes, con dos opciones:
  - **Rezarla solo**: la app acompaña «Día 3 de 9». Si un día se salta, no pasa nada.
  - **Rezarla en comunidad**: una oración compartida (7.1) de 9 días; otros se unen, añaden sus intenciones y se ve cuántos la rezan.
- También se puede lanzar una novena **por una petición en cualquier fecha**.
- **Textos**: las novenas publicadas suelen tener derechos de autor. Usar oraciones tradicionales de dominio público o textos breves propios, revisados por alguien de confianza (pendiente decidir quién).

### 7.4 Rosario en directo (ocasiones)
- Alguien convoca: día, hora, misterios, intención y para quién. Les llega aviso; «Me uno» y «Avísame unos minutos antes».
- A esa hora, cada uno reza en su móvil y ve **quién está rezando con él ahora**.
- [propuesta] Cada uno a su ritmo, sin nadie que dirija.

### 7.5 Novedades y reacciones
- Quien pidió (o quien añadió una intención) puede **contar cómo va**: «Mi padre ya está en planta». Solo actualiza lo suyo.
- La novedad llega a quienes ven esa petición u oración, sin aviso a nadie más.
- **Tres reacciones fijas**, solo en novedades y acciones de gracias: 🙏 *Sigo rezando*, 🤍 *Te acompaño*, 🙌 *¡Gracias a Dios!*. Quien escribió ve quién reaccionó; los demás no ven recuentos. Sin catálogo de emojis.

**Fase 2, parte 1: novedades y reacciones (decidido con Juan el 17 dic 2026).** Orden de la Fase 2: 1) novedades y reacciones, 2) Rosario viviente, 3) novenas. No habrá memoria de gracias esta Navidad (La capilla se estrenó el 15 y no hay acciones de gracias suficientes); la primera será en Pascua.
- **«Contar cómo va» y «Dar gracias» al mismo nivel** (decisión de Juan): uno junto al otro, con el mismo aspecto; ninguno destaca.
- **WhatsApp como icono** (decisión de Juan; sustituida el 27 dic por el botón «Decírselo a…», ver 7.6): el círculo verde que ya usa «Compartir», de 48 px, con el nombre «Decírselo por WhatsApp» para el lector de pantalla.
- **«Contar cómo va»** en la propia petición, junto a «Cambiar el texto» (que sigue sustituyendo el texto sin avisar). Cada novedad se añade debajo con su fecha, sin borrar las anteriores; se puede contar varias veces. Solo su autor. Si la petición va sin nombre, la novedad también.
- **Aviso al móvil (decisión de Juan): a todas las personas que ven la petición**, hayan encendido vela o no, respetando la preferencia de cada uno («Solo lo que me piden a mí» cuenta si la petición iba a esa persona) y el silencio nocturno. Texto: «María cuenta cómo va 🙏» o «Alguien de la familia cuenta cómo va»; nunca el texto de la novedad en la pantalla de bloqueo. [propuesta de Claude] También entra en «Para ti» y en el número del icono.
- Quien ve la petición lee las novedades dentro, de la más reciente a la más antigua. En la lista, solo «Hay novedades · 17 dic».
- **Reacciones** (🙏 Sigo rezando · ❤️ Te acompaño · 🙌 ¡Gracias a Dios!; corazón rojo, no blanco, por decisión de Juan) en cada novedad y en cada acción de gracias: una por persona, que se puede cambiar o quitar. [propuesta de Claude] Al autor le llegan en «Para ti», **sin aviso al móvil**. Si alguien cambia su reacción, al autor le vuelve a aparecer como nueva (decisión de Juan, 18 dic). Quien escribió ve quién reaccionó; los demás solo su propia reacción, sin recuentos.
- **«Decírselo por WhatsApp»** (7.6) en petición, novedad y acción de gracias: abre WhatsApp con el texto escrito y cada uno elige a quién mandarlo; la app no necesita teléfonos. No aparece si va sin nombre.
- Panel: totales de novedades y reacciones.
- **Enfoque**: dos tablas nuevas (novedades, reacciones) colgadas de la petición; ven y reciben exactamente quienes ven la petición (sin otra lista que mantener). Texto cifrado y atado a su novedad. Alternativa descartada: un módulo aparte con su propia visibilidad, porque duplicaría la regla de quién ve qué, que es donde un error expone datos. Estimación: 2 sesiones.

### 7.6 Decirle por WhatsApp que rezas
Botón junto a «Rezo por» que abre WhatsApp con un mensaje ya escrito, editable antes de enviar:
- Petición: «🙏 María, te tengo presente en mi oración. Que el Señor te dé paz y fuerza en estos días. Un abrazo grande 🤍»
- Novedad: «🤍 Gracias por contarnos, María. Seguimos rezando contigo 🙏»
- Acción de gracias: «🙌 ¡Qué alegría, María! Damos gracias a Dios contigo ✨🙏»

No aparece en peticiones sin nombre.

**Cambio aprobado por Juan el 27 dic 2026 (programado el mismo día, tarea T46 del plan, adelantada por decisión de Juan).** Origen: Borja creyó que el icono servía para compartir, y el mensaje no decía a qué respondía. Sustituye a «WhatsApp como icono» (17 dic, 7.5) y a los tres textos de arriba:
- Botón ancho con el icono verde y texto visible: **«Decírselo a María»** (el nombre de quien escribió).
- Petición: «🙏 María, he leído tu petición del 26 de diciembre en La capilla y te tengo presente en mi oración. Que el Señor te dé paz y fuerza en estos días. Un abrazo grande ❤️»
- Novedad: «❤️ Gracias por contarnos cómo va, María. He leído en La capilla lo que escribiste el 26 de diciembre. Seguimos rezando contigo 🙏»
- Acción de gracias: «🙌 ¡Qué alegría, María! He leído tu acción de gracias del 26 de diciembre en La capilla. Damos gracias a Dios contigo ✨🙏»
- **Nunca se copia lo que escribió la otra persona**: WhatsApp deja enviarlo a cualquiera, y lo compartido llega solo a quien se eligió.
- Sigue sin aparecer en lo propio ni en lo que va sin nombre.
- Bocetos: `img/decirselo-a-1.webp` (botón y mensajes) y `img/decirselo-a-2.webp` (cómo está hoy, modo noche y letra al máximo).

### 7.7 Memoria de gracias
- Personal: cada uno recibe **la suya**, con las acciones de gracias que ha podido ver.
- Tres veces al año: **Navidad, Pascua de Resurrección y la Asunción (15 de agosto)**, unos cuatro meses entre cada una. Si en un periodo hay pocas (menos de 3), se junta con el siguiente: nunca una memoria casi vacía.
- Dentro de la app: las acciones de gracias del periodo, tal como se publicaron, con la frase «Dad gracias en toda ocasión» (1 Tes 5, 18) y una ilustración de la fiesta.
- **Imagen para compartir**: muy motivadora, con la ilustración, la frase bíblica y un recuento («Este tiempo hemos dado gracias a Dios 23 veces»). **Nunca lleva textos ni nombres de otros**, porque lo compartido en la comunidad no es público. Boceto de Navidad en el lienzo para que Juan lo valore.

### 7.8 Ideas valoradas y descartadas por Juan (13 dic 2026)
Hoja semanal, rezar por alguien sin la app (ya cubierto), domingo sin avisos, llevar a misa, recordar a los difuntos, oración con niños y «Lo que me ha tocado hoy». No se construyen salvo que la familia lo pida.

## 8. Cómo se construye (lo decidido)

- **Servidor**: el mismo Worker de Cloudflare que sirve la app atiende también una API bajo `/api/` en `lapalabradehoy.org`. Misma dirección, sin cruce de dominios.
- **Base de datos** de Cloudflare para usuarios, solicitudes, peticiones, oraciones, grupos, suscripciones de avisos y Rosarios. **Los datos deben quedarse en la Unión Europea**: hay que verificar la opción en Cloudflare antes de crear la base de datos.
- **Identificación**: Google confirma la identidad en el móvil; el servidor verifica esa confirmación y abre una sesión propia en una cookie segura (`HttpOnly`, `Secure`). Solo se pide nombre y correo a Google.
- **Avisos**: notificaciones web estándar (*Web Push*). Las claves se guardan como secretos del Worker, nunca en el repositorio.
- **Permisos en el servidor**: cada petición a la API comprueba quién es, si está aprobado y qué puede ver. La visibilidad se filtra en el servidor, nunca solo en la pantalla.
- **Cifrado del texto (decisión de Juan, 12 dic 2026)**: además del cifrado automático de D1 (AES-256, del proveedor), el Worker cifra el **texto de peticiones y acciones de gracias** antes de guardarlo (AES-GCM con Web Crypto), con una clave guardada como secreto del Worker, aparte de la base de datos. Juan guarda una copia de la clave fuera de Cloudflare (gestor de contraseñas): sin ella, el texto no se recupera. Protege frente a fugas o copias de la base de datos y lecturas casuales desde el panel; no frente a quien controle a la vez el código y la clave. Quién escribe, a quién va y quién reza se guardan sin cifrar, porque el servidor los necesita para repartir y contar. Se descartó el cifrado de extremo a extremo: impide que quien entre después lea lo dirigido a toda la comunidad y hace perder lo anterior al cambiar de móvil o pasar de Safari a la app instalada. Se construye en la Fase 1B.
- **«Sin mi nombre»**: el servidor guarda quién la escribió (para editar, retirar y dar de baja) pero nunca lo envía a otros móviles.
- [decisión de Claude] **Lo de la comunidad no se guarda sin conexión**: el service worker (`sw.js`) no guarda nunca respuestas de `/api/`. Sin conexión, la pestaña Comunidad dice que hace falta conexión; lo personal sigue funcionando. Así no quedan peticiones íntimas guardadas en el móvil.
- La app sigue sin dependencias de compilación (JavaScript sin empaquetar, como hoy). El Worker sí tendrá código propio con sus pruebas.
- Las pruebas actuales siguen pasando, y la publicación en Cloudflare sigue condicionada a ellas.

## 9. Privacidad y seguridad

- Se guarda lo mínimo: nombre, correo, lo compartido, quién reza por qué, grupos y suscripciones de avisos. Nada de lo personal del móvil sube al servidor.
- Nada personal en las direcciones web (URL) ni en los registros del servidor.
- Límites de uso en la API para evitar abusos [propuesta].
- Revisión de seguridad antes del estreno.
- Copia de seguridad de la base de datos [propuesta: exportación periódica].
- **Riesgos que conviene atar** (fuera del código): renovación automática del dominio, verificación en dos pasos en Cloudflare y en Google, y un segundo administrador de las cuentas.

## 10. Fases

| Fase | Contenido | Estimación |
|---|---|---|
| 0 | Prueba desechable de inicio de sesión con Google en un iPhone real con la app instalada. Aviso de mudanza en la antigua y fin de la publicación en GitHub Pages (`docs/plan-traslado.md`, por escribir) | 1 sesión |
| 1. Estreno | Registro, aprobación y administración; peticiones y acciones de gracias con visibilidad y anonimato; «Rezo por» y contador; Mis grupos; avisos con preferencias y silencio nocturno; baja | 6–10 sesiones |
| 2 | Oración compartida: Rosario viviente con plazo y novenas (solo y en comunidad), con intenciones que se suman, novedades con reacciones, WhatsApp y memoria de gracias | 6–8 sesiones |
| 3 | Rosario en directo, tras definir lo pendiente | 3–4 sesiones |

Cada fase se prueba en un iPhone y un Android reales antes de darla por cerrada.

**Resultado de la prueba de Google (Fase 0, 12 dic 2026).** Juan probó en su iPhone, desde el icono de la página instalada en la pantalla de inicio, las dos formas de entrar: el botón oficial de Google, que abre una ventana emergente (prueba A), y la ida a Google y vuelta a la página (prueba B). **Las dos funcionaron y terminaron dentro de la app instalada.** La prueba B lo demuestra porque comprueba un valor guardado en la app, que Safari no puede ver. **Decisión: se usa «Continuar con Google»; no hacen falta las llaves de acceso.** En la Fase 1 se usará el botón oficial (A), y la forma B queda como respaldo. Android: pendiente de probar en la Fase 1. El identificador de cliente se conserva en el proyecto de Google «La Palabra de hoy», en modo prueba.

**Alcance del estreno (Fase 1), decidido por Juan el 12 dic 2026**
- **Entra**: registro con Google y aprobación de Juan; administración; recorrido de alta con la guía de instalación en iPhone y la petición de avisos en el momento oportuno (6.10); peticiones y acciones de gracias con «quién lo ve» y «sin mi nombre»; «Rezo por» con contador; Mis grupos; avisos básicos (petición o acción de gracias nueva, solicitud de registro a Juan, alta aprobada); silencio nocturno de 22:00 a 8:00; baja con borrado; estados vacío, sin conexión y error.
- **Después del estreno**: aviso de «alguien reza por ti», caducidad automática de peticiones, deshacer «Rezo por» y segundo administrador.
- Antes de programar: prueba con tres familiares (6.10) y revisión jurídica del texto legal (Pendiente 1).

**Estado (16 dic 2026).** La capilla se estrenó el 15 de diciembre con la Fase 1A y la 1B: entrar con Google y aprobación, administración, peticiones y acciones de gracias, velas, Mis grupos, «Para ti», «Te tengo presente» y baja. La app está publicada en Google (en producción) con su página de privacidad. Los avisos al móvil (Fase 1C) siguen pendientes.

**Estado (17 dic 2026, noche).** Fase 2, parte 1 (novedades, reacciones y WhatsApp) programada y revisada (v71); pendiente de publicar y de probar en el móvil. Siguen: Rosario viviente y novenas.

**Estado (17 dic 2026).** Fase 1C publicada (v68 y v69): avisos al móvil con preferencias, silencio nocturno, oferta del permiso en el momento oportuno y arreglos de las revisiones de seguridad y de experiencia. Juan ha recibido el aviso de prueba en su iPhone. **Queda pendiente** la prueba real con otra persona (un aviso de petición y uno de vela) y en un Android; Juan la hará cuando pueda. Mientras, se sigue con lo siguiente.

**Mejoras pendientes de la auditoría del 15 dic** (`docs/auditoria-2026-12-15.md`), para la Fase 1C o un bloque de mantenimiento. Ninguna es urgente:

| Clave | Mejora | Esfuerzo |
|---|---|---|
| S1 | Verificación en dos pasos en las cuentas de Google, Cloudflare y GitHub (la hace Juan) | — |
| S6 | Cifrar también el nombre del grupo que se guarda en cada petición | S |
| S7 | Atar cada texto cifrado a su fila («datos asociados»), para que no se puedan cambiar de sitio | S |
| S8 | Topes diarios para crear grupos, cambiar textos y «te tengo presente», como el de publicar | S |
| S9 | Repositorio privado (Fase 0, tarea 5) y acciones de GitHub fijadas por versión | S |
| — | Aplicar la política de contenido completa (hoy en modo informe) tras comprobar en un móvil que Google no la incumple | S |
| U5 | «+ Llevarla a mis intenciones» solo en peticiones, no en acciones de gracias | S |
| U6 | Filtros de la lista en una sola fila a 360 px | S |
| U7 | En Mis intenciones, la pregunta «¿Es por alguien de la familia?» más arriba, y rastro de que se le avisó | S |
| U8 | Un borrador por cada tipo al cambiar entre «Pedir oración» y «Dar gracias» | S |
| A1 | Que el lector de pantalla no lea los emojis decorativos | S |

## 11. Pendiente

1. **Texto legal y consentimiento** (RGPD arts. 9 y 13: responsable, finalidad, quién accede, derechos y consentimiento explícito). Lo revisa alguien del área jurídica antes del estreno.
2. **¿Familia o familia y comunidad parroquial?** Si es solo familia, la excepción doméstica del RGPD es más defendible, pero no segura.
3. **Segunda forma de entrar** para quien no tenga cuenta de Google.
4. **Dónde guarda Cloudflare los datos**: verificado (12 dic 2026). D1 admite crear la base con jurisdicción UE (`--jurisdiction=eu`), solo al crearla; se hace así en la Fase 1A.
5. **Cifrado y RGPD**: confirmar con el área jurídica si el cifrado del texto (art. 32) permite acogerse a la excepción de comunicación a los afectados en caso de fuga (art. 34.3.a).
6. **Qué texto muestra el aviso en la pantalla de bloqueo** en peticiones privadas o sin nombre.
7. **Rosario viviente**: qué pasa si se unen menos o más de 20 personas; cómo se asignan los misterios (orden, al azar o a elección); si el plazo por misterio de 2 días es fijo o lo elige quien lo lanza; qué ve quien se une cuando ya han empezado.
8. **Rosario en directo**: quién puede convocar; si se reza siempre un misterio o el Rosario entero; si hay que guardar quién participó.
9. **Novenas**: lista definitiva y fechas (verificar con la diócesis); quién revisa los textos; si una novena en comunidad admite unirse a mitad.
10. **Memoria de gracias**: ilustraciones de cada fiesta; si la imagen enviable es la misma para todos o personal.

## 12. Lo que queda al constructor

Esquema de la base de datos, organización del código del Worker, biblioteca de *Web Push*, duración de la sesión, textos finales de error y vacío, y detalle de las pruebas.
