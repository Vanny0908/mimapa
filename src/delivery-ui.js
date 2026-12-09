import { escapeHTML as esc, searchFeatures, title, normalize } from './utils.js';
import { routeGroupIds } from './areas.js';
import { hierarchyLabel } from './hierarchy.js';
import { newRun, addPackage, pendingStops, moveStop, changeStatus, removePackage, navigationLinks, exportRun, validateRun } from './deliveries.js';
import { estimateRoute, roadRoute, MAX_STOPS } from './routing.js';
const $=s=>document.querySelector(s);
export class DeliveryPanel {
  constructor({repository,places,map,modal,closeModal,toast,fail,refreshIcons}){
    Object.assign(this,{repository,places,map,modal,closeModal,toast,fail,refreshIcons});this.busy=false;
    repository.addEventListener('change',()=>{
      if(!repository.ready){this.controller?.abort();map.showRoute(null,[]);map.setRouteGroups(new Set());return;}
      this.draw();
      if($('#delivery-panel') && !this.busy && !['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))this.open();
    });
    places.addEventListener('change',()=>{if(repository.ready)this.draw();});
    $('#modal').addEventListener('close',()=>{if(this.busy){this.controller?.abort();}});
  }
  get run(){return this.repository.features.find(r=>r.id==='active'&&!r.deleted)||newRun();}
  async save(run){validateRun(run);return this.repository.save(run);}
  draw(){const run=this.run;this.map.setRouteGroups(routeGroupIds(run.packages,this.places.features));this.map.showRoute(run.route,pendingStops(run));const count=run.packages.filter(p=>p.status==='pending').length;for(const b of document.querySelectorAll('[data-delivery-count]'))b.textContent=count?`(${count})`:'';}
  exportBackup(){exportRun(this.run);}
  status(){const r=this.repository;if(!navigator.onLine)return 'Sin conexión · cambios guardados en este navegador';if(r.conflicts.length)return 'Hay un conflicto del reparto. Pulsa el indicador de sincronización del mapa.';if(r.status==='error')return 'Error: '+r.error;if(r.queue.length)return 'Cambios del reparto pendientes de sincronizar';return r.user?'Reparto de tu cuenta':'Reparto local · solo en este navegador';}
  open(feature=null){
    if(!this.repository.ready)return this.toast('Espera a que se abra tu reparto.');
    const run=this.run,stops=pendingStops(run),done=run.packages.filter(p=>p.status==='delivered').length;
    const count=run.packages.filter(p=>p.status==='pending').length;
    const routeText=run.route?(run.route.provider==='ors'?'Orden calculado por calles':'Orden aproximado · distancia en línea recta'):'Orden manual · puedes cambiarlo con Subir y Bajar';
    const summary=run.route?` · ${(run.route.distance/1000).toFixed(1)} km${run.route.duration!==null?` · ${Math.ceil(run.route.duration/60)} min estimados (sin tráfico en tiempo real)`:''}`:'';
    const next=stops[0],links=next?navigationLinks(next):null;
    this.modal('Preparar mi reparto',`<div id="delivery-panel"><p class="small muted" id="delivery-status">${esc(this.status())}</p><div class="delivery-summary"><strong>${count}<small>paquetes pendientes</small></strong><strong>${stops.length}<small>paradas</small></strong><strong>${done}<small>entregados</small></strong></div>
      ${stops.length>1?'<button type="button" class="secondary full-width" id="order-deliveries">Ordenar entregas ↑ ↓</button>':''}<form id="package-form" class="delivery-add"><h3>Agregar un paquete</h3><label class="field"><span>Buscar destino en mi mapa</span><input type="search" id="delivery-search" placeholder="Zona, manzana, cuadra o número" autocomplete="off"></label><div id="delivery-results" class="delivery-results"></div><input type="hidden" id="delivery-feature"><p class="small" id="delivery-selected">Selecciona un lugar guardado. También puedes crearlo primero en el mapa.</p><label class="field"><span>Código del paquete (sin datos del cliente)</span><input id="package-code" maxlength="80" required placeholder="Ej. PAQ-001"></label><p class="form-error" id="package-error" role="alert"></p><button class="primary" id="package-add" type="submit">Agregar paquete</button></form>
      <div class="settings-section route-options"><h3>Salida y recorrido</h3><p class="small muted">${run.origin?`Salida: ${run.origin.lat.toFixed(6)}, ${run.origin.lng.toFixed(6)}`:'Elige la salida con GPS o con el centro del mapa.'}</p><div class="export-actions"><button class="secondary" id="delivery-gps">Mi ubicación GPS</button><button class="secondary" id="delivery-center">Centro del mapa</button></div><label class="check-label"><input id="delivery-return" type="checkbox" ${run.returnToStart?'checked':''}>Regresar al punto de salida</label><p class="small muted">Moto / auto: el cálculo usa vías de automóvil. Respeta las restricciones específicas de tu vehículo y la señalización.</p><p class="small route-explanation">${esc(routeText+summary)}</p><div class="stack"><button class="primary" id="calculate-roads">Calcular por calles</button><button class="secondary" id="calculate-estimate">Orden aproximado sin Internet</button><button class="text-button" id="routing-settings">Configurar clave gratuita de rutas</button></div><p class="small muted">El cálculo por calles envía coordenadas de salida y paradas a HeiGIT/openrouteservice. No envía códigos de paquetes ni nombres de tus zonas. No se garantiza el óptimo global ni se considera tráfico en tiempo real. Máximo ${MAX_STOPS} paradas por cálculo.</p><p class="form-error" id="route-error" role="alert"></p></div>
      ${links?`<section class="next-stop"><p class="eyebrow">SIGUIENTE PARADA ${run.route?'':'· ORDEN MANUAL'}</p><h3>${esc(next.name)}</h3><p class="small">${next.packageIds.length} paquete(s)</p><div class="export-actions"><a class="primary" target="_blank" rel="noopener noreferrer" href="${links.google}">Google Maps ↗</a><a class="secondary" target="_blank" rel="noopener noreferrer" href="${links.apple}">Apple Maps ↗</a></div><button class="text-button" id="view-next">Ver parada en mi mapa</button></section>`:''}
      <section id="delivery-order"><h3>Orden de entrega</h3><p class="small muted">Usa Subir y Bajar para elegir qué parada atender primero. Los números del mapa siguen este orden.</p><p class="small muted">Los grupos con entregas pendientes se resaltan en azul en el mapa. No cambia el orden calculado de las paradas.</p><p class="small muted">Los paquetes con las mismas coordenadas se agrupan. Completar una entrega conserva el orden de las restantes.</p><div class="delivery-stops">${stops.length?stops.map((s,i)=>`<article class="delivery-stop" data-stop-id="${esc(s.id)}" tabindex="-1"><div class="stop-heading"><span class="stop-number">${i+1}</span><strong>${esc(s.name)}</strong></div><div class="stop-reorder" role="group" aria-label="Orden de la parada ${i+1}"><button type="button" class="secondary" data-move-stop="${esc(s.id)}" data-step="-1" aria-label="Subir parada ${i+1}" ${i===0?'disabled':''}>↑ Subir</button><button type="button" class="secondary" data-move-stop="${esc(s.id)}" data-step="1" aria-label="Bajar parada ${i+1}" ${i===stops.length-1?'disabled':''}>↓ Bajar</button></div>${s.packageIds.map(id=>this.packageRow(run.packages.find(p=>p.id===id))).join('')}</article>`).join(''):'<p class="muted">No hay paquetes pendientes.</p>'}</div></section>
      ${run.packages.some(p=>p.status!=='pending')?`<details class="delivery-completed"><summary>Entregados y omitidos</summary>${run.packages.filter(p=>p.status!=='pending').map(p=>this.packageRow(p)).join('')}</details>`:''}
      <div class="form-actions"><button class="secondary" id="export-delivery">Exportar reparto JSON</button><button class="secondary" id="import-delivery">Importar reparto</button><button class="secondary danger" id="clear-delivery">Vaciar reparto</button></div></div>`,'REPARTO · MOTO / AUTO');
    let selected=feature?.id||'';const pick=f=>{selected=f.id;$('#delivery-feature').value=f.id;$('#delivery-selected').textContent=hierarchyLabel(f,this.places.features);$('#delivery-results').innerHTML='';};
    if(feature)pick(feature);
    let number=run.packages.length+1;while(run.packages.some(p=>normalize(p.code)===normalize(`PAQ-${String(number).padStart(3,'0')}`)))number++;
    $('#package-code').value=`PAQ-${String(number).padStart(3,'0')}`;
    $('#delivery-search').oninput=()=>{
      selected='';$('#delivery-feature').value='';$('#delivery-selected').textContent='Selecciona uno de los resultados.';
      const matches=searchFeatures(this.places.features,$('#delivery-search').value).filter(f=>!['zone','sector'].includes(f.type)).slice(0,12);
      $('#delivery-results').innerHTML=matches.map(f=>`<button type="button" data-pick="${esc(f.id)}"><strong>${esc(title(f))}</strong><small>${esc(hierarchyLabel(f,this.places.features))}</small></button>`).join('')||'<p class="small muted">No hay destinos. Registra su ubicación en el mapa.</p>';
      for(const b of $('#delivery-results').querySelectorAll('[data-pick]'))b.onclick=()=>pick(this.places.features.find(f=>f.id===b.dataset.pick));
    };
    $('#package-form').onsubmit=async e=>{e.preventDefault();const button=$('#package-add');button.disabled=true;try{const f=this.places.features.find(f=>f.id===selected);if(!f)throw new Error('Selecciona un destino del mapa.');const code=$('#package-code').value;await this.save(addPackage(this.run,f,code,hierarchyLabel(f,this.places.features)));this.open();this.toast('Paquete agregado al reparto.');}catch(error){$('#package-error').textContent=error.message;}finally{if(button.isConnected)button.disabled=false;}};
    if($('#order-deliveries'))$('#order-deliveries').onclick=()=>$('#delivery-order').scrollIntoView({behavior:'smooth',block:'start'});
    for(const button of $('#delivery-panel').querySelectorAll('[data-move-stop]'))button.onclick=()=>this.reorder(button.dataset.moveStop,Number(button.dataset.step));
    $('#delivery-center').onclick=()=>this.action(async()=>{const p=this.map.center();await this.save({...this.run,origin:{lat:p.lat,lng:p.lng},route:null});});
    $('#delivery-gps').onclick=()=>this.action(async()=>{if(!navigator.geolocation)throw new Error('GPS no disponible.');const scope=this.repository.scope;const p=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,()=>reject(new Error('No se pudo obtener tu ubicación. Revisa el permiso GPS.')),{enableHighAccuracy:true,timeout:15000,maximumAge:15000}));if(this.repository.scope!==scope)throw new Error('Cambió la cuenta. Vuelve a elegir la salida.');await this.save({...this.run,origin:{lat:p.coords.latitude,lng:p.coords.longitude},route:null});});
    $('#delivery-return').onchange=e=>this.action(()=>this.save({...this.run,returnToStart:e.target.checked,route:null}));
    $('#calculate-roads').onclick=()=>this.calculate(true);$('#calculate-estimate').onclick=()=>this.calculate(false);$('#routing-settings').onclick=()=>this.settings();
    if(next)$('#view-next').onclick=()=>{this.closeModal();this.map.map.setView([next.lat,next.lng],18);};
    for(const b of document.querySelectorAll('[data-package-status]'))b.onclick=()=>this.action(()=>this.save(changeStatus(this.run,b.dataset.id,b.dataset.packageStatus)));
    for(const b of document.querySelectorAll('[data-package-remove]'))b.onclick=()=>{if(confirm('¿Quitar este paquete del reparto? El lugar permanecerá en tu mapa.'))this.action(()=>this.save(removePackage(this.run,b.dataset.packageRemove)));};
    $('#export-delivery').onclick=()=>this.exportBackup();$('#clear-delivery').onclick=()=>{if(confirm('¿Vaciar el reparto actual? Exporta una copia antes si deseas conservarlo. Tus lugares no se borrarán.'))this.action(()=>this.save({...this.run,packages:[],origin:null,route:null,returnToStart:false}));};
    $('#import-delivery').onclick=()=>this.importBackup();
    if(!this.repository.writable)for(const el of $('#delivery-panel').querySelectorAll('button,input'))if(el.id!=='export-delivery')el.disabled=true;
  }
  packageRow(p){return `<div class="package-row"><span><strong>${esc(p.code)}</strong><small>${p.status==='pending'?'Pendiente':p.status==='delivered'?'Entregado':'Omitido'}</small></span>${p.status==='pending'?`<button class="text-button" data-id="${esc(p.id)}" data-package-status="delivered">Entregado</button><button class="text-button" data-id="${esc(p.id)}" data-package-status="skipped">Omitir</button>`:`<button class="text-button" data-id="${esc(p.id)}" data-package-status="pending">Reabrir</button>`}<button class="icon-button danger" data-package-remove="${esc(p.id)}" aria-label="Quitar paquete">×</button></div>`;}
  async reorder(id,direction){
    if(this.busy)return;const scroll=$('#modal').scrollTop;
    await this.action(()=>this.save(moveStop(this.run,id,direction)));
    const row=[...document.querySelectorAll('[data-stop-id]')].find(el=>el.dataset.stopId===id);row?.focus({preventScroll:true});$('#modal').scrollTop=scroll;
  }
  async action(fn){if(this.busy)return;this.busy=true;try{await fn();this.open();}catch(e){if($('#route-error'))$('#route-error').textContent=e.message;else this.fail(e);}finally{this.busy=false;}}
  async calculate(roads){
    if(this.busy)return;const run=this.run;if(!run.origin){$('#route-error').textContent='Selecciona primero el punto de salida.';return;}
    const stops=pendingStops(run);this.busy=true;this.controller=new AbortController();const scope=this.repository.scope;
    const control=$('#calculate-roads'),old=control.textContent;control.textContent='Calculando…';
    for(const el of $('#delivery-panel').querySelectorAll('button,input'))el.disabled=true;
    try{
      const route=roads?await roadRoute(run.origin,stops,{key:localStorage.getItem('mimapa-routing-key'),back:run.returnToStart,signal:this.controller.signal}):estimateRoute(run.origin,stops,run.returnToStart);
      if(this.repository.scope!==scope||!this.repository.ready)throw new Error('Cambió la cuenta durante el cálculo. Vuelve a abrir tu reparto.');
      await this.save({...run,route});this.open();this.toast(roads?'Recorrido por calles calculado.':'Orden aproximado guardado. No representa calles transitables.');
    }catch(e){if(e.name!=='AbortError'){if($('#route-error'))$('#route-error').textContent=e.message;else this.fail(e);}}
    finally{this.busy=false;if(control.isConnected){control.textContent=old;for(const el of $('#delivery-panel').querySelectorAll('button,input'))el.disabled=!this.repository.writable;}}
  }
  settings(){this.modal('Rutas por calles',`<p class="muted">Crea una cuenta y una clave del plan gratuito en HeiGIT/openrouteservice. Revisa sus cuotas antes de usarla; esta aplicación no activa pagos.</p><p><a href="https://account.heigit.org/" target="_blank" rel="noopener noreferrer">Crear o consultar mi clave ↗</a></p><label class="field"><span>Clave de rutas</span><input id="routing-key" type="password" autocomplete="off" placeholder="${localStorage.getItem('mimapa-routing-key')?'Ya hay una clave guardada; escribe otra para cambiarla':'Pega aquí tu clave'}"></label><p class="small muted">La clave se guarda solo en este navegador, nunca en Firestore ni en las copias. En un navegador compartido puede ser consultada por otras personas con acceso al dispositivo.</p><div class="form-actions"><button class="secondary" id="routing-forget">Olvidar clave</button><button class="primary" id="routing-save">Guardar y volver</button></div>`,'PROVEEDOR OPCIONAL');$('#routing-save').onclick=()=>{const value=$('#routing-key').value.trim();if(value)localStorage.setItem('mimapa-routing-key',value);this.open();};$('#routing-forget').onclick=()=>{localStorage.removeItem('mimapa-routing-key');this.open();};}
  importBackup(){
    this.modal('Revisar copia de reparto','<p class="small muted">Importa una copia JSON de reparto. Reemplazará solamente el reparto actual, sin modificar tus zonas ni lugares. Exporta el actual antes si necesitas conservarlo.</p><input id="delivery-file" type="file" accept=".json"><p id="delivery-preview"></p><p class="form-error" id="delivery-import-error" role="alert"></p><button class="primary" id="delivery-import-confirm" disabled>Confirmar reemplazo del reparto</button>','COPIA DE REPARTO');let incoming=null;
    $('#delivery-file').onchange=async e=>{try{const file=e.target.files[0];if(!file||file.size>1000000)throw new Error('Usa un archivo JSON de reparto de hasta 1 MB.');const data=JSON.parse(await file.text());if(data.schemaVersion!==1||!data.deliveryRun)throw new Error('Copia de reparto inválida.');incoming=validateRun(data.deliveryRun);$('#delivery-preview').textContent=`${incoming.packages.length} paquetes · ${pendingStops(incoming).length} paradas pendientes`;$('#delivery-import-confirm').disabled=false;}catch(error){incoming=null;$('#delivery-import-confirm').disabled=true;$('#delivery-import-error').textContent='No se pudo validar la copia de reparto. '+error.message;}};
    $('#delivery-import-confirm').onclick=()=>this.action(()=>this.save({...incoming,id:'active',version:this.run.version,createdAt:this.run.createdAt}));
  }
}
