(function(root){
  'use strict';
  const key='cube-route-library-v1',types=['normal','huge','mirror','megaminx','pyraminx','ghost','square','compound'];
  const labels={normal:'普通魔方',huge:'超大魔方',mirror:'镜面魔方',megaminx:'五魔方',pyraminx:'金字塔魔方',ghost:'鬼魔方',square:'SQ',compound:'多联体魔方'};
  const activeKeys=['cube-step-v1','cube-huge-v1','cube-huge-active','cube-types-v1','cube-puzzle-type','cube-compound-v1'];
  const clone=value=>JSON.parse(JSON.stringify(value));
  function checkMove(move,dims,shape=false){
    if(typeof move==='string'){if(!/^[URFDLB]('?|2)$/.test(move))throw Error('路线转动记号无效');return;}
    const a=['X','Y','Z'].indexOf(move?.axis);
    const extent=a<0?0:shape?Math.max(...dims.filter(n=>(n-dims[a])%2===0)):dims[a],min=a<0?0:(dims[a]-extent)/2;
    if(a<0||!Number.isInteger(move.layer)||move.layer<min||move.layer>dims[a]-1-min||![-2,-1,1,2].includes(move.turns)||Math.abs(move.turns)!==2&&(shape?(dims[(a+1)%3]-dims[(a+2)%3])%2!==0:dims[(a+1)%3]!==dims[(a+2)%3]))throw Error('路线转动无效');
  }
  function checkJournal(journal,dims,shape=false){
    if(!journal||!Array.isArray(journal.records)||journal.records.length>100000||!Number.isInteger(journal.cursor)||journal.cursor<0||journal.cursor>journal.records.length)throw Error('路线回放位置无效');
    let total=0;for(const group of journal.records){if(!Array.isArray(group)||!group.length||(total+=group.length)>100000)throw Error('路线分组无效');for(const move of group){if(typeof move!=='object'||move===null)throw Error('路线分组转动无效');checkMove(move,dims,shape);}if(group.some(move=>move.axis!==group[0].axis))throw Error('路线并行组只能使用同一轴');if(new Set(group.map(move=>move.layer)).size!==group.length)throw Error('路线并行组含重复层');}
  }
  function checkEntry(entry){
    if(!entry||typeof entry!=='object'||!types.includes(entry.kind)||typeof entry.id!=='string'||!entry.id||entry.id.length>100||typeof entry.createdAt!=='string'||!Number.isFinite(Date.parse(entry.createdAt))||!entry.snapshot||typeof entry.snapshot!=='object')throw Error('路线条目无效');
    const v=entry.snapshot;
    if(entry.kind==='normal'){
      const dims=v.dimensions;if(!Array.isArray(dims)||dims.length!==3||dims.some(n=>!Number.isInteger(n)||n<1||n>200))throw Error('路线尺寸无效');
      const allowed=['w','r','g','y','o','b'],[x,y,z]=dims;
      if(!Array.isArray(v.centers)||v.centers.length!==6||new Set(v.centers).size!==6||v.centers.some(c=>!allowed.includes(c))||!Array.isArray(v.stickers)||v.stickers.length!==2*(x*y+x*z+y*z)||v.stickers.some(c=>c!==null&&c!=='k'&&!allowed.includes(c)))throw Error('路线颜色记录无效');
      if(v.ignoredColors!==undefined&&(typeof v.ignoredColors!=='string'||v.ignoredColors.length!==v.stickers.length||!/^[.wrgyob?]*$/.test(v.ignoredColors)))throw Error('路线忽略颜色记录无效');
      if(v.history!==null&&v.history!==undefined){if(!Array.isArray(v.history)||v.history.length>10000)throw Error('路线历史记录无效');for(const move of v.history)checkMove(move,dims,true);}
      checkJournal(v.manualJournal,dims,true);
      if(v.shapePath!==undefined){const C=typeof module!=='undefined'?require('./cuboid.js'):root.Cuboid;new C.CuboidModel(dims).shapeMoves(v.shapePath);}
    }else if(entry.kind==='huge'){
      const Huge=typeof module!=='undefined'?require('./huge-model.js'):root.HugeCube;const model=Huge.HugeCubeModel.restore(v.state);checkJournal(v.manualJournal,model.dims);
      if(!Array.isArray(v.centers)||v.centers.length!==6||new Set(v.centers).size!==6||v.centers.some(c=>!['w','r','g','y','o','b'].includes(c)))throw Error('路线配色无效');
      if(v.face!==undefined||v.row!==undefined||v.col!==undefined)model.checkCell(v.face||'F',v.row??0,v.col??0);
    }else if(entry.kind==='compound'){
      const C=typeof module!=='undefined'?require('./compound-kinematics.js'):root.CompoundCube;C.validateSave(v);
    }else{
      const P=typeof module!=='undefined'?require('./puzzle-models.js'):root.PuzzleTypes;P.validateStore(JSON.stringify({version:1,puzzles:{[entry.kind]:v}}));
    }
    return entry;
  }
  function validate(text){const data=JSON.parse(text);if(!data||data.version!==1||!Array.isArray(data.entries))throw Error('路线库格式无效');const ids=new Set();for(const entry of data.entries){checkEntry(entry);if(ids.has(entry.id))throw Error('路线编号重复');ids.add(entry.id);}return data;}
  function journal(entry){return entry.kind==='normal'||entry.kind==='huge'?entry.snapshot.manualJournal:entry.snapshot;}
  function describe(entry){const dims=entry.kind==='normal'?entry.snapshot.dimensions:entry.kind==='huge'?entry.snapshot.state.dimensions:entry.kind==='mirror'?Array(3).fill(entry.snapshot.order??3):null;return labels[entry.kind]+(entry.kind==='square'?'-'+entry.snapshot.order:'')+(['megaminx','pyraminx','ghost'].includes(entry.kind)?' · '+(entry.snapshot.order??3)+' 阶':'')+(entry.kind==='compound'?' · '+entry.snapshot.config.count+' 联 · '+entry.snapshot.config.order+' 阶 · '+(entry.snapshot.config.join==='corner'?'共角':'共边'):'')+(dims?' · '+dims.join(' × '):'');}
  function signature(kind,snapshot){const v=snapshot;return JSON.stringify(kind==='normal'?{centers:v.centers,stickers:v.stickers,ignoredColors:v.ignoredColors,dimensions:v.dimensions,shapePath:v.shapePath,history:v.history,manualJournal:v.manualJournal}:kind==='huge'?{state:v.state,centers:v.centers,manualJournal:v.manualJournal}:{...(kind==='compound'?{config:v.config}:{}),...(['mirror','megaminx','pyraminx','ghost','square'].includes(kind)?{order:v.order??3}:{}),base:v.base,records:v.records,cursor:v.cursor,mode:v.mode});}
  function pathKey(entry){if(['ghost','square'].includes(entry.kind)){const v=entry.snapshot,unit=n=>{const q=((n%12)+12)%12;return q===6&&n<0?-6:q>6?q-12:q;},move=m=>entry.kind==='square'&&m.index===3?[3,unit(m.a*m.turns),unit(m.b*m.turns)]:[m.index,m.turns];return JSON.stringify({kind:entry.kind,order:v.order,base:v.base.map(move),records:v.records.map(move)});}if(entry.kind==='compound'){const v=entry.snapshot;return JSON.stringify({kind:entry.kind,config:v.config,base:v.base,records:v.records});}const v=entry.snapshot,flat=entry.kind!=='normal'&&entry.kind!=='huge',period=entry.kind==='megaminx'?5:entry.kind==='pyraminx'?3:4,move=m=>[m.index,((m.turns%period)+period)%period],groups=list=>list.map(g=>g.map(m=>[m.axis,m.layer,((m.turns%4)+4)%4]).sort((a,b)=>a[1]-b[1]));return JSON.stringify(flat?{kind:entry.kind,order:['mirror','megaminx','pyraminx','ghost','square'].includes(entry.kind)?v.order??3:undefined,base:v.base.map(move),records:v.records.map(move)}:{kind:entry.kind,dimensions:entry.kind==='normal'?v.dimensions:v.state.dimensions,centers:v.centers,records:groups(v.manualJournal.records)});}
  function sameRoute(a,b,context={}){
    if(a.kind!==b.kind||pathKey(a)!==pathKey(b))return false;
    if(a.kind!=='normal'&&a.kind!=='huge')return true;
    const from=a.snapshot,to=b.snapshot,j=from.manualJournal,target=to.manualJournal.cursor;
    if(a.kind==='huge'){const H=typeof module!=='undefined'?require('./huge-model.js'):root.HugeCube,model=H.HugeCubeModel.restore(from.state);if(j.cursor<target)for(let i=j.cursor;i<target;i++)model.apply(j.records[i]);else for(let i=j.cursor-1;i>=target;i--)model.apply(model.inverse(j.records[i]));return JSON.stringify(model.snapshot())===JSON.stringify(to.state);}
    const memory=v=>v.ignoredColors||'.'.repeat(v.stickers.length);
    if(j.cursor===target)return from.stickers.every((c,i)=>c===to.stickers[i])&&memory(from)===memory(to)&&JSON.stringify(from.shapePath||[])===JSON.stringify(to.shapePath||[]);
    const dims=from.dimensions,C=typeof module!=='undefined'?require('./cuboid.js'):root.Cuboid,active=root.CubeNormalFormulaAdapter?.model();let model=active&&active.dims.every((n,i)=>n===dims[i])?active:context.model;
    if(!model||model.dims.some((n,i)=>n!==dims[i]))context.model=model=new C.CuboidModel(dims);
    if(model.shapeMode){let state=model.pack(from.stickers.map(c=>c??'?').join(''),from.shapePath||[]),ignored=model.pack(memory(from),from.shapePath||[]);if(j.cursor<target)for(let i=j.cursor;i<target;i++){state=model.applyGroup(state,j.records[i]);ignored=model.applyGroup(ignored,j.records[i]);}else for(let i=j.cursor-1;i>=target;i--){const g=model.inverseGroup(j.records[i]);state=model.applyGroup(state,g);ignored=model.applyGroup(ignored,g);}return state===model.pack(to.stickers.map(c=>c??'?').join(''),to.shapePath||[])&&ignored===model.pack(memory(to),to.shapePath||[]);}
    const stickers=[...from.stickers],ignored=[...memory(from)],apply=(group,inverse)=>{for(const move of group){const p=model.sparsePermutation(inverse?model.inverse(move):move),values=Array.from(p.from,i=>stickers[i]),old=Array.from(p.from,i=>ignored[i]);for(let k=0;k<p.to.length;k++){stickers[p.to[k]]=values[k];ignored[p.to[k]]=old[k];}}};
    if(j.cursor<target)for(let i=j.cursor;i<target;i++)apply(j.records[i],false);else for(let i=j.cursor-1;i>=target;i--)apply(j.records[i],true);
    return stickers.every((c,i)=>c===to.stickers[i])&&ignored.join('')===memory(to);
  }
  function deduplicate(data){const entries=[],buckets=new Map(),ids=new Set(),context={};for(const item of data.entries){const key=pathKey(item),bucket=buckets.get(key)||[];if(bucket.some(existing=>sameRoute(existing,item,context)))continue;const e=clone(item);if(ids.has(e.id))e.id=(root.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2));ids.add(e.id);entries.push(e);bucket.push(e);buckets.set(key,bucket);}return {version:1,entries};}
  function merge(first,second){return deduplicate({version:1,entries:[...first.entries,...second.entries]});}
  function removeExported(current,exported){const saved=new Set(exported.entries.map(e=>e.id+':'+e.kind+':'+signature(e.kind,e.snapshot)));return {version:1,entries:current.entries.filter(e=>!saved.has(e.id+':'+e.kind+':'+signature(e.kind,e.snapshot)))};}
  function parallelJournal(j,model){
    if(!j||!Array.isArray(j.records)||!Number.isInteger(j.cursor)||j.cursor<0||j.cursor>j.records.length)throw Error('当前移动位置无效。');
    const group=list=>(model.parallelGroups?model.parallelGroups(list.flat()):model.groups(list.flat())).map(g=>model.normalizeGroup?model.normalizeGroup(g):model.group(g)),done=group(j.records.slice(0,j.cursor)),remaining=group(j.records.slice(j.cursor));
    return {records:[...done,...remaining],cursor:done.length};
  }
  const api={key,validate,checkEntry,journal,describe,signature,pathKey,sameRoute,deduplicate,merge,removeExported,parallelJournal};if(typeof module!=='undefined')module.exports=api;root.RouteLibrary=api;
  if(!root.document)return;
  let library={version:1,entries:[]},readError=false;const providers=new Map(),autoKey='cube-route-auto-save-v1';
  api.snapshotFor=kind=>{const live=providers.get(kind)?.();return live?clone(live):null;};
  const status=document.getElementById('route-library-status'),list=document.getElementById('route-library-list');
  const note=(text,error=false)=>{status.textContent=text;status.className='status'+(error?' error':'');};
  try{const saved=RouteView.storage.getItem(key);if(saved)library=validate(saved);}catch{readError=true;note('路线库暂时无法读取，请先导出存档保留原数据。',true);}
  function write(next){try{RouteView.storage.setItem(key,JSON.stringify(next));}catch{throw Error('原路线未能保存，本次操作未执行。请先导出存档并清理不需要的路线后重试。');}library=next;render();}
  function archive(kind,snapshot){
    if(readError)throw Error('路线库无法读取，本次操作未执行；请先导出存档保留原数据。');
    const entry=checkEntry({id:root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),createdAt:new Date().toISOString(),kind,snapshot:clone(snapshot)});
    const context={},existing=library.entries.find(e=>sameRoute(e,entry,context));
    if(existing){note('这条完整路线已在路线库中，未重复保存。');return existing;}
    write({version:1,entries:[entry,...library.entries]});note('完整路线已保存到路线库。');return entry;
  }
  function current(){
    const special=root.SpecialPuzzleApp?.type||RouteView.storage.getItem('cube-puzzle-type');
    if(special&&special!=='normal'){const live=providers.get(special)?.();if(live)return {kind:special,...live};const v=JSON.parse(RouteView.storage.getItem('cube-types-v1'));if(v?.puzzles?.[special])return {kind:special,snapshot:v.puzzles[special]};}
    const kind=root.HugeCubeApp?.active||RouteView.storage.getItem('cube-huge-active')==='1'?'huge':'normal',live=providers.get(kind)?.();if(live)return {kind,...live};const raw=RouteView.storage.getItem(kind==='huge'?'cube-huge-v1':'cube-step-v1');if(!raw)return null;
    const snapshot=JSON.parse(raw);snapshot.manualJournal??={records:[],cursor:0};return {kind,snapshot};
  }
  function autoEnabled(){if(root.RouteView?.active)return false;try{return RouteView.storage.getItem(autoKey)==='1';}catch{return false;}}
  function beforeLeave(){if(!autoEnabled())return null;const active=current();if(!active)return null;if(!active.meaningful&&!journal(active).records.length)return null;return archive(active.kind,active.snapshot);}
  function locked(){if(root.SpecialPuzzleApp?.type!=='normal'&&root.SpecialPuzzleApp?.locked)return true;const prefix=RouteView.storage.getItem('cube-huge-active')==='1'?'huge-':'';return root.SpecialPuzzleApp?.type==='normal'&&(document.getElementById(prefix+'draw-turn')?.disabled||document.getElementById('demo')?.disabled||root.cubeFormulaPanel?.busy||root.cubeFormulaPanel?.playing||root.cubeFormulaPanel?.animating);}
  function load(id){
    if(locked()){note('请先暂停运行，等当前转动完成后载入路线。',true);return;}
    const route=library.entries.find(e=>e.id===id);if(!route)return;
    let before;
    try{
      checkEntry(route);if(autoEnabled()){const active=current();if(active&&(active.meaningful||journal(active).records.length)&&!sameRoute(active,route))archive(active.kind,active.snapshot);}
      before=Object.fromEntries(activeKeys.map(k=>[k,RouteView.storage.getItem(k)]));
      if(route.kind==='normal'){RouteView.storage.setItem('cube-step-v1',JSON.stringify(route.snapshot));RouteView.storage.removeItem('cube-huge-active');RouteView.storage.setItem('cube-puzzle-type','normal');}
      else if(route.kind==='huge'){RouteView.storage.setItem('cube-huge-v1',JSON.stringify(route.snapshot));RouteView.storage.setItem('cube-huge-active','1');RouteView.storage.setItem('cube-puzzle-type','normal');}
      else if(route.kind==='compound'){RouteView.storage.setItem('cube-compound-v1',JSON.stringify(route.snapshot));RouteView.storage.setItem('cube-puzzle-type','compound');}
      else{const P=root.PuzzleTypes,raw=RouteView.storage.getItem('cube-types-v1'),store=raw?P.validateStore(raw):{version:1,puzzles:{}};store.puzzles[route.kind]=clone(route.snapshot);RouteView.storage.setItem('cube-types-v1',JSON.stringify(store));RouteView.storage.setItem('cube-puzzle-type',route.kind);}
      try{sessionStorage.setItem('cube-route-loaded',describe(route));}catch{}location.reload();
    }catch(error){if(before)for(const [k,v] of Object.entries(before)){try{v===null?RouteView.storage.removeItem(k):RouteView.storage.setItem(k,v);}catch{}}note(error.message||'载入失败，当前路线未更改。',true);}
  }
  function sequence(entry){const j=journal(entry);if(entry.kind==='compound'){const model=new root.CompoundCube.CompoundModel(entry.snapshot.config);return j.records.map((m,i)=>(i===j.cursor?'【':'')+model.token(m)+(i===j.cursor?'】':'')).join(' ');}if(entry.kind==='normal'||entry.kind==='huge')return j.records.map((g,i)=>(i===j.cursor?'【':'')+g.map(m=>m.axis+'['+(m.layer+1)+'] '+m.turns*90+'°').join(' ∥ ')+(i===j.cursor?'】':'')).join('，');const P=root.PuzzleTypes,model=new P.PuzzleModel(entry.kind,entry.snapshot.order??3);return j.records.map((m,i)=>(i===j.cursor?'【':'')+model.token(m)+(i===j.cursor?'】':'')).join(' ');}
  function convertParallel(){
    if(locked()){note('请先暂停运行，等当前转动完成后再转换。',true);return;}
    try{
      if(readError)throw Error('路线库无法读取，请先导出存档保留原数据。');const active=current();if(!active||!['normal','huge'].includes(active.kind))throw Error('转换并行适用于按 X、Y、Z 轴转动的普通魔方和超大魔方。');
      const j=journal(active);if(!j.records.length)throw Error('当前没有移动路线，请先手动转动或计算步骤。');
      const model=active.kind==='normal'?root.CubeNormalFormulaAdapter.model():root.HugeCube.HugeCubeModel.restore(active.snapshot.state),next=parallelJournal(j,model);if(next.records.length>10000)throw Error('转换后超过 10000 组，请先拆分路线。');
      const snapshot=clone(active.snapshot);snapshot.manualJournal=next;if(active.kind==='normal')snapshot.parallelEnabled=true;else snapshot.prefs={...snapshot.prefs,parallel:true};
      const entries=[...library.entries],make=(data,conversion)=>checkEntry({id:root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),createdAt:new Date().toISOString(),kind:active.kind,snapshot:clone(data),conversion});
      for(const e of [make(active.snapshot,'before-parallel'),make(snapshot,'parallel')])if(!entries.some(old=>sameRoute(old,e)))entries.unshift(e);
      const alreadyParallel=JSON.stringify(j)===JSON.stringify(next);write({version:1,entries});const saved=active.kind==='normal'?root.CubeNormalFormulaAdapter.useParallelJournal(next):root.HugeCubeApp.useParallelJournal(next);
      note(saved===false?'转换前和并行路线均已保存，但当前回放状态自动保存失败；请导出存档。':alreadyParallel?'当前路线已符合并行分组，路线已保存；未重复入库。':`已保存转换前路线和并行路线：${j.records.length} 组 → ${next.records.length} 组。当前魔方和播放位置保持不变，继续使用原来的播放按钮。`,saved===false);
    }catch(e){note(e.message,true);}
  }
  function applyPath(id){if(locked()){note('请先暂停运行，等当前转动完成后再加载路线。',true);return;}try{const route=library.entries.find(e=>e.id===id),active=current();if(!route||!active)return;checkEntry(route);const records=root.RoutePlayback.mapRecords(route,active);if(!records.length)throw Error('这条路线没有移动步骤；可以使用“恢复保存的魔方”查看它的起始状态。');if(records.length>10000)throw Error('一次最多加载 10000 组移动，请先拆分这条路线。');if(autoEnabled()&&!sameRoute(active,route))archive(active.kind,active.snapshot);if(active.kind==='normal')root.CubeNormalFormulaAdapter.loadPath(records);else if(active.kind==='huge')root.HugeCubeApp.loadPath(records);else root.SpecialPuzzleApp.loadPath(records);note((active.kind==='compound'?'已按魔方编号及各魔方自身的 XYZ 轴加载 ':['ghost','square'].includes(active.kind)?'已按机构固定方向加载 ':'已按当前观看方向加载 ')+records.length+' '+(active.kind==='normal'||active.kind==='huge'?'组':'步')+'。魔方尚未转动，使用原来的上一步、下一步和运行按钮执行。');}catch(e){note(e.message,true);}}
  function render(){
    if(!list)return;document.getElementById('route-library-count').textContent=library.entries.length+' 条';list.replaceChildren();
    if(!library.entries.length){const p=document.createElement('p');p.className='hint';p.textContent=autoEnabled()?'路线库为空。离开或替换当前路线时会自动保存。':'路线库为空。自动入库已关闭，需要时可手动保存当前路线。';list.append(p);return;}
    for(const entry of library.entries){
      const item=document.createElement('article');item.className='route-entry';item.dataset.routeId=entry.id;const title=document.createElement('h3');title.textContent=describe(entry)+(entry.conversion==='parallel'?' · 并行路线':entry.conversion==='before-parallel'?' · 转换前路线':'');const j=journal(entry),summary=document.createElement('p');summary.className='hint';summary.textContent='完整路线 '+j.records.length+' 组 · 保存位置第 '+j.cursor+' 组';const time=document.createElement('p');time.className='route-time';time.textContent=new Date(entry.createdAt).toLocaleString('zh-CN',{hour12:false});
      const actions=document.createElement('div');actions.className='route-entry-actions';const watch=document.createElement('button');watch.className='secondary';watch.dataset.routeWatch=entry.id;watch.textContent='查看';watch.onclick=()=>root.RoutePlayback.open(entry);const apply=document.createElement('button');apply.className='primary';apply.dataset.routeApply=entry.id;apply.textContent='加载';apply.onclick=()=>applyPath(entry.id);const open=document.createElement('button');open.className='secondary';open.dataset.routeLoad=entry.id;open.textContent='恢复保存的魔方';open.onclick=()=>load(entry.id);const remove=document.createElement('button');remove.className='text-button';remove.textContent='删除';remove.onclick=()=>{if(!root.confirm('删除这条路线？请先导出存档保留备份。'))return;try{write({version:1,entries:library.entries.filter(e=>e.id!==entry.id)});note('该路线已删除，当前魔方未改变。');}catch(e){note(e.message,true);}};actions.append(watch,apply,remove);
      const details=document.createElement('details'),label=document.createElement('summary'),moves=document.createElement('p');label.textContent='完整步骤与原始存档';moves.className='route-sequence';details.append(label,moves,open);details.ontoggle=()=>{if(details.open)moves.textContent=sequence(entry)||'这条路线只保存了起始状态。';};item.append(title,summary,time,actions,details);list.append(item);
    }
  }
  function clearExported(raw){const exported=raw?validate(raw):{version:1,entries:[]},stored=RouteView.storage.getItem(key),current=stored?validate(stored):{version:1,entries:[]},next=removeExported(current,exported),removed=current.entries.length-next.entries.length;write(next);note('已清空成功导出的 '+removed+' 条旧路线；当前魔方和移动记录保留。');return {removed,remaining:next.entries.length};}
  Object.assign(api,{archive,load,applyPath,convertParallel,current,render,beforeLeave,autoEnabled,clearExported,register:(kind,getter)=>providers.set(kind,getter)});render();
  document.getElementById('route-convert-parallel').onclick=convertParallel;
  const automatic=document.getElementById('route-auto-save');automatic.checked=autoEnabled();automatic.onchange=()=>{try{if(automatic.checked)RouteView.storage.setItem(autoKey,'1');else RouteView.storage.removeItem(autoKey);render();note(automatic.checked?'已开启自动保存旧路线。':'自动入库已关闭；当前魔方和回放位置仍会自动保存。');}catch{automatic.checked=autoEnabled();note('设置未能保存，请清理不需要的路线后重试。',true);}};
  document.getElementById('route-save-current').onclick=()=>{if(locked()){note('请先暂停运行，等当前转动完成后再保存路线。',true);return;}try{const active=current();if(active)archive(active.kind,active.snapshot);}catch(e){note(e.message,true);}};
  document.getElementById('route-merge-duplicates').onclick=()=>{try{const raw=RouteView.storage.getItem(key),stored=raw?validate(raw):{version:1,entries:[]},next=deduplicate(stored),removed=stored.entries.length-next.entries.length;write(next);note('已合并 '+removed+' 条重复路线，不同起点和不同分支均保留。');}catch(e){note(e.message,true);}};
  document.getElementById('route-clear-all').onclick=()=>{if(!root.confirm('清空整个路线库？当前魔方和移动记录会保留；需要备份可先使用“导出并清空路线库”。'))return;try{write({version:1,entries:[]});readError=false;note('路线库已清空，当前魔方和移动记录保留。');}catch(e){note(e.message,true);}};
  const mutations=new Set(['demo','random-black','all-black','clear','mask-empty','apply-size','fill-max-size','apply-face','manual-apply','solve','solve-parallel','formula-solve','formula-parallel','huge-shuffle','huge-paint','huge-paint-block','huge-apply-text','huge-clear','huge-mask-empty','huge-manual-apply','huge-solve','huge-solve-parallel','poly-shuffle','poly-solve','poly-formula']);
  function guard(event){if(!autoEnabled())return;const target=event.target.closest?.('button,canvas,select');if(!target||target.disabled||locked())return;const ignoreOnly=['random-black','all-black','mask-empty','huge-mask-empty'].includes(target.id)||target.closest('[data-ignore-paint="true"]')&&target.matches('#net button[data-cell],#huge-grid button[data-row],[data-route-change],#huge-paint,#huge-paint-block');if(ignoreOnly)return;const mutation=event.type==='click'&&(mutations.has(target.id)||target.matches('#net button[data-cell],#huge-grid button[data-row],[data-route-change]'))||event.type==='change'&&target.matches('#centers select');if(!mutation)return;try{beforeLeave();}catch(error){event.preventDefault();event.stopImmediatePropagation();if(target.matches('#centers select')){const active=current(),i=[...document.querySelectorAll('#centers select')].indexOf(target);target.value=active.snapshot.centers[i];}note(error.message,true);}}
  document.addEventListener('click',guard,true);document.addEventListener('change',guard,true);
  try{const loaded=sessionStorage.getItem('cube-route-loaded');if(loaded){sessionStorage.removeItem('cube-route-loaded');note('已载入 '+loaded+'，可用原来的上一步、下一步、运行和重置继续。');root.scrollTo(0,0);}}catch{}
})(typeof window!=='undefined'?window:globalThis);
