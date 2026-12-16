/* ================= life in the valley and the city: railway and train, wind farm, farms, meadow, birds, balloons,
   a plane overhead, ducks, chimney smoke, cranes and night traffic in the city. Built once by buildLand (it hands
   over its own helpers in H); everything that moves runs from DYN, and apply(n) follows night (1) and day (0). ================= */
function buildLife(H){
  const{ground,axisX,poly,ss,fbm,rng,rr,rpick,campD,okLawn,railX,CITY,POND,RDX,RDZ,ROAD,PN,PS,TUN,light,cityLights,water}=H;
  const NIGHT=[];   // (n)=>… for things that change between day and night
  const ico0=ni(new T3.IcosahedronGeometry(.5,0));

  /* a ribbon that follows the ground: pts are {x,z,y}; off shifts it sideways (right of travel), w is its width */
  function ribbon(pts,w,hex,lift,off){const col=C(hex);let pa=null,pb=null;
    for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[Math.min(i+1,pts.length-1)],o=pts[Math.max(i-1,0)],dx=q.x-o.x,dz=q.z-o.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l,cx=p.x-uz*(off||0),cz=p.z+ux*(off||0),y=p.y+lift;
      const a=[cx+uz*w/2,y,cz-ux*w/2],b=[cx-uz*w/2,y,cz+ux*w/2];
      if(pa){const up=(b[0]-pa[0])*(pb[2]-pa[2])-(b[2]-pa[2])*(pb[0]-pa[0])<0;   // wind every triangle so it faces up (a downward face is culled)
        for(const v of up?[pa,b,pb,pa,a,b]:[pa,pb,b,pa,b,a]){F.p.push(v[0],v[1],v[2]);F.n.push(0,1,0);F.c.push(col.r,col.g,col.b)}}pa=a;pb=b}}

  /* ---------------- the railway: embankment, ballast, rails, sleepers, a tunnel at each end ---------------- */
  const RT=[];
  {const raw=[];for(let z=PN-TUN/2;z<=PS+TUN/2;z+=6)raw.push({x:railX(z),z});
    /* the bed rides a little above the highest ground nearby, smoothed so the line never dips or kinks */
    const hs=raw.map(p=>Math.max(ground(p.x,p.z),ground(p.x+2.5,p.z),ground(p.x-2.5,p.z))+.35);
    for(let k=0;k<3;k++)for(let i=1;i<hs.length-1;i++)hs[i]=Math.max(hs[i],(hs[i-1]+hs[i]+hs[i+1])/3);
    raw.forEach((p,i)=>RT.push({x:p.x,z:p.z,y:hs[i]}))}
  const RAIL=poly(RT);
  /* height of the bed at a point along the line: the points run south in even steps, so look it up by z and blend */
  const railY=s=>{const z=RAIL.at(s,0).z,f=cl((z-RT[0].z)/6,0,RT.length-1),i=Math.min(RT.length-2,Math.floor(f));return lerp(RT[i].y,RT[i+1].y,f-i)};
  ribbon(RT.map(p=>({...p,y:p.y-.36})),5.4,'#4e4a3e',.02);ribbon(RT,3.6,'#59554e',.02);   // embankment and ballast
  {const sl=[];for(let s=0;s<RAIL.L;s+=1.1){const q=RAIL.at(s,0);sl.push({x:q.x,z:q.z,y:railY(s),ux:q.ux,uz:q.uz})}
    for(const q of sl)F.box(q.x,q.y+.02,q.z,2.6,.07,.32,'#4a3a2c',{grad:0,ry:Math.atan2(q.ux,q.uz)})}
  for(const k of[-.72,.72])ribbon(RT,.13,'#b9bec6',.14,k);
  for(const[pz,dir]of[[PN,-1],[PS,1]]){const x=railX(pz),nx=railX(pz+dir*4),ry=Math.atan2(nx-x,dir*4),y=ground(x,pz);
    pushAll(x,Math.min(y,GY+.3),pz,ry);
      for(const k of[-1,1]){S.box(k*2.6,0,TUN/2,1,5.6,TUN,'#8d929a',{grad:.2});for(let i=0;i<3;i++)S.box(k*(4.4+i*2),0,TUN/2,2.2,5-i*1.6,TUN+1.4-i*.6,i?'#3f7d3a':'#4a8a40',{grad:.3})}
      S.box(0,5.1,TUN/2,7.2,.8,TUN,'#4a8a40',{grad:.2});S.box(0,0,-.35,7.4,6.2,.7,'#9aa0a8',{grad:.15});S.box(0,6.2,-.35,7.9,.4,1,'#7a8088',{grad:0});
      E.box(0,.4,-.72,4.6,4.4,.06,'#050507',{grad:0});E.box(0,.4,TUN/2,4.6,4.4,TUN-1,'#050507',{grad:0});
      L.box(0,5,-.78,2.4,.3,.1,'#ffe9bf');{const q=wp(0,5,-1.2);light(q.x,q.y,q.z,'#ffd9a0',.9)}
    popAll()}

  /* the train: a locomotive and four coaches, shuttling between the two tunnels */
  const TRAIN=[];
  {const loco=new Batch(),coach=new Batch(),W='#f3f0e8',GL='#1b2433';
    loco.rbox(0,.55,0,2.3,2.6,8.8,.3,'#0f1115',{grad:.2});loco.box(0,1.05,0,2.34,.32,8.82,'#d6b25e',{grad:0});loco.rbox(0,2.6,2.6,2.1,.9,2.8,.4,'#0f1115');
    loco.box(0,2.15,4.42,1.7,.75,.06,GL,{grad:0});loco.box(0,.45,4.45,2.2,.3,.1,'#1c1d22',{grad:0});for(const k of[-.6,.6])loco.box(k,1.3,4.45,.36,.2,.06,'#fff3c4',{grad:0});
    for(const z of[-3,-1.6,1.6,3])for(const x of[-.95,.95])loco.add(G.cyl,x,.42,z,.72,.2,.72,'#15161a',{rz:PI/2,grad:0});
    coach.rbox(0,.55,0,2.3,2.7,9,.3,'#e9e6dc',{grad:.2});coach.box(0,1.75,0,2.34,.7,8.2,GL,{grad:0});coach.box(0,1.05,0,2.34,.18,9.02,'#d6b25e',{grad:0});coach.box(0,3.2,0,1.9,.14,8.6,'#9aa1ab',{grad:0});
    for(const z of[-3.2,-2,2,3.2])for(const x of[-.95,.95])coach.add(G.cyl,x,.42,z,.72,.2,.72,'#15161a',{rz:PI/2,grad:0});
    const tm=new T3.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.2});
    const lm=new T3.Mesh(loco.geo(),tm),cm=new T3.InstancedMesh(coach.geo(),tm,4);for(const m of[lm,cm]){m.frustumCulled=false;m.castShadow=true;scene.add(m)}lm.matrixAutoUpdate=false;
    const hl=new T3.Sprite(glowMat('#fff3d0',.9,true));hl.scale.setScalar(5);hl.renderOrder=5;scene.add(hl);
    const tr={s:-30,dir:1,v:0,wait:2,lm,cm,hl,len:[8.8,9,9,9,9]};TRAIN.push(tr);
    const at=(s)=>{const a=RAIL.at(s-2.2,0),b=RAIL.at(s+2.2,0);return{x:(a.x+b.x)/2,z:(a.z+b.z)/2,h:Math.atan2(b.x-a.x,b.z-a.z),y:railY(s)}};
    DYN.push((t,dt)=>{if(!dt)return;
      if(tr.wait>0){tr.wait-=dt;if(tr.wait<=0){tr.dir=-tr.dir;tr.s=tr.dir>0?-6:RAIL.L+6;tr.v=7}}
      else{const end=tr.dir>0?RAIL.L+50:-50,left=(end-tr.s)*tr.dir;tr.v=damp(tr.v,left<30?Math.max(4,left*.4):15,dt,.6);tr.s+=tr.v*dt*tr.dir;if(left<=0){tr.wait=rr(10,22)}}
      /* each car a little behind the one in front; out of sight once it is inside a tunnel */
      let s=tr.s;for(let i=0;i<5;i++){const L=tr.len[i],c=s-tr.dir*L/2,p=at(c),hide=tr.wait>0||c<4||c>RAIL.L-4;
        _o.position.set(p.x,p.y,p.z);_o.rotation.set(0,p.h+(tr.dir<0?PI:0),0);_o.scale.setScalar(hide?1e-4:1);_o.updateMatrix();
        if(i===0){lm.matrix.copy(_o.matrix);const f=at(s);hl.position.set(f.x,f.y+1.3,f.z);hl.visible=!hide}else cm.setMatrixAt(i-1,_o.matrix);
        s-=tr.dir*(L+.5)}
      cm.instanceMatrix.needsUpdate=true});
    NIGHT.push(n=>{hl.material.userData.base=.25+.75*n})}

  /* ---------------- wind farm on the ridges, rotors turning, red lights blinking at night ---------------- */
  {const spots=[];
    for(let i=0;i<260&&spots.length<9;i++){const a=rng()*PI*2,R=rr(300,520),x=Math.cos(a)*R,z=Math.sin(a)*R,h=ground(x,z),ax=Math.abs(x-axisX(z));
      if(h<GY+14||h>90||ax<110||Math.hypot(x-CITY.x,z-CITY.z)<260||spots.some(s=>Math.hypot(s.x-x,s.z-z)<70))continue;spots.push({x,z,h})}
    const blade=new Batch();for(let k=0;k<3;k++){const a=k*PI*2/3;blade.add(G.box,Math.sin(a)*6.2,Math.cos(a)*6.2,0,.75,12.4,.22,'#eef0f2',{rz:-a,grad:.05})}blade.sph(0,0,0,.75,'#e4e6ea');
    const rot=new T3.InstancedMesh(blade.geo(),new T3.MeshLambertMaterial({vertexColors:true}),spots.length);rot.frustumCulled=false;scene.add(rot);
    const yaw=-.6;spots.forEach((p,i)=>{p.sp=rr(.7,1.1);p.ph=rng()*6;
      pushAll(p.x,p.h-.5,p.z,yaw);S.cyl(0,0,0,.7,1.2,'#c9ccd2');S.add(G.cone,0,.6,0,1.1,30,1.1,'#eceef1',{grad:.15});S.rbox(0,30.4,-.6,1.3,1.4,3.4,.4,'#e6e8ec');popAll();
      cityLights.push([p.x,p.h+31.8,p.z])});
    DYN.push((t,dt)=>{spots.forEach((p,i)=>{_o.position.set(p.x+Math.sin(yaw)*1.25,p.h+30.6,p.z+Math.cos(yaw)*1.25);_o.rotation.set(0,yaw,t*p.sp+p.ph);_o.scale.setScalar(1);_o.updateMatrix();rot.setMatrixAt(i,_o.matrix)});rot.instanceMatrix.needsUpdate=true})}

  /* ---------------- farmland on the valley floor: crops in rows, a barn, a silo, hay bales ---------------- */
  {const CROPS=[['#b39a3e','#9f8833'],['#3f7f2c','#346d24'],['#5e4128','#4f361f'],['#6f9334','#5f802b'],['#c2ac4c','#ad9840'],['#356f40','#2c5f36']];
    const fieldOk=(x,z)=>{const ax=Math.abs(x-axisX(z));return ax>14&&ax<70&&!H.onRailWide(x,z)&&campD(x,z)>40&&Math.hypot(x-POND.x,z-POND.z)>POND.r+8&&Math.hypot(x-CITY.x,z-CITY.z)>250&&!(x>RDX&&x<70&&Math.abs(z+9)<14)};
    const flat=(x,z,w,d,ry,c1,c2)=>{const ca=Math.cos(ry),sa=Math.sin(ry),P=(u,v)=>{const X=x+u*ca+v*sa,Z=z-u*sa+v*ca;return[X,ground(X,Z)+.12,Z]},n=4,rows=Math.max(4,Math.round(w/3.2));
      const quad=(a,b,c,d,col)=>{const up=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])<0;for(const v of up?[a,b,c,a,c,d]:[a,c,b,a,d,c]){F.p.push(v[0],v[1],v[2]);F.n.push(0,1,0);F.c.push(col.r,col.g,col.b)}};
      const A=C(c1),B=C(c2);
      for(let r=0;r<rows;r++){const u0=-w/2+w*r/rows,u1=u0+w/rows*.82,col=r%2?A:B;for(let j=0;j<n;j++){const v0=-d/2+d*j/n,v1=v0+d/n;quad(P(u0,v0),P(u0,v1),P(u1,v1),P(u1,v0),col)}}
      for(let j=0;j<n;j++){const v0=-d/2+d*j/n,v1=v0+d/n;for(let r=0;r<rows;r++){const u1=-w/2+w*r/rows+w/rows*.82,u2=-w/2+w*(r+1)/rows,y=.005;quad(P(u1,v0),P(u1,v1),P(u2,v1),P(u2,v0),C('#3c5a2c'))}}};
    const fields=[];
    for(let i=0;i<600&&fields.length<34;i++){const z=(rng()<.5?-1:1)*rr(115,430),side=rng()<.5?-1:1,x=axisX(z)+side*rr(20,62),w=rr(16,30),d=rr(20,40),ry=rr(-.12,.12);
      if(!fieldOk(x,z)||!fieldOk(x+w/2,z+d/2)||!fieldOk(x-w/2,z-d/2)||!fieldOk(x+w/2,z-d/2)||!fieldOk(x-w/2,z+d/2))continue;
      if(fields.some(f=>Math.abs(f.x-x)<(f.w+w)/2+3&&Math.abs(f.z-z)<(f.d+d)/2+3))continue;
      const c=rpick(CROPS);fields.push({x,z,w,d,ry,c});flat(x,z,w,d,ry,c[0],c[1])}
    /* hay bales on the gold fields */
    for(const f of fields)if(f.c===CROPS[0]||f.c===CROPS[4])for(let k=0;k<5;k++){const x=f.x+rr(-f.w/2+2,f.w/2-2),z=f.z+rr(-f.d/2+2,f.d/2-2);S.cyl(x,ground(x,z)+.1,z,.75,1.1,'#d9c070',{rz:PI/2,ry:rng()*3,grad:.15})}
    /* a farm beside some of the fields: red barn, white trim, silo, farmhouse */
    let farms=0;for(const f of fields){if(farms>=4)break;const side=Math.sign(f.x-axisX(f.z)),x=f.x+side*(f.w/2+9),z=f.z;if(!fieldOk(x,z)||!fieldOk(x+side*6,z))continue;farms++;
      const y=ground(x,z);pushAll(x,y,z,side>0?-PI/2:PI/2);
        S.box(0,0,0,7,4.2,5.4,'#9b2c22',{grad:.2});S.add(ni(new T3.ConeGeometry(.7071,1,4)).rotateY(PI/4),0,5.3,0,7.4*1.06,2.4,5.6*1.06,'#3a3d44',{grad:.2});
        S.box(0,0,2.72,2.6,3,.06,'#f3f0e8',{grad:0});S.box(0,0,2.74,2.3,2.7,.06,'#7a2018',{grad:0});
        S.cyl(5.2,0,-1,1.5,8,'#c9ccd2',{grad:.2});S.sph(5.2,8,-1,1.5,'#9aa1ab');
        S.box(-1,0,9,5.2,2.6,4.4,'#efe7d6',{grad:.2});S.add(ni(new T3.ConeGeometry(.7071,1,4)).rotateY(PI/4),-1,3.35,9,5.6*1.06,1.5,4.8*1.06,'#5a3a2a',{grad:.2});
        L.box(-1,1.1,11.22,.9,.7,.04,'#ffe0a3');{const q=wp(-1,2.4,11.6);light(q.x,q.y,q.z,'#ffd9a0',.8)}
        H.chimneys.push(wp(-2.2,4.6,8.2));S.box(-2.2,2.6,8.2,.5,2,.5,'#6d6a66');
      popAll()}
    H.fields=fields}

  /* ---------------- the meadow round the campus: wildflowers and long grass, swaying ---------------- */
  {const fl=new Batch(),gr=new Batch();
    fl.box(0,0,0,.04,.42,.04,'#3f7d3a',{grad:0});fl.add(G.oct,0,.47,0,.3,.2,.3,'#ffffff',{grad:0});fl.add(G.oct,0,.47,0,.3,.2,.3,'#ffffff',{grad:0,ry:PI/4});   // a few triangles each: there are hundredsgr.add(ni(new T3.ConeGeometry(.5,1,4,1,true)),0,.38,0,.42,.76,.42,'#4f8f3a',{grad:.45});gr.add(ni(new T3.ConeGeometry(.5,1,4,1,true)),.12,.3,.06,.3,.6,.3,'#5ea042',{grad:.45,ry:.6});
    const PET=['#f5d547','#f0f0f0','#e86a92','#a78bfa','#f59e0b','#ffffff','#f5d547'],pf=[],pg=[];
    for(let i=0;i<5200&&(pf.length<900||pg.length<700);i++){const x=rr(-75,78),z=rr(-80,88);if(!okLawn(x,z)||campD(x,z)>52)continue;
      const cl=fbm(x*.09+3,z*.09+1);if(cl>.55&&pf.length<900)pf.push([x,z]);else if(cl<.42&&pg.length<700)pg.push([x,z])}
    const mk=(b,list,amp,cols,sc)=>{const im=new T3.InstancedMesh(b.geo(),sway(new T3.MeshLambertMaterial({vertexColors:true}),amp),list.length),c=new T3.Color();im.frustumCulled=false;im.receiveShadow=true;
      list.forEach(([x,z],i)=>{_o.position.set(x,ground(x,z)-.02,z);_o.rotation.set(0,rng()*6.28,0);_o.scale.setScalar(sc*rr(.75,1.3));_o.updateMatrix();im.setMatrixAt(i,_o.matrix);im.setColorAt(i,cols?c.copy(C(rpick(cols))):c.setScalar(rr(.8,1.15)))});scene.add(im)};
    mk(fl,pf,.5,PET,1.4);mk(gr,pg,.6,null,1.6)}

  /* ---------------- birds: a few flocks wheeling over the valley by day, home to roost at night ---------------- */
  {const b=new Batch();b.add(G.box,-.55,0,0,1.1,.06,.34,'#26272d',{rz:.25,grad:0});b.add(G.box,.55,0,0,1.1,.06,.34,'#26272d',{rz:-.25,grad:0});b.sph(0,0,.05,.16,'#26272d',{sz:2.2});
    const FL=[],N=11;for(let f=0;f<4;f++)FL.push({cx:rr(-160,160),cz:rr(-200,160),R:rr(24,46),y:rr(24,44),w:rr(.11,.18)*(rng()<.5?-1:1),ph:rng()*6,dx:rr(-1.5,1.5),dz:rr(-1.5,1.5)});
    const im=new T3.InstancedMesh(b.geo(),new T3.MeshLambertMaterial({vertexColors:true}),FL.length*N);im.frustumCulled=false;scene.add(im);
    const off=[];for(let i=0;i<FL.length*N;i++)off.push([rr(-5,5),rr(-2,2),rr(-5,5),rr(5,8),rng()*6]);let vis=1;
    DYN.push((t,dt)=>{FL.forEach((f,j)=>{f.cx+=f.dx*dt;f.cz+=f.dz*dt;if(Math.abs(f.cx)>260)f.dx=-f.dx;if(Math.abs(f.cz)>260)f.dz=-f.dz;
        const a=t*f.w+f.ph,hx=Math.cos(a)*f.R+f.cx,hz=Math.sin(a)*f.R+f.cz,head=Math.atan2(-Math.sin(a)*Math.sign(f.w),Math.cos(a)*Math.sign(f.w));
        for(let k=0;k<N;k++){const o=off[j*N+k],fl=Math.sin(t*o[3]+o[4]);
          _o.position.set(hx+o[0]+Math.sin(t*.7+o[4])*1.2,GY+f.y+o[1]+Math.sin(t*1.1+o[4])*.8,hz+o[2]);_o.rotation.set(0,head,fl*.5);_o.scale.set(vis,vis*(.4+.6*Math.abs(fl)),vis);_o.updateMatrix();im.setMatrixAt(j*N+k,_o.matrix)}});
      im.instanceMatrix.needsUpdate=true});
    NIGHT.push(n=>{vis=n>.6?1e-4:1})}

  /* ---------------- hot-air balloons drifting down the valley ---------------- */
  {const BAL=[['#d6b25e','#0f1115'],['#b91c1c','#f3f0e8'],['#1d4ed8','#f59e0b']].map((cc,i)=>{const b=new Batch();
      for(let k=0;k<8;k++){const a=k/8*PI*2;b.add(G.sph,Math.sin(a)*.6,7,Math.cos(a)*.6,8.4,10,8.4,k%2?cc[0]:cc[1],{ry:a,grad:.12})}
      b.add(G.cone,0,1.6,0,4.6,4.4,4.6,cc[0],{rx:PI,grad:.1});for(const[x,z]of[[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]])b.box(x*.9,-.6,z*.9,.04,2.6,.04,'#3a2c20',{grad:0});b.box(0,-1.4,0,1.5,1,1.5,'#7a5a3a',{grad:.2});
      const m=new T3.Mesh(b.geo(),new T3.MeshLambertMaterial({vertexColors:true}));m.frustumCulled=false;scene.add(m);
      const fl=new T3.Sprite(glowMat('#ffb347',.0,true));fl.scale.setScalar(4);fl.renderOrder=5;scene.add(fl);
      return{m,fl,x:rr(-250,250),z:-420+i*260+rr(-40,40),y:rr(55,85),v:rr(2.2,3.6),ph:rng()*6,night:1}});
    DYN.push((t,dt)=>{for(const b of BAL){b.z+=b.v*dt;if(b.z>480){b.z=-480;b.x=rr(-250,250)}const y=GY+b.y+Math.sin(t*.12+b.ph)*4;
      b.m.position.set(b.x+Math.sin(t*.05+b.ph)*20,y,b.z);b.m.rotation.y=t*.04+b.ph;b.fl.position.set(b.m.position.x,y+.4,b.z);b.fl.material.userData.base=(Math.sin(t*1.7+b.ph)>.6?.9:.25)*b.night}});
    NIGHT.push(n=>{for(const b of BAL)b.night=.3+n})}

  /* ---------------- a plane crossing high overhead now and then, nav lights blinking ---------------- */
  {const b=new Batch();b.add(G.cyl,0,0,0,1.4,13,1.4,'#e9ecef',{rx:PI/2});b.add(G.cone,0,0,7.2,1.4,1.6,1.4,'#e9ecef',{rx:PI/2});b.box(0,-.2,.6,15,.18,2.6,'#d4d8de');b.box(0,0,-5.6,5.6,.14,1.4,'#d4d8de');b.box(0,1.3,-5.9,.16,2.6,1.6,'#1d4ed8');
    const m=new T3.Mesh(b.geo(),new T3.MeshLambertMaterial({vertexColors:true}));m.frustumCulled=false;scene.add(m);
    const nav=[['#ff2d20',-7.4],['#2dff6a',7.4],['#ffffff',0]].map(([c,x])=>{const s=new T3.Sprite(glowMat(c,.9,true));s.scale.setScalar(x?7:9);s.renderOrder=5;m.add(s);s.position.set(x,0,x?0:-6.3);return s});
    const trail=new T3.Mesh(new T3.BoxGeometry(.6,.6,1),new T3.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35,depthWrite:false,fog:false}));trail.frustumCulled=false;scene.add(trail);
    let P=null,next=6,day=1;
    DYN.push((t,dt)=>{if(!P){if((next-=dt)>0){m.visible=trail.visible=false;return}const a=rng()*PI*2;P={x:Math.cos(a)*900,z:Math.sin(a)*900,dx:-Math.cos(a+rr(-.5,.5)),dz:-Math.sin(a+rr(-.5,.5)),y:rr(230,300),d:0};}
      P.d+=dt*42;const x=P.x+P.dx*P.d,z=P.z+P.dz*P.d;m.visible=true;m.position.set(x,P.y,z);m.rotation.set(0,Math.atan2(P.dx,P.dz),0);
      const on=Math.sin(t*6)>.6;nav[2].visible=on;nav[0].visible=nav[1].visible=Math.sin(t*2.2)>-.3;
      const L=Math.min(P.d,140)*day;trail.visible=L>2;trail.scale.set(1,1,L);trail.position.set(x-P.dx*(L/2+7),P.y,z-P.dz*(L/2+7));trail.rotation.set(0,Math.atan2(P.dx,P.dz),0);
      if(P.d>1800){P=null;next=rr(20,45)}});
    NIGHT.push(n=>{day=1-n})}

  /* ---------------- ducks on the pond ---------------- */
  {const b=new Batch();b.sph(0,.18,0,.36,'#f3f0e8',{sz:1.5,sy:.7});b.sph(0,.48,.36,.17,'#14532d');b.box(0,.42,.56,.1,.05,.16,'#f59e0b',{grad:0});
    const im=new T3.InstancedMesh(b.geo(),new T3.MeshLambertMaterial({vertexColors:true}),5);im.frustumCulled=false;scene.add(im);const D=[];for(let i=0;i<5;i++)D.push({r:rr(3,POND.r-1.5),w:rr(.05,.11)*(i%2?1:-1),ph:rng()*6});
    DYN.push(t=>{D.forEach((d,i)=>{const a=t*d.w+d.ph+(i<3?i*.5:0);_o.position.set(POND.x+Math.cos(a)*d.r,water.position.y+.02+Math.sin(t*2+i)*.02,POND.z+Math.sin(a)*d.r);_o.rotation.set(0,Math.atan2(-Math.sin(a)*Math.sign(d.w),Math.cos(a)*Math.sign(d.w)),0);_o.scale.setScalar(1.2);_o.updateMatrix();im.setMatrixAt(i,_o.matrix)});im.instanceMatrix.needsUpdate=true})}

  /* ---------------- chimney smoke: soft puffs that rise, drift and fade ---------------- */
  {const st=ctex(64,64);{const g=st.g,r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.85)');r.addColorStop(.5,'rgba(255,255,255,.35)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);st.needsUpdate=true}
    const src=H.chimneys.slice(),per=7,n=src.length*per,pos=new Float32Array(n*3),age=new Float32Array(n);for(let i=0;i<n;i++)age[i]=(i%per)/per*6;
    const g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(pos,3));
    const mat=new T3.PointsMaterial({map:st,size:2.6,sizeAttenuation:true,transparent:true,opacity:.42,depthWrite:false,color:0xd8dade});
    const pts=new T3.Points(g,mat);pts.frustumCulled=false;pts.renderOrder=3;if(n)scene.add(pts);
    DYN.push((t,dt)=>{if(!n)return;for(let i=0;i<n;i++){age[i]+=dt;if(age[i]>6)age[i]-=6;const c=src[(i/per)|0],a=age[i];pos[i*3]=c.x+a*.55+Math.sin(a*1.3+i)*.25;pos[i*3+1]=c.y+a*1.05;pos[i*3+2]=c.z+a*.25}g.attributes.position.needsUpdate=true});
    NIGHT.push(n=>{mat.color.setScalar(lerp(.85,.32,n))})}

  /* ---------------- the city: tower cranes at work, windows going on and off at night, traffic in its streets ---------------- */
  {const cr=new Batch(),jib=new Batch(),cranes=[];
    for(let i=0;i<3;i++){const a=i*2.1+.4,R=rr(60,130),x=CITY.x+Math.cos(a)*R,z=CITY.z+Math.sin(a)*R,h=rr(70,95);if(Math.abs(x-axisX(z))<14)continue;
      cr.box(x,GY,z,2.4,h,2.4,'#b8902c',{grad:.2});for(let y=6;y<h;y+=6)cr.box(x,GY+y,z,2.6,.3,2.6,'#8c6c1e',{grad:0});cr.box(x,GY+h,z,3,2.2,3,'#e5e7eb');cranes.push({x,y:GY+h+2.2,z,sp:rr(.04,.09)*(i%2?1:-1),ph:rng()*6});cityLights.push([x,GY+h+7.4,z])}
    jib.box(0,0,-12,1.6,1.6,44,'#b8902c',{grad:.2});jib.box(0,0,-30,3.2,2.6,6,'#6b7280',{grad:.1});jib.box(0,1.6,0,.5,4.2,.5,'#8c6c1e',{grad:0});jib.box(0,-11,16,.12,22,.12,'#2a2b30',{grad:0});jib.box(0,-22.6,16,1.4,1.2,1.4,'#3a3d44',{grad:.1});
    const cm=new T3.Mesh(cr.geo(),new T3.MeshLambertMaterial({vertexColors:true}));cm.frustumCulled=false;scene.add(cm);
    const jm=new T3.InstancedMesh(jib.geo(),new T3.MeshLambertMaterial({vertexColors:true}),Math.max(1,cranes.length));jm.frustumCulled=false;jm.count=cranes.length;scene.add(jm);
    DYN.push(t=>{cranes.forEach((c,i)=>{_o.position.set(c.x,c.y,c.z);_o.rotation.set(0,Math.sin(t*c.sp+c.ph)*1.4+c.ph,0);_o.scale.setScalar(1);_o.updateMatrix();jm.setMatrixAt(i,_o.matrix)});jm.instanceMatrix.needsUpdate=true})}
  /* windows: every so often a few go dark and a few come on (the night picture only; daytime windows don't change) */
  {const tx=H.cityNight,g=tx.g;let nightK=1,acc=0;const WIN=['#ffd98a','#ffe9b8','#fff3d6','#cfe6ff','#ffcf70'];
    DYN.push((t,dt)=>{if(nightK<.2||(acc+=dt)<.5)return;acc=0;for(let k=0;k<7;k++){const i=Math.floor(Math.random()*16),j=Math.floor(Math.random()*16);
      if(Math.random()<.5){g.fillStyle='#000';g.globalAlpha=1}else{g.globalAlpha=.5+Math.random()*.5;g.fillStyle=WIN[Math.floor(Math.random()*5)]}g.fillRect(i*16+3,j*16+3,10,10)}g.globalAlpha=1;tx.needsUpdate=true});
    NIGHT.push(n=>{nightK=n})}
  /* street traffic in the city: rivers of white and red lights along the avenues after dark */
  {const lines=[];for(let k=-5;k<=4;k++){const o=(k+.5)*31;lines.push({ax:'x',c:CITY.z+o,a:CITY.x-175,b:CITY.x+175});lines.push({ax:'z',c:CITY.x+o,a:CITY.z-170,b:CITY.z+170})}
    const N=220,pos=new Float32Array(N*3),col=new Float32Array(N*3),car=[];
    for(let i=0;i<N;i++){const L=lines[i%lines.length],dir=i%2?1:-1;car.push({L,dir,t:rng(),v:rr(.022,.05)});const w=dir>0;col.set(w?[1,.93,.75]:[1,.12,.08],i*3)}
    const g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(pos,3));g.setAttribute('color',new T3.BufferAttribute(col,3));
    const mat=new T3.PointsMaterial({map:glowTex,size:5,vertexColors:true,transparent:true,opacity:0,blending:T3.AdditiveBlending,depthWrite:false,fog:false});
    const pts=new T3.Points(g,mat);pts.frustumCulled=false;pts.renderOrder=4;scene.add(pts);
    DYN.push((t,dt)=>{if(mat.opacity<.02)return;for(let i=0;i<N;i++){const c=car[i];c.t=(c.t+c.v*dt*c.dir+1)%1;const L=c.L,p=L.a+(L.b-L.a)*c.t,lane=c.dir*2.2;
      if(L.ax==='x'){pos[i*3]=p;pos[i*3+2]=L.c+lane}else{pos[i*3]=L.c+lane;pos[i*3+2]=p}pos[i*3+1]=GY+.9}g.attributes.position.needsUpdate=true});
    NIGHT.push(n=>{mat.opacity=n*.9})}

  /* ---------------- the sun: a warm disc low in the west by day ---------------- */
  {const st=ctex(128,128);{const g=st.g,r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,245,1)');r.addColorStop(.18,'rgba(255,248,220,1)');r.addColorStop(.24,'rgba(255,226,160,.5)');r.addColorStop(1,'rgba(255,200,120,0)');g.fillStyle=r;g.fillRect(0,0,128,128);st.needsUpdate=true}
    const sun=new T3.Sprite(new T3.SpriteMaterial({map:st,transparent:true,opacity:1,depthWrite:false,fog:false,blending:T3.AdditiveBlending}));sun.position.set(-1100,420,700);sun.scale.setScalar(420);sun.renderOrder=-8;sun.frustumCulled=false;
    const sky=LAND.moon&&LAND.moon.parent;if(sky)sky.add(sun);else scene.add(sun);
    NIGHT.push(n=>{sun.material.opacity=1-n;sun.visible=n<.98})}

  return{apply(n){for(const f of NIGHT)f(n)},rail:RAIL,railY,fields:H.fields,train:TRAIN[0]};
}

