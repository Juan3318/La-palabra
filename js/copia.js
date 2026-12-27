/* Copia de seguridad de lo personal.
   Lo tuyo (días de oración, lo que llevas en el corazón, la lista «Mis intenciones», ajustes) solo vive en este móvil.
   Si cambias de móvil o el navegador borra sus datos, se perdería. Aquí se guarda en un archivo que tú conservas,
   y se recupera desde ese archivo. Nada pasa por ningún servidor. */

const COPIA_APP = 'la-palabra-de-hoy';
// Lo personal: objetos {fecha: …} que se suman al recuperar, sin borrar lo que ya hay
const COPIA_DIAS = ['pl-orar', 'pl-orar-noche', 'pl-rosario'];
// Lo que llevas en el corazón: solo se recupera si este móvil aún no lo tiene
const COPIA_SUELTOS = ['pl-orar-temas', 'pl-orar-detalle'];
// Ajustes (letra, modo noche, forma de leer…): los de la copia, para que el móvil nuevo quede como el tuyo
const COPIA_AJUSTES = ['pl-fs', 'pl-noche', 'pl-view', 'pl-rate', 'pl-rosario-texto', 'pl-rosario-final', 'pl-mi-nombre', 'pl-rosario-ofrece', 'pl-rosario-elegidas', 'pl-rosario-reparto'];
const COPIA_CLAVES = [...COPIA_DIAS, 'pl-rezo', 'pl-guardadas', 'pl-eventos', 'pl-novenas', ...COPIA_SUELTOS, ...COPIA_AJUSTES];

const leerLS = k => { try { return localStorage.getItem(k); } catch { return null; } };
const ponerLS = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const json = (t, def) => { try { return JSON.parse(t) ?? def; } catch { return def; } };

function resumenPersonal() {
  const dias = new Set([...Object.keys(json(leerLS('pl-orar'), {})), ...Object.keys(json(leerLS('pl-rosario'), {}))]).size;
  const intenciones = misIntenciones().length;   // también lo ya agradecido
  const temas = json(leerLS('pl-orar-temas'), []).length;
  const eventos = misEventos().length, guardadas_ = json(leerLS('pl-guardadas'), []).length || 0;
  const novenas = Object.values(novenasDe(json(leerLS('pl-novenas'), {}))).flat().length;
  return { dias, intenciones, temas, eventos, guardadas: guardadas_, novenas, hay: dias + intenciones + temas + eventos + guardadas_ + novenas > 0 };
}
// Los días rezados de cada novena: { 'navidad-2026': [1, 2], 'int-9': [1] }. Lo que no tenga esa forma se ignora.
const novenasDe = x => Object.fromEntries(Object.entries(x && typeof x === 'object' && !Array.isArray(x) ? x : {})
  .filter(([k, l]) => /^[a-z-]{1,40}-\d{1,9}$/.test(k) && Array.isArray(l))
  .map(([k, l]) => [k, [...new Set(l.filter(d => Number.isInteger(d) && d >= 1 && d <= 9))].sort((a, b) => a - b)]).filter(([, l]) => l.length));
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* Lo que se ve en «Calendario y más» */
function pintarCopia() {
  const r = resumenPersonal(), ult = leerLS('pl-copia');
  const partes = [];
  if (r.dias) partes.push(plural(r.dias, 'día de oración', 'días de oración'));
  if (r.novenas) partes.push(plural(r.novenas, 'día de novena', 'días de novena'));
  if (r.intenciones) partes.push(plural(r.intenciones, 'intención', 'intenciones'));
  if (r.eventos) partes.push(plural(r.eventos, 'fecha en «Mis eventos»', 'fechas en «Mis eventos»'));
  if (r.guardadas) partes.push(`${r.guardadas} en «Guardadas»`);
  if (r.temas) partes.push('lo que llevas en el corazón');
  $('#copiaNota').textContent = r.hay
    ? `En este móvil tienes ${partes.join(', ').replace(/, ([^,]*)$/, ' y $1')}. Solo está aquí: guarda una copia para no perderlo si cambias de móvil.`
    : 'Cuando ores o escribas algo en «Mis intenciones», se guardará solo en este móvil. Aquí podrás hacer una copia.';
  const est = $('#copiaEstado');
  const dias = ult ? Math.round((parseISO(todayISO()) - parseISO(ult)) / 864e5) : null;
  est.textContent = ult ? `Última copia: ${longDate(ult)}.` : (r.hay ? 'Te recomendamos guardar una copia de vez en cuando.' : '');
  est.classList.toggle('aviso', r.hay && (dias === null || dias > 30));   // un recordatorio discreto, sin agobiar
  $('#copiaGuardar').disabled = !r.hay;
}

