/* ================= build, camera, overlay, frame ================= */
buildWorld();buildRooms();buildLand();buildPeople();
for(const[b,m,sh]of[[S,MAT,1],[F,MAT,2],[E,MATE,0],[L,MATL,0],[GT,MATG,1],[TRB,MATSW,1]]){if(!b.p.length)continue;const me=new T3.Mesh(b.geo(),m);me.castShadow=sh===1;me.receiveShadow=!!sh;scene.add(me)}
R.shadowMap.autoUpdate=false;   // shadows are redrawn every other frame: nothing moves fast enough to show it
for(const a of AG)AV[a.id]=makeAgent(a);
/* film room projector beam */
{const fb=RM.film.beam;if(fb){const bm=beamMat.clone();bm.color=C('#cdbbff');bm.opacity=.3;const d=new T3.Vector3().subVectors(fb[1],fb[0]),len=d.length(),m=new T3.Mesh(new T3.CylinderGeometry(.06,1.2,len,20,1,true),bm);m.position.copy(fb[0]).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T3.Vector3(0,1,0),d.clone().normalize().negate());m.renderOrder=4;scene.add(m);DYN.push(t=>{bm.opacity=.22+Math.sin(t*23)*.03+Math.sin(t*7.1)*.04})}}
/* camera drone circling over the field */
{const b=new Batch();b.box(0,0,0,.42,.12,.3,'#15161a');b.box(0,-.12,.06,.16,.12,.16,'#0b0b0d');for(const i of[-1,1])for(const j of[-1,1]){b.box(i*.26,.06,j*.22,.3,.03,.05,'#2d2e38',{ry:i*j*.7});b.cyl(i*.4,.08,j*.34,.17,.012,'#8b8f98')}
  const d=new T3.Mesh(b.geo(),CH);d.castShadow=true;scene.add(d);
  const led=new T3.Mesh(new T3.SphereGeometry(.05,8,6),new T3.MeshBasicMaterial({color:C('#ff2d20'),toneMapped:false}));led.position.set(0,-.06,.17);d.add(led);
  const gl=new T3.Sprite(glowMat('#ff2d20',.7));gl.scale.setScalar(.9);gl.position.copy(led.position);gl.renderOrder=5;d.add(gl);
  DYN.push(t=>{const x=Math.sin(t*.21)*2.7,z=Math.sin(t*.13+1)*6.2,x2=Math.sin((t+.2)*.21)*2.7,z2=Math.sin((t+.2)*.13+1)*6.2;d.position.set(x,5.4+Math.sin(t*.8)*.18,z);d.rotation.set(Math.sin(t*1.3)*.05,Math.atan2(x2-x,z2-z),Math.sin(t*.21)*-.12);const on=Math.sin(t*5)>.2;led.visible=on;gl.visible=on})}
/* selection ring */
const ring=new T3.Mesh(new T3.RingGeometry(.5,.64,36),new T3.MeshBasicMaterial({color:C('#f0d48a'),transparent:true,opacity:.9,toneMapped:false,side:T3.DoubleSide,depthWrite:false}));ring.rotation.x=-PI/2;ring.visible=false;scene.add(ring);

/* ---- light presets: n = 1 night, 0 day ---- */
let night=-1,nightT=1,glowK=1;
const LC={hs:[C('#d6ebff'),C('#42548c')],hg:[C('#a9a58f'),C('#2a2022')],sn:[C('#fff0d2'),C('#aebeff')]};
function applyLight(n){
  hemi.color.copy(LC.hs[0]).lerp(LC.hs[1],n);hemi.groundColor.copy(LC.hg[0]).lerp(LC.hg[1],n);hemi.intensity=lerp(1.55,.78,n);
  sun.color.copy(LC.sn[0]).lerp(LC.sn[1],n);sun.intensity=lerp(2.9,.62,n);sun.position.set(lerp(-24,-12,n),lerp(22,32,n),lerp(15,13,n));
  for(const l of fieldLights)l.intensity=1.25*n;for(const l of roomLights)l.intensity=lerp(.2,1.5,n);
  R.toneMappingExposure=lerp(1.12,1.42,n);MATL.color.setScalar(lerp(.4,.86,n));MATG.emissiveIntensity=lerp(.12,.5,n);
  beamMat.opacity=.2*n;for(const b of beams)b.visible=n>.03;glowK=lerp(.1,1,n);LAND.apply(n);
}