/* ================= people round the campus: joggers on the track, walkers (and a dog) on the path round the slab,
   fans in the bleachers who cheer now and then and sometimes start a wave. Simple jointed figures, all instanced. ================= */
function buildPeople(){
  const SKN=['#f0c8a0','#c98d5e','#8a5a38','#e5b287','#6f4628','#a9713f'],SHIRT=['#d6b25e','#e5e7eb','#1d4ed8','#b91c1c','#0f766e','#f59e0b','#7c3aed','#0f1115','#ec4899','#22c55e'],PANTS=['#1d1e26','#2c3448','#3a2c20','#4b5563','#0f1115'];
  const P=[];   // {x,z,y,h,kind,ph,...}
  /* the walking path round the slab: gravel, just inside the ring road */
  const loop=rrPts(PLX+3.4,PLZ+3.4,4,1);
  for(let i=0;i<loop.length;i++){const a=loop[i],b=loop[(i+1)%loop.length],l=Math.hypot(b.x-a.x,b.z-a.z);F.box((a.x+b.x)/2,GY+.005,(a.z+b.z)/2,1.8,.03,l+.25,'#8f8572',{ry:Math.atan2(b.x-a.x,b.z-a.z),grad:0})}
  const loopAt=(u,off)=>{const n=loop.length,f=((u%n)+n)%n,i=Math.floor(f),a=loop[i],b=loop[(i+1)%n],k=f-i;return{x:lerp(a.x,b.x,k)+a.nx*off,z:lerp(a.z,b.z,k)+a.nz*off,hx:b.x-a.x,hz:b.z-a.z}};
  const track=rrPts(4.6,8.6,2.2,.5),trackAt=(u,off)=>{const n=track.length,f=((u%n)+n)%n,i=Math.floor(f),a=track[i],b=track[(i+1)%n],k=f-i;return{x:lerp(a.x,b.x,k)+a.nx*off,z:lerp(a.z,b.z,k)+a.nz*off,hx:b.x-a.x,hz:b.z-a.z}};
  for(let i=0;i<5;i++)P.push({kind:'jog',u:i*track.length/5+rnd(0,10),v:rnd(5.4,7.2),lane:[-.7,-.2,.3,.8,-.45][i]});   // v in track points a second (half a unit each)
  for(let i=0;i<7;i++)P.push({kind:'walk',u:i*loop.length/7+rnd(0,8),v:rnd(1.1,1.5)*(i%3===1?-1:1),lane:i%3===1?-.4:.4,stop:rnd(6,30),rest:0});
  for(const k of[-1,1])for(let i=0;i<3;i++)for(let j=0;j<5;j++){if(Math.random()<.2)continue;P.push({kind:'fan',x:k*3.95-1.32+j*.66+rnd(-.04,.04),z:10.3+i*.46+.04,y:FY+i*.3+.3,ph:Math.random()*6,side:k})}
  const N=P.length,PER=new Map(P.map((p,i)=>[p,i]));
  /* their own material: three.js r128 doesn't switch a shared material's program for per-instance colours */
  const PM=new T3.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:0});
  const part=(geo,n,cols)=>{const im=new T3.InstancedMesh(geo,PM,n),c=new T3.Color();im.frustumCulled=false;im.castShadow=true;for(let i=0;i<n;i++)im.setColorAt(i,c.copy(C(cols(i))));scene.add(im);return im};
  const bx=(w,h,d,r,y0)=>{const b=new Batch();b.rbox(0,y0,0,w,h,d,r,'#ffffff',{grad:.12});return b.geo()};
  const torso=part(bx(.48,.6,.3,.1,0),N,i=>SHIRT[(i*7+3)%SHIRT.length]),head=part((()=>{const b=new Batch();b.rbox(0,0,0,.36,.38,.34,.12,'#ffffff',{grad:.08});return b.geo()})(),N,i=>SKN[(i*5+1)%SKN.length]);
  const legs=part(bx(.17,.8,.2,.07,-.8),N*2,i=>PANTS[((i>>1)*3)%PANTS.length]),arms=part(bx(.13,.6,.14,.06,-.6),N*2,i=>SKN[((i>>1)*5+1)%SKN.length]);
  const M=new T3.Matrix4(),Q=new T3.Matrix4(),O=new T3.Object3D();O.rotation.order='YXZ';
  const put=(im,i,x,y,z,rx,rz)=>{O.position.set(x,y,z);O.rotation.set(rx||0,0,rz||0);O.scale.set(1,1,1);O.updateMatrix();Q.multiplyMatrices(M,O.matrix);im.setMatrixAt(i,Q)};
  /* the dog, trotting beside the second walker */
  const dog=(()=>{const b=new Batch();b.rbox(0,.32,0,.3,.28,.7,.1,'#8a5a38');b.rbox(0,.52,.36,.24,.24,.28,.08,'#8a5a38');b.box(0,.44,.52,.1,.08,.1,'#1a1a1a',{grad:0});b.box(0,.42,-.38,.06,.06,.26,'#8a5a38',{rx:-.7});for(const x of[-.1,.1])for(const z of[-.25,.25])b.box(x,0,z,.08,.32,.08,'#6f4628',{grad:0});
    const m=new T3.Mesh(b.geo(),CH);m.castShadow=true;scene.add(m);return m})();
  let wave=-1,waveT=rnd(14,30);const DOGI=PER.get(P.find(o=>o.kind==='walk'))+1;
  DYN.push((t,dt)=>{
    if((waveT-=dt)<=0){wave=0;waveT=rnd(25,55)}if(wave>=0){wave+=dt*4.2;if(wave>16)wave=-1}
    for(let i=0;i<N;i++){const p=P[i];let x,z,y=FY,h,sw=0,run=0,sit=0,up=0,bob=0;
      if(p.kind==='jog'){p.u+=p.v*dt;const q=trackAt(p.u,p.lane);x=q.x;z=q.z;h=Math.atan2(q.hx,q.hz);run=1;sw=Math.sin(t*9.5+i)*.95;bob=Math.abs(Math.cos(t*9.5+i))*.09}
      else if(p.kind==='walk'){if(p.rest>0)p.rest-=dt;else{p.u+=p.v*dt;if((p.stop-=dt)<=0){p.stop=rnd(18,45);p.rest=rnd(2,5)}}
        const q=loopAt(p.u,p.lane);x=q.x;z=q.z;y=GY;h=Math.atan2(q.hx*Math.sign(p.v),q.hz*Math.sign(p.v));sw=p.rest>0?0:Math.sin(t*5.2*Math.abs(p.v)+i)*.55;bob=p.rest>0?0:Math.abs(Math.cos(t*5.2*Math.abs(p.v)+i))*.04;
        if(i===DOGI){const d=loopAt(p.u+(p.v>0?-1.6:1.6),p.lane+.9);dog.position.set(d.x,GY+Math.abs(Math.sin(t*11))*.05,d.z);dog.rotation.y=h;dog.scale.setScalar(1.15)}}
      else{x=p.x;z=p.z;y=p.y-.82*.86+.03;h=PI;sit=1;   // hips on the seat (the bleachers are small: fans sit a little smaller)
        const w=wave>=0&&Math.abs((p.side*4+(p.x-p.side*3.95)*1.6+8)-wave)<1.3,ch=Math.sin(t*.7+p.ph*3)>.93;up=w||ch?1:0;bob=up?Math.abs(Math.sin(t*9+p.ph))*.1:Math.sin(t*1.3+p.ph)*.01}
      _o.position.set(x,y+bob,z);_o.rotation.set(0,h,0);_o.scale.setScalar(sit?.86:1.18);_o.updateMatrix();M.copy(_o.matrix);
      const lean=run?.22:0,hip=.82;
      put(torso,i,0,hip,0,lean);put(head,i,0,hip+.63,lean*.62,lean*.5);
      if(sit){put(legs,i*2,-.12,hip,0,-1.12);put(legs,i*2+1,.12,hip,0,-1.12)}else{put(legs,i*2,-.12,hip,0,sw);put(legs,i*2+1,.12,hip,0,-sw)}
      const ar=sit?(up?-2.9:-.35):run?-sw*.9:-sw*.8,el=sit&&up?Math.sin(t*14+p.ph)*.2:0;
      put(arms,i*2,-.31,hip+.55,lean*.4,sit?ar+el:ar,sit&&up?-.25:.05);put(arms,i*2+1,.31,hip+.55,lean*.4,sit?ar-el:-ar,sit&&up?.25:-.05)}
    for(const m of[torso,head,legs,arms])m.instanceMatrix.needsUpdate=true});
}
