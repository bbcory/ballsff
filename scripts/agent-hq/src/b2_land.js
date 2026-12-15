/* ================= the land around the campus: a valley with hills, roads, a pond, a city up the road, sky ================= */
const LAND={ground:()=>GY,apply(){},clampCam(){}};
function buildLand(){
  let seed=11;const rng=()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646},rr=(a,b)=>a+rng()*(b-a),rpick=a=>a[Math.floor(rng()*a.length)];
  const hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
  const vn=(x,z)=>{const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);return lerp(lerp(hash(xi,zi),hash(xi+1,zi),u),lerp(hash(xi,zi+1),hash(xi+1,zi+1),u),v)};
  const fbm=(x,z)=>vn(x,z)*.55+vn(x*2.1+5.2,z*2.1+9.1)*.3+vn(x*4.3+13.7,z*4.3+3.3)*.15;
  const ss=(a,b,v)=>{const t=cl((v-a)/(b-a),0,1);return t*t*(3-2*t)};
  /* the valley runs north to south and wanders a little; the main road follows its middle */
  const axisX=z=>z<-40?ss(40,150,-z)*Math.sin((-z-40)*.0125)*30:z>40?ss(40,150,z)*Math.sin((z-40)*.0105)*-26:0;
  const CITY={z:-520};CITY.x=axisX(CITY.z);
  const POND={x:-60,z:-20,r:13},RDX=PLX+9.2,RDZ=PLZ+9.2,ROAD=GY+.045;
  const campD=(x,z)=>Math.hypot(Math.max(Math.abs(x)-PLX,0),Math.max(Math.abs(z)-PLZ,0));
  function ground(x,z){
    const R=Math.hypot(x,z),camp=campD(x,z),ax=Math.abs(x-axisX(z));
    const town=ss(130,225,Math.hypot(x-CITY.x,z-CITY.z)),m=ss(72,235,ax)*town;
    let h=GY+m*(4+44*m*fbm(x*.0105,z*.0105)+9*fbm(x*.031+7,z*.031+2));
    h+=ss(610,900,R)*town*(28+150*Math.pow(fbm(x*.0052+3,z*.0052+8),1.4));
    h+=(1-m)*ss(42,95,camp)*ss(8,26,ax)*(fbm(x*.045+1,z*.045)-.45)*1.9;
    h-=(1-ss(POND.r-3.5,POND.r+3.5,Math.hypot(x-POND.x,z-POND.z)))*1.25;
    return h;
  }
  LAND.ground=ground;
  const LP=[],LC2=[];   // lights that only show at night (see below)
  LAND.clampCam=p=>{const g=ground(p.x,p.z)+2.6;if(p.y<g){p.y=g;return true}return false};

  /* ---- terrain: one faceted sheet, fine near the campus and coarse far away ---- */
  {const cG1=C('#1c4227'),cG2=C('#27562f'),cDry=C('#45592e'),cF=C('#143721'),cR=C('#5a5f66'),cS=C('#dfe5ea'),cSand=C('#7d7755'),c=new T3.Color();
    const N=118,n1=N+1,P=new Float32Array(n1*n1*3),K=new Float32Array(n1*n1*3),U=new Float32Array(n1*n1*2),I=[],wf=u=>Math.sign(u)*(.17*Math.abs(u)+.83*Math.abs(u)**3)*1300;
    for(let j=0;j<n1;j++)for(let i=0;i<n1;i++){const x=wf(-1+2*i/N),z=wf(-1+2*j/N),h=ground(x,z),o=(j*n1+i)*3;P[o]=x;P[o+1]=h;P[o+2]=z;U[(j*n1+i)*2]=x/16;U[(j*n1+i)*2+1]=z/16;
      c.copy(cG1).lerp(cG2,fbm(x*.045+20,z*.045+4)).lerp(cDry,ss(.52,.78,fbm(x*.012+40,z*.012+11))*.55).lerp(cF,ss(2.5,24,h-GY)*.8).lerp(cR,ss(72,108,h)).lerp(cS,ss(120,145,h));
      c.lerp(cSand,(1-ss(POND.r+.5,POND.r+4.5,Math.hypot(x-POND.x,z-POND.z)))*.85);K[o]=c.r;K[o+1]=c.g;K[o+2]=c.b}
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*n1+i,b=a+1,d=a+n1,e=d+1;I.push(a,d,b,b,d,e)}
    let g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(P,3));g.setAttribute('color',new T3.BufferAttribute(K,3));g.setAttribute('uv',new T3.BufferAttribute(U,2));g.setIndex(I);g=g.toNonIndexed();g.computeVertexNormals();
    /* a little grain so the lawn isn't one flat colour up close */
    const gt=ctex(128,128,true),q=gt.g;q.fillStyle='#d6d6d6';q.fillRect(0,0,128,128);for(let i=0;i<1500;i++){const v=198+Math.floor(rng()*42);q.fillStyle=`rgb(${v},${v},${v})`;q.fillRect(rng()*128,rng()*128,2+rng()*4,2+rng()*5)}gt.wrapS=gt.wrapT=T3.RepeatWrapping;gt.needsUpdate=true;
    const m=new T3.Mesh(g,new T3.MeshLambertMaterial({vertexColors:true,map:gt}));m.receiveShadow=true;scene.add(m)}

  /* ---- flat strips laid on the ground: roads, paths, paint ---- */
  function quad(a,b,c,d,col){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1,f=ny<0?-1:1;
    for(const p of f<0?[a,d,c,a,c,b]:[a,b,c,a,c,d]){F.p.push(p[0],p[1],p[2]);F.n.push(f*nx/l,f*ny/l,f*nz/l);F.c.push(col.r,col.g,col.b)}
  }
  function poly(pts,closed){
    const P=closed?pts.concat([pts[0]]):pts,cum=[0];for(let i=1;i<P.length;i++)cum.push(cum[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
    const L=cum[cum.length-1];let k=1;
    return{L,closed,at(s,off){s=closed?((s%L)+L)%L:cl(s,0,L);if(cum[k-1]>s)k=1;while(k<P.length-1&&cum[k]<s)k++;
      const a=P[k-1],b=P[k],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,f=(s-cum[k-1])/l,o=off||0;return{x:a.x+dx*f-dz/l*o,z:a.z+dz*f+dx/l*o,ux:dx/l,uz:dz/l}}};
  }
  /* +off is the right-hand side of the direction of travel */
  function strip(pl,w,hex,lift,off,s0,s1,step){
    const col=C(hex),y=GY+lift;s0=s0||0;s1=s1==null?pl.L:s1;const n=Math.max(1,Math.ceil((s1-s0)/(step||3)));let pa=null,pb=null;
    for(let i=0;i<=n;i++){const q=pl.at(s0+(s1-s0)*i/n,off||0),a=[q.x+q.uz*w/2,y,q.z-q.ux*w/2],b=[q.x-q.uz*w/2,y,q.z+q.ux*w/2];if(pa)quad(pa,pb,b,a,col);pa=a;pb=b}
  }
  const dashes=(pl,w,len,gap,hex,lift,off)=>{for(let s=gap;s<pl.L-len;s+=len+gap)strip(pl,w,hex,lift,off,s,s+len,len)};
  function road(pl,w,dash){strip(pl,w,'#2b2c33',.045);strip(pl,.14,'#8f9198',.055,w/2-.3);strip(pl,.14,'#8f9198',.055,-(w/2-.3));if(dash)dashes(pl,.16,1.5,2.1,'#c9a44f',.055,0)}
  const flat=(x,z,w,d,hex,lift)=>{const y=GY+lift;quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],C(hex))};

  const ringPts=rrPts(RDX,RDZ,8,2).map(p=>({x:p.x,z:p.z})),ring=poly(ringPts,true);
  const north=[],south=[];
  for(let z=-RDZ;z>=-560;z-=7)north.push({x:axisX(z),z});
  for(let z=RDZ;z<=520;z+=7)south.push({x:axisX(z),z});
  const hwy=poly(north),sth=poly(south);
  road(ring,4.8,true);road(hwy,4.8,true);road(sth,4.8,true);
  /* paths from the steps to the road, a lay-by for the team bus, crossings */
  for(const k of[-1,1]){flat(k*PITCH/2,(PLZ+1.75+RDZ-2.4)/2,2.6,RDZ-2.4-PLZ-1.75,'#4a4b57',.03);
    for(let i=0;i<5;i++)flat(k*PITCH/2-1+i*.5,RDZ,.26,3.6,'#d9d5c8',.06)}
  flat(0,RDZ-3.55,9.5,2.5,'#2b2c33',.045);
  /* car parks either side of the south road */
  const LOTS=[];
  for(const k of[-1,1]){const cx=k*16.5,cz=RDZ+11.5;flat(cx,cz,22,14,'#2b2c33',.045);flat(cx,RDZ+3.2,4.2,2.8,'#2b2c33',.045);
    for(const row of[-1,1])for(let i=0;i<=10;i++){const x=cx-9.5+i*1.9;flat(x,cz+row*4.9,.1,3.9,'#8f9198',.055);if(i<10)LOTS.push({x:x+.95,z:cz+row*4.9,h:row>0?0:PI})}
    for(const e of[-1,1])for(const f of[-1,1])lamp(cx+e*10.4,cz+f*6.4,3.6)}

  /* ---- lights that only show at night: one cloud of points, so they cost almost nothing ---- */
  function light(x,y,z,hex,k){const c=new T3.Color(hex);k=k||1;LP.push(x,y,z);LC2.push(c.r*k,c.g*k,c.b*k)}
  function lamp(x,z,h,ax,az){S.box(x,GY,z,.13,h,.13,'#17181d');S.box(x,GY,z,.34,.16,.34,'#101114');const ex=x+(ax||0)*.7,ez=z+(az||0)*.7;
    if(ax||az)S.box((x+ex)/2,GY+h-.05,(z+ez)/2,Math.abs(ax||0)*.7+.07,.07,Math.abs(az||0)*.7+.07,'#17181d');L.box(ex,GY+h-.16,ez,.34,.1,.34,'#ffe9bf');light(ex,GY+h-.2,ez,'#ffd9a0')}
  for(let s=4;s<ring.L;s+=12.4){const q=ring.at(s,-3.3);lamp(q.x,q.z,3.8,-q.uz,q.ux)}
  for(let s=10;s<200;s+=16){const q=hwy.at(s,(s/16|0)%2?3.3:-3.3);lamp(q.x,q.z,3.8);const p=sth.at(s,(s/16|0)%2?3.3:-3.3);lamp(p.x,p.z,3.8)}

  /* ---- the pond, with a path from the road and a jetty ---- */
  const water=new T3.Mesh(new T3.CircleGeometry(POND.r+2.5,44),new T3.MeshLambertMaterial({color:0x3f86b8}));water.rotation.x=-PI/2;water.position.set(POND.x,GY-.42,POND.z);scene.add(water);
  {const pl=poly([{x:-RDX-2.4,z:POND.z+3},{x:-38,z:POND.z+3},{x:POND.x+POND.r+1.5,z:POND.z+1}]);strip(pl,1.7,'#6e6a5c',.03);
    S.box(POND.x+POND.r-1.4,GY-.34,POND.z+1,5.4,.1,1.3,'#8a6238');for(const dx of[-2.4,0,2.4])for(const dz of[-.6,.6])S.cyl(POND.x+POND.r-1.4+dx,GY-1.2,POND.z+1+dz,.08,.9,'#4a3423');
    S.push(POND.x+POND.r+2.6,GY,POND.z+3.6,-PI/2);S.box(0,.34,0,1.8,.07,.46,'#8a6238');S.box(0,.46,-.22,1.8,.4,.06,'#8a6238');for(const k of[-1,1])S.box(k*.72,0,0,.08,.34,.42,'#15161a');S.pop();lamp(POND.x+POND.r+2.6,POND.z-1.6,3.2)}

  /* ---- a few houses up a side street to the east ---- */
  const pyr=ni(new T3.ConeGeometry(.7071,1,4));pyr.rotateY(PI/4);
  {const pl=poly([{x:RDX+2.4,z:-9},{x:62,z:-9}]);road(pl,3.8,false);
    const WC=['#d9d5c8','#b9c4cf','#c9b79a','#a8b8a0','#cfc0b8'],RC=['#7a2f2a','#3a4660','#4a3423','#2f5a45'];
    [[36,-16.5,0],[45,-16.8,0],[54,-16.3,0],[36,-1.5,PI],[45,-1.2,PI],[54,-1.6,PI],[63,-9,-PI/2]].forEach(([x,z,ry],i)=>{const w=rr(4.6,5.8),d=rr(4,4.8),hh=rr(2.3,2.8);
      pushAll(x,GY,z,ry);S.box(0,0,0,w,hh,d,WC[i%5],{grad:.25});S.add(pyr,0,hh+.75,0,w*1.1,1.5,d*1.1,RC[i%4],{grad:.3});S.box(w*.22,0,d/2,.75,1.5,.06,'#3a2416');
        for(const wx of[-w*.28,w*.05])L.box(wx,1.05,d/2+.02,.8,.7,.04,'#ffe0a3');L.box(-w/2-.02,1.05,0,.04,.7,.9,'#ffe0a3');S.box(-w*.25,hh+.5,-d*.15,.5,1.3,.5,'#5a5d66');
        const q=wp(w*.22,2.1,d/2+.5);light(q.x,q.y,q.z,'#ffd9a0',.8);
      popAll()})}

  /* ---- trees on the lawn (full detail, they cast shadows) ---- */
  /* faceted, like the woods beyond, and light enough to plant a lot of them */
  const c6=ni(new T3.ConeGeometry(.5,1,6,1,true)),ico0=ni(new T3.IcosahedronGeometry(.5,0));
  const leafy=(x,z,s)=>{S.box(x,GY,z,.2*s,1.0*s,.2*s,'#4a3423');S.add(ico0,x,GY+1.7*s,z,1.7*s,1.55*s,1.7*s,'#2a7a45',{ry:x,grad:.3});S.add(ico0,x+.4*s,GY+2.2*s,z-.12*s,1.05*s,1*s,1.05*s,'#348c50',{ry:z,grad:.3});S.add(ico0,x-.34*s,GY+2.0*s,z+.28*s,.95*s,.9*s,.95*s,'#2f8249',{ry:x+z,grad:.3})};
  const pine=(x,z,s)=>{S.box(x,GY,z,.18*s,.6*s,.18*s,'#3b2a1c');S.add(c6,x,GY+1.05*s,z,1.34*s,1.3*s,1.34*s,'#1c5433',{ry:x,grad:.3});S.add(c6,x,GY+1.65*s,z,1.0*s,1.1*s,1.0*s,'#21633b',{ry:z,grad:.3});S.add(c6,x,GY+2.2*s,z,.68*s,.9*s,.68*s,'#287444',{ry:x+z,grad:.3})};
  {const ok=(x,z)=>{const c=campD(x,z);if(c<1.6)return false;const ro=Math.abs(Math.hypot(Math.max(Math.abs(x)-(RDX-8),0),Math.max(Math.abs(z)-(RDZ-8),0))-8);if(ro<3.6)return false;
      if(Math.abs(x)<9&&z>PLZ&&z<RDZ+3)return false;if(Math.abs(Math.abs(x)-16.5)<12.5&&z>RDZ+2&&z<RDZ+20)return false;if(Math.abs(x-axisX(z))<4.4&&Math.abs(z)>RDZ-3)return false;
      if(x>RDX&&x<68&&Math.abs(z+9)<11.5)return false;if(Math.hypot(x-POND.x,z-POND.z)<POND.r+3.2)return false;if(x<-RDX&&x>-48&&Math.abs(z-POND.z-3)<2)return false;return true};
    let n=0;for(let i=0;i<900&&n<72;i++){const x=rr(-70,74),z=rr(-76,82);if(!ok(x,z)||campD(x,z)>46)continue;const s=rr(1.5,2.5);if(rng()<.5)pine(x,z,s);else leafy(x,z,s*.72);n++}}

  /* ---- woods on the hills and clumps down the valley: instanced, far too many to draw one by one ---- */
  {const c5=ni(new T3.ConeGeometry(.5,1,5,1,true)),pb=new Batch(),lb=new Batch();
    pb.add(c5,0,.95,0,1.5,1.9,1.5,'#1d5a34',{grad:.3});pb.add(c5,0,2.0,0,1.08,1.7,1.08,'#27713f',{grad:.3});
    lb.add(ico0,0,1.15,0,1.9,1.7,1.9,'#2a7a45',{grad:.35});lb.add(ico0,.45,1.75,-.1,1.15,1.05,1.15,'#369052',{grad:.3});
    const A=[],B=[];
    for(let i=0;i<26000&&A.length+B.length<1050;i++){const a=rng()*PI*2,R=60+Math.pow(rng(),.8)*520,x=Math.cos(a)*R,z=Math.sin(a)*R,h=ground(x,z),ax=Math.abs(x-axisX(z));
      if(campD(x,z)<44||ax<9||Math.hypot(x-CITY.x,z-CITY.z)<150||Math.hypot(x-POND.x,z-POND.z)<POND.r+5||h>70)continue;
      const wood=fbm(x*.021+3,z*.021+17),hill=ss(1.5,10,h-GY);if(rng()>(hill>.2?ss(.36,.6,wood)*.95:ss(.55,.7,wood)*.5))continue;
      (rng()<(hill>.5?.72:.4)?A:B).push([x,h-.15,z,rr(2.4,4.6)*(1+hill*.35),rng()*6.28,rr(.78,1.12)])}
    const mat=new T3.MeshLambertMaterial({vertexColors:true}),c=new T3.Color();
    for(const[list,b]of[[A,pb],[B,lb]]){const im=new T3.InstancedMesh(b.geo(),mat,list.length);list.forEach((t,i)=>{_o.position.set(t[0],t[1],t[2]);_o.rotation.set(0,t[4],0);_o.scale.set(t[3],t[3]*rr(.9,1.25),t[3]);_o.updateMatrix();im.setMatrixAt(i,_o.matrix);im.setColorAt(i,c.setScalar(t[5]))});im.frustumCulled=false;scene.add(im)}}

  /* ---- the city up the road ---- */
  const cityLights=[];
  {const p=[],n=[],k=[],u=[],CW=1.9,CH=2.25,col=new T3.Color();
    const face=(ax,az,bx,bz,y0,y1,nx,nz,uo,vo)=>{const len=Math.hypot(bx-ax,bz-az),u1=uo+len/CW/16,v1=vo+(y1-y0)/CH/16;
      for(const[x,y,z,uu,vv]of[[ax,y0,az,uo,vo],[bx,y0,bz,u1,vo],[bx,y1,bz,u1,v1],[ax,y0,az,uo,vo],[bx,y1,bz,u1,v1],[ax,y1,az,uo,v1]]){p.push(x,y,z);n.push(nx,0,nz);k.push(col.r,col.g,col.b);u.push(uu,vv)}};
    const block=(x,z,w,d,y0,h,hex)=>{col.copy(C(hex));const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,y1=y0+h,uo=Math.floor(rng()*16)/16,vo=Math.floor(rng()*16)/16;
      face(x0,z1,x1,z1,y0,y1,0,1,uo,vo);face(x1,z1,x1,z0,y0,y1,1,0,uo+.25,vo);face(x1,z0,x0,z0,y0,y1,0,-1,uo+.5,vo);face(x0,z0,x0,z1,y0,y1,-1,0,uo+.75,vo);
      col.multiplyScalar(.55);const t=1.5/256;for(const[xx,zz]of[[x0,z0],[x0,z1],[x1,z1],[x0,z0],[x1,z1],[x1,z0]]){p.push(xx,y1,zz);n.push(0,1,0);k.push(col.r,col.g,col.b);u.push(t,t)}};
    const PAL=['#74839a','#56657e','#8793a6','#45536a','#9aa4b3','#636f87','#4f5d75','#a39c8e','#3d4a60','#7b8598'];
    const tower=(x,z,w,d,h)=>{const c=rpick(PAL);block(x,z,w,d,GY,h,c);
      if(h>46&&rng()<.7){const w2=w*rr(.55,.75),d2=d*rr(.55,.75),h2=h*rr(.18,.4);block(x,z,w2,d2,GY+h,h2,c);if(rng()<.5)block(x,z,1.2,1.2,GY+h+h2,rr(8,18),'#3a4254');h+=h2}
      if(h>50)cityLights.push([x,GY+h+1.2,z]);return h};
    for(let i=-6;i<=6;i++)for(let j=-5;j<=5;j++){const bx=CITY.x+i*31,bz=CITY.z+j*31,dd=Math.hypot(i*1.0,j*1.15);if(Math.abs(bx-axisX(bz))<9||dd>6.6||rng()<.12)continue;
      const core=1-dd/6.6,h=8+core*core*72*rr(.45,1.15)+rr(0,9);
      if(rng()<.55||h>50)tower(bx+rr(-2,2),bz+rr(-2,2),rr(15,22),rr(15,22),h);
      else{tower(bx-6.5,bz+rr(-5,5),rr(9,11.5),rr(11,20),h*rr(.6,1));tower(bx+6.5,bz+rr(-5,5),rr(9,11.5),rr(11,20),h*rr(.5,1.1))}}
    for(let i=0;i<46;i++){const a=rng()*PI*2,R=rr(175,285),x=CITY.x+Math.cos(a)*R*1.05,z=CITY.z+Math.sin(a)*R*.8;if(Math.abs(x-axisX(z))<10||ground(x,z)>GY+3)continue;tower(x,z,rr(10,20),rr(10,20),rr(5,13))}
    const day=ctex(256,256,true),nt=ctex(256,256,true);
    {const g=day.g,h=nt.g;g.fillStyle='#d6d9df';g.fillRect(0,0,256,256);h.fillStyle='#000';h.fillRect(0,0,256,256);
      for(let i=0;i<16;i++)for(let j=0;j<16;j++){g.fillStyle=['#3b4a61','#46566f','#33415a','#51627c'][Math.floor(rng()*4)];g.fillRect(i*16+3,j*16+3,10,10);
        if(rng()<.36){h.globalAlpha=rr(.45,1);h.fillStyle=['#ffd98a','#ffe9b8','#fff3d6','#cfe6ff','#ffcf70'][Math.floor(rng()*5)];h.fillRect(i*16+3,j*16+3,10,10)}}
      for(const t of[day,nt]){t.wrapS=t.wrapT=T3.RepeatWrapping;t.needsUpdate=true}}
    const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));g.setAttribute('normal',new T3.Float32BufferAttribute(n,3));g.setAttribute('color',new T3.Float32BufferAttribute(k,3));g.setAttribute('uv',new T3.Float32BufferAttribute(u,2));
    LAND.cityMat=new T3.MeshLambertMaterial({vertexColors:true,map:day,emissiveMap:nt,emissive:0xffffff,emissiveIntensity:0,side:T3.DoubleSide});
    const m=new T3.Mesh(g,LAND.cityMat);m.frustumCulled=false;scene.add(m);
    for(let i=0;i<p.length;i+=18*7){if(rng()<.5)light(p[i]+rr(-3,3),p[i+1]+rr(2,9),p[i+2]+rr(-3,3),rpick(['#ffd9a0','#fff1cf','#bfe0ff','#ffc46b']),.9)}
  }

  /* ---- sky: a dome that travels with the camera, stars, a moon, slow clouds ---- */
  const SK={top:{value:new T3.Color()},mid:{value:new T3.Color()},hor:{value:new T3.Color()}};
  const sky=new T3.Group();scene.add(sky);
  {const dome=new T3.Mesh(new T3.SphereGeometry(1450,24,14),new T3.ShaderMaterial({uniforms:SK,side:T3.BackSide,depthWrite:false,fog:false,
      vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform vec3 top;uniform vec3 mid;uniform vec3 hor;varying vec3 vD;void main(){float h=normalize(vD).y;vec3 c=mix(hor,mid,smoothstep(0.0,0.17,h));c=mix(c,top,smoothstep(0.12,0.72,h));gl_FragColor=vec4(c,1.0);}'}));
    dome.frustumCulled=false;dome.renderOrder=-10;sky.add(dome);
    const sp=[];for(let i=0;i<420;i++){const a=rng()*PI*2,y=Math.pow(rng(),.7)*.95+.03,r=Math.sqrt(1-y*y);sp.push(Math.cos(a)*r*1400,y*1400,Math.sin(a)*r*1400)}
    const sg=new T3.BufferGeometry();sg.setAttribute('position',new T3.Float32BufferAttribute(sp,3));
    LAND.stars=new T3.Points(sg,new T3.PointsMaterial({color:0xffffff,size:2.1,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false,fog:false}));LAND.stars.frustumCulled=false;LAND.stars.renderOrder=-9;sky.add(LAND.stars);
    const mt=ctex(128,128),mg=mt.g,gr=mg.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,250,235,1)');gr.addColorStop(.3,'rgba(255,248,230,1)');gr.addColorStop(.34,'rgba(210,220,255,.3)');gr.addColorStop(1,'rgba(160,180,255,0)');mg.fillStyle=gr;mg.fillRect(0,0,128,128);
    mg.fillStyle='rgba(190,185,170,.35)';for(const[x,y,r]of[[54,56,6],[72,70,4],[66,50,3]]){mg.beginPath();mg.arc(x,y,r,0,7);mg.fill()}mt.needsUpdate=true;
    LAND.moon=new T3.Sprite(new T3.SpriteMaterial({map:mt,transparent:true,opacity:0,depthWrite:false,fog:false}));LAND.moon.position.set(-560,370,-1180);LAND.moon.scale.setScalar(230);LAND.moon.renderOrder=-8;sky.add(LAND.moon)}
  {const ico=ico0,b=new Batch();
    for(let i=0;i<13;i++){const a=i/13*PI*2+rr(-.2,.2),R=rr(210,640),x=Math.cos(a)*R,z=Math.sin(a)*R,y=rr(105,170),s=rr(.8,1.5);
      for(let j=0;j<5;j++)b.add(ico,x+(j-2)*17*s+rr(-4,4),y+rr(-3,3)+(j===2?5:0),z+rr(-9,9),rr(24,36)*s,rr(11,16)*s,rr(18,26)*s,'#ffffff',{grad:.25})}
    LAND.clouds=new T3.Mesh(b.geo(),new T3.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.96}));LAND.clouds.frustumCulled=false;scene.add(LAND.clouds);DYN.push((t,dt)=>{LAND.clouds.rotation.y+=dt*.0035})}
  DYN.push(()=>{sky.position.copy(cam.position)});

  /* ---- traffic: cars come down from the city, round the campus and away south, and back ---- */
  {const cb=new Batch(),w8=ni(new T3.CylinderGeometry(.5,.5,1,8));cb.rbox(0,.3,0,1.5,.62,3.3,.16,'#ffffff');cb.rbox(0,.86,-.18,1.32,.5,1.7,.16,'#2b3648');
    for(const x of[-.74,.74])for(const z of[-1.05,1.05])cb.add(w8,x,.3,z,.6,.2,.6,'#15161a',{rz:PI/2});
    cb.box(0,.56,1.64,1.26,.14,.04,'#fff3c4',{grad:0});cb.box(0,.58,-1.64,1.26,.12,.04,'#c81e1e',{grad:0});cb.box(0,.004,0,1.9,.01,3.7,'#08080a',{grad:0});   // the last one is the shadow under the car
    const iN=ringPts.reduce((b,p,i)=>Math.hypot(p.x,p.z+RDZ)<Math.hypot(ringPts[b].x,ringPts[b].z+RDZ)?i:b,0),iS=ringPts.reduce((b,p,i)=>Math.hypot(p.x,p.z-RDZ)<Math.hypot(ringPts[b].x,ringPts[b].z-RDZ)?i:b,0),nR=ringPts.length;
    const arc=(a,b)=>{const o=[];for(let i=a;;i=(i-1+nR)%nR){o.push(ringPts[i]);if(i===b)break}return o};   // counter-clockwise, like a roundabout
    const rev=a=>a.slice().reverse(),A=poly([...rev(north),...arc(iN,iS).slice(1,-1),...south]),B=poly([...rev(south),...arc(iS,iN).slice(1,-1),...north]),Cc=poly(rev(ringPts),true);
    const PAINT=['#d6b25e','#e5e7eb','#0f1115','#b91c1c','#1d4ed8','#64748b','#f59e0b','#0f766e','#f3f0e8','#3f3f46'];
    const cars=[];for(let i=0;i<7;i++){cars.push({pl:A,s:A.L*(i+rng()*.6)/7,v:rr(9,13)});cars.push({pl:B,s:B.L*(i+rng()*.6)/7,v:rr(9,13)})}
    for(let i=0;i<3;i++)cars.push({pl:Cc,s:Cc.L*i/3,v:rr(5.5,7)});
    const parked=LOTS.filter(()=>rng()<.62),nM=cars.length,im=new T3.InstancedMesh(cb.geo(),new T3.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.25}),nM+parked.length),c=new T3.Color();
    im.frustumCulled=false;scene.add(im);
    for(let i=0;i<nM+parked.length;i++)im.setColorAt(i,c.copy(C(rpick(PAINT))));
    parked.forEach((q,i)=>{_o.position.set(q.x+rr(-.08,.08),ROAD,q.z+rr(-.2,.2));_o.rotation.set(0,q.h+rr(-.04,.04),0);_o.scale.set(1,1,1);_o.updateMatrix();im.setMatrixAt(nM+i,_o.matrix)});
    const hp=new Float32Array(nM*9),hc=new Float32Array(nM*9);for(let i=0;i<nM;i++)hc.set([1,.95,.75,1,.95,.75,1,.1,.08],i*9);
    const hg=new T3.BufferGeometry();hg.setAttribute('position',new T3.BufferAttribute(hp,3));hg.setAttribute('color',new T3.BufferAttribute(hc,3));
    LAND.beams=new T3.Points(hg,new T3.PointsMaterial({map:glowTex,size:5.5,vertexColors:true,transparent:true,opacity:0,blending:T3.AdditiveBlending,depthWrite:false,fog:false}));LAND.beams.frustumCulled=false;LAND.beams.renderOrder=4;scene.add(LAND.beams);
    DYN.push((t,dt)=>{
      for(let i=0;i<nM;i++){const k=cars[i];k.s+=k.v*dt;if(!k.pl.closed&&k.s>k.pl.L)k.s=0;
        const q=k.pl.at(k.s,1.2),f=k.pl.at(k.s+1.6,1.2),h=Math.atan2(f.x-q.x,f.z-q.z),fade=k.pl.closed?1:cl(Math.min(k.s,k.pl.L-k.s)/25,0,1);
        _o.position.set(q.x,ROAD,q.z);_o.rotation.set(0,h,0);_o.scale.setScalar(fade||.0001);_o.updateMatrix();im.setMatrixAt(i,_o.matrix);
        const sx=Math.sin(h),cz=Math.cos(h),o=i*9;hp[o]=q.x+sx*1.7-cz*.48;hp[o+1]=ROAD+.58;hp[o+2]=q.z+cz*1.7+sx*.48;hp[o+3]=q.x+sx*1.7+cz*.48;hp[o+4]=ROAD+.58;hp[o+5]=q.z+cz*1.7-sx*.48;hp[o+6]=q.x-sx*1.7;hp[o+7]=ROAD+.6;hp[o+8]=q.z-cz*1.7}
      im.instanceMatrix.needsUpdate=true;hg.attributes.position.needsUpdate=true});
    /* the team bus, waiting in the lay-by */
    pushAll(0,ROAD,RDZ-3.55,PI/2);
      S.rbox(0,.42,0,2.1,2.25,7.6,.22,'#0b0b0d');S.box(0,1.55,0,2.14,.72,6.6,'#2b3648',{grad:0});S.box(0,.95,0,2.14,.2,7.62,'#d6b25e',{grad:0});S.box(0,1.5,3.72,1.8,.9,.1,'#3d4c63',{grad:0});
      for(const x of[-1,1])for(const z of[-2.5,2.6])S.cyl(x*.98,.03,z,.44,.26,'#15161a',{rz:PI/2});L.box(-.7,.72,3.82,.36,.16,.04,'#fff3c4');L.box(.7,.72,3.82,.36,.16,.04,'#fff3c4');
    popAll();
  }

  /* ---- everything that changes between day and night ---- */
  const lg=new T3.BufferGeometry();lg.setAttribute('position',new T3.Float32BufferAttribute(LP,3));lg.setAttribute('color',new T3.Float32BufferAttribute(LC2,3));
  const lights=new T3.Points(lg,new T3.PointsMaterial({map:glowTex,size:9,vertexColors:true,transparent:true,opacity:0,blending:T3.AdditiveBlending,depthWrite:false,fog:false}));lights.frustumCulled=false;lights.renderOrder=4;scene.add(lights);
  const bp=[];for(const q of cityLights)bp.push(q[0],q[1],q[2]);const bg=new T3.BufferGeometry();bg.setAttribute('position',new T3.Float32BufferAttribute(bp,3));
  const beacons=new T3.Points(bg,new T3.PointsMaterial({map:glowTex,size:13,color:0xff3020,transparent:true,opacity:0,blending:T3.AdditiveBlending,depthWrite:false,fog:false}));beacons.frustumCulled=false;beacons.renderOrder=4;scene.add(beacons);
  const cg=new T3.Sprite(new T3.SpriteMaterial({map:glowTex,color:0xffb060,transparent:true,opacity:0,blending:T3.AdditiveBlending,depthWrite:false,fog:false}));cg.position.set(CITY.x,GY+30,CITY.z-60);cg.material.depthTest=true;cg.scale.set(760,260,1);cg.renderOrder=-7;scene.add(cg);
  let nightNow=1;DYN.push(t=>{beacons.material.opacity=nightNow*(Math.sin(t*2.2)>0?.95:.25)});
  const D={top:new T3.Color('#2f7fd3'),mid:new T3.Color('#8cc0ea'),hor:new T3.Color('#d5e7f3')},Nn={top:new T3.Color('#03040b'),mid:new T3.Color('#0b1328'),hor:new T3.Color('#1b2542')};
  const wD=new T3.Color(C('#3f86b8')),wN=new T3.Color(C('#0d1f38')),clD=new T3.Color(1,1,1),clN=new T3.Color(.42,.5,.75);
  LAND.apply=n=>{nightNow=n;
    for(const k of['top','mid','hor'])SK[k].value.copy(D[k]).lerp(Nn[k],n);scene.fog.color.copy(SK.hor.value);
    LAND.cityMat.emissiveIntensity=n*1.5;lights.material.opacity=n;LAND.beams.material.opacity=n;LAND.stars.material.opacity=n*.9;LAND.moon.material.opacity=n;cg.material.opacity=n*.16;
    water.material.color.copy(wD).lerp(wN,n);LAND.clouds.material.color.copy(clD).lerp(clN,n);LAND.clouds.material.opacity=lerp(.96,.5,n)};
}
