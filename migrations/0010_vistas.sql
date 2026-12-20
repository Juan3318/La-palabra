-- Nueva entrada de La capilla (19 dic 2026): lo visto por persona y tarjeta.
-- Cada tarjeta muestra su número de avisos: lo nuevo desde la última vez que esa persona la abrió.
CREATE TABLE vistas (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  peticion_id INTEGER NOT NULL REFERENCES peticiones(id) ON DELETE CASCADE,
  vista_en TEXT NOT NULL,
  PRIMARY KEY (usuario_id, peticion_id)
);
CREATE INDEX vistas_peticion ON vistas(peticion_id);

-- Desde cuándo cuenta lo nuevo para cada persona. Para quien ya estaba: lo último que vio en «Para ti»,
-- y nunca más de 30 días atrás (la misma ventana que usaba «Para ti»). Así, al publicar, lo antiguo
-- no aparece de golpe como «Nueva». Quien entre después usa su fecha de alta (aprobado_en).
ALTER TABLE usuarios ADD COLUMN vistas_desde TEXT;
UPDATE usuarios SET vistas_desde = MAX(COALESCE(visto_en, ''), COALESCE(peticiones_vistas_en, ''), COALESCE(gracias_vistas_en, ''),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days'))
  WHERE estado = 'aprobado';

-- Lo que cada autor ya había visto de sus propias velas.
INSERT INTO vistas (usuario_id, peticion_id, vista_en) SELECT autor_id, id, velas_vistas_en FROM peticiones WHERE velas_vistas_en IS NOT NULL;
