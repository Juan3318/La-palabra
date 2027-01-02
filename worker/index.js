// Servidor de la comunidad. Cloudflare solo llama a este código para /api/* (ver run_worker_first
// en wrangler.jsonc); cualquier otra dirección la sirven directamente los ficheros de la app.
import { bajas, bajasVistas, cambiarNombre, copia, panel, cerrarSesionesDe, darDeBaja, decidir, miembros, resumen, solicitudes, limpiarAvisosAdmin } from './admin.js';
import { darmeDeBaja } from './baja.js';
import { entrar, salir, salirTodos, yo } from './entrar.js';
import { familia } from './familia.js';
import { cambiar, darGracias, seguir, detalle, encenderVela, listar, publicar, retirar, vista, recifrar } from './peticiones.js';
import { contarNovedad, cambiarNovedad, reaccionar } from './novedades.js';
import { presente } from './para-ti.js';
import { entrada, vistaEntrada } from './capilla.js';
import { rato, velasPorTodas, ofrecido } from './rato.js';
import { avisarVisperas, listar as listarNovenas, ponerIntencion as ponerIntencionNovena, proponer as proponerNovena, quitarIntencion as quitarIntencionNovena, unirme as unirmeNovena } from './novenas.js';
import { limpiarIntencionesSolas, quitar as quitarNovena } from './novenas-solas.js';
import { quitar as quitarRosario } from './rosarios-quitar.js';
import { avisarIntenciones } from './intenciones-nuevas.js';
import { avisarUniones, cambiarMisterio, alargar, cerrarVencidos, convocar, pedirAyuda, plazoPrevisto, listar as listarRosarios, otro, ponerIntencion, quitarIntencion, rezado, unirse, ver as verRosario } from './rosarios.js';
import * as horas from './horas.js';
import { limpiarTopes } from './topes.js';
import { borrarGrupo, cambiarGrupo, crearGrupo, misGrupos } from './grupos.js';
import { JWKS_GOOGLE } from './google.js';
import { avisarEspera, clave, desuscribir, enviarPendientes, preferencia, prueba, suscribir } from './avisos.js';
import { error } from './respuestas.js';
import { cerrarPeriodos } from './resumen.js';
import { pasoCopia, vigilarCopia } from './copia.js';
import { comprobarOrigen } from './sesion.js';
import { salud } from './salud.js';

