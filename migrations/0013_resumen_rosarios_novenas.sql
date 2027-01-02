-- El panel en tres preguntas (25 dic 2026): cuántas peticiones eran un Rosario viviente o una novena por una intención.
-- Siguen siendo solo números, y siguen contando también en «peticiones» (el total de lo que se ha pedido).
ALTER TABLE resumen_dia ADD COLUMN rosarios INTEGER NOT NULL DEFAULT 0;
ALTER TABLE resumen_dia ADD COLUMN novenas INTEGER NOT NULL DEFAULT 0;
-- Los que ya existen (desde el 23 de diciembre). En diciembre, Madrid va una hora por delante de UTC.
UPDATE resumen_dia SET
  rosarios = (SELECT COUNT(*) FROM rosarios r WHERE date(r.inicio_en, '+1 hour') = resumen_dia.dia),
  novenas = (SELECT COUNT(*) FROM novenas n WHERE n.peticion_id IS NOT NULL AND date(n.creada_en, '+1 hour') = resumen_dia.dia);
