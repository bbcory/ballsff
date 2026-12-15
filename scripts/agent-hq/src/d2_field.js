/* ================= practice on the field: two teams, coaches, rotating drills ================= */
const FIELD=(()=>{
const SC=.78,HX=3.0,GL=5.83,rr=rnd,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
/* ---- kits, drawn once and instanced so 16 bodies cost a handful of draw calls ---- */
const KIT={G:{j:'#c9a03c',t:'#0b0b0d',p:'#0e0e11',h:'#0e0e11',s:'#c9a03c',k:'#c9a03c'},K:{j:'#1a1a20',t:'#c9a03c',p:'#e9e6dc',h:'#c9a03c',s:'#0b0b0d',k:'#1a1a20'}};
function kitGeo(k){
  const sk='#b97f52',Wh='#f3f0e8',th=new Batch(),sh=new Batch(),to=new Batch(),ar=new Batch(),hd=new Batch();
  if(k){
    th.rbox(0,-.22,0,.21,.26,.23,.09,k.p,{grad:.12});
    sh.rbox(0,-.16,0,.18,.19,.2,.07,k.k,{grad:.1});sh.rbox(0,-.245,.05,.2,.11,.32,.05,'#0b0b0d',{grad:.1});
    to.rbox(0,0,0,.54,.5,.34,.11,k.j,{grad:.2,hi:1});to.rbox(0,.33,0,.74,.21,.42,.1,k.j,{grad:.1});to.box(0,.08,.172,.2,.2,.012,k.t,{grad:0});to.box(0,.08,-.172,.26,.24,.012,k.t,{grad:0});to.rbox(0,0,0,.55,.07,.35,.03,k.t,{grad:0});
    ar.rbox(0,-.2,0,.16,.24,.18,.07,k.j,{grad:.1});ar.rbox(0,-.4,0,.14,.24,.16,.06,sk,{grad:.05});ar.sph(0,-.47,0,.088,Wh);
    hd.rbox(0,0,0,.66,.6,.62,.25,k.h,{grad:.12,hi:1});hd.rbox(0,.3,0,.1,.31,.64,.04,k.s,{grad:0});hd.box(0,.14,.29,.38,.26,.04,sk,{grad:0});
    for(const x of[-.09,.09])hd.box(x,.28,.312,.05,.07,.01,'#17171c',{grad:0});
    for(const y of[.13,.22])hd.box(0,y,.345,.42,.028,.03,'#d9d5c8',{grad:0});hd.box(0,.13,.345,.03,.12,.03,'#d9d5c8',{grad:0});for(const x of[-.21,.21])hd.box(x,.13,.3,.03,.12,.1,'#d9d5c8',{grad:0});
  }else{ /* coach: polo, gold cap, whistle */
    th.rbox(0,-.22,0,.21,.26,.23,.09,'#17171c',{grad:.12});
    sh.rbox(0,-.16,0,.17,.19,.19,.07,'#d9a273',{grad:.1});sh.rbox(0,-.245,.05,.21,.11,.33,.05,Wh,{grad:.15});
    to.rbox(0,0,0,.56,.52,.34,.11,Wh,{grad:.2,hi:1});to.rbox(0,.4,0,.34,.13,.36,.05,'#c9a03c',{grad:0});to.box(-.15,.3,.172,.1,.08,.012,'#c9a03c',{grad:0});to.sph(.04,.26,.19,.035,'#d9d5c8');
    ar.rbox(0,-.2,0,.16,.2,.18,.07,Wh,{grad:.1});ar.rbox(0,-.4,0,.14,.26,.16,.06,'#d9a273',{grad:.05});ar.sph(0,-.47,0,.088,'#d9a273');
    hd.rbox(0,0,0,.66,.6,.6,.17,'#d9a273',{grad:.1,hi:1});hd.rbox(0,.14,-.19,.68,.4,.26,.11,'#3a2416');hd.rbox(0,.43,-.01,.72,.26,.68,.14,'#c9a03c',{hi:1});hd.rbox(0,.44,.42,.52,.045,.3,.02,'#8a6a1c');
    for(const x of[-.14,.14]){hd.sph(x,.27,.302,.055,'#17171c',{sy:1.3,sz:.28,grad:0});hd.sph(x*1.45,.19,.28,.055,'#ee8f7d',{sz:.3,grad:0})}hd.sph(0,.13,.3,.05,'#5a2620',{sy:.42,sz:.25,grad:0});
  }
  return{th:th.geo(),sh:sh.geo(),to:to.geo(),ar:ar.geo(),hd:hd.geo()};
}
const IM={},ims=[];
const mkIM=(geo,n,mat)=>{const m=new T3.InstancedMesh(geo,mat||CH,n);m.instanceMatrix.setUsage(T3.DynamicDrawUsage);m.castShadow=!mat;m.frustumCulled=false;scene.add(m);ims.push(m);return m};
for(const key of['G','K','C']){const g=kitGeo(KIT[key]),n=key==='C'?2:7;IM[key]={th:mkIM(g.th,n*2),sh:mkIM(g.sh,n*2),to:mkIM(g.to,n),ar:mkIM(g.ar,n*2),hd:mkIM(g.hd,n)}}
const blobs=mkIM(blobGeo,16,blobMat);blobs.renderOrder=1;
const PL=[],CO=[],ALL=[];
function mk(kit,i,x,z){
  const g=new T3.Object3D(),body=new T3.Object3D();g.add(body);g.scale.setScalar(SC);
  const N=(par,px,py,pz)=>{const o=new T3.Object3D();o.position.set(px,py,pz);par.add(o);return o};
  const p={kit,i,g,body,legL:N(body,-.14,.445,0),legR:N(body,.14,.445,0),torso:N(body,0,.44,0),x,z,tx:x,tz:z,h:0,mh:0,v:0,spd:2.6,ph:Math.random()*6,seed:Math.random()*9,base:'idle',anim:'idle',seq:[],wp:[],end:null,look:null,chase:null,hold:0,py:0,by:0};
  p.knL=N(p.legL,0,-.2,0);p.knR=N(p.legR,0,-.2,0);p.armL=N(p.torso,-.41,.44,0);p.armR=N(p.torso,.41,.44,0);p.head=N(p.torso,0,.5,0);
  return p;
}
for(let i=0;i<7;i++)PL.push(mk('G',i,-2.7+i*.9,-1));for(let i=0;i<7;i++)PL.push(mk('K',i,-2.7+i*.9,1));CO.push(mk('C',0,-3.3,-3),mk('C',1,3.3,3));ALL.push(...PL,...CO);
const _bm=new T3.Matrix4(),_bq=new T3.Quaternion().setFromEuler(new T3.Euler(-PI/2,0,0)),_bs=new T3.Vector3(.82,.82,.82),_bp=new T3.Vector3();
function flush(p,n){
  const im=IM[p.kit],i=p.i;p.g.position.set(p.x,FY,p.z);p.g.rotation.y=p.h;p.g.updateMatrixWorld(true);
  im.th.setMatrixAt(i*2,p.legL.matrixWorld);im.th.setMatrixAt(i*2+1,p.legR.matrixWorld);im.sh.setMatrixAt(i*2,p.knL.matrixWorld);im.sh.setMatrixAt(i*2+1,p.knR.matrixWorld);
  im.to.setMatrixAt(i,p.torso.matrixWorld);im.ar.setMatrixAt(i*2,p.armL.matrixWorld);im.ar.setMatrixAt(i*2+1,p.armR.matrixWorld);im.hd.setMatrixAt(i,p.head.matrixWorld);
  blobs.setMatrixAt(n,_bm.compose(_bp.set(p.x,FY+.014,p.z),_bq,_bs));
}
/* ---- moving and posing ---- */
const go=(p,pt,spd,look,base)=>{p.wp=[];p.end=null;p.tx=pt.x;p.tz=pt.z;p.spd=spd||2.6;p.look=look||null;if(base)p.base=base};
const run=(p,pts,spd,end,look)=>{p.wp=pts.slice();p.spd=spd;p.end=end||null;p.look=look||null};
const near=(p,pt,r)=>Math.hypot(p.x-pt.x,p.z-pt.z)<(r||.25);
function ahead(p,d){let x=p.x,z=p.z;for(const w of p.wp){const l=Math.hypot(w.x-x,w.z-z);if(l>=d&&l>0)return{x:x+(w.x-x)/l*d,z:z+(w.z-z)/l*d};d-=l;x=w.x;z=w.z}return{x,z}}
function step(p,dt){
  if(p.seq.length){p.anim=p.seq[0][0];if((p.seq[0][1]-=dt)<=0){p.seq.shift();if(!p.seq.length)p.anim=p.base}}else p.anim=p.base;
  if(p.hold>0)p.hold-=dt;
  if(p.wp.length){const w=p.wp[0];p.tx=w.x;p.tz=w.z;if(Math.hypot(w.x-p.x,w.z-p.z)<(p.wp.length>1?.38:.14)){p.wp.shift();if(!p.wp.length&&p.end){const f=p.end;p.end=null;f(p)}}}
  const dx=p.tx-p.x,dz=p.tz-p.z,d=Math.hypot(dx,dz),want=p.hold>0?0:d>.04?Math.min(p.spd,p.wp.length>1||p.chase?p.spd:d*5+.5):0;
  p.v+=cl(want-p.v,-16*dt,11*dt);
  if(d>.01){const s=Math.min(d,p.v*dt);p.x+=dx/d*s;p.z+=dz/d*s;if(p.v>.3)p.mh=Math.atan2(dx,dz)}
  const hT=p.look?Math.atan2(p.look.x-p.x,p.look.z-p.z):p.v>.3?p.mh:p.h;
  p.back=p.v>.3&&Math.cos(hT-p.mh)<-.2;p.h=angTo(p.h,hT,dt,11);
}
const ARMS={catch:1,throwprep:1,throw:1,cheer:1,hit:1,point:1};
function pose(p,dt,t){
  let thL=0,thR=0,knL=.05,knR=.05,aL=.08,aR=.08,zL=-.12,zR=.12,lz=0,by=0,py=0,tx=0,ty=0,hx=0,rx=0;const a=p.anim;
  switch(a){
    case'ready':thL=thR=-.55;knL=knR=1;tx=.4;aL=aR=-.5;py=-.07;break;
    case'snap':thL=thR=-.6;knL=knR=1;tx=1;aL=aR=-1;py=-.08;break;
    case'jack':{const u=(Math.sin(t*7)+1)/2;lz=.35*u;zL=-.2-2.5*u;zR=.2+2.5*u;by=Math.abs(Math.sin(t*7))*.09;break}
    case'toes':{const u=(Math.sin(t*2.4)+1)/2;tx=1.25*u;aL=aR=-.2-u*.9;hx=.3*u;break}
    case'knees':{const s=Math.sin(t*11+p.seed);thL=Math.min(0,s)*1.5;knL=-Math.min(0,s)*1.5;thR=Math.min(0,-s)*1.5;knR=Math.max(0,s)*1.5;aL=-s*.9;aR=s*.9;by=Math.abs(Math.cos(t*11+p.seed))*.06;break}
    case'squat':{const u=(Math.sin(t*3)+1)/2;thL=thR=-1.25*u;knL=knR=1.9*u;py=-.26*u;tx=.35*u;aL=aR=-1.5*u;break}
    case'circles':zL=-1.5;zR=1.5;aL=Math.sin(t*8)*.5;aR=Math.cos(t*8)*.5;break;
    case'prone':rx=1.4;py=.14+Math.sin(t*6)*.05;aL=aR=-1.5;hx=-.5;break;
    case'catch':aL=aR=-1.9;zL=.25;zR=-.25;hx=-.2;break;
    case'hands':aL=aR=-1.15;zL=.3;zR=-.3;break;
    case'throwprep':aR=-2.9;zR=.3;aL=-1.1;ty=-.5;break;
    case'throw':aR=-.7;aL=.4;ty=.5;tx=.2;break;
    case'kickprep':thR=.7;knR=.9;tx=.1;break;
    case'kick':thR=-1.7;knR=.1;thL=.25;tx=-.15;aL=-.8;zL=-.8;aR=.5;by=.05;break;
    case'hit':tx=.6;aL=aR=-1.6;thL=-.7;knL=.7;thR=.5;break;
    case'drink':aR=-2.15;hx=-.3;break;
    case'kneel':case'hold':thL=-1.5;knL=1.5;thR=.15;knR=1.5;py=-.24;aL=-.3;aR=a==='hold'?-1.2:-.6;break;
    case'cheer':aL=aR=-2.9;zL=-.5;zR=.5;by=Math.abs(Math.sin(t*9+p.seed))*.18;break;
    case'huddle':tx=.3;zL=-1.1;zR=1.1;aL=aR=-.6;break;
    case'hips':zL=-.6;zR=.6;aL=aR=.2;ty=Math.sin(t*.8+p.seed)*.08;break;
    case'point':aR=-1.7;zR=.2;aL=.1;break;
    case'camera':aL=aR=-2.05;zL=.35;zR=-.35;break;
    case'clip':aL=-1.1;zL=.3;hx=.25;break;
    default:tx=Math.sin(t*.7+p.seed)*.03;
  }
  if(p.v>.25){
    const runv=p.v>3.2,go=cl(p.v/1.2,0,1),amp=(runv?.95:.6)*go,bk=p.back?-1:1;p.ph+=dt*p.v*(runv?3.6:4.6)*bk;const s=Math.sin(p.ph),c=Math.cos(p.ph);
    thL=-s*amp-.08;thR=s*amp-.08;knL=Math.max(0,c*bk)*amp*1.6+.08;knR=Math.max(0,-c*bk)*amp*1.6+.08;by=Math.abs(c)*(runv?.07:.04);py=0;rx=0;lz=0;tx=p.back?-.12:runv?.25:.08;hx=0;
    if(!ARMS[a]){aL=s*amp*.9;aR=-s*amp*.9;zL=-.15;zR=.15;ty=s*.12;if(p.has){aR=-1;zR=-.25}}
  }
  const D=(o,ax,val,k)=>{o.rotation[ax]=damp(o.rotation[ax],val,dt,k)};
  D(p.legL,'x',thL,20);D(p.legR,'x',thR,20);D(p.knL,'x',knL,20);D(p.knR,'x',knR,20);D(p.legL,'z',-lz,16);D(p.legR,'z',lz,16);
  D(p.armL,'x',aL,16);D(p.armR,'x',aR,16);D(p.armL,'z',zL,14);D(p.armR,'z',zR,14);D(p.torso,'x',tx,10);D(p.torso,'y',ty,14);D(p.head,'x',hx,8);D(p.body,'x',rx,9);
  p.by=damp(p.by,by,dt,24);p.py=damp(p.py,py,dt,10);p.body.position.y=p.by+p.py;
}
/* ---- balls and equipment ---- */
const ballGeo=(()=>{const b=new Batch();b.sph(0,0,0,.125,'#7a4526',{sz:1.65});b.box(0,.05,0,.03,.14,.2,'#f3f0e8',{grad:0});return b.geo()})();
const balls=[];for(let i=0;i<8;i++){const m=new T3.Mesh(ballGeo,CH);m.castShadow=true;m.visible=false;scene.add(m);balls.push({m,st:0,p:null})}
const ballFree=()=>balls.find(b=>!b.st)||balls[7];
const unhold=b=>{if(b.p){b.p.has=false;b.p=null}};
const hold=(b,p)=>{unhold(b);b.st=1;b.p=p;p.has=true;b.cb=null;b.m.visible=true};
const fly=(b,f,to,dur,arc,cb,kick)=>{unhold(b);b.st=2;b.f=f;b.to=to;b.t=0;b.d=dur;b.arc=arc;b.cb=cb||null;b.kick=kick;b.m.visible=true};
const rest=(b,x,z)=>{unhold(b);b.st=3;b.cb=null;b.m.position.set(x,FY+.13,z);b.m.rotation.set(0,.6,0);b.m.visible=true};
const drop=b=>{unhold(b);b.st=0;b.cb=null;b.m.visible=false};
const hand=(p,up)=>({x:p.x+Math.sin(p.h)*.3,y:FY+(up?1.5:.98)*SC,z:p.z+Math.cos(p.h)*.3});
let TM=[];const after=(s,fn)=>TM.push({t:s,fn});
function toss(b,from,to,cb){from.seq=[['throwprep',.2],['throw',.3]];
  after(.2,()=>{if(b.st!==1||b.p!==from)return;const f=hand(from,1),g=hand(to),d=Math.hypot(g.x-f.x,g.z-f.z);fly(b,f,g,d/7.5+.2,.25+d*.14,()=>{hold(b,to);to.seq=[['catch',.3]];cb&&cb()})})}
const prop=fn=>{const b=new Batch();fn(b);const m=new T3.Mesh(b.geo(),CH);m.castShadow=true;m.visible=false;scene.add(m);return m};
const jugs=prop(b=>{b.cyl(0,0,-.14,.035,.6,'#8b8f98',{rx:.25});b.cyl(-.2,0,.14,.035,.58,'#8b8f98',{rz:-.3});b.cyl(.2,0,.14,.035,.58,'#8b8f98',{rz:.3});b.box(0,.56,0,.46,.2,.46,'#d6342a');for(const k of[-1,1])b.cyl(k*.17,.76,.04,.19,.07,'#16171b',{rz:PI/2})});
const cones=[0,1,2,3,4,5].map(()=>prop(b=>{b.cone(0,0,0,.13,.3,'#ff6a1f');b.box(0,0,0,.3,.03,.3,'#ff6a1f')}));
const bags=[0,1,2].map(()=>prop(b=>{b.rbox(0,0,0,.42,1.15,.42,.16,'#c9a03c',{hi:1});b.rbox(0,.5,0,.435,.12,.435,.05,'#0b0b0d');b.rbox(0,0,0,.5,.08,.5,.03,'#0b0b0d')}));
const net=prop(b=>{for(const k of[-1,1]){b.cyl(k*1.05,0,0,.04,2,'#8b8f98');b.box(k*1.05,0,.3,.06,.04,.7,'#8b8f98')}b.box(0,1.96,0,2.14,.06,.06,'#8b8f98');b.box(0,.25,0,2.04,1.7,.02,'#d9d5c8',{grad:.1});
  for(const x of[-.55,0,.55])for(const y of[.95,1.45]){b.cyl(x,y-.01,.015,.2,.02,'#d6342a',{rx:PI/2});b.cyl(x,y-.01,.03,.15,.02,'#101014',{rx:PI/2})}});
const tee=prop(b=>b.box(0,0,0,.14,.05,.14,'#ff6a1f'));
const PROPS=[jugs,net,tee,...cones,...bags];
const flashM=new T3.SpriteMaterial({map:glowTex,color:0xffffff,blending:T3.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true,opacity:0,fog:false}),flashS=new T3.Sprite(flashM);flashS.renderOrder=6;scene.add(flashS);
const flash=(x,y,z)=>{flashS.position.set(x,y,z);flashM.opacity=1};
/* the mower only comes out when the players are off the grass */
let mow=false;
const mower=(()=>{const b=new Batch();b.box(0,.06,0,.46,.16,.62,GOLD);b.box(0,.22,-.06,.36,.08,.36,'#15161a');for(const i of[-1,1])for(const j of[-1,1])b.cyl(i*.24,0,j*.2,.09,.07,'#0b0b0d',{rz:PI/2});
  const m=new T3.Mesh(b.geo(),CH);m.castShadow=true;m.position.set(3.35,FY,6.7);scene.add(m);
  const led=new T3.Mesh(new T3.SphereGeometry(.045,8,6),new T3.MeshBasicMaterial({color:C('#ffb020'),toneMapped:false}));led.position.set(0,.33,-.06);m.add(led);m.led=led;m.u=0;m.row=0;return m})();
const ROWS=[-5.2,-3.7,-2.2,3.6,5.0];
function mowerUpd(dt,t){
  const m=mower;let gx=3.35,gz=6.7;
  if(mow){const dir=m.row%2?-1:1;gx=dir*2.9;gz=ROWS[m.row%ROWS.length];if(Math.abs(m.position.x-gx)<.1&&Math.abs(m.position.z-gz)<.1)m.row++}
  const dx=gx-m.position.x,dz=gz-m.position.z,d=Math.hypot(dx,dz);
  if(d>.03){const s=Math.min(d,1.5*dt);if(Math.abs(dz)>.08){m.position.z+=Math.sign(dz)*Math.min(Math.abs(dz),s);m.rotation.y=dz>0?0:PI}else{m.position.x+=Math.sign(dx)*Math.min(Math.abs(dx),s);m.rotation.y=dx>0?PI/2:-PI/2}}
  m.led.visible=d>.05&&Math.sin(t*7)>0;
}

/* ---- drills. A station runs on one half of the field with seven players; cz is its centre, dir points at that end zone ---- */
const Wz=(cz,dir)=>(lx,lz)=>({x:lx,z:cz+dir*lz});
function stJugs(ps,cz,dir){
  const w=Wz(cz,dir),M=w(-2.3,-1.7),Cp=w(.4,1.9),stem=w(2.6,.4),line=i=>w(2.6-i*.62,-2.45),rec=ps.slice(1),fd=ps[0];
  jugs.visible=true;jugs.position.set(M.x,FY,M.z);jugs.rotation.y=Math.atan2(Cp.x-M.x,Cp.z-M.z);
  go(fd,{x:M.x-.45,z:M.z-dir*.35},2.6,Cp,'hands');rec.forEach((p,i)=>{p.q=i;p.s=0;go(p,line(i),3,stem,'idle')});let T=2.4;
  return{name:'JUGS catches',upd(dt){
    if((T-=dt)>0)return;const p=rec.find(p=>p.q===0&&p.s===0&&near(p,line(0),.35));if(!p)return;T=2.3;p.s=1;p.base='hands';
    for(const o of rec)if(o!==p&&o.s===0){o.q--;go(o,line(o.q),2.6,stem,'idle')}
    run(p,[stem],4.3,()=>{const b=ballFree();fd.seq=[['hit',.3]];
      fly(b,{x:M.x,y:FY+.82,z:M.z},{x:Cp.x,y:FY+1.05,z:Cp.z},.6,.45,()=>{if(near(p,Cp,.9)){hold(b,p);p.seq=[['catch',.35]]}else drop(b)});
      run(p,[Cp,w(-1,2.6),w(3.3,1.6),w(3.3,-1.9)],4.3,()=>{if(b.p===p)drop(b);p.s=0;p.q=rec.filter(o=>o!==p&&o.s===0).length;go(p,line(p.q),2.6,stem,'idle')})});
  }};
}
function stCatch(ps,cz,dir){
  const w=Wz(cz,dir),prs=[];
  for(let i=0;i<3;i++){const a=ps[i*2],b=ps[i*2+1],x=-2.1+i*2.1,d=1.3+i*.5,pa=w(x,-d),pb=w(x,d);go(a,pa,3,pb,'hands');go(b,pb,3,pa,'hands');prs.push({a,b,pa,pb,T:1.4+i*.6,ball:null,has:a})}
  go(ps[6],w(-3.1,2.5),3,w(0,2.5),'knees');
  return{name:'Playing catch',upd(dt){for(const q of prs){
    if(!q.ball){if(near(q.a,q.pa)&&near(q.b,q.pb)){q.ball=ballFree();hold(q.ball,q.has)}continue}
    if(q.ball.st===1&&(q.T-=dt)<=0){const from=q.has,to=from===q.a?q.b:q.a;q.T=rr(1.5,2.4);q.has=to;toss(q.ball,from,to)}
  }}};
}
function st1on1(ps,cz,dir){
  const w=Wz(cz,dir),a=ps.filter(p=>p.kit===ps[0].kit),b=ps.filter(p=>p.kit!==ps[0].kit),off=a.length>=4?a:b,def=a.length>=4?b:a;
  const qb=off[0],wr=off.slice(1),QB=w(-.3,-2.5),WS=w(1.5,-2.2),DS=w(1.4,-1),wl=i=>w(3.15,-2.4+i*.6),dl=i=>w(3.15,.2+i*.6),ENDS=[[1.9,3.3],[-.8,3],[3,1.5],[.2,1.6]];
  go(qb,QB,3,w(1,2),'hands');wr.forEach((p,i)=>go(p,wl(i),3,QB,'idle'));def.forEach((p,i)=>go(p,dl(i),3,QB,'idle'));
  let k=0,ph=0,T=1.2,ball=ballFree(),W1=null,D1=null;
  return{name:'One-on-ones',upd(dt){T-=dt;
    if(ph===0&&T<=0){W1=wr[k%wr.length];D1=def[k%def.length];k++;go(W1,WS,3,w(1.5,3),'ready');go(D1,DS,3,WS,'ready');hold(ball,qb);ph=1;T=2.2}
    else if(ph===1&&T<=0&&near(W1,WS,.3)&&near(D1,DS,.3)){ph=2;
      const e=pick(ENDS),E=w(e[0],e[1]),stem=w(1.5,.2),ta=(dist(WS,stem)+dist(stem,E))/4.3,fd=cl(dist(QB,E)/8+.25,.5,1.1),win=Math.random()<.62,wi=wr.indexOf(W1),di=def.indexOf(D1),Wc=W1,Dc=D1;
      run(Wc,[stem,E],4.3);Wc.base='hands';Dc.base='hands';run(Dc,[w(1.4,.1)],2.6,null,Wc);after(.5,()=>{Dc.chase=Wc});
      after(Math.max(.1,ta-fd-.2),()=>{qb.seq=[['throwprep',.2],['throw',.3]]});
      after(Math.max(.3,ta-fd),()=>fly(ball,hand(qb,1),{x:E.x,y:FY+1.05,z:E.z},fd,.4+dist(QB,E)*.13,()=>{Dc.chase=null;go(Dc,Dc,3);
        if(win){hold(ball,Wc);Wc.seq=[['catch',.3],['cheer',.9]]}else{Dc.seq=[['catch',.25],['cheer',.9]];fly(ball,ball.to,{x:E.x+rr(-.8,.8),y:FY+.13,z:E.z+dir*.9},.4,.3)}
        after(1.3,()=>{go(Wc,wl(wi),2.8,QB,'idle');go(Dc,dl(di),2.8,QB,'idle');ph=0;T=.3})}));
    }
    if(D1&&D1.chase){const c=D1.chase;D1.wp=[];D1.tx=c.x-.3;D1.tz=c.z-dir*.35;D1.spd=4.15;D1.look=null}
  }};
}
function stCones(ps,cz,dir){
  const w=Wz(cz,dir),S=w(0,-2.3),ql=i=>w(-.9-i*.56,-2.5),cp=[0,1,2,3,4].map(i=>w(0,-1.5+i*.85));
  cp.forEach((c,i)=>{cones[i].visible=true;cones[i].position.set(c.x,FY,c.z)});ps.forEach((p,i)=>{p.q=i;p.s=0;go(p,ql(i),3,S,'idle')});let T=1.6;
  return{name:'Cone drills',upd(dt){if((T-=dt)>0)return;const p=ps.find(p=>p.q===0&&p.s===0&&near(p,ql(0),.35));if(!p)return;T=1.7;p.s=1;
    for(const o of ps)if(o!==p&&o.s===0){o.q--;go(o,ql(o.q),2.6,S,'idle')}
    run(p,[S,...cp.map((c,i)=>({x:c.x+(i%2?.6:-.6),z:c.z})),w(0,2.5),w(2.9,2.2),w(2.9,-2.2)],4,()=>{p.s=0;p.q=ps.filter(o=>o!==p&&o.s===0).length;go(p,ql(p.q),2.6,S,'idle')})}};
}
function stBags(ps,cz,dir){
  const w=Wz(cz,dir),XS=[-1.7,0,1.7],B=XS.map(x=>w(x,1.7)),lines=[[],[],[]],spot=(j,k)=>w(XS[j],-1.3-k*.7),T=[.8,1.5,2.2];
  ps.forEach((p,i)=>lines[i%3].push(p));B.forEach((c,i)=>{bags[i].visible=true;bags[i].position.set(c.x,FY,c.z);bags[i].a=0;bags[i].av=0;bags[i].dir=dir});
  lines.forEach((l,j)=>l.forEach((p,k)=>{p.k=k;p.busy=0;go(p,spot(j,k),3,B[j],'ready')}));
  return{name:'Bag drills',upd(dt){lines.forEach((l,j)=>{if((T[j]-=dt)>0)return;const p=l.find(p=>p.k===0&&!p.busy&&near(p,spot(j,0),.3));if(!p)return;T[j]=rr(1.6,2.2);p.busy=1;
    run(p,[{x:B[j].x,z:B[j].z-dir*.5}],4.4,()=>{p.seq=[['hit',.4]];bags[j].av+=5;
      for(const o of l)if(o!==p){o.k--;go(o,spot(j,o.k),2.6,B[j],'ready')}
      p.k=l.length-1;after(.4,()=>run(p,[w(XS[j]+.75,.6),spot(j,p.k)],3,()=>{p.busy=0;p.look=B[j]}))})})}};
}
function stKick(ps,cz,dir){
  const zg=dir*7,sn=ps[0],hl=ps[1],ks=[ps[2],ps[6]],sh=[ps[3],ps[4],ps[5]],ball=ballFree();let ki=0,ph=0,T=0,H,S,K,KS;
  sh.forEach((p,i)=>go(p,{x:-1.1+i*1.1,z:zg+dir*.42},3,{x:0,z:0},'hands'));
  function setup(){const d=pick([3,4,5]),x=pick([-1.1,0,1.1]);H={x,z:zg-dir*d};S={x,z:H.z+dir*.95};KS={x:H.x-.75,z:H.z-dir*1.25};K=ks[ki%2];const o=ks[(ki+1)%2];ki++;
    go(sn,S,3,H,'snap');go(hl,{x:H.x+.35,z:H.z},3,S,'hold');go(K,KS,3,H,'ready');go(o,{x:H.x-2,z:H.z-dir*1.6},3,H,'hips');if(ball.p!==sn)hold(ball,sn);ph=1;T=2.4}
  setup();
  return{name:'Field goals',upd(dt){T-=dt;
    if(ph===0&&T<=0)setup();
    else if(ph===1&&T<=0&&near(sn,S,.3)&&near(K,KS,.35)){ph=2;const Kc=K,Hc=H;
      fly(ball,{x:S.x,y:FY+.3,z:S.z},{x:Hc.x,y:FY+.14,z:Hc.z},.25,.12);
      after(.3,()=>run(Kc,[{x:Hc.x-.12,z:Hc.z-dir*.2}],4,()=>{Kc.seq=[['kickprep',.1],['kick',.35],['idle',.5]];
        after(.12,()=>{const good=Math.random()<.78,tx=good?rr(-.55,.55):pick([-1,1])*rr(1.25,1.7),c=sh.reduce((a,b)=>Math.abs(b.x-tx)<Math.abs(a.x-tx)?b:a);
          fly(ball,{x:Hc.x,y:FY+.14,z:Hc.z},{x:tx,y:FY+2.5,z:zg},.95,1.3+Math.abs(Hc.z-zg)*.22,()=>fly(ball,ball.to,{x:c.x,y:FY+1,z:c.z},.28,.05,()=>{hold(ball,c);c.seq=[['catch',.3]];if(good)Kc.seq=[['cheer',1]];
            after(.9,()=>toss(ball,c,sn,()=>{ph=0;T=.6}))},1),1)})}))}
  }};
}
function stNet(ps,cz,dir){
  const w=Wz(cz,dir),N=w(0,2.6),qs=[w(-.9,-1.4),w(.9,-1.4)],wait=i=>w(-2.9,-2.3+i*.62),act=[ps[0],ps[1]],rest2=ps.slice(2,5);
  net.visible=true;net.position.set(N.x,FY,N.z);net.rotation.set(0,dir>0?PI:0,0);net.s=0;
  go(ps[5],w(-1.8,2.9),3,w(0,-1),'hips');go(ps[6],w(1.8,2.9),3,w(0,-1),'hips');act.forEach((p,i)=>go(p,qs[i],3,N,'hands'));rest2.forEach((p,i)=>go(p,wait(i),3,N,'idle'));let n=0,T=1.8;
  return{name:'QB net',upd(dt){if((T-=dt)>0)return;T=rr(1.1,1.6);const i=n%2,p=act[i];if(!near(p,qs[i],.3))return;n++;
    const b=ballFree();hold(b,p);p.seq=[['throwprep',.22],['throw',.3]];
    after(.22,()=>{if(b.p!==p)return;fly(b,hand(p,1),{x:N.x+pick([-.55,0,.55]),y:FY+pick([.95,1.45]),z:N.z-dir*.1},.55,.35,()=>{net.s=1;fly(b,b.to,{x:b.to.x,y:FY+.13,z:N.z-dir*.35},.3,0,()=>after(1.2,()=>drop(b)))})});
    if(n%8===0){const out=act[i];rest2.push(out);const inn=rest2.shift();act[i]=inn;go(inn,qs[i],3,N,'hands');rest2.forEach((q,j)=>go(q,wait(j),2.6,N,'idle'))}
  }};
}
const EXS=['jack','toes','circles','knees','squat'];
function stCircle(ps,cz,dir){
  const w=Wz(cz,dir),c=w(0,.2);go(ps[0],c,3,w(0,4),'jack');for(let i=1;i<ps.length;i++){const a=i/(ps.length-1)*2*PI;go(ps[i],{x:c.x+Math.sin(a)*1.75,z:c.z+Math.cos(a)*1.75},3,c,'jack')}
  let k=0,T=5.5;return{name:'Stretching',upd(dt){if((T-=dt)<=0){T=5;k++;for(const p of ps)p.base=EXS[k%5]}}};
}
function stUpDown(ps,cz,dir){
  const w=Wz(cz,dir);ps.forEach((p,i)=>go(p,w(-2.7+i*.9,-.2+(i%2)*.9),3,w(-2.7+i*.9,6),'knees'));let T=3.2,dn=false;
  return{name:'Up-downs',upd(dt){if((T-=dt)<=0){dn=!dn;T=dn?1.6:2.4;ps.forEach((p,i)=>after(i*.05,()=>{p.base=dn?'prone':'knees'}))}}};
}
/* ---- whole-field sessions ---- */
function ff7(ps){
  const O=ps.filter(p=>p.kit==='G'),Df=ps.filter(p=>p.kit==='K'),ball=ballFree(),ref=CO[0];
  let dir=Math.random()<.5?1:-1,los=-dir*3,down=0,ph=0,T=0,car=null,live=false,intc=false;
  const FORM=[[0,0],[0,-1.05],[-2.65,0],[-1.5,-.3],[1.25,0],[2.65,-.1],[.8,-1.2]];
  const RT=[[[0,5.4]],[[0,1],[2.2,2.9]],[[0,2.2],[-1.3,2.3]],[[0,3],[.4,2.3]],[[0,2.5],[1.9,5]],[[0,2.5],[-1.3,4.8]],[[0,.7],[3.4,1.3]]],RBR=[[[1.7,.4],[2.2,2.6]],[[.2,1.5]],[[-2.2,.8],[-3,2.4]]];
  const P=(lx,lz)=>({x:cl(lx,-HX,HX),z:cl(los+dir*lz,-6.85,6.85)});
  function setup(){ph=0;T=3.2;car=null;live=false;intc=false;
    O.forEach((p,i)=>{p.chase=null;go(p,P(FORM[i][0],FORM[i][1]),3.3,P(FORM[i][0],9),i===1?'hands':i===0?'snap':'ready')});
    Df.forEach((p,i)=>{p.chase=null;const pt=i<5?P(FORM[i+2][0]*.9,1.05):i===5?P(-.4,1.7):P(.3,3.7);go(p,pt,3.3,P(pt.x,-9),'ready')});
    hold(ball,O[0]);go(ref,P(2,-2.8),2.8,P(0,2),'hips');
  }
  function endPlay(kind){
    live=false;ph=3;const spot=car?car.z:los,c=car;for(const p of ps){p.chase=null;p.wp=[];p.end=null;p.tx=p.x;p.tz=p.z}
    ref.seq=[['point',1.2]];
    if(kind==='td'&&c){c.seq=[['cheer',2.4]];O.forEach(p=>{if(p!==c)run(p,[{x:cl(c.x+rr(-.9,.9),-HX,HX),z:c.z+rr(-.8,.8)}],4,q=>{q.seq=[['cheer',1.4]]})});Df.forEach(p=>p.base='hips')}
    after(kind==='td'?2.9:1.4,()=>{down++;if(kind==='td'||kind==='int'||down>=4){dir=-dir;los=-dir*3;down=0}else if(kind==='tag')los=cl(spot,-4.5,4.5);setup()});
  }
  setup();
  return{name:'7-on-7',upd(dt){T-=dt;
    if(ph===0&&T<=0&&O.every((p,i)=>near(p,P(FORM[i][0],FORM[i][1]),.45))){
      ph=1;live=true;const qb=O[1],c=O[0];
      fly(ball,{x:c.x,y:FY+.35,z:c.z},{x:qb.x,y:FY+.9,z:qb.z},.22,.1,()=>hold(ball,qb));
      run(qb,[P(0,-1.95)],2.4,null,P(0,9));c.base='hands';run(c,[P(.3,1.1)],3);
      for(let i=2;i<7;i++){const p=O[i],f=FORM[i],ins=-Math.sign(f[0])||1,rt=i===6?pick(RBR):pick(RT);p.base='hands';run(p,rt.map(q=>P(f[0]+q[0]*(i===6?1:ins),f[1]+q[1])),rr(3.9,4.4))}
      Df.forEach((p,i)=>{p.base='hands';if(i<5){const m=O[i+2];run(p,[{x:p.x,z:p.z+dir*.7}],2.8,null,m);after(.45,()=>{if(live&&ph===1)p.chase=m})}else run(p,[P(i===5?0:.2,i===5?2:4.6)],2.5,null,qb)});
      const tt=rr(1.5,2.2);
      after(tt-.2,()=>{if(live)qb.seq=[['throwprep',.2],['throw',.3]]});
      after(tt,()=>{if(!live||ball.p!==qb)return;const r=O[pick([2,2,3,3,4,4,5,5,6,0])],roll=Math.random(),res=roll<.64?'c':roll<.88?'i':'x';
        const d0=dist(qb,r),fd=cl(d0/8.5+.25,.42,1.1),aim=ahead(r,r.wp.length?r.spd*fd:0);
        if(res==='i'){aim.x=cl(aim.x+rr(.7,1.2)*pick([-1,1]),-3.3,3.3);aim.z+=dir*rr(.3,1)}
        const dn=Df.reduce((a,b)=>dist(b,aim)<dist(a,aim)?b:a);
        if(res==='x'){dn.chase=null;run(dn,[aim],4.7)}Df[6].chase=null;run(Df[6],[aim],4.2);
        fly(ball,hand(qb,1),{x:aim.x,y:FY+1.05,z:aim.z},fd,.3+d0*.13,()=>{
          if(res==='c'&&dist(r,aim)<1){hold(ball,r);r.seq=[['catch',.25]];car=r;ph=2;T=5;run(r,[{x:cl(r.x+rr(-.8,.8),-HX,HX),z:dir*6.6}],4.3);for(const p of Df)p.chase=r}
          else if(res==='x'&&dist(dn,aim)<1.2){hold(ball,dn);dn.seq=[['catch',.25]];car=dn;intc=true;ph=2;T=1.7;for(const p of Df)p.chase=null;run(dn,[{x:dn.x,z:-dir*6.6}],4.4);for(const p of O)p.chase=dn}
          else{fly(ball,ball.to,{x:aim.x+rr(-.5,.5),y:FY+.13,z:aim.z+dir*.8},.35,.25);endPlay('inc')}
        })});
    }
    for(const p of ps)if(p.chase){const c=p.chase,lag=c===car?0:.4;p.wp=[];p.tx=c.x-Math.sign(c.x)*.2*(lag?1:0);p.tz=c.z-dir*lag;p.spd=c===car?4.25:4.05;p.look=null}
    if(ph===2&&car){
      if(!intc&&car.z*dir>GL)endPlay('td');
      else if((intc?O:Df).some(p=>dist(p,car)<.62)||T<=0||Math.abs(car.z)>6.5)endPlay(intc?'int':'tag');
    }
  }};
}
function ffWarm(ps){
  const s=Math.random()<.5?1:-1;ps.forEach((p,i)=>{const r=Math.floor(i/5),c=i%5,n=r<2?5:4;go(p,{x:(c-(n-1)/2)*1.15,z:s*(-1.6+r*1.6)},3.2,{x:0,z:-s*9},'jack')});
  go(CO[0],{x:0,z:-s*4.3},2.8,{x:0,z:s*9},'jack');let k=0,T=6.5;
  return{name:'Team warm-up',upd(dt){if((T-=dt)<=0){T=5;k++;const e=EXS[k%5];for(const p of ps)p.base=e;CO[0].base=e}}};
}
function ffSprint(ps){
  let s=Math.random()<.5?1:-1,ph=0,T=3.4,r=0;const A=ps.filter((p,i)=>i%2===0),B=ps.filter((p,i)=>i%2);
  const line=(g,off)=>g.forEach((p,i)=>go(p,{x:-2.7+i*.9,z:s*(5.5+off)},3.4,{x:-2.7+i*.9,z:-s*9},'ready'));line(A,0);line(B,.9);
  go(CO[0],{x:3.3,z:0},2.8,{x:0,z:s*5},'point');
  const sprint=(g,off)=>g.forEach(p=>{p.base='hips';const sd=s;run(p,[{x:p.x,z:-sd*(5.5+off)}],rr(4.5,5.1),q=>{q.look={x:q.x,z:sd*9}})});
  return{name:'Sprints',upd(dt){T-=dt;
    if(ph===0&&T<=0){const f=r%2?B:A,b=r%2?A:B;sprint(f,.9);after(1.1,()=>sprint(b,0));r++;ph=1;T=6.2}
    else if(ph===1&&T<=0){s=-s;for(const p of ps)p.base='ready';ph=0;T=1.6}
  }};
}
function ffKick(ps){
  let d=Math.random()<.5?1:-1,kt='K',ph=0,T=0,ret=null,live=false,KT,RTm;const ball=ballFree();
  function setup(){ph=0;T=4.4;live=false;KT=ps.filter(p=>p.kit===kt);RTm=ps.filter(p=>p.kit!==kt);
    KT.forEach((p,i)=>{p.chase=null;p.eng=null;p.blk=null;go(p,i===3?{x:0,z:-d*3.1}:{x:-2.7+i*.9,z:-d*2.1},3.3,{x:p.x,z:d*9},'ready')});
    RTm.forEach((p,i)=>{p.chase=null;p.eng=null;p.blk=null;go(p,i<5?{x:-2.2+i*1.1,z:d*2.2}:i===5?{x:1.1,z:d*4.3}:{x:0,z:d*5.6},3.3,{x:0,z:-d*9},i===6?'hands':'ready')});
    rest(ball,0,-d*2.3);tee.visible=true;tee.position.set(0,FY,-d*2.3);go(CO[0],{x:3.3,z:-d*2.3},2.8,{x:0,z:0},'hips')}
  function stop(td){ph=3;live=false;for(const p of ps){p.chase=null;p.blk=null;p.eng=null;p.wp=[];p.end=null;p.tx=p.x;p.tz=p.z;p.hold=0;p.base='hips'}
    if(td&&ret)ret.seq=[['cheer',2.2]];CO[0].seq=[['point',1.2]];after(td?2.6:1.5,()=>{kt=kt==='K'?'G':'K';d=-d;setup()})}
  setup();
  return{name:'Kickoff returns',upd(dt){T-=dt;
    if(ph===0&&T<=0){ph=1;const k=KT[3];run(k,[{x:0,z:-d*2.5}],4.2,()=>{k.seq=[['kickprep',.1],['kick',.35]];
      after(.12,()=>{ret=RTm[6];const L={x:rr(-1.2,1.2),z:d*5.5};run(ret,[L],3.4,null,{x:0,z:-d*9});
        fly(ball,{x:0,y:FY+.14,z:-d*2.3},{x:L.x,y:FY+1.05,z:L.z},1.9,4.3,()=>{hold(ball,ret);ret.seq=[['catch',.25]];live=true;ph=2;T=6.5;
          run(ret,[{x:rr(-2.3,2.3),z:d*2.4},{x:rr(-2.4,2.4),z:-d*1.5},{x:rr(-2,2),z:-d*6.6}],4.5)},1);
        KT.forEach(p=>{p.chase=ret;p.cs=rr(4,4.5);p.base='hands'});RTm.slice(0,6).forEach((p,i)=>{p.blk=KT[i<3?i:i+1];p.base='hands'})})})}
    if(ph===1||ph===2){
      for(const p of RTm){const m=p.blk;if(!m||p.eng)continue;p.wp=[];p.tx=(m.x+p.x)/2;p.tz=(m.z+p.z)/2;p.spd=3.8;p.look=m;
        if(dist(p,m)<.64&&!m.eng){p.eng=m;m.eng=p;m.chase=null;const t=rr(1.2,2.4);p.hold=m.hold=t;p.seq=[['hit',t]];m.seq=[['hit',t]];after(t,()=>{if(m.eng===p){m.eng=null;m.free=1;p.eng=null;p.blk=null;if(live)m.chase=ret}})}}
      for(const p of KT)if(p.chase&&!p.eng){p.wp=[];p.tx=ret.x;p.tz=ret.z;p.spd=p.cs;p.look=null}
    }
    if(ph===2){const td=ret.z*-d>GL;if(td||T<=0||KT.some(p=>!p.eng&&dist(p,ret)<.62))stop(td)}
  }};
}
function ffWater(ps){
  mow=true;ps.forEach((p,i)=>go(p,{x:-2.9+(i%3)*.56+rr(-.08,.08),z:.1+Math.floor(i/3)*.8+rr(-.1,.1)},2.8,{x:-3.5,z:1.6},pick(['drink','hips','idle','kneel'])));
  go(CO[0],{x:-1.4,z:-.7},2.4,{x:-2.6,z:1.6},'clip');let T=2.5;
  return{name:'Water break',end(){mow=false},upd(dt){if((T-=dt)<=0){T=1.6;pick(ps).base=pick(['drink','hips','idle','drink'])}}};
}
function ffPhoto(ps){
  ps.forEach((p,i)=>{const k=Math.floor(i/2);go(p,{x:-2.25+k*.75,z:i%2?-.35:.55},3.3,{x:-2.25+k*.75,z:9},i%2?'hips':'kneel')});
  const cam=CO[0];go(cam,{x:0,z:3.5},3,{x:0,z:0},'camera');go(CO[1],{x:1.2,z:3.7},2.8,{x:0,z:0},'hips');let T=4.6,n=0;
  return{name:'Team photo',upd(dt){if(n<3&&(T-=dt)<=0){n++;T=1.5;flash(cam.x,FY+1.3,cam.z-.35);if(n===3)after(.35,()=>{for(const p of ps)p.seq=[['cheer',2.6]]})}}};
}
function huddle(ps){
  ps.forEach((p,i)=>{const a=i/ps.length*2*PI;go(p,{x:Math.sin(a)*1.3,z:Math.cos(a)*1.3},3.4,{x:0,z:0},'huddle')});go(CO[0],{x:0,z:0},3,{x:0,z:5},'point');let T=4.3,f=0;
  return{name:'Huddle',upd(dt){if(!f&&(T-=dt)<.9){f=1;for(const p of ps)p.seq=[['cheer',.9]]}}};
}
/* ---- the practice plan: whole-field sessions and pairs of stations, shuffled so it never loops the same way ---- */
const FULL=[[ff7,80],[ffWarm,30],[ffSprint,30],[ffKick,55],[ffWater,20],[ffPhoto,13],[ff7,80]],ST=[stJugs,stCatch,st1on1,stCones,stBags,stKick,stNet,stCircle,stUpDown];
const shuf=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
let cur=[],blockT=0,bagF=[],bagS=[],last='',didHud=true,label='',lastFn=null;
function clear(){
  TM=[];for(const c of cur)c.end&&c.end();cur=[];for(const b of balls)drop(b);for(const m of PROPS)m.visible=false;
  for(const p of ALL){p.seq=[];p.wp=[];p.end=null;p.chase=null;p.hold=0;p.look=null;p.base='idle';p.tx=p.x;p.tz=p.z;p.busy=0;p.eng=null;p.blk=null}
  go(CO[0],{x:-3.35,z:-3.1},2.6,{x:0,z:-3},'clip');go(CO[1],{x:3.35,z:3.1},2.6,{x:0,z:3},'hips');
}
function advance(first){
  if(!didHud&&Math.random()<.6){clear();didHud=true;cur=[huddle(PL)];blockT=4.4;label='Huddle';V_jumbo.field=label;V_jumbo.dirty=true;return}
  clear();didHud=false;
  if(first||(last!=='full'&&Math.random()<.5)||last==='st2'){
    if(!bagF.length)bagF=shuf(FULL);let f=first?FULL[0]:bagF.pop();if(f[0]===lastFn&&bagF.length)f=bagF.pop();lastFn=f[0];
    const c=f[0](PL);cur=[c];blockT=f[1];label=c.name;last='full';
  }else{
    if(bagS.length<2)bagS=shuf(ST);const a=bagS.pop(),b=bagS.pop(),N=[PL[0],PL[1],PL[2],PL[3],PL[7],PL[8],PL[9]],S2=[PL[10],PL[11],PL[12],PL[13],PL[4],PL[5],PL[6]];
    const c1=a(N,-3,-1),c2=b(S2,3,1);cur=[c1,c2];blockT=48;label=c1.name+' + '+c2.name;last=last==='st'?'st2':'st';lastFn=null;
  }
  V_jumbo.field=label;V_jumbo.dirty=true;
}
advance(true);for(const p of ALL){p.x=p.tx;p.z=p.tz;if(p.look)p.h=Math.atan2(p.look.x-p.x,p.look.z-p.z)}
const focus=new T3.Vector3(0,1,0);
function update(dt,t){
  if((blockT-=dt)<=0)advance();
  for(let i=TM.length-1;i>=0;i--)if((TM[i].t-=dt)<=0){const f=TM[i].fn;TM.splice(i,1);f()}
  for(const c of cur)c.upd(dt,t);
  for(const p of ALL)step(p,dt);
  for(let i=0;i<ALL.length;i++)for(let j=i+1;j<ALL.length;j++){const a=ALL[i],b=ALL[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<.44&&d>1e-3){const k=(.44-d)/2/d;a.x-=dx*k;a.z-=dz*k;b.x+=dx*k;b.z+=dz*k}}
  let sx=0,sz=0;
  ALL.forEach((p,n)=>{p.x=cl(p.x,-3.5,3.5);p.z=cl(p.z,-7.45,7.45);pose(p,dt,t);flush(p,n);if(n<14){sx+=p.x;sz+=p.z}});
  for(const m of ims)m.instanceMatrix.needsUpdate=true;
  focus.x=damp(focus.x,cl(sx/14,-1.5,1.5),dt,1.5);focus.z=damp(focus.z,cl(sz/14,-4.5,4.5),dt,1.5);
  for(const b of balls){if(!b.st)continue;const m=b.m;
    if(b.st===1){const h=hand(b.p,b.p.anim==='throwprep');m.position.set(h.x,h.y,h.z);m.rotation.set(0,b.p.h,0)}
    else if(b.st===2){b.t+=dt;const u=Math.min(1,b.t/b.d);m.position.set(lerp(b.f.x,b.to.x,u),lerp(b.f.y,b.to.y,u)+b.arc*4*u*(1-u),lerp(b.f.z,b.to.z,u));
      m.rotation.set(b.kick?t*16:0,Math.atan2(b.to.x-b.f.x,b.to.z-b.f.z),b.kick?0:t*18);
      if(u>=1){const cb=b.cb;b.cb=null;b.st=3;if(cb)cb(b)}}}
  for(const g of bags)if(g.visible){g.av+=(-g.a*70-g.av*6)*dt;g.a+=g.av*dt;g.rotation.x=g.a*.12*g.dir}
  if(net.visible){net.s=damp(net.s,0,dt,5);net.rotation.x=Math.sin(t*34)*net.s*.07}
  if(flashM.opacity>0){flashM.opacity=Math.max(0,flashM.opacity-dt*4);flashS.scale.setScalar(1+(1-flashM.opacity)*7)}
  mowerUpd(dt,t);
}
/* jump straight to a session (used when checking the drills) */
function force(a,b){clear();didHud=false;if(b==null){const c=FULL[a][0](PL);cur=[c];blockT=FULL[a][1];label=c.name}else{const c1=ST[a]([PL[0],PL[1],PL[2],PL[3],PL[7],PL[8],PL[9]],-3,-1),c2=ST[b]([PL[10],PL[11],PL[12],PL[13],PL[4],PL[5],PL[6]],3,1);cur=[c1,c2];blockT=48;label=c1.name+' + '+c2.name}V_jumbo.field=label;V_jumbo.dirty=true}
return{update,focus,force,get label(){return label},get dbg(){return balls.map(b=>b.st).join('')+'|'+PL.map(p=>p.x.toFixed(1)+','+p.z.toFixed(1)).join(' ')}};
})();
