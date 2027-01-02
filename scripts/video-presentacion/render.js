// Dibuja el vídeo fotograma a fotograma (30 por segundo) con Playwright y lo une con la narración en un MP4.
// Uso: node scripts/video-presentacion/render.js <carpeta-de-trabajo>   (necesita v.html, timeline.json y narracion.wav)
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const T = path.resolve(process.argv[2] || path.join(__dirname, 'trabajo'));
(async () => {
  const fps = 30, tl = require(path.join(T, 'timeline.json')), N = Math.ceil(tl.total * fps);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + path.join(T, 'v.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-i', path.join(T, 'narracion.wav'),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart',
    path.join(T, 'que-es-la-palabra-de-hoy.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < N; i++) {
    await p.evaluate(t => render(t), i / fps);
    const buf = await p.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 300 === 0) console.log(i, '/', N);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close(); console.log('hecho:', path.join(T, 'que-es-la-palabra-de-hoy.mp4'));
})();
