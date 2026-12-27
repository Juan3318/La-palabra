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

/* Comprobar que el archivo es una copia de esta app y que cada dato tiene la forma esperada */
function validarCopia(o) {
  if (!o || o.app !== COPIA_APP || o.tipo !== 'copia' || typeof o.datos !== 'object' || !o.datos) return null;
  const ok = {};
  for (const [k, v] of Object.entries(o.datos)) {
    if (!COPIA_CLAVES.includes(k) || typeof v !== 'string' || v.length > 200_000) continue;   // lo desconocido se ignora
    if (COPIA_DIAS.includes(k)) { const x = json(v, null); if (x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).every(d => /^\d{4}-\d{2}-\d{2}$/.test(d))) ok[k] = x; }
    else if (k === 'pl-rezo') { const x = json(v, null); if (Array.isArray(x)) ok[k] = x.filter(p => p && typeof p.n === 'string' && p.n.trim()).map(p => ({ n: p.n.slice(0, MAX_INTENCION), m: typeof p.m === 'string' ? p.m.slice(0, MAX_MOTIVO) : '', ...(typeof p.g === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.g) ? { g: p.g } : {}) })); }
    else if (k === 'pl-novenas') { const x = novenasDe(json(v, null)); if (Object.keys(x).length) ok[k] = x; }
    else if (k === 'pl-eventos') { const x = json(v, null); if (Array.isArray(x)) ok[k] = x.map(normalizarEvento).filter(Boolean); }
    else if (k === 'pl-guardadas') { const x = json(v, null); if (Array.isArray(x)) ok[k] = x.filter(g => g && typeof g.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.iso) && typeof g.titulo === 'string'); }
    else ok[k] = v;
  }
  return Object.keys(ok).length ? ok : null;
}

/* Recuperar: se suma a lo que ya hay en el móvil; no se borra nada */
async function recuperarCopia(file) {
  let o = null;
  try { o = JSON.parse(await file.text()); } catch {}
  const d = validarCopia(o);
  if (!d) { msg('Ese archivo no es una copia de La Palabra de hoy.', true); return; }
  // Días distintos que traen la copia y aún no están en este móvil (oración o Rosario)
  const fechas = ks => new Set(ks.flatMap(k => Object.keys(k)));
  const enMovil = fechas([json(leerLS('pl-orar'), {}), json(leerLS('pl-rosario'), {})]);
  const nuevosDias = [...fechas([d['pl-orar'] || {}, d['pl-rosario'] || {}])].filter(x => !enMovil.has(x)).length;
  const actuales = json(leerLS('pl-rezo'), []), clave = p => claveIntencion(p) + (p.g ? '|g' : '');
  const nuevasPersonas = (d['pl-rezo'] || []).filter(p => !actuales.some(a => clave(a) === clave(p)));
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(o.fecha) ? ` del ${longDate(o.fecha)}` : '';
  const misClaves = new Set(misEventos().map(claveEvento));
  const nuevosEventos = new Set((d['pl-eventos'] || []).map(claveEvento).filter(c => !misClaves.has(c))).size;
  const partes = [plural(nuevosDias, 'día de oración', 'días de oración'), `${plural(nuevasPersonas.length, 'intención', 'intenciones')} a «Mis intenciones»`];
  if (nuevosEventos) partes.push(`${plural(nuevosEventos, 'fecha', 'fechas')} a «Mis eventos»`);
  const aviso = `¿Recuperar la copia${fecha}?\n\nSe añadirán ${partes.join(', ').replace(/, ([^,]*)$/, ' y $1')}. No se borra nada de lo que ya tienes en este móvil.`;
  if (!confirm(aviso)) return;
  COPIA_DIAS.forEach(k => { if (d[k]) ponerLS(k, JSON.stringify({ ...d[k], ...json(leerLS(k), {}) })); });
  if (nuevasPersonas.length) ponerLS('pl-rezo', JSON.stringify([...actuales, ...nuevasPersonas]));
  if (d['pl-novenas']) { const m = novenasDe(json(leerLS('pl-novenas'), {})); for (const [c, l] of Object.entries(d['pl-novenas'])) m[c] = [...new Set([...(m[c] || []), ...l])].sort((a, b) => a - b); ponerLS('pl-novenas', JSON.stringify(m)); }
  if (d['pl-eventos']) anadirEventos(d['pl-eventos']);
  if (d['pl-guardadas']) { const g = json(leerLS('pl-guardadas'), []); ponerLS('pl-guardadas', JSON.stringify([...g, ...d['pl-guardadas'].filter(x => !g.some(y => y.id === x.id))])); }
  const vacio = k => { const x = json(leerLS(k), null); return x === null || (typeof x === 'object' && !Object.keys(x).length); };   // [] o {} también cuentan como vacío
  COPIA_SUELTOS.forEach(k => { if (d[k] !== undefined && vacio(k)) ponerLS(k, d[k]); });
  COPIA_AJUSTES.forEach(k => { if (d[k] !== undefined) ponerLS(k, d[k]); });
  try { navigator.storage?.persist?.(); } catch {}
  msg('Copia recuperada. Ya tienes aquí lo tuyo.');
  setTimeout(() => location.reload(), 1600);   // para que todo (letra, modo noche, portada) se aplique de una vez
}

$('#copiaGuardar').addEventListener('click', guardarCopia);
$('#copiaFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) recuperarCopia(f); });
$('#perfilBtn').addEventListener('click', pintarCopia);   // «Lo tuyo, a salvo» está en Mi perfil
pintarCopia();
// Pide al navegador que no borre estos datos por su cuenta (Android lo respeta; iPhone, si la app está instalada)
try { if (resumenPersonal().hay) navigator.storage?.persist?.(); } catch {}
