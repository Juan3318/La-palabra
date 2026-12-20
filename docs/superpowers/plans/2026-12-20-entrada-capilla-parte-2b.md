# Nueva entrada de La capilla, parte 2b: la lámpara, la foto, las frases, «Acompaña ahora», los cierres y «Un rato por todos»

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Terminar la entrada de La capilla tal como la aprobó Juan en el boceto y la probó la familia.

**Architecture:** Todo en la app (`js/capilla-entrada.js` nuevo, para no seguir engordando `capilla-peticiones.js`; `css/app.css`; la foto en `img/capilla/fondo.jpg`). El servidor ya da lo necesario (`GET /api/capilla`, `GET /api/rato`, `POST /api/rato/velas`). No cambia el servidor.

**Spec:** `docs/superpowers/specs/2026-12-19-entrada-capilla-design.md` (apartados 2, 3, 5, 6, 7, 8) y `docs/frases-capilla.md`.

## Global Constraints

- Siempre verdad: nada inventado; las frases ★ solo si `velas_hoy ≥ 1`.
- La lámpara y el fondo son adorno (`aria-hidden`); el sello también. La pantalla tiene su `h1` «La capilla» para el lector.
- La llama se mece; con «Reducir movimiento» solo respira; «Llama quieta» la para del todo.
- WCAG 2.2 AA en claro y noche sobre la foto; 44 px; 360 px y letra al máximo.
- Las citas de la despedida solo se muestran si están cotejadas con la Biblia de la CEE (lista `cotejada: true`).
- Rezar el rato no deja rastro; solo la vela por todas llama al servidor.

## Review Focus

1. Sin conexión: lámpara, frase y botones al momento; sin «Acompaña ahora» ni rato.
2. «Acompaña ahora» tras encender la vela muestra la siguiente o desaparece, sin repetir la misma.
3. «Un rato por todos» con 0 intenciones no se ofrece; con solo las mías empieza por «Lo tuyo».
4. Contraste del texto sobre la foto en claro y noche, también con la letra al máximo.
5. «Llama quieta» se recuerda y para también el halo.

### Task 1: Lámpara, foto, sello y frase del día
Tests: la entrada lleva lámpara y fondo `aria-hidden`, `h1` «La capilla», frase del día de la lista (cambia con el día; ★ solo con velas), «Deja aquí lo que traes» con los dos botones; «Llama quieta» en Más para la llama; axe claro/noche.

### Task 2: «Acompaña ahora» y los cierres
Tests: bloque con texto recortado, quién (o «Alguien de la familia») y «Encender una vela»; al encender, cierre «Tu vela está encendida» con el texto de N personas / primera vela / sin nombre; al volver, la siguiente. Cierres de pedir (con «Un rato por todos» si `rato > 0`), dar gracias y contar cómo va. Despedida solo con citas cotejadas.

### Task 3: «Un rato por todos»
Tests: botón en la entrada solo si `rato > 0`; pantalla oscura con lámpara; «Por lo que pide Ana» / «alguien de la familia» / «Lo tuyo»; «Amén · Siguiente»; final con Padre nuestro, «Amén · Volver a la capilla» y «Encender una vela por todas» (envía solo ids de otros, una vez; cierre «Por todas las intenciones de la familia»); sin conexión no rompe.

## Cierre
Vitest y Playwright en verde; capturas de revisión revisadas; revisión independiente; revisión UX con `revisar-app`; una petición de cambios.
