(function(root){
  'use strict';
  const key='cube-route-library-v1',types=['normal','huge','mirror','megaminx','pyraminx'];
  const labels={normal:'普通魔方',huge:'超大魔方',mirror:'镜面魔方',megaminx:'五魔方',pyraminx:'金字塔魔方'};
  const activeKeys=['cube-step-v1','cube-huge-v1','cube-huge-active','cube-types-v1','cube-puzzle-type'];
  const clone=value=>JSON.parse(JSON.stringify(value));
  function checkMove(move,dims){
    if(typeof move==='string'){if(!/^[URFDLB]('?|2)$/.test(move))throw Error('路线转动记号无效');return;}
    const a=['X','Y','Z'].indexOf(move?.axis);
    if(a<0||!Number.isInteger(move.layer)||move.layer<0||move.layer>=dims[a]||![-2,-1,1,2].includes(move.turns)||Math.abs(move.turns)!==2&&dims[(a+1)%3]!==dims[(a+2)%3])throw Error('路线转动无效');
  }
  function checkJournal(journal,dims){
    if(!journal||!Array.isArray(journal.records)||journal.records.length>100000||!Number.isInteger(journal.cursor)||journal.cursor<0||journal.cursor>journal.records.length)throw Error('路线回放位置无效');
    let total=0;for(const group of journal.records){if(!Array.isArray(group)||!group.length||(total+=group.length)>100000)throw Error('路线分组无效');for(const move of group){if(typeof move!=='object'||move===null)throw Error('路线分组转动无效');checkMove(move,dims);}if(group.some(move=>move.axis!==group[0].axis))throw Error('路线并行组只能使用同一轴');if(new Set(group.map(move=>move.layer)).size!==group.length)throw Error('路线并行组含重复层');}
  }
  function checkEntry(entry){
    if(!entry||typeof entry!=='object'||!types.includes(entry.kind)||typeof entry.id!=='string'||!entry.id||entry.id.length>100||typeof entry.createdAt!=='string'||!Number.isFinite(Date.parse(entry.createdAt))||!entry.snapshot||typeof entry.snapshot!=='object')throw Error('路线条目无效');
    const v=entry.snapshot;
    if(entry.kind==='normal'){
      const dims=v.dimensions;if(!Array.isArray(dims)||dims.length!==3||dims.some(n=>!Number.isInteger(n)||n<1||n>200))throw Error('路线尺寸无效');
      const allowed=['w','r','g','y','o','b'],[x,y,z]=dims;
      if(!Array.isArray(v.centers)||v.centers.length!==6||new Set(v.centers).size!==6||v.centers.some(c=>!allowed.includes(c))||!Array.isArray(v.stickers)||v.stickers.length!==2*(x*y+x*z+y*z)||v.stickers.some(c=>c!==null&&c!=='k'&&!allowed.includes(c)))throw Error('路线颜色记录无效');
      if(v.history!==null&&v.history!==undefined){if(!Array.isArray(v.history)||v.history.length>10000)throw Error('路线历史记录无效');for(const move of v.history)checkMove(move,dims);}
      checkJournal(v.manualJournal,dims);
    }else if(entry.kind==='huge'){
      const Huge=typeof module!=='undefined'?require('./huge-model.js'):root.HugeCube;const model=Huge.HugeCubeModel.restore(v.state);checkJournal(v.manualJournal,model.dims);
      if(!Array.isArray(v.centers)||v.centers.length!==6||new Set(v.centers).size!==6||v.centers.some(c=>!['w','r','g','y','o','b'].includes(c)))throw Error('路线配色无效');
      if(v.face!==undefined||v.row!==undefined||v.col!==undefined)model.checkCell(v.face||'F',v.row??0,v.col??0);
    }else{
      const P=typeof module!=='undefined'?require('./puzzle-models.js'):root.PuzzleTypes;P.validateStore(JSON.stringify({version:1,puzzles:{[entry.kind]:v}}));
    }
    return entry;
  }
  function validate(text){const data=JSON.parse(text);if(!data||data.version!==1||!Array.isArray(data.entries))throw Error('路线库格式无效');const ids=new Set();for(const entry of data.entries){checkEntry(entry);if(ids.has(entry.id))throw Error('路线编号重复');ids.add(entry.id);}return data;}
  function journal(entry){return entry.kind==='normal'||entry.kind==='huge'?entry.snapshot.manualJournal:entry.snapshot;}
  function describe(entry){const dims=entry.kind==='normal'?entry.snapshot.dimensions:entry.kind==='huge'?entry.snapshot.state.dimensions:entry.kind==='mirror'?Array(3).fill(entry.snapshot.order??3):null;return labels[entry.kind]+(dims?' · '+dims.join(' × '):'');}
  function signature(kind,snapshot){const v=snapshot;return JSON.stringify(kind==='normal'?{centers:v.centers,stickers:v.stickers,dimensions:v.dimensions,history:v.history,manualJournal:v.manualJournal}:kind==='huge'?{state:v.state,centers:v.centers,manualJournal:v.manualJournal}:{...(kind==='mirror'?{order:v.order??3}:{}),base:v.base,records:v.records,cursor:v.cursor,mode:v.mode});}
  function merge(first,second){const entries=[],ids=new Set(),seen=new Set();for(const item of [...first.entries,...second.entries]){const sig=item.kind+':'+signature(item.kind,item.snapshot);if(seen.has(sig))continue;const e=clone(item);if(ids.has(e.id))e.id=(root.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2));ids.add(e.id);seen.add(sig);entries.push(e);}return {version:1,entries};}
  function removeExported(current,exported){const saved=new Set(exported.entries.map(e=>e.id+':'+e.kind+':'+signature(e.kind,e.snapshot)));return {version:1,entries:current.entries.filter(e=>!saved.has(e.id+':'+e.kind+':'+signature(e.kind,e.snapshot)))};}
  const api={key,validate,checkEntry,journal,describe,signature,merge,removeExported};if(typeof module!=='undefined')module.exports=api;root.RouteLibrary=api;
  if(!root.document)return;
  let library={version:1,entries:[]},readError=false;const providers=new Map();
  const status=document.getElementById('route-library-status'),list=document.getElementById('route-library-list');
  const note=(text,error=false)=>{status.textContent=text;status.className='status'+(error?' error':'');};
  try{const saved=localStorage.getItem(key);if(saved)library=validate(saved);}catch{readError=true;note('路线库暂时无法读取，请先导出存档保留原数据。',true);}
  function write(next){try{localStorage.setItem(key,JSON.stringify(next));}catch{throw Error('原路线未能保存，本次操作未执行。请先导出存档并清理不需要的路线后重试。');}library=next;render();}
  function archive(kind,snapshot){
    if(readError)throw Error('路线库无法读取，本次操作未执行；请先导出存档保留原数据。');
    const entry=checkEntry({id:root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),createdAt:new Date().toISOString(),kind,snapshot:clone(snapshot)});
    const sig=signature(kind,entry.snapshot),existing=library.entries.find(e=>e.kind===kind&&signature(kind,e.snapshot)===sig);
    if(existing)return existing;
    write({version:1,entries:[entry,...library.entries]});note('原来的完整路线已自动保存。');return entry;
  }
  function current(){
    const special=root.SpecialPuzzleApp?.type||localStorage.getItem('cube-puzzle-type');
    if(special&&special!=='normal'){const live=providers.get(special)?.();if(live)return {kind:special,...live};const v=JSON.parse(localStorage.getItem('cube-types-v1'));if(v?.puzzles?.[special])return {kind:special,snapshot:v.puzzles[special]};}
    const kind=root.HugeCubeApp?.active||localStorage.getItem('cube-huge-active')==='1'?'huge':'normal',live=providers.get(kind)?.();if(live)return {kind,...live};const raw=localStorage.getItem(kind==='huge'?'cube-huge-v1':'cube-step-v1');if(!raw)return null;
    const snapshot=JSON.parse(raw);snapshot.manualJournal??={records:[],cursor:0};return {kind,snapshot};
  }
  function beforeLeave(){const active=current();if(!active)return null;if(!active.meaningful&&!journal(active).records.length)return null;return archive(active.kind,active.snapshot);}
  function locked(){if(root.SpecialPuzzleApp?.type!=='normal'&&root.SpecialPuzzleApp?.locked)return true;const prefix=localStorage.getItem('cube-huge-active')==='1'?'huge-':'';return root.SpecialPuzzleApp?.type==='normal'&&(document.getElementById(prefix+'draw-turn')?.disabled||document.getElementById('demo')?.disabled||root.cubeFormulaPanel?.busy||root.cubeFormulaPanel?.playing||root.cubeFormulaPanel?.animating);}
  function load(id){
    if(locked()){note('请先暂停运行，等当前转动完成后载入路线。',true);return;}
    const route=library.entries.find(e=>e.id===id);if(!route)return;
    let before;
    try{
      checkEntry(route);const active=current();if(active)archive(active.kind,active.snapshot);
      before=Object.fromEntries(activeKeys.map(k=>[k,localStorage.getItem(k)]));
      if(route.kind==='normal'){localStorage.setItem('cube-step-v1',JSON.stringify(route.snapshot));localStorage.removeItem('cube-huge-active');localStorage.setItem('cube-puzzle-type','normal');}
      else if(route.kind==='huge'){localStorage.setItem('cube-huge-v1',JSON.stringify(route.snapshot));localStorage.setItem('cube-huge-active','1');localStorage.setItem('cube-puzzle-type','normal');}
      else{const P=root.PuzzleTypes,raw=localStorage.getItem('cube-types-v1'),store=raw?P.validateStore(raw):{version:1,puzzles:{}};store.puzzles[route.kind]=clone(route.snapshot);localStorage.setItem('cube-types-v1',JSON.stringify(store));localStorage.setItem('cube-puzzle-type',route.kind);}
      try{sessionStorage.setItem('cube-route-loaded',describe(route));}catch{}location.reload();
    }catch(error){if(before)for(const [k,v] of Object.entries(before)){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v);}catch{}}note(error.message||'载入失败，当前路线未更改。',true);}
  }
  function sequence(entry){const j=journal(entry);if(entry.kind==='normal'||entry.kind==='huge')return j.records.map((g,i)=>(i===j.cursor?'【':'')+g.map(m=>m.axis+'['+(m.layer+1)+'] '+m.turns*90+'°').join(' ∥ ')+(i===j.cursor?'】':'')).join('，');const P=root.PuzzleTypes,model=new P.PuzzleModel(entry.kind,entry.snapshot.order??3);return j.records.map((m,i)=>(i===j.cursor?'【':'')+model.token(m)+(i===j.cursor?'】':'')).join(' ');}
  function render(){
    if(!list)return;document.getElementById('route-library-count').textContent=library.entries.length+' 条';list.replaceChildren();
    if(!library.entries.length){const p=document.createElement('p');p.className='hint';p.textContent='还没有保存的旧路线。任何离开或替换当前路线的操作，都会先在这里保留旧路线。';list.append(p);return;}
    for(const entry of library.entries){
      const item=document.createElement('article');item.className='route-entry';item.dataset.routeId=entry.id;const title=document.createElement('h3');title.textContent=describe(entry);const j=journal(entry),summary=document.createElement('p');summary.className='hint';summary.textContent='完整路线 '+j.records.length+' 组 · 保存位置第 '+j.cursor+' 组';const time=document.createElement('p');time.className='route-time';time.textContent=new Date(entry.createdAt).toLocaleString('zh-CN',{hour12:false});
      const actions=document.createElement('div');actions.className='route-entry-actions';const open=document.createElement('button');open.className='secondary';open.dataset.routeLoad=entry.id;open.textContent='载入路线';open.onclick=()=>load(entry.id);const remove=document.createElement('button');remove.className='text-button';remove.textContent='删除';remove.onclick=()=>{if(!root.confirm('删除这条路线？请先导出存档保留备份。'))return;try{write({version:1,entries:library.entries.filter(e=>e.id!==entry.id)});note('该路线已删除，当前魔方未改变。');}catch(e){note(e.message,true);}};actions.append(open,remove);
      const details=document.createElement('details'),label=document.createElement('summary'),moves=document.createElement('p');label.textContent='查看完整步骤';moves.className='route-sequence';details.append(label,moves);details.ontoggle=()=>{if(details.open)moves.textContent=sequence(entry)||'这条路线只保存了起始状态。';};item.append(title,summary,time,actions,details);list.append(item);
    }
  }
  function clearExported(raw){const exported=raw?validate(raw):{version:1,entries:[]},stored=localStorage.getItem(key),current=stored?validate(stored):{version:1,entries:[]},next=removeExported(current,exported),removed=current.entries.length-next.entries.length;write(next);note('已清空成功导出的 '+removed+' 条旧路线；当前魔方和移动记录保留。');return {removed,remaining:next.entries.length};}
  Object.assign(api,{archive,load,current,render,beforeLeave,clearExported,register:(kind,getter)=>providers.set(kind,getter)});render();
  const mutations=new Set(['demo','random-black','all-black','clear','mask-empty','apply-size','fill-max-size','apply-face','manual-apply','solve','solve-parallel','formula-solve','formula-parallel','huge-shuffle','huge-paint','huge-paint-block','huge-apply-text','huge-clear','huge-mask-empty','huge-manual-apply','huge-solve','huge-solve-parallel','poly-shuffle','poly-solve','poly-formula']);
  function guard(event){const target=event.target.closest?.('button,canvas,select');if(!target||target.disabled||locked())return;const mutation=event.type==='click'&&(mutations.has(target.id)||target.matches('#net button[data-cell],#huge-grid button[data-row],[data-route-change]'))||event.type==='change'&&target.matches('#centers select');if(!mutation)return;try{beforeLeave();}catch(error){event.preventDefault();event.stopImmediatePropagation();if(target.matches('#centers select')){const active=current(),i=[...document.querySelectorAll('#centers select')].indexOf(target);target.value=active.snapshot.centers[i];}note(error.message,true);}}
  document.addEventListener('click',guard,true);document.addEventListener('change',guard,true);
  try{const loaded=sessionStorage.getItem('cube-route-loaded');if(loaded){sessionStorage.removeItem('cube-route-loaded');note('已载入 '+loaded+'，可用原来的上一步、下一步、运行和重置继续。');root.scrollTo(0,0);}}catch{}
})(typeof window!=='undefined'?window:globalThis);
