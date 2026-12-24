/**
 * Cards 2.1 — the GPU card renderer.
 *
 * One shared WebGL2 context (browsers allow only a handful per page) draws every
 * live card and every still snapshot into an offscreen canvas, then blits the
 * result onto the card's own 2D canvas. Two fragment programs:
 *
 *   gem  — Player Cards. The card is a step-cut stone (flat table, three crown
 *          rings, a radial pavilion seen through the table). Lit by a procedural
 *          studio (softboxes + pinpoints), with Fresnel, dispersion fire, thin-film
 *          iridescence, per-tier material signatures, an engraved back-lit numeral,
 *          flash moments, idle sweeps and the level-up sequence.
 *   foil — Set Cards. Card stock with a printed scene (a texture from card-art.ts)
 *          under a foil finish: holo bands, refractor crosshatch, cracked ice,
 *          gold stamping or full-art superfractor, plus an embossed numeral.
 *
 * Colors here are fixed on purpose: this is artwork that must look the same in
 * light and dark themes and in exported images (see AGENTS.md on canvas exports).
 * Browser-only; every entry point is a no-op on the server.
 */
import { MATERIAL_KIND_INDEX, type Material } from "./card-materials";

/* ------------------------------------------------------------------ GLSL */

const VERT = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const COMMON = `#version 300 es
precision highp float;
out vec4 O;
uniform vec2 uRes; uniform vec2 uTilt; uniform float uTime;
vec2 hash2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float hash1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<4;k++){v+=a*vnoise(p);p=p*2.1+vec2(1.7,9.2);a*=.5;}return v;}
float strip(vec3 d,vec3 c,vec3 up,float w,float h){float k=dot(d,c);if(k<0.)return 0.;vec3 t=d-c*k;vec3 r=normalize(cross(up,c));float u=dot(t,r),v=dot(t,up);return smoothstep(w,w*0.55,abs(u))*smoothstep(h,h*0.55,abs(v));}
float spot(vec3 d,vec3 c,float w){return smoothstep(1.0-w,1.0-w*0.3,dot(d,c));}
uniform float uSweep;
vec3 env(vec3 d){
 float sky=smoothstep(-0.6,1.0,d.y);
 vec3 col=mix(vec3(0.02,0.02,0.03),vec3(0.22,0.24,0.30),sky*sky);
 col+=vec3(0.16,0.13,0.11)*exp(-abs(d.y+0.1)*5.0);
 col+=strip(d,normalize(vec3(-0.45,0.65,0.6)),normalize(vec3(0.6,0.5,0.0)),0.10,0.45)*vec3(1.0,0.97,0.92)*7.0;
 col+=strip(d,normalize(vec3(0.75,0.25,0.6)),vec3(0.,1.,0.),0.06,0.6)*vec3(0.82,0.9,1.0)*4.0;
 col+=strip(d,normalize(vec3(0.05,-0.7,0.7)),vec3(1.,0.,0.),0.45,0.05)*vec3(1.0,0.95,0.9)*2.4;
 col+=strip(d,normalize(vec3(-0.1,0.95,0.3)),vec3(1.,0.,0.),0.5,0.035)*vec3(1.0)*3.0;
 col+=strip(d,normalize(vec3(0.3,-0.2,0.93)),normalize(vec3(1.,0.6,0.)),0.03,0.3)*vec3(1.0)*3.0;
 col+=spot(d,normalize(vec3(0.4,0.8,0.4)),0.02)*vec3(1.0)*9.0;
 col+=spot(d,normalize(vec3(-0.8,0.1,0.55)),0.015)*vec3(1.0,0.9,0.8)*8.0;
 col+=spot(d,normalize(vec3(0.3,-0.3,0.9)),0.01)*vec3(0.9,0.95,1.0)*7.0;
 col+=spot(d,normalize(vec3(-0.3,0.4,0.85)),0.012)*vec3(1.0)*6.0;
 col+=spot(d,normalize(vec3(0.6,-0.6,0.5)),0.012)*vec3(1.0,0.95,0.85)*5.0;
 col+=spot(d,normalize(vec3(-0.55,-0.35,0.75)),0.01)*vec3(0.95,0.97,1.0)*5.0;
 if(uSweep>-1.0){vec3 sd=normalize(vec3(-1.2+uSweep*2.4,0.5,0.7));col+=spot(d,sd,0.05)*vec3(1.0,0.98,0.95)*7.0;}
 return col;}
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
vec3 hsv(float h,float s,float v){vec3 k=abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.;return v*mix(vec3(1.),clamp(k,0.,1.),s);}
float schlick(float c,float f0){float m=clamp(1.-c,0.,1.);float m2=m*m;return f0+(1.-f0)*m2*m2*m;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.);}
vec4 vor(vec2 p,float seed){vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=hash2(i+g+seed);vec2 r=g+o-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=i+g;}else if(d<d2)d2=d;}return vec4(sqrt(d1),sqrt(d2),id);}
`;

const GEM = `${COMMON}
uniform int uKind; uniform int uSig;
uniform vec3 uLight, uMid, uDark, uGlow; uniform float uIrid, uIor, uMint;
uniform float uFlash; uniform vec2 uFlashUV; uniform float uShatter; uniform float uGrow; uniform float uCharge; uniform float uCrack; uniform float uBurst; uniform float uVoid;
uniform vec3 uTeamA, uTeamB;
uniform sampler2D uMask; // R glyph, G soft glyph, B wide glow, A stripes (0.5 team A, 1 team B)
vec4 mask(vec2 uv){return texture(uMask,vec2(uv.x,1.0-uv.y));}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes; vec2 asp=vec2(1.0,uRes.y/uRes.x);
 vec3 V=normalize(vec3(uTilt.x*0.45,uTilt.y*0.45,1.0));
 vec2 c=(uv-0.5)*vec2(1.0,asp.y); vec2 ac=abs(c);
 float fx=ac.x/0.5, fy=ac.y/0.7, fd=(fx+fy)*0.74; float f=max(max(fx,fy),fd);
 float ringG=f>0.86?3.0:f>0.70?2.0:f>0.54?1.0:0.0;
 float sideIdx=(fd>=fx&&fd>=fy)?(4.0+step(0.,c.x)+2.0*step(0.,c.y)):(fx>fy?step(0.,c.x):2.0+step(0.,c.y));
 float ang0=atan(c.y,c.x); float tabSec=floor((ang0+3.14159)/(6.28318/8.0));
 float fid=ringG==0.0?tabSec:(ringG*10.0+sideIdx);
 float fh=hash1(vec2(fid,3.7));
 float gone=0.0;
 if(uShatter>0.0){
  vec2 away=normalize(c+vec2(0.0001));
  float e3=uShatter*uShatter*uShatter;
  float drift=e3*(0.10+fh*0.16);
  float rot=(fh-0.5)*e3*1.2; mat2 Rm=mat2(cos(rot),-sin(rot),sin(rot),cos(rot));
  vec2 pc=away*0.42*vec2(1.0,1.0/asp.y)+0.5;
  uv=pc+Rm*(uv-pc); uv-=away*drift*vec2(1.0,1.0/asp.y);
  c=(uv-0.5)*vec2(1.0,asp.y); ac=abs(c); fx=ac.x/0.5; fy=ac.y/0.7; fd=(fx+fy)*0.74; f=max(max(fx,fy),fd);
  gone=smoothstep(0.35+fh*0.5,0.5+fh*0.5,uShatter);
 }
 float front=0.0; float notyet=0.0; float fpop=0.0;
 if(uGrow>=0.0){ float fr=f+(fbm(c*7.0+vec2(uTime*0.5))-0.5)*0.09; notyet=step(uGrow,fr); front=exp(-abs(fr-uGrow)*26.0); fpop=smoothstep(0.12,0.0,uGrow-fr)*(1.0-notyet); }
 float ring=f>0.86?3.0:f>0.70?2.0:f>0.54?1.0:0.0;
 vec2 side=(fd>=fx&&fd>=fy)?normalize(vec2(sign(c.x)/0.5,sign(c.y)/0.7)):(fx>fy?vec2(sign(c.x),0.0):vec2(0.0,sign(c.y)));
 vec3 col=vec3(0.);
 vec4 M=mask(uv);
 vec2 e=vec2(1.5/uRes.x,1.5/uRes.y);
 float gx=mask(uv+vec2(e.x,0.)).g-mask(uv-vec2(e.x,0.)).g, gy=mask(uv+vec2(0.,e.y)).g-mask(uv-vec2(0.,e.y)).g;
 vec3 Ng=normalize(vec3(-gx*14.0,-gy*14.0,1.0));
 float inGlyph=M.r; float bevel=smoothstep(0.02,0.35,M.g)*(1.0-smoothstep(0.65,0.98,M.g));
 if(uKind==0){
  float ringM=f>0.90?2.0:f>0.80?1.0:0.0;
  float tiltAng=ringM==0.0?0.0:ringM==1.0?0.22:0.5;
  float grain=(hash1(vec2(floor((uv.y*asp.y-uv.x*0.55)*1100.),0.))-0.5);
  vec2 pert=vec2(grain*0.06,grain*0.035)*(ringM==0.0?1.0:0.3);
  float blur=1.0; vec3 F0=uMid;
  if(uSig==0){float pat=fbm(c*9.0+vec2(2.0));pert+=vec2(pat-0.5)*0.05;blur=2.2;F0=mix(uMid,uDark,0.35*smoothstep(0.4,0.75,pat));}
  else if(uSig==1){blur=0.25;pert*=0.35;}
  else{if(ringM==0.0){vec2 gq=c*22.0;vec2 gi=floor(gq),gf=fract(gq)-0.5;float rr=length(gf);float wave=sin(rr*34.0+hash1(gi)*2.0);pert+=vec2(gf.x,gf.y)/max(rr,0.01)*wave*0.1;}blur=0.6;}
  vec3 N=normalize(vec3(side*tan(tiltAng)+pert,1.0));
  N=normalize(mix(N,Ng,inGlyph*0.9));
  float eRing=min(abs(f-0.90),abs(f-0.80)); float eSeam=min(abs(fx-fy),abs(fd-max(fx,fy)));
  float edge=ringM==0.0?smoothstep(0.0,0.006,abs(f-0.80)):min(smoothstep(0.0,0.006,eRing),smoothstep(0.0,0.015,eSeam));
  vec3 R=reflect(-V,N);
  vec3 refl=vec3(0.);for(int k=-2;k<=2;k++){vec3 o=normalize(R+vec3(0.06,0.04,0.)*float(k)*blur*(ringM==0.0?1.0:0.4));refl+=env(o);}refl/=5.;
  float cv=max(dot(N,V),0.);vec3 Fm=F0+(vec3(1.)-F0)*pow(1.-cv,5.);
  col=refl*Fm*1.25+uDark*0.12;
  col+=hsv(fract(uv.x*0.7+uv.y*0.4+uTilt.x*0.6+uTime*0.01),0.6,1.0)*uIrid*0.05*smoothstep(0.3,1.0,lum(refl));
  col+=(1.0-edge)*vec3(1.0)*0.2*(0.3+lum(refl))*(1.0+uMint);
  vec3 gface=env(reflect(-V,Ng))*mix(F0,vec3(1.0),0.35)*1.3+uLight*0.12;
  col=mix(col,gface,inGlyph);
  col+=bevel*vec3(1.0)*0.5*(0.3+lum(refl));
  col+=uGlow*M.b*0.35*(1.0-inGlyph);
  col+=(hash1(floor(uv*uRes.x*0.5))-0.5)*0.015;
 }else{
  float tiltAng=ring==0.0?0.0:ring==1.0?0.28:ring==2.0?0.5:0.78;
  vec3 N=normalize(vec3(side*tan(tiltAng),1.0));
  N=normalize(mix(N,Ng,inGlyph*0.95));
  float eRing=min(min(abs(f-0.86),abs(f-0.70)),abs(f-0.54));
  float eSeam=min(abs(fx-fy),abs(fd-max(fx,fy)));
  float edge=ring==0.0?smoothstep(0.0,0.012,abs(f-0.54)):min(smoothstep(0.0,0.008,eRing),smoothstep(0.0,0.02,eSeam));
  float ior=uIor; vec3 T=refract(-V,N,1.0/ior);
  float cNV=max(dot(N,V),0.0); float F=schlick(cNV,pow((ior-1.)/(ior+1.),2.));
  vec3 R=reflect(-V,N); vec3 refl=env(R);
  float depthMul=(uKind==2)?0.3:0.16;
  vec2 pp=c+T.xy*depthMul;
  float ang=atan(pp.y,pp.x); float sec=floor((ang+3.14159)/(6.28318/16.0));
  float secA=(sec+0.5)*(6.28318/16.0)-3.14159; vec2 sd=vec2(cos(secA),sin(secA));
  float rr=length(pp*vec2(1.0,0.75));
  float chev=step(0.17,rr)*0.5+step(0.34,rr)*0.5;
  vec3 Np=normalize(vec3(-sd*(0.75+0.35*chev),1.0));
  Np=normalize(Np+vec3(hash2(vec2(sec,chev))-0.5,0.0)*0.08);
  float disp=(uKind==2)?0.11:(uKind==3)?0.14:0.025; vec3 fire;
  {vec3 Tr=refract(-V,N,1.0/(ior-disp)),Tb=refract(-V,N,1.0/(ior+disp));
   fire=vec3(env(reflect(Tr,-Np)).r,env(reflect(T,-Np)).g,env(reflect(Tb,-Np)).b);
   if(uKind==2)fire=max(fire-0.22,0.0)*1.5;}
  vec3 Np2=normalize(vec3(sd*0.9,1.0)); vec3 fire2=env(reflect(reflect(T,-Np),Np2))*0.5;
  float grain=(hash1(floor(uv*uRes.x*0.5))-0.5)*0.02;
  vec4 Mp=mask(uv+T.xy*depthMul*vec2(1.0,1.0/asp.y));
  vec3 spill=uGlow*Mp.b*(1.0-inGlyph)*((uKind==2)?0.55:0.4);
  if(uKind==3){
   vec3 body=vec3(0.006,0.005,0.012); vec3 reflC=min(refl,vec3(1.3)); vec3 fireC=min(fire,vec3(1.6));
   vec2 ap=pp*vec2(2.2,2.2)+vec2(uTime*0.03,-uTime*0.02);
   float n1=fbm(ap*1.3), n2=fbm(ap*2.6+vec2(5.2,1.3)+n1*1.5);
   float veil=smoothstep(0.35,0.85,n2)*smoothstep(0.2,0.7,n1);
   vec3 aur=mix(mix(vec3(0.05,0.35,0.6),vec3(0.55,0.1,0.75),n1),vec3(0.1,0.9,0.75),smoothstep(0.55,0.9,n2));
   aur=mix(aur,vec3(1.0,0.45,0.85),smoothstep(0.75,0.95,n1*n2*1.6));
   float film=fract(1.4*dot(N,V)+0.25*c.x-0.15*c.y+0.3*uTilt.x+uTime*0.012);
   vec3 slick=hsv(film,0.9,1.0)*smoothstep(0.3,1.4,lum(reflC));
   vec3 spec=fireC*1.6*vec3(1.0,0.9,1.1)*smoothstep(0.35,1.2,lum(fireC));spec/=(1.0+lum(spec)*0.5);
   col=body+aur*veil*(ring==0.0?0.8:0.05)*(1.0-F)+spec*(1.0-F)*(ring==0.0?1.0:0.03)+slick*(ring==0.0?0.35:0.0)*(1.0-F)+reflC*F*(ring==0.0?0.9:0.4)+(ring==0.0?0.0:1.0)*hsv(fract(film+0.5),0.85,1.0)*smoothstep(0.9,1.3,lum(reflC))*0.06;
   vec2 sp2=pp*vec2(60.0,60.0)+vec2(uTime*0.4,0.0);vec2 si=floor(sp2);float sh=hash1(si);float star=step(0.985,sh)*pow(1.0-length(fract(sp2)-0.5)*2.0,3.0)*(0.5+0.5*sin(uTime*3.0+sh*40.0));
   col+=vec3(1.0)*star*1.5;
   col+=hsv(fract(film+0.3),0.7,1.0)*smoothstep(0.93,1.0,f)*0.25;
   col+=spill*vec3(0.9,0.7,1.2);
   vec3 gface=env(reflect(-V,Ng))*0.5+vec3(0.85,0.8,1.0)*0.55+hsv(fract(film+0.2),0.6,1.0)*0.35;
   col=mix(col,gface,inGlyph);
  }else{
   vec3 tint=(uKind==2)?vec3(0.985,0.99,1.0):mix(uMid,vec3(1.0),0.14);
   float diff=0.3+0.7*max(dot(N,normalize(vec3(-0.45,0.65,0.6))),0.0);
   float depth=0.35+0.65*smoothstep(-0.3,0.7,dot(Np,vec3(0.3,0.5,0.8)));
   vec3 body=mix(uDark,uMid,depth*diff)*((uKind==2)?0.09:0.72);
   vec3 inner=(fire*((uKind==2)?2.4:1.8)+fire2*((uKind==2)?1.3:1.0))*tint*tint;
   float sparkle=pow(max(dot(R,normalize(vec3(0.4,0.8,0.4))),0.0),600.0)+pow(max(dot(reflect(T,-Np),normalize(vec3(-0.45,0.65,0.6))),0.0),500.0);
   col=body*(1.0-F)+inner*(1.0-F)*((uKind==2)?1.5:1.0)+refl*F*((uKind==2)?1.25:1.0)+sparkle*vec3(1.0)*((uKind==2)?4.0:2.5);
   if(uKind==2){
    float fl=exp(-pow((c.x*1.3+c.y*0.6+uTilt.x*0.5-uTilt.y*0.2)*6.0,2.0));
    col+=hsv(fract(c.x*1.5-c.y*0.8+uTilt.x*0.4),0.9,1.0)*fl*0.45*(1.0-F);
    col+=hsv(fract(0.5+sec*0.0625+uTilt.y*0.3),0.8,1.0)*smoothstep(0.5,1.0,lum(fire))*0.6;
   }
   float irh=fract(0.6*dot(N,V)+sec*0.07+uTilt.x*0.3+uTime*0.01);
   col+=hsv(irh,0.85,1.0)*uIrid*0.16*smoothstep(0.2,0.9,lum(refl))*(1.0-F);
   col+=spill;
   vec3 gref=env(reflect(-V,Ng));
   vec3 gface=(uKind==2)?gref*0.85+vec3(0.3)+uLight*0.16+uGlow*0.3:gref*mix(vec3(1.0),uLight,0.5)*0.9+uGlow*0.32+uMid*0.12;
   gface=mix(gface,gface*0.5+hsv(fract(gx*3.0+gy*2.0+uTilt.x*0.5),0.8,1.0)*0.45,(uKind==2)?0.5:0.15);
   col=mix(col,gface,inGlyph);
  }
  col+=bevel*vec3(1.0)*0.6*(0.3+lum(refl));
  col+=(1.0-edge)*vec3(1.0)*0.18*(0.35+lum(refl))*(1.0+uMint*1.2);
  col+=grain;
 }
 col=mix(col,uTeamA*1.3,step(0.4,M.a)*step(M.a,0.7)*inGlyph);
 col=mix(col,uTeamB*1.3,step(0.7,M.a)*inGlyph);
 if(uMint>0.5&&uKind!=0){float h2=min(min(abs(f-0.845),abs(f-0.685)),abs(f-0.525));col+=vec3(1.0,0.95,0.8)*(1.0-smoothstep(0.0,0.004,h2))*0.35;}
 if(uFlash>0.001){
  vec2 d=(uv-uFlashUV)*vec2(1.0,asp.y); float r=length(d);
  float bloom=exp(-r*r*45.0)*uFlash;
  float streakH=exp(-abs(d.y)*260.0)*exp(-abs(d.x)*5.0)*uFlash;
  float streakV=exp(-abs(d.x)*260.0)*exp(-abs(d.y)*4.0)*uFlash;
  float streakD=exp(-abs(d.x-d.y)*200.0)*exp(-r*7.0)*uFlash*0.6;
  vec3 fc=(uKind==2)?hsv(fract(r*6.0-uFlash*0.3),0.8,1.0):vec3(1.0);
  col+=vec3(1.0)*(bloom*2.2+streakH*1.4+streakV*1.1+streakD)+fc*bloom*0.8;
  if(uKind==2){float rg=exp(-pow((r-0.16*(1.0-uFlash*0.4))*40.0,2.0))*uFlash;col+=hsv(fract(r*5.0),0.9,1.0)*rg*0.8;}
  if(uKind==3){float dark=exp(-pow((r-0.12)*30.0,2.0))*uFlash;col*=1.0-dark*0.7;col+=hsv(fract(r*4.0+uTime*0.1),0.9,1.0)*exp(-pow((r-0.2)*40.0,2.0))*uFlash*0.5;}
 }
 float rim=smoothstep(0.42,0.5,max(abs(uv.x-0.5),abs(uv.y-0.5)));
 col+=rim*0.10; col*=1.0-0.25*pow(length((uv-0.5)*vec2(1.0,0.8))*1.6,2.0);
 vec3 voidc=vec3(0.012,0.011,0.018)+uGlow*0.04;
 float seam=1.0-min(smoothstep(0.0,0.006,min(min(abs(f-0.86),abs(f-0.70)),abs(f-0.54))),smoothstep(0.0,0.012,min(abs(fx-fy),abs(fd-max(fx,fy)))));
 if(uCharge>0.0){
  float pulse=0.75+0.25*sin(uTime*28.0);
  col*=1.0-uCharge*0.55*smoothstep(0.1,0.9,f);
  col+=uGlow*uCharge*(M.b*1.8+inGlyph*1.2)*pulse;
  float rin=exp(-pow((f-(1.0-uCharge)*1.1)*14.0,2.0))*uCharge; col+=(uGlow+vec3(0.4))*rin*0.9;
 }
 if(uCrack>0.0){
  float reach=uCrack*1.15; float lit=step(f,reach)*seam;
  float tip=exp(-abs(f-reach)*40.0)*seam;
  col+=uGlow*lit*1.6+vec3(1.0)*lit*0.45+vec3(1.0)*tip*3.0;
  col+=uGlow*exp(-abs(f-reach)*9.0)*0.25;
 }
 if(uShatter>0.0){
  float crack=seam*(1.0-smoothstep(0.5,1.0,uShatter));
  col=mix(col*(1.0-uShatter*0.5),voidc,gone);
  col+=(uGlow*1.6+vec3(0.5))*crack*(1.0-gone);
 }
 if(uVoid>0.0){
  vec2 ep=vec2(uv.x*40.0,uv.y*40.0-uTime*4.0); vec2 ei=floor(ep); float eh=hash1(ei);
  float ember=step(0.97,eh)*pow(1.0-length(fract(ep)-0.5)*2.0,2.0)*step(0.25,hash1(ei+1.7))*(0.5+0.5*sin(uTime*9.0+eh*30.0));
  col+=(uGlow*1.5+vec3(0.6,0.4,0.2))*ember*uVoid*2.0;
  col+=uGlow*M.b*0.5*uVoid;
 }
 if(uGrow>=0.0){
  col=mix(col,voidc,notyet);
  col+=(uGlow*2.0+vec3(1.0))*front*1.1;
  col+=vec3(1.0)*fpop*0.5+uGlow*fpop*0.4;
  float seeds=step(0.994,hash1(floor(uv*uRes*0.5)+floor(uTime*24.0)))*smoothstep(0.0,0.2,uGrow)*step(f,uGrow+0.2)*notyet*4.0; col+=vec3(1.0)*seeds;
  float sparks=step(0.992,hash1(floor(uv*uRes*0.5)+floor(uTime*20.0)))*front*4.0; col+=vec3(1.0)*sparks;
 }
 col+=vec3(1.0)*uBurst*1.5+uGlow*uBurst*0.8;
 if(uKind<2){float Lg=lum(col);col=max(mix(vec3(Lg),col,1.2),0.0);col=col*col*(1.0+0.15)/(col+0.15);}
 col=aces(col*1.15); col=pow(col,vec3(1.0/2.2));
 O=vec4(col,1.0);
}`;

