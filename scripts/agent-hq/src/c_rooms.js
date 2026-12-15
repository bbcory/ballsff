/* ================= the offices and the two open lots ================= */
const WALL='#2d2e38',DARK='#15161a',SCR={};
function floorOf(r,type,cols,size){
  const w=r.w-.12,d=r.d-.12,keep=REC&&REC.fix;if(REC)REC.fix=true;   // the floor is laid at the new size, so it stays put
  if(type==='plank'){
    F.box(0,-.1,0,w,.06,d,'#101010',{grad:0});const n=Math.round(d/.4),pd=d/n;
    for(let i=0;i<n;i++){let x=-w/2;while(x<w/2-.05){const len=Math.min(rnd(1.3,2.6),w/2-x);F.box(x+len/2,-.04,-d/2+pd*(i+.5),len-.025,.04,pd-.025,pick(cols),{grad:0});x+=len}}
  }else if(type==='tile'){
    F.box(0,-.1,0,w,.07,d,cols[2]||'#0e0e11',{grad:0});const nx=Math.round(w/size),nz=Math.round(d/size),tx=w/nx,tz=d/nz;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)F.box(-w/2+tx*(i+.5),-.03,-d/2+tz*(j+.5),tx-.035,.03,tz-.035,cols[(i+j)%2],{grad:0});
  }else{F.box(0,-.1,0,w,.1,d,cols[0],{grad:0});F.box(0,0,0,w-1.1,.006,d-1.1,cols[1],{grad:0})}
  if(REC)REC.fix=keep;
}
function shell(r){
  const w=r.w,d=r.d,hw=w/2-.06,hd=d/2-.06,t=.2,wh=.8,g=2.3,seg=(w-.12-g)/2;
  const wall=(x,z,sx,sz)=>{S.box(x,0,z,sx,wh,sz,WALL,{grad:.35});GT.box(x,wh,z,sx+.02,.035,sz+.02,GOLD)};
  wall(0,-hd+t/2,w-.12,t);wall(-hw+t/2,0,t,d-.12-2*t);wall(hw-t/2,0,t,d-.12-2*t);
  wall(-(g/2+seg/2),hd-t/2,seg,t);wall(g/2+seg/2,hd-t/2,seg,t);
  S.box(0,.3,-hd+t+.012,w-.9,.09,.02,r.acc,{grad:0});S.box(-hw+t+.012,.3,0,.02,.09,d-.9,r.acc,{grad:0});S.box(hw-t-.012,.3,0,.02,.09,d-.9,r.acc,{grad:0});
  for(const sx of[-1,1])for(const sz of[-1,1]){const x=sx*(hw-.12),z=sz*(hd-.12);
    S.box(x,0,z,.36,1.0,.36,DARK,{grad:.25});GT.box(x,1.0,z,.42,.05,.42,GOLD);L.box(x,1.05,z,.2,.16,.2,r.lamp);glow(x,1.16,z,1.25,r.lamp,.24)}
  for(const sx of[-1,1]){const x=sx*(g/2+.11);S.box(x,0,hd-t/2,.22,1.0,.3,DARK,{grad:.2});S.box(x,1.0,hd-t/2,.26,.1,.34,r.acc,{grad:0});GT.box(x,1.1,hd-t/2,.28,.035,.36,GOLD)}
  S.box(0,0,hd+.42,2.1,.02,.5,r.acc,{grad:0});
  const lp=wp(0,2.7,0),pl=new T3.PointLight(C(r.lamp),1,11,1.3);pl.position.copy(lp);scene.add(pl);roomLights.push(pl);r.light=pl;
  r.label=wp(0,1.4,d/2-.1);r.center=wp(0,.9,0);
}
const leg4=(x,z,w,d,h,c)=>{for(const i of[-1,1])for(const j of[-1,1])S.box(x+i*(w/2-.06),0,z+j*(d/2-.06),.07,h,.07,c)};
const table=(x,z,w,d,h,top,leg)=>{S.box(x,h-.06,z,w,.06,d,top);leg4(x,z,w,d,h-.06,leg||DARK)};
function plant(x,z,s){s=s||1;S.cyl(x,0,z,.2*s,.34*s,'#101114');GT.cyl(x,.34*s,z,.215*s,.03,GOLD);S.sph(x,.74*s,z,.36*s,'#1f6a3c');S.sph(x+.15*s,1.02*s,z-.06*s,.26*s,'#2a8048');S.sph(x-.14*s,.94*s,z+.1*s,.22*s,'#23743f')}
function shelf(x,z,ry,len,h,dep,col,rows,fill){
  pushAll(x,0,z,ry);
  S.box(0,0,-dep/2+.02,len,h,.04,col);S.box(-len/2+.025,0,0,.05,h,dep,col);S.box(len/2-.025,0,0,.05,h,dep,col);
  for(let i=0;i<=rows;i++){const y=.08+i*(h-.12)/rows;S.box(0,y,0,len-.06,.04,dep,col);if(i<rows&&fill)fill(i,y+.04,len-.2)}
  popAll();
}
const cup=(x,y,z,s)=>{GT.box(x,y,z,.2*s,.06*s,.2*s,GOLD);GT.cyl(x,y+.06*s,z,.03*s,.14*s,GOLD);GT.cyl(x,y+.2*s,z,.11*s,.2*s,GOLD);GT.box(x,y+.26*s,z,.34*s,.05*s,.04*s,GOLD)};
const ball=(x,y,z,ry)=>S.sph(x,y+.11,z,.11,'#7a4526',{sz:1.65,ry:ry||0});
const helmet=(x,y,z,c,ry)=>{S.sph(x,y+.19,z,.2,c);S.box(x+Math.sin(ry||0)*.16,y+.08,z+Math.cos(ry||0)*.16,.2,.1,.08,'#d9d5c8',{ry:ry||0})};
const books=(y,len,cols,z)=>{let x=-len/2;while(x<len/2-.1){const w=rnd(.07,.13),h=rnd(.26,.36);S.box(x+w/2,y,z||0,w-.01,h,.22,pick(cols));x+=w}};

