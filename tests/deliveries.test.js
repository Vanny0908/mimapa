import { describe, it, expect, vi } from 'vitest';
import { serialize, parseImport } from '../src/transfer.js';
import { newFeature, searchFeatures } from '../src/utils.js';
import { hierarchyLabel, validateHierarchy } from '../src/hierarchy.js';
import { newRun, addPackage, changeStatus, pendingStops, validateRun, navigationLinks } from '../src/deliveries.js';
import { groupStops, estimateRoute, roadRoute, ROUTING_BASE } from '../src/routing.js';
const place=(data={})=>newFeature({name:'Lote 24',type:'lot',lat:-4.57722,lng:-81.27194,...data});
describe('Zonas y sectores propios',()=>{
  it('permite barrios no publicados y busca por toda su jerarquía',()=>{const zone=place({type:'zone',name:'Nueva Esperanza',areaKind:'settlement'}),sector=place({type:'sector',name:'Sector frente al parque',parentId:zone.id,numbering:'even'}),block=place({type:'block',name:'Mz H',blockCode:'H',parentId:sector.id}),lot=place({parentId:block.id,addressNumber:'24'}),all=[zone,sector,block,lot];expect(hierarchyLabel(lot,all)).toContain('Nueva Esperanza → Sector');expect(searchFeatures(all,'Nueva Esperanza H 24').map(f=>f.id)).toEqual([lot.id]);expect(validateHierarchy(lot,all)).toBe(lot);expect(()=>validateHierarchy({...lot,addressNumber:'25'},all)).toThrow('pares');expect(()=>validateHierarchy({...block,blockCode:'3'},all)).toThrow('pares');});
  it('conserva nombres y relaciones en las tres clases de copia',()=>{
    const zone=place({type:'zone',name:'Nueva zona',areaKind:'settlement'}),sector=place({type:'sector',name:'Lado impar',parentId:zone.id,numbering:'odd'}),lot=place({parentId:sector.id,addressNumber:'15'});
    for(const format of ['json','geojson','csv']){const result=parseImport(serialize([zone,sector,lot],format),`mapa.${format}`,[]).map(r=>r.feature);expect(result).toEqual([zone,sector,lot]);}
  });
  it('rechaza ciclos y contenedores inexistentes',()=>{const a=place({type:'zone'}),b=place({type:'sector',parentId:a.id});expect(()=>validateHierarchy({...a,parentId:b.id},[a,b])).toThrow('ciclo');expect(()=>validateHierarchy({...b,parentId:'missing'},[a,b])).toThrow('existente');});
});
describe('Paquetes y paradas',()=>{
  it('agrupa varios paquetes en una parada y no los pierde al completar uno',()=>{const f=place();let run=addPackage(newRun(),f,'P1','Zona → Lote 24');run=addPackage(run,f,'P2','Zona → Lote 24');expect(pendingStops(run)).toHaveLength(1);expect(pendingStops(run)[0].packageIds).toHaveLength(2);run=changeStatus(run,run.packages[0].id,'delivered');expect(pendingStops(run)).toHaveLength(1);run=changeStatus(run,run.packages[1].id,'delivered');expect(pendingStops(run)).toHaveLength(0);});
  it('rechaza códigos repetidos y datos corruptos',()=>{const f=place(),run=addPackage(newRun(),f,'P1','Lugar');expect(()=>addPackage(run,f,'p1','Lugar')).toThrow('repetido');expect(()=>validateRun({...run,packages:[{...run.packages[0],lat:100}]})).toThrow('inválido');});
  it('distingue el orden estimado de una ruta por calles',()=>{const origin={lat:0,lng:0},stops=[{id:'far',lat:0,lng:.03},{id:'near',lat:0,lng:.01}];const route=estimateRoute(origin,stops);expect(route.stopIds).toEqual(['near','far']);expect(route.provider).toBe('estimate');expect(route.duration).toBeNull();expect(route.geometry).toEqual([]);expect(estimateRoute(origin,stops,true).distance).toBeGreaterThan(route.distance);});
  it('usa coordenadas en navegación externa y valida el destino',()=>{expect(navigationLinks(place()).google).toContain('travelmode=driving');expect(()=>navigationLinks({lat:100,lng:0})).toThrow('inválido');});
});
describe('Integración del proveedor de rutas (respuestas controladas)',()=>{
  const origin={lat:0,lng:0},stops=[{id:'one',lat:0,lng:.01},{id:'two',lat:0,lng:.02}];
  it('usa los endpoints vigentes y conserva el orden y geometría de calles',async()=>{const fetchImpl=vi.fn().mockResolvedValueOnce({ok:true,json:async()=>({code:0,unassigned:[],routes:[{steps:[{type:'start'},{type:'job',job:2},{type:'job',job:1}]}]})}).mockResolvedValueOnce({ok:true,json:async()=>({features:[{geometry:{type:'LineString',coordinates:[[0,0],[.02,0],[.01,0]]},properties:{summary:{distance:3000,duration:600}}}]})});const result=await roadRoute(origin,stops,{key:'key-de-prueba',fetchImpl});expect(fetchImpl.mock.calls[0][0]).toBe(`${ROUTING_BASE}/vroom/v0`);expect(fetchImpl.mock.calls[1][0]).toContain('/openrouteservice/v2/directions/driving-car/geojson');expect(result.stopIds).toEqual(['two','one']);expect(result.geometry[1]).toEqual({lat:0,lng:.02});const request=JSON.parse(fetchImpl.mock.calls[0][1].body);expect(request.jobs[0]).not.toHaveProperty('name');});
  it('rechaza paradas inaccesibles sin inventar un recorrido',async()=>{const fetchImpl=vi.fn().mockResolvedValue({ok:true,json:async()=>({code:0,unassigned:[{id:1}],routes:[]})});await expect(roadRoute(origin,stops,{key:'key',fetchImpl})).rejects.toThrow('accesible');expect(fetchImpl).toHaveBeenCalledTimes(1);});
  it('explica las cuotas y exige una clave solo para el proveedor',async()=>{await expect(roadRoute(origin,stops,{key:''})).rejects.toThrow('clave');const fetchImpl=vi.fn().mockResolvedValue({ok:false,status:429});await expect(roadRoute(origin,stops,{key:'key',fetchImpl})).rejects.toThrow('cuota');});
});
