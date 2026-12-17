// Cifrado del texto de peticiones y acciones de gracias (AES-GCM de 256 bits, con Web Crypto).
// La clave sale del secreto TEXTO_CLAVE del Worker: una contraseña larga (32 caracteres o más) que Juan
// genera y guarda en su gestor de contraseñas, que es su copia. Sin ella, el texto no se recupera nunca.
// Protege frente a copias o fugas de la base de datos; no frente a quien controle a la vez el código y la clave.

const MIN = 32;
const claves = new Map();   // secreto → clave ya importada (se calcula una vez)

export const hayClave = env => typeof env.TEXTO_CLAVE === 'string' && env.TEXTO_CLAVE.length >= MIN;

async function clave(env) {
  if (!hayClave(env)) throw new Error('sin-clave');
  if (!claves.has(env.TEXTO_CLAVE)) {
    const t = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', t.encode(env.TEXTO_CLAVE), 'HKDF', false, ['deriveKey']);
    claves.set(env.TEXTO_CLAVE, await crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: t.encode('la-palabra'), info: t.encode('texto-v1') },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']));
  }
  return claves.get(env.TEXTO_CLAVE);
}

const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// Devuelve 'v2.<iv>.<cifrado>' (en base64). El iv es aleatorio en cada llamada.
// «atado» dice de qué fila y campo es («peticion:7:texto»): va como «datos asociados» del cifrado, así que
// un texto copiado a otra fila no se puede leer allí. Sin «atado» se guarda en el formato antiguo, v1.
export async function cifrar(env, texto, atado) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const op = atado ? { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(atado) } : { name: 'AES-GCM', iv };
  const c = await crypto.subtle.encrypt(op, await clave(env), new TextEncoder().encode(texto));
  return `${atado ? 'v2' : 'v1'}.${b64(iv)}.${b64(c)}`;
}

export async function descifrar(env, guardado, atado) {
  const [v, iv, c] = String(guardado).split('.');
  if (!(v === 'v1' || (v === 'v2' && atado)) || !iv || !c) throw new Error('formato');
  const op = v === 'v2' ? { name: 'AES-GCM', iv: deB64(iv), additionalData: new TextEncoder().encode(atado) } : { name: 'AES-GCM', iv: deB64(iv) };
  const t = await crypto.subtle.decrypt(op, await clave(env), deB64(c));
  return new TextDecoder().decode(t);
}

export const esCifrado = s => typeof s === 'string' && /^v[12]\./.test(s);
// Lee un campo guardado: cifrado (v1 o v2) o, en filas antiguas, en claro. Si no se puede leer, null.
export async function leerCampo(env, guardado, atado) {
  if (guardado == null) return null;
  if (!esCifrado(guardado)) return guardado;
  try { return await descifrar(env, guardado, atado); } catch { return null; }
}
