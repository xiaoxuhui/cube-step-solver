(function(root){
  const node=typeof module!=='undefined'&&module.exports;
  const {CuboidModel}=node?require('./cuboid'):root.Cuboid,core=node?require('./core'):root.CubeCore,Cube=node?require('./vendor/cube'):root.Cube;
  const cfop=node?require('./vendor/cfop'):root.rubiksCubeSolver;
  const faces=['U','R','F','D','L','B'],normals={U:[0,1,0],R:[1,0,0],F:[0,0,1],D:[0,-1,0],L:[-1,0,0],B:[0,0,-1]},opposite={U:'D',R:'L',F:'B',D:'U',L:'R',B:'F'};
  const token=(f,q)=>f+(Math.abs(q)===2?'2':q<0?"'":'');
  function rotate(v,axis,q){let [x,y,z]=v;for(let i=0;i<(q+4)%4;i++){if(axis==='X')[y,z]=[z,-y];else if(axis==='Y')[x,z]=[-z,x];else [x,y]=[y,-x];}return [x,y,z];}
  function cfopPhases(text,pocket=false){
    const input=['F','R','U','D','L','B'].map(f=>text.slice(faces.indexOf(f)*9,faces.indexOf(f)*9+9)).join('').toLowerCase();
    const solver=new cfop.Solver(input);solver.solve();const partitions=solver.getPartitions(),three=new CuboidModel();
    let basis=[[1,0,0],[0,1,0],[0,0,1]];
    const pending=(axis,q)=>basis=basis.map(v=>rotate(v,axis,q));
    const emit=(f,q)=>{const v=normals[f],original=basis.map(b=>b.reduce((sum,n,i)=>sum+n*v[i],0)),mapped=faces.find(f=>normals[f].every((n,i)=>n===original[i]));return token(mapped,q);};
    const stages=[];
    for(const [key,label]of [['cross','Cross · 十字'],['f2l','F2L · 前两层'],['oll','OLL · 末层定向'],['pll','PLL · 末层置换']]){
      const raw=(Array.isArray(partitions[key])?partitions[key]:[partitions[key]||'']).join(' ').split(/\s+/).filter(Boolean),moves=[];
      for(const word of raw){const f=word[0],q=word.includes('2')?2:/prime|'/i.test(word)?-1:1;
        if(pocket){if(/[URFDLBurfdlb]/.test(f))moves.push(token(f.toUpperCase(),q));continue;}
        if(/[URFDLB]/.test(f))moves.push(emit(f,q));
        else if(/[urfdlb]/.test(f)){const outer=three.normalize(token(f.toUpperCase(),q));pending(outer.axis,outer.turns);moves.push(emit(opposite[f.toUpperCase()],q));}
        else if(/[MES]/.test(f)){const axis={M:'X',E:'Y',S:'Z'}[f],turn=q*(f==='S'?1:-1);pending(axis,turn);moves.push(emit({X:'R',Y:'U',Z:'F'}[axis],-turn),emit({X:'L',Y:'D',Z:'B'}[axis],turn));}
        else throw Error('公式库返回了不支持的符号：'+word);
      }
      if(!pocket&&!basis.every((v,i)=>v.every((n,j)=>n===(i===j?1:0))))throw Error('公式阶段结束时朝向不一致，未返回未经验证的公式。');
      stages.push({key,label,tokens:moves});
    }
    if(pocket)return [{key:'face',label:'面先法 · 第一面及侧色对齐',tokens:[...stages[0].tokens,...stages[1].tokens]},{key:'orient',label:'面先法 · 末层定向',tokens:stages[2].tokens},{key:'permute',label:'面先法 · 末层置换',tokens:stages[3].tokens}];
    return stages;
  }
  function outerMove(model,word){const reference=new CuboidModel().normalize(word),a=['X','Y','Z'].indexOf(reference.axis);return {...reference,layer:reference.layer===0?0:model.dims[a]-1};}
  function action(model,word){return {token:word,moves:[outerMove(model,word)]};}
  function moveAction(model,move){const m=model.normalize(move);return {token:`${m.axis}[${m.layer+1}]${Math.abs(m.turns)===2?'2':m.turns<0?"'":''}`,moves:[m]};}
  function attach(model,stages){return stages.map(stage=>({...stage,actions:stage.actions||stage.tokens.map(t=>action(model,t))}));}
  function finish(model,text,stages,method,extra={}){
    const kept=[];let state=text,done=model.isSolved(state);
    for(const stage of attach(model,stages)){if(done)break;const actions=[];for(const step of stage.actions){if(done)break;const moves=[];for(const move of step.moves){state=model.apply(state,move);moves.push(move);if(model.isSolved(state)){done=true;break;}}actions.push({...step,moves});}kept.push({...stage,actions});}
    if(!model.isSolved(state))throw Error('公式未通过原始填色的正向验证，请检查输入。');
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
  function reductionRecord(model,history){
    const normalized=history.map(m=>model.normalize(m)),isOuter=m=>m.layer===0||m.layer===model.dims[['X','Y','Z'].indexOf(m.axis)]-1,first=normalized.findIndex(m=>!isOuter(m));
    // Undo only the unreduced suffix. Never replay any scrambling moves.
    const tail=first<0?[]:normalized.slice(first),correction=model.simplifyMoves([...tail].reverse().map(m=>model.inverse(m))),remaining=first<0?normalized:normalized.slice(0,first);
    const three=new CuboidModel();let virtual=three.solved;for(const m of remaining){const a=['X','Y','Z'].indexOf(m.axis);virtual=three.apply(virtual,{...m,layer:m.layer===0?0:2});}
    return {correction,virtual};
  }
  function solveExplicit(model,text,history){
    if(!model.dims.every(n=>n===model.dims[0]))throw Error('公式还原用于 N×N×N 正方体。长方体可继续使用原来的计算还原步骤。');
    model.validate(text);const n=model.dims[0],method=n===1?'一阶 · 朝向公式':n===2?'二阶 · 面先法':n===3?'三阶 · CFOP':'高阶 · 降阶法';
    if(model.isSolved(text))return finish(model,text,[],method);
    if(n===1){const moves=model.shortSolve(text,3,3000);if(!moves)throw Error('一阶颜色无法通过整体转动匹配目标。');return finish(model,text,[{key:'orientation',label:'一阶 · 整体朝向',actions:moves.map(m=>moveAction(model,m))}],method);}
    if(n===2){const completed=core.completePattern(model.solverPattern(text),Cube).asString();return finish(model,text,cfopPhases(completed,true),method);}
    if(n===3){let lastError;for(const frame of model.centerFrames()){
      let aligned=text;for(const m of frame.moves)aligned=model.apply(aligned,m);
      if(faces.some((f,i)=>aligned[i*9+4]!==f&&aligned[i*9+4]!=='*'))continue;
      try{const completed=core.completePattern(aligned,Cube).asString(),prefix=frame.moves.length?[{key:'orientation',label:'对齐中心朝向',actions:frame.moves.map(m=>moveAction(model,m))}]:[];return finish(model,text,[...prefix,...cfopPhases(completed)],method);}catch(e){lastError=e;}
    }throw lastError||Error('中心配色无法匹配目标。');}
    let reduced=reducedPattern(model,text),prefix=[],assisted=false;
    if(!reduced){
      if(!Array.isArray(history))throw Error('高阶公式需要已知打乱记录辅助还原中心和合棱，或先输入已经完成中心与合棱的状态。');
      let known=model.solved;for(const m of history)known=model.apply(known,m);
      if([...text].some((c,i)=>c!=='*'&&c!==known[i]))throw Error('当前填色与打乱记录不一致，无法验证高阶降阶公式。');
      const record=reductionRecord(model,history);reduced=record.virtual;assisted=true;
      let state=known,actual=text,lastUnsolvedCenter=-1;const all=[];
      if(!centersSolved(model,state))lastUnsolvedCenter=0;
      for(const move of record.correction){state=model.apply(state,move);actual=model.apply(actual,move);all.push(move);if(!centersSolved(model,state))lastUnsolvedCenter=all.length;
        if(model.isSolved(actual))return finish(model,text,[{key:'reduction',label:'记录辅助降阶 · 目标已完成',actions:all.map(m=>moveAction(model,m))}],method,{assisted:true,note:'已在第一次满足非黑色还原目标时停止，后续公式已删除。'});
        const projected=reducedPattern(model,state);if(projected){try{core.completePattern(projected,Cube);reduced=projected;break;}catch{}}
      }
      if(!reducedPattern(model,state))throw Error('记录辅助降阶验证失败。');
      const centerEnd=Math.min(all.length,lastUnsolvedCenter+1);
      prefix=[{key:'centers',label:'降阶 · 还原中心（记录辅助）',actions:all.slice(0,centerEnd).map(m=>moveAction(model,m))},{key:'edges',label:'降阶 · 合棱与保持降阶状态',actions:all.slice(centerEnd).map(m=>moveAction(model,m))}];
    }else prefix=[{key:'centers',label:'降阶 · 中心已完成',actions:[]},{key:'edges',label:'降阶 · 合棱已完成',actions:[]}];
    const completed=core.completePattern(reduced,Cube).asString();return finish(model,text,[...prefix,...cfopPhases(completed)],method,{assisted,note:assisted?'利用已知打乱记录构造并验证中心、合棱步骤，再按三阶 CFOP 还原。':'已验证中心和合棱，直接按三阶 CFOP 还原。'});
  }
  function solveSymbolic(model){
    if(!model.dims.every(n=>n===model.dims[0]))throw Error('公式还原只用于 N×N×N 正方体。');
    // The symbolic model already proves that its base colors match the targets.
    if(symbolicIsSolved(model))return {method:'高阶 · 降阶法',stages:[],assisted:true,note:'非黑色目标已经完成。'};
    const known=model.solution();if(!known.length)return {method:'高阶 · 降阶法',stages:[],assisted:true,note:'非黑色目标已经完成。'};
    if(!model.baselineSolved())throw Error('超大尺寸的公式还原需要与目标配色一致的基础填色。');
    const adapter={dims:model.dims,normalize:m=>model.normalize(m),inverse:m=>model.inverse([m])[0],simplifyMoves:moves=>model.groups(moves).flat()},record=reductionRecord(adapter,model.turns);
    const stages=[{key:'reduction',label:'降阶 · 还原中心与合棱（记录辅助）',actions:record.correction.map(m=>moveAction(adapter,m))},...attach(adapter,cfopPhases(record.virtual))];
    const check=new CuboidModel();let virtual=record.virtual;for(const stage of stages.slice(1))for(const step of stage.actions){const m=step.moves[0],a=['X','Y','Z'].indexOf(m.axis);virtual=check.apply(virtual,{...m,layer:m.layer===0?0:2});}if(!check.isSolved(virtual))throw Error('超大尺寸降阶公式验证失败。');
    const probe=model.constructor.restore(model.snapshot()),kept=[];let done=symbolicIsSolved(probe);
    for(const stage of stages){if(done)break;const actions=[];for(const step of stage.actions){if(done)break;probe.apply(step.moves);actions.push(step);done=symbolicIsSolved(probe);}kept.push({...stage,actions});}
    if(!done)throw Error('超大尺寸公式未通过完成验证。');
    return {method:'高阶 · 降阶法',stages:kept,assisted:true,stopAtFirstSolution:true,note:'不重放打乱；达到已验证的还原目标即停止，删除后续动作。'};
  }
  function symbolicIsSolved(model){
    if(model.baseFaces.every(c=>c==='*')){for(const edit of model.edits.values()){const color=model.baseColor(edit.face,edit.row,edit.col);if(color==='*')continue;if(color==='?')return false;let {p,n}=model.geometry(edit.face,edit.row,edit.col);for(const move of model.turns){const a=['X','Y','Z'].indexOf(move.axis);if(p[a]===2*move.layer-model.dims[a]+1){p=rotate(p,move.axis,move.turns);n=rotate(n,move.axis,move.turns);}}if(!normals[color]?.every((v,i)=>v===n[i]))return false;}return true;}
    if(!model.baselineSolved())return false;if(!model.turns.length)return true;
    if(model.turns.some(m=>m.layer!==0&&m.layer!==model.dims[['X','Y','Z'].indexOf(m.axis)]-1))return false;
    const three=new CuboidModel();let state=three.solved;for(const move of model.turns){state=three.apply(state,{...move,layer:move.layer===0?0:2});}return three.isSolved(state);
  }
  function schedule(model,stages,parallel){
    const out=[];for(let stageIndex=0;stageIndex<stages.length;stageIndex++){
      let block=[];const flush=()=>{if(!block.length)return;const group=model.normalizeGroup?model.normalizeGroup(block.flatMap(s=>s.moves)):model.group(block.flatMap(s=>s.moves));if(group.length)out.push({stageIndex,label:stages[stageIndex].label,tokens:block.map(s=>s.token),moves:group});block=[];};
      for(const step of stages[stageIndex].actions){if(!parallel){flush();out.push({stageIndex,label:stages[stageIndex].label,tokens:[step.token],moves:step.moves});}else{if(block.length&&block[0].moves[0].axis!==step.moves[0].axis)flush();block.push(step);}}flush();
    }return out;
  }
  const api={cfopPhases,solveExplicit,solveSymbolic,schedule,reducedPattern,centersSolved,symbolicIsSolved};if(node)module.exports=api;root.FormulaSolver=api;
})(typeof self!=='undefined'?self:globalThis);
