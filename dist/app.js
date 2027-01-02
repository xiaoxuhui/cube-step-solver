(() => {
  const {faces,names,describe}=CubeCore;
  const {CuboidModel}=Cuboid;
  const colors={w:{name:'白',hex:'#f3f4ef'},r:{name:'红',hex:'#ef5966'},g:{name:'绿',hex:'#43c99a'},y:{name:'黄',hex:'#f3d358'},o:{name:'橙',hex:'#f6984c'},b:{name:'蓝',hex:'#508aeb'},k:{name:'黑',hex:'#07090e'}};
  let model=new CuboidModel(),centers=['w','r','g','y','o','b'],stickers=[],ignoredColors='',selected='w',history=[],scrambleCount=null;
  let moves=[],steps=[],cursor=0,hasPlan=false,busy=false,animating=false,worker=null,job=0,timer=null;
  let playing=false,playEpoch=0,planStart=null,resetPending=false,solveStart=null;
  const largeView=new LargeCubeView();
  const netMotion=new NetMotion.NetTurnView();
  const isLarge=()=>Math.max(...model.dims)>12;
  let view={x:-25,y:-35,z:0,roll:0,scale:1};
  const $=id=>document.getElementById(id),cubeEl=$('cube'),net=$('net');
  let activeTurn=null;
  let activeStep=null;
  let formulaPanel=null,formulaLocked=false,manualMotion=null,savedManual=null;
  let faceDraftDirty=false;
  $('animation-enabled').checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const status=(text,kind='')=>{$('status').textContent=text;$('status').className='status '+kind;};
  const faceColor=face=>centers[faces.indexOf(face)];
  function encoded(){return model.pack(stickers.map(c=>c==='k'?'*':faces[centers.indexOf(c)]||'?').join(''),model.shapePath);}
  function fromPattern(text,keepIgnored=false){const state=model.unpack(text);model.setShape(state.path);stickers=[...state.colors].map(c=>c==='*'?'k':faceColor(c));if(!keepIgnored)ignoredColors='.'.repeat(stickers.length);}
  function restoreIgnored(value){ignoredColors=typeof value==='string'&&value.length===stickers.length&&/^[.wrgyob?]*$/.test(value)?value:'.'.repeat(stickers.length);}
  function rememberPaint(i,color,toggle=false,batch=null){const memory=batch||[...ignoredColors];if(color==='k'){if(stickers[i]==='k'&&toggle){stickers[i]=memory[i]&&memory[i]!=='.'?(memory[i]==='?'?null:memory[i]):faceColor(model.cells[i].face);memory[i]='.';}else{if(stickers[i]!=='k')memory[i]=stickers[i]??'?';stickers[i]='k';}}else{stickers[i]=color;memory[i]='.';}if(!batch)ignoredColors=memory.join('');}
  function rotateIgnored(group,path=model.shapePath){ignoredColors=model.unpack(model.applyGroup(model.pack(ignoredColors,path),group)).colors;}
  function paintCell(i,archive=false){if(busy||animating||playing||formulaLocked)return;if(archive&&selected!=='k')RouteLibrary.beforeLeave();rememberPaint(i,selected,selected==='k');retainHistory();if(selected==='k'){finishIgnoreEdit();status('忽略状态已切换；移动记录和播放位置保持不变，不新增路线。');}else{invalidate();status('填色已更新，完成后可以重新计算。');renderAll();}}
  function finishIgnoreEdit(){
    const rebase=(start,groups)=>{if(!start)return;let text=model.pack(stickers.map(c=>c??'?').join(''),model.shapePath),memory=model.pack(ignoredColors,model.shapePath);for(let i=groups.length-1;i>=0;i--){const inverse=model.inverseGroup(groups[i]);text=model.applyGroup(text,inverse);memory=model.applyGroup(memory,inverse);}const state=model.unpack(text);start.stickers=[...state.colors].map(c=>c==='?'?null:c);start.ignoredColors=model.unpack(memory).colors;if(model.shapeMode)start.shapePath=state.path;};
    rebase(planStart,steps.slice(0,cursor));if(formulaPanel?.result){rebase(formulaPanel.start,formulaPanel.steps.slice(0,formulaPanel.cursor).map(step=>step.moves));formulaPanel.render();}renderAll();
  }
  fromPattern(model.solved);
  function saveData(){return {centers,stickers,ignoredColors,dimensions:model.dims,...(model.shapeMode?{shapePath:model.shapePath}:{}),history,scrambleCount,manualJournal:manualMotion?.serialize()||savedManual,view,parallelEnabled:$('parallel-enabled').checked,animationEnabled:$('animation-enabled').checked,speed:Number($('run-speed').value),blackPercent:Number($('black-percent').value)};}
  function save(){try{RouteView.storage.setItem('cube-step-v1',JSON.stringify(saveData()));return true;}catch{return false;}}
  try{
    const v=JSON.parse(RouteView.storage.getItem('cube-step-v1'));
    if(v){const candidate=new CuboidModel(v.dimensions||[3,3,3]);
      if(v.centers?.length===6&&new Set(v.centers).size===6&&v.centers.every(c=>colors[c]&&c!=='k')&&v.stickers?.length===candidate.cells.length&&v.stickers.every(c=>c===null||colors[c])){
        candidate.setShape(v.shapePath||[]);model=candidate;centers=v.centers;stickers=v.stickers;restoreIgnored(v.ignoredColors);history=null;savedManual=v.manualJournal;if(v.view&&[v.view.x,v.view.y,v.view.z,v.view.scale].every(Number.isFinite)&&v.view.scale>=.65&&v.view.scale<=1.3)view={...v.view,roll:Number.isFinite(v.view.roll)?v.view.roll:0};
        if(Array.isArray(v.history)&&model.knownSolution(encoded(),v.history)!==null)history=v.history;
        if(Number.isInteger(v.scrambleCount)&&v.scrambleCount>=0&&v.scrambleCount<=10000)scrambleCount=v.scrambleCount;
        if(Number.isInteger(v.blackPercent)&&v.blackPercent>=0&&v.blackPercent<=100)$('black-percent').value=v.blackPercent;
        if(Number.isFinite(v.speed)&&v.speed>=.5&&v.speed<=Playback.MAX_SPEED)$('run-speed').value=v.speed;
        if(typeof v.animationEnabled==='boolean')$('animation-enabled').checked=v.animationEnabled;
        if(typeof v.parallelEnabled==='boolean')$('parallel-enabled').checked=v.parallelEnabled;
      }
    }
  }catch{}
  function snapshot(){return {stickers:[...stickers],ignoredColors,...(model.shapeMode?{shapePath:model.shapePath}:{}),history:history?history.map(m=>({...m})):null};}
  function invalidate(keepFormula=false,keepManual=false){playing=false;playEpoch++;planStart=null;resetPending=false;moves=[];steps=[];cursor=0;hasPlan=false;$('solver-method').textContent='';if(!keepManual)manualMotion?.clear(false);if(!keepFormula)formulaPanel?.clear();updateSteps();}
  function retainHistory(){if(history&&model.knownSolution(encoded(),history)===null)history=null;}
  function appendHistory(move){
    if(!history)return;
    const m=model.normalize(move),last=history[history.length-1];
    if(last&&last.axis===m.axis&&last.layer===m.layer){const turns=(last.turns+m.turns+8)%4;history.pop();if(turns)history.push({...m,turns:turns===3?-1:turns});}
    else history.push(m);
    if(history.length>10000)history=null;
  }
  function renderPalette(){
    net.dataset.ignorePaint=String(selected==='k');
    for(const container of [$('palette'),$('scene-palette')].filter(Boolean)){
    container.replaceChildren();
    for(const [key,color]of Object.entries(colors)){
      const count=stickers.filter(c=>c===key).length,b=document.createElement('button');
      const face=faces[centers.indexOf(key)],limit=face?model.shapes[face][0]*model.shapes[face][1]:0;
      const stacked=limit>=1000||(key==='k'&&count>=1000);
      const countText=stacked?`<span>${count}</span><span>${key==='k'?'忽略':'/ '+limit}</span>`:key==='k'?count+' 忽略':count+' / '+limit;
      b.className='paint';b.setAttribute('aria-pressed',String(selected===key));b.setAttribute('aria-label',`${color.name}色，已填 ${count} 格`);
      b.innerHTML=`<span class="paint-swatch" style="background:${color.hex}"></span><span>${key==='k'?'忽略颜色':color.name}</span><span class="paint-count ${stacked?'stack':''} ${key!=='k'&&count>limit?'over':''}">${countText}</span>`;
      b.disabled=busy||animating||playing||formulaLocked;b.onclick=()=>{selected=key;renderPalette();};container.append(b);
    }
    }
  }
  function renderNet(){
    if(model.shapeMode){CuboidShapeView.renderNet({net,model,stickers,colors,disabled:busy||animating||playing||formulaLocked,onPaint:paintCell});return;}
    if(isLarge()){
      largeView.renderNet({net,model,stickers,colors,disabled:busy||animating||playing||formulaLocked,onPaint:paintCell});return;
    }
    net.className='net';net.style.display='grid';
    net.replaceChildren();const [X,,Z]=model.dims;
    net.style.gridTemplateColumns=`${Z}fr ${X}fr ${Z}fr ${X}fr`;
    net.style.minWidth=Math.max(288,2*(X+Z)*20+36)+'px';net.style.maxWidth=Math.max(510,2*(X+Z)*20+36)+'px';
    faces.forEach(face=>{
      const wrap=document.createElement('div');wrap.className='face';wrap.dataset.face=face;
      const title=document.createElement('div');title.className='face-title';title.textContent=`${names[face]} ${face}`;
      const grid=document.createElement('div');grid.className='face-grid';const [rows,cols]=model.shapes[face];grid.style.gridTemplateColumns=`repeat(${cols},minmax(0,1fr))`;
      for(let j=0;j<rows*cols;j++){
        const i=model.offsets[face]+j,g=model.cells[i],c=stickers[i],b=document.createElement('button');
        b.className='sticker'+(g.center?' center':'');b.style.background=colors[c]?.hex||'#323d50';b.dataset.cell=i;
        b.setAttribute('aria-label',`${names[face]}面 ${g.row+1}行 ${g.col+1}列，${colors[c]?.name||'未填'}${g.locked?'，正中心固定':''}`);
        b.disabled=g.locked||busy||animating||playing||formulaLocked;b.textContent=FixedText.textAt('normal|'+model.dims.join('x'),{point:g.p.map((v,a)=>v+g.n[a]),normal:g.n},g.center?face:'');if(c==='k')b.style.color='#c7d0e5';
        b.onclick=()=>paintCell(i);grid.append(b);
      }
      wrap.append(title,grid);net.append(wrap);
    });
  }
  function renderCube(){
    FixedText.update('normal');
    if(model.shapeMode){cubeEl.replaceChildren();CuboidShapeView.renderScene({scene:$('scene'),cube:cubeEl,model,stickers,colors,view});manualMotion?.draw();return;}
    $('scene').querySelector('#shape-preview')?.remove();
    if(isLarge()){cubeEl.replaceChildren();largeView.renderScene({scene:$('scene'),cube:cubeEl,model,stickers,colors,view,refreshTextures:true});return;}
    cubeEl.hidden=false;$('scene').querySelector('#large-preview')?.remove();
    cubeEl.replaceChildren();const size=180/Math.max(...model.dims);
    model.cells.forEach((g,i)=>{
      const p=g.p.map((v,a)=>(v+g.n[a])*size/2),el=document.createElement('div');el.className='tile';
      el.style.cssText=`width:${size*.95}px;height:${size*.95}px;left:${-size*.475}px;top:${-size*.475}px;font-size:${Math.max(10,size*.32)}px;background:${colors[stickers[i]]?.hex||'#323d50'};transform:translate3d(${p[0]}px,${-p[1]}px,${p[2]}px) ${g.rot}`;
      el.dataset.cell=i;el.dataset.face=g.face;el.dataset.index=g.index;

      cubeEl.append(el);
    });applyView();
  }
  function applyView(){manualMotion?.draw();FixedText.update('normal');if(model.shapeMode){CuboidShapeView.renderScene({scene:$('scene'),cube:cubeEl,model,stickers,colors,view,rotation:activeTurn});return;}if(isLarge()){largeView.renderScene({scene:$('scene'),cube:cubeEl,model,stickers,colors,view,rotation:activeTurn});return;}cubeEl.style.transform=`rotateZ(${view.roll||0}deg) rotateX(${view.x}deg) rotateY(${view.y}deg) rotateZ(${view.z}deg) scale(${view.scale})`;}
  function moveInfo(move){return typeof move==='string'?{...describe(move),token:move}:model.describe(move);}
  function makeSteps(list){return $('parallel-enabled').checked?model.parallelGroups(list):list.map(move=>[move]);}
  function stepInfo(group){
    if(!$('parallel-enabled').checked||!hasPlan)return moveInfo(group[0]);
    const list=model.normalizeGroup(group),axis=list[0].axis,details=list.map(move=>model.describe(move));
    return {token:axis+'∥',title:`${axis} 轴 · 并行 ${list.length} 层`,detail:details.slice(0,3).map(info=>`第 ${info.layer+1} 层 ${Math.abs(info.turns)===2?'180°':info.turns<0?'逆时针 90°':'顺时针 90°'}`).join('；')+(list.length>3?`；其余 ${list.length-3} 层见下方明细。`:'。正对'+{X:'右',Y:'上',Z:'前'}[axis]+'侧观察。')};
  }
  function updateSteps(){
    const parallel=$('parallel-enabled').checked,unit=parallel?'组':'步';
    if(!animating){$('net-process-label').textContent=hasPlan?`展开图运行：已执行 ${cursor} / ${steps.length} ${unit}`:'展开图与三维视图同步显示每一步。';$('net-process-value').textContent='';$('net-process-fill').style.transform=`scaleX(${hasPlan?(steps.length?cursor/steps.length:1):0})`;}
    $('scramble-info').textContent=scrambleCount===null?'每次随机生成时，转法和打乱步数都会随机。':`最近一次生成：随机打乱 ${scrambleCount} 步。还原步数以计算结果为准。`;
    const complete=hasPlan&&cursor===steps.length,goalMet=complete&&model.isSolved(encoded());
    $('step-label').textContent=hasPlan?(complete?(goalMet?'还原完成':'步骤已执行完'):`下一${unit} · 第 ${cursor+1} ${unit}`):'等待计算';$('step-count').textContent=`${cursor} / ${steps.length}${parallel?' 组':''}`;
    const current=animating&&activeStep?activeStep:hasPlan&&!complete?steps[cursor]:null;
    const info=current?stepInfo(current):null;$('move-token').textContent=goalMet?'✓':info?.token||'—';
    $('move-token').style.fontSize=(info?.token?.length||0)>=4?'20px':'28px';
    $('instruction-title').textContent=info?.title||(complete?(goalMet?(stickers.includes('k')?'非黑色格子已归位':'六面已经归位'):'当前颜色尚未归位'):'准备好你的魔方');
    $('instruction-detail').textContent=info?.detail||(complete?(goalMet?(stickers.includes('k')?'黑色格子不参与完成判断。你可以返回上一步复习。':'已完成全部步骤。你可以返回上一步复习。'):'忽略颜色已调整，原步骤和移动位置保留；需要时可重新计算还原。'):'填写六面颜色后，点击“计算还原步骤”。');
    $('parallel-count').textContent=hasPlan?`${parallel?'并行执行':'逐层执行'}：共 ${steps.reduce((n,group)=>n+group.length,0)} 次层转动，原方案 ${moves.length} 步。`:(parallel?'并行模式：同轴不同层可在一组内同时转动。':'');
    $('parallel-group-details').hidden=!(parallel&&current&&current.length>1);$('parallel-layer-list').textContent=current?model.normalizeGroup(current).map(move=>model.describe(move).title).join('\n'):'';
    const percent=hasPlan?(steps.length?cursor/steps.length*100:100):0;$('progress-fill').style.width=percent+'%';document.querySelector('.progress').setAttribute('aria-valuenow',String(Math.round(percent)));
    $('prev').disabled=!hasPlan||cursor===0||busy||animating||playing;$('prev').textContent=parallel?'上一组':'上一步';$('next').disabled=!hasPlan||complete||busy||animating||playing;$('next').textContent=complete?(goalMet?'已完成还原':'步骤已完成'):animating?'正在转动…':parallel?'执行下一组':'执行下一步';
    $('run').textContent=playing?'暂停':'运行';$('run').disabled=busy||!hasPlan||complete||(!playing&&animating);$('reset-run').disabled=!planStart||busy;
    $('net-run').textContent=$('run').textContent;$('net-run').disabled=$('run').disabled;$('net-next').textContent=parallel?'下一组':'下一步';$('net-next').disabled=$('next').disabled;$('net-reset').disabled=$('reset-run').disabled;
    $('speed-value').textContent=$('run-speed').value+' '+unit+'/秒';$('speed-number-unit').textContent=unit+'/秒';
    if(document.activeElement!==$('run-speed-number'))$('run-speed-number').value=$('run-speed').value;
    for(const id of ['solve','solve-parallel','parallel-enabled','demo','random-black','all-black','black-percent','clear','mask-empty','apply-size','size-x','size-y','size-z','manual-apply','manual-axis','manual-layer','manual-turn','input-face','face-input','read-face','apply-face'])$(id).disabled=busy||animating||playing||formulaLocked;
    $('solve').textContent=busy?'正在计算…':'计算还原步骤';document.querySelectorAll('#centers select').forEach(el=>el.disabled=busy||animating||playing||formulaLocked);
    manualMotion?.update();
    const formula=formulaPanel?.summary();if(formula&&!animating){$('net-process-label').textContent=`公式展开图：${formula.label} · ${formula.cursor} / ${formula.total} ${formula.parallel?'组':'步'}`;$('net-process-fill').style.transform=`scaleX(${formula.total?formula.cursor/formula.total:1})`;}
  }
  function renderAll(){renderPalette();renderNet();renderCube();updateSteps();return save();}
  function renderCenters(){
    $('centers').replaceChildren();faces.forEach((face,i)=>{
      const label=document.createElement('label');label.textContent=`${names[face]}面 ${face}`;const sel=document.createElement('select');sel.setAttribute('aria-label',`${names[face]}面目标颜色`);
      Object.entries(colors).filter(([k])=>k!=='k').forEach(([k,v])=>{const opt=document.createElement('option');opt.value=k;opt.textContent=v.name;sel.append(opt);});sel.value=centers[i];
      sel.onchange=()=>{const old=centers[i],other=centers.indexOf(sel.value),next=sel.value;centers[i]=next;centers[other]=old;stickers=stickers.map(c=>c===old?next:c===next?old:c);ignoredColors=[...ignoredColors].map(c=>c===old?next:c===next?old:c).join('');invalidate();renderCenters();renderAll();status('目标配色已调整；请对照实物检查其余方格。');};label.append(sel);$('centers').append(label);
    });
  }
  function renderManual(){
    const axis=$('manual-axis').value,ai=model.axisIndex(axis),layer=$('manual-layer');layer.replaceChildren();
    const [min,max]=model.layerRange(axis);for(let i=min;i<=max;i++){const o=document.createElement('option');o.value=i;o.textContent=`第 ${i+1} 层（从${['左','下','后'][ai]}数）`;layer.append(o);}
    for(const opt of $('manual-turn').options)opt.disabled=opt.value!=='2'&&!model.canQuarter(axis);if(!model.canQuarter(axis))$('manual-turn').value='2';
    $('manual-hint').textContent=`正对${['右','上','前'][ai]}侧观察旋转方向。${model.canQuarter(axis)?(model.square(axis)?'此轴允许 90° 和 180°。':'截面边长差为非零偶数，允许 90° 形变和 180°。'):'截面边长差为奇数，仅允许 180°。'}${model.classic?'第 2 层为中间层，中心格也会随层移动。':''}`;
  }
  function renderSize(){
    model.dims.forEach((n,i)=>$('size-'+['x','y','z'][i]).value=n);$('size-tag').textContent=model.dims.join(' × ');
    $('solver-scope').textContent=model.classic||model.pocket?'二阶、三阶支持任意合法填色求解。':'此尺寸使用置换搜索和化简求解；复杂随机状态会使用打乱记录构造可验证的解。复杂自填状态可能超出搜索范围。';
    $('preview-hint').textContent=model.shapeMode?'已启用长方体形变：转轴外的两个格数相差为偶数时，可转 90°；拖动查看形状。':isLarge()?'拖动查看各面 · 按真实格数绘制，缩小时平滑显示':'拖动查看各面 · 滚轮缩放';
    document.querySelector('.orientation').textContent=isLarge()?'大尺寸按单面填写。先选一个面，行从上向下、列从左向右；可缩放、滚动，或按行列精确填色。':(model.shapeMode?'形变时显示六个方向的实际投影，空隙表示没有可见贴纸。':'')+'展开方向：前面居中，上、下分别在前面的上方和下方；背面在右面右侧。按展开图方向填写。';
    $('paint-hint').textContent='先选颜色，再点方格，也可以输入颜色。'+(model.fixedCenters?'奇数阶正中心的位置固定，但颜色仍可重新填写；目标配色单独设置。':'偶数阶没有固定正中心，所有格子均可填写。')+'选择忽略颜色后，点击变黑，再点恢复原色。';renderManual();readFace();formulaPanel?.bind(window.CubeNormalFormulaAdapter);
  }
  function readFace(){
    const face=$('input-face').value,[rows,cols]=model.shapes[face],offset=model.offsets[face];
    $('face-input-shape').textContent=`${names[face]}面：${rows} 行 × ${cols} 列，共 ${rows*cols} 格。`;
    $('face-input').value=ColorInput.formatFace(stickers.slice(offset,offset+rows*cols),cols);$('face-input-status').textContent='';faceDraftDirty=false;
  }
  $('input-face').onchange=readFace;$('read-face').onclick=readFace;
  $('face-input').oninput=()=>faceDraftDirty=true;
  $('manual-colors').ontoggle=()=>{if($('manual-colors').open&&!faceDraftDirty)readFace();};
  $('apply-face').onclick=()=>{
    const face=$('input-face').value,[rows,cols]=model.shapes[face],offset=model.offsets[face];
    let entered;try{
      entered=ColorInput.parseFace($('face-input').value,rows*cols);
      for(let j=0;j<entered.length;j++)if(model.cells[offset+j].locked&&entered[j]!==stickers[offset+j]&&entered[j]!=='k')throw Error('奇数阶正中心固定，请保留当前中心颜色或使用黑色忽略。');
    }catch(error){$('face-input-status').textContent=error.message;$('face-input-status').className='error';return;}
    const memory=[...ignoredColors];for(let j=0;j<entered.length;j++)rememberPaint(offset+j,entered[j],false,memory);ignoredColors=memory.join('');
    retainHistory();invalidate();faceDraftDirty=false;if(isLarge())largeView.face=face;renderAll();
    $('face-input-status').textContent=`${names[face]}面已应用 ${entered.length} 格。`;$('face-input-status').className='success';status('手动颜色已应用，可以继续填写其他面或计算还原步骤。');
  };
  $('apply-size').onclick=()=>{
    let next;try{
      const dims=['x','y','z'].map(a=>HugeCube.quantity($('size-'+a).value));
      HugeCube.dimensions(dims);
      if(HugeCubeApp.requires(dims)){invalidate();HugeCubeApp.open(dims,{centers:[...centers],prefs:{parallel:$('parallel-enabled').checked,speed:Number($('run-speed').value),animation:$('animation-enabled').checked}});return;}
      next=new CuboidModel(dims);
    }catch(e){if(HugeCubeApp.active)HugeCubeApp.showError(e.message);else status(e.message,'error');return;}
    HugeCubeApp.close();
    model=next;history=[];scrambleCount=null;fromPattern(model.solved);invalidate();renderSize();renderAll();status(`已应用 ${model.dims.join(' × ')}，可以随机打乱或填写颜色。`);
  };
  $('fill-max-size').onclick=()=>{if($('apply-size').disabled)return;for(const a of ['x','y','z'])$('size-'+a).value=HugeCube.MAX_DIMENSION;$('apply-size').onclick();};
  $('manual-axis').onchange=renderManual;
  function ensureWorker(){
    if(worker)return;
    worker=new Worker('solver-worker.js?v=solidfaces2');worker.onmessage=({data})=>{
      if(data.id!==job)return;if(data.kind==='progress'){status(data.message);return;}if(data.kind==='error'){workerError(data.message);return;}
      if(data.kind==='scramble'){
        fromPattern(data.state);history=data.moves;scrambleCount=data.moves.length;finishSolve();renderAll();status(`本次随机打乱 ${scrambleCount} 步。可以涂黑后计算还原步骤。`);return;
      }
      moves=data.moves;steps=$('parallel-enabled').checked&&data.groups?data.groups:makeSteps(moves);cursor=0;hasPlan=true;planStart=solveStart;finishSolve();
      $('solver-method').textContent=`求解方式：${data.method||'已验证的解'}${data.baseline!==null&&data.baseline!==undefined?`，化简前 ${data.baseline} 步，结果 ${moves.length} 步`:''}。不要求最少步数。`;
      status($('parallel-enabled').checked?`找到 ${steps.length} 组并行还原方案（原方案 ${moves.length} 步）。上一组、下一组和运行均按组执行。`:`找到 ${moves.length} 步还原方案。可点击“运行”连续执行，或每次只走一步。`,'success');
    };worker.onerror=()=>workerError('求解器加载失败，请刷新后重试。');
  }
  $('demo').onclick=()=>{
    if(isLarge()){
      invalidate();busy=true;renderAll();status('正在后台生成随机魔方…');const id=++job;
      try{ensureWorker();timer=setTimeout(()=>workerError('生成超时，请重试。'),180000);worker.postMessage({id,action:'scramble',dimensions:model.dims});}catch{workerError('无法启动随机生成器，请刷新后重试。');}return;
    }
    if(model.classic){scrambleCount=model.randomScrambleLength();const c=new Cube();let last='';for(let i=0;i<scrambleCount;i++){let f;do{f=faces[Math.floor(Math.random()*6)];}while(f===last);last=f;c.move(f+['',"'",'2'][Math.floor(Math.random()*3)]);}fromPattern(c.asString());history=null;}
    else{const result=model.scramble();fromPattern(result.state);history=result.moves;scrambleCount=result.moves.length;}
    invalidate();renderAll();status(`本次随机打乱 ${scrambleCount} 步。可再点“随机涂黑”，然后计算还原步骤。`);
  };
  $('random-black').onclick=()=>{
    const percent=Number($('black-percent').value);if($('black-percent').value.trim()===''||!Number.isInteger(percent)||percent<0||percent>100){status('涂黑比例必须是 0 到 100 的整数。','error');return;}
    const eligible=model.cells.map((g,i)=>i).filter(i=>!model.cells[i].locked&&stickers[i]!==null),count=Math.round(eligible.length*percent/100);
    for(let i=eligible.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[eligible[i],eligible[j]]=[eligible[j],eligible[i]];}
    const memory=[...ignoredColors];let added=0;for(const i of eligible.slice(0,count)){if(stickers[i]!=='k')added++;rememberPaint(i,'k',false,memory);}ignoredColors=memory.join('');
    finishIgnoreEdit();status(`随机选取 ${count} 格，本次新增 ${added} 个黑格；其余颜色保留。`);
  };
  $('black-percent').onchange=save;
  $('all-black').onclick=()=>{const memory=[...ignoredColors];for(let i=0;i<stickers.length;i++)rememberPaint(i,'k',false,memory);ignoredColors=memory.join('');finishIgnoreEdit();status('所有格子已涂黑；选择“忽略颜色”再点格子可恢复涂黑前的颜色。','success');};
  $('clear').onclick=()=>{stickers=model.cells.map(()=>null);ignoredColors='.'.repeat(stickers.length);history=null;scrambleCount=null;invalidate();renderAll();status('已清空全部方格，包含中心格；目标配色保留。');};
  $('mask-empty').onclick=()=>{const memory=[...ignoredColors];for(let i=0;i<stickers.length;i++)if(stickers[i]===null)rememberPaint(i,'k',false,memory);ignoredColors=memory.join('');finishIgnoreEdit();status('未填格已涂黑；计算时只要求非黑色格子归位。');};
  function finishSolve(){clearTimeout(timer);timer=null;busy=false;renderPalette();renderNet();updateSteps();}
  function workerError(message){finishSolve();worker?.terminate();worker=null;status(message,'error');}
  $('solve').onclick=()=>{
    try{model.validate(encoded());}catch(e){status(e.message,'error');return;}
    invalidate();solveStart=snapshot();if(model.isSolved(encoded())){hasPlan=true;planStart=solveStart;updateSteps();status(stickers.includes('k')?'非黑色格子已经还原，黑色格子忽略，不需要转动。':'这个魔方已经还原，不需要转动。','success');return;}
    if(location.protocol==='file:'){status('请通过本地启动器或网站打开，浏览器直接打开文件不支持后台求解。','error');return;}
    busy=true;renderPalette();renderNet();updateSteps();status('正在计算还原步骤…');const id=++job;
    try{
      ensureWorker();timer=setTimeout(()=>workerError('计算超时，请重新核对输入后再试。'),180000);worker.postMessage({id,text:encoded(),dimensions:model.dims,history,parallel:$('parallel-enabled').checked});
    }catch{workerError('浏览器无法启动求解器，请通过现代浏览器打开网站。');}
  };
  $('solve-parallel').onclick=()=>{$('parallel-enabled').checked=true;save();return $('solve').onclick();};
  async function animateStep(step,options={}){
    const groupMoves=model.normalizeGroup(step),text=encoded(),infos=groupMoves.map(move=>model.describe(move)),animate=(options.animate??$('animation-enabled').checked)&&Playback.animate(options.speed??Number($('run-speed').value));
    if(!groupMoves.length)return;
    if(animate&&isLarge()&&!model.shapeMode){
      const affected=NetMotion.planTransfers(model,groupMoves).faces;
      if(!affected.has(largeView.face))largeView.face=[...affected][0]||largeView.face;
    }
    animating=true;activeStep=step;renderPalette();renderNet();updateSteps();
    const duration=Math.min(650,800/(options.speed??Number($('run-speed').value)));
    const groups=[];
    if(!isLarge()&&!model.shapeMode){
      const tiles=[...cubeEl.querySelectorAll('.tile')],ai=model.axisIndex(infos[0].axis);
      for(const info of infos){const group=document.createElement('div');group.className='turn-layer';group.dataset.layer=info.layer;cubeEl.append(group);for(const el of tiles)if(model.cells[Number(el.dataset.cell)].p[ai]===info.coordinate)group.append(el);groups.push(group);}
    }
    if(animate){
      if(!model.shapeMode)netMotion.begin({net,model,move:groupMoves,stickers,colors,largeFace:isLarge()?largeView.face:null});
      $('net-process-label').textContent=`展开图运行：${stepInfo(step).title}`;
      try{await new Promise((resolve,reject)=>{
        let started=null;const turns=infos.map(info=>({axis:info.axis,coordinate:info.coordinate,angle:0}));if(isLarge()||model.shapeMode)activeTurn=turns.length===1?turns[0]:turns;
        function frame(now){try{
          if(started===null)started=now;const t=Math.min(1,(now-started)/duration),eased=.5-.5*Math.cos(Math.PI*t);
          if(activeTurn){turns.forEach((turn,i)=>turn.angle=infos[i].css*eased);applyView();}else groups.forEach((group,i)=>group.style.transform=`rotate${infos[i].axis}(${infos[i].css*eased}deg)`);
          netMotion.frame(eased);$('net-process-value').textContent=Math.round(t*100)+'%';$('net-process-fill').style.transform=`scaleX(${t})`;
          if(t<1)requestAnimationFrame(frame);else resolve();
        }catch(error){reject(error);}}
        requestAnimationFrame(frame);
      });}finally{netMotion.finish();activeTurn=null;}
    }
    rotateIgnored(groupMoves);fromPattern(model.applyGroup(text,groupMoves),true);for(const move of groupMoves)appendHistory(move);animating=false;activeStep=null;
  }
  const animateMove=move=>animateStep([move]);
  function pauseRun(){playing=false;playEpoch++;renderPalette();if(!animating)renderNet();updateSteps();}
  function restoreRun(){if(!planStart)return;playing=false;playEpoch++;resetPending=false;model.setShape(planStart.shapePath||[]);stickers=[...planStart.stickers];restoreIgnored(planStart.ignoredColors);history=planStart.history?planStart.history.map(m=>({...m})):null;cursor=0;renderAll();status('已重置本次运行，恢复计算前的魔方。');}
  async function stepForward(){
    if(animating||busy||!hasPlan||cursor>=steps.length)return;
    await animateStep(steps[cursor]);cursor++;
    if(resetPending){restoreRun();return;}
    if(cursor===steps.length){playing=false;playEpoch++;status(model.isSolved(encoded())?(stickers.includes('k')?'还原完成！所有非黑色格子都已归位，黑色格子忽略。':'还原完成！六个面都已同色。'):'原步骤已执行完；当前颜色尚未归位，可重新计算。',model.isSolved(encoded())?'success':'');}
    renderAll();
  }
  $('next').onclick=()=>{if(!playing)return stepForward();};
  $('prev').onclick=async()=>{if(animating||busy||playing||!hasPlan||cursor===0)return;await animateStep(model.inverseGroup(steps[cursor-1]));cursor--;if(resetPending){restoreRun();return;}renderAll();status($('parallel-enabled').checked?'已返回上一组，可以再次执行。':'已返回上一步，可以再次执行。');};
  $('run').onclick=async()=>{
    if(playing){pauseRun();status('已暂停，当前转动完成后停止。');return;}
    if(busy||animating||!hasPlan||cursor>=steps.length)return;
    playing=true;const epoch=++playEpoch;renderAll();status('正在连续运行，可随时暂停或调整速度。');
    let nextStepAt=performance.now();
    while(playing&&epoch===playEpoch&&cursor<steps.length){
      const now=performance.now(),interval=1000/Number($('run-speed').value);
      if(now<nextStepAt){await new Promise(resolve=>setTimeout(resolve,Math.min(16,nextStepAt-now)));continue;}
      if($('animation-enabled').checked&&Playback.animate($('run-speed').value)){await stepForward();nextStepAt=now+interval;}
      else{
        const wanted=Playback.count($('run-speed').value,now,nextStepAt,steps.length-cursor),deadline=performance.now()+Playback.FRAME_MS;let count=0,state=encoded();
        while(count<wanted){const group=steps[cursor++];rotateIgnored(group,model.unpack(state).path);state=model.applyGroup(state,group);for(const move of group)appendHistory(move);count++;if(performance.now()>=deadline)break;}
        fromPattern(state,true);nextStepAt+=count*interval;if(nextStepAt<now-250)nextStepAt=now-250;
        if(cursor===steps.length){playing=false;playEpoch++;status(model.isSolved(encoded())?(stickers.includes('k')?'还原完成！所有非黑色格子都已归位，黑色格子忽略。':'还原完成！六个面都已同色。'):'原步骤已执行完；当前颜色尚未归位，可重新计算。',model.isSolved(encoded())?'success':'');}
        renderAll();await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    if(epoch===playEpoch){playing=false;renderAll();}
  };
  $('reset-run').onclick=()=>{if(!planStart)return;pauseRun();if(animating){resetPending=true;status('当前转动完成后重置本次运行。');}else restoreRun();};
  $('net-run').onclick=()=>$('run').onclick();$('net-next').onclick=()=>$('next').onclick();$('net-reset').onclick=()=>$('reset-run').onclick();
  $('run-speed').oninput=()=>{$('speed-value').textContent=$('run-speed').value+($('parallel-enabled').checked?' 组/秒':' 步/秒');$('run-speed-number').value=$('run-speed').value;save();};
  $('run-speed-number').onchange=()=>{
    const value=Number($('run-speed-number').value);
    if(!Number.isFinite(value)||value<.5||value>Playback.MAX_SPEED){$('run-speed-number').value=$('run-speed').value;status('速度需在 0.5 到 9,007,199,254,740,991 之间，也可点不限速。','error');return;}
    $('run-speed').value=Math.round(value*2)/2;$('run-speed').dispatchEvent(new Event('input'));
  };
  $('animation-enabled').onchange=save;
  $('parallel-enabled').onchange=()=>{
    if(hasPlan){
      if(cursor===0)steps=makeSteps(moves);
      else{const done=makeSteps(steps.slice(0,cursor).flat()),remaining=makeSteps(steps.slice(cursor).flat());steps=[...done,...remaining];cursor=done.length;}
      renderAll();status($('parallel-enabled').checked?'已开启并行还原，当前状态保留；后续上一步、下一步和运行均按组执行。':'已关闭并行还原，当前状态保留；每一步只转动一层。');
    }else{updateSteps();save();}
  };
  $('manual-apply').onclick=async()=>{
    try{model.validate(encoded());}catch(e){status(e.message,'error');return;}
    const axis=$('manual-axis').value,layer=Number($('manual-layer').value),turn=$('manual-turn').value;
    const move={axis,layer,turns:turn==='2'?2:turn==="'"?-1:1};
    invalidate();await animateMove(move);renderAll();status(`已执行 ${moveInfo(move).title}。可以重新计算还原方案。`);
  };
  $('home-view').onclick=()=>{view={x:-25,y:-35,z:0,roll:0,scale:1};applyView();save();};document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view[b.dataset.view.toLowerCase()]+=90;applyView();save();});
  let pointer=null;$('scene').onpointerdown=e=>{pointer={id:e.pointerId,x:e.clientX,y:e.clientY};$('scene').setPointerCapture(e.pointerId);};
  $('scene').onpointermove=e=>{if(!pointer||pointer.id!==e.pointerId)return;view=ManualMotion.rotateView(ManualMotion.rotateView(view,'Y',(e.clientX-pointer.x)*.5),'X',-(e.clientY-pointer.y)*.5);pointer={id:e.pointerId,x:e.clientX,y:e.clientY};applyView();};
  $('scene').onpointerup=$('scene').onpointercancel=()=>{pointer=null;save();};
  $('scene').addEventListener('wheel',e=>{e.preventDefault();view.scale=Math.max(.65,Math.min(1.3,view.scale-e.deltaY*.001));applyView();save();},{passive:false});
  formulaPanel=new FormulaPanel($('formula-panel'));window.cubeFormulaPanel=formulaPanel;
  window.CubeNormalFormulaAdapter={running:()=>busy||animating||playing,ui:{actions:$('solve').closest('.solve-actions'),body:$('normal-playback'),status:$('status')},dimensions:()=>model.dims,model:()=>model,validate:()=>{if(busy||playing||animating)throw Error('请先暂停当前运行。');model.validate(encoded());},input:()=>({text:encoded(),dimensions:model.dims,history}),snapshot,restore:data=>{model.setShape(data.shapePath||[]);stickers=[...data.stickers];restoreIgnored(data.ignoredColors);history=data.history?data.history.map(m=>({...m})):null;},enter:()=>invalidate(true),active:on=>{manualMotion?.place(on?$('formula-panel').querySelector('.step-top'):undefined);$('normal-playback').hidden=on;$('status').hidden=on;$('formula-status').hidden=!on;document.querySelector('.net-view-controls').hidden=on;},lock:on=>{const changed=formulaLocked!==on;formulaLocked=on;if(changed&&!animating){renderPalette();renderNet();}updateSteps();},refresh:renderAll,turn:animateStep,isSolved:()=>model.isSolved(encoded()),apply:groups=>{const deadline=performance.now()+Playback.FRAME_MS;let state=encoded(),executed=0;for(const group of groups){if(model.isSolved(state))break;rotateIgnored(group,model.unpack(state).path);state=model.applyGroup(state,group);executed++;for(const m of group)appendHistory(m);if(performance.now()>=deadline)break;}fromPattern(state,true);renderAll();return executed;},speed:()=>Number($('run-speed').value),animation:()=>$('animation-enabled').checked};
  async function rewindManual(groups){let state=encoded();for(let i=0;i<groups.length;i++){rotateIgnored(groups[i],model.unpack(state).path);state=model.applyGroup(state,groups[i]);if(i%25===24)await new Promise(resolve=>setTimeout(resolve,0));}fromPattern(state,true);for(const group of groups)for(const move of group)appendHistory(move);}
  manualMotion=new ManualMotion({prefix:'',anchor:$('normal-playback').querySelector('.step-top'),scene:$('scene'),paint:cell=>paintCell(model.offsets[cell.face]+cell.row*model.shapes[cell.face][1]+cell.col,true),model:()=>model,view:()=>view,setView:v=>{Object.assign(view,v);applyView();},hasPlan:()=>hasPlan||!!formulaPanel?.result,followRoute:()=>hasPlan?stepForward():formulaPanel.step(1),routeJournal:()=>hasPlan?{records:steps,cursor}:formulaPanel?.result?{records:formulaPanel.steps.map(s=>s.moves),cursor:formulaPanel.cursor}:manualMotion.serialize(),speed:()=>Number($('run-speed').value),apply:groups=>{const deadline=performance.now()+Playback.FRAME_MS;let state=encoded(),done=0;for(const group of groups){rotateIgnored(group,model.unpack(state).path);state=model.applyGroup(state,group);for(const m of group)appendHistory(m);done++;if(performance.now()>=deadline)break;}fromPattern(state,true);return done;},running:on=>{playing=on;playEpoch++;},rewind:rewindManual,locked:()=>busy||animating||playing||formulaLocked,validate:()=>model.validate(encoded()),before:()=>invalidate(false,true),turn:animateStep,refresh:renderAll,persist:save,upcoming:()=>activeStep||((formulaPanel?.result)?formulaPanel.steps[formulaPanel.cursor]?.moves:hasPlan?steps[cursor]:null)});
  FixedText.register({id:'normal',scene:$('scene'),controls:manualMotion.panel,settings:manualMotion.parameters,editorAfter:manualMotion.topTools,context:()=>'normal|'+model.dims.join('x'),active:()=>!HugeCubeApp.active&&(!window.SpecialPuzzleApp||SpecialPuzzleApp.type==='normal'),locked:()=>busy||animating||playing||formulaLocked,frame:()=>FixedText.cubeFrame(model,view,$('scene')),defaults:()=>FixedText.cubeDefaults(model),activate:()=>{manualMotion.setActive(false);manualMotion.setPaintActive(false);pointer=null;},refresh:renderAll});
  window.CubeNormalFormulaAdapter.loadPath=groups=>{if(busy||animating||playing||formulaLocked)throw Error('请先暂停运行，再加载路线。');const records=groups.map(g=>model.normalizeGroup(g));if(records.some(g=>!g.length))throw Error('路线包含空移动组。');invalidate();manualMotion.restore({records,cursor:0});renderAll();status('路线已按当前方向加载，使用原来的播放按钮执行。');};
  window.CubeNormalFormulaAdapter.useParallelJournal=j=>{if(busy||animating||playing||formulaLocked)throw Error('请先暂停运行。');const records=j.records.map(g=>model.normalizeGroup(g));invalidate();$('parallel-enabled').checked=true;manualMotion.restore({records,cursor:j.cursor});return renderAll();};
  RouteLibrary.register('normal',()=>{const snapshot=saveData(),journal=hasPlan?{records:steps,cursor}:formulaPanel?.result?{records:formulaPanel.steps.map(s=>s.moves),cursor:formulaPanel.cursor}:manualMotion.serialize();snapshot.manualJournal=journal.records.length?journal:Array.isArray(history)&&history.length?{records:history.map(m=>[model.normalize(m)]),cursor:history.length}:journal;return {snapshot,meaningful:hasPlan||snapshot.manualJournal.records.length>0||!model.isSolved(encoded())};});
  renderSize();manualMotion.restore(savedManual);renderCenters();renderAll();HugeCubeApp.restoreSaved();
})();
