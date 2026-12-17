-- Topes diarios por persona (mantenimiento, 17 dic 2026): crear grupos, cambiarlos, cambiar textos y
-- «te tengo presente». Solo un contador por persona, acción y día; la tarea horaria borra los días viejos.
CREATE TABLE topes (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  accion TEXT NOT NULL,
  dia TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, accion, dia)
);
