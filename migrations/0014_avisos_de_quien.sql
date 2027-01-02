-- De quién habla cada aviso en espera (26 dic 2026). «Luis ha encendido una vela por ti» lleva su nombre:
-- si Luis se da de baja antes de las 8:00, el aviso se borra con él. Vacío cuando el aviso no nace de un
-- gesto de otra persona o cuando debe quedar («Luis se ha dado de baja», para el administrador).
ALTER TABLE avisos_pendientes ADD COLUMN de_id INTEGER REFERENCES usuarios(id) ON DELETE CASCADE;
