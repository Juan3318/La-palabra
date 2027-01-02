# Genera la narración frase a frase con Piper (es_ES-davefx-medium), la mezcla con el órgano de fondo
# y escribe la línea de tiempo (timeline.json) que usa video.html.
# Uso: python3 scripts/video-presentacion/voz.py <carpeta-de-trabajo>   (la voz, en <carpeta>/voz/)
# Igual que scripts/video-minuto/voz.py, más la «etiqueta» de cada frase (la palabra clave que se ve en pantalla).
import json, os, subprocess, sys, wave

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from guion import ESCENAS

T = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, 'trabajo')
M = os.path.join(T, 'voz', 'es_ES-davefx-medium.onnx')
INI, GAP_SEG, GAP_ESC = 0.6, 0.4, 1.0     # pausas: entre frases y al cambiar de escena (para ver la pantalla)
VOL_MUSICA = 0.075            # unos 20 dB por debajo de la voz
os.makedirs(os.path.join(T, 'audio'), exist_ok=True)

t = INI; tl = []; files = []
for i, (tit, segs) in enumerate(ESCENAS):
    esc = {'titulo': tit, 'segs': [], 'start': t - 0.5 if i else 0}
    for j, frase in enumerate(segs):
        voz, caps = frase[0], frase[1]; etq = frase[2] if len(frase) > 2 else ''
        if voz is None:                       # silencio: (captura, segundos)
            cap, d = caps
            esc['segs'].append({'start': round(t, 3), 'end': round(t + d, 3), 'text': '', 'etq': '', 'caps': [cap]})
            t += d
            continue
        f = os.path.join(T, 'audio', f's{i:02d}_{j}.wav')
        # La caché se guarda con el texto: si cambia la frase, se vuelve a generar
        if not os.path.exists(f) or open(f + '.txt').read() != voz:
            subprocess.run([sys.executable, '-m', 'piper', '-m', M, '-f', f, '--length-scale', '1.1', '--sentence-silence', '0.2'],
                           input=voz.encode(), check=True, capture_output=True)
            open(f + '.txt', 'w').write(voz)
        with wave.open(f) as w: d = w.getnframes() / w.getframerate()
        esc['segs'].append({'start': round(t, 3), 'end': round(t + d, 3), 'text': voz, 'etq': etq, 'caps': caps if isinstance(caps, list) else [caps]})
        files.append((t, f)); t += d + GAP_SEG
    if segs[-1][0] is not None: t += GAP_ESC - GAP_SEG
    esc['end'] = t - 0.3
    tl.append(esc)
total = round(t, 2)
tl[-1]['end'] = total
json.dump({'total': total, 'escenas': tl}, open(os.path.join(T, 'timeline.json'), 'w'), ensure_ascii=False, indent=1)

# Órgano de fondo (scripts/video-presentacion/musica.py), al menos tan largo como el vídeo
organo = os.path.join(T, 'organo.wav')
subprocess.run([sys.executable, os.path.join(AQUI, 'musica.py'), str(total + 4), organo], check=True)

args = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-t', str(total), '-i', 'anullsrc=r=22050:cl=mono']
filt = []
for k, (st, f) in enumerate(files):
    args += ['-i', f]; filt.append(f'[{k+1}]adelay={int(st*1000)}:all=1[a{k}]')
args += ['-i', organo]; n = len(files) + 1
filt.append('[0]' + ''.join(f'[a{k}]' for k in range(len(files))) + f'amix=inputs={n}:normalize=0,aformat=channel_layouts=stereo[voz]')
filt.append(f'[{n}]volume={VOL_MUSICA},atrim=0:{total},afade=t=out:st={total - 2.5:.2f}:d=2.5[mus]')
# Voz y música juntas, al volumen habitual en móviles (-16 LUFS)
filt.append('[voz][mus]amix=inputs=2:normalize=0,alimiter=limit=0.95,loudnorm=I=-16:TP=-1.5:LRA=11[out]')
args += ['-filter_complex', ';'.join(filt), '-map', '[out]', '-ar', '44100', os.path.join(T, 'narracion.wav')]
subprocess.run(args, check=True)
print('total', total, 's,', len(files), 'frases')
