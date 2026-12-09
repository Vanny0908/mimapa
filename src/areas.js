import { isAvenue } from './colors.js';
import { ancestors, parentId, AREA_KINDS } from './hierarchy.js';
import { searchFeatures } from './utils.js';
export function familyIds(rootId,features){
  if(!rootId)return new Set();const children=new Map();
  for(const f of features){if(f.deleted)continue;const parent=parentId(f);if(!children.has(parent))children.set(parent,[]);children.get(parent).push(f.id);}
  const found=new Set(),queue=[rootId];for(let i=0;i<queue.length;i++){const id=queue[i];if(found.has(id))continue;found.add(id);queue.push(...(children.get(id)||[]));}return found;
}
export function areaLabel(f){return `${f.type==='zone'?(AREA_KINDS[f.areaKind]||'Zona'):f.type==='park'?'Parque':f.type==='street'?(isAvenue(f)?'Avenida':AREA_KINDS[f.areaKind]||'Calle'):'Sector'} · ${f.name}`;}
export function searchGroups(features,query){
  const byId=new Map(features.map(f=>[f.id,f])),groups=new Map(),result=[];
  for(const f of searchFeatures(features,query)){
    const root=[...ancestors(f,byId),f].find(p=>!p.deleted&&['zone','park','street'].includes(p.type));
    if(!root){result.push({root:null,matches:[f]});continue;}
    if(!groups.has(root.id)){const group={root,matches:[]};groups.set(root.id,group);result.push(group);}
    if(f.id!==root.id)groups.get(root.id).matches.push(f);
  }
  return result;
}
export function routeGroupIds(packages,features){
  const byId=new Map(features.map(f=>[f.id,f])),result=new Set();
  for(const p of packages.filter(p=>p.status==='pending')){const f=byId.get(p.featureId);if(!f||f.deleted)continue;for(const a of [...ancestors(f,byId),f])if(!a.deleted&&['zone','park','street','sector'].includes(a.type))result.add(a.id);}
  return result;
}
export function nextBlockCode(code){
  const text=String(code||'').trim().toUpperCase();if(/^\d+$/.test(text))return String(Number(text)+1);
  if(/^[A-Z]+$/.test(text)){let n=0;for(const c of text)n=n*26+c.charCodeAt(0)-64;n++;let result='';while(n){n--;result=String.fromCharCode(65+n%26)+result;n=Math.floor(n/26);}return result;}
  const mixed=text.match(/^(.*?)(\d+)$/);return mixed?mixed[1]+String(Number(mixed[2])+1):'';
}

export function pointInArea(point,ring){
  if(!Array.isArray(ring)||ring.length<3)return false;let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],cross=(point.lng-a.lng)*(b.lat-a.lat)-(point.lat-a.lat)*(b.lng-a.lng);
    if(Math.abs(cross)<1e-10 && point.lng>=Math.min(a.lng,b.lng)-1e-10&&point.lng<=Math.max(a.lng,b.lng)+1e-10&&point.lat>=Math.min(a.lat,b.lat)-1e-10&&point.lat<=Math.max(a.lat,b.lat)+1e-10)return true;
    if((a.lat>point.lat)!==(b.lat>point.lat)&&point.lng<(b.lng-a.lng)*(point.lat-a.lat)/(b.lat-a.lat)+a.lng)inside=!inside;
  }return inside;
}

export function mapGroups(features){
 const active=features.filter(f=>!f.deleted),byId=new Map(active.map(f=>[f.id,f])),groups=new Map(),membership=new Map();
 for(const f of active){const root=[...ancestors(f,byId),f].find(p=>['zone','park','street'].includes(p.type));if(!root)continue;if(!groups.has(root.id))groups.set(root.id,{root,members:[],blocks:0,sectors:0,areas:0});const group=groups.get(root.id);group.members.push(f);membership.set(f.id,root.id);if(f.type==='block')group.blocks++;if(f.type==='sector')group.sectors++;if(f.geometry?.length)group.areas++;}
 return {groups,membership};
}
