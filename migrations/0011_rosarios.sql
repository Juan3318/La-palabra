-- Rosario viviente (22 dic 2026): cada uno reza un misterio desde su casa y entre todos se reza el Rosario.
-- Cuelga de una petición: quién lo ve, «sin mi nombre», la retirada y las velas son los de esa petición.
-- Las intenciones se guardan cifradas por el Worker, atadas a su Rosario y a su persona.
-- Toda baja o retirada borra lo suyo: ON DELETE CASCADE en cada referencia.

CREATE TABLE rosarios (
  id INTEGER PRIMARY KEY,
  peticion_id INTEGER NOT NULL UNIQUE REFERENCES peticiones(id) ON DELETE CASCADE,
  n_misterios INTEGER NOT NULL CHECK (n_misterios IN (5, 20)),
  serie TEXT CHECK (serie IN ('gozosos', 'luminosos', 'dolorosos', 'gloriosos')),   -- null con 20 misterios
  inicio_en TEXT NOT NULL,
  cierre_en TEXT NOT NULL,
  libera_en TEXT NOT NULL,          -- mitad del plazo (tiempo de día): lo no rezado se ofrece también a los demás
  alargado INTEGER NOT NULL DEFAULT 0,
  ayuda_dia TEXT,                   -- día de Madrid de la última «Pedir ayuda»
  cerrado_en TEXT,
  union_avisada_en TEXT,            -- último aviso de «se han unido» a quien convoca
  unidos_sin_avisar INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE rosario_unidos (
  rosario_id INTEGER NOT NULL REFERENCES rosarios(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  unido_en TEXT NOT NULL,
  intencion TEXT,                   -- cifrada
  intencion_anonima INTEGER NOT NULL DEFAULT 0,
  intencion_en TEXT,                -- cuándo se añadió: las intenciones se muestran en orden de llegada
  PRIMARY KEY (rosario_id, usuario_id)
);
CREATE INDEX rosario_unidos_usuario ON rosario_unidos(usuario_id);

CREATE TABLE rosario_misterios (
  rosario_id INTEGER NOT NULL REFERENCES rosarios(id) ON DELETE CASCADE,
  numero INTEGER NOT NULL,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  asignado_en TEXT NOT NULL,
  rezado_en TEXT,
  PRIMARY KEY (rosario_id, numero, usuario_id)
);
CREATE INDEX rosario_misterios_usuario ON rosario_misterios(usuario_id);
