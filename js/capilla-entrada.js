/* La entrada de La capilla, un lugar donde descansar (diseño del 19 dic 2026, probado con la familia).
   Acoge antes de pedir nada: la lámpara del Santísimo, siempre encendida, y una frase del día.
   Después, lo que hay (velas de hoy, avisos, quien te tiene presente) y lo que puedes hacer:
   dejar lo que traes, acompañar a alguien o quedarte «Un rato por todos». Cada gesto termina
   con un cierre que tranquiliza. Usa capEl, api, capIr… de capilla.js y capilla-peticiones.js. */

/* ---------- frases del día (docs/frases-capilla.md, aprobadas por Juan el 19 dic) ---------- */
// ★ = solo si hoy hay velas (siempre verdad). La 16 queda fuera hasta que Juan la revise:
// «Alguna también es por ti» puede no ser cierto para quien no ha pedido nada.
const CAP_BIENVENIDAS = [
  'Deja aquí lo que te pesa. No tienes que llevarlo solo.',
  'Lo que traes, Dios ya lo conoce. Ponlo en sus manos.',
  'No hace falta tenerlo todo resuelto para entrar.',
  'Lo que te preocupa, cuéntaselo. Él escucha.',
  'Aquí puedes dejar el cansancio en la puerta.',
  'No tienes que buscar palabras bonitas. Basta con ser sincero.',
  'Lo que no sabes cómo resolver, déjalo en sus manos.',
  'Respira despacio. Aquí no hay prisa.',
  'Lo bueno también se comparte. ¿Qué agradeces hoy?',
  'Cada alegría que cuentas es una alegría de toda la familia.',
  'Mira el día con calma: seguro que hay algo que agradecer.',
  'Dar gracias también es rezar.',
  'Las pequeñas alegrías también cuentan.',
  'Lo que salió bien, cuéntaselo a Dios y a la familia.',
  'Aquí nadie reza solo. La familia está contigo.',
  'Lo que pides aquí lo sostiene toda la familia.',
  'Rezas con los tuyos, aunque cada uno esté en su casa.',
  'Aquí cabe todo lo que traes, y también quien lo trae.',
  'Nadie está de más en esta capilla.',
  '★Hoy ya hay velas encendidas en la capilla.',
  'Pasa y descansa. Él está aquí.',
  'Un momento de silencio basta. Él hace el resto.',
  'Vengas como vengas, Él te espera.',
  'Quédate un rato. No hace falta decir nada.',
  'Él sabe lo que necesitas antes de que lo pidas.',
  'Descansa en Él. Esto no depende solo de ti.',
  'Aquí puedes estar sin hacer nada más que estar.',
  'Él te mira con cariño, también hoy.',
  'Lo que hoy no pudiste, Él lo sostiene.',
];
// Despedida: citas bíblicas cotejadas por Juan con la Biblia de la CEE el 21 dic 2026 (dos corregidas:
// Filipenses 4, 4 y Lucas 7, 50). Solo salen las que tienen cotejada: true; una cita nueva entra sin cotejar.
const CAP_DESPEDIDAS = [
  ['La paz os dejo, mi paz os doy.', 'Juan 14, 27'], ['Descargad en él todo vuestro agobio, porque él cuida de vosotros.', '1 Pedro 5, 7'],
  ['Alegraos siempre en el Señor; os lo repito, alegraos.', 'Filipenses 4, 4'], ['El Señor te bendiga y te guarde.', 'Números 6, 24'],
  ['Venid a mí todos los que estáis cansados y agobiados, y yo os aliviaré.', 'Mateo 11, 28'], ['Donde dos o tres están reunidos en mi nombre, allí estoy yo en medio de ellos.', 'Mateo 18, 20'],
  ['Este es el día que hizo el Señor: sea nuestra alegría y nuestro gozo.', 'Salmo 118 (117), 24'], ['El Señor es mi pastor, nada me falta.', 'Salmo 23 (22), 1'],
  ['Yo estoy con vosotros todos los días, hasta el final de los tiempos.', 'Mateo 28, 20'], ['No temas, que yo estoy contigo.', 'Isaías 41, 10'],
  ['Encomienda al Señor tu camino, confía en él, y él actuará.', 'Salmo 37 (36), 5'], ['Que no tiemble vuestro corazón ni se acobarde.', 'Juan 14, 27'],
  ['Dad gracias en toda ocasión.', '1 Tesalonicenses 5, 18'], ['El Señor está cerca.', 'Filipenses 4, 5'],
  ['Sé de quién me he fiado.', '2 Timoteo 1, 12'], ['Mi alma descansa solo en Dios.', 'Salmo 62 (61), 2'],
  ['Te basta mi gracia.', '2 Corintios 12, 9'], ['Dios es amor.', '1 Juan 4, 8'],
  ['Pedid y se os dará; buscad y hallaréis; llamad y se os abrirá.', 'Mateo 7, 7'], ['Proclama mi alma la grandeza del Señor.', 'Lucas 1, 46'],
  ['Aunque camine por cañadas oscuras, nada temo, porque tú vas conmigo.', 'Salmo 23 (22), 4'], ['Alegraos con los que están alegres; llorad con los que lloran.', 'Romanos 12, 15'],
  ['Llevad los unos las cargas de los otros.', 'Gálatas 6, 2'], ['Dad gracias al Señor porque es bueno, porque es eterna su misericordia.', 'Salmo 136 (135), 1'],
  ['Yo soy la luz del mundo.', 'Juan 8, 12'], ['Hágase en mí según tu palabra.', 'Lucas 1, 38'],
  ['En paz me acuesto y en seguida me duermo, porque tú solo, Señor, me haces vivir tranquilo.', 'Salmo 4, 9'], ['Mirad cómo crecen los lirios del campo.', 'Mateo 6, 28'],
  ['Os he dicho esto para que mi alegría esté en vosotros.', 'Juan 15, 11'], ['Tu fe te ha salvado, vete en paz.', 'Lucas 7, 50'],
].map(([texto, cita]) => ({ texto, cita, cotejada: true }));

