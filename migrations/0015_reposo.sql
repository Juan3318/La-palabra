-- Peticiones en reposo (26 dic 2026). A los 14 días sin novedades se pregunta a su autor si se sigue rezando;
-- 7 días después, sin respuesta, la petición solo la ve él. La regla está en worker/peticiones.js (EN_REPOSO).
-- renovada_en: la última vez que su autor dijo que sí, contó cómo va o cambió el texto. Vacío: cuenta creada_en.
ALTER TABLE peticiones ADD COLUMN renovada_en TEXT;

-- Al estrenarlo nadie pierde nada de golpe: lo antiguo cuenta como de hace 14 días, así que tiene 7 de margen.
UPDATE peticiones SET renovada_en = MAX(creada_en,
  COALESCE((SELECT MAX(n.creada_en) FROM novedades n WHERE n.peticion_id = peticiones.id), ''),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-14 days')) WHERE estado = 'pide';
