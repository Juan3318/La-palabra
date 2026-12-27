-- Base de datos «la-palabra-copias» (jurisdicción UE): las copias de La capilla, cifradas enteras.
CREATE TABLE copias (
  id INTEGER PRIMARY KEY,
  creada_en TEXT NOT NULL,
  filas INTEGER NOT NULL,
  trozos INTEGER NOT NULL,
  buena INTEGER NOT NULL DEFAULT 0       -- 1 solo cuando se ha vuelto a leer y coincide
);

CREATE TABLE copia_trozos (
  copia_id INTEGER NOT NULL REFERENCES copias(id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  datos TEXT NOT NULL,                   -- cifrado, en base64
  PRIMARY KEY (copia_id, n)
);

-- Lo borrado a propósito: tipo, número y fechas. Ni nombres ni textos. Se borra a los 28 días.
CREATE TABLE borrados (
  tipo TEXT NOT NULL,
  a_id INTEGER NOT NULL,
  b_id INTEGER NOT NULL,
  creado_en TEXT NOT NULL,
  borrado_en TEXT NOT NULL,
  PRIMARY KEY (tipo, a_id, b_id, creado_en)
);