// Número de día (en Madrid) para elegir la frase: cambia cada día y no se repite la del día anterior.
function capDiaDelAno() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return Math.floor(Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5);
}
// La frase de hoy; si es ★ y no hay velas (o aún no se sabe), otra lejana: ni la de ayer ni la de mañana.
function capFraseDelDia(hayVelas) {
  const n = CAP_BIENVENIDAS.length, i = capDiaDelAno() % n;
  const f = CAP_BIENVENIDAS[i];
  return f.startsWith('★') ? (hayVelas ? f.slice(1) : CAP_BIENVENIDAS[(i + Math.floor(n / 2)) % n]) : f;
}
function capDespedidaDelDia() {
  const ok = CAP_DESPEDIDAS.filter(d => d.cotejada);
  return ok.length ? ok[capDiaDelAno() % ok.length] : null;
}

/* ---------- la lámpara y el fondo (adorno: el lector de pantalla no los lee) ---------- */
function capLampara() {
  const l = capEl('div', { clase: 'cap-lampara', 'aria-hidden': 'true' });
  l.innerHTML = '<div class="aura"></div><div class="charco"></div><div class="vaso"><div class="culo"></div><div class="cera"><div class="llama"></div></div>'
    + '<div class="cristal"></div><div class="luz-dentro brillo"></div><div class="reflejo"></div><div class="borde"></div></div>';
  return l;
}
const capFondo = () => capEl('div', { clase: 'cap-fondo', 'aria-hidden': 'true' }, capEl('div', { clase: 'cap-foto' }));
function capSello() {
  const s = capEl('div', { clase: 'cap-sello', 'aria-hidden': 'true' }); s.innerHTML = CAP_ICONO + '<span>La capilla</span>';
  return s;
}

/* ---------- la entrada ---------- */
// Un botón de la tarjeta «Deja aquí lo que traes», igual que los de «Orar»: el icono arriba y el nombre debajo.
function capTile(icono, texto, alPulsar, id) {
  return capEl('button', { type: 'button', clase: 'cap-tile', ...(id ? { id } : {}), on: alPulsar },
    capEl('span', { clase: 'cap-tile-i', 'aria-hidden': 'true', texto: icono }), capEl('span', { clase: 'cap-tile-x', texto }));
}

// «Rezar juntos» lleva un número una sola vez: cuando te toca tu misterio, el primer día de una novena o si te invitan a un Rosario (capContarJuntos).
// Solo si es verdad, y sin red no se dice nada.
function capNumeroJuntos(b) {
  return capContarJuntos().then(j => { const { rosarios, novenas, invitaciones } = j, ints = j.intenciones.length;
    const n = rosarios + novenas + invitaciones + ints;
    if (!n || !b.isConnected || b.querySelector('.cap-tile-n')) return;
    b.append(capEl('span', { clase: 'cap-tile-n', 'aria-hidden': 'true', texto: n > 9 ? '9+' : String(n) }));
    const partes = [];
    if (rosarios) partes.push(rosarios === 1 ? 'hay un misterio para ti en el Rosario de la familia' : `hay ${rosarios} misterios para ti en el Rosario de la familia`);
    if (novenas) partes.push(novenas === 1 ? 'hoy empieza una novena' : `hoy empiezan ${novenas} novenas`);
    if (invitaciones) partes.push(invitaciones === 1 ? 'te invitan a un Rosario' : `te invitan a ${invitaciones} Rosarios`);
    if (ints) partes.push(ints === 1 ? 'ha llegado una intención nueva' : 'han llegado intenciones nuevas');
    b.setAttribute('aria-label', `Rezar juntos, ${partes.join(', ').replace(/, ([^,]*)$/, ' y $1')}`);
  }).then(() => capJuntos);
}

/* ---------- «Hay algo nuevo» (T153, Juan eligió esta opción de A157 el 2 ene 2027) ----------
   Bajo la frase del día, solo si hay algo nuevo, un botón que abre la hoja «Lo nuevo»; cada línea lleva a su sitio.
   Cambia lo del 25 de diciembre: este botón es lo único que va por encima de «Deja aquí lo que traes».
   Las líneas suman lo mismo que el número de la barra (peticiones, gracias, «te tiene presente» y «Rezar juntos»).
   Dice qué ha pasado, sin cifras ni «novedades» (Juan, 2 ene, revisión de Sesento y Tormento). No se abre sola, ni desde un aviso:
   primero la lámpara, y la hoja solo si se pide (Juan, 2 ene; cambia lo dicho en A157). */
