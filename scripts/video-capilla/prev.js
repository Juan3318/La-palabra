const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file://'+process.argv[2]);await p.evaluate(()=>document.fonts.ready);
const ts=process.argv[3].split(',').map(Number);
for(const t of ts){await p.evaluate(t=>render(t),t);await p.screenshot({path:`prev/t${String(t).padStart(6,'0')}.png`,scale:'css'});}
console.log('errores',errs);await b.close();})();
