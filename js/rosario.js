/* Santo Rosario: misterios del día, cuentas que se pasan tocando la pantalla
   y, si quieres, cada misterio ofrecido por lo que llevas en el corazón.
   Usa la misma pantalla de oración que «Orar» (js/orar.js). */

// Qué misterios tocan cada día de la semana (domingo = 0), como propone san Juan Pablo II
const MISTERIOS_DIA = ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'];
const DIAS_MISTERIOS = { gozosos: 'lunes y sábados', luminosos: 'jueves', dolorosos: 'martes y viernes', gloriosos: 'miércoles y domingos' };
const ORDINAL = ['Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto'];

// Cada misterio: título, frase literal del Evangelio, cita y una línea breve para contemplar
const MISTERIOS = {
  gozosos: [
    ['La Anunciación del ángel a María', 'He aquí la esclava del Señor; hágase en mí según tu palabra.', 'Lucas 1, 38', 'María dice sí sin saberlo todo. Pide un corazón disponible como el suyo.'],
    ['La Visitación de María a su prima Isabel', '¡Bendita tú entre las mujeres, y bendito el fruto de tu vientre!', 'Lucas 1, 42', 'María se pone en camino para ayudar. Piensa en quién te necesita hoy.'],
    ['El Nacimiento del Hijo de Dios en Belén', 'Hoy, en la ciudad de David, os ha nacido un Salvador, el Mesías, el Señor.', 'Lucas 2, 11', 'Dios se hace pequeño y pobre. Míralo en el pesebre y déjate querer.'],
    ['La Presentación de Jesús en el Templo', 'Mis ojos han visto a tu Salvador.', 'Lucas 2, 30', 'Simeón esperó toda su vida. Pide paciencia y esperanza en lo que aguardas.'],
    ['El Niño Jesús perdido y hallado en el Templo', '¿No sabíais que yo debía estar en las cosas de mi Padre?', 'Lucas 2, 49', 'María y José lo buscan con angustia. Pide buscar a Dios también cuando no lo encuentras.'],
  ],
  luminosos: [
    ['El Bautismo de Jesús en el Jordán', 'Tú eres mi Hijo amado, en ti me complazco.', 'Marcos 1, 11', 'También a ti te dice el Padre que eres su hijo amado. Escúchalo.'],
    ['Las bodas de Caná', 'Haced lo que él os diga.', 'Juan 2, 5', 'María se da cuenta de lo que falta. Pídele que te enseñe a fijarte en los demás.'],
    ['El anuncio del Reino de Dios', 'Convertíos y creed en el Evangelio.', 'Marcos 1, 15', 'Jesús invita a empezar de nuevo. Pide un corazón que se deje cambiar.'],
    ['La Transfiguración del Señor', 'Este es mi Hijo, el amado, en quien me complazco. Escuchadlo.', 'Mateo 17, 5', 'Los discípulos ven a Jesús lleno de luz. Pide saber escucharlo en tu día a día.'],
    ['La institución de la Eucaristía', 'Tomad, comed: esto es mi cuerpo.', 'Mateo 26, 26', 'Jesús se queda con nosotros para siempre. Da gracias por la misa y por quien la celebra.'],
  ],
  dolorosos: [
    ['La oración de Jesús en el huerto', 'No se haga mi voluntad, sino la tuya.', 'Lucas 22, 42', 'Jesús también tuvo miedo y rezó. Ponle delante lo que hoy te cuesta aceptar.'],
    ['La flagelación de Jesús', 'Entonces Pilato tomó a Jesús y lo mandó azotar.', 'Juan 19, 1', 'Jesús sufre en silencio. Reza por los que sufren violencia o están enfermos.'],
    ['La coronación de espinas', 'Los soldados trenzaron una corona de espinas, se la pusieron en la cabeza.', 'Juan 19, 2', 'Se burlan de Él y no responde con rencor. Pide un corazón manso.'],
    ['Jesús con la cruz a cuestas camino del Calvario', 'Cargando él mismo con la cruz, salió al sitio llamado de la Calavera.', 'Juan 19, 17', 'Jesús carga con lo que pesa. Ofrécele tu cruz de hoy y ayuda a otro con la suya.'],
    ['La crucifixión y muerte de Jesús', 'Padre, a tus manos encomiendo mi espíritu.', 'Lucas 23, 46', 'Jesús se fía del Padre hasta el final. Pon en sus manos a quienes ya no están.'],
  ],
  gloriosos: [
    ['La Resurrección del Señor', 'No está aquí: ha resucitado.', 'Mateo 28, 6', 'La muerte no tiene la última palabra. Deja que esa alegría llegue a lo que te preocupa.'],
    ['La Ascensión del Señor al cielo', 'Yo estoy con vosotros todos los días, hasta el final de los tiempos.', 'Mateo 28, 20', 'Jesús no se va del todo: se queda contigo. Recuérdalo hoy.'],
    ['La venida del Espíritu Santo', 'Se llenaron todos de Espíritu Santo.', 'Hechos 2, 4', 'El Espíritu da valor a los que tenían miedo. Pídele fuerza para lo que tienes delante.'],
    ['La Asunción de María al cielo', 'Desde ahora me felicitarán todas las generaciones.', 'Lucas 1, 48', 'María nos espera en el cielo. Pídele que cuide de tu familia.'],
    ['La Coronación de María como Reina del cielo y de la tierra', 'Una gran señal apareció en el cielo: una mujer vestida del sol.', 'Apocalipsis 12, 1', 'María es Madre y Reina. Ponte en sus manos con confianza.'],
  ],
};

