// Propuestas locales de contorno a partir de geometrías públicas de OSM.
const SCALE=111320;
const ENDPOINT='https://maps.vk.com/osm/tools/overpass/api/interpreter';
const cache=[];
let localDataPromise;
async function localData(){
 if(!localDataPromise)localDataPromise=fetch(new URL((import.meta.env?.BASE_URL||'./')+'data/talara-areas.json',globalThis.location?.href||'http://localhost/'),{signal:AbortSignal.timeout(10000)}).then(response=>response.ok?response.json():null).catch(()=>{localDataPromise=null;return null;});
 return localDataPromise;
}
const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
const distance=(a,b)=>Math.hypot((a.lat-b.lat)*SCALE,(a.lng-b.lng)*SCALE*Math.cos(a.lat*Math.PI/180));
const area=ring=>ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p.x*q.y-q.x*p.y;},0)/2;
function contains(ring,p){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
function simplify(ring){
 let result=ring;for(let pass=0;pass<5;pass++){const next=result.filter((p,i)=>{const a=result[(i+result.length-1)%result.length],b=result[(i+1)%result.length],length=Math.hypot(b.x-a.x,b.y-a.y);return !length||Math.abs((b.x-a.x)*(a.y-p.y)-(a.x-p.x)*(b.y-a.y))/length>.35;});if(next.length<3||next.length===result.length)break;result=next;}return result;
}
// Aproximar el borde del terreno dejando libre el ancho de la vía a cada lado de su eje.
function roadClearance(tags){
 const width=parseFloat(tags.width);if(Number.isFinite(width)&&width>0&&width<100)return width/2+.5;
 return ({motorway:8,trunk:7,primary:6.5,secondary:5.5,tertiary:4.5,residential:3.5,unclassified:3.5,living_street:2.5,service:2.5,pedestrian:2.5,footway:1.25,path:1,steps:1,cycleway:1.5,track:2})[tags.highway]||3.5;
}
const cross=(a,b)=>a.x*b.y-a.y*b.x;
function simple(ring){
 for(let i=0;i<ring.length;i++)for(let j=i+2;j<ring.length;j++){if(i===0&&j===ring.length-1)continue;const a=ring[i],b=ring[(i+1)%ring.length],c=ring[j],d=ring[(j+1)%ring.length],ab={x:b.x-a.x,y:b.y-a.y},cd={x:d.x-c.x,y:d.y-c.y},den=cross(ab,cd);if(Math.abs(den)<1e-9)continue;const ac={x:c.x-a.x,y:c.y-a.y},t=cross(ac,cd)/den,u=cross(ac,ab)/den;if(t>=-1e-8&&t<=1+1e-8&&u>=-1e-8&&u<=1+1e-8)return false;}return true;
}
function insetRing(ring){
 const original=ring,reduced=simplify(ring);ring=reduced.map(p=>({...p,clearance:new Map()}));
 for(let i=0;i<ring.length;i++){let cursor=original.indexOf(reduced[i]),margin=0;const end=original.indexOf(reduced[(i+1)%ring.length]);do{const next=(cursor+1)%original.length;margin=Math.max(margin,original[cursor].clearance.get(original[next])||3.5);cursor=next;}while(cursor!==end);ring[i].clearance.set(ring[(i+1)%ring.length],margin);}
 const shifts=ring.map((p,i)=>{const q=ring[(i+1)%ring.length],dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy),margin=p.clearance.get(q)||3.5;return {x:dx,y:dy,nx:-dy/length,ny:dx/length,margin};});
 for(const scale of [1,.75,.5,.25,.125]){
  const inset=ring.map((p,i)=>{const prev=shifts[(i+ring.length-1)%ring.length],next=shifts[i],a={x:p.x+prev.nx*prev.margin*scale,y:p.y+prev.ny*prev.margin*scale},b={x:p.x+next.nx*next.margin*scale,y:p.y+next.ny*next.margin*scale},den=cross(prev,next);if(Math.abs(den)<1e-8)return {x:p.x+next.nx*Math.max(prev.margin,next.margin)*scale,y:p.y+next.ny*Math.max(prev.margin,next.margin)*scale};const t=cross({x:b.x-a.x,y:b.y-a.y},next)/den,result={x:a.x+t*prev.x,y:a.y+t*prev.y};if(Math.hypot(result.x-p.x,result.y-p.y)>Math.max(prev.margin,next.margin)*scale*5){const nx=prev.nx+next.nx,ny=prev.ny+next.ny,length=Math.hypot(nx,ny)||1;return {x:p.x+nx/length*Math.max(prev.margin,next.margin)*scale,y:p.y+ny/length*Math.max(prev.margin,next.margin)*scale};}return result;});
  if(inset.some((p,i)=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.hypot(p.x-ring[i].x,p.y-ring[i].y)>Math.max(shifts[i].margin,shifts[(i+ring.length-1)%ring.length].margin)*scale*5||!contains(ring,p)))continue;
  if(inset.some((p,i)=>{const q=inset[(i+1)%inset.length],edge=shifts[i];return (q.x-p.x)*edge.x+(q.y-p.y)*edge.y<=0;}))continue;
  const result=simplify(inset);if(area(result)>1&&simple(result))return result;
 }
 throw new Error('El terreno es demasiado estrecho para dejar un margen seguro. Selecciona un rectángulo y ajusta sus bordes.');
}
export function boundaryFromOSM(data,point){
 if(!valid(point)||!Array.isArray(data?.elements))throw new Error('No se pudieron leer las calles cercanas.');
 const elements=data.elements.map(w=>({...w,geometry:w.geometry?.map(p=>({lat:p.lat,lng:p.lng??p.lon}))}));
 const factor=SCALE*Math.cos(point.lat*Math.PI/180),project=p=>({x:(p.lng-point.lng)*factor,y:(p.lat-point.lat)*SCALE}),unproject=p=>({lat:point.lat+p.y/SCALE,lng:point.lng+p.x/factor});
 const nodes=new Map(),closed=[],roads=elements.filter(w=>w.type==='way'&&w.tags?.highway&&w.tags.area!=='yes'&&w.tags.bridge!=='yes'&&w.tags.tunnel!=='yes'&&(!w.tags.layer||w.tags.layer==='0'));
 const node=p=>{const key=p.lat.toFixed(7)+','+p.lng.toFixed(7);if(!nodes.has(key))nodes.set(key,{...project(p),id:key,neighbors:new Set(),clearance:new Map()});return nodes.get(key);};
 let edges=0;
 for(const way of roads){const geometry=way.geometry||[];for(let i=1;i<geometry.length;i++){const p=geometry[i-1],q=geometry[i];if(!valid(p)||!valid(q)||distance(point,p)>1200||distance(point,q)>1200)continue;const a=node(p),b=node(q);if(a===b)continue;const margin=roadClearance(way.tags);a.clearance.set(b,Math.max(a.clearance.get(b)||0,margin));b.clearance.set(a,Math.max(b.clearance.get(a)||0,margin));if(a.neighbors.has(b))continue;if(++edges>4000)throw new Error('Hay demasiadas calles cerca. Acerca el mapa y usa la selección manual para esta área.');a.neighbors.add(b);b.neighbors.add(a);}}
 // Quitar calles sin salida para que no se incorporen como vértices repetidos al contorno.
 const leaves=[...nodes.values()].filter(n=>n.neighbors.size<2);for(let i=0;i<leaves.length;i++){const n=leaves[i];for(const neighbor of n.neighbors){neighbor.neighbors.delete(n);if(neighbor.neighbors.size===1)leaves.push(neighbor);}n.neighbors.clear();}
 for(const n of nodes.values())n.ordered=[...n.neighbors].sort((a,b)=>Math.atan2(a.y-n.y,a.x-n.x)-Math.atan2(b.y-n.y,b.x-n.x));
 const visited=new Set();
 for(const start of nodes.values())for(const next of start.ordered){
  const initial=start.id+'>'+next.id;if(visited.has(initial))continue;
  let a=start,b=next,complete=false;const ring=[];
  for(let step=0;step<=edges*2;step++){const key=a.id+'>'+b.id;if(visited.has(key)){complete=key===initial;break;}visited.add(key);ring.push(a);const index=b.ordered.indexOf(a),c=b.ordered[(index+b.ordered.length-1)%b.ordered.length];a=b;b=c;if(!b)break;}
  if(complete&&new Set(ring.map(n=>n.id)).size===ring.length&&area(ring)>30&&area(ring)<250000&&contains(ring,{x:0,y:0}))closed.push(ring);
 }
 const fromRoads=closed.length>0;let candidates=closed;
 // Si no hay calles cerrando el terreno, utilizar un parque ya delimitado en OSM.
 if(!candidates.length)for(const way of elements){if(way.type!=='way'||!way.tags||!(way.tags.leisure||way.tags.landuse)||way.tags.highway)continue;const g=way.geometry;if(!Array.isArray(g)||g.length<4||g.some(p=>!valid(p))||distance(g[0],g[g.length-1])>.2)continue;const ring=g.slice(0,-1).map(project);if(Math.abs(area(ring))>30&&Math.abs(area(ring))<250000&&contains(ring,{x:0,y:0}))candidates.push(ring);}
 if(!candidates.length)throw new Error('No encontré un contorno cerrado en este punto. Prueba dentro del terreno o usa Seleccionar rectángulo.');
 candidates.sort((a,b)=>Math.abs(area(a))-Math.abs(area(b)));const ring=fromRoads?insetRing(candidates[0]):simplify(candidates[0]);if(ring.length>500)throw new Error('El contorno es demasiado complejo. Usa la selección manual para esta área.');
 return ring.map(unproject);
}
export async function suggestBoundary(point,{signal,fetcher=fetch,local=true}={}){
 if(!valid(point))throw new Error('Selecciona un punto válido del mapa.');
 signal?.throwIfAborted();const hit=cache.find(item=>Date.now()-item.time<300000&&distance(point,item.point)<180);if(hit)return boundaryFromOSM(hit.data,point);
 if(local){const data=await localData();signal?.throwIfAborted();if(data){try{return boundaryFromOSM(data,point);}catch{/* Consultar datos actualizados si falta un contorno local. */}}}
 const query='[out:json][timeout:18];(way[highway][area!="yes"](around:650,'+point.lat.toFixed(6)+','+point.lng.toFixed(6)+');way[leisure~"^(park|garden|playground)$"](around:650,'+point.lat.toFixed(6)+','+point.lng.toFixed(6)+');way[landuse~"^(recreation_ground|village_green)$"](around:650,'+point.lat.toFixed(6)+','+point.lng.toFixed(6)+'););out geom;';
 let data;
 try{const response=await fetcher(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:query}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(22000)]):AbortSignal.timeout(22000)});if(!response.ok)throw new Error('HTTP '+response.status);data=await response.json();if(data.remark||!Array.isArray(data.elements))throw new Error('Respuesta incompleta');}
 catch(error){if(signal?.aborted)throw error;throw new Error('No se pudo consultar el contorno automático. Revisa tu conexión o usa Seleccionar rectángulo.');}
 signal?.throwIfAborted();const result=boundaryFromOSM(data,point);cache.unshift({point:{...point},data,time:Date.now()});cache.splice(5);return result;
}
