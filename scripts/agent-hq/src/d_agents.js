/* ================= the agents: rounded bodies, jointed arms and legs ================= */
const CH=new T3.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:0});
const shade=(hex,k)=>'#'+new T3.Color(hex).multiplyScalar(k).getHexString();
function outfit(a){
  const c=a.col;
  switch(a.fit){
    case'suit':return{body:'#1b1b21',sleeve:'#1b1b21',long:1,pants:'#1b1b21',shoes:'#0b0b0d'};
    case'ref':return{body:'#f3f0e8',sleeve:'#f3f0e8',pants:'#0b0b0d',shoes:'#0b0b0d'};
    case'coverall':return{body:'#6b7585',sleeve:'#6b7585',long:1,pants:'#6b7585',shoes:'#3a2416'};
    case'guard':return{body:'#22305a',sleeve:'#22305a',long:1,pants:'#161d33',shoes:'#0b0b0d'};
    case'coat':return{body:'#9a7850',sleeve:'#9a7850',long:1,pants:'#3a2c20',shoes:'#2a1c12'};
    case'hoodie':return{body:c,sleeve:c,long:1,pants:'#23242c',shoes:'#f3f0e8'};
    case'vest':return{body:'#f3f0e8',sleeve:'#f3f0e8',pants:'#2c3448',shoes:'#3a2416'};
    case'apron':return{body:'#f3f0e8',sleeve:'#f3f0e8',pants:'#23242c',shoes:'#f3f0e8'};
    default:return{body:c,sleeve:c,pants:'#1d1e26',shoes:'#f3f0e8'};
  }
}
function torsoGeo(a,f){
  const b=new Batch(),c=a.col,W='#f3f0e8',BK='#0b0b0d',z=.172;
  b.rbox(0,0,0,.56,.52,.34,.11,f.body,{grad:.2,hi:1});
  if(a.fit==='jersey'){b.rbox(0,.37,0,.575,.16,.355,.07,W,{grad:0});b.box(0,.1,z,.2,.2,.012,W,{grad:0});b.box(0,.1,-z,.26,.24,.012,W,{grad:0});b.rbox(0,0,0,.57,.09,.35,.04,shade(c,.6),{grad:0})}
  if(a.fit==='suit'){b.box(0,.17,z,.15,.32,.012,W,{grad:0});b.box(0,.12,z+.008,.06,.34,.012,GOLD,{grad:0});b.box(-.19,.3,z-.004,.09,.04,.014,GOLD,{grad:0});for(const k of[-1,1])b.box(k*.105,.22,z+.004,.07,.3,.012,BK,{rz:-k*.24,grad:0})}
  if(a.fit==='ref'){for(const x of[-.21,-.07,.07,.21])b.rbox(x,.01,0,.07,.5,.352,.03,BK,{grad:0});b.box(.1,.3,z+.014,.08,.05,.04,GOLD,{grad:0})}
  if(a.fit==='coverall'){b.box(0,.2,z,.2,.15,.012,'#4b5563',{grad:0});b.rbox(0,0,0,.575,.08,.355,.03,'#4b5563',{grad:0});b.box(.16,.36,z,.12,.06,.012,W,{grad:0})}
  if(a.fit==='guard'){b.box(-.16,.32,z,.09,.11,.014,GOLD,{grad:0});b.rbox(0,0,0,.575,.09,.355,.03,BK,{grad:0});b.box(0,.02,z+.008,.1,.05,.012,GOLD,{grad:0});for(const k of[-1,1])b.rbox(k*.24,.49,0,.14,.05,.2,.02,c,{grad:0})}
  if(a.fit==='coat'){b.rbox(0,-.17,0,.6,.3,.37,.09,f.body,{grad:.1});b.box(0,-.05,z+.014,.03,.52,.012,'#5a4028',{grad:0});b.rbox(0,.42,0,.6,.12,.38,.05,'#6f5334',{grad:0});for(const y of[.08,.24])b.sph(.07,y,z+.02,.022,'#3a2c20')}
  if(a.fit==='hoodie'){b.rbox(0,.36,-.15,.46,.24,.2,.09,shade(c,.78));b.box(0,.07,z,.3,.14,.012,shade(c,.7),{grad:0});for(const k of[-1,1])b.box(k*.06,.32,z,.016,.15,.012,W,{grad:0})}
  if(a.fit==='vest'){for(const k of[-1,1]){b.rbox(k*.168,0,0,.25,.5,.36,.07,c,{grad:.12});b.rbox(k*.168,.2,0,.255,.05,.365,.02,W,{grad:0})}}
  if(a.fit==='apron'){b.box(0,-.08,z+.004,.44,.46,.014,c,{grad:.12});b.box(0,.36,z+.004,.2,.12,.014,c,{grad:0});b.box(0,.02,z+.014,.24,.12,.008,shade(c,.72),{grad:0})}
  return b.geo();
}
const upperGeo=(a,f)=>{const b=new Batch();b.rbox(0,-.25,0,.17,.3,.19,.08,f.sleeve,{grad:.1});return b.geo()};
const foreGeo=(a,f)=>{const b=new Batch();b.rbox(0,-.2,0,.15,.24,.17,.07,f.long?f.sleeve:a.skin,{grad:.05});b.sph(0,-.23,0,.092,a.skin,{grad:.05});return b.geo()};
const thighGeo=(a,f)=>{const b=new Batch();b.rbox(0,-.22,0,.21,.26,.23,.09,f.pants,{grad:.12});return b.geo()};
const shinGeo=(a,f)=>{const b=new Batch();b.rbox(0,-.16,0,.19,.19,.21,.07,f.pants,{grad:.1});b.rbox(0,-.245,.05,.22,.115,.34,.05,f.shoes,{grad:.15});b.box(0,-.245,.05,.2,.03,.32,shade(f.shoes,.45),{grad:0});return b.geo()};
function headGeo(a){
  const b=new Batch(),sk=a.skin,hr=a.hairC,H=a.hat,z=.3,BK='#0b0b0d',W='#f3f0e8';
  b.rbox(0,0,0,.66,.6,.6,.17,sk,{grad:.1,hi:1});
  for(const k of[-1,1]){b.sph(k*.335,.27,0,.07,sk);b.sph(k*.2,.19,z-.02,.055,'#ee8f7d',{sz:.3,grad:0});b.rbox(k*.14,.4,z-.012,.13,.035,.03,.015,hr,{grad:0,rz:-k*.08})}
  const covered=H==='beanie'||H==='hardhat'||H==='police'||H==='fedora'||H==='cap'||H==='flatcap';
  if(a.hair==='long'){b.rbox(0,-.1,-.2,.7,.66,.26,.12,hr);for(const k of[-1,1])b.rbox(k*.32,0,-.02,.1,.44,.3,.05,hr)}
  else b.rbox(0,.14,-.19,.68,.4,.26,.11,hr);
  if(!covered){
    if(a.hair==='curly'){for(const[x,y,zz]of[[-.2,.56,.12],[.2,.56,.12],[0,.62,.02],[-.25,.56,-.14],[.25,.56,-.14],[0,.6,-.2],[-.12,.64,-.06],[.14,.63,-.08],[0,.56,.2]])b.sph(x,y,zz,.17,hr)}
    else b.rbox(0,a.hair==='slick'?.47:.44,-.02,.7,a.hair==='slick'?.19:.24,.66,.12,hr,{hi:1,grad:.1});
    if(a.hair==='bun')b.sph(0,.76,-.14,.15,hr);
    if(a.hair==='pony'){b.sph(0,.44,-.38,.1,hr);b.rbox(0,0,-.44,.15,.4,.14,.06,hr)}
    for(const k of[-1,1])b.rbox(k*.325,.3,-.05,.05,.22,.34,.02,hr);
  }
  if(H==='cap'){const c=a.fit==='ref'?BK:a.fit==='coverall'?'#4b5563':a.col;b.rbox(0,.43,-.01,.72,.26,.68,.14,c,{hi:1});b.rbox(0,.44,.42,.52,.045,.3,.02,shade(c,.68));b.sph(0,.69,-.01,.04,shade(c,.68))}
  if(H==='beanie'){b.rbox(0,.4,0,.72,.34,.67,.17,a.col,{hi:1,grad:.1});b.rbox(0,.38,0,.745,.12,.69,.05,W);b.sph(0,.8,0,.12,W)}
  if(H==='hardhat'){b.rbox(0,.42,0,.73,.3,.68,.19,'#facc15',{hi:1,grad:.08});b.rbox(0,.42,.04,.86,.05,.86,.02,'#eab308');b.rbox(0,.68,0,.12,.06,.56,.03,'#eab308')}
  if(H==='police'){b.rbox(0,.44,0,.74,.26,.68,.1,'#22305a',{hi:1});b.rbox(0,.43,0,.755,.08,.695,.03,BK);b.rbox(0,.43,.4,.5,.04,.24,.02,BK);b.box(0,.56,.345,.1,.1,.012,GOLD,{grad:0})}
  if(H==='fedora'){b.cyl(0,.45,0,.52,.04,'#5a4028');b.rbox(0,.47,0,.6,.28,.56,.11,'#6f5334',{hi:1});b.rbox(0,.48,0,.615,.07,.575,.03,BK)}
  if(H==='beret'){b.sph(.06,.68,0,.42,'#b91c1c',{sy:.36,rz:-.14});b.sph(.06,.82,0,.035,'#b91c1c')}
  if(H==='flatcap'){b.rbox(0,.45,.04,.74,.2,.76,.09,'#5b6472',{hi:1});b.rbox(0,.45,.44,.48,.04,.16,.02,'#4a525e')}
  if(H==='visor'){b.rbox(0,.45,-.02,.715,.09,.675,.04,BK);b.rbox(0,.47,.42,.58,.03,.3,.015,'#22c55e')}
  if(H==='headband')b.rbox(0,.46,-.02,.715,.1,.675,.04,W,{grad:0});
  if(H==='headset'||H==='phones'){const ph=H==='phones',c=ph?a.col:'#17181c',t=ph?.11:.065,cu=ph?W:c;
    b.rbox(0,.66,0,.5,.05,t,.02,c);for(const k of[-1,1]){b.rbox(k*.31,.46,0,.05,.28,t,.02,c,{rz:k*.5});b.rbox(k*.365,.14,0,.1,.3,.26,.05,cu)}
    if(!ph){b.box(.37,.12,.2,.03,.03,.3,c);b.sph(.3,.135,.34,.045,c)}}
  if(a.glasses){for(const k of[-1,1]){b.rbox(k*.15,.2,z,.21,.16,.03,.03,BK,{grad:0});b.box(k*.15,.215,z+.017,.15,.1,.006,'#cfeaff',{grad:0})}b.box(0,.28,z+.004,.1,.025,.02,BK,{grad:0})}
  if(a.shades)b.rbox(0,.2,z-.002,.58,.15,.05,.03,'#050506',{grad:0});
  if(a.pencil)b.box(.37,.34,.03,.03,.03,.36,'#facc15',{rx:.2});
  return b.geo();
}
const eyesGeo=(()=>{const b=new Batch();for(const k of[-1,1]){b.sph(k*.14,0,.302,.058,'#17171c',{sy:1.3,sz:.28,grad:0});b.sph(k*.14+.02,.034,.318,.018,'#ffffff',{sz:.4,grad:0})}return b.geo()})();
const mouthGeo=(()=>{const b=new Batch();b.sph(0,0,.3,.05,'#5a2620',{sy:.42,sz:.25,grad:0});return b.geo()})();
const cupGeo=new T3.CylinderGeometry(.055,.045,.14,10),cupMat=new T3.MeshStandardMaterial({color:0xf3f0e8,roughness:.6}),paperGeo=new T3.BoxGeometry(.24,.3,.02),blobGeo=new T3.PlaneGeometry(1,1);
const blobMat=new T3.MeshBasicMaterial({map:glowTex,color:0,transparent:true,opacity:.5,depthWrite:false});
const AV={};
function makeAgent(a){
  const f=outfit(a),g=new T3.Group(),body=new T3.Group();g.add(body);
  const mk=(geo,par,x,y,z)=>{const m=new T3.Mesh(geo,CH);m.position.set(x||0,y||0,z||0);m.castShadow=true;par.add(m);return m};
  const grp=(par,x,y,z)=>{const o=new T3.Group();o.position.set(x,y,z);par.add(o);return o};
  const v={g,body},th=thighGeo(a,f),sh=shinGeo(a,f),up=upperGeo(a,f),fo=foreGeo(a,f);
  for(const[s,k]of[['L',-1],['R',1]]){v['leg'+s]=grp(body,k*.14,.445,0);mk(th,v['leg'+s]);v['kn'+s]=grp(v['leg'+s],0,-.2,0);mk(sh,v['kn'+s])}
  v.torso=grp(body,0,.44,0);mk(torsoGeo(a,f),v.torso);
  for(const[s,k]of[['L',-1],['R',1]]){v['arm'+s]=grp(v.torso,k*.365,.46,0);mk(up,v['arm'+s]);v['el'+s]=grp(v['arm'+s],0,-.22,0);mk(fo,v['el'+s])}
  v.head=grp(v.torso,0,.5,0);mk(headGeo(a),v.head);
  v.eyes=mk(eyesGeo,v.head,0,.27,a.glasses?.028:0);v.eyes.castShadow=false;if(a.shades)v.eyes.visible=false;
  v.mouth=mk(mouthGeo,v.head,0,.13,0);v.mouth.castShadow=false;
  v.paper=new T3.Mesh(paperGeo,new T3.MeshStandardMaterial({color:0xffffff,roughness:.9}));v.paper.position.set(0,-.3,.1);v.paper.rotation.x=1.1;v.paper.visible=false;v.elR.add(v.paper);
  v.cup=new T3.Mesh(cupGeo,cupMat);v.cup.position.set(0,-.34,.07);v.cup.rotation.x=1.25;v.cup.visible=false;v.cup.castShadow=true;v.elR.add(v.cup);
  const bl=new T3.Mesh(blobGeo,blobMat);bl.rotation.x=-PI/2;bl.position.y=.014;bl.scale.setScalar(1.05);bl.renderOrder=1;g.add(bl);
  v.pm=new T3.MeshBasicMaterial({color:0xffffff,toneMapped:false});v.pb=new T3.Mesh(G.oct,v.pm);g.add(v.pb);
  v.pgm=glowMat('#ffffff',.6);v.pg=new T3.Sprite(v.pgm);v.pg.renderOrder=5;g.add(v.pg);
  g.position.set(a.x,FY,a.z);g.rotation.y=a.h;g.scale.setScalar(1.12);scene.add(g);
  v.h=a.h;v.sit=1;v.ph=Math.random()*6;v.seed=a.i*1.7;v.blink=rnd(1,4);v.sc='';v.by=0;v.sq=0;v.idle=rnd(2,9);v.act=null;v.dir=a.desk[0]>0?1:-1;
  return v;
}
const damp=(c,t,dt,k)=>c+(t-c)*(1-Math.exp(-dt*k));
const angTo=(c,t,dt,k)=>{const d=((t-c+PI)%(2*PI)+2*PI)%(2*PI)-PI;return c+d*(1-Math.exp(-dt*k))};
function animAgent(a,v,dt,t){
  const st=a.state,walking=st==='walk',seated=a===gm||st==='work'||st==='oncall';
  v.g.position.x=a.x;v.g.position.z=a.z;
  v.h=angTo(v.h,a.h,dt,walking?11:7);v.g.rotation.y=v.h;
  v.sit=damp(v.sit,seated?1:0,dt,9);
  const carry=(walking&&a.dest==='gm')||st==='report',bad=a.why==='flag'&&carry;
  /* joint targets: th=thigh kn=knee up=upper arm el=elbow z=arm out to the side wz=forearm wave */
  let thL=0,thR=0,knL=.05,knR=.05,upL=.06,upR=.06,elL=-.2,elR=-.2,zL=0,zR=0,wz=0,by=0,tx=0,ty=0,hx=0,hy=0,hz=0,sq=0,eye=1,mo=1;
  if(st!=='work'||a.flag||a.cheer>0){v.act=null;if(v.idle<1)v.idle=rnd(3,8)}
  if(walking){
    const run=a.spd>3.2,go=cl(a.v/1.3,0,1),amp=(run?.9:.6)*go;v.ph+=dt*a.v*(run?3.7:4.7);const s=Math.sin(v.ph),c=Math.cos(v.ph);
    thL=-s*amp-.06*go;thR=s*amp-.06*go;knL=Math.max(0,c)*amp*1.6+.06;knR=Math.max(0,-c)*amp*1.6+.06;
    upL=s*amp*.85;upR=-s*amp*.85;elL=(run?-1.35:-.42)+Math.min(0,s)*.3*go;elR=(run?-1.35:-.42)+Math.min(0,-s)*.3*go;
    by=Math.abs(c)*(run?.075:.04)*go;tx=(run?.22:.06)*go;ty=s*.14*go;hy=-ty*.6;sq=(Math.abs(c)-.5)*.03*go;
    if(carry&&!bad){upR=-.72;elR=-1.2+s*.05}
    if(bad){upR=-2.75+s*.2;elR=-.25;zR=.35;mo=1.7;eye=1.3}
    else if(a.greet>0&&!carry){upR=-2.5;zR=.45;elR=-.5;wz=Math.sin(t*14)*.5;mo=1.3}
    if(a.lookAt!==null)hy+=cl(a.lookAt,-.75,.75);
  }else if(st==='alarm'){
    const j=Math.abs(Math.sin(t*10));by=j*.26;sq=(j-.4)*.14;thL=thR=-.5*j;knL=knR=.9*j;
    upL=upR=-2.95;elL=elR=-.2+Math.sin(t*20)*.15;zL=-.55;zR=.55;hx=-.25;eye=1.45;mo=2.1;
  }else if(st==='report'){
    const k=t*5+v.seed;upR=-.9;elR=-1.3+Math.sin(k)*.45;upL=-.1;elL=-.3;hx=Math.sin(k*.8)*.07;by=Math.abs(Math.sin(k*.5))*.02;ty=Math.sin(k*.4)*.08;mo=1+Math.abs(Math.sin(k*1.7))*.6;
    if(bad){upL=upR=-2.2+Math.sin(t*9)*.3;elL=elR=-.6+Math.cos(t*9)*.4;zL=-.5;zR=.5;mo=1.8;eye=1.3}
  }else if(st==='break'){
    const k=t*1.5+v.seed,kind=a.spot?a.spot.kind:'watch';
    if(kind==='watch'){   // forearms on the rail, head following the play, the odd cheer
      upL=upR=-.98;elL=elR=-.62;tx=.22;hx=-.04;hy=Math.sin(t*.55+v.seed)*.55;sq=Math.sin(t*1.4+v.seed)*.012;
      if(Math.sin(t*.41+v.seed*2)>.9){upR=-2.75;zR=.4;elR=-.6+Math.sin(t*14)*.4;tx=0;by=Math.abs(Math.sin(t*9))*.08;mo=1.7;eye=.5}
    }else{                // cup in hand: a sip now and then, a bit of chat in between
      upR=-.78;elR=-1.5;upL=.08;elL=-.3;ty=Math.sin(k*.5)*.12;by=Math.abs(Math.sin(k*.8))*.014;
      if(Math.sin(k*.9)>.7){upR=-1.2;elR=-2.2;hx=-.14}else{hy=Math.sin(k*.6)*.3;if(Math.sin(k*.31)>0){mo=1+Math.abs(Math.sin(t*7+v.seed))*.7;upL=-.4;elL=-1.0+Math.sin(t*3+v.seed)*.3}}
    }
  }else if(st==='oncall'){
    upL=upR=-.62;elL=elR=-1.0;hx=.62;hz=.22;tx=.2;sq=Math.sin(t*1.5+v.seed)*.014;eye=.1;mo=.7;
  }else{
    const k=t*13+v.seed*3,fast=a.flag?1.6:1;
    upL=upR=-.5;elL=-1.12+Math.sin(k*fast)*.11;elR=-1.12+Math.cos(k*fast*1.17)*.11;hx=.13+Math.sin(t*1.3+v.seed)*.04;hy=Math.sin(t*.45+v.seed)*.16;tx=.07;
    /* little breaks so nobody types like a robot */
    if(!a.flag&&a.cheer<=0&&(v.idle-=dt)<=0){if(v.act){v.act=null;v.idle=rnd(5,13)}else{v.act=pick(['sip','stretch','think','look','look']);v.idle=v.act==='stretch'?2.1:1.7}}
    if(v.act==='sip'){upR=-1.25;elR=-2.0;hx=-.1}
    else if(v.act==='stretch'){upL=upR=-2.9;elL=elR=-.3;zL=-.5;zR=.5;tx=-.16;hx=-.3;eye=.35;mo=1.5}
    else if(v.act==='think'){upR=-.85;elR=-2.15;hz=.2;hy=.3;hx=-.05}
    else if(v.act==='look'){hy=-v.dir*.8;hx=0}
    if(a.flag){hx=-.04;eye=1.25}
    if(a.idle&&a.cheer<=0){v.act=null;upL=upR=-.2;elL=elR=-.5;tx=-.12;hx=-.03;hy=Math.sin(t*.4+v.seed)*.55}                 // nothing due: sat back, looking round
    if(a.fail){v.act=null;upL=upR=-2.35;elL=elR=-2.0+Math.sin(t*2+v.seed)*.05;zL=-.25;zR=.25;hx=.34;hy=0;tx=.16;eye=1.2;mo=.8}   // a failed run: head in hands
    if(a.cheer>0){upR=-2.7;elR=-.7+Math.sin(a.cheer*14)*.4;zR=.4;hx=-.2;by=.04;eye=.45;mo=1.6}
    if(a===gm&&a.look){hy=cl(Math.atan2(a.look.x-a.x,a.look.z-a.z)-v.h,-.9,.9);hx=Math.sin(t*3.5)*.08;upL=upR=-.45;elL=elR=-1.2;v.act=null}
  }
  if(a.wave>0){a.wave-=dt;if(st!=='alarm'&&!carry){upR=-2.5;zR=.5;elR=-.5;wz=Math.sin(t*14)*.5;const d=((camAz()-v.h+PI)%(2*PI)+2*PI)%(2*PI)-PI;hy=cl(d,-1.1,1.1);hx=-.1;hz=0;mo=1.4}}
  const sw=Math.sin(t*2.3+v.seed)*.13;
  thL=lerp(thL,-1.5,v.sit);thR=lerp(thR,-1.5,v.sit);knL=lerp(knL,1.42+sw,v.sit);knR=lerp(knR,1.42-sw,v.sit);
  const D=(o,ax,val,k)=>{o.rotation[ax]=damp(o.rotation[ax],val,dt,k)};
  D(v.legL,'x',thL,20);D(v.legR,'x',thR,20);D(v.knL,'x',knL,20);D(v.knR,'x',knR,20);
  D(v.armL,'x',upL,16);D(v.armR,'x',upR,16);D(v.elL,'x',elL,16);D(v.elR,'x',elR,16);D(v.armL,'z',zL,12);D(v.armR,'z',zR,12);D(v.elR,'z',wz,20);
  D(v.torso,'x',tx,8);D(v.torso,'y',ty,14);
  v.head.rotation.set(damp(v.head.rotation.x,hx,dt,8),damp(v.head.rotation.y,hy,dt,6),damp(v.head.rotation.z,hz,dt,6));
  v.by=damp(v.by,by,dt,24);v.sq=damp(v.sq,sq,dt,18);
  v.body.position.set(0,v.by,v.sit*.1);v.body.scale.set(1-v.sq*.5,1+v.sq,1-v.sq*.5);
  v.blink-=dt;if(v.blink<0)v.blink=rnd(2,5.5);v.eyes.scale.y=damp(v.eyes.scale.y,v.blink<.12?.1:eye,dt,30);v.mouth.scale.y=damp(v.mouth.scale.y,mo,dt,14);
  v.cup.visible=st==='break'&&!!a.spot&&a.spot.kind!=='watch';
  v.paper.visible=carry;if(carry)v.paper.material.color.set(bad?0xff3a2c:0xffffff);
  const sc=STC[status(a)[1]];if(v.sc!==sc){v.sc=sc;v.pm.color.copy(C(sc));v.pgm.color.copy(C(sc))}
  const py=2.02+Math.sin(t*2.2+v.seed)*.05+v.by,pulse=st==='alarm'||bad?1+Math.sin(t*14)*.3:1,big=sel===a.id?1.35:1;
  v.pb.position.y=py;v.pb.rotation.y=t*1.6+v.seed;v.pb.scale.set(.2*pulse*big,.32*pulse*big,.2*pulse*big);v.pg.position.y=py;v.pg.scale.setScalar(.95*pulse*big);
  /* this agent's monitor */
  const s=SCR[a.id];
  if(s){const m=s.m.material;let tex=s.tex,k=1,gk=.3,gc=a.col;
    if(st==='alarm'||bad||(a.fail&&st==='work')||(a.flag&&st==='work'&&a.prog>.55)){tex=TX.alert;gc='#ff2d20';gk=.5}
    else if(a.mark&&st==='work'){gc='#ff2d20';gk=.42}
    else if(st==='oncall'){tex=TX.sleep;gk=.06}
    else if(walking||st==='report'||st==='break'){k=.2;gk=.05}
    if(m.map!==tex)m.map=tex;m.color.setScalar(k);
    if(s.gc!==gc){s.gc=gc;s.gl.material.color.copy(C(gc))}s.gl.material.userData.base=gk;
  }
}
