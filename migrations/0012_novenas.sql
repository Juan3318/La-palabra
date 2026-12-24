-- Novenas (24 dic 2026): las del calendario y las que alguien propone por una intención.
-- La del calendario la crea el servidor la víspera o la primera vez que alguien la pide (clave «navidad-2026»).
-- La de una intención cuelga de una petición (clave «int-<id>»): quién la ve, «sin mi nombre» y la retirada son los de esa petición.
-- Lo rezado por cada uno se queda en su móvil: aquí solo está quién se ha unido y las intenciones, cifradas.
-- Toda baja o retirada borra lo suyo: ON DELETE CASCADE en cada referencia.

CREATE TABLE novenas (
  id INTEGER PRIMARY KEY,
  clave TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL CHECK (tipo IN ('calendario', 'intencion')),
  textos TEXT NOT NULL,                -- qué textos se rezan: el id de data/novenas/<textos>.json
  peticion_id INTEGER UNIQUE REFERENCES peticiones(id) ON DELETE CASCADE,   -- solo en las de una intención
  desde TEXT NOT NULL,                 -- 'AAAA-MM-DD', día 1
  hasta TEXT NOT NULL,                 -- 'AAAA-MM-DD', día 9
  creada_en TEXT NOT NULL,
  avisada_en TEXT                      -- el aviso de la víspera ya salió (una sola vez)
);

CREATE TABLE novena_miembros (
  novena_id INTEGER NOT NULL REFERENCES novenas(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  unido_en TEXT NOT NULL,
  intencion TEXT,                      -- cifrada, atada a 'novena:<id>:intencion:<usuario>'
  intencion_anonima INTEGER NOT NULL DEFAULT 0,
  intencion_en TEXT,                   -- las intenciones se muestran en orden de llegada
  PRIMARY KEY (novena_id, usuario_id)
);
CREATE INDEX novena_miembros_usuario ON novena_miembros(usuario_id);
