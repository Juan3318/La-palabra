const { chromium } = require('playwright'); const fs=require('fs'),path=require('path'),RAIZ=path.join(__dirname,'..','..'),SAL=process.argv[2]||'capturas-guia';
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.pdf':'application/pdf','.woff2':'font/woff2'};
fs.mkdirSync(SAL,{recursive:true});
exports.pag=async(br,{h=560,hora='2026-12-27T10:00:00+01:00',api={},ls={}}={})=>{
  const c=await br.newContext({viewport:{width:370,height:h},deviceScaleFactor:2,colorScheme:'light',locale:'es-ES',timezoneId:'Europe/Madrid',serviceWorkers:'block'});
  await c.route('http://app.local/**',r=>{let f=decodeURIComponent(new URL(r.request().url()).pathname);if(f.endsWith('/'))f+='index.html';const q=path.join(RAIZ,f);
   return fs.existsSync(q)&&fs.statSync(q).isFile()?r.fulfill({body:fs.readFileSync(q),contentType:T[path.extname(q)]||'application/octet-stream'}):r.fulfill({status:404,body:''})});
  await c.route('**/api/**',r=>{const k=new URL(r.request().url()).pathname,m=r.request().method();const d=api[m+' '+k]??(m==='GET'?api[k]:{});if(d&&d.__s)return r.fulfill({status:d.__s,contentType:'application/json',body:JSON.stringify(d.d||{})});return r.fulfill({status:d!==undefined?200:204,contentType:'application/json',body:d!==undefined?JSON.stringify(d):''})});
  await c.addInitScript(l=>{for(const k in l)localStorage.setItem(k,l[k])},ls);
  const p=await c.newPage();await p.clock.install({time:new Date(hora)});p.on('pageerror',e=>console.log('ERR',e.message));
  await p.goto('http://app.local/');await p.locator('#rindex button').first().waitFor();await p.waitForTimeout(500);return p;};
exports.foto=async(p,n)=>{await p.waitForTimeout(700);await p.screenshot({path:path.join(SAL,n+'.png')});};
exports.lanza=()=>chromium.launch();
