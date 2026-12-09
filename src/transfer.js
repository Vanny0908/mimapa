import { newFeature, validateFeature, duplicateKey } from './utils.js';
export const FIELDS = ['id','type','name','blockCode','urbanization','sector','district','province','department','lat','lng','color','opacity','description','references','blockId','parentId','areaKind','numbering','addressNumber','createdAt','updatedAt','version','deleted','geometry'];
const portable = f => Object.fromEntries(FIELDS.map(k => [k, f[k] === undefined ? ({parentId:'',areaKind:'other',numbering:'none',addressNumber:''}[k]) : f[k]]));
export function serialize(features, format) {
  const records = features.map(portable);
  if (format === 'json') return JSON.stringify({ app: 'MiMapa', schemaVersion: 1, exportedAt: new Date().toISOString(), features: records }, null, 2);
  if (format === 'geojson') return JSON.stringify({ type: 'FeatureCollection', features: records.map(f => { const geometry = f.geometry ? { type: 'Polygon', coordinates: [[...f.geometry.map(p => [p.lng,p.lat]), [f.geometry[0].lng,f.geometry[0].lat]]] } : { type: 'Point', coordinates: [f.lng,f.lat] }; return { type: 'Feature', id: f.id, geometry, properties: f }; }) }, null, 2);
  const quote = v => `"${String(v ?? '').replace(/"/g,'""')}"`;
  return '\ufeff' + [FIELDS.map(quote).join(','), ...records.map(f => FIELDS.map(k => quote(k === 'geometry' ? JSON.stringify(f[k]) : f[k])).join(','))].join('\r\n');
}
function parseCSV(text) {
  const rows = []; let row = [], field = '', quoted = false;
  text = text.replace(/^\ufeff/, '');
  for (let i=0;i<text.length;i++) {
    const c=text[i]; if (c === '"') { if (quoted && text[i+1] === '"') {field+='"';i++;} else quoted=!quoted; }
    else if (!quoted && (c===',' || c==='\n' || c==='\r')) {row.push(field);field='';if(c!==','){rows.push(row);row=[];if(c==='\r'&&text[i+1]==='\n')i++;}}
    else field+=c;
  }
  if (quoted) throw new Error('CSV con comillas sin cerrar.');
  if(field||row.length){row.push(field);rows.push(row);}
  const headers=rows.shift(); if(!headers?.includes('name') || !headers.includes('lat'))throw new Error('Cabecera CSV inválida.');
  return rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(headers.map((k,i)=>[k,r[i]??'']))).map(f=>({...f,lat:Number(f.lat),lng:Number(f.lng),opacity:Number(f.opacity || 0.2),version:Number(f.version || 0),deleted:f.deleted==='true',geometry:f.geometry?JSON.parse(f.geometry):null}));
}
export function parseImport(text, filename, existing) {
  if(text.length>10000000)throw new Error('El archivo supera los 10 MB. Divide la copia antes de importarla.');
  let raw;
  if(filename.toLowerCase().endsWith('.csv'))raw=parseCSV(text);
  else {
    let data;try{data=JSON.parse(text);}catch{throw new Error('El archivo no contiene JSON válido.');}
    if(data?.type==='FeatureCollection' && Array.isArray(data.features))raw=data.features.map(f=>{
      if(!f?.geometry || !['Point','Polygon'].includes(f.geometry.type) || !Array.isArray(f.geometry.coordinates))throw new Error('Solo se admiten puntos y polígonos simples con coordenadas.');
      const polygon=f.geometry.type==='Polygon';
      if(polygon && f.geometry.coordinates.length!==1)throw new Error('No se admiten polígonos con huecos.');
      if(polygon){const r=f.geometry.coordinates[0];if(!Array.isArray(r)||r.length<4||JSON.stringify(r[0])!==JSON.stringify(r.at(-1)))throw new Error('El anillo del polígono debe estar cerrado.');}
      const ring=polygon?f.geometry.coordinates[0].slice(0,-1):null;
      const first=polygon?ring[0]:f.geometry.coordinates;
      return {...f.properties,id:f.properties?.id||f.id,lat:f.properties?.lat??first[1],lng:f.properties?.lng??first[0],geometry:ring?.map(p=>({lat:p[1],lng:p[0]}))||null};
    });
    else if(data?.schemaVersion===1 && Array.isArray(data.features))raw=data.features;
    else throw new Error('Usa una copia JSON versión 1, GeoJSON o CSV de MiMapa.');
  }
  if(!Array.isArray(raw)||raw.length>10000)throw new Error('Máximo 10 000 registros por importación.');
  const ids=new Set(),keys=new Map(); const byId=new Map(existing.map(f=>[f.id,f])), byKey=new Map(existing.map(f=>[duplicateKey(f),f]));
  return raw.map((r,i)=>{
    try {
      const cleaned=Object.fromEntries(FIELDS.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]]));
      const f=newFeature(cleaned); if(typeof f.id!=='string'||!/^[-\w]{1,128}$/.test(f.id))throw new Error('Identificador inválido.');
      validateFeature(f); const key=duplicateKey(f); const match=byId.get(f.id)||byKey.get(key);
      if(ids.has(f.id)||keys.has(key))return {feature:f,duplicate:true,internal:true,match:{id:match?.id||keys.get(key)||f.id}};
      ids.add(f.id);keys.set(key,match?.id||f.id);return {feature:f,duplicate:!!match,match};
    } catch(e) { throw new Error(`Registro ${i+1}: ${e.message}`); }
  });
}
export function download(features, format) {
  const blob=new Blob([serialize(features,format)],{type:format==='csv'?'text/csv;charset=utf-8':'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`MiMapa-${new Date().toISOString().slice(0,10)}.${format}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
