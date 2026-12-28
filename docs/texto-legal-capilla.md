---
title: "La capilla: textos de privacidad y consentimiento"
subtitle: "v0.2 (14 de diciembre de 2026). Revisión jurídica favorable, comunicada por Juan el 25 de diciembre de 2026"
lang: es-ES
---

# Para quien revise este borrador

**Qué es.** «La Palabra de hoy» es una aplicación web de lecturas y oración para una familia, de unas 20 personas. Lo personal (lecturas, oración, intenciones) se queda en el móvil de cada uno y no se envía a ningún sitio. La parte nueva, **La capilla**, es un espacio cerrado. En ella los miembros, admitidos uno a uno por el responsable, comparten peticiones de oración y acciones de gracias, encienden «velas» (un gesto de «rezo por esto») y rezan juntos (Rosario, novenas). Cada persona elige quién ve lo que comparte: toda la familia, un grupo suyo o personas concretas.

**Por qué hace falta.** Lo que se comparte en La capilla revela creencias religiosas, una categoría especial de datos (art. 9 RGPD). Este borrador lo ha redactado Claude, un asistente de IA, **no un jurista**. Necesita una revisión antes de publicarse.

**Qué contiene.**

1. El texto que verá cada persona al unirse (primera capa) y las casillas de consentimiento.
2. La información completa sobre privacidad (segunda capa), a un toque desde la primera.
3. Los textos de baja y retirada del consentimiento.
4. Las preguntas abiertas para la revisión, con el criterio del redactor.
5. Lo que el responsable tiene que hacer antes del estreno.

Los datos entre corchetes **[ASÍ]** los completa el responsable. No se guardan en el repositorio del proyecto, que es público.

# 1. Pantalla «Únete a La capilla» (primera capa)

Se muestra antes de «Continuar con Google». Es corta a propósito: la usarán personas mayores en el móvil.

> **La capilla**
>
> Un lugar para dejar lo que llevas en el corazón y acompañar a la familia en lo suyo: pedir oración, dar gracias y rezar juntos.
>
> **Qué se guarda.** Tu nombre y tu correo de Google y lo que tú decidas compartir: peticiones, acciones de gracias, velas, intenciones y los grupos que crees.
>
> **Quién lo ve.** Lo que compartes llega solo a las personas que elijas en cada momento. Nada es público ni aparece en internet. Se guarda cifrado en un servidor de la Unión Europea.
>
> **Tú decides.** Puedes darte de baja cuando quieras desde «Más». Al hacerlo se borra todo lo tuyo.
>
> **Responsable:** [NOMBRE Y APELLIDOS], que administra la app para la familia. Contacto: [CORREO DE CONTACTO].
>
> [ver la información completa sobre privacidad ›]
>
> ☐ **Tengo 18 años o más.**
>
> ☐ **Doy mi consentimiento expreso** para que se guarden y compartan, con las personas que yo elija, las peticiones, acciones de gracias y oraciones que publique, aunque muestren mis creencias religiosas.
>
> [ Continuar con Google ] *(desactivado hasta marcar las dos casillas)*
>
> *Juan revisará tu solicitud. Hasta que te dé paso no se comparte nada tuyo.*

**Notas de funcionamiento** (no se muestran):

- Las casillas aparecen desmarcadas. Sin marcarlas no se puede continuar.
- El servidor guarda qué versión del texto se aceptó y cuándo (campos `consentimiento_version` y `consentimiento_en`), como prueba del consentimiento (art. 7.1 RGPD).
- Si el texto cambia de forma relevante, se vuelve a pedir el consentimiento al entrar.

# 2. Información completa sobre privacidad (segunda capa)

**Privacidad en La capilla**
Versión 1, de [FECHA DE PUBLICACIÓN].

**Quién es el responsable.** [NOMBRE Y APELLIDOS], como particular, que administra «La Palabra de hoy» para su familia. Contacto: [CORREO DE CONTACTO].

**Qué datos se tratan.**

- **Al unirte:** tu nombre y tu correo electrónico, y un identificador interno de tu cuenta de Google que no se muestra a nadie. Google nos los facilita cuando eliges «Continuar con Google». No recibimos tu contraseña.
- **Lo que compartes:** peticiones de oración, novedades sobre ellas, acciones de gracias, reacciones, velas encendidas, intenciones añadidas a oraciones en común, propuestas de Rosarios y novenas, los grupos que crees y los avisos de «te tengo presente» que decidas enviar. De este último aviso solo se guarda quién avisa a quién y cuándo; el motivo nunca sale de tu móvil.
- **Para que la app funcione:** una cookie de sesión que mantiene la sesión abierta y, si aceptas recibir avisos, la dirección técnica de tu móvil para enviártelos. La cookie es imprescindible para el servicio y no se usa para publicidad ni seguimiento.