function chair(x,z,col,exec){
  S.cyl(x,0,z,.05,.34,'#0e0f12');S.box(x,0,z,.52,.04,.09,'#0e0f12');S.box(x,0,z,.09,.04,.52,'#0e0f12');
  S.box(x,.34,z,.54,.1,.5,col);S.box(x,.44,z-.26,.54,exec?.86:.58,.09,col);
  if(exec){GT.box(x,1.3,z-.26,.42,.04,.1,GOLD);for(const k of[-1,1]){S.box(x+k*.3,.44,z-.02,.06,.2,.42,'#0e0f12');GT.box(x+k*.3,.64,z-.02,.07,.03,.44,GOLD)}}
}
function desk(a,o){
  const at=REC?a.desk0:a.desk,x=at[0],z=at[1],w=o&&o.w||1.7,dp=.8,top=o&&o.top||'#4a3524',side=o&&o.side||'#22232a';
  if(REC)REC.tag={dx:a.desk[0]-x,dz:a.desk[1]-z};   // the desk, the chair and whatever sits on them go to the new desk spot together
  S.box(x,.68,z,w,.07,dp,top);S.box(x-w/2+.06,0,z,.08,.68,dp-.12,side);S.box(x+w/2-.06,0,z,.08,.68,dp-.12,side);S.box(x,.26,z+dp/2-.06,w-.2,.4,.04,side);
  S.box(x,.75,z-.19,.5,.025,.17,'#101114');S.box(x+.38,.75,z-.19,.09,.03,.13,'#101114');
  S.box(x,.75,z+.2,.32,.025,.2,'#0c0d10');S.box(x,.775,z+.22,.06,.18,.05,'#0c0d10');S.box(x,.92,z+.23,.84,.52,.05,'#0c0d10');
  const tex=o&&o.tex||TX.code,m=screen(tex,x,1.18,z+.2,.76,.44,PI);
  const gl=glow(x,1.15,z-.05,1.5,a.col,.3,true);
  S.cyl(x-w/2+.24,.75,z-.02,.055,.11,a.col);S.box(x+w/2-.3,.75,z+.04,.26,.012,.34,'#e9e6dc',{ry:.25});
  SCR[a.id]={m,gl,tex};
  chair(x,z-.95,o&&o.chair||a.col,o&&o.exec);
  if(REC)REC.tag=null;
}
/* an open seat: same desk, nobody at it yet */
function spareDesk(x,z){
  const w=1.7,dp=.8,side='#22232a';
  S.box(x,.68,z,w,.07,dp,'#3b3630');S.box(x-w/2+.06,0,z,.08,.68,dp-.12,side);S.box(x+w/2-.06,0,z,.08,.68,dp-.12,side);S.box(x,.26,z+dp/2-.06,w-.2,.4,.04,side);
  S.box(x,.75,z+.2,.32,.025,.2,'#0c0d10');S.box(x,.775,z+.22,.06,.18,.05,'#0c0d10');S.box(x,.92,z+.23,.84,.52,.05,'#0c0d10');S.box(x,.96,z+.202,.76,.44,.006,'#15171c',{grad:0});
  GT.box(x,.75,z-.14,.3,.16,.02,GOLD,{rx:-.35});
  chair(x,z-.72,'#3a3b44');
}
const mat2=(tex)=>new T3.MeshStandardMaterial({map:tex,roughness:.8});

