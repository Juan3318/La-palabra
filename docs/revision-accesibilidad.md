# Revisión de accesibilidad y UX/UI

Revisión del 4 de diciembre de 2026 sobre la versión v17. Referencia: pautas de accesibilidad web WCAG 2.2, nivel AA, que son las que exige a las administraciones públicas españolas el Real Decreto 1112/2018. A una app familiar no le son obligatorias, pero son la mejor guía disponible.

## Método

1. **Análisis automático con axe** (la herramienta de referencia del sector) sobre siete pantallas: portada, portada en modo oscuro, texto seguido, calendario, ficha de un día, hoja de compartir y pantalla vacía.
2. **Revisión manual** de lo que una herramienta no detecta: tamaños táctiles, orden de navegación con teclado, comportamiento con lector de pantalla, tamaños de letra, móvil pequeño (320 px), texto ampliado al 150 % y uso de solo color para transmitir información.

## Lo que ya está bien

- **Contraste** correcto en casi toda la app, también en modo oscuro y sobre las ilustraciones (velo adaptativo ≥ 4,5:1).
- **Móvil pequeño y texto ampliado:** sin desbordes horizontales a 320 px ni con el texto al 150 %.
- **Zoom permitido:** la app no bloquea ampliar con los dedos.
- **Movimiento reducido:** si el móvil tiene activada la opción de reducir movimiento, se paran las animaciones (velas, llamas).
- **Hojas («Compartir», «Más»):** son diálogos nativos. Retienen el foco, se cierran con Esc y devuelven el foco al botón que las abrió.
- **Botones solo con icono** con su nombre accesible (Escuchar, A−, A+, cerrar…).
- **Avisos** anunciados a los lectores de pantalla (`role="status"`).
- **Idioma** de la página declarado en español.
- **Alternativas a los gestos:** todo lo que se hace deslizando tiene también un botón.

## Problemas encontrados

### Prioridad alta (afectan de verdad a personas con discapacidad; arreglo sencillo)

| # | Problema | Pauta WCAG | Propuesta |
|---|---|---|---|
| A1 | **El carrusel de tarjetas lee unos 2.000 caracteres cada vez que se pasa de tarjeta** (`aria-live` en todo el carrusel). Con VoiceOver es abrumador. | 4.1.3 | Quitar `aria-live` del carrusel y anunciar solo «Tarjeta 2 de 6: Primera lectura». |
| A2 | **La app está bloqueada en vertical** (`orientation: portrait` en el manifiesto). Quien tiene el móvil fijo en horizontal (por ejemplo, en una silla de ruedas) no puede usarla bien. | 1.3.4 | Quitar el bloqueo y comprobar la vista horizontal. |
| A3 | **Días sin lecturas del calendario con contraste 3,3:1** (mínimo 4,5:1). | 1.4.3 | Usar el gris de texto secundario (≈ 5,3:1) en lugar de la transparencia. |
| A4 | **Con teclado, hay que pasar por los 31 días de la tira antes de llegar a las lecturas.** | 2.4.1 | Enlace «Saltar a las lecturas» al principio, y que la tira de días sea una sola parada (se recorre con las flechas). |

### Prioridad media

| # | Problema | Pauta | Propuesta |
|---|---|---|---|
| M1 | El crédito final y la pantalla vacía quedan fuera de las «regiones» de la página (los lectores de pantalla las usan para orientarse). La pantalla vacía no tiene región principal. | 1.3.1 | Envolver el contenido en `<main>` y el crédito en `<footer>`. |
| M2 | Salto en la jerarquía de títulos de las tarjetas (de h1 a h3). | 1.3.1 | El nombre de cada tarjeta («Primera lectura») como título h2. |
| M3 | **Letra pequeña en la interfaz:** etiquetas de la barra inferior (11,5 px), «HOY» (12 px), créditos (12,5 px). Los botones A−/A+ solo agrandan las lecturas. | 1.4.4 (buena práctica) | Mínimo 13–14 px en la interfaz y que A+ agrande también los textos de la interfaz (modo «letra grande»). |
| M4 | **Botones pequeños:** barra de progreso de tarjetas (24 px de alto), «Escuchar» de cada tarjeta (36 px). Cumplen el mínimo de WCAG (24 px), pero no el recomendado para móvil (44 px), importante para dedos menos precisos. | 2.5.8 | Ampliar la zona táctil a 44 px sin cambiar el aspecto. |
| M5 | **Los avisos desaparecen a los 3,5 s.** Pueden no dar tiempo a leerlos. | 2.2.1 (buena práctica) | 6 s, y que se puedan cerrar tocándolos. |
| M6 | **Información solo por color:** el punto del color litúrgico en la tira de días y en el calendario no se anuncia, y en el calendario se oculta cuando hay miniatura. | 1.4.1 | Añadir el color y el santo a la etiqueta de cada día («5 de enero, blanco, Santa Genoveva…»). |

### Mejoras de UX/UI (más allá de la accesibilidad)

| # | Observación | Propuesta |
|---|---|---|
| U1 | ✅ *Hecho el 4 dic 2026.* **Portada saturada en días especiales:** un día puede juntar recuerdo, cumpleaños, aviso, santo e índice antes de la primera lectura. | Orden fijo y más compacto: lo personal primero (recuerdo o cumpleaños) y los avisos en una sola línea plegable. |
| U2 | **No hay ayuda.** Para los mayores, gestos como deslizar o los botones A−/A+ no son evidentes. | Una pantalla breve «Cómo usar la app» en «Más», con dibujos, como la guía de instalación. |
| U3 | **No se ve cuándo la app está sin conexión.** | Un aviso discreto («Sin conexión: lecturas guardadas») cuando falte la red. |
| U4 | **Sin vigilancia automática de la accesibilidad:** un cambio futuro podría empeorarla sin que nadie lo note. | Añadir el análisis de axe a las pruebas automáticas de GitHub, para que frene cualquier publicación que empeore la accesibilidad. |

## Plan propuesto

1. **Una sesión:** A1–A4 y M1–M6, más U4 (análisis de axe en las pruebas). Es la mayor mejora con menos riesgo.
2. **Otra sesión:** U1–U3.

Después de cada paso: prueba en un iPhone con VoiceOver activado (Ajustes → Accesibilidad → VoiceOver), que es como la usaría una persona ciega.
