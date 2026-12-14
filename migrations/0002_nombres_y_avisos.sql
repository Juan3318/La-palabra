-- Fase 1A (14 dic 2026): el administrador elige con qué nombre ve la familia a cada persona,
-- y se entera de las bajas.
--  · nombre        → el que ve la familia (lo puede cambiar el administrador cuando quiera).
--  · nombre_google → el que da Google; se guarda aparte para saber de qué cuenta se trata.
--  · aprobado_en   → cuándo entró en La capilla.
--  · avisos_admin  → «Fulano se ha dado de baja»: solo nombre y fecha. Se borra en cuanto el
--    administrador lo ve, o a los 30 días.

ALTER TABLE usuarios ADD COLUMN nombre_google TEXT;
ALTER TABLE usuarios ADD COLUMN aprobado_en TEXT;
UPDATE usuarios SET nombre_google = nombre;
UPDATE usuarios SET aprobado_en = creado_en WHERE estado = 'aprobado';

CREATE TABLE avisos_admin (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('baja', 'retira')),   -- baja: era miembro · retira: retiró su solicitud
  nombre TEXT NOT NULL,
  creado_en TEXT NOT NULL
);
