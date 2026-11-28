/* Taniuk Lab 0.3.8 · herramientas lingüísticas local-first */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = {
    catalog: null, virgula: null, tracks: null, project: null,
    audio: { file: null, url: null, processed: null, processedUrl: null, buffer: null },
    resourceZip: null, concept: { expressions: [], existingFiles: [], attachments: [], sharedImages: [], pendingImages: [], pendingFiles: [], pendingExpressionAudio: {} }, deferredInstall: null,
    workspace: null, saveTimer: null, saving: false, savePromise: null, saveRequested: false, historyBusy: false
  };
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug = value => String(value || 'archivo').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'').replace(/\s+/g,' ').trim().slice(0,80).replace(/[ .]+$/,'') || 'archivo';
  const isSafeZipPath = value => typeof value==='string' && value.length>0 && !value.startsWith('/') && !value.includes('\\') && !/^[A-Za-z]:/.test(value) && !value.split('/').some(part=>part==='.'||part==='..'||part==='');
  const toast = (message, type='ok') => { const el=$('globalMessage'); el.textContent=message; el.className=`message ${type==='error'?'error':type==='warning'?'warning':''}`; el.hidden=false; clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.hidden=true,6500); };
  const setView = name => {
    document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
    if(name==='settings')renderUILanguageManager();
    window.scrollTo({top:0,behavior:'smooth'});
  };
  const blobFile = (blob, name, type) => new File([blob], name, {type: type || blob.type || 'application/octet-stream', lastModified: Date.now()});
  function chooseOutputFileName(file) {
    const knownExtensions=['.tlab.zip','.xlsx','.csv','.json','.zip','.wav','.txt','.mp3','.pdf'];
    const lower=String(file.name||'archivo').toLowerCase();
    const extension=knownExtensions.find(ext=>lower.endsWith(ext))
      || (String(file.name||'').includes('.')?'.'+String(file.name).split('.').pop():'');
    const current=extension?file.name.slice(0,-extension.length):file.name;
    const chosen=window.prompt('Nombre del archivo que se va a guardar o compartir:',current||'archivo');
    if(chosen===null)return null;
    let base=slug(chosen);
    if(extension && base.toLowerCase().endsWith(extension.toLowerCase()))base=base.slice(0,-extension.length);
    return blobFile(file,`${slug(base)}${extension}`,file.type);
  }
  function downloadFile(file, options={}) {
    const output=options.skipNamePrompt?file:chooseOutputFileName(file);
    if(!output)return false;
    const url=URL.createObjectURL(output); const a=document.createElement('a'); a.href=url; a.download=output.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1500);
    return true;
  }
  async function shareFile(file, opts={}) {
    const output=chooseOutputFileName(file);
    if(!output)return 'cancelled';
    let canShareFiles=false;
    try { canShareFiles=typeof navigator.share==='function' && (!navigator.canShare || navigator.canShare({files:[output]})); } catch (_) { canShareFiles=false; }
    if (canShareFiles) {
      try { await navigator.share({files:[output],title:opts.title || output.name,text:opts.text || ''}); return 'shared'; }
      catch (e) {
        if (e && e.name==='AbortError') return 'cancelled';
        downloadFile(output,{skipNamePrompt:true});
        toast('No fue posible abrir el menú de compartir. Se descargó el archivo para enviarlo manualmente.','warning');
        return 'downloaded';
      }
    }
    downloadFile(output,{skipNamePrompt:true});
    toast('Este navegador no ofrece compartir archivos directamente. Se descargó el archivo para enviarlo desde otra aplicación.','warning');
    return 'downloaded';
  }
  function downloadText(text, name, type='text/plain;charset=utf-8') { return blobFile(new Blob([text],{type}),name,type); }
  function csvEncode(rows) {
    return '\ufeff'+rows.map(row=>row.map(v=>{const s=String(v??'');return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(',')).join('\r\n')+'\r\n';
  }
  function csvParse(text, delimiter=',') {
    const s=String(text||'').replace(/^\ufeff/,''); const rows=[]; let row=[], field='', quoted=false;
    for(let i=0;i<s.length;i++){
      const ch=s[i];
      if(quoted){ if(ch==='"' && s[i+1]==='"'){field+='"';i++;} else if(ch==='"') quoted=false; else field+=ch; }
      else if(ch==='"') quoted=true;
      else if(ch===delimiter){row.push(field);field='';}
      else if(ch==='\n'){row.push(field.replace(/\r$/,''));rows.push(row);row=[];field='';}
      else field+=ch;
    }
    if(field.length||row.length){row.push(field.replace(/\r$/,''));rows.push(row);}
    while(rows.length && rows[rows.length-1].every(x=>x==='')) rows.pop();
    return rows;
  }
  // Solo para búsquedas de interfaz. Nunca se usa para modificar ni guardar textos lingüísticos.
  const normal = value => String(value??'').normalize('NFC').trim().toLocaleLowerCase();
  // Comparación lingüística conservadora: equivalencia canónica Unicode, sin perder grafías, mayúsculas ni espacios.
  const sameLinguisticText = (a,b) => String(a??'').normalize('NFC') === String(b??'').normalize('NFC');
  // Los nombres de variables pueden contener Unicode. No se transforman los textos originales.
  const codeVars = text => [...String(text??'').matchAll(/\{([^{}]+)\}/gu)].map(m=>m[1]).sort().join('|');

  // ─────────────────────── PREFERENCIAS VISUALES ────────────────────────────
  const UI_PREFS_KEY='taniuklab.ui.preferences.v1';
  const uiPreferences={theme:'light',scale:1,reduceMotion:false};
  try {
    const saved=JSON.parse(localStorage.getItem(UI_PREFS_KEY)||'{}');
    if(['light','dark','contrast'].includes(saved.theme))uiPreferences.theme=saved.theme;
    if([1,1.15,1.3,1.5].includes(Number(saved.scale)))uiPreferences.scale=Number(saved.scale);
    uiPreferences.reduceMotion=!!saved.reduceMotion;
  } catch (_) {}
  function applyUIPreferences(save=true) {
    const root=document.documentElement;
    root.dataset.theme=uiPreferences.theme;
    root.dataset.motion=uiPreferences.reduceMotion?'reduced':'';
    root.style.setProperty('--ui-scale',String(uiPreferences.scale));
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=uiPreferences.theme==='dark'?'#101d2c':uiPreferences.theme==='contrast'?'#000000':'#203e62';
    if(save){
      try{localStorage.setItem(UI_PREFS_KEY,JSON.stringify(uiPreferences));}
      catch(e){toast('No se pudieron guardar las preferencias en este navegador.','warning');}
    }
    const scaleInput=document.querySelector(`input[name="uiScale"][value="${uiPreferences.scale}"]`);
    if(scaleInput)scaleInput.checked=true;
    const themeInput=document.querySelector(`input[name="uiTheme"][value="${uiPreferences.theme}"]`);
    if(themeInput)themeInput.checked=true;
    const motion=$('uiReduceMotion');if(motion)motion.checked=uiPreferences.reduceMotion;
  }
  document.querySelectorAll('input[name="uiScale"]').forEach(input=>input.addEventListener('change',()=>{
    uiPreferences.scale=Number(input.value)||1;
    applyUIPreferences();
  }));
  document.querySelectorAll('input[name="uiTheme"]').forEach(input=>input.addEventListener('change',()=>{
    uiPreferences.theme=input.value;
    applyUIPreferences();
  }));
  $('uiReduceMotion').addEventListener('change',event=>{
    uiPreferences.reduceMotion=event.target.checked;
    applyUIPreferences();
  });
  applyUIPreferences(false);

  // ─────────────────────── IDIOMA DE LA INTERFAZ ────────────────────────────
  const UI_LANG_STORE='taniuklab.ui.languages.v1';
  const UI_ACTIVE_STORE='taniuklab.ui.activeLanguage.v1';
  const uiTextOriginals=new WeakMap(),uiTextApplied=new WeakMap();
  const uiAttrOriginals=new WeakMap(),uiAttrApplied=new WeakMap();
  const uiLanguageState={
    installed:{},active:'es',preview:null,proposal:null,observer:null,scheduled:false,pendingRoots:new Set()
  };
  try {
    uiLanguageState.installed=JSON.parse(localStorage.getItem(UI_LANG_STORE)||'{}')||{};
    uiLanguageState.active=localStorage.getItem(UI_ACTIVE_STORE)||'es';
  } catch (_) {
    uiLanguageState.installed={};uiLanguageState.active='es';
  }
  const UI_EXTRA_TEXTS=[
    'Disponible sin conexión','Sin proyecto activo','Guardado en este dispositivo','Guardando…',
    'Cambios pendientes…','No se pudo guardar','Proyecto recuperado','Proyecto nuevo · guardando…',
    'No se encontró ese proyecto guardado.','No se encontró el proyecto para exportar.',
    'No se pudo guardar la sesión activa. No se exportará un respaldo potencialmente desactualizado.',
    'Respaldo TLAB exportado. Incluye la sesión y sus archivos fuente.',
    'No se pudo exportar el respaldo: {error}','Proyecto independiente','Lenguas de traducción',
    'Agregar otra lengua','Agregar lengua','Agregar unidad','Reutilizar traducciones de otro proyecto',
    'Buscar coincidencias','Importar coincidencias','Exportar una lengua','Exportar columna CSV',
    'Tabla de correspondencias CSV','Texto original','Textos traducidos','Cada unidad puede ser una palabra, expresión, frase, párrafo o verso.',
    'CSV reconocido','Traducción de Vírgula','Datos de la traducción','Código (ej. hch)','Nombre en la lengua',
    'Nombre en español','Variante o región','Formato regional','Quién tradujo','Quién revisó o avala',
    'Licencia','Contacto','Versión','Texto original en español','Traducción','Dónde aparece','Notas',
    'Buscar texto o sección','Buscar…','Anterior','Siguiente','Revisar variables',
    'Las claves de texto_original se conservan exactamente.','Proyecto guardado en este dispositivo.',
    'No se pudo abrir el archivo.','El archivo está vacío.','La traducción contiene variables distintas.',
    'Idioma de la aplicación','Español (original)','Descargar plantilla CSV','Abrir traducción CSV',
    'Instalar paquete JSON','Probar propuesta','Instalar idioma','Salir de la prueba',
    'Idioma activo','Porcentaje de traducción','Todavía no hay una propuesta de traducción abierta.',
    'Las traducciones incompletas conservan el texto original allí donde todavía no exista una versión traducida.',
    'Mis proyectos','Inicio','Catálogo Taniuk','Traducción de Vírgula','Revisión de grabaciones','Ajustes','Accesibilidad y apariencia','Tamaño de letra y controles','Colores','Claro','Oscuro','Alto contraste','Reducir movimiento','Los cambios se aplican al momento y se conservan en este navegador.','Partir de','Plantilla vacía (un idioma nuevo)','Probar / abrir traducción CSV','Instalar idioma desde JSON',
    'Listas y textos','Procesamiento de audio','Recursos multimedia','Guardar','Crear respaldo','Renombrar','Deshacer','Rehacer'
  ];
  UI_EXTRA_TEXTS.push(...[
  "Agregar registro",
  "Agregar un registro nuevo",
  "Arrastra los campos seleccionados para cambiar su orden. También puedes usar las flechas.",
  "Audio de esta expresión",
  "Buscar coincidencias",
  "Buscar en la plantilla",
  "Buscar texto o sección",
  "CSV reconocido",
  "Campos de trabajo",
  "Cancelar",
  "Compartir JSON",
  "Compartir ZIP corregido",
  "Compartir archivo",
  "Compartir proyecto",
  "Configurar plantilla recibida",
  "Crear respaldo",
  "Datos de la traducción",
  "Datos del idioma",
  "Descargar TLAB",
  "Descargar XLSX",
  "Descargar proyecto TLAB",
  "Descartar propuesta",
  "Descripción o explicación en esta lengua",
  "Dónde aparece",
  "Eliminar proyecto",
  "Esta grabación no contiene clips.",
  "Esta plantilla todavía no contiene registros. Puedes agregar registros con los campos detectados arriba.",
  "Exportar CSV",
  "Exportar CSV actualizado",
  "Exportar ZIP corregido",
  "Exportar columna CSV",
  "Exportar una lengua",
  "Expresión {valor}",
  "Fila de encabezados",
  "Generar JSON",
  "Generar paquete JSON",
  "Gestión de ID_PALABRA.",
  "Guardar",
  "Guardar en este dispositivo",
  "Hoja de datos",
  "Hoja de trabajo",
  "Importar coincidencias",
  "Instalar idioma",
  "Interpretar esta hoja",
  "La prueba es temporal. Instalar guarda el idioma en este navegador.",
  "Lengua de destino de origen",
  "Lengua que se completará aquí",
  "Lenguas de traducción",
  "Libro inspeccionado",
  "Los campos se generan a partir de los encabezados de esta plantilla.",
  "Los identificadores y el estado de imagen se administran fuera de esta captura.",
  "Marcar pendientes",
  "Marcar revisadas",
  "Mostrando {valor} de {valor} registros coincidentes.",
  "No hay registros con esos criterios.",
  "No se pudo consultar el almacenamiento: {valor}",
  "Original conservado en memoria",
  "Palabra o expresión",
  "Paquete de Vírgula reconocido",
  "Plantilla reconocida",
  "Probar propuesta en la aplicación",
  "Proyecto de origen",
  "Proyecto independiente",
  "Página {valor} de {valor}",
  "Reutilizar traducciones de otro proyecto",
  "Revisión de clips",
  "Revisión manual necesaria",
  "Se añadirá una fila al final de la hoja “{valor}”.",
  "Selecciona un proyecto",
  "Selecciona una lengua",
  "Seleccionar registros cargados",
  "Tabla de correspondencias CSV",
  "Texto original en español",
  "Textos traducidos",
  "Traducción de Vírgula",
  "Traducción propuesta",
  "Versión {valor}",
  "Volver a interpretar",
  "＋ Agregar lengua",
  "＋ Agregar unidad"
]);
  UI_EXTRA_TEXTS.push(...["Sesión activa", "Colaboración de Taniuk", "Lista o texto independiente", "Procesamiento de audio", "Concepto y recursos multimedia", "Lengua de origen", "Texto de origen", "Lengua de prueba", "Traducción de prueba", "UNIDAD {valor}", "Nombre del proyecto", "Tipo de trabajo", "Fecha de creación", "Última modificación", "Sin fecha", "Abrir esta versión", "Mostrar versiones guardadas", "Todavía no hay respaldos de este proyecto.", "Idioma original", "Código ISO / BCP-47", "Nombre del idioma", "Nombre en español", "Variante o región", "Configuración regional", "Propuesta temporal activa", "El idioma se instaló en este navegador."]);
  UI_EXTRA_TEXTS.push(...["Preferencias de la aplicación", "Ajustes", "Accesibilidad y apariencia", "Configura la apariencia y accesibilidad de Taniuk Lab, o prepara traducciones de su interfaz para compartirlas con otras personas.", "Tamaño de letra y controles", "Colores", "Normal", "Grande", "Muy grande", "Máxima", "Claro", "Oscuro", "Alto contraste", "Reducir movimiento", "Las preferencias visuales son independientes del idioma de la interfaz y de las lenguas que se administran en los catálogos.", "Idioma de la aplicación", "Plantillas e idiomas", "El español es el idioma de referencia. Los textos que aún no se traduzcan permanecen en español.", "Ver idiomas publicados", "Idiomas disponibles", "Todavía no hay paquetes de idioma publicados para Taniuk Lab.", "Puedes instalar un JSON recibido de otra persona.", "No se pudo consultar el catálogo de idiomas publicados. Revisa la conexión o instala un paquete JSON recibido localmente.", "Descargar plantilla CSV", "Abrir traducción CSV", "Instalar idioma desde JSON", "Enviar traducción", "Plantilla reconocida", "Datos del idioma", "Código de lengua (ISO 639 / BCP-47)", "Nombre de la lengua, escrito en esa lengua", "Nombre de la lengua en español", "Formato de fechas y números (es-MX, en-US…)", "Quién tradujo", "Comunidad, autoridad o institución que revisó y avala", "Licencia de la traducción", "Contacto opcional", "Versión de esta traducción", "Prueba temporal activa", "El idioma instalado se conserva en este navegador.", "Paquete de traducción preparado.", "Adjunta el archivo descargado al correo antes de enviarlo.", "Idioma instalado y activado.", "Se terminó la prueba. Se restauró el idioma activo.", "Se está utilizando el idioma original de la aplicación."]);
  // ─────────────────────── SESIONES Y PROYECTOS LOCALES ──────────────────────
  const cloneData = value => typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  const makeId = prefix => `${prefix}-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
  const workspaceLabels = {
    catalog: 'Colaboración de Taniuk', virgula: 'Traducción de Vírgula', tracks: 'Revisión de grabaciones',
    project: 'Lista o texto independiente', audio: 'Procesamiento de audio', concept: 'Concepto y recursos multimedia'
  };
  let libraryLoading = false;

  function setWorkspaceStatus(message, kind='') {
    const el=$('workspaceSaveState'); if(!el)return;
    el.textContent=message;el.dataset.state=kind;
    const color=kind==='error'?'#a33b32':kind==='saving'?'#7a6200':kind==='saved'?'#27633d':'#68717b';el.style.color=color;
  }
  function updateHistoryButtons() {
    const w=state.workspace;
    $('saveWorkspaceBtn').disabled=!w;
    if($('saveWorkspaceVersionBtn'))$('saveWorkspaceVersionBtn').disabled=!w;
    if($('renameWorkspaceBtn'))$('renameWorkspaceBtn').disabled=!w;
    $('undoWorkspaceBtn').disabled=!w||!(w.undoStack||[]).length;
    $('redoWorkspaceBtn').disabled=!w||!(w.redoStack||[]).length;
  }
  updateHistoryButtons();
  function activeWorkspaceData() {
    const w=state.workspace;if(!w)return null;
    switch(w.workspaceType){
      case 'catalog': {
        const c=state.catalog;if(!c)return null;
        return {fileName:c.fileName,sourceAssetId:c.sourceAssetId||null,selectedSheet:c.selectedSheet,headerRowNo:c.info?.headerRowNo||null,
          selectedColumns:[...(c.selectedColumns||[])],columnOrder:[...(c.columnOrder||[])],draftColumnOrder:[...(c.draftColumnOrder||[])],
          rowStatuses:cloneData(c.rowStatuses||{}),statusFilter:c.statusFilter||'all',visibleLimit:c.visibleLimit||20,
          search:c.search||'',page:c.page||0,edits:[...(c.edits||new Map()).entries()],newRows:cloneData(c.newRows||[]),newRowDraft:cloneData(c.newRowDraft||{})};
      }
      case 'virgula': return state.virgula ? cloneData(state.virgula) : null;
      case 'tracks': {
        const t=state.tracks;if(!t)return null;
        return {sourceAssetId:t.sourceAssetId||null,root:t.root,pkg:cloneData(t.pkg),fileName:t.fileName,selected:t.selected};
      }
      case 'project': return state.project ? cloneData(projectJson(state.project)) : null;
      case 'audio': {
        const a=state.audio;if(!a.file)return null;
        return {sourceAssetId:a.sourceAssetId||null,processedAssetId:a.processedAssetId||null,fileName:a.file.name,transcript:$('transcriptText')?.value||'',dictationLang:$('dictationLang')?.value||'es-MX',
          settings:{highpass:$('highpass')?.value,lowpass:$('lowpass')?.value,gain:$('gain')?.value,gate:$('gate')?.value}};
      }
      case 'concept': {
        const data=collectConceptData();
        data.expressions=data.expressions.map(({audioFile,...expr})=>expr);
        data.pendingImages=[...(state.concept.pendingImages||[])];data.pendingFiles=[...(state.concept.pendingFiles||[])];
        data.pendingExpressionAudio={...(state.concept.pendingExpressionAudio||{})};
        data.existingFiles=[...(state.concept.existingFiles||[])];
        return data;
      }
      default:return null;
    }
  }
  async function saveActiveWorkspace(showToast=false) {
    clearTimeout(state.saveTimer);state.saveTimer=null;
    const w=state.workspace;if(!w)return false;
    if(state.saving){state.saveRequested=true;return state.savePromise||false;}
    state.saving=true;setWorkspaceStatus('Guardando…','saving');
    state.savePromise=(async()=>{
      let savedCurrent=false;
      do {
        state.saveRequested=false;
        const current=state.workspace;if(!current)return false;
        const data=activeWorkspaceData();if(!data)return false;
        if(!window.TaniukStorage)throw new Error('El almacenamiento local no está disponible.');
        const record={id:current.id,kind:'workspace',workspaceType:current.workspaceType,schemaVersion:2,name:current.name,createdAt:current.createdAt,
          versionGroupId:current.versionGroupId||current.id,
          updatedAt:new Date().toISOString(),assetIds:[...(current.assetIds||[])],data,undoStack:(current.undoStack||[]).slice(-40),redoStack:(current.redoStack||[]).slice(-40)};
        const saved=await TaniukStorage.save(record);current.updatedAt=saved.updatedAt;savedCurrent=true;
      } while(state.saveRequested && state.workspace?.id===w.id);
      return savedCurrent;
    })();
    try {
      const ok=await state.savePromise;
      if(ok){
        setWorkspaceStatus('Guardado en este dispositivo','saved');
        if(showToast)toast('Proyecto guardado en este dispositivo.');
        if($('view-sessions')?.classList.contains('active'))await renderWorkspaceLibrary(false);
      }
      return ok;
    } catch(e) {
      setWorkspaceStatus('No se pudo guardar','error');
      if(showToast)toast(`No se pudo guardar la sesión: ${e.message}. Exporta un paquete de respaldo.`,'error');
      return false;
    } finally {state.saving=false;state.savePromise=null;if(state.saveRequested){state.saveRequested=false;queueWorkspaceSave();}}
  }
  async function createWorkspaceVersion(id=state.workspace?.id) {
    try {
      if(!id)throw new Error('No hay un proyecto activo para respaldar.');
      if(state.workspace?.id===id){
        const saved=await saveActiveWorkspace(false);
        if(!saved)throw new Error('No se pudo guardar el proyecto actual. No se creó un respaldo.');
      }
      const record=await TaniukStorage.get(id);
      if(!record||record.kind!=='workspace')throw new Error('No se encontró el proyecto que se quiere respaldar.');
      const versionGroupId=record.versionGroupId||record.id;
      const records=await TaniukStorage.listWorkspaces();
      const siblings=records.filter(item=>(item.versionGroupId||item.id)===versionGroupId&&item.isBackup);
      const versionNumber=siblings.reduce((max,item)=>Math.max(max,Number(item.versionNumber)||0),0)+1;
      const now=new Date().toISOString();

      // Se duplica el registro de sesión, pero se comparten los recursos binarios
      // inmutables para no multiplicar innecesariamente el espacio ocupado.
      const versionRecord={
        ...record,
        id:makeId('wsv'),
        versionGroupId,
        isBackup:true,
        versionNumber,
        versionAt:now,
        createdAt:record.createdAt||now,
        updatedAt:now,
        assetIds:[...(record.assetIds||[])],
        undoStack:cloneData(record.undoStack||[]),
        redoStack:cloneData(record.redoStack||[])
      };
      await TaniukStorage.save(versionRecord);

      if(!record.versionGroupId){
        await TaniukStorage.save({...record,versionGroupId,updatedAt:record.updatedAt||now});
      }
      if(state.workspace?.id===id)state.workspace.versionGroupId=versionGroupId;
      await renderWorkspaceLibrary(false);
      toast(`Respaldo ${versionNumber} guardado · ${new Date(now).toLocaleString('es-MX')}`);
      return versionRecord.id;
    } catch(e) {
      toast(`No se pudo crear el respaldo: ${e.message}`,'error');
      return null;
    }
  }

  async function renameWorkspaceGroup(id=state.workspace?.id) {
    try {
      if(!id)throw new Error('No hay un proyecto activo para renombrar.');
      const record=await TaniukStorage.get(id);
      if(!record||record.kind!=='workspace')throw new Error('No se encontró el proyecto.');
      const familyId=record.versionGroupId||record.id;
      const current=record.name||'Proyecto sin nombre';
      const requested=window.prompt('Nuevo nombre del proyecto:',current);
      if(requested===null)return;
      const name=String(requested).trim();
      if(!name)throw new Error('El nombre del proyecto no puede quedar vacío.');
      const siblings=(await TaniukStorage.listWorkspaces()).filter(item=>(item.versionGroupId||item.id)===familyId);
      for(const item of siblings){
        const data=item.workspaceType==='project'&&item.data&&typeof item.data==='object'
          ?{...item.data,name}
          :item.data;
        await TaniukStorage.save({...item,name,data});
      }
      if(state.workspace&&(state.workspace.versionGroupId||state.workspace.id)===familyId){
        state.workspace.name=name;
        if(state.workspace.workspaceType==='project'&&state.project)state.project.name=name;
        await saveActiveWorkspace(false);
        if(state.workspace.workspaceType==='project'&&state.project&&$('view-projects')?.classList.contains('active'))renderProject();
      }
      await renderWorkspaceLibrary(false);
      toast(`Proyecto renombrado: ${name}`);
    }catch(e){toast(`No se pudo renombrar el proyecto: ${e.message}`,'error');}
  }

  async function removeWorkspaceRecords(ids) {
    const uniqueIds=[...new Set(ids.filter(Boolean))];
    if(!uniqueIds.length)return;
    const before=await TaniukStorage.listWorkspaces();
    const removing=before.filter(item=>uniqueIds.includes(item.id));
    const candidateAssets=[...new Set(removing.flatMap(item=>item.assetIds||[]))];
    for(const item of removing)await TaniukStorage.remove(item.id);
    const remaining=await TaniukStorage.listWorkspaces();
    const referenced=new Set(remaining.flatMap(item=>item.assetIds||[]));
    const unused=candidateAssets.filter(assetId=>!referenced.has(assetId));
    if(unused.length)await TaniukStorage.removeAssets(unused);
  }

  async function saveBeforeSwitch() {
    if(!state.workspace)return true;
    const saved=await saveActiveWorkspace(false);
    if(!saved)throw new Error('El proyecto actual no pudo guardarse. No se cambiará de proyecto para evitar perder cambios. Revisa el espacio disponible y vuelve a intentarlo.');
    return true;
  }
  async function storeWorkspaceAsset(blob,name,type,id=null) {
    if(!(blob instanceof Blob))throw new Error('No se recibió un archivo válido para guardar.');
    if(!state.workspace)throw new Error('Primero debe existir un proyecto activo.');
    const assetId=id||makeId('asset');
    await TaniukStorage.saveAsset({id:assetId,blob,name:name||'recurso.bin',type:type||blob.type||'application/octet-stream',size:blob.size});
    state.workspace.assetIds ||= [];
    if(!state.workspace.assetIds.includes(assetId))state.workspace.assetIds.push(assetId);
    return assetId;
  }
  async function readWorkspaceAsset(id) {
    if(!id)throw new Error('La sesión no tiene una referencia al archivo original.');
    const asset=await TaniukStorage.getAsset(id);
    if(!asset?.blob)throw new Error('No se encontró el archivo asociado a este proyecto. Puede haberse eliminado del almacenamiento local.');
    return asset;
  }
  async function serializeForPackage(value,zip,counter={n:0}) {
    if(value instanceof Blob){
      const n=++counter.n,path=`binary/${String(n).padStart(4,'0')}-${slug(value.name||'recurso.bin')}`;
      zip.file(path,value);
      return {$tlabBinary:path,name:value.name||'',type:value.type||'application/octet-stream',lastModified:value.lastModified||0,isFile:typeof File!=='undefined'&&value instanceof File};
    }
    if(value instanceof ArrayBuffer){
      const n=++counter.n,path=`binary/${String(n).padStart(4,'0')}-buffer.bin`;zip.file(path,value);
      return {$tlabBinary:path,typed:'ArrayBuffer'};
    }
    if(ArrayBuffer.isView(value)){
      const n=++counter.n,path=`binary/${String(n).padStart(4,'0')}-typed.bin`;
      const bytes=value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength);zip.file(path,bytes);
      return {$tlabBinary:path,typed:value.constructor.name};
    }
    if(Array.isArray(value)){const out=[];for(const item of value)out.push(await serializeForPackage(item,zip,counter));return out;}
    if(value&&typeof value==='object'){
      const out={};for(const [key,item] of Object.entries(value))out[key]=await serializeForPackage(item,zip,counter);return out;
    }
    return value;
  }
  async function restoreFromPackage(value,zip) {
    if(Array.isArray(value)){const out=[];for(const item of value)out.push(await restoreFromPackage(item,zip));return out;}
    if(value&&typeof value==='object'){
      if(typeof value.$tlabBinary==='string'){
        if(!isSafeZipPath(value.$tlabBinary))throw new Error('El paquete contiene una ruta binaria no segura.');
        const entry=zip.file(value.$tlabBinary);if(!entry)throw new Error(`Falta el recurso ${value.$tlabBinary} en el paquete.`);
        const bytes=await entry.async('uint8array');
        if(value.typed==='ArrayBuffer')return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
        const typedMap={Uint8Array,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array,Uint8ClampedArray};
        if(value.typed&&typedMap[value.typed])return new typedMap[value.typed](bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
        const blob=new Blob([bytes],{type:value.type||'application/octet-stream'});
        return value.isFile?new File([blob],value.name||'recurso.bin',{type:blob.type,lastModified:value.lastModified||Date.now()}):blob;
      }
      const out={};for(const [key,item] of Object.entries(value))out[key]=await restoreFromPackage(item,zip);return out;
    }
    return value;
  }
  function remapAssetReferences(value,map,key='') {
    if(Array.isArray(value))return value.map(x=>remapAssetReferences(x,map,key));
    if(value&&typeof value==='object'){for(const child of Object.keys(value))value[child]=remapAssetReferences(value[child],map,child);return value;}
    return typeof value==='string'&&/AssetId$/.test(key)&&map.has(value)?map.get(value):value;
  }
  async function exportWorkspaceBackup(id) {
    try {
      if(state.workspace?.id===id && !(await saveActiveWorkspace(false)))throw new Error('No se pudo guardar la sesión activa. No se exportará un respaldo potencialmente desactualizado.');
      const record=await TaniukStorage.get(id);if(!record||record.kind!=='workspace')throw new Error('No se encontró el proyecto para exportar.');
      const zip=new JSZip(),assetFiles=[];
      for(let i=0;i<(record.assetIds||[]).length;i++){
        const asset=await readWorkspaceAsset(record.assetIds[i]);
        const path=`assets/${String(i+1).padStart(3,'0')}-${slug(asset.name||'recurso.bin')}`;
        zip.file(path,asset.blob);assetFiles.push({id:asset.id,path,name:asset.name||'recurso.bin',type:asset.type||asset.blob.type,size:asset.size||asset.blob.size});
      }
      const data=await serializeForPackage(record.data,zip);
      const history=await serializeForPackage({undoStack:record.undoStack||[],redoStack:record.redoStack||[]},zip);
      const workspace={format:'taniuk-lab-workspace',schemaVersion:1,id:record.id,workspaceType:record.workspaceType,name:record.name,createdAt:record.createdAt,data,assetFiles,...history};
      zip.file('workspace.json',JSON.stringify(workspace,null,2));
      const listed=Object.keys(zip.files).filter(path=>!zip.files[path].dir);
      zip.file('manifest.json',JSON.stringify({format:'taniuk-lab-package',schemaVersion:1,contentType:'workspace-session',id:record.id,name:record.name,workspaceType:record.workspaceType,exportedAt:new Date().toISOString(),files:[...listed,'manifest.json']},null,2));
      const blob=await zip.generateAsync({type:'blob',mimeType:'application/zip',compression:'DEFLATE',compressionOptions:{level:4}});
      const file=blobFile(blob,`${slug(record.name||'proyecto')}-respaldo.tlab.zip`,'application/zip');
      downloadFile(file);toast('Respaldo TLAB exportado. Incluye la sesión y sus archivos fuente.');
    } catch(e){toast(`No se pudo exportar el respaldo: ${e.message}`,'error');}
  }
  async function importWorkspaceBackup(file) {
    try {
      await saveBeforeSwitch();
      if(file.size>750*1024*1024)throw new Error('El respaldo supera el límite de 750 MB. Divide el trabajo o exporta los recursos por separado.');
      const zip=await JSZip.loadAsync(file),manifestFile=zip.file('manifest.json'),workspaceFile=zip.file('workspace.json');
      if(!manifestFile||!workspaceFile)throw new Error('El archivo no contiene un respaldo de sesión TLAB reconocible.');
      const manifest=JSON.parse(await manifestFile.async('string'));
      if(manifest.format!=='taniuk-lab-package'||manifest.contentType!=='workspace-session'||manifest.schemaVersion!==1)throw new Error('La versión del respaldo no es compatible.');
      const packed=JSON.parse(await workspaceFile.async('string'));
      if(packed.format!=='taniuk-lab-workspace'||packed.schemaVersion!==1||!workspaceLabels[packed.workspaceType])throw new Error('El tipo o la versión de la sesión no son compatibles.');
      const data=await restoreFromPackage(packed.data,zip);
      const history=await restoreFromPackage({undoStack:packed.undoStack||[],redoStack:packed.redoStack||[]},zip);
      const id=makeId('ws'),assetIds=[],assetMap=new Map();
      for(const assetInfo of packed.assetFiles||[]){
        if(!isSafeZipPath(assetInfo.path))throw new Error('El respaldo contiene una ruta de archivo no segura.');
        const entry=zip.file(assetInfo.path);if(!entry)throw new Error(`Falta el archivo ${assetInfo.path}.`);
        const blob=new Blob([await entry.async('uint8array')],{type:assetInfo.type||'application/octet-stream'});
        const newId=makeId('asset');await TaniukStorage.saveAsset({id:newId,blob,name:assetInfo.name||'recurso.bin',type:assetInfo.type||blob.type,size:blob.size});
        assetIds.push(newId);if(assetInfo.id)assetMap.set(assetInfo.id,newId);
      }
      remapAssetReferences(data,assetMap);
      const now=new Date().toISOString();
      await TaniukStorage.save({id,kind:'workspace',workspaceType:packed.workspaceType,schemaVersion:2,name:packed.name||manifest.name||workspaceLabels[packed.workspaceType],createdAt:packed.createdAt||now,updatedAt:now,assetIds,data,undoStack:history.undoStack||[],redoStack:history.redoStack||[]});
      await openWorkspace(id);await renderWorkspaceLibrary(false);
      toast('Respaldo importado como un proyecto independiente. El archivo original no se sobrescribió.');
    }catch(e){toast(`No se pudo importar el respaldo TLAB: ${e.message}`,'error');}
  }
  function queueWorkspaceSave() {
    if(!state.workspace)return;
    setWorkspaceStatus('Cambios pendientes…','saving');
    clearTimeout(state.saveTimer);
    state.saveTimer=setTimeout(()=>saveActiveWorkspace(false),900);
  }
  async function createWorkspace(type,name,savePrevious=true) {
    if(savePrevious && state.workspace)await saveBeforeSwitch();
    const now=new Date().toISOString();
    const id=makeId('ws');
    state.workspace={id,versionGroupId:id,workspaceType:type,name:name||workspaceLabels[type]||'Proyecto',createdAt:now,updatedAt:now,assetIds:[],undoStack:[],redoStack:[]};
    updateHistoryButtons();setWorkspaceStatus('Proyecto nuevo · guardando…','saving');
    await saveActiveWorkspace(false);
    return state.workspace;
  }
  let ensureWorkspacePromise=null;
  async function ensureWorkspaceType(type,name) {
    if(state.workspace?.workspaceType===type)return state.workspace;
    if(ensureWorkspacePromise){await ensureWorkspacePromise;if(state.workspace?.workspaceType===type)return state.workspace;}
    ensureWorkspacePromise=(async()=>{await saveBeforeSwitch();return createWorkspace(type,name,false);})();
    try{return await ensureWorkspacePromise;}finally{ensureWorkspacePromise=null;}
  }
  function captureWorkspaceSnapshot() {
    const w=state.workspace;if(!w)return null;
    switch(w.workspaceType){
      case 'catalog': {const c=state.catalog;return c?{edits:[...(c.edits||new Map()).entries()],newRows:cloneData(c.newRows||[]),newRowDraft:cloneData(c.newRowDraft||{}),rowStatuses:cloneData(c.rowStatuses||{})}:null;}
      case 'virgula': return state.virgula?{rows:cloneData(state.virgula.rows),meta:cloneData(state.virgula.meta)}:null;
      case 'tracks': return state.tracks?{pkg:cloneData(state.tracks.pkg)}:null;
      case 'project': return state.project?{project:cloneData(projectJson(state.project))}:null;
      case 'audio': return {transcript:$('transcriptText')?.value||'',settings:{highpass:$('highpass')?.value,lowpass:$('lowpass')?.value,gain:$('gain')?.value,gate:$('gate')?.value}};
      case 'concept': {
        if(!state.concept)return null;const data=collectConceptData();data.expressions=data.expressions.map(({audioFile,...expr})=>expr);
        delete data.pendingImages;delete data.pendingFiles;delete data.pendingExpressionAudio;delete data.existingFiles;
        return {concept:data,name:$('resourceName')?.value||'',notes:$('resourceGeneralNotes')?.value||'',links:$('resourceLinks')?.value||''};
      }
      default:return null;
    }
  }
  function recordWorkspaceMutation(before,label='Edición') {
    const w=state.workspace;if(!w||!before||state.historyBusy)return;
    const after=captureWorkspaceSnapshot();
    if(!after||JSON.stringify(before)===JSON.stringify(after))return;
    w.undoStack ||= [];w.redoStack ||= [];
    w.undoStack.push({label,before,after,at:new Date().toISOString()});
    if(w.undoStack.length>40)w.undoStack.shift();
    w.redoStack=[];updateHistoryButtons();queueWorkspaceSave();
  }
  function attachHistoryInputs(root,selector,label) {
    root.querySelectorAll(selector).forEach(el=>{
      el.addEventListener('focus',()=>{el.__tlabBefore=captureWorkspaceSnapshot();},{once:false});
      el.addEventListener('change',()=>{recordWorkspaceMutation(el.__tlabBefore,label);el.__tlabBefore=null;},{once:false});
    });
  }
  async function rebuildCatalogFromSession(data) {
    let sourceBlob=data?.sourceBlob||null;
    if(!sourceBlob&&data?.sourceAssetId)sourceBlob=(await readWorkspaceAsset(data.sourceAssetId)).blob;
    if(!sourceBlob)throw new Error('La sesión no contiene el XLSX original. Importa de nuevo el archivo para continuar.');
    const file=blobFile(sourceBlob,data.fileName||'colaboracion.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const book=await XlsxLite.fromFile(file);const sheet=data.selectedSheet||findDataSheet(book);
    let info=null;try{info=readTemplateInfo(book,sheet,data.headerRowNo);}catch(_){ }
    const initialColumns=data.selectedColumns||info?.defaultEditable.map(x=>x.col)||[];
    const initialOrder=data.columnOrder||initialColumns;
    const c={book,fileName:data.fileName||file.name,sourceBlob,sourceAssetId:data.sourceAssetId||null,info,selectedSheet:sheet,
      selectedColumns:new Set(initialColumns),columnOrder:[...initialOrder],draftColumnOrder:[...(data.draftColumnOrder||initialOrder)],
      rowStatuses:cloneData(data.rowStatuses||{}),selectedRows:new Set(),statusFilter:data.statusFilter||'all',visibleLimit:data.visibleLimit||20,
      search:data.search||'',page:data.page||0,changed:new Map(),edits:new Map(data.edits||[]),newRows:cloneData(data.newRows||[]),newRowDraft:cloneData(data.newRowDraft||{}),added:0};
    if(info){for(const [key,value] of c.edits){const [row,col]=key.split(':').map(Number);book.setCell(info.sheetName,row,col,value);c.changed.set(key,true);}
      c.newRows.forEach(rowValues=>{book.appendRow(info.sheetName,info.headerRowNo,info.columns,rowValues);c.added++;});refreshCatalogRows(c);}
    state.catalog=c;return c;
  }
  async function applyWorkspaceSnapshot(snapshot) {
    const w=state.workspace;if(!w||!snapshot)return;
    state.historyBusy=true;
    try {
      if(w.workspaceType==='catalog'){
        const c=state.catalog;await rebuildCatalogFromSession({...activeWorkspaceData(),...snapshot});renderCatalog();
      } else if(w.workspaceType==='virgula'){
        state.virgula.rows=cloneData(snapshot.rows);state.virgula.meta=cloneData(snapshot.meta);state.virgula.dirty=true;renderVirgula();
      } else if(w.workspaceType==='tracks'){
        state.tracks.pkg=cloneData(snapshot.pkg);state.tracks.dirty=true;renderTracks();
      } else if(w.workspaceType==='project'){
        state.project=normalizeProject(snapshot.project);renderProject();
      } else if(w.workspaceType==='audio'){
        $('transcriptText').value=snapshot.transcript||'';Object.entries(snapshot.settings||{}).forEach(([k,v])=>{if($(k))$(k).value=v;});
      } else if(w.workspaceType==='concept'){
        state.concept={...state.concept,...cloneData(snapshot.concept),existingFiles:state.concept.existingFiles||[],pendingImages:state.concept.pendingImages||[],pendingFiles:state.concept.pendingFiles||[],pendingExpressionAudio:state.concept.pendingExpressionAudio||{}};$('resourceName').value=snapshot.name||'';$('resourceGeneralNotes').value=snapshot.notes||'';$('resourceLinks').value=snapshot.links||'';renderConceptExpressions(state.concept.expressions||[]);renderConceptExistingFiles();
      }
      queueWorkspaceSave();
    } finally {state.historyBusy=false;updateHistoryButtons();}
  }
  async function undoWorkspace() {
    const w=state.workspace;if(!w?.undoStack?.length)return;
    clearTimeout(state.saveTimer);const op=w.undoStack.pop();
    await applyWorkspaceSnapshot(op.before);w.redoStack.push(op);updateHistoryButtons();await saveActiveWorkspace(false);toast(`Deshecho: ${op.label}.`);
  }
  async function redoWorkspace() {
    const w=state.workspace;if(!w?.redoStack?.length)return;
    clearTimeout(state.saveTimer);const op=w.redoStack.pop();
    await applyWorkspaceSnapshot(op.after);w.undoStack.push(op);updateHistoryButtons();await saveActiveWorkspace(false);toast(`Rehecho: ${op.label}.`);
  }
  async function renderWorkspaceLibrary(showInfo=true) {
    const root=$('workspaceLibrary');if(!root||libraryLoading)return;
    libraryLoading=true;
    try {
      const records=window.TaniukStorage?await TaniukStorage.listWorkspaces():[];
      const activeId=state.workspace?.id;
      const search=normal($('workspaceSearch')?.value||''),kind=$('workspaceTypeFilter')?.value||'';
      const families=new Map();
      records.forEach(record=>{
        const familyId=record.versionGroupId||record.id;
        if(!families.has(familyId))families.set(familyId,[]);
        families.get(familyId).push(record);
      });
      const groups=[...families.entries()].map(([familyId,items])=>{
        const primary=items.find(item=>item.id===familyId&&!item.isBackup)
          ||items.find(item=>!item.isBackup)
          ||items.slice().sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))[0];
        const versions=items.filter(item=>item.isBackup).sort((a,b)=>
          String(b.versionAt||b.updatedAt||'').localeCompare(String(a.versionAt||a.updatedAt||'')));
        return {familyId,primary,versions,items};
      }).filter(group=>{
        const r=group.primary,type=workspaceLabels[r.workspaceType]||r.workspaceType||'Proyecto';
        return (!kind||r.workspaceType===kind)
          &&(!search||normal(`${r.name||''} ${type} ${group.versions.map(v=>`versión ${v.versionNumber||''}`).join(' ')}`).includes(search));
      }).sort((a,b)=>String(b.primary.updatedAt||'').localeCompare(String(a.primary.updatedAt||'')));

      root.innerHTML=groups.length?groups.map(group=>{
        const r=group.primary,versions=group.versions;
        const type=workspaceLabels[r.workspaceType]||r.workspaceType||'Proyecto';
        const when=r.updatedAt?new Date(r.updatedAt).toLocaleString('es-MX'):'Sin fecha';
        const active=r.id===activeId;
        const versionRows=versions.length?versions.map(v=>{
          const at=v.versionAt||v.updatedAt||v.createdAt;
          const label=at?new Date(at).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'}):`Versión ${v.versionNumber||'guardada'}`;
          return `<div class="workspace-version-row">
            <button class="workspace-version-open" type="button" data-open-workspace="${escapeHtml(v.id)}" title="Abrir esta versión">
              <span>Versión ${Number(v.versionNumber)||'—'}</span><time>${escapeHtml(label)}</time>
            </button>
            <button class="icon-button workspace-version-export" type="button" data-export-workspace="${escapeHtml(v.id)}" title="Descargar esta versión">↓</button>
            <button class="icon-button workspace-version-delete" type="button" data-delete-workspace-version="${escapeHtml(v.id)}" title="Eliminar esta versión">×</button>
          </div>`;
        }).join(''):'<p class="small-muted workspace-no-versions">Todavía no hay respaldos de este proyecto. Usa «Crear respaldo» para guardar una versión.</p>';
        return `<article class="workspace-card ${active?'is-active':''}">
          <div class="workspace-card-main">
            <div class="workspace-card-heading">
              <span class="status-pill ${active?'ok':''}">${active?'Sesión activa':escapeHtml(type)}</span>
              <div class="workspace-title-row">
                <button class="workspace-name-link" type="button" data-open-workspace="${escapeHtml(r.id)}">${escapeHtml(r.name||'Proyecto sin nombre')}</button>
                <button class="workspace-rename-button" type="button" data-rename-workspace="${escapeHtml(r.id)}" title="Cambiar nombre" aria-label="Cambiar nombre">✎</button>
                <button class="workspace-versions-toggle" type="button" data-toggle-workspace-versions="${escapeHtml(group.familyId)}" aria-expanded="false" aria-label="Mostrar versiones guardadas" title="Mostrar versiones guardadas">
                  <span aria-hidden="true">▾</span><span class="workspace-version-count">${versions.length}</span>
                </button>
              </div>
              <p class="small-muted">${escapeHtml(type)} · Modificado ${escapeHtml(when)}</p>
            </div>
          </div>
          <div class="workspace-card-actions">
            <button class="button secondary" type="button" data-create-workspace-version="${escapeHtml(r.id)}">Crear respaldo</button>
            <button class="button secondary" type="button" data-export-workspace="${escapeHtml(r.id)}">Descargar TLAB</button>
            <button class="button ghost" type="button" data-delete-workspace="${escapeHtml(group.familyId)}">Eliminar proyecto</button>
          </div>
          <div class="workspace-versions" data-workspace-version-list="${escapeHtml(group.familyId)}" hidden>${versionRows}</div>
        </article>`;
      }).join(''):(records.length?'<div class="empty-state">No hay proyectos que coincidan con el filtro.</div>':'<div class="empty-state"><strong>Aún no hay proyectos guardados.</strong><p>Al importar una plantilla, un archivo de Vírgula o crear un proyecto independiente, aparecerá aquí.</p></div>');

      root.querySelectorAll('[data-open-workspace]').forEach(btn=>btn.onclick=()=>openWorkspace(btn.dataset.openWorkspace));
      root.querySelectorAll('[data-rename-workspace]').forEach(btn=>btn.onclick=()=>renameWorkspaceGroup(btn.dataset.renameWorkspace));
      root.querySelectorAll('[data-toggle-workspace-versions]').forEach(btn=>btn.onclick=()=>{
        const list=[...root.querySelectorAll('[data-workspace-version-list]')].find(el=>el.dataset.workspaceVersionList===btn.dataset.toggleWorkspaceVersions);
        if(!list)return;
        list.hidden=!list.hidden;
        btn.setAttribute('aria-expanded',String(!list.hidden));
        btn.classList.toggle('is-expanded',!list.hidden);
      });
      root.querySelectorAll('[data-create-workspace-version]').forEach(btn=>btn.onclick=()=>createWorkspaceVersion(btn.dataset.createWorkspaceVersion));
      root.querySelectorAll('[data-export-workspace]').forEach(btn=>btn.onclick=()=>exportWorkspaceBackup(btn.dataset.exportWorkspace));
      root.querySelectorAll('[data-delete-workspace-version]').forEach(btn=>btn.onclick=async()=>{
        const id=btn.dataset.deleteWorkspaceVersion;
        if(!confirm('¿Eliminar únicamente esta versión guardada? El proyecto principal y las demás versiones se conservarán.'))return;
        await removeWorkspaceRecords([id]);
        await renderWorkspaceLibrary(false);
      });
      root.querySelectorAll('[data-delete-workspace]').forEach(btn=>btn.onclick=async()=>{
        const familyId=btn.dataset.deleteWorkspace;
        const groupRecords=records.filter(item=>(item.versionGroupId||item.id)===familyId);
        if(!confirm(`¿Eliminar «${groupRecords.find(item=>item.id===familyId)?.name||'este proyecto'}» y sus ${Math.max(0,groupRecords.length-1)} respaldo(s)? Esta acción no se puede deshacer.`))return;
        if(state.workspace?.id===familyId){
          clearTimeout(state.saveTimer);state.saveTimer=null;state.workspace=null;
          if(state.catalog){state.catalog=null;catalogRoot.hidden=true;}
          if(state.project){state.project=null;projectEditor.innerHTML='';projectEditor.hidden=true;}
          if(state.virgula)state.virgula=null;
          if(state.tracks)state.tracks=null;
          if(state.audio)state.audio={};
          if(state.concept)state.concept=null;
          setWorkspaceStatus('Sin proyecto activo');updateHistoryButtons();
        }
        await removeWorkspaceRecords(groupRecords.map(item=>item.id));
        await renderWorkspaceLibrary(false);
      });
      if(showInfo){
        const est=await TaniukStorage.estimate(),persisted=await TaniukStorage.persistent();
        $('workspaceStorageInfo').textContent=est?.quota
          ?`Almacenamiento del navegador: ${(est.usage||0)/1048576<1?'<1':((est.usage||0)/1048576).toFixed(1)} MB usados de ${(est.quota/1048576).toFixed(0)} MB aproximados. ${persisted?'El navegador concedió almacenamiento persistente.':'El almacenamiento persistente depende del navegador y puede no estar disponible.'}`
          :'Los proyectos y sus versiones se guardan localmente con IndexedDB. Exporta respaldos TLAB para trasladarlos a otro dispositivo.';
      }
    } catch(e){root.innerHTML=`<div class="message warning">No se pudo consultar el almacenamiento: ${escapeHtml(e.message)}</div>`;}
    finally{libraryLoading=false;}
  }
  async function openWorkspace(id) {
    try {
      await saveBeforeSwitch();clearTimeout(state.saveTimer);state.saveTimer=null;
      const record=await TaniukStorage.get(id);if(!record||record.kind!=='workspace')throw new Error('No se encontró ese proyecto guardado.');
      const versionGroupId=record.versionGroupId||record.id;
      const parentRecord=record.isBackup?await TaniukStorage.get(versionGroupId):record;
      const activeRecord=parentRecord&&parentRecord.kind==='workspace'?parentRecord:record;
      const sharedAssetIds=[...new Set([...(activeRecord.assetIds||[]),...(record.assetIds||[])])];
      // Al abrir una versión se restaura su contenido sobre la sesión principal.
      // El respaldo original permanece intacto en la lista de versiones.
      state.workspace={id:activeRecord.id,versionGroupId,workspaceType:record.workspaceType,name:activeRecord.name||record.name,
        createdAt:activeRecord.createdAt||record.createdAt,updatedAt:record.updatedAt||activeRecord.updatedAt,
        assetIds:sharedAssetIds,undoStack:record.undoStack||[],redoStack:record.redoStack||[]};
      const d=record.data;
      if(record.workspaceType==='catalog'){await rebuildCatalogFromSession(d);if(!state.catalog.sourceAssetId){state.catalog.sourceAssetId=await storeWorkspaceAsset(state.catalog.sourceBlob,state.catalog.fileName,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');await saveActiveWorkspace(false);}if(state.catalog.info)renderCatalog();else renderCatalogSetup(state.catalog,'La sesión se recuperó; confirma la hoja y la fila de encabezados.');setView('catalog');}
      else if(record.workspaceType==='virgula'){state.virgula=cloneData(d);renderVirgula();setView('virgula');}
      else if(record.workspaceType==='tracks'){
        const sourceAsset=d.sourceAssetId?await readWorkspaceAsset(d.sourceAssetId):null;const sourceBytes=sourceAsset?await sourceAsset.blob.arrayBuffer():d.sourceBytes;if(!sourceBytes)throw new Error('Falta el ZIP original de esta sesión.');const zip=await JSZip.loadAsync(sourceBytes);state.tracks={...d,zip,sourceBytes,dirty:false,objectUrls:[]};if(!state.tracks.sourceAssetId){state.tracks.sourceAssetId=await storeWorkspaceAsset(new Blob([sourceBytes],{type:'application/zip'}),d.fileName||'virgula.zip','application/zip');await saveActiveWorkspace(false);}renderTracks();setView('tracks');
      } else if(record.workspaceType==='project'){state.project=normalizeProject(d);renderProject();setView('projects');}
      else if(record.workspaceType==='audio'){
        const audioAsset=d.sourceAssetId?await readWorkspaceAsset(d.sourceAssetId):null;const audioFile=audioAsset?blobFile(audioAsset.blob,d.fileName||audioAsset.name,audioAsset.type):d.file;if(!audioFile)throw new Error('El audio original no está disponible en esta sesión.');
        $('dictationLang').value=d.dictationLang||'es-MX';$('transcriptText').value=d.transcript||'';
        Object.entries(d.settings||{}).forEach(([k,v])=>{if($(k)&&v!=null)$(k).value=v;});
        await loadAudioFile(audioFile,false);state.audio.sourceAssetId=d.sourceAssetId||null;state.audio.processedAssetId=d.processedAssetId||null;if(!state.audio.sourceAssetId){state.audio.sourceAssetId=await storeWorkspaceAsset(audioFile,audioFile.name,audioFile.type);await saveActiveWorkspace(false);}setView('audio');$('transcriptText').value=d.transcript||'';
        if(d.processedAssetId||d.processed){const processedAsset=d.processedAssetId?await readWorkspaceAsset(d.processedAssetId):null;const processed=processedAsset?.blob||d.processed;if(processed){state.audio.processed=processed;if(!state.audio.processedAssetId){state.audio.processedAssetId=await storeWorkspaceAsset(processed,`${slug(audioFile.name)}-procesado.wav`,'audio/wav');await saveActiveWorkspace(false);}state.audio.processedUrl=URL.createObjectURL(processed);$('audioProcessed').src=state.audio.processedUrl;$('audioProcessedLabel').textContent=`Versión procesada recuperada · ${(processed.size/1048576).toFixed(2)} MB`;$('shareProcessed').disabled=false;}}
      } else if(record.workspaceType==='concept'){
        state.concept=cloneData(d);$('resourceName').value=d.name||'';$('resourceGeneralNotes').value=d.notes||'';$('resourceLinks').value=(d.links||[]).join('\n');
        renderConceptExpressions(d.expressions||[]);renderConceptExistingFiles();setView('resources');
      } else throw new Error('Esta sesión pertenece a una versión o módulo que no se puede abrir.');
      updateHistoryButtons();setWorkspaceStatus('Proyecto recuperado','saved');toast('Proyecto recuperado. Los demás proyectos permanecen guardados.');
    } catch(e){toast(`No se pudo abrir el proyecto: ${e.message}`,'error');}
  }
  $('saveWorkspaceBtn').onclick=()=>saveActiveWorkspace(true);
  $('saveWorkspaceVersionBtn').onclick=()=>createWorkspaceVersion();
  $('renameWorkspaceBtn').onclick=()=>renameWorkspaceGroup();
  $('undoWorkspaceBtn').onclick=()=>undoWorkspace();$('redoWorkspaceBtn').onclick=()=>redoWorkspace();
  $('workspaceBackupFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(file)await importWorkspaceBackup(file);e.target.value='';});
  $('workspaceSearch').addEventListener('input',()=>renderWorkspaceLibrary(false));
  $('workspaceTypeFilter').addEventListener('change',()=>renderWorkspaceLibrary(false));
  document.addEventListener('keydown',e=>{
    const target=e.target;const editing=target&&(/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)||target.isContentEditable);
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!editing){e.preventDefault();e.shiftKey?redoWorkspace():undoWorkspace();}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'&&!editing){e.preventDefault();redoWorkspace();}
  });
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&state.workspace){clearTimeout(state.saveTimer);saveActiveWorkspace(false);}});
  window.addEventListener('pagehide',()=>{if(state.workspace){clearTimeout(state.saveTimer);saveActiveWorkspace(false);}});

  // Navegación
  document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{if(btn.dataset.view==='sessions')renderWorkspaceLibrary();setView(btn.dataset.view);}));
  document.querySelectorAll('[data-go]').forEach(btn=>btn.addEventListener('click',async()=>{
    const destination=btn.dataset.go;
    if(destination==='projects'){
      try{
        await saveBeforeSwitch();
        clearTimeout(state.saveTimer);
        state.saveTimer=null;
        // El proyecto anterior ya quedó guardado en la biblioteca local.
        // Se desacopla la sesión activa para que «Crear un proyecto propio»
        // siempre muestre el formulario vacío, nunca el último proyecto pendiente.
        state.workspace=null;
        state.project=null;
        if(projectEditor){projectEditor.innerHTML='';projectEditor.hidden=true;}
        $('projectSource').value='';
        $('projectName').value='';
        $('sourceLanguage').value='';
        $('targetLanguage').value='';
      }catch(error){
        toast(error.message,'error');
        return;
      }
    }
    setView(destination);
  }));

  // ───────────────────────────── CATÁLOGO TANIUK ─────────────────────────────
  // El importador no parte de tres plantillas fijas: interpreta cada libro recibido.
  const catalogRoot=$('catalogWorkspace');
  const ID_HEADER_RE=/^(?:ID|ID_PALABRA|UUID|CLAVE_ID|IDENTIFICADOR)(?:_|$)|(?:^|_)ID$/i;
  const CONTEXT_HEADER_RE=/(^|_)(CONCEPTO_BASE|CONCEPTO|PALABRA_BASE|PALABRA_ORIGINAL|TEXTO_ORIGINAL|TEXTO_ORIGEN|ORIGINAL|FUENTE|ID_PALABRA|CATEGORIA_NOMBRE)(_|$)/i;
  const LANG_FIELD_PREFIXES=new Set(['TRADUCCION','AUDIO','NOTA','DESCRIPCION','TRAD_CAT','EJEMPLO','PRONUNCIACION','GLOSA','VARIANTE','OBSERVACION','TRANSCRIPCION','SIGNIFICADO']);
  const LANGUAGE_NAMES={WIX:'Wixárika',SPA:'Español',NA:'Náayeri',OD:'O’dam',MEX:'Mexicanero'};
  const humanHeader = h => String(h||'').replaceAll('_',' ').toLocaleLowerCase('es-MX').replace(/\s+/g,' ').trim();
  const isIdHeader = h => ID_HEADER_RE.test(String(h||''));
  const isTechnicalHeader = h => isIdHeader(h) || String(h||'').trim().toUpperCase()==='IMG_STATUS';
  const isCatalogEditable = (info,h) => !isTechnicalHeader(h) && String(h||'').trim().toUpperCase()!=='CATEGORIA_NOMBRE' && !(info?.hasIds && String(h||'').trim().toUpperCase()==='CATEGORIA');
  const labelLanguage = code => LANGUAGE_NAMES[String(code||'').toUpperCase()] || code;
  const FIELD_LABELS={TRADUCCION:'Traducción',AUDIO:'Audio',NOTA:'Nota',DESCRIPCION:'Descripción',TRAD_CAT:'Traducción de categoría',EJEMPLO:'Ejemplo',PRONUNCIACION:'Pronunciación',GLOSA:'Glosa',VARIANTE:'Variante',OBSERVACION:'Observación',TRANSCRIPCION:'Transcripción',SIGNIFICADO:'Significado'};
  function catalogColumnLabel(header){
    const raw=String(header||'').trim(),upper=raw.toUpperCase(),lang=parseLanguageHeader(raw);
    if(lang)return `${FIELD_LABELS[lang.field]||humanHeader(lang.field)} · ${labelLanguage(lang.code)} (${lang.code})`;
    const known={ID_PALABRA:'Identificador de palabra',CONCEPTO_BASE:'Concepto de referencia',CATEGORIA:'Categoría',CATEGORIA_NOMBRE:'Nombre de categoría',IMG_STATUS:'Estado de imagen'};
    return known[upper]||humanHeader(raw).replace(/\b\p{L}/gu,ch=>ch.toLocaleUpperCase('es-MX'));
  }
  function helpHint(label,description){
    return `<details class="help-tip"><summary aria-label="Ayuda: ${escapeHtml(label)}">?</summary><div><strong>${escapeHtml(label)}</strong><br>${escapeHtml(description)}</div></details>`;
  }
  // Permite prefijos compuestos (p. ej. TRAD_CAT_WIX) y códigos de lengua variables.
  function parseLanguageHeader(header) {
    const match=String(header||'').trim().toUpperCase().match(/^(.+)_([A-Z][A-Z0-9]{1,7})$/);
    return match && LANG_FIELD_PREFIXES.has(match[1]) ? {field:match[1],code:match[2]} : null;
  }
  function rowEntries(values) {
    return Object.entries(values||{}).map(([letter,value])=>({letter,col:XlsxLite.colIndex(letter),value})).filter(x=>x.col>0).sort((a,b)=>a.col-b.col);
  }
  function scoreHeaderRow(row) {
    const cells=rowEntries(row.values).filter(x=>String(x.value??'').trim()!=='');
    if(cells.length<2)return -Infinity;
    const labels=cells.map(x=>String(x.value).trim().toUpperCase());
    let score=cells.length*2;
    if(labels.includes('ID_PALABRA'))score+=32;
    if(labels.includes('CONCEPTO_BASE'))score+=24;
    if(labels.some(x=>/^TRADUCCION_[A-Z0-9]+$/.test(x)))score+=18;
    if(labels.some(x=>/^AUDIO_[A-Z0-9]+$/.test(x)))score+=6;
    if(labels.some(x=>/^DESCRIPCION_[A-Z0-9]+$/.test(x)))score+=6;
    if(labels.some(x=>/^(PALABRA|CONCEPTO|TRADUCCION|IDIOMA|LENGUA)/.test(x)))score+=4;
    score-=Math.max(0,row.number-1)*0.15;
    return score;
  }
  function findHeaderRow(book,sheetName) {
    const rows=book.getRows(sheetName);
    const candidates=rows.filter(r=>r.number<=40).map(r=>({row:r,score:scoreHeaderRow(r)})).filter(x=>Number.isFinite(x.score));
    candidates.sort((a,b)=>b.score-a.score||a.row.number-b.row.number);
    if(!candidates.length)throw new Error(`No pude reconocer una fila de encabezados en la hoja “${sheetName}”. Revisa que el archivo sea una plantilla de colaboración válida.`);
    return candidates[0].row.number;
  }
  function findDataSheet(book) {
    const names=book.sheetNames();
    const preferred=names.find(name=>normal(name)==='datos_a_importar');
    if(preferred)return preferred;
    const auxiliary=new Set(['META','INSTRUCCIONES','INSTRUCTIONS','LEEME','README']);
    const candidates=names.filter(name=>!auxiliary.has(String(name).toUpperCase())).map(name=>{
      try { const r=findHeaderRow(book,name); const row=book.getRows(name).find(x=>x.number===r); return {name,score:scoreHeaderRow(row)}; }
      catch(_) { return {name,score:-Infinity}; }
    }).filter(x=>Number.isFinite(x.score)).sort((a,b)=>b.score-a.score);
    if(!candidates.length)throw new Error('El libro no contiene una hoja con encabezados de datos reconocibles.');
    return candidates[0].name;
  }
  function readTemplateInfo(book,sheetName,headerRowNo) {
    const selectedSheet=sheetName||findDataSheet(book);
    const rows=book.getRows(selectedSheet);
    const actualHeaderRow=Number(headerRowNo)||findHeaderRow(book,selectedSheet);
    const headerRow=rows.find(x=>x.number===actualHeaderRow);
    if(!headerRow)throw new Error(`No existe la fila de encabezados ${actualHeaderRow} en “${selectedSheet}”.`);
    const columns=rowEntries(headerRow.values).filter(x=>String(x.value??'').trim()!=='').map(x=>({col:x.col,letter:x.letter,header:String(x.value).trim()}));
    if(columns.length<2)throw new Error('La fila seleccionada tiene menos de dos encabezados. Elige la fila correcta.');
    const duplicateCounts=new Map();
    columns.forEach(c=>{const k=c.header;duplicateCounts.set(k,(duplicateCounts.get(k)||0)+1);c.duplicateIndex=duplicateCounts.get(k);c.label=duplicateCounts.get(k)>1?`${c.header} (${c.duplicateIndex})`:c.header;});
    const dataRows=rows.filter(r=>r.number>actualHeaderRow && columns.some(c=>String(r.values[c.letter]??'').trim()!==''));
    const ids=columns.filter(c=>isIdHeader(c.header));
    const context=columns.filter(c=>CONTEXT_HEADER_RE.test(c.header));
    const languageGroups={};
    columns.forEach(c=>{
      const m=parseLanguageHeader(c.header);
      if(m)(languageGroups[m.code] ||= []).push(c.col);
    });
    const languageCodes=Object.keys(languageGroups);
    const languageSpecific=columns.filter(c=>{
      return !!parseLanguageHeader(c.header);
    });
    let defaultEditable=languageSpecific.length?languageSpecific:columns.filter(c=>!isIdHeader(c.header)&&!context.includes(c));
    if(!defaultEditable.length)defaultEditable=columns.filter(c=>!isIdHeader(c.header));
    const hasIds=dataRows.some(r=>ids.some(c=>String(r.values[c.letter]??'').trim()!==''));
    return {sheetName:selectedSheet,headerRowNo:actualHeaderRow,columns,rows:dataRows,ids,context,languageGroups,languageCodes,defaultEditable,hasIds,headerScore:scoreHeaderRow(headerRow)};
  }
  async function openCatalogFile(file) {
    try {
      if(!/\.xlsx$/i.test(file.name))throw new Error('Selecciona un libro .xlsx. Los archivos .xls antiguos no se admiten en este prototipo.');
      if(file.size>80*1024*1024)throw new Error('El libro supera el límite inicial de 80 MB. Trabaja con una copia más pequeña.');
      toast('Inspeccionando el libro y sus hojas…');
      const book=await XlsxLite.fromFile(file);
      let sheetName='',info=null,error='';
      try { sheetName=findDataSheet(book);info=readTemplateInfo(book,sheetName); }
      catch(e) { error=e.message||'No se pudo identificar automáticamente la hoja de datos.';sheetName=book.sheetNames().find(n=>!['META','INSTRUCCIONES','INSTRUCTIONS','LEEME','README'].includes(String(n).toUpperCase()))||book.sheetNames()[0]; }
      await saveBeforeSwitch();
      const initialColumns=info?info.defaultEditable.map(c=>c.col):[];
      state.catalog={book,fileName:file.name,sourceBlob:file.slice(0,file.size,file.type),info,selectedSheet:sheetName,
        selectedColumns:new Set(initialColumns),columnOrder:[...initialColumns],draftColumnOrder:[...initialColumns],rowStatuses:{},selectedRows:new Set(),statusFilter:'all',visibleLimit:20,
        search:'',page:0,changed:new Map(),edits:new Map(),newRows:[],added:0};
      await createWorkspace('catalog',`Taniuk · ${file.name}`,false);
      state.catalog.sourceAssetId=await storeWorkspaceAsset(state.catalog.sourceBlob,file.name,file.type||'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      await saveActiveWorkspace(false);
      setView('catalog');
      if(info){renderCatalog();toast(`Plantilla importada: ${info.rows.length.toLocaleString('es-MX')} registros y ${info.columns.length} campos detectados.`);}
      else {renderCatalogSetup(state.catalog,error);toast('El libro se abrió. Indica la hoja y la fila de encabezados para continuar.','warning');}
    } catch(e) { toast(e.message||'No se pudo abrir la plantilla.','error'); }
  }
  function renderCatalogSetup(c,error='') {
    catalogRoot.hidden=false;
    const firstHeader=(()=>{try{return findHeaderRow(c.book,c.selectedSheet);}catch(_){return 1;}})();
    catalogRoot.innerHTML=`<div class="workspace-top"><div><span class="status-pill warn">Revisión manual necesaria</span><h2>Configurar plantilla recibida</h2><p class="small-muted">${escapeHtml(c.fileName)} · ${c.book.sheetNames().length} hoja(s)</p></div></div>
      <p class="note">${escapeHtml(error||'No se pudo identificar automáticamente la hoja de datos.')} Elige la hoja que contiene los registros y la fila donde están los encabezados. No se modificará el libro original durante esta inspección.</p>
      <div class="form-grid template-config"><label>Hoja de datos<select id="catalogSetupSheet">${c.book.sheetNames().map(n=>`<option value="${escapeHtml(n)}" ${n===c.selectedSheet?'selected':''}>${escapeHtml(n)}</option>`).join('')}</select></label><label>Fila de encabezados<input id="catalogSetupHeaderRow" type="number" min="1" max="1000" value="${firstHeader}"></label></div>
      <div class="toolbar"><button class="button primary" id="catalogSetupInspect">Interpretar esta hoja</button><button class="button ghost" id="catalogSetupCancel">Cancelar</button></div>`;
    $('catalogSetupSheet').onchange=e=>{c.selectedSheet=e.target.value;try{$('catalogSetupHeaderRow').value=findHeaderRow(c.book,c.selectedSheet);}catch(_){$('catalogSetupHeaderRow').value=1;}};
    $('catalogSetupInspect').onclick=()=>{try{const sheet=$('catalogSetupSheet').value;const header=Number($('catalogSetupHeaderRow').value);const info=readTemplateInfo(c.book,sheet,header);c.info=info;c.selectedSheet=sheet;c.selectedColumns=new Set(info.defaultEditable.map(col=>col.col));c.search='';c.page=0;queueWorkspaceSave();renderCatalog();toast(`Estructura reconocida: ${info.columns.length} campos y ${info.rows.length} registros.`);}catch(e){toast(e.message,'error');}};
    $('catalogSetupCancel').onclick=()=>{state.catalog=null;catalogRoot.hidden=true;setView('home');};
  }
  $('catalogFile').addEventListener('change',e=>{const file=e.target.files?.[0];if(file)openCatalogFile(file);e.target.value='';});
  function driveSource(value){
    try{
      const url=new URL(value);if(url.protocol!=='https:')return null;
      const host=url.hostname.toLowerCase();
      if(host==='docs.google.com'){
        const id=url.pathname.match(/^\/spreadsheets\/d\/([\w-]+)/)?.[1];
        return id?{id,kind:'spreadsheet'}:null;
      }
      if(host==='drive.google.com'){
        const id=url.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1]||url.searchParams.get('id')||'';
        return id?{id,kind:'file'}:null;
      }
      return null;
    }catch(_){return null;}
  }
  $('catalogDriveImport').onclick=async()=>{
    const value=$('catalogDriveUrl').value.trim(),source=driveSource(value);if(!source){toast('Pega un enlace HTTPS de un archivo en Drive o de una hoja de Google Sheets.','warning');return;}
    const btn=$('catalogDriveImport');btn.disabled=true;btn.textContent='Intentando leer…';
    try{
      const endpoint=source.kind==='spreadsheet'?`https://docs.google.com/spreadsheets/d/${encodeURIComponent(source.id)}/export?format=xlsx`:`https://drive.google.com/uc?export=download&id=${encodeURIComponent(source.id)}`;
      const response=await fetch(endpoint,{method:'GET',credentials:'omit',redirect:'follow'});
      if(!response.ok)throw new Error(`Drive respondió ${response.status}.`);
      const blob=await response.blob();const head=new Uint8Array(await blob.slice(0,4).arrayBuffer());
      if(!(head[0]===0x50&&head[1]===0x4b))throw new Error('Drive no entregó un XLSX descargable. Revisa los permisos, el tipo de archivo o descarga el archivo manualmente.');
      await openCatalogFile(new File([blob],`colaboracion-${source.id}.xlsx`,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    }catch(e){toast(`No se pudo leer el enlace directamente (${e.message}). Descarga el archivo de Drive y después impórtalo desde tu dispositivo. El enlace no se modifica ni se comparte.`,'warning');}
    finally{btn.disabled=false;btn.textContent='Leer enlace';}
  };
  function refreshCatalogRows(c) {
    const info=c.info;
    info.rows=c.book.getRows(info.sheetName).filter(r=>r.number>info.headerRowNo && info.columns.some(col=>String(r.values[col.letter]??'').trim()!==''));
    const idCols=info.ids;
    info.hasIds=info.rows.some(r=>idCols.some(col=>String(r.values[col.letter]??'').trim()!==''));
  }
  function renderCatalogNewRecord(c) {
    const fields=c.info.columns.filter(col=>isCatalogEditable(c.info,col.header));
    const groups=new Map();
    fields.forEach(col=>{
      const m=parseLanguageHeader(col.header);
      const group=m?labelLanguage(m.code)+' · '+m.code:'Campos generales';
      if(!groups.has(group))groups.set(group,[]);groups.get(group).push(col);
    });
    return `<details class="new-record" open><summary>Agregar un registro nuevo</summary><p class="small-muted">Los campos se generan a partir de los encabezados de esta plantilla. <strong>Los identificadores y el estado de imagen se administran fuera de esta captura.</strong> En «Categoría» escribe el nombre existente o una nueva categoría; el catálogo resolverá su identificador al importar. El ID de la palabra permanecerá vacío para que Taniuk lo asigne.</p>
      ${[...groups.entries()].map(([group,cols],i)=>`<section class="subsection"><h3>${escapeHtml(group)}</h3><div class="form-grid">${cols.map(col=>`<label>${escapeHtml(catalogColumnLabel(col.header))}${/NOTA|DESCRIPCION|OBSERVACION|CONTEXTO|EJEMPLO/i.test(col.header)?`<textarea rows="2" data-new-col="${col.col}" placeholder="${escapeHtml(col.header)}"></textarea>`:`<input type="text" data-new-col="${col.col}" placeholder="${escapeHtml(col.header)}">`}</label>`).join('')}</div></section>`).join('')}
      <div class="toolbar"><button class="button primary" id="addCatalogRecord">Agregar registro</button><span class="small-muted">Se añadirá una fila al final de la hoja “${escapeHtml(c.info.sheetName)}”.</span></div></details>`;
  }
  function infoRowsForCurrentDisplay(c){
    const q=normal(c.search),statusFilter=c.statusFilter||'all';
    const filtered=c.info.rows.filter(r=>{
      if(statusFilter!=='all'&&catalogStatus(c,r.number)!==statusFilter)return false;
      return !q||c.info.columns.some(col=>normal(r.values[col.letter]).includes(q));
    });
    return filtered.slice(0,Math.max(20,c.visibleLimit||20));
  }
  function catalogStatus(c,rowNo){return c.rowStatuses?.[String(rowNo)]==='reviewed'?'reviewed':'pending';}
  function renderCatalogEditor(c) {
    const info=c.info;
    const selected=c.selectedColumns||new Set();
    const fields=info.columns.filter(col=>isCatalogEditable(info,col.header));
    const order=(c.columnOrder||[...selected]).filter(col=>selected.has(col));
    selected.forEach(col=>{if(!order.includes(col))order.push(col);});
    c.columnOrder=order;
    const draft=(c.draftColumnOrder||order).filter(col=>selected.has(col));
    selected.forEach(col=>{if(!draft.includes(col))draft.push(col);});
    c.draftColumnOrder=draft;
    const optionOrder=[...draft,...fields.filter(col=>!draft.includes(col.col)).map(col=>col.col)];
    const optionCols=optionOrder.map(n=>fields.find(col=>col.col===n)).filter(Boolean);
    const context=info.columns.filter(col=>!isTechnicalHeader(col.header)&&!selected.has(col.col)&&
      (info.context.includes(col)||String(col.header).toUpperCase()==='IMG_STATUS'||(info.hasIds&&String(col.header).toUpperCase()==='CATEGORIA_NOMBRE')||(!info.hasIds&&String(col.header).toUpperCase()==='CATEGORIA')));
    const refs=context.filter((col,i,a)=>a.findIndex(x=>x.col===col.col)===i);
    const q=normal(c.search);
    const statusFilter=c.statusFilter||'all';
    const filtered=info.rows.filter(r=>{
      if(statusFilter!=='all'&&catalogStatus(c,r.number)!==statusFilter)return false;
      return !q||info.columns.some(col=>normal(r.values[col.letter]).includes(q));
    });
    const pageSize=20,limit=Math.max(pageSize,c.visibleLimit||pageSize);
    const visible=filtered.slice(0,limit);
    const more=filtered.length>visible.length;
    if(!(c.selectedRows instanceof Set))c.selectedRows=new Set();
    const selectedRows=c.selectedRows;
    const selectedCount=selectedRows.size;
    const allVisibleSelected=visible.length>0&&visible.every(r=>selectedRows.has(r.number));
    const categoryNameMissing=info.hasIds&&!info.columns.some(col=>String(col.header).toUpperCase()==='CATEGORIA_NOMBRE');
    const tableHeader=`<th class="select-cell"><input id="catalogSelectVisible" type="checkbox" aria-label="Seleccionar todos los registros cargados" ${allVisibleSelected?'checked':''}></th><th>Revisión</th>${refs.map(col=>`<th>${escapeHtml(catalogColumnLabel(col.header))}</th>`).join('')}${order.map(n=>fields.find(col=>col.col===n)).filter(Boolean).map(col=>`<th>${escapeHtml(catalogColumnLabel(col.header))}</th>`).join('')}`;
    return `<div class="column-picker">
      <div class="picker-head"><strong>Campos de trabajo</strong><span class="small-muted">Marca los campos que necesitas. Al desmarcarlos, sus columnas desaparecen de esta vista; el archivo conserva todos los campos originales.</span>${helpHint('Campos de trabajo','Puedes mostrar u ocultar campos para concentrarte en una parte de la colaboración. Esto solo cambia la vista: no elimina columnas ni datos del archivo que recibiste.')}</div>
      <div class="column-options">${optionCols.map(col=>{const isSelected=selected.has(col.col),pos=draft.indexOf(col.col);return `<div class="column-option ${isSelected?'is-reorderable':''}" ${isSelected?`data-col-drop="${col.col}"`:''}><span class="drag-handle" ${isSelected?`draggable="true" data-col-drag="${col.col}"`:''} aria-hidden="true" title="Arrastra este asa para cambiar el orden">${isSelected?'⠿':''}</span><label><input type="checkbox" data-col-toggle="${col.col}" ${isSelected?'checked':''}><span>${escapeHtml(catalogColumnLabel(col.header))}</span></label>${parseLanguageHeader(col.header)?.field==='TRAD_CAT'?helpHint('Traducción de categoría','Es el nombre de la categoría expresado en esta lengua; no es una traducción adicional de la palabra.'):''}${isSelected?`<span class="column-reorder"><button type="button" class="mini-order" data-col-move="${col.col}" data-direction="up" aria-label="Mover ${escapeHtml(catalogColumnLabel(col.header))} hacia la izquierda" ${pos<=0?'disabled':''}>↑</button><button type="button" class="mini-order" data-col-move="${col.col}" data-direction="down" aria-label="Mover ${escapeHtml(catalogColumnLabel(col.header))} hacia la derecha" ${pos===draft.length-1?'disabled':''}>↓</button></span>`:''}</div>`;}).join('')}</div>
      <div class="toolbar column-order-actions"><span class="small-muted">Arrastra los campos seleccionados para cambiar su orden. También puedes usar las flechas.</span></div>
    </div>
    ${categoryNameMissing?`<div class="note warning-note"><strong>Falta el nombre de la categoría.</strong> Esta plantilla solo incluye el identificador interno de categoría. Para mostrar su nombre sin permitir cambios, el catálogo debe exportar también la columna auxiliar <code>CATEGORIA_NOMBRE</code>.${helpHint('¿Por qué no aparece?','El identificador permite que el catálogo mantenga la categoría correcta, pero no contiene por sí mismo el nombre que debe leer la persona colaboradora.')}</div>`:''}
    <div class="table-meta catalog-filters"><div><strong>${filtered.length.toLocaleString('es-MX')}</strong> registros coinciden · <span class="small-muted">${visible.length.toLocaleString('es-MX')} cargados · ${selected.size} campos visibles</span></div><label>Buscar en la plantilla<input id="catalogSearch" type="search" value="${escapeHtml(c.search)}" placeholder="Concepto, categoría o traducción"></label><label>Estado<select id="catalogStatusFilter"><option value="all" ${statusFilter==='all'?'selected':''}>Todos</option><option value="pending" ${statusFilter==='pending'?'selected':''}>Pendientes</option><option value="reviewed" ${statusFilter==='reviewed'?'selected':''}>Revisadas</option></select></label>${helpHint('Búsqueda y estado','La búsqueda revisa los valores de las columnas del archivo, incluidas las que no se muestran. El estado Pendiente o Revisada es una marca interna de Taniuk Lab y no se escribe en la plantilla.')}</div>
    <div class="catalog-bulkbar"><label class="bulk-select-label"><input id="catalogSelectLoaded" type="checkbox" ${allVisibleSelected?'checked':''}> Seleccionar registros cargados</label><span class="small-muted">${selectedCount} seleccionados</span><button class="button secondary" id="catalogMarkReviewed" ${selectedCount?'':'disabled'}>Marcar revisadas</button><button class="button ghost" id="catalogMarkPending" ${selectedCount?'':'disabled'}>Marcar pendientes</button>${helpHint('Revisión de registros','Selecciona una o varias filas y cambia su estado. Puedes filtrar las pendientes para trabajar únicamente con ellas. Estas marcas son privadas de este proyecto y no modifican el catálogo.')}</div>
    ${visible.length?`<div class="data-table-wrap"><table class="data-table dynamic-table"><thead><tr>${tableHeader}</tr></thead><tbody>${visible.map(r=>{const status=catalogStatus(c,r.number);return `<tr><td class="select-cell"><input type="checkbox" data-row-select="${r.number}" aria-label="Seleccionar registro ${r.number}" ${selectedRows.has(r.number)?'checked':''}></td><td><span class="review-state ${status}">${status==='reviewed'?'Revisada':'Pendiente'}</span></td>${refs.map(col=>{const raw=String(r.values[col.letter]??'');const header=String(col.header).toUpperCase();const display=header==='IMG_STATUS'?(raw==='✅'?'Imagen registrada':raw==='❌'?'Sin imagen':raw?'Estado de imagen':'Sin dato'):raw;return `<td>${escapeHtml(display)}</td>`;}).join('')}${[...selected].length?order.map(n=>fields.find(col=>col.col===n)).filter(Boolean).map(col=>`<td>${/NOTA|DESCRIPCION|OBSERVACION|CONTEXTO|EJEMPLO/i.test(col.header)?`<textarea rows="2" data-cat-cell="${r.number}" data-col="${col.col}">${escapeHtml(r.values[col.letter]??'')}</textarea>`:`<input type="text" data-cat-cell="${r.number}" data-col="${col.col}" value="${escapeHtml(r.values[col.letter]??'')}">`}</td>`).join(''):''}</tr>`;}).join('')||`<tr><td colspan="${refs.length+order.length+2}">No hay registros con esos criterios.</td></tr>`}</tbody></table></div>`:`<div class="empty-state">No hay registros con esos criterios. Cambia la búsqueda o el filtro de estado.</div>`}
    <div class="load-more-row">${more?`<button class="button secondary" id="catalogLoadMore">Cargar 20 registros más</button>`:''}<span class="small-muted">Mostrando ${visible.length} de ${filtered.length} registros coincidentes.</span></div>`;
  }
  function renderCatalog() {
    const c=state.catalog;if(!c)return;catalogRoot.hidden=false;
    const typeLabel=c.info.hasIds?'Colaboración con registros existentes':(c.info.rows.length?'Plantilla sin identificadores asignados':'Plantilla para incorporar registros');
    catalogRoot.innerHTML=`<div class="workspace-top"><div><span class="status-pill ok">Libro inspeccionado</span><h2>${escapeHtml(typeLabel)}</h2><p class="small-muted">${escapeHtml(c.fileName)} · ${c.book.sheetNames().length} hoja(s) · ${c.info.rows.length.toLocaleString('es-MX')} registros detectados</p></div><div class="workspace-actions"><button class="button secondary" id="catalogSaveNow">Guardar</button><button class="button secondary" id="catalogCreateVersion">Crear respaldo</button><button class="button secondary" id="catalogExport">Descargar XLSX</button><button class="button primary" id="catalogShare">Compartir archivo</button></div></div>
      <div class="form-grid template-config"><label>Hoja de trabajo<select id="catalogSheet">${c.book.sheetNames().map(n=>`<option value="${escapeHtml(n)}" ${n===c.selectedSheet?'selected':''}>${escapeHtml(n)}</option>`).join('')}</select></label><label>Fila de encabezados<input id="catalogHeaderRow" type="number" min="1" max="500" value="${c.info.headerRowNo}"></label><div class="note">Taniuk Lab reconoce la configuración del archivo recibido. Si la detección no coincide, puedes cambiar la hoja o la fila de encabezados.</div><button class="button secondary" id="catalogReinspect">Volver a interpretar</button></div>
      <div class="progress-row"><span class="tag">${c.info.columns.length} columnas</span><span class="tag">${c.info.languageCodes.map(labelLanguage).map(escapeHtml).join(' · ')||'Lenguas no identificadas automáticamente'}</span><span class="tag">${c.changed.size+c.added} modificaciones</span><span class="tag">Original conservado en memoria</span></div>
      ${c.info.hasIds?'':renderCatalogNewRecord(c)}${c.info.rows.length?renderCatalogEditor(c):'<div class="empty-state">Esta plantilla todavía no contiene registros. Puedes agregar registros con los campos detectados arriba.</div>'}
      <p class="note"><strong>Gestión de ID_PALABRA.</strong> Los identificadores que ya vienen asignados se conservan sin cambios. En las filas nuevas el campo queda vacío. Taniuk Lab no asigna IDs ni decide si una palabra es repetida o una variante nueva; esa conciliación corresponde a la hoja del catálogo cuando se importa el archivo.</p><p class="note">La exportación modifica únicamente las celdas que cambiaste y las filas que agregaste. Las demás hojas, encabezados, identificadores y datos se conservan en el libro de origen.</p>`;
    $('catalogSaveNow').onclick=()=>saveActiveWorkspace(true);
    $('catalogCreateVersion').onclick=()=>createWorkspaceVersion();
    $('catalogExport').onclick=()=>exportCatalog(false);$('catalogShare').onclick=()=>exportCatalog(true);
    $('catalogReinspect').onclick=()=>{
      try{const row=Number($('catalogHeaderRow').value);c.selectedSheet=$('catalogSheet').value;c.info=readTemplateInfo(c.book,c.selectedSheet,row);c.selectedColumns=new Set(c.info.defaultEditable.map(x=>x.col));c.page=0;c.search='';queueWorkspaceSave();renderCatalog();toast('Estructura actualizada.');}catch(e){toast(e.message,'error');}
    };
    $('catalogSheet').onchange=e=>{try{c.selectedSheet=e.target.value;const guessed=findHeaderRow(c.book,c.selectedSheet);$('catalogHeaderRow').value=guessed;}catch(err){toast(err.message,'error');}};
    catalogRoot.querySelectorAll('[data-new-col]').forEach(el=>el.addEventListener('input',()=>{c.newRowDraft ||= {};c.newRowDraft[Number(el.dataset.newCol)]=el.value;queueWorkspaceSave();}));
    attachHistoryInputs(catalogRoot,'[data-new-col]','Borrador de palabra modificado');
    const addCatalogRecordButton=$('addCatalogRecord');
    if(addCatalogRecordButton)addCatalogRecordButton.onclick=()=>{
      const before=captureWorkspaceSnapshot();const values={...(c.newRowDraft||{})};catalogRoot.querySelectorAll('[data-new-col]').forEach(el=>values[Number(el.dataset.newCol)]=el.value);
      const useful=Object.values(values).some(v=>String(v??'').trim()!=='');if(!useful){toast('Completa al menos un campo antes de agregar el registro.','warning');return;}
      try{c.book.appendRow(c.info.sheetName,c.info.headerRowNo,c.info.columns,values);c.newRows.push(values);c.newRowDraft={};c.added++;refreshCatalogRows(c);recordWorkspaceMutation(before,'Registro agregado');renderCatalog();toast('Registro agregado a la plantilla.');}catch(e){toast(`No se pudo agregar el registro: ${e.message}`,'error');}
    };
    catalogRoot.querySelectorAll('[data-col-toggle]').forEach(el=>el.onchange=()=>{
      const col=Number(el.dataset.colToggle);
      if(el.checked){c.selectedColumns.add(col);if(!c.draftColumnOrder.includes(col))c.draftColumnOrder.push(col);if(!c.columnOrder.includes(col))c.columnOrder.push(col);}
      else{c.selectedColumns.delete(col);c.draftColumnOrder=c.draftColumnOrder.filter(x=>x!==col);c.columnOrder=c.columnOrder.filter(x=>x!==col);}
      c.visibleLimit=20;queueWorkspaceSave();renderCatalog();
    });
    const applyColumnOrder=()=>{
      c.columnOrder=c.draftColumnOrder.filter(col=>c.selectedColumns.has(col));
      c.selectedColumns.forEach(col=>{if(!c.columnOrder.includes(col))c.columnOrder.push(col);});
      queueWorkspaceSave();renderCatalog();toast('Orden de columnas actualizado.');
    };
    catalogRoot.querySelectorAll('[data-col-move]').forEach(btn=>btn.onclick=()=>{
      const col=Number(btn.dataset.colMove),from=c.draftColumnOrder.indexOf(col),to=from+(btn.dataset.direction==='up'?-1:1);
      if(from<0||to<0||to>=c.draftColumnOrder.length)return;
      [c.draftColumnOrder[from],c.draftColumnOrder[to]]=[c.draftColumnOrder[to],c.draftColumnOrder[from]];
      applyColumnOrder();
    });
    let draggedColumn=null;
    const dragHandles=catalogRoot.querySelectorAll('.drag-handle[draggable="true"]');
    const dropTargets=catalogRoot.querySelectorAll('.column-option.is-reorderable[data-col-drop]');
    dropTargets.forEach(option=>{
      option.addEventListener('dragover',e=>{
        if(draggedColumn===null||Number(option.dataset.colDrop)===draggedColumn)return;
        e.preventDefault();
        if(e.dataTransfer)e.dataTransfer.dropEffect='move';
        option.classList.add('is-drop-target');
      });
      option.addEventListener('dragleave',()=>option.classList.remove('is-drop-target'));
      option.addEventListener('drop',e=>{
        e.preventDefault();
        const targetColumn=Number(option.dataset.colDrop);
        const from=c.draftColumnOrder.indexOf(draggedColumn),to=c.draftColumnOrder.indexOf(targetColumn);
        if(from>=0&&to>=0&&from!==to){
          const [moved]=c.draftColumnOrder.splice(from,1);
          c.draftColumnOrder.splice(to,0,moved);
          applyColumnOrder();
        }
      });
    });
    dragHandles.forEach(handle=>{
      handle.addEventListener('dragstart',e=>{
        draggedColumn=Number(handle.dataset.colDrag);
        handle.closest('.column-option')?.classList.add('is-dragging');
        if(e.dataTransfer){e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(draggedColumn));}
      });
      handle.addEventListener('dragend',()=>{
        draggedColumn=null;
        catalogRoot.querySelectorAll('.column-option').forEach(el=>el.classList.remove('is-dragging','is-drop-target'));
      });
    });
    const updateBulkUi=()=>{
      if(!(c.selectedRows instanceof Set))c.selectedRows=new Set();
      const n=c.selectedRows.size;
      if($('catalogMarkReviewed'))$('catalogMarkReviewed').disabled=!n;
      if($('catalogMarkPending'))$('catalogMarkPending').disabled=!n;
      const count=catalogRoot.querySelector('.catalog-bulkbar .small-muted');if(count)count.textContent=`${n} seleccionados`;
    };
    const setBulkStatus=status=>{
      if(!(c.selectedRows instanceof Set))c.selectedRows=new Set();
      if(!c.selectedRows.size)return;
      const before=captureWorkspaceSnapshot();
      c.selectedRows.forEach(rowNo=>{c.rowStatuses[String(rowNo)]=status;});
      const changedCount=c.selectedRows.size;c.selectedRows.clear();
      recordWorkspaceMutation(before,status==='reviewed'?'Registros marcados como revisados':'Registros marcados como pendientes');
      queueWorkspaceSave();renderCatalog();toast(`${changedCount} registro(s) marcados como ${status==='reviewed'?'revisados':'pendientes'}.`);
    };
    // Delegación de eventos: mantiene sincronizadas las casillas y las acciones masivas
    // incluso cuando la tabla se vuelve a dibujar por búsqueda, filtros o paginación.
    if(!catalogRoot.dataset.bulkSelectionBound){
      catalogRoot.dataset.bulkSelectionBound='1';
      catalogRoot.addEventListener('change',e=>{
        const target=e.target;
        if(!(target instanceof HTMLInputElement))return;
        const current=state.catalog;if(!current)return;
        if(target.matches('[data-row-select]')){
          if(!(current.selectedRows instanceof Set))current.selectedRows=new Set();
          const rowNo=Number(target.dataset.rowSelect);
          if(target.checked)current.selectedRows.add(rowNo);else current.selectedRows.delete(rowNo);
          const rows=infoRowsForCurrentDisplay(current);
          const all=rows.length>0&&rows.every(r=>current.selectedRows.has(r.number));
          const visible=$('catalogSelectVisible'),loaded=$('catalogSelectLoaded');
          if(visible)visible.checked=all;if(loaded)loaded.checked=all;
          const count=current.selectedRows.size;
          const reviewed=$('catalogMarkReviewed'),pending=$('catalogMarkPending');
          if(reviewed)reviewed.disabled=count===0;if(pending)pending.disabled=count===0;
          const label=catalogRoot.querySelector('.catalog-bulkbar .small-muted');
          if(label)label.textContent=`${count} seleccionados`;
          return;
        }
        if(target.matches('#catalogSelectVisible, #catalogSelectLoaded')){
          const checked=target.checked,rows=infoRowsForCurrentDisplay(current);
          if(!(current.selectedRows instanceof Set))current.selectedRows=new Set();
          rows.forEach(row=>checked?current.selectedRows.add(row.number):current.selectedRows.delete(row.number));
          catalogRoot.querySelectorAll('[data-row-select]').forEach(el=>{el.checked=current.selectedRows.has(Number(el.dataset.rowSelect));});
          const all=rows.length>0&&rows.every(r=>current.selectedRows.has(r.number));
          const visible=$('catalogSelectVisible'),loaded=$('catalogSelectLoaded');
          if(visible)visible.checked=all;if(loaded)loaded.checked=all;
          const count=current.selectedRows.size;
          const reviewed=$('catalogMarkReviewed'),pending=$('catalogMarkPending');
          if(reviewed)reviewed.disabled=count===0;if(pending)pending.disabled=count===0;
          const label=catalogRoot.querySelector('.catalog-bulkbar .small-muted');
          if(label)label.textContent=`${count} seleccionados`;
        }
      });
    }
    if($('catalogMarkReviewed'))$('catalogMarkReviewed').onclick=()=>setBulkStatus('reviewed');
    if($('catalogMarkPending'))$('catalogMarkPending').onclick=()=>setBulkStatus('pending');
    if($('catalogStatusFilter'))$('catalogStatusFilter').onchange=e=>{c.statusFilter=e.target.value;c.visibleLimit=20;c.selectedRows.clear();queueWorkspaceSave();renderCatalog();};
    if($('catalogLoadMore'))$('catalogLoadMore').onclick=()=>{c.visibleLimit=(c.visibleLimit||20)+20;renderCatalog();queueWorkspaceSave();};
    catalogRoot.querySelectorAll('[data-cat-cell]').forEach(el=>el.addEventListener('input',e=>{
      const row=Number(e.target.dataset.catCell),col=Number(e.target.dataset.col);
      try{c.book.setCell(c.info.sheetName,row,col,e.target.value);c.changed.set(`${row}:${col}`,true);c.edits.set(`${row}:${col}`,e.target.value);const field=c.info.columns.find(x=>x.col===col);const record=c.info.rows.find(x=>x.number===row);if(field&&record)record.values[field.letter]=e.target.value;queueWorkspaceSave();}catch(err){toast(err.message,'error');}
    }));
    attachHistoryInputs(catalogRoot,'[data-cat-cell]','Campo de colaboración modificado');
    const search=$('catalogSearch');if(search)search.oninput=e=>{c.search=e.target.value;c.visibleLimit=20;c.selectedRows.clear();const pos=e.target.selectionStart;renderCatalog();const next=$('catalogSearch');if(next){next.focus();try{next.setSelectionRange(pos,pos);}catch(_){}}};
    if($('catalogPrev'))$('catalogPrev').onclick=()=>{c.page=Math.max(0,c.page-1);renderCatalog();};
    if($('catalogNext'))$('catalogNext').onclick=()=>{c.page++;renderCatalog();};
  }
  async function exportCatalog(share) {
    const c=state.catalog;if(!c)return;
    try {
      const blob=await c.book.toBlob();
      const f=blobFile(blob,`${slug(c.fileName.replace(/\.xlsx$/i,''))}-trabajo.xlsx`,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      if(share)await shareFile(f,{title:'Colaboración para el catálogo Taniuk'});else downloadFile(f);
      toast('Archivo preparado. Revísalo antes de entregarlo a los administradores del catálogo.');
    }catch(e){toast(`No se pudo exportar el XLSX: ${e.message}`,'error');}
  }

  // ─────────────────────── ADMINISTRACIÓN DE IDIOMAS DE LA APP ──────────────
  const uiLanguageRoot=$('uiLanguageEditor');
  const UI_LANGUAGE_HEADERS=['texto_original','traduccion','donde_aparece','notas'];
  const UI_ATTR_KEY=/^\[\[attr:([a-z-]+)\]\]\s*([\s\S]+)$/i;

  function uiLanguageContext(node) {
    const view=node?.closest?.('.view');
    const label=view?.querySelector?.('.page-title h1')?.textContent?.trim();
    return label||view?.id?.replace(/^view-/,'')||'Interfaz general';
  }
  function uiTextNodeIsInterface(node) {
    const parent=node?.parentElement;
    if(!parent||parent.closest('script,style,noscript,textarea,code,pre,.segment-row,.workspace-name-link,.workspace-card-heading,.language-chips,.workspace-top h2,.workspace-top p,.concept-row,.concept-expression-list,.media-preview-grid,.clip-card,.track-card,.record-card,.saved-project-item,.workspace-version-row,[data-ui-user-content],[data-ui-language-ignore]'))return false;
    const cell=parent.closest('td');
    if(cell&&!cell.hasAttribute('colspan'))return false;
    return true;
  }
  function uiSourceText(node) {
    const current=String(node.nodeValue??'');
    const last=uiTextApplied.get(node);
    if(uiTextOriginals.has(node)&&current===last)return uiTextOriginals.get(node);
    const source=current.trim();
    uiTextOriginals.set(node,source);
    return source;
  }
  function uiAttributeSource(element,attribute) {
    const current=element.getAttribute(attribute)||'';
    let originals=uiAttrOriginals.get(element);
    let applied=uiAttrApplied.get(element);
    if(!originals){originals=new Map();uiAttrOriginals.set(element,originals);}
    if(!applied){applied=new Map();uiAttrApplied.set(element,applied);}
    if(originals.has(attribute)&&current===applied.get(attribute))return originals.get(attribute);
    originals.set(attribute,current);
    return current;
  }
  function collectUILanguageSources() {
    const rows=new Map();
    const add=(key,where,notes='')=>{
      const source=String(key||'').trim();
      if(source&&/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡]/u.test(source)&&!rows.has(source)){
        rows.set(source,{key:source,translation:'',where,notes});
      }
    };
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())){
      const parent=node.parentElement;
      if(!uiTextNodeIsInterface(node))continue;
      const source=uiSourceText(node);
      if(source.length>1)add(source,uiLanguageContext(parent),'Texto de interfaz');
    }
    document.querySelectorAll('input,button,a,select,textarea,[title],[aria-label],[alt]').forEach(element=>{
      if(element.closest('.concept-row,.clip-card,.track-card,.record-card,[data-ui-user-content]'))return;
      ['placeholder','title','aria-label','alt'].forEach(attribute=>{
        if(!element.hasAttribute(attribute))return;
        const source=uiAttributeSource(element,attribute);
        if(source.trim())add(`[[attr:${attribute}]] ${source}`,uiLanguageContext(element),`Atributo ${attribute}`);
      });
    });
    UI_EXTRA_TEXTS.forEach(source=>add(source,'Mensajes y estados de la aplicación','Texto de interfaz o mensaje dinámico'));
    const meta=[
      ['@codigo','','Código ISO o BCP-47, por ejemplo en, fr o nah'],
      ['@nombre','','Nombre del idioma, escrito en esa lengua'],
      ['@nombre_es','','Nombre del idioma en español'],
      ['@variante','','Variante o región, si corresponde'],
      ['@formato_fechas','','Configuración regional, por ejemplo es-MX o en-US'],
      ['@traductores','','Quién tradujo'],
      ['@avala','','Comunidad, autoridad o institución que revisó y avala la traducción'],
      ['@licencia','AGPL-3.0','Licencia de la traducción'],
      ['@contacto','','Correo o contacto opcional'],
      ['@version','1','Versión de esta traducción (1, 2, 3…)']
    ];
    return [
      ...meta.map(([key,translation,notes])=>({key,translation,where:'Metadatos del idioma',notes})),
      ...[...rows.values()].sort((a,b)=>a.key.localeCompare(b.key,'es'))
    ];
  }
  function buildUILanguageTemplate(base=null) {
    const rows=collectUILanguageSources();
    const translations=base?.textos||{};
    const metaValues={
      '@codigo':base?.codigo||'',
      '@nombre':base?.nombre||'',
      '@nombre_es':base?.nombreEs||'',
      '@variante':base?.variante||'',
      '@formato_fechas':base?.locale||'es-MX',
      '@traductores':base?.traductores||'',
      '@avala':base?.avala||'',
      '@licencia':base?.licencia||'AGPL-3.0',
      '@contacto':base?.contacto||'',
      '@version':base?String((Number(base.version)||1)+1):'1'
    };
    const values=rows.map(row=>{
      const match=row.key.match(UI_ATTR_KEY);
      const translation=row.key.startsWith('@')
        ?(metaValues[row.key]??row.translation)
        :(translations[match?`@attr:${match[1]}:${match[2]}`:row.key]||'');
      return [row.key,translation,row.where,row.notes];
    });
    return csvEncode([UI_LANGUAGE_HEADERS,...values]);
  }
  function exportUILanguageTemplate() {
    const baseCode=$('uiLanguageBase')?.value||'';
    const base=baseCode?uiLanguageState.installed[baseCode]||null:null;
    const csv=buildUILanguageTemplate(base);
    const suffix=base?`${slug(base.codigo)}-v${(Number(base.version)||1)+1}`:'nuevo';
    const file=downloadText(csv,`taniuk-lab-traduccion-${suffix}.csv`,'text/csv;charset=utf-8');
    downloadFile(file);
    toast(base?`Plantilla preparada a partir de ${base.nombre}.`:'Plantilla nueva preparada.');
  }
  function uiLanguageMapFromRows(rows) {
    const map={};
    rows.filter(row=>!row.key.startsWith('@')&&String(row.translation??'').trim()!==''&&String(row.translation).length<=4000).forEach(row=>{
      const match=row.key.match(UI_ATTR_KEY);
      const source=match?match[2]:row.key;
      const key=match?`@attr:${match[1]}:${source}`:source;
      map[key]=String(row.translation).trim();
    });
    return map;
  }
  function uiLanguageTranslate(source,map,keyPrefix='') {
    if(!map)return source;
    const exact=map[keyPrefix+source];
    if(typeof exact==='string')return exact;
    const escapeRegex=part=>part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    for(const [key,value] of Object.entries(map)){
      if(!key.startsWith(keyPrefix)||!key.includes('{'))continue;
      const names=[];
      const template=key.slice(keyPrefix.length);
      const tokenPattern=/\{([^{}]+)\}/g;
      let cursor=0,pattern='',token;
      while((token=tokenPattern.exec(template))){
        pattern+=escapeRegex(template.slice(cursor,token.index))+'([\\s\\S]+?)';
        names.push(token[1]);
        cursor=token.index+token[0].length;
      }
      pattern+=escapeRegex(template.slice(cursor));
      let match;
      try{match=source.match(new RegExp(`^${pattern}$`,'u'));}catch(_){continue;}
      if(!match)continue;
      const used={};
      return String(value).replace(/\{([^{}]+)\}/g,(_,name)=>{
        const occurrence=used[name]||0;used[name]=occurrence+1;
        const indexes=names.map((candidate,index)=>candidate===name?index+1:-1).filter(index=>index>0);
        const captureIndex=indexes[occurrence];
        return captureIndex?match[captureIndex]??'':'';
      });
    }
    return source;
  }
  function activeUILanguageMap() {
    if(uiLanguageState.preview)return uiLanguageState.preview.textos||{};
    if(uiLanguageState.active==='es')return {};
    return uiLanguageState.installed[uiLanguageState.active]?.textos||{};
  }
  function uiComposeTranslatedText(currentValue,sourceValue,map) {
    const current=String(currentValue??'');
    const source=String(sourceValue??'').trim();
    // Los nodos que solo contienen espacios son separadores de HTML.
    // No deben reconstruirse con un prefijo y sufijo que se solapan.
    if(!source)return current;
    const leadingLength=current.length-current.trimStart().length;
    const trailingStart=current.trimEnd().length;
    const leading=current.slice(0,leadingLength);
    const trailing=current.slice(Math.max(leadingLength,trailingStart));
    return leading+uiLanguageTranslate(source,map)+trailing;
  }
  function uiApplyAttributesWithin(root,map) {
    const selector='input,button,a,select,textarea,[title],[aria-label],[alt]';
    const elements=[];
    if(root.nodeType===Node.ELEMENT_NODE&&root.matches(selector))elements.push(root);
    if(root.querySelectorAll)elements.push(...root.querySelectorAll(selector));
    elements.forEach(element=>{
      if(element.closest('.concept-row,.clip-card,.track-card,.record-card,[data-ui-user-content]'))return;
      ['placeholder','title','aria-label','alt'].forEach(attribute=>{
        if(!element.hasAttribute(attribute))return;
        const source=uiAttributeSource(element,attribute);
        const next=uiLanguageTranslate(source,map,`@attr:${attribute}:`);
        if(element.getAttribute(attribute)!==next)element.setAttribute(attribute,next);
        let applied=uiAttrApplied.get(element);if(!applied){applied=new Map();uiAttrApplied.set(element,applied);}
        applied.set(attribute,next);
      });
    });
  }
  function applyUILanguageToDOM(root=document.body) {
    if(!root)return;
    const observer=uiLanguageState.observer;
    // Impide que las propias traducciones se notifiquen a MutationObserver.
    // Sin esto, cada cambio de texto desencadena otra pasada completa.
    if(observer)observer.disconnect();
    try{
      const map=activeUILanguageMap();
      const processTextNode=node=>{
        if(node.nodeType!==Node.TEXT_NODE||!uiTextNodeIsInterface(node))return;
        const current=String(node.nodeValue??'');
        const source=uiSourceText(node);
        if(!source){
          uiTextOriginals.set(node,'');
          uiTextApplied.set(node,current);
          return;
        }
        const next=uiComposeTranslatedText(current,source,map);
        if(current!==next)node.nodeValue=next;
        uiTextOriginals.set(node,source);
        uiTextApplied.set(node,next);
      };
      if(root.nodeType===Node.TEXT_NODE){
        processTextNode(root);
      }else if(root.createTreeWalker||root.nodeType===Node.ELEMENT_NODE||root.nodeType===Node.DOCUMENT_FRAGMENT_NODE){
        const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
        let node;
        while((node=walker.nextNode()))processTextNode(node);
      }
      if(root.nodeType!==Node.TEXT_NODE)uiApplyAttributesWithin(root,map);
      document.documentElement.lang=uiLanguageState.preview?.codigo||uiLanguageState.active||'es';
      const activeLabel=$('uiLanguageActiveLabel');
      if(activeLabel){
        const pkg=uiLanguageState.preview||uiLanguageState.installed[uiLanguageState.active];
        const next=uiLanguageState.preview
          ?`Prueba: ${pkg?.nombre||pkg?.codigo||'propuesta'}`
          :uiLanguageState.active==='es'?'Español':(pkg?.nombre||pkg?.codigo||'Idioma');
        if(activeLabel.textContent!==next)activeLabel.textContent=next;
      }
    }finally{
      if(observer&&document.body){
        observer.observe(document.body,{
          subtree:true,childList:true,characterData:true,attributes:true,
          attributeFilter:['placeholder','title','aria-label','alt']
        });
      }
    }
  }
  function scheduleUILanguageApply(roots) {
    roots.forEach(root=>{if(root)uiLanguageState.pendingRoots.add(root);});
    if(uiLanguageState.scheduled||!uiLanguageState.pendingRoots.size)return;
    uiLanguageState.scheduled=true;
    requestAnimationFrame(()=>{
      uiLanguageState.scheduled=false;
      const pending=[...uiLanguageState.pendingRoots];
      uiLanguageState.pendingRoots.clear();
      // Omite raíces contenidas en otra raíz pendiente para no traducir dos veces.
      const reduced=pending.filter(root=>!pending.some(parent=>
        parent!==root&&parent.nodeType===Node.ELEMENT_NODE&&
        (parent===root.parentNode||parent.contains?.(root))
      ));
      reduced.forEach(root=>{if(root.isConnected||root===document.body)applyUILanguageToDOM(root);});
    });
  }
  function startUILanguageObserver() {
    if(uiLanguageState.observer||!document.body)return;
    // La primera traducción recorre la interfaz una sola vez.
    applyUILanguageToDOM(document.body);
    uiLanguageState.pendingRoots=new Set();
    uiLanguageState.observer=new MutationObserver(records=>{
      const roots=new Set();
      records.forEach(record=>{
        if(record.type==='childList'){
          // Solo procesa los nodos incorporados; no vuelve a recorrer todo el documento.
          record.addedNodes.forEach(node=>{
            if(node.nodeType===Node.ELEMENT_NODE||node.nodeType===Node.TEXT_NODE)roots.add(node);
          });
        }else if(record.type==='characterData'||record.type==='attributes'){
          roots.add(record.target);
        }
      });
      if(roots.size)scheduleUILanguageApply(roots);
    });
    uiLanguageState.observer.observe(document.body,{
      subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['placeholder','title','aria-label','alt']
    });
  }

  function uiLanguageStatus(message,type='') {
    const root=$('uiLanguageStatus');if(!root)return;
    root.textContent=message;root.className=`note ${type==='error'?'warning-note':type==='ok'?'success-note':''}`;
  }
  function parseUILanguageCSV(fileText) {
    const firstLine=String(fileText||'').replace(/^\ufeff/,'').split(/\r?\n/,1)[0]||'';
    const delimiters=[',',';','\t'];
    const delimiter=delimiters.sort((a,b)=>firstLine.split(b).length-firstLine.split(a).length)[0];
    const matrix=csvParse(fileText,delimiter);
    if(!matrix.length)throw new Error('El CSV está vacío.');
    const headers=matrix.shift().map(value=>value.replace(/^\ufeff/,'').trim());
    if(!UI_LANGUAGE_HEADERS.every(header=>headers.includes(header)))throw new Error('La plantilla necesita las columnas texto_original, traduccion, donde_aparece y notas.');
    const idx=Object.fromEntries(headers.map((header,i)=>[header,i]));
    const rows=matrix.map(row=>({
      key:row[idx.texto_original]||'',
      translation:row[idx.traduccion]||'',
      where:row[idx.donde_aparece]||'',
      notes:row[idx.notas]||''
    })).filter(row=>row.key);
    const meta={};
    rows.filter(row=>row.key.startsWith('@')).forEach(row=>meta[row.key.slice(1)]=row.translation);
    return {rows,meta,headers,fileName:'plantilla-idioma.csv',search:'',page:0};
  }
  async function openUILanguageCSV(file) {
    try {
      const proposal=parseUILanguageCSV(await file.text());
      proposal.fileName=file.name;
      uiLanguageState.proposal=proposal;
      uiLanguageState.preview=null;
      applyUILanguageToDOM();
      renderUILanguageManager();
      uiLanguageStatus(`Plantilla abierta: ${proposal.rows.filter(row=>!row.key.startsWith('@')).length.toLocaleString('es-MX')} textos. Completa la traducción y prueba la propuesta antes de instalarla.`);
      toast('Plantilla de idioma cargada.');
    } catch(e){uiLanguageStatus(e.message,'error');toast(e.message,'error');}
  }
  function uiLanguageMetadata() {
    const proposal=uiLanguageState.proposal;
    if(!proposal)throw new Error('Primero abre una plantilla CSV.');
    const meta={...proposal.meta};
    proposal.rows.filter(row=>row.key.startsWith('@')).forEach(row=>meta[row.key.slice(1)]=row.translation);
    const codigo=String(meta.codigo||'').trim();
    const nombre=String(meta.nombre||'').trim();
    if(!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(codigo)||codigo.toLowerCase()==='es')throw new Error('Indica un código de idioma válido, por ejemplo en, fr o nah. El español es el idioma original.');
    if(!nombre)throw new Error('Escribe el nombre del idioma.');
    const shorten=(value,max)=>String(value||'').trim().slice(0,max);
    let locale=shorten(meta.formato_fechas||meta.locale||codigo,20)||'es-MX';
    try{new Intl.DateTimeFormat(locale);}catch(_){locale='es-MX';}
    return {
      codigo:codigo.toLowerCase(),nombre:shorten(nombre,80),
      nombreEs:shorten(meta.nombre_es,80),
      variante:shorten(meta.variante,120),
      locale,
      traductores:shorten(meta.traductores,500),
      avala:shorten(meta.avala,300),
      licencia:shorten(meta.licencia,200)||'AGPL-3.0',
      contacto:shorten(meta.contacto,200),
      version:Math.max(1,parseInt(meta.version||'1',10)||1)
    };
  }
  function uiLanguageTranslationProblems(rows) {
    return rows.filter(row=>{
      if(row.key.startsWith('@')||!String(row.translation||'').trim())return false;
      const match=row.key.match(UI_ATTR_KEY),source=match?match[2]:row.key;
      return codeVars(source)!==codeVars(row.translation);
    });
  }
  function buildUILanguagePackage() {
    const proposal=uiLanguageState.proposal;
    if(!proposal)throw new Error('Primero abre una plantilla CSV.');
    const meta=uiLanguageMetadata();
    const problems=uiLanguageTranslationProblems(proposal.rows);
    if(problems.length)throw new Error(`Hay ${problems.length} traducción(es) que no conservan sus variables. Corrígelas antes de instalar.`);
    const textos=uiLanguageMapFromRows(proposal.rows);
    const progress=uiLanguageProgress(proposal);
    return {
      formato:'taniuk-lab-ui-language-1',
      codigo:meta.codigo,nombre:meta.nombre,nombreEs:meta.nombreEs,variante:meta.variante,
      locale:meta.locale,traductores:meta.traductores,avala:meta.avala,
      licencia:meta.licencia,contacto:meta.contacto,version:meta.version,
      avance:progress.percent,prueba:false,textos
    };
  }
  function uiLanguageProgress(proposal) {
    const rows=proposal?.rows?.filter(row=>!row.key.startsWith('@'))||[];
    const translated=rows.filter(row=>String(row.translation||'').trim()).length;
    return {translated,total:rows.length,percent:Math.round(translated/Math.max(1,rows.length)*100)};
  }
  function renderUILanguageManager() {
    const installedSelect=$('uiLanguageActive');
    const removeButton=$('uiLanguageRemove');
    if(installedSelect){
      const packages=Object.values(uiLanguageState.installed).sort((a,b)=>String(a.nombre||a.codigo).localeCompare(String(b.nombre||b.codigo),'es'));
      installedSelect.innerHTML='<option value="es">Español (original)</option>'+packages.map(pkg=>`<option value="${escapeHtml(pkg.codigo)}">${escapeHtml(pkg.nombre)}${pkg.nombreEs?` · ${escapeHtml(pkg.nombreEs)}`:''}</option>`).join('');
      installedSelect.value=uiLanguageState.active in uiLanguageState.installed?uiLanguageState.active:'es';
      if(removeButton)removeButton.disabled=installedSelect.value==='es';
    }
    const baseSelect=$('uiLanguageBase');
    if(baseSelect){
      const baseCode=baseSelect.value;
      const packages=Object.values(uiLanguageState.installed).sort((a,b)=>String(a.nombre||a.codigo).localeCompare(String(b.nombre||b.codigo),'es'));
      baseSelect.innerHTML='<option value="">Plantilla vacía (un idioma nuevo)</option>'+packages.map(pkg=>`<option value="${escapeHtml(pkg.codigo)}">${escapeHtml(pkg.nombre)} · ${Number(pkg.avance)||0}%</option>`).join('');
      if(packages.some(pkg=>pkg.codigo===baseCode))baseSelect.value=baseCode;
      else if(packages.some(pkg=>pkg.codigo===uiLanguageState.active))baseSelect.value=uiLanguageState.active;
      else baseSelect.value='';
    }
    const proposal=uiLanguageState.proposal;
    if(!uiLanguageRoot)return;
    if(!proposal){uiLanguageRoot.hidden=true;uiLanguageRoot.innerHTML='';return;}
    uiLanguageRoot.hidden=false;
    const progress=uiLanguageProgress(proposal);
    const problems=uiLanguageTranslationProblems(proposal.rows);
    const query=normal(proposal.search||'');
    const data=proposal.rows.filter(row=>!row.key.startsWith('@'));
    const filtered=data.filter(row=>!query||normal(`${row.key} ${row.translation} ${row.where} ${row.notes}`).includes(query));
    const pageSize=30,pages=Math.max(1,Math.ceil(filtered.length/pageSize));
    proposal.page=Math.min(proposal.page||0,pages-1);
    const view=filtered.slice(proposal.page*pageSize,(proposal.page+1)*pageSize);
    const firstIndex=proposal.rows.indexOf(view[0]);
    const metaFields=[
      ['codigo','Código de lengua (ISO 639 / BCP-47)'],
      ['nombre','Nombre de la lengua, escrito en esa lengua'],
      ['nombre_es','Nombre de la lengua en español'],
      ['variante','Variante o región'],
      ['formato_fechas','Formato de fechas y números (es-MX, en-US…)'],
      ['traductores','Quién tradujo'],
      ['avala','Comunidad, autoridad o institución que revisó y avala'],
      ['licencia','Licencia de la traducción'],
      ['contacto','Contacto opcional'],
      ['version','Versión de esta traducción']
    ];
    uiLanguageRoot.innerHTML=`
      <div class="workspace-top">
        <div><span class="status-pill ok">Plantilla reconocida</span><h2>${escapeHtml(proposal.fileName)}</h2><p class="small-muted">${data.length.toLocaleString('es-MX')} textos de interfaz detectados</p></div>
        <div class="workspace-actions">
          <button class="button secondary" id="uiLanguageExportCsv">Exportar CSV actualizado</button>
          <button class="button secondary" id="uiLanguageExportJson">Generar paquete JSON</button>
          <button class="button secondary" id="uiLanguageInstall">Instalar idioma</button>
          <button class="button primary" id="uiLanguageSubmit">Enviar traducción</button>
        </div>
      </div>
      <div class="progress-row ui-language-progress">
        <strong>${progress.translated}/${progress.total} textos traducidos</strong>
        <span class="tag">${progress.percent}% de avance</span>
        <span class="tag ${problems.length?'mismatch':'match'}">${problems.length} variables por revisar</span>
      </div>
      <div class="ui-language-progress-track" role="progressbar" aria-valuenow="${progress.percent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${progress.percent}%"></span></div>
      <div class="subsection"><h3>Datos del idioma</h3><div class="form-grid">${metaFields.map(([key,label])=>`<label>${label}<input data-ui-meta="${key}" value="${escapeHtml(proposal.meta[key]||'')}" ${key==='version'?'inputmode="numeric"':''}></label>`).join('')}</div></div>
      <div class="table-meta">
        <div><strong>${filtered.length.toLocaleString('es-MX')}</strong> textos en esta búsqueda</div>
        <label>Buscar texto o sección<input id="uiLanguageSearch" type="search" value="${escapeHtml(proposal.search||'')}" placeholder="Buscar…"></label>
      </div>
      <div class="data-table-wrap"><table class="data-table ui-language-table"><thead><tr><th>Texto original en español</th><th>Traducción propuesta</th><th>Sección</th><th>Notas</th></tr></thead><tbody>
        ${view.map(row=>{const rowIndex=proposal.rows.indexOf(row);const mismatch=row.translation&&uiLanguageTranslationProblems([row]).length>0;return `<tr><td>${escapeHtml(row.key)}</td><td><textarea rows="2" data-ui-row="${rowIndex}" placeholder="Escribe la traducción">${escapeHtml(row.translation)}</textarea><span class="tag mismatch" data-ui-var-warning ${mismatch?'':'hidden'}>Revisar variables</span></td><td>${escapeHtml(row.where)}</td><td>${escapeHtml(row.notes)}</td></tr>`;}).join('')}
      </tbody></table></div>
      <div class="pager"><button class="button ghost" id="uiLanguagePrev" ${proposal.page===0?'disabled':''}>Anterior</button><span class="small-muted">Página ${proposal.page+1} de ${pages}</span><button class="button ghost" id="uiLanguageNext" ${proposal.page>=pages-1?'disabled':''}>Siguiente</button></div>
      <div class="toolbar ui-language-actions">
        <button class="button secondary" id="uiLanguageTry">Probar propuesta en la aplicación</button>
        <button class="button ghost" id="uiLanguageCancel">Descartar propuesta</button>
        <span class="small-muted">La prueba es temporal. Instalar guarda el idioma en este navegador. Enviar prepara un paquete JSON; el correo requiere adjuntarlo manualmente.</span>
      </div>
      <p class="note">Las claves originales no se modifican. Si contienen variables como <code>{n}</code> o <code>{nombre}</code>, conserva exactamente esas variables en la traducción. Los textos sin traducir permanecen en español.</p>`;
    uiLanguageRoot.querySelectorAll('[data-ui-meta]').forEach(element=>element.addEventListener('input',()=>{
      proposal.meta[element.dataset.uiMeta]=element.value;
      const row=proposal.rows.find(item=>item.key==='@'+element.dataset.uiMeta);
      if(row)row.translation=element.value;
    }));
    uiLanguageRoot.querySelectorAll('[data-ui-row]').forEach(element=>element.addEventListener('input',()=>{
      proposal.rows[Number(element.dataset.uiRow)].translation=element.value;
      const warning=element.parentElement?.querySelector('[data-ui-var-warning]');
      if(warning)warning.hidden=uiLanguageTranslationProblems([proposal.rows[Number(element.dataset.uiRow)]]).length===0;
      const translated=uiLanguageProgress(proposal);
      const progress=uiLanguageRoot.querySelector('.ui-language-progress');
      if(progress)progress.innerHTML=`<strong>${translated.translated}/${translated.total} textos traducidos</strong><span class="tag">${translated.percent}% de avance</span><span class="tag">${uiLanguageTranslationProblems(proposal.rows).length} variables por revisar</span>`;
      const bar=uiLanguageRoot.querySelector('.ui-language-progress-track span');
      if(bar)bar.style.width=`${translated.percent}%`;
    }));
    const search=$('uiLanguageSearch');
    if(search)search.oninput=event=>{
      proposal.search=event.target.value;proposal.page=0;
      const pos=event.target.selectionStart;renderUILanguageManager();
      const next=$('uiLanguageSearch');if(next){next.focus();try{next.setSelectionRange(pos,pos);}catch(_){}}
    };
    if($('uiLanguagePrev'))$('uiLanguagePrev').onclick=()=>{proposal.page=Math.max(0,proposal.page-1);renderUILanguageManager();};
    if($('uiLanguageNext'))$('uiLanguageNext').onclick=()=>{proposal.page=Math.min(pages-1,proposal.page+1);renderUILanguageManager();};
    if($('uiLanguageExportCsv'))$('uiLanguageExportCsv').onclick=()=>{
      const rows=[UI_LANGUAGE_HEADERS,...proposal.rows.map(row=>[row.key,row.translation,row.where,row.notes])];
      downloadFile(downloadText(csvEncode(rows),`${slug(proposal.meta.codigo||'taniuk-idioma')}-traduccion.csv`,'text/csv;charset=utf-8'));
    };
    if($('uiLanguageExportJson'))$('uiLanguageExportJson').onclick=()=>{
      try{const pkg=buildUILanguagePackage();downloadFile(downloadText(JSON.stringify(pkg,null,2),`taniuk-lab-idioma-${pkg.codigo}-v${pkg.version}.json`,'application/json;charset=utf-8'));}
      catch(e){uiLanguageStatus(e.message,'error');}
    };
    if($('uiLanguageInstall'))$('uiLanguageInstall').onclick=installUILanguageProposal;
    if($('uiLanguageSubmit'))$('uiLanguageSubmit').onclick=submitUILanguageProposal;
    if($('uiLanguageTry'))$('uiLanguageTry').onclick=tryUILanguageProposal;
    if($('uiLanguageCancel'))$('uiLanguageCancel').onclick=()=>{
      uiLanguageState.proposal=null;uiLanguageState.preview=null;applyUILanguageToDOM();renderUILanguageManager();uiLanguageStatus('Propuesta descartada. No se instaló ningún idioma.');
    };
  }
  function tryUILanguageProposal() {
    try{
      const pkg=buildUILanguagePackage();
      uiLanguageState.preview=pkg;
      applyUILanguageToDOM();
      const exit=$('uiLanguageExitPreview');if(exit)exit.hidden=false;
      uiLanguageStatus(`Prueba temporal activa: ${pkg.nombre}. La interfaz utiliza las traducciones disponibles; los textos vacíos siguen en español.`,'ok');
      toast(`Vista de prueba activada: ${pkg.nombre}`);
    }catch(e){uiLanguageStatus(e.message,'error');toast(e.message,'error');}
  }
  function installUILanguagePackage(pkg,activate=true) {
    if(!pkg||pkg.formato!=='taniuk-lab-ui-language-1'||!pkg.codigo||!pkg.nombre||!pkg.textos||typeof pkg.textos!=='object')throw new Error('El archivo no es un paquete de idioma de Taniuk Lab.');
    if(!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(pkg.codigo)||pkg.codigo.toLowerCase()==='es')throw new Error('El código del idioma no es válido.');
    const invalidEntries=Object.entries(pkg.textos).filter(([key,value])=>{
      if(typeof value!=='string'||!value.trim())return false;
      const match=key.match(UI_ATTR_KEY),source=match?match[2]:key;
      return codeVars(source)!==codeVars(value);
    });
    if(invalidEntries.length)throw new Error(`El paquete contiene ${invalidEntries.length} traducción(es) con variables incompatibles.`);
    uiLanguageState.installed[pkg.codigo]={
      ...pkg,codigo:pkg.codigo.toLowerCase(),version:Math.max(1,Number(pkg.version)||1),
      avance:Number.isFinite(Number(pkg.avance))?Number(pkg.avance):Math.round(Object.keys(pkg.textos).length/Math.max(1,collectUILanguageSources().filter(row=>!row.key.startsWith('@')).length)*100),
      textos:{...pkg.textos},installedAt:new Date().toISOString()
    };
    localStorage.setItem(UI_LANG_STORE,JSON.stringify(uiLanguageState.installed));
    if(activate){uiLanguageState.active=pkg.codigo.toLowerCase();localStorage.setItem(UI_ACTIVE_STORE,uiLanguageState.active);}
    uiLanguageState.preview=null;
    applyUILanguageToDOM();
    renderUILanguageManager();
    const exit=$('uiLanguageExitPreview');if(exit)exit.hidden=true;
  }
  function installUILanguageProposal() {
    try{
      const pkg=buildUILanguagePackage();
      installUILanguagePackage(pkg,true);
      uiLanguageStatus(`Idioma instalado y activado: ${pkg.nombre}. Se conserva en este navegador.`,'ok');
      toast(`Idioma instalado: ${pkg.nombre}`);
    }catch(e){uiLanguageStatus(e.message,'error');toast(e.message,'error');}
  }
  function submitUILanguageProposal() {
    try {
      const pkg=buildUILanguagePackage();
      const defaultName=`taniuk-lab-idioma-${slug(pkg.codigo)}-v${pkg.version}.json`;
      const generated=downloadText(JSON.stringify(pkg,null,2),defaultName,'application/json;charset=utf-8');
      const file=chooseOutputFileName(generated);
      if(!file)return;
      downloadFile(file,{skipNamePrompt:true});
      const fileName=file.name;
      const subject=`Traducción de Taniuk Lab: ${pkg.nombre} v${pkg.version}`;
      const body=[
        `Hola. Envío la traducción de Taniuk Lab a ${pkg.nombre} (${pkg.codigo}), versión ${pkg.version}, con ${pkg.avance}% de la interfaz.`,
        `Tradujo: ${pkg.traductores||'—'}`,
        `Avala: ${pkg.avala||'—'}`,
        '',
        `Adjunto el archivo ${fileName}, que se guardó en Descargas.`,
        'La traducción requiere revisión antes de incorporarse a una versión pública.'
      ].join('\n');
      const link=document.createElement('a');
      link.href=`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      link.click();
      uiLanguageStatus(`Paquete ${fileName} preparado (${pkg.avance}% traducido). Adjunta el archivo descargado al correo.`,'ok');
      toast('Paquete de traducción preparado. Adjunta el JSON al correo antes de enviarlo.');
    } catch(e) {
      uiLanguageStatus(e.message,'error');
      toast(e.message,'error');
    }
  }

  async function openUILanguageJSON(file) {
    try{
      const pkg=JSON.parse(await file.text());
      installUILanguagePackage(pkg,true);
      uiLanguageStatus(`Paquete instalado y activado: ${pkg.nombre}.`,'ok');
      toast(`Idioma instalado: ${pkg.nombre}`);
    }catch(e){uiLanguageStatus(e.message,'error');toast(e.message,'error');}
  }
  async function loadPublishedUILanguages() {
    const root=$('uiLanguagePublished');
    if(!root)return;
    root.hidden=false;
    root.textContent='Buscando idiomas publicados…';
    try{
      const response=await fetch('idiomas/lista.json',{cache:'no-store'});
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const manifest=await response.json();
      const languages=Array.isArray(manifest.idiomas)?manifest.idiomas.filter(item=>
        item&&/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(String(item.codigo||''))&&/^[\w.-]+\.json$/i.test(String(item.archivo||''))
      ):[];
      if(!languages.length){
        root.textContent='Todavía no hay paquetes de idioma publicados para Taniuk Lab. Puedes instalar un JSON recibido de otra persona.';
        return;
      }
      root.innerHTML='<strong>Idiomas disponibles</strong>'+languages.map(item=>{
        const installed=uiLanguageState.installed[item.codigo];
        const newer=!installed||Number(item.version||1)>Number(installed.version||1);
        return `<div class="published-language-row"><span>${escapeHtml(item.nombre||item.codigo)} · v${Number(item.version)||1}${item.avance?` · ${Number(item.avance)}%`:''}</span>${newer?`<button class="button secondary" type="button" data-install-published="${escapeHtml(item.archivo)}">${installed?'Actualizar':'Instalar'}</button>`:'<span class="status-pill ok">Instalado</span>'}</div>`;
      }).join('');
      root.querySelectorAll('[data-install-published]').forEach(button=>button.addEventListener('click',async()=>{
        const file=button.dataset.installPublished;
        if(!/^[\w.-]+\.json$/i.test(file))return;
        try{
          const response=await fetch(`idiomas/${encodeURIComponent(file)}`,{cache:'no-store'});
          if(!response.ok)throw new Error(`No se pudo descargar el paquete (HTTP ${response.status}).`);
          const pkg=await response.json();
          installUILanguagePackage(pkg,true);
          uiLanguageStatus(`Idioma instalado y activado: ${pkg.nombre}.`,'ok');
          toast(`Idioma instalado: ${pkg.nombre}`);
        }catch(e){uiLanguageStatus(e.message,'error');toast(e.message,'error');}
      }));
    }catch(e){
      root.textContent='No se pudo consultar el catálogo de idiomas publicados. Revisa la conexión o instala un paquete JSON recibido localmente.';
    }
  }

  function setActiveUILanguage(code) {
    if(code!=='es'&&!uiLanguageState.installed[code]){
      code='es';
    }
    uiLanguageState.preview=null;
    uiLanguageState.active=code;
    localStorage.setItem(UI_ACTIVE_STORE,code);
    applyUILanguageToDOM();
    const exit=$('uiLanguageExitPreview');if(exit)exit.hidden=true;
    renderUILanguageManager();
    const pkg=uiLanguageState.installed[code];
    uiLanguageStatus(code==='es'?'Se está utilizando el idioma original de la aplicación.':`Idioma activo: ${pkg?.nombre||code}.`,'ok');
  }
  function removeActiveUILanguage() {
    const code=uiLanguageState.active;
    if(code==='es'||!uiLanguageState.installed[code])return;
    const pkg=uiLanguageState.installed[code];
    if(!confirm(`¿Desinstalar el idioma «${pkg.nombre}» de este navegador?`))return;
    delete uiLanguageState.installed[code];
    localStorage.setItem(UI_LANG_STORE,JSON.stringify(uiLanguageState.installed));
    setActiveUILanguage('es');
    toast('Idioma desinstalado.');
  }
  $('uiLanguageExportTemplate').onclick=exportUILanguageTemplate;
  $('uiLanguageBase').addEventListener('change',()=>{});
  $('uiLanguageRefreshPublished').onclick=loadPublishedUILanguages;
  $('uiLanguageCsvFile').addEventListener('change',event=>{const file=event.target.files?.[0];if(file)openUILanguageCSV(file);event.target.value='';});
  $('uiLanguageJsonFile').addEventListener('change',event=>{const file=event.target.files?.[0];if(file)openUILanguageJSON(file);event.target.value='';});
  $('uiLanguageActive').addEventListener('change',event=>setActiveUILanguage(event.target.value));
  $('uiLanguageRemove').onclick=removeActiveUILanguage;
  $('uiLanguageExitPreview').onclick=()=>{uiLanguageState.preview=null;applyUILanguageToDOM();$('uiLanguageExitPreview').hidden=true;uiLanguageStatus('Se terminó la prueba. Se restauró el idioma activo.');};
  if(!uiLanguageState.installed[uiLanguageState.active])uiLanguageState.active='es';
  startUILanguageObserver();
  renderUILanguageManager();

  // ───────────────────────────── TRADUCCIÓN VÍRGULA ──────────────────────────
  const virgulaRoot=$('virgulaWorkspace');
  async function openVirgulaCsv(file) {
    try {
      const text=await file.text(); const matrix=csvParse(text,',');
      if(!matrix.length) throw new Error('El CSV está vacío.');
      const headers=matrix.shift().map(x=>x.replace(/^\ufeff/,'').trim());
      const required=['texto_original','traduccion','donde_aparece','notas'];
      if(!required.every(x=>headers.includes(x))) throw new Error('No corresponde a la plantilla de traducción de Vírgula.');
      const idx=Object.fromEntries(headers.map((h,i)=>[h,i]));
      const rows=matrix.map(r=>({key:r[idx.texto_original]||'',translation:r[idx.traduccion]||'',where:r[idx.donde_aparece]||'',notes:r[idx.notas]||''}));
      const meta={}; rows.filter(r=>r.key.startsWith('@')).forEach(r=>meta[r.key.slice(1)]=r.translation);
      await saveBeforeSwitch();
      state.virgula={fileName:file.name,sourceText:text,headers,rows,meta,search:'',page:0,dirty:false};
      await createWorkspace('virgula',`Vírgula · ${file.name}`,false);
      renderVirgula(); setView('virgula'); toast(`Plantilla de Vírgula cargada: ${rows.filter(r=>!r.key.startsWith('@')).length} textos.`);
    }catch(e){toast(e.message,'error');}
  }
  $('virgulaCsvFile').addEventListener('change',e=>{const f=e.target.files?.[0];if(f)openVirgulaCsv(f);e.target.value='';});
  function renderVirgula() {
    const v=state.virgula;if(!v)return;virgulaRoot.hidden=false;
    const data=v.rows.filter(r=>!r.key.startsWith('@'));
    const q=normal(v.search);const filtered=data.filter(r=>!q||normal(r.key+' '+r.where+' '+r.notes+' '+r.translation).includes(q));
    const pageSize=30,pages=Math.max(1,Math.ceil(filtered.length/pageSize));v.page=Math.min(v.page,pages-1);const view=filtered.slice(v.page*pageSize,(v.page+1)*pageSize);
    const translated=data.filter(r=>r.translation.trim()).length;
    const mismatches=data.filter(r=>r.translation.trim()&&codeVars(r.key)!==codeVars(r.translation)).length;
    virgulaRoot.innerHTML=`<div class="workspace-top"><div><span class="status-pill ok">CSV reconocido</span><h2>Traducción de Vírgula</h2><p class="small-muted">${escapeHtml(v.fileName)}</p></div><div class="workspace-actions"><button class="button secondary" id="virgulaCsvExport">Exportar CSV</button><button class="button secondary" id="virgulaJsonExport">Generar JSON</button><button class="button primary" id="virgulaShareJson">Compartir JSON</button></div></div>
      <div class="progress-row"><strong>${translated}/${data.length} textos traducidos</strong><span class="tag">${Math.round(translated/Math.max(1,data.length)*100)}% de avance</span><span class="tag ${mismatches?'mismatch':'match'}">${mismatches} variables por revisar</span></div>
      <div class="subsection"><h3>Datos de la traducción</h3><div class="form-grid">${[['codigo','Código (ej. hch)'],['nombre','Nombre en la lengua'],['nombre_es','Nombre en español'],['variante','Variante o región'],['formato_fechas','Formato regional'],['traductores','Quién tradujo'],['avala','Quién revisó o avala'],['licencia','Licencia'],['contacto','Contacto'],['version','Versión']].map(([k,l])=>`<label>${l}<input data-vmeta="${k}" value="${escapeHtml(v.meta[k]||'')}"></label>`).join('')}</div></div>
      <div class="table-meta"><div><strong>${filtered.length}</strong> textos en esta búsqueda</div><label>Buscar texto o sección<input id="virgulaSearch" type="search" value="${escapeHtml(v.search)}" placeholder="Buscar…"></label></div>
      <div class="data-table-wrap"><table class="data-table"><thead><tr><th>Texto original en español</th><th>Traducción</th><th>Dónde aparece</th><th>Notas</th></tr></thead><tbody>${view.map((r)=>{const index=v.rows.indexOf(r);const invalid=r.translation.trim()&&codeVars(r.key)!==codeVars(r.translation);return `<tr><td>${escapeHtml(r.key)}${invalid?'<br><span class="tag mismatch">Revisar variables</span>':''}</td><td><textarea rows="2" data-vrow="${index}" data-vfield="translation">${escapeHtml(r.translation)}</textarea></td><td>${escapeHtml(r.where)}</td><td>${escapeHtml(r.notes)}</td></tr>`;}).join('')}</tbody></table></div>
      <div class="pager"><button class="button ghost" id="virgulaPrev" ${v.page===0?'disabled':''}>Anterior</button><span class="small-muted">Página ${v.page+1} de ${pages}</span><button class="button ghost" id="virgulaNext" ${v.page>=pages-1?'disabled':''}>Siguiente</button></div>
      <p class="note">Las claves de <code>texto_original</code> se conservan exactamente. Si una clave contiene variables como <code>{nombre}</code> o <code>{n}</code>, la traducción debe conservarlas. Para llevar el CSV a una hoja de cálculo, impórtalo indicando que las columnas son texto; así evitas que grafías que comienzan con <code>+</code>, <code>-</code> o <code>=</code> se interpreten como fórmulas.</p>`;
    virgulaRoot.querySelectorAll('[data-vmeta]').forEach(el=>{
      el.addEventListener('input',()=>{const key='@'+el.dataset.vmeta;v.meta[el.dataset.vmeta]=el.value;const row=v.rows.find(r=>r.key===key);if(row)row.translation=el.value;v.dirty=true;queueWorkspaceSave();});
    });
    virgulaRoot.querySelectorAll('[data-vrow]').forEach(el=>{
      el.addEventListener('input',()=>{v.rows[Number(el.dataset.vrow)][el.dataset.vfield]=el.value;v.dirty=true;queueWorkspaceSave();});
      el.addEventListener('change',()=>renderVirgula());
    });
    attachHistoryInputs(virgulaRoot,'[data-vrow]','Traducción modificada');
    attachHistoryInputs(virgulaRoot,'[data-vmeta]','Metadato de lengua modificado');
    $('virgulaSearch').oninput=e=>{v.search=e.target.value;v.page=0;const n=e.target.selectionStart;renderVirgula();$('virgulaSearch').focus();try{$('virgulaSearch').setSelectionRange(n,n);}catch(_){}};
    $('virgulaPrev').onclick=()=>{v.page=Math.max(0,v.page-1);renderVirgula();};$('virgulaNext').onclick=()=>{v.page++;renderVirgula();};
    $('virgulaCsvExport').onclick=()=>exportVirgulaCsv(false);$('virgulaJsonExport').onclick=()=>exportVirgulaJson(false);$('virgulaShareJson').onclick=()=>exportVirgulaJson(true);
  }
  function buildVirgulaCSV(v) { return csvEncode([v.headers,...v.rows.map(r=>v.headers.map(h=>h==='texto_original'?r.key:h==='traduccion'?r.translation:h==='donde_aparece'?r.where:r.notes))]); }
  async function exportVirgulaCsv(share) { const v=state.virgula;if(!v)return;const f=downloadText(buildVirgulaCSV(v),`virgula-traduccion-${slug(v.meta.codigo||'idioma')}.csv`,'text/csv;charset=utf-8');if(share)await shareFile(f);else downloadFile(f); }
  function buildVirgulaPackage(v) {
    const m=v.meta;const codigo=String(m.codigo??'').trim();if(!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(codigo)||codigo.toLowerCase()==='es')throw new Error('Indica un código de lengua válido; el español ya viene incluido en Vírgula.');
    if(!String(m.nombre??'').trim())throw new Error('Falta el nombre de la lengua.');
    const textos={},bad=[];
    // Los valores se exportan literalmente. trim() solo decide si el campo está vacío; nunca altera el contenido.
    v.rows.filter(r=>!r.key.startsWith('@')&&String(r.translation??'').trim()!=='').forEach(r=>{if(codeVars(r.key)!==codeVars(r.translation))bad.push(r.key);else textos[r.key]=r.translation;});
    if(bad.length)throw new Error(`Hay ${bad.length} traducción(es) con variables distintas. Corrígelas antes de generar el paquete.`);
    return {formato:'virgula-idioma-1',codigo,nombre:m.nombre,nombreEs:m.nombre_es||'',variante:m.variante||'',locale:m.formato_fechas||'es-MX',traductores:m.traductores||'',avala:m.avala||'',licencia:m.licencia||'AGPL-3.0',contacto:m.contacto||'',version:Math.max(1,parseInt(m.version||'1',10)||1),prueba:false,textos};
  }
  async function exportVirgulaJson(share) { try {const v=state.virgula;if(!v)return;const pkg=buildVirgulaPackage(v);const f=downloadText(JSON.stringify(pkg,null,2),`virgula-idioma-${pkg.codigo}-v${pkg.version}.json`,'application/json;charset=utf-8');if(share)await shareFile(f);else downloadFile(f);toast(`Paquete JSON generado: ${Object.keys(pkg.textos).length} traducciones válidas.`);}catch(e){toast(e.message,'error');} }

  // ───────────────────────────── REVISIÓN DE VÍRGULA ─────────────────────────
  const tracksRoot=$('tracksWorkspace');
  async function openTracksZip(file) {
    try {
      if(file.size>500*1024*1024)throw new Error('El paquete supera el límite inicial de 500 MB. Divide la entrega en paquetes más pequeños.');
      toast('Abriendo paquete de Vírgula…');const sourceBytes=await file.arrayBuffer();const zip=await JSZip.loadAsync(sourceBytes);
      const jsonPath=Object.keys(zip.files).find(p=>/(^|\/)fichas\.json$/i.test(p));if(!jsonPath)throw new Error('El ZIP no contiene fichas.json; no parece un paquete de Vírgula.');
      const root=jsonPath.slice(0,-'fichas.json'.length);const pkg=JSON.parse(await zip.file(jsonPath).async('string'));
      if(!pkg||!/^virgula-paquete-/.test(pkg.formato||'')||!Array.isArray(pkg.grabaciones))throw new Error('fichas.json no corresponde al formato de paquete de Vírgula.');
      await saveBeforeSwitch();
      state.tracks={zip,sourceBytes,root,pkg,fileName:file.name,selected:pkg.grabaciones[0]?.id||'',dirty:false,objectUrls:[]};
      await createWorkspace('tracks',`Vírgula · ${file.name}`,false);
      state.tracks.sourceAssetId=await storeWorkspaceAsset(new Blob([sourceBytes],{type:'application/zip'}),file.name,'application/zip');
      await saveActiveWorkspace(false);renderTracks();setView('tracks');
      const clips=pkg.grabaciones.reduce((n,r)=>n+(r.clips||[]).length,0);toast(`Paquete leído: ${pkg.grabaciones.length} grabación(es) y ${clips} clip(s).`);
    }catch(e){toast(e.message||'No se pudo leer el ZIP.','error');}
  }
  $('tracksZipFile').addEventListener('change',e=>{const f=e.target.files?.[0];if(f)openTracksZip(f);e.target.value='';});
  const expectedFor=(clip,rec)=>{
    const list=rec.listaTrabajo;if(!list||list.tipo!=='elementos'||!Array.isArray(list.elementos))return null;
    if(clip.listaElementoId){const found=list.elementos.findIndex(x=>x.id===clip.listaElementoId);if(found>=0)return {item:list.elementos[found],index:found};}
    if(Number.isInteger(clip.listaIndice)&&list.elementos[clip.listaIndice])return {item:list.elementos[clip.listaIndice],index:clip.listaIndice};
    return null;
  };
  function renderTracks() {
    const t=state.tracks;if(!t)return;tracksRoot.hidden=false;
    (t.objectUrls||[]).forEach(url=>URL.revokeObjectURL(url));t.objectUrls=[];
    const recordings=t.pkg.grabaciones;const rec=recordings.find(r=>r.id===t.selected)||recordings[0];if(!rec){tracksRoot.innerHTML='<div class="empty-state">El paquete no contiene grabaciones.</div>';return;}
    t.selected=rec.id;
    const clips=rec.clips||[];let mapped=0,mismatch=0;
    clips.forEach(c=>{const ex=expectedFor(c,rec);if(ex){mapped++;if(!sameLinguisticText(c.etiqueta,ex.item.texto))mismatch++;}});
    tracksRoot.innerHTML=`<div class="workspace-top"><div><span class="status-pill ok">Paquete de Vírgula reconocido</span><h2>Revisión de clips</h2><p class="small-muted">${escapeHtml(t.fileName)} · ${recordings.length} grabación(es)</p></div><div class="workspace-actions"><button class="button primary" id="tracksExport">Exportar ZIP corregido</button><button class="button secondary" id="tracksShare">Compartir ZIP corregido</button></div></div>
      <div class="form-grid"><label>Grabación<select id="trackRecording">${recordings.map(r=>`<option value="${escapeHtml(r.id)}" ${r.id===rec.id?'selected':''}>${escapeHtml(r.ficha?.titulo||r.id)}</option>`).join('')}</select></label><div class="note">${escapeHtml(rec.ficha?.titulo||'')} · ${clips.length} clips · ${mapped} con referencia a lista · ${mismatch} discrepancias.</div></div>
      ${rec.listaTrabajo?`<div class="panel-lite"><strong>Lista de trabajo: ${escapeHtml(rec.listaTrabajo.nombre||'')}</strong><p class="small-muted">Puedes asignar nuevamente un elemento de la lista a cada clip. La revisión contrasta la etiqueta con la lista y requiere escuchar el audio para confirmar que la grabación corresponda realmente.</p></div>`:'<div class="message warning">Esta grabación no incluye una lista de trabajo. Puedes revisar y corregir manualmente las etiquetas, pero no hay una referencia automática para compararlas.</div>'}
      <div class="clip-list">${clips.map((clip,i)=>{
        const ex=expectedFor(clip,rec);const status=ex?(sameLinguisticText(clip.etiqueta,ex.item.texto)?'match':'mismatch'):'pending';
        const candidates=[clip.archivoWav,clip.archivoOgg].filter(Boolean);const rel=candidates.find(path=>isSafeZipPath(path)&&t.zip.file(t.root+path))||'';const f=rel?t.zip.file(t.root+rel):null;
        const expectedOptions=rec.listaTrabajo?.elementos||[];
        return `<article class="clip-card" data-clip-index="${i}"><div><div class="clip-title"><strong>Clip ${escapeHtml(clip.n??i+1)} · ${escapeHtml(clip.etiqueta||'Sin etiqueta')}</strong><span class="tag ${status}">${status==='match'?'Coincide con la lista':status==='mismatch'?'Revisar asignación':'Sin vínculo de lista'}</span></div><p class="clip-meta">${escapeHtml(clip.texto||'Sin transcripción')} ${clip.traduccion?`· ${escapeHtml(clip.traduccion)}`:''}</p><label>Etiqueta asignada<input type="text" data-clip-label="${i}" value="${escapeHtml(clip.etiqueta||'')}" placeholder="Palabra o expresión"></label><label>Elemento esperado<select data-clip-element="${i}"><option value="">Sin asignación de lista</option>${expectedOptions.map((el,idx)=>`<option value="${idx}" ${(ex&&ex.index===idx)?'selected':''}>${escapeHtml(el.texto)}</option>`).join('')}</select></label></div><div>${f?`<audio controls preload="none" data-audio-path="${escapeHtml(t.root+rel)}" data-audio-type="${rel.toLowerCase().endsWith('.ogg')?'audio/ogg':'audio/wav'}"></audio>`:'<p class="small-muted">No se encontró un archivo de audio para este clip en el ZIP.</p>'}<p class="small-muted">${escapeHtml(rel||'Sin ruta de audio')}</p></div></article>`;
      }).join('')||'<div class="empty-state">Esta grabación no contiene clips.</div>'}</div>
      <p class="note">Cambiar la etiqueta actualiza los metadatos y el nombre del archivo de clip al exportar. No modifica el contenido del audio. Escucha cada clip antes de confirmar una corrección.</p>`;
    // Los audios se descomprimen solo para la grabación visible.
    tracksRoot.querySelectorAll('audio[data-audio-path]').forEach(async a=>{try{const zf=t.zip.file(a.dataset.audioPath);if(!zf)return;const bytes=await zf.async('uint8array');const url=URL.createObjectURL(new Blob([bytes],{type:a.dataset.audioType||'application/octet-stream'}));t.objectUrls.push(url);a.src=url;}catch(_){a.insertAdjacentText('afterend',' No se pudo cargar el audio.');}});
    $('trackRecording').onchange=e=>{t.selected=e.target.value;renderTracks();};
    tracksRoot.querySelectorAll('[data-clip-label]').forEach(input=>{
      input.addEventListener('input',e=>{clips[Number(e.target.dataset.clipLabel)].etiqueta=e.target.value;t.dirty=true;queueWorkspaceSave();});
      input.addEventListener('change',()=>renderTracks());
    });
    tracksRoot.querySelectorAll('[data-clip-element]').forEach(sel=>sel.onchange=e=>{
      const i=Number(e.target.dataset.clipElement);const c=clips[i];const idx=e.target.value===''?-1:Number(e.target.value);
      if(idx>=0){const item=rec.listaTrabajo.elementos[idx];c.listaElementoId=item.id;c.listaIndice=idx;c.etiqueta=item.texto;}
      else {delete c.listaElementoId;delete c.listaIndice;}
      t.dirty=true;queueWorkspaceSave();renderTracks();
    });
    attachHistoryInputs(tracksRoot,'[data-clip-label]','Etiqueta de clip modificada');
    attachHistoryInputs(tracksRoot,'[data-clip-element]','Asignación de clip modificada');
    $('tracksExport').onclick=()=>exportTracksZip(false);$('tracksShare').onclick=()=>exportTracksZip(true);
  }
  function clipSafeName(label,n){return slug(label||`clip ${n}`).slice(0,60)||`clip ${n}`;}
  async function exportTracksZip(share) {
    const t=state.tracks;if(!t)return;
    try {
      // Siempre se reconstruye desde los bytes originales; exportar dos veces no duplica ni pierde clips.
      const zip=await JSZip.loadAsync(t.sourceBytes);
      const pkg=JSON.parse(JSON.stringify(t.pkg));
      for(const rec of pkg.grabaciones){
        for(const clip of (rec.clips||[])){
          for(const extKey of ['archivoWav','archivoOgg']){
            const oldRel=clip[extKey];if(!oldRel)continue;
            if(!isSafeZipPath(oldRel))throw new Error(`La ruta de clip no es segura: ${oldRel}`);
            const oldPath=t.root+oldRel;const oldFile=zip.file(oldPath);if(!oldFile)continue;
            const ext=(String(oldRel).split('.').pop()||'bin').toLowerCase();
            const folder=String(oldRel).includes('/')?String(oldRel).slice(0,String(oldRel).lastIndexOf('/')+1):'clips/';
            const newRel=`${folder}${clipSafeName(clip.etiqueta,clip.n)}__${slug(rec.id)}-${String(clip.n??0).padStart(2,'0')}.${ext}`;
            const newPath=t.root+newRel;
            if(newPath!==oldPath){const bytes=await oldFile.async('uint8array');zip.file(newPath,bytes);zip.remove(oldPath);}
            clip[extKey]=newRel;
          }
        }
      }
      const jsonPath=t.root+'fichas.json';zip.file(jsonPath,JSON.stringify(pkg,null,1));
      const csvPath=Object.keys(zip.files).find(p=>p===t.root+'clips.csv'||p.endsWith('/clips.csv')||p==='clips.csv');
      if(csvPath){
        const rows=csvParse(await zip.file(csvPath).async('string'),',');const headers=rows.shift()||[];const col=Object.fromEntries(headers.map((h,i)=>[h,i]));
        const fields=['codigo_grabacion','clip','etiqueta','archivo_wav','archivo_ogg','lista_elemento_id','lista_indice'];
        for(const field of fields)if(col[field]===undefined)throw new Error(`clips.csv no contiene la columna ${field}. El paquete no se modificó.`);
        for(const rec of pkg.grabaciones)for(const clip of (rec.clips||[])){
          const row=rows.find(r=>r[col.codigo_grabacion]===rec.id&&String(r[col.clip])===String(clip.n));
          if(row){row[col.etiqueta]=clip.etiqueta||'';row[col.archivo_wav]=clip.archivoWav||'';row[col.archivo_ogg]=clip.archivoOgg||'';row[col.lista_elemento_id]=clip.listaElementoId||'';row[col.lista_indice]=Number.isInteger(clip.listaIndice)?String(clip.listaIndice+1):'';}
        }
        zip.file(csvPath,csvEncode([headers,...rows]));
      }
      zip.file(t.root+'REVISION_TANIUK_LAB.txt','Paquete revisado con Taniuk Lab 0.3.5.\r\nSe actualizaron etiquetas y referencias de clips. Los audios originales no fueron procesados ni alterados.\r\n');
      const blob=await zip.generateAsync({type:'blob',mimeType:'application/zip',compression:'DEFLATE',compressionOptions:{level:4}});
      const f=blobFile(blob,`${slug(t.fileName.replace(/\.zip$/i,''))}-revisado.zip`,'application/zip');
      if(share)await shareFile(f,{title:'Paquete de Vírgula revisado'});else downloadFile(f);
      toast('ZIP revisado y preparado. La exportación conserva el paquete original y aplica las correcciones en una copia.');
    }catch(e){toast(`No se pudo reconstruir el ZIP: ${e.message}`,'error');}
  }

  // ───────────────────────────── PROYECTOS PROPIOS ───────────────────────────
  const projectEditor=$('projectEditor');
  $('projectTextFile').addEventListener('change',async e=>{const f=e.target.files?.[0];if(f)$('projectSource').value=await f.text();e.target.value='';});
  $('projectPackageFile').addEventListener('change',async e=>{const f=e.target.files?.[0];if(f)await openTlabPackage(f,'project');e.target.value='';});
  $('buildSegments').onclick=async()=>{
    const source=$('projectSource').value;if(!source.trim()){toast('Escribe o importa un texto de origen.','warning');return;}
    await saveBeforeSwitch();
    const kind=$('projectKind').value;const lines=source.replace(/\r/g,'').split('\n');
    const sourceLanguage=$('sourceLanguage').value.trim()||'Lengua de origen';
    const targetLanguage=$('targetLanguage').value.trim()||'Lengua de traducción';
    state.project={id:makeId('ling'),kind,name:$('projectName').value.trim()||'Proyecto lingüístico',sourceLanguage,targetLanguages:[targetLanguage],segments:lines.map((line,i)=>({id:`s-${i+1}`,source:line,translations:{[targetLanguage]:''}})),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
    await createWorkspace('project',state.project.name,false);renderProject();queueWorkspaceSave();toast('Proyecto creado. Se guardará automáticamente mientras trabajas.');
  };
  function normalizeProject(p){
    const copy=JSON.parse(JSON.stringify(p||{}));
    copy.id=copy.id||`p-${Date.now()}`;copy.name=copy.name||'Proyecto lingüístico';copy.kind=copy.kind||'list';
    copy.sourceLanguage=copy.sourceLanguage||'Lengua de origen';
    if(!Array.isArray(copy.targetLanguages)||!copy.targetLanguages.length)copy.targetLanguages=[copy.targetLanguage||'Lengua de traducción'];
    copy.segments=(copy.segments||[]).map((seg,i)=>({id:seg.id||`s-${i+1}`,source:seg.source??'',translations:seg.translations&&typeof seg.translations==='object'?seg.translations:{[copy.targetLanguages[0]]:seg.target||''}}));
    copy.targetLanguages.forEach(lang=>copy.segments.forEach(seg=>{if(!(lang in seg.translations))seg.translations[lang]='';}));
    copy.createdAt=copy.createdAt||new Date().toISOString();copy.updatedAt=new Date().toISOString();
    return copy;
  }
  function renderProject(){
    const p=state.project;if(!p)return;projectEditor.hidden=false;
    const safeName=escapeHtml(p.name);
    projectEditor.innerHTML=`<div class="workspace-top"><div><span class="status-pill">Proyecto independiente</span><h2>${safeName}</h2><p class="small-muted">${escapeHtml(p.sourceLanguage)} · ${p.segments.length} unidades · ${p.targetLanguages.length} lengua(s) de trabajo</p></div><div class="workspace-actions"><button class="button secondary" id="projectSave">Guardar en este dispositivo</button><button class="button secondary" id="projectCsv">Exportar CSV</button><button class="button secondary" id="projectDownloadZip">Descargar proyecto TLAB</button><button class="button primary" id="projectShareZip">Compartir proyecto</button></div></div>
      <div class="project-sticky-actions" aria-label="Acciones rápidas del proyecto"><button class="button primary" id="projectAddSegmentFloat">＋ Agregar unidad</button></div>
      <div class="language-manager"><strong>Lenguas de traducción</strong><div class="language-chips">${p.targetLanguages.map(lang=>`<span class="tag">${escapeHtml(lang)}</span>`).join('')}</div><p class="project-language-note"><strong>Lengua</strong> es el idioma al que se traducirá el contenido. <strong>Unidad</strong> es cada palabra, expresión, frase o fragmento que se trabaja por separado.</p><div class="toolbar"><input id="projectNewLanguage" type="text" placeholder="Agregar otra lengua"><button class="button ghost" id="addProjectLanguage">＋ Agregar lengua</button><button class="button ghost" id="addProjectSegment">＋ Agregar unidad</button></div></div>
      <details class="reuse-panel"><summary>Reutilizar traducciones de otro proyecto</summary><p class="small-muted">Busca coincidencias exactas del texto de origen. Solo se rellenan celdas vacías; nunca se sobrescribe el proyecto de origen. Las coincidencias ambiguas se excluyen para evitar asignaciones dudosas.</p><div class="form-grid"><label>Proyecto de origen<select id="reuseSourceProject"><option value="">Selecciona un proyecto</option></select></label><label>Lengua de destino de origen<select id="reuseSourceLanguage"><option value="">Selecciona una lengua</option></select></label><label>Lengua que se completará aquí<select id="reuseTargetLanguage">${p.targetLanguages.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('')}</select></label></div><div class="toolbar"><button class="button secondary" id="reusePreview">Buscar coincidencias</button><button class="button primary" id="reuseApply" disabled>Importar coincidencias</button></div><div id="reusePreviewResult" class="note" aria-live="polite"></div></details>
      <div class="toolbar export-options"><label>Exportar una lengua<select id="projectExportLanguage">${p.targetLanguages.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('')}</select></label><button class="button secondary" id="projectExportLanguageBtn">Exportar columna CSV</button></div>
      <div class="toolbar export-options"><label><input type="checkbox" id="zipProjectCsv" checked> Tabla de correspondencias CSV</label><label><input type="checkbox" id="zipProjectOriginal" checked> Texto original</label><label><input type="checkbox" id="zipProjectTranslations" checked> Textos traducidos</label></div>
      <div class="segment-list">${p.segments.map((seg,i)=>`<div class="segment-row project-segment"><span class="segment-no">UNIDAD ${i+1}</span><label>${escapeHtml(p.sourceLanguage)}<textarea rows="2" data-segment="${i}" data-side="source">${escapeHtml(seg.source)}</textarea></label>${p.targetLanguages.map(lang=>`<label>${escapeHtml(lang)}<textarea rows="2" data-segment="${i}" data-language="${escapeHtml(lang)}">${escapeHtml(seg.translations[lang]||'')}</textarea></label>`).join('')}</div>`).join('')}</div>
      <p class="note">Cada unidad puede ser una palabra, expresión, frase, párrafo o verso. Se conserva el orden, los saltos de línea y las grafías. Los CSV se codifican en UTF-8 con BOM; al abrirlos en una hoja de cálculo, impórtalos como texto para evitar que valores iniciales como <code>+ki</code> se interpreten como fórmulas.</p>`;
    projectEditor.querySelectorAll('[data-segment]').forEach(el=>el.oninput=e=>{const i=Number(e.target.dataset.segment),seg=p.segments[i];if(e.target.dataset.side==='source')seg.source=e.target.value;else seg.translations[e.target.dataset.language]=e.target.value;queueWorkspaceSave();});
    attachHistoryInputs(projectEditor,'[data-segment]','Unidad lingüística modificada');
    const addProjectSegment=()=>{
      const before=captureWorkspaceSnapshot();
      const item={id:makeId('seg'),source:'',translations:{}};
      p.targetLanguages.forEach(l=>item.translations[l]='');
      p.segments.push(item);
      recordWorkspaceMutation(before,'Unidad agregada');
      renderProject();
      requestAnimationFrame(()=>{
        const fields=projectEditor.querySelectorAll('[data-segment]');
        const lastSource=[...fields].reverse().find(el=>el.dataset.side==='source');
        lastSource?.focus({preventScroll:true});
        lastSource?.scrollIntoView({behavior:'smooth',block:'center'});
      });
    };
    $('addProjectSegment').onclick=addProjectSegment;
    $('projectAddSegmentFloat').onclick=addProjectSegment;
    $('addProjectLanguage').onclick=()=>{const lang=$('projectNewLanguage').value;if(!lang.trim())return toast('Escribe el nombre de la lengua.','warning');if(p.targetLanguages.some(x=>normal(x)===normal(lang)))return toast('Esa lengua ya está agregada.','warning');const before=captureWorkspaceSnapshot();p.targetLanguages.push(lang);p.segments.forEach(seg=>seg.translations[lang]='');recordWorkspaceMutation(before,'Lengua agregada');renderProject();};
    $('projectSave').onclick=async()=>{await saveActiveWorkspace(true);};
    $('projectCsv').onclick=()=>downloadFile(projectCsvFile(p));
    $('projectExportLanguageBtn').onclick=()=>downloadFile(projectLanguageCsvFile(p,$('projectExportLanguage').value));
    $('projectDownloadZip').onclick=()=>buildProjectZip(false);
    setupTranslationReuse(p);
    $('projectShareZip').onclick=()=>buildProjectZip(true);
  }
  async function setupTranslationReuse(project){
    const projectSelect=$('reuseSourceProject'),langSelect=$('reuseSourceLanguage'),previewBtn=$('reusePreview'),applyBtn=$('reuseApply'),result=$('reusePreviewResult');
    if(!projectSelect||!window.TaniukStorage)return;
    const records=(await TaniukStorage.listWorkspaces()).filter(r=>r.workspaceType==='project'&&r.id!==state.workspace?.id&&r.data?.segments);
    projectSelect.innerHTML='<option value="">Selecciona un proyecto</option>'+records.map(r=>`<option value="${escapeHtml(r.id)}">${escapeHtml(r.name||'Proyecto')} · ${escapeHtml(new Date(r.updatedAt||r.createdAt||Date.now()).toLocaleDateString('es-MX'))}</option>`).join('');
    function fillLanguages(){const rec=records.find(x=>x.id===projectSelect.value);const source=rec?.data?.targetLanguages||[];langSelect.innerHTML='<option value="">Selecciona una lengua</option>'+source.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('');result.textContent='';applyBtn.disabled=true;}
    projectSelect.onchange=fillLanguages;fillLanguages();
    let matches=[];
    previewBtn.onclick=()=>{
      const rec=records.find(x=>x.id===projectSelect.value);const sourceLang=langSelect.value;const targetLang=$('reuseTargetLanguage').value;
      if(!rec||!sourceLang||!targetLang){result.textContent='Selecciona el proyecto y las dos lenguas para comparar.';return;}
      const sourceProject=normalizeProject(rec.data);
      if(normal(sourceProject.sourceLanguage)!==normal(project.sourceLanguage)){result.textContent=`No se puede importar automáticamente: la lengua de origen del proyecto seleccionado (${sourceProject.sourceLanguage}) no coincide con la de este proyecto (${project.sourceLanguage}).`;applyBtn.disabled=true;return;}
      const keyOf=value=>String(value??'').normalize('NFC');
      const sourceMap=new Map(),ambiguous=new Set();
      sourceProject.segments.forEach(seg=>{
        const key=keyOf(seg.source);const translated=String(seg.translations[sourceLang]??'');if(!key||!translated.trim())return;
        if(!sourceMap.has(key))sourceMap.set(key,translated);else if(sourceMap.get(key)!==translated)ambiguous.add(key);
      });
      matches=[];let already=0,notFound=0,amb=0;
      project.segments.forEach((seg,index)=>{
        if(String(seg.translations[targetLang]??'').trim()){already++;return;}
        const key=keyOf(seg.source);if(ambiguous.has(key)){amb++;return;}
        if(sourceMap.has(key))matches.push({index,value:sourceMap.get(key)});else notFound++;
      });
      result.textContent=`${matches.length} coincidencia(s) disponibles; ${already} unidad(es) ya tenían traducción; ${notFound} sin coincidencia; ${amb} coincidencia(s) ambiguas excluidas.`;
      applyBtn.disabled=!matches.length;
    };
    applyBtn.onclick=()=>{
      if(!matches.length)return;const targetLang=$('reuseTargetLanguage').value;const before=captureWorkspaceSnapshot();
      matches.forEach(m=>{const seg=project.segments[m.index];if(!String(seg.translations[targetLang]??'').trim())seg.translations[targetLang]=m.value;});
      const count=matches.length;matches=[];recordWorkspaceMutation(before,'Traducciones recuperadas de otro proyecto');renderProject();toast(`${count} traducción(es) importadas. El proyecto de origen no se modificó.`);
    };
  }
  function projectLanguageCsvFile(p,language){
    if(!p.targetLanguages.includes(language))throw new Error('La lengua seleccionada ya no pertenece al proyecto.');
    return downloadText(csvEncode([['orden','original',language],...p.segments.map((seg,i)=>[i+1,seg.source,seg.translations[language]??''])]),`${slug(p.name)}-${slug(language)}.csv`,'text/csv;charset=utf-8');
  }
  function projectJson(p){return {format:'taniuk-lab-project',schemaVersion:1,id:p.id,name:p.name,kind:p.kind,sourceLanguage:p.sourceLanguage,targetLanguages:[...p.targetLanguages],segments:p.segments.map(s=>({id:s.id,source:s.source,translations:{...s.translations}})),createdAt:p.createdAt,updatedAt:p.updatedAt};}
  function projectCsvFile(p){const headers=['orden','original',...p.targetLanguages.map((l,i)=>`traduccion_${i+1}_${slug(l).replace(/\W+/g,'_').toLowerCase()}`)];return downloadText(csvEncode([headers,...p.segments.map((seg,i)=>[i+1,seg.source,...p.targetLanguages.map(l=>seg.translations[l]||'')])]),`${slug(p.name)}-correspondencias.csv`,'text/csv;charset=utf-8');}
  async function saveProjectLocal(showToast=false){
    if(!state.project)return;
    if(!state.workspace||state.workspace.workspaceType!=='project')await createWorkspace('project',state.project.name,false);
    if(showToast)return saveActiveWorkspace(true);
    queueWorkspaceSave();
  }
  async function renderSavedProjects(){ return renderWorkspaceLibrary(false); }
  async function buildProjectZip(share){
    const p=normalizeProject(state.project);if(!p)return;const z=new JSZip();const base=slug(p.name);const files=['project.json','LEEME.txt'];
    z.file('project.json',JSON.stringify(projectJson(p),null,2));
    if($('zipProjectCsv').checked){z.file('exports/correspondencias.csv',csvEncode([['orden','original',...p.targetLanguages],...p.segments.map((seg,i)=>[i+1,seg.source,...p.targetLanguages.map(l=>seg.translations[l]||'')])]));files.push('exports/correspondencias.csv');}
    if($('zipProjectOriginal').checked){z.file('exports/original.txt',p.segments.map(seg=>seg.source).join('\n'));files.push('exports/original.txt');}
    if($('zipProjectTranslations').checked)for(let i=0;i<p.targetLanguages.length;i++){const lang=p.targetLanguages[i];const path=`exports/${String(i+1).padStart(2,'0')}-${slug(lang)}.txt`;z.file(path,p.segments.map(seg=>seg.translations[lang]||'').join('\n'));files.push(path);}
    z.file('LEEME.txt',`Proyecto lingüístico: ${p.name}\nFormato: Taniuk Lab Project Package v1\nLengua de origen: ${p.sourceLanguage}\nLenguas de traducción: ${p.targetLanguages.join(', ')}\nUnidades: ${p.segments.length}\n\nEl archivo project.json conserva las unidades y sus relaciones.\n`);
    const manifest={format:'taniuk-lab-package',schemaVersion:1,contentType:'linguistic-project',id:p.id,name:p.name,createdAt:p.createdAt,exportedAt:new Date().toISOString(),files};
    z.file('manifest.json',JSON.stringify(manifest,null,2));
    const blob=await z.generateAsync({type:'blob',mimeType:'application/zip',compression:'DEFLATE',compressionOptions:{level:5}});const f=blobFile(blob,`${base}.tlab.zip`,'application/zip');if(share)await shareFile(f,{title:'Proyecto de Taniuk Lab'});else downloadFile(f);
  }
  async function openTlabPackage(file,expectedKind){
    try{
      if(file.size>250*1024*1024)throw new Error('El paquete TLAB supera el límite de 250 MB.');
      const zip=await JSZip.loadAsync(file);const mf=zip.file('manifest.json');if(!mf)throw new Error('El archivo no contiene manifest.json; no es un paquete TLAB reconocido.');
      const manifest=JSON.parse(await mf.async('string'));if(manifest.format!=='taniuk-lab-package'||manifest.schemaVersion!==1)throw new Error('El formato o la versión del paquete TLAB no son compatibles.');
      if(expectedKind==='project'&&manifest.contentType!=='linguistic-project')throw new Error('Este paquete no contiene un proyecto de listas o textos.');
      if(expectedKind==='concept'&&manifest.contentType!=='concept-record')throw new Error('Este paquete no contiene un registro de concepto.');
      if(manifest.contentType==='linguistic-project'){
        const jf=zip.file('project.json');if(!jf)throw new Error('Falta project.json.');await saveBeforeSwitch();state.project=normalizeProject(JSON.parse(await jf.async('string')));await createWorkspace('project',state.project.name,false);renderProject();setView('projects');await saveActiveWorkspace(false);toast('Proyecto TLAB importado como una sesión independiente.');return;
      }
      if(manifest.contentType==='concept-record'){
        const jf=zip.file('concept.json');if(!jf)throw new Error('Falta concept.json.');const data=JSON.parse(await jf.async('string'));
        const existing=[];for(const [path,entry] of Object.entries(zip.files)){if(entry.dir||path==='manifest.json'||path==='concept.json'||path==='LEEME.txt')continue;if(!isSafeZipPath(path))throw new Error(`El paquete contiene una ruta no segura: ${path}`);existing.push({path,bytes:await entry.async('uint8array')});}
        await saveBeforeSwitch();state.concept={...data,existingFiles:existing,pendingImages:[],pendingFiles:[],pendingExpressionAudio:{}};$('resourceName').value=data.name||'';$('resourceGeneralNotes').value=data.notes||'';$('resourceLinks').value=(data.links||[]).join('\n');
        await createWorkspace('concept',data.name||'Concepto multimedia',false);renderConceptExpressions(data.expressions||[]);renderConceptExistingFiles();setView('resources');queueWorkspaceSave();toast('Registro de concepto importado como una sesión independiente.');return;
      }
      throw new Error('El contenido de este paquete TLAB todavía no es compatible con esta versión.');
    }catch(e){toast(`No se pudo abrir el paquete: ${e.message}`,'error');}
  }
  async function loadSavedProjectOnStart(){
    try{
      const old=await TaniukStorage.list();
      for(const rec of old.filter(x=>x.kind==='linguistic-project')){
        const p=normalizeProject(rec.data||{});
        await TaniukStorage.save({id:`ws-${p.id}`,kind:'workspace',workspaceType:'project',schemaVersion:1,name:p.name,createdAt:p.createdAt,data:projectJson(p),undoStack:[],redoStack:[]});
        await TaniukStorage.remove(rec.id);
      }
      const legacy=localStorage.getItem('taniuklab.project');if(legacy){const p=normalizeProject(JSON.parse(legacy));await TaniukStorage.save({id:`ws-${p.id}`,kind:'workspace',workspaceType:'project',schemaVersion:1,name:p.name,createdAt:p.createdAt,data:projectJson(p),undoStack:[],redoStack:[]});localStorage.removeItem('taniuklab.project');}
      await renderWorkspaceLibrary();
    }catch(e){await renderWorkspaceLibrary();}
  }
  loadSavedProjectOnStart();

  // ───────────────────────────── PROCESAMIENTO DE AUDIO ──────────────────────
  async function loadAudioFile(file,createSession=true){
    if(createSession)await saveBeforeSwitch();
    const a=state.audio;a.file=file;a.buffer=null;if(createSession){a.sourceAssetId=null;a.processedAssetId=null;}
    if(a.url)URL.revokeObjectURL(a.url);if(a.processedUrl)URL.revokeObjectURL(a.processedUrl);a.url=URL.createObjectURL(file);a.processed=null;a.processedUrl=null;
    $('audioOriginal').src=a.url;$('audioProcessed').removeAttribute('src');$('audioFileName').textContent=`${file.name} · ${(file.size/1048576).toFixed(2)} MB`;$('audioProcessedLabel').textContent='Todavía no se ha generado una versión procesada.';$('processAudio').disabled=false;$('shareProcessed').disabled=true;
    try{const ctx=new (window.AudioContext||window.webkitAudioContext)();a.buffer=await ctx.decodeAudioData(await file.arrayBuffer());await ctx.close();toast('Audio cargado y listo para procesar.');}catch(err){toast('El navegador no pudo decodificar este audio. Prueba con WAV, MP3, OGG o M4A.','error');}
    if(createSession){await createWorkspace('audio',`Audio · ${file.name}`,false);a.sourceAssetId=await storeWorkspaceAsset(file,file.name,file.type||'application/octet-stream');a.processedAssetId=null;await saveActiveWorkspace(false);}
  }
  $('audioFile').addEventListener('change',async e=>{const f=e.target.files?.[0];if(f)await loadAudioFile(f,true);e.target.value='';});
  [['highpass','highpassValue',' Hz'],['lowpass','lowpassValue',' Hz'],['gain','gainValue',' dB'],['gate','gateValue',' dB']].forEach(([id,out,unit])=>$(id).oninput=e=>{$(out).textContent=e.target.value+unit;queueWorkspaceSave();});
  attachHistoryInputs($('view-audio'),'#highpass, #lowpass, #gain, #gate, #dictationLang, #transcriptText','Ajuste de audio o transcripción');
  $('transcriptText').addEventListener('input',queueWorkspaceSave);

  function encodeWav(buffer){
    const channels=buffer.numberOfChannels,sr=buffer.sampleRate,frames=buffer.length,bytes=2,interleaved=new Int16Array(frames*channels);
    for(let i=0;i<frames;i++)for(let ch=0;ch<channels;ch++){const x=Math.max(-1,Math.min(1,buffer.getChannelData(ch)[i]));interleaved[i*channels+ch]=x<0?x*32768:x*32767;}
    const out=new ArrayBuffer(44+interleaved.byteLength),v=new DataView(out);const write=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
    write(0,'RIFF');v.setUint32(4,36+interleaved.byteLength,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,sr,true);v.setUint32(28,sr*channels*bytes,true);v.setUint16(32,channels*bytes,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,interleaved.byteLength,true);new Uint8Array(out,44).set(new Uint8Array(interleaved.buffer));return new Blob([out],{type:'audio/wav'});
  }
  $('processAudio').onclick=async()=>{
    const a=state.audio;if(!a.buffer)return toast('Primero carga un audio compatible.','warning');
    try{
      $('processAudio').disabled=true;$('processAudio').textContent='Procesando…';
      const input=a.buffer,channels=input.numberOfChannels,OfflineCtx=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OfflineCtx)throw new Error('Este navegador no ofrece procesamiento de audio sin conexión.');const offline=new OfflineCtx(channels,input.length,input.sampleRate),src=offline.createBufferSource();src.buffer=input;
      const hp=offline.createBiquadFilter();hp.type='highpass';hp.frequency.value=Number($('highpass').value);hp.Q.value=.707;
      const lp=offline.createBiquadFilter();lp.type='lowpass';lp.frequency.value=Math.min(Number($('lowpass').value),input.sampleRate*.49);lp.Q.value=.707;
      const gain=offline.createGain();gain.gain.value=Math.pow(10,Number($('gain').value)/20);src.connect(hp);hp.connect(lp);lp.connect(gain);gain.connect(offline.destination);src.start();
      const rendered=await offline.startRendering();
      // Puerta de ruido suave por ventanas de 20 ms; es una atenuación simple, no restauración espectral.
      const threshold=Math.pow(10,Number($('gate').value)/20),windowSize=Math.max(1,Math.round(input.sampleRate*.02));
      let peak=0;
      for(let ch=0;ch<channels;ch++){
        const data=rendered.getChannelData(ch);let prevGain=1;
        for(let start=0;start<data.length;start+=windowSize){const end=Math.min(data.length,start+windowSize);let sum=0;for(let i=start;i<end;i++)sum+=data[i]*data[i];const rms=Math.sqrt(sum/(end-start));const target=rms<threshold?Math.max(.12,rms/Math.max(threshold,1e-7)) :1;
          for(let i=start;i<end;i++){prevGain+=(target-prevGain)*.06;data[i]*=prevGain;peak=Math.max(peak,Math.abs(data[i]));}
        }
      }
      // Normalización de pico moderada para no saturar.
      if(peak>0){const factor=Math.min(2,.89/peak);for(let ch=0;ch<channels;ch++){const data=rendered.getChannelData(ch);for(let i=0;i<data.length;i++)data[i]*=factor;}}
      const wav=encodeWav(rendered);a.processed=wav;if(state.workspace?.workspaceType==='audio'){a.processedAssetId=await storeWorkspaceAsset(wav,`${slug(a.file?.name||'audio')}-procesado.wav`,'audio/wav',a.processedAssetId||null);}if(a.processedUrl)URL.revokeObjectURL(a.processedUrl);a.processedUrl=URL.createObjectURL(wav);$('audioProcessed').src=a.processedUrl;$('audioProcessedLabel').textContent=`WAV procesado · ${(wav.size/1048576).toFixed(2)} MB · ${channels} canal(es) · ${input.sampleRate} Hz`;$('shareProcessed').disabled=false;queueWorkspaceSave();toast('Se generó una copia procesada. El original permanece intacto.');
    }catch(e){toast(`No se pudo procesar el audio: ${e.message}`,'error');}
    finally{$('processAudio').disabled=false;$('processAudio').textContent='Procesar una copia';}
  };
  $('shareProcessed').onclick=async()=>{const a=state.audio;if(!a.processed)return;await shareFile(blobFile(a.processed,`${slug(a.file?.name.replace(/\.[^.]+$/,''))}-procesado.wav`,'audio/wav'));};
  $('downloadTranscript').onclick=()=>{const text=$('transcriptText').value;if(!text.trim())return toast('No hay transcripción para exportar.','warning');downloadFile(downloadText(text,'transcripcion.txt'));};
  $('shareTranscript').onclick=async()=>{const text=$('transcriptText').value;if(!text.trim())return toast('No hay transcripción para compartir.','warning');await shareFile(downloadText(text,'transcripcion.txt'));};
  let recognition=null;
  $('startDictation').onclick=()=>{
    const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Rec)return toast('Este navegador no ofrece dictado por voz. Puedes escribir la transcripción manualmente.','warning');
    try{recognition=new Rec();recognition.lang=$('dictationLang').value.trim()||'es-MX';recognition.continuous=true;recognition.interimResults=true;recognition.onresult=e=>{let final='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)final+=e.results[i][0].transcript+' ';}if(final){$('transcriptText').value+=final;queueWorkspaceSave();}};recognition.onerror=e=>{$('dictationStatus').textContent=`Dictado: ${e.error}.`;};recognition.onend=()=>{$('startDictation').disabled=false;$('stopDictation').disabled=true;};recognition.start();$('startDictation').disabled=true;$('stopDictation').disabled=false;$('dictationStatus').textContent='Dictando desde el micrófono. El navegador puede enviar audio a su servicio de reconocimiento.';}catch(e){toast(e.message,'error');}
  };
  $('stopDictation').onclick=()=>{if(recognition)recognition.stop();};

  // ───────────────────────────── CONCEPTOS Y RECURSOS MULTIMEDIA ─────────────
  let conceptRowSequence=0;
  function addConceptExpression(data={}){
    const id=data.id||`expr-${++conceptRowSequence}`;state.concept.expressions ||= [];
    state.concept.expressions.push({id,language:data.language??'',expression:data.expression??'',description:data.description??'',notes:data.notes??'',audioPath:data.audioPath||'',audioFile:data.audioFile||null});
    renderConceptExpressions(state.concept.expressions);queueWorkspaceSave();
  }
  function renderConceptExpressions(expressions){
    const root=$('conceptExpressions');if(!root)return;
    const items=expressions||state.concept.expressions||[];state.concept.expressions=items.map(x=>({...x}));
    root.innerHTML=items.map((x,i)=>{const pendingAudio=state.concept.pendingExpressionAudio?.[x.id];return `<article class="concept-row" data-concept-row="${i}"><div class="concept-row-head"><strong>Expresión ${i+1}</strong><button class="button ghost" type="button" data-remove-expression="${i}">Quitar</button></div><div class="form-grid"><label>Lengua<input type="text" data-expr-field="language" value="${escapeHtml(x.language)}" placeholder="Ej. Wixárika"></label><label>Palabra o expresión<input type="text" data-expr-field="expression" value="${escapeHtml(x.expression)}" placeholder="Escritura en esa lengua"></label></div><label>Descripción o explicación en esta lengua<textarea rows="2" data-expr-field="description" placeholder="Descripción contextual, si se necesita">${escapeHtml(x.description)}</textarea></label><label>Notas<textarea rows="2" data-expr-field="notes" placeholder="Variante, contexto o comentario">${escapeHtml(x.notes)}</textarea></label><label>Audio de esta expresión<input type="file" data-expr-audio accept="audio/*"></label>${pendingAudio?`<span class="small-muted">Audio pendiente conservado: ${escapeHtml(pendingAudio.name||'archivo de audio')}</span>`:''}${x.audioPath?`<span class="small-muted">Audio importado: ${escapeHtml(x.audioPath)}</span>`:''}</article>`;}).join('')||'<div class="empty-state">Agrega una expresión para comenzar. Un concepto puede tener varias expresiones en una misma lengua.</div>';
    root.querySelectorAll('[data-remove-expression]').forEach(btn=>btn.onclick=async()=>{const before=captureWorkspaceSnapshot();const removed=state.concept.expressions.splice(Number(btn.dataset.removeExpression),1)[0];if(removed?.id)delete state.concept.pendingExpressionAudio?.[removed.id];recordWorkspaceMutation(before,'Expresión eliminada');renderConceptExpressions();});
    root.querySelectorAll('[data-expr-field]').forEach(el=>{
      el.addEventListener('input',()=>{
        const row=el.closest('[data-concept-row]'),i=Number(row?.dataset.conceptRow),field=el.dataset.exprField;
        if(state.concept.expressions[i])state.concept.expressions[i][field]=el.value;
        ensureWorkspaceType('concept',$('resourceName').value||'Concepto multimedia').then(()=>queueWorkspaceSave());
      });
    });
    attachHistoryInputs(root,'[data-expr-field]','Campo de expresión modificado');
    root.querySelectorAll('[data-expr-audio]').forEach((el,i)=>el.addEventListener('change',()=>{const file=el.files?.[0];const expr=state.concept.expressions[i];if(file&&expr){state.concept.pendingExpressionAudio ||= {};state.concept.pendingExpressionAudio[expr.id]=file;queueWorkspaceSave();}}));
  }
  $('addConceptExpression').onclick=async()=>{await ensureWorkspaceType('concept',$('resourceName').value||'Concepto multimedia');const before=captureWorkspaceSnapshot();addConceptExpression();recordWorkspaceMutation(before,'Expresión agregada');};
  $('conceptPackageFile').addEventListener('change',async e=>{const f=e.target.files?.[0];if(f)await openTlabPackage(f,'concept');e.target.value='';});
  $('resourceImage').addEventListener('change',async e=>{
    await ensureWorkspaceType('concept',$('resourceName').value||'Concepto multimedia');state.concept.pendingImages=[...(e.target.files||[])];
    const root=$('resourceImagePreview');root.innerHTML='';
    for(const file of state.concept.pendingImages){const url=URL.createObjectURL(file);const img=document.createElement('img');img.src=url;img.alt=file.name;img.title=file.name;img.className='resource-preview';root.appendChild(img);}
    queueWorkspaceSave();
  });
  $('resourceFiles').addEventListener('change',async e=>{
    await ensureWorkspaceType('concept',$('resourceName').value||'Concepto multimedia');state.concept.pendingFiles=[...(e.target.files||[])];
    const root=$('resourceFilesPreview');root.innerHTML='';
    for(const file of state.concept.pendingFiles){const row=document.createElement('div');row.className='file-preview-row';row.textContent=`${file.name} · ${(file.size/1048576).toFixed(2)} MB`;root.appendChild(row);}
    queueWorkspaceSave();
  });
  ['resourceName','resourceGeneralNotes','resourceLinks'].forEach(id=>$(id).addEventListener('input',()=>{ensureWorkspaceType('concept',$('resourceName').value||'Concepto multimedia').then(()=>{if(id==='resourceName'&&state.workspace)state.workspace.name=$('resourceName').value||'Concepto multimedia';queueWorkspaceSave();});}));
  attachHistoryInputs($('view-resources'),'#resourceName, #resourceGeneralNotes, #resourceLinks','Datos generales del concepto modificados');
  function collectConceptData(){
    const expressions=[...$('conceptExpressions').querySelectorAll('.concept-row')].map((row,i)=>({
      id:state.concept.expressions[i]?.id||`expr-${i+1}`,
      language:row.querySelector('[data-expr-field="language"]')?.value??'',
      expression:row.querySelector('[data-expr-field="expression"]')?.value??'',
      description:row.querySelector('[data-expr-field="description"]')?.value??'',
      notes:row.querySelector('[data-expr-field="notes"]')?.value??'',
      audioFile:state.concept.pendingExpressionAudio?.[state.concept.expressions[i]?.id]||state.concept.expressions[i]?.audioFile||row.querySelector('[data-expr-audio]')?.files?.[0]||null,
      audioPath:state.concept.expressions[i]?.audioPath||''
    }));
    return {id:state.concept.id||`concept-${crypto.randomUUID?crypto.randomUUID():Date.now()}`,format:'taniuk-lab-concept',schemaVersion:1,name:$('resourceName').value.trim(),notes:$('resourceGeneralNotes').value.trim(),links:$('resourceLinks').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),attachments:[...(state.concept.attachments||[])],sharedImages:[...(state.concept.sharedImages||[])],expressions,createdAt:state.concept.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
  }
  function renderConceptExistingFiles(){
    const root=$('resourceStatus');if(!root)return;const files=state.concept.existingFiles||[],images=state.concept.pendingImages||[],attachments=state.concept.pendingFiles||[];
    const pendingAudio=Object.keys(state.concept.pendingExpressionAudio||{}).length;
    const parts=[];
    if(files.length)parts.push(`${files.length} recurso(s) de un paquete anterior se conservarán.`);
    if(images.length)parts.push(`${images.length} imagen(es) nueva(s) pendientes de exportación.`);
    if(attachments.length)parts.push(`${attachments.length} archivo(s) complementario(s) pendientes.`);
    if(pendingAudio)parts.push(`${pendingAudio} audio(s) de expresión conservado(s).`);
    root.textContent=parts.length?parts.join(' '):'Las imágenes y archivos compartidos se incluirán con el concepto; cada audio seguirá ligado a su expresión.';
  }
  async function buildResourcePackage(){
    const concept=collectConceptData();if(!concept.name)throw new Error('Escribe un nombre de referencia para el concepto.');
    if(!concept.expressions.some(x=>x.language||x.expression||x.description))throw new Error('Agrega al menos una expresión o descripción en una lengua.');
    for(const link of concept.links){try{const u=new URL(link);if(!['https:','http:'].includes(u.protocol))throw new Error();}catch(_){throw new Error(`El enlace “${link}” no es una dirección HTTP o HTTPS válida.`);}}
    const zip=new JSZip();const files=new Map();
    for(const item of state.concept.existingFiles||[]){if(!isSafeZipPath(item.path))throw new Error(`La ruta del recurso no es segura: ${item.path}`);files.set(item.path,item.bytes);}
    const images=[...(state.concept.pendingImages||[])];concept.sharedImages=[...(state.concept.sharedImages||[])];
    for(let i=0;i<images.length;i++){const file=images[i];const path=`media/images/${String(concept.sharedImages.length+i+1).padStart(2,'0')}-${slug(file.name)}`;files.set(path,file);concept.sharedImages.push({path,name:file.name,type:file.type});}
    const attachments=[...(state.concept.pendingFiles||[])];concept.attachments=[...(state.concept.attachments||[])];
    for(let i=0;i<attachments.length;i++){const file=attachments[i];const path=`media/files/${String(concept.attachments.length+i+1).padStart(2,'0')}-${slug(file.name)}`;files.set(path,file);concept.attachments.push({path,name:file.name,type:file.type||'application/octet-stream',size:file.size});}
    const totalBytes=[...files.values()].reduce((sum,item)=>sum+(item?.size??item?.byteLength??0),0);
    if(totalBytes>250*1024*1024)throw new Error('Los recursos del concepto superan el límite de 250 MB para este prototipo. Exporta el material en paquetes más pequeños.');
    concept.expressions=concept.expressions.map((expr,i)=>{
      const audio=expr.audioFile||null;
      if(audio){const path=`media/audio/${slug(expr.id)}-${slug(audio.name)}`;files.set(path,audio);expr.audioPath=path;expr.audioName=audio.name;}
      delete expr.audioFile;return expr;
    });
    for(const [path,bytes] of files)zip.file(path,bytes);
    const manifest={format:'taniuk-lab-package',schemaVersion:1,contentType:'concept-record',id:concept.id,name:concept.name,createdAt:concept.createdAt,exportedAt:new Date().toISOString(),files:[...files.keys(),'concept.json','LEEME.txt']};
    zip.file('manifest.json',JSON.stringify(manifest,null,2));zip.file('concept.json',JSON.stringify(concept,null,2));
    // Después de empaquetar, los recursos pasan al conjunto persistente del proyecto; exportar otra vez no duplica adjuntos.
    state.concept.existingFiles=[...files.entries()].map(([path,bytes])=>({path,bytes}));state.concept.pendingImages=[];state.concept.pendingFiles=[];state.concept.pendingExpressionAudio={};
    concept.expressions.forEach((expr,i)=>{const current=state.concept.expressions.find(x=>x.id===expr.id);if(current){current.audioPath=expr.audioPath||current.audioPath;current.audioFile=null;}});
    queueWorkspaceSave();
    zip.file('LEEME.txt',`Registro de concepto: ${concept.name}\nFormato: Taniuk Lab Package v1\nExpresiones: ${concept.expressions.length}\nImágenes compartidas: ${concept.sharedImages.length}\n\nLas imágenes son recursos compartidos del concepto. Cada audio está asociado con una expresión lingüística concreta.\n`);
    return await zip.generateAsync({type:'blob',mimeType:'application/zip',compression:'DEFLATE',compressionOptions:{level:5}});
  }
  $('exportResource').onclick=async()=>{try{await ensureWorkspaceType('concept',$('resourceName').value||'Concepto multimedia');const b=await buildResourcePackage();const f=blobFile(b,`${slug($('resourceName').value)}.tlab.zip`,'application/zip');downloadFile(f);await saveActiveWorkspace(false);toast('Paquete del concepto preparado y sesión guardada.');}catch(e){toast(e.message,'error');}};
  $('shareResource').onclick=async()=>{try{await ensureWorkspaceType('concept',$('resourceName').value||'Concepto multimedia');const b=await buildResourcePackage();const f=blobFile(b,`${slug($('resourceName').value)}.tlab.zip`,'application/zip');await shareFile(f,{title:'Concepto multilingüe de Taniuk Lab'});await saveActiveWorkspace(false);}catch(e){toast(e.message,'error');}};
  addConceptExpression();renderConceptExistingFiles();

  // Instalación PWA y estado de conexión
  const connection=()=>{$('connectionState').innerHTML=navigator.onLine?'<i></i> Con conexión':'<i style="background:#e0b841"></i> Sin conexión';};
  window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();state.deferredInstall=e;$('installBtn').hidden=false;});
  $('installBtn').onclick=async()=>{if(!state.deferredInstall)return;state.deferredInstall.prompt();await state.deferredInstall.userChoice;state.deferredInstall=null;$('installBtn').hidden=true;};
  if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost')) navigator.serviceWorker.register('sw.js').catch(()=>{});

  // Recuperar un proyecto local si se había guardado.
  try{const raw=localStorage.getItem('taniuklab.project');if(raw){const p=JSON.parse(raw);if(p&&Array.isArray(p.segments)){state.project=p;}}}catch(_){ }
})();
