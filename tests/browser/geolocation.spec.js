import {test,expect} from '@playwright/test';
test('muestra tu ubicación con punto azul y permite seguir los cambios de posición',async({browser})=>{
 const context=await browser.newContext({baseURL:'http://localhost:4173/mimapa/',viewport:{width:390,height:844},isMobile:true,hasTouch:true,permissions:['geolocation'],geolocation:{latitude:-4.57722,longitude:-81.27194,accuracy:12}});const page=await context.newPage();try{
 await page.goto('./');await expect(page.locator('#gps')).toHaveText('Mi ubicación');await expect(page.locator('.user-location-dot')).toBeVisible();await expect(page.locator('.user-location-dot')).toHaveText('Tú');await expect(page.locator('#gps')).toHaveAttribute('title',/12 m/);await page.bringToFront();await page.locator('#follow').click();await expect(page.locator('#follow')).toHaveAttribute('aria-pressed','true');await context.setGeolocation({latitude:-4.578,longitude:-81.272,accuracy:8});await expect(page.locator('#gps')).toHaveAttribute('title',/8 m/,{timeout:15000});await page.locator('#follow').click();await expect(page.locator('#follow')).toHaveAttribute('aria-pressed','false');
 }finally{await context.close();}
});
test('informa cómo habilitar el permiso si la ubicación está denegada',async({page})=>{
 await page.addInitScript(()=>{navigator.geolocation.getCurrentPosition=(_success,error)=>error({code:1});});await page.goto('./');await expect(page.locator('#add')).toBeEnabled();await page.locator('#gps').click();await expect(page.locator('#toast')).toContainText('Permite la ubicación');await expect(page.locator('#gps')).toBeEnabled();await expect(page.locator('.user-location-dot')).toHaveCount(0);
});
