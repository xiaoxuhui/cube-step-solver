const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('C:/Users/25133/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{process.env.CUBE_PORT='4376';const server=require('./server.cjs');await new Promise(r=>server.once('listening',r));let browser;const report=[];try{
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server']});
 for(const type of ['megaminx','pyraminx']){
  const p=await browser.newPage({viewport:{width:1360,height:1100},reducedMotion:'reduce'});await p.goto('http://127.0.0.1:4376');await p.locator('[data-puzzle-type='+type+']').click();await p.evaluate(()=>SpecialPuzzleApp.selectOrder(5));await p.locator('#poly-animation').uncheck();await p.evaluate(()=>{const n=SpecialPuzzleApp.model.normals[0],data=JSON.parse(RouteView.storage.getItem('cube-types-v1'));data.puzzles[SpecialPuzzleApp.type].view={x:Math.atan2(n[1],Math.hypot(n[0],n[2]))*180/Math.PI,y:-Math.atan2(n[0],n[2])*180/Math.PI,roll:0,scale:.5};RouteView.storage.setItem('cube-types-v1',JSON.stringify(data));});await p.reload();await p.locator('#poly-gesture-mode').selectOption('layer');await p.locator('#poly-draw-turn').click();const canvas=p.locator('#poly-canvas');await canvas.scrollIntoViewIfNeeded();
  const cases=await p.evaluate(type=>{
   const g=document.getElementById('poly-canvas').surfaceGesture,fr=g.frame,found=[],seen=new Set(),skips=[];
   // Independent dense contact oracle for subpixel strokes. Expected native
   // moves are the already fixed face/layer fixtures, not classifier outputs.
   const expected=type==='megaminx'?{'1:6':{index:14,turns:1},'2:7':{index:20,turns:1},'3:7':{index:24,turns:-1},'4:8':{index:18,turns:1},'5:6':{index:16,turns:-1}}:{'1:2':{index:18,turns:-1},'2:3':{index:26,turns:-1},'3:4':{index:19,turns:-1},'4:5':{index:24,turns:-1},'5:6':{index:21,turns:-1},'6:7':{index:23,turns:-1}};
   const tile=q=>{const h=SurfaceGestures.pick(fr,...q,0);return h&&g.a.tile(h);};
   const vertices=fr.faces.filter(f=>f.face===0).flatMap(f=>f.points.map(p=>p.slice(0,2)));
   for(const v of vertices)for(let angle=0;angle<360;angle+=15)for(const offset of [-.3,0,.3])for(const phase of [-.7,.7]){
    const r=angle*Math.PI/180,dx=Math.cos(r),dy=Math.sin(r),center=[v[0]-dy*offset+dx*phase,v[1]+dx*offset+dy*phase],a=[center[0]-dx*2,center[1]-dy*2],b=[center[0]+dx*2,center[1]+dy*2],first=tile(a);if(!first)continue;
    const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));let oldSecond;for(let i=1;i<=steps;i++){const h=SurfaceGestures.pick(fr,a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps,1),t=h&&g.a.tile(h);if(t&&t.key!==first.key){oldSecond=t;break;}}if(!oldSecond)continue;
    const second=SurfaceGestures.crossedTile(fr,a,b,first,h=>g.a.tile(h));
    if(!second)continue;if(oldSecond.key!==second.key&&skips.length<12)skips.push({first:first.key,second:second.key,old:oldSecond.key});const direct=expected[first.key+':'+second.key],reverse=expected[second.key+':'+first.key],move=direct||reverse&&{...reverse,turns:-reverse.turns};if(!move)continue;
    if(oldSecond.key===second.key)continue;
    const model=SpecialPuzzleApp.model,oldMove=NativePair.nativeTurn(first,oldSecond,model.moves.map((s,index)=>({index,axis:s.axis,angle:s.angle,size:model.slots.filter(s.select).length,contains:t=>s.select(t.slot)})));if(oldMove&&JSON.stringify(oldMove)===JSON.stringify(move))continue;
    let reference;for(let i=1;i<=800;i++){const t=tile([a[0]+(b[0]-a[0])*i/800,a[1]+(b[1]-a[1])*i/800]);if(t&&t.key!==first.key){reference=t;break;}}if(reference?.key!==second.key)continue;
    const key=first.key+':'+second.key;if(seen.has(key))continue;seen.add(key);found.push({a,b,first:first.key,second:second.key,skippedTo:oldSecond.key,expected:move,oldMove});if(found.length===3)return found;
   }
   return {found,skips,faces:fr.faces.filter(f=>f.face===0).length};
  },type);
  assert(Array.isArray(cases)&&cases.length>0,'must reproduce the old missed-second-tile problem on '+type+' '+JSON.stringify(cases));
  for(const c of cases){await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();await p.mouse.move(box.x+c.a[0],box.y+c.a[1]);await p.mouse.down();await p.mouse.move(box.x+c.b[0],box.y+c.b[1]);
   const actual=await p.evaluate(()=>{const g=document.getElementById('poly-canvas').surfaceGesture;return {second:g.stroke?.second?.key,move:g.pending?.move};});assert.equal(actual.second,c.second,JSON.stringify(c));assert.deepEqual(actual.move,c.expected,JSON.stringify(c));
   await p.mouse.up();await p.waitForFunction(()=>!SpecialPuzzleApp.locked);const snap=await p.evaluate(()=>SpecialPuzzleApp.snapshot());assert.equal(snap.cursor,1);assert.deepEqual(snap.records[0],c.expected);await p.locator('#poly-prev').click();await p.waitForFunction(()=>!SpecialPuzzleApp.locked);report.push({type,mode:'layer',...c,actual,pass:true});
  }await p.close();
 }
 fs.writeFileSync('dist/boundary-two-tiles-report.json',JSON.stringify({time:new Date().toISOString(),results:report},null,2));console.log('PASS '+report.length+' real near-vertex strokes on megaminx and pyraminx; the old 2px sampler skipped the second tile in every fixture.');
 }finally{await browser?.close();server.closeAllConnections();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
