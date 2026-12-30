/* intenciones-papa.js — La intención de oración del Papa para cada mes. Se dice al terminar el Rosario (T85).
   Hay que añadir la lista de cada año antes de que empiece: en diciembre avisa Vigilio si falta.
   Se escribe el final entero de la frase «En enero, el Papa nos invita a rezar…», con su «por» o su «para que».
   2027: los doce títulos cotejados el 30 dic 2026 con la Conferencia Episcopal
   (https://www.conferenciaepiscopal.es/papa-intenciones-de-oracion-2027/). Tres van dichos más llanos (Textio);
   sus títulos son: enero, «Por el descubrimiento de la fuerza de la oración»; abril, «Por el arte como don que humaniza»;
   mayo, «Por las oportunidades laborales para todos». */
'use strict';

const INTENCIONES_PAPA = {
  2027: [
    'para que descubramos la fuerza de la oración',
    'por el cuidado de quienes cuidan',
    'por el respeto de la dignidad de la vida humana',
    'por el arte, un don que nos hace más humanos',
    'para que todos tengan oportunidades de trabajo',
    'por un buen uso de la inteligencia artificial',
    'por los abuelos y ancianos',
    'por la vocación de los jóvenes',
    'por una conversión ecológica integral',
    'por las comunidades cristianas',
    'por la integración de los migrantes',
    'por la vocación cristiana de la familia',
  ],
};

// Del día en que se empezó el Rosario («AAAA-MM-DD»), aunque se termine pasada la medianoche. Sin la lista del año, una frase que vale siempre.
function intencionPapa(iso) {
  const [a, m] = iso.split('-').map(Number), que = (INTENCIONES_PAPA[a] || [])[m - 1];
  return que ? `En ${MESES[m - 1]}, el Papa nos invita a rezar ${que}.` : 'Rezamos por las intenciones que el Papa confía a la Iglesia.';
}
