-- Rosario a una hora (28 dic 2026, A64): todos a la vez, cada uno desde su casa y a su ritmo.
-- Cuelga de una petición, como el viviente: quién lo ve, «sin mi nombre» y la retirada son los de esa petición.
CREATE TABLE rosarios_hora (
  id INTEGER PRIMARY KEY,
  peticion_id INTEGER NOT NULL UNIQUE REFERENCES peticiones(id) ON DELETE CASCADE,
  serie TEXT NOT NULL CHECK (serie IN ('gozosos', 'luminosos', 'dolorosos', 'gloriosos')),
  empieza_en TEXT NOT NULL,
  creado_en TEXT NOT NULL,
  avisado_en TEXT,       -- el aviso de 10 minutos antes
  cerrado_en TEXT,
  n_rezaron INTEGER      -- al cerrar: cuántos, nunca quiénes
);
CREATE INDEX rosarios_hora_empieza ON rosarios_hora(empieza_en);

-- Quien se une, añade una intención o reza. Al cerrar se borra entera.
CREATE TABLE rosario_hora_gente (
  rosario_id INTEGER NOT NULL REFERENCES rosarios_hora(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  unido_en TEXT,
  intencion TEXT,        -- cifrada
  intencion_anonima INTEGER NOT NULL DEFAULT 0,
  intencion_en TEXT,
  entro_en TEXT,         -- empezó a rezar
  visto_en TEXT,         -- último aviso de que sigue rezando
  PRIMARY KEY (rosario_id, usuario_id)
);
CREATE INDEX rosario_hora_gente_usuario ON rosario_hora_gente(usuario_id);

-- Lo borrado a propósito admite un tipo más. SQLite no deja cambiar un CHECK: se rehace la tabla con lo que hubiera.
CREATE TABLE borrados_nueva (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('usuario', 'peticion', 'grupo', 'intencion-rosario', 'intencion-novena', 'intencion-hora')),
  a_id INTEGER NOT NULL,
  b_id INTEGER NOT NULL DEFAULT 0,
  creado_en TEXT NOT NULL,
  borrado_en TEXT NOT NULL
);
INSERT INTO borrados_nueva SELECT id, tipo, a_id, b_id, creado_en, borrado_en FROM borrados;
DROP TABLE borrados;
ALTER TABLE borrados_nueva RENAME TO borrados;
