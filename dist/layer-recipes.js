/* Checked teaching recipes and explicitly derived higher-order extensions.
 * No artwork or video is redistributed. References remain external links.
 */
(function(root){
 'use strict';
 const node=typeof module==='object',R=node?require('./reduction.js'):root.Reduction,axes=['X','Y','Z'];
 const references={
  two:{label:'巧克力魔方屋 · 二阶第一层',url:'https://www.bilibili.com/video/BV1Qv4y1D7As/'},
  three:{label:'巧克力魔方屋 · 三阶第一层',url:'https://www.bilibili.com/video/BV1w34y1W7FB/'},
  threeMiddle:{label:'三阶第二层',url:'https://www.bilibili.com/video/BV19Z4y1a79m/'},
  threeTop:{label:'三阶第三层',url:'https://www.bilibili.com/video/BV1Rv4y1T7nV/'},
  four:{label:'四阶层先法 · 2024 第一层',url:'https://www.bilibili.com/video/BV1WS421R7NY/'},
  fourMiddle:{label:'四阶层先法 · 2024 第二层',url:'https://www.bilibili.com/video/BV11r421T7ig/'},
  fourThird:{label:'四阶层先法 · 2024 第三层',url:'https://www.bilibili.com/video/BV1NJ4m1M7id/'},
  fourTop:{label:'四阶层先法 · 2024 第四层',url:'https://www.bilibili.com/video/BV1Y4421D7QQ/'},
  fourTable:{label:'作者四阶公式表（层先法部分）',url:'https://www.toutiao.com/zixun/7552693986604075047/'},
  five:{label:'五阶中心区棱块',url:'https://www.bilibili.com/video/BV1au411D7Kj/'},
  fiveTable:{label:'作者五阶层先法公式表',url:'https://www.toutiao.com/article/7336492272030351882/'},
  fiveTriangle:{label:'五阶顶层三棱换位',url:'https://www.bilibili.com/video/BV1Ue4y1t7Hm/'}
 };
 const recipes={
  centerRight:{id:'center-right',name:'教程公式 · 中心块右侧插入',text:"r U r' U r U2 r'",source:'fourTable',page:1},
  centerLeft:{id:'center-left',name:'教程公式 · 中心块左侧插入',text:"l' U' l U' l' U2 l",source:'fourTable',page:1},
  wingTriangle:{id:'wing-triangle',name:'教程公式 · 顶翼棱小三角换位',text:"l L U L' U' l' U L U' L'",source:'fiveTable',page:4},
  wingTriangleLarge:{id:'wing-triangle-large',name:'教程公式 · 顶翼棱大三角换位',text:"r' L U L' U' r U L U' L'",source:'fiveTable',page:4},
  wingTriangleReverse:{id:'wing-triangle-reverse',name:'教程公式 · 逆向顶翼棱小三角换位',text:"r' R' U' R U r U' R' U R",source:'fiveTable',page:4},
  wingTriangleLargeReverse:{id:'wing-triangle-large-reverse',name:'教程公式 · 逆向顶翼棱大三角换位',text:"l R' U' R U l' U' R' U R",source:'fiveTable',page:4},
  cornerPosition:{id:'corner-position',name:'教程公式 · 顶角三角换位',text:"R' U L U' R U L' U'",source:'fiveTable',page:4},
  topCross:{id:'top-cross',name:'教程公式 · 顶十字翻面',text:"R' U' F' U F R",source:'threeTop',time:40},
  topEdgePosition:{id:'top-edge-position',name:'教程公式 · 顶十字棱块位置',text:"R' U' R U' R' U2 R",source:'threeTop',time:168},
  cornerTwist:{id:'corner-twist',name:'教程公式 · 逐角扭转',text:"R' D' R D",source:'threeTop',time:380},
  wingParity:{id:'wing-parity',name:'教程公式 · 二翼棱奇偶特例',text:"r2 B2 U2 l U2 r' U2 r U2 F2 r F2 l' B2 r2",source:'fiveTable',page:5},
  centralEdge:{id:'central-edge-derived',name:'教程三角换位 · 中央片扩展',text:"M L U L' U' M' U L U' L'",derived:true,source:'fiveTable',page:4}
 };
 function moves(model,recipe,depth=2){const n=model.dims[0],text=typeof recipe==='string'?recipe:recipe.text;if(/[rl]/.test(text)&&(!Number.isInteger(depth)||depth<2||depth>n-1))throw Error('内片深度必须位于两个外层之间。');return text.split(' ').map(t=>{const f=t[0],q=t.endsWith('2')?2:t.endsWith("'")?-1:1;if(f==='r'||f==='l')return model.normalize({axis:'X',layer:f==='r'?n-depth:depth-1,turns:q*(f==='r'?1:-1)});if(f==='M'){if(n%2===0)throw Error('偶数阶没有独立中央中棱。');return model.normalize({axis:'X',layer:(n-1)/2,turns:-q});}return model.normalize(t);});}
 const rotate=(v,a)=>a===0?[v[0],v[2],-v[1]]:a===1?[-v[2],v[1],v[0]]:[v[1],-v[0],v[2]],frames=[[[1,0,0],[0,1,0],[0,0,1]]],seen=new Set([JSON.stringify(frames[0])]);
 for(let i=0;i<frames.length;i++)for(let a=0;a<3;a++){const frame=frames[i].map(v=>rotate(v,a)),key=JSON.stringify(frame);if(!seen.has(key)){seen.add(key);frames.push(frame);}}
 function orient(word,frame,n){return word.map(m=>{const v=frame[axes.indexOf(m.axis)],a=v.findIndex(c=>c!==0),sign=v[a];return {axis:axes[a],layer:sign>0?m.layer:n-1-m.layer,turns:Math.abs(m.turns)===2?2:m.turns*sign};});}
 function effect(model,word){const map=new Map();for(const move of word){const p=model.sparsePermutation(move),values=Array.from(p.from,i=>map.get(i)??i);for(let j=0;j<p.to.length;j++){const to=p.to[j],from=values[j];if(to===from)map.delete(to);else map.set(to,from);}}return {map,to:Uint32Array.from(map.keys()),from:Uint32Array.from(map.values())};}
 function centerCandidates(model,ids){const n=model.dims[0],r=n-1,depths=new Set();for(const id of ids){const g=model.cells[id];for(const p of g.p)if(Math.abs(p)!==r)depths.add(n-(p+r)/2);}const out=[],seenWords=new Set();
  for(const depth of depths)for(const frame of frames){const base=orient(moves(model,recipes.centerRight,depth),frame,n);for(const inverse of [false,true]){const word=inverse?R.cycleTools.inverse(base):base,key=word.map(m=>m.axis+':'+m.layer+':'+m.turns).join(';');if(seenWords.has(key))continue;seenWords.add(key);out.push({word,recipe:recipes.centerRight,inverse,...effect(model,word)});}}
  return out;
 }
 function pickCenter(model,state,protectedCells,id,candidates){const goal=model.cells[id].face;for(const c of candidates){const from=c.map.get(id);if(from===undefined||state[from]!==goal)continue;let valid=true;for(let j=0;j<c.to.length;j++)if(protectedCells[c.to[j]]&&state[c.from[j]]!==model.cells[c.to[j]].face){valid=false;break;}if(valid)return c;}return null;}
 const api={references,recipes,moves,effect,frames,orient,centerCandidates,pickCenter};if(node)module.exports=api;root.LayerRecipes=api;
})(typeof self==='undefined'?globalThis:self);