function capLineasNuevo(d, j) {
  const n = d.numeros, l = [];
  if (d.presentes && d.presentes.nombres.length) {
    const quien = capNombres(d.presentes), varios = d.presentes.nombres.length + (d.presentes.mas || 0) > 1;
    const titulo = `${quien} ${varios ? 'te tienen' : 'te tiene'} presente`;
    l.push(['❤️', titulo, () => { capAvisosVistos('/api/capilla/vista', d.presentes_hasta ? { hasta: d.presentes_hasta } : {}); capIr('presente', { titulo, varios }); }]);
  }
  if (n.peticiones.mias) l.push(['🙏', 'La familia reza por lo que pediste', () => capIr('peticiones', { pest: 'pide', filtro: 'mias' })]);
  if (n.peticiones.familia) l.push(['🙏', 'La familia pide oración', () => capIr('peticiones', { pest: 'pide', filtro: 'familia' })]);
  if (n.gracias.mias) l.push(['🙌', 'La familia se alegra contigo', () => capIr('peticiones', { pest: 'gracias', filtro: 'mias' })]);
  if (n.gracias.familia) l.push(['🙌', 'La familia da gracias', () => capIr('peticiones', { pest: 'gracias', filtro: 'familia' })]);
  const juntos = () => capIr('juntos');
  if (j.rosarios) l.push(['📿', j.rosarios === 1 ? 'La familia reza el Rosario: hay un misterio para ti' : `La familia reza el Rosario: hay ${j.rosarios} misterios para ti`, juntos]);
  if (j.novenas) l.push(['📿', j.novenas === 1 ? 'Hoy empieza una novena' : `Hoy empiezan ${j.novenas} novenas`, juntos]);
  if (j.invitaciones) l.push(['📿', j.invitaciones === 1 ? 'Te invitan a un Rosario' : `Te invitan a ${j.invitaciones} Rosarios`, juntos]);
  // Una intención recién llegada (T154): dónde, nunca qué ni quién. Si es en uno solo, lleva allí.
  const ints = j.intenciones || [];
  if (ints.length === 1) l.push(['🌹', `Una intención nueva en ${intDonde(ints[0])}`, ints[0].ir]);
  else if (ints.length) l.push(['🌹', 'Intenciones nuevas en Rezar juntos', juntos]);
  return l;
}
async function capAbrirNuevo(lineas) {
  const d = $('#capNuevo'); if (!d || d.open) return;
  const lista = $('#capNuevoLista'); let elegida = null;
  lista.replaceChildren(...lineas.map(([ico, texto, ir]) => capEl('button', { type: 'button', clase: 'cap-nuevo-linea', on: () => { elegida = ir; d.close(); } },
    capEl('span', { clase: 'cap-nuevo-ico', 'aria-hidden': 'true', texto: ico }), capEl('span', { clase: 'cap-nuevo-txt', texto }),
    capEl('span', { 'aria-hidden': 'true', clase: 'adm-flecha', texto: '›' }))));
  await new Promise(ok => { d.addEventListener('close', ok, { once: true }); d.showModal(); lista.scrollTop = 0; $('#capNuevoT').focus(); });
  if (!elegida) { const b = $('#capNuevoBtn'); if (b) b.focus({ preventScroll: true }); return; }
  await capSinHoja();   // la hoja quita su paso del historial antes de ir: «atrás» desde allí vuelve a la entrada
  elegida();
}

