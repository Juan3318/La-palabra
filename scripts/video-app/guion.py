# Guion del vídeo de presentación de la app, con pantallas reales.
# Cada escena: (título, [(voz, subtítulo o None, capturas)]). «capturas» es un nombre o una lista
# (se reparten a partes iguales en esa frase). Lo que se dice y lo que se lee pueden diferir (pronunciación).
ESCENAS = [
 ("La Palabra de hoy", [
  ("Esta es La Palabra de hoy: las lecturas de cada día, y un lugar para rezar, en tu móvil.", None, "01-portada"),
  ("Está hecha para nuestra familia de fe: para orar, descansar en Dios y compartir.", None, "01-portada"),
 ]),
 ("Hoy", [
  ("Al abrirla estás en Hoy. Arriba, el día y el tiempo litúrgico.", None, "01-portada"),
  ("En Adviento y en Cuaresma, una franja te dice cuánto falta para Navidad o para Pascua.", None, "01-portada"),
 ]),
 ("Las lecturas", [
  ("Para leer las lecturas de la misa, toca: Leer las lecturas.", "Para leer las lecturas de la misa, toca «Leer las lecturas».", "03-leer"),
  ("Cada lectura es una tarjeta. Pasa de una a otra deslizando el dedo, o tocando arriba su nombre.", None, "04-lector"),
  ("Con A más y A menos cambias el tamaño de la letra.", "Con A+ y A− cambias el tamaño de la letra.", "05-lector-grande"),
  ("Para volver, toca Hoy, arriba a la izquierda.", "Para volver, toca «Hoy», arriba a la izquierda.", "06-lector-salmo"),
 ]),
 ("Escuchar", [
  ("Si prefieres escucharlas, toca: Escuchar las lecturas. El móvil te las lee en voz alta.", "Si prefieres escucharlas, toca «Escuchar las lecturas». El móvil te las lee en voz alta.", "07-escuchar"),
 ]),
 ("Santo del día", [
  ("Más abajo está el santo del día.", None, "08-santo"),
  ("Tócalo y verás su imagen y su historia.", None, "09-santo-tarjeta"),
 ]),
 ("Orar", [
  ("En Orar eliges cuánto tiempo tienes para estar con Él: dos, cinco o diez minutos.", "En «Orar» eliges cuánto tiempo tienes para estar con Él: 2, 5 o 10 minutos.", "10-orar"),
  ("Primero, respira despacio. Estás en presencia de Dios.", None, "11-orar-respira"),
  ("Luego dices qué llevas hoy en el corazón.", None, "12-orar-temas"),
  ("Escuchas la Palabra del día,", None, "13-orar-palabra"),
  ("y lees una breve meditación, preparada con ayuda de inteligencia artificial a partir del Evangelio.", None, "14-orar-meditar"),
  ("Te llevas una pregunta para tu día,", None, "15-orar-hoy"),
  ("y terminas poniendo en sus manos lo que llevas, y a quienes llevas contigo.", None, "16-orar-rezo-por"),
 ]),
 ("Santo Rosario", [
  ("También puedes rezar el Santo Rosario.", None, "17-rosario-boton"),
  ("La app te propone los misterios del día, y puedes ofrecerlo por tus intenciones.", None, "18-rosario-inicio"),
  ("Al terminar cada oración, toca la cuenta,", None, "19-rosario-misterio"),
  ("y se va iluminando. Así nunca pierdes la cuenta.", None, "20-rosario-cuentas"),
 ]),
 ("Mis intenciones", [
  ("En Mis intenciones apuntas por quién quieres rezar.", "En «Mis intenciones» apuntas por quién quieres rezar.", "21-intenciones-boton"),
  ("Escribe el nombre o el motivo, y toca: Añadir.", "Escribe el nombre o el motivo y toca «Añadir».", "22-intenciones"),
  ("Cuando algo se cumpla, toca: Dar gracias. Todo esto se queda solo en tu móvil.", "Cuando algo se cumpla, toca «Dar gracias». Todo esto se queda solo en tu móvil.", "23-intenciones-lista"),
 ]),
 ("Compartir", [
  ("Para compartir las lecturas, toca Compartir.", "Para compartir las lecturas, toca «Compartir».", "24-compartir-boton"),
  ("Puedes enviarlas por guasap, en tarjetas, o en un pe de efe.", "Puedes enviarlas por WhatsApp, en tarjetas o en un PDF.", "25-compartir"),
 ]),
 ("Calendario y más", [
  ("En Más tienes el calendario.", "En «Más» tienes el calendario.", "26-mas-boton"),
  ("Toca cualquier día para ver sus lecturas, o ve directamente al próximo domingo.", None, "27-calendario"),
  ("También puedes apuntar cumpleaños, santos y aniversarios. La app te los recuerda, y te ayuda a felicitar.", None, "28-mas-eventos"),
  ("Eliges qué celebras, de quién, y la fecha.", None, "29-evento-nuevo"),
  ("Si rezas de noche, activa el modo noche,", None, "30-mas-noche"),
  ("y la app se oscurece para descansar la vista.", None, "32-noche-portada"),
  ("Y en: Lo tuyo, a salvo, guardas una copia de lo que llevas en el corazón, para no perderlo si cambias de móvil.", "Y en «Lo tuyo, a salvo» guardas una copia de lo que llevas en el corazón, para no perderlo si cambias de móvil.", "31-mas-copia"),
 ]),
 ("La capilla", [
  ("Y ahora, lo nuevo: La capilla.", None, "33-capilla-barra"),
  ("Es el lugar de la familia para rezar unos por otros, dar gracias juntos, y acompañar a quien lo necesita.", None, "34a-capilla-invitacion-arriba"),
  ("Para entrar, marca las dos casillas,", None, "34-capilla-invitacion"),
  ("y toca: Continuar con Gúguel.", "y toca «Continuar con Google».", "35-capilla-casillas"),
  ("Juan revisará tu solicitud. Cuando te dé paso, vuelve a La capilla,", None, "36-capilla-espera"),
  ("y ya formas parte de ella.", None, "37-capilla-bienvenida"),
 ]),
 ("Pedir oración", [
  ("Para pedir oración, toca: Pedir oración.", "Para pedir oración, toca «Pedir oración».", "46-capilla-pedir"),
  ("Escribe por qué quieres que recemos.", None, "47-pedir-paso1"),
  ("Después eliges quién lo ve: toda la familia, uno de tus grupos, o algunas personas. Y si va con tu nombre, o sin él.", None, "48-pedir-paso2"),
  ("Los grupos los creas tú, con las personas que quieras.", None, "49-grupo-nuevo"),
  ("Lo que compartes se guarda cifrado, y solo lo ven las personas que elijas.", None, "48-pedir-paso2"),
 ]),
 ("Encender una vela", [
  ("En Peticiones y gracias ves lo que pide la familia.", "En «Peticiones y gracias» ves lo que pide la familia.", "38-capilla-portada"),
  ("Toca: Encender una vela, y esa persona sabrá que rezas por ella.", "Toca «Encender una vela» y esa persona sabrá que rezas por ella.", "39-peticiones"),
  ("Tu vela sube, y se suma a las demás.", None, ["40-vela-1", "41-vela-2", "42-vela-3"]),
  ("En cada petición puedes, además, llevarla a tus intenciones.", None, ["43-peticiones-ver", "44-detalle"]),
  ("Y cuando llega la respuesta, la petición se convierte en acción de gracias.", None, "45-gracias"),
 ]),
 ("Para ti", [
  ("Lo que te llega a ti está en Para ti. Un número en La capilla te avisa de lo nuevo.", "Lo que te llega a ti está en «Para ti». Un número en La capilla te avisa de lo nuevo.", "50-capilla-parati"),
  ("Quién ha encendido una vela por ti, lo que te piden a ti,", None, "51-para-ti"),
  ("y quién te tiene presente en su oración.", None, "52-presente"),
  ("Cuando tu petición tenga respuesta, toca: Ha llegado la respuesta: dar gracias.", "Cuando tu petición tenga respuesta, toca «Ha llegado la respuesta: dar gracias».", "53-mi-peticion"),
 ]),
 ("Te tengo presente", [
  ("Y si en tus intenciones rezas por alguien de la familia, puedes decirle que le tienes presente. El motivo queda entre tú y Dios.", None, "54-te-tengo-presente"),
  ("En Más puedes revisar tus grupos, o darte de baja y borrar lo tuyo cuando quieras.", "En «Más» puedes revisar tus grupos, o darte de baja y borrar lo tuyo cuando quieras.", "55-mas-grupos"),
 ]),
 ("Cada día", [
  ("Instala la app en la pantalla de inicio, y ábrela cada día.", None, "01-portada"),
  ("Te esperamos en La capilla.", None, "FIN"),
 ]),
]
