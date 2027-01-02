(function(root){
  'use strict';
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),sub=(a,b)=>add(a,mul(b,-1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
  const mean=points=>mul(points.reduce(add,[0,0,0]),1/points.length),dist=(a,b)=>Math.hypot(...sub(a,b));
  function rotate(p,n,angle){const c=Math.cos(angle),s=Math.sin(angle);return add(add(mul(p,c),mul(cross(n,p),s)),mul(n,dot(n,p)*(1-c)));}
  function ordered(points,n){const c=mean(points),u=unit(sub(points[0],c)),v=cross(n,u);return [...points].sort((a,b)=>Math.atan2(dot(sub(a,c),v),dot(sub(a,c),u))-Math.atan2(dot(sub(b,c),v),dot(sub(b,c),u)));}
  const colors=['#f3f4ef','#ef5966','#43c99a','#f3d358','#f6984c','#508aeb','#ab75d6','#ef94c4','#73dfdf','#b5c360','#995c44','#8d9caf'];
  const titles={mirror:'镜面魔方',megaminx:'五魔方',pyraminx:'金字塔魔方',ghost:'鬼魔方',square:'SQ 魔方'};
  function clip(poly,n,h,positive){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=dot(a,n)-h,db=dot(b,n)-h,inside=positive?da>=-1e-9:da<=1e-9,next=positive?db>=-1e-9:db<=1e-9;if(inside)out.push(a);if(inside!==next)out.push(add(a,mul(sub(b,a),da/(da-db))));}return out.filter((p,i)=>!i||dist(p,out[i-1])>1e-8);}
  class PuzzleModel{
    constructor(type,order=undefined){if(type==='ghost'){const G=typeof module==='object'?require('./ghost-model.js'):root.GhostCube;return new G.GhostModel(order??3);}if(type==='square'){const S=typeof module==='object'?require('./square-model.js'):root.SquarePuzzle;return new S.SquareModel(order??1);}order??=3;if(!Object.hasOwn(titles,type))throw Error('未知魔方类型');if(!Number.isInteger(order)||order<(type==='pyraminx'?3:2)||order>12)throw Error('此类型的阶数超出支持范围。');this.type=type;this.order=order;this.slots=[];this.moves=[];this.cache=new Map();this.polygonCache=new WeakMap();if(type==='mirror')this.buildMirror();else if(type==='megaminx')this.buildMegaminx();else this.buildPyraminx();this.solved=this.slots.map((_,i)=>i);this.slotIndex=new Map(this.slots.map((s,i)=>[this.geometryKey(s.center,s.normal),i]));}
    geometryKey(p,n){return [...p,...n].map(v=>Math.round(v*1e5)).join(',');}
    slot(face,poly,normal,extra={}){const slot={face,poly,normal,center:mean(poly),...extra};this.slots.push(slot);return slot;}
    buildMegaminx(){
      const p=(1+Math.sqrt(5))/2,normals=[];
      for(const a of [-1,1])for(const b of [-p,p]){normals.push(unit([0,a,b]),unit([a,b,0]),unit([b,0,a]));}
      // Face axes are the icosahedron's vertices; intersect their planes to obtain its dual.
      normals.sort((a,b)=>b[1]-a[1]||b[2]-a[2]||b[0]-a[0]);this.normals=normals;
      const verts=[];
      for(let a=0;a<12;a++)for(let b=a+1;b<12;b++)for(let c=b+1;c<12;c++){
        const det=dot(normals[a],cross(normals[b],normals[c]));if(Math.abs(det)<1e-8)continue;
        const v=mul(add(add(cross(normals[b],normals[c]),cross(normals[c],normals[a])),cross(normals[a],normals[b])),1/det);
        if(normals.every(n=>dot(n,v)<1+1e-7)&&!verts.some(x=>dist(x,v)<1e-7))verts.push(v);
      }
      const m=Math.floor(this.order/2),thresholds=Array.from({length:m},(_,j)=>1-.28*(j+1)/m),faceVertices=normals.map(n=>ordered(verts.filter(v=>Math.abs(dot(n,v)-1)<1e-7),n));this.thresholds=thresholds;
      normals.forEach((n,f)=>{
        let polys=[faceVertices[f]];for(let other=0;other<12;other++){if(other===f)continue;for(const threshold of thresholds){const split=[];for(const poly of polys){const ds=poly.map(v=>dot(normals[other],v)-threshold);if(Math.min(...ds)<-1e-8&&Math.max(...ds)>1e-8)split.push(clip(poly,normals[other],threshold,true),clip(poly,normals[other],threshold,false));else split.push(poly);}polys=split;}}
        polys.sort((a,b)=>Math.hypot(...sub(mean(a),n))-Math.hypot(...sub(mean(b),n)));
        for(const logical of polys){const center=mean(logical),signature=normals.map(axis=>thresholds.filter(h=>dot(axis,center)>h+1e-8).length);if(this.order%2===0&&signature.filter(v=>v>0).length!==3)continue;let poly=logical;
          if(this.order%2===0){const vertex=faceVertices[f].find(v=>normals.every((axis,i)=>!signature[i]||Math.abs(dot(axis,v)-1)<1e-6));if(!vertex)throw Error('偶阶角扇区未匹配');const vertices=faceVertices[f],index=vertices.indexOf(vertex),prev=vertices[(index+4)%5],next=vertices[(index+1)%5],midA=mul(add(prev,vertex),.5),midB=mul(add(next,vertex),.5),a=normals.findIndex((axis,i)=>i!==f&&Math.abs(dot(axis,midA)-1)<1e-6),b=normals.findIndex((axis,i)=>i!==f&&Math.abs(dot(axis,midB)-1)<1e-6),loA=(signature[a]-1)/m,hiA=signature[a]/m,loB=(signature[b]-1)/m,hiB=signature[b]/m;
            const point=(u,v)=>add(add(mul(n,(1-u)*(1-v)),mul(midA,u*(1-v))),add(mul(vertex,u*v),mul(midB,(1-u)*v)));poly=ordered([point(loA,loB),point(hiA,loB),point(hiA,hiB),point(loA,hiB)],n);}
          this.slot(f,poly,n,{center,signature,piece:signature.join(',')});}
        this.moves.push({name:'F'+(f+1),label:'第 '+(f+1)+' 面外层',axis:n,angle:-Math.PI*2/5,order:5,select:s=>s.signature[f]===m,face:f,depth:1,kind:'layer',span:[1,1]});
      });
      for(let f=0;f<12;f++)for(let depth=2;depth<=m;depth++){const axis=normals[f];this.moves.push({name:'F'+(f+1)+'['+depth+']',label:'F'+(f+1)+' 独立第 '+depth+' 层',axis,angle:-Math.PI*2/5,order:5,face:f,depth,band:true,inner:true,kind:'layer',span:[depth,depth],select:s=>s.signature[f]===m-depth+1});this.moves.push({name:'F'+(f+1)+'w'+depth,label:'F'+(f+1)+' 连转外侧 '+depth+' 层',axis,angle:-Math.PI*2/5,order:5,face:f,depth,wide:true,inner:true,kind:'wide',span:[1,depth],select:s=>s.signature[f]>=m-depth+1});}
    }

    buildPyraminx(){
      const r=1.6,h=r*Math.sqrt(8/9);const verts=[[0,r,0],[-h*Math.sqrt(3)/2,-r/3,h/2],[h*Math.sqrt(3)/2,-r/3,h/2],[0,-r/3,-h]];
      this.normals=verts.map(v=>mul(unit(v),-1));
      for(let f=0;f<4;f++){
        const normal=this.normals[f],v=ordered(verts.filter((_,i)=>i!==f),normal),point=(i,j)=>add(v[0],add(mul(sub(v[1],v[0]),i/this.order),mul(sub(v[2],v[0]),j/this.order)));
        for(let i=0;i<this.order;i++)for(let j=0;j<this.order-i;j++){this.slot(f,[point(i,j),point(i+1,j),point(i,j+1)],normal);if(i+j<this.order-1)this.slot(f,[point(i+1,j),point(i+1,j+1),point(i,j+1)],normal);}
      }
      const names=['U','L','R','B'],labels=['上','左','右','后'];
      verts.forEach((v,i)=>{const axis=unit(v);for(const tip of [false,true])this.moves.push({name:tip?names[i].toLowerCase():names[i],label:labels[i]+(tip?'小尖角':this.order>3?'侧连转 2 层':'层'),axis,angle:-Math.PI*2/3,order:3,select:s=>dot(s.center,axis)>r*(1-4*(tip?1:2)/(3*this.order))+1e-8,vertex:i,tip,depth:tip?1:2,kind:tip?'tip':'wide',span:tip?[1,1]:[1,2]});});
      if(this.order>3)verts.forEach((v,i)=>{const axis=unit(v),n=this.order,cut=depth=>r*(1-4*depth/(3*n));for(let depth=2;depth<n;depth++){this.moves.push({name:depth+names[i],label:labels[i]+'独立第 '+depth+' 层',axis,angle:-Math.PI*2/3,order:3,vertex:i,depth,band:true,inner:true,kind:'layer',span:[depth,depth],select:s=>dot(s.center,axis)>cut(depth)+1e-8&&dot(s.center,axis)<cut(depth-1)-1e-8});if(depth>2)this.moves.push({name:depth+names[i]+'w',label:labels[i]+'侧连同尖角共 '+depth+' 层',axis,angle:-Math.PI*2/3,order:3,vertex:i,depth,wide:true,inner:true,kind:'wide',span:[1,depth],select:s=>dot(s.center,axis)>cut(depth)+1e-8});}});
    }
    buildMirror(){
      const inner=Array.from({length:this.order-1},(_,i)=>1.6*(i+1-this.order/2)/this.order),bounds=this.order>3?[[-1.25,...inner,.75],[-1.05,...inner,.95],[-.84,...inner,1.16]]:this.order===2?[[-1.25,0,.75],[-1.05,0,.95],[-.84,0,1.16]]:[[-1.25,-.32,.32,.75],[-1.05,-.32,.32,.95],[-.84,-.32,.32,1.16]],normals=[[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]],half=(this.order-1)/2;this.normals=normals;
      for(let x=-half;x<=half;x++)for(let y=-half;y<=half;y++)for(let z=-half;z<=half;z++){
        if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))<half)continue;const owner=[x,y,z],piece=this.slots.length/6;
        normals.forEach((n,f)=>{
          const a=n.findIndex(v=>v!==0),b=(a+1)%3,c=(a+2)%3,poly=[],physical=[];
          for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
            const p=[...owner];p[a]+=n[a]*.5;p[b]+=u*.5;p[c]+=v*.5;poly.push(p);
            const actual=owner.map((o,i)=>{const lo=bounds[i][o+half],hi=bounds[i][o+half+1];if(i===a)return n[a]>0?hi:lo;return (i===b?u:v)>0?hi:lo;});physical.push(actual);
          }
          this.slot(f,ordered(poly,n),n,{owner,piece,physical:ordered(physical,n),outer:owner[a]===n[a]*half});
        });
      }
      const names=['U','R','F','D','L','B'];normals.forEach((n,f)=>this.moves.push({name:names[f],label:{U:'上层',R:'右层',F:'前层',D:'下层',L:'左层',B:'后层'}[names[f]],axis:n,angle:-Math.PI/2,order:4,select:s=>dot(s.owner,n)===half,face:f}));
      if(this.order===3)for(const [a,name,sign]of [[0,'M',1],[1,'E',1],[2,'S',-1]]){const axis=[0,0,0];axis[a]=1;this.moves.push({name,label:'中间层 '+name,axis,angle:sign*Math.PI/2,order:4,middle:true,inner:true,layer:1,select:s=>s.owner[a]===0});}
      if(this.order>3)for(let a=0;a<3;a++)for(let layer=1;layer<this.order-1;layer++){const axis=[0,0,0];axis[a]=1;this.moves.push({name:(this.order-layer)+['R','U','F'][a],label:['X','Y','Z'][a]+' 第 '+(layer+1)+' 层',axis,angle:-Math.PI/2,order:4,middle:true,inner:true,layer,select:s=>s.owner[a]===layer-half});}
    }
    normalize(move){
      if(move?.parallel!==undefined){if(!Array.isArray(move.parallel)||move.parallel.length<2||move.parallel.length>10000||move.parallel.some(m=>m?.parallel!==undefined))throw Error('并行组需要至少两个动作，且不能嵌套。');const parts=move.parallel.map(m=>this.normalize(m)),axis=this.moves[parts[0].index].axis,occupied=new Set();for(const m of parts){const spec=this.moves[m.index];if(Math.abs(dot(axis,spec.axis))<1-1e-7)throw Error('加号连接的动作不是同一转轴，不能并行。');for(let i=0;i<this.slots.length;i++)if(spec.select(this.slots[i])){if(occupied.has(i))throw Error('加号连接的动作包含重叠层，不能并行。');occupied.add(i);}}return {parallel:parts};}
      if(!move||!Number.isInteger(move.index)||move.index<0||move.index>=this.moves.length||!Number.isInteger(move.turns)||move.turns===0||Math.abs(move.turns)>=this.moves[move.index].order)throw Error('异形魔方转动无效');return {index:move.index,turns:move.turns};
    }
    parts(move){return move.parallel||[move];}
    sameMove(a,b){return JSON.stringify(this.normalize(a))===JSON.stringify(this.normalize(b));}
    permutation(raw){const move=this.normalize(raw),key=move.parallel?'parallel:'+JSON.stringify(move.parallel):move.index+':'+move.turns,cache=move.parallel?(this.parallelCache??=new Map()):this.cache;if(cache.has(key))return cache.get(key);if(move.parallel){let permutation=this.slots.map((_,i)=>i);for(const m of move.parallel)permutation=this.apply(permutation,m);if(cache.size>=32)cache.delete(cache.keys().next().value);cache.set(key,permutation);return permutation;}const spec=this.moves[move.index],permutation=this.slots.map((_,i)=>i);
      for(let i=0;i<this.slots.length;i++){const s=this.slots[i];if(!spec.select(s))continue;const p=rotate(s.center,spec.axis,spec.angle*move.turns),n=rotate(s.normal,spec.axis,spec.angle*move.turns);let j=this.slotIndex.get(this.geometryKey(p,n));if(j===undefined||dist(this.slots[j].center,p)>1e-6||dist(this.slots[j].normal,n)>1e-6)j=this.slots.findIndex(t=>dist(t.center,p)<1e-6&&dist(t.normal,n)<1e-6);if(j<0)throw Error('几何转动无法匹配目标位置');permutation[j]=i;}
      if(new Set(permutation).size!==this.slots.length)throw Error('转动置换不完整');this.cache.set(key,permutation);return permutation;
    }
    apply(state,move){const permutation=this.permutation(move);return permutation.map(i=>state[i]);}
    replay(moves){let state=[...this.solved];for(const move of moves)state=this.apply(state,move);return state;}
    inverse(move){const m=this.normalize(move);return m.parallel?{parallel:m.parallel.map(p=>this.inverse(p))}:{...m,turns:-m.turns};}
    token(move){if(move.parallel)return move.parallel.map(m=>this.token(m)).join('+');const s=this.moves[move.index];return s.name+(move.turns<0?"'":'')+(Math.abs(move.turns)>1?Math.abs(move.turns):'');}
    polygons(state){
      if(this.type!=='mirror')return this.slots.map((s,i)=>({...s,slot:i,color:colors[this.slots[state[i]].face],movingSlot:s}));
      if(this.polygonCache.has(state))return this.polygonCache.get(state);const rotations=new Map();for(let i=0;i<state.length;i++){const original=this.slots[state[i]],n=original.normal,a=n.findIndex(v=>v===1);if(a>=0){if(!rotations.has(original.piece))rotations.set(original.piece,[]);rotations.get(original.piece)[a]=this.slots[i].normal;}}
      const result=this.slots.map((s,i)=>{const src=this.slots[state[i]],basis=rotations.get(src.piece),transform=p=>p.reduce((v,x,a)=>add(v,mul(basis[a],x)),[0,0,0]);return {slot:i,face:s.face,poly:src.physical.map(transform),normal:s.normal,color:src.outer?'#c8ced7':'#1b2230',metal:src.outer,movingSlot:s};});this.polygonCache.set(state,result);return result;
    }
    isSolved(state){
      if(this.type!=='mirror')return this.slots.every((s,i)=>s.face===this.slots[state[i]].face);
      const polys=this.polygons(state),points=polys.flatMap(p=>p.poly),lo=[0,1,2].map(a=>Math.min(...points.map(p=>p[a]))),hi=[0,1,2].map(a=>Math.max(...points.map(p=>p[a])));if(hi.some((v,a)=>Math.abs(v-lo[a]-2)>1e-6))return false;return polys.filter(p=>p.metal).every(p=>{const a=p.normal.findIndex(v=>Math.abs(v)>.5),coordinate=p.normal[a]>0?hi[a]:lo[a];return p.poly.every(v=>Math.abs(v[a]-coordinate)<1e-6);});
    }
    scramble(rng=Math.random){const range=this.type==='megaminx'?[40,70]:this.type==='pyraminx'?[14,26]:[20,35],factor=Math.max(1,this.order/3),low=Math.ceil(range[0]*factor),high=Math.ceil(range[1]*factor),count=low+Math.floor(rng()*(high-low+1)),moves=[];let previous=-1;
      for(let i=0;i<count;i++){const pick=Math.floor(rng()*(this.moves.length-(previous>=0?1:0))),index=previous>=0&&pick>=previous?pick+1:pick;previous=index;moves.push({index,turns:rng()<.5?-1:1});}return moves;
    }
    restorePlan(trail){let state=this.replay(trail);if(this.isSolved(state))return [];const moves=[];for(let i=trail.length-1;i>=0;i--){const inverse=this.inverse(trail[i]);moves.push(inverse);state=this.apply(state,inverse);if(this.isSolved(state))break;}if(!this.isSolved(state))throw Error('还原记录验证失败');return moves;}
    mirrorPattern(state){if(this.type!=='mirror')throw Error('仅镜面魔方使用方块映射');const out=[],cube=new root.Cuboid.CuboidModel(Array(3).fill(this.order));for(const f of ['U','R','F','D','L','B'])for(const cell of cube.cells.filter(c=>c.face===f)){
      const i=this.slots.findIndex(s=>s.outer&&dist(s.owner,mul(cell.p,.5))<1e-7&&dist(s.normal,cell.n)<1e-7);out.push('URFDLB'[this.slots[state[i]].face]);}return out.join('');}
    cubeMove(move){if(move.layer>0&&move.layer<this.order-1){const a=['X','Y','Z'].indexOf(move.axis),index=this.moves.findIndex(s=>s.middle&&s.axis[a]===1&&s.layer===move.layer);return {index,turns:Math.round(-Math.PI/2*move.turns/this.moves[index].angle)};}const axis=['X','Y','Z'].indexOf(move.axis),sign=move.layer===this.order-1?1:-1,n=[0,0,0];n[axis]=sign;const index=this.moves.findIndex(s=>dist(s.axis,n)<1e-7);return {index,turns:move.turns*sign};}
  }
  function validateStore(text){const data=JSON.parse(text);if(!data||data.version!==1||!data.puzzles||typeof data.puzzles!=='object'||Array.isArray(data.puzzles)||Object.keys(data.puzzles).some(k=>!Object.hasOwn(titles,k)))throw Error('类型存档格式无效');if(data.fixedText!==undefined){const T=typeof module==='object'?require('./fixed-text.js'):root.FixedText;T.validate(data.fixedText);}const snapshots=Object.entries(data.puzzles);if(data.orderBanks!==undefined){if(!data.orderBanks||typeof data.orderBanks!=='object'||Array.isArray(data.orderBanks))throw Error('分阶存档无效');for(const [type,bank]of Object.entries(data.orderBanks)){if(!Object.hasOwn(titles,type)||!bank||typeof bank!=='object'||Array.isArray(bank))throw Error('分阶类型无效');for(const [key,v]of Object.entries(bank)){const n=Number(key);if(!Number.isInteger(n)||String(n)!==key||(v?.order??3)!==n)throw Error('分阶存档阶数不一致');snapshots.push([type,v]);}}}if(data.mirrorOrders!==undefined){if(!data.mirrorOrders||typeof data.mirrorOrders!=='object'||Array.isArray(data.mirrorOrders)||Object.keys(data.mirrorOrders).some(k=>!Number.isInteger(Number(k))||Number(k)<2||Number(k)>12))throw Error('镜面阶数存档无效');for(const [order,v]of Object.entries(data.mirrorOrders)){if((v?.order??3)!==Number(order))throw Error('镜面存档阶数不一致');snapshots.push(['mirror',v]);}}if(data.normalPresets!==undefined){const catalog=typeof module==='object'?require('./puzzle-catalog.js'):root.CubePresetCatalog;catalog.validateBanks(data.normalPresets);}for(const [type,v] of snapshots){
    const model=new PuzzleModel(type,v?.order??(type==='square'?1:3));if(!v||!Array.isArray(v.base)||!Array.isArray(v.records)||v.base.length>10000||v.records.length>10000||!Number.isInteger(v.cursor)||v.cursor<0||v.cursor>v.records.length)throw Error('类型回放记录无效');for(const move of [...v.base,...v.records])model.normalize(move);model.validatePath?.([...v.base,...v.records]);
    if(v.mode!==undefined&&!['manual','restore','formula'].includes(v.mode))throw Error('类型回放模式无效');if(v.view&&(![v.view.x,v.view.y,v.view.roll,v.view.scale].every(Number.isFinite)||v.view.scale<.5||v.view.scale>1.5))throw Error('类型视角无效');
    if(v.prefs&&(!Number.isFinite(v.prefs.speed)||v.prefs.speed<.5||v.prefs.speed>Number.MAX_SAFE_INTEGER||typeof v.prefs.animation!=='boolean'||v.prefs.arrows!==undefined&&typeof v.prefs.arrows!=='boolean'))throw Error('类型运行参数无效');
  }return data;}
  const api={PuzzleModel,validateStore,titles,colors,rotate,dot,add,mul,sub,cross,unit,mean,dist};if(typeof module!=='undefined')module.exports=api;root.PuzzleTypes=api;
})(typeof window!=='undefined'?window:globalThis);
