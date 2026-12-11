# Revisión funcional y de UX/UI (11 dic 2026, versión v42)

Hecha sobre capturas de 13 pantallas en 4 variantes (390 px claro y noche, 360 px claro y con la letra al máximo), a las 10:00 y a las 22:30, y con las 86 pruebas automáticas (todas pasan).

## Resumen

La app está madura y es coherente: el día se entiende en 3 segundos, la oración tiene un tono muy cuidado y la accesibilidad básica está bien resuelta. El margen de mejora ya no está en arreglar, sino en **profundizar en la Palabra** (leerla en su contexto y con continuidad) y en **acompañar a los niños**. Las tres mejoras de más valor:

1. **«Leer el capítulo entero»** desde cada lectura: la forma más barata de empezar con la Biblia, sin problemas de derechos.
2. **El Evangelio para niños** con una pregunta para comentar en familia, preparado igual que las meditaciones.
3. **Ordenar la portada**: el santo de Getafe sale tres veces y empuja las lecturas fuera de la pantalla.

## 1. Revisión funcional

### Para qué se usa la app (trabajos del usuario)

| Trabajo | Hoy | Hueco |
|---|---|---|
| Orar un rato cada día con la Palabra | Muy bien cubierto (Orar 2/5/10, Cerrar el día, Rosario, intenciones) | Falta continuidad con la Escritura más allá del día |
| Leer o escuchar las lecturas de hoy | Bien | No se puede ver el contexto del pasaje |
| Rezar y leer con los niños | Solo con el texto de adultos | Nada adaptado a su edad |
| Preparar la misa del domingo | «Próximo domingo» en el calendario | Nada que invite a prepararla durante la semana |
| Compartir con la familia | WhatsApp, PDF, tarjetas | Bien cubierto |
| Acordarse de abrirla | Nada | Sin recordatorio (F11 aplazado) |

### Lectura de la Biblia

La decisión clave no es técnica sino **de qué texto bíblico se usa**:

| Opción | Pros | Contras |
|---|---|---|
| A. Enlazar a la Biblia oficial de la CEE en su web | Texto oficial, mismo que en misa. Sin derechos que gestionar. Coste mínimo | Necesita conexión. Sale de la app |
| B. Incluir una traducción católica de dominio público (Torres Amat, s. XIX) | Funciona sin conexión; permite planes de lectura y búsqueda | Español antiguo y difícil para niños; distinto del texto de misa |
| C. Incluir la Biblia de la CEE en la app | La mejor experiencia | Tiene derechos de autor: requiere permiso de la CEE. Ampliaría el riesgo ya aceptado con los PDF |

Recomendación: empezar por A y decidir B o C según el uso real. (Criterio mío; la situación de derechos de cada traducción hay que verificarla en la fuente oficial antes de publicar nada.)

| # | Funcionalidad | Problema que resuelve | Esfuerzo | Necesita |
|---|---|---|---|---|
| B1 | «Leer el capítulo entero» en cada lectura | Las lecturas son fragmentos; no se entiende qué pasa antes y después | S | Opción A |
| B2 | Planes de lectura con progreso en el móvil: «Un Evangelio en Adviento», «Los Salmos en 30 días», «La Biblia en un año» | Dar continuidad, motivo para volver cada día | M (con A, solo lista de citas y enlaces) / L (con B o C) | Lista de citas propia (sin derechos) |
| B3 | Buscar por cita o palabra | Encontrar un pasaje oído en misa | M | Opción B o C |
| B4 | Guardar pasajes de la Biblia en «Guardadas» | Volver a lo que nos tocó | S | B1 o B2 |

### Otras funcionalidades

| # | Funcionalidad | Problema que resuelve | Esfuerzo | Observaciones |
|---|---|---|---|---|
| N1 | Evangelio para niños: resumen breve adaptado y una pregunta para la familia | Los niños leen el texto de adultos | M | Generado con IA como las meditaciones y con la misma prueba de seguridad. Aviso «Preparado con ayuda de IA» |
| N2 | Recordatorio diario mediante el calendario del móvil (fichero .ics con un evento diario a la hora elegida) | No hay nada que recuerde abrirla | S | Sin servidor ni notificaciones push, funciona en iPhone. Sustituye a F11 |
| N3 | Preparar el domingo: desde el jueves, en la portada, «Este domingo» con su Evangelio y una pregunta | Llegar a misa sin haber leído nada | S | Reutiliza lo que ya existe |
| N4 | Ángelus a las 12:00 en el bloque Orar (Regina Coeli en Pascua) | Mismo patrón que «Cerrar el día» | S | Textos oficiales; cotejar |
| N5 | Oraciones básicas (Padrenuestro, Credo, Señor mío Jesucristo, oraciones de la mañana y de la noche para niños) | Los niños las aprenden; consultar sin buscar | S | Cotejar con el texto oficial español |
| N6 | Completas o Liturgia de las Horas | Rezo de la Iglesia | L | Textos con derechos de la CEE; consultar antes |
| — | Diario personal | — | — | No recomendado: se descartó F7 el 2 dic y «Guardadas» cubre lo esencial |

## 2. Revisión de UX/UI

| # | Hallazgo | Dónde | Gravedad | Propuesta | Esfuerzo |
|---|---|---|---|---|---|
| U1 | Santa Maravillas aparece tres veces: tarjeta grande en la portada, fila «En nuestra diócesis» más abajo y aviso en la primera lectura | Portada, lector | Media | Una sola tarjeta (la grande) y quitar la fila en esos días; el aviso de lecturas propias solo en la tarjeta | S |
| U2 | Las lecturas quedan muy abajo: Orar, Palabra del día y la tarjeta del santo van antes. Además «Leer las lecturas» y la lista abren lo mismo | Portada | Media | Meter la lista de lecturas dentro de «Palabra del día» y quitar el botón | S |
| U3 | «Añadir los eventos recibidos» siempre visible, con el mismo peso que «Añadir un evento», aunque no se haya recibido nada | Calendario y más | Media | Mostrarlo solo cuando haya algo copiado, o pasarlo a enlace secundario | S |
| U4 | En «Ofrecido por…» aparece «Trabajo» suelto, sin decir qué es | Rosario, inicio | Baja | «Incluye: Trabajo» o una lista con título | S |
| U5 | Los puntos de color del calendario no se explican y solo se distinguen por el color | Calendario | Baja | Leyenda breve o el nombre del color en el día elegido | S |
| U6 | El botón «Empezar» flota sobre el texto de la oración inicial | Rosario, inicio | Baja | Degradado inferior o margen al final | S |
| T1 | Las fuentes se cargan de Google: la primera apertura sin conexión sale con otra letra y cada visita envía la IP a Google | Toda la app | Media | Servir Fraunces e Inter desde la app (como pdf.js) | S |
| T2 | El script de capturas falla en «Orar» de noche (espera los botones de día) | `scripts/capturas-revision.js` | Baja | Adaptarlo a «Cerrar el día» | S |

## 3. Lo que está bien y no hay que tocar

La portada de día y de noche («Cerrar el día» con 2/5/10 debajo); A− y A+ en todas las pantallas con texto, también con la letra al máximo; la capa de oración oscura con la vela; el Rosario con cuentas y «Deshacer»; la hoja de compartir con tres opciones claras; los avisos de IA y el respeto a los datos en el móvil.

## 4. Siguiente paso propuesto

1. U1 + U2 + U3 + T1: una sesión de arreglos de bajo riesgo.
2. B1 (capítulo entero, enlace) y N2 (recordatorio por calendario): una sesión.
3. Decidir el texto bíblico y si se hace N1 antes de B2.
