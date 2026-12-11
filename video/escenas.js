// Convierte cada escena de video/escenas.json en una imagen vertical de 1080×1920 (formato de WhatsApp y móvil).
// Uso: node video/escenas.js   (lee video/salida/capturas y escribe video/salida/escenas/00.png, 01.png…)
// Cada imagen se dibuja como una pequeña página web (título, frase y la captura dentro de un marco de móvil)
// y se fotografía con Playwright, el mismo navegador automático que usan las pruebas.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const SAL = path.join(__dirname, 'salida');
const { escenas: E } = JSON.parse(fs.readFileSync(path.join(__dirname, 'escenas.json'), 'utf8'));

// Mismos colores y letras que la app: crema, marrón oscuro y cobre; Fraunces para títulos, Inter para texto
const css = `body{margin:0}*{box-sizing:border-box}
.f{width:1080px;height:1920px;background:#f3eee5;font-family:Inter,sans-serif;color:#2a2420;position:relative;overflow:hidden}
.cab{position:absolute;left:90px;right:90px;top:110px}
.k{font:600 30px Inter;letter-spacing:.14em;text-transform:uppercase;color:#8e2f2a;margin:0 0 18px}
h1{font:600 76px/1.05 Fraunces,serif;margin:0 0 22px;letter-spacing:-.01em}
p{font:400 38px/1.35 Inter;color:#5c5148;margin:0}
.tel{position:absolute;left:50%;top:560px;width:640px;transform:translateX(-50%);border-radius:64px;padding:16px;background:#1b1511;box-shadow:0 40px 80px rgba(40,25,15,.28)}
.tel img{display:block;width:100%;border-radius:50px}
.osc{background:#2a1f18;color:#f1e2c9}
.osc .centro{position:absolute;left:90px;right:90px;top:50%;transform:translateY(-55%)}
.osc h1{font-size:110px;color:#f1e2c9}.osc p{color:#d9c4a3;font-size:46px}
.osc .k{color:#e8a07a}
.vela{width:34px;height:150px;background:#f1e2c9;border-radius:6px;margin:0 0 70px 4px;position:relative}
.vela:before{content:"";position:absolute;left:5px;top:-58px;width:24px;height:46px;border-radius:50%/60% 60% 40% 40%;background:radial-gradient(circle at 50% 70%,#fff3c4,#f2b552 55%,#e0782f);box-shadow:0 0 60px 20px rgba(242,181,82,.35)}`;

(async () => {
  const dir = path.join(SAL, 'escenas');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const [i, e] of E.entries()) {
    let html;
    if (e.portada) {
      html = `<div class="f osc"><div class="centro"><div class="vela"></div>${e.fin ? '<div class="k">La Palabra de hoy</div>' : ''}<h1>${e.t}</h1><p>${e.s}</p></div></div>`;
    } else {
      const cap = path.join(SAL, 'capturas', e.img + '.png');
      if (!fs.existsSync(cap)) throw new Error(`Falta la captura ${cap}: ejecuta antes node video/capturar.js`);
      const img = `data:image/png;base64,${fs.readFileSync(cap).toString('base64')}`;
      html = `<div class="f"><div class="cab"><div class="k">${e.k}</div><h1>${e.t}</h1><p>${e.s}</p></div><div class="tel"><img src="${img}"></div></div>`;
    }
    await p.setContent(`<!doctype html><html lang="es"><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;600&display=swap" rel="stylesheet"><style>${css}</style></head><body>${html}</body></html>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(dir, `${String(i).padStart(2, '0')}.png`) });
  }
  await b.close();
  console.log(E.length, 'escenas en', dir);
})();
