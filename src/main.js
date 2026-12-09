import './styles.css';
import { createIcons, Search, MapPin, Layers, Settings, Plus, LocateFixed, Navigation, Grid2X2, LandPlot, House, DoorOpen, Route, Store, Trees, Flag, X, ArrowUpRight, Pencil, Trash2, Download, Upload, LogIn, LogOut, Check, ChevronRight, Map, List, WifiOff, CircleCheck as CloudCheck, RefreshCw, Sun, Moon, CircleHelp, Undo2, TriangleAlert, Hexagon, CheckCheck, Copy, Eye, EyeOff } from 'lucide';
import { registerSW } from 'virtual:pwa-register';
import { categoryColor, isAvenue } from './colors.js';
import { APP_NAME, TYPES, COLORS } from './config.js';
import { escapeHTML as esc, title, subtitle, coordinates, searchFeatures, isRangeSearchMatch, newFeature, duplicateKey } from './utils.js';
import { configured, configurationError, watchAuth, loginGoogle, loginEmail, logout, resetPassword } from './auth.js';
import { Repository } from './repository.js';
import { acquireWriter } from './storage.js';
import { MapView } from './map.js';
import { suggestBoundary } from './boundary.js';
import { Geolocation } from './geolocation.js';
import { download, parseImport } from './transfer.js';
import { NUMBERING, AREA_KINDS, CONTAINER_TYPES, hierarchyLabel, validateHierarchy, isSectionGroup, sectionParent, numberingLabel, isStreet, sectionGroupLabel } from './hierarchy.js';
import { validateRun } from './deliveries.js';
import { DeliveryPanel } from './delivery-ui.js';
import { editorValues, prepareEditorData, inlineZone } from './editor-schema.js';
import { editorIdentity, bindEditorIdentity } from './editor-fields.js';
import { GroupingPanel } from './area-ui.js';
import { searchGroups, familyIds, nextBlockCode, areaLabel } from './areas.js';

const icons = { Search, MapPin, Layers, Settings, Plus, LocateFixed, Navigation, Grid2X2, LandPlot, House, DoorOpen, Route, Store, Trees, Flag, X, ArrowUpRight, Pencil, Trash2, Download, Upload, LogIn, LogOut, Check, ChevronRight, Map, List, WifiOff, CloudCheck, RefreshCw, Sun, Moon, CircleHelp, Undo2, TriangleAlert, Hexagon, CheckCheck, Copy, Eye, EyeOff };
const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
const refreshIcons = () => createIcons({ icons: { ...icons, Grid2x2: Grid2X2 }, attrs: { 'stroke-width': 1.7 } });
const $ = s => document.querySelector(s);
const parkOf=f=>sectionParent(f,repo.features);
const colorFor=f=>categoryColor(f,repo.features)||f.color;
const placeTypeLabel=f=>isAvenue(f)?'Avenida':parkOf(f)?sectionGroupLabel(parkOf(f)):f.type==='street'&&f.areaKind==='passage'?'Pasaje':TYPES[f.type].label;
function labelledTitle(f){
  const park=parkOf(f);if(park)return labelledTitle(park);
  const label=f.type==='park'?'Parque':f.type==='street'?(isAvenue(f)?'Avenida':f.areaKind==='passage'?'Pasaje':'Calle'):f.type==='zone'?({urbanization:'Urbanización',settlement:'A.A.H.H.',park:'Parque',street:'Calle',passage:'Pasaje',other:'Zona'}[f.areaKind]||'Zona'):'';
  if(!label)return title(f);
  const name=String(f.name||''),start=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const prefix={Urbanización:/^(urbanizacion|urb\.?)\s/i,'A.A.H.H.':/^(a\.?\s*a\.?\s*h\.?\s*h\.?|asentamiento humano)\s/i,Parque:/^parque\s/i,Avenida:/^(avenida|av\.)\s/i,Calle:/^calle\s/i,Pasaje:/^pasaje\s/i,Zona:/^zona\s/i}[label];
  return prefix?.test(start)?name:`${label} ${name}`;
}

let editorReturn=null,pendingPlacementDraft=null,autoAreaRequest=null;
let mode='explore', selected=null, activeUser=null, importRows=[], pendingGeometry=null, theme=localStorage.getItem('theme')||'system';
const enabled = new Set(Object.keys(TYPES));
const repo = new Repository();
const deliveryRepo = new Repository({ collectionName: 'deliveryRuns', scopePrefix: 'deliveries:', validator: validateRun });
repo.writable = await acquireWriter().catch(() => false);
deliveryRepo.writable = repo.writable;
document.title=`${APP_NAME} · Tu territorio, a tu manera`;
$('#app').innerHTML=`
  <aside class="sidebar" aria-label="Mi espacio">
    <a class="brand" href="#" aria-label="Inicio"> <span class="brand-symbol">${icon('map')}</span><span>${esc(APP_NAME)}<small>TU TERRITORIO, A TU MANERA</small></span></a>
    <div class="workspace-label">MI ESPACIO <span>PERSONAL</span></div>
    <nav class="nav-list"><button class="nav-item active" id="nav-map">${icon('map')} Mi mapa <span class="nav-dot"></span></button><button class="nav-item" id="nav-records">${icon('grid-2x2')} Mis registros <span id="nav-count">0</span></button><button class="nav-item" id="nav-pending">${icon('flag')} Pendientes <span id="pending-count">0</span></button><button class="nav-item" id="nav-deliveries" disabled>${icon('route')} Mi reparto <span data-delivery-count></span></button></nav>
    <div class="side-section"><p class="eyebrow">VISTA DEL MAPA</p><h2>Cada lugar,<br>bien ubicado<span>.</span></h2><p class="muted">Tus manzanas, lotes y referencias.<br>Todo en un mismo lugar.</p></div>
    <div class="stats"><div><strong id="block-count">0</strong><span>Manzanas</span></div><div><strong id="point-count">0</strong><span>Otros puntos</span></div></div>
    <div class="side-layers"><p class="eyebrow">CAPAS VISIBLES</p><div id="quick-layers"></div><button class="text-button" id="all-layers">Gestionar capas ${icon('chevron-right')}</button></div>
    <div class="local-notice" id="local-notice">${icon('cloud-check')}<div><strong>Tu mapa te acompaña</strong><p>Guarda tus lugares y encuéntralos cuando los necesites.</p></div></div>
    <div class="side-footer"><button id="account-button" class="account-button"><span class="avatar">${icon('user')}</span><span><strong id="account-name">Espacio local</strong><small id="account-caption">Solo en este navegador</small></span>${icon('settings')}</button></div>
  </aside>
  <main class="map-main">
    <div id="map" aria-label="Mapa interactivo"></div>
    <header class="map-header"><div class="search-wrap"><div class="search-input">${icon('search')}<input id="search" type="search" autocomplete="off" aria-label="Buscar en mis registros" placeholder="Busca una manzana, lote o referencia"><kbd>/</kbd></div><div id="suggestions" class="suggestions" hidden></div></div><button class="icon-button settings-top" id="settings" aria-label="Configuración">${icon('settings')}</button></header>
    <div class="map-topline"><div class="place-badge">${icon('map-pin')}<span>Mi mapa personal</span></div><button id="sync-status" class="sync-badge" aria-live="polite"></button></div>
    <div class="map-tools"><button class="icon-button" id="layers" aria-label="Capas">${icon('layers')}</button><button id="toggle-saved-areas" class="icon-button gps-control" aria-label="Mis áreas" aria-pressed="true" title="Ocultar mis áreas">${icon('eye')}<span>Mis áreas</span></button><span></span><button class="icon-button gps-control" id="gps" aria-label="Mi ubicación" title="Mostrar mi ubicación">${icon('locate-fixed')}<span id="gps-label">Mi ubicación</span></button><button class="icon-button gps-control" id="follow" aria-label="Seguir ubicación" aria-pressed="false" title="Seguir mi ubicación mientras me muevo">${icon('navigation')}<span>Seguir</span></button></div>
    <div class="mode-bar" role="group" aria-label="Modo de uso"><button data-mode="explore" class="active">${icon('map')}<span>Explorar</span></button><button data-mode="register">${icon('plus')}<span>Registrar</span></button><button data-mode="edit">${icon('pencil')}<span>Editar</span></button><button id="quick-pending" disabled aria-label="Punto temporal">${icon('flag')}<span>Punto temporal</span></button></div>
    <div id="mode-hint" class="mode-hint" hidden></div>
    <div id="rectangle-help" class="rectangle-help" hidden><span id="rectangle-message" role="status"></span><button type="button" id="confirm-area-draw" hidden>Usar este contorno</button><button type="button" id="cancel-area-draw">Cancelar selección</button></div>
    <button id="add" disabled class="add-button">${icon('plus')}<span>Agregar lugar</span></button>
    <button id="delivery-button" disabled class="delivery-button">${icon('route')}<span>Reparto <span data-delivery-count></span></span></button>
    <button id="mobile-records" class="mobile-records icon-button" aria-label="Mis registros">${icon('list')}</button>
    <div class="map-caption"><span class="live-dot"></span> Un mapa que construyes tú</div>
    <section id="detail" class="detail-card" aria-label="Información del lugar" hidden></section>
    <div id="update-banner" class="update-banner" hidden>Hay una nueva versión <button id="update">Actualizar</button></div>
  </main>
  <dialog id="modal"><div class="modal-heading"><div><p class="eyebrow" id="modal-kicker">MI MAPA</p><h2 id="modal-title"></h2></div><button class="icon-button" id="close-modal" aria-label="Cerrar">${icon('x')}</button></div><div id="modal-content"></div></dialog>
  <div id="toast" role="status" hidden></div>`;
