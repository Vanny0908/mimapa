import { escapeHTML as esc, title, searchFeatures } from './utils.js';
import { ancestors, parentId, hierarchyLabel, validateHierarchy } from './hierarchy.js';
import { pointInArea, areaLabel } from './areas.js';
const $=s=>document.querySelector(s);
export class GroupingPanel {
  constructor({repo,modal,closeModal,onSelect,toast}){Object.assign(this,{repo,modal,closeModal,onSelect,toast});}
  open(group){
    const byId=new Map(this.repo.features.map(f=>[f.id,f])),excluded=new Set([group.id,...ancestors(group,byId).map(f=>f.id)]);
    const eligible=this.repo.features.filter(f=>!f.deleted&&!excluded.has(f.id)),selected=new Set(eligible.filter(f=>parentId(f)===group.id).map(f=>f.id));let limit=100;
    this.modal('Agrupar lugares',`<div id="grouping-panel"><p><strong>${esc(areaLabel(group))}</strong></p><p class="small muted">Elige las manzanas, parques o puntos que pertenecen a este grupo. Los seleccionados se asociarán directamente aquí. Si quitas uno que ya pertenecía, quedará sin contenedor; sus datos se conservan.</p><input id="group-query" type="search" aria-label="Buscar lugares para agrupar" placeholder="Buscar manzanas o lugares"><p class="small" id="group-selection-count"></p>${group.geometry?'<button class="secondary full-width" id="suggest-in-area">Seleccionar lugares dentro del área</button><p class="small muted">Sugiere puntos cuyo centro está dentro del perímetro y aún no pertenecen a otro contenedor. Revisa la selección antes de guardar.</p>':''}<div id="group-candidates" class="group-candidates"></div><button class="text-button" id="group-more" hidden>Ver más</button><p class="form-error" id="group-error" role="alert"></p><div class="form-actions"><button class="secondary" id="group-cancel">Cancelar</button><button class="primary" id="group-save">Guardar grupo</button></div></div>`,'MIS ZONAS');
    const count=()=>$('#group-selection-count').textContent=`${selected.size} lugares seleccionados`;
    const render=()=>{const matches=searchFeatures(eligible,$('#group-query').value);$('#group-candidates').innerHTML=matches.slice(0,limit).map(f=>`<label class="group-candidate"><input type="checkbox" data-group-feature="${esc(f.id)}" ${!this.repo.writable?'disabled':''} ${selected.has(f.id)?'checked':''}><span><strong>${esc(title(f))}</strong><small>${esc(hierarchyLabel(f,this.repo.features))}</small></span></label>`).join('')||'<p class="muted">No hay coincidencias.</p>';for(const input of document.querySelectorAll('[data-group-feature]'))input.onchange=()=>{if(input.checked)selected.add(input.dataset.groupFeature);else selected.delete(input.dataset.groupFeature);count();};$('#group-more').hidden=matches.length<=limit;count();};
    $('#group-query').oninput=()=>{limit=100;render();};$('#group-more').onclick=()=>{limit+=100;render();};$('#group-cancel').onclick=this.closeModal;
    if($('#suggest-in-area'))$('#suggest-in-area').onclick=()=>{for(const f of eligible)if((!parentId(f)||parentId(f)===group.id)&&pointInArea(f,group.geometry))selected.add(f.id);render();};
    $('#group-save').onclick=async()=>{
      const button=$('#group-save');button.disabled=true;let saved=0;
      try{
        const current=this.repo.features,activeGroup=current.find(f=>f.id===group.id&&!f.deleted);if(!activeGroup)throw new Error('El grupo ya no está activo. Vuelve a abrirlo.');
        const changes=current.filter(f=>!f.deleted&&!excluded.has(f.id)&&(selected.has(f.id)?parentId(f)!==group.id:parentId(f)===group.id)).map(f=>({...f,parentId:selected.has(f.id)?group.id:'',blockId:''}));
        if(changes.length>100)throw new Error('Agrupa hasta 100 cambios por vez. Filtra y trabaja por partes.');
        const edits=new Map(changes.map(f=>[f.id,f])),proposed=current.map(f=>edits.get(f.id)||f);for(const f of changes)validateHierarchy(f,proposed);
        for(const f of changes){await this.repo.save(f);saved++;}
        this.closeModal();this.onSelect(activeGroup);this.toast(`${saved} asociaciones guardadas.`);
      }catch(e){$('#group-error').textContent=`${saved?`Se guardaron ${saved} cambios. `:''}${e.message}`;}finally{button.disabled=false;}
    };
    if(!this.repo.writable)for(const el of $('#grouping-panel').querySelectorAll('input,button'))if(el.id!=='group-cancel')el.disabled=true;
    render();
  }
}
