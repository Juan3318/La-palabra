-- Avisos al móvil (Fase 1C, 17 dic 2026).
--  · suscripciones: cada móvil donde una persona activó los avisos. La dirección y las dos claves
--    las da el propio móvil; no son secretas ni identifican a nadie fuera de este servidor.
--    Se borran al desactivar, al darse de baja, al cerrar sus sesiones o cuando el servicio de avisos dice que ya no existen.
--    Solo se aceptan direcciones de los servicios de avisos de Google, Apple, Mozilla y Microsoft; como mucho 5 por persona.
--  · usuarios.avisos: qué quiere recibir (todo | mio | nada). De serie, todo.
--  · avisos_pendientes: lo que llega entre las 22:00 y las 8:00 espera aquí hasta las 8:00.
--    Solo guarda la frase del aviso (nunca el texto de una petición) y se borra al enviarse.
--  · peticiones.vela_avisada_en: para avisar de las velas como mucho cada 3 horas por petición.
CREATE TABLE suscripciones (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  creada_en TEXT NOT NULL
);
CREATE INDEX suscripciones_usuario ON suscripciones(usuario_id);
ALTER TABLE usuarios ADD COLUMN avisos TEXT NOT NULL DEFAULT 'todo' CHECK (avisos IN ('todo', 'mio', 'nada'));
CREATE TABLE avisos_pendientes (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  cuerpo TEXT NOT NULL,
  destino TEXT NOT NULL,
  creado_en TEXT NOT NULL
);
ALTER TABLE peticiones ADD COLUMN vela_avisada_en TEXT;
--  · usuarios.prueba_en: el último «Enviarme un aviso de prueba» (como mucho uno por minuto).
ALTER TABLE usuarios ADD COLUMN prueba_en TEXT;
