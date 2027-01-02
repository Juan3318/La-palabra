// Topes diarios por persona, para frenar abusos o errores (un móvil que repite una llamada sin parar).
// Como el de publicar (20 al día), pero para lo demás que escribe en la base de datos.
export const TOPES = { 'grupo-crear': 10, 'grupo-cambiar': 30, 'texto-cambiar': 30, presente: 20, novedad: 10, reaccion: 60, rosario: 60, novena: 6, 'rosario-nuevo': 6, 'hora-nueva': 6,
  // Publicar cuenta también lo retirado. Desde la séptima del día se publica igual, pero ya no suena en los móviles (T78).
  publicar: 20, 'avisar-publicar': 6, 'avisar-gracias': 6,
  // Este se apunta a quien recibe el aviso, no a quien pide entrar: al borrarse, su cuenta empezaría de cero (T133).
  'avisar-solicitud': 6,
  // El recordatorio de que alguien espera para entrar: uno al día (T143).
  'avisar-espera': 1 };

const hoy = () => new Date().toISOString().slice(0, 10);

// Suma uno y dice si aún está dentro del tope. Una sola orden: dos llamadas a la vez no se cuelan.
export async function pasaTope(env, usuarioId, accion) {
  const f = await env.DB.prepare(`INSERT INTO topes (usuario_id, accion, dia, n) VALUES (?, ?, ?, 1)
    ON CONFLICT (usuario_id, accion, dia) DO UPDATE SET n = n + 1 RETURNING n`).bind(usuarioId, accion, hoy()).first();
  return f.n <= TOPES[accion];
}

// Desde la tarea horaria: los días pasados ya no cuentan.
export async function limpiarTopes(env) {
  const ayer = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  await env.DB.prepare('DELETE FROM topes WHERE dia < ?').bind(ayer).run();
}
