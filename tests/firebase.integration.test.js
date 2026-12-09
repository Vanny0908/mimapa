import 'fake-indexeddb/auto';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, terminate, doc, setDoc, serverTimestamp } from 'firebase/firestore';
const state=vi.hoisted(()=>({db:null}));
vi.mock('../src/auth.js',()=>({get db(){return state.db;}}));
import { Repository } from '../src/repository.js';
import { newRun, addPackage, changeStatus, validateRun } from '../src/deliveries.js';
import { newFeature } from '../src/utils.js';
let env,apps=[],databases=[],auths=[],owner,a,b;
async function until(check){const end=Date.now()+15000;while(!check()){if(Date.now()>end)throw new Error('No se recibió el estado esperado del emulador.');await new Promise(r=>setTimeout(r,30));}}
beforeAll(async()=>{
  vi.stubGlobal('navigator',{onLine:true});
  for(let i=0;i<2;i++){
    const app=initializeApp({projectId:'demo-mimapa',apiKey:'demo-key',authDomain:'demo-mimapa.firebaseapp.com'},`device-${i}-${crypto.randomUUID()}`);apps.push(app);
    const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});auths.push(auth);
    const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8080);databases.push(db);
  }
  const email=`mapa-${crypto.randomUUID()}@example.com`,password='ClaveSoloEmulador123!';
  owner=(await createUserWithEmailAndPassword(auths[0],email,password)).user;
  await signInWithEmailAndPassword(auths[1],email,password);
  env=await initializeTestEnvironment({projectId:'demo-mimapa',firestore:{rules:readFileSync('firestore.rules','utf8').replace(/request\.auth\.uid in \[[^\]]*\]/, `request.auth.uid in ['${owner.uid}']`)}});
  a=new Repository();state.db=databases[0];await a.start(owner);a.scope+='-deviceA';
  b=new Repository();state.db=databases[1];await b.start(auths[1].currentUser);b.scope+='-deviceB';
  await until(()=>a.status==='synced'&&b.status==='synced');
},30000);
afterAll(async()=>{a?.stop?.();b?.stop?.();await Promise.all(databases.map(db=>terminate(db)));await env?.cleanup();await Promise.all(apps.map(app=>deleteApp(app)));});
it('autentica la misma cuenta en dos clientes reales del emulador',()=>{expect(auths[0].currentUser.uid).toBe(owner.uid);expect(auths[1].currentUser.uid).toBe(owner.uid);});
it('sincroniza creación, edición y papelera entre dos clientes',async()=>{
  const f=await a.save(newFeature({name:'Mz. Real',blockCode:'Real',lat:-5.19,lng:-80.63}));await until(()=>a.queue.length===0&&b.features.some(p=>p.id===f.id));
  await b.save({...b.features.find(p=>p.id===f.id),description:'Cambio del segundo dispositivo'});await until(()=>a.features.find(p=>p.id===f.id)?.description==='Cambio del segundo dispositivo');
  await a.save({...a.features.find(p=>p.id===f.id),deleted:true});await until(()=>b.features.find(p=>p.id===f.id)?.deleted===true);
},30000);
it('detecta conflicto offline real y sincroniza la resolución con transacción',async()=>{
  const f=await a.save(newFeature({name:'Conflicto',lat:-5.20,lng:-80.64}));await until(()=>a.queue.length===0&&b.features.some(p=>p.id===f.id));
  b.stop();navigator.onLine=false;await b.save({...b.features.find(p=>p.id===f.id),description:'Edición offline B'});
  navigator.onLine=true;await a.save({...a.features.find(p=>p.id===f.id),description:'Edición online A'});await until(()=>a.queue.length===0);
  await b.flush();expect(b.conflicts).toHaveLength(1);await b.resolve(f.id,true);await until(()=>b.queue.length===0&&a.features.find(p=>p.id===f.id)?.description==='Edición offline B');expect(a.features.find(p=>p.id===f.id).version).toBe(3);
},30000);
it('sincroniza paquetes y entregas en la colección privada de repartos',async()=>{
  const left=new Repository({collectionName:'deliveryRuns',scopePrefix:'delivery-integration-left:',validator:validateRun});
  const right=new Repository({collectionName:'deliveryRuns',scopePrefix:'delivery-integration-right:',validator:validateRun});
  try{
    state.db=databases[0];await left.start(owner);state.db=databases[1];await right.start(owner);await until(()=>left.status==='synced'&&right.status==='synced');
    const f=newFeature({type:'house',name:'Casa nueva',lat:-4.57722,lng:-81.27194});await left.save(addPackage(newRun(),f,'PRUEBA-1','Zona propia → Casa nueva'));
    await until(()=>left.queue.length===0&&right.features[0]?.packages.length===1);expect(right.features[0].packages[0].code).toBe('PRUEBA-1');
    const run=right.features[0];await right.save(changeStatus(run,run.packages[0].id,'delivered'));await until(()=>left.features[0]?.packages[0].status==='delivered');expect(left.features[0].version).toBe(2);
  }finally{left.stop?.();right.stop?.();}
},30000);
it('recupera una cola rechazada por campos internos y la sincroniza conservando el parque',async()=>{
 const {writeWorkspace}=await import('../src/storage.js'),prefix='recovery-integration:',park={...newFeature({type:'park',name:'Parque 70 recuperado',addressNumber:'1-100',lat:-4.577,lng:-81.271,geometry:[{lat:-4.577,lng:-81.271},{lat:-4.5771,lng:-81.271},{lat:-4.577,lng:-81.2711}]}),version:1,customNumbering:'1-100',inlineZoneName:'',inlineZoneKind:'urbanization'},operation={id:'recover-'+crypto.randomUUID(),baseVersion:0,feature:park};
 await expect(setDoc(doc(databases[0],'users',owner.uid,'mapFeatures',park.id),{...park,mutationId:operation.id,serverCreatedAt:serverTimestamp(),serverUpdatedAt:serverTimestamp()})).rejects.toMatchObject({code:'permission-denied'});
 await writeWorkspace(prefix+owner.uid,{features:[park],queue:[operation]});const recovered=new Repository({scopePrefix:prefix});state.db=databases[0];try{await recovered.start(owner);await until(()=>recovered.queue.length===0&&a.features.some(p=>p.id===park.id));const saved=a.features.find(p=>p.id===park.id);expect(saved).toMatchObject({name:park.name,version:1,addressNumber:'1-100',geometry:park.geometry});expect(saved).not.toHaveProperty('customNumbering');}finally{recovered.stop?.();}
},30000);
it('rechaza una contraseña incorrecta y permite cerrar sesión',async()=>{
  await expect(signInWithEmailAndPassword(auths[1],owner.email,'incorrecta')).rejects.toBeDefined();await signOut(auths[1]);expect(auths[1].currentUser).toBeNull();
});