CAP_PANTALLAS.portada = () => {
  const puerta = (estado, ico, titulo, sub) => {
    // El lector de pantalla lee lo mismo que se ve: «Peticiones, 3 novedades. Lo que pide la familia y lo tuyo» (el número suelto, no).
    const numero = capEl('span', { clase: 'num-nov', hidden: '', 'aria-hidden': 'true' }), visto = capEl('span', { texto: titulo }), dicho = capEl('span', { clase: 'sr' });
    const b = capEl('button', { type: 'button', clase: 'cap-puerta', on: () => capIr('peticiones', { pest: estado }) },
      capEl('span', { clase: 'cap-puerta-ico', 'aria-hidden': 'true', texto: ico }),
      capEl('span', { clase: 'cap-puerta-txt' }, capEl('b', {}, visto, dicho), capEl('span', { clase: 'cap-puerta-sub', texto: sub })),
      numero, capEl('span', { 'aria-hidden': 'true', clase: 'adm-flecha', texto: '›' }));
    b.poner = n => {
      numero.hidden = !n; numero.textContent = n > 9 ? '9+' : String(n || '');
      dicho.textContent = n ? `${titulo}, ${capNovedadesTxt(n)}.` : ''; if (n) visto.setAttribute('aria-hidden', 'true'); else visto.removeAttribute('aria-hidden');
    };
    return b;
  };
  const juntos = capTile('📿', 'Rezar juntos', () => capIr('juntos'), 'capJuntos');
  const juntosCuenta = capNumeroJuntos(juntos);
  // El hueco de «Hay algo nuevo» está reservado desde el principio, para que nada se mueva al llegar los datos.
  const nuevo = capEl('div', { clase: 'cap-nuevo-hueco' });
  const pPide = puerta('pide', '🙏', 'Peticiones', 'Lo que pide la familia y lo tuyo');
  const pGracias = puerta('gracias', '🙌', 'Gracias', 'Lo que agradece la familia');
  // «Te tengo presente» (Juan, 27 dic; A45): decirle a alguien que está en tu oración, sin contar el motivo. No lleva número.
  const pPresente = capEl('button', { type: 'button', clase: 'cap-puerta', on: () => capIr('presente-a') },
    capEl('span', { clase: 'cap-puerta-ico', 'aria-hidden': 'true', texto: '❤️' }),
    capEl('span', { clase: 'cap-puerta-txt' }, capEl('b', { texto: 'Te tengo presente' }), capEl('span', { clase: 'cap-puerta-sub', texto: 'Dile a alguien que está en tu oración' })),
    capEl('span', { 'aria-hidden': 'true', clase: 'adm-flecha', texto: '›' }));
  const puertas = capEl('nav', { clase: 'cap-puertas', 'aria-label': 'La capilla' }, pPide, pGracias, pPresente);
  const frase = capEl('p', { clase: 'cap-frase-dia', texto: capFraseDelDia(false) });
  // Huecos para lo que llega del servidor. «Deja aquí lo que traes» va siempre primero (Juan, 25 dic): nada sube por encima, tampoco con novedades.
  const medio = capEl('div', { clase: 'cap-medio' }), abajo = capEl('div', { clase: 'cap-abajo' }, puertas);
  const despedida = capDespedidaDelDia();
  // Quien sale a medias de «Un rato por todos» no se va sin una palabra. Se escribe un momento después, para que el lector de pantalla la diga.
  const ratoAMedias = capNav.ratoAMedias ? capEstado('', 'cap-estado cap-rato-amedias') : null;
  if (ratoAMedias) { capNav.ratoAMedias = false; requestAnimationFrame(() => { ratoAMedias.textContent = 'Lo que has rezado ya está en manos de Dios.'; }); }
  const nodos = [
    capFondo(), capSello(),
    capEl('header', { clase: 'cap-umbral' },
      capLampara(),
      capEl('p', { clase: 'cap-presencia', texto: 'Dios está contigo, también aquí.' }),
      capEl('h1', { id: 'capT', clase: 'sr', texto: 'La capilla', tabindex: '-1' }),
      frase, nuevo),
    ratoAMedias,
    cap.aviso ? capEstado(cap.aviso, cap.avisoBien ? 'cap-estado' : 'cap-estado cap-error') : null,
    // Como «Orar» en Hoy (Juan, 23 dic): una línea pequeña, una pregunta y tres botones iguales.
    capEl('section', { clase: 'cap-traes', 'aria-labelledby': 'capTraesT' },
      capEl('h2', { clase: 'cap-traes-k', id: 'capTraesT', texto: 'Deja aquí lo que traes' }),
      capEl('p', { clase: 'cap-traes-t', texto: '¿Qué quieres poner en manos de Dios?' }),
      capEl('div', { clase: 'cap-tiles' },
        capTile('🙏', 'Pedir oración', () => capIr('pedir', { estado: 'pide' })),
        capTile('🙌', 'Dar gracias', () => capIr('pedir', { estado: 'gracias' })),
        juntos),
      ...solasConCuenta()),
    medio,
    abajo,
    despedida ? capEl('p', { clase: 'cap-despedida' }, `«${despedida.texto}»`, capEl('span', { clase: 'cap-desp-cita', texto: despedida.cita })) : null,
    // Se usa poco: enlaces discretos, no otra puerta que compita con rezar.
    capEl('div', { clase: 'cap-enlaces' },
      capEl('button', { type: 'button', clase: 'btn link cap-mis-grupos', id: 'capMisGrupos', texto: 'Mis grupos ›', 'aria-label': 'Mis grupos', on: () => capIr('grupos') }),
      typeof abrirAvisos === 'function' ? capEl('button', { type: 'button', clase: 'btn link cap-mis-grupos', id: 'capAvisos', texto: 'Avisos ›', 'aria-label': 'Avisos', on: abrirAvisos }) : null),
    typeof avisosOfertaPortada === 'function' ? avisosOfertaPortada() : null,   // capilla-avisos.js, una vez
  ];
  // Lo del servidor es un añadido: sin red o con error, la entrada sigue sirviendo tal cual.
  const pintadaEn = performance.now();
  // Sin red o con error del servidor: la entrada sigue sirviendo, con un aviso tranquilo (y «Reintentar» si hay red).
  const sinDatos = conRed => {
    if (!frase.isConnected) return;
    if (performance.now() - pintadaEn < CAP_SIN_SALTO_MS) nuevo.classList.add('vacio');   // si ya se ve, el hueco se queda: nada salta
    medio.replaceChildren(capEl('div', { clase: 'cap-sin-datos' }, capEstado(conRed ? CAP_TXT.sinServidor : 'Sin conexión. Lo verás al volver a tener red.'),
      conRed ? capBoton('Reintentar', () => pintarCapilla(), false) : null));
  };
  api('/api/capilla').then(r => {
    if (!frase.isConnected) return;   // ya se ha salido de la entrada
    if (r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return; }
    if (r.estado !== 200 || !r.datos || !r.datos.numeros) { sinDatos(true); return; }
    const d = r.datos; cap.rato = d.rato || 0;   // el rato lo usa también «A solas con Él» al terminar (a-solas.js)
    const t = capTotales(d.numeros), pronto = performance.now() - pintadaEn < CAP_SIN_SALTO_MS;
    pPide.poner(t.peticiones); pGracias.poner(t.gracias);
    juntosCuenta.then(j => {
      if (!nuevo.isConnected) return;
      const lineas = capLineasNuevo(d, j);
      if (!lineas.length) { if (performance.now() - pintadaEn < CAP_SIN_SALTO_MS) nuevo.classList.add('vacio'); return; }   // si ya se ve la pantalla, el hueco se queda: nada salta
      nuevo.replaceChildren(capEl('button', { type: 'button', clase: 'cap-nuevo-btn', id: 'capNuevoBtn', 'aria-haspopup': 'dialog', on: () => capAbrirNuevo(capLineasNuevo(d, capJuntos)) },
        capEl('span', { clase: 'cap-nuevo-punto', 'aria-hidden': 'true' }), 'Hay algo nuevo', capEl('span', { 'aria-hidden': 'true', texto: ' ›' })));
    });
    if (pronto && d.velas_hoy > 0) frase.textContent = capFraseDelDia(true);   // solo si no se ha leído ya otra
    if (d.velas_hoy > 0) medio.append(capEl('p', { clase: 'cap-velas-hoy' }, capEl('span', { 'aria-hidden': 'true', texto: '🕯️ ' }),
      `Hoy la familia ha encendido ${capPlural(d.velas_hoy, 'vela', 'velas')}.`));
    if (d.presentes && d.presentes.nombres.length) {
      const quien = capNombres(d.presentes), varios = d.presentes.nombres.length + (d.presentes.mas || 0) > 1;
      const titulo = `${quien} ${varios ? 'te tienen' : 'te tiene'} presente`;
      const abrazo = capEl('button', { type: 'button', clase: 'cap-abrazo', on: () => { visto(); capIr('presente', { titulo, varios }); } },
        capEl('span', { clase: 'cap-abrazo-ico', 'aria-hidden': 'true', texto: '❤️' }),
        capEl('span', {}, capEl('b', { texto: titulo }), ' en su oración.'));
      // Visto aquí, deja de estar en «Lo nuevo»; si ya no queda nada, el botón se va (el hueco se queda: nada salta).
      const visto = capAlVerse(abrazo, () => {
        capAvisosVistos('/api/capilla/vista', d.presentes_hasta ? { hasta: d.presentes_hasta } : {});
        d.presentes = null; if (!capLineasNuevo(d, capJuntos).length) nuevo.replaceChildren();
      });
      medio.append(abrazo);
    }
    if (d.pregunta) medio.append(capPregunta(d.pregunta, { entrada: true }));   // capilla-reposo.js
    if (d.acompanar) medio.append(capAcompanar(d.acompanar));
    if (d.rato > 0) medio.append(capEl('section', { clase: 'cap-rato-inv', 'aria-labelledby': 'capRatoT' },
      capEl('h2', { clase: 'cap-h2', id: 'capRatoT', texto: 'Un rato por todos' }),
      capEl('p', { clase: 'cap-opc-sub', texto: 'Reza un momento por cada intención, de una en una.' }),
      capBoton('Un rato por todos', () => capIr('rato'), false, 'capRato')));
    capNumero(t.barra);   // con los «te tiene presente», hasta que se vean
  }).catch(() => sinDatos(false));
  return nodos;
};

