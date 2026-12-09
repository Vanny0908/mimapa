import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import { DEFAULT_CENTER, VIEW_STORAGE_KEY, TYPES } from './config.js';
import { isSectionGroup, sectionGroupTitle } from './hierarchy.js';
import { categoryColor, isAvenue } from './colors.js';
import { familyIds, mapGroups } from './areas.js';
import { escapeHTML, title } from './utils.js';
import { createElement, LandPlot, House, DoorOpen, Route, Store, Trees, Flag, MapPin, Map as MapIcon, Layers } from 'lucide';
const categoryIcons = { pending: Flag, zone: MapIcon, sector: Layers, lot: LandPlot, house: House, entrance: DoorOpen, street: Route, business: Store, park: Trees, reference: Flag, custom: MapPin };
// Geoman gratuito amplía el objeto global de Leaflet; cargar después de inicializarlo.
globalThis.L = L;
await import('@geoman-io/leaflet-geoman-free');
export class MapView {
  constructor(onSelect, onAdd, onGeometry, onMove) {
    let view; try { view = JSON.parse(localStorage.getItem(VIEW_STORAGE_KEY)); } catch { /* posición predeterminada */ }
    this.expandedGroups=new Set();this.showSavedAreas=localStorage.getItem('map-show-saved-areas')!=='false';this.showGroupMarkers=localStorage.getItem('map-group-markers')==='true';this.showAreaFill=localStorage.getItem('map-area-fill')!=='false';
    this.map = L.map('map', { zoomControl: false, preferCanvas: true }).setView(view?.center || DEFAULT_CENTER, view?.zoom || 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(this.map);
    L.control.zoom({ position: 'bottomright' }).addTo(this.map);
    this.layers = L.layerGroup().addTo(this.map);this.highlightRenderer=L.svg(); this.onSelect = onSelect; this.onGeometry = onGeometry; this.onMove = onMove;
    this.map.on('moveend', () => { localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify({ center: [this.map.getCenter().lat, this.map.getCenter().lng], zoom: this.map.getZoom() })); this.render(); });
    this.map.createPane('rectangleSelection');this.map.getPane('rectangleSelection').style.zIndex='640';this.map.getPane('rectangleSelection').style.pointerEvents='none';this.selectionRenderer=L.svg({pane:'rectangleSelection'});
    this.map.on('mousemove',e=>{if(this.drawing&&this.rectangleFirst)this.previewRectangle(e.latlng);});
    this.map.on('click', e=>{if(this.drawing){this.rectangleClick(e.latlng);return;}if(this.placement && !this.drawing){const callback=this.placement;this.placement=null;callback(e.latlng);}});
    this.map.on('contextmenu', e => { if (this.mode === 'register' && !this.drawing && !this.placement && !this.reviewing) onAdd(e.latlng); });
    this.map.pm.setLang('es');this.map.pm.setGlobalOptions({snappable:false});
  }
  setMode(mode) { this.cancelDrawing(); this.mode = mode; this.render(); }
  cancelDrawing() {
    this.map.pm.disableDraw();const wasDrawing=this.drawing||this.reviewing;this.reviewing=false;if(this.reviewLayer){this.reviewLayer.pm.disable();this.map.removeLayer(this.reviewLayer);this.reviewLayer=null;}this.drawing=false;this.rectangleFirst=null;this.placement=null;
    if(this.rectangleLayer){this.map.removeLayer(this.rectangleLayer);this.rectangleLayer=null;}this.rectanglePreview=null;
    if(wasDrawing&&this.restoreDoubleClickZoom)this.map.doubleClickZoom.enable();this.restoreDoubleClickZoom=false;
    this.onSelectionState?.(null);if(wasDrawing)this.render();
  }
  draw() {
    this.cancelDrawing();this.drawing=true;this.restoreDoubleClickZoom=this.map.doubleClickZoom.enabled();this.map.doubleClickZoom.disable();
    this.rectangleLayer=L.layerGroup().addTo(this.map);this.onSelectionState?.('Toca la primera esquina del rectángulo.');this.render();
  }
  reviewArea(points){
    this.cancelDrawing();this.reviewing=true;
    this.reviewLayer=L.polygon(points.map(p=>[p.lat,p.lng]),{renderer:this.highlightRenderer,color:'#11695e',weight:3,fillOpacity:.2,pmIgnore:false,className:'area-draft'}).addTo(this.map);
    this.reviewLayer.pm.enable({allowSelfIntersection:false,snappable:false,removeVertexOn:'contextmenu',removeLayerBelowMinVertexCount:false});
    this.map.fitBounds(this.reviewLayer.getBounds(),{paddingTopLeft:window.innerWidth<=760?[30,330]:[40,210],paddingBottomRight:[30,110],maxZoom:19,animate:false});
    this.onSelectionState?.('Revisa el contorno. Arrastra los vértices para ajustarlo; arrastra un punto intermedio para añadir otro.');this.render();
  }
  confirmArea(){
    if(!this.reviewLayer)return;const points=this.reviewLayer.getLatLngs()[0].map(p=>({lat:p.lat,lng:p.lng}));
    if(points.length<3||points.length>500){this.onSelectionState?.('El contorno necesita entre 3 y 500 vértices.');return;}
    const center=this.reviewLayer.getBounds().getCenter();this.cancelDrawing();this.onGeometry(points,center);
  }
  previewRectangle(point){
    const bounds=L.latLngBounds(this.rectangleFirst,point);
    if(this.rectanglePreview)this.rectanglePreview.setBounds(bounds);
    else this.rectanglePreview=L.rectangle(bounds,{renderer:this.selectionRenderer,color:'#11695e',weight:3,dashArray:'6 4',fillOpacity:.15,interactive:false,pmIgnore:true}).addTo(this.rectangleLayer);
  }
  rectangleClick(point){
    if(!this.rectangleFirst){this.rectangleFirst=point;L.circleMarker(point,{renderer:this.selectionRenderer,radius:6,color:'#fff',weight:2,fillColor:'#11695e',fillOpacity:1,interactive:false,pmIgnore:true,className:'rectangle-anchor'}).addTo(this.rectangleLayer);this.onSelectionState?.('Ahora toca la esquina opuesta. Puedes mover el mapa.');return;}
    const first=this.map.latLngToContainerPoint(this.rectangleFirst),last=this.map.latLngToContainerPoint(point);
    if(Math.abs(first.x-last.x)<8||Math.abs(first.y-last.y)<8){this.onSelectionState?.('Marca una esquina más alejada para dar ancho y alto al rectángulo.');return;}
    const bounds=L.latLngBounds(this.rectangleFirst,point),points=[bounds.getSouthWest(),bounds.getSouthEast(),bounds.getNorthEast(),bounds.getNorthWest()].map(p=>({lat:p.lat,lng:p.lng})),center=bounds.getCenter();
    this.cancelDrawing();this.onGeometry(points,center);
  }
  focus(f) {
    this.selected=f.id;this.selectedFamilyIds=this.individualSelection?new Set([f.id]):familyIds(f.id,this.features||[]);
    if(this.grouping?.groups.get(f.id)?.members.length>1){this.expandedGroups.clear();this.expandedGroups.add(f.id);}
    if(['zone','park','street','sector'].includes(f.type)){
      const points=(this.features||[]).filter(p=>!p.deleted&&this.selectedFamilyIds.has(p.id)).flatMap(p=>p.geometry?.length?p.geometry.map(v=>[v.lat,v.lng]):[[p.lat,p.lng]]);
      if(points.length>1)this.map.fitBounds(L.latLngBounds(points),{paddingTopLeft:window.innerWidth>760?[Math.min((parseFloat(getComputedStyle(document.querySelector('#detail')).width)||350)+40,this.map.getSize().x*.5),85]:[40,95],paddingBottomRight:window.innerWidth>760?[70,100]:[65,Math.min(this.map.getSize().y*.36+110,this.map.getSize().y*.65)],maxZoom:19,animate:false});else this.map.setView([f.lat,f.lng],17,{animate:false});
    }else this.map.setView([f.lat,f.lng],Math.max(18,this.map.getZoom()),{animate:false});this.render();
  }
  armPlacement(callback){this.cancelDrawing();this.placement=callback;this.render();}
  setRouteGroups(ids){this.routeGroups=ids;this.render();}

