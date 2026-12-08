const test=require('node:test'),assert=require('node:assert/strict'),{CuboidModel}=require('./dist/cuboid'),P=require('./dist/layer-recipes'),L=require('./dist/layer-first'),C=require('./dist/layer-cycles'),F=require('./dist/formula-solver');
const triangles=['wingTriangle','wingTriangleLarge','wingTriangleReverse','wingTriangleLargeReverse'];
test('all four author triangle formulas cycle exactly three top edge pieces on every tested inner orbit',()=>{
 for(const n of [4,5,6,7,8,9,10,11,12,20,40]){const m=new CuboidModel([n,n,n]),r=n-1;for(let depth=2;depth<=Math.floor((n+1)/2);depth++)for(const name of triangles){const e=P.effect(m,P.moves(m,P.recipes[name],depth));assert.equal(e.map.size,6,name+' n='+n+' depth='+depth);const pieces=new Set();for(const [to,from]of e.map){const g=m.cells[to];assert.equal(g.p[1],r);assert.equal(g.p.filter(v=>Math.abs(v)===r).length,2);assert.equal(g.p.filter(v=>Math.abs(v)!==r).map(Math.abs)[0],Math.abs(2*(depth-1)-r));pieces.add(g.p.join(','));assert.notEqual(to,from);assert.equal(e.map.get(e.map.get(from)),to,'each sticker is a 3-cycle');}assert.equal(pieces.size,3);}}
});
test('parallel first group turns only outer layer plus selected inner slice, never intervening layers',()=>{
 const m=new CuboidModel([12,12,12]),word=P.moves(m,P.recipes.wingTriangle,5),stages=[{label:'三棱换位',actions:word.map(move=>({token:'t',moves:[move],formulaId:1}))}],steps=F.schedule(m,stages,true);assert.deepEqual(steps[0].moves.map(m=>m.layer),[0,4]);assert.equal(steps.length,9);let a=m.solved,b=m.solved;for(const q of word)a=m.apply(a,q);for(const q of steps)b=m.applyGroup(b,q.moves);assert.equal(a,b);
});
test('odd central edge recipe is the same 10-turn triangle; even order refuses a central edge formula',()=>{
 for(const n of [3,5,7,9,11,21]){const m=new CuboidModel([n,n,n]),a=P.effect(m,C.edgeBody(n)),b=P.effect(m,P.moves(m,P.recipes.wingTriangle,(n+1)/2));assert.equal(C.edgeBody(n).length,10);assert.deepEqual([...a.map].sort(),[...b.map].sort());assert.equal(a.map.size,6);for(const i of a.to)assert(m.cells[i].p.includes(0));}
 assert.throws(()=>C.edgeBody(6),/奇数/);assert.throws(()=>P.moves(new CuboidModel([6,6,6]),P.recipes.centralEdge),/偶数/);
});
test('small-stage order matches top edges then corner positions then paired twists; finished goals stay protected',()=>{
 const m=new CuboidModel(),steps=L.prepare(3),keys=steps.map(s=>s.key);assert(keys.indexOf('top-edges-permute')<keys.indexOf('top-corners-permute'));assert(keys.indexOf('top-corners-permute')<keys.indexOf('top-corners-orient'));
 let text=m.solved;for(const t of "R U R' F2 D B U2 L'".split(' '))text=m.apply(text,t);const result=L.solve(m,text,null);let topEdgesDone=false,positionsDone=false;const colorsAt=p=>m.cells.map((g,i)=>g.p.join(',')===p?text[i]:'').join('').split('').sort().join('');
 for(const stage of result.stages){for(let i=0;i<stage.actions.length;i++){const a=stage.actions[i];text=m.applyGroup(text,a.moves);if(stage.actions[i+1]?.formulaId===a.formulaId)continue;if(topEdgesDone)for(const [j,g]of m.cells.entries())if(g.p[1]===2&&g.p.filter(v=>Math.abs(v)===2).length===2)assert.equal(text[j],g.face);if(positionsDone)for(const g of m.cells.filter(g=>g.p[1]===2&&g.p.filter(v=>Math.abs(v)===2).length===3)){const p=g.p.join(','),goal=m.cells.filter(c=>c.p.join(',')===p).map(c=>c.face).sort().join('');assert.equal(colorsAt(p),goal);}}
  if(stage.key==='top-edges-permute')topEdgesDone=true;if(stage.key==='top-corners-permute')positionsDone=true;
 }assert(m.isSolved(text));
});
test('paired tutorial corner twist changes only orientation of two top corners, including 6+ centres',()=>{
 for(const n of [2,3,4,5,6,7,8,9,12]){const m=new CuboidModel([n,n,n]),r=n-1;for(const recipe of L.cornerTwists()){const word=recipe.tokens.map(t=>m.normalize(t)),e=P.effect(m,word);assert.equal(e.map.size,6);for(const [to,from]of e.map){assert.deepEqual(m.cells[to].p,m.cells[from].p);assert.equal(m.cells[to].p[1],r);assert.equal(m.cells[to].p.filter(v=>Math.abs(v)===r).length,3);}}}
});
test('centre insertion candidates respect completed targets and non-diagonal centre extensions remain available',()=>{
 const m=new CuboidModel([6,6,6]),center=m.cells.findIndex(g=>g.face==='U'&&g.p[0]===1&&g.p[2]===3),ids=require('./dist/reduction').orbit(m,center),candidates=P.centerCandidates(m,ids);assert.equal(ids.length,24);assert.equal(P.frames.length,24);assert(candidates.length>0);
 for(const c of candidates.slice(0,12)){let text=m.solved;for(const q of require('./dist/reduction').cycleTools.inverse(c.word))text=m.apply(text,q);const protectedCells=new Uint8Array(m.cells.length);for(let i=0;i<text.length;i++)if(text[i]===m.cells[i].face)protectedCells[i]=1;const target=ids.find(i=>text[i]!==m.cells[i].face);if(target===undefined)continue;const chosen=P.pickCenter(m,[...text],protectedCells,target,candidates);assert(chosen);let result=text;for(const q of chosen.word)result=m.apply(result,q);assert.equal(result[target],m.cells[target].face);for(let i=0;i<text.length;i++)if(protectedCells[i])assert.equal(result[i],m.cells[i].face);}
});
