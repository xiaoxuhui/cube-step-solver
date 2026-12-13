const test=require('node:test'),assert=require('node:assert/strict');
const {PuzzleModel,validateStore}=require('./dist/puzzle-models.js');
const {CuboidModel}=require('./dist/cuboid.js');
global.Cuboid={CuboidModel};
const {validate}=require('./dist/backup.js'),{HugeCubeModel}=require('./dist/huge-model.js');
const fixtures={mirror:[[1,1],[0,1],[2,-1],[4,1],[3,2],[5,-1]],megaminx:[[0,1],[4,-1],[8,2],[2,1],[7,-2],[11,1]],pyraminx:[[0,1],[2,-1],[4,1],[7,-1],[6,1],[3,1]]};
for(const type of Object.keys(fixtures))test(type+' geometry has the right pieces and physical turn cycles',()=>{
 const m=new PuzzleModel(type),count={mirror:156,megaminx:132,pyraminx:36}[type];assert.equal(m.slots.length,count);
 if(type==='megaminx'){assert.equal(m.normals.length,12);for(let f=0;f<12;f++)assert.equal(m.slots.filter(s=>s.face===f).length,11);const pieces=new Map();for(const slot of m.slots){const key=m.normals.map((n,i)=>slot.center.reduce((s,x,a)=>s+x*n[a],0)>.72+1e-8?i:null).filter(i=>i!==null).join(',');pieces.set(key,(pieces.get(key)||0)+1);}assert.equal([...pieces.values()].filter(n=>n===1).length,12);assert.equal([...pieces.values()].filter(n=>n===2).length,30);assert.equal([...pieces.values()].filter(n=>n===3).length,20);}
 if(type==='pyraminx'){for(let f=0;f<4;f++)assert.equal(m.slots.filter(s=>s.face===f).length,9);}
 for(let index=0;index<m.moves.length;index++){
  const move={index,turns:1},p=m.permutation(move);assert.equal(new Set(p).size,count);
  if(type==='pyraminx'&&m.moves[index].tip)assert.equal(p.filter((x,i)=>x!==i).length,3,'tip moves only its three stickers');
  let state=m.solved;for(let i=0;i<m.moves[index].order;i++)state=m.apply(state,move);assert.deepEqual(state,m.solved);
 }
 const trail=fixtures[type].map(([index,turns])=>({index,turns})),start=m.replay(trail);assert(!m.isSolved(start));const plan=m.restorePlan(trail);let state=start;
 for(let i=0;i<plan.length;i++){assert(!m.isSolved(state),'no trailing steps after completion');state=m.apply(state,plan[i]);}assert(m.isSolved(state));
});
test('mirror geometry deforms and its sticker mapping agrees with the independent cube model',()=>{
 const m=new PuzzleModel('mirror'),cube=new CuboidModel();let state=m.solved,text=cube.solved;
 for(const move of ['R','U',"F'",'L','D2',"B'"]){text=cube.apply(text,move);state=m.apply(state,m.cubeMove(cube.normalize(move)));assert.equal(m.mirrorPattern(state),text);}
 const polys=m.polygons(state).filter(p=>p.metal),points=polys.flatMap(p=>p.poly),extents=[0,1,2].map(a=>Math.max(...points.map(p=>p[a]))-Math.min(...points.map(p=>p[a])));assert(extents.some(x=>Math.abs(x-2)>.1),'mirror must change shape, not only paint');
});
test('v2 preserves all four puzzle types and accepts legacy saves without rewriting them',()=>{
 const values={'cube-step-v1':null,'cube-huge-v1':null,'cube-huge-active':null};assert.deepEqual(validate(JSON.stringify({format:'cube-step-backup',version:1,values}),CuboidModel,HugeCubeModel),values);
 const store={version:1,puzzles:Object.fromEntries(Object.keys(fixtures).map(type=>[type,{base:[],records:fixtures[type].map(([index,turns])=>({index,turns})),cursor:2,mode:'manual'}]))},raw=JSON.stringify(store),v2={...values,'cube-types-v1':raw,'cube-puzzle-type':'megaminx'};
 assert.deepEqual(validate(JSON.stringify({format:'cube-step-backup',version:2,values:v2}),CuboidModel,HugeCubeModel),v2);
 for(const broken of [{...store,puzzles:{fake:{}}},{...store,puzzles:{mirror:{base:[],records:[],cursor:1}}},{...store,puzzles:{pyraminx:{base:[{index:9,turns:1}],records:[],cursor:0}}}])assert.throws(()=>validateStore(JSON.stringify(broken)));
});
test('two-layer mirror has eight asymmetric corner blocks and its moves match the independent 2x2 model',()=>{
 const m=new PuzzleModel('mirror',2),cube=new CuboidModel([2,2,2]);assert.equal(m.slots.length,48);assert.equal(new Set(m.slots.map(s=>s.piece)).size,8);for(let f=0;f<6;f++)assert.equal(m.slots.filter(s=>s.outer&&s.face===f).length,4);
 let s=m.solved,text=cube.solved;for(const token of ['R','U',"F'",'L','D2',"B'"]){const move=cube.normalize(token);s=m.apply(s,m.cubeMove(move));text=cube.apply(text,move);assert.equal(m.mirrorPattern(s),text);}assert(!m.isSolved(s));
 for(let index=0;index<6;index++){let p=m.solved;for(let k=0;k<4;k++)p=m.apply(p,{index,turns:1});assert.deepEqual(p,m.solved);}
 const F=require('./dist/formula-solver.js'),result=F.solveExplicit(cube,text,null);assert.match(result.method,/面先法/);for(const stage of result.stages)for(const action of stage.actions)for(const move of action.moves)s=m.apply(s,m.cubeMove(move));assert(m.isSolved(s));
});
test('two-layer mirror recognizes a solved cube in all 24 whole-puzzle orientations',()=>{
 const m=new PuzzleModel('mirror',2),c=new CuboidModel([2,2,2]),groups=[['R',"L'"],['U',"D'"],['F',"B'"]].map(g=>g.map(t=>m.cubeMove(c.normalize(t)))),queue=[m.solved],seen=new Set([m.solved.join(',')]);for(let i=0;i<queue.length;i++)for(const g of groups){let s=queue[i];for(const move of g)s=m.apply(s,move);const key=s.join(',');if(!seen.has(key)){seen.add(key);queue.push(s);}}assert.equal(queue.length,24);for(const state of queue)assert(m.isSolved(state));
});
test('mirror order banks are validated independently and old three-layer saves remain accepted',()=>{
 const snapshot=order=>({order,base:[],records:[{index:1,turns:1}],cursor:1,mode:'manual'}),data={version:1,puzzles:{mirror:snapshot(2)},mirrorOrders:{2:snapshot(2),3:snapshot(3)}};assert.deepEqual(validateStore(JSON.stringify(data)),data);const legacy={version:1,puzzles:{mirror:{base:[],records:[],cursor:0}}};assert.deepEqual(validateStore(JSON.stringify(legacy)),legacy);for(const bad of [0,1,13,2.5])assert.throws(()=>new PuzzleModel('mirror',bad));data.mirrorOrders[2].order=3;assert.throws(()=>validateStore(JSON.stringify(data)));
});