// Cada ruta: método y dirección → función (request, env, jwks, parámetros, ctx).
export const RUTAS = [
  ['POST', /^\/api\/entrar$/, (req, env, jwks, _p, ctx) => entrar(req, env, jwks, ctx)],
  ['GET', /^\/api\/salud$/, salud],
  ['GET', /^\/api\/yo$/, yo],
  ['POST', /^\/api\/salir$/, salir],
  ['POST', /^\/api\/salir-todos$/, salirTodos],
  ['DELETE', /^\/api\/yo$/, darmeDeBaja],
  ['GET', /^\/api\/admin\/solicitudes$/, solicitudes],
  ['POST', /^\/api\/admin\/solicitudes\/(\d+)\/(aprobar|rechazar)$/, decidir],
  ['GET', /^\/api\/admin\/miembros$/, miembros],
  ['DELETE', /^\/api\/admin\/miembros\/(\d+)$/, darDeBaja],
  ['PATCH', /^\/api\/admin\/miembros\/(\d+)$/, cambiarNombre],
  ['POST', /^\/api\/admin\/miembros\/(\d+)\/cerrar-sesiones$/, cerrarSesionesDe],
  ['GET', /^\/api\/admin\/resumen$/, resumen],
  ['GET', /^\/api\/admin\/copia$/, copia],
  ['GET', /^\/api\/admin\/panel$/, panel],
  ['GET', /^\/api\/admin\/bajas$/, bajas],
  ['POST', /^\/api\/admin\/bajas\/vistas$/, bajasVistas],
  ['GET', /^\/api\/familia$/, familia],
  ['GET', /^\/api\/grupos$/, misGrupos],
  ['POST', /^\/api\/grupos$/, crearGrupo],
  ['PATCH', /^\/api\/grupos\/(\d+)$/, cambiarGrupo],
  ['DELETE', /^\/api\/grupos\/(\d+)$/, borrarGrupo],
  ['GET', /^\/api\/peticiones$/, listar],
  ['POST', /^\/api\/peticiones$/, publicar],
  ['GET', /^\/api\/peticiones\/(\d+)$/, detalle],
  ['PATCH', /^\/api\/peticiones\/(\d+)$/, cambiar],
  ['DELETE', /^\/api\/peticiones\/(\d+)$/, retirar],
  ['POST', /^\/api\/peticiones\/(\d+)\/gracias$/, darGracias],
  ['POST', /^\/api\/peticiones\/(\d+)\/seguir$/, seguir],
  ['POST', /^\/api\/peticiones\/(\d+)\/vela$/, encenderVela],
  ['POST', /^\/api\/peticiones\/(\d+)\/vista$/, vista],
  ['POST', /^\/api\/peticiones\/(\d+)\/novedades$/, contarNovedad],
  ['PATCH', /^\/api\/novedades\/(\d+)$/, cambiarNovedad],
  ['PUT', /^\/api\/reacciones$/, reaccionar],
  ['GET', /^\/api\/capilla$/, entrada],
  ['POST', /^\/api\/capilla\/vista$/, vistaEntrada],
  ['GET', /^\/api\/rosarios$/, listarRosarios],
  ['GET', /^\/api\/rosarios\/plazo$/, plazoPrevisto],
  ['POST', /^\/api\/rosarios$/, convocar],
  ['GET', /^\/api\/rosarios\/(\d+)$/, verRosario],
  ['DELETE', /^\/api\/rosarios\/(\d+)$/, quitarRosario],
  ['POST', /^\/api\/rosarios\/(\d+)\/unirse$/, unirse],
  ['POST', /^\/api\/rosarios\/(\d+)\/misterio$/, cambiarMisterio],
  ['POST', /^\/api\/rosarios\/(\d+)\/otro$/, otro],
  ['POST', /^\/api\/rosarios\/(\d+)\/rezado$/, rezado],
  ['PUT', /^\/api\/rosarios\/(\d+)\/intencion$/, ponerIntencion],
  ['DELETE', /^\/api\/rosarios\/(\d+)\/intencion$/, quitarIntencion],
  ['POST', /^\/api\/rosarios\/(\d+)\/ayuda$/, pedirAyuda],
  ['POST', /^\/api\/rosarios\/(\d+)\/alargar$/, alargar],
  ['GET', /^\/api\/horas$/, horas.listar],
  ['POST', /^\/api\/horas$/, horas.convocar],
  ['GET', /^\/api\/horas\/(\d+)$/, horas.ver],
  ['DELETE', /^\/api\/horas\/(\d+)$/, horas.quitar],
  ['POST', /^\/api\/horas\/(\d+)\/unirse$/, horas.unirse],
  ['DELETE', /^\/api\/horas\/(\d+)\/unirse$/, horas.unirse],
  ['POST', /^\/api\/horas\/(\d+)\/presente$/, horas.presente],
  ['PUT', /^\/api\/horas\/(\d+)\/intencion$/, horas.intencion],
  ['DELETE', /^\/api\/horas\/(\d+)\/intencion$/, horas.intencion],
  ['GET', /^\/api\/rato$/, rato],
  ['POST', /^\/api\/rato\/velas$/, velasPorTodas],
  ['GET', /^\/api\/novenas$/, listarNovenas],
  ['POST', /^\/api\/novenas$/, proponerNovena],
  ['DELETE', /^\/api\/novenas\/([a-z0-9-]+)$/, quitarNovena],
  ['POST', /^\/api\/novenas\/([a-z0-9-]+)\/unirme$/, unirmeNovena],
  ['PUT', /^\/api\/novenas\/([a-z0-9-]+)\/intencion$/, ponerIntencionNovena],
  ['DELETE', /^\/api\/novenas\/([a-z0-9-]+)\/intencion$/, quitarIntencionNovena],
  ['POST', /^\/api\/rosario\/ofrecido$/, ofrecido],
  ['POST', /^\/api\/presente$/, presente],
  ['GET', /^\/api\/avisos\/clave$/, clave],
  ['POST', /^\/api\/avisos\/suscripcion$/, suscribir],
  ['DELETE', /^\/api\/avisos\/suscripcion$/, desuscribir],
  ['GET', /^\/api\/avisos\/preferencia$/, preferencia],
  ['PUT', /^\/api\/avisos\/preferencia$/, preferencia],
  ['POST', /^\/api\/avisos\/prueba$/, prueba],
];

// jwks se recibe como parámetro para que las pruebas puedan usar claves propias.
export function crearApp({ jwks }) {
  return {
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
      for (const [metodo, patron, accion] of RUTAS) {
        const m = url.pathname.match(patron);
        if (m && request.method === metodo) return comprobarOrigen(request) || accion(request, env, jwks, m.slice(1), ctx);
      }
      return error('no-existe', 404);
    },
    // Tareas programadas (wrangler.jsonc → triggers): cada madrugada se cierran los periodos terminados;
    // un poco después se hace la copia de seguridad;
    // cada hora sale lo que esperaba del silencio nocturno (solo a partir de las 8:00 de Madrid).
    async scheduled(evento, env, ctx) {
      if (evento.cron === '17 3 * * *') ctx.waitUntil(cerrarPeriodos(env, new Date()));
      else if (evento.cron === '47-50 3 * * *') ctx.waitUntil(pasoCopia(env));
      else if (evento.cron === '20,50 6-20 * * *') ctx.waitUntil(horas.avisarPronto(env));
      else ctx.waitUntil(Promise.all([vigilarCopia(env), enviarPendientes(env), avisarEspera(env).catch(e => console.warn('espera', e && e.message)), recifrar(env), limpiarTopes(env), limpiarAvisosAdmin(env), avisarUniones(env), avisarIntenciones(env).catch(e => console.warn('intenciones', e && e.message)), cerrarVencidos(env), horas.cerrarHoras(env), avisarVisperas(env), limpiarIntencionesSolas(env)]));
    },
  };
}

export default crearApp({ jwks: JWKS_GOOGLE });
