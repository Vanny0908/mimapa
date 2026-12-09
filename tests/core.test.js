import {categoryColor,CATEGORY_COLORS} from '../src/colors.js';
import { describe, it, expect } from 'vitest';
import { newFeature, normalize, searchFeatures, duplicateKey, validateFeature, canApply, escapeHTML } from '../src/utils.js';
import { serialize, parseImport } from '../src/transfer.js';
const block = () => newFeature({ name:'Mz. H',blockCode:'H',urbanization:'Los Ejidos',lat:-5.19449,lng:-80.63282,description:'Frente al jardín' });
describe('Registros y búsqueda',()=>{
  it('valida datos reales y rechaza coordenadas fuera del planeta',()=>{expect(validateFeature(block()).lat).toBe(-5.19449);expect(()=>newFeature({...block(),lat:91})).toThrow('Coordenadas');expect(()=>newFeature({...block(),geometry:[{lat:0,lng:0}]})).toThrow('perímetro');});
  it('normaliza tildes y abreviaturas sin confundir H y AA',()=>{expect(normalize('URB. Jardín — Manzana H')).toBe('jardin h');for(const q of ['Mz H','Manzana H','Los Ejidos H','jardin'])expect(searchFeatures([block()],q)).toHaveLength(1);expect(searchFeatures([block()],'Mz AA')).toHaveLength(0);});
  it('busca lotes por el código y urbanización de su manzana asociada',()=>{const b=block(),lot=newFeature({type:'lot',name:'Lote 12',blockId:b.id,lat:b.lat,lng:b.lng});for(const q of ['Mz H lote 12','Los Ejidos H lote 12'])expect(searchFeatures([b,lot],q).map(f=>f.id)).toEqual([lot.id]);});
  it('no devuelve lugares de la papelera',()=>expect(searchFeatures([{...block(),deleted:true}],'H')).toHaveLength(0));
  it('detecta duplicados pese a tildes y distingue posiciones',()=>{const b=block();expect(duplicateKey(b)).toBe(duplicateKey({...b,name:'MZ H'}));expect(duplicateKey(b)).not.toBe(duplicateKey({...b,lat:b.lat+.01}));});
  it('escapa contenido introducido por el usuario',()=>expect(escapeHTML('<img onerror="x">')).toBe('&lt;img onerror=&quot;x&quot;&gt;'));
});
describe('Copias completas y validación de importaciones',()=>{
  for(const format of ['json','geojson','csv'])it(`conserva polígonos y textos al exportar e importar ${format}`,()=>{const f=block();f.geometry=[{lat:-5.19,lng:-80.63},{lat:-5.20,lng:-80.63},{lat:-5.20,lng:-80.64}];f.description='Una "esquina", con coma\ny salto de línea';f.deleted=true;const rows=parseImport(serialize([f],format),`mapa.${format}`,[]);expect(rows[0].feature).toEqual(f);});
  it('detecta duplicados contra el mapa y dentro del archivo',()=>{const f=block();const rows=parseImport(serialize([f,f],'json'),'mapa.json',[f]);expect(rows[0].duplicate).toBe(true);expect(rows[1].internal).toBe(true);});
  it('rechaza archivos arbitrarios, códigos de tipo desconocidos y polígonos corruptos',()=>{expect(()=>parseImport('{}','mapa.json',[])).toThrow('versión');expect(()=>parseImport(serialize([{...block(),type:'bad'}],'json'),'mapa.json',[])).toThrow('Tipo');expect(()=>parseImport(serialize([{...block(),geometry:[{lat:NaN,lng:0},{lat:0,lng:0},{lat:1,lng:0}]}],'json'),'mapa.json',[])).toThrow('vértices');});
});
describe('Concurrencia e idempotencia',()=>{
  it('admite la versión esperada, detecta edición simultánea y permite reintentos',()=>{const op={id:'mutation-1',baseVersion:2};expect(canApply({version:2},op)).toBe(true);expect(canApply({version:3},op)).toBe(false);expect(canApply({version:3,mutationId:'mutation-1'},op)).toBe(true);expect(canApply(null,{id:'new',baseVersion:0})).toBe(true);});
});

it('conserva anotaciones pendientes completas en búsquedas y copias',()=>{const f=newFeature({type:'pending',name:'Urb. Aproviser 1ra etapa mz. C',lat:-4.57,lng:-81.27,color:'#e49b38'});expect(searchFeatures([f],'pendiente Aproviser C')).toEqual([f]);for(const format of ['json','csv','geojson'])expect(parseImport(serialize([f],format),`mapa.${format}`,[])[0].feature).toEqual(f);});

it('asigna colores por categoría e hereda el grupo sin tocar los datos guardados',()=>{const zone=newFeature({type:'zone',name:'Zona',areaKind:'urbanization',color:'#11695e'}),block=newFeature({name:'Mz. A',parentId:zone.id}),section=newFeature({type:'sector',name:'Por identificar',parentId:'park'}),park=newFeature({id:'park',type:'park',name:'59',color:'#e49b38',description:'Anotación original: Parque 59'});expect(categoryColor(zone)).toBe(CATEGORY_COLORS.urbanization);expect(categoryColor(block,[zone,block])).toBe(CATEGORY_COLORS.urbanization);expect(categoryColor(section,[park,section])).toBe(CATEGORY_COLORS.park);expect(categoryColor(park)).toBe(CATEGORY_COLORS.park);expect(park.color).toBe('#e49b38');expect(categoryColor({...zone,areaKind:'settlement'})).toBe(CATEGORY_COLORS.settlement);expect(categoryColor({type:'street',name:'Avenida A'})).toBe(CATEGORY_COLORS.avenue);expect(categoryColor({type:'street',name:'Av. A'})).toBe(CATEGORY_COLORS.avenue);expect(categoryColor({...park,type:'pending'})).toBe(null);expect(categoryColor({...block,parentId:block.id},[block])).toBe(null);});

it('busca el número dentro del rango y del nombre de la avenida correctos',()=>{const a=newFeature({type:'street',name:'Avenida A',addressNumber:'1-100'}),b=newFeature({type:'sector',name:'Por identificar',parentId:a.id,addressNumber:'100-140'}),c=newFeature({type:'street',name:'Avenida B',addressNumber:'1-100'});expect(searchFeatures([a,b,c],'Avenida A 91')).toEqual([a]);expect(searchFeatures([a,b,c],'Avenida A 120')).toEqual([b]);expect(searchFeatures([a,b,c],'Avenida A 150')).toEqual([]);expect(searchFeatures([a,b,c],'Avenida A 100')).toEqual([a,b]);});

it('no interpreta el número del nombre del parque como número de casa',()=>{const park=newFeature({type:'park',name:'Parque 15',addressNumber:'100-140'}),section=newFeature({type:'sector',name:'Por identificar',parentId:park.id,addressNumber:'141-200'});expect(searchFeatures([park,section],'Parque 15')).toEqual([park,section]);});
