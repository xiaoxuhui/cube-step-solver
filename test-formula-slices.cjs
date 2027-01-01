const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('./dist/formula-input'),{CuboidModel}=require('./dist/cuboid'),{HugeCubeModel,MAX_DIMENSION}=require('./dist/huge-model'),P=require('./dist/puzzle-models');
const active=(n,kind='normal')=>({kind,snapshot:kind==='huge'?{state:new HugeCubeModel([n,n,n]).snapshot(),view:{x:0,y:0,z:0,roll:0}}:{dimensions:[n,n,n],order:n,base:[],records:[],cursor:0,view:{x:0,y:0,z:0,roll:0}}});
test('wide lower-case aliases include the outer face while numbered upper-case turns isolate one layer',()=>{
  const a=active(7);for(const face of ['R','L','U','D','F','B'])for(const width of [2,3,5]){const lower=(width===2?'':width)+face.toLowerCase(),wide=width+face+'w';assert.deepEqual(F.compile(lower,a),F.compile(wide,a));assert.deepEqual(F.compile(lower+"'",a),F.compile(wide+"'",a));assert.equal(F.compile(lower,a)[0].length,width);assert.equal(F.compile(width+face,a)[0].length,1);}
  assert.deepEqual(F.compile('3r',a)[0].map(m=>m.layer),[6,5,4]);assert.deepEqual(F.compile('2R',a)[0].map(m=>m.layer),[5]);assert.throws(()=>F.compile('8r',a),/层数/);
});
test('odd central M/E/S and the all-inner m/e/s convention select distinct exact layers and directions',()=>{
  for(const n of [3,5,7])for(const [axis,letter,sign]of [['X','M',-1],['Y','E',-1],['Z','S',1]]){const a=active(n),[middle]=F.compile(letter,a),[inners]=F.compile(letter.toLowerCase(),a);assert.deepEqual(middle,[{axis,layer:Math.floor(n/2),turns:sign}]);assert.deepEqual(inners,Array.from({length:n-2},(_,i)=>({axis,layer:i+1,turns:sign})));const model=new CuboidModel([n,n,n]),state=model.applyGroup(model.solved,inners);assert.equal(model.applyGroup(state,F.compile(letter.toLowerCase()+"'",a)[0]),model.solved);}
  for(const n of [4,6,8]){assert.throws(()=>F.compile('M',active(n)),/奇数/);assert.equal(F.compile('m',active(n))[0].length,n-2);assert.equal(F.compile('e2',active(n))[0].length,n-2);}
  for(const n of [1,2])for(const token of ['m','e','s'])assert.throws(()=>F.compile(token,active(n)),/内层/);
});
test('slice blocks retain one simultaneous native step on higher-order mirror and ghost puzzles',()=>{
  for(const [kind,n]of [['mirror',5],['ghost',5]]){const a=active(n,kind),model=new P.PuzzleModel(kind,n);if(kind==='ghost')a.snapshot.base=model.alignmentPlan(model.initial());const [group]=F.compile('m',a);assert.equal(group.parallel.length,3);assert.equal(F.compile('3r',a).length,1);const start=model.replay(a.snapshot.base),moved=model.apply(start,group);assert.deepEqual(model.apply(moved,model.inverse(group)),start);assert.equal(F.compile('m+R',a)[0].parallel.length,4);assert.throws(()=>F.compile('m+M',a),/重叠/);const mixed=F.compile('m R+L',a);assert.equal(mixed.length,2);assert.equal(mixed[0].parallel.length,3);assert.equal(mixed[1].parallel.length,2);}
});
test('parallel overlap checks, repetition and huge-size expansion budgets apply to slice blocks',()=>{
  const a=active(7);assert.equal(F.compile('(m+R e)2',a).length,4);assert.equal(F.compile('m+R',a)[0].length,6);assert.throws(()=>F.compile('m+M',a),/重叠/);assert.throws(()=>F.compile('3r+2R',a),/重叠/);assert.throws(()=>F.compile('m+e',a),/转轴/);assert.throws(()=>F.compile('(m)2001',a),/10000/);assert.throws(()=>F.compile('m',active(MAX_DIMENSION,'huge')),/10000/);assert.throws(()=>F.compile('e',active(MAX_DIMENSION,'huge')),/10000/);assert.equal(F.compile('M',active(MAX_DIMENSION,'huge'))[0][0].layer,Math.floor(MAX_DIMENSION/2));
  const view={...a,snapshot:{...a.snapshot,view:{x:0,y:90,z:0,roll:0}}},group=F.compile('m',view)[0];assert(group.every(m=>m.axis==='Z'));
});
