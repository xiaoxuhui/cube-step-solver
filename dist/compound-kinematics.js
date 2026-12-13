(function(root){
'use strict';
const C=typeof module==='object'?require('./compound-model.js'):root.CompoundCube,Base=C.CompoundModel,axes=C.axes,key=p=>p.join(','),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),identity=()=>[[1,0,0],[0,1,0],[0,0,1]];
// Unit cubes share only boundary contact. Between exact quarter-turn poses,
// separating-axis inequalities are sinusoids on each quadrant. Check every
// interval between their analytic roots, including the complete swept path.
function sweptSquare(v,t,end,half=.5){
 const lo=Math.min(0,end),hi=Math.max(0,end),cuts=[lo,hi];for(let k=-4;k<=4;k++){const a=k*Math.PI/2;if(a>lo+1e-9&&a<hi-1e-9)cuts.push(a);}cuts.sort((a,b)=>a-b);
 for(let i=0;i<cuts.length-1;i++){const l=cuts[i],h=cuts[i+1],mid=(l+h)/2,sc=Math.sign(Math.cos(mid)),ss=Math.sign(Math.sin(mid)),expr=[[v[0],-v[1],t[0]],[v[1],v[0],t[1]],[t[0],t[1],v[0]],[t[1],-t[0],v[1]]],ineq=expr.flatMap(e=>[1,-1].map(sign=>[sign*e[0]-half*sc,sign*e[1]-half*ss,sign*e[2]-half])),points=[l,h];
 for(const [a,b,c]of ineq){const r=Math.hypot(a,b);if(r<1e-12||Math.abs(c)>r+1e-10)continue;const phase=Math.atan2(b,a),offset=Math.acos(Math.max(-1,Math.min(1,-c/r)));for(const base of [phase-offset,phase+offset])for(let k=-3;k<=3;k++){const q=base+k*2*Math.PI;if(q>l+1e-10&&q<h-1e-10)points.push(q);}}
 points.sort((a,b)=>a-b);for(let j=0;j<points.length-1;j++){const q=(points[j]+points[j+1])/2;if(ineq.every(([a,b,c])=>a*Math.cos(q)+b*Math.sin(q)+c< -1e-8))return true;}}
 return false;
}
function frames(state,model){return state.frames||model.bodies.map(b=>({center:[...b.center],basis:identity()}));}
function attach(state,value){Object.defineProperty(state,'frames',{value,writable:true,configurable:true});return state;}
class LinkedModel extends Base{
 constructor(config){super(config);this.planCache=new WeakMap();}
 initial(){return attach(super.initial(),this.bodies.map(b=>({center:[...b.center],basis:identity()})));}
 frame(state,body){return frames(state,this)[body];}
 selected(p,m,state){if(!this.slots[p.id]?.owners.includes(m.body))return false;const f=this.frame(state||this.initial(),m.body),a=axes.indexOf(m.axis);return Math.abs(dot(sub(p.p,f.center),f.basis[a])-(m.layer-(this.config.order-1)/2))<1e-7;}
 normalize(m){const out=super.normalize(m);out.turns=m.turns;return out;}
 inverse(m){m=this.normalize(m);return {...m,turns:-m.turns};}
 token(m){return this.bodies[m.body].name+':'+m.axis+'['+(m.layer+1)+']'+(Math.abs(m.turns)===2?'2'+(m.turns<0?"'":''):m.turns<0?"'":'');}
 check(m,state){m=this.normalize(m);if(state)this.plan(state,m);return m;}
 legal(m,state){try{this.plan(state||this.initial(),m);return true;}catch{return false;}}
 plan(state,input){
 const m=this.normalize(input),cache=this.planCache.get(state)||new Map(),cacheKey=JSON.stringify(m);if(cache.has(cacheKey)){const old=cache.get(cacheKey);if(old instanceof Error)throw old;return old;}this.planCache.set(state,cache);
 try{const f=this.frame(state,m.body),localAxis=axes.indexOf(m.axis),world=f.basis[localAxis],a=world.findIndex(v=>v),sign=world[a],ids=new Set(state.filter(p=>this.selected(p,m,state)).map(p=>p.id)),carried=new Set();if(!ids.size)throw Error('这层没有可转动的小块。');
 let changed=true;while(changed){changed=false;for(const p of state){if(!ids.has(p.id))continue;for(const body of this.slots[p.id].owners){if(body===m.body||carried.has(body))continue;carried.add(body);for(const q of state)if(this.slots[q.id].owners.includes(body))ids.add(q.id);changed=true;}}}
 if(state.some(p=>ids.has(p.id)&&this.slots[p.id].owners.includes(m.body)&&!this.selected(p,m,state)))throw Error('此转法会同时拉动当前魔方的不同层，不能沿同一轴完成。');
 const center=[...f.center],turns=m.turns*sign,plan={move:m,ids,carried,axis:a,center,turns};
 this.checkSweep(state,plan);cache.set(cacheKey,plan);return plan;
 }catch(error){cache.set(cacheKey,error);throw error;}
 }
 checkSweep(state,plan){
 const a=plan.axis,b=(a+1)%3,c=(a+2)%3,theta=-plan.turns*Math.PI/2,planes=new Map(),lo=Math.min(0,theta),hi=Math.max(0,theta);
 for(const p of state)if(!plan.ids.has(p.id)){const k=p.p[a];let plane=planes.get(k);if(!plane){plane={list:[],grid:new Map()};planes.set(k,plane);}plane.list.push(p);plane.grid.set(p.p[b]+','+p.p[c],p);}
 for(const p of state){if(!plan.ids.has(p.id))continue;const plane=planes.get(p.p[a]);if(!plane)continue;const v=[p.p[b]-plan.center[b],p.p[c]-plan.center[c]],angles=[lo,hi];for(const base of [Math.atan2(-v[1],v[0]),Math.atan2(v[0],v[1])])for(let k=-3;k<=3;k++){const q=base+k*Math.PI;if(q>lo&&q<hi)angles.push(q);}const samples=angles.map(q=>[v[0]*Math.cos(q)-v[1]*Math.sin(q)+plan.center[b],v[0]*Math.sin(q)+v[1]*Math.cos(q)+plan.center[c]]),min=[0,1].map(i=>Math.ceil(Math.min(...samples.map(p=>p[i]))-1.208)),max=[0,1].map(i=>Math.floor(Math.max(...samples.map(p=>p[i]))+1.208)),area=(max[0]-min[0]+1)*(max[1]-min[1]+1),candidates=[];
 if(area<plane.list.length){for(let x=min[0];x<=max[0];x++)for(let y=min[1];y<=max[1];y++){const other=plane.grid.get(x+','+y);if(other)candidates.push(other);}}else for(const other of plane.list)if(other.p[b]>=min[0]&&other.p[b]<=max[0]&&other.p[c]>=min[1]&&other.p[c]<=max[1])candidates.push(other);
 for(const other of candidates){const t=[plan.center[b]-other.p[b],plan.center[c]-other.p[c]];if(Math.abs(Math.hypot(...v)-Math.hypot(...t))>Math.SQRT2+1e-7)continue;if(sweptSquare(v,t,theta))throw Error('这个方向的转动途中会与另一部分相撞；可反向转动或先调整相邻层。');}}
 }
 apply(state,input){const plan=this.plan(state,input),{axis:a,center,turns}=plan,rotate=p=>C.rotateAngle(sub(p,center),a,turns*Math.PI/2).map((v,i)=>(Math.round(v+center[i])||0)),rotateN=n=>C.rotateAngle(n,a,turns*Math.PI/2).map(v=>(Math.round(v)||0)),out=state.map(p=>plan.ids.has(p.id)?{...p,p:rotate(p.p),stickers:p.stickers.map(s=>({...s,n:rotateN(s.n)}))}:p),next=frames(state,this).map((f,i)=>plan.carried.has(i)?{center:C.rotateAngle(sub(f.center,center),a,turns*Math.PI/2).map((v,j)=>(Math.round((v+center[j])*2)/2||0)),basis:f.basis.map(rotateN)}:f);return attach(out,next);}
 moves(state=this.initial()){const out=[];for(let body=0;body<this.config.count;body++)for(const axis of axes)for(let layer=0;layer<this.config.order;layer++)for(const turns of [1,-1,2,-2]){const m={body,axis,layer,turns};if(this.legal(m,state))out.push(m);}return out;}
 scramble(length,random=Math.random){const moves=[],n=this.config.order;let state=this.initial();for(let i=0;i<length;i++){let chosen=null;for(let trial=0;trial<120;trial++){const m={body:Math.min(this.config.count-1,Math.floor(random()*this.config.count)),axis:axes[Math.min(2,Math.floor(random()*3))],layer:Math.min(n-1,Math.floor(random()*n)),turns:[1,-1,2][Math.min(2,Math.floor(random()*3))]},last=moves.at(-1);if(last&&m.body===last.body&&m.axis===last.axis&&m.layer===last.layer)continue;if(this.legal(m,state)){chosen=m;break;}}if(!chosen){const options=this.moves(state);const last=moves.at(-1),different=options.filter(m=>!last||m.body!==last.body||m.axis!==last.axis||m.layer!==last.layer),pool=different.length?different:options;chosen=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];}if(!chosen)break;state=this.apply(state,chosen);moves.push(chosen);}return moves;}
 polygons(state,animation){
 const occupied=new Map(state.map(p=>[key(p.p),p])),out=[],plan=animation?this.plan(state,animation.move):null,angle=(animation?.progress||0)*(plan?.turns||0)*Math.PI/2,turnPoint=p=>C.rotateAngle(sub(p,plan.center),plan.axis,angle).map((v,i)=>v+plan.center[i]),normals=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 for(const p of state){const moving=plan?.ids.has(p.id),joint=this.slots[p.id].owners.length>1;for(const n of normals){const neighbor=occupied.get(key(p.p.map((v,i)=>v+n[i])));if(neighbor&&(!plan||plan.ids.has(neighbor.id)===!!moving))continue;const a=n.findIndex(v=>v),b=(a+1)%3,c=(a+2)%3,center=p.p.map((v,i)=>v+n[i]*.49),points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{const q=[...center];q[b]+=u*.477;q[c]+=v*.477;return moving?turnPoint(q):q;}),s=p.stickers.find(s=>key(s.n)===key(n));out.push({points,normal:moving?C.rotateAngle(n,plan.axis,angle):n,color:s?.color||'#263044',joint,id:p.id,piece:p});}}return out;
 }
}
const originalValidate=C.validateSave;
C.validateSave=function(input){const v=typeof input==='string'?JSON.parse(input):C.clone(input),base=v?.base,records=v?.records,cursor=v?.cursor;if(!Array.isArray(base)||!Array.isArray(records)||base.length+records.length>10000||!Number.isInteger(cursor)||cursor<0||cursor>records.length)throw Error('多联体移动记录无效。');const out=originalValidate({...v,base:[],records:[],cursor:0}),model=new LinkedModel(out.config);out.base=base.map(m=>model.normalize(m));out.records=records.map(m=>model.normalize(m));out.cursor=cursor;model.replay([...out.base,...out.records]);return out;};
C.StaticCompoundModel=Base;C.CompoundModel=LinkedModel;C.sweptSquare=sweptSquare;
if(typeof module==='object')module.exports=C;
})(typeof window==='undefined'?globalThis:window);

