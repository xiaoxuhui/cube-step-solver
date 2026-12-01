const assert=require('node:assert/strict'),{transform,inverse,rotateView}=require('./dist/manual-motion');
const bases=[[1,0,0],[0,1,0],[0,0,1]],views=[{x:0,y:0,z:0,roll:0},{x:-25,y:-35,z:0,roll:0},{x:-25,y:-35,z:90,roll:90},{x:90,y:35,z:12,roll:25},{x:-90,y:120,z:60,roll:-45},{x:175,y:200,z:-30,roll:140}];
function screenTurn([x,y,z],axis,d){const a=d*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return axis==='X'?[x,y*c-z*s,y*s+z*c]:axis==='Y'?[x*c+z*s,y,-x*s+z*c]:[x*c-y*s,x*s+y*c,z];}
function close(a,b){a.forEach((v,i)=>assert(Math.abs(v-b[i])<2e-8,`${a} != ${b}`));}
for(const view of views)for(const axis of ['X','Y','Z'])for(const d of [-90,-10,10,90]){const next=rotateView(view,axis,d);for(const e of bases)close(transform(e,next),screenTurn(transform(e,view),axis,d));const back=rotateView(next,axis,-d);for(const e of bases)close(transform(e,back),transform(e,view));close(inverse(transform([2,-4,3],next),next),[2,-4,3]);}
console.log('PASS: camera buttons rotate about screen axes, including existing Z angles, tilted views and both poles; clockwise/counterclockwise and inverse picking agree.');
