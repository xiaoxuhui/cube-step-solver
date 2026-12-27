// Two fixed adjacent stickers whose face-normal-only classifier rejected every
// stroke. Contacts lie inside each polygon near their common edge. Expected
// native tokens are fixed; they are never supplied by the gesture detector.
const fixtures=[
 {type:'megaminx',a:1,b:12,ta:.15,tb:.75,expected:{index:0,turns:-1}},
 {type:'megaminx',a:1,b:12,ta:.85,tb:.25,expected:{index:0,turns:1}},
 {type:'megaminx',a:1,b:12,ta:.25,tb:.75,expected:{index:1,turns:1}},
 {type:'megaminx',a:1,b:12,ta:.75,tb:.25,expected:{index:1,turns:-1}},
 {type:'pyraminx',a:2,b:11,ta:.25,tb:.25,expected:{index:6,turns:1}},
 {type:'pyraminx',a:2,b:11,ta:.75,tb:.75,expected:{index:4,turns:-1}}
];
function contacts(model,state,f){
 const ps=model.polygons(state),a=ps.find(p=>p.slot===f.a),b=ps.find(p=>p.slot===f.b),edge=a.poly.filter(p=>b.poly.some(q=>Math.hypot(...p.map((v,i)=>v-q[i]))<1e-6));
 if(edge.length!==2)throw Error('Fixture must have exactly one shared edge');
 const point=(face,t,depth)=>[0,1,2].map(i=>(edge[0][i]*(1-t)+edge[1][i]*t)*(1-depth)+face.poly.reduce((s,p)=>s+p[i],0)/face.poly.length*depth);
 return {a,b,p:point(a,f.ta,.2),q:point(b,f.tb,.1)};
}
module.exports={fixtures,contacts};
