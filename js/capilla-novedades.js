/* capilla-novedades.js — Fase 2, parte 1: «Contar cómo va» (novedades), reacciones y «Decírselo a…» por WhatsApp.
   Lo propio cuenta cómo va; lo de otros recibe una reacción (una por persona: otra la cambia, la misma la quita).
   Quien escribió ve quién ha reaccionado; los demás, solo su propia reacción. Nunca hay recuentos a la vista. */

// [valor, emoji, nombre]. El corazón es rojo (decisión de Juan): nunca 🤍.
const CAP_REACCIONES = [['rezo', '🙏', 'Sigo rezando'], ['acompano', '❤️', 'Te acompaño'], ['gracias', '🙌', '¡Gracias a Dios!']];
const capNombreReaccion = r => (CAP_REACCIONES.find(x => x[0] === r) || [])[2] || '';

// «hoy», «ayer» o la fecha: para «Hay novedades · hoy».
function capDiaCorto(iso) {
  const dia = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(d);
  const hoy = dia(new Date()), ese = dia(new Date(iso)), ayer = dia(new Date(Date.now() - 864e5));
  return ese === hoy ? 'hoy' : ese === ayer ? 'ayer' : capFecha(iso);
}

// Tres botones con aria-pressed. objeto: { novedad: id } o { gracias: id }.
function capReacciones(objeto, actual) {
  let elegida = actual || null;
  const grupo = capEl('div', { clase: 'cap-reac', role: 'group', 'aria-label': 'Reaccionar' });
  const pintar = () => grupo.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.r === elegida)));
  for (const [r, emoji, nombre] of CAP_REACCIONES) {
    const b = capEl('button', { type: 'button', clase: 'cap-reac-btn', 'data-r': r },
      capEl('span', { clase: 'cap-reac-e', 'aria-hidden': 'true', texto: emoji }), nombre);
    b.addEventListener('click', async () => {
      const antes = elegida, nueva = elegida === r ? null : r;
      elegida = nueva; pintar();
      if (nueva) capAnimar(b.querySelector('.cap-reac-e'), 'salta');
      // Una a una: mientras se guarda, el grupo espera (dos toques rápidos no se adelantan entre sí).
      const botones = [...grupo.querySelectorAll('button')]; botones.forEach(x => { x.disabled = true; });
      let res = null;
      try { res = await api('/api/reacciones', { metodo: 'PUT', cuerpo: { ...objeto, r: nueva } }); } catch {}
      botones.forEach(x => { x.disabled = false; });
      if (res && res.estado === 200) { if (nueva) contar('capilla-reaccion'); return; }
      elegida = antes; pintar();   // no se ha guardado: vuelve como estaba
      if (res && res.estado === 401) { capSesionCaducada(); return; }
      capDecir('No se ha podido guardar tu reacción. Inténtalo de nuevo.', true);
    });
    grupo.append(b);
  }
  pintar();
  return grupo;
}

// «Sigo rezando: Bea, Luis · Te acompaño: Ana» (solo para quien escribió).
// Quién ha reaccionado a lo mío; lo nuevo desde la última vez, aparte, arriba y en negrita.
function capQuienReacciona(lista, p = null) {
  if (!lista || !lista.length) return capEl('p', { clase: 'cap-reac-quien cap-opc-sub', texto: 'Cuando alguien reaccione, lo verás aquí.' });
  const resumen = l => CAP_REACCIONES.map(([r, , nombre]) => {
    const quienes = l.filter(x => x.r === r).map(x => x.nombre);
    return quienes.length ? `${nombre}: ${quienes.join(', ')}` : null;
  }).filter(Boolean).join(' · ');
  const nuevas = lista.filter(x => capEsNuevo(p, x.cuando)), antes = lista.filter(x => !capEsNuevo(p, x.cuando));
  const linea = antes.length ? capEl('p', { clase: 'cap-reac-quien', texto: resumen(antes) }) : null;
  if (!nuevas.length) return linea;
  const caja = capEl('div', {}, capEl('p', { clase: 'cap-reac-quien cap-reac-nuevas cap-es-nuevo' }, capEtiquetaNuevo(), resumen(nuevas)), linea);
  return caja;
}

// «Decírselo a María»: abre WhatsApp con el texto escrito; cada uno elige a quién (la app no guarda teléfonos).
// Con texto y no solo el icono (decisión de Juan, 27 dic): el icono solo se confundía con «Compartir».
function capBotonWhatsApp(nombre, texto) {
  const icono = capEl('span', { clase: 'cap-wa-ico', 'aria-hidden': 'true' });
  const svg = $('#optWa svg'); if (svg) icono.append(svg.cloneNode(true));
  const b = capEl('button', { type: 'button', clase: 'cap-wa', 'aria-label': `Decírselo a ${nombre} por WhatsApp` },
    icono, capEl('span', { texto: `Decírselo a ${nombre}` }));
  b.addEventListener('click', () => { contar('capilla-whatsapp'); window.open(enlaceWa(texto), '_blank', 'noopener'); });
  return b;
}
// Textos de 7.6: dicen a qué se responde y de qué día, pero nunca copian lo que escribió la otra persona
// (WhatsApp deja enviarlo a cualquiera). Sin nombre o en lo propio no hay WhatsApp.
const capTextoWa = {
  peticion: (n, dia) => `🙏 ${n}, he leído tu petición del ${dia} en La capilla y te tengo presente en mi oración. Que el Señor te dé paz y fuerza en estos días. Un abrazo grande ❤️`,
  novedad: (n, dia) => `❤️ Gracias por contarnos cómo va, ${n}. He leído en La capilla lo que escribiste el ${dia}. Seguimos rezando contigo 🙏`,
  gracias: (n, dia) => `🙌 ¡Qué alegría, ${n}! He leído tu acción de gracias del ${dia} en La capilla. Damos gracias a Dios contigo ✨🙏`,
};
const capDiaWa = iso => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' });
// cuando: el día de lo que se responde (la petición, la novedad o las gracias).
const capWaDe = (p, tipo, cuando) => (!p.mia && p.autor ? capBotonWhatsApp(p.autor, capTextoWa[tipo](p.autor, capDiaWa(cuando))) : null);

