-- Copia de seguridad (docs/superpowers/specs/2026-12-26-copia-base-datos-design.md).
-- Lo que alguien borra a propósito se anota aquí, sin nombres ni textos, y la tarea horaria lo lleva a la base
-- de copias. Así, si un día hay que recuperar una copia, lo borrado no reaparece.
CREATE TABLE borrados (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('usuario', 'peticion', 'grupo', 'intencion-rosario', 'intencion-novena')),
  a_id INTEGER NOT NULL,                 -- el número de lo borrado (en las intenciones, el Rosario o la novena)
  b_id INTEGER NOT NULL DEFAULT 0,       -- en las intenciones, de quién era
  creado_en TEXT NOT NULL,               -- cuándo se creó lo borrado: la base puede volver a usar un número
  borrado_en TEXT NOT NULL
);

-- Cómo va la copia: para la línea del panel y para avisar a Juan si falla. Está aquí, y no en la base de copias,
-- porque tiene que poder leerse justo cuando esa base falla.
CREATE TABLE copia_estado (
  clave TEXT PRIMARY KEY CHECK (clave IN ('desde', 'ultima', 'avisado')),
  valor TEXT NOT NULL
);
