"""Genera la locución de cada escena y monta el vídeo final con música de fondo.

Uso: python3 video/montar.py
Necesita: video/salida/escenas/*.png (node video/escenas.js), la voz de Piper en video/salida/voz/
(la descarga video/hacer-video.sh) y ffmpeg.
Escribe: video/salida/la-palabra-de-hoy.mp4 y video/salida/tiempos.json (segundo en que empieza cada escena).

Cómo se reparte el tiempo: cada escena dura lo que tarda su frase más una pausa de 1,4 s; la voz empieza
medio segundo después de entrar la escena, y entre escena y escena hay un fundido de 0,6 s.
"""
import json, os, subprocess, sys, wave

AQUI = os.path.dirname(os.path.abspath(__file__))
SAL = os.path.join(AQUI, 'salida')
VOZ = os.path.join(SAL, 'voz', 'es_ES-davefx-medium.onnx')
PAUSA, FUNDIDO, RETRASO_VOZ = 1.4, 0.6, 0.5
VOL_MUSICA = 0.075          # la música queda unos 20 dB por debajo de la voz
VELOCIDAD = '1.08'          # >1 = algo más despacio de lo normal, para que suene serena


def duracion(wav):
    with wave.open(wav) as w:
        return w.getnframes() / w.getframerate()


def main():
    escenas = json.load(open(os.path.join(AQUI, 'escenas.json'), encoding='utf-8'))['escenas']
    if not os.path.exists(VOZ):
        sys.exit(f'Falta la voz {VOZ}: ejecuta video/hacer-video.sh, que la descarga.')
    tmp = os.path.join(SAL, 'locucion'); os.makedirs(tmp, exist_ok=True)

    # 1. Locución: un fichero de audio por escena
    D = []
    for i, e in enumerate(escenas):
        f = os.path.join(tmp, f'v{i:02d}.wav')
        subprocess.run([sys.executable, '-m', 'piper', '-m', VOZ, '--length-scale', VELOCIDAD, '-f', f],
                       input=e['voz'].encode(), check=True, stderr=subprocess.DEVNULL)
        D.append(duracion(f) + PAUSA)
    total = sum(D) + FUNDIDO

    # 2. Música: se genera si falta o se queda corta
    organo = os.path.join(SAL, 'organo.wav')
    if not os.path.exists(organo) or duracion(organo) < total:
        subprocess.run([sys.executable, os.path.join(AQUI, 'musica.py'), str(total + 5)], check=True)

    # 3. Montaje con ffmpeg: imágenes con fundidos, voces en su momento y música debajo
    args = ['ffmpeg', '-y', '-loglevel', 'error']
    for i, d in enumerate(D):
        args += ['-loop', '1', '-t', f'{d + FUNDIDO:.2f}', '-framerate', '30', '-i', os.path.join(SAL, 'escenas', f'{i:02d}.png')]
    n = len(D)
    for i in range(n):
        args += ['-i', os.path.join(tmp, f'v{i:02d}.wav')]
    args += ['-i', organo]
    filtros, prev, inicio = [], '[0:v]', [0.0]
    for i in range(1, n):
        inicio.append(inicio[-1] + D[i - 1])
        filtros.append(f'{prev}[{i}:v]xfade=transition=fade:duration={FUNDIDO}:offset={inicio[i]:.2f}[v{i}]'); prev = f'[v{i}]'
    filtros.append(f'{prev}format=yuv420p[vid]')
    for i in range(n):
        ms = int((inicio[i] + RETRASO_VOZ) * 1000)
        filtros.append(f'[{n + i}:a]adelay={ms}|{ms},aformat=channel_layouts=stereo[a{i}]')
    filtros.append(''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0[voz]')
    filtros.append(f'[{2 * n}:a]volume={VOL_MUSICA},atrim=0:{total:.2f},afade=t=out:st={total - 3:.2f}:d=3[mus]')
    filtros.append('[voz][mus]amix=inputs=2:normalize=0,alimiter=limit=0.95[mezcla]')
    # Volumen final al nivel habitual en móviles y redes (-16 LUFS)
    filtros.append('[mezcla]loudnorm=I=-16:TP=-1.5:LRA=11[aud]')
    final = os.path.join(SAL, 'la-palabra-de-hoy.mp4')
    args += ['-filter_complex', ';'.join(filtros), '-map', '[vid]', '-map', '[aud]',
             '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100',
             '-movflags', '+faststart', '-shortest', final]
    subprocess.run(args, check=True)

    json.dump([round(t, 1) for t in inicio], open(os.path.join(SAL, 'tiempos.json'), 'w'))
    print(f'Vídeo: {final} ({total:.1f} s, {n} escenas)')


if __name__ == '__main__':
    main()
