# Guion del vídeo de un minuto: lo principal de la app, sin subtítulos y sin mencionar la inteligencia artificial.
# Cada escena: (título que se ve arriba, [frases]). Cada frase: (lo que dice la voz, capturas).
# «capturas» es un nombre de scripts/video-app/capturas.js o una lista (se reparten a partes iguales en esa frase).
# Una frase con voz None es un silencio: entonces «capturas» va con su duración, ('FIN', segundos).
# Lo que se dice se escribe como suena: «guasap», no «WhatsApp».
ESCENAS = [
 ("La Palabra de hoy", [
  ("La Palabra de hoy: las lecturas de cada día, y un lugar para rezar.", "01-portada"),
 ]),
 ("Las lecturas", [
  ("Léelas con la letra tan grande como necesites,", ["03-leer", "05-lector-grande"]),
  ("o escúchalas en voz alta.", "07-escuchar"),
 ]),
 ("Santo del día", [
  ("Cada día, conoce la vida de un santo.", ["08-santo", "09-santo-tarjeta"]),
 ]),
 ("Orar", [
  ("Elige dos, cinco o diez minutos, y la oración te guía paso a paso.", ["10-orar", "11-orar-respira", "14-orar-meditar"]),
 ]),
 ("Santo Rosario", [
  ("Reza el Rosario, cuenta a cuenta, sin perderte.", ["18-rosario-inicio", "20-rosario-cuentas"]),
 ]),
 ("Mis intenciones", [
  ("Apunta por quién rezas, y da gracias cuando llegue la respuesta.", "23-intenciones-lista"),
 ]),
 ("La capilla", [
  ("En La capilla rezamos unos por otros.", "38-capilla-portada"),
  ("Pide oración,", "47-pedir-paso1"),
  ("y elige quién la ve. Va cifrada, solo para quien tú quieras.", "48-pedir-paso2"),
  ("Enciende una vela por quien lo necesita,", ["39-peticiones", "41-vela-2"]),
  ("y da gracias juntos.", "45-gracias"),
 ]),
 ("Compartir", [
  ("Y envía las lecturas a quien quieras, con un toque.", "25-compartir"),
 ]),
 ("", [
  (None, ("FIN", 6.5)),   # la dedicatoria se lee, no se dice
 ]),
]