// Hace algo una sola vez, cuando el elemento sale de verdad en la pantalla, por encima de la barra de abajo (A98).
// Devuelve cómo darlo por visto antes (al tocarlo). En un móvil muy antiguo, que no sabe mirarlo, se da por visto ya.
function capAlVerse(el, hacer) {
  let hecho = false, io = null;
  const ya = () => { if (hecho) return; hecho = true; if (io) io.disconnect(); hacer(); };
  if (!('IntersectionObserver' in window)) { ya(); return ya; }
  const barra = $('#bar');   // la barra entera, con la franja de abajo del iPhone
  io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting && e.intersectionRatio >= .7)) ya(); },
    { threshold: .7, rootMargin: `0px 0px -${barra ? Math.ceil(barra.getBoundingClientRect().height) : 0}px 0px` });
  io.observe(el);
  return ya;
}

/* ---------- «Acompaña ahora»: rezar por alguien con un solo gesto ---------- */
function capAcompanar(a) {
  const quien = a.autor || 'alguien de la familia';
  const aviso = capEl('p', { clase: 'cap-msg', role: 'status' });   // la entrada no tiene #capMsg: el aviso va aquí
  const leer = a.otra === 'novedad';   // primero, leer lo que cuenta; la otra vela, después
  const ver = () => capIr('detalle', { id: a.id });
  const b = capBoton(a.otra ? 'Encender otra vela' : 'Encender una vela', async () => {
    if (b.getAttribute('aria-disabled') === 'true') return;
    b.setAttribute('aria-disabled', 'true');
    let r = null;
    try { r = await api(`/api/peticiones/${a.id}/vela`, { metodo: 'POST', cuerpo: {} }); } catch {}
    b.removeAttribute('aria-disabled');
    if (r && r.estado === 200) {
      contar('capilla-vela');
      const otras = Math.max(0, (r.datos.velas || 1) - 1), por = a.autor ? `por lo que pide ${a.autor}` : 'por esta petición';
      capCierre('vela', otras ? `Junto a la de ${capPlural(otras, 'persona más', 'personas más')}, ${por}.` : a.otra ? `Has encendido otra ${por}.` : `Es la primera vela ${por}.`);
      return;
    }
    if (r && r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return; }   // en la entrada no hay nada escrito que guardar
    if (r && (r.estado === 404 || r.estado === 400)) {   // retirada o ya en «Gracias»: reintentar no serviría
      b.remove(); aviso.classList.remove('cap-error'); aviso.textContent = 'Esta petición ya no está entre las peticiones.'; return;
    }
    aviso.textContent = 'No se ha podido encender la vela. Inténtalo de nuevo.'; aviso.classList.add('cap-error');
  }, !leer, 'capAcompanarVela');
  return capEl('section', { clase: 'cap-acompana', 'aria-labelledby': 'capAcompanaT' },
    capEl('h2', { clase: 'cap-h2', id: 'capAcompanaT', texto: 'Acompaña ahora' }),
    capEl('p', { clase: 'cap-quien' }, capEl('strong', { texto: `Por lo que pide ${quien}` })),
    capEl('p', { clase: 'cap-texto', texto: a.texto }),
    a.otra ? capEl('p', { clase: 'cap-otra', texto: capPorqueOtra(a) }) : null,
    capEl('div', { clase: 'cap-tarjeta-btns' }, leer ? capBoton('Leer lo que cuenta', ver, true) : null, b, leer ? null : capEl('button', { type: 'button', clase: 'btn link', texto: 'Ver la petición', on: ver })), aviso);
}

