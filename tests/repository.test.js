import 'fake-indexeddb/auto';
import { beforeEach, describe, it, expect, vi } from 'vitest';
const cloud=vi.hoisted(()=>({records:new Map(),listeners:[],writes:0,failAfterWrite:false}));
vi.mock('../src/auth.js',()=>({db:{}}));
vi.mock('firebase/firestore',()=>({
  collection:(_,__ ,uid)=>({uid}),doc:(_,__,uid,___,id)=>({uid,id}),serverTimestamp:()=>new Date(),
  onSnapshot:(path,options,callback)=>{cloud.listeners.push({path,callback});return ()=>{};},
  runTransaction:async(_,fn)=>fn({get:async ref=>({exists:()=>cloud.records.has(ref.uid+ref.id),data:()=>cloud.records.get(ref.uid+ref.id)}),set:(ref,value)=>{cloud.records.set(ref.uid+ref.id,value);cloud.writes++;if(cloud.failAfterWrite){cloud.failAfterWrite=false;throw new Error('Respuesta perdida tras confirmar');}}})
}));
import { Repository } from '../src/repository.js';
import { newFeature } from '../src/utils.js';
const user=()=>({uid:crypto.randomUUID()});
const feature=()=>newFeature({name:'Mz. H',blockCode:'H',lat:-5.19,lng:-80.63});
beforeEach(()=>{cloud.records.clear();cloud.listeners=[];cloud.writes=0;cloud.failAfterWrite=false;vi.stubGlobal('navigator',{onLine:false});});
describe('Cola durable y sincronización',()=>{
  it('no pierde los registros durables si la caché de Firestore se encuentra vacía',async()=>{const u=user(),a=new Repository();await a.start(u);const f=await a.save(feature());a.queue=[];await a.persist();const b=new Repository();await b.start(u);await cloud.listeners.at(-1).callback({docs:[],metadata:{fromCache:true}});expect(b.features.map(p=>p.id)).toContain(f.id);});
  it('recupera una creación offline tras cerrar y envía una sola versión al reconectar',async()=>{const u=user(),a=new Repository();await a.start(u);await a.save(feature());expect(a.queue).toHaveLength(1);const b=new Repository();await b.start(u);expect(b.features).toHaveLength(1);expect(b.queue).toHaveLength(1);navigator.onLine=true;await b.flush();expect(b.queue).toHaveLength(0);expect(cloud.writes).toBe(1);expect([...cloud.records.values()][0].version).toBe(1);});
  it('conserva una secuencia offline de edición, papelera y restauración',async()=>{const r=new Repository();await r.start(user());let f=await r.save(feature());f=await r.save({...f,description:'esquina'});f=await r.save({...f,deleted:true});await r.save({...f,deleted:false});navigator.onLine=true;await r.flush();expect(r.queue).toHaveLength(0);expect([...cloud.records.values()][0]).toMatchObject({version:4,deleted:false,description:'esquina'});});
  it('detecta conflictos entre dispositivos y conserva la versión local si se decide',async()=>{const u=user(),r=new Repository();await r.start(u);const f=await r.save(feature());cloud.records.set(u.uid+f.id,{...f,name:'Cambio remoto',version:2,mutationId:'remote'});navigator.onLine=true;await r.flush();expect(r.conflicts).toHaveLength(1);expect(r.queue).toHaveLength(1);await r.resolve(f.id,true);await new Promise(resolve=>setTimeout(resolve,30));expect(r.conflicts).toHaveLength(0);expect(cloud.records.get(u.uid+f.id)).toMatchObject({name:'Mz. H',version:3});});
  it('descarta la cola de un lugar si se elige la nube',async()=>{const u=user(),r=new Repository();await r.start(u);const f=await r.save(feature());cloud.records.set(u.uid+f.id,{...f,name:'Remoto',version:3,mutationId:'remote'});navigator.onLine=true;await r.flush();await r.resolve(f.id,false);expect(r.queue).toHaveLength(0);expect(r.features[0].name).toBe('Remoto');});
  it('reintenta sin duplicar cuando se pierde la respuesta de una escritura confirmada',async()=>{const u=user(),r=new Repository();await r.start(u);await r.save(feature());cloud.failAfterWrite=true;navigator.onLine=true;await r.flush();expect(r.queue).toHaveLength(1);r.status='pending';await r.flush();expect(r.queue).toHaveLength(0);expect(cloud.writes).toBe(1);});
  it('separa los datos de cada cuenta y el espacio local',async()=>{const r=new Repository();await r.start(user());await r.save(feature());await r.start(user());expect(r.features).toHaveLength(0);expect(r.queue).toHaveLength(0);});
  it('rechaza formularios abiertos sobre versiones antiguas',async()=>{const r=new Repository();await r.start(user());const f=await r.save(feature());await r.save({...f,description:'nuevo'});await expect(r.save({...f,description:'viejo'})).rejects.toThrow('cambió');expect(r.features[0].description).toBe('nuevo');});
  it('una pestaña de lectura no vacía ni sincroniza la cola del escritor',async()=>{const u=user(),a=new Repository();await a.start(u);await a.save(feature());const b=new Repository();b.writable=false;await b.start(u);navigator.onLine=true;await b.flush();await expect(b.save(feature())).rejects.toThrow('solo lectura');expect(b.queue).toHaveLength(1);expect(cloud.writes).toBe(0);});
});
