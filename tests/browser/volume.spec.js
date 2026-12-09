import { test, expect } from '@playwright/test';
test('cinco mil registros: agrupación visible y búsqueda local',async({page})=>{
  await page.goto('./');await expect(page.locator('#add')).toBeEnabled();
  // Datos sintéticos exclusivos de esta prueba y de su navegador aislado.
  await page.evaluate(async()=>{
    const now=new Date().toISOString();const features=Array.from({length:5000},(_,i)=>({id:`volume-${i}`,type:'block',name:`Mz. Z${i}`,blockCode:`Z${i}`,urbanization:'Prueba de volumen',sector:'',district:'',province:'',department:'',lat:-4.57722+Math.floor(i/100)*.00005,lng:-81.27194+(i%100)*.00005,geometry:null,color:'#11695e',opacity:.2,description:'',references:'',blockId:'',createdAt:now,updatedAt:now,version:1,deleted:false}));
    await new Promise((resolve,reject)=>{const request=indexedDB.open('mimapa-v1',1);request.onsuccess=()=>{const db=request.result,tx=db.transaction('workspaces','readwrite');tx.objectStore('workspaces').put({features,queue:[]},'local');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};});
  });
  const start=Date.now();await page.reload();await expect(page.locator('#nav-count')).toHaveText('5000');
  expect(await page.locator('.leaflet-marker-icon').count()).toBeLessThan(1000);
  await page.locator('#search').fill('Mz Z4999');await expect(page.locator('.result-row')).toHaveCount(1);await expect(page.locator('.result-row')).toContainText('Mz. Z4999');
  console.log(`Volumen: recarga y búsqueda de 5000 registros en ${Date.now()-start} ms (Chromium de escritorio).`);
});

test('muchas urbanizaciones cercanas se agrupan sin tarjetas permanentes',async({page})=>{
 await page.goto('./');await expect(page.locator('#add')).toBeEnabled();await page.evaluate(async()=>{
  const now=new Date().toISOString();const features=Array.from({length:80},(_,i)=>({id:`zone-${i}`,type:'zone',name:`Zona ${i}`,blockCode:'',urbanization:`Zona ${i}`,sector:'',district:'',province:'',department:'',lat:-4.57722+i*.000001,lng:-81.27194,geometry:null,color:'#11695e',opacity:.2,description:'',references:'',blockId:'',createdAt:now,updatedAt:now,version:1,deleted:false}));
  await new Promise((resolve,reject)=>{const request=indexedDB.open('mimapa-v1',1);request.onsuccess=()=>{const db=request.result,tx=db.transaction('workspaces','readwrite');tx.objectStore('workspaces').put({features,queue:[]},'local');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};});
 });await page.reload();await expect(page.locator('#nav-count')).toHaveText('80');await expect(page.locator('.cluster')).toHaveCount(0);await expect(page.locator('.zone-cluster')).toHaveCount(0);await page.locator('#layers').click();await page.locator('#show-group-markers').check();await page.locator('#close-modal').click();await expect(page.locator('.cluster')).toHaveCount(1);await expect(page.locator('.cluster')).toHaveText('80');await expect(page.locator('.zone-cluster strong')).toHaveCount(0);await expect(page.locator('.leaflet-tooltip')).toHaveCount(0);
 await page.locator('#search').fill('Zona 79');await page.locator('.group-result').click();await expect(page.locator('#detail')).toContainText('Zona 79');await expect(page.locator('.zone-cluster.group-active')).toHaveText('');await page.locator('#close-detail').click();await expect(page.locator('.zone-cluster strong')).toHaveCount(0);
});