  update(features, enabled) { const colorIndex=new Map(features.map(f=>[f.id,f]));this.features = features.map(f=>({...f,color:categoryColor(f,colorIndex)||f.color})); this.enabled = enabled;this.grouping=mapGroups(this.features); this.selectedFamilyIds=this.individualSelection?new Set([this.selected]):familyIds(this.selected,features);this.render(); }
  collapsedGroup(id,zoom){
    const group=this.grouping?.groups.get(id);if(!group)return false;
    if(!this.enabled.has(group.root.type)&&this.selected!==id&&!this.routeGroups?.has(id))return false;
    return !this.expandedGroups.has(id);
  }
  toggleGroup(id){if(this.expandedGroups.has(id))this.expandedGroups.delete(id);else{this.expandedGroups.add(id);if(this.map.getZoom()<17)this.map.setZoom(17,{animate:false});}this.render();}
  groupMarker(group){
    const f=group.root;if(this.drawing)return;const isRoute=this.routeGroups?.has(f.id),selected=this.selected===f.id;
    const summary=group.blocks?`${group.blocks} manzanas`:group.areas?`${group.areas} áreas`:group.sectors?`${group.sectors} áreas / sectores`:`${Math.max(0,group.members.length-1)} lugares`;
    const marker=L.marker([f.lat,f.lng],{interactive:!this.placement,zIndexOffset:selected?1000:200,icon:L.divIcon({className:'',html:`<span class="feature-marker zone-cluster ${selected?'group-active':''} ${isRoute?'in-route':''}" style="--marker:${f.color}" aria-label="${escapeHTML(f.name)}, ${summary}"><span class="zone-dot"></span></span>`,iconSize:[40,40],iconAnchor:[20,20]})}).on('click',()=>{if(!this.drawing&&!this.placement&&!this.reviewing)this.onSelect(f);}).addTo(this.layers);
    marker.bindTooltip(`${escapeHTML(f.name)} · ${summary}`,{permanent:false,direction:'top'});
  }
  render() {
    if (!this.features) return;
    this.layers.clearLayers(); const bounds = this.map.getBounds().pad(0.2); const zoom = this.map.getZoom(); const groups = new Map();
    const selectedGroup=this.grouping?.groups.get(this.selected),unified=selectedGroup&&isSectionGroup(selectedGroup.root)&&selectedGroup.members.length>1&&!this.individualSelection?selectedGroup:null;
    for (const f of this.features) {
      const rootId=this.grouping?.membership.get(f.id),collapsed=this.collapsedGroup(rootId,zoom);
      const isSelected = this.selected === f.id;const inGroup=this.selectedFamilyIds?.has(f.id),inRoute=this.routeGroups?.has(f.id);
      if(!this.showSavedAreas&&f.type!=='pending')continue;
      if (f.deleted || (!this.enabled.has(f.type)&&!inGroup&&!inRoute)) continue;
      if (f.geometry && (zoom>=15||isSelected||inRoute) && (bounds.contains([f.lat,f.lng]) || L.latLngBounds(f.geometry.map(p => [p.lat,p.lng])).intersects(bounds))) {
        const poly = L.polygon(f.geometry.map(p => [p.lat,p.lng]), {renderer:inGroup?this.highlightRenderer:undefined,color:inRoute?'#305ed0':f.color,fillOpacity:inGroup?Math.max(f.opacity||.2,.16):this.showAreaFill?Math.min(f.opacity??.2,.12):0, opacity:isSelected||inGroup||inRoute?0.9:0.7, weight:isSelected||inGroup?3:inRoute?2.5:1.6, dashArray:inRoute?'8 5':undefined, className:inRoute?'route-area':inGroup?'group-area':'', interactive:!this.drawing&&!this.placement&&!this.reviewing, pmIgnore: false }).addTo(this.layers);
        poly.on('click', () => {if(!this.drawing&&!this.placement&&!this.reviewing)this.onSelect(f);});
        if (this.mode === 'edit' && isSelected && !this.drawing && !unified) {
          poly.pm.enable({ allowSelfIntersection: false, snappable: false, removeVertexOn: this.vertexRemoval ? 'click' : 'contextmenu', removeLayerBelowMinVertexCount: false });
          poly.on('pm:edit', () => { const points = poly.getLatLngs()[0].map(p => ({ lat: p.lat,lng: p.lng })); if (points.length >= 3) this.onGeometry(points, poly.getBounds().getCenter(), f); });
        }
      }
      if(unified&&rootId===unified.root.id){if(f.type==='block'&&bounds.contains([f.lat,f.lng]))this.marker(f);continue;}
      if(collapsed){
        if(rootId===f.id&&bounds.contains([f.lat,f.lng])&&(this.selected===f.id||this.grouping.membership.get(this.selected)!==rootId)){
          if(isSelected||inRoute)this.groupMarker(this.grouping.groups.get(rootId));
          else if(this.showGroupMarkers){const p=this.map.project([f.lat,f.lng],zoom),key=`${Math.floor(p.x/65)}:${Math.floor(p.y/65)}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(f);}
        }
        if(!isSelected||rootId===f.id)continue;
      }
      if(rootId===f.id&&this.expandedGroups.has(rootId)&&this.grouping.groups.get(rootId).members.length>1)continue;
      if (!bounds.contains([f.lat,f.lng])) continue;
      if (zoom < 19 && !isSelected && !inRoute && !this.expandedGroups.has(rootId)) {
        const p = this.map.project([f.lat, f.lng], zoom); const key = `${Math.floor(p.x / 65)}:${Math.floor(p.y / 65)}`;
        if (!groups.has(key)) groups.set(key, []); groups.get(key).push(f);
      } else this.marker(f);
    }
    if(this.showSavedAreas&&unified&&!this.drawing){const points=unified.members.flatMap(f=>f.geometry?.length?f.geometry.map(p=>[p.lat,p.lng]):[[f.lat,f.lng]]),center=L.latLngBounds(points).getCenter();this.marker(unified.root,center,true);}
    for (const group of groups.values()) {
      if (group.length === 1) { const f=group[0],rootId=this.grouping?.membership.get(f.id);if(rootId===f.id&&this.collapsedGroup(rootId,zoom))this.groupMarker(this.grouping.groups.get(rootId));else this.marker(f);continue; }
      const lat = group.reduce((s,f) => s+f.lat,0)/group.length, lng = group.reduce((s,f) => s+f.lng,0)/group.length;
      L.marker([lat,lng], { interactive:!this.drawing&&!this.placement&&!this.reviewing, icon: L.divIcon({ className: '', html: `<span class="cluster">${group.length}</span>`, iconSize: [38,38], iconAnchor: [19,19] }) }).on('click', () => {if(!this.drawing&&!this.placement&&!this.reviewing)this.map.setView([lat,lng],zoom+2);}).addTo(this.layers);
    }
  }
  marker(f,position=null,unified=false) {
    const park=f.type==='sector'?(this.features||[]).find(p=>p.id===f.parentId&&isSectionGroup(p)&&!p.deleted):null;const markerTitle=park?sectionGroupTitle(park):title(f);
    const label = f.type === 'block' ? escapeHTML(f.blockCode || f.name) : createElement(categoryIcons[park?park.type:f.type]).outerHTML;
    const marker = L.marker(position||[f.lat,f.lng], { interactive:!this.drawing&&!this.placement&&!this.reviewing, zIndexOffset:this.selected===f.id?1000:0, draggable: !unified && !this.drawing && this.mode === 'edit' && this.selected === f.id, icon: L.divIcon({ className: '', html: `<span class="feature-marker ${unified?'unified-group':''} ${f.type==='pending'?'pending-marker':''} ${this.selected === f.id ? 'selected' : ''} ${this.selectedFamilyIds?.has(f.id)?'in-group':''} ${this.routeGroups?.has(f.id)?'in-route':''}" style="--marker:${f.color}" aria-label="${escapeHTML(markerTitle)}">${label}</span>`, iconSize: [40,34], iconAnchor: [20,17] }) }).addTo(this.layers);
    marker.bindTooltip(escapeHTML(markerTitle), { direction: 'top', permanent:false, className: ['zone','sector','street'].includes(f.type)?'area-label':'' }); marker.on('click', () => {if(!this.drawing&&!this.placement&&!this.reviewing)this.onSelect(f);});
    marker.on('dragend', () => this.onMove(f, marker.getLatLng()));
  }
  showRoute(route, stops) {
    if (!this.routeLayer) this.routeLayer = L.layerGroup().addTo(this.map);
    this.routeLayer.clearLayers();
    if (route?.provider === 'ors' && route.geometry.length && stops.length) {
      L.polyline(route.geometry.map(p=>[p.lat,p.lng]), {color:'#305ed0',weight:5,opacity:.8,interactive:false,pmIgnore:true}).addTo(this.routeLayer);
    }
    stops.forEach((s,i)=>L.marker([s.lat,s.lng],{interactive:false,pmIgnore:true,zIndexOffset:1500,icon:L.divIcon({className:'',html:`<span class="route-stop">${i+1}</span>`,iconSize:[28,28],iconAnchor:[14,30]})}).addTo(this.routeLayer));
    if (route?.provider === 'ors') {
      this.map.attributionControl.addAttribution('<a href="https://openrouteservice.org/" target="_blank" rel="noopener">openrouteservice</a>');
    } else this.map.attributionControl.removeAttribution('<a href="https://openrouteservice.org/" target="_blank" rel="noopener">openrouteservice</a>');
  }
  center() { return this.map.getCenter(); }
  setLocation(position, follow) {
    const latlng = [position.coords.latitude, position.coords.longitude];
    if (!this.locationMarker) {
      this.map.createPane('userLocation');this.map.getPane('userLocation').style.zIndex='630';this.map.getPane('userLocation').style.pointerEvents='none';const renderer=L.canvas({pane:'userLocation'});
      this.accuracy = L.circle(latlng, {renderer,radius:position.coords.accuracy,color:'#4285ed',weight:1,fillOpacity:0.08,interactive:false,pmIgnore:true}).addTo(this.map);
      this.locationMarker=L.marker(latlng,{pane:'userLocation',interactive:false,pmIgnore:true,icon:L.divIcon({className:'',html:'<span class="user-location-dot" aria-label="Tu ubicación"><span>Tú</span></span>',iconSize:[22,22],iconAnchor:[11,11]})}).addTo(this.map);
    }
    this.accuracy.setLatLng(latlng).setRadius(position.coords.accuracy); this.locationMarker.setLatLng(latlng);
    if (follow) this.map.setView(latlng, Math.max(this.map.getZoom(),17),{animate:false});
  }
}
