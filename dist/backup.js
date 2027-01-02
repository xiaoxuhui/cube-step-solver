(function(root){
  'use strict';
  const legacyKeys=['cube-step-v1','cube-huge-v1','cube-huge-active'];
  const typeKeys=[...legacyKeys,'cube-types-v1','cube-puzzle-type'];
  const routeKeys=[...typeKeys,'cube-route-library-v1'];
  const keys=[...routeKeys,'cube-compound-v1'];
  function validate(text, normalModel, hugeModel){
    const data=JSON.parse(text);
    if(!data || data.format!=='cube-step-backup' || ![1,2,3,4].includes(data.version) || !data.values || typeof data.values!=='object' || Array.isArray(data.values)) throw Error('存档格式无效');
    const expected=data.version===1?legacyKeys:data.version===2?typeKeys:data.version===3?routeKeys:keys;
    if(Object.keys(data.values).some(k=>!expected.includes(k)) || expected.some(k=>!(k in data.values) || !(data.values[k]===null || typeof data.values[k]==='string'))) throw Error('存档字段无效');
    const normal=data.values['cube-step-v1'], huge=data.values['cube-huge-v1'], active=data.values['cube-huge-active'];
    if(active!==null && active!=='1') throw Error('模式记录无效');
    if(normal!==null){
      const v=JSON.parse(normal),dims=v?.dimensions||[3,3,3];
      if(!Array.isArray(dims)||dims.length!==3||dims.some(n=>!Number.isInteger(n)||n<1||n>200))throw Error('普通魔方尺寸无效');
      const model=new normalModel(dims),allowed=['w','r','g','y','o','b'];
      if(!Array.isArray(v.centers)||v.centers.length!==6||new Set(v.centers).size!==6||v.centers.some(c=>!allowed.includes(c))||!Array.isArray(v.stickers)||v.stickers.length!==model.cells.length||v.stickers.some(c=>c!==null&&c!=='k'&&!allowed.includes(c)))throw Error('普通魔方记录无效');
      if(v.ignoredColors!==undefined&&(typeof v.ignoredColors!=='string'||v.ignoredColors.length!==v.stickers.length||!/^[.wrgyob?]*$/.test(v.ignoredColors)))throw Error('忽略颜色记录无效');
      model.shapeMoves(v.shapePath||[]);
      if(v.history!==null && v.history!==undefined && (!Array.isArray(v.history)||v.history.length>10000||model.knownSolution(model.pack(v.stickers.map(c=>c==='k'?'*':['U','R','F','D','L','B'][v.centers.indexOf(c)]||'?').join(''),v.shapePath||[]),v.history)===null))throw Error('转动记录无效');
    }
    if(huge!==null){
      const v=JSON.parse(huge);if(!v||!v.state)throw Error('超大魔方记录无效');const model=hugeModel.restore(v.state);
      if(v.centers!==undefined && (!Array.isArray(v.centers)||v.centers.length!==6||new Set(v.centers).size!==6||v.centers.some(c=>!['w','r','g','y','o','b'].includes(c))))throw Error('超大魔方配色无效');
      if(v.face!==undefined && !['U','R','F','D','L','B'].includes(v.face))throw Error('超大魔方面无效');
      if(v.row!==undefined || v.col!==undefined)model.checkCell(v.face||'F',v.row??0,v.col??0);
      if(v.prefs!==undefined && (!v.prefs||typeof v.prefs!=='object'||Array.isArray(v.prefs)))throw Error('超大魔方偏好无效');
    }
    if(active==='1' && huge===null)throw Error('缺少超大魔方记录');
    if(data.version>=2){
      const type=data.values['cube-puzzle-type'];if(type!==null&&!['normal','mirror','megaminx','pyraminx','ghost','square',...(data.version>=4?['compound']:[])].includes(type))throw Error('魔方类型无效');
      if(data.values['cube-types-v1']!==null){const types=typeof module!=='undefined'?require('./puzzle-models.js'):root.PuzzleTypes;types.validateStore(data.values['cube-types-v1']);}
      if(type&&type!=='normal'&&type!=='compound'&&(data.values['cube-types-v1']===null||!JSON.parse(data.values['cube-types-v1']).puzzles[type]))throw Error('缺少当前类型的存档');
    }
    if(data.version>=4){const raw=data.values['cube-compound-v1'];if(raw!==null){const C=typeof module!=='undefined'?require('./compound-kinematics.js'):root.CompoundCube;C.validateSave(raw);}if(data.values['cube-puzzle-type']==='compound'&&raw===null)throw Error('缺少多联体存档');}
    if(data.version>=3&&data.values['cube-route-library-v1']!==null){const routes=typeof module!=='undefined'?require('./route-library.js'):root.RouteLibrary;routes.validate(data.values['cube-route-library-v1']);}
    return data.values;
  }
  let exportSerial=0;
  function makeFilename(now=new Date()){
    const pad=(value,length=2)=>String(value).padStart(length,'0'),date=now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate()),time=pad(now.getHours())+pad(now.getMinutes())+pad(now.getSeconds())+'-'+pad(now.getMilliseconds(),3),serial=(++exportSerial).toString(36).padStart(3,'0'),random=root.crypto?.randomUUID?.().replaceAll('-','').slice(0,12)||Math.random().toString(36).slice(2,14).padEnd(12,'0');
    return '魔方存档-'+date+'-'+time+'-'+random+'-'+serial+'.json';
  }
  function writeValues(storage,values){
    // V1 predates special puzzles. Select the ordinary/huge workspace but
    // keep banks the archive cannot represent. Explicit null still clears.
    if(!Object.hasOwn(values,'cube-puzzle-type'))storage.setItem('cube-puzzle-type','normal');
    for(const key of keys){
      if(!Object.hasOwn(values,key))continue;
      let value=values[key];
      if(key==='cube-types-v1'){
        // Old archives cannot express fixed text. Preserve those display settings
        // while still replacing the puzzle banks explicitly carried by the file.
        try{const local=JSON.parse(storage.getItem(key)),incoming=value===null?{version:1,puzzles:{}}:JSON.parse(value);if(local?.fixedText!==undefined&&incoming.fixedText===undefined){const T=typeof module==='object'?require('./fixed-text.js'):root.FixedText;T.validate(local.fixedText);value=JSON.stringify({...incoming,fixedText:local.fixedText});}}catch{}
      }
      if(value===null)storage.removeItem(key);
      else storage.setItem(key,value);
    }
  }
  const api={keys,validate,makeFilename,writeValues};if(typeof module!=='undefined')module.exports=api;
  if(!root.document)return;
  const status=root.document.getElementById('backup-status');
  function collect(name=makeFilename()){const values=Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),active=root.RouteLibrary.current();if(active){values['cube-puzzle-type']=active.kind==='normal'||active.kind==='huge'?'normal':active.kind;if(active.kind==='normal'||active.kind==='huge')values['cube-huge-active']=active.kind==='huge'?'1':null;if(active.kind==='normal'||active.kind==='huge')values[active.kind==='normal'?'cube-step-v1':'cube-huge-v1']=JSON.stringify(active.snapshot);else if(active.kind==='compound'){values['cube-compound-v1']=JSON.stringify(active.snapshot);}else{const store=values['cube-types-v1']?JSON.parse(values['cube-types-v1']):{version:1,puzzles:{}};store.puzzles[active.kind]=active.snapshot;store.orderBanks??={};store.orderBanks[active.kind]??={};store.orderBanks[active.kind][active.snapshot.order??3]=active.snapshot;if(active.kind==='mirror'){store.mirrorOrders??={};store.mirrorOrders[active.snapshot.order??3]=active.snapshot;}values['cube-types-v1']=JSON.stringify(store);}}return {values,text:JSON.stringify({format:'cube-step-backup',version:4,values},null,2),name};}
  function download(bundle){if(typeof GameHubBridge!=='undefined'){if(!GameHubBridge.saveFile(bundle.name,bundle.text))throw Error('大厅未受理导出，请重试。');return;}const url=URL.createObjectURL(new Blob([bundle.text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=bundle.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
  root.document.getElementById('backup-export').addEventListener('click',()=>{
    try {download(collect());status.textContent='已开始导出存档，路线库保留。';
    } catch {status.textContent='无法读取或导出存档；原数据未更改。';}
  });
  const exportClear=root.document.getElementById('backup-export-clear'),verify=root.document.getElementById('backup-clear-verify'),verifyInput=root.document.getElementById('backup-clear-file'),routeStatus=root.document.getElementById('route-library-status');let pending=null,busy=false;
  function clearMessage(text,error=false){routeStatus.textContent=text;routeStatus.className='status'+(error?' error':'');}
  function setBusy(on){busy=on;exportClear.disabled=on;verify.disabled=on;exportClear.textContent=on?'正在保存…':'导出并清空路线库';}
  function clearSaved(bundle){const result=root.RouteLibrary.clearExported(bundle.values['cube-route-library-v1']);clearMessage('存档已保存，已清空 '+result.removed+' 条旧路线。'+(result.remaining?'保存期间新增的 '+result.remaining+' 条路线已保留。':'')+'当前魔方和移动记录保留。');pending=null;verify.hidden=true;}
  function requestVerifiedDownload(name){const bundle=collect(name);download(bundle);pending=bundle;verify.hidden=false;clearMessage('已请求导出。请选择刚保存的文件，核对成功后自动清空已导出的路线。');}
  exportClear.addEventListener('click',async()=>{
    if(busy)return;setBusy(true);pending=null;verify.hidden=true;let saved=false,writable;
    try{
      const name=makeFilename();if(typeof root.showSaveFilePicker!=='function'){requestVerifiedDownload(name);return;}
      let handle;try{handle=await root.showSaveFilePicker({suggestedName:name,types:[{description:'魔方完整存档',accept:{'application/json':['.json']}}]});}catch(error){if(error.name==='SecurityError'){requestVerifiedDownload(name);return;}throw error;}
      const bundle=collect(name);writable=await handle.createWritable();await writable.write(bundle.text);await writable.close();writable=null;
      const file=await handle.getFile();if(await file.text()!==bundle.text)throw Error('保存后的文件核对失败，路线库已保留。');saved=true;clearSaved(bundle);
    }catch(error){try{await writable?.abort();}catch{}clearMessage(error.name==='AbortError'?'已取消保存，路线库保留。':saved?'存档已保存，但未能清空路线库：'+error.message:'保存未完成，路线库保留。'+(error.message||''),error.name!=='AbortError');}finally{setBusy(false);}
  });
  verify.addEventListener('click',()=>{if(!busy&&pending)verifyInput.click();});
  verifyInput.addEventListener('change',async()=>{
    const file=verifyInput.files[0],bundle=pending;if(!file||!bundle||busy)return;setBusy(true);
    try{if(file.size!==new Blob([bundle.text]).size||await file.text()!==bundle.text)throw Error('所选文件与本次导出不一致，请选择刚保存的存档；路线库保留。');clearSaved(bundle);}catch(error){clearMessage(error.message,true);}finally{verifyInput.value='';setBusy(false);}
  });
  root.document.getElementById('backup-import').addEventListener('change',async event=>{
    const input=event.target,file=input.files[0];try{
      if(!file)return;if(file.size>16*1024*1024)throw Error('存档超过 16 MiB');
      const values=validate(await file.text(),root.Cuboid.CuboidModel,root.HugeCube.HugeCubeModel);
      if(!root.confirm('导入会替换当前魔方存档，请先导出备份。新存档会恢复所带路线库；旧格式不包含的路线库、异形魔方及多联体记录会保留。继续吗？'))return;
      root.RouteLibrary.beforeLeave();
      const localRoutes=localStorage.getItem('cube-route-library-v1');if(localRoutes){const incoming=values['cube-route-library-v1'];values['cube-route-library-v1']=JSON.stringify(root.RouteLibrary.merge(incoming?root.RouteLibrary.validate(incoming):{version:1,entries:[]},root.RouteLibrary.validate(localRoutes)));}
      const before=Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]));
      const backupKey='cube-step-import-backup-'+Date.now()+'-'+Math.random().toString(36).slice(2);
      localStorage.setItem(backupKey,JSON.stringify(before));
      try {writeValues(localStorage,values);}
      catch(error){for(const k of keys){try{if(before[k]===null)localStorage.removeItem(k);else localStorage.setItem(k,before[k]);}catch{}}throw error;}
      root.location.reload();
    }catch(error){status.textContent='未能导入；导入前的存档备份已保留在本机（如备份无法创建则不会开始替换）。'+(error.message||'');}finally{input.value='';}
  });
})(typeof window!=='undefined'?window:globalThis);
