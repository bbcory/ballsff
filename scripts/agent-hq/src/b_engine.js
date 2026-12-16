/* ================= 3D engine: batches, textures, lights, stadium ================= */
const GOLD='#96690f',GOLD2='#e0b84e',FD='"Bebas Neue","Arial Narrow",Impact,sans-serif',FB='Barlow,system-ui,sans-serif';
let V=null; // the 3D view; stays null if WebGL can't start
function makeView(){
const T3=THREE,cv=$('#gl'),stage=$('#stage');
const R=new T3.WebGLRenderer({canvas:cv,antialias:true,alpha:false,powerPreference:'high-performance'});
R.outputEncoding=T3.sRGBEncoding;R.toneMapping=T3.ACESFilmicToneMapping;R.setClearColor(0x06070c,1);
R.shadowMap.enabled=true;R.shadowMap.type=T3.PCFSoftShadowMap;
const scene=new T3.Scene(),cam=new T3.PerspectiveCamera(30,1,4,1700);
/* haze thickens with distance from the campus, not from the lens, so the hills and the city look the same from any view */
T3.ShaderChunk.fog_vertex='#ifdef USE_FOG\n vec4 fogW=vec4(transformed,1.0);\n #ifdef USE_INSTANCING\n fogW=instanceMatrix*fogW;\n #endif\n fogDepth=length((modelMatrix*fogW).xz);\n#endif';
scene.fog=new T3.Fog(0x0c1220,90,1200);
const C=h=>new T3.Color(h).convertSRGBToLinear();
const _o=new T3.Object3D();_o.rotation.order='YXZ';
const _m=new T3.Matrix4(),_n3=new T3.Matrix3(),_v=new T3.Vector3(),_c=new T3.Color();
const ni=g=>g.index?g.toNonIndexed():g;
const G={sp1:ni(new T3.SphereGeometry(1,8,6)),sp2:ni(new T3.SphereGeometry(1,16,10)),box:ni(new T3.BoxGeometry(1,1,1)),cyl:ni(new T3.CylinderGeometry(.5,.5,1,14)),cone:ni(new T3.ConeGeometry(.5,1,12)),sph:ni(new T3.IcosahedronGeometry(.5,1)),oct:ni(new T3.OctahedronGeometry(.5,0))};
/* rounded box: a sphere whose eight octants are pushed out to the corners */
const RG={};
function rgeo(w,h,d,r,hi){
  r=Math.min(r,w/2,h/2,d/2);const key=[w,h,d,r,hi?1:0].join();if(RG[key])return RG[key];
  const P=(hi?G.sp2:G.sp1).attributes.position,n=P.count,pos=new Float32Array(n*3),nor=new Float32Array(n*3),hx=w/2-r,hy=h/2-r,hz=d/2-r,sg=v=>Math.abs(v)<1e-4?0:Math.sign(v);
  for(let i=0;i<n;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);pos[i*3]=sg(x)*hx+x*r;pos[i*3+1]=sg(y)*hy+y*r;pos[i*3+2]=sg(z)*hz+z*r;nor[i*3]=x;nor[i*3+1]=y;nor[i*3+2]=z}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(pos,3));g.setAttribute('normal',new T3.BufferAttribute(nor,3));g.userData.h=h;return RG[key]=g;
}
let REC=null;   // set while an office is being fitted out: everything added is noted, so it can be moved to suit the bigger room
class Batch{
  constructor(){this.p=[];this.n=[];this.c=[];this.M=new T3.Matrix4();this.st=[]}
  push(x,y,z,ry,rx){_o.position.set(x,y,z);_o.rotation.set(rx||0,ry||0,0);_o.scale.set(1,1,1);_o.updateMatrix();this.st.push(this.M.clone());this.M.multiply(_o.matrix);return this}
  pop(){this.M.copy(this.st.pop());return this}
  add(g,x,y,z,sx,sy,sz,col,o){
    _o.position.set(x,y,z);_o.rotation.set(o&&o.rx||0,o&&o.ry||0,o&&o.rz||0);_o.scale.set(sx,sy,sz);_o.updateMatrix();
    _m.multiplyMatrices(this.M,_o.matrix);_n3.getNormalMatrix(_m);
    const P=g.attributes.position,N=g.attributes.normal,gr=o&&o.grad!=null?o.grad:.16,gh=g.userData.h||1;_c.set(col).convertSRGBToLinear();
    const s0=this.p.length;let ax=1e9,ay=1e9,az=1e9,bx=-1e9,by=-1e9,bz=-1e9;
    for(let i=0;i<P.count;i++){
      const f=1-gr*(.5-P.getY(i)/gh);
      _v.fromBufferAttribute(P,i).applyMatrix4(_m);this.p.push(_v.x,_v.y,_v.z);
      if(REC){if(_v.x<ax)ax=_v.x;if(_v.x>bx)bx=_v.x;if(_v.y<ay)ay=_v.y;if(_v.y>by)by=_v.y;if(_v.z<az)az=_v.z;if(_v.z>bz)bz=_v.z}
      _v.fromBufferAttribute(N,i).applyMatrix3(_n3).normalize();this.n.push(_v.x,_v.y,_v.z);
      this.c.push(_c.r*f,_c.g*f,_c.b*f);
    }
    if(REC)REC.prims.push({b:this,s:s0,e:this.p.length,a:[ax,ay,az,bx,by,bz],fix:REC.fix,tag:REC.tag});
    return this;
  }
  box(x,y,z,w,h,d,c,o){return this.add(G.box,x,y+h/2,z,w,h,d,c,o)}
  rbox(x,y,z,w,h,d,r,c,o){return this.add(rgeo(w,h,d,r,o&&o.hi),x,y+h/2,z,1,1,1,c,o)}
  cyl(x,y,z,r,h,c,o){return this.add(G.cyl,x,y+h/2,z,r*2,h,r*2,c,o)}
  cone(x,y,z,r,h,c,o){return this.add(G.cone,x,y+h/2,z,r*2,h,r*2,c,o)}
  sph(x,y,z,r,c,o){return this.add(G.sph,x,y,z,r*2,r*2*(o&&o.sy||1),r*2*(o&&o.sz||1),c,o)}
  geo(){const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T3.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T3.Float32BufferAttribute(this.c,3));return g}
}
/* S = lit world, F = floors and paving (lit, but too flat to cast a shadow), E = always-glowing (screens, LEDs), L = lamps (dim by day), GT = gold trim */
const S=new Batch(),F=new Batch(),E=new Batch(),L=new Batch(),GT=new Batch(),TRB=new Batch(),ALLB=[S,F,E,L,GT,TRB];   // TRB = trees and plants, which sway in the wind
const pushAll=(x,y,z,ry,rx)=>{for(const b of ALLB)b.push(x,y,z,ry,rx)},popAll=()=>{for(const b of ALLB)b.pop()};
const MAT=new T3.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0});
const MATE=new T3.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const MATL=new T3.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const MATG=new T3.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.35,emissive:C('#8a5a08'),emissiveIntensity:.3});
/* wind: leaves and grass lean a little, more the higher they are, in slow gusts that roll across the valley */
const WIND={value:0};
function sway(m,amp){m.onBeforeCompile=sh=>{sh.uniforms.uWind=WIND;
  sh.vertexShader='uniform float uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
    vec4 wS=modelMatrix*instanceMatrix*vec4(transformed,1.0);float hS=max(0.0,transformed.y-0.2);
  #else
    vec4 wS=modelMatrix*vec4(transformed,1.0);float hS=max(0.0,wS.y+0.35);
  #endif
  float gS=0.65+0.35*sin(uWind*0.23+wS.x*0.013+wS.z*0.009),kS=hS*hS*${amp.toFixed(4)}*gS;
  transformed.x+=sin(uWind*1.7+wS.x*0.31+wS.z*0.17)*kS;transformed.z+=sin(uWind*1.3+wS.z*0.27+wS.x*0.11)*kS*0.6;`)};
  m.customProgramCacheKey=()=>'sway'+amp;return m}
const MATSW=sway(new T3.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0}),.006);
const DYN=[];           // per-frame callbacks (t,dt)
DYN.push(t=>{WIND.value=t});
const wp=(x,y,z)=>{const v=new T3.Vector3(x,y,z).applyMatrix4(S.M);if(REC)REC.live.push({v});return v};
/* put a live mesh/group into the current room transform */
function place(obj,x,y,z,ry,rx){_o.position.set(x,y,z);_o.rotation.set(rx||0,ry||0,0);_o.scale.set(1,1,1);_o.updateMatrix();obj.matrixAutoUpdate=false;obj.matrix.multiplyMatrices(S.M,_o.matrix);scene.add(obj);if(REC)REC.live.push({obj});return obj}

/* ---- canvas textures ---- */
function ctex(w,h,mip){const c=document.createElement('canvas');c.width=w;c.height=h;const t=new T3.CanvasTexture(c);t.encoding=T3.sRGBEncoding;if(!mip){t.minFilter=T3.LinearFilter;t.generateMipmaps=false}else t.anisotropy=R.capabilities.getMaxAnisotropy();t.g=c.getContext('2d');t.w=w;t.h=h;return t}
const glowTex=ctex(64,64);{const g=glowTex.g,r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.55)');r.addColorStop(.6,'rgba(255,255,255,.13)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}
const beamTex=ctex(4,64);{const g=beamTex.g,r=g.createLinearGradient(0,0,0,64);r.addColorStop(0,'#fff');r.addColorStop(.35,'#555');r.addColorStop(1,'#000');g.fillStyle=r;g.fillRect(0,0,4,64)}
const glowMats=[];
function glowMat(col,op){const m=new T3.SpriteMaterial({map:glowTex,color:C(col),blending:T3.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true,opacity:op,fog:false});m.userData.base=op;glowMats.push(m);return m}
const glowCache={};
/* soft halo at a point in the current transform; dayK = how much of it survives in daylight */
function glow(x,y,z,size,col,op,own){const k=col+'|'+op,m=own?glowMat(col,op):(glowCache[k]||(glowCache[k]=glowMat(col,op)));const s=new T3.Sprite(m);s.position.set(x,y,z).applyMatrix4(S.M);if(REC)REC.live.push({v:s.position});s.scale.set(size,size,1);s.renderOrder=5;scene.add(s);return s}
function screen(tex,x,y,z,w,h,ry,tint){const m=new T3.Mesh(new T3.PlaneGeometry(w,h),new T3.MeshBasicMaterial({map:tex,toneMapped:false,color:tint?C(tint):0xffffff}));return place(m,x,y,z,ry)}

/* animated little screens, shared by every monitor */
const TX={code:ctex(96,56),bars:ctex(96,56),line:ctex(96,56),video:ctex(96,56),alert:ctex(96,56),cctv:ctex(96,56),card:ctex(96,56),sleep:ctex(96,56)};
let stick=0;const lineData=Array.from({length:24},()=>Math.random());
function drawScreens(){
  stick++;let g;
  g=TX.code.g;g.fillStyle='#0a1020';g.fillRect(0,0,96,56);
  for(let r=0;r<9;r++){const y=4+r*6,s=(r+stick)%17;let x=4+(s%3)*5;for(let k=0;k<3;k++){const w=6+((s*7+k*13)%18);g.fillStyle=['#7dd3fc','#f0d48a','#a7f3d0','#f9a8d4','#c4b5fd'][(s+k)%5];g.fillRect(x,y,w,3);x+=w+3;if(x>84)break}}
  g=TX.bars.g;g.fillStyle='#07131f';g.fillRect(0,0,96,56);
  for(let i=0;i<8;i++){const h=10+Math.abs(Math.sin(stick*.22+i*1.7))*36;g.fillStyle=i%3===0?'#f0d48a':'#38bdf8';g.fillRect(6+i*11,50-h,8,h)}
  g.fillStyle='#1e3a5f';g.fillRect(4,51,88,1);
  lineData.shift();lineData.push(cl(lineData[lineData.length-1]+rnd(-.22,.22),.08,.92));
  g=TX.line.g;g.fillStyle='#0b1410';g.fillRect(0,0,96,56);g.strokeStyle='#123524';g.lineWidth=1;for(let y=10;y<56;y+=12){g.beginPath();g.moveTo(0,y);g.lineTo(96,y);g.stroke()}
  g.strokeStyle='#5ccb9b';g.lineWidth=2.5;g.beginPath();lineData.forEach((v,i)=>{const x=i*4.2,y=50-v*42;i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();
  g=TX.video.g;const hue=(stick*9)%360;g.fillStyle=`hsl(${hue},55%,32%)`;g.fillRect(0,0,96,56);g.fillStyle=`hsl(${(hue+40)%360},70%,55%)`;g.fillRect(0,30+Math.sin(stick*.3)*6,96,26);
  g.fillStyle='rgba(255,255,255,.9)';g.beginPath();g.moveTo(40,16);g.lineTo(60,28);g.lineTo(40,40);g.fill();g.fillStyle='rgba(0,0,0,.5)';g.fillRect(6,48,84,3);g.fillStyle='#fff';g.fillRect(6,48,(stick*3)%84,3);
  g=TX.alert.g;g.fillStyle=stick%4<2?'#ff2d20':'#5a0a06';g.fillRect(0,0,96,56);g.fillStyle='#fff';g.font='700 44px '+FB;g.textAlign='center';g.textBaseline='middle';g.fillText('!',48,30);
  g=TX.cctv.g;g.fillStyle='#0c1a16';g.fillRect(0,0,96,56);g.fillStyle='#1f4a3c';g.fillRect(0,34,96,22);g.fillStyle='#2f6b57';g.fillRect(10,22,22,26);g.fillRect(60,26,26,22);
  g.fillStyle='#a7f3d0';g.fillRect(8+((stick*3)%80),40,5,9);g.fillStyle='rgba(255,255,255,.08)';g.fillRect(0,(stick*5)%56,96,3);g.fillStyle='#ff4d3f';if(stick%8<4)g.fillRect(86,5,5,5);
  g=TX.card.g;g.fillStyle='#17121a';g.fillRect(0,0,96,56);g.fillStyle='#f472b6';g.fillRect(34,6,28,44);g.fillStyle='#17121a';g.fillRect(37,9,22,26);g.fillStyle='#f0d48a';g.fillRect(40,13+((stick>>1)%3)*3,16,3);g.fillRect(37,39,22,3);g.fillStyle='#7dd3fc';g.fillRect(8,10,18,6);g.fillRect(8,22,18,6);g.fillRect(70,10,18,6);
  g=TX.sleep.g;g.fillStyle='#05060a';g.fillRect(0,0,96,56);g.fillStyle='#d6b25e';const bx=12+Math.abs(((stick*2)%136)-68),by=8+Math.abs(((stick*1.5)%64)-32);g.fillRect(bx,by,10,6);
  for(const k in TX)TX[k].needsUpdate=true;
}
drawScreens();

/* ---- lights ---- */
const hemi=new T3.HemisphereLight(0xffffff,0xffffff,1);scene.add(hemi);
const sun=new T3.DirectionalLight(0xffffff,1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
{const c=sun.shadow.camera;c.left=-32;c.right=32;c.top=34;c.bottom=-34;c.near=5;c.far=150;sun.shadow.bias=-.0007;sun.shadow.normalBias=.06}
scene.add(sun);scene.add(sun.target);
const fieldLights=[-4.2,4.2].map(z=>{const l=new T3.PointLight(C('#eef3ff'),1,30,1.15);l.position.set(0,9.5,z);scene.add(l);return l});
const roomLights=[];

/* ---- the campus ---- */
function tree(x,z,s,pine,y){y=y||0;
  if(pine){TRB.cyl(x,y+.03,z,.1*s,.6*s,'#3b2a1c');TRB.cone(x,y+.45*s,z,.66*s,1.25*s,'#1c5433');TRB.cone(x,y+1.1*s,z,.5*s,1.05*s,'#21633b');TRB.cone(x,y+1.7*s,z,.33*s,.85*s,'#287444')}
  else{S.box(x,y+.03,z,.86,.46,.86,'#121317');GT.box(x,y+.49,z,.9,.045,.9,GOLD);TRB.sph(x,y+1.05,z,.56,'#1f5f38');TRB.sph(x+.22,y+1.42,z-.12,.38,'#28774a');TRB.sph(x-.2,y+1.3,z+.16,.3,'#236a40')}
}
function lampPost(x,y,z,h){S.box(x,y,z,.3,.14,.3,'#101114');S.cyl(x,y,z,.065,h,'#17181d');GT.cyl(x,y+h,z,.1,.05,GOLD);L.sph(x,y+h+.2,z,.18,'#ffe2ad');glow(x,y+h+.2,z,2.3,'#ffcf87',.5)}
function bench(x,z,ry){pushAll(x,FY,z,ry);S.box(0,.34,0,1.8,.07,.46,'#8a6238');S.box(0,.46,-.22,1.8,.4,.06,'#8a6238');for(const k of[-1,1]){S.box(k*.72,0,0,.08,.34,.42,'#15161a');S.box(k*.72,.34,-.22,.07,.52,.07,'#15161a')}popAll()}
function buildWorld(){
  /* the slab the campus stands on */
  S.box(0,GY,0,2*PLX,-GY,2*PLZ,'#191a1f',{grad:.5});S.box(0,GY,0,2*PLX+.5,.2,2*PLZ+.5,'#0b0b0d',{grad:0});
  for(const s of[-1,1]){GT.box(0,-.1,s*(PLZ+.02),2*PLX+.08,.1,.06,GOLD);GT.box(s*(PLX+.02),-.1,0,.06,.1,2*PLZ+.08,GOLD)}
  {const nx=15,nz=23,tw=2*PLX/nx,td=2*PLZ/nz;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=-PLX+tw*(i+.5),z=-PLZ+td*(j+.5);if(Math.abs(x)<CX1-.4&&Math.abs(z)<CZ2-.4)continue;F.box(x,0,z,tw-.06,.03,td-.06,(i+j)%2?'#212228':'#1c1d22',{grad:0})}}
  /* the concourse: stone pavers with the walking loop picked out in gold studs */
  F.box(0,0,0,2*CX1,FY-.03,2*CZ2,'#202127',{grad:0});for(const s of[-1,1])F.box(0,0,s*(CZ1+ALLEY/2),2*CX2,FY-.03,ALLEY,'#202127',{grad:0});
  {const nx=29,nz=34,tw=2*CX2/nx,td=2*CZ2/nz;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=-CX2+tw*(i+.5),z=-CZ2+td*(j+.5),ax=Math.abs(x),az=Math.abs(z);if((ax<TRX&&az<TRZ)||(ax>CX1&&az<CZ1))continue;
      const edge=j===0||j===nz-1||((i===0||i===nx-1)&&az>CZ1)||(az<CZ1&&ax>CX1-tw);F.box(x,FY-.03,z,tw-.05,.03,td-.05,edge?'#2a2b33':(i*7+j*13)%6===0?'#4d4e5b':(i+j)%2?'#42434e':'#3c3d47',{grad:0})}}
  for(let i=0;i<RS.length;i+=3)GT.box(RS[i].x,FY,RS[i].z,.1,.012,.1,GOLD,{grad:0});
  /* running track round the field */
  const TR='#2c2d36';
  F.box(0,0,-8.6,11.2,FY,2,TR,{grad:0});F.box(0,0,8.6,11.2,FY,2,TR,{grad:0});F.box(-4.6,0,0,2,FY,15.2,TR,{grad:0});F.box(4.6,0,0,2,FY,15.2,TR,{grad:0});
  for(const o of[.02,.67,1.33,1.98]){const hx=3.6+o,hz=7.6+o,c=o===.67||o===1.33?'#a8894a':'#d9d5c8',t=.045;
    F.box(0,FY,-hz,2*hx,.012,t,c,{grad:0});F.box(0,FY,hz,2*hx,.012,t,c,{grad:0});F.box(-hx,FY,0,t,.012,2*hz,c,{grad:0});F.box(hx,FY,0,t,.012,2*hz,c,{grad:0})}
  for(let i=0;i<8;i++)for(let j=0;j<2;j++)F.box(1.1+j*.16,FY,-9.48+i*.25,.16,.013,.25,(i+j)%2?'#e9e6dc':'#101013',{grad:0});
  /* rail between the track and the concourse, open at midfield and behind each goal */
  {const h=.64,rx=TRX+.1,rz=TRZ+.1;
    const run=(x0,z0,x1,z1)=>{const len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(len/1.45)),ax=x1!==x0,mx=(x0+x1)/2,mz=(z0+z1)/2;
      S.box(mx,FY+h-.06,mz,ax?len:.07,.06,ax?.07:len,'#9a9ea8');S.box(mx,FY+h*.48,mz,ax?len:.035,.035,ax?.035:len,'#7b808c');
      for(let i=0;i<=n;i++)S.box(lerp(x0,x1,i/n),FY,lerp(z0,z1,i/n),.07,h,.07,'#3a3b44')};
    for(const s of[-1,1]){run(s*rx,-rz,s*rx,-1.3);run(s*rx,1.3,s*rx,rz);run(-rx,s*rz,-1.9,s*rz);run(1.9,s*rz,rx,s*rz)}}
  /* field */
  F.box(0,0,0,FW,FY-.015,FL,'#17502a',{grad:0});
  const ft=ctex(512,1024,true);drawField(ft);
  const fm=new T3.Mesh(new T3.PlaneGeometry(FW,FL),new T3.MeshStandardMaterial({map:ft,roughness:.95}));fm.rotation.x=-PI/2;fm.position.y=FY;fm.receiveShadow=true;scene.add(fm);
  const YL='#f1c232';
  for(const s of[-1,1]){const z=s*7.0;
    S.cyl(0,FY,z+s*.42,.075,1.55,YL);S.box(0,FY+1.5,z+s*.21,.11,.11,.5,YL);S.box(0,FY+1.5,z,2.0,.1,.1,YL);
    for(const k of[-1,1])S.cyl(k*.98,FY+1.5,z,.05,2.3,YL);
    S.box(0,FY,z+s*.42,.34,.5,.34,'#16171b');
    for(const k of[-1,1]){S.box(k*3.1,FY,z,.09,.22,.09,'#ff6a1f');S.box(k*3.1,FY,s*5.83,.09,.22,.09,'#ff6a1f')}
  }
  /* sideline bits */
  S.box(-3.36,FY,1.6,.34,.42,1.1,'#2a2b33');S.cyl(-3.36,FY+.42,1.3,.15,.34,'#f97316');S.cyl(-3.36,FY+.76,1.3,.16,.05,'#f3f0e8');S.cyl(-3.36,FY+.42,1.85,.15,.34,'#f97316');S.cyl(-3.36,FY+.76,1.85,.16,.05,'#f3f0e8');
  for(const z of[-3.2,-1.9,-.6])S.cone(3.38,FY,z,.11,.26,'#ff6a1f');
  S.cyl(3.36,FY,2.2,.03,1.3,'#f3f0e8');S.box(3.36,FY+1.3,2.2,.05,.3,.3,'#ff6a1f');S.cyl(3.36,FY,4.3,.03,1.3,'#f3f0e8');S.box(3.36,FY+1.3,4.3,.05,.3,.3,'#ff6a1f');
  /* north plaza, outside the GM's door: the club crest set in the paving */
  {const t=ctex(256,256,true),g=t.g;g.fillStyle='#0b0b0d';g.fillRect(0,0,256,256);g.beginPath();g.arc(128,128,118,0,7);g.lineWidth=9;g.strokeStyle=GOLD;g.stroke();g.beginPath();g.arc(128,128,100,0,7);g.lineWidth=2;g.stroke();
    g.fillStyle=GOLD2;g.font='150px '+FD;g.textAlign='center';g.textBaseline='middle';g.fillText('BB',128,138);t.needsUpdate=true;
    GT.cyl(0,FY-.02,-12.3,1.95,.03,GOLD);
    const m=new T3.Mesh(new T3.CircleGeometry(1.86,40),new T3.MeshStandardMaterial({map:t,roughness:.6}));m.rotation.x=-PI/2;m.position.set(0,FY+.016,-12.3);m.receiveShadow=true;scene.add(m);
    for(const k of[-1,1]){bench(k*4.3,-10.75,PI);tree(k*3.6,-(CZ2-.75),1.05,false,FY);tree(k*3.6,CZ2-.75,1.05,false,FY)}}
  /* south plaza: the trophy, and bleachers looking up the field */
  {const z=12.5;
    S.cyl(0,FY,z,1.25,.16,'#101114');GT.cyl(0,FY+.16,z,1.3,.04,GOLD);S.box(0,FY+.2,z,1.1,.95,1.1,'#0e0e11',{grad:.3});GT.box(0,FY+1.15,z,1.18,.06,1.18,GOLD);GT.box(0,FY+.5,z-.56,.7,.3,.02,GOLD);GT.box(0,FY+.5,z+.56,.7,.3,.02,GOLD);
    GT.box(0,FY+1.21,z,.44,.12,.44,GOLD);GT.cyl(0,FY+1.33,z,.08,.5,GOLD);GT.sph(0,FY+2.2,z,.36,GOLD,{sy:1.75,rz:.38});
    glow(0,FY+2.1,z,4.6,'#ffd27a',.5);for(const k of[-1,1]){L.box(k*.8,FY+.2,z+.8,.12,.08,.12,'#ffe2ad');L.box(k*.8,FY+.2,z-.8,.12,.08,.12,'#ffe2ad')}
    for(const k of[-1,1]){pushAll(k*3.95,FY,10.3,PI);
        for(let i=0;i<3;i++){S.box(0,i*.3+.24,-i*.46,3.4,.06,.4,'#b9bdc6');S.box(0,0,-i*.46-.14,3.4,i*.3+.24,.05,'#2d2e38');}
        for(const e of[-1,1])S.box(e*1.7,0,-.46,.06,.9,1.36,'#3a3b44');
      popAll()}}
  /* planters in the corners of the concourse, lamps where the alleys between the offices come out */
  for(const sx of[-1,1])for(const sz of[-1,1]){tree(sx*(CX2-.75),sz*(CZ1+ALLEY/2),1.15,false,FY);bench(sx*(CX2-2.6),sz*(CZ1+.5),sz>0?0:PI);lampPost(sx*(CX1+.55),0,sz*PITCH/2,2.7);lampPost(sx*PITCH/2,0,sz*(CZ2+.55),2.7)}
  /* alleys: hedges on three sides, steps down to the lawn on the south */
  for(const k of[-1,1]){
    for(const s of[-1,1])S.box(s*(CX1+.2+RD/2+.6),.03,k*PITCH/2,RD-2.4,.52,.8,'#1a4a2d',{grad:.3});
    S.box(k*PITCH/2,.03,-(CZ2+RD/2+.6),.8,.52,RD-2.4,'#1a4a2d',{grad:.3});
    for(let i=0;i<3;i++)S.box(k*PITCH/2,GY,PLZ+.3+i*.5,3,-GY*(3-i)/4,.5,'#26272e',{grad:.2});
    for(const e of[-1,1])lampPost(k*PITCH/2+e*1.75,0,PLZ-.45,1.5)}
  /* floodlight towers */
  for(const sx of[-1,1])for(const sz of[-1,1]){
    const x=sx*(PLX-.95),z=sz*(PLZ-.95),H=10.6;
    S.box(x,.03,z,1.2,.5,1.2,'#101114');GT.box(x,.53,z,1.24,.05,1.24,GOLD);S.cyl(x,.5,z,.2,H,'#22232a',{grad:.4});for(const y of[3,6,9])S.cyl(x,y,z,.25,.1,'#3a3b44');
    const yaw=Math.atan2(-x,-z*.6);
    pushAll(x,H+1,z,yaw,.46);
      S.box(0,-.5,-.12,2.7,1.3,.28,'#0e0f12');S.box(0,-.62,-.3,.34,.5,.34,'#22232a');
      for(let i=0;i<4;i++)for(let j=0;j<2;j++)L.box(-.96+i*.64,-.44+j*.56,.04,.54,.44,.05,'#fff5dc');
      const hp=wp(0,-.2,.2);
    popAll();
    const sp=new T3.Sprite(glowMat('#fff1cf',.85));sp.position.copy(hp);sp.scale.set(7.4,7.4,1);sp.renderOrder=5;scene.add(sp);
    beam(hp,new T3.Vector3(sx*1.4,FY,sz*3.2),.6,6.8);
  }
  /* jumbotron behind the GM's office */
  {const z=-(PLZ-.75),k=1.28,w=10.3*k,h=4.6*k,y0=5.6;
    for(const e of[-1,1]){S.box(e*4.1*k,.03,z,.6,y0+.4,.6,'#15161a',{grad:.3});S.box(e*4.1*k,.03,z,1.05,.45,1.05,'#0e0f12')}
    S.box(0,y0,z,w,h,.6,'#0b0b0d',{grad:.1});
    for(const e of[-1,1]){GT.box(0,y0+(e>0?h:-.07),z,w+.06,.07,.66,GOLD);GT.box(e*(w/2+.02),y0,z,.06,h,.66,GOLD)}
    L.box(0,y0+h+.14,z,3.8,.18,.34,'#ffe2ad');glow(0,y0+h+.2,z,6,'#ffcf87',.45);
    const pw=9.8*k,ph=4.165*k,py=y0+h/2;
    V_jumbo.front=place(new T3.Mesh(new T3.PlaneGeometry(pw,ph),new T3.MeshBasicMaterial({map:V_jumbo.tex,toneMapped:false})),0,py,z+.31,0);
    place(new T3.Mesh(new T3.PlaneGeometry(pw,ph),new T3.MeshBasicMaterial({map:V_jumbo.tex,toneMapped:false})),0,py,z-.31,PI);
    glow(0,py,z+.6,16,'#f0d48a',.16);
    /* flags */
    for(const e of[-1,1]){const fx=e*(w/2-.4),fy=y0+h+.07;S.cyl(fx,fy,z,.04,2.1,'#d9d5c8');
      const segs=[];for(let i=0;i<5;i++){const b=new Batch();b.box(.17,-.29,0,.34,.58,.02,i%2?'#0b0b0d':GOLD,{grad:0});const m=new T3.Mesh(b.geo(),MAT);m.position.set(i?.34:0,0,0);if(i)segs[i-1].add(m);else{m.position.set(fx+.03,fy+2.02,z);scene.add(m)}segs.push(m)}
      DYN.push(t=>{for(let i=0;i<5;i++)segs[i].rotation.y=Math.sin(t*3.2-i*.9+e)*.34*(i?1:.5)});
    }
  }
  /* entrance sign on the south edge, between the two flights of steps */
  {const z=PLZ-.7,t=ctex(512,128);const g=t.g;g.fillStyle='#08080a';g.fillRect(0,0,512,128);g.strokeStyle=GOLD;g.lineWidth=5;g.strokeRect(7,7,498,114);
    g.fillStyle='#f0d48a';g.font='98px '+FD;g.textAlign='center';g.textBaseline='middle';g.fillText('BB SPORTS HQ',256,70);t.needsUpdate=true;
    for(const k of[-1,1])S.box(k*2.8,.03,z,.26,.6,.26,'#101114');
    S.box(0,.5,z,6.4,1.65,.24,'#0b0b0d');GT.box(0,2.15,z,6.46,.05,.3,GOLD);
    place(new T3.Mesh(new T3.PlaneGeometry(6.16,1.54),new T3.MeshBasicMaterial({map:t,toneMapped:false})),0,1.32,z+.125,0);
    place(new T3.Mesh(new T3.PlaneGeometry(6.16,1.54),new T3.MeshBasicMaterial({map:t,toneMapped:false})),0,1.32,z-.125,PI);
    glow(0,1.3,z+.4,8,'#f0d48a',.2);
  }
  /* trees and hedges along the edges of the slab */
  for(const sx of[-1,1]){
    for(let i=0;i<13;i++){const z=-25.2+i*4.2;tree(sx*(PLX-.78),z,1+((i*7)%3)*.14,i%3!==1);if(i<12)S.box(sx*(PLX-.78),.03,z+2.1,.5,.36,1.5,'#1a4a2d',{grad:.3})}
    [8.6,11.4,14.2].forEach((x,i)=>{tree(sx*x,-(PLZ-.85),1.1,i%2===0);tree(sx*x,PLZ-.85,1.05,i%2===1)});
    S.box(sx*10,.03,-(PLZ-.85),1.4,.36,.5,'#1a4a2d',{grad:.3});S.box(sx*10,.03,PLZ-.85,1.4,.36,.5,'#1a4a2d',{grad:.3});
  }
}
const beamMat=new T3.MeshBasicMaterial({map:beamTex,color:C('#fff3d6'),transparent:true,opacity:.2,blending:T3.AdditiveBlending,depthWrite:false,side:T3.DoubleSide,toneMapped:false});
const beams=[];
function beam(from,to,r0,r1){const d=new T3.Vector3().subVectors(to,from),len=d.length();const m=new T3.Mesh(new T3.CylinderGeometry(r0,r1,len,28,1,true),beamMat);m.position.copy(from).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T3.Vector3(0,1,0),d.clone().normalize().negate());m.renderOrder=4;scene.add(m);beams.push(m)}

function drawField(t){
  const g=t.g,W=512,H=1024,sx=W/FW,sz=H/FL,x0=.5*sx,x1=(FW-.5)*sx,z0=.6*sz,z1=(FL-.6)*sz,yd=(z1-z0)/120;
  g.fillStyle='#174f2a';g.fillRect(0,0,W,H);
  for(let i=0;i<20;i++){g.fillStyle=i%2?'#227a3c':'#1b6832';g.fillRect(x0,z0+yd*(10+i*5),x1-x0,yd*5+1)}
  g.fillStyle='#0b0b0d';g.fillRect(x0,z0,x1-x0,yd*10);g.fillStyle='#c9a44f';g.fillRect(x0,z1-yd*10,x1-x0,yd*10);
  for(let i=0;i<7000;i++){g.fillStyle=Math.random()<.5?'rgba(255,255,255,.035)':'rgba(0,0,0,.06)';g.fillRect(Math.random()*W,Math.random()*H,2,2)}
  g.strokeStyle='#f5f4ee';g.lineWidth=4;g.strokeRect(x0,z0,x1-x0,z1-z0);
  g.lineWidth=2.5;for(let i=0;i<=20;i++){const y=z0+yd*(10+i*5);g.beginPath();g.moveTo(x0,y);g.lineTo(x1,y);g.stroke()}
  g.lineWidth=1.5;for(let i=1;i<100;i++){if(i%5===0)continue;const y=z0+yd*(10+i);g.beginPath();for(const hx of[.37,.63]){const X=x0+(x1-x0)*hx;g.moveTo(X-5,y);g.lineTo(X+5,y)}g.moveTo(x0,y);g.lineTo(x0+8,y);g.moveTo(x1,y);g.lineTo(x1-8,y);g.stroke()}
  g.fillStyle='#f5f4ee';g.font='36px '+FD;g.textAlign='center';g.textBaseline='middle';
  [10,20,30,40,50,40,30,20,10].forEach((n,i)=>{const y=z0+yd*(20+i*10);for(const[X,rot]of[[x0+(x1-x0)*.15,-PI/2],[x0+(x1-x0)*.85,PI/2]]){g.save();g.translate(X,y);g.rotate(rot);g.fillText(n,0,2);g.restore()}});
  const cx=W/2,cy=H/2;g.beginPath();g.arc(cx,cy,60,0,7);g.fillStyle='#0b0b0d';g.fill();g.lineWidth=6;g.strokeStyle=GOLD;g.stroke();g.fillStyle=GOLD;g.font='84px '+FD;g.fillText('BB',cx,cy+6);
  g.font='64px '+FD;g.fillStyle=GOLD;g.fillText('BB SPORTS',cx,z0+yd*5+4);g.fillStyle='#0b0b0d';g.fillText('BB SPORTS',cx,z1-yd*5+4);
  t.needsUpdate=true;
}

/* jumbotron face */
const V_jumbo={tex:ctex(640,272),last:APP?'Opening the front office…':'Agents clocking in…',flash:0,field:'',dirty:false};
function drawJumbo(){
  const g=V_jumbo.tex.g,W=640,H=272,fl=V_jumbo.flash>0;
  g.fillStyle=fl?'#3a0a07':'#060607';g.fillRect(0,0,W,H);
  g.fillStyle=GOLD;g.fillRect(0,58,W,3);g.font='50px '+FD;g.textBaseline='middle';g.textAlign='left';g.fillText('BB SPORTS HQ',18,32);
  g.textAlign='right';g.font='600 21px '+FB;if(fl){g.fillStyle='#ff6b5e';g.fillText('PROBLEM FOUND',W-18,32)}else{g.fillStyle='#a39f93';g.font='600 14px '+FB;g.fillText('ON THE FIELD',W-18,17);g.fillStyle=GOLD2;g.font='600 '+(V_jumbo.field.length>22?16:21)+'px '+FB;g.fillText(V_jumbo.field.toUpperCase(),W-18,40)}
  const T=LIVE&&LIVE.totals,cols=APP?[[T?T.working:'–','WORKING','#5ccb9b'],[T?T.jobsOnTime:'–','JOBS ON TIME','#f3f0e8'],[T?T.needs:'–','NEED YOU','#ff6b5e']]
    :[[AG.filter(a=>status(a)[1]==='work').length,'WORKING','#5ccb9b'],[done,'TASKS DONE','#f3f0e8'],[flags,'FLAGS','#ff6b5e']];
  cols.forEach(([n,l,c],i)=>{const x=W/6+i*W/3;g.textAlign='center';g.fillStyle=c;g.font='128px '+FD;g.fillText(n,x,134);g.fillStyle='#a39f93';g.font='600 21px '+FB;g.fillText(l,x,200)});
  g.fillStyle='#15161a';g.fillRect(0,222,W,50);g.fillStyle=GOLD;g.fillRect(0,222,W,2);
  g.fillStyle='#8a867b';g.font='600 14px '+FB;g.textAlign='right';g.fillText(APP?(STALE?'LAST COPY':'LIVE'):'SAMPLE FEED',W-14,249);
  g.fillStyle='#f3f0e8';g.font='600 24px '+FB;g.textAlign='left';let s=V_jumbo.last;while(g.measureText(s).width>W-150&&s.length>8)s=s.slice(0,-2);if(s!==V_jumbo.last)s+='…';g.fillText(s,18,249);
  g.fillStyle='rgba(0,0,0,.26)';for(let y=0;y<H;y+=4)g.fillRect(0,y,W,1);for(let x=0;x<W;x+=4)g.fillRect(x,0,1,H);
  V_jumbo.tex.needsUpdate=true;
}
