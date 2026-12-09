import { uid } from './utils.js';
import { groupStops, validPoint, stopKey } from './routing.js';
export function newRun(){const now=new Date().toISOString();return {id:'active',name:'Mi reparto',packages:[],origin:null,returnToStart:false,route:null,createdAt:now,updatedAt:now,version:0,deleted:false};}
export function validateRun(run){
  const allowed=new Set(['id','name','packages','origin','returnToStart','route','createdAt','updatedAt','version','deleted','mutationId','serverCreatedAt','serverUpdatedAt']);
  if(!run||typeof run!=='object'||Object.keys(run).some(k=>!allowed.has(k)))throw new Error('Campos de reparto desconocidos.');
  if(run.id!=='active'||typeof run.name!=='string'||!run.name.trim()||run.name.length>160||!Number.isInteger(run.version)||run.version<0||typeof run.deleted!=='boolean'||typeof run.createdAt!=='string'||!Number.isFinite(Date.parse(run.createdAt))||typeof run.updatedAt!=='string'||!Number.isFinite(Date.parse(run.updatedAt)))throw new Error('Reparto inválido.');
  if(!Array.isArray(run.packages)||run.packages.length>200)throw new Error('Máximo 200 paquetes por reparto.');
  const ids=new Set(),codes=new Set();for(const p of run.packages){
    if(!p||Object.keys(p).some(k=>!['id','code','featureId','destination','lat','lng','status'].includes(k)))throw new Error('Campos de paquete desconocidos.');
    if(!p||typeof p.id!=='string'||ids.has(p.id)||typeof p.code!=='string'||!p.code.trim()||p.code.length>80||codes.has(p.code.toLowerCase())||typeof p.featureId!=='string'||p.featureId.length>160||typeof p.destination!=='string'||!p.destination||p.destination.length>1000||!validPoint(p)||!['pending','delivered','skipped'].includes(p.status))throw new Error('Paquete inválido o código repetido.');
    ids.add(p.id);codes.add(p.code.toLowerCase());
  }
  if(typeof run.returnToStart!=='boolean'||(run.origin!==null&&(!validPoint(run.origin)||Object.keys(run.origin).some(k=>!['lat','lng'].includes(k)))))throw new Error('Salida inválida.');
  const r=run.route;if(r!==null){if(!r||Object.keys(r).some(k=>!['provider','stopIds','distance','duration','geometry','calculatedAt'].includes(k)))throw new Error('Campos de recorrido desconocidos.');if(!['estimate','ors'].includes(r.provider)||!Array.isArray(r.stopIds)||new Set(r.stopIds).size!==r.stopIds.length||r.stopIds.length>48||r.stopIds.some(s=>typeof s!=='string'||s.length>80)||!Number.isFinite(r.distance)||r.distance<0||(r.duration!==null&&(!Number.isFinite(r.duration)||r.duration<0))||!Array.isArray(r.geometry)||r.geometry.length>20000||r.geometry.some(p=>!validPoint(p))||typeof r.calculatedAt!=='string'||!Number.isFinite(Date.parse(r.calculatedAt)))throw new Error('Recorrido inválido.');}
  if(new TextEncoder().encode(JSON.stringify(run)).length>700000)throw new Error('El reparto ocupa demasiado espacio. Divide los paquetes en otro reparto.');
  return run;
}
export function addPackage(run,feature,code,destination){
  if(feature.deleted||!validPoint(feature))throw new Error('Selecciona un lugar activo y con coordenadas válidas.');
  return validateRun({...run,route:null,packages:[...run.packages,{id:uid(),code:code.trim(),featureId:feature.id,destination,lat:feature.lat,lng:feature.lng,status:'pending'}]});
}
export function pendingStops(run){const stops=groupStops(run.packages);if(!run.route)return stops;const rank=new Map(run.route.stopIds.map((id,i)=>[id,i]));return stops.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));}
export function changeStatus(run,id,status){
  const next={...run,packages:run.packages.map(p=>p.id===id?{...p,status}:p)};
  // Reabrir una entrega requiere volver a calcular; completar conserva el orden restante.
  if(status==='pending')next.route=null;
  else if(next.route){const keys=new Set(groupStops(next.packages).map(s=>s.id));next.route={...next.route,stopIds:next.route.stopIds.filter(k=>keys.has(k))};}
  return validateRun(next);
}
export function removePackage(run,id){return validateRun({...run,route:null,packages:run.packages.filter(p=>p.id!==id)});}
export function navigationLinks(point){if(!validPoint(point))throw new Error('Destino inválido.');const dest=`${point.lat},${point.lng}`;return {google:`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`,apple:`https://maps.apple.com/?daddr=${dest}&dirflg=d`};}
export function exportRun(run){const url=URL.createObjectURL(new Blob([JSON.stringify({app:'MiMapa',schemaVersion:1,deliveryRun:run},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='MiMapa-reparto.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

export function moveStop(run,stopId,direction){
 if(![-1,1].includes(direction))throw new Error('Movimiento de parada inválido.');
 const stops=pendingStops(run),index=stops.findIndex(s=>s.id===stopId),target=index+direction;
 if(index<0)throw new Error('La parada ya no está pendiente. Revisa tu reparto.');
 if(target<0||target>=stops.length)return run;
 [stops[index],stops[target]]=[stops[target],stops[index]];
 const rank=new Map(stops.map((s,i)=>[s.id,i]));
 const ordered=run.packages.filter(p=>p.status==='pending').sort((a,b)=>rank.get(stopKey(a))-rank.get(stopKey(b)));let cursor=0;
 return validateRun({...run,route:null,packages:run.packages.map(p=>p.status==='pending'?ordered[cursor++]:p)});
}
