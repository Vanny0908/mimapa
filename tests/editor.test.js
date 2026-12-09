import { describe, it, expect } from 'vitest';
import { DEFAULT_LOCATION } from '../src/config.js';
import { editorValues, matchingZones, prepareEditorData, inlineZone, matchingAvenues } from '../src/editor-schema.js';
import { newFeature, duplicateKey } from '../src/utils.js';
const zone=(overrides={})=>newFeature({type:'zone',name:'Alejandro Taboada',areaKind:'urbanization',lat:-4.57,lng:-81.27,...overrides});
const raw=data=>({...editorValues(null,{lat:-4.57,lng:-81.27}),...data});
describe('Registro simplificado',()=>{
 it('completa Pariñas, Talara y Piura y conserva ubicaciones explícitas anteriores',()=>{expect(editorValues(null,{lat:0,lng:0})).toMatchObject(DEFAULT_LOCATION);expect(editorValues({district:'Máncora',province:'Talara',department:'Piura'},{lat:0,lng:0}).district).toBe('Máncora');expect(newFeature({name:'Parque',type:'park'})).toMatchObject(DEFAULT_LOCATION);});
 it('guarda una urbanización por su nombre sin mezclarla con un código de manzana',()=>{const data=prepareEditorData(raw({type:'zone',areaKind:'urbanization',name:'Alejandro Taboada',blockCode:'G'}),[]);expect(data).toMatchObject({name:'Alejandro Taboada',urbanization:'Alejandro Taboada',blockCode:'',...DEFAULT_LOCATION});});
 it('encuentra nombres equivalentes y excluye eliminadas, otras ubicaciones y clases distintas',()=>{const f=zone(),different=zone({district:'Otra ciudad'}),deleted=zone({deleted:true}),aa=zone({areaKind:'settlement'});expect(matchingZones('Urb. ALEJANDRO TABOADA','urbanization',[f,different,deleted,aa])).toEqual([f]);});
 it('evita crear la misma zona de nuevo y permite editar la existente',()=>{const f=zone();expect(()=>prepareEditorData(raw({type:'zone',areaKind:'urbanization',name:'alejandro taboada'}),[f])).toThrow('ya está registrada');expect(prepareEditorData(raw({type:'zone',areaKind:'urbanization',name:'Alejandro Taboada'}),[f],f.id).name).toBe(f.name);});
 it('genera el nombre de la manzana y hereda la urbanización seleccionada',()=>{const f=zone();expect(prepareEditorData(raw({type:'block',blockCode:'G',parentId:f.id}),[f])).toMatchObject({name:'Mz. G',blockCode:'G',urbanization:'Alejandro Taboada',parentId:f.id});});
 it('evita repetir una letra dentro del mismo grupo sin prohibirla en otro',()=>{const a=zone(),b=zone({name:'Otra'}),g=newFeature({name:'Mz. G',blockCode:'G',parentId:a.id});expect(()=>prepareEditorData(raw({type:'block',blockCode:'g',parentId:a.id}),[a,b,g])).toThrow('ya existe');expect(prepareEditorData(raw({type:'block',blockCode:'G',parentId:b.id}),[a,b,g]).parentId).toBe(b.id);expect(prepareEditorData(raw({type:'block',blockCode:'H',name:'Mz. G',parentId:a.id}),[a,b,g],g.id).name).toBe('Mz. H');});
});

it('reutiliza zonas equivalentes y no envía campos del formulario al almacenamiento',()=>{const f=zone(),r=raw({type:'block',blockCode:'C',inlineZoneName:'URB. Alejandro Taboada',inlineZoneKind:'urbanization'});expect(inlineZone(r,[f])).toEqual({zone:f,isNew:false});const created=inlineZone({...r,inlineZoneName:'Aproviser'},[]);expect(created.isNew).toBe(true);const data=prepareEditorData({...r,parentId:created.zone.id},[created.zone]);expect(data).not.toHaveProperty('inlineZoneName');expect(data).not.toHaveProperty('inlineZoneKind');expect(data.urbanization).toBe('Aproviser');});

for(const [kind,type] of [['park','park'],['street','street'],['passage','street'],['other','zone']])it(`crea y reutiliza grupo ${kind} en el formulario de manzana`,()=>{const r=raw({type:'block',blockCode:'C',inlineZoneName:'Grupo 27',inlineZoneKind:kind});const result=inlineZone(r,[]);expect(result.zone.type).toBe(type);expect(result.zone.areaKind).toBe(kind);expect(inlineZone(r,[result.zone])).toEqual({zone:result.zone,isNew:false});});

it('permite la misma letra de manzana en grupos diferentes aunque sus puntos coincidan',()=>{const f=newFeature({type:'block',name:'Mz. A',blockCode:'A',lat:-4.57,lng:-81.27,parentId:'park-one'});expect(duplicateKey(f)).not.toBe(duplicateKey({...f,parentId:'street-two'}));});

it('guardar una sección del parque no exige código de manzana ni nombre nuevo',()=>{const park=newFeature({type:'park',name:'24'}),data=prepareEditorData(raw({type:'block',name:'',blockCode:'',parentId:park.id,numbering:'odd'}),[park]);expect(data).toMatchObject({type:'sector',parentId:park.id,numbering:'odd',name:'Números impares',blockCode:''});});

it('registra una avenida con la clasificación existente y color propio sin cambiar las reglas',()=>{const result=inlineZone(raw({inlineZoneKind:'avenue',inlineZoneName:'A'}),[]);expect(result.zone).toMatchObject({type:'street',areaKind:'street',name:'Avenida A',color:'#d05e56'});expect(inlineZone(raw({inlineZoneKind:'avenue',inlineZoneName:'A'}),[result.zone]).isNew).toBe(false);});

it('el acceso directo Avenida guarda una vía compatible y sin duplicar el prefijo',()=>{for(const name of ['Mariscal Castilla','Avenida Mariscal Castilla']){expect(prepareEditorData(raw({type:'avenue',name}),[])).toMatchObject({type:'street',name:'Avenida Mariscal Castilla',color:'#d05e56'});}});

it('reutiliza la misma avenida con abreviaturas y permite secciones sin código',()=>{const avenue=newFeature({type:'street',name:'Avenida Bolognesi'});expect(matchingAvenues('Av. Bolognesi',[avenue])).toEqual([avenue]);expect(prepareEditorData(raw({type:'block',blockCode:'',name:'',parentId:avenue.id,numbering:'even'}),[avenue])).toMatchObject({type:'sector',parentId:avenue.id,numbering:'even',color:'#d05e56'});});