const SENAL_CRUZ = 'En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.';
const ORACIONES = {
  padrenuestro: 'Padre nuestro, que estás en el cielo, santificado sea tu nombre; venga a nosotros tu reino; hágase tu voluntad en la tierra como en el cielo. Danos hoy nuestro pan de cada día; perdona nuestras ofensas, como también nosotros perdonamos a los que nos ofenden; no nos dejes caer en la tentación, y líbranos del mal. Amén.',
  avemaria: 'Dios te salve, María, llena eres de gracia, el Señor es contigo. Bendita tú eres entre todas las mujeres, y bendito es el fruto de tu vientre, Jesús. Santa María, Madre de Dios, ruega por nosotros, pecadores, ahora y en la hora de nuestra muerte. Amén.',
  gloria: 'Gloria al Padre, y al Hijo, y al Espíritu Santo. Como era en el principio, ahora y siempre, por los siglos de los siglos. Amén.',
  jaculatoria: 'María, Madre de gracia, Madre de piedad, amor y misericordia, defiéndenos de nuestros enemigos y ampáranos ahora y en la hora de nuestra muerte. Amén.',
  fatima: 'Oh Jesús mío, perdona nuestros pecados, líbranos del fuego del infierno, lleva al cielo a todas las almas, especialmente a las más necesitadas de tu Divina Misericordia. Amén.',
  salve: 'Dios te salve, Reina y Madre de misericordia, vida, dulzura y esperanza nuestra; Dios te salve. A ti llamamos los desterrados hijos de Eva; a ti suspiramos, gimiendo y llorando, en este valle de lágrimas. Ea, pues, Señora, abogada nuestra, vuelve a nosotros esos tus ojos misericordiosos; y, después de este destierro, muéstranos a Jesús, fruto bendito de tu vientre. ¡Oh clementísima, oh piadosa, oh dulce Virgen María! Ruega por nosotros, santa Madre de Dios, para que seamos dignos de alcanzar las promesas de nuestro Señor Jesucristo. Amén.',
};

// Letanías lauretanas (con las invocaciones añadidas en 2020) y una propia: «Madre de Emaús»,
// junto a «Madre de la esperanza», porque en Emaús Jesús acompaña a quienes la habían perdido
const LETANIAS = [
  { r: null, l: [['Señor, ten piedad.', 'Señor, ten piedad.'], ['Cristo, ten piedad.', 'Cristo, ten piedad.'], ['Señor, ten piedad.', 'Señor, ten piedad.'],
    ['Cristo, óyenos.', 'Cristo, óyenos.'], ['Cristo, escúchanos.', 'Cristo, escúchanos.']] },
  { r: 'ten misericordia de nosotros', l: ['Dios, Padre celestial', 'Dios, Hijo, Redentor del mundo', 'Dios, Espíritu Santo', 'Santísima Trinidad, un solo Dios'] },
  { r: 'ruega por nosotros', l: ['Santa María', 'Santa Madre de Dios', 'Santa Virgen de las vírgenes',
    'Madre de Cristo', 'Madre de la Iglesia', 'Madre de la misericordia', 'Madre de la divina gracia', 'Madre de la esperanza', 'Madre de Emaús',
    'Madre purísima', 'Madre castísima', 'Madre siempre virgen', 'Madre inmaculada', 'Madre amable', 'Madre admirable',
    'Madre del buen consejo', 'Madre del Creador', 'Madre del Salvador',
    'Virgen prudentísima', 'Virgen digna de veneración', 'Virgen digna de alabanza', 'Virgen poderosa', 'Virgen clemente', 'Virgen fiel',
    'Espejo de justicia', 'Trono de la sabiduría', 'Causa de nuestra alegría', 'Vaso espiritual', 'Vaso digno de honor', 'Vaso de insigne devoción',
    'Rosa mística', 'Torre de David', 'Torre de marfil', 'Casa de oro', 'Arca de la alianza', 'Puerta del cielo', 'Estrella de la mañana',
    'Salud de los enfermos', 'Refugio de los pecadores', 'Consuelo de los migrantes', 'Consuelo de los afligidos', 'Auxilio de los cristianos',
    'Reina de los ángeles', 'Reina de los patriarcas', 'Reina de los profetas', 'Reina de los apóstoles', 'Reina de los mártires',
    'Reina de los confesores', 'Reina de las vírgenes', 'Reina de todos los santos', 'Reina concebida sin pecado original',
    'Reina asunta a los cielos', 'Reina del santísimo Rosario', 'Reina de la familia', 'Reina de la paz'] },
  { r: null, l: [['Cordero de Dios, que quitas el pecado del mundo,', 'perdónanos, Señor.'], ['Cordero de Dios, que quitas el pecado del mundo,', 'escúchanos, Señor.'],
    ['Cordero de Dios, que quitas el pecado del mundo,', 'ten misericordia de nosotros.'],
    ['Ruega por nosotros, santa Madre de Dios.', 'Para que seamos dignos de alcanzar las promesas de nuestro Señor Jesucristo.']] },
];
const ORACION_LETANIAS = 'Te rogamos, Señor, que nosotros, tus siervos, gocemos de perpetua salud de alma y cuerpo; y, por la gloriosa intercesión de la bienaventurada siempre Virgen María, seamos libres de las tristezas presentes y gocemos de las alegrías eternas. Por Jesucristo, nuestro Señor. Amén.';

// Cuentas de un misterio: 0 = Padrenuestro, 1–10 = Avemarías, 11 = Gloria
const CUENTA_NOMBRE = n => n === 0 ? 'Padrenuestro' : n === 11 ? 'Gloria' : `Avemaría ${n} de 10`;
const CUENTA_TEXTO = n => n === 0 ? ORACIONES.padrenuestro : n === 11 ? ORACIONES.gloria + '\n\n' + ORACIONES.jaculatoria + '\n\n' + ORACIONES.fatima : ORACIONES.avemaria;

