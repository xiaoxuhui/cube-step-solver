const test=require('node:test'),assert=require('node:assert/strict'),{CuboidModel}=require('./dist/cuboid.js'),L=require('./dist/layer-first.js'),C=require('./dist/layer-cycles.js');
let seed=93382;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function verify(n,words){const m=new CuboidModel([n,n,n]),r=n-1;let text=m.solved;for(const move of words)text=m.apply(text,move);const result=L.solve(m,text,null),protectedIds=new Set();let lastLayer=0,lastRadius=-1,activeLayer=0;assert(!result.stages.some(s=>/skeleton|骨架/.test(s.key+' '+s.label)));
 const check=()=>{for(const i of protectedIds)assert.equal(text[i],m.cells[i].face,'protected sticker '+i);},protect=predicate=>{m.cells.forEach((g,i)=>{if(predicate(g)){assert.equal(text[i],g.face,'stage goal sticker '+i);protectedIds.add(i);}});};
 for(const stage of result.stages){const layer=/^layer-(\d+)-/.exec(stage.key);if(layer){const at=Number(layer[1]);assert(at>=activeLayer);if(at>activeLayer){assert(lastLayer>=at-1,'previous layer must finish before advancing');activeLayer=at;lastRadius=-1;}}
  const ring=/^layer-(\d+)-center-(\d+)$/.exec(stage.key);if(ring){assert(Number(ring[2])>=lastRadius);lastRadius=Number(ring[2]);}
  for(let i=0;i<stage.actions.length;i++){const a=stage.actions[i];text=m.applyGroup(text,a.moves);if(stage.actions[i+1]?.formulaId!==a.formulaId)check();}
  if(ring){const y=2*(Number(ring[1])-1)-r,radius=Number(ring[2]);protect(g=>g.p[1]===y&&g.p.filter(v=>Math.abs(v)===r).length===1&&(g.n[1]?Math.max(Math.abs(g.p[0]),Math.abs(g.p[2])):g.n[0]?Math.abs(g.p[2]):Math.abs(g.p[0]))<=radius);}
  if(stage.key==='layer-1-corners')protect(g=>g.p[1]===-r&&g.p.filter(v=>Math.abs(v)===r).length===3);
  if(stage.key==='top-corners')protect(g=>g.p[1]===r&&g.p.filter(v=>Math.abs(v)===r).length===3);
  if(stage.completedLayer){lastLayer=stage.completedLayer;protect(g=>g.p[1]<=2*(lastLayer-1)-r);}
 }assert(m.isSolved(text));return result;
}
test('pure piece tables cover bottom corners/cross, middle, top position and paired orientation',()=>{assert.deepEqual(Object.fromEntries(Object.entries(C.prepare()).map(([k,v])=>[k,v.size])),{cross:190080,bottomCorners:136080,middle:26880,topCorners:324,topEdges:96,topCornerPositions:12,topCornerTwists:27});for(const n of [5,7,9])assert.equal(C.edgeBody(n).length,10);});
test('4 through 12: centre rings, outline, corners, next layer; every macro preserves finished targets',()=>{for(const n of [4,5,6,7,8,9,10,11,12])for(let j=0;j<6;j++){const words=Array.from({length:25},()=>({axis:['X','Y','Z'][Math.floor(rand()*3)],layer:Math.floor(rand()*n),turns:[1,-1,2][Math.floor(rand()*3)]}));verify(n,words);}});
test('20 and 40 follow the same goals without a global skeleton stage',()=>{for(const n of [20,40])verify(n,['R','U',{axis:'X',layer:1,turns:-1},{axis:'Z',layer:n-2,turns:1}]);});
