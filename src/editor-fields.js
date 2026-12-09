import { categoryColor, isAvenue } from './colors.js';
import { TYPES } from './config.js';
import { AREA_KINDS, NUMBERING, CONTAINER_TYPES, hierarchyLabel } from './hierarchy.js';
import { escapeHTML as esc } from './utils.js';
import { matchingZones, matchingParks } from './editor-schema.js';
export function editorIdentity(value,features,feature){
 const effective=value.blockId||value.parentId||'';
 return `<section class="editor-identity"><p class="eyebrow">1 · QUÉ VAS A REGISTRAR</p><label class="field full" data-type-field><span>Tipo de lugar</span><select name="type">${Object.entries(TYPES).filter(([key])=>key!=='pending').map(([key,type])=>`<option value="${key}" ${value.type===key&&!(key==='street'&&isAvenue(value))?'selected':''}>${key==='sector'&&features.some(p=>p.id===value.parentId&&p.type==='park')?'Área de numeración del parque':type.label}</option>`).join('')}<option value="avenue" ${value.type==='avenue'||isAvenue(value)?'selected':''}>Avenida</option></select></label><div class="feature-presets" role="group" aria-label="Qué registrar"><button type="button" data-preset="urbanization">Urbanización</button><button type="button" data-preset="settlement">A.A.H.H.</button><button type="button" data-preset="park">Parque</button><button type="button" data-preset="avenue">Avenida</button><button type="button" data-preset="block">Manzana</button></div>
 <p class="eyebrow">2 · IDENTIFICACIÓN</p><label class="field" data-zone-kind><span>Tipo de zona</span><select name="areaKind">${Object.entries(AREA_KINDS).map(([k,v])=>`<option value="${k}" ${value.areaKind===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <label class="field" data-name-field><span data-name-label>Nombre</span><input name="name" value="${esc(value.name)}" maxlength="160"></label><div id="existing-zone" class="existing-zone" hidden aria-live="polite"></div>
 <div data-parent-field><label class="field"><span>Grupo existente (opcional)</span><select name="parentId"><option value="">Sin grupo por ahora</option>${features.filter(p=>!p.deleted&&CONTAINER_TYPES.has(p.type)&&p.id!==feature?.id).map(p=>`<option value="${esc(p.id)}" ${effective===p.id?'selected':''}>${esc(hierarchyLabel(p,features))}</option>`).join('')}</select></label><button type="button" class="text-button" id="toggle-parent-options" aria-expanded="false">Mostrar también manzanas y sectores</button><p class="small muted" id="parent-summary"></p><button type="button" class="text-button" id="create-parent">+ Crear una urbanización o A.A.H.H.</button></div>
 <div data-inline-zone><label class="field"><span>Tipo de zona</span><select name="inlineZoneKind">${Object.entries({...AREA_KINDS,avenue:'Avenida'}).map(([key,label])=>`<option value="${key}" ${(value.inlineZoneKind||'urbanization')===key?'selected':''}>${label}</option>`).join('')}</select></label><label class="field"><span>Nombre de la zona o grupo</span><input name="inlineZoneName" value="${esc(value.inlineZoneName||'')}" list="zone-names" maxlength="160" placeholder="Ej. Aproviser, Parque 27 o Pasaje 3"><datalist id="zone-names">${features.filter(f=>!f.deleted&&['zone','park','street'].includes(f.type)).map(f=>`<option value="${esc(f.name)}"></option>`).join('')}</datalist></label><p class="small muted">Escribe un nombre nuevo o uno guardado. Se crea o reutiliza al guardar esta manzana, sin otro formulario.</p></div>
 <label class="field" data-block-field><span>Letra o código de manzana</span><input name="blockCode" value="${esc(value.blockCode)}" maxlength="160" placeholder="Ej. G, AA o 25"></label>
 <label class="field" data-number-field><span>Número de vivienda o lote (opcional)</span><input name="addressNumber" value="${esc(value.addressNumber||'')}" maxlength="160" inputmode="numeric" placeholder="Ej. 24"></label>
 <span data-numbering-slot hidden></span><div data-park-name hidden class="location-default"><span>Parque</span><strong></strong></div><label class="field" data-numbering-field><span>Numeración (opcional; puede quedar por identificar)</span><select name="numbering">${Object.entries(NUMBERING).map(([k,v])=>`<option value="${k}" ${(value.numbering||'none')===k?'selected':''}>${v}</option>`).join('')}</select></label>
 <p class="editor-help" id="editor-help"></p><div class="location-default"><span>Ubicación habitual</span><strong id="location-summary"></strong><button type="button" class="text-button" id="edit-location">Cambiar</button></div></section>`;
}
export function bindEditorIdentity(form,{features,feature,onUseExisting,onCreateParent,readOnly=false,parentCreation=false}){
 const getFeatures=typeof features==='function'?features:()=>features;const input=form.elements;let kindChosen=feature?.type==='zone',showAllParents=false;
 const location=()=>Object.fromEntries(['district','province','department'].map(k=>[k,input[k].value]));
 const showLocation=()=>form.querySelector('#location-summary').textContent=[input.district.value,input.province.value,input.department.value].filter(Boolean).join(' · ');
 function duplicates(){
  const panel=form.querySelector('#existing-zone'),park=input.type.value==='park',matches=input.type.value==='zone'?matchingZones(input.name.value,input.areaKind.value,getFeatures(),location(),feature?.id):park?matchingParks(input.name.value,getFeatures(),location(),feature?.id):[];
  panel.hidden=!matches.length;panel.innerHTML=matches.length?`<strong>${park?'Este parque ya está registrado':'Esta zona ya está registrada'}</strong><p>${park?'Es el mismo parque. Añade un área para números pares, impares o por identificar.':'No hace falta crearla otra vez. Puedes añadirle una nueva manzana.'}</p>${matches.map(f=>`<button type="button" class="secondary" data-use-zone="${esc(f.id)}">${parentCreation?'Usar':park?'Añadir área de numeración a':'Añadir manzana a'} ${esc(f.name)}</button>`).join('')}`:'';
  for(const b of panel.querySelectorAll('[data-use-zone]'))b.onclick=()=>onUseExisting(getFeatures().find(f=>f.id===b.dataset.useZone));
  form.querySelector('[type=submit]').disabled=readOnly||matches.length>0;
 }
 function sync(){
  const selectedParent=input.parentId.value,chosenParent=getFeatures().find(p=>p.id===selectedParent&&!p.deleted);
  if(input.type.value==='block'&&chosenParent?.type==='park'&&!feature?.id&&!input.blockCode.value.trim()){
    input.type.value='sector';input.name.value=NUMBERING[input.numbering.value||'none'];input.blockId.value='';
  }
  const type=input.type.value,zone=type==='zone',block=type==='block';
  const parents=getFeatures().filter(p=>!p.deleted&&CONTAINER_TYPES.has(p.type)&&p.id!==feature?.id&&(showAllParents||['zone','park','street'].includes(p.type)||p.id===selectedParent));
  input.parentId.innerHTML='<option value="">Sin grupo por ahora</option>'+parents.map(p=>`<option value="${esc(p.id)}" ${selectedParent===p.id?'selected':''}>${esc(hierarchyLabel(p,getFeatures()))}</option>`).join('');
  const toggle=form.querySelector('#toggle-parent-options');toggle.textContent=showAllParents?'Mostrar solo grupos principales':'Mostrar también manzanas y sectores';toggle.setAttribute('aria-expanded',String(showAllParents));
  const parkParent=type==='sector'?getFeatures().find(p=>p.id===selectedParent&&p.type==='park'):null;
  if(zone&&!kindChosen){if(input.areaKind.value==='other')input.areaKind.value='urbanization';kindChosen=true;}
  form.querySelector('[data-zone-kind]').hidden=!zone;form.querySelector('[data-name-field]').hidden=block||!!parkParent;form.querySelector('[data-parent-field]').hidden=zone||!!parkParent;form.querySelector('[data-block-field]').hidden=!block;form.querySelector('[data-number-field]').hidden=!['lot','house'].includes(type);form.querySelector('[data-numbering-field]').hidden=!['zone','sector','park'].includes(type);
  form.querySelector('[data-inline-zone]').hidden=!block||!!input.parentId.value;form.querySelector('#create-parent').hidden=parentCreation||block;
  form.querySelector('[data-type-field]').hidden=!!parkParent;form.querySelector('.feature-presets').hidden=!!parkParent;
  const parkName=form.querySelector('[data-park-name]');parkName.hidden=!parkParent;if(parkParent)parkName.querySelector('strong').textContent=/^parque\s/i.test(parkParent.name)?parkParent.name:`Parque ${parkParent.name}`;
  const policy=form.querySelector('[data-numbering-field]');if(parkParent||type==='park')form.querySelector('.geometry-section').after(policy);else form.querySelector('[data-numbering-slot]').after(policy);
  for(const option of input.numbering.options)option.textContent=(parkParent||type==='park')?({none:'Sin especificar',even:'Pares',odd:'Impares',mixed:'Pares e impares'}[option.value]):NUMBERING[option.value];
  const sectorOption=[...input.type.options].find(option=>option.value==='sector');if(sectorOption)sectorOption.textContent=parkParent?'Parque (área del mismo parque)':'Sector';
  const automaticColor=categoryColor({type:type==='avenue'?'street':type,areaKind:input.areaKind.value,name:type==='avenue'?`Avenida ${input.name.value}`:input.name.value,parentId:input.parentId.value,blockId:input.blockId.value},getFeatures());
  const colorField=form.querySelector('[data-color-field]'),colorNote=form.querySelector('#category-color-note');if(colorField)colorField.hidden=!!automaticColor;if(colorNote){colorNote.hidden=!automaticColor;colorNote.textContent='El color se asigna automáticamente según el tipo de zona o su grupo.';}if(automaticColor)input.color.value=automaticColor;
  const label=zone?(input.areaKind.value==='urbanization'?'Nombre de la urbanización':input.areaKind.value==='settlement'?'Nombre del A.A.H.H.':'Nombre de la zona'):type==='avenue'?'Nombre de la avenida':type==='park'?'Nombre del parque':type==='sector'?(getFeatures().some(p=>p.id===input.parentId.value&&p.type==='park')?'Área de numeración del parque':'Nombre del sector'):type==='lot'?'Nombre o identificación del lote':'Nombre del lugar';
  form.querySelector('[data-name-label]').textContent=label;input.name.placeholder=type==='avenue'?'Ej. Mariscal Castilla':zone?'Ej. Alejandro Taboada':type==='park'?'Ej. Parque Central':type==='lot'?'Ej. Lote 12':'Ej. Entrada principal';input.name.required=!block&&!parkParent;input.blockCode.required=block;
  form.querySelector('#editor-help').textContent=parkParent?'Estás distribuyendo el mismo parque. Marca el rectángulo de esta sección y elige Pares, Impares o Sin especificar. No necesitas un nombre ni un código de manzana.':zone?'Escribe solo el nombre de la zona. Las letras de manzana se registran después dentro de ella.':block?'Escribe su zona y la letra de manzana en este mismo formulario. Si la zona ya existe, puedes seleccionarla arriba.':type==='park'?'Un mismo parque puede tener áreas de números pares e impares. La numeración también puede quedar por identificar.':'Puedes asociar este lugar a una zona o manzana ya guardada.';
  const parent=getFeatures().find(f=>f.id===input.parentId.value);form.querySelector('#parent-summary').textContent=parent?hierarchyLabel(parent,getFeatures()):'Puedes escribir una zona nueva abajo o continuar sin grupo.';
  form.querySelector('#save-and-next').disabled=readOnly||!block||parentCreation;showLocation();duplicates();
 }
 form.querySelector('#toggle-parent-options').onclick=()=>{showAllParents=!showAllParents;sync();};
 input.parentId.onchange=()=>{const f=getFeatures().find(f=>f.id===input.parentId.value);input.blockId.value=f?.type==='block'&&input.type.value!=='block'?f.id:'';sync();};
 input.numbering.addEventListener('change',()=>{const parent=getFeatures().find(p=>p.id===input.parentId.value);if(input.type.value==='sector'&&parent?.type==='park'&&(/^(Lado \d+|Área por identificar|Por identificar|Números pares|Números impares|Pares e impares)$/.test(input.name.value)))input.name.value=NUMBERING[input.numbering.value];});
 input.name.addEventListener('input',()=>{duplicates();if(input.type.value==='street')sync();});input.areaKind.addEventListener('change',sync);
 for(const k of ['district','province','department'])input[k].addEventListener('input',()=>{showLocation();duplicates();});
 form.querySelector('#create-parent').onclick=onCreateParent;
 form.querySelector('#edit-location').onclick=()=>{form.querySelector('#extra-options').open=true;input.district.focus();};
 form.querySelector('#create-parent').hidden=parentCreation;
 if(parentCreation){for(const option of input.type.options)option.disabled=!['zone','park','sector'].includes(option.value);for(const b of form.querySelectorAll('[data-preset=block],[data-preset=avenue]'))b.disabled=true;}
 sync();return {sync};
}
