(function(root){
 'use strict';
 const MAX_SPEED=Number.MAX_SAFE_INTEGER,MIN_SPEED=.5,FRAME_MS=8;
 const valid=n=>Number.isFinite(n)&&n>=MIN_SPEED&&n<=MAX_SPEED;
 const speed=n=>valid(Number(n))?Number(n):4;
 const animate=n=>speed(n)<=60;
 const count=(n,now,due,remaining)=>Math.max(0,Math.min(remaining,4096,Math.floor(Math.max(0,now-due)*speed(n)/1000)+1));
 const yieldFrame=()=>new Promise(r=>setTimeout(r,0));
 function attach(input){if(!input||input.dataset.fastPlayback)return;input.dataset.fastPlayback='1';input.max=MAX_SPEED;const row=document.createElement('div');row.className='playback-fast';for(const [text,value]of [['速度 ×10',null],['不限速',MAX_SPEED]]){const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=text;button.onclick=()=>{input.value=value??Math.min(MAX_SPEED,speed(input.value)*10);input.dispatchEvent(new Event('change',{bubbles:true}));};row.append(button);}const help=document.createElement('p');help.className='hint';help.textContent='超过 60 步/秒自动合并画面；不限速按设备能力运行，每一步仍可回看。';input.closest('label').after(row,help);}
 const api={MAX_SPEED,MIN_SPEED,FRAME_MS,valid,speed,animate,count,yieldFrame,attach};if(typeof module==='object')module.exports=api;root.Playback=api;
})(typeof globalThis==='undefined'?self:globalThis);
