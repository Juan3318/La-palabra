-- Totales para el panel de La capilla (auditoría de datos de uso, 16 dic 2026).
-- Ninguna de estas tablas guarda nombres, textos ni identificadores de personas: solo números.
-- Sobreviven a las bajas, para que el histórico no se pierda cuando alguien se va.

-- Lo que ocurre cada día (fecha de Madrid), sumado en el momento.
CREATE TABLE resumen_dia (
  dia TEXT PRIMARY KEY,                    -- AAAA-MM-DD, hora de Madrid
  peticiones INTEGER NOT NULL DEFAULT 0,   -- peticiones de oración nuevas
  gracias INTEGER NOT NULL DEFAULT 0,      -- acciones de gracias nuevas
  respuestas INTEGER NOT NULL DEFAULT 0,   -- peticiones que pasan a acción de gracias
  velas INTEGER NOT NULL DEFAULT 0,
  presentes INTEGER NOT NULL DEFAULT 0,    -- avisos de «te tengo presente»
  solicitudes INTEGER NOT NULL DEFAULT 0,  -- personas que piden entrar
  altas INTEGER NOT NULL DEFAULT 0,
  bajas INTEGER NOT NULL DEFAULT 0
);

-- Lo que solo se puede calcular con el periodo entero (semana, mes, trimestre o año naturales).
CREATE TABLE resumen_periodo (
  tipo TEXT NOT NULL CHECK (tipo IN ('semana', 'mes', 'trimestre', 'año')),
  inicio TEXT NOT NULL,                    -- primer día, hora de Madrid
  fin TEXT NOT NULL,                       -- día siguiente al último
  activos INTEGER NOT NULL,                -- personas distintas que pidieron, dieron gracias, encendieron una vela o avisaron (solo el número)
  miembros INTEGER NOT NULL,               -- miembros al final del periodo
  peticiones_vistas INTEGER NOT NULL,      -- peticiones del periodo que seguían existiendo al cerrarlo
  peticiones_con_vela INTEGER NOT NULL,    -- de ellas, con al menos una vela
  horas_primera_vela REAL,                 -- mediana de horas hasta la primera vela
  calculado_en TEXT NOT NULL,
  PRIMARY KEY (tipo, inicio)
);
