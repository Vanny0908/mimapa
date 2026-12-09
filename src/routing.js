// El proveedor recibe únicamente coordenadas y números internos de parada.
export const ROUTING_BASE = 'https://api.heigit.org';
export const MAX_STOPS = 48; // origen + paradas + regreso <= 50 puntos del proveedor
export function validPoint(p) { return !!p && Number.isFinite(p.lat) && Math.abs(p.lat)<=90 && Number.isFinite(p.lng) && Math.abs(p.lng)<=180; }
export const stopKey = p => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
export function groupStops(packages) {
  const grouped=new Map();
  for(const p of packages.filter(p=>p.status==='pending')) {
    const key=stopKey(p); if(!grouped.has(key))grouped.set(key,{id:key,lat:p.lat,lng:p.lng,name:p.destination,packageIds:[]}); grouped.get(key).packageIds.push(p.id);
  }
  return [...grouped.values()];
}
export function haversine(a,b) {
  const r=Math.PI/180, dlat=(b.lat-a.lat)*r,dlng=(b.lng-a.lng)*r;
  const s=Math.sin(dlat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dlng/2)**2;
  return 6371000*2*Math.atan2(Math.sqrt(s),Math.sqrt(Math.max(0,1-s)));
}
function length(origin,points,back){return points.reduce((s,p,i)=>s+haversine(i?points[i-1]:origin,p),0)+(back&&points.length?haversine(points.at(-1),origin):0);}
export function estimateRoute(origin,stops,back=false) {
  check(origin,stops); const remaining=[...stops],ordered=[];let current=origin;
  while(remaining.length){let best=0;for(let i=1;i<remaining.length;i++)if(haversine(current,remaining[i])<haversine(current,remaining[best]))best=i;current=remaining.splice(best,1)[0];ordered.push(current);}
  for(let pass=0;pass<12;pass++){let improved=false;for(let i=0;i<ordered.length-1;i++)for(let j=i+1;j<ordered.length;j++){
    const candidate=[...ordered.slice(0,i),...ordered.slice(i,j+1).reverse(),...ordered.slice(j+1)];if(length(origin,candidate,back)+.01<length(origin,ordered,back)){ordered.splice(0,ordered.length,...candidate);improved=true;}
  }if(!improved)break;}
  return {provider:'estimate',stopIds:ordered.map(s=>s.id),distance:length(origin,ordered,back),duration:null,geometry:[],calculatedAt:new Date().toISOString()};
}
function check(origin,stops){if(!validPoint(origin))throw new Error('Selecciona un punto de salida válido.');if(!stops.length)throw new Error('Agrega al menos una entrega pendiente.');if(stops.length>MAX_STOPS)throw new Error(`Divide el reparto: máximo ${MAX_STOPS} paradas por cálculo.`);if(stops.some(s=>!validPoint(s)))throw new Error('Hay destinos sin coordenadas válidas.');}
export async function roadRoute(origin,stops,{key,back=false,signal,fetchImpl=globalThis.fetch}={}) {
  check(origin,stops);if(!key?.trim())throw new Error('Configura tu clave gratuita de rutas o utiliza el orden aproximado.');
  async function request(path,body){
    let response;try{response=await fetchImpl(`${ROUTING_BASE}${path}`,{method:'POST',headers:{'Authorization':key.trim(),'Content-Type':'application/json'},body:JSON.stringify(body),signal});}
    catch(e){if(e.name==='AbortError')throw e;throw new Error('No se pudo conectar con el servicio de rutas. Se conserva tu reparto.');}
    if(!response.ok)throw new Error(response.status===429?'Se alcanzó la cuota del proveedor. Espera o usa el orden aproximado.':[401,403].includes(response.status)?'Revisa la clave y los permisos del servicio de rutas.':'El proveedor no pudo calcular el recorrido por calles. Revisa los puntos de acceso.');
    try{return await response.json();}catch{throw new Error('El proveedor devolvió una respuesta inválida.');}
  }
  const originLngLat=[origin.lng,origin.lat];
  const optimized=await request('/vroom/v0',{
    jobs:stops.map((s,i)=>({id:i+1,location:[s.lng,s.lat]})),
    vehicles:[{id:1,profile:'driving-car',start:originLngLat,...(back?{end:originLngLat}:{})}]
  });
  const ids=optimized.routes?.[0]?.steps?.filter(s=>s.type==='job').map(s=>s.job);
  if(optimized.code!==0 || optimized.unassigned?.length || !ids || ids.length!==stops.length || new Set(ids).size!==stops.length || ids.some(i=>!Number.isInteger(i)||i<1||i>stops.length))throw new Error('Alguna parada no es accesible por calles conocidas. Ajusta su ubicación a un punto de acceso y vuelve a calcular.');
  const ordered=ids.map(i=>stops[i-1]);
  const directions=await request('/openrouteservice/v2/directions/driving-car/geojson',{coordinates:[originLngLat,...ordered.map(s=>[s.lng,s.lat]),...(back?[originLngLat]:[])],instructions:false,geometry_simplify:true});
  const feature=directions.features?.[0],summary=feature?.properties?.summary,coords=feature?.geometry?.coordinates;
  if(feature?.geometry?.type!=='LineString'||!Array.isArray(coords)||coords.length<2||coords.length>20000||coords.some(c=>!Array.isArray(c)||!validPoint({lng:c[0],lat:c[1]}))||!Number.isFinite(summary?.distance)||summary.distance<0||!Number.isFinite(summary?.duration)||summary.duration<0)throw new Error('El proveedor no devolvió un recorrido válido.');
  return {provider:'ors',stopIds:ordered.map(s=>s.id),distance:summary.distance,duration:summary.duration,geometry:coords.map(c=>({lat:c[1],lng:c[0]})),calculatedAt:new Date().toISOString()};
}
