-- Fase 2, parte 1 (17 dic 2026): «Contar cómo va» y reacciones.
-- Cuelgan de la petición: las ve y las recibe quien ve la petición, y se borran con ella.
CREATE TABLE novedades (
  id INTEGER PRIMARY KEY,
  peticion_id INTEGER NOT NULL REFERENCES peticiones(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,              -- cifrado y atado a «novedad:<id>:texto»
  creada_en TEXT NOT NULL
);
CREATE INDEX novedades_peticion ON novedades(peticion_id);

-- Una reacción por persona y cosa: en una novedad (novedad_id) o en una acción de gracias (peticion_id).
CREATE TABLE reacciones (
  novedad_id INTEGER REFERENCES novedades(id) ON DELETE CASCADE,
  peticion_id INTEGER REFERENCES peticiones(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  r TEXT NOT NULL CHECK (r IN ('rezo', 'acompano', 'gracias')),
  creada_en TEXT NOT NULL,
  CHECK ((novedad_id IS NULL) != (peticion_id IS NULL))
);
CREATE UNIQUE INDEX reacciones_novedad ON reacciones(novedad_id, usuario_id) WHERE novedad_id IS NOT NULL;
CREATE UNIQUE INDEX reacciones_gracias ON reacciones(peticion_id, usuario_id) WHERE peticion_id IS NOT NULL;
CREATE INDEX reacciones_usuario ON reacciones(usuario_id);

ALTER TABLE resumen_dia ADD COLUMN novedades INTEGER NOT NULL DEFAULT 0;
ALTER TABLE resumen_dia ADD COLUMN reacciones INTEGER NOT NULL DEFAULT 0;
