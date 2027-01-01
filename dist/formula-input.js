(function(root){
  'use strict';
  const axes=['X','Y','Z'],front={x:0,y:0,z:0,roll:0},limit=10000;
  function words(text){
    if(typeof text!=='string'||!text.trim())throw Error('请输入公式，例如 R U R\' U\'。');
    if(text.length>200000)throw Error('公式过长，请拆分输入。');
    const s=text.trim().replaceAll('　',' ').replaceAll('’',"'").replaceAll('′',"'");
    if(/[\t\r\n]/.test(s))throw Error('每条指令之间必须用空格分隔，不能用换行或 Tab。');
    let at=0;
    const spaces=()=>{const start=at;while(s[at]===' ')at++;return at>start;};
    const append=(out,list)=>{if(out.length+list.length>limit)throw Error('括号展开后一次最多输入 10000 组指令。');out.push(...list);};
    function unit(depth){
      if(at>=s.length||s[at]==='+'||s[at]===')')throw Error('加号两侧必须是完整指令，不能连续或单独使用加号。');
      if(s[at]==='('){
        const tuple=/^\([+-]?\d+[,，][+-]?\d+\)/.exec(s.slice(at));
        if(tuple){at+=tuple[0].length;return {list:[tuple[0]],group:false};}
        if(depth>=32)throw Error('括号最多嵌套 32 层，请拆分公式。');
        at++;const inner=sequence(depth+1,true);if(s[at]!==')')throw Error('公式括号不匹配。');at++;
        if(!inner.length)throw Error('重复组不能为空。');
        const suffix=/^\d+/.exec(s.slice(at));let times=1;
        if(suffix){times=Number(suffix[0]);at+=suffix[0].length;}
        if(!Number.isSafeInteger(times)||times<1||times>limit||at<s.length&&![' ',')','+'].includes(s[at]))throw Error('括号后的重复次数必须是 1 到 10000 的正整数；步骤之间必须用空格分隔。');
        if(inner.length>Math.floor(limit/times))throw Error('括号展开后一次最多输入 10000 组指令。');
        const list=[];for(let i=0;i<times;i++)append(list,inner);return {list,group:true};
      }
      const start=at;while(at<s.length&&![' ','+','(',')'].includes(s[at]))at++;
      return {list:[s.slice(start,at)],group:false};
    }
    function sequence(depth,nested){
      const out=[];spaces();
      while(at<s.length&&s[at]!==')'){
        const first=unit(depth);let separated=spaces(),token=first.list[0],plus=false;
        while(s[at]==='+'){
          if(first.group)throw Error('加号只能连接单个转动；括号重复组之间请用空格分隔。');
          at++;spaces();const next=unit(depth);if(next.group)throw Error('加号只能连接单个转动；括号重复组之间请用空格分隔。');
          token+='+'+next.list[0];plus=true;separated=spaces();
        }
        append(out,plus?[token]:first.list);
        if(at<s.length&&s[at]!==')'&&!separated)throw Error('步骤之间必须用空格分隔，括号后的数字紧接右括号。');
      }
      if(!nested&&at<s.length)throw Error('公式括号不匹配。');return out;
    }
    return sequence(0,false);
  }
  function members(word){let depth=0,start=0;const out=[];for(let i=0;i<word.length;i++){if(word[i]==='(')depth++;if(word[i]===')')depth--;if(depth<0)throw Error('公式括号不匹配。');if(word[i]==='+'&&depth===0){out.push(word.slice(start,i));start=i+1;}}if(depth)throw Error('公式括号不匹配。');out.push(word.slice(start));if(out.some(p=>!p))throw Error('加号两侧必须是完整指令，不能连续或单独使用加号。');return out;}
  function cube(tokens,dims,shape=false){let count=0;return tokens.map((word,i)=>{
    const m=/^(?:(\d+)?([URFDLBurfdlb])(w)?|([xyzXYZ])|([MESmes]))(2'?|')?$/.exec(word);if(!m)throw Error(`第 ${i+1} 条“${word}”无效。指令中间必须有空格，例如 R U R' U'，不能写成 RU。`);
    const q=m[6]?.includes('2')?2:m[6]==="'"?-1:1;let axis,sign=1,layers=[];
    if(m[4]){axis=axes.indexOf(m[4].toUpperCase());if(dims[axis]>limit-count)throw Error('整体转动展开后超过 10000 次层转动，请缩小尺寸或拆分公式。');layers=Array.from({length:dims[axis]},(_,j)=>j);}
    else if(m[5]){const letter=m[5].toUpperCase(),inner=m[5]!==letter;axis={M:0,E:1,S:2}[letter];sign=letter==='S'?1:-1;
      if(inner){const size=dims[axis]-2;if(size<1)throw Error(`${word} 需要至少三层，当前尺寸没有可转的内层。`);if(size>limit-count)throw Error('内层块转动展开后超过 10000 次层转动，请拆分公式。');layers=Array.from({length:size},(_,i)=>i+1);}
      else{if(dims[axis]<3||dims[axis]%2===0)throw Error(`${word} 仅表示至少三层的奇数尺寸正中一层；偶数阶可用小写 m/e/s 转全部内层，或用 2R 等指定单层。`);layers=[Math.floor(dims[axis]/2)];}}
    else{const face=m[2].toUpperCase();axis={R:0,L:0,U:1,D:1,F:2,B:2}[face];sign='RUF'.includes(face)?1:-1;const wide=!!m[3]||m[2]!==face,depth=m[1]?Number(m[1]):wide?2:1;if(!Number.isSafeInteger(depth)||depth<1||depth>dims[axis])throw Error(`${word} 的层数超出当前尺寸。`);if(wide&&depth>limit-count)throw Error('宽层转动展开后超过 10000 次层转动。');layers=wide?Array.from({length:depth},(_,j)=>sign>0?dims[axis]-1-j:j):[sign>0?dims[axis]-depth:depth-1];}
    if(Math.abs(q)!==2&&(shape?(dims[(axis+1)%3]-dims[(axis+2)%3])%2!==0:dims[(axis+1)%3]!==dims[(axis+2)%3]))throw Error(`${word} 的截面不是正方形，只能使用 180° 指令（带 2）。`);count+=layers.length;if(count>limit)throw Error('公式展开后超过 10000 次层转动，请拆分输入。');return layers.map(layer=>({axis:axes[axis],layer,turns:q===2?2:q*sign}));
  });}
  function nativeBlock(model,group){const parts=group.map(m=>model.cubeMove(m));return parts.length>1?model.normalize({parallel:parts}):parts[0];}
  function compilePlain(text,active,deferValidation=false){const tokens=words(text),node=typeof module==='object',R=node?require('./route-playback.js'):root.RoutePlayback,P=node?require('./puzzle-models.js'):root.PuzzleTypes;
    if(['normal','huge'].includes(active.kind)){
      const dims=active.kind==='normal'?active.snapshot.dimensions:active.snapshot.state.dimensions,map=R.orientation(front,active.snapshot.view),localDims=axes.map((_,i)=>{const e=[0,0,0];e[i]=1;const n=map(e);return dims[n.findIndex(x=>Math.abs(x)>.5)];}),records=cube(tokens,localDims,active.kind==='normal'),source={kind:'normal',snapshot:{dimensions:localDims,view:front,manualJournal:{records,cursor:0}}};return R.mapRecords(source,active);
    }
    if(active.kind==='compound'){const C=node?require('./compound-kinematics.js'):root.CompoundCube,model=new C.CompoundModel(active.snapshot.config);return tokens.flatMap((token,i)=>{const m=/^(?:([A-L]):)?(.+)$/.exec(token),body=m[1]?m[1].charCodeAt(0)-65:active.snapshot.selectedBody??0;if(body>=model.config.count)throw Error('第 '+(i+1)+' 条指令的魔方编号不存在。');return cube([m[2]],Array(3).fill(model.config.order)).flat().map(move=>model.check({...move,body}));});}
    if(['ghost','square'].includes(active.kind)){const model=new P.PuzzleModel(active.kind,active.snapshot.order),records=[];for(const token of tokens){if(active.kind==='square'){const pair=/^\(([+-]?\d+),([+-]?\d+)\)$/.exec(token.replaceAll('，',','));if(pair){const m=model.normalize({index:3,turns:1,a:Number(pair[1]),b:Number(pair[2])});if(!model.isNoop(m))records.push(m);continue;}if(['/','R',"/'","R'"].includes(token)){records.push({index:2,turns:token.endsWith("'")?-1:1});continue;}const m=/^([UD])(\d+)?(')?$/.exec(token);if(!m)throw Error('SQ 使用 (1,-1) / 或 U、D，动作之间必须空格。');records.push(model.normalize({index:m[1]==='U'?0:1,turns:(m[2]?Number(m[2]):1)*(m[3]?-1:1)}));}else if(token.startsWith('G')){let index=model.moves.findIndex(s=>s.ghostPhase&&s.name===token),turns=1;if(index<0){index=model.moves.findIndex(s=>s.ghostPhase&&[s.name+"'",s.name+'2',s.name+"2'"].includes(token));if(index<0)throw Error('鬼魔方错层使用 G1、G2 等层号。');const suffix=token.slice(model.moves[index].name.length);turns=(suffix.includes('2')?2:1)*(suffix.endsWith("'")?-1:1);}records.push(model.normalize({index,turns}));}else records.push(...cube([token],Array(3).fill(model.order)).map(group=>nativeBlock(model,group)));}if(records.reduce((n,m)=>n+(m.parallel?.length||1),0)>limit)throw Error('公式展开后超过 10000 个转层动作，请拆分输入。');if(!deferValidation)model.validatePath([...(active.snapshot.base||[]),...(active.snapshot.records||[]).slice(0,active.snapshot.cursor||0),...records]);return records;}
    const model=new P.PuzzleModel(active.kind,active.snapshot.order??3);let records;
    if(active.kind==='mirror'){records=cube(tokens,Array(3).fill(model.order)).map(group=>nativeBlock(model,group));}
    else records=tokens.map((word,i)=>{let index=model.moves.findIndex(m=>m.name===word);if(index<0)index=model.moves.findIndex(m=>[m.name+"'",m.name+'2',m.name+"2'"].includes(word));if(index<0)throw Error(`第 ${i+1} 条“${word}”无效；${active.kind==='megaminx'?'五魔方使用 F1 至 F12':'金字塔使用 U L R B 和 u l r b'}，中间必须有空格。`);const suffix=word.slice(model.moves[index].name.length),turns=suffix?.includes('2')?2:suffix==="'"?-1:1;return model.normalize({index,turns});});
    return R.mapRecords({kind:active.kind,snapshot:{order:model.order,view:front,records}},active);
  }
  function withinBudget(records){let count=0;for(const record of records){count+=Array.isArray(record)?record.length:record.parallel?.length||1;if(count>limit)throw Error('公式展开后超过 10000 个转层动作，请拆分输入。');}return records;}
  function compile(text,active){
    const tokens=words(text),groups=tokens.map(members);if(!groups.some(g=>g.length>1))return withinBudget(compilePlain(text,active));
    if(active.kind==='compound')throw Error('多联体的同时转动尚未接入，当前加号分组未加载。');
    const isCube=['normal','huge'].includes(active.kind),P=typeof module==='object'?require('./puzzle-models.js'):root.PuzzleTypes,model=isCube?null:new P.PuzzleModel(active.kind,active.snapshot.order??3),records=[];let count=0;
    for(let i=0;i<groups.length;i++){
      try{
        const compiled=groups[i].flatMap(word=>{const result=compilePlain(word,active,true);if(!result.length)throw Error('并行组中不能包含空动作。');return isCube?result.flat():result;}),parts=isCube?compiled:compiled.flatMap(m=>m.parallel||[m]);count+=parts.reduce((n,p)=>n+(p.parallel?.length||1),0);if(count>limit)throw Error('公式展开后超过 10000 个转层动作。');
        if(groups[i].length===1){records.push(...(isCube?[parts]:compiled));continue;}
        if(isCube){const axis=parts[0].axis,seen=new Set();for(const p of parts){if(p.axis!==axis)throw Error('加号连接的动作不是同一转轴，不能并行。');if(seen.has(p.layer))throw Error('加号连接的动作包含重叠层，不能并行。');seen.add(p.layer);}records.push(parts);}
        else if(active.kind==='square'){
          const rings=new Map();for(const p of parts){const atoms=p.index===3?[...(p.a?[{index:0,turns:p.a}]:[]),...(p.b?[{index:1,turns:p.b}]:[])]:[p];for(const atom of atoms){if(atom.index>1)throw Error('SQ 切转与上下层不是同一转轴，不能并行。');if(rings.has(atom.index))throw Error('加号连接的 SQ 动作包含重叠层，不能并行。');rings.set(atom.index,atom.turns);}}records.push(model.normalize({index:3,turns:1,a:rings.get(0)||0,b:rings.get(1)||0}));
        }else records.push(model.normalize({parallel:parts}));
      }catch(error){throw Error('第 '+(i+1)+' 组“'+tokens[i]+'”：'+error.message);}
    }
    model?.validatePath?.([...(active.snapshot.base||[]),...(active.snapshot.records||[]).slice(0,active.snapshot.cursor||0),...records]);return withinBudget(records);
  }
  const api={words,members,cube,compile};if(typeof module==='object')module.exports=api;root.FormulaMoveInput=api;if(!root.document)return;
  const input=document.getElementById('formula-move-text'),status=document.getElementById('formula-move-status');document.getElementById('formula-move-load').onclick=()=>{try{const active=root.RouteLibrary.current();if(!active)throw Error('请先选择魔方。');const locked=root.SpecialPuzzleApp?.type!=='normal'?root.SpecialPuzzleApp?.locked:document.getElementById(root.HugeCubeApp.active?'huge-draw-turn':'draw-turn')?.disabled;if(locked)throw Error('请先暂停运行，等当前转动完成后再加载公式。');const records=compile(input.value,active);root.RouteLibrary.beforeLeave();if(active.kind==='normal')root.CubeNormalFormulaAdapter.loadPath(records);else if(active.kind==='huge')root.HugeCubeApp.loadPath(records);else root.SpecialPuzzleApp.loadPath(records);status.className='status success';status.textContent=`已加载 ${words(input.value).length} 组公式指令，加号组将同时转动；当前魔方尚未转动。鬼魔方／SQ 按机构固定方向解释，多联体按成员轴解释；请使用原来的下一步、运行和重置按钮。`;}catch(e){status.className='status error';status.textContent=e.message;}};
})(typeof window==='undefined'?globalThis:window);
