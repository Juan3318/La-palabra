-- Avisos de La capilla (17 dic 2026): cada pantalla apaga solo lo que enseña.
--  · usuarios.peticiones_vistas_en → última vez que la persona vio la lista de peticiones de la familia.
--  · usuarios.gracias_vistas_en    → ídem con la lista de acciones de gracias.
--    Ninguna de las dos apaga las velas ni «te tengo presente», que solo se ven en «Para ti».
--  · peticiones.velas_vistas_en    → última vez que el autor abrió su petición: apaga sus velas.
ALTER TABLE usuarios ADD COLUMN peticiones_vistas_en TEXT;
ALTER TABLE usuarios ADD COLUMN gracias_vistas_en TEXT;
ALTER TABLE peticiones ADD COLUMN velas_vistas_en TEXT;
