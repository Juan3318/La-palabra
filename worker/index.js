// Servidor de la comunidad. Cloudflare solo llama a este código para /api/* (ver run_worker_first
// en wrangler.jsonc); cualquier otra dirección la sirven directamente los ficheros de la app.
import { bajas, bajasVistas, cambiarNombre, panel, cerrarSesionesDe, darDeBaja, decidir, miembros, resumen, solicitudes } from './admin.js';
import { darmeDeBaja } from './baja.js';
import { entrar, salir, salirTodos, yo } from './entrar.js';
import { familia } from './familia.js';
import { cambiar, darGracias, detalle, encenderVela, listar, publicar, retirar, velasVistas } from './peticiones.js';
import { paraTi, presente, visto } from './para-ti.js';
import { borrarGrupo, cambiarGrupo, crearGrupo, misGrupos } from './grupos.js';
import { JWKS_GOOGLE } from './google.js';
import { error } from './respuestas.js';
import { cerrarPeriodos } from './resumen.js';
import { comprobarOrigen } from './sesion.js';

// Cada ruta: método y dirección → función (request, env, jwks, parámetros).
const RUTAS = [
  ['POST', /^\/api\/entrar$/, (req, env, jwks) => entrar(req, env, jwks)],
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
  ['POST', /^\/api\/peticiones\/(\d+)\/vela$/, encenderVela],
  ['POST', /^\/api\/peticiones\/(\d+)\/visto$/, velasVistas],
  ['GET', /^\/api\/para-ti$/, paraTi],
  ['POST', /^\/api\/para-ti\/visto$/, visto],
  ['POST', /^\/api\/presente$/, presente],
];

// jwks se recibe como parámetro para que las pruebas puedan usar claves propias.
export function crearApp({ jwks }) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
      for (const [metodo, patron, accion] of RUTAS) {
        const m = url.pathname.match(patron);
        if (m && request.method === metodo) return comprobarOrigen(request) || accion(request, env, jwks, m.slice(1));
      }
      return error('no-existe', 404);
    },
    // Tarea programada (wrangler.jsonc → triggers): cada madrugada cierra los periodos terminados.
    async scheduled(_evento, env, ctx) {
      ctx.waitUntil(cerrarPeriodos(env, new Date()));
    },
  };
}

export default crearApp({ jwks: JWKS_GOOGLE });
