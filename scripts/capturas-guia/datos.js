const NUM={peticiones:{familia:2,mias:0},gracias:{familia:1,mias:0},presentes:1};
const P=(id,texto,autor,x={})=>({id,texto,autor,estado:'pide',mia:false,para:{todos:true},velas:3,vela_hoy:false,creada_en:'2026-12-27T08:00:00Z',...x});
const LISTA=[P(5,'Por mi hermano, que empieza un trabajo nuevo el lunes.','Luis'),P(6,'Por mi madre, que la operan el jueves.','María',{velas:5})];
const MIA=P(8,'Por mi examen del martes.','Ana',{mia:true,velas:4});
const ROS=(x={})=>({id:7,peticion_id:6,autor:'María',mio:false,misterios:5,serie:'gloriosos',cierre_en:'2026-12-28T12:00:00Z',abierto:true,completo:false,rezados:[1,2],unidos:{nombres:['Luis','Pedro'],mas:0},unido:false,mis:[],intenciones:[{texto:'Por mi madre, que la operan el jueves.',autor:'María',mia:false}],...x});
exports.ROS=ROS;exports.P=P;
exports.LS={'pl-capilla-estado':'miembro','pl-capilla-bienvenida':'1'};
exports.api=(x={})=>({'/api/yo':{id:1,nombre:'Ana',estado:'aprobado',rol:'miembro',es_admin:false},'/api/peticiones':LISTA,'/api/peticiones/5':{...LISTA[0],velas:4,vela_hoy:true,quienes:[],novedades:[]},'/api/peticiones/8':{...MIA,quienes:[{nombre:'Luis'},{nombre:'María'}],novedades:[]},
'/api/familia':[{id:2,nombre:'Luis'},{id:3,nombre:'María'},{id:4,nombre:'Pedro'}],'/api/grupos':[{id:2,nombre:'Hermanos',miembros:[2,3]}],
'/api/capilla':{velas_hoy:6,presentes:{nombres:['María'],mas:0},acompanar:LISTA[0],rato:3,numeros:NUM},
'/api/rato':{intenciones:[LISTA[0],LISTA[1],P(9,'Por los abuelos de toda la familia.','Pedro')]},
'/api/rosarios':[{id:7,peticion_id:6,abierto:true,misterio_pendiente:false,texto:'Por mi madre, que la operan el jueves.',autor:'María',misterios:5,serie:'gloriosos',rezados:2,mis_rezados:[],cierre_en:'2026-12-28T12:00:00Z',cerrado_en:null}],
'/api/rosarios/7':ROS(),'/api/novenas':[],...x});
