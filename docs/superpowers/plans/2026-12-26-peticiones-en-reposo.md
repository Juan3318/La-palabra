# Peticiones en reposo: plan

> Se ejecuta en la misma sesión con superpowers:executing-plans.

**Objetivo:** a los 14 días se pregunta al autor si se sigue rezando; sin respuesta en 7 días más, la petición queda en reposo (solo la ve él).
**Arquitectura:** una columna, `peticiones.renovada_en`, y una regla SQL calculada al consultar. Sin tarea nocturna.
**Diseño:** `docs/superpowers/specs/2026-12-26-peticiones-en-reposo-design.md`

## Límites
- 14 días hasta preguntar, 21 hasta el reposo. Cuentan desde lo último de: creación, renovación, cierre del Rosario, fin de la novena.
- Sin avisos ni números nuevos. A los demás nunca se les envía `pregunta` ni `reposo`.
- La versión se sube al final, antes de fusionar (CLAUDE.md).

## Lo que más podría fallar (cada caso, con su prueba)
1. Otra persona sigue viendo o encendiendo velas en una petición en reposo por un camino lateral (rato, «Acompaña», vela por todas).
2. Al publicar, una petición antigua desaparece sin los 7 días de margen.
3. Se pregunta con un Rosario o novena en marcha.
4. Corregir el texto en reposo con una app antigua la volvería a compartir sin querer.
5. El Rosario ya rezado desaparece de la memoria de la familia.

## Tarea 1: servidor
Ficheros: `migrations/0015_reposo.sql`, `worker/peticiones.js`, `worker/capilla.js`, `worker/rato.js`, `worker/rosarios.js`, `worker/novedades.js`, `worker/index.js`; prueba `tests/worker/reposo.test.js`.
- `peticiones.js` exporta `ALCANZA` (la regla de antes), `EN_REPOSO` y `VISIBLE` (= mía, o me alcanza y no reposa). `puedeVer(env, id, yo, regla = VISIBLE)`.
- `rosarios.js` usa `ALCANZA`. `rato.js` excluye además las mías en reposo.
- La ficha del autor lleva `pregunta` y `reposo` (booleanos) si pide oración.
- `GET /api/capilla` → `pregunta: { id, texto, velas, creada_en } | null`, la más antigua.
- `POST /api/peticiones/:id/seguir` → 200 `{ id }`; 404 si no es suya; 400 si ya es de gracias.
- [x] Pruebas en rojo · [x] código · [x] en verde con toda la batería del servidor · [x] commit

## Tarea 2: pantallas
Ficheros: `js/capilla-reposo.js` (nuevo), `js/capilla-entrada.js`, `js/capilla-peticiones.js`, `css/app.css`, `index.html`, `sw.js`, README; prueba `tests/reposo.spec.js`.
- `capPregunta(p, { entrada })`, `capEnReposo(p)`, `capListaReposo(lista)`, `capSeguir(id, tipo)`; cierres `sigue` y `vuelve`.
- [x] Pruebas en rojo (incluye axe en claro y noche, 360 px con letra al máximo, error de red) · [x] código · [x] en verde · [x] commit

## Tarea 3: privacidad y cierre
- [x] Frase de privacidad en `index.html`, `privacidad/index.html` y `docs/texto-legal-capilla.md`.
- [x] Capturas reales frente a los bocetos · [x] toda la batería · [x] revisión del cambio · [x] subir la rama.
