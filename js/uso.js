/* uso.js — Recuento anónimo de uso con GoatCounter (sin cookies), para saber qué partes de la app se usan.
   Solo se envía el nombre de una acción de la lista fija USO_ACCIONES: nunca textos escritos,
   nombres, intenciones ni nada de lo que se guarda en el móvil.
   Solo cuenta en la web publicada (en local y en las pruebas no se envía nada) y con conexión.
   Cada acción se cuenta una vez por apertura de la app: el panel dice «en cuántas visitas se usó».
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const USO_URL = 'https://lapalabrs.goatcounter.com/count';
const USO_ACCIONES = new Set([
  'leer', 'escuchar', 'orar-2', 'orar-5', 'orar-10', 'orar-noche', 'orar-terminada',
  'rosario', 'rosario-terminado', 'letanias', 'novena', 'compartir', 'compartir-whatsapp', 'guardar', 'copia',
  'evento-nuevo', 'evento-editado', 'evento-compartido', 'evento-recibido', 'santo-guardado', 'intencion-nueva', 'intencion-gracias',
  // La capilla: solo que la acción ocurrió, nunca qué se pidió, por quién ni quién lo hizo.
  'capilla', 'capilla-solicitud', 'capilla-pedir', 'capilla-dar-gracias', 'capilla-respuesta', 'capilla-vela', 'capilla-presente',
  'capilla-novedad', 'capilla-reaccion', 'capilla-whatsapp', 'capilla-novena-unirme', 'capilla-novena-proponer',
  'capilla-rosario-convocar', 'capilla-hora-convocar', 'capilla-hora-rezar', 'capilla-avisos-activar',
  // «A solas con Él»: solo que se ha abierto. Nunca la opción elegida, ni si se ha escrito, ni si se ha terminado.
  'a-solas',
]);
// Dónde se cuenta: la dirección nueva y la antigua (mientras siga abierta). En local y en las pruebas, nada.
const USO_SITIOS = new Set(['lapalabradehoy.org', 'juan3318.github.io']);
const usoHecho = new Set();

function usoActivo() {
  if (navigator.onLine === false) return false;
  if (USO_SITIOS.has(location.hostname)) return true;
  try { return localStorage.getItem('pl-uso-prueba') === '1'; } catch { return false; }   // solo para las pruebas
}
function usoEnviar(params) {
  const url = USO_URL + '?' + new URLSearchParams({ ...params, rnd: Math.random().toString(36).slice(2) });
  try { if (!(navigator.sendBeacon && navigator.sendBeacon(url))) fetch(url, { mode: 'no-cors', keepalive: true }).catch(() => {}); } catch {}
}
/* Una visita: separa quien la tiene instalada como app de quien entra por el navegador */
function contarVisita() {
  if (!usoActivo()) return;
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  usoEnviar({ p: instalada ? '/instalada' : '/navegador', t: 'La Palabra de hoy' });
}
/* Una acción de la lista (un evento en el panel de GoatCounter) */
function contar(accion) {
  if (!USO_ACCIONES.has(accion) || usoHecho.has(accion) || !usoActivo()) return;
  usoHecho.add(accion);
  usoEnviar({ p: accion, t: accion, e: 'true' });
}