const FOIL = `${COMMON}
uniform int uFin;
uniform sampler2D uPrint; uniform sampler2D uMasks; // masks: R number, G number soft, B seals, A frame
void main(){
 vec2 uv=gl_FragCoord.xy/uRes; vec2 asp=vec2(1.0,uRes.y/uRes.x); vec2 tc=vec2(uv.x,1.0-uv.y);
 vec3 V=normalize(vec3(uTilt.x*0.45,uTilt.y*0.45,1.0));
 vec3 print=pow(texture(uPrint,tc).rgb,vec3(2.2))*1.25; vec4 M=texture(uMasks,tc);
 vec2 e=vec2(1.5/uRes.x,1.5/uRes.y);
 float gx=texture(uMasks,tc+vec2(e.x,0.)).g-texture(uMasks,tc-vec2(e.x,0.)).g, gy=texture(uMasks,tc+vec2(0.,e.y)).g-texture(uMasks,tc-vec2(0.,e.y)).g;
 vec3 N=normalize(vec3(-gx*10.0,gy*10.0,1.0));
 float grain=(hash1(floor(uv*uRes*0.5))-0.5)*0.008;
 vec2 pc=(uv-0.5)*vec2(1.0,asp.y);
 float cover=0.0; float hue=0.0; vec3 pert=vec3(0.0); float sat=0.9; float strength=1.0; bool metal=false;
 if(uFin==1){float band=(pc.x*0.9-pc.y*0.5)*7.0+uTilt.x*1.6+uTilt.y*0.6;hue=fract(band*0.25+dot(N,V)*0.4);cover=0.62;strength=1.1;pert=vec3(sin(band*60.0)*0.08,0.0,0.0);}
 else if(uFin==2){float a=sin((pc.x+pc.y)*220.0+uTilt.x*6.0),b=sin((pc.x-pc.y)*220.0-uTilt.y*6.0);hue=fract((pc.x*1.5+pc.y*0.8)*0.6+uTilt.x*0.5+a*b*0.08);cover=0.55;strength=1.1;pert=vec3(a*0.1,b*0.1,0.0);}
 else if(uFin==3){vec4 v=vor(pc*vec2(26.0,26.0)+vec2(2.1),4.0);vec2 h=hash2(v.zw)-0.5;pert=vec3(h*0.3,0.0);hue=fract(hash1(v.zw)*0.6+uTilt.x*0.3+dot(N,V)*0.4+pc.x*0.3);cover=0.6;strength=1.0;sat=0.7;float edge=smoothstep(0.0,0.03,v.y-v.x);cover+=(1.0-edge)*0.5;}
 else if(uFin==4){cover=max(max(M.a,M.r),M.b);metal=true;strength=1.3;}
 else if(uFin==5||uFin==6){float band=(pc.x*0.7-pc.y*0.7)*5.0+uTilt.x*1.8;float a=sin((pc.x+pc.y)*180.0+uTilt.x*5.0),b=sin((pc.x-pc.y)*180.0-uTilt.y*5.0);hue=fract(band*0.2+dot(N,V)*0.6+a*b*0.05);cover=(uFin==6)?0.55:0.7;strength=1.2;sat=(uFin==6)?0.6:0.95;pert=vec3(sin(band*50.0)*0.06+a*0.03,b*0.03,0.0);}
 if(uFin==7){ // sealed pack: foil-lined plastic wrapper with crimped seals, creases and a curved body
  float crimp=max(step(1.0-uv.y,0.06),step(uv.y,0.05)); // top 6% and bottom 5% (uv.y runs up)
  float ridge=sin(uv.y*uRes.y*0.9)*crimp;
  float bow=(uv.x-0.5)*1.1; // the wrapper bulges: edges turn away
  float crease=(fbm(vec2(uv.x*9.0,uv.y*2.2)+vec2(3.1))-0.5)*0.9+(fbm(vec2(uv.x*28.0,uv.y*6.0))-0.5)*0.35;
  pert=vec3(bow*0.55+crease*0.35,ridge*0.6+(fbm(uv*vec2(4.0,12.0))-0.5)*0.25,0.0);
  float band=(pc.x*0.8-pc.y*0.45)*6.0+uTilt.x*1.7+uTilt.y*0.5;
  hue=fract(band*0.22+crease*0.5+uTime*0.01); cover=0.42+crimp*0.35; strength=1.15; sat=0.8;
 }
 vec3 Nf=normalize(N+pert);
 vec3 R=reflect(-V,Nf); vec3 refl=env(R);
 float cNV=max(dot(Nf,V),0.0); float F=0.04+0.96*pow(1.0-cNV,5.0);
 vec3 col=print;
 vec3 foil;
 if(metal){vec3 gold=vec3(1.0,0.78,0.36);foil=refl*gold*(gold+(1.0-gold)*pow(1.0-cNV,5.0))*0.9+gold*0.15;}
 else{foil=hsv(hue,sat,1.0)*(0.25+lum(refl)*0.9)*strength;}
 if(uFin==6){vec3 gold=vec3(1.0,0.82,0.45);foil=mix(foil,refl*gold*0.9+gold*0.2,0.5);}
 float lightMask=smoothstep(0.05,1.0,lum(refl));
 col=mix(col,col*0.7+foil*mix(0.5,1.0,lightMask),cover*(metal?1.0:(0.45+0.55*lightMask)));
 if(metal)col=mix(col,col*0.35+foil*0.95,cover*0.85);
 float satin=M.a*0.5+M.r*0.6+M.b*0.8;
 col+=refl*F*satin*0.8+vec3(1.0)*smoothstep(0.02,0.3,M.g)*(1.0-smoothstep(0.6,0.98,M.g))*0.35*lum(refl);
 float gl=exp(-pow(((uv.x*1.0+uv.y*0.6)-(0.8+uTilt.x*0.9-uTilt.y*0.3))*4.0,2.0));
 col+=vec3(1.0)*gl*0.18+refl*F*0.35;
 if(uFin>0&&!metal){float sp=pow(max(dot(R,normalize(vec3(0.4,0.8,0.4))),0.0),400.0)+pow(max(dot(R,normalize(vec3(-0.8,0.1,0.55))),0.0),400.0);col+=vec3(1.0)*sp*cover*3.0;}
 col+=grain;
 if(uFin==7){
  // clear plastic over the print: hard white streaks along the creases, brighter crimps
  float sp=pow(max(dot(R,normalize(vec3(-0.45,0.65,0.6))),0.0),60.0)*1.6+pow(max(dot(R,normalize(vec3(0.75,0.25,0.6))),0.0),90.0)*1.2;
  col+=vec3(1.0)*sp*0.55+refl*F*0.6;
  float crimp=step(1.0-uv.y,0.06)+step(uv.y,0.05);
  col=mix(col,refl*vec3(0.92,0.94,1.0)*0.9+hsv(hue,0.5,1.0)*0.25,crimp*0.55);
  col*=1.0-0.35*smoothstep(0.32,0.5,abs(uv.x-0.5)); // the curved sides fall into shadow
 }
 float rim=smoothstep(0.47,0.5,max(abs(uv.x-0.5),abs(uv.y-0.5)));col*=1.0-rim*0.35;
 col=aces(col*1.1); col=pow(col,vec3(1.0/2.2));
 O=vec4(col,1.0);
}`;

/**
 * Expansion finishes and card types (0186). One program: modes 8 Nebula,
 * 9 Molten, 10 Stained Glass, 11 Black 1/1 on a Set Card print; modes 20–25
 * draw a card type (City Lights, Boom, Milestone, Rookie, Duo, Holiday) with
 * uOver laying a finish on top (1 holo, 2 refractor, 3 cracked ice, 4 gold, 5 black).
 */
