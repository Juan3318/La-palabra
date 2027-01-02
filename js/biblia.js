/* biblia.js — Consultar la Biblia: enlaces al texto oficial en la web de la Conferencia Episcopal.
   La app no copia ningún texto (su aviso legal no lo permite): solo lleva a la página del libro.
   Diseño: docs/superpowers/specs/2026-12-28-biblia-design.md
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const BIBLIA_URL = 'https://www.conferenciaepiscopal.es/biblia/';
// Cada libro: [dirección en su web, nombre, abreviatura de la liturgia, palabra que lo distingue en «Lectura del…»]
const BIBLIA = [
  ['Los cuatro Evangelios', [['', [
    ['mateo', 'Mateo', 'mt', 'mateo'], ['marcos', 'Marcos', 'mc', 'marcos'], ['lucas', 'Lucas', 'lc', 'lucas'], ['juan', 'Juan', 'jn', 'juan']]]]],
  ['Hechos, cartas y Apocalipsis', [['', [
    ['hechos-de-los-apostoles', 'Hechos de los Apóstoles', 'hch', 'hechos'], ['romanos', 'Romanos', 'rom', 'romanos'],
    ['1-corintios', '1 Corintios', '1 cor', '1 corintios'], ['2-corintios', '2 Corintios', '2 cor', '2 corintios'],
    ['galatas', 'Gálatas', 'gal', 'galatas'], ['efesios', 'Efesios', 'ef', 'efesios'], ['filipenses', 'Filipenses', 'flp', 'filipenses'], ['colosenses', 'Colosenses', 'col', 'colosenses'],
    ['1-tesalonicenses', '1 Tesalonicenses', '1 tes', '1 tesalonicenses'], ['2-tesalonicenses', '2 Tesalonicenses', '2 tes', '2 tesalonicenses'],
    ['1-timoteo', '1 Timoteo', '1 tim', '1 timoteo'], ['2-timoteo', '2 Timoteo', '2 tim', '2 timoteo'], ['tito', 'Tito', 'tit', 'tito'], ['filemon', 'Filemón', 'flm', 'filemon'],
    ['hebreos', 'Hebreos', 'heb', 'hebreos'], ['santiago', 'Santiago', 'sant', 'santiago'], ['1-pedro', '1 Pedro', '1 pe', '1 pedro'], ['2-pedro', '2 Pedro', '2 pe', '2 pedro'],
    ['juan-cartas-1-3', 'Cartas de Juan', '1 jn', '1 juan'], ['judas', 'Judas', 'jds', 'judas'], ['apocalipsis', 'Apocalipsis', 'ap', 'apocalipsis']]]]],
  ['Antiguo Testamento', [
    ['La Ley', [['genesis', 'Génesis', 'gen', 'genesis'], ['exodo', 'Éxodo', 'ex', 'exodo'], ['levitico', 'Levítico', 'lev', 'levitico'], ['numeros', 'Números', 'num', 'numeros'], ['deuteronomio', 'Deuteronomio', 'dt', 'deuteronomio']]],
    ['La historia', [['josue', 'Josué', 'jos', 'josue'], ['jueces', 'Jueces', 'jue', 'jueces'], ['rut', 'Rut', 'rut', 'rut'], ['1-samuel', '1 Samuel', '1 sam', '1 samuel'], ['2-samuel', '2 Samuel', '2 sam', '2 samuel'],
      ['1-reyes', '1 Reyes', '1 re', '1 reyes'], ['2-reyes', '2 Reyes', '2 re', '2 reyes'], ['1-cronicas', '1 Crónicas', '1 cron', '1 cronicas'], ['2-cronicas', '2 Crónicas', '2 cron', '2 cronicas'],
      ['esdras', 'Esdras', 'esd', 'esdras'], ['nehemias', 'Nehemías', 'neh', 'nehemias'], ['tobias', 'Tobías', 'tob', 'tobias'], ['judit', 'Judit', 'jdt', 'judit'], ['ester', 'Ester', 'est', 'ester'],
      ['1-macabeos', '1 Macabeos', '1 mac', '1 macabeos'], ['2-macabeos', '2 Macabeos', '2 mac', '2 macabeos']]],
    ['Salmos y sabiduría', [['job', 'Job', 'job', 'job'], ['salmos', 'Salmos', 'sal', 'salmo'], ['proverbios', 'Proverbios', 'prov', 'proverbios'], ['eclesiastes', 'Eclesiastés', 'ecl', 'eclesiastes'],
      ['cantar-de-los-cantares', 'Cantar de los Cantares', 'cant', 'cantar'], ['sabiduria', 'Sabiduría', 'sab', 'sabiduria'], ['eclesiastico', 'Eclesiástico', 'eclo', 'eclesiastico']]],
    ['Los profetas', [['isaias', 'Isaías', 'is', 'isaias'], ['jeremias', 'Jeremías', 'jer', 'jeremias'], ['lamentaciones', 'Lamentaciones', 'lam', 'lamentaciones'], ['baruc', 'Baruc', 'bar', 'baruc'],
      ['ezequiel', 'Ezequiel', 'ez', 'ezequiel'], ['daniel', 'Daniel', 'dan', 'daniel'], ['oseas', 'Oseas', 'os', 'oseas'], ['joel', 'Joel', 'jl', 'joel'], ['amos', 'Amós', 'am', 'amos'], ['abdias', 'Abdías', 'abd', 'abdias'],
      ['jonas', 'Jonás', 'jon', 'jonas'], ['miqueas', 'Miqueas', 'miq', 'miqueas'], ['nahun', 'Nahún', 'nah', 'nahun'], ['habacuc', 'Habacuc', 'hab', 'habacuc'], ['sofonias', 'Sofonías', 'sof', 'sofonias'],
      ['ageo', 'Ageo', 'ag', 'ageo'], ['zacarias', 'Zacarías', 'zac', 'zacarias'], ['malaquias', 'Malaquías', 'mal', 'malaquias']]]]],
];
const LIBROS = BIBLIA.flatMap(([, partes]) => partes.flatMap(([, libros]) => libros));

/* La misa numera los salmos como la Biblia latina; la Biblia de la CEE, como la hebrea: el 22 de la
   misa es allí el «23 (22)», y así se llama su marca en la página. Sin esto se abriría otro salmo. */
