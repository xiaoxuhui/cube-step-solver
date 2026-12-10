(function(root){
 'use strict';
 const source='https://www.youtube.com/watch?v=DUu0TVEv0C0',revised='https://rebrickable.com/mocs/MOC-91837/puzzLEGO/working-lego-rubiks-cube-v2/#details';
 // Inventory transcribed from the author's public 2020 description. Do not
 // mix it with the later 383-piece design or scale it to an arbitrary N.
 const parts=[
  {id:'48723',name:'四向杆中心连接毂（pin 孔版，目录候选）',count:1,role:'轴芯',note:'原描述未给模具号；请对照视频核对孔型。不是 4733 四侧凸点砖，勿直接与 68888 互换。'},
  {id:'87994',name:'3L 圆杆',count:1,role:'贯穿轴杆',note:'长度 24 mm；与连接毂形成另两个方向。'},
  {id:'62462',name:'带槽 2L 圆形 pin 连接筒',count:6,role:'六组中心接头',note:'核对带槽款，不把无槽款直接当替代件。'},
  {id:'4274',name:'无摩擦棱半 pin',count:12,role:'中心接口',note:'有摩擦棱的 89678 不是同一种配合。'},
  {id:'15571',name:'45° 2×1 三面斜坡件',count:24,role:'棱块接触结构'},
  {id:'98138',name:'1×1 圆光面件',count:24,role:'接触面'},
  {id:'3023',name:'1×2 薄板',count:24,role:'连接'},
  {id:'3022',name:'2×2 薄板',count:30,role:'连接'},
  {id:'3068',name:'2×2 光面件',count:54,role:'六面配色',note:'白、黄、红、橙、蓝、绿各 9；目录也可能写 3068b。'},
  {id:'4733',name:'1×1 四侧凸点砖',count:28,role:'侧向搭接',note:'底部是凹口，不是六根圆轴的轴芯。'},
  {id:'3024',name:'1×1 薄板',count:20,role:'连接'}
 ];
 const steps=[
  {title:'清点现成零件',ids:parts.map(p=>p.id),text:'先按这份 224 件公开教程版本清点。外形图中的素方块不是现成积木零件表，不能据此组装转动机构。',check:'核对零件号、孔型和六面颜色。'},
  {title:'组合六方向轴芯',ids:['48723','87994'],text:'按原教程组合连接毂和 3L 圆杆，形成六方向的中心支承。轴芯负责支承，不随某一个外层整体转走。',check:'确认六个中心方向，而不是用四侧凸点砖冒充轴芯。'},
  {title:'试装中心接口，再做六组',ids:['62462','4274'],text:'按原视频的插入方向试装一组连接筒与半 pin，检查转动和轴向限位后再重复六组。',check:'能转动，也不会沿轴任意前后窜；不要把连接面压死。'},
  {title:'搭棱块的滑动与扣持区域',ids:['15571','98138','3023','4733'],text:'依原教程搭出棱块内侧的接触结构；光面和斜面承担滑动，凸点用于固定同一块内部的零件。',check:'相邻块的移动接触面不能被普通方砖或外露凸点挡住。'},
  {title:'搭角块并试合',ids:['4733','3022','3024','3068'],text:'角块需要被相邻棱块扣持。先试合一组棱角，核对外面颜色和内部接触方向，再补齐八角。',check:'不能拔出的扣持结构与能沿转向滑动的接触面需要同时成立。'},
  {title:'围合各层，保留最后装入口',ids:['62462','4274','15571','98138'],text:'按原视频顺序围合底层、中层、顶层，保留最后的装入口；不要把方块从下到上直接黏成整块。',check:'共六个中心、十二个棱、八个角；轴芯留在内部。'},
  {title:'封口、对齐并逐面试转',ids:['3068','62462','4274'],text:'完成最后连接后，每次对齐再试转 90°。遇到卡住先回正，检查凸点干涉、接头松紧和棱角扣持。',check:'先试一个面，再检查六个面；动画演示不能代替这一步。'}
 ];
 function inventory(owned={}){return parts.map(p=>{const raw=Number(owned[p.id]??0),have=Number.isSafeInteger(raw)&&raw>=0?raw:0;return {...p,owned:have,missing:Math.max(0,p.count-have),url:'https://www.bricklink.com/v2/catalog/catalogitem.page?P='+p.id};});}
 function supported(active){const d=active?.kind==='normal'?active.snapshot?.dimensions:active?.kind==='huge'?active.snapshot?.state?.dimensions:null;return Array.isArray(d)&&d.length===3&&d.every(n=>n===3);}
 function csv(owned){return '\uFEFF零件号,名称,需要,已有,缺少,用途\r\n'+inventory(owned).map(p=>[p.id,p.name,p.count,p.owned,p.missing,p.role].map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');}
 const api={parts,steps,source,revised,inventory,supported,csv,total:parts.reduce((s,p)=>s+p.count,0),format:'existing-brick-cube-guide',version:'puzzlego-2020-224'};if(typeof module==='object')module.exports=api;root.BrickAssembly=api;
})(typeof window==='undefined'?globalThis:window);
