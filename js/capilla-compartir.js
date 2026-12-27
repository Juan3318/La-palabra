/* capilla-compartir.js — Pedir oración y dar gracias en dos pasos, y Mis grupos (Fase 1B).
   Lo escrito vive en capBorrador mientras no se envía: si el envío falla, nada se pierde.
   Los grupos son solo de quien los crea; sirven para elegir rápido a quién va algo. */
'use strict';

const CAP_MAX = 280;
const capLargo = t => [...t.trim()].length;
let capBorrador = null;   // { estado, texto, para: {todos}|{grupo}|{personas}, anonima }: el que se está escribiendo
const capBorradores = {};   // uno por tipo: cambiar entre «Pedir oración» y «Dar gracias» no borra lo escrito

// Una casilla o un botón de radio con su texto, del tamaño de un dedo.
function capOpcion(tipo, nombre, id, texto, marcada, alCambiar, sub) {
  const i = capEl('input', { type: tipo, name: nombre, id }); i.checked = !!marcada;
  i.addEventListener('change', () => alCambiar(i.checked));
  return capEl('label', { clase: 'cap-casilla', for: id }, i,
    capEl('span', {}, texto, sub ? capEl('small', { clase: 'cap-opc-sub', texto: sub }) : null));
}
const capCampo = (id, etiqueta, control, ayuda) => capEl('div', { clase: 'campo' },
  capEl('label', { for: id, clase: 'cap-etiqueta', texto: etiqueta }), control, ayuda || null);

/* ---------- pedir oración / dar gracias ---------- */
CAP_PANTALLAS.pedir = d => {
  // «rosario»: convocar un Rosario viviente; los pasos 1 y 2 son los de pedir oración y hay un paso 3 (capilla-rosario.js).
  // «novena»: proponer una novena por una intención; sus pasos 3 (a quién se reza) y 4 (cuándo) están en capilla-novenas.js.
  const estado = ['gracias', 'rosario', 'novena'].includes(d.estado) ? d.estado : 'pide';
  capBorrador = capBorradores[estado] || (capBorradores[estado] = { estado, texto: '', para: { todos: true }, anonima: false });
  if (estado === 'rosario' && d.paso === 3) return rosConvocarPaso3(capBorrador);
  if (estado === 'novena' && d.paso === 3) return nvProponerAQuien(capBorrador);
  if (estado === 'novena' && d.paso === 4) return nvProponerPaso4(capBorrador);
  return d.paso === 2 ? capPedirPaso2(estado) : capPedirPaso1(estado);
};
const capTituloPedir = estado => ({ gracias: 'Dar gracias', rosario: 'Rezar un Rosario juntos', novena: 'Rezar una novena juntos' })[estado] || 'Pedir oración';
const capPasos = estado => estado === 'novena' ? 4 : estado === 'rosario' ? 3 : 2;
// Cambia de paso sin apilar otra entrada: el «atrás» del móvil sale de «Pedir»; «‹» vuelve al paso 1.
function capPaso(paso) {
  capNav.datos = { ...capNav.datos, paso }; capNav.foco = true;
  try { history.replaceState({ ...history.state, datos: capNav.datos }, ''); } catch {}
  pintarCapilla(); scrollTo(0, 0);
}

function capPedirPaso1(estado) {
  const b = capBorrador;
  const contador = capEl('p', { clase: 'cap-contador', id: 'capCuenta' });
  const area = capEl('textarea', { id: 'capTexto', rows: '5', 'aria-describedby': 'capCuenta' });
  area.value = b.texto;
  const contar = () => {
    const n = capLargo(area.value);
    contador.textContent = `${n} de ${CAP_MAX}`;
    contador.classList.toggle('cap-error', n > CAP_MAX);
    area.setAttribute('aria-invalid', String(n > CAP_MAX));
  };
  area.addEventListener('input', () => { b.texto = area.value; contar(); });
  contar();
  const seguir = () => {
    const n = capLargo(area.value);
    if (!n) { capDecir(estado === 'gracias' ? 'Escribe primero por qué das gracias.' : 'Escribe primero por qué quieres que recemos.', true); area.focus(); return; }
    if (n > CAP_MAX) { capDecir(`Es un poco largo: como mucho ${CAP_MAX} letras.`, true); area.focus(); return; }
    b.texto = area.value.trim(); capPaso(2);
  };
  return [
    capSubCab(capTituloPedir(estado)),
    capEl('p', { clase: 'cap-paso', texto: `Paso 1 de ${capPasos(estado)}` }),
    capCampo('capTexto', estado === 'gracias' ? '¿Por qué das gracias?' : '¿Por qué quieres que recemos?', area, contador),
    capEl('p', { clase: 'cap-opc-sub cap-tranquilo', texto: 'En el siguiente paso eliges quién lo ve y si va con tu nombre.' }),
    capMsg(),
    capEl('div', { clase: 'cap-pie-btns' }, capBoton('Siguiente', seguir, true, 'capSeguir')),
  ];
}

