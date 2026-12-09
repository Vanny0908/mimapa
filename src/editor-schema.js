import { categoryColor, isAvenue } from './colors.js';
import { DEFAULT_LOCATION, COLORS } from './config.js';
import { normalize, newFeature } from './utils.js';
import { ancestors, parentId, AREA_KINDS, NUMBERING, isSectionGroup, hasCustomNumbering, isStreet } from './hierarchy.js';
export function editorValues(feature,point){
 const defaults={type:'block',name:'',blockCode:'',urbanization:'',sector:'',lat:point.lat,lng:point.lng,color:COLORS[0],opacity:.2,description:'',references:'',blockId:'',parentId:'',areaKind:'other',numbering:'none',addressNumber:'',...DEFAULT_LOCATION};
 const value={...defaults,...feature};for(const key of Object.keys(DEFAULT_LOCATION))value[key]=feature?.[key]||DEFAULT_LOCATION[key];
 if(hasCustomNumbering(value))value.numbering='other';
 if(value.type==='zone'&&!value.name)value.name=value.urbanization||'';return value;
}
export const areaNameKey=value=>normalize(value).replace(/^(aahh|asentamiento humano|asentamiento)\s+/, '').trim();
export function matchingZones(name,kind,features,location=DEFAULT_LOCATION,ignoreId){
 const key=areaNameKey(name);if(!key)return [];
 return features.filter(f=>!f.deleted&&f.id!==ignoreId&&f.type==='zone'&&areaNameKey(f.name||f.urbanization)===key&&(!kind||f.areaKind===kind||!f.areaKind||f.areaKind==='other')&&Object.keys(DEFAULT_LOCATION).every(k=>normalize(f[k]||DEFAULT_LOCATION[k])===normalize(location[k]||DEFAULT_LOCATION[k])));
}
export function matchingParks(name,features,location=DEFAULT_LOCATION,ignoreId){
 const key=normalize(name).replace(/^parque\s+/,'');if(!key)return [];
 return features.filter(f=>!f.deleted&&f.id!==ignoreId&&f.type==='park'&&normalize(f.name).replace(/^parque\s+/,'')===key&&Object.keys(DEFAULT_LOCATION).every(k=>normalize(f[k]||DEFAULT_LOCATION[k])===normalize(location[k]||DEFAULT_LOCATION[k])));
}
export function containingZone(feature,features){const byId=new Map(features.map(f=>[f.id,f]));return [...ancestors(feature,byId),feature].find(f=>f.type==='zone'&&!f.deleted);}
export function prepareEditorData(raw,features,ignoreId){
 const data={...raw};delete data.customNumbering;
 if(data.numbering==='other'){const text=String(raw.customNumbering||'').trim();if(!text||text.length>160)throw new Error('Escribe la numeración o rango, por ejemplo 1-100 (máximo 160 caracteres).');data.numbering='none';data.addressNumber=text;}else if(['zone','sector','park','street','avenue'].includes(data.type))data.addressNumber='';delete data.inlineZoneName;delete data.inlineZoneKind;for(const key of ['name','blockCode','urbanization','sector','description','references','blockId','parentId','addressNumber'])data[key]=String(data[key]||'').trim();
 if(data.type==='block'&&!data.blockCode&&features.some(f=>!f.deleted&&f.id===(data.parentId||data.blockId)&&isSectionGroup(f))){data.type='sector';data.name=NUMBERING[data.numbering||'none']||'Por identificar';}
 if(data.type==='avenue'){if(!data.name)throw new Error('Escribe el nombre de la avenida.');data.type='street';if(!/^\s*(avenida\b|av\.)/i.test(data.name))data.name=`Avenida ${data.name}`;}
 if(data.type==='street'&&data.areaKind!=='passage'&&/^\d+$/.test(data.name))data.name=`Calle ${data.name}`;
 data.lat=Number(data.lat);data.lng=Number(data.lng);data.opacity=Number(data.opacity);for(const k of Object.keys(DEFAULT_LOCATION))data[k]=String(data[k]||DEFAULT_LOCATION[k]).trim();
 if(isAvenue(data)&&matchingAvenues(data.name,features,data,ignoreId).length)throw new Error('Esta avenida ya existe. Selecciónala para añadir un tramo a la misma avenida.');
 if(isStreet(data)&&matchingStreets(data.name,features,data,ignoreId).length)throw new Error('Esta calle ya existe. Selecciónala para añadir un tramo a la misma calle.');
 if(data.type==='zone'){
   if(!areaNameKey(data.name))throw new Error('Escribe el nombre de la urbanización o A.A.H.H.; por ejemplo, Alejandro Taboada.');
   if(matchingZones(data.name,data.areaKind,features,data,ignoreId).length)throw new Error('Esta urbanización o A.A.H.H. ya está registrada. Selecciónala para añadir una manzana.');
   data.urbanization=data.name;data.blockCode='';data.blockId='';
 }else{
   if(data.type==='park'&&matchingParks(data.name,features,data,ignoreId).length)throw new Error('Este parque ya existe. Selecciónalo para añadir una sección del mismo parque.');
   if(data.blockId&&!data.parentId)data.parentId=data.blockId;
   const parent=features.find(f=>f.id===data.parentId&&!f.deleted);
   data.blockId=parent?.type==='block'&&data.type!=='block'?parent.id:'';
   const zone=containingZone({...data,id:ignoreId||'draft'},features);if(zone)data.urbanization=zone.name;
   const chain=ancestors({...data,id:ignoreId||'draft'},new Map(features.map(f=>[f.id,f]))),sector=[...chain].reverse().find(f=>f.type==='sector');if(sector&&!data.sector)data.sector=sector.name;
   if(data.type==='block'){
     if(!data.blockCode)throw new Error('Escribe la letra o código de manzana, por ejemplo G.');const old=features.find(f=>f.id===ignoreId);if(!old||old.type!=='block'||!data.name||normalize(data.name)===normalize(`Mz. ${old.blockCode}`))data.name=`Mz. ${data.blockCode}`;
     if(data.parentId&&features.some(f=>!f.deleted&&f.id!==ignoreId&&f.type==='block'&&parentId(f)===data.parentId&&normalize(f.blockCode)===normalize(data.blockCode)))throw new Error('Esa manzana ya existe en el grupo seleccionado. Abre su ficha para editarla o usa otro código.');
   }else if(parent?.type==='block')data.blockCode=parent.blockCode;
 }
 data.color=categoryColor(data,features)||data.color;
 return data;
}