/* Guardar: un archivo .json que se comparte (iPhone: «Guardar en Archivos») o se descarga */
async function guardarCopia() {
  contar('copia');
  const datos = {};
  COPIA_CLAVES.forEach(k => { const v = leerLS(k); if (v !== null) datos[k] = v; });
  const hoy = todayISO();
  const texto = JSON.stringify({ app: COPIA_APP, tipo: 'copia', version: 1, fecha: hoy, datos }, null, 1);
  const nombre = `la-palabra-copia-${hoy}.json`;
  const archivo = new File([texto], nombre, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      await navigator.share({ files: [archivo], title: 'Copia de La Palabra de hoy' });
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(archivo); a.download = nombre;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;   // ha cerrado el menú de compartir sin guardar
    msg('No se ha podido guardar la copia. Inténtalo otra vez.', true); return;
  }
  ponerLS('pl-copia', hoy); pintarCopia();
  msg('Copia guardada. Consérvala en un sitio tuyo: lleva tus intenciones.');
}

/* Comprobar que el archivo es una copia de esta app y que cada dato tiene la forma esperada.
   Lo que no se puede recuperar no se calla: se apunta en «faltan», dicho con palabras, para avisarlo antes de seguir. */
const COPIA_TOPE = 2_000_000;   // letras por apartado: muy por encima de lo que cabe escribir a mano
const COPIA_NOMBRES = { 'pl-orar': 'días de oración', 'pl-orar-noche': 'días de oración', 'pl-rosario': 'días de Rosario', 'pl-rezo': 'intenciones', 'pl-novenas': 'días de novena',
  'pl-eventos': 'fechas de «Mis eventos»', 'pl-guardadas': 'palabras guardadas', 'pl-orar-temas': 'lo que llevas en el corazón', 'pl-orar-detalle': 'lo que llevas en el corazón' };
