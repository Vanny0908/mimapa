export const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import { TYPES, DEFAULT_LOCATION } from './config.js';
import { ancestorNames, ancestors, NUMBERING, AREA_KINDS, numberingRange } from './hierarchy.js';
export const uid = () => crypto.randomUUID();
export function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(manzana|mz|mza)\b/g, ' ').replace(/\b(urbanizacion|urb)\b/g, ' ').replace(/\ba[.\s]*a[.\s]*h[.\s]*h\.?/g, ' aahh ').replace(/\b(lote|lt)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}
export const title = f => f.type === 'block' ? `Mz. ${f.blockCode || f.name}` : f.name;
export const subtitle = f => [f.urbanization, f.sector, f.district].filter(Boolean).join(' · ');
export const coordinates = f => `${f.lat.toFixed(6)}, ${f.lng.toFixed(6)}`;
const isRangeAddressQuery=(f,query,byId)=>/(?:^|\s)\d+$/.test(String(query).trim())&&![f,...ancestors(f,byId)].some(p=>normalize(p.name)===normalize(query));
export function isRangeSearchMatch(f,query,byId=new Map()){const match=String(query).trim().match(/(?:^|\s)(\d+)$/),range=numberingRange(f);return !!(match&&range&&isRangeAddressQuery(f,query,byId)&&Number(match[1])>=range[0]&&Number(match[1])<=range[1]);}
export function searchFeatures(features, query) {
  const byId = new Map(features.map(f => [f.id, f]));
  const tokens = normalize(query).split(' ').filter(Boolean);
  return features.filter(f => {
    if (f.deleted) return false;
    const parent = byId.get(f.blockId);
    const words = normalize([f.name, f.type==='pending'?'pendiente temporal':'', TYPES[f.type]?.label, AREA_KINDS[f.areaKind], NUMBERING[f.numbering], f.blockCode, f.urbanization, f.sector, f.district, f.province, f.department, f.description, f.references, title(parent || f), ancestorNames(f, byId), f.areaKind==='settlement'?'aahh asentamiento':f.areaKind==='urbanization'?'urbanizacion':f.areaKind==='park'?'parque':'', f.addressNumber, parent?.urbanization, parent?.sector, parent?.district].join(' ')).split(' ');
    const range=numberingRange(f),numberQuery=isRangeAddressQuery(f,query,byId);
    if(range&&numberQuery)return isRangeSearchMatch(f,query,byId)&&tokens.slice(0,-1).every(t=>words.some(w=>t.length===1?w===t:w.startsWith(t)));
    return tokens.every(t => words.some(w => w.startsWith(t)));
  });
}
// Campos transitorios del formulario: no forman parte de un lugar ni de su copia de seguridad.
const EDITOR_FIELDS=new Set(['customNumbering','inlineZoneName','inlineZoneKind']);
export function cleanEditorFields(feature){return Object.keys(feature).some(k=>EDITOR_FIELDS.has(k))?Object.fromEntries(Object.entries(feature).filter(([key])=>!EDITOR_FIELDS.has(key))):feature;}
export function validateFeature(f) {
  if (typeof f.id !== 'string' || !/^[-\w]{1,128}$/.test(f.id)) throw new Error('Identificador inválido.');
  if (!Number.isInteger(f.version) || f.version < 0 || typeof f.deleted !== 'boolean') throw new Error('Versión o estado de papelera inválido.');
  if (typeof f.createdAt !== 'string' || typeof f.updatedAt !== 'string' || !Number.isFinite(Date.parse(f.createdAt)) || !Number.isFinite(Date.parse(f.updatedAt)) || f.createdAt.length > 40 || f.updatedAt.length > 40) throw new Error('Fecha inválida.');
  if (!Object.hasOwn(TYPES, f.type)) throw new Error('Tipo de registro inválido.');
  if (typeof f.name !== 'string' || !f.name.trim() || f.name.length > 160) throw new Error('Escribe un nombre de hasta 160 caracteres.');
  if (!Number.isFinite(f.lat) || Math.abs(f.lat) > 90 || !Number.isFinite(f.lng) || Math.abs(f.lng) > 180) throw new Error('Coordenadas inválidas.');
  if (!/^#[0-9a-f]{6}$/i.test(f.color)) throw new Error('Color inválido.');
  if (!Number.isFinite(f.opacity) || f.opacity < 0 || f.opacity > 1) throw new Error('Transparencia inválida.');
  for (const field of ['blockCode','urbanization','sector','district','province','department','description','references','blockId']) if (typeof f[field] !== 'string' || f[field].length > (['description','references'].includes(field) ? 3000 : 160)) throw new Error(`Campo inválido: ${field}.`);
  for (const key of ['parentId','addressNumber']) if (f[key] !== undefined && (typeof f[key] !== 'string' || f[key].length > 160)) throw new Error('Clasificación inválida.');
  if (f.numbering !== undefined && !['none','even','odd','mixed'].includes(f.numbering)) throw new Error('Numeración inválida.');
  if (f.areaKind !== undefined && !['urbanization','park','settlement','street','passage','other'].includes(f.areaKind)) throw new Error('Clase de zona inválida.');
  if (f.geometry !== null && (!Array.isArray(f.geometry) || f.geometry.length < 3 || f.geometry.length > 500 || f.geometry.some(p => !Number.isFinite(p.lat) || Math.abs(p.lat) > 90 || !Number.isFinite(p.lng) || Math.abs(p.lng) > 180))) throw new Error('El perímetro debe tener entre 3 y 500 vértices válidos.');
  return f;
}
export function newFeature(data) {
  return validateFeature({ id: uid(), type: 'block', name: '', blockCode: '', urbanization: '', sector: '', district: DEFAULT_LOCATION.district, province: DEFAULT_LOCATION.province, department: DEFAULT_LOCATION.department, lat: 0, lng: 0, geometry: null, color: '#11695e', opacity: 0.2, description: '', references: '', blockId: '', parentId: '', areaKind: 'other', numbering: 'none', addressNumber: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), version: 0, deleted: false, ...data });
}
export const duplicateKey = f => [normalize(f.type), normalize(f.name), normalize(f.urbanization), f.type==='block'?(f.parentId||f.blockId||''):'', Math.round(f.lat * 100000), Math.round(f.lng * 100000)].join('|');
export const canApply = (remote, operation) => remote?.mutationId === operation.id || (remote?.version || 0) === operation.baseVersion;