const BUILD={
press(r){
  floorOf(r,'carpet',['#18243d','#213358']);
  S.box(0,.35,-2.42,5.8,2.05,.14,'#0c0d10');for(const k of[-1,1])S.box(k*2.5,0,-2.42,.2,.4,.34,'#0c0d10');GT.box(0,2.4,-2.42,5.84,.05,.18,GOLD);
  screen(TX.bars,-1.88,1.42,-2.34,1.74,1.08,0);screen(TX.line,0,1.42,-2.34,1.74,1.08,0);screen(TX.video,1.88,1.42,-2.34,1.74,1.08,0);
  glow(0,1.4,-1.9,7,'#5fa8ff',.2);
  S.box(0,2.55,-2.42,1.04,.36,.12,DARK);E.box(0,2.6,-2.355,.9,.26,.02,'#ff3b30');glow(0,2.72,-2.3,1.7,'#ff3b30',.55);
  S.cyl(2.9,0,1.9,.045,1.05,'#3a3b44');S.box(2.9,0,1.9,.5,.04,.5,DARK);S.box(2.9,1.05,1.9,.34,.3,.62,DARK);S.cyl(2.9,1.2,2.27,.11,.2,'#2a2b33',{rx:PI/2});E.box(2.9,1.36,1.66,.06,.06,.06,'#ff3b30');
  table(-2.8,1.95,.95,.62,.72,'#22232a');for(let i=0;i<6;i++){S.box(-3.15+i*.14,.72,1.95,.07,.02,.4,'#0c0d10');E.box(-3.15+i*.14,.74,1.85+((i*37)%5)*.05,.06,.03,.07,['#5ccb9b','#f0d48a','#ff6b5e'][i%3])}
  plant(-3.0,-1.55,.9);S.box(3.0,0,-1.5,.5,.5,.5,'#22232a');S.box(3.0,.5,-1.5,.44,.36,.44,'#2d2e38');
  desk(byId.stat,{tex:TX.bars});desk(byId.feed,{tex:TX.line});
},
gm(r){
  floorOf(r,'plank',['#55371f','#5e3e24','#4c301b']);
  S.box(0,0,1.6,5.2,.02,1.7,'#0d0d10',{grad:0});GT.box(0,.02,1.6,4.9,.006,1.4,GOLD,{grad:0});S.box(0,.026,1.6,4.7,.006,1.2,'#15151a',{grad:0});GT.cyl(0,.03,1.6,.42,.008,GOLD);
  /* whiteboard with a play on it */
  const wb=ctex(256,144);{const g=wb.g;g.fillStyle='#f4f3ee';g.fillRect(0,0,256,144);g.strokeStyle='#17181c';g.lineWidth=3;
    for(const[x,y]of[[60,96],[92,96],[124,96],[156,96],[188,96],[124,122]]){g.beginPath();g.arc(x,y,9,0,7);g.stroke()}
    g.strokeStyle='#c0392b';for(const[x,y]of[[70,52],[110,44],[150,52],[190,44],[40,30],[216,30]]){g.beginPath();g.moveTo(x-7,y-7);g.lineTo(x+7,y+7);g.moveTo(x+7,y-7);g.lineTo(x-7,y+7);g.stroke()}
    g.strokeStyle='#b8893a';g.lineWidth=4;g.beginPath();g.moveTo(188,86);g.quadraticCurveTo(230,60,226,16);g.stroke();g.beginPath();g.moveTo(60,86);g.lineTo(60,40);g.lineTo(26,20);g.stroke();g.beginPath();g.moveTo(124,112);g.lineTo(124,70);g.stroke();wb.needsUpdate=true}
  S.box(-2.05,0,-2.4,.08,.7,.3,DARK);S.box(-3.05,0,-2.4,.08,.7,.3,DARK);S.box(-1.05,0,-2.4,.08,.7,.3,DARK);
  S.box(-2.05,.7,-2.42,2.5,1.5,.08,'#d9d5c8');GT.box(-2.05,2.2,-2.42,2.54,.05,.12,GOLD);
  place(new T3.Mesh(new T3.PlaneGeometry(2.36,1.36),mat2(wb)),-2.05,1.45,-2.375,0);
  /* trophy case */
  shelf(2.05,-2.3,0,2.3,2.0,.46,'#1a1410',3,(i,y,len)=>{
    if(i===0){books(y,len,['#7a1f1f','#1f3b7a','#2a5a3a','#c9a44f','#3a3a42']);}
    if(i===1){cup(-.7,y,0,1.1);ball(.05,y,0,.5);cup(.75,y,0,.9)}
    if(i===2){cup(-.45,y,0,1.3);helmet(.5,y,0,'#0b0b0d',.3);GT.box(.5,y+.36,0,.04,.05,.3,GOLD)}
  });
  glow(2.05,1.5,-1.9,3.2,'#ffd27a',.28);
  S.box(-3.0,0,-.7,.5,.74,.5,'#1a1410');GT.sph(-3.0,1.06,-.7,.3,'#8a6a2c');GT.box(-3.0,.74,-.7,.2,.06,.2,GOLD);
  S.cyl(3.0,0,-.7,.16,.05,DARK);S.cyl(3.0,0,-.7,.03,1.7,'#3a3b44');L.cyl(3.0,1.7,-.7,.2,.3,'#ffe2ad');glow(3.0,1.85,-.7,2.2,'#ffcf87',.5);
  plant(-3.0,2.05);plant(3.0,2.05);
  desk(gm,{w:2.7,top:'#2a1a10',side:'#15100b',chair:'#5a2320',exec:true,tex:TX.line});
  GT.box(.85,.75,.44,.5,.1,.05,GOLD);ball(-.95,.78,.3,.8);S.box(-.95,.75,.3,.2,.04,.12,'#15100b');
  S.cyl(1.05,.75,.02,.05,.03,DARK);S.cyl(1.05,.78,.02,.015,.3,'#b8893a');L.box(1.05,1.06,-.04,.2,.07,.12,'#ffe2ad');glow(1.05,1.0,-.04,1.1,'#ffcf87',.55);
},
print(r){
  floorOf(r,'tile',['#8e897e','#847f74','#25252a'],1.15);
  /* wall of finished cards */
  for(const x of[-2.7,0,2.7])S.box(x,0,-2.44,.12,.42,.12,DARK);
  S.box(0,.4,-2.44,6.0,1.95,.08,'#0e0e11');GT.box(0,2.35,-2.44,6.04,.05,.12,GOLD);
  const foil=['#d6b25e','#7dd3fc','#f472b6','#a78bfa','#fb923c','#34d399','#f43f5e','#e5e7eb','#facc15','#60a5fa','#c084fc','#f0d48a'];
  for(let i=0;i<12;i++){const x=-2.5+(i%6)*1.0,y=.6+Math.floor(i/6)*.88;
    S.box(x,y,-2.39,.56,.76,.03,'#050506');E.box(x,y+.04,-2.372,.48,.68,.01,foil[i]);S.box(x,y+.3,-2.366,.4,.32,.006,'#101014',{grad:0});E.box(x,y+.12,-2.364,.34,.05,.004,'#f3f0e8');E.box(x,y+.36,-2.36,.14,.2,.004,foil[(i+5)%12])}
  glow(0,1.4,-1.9,7,'#f472b6',.16);
  /* the press */
  S.box(1.95,0,.25,1.9,1.05,1.25,'#a9adb6',{grad:.3});S.box(1.95,1.05,.25,1.94,.07,1.29,'#2d2e38');S.box(1.95,1.12,.05,1.3,.3,.7,'#8d919b');
  S.box(.99,.5,.25,.04,.14,.9,'#08080a');S.box(.72,.44,.25,.56,.04,.9,'#2d2e38');
  E.box(2.5,1.12,.74,.4,.22,.03,'#22d3ee',{rx:-.5});L.box(2.82,1.12,-.3,.08,.08,.08,'#5ccb9b');
  S.cyl(1.5,1.42,.05,.2,.9,'#f472b6',{rz:PI/2});GT.cyl(1.5,1.42,.05,.06,.96,GOLD,{rz:PI/2});S.box(1.07,1.12,.05,.06,.5,.2,'#8b8f98');S.box(1.93,1.12,.05,.06,.5,.2,'#8b8f98');
  /* cards that come off the press */
  const stack=[];for(let i=0;i<9;i++){const b=new Batch();b.box(0,0,0,.36,.014,.5,foil[(i*5)%12],{grad:0});const m=new T3.Mesh(b.geo(),MAT);m.castShadow=true;place(m,.7,.482+i*.016,.25,rnd(-.12,.12));m.visible=i<3;stack.push(m)}
  let n=3;hooks.push((ty,a)=>{if((ty==='done'||ty==='beat')&&a.id==='cards'){if(n>=9){n=0;stack.forEach(m=>m.visible=false)}stack[n++].visible=true}});
  /* inks, cutting table, boxed packs */
  [['#06b6d4',2.35,-1.7],['#ec4899',2.9,-1.75],['#facc15',2.6,-2.15],['#0b0b0d',3.1,-2.2]].forEach(([c,x,z])=>{S.cyl(x,0,z,.22,.52,c);S.cyl(x,.52,z,.23,.03,'#d9d5c8')});
  table(.2,-1.75,1.7,.75,.78,'#9b978c','#3a3b44');for(let i=0;i<4;i++)S.box(-.35+i*.32,.78,-1.75,.26,.01,.36,foil[i*2+1],{ry:rnd(-.2,.2),grad:0});S.box(.85,.78,-1.75,.05,.04,.6,'#8b8f98');
  for(let i=0;i<5;i++)S.box(-3.0+(i%2)*.42,Math.floor(i/2)*.3,-2.05+(i%2)*.08,.4,.3,.5,i%2?'#0b0b0d':'#c9a44f',{ry:(i%3)*.08});
  plant(3.0,2.05,.9);
  desk(byId.cards,{tex:TX.card});
  S.box(-2.35,.75,.42,.4,.02,.3,'#101114');E.box(-2.35,.772,.42,.32,.004,.22,'#f9a8d4');
},
trainer(r){
  floorOf(r,'tile',['#1f4b49','#255653','#0f2625'],.95);
  /* treatment table */
  leg4(-1.8,-1.85,2.0,.8,.62,'#8b8f98');S.box(-1.8,.62,-1.85,2.1,.14,.84,'#2dd4bf');S.box(-2.6,.76,-1.85,.4,.1,.6,'#f3f0e8');
  /* medicine cabinet on the far wall */
  pushAll(3.3,0,-1.3,-PI/2);
    S.box(0,0,0,1.5,1.85,.42,'#a9adb6',{grad:.25});S.box(0,.95,.215,1.4,.8,.01,'#9fc4d6',{grad:0});S.box(0,.1,.215,1.4,.75,.01,'#959aa4',{grad:0});
    E.box(0,1.55,.225,.34,.1,.01,'#ff3b30');E.box(0,1.55,.225,.1,.34,.01,'#ff3b30');
    for(let i=0;i<6;i++)S.cyl(-.5+i*.2,1.0,.14,.05,.16,['#f97316','#f3f0e8','#3b82f6','#facc15'][i%4]);
  popAll();
  /* dumbbells */
  S.box(1.5,0,-2.1,1.7,.08,.5,DARK);S.box(1.5,.5,-2.15,1.7,.06,.4,DARK);S.box(.7,0,-2.1,.06,.56,.4,DARK);S.box(2.3,0,-2.1,.06,.56,.4,DARK);
  for(let i=0;i<5;i++)for(const y of[.08,.56]){const x=.9+i*.3;S.cyl(x,y+.09,-2.22,.09,.1,'#0b0b0d',{rx:PI/2});S.cyl(x,y+.09,-2.0,.09,.1,'#0b0b0d',{rx:PI/2});S.cyl(x,y+.115,-2.11,.025,.2,'#b9bdc6',{rx:PI/2})}
  S.sph(-.2,.4,-1.95,.4,'#14b8a6');
  /* ice tub */
  S.cyl(-3.0,0,1.7,.48,.62,'#b9bdc6');E.cyl(-3.0,.6,1.7,.43,.03,'#a5e9ff');glow(-3.0,.8,1.7,1.6,'#7dd3fc',.3);
  S.box(3.1,0,1.8,.5,.9,.5,'#e9ecef');S.cyl(3.1,.9,1.8,.16,.4,'#7dd3fc');
  desk(byId.release,{tex:TX.video});desk(byId.bug,{tex:TX.code});
  S.box(-1.3,.75,.6,.24,.02,.32,'#8a6238',{ry:-.2});S.cyl(2.5,.76,.72,.09,.015,'#b9bdc6');S.cyl(2.5,.775,.72,.07,.005,'#cfe8f5');S.box(2.5,.76,.6,.02,.02,.16,'#3a2416');
},
comm(r){
  floorOf(r,'plank',['#8a6238','#946a3e','#7f5932']);
  S.box(0,0,1.2,1.4,.02,2.2,'#1d4a2e',{grad:0});GT.box(0,.02,1.2,1.2,.005,2.0,GOLD,{grad:0});S.box(0,.025,1.2,1.08,.005,1.88,'#215636',{grad:0});
  /* the big trophy */
  S.box(0,0,-1.95,.8,.95,.8,'#0e0e11');GT.box(0,.95,-1.95,.86,.05,.86,GOLD);GT.box(0,.3,-1.54,.5,.2,.02,GOLD);
  GT.box(0,1.0,-1.95,.34,.1,.34,GOLD);GT.cyl(0,1.1,-1.95,.06,.42,GOLD);GT.sph(0,1.78,-1.95,.22,GOLD,{sy:1.7,rz:.35});
  glow(0,1.6,-1.8,3,'#ffd27a',.5);L.box(-.6,1.0,-1.6,.1,.06,.1,'#ffe2ad');L.box(.6,1.0,-1.6,.1,.06,.1,'#ffe2ad');
  /* filing cabinets */
  for(const x of[-3.05,-2.4]){S.box(x,0,-2.05,.6,1.25,.6,'#6b6f7a',{grad:.25});for(let i=0;i<3;i++){S.box(x,.08+i*.4,-1.745,.52,.34,.01,'#7b808c',{grad:0});GT.box(x,.3+i*.4,-1.735,.18,.03,.02,GOLD)}}
  S.box(-2.4,1.25,-2.05,.3,.22,.3,'#101114');S.sph(-3.05,1.47,-2.05,.2,'#2563eb');S.cyl(-3.05,1.25,-2.05,.08,.06,'#8a6238');
  /* rulebooks */
  shelf(2.5,-2.28,0,1.9,1.8,.36,'#3a2416',3,(i,y,len)=>{books(y,len,i===1?['#0b0b0d','#f3f0e8']:['#7a1f1f','#1f3b7a','#2a5a3a','#c9a44f','#5b2a7a'])});
  /* clock + flags on the far wall */
  S.box(-3.25,0,1.85,.42,.6,.42,'#3a2416');S.box(-3.25,.6,1.85,.3,.02,.3,'#facc15',{ry:.4});S.box(-3.25,.62,1.85,.2,.02,.2,'#ef4444',{ry:-.2});
  plant(3.2,1.9);
  desk(byId.race,{tex:TX.bars,top:'#3a2416'});desk(byId.commish,{tex:TX.line,top:'#3a2416'});
  S.box(-1.3,.75,.62,.14,.05,.3,'#facc15',{ry:.3});S.box(2.5,.75,.6,.08,.08,.26,'#3a2416',{ry:.4});S.cyl(2.44,.75,.5,.05,.12,'#3a2416');
},
film(r){
  floorOf(r,'carpet',['#231a3a','#2e2250']);
  for(let i=0;i<7;i++){L.box(0,.006,-2.1+i*.72,.07,.02,.07,'#c4b5fd');}
  /* projection screen on the far wall */
  S.box(-3.42,.45,-.75,.1,1.95,3.3,'#0c0d10');GT.box(-3.42,2.4,-.75,.14,.05,3.34,GOLD);
  screen(TX.video,-3.36,1.42,-.75,3.1,1.74,PI/2);glow(-3.0,1.4,-.75,5.5,'#a78bfa',.28);
  /* projector on a tall stand */
  S.cyl(1.1,0,-1.9,.05,2.0,'#3a3b44');S.box(1.1,0,-1.9,.6,.04,.6,DARK);S.box(1.0,2.0,-1.9,.6,.24,.4,'#22232a');L.cyl(.68,2.12,-1.9,.08,.06,'#ffffff',{rz:PI/2});
  r.beam=[wp(.66,2.12,-1.9),wp(-3.3,1.42,-.75)];
  /* cinema seats */
  for(let i=0;i<3;i++){const z=-2.0+i*.62;S.box(2.95,0,z,.5,.4,.52,'#7a1f1f');S.box(3.2,.4,z,.12,.6,.52,'#8f2626');S.box(2.95,.4,z-.27,.5,.12,.06,'#0e0e11')}
  /* camera, clapper, popcorn, reels */
  S.cyl(3.0,0,1.8,.04,1.1,'#3a3b44');S.box(3.0,0,1.8,.5,.04,.5,DARK);S.box(3.0,1.1,1.8,.3,.3,.56,DARK);S.cyl(3.0,1.25,1.46,.1,.16,'#2a2b33',{rx:PI/2});E.box(3.0,1.42,2.0,.05,.05,.05,'#ff3b30');
  table(.3,2.0,.6,.6,.6,'#22232a');S.box(.3,.6,2.0,.26,.34,.26,'#e5383b');S.box(.3,.6,2.0,.1,.345,.27,'#f3f0e8');S.sph(.3,1.0,2.0,.17,'#f5e6a8');
  S.cyl(-.9,0,-2.2,.04,1.5,'#3a3b44');S.box(-.9,0,-2.2,.5,.04,.5,DARK);S.box(-.9,1.46,-2.24,.96,.68,.08,DARK);L.box(-.9,1.5,-2.19,.86,.6,.03,'#fff6e0');glow(-.9,1.8,-2.0,2.4,'#fff1cf',.4);
  S.box(2.0,0,2.0,.5,.06,.5,DARK);for(const y of[.06,.13,.2]){S.cyl(2.0,y,2.0,.24,.05,'#0e0e11');GT.cyl(2.0,y+.045,2.0,.06,.012,GOLD)}
  desk(byId.injury,{tex:TX.code});desk(byId.content,{tex:TX.video});
  S.box(2.55,.75,.62,.28,.2,.04,'#0b0b0d',{ry:.3,rx:-.3});S.box(2.55,.93,.6,.28,.05,.04,'#f3f0e8',{ry:.3,rx:-.3});
},
ticket(r){
  floorOf(r,'tile',['#a8a290','#2f6a3f','#17181c'],.85);
  /* mail cubbies on the far wall */
  pushAll(-3.3,0,-.8,PI/2);
    const env=['#f3f0e8','#facc15','#7dd3fc','#f9a8d4','#a7f3d0','#fb923c'];
    S.box(0,0,-.2,2.9,1.9,.04,'#3a2416');for(let i=0;i<=5;i++)S.box(-1.45+i*.58,0,0,.04,1.9,.44,'#4a3020');for(let j=0;j<=4;j++)S.box(0,.06+j*.46,0,2.9,.04,.44,'#4a3020');
    for(let i=0;i<5;i++)for(let j=0;j<4;j++){const k=(i*7+j*3)%5;for(let e=0;e<k;e++)S.box(-1.3+i*.58+e*.07,.1+j*.46,.05,.04,.26+((e*5)%3)*.04,.3,env[(i+j+e)%6],{rz:(e%2?.08:-.05)})}
  popAll();
  /* service counter by the window */
  S.box(2.2,0,2.05,2.3,.95,.5,'#3a2416',{grad:.25});GT.box(2.2,.95,2.05,2.36,.05,.56,GOLD);S.cyl(1.5,1.0,2.05,.13,.1,'#e5383b',{rx:PI/2});S.cyl(1.5,1.0,2.05,.05,.12,'#f3f0e8',{rx:PI/2});
  S.box(2.75,1.0,2.05,.4,.26,.34,'#22232a');E.box(2.75,1.2,1.93,.3,.1,.02,'#5ccb9b');GT.cyl(2.2,1.0,2.1,.07,.05,GOLD);GT.sph(2.2,1.09,2.1,.045,GOLD);
  /* suggestion box and parcels */
  S.box(1.6,0,-1.8,.6,.9,.6,'#101114');GT.box(1.6,.9,-1.8,.66,.06,.66,GOLD);S.box(1.6,.97,-1.8,.4,.02,.06,'#050506');S.box(1.5,.9,-1.8,.3,.24,.02,'#f3f0e8',{rz:.2});S.box(1.72,.92,-1.76,.26,.2,.02,'#facc15',{rz:-.25});
  [[2.9,0,-2.0,.7,.5,.6],[2.85,.5,-2.0,.5,.4,.5],[3.15,0,-1.35,.4,.34,.4],[2.2,0,-2.15,.5,.36,.4]].forEach(([x,y,z,w,h,d],i)=>{S.box(x,y,z,w,h,d,'#b48a5a',{ry:i*.13});S.box(x,y+h,z,w*.16,.006,d,'#d9c9a3',{ry:i*.13,grad:0})});
  /* pin board */
  S.box(.2,.55,-2.42,2.0,1.3,.06,'#a37c4c');S.box(.2,.55,-2.45,2.1,1.4,.04,'#3a2416');
  for(let i=0;i<10;i++)S.box(-.6+(i%5)*.4+rnd(-.05,.05),.7+Math.floor(i/5)*.55+rnd(-.04,.04),-2.385,.28,.3,.01,env[(i*3+1)%6],{rz:rnd(-.15,.15),grad:0});
  plant(-3.1,1.95);plant(.9,2.05,.8);
  desk(byId.feedback,{tex:TX.code});
  S.box(-2.45,.75,.62,.3,.08,.2,'#101114');S.box(-1.3,.75,.6,.3,.1,.24,'#f3f0e8');S.box(-1.3,.85,.6,.3,.01,.24,'#facc15',{grad:0});
},
equip(r){
  floorOf(r,'tile',['#676a72','#5f6269','#2a2b30'],1.2);
  for(let i=0;i<9;i++)S.box(-2.6+i*.65,.001,2.3,.33,.012,.2,i%2?'#facc15':'#101013',{grad:0});
  /* gear racks down both side walls */
  shelf(3.1,-1.0,-PI/2,2.9,1.8,.5,'#3a3b44',3,(i,y,len)=>{
    if(i===0)for(let k=0;k<5;k++)ball(-1.1+k*.55,y,0,rnd(0,3));
    if(i===1)for(let k=0;k<4;k++)helmet(-1.0+k*.67,y,0,k%2?'#0b0b0d':'#c9a44f',0);
    if(i===2)for(let k=0;k<4;k++){S.cone(-1.0+k*.67,y,0,.14,.34,'#ff6a1f');S.box(-1.0+k*.67,y,0,.32,.03,.32,'#ff6a1f')}
  });
  shelf(-3.1,-1.0,PI/2,2.9,1.8,.5,'#3a3b44',3,(i,y,len)=>{
    const tw=['#f3f0e8','#c9a44f','#0b0b0d','#f3f0e8','#38bdf8'];
    if(i<2)for(let k=0;k<5;k++)for(let e=0;e<2+((k+i)%2);e++)S.box(-1.1+k*.55,y+e*.09,0,.44,.08,.36,tw[(k+e+i)%5]);
    else for(let k=0;k<6;k++)S.cyl(-1.15+k*.46,y,0,.07,.26,k%2?'#38bdf8':'#f97316');
  });
  /* warming cabinet, coolers, laundry cart, mop */
  S.box(-3.0,0,1.85,.75,1.4,.65,'#7d828c',{grad:.25});for(let i=0;i<3;i++)E.box(-2.62,.25+i*.38,1.85,.02,.24,.5,'#ff8a1f');glow(-2.5,.75,1.85,2.4,'#ff8a1f',.45);
  table(2.9,1.95,.8,.6,.55,'#3a3b44');for(const z of[1.78,2.12]){S.cyl(2.9,.55,z,.17,.36,'#f97316');S.cyl(2.9,.91,z,.18,.05,'#f3f0e8')}
  S.box(-1.1,.12,-2.0,1.0,.6,.7,'#2563eb',{grad:.3});for(const k of[-1,1])for(const j of[-1,1])S.cyl(-1.1+k*.4,0,-2.0+j*.26,.06,.12,DARK);S.sph(-1.25,.78,-2.0,.3,'#f3f0e8',{sy:.6});S.sph(-.9,.76,-1.92,.24,'#c9a44f',{sy:.6});
  S.cyl(1.3,0,-2.05,.24,.4,'#facc15');S.cyl(1.43,.2,-2.0,.025,1.5,'#8a6238',{rz:-.22});S.box(1.28,.02,-1.7,.3,.08,.2,'#d9d5c8');
  for(const[x,z]of[[-.1,-2.1],[.35,-2.2]]){S.cyl(x,0,z,.2,1.1,'#c9a44f');S.cyl(x,1.1,z,.21,.05,'#0b0b0d')}
  S.sph(2.3,.24,-2.0,.36,'#101114',{sy:.7});ball(2.15,.4,-1.9,1);ball(2.45,.42,-2.05,2.2);
  desk(byId.cache,{tex:TX.bars});desk(byId.janitor,{tex:TX.code});
},
lock(r){
  floorOf(r,'tile',['#8f95a0','#848a96','#2a2c33'],.9);
  GT.box(0,.001,-.6,6.6,.006,.08,GOLD,{grad:0});GT.cyl(0,.002,-1.75,.5,.006,GOLD);S.cyl(0,.004,-1.75,.42,.006,'#0b0b0d');
  /* lockers down both side walls */
  const jersey=['#d6b25e','#0b0b0d','#f3f0e8','#d6b25e','#f97316'];
  for(const s of[-1,1]){pushAll(s*3.08,0,-.9,s>0?-PI/2:PI/2);
    for(let i=0;i<5;i++){const x=-1.12+i*.56;
      S.box(x,0,0,.54,1.8,.5,'#15161a',{grad:.2});GT.box(x,1.72,.255,.54,.05,.012,GOLD);
      if((i+(s>0?0:1))%2){S.box(x,.06,.255,.48,1.68,.01,'#22232a',{grad:0});for(let k=0;k<3;k++)S.box(x,1.4+k*.07,.262,.3,.025,.006,'#08080a',{grad:0});GT.box(x+.16,.9,.265,.04,.12,.02,GOLD)}
      else{S.box(x,.1,.2,.46,1.6,.02,'#08080a',{grad:0});S.box(x,.75,.22,.36,.56,.05,jersey[i]);S.box(x,1.31,.22,.4,.03,.2,'#8b8f98');helmet(x,1.36,.1,jersey[(i+2)%5],0)}
    }
  popAll()}
  /* bench */
  S.box(0,.4,-1.75,3.0,.07,.46,'#8a6238');for(const x of[-1.2,0,1.2])S.box(x,0,-1.75,.08,.4,.4,DARK);S.box(.8,.47,-1.75,.5,.07,.34,'#f3f0e8');helmet(-.9,.47,-1.75,'#c9a44f',2.6);
  S.box(-.3,0,-2.2,.3,.1,.14,'#f3f0e8',{ry:.3});S.box(.1,0,-2.25,.3,.1,.14,'#f3f0e8',{ry:-.2});
  /* timing board for the Speed Scout, patch notes board for Patch Notes */
  const tm=ctex(160,56);r.timer=tm;
  for(const x of[-2.9,-1.3,1.3,2.9])S.box(x,0,2.4,.08,.82,.08,DARK);
  S.box(-2.1,.8,2.38,1.9,.75,.1,'#0b0b0d');GT.box(-2.1,1.55,2.38,1.94,.04,.14,GOLD);screen(tm,-2.1,1.18,2.325,1.74,.6,PI);glow(-2.1,1.2,2.0,2.4,'#ff3b30',.22);
  S.box(2.1,.8,2.38,1.9,1.1,.08,'#a37c4c');S.box(2.1,.8,2.42,2.0,1.2,.05,'#3a2416');
  for(let i=0;i<8;i++)S.box(1.45+(i%4)*.43,.95+Math.floor(i/4)*.5,2.335,.32,.4,.008,i%3===1?'#fde68a':'#f3f0e8',{rz:rnd(-.1,.1),grad:0});
  desk(byId.speed,{tex:TX.line});desk(byId.notes,{tex:TX.code});
  S.cyl(-1.2,.76,.62,.09,.03,'#f3f0e8');S.box(2.4,.75,.6,.3,.03,.22,'#fde68a',{ry:.3});
},
sec(r){
  floorOf(r,'tile',['#2a2e39','#242833','#0d0e12'],1.2);
  for(let i=0;i<9;i++)S.box(2.5,.001,-2.3+i*.3,.14,.012,.3,i%2?'#ef4444':'#101013',{grad:0});
  /* camera wall the guards face */
  r.cctv=[];
  for(const s of[-1,1]){S.box(s*2.1,.45,2.38,2.3,1.5,.12,'#0b0b0d');GT.box(s*2.1,1.95,2.38,2.34,.04,.16,GOLD);S.box(s*2.1,0,2.38,.3,.45,.2,'#0b0b0d');
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){const m=screen(TX.cctv,s*2.1-.72+i*.72,.88+j*.66,2.31,.64,.56,PI,['#a7f3d0','#bfdbfe','#fde68a','#e9d5ff','#a7f3d0','#fecaca'][(i+j*3+(s>0?1:0))%6]);r.cctv.push(m)}}
  glow(0,1.3,1.9,6.5,'#34d399',.16);
  /* server racks with blinking lights */
  const ledA=new Batch(),ledB=new Batch();
  for(let i=0;i<3;i++){const z=-2.05+i*.74;S.box(3.02,0,z,.7,1.3,.66,'#0b0b0d',{grad:.15});GT.box(3.02,1.3,z,.72,.03,.68,GOLD);S.box(2.665,.1,z,.01,1.1,.56,'#15161a',{grad:0});
    for(let k=0;k<4;k++){S.box(2.66,.2+k*.24,z,.012,.16,.5,'#1d1e24',{grad:0});
      for(let e=0;e<4;e++){const c=['#5ccb9b','#5ccb9b','#f0d48a','#38bdf8'][(k+e+i)%4];(((k*3+e+i)%3)?E:((k+e)%2?ledA:ledB)).box(2.65,.26+k*.24,z-.18+e*.1,.012,.035,.04,c)}}}
  const mk=b=>{const m=place(new T3.Mesh(b.geo(),MATE),0,0,0);if(REC)REC.live[REC.live.length-1].at=[2.66,.6,-1.3];return m},la=mk(ledA),lb=mk(ledB);
  DYN.push(t=>{la.visible=Math.sin(t*9)>-.2;lb.visible=Math.sin(t*5.3+1)>.1});
  glow(2.5,.7,-1.3,2.4,'#5ccb9b',.18);
  /* alarm beacon */
  S.cyl(-3.05,0,-2.25,.05,2.1,'#3a3b44');S.cyl(-3.05,2.1,-2.25,.14,.08,DARK);
  const bm=new T3.Mesh(new T3.SphereGeometry(.15,12,8),new T3.MeshBasicMaterial({color:C('#5a0d08'),toneMapped:false}));place(bm,-3.05,2.28,-2.25,0);
  r.beacon=bm;r.beaconGlow=glow(-3.05,2.3,-2.25,.01,'#ff2d20',.9,true);
  /* vault door */
  S.box(-3.36,.2,.6,.14,1.7,1.5,'#3a3b44');S.cyl(-3.27,1.05,.6,.62,.1,'#8b8f98',{rz:PI/2});GT.cyl(-3.2,1.05,.6,.14,.1,GOLD,{rz:PI/2});for(let i=0;i<3;i++)S.box(-3.2,1.02,.6,.04,.06,1.0,'#b9bdc6',{rx:i*PI/3});
  S.box(-1.2,0,-2.15,.5,.9,.45,'#22232a');S.box(-1.2,.9,-2.15,.34,.36,.3,'#101114');E.box(-1.2,1.1,-1.99,.06,.04,.01,'#ff3b30');
  S.box(.2,0,-2.15,.8,.5,.5,'#3a3b44');S.box(.2,.5,-2.15,.6,.06,.4,'#f9a8d4');
  desk(byId.sec,{tex:TX.cctv});desk(byId.errors,{tex:TX.bars});
  S.box(-1.25,.75,.62,.34,.06,.26,'#f9a8d4',{ry:.2});S.box(2.3,.75,.62,.2,.2,.2,'#facc15');
},
/* ---- the two open lots: break spots today, offices whenever they are needed ---- */
cafe(r){lotBase(r,'OPEN LOT');
  /* coffee cart under a striped awning */
  S.box(0,0,-1.7,2.5,.95,1.05,'#3a2416',{grad:.3});S.box(0,.95,-1.7,2.66,.07,1.2,'#d9d5c8');GT.box(0,.5,-1.17,1.5,.22,.02,GOLD);
  for(const i of[-1,1])for(const j of[-1,1])S.cyl(i*1.2,0,-1.7+j*.5,.035,2.25,'#15161a');
  for(let i=0;i<6;i++)S.box(-1.15+i*.46,2.22,-1.7,.46,.07,1.5,i%2?'#0b0b0d':GOLD2,{rx:.12,grad:0});
  S.box(-.7,1.02,-1.75,.6,.42,.44,'#b9bdc6');S.box(-.7,1.44,-1.75,.5,.1,.36,'#8b8f98');L.box(-.86,1.2,-1.52,.07,.07,.02,'#5ccb9b');
  for(let i=0;i<4;i++)S.cyl(.25+i*.22,1.02,-1.5,.06,.15,'#f3f0e8');S.cyl(.95,1.02,-1.9,.12,.3,'#8a6238');
  E.box(0,1.75,-2.2,1.5,.5,.04,'#2a1a10');for(let i=0;i<3;i++)E.box(-.45,1.6+i*.14,-2.175,.5,.05,.01,i?'#f3f0e8':GOLD2);E.box(.4,1.76,-2.175,.3,.3,.01,'#f59e0b');
  glow(0,1.6,-1.2,4.6,'#ffcf87',.42);
  lotTables(r,'#3a2416',t=>{S.cyl(t-.16,1.07,1.2,.055,.14,'#f3f0e8');S.cyl(t+.18,1.07,1.32,.055,.14,'#f3f0e8')});
},
yard(r){lotBase(r,'OPEN LOT');
  /* food truck */
  pushAll(0,0,-1.85,0);
    S.rbox(-.35,.38,0,3.3,1.55,1.5,.12,'#d6b25e');S.rbox(1.72,.38,0,.95,1.15,1.44,.12,'#0b0b0d');S.box(1.9,.95,0,.52,.5,1.3,'#9fc4d6',{grad:0});
    S.box(-.35,.72,0,3.32,.16,1.52,'#0b0b0d',{grad:0});for(const x of[-1.3,1.55])for(const z of[-.72,.72])S.cyl(x,.02,z,.3,.2,'#101114',{rx:PI/2});
    E.box(-.5,1.25,.76,1.7,.6,.02,'#ffe6b0');S.box(-.5,1.12,.95,1.9,.05,.4,'#d9d5c8');S.box(-.5,1.9,1.0,2.1,.06,.62,'#0b0b0d',{rx:.25});
    for(let i=0;i<3;i++)S.cyl(-1.0+i*.5,1.17,.95,.07,.16,['#ef4444','#facc15','#f3f0e8'][i]);
    GT.box(.9,1.5,.76,.5,.26,.02,GOLD);L.box(2.2,.62,.5,.04,.14,.2,'#fff5dc');L.box(2.2,.62,-.5,.04,.14,.2,'#fff5dc');
  popAll();
  glow(-.5,1.3,-.8,4.6,'#ffcf87',.42);
  lotTables(r,'#5b4630',t=>{S.box(t-.1,1.07,1.25,.26,.07,.2,'#ef4444',{ry:.3});S.cyl(t+.2,1.07,1.15,.055,.16,'#facc15')});
}
};
/* what both open lots share: lawn, a paved path in, festoon lights, trees and a sign */
function lotBase(r,txt){
  const w=r.w-.12,d=r.d-.12;
  F.box(0,-.1,0,w,.1,d,'#1c5230',{grad:0});
  for(let i=0;i<7;i++)for(let j=0;j<4;j++){if((i===0||i===6)&&j<2)continue;F.box(-3.3+i*1.1,0,2.9-j*1.08,1.04,.02,1.02,(i+j)%2?'#42434e':'#3a3b45',{grad:0})}
  for(const k of[-1,1]){S.box(k*(w/2-.1),0,0,.2,.16,d,'#15161a');GT.box(k*(w/2-.1),.16,0,.22,.03,d,GOLD)}
  S.box(0,0,-(d/2-.1),w,.16,.2,'#15161a');GT.box(0,.16,-(d/2-.1),w,.03,.22,GOLD);
  /* festoon lights strung between four poles */
  const P=[[-4.3,-2.9],[4.3,-2.9],[4.3,2.9],[-4.3,2.9]];
  for(const[x,z]of P){S.cyl(x,0,z,.05,2.75,'#15161a');GT.cyl(x,2.75,z,.07,.05,GOLD)}
  for(let k=0;k<4;k++){const a=P[k],b=P[(k+1)%4],n=k%2?8:11;
    for(let i=1;i<n;i++){const f=i/n,sag=Math.sin(f*PI)*.42;L.add(G.oct,lerp(a[0],b[0],f),2.72-sag,lerp(a[1],b[1],f),.17,.2,.17,i%2?'#ffd98a':'#fff1cf')}}
  glow(0,2.3,0,9,'#ffcf87',.2);glow(-3,2.2,1.2,3.4,'#ffcf87',.3);glow(3,2.2,1.2,3.4,'#ffcf87',.3);
  tree(-3.7,-2.2,1.25,true);tree(3.7,-2.2,1.15,false);
  /* sign by the entrance */
  const t=ctex(256,64),g=t.g;g.fillStyle='#08080a';g.fillRect(0,0,256,64);g.strokeStyle=GOLD;g.lineWidth=3;g.strokeRect(4,4,248,56);g.fillStyle=GOLD2;g.font='44px '+FD;g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,35);t.needsUpdate=true;
  for(const k of[-1,1])S.box(-3.9+k*.62,0,3.2,.07,.7,.07,'#15161a');S.box(-3.9,.66,3.2,1.5,.42,.07,'#0b0b0d');
  place(new T3.Mesh(new T3.PlaneGeometry(1.44,.36),new T3.MeshBasicMaterial({map:t,toneMapped:false})),-3.9,.87,3.24,0);
  const pl=new T3.PointLight(C(r.lamp),1,11,1.3);pl.position.copy(wp(0,2.6,0));scene.add(pl);roomLights.push(pl);r.light=pl;
}
function lotTables(r,col,top){for(const t of[-3,3]){S.cyl(t,0,1.25,.3,.04,'#15161a');S.cyl(t,0,1.25,.05,1.0,'#15161a');S.cyl(t,1.0,1.25,.42,.06,col);GT.cyl(t,1.06,1.25,.43,.012,GOLD);top(t)}}
/* the standard fit-out any new office gets until someone designs it a room of its own */
function standardRoom(r){
  floorOf(r,'carpet',['#1b1c22','#26272f']);
  const hd=r.d/2-.3;
  S.box(0,.35,-hd+.12,5.8,2.05,.14,'#0c0d10');GT.box(0,2.4,-hd+.12,5.84,.05,.18,GOLD);
  screen(TX.bars,-1.88,1.42,-hd+.2,1.74,1.08,0);screen(TX.code,0,1.42,-hd+.2,1.74,1.08,0);screen(TX.line,1.88,1.42,-hd+.2,1.74,1.08,0);glow(0,1.4,-hd+.6,7,r.acc,.18);
  plant(-4.2,-hd+.5);plant(4.2,-hd+.5);plant(-4.2,hd-.5,.9);plant(4.2,hd-.5,.9);
  for(const a of r.who)desk(a,{});
}
/* move what an office's builder made for the old, smaller room out to where it belongs in the new one.
   Pieces that touch are one object and move as one; objects against a wall stay against that wall. */
