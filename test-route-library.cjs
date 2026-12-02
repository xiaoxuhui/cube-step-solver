const test=require('node:test'),assert=require('node:assert/strict');
const routes=require('./dist/route-library.js'),backup=require('./dist/backup.js'),{CuboidModel}=require('./dist/cuboid.js'),{HugeCubeModel}=require('./dist/huge-model.js');
const m=new CuboidModel(),snapshot={dimensions:[3,3,3],centers:['w','r','g','y','o','b'],stickers:[...m.solved].map(c=>({U:'w',R:'r',F:'g',D:'y',L:'o',B:'b'})[c]),history:[],manualJournal:{records:[[{axis:'X',layer:0,turns:1},{axis:'X',layer:2,turns:-1}],[{axis:'Y',layer:0,turns:1}]],cursor:1}};
const normal={id:'normal-fixture',createdAt:'2026-12-02T01:00:00.000Z',kind:'normal',snapshot};
test('route format accepts normal parallel groups, exact huge states and all special types',()=>{
 const huge={id:'huge-fixture',createdAt:normal.createdAt,kind:'huge',snapshot:{state:new HugeCubeModel([4503599627370495,201,201]).snapshot(),centers:snapshot.centers,manualJournal:{records:[[{axis:'X',layer:4503599627370494,turns:1}]],cursor:0}}};
 const specials=['mirror','megaminx','pyraminx'].map(kind=>({id:kind,createdAt:normal.createdAt,kind,snapshot:{base:[{index:0,turns:1}],records:[{index:2,turns:-1}],cursor:0,mode:'manual'}}));
 const data={version:1,entries:[normal,huge,...specials]};assert.deepEqual(routes.validate(JSON.stringify(data)),data);
});
test('route parser rejects invalid cursors, mixed-axis parallel groups, oversized layers and duplicate ids',()=>{
 const copy=()=>JSON.parse(JSON.stringify(normal));
 for(const change of [e=>e.snapshot.manualJournal.cursor=3,e=>e.snapshot.manualJournal.records[0][1].axis='Y',e=>e.snapshot.manualJournal.records[0][0].layer=3,e=>e.snapshot.stickers.pop(),e=>e.kind='constructor']){const e=copy();change(e);assert.throws(()=>routes.validate(JSON.stringify({version:1,entries:[e]})));}
 assert.throws(()=>routes.validate(JSON.stringify({version:1,entries:[normal,normal]})));
});
test('v3 carries route library without rewriting it while v1/v2 remain valid',()=>{
 const base={'cube-step-v1':null,'cube-huge-v1':null,'cube-huge-active':null},types={...base,'cube-types-v1':null,'cube-puzzle-type':'normal'},all={...types,'cube-route-library-v1':JSON.stringify({version:1,entries:[normal]})};
 for(const [version,values] of [[1,base],[2,types],[3,all]])assert.deepEqual(backup.validate(JSON.stringify({format:'cube-step-backup',version,values}),CuboidModel,HugeCubeModel),values);
 assert.throws(()=>backup.validate(JSON.stringify({format:'cube-step-backup',version:3,values:{...all,'cube-route-library-v1':'{"version":1,"entries":[{}]}'}}),CuboidModel,HugeCubeModel));
});
test('route identity ignores camera and speed; import merging preserves both paths even with id collisions',()=>{
 const same=JSON.parse(JSON.stringify(normal));same.id='other-id';same.snapshot.view={x:70,y:90};same.snapshot.speed=120;
 assert.equal(routes.signature(normal.kind,normal.snapshot),routes.signature(same.kind,same.snapshot));
 assert.equal(routes.merge({version:1,entries:[normal]},{version:1,entries:[same]}).entries.length,1);
 const different=JSON.parse(JSON.stringify(normal));different.snapshot.manualJournal.cursor=0;
 const merged=routes.merge({version:1,entries:[normal]},{version:1,entries:[different]});assert.equal(merged.entries.length,2);assert.equal(new Set(merged.entries.map(e=>e.id)).size,2);routes.validate(JSON.stringify(merged));
});
test('export cleanup removes only the exact routes backed up, preserving new or changed routes',()=>{
 const newer=JSON.parse(JSON.stringify(normal));newer.id='new-during-save';
 const changed=JSON.parse(JSON.stringify(normal));changed.snapshot.manualJournal.cursor=0;
 const exported={version:1,entries:[normal]};assert.deepEqual(routes.removeExported({version:1,entries:[normal,newer]},exported).entries,[newer]);
 assert.deepEqual(routes.removeExported({version:1,entries:[changed,newer]},exported).entries,[changed,newer]);
});
test('two-layer and three-layer mirror paths stay distinct in merging and cleanup',()=>{
 const snapshot=order=>({order,base:[],records:[{index:1,turns:1}],cursor:1,mode:'manual'}),entry=order=>({id:'mirror-'+order,createdAt:normal.createdAt,kind:'mirror',snapshot:snapshot(order)}),two=entry(2),three=entry(3);routes.checkEntry(two);routes.checkEntry(three);assert.notEqual(routes.signature('mirror',two.snapshot),routes.signature('mirror',three.snapshot));assert.match(routes.describe(two),/2 × 2 × 2/);assert.equal(routes.merge({version:1,entries:[two]},{version:1,entries:[three]}).entries.length,2);assert.deepEqual(routes.removeExported({version:1,entries:[two,three]},{version:1,entries:[two]}).entries,[three]);
});
