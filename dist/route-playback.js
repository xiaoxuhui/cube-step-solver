(function(root){
  'use strict';
  const axes=['X','Y','Z'],faces=['U','R','F','D','L','B'],normals=[[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]],hex={w:'#f3f4ef',r:'#ef5966',g:'#43c99a',y:'#f3d358',o:'#f6984c',b:'#508aeb',k:'#07090e','?':'#323d50'};
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=p=>p.map(x=>x/Math.hypot(...p));
  function rotate(p,axis,a){const c=Math.cos(a),s=Math.sin(a),v=dot(axis,p),q=cross(axis,p);return p.map((x,i)=>x*c+q[i]*s+axis[i]*v*(1-c));}
  function camera(p,view={},special=false){let q=p;for(const [axis,angle]of special?[[1,view.y],[0,view.x],[2,view.roll]]:[[2,-(view.z||0)],[1,view.y],[0,-(view.x||0)],[2,-(view.roll||0)]]){const n=[0,0,0];n[axis]=1;q=rotate(q,n,(angle||0)*Math.PI/180);}return q;}
  function orientation(sourceView,targetView,ns=normals,special=false){
    const a=ns[0],b=ns.find(n=>Math.abs(dot(a,n))<.999),d=dot(a,b),basis=(x,y)=>{const second=unit(y.map((v,i)=>v-dot(x,y)*x[i]));return [x,second,cross(x,second)];},from=basis(a,b);let best=null,score=-Infinity;
    for(const x of ns)for(const y of ns){if(Math.abs(dot(x,y)-d)>1e-6)continue;const to=basis(x,y),map=p=>to[0].map((_,i)=>to.reduce((s,v,j)=>s+dot(p,from[j])*v[i],0));if(!ns.every(n=>ns.some(t=>dot(map(n),t)>1-1e-6)))continue;const value=[[1,0,0],[0,1,0],[0,0,1]].reduce((s,n)=>s+dot(camera(n,sourceView,special),camera(map(n),targetView,special)),0);if(value>score+1e-8){score=value;best=map;}}
    if(!best)throw Error('无法确定当前观看方向。');return best;
  }
  function mapRecords(entry,current){
    if(entry.kind==='compound'||current.kind==='compound'){if(entry.kind!==current.kind||['order','count','join'].some(k=>entry.snapshot.config[k]!==current.snapshot.config[k]))throw Error('请先选择相同阶数、数量和连接方式的多联体。');const C=typeof module==='object'?require('./compound-kinematics.js'):root.CompoundCube,model=new C.CompoundModel(current.snapshot.config);return entry.snapshot.records.map(m=>model.check(m));}
    const cube=e=>e.kind==='normal'||e.kind==='huge';if(cube(entry)!==cube(current)||!cube(entry)&&entry.kind!==current.kind)throw Error('请先切换到与这条路线相同的魔方类型。');
    if(cube(entry)){
      const source=entry.kind==='normal'?entry.snapshot.dimensions:entry.snapshot.state.dimensions,target=current.kind==='normal'?current.snapshot.dimensions:current.snapshot.state.dimensions,map=orientation(entry.snapshot.view,current.snapshot.view),mapping=axes.map((_,i)=>{const v=[0,0,0];v[i]=1;const p=map(v),axis=p.findIndex(x=>Math.abs(x)>.5);return {axis,sign:Math.sign(p[axis])};});
      for(let i=0;i<3;i++)if(source[i]!==target[mapping[i].axis])throw Error('当前尺寸与路线在此观看方向下不匹配；请调整尺寸或观看方向后加载。');
      return entry.snapshot.manualJournal.records.map(group=>group.map(m=>{const {axis,sign}=mapping[axes.indexOf(m.axis)];return {axis:axes[axis],layer:sign>0?m.layer:target[axis]-1-m.layer,turns:Math.abs(m.turns)===2?2:m.turns*sign};}));
    }
    if(['ghost','square'].includes(entry.kind)){if(entry.snapshot.order!==current.snapshot.order)throw Error('请先选择同阶鬼魔方或相同 SQ 型号。');const P=typeof module==='object'?require('./puzzle-models.js'):root.PuzzleTypes,model=new P.PuzzleModel(entry.kind,entry.snapshot.order);return entry.snapshot.records.map(m=>model.normalize(m));}
    if((entry.snapshot.order??3)!==(current.snapshot.order??3))throw Error('请先切换到与路线相同的类型和阶数。');
    const P=typeof module==='object'?require('./puzzle-models.js'):root.PuzzleTypes,model=new P.PuzzleModel(entry.kind,entry.snapshot.order??3),map=orientation(entry.snapshot.view,current.snapshot.view,model.normals,true);
    const move=m=>{if(m.parallel)return model.normalize({parallel:m.parallel.map(move)});const old=model.moves[m.index],n=map(old.axis);if(old.middle){const a=n.findIndex(x=>Math.abs(x)>.5),layer=n[a]>0?old.layer:model.order-1-old.layer,index=model.moves.findIndex(s=>s.middle&&s.layer===layer&&s.axis[a]===1);if(index<0)throw Error('中间层方向无法映射。');return model.normalize({index,turns:Math.round(m.turns*old.angle*dot(model.moves[index].axis,n)/model.moves[index].angle)});}const index=model.moves.findIndex(s=>!!s.middle===!!old.middle&&!!s.tip===!!old.tip&&!!s.band===!!old.band&&!!s.wide===!!old.wide&&(s.depth??1)===(old.depth??1)&&dot(s.axis,n)>1-1e-6);if(index<0)throw Error('这条路线无法映射到当前方向。');return model.normalize({index,turns:m.turns});};return entry.snapshot.records.map(move);
  }
  const api={camera,orientation,mapRecords};if(typeof module==='object')module.exports=api;root.RoutePlayback=api;
  if(root.document)api.open=entry=>root.RouteView.open(entry);
})(typeof window==='undefined'?globalThis:window);
