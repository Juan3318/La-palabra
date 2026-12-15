# Genera la narración frase a frase con Piper (es_ES-davefx-medium) y la línea de tiempo (timeline.json).
# Se ejecuta desde la carpeta de trabajo, con la voz en voz/ y guion.py al lado (o en PYTHONPATH).
import json, subprocess, wave, os
from guion import ESCENAS
M = 'voz/es_ES-davefx-medium.onnx'
INI, GAP_SEG, GAP_ESC, FIN = 1.0, 0.45, 1.0, 3.5
os.makedirs('audio', exist_ok=True)
t = INI; tl = []; files = []
for i, (tit, segs) in enumerate(ESCENAS):
    esc = {'titulo': tit, 'segs': [], 'start': t - 0.5 if i else 0}
    for j, (voz, sub, caps) in enumerate(segs):
        f = f'audio/s{i:02d}_{j}.wav'
        if not os.path.exists(f):
            subprocess.run(['python3', '-m', 'piper', '-m', M, '-f', f, '--length-scale', '1.1', '--sentence-silence', '0.25'], input=voz.encode(), check=True, capture_output=True)
        with wave.open(f) as w: d = w.getnframes() / w.getframerate()
        esc['segs'].append({'start': round(t, 3), 'end': round(t + d, 3), 'text': sub or voz, 'caps': caps if isinstance(caps, list) else [caps]})
        files.append((t, f)); t += d + GAP_SEG
    t += GAP_ESC - GAP_SEG
    esc['end'] = t - 0.3
    tl.append(esc)
tl[-1]['end'] = t + FIN
total = t + FIN
json.dump({'total': round(total, 2), 'escenas': tl}, open('timeline.json', 'w'), ensure_ascii=False, indent=1)
args = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-t', str(total), '-i', 'anullsrc=r=22050:cl=mono']
filt = []
for k, (st, f) in enumerate(files):
    args += ['-i', f]; filt.append(f'[{k+1}]adelay={int(st*1000)}:all=1[a{k}]')
filt.append('[0]' + ''.join(f'[a{k}]' for k in range(len(files))) + f'amix=inputs={len(files)+1}:normalize=0[out]')
args += ['-filter_complex', ';'.join(filt), '-map', '[out]', '-ar', '44100', 'narracion.wav']
subprocess.run(args, check=True)
print('total', round(total, 1), 's,', len(files), 'frases')