/* ---------- cierres: cada gesto termina con calma ---------- */
const CAP_CIERRES = {
  pedir: ['Ya no lo llevas solo', ''],   // el texto dice a quién se ha confiado (capEnviar, en capilla-compartir.js)
  gracias: ['Gracias a Dios', 'Tu alegría ya es la de toda la familia.'],
  contar: ['Gracias por contarlo', 'Quienes te acompañan ya saben cómo va.'],
  vela: ['Tu vela está encendida', ''],
  todas: ['Tu vela está encendida', 'Por todas las intenciones de la familia.'],
  sigue: ['Seguimos rezando contigo', 'Tu petición sigue en La capilla. No la llevas a solas.'],
  presente: ['Lo sabrá', 'En La capilla verá que está en tu oración. El motivo queda entre Dios y tú.'],
  vuelve: ['Volvemos a rezar contigo', 'Tu petición está otra vez en La capilla. No la llevas a solas.'],
};
// Vuelve a la entrada quitando del historial lo que hubiera encima.
function capAPortada() {
  if (capNav.n > 0) { history.go(-capNav.n); return; }
  // El cierre estaba en el sitio de la entrada: se deja la entrada en el historial, para que «atrás» no lo repita.
  capNav.pantalla = 'portada'; capNav.datos = {}; capNav.foco = true;
  try { history.replaceState({ capilla: 1, pantalla: 'portada', datos: {}, n: 0 }, ''); } catch {}
  pintarCapilla(); scrollTo(0, 0);
}
// El cierre ocupa el sitio de la pantalla actual: «atrás» no vuelve a un formulario ya enviado.
function capCierre(tipo, texto, extra = {}) {
  capNav.pantalla = 'cierre'; capNav.datos = { tipo, texto, ...extra }; capNav.foco = true;
  try { history.replaceState({ capilla: 1, pantalla: 'cierre', datos: capNav.datos, n: capNav.n }, ''); } catch {}
  pintarCapilla(); scrollTo(0, 0);
}
CAP_PANTALLAS.cierre = d => {
  const [titulo, frase] = CAP_CIERRES[d.tipo] || CAP_CIERRES.gracias;
  const base = d.base ?? frase;   // d.base: otra frase (o ninguna) cuando la de siempre no sería verdad
  const pie = capEl('div', { clase: 'cap-cierre-pie' }, ...capPieCierre(d));
  return [capEl('div', { clase: 'cap-cierre' },   // se lee una vez: el foco va a su título
    capLampara(),
    capEl('h1', { id: 'capT', tabindex: '-1', texto: d.titulo || titulo }),
    base ? capEl('p', { texto: base }) : null,
    d.texto ? capEl('p', { clase: 'cap-cierre-extra', texto: d.texto }) : null,
    d.tipo === 'pedir' && d.ofrecerAvisos && typeof avisosOfertaPeticion === 'function' ? avisosOfertaPeticion() : null,
    pie)];
};
// Después de pedir: «Un rato por todos» solo si hay intenciones de otros (d.rato), para no prometer lo que no hay.
function capPieCierre(d) {
  if (d.tipo === 'pedir' && d.rato > 0) return [capEl('p', { texto: '¿Te quedas un momento? Reza tú también por lo que pide la familia.' }),
    capBoton('Un rato por todos', () => capIr('rato'), true, 'capRato'),
    capEl('button', { type: 'button', clase: 'btn link', id: 'capVolverCapilla', texto: 'Volver a la capilla', on: capAPortada })];
  return [capBoton('Volver a la capilla', capAPortada, true, 'capVolverCapilla')];
}
// El cierre sale enseguida; cuando se sabe si hay intenciones de otros, se añade la invitación (si sigue en pantalla).
function capCierreRato(n) {
  const pie = $('.cap-cierre-pie');
  if (!n || !pie || !cap.abierta || capNav.pantalla !== 'cierre' || capNav.datos.tipo !== 'pedir') return;
  capNav.datos = { ...capNav.datos, rato: n };
  try { history.replaceState({ ...history.state, datos: capNav.datos }, ''); } catch {}
  pie.replaceChildren(...capPieCierre(capNav.datos));
}

