/* capilla-reposo.js — Las peticiones que llevan tiempo abiertas.
   A los 14 días sin novedades se pregunta a su autor «¿Seguimos rezando por esto?»; 7 días después, sin
   respuesta, la petición queda en reposo: solo la ve él. Quién y cuándo lo decide el servidor
   (worker/peticiones.js); aquí solo se pinta. Nunca se avisa ni se reprocha que no se haya contestado.
   Diseño: docs/superpowers/specs/2026-12-26-peticiones-en-reposo-design.md */
'use strict';

// «Sí, seguid rezando» (cierre «sigue») y «Volver a compartirla» (cierre «vuelve»): el servidor hace lo mismo en los dos.
async function capSeguir(p, cierre, boton) {
  boton.disabled = true;
  let r = null;
  try { r = await api(`/api/peticiones/${p.id}/seguir`, { metodo: 'POST', cuerpo: {} }); } catch {}
  boton.disabled = false;
  if (r && r.estado === 200) { capCierre(cierre, ''); return; }
  if (r && r.estado === 401) { capSesionCaducada(); return; }
  capDecir('No se ha podido guardar. Inténtalo de nuevo.', true);
}
const capBotonRetirar = on => capEl('button', { type: 'button', clase: 'btn cap-peligro', texto: 'Retirarla', on });

// «Lo pediste el 16 de diciembre. 3 personas han encendido una vela por ti, y siguen encendidas.» Sin velas, no se dice cuántas hay.
function capPreguntaTxt(p, personas) {
  const dia = new Date(p.creada_en).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
  return `Lo pediste el ${dia}.` + (personas ? ` ${capPlural(personas, 'persona ha encendido', 'personas han encendido')} una vela por ti, y ${personas === 1 ? 'sigue encendida' : 'siguen encendidas'}.` : '');
}

// La pregunta. En la entrada lleva el texto de la petición y su propio hueco de avisos; dentro de la petición ya están.
function capPregunta(p, { entrada = false, conGracias = false } = {}) {
  const acciones = capEl('div', { clase: 'cap-mias-acc' });
  const gracias = () => capFormGracias(p, acciones, botones);
  const botones = () => {
    const si = capBoton('Sí, seguid rezando', () => capSeguir(p, 'sigue', si), true, 'capSeguir');
    acciones.replaceChildren(si,
      capBoton('Dar gracias', entrada ? () => capIr('detalle', { id: p.id, gracias: true }) : gracias, false),
      capBotonRetirar(() => (entrada ? capRetirar(p, retirada) : capRetirar(p))));
  };
  const caja = capEl('section', { clase: 'cap-pregunta', 'aria-labelledby': 'capPreguntaT' },
    capEl('h2', { clase: 'cap-h2', id: 'capPreguntaT', texto: '¿Seguimos rezando por esto?' }),
    entrada ? capEl('p', { clase: 'cap-texto', texto: `«${p.texto}»` }) : null,
    capEl('p', { clase: 'cap-opc-sub', texto: capPreguntaTxt(p, p.velas) }),
    capEl('p', { clase: 'cap-opc-sub cap-si-dices', texto: `Si dices que sí, ${p.velas ? 'quien ya encendió una vela por ti leerá en La capilla que pides seguir rezando y podrá encender otra.' : 'tu petición sigue en La capilla, para que recen por ella.'}${p.sin_nombre ? ' Seguirá sin tu nombre.' : ''} No hace falta que contestes hoy.` }),
    entrada ? capMsg() : null,
    acciones);
  // Retirada desde la entrada: se dice aquí mismo, sin salir de La capilla.
  const retirada = () => {
    caja.removeAttribute('aria-labelledby'); caja.tabIndex = -1;
    caja.replaceChildren(capEl('p', { clase: 'cap-opc-sub', texto: 'Se ha retirado.' })); caja.focus();
  };
  botones();
  if (conGracias) requestAnimationFrame(gracias);   // el formulario pide el foco: primero tiene que estar en la pantalla
  return caja;
}

// La ficha de una petición en reposo: volver a compartirla o dar gracias. «Retirarla» sigue al final de la pantalla.
function capEnReposo(p) {
  const acciones = capEl('div', { clase: 'cap-mias-acc' });
  const botones = () => {
    const otra = capBoton('Volver a compartirla', () => capSeguir(p, 'vuelve', otra), true, 'capSeguir');
    acciones.replaceChildren(otra, capBoton('Dar gracias', () => capFormGracias(p, acciones, botones), false));
  };
  botones();
  return capEl('section', { clase: 'cap-pregunta', 'aria-labelledby': 'capPreguntaT' },
    capEl('h2', { clase: 'cap-h2', id: 'capPreguntaT', texto: 'En reposo' }),
    capEl('p', { clase: 'cap-opc-sub', texto: `Ahora solo la ves tú${p.velas ? ', con sus velas' : ''}. Si quieres, volvemos a rezar por ella.` }),
    capEl('p', { clase: 'cap-opc-sub cap-si-dices', texto: `Si la vuelves a compartir, la verán otra vez quienes la veían.${p.velas ? ' Quien ya encendió una vela leerá que pides seguir rezando y podrá encender otra.' : ''}${p.sin_nombre ? ' Seguirá sin tu nombre.' : ''}` }),
    acciones);
}

// En «Mías», al final y aparte.
const capListaReposo = lista => capEl('section', { clase: 'cap-reposo', 'aria-labelledby': 'capReposoT' },
  capEl('h2', { clase: 'cap-h2', id: 'capReposoT', texto: 'En reposo' }),
  capEl('p', { clase: 'cap-opc-sub', texto: 'Ahora solo las ves tú. Puedes volver a compartirlas cuando quieras.' }),
  ...lista.map(p => capTarjeta(p)));
