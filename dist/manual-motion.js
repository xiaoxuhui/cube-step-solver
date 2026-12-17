(function(root){
  const axes=['X','Y','Z'],clone=v=>JSON.parse(JSON.stringify(v));
  const presets={前:[0,0],后:[0,180],左:[0,90],右:[0,-90],上:[-90,0],下:[90,0]};
  function transform([x,y,z],v){const r=Math.PI/180,az=(v.z||0)*r,ay=v.y*r,ax=v.x*r,roll=(v.roll||0)*r;[x,y]=[x*Math.cos(az)-y*Math.sin(az),x*Math.sin(az)+y*Math.cos(az)];[x,z]=[x*Math.cos(ay)+z*Math.sin(ay),-x*Math.sin(ay)+z*Math.cos(ay)];[y,z]=[y*Math.cos(ax)-z*Math.sin(ax),y*Math.sin(ax)+z*Math.cos(ax)];return [x*Math.cos(roll)-y*Math.sin(roll),x*Math.sin(roll)+y*Math.cos(roll),z];}
  function rotateView(view,axis,degrees){
    const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),columns=[[1,0,0],[0,1,0],[0,0,1]].map(e=>{const [x,y,z]=transform(e,{...view,z:0});return axis==='X'?[x,y*c-z*s,y*s+z*c]:axis==='Y'?[x*c+z*s,y,-x*s+z*c]:[x*c-y*s,x*s+y*c,z];});
    const sinPitch=Math.max(-1,Math.min(1,columns[1][2])),pitch=Math.abs(sinPitch)>1-1e-12?Math.sign(sinPitch)*Math.PI/2:Math.asin(sinPitch),regular=Math.abs(Math.cos(pitch))>1e-8,yaw=regular?Math.atan2(-columns[0][2],columns[2][2]):Math.atan2(columns[2][0],columns[0][0]),roll=regular?Math.atan2(-columns[1][0],columns[1][1]):0,toDegrees=x=>Math.round(x*180/Math.PI*1e10)/1e10;
    return {...view,x:toDegrees(pitch),y:toDegrees(yaw),roll:toDegrees(roll)};
  }
  function inverse(p,v){return [[1,0,0],[0,1,0],[0,0,1]].map(e=>transform(e,v).reduce((s,x,i)=>s+x*p[i],0));}
  function ray(x,y,dims,v,layout){
    const {w,h,huge}=layout,s=(huge?Math.min(w*.29,115):90*(v.scale||1))/Math.max(...dims),p=huge?700:900,canvas=huge||Math.max(...dims)>12,cy=h*(huge?.5:Math.max(...dims)>12?.48:.49);
    const zoom=huge?(v.scale||1):1,origin=inverse([0,canvas?0:h/2-cy,p],v).map((x,i)=>x/s*(i===1?-1:1)),direction=inverse([(x-w/2-(huge?v.panX||0:0))/zoom,(y-(canvas?cy:h/2)-(huge?v.panY||0:0))/zoom,-p],v).map((x,i)=>x/s*(i===1?-1:1));return {origin,direction};
  }
  function onPlane(r,axis,coordinate){if(Math.abs(r.direction[axis])<1e-10)return null;const t=(coordinate-r.origin[axis])/r.direction[axis];return t>0?{point:r.origin.map((x,i)=>x+t*r.direction[i]),t}:null;}
  function hit(x,y,dims,v,layout){const tolerance=3*Math.max(...dims)/(layout.huge?Math.min(layout.w*.29,115)*(v.scale||1):90*(v.scale||1)),r=ray(x,y,dims,v,layout);let best=null;for(let a=0;a<3;a++)for(const sign of [-1,1]){const p=onPlane(r,a,sign*dims[a]);if(!p||p.point.some((x,i)=>i!==a&&Math.abs(x)>dims[i]+tolerance+1e-8))continue;if(!best||p.t<best.t){const normal=[0,0,0];normal[a]=sign;best={...p,point:p.point.map((v,i)=>i===a?v:Math.max(-dims[i],Math.min(dims[i],v))),normal,axis:a,coordinate:sign*dims[a]};}}return best;}
  function gesture(start,x,y,dims,v,layout){
    const end=onPlane(ray(x,y,dims,v,layout),start.axis,start.coordinate);if(!end)return null;const t=end.point.map((n,i)=>n-start.point[i]),n=start.normal,cross=[n[1]*t[2]-n[2]*t[1],n[2]*t[0]-n[0]*t[2],n[0]*t[1]-n[1]*t[0]],a=cross.reduce((best,x,i)=>Math.abs(x)>Math.abs(cross[best])?i:best,0);if(Math.abs(cross[a])<1e-8)return null;
    return {axis:axes[a],layer:Math.max(0,Math.min(dims[a]-1,Math.round((start.point[a]+dims[a]-1)/2))),turns:-Math.sign(cross[a])};
  }
  function pickCell(x,y,dims,v,layout){
    const p=hit(x,y,dims,v,layout);if(!p)return null;
    const [X,Y,Z]=dims,[a,b,c]=p.point,n=p.normal;
    const face=n[2]===1?'F':n[2]===-1?'B':n[0]===1?'R':n[0]===-1?'L':n[1]===1?'U':'D';
    const rc={F:[(Y-b)/2,(a+X)/2],B:[(Y-b)/2,(X-a)/2],R:[(Y-b)/2,(Z-c)/2],L:[(Y-b)/2,(c+Z)/2],U:[(c+Z)/2,(a+X)/2],D:[(Z-c)/2,(a+X)/2]}[face];
    const shape={F:[Y,X],B:[Y,X],R:[Y,Z],L:[Y,Z],U:[Z,X],D:[Z,X]}[face];
    return {face,row:Math.max(0,Math.min(shape[0]-1,Math.floor(rc[0]))),col:Math.max(0,Math.min(shape[1]-1,Math.floor(rc[1])))};
  }
  class ManualMotion{
    constructor(a){
      this.a=a;this.records=[];this.cursor=0;this.active=false;this.working=false;this.stroke=null;this.pending=null;this.playing=false;this.runEpoch=0;this.resetPending=false;this.resetting=false;
      // Retain the original inputs for existing dimension and lock handlers.
      const original=document.getElementById(a.prefix+'manual-apply').closest('details');original.hidden=true;
      this.panel=document.createElement('section');this.panel.className='motion-panel';this.panel.innerHTML=`<button id="${a.prefix}draw-turn" class="secondary" aria-pressed="false">手动画线转动一层</button><p class="hint motion-help">点击后，在任意可见面上按住画一条竖线或横线，松开转动。起点所在行／列决定层，画线顺序决定方向。按 Esc 或再次点击按钮退出。</p><p id="${a.prefix}draw-status" class="motion-status" role="status"></p><p id="${a.prefix}manual-count" class="hint" role="status"></p><label class="animation-control"><input id="${a.prefix}manual-arrows" type="checkbox" checked>显示各转动层的方向箭头</label>`;this.anchor=a.anchor||original;this.place();
      this.$=id=>document.getElementById(a.prefix+id);this.$('draw-turn').onclick=()=>this.setActive(!this.active);this.$('manual-arrows').onchange=()=>this.draw();
      if(a.paint){const button=document.createElement('button');button.id=a.prefix+'paint-cube';button.className='secondary';button.textContent='在魔方上涂色';button.setAttribute('aria-pressed','false');button.onclick=()=>this.setPaintActive(!this.paintActive);this.panel.prepend(button);this.paintButton=button;const palette=document.createElement('div');palette.id=a.prefix+'scene-palette';palette.className='palette scene-palette';palette.hidden=true;this.panel.append(palette);const help=document.createElement('p');help.className='hint';help.textContent='开启涂色后先选颜色，再点击三维魔方的格子。忽略颜色：点一次变黑，再点恢复原色。拖动仍可调整视角，Esc 退出。';this.panel.append(help);}
      this.previous=this.$('prev');this.next=this.$('next');const previousHandler=this.previous.onclick,nextHandler=this.next.onclick;
      this.previous.onclick=e=>this.hasPlayback()?this.move(-1):previousHandler?.(e);this.next.onclick=e=>this.hasPlayback()?this.move(1):nextHandler?.(e);
      this.runButton=this.$('run');this.resetButton=this.$(a.huge?'reset':'reset-run');const runHandler=this.runButton.onclick,resetHandler=this.resetButton.onclick;
      this.runButton.onclick=e=>this.hasPlayback()?this.run():runHandler?.(e);this.resetButton.onclick=e=>this.hasPlayback()?this.reset():resetHandler?.(e);
      const wrap=document.createElement('div');wrap.className='motion-scene';a.scene.before(wrap);wrap.append(a.scene);this.canvas=document.createElement('canvas');this.canvas.className='motion-arrow';this.canvas.setAttribute('aria-label','画线及转动方向提示');wrap.append(this.canvas);
      const cameras=document.createElement('div');cameras.className='motion-cameras view-controls';cameras.innerHTML='<span>观看方向</span>'+Object.keys(presets).map(name=>`<button type="button" data-camera="${name}">${name}</button>`).join('')+'<button type="button" data-camera="斜视">斜视</button><span class="motion-facing"></span>';wrap.after(cameras);this.facing=cameras.querySelector('.motion-facing');for(const b of cameras.querySelectorAll('button'))b.onclick=()=>{if(this.stroke)this.cancelStroke();const v=presets[b.dataset.camera]||[-25,-35];a.setView({x:v[0],y:v[1],z:0,roll:0});a.persist();};
      const adjust=document.createElement('div');adjust.className='view-adjust view-controls';adjust.setAttribute('role','group');adjust.setAttribute('aria-label','鼠标调整观看视角');adjust.innerHTML='<button type="button" data-view-adjust="up">向上</button><button type="button" data-view-adjust="down">向下</button><button type="button" data-view-adjust="left">向左</button><button type="button" data-view-adjust="right">向右</button><button type="button" class="view-roll" data-view-adjust="ccw">逆时针 10°</button><button type="button" class="view-roll" data-view-adjust="cw">顺时针 10°</button>';wrap.after(adjust);for(const b of adjust.querySelectorAll('button'))b.onclick=()=>this.adjustView(b.dataset.viewAdjust);
      this.arrangeLayout(wrap,cameras,adjust);if(root.Playback)Playback.attach(this.$(a.huge?'speed':'run-speed-number'));
      for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])a.scene.addEventListener(type,e=>this.pointer(type,e),true);
      const resetHint=document.createElement('p');resetHint.className='hint';resetHint.textContent='改填色、改尺寸或计算新还原方案后，手动回放记录重新开始。';this.parameters.append(resetHint);
      window.addEventListener('keydown',e=>{if(e.key==='Escape'&&(this.active||this.paintActive)){e.preventDefault();this.setActive(false);this.setPaintActive(false);}});window.addEventListener('blur',()=>{this.paintStroke=null;this.cancelStroke();this.draw();});a.scene.addEventListener('lostpointercapture',e=>{if(this.paintStroke?.id===e.pointerId)this.paintStroke=null;if(this.stroke?.id===e.pointerId){this.cancelStroke();this.draw();}});new ResizeObserver(()=>{this.paintStroke=null;this.cancelStroke();this.draw();}).observe(a.scene);this.update();
    }
    adjustView(direction){const turn={up:['X',10],down:['X',-10],left:['Y',-10],right:['Y',10],ccw:['Z',-10],cw:['Z',10]}[direction];if(!turn||!this.a.model())return;if(this.stroke){this.cancelStroke();this.message('本次画线已取消，已调整观看视角。');}this.a.setView(rotateView(this.a.view(),...turn));this.a.persist();}
    arrangeLayout(wrap,cameras,adjust){
      const a=this.a,host=a.scene.closest('.panel');host.classList.add('preview-panel');
      this.topTools=document.createElement('div');this.topTools.className='view-main-tools';(host.querySelector(':scope > .panel-heading')||host.querySelector(':scope > h2')).after(this.topTools);this.topTools.append(adjust);this.place();
      if(!host.querySelector(':scope > .view-legend')){const legend=document.createElement('div');legend.className='view-legend';legend.innerHTML='<span><i class="axis-x"></i>X 左右轴</span><span><i class="axis-y"></i>Y 上下轴</span><span><i class="axis-z"></i>Z 前后轴</span>';this.topTools.after(legend);}
      this.parameters=document.createElement('section');this.parameters.className='view-settings';this.parameters.setAttribute('aria-label','其他参数');this.parameters.innerHTML='<h3>其他参数</h3>';host.append(this.parameters);
      const native=document.createElement('div');native.className='playback-settings';this.parameters.append(native);
      const animation=this.$(a.huge?'animation':'animation-enabled').closest('label'),runHelp=animation.nextElementSibling,parallel=this.$(a.huge?'parallel':'parallel-enabled').closest('label'),parallelHelp=parallel.nextElementSibling;
      native.append(parallel);if(parallelHelp?.matches('p.run-help'))native.append(parallelHelp);native.append(this.$(a.huge?'speed':'run-speed').closest('label'));if(!a.huge)native.append(this.$('run-speed-number').closest('label'));native.append(animation);if(runHelp?.matches('p.run-help'))native.append(runHelp);if(!a.huge)native.append(this.$('solver-method'));
      this.parameters.append(cameras);const axes=host.querySelector('[aria-label="绕轴查看魔方"]');if(axes){const home=document.getElementById('home-view');if(home)axes.append(home);this.parameters.append(axes);}
      this.parameters.append(this.panel.querySelector('.motion-help'),this.$('manual-count'),this.$('manual-arrows').closest('label'));
      const hint=wrap.nextElementSibling;if(a.huge&&hint?.matches('p.hint'))this.parameters.append(hint);
      // Keep changing status text below the cube so a stroke never shifts its own hit area.
      wrap.after(this.$('draw-status'));
    }
    place(anchor=this.anchor){if(this.topTools)this.topTools.append(this.panel);else anchor?.after(this.panel);}
    message(t){this.$('draw-status').textContent=t;}
    setActive(on){if(on)this.setPaintActive(false);this.cancelStroke();this.active=on;this.a.scene.classList.toggle('draw-mode',on);this.$('draw-turn').setAttribute('aria-pressed',String(on));this.$('draw-turn').textContent=on?'退出画线转动（Esc）':'手动画线转动一层';this.message(on?'画线模式：在魔方面上按住画线，松开后转动；Esc 取消。':'已退出画线模式，可以拖动观看魔方。');this.draw();}
    setPaintActive(on){if(!this.paintButton)return;if(on&&this.active)this.setActive(false);this.paintStroke=null;this.paintActive=on;this.paintButton.setAttribute('aria-pressed',String(on));this.paintButton.textContent=on?'退出魔方涂色（Esc）':'在魔方上涂色';this.$('scene-palette').hidden=!on;this.a.scene.classList.toggle('paint-mode',on);this.message(on?'选择颜色后，直接点击三维魔方格子；拖动调整视角，Esc 退出。':'已退出魔方涂色。');}
    paintPointer(type,e){e.stopImmediatePropagation();e.preventDefault();const a=this.a;if(!a.model()||a.locked()||this.working){this.paintStroke=null;return;}const rect=a.scene.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
      if(type==='pointerdown'){if(e.button!==0||this.paintStroke)return;const cell=pickCell(x,y,a.model().dims,a.view(),this.layout());this.paintStroke={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,dragged:false,cell};a.scene.setPointerCapture(e.pointerId);}
      else if(this.paintStroke?.id===e.pointerId){const s=this.paintStroke;if(type==='pointercancel'){this.paintStroke=null;return;}if(Math.hypot(e.clientX-s.x,e.clientY-s.y)>6)s.dragged=true;if(type==='pointermove'&&s.dragged){a.setView(rotateView(rotateView(a.view(),'Y',(e.clientX-s.lastX)*.5),'X',-(e.clientY-s.lastY)*.5));s.lastX=e.clientX;s.lastY=e.clientY;}if(type==='pointerup'){this.paintStroke=null;if(a.scene.hasPointerCapture(e.pointerId))a.scene.releasePointerCapture(e.pointerId);if(!s.dragged&&s.cell){try{a.paint(s.cell);this.message('填色已自动保存，展开图与三维魔方已同步。');}catch(error){this.message(error.message);}}else a.persist();}}
    }
    cancelStroke(){const id=this.stroke?.id;this.stroke=null;if(id!==undefined&&this.a.scene.hasPointerCapture(id))this.a.scene.releasePointerCapture(id);}
    layout(){const r=this.a.scene.getBoundingClientRect();return {w:r.width,h:r.height,huge:!!this.a.huge};}
    pointer(type,e){if(this.paintActive)return this.paintPointer(type,e);if(!this.active)return;e.stopImmediatePropagation();e.preventDefault();const a=this.a;if(!a.model()||a.locked()||this.working)return;const rect=a.scene.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
      if(type==='pointerdown'){if(this.stroke||e.button!==0)return;const start=hit(x,y,a.model().dims,a.view(),this.layout());if(!start){this.message('请从魔方的可见面上开始画线。');return;}this.stroke={id:e.pointerId,start,x,y,endX:x,endY:y,move:null};a.scene.setPointerCapture(e.pointerId);this.message('继续画线，松开转动；Esc 取消。');}
      else if(this.stroke?.id===e.pointerId){if(type==='pointercancel'){this.cancelStroke();this.message('本次画线已取消。');}
        else{const s=this.stroke;s.endX=x;s.endY=y;s.move=Math.hypot(x-s.x,y-s.y)>=12?gesture(s.start,x,y,a.model().dims,a.view(),this.layout()):null;if(s.move){if(!a.model().square(s.move.axis))s.move.turns=2;this.message(`${s.move.axis} 轴 · 第 ${s.move.layer+1} 层 · ${s.move.turns===2?'180°':s.move.turns>0?'顺时针 90°':'逆时针 90°'}（正对轴正面）`);}if(type==='pointerup'){const move=s.move;this.cancelStroke();if(move)this.move(0,[move]);else this.message('画线太短，未执行转动。');}}
      }this.draw();
    }
    clear(refresh=true){this.playing=false;this.runEpoch++;this.resetPending=false;this.records=[];this.cursor=0;this.cancelStroke();if(refresh)this.update();}
    serialize(){return {records:this.records,cursor:this.cursor};}
    restore(data){this.clear();try{if(!data||!Array.isArray(data.records)||data.records.length>100000||!Number.isInteger(data.cursor)||data.cursor<0||data.cursor>data.records.length)return;const model=this.a.model();this.records=data.records.map(g=>{if(!Array.isArray(g)||!g.length)throw Error();const moves=g.map(m=>model.normalize(m));if(moves.some(m=>m.axis!==moves[0].axis)||new Set(moves.map(m=>m.layer)).size!==moves.length)throw Error();return moves;});this.cursor=data.cursor;}catch{this.records=[];this.cursor=0;}this.update();}
    archiveBranch(){return !!root.RouteLibrary.beforeLeave();}
    async move(direction,newGroup,fromRun=false){if(this.working||this.a.locked()&&!fromRun)return false;try{if(direction<0&&!this.cursor||direction>0&&this.cursor===this.records.length)return false;if(!direction&&this.cursor>=10000)throw Error('已记录 10000 次手动动作，请先备份再开始新记录。');
      const group=direction<0?this.records[this.cursor-1].map(m=>({...m,turns:m.turns===2?2:-m.turns})):direction>0?clone(this.records[this.cursor]):newGroup;this.a.validate?.();if(!direction){const journal=this.a.routeJournal?.()||this.serialize(),next=journal.records[journal.cursor],model=this.a.model(),canonical=g=>JSON.stringify(model.normalizeGroup?model.normalizeGroup(g):model.group(g));if(next&&canonical(next)===canonical(group)){if(this.a.hasPlan()){await this.a.followRoute();return true;}return await this.move(1,null,fromRun);}}const branched=!direction&&this.archiveBranch();if(!direction)this.a.before();this.working=true;this.pending=group;this.update();await this.a.turn(group);if(direction)this.cursor+=direction;else{this.records.splice(this.cursor);this.records.push(clone(group));this.cursor++;}this.message(branched?'原来的完整路线已存入路线库；新移动已自动保存。':'移动已自动保存，可用原来的播放按钮回放。');return true;
    }catch(e){this.message(e.message);return false;}finally{this.working=false;this.pending=null;if(this.a.refresh()===false)this.message('移动已执行，但浏览器存储空间不足，未能保存。');this.update();if(this.resetPending)await this.reset();}}
    async run(){
      if(this.playing){this.playing=false;this.a.running(false);this.a.refresh();this.message('已暂停，当前转动完成后停止。');return;}
      if(this.working||this.a.locked()||this.cursor===this.records.length)return;
      this.playing=true;const epoch=++this.runEpoch;this.a.running(true);this.a.refresh();let due=performance.now();
      while(this.playing&&epoch===this.runEpoch&&this.cursor<this.records.length){const started=performance.now();if(!Playback.animate(this.speed())&&this.a.apply){try{this.a.validate?.();const count=Playback.count(this.speed(),started,due,this.records.length-this.cursor),done=this.a.apply(this.records.slice(this.cursor,this.cursor+count));this.cursor+=done;due+=done*1000/this.speed();this.a.refresh();this.update();await Playback.yieldFrame();continue;}catch(error){this.message(error.message);break;}}if(!await this.move(1,null,true))break;while(this.playing&&epoch===this.runEpoch&&this.cursor<this.records.length&&performance.now()-started<1000/this.speed())await new Promise(resolve=>setTimeout(resolve,16));due=performance.now();}
      if(epoch===this.runEpoch){this.playing=false;this.a.running(false);this.a.refresh();this.message(this.cursor===this.records.length?'手动移动已播放完成并自动保存。':'已暂停，回放位置已自动保存。');}
    }
    async reset(){
      if(this.resetting)return;this.playing=false;this.runEpoch++;this.a.running(false);
      if(this.working){this.resetPending=true;this.update();return;}
      if(this.a.locked())return;this.resetPending=false;this.resetting=this.working=true;this.a.running(true);this.a.refresh();
      try{const groups=this.records.slice(0,this.cursor).reverse().map(g=>g.map(m=>({...m,turns:m.turns===2?2:-m.turns})));await this.a.rewind(groups);this.cursor=0;this.message('已重置到这段手动记录开始前，可点击运行重新播放。');}catch(e){this.message(e.message);}finally{this.resetting=this.working=false;this.a.running(false);if(this.a.refresh()===false)this.message('已重置，但浏览器存储空间不足，未能保存。');}
    }
    speed(){return Playback.speed(this.$(this.a.huge?'speed':'run-speed')?.value);}
    hasPlayback(){return this.records.length>0&&!this.a.hasPlan();}
    update(){const locked=this.working||this.a.locked(),parallel=!!this.$(this.a.huge?'parallel':'parallel-enabled')?.checked,unit=parallel?'组':'步';this.$('draw-turn').disabled=locked;if(this.paintButton)this.paintButton.disabled=locked;this.$('manual-count').textContent='当前魔方与回放位置自动保存；路线库是否自动新增由下方开关控制。';
      if(this.hasPlayback()){
        this.previous.disabled=locked||!this.cursor;this.next.disabled=locked||this.cursor===this.records.length;this.previous.textContent=parallel?'上一组':'上一步';this.next.textContent=parallel?'下一组':'下一步';
        this.runButton.textContent=this.playing?'暂停':'运行';this.runButton.disabled=this.resetting||!this.playing&&(locked||this.cursor===this.records.length);this.resetButton.disabled=this.resetting||!this.cursor&&!this.working;
        const progress=this.records.length?this.cursor/this.records.length:0;
        if(this.a.huge){this.$('count').textContent=`${this.cursor} / ${this.records.length} ${unit}`;this.$('instruction').textContent='手动移动记录 · 使用下方播放与重置按钮';this.$('progress').style.width=progress*100+'%';this.$('speed-unit').textContent=unit+'/秒';}
        else{this.$('step-label').textContent='手动移动';this.$('step-count').textContent=`${this.cursor} / ${this.records.length}`;this.$('instruction-title').textContent='手动移动记录';this.$('instruction-detail').textContent='共用下方播放、重置和速度控制；每次操作自动保存。';this.$('move-token').textContent='—';this.$('progress-fill').style.width=progress*100+'%';this.$('progress-fill').parentElement.setAttribute('aria-valuenow',String(Math.round(progress*100)));this.$('net-next').disabled=this.next.disabled;this.$('net-next').textContent=parallel?'下一组':'下一步';this.$('net-run').disabled=this.runButton.disabled;this.$('net-run').textContent=this.runButton.textContent;this.$('net-reset').disabled=this.resetButton.disabled;this.$('speed-value').textContent=this.speed()+' '+unit+'/秒';this.$('speed-number-unit').textContent=unit+'/秒';}
      }this.draw();}

    draw(){const a=this.a;if(!a.model())return;const {w,h}=this.layout();if(!w||!h)return;const c=this.canvas,dpr=Math.min(2,devicePixelRatio||1);c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);c.style.width=w+'px';c.style.height=h+'px';const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);const v=a.view(),normals={前:[0,0,1],后:[0,0,-1],右:[1,0,0],左:[-1,0,0],上:[0,-1,0],下:[0,1,0]},labels=Object.entries(normals).map(([name,p])=>({name,p:transform(p,v)}));this.facing.textContent='当前可见：'+labels.filter(o=>o.p[2]>.1).sort((p,q)=>q.p[2]-p.p[2]).map(o=>o.name).join('、');
      if(this.stroke){ctx.beginPath();ctx.moveTo(this.stroke.x,this.stroke.y);ctx.lineTo(this.stroke.endX,this.stroke.endY);ctx.strokeStyle='#fff09a';ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke();}
      if(!this.$('manual-arrows').checked)return;const group=this.stroke?.move?[this.stroke.move]:this.pending||a.upcoming?.()||this.records[this.cursor];if(!group?.length)return;for(const move of group){const axis=axes.indexOf(move.axis),dims=a.model().dims,max=Math.max(...dims),s=(a.huge?Math.min(w*.29,115):90*(v.scale||1))/max,p=a.huge?700:900,cy=h*(a.huge?.5:max>12?.48:.49),coordinate=(2*move.layer-dims[axis]+1)*(axis===1?-1:1)*s,radius=Math.max(dims[(axis+1)%3],dims[(axis+2)%3])*s*1.17;
      const point=angle=>{const q=[0,0,0];q[axis]=coordinate;q[(axis+1)%3]=radius*Math.cos(angle);q[(axis+2)%3]=radius*Math.sin(angle);const r=transform(q,v),f=p/(p-r[2]);return [w/2+(a.huge?v.panX||0:0)+r[0]*f*(a.huge?v.scale||1:1),(a.huge||max>12)?cy+(a.huge?v.panY||0:0)+r[1]*f*(a.huge?v.scale||1:1):h/2+(r[1]+cy-h/2)*f,r[2]];};
      let start=0,best=-Infinity;for(let i=0;i<64;i++){const t=i*Math.PI/32,z=point(t)[2];if(z>best){best=z;start=t;}}const sign=(axis===1?-1:1)*Math.sign(move.turns),angle=Math.abs(move.turns)===2?Math.PI:Math.PI*.72;start-=sign*angle/2;const points=Array.from({length:49},(_,i)=>point(start+sign*angle*i/48));ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.strokeStyle='#0b1020';ctx.lineWidth=8;ctx.stroke();ctx.strokeStyle=['#ff7b92','#70ecc8','#a6baff'][axis];ctx.lineWidth=4;ctx.stroke();const tip=points.at(-1),prev=points.at(-3),direction=Math.atan2(tip[1]-prev[1],tip[0]-prev[0]);for(let head=0;head<Math.abs(move.turns);head++){const x=tip[0]-head*16*Math.cos(direction),y=tip[1]-head*16*Math.sin(direction);ctx.beginPath();ctx.moveTo(x,y);for(const delta of [2.6,-2.6])ctx.lineTo(x+15*Math.cos(direction+delta),y+15*Math.sin(direction+delta));ctx.closePath();ctx.fillStyle=ctx.strokeStyle;ctx.fill();}}
    }
  }
  ManualMotion.rotateView=rotateView;
  ManualMotion.pickCell=pickCell;
  const api={transform,inverse,ray,hit,gesture,rotateView,pickCell,ManualMotion};if(typeof module==='object')module.exports=api;root.ManualMotion=ManualMotion;
})(typeof window==='undefined'?globalThis:window);
