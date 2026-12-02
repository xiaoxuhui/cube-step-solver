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
    if(!journal||!Array.isArray(journal.records)||journal.records.length>10000||!Number.isInteger(journal.cursor)||journal.cursor<0||journal.cursor>journal.records.length)throw Error('路线回放位置无效');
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
  function describe(entry){const dims=entry.kind==='normal'?entry.snapshot.dimensions:entry.kind==='huge'?entry.snapshot.state.dimensions:null;return labels[entry.kind]+(dims?' · '+dims.join(' × '):'');}
  const api={key,validate,checkEntry,journal,describe};if(typeof module!=='undefined')module.exports=api;root.RouteLibrary=api;
  if(!root.document)return;
  let library={version:1,entries:[]},readError=false;
  const status=document.getElementById('route-library-status'),list=document.getElementById('route-library-list');
  const note=(text,error=false)=>{status.textContent=text;status.className='status'+(error?' error':'');};
  try{const saved=localStorage.getItem(key);if(saved)library=validate(saved);}catch{readError=true;note('路线库暂时无法读取，请先导出存档保留原数据。',true);}
  function write(next){try{localStorage.setItem(key,JSON.stringify(next));}catch{throw Error('原路线未能保存，本次操作未执行。请先导出存档并清理不需要的路线后重试。');}library=next;render();}
  function archive(kind,snapshot){
    if(readError)throw Error('路线库无法读取，本次操作未执行；请先导出存档保留原数据。');
    const entry=checkEntry({id:root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),createdAt:new Date().toISOString(),kind,snapshot:clone(snapshot)});
    const signature=JSON.stringify(entry.snapshot),existing=library.entries.find(e=>e.kind===kind&&JSON.stringify(e.snapshot)===signature);
    if(existing)return existing;
    write({version:1,entries:[entry,...library.entries]});note('原来的完整路线已自动保存。');return entry;
  }
  function current(){
    const special=localStorage.getItem('cube-puzzle-type');
    if(special&&special!=='normal'){const v=JSON.parse(localStorage.getItem('cube-types-v1'));if(v?.puzzles?.[special])return {kind:special,snapshot:v.puzzles[special]};}
    const kind=localStorage.getItem('cube-huge-active')==='1'?'huge':'normal',raw=localStorage.getItem(kind==='huge'?'cube-huge-v1':'cube-step-v1');if(!raw)return null;
    const snapshot=JSON.parse(raw);snapshot.manualJournal??={records:[],cursor:0};return {kind,snapshot};
  }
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
  function sequence(entry){const j=journal(entry);if(entry.kind==='normal'||entry.kind==='huge')return j.records.map((g,i)=>(i===j.cursor?'【':'')+g.map(m=>m.axis+'['+(m.layer+1)+'] '+m.turns*90+'°').join(' ∥ ')+(i===j.cursor?'】':'')).join('，');const P=root.PuzzleTypes,model=new P.PuzzleModel(entry.kind);return j.records.map((m,i)=>(i===j.cursor?'【':'')+model.token(m)+(i===j.cursor?'】':'')).join(' ');}
  function render(){
    if(!list)return;document.getElementById('route-library-count').textContent=library.entries.length+' 条';list.replaceChildren();
    if(!library.entries.length){const p=document.createElement('p');p.className='hint';p.textContent='还没有分叉路线。退回后再转动，会在这里保留旧路线。';list.append(p);return;}
    for(const entry of library.entries){
      const item=document.createElement('article');item.className='route-entry';item.dataset.routeId=entry.id;const title=document.createElement('h3');title.textContent=describe(entry);const j=journal(entry),summary=document.createElement('p');summary.className='hint';summary.textContent='完整路线 '+j.records.length+' 组 · 保存位置第 '+j.cursor+' 组';const time=document.createElement('p');time.className='route-time';time.textContent=new Date(entry.createdAt).toLocaleString('zh-CN',{hour12:false});
      const actions=document.createElement('div');actions.className='route-entry-actions';const open=document.createElement('button');open.className='secondary';open.dataset.routeLoad=entry.id;open.textContent='载入路线';open.onclick=()=>load(entry.id);const remove=document.createElement('button');remove.className='text-button';remove.textContent='删除';remove.onclick=()=>{if(!root.confirm('删除这条路线？请先导出存档保留备份。'))return;try{write({version:1,entries:library.entries.filter(e=>e.id!==entry.id)});note('该路线已删除，当前魔方未改变。');}catch(e){note(e.message,true);}};actions.append(open,remove);
      const details=document.createElement('details'),label=document.createElement('summary'),moves=document.createElement('p');label.textContent='查看完整步骤';moves.className='route-sequence';details.append(label,moves);details.ontoggle=()=>{if(details.open)moves.textContent=sequence(entry)||'这条路线只保存了起始状态。';};item.append(title,summary,time,actions,details);list.append(item);
    }
  }
  Object.assign(api,{archive,load,current,render});render();
  try{const loaded=sessionStorage.getItem('cube-route-loaded');if(loaded){sessionStorage.removeItem('cube-route-loaded');note('已载入 '+loaded+'，可用原来的上一步、下一步、运行和重置继续。');root.scrollTo(0,0);}}catch{}
})(typeof window!=='undefined'?window:globalThis);
