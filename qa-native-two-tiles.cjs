const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('C:/Users/25133/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
// Fixed, adjacent material polygons. Expected moves are native layer tokens,
// never obtained from the gesture classifier. Reverse strokes must invert them.
const fixtures=[
 {type:'megaminx',order:3,a:1,b:6,expected:{index:1,turns:1}},
 {type:'megaminx',order:5,a:1,b:6,expected:{index:14,turns:1}},
 {type:'pyraminx',order:3,a:14,b:15,expected:{index:0,turns:1}},
 {type:'pyraminx',order:3,a:17,b:35,expected:{index:1,turns:1}},
 {type:'pyraminx',order:5,a:1,b:2,expected:{index:18,turns:-1}},
 {type:'ghost',order:3,a:19,b:20,expected:{index:10,turns:1}},
 {type:'ghost',order:4,a:25,b:32,expected:{index:13,turns:-1}},
 {type:'ghost',order:3,aligned:true,a:106,b:112,expected:{index:1,turns:1}},
 {type:'square',order:1,a:3,b:4,expected:{index:0,turns:1}},
 {type:'square',order:1,a:47,b:48,expected:{index:1,turns:-1}},
 {type:'square',order:1,a:3,b:47,expected:{index:2,turns:-1}},
 {type:'square',order:2,a:3,b:8,expected:{index:0,turns:1}},
 {type:'compound',order:3,expected:{body:0,axis:'X',layer:2,turns:-1}}
];
(async()=>{process.env.CUBE_PORT='4375';const server=require('./server.cjs');await new Promise(r=>server.once('listening',r));let browser;const report=[];try{
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server']});
 const errors=[];
 for(const fixture of fixtures.filter(f=>!process.env.PAIR_TYPE||f.type===process.env.PAIR_TYPE)){
 const p=await browser.newPage({viewport:{width:1360,height:1100},reducedMotion:'reduce'});p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:4375');await p.locator('[data-puzzle-type='+fixture.type+']').click();
 const compound=fixture.type==='compound',prefix=compound?'compound-':'poly-';
 if(!compound)await p.evaluate(n=>SpecialPuzzleApp.selectOrder(n),fixture.order);
 await p.locator('#'+prefix+'animation').uncheck();
 if(fixture.aligned){await p.locator('#ghost-align').click();await p.locator('#poly-speed').fill('100000');await p.locator('#poly-speed').press('Tab');await p.locator('#poly-run').click();await p.waitForFunction(()=>!SpecialPuzzleApp.locked);}
 await p.evaluate(f=>{
  let a,b;if(f.type==='compound'){a={normal:[0,0,1]};b=a;}else{const m=SpecialPuzzleApp.model,ps=m.polygons(m.replay(f.aligned?m.alignmentPlan(m.initial()):[]));a=ps.find(p=>p.slot===f.a);b=ps.find(p=>p.slot===f.b);}
  const n=a.normal.map((v,i)=>v+b.normal[i]),view={y:-Math.atan2(n[0],n[2])*180/Math.PI,x:Math.atan2(n[1],Math.hypot(n[0],n[2]))*180/Math.PI,roll:0,scale:1};
  const key=f.type==='compound'?'cube-compound-v1':'cube-types-v1',data=JSON.parse(RouteView.storage.getItem(key))||(f.type==='compound'?CompoundPuzzleApp.snapshot():null);if(f.type==='compound')data.view=view;else {const v=data.puzzles[f.type];v.view=view;if(f.aligned){v.base=[...v.base,...v.records.slice(0,v.cursor)];v.records=[];v.cursor=0;v.mode='manual';}}RouteView.storage.setItem(key,JSON.stringify(data));
 },fixture);await p.reload();
 await p.locator('#'+prefix+'draw-turn').click();const canvas=p.locator('#'+prefix+'canvas');await canvas.scrollIntoViewIfNeeded();
 for(const reverse of [false,true]){
 await canvas.scrollIntoViewIfNeeded();
 const plan=await p.evaluate(({fixture:f,prefix,reverse})=>{
  const g=document.getElementById(prefix+'canvas').surfaceGesture,fr=g.frame;
  let a,b;if(f.type==='compound'){const find=y=>fr.faces.find(p=>p.piece.p.every((v,i)=>v===[2,y,2][i])&&p.normal[2]===1);a=find(1);b=find(0);}else{a=fr.faces.find(p=>p.slot===f.a);b=fr.faces.find(p=>p.slot===f.b);}
  if(!a||!b)throw Error('fixture polygons not visible: '+JSON.stringify(f));
  const center=p=>p.points.reduce((s,q)=>s.map((v,i)=>v+q[i]/p.points.length),[0,0]);let points=[center(a),center(b)];
  if(f.type!=='compound'){
   const shared=a.poly.filter(p=>b.poly.some(q=>Math.hypot(...p.map((v,i)=>v-q[i]))<1e-6));
   if(shared.length>=2){const edge=[0,1,2].map(i=>shared.reduce((s,p)=>s+p[i],0)/shared.length);points=[a,b].map(face=>fr.project(edge.map((v,i)=>v*.75+face.poly.reduce((s,p)=>s+p[i],0)/face.poly.length*.25)).slice(0,2));}
  }
  for(const [i,face]of [a,b].entries()){const hit=SurfaceGestures.pick(fr,...points[i],0);if(hit?.face!==face)throw Error('fixture covered by another polygon');}
  if(reverse)points.reverse();return {points,pairEnabled:g.a.pairEnabled()};
 },{fixture,prefix,reverse});assert(plan.pairEnabled,'all types must use the pair entry');
 const box=await canvas.boundingBox(),points=plan.points.map(q=>[q[0]+box.x,q[1]+box.y]);
 await p.mouse.move(...points[0]);await p.mouse.down();await p.mouse.move(points[0][0]+.1,points[0][1]+.1);await p.mouse.up();assert.equal((await p.evaluate(()=>RouteLibrary.current().snapshot)).cursor,0,'one square must not move');
 await p.mouse.move(...points[0]);await p.mouse.down();await p.mouse.move(...points[1],{steps:12});
 const expected={...fixture.expected,turns:fixture.expected.turns*(reverse?-1:1)};
 const frozen=await p.evaluate(prefix=>document.getElementById(prefix+'canvas').surfaceGesture.pending?.move,prefix);assert.deepEqual(frozen,expected,JSON.stringify({fixture,reverse,status:await p.locator('#'+prefix+'draw-status').innerText(),stroke:await p.evaluate(prefix=>{const s=document.getElementById(prefix+'canvas').surfaceGesture.stroke;return s&&{first:s.first,second:s.second,pairMove:s.pairMove};},prefix)}));
 await p.mouse.move(...points[0],{steps:5});assert.deepEqual(await p.evaluate(prefix=>document.getElementById(prefix+'canvas').surfaceGesture.pending?.move,prefix),expected,'returning to first square must not replace the locked move');
 await p.mouse.up();await p.waitForFunction(()=>!SpecialPuzzleApp.locked&&!CompoundPuzzleApp.locked);const snap=await p.evaluate(()=>RouteLibrary.current().snapshot);assert.equal(snap.cursor,1);assert.deepEqual(snap.records[0],expected);
 await p.locator('#'+prefix+'prev').click();await p.waitForFunction(()=>!SpecialPuzzleApp.locked&&!CompoundPuzzleApp.locked);assert.equal((await p.evaluate(()=>RouteLibrary.current().snapshot)).cursor,0);
 report.push({type:fixture.type,order:fixture.order,reverse,expected,pass:true});
 }await p.close();
 }
 assert.deepEqual(errors,[]);fs.writeFileSync('dist/native-two-tiles-report.json',JSON.stringify({time:new Date().toISOString(),results:report,errors},null,2));console.log('PASS '+report.length+' real pointer operations: '+[...new Set(report.map(r=>r.type))].join(', ')+'; high orders, tips, inner layers, reverse, one-cell refusal, second-cell locking, undo.');
 }finally{await browser?.close();server.closeAllConnections();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