// Sección «Novedades» del detalle, o null si no hay.
function capNovedades(p) {
  if (!p.novedades || !p.novedades.length) return null;
  return capEl('section', { clase: 'cap-novedades' },
    capEl('h2', { clase: 'cap-h2', texto: 'Novedades' }),
    ...capNuevosPrimero(p, p.novedades, n => n.creada_en).map(n => {
      const nueva = !p.mia && capEsNuevo(p, n.creada_en);   // lo que yo conté nunca es «nuevo» para mí
      const art = capEl('article', { clase: 'cap-novedad' + (nueva ? ' cap-es-nuevo' : '') });
      const pintar = () => art.replaceChildren(...[
        nueva ? capEtiquetaNuevo() : null,
        capEl('p', { clase: 'cap-nov-cuando', texto: capHace(n.creada_en) }),
        capEl('p', { clase: 'cap-nov-texto', texto: n.texto }),
        // Quien la contó puede corregirla, también ya dadas las gracias (decisión de Juan, 18 dic).
        p.mia ? capEl('button', { type: 'button', clase: 'btn link cap-nov-cambiar', texto: 'Cambiar', 'aria-label': 'Cambiar lo que contaste', on: () => capFormCambiarNovedad(n, art, pintar) }) : null,
        p.mia ? capQuienReacciona(n.reacciones, p) : capReacciones({ novedad: n.id }, n.mi_reaccion),
        capWaDe(p, 'novedad', n.creada_en)].filter(Boolean));
      pintar();
      return art;
    }));
}

// Corregir lo contado: no vuelve a avisar a nadie.
function capFormCambiarNovedad(n, art, volver) {
  const id = `capNovEd${n.id}`;
  const area = capEl('textarea', { id, rows: '4' }), medias = capMediasEn(`contado:${n.id}`, area, n.texto);
  const ok = capBoton('Guardar', async () => {
    const t = area.value.trim(), largo = [...t].length;
    if (!largo) { capDecir('El texto no puede quedar vacío.', true); area.focus(); return; }
    if (largo > 280) { capDecir('Es un poco largo: como mucho 280 letras.', true); area.focus(); return; }
    ok.disabled = true;
    let r = null;
    try { r = await api(`/api/novedades/${n.id}`, { metodo: 'PATCH', cuerpo: { texto: t } }); } catch {}
    ok.disabled = false;
    if (r && r.estado === 200) { medias.olvidar(); capNav.aviso = 'Cambiado.'; capNav.foco = true; pintarCapilla(); return; }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir(r && r.estado === 429 ? 'Hoy ya has cambiado muchos textos. Mañana podrás seguir.' : CAP_FALLO_GUARDAR, true);
  }, true);
  art.replaceChildren(...[medias.nota, capCampo(id, 'Lo que contaste', area, 'Se corrige sin avisar otra vez a nadie.'),
    capEl('div', { clase: 'cap-pie-btns' }, ok, capBoton('Cancelar', () => { medias.olvidar(); volver(); }, false))].filter(Boolean));
  area.focus();
}

// «Contar cómo va»: unas líneas que se añaden debajo de la petición y avisan a quienes la ven.
const capContando = new Set();   // peticiones con un envío en camino: aunque se salga y se vuelva, no se cuenta dos veces
function capFormNovedad(p, hueco, volver) {
  const area = capEl('textarea', { id: 'capNovedad', rows: '4' }), medias = capMediasEn(`contar:${p.id}`, area);
  const ok = capBoton('Contar', async () => {
    const t = area.value.trim(), n = [...t].length;
    if (!n) { capDecir('Escribe cómo va antes de contarlo.', true); area.focus(); return; }
    if (n > 280) { capDecir('Es un poco largo: como mucho 280 letras.', true); area.focus(); return; }
    if (capContando.has(p.id)) { capDecir('Se está enviando. Un momento…'); return; }
    ok.disabled = area.readOnly = true; capContando.add(p.id);
    let r = null;
    try { r = await api(`/api/peticiones/${p.id}/novedades`, { metodo: 'POST', cuerpo: { texto: t } }); } catch {}
    ok.disabled = area.readOnly = false; capContando.delete(p.id);
    if (r && r.estado === 201) {
      medias.enviado(t);   // si se salió, se volvió y se escribió otra cosa mientras se enviaba, eso se queda
      contar('capilla-novedad');
      if (!capSigueAqui(area, t, p.id)) { capRepintarDebajo(area); return; }
      capCierre('contar', '');
      return;
    }
    if (r && r.estado === 401) { capSesionCaducada(); return; }
    capDecir(r && r.estado === 429 ? 'Hoy ya has contado muchas veces. Mañana podrás seguir.' : CAP_FALLO_ENVIAR, true);
  }, true, 'capNovedadOk');
  hueco.replaceChildren(...[medias.nota, capCampo('capNovedad', '¿Cómo va?', area, 'Lo verán las mismas personas que tu petición, y les llegará un aviso.'),
    capEl('div', { clase: 'cap-pie-btns' }, ok, capBoton('Cancelar', () => { medias.olvidar(); volver(); }, false))].filter(Boolean));
  area.focus();
}
