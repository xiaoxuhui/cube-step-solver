(function(root){
'use strict';
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mean=ps=>[0,1,2].map(i=>ps.reduce((s,p)=>s+p[i],0)/ps.length);
function tile(face,label){if(face.metal===false||face.goal===null)return null;return {key:String(face.slot),center:mean(face.world||face.poly),normal:face.normal,slot:face.movingSlot,label:label+' · 格 '+(face.slot+1)};}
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
function puzzleTurn(model,state,a,b){
 if(!a||!b)return null;
 let specs=model.moves.map((spec,index)=>({index,spec})).filter(({spec})=>!spec.pair);
 // A ring stroke selects U/D. A stroke across rings or the middle selects /.
 if(model.type==='square')specs=specs.filter(({index})=>a.slot.layer===b.slot.layer&&a.slot.layer<2?index===a.slot.layer:index===2);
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
const api={tile,nativeTurn,puzzleTurn,compoundTile,compoundTurn};if(typeof module==='object'){root.SurfaceGestures??=require('./surface-gesture.js');module.exports=api;}root.NativePair=api;
})(typeof window==='undefined'?globalThis:window);
