"""Música de fondo: el Canon de Pachelbel (dominio público) tocado con un órgano sintetizado y eco de iglesia.

Uso: python3 scripts/video-presentacion/musica.py [segundos] [fichero.wav]   (por defecto, 120 s en trabajo/organo.wav)

No usa ninguna grabación: cada nota se construye sumando ondas (los «armónicos» de un tubo de órgano),
y la resonancia de la nave se imita mezclando el sonido con un ruido que se apaga en unos 4 segundos.
Así no hay derechos de autor de por medio.
"""
import os, sys, wave
import numpy as np

SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trabajo')
SR = 32000          # muestras por segundo
TEMPO = 2.6         # segundos por acorde

def hz(midi):
    """Frecuencia de una nota a partir de su número MIDI (69 = La de 440 Hz)."""
    return 440 * 2 ** ((midi - 69) / 12)

# Bajo y acordes del Canon, y la melodía de la primera variación
BAJO = [50, 45, 47, 42, 43, 38, 43, 45]            # Re La Si Fa# Sol Re Sol La
ACORDES = [[62, 66, 69], [61, 64, 69], [62, 66, 71], [61, 66, 69], [59, 62, 67], [57, 62, 66], [59, 62, 67], [61, 64, 69]]
MELODIA = [78, 76, 74, 73, 71, 69, 71, 73]         # Fa# Mi Re Do# Si La Si Do#
# Registros del órgano: (armónico, intensidad)
FLAUTADO = [(1, 1), (2, .45), (3, .18), (4, .2), (6, .06), (8, .05)]
BOURDON = [(.5, .6), (1, 1), (3, .12)]


def main(duracion_min, destino):
    vueltas = max(2, int(np.ceil((duracion_min - 6) / (TEMPO * 8))))
    dur = TEMPO * 8 * vueltas + 6
    n_total = int(SR * dur)
    out = np.zeros(n_total)

    def tubo(m, ini, lar, vol, registro):
        i = int(ini * SR); n = int((lar + .35) * SR); t = np.arange(n) / SR
        env = np.minimum(t / .07, 1) * np.clip((lar + .35 - t) / .35, 0, 1)   # entrada suave y apagado
        f = hz(m); s = np.zeros(n)
        for h, a in registro:
            s += a * np.sin(2 * np.pi * f * h * t * (1 + .0008 * np.sin(2 * np.pi * .9 * t)))
        j = min(n_total, i + n); out[i:j] += vol * (s * env)[:j - i]

    for v in range(vueltas):
        for k in range(8):
            t0 = v * TEMPO * 8 + k * TEMPO
            tubo(BAJO[k] - 12, t0, TEMPO, .55, BOURDON)
            for m in ACORDES[k]:
                tubo(m - 12, t0, TEMPO, .22, FLAUTADO)
            if v >= 1:
                tubo(MELODIA[k], t0, TEMPO * .98, .32 if v < vueltas - 1 else .26, FLAUTADO)

    # Resonancia de iglesia: respuesta al impulso sintética de unos 4 s, aplicada con la FFT
    L = int(4.5 * SR); t = np.arange(L) / SR; rng = np.random.default_rng(7)
    ir = rng.standard_normal(L) * np.exp(-t / 1.1)
    ir[:int(.02 * SR)] *= np.linspace(0, 1, int(.02 * SR)); ir /= np.sqrt(np.sum(ir ** 2))
    M = 1 << int(np.ceil(np.log2(n_total + L)))
    wet = np.fft.irfft(np.fft.rfft(out, M) * np.fft.rfft(ir, M), M)[:n_total]
    mix = .55 * out / np.max(np.abs(out)) + .75 * wet / np.max(np.abs(wet))
    T = np.arange(n_total) / SR
    mix *= np.clip(T / 2.5, 0, 1) * np.clip((dur - T) / 5, 0, 1)
    mix = mix / np.max(np.abs(mix)) * .85
    st = np.stack([mix, .85 * mix + .15 * np.roll(mix, int(.017 * SR))], 1)   # un poco de estéreo

    os.makedirs(os.path.dirname(destino), exist_ok=True)
    with wave.open(destino, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())
    print(f'{os.path.basename(destino)}: {dur:.1f} s')


if __name__ == '__main__':
    main(float(sys.argv[1]) if len(sys.argv) > 1 else 120,
         os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(SAL, 'organo.wav'))