const XFOIL = `#version 300 es
precision highp float;
out vec4 O;
uniform vec2 uRes; uniform vec2 uTilt; uniform float uTime; uniform int uMode; uniform float uSweep;
uniform vec3 uTeam, uTeam2; uniform float uIntro;
uniform sampler2D uPrint; uniform sampler2D uMasks;
uniform vec3 uBulb[48]; uniform int uBulbs; uniform int uOver;
vec2 hash2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float hash1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<5;k++){v+=a*vnoise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float strip(vec3 d,vec3 c,vec3 up,float w,float h){float k=dot(d,c);if(k<0.)return 0.;vec3 t=d-c*k;vec3 r=normalize(cross(up,c));float u=dot(t,r),v=dot(t,up);return smoothstep(w,w*0.55,abs(u))*smoothstep(h,h*0.55,abs(v));}
float spot(vec3 d,vec3 c,float w){return smoothstep(1.0-w,1.0-w*0.3,dot(d,c));}
vec3 env(vec3 d){
 float sky=smoothstep(-0.6,1.0,d.y);
 vec3 col=mix(vec3(0.02,0.02,0.03),vec3(0.22,0.24,0.30),sky*sky);
 col+=vec3(0.16,0.13,0.11)*exp(-abs(d.y+0.1)*5.0);
 col+=strip(d,normalize(vec3(-0.45,0.65,0.6)),normalize(vec3(0.6,0.5,0.0)),0.10,0.45)*vec3(1.0,0.97,0.92)*7.0;
 col+=strip(d,normalize(vec3(0.75,0.25,0.6)),vec3(0.,1.,0.),0.06,0.6)*vec3(0.82,0.9,1.0)*4.0;
 col+=strip(d,normalize(vec3(0.05,-0.7,0.7)),vec3(1.,0.,0.),0.45,0.05)*vec3(1.0,0.95,0.9)*2.4;
 col+=strip(d,normalize(vec3(-0.1,0.95,0.3)),vec3(1.,0.,0.),0.5,0.035)*vec3(1.0)*3.0;
 col+=spot(d,normalize(vec3(0.4,0.8,0.4)),0.02)*vec3(1.0)*9.0;
 col+=spot(d,normalize(vec3(-0.8,0.1,0.55)),0.015)*vec3(1.0,0.9,0.8)*8.0;
 col+=spot(d,normalize(vec3(0.3,-0.3,0.9)),0.01)*vec3(0.9,0.95,1.0)*7.0;
 col+=spot(d,normalize(vec3(-0.3,0.4,0.85)),0.012)*vec3(1.0)*6.0;
 col+=spot(d,normalize(vec3(0.6,-0.6,0.5)),0.012)*vec3(1.0,0.95,0.85)*5.0;
 if(uSweep>-1.0){vec3 sd=normalize(vec3(-1.2+uSweep*2.4,0.5,0.7));col+=spot(d,sd,0.05)*vec3(1.0,0.98,0.95)*7.0;}
 return col;}
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
vec3 hsv(float h,float s,float v){vec3 k=abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.;return v*mix(vec3(1.),clamp(k,0.,1.),s);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.);}
vec4 vor(vec2 p,float seed){vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=hash2(i+g+seed);vec2 r=g+o-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=i+g;}else if(d<d2)d2=d;}return vec4(sqrt(d1),sqrt(d2),id);}
// true edge distance voronoi (for lead lines and lava cracks)
vec3 vorEdge(vec2 x,float seed){vec2 n=floor(x),f=fract(x);vec2 mg,mr;float md=8.0;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=hash2(n+g+seed);vec2 r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
 md=8.0;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j);vec2 o=hash2(n+g+seed);vec2 r=g+o-f;if(dot(mr-r,mr-r)>0.00001)md=min(md,dot(0.5*(mr+r),normalize(r-mr)));}
 return vec3(md,n+mg);}
vec3 blackbody(float t){t=clamp(t,0.,1.);return mix(mix(vec3(0.05,0.0,0.0),vec3(0.85,0.12,0.02),smoothstep(0.0,0.35,t)),mix(vec3(1.0,0.45,0.05),vec3(1.0,0.95,0.7),smoothstep(0.65,1.0,t)),smoothstep(0.3,0.7,t));}
vec3 goldMetal(vec3 refl,float cNV){vec3 gold=vec3(1.0,0.76,0.33);return refl*gold*(gold+(1.0-gold)*pow(1.0-cNV,5.0))*0.95+gold*0.12;}
vec3 silverMetal(vec3 refl,float cNV){vec3 s=vec3(0.95,0.96,0.98);return refl*s*(0.6+0.4*pow(1.0-cNV,5.0))+s*0.05;}
float sdRB(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;}
vec3 fireOf(vec3 dr,float h,float t){float f=pow(max(dot(dr,normalize(vec3(0.4,0.8,0.4))),0.0),24.0)+pow(max(dot(dr,normalize(vec3(-0.6,0.2,0.7))),0.0),24.0)+pow(max(dot(dr,normalize(vec3(0.3,-0.3,0.9))),0.0),30.0)+pow(max(dot(dr,normalize(vec3(-0.2,-0.5,0.8))),0.0),30.0);
 vec3 sp=hsv(fract(h+dot(dr.xy,vec2(1.3,0.7))*1.6+t*0.04),0.9,1.0);return sp*f*2.4+vec3(1.0)*pow(f,2.0)*1.2;}
float stars(vec2 p,float dens,float t){vec2 i=floor(p),f=fract(p);float h=hash1(i);if(h>dens)return 0.0;vec2 c=hash2(i)*0.8+0.1;float d=length(f-c);float tw=0.55+0.45*sin(t*(1.5+h*4.0)+h*40.0);return smoothstep(0.08,0.0,d)*tw*(0.4+0.6*hash1(i+3.1));}

void main(){
 vec2 uv=gl_FragCoord.xy/uRes; vec2 tc=vec2(uv.x,1.0-uv.y); float asp=uRes.y/uRes.x;
 vec2 pc=(uv-0.5)*vec2(1.0,asp);
 vec3 V=normalize(vec3(uTilt.x*0.45,uTilt.y*0.45,1.0));
 vec2 e=vec2(1.5/uRes.x,1.5/uRes.y);
 vec4 M=texture(uMasks,tc);
 float gx=texture(uMasks,tc+vec2(e.x,0.)).g-texture(uMasks,tc-vec2(e.x,0.)).g, gy=texture(uMasks,tc+vec2(0.,e.y)).g-texture(uMasks,tc-vec2(0.,e.y)).g;
 vec3 N=normalize(vec3(-gx*10.0,gy*10.0,1.0));
 vec2 ptc=tc; // where the print is sampled (heat shimmer bends it)
 float t=uTime;
 // art window (between the top plate and the bottom plate) on set-card layouts
 float art=smoothstep(0.105,0.125,tc.y)*(1.0-smoothstep(0.72,0.79,tc.y));
 float plaque=step(0.128,tc.y)*step(tc.y,0.183)*step(abs(uv.x-0.5),0.44); art*=1.0-plaque*0.92;
 vec3 col; vec3 pert=vec3(0.0);
 float glossAmt=0.12;

 if(uMode==9){ // Molten: shimmer the print over the hot cracks
  vec3 ve=vorEdge(pc*5.2+vec2(3.3,1.1),7.0); float crack=1.0-smoothstep(0.0,0.06+fbm(pc*9.0)*0.05,ve.x);
  float heat=crack*art;
  ptc+=vec2(sin(t*3.1+tc.y*90.0),cos(t*2.7+tc.x*70.0))*0.0025*heat;
 }
 vec3 print=pow(texture(uPrint,ptc).rgb,vec3(2.2))*1.25;
 vec3 Nf=N; vec3 R=reflect(-V,Nf); vec3 refl=env(R); float cNV=max(dot(Nf,V),0.0); float F=0.04+0.96*pow(1.0-cNV,5.0);
 col=print;

 if(uMode==8){ // ---------------- NEBULA ----------------
  vec2 par1=uTilt*0.03, par2=uTilt*0.08, par3=uTilt*0.16;
  vec3 space=vec3(0.004,0.005,0.016)+print*0.05;
  // the galaxy's band, far away
  vec2 bp=pc+par1; float band=exp(-pow((bp.y*0.7+bp.x*0.6-0.02)*3.0,2.0));
  space+=vec3(0.5,0.48,0.65)*band*pow(fbm(bp*7.0)*fbm(bp*15.0+2.0),2.0)*0.35;
  space+=vec3(0.06,0.12,0.42)*smoothstep(0.6,0.95,fbm((pc+par1)*1.3+vec2(9.0,t*0.003)))*0.5;
  // emission nebula: warped twice, coloured by density (red edges, magenta body, teal and white-hot cores)
  vec2 np=(pc+par2)*1.7+vec2(t*0.006,-t*0.004);
  vec2 wq=vec2(fbm(np+vec2(0.0,t*0.01)),fbm(np+vec2(5.2,1.3)));
  vec2 wr=vec2(fbm(np+wq*2.2+vec2(1.7,9.2)),fbm(np+wq*2.2+vec2(8.3,2.8)));
  float dens=fbm(np+wr*2.0);
  float d1=smoothstep(0.36,0.8,dens);
  vec3 ncol=mix(vec3(0.5,0.0,0.12),vec3(0.95,0.12,0.5),smoothstep(0.42,0.58,dens));
  ncol=mix(ncol,vec3(0.15,0.65,1.0),smoothstep(0.52,0.72,dens)*smoothstep(0.4,0.7,wr.x));
  ncol=mix(ncol,vec3(1.0,0.9,0.85),smoothstep(0.78,0.92,dens));
  float vio=smoothstep(0.45,0.85,fbm((pc+par2)*2.4+wq*1.3+vec2(3.0,1.0)));
  space+=vec3(0.22,0.12,0.75)*vio*vio*0.9+vec3(0.1,0.5,0.9)*pow(vio,4.0)*0.6;
  float lanes=smoothstep(0.52,0.62,fbm((pc+par2)*4.5+wq*1.6+3.0));
  space+=ncol*d1*d1*1.6*(1.0-lanes*0.92);
  // stars: three depths, a cluster, and a few big ones with spikes
  float st=0.0; for(int k=0;k<3;k++){float fk=float(k);st+=stars((pc+uTilt*(0.02+fk*0.06))*(160.0+fk*110.0),0.12,t+fk*7.0)*(1.3-fk*0.3);}
  st+=stars((pc+par2)*420.0,0.3,t)*0.6*exp(-dot(pc-vec2(0.22,-0.18),pc-vec2(0.22,-0.18))*40.0);
  vec3 stc=vec3(0.0);
  for(int k=0;k<6;k++){vec2 c=hash2(vec2(float(k),9.0))*vec2(0.8,0.85)-vec2(0.4,0.3)+uTilt*0.05;vec2 d=pc-c;float tw=0.6+0.4*sin(t*1.3+float(k)*2.0);float sp=exp(-length(d)*110.0)*1.4+exp(-abs(d.x)*700.0-abs(d.y)*45.0)*0.6+exp(-abs(d.y)*700.0-abs(d.x)*45.0)*0.6;stc+=hsv(0.55+0.12*float(k),0.35,1.0)*sp*tw;}
  space+=vec3(0.9,0.92,1.0)*st*2.0+stc*1.3;
  // a ringed planet with its own depth
  vec2 pp=pc-vec2(-0.25,0.31)-par3; float pr=0.075;
  vec2 rq=vec2(pp.x*0.94+pp.y*0.34,(-pp.x*0.34+pp.y*0.94)/0.26); float rd=length(rq)/pr;
  float ring=smoothstep(1.35,1.4,rd)*(1.0-smoothstep(2.05,2.15,rd))*(0.55+0.45*sin(rd*38.0))*(0.6+0.4*sin(rd*9.0));
  float pd=length(pp)/pr;
  vec3 ringCol=vec3(0.85,0.75,0.65)*ring*0.65;
  if(rq.y>0.0) space=mix(space,space+ringCol,1.0); // back half of the ring
  if(pd<1.0){vec3 n=vec3(pp/pr,sqrt(1.0-pd*pd));vec3 L=normalize(vec3(0.7,0.35,0.55));float dif=max(dot(n,L),0.0);float bands=fbm(vec2(n.y*7.0+fbm(n.xy*3.0)*1.5,n.x*1.5+t*0.01));vec3 surf=mix(vec3(0.35,0.22,0.45),vec3(0.95,0.75,0.55),bands);vec3 pl=surf*(0.04+dif*1.1)+vec3(0.4,0.6,1.0)*pow(1.0-n.z,3.0)*0.7*dif;space=pl;}
  space+=vec3(0.35,0.55,1.0)*exp(-max(pd-1.0,0.0)*18.0)*step(1.0,pd)*0.35; // atmosphere
  if(rq.y<=0.0) space+=ringCol*(pd<1.0?1.2:1.0);
  // shooting star every few seconds
  { float P=6.5; float idx=floor(t/P); float lt=t-idx*P; if(lt<0.85){ vec2 h=hash2(vec2(idx,4.0)); vec2 s0=vec2(h.x*0.7-0.1,0.28+h.y*0.2); vec2 dir=normalize(vec2(-1.0,-0.42-h.y*0.3)); float k=lt/0.85; vec2 head=s0+dir*k*0.75; float tail=0.22*smoothstep(0.0,0.25,k); vec2 a=head-dir*tail; vec2 ba=head-a; float hh=clamp(dot(pc-a,ba)/dot(ba,ba),0.0,1.0); float dist=length(pc-a-ba*hh); float fade=smoothstep(0.0,0.1,k)*smoothstep(1.0,0.75,k); space+=vec3(0.85,0.92,1.0)*smoothstep(0.0035,0.0,dist)*hh*hh*fade*2.6+vec3(0.6,0.75,1.0)*exp(-length(pc-head)*120.0)*fade*1.8; } }
  // a very rare visitor
  { float P=27.0; float idx=floor(t/P); float lt=t-idx*P-11.0; if(lt>0.0&&lt<4.5){ float k=lt/4.5; float dirx=hash1(vec2(idx,2.0))<0.5?1.0:-1.0; vec2 c=vec2(dirx*(-0.55+k*1.1),0.36+0.02*sin(lt*5.0)+hash1(vec2(idx,6.0))*0.06)+par3*0.6; vec2 q=(pc-c)/0.024; q=vec2(q.x*cos(0.12*dirx*sin(lt*3.0))-q.y*sin(0.12*dirx*sin(lt*3.0)),q.x*sin(0.12*dirx*sin(lt*3.0))+q.y*cos(0.12*dirx*sin(lt*3.0)));
    float body=step(length(q*vec2(1.0,3.2)),1.0); float dome=step(length((q-vec2(0.0,0.28))*vec2(2.1,2.1)),1.0)*step(0.28,q.y);
    vec3 hull=vec3(0.55,0.58,0.65)*(0.35+0.65*smoothstep(-0.3,0.3,q.y))+env(reflect(-V,normalize(vec3(q.x*0.4,q.y*1.5,1.0))))*0.2;
    space=mix(space,hull,body); space=mix(space,vec3(0.45,0.95,0.85)*0.8+vec3(0.6)*smoothstep(0.5,0.9,q.y),dome);
    for(int i=0;i<5;i++){float fi=float(i);vec2 lp=vec2(-0.72+fi*0.36,-0.04);float on=step(0.5,fract(t*3.0-fi*0.2));space+=hsv(fi*0.18,0.7,1.0)*exp(-length(q-lp)*14.0)*on*1.6;}
    space+=vec3(0.4,1.0,0.7)*exp(-length((q-vec2(0.0,-0.6))*vec2(1.2,0.6))*2.2)*0.18; } }
  vec4 fl=vor(pc*90.0,3.0); vec2 fh=hash2(fl.zw)-0.5; vec3 fn=normalize(vec3(fh*0.9,1.0)); float flake=pow(max(dot(reflect(-V,fn),normalize(vec3(0.4,0.8,0.4))),0.0),60.0)+pow(max(dot(reflect(-V,fn),normalize(vec3(-0.6,0.2,0.7))),0.0),80.0);
  space+=hsv(hash1(fl.zw)+uTilt.x*0.4,0.5,1.0)*flake*smoothstep(0.2,0.0,fl.x)*0.9;
  col=mix(print,space,art*(1.0-M.r));
  vec3 film=hsv(fract(dot(Nf,V)*1.6+uTilt.x*0.5+pc.y*0.6),0.6,1.0);
  vec3 chrome=silverMetal(refl,cNV)*1.5*mix(vec3(1.0),film,0.6)+vec3(0.05,0.04,0.08)+ncol*d1*0.35;
  float rim=smoothstep(0.1,0.5,M.g)*(1.0-smoothstep(0.6,0.95,M.r));
  col=mix(col,chrome,M.r);
  col+=film*rim*0.6*lum(refl+0.3);
  col+=vec3(0.6,0.4,1.0)*smoothstep(0.0,0.8,M.g)*(1.0-M.r)*0.25;
  col=mix(col,silverMetal(refl,cNV)*vec3(0.85,0.82,1.0),M.a*0.85);
  col=mix(col,silverMetal(refl,cNV),M.b*0.7);
 }
 else if(uMode==9){ // ---------------- MOLTEN ----------------
  vec2 wp=pc*4.0+(vec2(fbm(pc*2.5),fbm(pc*2.5+5.2))-0.5)*1.4+vec2(3.3,1.1);
  vec3 ve=vorEdge(wp,7.0); float wid=0.018+fbm(pc*7.0)*0.05;
  float crack=1.0-smoothstep(0.0,wid,ve.x); float core=1.0-smoothstep(0.0,wid*0.35,ve.x);
  vec3 ve2=vorEdge(wp*3.1+vec2(1.0),3.0); float fine=(1.0-smoothstep(0.0,0.025,ve2.x))*smoothstep(0.3,0.0,ve.x)*0.8;
  float flow=fbm(pc*3.0+vec2(0.0,-t*0.18))*0.6+fbm(pc*7.0+vec2(t*0.1,-t*0.3))*0.4;
  float skin=smoothstep(0.55,0.75,fbm(vec2(ve.x*30.0,pc.y*6.0-t*0.25)+ve.yz)); // crust drifting along the crack
  float pulse=0.72+0.28*sin(t*1.5+hash1(ve.yz)*6.28);
  float temp=clamp(crack*(0.38+flow*0.62)*pulse*(1.0-skin*0.6)+core*0.3+fine*0.3*flow,0.0,1.0);
  // rock: raised basalt plates, ridged and pitted, lit cold from above and hot from the cracks below
  float rid=1.0-abs(fbm(pc*8.0+ve.yz*0.3)*2.0-1.0);
  float hgt=smoothstep(0.0,0.16,ve.x)*0.7+rid*0.22+fbm(pc*38.0)*0.12+fbm(pc*110.0)*0.05;
  vec3 rn=normalize(vec3(-dFdx(hgt)*uRes.x*0.05,-dFdy(hgt)*uRes.y*0.05,1.0));
  vec3 Lk=normalize(vec3(-0.4,0.7,0.6));
  float albedo=0.03+0.025*fbm(pc*60.0)+0.015*rid;
  float lavaLight=exp(-ve.x*9.0)*pulse;
  vec3 rock=vec3(albedo)*(vec3(0.5,0.55,0.7)*max(dot(rn,Lk),0.0)*0.5)+vec3(1.0,0.25,0.03)*albedo*lavaLight*3.2*(1.2-rn.z*0.5);
  float glassy=smoothstep(0.62,0.75,fbm(pc*45.0+4.0));
  rock+=env(reflect(-V,rn))*0.05*(0.3+glassy)+vec3(1.0,0.5,0.2)*pow(max(dot(reflect(-V,rn),normalize(vec3(0.2,-0.6,0.7))),0.0),40.0)*glassy*lavaLight*0.6;
  vec3 lava=blackbody(temp)*(2.0*temp+0.15)*crack;
  vec3 hot=rock*(1.0-crack*0.9)+lava+vec3(1.0,0.3,0.03)*fine*flow*0.7;
  // lava pool at the foot of the art
  float surf=0.703+0.004*sin(uv.x*40.0+t*1.6)+0.004*fbm(vec2(uv.x*12.0,t*0.3));
  float pool=smoothstep(surf-0.002,surf+0.002,tc.y)*(1.0-smoothstep(0.76,0.79,tc.y));
  float pt=0.45+0.4*fbm(vec2(uv.x*8.0-t*0.2,tc.y*30.0))+0.3*exp(-(tc.y-surf)*120.0);
  hot=mix(hot,blackbody(pt*0.9)*(1.0*pt+0.15)*(1.0-0.5*smoothstep(0.6,0.75,fbm(vec2(uv.x*14.0+t*0.15,tc.y*40.0)))),pool);
  hot+=vec3(1.0,0.35,0.05)*exp(-max(surf-tc.y,0.0)*40.0)*0.35*step(tc.y,surf); // glow on the rock above the pool
  // smoke: dark wisps rising, lit red from below
  float sm=fbm(vec2(pc.x*2.6,pc.y*1.8-t*0.12)+fbm(pc*3.0+t*0.05)*1.2);
  hot=mix(hot,vec3(0.02,0.012,0.01)+vec3(0.5,0.08,0.0)*0.12*smoothstep(0.2,-0.4,pc.y),smoothstep(0.52,0.8,sm)*0.55);
  col=mix(print,hot,art*(1.0-M.r));
  // the number: molten gold with a cooling crust, and it drips
  float mflow=fbm(pc*4.0+vec2(t*0.05,-t*0.22));
  float crust2=smoothstep(0.45,0.62,fbm(pc*9.0+vec2(0.0,-t*0.12)));
  vec3 mgold=mix(blackbody(0.42+mflow*0.35)*1.6,vec3(0.06,0.04,0.03)+goldMetal(refl,cNV)*0.3,crust2*0.85);
  col=mix(col,mgold,M.r);
  { float colW=1.0/64.0; float cx=floor(uv.x/colW); float h=hash1(vec2(cx,7.0));
    if(h<0.6&&art>0.5&&M.r<0.3){ float x0=(cx+0.3+0.4*hash1(vec2(cx,3.0)))*colW; float dUp=-1.0;
      for(int k=1;k<30;k++){float yy=tc.y-float(k)*0.007; if(texture(uMasks,vec2(x0,yy)).r>0.5){dUp=float(k)*0.007;break;}}
      if(dUp>0.0){ float cyc=fract(t*(0.045+h*0.05)+h*9.0); float L=0.012+0.16*smoothstep(0.0,0.85,cyc)*(0.4+h);
        float w=(0.0022+0.002*hash1(vec2(cx,5.0)))*(1.0-0.45*min(dUp/L,1.0)); float dx=abs(uv.x-x0);
        float stream=step(dUp,L)*smoothstep(w,w*0.35,dx);
        float bulb=smoothstep(w*1.9,w*1.2,length(vec2(dx,(dUp-L)*asp)));
        float fall=(cyc-0.85)/0.15; float drop=cyc>0.85?smoothstep(w*1.6,w*0.9,length(vec2(dx,(dUp-L-fall*0.22)*asp))):0.0;
        float dr=max(max(stream,bulb),drop); float tt=0.85-0.35*min(dUp/max(L,0.001),1.0);
        col=mix(col,blackbody(tt)*(1.6*tt+0.3),dr); col+=vec3(1.0,0.35,0.05)*smoothstep(w*5.0,0.0,dx)*step(dUp,L)*0.25; } } }
  col+=vec3(1.0,0.32,0.05)*smoothstep(0.05,0.9,M.g)*(1.0-M.r)*0.7*(0.8+0.2*sin(t*2.0));
  col=mix(col,vec3(0.05,0.045,0.045)+refl*0.22+vec3(1.0,0.3,0.04)*0.18,M.a*0.8);
  col=mix(col,goldMetal(refl,cNV),M.b*0.8);
  for(int k=0;k<2;k++){float fk=float(k);vec2 g=vec2(uv.x*(10.0+fk*6.0),uv.y*(7.0+fk*4.0)-t*(0.5+fk*0.35));vec2 id=floor(g);vec2 f=fract(g);float h=hash1(id+fk*13.0);if(h<0.4){vec2 c=vec2(0.5+0.35*sin(t*1.3+h*20.0),hash1(id+2.0));float life=fract(h*7.0+t*0.15);float d=length((f-c)*vec2(1.0,0.6));col+=blackbody(0.75)*smoothstep(0.05,0.0,d)*(1.0-life)*2.2*art;}}
  col*=1.0-0.35*smoothstep(0.25,0.75,length(pc*vec2(1.2,0.8))); // ominous vignette
 }
 else if(uMode==10){ // ---------------- STAINED GLASS ----------------
  // a pointed gothic window set into a stone wall
  float hw=0.37, R=0.41, sy=0.0, by=-0.335;
  vec2 p=pc;
  float dSide=hw-abs(p.x), dBot=p.y-by;
  float dTop=p.y<sy?1.0:min(R-length(p-vec2(hw-R,sy)),R-length(p-vec2(R-hw,sy)));
  float dEdge=min(min(dSide,dBot),dTop);
  float inWin=smoothstep(0.0,0.003,dEdge-0.026);
  float stoneFrame=smoothstep(-0.003,0.0,dEdge)*(1.0-inWin);
  // tracery: a mullion up the middle and a rose at the top
  float rose=length(p-vec2(0.0,0.335)); float roseRing=smoothstep(0.011,0.006,abs(rose-0.058));
  float foil=0.0; for(int i=0;i<4;i++){float a=float(i)*1.5708+0.785;foil=max(foil,smoothstep(0.008,0.004,abs(length(p-vec2(0.0,0.335)-vec2(cos(a),sin(a))*0.03)-0.026)));}
  float mull=smoothstep(0.009,0.005,abs(p.x))*step(p.y,0.277)*step(by,p.y);
  float tracery=max(max(roseRing,foil),mull)*inWin*(1.0-M.r);
  // panes
  vec2 gp=p*4.4+(vec2(fbm(p*1.8),fbm(p*1.8+3.0))-0.5)*0.8+vec2(1.3,0.4);
  vec3 ve=vorEdge(gp,11.0); vec2 id=ve.yz; float h=hash1(id);
  float lw=0.04+0.012*fbm(p*20.0);
  float lead=1.0-smoothstep(lw,lw+0.012,ve.x);
  vec3 pal[6]; pal[0]=uTeam; pal[1]=vec3(0.98,0.62,0.08); pal[2]=vec3(0.05,0.16,0.72); pal[3]=vec3(0.75,0.04,0.1); pal[4]=vec3(0.05,0.5,0.2); pal[5]=vec3(0.42,0.08,0.62);
  vec3 tint=pal[int(floor(h*5.999))];
  vec3 tint2=pal[int(floor(fract(h*7.0)*5.999))]; float streak=smoothstep(0.45,0.85,fbm(vec2(dot(p,vec2(0.8,0.6))*30.0,dot(p,vec2(-0.6,0.8))*3.0)+id));
  tint=mix(tint,tint2,streak*0.35)*(0.75+0.5*fbm(p*9.0+id));
  // hammered cathedral glass: rippled surface that bends what's behind it
  float rip=fbm(p*22.0+id*3.0)*0.8+fbm(p*48.0+id)*0.2;
  vec3 gn=normalize(vec3(-dFdx(rip)*uRes.x*0.012,-dFdy(rip)*uRes.y*0.012,1.0));
  vec2 bt=tc+gn.xy*vec2(0.025,-0.025); vec3 behind=vec3(0.0); for(int i=0;i<6;i++){float a=float(i)*1.047;behind+=texture(uPrint,bt+vec2(cos(a),sin(a))*0.012).rgb;} behind=pow(behind/6.0,vec3(2.2));
  float thick=0.8+0.6*fbm(p*6.0+id*1.7);
  vec2 sun=vec2(-uTilt.x*0.5,0.1+uTilt.y*0.45); float dd=dot(p-sun,p-sun);
  float sunI=1.15*exp(-dd*5.0)+0.25*exp(-dd*0.8);
  vec3 light=behind*1.8+vec3(1.0,0.92,0.78)*sunI;
  vec3 absorb=pow(max(tint,vec3(0.02)),vec3(0.6+thick*1.3));
  vec3 through=absorb*light*(1.05+0.15*(rip-0.5));
  
  through*=0.65+0.35*smoothstep(lw,lw+0.06,ve.x); // grime toward the lead
  float gris=smoothstep(0.012,0.0,abs(fract((dot(p,vec2(0.7,0.7))+h)*18.0)-0.5)-0.47)*step(0.7,h); through*=1.0-gris*0.5; // painted lines on some panes
  float F2=0.04+0.96*pow(1.0-max(dot(gn,V),0.0),5.0);
  vec2 ph=hash2(id+1.7)-0.5; vec3 pn=normalize(vec3(ph*0.3,1.0)+vec3((rip-0.5)*0.15,0.0,0.0)); vec3 front=env(reflect(-V,pn));
  through+=front*(0.025+F2*0.2);
  // lead came: soldered, bevelled, dull metal
  float prof=smoothstep(lw+0.014,0.0,ve.x);
  float ridge=1.0-smoothstep(0.0,lw*0.7,abs(ve.x-lw*0.45));
  vec3 leadCol=vec3(0.03,0.03,0.035)+vec3(0.5,0.52,0.55)*ridge*(0.05+0.1*min(1.0,lum(env(reflect(-V,normalize(vec3(ph*0.6,1.0)))))));
  vec3 win=mix(through,leadCol,lead);
  win=mix(win,vec3(0.16,0.15,0.14)*(0.6+0.8*fbm(p*40.0))+vec3(0.9,0.8,0.6)*sunI*0.08,tracery);
  // the stone around it: ashlar blocks, lit by the window's coloured spill
  vec2 bq=vec2(p.x*9.0+step(1.0,mod(floor(p.y*13.0),2.0))*0.5,p.y*13.0); vec2 bf=fract(bq);
  float joint=smoothstep(0.0,0.04,bf.x)*smoothstep(1.0,0.96,bf.x)*smoothstep(0.0,0.06,bf.y)*smoothstep(1.0,0.94,bf.y);
  vec3 stone=vec3(0.028,0.026,0.025)*(0.5+0.8*fbm(p*30.0+floor(bq)))*(0.35+0.65*joint);
  float spill=exp(-max(-dEdge,0.0)*9.0);
  stone+=vec3(1.0,0.75,0.45)*0.035*spill+pal[int(floor(hash1(floor(p*6.0))*5.999))]*0.03*spill;
  vec3 frameCol=vec3(0.07,0.065,0.06)*(0.5+0.7*fbm(p*50.0))+vec3(1.0,0.85,0.6)*0.05*sunI;
  vec3 scene=mix(stone,frameCol,stoneFrame); scene=mix(scene,win,inWin);
  col=mix(print,scene,art*(1.0-M.r));
  // the number: a thick amber jewel with a lead outline
  float outline=smoothstep(0.06,0.4,M.g)*(1.0-smoothstep(0.35,0.7,M.r));
  vec3 jb=pow(texture(uPrint,tc+Nf.xy*vec2(0.04,-0.04)).rgb,vec3(2.2));
  float jv=0.55+0.7*fbm(pc*7.0+Nf.xy*2.0);
  vec3 amber=pow(vec3(0.95,0.5,0.06),vec3(0.8+jv))*(jb*1.3+vec3(1.0,0.9,0.7)*sunI*1.2+0.06)*(0.6+0.5*smoothstep(0.5,1.0,M.r))+env(reflect(-V,Nf))*(0.05+F*0.5);
  col=mix(col,amber,M.r);
  col=mix(col,leadCol,outline*0.95*art);
  col=mix(col,leadCol*1.4+goldMetal(refl,cNV)*0.35,M.a*0.7);
  col=mix(col,goldMetal(refl,cNV),M.b*0.8);
  float ang=atan(p.y-sun.y,p.x-sun.x); float ray=pow(max(sin(ang*9.0+t*0.15),0.0),10.0)*exp(-length(p-sun)*2.2);
  col+=vec3(1.0,0.88,0.65)*ray*0.14*art*inWin;
 }
 else if(uMode==11){ // ---------------- BLACK 1/1 ----------------
  float brushed=fbm(vec2(pc.x*3.0,pc.y*300.0))*0.5+fbm(vec2(pc.x*1.0,pc.y*900.0))*0.5;
  vec3 bn=normalize(vec3(0.0,(brushed-0.5)*0.15,1.0)); vec3 br=reflect(-V,bn);
  vec3 blackChrome=vec3(lum(print))*0.035+env(br)*0.11*vec3(0.95,0.97,1.0)+pow(1.0-max(dot(bn,V),0.0),5.0)*0.3;
  col=mix(print*0.35,blackChrome,0.88*art+0.12);
  vec4 lf=vor(pc*38.0,9.0); float tone=0.85+0.3*hash1(lf.zw); vec2 lh=hash2(lf.zw)-0.5; vec3 ln=normalize(vec3(lh*0.25,1.0)); vec3 lr=reflect(-V,normalize(Nf+ln-vec3(0.,0.,1.)));
  vec3 leaf=goldMetal(env(lr),max(dot(ln,V),0.0))*tone*(1.0-0.5*smoothstep(0.02,0.0,lf.y-lf.x));
  vec2 kp=pc*2.4+(vec2(fbm(pc*3.0),fbm(pc*3.0+4.0))-0.5)*1.1;
  vec3 kv=vorEdge(kp,21.0); float vein=(1.0-smoothstep(0.004,0.012,kv.x))*smoothstep(0.42,0.55,fbm(pc*2.2+1.0));
  float veinGlow=0.75+0.25*sin(t*1.2-length(pc)*8.0);
  col=mix(col,leaf*1.3*veinGlow,vein*art*(1.0-M.r));
  // pixel space for the diamond work
  vec2 P=vec2(uv.x*1000.0,(1.0-uv.y)*1400.0); vec2 Pc=P-vec2(500.0,700.0);
  float sd=sdRB(Pc,vec2(486.0,686.0),34.0);
  float pave=smoothstep(-31.0,-29.0,sd)*(1.0-smoothstep(-5.0,-3.0,sd));
  float chromeLine=(1.0-smoothstep(1.2,2.6,abs(sd+31.5)))+(1.0-smoothstep(1.2,2.6,abs(sd+2.5)));
  float outer=smoothstep(-1.0,0.5,sd);
  vec4 dv=vor(P/8.5,13.0); vec2 dh=hash2(dv.zw); vec3 dn=normalize(vec3((dh-0.5)*1.4,1.0)); vec3 dr=reflect(-V,dn);
  float gap=smoothstep(0.0,0.08,dv.y-dv.x);
  vec3 diamond=(env(dr)*0.35*vec3(0.95,0.97,1.0)+fireOf(dr,dh.x,t))*(0.15+0.85*gap);
  if(uSweep>-1.0){diamond*=1.0+2.5*exp(-pow(uv.x+uv.y*0.5-(uSweep*2.0-0.3),2.0)*30.0);}
  vec3 chrome=silverMetal(refl,cNV)*1.3;
  col=mix(col,diamond,pave);
  col=mix(col,chrome,clamp(chromeLine,0.0,1.0));
  col=mix(col,blackChrome*1.5+silverMetal(refl,cNV)*0.25,outer);
  // corner stones: big brilliant cuts
  for(int i=0;i<4;i++){vec2 cc=vec2(i==0||i==2?62.0:938.0,i<2?62.0:1338.0);vec2 d=P-cc;float r=length(d);if(r<24.0){float a=atan(d.y,d.x);float seg=floor((a+3.1416)/0.3927);vec2 fd=vec2(cos(seg*0.3927),sin(seg*0.3927))*(r/24.0);vec3 cn=normalize(vec3(fd*0.9*vec2(1.0,-1.0),1.0-r/40.0));vec3 cr=reflect(-V,cn);vec3 cd=env(cr)*0.4+fireOf(cr,seg*0.13+float(i)*0.3,t)*1.4;float girdle=smoothstep(24.0,21.0,r);col=mix(col,mix(chrome,cd,girdle),smoothstep(24.5,23.0,r));}}
  // the number: obsidian, a diamond-pavé edge, a gold inner line
  float edge=smoothstep(0.03,0.22,M.g)*(1.0-smoothstep(0.35,0.75,M.r));
  float inner=smoothstep(0.6,0.75,M.r)*(1.0-smoothstep(0.82,0.95,M.r));
  vec4 nv=vor(P/6.0,17.0); vec2 nh=hash2(nv.zw); vec3 nn=normalize(vec3((nh-0.5)*1.4,1.0)); vec3 nr=reflect(-V,nn);
  vec3 npave=(env(nr)*0.35+fireOf(nr,nh.x,t))*(0.2+0.8*smoothstep(0.0,0.1,nv.y-nv.x));
  vec3 obs=env(reflect(-V,Nf))*0.42*vec3(0.9,0.92,1.0)+pow(1.0-cNV,4.0)*0.5;
  col=mix(col,obs,M.r);
  col=mix(col,npave,edge);
  col=mix(col,leaf*1.3,inner*0.9);
  float nameZone=1.0-smoothstep(-34.0,-30.0,sd);
  col=mix(col,leaf*1.25,max(M.a*nameZone*(1.0-pave),M.b));
  for(int k=0;k<2;k++){float fk=float(k);vec2 g=uv*vec2(14.0+fk*8.0,20.0+fk*10.0)+vec2(t*0.04*(fk+1.0),t*0.06);vec2 id=floor(g);vec2 f=fract(g);float h=hash1(id+fk);if(h<0.22){vec2 c=hash2(id);float d=length(f-c);float tw=pow(0.5+0.5*sin(t*2.0+h*60.0+uTilt.x*8.0),6.0);col+=vec3(1.0,0.82,0.45)*smoothstep(0.07,0.0,d)*tw*1.4;}}
 }
 else if(uMode==20){ // ---------------- CITY LIGHTS ----------------
  float yH=1.0-0.686; // horizon in uv (y up)
  // rain streaks
  float rain=0.0; for(int k=0;k<2;k++){float fk=float(k);vec2 g=vec2(uv.x*(90.0+fk*50.0)+uv.y*8.0,uv.y*(6.0+fk*2.0)+t*(3.0+fk));vec2 id=floor(g);vec2 f=fract(g);float h=hash1(id+fk*5.0);rain+=step(0.9,h)*smoothstep(0.05,0.0,abs(f.x-0.5))*smoothstep(0.0,0.3,f.y)*smoothstep(1.0,0.6,f.y);}
  // neon tube
  vec3 neon=normalize(uTeam+0.25)*1.15;
  float flick=1.0; float ft=floor(t*12.0); if(hash1(vec2(ft,3.0))>0.93) flick=0.35; if(mod(t,9.0)<0.18) flick=0.15*step(0.5,fract(t*30.0));
  float tube=M.r; float halo=M.g;
  // windows twinkle (some switch off/on)
  vec2 wid=floor(tc*vec2(250.0,350.0)); float on=step(0.25,fract(hash1(wid)+t*0.02*hash1(wid+1.0)));
  col=print*(1.0-M.b*0.3)+M.b*vec3(1.0,0.82,0.55)*on*0.9;
  col+=neon*halo*2.2*flick+mix(neon,vec3(1.0),0.7)*tube*2.8*flick;
  // wet street reflection of the sign
  if(uv.y<yH){float my=yH+(yH-uv.y)*0.9; vec2 rtc=vec2(uv.x+sin(uv.y*160.0+t*3.0)*0.004*(yH-uv.y)*6.0,1.0-my);vec4 rm=texture(uMasks,rtc);float fade=smoothstep(0.0,yH,uv.y)*0.8;col+=(neon*rm.g*1.6+neon*rm.r*1.4)*flick*fade*smoothstep(0.15,0.25,uv.y);}
  col+=vec3(0.75,0.8,1.0)*rain*0.09;
  col=mix(col,silverMetal(refl,cNV)*vec3(1.0,0.85,0.95),M.a*0.6);
  glossAmt=0.15;
 }
 else if(uMode==21){ // ---------------- BOOM ----------------
  vec2 c=vec2(0.0,0.5*asp-0.4*asp); vec2 q=pc-vec2(0.0,asp*(0.5-0.4)); float rr=length(q); float ang=atan(q.y,q.x);
  // holo halftone over the rays
  vec2 hg=pc*vec2(60.0); vec2 hc=fract(hg)-0.5; float dot0=smoothstep(0.32,0.28,length(hc));
  float hue=fract(ang*0.16+rr*0.8+uTilt.x*0.8+uTilt.y*0.4);
  vec3 holo=hsv(hue,0.85,1.0);
  float rays=0.5+0.5*sin(ang*24.0);
  col=print;
  float notStar=1.0-M.b;
  col=mix(col,col*0.75+holo*(0.25+lum(refl)*0.6)*0.6,notStar*(0.12+0.2*rays)*(0.4+0.6*dot0));
  // shock rings
  float ring=fract(t*0.45); float rd=abs(rr-ring*1.2); col+=vec3(1.0,0.95,0.7)*smoothstep(0.03,0.0,rd)*(1.0-ring)*1.6*notStar;
  // starburst in gold foil, the stat in chrome holo
  col=mix(col,goldMetal(refl,cNV)*1.1,M.b*(1.0-M.r)*0.75);
  vec3 film=hsv(fract(dot(Nf,V)*2.0+uTilt.x*0.6+pc.y),0.6,1.0);
  col=mix(col,col*0.5+silverMetal(refl,cNV)*film*0.9,M.r*0.65);
  col=mix(col,col+holo*0.3*lum(refl),M.a);
  glossAmt=0.2;
 }
 else if(uMode==22){ // ---------------- MILESTONE ----------------
  // polished marble: deep reflection
  col=print+env(reflect(-V,normalize(vec3(0.0,0.0,1.0)+vec3((fbm(pc*8.0)-0.5)*0.03))))*0.07;
  // brushed platinum number: anisotropic streak
  float aniso=fbm(vec2(pc.x*400.0,pc.y*4.0));
  vec3 an=normalize(Nf+vec3((aniso-0.5)*0.25,0.0,0.0)); vec3 ar=reflect(-V,an);
  vec3 plat=silverMetal(env(ar),cNV)*vec3(0.95,0.97,1.0);
  float streak=exp(-pow((pc.x-(-uTilt.x*0.5))*6.0,2.0));
  plat+=vec3(1.0)*streak*0.35*aniso;
  col=mix(col,plat,M.r);
  // laurel + plaque in gold leaf
  col=mix(col,goldMetal(refl,cNV)*1.15,M.b*0.95);
  col=mix(col,goldMetal(refl,cNV),M.a*0.6);
  // a glint sweeps the laurel every few seconds
  float sw=fract(t*0.18); float band=exp(-pow((pc.x+pc.y*0.6)-(sw*2.6-1.3),2.0)*90.0);
  col+=vec3(1.0,0.95,0.8)*band*M.b*2.5;
 }
 else if(uMode==23){ // ---------------- ROOKIE ----------------
  // chrome refractor across the whole card
  float a=sin((pc.x+pc.y)*240.0+uTilt.x*6.0), b=sin((pc.x-pc.y)*240.0-uTilt.y*6.0);
  vec3 cn=normalize(Nf+vec3(a*0.08,b*0.08,0.0)); vec3 cr=reflect(-V,cn); vec3 cenv=env(cr);
  float hue=fract((pc.x*1.4+pc.y*0.8)*0.6+uTilt.x*0.6+a*b*0.06);
  vec3 prism=hsv(hue,0.75,1.0)*(0.2+lum(cenv)*0.9);
  float isChrome=art*(1.0-M.a)*(1.0-M.r);
  col=mix(print,print*0.7+cenv*0.22+prism*0.4,isChrome*0.7);
  // stripes: holo foil
  col=mix(col,col*0.7+prism*0.7,M.a*art*0.7);
  // number: smoked chrome
  col=mix(col,print*0.6+silverMetal(cenv,cNV)*0.5,M.r*0.8);
  // RC shield: embossed gold
  col=mix(col,goldMetal(refl,cNV)*1.15,M.b*0.9);
  col*=mix(1.0,0.15+0.85*smoothstep(0.02,0.12,lum(print)),M.b);
  col+=vec3(1.0)*pow(max(dot(cr,normalize(vec3(0.4,0.8,0.4))),0.0),300.0)*2.0*isChrome;
 }
 else if(uMode==24){ // ---------------- DUO ----------------
  // which half: left of the seam (top-left) gets warm holo, bottom-right cool
  float side=step(0.0,(uv.x*1.0)+(1.0-uv.y)*1.05-1.05);
  float band=(pc.x*0.8-pc.y*0.5)*6.0+uTilt.x*1.6+uTilt.y*0.5;
  vec3 holo=side<0.5?hsv(fract(0.95+band*0.08),0.7,1.0):hsv(fract(0.55+band*0.08),0.7,1.0);
  col=mix(print,print*0.7+holo*(0.25+lum(refl)*0.8),0.45*art*(1.0-M.a));
  col=mix(col,silverMetal(refl,cNV)*mix(vec3(1.0),holo,0.4),M.r*0.7);
  // electric seam
  float arc=fbm(vec2(tc.x*12.0,t*3.0))*0.7+fbm(vec2(tc.x*40.0,t*6.0))*0.3;
  float zap=M.b*(0.6+0.8*arc)*(0.7+0.3*sin(t*20.0));
  col+=vec3(0.55,0.85,1.0)*zap*2.0+vec3(1.0)*pow(M.b,3.0)*zap*2.0;
  col=mix(col,goldMetal(refl,cNV),M.a*0.55);
 }
 else if(uMode==25){ // ---------------- HOLIDAY ----------------
  col=print;
  // bulbs twinkle in sequence
  float glow=0.0; vec3 gcol=vec3(0.0);
  for(int i=0;i<48;i++){if(i>=uBulbs)break;vec3 b=uBulb[i];vec2 d=(tc-b.xy)*vec2(1.0,1.4);float r2=dot(d,d);float ph=0.5+0.5*sin(t*2.2-float(i)*0.7);float on=smoothstep(0.2,0.9,ph);
   vec3 bc=hsv(b.z,0.85,1.0); gcol+=bc*exp(-r2*9000.0)*on*1.2+bc*exp(-r2*600.0)*on*0.12;}
  col=col*(1.0-M.b*0.5)+gcol*1.4+M.b*vec3(1.0)*0.15;
  // frost on the number: crystalline sparkle
  vec4 fr=vor(pc*120.0,5.0); vec2 fh=hash2(fr.zw)-0.5; vec3 fn=normalize(Nf+vec3(fh*0.6,0.0)); vec3 frf=reflect(-V,fn);
  float spark=pow(max(dot(frf,normalize(vec3(0.4,0.8,0.4))),0.0),120.0)+pow(max(dot(frf,normalize(vec3(-0.6,0.3,0.7))),0.0),120.0);
  col=mix(col,col*0.8+env(frf)*0.25*vec3(0.85,0.93,1.0),M.r*0.7);
  col+=vec3(0.9,0.97,1.0)*spark*M.r*2.0;
  // snow, three depths, drifting with tilt
  for(int k=0;k<3;k++){float fk=float(k);vec2 g=vec2(uv.x*(12.0+fk*9.0)+uTilt.x*(0.6+fk*0.6)+sin(t*0.6+fk)*0.3,uv.y*(9.0+fk*6.0)+t*(0.25+fk*0.2));vec2 id=floor(g);vec2 f=fract(g);float h=hash1(id+fk*11.0);if(h<0.5){vec2 c=vec2(0.5+0.3*sin(t+h*30.0),hash1(id+4.0));float d=length(f-c);col+=vec3(1.0)*smoothstep(0.09-fk*0.02,0.0,d)*(0.9-fk*0.25);}}
  col=mix(col,goldMetal(refl,cNV),M.a*0.6);
 }

 // a finish on top of a card type
 if(uMode>=20&&uOver>0){
  float band=(pc.x*0.9-pc.y*0.5)*7.0+uTilt.x*1.6+uTilt.y*0.6; float lm=smoothstep(0.05,1.0,lum(refl));
  if(uOver==1){vec3 f=hsv(fract(band*0.25+dot(Nf,V)*0.4),0.9,1.0)*(0.25+lum(refl)*0.9);col=mix(col,col*0.75+f*0.6,0.35*(0.35+0.65*lm));}
  else if(uOver==2){float a=sin((pc.x+pc.y)*220.0+uTilt.x*6.0),b=sin((pc.x-pc.y)*220.0-uTilt.y*6.0);vec3 f=hsv(fract((pc.x*1.5+pc.y*0.8)*0.6+uTilt.x*0.5+a*b*0.08),0.85,1.0)*(0.25+lum(env(reflect(-V,normalize(Nf+vec3(a*0.1,b*0.1,0.0)))))*0.9);col=mix(col,col*0.75+f*0.6,0.3*(0.35+0.65*lm));}
  else if(uOver==3){vec4 v=vor(pc*26.0+2.1,4.0);vec2 hh=hash2(v.zw)-0.5;vec3 r2=reflect(-V,normalize(Nf+vec3(hh*0.3,0.0)));vec3 f=hsv(fract(hash1(v.zw)*0.6+uTilt.x*0.3+pc.x*0.3),0.6,1.0)*(0.25+lum(env(r2))*0.9);float e2=smoothstep(0.0,0.03,v.y-v.x);col=mix(col,col*0.75+f*0.6,(0.3+(1.0-e2)*0.25)*(0.4+0.6*lm));}
  else if(uOver==4){vec3 gm=goldMetal(refl,cNV)*1.1;col=mix(col,col*0.3+gm,max(max(M.a,M.r),M.b)*0.85);}
  else if(uOver==5){vec4 lf=vor(pc*38.0,9.0);vec3 leaf=goldMetal(refl,cNV)*(0.85+0.3*hash1(lf.zw));vec3 bc=vec3(lum(col))*0.12+env(reflect(-V,vec3(0.0,0.0,1.0)))*0.08;col=mix(bc,col*0.25,0.15);col=mix(col,leaf*1.2,max(M.a,M.b));col=mix(col,env(reflect(-V,Nf))*0.4+pow(1.0-cNV,4.0)*0.4,M.r);col=mix(col,leaf*1.3,smoothstep(0.05,0.35,M.g)*(1.0-smoothstep(0.5,0.9,M.r)));}
 }
 // varnish gloss + fresnel, sweep
 float gl=exp(-pow(((uv.x*1.0+uv.y*0.6)-(0.8+uTilt.x*0.9-uTilt.y*0.3))*4.0,2.0));
 col+=vec3(1.0)*gl*0.035*glossAmt/0.2+refl*F*glossAmt;
 // intro: the card burns in from white
 col=mix(col,vec3(1.0),clamp(uIntro,0.0,1.0));
 float grain=(hash1(floor(uv*uRes*0.5)+fract(t))-0.5)*0.01; col+=grain;
 float rim=smoothstep(0.47,0.5,max(abs(uv.x-0.5),abs(uv.y-0.5)));col*=1.0-rim*0.35;
 col=aces(col*1.1); col=pow(col,vec3(1.0/2.2));
 O=vec4(col,1.0);
}`;