Pueden revelar tus creencias religiosas, que son datos de categoría especial.

**Para qué.** Solo para que La capilla funcione: admitir a los miembros, mostrar lo que compartes a quien eliges, contar velas y oraciones y enviarte los avisos que hayas aceptado. No se usan para nada más, no se venden ni se ceden, y no hay publicidad ni perfiles.

**Por qué se pueden tratar.** Por tu consentimiento expreso (art. 6.1.a y art. 9.2.a del RGPD), que das al marcar la casilla al unirte. Puedes retirarlo cuando quieras dándote de baja. Retirarlo no afecta a lo tratado antes.

**Quién puede ver lo que compartes.**

- Las personas que eliges cada vez: toda la familia, un grupo tuyo o personas concretas.
- Si eliges «sin mi nombre», los demás no ven que es tuyo. La app sí lo registra, para que puedas gestionarlo y borrarlo.
- Los nombres de quienes encienden una vela por tu petición solo los ves tú.
- En un Rosario en común, quienes pueden verlo ven también el nombre de quienes se unen. En un Rosario a una hora ven además quién está rezando en ese momento; al cerrarse solo queda cuántos habéis sido. Si añades una intención a un Rosario o a una novena, la ven todos los que pueden ver ese Rosario o esa novena; en las novenas del calendario, toda la familia. Puedes ponerla sin tu nombre, aunque, si sois pocos, alguien podría imaginar que es tuya.

**Proveedores que intervienen.**

- **Cloudflare** (Cloudflare, Inc.) aloja la app y su base de datos, que está configurada para guardar los datos en la Unión Europea. Actúa como encargado del tratamiento.
- **Google** te identifica cuando eliges «Continuar con Google», según su propia política de privacidad.
- **Los servicios de avisos de tu móvil** (Apple, Google, Mozilla o Microsoft, según el móvil y el navegador) transportan los avisos. El contenido del aviso va cifrado y ellos no pueden leerlo.

**Dónde se guardan.** En servidores de Cloudflare en la Unión Europea. [PENDIENTE: confirmar en la revisión si hay transferencias internacionales; ver pregunta 4.]

**Cuánto tiempo.**

- Mientras seas miembro.
- Si una petición lleva semanas abierta y no dices si seguimos rezando, pasa a reposo: solo la ves tú, hasta que la retires o vuelvas a compartirla.
- Si te das de baja, o el responsable te da de baja, se borra todo lo tuyo al momento: tu cuenta, lo que compartiste, tus velas y oraciones registradas, tus grupos y tus avisos. Solo queda un aviso para Juan con tu nombre y la fecha de la baja, que se borra cuando lo ve o, como mucho, a los 30 días.
- Si tu solicitud no se admite, se borra en el momento.
- Las sesiones caducan a los 180 días.
- Las copias de seguridad automáticas del proveedor pueden conservar datos borrados hasta [30] días, tras los cuales desaparecen. [PENDIENTE: confirmar el plazo según el plan contratado.] Desde el 27 de diciembre de 2026 hay además una copia propia, cada noche, cifrada y en la Unión Europea: lo borrado puede seguir en ella hasta 28 días.

**Cómo se protegen.**

- Conexión cifrada (HTTPS).
- El texto de peticiones y acciones de gracias se guarda cifrado en el servidor.
- Cifrado del propio proveedor.
- De las sesiones solo se guarda una huella, nunca la clave.
- Cada miembro lo admite personalmente el responsable.

**Tus derechos.** Puedes pedir acceso a tus datos, corregirlos, borrarlos, limitar su uso, oponerte o llevártelos, y retirar tu consentimiento. Escribe a [CORREO DE CONTACTO]; responderemos en el plazo de un mes. La forma más rápida de borrar todo es «Más» → «Darme de baja y borrar lo mío». Si crees que no se han respetado tus derechos, puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).

**«A solas con Él».** «A solas con Él» no necesita cuenta. La app no guarda ni envía lo que escribes: se borra al ponerlo en sus manos o al salir. Solo contamos, de forma anónima, que se ha abierto.

**Menores.** Para unirse hay que ser mayor de edad (18 años o más). Los menores pueden usar la parte personal de la app. Lo que se escribe en ella se queda en el móvil. Solo se cuenta, de forma anónima, qué partes se usan.

**Cambios.** Si esta información cambia de forma importante, la app te lo dirá y, si hace falta, te volverá a pedir el consentimiento.

# 3. Baja y retirada del consentimiento

