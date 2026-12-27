/* Split inverse slice maps into rectangles. Work depends on colour boundaries,
 * not on the number of stickers on an astronomical face. */
(function(root){
 'use strict';
 const axes=['X','Y','Z'],faces=['U','R','F','D','L','B'];
 function rotate(v,a,q){let [x,y,z]=v;for(let i=0;i<q;i++){if(a===0)[y,z]=[z,-y];else if(a===1)[x,z]=[-z,x];else [x,y]=[y,-x];}return [x,y,z];}
 function initial(model,face){const [rows,cols]=model.shapes[face],g=model.geometry(face,0,0),r=model.geometry(face,1,0),c=model.geometry(face,0,1);return {r0:0,r1:rows,c0:0,c1:cols,o:g.p,n:g.n,u:c.p.map((v,i)=>v-g.p[i]),v:r.p.map((v,i)=>v-g.p[i])};}
 function source(model,p,row,col){return model.cell(p.o.map((v,i)=>v+p.v[i]*row+p.u[i]*col),p.n);}
 function plan(model,face,options={}){let patches=[initial(model,face)],operations=0;const maxPatches=options.maxPatches??18000,maxOperations=options.maxOperations??2000000;
  for(let j=model.turns.length-1;j>=0;j--){const move=model.turns[j],a=axes.indexOf(move.axis),at=2*move.layer-model.dims[a]+1,q=(4-move.turns)%4,next=[];
   for(const p of patches){if(++operations>maxOperations)return {complete:false,patches:[],operations};const coefficient=p.v[a]||p.u[a],rowAxis=p.v[a]!==0,key=rowAxis?'r':'c',lo=p[key+'0'],hi=p[key+'1'];
    if(!coefficient){if(p.o[a]===at)next.push({...p,o:rotate(p.o,a,q),n:rotate(p.n,a,q),u:rotate(p.u,a,q),v:rotate(p.v,a,q)});else next.push(p);continue;}
    const index=(at-p.o[a])/coefficient;if(!Number.isSafeInteger(index)||index<lo||index>=hi){next.push(p);continue;}
    if(index>lo)next.push({...p,[key+'1']:index});next.push({...p,[key+'0']:index,[key+'1']:index+1,o:rotate(p.o,a,q),n:rotate(p.n,a,q),u:rotate(p.u,a,q),v:rotate(p.v,a,q)});if(index+1<hi)next.push({...p,[key+'0']:index+1});
   }if(next.length>maxPatches)return {complete:false,patches:[],operations};patches=next;
  }return {complete:true,patches,operations};
 }
 function currentCell(model,edit){let {p,n}=model.geometry(edit.face,edit.row,edit.col);for(const m of model.turns){const a=axes.indexOf(m.axis);if(p[a]!==2*m.layer-model.dims[a]+1)continue;const q=(m.turns+4)%4;p=rotate(p,a,q);n=rotate(n,a,q);}return model.cell(p,n);}
 const codes='URFDLB*?';
 class Raster{
  constructor(model){this.model=model;this.baseVersion=model.revision-model.turnRevision;this.turns=[];this.buffers={};for(const f of faces){const [rows,cols]=model.shapes[f],buffer=new Uint8Array(rows*cols);if(!model.masks.length)buffer.fill(codes.indexOf(model.baseFaces[faces.indexOf(f)]));else for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)buffer[r*cols+c]=codes.indexOf(model.baseColor(f,r,c));this.buffers[f]=buffer;}for(const e of model.edits.values())this.buffers[e.face][e.row*model.shapes[e.face][1]+e.col]=codes.indexOf(model.baseColor(e.face,e.row,e.col));this.update();}
  apply(move){const model=this.model,a=axes.indexOf(move.axis),at=2*move.layer-model.dims[a]+1,q=(move.turns+4)%4,changes=[];const add=(f,r,c)=>{const g=model.geometry(f,r,c),p=rotate(g.p,a,q),n=rotate(g.n,a,q),to=model.cell(p,n);changes.push([to.face,to.row*model.shapes[to.face][1]+to.col,this.buffers[f][r*model.shapes[f][1]+c]]);};
   for(const f of faces){const [rows,cols]=model.shapes[f],g=model.geometry(f,0,0),dr=model.geometry(f,1,0).p[a]-g.p[a],dc=model.geometry(f,0,1).p[a]-g.p[a];if(!dr&&!dc){if(g.p[a]===at)for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)add(f,r,c);}else if(dr){const r=(at-g.p[a])/dr;if(Number.isInteger(r)&&r>=0&&r<rows)for(let c=0;c<cols;c++)add(f,r,c);}else{const c=(at-g.p[a])/dc;if(Number.isInteger(c)&&c>=0&&c<cols)for(let r=0;r<rows;r++)add(f,r,c);}}
   for(const [f,to,value]of changes)this.buffers[f][to]=value;
  }
  update(){let common=0;const incoming=this.model.turns;while(common<this.turns.length&&common<incoming.length&&this.turns[common].axis===incoming[common].axis&&this.turns[common].layer===incoming[common].layer&&this.turns[common].turns===incoming[common].turns)common++;for(let i=this.turns.length-1;i>=common;i--){const m=this.turns[i];this.apply({...m,turns:m.turns===2?2:-m.turns});}for(let i=common;i<incoming.length;i++)this.apply(incoming[i]);this.turns=incoming.map(m=>({...m}));}
  colorAt(face,row,col){return codes[this.buffers[face][row*this.model.shapes[face][1]+col]];}
 }
 class Surface{
  constructor(){this.model=null;this.revision=-1;this.cache=new Map();this.raster=null;}
  clear(){this.model=null;this.revision=-1;this.raster=null;this.cache.clear();}
  texture(model,face,color,detail=1){if(this.model!==model)this.raster=null;if(this.model!==model||this.revision!==model.revision||this.detail!==detail){this.model=model;this.revision=model.revision;this.detail=detail;this.cache.clear();}if(this.cache.has(face))return this.cache.get(face);
   const rasterable=Math.max(...model.dims)<=1024;if(rasterable){if(!this.raster||this.raster.model!==model||this.raster.baseVersion!==model.revision-model.turnRevision)this.raster=new Raster(model);else this.raster.update();}
   const [rows,cols]=model.shapes[face],max=Math.min(2048,Math.max(384,Math.round(384*detail))),canvas=document.createElement('canvas');canvas.width=Math.min(cols*4,max);canvas.height=Math.min(rows*4,max);const ctx=canvas.getContext('2d'),sx=canvas.width/cols,sy=canvas.height/rows,data=rasterable?{complete:true,patches:[]}:plan(model,face),result={image:canvas,complete:data.complete,patches:data.patches.length,rows,cols,mode:rasterable?'raster':data.complete?'regions':'pixels'};
   if(rasterable){const pixels=ctx.createImageData(canvas.width,canvas.height),rgb=new Map();for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const code=this.raster.colorAt(face,Math.min(rows-1,Math.floor((y+.5)/sy)),Math.min(cols-1,Math.floor((x+.5)/sx)));if(!rgb.has(code)){const hex=color(code);rgb.set(code,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));}const value=rgb.get(code),at=(y*canvas.width+x)*4;pixels.data[at]=value[0];pixels.data[at+1]=value[1];pixels.data[at+2]=value[2];pixels.data[at+3]=255;}ctx.putImageData(pixels,0,0);
   }else if(data.complete){
    for(const p of data.patches){const origin=source(model,p,p.r0,p.c0);ctx.fillStyle=color(model.baseFaces[faces.indexOf(origin.face)]);ctx.fillRect(p.c0*sx,p.r0*sy,(p.c1-p.c0)*sx,(p.r1-p.r0)*sy);}
    if(model.masks.length){const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),rgb=new Map();for(const p of data.patches){const x0=Math.max(0,Math.floor(p.c0*sx)),x1=Math.min(canvas.width,Math.ceil(p.c1*sx)),y0=Math.max(0,Math.floor(p.r0*sy)),y1=Math.min(canvas.height,Math.ceil(p.r1*sy));for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const r=Math.min(rows-1,Math.floor((y+.5)/sy)),c=Math.min(cols-1,Math.floor((x+.5)/sx));if(r<p.r0||r>=p.r1||c<p.c0||c>=p.c1)continue;const s=source(model,p,r,c),code=model.baseColor(s.face,s.row,s.col);if(!rgb.has(code)){const hex=color(code);rgb.set(code,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));}const value=rgb.get(code),at=(y*canvas.width+x)*4;pixels.data[at]=value[0];pixels.data[at+1]=value[1];pixels.data[at+2]=value[2];pixels.data[at+3]=255;}}ctx.putImageData(pixels,0,0);}
    for(const edit of model.edits.values()){const at=currentCell(model,edit);if(at.face!==face)continue;ctx.fillStyle=color(model.baseColor(edit.face,edit.row,edit.col));ctx.fillRect(at.col*sx,at.row*sy,Math.max(sx,.8),Math.max(sy,.8));}
   }else{const nr=Math.min(rows,64),nc=Math.min(cols,64);for(let r=0;r<nr;r++)for(let c=0;c<nc;c++){ctx.fillStyle=color(model.colorAt(face,Math.min(rows-1,Math.floor((r+.5)*rows/nr)),Math.min(cols-1,Math.floor((c+.5)*cols/nc))));ctx.fillRect(c*canvas.width/nc,r*canvas.height/nr,canvas.width/nc+1,canvas.height/nr+1);}}
   // Draw a real grid only when separate cells have enough image pixels.
   if(sx>=2&&sy>=2){ctx.strokeStyle='#10131c';ctx.lineWidth=.55;ctx.beginPath();for(let c=0;c<=cols;c++){ctx.moveTo(c*sx,0);ctx.lineTo(c*sx,canvas.height);}for(let r=0;r<=rows;r++){ctx.moveTo(0,r*sy);ctx.lineTo(canvas.width,r*sy);}ctx.stroke();}
   this.cache.set(face,result);return result;
  }
 }
 const api={plan,source,currentCell,Surface,Raster};if(typeof module==='object')module.exports=api;root.SymbolicSurface=api;
})(typeof globalThis==='undefined'?self:globalThis);
