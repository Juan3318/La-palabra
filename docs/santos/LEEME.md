# Buscador de santos: volcado y prueba de 50 nombres (T119)

**Estado (30 dic 2026): los volcados son material de trabajo y no van en la app.** La lista revisada está en `js/santos.js`; `lista-corta.py` comprueba sus fechas contra los volcados.

| Fuente | Qué trae | Aciertos de 50 |
|---|---|---|
| Romcal 3.0.0-dev.157, calendario de España (licencia MIT) | 281 santos y fiestas | 26 |
| Wikipedia en español, páginas de cada día | Los 366 días | 38 |
| Las dos juntas | | 40 |

- **Las fechas de comparación son de memoria**: miden, no prueban.
- Fallan Manuel, Ángel, Diego, Adrián, Raúl, Iván, Óscar, Laura, Raquel y Sara. Unos se escriben de otra forma (Ángeles Custodios, Adriano, Ansgar); en otros, la fuente da otro día o no los trae.
- **Lo difícil es elegir, no encontrar**: «Antonio», «Juan» o «María» salen muchas veces. Hace falta una lista corta, revisada, con el santo más celebrado de cada nombre.
- De Wikipedia (CC BY-SA) solo se toman nombres y fechas, no sus textos. Lo hacen voluntarios: cada fecha se contrasta antes de publicarla.
- Descartado: preguntar a Wikidata nombre por nombre; limita las consultas.
