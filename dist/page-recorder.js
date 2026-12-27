(function(root){
'use strict';
if(root.RouteView?.active)return;
const panel=document.getElementById('page-recorder');
if(!panel)return;
const $=id=>document.getElementById('record-'+id);
let phase='idle',recorder=null,stream=null,chunks=[],savedUrl=null,started=0,timer=null,fault=false;
const floating=document.createElement('div');floating.id='record-floating';floating.hidden=true;floating.innerHTML='<span id="record-clock">录制中 00:00</span><button type="button" class="secondary" id="record-float-stop">停止并导出</button>';document.body.append(floating);
const pointer=document.createElement('div');pointer.id='record-pointer';pointer.hidden=true;pointer.setAttribute('aria-hidden','true');document.body.append(pointer);
const supported=!!(navigator.mediaDevices?.getDisplayMedia&&root.MediaRecorder);
function note(text){$('status').textContent=text;}
function update(){const active=phase==='recording';$('start').disabled=!supported||phase!=='idle';$('stop').disabled=!active;$('float-stop').disabled=!active;floating.hidden=phase==='idle'||phase==='acquiring';$('start').textContent=phase==='acquiring'?'等待选择录制画面…':'开始页面录像';}
function clock(){const seconds=Math.floor((performance.now()-started)/1000);$('clock').textContent=(phase==='stopping'?'正在导出 ':'录制中 ')+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
function release(){clearInterval(timer);timer=null;pointer.hidden=true;for(const track of stream?.getTracks()||[])track.stop();stream=null;}
function filename(mime){return '魔方页面录像-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomUUID().slice(0,8)+(mime.includes('mp4')?'.mp4':'.webm');}
function finish(){if(!recorder)return;const mime=recorder.mimeType||chunks[0]?.type||'video/webm',blob=new Blob(chunks,{type:mime}),duration=Math.round((performance.now()-started)/1000);release();phase='idle';recorder=null;chunks=[];update();if(!blob.size){note('没有录到有效画面，请重新开始并选择当前标签页。');return;}if(savedUrl)URL.revokeObjectURL(savedUrl);savedUrl=URL.createObjectURL(blob);const link=$('download');link.href=savedUrl;link.download=filename(mime);link.hidden=false;link.textContent='再次下载录像';note((fault?'录制中断，已保留录到的画面。':'录像已导出。')+' '+duration+' 秒 · '+(blob.size/1048576).toFixed(1)+' MB；如果没有自动下载，点击“再次下载录像”。');link.click();}
function stop(){if(phase!=='recording')return;phase='stopping';update();clock();pointer.hidden=true;try{if(recorder.state!=='inactive')recorder.stop();}catch(error){release();phase='idle';update();note('停止录制失败：'+error.message);}}
async function start(){if(phase!=='idle'||!supported)return;phase='acquiring';update();note('请选择要录制的标签页、窗口或屏幕；录魔方建议选择当前标签页。');try{
stream=await navigator.mediaDevices.getDisplayMedia({video:{cursor:'always',frameRate:{ideal:30,max:60}},audio:false,preferCurrentTab:true,selfBrowserSurface:'include'});
if(!stream.getVideoTracks().some(t=>t.readyState==='live'))throw Error('没有可用的画面轨道。');
const mime=['video/webm;codecs=vp8','video/webm;codecs=vp9','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
recorder=mime?new MediaRecorder(stream,{mimeType:mime}):new MediaRecorder(stream);
chunks=[];fault=false;recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=finish;recorder.onerror=()=>{fault=true;stop();};for(const track of stream.getVideoTracks())track.addEventListener('ended',stop,{once:true});
recorder.start(1000);started=performance.now();phase='recording';$('download').hidden=true;clock();timer=setInterval(clock,500);update();note('正在录制所选画面的实时变化。此魔方页面内会显示鼠标位置和点击提示。');
}catch(error){release();recorder=null;chunks=[];phase='idle';update();note(error.name==='NotAllowedError'?'已取消或未允许录制。点击开始可重新选择画面。':error.name==='NotFoundError'?'没有找到可录制的屏幕或窗口。':'无法开始录像：'+error.message);}}
$('start').onclick=start;$('stop').onclick=stop;$('float-stop').onclick=stop;
$('effects').onchange=()=>{if(!$('effects').checked)pointer.hidden=true;};
function position(e,frame){const r=frame?.getBoundingClientRect();return [e.clientX+(r?.left||0),e.clientY+(r?.top||0)];}
function move(e,frame){if(phase!=='recording'||!$('effects').checked)return;const [x,y]=position(e,frame);pointer.style.left=x+'px';pointer.style.top=y+'px';pointer.hidden=false;}
const documents=new WeakSet();
function attach(doc,frame){if(documents.has(doc))return;documents.add(doc);doc.addEventListener('pointermove',e=>move(e,frame),true);doc.addEventListener('pointerdown',e=>{move(e,frame);if(phase!=='recording'||!$('effects').checked)return;const [x,y]=position(e,frame),ring=document.createElement('div');ring.className='record-click';ring.style.left=x+'px';ring.style.top=y+'px';ring.setAttribute('aria-hidden','true');document.body.append(ring);setTimeout(()=>ring.remove(),650);},true);doc.addEventListener('pointerout',e=>{if(!e.relatedTarget)pointer.hidden=true;},true);}
function frames(){for(const frame of document.querySelectorAll('iframe')){if(frame.dataset.recorderAttached)continue;frame.dataset.recorderAttached='true';const load=()=>{try{if(frame.contentDocument)attach(frame.contentDocument,frame);}catch{}};frame.addEventListener('load',load);load();}}
attach(document,null);frames();new MutationObserver(frames).observe(document.querySelector('main'),{childList:true,subtree:true});
root.addEventListener('beforeunload',e=>{if(phase==='recording'||phase==='stopping'){e.preventDefault();e.returnValue='';}});
root.addEventListener('pagehide',release);
update();if(!supported)note('当前浏览器没有提供页面录制功能，请在电脑端 Chrome 或 Edge 中打开。');
root.PageRecorder={get state(){return phase;},stop};
})(window);