/* ---- camera ---- */
const camAz=()=>camC.az;
const camC={az:.3,el:.13,d:118,t:new T3.Vector3(0,3,-8)},camD={az:0,el:.7,d:60,t:new T3.Vector3()};
let userAz=0,userEl=.7,zoomMul=1,roomSel=null,tour=false,tourT=0,dragging=false,age=0,W=1,H=1;
let insT=104,insB=66,offY=0,offA=NaN,fovC=30,fovA=0,baseFov=30;   // HUD insets, view shift, lens
cam.near=2.5;
const BOUND=[];
for(const x of[-PLX+.6,PLX-.6])for(const z of[-PLZ+.4,PLZ-.2])for(const y of[0,1.7])BOUND.push(new T3.Vector3(x,y,z));
for(const x of[-6.8,6.8])BOUND.push(new T3.Vector3(x,12.2,-(PLZ-.75)));
const _r=new T3.Vector3(),_u=new T3.Vector3(),_f=new T3.Vector3(),_p=new T3.Vector3(),_q=new T3.Vector3();
function basis(az,el){_f.set(-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el));_r.set(Math.cos(az),0,-Math.sin(az));_u.crossVectors(_r,_f)}
function fit(az,el,tgt,fov){
  const tv=Math.tan(fov*PI/360),th=tv*cam.aspect,mx=.97,my=Math.max(.35,(H-insT-insB)/H)*.98;basis(az,el);tgt.set(0,1,-.5);let D=40;
  for(let it=0;it<5;it++){
    let dx=0,dt=-1e9,db=-1e9;
    for(const P of BOUND){_p.subVectors(P,tgt);const xc=_p.dot(_r),yc=_p.dot(_u),zc=_p.dot(_f);dx=Math.max(dx,Math.abs(xc)/(th*mx)-zc);dt=Math.max(dt,yc/(tv*my)-zc);db=Math.max(db,-yc/(tv*my)-zc)}
    D=Math.max(dx,dt,db);if(it<4)tgt.addScaledVector(_u,(dt-db)*tv*my/2);
  }
  return D;
}
/* userEl is the tilt: about .7 looks down from above, about .2 is down at street level */
function wantCam(dt,t){
  const a=sel&&byId[sel];let fovT=baseFov;
  if(a||roomSel){
    const el=a?cl(userEl*.72,.11,.95):cl(userEl*.86,.14,1.05),k=cl((el-.2)/.32,0,1);
    fovT=lerp(38,baseFov,k);const need=H*3.1/(2*Math.tan(fovT*PI/360)*Math.max(120,H-insT-insB));   // back off until they fit between the bars
    if(a){camD.t.set(a.x,FY+lerp(1.3,1.15,k),a.z);camD.d=Math.max(lerp(8.6,13.5,k),need)*zoomMul}else if(roomSel===FR){camD.t.copy(FIELD.focus);camD.d=lerp(17,27,k)*zoomMul}else{camD.t.copy(roomSel.center);camD.d=Math.max(lerp(17,25,k),need*1.25)*zoomMul}
    camD.el=el;camD.az=userAz;
  }else{fovT=lerp(40,baseFov,cl((userEl-.22)/.26,0,1));   // down low the lens opens up, so the hills and the skyline come into the picture
    camD.az=userAz+(REDUCED||dragging?0:Math.sin(t*.16)*.13);camD.el=userEl;camD.d=fit(camD.az,camD.el,camD.t,fovT)*zoomMul}
  const k=age<5?.95:(a||roomSel?3.2:2.6);
  camC.az=angTo(camC.az,camD.az,dt,k);camC.el=damp(camC.el,camD.el,dt,k);camC.d=damp(camC.d,camD.d,dt,k);camC.t.lerp(camD.t,1-Math.exp(-dt*k));
  const oT=(insB-insT)/2-(a?12:0);fovC=dt?damp(fovC,fovT,dt,3):fovT;offY=dt?damp(offY,oT,dt,5):oT;
  if(Math.abs(fovC-fovA)>.02||!(Math.abs(offY-offA)<.4)){fovA=fovC;offA=offY;cam.fov=fovC;cam.setViewOffset(W,H,0,offY,W,H)}
  basis(camC.az,camC.el);cam.position.copy(camC.t).addScaledVector(_f,-camC.d);LAND.clampCam(cam.position);cam.lookAt(camC.t);
  if(window.__TEST&&window.__CAM){const k=window.__CAM;cam.position.set(k.p[0],k.p[1],k.p[2]);cam.lookAt(k.t[0],k.t[1],k.t[2])}   // test harness only: a fixed viewpoint
}
function snapCam(){wantCam(0,0);camC.az=camD.az;camC.el=camD.el;camC.d=camD.d;camC.t.copy(camD.t);basis(camC.az,camC.el);cam.position.copy(camC.t).addScaledVector(_f,-camC.d);cam.lookAt(camC.t)}

