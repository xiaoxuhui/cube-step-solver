(function(root){
'use strict';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mean=ps=>[0,1,2].map(i=>ps.reduce((s,p)=>s+p[i],0)/ps.length);
function tile(face,label,contact){const points=face?.world||face?.poly;if(!face?.movingSlot||!Array.isArray(points)||points.length<3)return null;return {key:String(face.slot),center:mean(points),normal:face.normal,slot:face.movingSlot,...(contact?{contact:[...contact]}:{}),label:label+' · 格 '+(face.slot+1)};}
const length=v=>Math.hypot(...v),mul=(v,s)=>v.map(x=>x*s),add=(a,b)=>a.map((v,i)=>v+b[i]),tangent=(v,n)=>sub(v,mul(n,dot(v,n)));
function vectorTurn(v,u,angle){const c=Math.cos(angle),s=Math.sin(angle);return add(add(mul(v,c),mul(cross(u,v),s)),mul(u,dot(u,v)*(1-c)));}
// Unfold the second touched face onto the first around their actual 3D hinge.
// This preserves the contact direction across a dihedral edge, independently
// of the camera, and does not replace either contact with a polygon centre.
function contactFrame(a,b){
 if(!a.contact||!b.contact)return null;
 const c=Math.max(-1,Math.min(1,dot(a.normal,b.normal)));
 if(c>1-1e-9)return {from:a.contact,to:b.contact,vector:v=>v};
 if(c< -1+1e-9)return null;
 const den=1-c*c,axis=mul(cross(a.normal,b.normal),1/Math.sqrt(den)),da=dot(a.normal,a.contact),db=dot(b.normal,b.contact),hinge=mul(add(mul(sub(a.normal,mul(b.normal,c)),da),mul(sub(b.normal,mul(a.normal,c)),db)),1/den),angle=-Math.acos(c),vector=v=>vectorTurn(v,axis,angle);
 return {from:a.contact,to:add(hinge,vector(sub(b.contact,hinge))),vector};
}
function contactTurn(a,b,layers){
 if(!a||!b||a.key===b.key)return null;
 const f=contactFrame(a,b);if(!f)return null;
 const d=sub(f.to,f.from),dl=length(d);if(dl<1e-10)return null;
 const possible=[];
 for(const layer of layers){
  if(!layer.contains(a)||!layer.contains(b))continue;
  const origin=layer.origin||[0,0,0],va=tangent(cross(layer.axis,sub(a.contact,origin)),a.normal),vb=f.vector(tangent(cross(layer.axis,sub(b.contact,origin)),b.normal)),v=add(va,vb),vl=length(v);
  if(length(va)<1e-10||vl<1e-10)continue;
  const alignment=dot(v,d)/vl/dl;if(Math.abs(alignment)<1e-8)continue;
  possible.push({...layer,alignment,distance:Math.hypot(length(cross(sub(a.contact,origin),layer.axis)),length(cross(sub(b.contact,origin),layer.axis)))});
 }
 if(!possible.length)return null;
 const closestAngle=Math.max(...possible.map(l=>Math.abs(l.alignment))),directions=possible.filter(l=>closestAngle-Math.abs(l.alignment)<1e-7),closestDistance=Math.min(...directions.map(l=>l.distance)),nearest=directions.filter(l=>l.distance-closestDistance<1e-8);
 nearest.sort((x,y)=>(y.preference||0)-(x.preference||0)||x.size-y.size||x.index-y.index);
 const best=nearest[0];
 // Distinct axes are ambiguous only if the real direction AND axis distance
 // both tie. Multiple widths on the same axis keep the narrow native layer.
 const tied=nearest.find(l=>Math.abs(dot(l.axis,best.axis))<.999);
 if(tied)return null;
 return {index:best.index,turns:Math.sign(best.alignment)*Math.sign(best.angle)};
}
// Intersect native layer membership first. The directed line between the two
// actual polygons then selects the closest native rotation axis in world space.
// No screen endpoint, pointer velocity or old path classifier is involved.
function nativeTurn(a,b,layers){
 if(!a||!b||a.key===b.key)return null;
 const v=dot(a.normal,b.normal)>.999?cross(a.normal,sub(b.center,a.center)):cross(a.normal,b.normal),length=Math.hypot(...v);
 if(length<1e-8)return null;
 const possible=layers.filter(l=>l.contains(a)&&l.contains(b)).map(l=>({...l,alignment:dot(v,l.axis)/length})).filter(l=>Math.abs(l.alignment)>=Math.SQRT1_2-1e-8);
 possible.sort((x,y)=>Math.abs(y.alignment)-Math.abs(x.alignment)||(y.preference||0)-(x.preference||0)||x.size-y.size||x.index-y.index);
 const best=possible[0];if(!best)return null;
 const tied=possible.find(l=>Math.abs(Math.abs(l.alignment)-Math.abs(best.alignment))<1e-7&&Math.abs(dot(l.axis,best.axis))<.999);
 if(tied)return null;
 return {index:best.index,turns:Math.sign(best.alignment)*Math.sign(best.angle)};
}
const catalogs=new WeakMap();
function catalog(model){
 if(catalogs.has(model))return catalogs.get(model);
 const result=model.moves.flatMap((spec,index)=>spec.pair?[]:[Object.freeze({index,name:spec.name,label:spec.label,axis:spec.axis,angle:spec.angle,kind:spec.kind||(spec.wide?'wide':spec.tip?'tip':'layer'),depth:spec.depth||1,span:spec.span||[spec.depth||1,spec.depth||1],inner:!!spec.inner,vertex:spec.vertex,face:spec.face,size:model.slots.filter(s=>spec.select(s.movingSlot||s)).length,contains:t=>spec.select(t.slot)})]);
 catalogs.set(model,Object.freeze(result));return catalogs.get(model);
}
function allowedLayers(model,options={}){
 const all=catalog(model),mode=options.mode||'auto';
 if(mode==='layer')return all.filter(l=>l.kind!=='wide');
 if(mode==='wide')return all.filter(l=>l.kind==='wide'&&(!Number.isInteger(options.depth)||l.depth===options.depth));
 if(mode==='selected')return all.filter(l=>l.index===options.index);
 return all;
}
function puzzleTurn(model,state,a,b,options={}){
 if(!a||!b)return null;
 let specs=model.moves.map((spec,index)=>({index,spec})).filter(({spec})=>!spec.pair);
 // A ring stroke selects U/D. A stroke across rings or the middle selects /.
 if(model.type==='square')specs=specs.filter(({index})=>a.slot.layer===b.slot.layer&&a.slot.layer<2?index===a.slot.layer:index===2);
 if(['megaminx','pyraminx'].includes(model.type)){const layers=allowedLayers(model,options);return a.contact&&b.contact?contactTurn(a,b,layers):nativeTurn(a,b,layers);}
 const layers=specs.map(({index,spec})=>({index,axis:model.axisFor?.(state,{index,turns:1})||spec.axis,angle:spec.angle,contains:t=>spec.select(t.slot),size:model.slots.filter(s=>spec.select(s.movingSlot||s)).length,preference:spec.ghostPhase?(model.aligned(state)?-1:1):0}));
 return nativeTurn(a,b,layers);
}
function compoundTile(model,state,face){return {key:face.id+':'+face.normal.join(','),center:face.piece.p,normal:face.normal,owners:model.slots[face.id].owners,label:'块 '+face.id};}
function compoundTurn(model,state,a,b,preferred){
 if(!a||!b)return null;
 const common=a.owners.filter(id=>b.owners.includes(id));
 const body=common.includes(preferred)?preferred:common.length===1?common[0]:null;
 if(body===null)return null;
 const frame=model.frame(state,body),n=model.config.order,local=t=>({key:t.key,cell:frame.basis.map(axis=>Math.round(dot(sub(t.center,frame.center),axis)+(n-1)/2)),normal:frame.basis.map(axis=>dot(t.normal,axis))});
 const move=root.SurfaceGestures.tileTurn(local(a),local(b),[n,n,n]);
 return move?{body,...move}:null;
}
const api={tile,nativeTurn,contactFrame,contactTurn,catalog,allowedLayers,puzzleTurn,compoundTile,compoundTurn};if(typeof module==='object'){root.SurfaceGestures??=require('./surface-gesture.js');module.exports=api;}root.NativePair=api;
})(typeof window==='undefined'?globalThis:window);