/* ---------------------------------------------------------------- context */

interface Program { prog: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }

interface Shared {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  gem: Program;
  foil: Program;
  x: Program;
  textures: Map<string, { tex: WebGLTexture; used: number }>;
}

let shared: Shared | null | undefined;
let lost = false;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
  return sh;
}

function program(gl: WebGL2RenderingContext, frag: string, names: string[]): Program {
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(prog, 0, "a");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link");
  const locs = new Map<string, WebGLUniformLocation | null>();
  for (const n of names) locs.set(n, gl.getUniformLocation(prog, n));
  return { prog, u: (n) => locs.get(n) ?? null };
}

const GEM_UNIFORMS = ["uRes", "uTilt", "uTime", "uSweep", "uKind", "uSig", "uLight", "uMid", "uDark", "uGlow", "uIrid", "uIor", "uMint", "uFlash", "uFlashUV", "uShatter", "uGrow", "uCharge", "uCrack", "uBurst", "uVoid", "uTeamA", "uTeamB", "uMask"];
const FOIL_UNIFORMS = ["uRes", "uTilt", "uTime", "uSweep", "uFin", "uPrint", "uMasks"];
const X_UNIFORMS = ["uRes", "uTilt", "uTime", "uMode", "uSweep", "uTeam", "uTeam2", "uIntro", "uPrint", "uMasks", "uBulb", "uBulbs", "uOver"];

