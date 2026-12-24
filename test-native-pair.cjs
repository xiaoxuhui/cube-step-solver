const test=require('node:test'),assert=require('node:assert/strict'),N=require('./dist/native-pair'),{PuzzleModel}=require('./dist/puzzle-models'),C=require('./dist/compound-kinematics');
const pair=(m,s,a,b)=>{const ps=m.polygons(s);return [a,b].map(i=>N.tile(ps.find(p=>p.slot===i),'face'));};
test('native pentagonal and triangular inner layers keep their own angle and inverse',()=>{
 for(const [type,n,a,b,expected,degrees]of [['megaminx',5,1,6,{index:14,turns:1},72],['pyraminx',5,1,2,{index:18,turns:-1},120],['pyraminx',3,17,35,{index:1,turns:1},120]]){
  const m=new PuzzleModel(type,n),s=m.replay([]),[x,y]=pair(m,s,a,b);assert.deepEqual(N.puzzleTurn(m,s,x,y),expected);assert.deepEqual(N.puzzleTurn(m,s,y,x),{...expected,turns:-expected.turns});assert(Math.abs(Math.abs(m.moves[expected.index].angle)*180/Math.PI-degrees)<1e-8);assert.deepEqual(m.apply(m.apply(s,expected),m.inverse(expected)),s);
 }
});
test('ghost uses phase moves before alignment and native quarter turns after alignment',()=>{
 const m=new PuzzleModel('ghost',3),s=m.initial(),[a,b]=pair(m,s,19,20);assert.deepEqual(N.puzzleTurn(m,s,a,b),{index:10,turns:1});assert.equal(m.moves[10].ghostPhase,true);assert.throws(()=>m.validateMove(s,{index:1,turns:1}),/错层/);
 const aligned=m.replay(m.alignmentPlan(s)),[x,y]=pair(m,aligned,106,112);assert.deepEqual(N.puzzleTurn(m,aligned,x,y),{index:1,turns:1});assert.doesNotThrow(()=>m.validateMove(aligned,{index:1,turns:1}));
});
test('SQ distinguishes rings, slash, blocked cuts, and ignores internal radial surfaces',()=>{
 const m=new PuzzleModel('square',1),s=m.initial(),[a,b]=pair(m,s,3,4);assert.deepEqual(N.puzzleTurn(m,s,a,b),{index:0,turns:1});const [x,y]=pair(m,s,3,47);assert.deepEqual(N.puzzleTurn(m,s,x,y),{index:2,turns:-1});assert.equal(N.tile(m.polygons(s).find(p=>p.goal===null),'internal'),null);
 assert.throws(()=>m.validateMove(m.apply(s,{index:0,turns:2}),{index:2,turns:1}),/切缝/);
 assert.deepEqual(m.apply(m.apply(s,{index:2,turns:1}),{index:2,turns:-1}),s);
});
test('internal ghost cuts cannot become the second square',()=>{
 const m=new PuzzleModel('ghost',3);assert.equal(N.tile(m.polygons(m.initial()).find(p=>p.metal===false),'cut'),null);
});
test('compound pairs follow the local frame of a body carried by a previous turn',()=>{
 const m=new C.CompoundModel(C.presets.double),s=m.apply(m.initial(),{body:0,axis:'X',layer:2,turns:1}),body=1,f=m.frame(s,body),world=local=>f.center.map((v,i)=>v+f.basis.reduce((sum,a,j)=>sum+a[i]*local[j],0)),a={key:'a',center:world([1,1,1]),normal:f.basis[2],owners:[body]},b={key:'b',center:world([1,0,1]),normal:f.basis[2],owners:[body]};
 assert.deepEqual(N.compoundTurn(m,s,a,b,0),{body:1,axis:'X',layer:2,turns:-1});assert.equal(N.compoundTurn(m,s,a,{...b,owners:[0]},0),null);
});
test('a single square and equally close distinct native axes cannot force a move',()=>{
 const a={key:'a',center:[0,0,0],normal:[0,0,1]},b={key:'b',center:[1,1,0],normal:[0,0,1]},layers=[[1,0,0],[0,1,0]].map((axis,index)=>({index,axis,angle:-Math.PI/2,contains:()=>true,size:1}));assert.equal(N.nativeTurn(a,a,layers),null);assert.equal(N.nativeTurn(a,b,layers),null);
});
test('exact boundary tracing keeps the first crossed tile even when it is much narrower than a pixel',()=>{
 const S=require('./dist/surface-gesture'),face=(key,l,r,z=1)=>({key,points:[[l,-1,z],[r,-1,z],[r,1,z],[l,1,z]],world:[[l,-1,z],[r,-1,z],[r,1,z],[l,1,z]]}),frame={faces:[face('a',0,1),face('b',1,1.0001),face('c',1.0001,2)],project:p=>p};
 assert.equal(S.crossedTile(frame,[.99,0],[1.5,0],{key:'a'},h=>({key:h.face.key})).key,'b');
 assert.equal(S.crossedTile(frame,[1.5,0],[.99,0],{key:'c'},h=>({key:h.face.key})).key,'b');
 assert.equal(S.crossedTile(frame,[.5,0],[.8,0],{key:'a'},h=>({key:h.face.key})),null);
});
test('boundary tracing skips hidden surfaces and internal cuts in contact order',()=>{
 const S=require('./dist/surface-gesture'),face=(key,l,r,z)=>({key,points:[[l,-1,z],[r,-1,z],[r,1,z],[l,1,z]],world:[[l,-1,z],[r,-1,z],[r,1,z],[l,1,z]]}),frame={faces:[face('a',0,1,2),face('hidden',.9,1.2,1),face('cut',1,1.2,3),face('b',1.2,2,2)],project:p=>p};
 assert.equal(S.crossedTile(frame,[.95,0],[1.5,0],{key:'a'},h=>h.face.key==='cut'?null:{key:h.face.key}).key,'b');
});
