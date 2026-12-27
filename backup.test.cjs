const test=require('node:test'),assert=require('node:assert/strict');
const {validate}=require('./dist/backup.js'),{CuboidModel}=require('./dist/cuboid.js'),{HugeCubeModel}=require('./dist/huge-model.js');
const values={'cube-step-v1':JSON.stringify({dimensions:[2,2,2],centers:['w','r','g','y','o','b'],stickers:new CuboidModel([2,2,2]).cells.map(c=>({U:'w',R:'r',F:'g',D:'y',L:'o',B:'b'})[c.face]),history:null}),'cube-huge-v1':null,'cube-huge-active':null};
test('normal save is accepted without changing its stored bytes',()=>assert.deepEqual(validate(JSON.stringify({format:'cube-step-backup',version:1,values}),CuboidModel,HugeCubeModel),values));
test('rejects malformed or incomplete imports',()=>{for(const payload of ['{}',JSON.stringify({format:'cube-step-backup',version:1,values:{...values,'cube-step-v1':'broken'}}),JSON.stringify({format:'cube-step-backup',version:1,values:{...values,'cube-huge-active':'1'}})])assert.throws(()=>validate(payload,CuboidModel,HugeCubeModel));});
test('accepts a valid large save and rejects invalid large positions',()=>{const state=new HugeCubeModel([201,201,201]).snapshot(),large={...values,'cube-huge-v1':JSON.stringify({state,face:'F',row:0,col:0}),'cube-huge-active':'1'};assert.deepEqual(validate(JSON.stringify({format:'cube-step-backup',version:1,values:large}),CuboidModel,HugeCubeModel),large);const invalid={...large,'cube-huge-v1':JSON.stringify({state,face:'F',row:-1,col:0})};assert.throws(()=>validate(JSON.stringify({format:'cube-step-backup',version:1,values:invalid}),CuboidModel,HugeCubeModel));});
test('export names contain local date/time and stay distinct for 1000 exports in one millisecond',()=>{const {makeFilename}=require('./dist/backup.js'),now=new Date(2026,0,9,3,4,5,6),names=Array.from({length:1000},()=>makeFilename(now));assert.equal(new Set(names).size,1000);for(const name of names){assert.match(name,/^魔方存档-20260109-030405-006-[a-z0-9]{12}-[a-z0-9]+\.json$/);assert(!/[\\/:*?"<>|]/.test(name));}});

test('v1 imports preserve later puzzle banks and activate the imported normal cube',()=>{
  const {writeValues}=require('./dist/backup.js');
  const data=new Map([['cube-types-v1','mirror-progress'],['cube-puzzle-type','mirror'],['cube-route-library-v1','local-routes'],['cube-compound-v1','compound-progress']]);
  const storage={setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
  writeValues(storage,validate(JSON.stringify({format:'cube-step-backup',version:1,values}),CuboidModel,HugeCubeModel));
  assert.equal(data.get('cube-step-v1'),values['cube-step-v1']);
  assert.equal(data.get('cube-puzzle-type'),'normal');
  assert.equal(data.get('cube-types-v1'),'mirror-progress');
  assert.equal(data.get('cube-route-library-v1'),'local-routes');
  assert.equal(data.get('cube-compound-v1'),'compound-progress');
  const v2={...values,'cube-types-v1':null,'cube-puzzle-type':'normal'};
  writeValues(storage,validate(JSON.stringify({format:'cube-step-backup',version:2,values:v2}),CuboidModel,HugeCubeModel));
  assert.equal(data.has('cube-types-v1'),false);
  assert.equal(data.get('cube-route-library-v1'),'local-routes');
  assert.equal(data.get('cube-compound-v1'),'compound-progress');
});