/** Whether this browser can run the GPU renderer. Cached after the first call. */
export function glSupported(): boolean {
  return get() != null;
}

function get(): Shared | null {
  if (shared !== undefined) return shared;
  if (typeof document === "undefined") { shared = null; return null; }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 4; canvas.height = 4;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    if (!gl) { shared = null; return null; }
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { shared = undefined; lost = false; });
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const gem = program(gl, GEM, GEM_UNIFORMS);
    const foil = program(gl, FOIL, FOIL_UNIFORMS);
    const x = program(gl, XFOIL, X_UNIFORMS);
    for (const p of [gem, foil, x]) {
      gl.useProgram(p.prog);
      const loc = gl.getAttribLocation(p.prog, "a");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    shared = { canvas, gl, gem, foil, x, textures: new Map() };
  } catch {
    shared = null;
  }
  return shared;
}

/* --------------------------------------------------------------- textures */

/** GPU textures kept (full-size prints are ~5.6 MB each; thumbnails a quarter of that). */
const MAX_TEXTURES = 28;
let tick = 0;

function texture(s: Shared, key: string, make: () => TexImageSource | { width: number; height: number; data: Uint8Array | Float32Array }, grey = false): WebGLTexture {
  const hit = s.textures.get(key);
  if (hit) { hit.used = ++tick; return hit.tex; }
  const { gl } = s;
  if (s.textures.size >= MAX_TEXTURES) {
    const oldest = [...s.textures.entries()].sort((a, b) => a[1].used - b[1].used)[0];
    if (oldest) { gl.deleteTexture(oldest[1].tex); s.textures.delete(oldest[0]); }
  }
  const tex = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const src = make();
  if ("data" in src && src.data instanceof Float32Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, src.width, src.height, 0, gl.RGBA, gl.FLOAT, src.data);
  else if ("data" in src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.width, src.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
  else if (grey) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src); }
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  s.textures.set(key, { tex, used: ++tick });
  return tex;
}

