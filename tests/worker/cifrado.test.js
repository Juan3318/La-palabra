import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { cifrar, descifrar, hayClave } from '../../worker/cifrado.js';

describe('cifrado del texto', () => {
  it('lo cifrado se descifra igual, emojis incluidos', async () => {
    expect(await descifrar(env, await cifrar(env, 'Por mi padre 🙏'))).toBe('Por mi padre 🙏');
  });

  it('cada vez da un resultado distinto y ninguno deja ver el texto', async () => {
    const a = await cifrar(env, 'Por mi padre'), b = await cifrar(env, 'Por mi padre');
    expect(a).not.toBe(b);
    expect(a.startsWith('v1.')).toBe(true);
    expect(a).not.toContain('padre'); expect(b).not.toContain('padre');
  });

  it('con otra clave no se puede descifrar', async () => {
    const guardado = await cifrar(env, 'secreto');
    await expect(descifrar({ TEXTO_CLAVE: 'x'.repeat(48) }, guardado)).rejects.toThrow();
  });

  it('sin clave o con una clave corta no hay cifrado', () => {
    expect(hayClave({})).toBe(false);
    expect(hayClave({ TEXTO_CLAVE: 'corta' })).toBe(false);
    expect(hayClave(env)).toBe(true);
  });
});
