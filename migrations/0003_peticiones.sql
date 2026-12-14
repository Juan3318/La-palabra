-- La capilla, Fase 1B: peticiones y acciones de gracias, velas, grupos de cada persona y «Te tengo presente».
-- El texto de las peticiones (texto, respuesta) se guarda cifrado por el Worker (worker/cifrado.js).
-- Quién escribe, a quién va y quién enciende vela se guardan sin cifrar: el servidor los necesita para repartir y contar.
-- Toda baja borra lo de esa persona: ON DELETE CASCADE en cada referencia a usuarios.

ALTER TABLE usuarios ADD COLUMN visto_en TEXT;          -- última vez que abrió «Para ti»

CREATE TABLE peticiones (
  id INTEGER PRIMARY KEY,
  autor_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  estado TEXT NOT NULL CHECK (estado IN ('pide', 'gracias')),
  texto TEXT NOT NULL,              -- cifrado
  respuesta TEXT,                   -- cifrado: lo que cuenta al dar gracias de una petición
  para_todos INTEGER NOT NULL,
  grupo_nombre TEXT,                -- solo lo ve el autor: «Solo para «Hermanos»»
  anonima INTEGER NOT NULL DEFAULT 0,
  creada_en TEXT NOT NULL,
  gracias_en TEXT
);
CREATE INDEX peticiones_autor ON peticiones(autor_id);

CREATE TABLE destinatarios (
  peticion_id INTEGER NOT NULL REFERENCES peticiones(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  PRIMARY KEY (peticion_id, usuario_id)
);
CREATE INDEX destinatarios_usuario ON destinatarios(usuario_id);

CREATE TABLE velas (
  peticion_id INTEGER NOT NULL REFERENCES peticiones(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  dia TEXT NOT NULL,                -- fecha de Madrid: una vela por persona y día
  creada_en TEXT NOT NULL,
  PRIMARY KEY (peticion_id, usuario_id, dia)
);
CREATE INDEX velas_usuario ON velas(usuario_id);

CREATE TABLE grupos (
  id INTEGER PRIMARY KEY,
  dueno_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  creado_en TEXT NOT NULL
);
CREATE INDEX grupos_dueno ON grupos(dueno_id);

CREATE TABLE grupo_miembros (
  grupo_id INTEGER NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  PRIMARY KEY (grupo_id, usuario_id)
);
CREATE INDEX grupo_miembros_usuario ON grupo_miembros(usuario_id);

-- «Te tengo presente»: solo quién y a quién, sin texto ni motivo.
CREATE TABLE presentes (
  id INTEGER PRIMARY KEY,
  de_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  a_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creado_en TEXT NOT NULL
);
CREATE INDEX presentes_a ON presentes(a_id);
