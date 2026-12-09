import { test, expect } from '@playwright/test';

async function start(page){
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('./');await expect(page.locator('#add')).toBeEnabled();return errors;
}
async function createBlock(page,code='H'){
  await page.locator('#add').click();await page.locator('[name=blockCode]').fill(code);await page.getByRole('button',{name:'Guardar lugar',exact:true}).click();await expect(page.locator('#detail')).toContainText(`Mz. ${code}`);
}
test('registro real, búsqueda, edición, papelera, restauración y copia',async({page})=>{
  const errors=await start(page);await createBlock(page);
  await page.locator('#close-detail').click();await page.locator('#search').fill('Manzana H');await expect(page.locator('.result-row')).toHaveCount(1);await page.locator('.result-row').click();
  await page.locator('[data-mode=edit]').click();await page.locator('#edit-feature').click();await page.locator('#extra-options>summary').click();await page.locator('[name=description]').fill('Frente al parque');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();await expect(page.locator('#detail')).toContainText('Frente al parque');
  await page.locator('#directions').click();await expect(page.getByRole('link',{name:/Google Maps/})).toHaveAttribute('href',/destination=-4/);await expect(page.getByRole('link',{name:/Apple Maps/})).toHaveAttribute('href',/daddr=-4/);await page.locator('#close-modal').click();
  await page.locator('#delete-feature').click();await page.locator('#confirm-delete').click();await expect(page.locator('#block-count')).toHaveText('0');
  await page.locator('#settings').click();await page.locator('#trash').click();await page.locator('[data-restore]').click();await expect(page.locator('#block-count')).toHaveText('1');await page.locator('#close-modal').click();
  await page.reload();await expect(page.locator('#block-count')).toHaveText('1');
  await page.locator('#settings').click();const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-export=json]').click()]);expect(download.suggestedFilename()).toMatch(/MiMapa.*json/);
  expect(errors).toEqual([]);
});
test('perímetro dibujado conserva el formulario y admite edición',async({page})=>{
  const errors=await start(page);await page.locator('#add').click();await page.locator('[name=blockCode]').fill('P');await page.locator('#draw-rectangle').click();
  const b=await page.locator('#map').boundingBox();const x=b.x+b.width*.45,y=b.y+b.height*.45;
  await page.mouse.click(x,y);await page.mouse.click(x+40,y+40);
  await expect(page.locator('#feature-form')).toBeVisible();await expect(page.locator('[name=blockCode]')).toHaveValue('P');await expect(page.locator('.geometry-section')).toContainText('4 vértices');
  await page.locator('#feature-form [type=submit]').click();await expect(page.locator('#detail')).toContainText('Mz. P');
  await page.locator('[data-mode=edit]').click();await expect(page.getByRole('button',{name:'Quitar vértices con un toque'})).toBeVisible();
  const vertices=page.locator('.marker-icon:not(.marker-icon-middle)');await expect(vertices).toHaveCount(4);
  const oldCoordinates=await page.locator('.coordinate-line>span').textContent();const vertex=await vertices.first().boundingBox();
  await page.mouse.move(vertex.x+vertex.width/2,vertex.y+vertex.height/2);await page.mouse.down();await page.mouse.move(vertex.x+vertex.width/2+15,vertex.y+vertex.height/2+10,{steps:5});await page.mouse.up();
  await expect(page.locator('.coordinate-line>span')).not.toHaveText(oldCoordinates);
  await page.locator('.marker-icon-middle').first().click();await expect(vertices).toHaveCount(5);
  await page.getByRole('button',{name:'Quitar vértices con un toque'}).click();await vertices.first().click();await expect(vertices).toHaveCount(4);
  await page.getByRole('button',{name:'Terminar de quitar vértices'}).click();
  await page.locator('#edit-feature').click();await page.locator('#remove-polygon').click();await page.locator('#feature-form [type=submit]').click();await expect(page.getByRole('button',{name:'Quitar vértices con un toque'})).toHaveCount(0);expect(errors).toEqual([]);
});
test('PWA bajo subruta abre y registra sin conexión después de instalar su caché',async({page,context})=>{
  const errors=await start(page);await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await expect(page.locator('#add')).toBeEnabled();
  await context.setOffline(true);await page.reload();await expect(page.locator('#sync-status')).toContainText('Sin conexión');await createBlock(page,'OFF');
  await page.reload();await expect(page.locator('#block-count')).toHaveText('1');await context.setOffline(false);await expect(page.locator('#sync-status')).toContainText('Guardado en este dispositivo');expect(errors).toEqual([]);
});
test('importación muestra vista previa y omite duplicados',async({page})=>{
  await start(page);await createBlock(page,'I');await page.locator('#settings').click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-export=json]').click()]);const file=await download.path();await page.locator('#import-file').setInputFiles(file);await expect(page.locator('#modal-content')).toContainText('1 duplicados');await page.locator('#import-confirm').click();await expect(page.locator('#modal')).not.toBeVisible();await expect(page.locator('#block-count')).toHaveText('1');
});
test('segunda pestaña solo consulta sin sobreescribir el almacenamiento',async({page,context})=>{
  await start(page);await createBlock(page,'T');const other=await context.newPage();await other.goto('./');await expect(other.locator('#sync-status')).toContainText('Solo lectura');await expect(other.locator('#add')).toBeDisabled();await expect(other.locator('#block-count')).toHaveText('1');await other.close();
});
test('iPhone 13 simulado: controles, GPS, modo oscuro y orientación',async({browser})=>{
  const context=await browser.newContext({baseURL:'http://localhost:4173/mimapa/',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3,geolocation:{latitude:-5.19449,longitude:-80.63282,accuracy:10},permissions:['geolocation']});const page=await context.newPage();
  const errors=await start(page);await expect(page.locator('.sidebar')).toBeHidden();await expect(page.locator('#mobile-records')).toBeVisible();await createBlock(page,'M');await page.locator('#close-detail').click();await page.locator('#gps').click();await expect(page.locator('.leaflet-overlay-pane canvas')).toBeVisible();
  await page.locator('#settings').click();await page.locator('#theme').selectOption('dark');await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await page.locator('#close-modal').click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.setViewportSize({width:844,height:390});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);await context.close();
});
