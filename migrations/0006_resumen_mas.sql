-- Más datos para el panel (17 dic 2026). Siguen siendo solo números: sin nombres, textos ni identificadores.
-- Del día, sumados en el momento:
ALTER TABLE resumen_dia ADD COLUMN a_familia INTEGER NOT NULL DEFAULT 0;   -- publicaciones para toda la familia
ALTER TABLE resumen_dia ADD COLUMN a_grupo INTEGER NOT NULL DEFAULT 0;     -- para uno de mis grupos
ALTER TABLE resumen_dia ADD COLUMN a_personas INTEGER NOT NULL DEFAULT 0;  -- para personas elegidas
ALTER TABLE resumen_dia ADD COLUMN anonimas INTEGER NOT NULL DEFAULT 0;  -- publicadas sin el nombre del autor
ALTER TABLE resumen_dia ADD COLUMN retiradas INTEGER NOT NULL DEFAULT 0;   -- retiradas por su autor
-- Del periodo entero, al cerrarlo:
ALTER TABLE resumen_periodo ADD COLUMN dias_respuesta REAL;      -- mediana de días desde que se pide hasta que se da gracias
ALTER TABLE resumen_periodo ADD COLUMN con_3_personas INTEGER;   -- peticiones del periodo acompañadas por 3 personas o más
ALTER TABLE resumen_periodo ADD COLUMN repiten INTEGER;          -- cuántas de las que acompañaron ya lo hicieron en el periodo anterior (solo el número)
ALTER TABLE resumen_periodo ADD COLUMN horas_paso REAL;          -- mediana de horas desde que alguien pide entrar hasta que se le da paso
