(function(root){
  'use strict';
  const clone=v=>JSON.parse(JSON.stringify(v)),editors=new Map();
  const create=()=>({version:1,visible:true,defaults:true,banks:{}});
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const validContext=k=>typeof k==='string'&&k.length<=160&&/^(?:(?:normal|huge)\|[1-9]\d*x[1-9]\d*x[1-9]\d*|(?:mirror|ghost|square|megaminx|pyraminx)\|[1-9]\d*|compound\|[1-9]\d*\|[1-9]\d*\|(?:corner|edge))$/.test(k);
  const round=v=>Math.abs(v)<1e9?Math.round(v*1e5)/1e5:v;
  const pointKey=a=>a.point.map(round).join(',')+'|'+a.normal.map(round).join(',');
  function anchor(a){if(!object(a)||!Array.isArray(a.point)||a.point.length!==3||a.point.some(n=>!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER)||!Array.isArray(a.normal)||a.normal.length!==3||a.normal.some(n=>!Number.isFinite(n))||Math.abs(Math.hypot(...a.normal)-1)>1e-5)throw Error('固定文字位置无效。');}
  function text(value){if(typeof value!=='string'||/[\x00-\x1f\x7f]/.test(value))throw Error('固定文字必须是单行字符。');if(Array.from(value).length>24)throw Error('固定文字最多 24 个字符。');}
  function validate(data){
    if(!object(data)||data.version!==1||typeof data.visible!=='boolean'||typeof data.defaults!=='boolean'||!object(data.banks)||Object.keys(data.banks).length>512)throw Error('固定文字设置无效。');
    let total=0;for(const [context,bank]of Object.entries(data.banks)){if(!validContext(context)||!object(bank))throw Error('固定文字分类无效。');for(const [key,value]of Object.entries(bank)){if(++total>10000)throw Error('固定文字最多保存 10000 处。');anchor(value);text(value.text);if(key!==pointKey(value))throw Error('固定文字索引与位置不一致。');}}
    return data;
  }
  function setText(data,context,a,value){validate(data);if(!validContext(context))throw Error('固定文字分类无效。');anchor(a);text(value);const next=clone(data);next.banks[context]??={};next.banks[context][pointKey(a)]={point:[...a.point],normal:[...a.normal],text:value};return validate(next);}
  function resetText(data,context,a){validate(data);const next=clone(data);if(next.banks[context])delete next.banks[context][pointKey(a)];return next;}
  function labels(data,context,defaults=[]){if(!data.visible)return [];const out=new Map();if(data.defaults)for(const a of defaults)out.set(pointKey(a),{...a,key:pointKey(a)});for(const [key,a]of Object.entries(data.banks[context]||{})){if(a.text)out.set(key,{...a,key});else out.delete(key);}return [...out.values()];}
  const empty=create();let cached,checked=empty,fallbackRaw,fallbackValue;
  function current(){
    let value=root.SpecialPuzzleApp?.fixedText?.();
    if(value===undefined&&root.SpecialPuzzleApp?.fixedText&&!root.RouteView?.active)return empty;
    if(value===undefined){try{const raw=(root.RouteView?.active?root.localStorage:root.RouteView?.storage||root.localStorage).getItem('cube-types-v1');if(raw!==fallbackRaw){fallbackRaw=raw;fallbackValue=raw?JSON.parse(raw).fixedText:undefined;}value=fallbackValue;}catch{}}
    if(value===undefined)return empty;
    if(value!==cached){checked=validate(value);cached=value;}return checked;
  }
  function defaultVisible(){try{return current().visible&&current().defaults;}catch{return true;}}
  function refresh(){for(const editor of editors.values()){editor.draw();if(editor.a.active?.()!==false)editor.a.refresh?.();}}
  function store(data){validate(data);if(!root.SpecialPuzzleApp?.saveFixedText)throw Error('固定文字保存入口尚未准备好，请稍后重试。');root.SpecialPuzzleApp.saveFixedText(data);cached=undefined;refresh();}
  function textAt(context,a,fallback=''){let data;try{data=current();}catch{return fallback;}if(!data.visible)return '';const custom=data.banks[context]?.[pointKey(a)];return custom?custom.text:data.defaults?fallback:'';}
  const faces=['U','R','F','D','L','B'];
  function cubeDefaults(model){return faces.map(face=>{const [rows,cols]=model.shapes[face],g=model.geometry?model.geometry(face,Math.floor(rows/2),Math.floor(cols/2)):model.cells[model.offsets[face]+Math.floor(rows/2)*cols+Math.floor(cols/2)];return {point:g.p.map((v,i)=>v+g.n[i]),normal:[...g.n],text:face};});}
  function cubeFrame(model,view,scene,huge=false){
    const rect=scene.getBoundingClientRect(),w=rect.width,h=rect.height,max=Math.max(...model.dims),scale=(huge?Math.min(w*.29,115):90*(view.scale||1))/max,P=huge?700:900,canvas=huge||model.shapeMode||max>12,cy=h*(huge?.5:max>12?.48:model.shapeMode?.5:.49),transform=p=>root.ManualMotion.transform([p[0]*scale,-p[1]*scale,p[2]*scale],view);
    const project=p=>{const q=transform(p),f=P/(P-q[2]),zoom=huge?view.scale||1:1;return [w/2+(huge?view.panX||0:0)+q[0]*f*zoom,(canvas?cy:h/2)+(huge?view.panY||0:0)+(q[1]+(canvas?0:cy-h/2))*f*zoom,q[2]];};
    const pick=(x,y)=>{const hit=root.ManualMotion.pickModel(x,y,model,view,{w,h,huge},{solid:true});if(!hit)return null;const g=hit.center?{p:hit.center,n:hit.normal}:model.geometry?model.geometry(hit.face,hit.row,hit.col):model.cells[model.offsets[hit.face]+hit.row*model.shapes[hit.face][1]+hit.col];return {point:g.p.map((v,i)=>v+g.n[i]),normal:[...g.n]};};
    return {project,pick,visible:a=>{const q=project(a.point),end=project(a.point.map((v,i)=>v+a.normal[i]));if(end[2]<q[2]-1e-8)return false;const nearest=pick(q[0],q[1]);return !nearest||project(nearest.point)[2]<=q[2]+Math.max(1e-5,scale*.04);}};
  }
  function polygonFrame(frame){
    return {project:frame.project,pick:(x,y)=>{const hit=root.SurfaceGestures.pick(frame,x,y,0);if(!hit)return null;const world=hit.face.world||hit.face.poly||hit.face.points;return {point:[0,1,2].map(i=>world.reduce((s,p)=>s+p[i],0)/world.length),normal:[...hit.face.normal]};},visible:a=>{const p=frame.project(a.point),q=frame.project(a.point.map((v,i)=>v+a.normal[i]*.01));if(q[2]<p[2]-1e-8)return false;const hit=root.SurfaceGestures.pick(frame,p[0],p[1],0);return !hit||hit.depth<=p[2]+.03;}};
  }
  const api={create,validate,setText,resetText,labels,pointKey,current,defaultVisible,textAt,cubeDefaults,cubeFrame,polygonFrame,editors};
  if(typeof module==='object')module.exports=api;root.FixedText=api;if(!root.document)return;
  class Editor{
    constructor(a){
      this.a=a;this.active=false;this.selected=null;this.context=null;const prefix=a.id+'-fixed-text-';this.prefix=prefix;
      this.tools=document.createElement('div');this.tools.className='fixed-text-tools';this.tools.innerHTML=`<button type="button" class="secondary" id="${prefix}open" aria-expanded="false">编辑固定文字</button><label><input id="${prefix}visible" type="checkbox">显示文字</label><label><input id="${prefix}defaults" type="checkbox">显示默认面名</label>`;
      this.panel=document.createElement('section');this.panel.className='fixed-text-editor';this.panel.hidden=true;this.panel.innerHTML=`<div class="fixed-text-heading"><h3>固定文字</h3><button type="button" class="text-button" id="${prefix}close">关闭</button></div><p class="hint">点击魔方的格子或已有标记，输入字符。文字固定在所选空间位置，只随观看视角变化，转层不会带走文字。</p><p id="${prefix}status" class="status" role="status">请先点击一个格子。</p><form><label>文字<input id="${prefix}input" type="text" maxlength="48" autocomplete="off" spellcheck="false" disabled></label><div class="fixed-text-actions"><button class="primary" type="submit" id="${prefix}save" disabled>保存文字</button><button class="secondary" type="button" id="${prefix}remove" disabled>移除这格文字</button><button class="text-button" type="button" id="${prefix}reset" disabled>恢复本格默认</button></div></form>`;
      this.options=document.createElement('div');this.options.className='fixed-text-options';this.options.append(...this.tools.querySelectorAll('label'));a.controls.append(this.tools);(a.settings||a.controls).append(this.options);if(a.editorAfter)a.editorAfter.after(this.panel);else a.controls.append(this.panel);this.q=id=>this.tools.querySelector('#'+prefix+id)||this.options.querySelector('#'+prefix+id)||this.panel.querySelector('#'+prefix+id);
      this.layer=document.createElement('div');this.layer.className='fixed-text-layer';this.layer.dataset.fixedText=a.id;const parent=a.scene.parentElement;if(getComputedStyle(parent).position==='static')parent.style.position='relative';parent.append(this.layer);
      this.q('open').onclick=()=>this.active?this.close():this.open();this.q('close').onclick=()=>this.close();this.q('visible').onchange=()=>this.setting('visible',this.q('visible').checked);this.q('defaults').onchange=()=>this.setting('defaults',this.q('defaults').checked);
      this.panel.querySelector('form').onsubmit=e=>{e.preventDefault();this.save(this.q('input').value);};this.q('remove').onclick=()=>this.save('');this.q('reset').onclick=()=>{if(this.selected)this.perform(()=>store(resetText(current(),this.context,this.selected)));};
      this.pointer=e=>{if(!this.active)return;e.preventDefault();e.stopImmediatePropagation();if(e.type!=='pointerdown'||e.button!==0)return;if(a.locked?.()){this.message('请先暂停运行。',true);return;}const rect=a.scene.getBoundingClientRect(),hit=this.frame?.pick(e.clientX-rect.left,e.clientY-rect.top);if(hit)this.select(hit);else this.message('这里没有可选的实体格子。');};
      for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])a.scene.addEventListener(type,this.pointer,true);
      this.key=e=>{if(e.key==='Escape'&&this.active){e.preventDefault();this.close();}};window.addEventListener('keydown',this.key);
      this.other=e=>{if(e.target.closest('button')?.id.match(/(?:draw-turn|paint-cube)$/))this.close();};a.controls.closest('.panel')?.addEventListener('click',this.other);
      this.observer=new ResizeObserver(()=>this.draw());this.observer.observe(a.scene);this.draw();
    }
    message(value,error=false){this.q('status').textContent=value;this.q('status').className='status'+(error?' error':'');}
    perform(action){if(this.a.locked?.()){this.message('请先暂停运行。',true);return false;}try{action();this.message('固定文字已保存，颜色和移动路线保持原状。');return true;}catch(error){this.message(error.message,true);return false;}}
    setting(key,value){this.perform(()=>store({...clone(current()),[key]:value}));this.draw();}
    open(){if(this.a.locked?.())return;this.a.activate?.();for(const editor of editors.values())if(editor!==this)editor.close();this.active=true;this.panel.hidden=false;this.q('open').setAttribute('aria-expanded','true');this.draw();}
    close(){this.active=false;this.panel.hidden=true;this.q('open').setAttribute('aria-expanded','false');this.draw();}
    select(a){if(this.a.locked?.()){this.message('请先暂停运行。',true);return;}this.selected={point:[...a.point],normal:[...a.normal]};for(const id of ['input','save','remove','reset'])this.q(id).disabled=false;const stored=current().banks[this.context]?.[pointKey(a)];this.q('input').value=stored?stored.text:(this.a.defaults?.()||[]).find(d=>pointKey(d)===pointKey(a))?.text||'';this.message('已选方格；输入文字后保存，留空可移除这格文字。');this.q('input').focus({preventScroll:true});}
    save(value){if(!this.selected)return;this.perform(()=>store(setText(current(),this.context,this.selected,value)));}
    draw(){
      if(this.a.active?.()===false||!this.a.scene.getClientRects().length){this.layer.replaceChildren();return;}
      const context=this.a.context();if(!context)return;if(context!==this.context){this.context=context;this.selected=null;this.active=false;this.panel.hidden=true;this.q('open').setAttribute('aria-expanded','false');for(const id of ['input','save','remove','reset'])this.q(id).disabled=true;this.message('请先点击一个格子。');}
      try{const data=current();this.q('visible').checked=data.visible;this.q('defaults').checked=data.defaults;const locked=!!this.a.locked?.();this.q('open').disabled=locked;for(const id of ['visible','defaults'])this.q(id).disabled=locked;for(const id of ['input','save','remove','reset'])this.q(id).disabled=locked||!this.selected;this.frame=this.a.frame();if(!this.frame)return;const origin=this.a.scene.getBoundingClientRect(),parent=this.layer.parentElement.getBoundingClientRect();this.layer.replaceChildren();for(const a of labels(data,context,this.a.defaults?.()||[])){const p=this.frame.project(a.point);if(!p.every(Number.isFinite)||this.frame.visible&&!this.frame.visible(a))continue;const marker=document.createElement('button');marker.type='button';marker.className='fixed-text-marker';marker.dataset.fixedTextKey=a.key;marker.dataset.fixedTextValue=a.text;marker.textContent=a.text;marker.setAttribute('aria-label','编辑固定文字：'+a.text);marker.tabIndex=this.active?0:-1;marker.style.left=(p[0]+origin.left-parent.left-this.layer.parentElement.clientLeft)+'px';marker.style.top=(p[1]+origin.top-parent.top-this.layer.parentElement.clientTop)+'px';marker.style.pointerEvents=this.active?'auto':'none';marker.style.fontSize=Math.max(8,Math.min(20,28/Math.sqrt(Array.from(a.text).length||1)))+'px';marker.onpointerdown=e=>{if(!this.active)return;e.preventDefault();e.stopPropagation();this.select(a);};marker.onclick=e=>{e.preventDefault();if(this.active)this.select(a);};this.layer.append(marker);}}
      catch(error){this.message(error.message,true);this.layer.replaceChildren();}
    }
    dispose(){this.observer.disconnect();window.removeEventListener('keydown',this.key);for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])this.a.scene.removeEventListener(type,this.pointer,true);this.a.controls.closest('.panel')?.removeEventListener('click',this.other);this.tools.remove();this.options.remove();this.panel.remove();this.layer.remove();}
  }
  api.register=a=>{editors.get(a.id)?.dispose();const editor=new Editor(a);editors.set(a.id,editor);return editor;};
  api.update=id=>editors.get(id)?.draw();api.unregister=id=>{editors.get(id)?.dispose();editors.delete(id);};
})(typeof globalThis==='undefined'?self:globalThis);