const COPIA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const esObjeto = x => !!x && typeof x === 'object' && !Array.isArray(x);
function validarCopia(o, faltan = new Set()) {
  if (!o || o.app !== COPIA_APP || o.tipo !== 'copia' || !esObjeto(o.datos)) return null;
  const ok = {};
  const falta = k => faltan.add(COPIA_NOMBRES[k] || 'algún ajuste');
  const lista = (k, x, sirve) => { const l = x.map(sirve).filter(Boolean); if (l.length < x.length) falta(k); return l; };
  for (const [k, v] of Object.entries(o.datos)) {
    if (!COPIA_CLAVES.includes(k)) continue;   // lo desconocido se ignora
    if (typeof v !== 'string' || v.length > COPIA_TOPE) { falta(k); continue; }
    const x = json(v, null);
    if (COPIA_DIAS.includes(k)) {
      if (!esObjeto(x)) { falta(k); continue; }
      const dias = Object.entries(x).filter(([d]) => COPIA_ISO.test(d));
      if (dias.length < Object.keys(x).length) falta(k);
      if (dias.length || !Object.keys(x).length) ok[k] = Object.fromEntries(dias);
    } else if (k === 'pl-rezo') {
      if (!Array.isArray(x)) { falta(k); continue; }
      ok[k] = lista(k, x, p => p && typeof p.n === 'string' && p.n.trim() && { n: p.n.slice(0, MAX_INTENCION), m: typeof p.m === 'string' ? p.m.slice(0, MAX_MOTIVO) : '', ...(typeof p.g === 'string' && COPIA_ISO.test(p.g) ? { g: p.g } : {}) });
      if (x.some(p => p && ((typeof p.n === 'string' && p.n.length > MAX_INTENCION) || (typeof p.m === 'string' && p.m.length > MAX_MOTIVO)))) faltan.add('el final de alguna intención muy larga');
    } else if (k === 'pl-novenas') {
      if (!esObjeto(x)) { falta(k); continue; }
      const n = novenasDe(x), cuantos = m => Object.values(m).reduce((t, l) => t + (Array.isArray(l) ? new Set(l).size : 1), 0);
      if (cuantos(n) < cuantos(x)) falta(k);
      if (Object.keys(n).length) ok[k] = n;
    } else if (k === 'pl-eventos') { if (Array.isArray(x)) ok[k] = lista(k, x, normalizarEvento); else falta(k); }
    else if (k === 'pl-guardadas') { if (Array.isArray(x)) ok[k] = lista(k, x, g => g && typeof g.id === 'string' && COPIA_ISO.test(g.iso) && typeof g.titulo === 'string' && g); else falta(k); }
    else ok[k] = v;
  }
  return Object.keys(ok).length || faltan.size ? ok : null;
}
const enFrase = l => l.join(', ').replace(/, ([^,]*)$/, ' y $1');