// La frase que dice, antes de enviar, quién lo verá y cómo.
function capResumen(b, grupos, familia) {
  const como = b.anonima ? 'sin tu nombre' : 'con tu nombre';
  if (b.para.todos) return { ok: true, texto: `Lo verá toda la familia, ${como}.` };
  if ('grupo' in b.para) {
    const g = grupos.find(x => x.id === b.para.grupo);
    if (!g) return { ok: false, texto: grupos.length ? 'Elige uno de tus grupos.' : 'Crea un grupo o elige otra opción.' };
    const n = g.miembros.length;
    if (!n) return { ok: false, texto: `Ya no queda nadie en «${g.nombre}». Pulsa «Cambiar» para añadir a alguien, o elige otra opción.` };
    return { ok: true, texto: n === 1 ? `Lo verá la persona de «${g.nombre}», ${como}.` : `Lo verán los ${n} de «${g.nombre}», ${como}.` };
  }
  const nombres = familia.filter(f => b.para.personas.includes(f.id)).map(f => f.nombre);
  if (!nombres.length) return { ok: false, texto: 'Elige al menos una persona.' };
  const lista = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
  return { ok: true, texto: nombres.length === 1 ? `Lo verá ${lista}, ${como}.` : `Lo verán ${nombres.length} personas: ${lista}, ${como}.` };
}
// A quién va, para decirlo en el cierre: «toda la familia», «Hermanos», Luis o «2 personas».
const capAQuien = (b, grupos, familia) => b.para.todos ? 'toda la familia'
  : 'grupo' in b.para ? `«${(grupos.find(g => g.id === b.para.grupo) || {}).nombre || 'tu grupo'}»`
  : (b.para.personas.length === 1 && (familia.find(f => f.id === b.para.personas[0]) || {}).nombre) || capPlural(b.para.personas.length, 'persona', 'personas');