**Botón en «Más»:** «Darme de baja y borrar lo mío».

**Confirmación:**

> **¿Darte de baja de La capilla?**
>
> Se borrará todo lo tuyo: tus peticiones y acciones de gracias, tus velas, tus intenciones en oraciones en común y tus grupos. Las demás personas dejarán de verlo. No se puede deshacer.
>
> Lo personal de tu móvil (lecturas, tus intenciones, tu Rosario) no cambia.
>
> [ Sí, darme de baja y borrarlo todo ]  [ Cancelar ]

**Tras la baja:** «Te has dado de baja. Se ha borrado todo lo tuyo de La capilla. Puedes volver a unirte cuando quieras.»

**Si el responsable da de baja a alguien:** se borra igual, y al abrir La capilla esa persona ve: «Ya no formas parte de La capilla y se ha borrado lo tuyo. Si crees que es un error, habla con [NOMBRE]».

**Solicitud no admitida:** «No se ha podido completar tu solicitud y no se ha guardado nada tuyo. Si crees que es un error, habla con [NOMBRE]».

# 4. Preguntas para la revisión

Cada pregunta lleva el criterio del redactor, que no es un dictamen.

1. **¿Se aplica la excepción doméstica (art. 2.2.c y considerando 18 del RGPD)?** Es un grupo cerrado de familiares, sin fin económico ni publicación abierta. *Criterio:* puede que sí, pero no es seguro. Intervienen proveedores profesionales y el grupo podría crecer. Recomiendo cumplir el RGPD igualmente como buena práctica, que es lo que hace este borrador.
2. **Base jurídica.** ¿Basta el consentimiento explícito (art. 9.2.a)? *Criterio:* sí. El art. 9.2.d no encaja, porque no hay una asociación o entidad religiosa detrás.
3. **Responsable.** ¿Es correcto que el responsable sea una persona física, el administrador? ¿Debe figurar algún dato más, como el DNI o una dirección postal?
4. **Transferencias internacionales.** La base de datos está en la UE (jurisdicción «eu» de Cloudflare D1), pero Cloudflare, Inc. es una empresa estadounidense. *Criterio:* Cloudflare está adherida al Marco de Privacidad de Datos UE-EE. UU. e incluye cláusulas contractuales tipo en su acuerdo de tratamiento. ¿Hay que mencionarlo en la segunda capa? Conviene verificarlo en la fuente.
5. **Acceso del responsable.** Como administrador técnico, el responsable podría acceder a los datos guardados. El texto descifrado depende de una clave que él controla. ¿Hay que informar de ello de forma expresa, o basta con identificarle como responsable? El texto actual no lo dice expresamente.
6. **Edad mínima.** Juan decide (14 dic 2026) exigir 18 años, más prudente que el mínimo de 14 del art. 7 de la LOPDGDD, porque son datos sobre creencias y todos los participantes son mayores de edad. Se mantiene una casilla de declaración. ¿Es suficiente?
7. **Registro de actividades (art. 30) y evaluación de impacto (art. 35).** *Criterio:* con datos de categoría especial no se aplica la exención del art. 30.5, así que conviene un registro sencillo. La evaluación de impacto probablemente no es obligatoria, porque no es un tratamiento a gran escala. ¿Coincide?
8. **Avisos al móvil.** El contenido viaja cifrado de extremo a extremo (estándar Web Push). ¿Hay que nombrar a Apple, Google y Mozilla como destinatarios, o basta la mención genérica?
9. **Copias de seguridad.** ¿Es suficiente informar de que los datos borrados pueden permanecer hasta 30 días en las copias del proveedor?
10. **Brechas de seguridad.** ¿Qué protocolo mínimo conviene dejar escrito: a quién avisar y en qué plazo (arts. 33 y 34)?

# 5. Pendiente del responsable antes del estreno

- [ ] Completar los datos entre corchetes: nombre, correo de contacto y fecha.
- [x] Revisión jurídica de este borrador e incorporar los cambios (Juan, 25 dic 2026: todo correcto, sin cambios).
- [ ] Revisar en el panel de Cloudflare la aceptación de su acuerdo de tratamiento de datos (DPA) y el plazo de las copias de seguridad de D1.
- [ ] Hacer un registro de actividades sencillo, si la revisión lo confirma (pregunta 7).
- [ ] Guardar la clave de cifrado en un lugar seguro fuera de Cloudflare (gestor de contraseñas).
- [ ] Dejar escrito qué hacer si hay una brecha (pregunta 10).
- [ ] Pasar la aplicación de Google de «Prueba» a «En producción» al estrenar. Para nombre y correo no exige verificación.