/** Whether the GPU already holds this texture (and counts as a use, so it stays). */
export function hasTexture(key: string): boolean {
  const t = shared && !lost ? shared.textures.get(key) : undefined;
  if (t) t.used = ++tick;
  return Boolean(t);
}

/** Drop a cached texture (when its source changed). */
export function forgetTexture(key: string) {
  const s = get();
  if (!s) return;
  const t = s.textures.get(key);
  if (t) { s.gl.deleteTexture(t.tex); s.textures.delete(key); }
}

export type TextureSource = TexImageSource | { width: number; height: number; data: Uint8Array | Float32Array };

/* ------------------------------------------------------------------ draw */

function hex3(c: string): [number, number, number] {
  const h = c.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function size(s: Shared, w: number, h: number) {
  if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h; }
  s.gl.viewport(0, 0, w, h);
}

/** Everything the gem program needs for one frame. */
export interface GemFrame {
  material: Material;
  /** Tilt −1…1, x right, y up. */
  tilt: [number, number];
  time: number;
  mint: boolean;
  teamA: string;
  teamB: string;
  flash: number;
  flashUV: [number, number];
  /** −1 off, else 0…1.3 across the stone. */
  sweep: number;
  level?: { charge: number; crack: number; shatter: number; burst: number; void: number; grow: number } | undefined;
}

/**
 * Draw a Player Card face into `target` at `w`×`h` device pixels. The numeral
 * mask (`maskKey` → `mask()`) is uploaded once and cached. Returns false when
 * the GPU path isn't available so the caller can fall back to the 2D painter.
 */
export function drawGem(target: HTMLCanvasElement, w: number, h: number, frame: GemFrame, maskKey: string, mask: () => TextureSource): boolean {
  const s = get();
  if (!s || lost) return false;
  const { gl } = s;
  size(s, w, h);
  const p = s.gem;
  gl.useProgram(p.prog);
  const tex = texture(s, maskKey, mask);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.u("uMask"), 0);
  const m = frame.material;
  gl.uniform2f(p.u("uRes"), w, h);
  gl.uniform2f(p.u("uTilt"), frame.tilt[0], frame.tilt[1]);
  gl.uniform1f(p.u("uTime"), frame.time);
  gl.uniform1f(p.u("uSweep"), frame.sweep);
  gl.uniform1i(p.u("uKind"), MATERIAL_KIND_INDEX[m.kind]);
  gl.uniform1i(p.u("uSig"), m.signature);
  gl.uniform3fv(p.u("uLight"), hex3(m.light)); gl.uniform3fv(p.u("uMid"), hex3(m.mid)); gl.uniform3fv(p.u("uDark"), hex3(m.dark)); gl.uniform3fv(p.u("uGlow"), hex3(m.glow));
  gl.uniform1f(p.u("uIrid"), m.irid); gl.uniform1f(p.u("uIor"), m.ior); gl.uniform1f(p.u("uMint"), frame.mint ? 1 : 0);
  gl.uniform3fv(p.u("uTeamA"), hex3(frame.teamA)); gl.uniform3fv(p.u("uTeamB"), hex3(frame.teamB));
  gl.uniform1f(p.u("uFlash"), frame.flash); gl.uniform2f(p.u("uFlashUV"), frame.flashUV[0], 1 - frame.flashUV[1]);
  const L = frame.level;
  gl.uniform1f(p.u("uShatter"), L?.shatter ?? 0); gl.uniform1f(p.u("uGrow"), L?.grow ?? -1); gl.uniform1f(p.u("uCharge"), L?.charge ?? 0);
  gl.uniform1f(p.u("uCrack"), L?.crack ?? 0); gl.uniform1f(p.u("uBurst"), L?.burst ?? 0); gl.uniform1f(p.u("uVoid"), L?.void ?? 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  blit(s, target, w, h);
  return true;
}

export interface FoilFrame {
  /** Shader finish index (FOILS[finish].index). */
  finish: number;
  tilt: [number, number];
  time: number;
  sweep: number;
}

/** Draw a Set Card face: the printed scene under its foil. */
export function drawFoil(target: HTMLCanvasElement, w: number, h: number, frame: FoilFrame, printKey: string, print: () => TextureSource, masksKey: string, masks: () => TextureSource): boolean {
  const s = get();
  if (!s || lost) return false;
  const { gl } = s;
  size(s, w, h);
  const p = s.foil;
  gl.useProgram(p.prog);
  const tp = texture(s, printKey, print);
  const tm = texture(s, masksKey, masks);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tp); gl.uniform1i(p.u("uPrint"), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tm); gl.uniform1i(p.u("uMasks"), 1);
  gl.uniform2f(p.u("uRes"), w, h);
  gl.uniform2f(p.u("uTilt"), frame.tilt[0], frame.tilt[1]);
  gl.uniform1f(p.u("uTime"), frame.time);
  gl.uniform1f(p.u("uSweep"), frame.sweep);
  gl.uniform1i(p.u("uFin"), frame.finish);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  blit(s, target, w, h);
  return true;
}

function blit(s: Shared, target: HTMLCanvasElement, w: number, h: number) {
  if (target.width !== w || target.height !== h) { target.width = w; target.height = h; }
  const g = target.getContext("2d");
  if (!g) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.drawImage(s.canvas, 0, 0, w, h);
}

export interface ExpansionFrame {
  /** 8–11 a new finish on a Set Card; 20–25 a card type. */
  mode: number;
  /** Finish laid over a card type: 0 none … 5 black. */
  over: number;
  tilt: [number, number];
  time: number;
  sweep: number;
  team: string;
  team2: string;
  bulbs?: ReadonlyArray<readonly [number, number, number]>;
}

const TYPE_MODE: Record<string, number> = { city: 20, boom: 21, milestone: 22, rookie: 23, duo: 24, holiday: 25 };
const FINISH_MODE: Record<string, number> = { nebula: 8, molten: 9, glass: 10, black: 11 };
const OVER: Record<string, number> = { base: 0, holo: 1, refractor: 2, nebula: 2, ice: 3, glass: 3, goldfoil: 4, molten: 4, moment: 4, super: 1, black: 5 };

/** Which expansion pass draws this card, or null for the regular foil shader. */
export function expansionMode(finish: string, cardType: string | undefined): { mode: number; over: number } | null {
  const t = cardType ?? "base";
  if (t !== "base" && TYPE_MODE[t]) return { mode: TYPE_MODE[t]!, over: OVER[finish] ?? 0 };
  const m = FINISH_MODE[finish];
  return m ? { mode: m, over: 0 } : null;
}

export function drawExpansion(target: HTMLCanvasElement, w: number, h: number, frame: ExpansionFrame, printKey: string, print: () => TextureSource, masksKey: string, masks: () => TextureSource): boolean {
  const s = get();
  if (!s || lost) return false;
  const { gl } = s;
  size(s, w, h);
  const p = s.x;
  gl.useProgram(p.prog);
  const tp = texture(s, printKey, print);
  const tm = texture(s, masksKey, masks);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tp); gl.uniform1i(p.u("uPrint"), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tm); gl.uniform1i(p.u("uMasks"), 1);
  gl.uniform2f(p.u("uRes"), w, h);
  gl.uniform2f(p.u("uTilt"), frame.tilt[0], frame.tilt[1]);
  gl.uniform1f(p.u("uTime"), frame.time);
  gl.uniform1f(p.u("uSweep"), frame.sweep);
  gl.uniform1i(p.u("uMode"), frame.mode);
  gl.uniform1i(p.u("uOver"), frame.over);
  gl.uniform1f(p.u("uIntro"), 0);
  gl.uniform3fv(p.u("uTeam"), hex3(frame.team));
  gl.uniform3fv(p.u("uTeam2"), hex3(frame.team2));
  const b = frame.bulbs ?? [];
  const arr = new Float32Array(48 * 3);
  b.slice(0, 48).forEach((v, i) => arr.set(v as [number, number, number], i * 3));
  gl.uniform3fv(p.u("uBulb"), arr);
  gl.uniform1i(p.u("uBulbs"), Math.min(48, b.length));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  blit(s, target, w, h);
  return true;
}

/* ---------------------------------------------- programs from elsewhere */

export interface TextureSlot { name: string; key: string; make: () => TextureSource; /** Shrinks cleanly (thumbnails, soft glows). */ mip?: boolean | undefined; /** One channel is enough: a quarter of the memory. */ grey?: boolean | undefined; /** The picture was made just for this: free its memory once it's uploaded. */ once?: boolean | undefined }
interface Extra { shared: Shared; prog: Program | null; built: WebGLProgram | null; names: string[] }
const extra = new Map<string, Extra>();

/**
 * Builds a program without holding up the page: the driver works on it in the background
 * where it can (a big one takes Windows seconds). "wait" until it's done, then true, or
 * false when this device can't build it.
 */
export function buildProgram(id: string, frag: string, names: string[]): true | "wait" | false {
  const s = get();
  if (!s || lost) return false;
  const { gl } = s;
  let x = extra.get(id);
  if (!x || x.shared !== s) {
    const built = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(built!, sh); }
    gl.bindAttribLocation(built!, 0, "a");
    gl.linkProgram(built!);
    x = { shared: s, prog: null, built, names }; extra.set(id, x);
    if (gl.getExtension("KHR_parallel_shader_compile")) return "wait";
  }
  if (x.built) {
    const ext = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
    if (ext && !gl.getProgramParameter(x.built, ext.COMPLETION_STATUS_KHR)) return "wait";
    if (gl.getProgramParameter(x.built, gl.LINK_STATUS)) {
      const prog = x.built, locs = new Map(x.names.map((n) => [n, gl.getUniformLocation(prog, n)]));
      x.prog = { prog, u: (n) => locs.get(n) ?? null };
    } else if (import.meta.env.DEV) console.warn(id, gl.getProgramInfoLog(x.built), gl.getAttachedShaders(x.built)?.map((q) => gl.getShaderInfoLog(q)));
    x.built = null;
  }
  return x.prog !== null;
}

/** Draw with another fragment program on the shared context (Cards 4). "wait" while it's being built. */
export function drawWith(target: HTMLCanvasElement, w: number, h: number, id: string, frag: string, names: string[], slots: TextureSlot[], set: (gl: WebGL2RenderingContext, u: (n: string) => WebGLUniformLocation | null) => void): true | "wait" | false {
  const state = buildProgram(id, frag, names), s = get();
  if (state !== true || !s) return state === "wait" ? "wait" : false;
  const { gl } = s, p = extra.get(id)!.prog!;
  size(s, w, h);
  gl.useProgram(p.prog);
  // make everything first: a new texture is built on unit 0, which would unseat one already bound there
  const bound = slots.map((t) => {
    let made: TextureSource | null = null as TextureSource | null;
    const fresh = !s.textures.has(t.key), tex = texture(s, t.key, t.once ? () => (made = t.make()) : t.make, t.grey);
    if (made instanceof HTMLCanvasElement) { made.width = 1; made.height = 1; }
    if (fresh && t.mip) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    return tex;
  });
  slots.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, bound[i]!); gl.uniform1i(p.u(t.name), i); });
  set(gl, p.u);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  blit(s, target, w, h);
  return true;
}

/** Resting tilt for stills, snapshots and exports: a little off-axis so the foil shows. */
export const STILL_TILT: [number, number] = [0.22, -0.12];

/** Device pixels for a live card: capped so phones hold 60 fps. */
export function livePixels(cssWidth: number): [number, number] {
  const d = Math.min(1.5, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 760 / Math.max(1, cssWidth));
  const w = Math.round(cssWidth * d);
  return [w, Math.round(w * 1.4)];
}

/* ------------------------------------------------------------- Look Lab */

/**
 * Cards 3.0 look test (Site Admin → Look Lab only). A second foil program for
 * Set Cards that treats the card as layers: stock, ink, foil, raised parts and
 * gloss. The print stays crisp, reflections travel across the card with the
 * tilt, and color only shows inside the band of light. Compiled on first use
 * and kept apart from the three live programs, so a device that can't build it
 * loses nothing: drawFoilLab returns false and the caller shows the current card.
 *   uFin 0 Base (paper + spot gloss) · 1 Chrome (mirror stock) · 2 Prism
 *   (chrome + light-band rainbow) · 3 Etch (team-color foil, cut pinstripes) ·
 *   4 Gold (the print re-struck in gold) · 5 Apex (gold spiral cut from the number) ·
 *   6 Black 1/1 (lacquer, gold leaf, a jewel-cut number and a diamond border).
 */
