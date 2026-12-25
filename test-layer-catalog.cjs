const test=require('node:test'),assert=require('node:assert/strict'),P=require('./dist/puzzle-models'),N=require('./dist/native-pair');
test('pyraminx orders 3 through 12 predeclare every independent and linked native layer',()=>{
 for(let n=3;n<=12;n++){
  const m=new P.PuzzleModel('pyraminx',n),all=N.catalog(m);assert(Object.isFrozen(all));assert.strictEqual(N.catalog(m),all);assert.equal(all.length,m.moves.length);
  for(let vertex=0;vertex<4;vertex++){
   const entries=all.filter(l=>l.vertex===vertex),tip=entries.find(l=>l.kind==='tip');assert(tip);assert.deepEqual(tip.span,[1,1]);
   for(let depth=2;depth<n;depth++){
    const linked=entries.find(l=>l.kind==='wide'&&l.depth===depth);assert(linked,n+' '+vertex+' wide '+depth);assert.deepEqual(linked.span,[1,depth]);
    if(n>3){const band=entries.find(l=>l.kind==='layer'&&l.depth===depth);assert(band,n+' '+vertex+' layer '+depth);assert.deepEqual(band.span,[depth,depth]);const parts=entries.filter(l=>l.kind==='tip'||l.kind==='layer'&&l.depth<=depth);for(const slot of m.slots)assert.equal(linked.contains({slot}),parts.some(l=>l.contains({slot})),n+' wide union at vertex '+vertex+' depth '+depth);}
   }
  }
  for(const l of all){assert(l.size>0);const move={index:l.index,turns:1},next=m.apply(m.solved,move);assert.equal(new Set(next).size,m.slots.length);for(let i=0;i<next.length;i++)if(!l.contains({slot:m.slots[i]}))assert.equal(next[i],i,'unselected layer changed');assert.deepEqual(m.apply(next,m.inverse(move)),m.solved);assert.deepEqual(m.apply(m.apply(next,move),move),m.solved);}
 }
});
test('pyraminx two-layer main turns are included among linked presets before any move',()=>{
 for(const n of [3,4,5,8,12]){const m=new P.PuzzleModel('pyraminx',n),all=N.allowedLayers(m,{mode:'wide',depth:2});assert.equal(all.length,4);assert.deepEqual(all.map(l=>l.index),[0,2,4,6]);assert(all.every(l=>l.kind==='wide'&&l.span[1]===2));}
});
test('a configured linked width stays eligible even if another axis has an independent common layer',()=>{
 const m=new P.PuzzleModel('pyraminx',5),ps=m.polygons(m.solved),a=N.tile(ps[3],'',P.mean(ps[3].poly)),b=N.tile(ps[2],'',P.mean(ps[2].poly));assert(N.catalog(m).find(l=>l.index===26).contains(a));assert(N.catalog(m).find(l=>l.index===26).contains(b));assert(N.allowedLayers(m).some(l=>l.index===20));assert(N.allowedLayers(m).some(l=>l.index===26));assert.deepEqual(N.puzzleTurn(m,m.solved,a,b,{mode:'wide',depth:3}),{index:20,turns:-1});
});
test('megaminx inner and linked presets are separately declared without changing native move indices',()=>{
 for(const n of [3,5,7,12]){const m=new P.PuzzleModel('megaminx',n),all=N.catalog(m);for(let face=0;face<12;face++)for(let depth=2;depth<=Math.floor(n/2);depth++){const band=all.find(l=>l.face===face&&l.kind==='layer'&&l.depth===depth),wide=all.find(l=>l.face===face&&l.kind==='wide'&&l.depth===depth);assert(band&&wide);assert.notEqual(band.index,wide.index);assert.deepEqual(wide.span,[1,depth]);assert.deepEqual(band.span,[depth,depth]);}}
});