const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// En las grandes fiestas (fiestas.js) mandan los suyos; el resto de los días, los del día de la semana
const misteriosDe = iso => { const f = fiestaDe(iso); return f ? f.misterios : MISTERIOS_DIA[parseISO(iso).getDay()]; };
const misteriosDeHoy = () => misteriosDe(todayISO());
const CONTEMPLAN = { gozosos: 'la encarnación y la infancia de Jesús', dolorosos: 'la Pasión del Señor', gloriosos: 'la gloria de Jesús y de María' };
// Por qué se proponen estos misterios: por la fiesta o, un día normal, por el día de la semana
function porQueMisterios(iso, tipo) {
  const f = fiestaDe(iso);
  if (!f) return `Se rezan los ${DIAS_MISTERIOS[tipo]}. Si prefieres otros, elígelos:`;
  if (tipo !== f.misterios) return `${f.hoy} y se proponen los misterios ${f.misterios}. Has elegido los ${tipo}.`;
  return `${f.hoy}: se proponen los misterios ${tipo}, que contemplan ${CONTEMPLAN[tipo]}. Si prefieres otros, elígelos:`;
}
const rosariosRezados = () => guardado('pl-rosario', {});

// Por quién se ofrece cada misterio: lo que llevas en el corazón y las personas de «Rezo por», repartidos
/* Ofrecimiento: por todas las intenciones, por algunas o «por los que rezamos». Cada misterio lleva las suyas,
   sin repetir; el que se queda sin ninguna lleva su petición fija (intenciones.js) */
const modoOfrece = () => { const m = guardado('pl-rosario-ofrece', 'todas'); return ['todas', 'algunas', 'nos'].includes(m) ? m : 'todas'; };
const elegidasRosario = () => { const e = guardado('pl-rosario-elegidas', []); return Array.isArray(e) ? e : []; };
const guardadoReparto = () => { const r = guardado('pl-rosario-reparto', {}); return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; };
function ofrecimientos() {
  const items = itemsRosario(modoOfrece(), elegidasRosario()), texto = Object.fromEntries(items.map(i => [i.clave, i.frase || i.texto]));
  return repartoRosario(items, guardadoReparto()).map(cs => cs.map(c => texto[c]));
}

/* Fila de la portada, dentro del bloque «Orar» */
function filaRosario() {
  const tipo = misteriosDeHoy(), hecho = rosariosRezados()[todayISO()];
  const b = elx('button', 'orar-rosario');
  const tx = elx('span'), sm = elx('small', null, hecho ? 'Rezado hoy · gracias' : `Misterios ${tipo} `); if (!hecho) sm.append(elx('span', null, '20 min'));
  tx.append(elx('b', null, 'Santo Rosario'), sm);
  const ic = elx('span', 'orar-rosario-i'); ic.innerHTML = '<svg viewBox="0 0 32 34" aria-hidden="true" fill="currentColor"><circle cx="11.5" cy="19.8" r="1.7"/><circle cx="8.2" cy="16.5" r="1.7"/><circle cx="7.0" cy="12.0" r="1.7"/><circle cx="8.2" cy="7.5" r="1.7"/><circle cx="11.5" cy="4.2" r="1.7"/><circle cx="16.0" cy="3.0" r="1.7"/><circle cx="20.5" cy="4.2" r="1.7"/><circle cx="23.8" cy="7.5" r="1.7"/><circle cx="25.0" cy="12.0" r="1.7"/><circle cx="23.8" cy="16.5" r="1.7"/><circle cx="20.5" cy="19.8" r="1.7"/><circle cx="16" cy="21" r="1.4"/><rect x="15.2" y="23" width="1.6" height="9" rx=".8"/><rect x="12.5" y="25.6" width="7" height="1.6" rx=".8"/></svg>';
  b.append(ic, tx, elx('span', 'orar-rosario-flecha', '›'));
  b.firstChild.setAttribute('aria-hidden', 'true'); b.lastChild.setAttribute('aria-hidden', 'true');
  b.addEventListener('click', () => abrirRosario());
  return b;
}

// El final: letanías y Salve en el orden que se elija; se propone primero lo elegido la última vez
const PASOS_ROSARIO = ['r-inicio', 'r-m0', 'r-m1', 'r-m2', 'r-m3', 'r-m4'];
const NOMBRE_FINAL = { salve: 'Salve', letanias: 'Letanías' };
const finalElegido = () => guardado('pl-rosario-final', 'letanias') === 'salve' ? 'salve' : 'letanias';
const ponerConclusion = cual => { orar.pasos = [...PASOS_ROSARIO, 'r-' + cual]; };
// El Rosario cuenta como rezado al terminar el quinto misterio o al pasar a la conclusión; allí se recuerda la elección
function marcarRezado() {
  const R = orar.rosario; if (R.rezado) return;
  R.rezado = true; dejarAMedias(R.hora ? 'hora' : 'rosario'); if (R.hora) dejarAMedias('horaHecha', { id: R.hora.id }); contar('rosario-terminado'); const r = rosariosRezados(); r[orar.iso] = true; guardar('pl-rosario', r);
  if (famElegido()) enviarFamilia();   // RU-10: la vela llega al terminar, nunca al empezar
}
function entrarConclusion(cual) {
  if (orar.i === PASOS_ROSARIO.length) guardar('pl-rosario-final', cual);
  marcarRezado();
}