/* ---- overlay labels ---- */
const lab=$('#labels');
const mkEl=(cls,txt)=>{const e=document.createElement('span');e.className=cls;e.textContent=txt||'';lab.appendChild(e);return e};
const OFF='translate(-999px,-999px)';
for(const r of ROOMS){r.el=mkEl('rl',r.name);r.el.addEventListener('click',()=>pickRoom(r))}
for(const a of AG){const v=AV[a.id];v.nm=mkEl('nm',a.name);v.bub=mkEl('bub')}
function put(el,x,y,z,dy){_q.set(x,y,z).project(cam);if(_q.z>1||_q.z<-1){el.style.transform=OFF;return null}
  const sx=(_q.x*.5+.5)*W,sy=(-_q.y*.5+.5)*H;el.style.transform=`translate(${sx.toFixed(1)}px,${(sy+(dy||0)).toFixed(1)}px) translate(-50%,-100%)`;return[sx,sy]}
function labels(){
  const close=camC.d<34,showR=!close&&(W>=620||userEl>.45);   // office tags from above on every screen (down at street level a phone has no room for them)
  for(const r of ROOMS){const on=showR;if(r.on!==on){r.on=on;r.el.style.opacity=on?1:0;r.el.style.pointerEvents=on?'auto':'none'}if(on)put(r.el,r.label.x,r.label.y+1.3,r.label.z)}
  for(const a of AG){
    const v=AV[a.id],e=v.bub;let txt='',cls='';
    if(a.state==='alarm'){txt=close?'Problem!':'!';cls='bad'}
    else if(a.why==='flag'&&(a.state==='report'||(a.state==='walk'&&a.dest==='gm'))){txt='!';cls='bad'}
    else if(a.bubT>0&&a.bub==='ok'){txt=close?'✓ Done':'✓';cls='ok'}
    else if(a.bubT>0&&a.bub==='go'){txt=close?'Run pressed':'▶';cls='go'}
    else if(a.mark&&a.state==='work'){txt=close?(a.fail?'Run failed':'Flag open'):'!';cls='bad'}
    else if(a.state==='oncall'){txt=close?'z z':'z';cls='zz'}
    const me=sel===a.id,nm=(me||close)&&!v.hid;if(v.hid)txt='';
    if(v.nmOn!==nm||v.nmMe!==me){v.nmOn=nm;v.nmMe=me;v.nm.className=me?'tag':'nm';if(!nm)v.nm.style.transform=OFF}
    if(nm)put(v.nm,a.x,FY+2.52,a.z);
    if(v.bt!==txt){v.bt=txt;e.textContent=txt;e.className='bub '+cls;if(!txt)e.style.transform=OFF}
    if(txt)put(e,a.x,FY+2.52,a.z,nm?(me?-26:-22):0);
    _q.set(a.x,FY+1,a.z).project(cam);a.sx=(_q.x*.5+.5)*W;a.sy=(-_q.y*.5+.5)*H;
  }
}

