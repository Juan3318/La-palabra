# Fase 1C: avisos al móvil · plan

**Diseño:** `docs/superpowers/specs/2026-12-12-comunidad-design.md`, apartados 6.7 (Avisos) y 6.10 (Permiso de avisos).
**Boceto:** https://claude.ai/artifact/XkjFciJWjrt8z6ve56uDQD (pendiente de que Juan lo valide).
**Estimación:** 3–4 sesiones, más la prueba real en un iPhone y un Android.

## Objetivo

Que a cada miembro le llegue un aviso al móvil cuando pasa algo que le importa en La capilla, aunque no tenga la app abierta, y que cada persona elija cuánto quiere recibir. Sirve a «compartir» y a «no estar solo»: saber al momento que alguien pide oración o que rezan por ti.

## Reglas de producto (para validar con Juan)

1. **Qué se avisa y a quién** (6.7 del diseño):
   | Qué pasa | A quién | Con «Solo lo que me piden a mí» |
   |---|---|---|
   | Petición o acción de gracias para toda la familia | A todos menos el autor | No |
   | Petición o acción de gracias para un grupo o personas | A esas personas | Sí |
   | Una vela por lo tuyo | Al autor (como mucho un aviso cada 3 h por petición) | Sí |
   | «Te tengo presente» | A esa persona | Sí |
   | Da gracias alguien por quien encendiste vela | A quien encendió vela | Sí |
   | Te han dado paso | A quien acaba de entrar | Sí |
   | Alguien pide entrar / alguien se da de baja | A Juan | Sí |
   Con «Nada; ya entro yo» no llega ningún aviso. Nunca se avisa a quien no puede ver la petición ni al autor de lo suyo.
2. **Texto en la pantalla de bloqueo**: quién y qué ha pasado, nunca el texto de la petición. Sin nombre → «Alguien de la familia». (Cierra el pendiente 6 del diseño.)
3. **Opción de serie**: «Todo lo de la familia».
4. **Silencio de 22:00 a 8:00 (hora de Madrid)**, siempre: lo de la noche se envía a las 8:00.
5. **Permiso**: nunca al abrir la app. Se ofrece en la espera («¿Te avisamos cuando Juan te dé paso?»), una vez más tras la primera petición si dijo «Ahora no», y siempre desde «Más» → «Avisos». En iPhone, si la app está en Safari y no instalada, se explica cómo instalarla en lugar de pedir el permiso.
6. **Número sobre el icono de la app** (Badging API) donde el móvil lo permita, con las mismas novedades que el número de La capilla.

## Cómo se construye

- **Web Push estándar** desde el Worker de Cloudflare, con la biblioteca `@block65/webcrypto-web-push` (MIT, usa Web Crypto, funciona en Workers, mantenida). Se prefiere a programar el cifrado de los avisos a mano: es código delicado y una biblioteca probada reduce el riesgo.
- **Claves VAPID** (identifican al servidor ante Apple y Google): un flujo de GitHub que Juan lanza con un botón las genera y guarda la privada como secreto de Cloudflare `AVISOS_CLAVE`, sin que nadie la vea. La pública la sirve el servidor en `/api/avisos/clave`. Si se perdiera, se genera otra y cada móvil vuelve a activar los avisos.
- **Contenido del aviso cifrado de extremo a extremo** hasta el móvil (lo exige el estándar): Apple y Google lo transportan pero no pueden leerlo.
- **Datos nuevos** (migración `0007_avisos.sql`):
  - `suscripciones`: usuario, dirección del servicio de avisos del móvil y sus dos claves públicas, fecha. Se borran al darse de baja, al desactivar o cuando el servicio responde que ya no existen (404/410).
  - `usuarios.avisos`: `todo` | `mio` | `nada` (de serie `todo`).
  - `avisos_pendientes`: los que caen en el silencio nocturno (usuario, tipo, destino, fecha). Se borran al enviarse.
  - `peticiones.vela_avisada_en`: para agrupar las velas.
- **Tarea programada horaria** (`3 * * * *`): envía lo pendiente a partir de las 8:00 de Madrid. Se mantiene la diaria del panel.
- **Service worker** (`sw.js`): recibe el aviso (`push`), lo muestra con el icono de la app, pone el número en el icono y, al tocarlo (`notificationclick`), abre la app en la petición o en «Para ti».

## Tareas

1. **Claves** — flujo `crear-claves-avisos.yml` (va solo en una petición de cambios propia, como el de la base de datos) y ruta `GET /api/avisos/clave`. Pruebas: la ruta da la clave pública y nunca la privada.
2. **Suscribirse y elegir** — migración 0007; `POST/DELETE /api/avisos/suscripcion` y `GET/PUT /api/avisos/preferencia`. Pruebas: solo miembros (y quien espera, para el aviso de alta); una suscripción por dirección; la baja las borra.
3. **Reparto** — `worker/avisos.js`: a quién va cada evento según la tabla de arriba, texto de bloqueo sin contenido, silencio nocturno con cola, agrupación de velas y limpieza de suscripciones caducadas. Pruebas: cada fila de la tabla, nunca a quien no ve la petición, nunca al autor, «sin nombre» no revela al autor, de noche va a la cola, una segunda vela antes de 3 h no avisa, con «nada» no llega nada.
4. **Enganchar los eventos** — publicar, dar gracias, vela, «te tengo presente», solicitud, dar paso y baja. El envío nunca hace fallar la acción de la persona (se usa `ctx.waitUntil`).
5. **Tarea horaria** — vaciar la cola a partir de las 8:00 de Madrid (también en horario de verano).
6. **Service worker** — `push`, `notificationclick` y número en el icono. Pruebas con Playwright simulando el evento.
7. **Pantallas** — tarjeta de permiso en la espera y tras la primera petición; «Más» → «Avisos» con los cuatro estados del boceto (activados, sin activar, bloqueados, iPhone sin instalar) y «Enviarme un aviso de prueba». Pruebas y auditoría de accesibilidad en claro y noche, 360 px y letra al máximo.
8. **Privacidad** — añadir a la página de privacidad que se guarda la suscripción del móvil y para qué.
9. **Cierre** — revisión independiente de seguridad, revisión de experiencia (`revisar-app`) y **prueba real en un iPhone y un Android**: activar, recibir de día, recibir a las 8:00 lo de la noche, tocar el aviso y abrir la petición.

## Lo que necesita Juan

- Validar el boceto y las seis reglas de producto.
- Fusionar la petición del flujo de claves y pulsar su botón una vez (como con la base de datos).
- Fusionar la petición de la fase.
- La prueba con su iPhone y con un familiar con Android.

## Riesgos

- **iPhone**: solo funciona con la app instalada y con iOS 16.4 o posterior. Quien tenga un iPhone antiguo no recibirá avisos (lo verá todo al entrar). Se le dice en «Avisos».
- **Apple retiene a veces los avisos** si el móvil está en ahorro de energía o en un modo de concentración. No depende de la app.
- **El permiso solo se pide una vez**: si alguien dice que no en la ventana del móvil, solo se puede activar desde los ajustes del teléfono. Por eso la tarjeta propia va antes.
- **Más llamadas a Cloudflare**: con unas 20 personas sigue dentro del plan gratuito.
