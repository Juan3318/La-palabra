"""Prepara la página que muestra el vídeo con la lista de escenas (para publicarla como artefacto de Claude).

Uso: python3 video/pagina.py   -> video/salida/pagina/ (index.html, la-palabra-de-hoy.mp4 y poster.jpg)
Toma los títulos de video/escenas.json y los tiempos de video/salida/tiempos.json (los escribe montar.py).
"""
import json, os, shutil, subprocess
from html import escape

AQUI = os.path.dirname(os.path.abspath(__file__))
SAL = os.path.join(AQUI, 'salida')

PLANTILLA = """<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>La Palabra de hoy · Vídeo</title>
<meta name="claude:search" content="Vídeo vertical de __DURACION__, con locución y música de órgano, que presenta la app «La Palabra de hoy»: lecturas de la misa, santo del día y fiestas de la diócesis de Getafe, oración guiada, intenciones, Santo Rosario, cierre del día y eventos familiares. La página muestra el vídeo en un marco de móvil y la lista de escenas.">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* Sereno, como la propia app: marrón oscuro, crema y cobre; Fraunces + Inter.
   Vídeo a la izquierda y lista de escenas a la derecha; apilado en el móvil. */
:root{color-scheme:dark;--bg:#2a1f18;--ink:#f1e2c9;--mute:#c4ae8f;--acc:#e8a07a}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
main{max-width:1040px;margin:0 auto;padding:clamp(24px,5vw,64px) max(5vw,16px);display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:clamp(28px,5vw,72px);align-items:start}
.tel{background:#120d0a;border-radius:44px;padding:10px;box-shadow:0 30px 70px rgba(0,0,0,.45)}
video{display:block;width:100%;aspect-ratio:9/16;border-radius:34px;background:#000}
.k{font:600 13px Inter;letter-spacing:.12em;text-transform:uppercase;color:var(--acc);margin:0 0 10px}
h1{font:600 clamp(34px,5vw,50px)/1.05 Fraunces,Georgia,serif;margin:0 0 14px;text-wrap:balance}
.intro{color:var(--mute);font-size:17px;max-width:46ch;margin:0 0 26px}
ol{list-style:none;margin:0;padding:0;display:grid;gap:2px}
li button{width:100%;display:grid;grid-template-columns:3.2em 1fr;gap:10px;align-items:baseline;text-align:left;background:none;border:0;color:inherit;font:inherit;padding:10px 12px;border-radius:12px;cursor:pointer;min-height:44px}
li button:hover,li button:focus-visible{background:rgba(241,226,201,.08);outline:none}
li button:focus-visible{box-shadow:0 0 0 2px var(--acc)}
li button.on{background:rgba(232,160,122,.16)}
li time{color:var(--acc);font:500 14px Inter;font-variant-numeric:tabular-nums}
li b{font:600 18px Fraunces,Georgia,serif;display:block}
li small{color:var(--mute);font-size:14px}
.nota{margin:22px 0 0;color:var(--mute);font-size:14px}
@media(max-width:700px){main{grid-template-columns:minmax(0,1fr)}.tel{max-width:360px;margin:0 auto;width:100%}}
</style>
</head>
<body>
<main>
  <div class="tel"><video id="v" src="la-palabra-de-hoy.mp4" poster="poster.jpg" controls playsinline preload="metadata"></video></div>
  <section>
    <p class="k">La Palabra de hoy</p>
    <h1>Todo lo que hace la app, en __DURACION__</h1>
    <p class="intro">Un recorrido por las pantallas reales de la app, con datos de ejemplo. Toca una escena para ir a ella.</p>
    <ol id="esc"></ol>
    <p class="nota">Vídeo vertical con locución y música de órgano de fondo, listo para enviar por WhatsApp. La voz es sintética.</p>
  </section>
</main>
<script>
{
  const E = __ESCENAS__;
  const v = document.getElementById('v'), ol = document.getElementById('esc');
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  ol.innerHTML = E.map(([t, b, s], i) => `<li><button data-i="${i}"><time>${mmss(t)}</time><span><b>${b}</b><small>${s}</small></span></button></li>`).join('');
  const bs = [...ol.querySelectorAll('button')];
  ol.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; v.currentTime = E[b.dataset.i][0] + 0.7; v.play().catch(() => {}); });
  v.addEventListener('timeupdate', () => { let k = 0; E.forEach(([t], i) => { if (v.currentTime >= t) k = i; }); bs.forEach((b, i) => b.classList.toggle('on', i === k)); });
}
</script>
</body>
</html>
"""


def duracion_texto(seg):
    """«1 minuto y 32 segundos» -> se redondea a algo legible para el título."""
    if seg < 75: return 'un minuto'
    if seg < 105: return 'minuto y medio'
    return f'{round(seg / 60)} minutos'


def main():
    escenas = json.load(open(os.path.join(AQUI, 'escenas.json'), encoding='utf-8'))['escenas']
    tiempos = json.load(open(os.path.join(SAL, 'tiempos.json')))
    video = os.path.join(SAL, 'la-palabra-de-hoy.mp4')
    seg = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video],
                               capture_output=True, text=True, check=True).stdout)
    datos = [[t, escape(e['indice'][0]), escape(e['indice'][1])] for t, e in zip(tiempos, escenas)]
    html = (PLANTILLA.replace('__DURACION__', duracion_texto(seg))
            .replace('__ESCENAS__', json.dumps(datos, ensure_ascii=False)))
    dest = os.path.join(SAL, 'pagina'); os.makedirs(dest, exist_ok=True)
    open(os.path.join(dest, 'index.html'), 'w', encoding='utf-8').write(html)
    shutil.copy(video, os.path.join(dest, 'la-palabra-de-hoy.mp4'))
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(SAL, 'escenas', '00.png'),
                    '-vf', 'scale=540:-1', os.path.join(dest, 'poster.jpg')], check=True)
    print('Página en', dest)


if __name__ == '__main__':
    main()
