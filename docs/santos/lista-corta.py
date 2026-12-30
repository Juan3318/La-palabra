"""Lista corta del buscador de santos (T119): propone un santo por nombre y comprueba que las fuentes volcadas lo ponen ese día.
Uso: python3 docs/santos/lista-corta.py  ->  escribe lista-corta.json. «contrastada» = al menos una fuente coincide en nombre y día."""
import json, os, re, unicodedata
AQUI = os.path.dirname(os.path.abspath(__file__))
lee = lambda f: json.load(open(os.path.join(AQUI, f), encoding='utf-8'))
norm = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
romcal, wiki = {}, lee('volcado-wikipedia.json')
for x in lee('volcado-romcal.json'):
    if x['fijo']: romcal.setdefault(x['dia'], []).append(x['nombre'])
# nombre | día | santo | lo que tiene que aparecer en la fuente ese día (sin acentos). El primero de cada nombre es el principal.
L = '''
Adrián|09-08|San Adrián, mártir|adrian
Agustín|08-28|San Agustín|agustin
Alberto|11-15|San Alberto Magno|alberto magno
Alejandro|02-26|San Alejandro de Alejandría|alejandro
Alfonso|08-01|San Alfonso María de Ligorio|alfonso
Álvaro|02-19|San Álvaro de Córdoba|alvaro
Ana|07-26|Santa Ana, madre de la Virgen María|\\bana\\b
Andrea|11-30|San Andrés, apóstol|andres
Andrés|11-30|San Andrés, apóstol|andres
Ángel|10-02|Santos Ángeles Custodios|angeles custodios
Ángela|01-27|Santa Ángela de Mérici|angela
Ángeles|08-02|Nuestra Señora de los Ángeles|angeles
Antonio|06-13|San Antonio de Padua|antonio de padua
Antonio|01-17|San Antonio Abad|antonio
Beatriz|08-17|Santa Beatriz de Silva|beatriz
Begoña|10-11|Nuestra Señora de Begoña|begona
Benito|07-11|San Benito|benito
Bernardo|08-20|San Bernardo|bernardo
Blanca|08-05|Nuestra Señora la Blanca|nieves|blanca
Blas|02-03|San Blas|blas
Borja|10-03|San Francisco de Borja|borja
Carlos|11-04|San Carlos Borromeo|carlos
Carmen|07-16|Nuestra Señora del Carmen|carmen|carmelo
Catalina|04-29|Santa Catalina de Siena|catalina
Cecilia|11-22|Santa Cecilia|cecilia
César|04-15|San César de Bus|cesar
Clara|08-11|Santa Clara de Asís|clara
Concepción|12-08|La Inmaculada Concepción|inmaculada
Consuelo|09-04|Nuestra Señora de la Consolación|consolacion|consuelo
Cristina|07-24|Santa Cristina|cristina
Cristóbal|07-10|San Cristóbal|cristobal
Daniel|07-21|San Daniel, profeta|daniel
David|12-29|San David, rey|david
Diego|11-13|San Diego de Alcalá|diego
Dolores|09-15|Nuestra Señora de los Dolores|dolores
Domingo|08-08|Santo Domingo de Guzmán|domingo
Eduardo|10-13|San Eduardo, rey|eduardo
Elena|08-18|Santa Elena|elena
Emilio|05-28|San Emilio, mártir|emilio
Enrique|07-13|San Enrique|enrique
Esperanza|12-18|Nuestra Señora de la Esperanza|esperanza
Esteban|12-26|San Esteban|esteban
Eugenia|12-25|Santa Eugenia|eugenia
Eva|12-24|Santos Adán y Eva|eva
Felipe|05-03|San Felipe, apóstol|felipe
Fernando|05-30|San Fernando, rey|fernando
Francisco|10-04|San Francisco de Asís|francisco de asis
Francisco|12-03|San Francisco Javier|javier
Francisco|01-24|San Francisco de Sales|francisco de sales
Gabriel|09-29|San Gabriel, arcángel|gabriel
Gema|04-11|Santa Gema Galgani|gema
Gloria|05-13|Santa Gliceria|gliceria
Gonzalo|01-10|San Gonzalo de Amarante|gonzalo
Gregorio|09-03|San Gregorio Magno|gregorio
Guadalupe|12-12|Nuestra Señora de Guadalupe|guadalupe
Guillermo|01-10|San Guillermo de Bourges|guillermo
Ignacio|07-31|San Ignacio de Loyola|ignacio
Inés|01-21|Santa Inés|ines
Inmaculada|12-08|La Inmaculada Concepción|inmaculada
Irene|04-05|Santa Irene|irene
Isabel|11-17|Santa Isabel de Hungría|isabel
Isabel|07-04|Santa Isabel de Portugal|isabel
Isidro|05-15|San Isidro Labrador|isidro
Iván|06-24|San Juan Bautista|juan bautista
Jaime|07-25|Santiago, apóstol|santiago
Javier|12-03|San Francisco Javier|javier
Jesús|01-03|El Santísimo Nombre de Jesús|nombre de jesus
Joaquín|07-26|San Joaquín, padre de la Virgen María|joaquin
Jorge|04-23|San Jorge|jorge
José|03-19|San José|jose
Juan|06-24|San Juan Bautista|juan bautista
Juan|12-27|San Juan, apóstol|juan
Julia|05-22|Santa Julia|julia
Julián|01-28|San Julián de Cuenca|julian
Laura|10-19|Santa Laura de Córdoba|laura
Lorenzo|08-10|San Lorenzo|lorenzo
Lourdes|02-11|Nuestra Señora de Lourdes|lourdes
Lucas|10-18|San Lucas, evangelista|lucas
Lucía|12-13|Santa Lucía|lucia
Luis|06-21|San Luis Gonzaga|luis
Luis|08-25|San Luis, rey de Francia|luis
Luisa|03-15|Santa Luisa de Marillac|luisa
Magdalena|07-22|Santa María Magdalena|magdalena
Manuel|01-01|Emmanuel, el Señor|emmanuel|manuel
Marcos|04-25|San Marcos, evangelista|marcos
Margarita|11-16|Santa Margarita de Escocia|margarita
María|09-12|El Dulce Nombre de María|nombre de maria
María|08-15|La Asunción de la Virgen María|asuncion
Mario|01-19|San Mario|mario
Marta|07-29|Santa Marta|marta
Martín|11-11|San Martín de Tours|martin
Martín|11-03|San Martín de Porres|martin
Mateo|09-21|San Mateo, apóstol|mateo
Mercedes|09-24|Nuestra Señora de la Merced|merced
Miguel|09-29|San Miguel, arcángel|miguel
Mónica|08-27|Santa Mónica|monica
Montserrat|04-27|Nuestra Señora de Montserrat|montserrat
Natalia|07-27|Santa Natalia|natalia
Nicolás|12-06|San Nicolás|nicolas
Nieves|08-05|Nuestra Señora de las Nieves|nieves|santa maria la mayor|basilica de santa maria
Óscar|02-03|San Óscar|oscar|ansgar|anscario
Pablo|06-29|San Pablo, apóstol|pablo
Pablo|01-25|La conversión de san Pablo|pablo
Paloma|08-15|Nuestra Señora de la Paloma|asuncion|paloma
Patricia|08-25|Santa Patricia|patricia
Paula|01-26|Santa Paula|paula
Pedro|06-29|San Pedro, apóstol|pedro
Pilar|10-12|Nuestra Señora del Pilar|pilar
Rafael|09-29|San Rafael, arcángel|rafael
Ramón|08-31|San Ramón Nonato|ramon
Raquel|09-02|Santa Raquel|raquel
Raúl|12-30|San Raúl|raul
Ricardo|04-03|San Ricardo|ricardo
Rita|05-22|Santa Rita|rita
Roberto|09-17|San Roberto Belarmino|roberto
Rocío|movil|Nuestra Señora del Rocío, el lunes después de Pentecostés|
Rodrigo|03-13|San Rodrigo|rodrigo
Rosa|08-23|Santa Rosa de Lima|rosa
Rosario|10-07|Nuestra Señora del Rosario|rosario
Santiago|07-25|Santiago, apóstol|santiago
Sara|10-09|Santa Sara|sara
Sebastián|01-20|San Sebastián|sebastian
Sergio|10-07|San Sergio|sergio
Silvia|11-03|Santa Silvia|silvia
Sofía|09-30|Santa Sofía|sofia
Susana|08-11|Santa Susana|susana
Teresa|10-15|Santa Teresa de Jesús|teresa
Teresa|10-01|Santa Teresa del Niño Jesús|teresa
Tomás|01-28|Santo Tomás de Aquino|tomas
Tomás|07-03|Santo Tomás, apóstol|tomas
Vicente|01-22|San Vicente, mártir|vicente
Víctor|07-21|San Víctor de Marsella|victor
'''
sal, malas = {}, []
for fila in L.strip().splitlines():
    nombre, dia, santo, *claves = fila.split('|'); claves = [c for c in claves if c]
    f = [n for n, F in (('romcal', romcal), ('wikipedia', wiki)) if claves and any(re.search(c, norm(t)) for t in F.get(dia, []) for c in claves)]
    if not f and dia != 'movil': malas.append(fila)
    sal.setdefault(nombre, []).append({'dia': dia, 'santo': santo, 'fuentes': f, 'contrastada': bool(f)})
json.dump(sal, open(os.path.join(AQUI, 'lista-corta.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(sal), 'nombres,', sum(map(len, sal.values())), 'fechas; en las dos fuentes:', sum(len(x['fuentes']) == 2 for v in sal.values() for x in v))
print('sin contrastar:')
for m in malas:
    n, dia, _, *c = m.split('|'); print(' ', m)
    print('     ', [(k, t) for F in (romcal, wiki) for k, v in F.items() for t in v if re.search(r'^(san|santa|santo|santos|santas)? ?' + norm(n)[:6], norm(t))][:7])