/* ---- per-frame ---- */
let scrT=0,jT=1,jDirty=true,tmT=0,first=true,anyHid=false,lastT=0,fno=0;
hooks.push((ty,a,msg)=>{if(ty==='log'){V_jumbo.last=msg;jDirty=true}if(ty==='flag'){V_jumbo.flash=2.6;jDirty=true;if(tour)select(a.id,true)}if(ty==='done')jDirty=true});
function drawTimer(){const tm=RM.lock.timer,s=byId.speed,bad=s.state==='alarm'||(s.flag&&s.prog>.55);const g=tm.g;g.fillStyle='#140404';g.fillRect(0,0,160,56);g.fillStyle=bad?'#ff2d20':'#ff7a5c';g.font='50px '+FD;g.textAlign='center';g.textBaseline='middle';g.fillText(APP?(s.clock||'--'):bad?'2.10s':(s.state==='work'?(.3+Math.random()*.25).toFixed(2)+'s':'--'),80,31);tm.needsUpdate=true}
function frame(dt,t){
  age+=dt;lastT=t;
  if(night!==nightT){night=night<0?nightT:damp(night,nightT,dt,2.4);if(Math.abs(night-nightT)<.004)night=nightT;applyLight(night)}
  for(const f of DYN)f(t,dt);
  FIELD.update(dt,t);if(V_jumbo.dirty){V_jumbo.dirty=false;jDirty=true;if(roomSel===FR)syncUI()}
  if((scrT+=dt)>.14){scrT=0;drawScreens()}
  if((tmT+=dt)>.9){tmT=0;drawTimer()}
  if(V_jumbo.flash>0){V_jumbo.flash-=dt;jDirty=true}
  if((jT+=dt)>.35&&jDirty){jT=0;jDirty=false;drawJumbo()}
  for(const a of AG)animAgent(a,AV[a.id],dt,t);
  const fl=flagLive(),sr=RM.sec;
  sr.beacon.material.color.copy(C(fl?(Math.sin(t*12)>0?'#ff2d20':'#a3140c'):'#4a0d08'));sr.beaconGlow.scale.setScalar(fl?2.6+Math.sin(t*12)*1.2:.01);
  const cm=sr.cctv[4].material,ct=fl?TX.alert:TX.cctv;if(cm.map!==ct)cm.map=ct;
  for(const m of glowMats)m.opacity=m.userData.base*glowK;
  if(sel){const a=byId[sel];ring.visible=true;ring.position.set(a.x,FY+.03,a.z);const s=1+Math.sin(t*4)*.08;ring.scale.set(s,s,1)}else ring.visible=false;
  if(tour&&(tourT-=dt)<=0)tourNext();
  wantCam(dt,t);
  /* anyone standing between the lens and the agent you're following steps out of shot */
  if(sel){const a=byId[sel],c=cam.position,dx=a.x-c.x,dz=a.z-c.z,L2=dx*dx+dz*dz||1;
    for(const b of AG){const v=AV[b.id];let hide=false;
      if(b!==a){const u=((b.x-c.x)*dx+(b.z-c.z)*dz)/L2;if(u>0&&u<.92){const d=Math.hypot(b.x-(c.x+dx*u),b.z-(c.z+dz*u));hide=d<(v.hid?1:.8)&&c.y+(FY+1.1-c.y)*u<2.5}}
      if(v.hid!==hide){v.hid=hide;v.g.visible=!hide}}
    anyHid=true;
  }else if(anyHid){anyHid=false;for(const b of AG){const v=AV[b.id];v.hid=false;v.g.visible=true}}
  R.shadowMap.needsUpdate=!(fno++&1)||first;R.render(scene,cam);
  labels();
  if(first){first=false;const l=$('#load');l.style.opacity=0;setTimeout(()=>{l.style.display='none'},700)}   // fade out, then make sure it is gone even where the fade never runs
}
function tourNext(){
  tourT=8;if(Math.random()<.2&&roomSel!==FR){sel=null;roomSel=FR;zoomMul=1;userAz=prefAz(FR,0,.42);tourT=10;syncUI();return}   // sometimes the tour drops in on practice
  const hot=AG.find(a=>a.id!==sel&&(a.state==='alarm'||(a.why==='flag'&&a.state==='walk'&&a.dest==='gm')));
  const next=hot||AG[((sel?byId[sel].i:0)+1+Math.floor(Math.random()*3))%AG.length];select(next.id,true);
}

/* ---- size + quality ---- */
let q=1;
function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;W=w;H=h;R.setPixelRatio(Math.min(window.devicePixelRatio||1,2)*q);R.setSize(w,h,false);cam.aspect=w/h;baseFov=w/h<.9?30:27;offA=NaN;if(!first){wantCam(0,lastT);R.render(scene,cam);labels()}}   // redraw straight away so a resize never shows an empty frame
new ResizeObserver(resize).observe(stage);resize();
let fN=0,fS=0;
function quality(dt){ // step resolution down if this phone can't keep up
  if(age<3)return;fN++;fS+=dt;if(fN<90)return;const avg=fS/fN;fN=0;fS=0;
  if(avg>.034&&q>.55){q=Math.max(.55,q-.15);resize()}
  else if(avg>.05&&R.shadowMap.enabled){R.shadowMap.enabled=false;scene.traverse(o=>{if(o.material)o.material.needsUpdate=true})}
}

/* ---- input ---- */
const ptr=new Map();let moved=0,downT=0,pinch=0;
/* every room is dressed to be seen from the south side, so close-ups come in from there */
function prefAz(r,side,k){
  if(r.rot===0||r.rot===PI){const w=((userAz+PI)%(2*PI)+2*PI)%(2*PI)-PI;return k*(Math.abs(r.cx)>1?-Math.sign(r.cx):side||(w<0?-1:1))}   // corner offices are seen from the plaza side
  const a=k+.3,s=r.rot>0?1:-1;return s*(r.cz>3?PI-a:a);   // side offices from the field side, clear of whatever stands next door
}
function faceCam(a){
  if(a.spot){userAz=a.spot.r?prefAz(a.spot.r,0,.5):a.spot.x<0?1.05:-1.05;return}   // on a break: look in from the field side
  userAz=prefAz(a.r,-Math.sign(a.seat.x-a.r.cx),a.r.rot===PI?.5:.62)}   // come in from the middle of the room, clear of the corner posts
