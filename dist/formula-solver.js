(function(root){
  const node=typeof module!=='undefined'&&module.exports;
  const {CuboidModel}=node?require('./cuboid'):root.Cuboid,core=node?require('./core'):root.CubeCore,Cube=node?require('./vendor/cube'):root.Cube;
  const cfop=node?require('./vendor/cfop'):root.rubiksCubeSolver,pocket=node?require('./pocket-formula'):root.PocketFormula,reduction=node?require('./reduction'):root.Reduction;
  const faces=['U','R','F','D','L','B'],normals={U:[0,1,0],R:[1,0,0],F:[0,0,1],D:[0,-1,0],L:[-1,0,0],B:[0,0,-1]},opposite={U:'D',R:'L',F:'B',D:'U',L:'R',B:'F'};
  const token=(f,q)=>f+(Math.abs(q)===2?'2':q<0?"'":'');
  function rotate(v,axis,q){let [x,y,z]=v;for(let i=0;i<(q+4)%4;i++){if(axis==='X')[y,z]=[z,-y];else if(axis==='Y')[x,z]=[-z,x];else [x,y]=[y,-x];}return [x,y,z];}
  function cfopPhases(text){
    const input=['F','R','U','D','L','B'].map(f=>text.slice(faces.indexOf(f)*9,faces.indexOf(f)*9+9)).join('').toLowerCase();
    const solver=new cfop.Solver(input);solver.solve();const partitions=solver.getPartitions(),three=new CuboidModel();
    let basis=[[1,0,0],[0,1,0],[0,0,1]];
    const pending=(axis,q)=>basis=basis.map(v=>rotate(v,axis,q));
    const emit=(f,q)=>{const v=normals[f],original=basis.map(b=>b.reduce((sum,n,i)=>sum+n*v[i],0)),mapped=faces.find(f=>normals[f].every((n,i)=>n===original[i]));return token(mapped,q);};
    const stages=[];
    for(const [key,label]of [['cross','Cross · 十字'],['f2l','F2L · 前两层'],['oll','OLL · 末层定向'],['pll','PLL · 末层置换']]){
      const raw=(Array.isArray(partitions[key])?partitions[key]:[partitions[key]||'']).join(' ').split(/\s+/).filter(Boolean),moves=[];
      for(const word of raw){const f=word[0],q=word.includes('2')?2:/prime|'/i.test(word)?-1:1;
        if(/[URFDLB]/.test(f))moves.push(emit(f,q));
        else if(/[urfdlb]/.test(f)){const outer=three.normalize(token(f.toUpperCase(),q));pending(outer.axis,outer.turns);moves.push(emit(opposite[f.toUpperCase()],q));}
        else if(/[MES]/.test(f)){const axis={M:'X',E:'Y',S:'Z'}[f],turn=q*(f==='S'?1:-1);pending(axis,turn);moves.push(emit({X:'R',Y:'U',Z:'F'}[axis],-turn),emit({X:'L',Y:'D',Z:'B'}[axis],turn));}
        else throw Error('公式库返回了不支持的符号：'+word);
      }
      if(!basis.every((v,i)=>v.every((n,j)=>n===(i===j?1:0))))throw Error('公式阶段结束时朝向不一致，未返回未经验证的公式。');
      stages.push({key,label,tokens:moves});
    }
    return stages;
  }
  function outerMove(model,word){const reference=new CuboidModel().normalize(word),a=['X','Y','Z'].indexOf(reference.axis);return {...reference,layer:reference.layer===0?0:model.dims[a]-1};}
  function action(model,word){return {token:word,moves:[outerMove(model,word)]};}
  function moveAction(model,move){const m=model.normalize(move);return {token:`${model.dims.every(n=>n===1)?m.axis.toLowerCase():m.axis+'['+(m.layer+1)+']'}${Math.abs(m.turns)===2?'2':m.turns<0?"'":''}`,moves:[m]};}
  function attach(model,stages){return stages.map(stage=>({...stage,actions:stage.actions||stage.tokens.map(t=>action(model,t))}));}
  function finish(model,text,stages,method,extra={}){
    const kept=[],state=[...text],began=Date.now();let wrong=state.reduce((sum,c,i)=>sum+(c!=='*'&&c!==model.cells[i].face?1:0),0),count=0;
    for(const stage of attach(model,stages)){if(!wrong)break;const actions=[];for(const step of stage.actions){if(!wrong)break;const moves=[];for(const move of step.moves){const p=model.sparsePermutation(move),values=Array.from(p.from,i=>state[i]);for(let j=0;j<p.to.length;j++){const i=p.to[j],target=model.cells[i].face;if(state[i]!=='*'&&state[i]!==target)wrong--;state[i]=values[j];if(state[i]!=='*'&&state[i]!==target)wrong++;}moves.push(move);if(++count%256===0&&Date.now()-began>30000)throw Error('公式正向验证超出本次计算预算，未输出未验证的方案。');}actions.push({...step,moves});}kept.push({...stage,actions});}
    if(wrong)throw Error('公式未通过原始填色的正向验证，请检查输入。');
    return {method,stages:kept,...extra,stopAtFirstSolution:true};
  }
  function centersSolved(model,text){return model.cells.every((g,i)=>g.row===0||g.col===0||g.row===model.shapes[g.face][0]-1||g.col===model.shapes[g.face][1]-1||text[i]==='*'||text[i]===g.face);}
  function reducedPattern(model,text){
    if(!centersSolved(model,text))return null;const n=model.dims[0],out=[];
    for(const f of faces){const offset=model.offsets[f];for(let r=0;r<3;r++)for(let c=0;c<3;c++){
      if(r===1&&c===1){out.push(f);continue;}
      if(r!==1&&c!==1){out.push(text[offset+(r===0?0:n-1)*n+(c===0?0:n-1)]);continue;}
      const values=new Set();for(let k=1;k<n-1;k++){const rr=r===1?k:r===0?0:n-1,cc=c===1?k:c===0?0:n-1,color=text[offset+rr*n+cc];if(color!=='*')values.add(color);}if(values.size>1)return null;out.push(values.size?[...values][0]:'*');
    }}return out.join('');
  }
  function solveExplicit(model,text,history){
    if(!model.dims.every(n=>n===model.dims[0]))throw Error('公式还原用于 N×N×N 正方体。长方体可继续使用原来的计算还原步骤。');
    model.validate(text);const n=model.dims[0],method=n===1?'一阶 · 朝向公式':n===2?'二阶 · 面先法':n===3?'三阶 · CFOP':'高阶 · 降阶后三阶阶段';
    if(model.isSolved(text))return finish(model,text,[],method);
    if(n===1){const moves=model.shortSolve(text,3,3000);if(!moves)throw Error('一阶颜色无法通过整体转动匹配目标。');return finish(model,text,[{key:'orientation',label:'一阶 · 整体朝向',actions:moves.map(m=>moveAction(model,m))}],method);}
    if(n===2){const completed=core.completePattern(model.solverPattern(text),Cube).asString(),corners=faces.flatMap((f,i)=>[0,2,6,8].map(j=>completed[i*9+j])).join('');return finish(model,text,pocket.solve(corners),method,{note:'Ortega 面先法：第一面 → OLL → PBL；不使用三阶投影公式或打乱记录。'});}
    if(n===3){let lastError;for(const frame of model.centerFrames()){
      let aligned=text;for(const m of frame.moves)aligned=model.apply(aligned,m);
      if(faces.some((f,i)=>aligned[i*9+4]!==f&&aligned[i*9+4]!=='*'))continue;
      try{const completed=core.completePattern(aligned,Cube).asString(),prefix=frame.moves.length?[{key:'orientation',label:'对齐中心朝向',actions:frame.moves.map(m=>moveAction(model,m))}]:[];return finish(model,text,[...prefix,...cfopPhases(completed)],method);}catch(e){lastError=e;}
    }throw lastError||Error('中心配色无法匹配目标。');}
    const simple=reduction.basic(model,text);if(simple)return finish(model,text,[{key:'basic',label:'降阶 · 基本图案定位',actions:simple.map(m=>({...moveAction(model,m),token:reduction.notation(m,n),formulaName:'按当前色块直接验证的基本转动',formulaId:0}))}],'高阶 · 降阶法');
    let state=text,prefix=[];if(!reducedPattern(model,state)){const prepared=reduction.plan(model,text,history);state=prepared.text;prefix=prepared.stages;}
    const variants=n%2?[[]]:[[],['oll'],['pll'],['oll','pll']];let lastError;
    for(const variant of variants){let current=state;const correction=[];try{
      for(const kind of variant){const stage=reduction.parityStage(model,kind);for(const a of stage.actions)current=model.applyGroup(current,a.moves);correction.push(stage);}
      const reduced=reducedPattern(model,current);if(!reduced)continue;const completed=core.completePattern(reduced,Cube).asString();
      return finish(model,text,[...prefix,...correction,...cfopPhases(completed)],'高阶 · 降阶法',{note:'按当前色块计算中心三循环、合棱、奇偶特例，再进入三阶 CFOP；每个结果均正向验证，不逆放打乱记录。'});
    }catch(error){lastError=error;if(error.message.includes('预算'))throw error;}}
    throw lastError||Error('当前高阶填色未能通过降阶与奇偶特例验证。');
  }
  function solveSymbolic(model){
    if(!model.dims.every(n=>n===model.dims[0]))throw Error('公式还原只用于 N×N×N 正方体。');
    if(symbolicIsSolved(model))return {method:'高阶 · 三阶阶段',stages:[],note:'非黑色目标已经完成。'};
    if(!model.baselineSolved()||model.turns.some(m=>m.layer!==0&&m.layer!==model.dims[['X','Y','Z'].indexOf(m.axis)]-1))throw Error('超大尺寸尚不支持通用中心、合棱公式；不会将逆转记录伪装成降阶法。可使用普通还原。');
    const adapter={dims:model.dims},three=new CuboidModel();let virtual=three.solved;for(const m of model.turns)virtual=three.apply(virtual,{...m,layer:m.layer===0?0:2});
    const stages=attach(adapter,cfopPhases(virtual));
    const probe=model.constructor.restore(model.snapshot()),kept=[];let done=symbolicIsSolved(probe);
    for(const stage of stages){if(done)break;const actions=[];for(const step of stage.actions){if(done)break;probe.apply(step.moves);actions.push(step);done=symbolicIsSolved(probe);}kept.push({...stage,actions});}
    if(!done)throw Error('超大尺寸公式未通过完成验证。');
    return {method:'高阶 · 三阶阶段',stages:kept,stopAtFirstSolution:true,note:'已确认中心和棱组完成；这里只执行三阶 CFOP 阶段。'};
  }
  function symbolicIsSolved(model){
    if(model.baseFaces.every(c=>c==='*')){for(const edit of model.edits.values()){const color=model.baseColor(edit.face,edit.row,edit.col);if(color==='*')continue;if(color==='?')return false;let {p,n}=model.geometry(edit.face,edit.row,edit.col);for(const move of model.turns){const a=['X','Y','Z'].indexOf(move.axis);if(p[a]===2*move.layer-model.dims[a]+1){p=rotate(p,move.axis,move.turns);n=rotate(n,move.axis,move.turns);}}if(!normals[color]?.every((v,i)=>v===n[i]))return false;}return true;}
    if(!model.baselineSolved())return false;if(!model.turns.length)return true;
    if(model.turns.some(m=>m.layer!==0&&m.layer!==model.dims[['X','Y','Z'].indexOf(m.axis)]-1))return false;
    const three=new CuboidModel();let state=three.solved;for(const move of model.turns){state=three.apply(state,{...move,layer:move.layer===0?0:2});}return three.isSolved(state);
  }
  function schedule(model,stages,parallel){
    const out=[];for(let stageIndex=0;stageIndex<stages.length;stageIndex++){
      const formulas=new Map();for(const a of stages[stageIndex].actions){if(a.formulaId===undefined)continue;if(!formulas.has(a.formulaId))formulas.set(a.formulaId,{formulaName:a.formulaName,formulaTokens:[]});formulas.get(a.formulaId).formulaTokens.push(a.token);}
      let block=[];const flush=()=>{if(!block.length)return;const group=model.normalizeGroup?model.normalizeGroup(block.flatMap(s=>s.moves)):model.group(block.flatMap(s=>s.moves));if(group.length)out.push({stageIndex,label:stages[stageIndex].label,tokens:block.map(s=>s.token),moves:group,...formulas.get(block[0].formulaId)});block=[];};
      for(const step of stages[stageIndex].actions){if(!parallel){flush();out.push({stageIndex,label:stages[stageIndex].label,tokens:[step.token],moves:step.moves,...formulas.get(step.formulaId)});}else{if(block.length&&(block[0].moves[0].axis!==step.moves[0].axis||block[0].formulaId!==step.formulaId))flush();block.push(step);}}flush();
    }return out;
  }
  const api={cfopPhases,solveExplicit,solveSymbolic,schedule,reducedPattern,centersSolved,symbolicIsSolved};if(node)module.exports=api;root.FormulaSolver=api;
})(typeof self!=='undefined'?self:globalThis);
