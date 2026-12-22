// Respuestas de la API: siempre JSON y nunca guardadas en caché (ni en el móvil ni por el camino),
// porque lo de la comunidad es privado y cambia.

export function json(datos, estado = 200, cabeceras = {}) {
  return new Response(datos === null ? null : JSON.stringify(datos), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabeceras },
  });
}

// Error con un código corto que la app sabe interpretar, p. ej. { error: 'sin-sesion' }.
export const error = (codigo, estado) => json({ error: codigo }, estado);