function capPedirPaso2(estado) {
  const b = capBorrador;
  let grupos = [], familia = [];
  const resumen = capEl('p', { clase: 'cap-resumen', id: 'capResumen', 'aria-live': 'polite' });
  const enviar = estado === 'novena' ? capBoton('Siguiente', () => { if (capParaValido(b, grupos)) capPaso(3); }, true, 'capEnviar')
    : estado === 'rosario'
    ? capBoton('Siguiente', () => { if (capParaValido(b, grupos)) { const n = capInvitados(b, grupos, familia); if (n !== b.invitados) b.misterios = null; b.invitados = n; capPaso(3); } }, true, 'capEnviar')
    : capBoton('Enviar', () => capEnviar(estado, grupos, familia, enviar), true, 'capEnviar');
  const anon = capEl('p', { clase: 'cap-aviso-anon', texto: 'En un grupo pequeño, lo que escribes puede dar pistas de quién eres.' });
  const subGrupos = capEl('div', { clase: 'cap-sub-opc', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-opc-sub', texto: 'Un momento…' }));
  const subPersonas = capEl('div', { clase: 'cap-sub-opc', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-opc-sub', texto: 'Un momento…' }));
  const tipo = () => b.para.todos ? 'todos' : 'grupo' in b.para ? 'grupo' : 'personas';
  const actualizar = () => {
    subGrupos.hidden = tipo() !== 'grupo'; subPersonas.hidden = tipo() !== 'personas'; anon.hidden = !b.anonima;
    resumen.textContent = capResumen(b, grupos, familia).texto;
  };
  const pintarGruposDe = () => {
    subGrupos.removeAttribute('aria-busy');
    subGrupos.replaceChildren(
      // «Cambiar» es un botón aparte: tocar el grupo lo elige, no lo abre para editar.
      ...(grupos.length ? grupos.map(g => capEl('div', { clase: 'cap-grupo-fila' },
        capOpcion('radio', 'capGrupo', `capG${g.id}`, g.nombre, b.para.grupo === g.id,
          () => { b.para = { grupo: g.id }; actualizar(); }, capPlural(g.miembros.length, 'persona', 'personas')),
        capEl('button', { type: 'button', clase: 'btn cap-cambiar', texto: 'Cambiar', 'aria-label': `Cambiar el grupo «${g.nombre}»`, on: () => capIr('grupo', { id: g.id, volver: 'pedir' }) })))
        : [capEl('p', { clase: 'cap-opc-sub', texto: 'Aún no tienes grupos.' })]),
      capEl('button', { type: 'button', clase: grupos.length ? 'btn link' : 'btn primary cap-crear', texto: '+ Crear un grupo', on: () => capIr('grupo', { volver: 'pedir' }) }));
  };
  const pintarPersonas = () => {
    subPersonas.removeAttribute('aria-busy');
    const elegidas = () => b.para.personas || [];
    subPersonas.replaceChildren(...(familia.length ? familia.map(f => capOpcion('checkbox', 'capPersona', `capP${f.id}`, f.nombre, elegidas().includes(f.id), si => {
      const ids = elegidas().filter(x => x !== f.id); if (si) ids.push(f.id);
      b.para = { personas: ids }; actualizar();
    })) : [capEl('p', { clase: 'cap-opc-sub', texto: 'Aún no hay nadie más en La capilla.' })]));
  };
  const quien = (valor, texto) => capOpcion('radio', 'capQuien', `capQ-${valor}`, texto, tipo() === valor, () => {
    b.para = valor === 'todos' ? { todos: true } : valor === 'grupo' ? { grupo: grupos.length === 1 ? grupos[0].id : null } : { personas: [] };
    if (valor === 'grupo') pintarGruposDe();
    if (valor === 'personas') pintarPersonas();
    actualizar();
  });
  // Los grupos y la familia llegan del servidor; sin ellos, «Toda la familia» sigue sirviendo.
  Promise.all([api('/api/grupos').catch(() => null), api('/api/familia').catch(() => null)]).then(([g, f]) => {
    if (g && g.estado === 200) grupos = g.datos;
    if (f && f.estado === 200) familia = f.datos;
    pintarGruposDe(); pintarPersonas(); actualizar();
  });
  const nodos = [
    capSubCab(capTituloPedir(estado), () => capPaso(1)),
    capEl('p', { clase: 'cap-paso', texto: `Paso 2 de ${capPasos(estado)}` }),
    capEl('blockquote', { clase: 'cap-cita', texto: b.texto }),
    capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿Quién lo ve?' }),
      quien('todos', 'Toda la familia'), quien('grupo', 'Uno de mis grupos'), subGrupos, quien('personas', 'Elegir personas'), subPersonas),
    capEl('fieldset', { clase: 'cap-opciones' }, capEl('legend', { texto: '¿Con tu nombre?' }),
      capOpcion('radio', 'capNombre', 'capConNombre', 'Con mi nombre', !b.anonima, () => { b.anonima = false; actualizar(); }),
      capOpcion('radio', 'capNombre', 'capSinNombre', 'Sin mi nombre', b.anonima, () => { b.anonima = true; actualizar(); }),
      anon),
    capMsg(),
    // Fijo encima de la barra de abajo: el resumen y «Enviar» siempre a la vista.
    capEl('div', { clase: 'cap-pie-fijo' }, resumen, capEl('div', { clase: 'cap-pie-btns' }, enviar)),
  ];
  actualizar();
  return nodos;
}

// ¿Está bien elegido a quién va? Si no, lo dice.
function capParaValido(b, grupos) {
  const ok = capResumen(b, grupos, []);
  if ('grupo' in b.para && !ok.ok) { capDecir(ok.texto, true); return false; }
  if (b.para.personas && !b.para.personas.length) { capDecir('Elige al menos una persona.', true); return false; }
  return true;
}
// Cuántas personas lo verán, contando a quien lo escribe.
const capInvitados = (b, grupos, familia) => 1 + (b.para.todos ? familia.length
  : 'grupo' in b.para ? ((grupos.find(g => g.id === b.para.grupo) || {}).miembros || []).length : b.para.personas.length);

async function capEnviar(estado, grupos, familia, boton) {
  const b = capBorrador;
  if (!capParaValido(b, grupos)) return;
  boton.disabled = true;
  let r = null;
  try { r = await api('/api/peticiones', { metodo: 'POST', cuerpo: { estado, texto: b.texto, para: b.para, anonima: b.anonima } }); } catch {}
  boton.disabled = false;
  if (r && r.estado === 201) {
    contar(estado === 'gracias' ? 'capilla-dar-gracias' : 'capilla-pedir');
    const quien = capAQuien(b, grupos, familia), todos = !!b.para.todos;
    const texto = estado === 'gracias' ? (todos ? '' : `Compartido con ${quien}. Tu alegría ya es también la suya.`)   // a toda la familia ya lo dice la frase del cierre
      : `Se lo has confiado a ${quien}. Descansa: está en buenas manos.`;
    capBorrador = capBorradores[estado] = null;
    // El cierre ocupa el sitio del formulario: «atrás» vuelve a la entrada, no a un formulario vacío.
    capCierre(estado === 'gracias' ? 'gracias' : 'pedir', texto, { rato: 0, ofrecerAvisos: estado === 'pide', ...(todos ? {} : { base: '' }) });
    // Solo las intenciones de otros: rezar «por lo que pide la familia» tiene que ser verdad.
    if (estado === 'pide') api('/api/rato').then(x => capCierreRato(x.estado === 200 ? x.datos.intenciones.filter(i => !i.mia).length : 0)).catch(() => {});
    return;
  }
  if (r && r.estado === 401) { capSesionCaducada(); return; }
  if (r && r.estado === 429) { capDecir('Por hoy ya has compartido bastante. Podrás hacerlo de nuevo mañana; lo escrito sigue aquí.', true); return; }
  capDecir('No se ha podido enviar. Inténtalo de nuevo.', true);
}

/* ---------- Mis grupos ---------- */
CAP_PANTALLAS.grupos = () => {
  const hueco = capEl('div', { clase: 'cap-lista', 'aria-busy': 'true' }, capEl('p', { clase: 'cap-estado', texto: 'Un momento…' }));
  const cargar = async () => {
    const grupos = await capTraer('/api/grupos', hueco, cargar);
    if (!grupos) return;
    hueco.removeAttribute('aria-busy');
    hueco.replaceChildren(...(grupos.length ? grupos.map(g => capEl('button', { type: 'button', clase: 'cap-puerta', on: () => capIr('grupo', { id: g.id }) },
      capEl('span', { clase: 'cap-puerta-txt' }, capEl('b', { texto: g.nombre }), capEl('span', { clase: 'cap-puerta-sub', texto: capPlural(g.miembros.length, 'persona', 'personas') })),
      capEl('span', { 'aria-hidden': 'true', clase: 'adm-flecha', texto: '›' })))
      : [capEl('p', { clase: 'cap-vacio', texto: 'Aún no tienes grupos.' })]));
  };
  cargar();
  return [
    capSubCab('Mis grupos'),
    capEl('p', { clase: 'cap-intro', texto: 'Solo los ves tú. Sirven para elegir rápido a quién va lo que compartes.' }),
    capMsg(),
    capBoton('+ Nuevo grupo', () => capIr('grupo', {}), true, 'capNuevoGrupo'),
    hueco,
  ];
};

CAP_PANTALLAS.grupo = d => {
  const nuevo = !d.id;
  const cab = capSubCab(nuevo ? 'Nuevo grupo' : 'Un grupo');
  const nombre = capEl('input', { id: 'capGrupoNombre', type: 'text', autocomplete: 'off', placeholder: 'Por ejemplo, Hermanos' });
  const personas = capEl('fieldset', { clase: 'cap-opciones', 'aria-busy': 'true' }, capEl('legend', { texto: 'Quiénes están' }), capEl('p', { clase: 'cap-opc-sub', texto: 'Un momento…' }));
  const elegidas = new Set();
  const guardar = capBoton(nuevo ? 'Guardar' : 'Guardar los cambios', () => capGuardarGrupo(d, nombre, elegidas, guardar), true, 'capGuardarGrupo');
  const borrar = nuevo ? null : capBoton('Borrar el grupo', () => capBorrarGrupo(d, nombre.value), false, 'capBorrarGrupo');
  const cargar = async () => {
    const familia = await capTraer('/api/familia', personas, cargar);
    if (!familia) return;
    if (!nuevo) {
      const grupos = await capTraer('/api/grupos', personas, cargar);
      if (!grupos) return;
      const g = grupos.find(x => x.id === d.id);
      if (!g) { personas.replaceChildren(capEl('p', { clase: 'cap-vacio', texto: 'Esto ya no está en La capilla.' })); return; }
      cab.querySelector('h1').textContent = g.nombre;
      nombre.value = g.nombre; g.miembros.forEach(id => elegidas.add(id));
    }
    personas.removeAttribute('aria-busy');
    // .filter(Boolean): replaceChildren pintaría un nulo como el texto «null».
    personas.replaceChildren(...[capEl('legend', { texto: 'Quiénes están' }),
      familia.length ? capEl('p', { clase: 'cap-opc-sub cap-pista-grupo', texto: 'Marca para añadir a alguien y desmarca para quitarle.' }) : null,
      ...(familia.length ? familia.map(f => capOpcion('checkbox', 'capMiembro', `capM${f.id}`, f.nombre, elegidas.has(f.id), si => { si ? elegidas.add(f.id) : elegidas.delete(f.id); }))
        : [capEl('p', { clase: 'cap-opc-sub', texto: 'Aún no hay nadie más en La capilla.' })])].filter(Boolean));
  };
  cargar();
  const nota = capEl('p', { clase: 'cap-nota-grupo', texto: nuevo
    ? 'Solo lo ves tú: nadie sabe que está en este grupo.'
    : 'Solo lo ves tú: nadie sabe que está en este grupo. Los cambios valen para lo que compartas a partir de ahora; lo ya enviado sigue llegando a las mismas personas.' });
  return [cab, capCampo('capGrupoNombre', 'Nombre del grupo', nombre), personas, nota, capMsg(),
    capEl('div', { clase: 'cap-pie-btns' }, guardar, borrar)];
};

async function capGuardarGrupo(d, campo, elegidas, boton) {
  const nombre = campo.value.trim();
  if (!nombre) { capDecir('Ponle un nombre al grupo.', true); campo.focus(); return; }
  if ([...nombre].length > 40) { capDecir('El nombre es un poco largo: como mucho 40 letras.', true); campo.focus(); return; }
  if (!elegidas.size) { capDecir('Elige al menos una persona.', true); return; }
  boton.disabled = true;
  let r = null;
  const cuerpo = { nombre, miembros: [...elegidas] };
  try { r = await api(d.id ? `/api/grupos/${d.id}` : '/api/grupos', { metodo: d.id ? 'PATCH' : 'POST', cuerpo }); } catch {}
  boton.disabled = false;
  if (r && (r.estado === 200 || r.estado === 201)) {
    // Si venía de «Pedir oración», el grupo nuevo queda elegido.
    if (d.volver === 'pedir' && capBorrador && r.datos && r.datos.id) capBorrador.para = { grupo: r.datos.id };
    capNav.aviso = 'Grupo guardado.';
    capAtras();
    return;
  }
  if (r && r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return; }
  capDecir('No se ha podido guardar. Inténtalo de nuevo.', true);
}

async function capBorrarGrupo(d, nombre) {
  if (!await capConfirmar(`¿Borrar el grupo «${nombre || 'sin nombre'}»?`,
    'Solo se borra el grupo. Lo que ya compartiste con él sigue llegando a las mismas personas.', 'Borrar el grupo')) return;
  let r = null;
  try { r = await api(`/api/grupos/${d.id}`, { metodo: 'DELETE' }); } catch {}
  if (r && (r.estado === 204 || r.estado === 404)) { capNav.aviso = 'Grupo borrado.'; capAtras(); return; }
  if (r && r.estado === 401) { cap.vista = 'volver'; pintarCapilla(); return; }
  capDecir('No se ha podido borrar. Inténtalo de nuevo.', true);
}

// «Más» → «Mis grupos»: abre La capilla y va derecho a la lista.
// Desde el perfil, «atrás» vuelve al perfil (Juan, 23 dic): se marca el paso que queda debajo y,
// si La capilla estaba cerrada, Mis grupos ocupa su primer paso, para que un «atrás» baste.
async function abrirMisGrupos() {
  const desdeAjustes = $('#perfil').open;
  // Cerrar deshace su paso del historial; cerrarPantallasMas espera a que termine antes de apilar La capilla.
  if (!await cerrarMasParaCapilla()) return;
  if (desdeAjustes) try { history.replaceState({ ...(history.state || {}), volverPerfil: 1 }, ''); } catch {}
  const estabaAbierta = cap.abierta;
  if (!estabaAbierta) await abrirCapilla();
  if (!cap.abierta || cap.vista !== 'miembro') return;   // o se ha salido mientras contestaba el servidor
  if (desdeAjustes && !estabaAbierta) capSustituir('grupos'); else capIr('grupos');
}