// El icono de cuenta usa el mismo símbolo de ubicación que la identidad del mapa.
$('.avatar').innerHTML=icon('map-pin');
refreshIcons();
function toast(message) { const el=$('#toast'); el.textContent=message;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.hidden=true,5500); }
function fail(e) { console.error(e); toast(e.message || 'No se pudo completar la acción.'); }
function modal(name, html, kicker='MI ESPACIO') { $('#modal-title').textContent=name;$('#modal-kicker').textContent=kicker;$('#modal-content').innerHTML=html;if(!$('#modal').open)$('#modal').showModal();refreshIcons(); }
function closeModal() { $('#modal').close(); }
$('#close-modal').onclick=closeModal;
$('#modal').addEventListener('click',e=>{if(e.target===$('#modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();}});
const map = new MapView(f=>showDetail(f,true,true), p=>{if(!drawDraft)openEditor(null,p);}, (points,center,f)=>{
  if(f){repo.save({...f,geometry:points,lat:center.lat,lng:center.lng}).catch(fail);}
  else {pendingGeometry=points;openEditor(null,center);}
}, (f,p)=>repo.save({...f,lat:p.lat,lng:p.lng}).catch(fail));
map.mode=mode;
function setSavedAreasVisibility(visible){
  map.showSavedAreas=visible;localStorage.setItem('map-show-saved-areas',String(visible));
  const button=$('#toggle-saved-areas');button.setAttribute('aria-pressed',String(visible));button.classList.toggle('active',visible);button.title=visible?'Ocultar mis áreas':'Mostrar mis áreas';button.innerHTML=icon(visible?'eye':'eye-off')+'<span>Mis áreas</span>';
  if(!visible)closeDetail();else map.render();refreshIcons();
}
$('#toggle-saved-areas').onclick=()=>setSavedAreasVisibility(!map.showSavedAreas);
setSavedAreasVisibility(map.showSavedAreas);
map.onSelectionState=message=>{$('#rectangle-help').hidden=!message;$('#rectangle-message').textContent=message||'';$('#confirm-area-draw').hidden=!map.reviewing;};
function cancelAreaSelection(){autoAreaRequest?.abort();autoAreaRequest=null;const draft=drawDraft,note=pendingPlacementDraft;drawDraft=null;pendingPlacementDraft=null;map.cancelDrawing();if(draft)openEditor(draft,{lat:draft.lat,lng:draft.lng});else if(note&&note.scope===repo.scope)openPending(note.feature,note.point,note.text);}
$('#cancel-area-draw').onclick=cancelAreaSelection;$('#confirm-area-draw').onclick=()=>map.confirmArea();

const gps = new Geolocation((p,follow)=>map.setLocation(p,follow),toast,active=>{$('#follow').classList.toggle('active',active);$('#follow').setAttribute('aria-pressed',String(active));},status=>{$('#gps').disabled=status.loading;$('#gps').setAttribute('aria-busy',String(status.loading));$('#gps-label').textContent=status.loading?'Buscando…':'Mi ubicación';if(Number.isFinite(status.accuracy))$('#gps').title=`Mi ubicación · precisión aproximada de ${Math.round(status.accuracy)} m`;});
$('#gps').onclick=()=>{closeDetail();gps.locate();};$('#follow').onclick=()=>{if(gps.watchId===null)closeDetail();gps.toggle();};
if(navigator.permissions)navigator.permissions.query({name:'geolocation'}).then(permission=>{if(permission.state==='granted')gps.locate();}).catch(()=>{});
const grouping = new GroupingPanel({repo,modal,closeModal,onSelect:showDetail,toast});
const deliveries = new DeliveryPanel({repository:deliveryRepo,places:repo,map,modal,closeModal,toast,fail,refreshIcons});
$('#nav-deliveries').onclick=()=>deliveries.open();$('#delivery-button').onclick=()=>deliveries.open();
function setMode(next) {
  if(autoAreaRequest){autoAreaRequest.abort();autoAreaRequest=null;drawDraft=null;}if(map.drawing||map.reviewing||map.placement)drawDraft=null;
  mode=next;map.setMode(mode);document.querySelectorAll('[data-mode]').forEach(el=>el.classList.toggle('active',el.dataset.mode===mode));
  $('#mode-hint').hidden=mode==='explore';$('#mode-hint').textContent=mode==='edit'?'Modo edición · selecciona un lugar para modificarlo':'Modo registro · mantén pulsado el mapa o agrega un lugar';
  if(selected)showDetail(repo.features.find(f=>f.id===selected),true,map.individualSelection);
}
document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>setMode(el.dataset.mode));
$('#add').onclick=()=>{setMode('register');pendingGeometry=null;openEditor(null,map.center());};
function placePending(feature=null,text='',previousPoint=null){
  closeModal();closeDetail();setMode('register');
  pendingPlacementDraft=previousPoint?{feature,text,point:previousPoint,scope:repo.scope}:null;
  map.armPlacement(point=>{pendingPlacementDraft=null;map.onSelectionState(null);$('#mode-hint').hidden=true;openPending(feature,point,text);});
  map.onSelectionState('Toca el mapa para ubicar el punto temporal. Puedes mover el mapa antes de tocar.');$('#mode-hint').hidden=true;
}
$('#quick-pending').onclick=()=>placePending();
function openPending(feature=null,point=null,text=null){
  if(!repo.ready||!repo.writable)return toast('Espera a que el mapa esté disponible para guardar.');
  const location=point||feature||map.center(),scope=repo.scope;
  modal(feature?'Editar punto temporal':'Anotar punto temporal',`<form id="pending-form"><p class="small muted">Escribe toda la dirección como la recuerdas. No necesitas separar urbanización, etapa ni manzana.</p><label class="field"><span>Dirección o anotación completa</span><textarea id="pending-text" name="note" rows="3" required maxlength="160" placeholder="Urb. Aproviser 1ra etapa mz. C">${esc(text??feature?.name??'')}</textarea></label><p class="small muted">Punto seleccionado: ${coordinates(location)}</p><button type="button" id="pending-location" class="secondary full-width">Cambiar punto en el mapa</button><p id="pending-error" class="form-error" role="alert"></p><div class="form-actions"><button type="button" id="pending-cancel" class="secondary">Cancelar</button><button type="submit" class="primary">Guardar punto temporal</button></div></form>`,'REGISTRO RÁPIDO');
  $('#pending-location').onclick=()=>placePending(feature,$('#pending-text').value,location);
  $('#pending-cancel').onclick=closeModal;
  $('#pending-form').onsubmit=async event=>{
    event.preventDefault();const button=event.currentTarget.querySelector('[type=submit]');button.disabled=true;
    try{
      if(scope!==repo.scope)throw new Error('Cambió la cuenta. Abre de nuevo la anotación.');
      const name=$('#pending-text').value.trim();if(!name)throw new Error('Escribe la dirección o anotación.');
      const data={type:'pending',name,lat:location.lat,lng:location.lng,color:'#e49b38',geometry:null};
      const saved=await repo.save(feature?{...feature,...data}:newFeature(data));
      enabled.add('pending');closeModal();showDetail(saved,true,true);toast('Punto temporal guardado. Puedes completarlo después.');
    }catch(error){if($('#pending-error'))$('#pending-error').textContent=error.message;else fail(error);}finally{button.disabled=false;}
  };
}
function syncLabel() {
  if(!repo.writable)return ['triangle-alert','Solo lectura · otra pestaña o navegador incompatible'];
  if(!navigator.onLine)return ['wifi-off','Sin conexión'];
  if(!activeUser)return ['map-pin','Guardado en este dispositivo'];
  const repos=[repo,deliveryRepo];
  if(repos.some(r=>r.status==='error'))return ['triangle-alert','Error de sincronización'];
  const conflicts=repos.reduce((n,r)=>n+r.conflicts.length,0);if(conflicts)return ['triangle-alert',`${conflicts} conflicto(s)`];
  const pending=repos.reduce((n,r)=>n+r.queue.length,0);if(pending)return ['refresh-cw',repos.some(r=>r.status==='syncing')?'Sincronizando…':`${pending} cambios pendientes`];
  return repos.every(r=>r.status==='synced')?['cloud-check','Sincronizado']:['refresh-cw','Conectando…'];
}
function updateUI() {
  const active=repo.features.filter(f=>!f.deleted);map.update(repo.features,enabled);
  $('#pending-count').textContent=active.filter(f=>f.type==='pending').length;$('#nav-count').textContent=active.length;$('#block-count').textContent=active.filter(f=>f.type==='block').length;$('#point-count').textContent=active.filter(f=>f.type!=='block').length;
  const [i,label]=syncLabel();$('#sync-status').innerHTML=`${icon(i)}<span>${esc(label)}</span>`;$('#sync-status').classList.toggle('warning',!navigator.onLine||repo.status==='error'||deliveryRepo.status==='error'||repo.conflicts.length>0||deliveryRepo.conflicts.length>0);
  $('#add').disabled=!repo.ready || !repo.writable;$('#quick-pending').disabled=!repo.ready||!repo.writable;for(const id of ['delivery-button','nav-deliveries'])$('#'+id).disabled=!repo.ready||!deliveryRepo.ready;
  if(selected){const f=repo.features.find(f=>f.id===selected&&!f.deleted);if(f)showDetail(f,false);else closeDetail();}
  refreshIcons();
}
repo.addEventListener('change',updateUI);
deliveryRepo.addEventListener('change',updateUI);
window.addEventListener('online',()=>{repo.retry();deliveryRepo.retry();updateUI();});window.addEventListener('offline',updateUI);
watchAuth(async user=>{
  autoAreaRequest?.abort();autoAreaRequest=null;activeUser=user;pendingPlacementDraft=null;map.expandedGroups.clear();map.cancelDrawing();drawDraft=null;editorReturn=null;closeDetail();closeModal();
  $('#account-name').textContent=user?.displayName||user?.email||'Espacio local';$('#account-caption').textContent=user?'Cuenta privada · Firebase':'Solo en este navegador';
  $('#local-notice').innerHTML=`${icon(user?'cloud-check':'map-pin')}<div><strong>${user?'Un mapa, todos tus dispositivos':'Tu espacio local'}</strong><p>${user?'Los cambios se sincronizan con tu cuenta.':'Inicia sesión para sincronizar. Exporta una copia para proteger tus datos.'}</p></div>`;
  try{await Promise.all([repo.start(user),deliveryRepo.start(user)]);}catch(e){fail(e);}refreshIcons();
});
function closeDetail(){map.individualSelection=false;map.expandedGroups.clear();selected=null;map.selected=null;map.selectedFamilyIds=new Set();$('#detail').hidden=true;map.render();}
function showDetail(f,focus=true,individual=false) {
  if(drawDraft&&(map.reviewing||autoAreaRequest||map.placement))return;
  if(focus&&f&&f.type!=='pending'&&!map.showSavedAreas)setSavedAreasVisibility(true);
  if(focus&&f){const group=parkOf(f);if(group&&!individual)f=group;map.individualSelection=individual;}
  if(!f||f.deleted)return;f={...f,color:colorFor(f)};$('#detail').classList.toggle('group-detail',['zone','park','street','sector'].includes(f.type));selected=f.id;map.selected=f.id;if(focus)map.focus(f);
  const wholeGroup=!map.individualSelection&&isSectionGroup(f)&&repo.features.some(p=>!p.deleted&&(p.parentId===f.id||p.blockId===f.id));
  const parent=repo.features.find(p=>p.id===f.blockId);
  $('#detail').innerHTML=`<div class="detail-top"><span class="type-badge" style="--marker:${colorFor(f)}">${icon(TYPES[f.type].icon)}${esc(placeTypeLabel(f))}</span><button class="icon-button" id="close-detail" aria-label="Cerrar detalle">${icon('x')}</button></div><h2>${esc(labelledTitle(f))}</h2><p class="detail-subtitle">${esc(subtitle(f)||'Tu lugar en el mapa')}</p>${parent?`<p class="muted">Asociado a ${esc(title(parent))}</p>`:''}${f.description?`<p class="detail-description">${esc(f.description)}</p>`:''}${f.references?`<p class="reference-text">${icon('flag')}${esc(f.references)}</p>`:''}<div class="coordinate-line">${icon('map-pin')}<span>${coordinates(f)}</span><button id="copy-coords" class="icon-button" aria-label="Copiar coordenadas">${icon('copy')}</button></div><div class="detail-actions"><button class="primary" id="directions">${icon('navigation')}Cómo llegar ${icon('arrow-up-right')}</button>${mode==='edit'?`<button class="secondary" id="edit-feature" aria-label="Editar lugar">${icon('pencil')}</button><button class="secondary danger" id="delete-feature" aria-label="Eliminar lugar">${icon('trash-2')}</button>`:''}</div>${mode==='edit'&&f.geometry&&!wholeGroup?'<p class="small muted">Arrastra los vértices para ajustar el perímetro. Pulsa un vértice con el botón derecho para quitarlo; en pantalla táctil usa el menú del vértice de Geoman.</p>':''}`;
  $('#detail').hidden=false;$('#close-detail').onclick=closeDetail;
  $('#copy-coords').onclick=()=>navigator.clipboard?.writeText(coordinates(f)).then(()=>toast('Coordenadas copiadas.')).catch(fail);
  $('#directions').onclick=()=>modal('Cómo llegar',`<p class="muted">Abre la navegación hacia ${esc(title(f))}.</p><div class="stack"><a class="primary" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}">${icon('navigation')}Google Maps ${icon('arrow-up-right')}</a><a class="secondary" target="_blank" rel="noopener noreferrer" href="https://maps.apple.com/?daddr=${f.lat},${f.lng}&dirflg=d">${icon('navigation')}Apple Maps ${icon('arrow-up-right')}</a></div>`);
  if(mode==='edit'){
    $('#edit-feature').onclick=()=>{pendingGeometry=null;showDetail(f,true,true);openEditor(f);};$('#delete-feature').onclick=()=>confirmDelete(f);
    if(f.geometry&&!wholeGroup){
      const toggle=document.createElement('button');toggle.className='text-button';toggle.textContent=map.vertexRemoval?'Terminar de quitar vértices':'Quitar vértices con un toque';
      toggle.onclick=()=>{map.vertexRemoval=!map.vertexRemoval;map.render();showDetail(f,false);};$('#detail').append(toggle);
    }
  }
  if(CONTAINER_TYPES.has(f.type)){
    const descendants=repo.features.filter(p=>!p.deleted&&(p.parentId===f.id||p.blockId===f.id)),children=isSectionGroup(f)&&f.geometry?.length?[f,...descendants]:descendants;
    const inside=document.createElement('button');inside.className='secondary full-width';inside.id='view-children';inside.textContent=`Ver lugares dentro (${children.length})`;
    inside.onclick=()=>{
      modal(`Dentro de ${title(f)}`,`<p class="small muted">${esc(hierarchyLabel(f,repo.features))}</p><div class="record-list">${children.map((p,i)=>`<button class="result-row" data-child="${esc(p.id)}"><span><strong>${esc(labelledTitle(p))}</strong><small>${esc((parkOf(p)||isSectionGroup(p))?`Tramo ${i+1} · Numeración: ${numberingLabel(p)}`:TYPES[p.type].label)}</small></span></button>`).join('')||'<p class="muted">Todavía no hay lugares asociados.</p>'}</div><button class="primary full-width" id="add-child">Agregar un lugar dentro</button>`,'MI CLASIFICACIÓN');
      for(const button of document.querySelectorAll('[data-child]'))button.onclick=()=>{closeModal();showDetail(repo.features.find(p=>p.id===button.dataset.child),true,true);};
      $('#add-child').onclick=()=>{pendingGeometry=null;setMode('register');openEditor({...editorValues(null,{lat:f.lat,lng:f.lng}),type:isSectionGroup(f)?'sector':f.type==='block'?'lot':'block',name:isSectionGroup(f)?'Por identificar':'',parentId:f.id},{lat:f.lat,lng:f.lng});toast('Indica el lugar y revisa sus coordenadas antes de guardar.');};
    };
    $('#detail').append(inside);
  }
  const wholeRoot=repo.features.find(p=>p.id===map.grouping?.membership.get(f.id)&&!p.deleted);if(map.individualSelection&&wholeRoot&&map.grouping.groups.get(wholeRoot.id)?.members.length>1){const button=document.createElement('button');button.id='show-whole-group';button.className='secondary full-width';button.textContent='Ver grupo completo';button.onclick=()=>showDetail(wholeRoot,true,false);$('#detail').append(button);}
  if(f.type==='zone'){const addBlock=document.createElement('button');addBlock.id='add-block-to-zone';addBlock.className='primary full-width';addBlock.textContent='Nueva manzana en esta urbanización / A.A.H.H.';addBlock.onclick=()=>{editorReturn=null;pendingGeometry=null;setMode('register');const point={lat:f.lat,lng:f.lng};openEditor({...editorValues(null,point),type:'block',parentId:f.id,urbanization:f.name,district:f.district,province:f.province,department:f.department},point);};$('#detail').append(addBlock);}
  if(['zone','park','sector'].includes(f.type)){const groupButton=document.createElement('button');groupButton.className='secondary full-width';groupButton.id='manage-group';groupButton.textContent='Agrupar manzanas y lugares';groupButton.onclick=()=>grouping.open(f);$('#detail').append(groupButton);}
  if(['zone','park','street'].includes(f.type)&&!isSectionGroup(f)){
    const expand=document.createElement('button');expand.id='toggle-group-map';expand.className='secondary full-width';expand.textContent=map.expandedGroups.has(f.id)?'Agrupar de nuevo en el mapa':'Mostrar manzanas / áreas en el mapa';expand.onclick=()=>{map.toggleGroup(f.id);showDetail(f,false);};$('#detail').append(expand);
  }
  if(['park','sector'].includes(f.type)||isAvenue(f)||isStreet(f)){const policy=document.createElement('p');policy.className='small muted';policy.textContent=`Numeración: ${(isSectionGroup(f)||parkOf(f))?numberingLabel(f):NUMBERING[f.numbering||'none']}`;$('#detail').append(policy);}
  if(isSectionGroup(f)){
    const side=document.createElement('button');side.id=isAvenue(f)?'add-avenue-section':isStreet(f)?'add-street-section':'add-park-side';side.className='primary full-width';side.textContent=isAvenue(f)?'Marcar otro tramo de esta avenida':isStreet(f)?'Marcar otro tramo de esta calle':'Marcar área de numeración del parque';side.onclick=()=>{editorReturn=null;pendingGeometry=null;setMode('register');const point={lat:f.lat,lng:f.lng},count=repo.features.filter(p=>!p.deleted&&p.parentId===f.id&&p.type==='sector').length+(f.geometry?1:0);openEditor({...editorValues(null,point),type:'sector',name:'Por identificar',numbering:'none',parentId:f.id},point);};$('#detail').append(side);
  }
  if(f.type==='pending'){
    const note=document.createElement('p');note.className='small muted';note.textContent='Anotación rápida pendiente. Completa su urbanización, manzana y área cuando tengas tiempo.';$('#detail').append(note);
    const complete=document.createElement('button');complete.id='complete-pending';complete.className='primary full-width';complete.textContent='Completar registro y marcar área';complete.onclick=()=>{pendingGeometry=null;editorReturn=null;setMode('edit');openEditor({...f,type:'block',name:'',color:COLORS[0],description:[f.description,`Anotación original: ${f.name}`].filter(Boolean).join('\n')});};$('#detail').append(complete);
    const editNote=document.createElement('button');editNote.id='edit-pending';editNote.className='secondary full-width';editNote.textContent='Editar anotación rápida';editNote.onclick=()=>openPending(f);$('#detail').append(editNote);
    const deleteNote=document.createElement('button');deleteNote.id='delete-pending';deleteNote.className='secondary danger full-width';deleteNote.textContent='Eliminar punto temporal';deleteNote.disabled=!repo.writable;deleteNote.onclick=()=>confirmDelete(f);$('#detail').append(deleteNote);
  }
  const packageButton=document.createElement('button');packageButton.className='secondary full-width';packageButton.id='add-to-delivery';packageButton.textContent='Agregar un paquete para este lugar';packageButton.onclick=()=>deliveries.open(f);$('#detail').append(packageButton);
  if((f.parentId||f.blockId)&&!parkOf(f)){const breadcrumb=document.createElement('p');breadcrumb.className='small muted';breadcrumb.textContent=hierarchyLabel(f,repo.features);$('#detail').append(breadcrumb);}
  refreshIcons();
}
function confirmDelete(f){const childCount=repo.features.filter(p=>!p.deleted&&(p.parentId===f.id||p.blockId===f.id)).length;modal('¿Mover a la papelera?',`${childCount?`<p>Contiene ${childCount} lugares asociados. Permanecerán guardados y podrás reasignarlos o restaurar esta zona.</p>`:''}<p>Podrás recuperar <strong>${esc(title(f))}</strong> desde Configuración → Papelera.</p><div class="form-actions"><button class="secondary" id="cancel-delete">Cancelar</button><button class="primary danger-fill" id="confirm-delete">${icon('trash-2')}Mover a papelera</button></div>`);$('#cancel-delete').onclick=closeModal;$('#confirm-delete').onclick=async()=>{try{await repo.save({...f,deleted:true});closeModal();toast('Registro movido a la papelera.');}catch(e){fail(e);}};}
function field(name,label,value='',options={}){return `<label class="field ${options.full?'full':''}"><span>${label}</span><input name="${name}" value="${esc(value)}" ${options.required?'required':''} ${options.type?`type="${options.type}"`:'type="text"'} ${options.numeric?'step="any" inputmode="decimal"':''} maxlength="${options.max||160}" ${options.placeholder?`placeholder="${options.placeholder}"`:''}></label>`;}
function restoreEditorContext(context,group=null){
  editorReturn=null;pendingGeometry=null;if(context.scope!==repo.scope){toast('Cambió la cuenta. Abre de nuevo el registro.');return;}
  const draft={...context.feature};if(group){draft.parentId=group.id;draft.blockId='';draft.urbanization=group.name;}
  openEditor(draft,context.point);
}
function openEditor(f=null,point=null) {
  if(f?.type==='pending')return openPending(f,point);
  if(!repo.ready)return toast('Espera a que se abra el almacenamiento.');
  if(!f)editorReturn=null;
  const parentCreation=!!editorReturn&&!f?.id;
  const center=point||map.center();const value=editorValues(f,center);
  const geometry=f&&Object.hasOwn(f,'geometry')?f.geometry:pendingGeometry;
  modal(parentCreation?'Crear su urbanización o A.A.H.H.':f?.id?'Editar lugar':'Registrar un lugar',`<form id="feature-form">${!f?.id&&!parentCreation?'<button type="button" class="text-button" id="pending-instead">Solo anotar un punto temporal</button>':''}${parentCreation?'<button type="button" class="text-button" id="back-to-record">← Volver al lugar que estaba registrando</button>':''}${editorIdentity(value,repo.features,f)}
  <p class="eyebrow">3 · PUNTO O PERÍMETRO</p><section class="area-tools"><strong>Marcar el área</strong><p class="small muted">Elige Rectángulo para marcar dos esquinas, o Automática para tocar dentro del terreno. Después puedes ajustar el contorno.</p><div class="area-methods"><button type="button" class="secondary" id="draw-rectangle">Seleccionar rectángulo</button><button type="button" class="primary" id="draw-automatic">Selección automática</button></div><p class="small muted">Automática: toca dentro del terreno y revisa la propuesta antes de guardarla. Usa las calles de Talara incluidas en la app. Si faltan datos, consulta en Internet solo las coordenadas del punto.</p><p id="area-tool-feedback" class="small" role="status">${geometry?'Ya hay un perímetro seleccionado. Puedes reemplazarlo o quitarlo.':''}</p></section>
  <details id="extra-options" class="editor-extra"><summary>Más opciones y ubicación</summary><p class="small muted">La ubicación habitual ya está completada. Cámbiala solo si este registro lo necesita.</p><div class="form-grid">${field('district','Distrito',value.district)}${field('province','Provincia',value.province)}${field('department','Departamento',value.department)}<p id="category-color-note" class="small muted" hidden></p><label class="field" data-color-field><span>Color del registro</span><input type="color" name="color" value="${value.color}"></label>${field('lat','Latitud',value.lat,{type:'number',numeric:true,required:true})}${field('lng','Longitud',value.lng,{type:'number',numeric:true,required:true})}${field('sector','Sector o etapa (opcional)',value.sector)}<label class="field full"><span>Descripción (opcional)</span><textarea name="description" maxlength="3000" rows="2">${esc(value.description)}</textarea></label><label class="field full"><span>Referencias adicionales (opcional)</span><textarea name="references" maxlength="3000" rows="2" placeholder="Ej. Frente al parque, ingreso por la avenida">${esc(value.references)}</textarea></label><label class="field full"><span>Opacidad del perímetro</span><input name="opacity" type="range" min="0" max="1" step="0.05" value="${value.opacity}"></label></div></details>
  <input type="hidden" name="urbanization" value="${esc(value.urbanization)}"><input type="hidden" name="blockId" value="${esc(value.blockId)}"><div class="geometry-section"><span>${icon('hexagon')}${geometry?`Perímetro de ${geometry.length} vértices`:'Sin perímetro · basta con un punto'}</span>${geometry?'<button type="button" class="text-button" id="adjust-area">Ajustar contorno</button><button type="button" class="text-button danger" id="remove-polygon">Quitar</button>':''}</div>${f?.id?`<p class="small muted">Creado: ${esc(formatDate(f.createdAt))}<br>Modificado: ${esc(formatDate(f.updatedAt))} · Versión ${f.version}</p>`:''}<p class="small muted">Evita guardar datos personales de los clientes.</p><p id="form-error" class="form-error" role="alert"></p><div class="form-actions"><button type="button" class="secondary" id="cancel-form">${parentCreation?'Volver sin crear':'Cancelar'}</button><button type="button" class="secondary" id="save-and-next">Guardar y ubicar otra manzana</button><button class="primary" type="submit">${icon('check')}${f?.id?'Guardar cambios':'Guardar lugar'}</button></div></form>`,'REGISTRO EN TALARA');
  let editorGeometry=geometry;
  const form=$('#feature-form');
  if($('#pending-instead'))$('#pending-instead').onclick=()=>openPending(null,{lat:Number(form.elements.lat.value),lng:Number(form.elements.lng.value)});
  const capture=()=>({scope:repo.scope,point:{lat:Number(form.elements.lat.value),lng:Number(form.elements.lng.value)},feature:{...value,...Object.fromEntries(new FormData(form)),lat:Number(form.elements.lat.value),lng:Number(form.elements.lng.value),opacity:Number(form.elements.opacity.value),geometry:editorGeometry||null,id:f?.id}});
  const goBack=()=>{if(parentCreation&&editorReturn)restoreEditorContext(editorReturn);else closeModal();};
  $('#cancel-form').onclick=goBack;if($('#back-to-record'))$('#back-to-record').onclick=goBack;
  const identity=bindEditorIdentity(form,{
    features:()=>repo.features,feature:f,readOnly:!repo.writable,parentCreation,
    onUseExisting:group=>{
      if(parentCreation&&editorReturn){restoreEditorContext(editorReturn,group);return;}
      const park=isSectionGroup(group),shape=park?editorGeometry||null:null,count=repo.features.filter(p=>!p.deleted&&p.parentId===group.id&&p.type==='sector').length+(group.geometry?1:0);editorReturn=null;pendingGeometry=null;openEditor({...editorValues(null,{lat:Number(form.elements.lat.value),lng:Number(form.elements.lng.value)}),type:park?'sector':'block',name:park?(NUMBERING[form.elements.numbering.value]||'Por identificar'):'',numbering:park?form.elements.numbering.value:'none',addressNumber:park?form.elements.customNumbering.value:'',geometry:shape,parentId:group.id,urbanization:group.name,color:group.color});
    },
    onCreateParent:()=>{const context=capture();editorReturn=context;pendingGeometry=null;openEditor({...editorValues(null,context.point),type:'zone',areaKind:'urbanization'},context.point);}
  });
  const updateKind=()=>identity.sync();form.elements.type.onchange=updateKind;updateKind();
  for(const button of form.querySelectorAll('[data-preset]'))button.onclick=()=>{const preset=button.dataset.preset;form.elements.type.value=['urbanization','settlement'].includes(preset)?'zone':preset;if(['urbanization','settlement'].includes(preset))form.elements.areaKind.value=preset;if(preset==='park')form.elements.areaKind.value='park';if(preset==='street')form.elements.areaKind.value='street';updateKind();};
  const beginDrawing=()=>{
    const draft=capture().feature;
    closeModal();closeDetail();setMode(f?.id?'edit':'register');drawDraft=draft;map.draw();$('#mode-hint').hidden=true;
  };
  $('#draw-rectangle').onclick=beginDrawing;
  const beginReview=points=>{const draft=capture().feature;closeModal();closeDetail();setMode(f?.id?'edit':'register');drawDraft=draft;map.reviewArea(points);$('#mode-hint').hidden=true;};
  if($('#adjust-area'))$('#adjust-area').onclick=()=>beginReview(editorGeometry);
  $('#draw-automatic').onclick=()=>{
    const draft=capture().feature,scope=repo.scope;closeModal();closeDetail();setMode(f?.id?'edit':'register');drawDraft=draft;
    map.armPlacement(async point=>{
      const controller=new AbortController();autoAreaRequest=controller;map.onSelectionState('Buscando el contorno entre las calles cercanas…');
      try{const points=await suggestBoundary(point,{signal:controller.signal});if(autoAreaRequest!==controller||repo.scope!==scope)return;autoAreaRequest=null;map.reviewArea(points);toast('Propuesta aproximada: revisa y ajusta los bordes antes de usarla.');}
      catch(error){if(autoAreaRequest!==controller||repo.scope!==scope)return;autoAreaRequest=null;const savedDraft=drawDraft;drawDraft=null;map.cancelDrawing();if(savedDraft){openEditor(savedDraft,{lat:savedDraft.lat,lng:savedDraft.lng});$('#area-tool-feedback').textContent=error.message;}}
    });map.onSelectionState('Toca dentro del terreno que quieras delimitar automáticamente.');$('#mode-hint').hidden=true;
  };
  const removeGeometry=()=>{editorGeometry=null;$('.geometry-section>span').textContent='Sin perímetro · basta con un punto';$('#area-tool-feedback').textContent='Sin perímetro. Puedes crear otra área.';$('#remove-polygon')?.remove();$('#adjust-area')?.remove();};
  if($('#remove-polygon'))$('#remove-polygon').onclick=removeGeometry;
  $('#save-and-next').onclick=()=>{form.dataset.next='yes';form.requestSubmit();};
  form.onsubmit=async e=>{
    e.preventDefault();const another=form.dataset.next==='yes';delete form.dataset.next;const button=form.querySelector('[type=submit]');button.disabled=true;
    try{
      const raw=Object.fromEntries(new FormData(form)),group=inlineZone(raw,repo.features);if(group)raw.parentId=group.zone.id;const candidates=group?.isNew?[...repo.features,group.zone]:repo.features;
      const data=prepareEditorData(raw,candidates,f?.id);data.geometry=editorGeometry||null;
      if(data.type==='sector'&&candidates.some(p=>p.id===data.parentId&&isSectionGroup(p))&&!data.name)data.name=NUMBERING[data.numbering||'none'];
      if(parentCreation&&!['zone','park','sector'].includes(data.type))throw new Error('Crea una urbanización, A.A.H.H., parque o sector para asociar el lugar.');
      const record=f?.id?{...f,...data}:newFeature(data);delete record.inlineZoneName;delete record.inlineZoneKind;delete record.customNumbering;
      validateHierarchy(record,candidates);
      if(repo.features.some(p=>!p.deleted&&p.id!==record.id&&duplicateKey(p)===duplicateKey(record)))throw new Error('Ya existe un registro con ese nombre y ubicación.');
      if(group?.isNew)await repo.save(group.zone);
      const saved=await repo.save(record);
      if(parentCreation&&editorReturn){const back=editorReturn;restoreEditorContext(back,saved);toast('Grupo guardado y seleccionado. Continúa con el lugar.');return;}
      pendingGeometry=null;closeModal();showDetail(saved,true,true);toast('Lugar guardado.');
      if(another&&saved.type==='block'){
        closeDetail();setMode('register');map.armPlacement(point=>{openEditor(null,point);const next=$('#feature-form');next.elements.parentId.value=saved.parentId||saved.blockId||'';next.elements.blockCode.value=nextBlockCode(saved.blockCode);next.elements.urbanization.value=saved.urbanization;next.elements.sector.value=saved.sector;next.elements.color.value=saved.color;next.elements.parentId.dispatchEvent(new Event('change',{bubbles:true}));});$('#mode-hint').hidden=false;$('#mode-hint').textContent='Toca la ubicación de la siguiente manzana. Se conserva el grupo; puedes mover el mapa.';
      }
    }catch(err){$('#form-error').textContent=err.message;}finally{button.disabled=false;}
  };
}
let drawDraft=null;
// Recupera los datos del formulario al concluir un dibujo nuevo.
const originalGeometry=map.onGeometry;
map.onGeometry=(points,center,f)=>{if(f){originalGeometry(points,center,f);return;}pendingGeometry=points;if(drawDraft){const draft=drawDraft;drawDraft=null;openEditor({...draft,geometry:points,lat:center.lat,lng:center.lng});}else openEditor(null,center);};
function formatDate(value){return value?new Date(value).toLocaleString('es-PE',{dateStyle:'medium',timeStyle:'short'}):'—';}
function performSearch(){
  const query=$('#search').value.trim(),target=$('#suggestions');target.hidden=!query;if(!query)return;
  const searchIndex=new globalThis.Map(repo.features.map(f=>[f.id,f])),rangeMatches=searchFeatures(repo.features,query).filter(f=>isRangeSearchMatch(f,query,searchIndex));
  const groups=rangeMatches.length?rangeMatches.slice(0,8).map(f=>({root:null,matches:[f]})):searchGroups(repo.features,query).slice(0,8);
  const result=f=>`<button class="result-row" data-result="${esc(f.id)}" ${rangeMatches.length?'data-individual="true"':''}><span class="result-icon" style="--marker:${colorFor(f)}">${icon(TYPES[f.type].icon)}</span><span><strong>${esc(labelledTitle(f))}</strong><small>${esc(rangeMatches.length?`Numeración: ${numberingLabel(f)}`:subtitle(f)||placeTypeLabel(f))}</small></span>${icon('arrow-up-right')}</button>`;
  target.innerHTML=groups.length?groups.map(group=>{
    if(!group.root)return group.matches.map(result).join('');
    const ids=familyIds(group.root.id,repo.features),blocks=repo.features.filter(f=>!f.deleted&&f.type==='block'&&ids.has(f.id)).length;
    const visibleMatches=isSectionGroup(group.root)?group.matches.filter(f=>f.type!=='sector'):group.matches;const parts=repo.features.filter(f=>!f.deleted&&f.type==='sector'&&ids.has(f.id)).length+(isSectionGroup(group.root)&&group.root.geometry?.length?1:0),groupSummary=blocks||!parts?`${blocks} manzanas`:`${parts} ${isAvenue(group.root)||isStreet(group.root)?'tramos':'secciones'}`;
    return `<section class="search-group"><button class="group-result" data-result="${esc(group.root.id)}"><span><strong>${esc(areaLabel(group.root))}</strong><small>${groupSummary} · ver grupo completo</small></span>${icon('layers')}</button>${visibleMatches.slice(0,3).map(result).join('')}${visibleMatches.length>3?`<button class="text-button" data-result="${esc(group.root.id)}">Ver ${group.matches.length} coincidencias en este grupo</button>`:''}</section>`;
  }).join(''):'<div class="empty-search">No hay coincidencias en tus registros.</div>';
  target.querySelectorAll('[data-result]').forEach(button=>button.onclick=()=>{$('#search').blur();target.hidden=true;showDetail(repo.features.find(f=>f.id===button.dataset.result),true,button.dataset.individual==='true');});refreshIcons();
}
$('#search').oninput=performSearch;$('#search').onfocus=performSearch;
$('#search').onkeydown=e=>{if(e.key==='Escape')$('#suggestions').hidden=true;if(e.key==='Enter')$('#suggestions button')?.click();if(e.key==='ArrowDown'){$('#suggestions button')?.focus();e.preventDefault();}};
document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))$('#suggestions').hidden=true;});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();$('#search').focus();}if(e.key==='Escape'){if(map.drawing||map.placement||map.reviewing||autoAreaRequest){e.preventDefault();cancelAreaSelection();}else{map.cancelDrawing();drawDraft=null;}}});
function layerButtons(){return Object.entries(TYPES).map(([k,v])=>`<label class="layer-row">${icon(v.icon)}<span>${v.label==='Manzana'?'Manzanas':v.label}</span><input type="checkbox" data-layer="${k}" ${enabled.has(k)?'checked':''}><span class="switch" aria-hidden="true"></span></label>`).join('');}
function bindLayers(container){container.querySelectorAll('[data-layer]').forEach(el=>el.onchange=()=>{if(el.checked)enabled.add(el.dataset.layer);else enabled.delete(el.dataset.layer);updateUI();renderQuickLayers();});}
function renderQuickLayers(){$('#quick-layers').innerHTML=['block','lot','reference'].map(k=>`<div class="quick-layer"><span>${icon(TYPES[k].icon)}${k==='block'?'Manzanas':k==='lot'?'Lotes':'Referencias'}</span><span class="layer-state ${enabled.has(k)?'on':''}">${enabled.has(k)?icon('check'):'—'}</span></div>`).join('');refreshIcons();}
function openLayers(){modal('Tu mapa, por capas',`<p class="muted">Elige qué lugares quieres ver. Tus registros siempre permanecen guardados.</p><div class="layer-list">${layerButtons()}</div><p class="small muted">Colores: parques verdes · urbanizaciones azules · A.A.H.H. morados · avenidas coral. Las manzanas y secciones usan el color de su grupo.</p><label class="check-label"><input id="show-group-markers" type="checkbox" ${map.showGroupMarkers?'checked':''}>Mostrar puntos de los grupos en la vista general</label><label class="check-label"><input id="show-area-fill" type="checkbox" ${map.showAreaFill?'checked':''}>Rellenar las áreas con color</label>`,'PERSONALIZA LA VISTA');bindLayers($('#modal-content'));$('#show-group-markers').onchange=e=>{map.showGroupMarkers=e.target.checked;localStorage.setItem('map-group-markers',String(map.showGroupMarkers));map.render();};$('#show-area-fill').onchange=e=>{map.showAreaFill=e.target.checked;localStorage.setItem('map-area-fill',String(map.showAreaFill));map.render();};}
$('#layers').onclick=openLayers;$('#all-layers').onclick=openLayers;renderQuickLayers();
function openRecords(trash=false,initialType=''){ 
  modal(trash?'Papelera':'Mis registros',`<div class="record-filters"><input id="record-query" type="search" aria-label="Buscar registros" placeholder="Buscar en tus lugares…"><select id="filter-type" aria-label="Filtrar por tipo"><option value="">Todos los tipos</option>${Object.entries(TYPES).map(([k,v])=>`<option value="${k}">${v.label}</option>`).join('')}</select><input id="filter-urbanization" placeholder="Urbanización" aria-label="Filtrar por urbanización"><select id="record-sort" aria-label="Orden de registros"><option value="name">Nombre A–Z</option><option value="date">Más recientes</option></select></div><p id="record-total" class="small muted"></p><div id="record-list" class="record-list"></div><button class="secondary" id="more-records" hidden>Ver más registros</button>`,trash?'RECUPERAR LUGARES':'TU DIRECTORIO');
  $('#filter-type').value=initialType;
  let limit=100;
  const render=()=>{
    let records=searchFeatures(repo.features.filter(f=>!!f.deleted===trash).map(f=>({...f,deleted:false})),$('#record-query').value);
    if($('#filter-type').value)records=records.filter(f=>f.type===$('#filter-type').value);
    const q=$('#filter-urbanization').value.toLocaleLowerCase();if(q)records=records.filter(f=>`${f.urbanization} ${hierarchyLabel(f,repo.features)}`.toLocaleLowerCase().includes(q));
    records.sort($('#record-sort').value==='date'?(a,b)=>String(b.createdAt).localeCompare(a.createdAt):(a,b)=>title(a).localeCompare(title(b),'es',{numeric:true}));
    $('#record-total').textContent=`${records.length} registros · ${records.filter(f=>f.type==='block').length} manzanas`;
    $('#record-list').innerHTML=records.length?records.slice(0,limit).map(f=>`<div class="record-row"><button class="record-open" data-open="${esc(f.id)}"><span class="result-icon" style="--marker:${colorFor(f)}">${icon(TYPES[f.type].icon)}</span><span><strong>${esc(labelledTitle(f))}</strong><small>${esc(subtitle(f)||placeTypeLabel(f))}</small></span></button>${trash?`<button class="icon-button" data-restore="${esc(f.id)}" aria-label="Restaurar">${icon('undo-2')}</button>`:`<button class="icon-button" data-edit="${esc(f.id)}" aria-label="Editar">${icon('pencil')}</button><button class="icon-button danger" data-delete="${esc(f.id)}" aria-label="Eliminar">${icon('trash-2')}</button>`}</div>`).join(''):`<div class="empty-state">${icon(trash?'trash-2':'map-pin')}<h3>${trash?'Tu papelera está vacía':'Aquí empieza tu mapa'}</h3><p>${trash?'Los lugares eliminados aparecerán aquí.':'Agrega tu primera manzana o punto de referencia en el mapa.'}</p></div>`;
    $('#more-records').hidden=records.length<=limit;
    $('#record-list').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{if(trash)return;closeModal();showDetail(repo.features.find(f=>f.id===b.dataset.open));});
    $('#record-list').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{setMode('edit');pendingGeometry=null;openEditor(repo.features.find(f=>f.id===b.dataset.edit));});
    $('#record-list').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>confirmDelete(repo.features.find(f=>f.id===b.dataset.delete)));
    $('#record-list').querySelectorAll('[data-restore]').forEach(b=>b.onclick=async()=>{try{await repo.save({...repo.features.find(f=>f.id===b.dataset.restore),deleted:false});openRecords(true);toast('Lugar recuperado.');}catch(e){fail(e);}});refreshIcons();
  };
  for(const id of ['record-query','filter-type','filter-urbanization','record-sort'])$('#'+id).oninput=()=>{limit=100;render();};$('#more-records').onclick=()=>{limit+=100;render();};render();
}
$('#nav-pending').onclick=()=>openRecords(false,'pending');$('#nav-records').onclick=()=>openRecords();$('#mobile-records').onclick=()=>openRecords();$('#nav-map').onclick=()=>{closeModal();closeDetail();};$('.brand').onclick=e=>{e.preventDefault();closeDetail();};
function applyTheme(){document.documentElement.dataset.theme=theme==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):theme;}
applyTheme();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);
function openSettings(){modal('Tu espacio personal',`
  <div class="settings-section"><h3>${icon('map-pin')}Cuenta y sincronización</h3><p class="muted">${activeUser?esc(activeUser.email||'Cuenta conectada'):'Tus datos actuales se guardan solo en este navegador.'}</p>${activeUser?`<p class="small">UID: <code>${esc(activeUser.uid)}</code></p><button id="logout" class="secondary">${icon('log-out')}Cerrar sesión</button>`:`<button id="login" class="primary">${icon('log-in')}Iniciar sesión</button>`}<p class="small muted">El espacio local y cada cuenta están separados. Para trasladar registros, expórtalos e impórtalos después de iniciar sesión. El almacenamiento del navegador puede ser eliminado por iOS: conserva copias.</p></div>
  <div class="settings-section"><h3>${icon('sun')}Apariencia</h3><label class="field"><span>Tema</span><select id="theme"><option value="system">Según el dispositivo</option><option value="light">Claro</option><option value="dark">Oscuro</option></select></label></div>
  <div class="settings-section"><h3>${icon('download')}Copias de seguridad</h3><p class="small muted">JSON conserva todos los campos y la papelera. GeoJSON incluye perímetros; CSV permite consultar y recuperar registros tabulares.</p><div class="export-actions">${['json','geojson','csv'].map(f=>`<button class="secondary" data-export="${f}">${f.toUpperCase()}</button>`).join('')}</div><label class="upload-button secondary">${icon('upload')}Importar archivo<input id="import-file" type="file" accept=".json,.geojson,.csv" hidden></label></div>
  <div class="settings-section"><button class="text-button" id="trash">${icon('trash-2')}Papelera (${repo.features.filter(f=>f.deleted).length})${icon('chevron-right')}</button></div>
  <div class="settings-section"><h3>${icon('circle-help')}Llevar MiMapa contigo</h3><p class="small muted">En Safari: Compartir → Agregar a pantalla de inicio. Abre la aplicación con Internet al menos una vez. Sin conexión podrás trabajar con tus registros guardados; el mapa base requiere Internet. El GPS se detiene al ocultar la aplicación.</p><p class="small muted">Versión 1.0 · Mapa © OpenStreetMap · Sin rastreo de clientes</p></div>`,'CONFIGURACIÓN');
  $('#theme').value=theme;$('#theme').onchange=e=>{theme=e.target.value;localStorage.setItem('theme',theme);applyTheme();};
  if(activeUser)$('#logout').onclick=async()=>{if(repo.queue.length || deliveryRepo.queue.length){modal('Cambios pendientes',`<p>Hay ${repo.queue.length} cambios sin sincronizar. Conserva una copia antes de cerrar sesión. Permanecerán guardados en este navegador para tu cuenta.</p><div class="stack"><button class="secondary" id="backup-logout">Exportar JSON</button><button class="primary" id="do-logout">Cerrar sesión</button></div>`);$('#backup-logout').onclick=()=>download(repo.features,'json');$('#do-logout').onclick=()=>logout().catch(fail);}else logout().catch(fail);};
  else $('#login').onclick=openLogin;
  document.querySelectorAll('[data-export]').forEach(b=>b.onclick=()=>{download(repo.features,b.dataset.export);toast('Copia preparada para descargar.');});
  $('#import-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>10000000)throw new Error('Máximo 10 MB por archivo.');importRows=parseImport(await file.text(),file.name,repo.features);openImport();}catch(error){fail(error);}};
  $('#trash').onclick=()=>openRecords(true);
}
$('#settings').onclick=openSettings;$('#account-button').onclick=openSettings;
function openLogin(){
  if(!configured){modal('Conecta tu Firebase',`<p>La aplicación está en modo local. Para habilitar tu cuenta privada:</p><ol><li>Copia <code>.env.example</code> a <code>.env</code>.</li><li>Completa las cuatro variables públicas de Firebase.</li><li>Activa Google o correo y contraseña en Authentication.</li><li>Incluye tu UID en <code>firestore.rules</code> y publica las reglas.</li><li>Reinicia el servidor o vuelve a compilar.</li></ol><p class="small muted">Consulta README.md para seguir los pasos completos. Ningún servicio de pago se activa desde esta aplicación.</p>`);return;}
  modal('Tu mapa, donde estés',`<p class="muted">Inicia sesión con tu cuenta autorizada para sincronizar tus lugares.</p><button class="secondary full-width" id="google-login">Continuar con Google ${icon('arrow-up-right')}</button><div class="separator">o con tu correo</div><form id="login-form" class="stack"><label class="field"><span>Correo electrónico</span><input type="email" name="email" required autocomplete="username"></label><label class="field"><span>Contraseña</span><input type="password" name="password" required minlength="6" autocomplete="current-password"></label><label class="check-label"><input name="register" type="checkbox"> Crear mi cuenta de correo</label><p class="small muted">Crear una cuenta no concede acceso a los registros. Tu UID debe estar autorizado en las reglas.</p><p class="form-error" id="auth-error" role="alert"></p><button class="primary" type="submit">Iniciar sesión</button><button class="text-button" type="button" id="reset-password">Olvidé mi contraseña</button></form>`,'ACCESO PRIVADO');
  $('#google-login').onclick=()=>loginGoogle().catch(e=>$('#auth-error').textContent=authError(e));
  $('#login-form').onsubmit=async e=>{e.preventDefault();const data=new FormData(e.target);const b=e.target.querySelector('[type=submit]');b.disabled=true;try{await loginEmail(data.get('email'),data.get('password'),data.has('register'));}catch(error){$('#auth-error').textContent=authError(error);}finally{b.disabled=false;}};
  $('#reset-password').onclick=async()=>{const email=$('[name=email]').value;if(!email)return toast('Escribe primero tu correo.');try{await resetPassword(email);toast('Si la cuenta existe, recibirás un correo de recuperación.');}catch(e){$('#auth-error').textContent=authError(e);}};
}
function authError(e){const messages={'auth/invalid-credential':'Correo o contraseña incorrectos.','auth/popup-blocked':'Permite las ventanas emergentes para iniciar sesión con Google.','auth/popup-closed-by-user':'Se cerró la ventana de acceso.','auth/unauthorized-domain':'Autoriza este dominio en Firebase Authentication.','auth/email-already-in-use':'Este correo ya tiene una cuenta. Inicia sesión.','auth/network-request-failed':'No hay conexión con Firebase.','auth/too-many-requests':'Demasiados intentos. Vuelve a probar más tarde.'};return messages[e.code]||`No se pudo iniciar sesión (${e.code||'error'}).`;}
function openImport(){
  const duplicates=importRows.filter(r=>r.duplicate).length;
  modal('Revisar importación',`<p><strong>${importRows.length}</strong> registros válidos · <strong>${duplicates}</strong> duplicados.</p><p class="small muted">Se comparan identificadores, nombres y coordenadas. Los duplicados dentro del archivo se omiten siempre. La importación no elimina registros que ya tienes.</p><div class="import-preview">${importRows.slice(0,12).map(r=>`<div><span>${esc(title(r.feature))}</span><small>${r.duplicate?'Duplicado':'Nuevo'}</small></div>`).join('')}</div><label class="check-label"><input type="checkbox" id="replace-duplicates"> Reemplazar los registros coincidentes con los del archivo</label><p class="small muted">Si marcas esta opción, la siguiente pantalla pedirá confirmar el reemplazo.</p><div class="form-actions"><button class="secondary" id="cancel-import">Cancelar</button><button class="primary" id="import-confirm">${icon('upload')}Combinar registros</button></div>`,'COPIA DE SEGURIDAD');
  $('#cancel-import').onclick=closeModal;$('#import-confirm').onclick=()=>{const replace=$('#replace-duplicates').checked;if(replace&&duplicates){modal('Confirmar reemplazo',`<p>Se reemplazarán hasta ${duplicates} registros coincidentes. Exporta una copia antes si deseas conservar sus valores actuales.</p><div class="form-actions"><button class="secondary" id="back-import">Volver</button><button class="primary" id="replace-confirm">Confirmar e importar</button></div>`);$('#back-import').onclick=openImport;$('#replace-confirm').onclick=()=>applyImport(true);}else applyImport(false);};
}
async function applyImport(replace){
  const button=$('#replace-confirm')||$('#import-confirm');button.disabled=true;let count=0;
  const remap=new globalThis.Map(importRows.filter(r=>r.match).map(r=>[r.feature.id,r.match.id]));
  try{for(const row of importRows){if(row.internal || (row.duplicate&&!replace))continue;const id=row.match?.id||row.feature.id;await repo.save({...row.feature,id,version:repo.features.find(f=>f.id===id)?.version||0,blockId:remap.get(row.feature.blockId)||row.feature.blockId,parentId:remap.get(row.feature.parentId)||row.feature.parentId||''});count++;}closeModal();toast(`${count} registros importados.`);}catch(e){fail(new Error(`Se importaron ${count} registros. ${e.message}`));}finally{button.disabled=false;}
}
$('#sync-status').onclick=()=>{
  const target=deliveryRepo.conflicts.length||deliveryRepo.status==='error'?deliveryRepo:repo;
  if(target.conflicts.length){const c=target.conflicts[0];modal(target===deliveryRepo?'Hay dos versiones del reparto':'Hay dos versiones de un lugar',`<p>Otro dispositivo modificó <strong>${esc(title(c.local))}</strong> mientras tenías cambios pendientes.</p><div class="conflict-comparison"><div><h3>Este dispositivo</h3><p>${esc(target===deliveryRepo?c.local.packages.map(p=>`${p.code}: ${p.status}`).join(' · '):(c.local.description||title(c.local)))}</p><small>${esc(formatDate(c.local.updatedAt))}</small></div><div><h3>La nube</h3><p>${esc(target===deliveryRepo?(c.remote?.packages?.map(p=>`${p.code}: ${p.status}`).join(' · ')||'Reparto ausente'):(c.remote?.description||c.remote?.name||'Registro ausente'))}</p><small>${esc(formatDate(c.remote?.updatedAt))}</small></div></div><p class="small muted">Exporta una copia JSON si necesitas conservar todos los detalles de la versión local antes de elegir.</p><div class="stack"><button id="conflict-export" class="secondary">Exportar copia local</button><button id="keep-local" class="primary">Conservar mi versión</button><button id="keep-cloud" class="secondary">Usar versión de la nube</button></div>`,'RESOLVER CONFLICTO');$('#conflict-export').onclick=()=>target===repo?download(repo.features,'json'):deliveries.exportBackup();for(const [id,local]of [['keep-local',true],['keep-cloud',false]])$('#'+id).onclick=async()=>{try{await target.resolve(c.id,local);closeModal();toast('Conflicto resuelto.');}catch(e){fail(e);}};
  }else if(target.status==='error'){modal('Sincronización detenida',`<p class="form-error">${esc(target.error)}</p><p>Los cambios pendientes permanecen guardados en este navegador. Descarga una copia antes de hacer cambios en tu cuenta o navegador.</p><div class="stack"><button id="error-export" class="secondary">Descargar copia de seguridad</button><button id="retry-sync" class="primary">Reintentar</button></div>`);$('#error-export').onclick=()=>target===repo?download(repo.features,'json'):deliveries.exportBackup();$('#retry-sync').onclick=()=>{target.retry();closeModal();};}else toast(syncLabel()[1]);
};
let updateSW;
updateSW=registerSW({onNeedRefresh(){$('#update-banner').hidden=false;},onOfflineReady(){toast('La interfaz está lista para abrirse sin conexión.');},onRegisterError(error){console.error('Service Worker:',error);}});
$('#update').onclick=()=>{if(repo.queue.length || deliveryRepo.queue.length){toast('Primero sincroniza o exporta tus cambios pendientes.');return;}updateSW(true);};
window.addEventListener('beforeunload',e=>{if(repo.queue.length || deliveryRepo.queue.length){e.preventDefault();e.returnValue='';}});
window.visualViewport?.addEventListener('resize',()=>{document.documentElement.style.setProperty('--viewport-height',`${window.visualViewport.height}px`);});
if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
if(!repo.writable)modal('Mapa en modo de lectura','<p>Ya hay otra pestaña de MiMapa abierta, o tu navegador no permite el bloqueo seguro de almacenamiento. Puedes consultar y exportar tus registros.</p><p>Cierra las otras pestañas y recarga esta página para editar. Si continúa el aviso, actualiza Safari o utiliza un navegador compatible con Web Locks.</p>');
if(configurationError)toast(`Revisa la configuración de Firebase (${configurationError}). Se abrió el espacio local.`);
