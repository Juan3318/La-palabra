// Capturas para la guía de uso de la familia (T29). Datos inventados; no necesita servidor.
// Uso: NODE_PATH=node_modules node scripts/capturas-guia/todas.js <carpeta-de-salida> [nombres…]
const B=require('./base.js'),A=require('./datos.js');(async()=>{const br=await B.lanza();
const cap=async(o={})=>{const p=await B.pag(br,{ls:A.LS,...o,api:A.api(o.api)});await p.evaluate(()=>abrirCapilla());await p.waitForTimeout(900);return p};
const ir=async(p,v,d={})=>{await p.evaluate(([v,d])=>capIr(v,d),[v,d]);await p.waitForTimeout(900)};
const f=B.foto,W=p=>p.waitForTimeout(700),btn=(p,n,x)=>p.getByRole('button',{name:n,...x}).first();
const pon=(p,l,y)=>l.evaluate((e,y)=>{let s=e.parentElement;while(s&&!(s.scrollHeight>s.clientHeight+4&&/auto|scroll/.test(getComputedStyle(s).overflowY)))s=s.parentElement;const d=e.getBoundingClientRect().top-y;(s||window).scrollBy({top:d,behavior:'instant'})},y);
const fallos=[];const T=async(n,g)=>{try{await g()}catch(e){fallos.push(n+': '+e.message.split('\n').slice(0,2).join(' '))}};
const L=[
['orar',async()=>{const p=await B.pag(br);await pon(p,p.locator('#orarHome'),40);await f(p,'orar1');await btn(p,'Orar 5 minutos').click();await W(p);await p.click('#ovSig');await W(p);await btn(p,'Familia').click();await W(p);await p.evaluate(()=>document.querySelectorAll('#orar *').forEach(e=>{if(e.scrollTop)e.scrollTop=0}));await f(p,'orar2');await p.click('#ovSig');await W(p);await p.click('#ovSig');await f(p,'orar3')}],
['cerrar',async()=>{const p=await B.pag(br,{hora:'2026-12-27T22:30:00+01:00'});await pon(p,p.locator('#orarHome'),40);await f(p,'cerrar1');await btn(p,'Cerrar el día',{exact:true}).click();await W(p);await p.click('#ovSig');await f(p,'cerrar2');for(let i=0;i<3;i++){await W(p);await p.click('#ovSig')}await f(p,'cerrar3')}],
['solas',async()=>{const p=await B.pag(br);await p.locator('.orar-solas').click();await f(p,'solas1');await btn(p,'Con cansancio').click();await W(p);await p.fill('#asHoja','Señor, hoy vengo cansado y con mil cosas en la cabeza.');await p.evaluate(()=>document.activeElement.blur());await f(p,'solas2');await btn(p,'Ponerlo en sus manos').click();await p.waitForTimeout(6500);await f(p,'solas3');await btn(p,'Recibir una palabra').click();await f(p,'solas4')}],
['rosario',async()=>{const p=await B.pag(br);await pon(p,p.locator('.orar-rosario'),200);await f(p,'ros1');await p.click('.orar-rosario');await f(p,'ros2');await p.click('#ovSig');await W(p);for(let i=0;i<5;i++){await p.locator('#rsZona button').first().click();await p.waitForTimeout(500)}await f(p,'ros3')}],
['entrar',async()=>{const p=await B.pag(br,{api:{'/api/yo':{__s:401}}});await p.locator('#navCapilla').evaluate(e=>e.style.outline='3px solid #8e2f2a');await f(p,'entrar1');await p.locator('#navCapilla').evaluate(e=>e.style.outline='');await p.click('#navCapilla');await W(p);const c=p.locator('#capilla input[type=checkbox]');for(let i=0;i<await c.count();i++)await c.nth(i).check();await c.first().evaluate(e=>scrollBy({top:e.getBoundingClientRect().top-40,behavior:'instant'}));await f(p,'entrar2')}],
['espera',async()=>{const p=await B.pag(br,{ls:{'pl-capilla-estado':'pendiente'},api:{'/api/yo':{id:1,nombre:'Ana',estado:'pendiente'}}});await p.click('#navCapilla');await W(p);await pon(p,btn(p,'Comprobar ahora'),420);await f(p,'entrar3')}],
['bienv',async()=>{const p=await cap({ls:{'pl-capilla-estado':'pendiente'}});await f(p,'entrar4')}],
['dentro',async()=>{const p=await cap({h:1800});await f(p,'dentro')}],
['pedir',async()=>{const p=await cap();await pon(p,p.locator('.cap-traes').first(),30);await f(p,'pedir1');await btn(p,/Pedir oración/).click();await W(p);await p.fill('#capTexto','Por mi madre, que la operan el jueves.');await p.evaluate(()=>document.activeElement.blur());await f(p,'pedir2');await p.click('#capSeguir');await W(p);await f(p,'pedir3')}],
['cierre',async()=>{const p=await cap();await p.evaluate(()=>capCierre('pedir','Se lo has confiado a toda la familia.'));await f(p,'pedir4')}],
['contar',async()=>{const p=await cap();await ir(p,'detalle',{id:8});await f(p,'pedir5')}],
['gracias',async()=>{const p=await cap({api:{'/api/peticiones':[A.P(8,'¡Aprobé el examen! Gracias por rezar por mí.','Ana',{estado:'gracias',velas:6}),A.P(9,'Por el nacimiento de nuestra sobrina.','Pedro',{estado:'gracias',velas:4})]}});await ir(p,'peticiones',{pest:'gracias'});await f(p,'pedir6')}],
['vela',async()=>{const p=await cap();await ir(p,'peticiones',{pest:'pide'});await f(p,'vela1');await btn(p,'Encender una vela').click();await f(p,'vela2')}],
['rato',async()=>{const p=await cap();await ir(p,'rato');await p.evaluate(()=>document.activeElement.blur());await f(p,'vela3')}],
['viviente',async()=>{const p=await cap();await ir(p,'rosario',{id:7});await f(p,'viv1')}],
['viviente2',async()=>{const R=A.ROS({unido:true,mis:[{numero:3,rezado:false,con:[],ya_rezado_por:null}]});const p=await cap({api:{'/api/rosarios/7':R}});await ir(p,'rosario',{id:7});await f(p,'viv2');await ir(p,'misterio',{id:7,numero:3});const c=p.locator('.ros-cuenta-btn');for(let i=0;i<4;i++)await c.nth(i).click();await pon(p,p.locator('.ros-rezo'),150);await f(p,'viv3')}],
['completo',async()=>{const p=await cap({api:{'/api/rosarios/7':A.ROS({unido:true,completo:true,rezados:[1,2,3,4,5],mis:[{numero:3,rezado:true,con:[],ya_rezado_por:null}]})}});await ir(p,'rosario',{id:7});await f(p,'viv4')}],
['novena',async()=>{const N={clave:'int-9',tipo:'intencion',textos:'por-una-intencion',nombre:'Novena por una intención',desde:'2026-12-25',hasta:'2027-01-02',dia:3,terminada:false,personas:3,unido:true,mia:false,autor:'María',intenciones:[{texto:'Por mi madre, que la operan el jueves.',autor:'María',mia:false}]};
 const p=await cap({api:{'/api/novenas':[N],'/api/rosarios':[]}});await ir(p,'juntos');await f(p,'nov1');await ir(p,'novena',{clave:'int-9'});await f(p,'nov2');await ir(p,'nv-dia',{clave:'int-9',dia:3});const a=btn(p,/^Amén/);await pon(p,a,400);await f(p,'nov3')}],
['hoy',async()=>{const p=await B.pag(br,{h:760});await f(p,'hoy')}],
];
const q=L.filter(x=>!process.argv[3]||process.argv.slice(3).includes(x[0]));
await Promise.all([0,1,2,3].map(async()=>{let x;while(x=q.shift())await T(x[0],x[1])}));
console.log(fallos.join('\n')||'todas');await br.close()})().catch(e=>{console.log(e);process.exit(1)});
