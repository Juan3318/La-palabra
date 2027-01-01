# Avisar antes de lo hecho con inteligencia artificial, y explicarlo (T84)

Estado: **construido como lo dejó Juan en la A131 (31 dic 2026)**, más sencillo que el boceto:

- Una sola línea, pequeña, al **final** de la meditación: «Hecho con ayuda de inteligencia artificial. Saber más». Solo si la meditación está hecha con IA.
- La página «Cómo usamos la inteligencia artificial», que se abre desde esa línea y desde «Mi perfil» → «Sobre la app».
- **Sin avisos** en el santo, las novenas, el Rosario, las guardadas ni la voz. Lo que sigue sobre esos sitios es la propuesta que no se eligió.

Historia: **boceto, sin aprobar ni construir.** Juan pidió en el chat, el 31 de diciembre de 2026, avisar en todos los sitios y antes del texto (A128), y una página que explique cómo usamos la IA y por qué. Aprobar este boceto es otra decisión, en el panel.

## Propuesta

**1. El aviso, antes del texto.** Una línea que se toca entera: «Hecho con ayuda de inteligencia artificial. Saber más».

| Dónde | Cómo |
|---|---|
| Meditación de «Orar» | Arriba, antes de «Escuchar». Se quita la línea del final |
| «Escuchar» | La voz dice primero «Hecho con ayuda de inteligencia artificial», sin «Saber más» |
| Meditaciones guardadas | Arriba, también en las antiguas: `itemPalabra` solo guarda el texto si `med.ia`, así que si hay texto, es de IA |
| Santo del día | Bajo el nombre |
| Novena | «Reflexiones hechas con…», una vez, al abrir el día |
| Rosario | «Dibujos y peticiones, hechos con…», una vez, antes de la señal de la cruz; nunca entre misterios |

**2. La página, «Cómo usamos la inteligencia artificial».** Se abre al tocar el aviso o desde «Mi perfil», al final, en «Sobre la app». Dentro de la app, también sin conexión. Al volver se sigue donde se estaba. El texto está en la lámina 1.

No dice que la app «no va en contra» de la encíclica: dice cómo intentamos seguirla, y que no es una aprobación de la Iglesia.

![Mi perfil, la página y la meditación](img/boceto-aviso-ia-1.jpg)
![Santo, Rosario y novena](img/boceto-aviso-ia-2.jpg)
![Letra al máximo, en 360 px](img/boceto-aviso-ia-3.jpg)

## Lo que han dicho

| Qué | Quién | Qué se ha hecho |
|---|---|---|
| **Importante.** Quién es Juan, y quién lee lo que no son meditaciones | Sesento y Nuevo | «Quién lo lee antes» |
| **Importante.** Con la letra al máximo, el aviso llenaba media pantalla | Sesento | Una sola línea que se toca: 105 px de 760 |
| «Cómo la usamos» no se entendía y llamaba demasiado | Sesento | «Saber más», del color del texto |
| «Una persona responde» y «No queremos retenerte» confundían | Sesento y Nuevo | Fuera |
| La flecha de volver va sola | Sesento | «Volver», también al final |
| El aviso iba pegado a los botones del Rosario | Experiencio | 18 px |

**No están de acuerdo** en «Una máquina no reza ni ha sufrido»: a Sesento es lo que más confianza le da; a Nuevo le chirría. Se queda, porque gana la mayor.

Experiencio: adelante, con esos cambios. Contraste de 5,6 o más; se toca una zona de 54 px. Son simulaciones, no personas de la familia.

## Antes de publicar

**Todo resuelto el 31 de diciembre de 2026:** Juan aprobó las meditaciones de diciembre (A130), confirmó que leyó las peticiones del Rosario (A136) y que se le presente como quien hace la app «para su familia y sus grupos de fe» (A137). Privadio y Textio confirmaron lo suyo. Lo que sigue es lo que faltaba entonces.

- **Las meditaciones de diciembre:** no consta que se leyeran antes, y se pueden releer. Mientras estén, «Juan lee las meditaciones antes de publicarlas» no es verdad para ellas. Se retiran, o Juan las lee.
- **Las peticiones del Rosario:** las leyó Juan (A136), y la página lo dice.
- **Las frases de «Orar»:** Juan ha leído las 28 que acompañan lo que se lleva en el corazón (A141) y otras siete que se rezan (A142). La página las nombra sin decir «todas» ni «antes de publicarlas»: hay otras frases que no consta que haya leído, y estas ya estaban en la app cuando las leyó.
- **Las novenas y los dibujos del Rosario:** la página dice que los aprobó Juan (lo corrigió él en el chat, el 31 de diciembre). El catálogo y la ficha, que decían que fue el párroco, están corregidos (A139).
- Privadio confirma «Lo que escribes no va a ninguna inteligencia artificial». Textio, lo que se dice de la encíclica (n. 105 y 114).

## Casos que hay que resolver al construir (Experiencio, leídos en el código, sin probar)

- **El más serio:** al orar, `abrirCapa()` deja inerte todo menos la oración. La página saldría sin responder: hay que quitarle `inert` al abrirla y devolverlo al cerrarla.
- **Volver:** `dialog.sheet`; «atrás» cierra solo la página. No redibujar el paso: siguen cuentas, vela, desplazamiento y lo escrito, y el foco vuelve al aviso.
- **Voz:** «Escuchar» se para al abrir la página.
- **Meditación:** el aviso solo si `med.ia`; el texto fijo no lo lleva.
- **«Cerrar el día»** usa `med.noche`: si lo hizo la IA, necesita su aviso.
- **Rosario a una hora** (`horaInicio`) y **Rosario viviente** (`rosRezar`) van por otro camino. En el primero, leer la página no quita la presencia.
- **Novena en La capilla:** ponerlo en `nvDiaContenido`, que comparten las dos.
- **Lector de pantalla:** un solo botón, antes del texto; al abrir la página, el foco en el título.
- **Para que no se olvide:** una prueba que falle si un texto hecho con IA se enseña sin su aviso.