/* ---------- «Un rato por todos»: intenciones de una en una, con principio y fin ----------
   Empieza y termina con la señal de la cruz. No hay cuenta atrás y nada avanza solo: el ritmo lo pone quien reza. */
const CAP_CRUZ = 'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.';
function capRatoAlEmpezar(otros, mias) {
  if (!otros) return 'Vamos a poner lo tuyo en manos de Dios.';
  const por = `Vamos a rezar por ${capPlural(otros, 'intención', 'intenciones')} de la familia`;
  return mias ? `${por}, y al final por ${mias === 1 ? 'la tuya' : 'las tuyas'}.` : `${por}. Lo que tú traes también cabe aquí.`;
}
function capRatoAlTerminar(otros, mias) {
  if (!otros) return 'Por lo que has puesto en manos de Dios';
  if (mias) return 'Por todas estas intenciones de la familia';
  return `${otros === 1 ? 'Por esta intención' : 'Por todas estas intenciones'}, y por lo que tú traes`;
}
CAP_PANTALLAS.rato = () => {
  const hueco = capEl('div', { clase: 'cap-rato', 'aria-busy': 'true' }, capLampara(), capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  let pintadoEn = 0;
  capNav.ratoEmpezado = false;
  const sinPrisa = f => () => { if (performance.now() - pintadoEn > 400) f(); };   // un doble toque no salta una intención
  const titulo = (texto, clase = 'cap-rato-quien') => capEl('h2', { id: 'capRatoP', tabindex: '-1', clase, texto });
  const nota = texto => capEl('p', { clase: 'cap-rato-nota', texto });
  // El texto va en medio y los botones abajo; si no cabe, van detrás del texto, para que nadie pase sin leerlo entero.
  // Mientras el último botón no se ve, una flecha abajo dice que el texto sigue: con la letra grande podría parecer que acaba ahí.
  let mirando = null;
  const escena = (textos, ...botones) => {
    const sigue = capEl('span', { clase: 'cap-rato-sigue', 'aria-hidden': 'true', hidden: '', texto: '↓',
      on: () => scrollBy({ top: innerHeight * .55, behavior: menosMovimiento() ? 'auto' : 'smooth' }) });
    hueco.replaceChildren(capLampara(), capEl('div', { clase: 'cap-rato-medio' }, ...textos), capEl('div', { clase: 'cap-rato-pie' }, ...botones), sigue);
    if (mirando) mirando.disconnect();
    if ('IntersectionObserver' in window) {
      mirando = new IntersectionObserver(es => { sigue.hidden = es.at(-1).intersectionRatio >= .6; }, { threshold: .6 });
      mirando.observe(botones.at(-1));
    }
    pintadoEn = performance.now(); scrollTo(0, 0);
    requestAnimationFrame(() => { const t = $('#capRatoP'); if (t) t.focus({ preventScroll: true }); });
  };
  const empezar = lista => {
    const mias = lista.filter(x => x.mia).length;
    capRezar(hueco);
    escena([titulo(CAP_CRUZ, 'cap-rato-texto'), nota(capRatoAlEmpezar(lista.length - mias, mias)), nota('Puedes parar cuando quieras.')],
      capBoton('Empezar', sinPrisa(() => { capNav.ratoEmpezado = true; pintar(lista, 0); }), true, 'capRatoEmpezar'));
  };
  const pintar = (lista, paso) => {
    if (paso === lista.length) { terminar(lista); return; }
    const it = lista[paso], otros = lista.filter(x => !x.mia).length;
    escena([capEl('p', { clase: 'cap-rato-paso', texto: it.mia ? 'Lo tuyo' : `${paso + 1} de ${otros}` }),
      titulo(it.mia ? 'Lo pones en manos de Dios' : `Por lo que pide ${it.autor || 'alguien de la familia'}`),
      capEl('p', { clase: 'cap-rato-texto', texto: it.texto }),
      nota(it.mia ? 'Déjalo aquí un momento. No lo llevas solo.' : 'Reza un momento en silencio.')],
      capBoton('Amén · Siguiente', sinPrisa(() => pintar(lista, paso + 1)), true, 'capAmen'));
  };
  const terminar = lista => {
    // Solo se ofrece la vela que aún no está encendida (x.vela): una por petición (Juan, 2 ene 2027).
    const otros = lista.filter(x => !x.mia), faltan = otros.filter(x => !x.vela), ids = faltan.map(x => x.id);
    const una = ids.length === 1, otra = una && faltan[0].otra;   // otra: mi vela sigue, y quien pidió cuenta cómo va o pide seguir
    const ya = otra ? otros.length : otros.length - ids.length;   // las que ya tienen mi vela
    const aviso = capEl('p', { clase: 'cap-msg cap-error', role: 'status' });
    const vela = capBoton(otra ? 'Encender otra vela' : una ? 'Encender una vela' : ya ? 'Encender una vela por las demás' : 'Encender una vela por todas', async () => {
      if (vela.getAttribute('aria-disabled') === 'true') return;
      vela.setAttribute('aria-disabled', 'true'); aviso.textContent = '';
      let r = null;
      try { r = await api('/api/rato/velas', { metodo: 'POST', cuerpo: { ids } }); } catch {}
      vela.removeAttribute('aria-disabled');
      if (!vela.isConnected) return;   // se ha salido mientras se encendía: no se cambia la pantalla en la que esté
      if (r && r.estado === 200) { if (r.datos.encendidas) contar('capilla-vela'); capNav.ratoEmpezado = false; capCierre('todas', '', { base: ya ? `Junto a ${ya === 1 ? 'la que ya tenías' : 'las que ya tenías'}, por ${otros.length === 1 ? 'la intención que has rezado' : 'todas las intenciones que has rezado'}.` : una ? 'Por la intención que has rezado.' : 'Por todas las intenciones que has rezado.' }); return; }
      if (r && r.estado === 401) { capSesionCaducada('Para encender la vela, tienes que volver a entrar.'); return; }
      aviso.textContent = 'No se ha podido encender. Inténtalo de nuevo.';   // junto al botón, no arriba
      scrollTo(0, document.documentElement.scrollHeight);   // el aviso empuja el Amén: que se vean los dos
    }, false, 'capVelaTodas');
    // La vela va antes del Amén, para que lo último sea el Amén (Juan, 30 dic 2026, A114)
    escena([capEl('p', { clase: 'cap-rato-paso', texto: 'Para terminar' }), titulo(capRatoAlTerminar(otros.length, lista.length - otros.length)),
      capEl('p', { clase: 'cap-rato-oracion', texto: ORACIONES.padrenuestro }), capEl('p', { clase: 'cap-rato-texto', texto: CAP_CRUZ })],
      ...(ya ? [capEl('p', { clase: 'cap-rato-nota cap-rato-ya', texto: ids.length && !otra ? `Tu vela ya está encendida por ${ya === 1 ? 'una' : ya} de estas intenciones.` : ya === 1 ? 'Tu vela sigue encendida.' : 'Tus velas siguen encendidas.' })] : []),
      ...(otra ? [nota(`${capPorqueOtra(faltan[0])}.`)] : []),
      ...(ids.length ? [nota(otra ? `Si enciendes otra vela, ${faltan[0].autor ? 'verá' : 'quien lo pidió verá'} tu nombre y sabrá que le acompañas.` : una ? (ya ? `Si enciendes una vela por lo que pide ${faltan[0].autor || 'alguien de la familia'}, verá tu nombre y sabrá que le acompañas.` : 'Si enciendes una vela, quien lo pidió verá tu nombre y sabrá que le acompañas.')
        : 'Si enciendes una vela, quienes lo pidieron verán tu nombre y sabrán que los acompañas.'), vela, aviso] : []),
      capBoton('Amén · Volver a la capilla', sinPrisa(() => { capNav.ratoEmpezado = false; capAPortada(); }), true, 'capAmenFin'));
  };
  const cargar = async () => {
    const r = await capTraer('/api/rato', hueco, cargar);
    if (!r || !hueco.isConnected) return;
    hueco.removeAttribute('aria-busy');
    if (!r.intenciones.length) { hueco.replaceChildren(capLampara(), capEl('p', { clase: 'cap-vacio', texto: 'Ahora no hay intenciones que rezar. Puedes quedarte en silencio un momento.' }), capBoton('Volver a la capilla', capAPortada, false)); return; }
    empezar(r.intenciones);
  };
  cargar();
  return [capSubCab('Un rato por todos'), capMsg(), hueco];
};

/* ---------- «Llama de La capilla: Se mueve / Quieta» (en «Más»): la para del todo (WCAG 2.2.2) ---------- */
function capAplicarLlamaQuieta(si) {
  document.documentElement.classList.toggle('llama-quieta', si);
  document.querySelectorAll('[data-llama]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.llama === 'quieta') === si)));
}
capAplicarLlamaQuieta(capLeer('pl-llama-quieta') === '1');
document.querySelectorAll('[data-llama]').forEach(b => b.addEventListener('click', () => {
  const si = b.dataset.llama === 'quieta'; capGuardar('pl-llama-quieta', si ? '1' : null); capAplicarLlamaQuieta(si);
}));
