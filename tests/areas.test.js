import { describe, it, expect } from 'vitest';
import { pointInArea, familyIds, searchGroups, routeGroupIds, nextBlockCode, mapGroups } from '../src/areas.js';
import { newFeature, searchFeatures, normalize } from '../src/utils.js';
const f=data=>newFeature({name:'Lugar',lat:-4.57722,lng:-81.27194,...data});
describe('Áreas rápidas',()=>{
 it('reconoce centros dentro del área y puntos en su borde',()=>{const points=[{lat:0,lng:0},{lat:0,lng:1},{lat:1,lng:1},{lat:1,lng:0}];expect(pointInArea({lat:.5,lng:.5},points)).toBe(true);expect(pointInArea(points[0],points)).toBe(true);expect(pointInArea({lat:2,lng:2},points)).toBe(false);});
 it('sugiere la siguiente letra o número de manzana',()=>{expect(nextBlockCode('Z')).toBe('AA');expect(nextBlockCode('AZ')).toBe('BA');expect(nextBlockCode('25')).toBe('26');expect(nextBlockCode('B1')).toBe('B2');});
});
describe('Grupos territoriales',()=>{
 it('resuelve descendientes por relaciones y evita ciclos',()=>{const zone=f({type:'zone',name:'Los Olivos'}),sector=f({type:'sector',parentId:zone.id}),block=f({type:'block',blockCode:'H',parentId:sector.id}),lot=f({type:'lot',blockId:block.id}),other=f({type:'block',blockCode:'X'});expect([...familyIds(zone.id,[zone,sector,block,lot,other])]).toEqual([zone.id,sector.id,block.id,lot.id]);expect(familyIds(zone.id,[{...zone,parentId:sector.id},sector]).size).toBe(2);});
 it('agrupa búsquedas de A.A.H.H. con manzanas sin perder coincidencias precisas',()=>{const zone=f({type:'zone',name:'Nuevo Sol',areaKind:'settlement'}),block=f({type:'block',blockCode:'H',parentId:zone.id}),all=[zone,block];expect(normalize('A.A.H.H.')).toBe('aahh');const groups=searchGroups(all,'A.A.H.H. Nuevo Sol H');expect(groups).toHaveLength(1);expect(groups[0].root.id).toBe(zone.id);expect(groups[0].matches.map(f=>f.id)).toEqual([block.id]);});
 it('encuentra parques por categoría y no fusiona zonas homónimas',()=>{const a=f({type:'zone',name:'Zona A'}),b=f({type:'zone',name:'Zona A'}),x=f({parentId:a.id}),y=f({parentId:b.id}),park=f({type:'park',name:'Central'});expect(searchGroups([a,b,x,y],'Zona A')).toHaveLength(2);expect(searchFeatures([park],'parque')).toHaveLength(1);});
 it('resalta grupos de paquetes pendientes sin cambiar el orden de las entregas',()=>{const zone=f({type:'zone'}),sector=f({type:'sector',parentId:zone.id}),lot=f({type:'lot',parentId:sector.id}),packs=[{featureId:lot.id,status:'pending',id:'p1'},{featureId:'other',status:'delivered',id:'p2'}];expect([...routeGroupIds(packs,[zone,sector,lot])]).toEqual([zone.id,sector.id]);expect(packs.map(p=>p.id)).toEqual(['p1','p2']);});
});

it('agrupa parques y urbanizaciones sin inferir pares o impares ni mezclar grupos',()=>{const park=f({type:'park',name:'Parque 27'}),a=f({type:'sector',name:'Lado 1',parentId:park.id,numbering:'none'}),b=f({type:'sector',name:'Lado 2',parentId:park.id,numbering:'none'}),zone=f({type:'zone',name:'Otra'});const result=mapGroups([park,a,b,zone]);expect(result.groups.get(park.id).sectors).toBe(2);expect(result.membership.get(a.id)).toBe(park.id);expect(result.membership.get(zone.id)).toBe(zone.id);expect(a.numbering).toBe('none');expect(b.numbering).toBe('none');});
