const test=require('node:test'),assert=require('node:assert/strict'),{CuboidModel}=require('./dist/cuboid'),{HugeCubeModel,MAX_DIMENSION}=require('./dist/huge-model'),S=require('./dist/symbolic-surface'),P=require('./dist/playback'),Motion=require('./dist/manual-motion');
let seed=728232;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
test('raster replay agrees with explicit stickers on cubes and cuboids, including undo and branching',()=>{
 for(const dims of [[1,1,1],[2,2,2],[3,3,3],[4,4,4],[7,7,7],[2,3,4],[1,3,3]]){const m=new HugeCubeModel(dims),explicit=new CuboidModel(dims);let text=explicit.solved;const words=Array.from({length:50},()=>{const axis=['X','Y','Z'][Math.floor(random()*3)],a=['X','Y','Z'].indexOf(axis);return {axis,layer:Math.floor(random()*dims[a]),turns:m.square(axis)?[1,-1,2][Math.floor(random()*3)]:2};});for(const q of words){m.apply(q);text=explicit.apply(text,q);}const raster=new S.Raster(m),check=()=>{for(const [i,g]of explicit.cells.entries())assert.equal(raster.colorAt(g.face,g.row,g.col),text[i]);};check();
  for(const q of words.slice(-15).reverse()){const inverse={...q,turns:q.turns===2?2:-q.turns};m.apply(inverse);text=explicit.apply(text,inverse);raster.update();check();}m.apply(words[1]);text=explicit.apply(text,words[1]);raster.update();check();
 }
});
test('inverse rectangles cover each sticker once and agree with explicit physical colours',()=>{
 for(const n of [2,3,5,6,9]){const m=new HugeCubeModel([n,n,n]),e=new CuboidModel([n,n,n]);let text=e.solved;for(let j=0;j<27;j++){const q={axis:['X','Y','Z'][j%3],layer:Math.floor(random()*n),turns:[1,-1,2][j%3]};m.apply(q);text=e.apply(text,q);}for(const f of 'URFDLB'){const plan=S.plan(m,f),seen=new Set();assert(plan.complete);for(const p of plan.patches)for(let r=p.r0;r<p.r1;r++)for(let c=p.c0;c<p.c1;c++){const id=r*n+c;assert(!seen.has(id));seen.add(id);const src=S.source(m,p,r,c);assert.equal(m.baseColor(src.face,src.row,src.col),text[e.offsets[f]+id]);}assert.equal(seen.size,n*n);}}
});
test('astronomical dimensions retain exact row/column mappings without allocating a sticker array',()=>{
 const n=MAX_DIMENSION,m=new HugeCubeModel([n,n,n]);for(const q of [{axis:'X',layer:1234567,turns:1},{axis:'Y',layer:n-2,turns:-1},{axis:'Z',layer:Math.floor(n/2),turns:2}])m.apply(q);
 for(const f of 'URFDLB'){const p=S.plan(m,f);assert(p.complete);assert(p.patches.length<100);for(const patch of p.patches){const r=patch.r0,c=patch.c0;assert.deepEqual(S.source(m,patch,r,c),m.origin(f,r,c));}}
 assert.equal(S.plan(m,'F',{maxOperations:1}).complete,false);
});
test('raster applies masks and edits before moves and invalidates base appearance independently of turn changes',()=>{
 const m=new HugeCubeModel([7,7,7]);m.black(37,()=>.4);m.paint('F',2,3,'R');m.paint('U',3,3,'*');m.scramble(0);m.black(37,()=>.4);m.paint('F',2,3,'R');m.apply({axis:'X',layer:3,turns:1});const r=new S.Raster(m);for(const f of 'URFDLB')for(let a=0;a<7;a++)for(let b=0;b<7;b++)assert.equal(r.colorAt(f,a,b),m.colorAt(f,a,b));const base=m.revision-m.turnRevision;m.apply({axis:'Y',layer:2,turns:1});assert.equal(m.revision-m.turnRevision,base);m.paint('F',2,3,'L');assert.notEqual(m.revision-m.turnRevision,base);
});
test('zoom and pan preserve exact 3D picking coordinates',()=>{
 const dims=[201,201,201],v={x:0,y:0,z:0,roll:0,scale:4,panX:31,panY:-12},layout={w:600,h:330,huge:true},s=115/201,depth=201*s,f=700/(700-depth),p=Motion.pickCell(300+31+0*f*4,165-12+0*f*4,dims,v,layout);assert.deepEqual(p,{face:'F',row:100,col:100});
});
test('high speed accepts precise numeric limits, skips slow animation and counts due operations without a 12-step cap',()=>{assert(P.valid(P.MAX_SPEED));assert(!P.valid(Infinity));assert(P.animate(4));assert(!P.animate(1000000));assert(P.count(1000000,10,0,10000)>12);assert.equal(P.count(P.MAX_SPEED,10,0,100),100);});
