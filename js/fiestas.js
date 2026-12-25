/* fiestas.js — Las grandes fiestas del año, en una única lista. La consultan la portada (pantalla.js),
   el Rosario (rosario.js y, a través de él, La capilla) y el santoral (santoral.js).
   Para añadir una fiesta basta con una línea aquí. Se carga después de camino.js, que calcula la Pascua. */
'use strict';

/* Cada fiesta:
   - dia: fecha fija «MM-DD»; o pascua: días desde el Domingo de Pascua (la octava, de 1 a 7).
   - nombre: el título de la portada.   - hoy: cómo se dice en la frase del Rosario.
   - misterios: los que se proponen ese día.   - felicitacion (opcional): solo Navidad y Pascua.
   - santoral: cómo reconocer la fiesta si el santoral del mes ya la trae, para no repetirla.
   - soloMisterios: ni la portada ni el santoral cambian, solo el Rosario. */
const FIESTAS = [
  { id: 'madre-de-dios', dia: '01-01', nombre: 'Santa María, Madre de Dios', hoy: 'Hoy es Santa María, Madre de Dios', misterios: 'gozosos', santoral: /madre de dios/i },
  { id: 'epifania', dia: '01-06', nombre: 'Epifanía del Señor', hoy: 'Hoy es la Epifanía del Señor', misterios: 'gozosos', santoral: /epifan[ií]a/i },
  { id: 'viernes-santo', pascua: [-2, -2], nombre: 'Viernes Santo', hoy: 'Hoy es Viernes Santo', misterios: 'dolorosos', santoral: /viernes santo|pasi[oó]n del señor/i },
  { id: 'resurreccion', pascua: [0, 0], nombre: 'Domingo de Resurrección', hoy: 'Hoy es Domingo de Resurrección', misterios: 'gloriosos', felicitacion: 'Feliz Pascua', santoral: /resurrecci[oó]n/i },
  { id: 'octava-pascua', pascua: [1, 7], nombre: 'Octava de Pascua', hoy: 'Estamos en la octava de Pascua', misterios: 'gloriosos', soloMisterios: true },
  { id: 'ascension', pascua: [42, 42], nombre: 'Ascensión del Señor', hoy: 'Hoy es la Ascensión del Señor', misterios: 'gloriosos', santoral: /ascensi[oó]n/i },
  { id: 'pentecostes', pascua: [49, 49], nombre: 'Pentecostés', hoy: 'Hoy es Pentecostés', misterios: 'gloriosos', santoral: /pentecost[eé]s/i },
  { id: 'asuncion', dia: '08-15', nombre: 'Asunción de la Virgen María', hoy: 'Hoy es la Asunción de la Virgen María', misterios: 'gloriosos', santoral: /asunci[oó]n/i },
  { id: 'inmaculada', dia: '12-08', nombre: 'Inmaculada Concepción', hoy: 'Hoy es la Inmaculada', misterios: 'gozosos', santoral: /inmaculada/i },
  { id: 'navidad', dia: '12-25', nombre: 'Natividad del Señor', hoy: 'Hoy es Navidad', misterios: 'gozosos', felicitacion: 'Feliz Navidad', santoral: /natividad del señor/i },
];

// La fiesta de una fecha (AAAA-MM-DD), contando los días de la octava; null si no hay
function fiestaDe(iso) {
  const d = parseISO(iso), n = cmDias(pascuaDe(d.getFullYear()), d);
  return FIESTAS.find(f => f.dia ? f.dia === iso.slice(5) : n >= f.pascua[0] && n <= f.pascua[1]) || null;
}
// La fiesta que cambia la portada y el santoral: todas menos los días de la octava
function granFiesta(iso) { const f = fiestaDe(iso); return f && !f.soloMisterios ? f : null; }
