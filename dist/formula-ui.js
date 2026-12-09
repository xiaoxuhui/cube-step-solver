(() => {
  class FormulaPanel{
    constructor(root){
      this.root=root;this.adapter=null;this.result=null;this.steps=[];this.cursor=0;this.start=null;this.busy=false;this.playing=false;this.animating=false;this.epoch=0;this.job=0;this.worker=null;this.resetPending=false;this.parallel=false;
      root.innerHTML=`<div id="formula-playback" hidden><div class="formula-step-card"><div class="step-top"><span id="formula-phase"></span><span id="formula-count"></span></div><p id="formula-instruction"></p><div class="progress" role="progressbar" aria-label="公式还原进度" aria-valuemin="0" aria-valuemax="100"><div id="formula-progress"></div></div><div class="step-buttons"><button id="formula-prev" class="secondary">上一步</button><button id="formula-next" class="primary">下一步</button></div><div class="run-buttons"><button id="formula-run" class="primary">运行公式</button><button id="formula-reset" class="secondary">重置公式运行</button></div><label class="speed-number-control">公式运行速度<input id="formula-speed" type="number" min="0.5" max="9007199254740991" step="0.5" value="4"><span id="formula-speed-unit">步/秒</span></label><label class="animation-control"><input id="formula-animation" type="checkbox" checked>显示公式转动动画</label><p class="run-help">三维图与展开图共用当前魔方。并行只合并同一阶段内连续同轴的转动。重置恢复本次公式计算前的状态。数字前缀表示单独第几层，例如 2R 是从右数第二层；Rw 表示右侧两层，3Uw 表示上方三层；x/y/z 是整体转动。</p></div><div id="formula-stages" class="formula-stages"></div></div>`;
      this.settings=document.createElement('div');this.settings.className='formula-settings';this.settings.hidden=true;const animationLabel=this.$('animation').closest('label'),help=animationLabel.nextElementSibling;this.settings.append(this.$('speed').closest('label'),animationLabel,help);root.append(this.settings);this.nativeSettings=null;
      this.launcher=document.createElement('div');this.launcher.className='formula-launcher';this.launcher.innerHTML=`<button id="formula-solve" class="primary formula-calc">计算公式还原步骤</button><button id="formula-parallel" class="secondary formula-calc">公式并行还原</button><label class="formula-algorithm-label">求解方法<select id="formula-algorithm" aria-label="公式求解方法"><option value="classic">原方法：二阶面先／三阶 CFOP／高阶降阶</option><option value="lbl">层先法：教程公式与六阶以上扩展</option></select></label><details class="restore-help"><summary>公式方法：<span id="formula-method"></span></summary><p id="formula-scope" class="hint"></p></details><p id="formula-status" class="status" role="status" aria-live="polite" hidden>选择公式还原后，在这里独立查看阶段和播放步骤。</p>`;
      document.getElementById('solve').closest('.solve-actions').after(this.launcher);this.formulaButtons=[this.$('solve'),this.$('parallel')];root.hidden=true;this.references=document.createElement('div');this.references.className='formula-references';this.$('scope').after(this.references);
      try{if(localStorage.getItem('cube-formula-method-v1')==='lbl')this.$('algorithm').value='lbl';}catch{}this.algorithmChoice=this.$('algorithm').value;this.$('algorithm').onchange=()=>{try{if(this.result)RouteLibrary.beforeLeave();try{localStorage.setItem('cube-formula-method-v1',this.$('algorithm').value);}catch{}this.algorithmChoice=this.$('algorithm').value;if(this.adapter)this.bind(this.adapter);}catch(error){this.$('algorithm').value=this.algorithmChoice;this.message(error.message,true);}};
      this.$('solve').onclick=()=>this.solve(false);this.$('parallel').onclick=()=>this.solve(true);this.$('next').onclick=()=>{if(!this.playing)this.step(1);};this.$('prev').onclick=()=>{if(!this.playing)this.step(-1);};this.$('run').onclick=()=>this.run();this.$('reset').onclick=()=>this.reset();
      this.$('speed').onchange=()=>{const value=Number(this.$('speed').value);if(!Number.isFinite(value)||value<.5||value>Playback.MAX_SPEED){this.$('speed').value=4;this.message('公式速度至少为 0.5，可使用不限速。',true);}};Playback.attach(this.$('speed'));
    }
    $(id){return document.getElementById('formula-'+id);}
    notation(actions){const lines=[];let last=null;for(const action of actions){const id=action.formulaId??null;if(!lines.length||id!==last){lines.push((action.formulaName?action.formulaName+'：':'')+action.token);}else lines[lines.length-1]+=' '+action.token;last=id;}return lines.join('\n');}

    message(text,error=false){this.$('status').textContent=text;this.$('status').className='status'+(error?' error':'');}
    bind(adapter){this.clear();this.adapter=adapter;this.place(adapter.ui);const dims=adapter.dimensions(),cube=dims.every(n=>n===dims[0]),n=dims[0];this.cubic=cube;
      this.$('method').textContent=cube?(n===1?'一阶 · 朝向公式':n===2?'二阶 · 面先法（Ortega）':n===3?'三阶 · CFOP':n>200?'高阶 · 三阶阶段（已降阶）':'高阶 · 降阶法'):'正方体专用';
      this.$('scope').textContent=!cube?'公式法用于 N×N×N；长方体可使用原来的还原计算。':n===1?'一阶只调整整体朝向，使用 x、y、z 记号。':n===2?'Ortega：先完成 D 面（不要求侧色对齐），再用 OLL 定向 U 面，最后 PBL 同时置换两层。每条公式按当前状态匹配。':n===3?'三阶按 Cross → F2L → OLL → PLL 分阶段。':n>200?'200 阶以上的按需模式目前只支持已完成降阶的外层状态；通用中心、合棱计算仍超出范围。':'4–200 阶按中心三循环 → 合棱 → 奇偶特例 → 三阶 CFOP 计算，按当前色块选择公式。复杂状态受计算预算限制；有黑格时需要完整可验证记录来补全忽略的颜色。';
      if(this.$('algorithm').value==='lbl'){this.$('method').textContent=cube?(n<4?n+'阶 · 层先法':n+'阶 · 逐层向外层先'):'层先法：需要正方体';this.$('scope').textContent=n===2?'先完成第一层与侧色，再定位顶角、逐角定向。第一层参考二阶教程；顶层为三阶角块公式的适配。':n===3?'依次完成底十字、底角、中层棱、顶十字、顶棱位置、顶角位置、最后逐角定向。换目标角只转顶层；扭转过程中下层可能暂变，完整配对结束后恢复。':'4–200 阶逐层从中心向外完成，再处理外围与角块。中心按实际条件匹配作者旧版插入式；翼棱使用三角换位。六阶以上按内片轨道扩展，非对角中心使用双内片推导；奇数正中棱另算，偶数不套中央中棱公式。完整公式后检查已完成的层与内圈。复杂状态受计算预算限制，200 阶以上暂不支持。';}
      this.renderReferences(n,cube);this.$('speed').value=adapter.speed?.()||4;this.$('animation').checked=adapter.animation?.()??true;this.render();
    }
    renderReferences(n,cube){
      this.references.replaceChildren();this.references.hidden=this.$('algorithm').value!=='lbl'||!cube;if(this.references.hidden)return;
      const refs=LayerRecipes.references,keys=n===2?['two','threeTop']:n===3?['three','threeMiddle','threeTop']:n===4?['four','fourMiddle','fourThird','fourTop','fourTable']:['five','fiveTable','fiveTriangle'],intro=document.createElement('p');intro.className='hint';intro.textContent=n===2?'已核对二阶第一层；尚未找到作者二阶后续课，顶层适配有明确标注。':n>=6?'六阶及以上为数学扩展；来源中的四、五阶教程未直接演示全部高阶轨道。':'参考巧克力魔方屋教程。新版视频与旧公式表的技巧有区别；当前按验证后的公式效果衔接。';this.references.append(intro);
      for(const key of keys){const a=document.createElement('a');a.href=refs[key].url;a.textContent=refs[key].label;a.target='_blank';a.rel='noopener noreferrer';this.references.append(a);}
    }
    place(ui){if(!ui)return;ui.actions.append(...this.formulaButtons);ui.actions.after(this.launcher);ui.body.after(this.root);this.root.hidden=true;ui.body.hidden=false;if(this.nativeSettings)this.nativeSettings.hidden=false;const bottom=ui.body.closest('.panel')?.querySelector('.view-settings');this.nativeSettings=bottom?.querySelector('.playback-settings');if(this.nativeSettings)this.nativeSettings.after(this.settings);else (bottom||this.root).append(this.settings);}
    clear(){this.job++;this.worker?.terminate();this.worker=null;this.result=null;this.steps=[];this.cursor=0;this.start=null;this.busy=this.playing=this.animating=false;this.resetPending=false;this.epoch++;this.root.hidden=true;this.$('playback').hidden=true;this.$('stages').replaceChildren();this.adapter?.lock(false);this.adapter?.active(false);this.render();}
    summary(){return this.result?{hasPlan:true,cursor:this.cursor,total:this.steps.length,parallel:this.parallel,label:this.steps[this.cursor]?.label||(this.adapter.isSolved?.()?'公式还原完成':'公式步骤已执行完')}:null;}
    stopIfSolved(){
      if(!this.result||!this.adapter.isSolved?.())return false;
      if(this.cursor<this.steps.length){this.steps=this.steps.slice(0,this.cursor);for(const detail of [...this.$('stages').children]){const stage=Number(detail.dataset.stage),executed=this.steps.filter(step=>step.stageIndex===stage);if(!executed.length){detail.remove();continue;}detail.querySelector('p').textContent=executed.flatMap(step=>step.tokens).join(' ');detail.querySelector('summary').textContent=this.result.stages[stage].label+` · ${executed.length} ${this.parallel?'组':'步'}（目标已完成）`;}}
      this.playing=false;this.epoch++;this.render();this.adapter.refresh();this.message('已首次达到还原目标，后续动作已停止。');return true;
    }
    render(){
      this.settings.hidden=this.root.hidden||!this.result;if(this.nativeSettings)this.nativeSettings.hidden=!this.root.hidden;
      const locked=this.busy||this.animating||this.playing,complete=this.result&&this.cursor===this.steps.length,goalMet=complete&&this.adapter.isSolved?.(),step=this.steps[this.cursor],unit=this.parallel?'组':'步';
      this.$('algorithm').disabled=locked;for(const id of ['solve','parallel'])this.$(id).disabled=locked||!this.adapter||!this.cubic;
      this.$('prev').disabled=locked||!this.result||this.cursor===0;this.$('next').disabled=locked||!this.result||complete;this.$('next').textContent=complete?(goalMet?'公式还原完成':'公式步骤已执行完'):this.parallel?'执行下一组':'执行下一步';this.$('prev').textContent=this.parallel?'上一组':'上一步';
      this.$('run').disabled=!this.result||complete||this.busy||this.animating&&!this.playing;this.$('run').textContent=this.playing?'暂停公式':'运行公式';this.$('reset').disabled=!this.start||this.busy;
      this.$('phase').textContent=step?.label||(complete?(goalMet?'公式还原完成':'公式步骤已执行完'):'等待计算');this.$('count').textContent=`${this.cursor} / ${this.steps.length} ${unit}`;this.$('instruction').textContent=this.animating?'正在转动…':step?(step.formulaName?step.formulaName+'：'+step.formulaTokens.join(' ')+'；本步：'+step.tokens.join(' '):step.tokens.join(' ')):complete?(goalMet?'非黑色格子已归位。可返回上一步或重置复习。':'忽略颜色已调整，原步骤保留；当前颜色尚未归位，可重新计算。'):'';this.$('speed-unit').textContent=unit+'/秒';
      const percent=this.result?(this.steps.length?this.cursor/this.steps.length*100:100):0;this.$('progress').style.width=percent+'%';this.root.querySelector('[role="progressbar"]').setAttribute('aria-valuenow',String(Math.round(percent)));
      for(const detail of this.$('stages').children)detail.classList.toggle('is-current',Number(detail.dataset.stage)===step?.stageIndex);
      this.adapter?.lock(locked);
    }
    async solve(parallel){
      if(!this.adapter||this.busy||this.playing||this.animating)return;
      try{const adapter=this.adapter;adapter.validate();RouteLibrary.beforeLeave();this.clear();adapter.enter();this.start=adapter.snapshot();this.parallel=parallel;this.busy=true;this.root.hidden=false;adapter.active(true);this.render();this.message('正在计算独立的公式还原阶段…');
        const id=++this.job;this.worker=new Worker('solver-worker.js?v=tutorial1');const input=adapter.input();
        this.worker.onmessage=({data})=>{if(data.id!==this.job)return;if(data.kind==='progress'){this.message(data.message);return;}this.busy=false;this.worker?.terminate();this.worker=null;
          if(data.kind==='error'){this.start=null;this.render();this.message(data.message,true);return;}
          this.result=data.formula;this.steps=FormulaSolver.schedule(adapter.model(),this.result.stages,parallel);this.cursor=0;this.$('playback').hidden=false;
          this.$('stages').replaceChildren();this.result.stages.forEach((stage,index)=>{const detail=document.createElement('details');detail.dataset.stage=index;const title=document.createElement('summary');title.textContent=stage.label+` · ${stage.actions.length} 条公式转动`;const code=document.createElement('p');code.className='formula-notation';code.textContent=this.notation(stage.actions)||'此阶段已完成，无需转动。';detail.append(title,code);const sources=[...new Set(stage.actions.map(a=>a.formulaSource).filter(Boolean))];if(sources.length){const p=document.createElement('p');p.className='hint';p.append('参考公式：');for(const [i,url] of sources.entries()){const a=document.createElement('a');a.href=url;a.textContent='来源 '+(i+1);a.target='_blank';a.rel='noopener noreferrer';p.append(a,' ');}if(stage.actions.some(a=>a.derived))p.append('含已验证的扩展推导或配对操作。');detail.append(p);}this.$('stages').append(detail);});
          this.message(`${data.formula.method}：${this.steps.length} ${parallel?'组并行公式':'步公式'}。${data.formula.note||'每个方案均已验证。'}`);this.render();adapter.refresh();};
        this.worker.onerror=()=>{this.busy=false;this.start=null;this.worker?.terminate();this.worker=null;this.render();this.message('公式求解器加载失败，请刷新后重试。',true);};this.worker.postMessage({id,action:'formula',...input,method:this.$('algorithm').value});
      }catch(error){this.busy=false;this.start=null;this.render();this.message(error.message,true);}
    }
    async step(direction){
      if(this.animating||this.busy||!this.result||direction>0&&this.cursor>=this.steps.length||direction<0&&!this.cursor)return;
      if(direction>0&&this.stopIfSolved())return;
      const next=this.steps[direction>0?this.cursor:this.cursor-1],model=this.adapter.model(),moves=direction>0?next.moves:model.inverseGroup?model.inverseGroup(next.moves):model.inverse(next.moves);
      this.animating=true;this.render();try{await this.adapter.turn(moves,{animate:this.$('animation').checked,speed:Number(this.$('speed').value)});this.cursor+=direction;}catch(error){this.playing=false;this.message(error.message,true);}finally{this.animating=false;}
      if(this.resetPending){this.restore();return;}if(direction>0&&this.stopIfSolved())return;this.render();this.adapter.refresh();if(this.cursor===this.steps.length)this.message(this.adapter.isSolved?.()?'公式还原完成，所有非黑色格子已归位。':'公式步骤已执行完；当前颜色尚未归位，可重新计算。');
    }
    async run(){
      if(this.playing){this.playing=false;this.epoch++;this.render();return;}if(this.animating||this.busy||!this.result||this.cursor>=this.steps.length)return;if(this.stopIfSolved())return;
      this.playing=true;const epoch=++this.epoch;this.render();let due=performance.now();
      while(this.playing&&epoch===this.epoch&&this.cursor<this.steps.length){const now=performance.now(),interval=1000/Number(this.$('speed').value);if(now<due){await new Promise(resolve=>setTimeout(resolve,Math.min(16,due-now)));continue;}
        if(this.$('animation').checked&&Playback.animate(this.$('speed').value)){await this.step(1);due=now+interval;}
        else{const count=Playback.count(this.$('speed').value,now,due,this.steps.length-this.cursor);let advanced=0;try{const executed=this.adapter.apply(this.steps.slice(this.cursor,this.cursor+count).map(s=>s.moves));advanced=Number.isInteger(executed)?executed:count;this.cursor+=advanced;}catch(e){this.playing=false;this.message(e.message,true);}if(this.stopIfSolved())break;due+=advanced*interval;if(due<now-250)due=now-250;this.render();await new Promise(resolve=>setTimeout(resolve,0));}
      }
      if(epoch===this.epoch){this.playing=false;this.render();this.adapter.refresh();if(this.cursor===this.steps.length)this.message(this.adapter.isSolved?.()?'公式还原完成，所有非黑色格子已归位。':'公式步骤已执行完；当前颜色尚未归位，可重新计算。');}
    }
    reset(){if(!this.start||this.busy)return;this.playing=false;this.epoch++;if(this.animating){this.resetPending=true;this.render();}else this.restore();}
    restore(){this.adapter.restore(this.start);this.cursor=0;this.resetPending=false;this.playing=false;this.epoch++;this.render();this.adapter.refresh();this.message('已恢复本次公式计算前的魔方，可再次播放。');}
  }
  window.FormulaPanel=FormulaPanel;
})();
