-- Rezar juntos por una petición que ya existe (27 dic 2026, A44): puede ofrecerlo cualquiera que la vea.
-- de_otro = 1: lo ofrece alguien distinto de quien escribió la petición, y ofrece_id dice quién.
-- Si esa persona se da de baja, lo rezado por los demás sigue ahí y ya no se dice quién lo ofreció.
ALTER TABLE rosarios ADD COLUMN de_otro INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rosarios ADD COLUMN ofrece_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;
ALTER TABLE novenas ADD COLUMN de_otro INTEGER NOT NULL DEFAULT 0;
ALTER TABLE novenas ADD COLUMN ofrece_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;
CREATE INDEX rosarios_ofrece ON rosarios(ofrece_id);
CREATE INDEX novenas_ofrece ON novenas(ofrece_id);
