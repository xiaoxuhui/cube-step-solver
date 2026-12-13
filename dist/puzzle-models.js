(function(root){
  'use strict';
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),sub=(a,b)=>add(a,mul(b,-1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
  const mean=points=>mul(points.reduce(add,[0,0,0]),1/points.length),dist=(a,b)=>Math.hypot(...sub(a,b));
  function rotate(p,n,angle){const c=Math.cos(angle),s=Math.sin(angle);return add(add(mul(p,c),mul(cross(n,p),s)),mul(n,dot(n,p)*(1-c)));}
  function ordered(points,n){const c=mean(points),u=unit(sub(points[0],c)),v=cross(n,u);return [...points].sort((a,b)=>Math.atan2(dot(sub(a,c),v),dot(sub(a,c),u))-Math.atan2(dot(sub(b,c),v),dot(sub(b,c),u)));}
  const colors=['#f3f4ef','#ef5966','#43c99a','#f3d358','#f6984c','#508aeb','#ab75d6','#ef94c4','#73dfdf','#b5c360','#995c44','#8d9caf'];
  const titles={mirror:'镜面魔方',megaminx:'五魔方',pyraminx:'金字塔魔方'};
  function clip(poly,n,h,positive){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=dot(a,n)-h,db=dot(b,n)-h,inside=positive?da>=-1e-9:da<=1e-9,next=positive?db>=-1e-9:db<=1e-9;if(inside)out.push(a);if(inside!==next)out.push(add(a,mul(sub(b,a),da/(da-db))));}return out.filter((p,i)=>!i||dist(p,out[i-1])>1e-8);}
  class PuzzleModel{
    constructor(type,order=3){if(!Object.hasOwn(titles,type))throw Error('未知魔方类型');if(type==='mirror'&&![2,3].includes(order))throw Error('镜面魔方目前支持二阶或三阶');this.type=type;this.order=type==='mirror'?order:3;this.slots=[];this.moves=[];this.cache=new Map();if(type==='mirror')this.buildMirror();else if(type==='megaminx')this.buildMegaminx();else this.buildPyraminx();this.solved=this.slots.map((_,i)=>i);}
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
      normals.forEach((n,f)=>{
        let polys=[ordered(verts.filter(v=>Math.abs(dot(n,v)-1)<1e-7),n)];
        for(let other=0;other<12;other++){if(other===f)continue;const split=[];for(const poly of polys){const ds=poly.map(v=>dot(normals[other],v)-.72);if(Math.min(...ds)<-1e-8&&Math.max(...ds)>1e-8){split.push(clip(poly,normals[other],.72,true),clip(poly,normals[other],.72,false));}else split.push(poly);}polys=split;}
        polys.sort((a,b)=>Math.hypot(...sub(mean(a),n))-Math.hypot(...sub(mean(b),n)));
        for(const poly of polys)this.slot(f,poly,n);
        this.moves.push({name:'F'+(f+1),label:'第 '+(f+1)+' 面',axis:n,angle:-Math.PI*2/5,order:5,select:s=>dot(s.center,n)>.72+1e-8,face:f});
      });
    }
    buildPyraminx(){
      const r=1.6,h=r*Math.sqrt(8/9);const verts=[[0,r,0],[-h*Math.sqrt(3)/2,-r/3,h/2],[h*Math.sqrt(3)/2,-r/3,h/2],[0,-r/3,-h]];
      this.normals=verts.map(v=>mul(unit(v),-1));
      for(let f=0;f<4;f++){
        const normal=this.normals[f],v=ordered(verts.filter((_,i)=>i!==f),normal),point=(i,j)=>add(v[0],add(mul(sub(v[1],v[0]),i/3),mul(sub(v[2],v[0]),j/3)));
        for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){this.slot(f,[point(i,j),point(i+1,j),point(i,j+1)],normal);if(i+j<2)this.slot(f,[point(i+1,j),point(i+1,j+1),point(i,j+1)],normal);}
      }
      const names=['U','L','R','B'],labels=['上','左','右','后'];
      verts.forEach((v,i)=>{const axis=unit(v);for(const tip of [false,true])this.moves.push({name:tip?names[i].toLowerCase():names[i],label:labels[i]+(tip?'小尖角':'层'),axis,angle:-Math.PI*2/3,order:3,select:s=>dot(s.center,axis)>r*(tip?5:1)/9+1e-8,vertex:i,tip});});
    }
    buildMirror(){
      const bounds=this.order===2?[[-1.25,0,.75],[-1.05,0,.95],[-.84,0,1.16]]:[[-1.25,-.32,.32,.75],[-1.05,-.32,.32,.95],[-.84,-.32,.32,1.16]],normals=[[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]],half=(this.order-1)/2;this.normals=normals;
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
      if(this.order===3)for(const [a,name,sign]of [[0,'M',1],[1,'E',1],[2,'S',-1]]){const axis=[0,0,0];axis[a]=1;this.moves.push({name,label:'中间层 '+name,axis,angle:sign*Math.PI/2,order:4,middle:true,select:s=>s.owner[a]===0});}
    }
    normalize(move){if(!move||!Number.isInteger(move.index)||move.index<0||move.index>=this.moves.length||!Number.isInteger(move.turns)||move.turns===0||Math.abs(move.turns)>=this.moves[move.index].order)throw Error('异形魔方转动无效');return {index:move.index,turns:move.turns};}
    permutation(raw){const move=this.normalize(raw),key=move.index+':'+move.turns;if(this.cache.has(key))return this.cache.get(key);const spec=this.moves[move.index],permutation=this.slots.map((_,i)=>i);
      for(let i=0;i<this.slots.length;i++){const s=this.slots[i];if(!spec.select(s))continue;const p=rotate(s.center,spec.axis,spec.angle*move.turns),n=rotate(s.normal,spec.axis,spec.angle*move.turns),j=this.slots.findIndex(t=>dist(t.center,p)<1e-6&&dist(t.normal,n)<1e-6);if(j<0)throw Error('几何转动无法匹配目标位置');permutation[j]=i;}
      if(new Set(permutation).size!==this.slots.length)throw Error('转动置换不完整');this.cache.set(key,permutation);return permutation;
    }
    apply(state,move){const permutation=this.permutation(move);return permutation.map(i=>state[i]);}
    replay(moves){let state=[...this.solved];for(const move of moves)state=this.apply(state,move);return state;}
    inverse(move){const m=this.normalize(move);return {...m,turns:-m.turns};}
    token(move){const s=this.moves[move.index];return s.name+(move.turns<0?"'":'')+(Math.abs(move.turns)>1?Math.abs(move.turns):'');}
    polygons(state){
      if(this.type!=='mirror')return this.slots.map((s,i)=>({...s,slot:i,color:colors[this.slots[state[i]].face],movingSlot:s}));
      const rotations=new Map();for(let i=0;i<state.length;i++){const original=this.slots[state[i]],n=original.normal,a=n.findIndex(v=>v===1);if(a>=0){if(!rotations.has(original.piece))rotations.set(original.piece,[]);rotations.get(original.piece)[a]=this.slots[i].normal;}}
      return this.slots.map((s,i)=>{const src=this.slots[state[i]],basis=rotations.get(src.piece),transform=p=>p.reduce((v,x,a)=>add(v,mul(basis[a],x)),[0,0,0]);return {slot:i,face:s.face,poly:src.physical.map(transform),normal:s.normal,color:src.outer?'#c8ced7':'#1b2230',metal:src.outer,movingSlot:s};});
    }
    isSolved(state){
      if(this.type!=='mirror')return this.slots.every((s,i)=>s.face===this.slots[state[i]].face);
      const polys=this.polygons(state),points=polys.flatMap(p=>p.poly),lo=[0,1,2].map(a=>Math.min(...points.map(p=>p[a]))),hi=[0,1,2].map(a=>Math.max(...points.map(p=>p[a])));if(hi.some((v,a)=>Math.abs(v-lo[a]-2)>1e-6))return false;return polys.filter(p=>p.metal).every(p=>{const a=p.normal.findIndex(v=>Math.abs(v)>.5),coordinate=p.normal[a]>0?hi[a]:lo[a];return p.poly.every(v=>Math.abs(v[a]-coordinate)<1e-6);});
    }
    scramble(rng=Math.random){const range=this.type==='megaminx'?[40,70]:this.type==='pyraminx'?[14,26]:[20,35],count=range[0]+Math.floor(rng()*(range[1]-range[0]+1)),moves=[];let previous=-1;
      for(let i=0;i<count;i++){let index;do{index=Math.floor(rng()*this.moves.length);}while(index===previous);previous=index;moves.push({index,turns:rng()<.5?-1:1});}return moves;
    }
    restorePlan(trail){let state=this.replay(trail);if(this.isSolved(state))return [];const moves=[];for(let i=trail.length-1;i>=0;i--){const inverse=this.inverse(trail[i]);moves.push(inverse);state=this.apply(state,inverse);if(this.isSolved(state))break;}if(!this.isSolved(state))throw Error('还原记录验证失败');return moves;}
    mirrorPattern(state){if(this.type!=='mirror')throw Error('仅镜面魔方使用方块映射');const out=[],cube=new root.Cuboid.CuboidModel(Array(3).fill(this.order));for(const f of ['U','R','F','D','L','B'])for(const cell of cube.cells.filter(c=>c.face===f)){
      const i=this.slots.findIndex(s=>s.outer&&dist(s.owner,mul(cell.p,.5))<1e-7&&dist(s.normal,cell.n)<1e-7);out.push('URFDLB'[this.slots[state[i]].face]);}return out.join('');}
    cubeMove(move){if(this.order===3&&move.layer===1){const a=['X','Y','Z'].indexOf(move.axis),index=this.moves.findIndex(s=>s.middle&&s.axis[a]===1);return {index,turns:Math.round(-Math.PI/2*move.turns/this.moves[index].angle)};}const axis=['X','Y','Z'].indexOf(move.axis),sign=move.layer===this.order-1?1:-1,n=[0,0,0];n[axis]=sign;const index=this.moves.findIndex(s=>dist(s.axis,n)<1e-7);if(move.layer!==0&&move.layer!==this.order-1)throw Error('镜面公式含中层动作，无法转为外层记号');return {index,turns:move.turns*sign};}
  }
  function validateStore(text){const data=JSON.parse(text);if(!data||data.version!==1||!data.puzzles||typeof data.puzzles!=='object'||Array.isArray(data.puzzles)||Object.keys(data.puzzles).some(k=>!Object.hasOwn(titles,k)))throw Error('类型存档格式无效');const snapshots=Object.entries(data.puzzles);if(data.mirrorOrders!==undefined){if(!data.mirrorOrders||typeof data.mirrorOrders!=='object'||Array.isArray(data.mirrorOrders)||Object.keys(data.mirrorOrders).some(k=>!['2','3'].includes(k)))throw Error('镜面阶数存档无效');for(const [order,v]of Object.entries(data.mirrorOrders)){if((v?.order??3)!==Number(order))throw Error('镜面存档阶数不一致');snapshots.push(['mirror',v]);}}for(const [type,v] of snapshots){
    const model=new PuzzleModel(type,v?.order??3);if(!v||!Array.isArray(v.base)||!Array.isArray(v.records)||v.base.length>10000||v.records.length>10000||!Number.isInteger(v.cursor)||v.cursor<0||v.cursor>v.records.length)throw Error('类型回放记录无效');for(const move of [...v.base,...v.records])model.normalize(move);
    if(v.mode!==undefined&&!['manual','restore','formula'].includes(v.mode))throw Error('类型回放模式无效');if(v.view&&(![v.view.x,v.view.y,v.view.roll,v.view.scale].every(Number.isFinite)||v.view.scale<.5||v.view.scale>1.5))throw Error('类型视角无效');
    if(v.prefs&&(!Number.isFinite(v.prefs.speed)||v.prefs.speed<.5||v.prefs.speed>Number.MAX_SAFE_INTEGER||typeof v.prefs.animation!=='boolean'||v.prefs.arrows!==undefined&&typeof v.prefs.arrows!=='boolean'))throw Error('类型运行参数无效');
  }return data;}
  const api={PuzzleModel,validateStore,titles,colors,rotate,dot,add,mul,sub,cross,unit,mean,dist};if(typeof module!=='undefined')module.exports=api;root.PuzzleTypes=api;
})(typeof window!=='undefined'?window:globalThis);