async function abrirRosario(tipo = misteriosDeHoy()) {
  // RU-10: «como» (yo | null), lo que se ofrece por la familia (empieza siempre en «solo por lo mío») y lo que llegó.
  Object.assign(orar, { min: 20, noche: false, novena: null, rosario: { tipo, cuenta: [0, 0, 0, 0, 0], como: null, famModo: 'nada', famSel: new Set(), famVer: null, fam: null, famRes: undefined },
    iso: todayISO(), i: 0, t0: Date.now(), diaTemas: todayISO() });
  ponerConclusion(finalElegido());
  const m = rosarioAMedias(), empezar = () => { dejarAMedias('rosario'); contar('rosario'); orar.t0 = Date.now(); paso(0); };
  abrirCapa();
  try { history.pushState({ orar: 1 }, ''); } catch {}
  pedirLuz();
  clearInterval(orar.tick); orar.tick = setInterval(vela, 1000);
  if (!m) { empezar(); return; }
  preguntaSeguir('Aquí sigue tu Rosario.', `Lo dejaste en el ${ORDINAL[m.m].toLowerCase()} misterio.`, () => {
    const R = orar.rosario;
    Object.assign(R, { tipo: m.tipo, cuenta: m.cuenta, como: m.como === 'yo' ? 'yo' : null });
    if (R.como && ['elegir', 'todas'].includes(m.famModo)) {
      // Lo elegido de la familia vuelve sin sus textos (no se guardan en el móvil); si hay red, se traen otra vez
      R.famModo = m.famModo; R.fam = (Array.isArray(m.fam) ? m.fam : []).filter(x => x && x.id).map(x => ({ id: x.id, estado: x.estado }));
      R.famSel = new Set(R.fam.map(x => x.id)); R.famSinTexto = true;
      api('/api/peticiones?filtro=familia').then(r => {
        if (r.estado !== 200 || !Array.isArray(r.datos) || R.rezado) return;
        R.fam = r.datos.filter(x => !x.mia); R.famSinTexto = false;
        const e = $('#ovC .rs-fam-ofr'); if (e && orar.rosario === R) { e.textContent = textoFamilia(); e.hidden = !e.textContent; }
      }).catch(() => {});
    }
    orar.t0 = reanudarVela(m.seg); paso(1 + m.m);
  }, empezar);
}
// Lo guardado al dejar el Rosario, si tiene sentido: el misterio y las cuentas de cada uno
function rosarioAMedias() {
  const x = aMedias('rosario');
  return x && MISTERIOS[x.tipo] && Number.isInteger(x.m) && x.m >= 0 && x.m <= 4 && Array.isArray(x.cuenta) && x.cuenta.length === 5
    && x.cuenta.every(n => Number.isInteger(n) && n >= 0 && n <= 12) ? x : null;
}
function dejarRosario(m) {
  const R = orar.rosario;
  if (R.hora) { horaDejar(m); return; }   // capilla-hora.js
  if (R.rezado || (!m && !R.cuenta[0])) { dejarAMedias('rosario'); return; }
  dejarAMedias('rosario', { tipo: R.tipo, m, cuenta: R.cuenta, como: R.como, seg: segundosRezados(), famModo: R.famModo,
    fam: R.famModo === 'elegir' ? famElegidas().map(x => ({ id: x.id, estado: x.estado })) : [] });
}

// La oración escrita, plegada: quien se la sabe no la necesita; un niño, sí
function oracionPlegable(c, titulo, texto) {
  const d = elx('details', 'rs-texto'); d.open = guardado('pl-rosario-texto', false);
  d.append(elx('summary', null, titulo));
  texto.split('\n\n').forEach(p => d.append(elx('p', null, p)));
  d.addEventListener('toggle', () => guardar('pl-rosario-texto', d.open));
  c.append(d); return d;
}

function rosarioComienzo(t) {
  const ini = t('div', 'rs-ini');
  [['En el nombre del Padre, y del Hijo, y del Espíritu Santo. Amén.', 'Se hace la señal de la cruz'],
   ['Abre, Señor, mis labios.', 'Y mi boca proclamará tu alabanza.'],
   ['Dios mío, ven en mi auxilio.', 'Señor, date prisa en socorrerme.']].forEach(([v, r]) => {
    const p_ = elx('p'); p_.append(elx('span', null, v), elx('small', null, r)); ini.append(p_);
  });
}

// Al cambiar de pantalla, el botón nuevo puede caer justo donde se ha tocado: durante un momento no responde, para que un
// toque doble en «Terminar» no se salte la despedida.
const esperarToque = b => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 600); };
// El botón de abajo, siempre a la vista
function botonFijo(sig, texto, alTocar) {
  sig.textContent = texto; sig.hidden = false; orar.alSeguir = alTocar;
  esperarToque(sig);
}

