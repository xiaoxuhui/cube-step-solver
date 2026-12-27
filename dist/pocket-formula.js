/* Ortega: first D face, U orientation, then permutation of both layers.
 * Algorithm reference: https://jperm.net/2x2/faster and https://jperm.net/algs/2x2/pbl
 * No scramble history or virtual three-by-three solver is used here.
 */
(function(root){
  const node=typeof module==='object'&&module.exports,{CuboidModel}=node?require('./cuboid'):root.Cuboid;
  const words=s=>s.trim().split(/\s+/).filter(Boolean);
  const oll=[
    ['Sune',"R U R' U R U2 R'"],['Anti-Sune',"R' U' R U' R' U2 R"],
    ['OLL 3',"F R U R' U' R U R' U' F'"],['OLL 4','R2 U2 R U2 R2'],
    ['OLL 5',"R U R' U' R' F R F'"],['OLL 6',"F R U R' U' F'"],['OLL 7',"F R' F' R U R U' R'"]
  ];
  const pbl=[['PBL · 上层 T 置换',"R U R' U' R' F R2 U' R' U' R U R' F'"],['PBL · 双层相邻换位',"R2 U' B2 U2 R2 U' R2"],['PBL · 双层对角换位','R2 F2 R2'],['PBL · 相邻／对角换位',"R U' R F2 R' U R'"]];
  let cached=null;
  class Heap{
    constructor(){this.items=[];}
    push(item){const a=this.items;let i=a.length;a.push(item);while(i){const p=(i-1)>>1;if(a[p].cost<=item.cost)break;a[i]=a[p];i=p;}a[i]=item;}
    pop(){const a=this.items,first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1].cost<a[c].cost)c++;if(a[c].cost>=last.cost)break;a[i]=a[c];i=c;}a[i]=last;}return first;}
  }
  function prepare(){
    if(cached)return cached;const model=new CuboidModel([2,2,2]),labels=Array.from({length:24},(_,i)=>String.fromCharCode(33+i)).join('');
    const macro=(name,tokens)=>{let perm=labels;for(const t of tokens)perm=model.apply(perm,t);const forward=[...perm].map(c=>c.charCodeAt(0)-33),backward=Array(24);forward.forEach((from,to)=>backward[from]=to);return {name,tokens,perm:forward,reverse:{perm:backward}};};
    const turns=['U','R','F','D','L','B'].flatMap(f=>['',"'",'2'].map(q=>macro('第一面定位',[f+q])));
    const ollMoves=[...['U',"U'",'U2'].map(t=>macro('顶层对位',[t])),...oll.map(([n,s])=>macro('OLL · '+n,words(s)))];
    const pblMoves=[...['U',"U'",'U2','D',"D'",'D2'].map(t=>macro('上下层对位',[t]))];
    for(const [name,s]of pbl){const ts=words(s);pblMoves.push(macro(name,ts));const flip={U:'D',D:'U',F:'B',B:'F',R:'R',L:'L'};pblMoves.push(macro(name+'（下层等价式）',ts.map(t=>flip[t[0]]+t.slice(1))));}
    const mask=(text,color)=>[...text].reduce((m,c,i)=>c===color?m|(1<<i):m,0),applyMask=(key,m)=>m.perm.reduce((next,from,to)=>next|((key>>>from)&1)<<to,0),applyText=(key,m)=>m.perm.map(from=>key[from]).join('');
    function table(goal,moves,apply,limit){const out=new Map([[goal,{cost:0,parent:null}]]),queue=new Heap();queue.push({key:goal,cost:0});while(queue.items.length){const current=queue.pop();if(current.cost!==out.get(current.key).cost)continue;for(const m of moves){const key=apply(current.key,m.reverse),cost=current.cost+m.tokens.length;if(out.has(key)&&out.get(key).cost<=cost)continue;out.set(key,{parent:current.key,macro:m,cost});queue.push({key,cost});if(out.size>limit)throw Error('二阶公式状态表超出预期，已停止计算。');}}return out;}
    const face=table(mask(model.solved,'D'),turns,applyMask,6000),orient=table(mask(model.solved,'U'),ollMoves,applyMask,100),permute=table(model.solved,pblMoves,applyText,600);
    if(face.size!==5670||orient.size!==27||permute.size!==576)throw Error('二阶公式覆盖验证失败。');
    cached={model,mask,face,orient,permute};return cached;
  }
  function solve(text){
    const {model,mask,face,orient,permute}=prepare();let state=text,formulaId=0;const stages=[];
    for(const [key,label,map,signature]of [['face','面先法 · 第一面（D 面）',face,s=>mask(s,'D')],['orient','面先法 · OLL（U 面定向）',orient,s=>mask(s,'U')],['permute','面先法 · PBL（双层置换）',permute,s=>s]]){
      const actions=[];let current=signature(state);if(!map.has(current))throw Error('二阶状态无法匹配面先法公式，请核对角块颜色。');
      while(map.get(current).parent!==null){const entry=map.get(current),id=formulaId++;for(const t of entry.macro.tokens){actions.push({token:t,moves:[model.normalize(t)],formulaName:entry.macro.name,formulaId:id});state=model.apply(state,t);}current=signature(state);}
      if(key==='face'&&state.slice(model.offsets.D,model.offsets.D+4)!=='DDDD'||key==='orient'&&(state.slice(0,4)!=='UUUU'||state.slice(model.offsets.D,model.offsets.D+4)!=='DDDD')||key==='permute'&&!model.isSolved(state))throw Error('二阶公式阶段目标验证失败。');
      stages.push({key,label,actions});
    }return stages;
  }
  const api={solve,prepare,oll,pbl};if(node)module.exports=api;root.PocketFormula=api;
})(typeof self!=='undefined'?self:globalThis);
