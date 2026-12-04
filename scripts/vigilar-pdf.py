#!/usr/bin/env python3
"""Comprueba si archimadrid ha publicado ya el PDF de lecturas del mes siguiente
y si está subido a la app (data/pdf/).

Lo usa la tarea programada diaria. También se puede ejecutar a mano:
    python3 scripts/vigilar-pdf.py            (mes siguiente al de hoy)
    python3 scripts/vigilar-pdf.py 2027-02    (un mes concreto)

Imprime una línea final ESTADO: ...
    ESTADO: YA_SUBIDO       el PDF ya está en data/pdf/: no hay nada que hacer
    ESTADO: DISPONIBLE url  archimadrid lo ha publicado y falta subirlo: avisar
    ESTADO: NO_PUBLICADO    todavía no está en archimadrid
"""
import datetime, re, sys, urllib.request, urllib.error
from pathlib import Path
from zoneinfo import ZoneInfo

MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto',
         'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
WEB = 'https://oracionyliturgia.archimadrid.org'
UA = {'User-Agent': 'LaPalabraApp/1.0 (app familiar; comprobación mensual)'}
RAIZ = Path(__file__).resolve().parent.parent

def existe(url):
    try:
        req = urllib.request.Request(url, headers=UA, method='HEAD')
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status == 200 and 'pdf' in r.headers.get('Content-Type', '').lower()
    except urllib.error.HTTPError:
        return False

if len(sys.argv) > 1:
    y, m = map(int, sys.argv[1].split('-'))
else:
    hoy = datetime.datetime.now(ZoneInfo('Europe/Madrid')).date()
    y, m = (hoy.year + (hoy.month == 12), hoy.month % 12 + 1)
nombre = f'{MESES[m - 1]}_{y}.pdf'
print(f'Mes buscado: {MESES[m - 1].lower()} de {y} ({nombre})')

# 1. ¿Ya está subido a la app?
if any(p.name.lower() in (nombre.lower(), f'{y}-{m:02d}.pdf') for p in (RAIZ / 'data' / 'pdf').glob('*.pdf')):
    print('ESTADO: YA_SUBIDO'); sys.exit(0)

# 2. Direcciones probables: carpeta de subida del mes anterior, del mismo mes o de dos meses antes
candidatos = []
for atras in (1, 0, 2):
    yy, mm = y, m - atras
    while mm < 1: yy, mm = yy - 1, mm + 12
    candidatos.append(f'{WEB}/wp-content/uploads/{yy}/{mm:02d}/{nombre}')
for url in candidatos:
    if existe(url):
        print(f'ESTADO: DISPONIBLE {url}'); sys.exit(0)

# 3. Por si cambian la carpeta: buscar el enlace en la portada de la web
try:
    html = urllib.request.urlopen(urllib.request.Request(WEB + '/', headers=UA), timeout=30).read().decode('utf-8', 'replace')
    enlaces = re.findall(r'https?://[^"\'\s>]+\.pdf', html)
    for e in enlaces:
        if nombre.lower() in e.lower() or (MESES[m - 1].lower() in e.lower() and str(y) in e):
            print(f'ESTADO: DISPONIBLE {e}'); sys.exit(0)
    print(f'(portada revisada: {len(enlaces)} enlaces a PDF, ninguno de {MESES[m - 1].lower()} de {y})')
except Exception as ex:
    print(f'(no se pudo leer la portada: {ex})')
print('ESTADO: NO_PUBLICADO')
