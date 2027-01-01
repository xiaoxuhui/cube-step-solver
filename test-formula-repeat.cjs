const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('./dist/formula-input'),{CuboidModel}=require('./dist/cuboid'),P=require('./dist/puzzle-models');
const active=(kind='normal',order=3)=>({kind,snapshot:{dimensions:[order,order,order],order,base:[],records:[],cursor:0,view:{x:0,y:0,z:0,roll:0}}});
test('parentheses followed by a positive integer repeat the complete group and preserve exact turns',()=>{
  for(const [source,expanded]of [["(R U R' U')3",Array(3).fill("R U R' U'").join(' ')],['((R U)2 F)3',Array(3).fill('R U R U F').join(' ')],['R ( U R )2 F','R U R U R F'],['(R+L U)2','R+L U R+L U']]){assert.deepEqual(F.compile(source,active()),F.compile(expanded,active()));assert.deepEqual(F.words(source),F.words(expanded));}
  const m=new CuboidModel(),groups=F.compile('(R U)4',active());assert.equal(groups.length,8);assert.equal(groups.reduce((s,g)=>m.applyGroup(s,g),m.solved),F.compile('R U R U R U R U',active()).reduce((s,g)=>m.applyGroup(s,g),m.solved));
});
test('SQ tuples keep signed numbers and nested repeat groups validate the entire physical path',()=>{
  const a=active('square',1);assert.deepEqual(F.words('((1,+1) /)2'),['(1,+1)','/','(1,+1)','/']);assert.deepEqual(F.compile('((1,-1) / / (-1,1))2',a),F.compile('(1,-1) / / (-1,1) (1,-1) / / (-1,1)',a));assert.deepEqual(F.words('((1，-1))2'),['(1，-1)','(1，-1)']);assert.throws(()=>F.compile('((1,-1) /)2',a),/切缝|角块/,'a legal first iteration must not bypass a blocked later iteration');
  assert.throws(()=>F.compile('(U2 /)2',a),/切缝|角块/);const p=active('pyraminx',5),m=new P.PuzzleModel('pyraminx',5),records=F.compile('(u+2U R)2',p);assert.equal(records.length,4);assert(records[0].parallel);assert.deepEqual(m.replay(records),m.replay(F.compile('u+2U R u+2U R',p)));
});
test('malformed, adjacent, empty and excessive repetitions fail before modifying the current route',()=>{
  const a=active(),before=JSON.stringify(a);for(const s of ['()2','(R U','R U)','(R)0','(R)-1','(R)1.5','(R)1e3','(R)9007199254740993','((R)10000)10000','(R U)2F','(R)2(U)2','(R U)2+L','R\n(U)2','R (U\tF)2']){assert.throws(()=>F.compile(s,a),undefined,s);assert.equal(JSON.stringify(a),before);}
  assert.equal(F.compile('(R)10000',a).length,10000);assert.throws(()=>F.compile('(Rw)10000',a),/10000/);assert.throws(()=>F.compile('('.repeat(40)+'R'+')2'.repeat(40),a),/嵌套|10000/);
  assert.throws(()=>F.compile('(A:x)3340',{kind:'compound',snapshot:{config:{order:3,count:2,join:'corner'},selectedBody:0}}),/10000/,'multi-body whole turns must share the same expanded-move budget');
  for(const s of ['+R','R+','R++L','R + + L'])assert.throws(()=>F.compile(s,a),/加号/);
});
