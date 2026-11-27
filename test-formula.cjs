const assert=require('node:assert/strict');
const {CuboidModel}=require('./dist/cuboid'),{HugeCubeModel,MAX_DIMENSION}=require('./dist/huge-model'),Formula=require('./dist/formula-solver');
let seed=151927;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function execute(model,text,result){let state=text;for(const stage of result.stages)for(const step of stage.actions)for(const move of step.moves)state=model.apply(state,move);assert(model.isSolved(state));for(const parallel of [false,true]){let state=text;for(const step of Formula.schedule(model,result.stages,parallel))state=model.applyGroup(state,step.moves);assert(model.isSolved(state));}return state;}
for(const n of [2,3]){const model=new CuboidModel([n,n,n]);for(let i=0;i<70;i++){
  const fixture=model.scramble(25,random),text=i%4===0?[...fixture.state].map((c,j)=>j%7===0?'*':c).join(''):fixture.state;
  const result=Formula.solveExplicit(model,text,null);execute(model,text,result);
  if(n===3)assert.deepEqual(result.stages.slice(-4).map(s=>s.key),['cross','f2l','oll','pll']);else assert.deepEqual(result.stages.map(s=>s.key),['face','orient','permute']);
  let state=text;for(const stage of result.stages){for(const step of stage.actions)for(const move of step.moves)state=model.apply(state,move);
    const matches=(cell,color)=>state[cell]==='*'||state[cell]===color;
    if(stage.key==='face')for(const g of model.cells.filter(c=>c.face==='U'||c.row===0&&['F','R','B','L'].includes(c.face)))assert(matches(model.offsets[g.face]+g.index,g.face));
    if(stage.key==='cross'){for(const i of [1,3,5,7])assert(matches(i,'U'));for(const f of ['F','R','L','B'])assert(matches(model.offsets[f]+1,f));}
    if(stage.key==='f2l'){for(let i=0;i<9;i++)assert(matches(i,'U'));for(const f of ['F','R','L','B'])for(let i=0;i<6;i++)assert(matches(model.offsets[f]+i,f));}
    if(stage.key==='oll'||stage.key==='orient')for(let i=0;i<n*n;i++)assert(matches(model.offsets.D+i,'D'));
  }
}console.log(`PASS: ${n}x${n} formula solves, phase goals and serial/parallel verification, including masked colors.`);}
for(const n of [4,5,7]){const model=new CuboidModel([n,n,n]);for(let i=0;i<7;i++){
  const fixture=model.scramble(30,random),text=i%2?[...fixture.state].map((c,j)=>j%9===0?'*':c).join(''):fixture.state,result=Formula.solveExplicit(model,text,fixture.moves);execute(model,text,result);assert(result.assisted);
  const boundary=new CuboidModel([n,n,n]);let state=text;for(const stage of result.stages){for(const step of stage.actions)for(const m of step.moves)state=boundary.apply(state,m);if(stage.key==='edges')assert(Formula.reducedPattern(model,state));}
}let reduced=model.solved;for(const word of ['R','U','F2',"L'",'B','D'])reduced=model.apply(reduced,word);const result=Formula.solveExplicit(model,reduced,null);execute(model,reduced,result);assert(!result.assisted);console.log(`PASS: ${n}x${n} history-assisted reduction and independent reduced-state CFOP.`);}
const one=new CuboidModel([1,1,1]),turned=one.apply(one.solved,{axis:'X',layer:0,turns:1});execute(one,turned,Formula.solveExplicit(one,turned,null));
for(const n of [201,MAX_DIMENSION]){const model=new HugeCubeModel([n,n,n]);model.scramble(50,random);const result=Formula.solveSymbolic(model);for(const step of Formula.schedule(model,result.stages,true))model.apply(step.moves);for(const f of ['U','R','F','D','L','B'])for(const r of [0,Math.floor(n/2),n-1])for(const c of [0,Math.floor(n/2),n-1])assert.equal(model.colorAt(f,r,c),f);}
assert.throws(()=>Formula.solveExplicit(new CuboidModel([2,3,4]),new CuboidModel([2,3,4]).solved,[]),/正方体/);
const m4=new CuboidModel([4,4,4]);assert.throws(()=>Formula.solveExplicit(m4,m4.scramble(20,random).state,null),/打乱记录/);
console.log('PASS: one-layer formulas, maximum symbolic reduction, unsupported dimensions and absent histories are reported honestly.');