const FOIL_LAB = `${COMMON}
uniform int uFin; uniform int uPat; uniform vec3 uTeam;
uniform sampler2D uPrint; uniform sampler2D uMasks; // masks: R number, G number soft, B seals, A frame + name
float hm(vec2 tc){vec4 m=texture(uMasks,tc);return m.g*1.0+m.a*0.35+m.b*0.5;}
// The band of light that slides across the card with the tilt, plus two thinner ones either side.
float band(vec2 p){float d=dot(p,vec2(0.87,0.49))-(uTilt.x*0.62-uTilt.y*0.38);return exp(-d*d/0.024)*1.5+exp(-(d+0.52)*(d+0.52)/0.005)*0.75+exp(-(d-0.5)*(d-0.5)/0.003)*0.55;}
vec3 soft(vec3 e){return e/(1.0+e*0.55);}
vec3 goldRamp(float l){vec3 c=mix(vec3(0.07,0.035,0.008),vec3(0.62,0.37,0.07),smoothstep(0.0,0.16,l));c=mix(c,vec3(1.0,0.74,0.24),smoothstep(0.10,0.45,l));return mix(c,vec3(1.0,0.93,0.70),smoothstep(0.45,0.95,l));}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes; vec2 asp=vec2(1.0,uRes.y/uRes.x); vec2 tc=vec2(uv.x,1.0-uv.y);
 vec2 pc=(uv-0.5)*vec2(1.0,asp.y);
 // The eye sees each part of the card from a slightly different angle, so a light slides across it.
 vec3 V=normalize(vec3(uTilt.x*0.62-pc.x*0.42,uTilt.y*0.62-pc.y*0.42,1.0));
 vec3 print=pow(texture(uPrint,tc).rgb,vec3(2.2)); vec4 M=texture(uMasks,tc);
 vec2 e=vec2(1.6/uRes.x,1.6/uRes.y);
 float gx=hm(tc+vec2(e.x,0.))-hm(tc-vec2(e.x,0.)), gy=hm(tc+vec2(0.,e.y))-hm(tc-vec2(0.,e.y));
 vec3 N=normalize(vec3(-gx*7.0,gy*7.0,1.0));
 float pl=lum(print);
 // Colored inks are see-through over the stock; only near-black print (the skyline, the floor) hides it.
 float ink=1.0-smoothstep(0.003,0.045,pl);
 float raised=max(max(M.r,M.b),M.a);
 float stockShow=(1.0-ink)*(1.0-raised);
 vec3 Rn=reflect(-V,N);
 float cNV=max(dot(N,V),0.0); float F=0.04+0.96*pow(1.0-cNV,5.0);
 vec3 key=normalize(vec3(-0.45,0.65,0.6));
 float dif=0.80+0.20*max(dot(N,key),0.0)/0.6;
 vec3 col=print*dif;
 vec3 silver=vec3(0.93,0.95,0.98), gold=vec3(1.0,0.78,0.34);
 vec3 tintInk=print/max(pl,0.02); tintInk=mix(vec3(1.0),min(tintInk,vec3(2.6)),0.85);
 float depth=0.30+0.70*smoothstep(0.0,0.5,pl);
 vec3 stampCol=silver;
 if(uFin==0){
  // Paper: matte print, fine tooth, gloss only on the raised parts.
  float tooth=(vnoise(tc*uRes*0.8)-0.5)*0.035; col*=1.0+tooth;
  col+=soft(env(Rn))*raised*0.07;
 } else if(uFin==1){
  // Chrome: the stock is a polished mirror. It reflects a studio even when the card sits still: dark and bright
  // soft-box bands that roll with the tilt, a hard horizon line and a bright band of light. The ink only tints the
  // steel (like a chrome refractor's stock), the frame and name are polished silver and the number is solid chrome.
  float sh=band(pc);
  float s1=dot(pc,vec2(0.32,1.0))+uTilt.y*0.6-uTilt.x*0.28;
  float bands=smoothstep(0.18,0.82,0.5+0.5*sin(s1*7.0+0.9));
  float fine=0.5+0.5*sin(s1*23.0+1.7);
  float hy=pc.y-uTilt.y*0.45+0.04+sin(pc.x*4.0+uTilt.x*2.0)*0.025;
  float hz=smoothstep(-0.02,0.02,hy);
  vec3 envC=soft(env(Rn)); float le=lum(envC);
  float refl=mix(0.035,0.82,bands)*mix(0.32,1.0,hz)+fine*0.06+le*0.16+sh*0.95;
  vec3 tint=mix(vec3(1.0),tintInk,0.74);
  vec3 steel=silver*tint;
  vec3 metal=steel*refl*(0.30+0.50*depth)+print*0.16;
  metal+=silver*smoothstep(0.012,0.0,abs(hy))*0.5*depth;
  col=mix(col*0.8,metal,stockShow);
  // Polished silver frame and name, solid chrome number with a bright rim.
  vec3 polished=silver*(0.16+0.8*bands+sh*1.1+le*0.3)*mix(0.6,1.1,hz)+vec3(F*0.4);
  col=mix(col,polished+print*0.06,clamp(M.a*0.9,0.0,1.0));
  float nb=0.5+0.5*sin(s1*12.0+Rn.x*3.5);
  vec3 numChrome=silver*(0.22+1.25*smoothstep(0.2,0.8,nb)+sh*1.6+le*0.35)+vec3(F*0.8);
  // A dark cut around the number so the chrome lifts off the steel behind it.
  float cut=clamp(M.g-M.r,0.0,1.0);
  col*=1.0-cut*0.75;
  col=mix(col,numChrome,clamp(M.r*0.95,0.0,1.0));
  // A glint the opening runs across the card when it lands (uSweep 0…1; −1 off).
  if(uSweep>=0.0){float d=dot(pc,vec2(0.8,0.6))-(uSweep*2.6-1.3);col+=silver*(exp(-d*d/0.0035)*1.8+exp(-d*d/0.03)*0.4);}
 } else if(uFin==2){
  // Prism: a refractor. Chrome cut with microscopic circular grooves around the number, like the back of a disc:
  // the light breaks into two rainbow arms that sweep around the card as it tilts, and a soft spectrum rides
  // the band of light. No facets, no squares.
  vec2 C=vec2(0.0,0.14)+uTilt*vec2(0.10,-0.06); vec2 dv=pc-C; float r=length(dv); float ang=atan(dv.y,dv.x);
  float la=atan(-uTilt.y+0.35,uTilt.x+0.2)+1.2;
  float arm=pow(abs(cos(ang-la)),26.0)*0.9+pow(abs(cos(ang-la)),5.0)*0.25;
  float grooves=0.5+0.5*sin(r*uRes.x*1.15);
  float sh=band(pc);
  vec3 lb=soft(env(Rn))+vec3(sh*0.8);
  vec3 steel=mix(tintInk,vec3(1.0),0.4)*silver;
  vec3 metal=steel*(lb*0.55*depth+0.035)+print*0.48;
  float hue=fract(r*2.6-dot(uTilt,vec2(0.55,0.35))+ang*0.02);
  vec3 spec=hsv(hue,0.78,1.0);
  float lit=arm*(0.55+0.45*grooves)*smoothstep(0.02,0.12,r)*(0.45+0.85*depth);
  metal=mix(metal,metal*0.6+spec*(0.75+sh*0.6),clamp(lit,0.0,1.0)*0.85);
  vec3 wash=hsv(fract(dot(pc,vec2(0.9,0.5))*0.8-(uTilt.x*0.9-uTilt.y*0.5)),0.55,1.0);
  metal+=wash*smoothstep(0.35,1.4,sh)*0.30*depth;
  metal+=spec*pow(arm,3.0)*grooves*0.25;
  col=mix(col*0.9,metal,stockShow*0.95);
  stampCol=mix(silver,hsv(fract(ang*0.16+uTilt.x*0.8),0.35,1.0),0.35);
 } else if(uFin==3){
  // Etch: black chrome engraved by machine. Every set cuts its own pattern (pinstripes, deco rings, circuit
  // traces, contour lines, a guilloche rose, waves). Each groove is a real V: the wall that faces the light is
  // team-color foil, the far wall a dark mirror, the flat a black lacquer. Lines are antialiased at any size.
  float dens=clamp(uRes.x/1000.0,0.4,1.0);
  vec2 ep=vec2(tc.x,tc.y*1.4)*dens; vec2 cq=(pc-vec2(0.0,0.14))*dens;
  float f=0.0;
  if(uPat==0){ f=ep.x*72.0; }
  else if(uPat==1){ f=length(cq)*90.0; }
  else if(uPat==2){ vec2 gq=ep*24.0; float jog=step(0.5,hash1(floor(gq.yx*vec2(1.0,0.25))));
   f=mix(gq.x,gq.y,jog)+ (gq.x+gq.y)*0.0; }
  else if(uPat==3){ f=fbm(ep*2.2+1.3)*26.0+fbm(ep*6.0)*2.0; }
  else if(uPat==4){ float a2=atan(cq.y,cq.x); f=(length(cq)+0.018*sin(a2*18.0)+0.010*sin(a2*7.0+length(cq)*30.0))*70.0; }
  else { f=(ep.y+0.012*sin(ep.x*26.0+ep.y*6.0)+0.006*sin(ep.x*61.0))*64.0; }
  float fw=max(fwidth(f),1e-4);
  float dl=fract(f)-0.5;
  float gw=0.17;
  float inG=smoothstep(gw+fw,gw-fw,abs(dl));
  vec2 gd=vec2(dFdx(f),dFdy(f)); vec2 gn=gd/max(length(gd),1e-5);
  float side=sign(dl);
  vec3 Ng=normalize(vec3(gn*side*0.75*inG,1.0)+N*0.0);
  vec3 Rg=reflect(-V,Ng);
  float lightSide=clamp(dot(gn*side,normalize(vec2(-uTilt.x-0.35,uTilt.y+0.5)))*0.5+0.5,0.0,1.0);
  float sh=band(pc+gn*side*0.18*inG);
  vec3 teamC=normalize(uTeam+0.03)*1.8;
  float glint=pow(clamp(sh/1.5,0.0,1.0),2.0);
  vec3 foil=teamC*(0.22+sh*1.1+lum(soft(env(Rg)))*0.5)*(0.30+0.70*lightSide)+vec3(1.0)*glint*0.35*lightSide;
  vec3 mirror=vec3(0.015,0.016,0.02)+silver*(soft(env(Rg))*0.16+sh*0.22)*(1.0-lightSide);
  vec3 groove=mix(mirror,foil,smoothstep(0.35,0.75,lightSide));
  float bevel=smoothstep(gw-fw*2.0,gw,abs(dl))*inG;
  groove+=mix(silver,teamC,0.5)*bevel*(0.04+sh*0.22);
  vec3 lacq=vec3(0.010,0.010,0.013)+soft(env(Rn))*0.05+silver*sh*0.05;
  vec3 metal=mix(lacq,groove,inG);
  metal+=print*0.06;
  col=mix(col*0.5,metal,stockShow*0.97);
  col=mix(col,col*0.35,ink*(1.0-raised)*0.5);
  stampCol=mix(silver,teamC*0.8+0.2,0.25);
 } else {
  // Gold and Apex: the whole print re-struck in gold, from deep bronze shadows to pale gold lights.
  vec2 cq=pc-vec2(0.0,0.14); float r=length(cq), ang=atan(cq.y,cq.x);
  vec2 off=vec2(0.0); float cut=1.0; float sat=0.0;
  if(uFin==4){
   float br=hash1(vec2(floor(tc.x*uRes.x*0.9),7.0))-0.5; off.x=br*0.05;
   float gu=sin(r*210.0+sin(ang*14.0)*3.2); cut=0.93+0.07*gu;
  } else {
   // a logarithmic spiral turning slowly out of the number
   float rot=uTime*0.22+uTilt.x*0.6;
   float ph=(ang+rot)*9.0-log(max(r,0.004))*13.0; float gv=sin(ph);
   off=vec2(cos(ang+1.5708),sin(ang+1.5708))*gv*0.16; cut=0.78+0.22*gv; sat=1.0;
  }
  float sh=band(pc+off);
  vec3 lb=soft(env(Rn))+vec3(sh);
  vec3 metal=goldRamp(pl)*(0.62+lb*0.80)*cut;
  vec2 sg=floor(tc*vec2(210.0,294.0)); float fleck=step(0.972,hash1(sg))*smoothstep(0.3,1.2,sh);
  metal+=vec3(1.0,0.92,0.66)*fleck*0.9;
  if(sat>0.0){
   // APEX. The spiral grooves split the light into color that turns with the card, god rays pour out from
   // behind the number, starlight twinkles in the gold, and a shockwave of light rolls out every few seconds.
   float rot=uTime*0.22+uTilt.x*0.6;
   float ph2=(ang+rot)*9.0-log(max(r,0.004))*13.0;
   float groove=pow(0.5+0.5*cos(ph2),6.0);
   vec3 spec=hsv(fract(ang*0.318+rot*0.5-uTilt.y*0.6+r*0.8),0.85,1.0);
   float face=0.12+0.88*smoothstep(0.2,1.3,sh);
   metal=mix(metal,metal*0.55+spec*(0.8+0.6*sh),groove*face*0.7);
   float rays=pow(0.5+0.5*sin(ang*28.0+uTime*0.35+sin(ang*5.0-uTime*0.2)*1.5),10.0)*exp(-r*2.2);
   metal+=vec3(1.0,0.9,0.65)*rays*0.55*(0.6+0.4*sin(uTime*0.9));
   vec2 sg2=tc*vec2(46.0,64.4); vec2 si=floor(sg2); vec2 sf=fract(sg2)-0.5-(hash2(si)-0.5)*0.6;
   float tw=0.5+0.5*sin(uTime*(2.0+hash1(si)*3.0)+hash1(si+3.0)*20.0);
   float star=step(0.86,hash1(si+5.1))*(smoothstep(0.08,0.0,length(sf))+ (smoothstep(0.012,0.0,abs(sf.x))+smoothstep(0.012,0.0,abs(sf.y)))*smoothstep(0.3,0.0,length(sf))*0.6);
   metal+=mix(vec3(1.0,0.95,0.85),spec,0.35)*star*tw*tw*1.3;
   float wv=fract(uTime/4.5); float ring=exp(-pow((r-wv*1.3)*16.0,2.0))*(1.0-wv);
   metal+=spec*ring*0.9;
   stampCol=mix(vec3(1.0,0.82,0.40),spec,0.35);
  }
  col=mix(col*0.5,metal,stockShow);
  // What was black ink becomes black lacquer.
  col=mix(col,vec3(0.012,0.010,0.008),ink*(1.0-raised)*0.6);
  stampCol=vec3(1.0,0.80,0.36);
 }
 if(uFin==6){
  // BLACK 1/1. Piano-black lacquer you can see into, gold leaf for everything printed, a number cut like a
  // jewel, gold-filled fractures behind it and a border of set diamonds that fire as the card moves.
  vec3 leaf=vec3(1.0,0.77,0.30);
  float sh=band(pc);
  vec3 er=soft(env(Rn));
  // lacquer: deep black, a soft mirror of the room and the travelling light
  vec3 lac=vec3(0.0030,0.0030,0.0040)+er*0.030+vec3(1.0,0.96,0.9)*sh*0.022;
  // gold dust hanging at three depths inside the lacquer
  float inArt=smoothstep(0.105,0.125,tc.y)*(1.0-smoothstep(0.70,0.76,tc.y));
  for(int k=0;k<3;k++){float fk=float(k);vec2 dp=tc*vec2(70.0,98.0)*(1.0+fk*0.55)+uTilt*vec2(1.0,-1.0)*(0.9+fk*1.6)+fk*13.7;vec2 di=floor(dp);vec2 df=fract(dp)-0.5-(hash2(di)-0.5)*0.6;float on=step(0.90-fk*0.02,hash1(di+2.3));float pt=smoothstep(0.16,0.0,length(df))*on;lac+=leaf*pt*(0.10+0.55*sh+0.25*hash1(di+7.0))*(1.0-fk*0.25)*(0.35+0.65*inArt);}
  // kintsugi: fractures filled with gold, running out from behind the number
  vec2 kq=(pc-vec2(0.0,0.14))*2.3; kq+=(vec2(fbm(kq*1.7),fbm(kq*1.7+5.3))-0.5)*0.9;
  vec4 kv=vor(kq,11.0); float kd=kv.y-kv.x; float keep=step(0.42,hash1(kv.zw+1.7));
  float vein=(1.0-smoothstep(0.0,0.020,kd))*inArt*keep;
  float veinCore=(1.0-smoothstep(0.0,0.007,kd))*inArt*keep;
  // the city in gold leaf, and its reflection in the lacquer
  float hz=0.664; float sky=smoothstep(0.50,0.53,tc.y)*(1.0-smoothstep(hz-0.004,hz,tc.y));
  float city=(1.0-smoothstep(0.012,0.05,pl))*sky*(1.0-M.r);
  vec2 mt=vec2(tc.x,2.0*hz-tc.y); float mpl=lum(pow(texture(uPrint,mt).rgb,vec3(2.2)));
  float refl=(1.0-smoothstep(0.012,0.05,mpl))*smoothstep(hz,hz+0.004,tc.y)*(1.0-smoothstep(hz,hz+0.09,tc.y))*step(0.50,mt.y);
  // everything printed in the plates (labels, the game line, the stat line) becomes gold leaf
  float plate=1.0-inArt; float text=smoothstep(0.07,0.32,pl)*plate;
  // crinkled leaf: tiny facets, each catching the light on its own
  vec4 lv=vor(tc*vec2(120.0,168.0),3.0); vec2 lh=hash2(lv.zw)-0.5;
  vec3 Nl=normalize(N+vec3(lh*0.34,0.0)); vec3 el=soft(env(reflect(-V,Nl)));
  float lsh=band(pc+lh*0.10);
  vec3 leafLit=leaf*(el*0.9+0.16+lsh*0.75)*(0.85+0.3*hash1(lv.zw));
  col=lac;
  col=mix(col,leafLit*0.85,vein*0.55); col=mix(col,leafLit*1.25,veinCore);
  col=mix(col,leafLit,city);
  col=mix(col,leafLit*0.30,refl*0.8);
  col=mix(col,leafLit,text);
  // frame, name and seals: heavy polished gold
  vec3 polish=leaf*(er*1.0+0.12+sh*0.55);
  col=mix(col,polish,M.a); col=mix(col,polish*(0.30+1.25*smoothstep(0.02,0.5,pl)),M.b);
  // the number: a gold body with a jewel-cut face. Triangular facets, each with its own flash and fire.
  vec2 fg=tc*vec2(17.0,23.8); vec2 fi=floor(fg); vec2 ff=fract(fg); float tri=step(ff.x+ff.y,1.0);
  vec2 fid=fi+vec2(tri*0.37,tri*0.11); vec2 fn2=hash2(fid+3.1)-0.5;
  vec3 Nj=normalize(N*vec3(1.6,1.6,1.0)+vec3(fn2*0.85,0.0)); vec3 Rj=reflect(-V,Nj); vec3 ej=soft(env(Rj));
  float jsh=band(pc+fn2*0.34);
  float flash=pow(clamp(jsh/1.5,0.0,1.0),3.0);
  vec3 jewel=leaf*(ej*1.1+0.10)+vec3(1.0,0.97,0.9)*flash*1.5+hsv(fract(hash1(fid)+uTilt.x*0.9+uTilt.y*0.6),0.75,1.0)*flash*0.55;
  float bevel=clamp((M.g-M.r)*2.2,0.0,1.0);
  col=mix(col,jewel,M.r);
  col=mix(col,polish*1.25,bevel*(1.0-M.r)*0.9);
  col+=leaf*clamp(M.g-M.r,0.0,1.0)*0.10*(0.5+sh);
  // the border: a row of set diamonds inside the frame
  float bx=min(uv.x,1.0-uv.x), by=min(uv.y,1.0-uv.y)*asp.y; float bdst=min(bx,by);
  float inBand=smoothstep(0.0300,0.0315,bdst)*(1.0-smoothstep(0.0455,0.0470,bdst));
  vec2 dg=(vec2(uv.x,uv.y*asp.y)-0.0305)/0.0160; vec2 dI=floor(dg); vec2 dF=fract(dg)-0.5; float dr=length(dF);
  float stone=smoothstep(0.47,0.42,dr)*inBand;
  float da=atan(dF.y,dF.x); float fk2=floor(da/0.7854+0.5); float fa=fk2*0.7854+hash1(dI)*6.28;
  vec3 Nd=normalize(vec3(cos(fa)*0.55,sin(fa)*0.55,1.0)); if(dr<0.17)Nd=normalize(vec3(hash2(dI)-0.5,6.0));
  float dsh=band(pc+Nd.xy*0.42+(hash2(dI+9.0)-0.5)*0.22);
  float fire=pow(clamp(dsh/1.5,0.0,1.0),2.2);
  vec3 dcol=vec3(0.05,0.055,0.065)+soft(env(reflect(-V,Nd)))*0.55+vec3(1.0)*fire*2.4+hsv(fract(hash1(dI+fk2)+uTilt.x*1.7+uTilt.y*1.1),0.8,1.0)*fire*0.9;
  float claw=smoothstep(0.50,0.47,dr)*(1.0-smoothstep(0.47,0.42,dr))*inBand;
  col=mix(col,polish*0.8,inBand*0.9*(1.0-stone));
  col=mix(col,dcol,stone); col=mix(col,polish,claw*0.7);
  // one slow sweep of light across the stones and the number, every few seconds
  float sw=fract(uTime/5.5); float swd=dot(pc,vec2(0.87,0.49))-(sw*2.4-1.2); float sweep=exp(-swd*swd/0.004)*step(sw,0.9);
  col+=vec3(1.0,0.97,0.9)*sweep*(stone*1.6+M.r*0.55+max(M.a,M.b)*0.5+veinCore*0.6);
 }
 if(uFin==7){
  // THE PACK. A foil pouch: it bows out where the cards sit, pinches flat at the crimped seals, the film
  // creases, and the travelling light runs over all of it. (uPrint is the wrapper art; masks: R/G the set
  // name, A the crimps.)
  float crimp=max(1.0-smoothstep(0.058,0.066,tc.y),smoothstep(0.946,0.954,tc.y));
  float by=smoothstep(0.06,0.24,tc.y)*(1.0-smoothstep(0.78,0.95,tc.y));
  vec2 crease=(vec2(fbm(tc*vec2(3.0,2.0)+2.0),fbm(tc*vec2(2.0,3.4)+7.0))-0.5)*0.42+(vec2(fbm(tc*vec2(9.0,5.0)),fbm(tc*vec2(6.0,11.0)+3.0))-0.5)*0.14;
  float ridge=sin(uv.x*uRes.x*0.55);
  float pinch=(smoothstep(0.06,0.24,tc.y+0.012)-smoothstep(0.06,0.24,tc.y-0.012))-(smoothstep(0.78,0.95,tc.y-0.012)-smoothstep(0.78,0.95,tc.y+0.012));
  vec3 Np=normalize(vec3((uv.x-0.5)*1.9*by+crease.x*(1.0-crimp)+ridge*0.45*crimp+N.x*0.8,-pinch*2.2+crease.y*(1.0-crimp)+N.y*0.8,1.0));
  vec3 ep=soft(env(reflect(-V,Np)));
  float shp=band(pc+Np.xy*0.50);
  vec3 film=print*(0.46+0.34*max(dot(Np,key),0.0)/0.6);
  film+=print*(ep*0.50+shp*0.70);
  film+=vec3(1.0)*(pow(clamp(shp/1.5,0.0,1.0),3.0)*0.20+lum(ep)*0.05);
  vec3 seal=silver*(ep*0.75+0.18+shp*0.45)*(0.78+0.22*ridge);
  col=mix(film,seal,crimp*0.92);
  col*=1.0-0.45*smoothstep(0.28,0.5,abs(uv.x-0.5));
  col*=0.90+0.10*by+0.10*crimp;
 }
 if(uFin>0&&uFin<6){
  // Raised foil: number, frame, name and seals are stamped in polished metal.
  vec3 stamp=stampCol*(soft(env(Rn))*0.95+0.10+band(pc)*0.30);
  if(uFin==5){ float e2=clamp((M.g-M.r)*2.0,0.0,1.0); vec2 cq2=pc-vec2(0.0,0.14); col+=hsv(fract(atan(cq2.y,cq2.x)*0.159+uTime*0.15+uTilt.x),0.9,1.0)*e2*(0.7+0.5*sin(uTime*1.7)); }
  col=mix(col,mix(col,stamp,0.92),M.r);
  col=mix(col,stamp*(0.30+1.25*smoothstep(0.02,0.5,pl)),M.b*(1.0-M.r));
  col=mix(col,mix(col,stamp,0.85),M.a*(1.0-M.r));
 }
 // A clear coat over everything: one sharp reflection, and the card's cut edge catching light.
 col+=soft(env(Rn))*F*(uFin==0?0.4:(uFin==6?0.16:(uFin==7?0.12:0.55)));
 float d=max(abs(uv.x-0.5),abs(uv.y-0.5)); float rimIn=smoothstep(0.485,0.5,d);
 vec2 en=normalize(uv-0.5+1e-4); float lit=clamp(dot(en,normalize(vec2(-0.45-uTilt.x*0.6,0.65+uTilt.y*0.6)))*0.5+0.5,0.0,1.0);
 col=mix(col,col*0.55+vec3(1.0)*lit*0.5,rimIn*0.6);
 col+=(hash1(floor(uv*uRes*0.5))-0.5)*0.006;
 col=aces(col*1.08); col=pow(col,vec3(1.0/2.2));
 O=vec4(col,1.0);
}`;

