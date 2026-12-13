-- Personas de la comunidad y sus sesiones abiertas.
-- Se guarda lo mínimo: nombre, correo, estado y cuándo y qué texto de consentimiento aceptó.
-- Rechazar o dar de baja borra la fila; sus sesiones se borran con ella (ON DELETE CASCADE).

CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY,
  google_sub TEXT UNIQUE NOT NULL,          -- identificador de la cuenta de Google; nunca sale del servidor
  correo TEXT NOT NULL,
  nombre TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'aprobado')),
  es_admin INTEGER NOT NULL DEFAULT 0,
  consentimiento_version TEXT NOT NULL,
  consentimiento_en TEXT NOT NULL,
  creado_en TEXT NOT NULL
);

CREATE TABLE sesiones (
  token_hash TEXT PRIMARY KEY,              -- solo la huella (SHA-256) del token; el token está en la cookie
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  caduca_en TEXT NOT NULL
);

CREATE INDEX sesiones_usuario ON sesiones(usuario_id);
