const test=require('node:test'),assert=require('node:assert/strict'),P=require('./dist/puzzle-models'),N=require('./dist/native-pair'),S=require('./dist/surface-gesture'),{fixtures,contacts}=require('./contact-fixtures.cjs');
const layers=m=>m.moves.map((s,index)=>({index,axis:s.axis,angle:s.angle,size:m.slots.filter(s.select).length,contains:t=>s.select(t.slot)}));
test('real contacts resolve six native cross-face moves rejected by face-normal-only geometry',()=>{
 for(const f of fixtures){const m=new P.PuzzleModel(f.type),s=m.replay([]),c=contacts(m,s,f),a=N.tile(c.a,'',c.p),b=N.tile(c.b,'',c.q);assert.equal(N.nativeTurn(a,b,layers(m)),null);assert.deepEqual(N.puzzleTurn(m,s,a,b),f.expected);assert.notDeepEqual(a.contact,a.center);assert.notDeepEqual(b.contact,b.center);assert.deepEqual(m.apply(m.apply(s,f.expected),m.inverse(f.expected)),s);}
});
test('reversing the same contact pair always inverts the move without selecting a different axis',()=>{
 for(const f of fixtures){const m=new P.PuzzleModel(f.type),s=m.replay([]),c=contacts(m,s,f);assert.deepEqual(N.puzzleTurn(m,s,N.tile(c.b,'',c.q),N.tile(c.a,'',c.p)),{...f.expected,turns:-f.expected.turns});}
});
test('unfolding places the second contact in the first face and preserves its distances',()=>{
 for(const f of fixtures){const m=new P.PuzzleModel(f.type),s=m.replay([]),c=contacts(m,s,f),a=N.tile(c.a,'',c.p),b=N.tile(c.b,'',c.q),frame=N.contactFrame(a,b),n=frame.vector(b.normal);assert(P.dist(n,a.normal)<1e-8);assert(Math.abs(P.dot(P.sub(frame.to,a.contact),a.normal))<1e-8);const v=P.sub(c.b.poly[0],c.q);assert(Math.abs(Math.hypot(...frame.vector(v))-Math.hypot(...v))<1e-8);}
});
test('contact resolution follows real native axes under rigid rotation and translation',()=>{
 const u=P.unit([.7,-.3,.9]),origin=[3.1,-2.7,4.8],rotate=v=>P.rotate(v,u,1.2),point=v=>P.add(rotate(v),origin);
 for(const f of fixtures){const m=new P.PuzzleModel(f.type),s=m.replay([]),c=contacts(m,s,f),a=N.tile(c.a,'',c.p),b=N.tile(c.b,'',c.q),map=t=>({...t,contact:point(t.contact),center:point(t.center),normal:rotate(t.normal)}),ls=layers(m).map(l=>({...l,axis:rotate(l.axis),origin}));assert.deepEqual(N.contactTurn(map(a),map(b),ls),f.expected);}
});
test('a truly symmetric contact pair remains unassigned rather than being decided by floating-point noise',()=>{
 for(const type of ['megaminx','pyraminx']){const f={type,a:type==='megaminx'?1:2,b:type==='megaminx'?12:11,ta:.5,tb:.5},m=new P.PuzzleModel(type),s=m.replay([]),c=contacts(m,s,f),edge=c.a.poly.filter(p=>c.b.poly.some(q=>P.dist(p,q)<1e-6)),middle=P.mean(edge),a=N.tile(c.a,'',P.add(P.mul(middle,.8),P.mul(P.mean(c.a.poly),.2))),b=N.tile(c.b,'',P.add(P.mul(middle,.8),P.mul(P.mean(c.b.poly),.2)));assert.equal(N.puzzleTurn(m,s,a,b),null);assert.equal(N.puzzleTurn(m,s,b,a),null);}
});
test('the second contact uses the actual pointer position within that square, while intervening squares cannot be skipped',()=>{
 const face=(key,l,r)=>({key,points:[[l,-1,1],[r,-1,1],[r,1,1],[l,1,1]],world:[[l,-1,1],[r,-1,1],[r,1,1],[l,1,1]]}),frame={faces:[face('a',0,1),face('b',1,1.1),face('c',1.1,2)],project:p=>p},make=h=>({key:h.face.key,contact:h.world});const end=S.crossedTile(frame,[.9,0],[1.07,.2],{key:'a'},make);assert.equal(end.key,'b');assert(P.dist(end.contact,[1.07,.2,1])<1e-8);const intervening=S.crossedTile(frame,[.9,0],[1.5,.2],{key:'a'},make);assert.equal(intervening.key,'b');assert(intervening.contact[0]>1&&intervening.contact[0]<1.1);
});
test('the configured independent layer and linked width are both available before a high-order gesture',()=>{
 const m=new P.PuzzleModel('pyraminx',5),s=m.replay([]),ps=m.polygons(s),a=N.tile(ps[3],'',P.mean(ps[3].poly)),b=N.tile(ps[2],'',P.mean(ps[2].poly));assert.deepEqual(N.puzzleTurn(m,s,a,b,{mode:'layer'}),{index:26,turns:1});assert.deepEqual(N.puzzleTurn(m,s,a,b,{mode:'wide',depth:3}),{index:20,turns:-1});assert.deepEqual(N.puzzleTurn(m,s,a,b,{mode:'selected',index:27}),{index:27,turns:1});assert.equal(N.puzzleTurn(m,s,a,b,{mode:'wide',depth:2}),null);assert.equal(N.puzzleTurn(m,s,a,b,{mode:'selected',index:5}),null);
});
