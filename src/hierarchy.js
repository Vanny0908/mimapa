import { isAvenue } from './colors.js';
export const NUMBERING = { none: 'Por identificar', even: 'Números pares', odd: 'Números impares', mixed: 'Pares e impares' };
// Los rangos usan addressNumber en zonas/tramos; se conservan las reglas de sincronización existentes.
export const hasCustomNumbering=f=>!!f&&['zone','sector','park','street'].includes(f.type)&&(!f.numbering||f.numbering==='none')&&!!f.addressNumber?.trim();
export function numberingRange(f){if(!hasCustomNumbering(f))return null;const match=f.addressNumber.match(/^\s*(\d+)\s*[-–—]\s*(\d+)\s*$/);if(!match)return null;const start=Number(match[1]),end=Number(match[2]);return start<=end?[start,end]:null;}
export const numberingLabel=f=>hasCustomNumbering(f)?f.addressNumber:({none:'Sin especificar',even:'Pares',odd:'Impares',mixed:'Pares e impares'}[f.numbering||'none']||'Sin especificar');
export const AREA_KINDS = { urbanization: 'Urbanización', park: 'Parque', settlement: 'A.A.H.H. / asentamiento', street: 'Calle', passage: 'Pasaje', other: 'Otra zona' };
export const CONTAINER_TYPES = new Set(['zone','sector','block','park','street']);
export const parentId = f => f.blockId || f.parentId || '';
export function ancestors(feature, byId) {
  const visited = new Set([feature.id]); const result = []; let id = parentId(feature);
  while (id && !visited.has(id)) { visited.add(id); const f = byId.get(id); if (!f) break; result.unshift(f); id = parentId(f); }
  return result;
}
export function ancestorNames(f, byId) {
  return ancestors(f, byId).map(p => [p.name,p.blockCode,p.urbanization,p.sector,['zone','street'].includes(p.type)?AREA_KINDS[p.areaKind]:p.type==='park'?'Parque':'',NUMBERING[p.numbering]].filter(Boolean).join(' ')).join(' ');
}
export function hierarchyLabel(f, features) {
  return [...ancestors(f,new Map(features.map(p=>[p.id,p]))),f].map(p => p.type==='block'?`Mz. ${p.blockCode||p.name}`:p.name).join(' → ');
}
export function validateHierarchy(f, features) {
  const byId = new Map(features.map(p=>[p.id,p])); const seen = new Set([f.id]); let id = parentId(f);
  while (id) {
    if (seen.has(id)) throw new Error('Una zona no puede estar dentro de sí misma ni formar un ciclo.');
    seen.add(id); const p=byId.get(id);
    if (!p || p.deleted || !CONTAINER_TYPES.has(p.type)) throw new Error('Elige una zona, sector, manzana o cuadra existente y activa.');
    id=parentId(p);
  }
  const policy = [...ancestors(f,byId)].reverse().find(p=>p.type==='sector'||(p.numbering && p.numbering!=='none'));
  const number=f.addressNumber||(f.type==='block' && /^\d+$/.test(f.blockCode)?f.blockCode:'');
  if (policy && ['even','odd'].includes(policy.numbering) && number) {
    if (!/^\d+$/.test(number) || Number(number)%2 !== (policy.numbering==='even'?0:1)) throw new Error(`Este sector utiliza ${NUMBERING[policy.numbering].toLowerCase()}. Revisa el número de vivienda o lote.`);
  }
  return f;
}

export const isStreet=f=>!!f&&f.type==='street'&&!isAvenue(f)&&f.areaKind!=='passage'&&!/^\s*pasaje\b/i.test(f.name||'');
export const sectionGroupLabel=f=>isAvenue(f)?'Avenida':isStreet(f)?'Calle':'Parque';
export const sectionGroupTitle=f=>{const label=sectionGroupLabel(f);return new RegExp('^'+label+'\\s','i').test(f.name||'')||isAvenue(f)?f.name:label+' '+f.name;};
export const isSectionGroup=f=>!!f&&(f.type==='park'||isAvenue(f)||isStreet(f));
export const sectionParent=(f,features)=>f.type==='sector'?features.find(p=>p.id===f.parentId&&!p.deleted&&isSectionGroup(p)):null;
