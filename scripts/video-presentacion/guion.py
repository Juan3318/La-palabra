# Guion del vídeo «Qué es La Palabra de hoy» (borrador 3, aprobado por Juan el 2 ene 2027).
# Sin subtítulos; en los bloques de confianza, una palabra clave con su icono (la «etiqueta»).
# Cada escena: (título que se ve arriba, [frases]). Cada frase: (lo que dice la voz, capturas[, etiqueta]).
# «capturas» es un nombre de capturas.js o una lista (se reparten a partes iguales en esa frase).
# 'INI' y 'FIN' son las tarjetas de apertura y cierre (video.html). Una frase con voz None es un silencio: (captura, segundos).
# Lo que se dice se escribe como suena: «guasap», «pe de efe», «León catorce».
# Sin el nombre de Juan (no quiere protagonismo) y con la encíclica como la dejó él: «teniendo en cuenta… y siguiendo lo que pide».
ESCENAS = [
 ("", [
  ("Esta es La Palabra de hoy, un lugar para rezar cada día, a solas y en familia.", "INI"),
  ("Te contamos qué puedes hacer con ella, y cómo cuida de lo tuyo.", "01-portada"),
 ]),
 ("Cada día", [
  ("Cada día, las lecturas de la misa, para leerlas con letra grande", ["02-leer", "03-lector-grande"]),
  ("o escucharlas.", "04-escuchar"),
  ("Y el santo del día.", "05-santo"),
 ]),
 ("Compartir", [
  ("Para compartir las lecturas, toca Compartir,", "06-compartir-boton"),
  ("y envíalas por guasap: como texto, en tarjetas o en un pe de efe.", "07-compartir"),
 ]),
 ("Rezar a solas", [
  ("Para rezar a solas: un rato con el Evangelio,", ["08-orar", "09-orar-paso2"]),
  ("el Rosario, tus intenciones,", ["11-rosario", "13-intenciones"]),
  ("y A solas con Él, para soltar lo que llevas.", "15-asolas"),
 ]),
 ("La capilla", [
  ("En La capilla rezamos unos por otros:", "23-capilla"),
  ("pides oración, enciendes una vela, das gracias,", ["27-pedir", "30-vela", "31-gracias"]),
  ("y rezáis juntos una novena.", "33-rezar-juntos"),
  ("Y también puedes quedarte a rezar a solas, junto a la lámpara, con Un rato por todos.", ["25-rato-boton", "26-rato"]),
 ]),
 ("Mi perfil y ajustes", [
  ("En Mi perfil tienes tus grupos, los avisos y tu copia.", "18-perfil"),
  ("En Ajustes, cómo leer, cómo orar y el modo noche.", "22-ajustes"),
 ]),
 ("Tus datos, seguros", [
  ("Lo que apuntas para ti se queda en tu móvil.", "13-intenciones", "📱 Se queda en tu móvil"),
  ("Lo que compartes en La capilla solo lo ve quien tú eliges,", "28-quien-lo-ve", "👥 Tú eliges quién lo ve"),
  ("va cifrado y se guarda en Europa.", "28-quien-lo-ve", "🔒 Cifrado · 🇪🇺 En Europa"),
  ("Nadie vende tus datos, y puedes borrarlo todo cuando quieras.", "32-perfil-capilla", "🗑️ Lo borras cuando quieras"),
 ]),
 ("Inteligencia artificial", [
  ("La inteligencia artificial solo ayuda a preparar algunos textos, como las meditaciones, y se revisan antes de publicarse.", "09-orar-paso3", "✍️ Revisado antes de publicar"),
  ("Tu oración no va a ninguna inteligencia artificial:", "20-ia", "🙏 Tu oración, solo tuya"),
  ("lo que escribes al orar no sale de tu móvil.", "09-orar-paso1", "📱 No sale de tu móvil"),
 ]),
 ("La encíclica", [
  ("Todo esto se ha hecho teniendo en cuenta la encíclica Magnífica humánitas, del Papa León catorce, y siguiendo lo que pide: que la técnica esté al servicio de las personas.",
   "21-ia-papa"),   # sin etiqueta: taparía «no una aprobación de la Iglesia»
 ]),
 ("", [
  ("La Palabra de hoy. Te esperamos.", "FIN"),
  (None, ("FIN", 2.5)),
 ]),
]