export function inlineZone(raw,features){
 if(raw.type!=='block'||raw.parentId||raw.blockId||!String(raw.inlineZoneName||'').trim())return null;
 const enteredName=String(raw.inlineZoneName).trim(),name=raw.inlineZoneKind==='avenue'&&!/^\s*(avenida\b|av\.)/i.test(enteredName)?`Avenida ${enteredName}`:enteredName,kind=raw.inlineZoneKind==='avenue'?'street':Object.hasOwn(AREA_KINDS,raw.inlineZoneKind)?raw.inlineZoneKind:'urbanization';
 const type=kind==='park'?'park':['street','passage'].includes(kind)?'street':'zone';
 const matches=type==='park'?matchingParks(name,features,raw):raw.inlineZoneKind==='avenue'?matchingAvenues(name,features,raw):type==='zone'?matchingZones(name,kind,features,raw):features.filter(f=>!f.deleted&&f.type==='street'&&(f.areaKind===kind||(kind==='street'&&(!f.areaKind||f.areaKind==='other')))&&areaNameKey(f.name)===areaNameKey(name)&&Object.keys(DEFAULT_LOCATION).every(k=>normalize(f[k]||DEFAULT_LOCATION[k])===normalize(raw[k]||DEFAULT_LOCATION[k])));
 if(matches.length>1)throw new Error('Hay varias zonas con ese nombre. Elige la correcta en el grupo existente.');
 if(matches.length)return {zone:matches[0],isNew:false};
 if(!areaNameKey(name))throw new Error('Escribe el nombre de la zona, además de su tipo.');
 return {zone:newFeature({type,name,urbanization:type==='zone'?name:'',areaKind:kind,lat:Number(raw.lat),lng:Number(raw.lng),district:raw.district||DEFAULT_LOCATION.district,province:raw.province||DEFAULT_LOCATION.province,department:raw.department||DEFAULT_LOCATION.department,color:categoryColor({type,name,areaKind:kind})||raw.color||COLORS[0]}),isNew:true};
}

export function matchingAvenues(name,features,location=DEFAULT_LOCATION,ignoreId){
 const key=normalize(name).replace(/^(avenida|av)\s+/,'');if(!key)return [];
 return features.filter(f=>!f.deleted&&f.id!==ignoreId&&f.type==='street'&&isAvenue(f)&&normalize(f.name).replace(/^(avenida|av)\s+/,'')===key&&Object.keys(DEFAULT_LOCATION).every(k=>normalize(f[k]||DEFAULT_LOCATION[k])===normalize(location[k]||DEFAULT_LOCATION[k])));
}

export function matchingStreets(name,features,location=DEFAULT_LOCATION,ignoreId){
 const key=normalize(name).replace(/^calle\s+/,'');if(!key)return [];
 return features.filter(f=>!f.deleted&&f.id!==ignoreId&&isStreet(f)&&normalize(f.name).replace(/^calle\s+/,'')===key&&Object.keys(DEFAULT_LOCATION).every(k=>normalize(f[k]||DEFAULT_LOCATION[k])===normalize(location[k]||DEFAULT_LOCATION[k])));
}
