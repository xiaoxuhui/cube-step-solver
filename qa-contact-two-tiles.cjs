const assert=require('node:assert/strict'),fs=require('node:fs'),{fixtures}=require('./contact-fixtures.cjs'),{chromium}=require('C:/Users/25133/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{process.env.CUBE_PORT='4377';const server=require('./server.cjs');await new Promise(r=>server.once('listening',r));let browser;const report=[],errors=[];try{
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server']});
 for(const type of ['megaminx','pyraminx']){
  const p=await browser.newPage({viewport:{width:1360,height:1100},reducedMotion:'reduce'});p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:4377');await p.locator('[data-puzzle-type='+type+']').click();await p.locator('#poly-animation').uncheck();
  for(const roll of [0,37,-83]){
   await p.evaluate(({type,roll})=>{const m=SpecialPuzzleApp.model,ps=m.polygons(m.replay([])),a=ps[type==='megaminx'?1:2],b=ps[type==='megaminx'?12:11],n=a.normal.map((v,i)=>v+b.normal[i]),data=JSON.parse(RouteView.storage.getItem('cube-types-v1'));data.puzzles[type].view={x:Math.atan2(n[1],Math.hypot(n[0],n[2]))*180/Math.PI,y:-Math.atan2(n[0],n[2])*180/Math.PI,roll,scale:1};RouteView.storage.setItem('cube-types-v1',JSON.stringify(data));},{type,roll});await p.reload();await p.locator('#poly-draw-turn').click();
   for(const f of fixtures.filter(f=>f.type===type))for(const reverse of [false,true]){
    const canvas=p.locator('#poly-canvas');await canvas.scrollIntoViewIfNeeded();
    const plan=await p.evaluate(({f,reverse})=>{
     const m=SpecialPuzzleApp.model,state=m.replay([]),ps=m.polygons(state),a=ps[f.a],b=ps[f.b],edge=a.poly.filter(p=>b.poly.some(q=>Math.hypot(...p.map((v,i)=>v-q[i]))<1e-6)),point=(face,t,depth)=>[0,1,2].map(i=>(edge[0][i]*(1-t)+edge[1][i]*t)*(1-depth)+face.poly.reduce((s,p)=>s+p[i],0)/face.poly.length*depth),world=[point(a,f.ta,.2),point(b,f.tb,.1)],g=document.getElementById('poly-canvas').surfaceGesture,fr=g.frame;
     const old=NativePair.nativeTurn(NativePair.tile(a,''),NativePair.tile(b,''),m.moves.map((s,index)=>({index,axis:s.axis,angle:s.angle,size:0,contains:t=>s.select(t.slot)})));
     if(reverse)world.reverse();const points=world.map(v=>fr.project(v).slice(0,2)),keys=reverse?[String(f.b),String(f.a)]:[String(f.a),String(f.b)];
     for(let i=0;i<2;i++){const hit=SurfaceGestures.pick(fr,...points[i],0);if(String(hit?.face.slot)!==keys[i])throw Error('Fixture contact is hidden or outside its actual sticker');}
     return {world,points,keys,old};
    },{f,reverse});assert.equal(plan.old,null,'must cover a face-normal rejection');
    const box=await canvas.boundingBox(),points=plan.points.map(q=>[q[0]+box.x,q[1]+box.y]),expected={...f.expected,turns:f.expected.turns*(reverse?-1:1)};
    await p.mouse.move(...points[0]);await p.mouse.down();await p.mouse.move(...points[1]);
    const actual=await p.evaluate(()=>{const g=document.getElementById('poly-canvas').surfaceGesture;return {first:g.stroke?.first,second:g.stroke?.second,move:g.pending?.move,error:g.pending?.error};});assert.equal(actual.first?.key,plan.keys[0]);assert.equal(actual.second?.key,plan.keys[1]);assert.deepEqual(actual.move,expected,JSON.stringify({f,roll,reverse,status:await p.locator('#poly-draw-status').innerText()}));assert(!actual.error);
    for(const [i,tile]of [actual.first,actual.second].entries())assert(Math.hypot(...tile.contact.map((v,j)=>v-plan.world[i][j]))<1e-6,'use the real contact instead of its tile centre');
    await p.mouse.move(...points[0]);assert.deepEqual(await p.evaluate(()=>document.getElementById('poly-canvas').surfaceGesture.pending?.move),expected,'moving after second contact must stay locked');await p.mouse.up();await p.waitForFunction(()=>!SpecialPuzzleApp.locked);const snap=await p.evaluate(()=>SpecialPuzzleApp.snapshot());assert.equal(snap.cursor,1);assert.deepEqual(snap.records[0],expected);await p.locator('#poly-prev').click();await p.waitForFunction(()=>!SpecialPuzzleApp.locked);assert(await p.evaluate(()=>SpecialPuzzleApp.isSolved()));report.push({type,roll,reverse,first:plan.keys[0],second:plan.keys[1],contacts:plan.world,expected,actual:actual.move,previousResult:null,pass:true});
   }
  }await p.close();
 }
 assert.deepEqual(errors,[]);fs.writeFileSync('dist/contact-two-tiles-report.json',JSON.stringify({time:new Date().toISOString(),results:report,errors},null,2));console.log('PASS '+report.length+' real cross-face contact gestures: same cell pairs select different native axes by contact direction; reverse, three camera rolls, contact coordinates, locking and undo; all rejected by the former face-normal method.');
 }finally{await browser?.close();server.closeAllConnections();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