/**
 * The four art finishes (Nebula, Molten, Stained Glass, Black 1/1) with the same
 * finishing as the foil test look: the live scene, then a stamped metal frame,
 * a light that travels, a cut edge and no haze. Built from the live shader's own
 * text, so the scenes stay identical. If the live text ever changes and the two
 * lines below are not found, this is simply the live look.
 */
const X_GLOSS = "col+=vec3(1.0)*gl*0.035*glossAmt/0.2+refl*F*glossAmt;";
const X_RIM = "float rim=smoothstep(0.47,0.5,max(abs(uv.x-0.5),abs(uv.y-0.5)));col*=1.0-rim*0.35;";
const X_LAB_GLOSS = `{
  float bd=dot(pc,vec2(0.87,0.49))-(uTilt.x*0.62-uTilt.y*0.38);
  float sh=exp(-bd*bd/0.024)*1.0+exp(-(bd+0.52)*(bd+0.52)/0.005)*0.5;
  vec3 Vl=normalize(vec3(uTilt.x*0.62-pc.x*0.42,uTilt.y*0.62-pc.y*0.42,1.0)); vec3 ce=env(reflect(-Vl,N)); ce=ce/(1.0+ce*0.55);
  float halo=clamp(M.g-M.r,0.0,1.0);
  vec3 stampCol=vec3(1.0,0.80,0.38); vec3 stampGlow=vec3(0.0);
  if(uMode==10){
   // STAINED GLASS: the window throws its colors onto the stone below, and the beams swing as the card tilts.
   vec2 wc=vec2(0.5,0.40); vec2 dv=tc-wc; float ang=atan(dv.x+uTilt.x*0.10,dv.y);
   float beam=pow(0.5+0.5*sin(ang*24.0+sin(ang*7.0)*2.2),2.0);
   vec3 hc=hsv(fract(ang*1.7+0.06),0.88,1.0);
   float fall=smoothstep(0.69,0.74,tc.y)*exp(-max(tc.y-0.72,0.0)*5.5)*smoothstep(0.62,0.05,abs(dv.x+uTilt.x*0.10));
   col+=hc*beam*fall*(0.55+0.55*sh);
   // light inside the glass itself, a hard glare line across the panes, dust in the beams
   col*=1.0+art*(sh*0.55-0.12);
   col+=vec3(1.0,0.97,0.9)*exp(-bd*bd/0.0009)*art*0.16;
   vec2 mg=vec2(tc.x*34.0+uTilt.x*1.5,tc.y*46.0-t*0.12); vec2 mi=floor(mg); float mote=smoothstep(0.10,0.0,length(fract(mg)-0.5-(hash2(mi)-0.5)*0.7))*step(0.86,hash1(mi));
   col+=vec3(1.0,0.92,0.7)*mote*(0.25+0.6*sh)*smoothstep(0.30,0.60,tc.y)*(1.0-smoothstep(0.86,0.95,tc.y));
  } else if(uMode==8){
   // NEBULA: aurora ribbons drift through it, a shooting star crosses every few seconds, the number glows.
   float rib=0.0; for(int k=0;k<3;k++){float fk=float(k);float y0=0.24+fk*0.17+sin(tc.x*3.2+t*0.28+fk*2.1)*0.05+uTilt.y*0.035*(fk+1.0);rib+=exp(-pow((tc.y-y0)*20.0,2.0))*(0.45+0.55*sin(tc.x*8.0+t*0.7+fk*1.9+uTilt.x*2.0));}
   col+=mix(vec3(0.15,1.0,0.65),vec3(0.65,0.30,1.0),clamp(tc.x+0.2*sin(t*0.2),0.0,1.0))*max(rib,0.0)*art*0.34;
   float ph=fract(t/5.0+0.15); vec2 dir=normalize(vec2(1.0,0.34)); vec2 head=vec2(-0.1+ph*2.2,0.16+ph*0.75); vec2 rel=tc-head; float al=dot(rel,dir), pe=dot(rel,vec2(-dir.y,dir.x));
   float streak=smoothstep(-0.30,0.0,al)*step(al,0.0)*exp(-pe*pe*30000.0)*step(ph,0.62);
   col+=(vec3(0.8,0.9,1.0)*streak*1.8+vec3(1.0)*exp(-dot(rel,rel)*9000.0)*step(ph,0.62)*1.5)*art;
   col+=vec3(0.62,0.50,1.0)*halo*(0.75+0.35*sin(t*1.4));
   float l0=lum(col); col=mix(vec3(l0),col,1.0+0.18*art);
   stampCol=vec3(0.93,0.95,0.98);
  } else if(uMode==9){
   // MOLTEN: heat rolls out from the number through the cracks, embers rise over the whole card,
   // the lava lights the name from below and the frame runs hot.
   float hot=smoothstep(0.30,0.95,col.r-col.b*0.6); float dist=length(pc-vec2(0.0,0.14)); float wave=0.5+0.5*sin(dist*20.0-t*2.8);
   col+=vec3(1.0,0.50,0.10)*hot*art*(0.18+0.75*wave*wave);
   for(int k=0;k<2;k++){float fk=float(k);vec2 eg=vec2(tc.x*(20.0+fk*12.0)+sin(t*0.7+tc.y*5.0+fk)*0.35,tc.y*(26.0+fk*14.0)+t*(0.9+fk*0.5));vec2 ei=floor(eg);float eh=hash1(ei+fk*7.0);float em=smoothstep(0.13-fk*0.03,0.0,length(fract(eg)-0.5-(hash2(ei)-0.5)*0.6))*step(0.80,eh)*(0.5+0.5*sin(t*7.0+eh*40.0));col+=vec3(1.0,0.48,0.10)*em*1.5;}
   float under=smoothstep(0.72,0.76,tc.y)*exp(-max(tc.y-0.74,0.0)*13.0);
   col+=vec3(1.0,0.38,0.06)*under*(0.13+0.05*sin(t*2.1+tc.x*9.0));
   col+=vec3(1.0,0.55,0.12)*halo*(0.8+0.3*sin(t*2.3));
   float heat=0.5+0.5*sin(t*1.3+tc.y*7.0+tc.x*3.0);
   stampCol=vec3(0.34,0.30,0.27); stampGlow=vec3(1.0,0.33,0.05)*(0.20+0.55*heat*heat);
  }
  vec3 stamp=stampCol*(ce*0.95+0.10+sh*0.35)+stampGlow;
  col=mix(col,stamp,M.a*0.88); col=mix(col,stamp*(0.30+1.25*smoothstep(0.02,0.5,lum(texture(uPrint,tc).rgb))),M.b*0.9);
  col+=ce*F*0.5+vec3(1.0)*sh*0.03;
 }`;
const X_LAB_RIM = "float dE=max(abs(uv.x-0.5),abs(uv.y-0.5));float rimIn=smoothstep(0.485,0.5,dE);vec2 en=normalize(uv-0.5+1e-4);float lit=clamp(dot(en,normalize(vec2(-0.45-uTilt.x*0.6,0.65+uTilt.y*0.6)))*0.5+0.5,0.0,1.0);col=mix(col,col*0.55+vec3(1.0)*lit*0.5,rimIn*0.6);";
const XFOIL_LAB = XFOIL.replace(X_GLOSS, X_LAB_GLOSS).replace(X_RIM, X_LAB_RIM);

const LAB_UNIFORMS = ["uRes", "uTilt", "uTime", "uSweep", "uFin", "uPat", "uTeam", "uPrint", "uMasks"];
let labFor: { shared: Shared; prog: Program | null } | undefined;
let labXFor: { shared: Shared; prog: Program | null } | undefined;

function labProgram(s: Shared, art = false): Program | null {
  const hit = art ? labXFor : labFor;
  if (hit && hit.shared === s) return hit.prog;
  let prog: Program | null = null;
  try {
    prog = art ? program(s.gl, XFOIL_LAB, X_UNIFORMS) : program(s.gl, FOIL_LAB, LAB_UNIFORMS);
    s.gl.useProgram(prog.prog);
    const loc = s.gl.getAttribLocation(prog.prog, "a");
    s.gl.enableVertexAttribArray(loc);
    s.gl.vertexAttribPointer(loc, 2, s.gl.FLOAT, false, 0, 0);
  } catch {
    prog = null;
  }
  if (art) labXFor = { shared: s, prog }; else labFor = { shared: s, prog };
  return prog;
}

/** Look Lab finishes, in the order of uFin. */
export const LAB_FINISHES = ["base", "chrome", "prism", "etch", "gold", "apex", "black"] as const;
export type LabFinish = (typeof LAB_FINISHES)[number];

export interface LabFrame {
  finish: LabFinish;
  tilt: [number, number];
  time: number;
  /** Team color, "#RRGGBB". */
  team: string;
  /** Etch pattern for the set (card-print3 SET_PATTERN). */
  pattern?: number | undefined;
  /** A glint running across the card, 0…1 (Chrome's landing in the opening); leave out for none. */
  sweep?: number | undefined;
}

/** Draw a Set Card face with the Cards 3.0 test look. False when this device can't run it. */
export function drawFoilLab(target: HTMLCanvasElement, w: number, h: number, frame: LabFrame, printKey: string, print: () => TextureSource, masksKey: string, masks: () => TextureSource): boolean {
  const s = get();
  if (!s || lost) return false;
  const p = labProgram(s);
  if (!p) return false;
  const { gl } = s;
  size(s, w, h);
  gl.useProgram(p.prog);
  const tp = texture(s, printKey, print);
  const tm = texture(s, masksKey, masks);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tp); gl.uniform1i(p.u("uPrint"), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tm); gl.uniform1i(p.u("uMasks"), 1);
  gl.uniform2f(p.u("uRes"), w, h);
  gl.uniform2f(p.u("uTilt"), frame.tilt[0], frame.tilt[1]);
  gl.uniform1f(p.u("uTime"), frame.time);
  gl.uniform1f(p.u("uSweep"), frame.sweep ?? -1);
  gl.uniform1i(p.u("uFin"), LAB_FINISHES.indexOf(frame.finish));
  gl.uniform1i(p.u("uPat"), frame.pattern ?? 0);
  gl.uniform3fv(p.u("uTeam"), hex3(frame.team));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  blit(s, target, w, h);
  return true;
}

/** Draw one of the four art finishes (Nebula, Molten, Stained Glass, Black 1/1) with the test finishing. */
export function drawExpansionLab(target: HTMLCanvasElement, w: number, h: number, frame: ExpansionFrame, printKey: string, print: () => TextureSource, masksKey: string, masks: () => TextureSource): boolean {
  const s = get();
  if (!s || lost) return false;
  const p = labProgram(s, true);
  if (!p) return false;
  const { gl } = s;
  size(s, w, h);
  gl.useProgram(p.prog);
  const tp = texture(s, printKey, print);
  const tm = texture(s, masksKey, masks);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tp); gl.uniform1i(p.u("uPrint"), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tm); gl.uniform1i(p.u("uMasks"), 1);
  gl.uniform2f(p.u("uRes"), w, h);
  gl.uniform2f(p.u("uTilt"), frame.tilt[0], frame.tilt[1]);
  gl.uniform1f(p.u("uTime"), frame.time);
  gl.uniform1f(p.u("uSweep"), frame.sweep);
  gl.uniform1i(p.u("uMode"), frame.mode);
  gl.uniform1i(p.u("uOver"), frame.over);
  gl.uniform1f(p.u("uIntro"), 0);
  gl.uniform3fv(p.u("uTeam"), hex3(frame.team));
  gl.uniform3fv(p.u("uTeam2"), hex3(frame.team2));
  const b = frame.bulbs ?? [];
  const arr = new Float32Array(48 * 3);
  b.slice(0, 48).forEach((v, i) => arr.set(v as [number, number, number], i * 3));
  gl.uniform3fv(p.u("uBulb"), arr);
  gl.uniform1i(p.u("uBulbs"), Math.min(48, b.length));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  blit(s, target, w, h);
  return true;
}

/** Draw the sealed pack with the test look (a pillow-shaped foil pouch). False when this device can't run it. */
export function drawPackLab(target: HTMLCanvasElement, w: number, h: number, frame: { tilt: [number, number]; time: number }, printKey: string, print: () => TextureSource, masksKey: string, masks: () => TextureSource): boolean {
  const s = get();
  if (!s || lost) return false;
  const p = labProgram(s);
  if (!p) return false;
  const { gl } = s;
  size(s, w, h);
  gl.useProgram(p.prog);
  const tp = texture(s, printKey, print);
  const tm = texture(s, masksKey, masks);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tp); gl.uniform1i(p.u("uPrint"), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tm); gl.uniform1i(p.u("uMasks"), 1);
  gl.uniform2f(p.u("uRes"), w, h);
  gl.uniform2f(p.u("uTilt"), frame.tilt[0], frame.tilt[1]);
  gl.uniform1f(p.u("uTime"), frame.time);
  gl.uniform1f(p.u("uSweep"), -1);
  gl.uniform1i(p.u("uFin"), 7);
  gl.uniform1i(p.u("uPat"), 0);
  gl.uniform3fv(p.u("uTeam"), [1, 1, 1]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  blit(s, target, w, h);
  return true;
}
