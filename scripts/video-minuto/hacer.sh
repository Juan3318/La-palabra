#!/usr/bin/env bash
# Hace el vídeo de un minuto de principio a fin.
# Uso (desde la raíz del repositorio):  bash scripts/video-minuto/hacer.sh
# Resultado: scripts/video-minuto/trabajo/la-palabra-de-hoy-1-minuto.mp4 (la carpeta trabajo/ no se sube al repositorio).
set -euo pipefail
cd "$(dirname "$0")/../.."
D=scripts/video-minuto; T=$D/trabajo; mkdir -p "$T/voz"

command -v ffmpeg >/dev/null || { echo "Falta ffmpeg (apt-get install -y ffmpeg)"; exit 1; }
node -e "require('playwright')" 2>/dev/null || { echo "Falta Playwright (npm install)"; exit 1; }
python3 -c "import numpy" 2>/dev/null || pip install -q numpy
python3 -c "import piper" 2>/dev/null || pip install -q piper-tts
if [ ! -s "$T/voz/es_ES-davefx-medium.onnx" ]; then          # la voz, unos 60 MB, solo la primera vez
  B=https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_ES/davefx/medium
  curl -sSfL -o "$T/voz/es_ES-davefx-medium.onnx.json" "$B/es_ES-davefx-medium.onnx.json"
  curl -sSfL -o "$T/voz/es_ES-davefx-medium.onnx" "$B/es_ES-davefx-medium.onnx"
fi

echo "== 1/4 Capturas de la app (las mismas que el vídeo largo)"; node scripts/video-app/capturas.js "$T/cap" | grep -E "FALLO|ERROR|Capturas" || true
echo "== 2/4 Voz y música";  python3 -W ignore $D/voz.py "$T"
echo "== 3/4 Página del vídeo"
python3 - "$T" <<'EOF'
import sys, os
T = sys.argv[1]
h = open('scripts/video-minuto/video.html', encoding='utf-8').read()
h = h.replace('__TL__', open(os.path.join(T, 'timeline.json'), encoding='utf-8').read())
h = h.replace('__MAN__', open(os.path.join(T, 'cap', 'manifiesto.json'), encoding='utf-8').read())
open(os.path.join(T, 'v.html'), 'w', encoding='utf-8').write(h)
EOF
echo "== 4/4 Fotogramas y MP4"; node $D/render.js "$T"
