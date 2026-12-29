-- Quitar una novena por una intención (29 dic 2026, A100 y A101). La novena se borra, y quienes se habían unido
-- pueden seguir a solas: una fila por persona, que solo ve ella. Diseño: docs/superpowers/specs/2026-12-29-quitar-novena-rosario-design.md
-- Si se retira la petición, su número se queda vacío: no se guarda ninguna copia de lo que decía.
CREATE TABLE novenas_a_solas (
  novena_id INTEGER NOT NULL,          -- el número de la novena que se quitó: la intención está cifrada atada a él
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  clave TEXT NOT NULL,                 -- la que tenía: el móvil guarda con ella los días rezados
  textos TEXT NOT NULL,
  desde TEXT NOT NULL,
  hasta TEXT NOT NULL,
  peticion_id INTEGER REFERENCES peticiones(id) ON DELETE SET NULL,
  intencion TEXT,                      -- cifrada, como estaba
  intencion_en TEXT,
  UNIQUE (usuario_id, clave)
);
CREATE INDEX novenas_a_solas_peticion ON novenas_a_solas(peticion_id);

-- Cuántas novenas se han quitado de esta petición: la siguiente lleva otra clave y no hereda los días rezados de la anterior.
ALTER TABLE peticiones ADD COLUMN novenas_quitadas INTEGER NOT NULL DEFAULT 0;

-- Lo borrado a propósito admite dos tipos más. SQLite no deja cambiar un CHECK: se rehace la tabla con lo que hubiera.
CREATE TABLE borrados_nueva (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('usuario', 'peticion', 'grupo', 'novena', 'intencion-rosario', 'intencion-novena', 'intencion-hora', 'intencion-a-solas')),
  a_id INTEGER NOT NULL,
  b_id INTEGER NOT NULL DEFAULT 0,
  creado_en TEXT NOT NULL,
  borrado_en TEXT NOT NULL
);
INSERT INTO borrados_nueva SELECT id, tipo, a_id, b_id, creado_en, borrado_en FROM borrados;
DROP TABLE borrados;
ALTER TABLE borrados_nueva RENAME TO borrados;