/* Lo llama paso() de orar.js para los pasos del Rosario. Con R.hora, el Rosario a una hora (capilla-hora.js) */
function pasoRosario(p, c, sig, alt) {
  const R = orar.rosario, t = (tag, cls, txt) => { const e = elx(tag, cls, txt); c.append(e); return e; };
  if (p === 'r-inicio' && R.hora) {
    horaInicio(t, sig);
  } else if (p === 'r-inicio' && !R.como && rosarioEnCapilla()) {
    preguntaComo(t, sig);
  } else if (p === 'r-inicio') {
    $('#ovPaso').textContent = 'Santo Rosario';
    t('h2', 'ov-preg', `Misterios ${R.tipo}`);
    t('p', 'ov-mute izq', porQueMisterios(orar.iso, R.tipo)).id = 'rsPorque';
    const box = t('div', 'ov-chips rs-tipos'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Misterios');
    Object.keys(MISTERIOS).forEach(k => {
      const b = elx('button', null, k[0].toUpperCase() + k.slice(1)); b.setAttribute('aria-pressed', k === R.tipo);
      b.addEventListener('click', () => { R.tipo = k; paso(0); });
      box.append(b);
    });
    if (todasParaRosario().length) ofrecidoPor(t('div', 'ov-tema rs-ofrece'));
    if (R.como === 'yo') familiaRosario(t('div', 'ov-tema rs-fam'));
    rosarioComienzo(t);
    t('p', 'ov-mute izq peq', 'Si rezáis en familia, uno dice la primera parte de cada oración y los demás responden.');
    sig.textContent = 'Empezar';
  } else if (p.startsWith('r-m')) {
    const m = Number(p.slice(3)), [tit, frase, cita, linea] = MISTERIOS[R.tipo][m];
    $('#ovPaso').textContent = `${ORDINAL[m]} misterio ${R.tipo.slice(0, -1)}`;
    if (R.hora) horaCon(t);
    t('h2', 'ov-preg rs-tit', tit);
    const ev = t('blockquote', 'rs-ev'); ev.append(elx('p', null, `«${frase}»`), elx('cite', null, cita));
    t('p', 'rs-linea', linea);
    const ofr = R.hora ? [] : ofrecimientos()[m];
    if (ofr.length) t('p', 'rs-ofr', 'Lo ofreces por ' + ofr.join(', '));
    const fo = textoFamilia(); if (fo) t('p', 'rs-ofr rs-fam-ofr', fo);
    if (R.hora) horaPorQuien(t, m);
    else if (!ofr.length && !fo) { const pe = t('div', 'rs-peticion');   // la petición fija, solo en el misterio que no lleva intención
      pe.append(elx('small', null, ROTULO_PETICION), elx('p', null, PETICIONES_ROSARIO[R.tipo][m])); }
    // Las cuentas: se tocan al terminar cada oración. Van fuera de lo que se desplaza, para no tener que buscarlas (A38)
    const zona = $('#rsZona'), z = (tag, cls) => { const e = elx(tag, cls); zona.append(e); return e; }; zona.hidden = false;
    const cuentas = z('div', 'rs-cuentas'); cuentas.setAttribute('aria-hidden', 'true');
    for (let k = 0; k <= 11; k++) cuentas.append(elx('i', k === 0 ? 'pn' : k === 11 ? 'gl' : ''));
    const btn = z('button', 'rs-tap'); btn.type = 'button';
    const nom = elx('b'), ayuda = elx('small', null, 'Toca al terminar la oración'); btn.append(nom, ' ', ayuda);   // sin aria-label: se oye lo mismo que se ve
    // En el quinto misterio terminado, «Deshacer» deja su sitio a la otra conclusión y pasa aquí
    const desh = t('button', 'link rs-deshacer', 'Deshacer'); desh.type = 'button'; desh.hidden = true;
    desh.addEventListener('click', () => { if (R.cuenta[m] > 0) { R.cuenta[m]--; pinta(); } });
    const txt = oracionPlegable(c, 'Ver la oración', '');
    const pinta = () => {
      const n = R.cuenta[m];
      [...cuentas.children].forEach((x, k) => x.className = (k === 0 ? 'pn ' : k === 11 ? 'gl ' : '') + (k < n ? 'ya' : k === n ? 'on' : ''));
      nom.textContent = n > 11 ? 'Misterio terminado' : CUENTA_NOMBRE(n);
      btn.disabled = n > 11;
      [...txt.querySelectorAll('p')].forEach(x => x.remove());
      if (n <= 11) CUENTA_TEXTO(n).split('\n\n').forEach(x => txt.append(elx('p', null, x)));
      txt.hidden = n > 11;
      const ult = m === 4 && n > 11, elegido = finalElegido(), otro = elegido === 'salve' ? 'letanias' : 'salve';
      if (m === 4) ponerConclusion(elegido);
      ayuda.textContent = n > 11 ? (m < 4 ? 'Pasa al siguiente misterio' : 'Termina con ' + (elegido === 'salve' ? 'la Salve' : 'las letanías')) : 'Toca al terminar la oración';
      sig.textContent = n > 11 ? (m < 4 ? 'Siguiente misterio' : NOMBRE_FINAL[elegido]) : 'Saltar';
      sig.classList.toggle('rs-saltar', n <= 11);
      desh.hidden = !ult;
      if (ult) marcarRezado();   // con la última cuenta del quinto misterio el Rosario ya está rezado
      if (ult) { alt.textContent = NOMBRE_FINAL[otro]; alt.onclick = () => { ponerConclusion(otro); paso(orar.i + 1); }; }
      else { alt.textContent = 'Deshacer'; alt.onclick = () => { if (R.cuenta[m] > 0) { R.cuenta[m]--; pinta(); } }; }
      $('#ovLive').textContent = n > 11 ? 'Misterio terminado' : CUENTA_NOMBRE(n);
      dejarRosario(m);
    };
    btn.addEventListener('click', () => { R.cuenta[m]++; try { navigator.vibrate?.(8); } catch {} pinta(); });
    alt.hidden = false;
    pinta();
  } else if (p === 'r-salve') {
    entrarConclusion('salve');
    $('#ovPaso').textContent = 'Salve';
    sig.classList.remove('rs-saltar');
    t('p', 'rs-salve', ORACIONES.salve);
    if (R.hora) t('p', 'ov-mute izq', SENAL_CRUZ);   // en el Rosario personal va en la despedida, para no decirla dos veces (T85)
    const bs = t('div', 'ov-btns'), faltan = !orar.pasos.includes('r-letanias');
    if (faltan) {
      const l = elx('button', 'ov-prim', 'Continuar con las letanías');
      l.addEventListener('click', () => { orar.pasos.push('r-letanias'); paso(orar.i + 1); }); bs.append(l);
    }
    // Si es la última oración, «Terminar» está siempre a la vista: antes había que bajar a buscarlo (T85). Con las letanías por
    // rezar se queda al final, junto a «Continuar con las letanías»: fijo, taparía que faltan (lo vio Sesento, 30 dic 2026).
    if (!R.hora && !faltan) { bs.remove(); botonFijo(sig, 'Terminar', terminarRosario); return; }
    const a = elx('button', faltan ? 'ov-sec' : 'ov-prim', 'Terminar'); a.addEventListener('click', terminarRosario); bs.append(a);
    sig.hidden = true;
  } else if (p === 'r-letanias') {
    entrarConclusion('letanias');
    contar('letanias');
    sig.classList.remove('rs-saltar');
    const faltaSalve = !orar.pasos.includes('r-salve');
    if (faltaSalve) { orar.pasos.push('r-salve'); sig.textContent = 'Pasar a la Salve'; }
    $('#ovPaso').textContent = 'Letanías';
    t('p', 'ov-mute izq peq', 'Uno dice la invocación y los demás responden.');
    LETANIAS.forEach(g => {
      const ul = t('ul', 'rs-let');
      if (g.r) { ul.classList.add('resp'); ul.append(elx('li', 'rs-let-r', 'Se responde: ' + g.r + '.')); }
      g.l.forEach(x => {
        const li = elx('li');
        if (Array.isArray(x)) li.append(elx('span', null, x[0]), elx('small', null, x[1])); else li.textContent = x;
        ul.append(li);
      });
    });
    t('h3', 'k rs-let-or', 'Oremos');
    t('p', 'rs-salve', ORACION_LETANIAS);
    const bs = t('div', 'ov-btns');
    if (faltaSalve) { const s_ = elx('button', 'ov-prim', 'Seguir con la Salve'); s_.addEventListener('click', () => paso(orar.i + 1)); bs.append(s_); }
    const a = elx('button', faltaSalve ? 'ov-sec' : 'ov-prim', 'Terminar'); a.addEventListener('click', terminarRosario); bs.append(a);
    sig.hidden = !faltaSalve;
    // Al llegar al final de la lista ya se ve «Seguir con la Salve»: el botón fijo deja de verse para no repetirlo,
    // pero conserva su hueco: si no, «Terminar» se movería justo cuando se va a tocar.
    if (faltaSalve && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(([e]) => { if (orar.pasos[orar.i] === 'r-letanias') sig.classList.toggle('sin-ver', e.isIntersecting); else io.disconnect(); }, { root: c });
      io.observe(bs);
    }
  } else if (p === 'r-fin') {
    $('#ovPaso').textContent = '';
    if (R.hora) { horaFin(t, sig); return; }
    const f = t('div', 'rs-fin rs-fin-yo');
    const cruz = elx('p', 'rs-fin-paz', SENAL_CRUZ), gesto = elx('small', null, 'Se hace la señal de la cruz'); cruz.append(gesto);
    f.append(cruz, elx('h2', null, 'Tu Rosario está rezado'));
    if (R.papa) f.append(elx('p', 'rs-fin-paz', 'Has rezado también por las intenciones del Papa.'));
    f.append(elx('p', 'rs-fin-paz', `María lo lleva ${R.papa ? 'todo ' : ''}a su Hijo. Quédate en paz.`));
    if (!R.papa) {   // se ofrece a todos aquí, sin pedirlo: el Rosario ya está rezado (T85, A112)
      const b = elx('button', 'ov-sec rs-papa-b', 'Rezar por las intenciones del Papa'); b.type = 'button';
      b.addEventListener('click', () => { orar.pasos[orar.i] = 'r-papa'; paso(orar.i); }); esperarToque(b);
      f.append(b, elx('p', 'ov-mute rs-papa-que', 'Un Padrenuestro, un Avemaría y un Gloria.'));
    }
    const res = elx('div', 'rs-fin-res'); res.id = 'rsFinRes'; res.setAttribute('aria-live', 'polite'); f.append(res);
    pintarFinFamilia(res);
    if (c.scrollHeight > c.clientHeight) gesto.remove();   // con la letra grande, antes que esto se ve el botón
    botonFijo(sig, 'Volver a Hoy', () => cerrarOrar());
  } else if (p === 'r-papa') {
    $('#ovPaso').textContent = 'Santo Rosario';
    t('h2', 'ov-preg rs-tit', 'Por las intenciones del Papa');
    t('p', 'rs-salve rs-papa-int', intencionPapa(orar.iso));
    t('p', 'rs-salve', 'Aquí cabe también lo que hoy llevas o agradeces.');
    [['Padrenuestro', 'padrenuestro'], ['Avemaría', 'avemaria'], ['Gloria', 'gloria']].forEach(([nombre, k]) => {
      t('h3', 'k rs-let-or', nombre); t('p', 'rs-salve', ORACIONES[k]);
    });
    botonFijo(sig, 'Terminar', () => { R.papa = true; orar.pasos[orar.i] = 'r-fin'; paso(orar.i);
      $('#ovLive').textContent = 'Has rezado también por las intenciones del Papa.'; });   // quien no ve la pantalla también sabe que ha contado
  }
}

/* ---------- RU-10 (boceto del 23 dic): ofrecer el Rosario personal por lo que vive la familia ----------
   Solo para quien está en La capilla. Antes de empezar se pregunta cómo rezarlo; «Rezarlo yo» añade, debajo de
   «Ofrecido por…», lo que pide o agradece la familia. Nadie ve que se reza: al terminar llega la vela de siempre
   a lo que pides y «🙌 ¡Gracias a Dios!» a lo que agradeces. Nada sale del móvil con «solo por lo mío». */
function rosarioEnCapilla() {
  if (typeof capLeer !== 'function' || typeof cap === 'undefined') return false;
  return cap.persona ? cap.persona.estado === 'aprobado' : capLeer('pl-capilla-estado') === 'miembro';
}
function preguntaComo(t, sig) {
  const R = orar.rosario;
  $('#ovPaso').textContent = 'Santo Rosario';
  t('h2', 'ov-preg', '¿Cómo quieres rezar el Rosario hoy?');
  const f = fiestaDe(orar.iso);
  t('p', 'ov-mute izq', f ? `${f.hoy}: se proponen los misterios ${R.tipo}.` : `Hoy se rezan los misterios ${R.tipo}.`).id = 'rsPorque';
  const box = t('div', 'rs-como');
  const op = (ico, tit, sub, fn) => {
    const b = elx('button'); b.type = 'button';
    const i = elx('span', 'rs-como-i', ico); i.setAttribute('aria-hidden', 'true');
    b.append(i, elx('b', null, tit), elx('small', null, sub)); b.addEventListener('click', fn); box.append(b);
  };
  op('📿', 'Rezarlo yo', 'A tu ritmo, en este momento', () => { R.como = 'yo'; paso(0); });
  op('🕯️', 'Rezarlo con la familia', 'Cada uno su misterio, en La capilla', rezarConFamilia);
  sig.hidden = true;
}
// Cierra la oración (y deshace su paso en el historial) antes de abrir «Rezar juntos» en La capilla.
async function rezarConFamilia() {
  const espera = history.state && history.state.orar ? new Promise(ok => addEventListener('popstate', ok, { once: true })) : null;
  cerrarOrar();
  if (espera) await espera;
  await abrirCapilla();
  capIr('juntos');
}
const famLista = () => (Array.isArray(orar.rosario.fam) ? orar.rosario.fam : []);
const famDe = estado => famLista().filter(x => x.estado === estado);
const famElegidas = () => famLista().filter(x => orar.rosario.famSel.has(x.id));
function famElegido() {
  const R = orar.rosario;
  return R.como === 'yo' && (R.famModo === 'todas' || (R.famModo === 'elegir' && famElegidas().length > 0));
}
function textoFamilia() {
  const R = orar.rosario;
  if (!famElegido()) return '';
  if (R.famModo === 'todas') return 'Y por todo lo que pide la familia';
  const e = famElegidas();
  if (R.famSinTexto) return 'Y por lo que elegiste de la familia';
  return `Y por la familia: «${e[0].texto}»` + (e.length > 1 ? ` y ${e.length - 1} más` : '');
}
function familiaRosario(f) {
  const R = orar.rosario;
  const pinta = () => {
    f.innerHTML = ''; f.hidden = false;
    if (R.famSinTexto) { f.append(elx('h3', 'k', 'Y por la familia'), elx('p', 'ov-mute izq peq', textoFamilia() + '.')); return; }
    if (R.fam === null) { f.append(elx('p', 'ov-mute izq peq', 'Buscando lo que pide la familia…')); return; }
    const h = elx('h3', 'k', 'Y por la familia');
    if (R.fam === 'error') { f.append(h, elx('p', 'ov-mute izq peq', R.famFalla ? 'La capilla no responde ahora: hoy lo ofreces por lo tuyo.' : 'Sin conexión: hoy lo ofreces por lo tuyo. Lo de la familia aparecerá al volver a tener red.')); return; }
    const pide = famDe('pide'), gr = famDe('gracias');
    if (!pide.length && !gr.length) { f.hidden = true; return; }
    if (R.famVer) { listaCompleta(R.famVer); return; }
    f.append(h);
    const g = elx('div', 'rs-modos'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', 'Ofrecer también por la familia');
    [['nada', 'No, solo por lo mío'], ['elegir', 'Elegir qué ofrecer'], ['todas', 'Por todo lo que pide la familia']].forEach(([k, txt]) => {
      if (k === 'todas' && !pide.length) return;
      const b = elx('button', null, txt); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', R.famModo === k);
      b.addEventListener('click', () => { R.famModo = k; pinta(); });
      g.append(b);
    });
    f.append(g);
    if (R.famModo === 'elegir') {
      grupo('🙏', 'Pedimos por', pide, 5, 'Ver todas las peticiones', 'pide');
      grupo('🙌', 'Damos gracias por', gr, 3, 'Ver todas las acciones de gracias', 'gracias');
    } else if (R.famModo === 'todas') {
      f.append(elx('p', 'ov-mute izq peq', `Tu vela llegará a todo lo que pide la familia: ${pide.length} ${pide.length === 1 ? 'petición' : 'peticiones'}.`));
    }
    f.append(elx('p', 'ov-mute izq peq rs-fam-priv', 'Nadie ve que rezas el Rosario. Al terminar, solo llega tu vela a lo que pides y tu «🙌 ¡Gracias a Dios!» a lo que agradeces.'));
  };
  // Cinco peticiones y tres acciones de gracias a la vista (más lo ya elegido); el resto en «Ver todas».
  const grupo = (ico, titulo, items, max, verTxt, cual) => {
    if (!items.length) return;
    const tit = elx('p', 'rs-fam-t'); tit.append(elx('span', null, ico + ' '), titulo); tit.firstChild.setAttribute('aria-hidden', 'true'); f.append(tit);
    const box = elx('div', 'ov-chips rs-fam-chips'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', titulo);
    items.filter((x, i) => i < max || R.famSel.has(x.id)).forEach(x => {
      const b = elx('button', null, x.texto); b.type = 'button'; b.setAttribute('aria-pressed', R.famSel.has(x.id));
      b.addEventListener('click', () => { R.famSel.has(x.id) ? R.famSel.delete(x.id) : R.famSel.add(x.id); pinta(); });
      box.append(b);
    });
    f.append(box);
    if (items.length > max) {
      const v = elx('button', 'rs-vertodas', `${verTxt} (${items.length})`); v.type = 'button';
      v.addEventListener('click', () => { R.famVer = cual; pinta(); f.scrollIntoView({ block: 'start' }); });
      f.append(v);
    }
  };
  const listaCompleta = cual => {
    const items = famDe(cual), titulo = cual === 'pide' ? 'Pedimos por' : 'Damos gracias por';
    f.append(elx('h3', 'k', titulo), elx('p', 'ov-mute izq peq', 'Elige por qué ofreces tu Rosario. Puedes elegir varias.'));
    const ul = elx('div', 'rs-fam-lista');
    items.forEach(x => {
      const l = elx('label'), c = elx('input'); c.type = 'checkbox'; c.checked = R.famSel.has(x.id);
      c.addEventListener('change', () => { c.checked ? R.famSel.add(x.id) : R.famSel.delete(x.id); listo.textContent = listoTxt(); });
      const tx = elx('span'); tx.append(elx('b', null, x.texto), elx('small', null, x.autor || 'Alguien de la familia'));
      l.append(c, tx); ul.append(l);
    });
    const listoTxt = () => { const n = items.filter(x => R.famSel.has(x.id)).length; return n ? `Listo · ${n} ${n === 1 ? 'elegida' : 'elegidas'}` : 'Listo'; };
    const listo = elx('button', 'ov-prim rs-fam-listo', listoTxt()); listo.type = 'button';
    listo.addEventListener('click', () => { R.famVer = null; pinta(); f.scrollIntoView({ block: 'start' }); });
    f.append(ul, listo);
  };
  if (R.fam === null) {
    api('/api/peticiones?filtro=familia').then(r => { R.fam = r.estado === 200 && Array.isArray(r.datos) ? r.datos.filter(x => !x.mia) : 'error'; R.famFalla = true; })
      .catch(() => { R.fam = 'error'; R.famFalla = false; }).finally(() => { if (f.isConnected) pinta(); });
  }
  pinta();
}
function enviarFamilia() {
  const R = orar.rosario;
  const cuerpo = R.famModo === 'todas' ? { todas: true } : (() => {
    const e = famElegidas(), pide = e.filter(x => x.estado === 'pide').map(x => x.id), gracias = e.filter(x => x.estado === 'gracias').map(x => x.id);
    return { ...(pide.length ? { pide } : {}), ...(gracias.length ? { gracias } : {}) };
  })();
  R.famRes = 'enviando';
  api('/api/rosario/ofrecido', { metodo: 'POST', cuerpo })
    .then(r => { R.famRes = r.estado === 200 ? r.datos : 'error'; R.famFalla = true; })
    .catch(() => { R.famRes = 'error'; R.famFalla = false; })
    .finally(() => { const e = $('#rsFinRes'); if (e) pintarFinFamilia(e); });
}
// «Terminar»: siempre hay una despedida (A38); si se ofreció por la familia, además se dice lo que ha llegado.
function terminarRosario() {
  if (!orar.pasos.includes('r-fin')) orar.pasos.push('r-fin');
  paso(orar.pasos.indexOf('r-fin'));
}
const rsPlural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
function pintarFinFamilia(e) {
  const r = orar.rosario.famRes; e.innerHTML = '';
  if (r === undefined) return;
  if (r === 'enviando') { e.append(elx('p', 'ov-mute', 'Llevando tu vela a la familia…')); return; }
  if (r === 'error') {
    e.parentNode.querySelector('h2').after(e);   // si no ha llegado, se dice lo primero: debajo de lo del Papa, con la letra grande, no se vería
    e.append(elx('p', null, orar.rosario.famFalla ? 'La capilla no responde ahora: tu vela no ha llegado todavía a la familia.' : 'Sin conexión: tu vela no ha llegado todavía a la familia.'));
    const b = elx('button', 'ov-sec', 'Reintentar'); b.type = 'button';
    b.addEventListener('click', () => { enviarFamilia(); pintarFinFamilia(e); });
    e.append(b); return;
  }
  if (r.velas) e.append(elx('p', null, `Tu vela ya está encendida en ${rsPlural(r.velas, 'petición', 'peticiones')} de la familia.`));
  if (r.gracias) e.append(elx('p', null, `${r.velas ? 'Y tu' : 'Tu'} «¡Gracias a Dios!», en ${rsPlural(r.gracias, 'acción de gracias', 'acciones de gracias')}.`));
  if (r.velas) e.append(elx('p', 'ov-mute', 'Quien lo pidió lo verá en su petición, como cualquier vela.'));
  if (!r.velas && !r.gracias) e.append(elx('p', 'ov-mute', 'Lo que elegiste ya no está en La capilla.'));
}

/* «Ofrecido por…» al empezar el Rosario */
function ofrecidoPor(f) {
  const pinta = () => {
    f.innerHTML = '';
    const modo = modoOfrece(), todas = todasParaRosario(), elegidas = elegidasRosario();
    f.append(elx('h3', 'k', 'Ofrecido por…'));
    const g = elx('div', 'rs-modos'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', 'Ofrecer el Rosario por');
    [['todas', 'Todas mis intenciones'], ['algunas', 'Elegir algunas'], ['nos', ROTULO_PETICION]].forEach(([k, txt]) => {
      const b = elx('button', null, txt); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', k === modo);
      b.addEventListener('click', () => { guardar('pl-rosario-ofrece', k); pinta(); });
      g.append(b);
    });
    f.append(g);
    if (modo === 'todas') {
      const ul = elx('ul', 'ov-recuerda'); todas.forEach(i => ul.append(elx('li', null, i.texto))); f.append(ul);
    } else if (modo === 'algunas') {
      const box = elx('div', 'ov-chips rs-elegir'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Intenciones para este Rosario');
      todas.forEach(i => {
        const b = elx('button', null, i.texto); b.type = 'button'; b.setAttribute('aria-pressed', elegidas.includes(i.clave));
        b.addEventListener('click', () => {
          const e = elegidasRosario(), k = e.indexOf(i.clave); k >= 0 ? e.splice(k, 1) : e.push(i.clave);
          guardar('pl-rosario-elegidas', e); pinta();
        });
        box.append(b);
      });
      f.append(box);
    } else f.append(elx('p', 'ov-mute izq peq', 'Cada misterio lleva una petición breve por ti y por quienes rezan contigo.'));
    // Qué lleva cada misterio y, si se quiere, cambiarlo
    const items = itemsRosario(modo, elegidas);
    if (!items.length) return;
    const tx = Object.fromEntries(items.map(i => [i.clave, i.texto])), rep = repartoRosario(items, guardadoReparto());
    const d = elx('details', 'rs-reparto'); d.open = !!orar.rosario.verReparto;
    d.addEventListener('toggle', () => { orar.rosario.verReparto = d.open; });
    d.append(elx('summary', null, 'Una intención para cada misterio'));
    const lm = elx('ol', 'rs-reparto-m');
    rep.forEach((cs, m) => { const li = elx('li'); li.append(elx('b', null, MISTERIOS[orar.rosario.tipo][m][0]), elx('span', null, cs.length ? cs.map(c => tx[c]).join(', ') : 'Petición')); lm.append(li); });
    d.append(lm, elx('p', 'ov-mute izq peq', 'Elige en qué misterio va cada una. Los que quedan libres llevan una petición por los que rezáis.'));
    items.forEach(i => {
      const l = elx('label', 'rs-mover'), sel = elx('select'), m0 = rep.findIndex(cs => cs.includes(i.clave));
      l.append(elx('span', null, i.texto), sel);
      ORDINAL.forEach((o, m) => { const op = elx('option', null, o + ' misterio'); op.value = String(m); op.selected = m === m0; sel.append(op); });
      sel.addEventListener('change', () => {
        const nuevo = {}; rep.forEach((cs, m) => cs.forEach(c => { nuevo[c] = m; }));
        nuevo[i.clave] = Number(sel.value); guardar('pl-rosario-reparto', { ...guardadoReparto(), ...nuevo }); pinta();
      });
      d.append(l);
    });
    f.append(d);
  };
  pinta();
}
