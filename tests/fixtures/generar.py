#!/usr/bin/env python3
"""Genera los PDF de prueba de tests/fixtures/ (necesita: pip install reportlab).

Imitan el formato del PDF mensual de archimadrid (tamaños de letra y encabezados),
con textos breves de ejemplo. Solo hace falta volver a generarlos si cambia el lector.
Uso:  python3 tests/fixtures/generar.py
"""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4

AQUI = Path(__file__).resolve().parent
W, H = A4

def escribir(nombre, dias):
    c = canvas.Canvas(str(AQUI / nombre), pagesize=A4)
    y = [H - 80]
    def line(t, size, font='Times-Roman'):
        if y[0] < 60:
            c.showPage(); y[0] = H - 80
        c.setFont(font, size); c.drawString(60, y[0], t); y[0] -= size + 6
    for cabecera, cele, tiempo, lecturas in dias:
        line(cabecera, 8); line(cele, 14); line(tiempo, 9)
        for seccion, titulo, ref, cuerpo in lecturas:
            line(seccion, 8)
            if titulo: line(titulo, 11)
            line(ref, 12, 'Times-Bold')
            for t in cuerpo: line(t[0], 12, 'Times-Bold' if t[1] else 'Times-Roman')
    c.save()

LECT_ADV = [
    ('PRIMERA LECTURA', 'Sobre él se posará el espíritu del Señor', 'Lectura del libro de Isaías 11, 1-10',
     [('Aquel día, brotará un renuevo del tronco de Jesé, y de su raíz florecerá un vástago.', 0),
      ('Sobre él se posará el espíritu del Señor: espíritu de sabiduría y entendimiento.', 0)]),
    ('SALMO RESPONSORIAL', None, 'Sal 71, 1-2. 7-8',
     [('R. Que en sus días florezca la justicia, y la paz abunde eternamente.', 1),
      ('Dios mío, confía tu juicio al rey, tu justicia al hijo de reyes, R.', 0)]),
    ('EVANGELIO', 'Jesús se llenó de la alegría en el Espíritu Santo', 'Lectura del santo evangelio según san Lucas 10, 21-24',
     [('En aquella hora, Jesús se llenó de la alegría en el Espíritu Santo y dijo: Te doy gracias, Padre.', 0),
      ('Bienaventurados los ojos que ven lo que vosotros veis.', 0)]),
]
SEM = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO']
import datetime

def mes(anio, num, nombre, casos=None):
    dias = []
    d = datetime.date(anio, num, 1)
    while d.month == num:
        sem = SEM[(d.weekday() + 1) % 7]
        cele, tiempo = (casos[(d.day - 1) % len(casos)] if casos else (f'{sem.capitalize()} de la 1ª semana de Adviento', 'Tiempo de Adviento · Semana 1 · Ciclo A'))
        dias.append((f'{sem}, {d.day} DE {nombre} DE {anio}', cele, tiempo, LECT_ADV))
        d += datetime.timedelta(days=1)
    return dias

ESCENAS = [('Jueves de la Octava de Pascua', 'Tiempo de Pascua · Semana 1 · Ciclo A'),
 ('Viernes de la 2ª semana de Pascua. Nuestra Señora de Lourdes', 'Tiempo de Pascua · Semana 2 · Ciclo A'),
 ('Solemnidad de la Santísima Trinidad', 'Tiempo Ordinario · Semana 9 · Ciclo A'),
 ('Domingo de la 10ª semana del Tiempo Ordinario', 'Tiempo Ordinario · Semana 10 · Ciclo A'),
 ('Lunes de la 10ª semana. San Esteban, protomártir', 'Tiempo Ordinario · Semana 10 · Ciclo A'),
 ('Martes de la 1ª semana de Navidad', 'Tiempo de Navidad · Ciclo A'),
 ('Miércoles de la 2ª semana de Cuaresma', 'Tiempo de Cuaresma · Semana 2 · Ciclo A'),
 ('Conmemoración de todos los fieles difuntos', 'Tiempo Ordinario · Semana 31 · Ciclo A'),
 ('Domingo de Ramos en la Pasión del Señor', 'Semana Santa · Ciclo A')]

if __name__ == '__main__':
    escribir('prueba-diciembre.pdf', mes(2026, 12, 'DICIEMBRE'))
    escribir('prueba-enero.pdf', mes(2027, 1, 'ENERO'))
    escribir('prueba-escenas.pdf', mes(2027, 4, 'ABRIL', ESCENAS))
    print('PDF de prueba generados en', AQUI)
