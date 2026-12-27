const test=require('node:test'),assert=require('node:assert/strict');
const R=require('./dist/route-playback.js'),{CuboidModel}=require('./dist/cuboid.js'),{PuzzleModel}=require('./dist/puzzle-models.js');
const groups=[[{axis:'X',layer:0,turns:1},{axis:'X',layer:2,turns:-1}],[{axis:'Y',layer:1,turns:1}],[{axis:'Z',layer:2,turns:2}]],view={x:0,y:0,z:0,roll:0},entry=(v,records=groups)=>({kind:'normal',snapshot:{dimensions:[3,3,3],view:v,manualJournal:{records,cursor:0}}});
test('view-relative route mapping respects all 24 cube orientations and exact sticker permutations',()=>{
 const model=new CuboidModel(),labels=model.cells.map((_,i)=>String.fromCharCode(33+i)).join(''),seen=new Set();
 for(const x of [0,90,-90,180])for(const y of [0,90,-90,180])for(const roll of [0,90,-90,180]){
  const target={x,y,z:0,roll},map=R.orientation(view,target),matrix=[[1,0,0],[0,1,0],[0,0,1]].map(n=>map(n).map(Math.round));seen.add(JSON.stringify(matrix));const mapped=R.mapRecords(entry(view),entry(target));
  const transform=text=>{const out=Array(text.length);for(let i=0;i<text.length;i++){const g=model.cells[i],p=map(g.p).map(Math.round),n=map(g.n).map(Math.round),j=model.cells.findIndex(c=>c.p.every((x,a)=>x===p[a])&&c.n.every((x,a)=>x===n[a]));assert(j>=0);out[j]=text[i];}return out.join('');};
  let before=labels,after=transform(labels);for(let i=0;i<groups.length;i++){before=model.applyGroup(before,groups[i]);after=model.applyGroup(after,mapped[i]);assert.equal(after,transform(before));}
  assert.deepEqual(R.mapRecords(entry(target,mapped),entry(view)),groups);
 }assert.equal(seen.size,24);
});
test('incompatible dimensions and puzzle types fail; maximum-size coordinates stay exact',()=>{
 const current=entry(view);assert.throws(()=>R.mapRecords({...entry(view),snapshot:{...entry(view).snapshot,dimensions:[3,4,5]}},current));assert.throws(()=>R.mapRecords({kind:'mirror',snapshot:{order:2}},current));const max=4503599627370495,huge={kind:'huge',snapshot:{state:{dimensions:[max,max,max]},view,manualJournal:{records:[[{axis:'X',layer:max-1,turns:1}]],cursor:0}}},target={...huge,snapshot:{...huge.snapshot,view:{...view,y:180}}};assert.deepEqual(R.mapRecords(huge,target),[[{axis:'X',layer:0,turns:-1}]]);
});
test('mirror, Megaminx and Pyraminx routes map through legal rotational symmetries',()=>{
 for(const kind of ['mirror','megaminx','pyraminx']){const order=kind==='pyraminx'?3:2,model=new PuzzleModel(kind,order),records=model.moves.map((_,index)=>({index,turns:1})),from={kind,snapshot:{order,view,records}},to={kind,snapshot:{order,view:{x:32,y:105,roll:70},records:[]}},mapped=R.mapRecords(from,to),map=R.orientation(view,to.snapshot.view,model.normals,true);assert.equal(new Set(mapped.map(m=>m.index)).size,model.moves.length);for(let i=0;i<records.length;i++){const a=model.moves[i],b=model.moves[mapped[i].index],n=map(a.axis);assert(n.every((v,j)=>Math.abs(v-b.axis[j])<1e-6));assert.equal(!!a.tip,!!b.tip);}assert.deepEqual(R.mapRecords({...to,snapshot:{...to.snapshot,records:mapped}},from),records);}
});