function marcaSalmo(n, parte) {
  if (n <= 9 || n >= 148) return `cap${n}`;
  if (n === 113) return parte === 'b' ? 'cap115 (113b)' : 'cap114 (113a)';
  if (n === 114 || n === 115) return 'cap116 (114-115)';
  if (n === 146 || n === 147) return 'cap147 (146-147)';
  return `cap${n + 1} (${n})`;
}
const paginaBiblia = (libro, marca) => `${BIBLIA_URL}${libro}/${marca ? '#' + encodeURIComponent(marca) : ''}`;

/* De la cita de una lectura («Lectura del libro de Isaías 11, 1-10», «Sal 22, 1b-3a») a su capítulo.
   Si no se reconoce, null: mejor sin botón que llevar a un sitio equivocado. */
function bibliaDeCita(cita) {
  const t = String(cita || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/^aleluya\s*/, '').replace(/^cf\.?\s*/, '').replace(/\s+/g, ' ').trim();
  const corta = /^((?:[123] )?[a-z]+)\.? (\d+)/.exec(t);
  let libro = null, cap = 0, orden = 0;
  if (corta) {
    const abr = corta[1]; cap = Number(corta[2]);
    if (abr === '2 jn' || abr === '3 jn') { orden = 2; libro = LIBROS.find(l => l[2] === '1 jn'); }
    else libro = LIBROS.find(l => l[2] === abr || l[3] === abr);
  } else {
    const larga = /^(.*?) (\d+)/.exec(t); if (!larga) return null;
    const txt = larga[1]; cap = Number(larga[2]);
    const m = /\b(primera?|segund[oa]|tercera?)\b/.exec(txt); orden = m ? (m[1][0] === 'p' ? 1 : m[1][0] === 's' ? 2 : 3) : 0;
    const es = p => new RegExp(`\\b${p}\\b`).test(txt);
    if (/\bcarta\b/.test(txt) && es('juan')) libro = LIBROS.find(l => l[2] === '1 jn');
    else libro = LIBROS.find(l => { const [, n, p] = /^(?:(\d) )?(.+)$/.exec(l[3]); return n ? Number(n) === orden && es(p) : l[2] !== '1 jn' && es(p); });
    if (libro && libro[2] !== '1 jn') orden = 0;
  }
  if (!libro) return null;
  // Con un solo capítulo, la cita da el versículo; y en 2 y 3 Juan las marcas se repiten: se abre la página.
  const sinMarca = orden > 1 || ['judas', 'filemon', 'abdias'].includes(libro[0]);
  const marca = libro[0] === 'salmos' ? marcaSalmo(cap, (/ \d+ ?([ab])\b/.exec(t) || [])[1]) : sinMarca ? '' : `cap${cap}`;
  return paginaBiblia(libro[0], marca);
}