function settle(r){
  const P=REC.prims,n=P.length,par=new Int32Array(n);for(let i=0;i<n;i++)par[i]=i;
  const find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i},e=.03,fl=P.map(p=>p.a[4]-p.a[1]<=.036&&p.a[1]<.07);
  for(let i=0;i<n;i++){const A=P[i];if(A.fix)continue;const a=A.a;
    for(let j=i+1;j<n;j++){const B=P[j];if(B.fix||fl[i]!==fl[j])continue;const b=B.a;
      if(a[0]<=b[3]+e&&b[0]<=a[3]+e&&a[1]<=b[4]+e&&b[1]<=a[4]+e&&a[2]<=b[5]+e&&b[2]<=a[5]+e){const x=find(i),y=find(j);if(x!==y)par[x]=y}}}
  const CL={};
  for(let i=0;i<n;i++){if(P[i].fix)continue;const k=find(i),c=CL[k]||(CL[k]={a:[1e9,1e9,1e9,-1e9,-1e9,-1e9],tag:null}),a=P[i].a;
    for(let q=0;q<3;q++){c.a[q]=Math.min(c.a[q],a[q]);c.a[q+3]=Math.max(c.a[q+3],a[q+3])}if(P[i].tag)c.tag=P[i].tag}
  const fx0=FACE(r.w0),fx1=FACE(r.w),fz0=FACE(r.d0),fz1=FACE(r.d),T=.45;
  const shift=a=>{const Lf=a[0]<-fx0+T,Rt=a[3]>fx0-T,Bk=a[2]<-fz0+T,Fr=a[5]>fz0-T,cx=(a[0]+a[3])/2,cz=(a[2]+a[5])/2;
    return[Lf&&Rt?0:Lf?fx0-fx1:Rt?fx1-fx0:cx*((fx1-.7)/(fx0-.7)-1),Bk&&Fr?0:Bk?fz0-fz1:Fr?fz1-fz0:zmap(r,cz)-cz]};
  const list=Object.values(CL);for(const c of list)c.d=c.tag?[c.tag.dx,c.tag.dz]:shift(c.a);
  const M=new T3.Matrix4().makeRotationY(r.rot).setPosition(r.cx,FY,r.cz),cs=Math.cos(r.rot),sn=Math.sin(r.rot),Z=[0,0];
  for(let i=0;i<n;i++){const A=P[i],d=A.fix?Z:CL[find(i)].d,p=A.b.p,nn=A.b.n;
    for(let k=A.s;k<A.e;k+=3){const x=p[k]+d[0],z=p[k+2]+d[1];p[k]=r.cx+x*cs+z*sn;p[k+1]+=FY;p[k+2]=r.cz-x*sn+z*cs;const nx=nn[k],nz=nn[k+2];nn[k]=nx*cs+nz*sn;nn[k+2]=-nx*sn+nz*cs}}
  for(const o of REC.live){const el=o.obj&&o.obj.matrix.elements,q=o.at||(o.v?[o.v.x,o.v.y,o.v.z]:[el[12],el[13],el[14]]);
    let best=null,bd=1.6;for(const c of list){const a=c.a,d=Math.hypot(Math.max(a[0]-q[0],0,q[0]-a[3]),Math.max(a[1]-q[1],0,q[1]-a[4]),Math.max(a[2]-q[2],0,q[2]-a[5]));if(d<bd){bd=d;best=c}}
    const d=best?best.d:shift([q[0],q[1],q[2],q[0],q[1],q[2]]);
    if(o.v){o.v.x+=d[0];o.v.z+=d[1];o.v.applyMatrix4(M)}else{_m.makeTranslation(d[0],0,d[1]);o.obj.matrix.premultiply(_m).premultiply(M)}}
}
function buildRooms(){
  for(const r of ROOMS){
    pushAll(r.cx,FY,r.cz,r.rot);
    if(r.open){BUILD[r.id](r);r.label=wp(0,1.4,r.d/2-.1);r.center=wp(0,.9,0)}
    else{shell(r);for(let i=r.who.length;i<r.desks.length;i++)spareDesk(r.desks[i][0],r.desks[i][1]);
      if(!BUILD[r.id])standardRoom(r);else for(const a of r.who)if(a.di>=r.desks0.length)desk(a,{})}   // someone new in an open seat gets a standard desk
    popAll();
    if(!r.open&&BUILD[r.id]){REC={prims:[],live:[],fix:false,tag:null};BUILD[r.id](r);settle(r);REC=null}
  }
}
