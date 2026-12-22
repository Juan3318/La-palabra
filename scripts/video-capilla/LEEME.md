# Vídeo de presentación de La capilla

Vídeo vertical (1080×1920, unos 2 min 11 s) que explica La capilla, con la voz de Piper `es_ES-davefx-medium`.
Los vídeos no se guardan en el repositorio; se regeneran con estos ficheros.

1. `pip install piper-tts` y descargar la voz en `voz/` (de huggingface.co/rhasspy/piper-voices, `es/es_ES/davefx/medium`).
2. `python3 voz.py`: genera la narración por frases (`audio/`, `narracion.wav`) y la línea de tiempo (`timeline.json`). El guion está en `guion.py` (lo que se dice y, si cambia, lo que se lee en el subtítulo).
3. Sustituir `__TL__` de `video.html` por el contenido de `timeline.json` y guardarlo como `v.html`.
4. `node prev.js $PWD/v.html 10,40` para ver fotogramas sueltos; `node render.js` para el MP4 (`salida.mp4`).

Se publica junto con el estreno de La capilla: dice que lo compartido se guarda cifrado (Fase 1B).
