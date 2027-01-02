-- Una intención nueva en un Rosario o una novena (T154; Juan, 2 ene 2027, A158 y A159).
-- Cuándo salió el último aviso de «ha llegado una intención nueva» a los unidos. No se guarda quién escribió ni cuántas:
-- en cada vuelta de la hora se mira si hay intenciones posteriores. Lo que cada persona ya ha visto se guarda solo en su móvil.
ALTER TABLE rosarios ADD COLUMN intencion_avisada_en TEXT;
ALTER TABLE novenas ADD COLUMN intencion_avisada_en TEXT;
-- Lo que ya había antes de este cambio no avisa.
UPDATE rosarios SET intencion_avisada_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
UPDATE novenas SET intencion_avisada_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
