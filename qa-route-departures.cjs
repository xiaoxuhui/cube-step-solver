const assert=require('node:assert/strict');
const {CuboidModel}=require('./dist/cuboid.js'),{HugeCubeModel}=require('./dist/huge-model.js');
const {launch}=require('./browser-support.cjs');
(async()=>{
 process.env.CUBE_PORT='4342';const server=require('./server.cjs');await new Promise(r=>server.once('listening',r));let browser;
 try{
  browser=await launch({headless:true,args:['--no-proxy-server']});const page=await browser.newPage({viewport:{width:1360,height:1100},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());await page.goto('http://127.0.0.1:4342');await page.locator('#route-auto-save').check();
  const count=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(RouteLibrary.key)||'{"entries":[]}').entries.length);
  async function seed(kind='normal',cursor=2,match=false){
   const m=new CuboidModel(),moves=match?[{axis:'X',layer:1,turns:-1},m.normalize('D')]:['R','U'].map(x=>m.normalize(x));let pattern=m.solved;for(const move of moves.slice(0,cursor))pattern=m.apply(pattern,move);
   const normal={dimensions:[3,3,3],centers:['w','r','g','y','o','b'],stickers:[...pattern].map(c=>['w','r','g','y','o','b']['URFDLB'.indexOf(c)]),history:moves.slice(0,cursor),manualJournal:{records:moves.map(x=>[x]),cursor},animationEnabled:false,parallelEnabled:false,speed:120};
   const data={'cube-step-v1':JSON.stringify(normal),'cube-huge-v1':null,'cube-huge-active':null,'cube-types-v1':null,'cube-puzzle-type':'normal'};
   if(kind==='huge'){const h=new HugeCubeModel([201,201,201]),turns=[{axis:'X',layer:0,turns:1},{axis:'Y',layer:0,turns:-1}];for(const t of turns.slice(0,cursor))h.apply([t]);data['cube-huge-v1']=JSON.stringify({state:h.snapshot(),centers:normal.centers,manualJournal:{records:turns.map(t=>[t]),cursor},prefs:{speed:120,animation:false,parallel:false}});data['cube-huge-active']='1';}
   else if(kind!=='normal'){data['cube-types-v1']=JSON.stringify({version:1,puzzles:{[kind]:{base:[],records:[{index:0,turns:1},{index:2,turns:1}],cursor,mode:'manual',prefs:{speed:120,animation:false},view:{x:22,y:-32,roll:0,scale:1}}}});data['cube-puzzle-type']=kind;}
   await page.evaluate(values=>{for(const [k,v]of Object.entries(values))v===null?localStorage.removeItem(k):localStorage.setItem(k,v);localStorage.removeItem('cube-route-library-v1');},data);await page.reload();await page.waitForFunction(()=>window.SpecialPuzzleApp);return page.evaluate(()=>JSON.parse(JSON.stringify(RouteLibrary.current())));
  }
  async function preserved(old){const ok=await page.evaluate(old=>JSON.parse(localStorage.getItem(RouteLibrary.key)||'{"entries":[]}').entries.some(e=>e.kind===old.kind&&RouteLibrary.signature(e.kind,e.snapshot)===RouteLibrary.signature(old.kind,old.snapshot)),old);assert(ok,'full pre-operation route must be archived');}
  async function stroke(){await page.locator('[data-camera="前"]').first().click();await page.locator('#draw-turn').click();await page.locator('#scene').scrollIntoViewIfNeeded();const r=await page.locator('#scene').boundingBox(),x=r.x+r.width/2,y=r.y+r.height*.49;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+45,{steps:6});await page.mouse.up();await page.waitForFunction(()=>!document.getElementById('draw-turn').disabled);}
  const actions=[
   ['append manual',async()=>stroke()],
   ['paint cell',async()=>{await page.locator('#palette button[aria-label^="红色"]').click();await page.locator('#net button[data-cell="0"]').click();}],
   ['apply face',async()=>{await page.locator('#manual-colors').evaluate(e=>e.open=true);await page.locator('#face-input').fill('K9');await page.locator('#apply-face').click();}],
   ['all black',async()=>page.locator('#all-black').click()],['random black',async()=>{await page.locator('#black-percent').fill('100');await page.locator('#random-black').click();}],
   ['clear',async()=>page.locator('#clear').click()],['mask',async()=>page.locator('#mask-empty').click()],
   ['normal size',async()=>{for(const a of ['x','y','z'])await page.locator('#size-'+a).fill('4');await page.locator('#apply-size').click();}],
   ['huge size',async()=>{for(const a of ['x','y','z'])await page.locator('#size-'+a).fill('201');await page.locator('#apply-size').click();}],
   ['shuffle',async()=>{await page.evaluate(()=>{let seed=1234;Math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);});await page.locator('#demo').click();}],
   ['ordinary solve',async()=>{await page.locator('#solve').click();await page.waitForFunction(()=>!document.getElementById('next').disabled);}],
   ['formula solve',async()=>{await page.locator('#formula-solve').click();await page.waitForFunction(()=>cubeFormulaPanel.result&&!cubeFormulaPanel.busy);}],
   ['switch type',async()=>page.locator('button[data-puzzle-type=mirror]').click()],
   ['target colors',async()=>{await page.locator('#centers').evaluate(e=>e.closest('details').open=true);await page.locator('#centers select').first().selectOption('r');}]
  ];
  for(const [name,action]of actions){const old=await seed();await action();
   if(['all black','random black','mask'].includes(name)){
     assert.equal(await count(),0,name+' must preserve the active route without creating an archive');
     assert.equal(old.snapshot.manualJournal.records.length,2);
     assert.deepEqual(await page.evaluate(()=>RouteLibrary.current().snapshot.manualJournal),old.snapshot.manualJournal);
   }else await preserved(old);
   console.log('PASS departure:',name);}
  await seed('normal',0,true);await stroke();assert.equal(await count(),0,'matching manual next stays on route');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cube-step-v1')).manualJournal.cursor),1);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cube-step-v1')).manualJournal.records.length),2);await page.locator('#prev').click();await page.locator('#next').click();await page.locator('#reset-run').click();await page.locator('[data-view-adjust=cw]').click();await page.locator('#run-speed-number').fill('50');await page.locator('#run-speed-number').press('Tab');assert.equal(await count(),0,'replay, reset, camera and speed stay on route');
  for(const kind of ['mirror','megaminx','pyraminx']){
   for(const id of ['poly-shuffle','poly-solve']){const old=await seed(kind);await page.locator('#'+id).click();
    await preserved(old);}
   const old=await seed(kind);await page.locator('[data-poly-move="4"]').click();await preserved(old);await seed(kind,0);await page.locator('[data-poly-move="0"]').click();assert.equal(await count(),0);assert.equal(await page.evaluate(()=>SpecialPuzzleApp.snapshot().records.length),2);
  }
  for(const id of ['all-black','huge-clear','huge-solve']){const old=await seed('huge');await page.locator('#'+id).click();
    if(id==='all-black'){
      assert.equal(await count(),0);
      assert.equal(old.snapshot.manualJournal.records.length,2);
     assert.deepEqual(await page.evaluate(()=>RouteLibrary.current().snapshot.manualJournal),old.snapshot.manualJournal);
    }else await preserved(old);}
  const before=await seed();await page.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='cube-route-library-v1')throw new DOMException('Quota exceeded','QuotaExceededError');return originalSet.call(this,k,v);};});await page.locator('#clear').click();assert.equal(await count(),0);assert.deepEqual(await page.evaluate(()=>RouteLibrary.current().snapshot.stickers),before.snapshot.stickers);assert.deepEqual(await page.evaluate(()=>RouteLibrary.current().snapshot.manualJournal),before.snapshot.manualJournal);await page.evaluate(()=>Storage.prototype.setItem=originalSet);
  const preImport=await seed(),input={format:'cube-step-backup',version:3,values:{'cube-step-v1':null,'cube-huge-v1':null,'cube-huge-active':null,'cube-types-v1':null,'cube-puzzle-type':'normal','cube-route-library-v1':JSON.stringify({version:1,entries:[]})}},loaded=page.waitForEvent('load');await page.locator('#backup-import').setInputFiles({name:'empty-v3.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(input))});await loaded;await preserved(preImport);
  assert.deepEqual(errors,[]);console.log('PASS: all route departures, forward matching, no archive for replay/view/settings, quota transaction and import merge.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
