import {describe,it,expect,vi} from 'vitest';
import {boundaryFromOSM,suggestBoundary} from '../src/boundary.js';
const origin={lat:-4.577,lng:-81.271};
const point=(x,y)=>({lat:origin.lat+y/111320,lng:origin.lng+x/(111320*Math.cos(origin.lat*Math.PI/180))});
const way=coordinates=>({type:'way',tags:{highway:'residential'},geometry:coordinates.map(([x,y])=>{const p=point(x,y);return {lat:p.lat,lon:p.lng};})});
const edges=ring=>ring.map((p,i)=>way([p,ring[(i+1)%ring.length]]));
describe('Contornos automáticos',()=>{
 it('encuentra la manzana cerrada sin incluir una calle sin salida',()=>{const elements=[...edges([[-50,-80],[50,-80],[50,80],[-50,80]]),way([[-50,0],[0,0]])];expect(boundaryFromOSM({elements},origin)).toHaveLength(4);});
 it('conserva un contorno irregular en lugar de sustituirlo por un rectángulo',()=>{const ring=[[-60,-60],[60,-60],[60,0],[0,0],[0,60],[-60,60]];expect(boundaryFromOSM({elements:edges(ring)},point(-30,20))).toHaveLength(6);});
 it('elige la cara del punto tocado en una red de dos manzanas',()=>{const elements=[way([[-100,-50],[0,-50],[100,-50],[100,50],[0,50],[-100,50],[-100,-50]]),way([[0,-50],[0,50]])];const result=boundaryFromOSM({elements},point(50,0));expect(result).toHaveLength(4);expect(result.every(p=>p.lng>=origin.lng-1e-8)).toBe(true);});
 it('rechaza calles abiertas sin inventar un límite',()=>{expect(()=>boundaryFromOSM({elements:[way([[-50,-50],[50,-50],[50,50]])]},origin)).toThrow('contorno cerrado');});
 it('puede usar el perímetro público de un parque si faltan calles cerradas',()=>{const park=way([[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]]);park.tags={leisure:'park'};expect(boundaryFromOSM({elements:[park]},origin)).toHaveLength(4);});
 it('ignora puentes que no delimitan el suelo',()=>{const bridge=way([[0,-50],[0,50]]);bridge.tags.bridge='yes';const ring=way([[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]]);expect(boundaryFromOSM({elements:[ring,bridge]},point(20,0))).toHaveLength(4);});
 it('consulta solo coordenadas y reutiliza datos cercanos sin otra llamada',async()=>{const fetcher=vi.fn(async()=>({ok:true,json:async()=>({elements:edges([[-70,-70],[70,-70],[70,70],[-70,70]])})}));await suggestBoundary(origin,{fetcher,local:false});await suggestBoundary(point(10,0),{fetcher,local:false});expect(fetcher).toHaveBeenCalledTimes(1);const [,options]=fetcher.mock.calls[0];expect(options.body.get('data')).toContain('around:650,-4.577000,-81.271000');expect(options.body.get('data')).not.toContain('nombre');});
 it('conserva cancelación y no propone áreas cuando falla la consulta',async()=>{const controller=new AbortController();controller.abort();const fetcher=vi.fn();await expect(suggestBoundary(origin,{fetcher,local:false,signal:controller.signal})).rejects.toThrow();expect(fetcher).not.toHaveBeenCalled();await expect(suggestBoundary({lat:-4.7,lng:-81.3},{local:false,fetcher:async()=>({ok:false,status:429})})).rejects.toThrow('conexión');});
});
