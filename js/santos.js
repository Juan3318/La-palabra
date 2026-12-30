/* santos.js — La lista de «¿Cuándo es mi santo?» y cómo se busca en ella. Va dentro de la app: funciona sin conexión
   y nadie sabe qué se busca. Las pantallas están en santos-ui.js.
   Cada línea: nombre (y, tras «=», otras formas de llamarlo) | día (MM-DD) o fiesta móvil | santo | quién fue.
   Si un nombre sale varias veces, la primera línea es la del más celebrado en España.
   Las fechas se contrastan con docs/santos/lista-corta.py. Un nombre sin una fecha clara no entra.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const SANTOS_TXT = `
Adrián=Adriana,Adriano|09-08|San Adrián, mártir|Oficial romano que se hizo cristiano al ver la fe de los mártires.
Agustín=Agustina|08-28|San Agustín|Obispo y doctor de la Iglesia. Buscó a Dios mucho tiempo, y lo encontró.
Alberto=Alberta|11-15|San Alberto Magno|Dominico y sabio, maestro de santo Tomás de Aquino.
Alejandro=Alejandra,Álex|02-26|San Alejandro de Alejandría|Obispo que defendió que Jesús es Dios.
Alfonso=Alfonsa|08-01|San Alfonso María de Ligorio|Obispo y fundador de los redentoristas.
Álvaro|02-19|Beato Álvaro de Córdoba|Dominico que llevó el vía crucis a Córdoba.
Almudena|11-09|Nuestra Señora de la Almudena|Patrona de Madrid.
Ana=Anita|07-26|Santa Ana, madre de la Virgen María|La abuela de Jesús.
Andrea|11-30|San Andrés, apóstol|Pescador y hermano de san Pedro. Andrea es la forma femenina de Andrés.
Andrés|11-30|San Andrés, apóstol|Pescador y hermano de san Pedro.
Ángel|10-02|Santos Ángeles Custodios|El ángel que Dios ha puesto al lado de cada uno.
Ángela|01-27|Santa Ángela de Mérici|Dedicó su vida a educar a las niñas. Fundó las ursulinas.
Ángeles=Ángels|08-02|Nuestra Señora de los Ángeles|La Virgen de la pequeña iglesia donde san Francisco reunió a sus hermanos.
Antonio=Antonia,Toni,Toñi,Toño|06-13|San Antonio de Padua|Franciscano y gran predicador, muy querido por los pobres.
Antonio|01-17|San Antonio Abad|Vivió en el desierto, dedicado a la oración. Patrón de los animales.
Asunción=Asun|08-15|Nuestra Señora de la Asunción|La Virgen, llevada al cielo en cuerpo y alma.
Beatriz=Bea|08-17|Santa Beatriz de Silva|Fundadora de las concepcionistas, en Toledo.
Begoña|10-11|Nuestra Señora de Begoña|Patrona de Vizcaya.
Benito=Benita|07-11|San Benito|Padre de los monjes de Occidente y patrón de Europa.
Bernardo=Bernarda|08-20|San Bernardo|Monje y abad, muy devoto de la Virgen.
Blanca|08-05|Nuestra Señora la Blanca|La Virgen Blanca, patrona de Vitoria.
Blas|02-03|San Blas|Obispo y mártir. Se le pide por los males de garganta.
Borja|10-03|San Francisco de Borja|Duque que lo dejó todo para entrar en la Compañía de Jesús.
Carlos=Carla,Carlota,Carolina|11-04|San Carlos Borromeo|Obispo de Milán. Cuidó a los enfermos durante la peste.
Carmen=Carmela,Carmina,Menchu,Mamen|07-16|Nuestra Señora del Carmen|Patrona de la gente del mar.
Catalina=Cati|04-29|Santa Catalina de Siena|Doctora de la Iglesia y patrona de Europa.
Cecilia|11-22|Santa Cecilia|Mártir romana, patrona de la música.
César|04-15|San César de Bus|Sacerdote francés. Enseñaba la fe con palabras sencillas.
Clara|08-11|Santa Clara de Asís|Amiga de san Francisco y fundadora de las clarisas.
Concepción=Concha,Conchi,Conchita|12-08|María Inmaculada|La Virgen, llena de gracia desde el primer momento.
Cristina=Cris|07-24|Santa Cristina|Mártir de los primeros siglos.
Cristóbal|07-10|San Cristóbal|Mártir y patrón de los conductores.
Daniel=Daniela,Dani|07-21|San Daniel, profeta|Confió en Dios en el foso de los leones.
David|12-29|San David, rey|Rey de Israel. Se le atribuyen muchos de los salmos.
Diego|11-13|San Diego de Alcalá|Franciscano humilde, portero y enfermero de su convento.
Dolores=Lola,Loles,Lolita|09-15|Nuestra Señora de los Dolores|María, junto a la cruz de su Hijo.
Domingo|08-08|Santo Domingo de Guzmán|Burgalés, fundador de los dominicos.
Eduardo=Edu|10-13|San Eduardo el Confesor|Rey de Inglaterra, conocido por su bondad con los pobres.
Elena=Helena|08-18|Santa Elena|Madre del emperador Constantino. Según la tradición, encontró la cruz de Jesús.
Emilio|05-28|San Emilio, mártir|Mártir de los primeros siglos.
Encarnación=Encarna,Encarni|03-25|Nuestra Señora de la Encarnación|El día en que el ángel anunció a María que sería la madre de Jesús.
Enrique=Enriqueta,Quique|07-13|San Enrique|Emperador. Ayudó a renovar la Iglesia.
Esperanza=Espe|12-18|Nuestra Señora de la Esperanza|María, a la espera de que nazca Jesús.
Esteban=Estefanía|12-26|San Esteban|El primer mártir. Murió perdonando.
Eugenia|12-25|Santa Eugenia|Mártir de Roma.
Felipe=Felipa|05-03|San Felipe, apóstol|Le dijo a Jesús: «Señor, muéstranos al Padre».
Fernando=Fernanda,Nando|05-30|San Fernando, rey|Rey de Castilla y León.
Francisca|03-09|Santa Francisca Romana|Esposa, madre y religiosa. Cuidó a los pobres de Roma.
Francisca|10-04|San Francisco de Asís|El santo de la pobreza y la alegría, hermano de toda la creación.
Francisco=Paco,Paca,Paqui,Paquita,Fran,Curro,Francesc|10-04|San Francisco de Asís|El santo de la pobreza y la alegría, hermano de toda la creación.
Francisco|12-03|San Francisco Javier|Misionero navarro que llevó el Evangelio hasta Japón.
Francisco|01-24|San Francisco de Sales|Obispo y doctor de la Iglesia, conocido por su dulzura.
Gabriel=Gabriela|09-29|San Gabriel, arcángel|El ángel que anunció a María el nacimiento de Jesús.
Gema|04-11|Santa Gema Galgani|Joven italiana, muy unida a la pasión de Jesús.
Gonzalo|01-10|Beato Gonzalo de Amarante|Sacerdote y dominico portugués.
Gregorio=Goyo|09-03|San Gregorio Magno|Papa y doctor de la Iglesia.
Guadalupe=Lupe|12-12|Nuestra Señora de Guadalupe|La Virgen que se apareció en México a san Juan Diego.
Guadalupe|09-06|Nuestra Señora de Guadalupe, en Extremadura|Patrona de Extremadura. Su monasterio está en Cáceres.
Guillermo=Guille|01-10|San Guillermo de Bourges|Monje y obispo francés.
Ignacio=Nacho,Iñaki|07-31|San Ignacio de Loyola|Fundador de la Compañía de Jesús.
Inés|01-21|Santa Inés|Mártir romana. Murió siendo casi una niña.
Inmaculada=Inma,Inmaculada Concepción|12-08|María Inmaculada|La Virgen, llena de gracia desde el primer momento.
Irene|04-05|Santa Irene|Mártir de Tesalónica.
Isabel=Isa,Elisabet|11-17|Santa Isabel de Hungría|Princesa que repartió sus bienes entre los pobres.
Isabel|07-04|Santa Isabel de Portugal|Reina nacida en Aragón, que puso paz en su familia.
Isidro|05-15|San Isidro Labrador|Trabajador del campo y patrón de Madrid.
Iván|06-24|San Juan Bautista|Preparó el camino a Jesús. Iván es Juan en otras lenguas.
Jaime=Jaume|07-25|Santiago, apóstol|Patrón de España. Jaime es otra forma de Santiago.
Javier=Francisco Javier,Javi,Xavier,Javiera|12-03|San Francisco Javier|Misionero navarro que llevó el Evangelio hasta Japón.
Jesús=Chus,Jesusa|01-03|El Santísimo Nombre de Jesús|El nombre que el ángel le dio antes de nacer: «Dios salva».
Joaquín=Quino,Chimo|07-26|San Joaquín, padre de la Virgen María|El abuelo de Jesús.
Jorge=Jordi|04-23|San Jorge|Mártir. Patrón de Aragón y de Cataluña.
José=Josefa,Pepe,Pepa,Pepi,Pepita,Josep,Josefina|03-19|San José|Esposo de María. Cuidó de Jesús.
Juan=Juana,Juani,Joan|06-24|San Juan Bautista|Preparó el camino a Jesús y lo bautizó en el Jordán.
Juan|12-27|San Juan, apóstol|El discípulo amado. Escribió el cuarto Evangelio.
Juan Pablo|10-22|San Juan Pablo II|Papa polaco. Recorrió el mundo anunciando el Evangelio.
Julia|05-22|Santa Julia|Mártir, muy venerada en Córcega.
Julián|01-28|San Julián de Cuenca|Obispo. Cuentan que hacía cestas para ayudar a los pobres.
Laura|10-19|Santa Laura de Córdoba|Viuda, abadesa y mártir.
Laura|10-21|Santa Laura Montoya|Maestra y misionera colombiana.
Lorenzo|08-10|San Lorenzo|Diácono y mártir. Para él, los pobres eran el tesoro de la Iglesia.
Lourdes|02-11|Nuestra Señora de Lourdes|La Virgen que se apareció a santa Bernardita. Consuelo de los enfermos.
Lucas|10-18|San Lucas, evangelista|Médico. Escribió el tercer Evangelio.
Lucía|12-13|Santa Lucía|Mártir de Siracusa. Se le pide por la vista.
Luis=Lluís|06-21|San Luis Gonzaga|Joven jesuita que murió cuidando a enfermos de peste.
Luis|08-25|San Luis, rey de Francia|Rey justo, cercano a los pobres.
Luisa|03-15|Santa Luisa de Marillac|Fundó, con san Vicente de Paúl, las Hijas de la Caridad.
Magdalena=Magda|07-22|Santa María Magdalena|La primera que vio a Jesús resucitado.
Manuel=Manuela,Manolo,Manola,Manoli,Manu,Enmanuel,Emmanuel|01-01|Emmanuel, «Dios con nosotros»|Uno de los nombres de Jesús. Se suele celebrar el primer día del año.
Marcos|04-25|San Marcos, evangelista|Escribió el segundo Evangelio.
Margarita=Marga|11-16|Santa Margarita de Escocia|Reina, madre de familia y amiga de los pobres.
María=Mari,Mariona|09-12|Santa María, en su Dulce Nombre|El día en que se celebra el nombre de la Virgen.
María|08-15|Nuestra Señora de la Asunción|La Virgen, llevada al cielo en cuerpo y alma.
Mario|01-19|San Mario|Mártir en Roma, con su esposa y sus hijos.
Marta|07-29|Santa Marta|Hermana de María y de Lázaro. Recibía a Jesús en su casa.
Martín|11-11|San Martín de Tours|Soldado que partió su capa para dársela a un pobre.
Martín|11-03|San Martín de Porres|Dominico de Lima, humilde y cercano a los enfermos.
Mateo|09-21|San Mateo, apóstol|Recaudador de impuestos que lo dejó todo al llamarlo Jesús.
Mercedes=Merche|09-24|Nuestra Señora de la Merced|La Virgen de los cautivos. Patrona de Barcelona.
Micaela|06-15|Santa María Micaela|Madrileña. Dedicó su vida a la Eucaristía y a ayudar a mujeres en apuros.
Micaela|09-29|San Miguel, arcángel|Defensor del pueblo de Dios.
Miguel=Miquel|09-29|San Miguel, arcángel|Defensor del pueblo de Dios.
Mónica|08-27|Santa Mónica|Madre de san Agustín. Rezó por su hijo sin cansarse.
Montserrat=Montse|04-27|Nuestra Señora de Montserrat|Patrona de Cataluña.
Natalia|07-27|Santa Natalia|Mártir de Córdoba, con su esposo, san Aurelio.
Nicolás|12-06|San Nicolás|Obispo de Mira, conocido por ayudar en secreto a los pobres.
Nieves|08-05|Nuestra Señora de las Nieves|Recuerda la dedicación de la basílica de Santa María la Mayor, en Roma.
Óscar|02-03|San Óscar|Obispo y misionero en el norte de Europa.
Pablo|06-29|San Pablo, apóstol|Llevó el Evangelio por todo el Mediterráneo.
Pablo|01-25|San Pablo, en su conversión|El día en que Jesús le salió al encuentro, camino de Damasco.
Paloma|08-15|Nuestra Señora de la Paloma|La Virgen de la Paloma, muy querida por el pueblo de Madrid.
Patricia=Patri|08-25|Santa Patricia|Religiosa nacida en Constantinopla. Es copatrona de Nápoles.
Paula=Paola|01-26|Santa Paula|Viuda romana. Se fue a vivir a Belén, junto a san Jerónimo.
Pedro=Petra,Pere|06-29|San Pedro, apóstol|Pescador a quien Jesús confió su Iglesia.
Pilar=Pili|10-12|Nuestra Señora del Pilar|Patrona de Zaragoza y de la Hispanidad.
Rafael=Rafa|09-29|San Rafael, arcángel|El ángel que acompañó a Tobías en su camino.
Rafael|10-24|San Rafael, arcángel|Su día hasta 1969. Hay quien lo sigue celebrando entonces.
Rafaela|01-06|Santa Rafaela María|Cordobesa, fundadora de las Esclavas del Sagrado Corazón.
Rafaela|09-29|San Rafael, arcángel|El ángel que acompañó a Tobías en su camino.
Ramón=Ramona,Moncho|08-31|San Ramón Nonato|Mercedario que rescataba cautivos. Se le pide por los partos.
Raquel|09-02|Santa Raquel|Esposa de Jacob y madre de José, en el Antiguo Testamento.
Ricardo=Richi|04-03|San Ricardo|Obispo de Chichester, en Inglaterra.
Rita|05-22|Santa Rita|Esposa, madre y después monja. Se le piden las cosas imposibles.
Roberto=Roberta|09-17|San Roberto Belarmino|Jesuita, cardenal y doctor de la Iglesia.
Rocío|rocio|Nuestra Señora del Rocío|Se celebra el lunes después de Pentecostés, en Almonte.
Rodrigo|03-13|San Rodrigo|Sacerdote y mártir de Córdoba.
Rosa=Rosita|08-23|Santa Rosa de Lima|La primera santa de América.
Rosario=Charo|10-07|Nuestra Señora del Rosario|La Virgen del Rosario, la oración que recorre con ella la vida de Jesús.
Santiago=Santi,Yago|07-25|Santiago, apóstol|Patrón de España. Su sepulcro se venera en Compostela.
Sara|10-09|Santa Sara|Esposa de Abrahán. Fue madre cuando ya no lo esperaba.
Sebastián|01-20|San Sebastián|Soldado y mártir en Roma.
Sergio|10-07|San Sergio|Soldado y mártir, compañero de san Baco.
Silvia|11-03|Santa Silvia|Madre de san Gregorio Magno.
Sofía|09-30|Santa Sofía|Según la tradición, madre de las santas Fe, Esperanza y Caridad.
Susana|08-11|Santa Susana|Mártir de Roma.
Teresa=Tere,Maite,Mayte|10-15|Santa Teresa de Jesús|Carmelita de Ávila y doctora de la Iglesia. Maestra de oración.
Teresa|10-01|Santa Teresa del Niño Jesús|Carmelita francesa. Enseñó a confiar en Dios como los niños.
Tomás=Tomasa|01-28|Santo Tomás de Aquino|Dominico y doctor de la Iglesia. Patrón de los estudiantes.
Tomás|07-03|Santo Tomás, apóstol|El que dijo a Jesús resucitado: «¡Señor mío y Dios mío!».
Vicente=Vicenta|01-22|San Vicente, mártir|Diácono de Zaragoza. Patrón de Valencia.
Vicente|04-05|San Vicente Ferrer|Dominico valenciano y gran predicador.
`;

/* Para comparar nombres: sin mayúsculas, tildes ni espacios de más. La «ñ» se conserva («Toño» no es «Tono»). */
const claveNombre = t => sinTildes(t.toLowerCase().replace(/ñ/g, '\u0001')).replace(/\u0001/g, 'ñ').replace(/[^a-zñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const SANTOS = SANTOS_TXT.trim().split('\n').map(l => {
  const [nombres, dia, santo, quien] = l.split('|'), [nombre, otros] = nombres.split('=');
  return { nombre, otros: otros ? otros.split(',') : [], ...(/^\d/.test(dia) ? { fecha: dia } : { movil: dia }), santo, quien };
});
/* Cada forma de llamarse → el nombre de la lista: «paco» → «Francisco» */
const FORMAS = new Map();
for (const s of SANTOS) for (const f of [s.nombre, ...s.otros]) if (!FORMAS.has(claveNombre(f))) FORMAS.set(claveNombre(f), { forma: f, nombre: s.nombre });
const santosDe = nombre => SANTOS.filter(s => s.nombre === nombre);

const empiezanPor = k => [...new Set([...FORMAS].filter(([f]) => f.startsWith(k)).map(([, v]) => v.nombre))].slice(0, 5);
/* Una letra de más, de menos o cambiada: «Cesr» → «César» */
function casiIgual(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return [[1, 1], [1, 0], [0, 1]].some(([x, y]) => a.slice(i + x) === b.slice(i + y));
}
/* Nombres que son dos en uno: se guarda el corto y se buscan los dos */
const JUNTOS = { juanjo: 'Juan José', juanma: 'Juan Manuel', josema: 'José María', josemari: 'José María', chema: 'José María', maribel: 'María Isabel', maricarmen: 'María Carmen' };

/* Busca un nombre. Devuelve { nombre (bien escrito, para guardarlo), santos, compuesto?, parecidos? }.
   Con dos nombres («Juan Carlos», «Mari Carmen») salen los de cada uno; si uno es María, el otro va primero. */
function buscarSantos(texto) {
  const k = claveNombre(texto), limpio = texto.trim().replace(/\s+/g, ' ');
  if (!k) return { nombre: '', santos: [] };
  const uno = FORMAS.get(k);
  if (uno) return { nombre: uno.forma, santos: santosDe(uno.nombre), ...(claveNombre(uno.forma).includes(claveNombre(uno.nombre)) ? {} : { como: uno.nombre }) };
  if (Object.keys(JUNTOS).includes(k)) return { ...buscarSantos(JUNTOS[k]), nombre: mayus(limpio.toLowerCase()) };
  const trozos = limpio.split(' ').filter(t => !/^(del?|las?|los|y)$/i.test(t)), hay = trozos.map(t => FORMAS.get(claveNombre(t)));
  const nombre = limpio.split(' ').map((t, i) => { const f = FORMAS.get(claveNombre(t)); return f ? f.forma : i && /^(del?|las?|los|y)$/i.test(t) ? t.toLowerCase() : mayus(t); }).join(' ');
  if (trozos.length > 1 && hay.some(Boolean)) {
    // «Juan Carl»: el segundo, a medio escribir, si solo puede ser uno
    const fin = hay.at(-1) ? [] : empiezanPor(claveNombre(trozos.at(-1)));
    if (fin.length === 1) return { nombre, santos: [], parecidos: fin.map(n => nombre.split(' ').slice(0, -1).join(' ') + ' ' + n) };
    const nombres = [...new Set(hay.filter(Boolean).map(f => f.nombre))].sort((a, b) => (a === 'María') - (b === 'María'));
    return { nombre, compuesto: true, santos: nombres.flatMap(santosDe).filter((s, i, t) => t.findIndex(o => o.santo === s.santo) === i) };
  }
  const parecidos = empiezanPor(k);
  return { nombre, santos: [], parecidos: parecidos.length || k.length < 4 ? parecidos : [...new Set([...FORMAS].filter(([f]) => casiIgual(f, k)).map(([, v]) => v.forma))].slice(0, 5) };
}
/* El evento que se guarda. El santo solo se pone si puede ir en «Que … interceda por ti»: un santo o la Virgen,
   no «Santos Ángeles Custodios» ni «El Santísimo Nombre de Jesús». */
const eventoDeSanto = (nombre, s) => normalizarEvento({ tipo: 'santo', nombre: nombre.slice(0, 40), ...(s.movil ? { movil: s.movil } : { fecha: s.fecha }),
  santo: /^(San|Santa|Santo|Santiago|Nuestra Señora|María)\b/.test(s.santo) ? s.santo : '' });
