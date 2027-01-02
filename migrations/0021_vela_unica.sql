-- Una vela por persona y petición (Juan, 2 ene 2027). Otra, solo si quien pidió cuenta cómo va o dice que sigamos rezando.
-- sigue_en: la última vez que dijo «Sí, seguid rezando» o «Volver a compartirla». renovada_en no sirve: también cambia al corregir el texto.
-- Las velas repetidas que ya hay se quedan: se cuentan personas. Se vacía al dar gracias.
ALTER TABLE peticiones ADD COLUMN sigue_en TEXT;
