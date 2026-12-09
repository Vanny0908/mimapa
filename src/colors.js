export const CATEGORY_COLORS={park:'#11695e',urbanization:'#4169a1',settlement:'#96721e',street:'#8251b5',avenue:'#d05e56'};
export const isAvenue=f=>['street','zone'].includes(f.type)&&/^\s*(avenida\b|av\.)/i.test(f.name||'');
export function categoryColor(feature,features=[]){
 const byId=features instanceof Map?features:new Map(features.map(f=>[f.id,f]));const visited=new Set();let current=feature;
 while(current&&!current.deleted&&!visited.has(current.id||current)){
  visited.add(current.id||current);
  if(current.type==='pending')return null;
  if(current.type==='park')return CATEGORY_COLORS.park;
  if(current.type==='zone'&&['urbanization','settlement','park'].includes(current.areaKind))return CATEGORY_COLORS[current.areaKind];
  if(isAvenue(current))return CATEGORY_COLORS.avenue;
  if(current.type==='street'||(current.type==='zone'&&['street','passage'].includes(current.areaKind)))return CATEGORY_COLORS.street;
  current=byId.get(current.blockId||current.parentId);
 }return null;
}
