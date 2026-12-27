const {test}=require('node:test'),assert=require('node:assert/strict');
const {CuboidModel}=require('./dist/cuboid'),F=require('./dist/formula-input'),R=require('./dist/route-library'),B=require('./dist/backup'),H=require('./dist/huge-model').HugeCubeModel;
const quarter=([x,y,z],a)=>a==='X'?[x,z,-y]:a==='Y'?[-z,y,x]:[y,-x,z];
test('90 degrees follows the parity of the two perpendicular dimensions, including unequal odd and even sizes',()=>{
  for(const dims of [[2,2,4],[3,3,5],[2,3,4],[3,4,6],[1,3,5],[4,8,12],[2,3,3],[3,3,3]]){
    const m=new CuboidModel(dims);for(const [i,axis]of [...'XYZ'].entries()){
      const valid=(dims[(i+1)%3]-dims[(i+2)%3])%2===0,move={axis,layer:0,turns:1};assert.equal(m.canQuarter(axis),valid);
      if(!valid){assert.throws(()=>m.normalize(move),/奇数/);continue;}
      const once=m.apply(m.solved,move);assert.equal(m.apply(once,m.inverse(move)),m.solved);let s=m.solved;for(let q=0;q<4;q++)s=m.apply(s,move);assert.equal(s,m.solved);
      if(dims[(i+1)%3]!==dims[(i+2)%3])assert(m.unpack(once).path.length>0,'unequal sections must really change shape');
    }
  }
});
test('mixed-axis shape moves match independent rigid sticker and solid voxel rotations without overlap or lost pieces',()=>{
  const m=new CuboidModel([2,4,6]),colors=m.cells.map((_,i)=>String.fromCharCode(0x100+i)).join('');let s=colors,ref=m.cells.map((g,i)=>({p:[...g.p],n:[...g.n],color:colors[i]})),voxels=[];
  for(let x=-1;x<=1;x+=2)for(let y=-3;y<=3;y+=2)for(let z=-5;z<=5;z+=2)voxels.push([x,y,z]);
  let seed=137;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),moves=m.legalMoves();
  for(let k=0;k<40;k++){const move=moves[Math.floor(random()*moves.length)],a='XYZ'.indexOf(move.axis),c=2*move.layer-m.dims[a]+1,q=(move.turns+4)%4;s=m.apply(s,move);
    for(const g of ref)if(g.p[a]===c)for(let j=0;j<q;j++){g.p=quarter(g.p,move.axis);g.n=quarter(g.n,move.axis);}voxels=voxels.map(p=>{if(p[a]!==c)return p;for(let j=0;j<q;j++)p=quarter(p,move.axis);return p;});
    const state=m.unpack(s),actual=m.shapeGeometry(state.path).map((g,i)=>g.p+'|'+g.n+'|'+state.colors[i]).sort();assert.deepEqual(actual,ref.map(g=>g.p+'|'+g.n+'|'+g.color).sort());assert.equal(new Set(voxels.map(p=>p.join(','))).size,48);
    const boxes=m.bodyBoxes(state.path),represented=[];for(const b of boxes)for(let x=b.lo[0]+1;x<b.hi[0];x+=2)for(let y=b.lo[1]+1;y<b.hi[1];y+=2)for(let z=b.lo[2]+1;z<b.hi[2];z+=2)represented.push([x,y,z].join(','));assert.deepEqual(represented.sort(),voxels.map(p=>p.join(',')).sort());
  }
});
test('parallel quarter turns commute and a generated shape can be solved and verified',()=>{
  for(const dims of [[2,2,4],[3,3,5],[2,3,4]]){const m=new CuboidModel(dims),a='XYZ'.split('').find(a=>m.canQuarter(a)&&!m.square(a)),group=[{axis:a,layer:0,turns:1},{axis:a,layer:m.dims[m.axisIndex(a)]-1,turns:-1}],s=m.applyGroup(m.solved,group);assert.equal(m.applyGroup(m.solved,group.slice().reverse()),s);assert.equal(m.applyGroup(s,m.inverseGroup(group)),m.solved);const result=m.scramble(30),answer=m.findSolution(result.state,result.moves);assert(answer);assert(m.isSolved(answer.moves.reduce((s,q)=>m.apply(s,q),result.state)));}
});
test('new shape moves compile from formulas, survive route replay and full backup validation',()=>{
  const m=new CuboidModel([2,2,4]),base={dimensions:m.dims,centers:['w','r','g','y','o','b'],view:{x:0,y:0,z:0,roll:0,scale:1}},active={kind:'normal',snapshot:base},records=F.compile('R+L\' U',active),s=records.reduce((s,g)=>m.applyGroup(s,g),m.solved),state=m.unpack(s),entry={kind:'normal',id:'shape',createdAt:new Date().toISOString(),snapshot:{...base,stickers:[...state.colors].map(c=>base.centers['URFDLB'.indexOf(c)]),shapePath:state.path,history:records.flat(),manualJournal:{records,cursor:records.length}}};
  R.checkEntry(entry);const initial={...entry,snapshot:{...base,stickers:[...m.solved].map(c=>base.centers['URFDLB'.indexOf(c)]),manualJournal:{records,cursor:0}}};assert(R.sameRoute(initial,entry));const values=Object.fromEntries(['cube-step-v1','cube-huge-v1','cube-huge-active','cube-types-v1','cube-puzzle-type','cube-route-library-v1','cube-compound-v1'].map(k=>[k,null]));values['cube-step-v1']=JSON.stringify(entry.snapshot);values['cube-route-library-v1']=JSON.stringify({version:1,entries:[entry]});B.validate(JSON.stringify({format:'cube-step-backup',version:4,values}),CuboidModel,H);
  assert.throws(()=>F.compile('R',{kind:'normal',snapshot:{...base,dimensions:[2,3,4]}}),/截面/);assert.throws(()=>m.shapeMoves([{axis:'X',layer:100,turns:1}]),/无效/);
});
test('saved-route preview rewinds the shape and a block blueprint preserves every coloured physical face',async()=>{
  const m=new CuboidModel([2,2,4]),move={axis:'X',layer:1,turns:1},s=m.unpack(m.apply(m.solved,move)),centers=['w','r','g','y','o','b'],snapshot={dimensions:m.dims,centers,stickers:[...s.colors].map(c=>centers['URFDLB'.indexOf(c)]),shapePath:s.path,history:[move],ignoredColors:'.'.repeat(m.cells.length),manualJournal:{records:[[move]],cursor:1},view:{x:-25,y:-35,scale:1}},entry={kind:'normal',snapshot},V=require('./dist/route-view'),B=require('./dist/block-model'),values=await V.valuesFor(entry,entry),start=JSON.parse(values['cube-step-v1']);assert.deepEqual(start.shapePath,[]);assert.equal(start.stickers.join(''),[...m.solved].map(c=>centers['URFDLB'.indexOf(c)]).join(''));assert.equal(start.manualJournal.cursor,0);
  const d=B.create(entry),actual=B.polygons(d).filter(p=>p.color!=='#293345').map(p=>{const point=[0,1,2].map(a=>p.points.reduce((n,q)=>n+q[a],0)/p.points.length),center=point.map((v,a)=>v*2-p.normal[a]);return center+'|'+p.normal+'|'+p.color;}).sort(),expected=m.shapeGeometry(s.path).map((g,i)=>g.p+'|'+g.n+'|'+B.hex[snapshot.stickers[i]]).sort();assert.deepEqual(actual,expected);assert.deepEqual(B.partAt(d,[1,1,3]),d.parts.find(p=>p.id==='B-2-2-4'));
});