const FR={id:'field',name:'Practice field',field:true,rot:0,who:[],center:FIELD.focus,get now(){return FIELD.label}};   // the field is a place you can visit too
function pickRoom(r){sel=null;roomSel=r;zoomMul=1;tour=false;userAz=prefAz(r,0,.42);syncUI()}
function overview(){tour=false;sel=null;roomSel=null;zoomMul=1;syncUI()}
const canTilt=e=>e.pointerType==='mouse'||stage.classList.contains('full');
stage.addEventListener('pointerdown',e=>{if(e.target.closest('button,.rl,.dock,.top,.ppl'))return;ptr.set(e.pointerId,[e.clientX,e.clientY]);try{stage.setPointerCapture(e.pointerId)}catch(_){}moved=0;downT=performance.now();dragging=true;stage.classList.add('drag');if(ptr.size===2){const p=[...ptr.values()];pinch=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])}});
stage.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];
  if(ptr.size===2){ptr.set(e.pointerId,[e.clientX,e.clientY]);const v=[...ptr.values()],d=Math.hypot(v[0][0]-v[1][0],v[0][1]-v[1][1]);if(pinch>0)zoomMul=cl(zoomMul*pinch/d,.45,1.5);pinch=d;moved=99;return}
  moved+=Math.abs(dx)+Math.abs(dy);userAz-=dx*.0065;if(canTilt(e))userEl=cl(userEl+dy*.0045,.12,1.2);ptr.set(e.pointerId,[e.clientX,e.clientY])});
const up=e=>{if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);if(ptr.size<2)pinch=0;if(ptr.size)return;dragging=false;stage.classList.remove('drag');
  if(e.type==='pointerup'&&moved<10&&performance.now()-downT<450){const b=stage.getBoundingClientRect();tapAt(e.clientX-b.left,e.clientY-b.top)}else if(moved>=10)syncUI()};
function tapAt(x,y){
  let best=null,bd=Math.max(30,620/camC.d);
  for(const a of AG){const d=Math.hypot(a.sx-x,a.sy-y-12);if(d<bd){bd=d;best=a}}
  if(best){tour=false;select(best.id,true);return}
  _q.set(x/W*2-1,-(y/H*2-1),.5).unproject(cam).sub(cam.position).normalize();if(_q.y>-.02)return;
  const k=(FY-cam.position.y)/_q.y,gx=cam.position.x+_q.x*k,gz=cam.position.z+_q.z*k;
  const r=ROOMS.find(r=>{const c=Math.cos(r.rot),s=Math.sin(r.rot),dx=gx-r.cx,dz=gz-r.cz,lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.abs(lx)<r.w/2&&Math.abs(lz)<r.d/2});
  if(r&&r!==roomSel)pickRoom(r);else if(!r&&Math.abs(gx)<3.6&&Math.abs(gz)<7.6&&roomSel!==FR)pickRoom(FR);else if(!r&&(sel||roomSel))overview();
}
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);stage.addEventListener('lostpointercapture',up);
$('#bIn').onclick=()=>{zoomMul=cl(zoomMul*.8,.45,1.5)};$('#bOut').onclick=()=>{zoomMul=cl(zoomMul*1.25,.45,1.5)};
$('#bTour').onclick=()=>{tour=!tour;if(tour)tourNext();syncUI()};
$('#bLow').onclick=()=>{userEl=userEl<.45?.7:.21;syncUI()};
$('#bSky').onclick=()=>{nightT=nightT?0:1;stage.classList.toggle('day',!nightT);$('#bSky').textContent=nightT?'Day':'Night'};

return{land:LAND,pickAt(x,y){return tapAt(x,y)},fieldRoom:FR,field:FIELD,frame,quality,faceCam,snapCam,pickRoom,overview,R,scene,cam,applyLight,insets(t,b){insT=t;insB=b},get camC(){return camC},get low(){return userEl<.45},set az(v){userAz=v},set el(v){userEl=v},set zoom(v){zoomMul=v},set room(r){roomSel=r},set night(v){nightT=v;night=v;applyLight(v);stage.classList.toggle('day',!v)},get tour(){return tour},get hasRoom(){return !!roomSel},get roomIn(){return roomSel},set tourOn(v){tour=v},clearRoom(){roomSel=null}};
}
