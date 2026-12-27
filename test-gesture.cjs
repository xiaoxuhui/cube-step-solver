const assert=require('node:assert/strict');
const {hit,gesture,transform,inverse}=require('./dist/manual-motion');
const layouts=[{w:500,h:335,huge:false},{w:420,h:330,huge:true}];
const cameras=[{x:0,y:0,z:0,scale:1},{x:0,y:180,z:0,scale:1},{x:0,y:90,z:0,scale:1},{x:0,y:-90,z:0,scale:1},{x:-90,y:0,z:0,scale:1},{x:90,y:0,z:0,scale:1},{x:-25,y:-35,z:45,scale:1.2},{x:-25,y:-35,z:0,roll:90,scale:1},{x:90,y:20,z:15,roll:-90,scale:1}];
function project(p,dims,v,l){const s=(l.huge?Math.min(l.w*.29,115):90*v.scale)/Math.max(...dims),q=transform(p.map((x,i)=>x*s*(i===1?-1:1)),v),P=l.huge?700:900,f=P/(P-q[2]),canvas=l.huge||Math.max(...dims)>12,cy=l.h*(l.huge?.5:Math.max(...dims)>12?.48:.49);return [l.w/2+q[0]*f,canvas?cy+q[1]*f:l.h/2+(q[1]+cy-l.h/2)*f];}
for(const layout of layouts)for(const dims of [[3,3,3],[7,7,7],[13,13,13],[201,201,201],[4,5,6],[4503599627370495,4503599627370495,4503599627370495]])for(const v of cameras){
 const [x,y]=[layout.w/2,layout.h*.49],start=hit(x,y,dims,v,layout);assert(start,'center must hit for every camera');
 for(const [dx,dy]of [[0,45],[0,-45],[45,0],[-45,0]]){const m=gesture(start,x+dx,y+dy,dims,v,layout);
   // Vertical on the front plane at a 45 degree roll is exactly diagonal.
   if(v.z===45&&dx===0&&start.axis===2){
     assert.equal(m,null,'equally plausible axes must not choose a layer');
     for(const shift of [-1,1])assert(gesture(start,x+shift,y+dy,dims,v,layout));
     continue;
   }
   assert(m);assert(m.layer>=0&&m.layer<dims['XYZ'.indexOf(m.axis)]);const axis='XYZ'.indexOf(m.axis),p=start.point,[px,py,pz]=p,t=m.turns,epsilon=.0001;
   if((dims[(axis+1)%3]-dims[(axis+2)%3])%2!==0){
     assert.equal(t,2,'an odd difference permits only a half turn');
     assert.deepEqual(gesture(start,x-dx,y-dy,dims,v,layout),m,'reversing a half turn has the same result');
     continue;
   }
   assert.equal(Math.abs(t),1);
   // Core positive turns are negative right-hand rotations in model coordinates.
   const velocity=axis===0?[0,t*pz,-t*py]:axis===1?[-t*pz,0,t*px]:[t*py,-t*px,0],q=project(p.map((n,i)=>n+velocity[i]*epsilon),dims,v,layout),origin=project(p,dims,v,layout);assert((q[0]-origin[0])*dx+(q[1]-origin[1])*dy>0,'physical turn must follow stroke order');
 }
}
const dims=[3,3,3],v=cameras[0],l=layouts[0];for(const layer of [0,1,2]){const [x,y]=project([2*layer-2,0,3],dims,v,l),s=hit(x,y,dims,v,l),down=gesture(s,x,y+40,dims,v,l),up=gesture(s,x,y-40,dims,v,l);assert.equal(down.axis,'X');assert.equal(down.layer,layer);assert.equal(down.turns,-up.turns);}
assert.equal(hit(0,0,[3,3,3],v,l),null);const p=[8,-4,3],rot={x:45,y:173,z:21};inverse(transform(p,rot),rot).forEach((x,i)=>assert(Math.abs(x-p[i])<1e-9));
console.log('PASS: face picking and ordered strokes follow physical rotation across six faces, tilted cameras, all renderers and maximum dimensions.');
