# Vídeo de presentación de la app (pantallas reales)

Vídeo vertical (1080×1920, unos 4 min 25 s) que recorre toda la app con capturas reales, un círculo que marca dónde tocar, sin subtítulos (decisión de Juan), con la voz de Piper `es_ES-davefx-medium`. Los vídeos no se guardan en el repositorio; se regeneran con estos ficheros.

1. `node scripts/video-app/capturas.js <trabajo>/cap`: abre la app con un servidor simulado y guarda las pantallas y `manifiesto.json` (dónde se toca en cada una).
2. En `<trabajo>`: la voz en `voz/` (ver `scripts/video-capilla/LEEME.md`), copiar `guion.py` y ejecutar `python3 scripts/video-app/voz.py` → `narracion.wav` y `timeline.json`.
3. Sustituir `__TL__` y `__MAN__` de `video.html` por `timeline.json` y `cap/manifiesto.json` y guardarlo en `<trabajo>/v.html`.
4. `node prev.js $PWD/v.html 10,40` para ver fotogramas sueltos; `node render.js` para el MP4 (`salida.mp4`).

Si cambia una pantalla de la app, basta con repetir el paso 1 y el 4.

**22 dic 2026.** `capturas.js` simula ya la entrada nueva de La capilla (`/api/capilla`), oculta los avisos sueltos y espera a que la hoja de compartir esté lista. Sigue fallando la parte de «Para ti» (capturas 50 a 53), que se retiró de la app el 20 dic: si se rehace el vídeo largo, hay que quitar esas escenas de `guion.py`. Las capturas también las usa `scripts/video-minuto`.
