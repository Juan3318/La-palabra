#!/usr/bin/env bash
# Hace el vídeo de presentación de la app de principio a fin.
# Uso (desde la raíz del repositorio):  bash video/hacer-video.sh
# Resultado: video/salida/la-palabra-de-hoy.mp4 y la página en video/salida/pagina/
# Todo lo que genera queda en video/salida/, que no se sube al repositorio (.gitignore).
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== Comprobando herramientas"
command -v ffmpeg >/dev/null || { echo "Falta ffmpeg (apt-get install -y ffmpeg)"; exit 1; }
node -e "require('playwright')" 2>/dev/null || { echo "Falta Playwright (npm install)"; exit 1; }
python3 -c "import numpy" 2>/dev/null || pip install -q numpy
python3 -c "import piper" 2>/dev/null || pip install -q piper-tts

echo "== Voz (Piper, es_ES-davefx-medium, unos 60 MB; solo la primera vez)"
VOZ=video/salida/voz; mkdir -p "$VOZ"
if [ ! -s "$VOZ/es_ES-davefx-medium.onnx" ]; then
  B=https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_ES/davefx/medium
  curl -sSfL -o "$VOZ/es_ES-davefx-medium.onnx.json" "$B/es_ES-davefx-medium.onnx.json"
  curl -sSfL -o "$VOZ/es_ES-davefx-medium.onnx" "$B/es_ES-davefx-medium.onnx"
fi

echo "== 1/4 Capturas de la app";  node video/capturar.js
echo "== 2/4 Escenas";             node video/escenas.js
echo "== 3/4 Voz, música y montaje"; python3 video/montar.py
echo "== 4/4 Página";              python3 video/pagina.py
