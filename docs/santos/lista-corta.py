"""Contrasta la lista de «¿Cuándo es mi santo?» (js/santos.js, T119) con las dos fuentes volcadas: ¿ponen a ese santo ese día?
Uso: python3 docs/santos/lista-corta.py  ->  dice qué fechas no salen en ninguna fuente, y termina mal si hay alguna sin explicar."""
import json, os, re, sys, unicodedata
AQUI = os.path.dirname(os.path.abspath(__file__))
lee = lambda f: json.load(open(os.path.join(AQUI, f), encoding='utf-8'))
norm = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
# Nombres que en las fuentes figuran de otra forma
CLAVES = {'Andrea': 'andres', 'Ángel': 'angeles custodios', 'Asunción': 'asuncion', 'Blanca': 'nieves|blanca|basilica de santa maria', 'Carmen': 'carmen|carmelo', 'Concepción': 'inmaculada',
          'Encarnación': 'encarnacion|anunciacion', 'Iván': 'juan bautista', 'Jaime': 'santiago', 'Jesús': 'nombre de jesus', 'María': 'nombre de maria|asuncion', 'Mercedes': 'merced', 'Francisca': 'francisc', 'Micaela': 'micaela|miguel', 'Rafaela': 'rafael',
          'Nieves': 'nieves|basilica de santa maria', 'Óscar': 'oscar|ansgar|anscario', 'Paloma': 'asuncion|paloma'}
# No salen en los volcados ese día, pero sí en el artículo de Wikipedia de cada uno o en otras webs católicas (mirado el 30 dic 2026)
ARTICULO = {'Begoña', 'Diego', 'Eduardo', 'Manuel', 'Raquel', 'Sara', 'Cristina', 'Laura', 'Guadalupe', 'Rafael'}
romcal, wiki = {}, lee('volcado-wikipedia.json')
for x in lee('volcado-romcal.json'):
    if x['fijo']: romcal.setdefault(x['dia'], []).append(x['nombre'])
filas = re.search(r'SANTOS_TXT = `\n(.*?)\n`', open(os.path.join(AQUI, '../../js/santos.js'), encoding='utf-8').read(), re.S)[1].split('\n')
dos = una = 0; malas = []
for f in filas:
    nombres, dia, santo, _ = f.split('|'); nombre = nombres.split('=')[0]
    if not dia[0].isdigit(): continue
    en = [any(re.search(CLAVES.get(nombre, r'\b' + norm(nombre)), norm(t)) for t in F.get(dia, [])) for F in (romcal, wiki)]
    if nombre == 'Cristina': en = [False, False]   # el volcado trae otra Cristina ese día (la Admirable)
    dos += all(en); una += any(en)
    if not any(en) and nombre not in ARTICULO: malas.append(f'{nombre} · {dia} · {santo}')
print(len({f.split('|')[0].split('=')[0] for f in filas}), 'nombres,', len(filas), 'fechas;', una, 'en alguna fuente,', dos, 'en las dos;', len(ARTICULO), 'por su artículo')
print('\n'.join(['SIN CONTRASTAR:'] + malas) if malas else 'Todas contrastadas.')
sys.exit(bool(malas))
