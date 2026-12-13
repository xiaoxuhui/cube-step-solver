(function(root){
  'use strict';
  const axes=['X','Y','Z'],front={x:0,y:0,z:0,roll:0},limit=10000;
  function words(text){if(typeof text!=='string'||!text.trim())throw Error('请输入公式，例如 R U R\' U\'。');if(text.length>200000)throw Error('公式过长，请拆分输入。');const s=text.trim().replaceAll('　',' ').replaceAll('’',"'").replaceAll('′',"'");if(/[\t\r\n]/.test(s))throw Error('每条指令之间必须用空格分隔，不能用换行或 Tab。');const tokens=s.split(/ +/);if(tokens.length>limit)throw Error('一次最多输入 10000 条指令。');return tokens;}
  function cube(tokens,dims){let count=0;return tokens.map((word,i)=>{
    const m=/^(?:(\d+)?([URFDLB])(w)?|([urfdlb])|([xyzXYZ])|([MES]))(2'?|')?$/.exec(word);if(!m)throw Error(`第 ${i+1} 条“${word}”无效。指令中间必须有空格，例如 R U R' U'，不能写成 RU。`);
    const q=m[7]?.includes('2')?2:m[7]==="'"?-1:1;let axis,sign=1,layers=[];
    if(m[5]){axis=axes.indexOf(m[5].toUpperCase());if(dims[axis]>limit-count)throw Error('整体转动展开后超过 10000 次层转动，请缩小尺寸或拆分公式。');layers=Array.from({length:dims[axis]},(_,j)=>j);}
    else if(m[6]){axis={M:0,E:1,S:2}[m[6]];if(dims[axis]<3||dims[axis]%2===0)throw Error(`${word} 需要该方向为至少三层的奇数尺寸；偶数阶请使用 2R 等明确层号。`);sign=m[6]==='S'?1:-1;layers=[Math.floor(dims[axis]/2)];}
    else{const face=(m[2]||m[4]).toUpperCase();axis={R:0,L:0,U:1,D:1,F:2,B:2}[face];sign='RUF'.includes(face)?1:-1;const wide=!!(m[3]||m[4]),depth=m[1]?Number(m[1]):wide?2:1;if(!Number.isSafeInteger(depth)||depth<1||depth>dims[axis])throw Error(`${word} 的层数超出当前尺寸。`);if(wide&&depth>limit-count)throw Error('宽层转动展开后超过 10000 次层转动。');layers=wide?Array.from({length:depth},(_,j)=>sign>0?dims[axis]-1-j:j):[sign>0?dims[axis]-depth:depth-1];}
    if(Math.abs(q)!==2&&dims[(axis+1)%3]!==dims[(axis+2)%3])throw Error(`${word} 的截面不是正方形，只能使用 180° 指令（带 2）。`);count+=layers.length;if(count>limit)throw Error('公式展开后超过 10000 次层转动，请拆分输入。');return layers.map(layer=>({axis:axes[axis],layer,turns:q===2?2:q*sign}));
  });}
  function compile(text,active){const tokens=words(text),node=typeof module==='object',R=node?require('./route-playback.js'):root.RoutePlayback,P=node?require('./puzzle-models.js'):root.PuzzleTypes;
    if(['normal','huge'].includes(active.kind)){
      const dims=active.kind==='normal'?active.snapshot.dimensions:active.snapshot.state.dimensions,map=R.orientation(front,active.snapshot.view),localDims=axes.map((_,i)=>{const e=[0,0,0];e[i]=1;const n=map(e);return dims[n.findIndex(x=>Math.abs(x)>.5)];}),records=cube(tokens,localDims),source={kind:'normal',snapshot:{dimensions:localDims,view:front,manualJournal:{records,cursor:0}}};return R.mapRecords(source,active);
    }
    if(active.kind==='compound'){const C=node?require('./compound-kinematics.js'):root.CompoundCube,model=new C.CompoundModel(active.snapshot.config);return tokens.flatMap((token,i)=>{const m=/^(?:([A-L]):)?(.+)$/.exec(token),body=m[1]?m[1].charCodeAt(0)-65:active.snapshot.selectedBody??0;if(body>=model.config.count)throw Error('第 '+(i+1)+' 条指令的魔方编号不存在。');return cube([m[2]],Array(3).fill(model.config.order)).flat().map(move=>model.check({...move,body}));});}
    const model=new P.PuzzleModel(active.kind,active.snapshot.order??3);let records;
    if(active.kind==='mirror'){records=cube(tokens,Array(3).fill(model.order)).flatMap(group=>group.map(m=>model.cubeMove(m)));}
    else records=tokens.map((word,i)=>{let index=model.moves.findIndex(m=>m.name===word);if(index<0)index=model.moves.findIndex(m=>[m.name+"'",m.name+'2',m.name+"2'"].includes(word));if(index<0)throw Error(`第 ${i+1} 条“${word}”无效；${active.kind==='megaminx'?'五魔方使用 F1 至 F12':'金字塔使用 U L R B 和 u l r b'}，中间必须有空格。`);const suffix=word.slice(model.moves[index].name.length),turns=suffix?.includes('2')?2:suffix==="'"?-1:1;return model.normalize({index,turns});});
    return R.mapRecords({kind:active.kind,snapshot:{order:model.order,view:front,records}},active);
  }
  const api={words,cube,compile};if(typeof module==='object')module.exports=api;root.FormulaMoveInput=api;if(!root.document)return;
  const input=document.getElementById('formula-move-text'),status=document.getElementById('formula-move-status');document.getElementById('formula-move-load').onclick=()=>{try{const active=root.RouteLibrary.current();if(!active)throw Error('请先选择魔方。');const locked=root.SpecialPuzzleApp?.type!=='normal'?root.SpecialPuzzleApp?.locked:document.getElementById(root.HugeCubeApp.active?'huge-draw-turn':'draw-turn')?.disabled;if(locked)throw Error('请先暂停运行，等当前转动完成后再加载公式。');const records=compile(input.value,active);root.RouteLibrary.beforeLeave();if(active.kind==='normal')root.CubeNormalFormulaAdapter.loadPath(records);else if(active.kind==='huge')root.HugeCubeApp.loadPath(records);else root.SpecialPuzzleApp.loadPath(records);status.className='status success';status.textContent=`已加载 ${words(input.value).length} 条公式指令，当前魔方尚未转动。多联体按编号和各魔方自身的 XYZ 轴解释；请使用原来的下一步、运行和重置按钮。`;}catch(e){status.className='status error';status.textContent=e.message;}};
})(typeof window==='undefined'?globalThis:window);