/* Recuperar: se suma a lo que ya hay en el móvil; no se borra nada */
async function recuperarCopia(file) {
  let o = null;
  try { o = JSON.parse(await file.text()); } catch {}
  const noLeido = new Set(), d = validarCopia(o, noLeido), faltan = [...noLeido];
  if (!d) { msg('Ese archivo no es una copia de La Palabra de hoy.', true); return; }
  const poner = {};   // «poner»: lo que se va a escribir, preparado entero antes de tocar nada
  // Días distintos que traen la copia y aún no están en este móvil (oración o Rosario)
  const fechas = l => new Set(l.flatMap(x => Object.keys(x)));
  const enMovil = fechas(COPIA_DIAS.map(k => json(leerLS(k), {})));
  const nuevosDias = [...fechas(COPIA_DIAS.map(k => d[k] || {}))].filter(x => !enMovil.has(x)).length;
  COPIA_DIAS.forEach(k => { if (d[k]) poner[k] = JSON.stringify({ ...d[k], ...json(leerLS(k), {}) }); });
  const actuales = json(leerLS('pl-rezo'), []), deCopia = d['pl-rezo'] || [], clave = p => claveIntencion(p) + (p.g ? '|g' : '');
  // Lo que en este móvil ya se agradeció no se vuelve a pedir, salvo que la copia también lo tenga agradecido y se pidiera de nuevo
  const agradecida = (l, p) => l.some(a => a.g && claveIntencion(a) === claveIntencion(p));
  const nuevasPersonas = deCopia.filter(p => !actuales.some(a => clave(a) === clave(p)) && (p.g || !agradecida(actuales, p) || agradecida(deCopia, p)));
  if (nuevasPersonas.length) poner['pl-rezo'] = JSON.stringify([...actuales, ...nuevasPersonas]);
  let nuevosNovena = 0;
  if (d['pl-novenas']) {
    const m = novenasDe(json(leerLS('pl-novenas'), {}));
    for (const [c, l] of Object.entries(d['pl-novenas'])) { const antes = m[c] || []; m[c] = [...new Set([...antes, ...l])].sort((a, b) => a - b); nuevosNovena += m[c].length - antes.length; }
    poner['pl-novenas'] = JSON.stringify(m);
  }
  const misClaves = new Set(misEventos().map(claveEvento));
  const nuevosEventos = new Set((d['pl-eventos'] || []).map(claveEvento).filter(c => !misClaves.has(c)));
  const guardadas_ = json(leerLS('pl-guardadas'), []), nuevasGuardadas = (d['pl-guardadas'] || []).filter(x => !guardadas_.some(y => y.id === x.id));
  if (nuevasGuardadas.length) poner['pl-guardadas'] = JSON.stringify([...guardadas_, ...nuevasGuardadas]);
  const vacio = x => x === null || (typeof x === 'object' && !Object.keys(x).length);   // [] o {} también cuentan como vacío
  const sueltos = COPIA_SUELTOS.filter(k => d[k] !== undefined && vacio(json(leerLS(k), null)) && !vacio(json(d[k], null)));
  const ajustes = COPIA_AJUSTES.filter(k => d[k] !== undefined && d[k] !== leerLS(k));
  [...sueltos, ...ajustes].forEach(k => { poner[k] = d[k]; });

  const partes = [];
  if (nuevosDias) partes.push(plural(nuevosDias, 'día de oración', 'días de oración'));
  if (nuevasPersonas.length) partes.push(`${plural(nuevasPersonas.length, 'intención', 'intenciones')} a «Mis intenciones»`);
  if (nuevosEventos.size) partes.push(`${plural(nuevosEventos.size, 'fecha', 'fechas')} a «Mis eventos»`);
  if (nuevosNovena) partes.push(plural(nuevosNovena, 'día de novena', 'días de novena'));
  if (nuevasGuardadas.length) partes.push(`${nuevasGuardadas.length} a «Guardadas»`);
  const fecha = COPIA_ISO.test(o.fecha) ? ` del ${longDate(o.fecha)}` : '';
  const aviso = [`¿Recuperar la copia${fecha}?`,
    faltan.length ? `Atención: hay algo en esta copia que no se puede leer y no se recuperará (${enFrase(faltan)}). Conserva el archivo.` : '',
    partes.length ? `Se añadirán ${enFrase(partes)}.` : sueltos.length ? '' : 'No trae nada nuevo que añadir.',
    sueltos.length ? 'También vendrá lo que llevas en el corazón.' : '',
    ajustes.length ? 'Los ajustes (letra, modo noche y otros) quedarán como en la copia.' : '',
    'No se borra nada de lo que ya tienes en este móvil.'].filter(Boolean).join('\n\n');
  if (!confirm(aviso)) return;
  // O se guarda todo o no se toca nada: si el móvil no tiene sitio, se deja como estaba y se dice
  const antes = Object.fromEntries([...Object.keys(poner), 'pl-eventos'].map(k => [k, leerLS(k)]));
  try {
    for (const [k, t] of Object.entries(poner)) localStorage.setItem(k, t);
    if (nuevosEventos.size) {
      anadirEventos(d['pl-eventos']);
      const hay = new Set(misEventos().map(claveEvento));
      if ([...nuevosEventos].some(c => !hay.has(c))) throw new Error('eventos');
    }
  } catch {
    Object.keys(antes).forEach(k => { try { localStorage.removeItem(k); } catch {} });
    Object.entries(antes).forEach(([k, t]) => { if (t !== null) ponerLS(k, t); });
    msg('No se ha podido recuperar: puede que el móvil no tenga sitio. Todo sigue como estaba.', true); return;
  }
  try { navigator.storage?.persist?.(); } catch {}
  msg(faltan.length ? 'Copia recuperada, menos lo que no se podía leer. Conserva el archivo.' : 'Copia recuperada. Ya tienes aquí lo tuyo.');
  setTimeout(() => location.reload(), faltan.length ? 4000 : 1600);   // para que todo (letra, modo noche, portada) se aplique de una vez
}

$('#copiaGuardar').addEventListener('click', guardarCopia);
$('#copiaFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) recuperarCopia(f); });
$('#perfilBtn').addEventListener('click', pintarCopia);   // «Lo tuyo, a salvo» está en Mi perfil
pintarCopia();
// Pide al navegador que no borre estos datos por su cuenta (Android lo respeta; iPhone, si la app está instalada)
try { if (resumenPersonal().hay) navigator.storage?.persist?.(); } catch {}
