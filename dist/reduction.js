/* Constructive reduction with centre/wing 3-cycles, not inverse scramble playback.
 * Pairing/parity reference: https://www.cubeskills.com/uploads/pdf/tutorials/beginners-method-for-solving-the-4x4-cube.pdf
 * Commutators: https://www.ryanheise.com/cube/commutators.html
 */
(function(root){
 const node=typeof module==='object'&&module.exports,{CuboidModel}=node?require('./cuboid'):root.Cuboid;
 const axes=['X','Y','Z'],faces=['U','R','F','D','L','B'],cache=new Map();
 const key=(p,n)=>p.join(',')+'|'+n.join(',');
 const inverse=word=>[...word].reverse().map(m=>({...m,turns:Math.abs(m.turns)===2?2:-m.turns}));
 function rotate(v,axis,q){let [x,y,z]=v;for(let i=0;i<(q+4)%4;i++){if(axis==='X')[y,z]=[z,-y];else if(axis==='Y')[x,z]=[-z,x];else [x,y]=[y,-x];}return [x,y,z];}
 function canonical(t){let i=t.indexOf(Math.min(...t));return [t[i],t[(i+1)%3],t[(i+2)%3]];}
 function cycleKey(t){const a=canonical(t);return a[0]*576+a[1]*24+a[2];}
 function notation(m,n){const a=axes.indexOf(m.axis),positive=m.layer>=n/2,depth=positive?n-m.layer:m.layer+1,f=positive?['R','U','F'][a]:['L','D','B'][a],q=m.turns*(positive?1:-1);return (depth===1?'':String(depth))+f+(Math.abs(q)===2?'2':q<0?"'":'');}
 function orbit(model,index){const ids=[index],seen=new Set(ids);for(let j=0;j<ids.length;j++){const g=model.cells[ids[j]];for(const axis of axes){const i=model.positions.get(key(rotate(g.p,axis,1),rotate(g.n,axis,1)));if(!seen.has(i)){seen.add(i);ids.push(i);}}}return ids;}
 function permutations(model,ids,moves){const local=new Map(ids.map((v,i)=>[v,i])),n=model.dims[0];return moves.map(m=>ids.map(i=>{const g=model.cells[i],a=axes.indexOf(m.axis);if(g.p[a]!==2*m.layer-n+1)return local.get(i);return local.get(model.positions.get(key(rotate(g.p,m.axis,m.turns),rotate(g.n,m.axis,m.turns))));}));}
 function compose(word,moves,perms){let p=Array.from({length:24},(_,i)=>i);for(const m of word){let i=moves.findIndex(g=>g.axis===m.axis&&g.layer===m.layer&&g.turns===m.turns);if(i<0)throw Error('交换子包含未登记转动。');p=p.map(v=>perms[i][v]);}return p;}
 function catalogue(model,ids,base,outerOnly){
   const n=model.dims[0],r=n-1,coordinates=outerOnly?[-r,r]:[...new Set(ids.flatMap(i=>model.cells[i].p))].sort((a,b)=>a-b),moves=[];
   for(const axis of axes)for(const c of coordinates)for(const turns of [1,-1,2])moves.push({axis,layer:(c+r)/2,turns});
   const perms=permutations(model,ids,moves);
   // The wing base uses an inner slice, while its setup moves stay on outer faces.
   const all=outerOnly?[...moves,...base.filter(m=>!moves.some(g=>g.axis===m.axis&&g.layer===m.layer&&g.turns===m.turns))]:moves,allPerms=outerOnly?permutations(model,ids,all):perms;
   const p=compose(base,all,allPerms),moved=p.map((v,i)=>v===i?-1:i).filter(i=>i>=0);if(moved.length!==3)throw Error('交换子未形成纯三循环，未返回公式。');
   const initial=canonical([moved[0],p[moved[0]],p[p[moved[0]]]]),signature=(outerOnly?'w:':'c:')+cycleKey(initial)+':'+perms.map(p=>p.join(',')).join(';');let table=cache.get(signature);
   if(!table){const start=cycleKey(initial);table=new Map([[start,{tuple:initial,parent:null,g:-1}]]);const queue=[start];for(let j=0;j<queue.length;j++){const at=queue[j],entry=table.get(at);for(let g=0;g<moves.length;g++){const tuple=canonical(entry.tuple.map(i=>perms[g][i])),next=cycleKey(tuple);if(!table.has(next)){table.set(next,{tuple,parent:at,g});queue.push(next);}}}if(table.size!==(outerOnly?3520:4048))throw Error('三循环公式覆盖验证失败。');cache.set(signature,table);}
   function word(tuple){let entry=table.get(cycleKey(tuple));if(!entry)return null;const path=[];while(entry.parent!==null){path.push(moves[entry.g]);entry=table.get(entry.parent);}path.reverse();return [...inverse(path),...base,...path];}
   return {word,table};
 }
 function parity(permutation){let result=0;for(let i=0;i<permutation.length;i++)for(let j=i+1;j<permutation.length;j++)if(permutation[i]>permutation[j])result^=1;return result;}
 function plan(model,input,history,options={}){
   const n=model.dims[0],r=n-1;if(n<4||model.dims.some(d=>d!==n))throw Error('降阶法需要四阶或更高的正方体。');
   const began=Date.now(),limit=100000;let state=[...input],turnCount=0,formulaId=0;
   const layered=!!options.layered,jobs=[];let targetStage=null;
   const stages=[{key:'orientation',label:'降阶 · 对齐中心朝向',actions:[]},{key:'centers',label:'降阶 · 中心三循环',actions:[]},{key:'edges',label:'降阶 · 合棱与翼棱三循环',actions:[]}];
   if(state.includes('*')){if(!Array.isArray(history))throw Error('当前高阶降阶计算需要完整颜色，或可验证的转动记录来补全被忽略的颜色。');let known=model.solved;for(let i=0;i<history.length;i++){known=model.apply(known,history[i]);if(i%256===255)guard();}if(state.some((c,i)=>c!=='*'&&c!==known[i]))throw Error('填色与记录不一致，不能补全高阶色块。');state=state.map((c,i)=>c==='*'?known[i]:c);}
   function guard(){if(turnCount>limit||Date.now()-began>30000)throw Error('当前状态的降阶公式超出本次计算预算，未输出未经验证的方案。');}
   function emit(stage,word,name){if(targetStage)stage=targetStage;const id=formulaId++;for(const m of word){stage.actions.push({token:notation(m,n),moves:[{...m}],formulaName:name,formulaId:id});turnCount++;}guard();}
   function apply(word){let text=state.join('');for(const m of word)text=model.apply(text,m);state=[...text];}
   if(n%2){const three=new CuboidModel(),draft=Array(54).fill('*');faces.forEach((f,i)=>draft[i*9+4]=state[model.offsets[f]+Math.floor(n/2)*n+Math.floor(n/2)]);let frame=null;
     for(const candidate of three.centerFrames()){let text=draft.join('');for(const m of candidate.moves)text=three.apply(text,m);if(faces.every((f,i)=>text[i*9+4]===f)){frame=candidate;break;}}
     if(!frame)throw Error('奇数阶正中心配色无法通过整体朝向对齐。');
     for(const m of frame.moves){const group=Array.from({length:n},(_,layer)=>({...m,layer}));stages[0].actions.push({token:m.axis.toLowerCase()+(m.turns===2?'2':m.turns<0?"'":''),moves:group,formulaName:'整体朝向',formulaId:formulaId++});apply(group);turnCount+=n;}
   }
   const seenCenters=new Set();
   function relocate(ids,labels,cat,wing=false,only=null){
     const labelsNow=labels;
     function effect(tuple){const [a,b,c]=tuple,ia=ids[a],ib=ids[b],ic=ids[c];[state[ia],state[ib],state[ic]]=[state[ic],state[ia],state[ib]];if(wing){const oa=other(ia),ob=other(ib),oc=other(ic);[state[oa],state[ob],state[oc]]=[state[oc],state[oa],state[ob]];}[labelsNow[a],labelsNow[b],labelsNow[c]]=[labelsNow[c],labelsNow[a],labelsNow[b]];}
     function groupId(i){const p=model.cells[ids[i]].p;return p.map(x=>Math.abs(x)===r?String(x):'_').join(',');}
     for(const i of only||Array.from({length:24},(_,i)=>i)){if(labelsNow[i]===i)continue;const j=labelsNow.indexOf(i),double=labelsNow.indexOf(j),k=double!==i&&double!==j?double:labelsNow.findIndex((v,p)=>p!==i&&p!==j&&v!==p);if(k<0)throw Error('三循环奇偶校验失败。');const desired=[j,i,k];let word=cat.word(desired);
       if(!word&&wing){let tuple=desired;for(let q=0;q<3;q++){const t=[desired[q],desired[(q+1)%3],desired[(q+2)%3]];if(groupId(t[0])===groupId(t[1])){tuple=t;break;}}const [a,b,c]=tuple;
         let found=null;for(let d=0;d<24&&!found;d++)for(let e=0;e<24&&!found;e++){if([a,b,c].includes(d)||[a,b,c,d].includes(e))continue;const q=cat.word([d,b,e]),middle=cat.word([a,d,c]);if(q&&middle)found=[...inverse(q),...middle,...q];}word=found;
       }
       if(!word)throw Error('没有找到适用的三循环公式。');emit(stages[wing?2:1],word,layered?(wing?'层内翼棱 · 纯三循环交换子':'层内中心 · 纯三循环交换子'):(wing?'合棱 · 翼棱三循环交换子':'中心 · 三循环交换子'));effect(desired);
     }
   }
   function other(index){const g=model.cells[index],normal=g.p.map((v,a)=>g.n[a]===0&&Math.abs(v)===r?Math.sign(v):0);return model.positions.get(key(g.p,normal));}
   for(let row=1;row<n-1;row++)for(let col=1;col<n-1;col++){
     const index=model.offsets.U+row*n+col;if(seenCenters.has(index))continue;const ids=orbit(model,index);ids.forEach(i=>seenCenters.add(i));if(ids.length===6)continue;if(ids.length!==24)throw Error('中心轨道大小无效。');
     const targets=new Map();for(let i=0;i<24;i++){const color=model.cells[ids[i]].face;if(!targets.has(color))targets.set(color,[]);targets.get(color).push(i);}const labels=Array(24).fill(-1);
     for(let i=0;i<24;i++){const color=state[ids[i]],bucket=targets.get(color);if(!bucket)throw Error('中心颜色无效。');const own=bucket.indexOf(i);if(own>=0){labels[i]=i;bucket.splice(own,1);}}
     for(let i=0;i<24;i++)if(labels[i]<0){const bucket=targets.get(state[ids[i]]);if(!bucket?.length)throw Error('同一中心轨道的颜色数量不合法。');labels[i]=bucket.shift();}
     if(parity(labels)){let pair=null,best=3;for(let i=0;i<24;i++)for(let j=i+1;j<24;j++)if(state[ids[i]]===state[ids[j]]){const score=Number(labels[i]===i)+Number(labels[j]===j);if(score<best){best=score;pair=[i,j];}}[labels[pair[0]],labels[pair[1]]]=[labels[pair[1]],labels[pair[0]]];}
     if(labels.every((v,i)=>v===i))continue;
     const seed=model.cells[index],a={axis:'X',layer:(seed.p[0]+r)/2,turns:1};let base=null;
     for(const q of [1,-1]){const b={axis:'X',layer:((-q*seed.p[2])+r)/2,turns:1};if(a.layer===b.layer)continue;const u=model.normalize(q===1?'U':"U'"),left=[a],right=[u,b,{...u,turns:-u.turns}];base=[...left,...right,...inverse(left),...inverse(right)];break;}
     if(!base)throw Error('无法构造当前中心轨道的交换子。');const cat=catalogue(model,ids,base,false);if(layered)jobs.push({ids,labels,cat,wing:false});else relocate(ids,labels,cat);guard();
   }
   if(!layered)for(const g of model.cells)if(g.p.filter(x=>Math.abs(x)===r).length===1&&state[model.offsets[g.face]+g.index]!==g.face)throw Error('中心阶段未通过验证。');
   const seenWings=new Set();
   function pureOll(distance){const right=(r+distance)/2,left=(r-distance)/2,parts="r2 B2 U2 l U2 r' U2 r U2 F2 r F2 l' B2 r2".split(' ');return parts.map(t=>t[0]===t[0].toLowerCase()?{axis:'X',layer:t[0]==='r'?right:left,turns:(t.endsWith('2')?2:t.endsWith("'")?-1:1)*(t[0]==='r'?1:-1)}:model.normalize(t));}
   for(let col=1;col<n-1;col++){
     const index=model.offsets.U+col,g=model.cells[index],distance=Math.abs(g.p[0]);if(!distance||seenWings.has(distance))continue;seenWings.add(distance);const ids=orbit(model,index);if(ids.length!==24)throw Error('翼棱轨道大小无效。');
     const goal=ids.map(i=>{const g=model.cells[i],o=other(i);if(!(n%2))return g.face+model.cells[o].face;const p=g.p.map(v=>Math.abs(v)===r?v:0),a=model.positions.get(key(p,g.n)),b=model.positions.get(key(p,model.cells[o].n));return state[a]+state[b];}),target=new Map(goal.map((v,i)=>[v,i]));if(target.size!==24)throw Error('中棱颜色不合法，无法匹配合棱目标。');
     const getLabels=()=>{const values=ids.map(i=>target.get(state[i]+state[other(i)]));if(new Set(values).size!==24||values.some(i=>i===undefined))throw Error('翼棱颜色或方向不合法。');return values;};let labels=getLabels();
     if(parity(labels)){const word=pureOll(distance);emit(stages[2],word,layered?'层先准备 · 翼棱轨道奇偶修正':'合棱 · 单棱翻转公式（轨道奇偶修正）');apply(word);labels=getLabels();if(parity(labels))throw Error('翼棱奇偶修正未通过验证。');}
     if(labels.every((v,i)=>v===i))continue;const a={axis:'X',layer:(g.p[0]+r)/2,turns:1},b=[model.normalize('U'),model.normalize('L'),model.normalize("U'")],base=[a,...b,...inverse([a]),...inverse(b)],cat=catalogue(model,ids,base,true);if(layered)jobs.push({ids,labels,cat,wing:true});else relocate(ids,labels,cat,true);guard();
   }
   if(layered){
     stages[0].label='扩展层先准备 · 中心朝向';stages[2].label='扩展层先准备 · 翼棱奇偶修正';
     // Parity preparation can permute centre positions within a face. Rebuild
     // centre labels after every preparation move, before protecting layers.
     for(const job of jobs){if(job.wing)continue;const ids=job.ids,buckets=new Map();for(let i=0;i<24;i++){const f=model.cells[ids[i]].face;if(!buckets.has(f))buckets.set(f,[]);buckets.get(f).push(i);}const labels=Array(24).fill(-1);for(let i=0;i<24;i++){const bucket=buckets.get(state[ids[i]]),own=bucket?.indexOf(i);if(own>=0){labels[i]=i;bucket.splice(own,1);}}for(let i=0;i<24;i++)if(labels[i]<0){const bucket=buckets.get(state[ids[i]]);if(!bucket?.length)throw Error('层先中心轨道颜色数量无效。');labels[i]=bucket.shift();}if(parity(labels)){let pair=null,best=3;for(let i=0;i<24;i++)for(let j=i+1;j<24;j++)if(state[ids[i]]===state[ids[j]]){const score=Number(labels[i]===i)+Number(labels[j]===j);if(score<best){best=score;pair=[i,j];}}[labels[pair[0]],labels[pair[1]]]=[labels[pair[1]],labels[pair[0]]];}job.labels=labels;}
     for(let layer=0;layer<n;layer++){const coordinate=2*layer-r,stage={key:'layer-'+(layer+1),label:'扩展层先 · 第 '+(layer+1)+' / '+n+' 层（自底向上）',actions:[]};targetStage=stage;for(const job of jobs){const targets=job.ids.map((id,i)=>model.cells[id].p[1]===coordinate?i:-1).filter(i=>i>=0);relocate(job.ids,job.labels,job.cat,job.wing,targets);}for(let i=0;i<state.length;i++)if(model.cells[i].p[1]<=coordinate&&state[i]!==model.cells[i].face)throw Error('扩展层先的已完成层未通过验证：n='+n+' layer='+layer+' '+model.cells[i].face+' '+model.cells[i].p+' got='+state[i]);stages.push(stage);guard();}targetStage=null;
   }
   const reduced=state.join('');return {stages:stages.filter(s=>s.actions.length),text:reduced,turnCount};
 }
 function basic(model,text){
   function one(state){const at=[null,null,null],ok=[true,true,true];let wrong=0;for(let i=0;i<state.length;i++)if(state[i]!=='*'&&state[i]!==model.cells[i].face){wrong++;for(let a=0;a<3;a++){const c=model.cells[i].p[a];if(at[a]===null)at[a]=c;else if(at[a]!==c)ok[a]=false;}}if(!wrong)return [];for(let a=0;a<3;a++)if(ok[a])for(const turns of [1,-1,2]){const m={axis:axes[a],layer:(at[a]+model.dims[a]-1)/2,turns};if(model.isSolved(model.apply(state,m)))return [m];}return null;}
   const direct=one(text);if(direct)return direct;for(const f of faces)for(const suffix of ['',"'",'2']){const first=model.normalize(f+suffix),next=one(model.apply(text,first));if(next)return [first,...next];}return null;
 }
 function parityStage(model,kind){
   const n=model.dims[0],r=n-1;if(n%2)throw Error('降阶奇偶特例公式仅用于偶数阶。');const actions=[];let id=1000000;
   function add(group,token,name){actions.push({token,moves:group,formulaName:name,formulaId:id});}
   if(kind==='oll')for(let distance=1;distance<r;distance+=2){const right=(r+distance)/2,left=(r-distance)/2;for(const t of "r2 B2 U2 l U2 r' U2 r U2 F2 r F2 l' B2 r2".split(' ')){const m=t[0]===t[0].toLowerCase()?{axis:'X',layer:t[0]==='r'?right:left,turns:(t.endsWith('2')?2:t.endsWith("'")?-1:1)*(t[0]==='r'?1:-1)}:model.normalize(t);add([m],notation(m,n),'OLL 奇偶特例 · 单棱翻转');}id++;}
   else{const inner=Array.from({length:n/2-1},(_,i)=>({axis:'X',layer:n/2+i,turns:2})),wide=Array.from({length:n/2},(_,i)=>({axis:'Y',layer:n/2+i,turns:2})),u=[model.normalize('U2')];for(const group of [inner,u,inner,wide,inner,wide,u])add(group,group===inner?(n===4?'2R2':`2-${n/2}Rw2`):group===wide?(n===4?'Uw2':`${n/2}Uw2`):'U2','PLL 奇偶特例 · 对棱交换');}
   return {key:'parity-'+kind,label:`降阶 · ${kind.toUpperCase()} 奇偶特例`,actions};
 }
 const api={plan,orbit,parity,notation,basic,parityStage};if(node)module.exports=api;root.Reduction=api;
})(typeof self!=='undefined'?self:globalThis);
