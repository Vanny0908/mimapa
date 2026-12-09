import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, collection, getDocs } from 'firebase/firestore';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import { newRun, addPackage } from '../src/deliveries.js';
import { newFeature } from '../src/utils.js';
let env;
const owner='propietario-prueba';
const record=()=>({...newFeature({id:'h',name:'Mz. H',blockCode:'H',lat:-5.19,lng:-80.63}),version:1,mutationId:'one',serverCreatedAt:serverTimestamp(),serverUpdatedAt:serverTimestamp()});
const ref=uid=>doc(env.authenticatedContext(uid).firestore(),'users',owner,'mapFeatures','h');
beforeAll(async()=>{env=await initializeTestEnvironment({projectId:'demo-mimapa',firestore:{rules:readFileSync('firestore.rules','utf8').replace(/request\.auth\.uid in \[[^\]]*\]/, `request.auth.uid in ['${owner}']`)}});},30000);
afterAll(async()=>env?.cleanup());beforeEach(async()=>env.clearFirestore());
describe('Reglas reales de Firestore',()=>{
  it('guarda un punto pendiente y permite completarlo en el mismo documento',async()=>{await assertSucceeds(setDoc(ref(owner),{...record(),type:'pending',name:'Urb. Aproviser 1ra etapa mz. C',geometry:null}));await assertSucceeds(updateDoc(ref(owner),{type:'block',name:'Mz. C',blockCode:'C',version:2,mutationId:'complete',serverUpdatedAt:serverTimestamp()}));});
  it('permite crear y consultar únicamente al propietario autorizado',async()=>{await assertSucceeds(setDoc(ref(owner),record()));await assertSucceeds(getDoc(ref(owner)));await assertSucceeds(getDocs(collection(env.authenticatedContext(owner).firestore(),'users',owner,'mapFeatures')));});
  it('bloquea usuarios sin sesión y cuentas desconocidas',async()=>{const anon=doc(env.unauthenticatedContext().firestore(),'users',owner,'mapFeatures','h');await assertFails(getDoc(anon));await assertFails(setDoc(anon,record()));await assertFails(getDoc(ref('intruso')));await assertFails(setDoc(ref('intruso'),record()));await assertFails(setDoc(doc(env.authenticatedContext('intruso').firestore(),'users','intruso','mapFeatures','h'),record()));});
  it('bloquea el acceso del propietario a otros mapas',async()=>{await assertFails(getDoc(doc(env.authenticatedContext(owner).firestore(),'users','otra-cuenta','mapFeatures','h')));});
  it('exige versión incremental y conserva fecha de creación',async()=>{await setDoc(ref(owner),record());await assertFails(updateDoc(ref(owner),{name:'Nuevo',serverUpdatedAt:serverTimestamp()}));await assertSucceeds(updateDoc(ref(owner),{name:'Nuevo',version:2,mutationId:'two',serverUpdatedAt:serverTimestamp()}));await assertFails(updateDoc(ref(owner),{version:3,createdAt:'otra-fecha',serverUpdatedAt:serverTimestamp()}));});
  it('permite papelera y restauración, impide borrado físico',async()=>{await setDoc(ref(owner),record());await assertSucceeds(updateDoc(ref(owner),{deleted:true,version:2,serverUpdatedAt:serverTimestamp()}));await assertSucceeds(updateDoc(ref(owner),{deleted:false,version:3,serverUpdatedAt:serverTimestamp()}));await assertFails(deleteDoc(ref(owner)));});
  it('rechaza campos inesperados, coordenadas inválidas y versiones iniciales falsas',async()=>{await assertFails(setDoc(ref(owner),{...record(),privateKey:'no'}));await assertFails(setDoc(ref(owner),{...record(),lat:100}));await assertFails(setDoc(ref(owner),{...record(),version:20}));await assertFails(setDoc(ref(owner),{...record(),opacity:2}));});
});

describe('Zonas y repartos privados',()=>{
  it('admite grupos de calle y pasaje con su clasificación',async()=>{await assertSucceeds(setDoc(ref(owner),{...record(),type:'street',areaKind:'passage',name:'Pasaje 3'}));await assertSucceeds(updateDoc(ref(owner),{areaKind:'street',name:'Calle 3',version:2,serverUpdatedAt:serverTimestamp()}));});
  it('permite zonas nuevas y rechaza políticas de numeración desconocidas',async()=>{
    await assertSucceeds(setDoc(ref(owner),{...record(),type:'zone',name:'Zona nueva',areaKind:'settlement',numbering:'even'}));
    await assertFails(updateDoc(ref(owner),{numbering:'invalid',version:2,serverUpdatedAt:serverTimestamp()}));
  });
  it('permite sincronizar la colección de repartos y bloquea a intrusos',async()=>{
    const run={...addPackage(newRun(),record(),'P-1','Zona propia'),version:1,mutationId:'run-one',serverCreatedAt:serverTimestamp(),serverUpdatedAt:serverTimestamp()};
    const db=env.authenticatedContext(owner).firestore(),r=doc(db,'users',owner,'deliveryRuns','active');
    await assertSucceeds(setDoc(r,run));await assertSucceeds(getDocs(collection(db,'users',owner,'deliveryRuns')));
    await assertFails(getDoc(doc(env.authenticatedContext('intruso').firestore(),'users',owner,'deliveryRuns','active')));
    await assertFails(setDoc(doc(env.authenticatedContext('intruso').firestore(),'users','intruso','deliveryRuns','active'),run));
    await assertFails(setDoc(doc(db,'users',owner,'deliveryRuns','other'),{...run,id:'other'}));
    await assertFails(updateDoc(r,{version:1,serverUpdatedAt:serverTimestamp()}));
    await assertSucceeds(updateDoc(r,{version:2,name:'Reparto de hoy',serverUpdatedAt:serverTimestamp()}));
    await assertFails(deleteDoc(r));
  });
  it('rechaza cuotas, origen inválido y campos no declarados en repartos',async()=>{
    const db=env.authenticatedContext(owner).firestore(),r=doc(db,'users',owner,'deliveryRuns','active');
    const run={...newRun(),version:1,mutationId:'one',serverCreatedAt:serverTimestamp(),serverUpdatedAt:serverTimestamp()};
    await assertFails(setDoc(r,{...run,origin:{lat:100,lng:0}}));await assertFails(setDoc(r,{...run,packages:Array(201).fill({})}));await assertFails(setDoc(r,{...run,secret:'no'}));
  });
});