// Se abre fuera, en su página: la app se queda donde estaba.
function enlaceBiblia(url, clase, ...dentro) {
  const a = elx('a', clase); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.append(...dentro);
  a.addEventListener('click', e => {
    if (navigator.onLine !== false) return;
    e.preventDefault(); msg('Para abrir la Biblia hace falta internet.', true);
  });
  return a;
}
function botonBiblia(cita) {
  const url = bibliaDeCita(cita); if (!url) return null;
  const a = enlaceBiblia(url, 'rcompartir rbiblia', 'Leer más en la Biblia ›');
  a.setAttribute('aria-label', 'Leer más en la Biblia. Se abre la página de la Conferencia Episcopal'); return a;
}

function pintarBiblia() {
  const box = $('#bibliaListas'); if (box.childNodes.length) return;
  const fila = (slug, nombre, sub) => {
    const s = elx('span'); s.append(elx('b', null, nombre)); if (sub) s.append(elx('small', null, sub));
    const f = elx('span', null, '›'); f.setAttribute('aria-hidden', 'true');
    return enlaceBiblia(paginaBiblia(slug), 'fila-guard', s, f);
  };
  const c1 = elx('div', 'aj-caja biblia-caja');
  c1.append(fila('marcos', 'Marcos', 'El Evangelio más corto'), fila('lucas', 'Lucas', 'El hijo pródigo, el buen samaritano'), fila('salmos', 'Salmos', 'Para rezar con cualquier ánimo'));
  const c2 = elx('div', 'aj-caja biblia-caja');
  BIBLIA.forEach(([titulo, partes]) => {
    const d = elx('details', 'biblia-grupo'), s = elx('summary', 'fila-guard'), f = elx('span', null, '›'); f.setAttribute('aria-hidden', 'true');
    s.append(elx('b', null, titulo), f); d.append(s);
    partes.forEach(([parte, libros]) => {
      if (parte) d.append(elx('h4', 'biblia-parte', parte));
      const ul = elx('ul', 'biblia-libros');
      libros.forEach(([slug, nombre]) => { const li = elx('li'); li.append(enlaceBiblia(paginaBiblia(slug), null, nombre)); ul.append(li); });
      d.append(ul);
    });
    c2.append(d);
  });
  box.append(elx('h3', 'aj-sec', 'Para empezar'), c1, elx('h3', 'aj-sec', 'Todos los libros'), c2);
}
$('#verBiblia').addEventListener('click', () => { pintarBiblia(); abrirPantallaMas($('#biblia')); });
$('#bibliaX').addEventListener('click', () => $('#biblia').close());
