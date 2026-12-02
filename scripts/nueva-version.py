#!/usr/bin/env python3
"""Prepara una versión nueva de la app antes de subirla a GitHub.

Sube en uno el número de versión de sw.js (VERSION = 'vN') y pone ese mismo
número en index.html detrás de cada fichero de estilos y de código
(css/app.css?v=N, js/....js?v=N).

Por qué hace falta: GitHub Pages deja que el navegador guarde cada fichero
hasta 10 minutos. Si la página es nueva pero los estilos o el código salen de
esa copia guardada, el móvil mezcla versiones y la pantalla se descoloca.
Con ?v=N cada versión usa direcciones distintas y no se pueden mezclar.

Uso, desde la carpeta del proyecto:  python3 scripts/nueva-version.py
"""
import re
from pathlib import Path

raiz = Path(__file__).resolve().parent.parent
sw = raiz / 'sw.js'
html = raiz / 'index.html'

texto_sw = sw.read_text(encoding='utf-8')
actual = int(re.search(r"const VERSION = 'v(\d+)';", texto_sw).group(1))
nueva = actual + 1
sw.write_text(texto_sw.replace(f"const VERSION = 'v{actual}';", f"const VERSION = 'v{nueva}';"), encoding='utf-8')

texto_html = html.read_text(encoding='utf-8')
texto_html, n = re.subn(r'((?:href|src)="(?:css|js)/[\w-]+\.(?:css|js))(?:\?v=\d+)?"', rf'\1?v={nueva}"', texto_html)
html.write_text(texto_html, encoding='utf-8')
print(f'Versión v{actual} → v{nueva}: {n} ficheros marcados en index.html')
