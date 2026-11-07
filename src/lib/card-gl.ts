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
  vec3 gface=env(reflect(-V,Ng))*mix(F0,vec3(1.0),0.6)*1.2+uLight*0.25;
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
   vec3 tint=(uKind==2)?vec3(0.985,0.99,1.0):mix(uMid,vec3(1.0),0.3);
   float diff=0.3+0.7*max(dot(N,normalize(vec3(-0.45,0.65,0.6))),0.0);
   float depth=0.35+0.65*smoothstep(-0.3,0.7,dot(Np,vec3(0.3,0.5,0.8)));
   vec3 body=mix(uDark,uMid,depth*diff)*((uKind==2)?0.09:0.72);
   vec3 inner=(fire*((uKind==2)?2.4:1.8)+fire2*((uKind==2)?1.3:1.0))*tint*tint;
   float sparkle=pow(max(dot(R,normalize(vec3(0.4,0.8,0.4))),0.0),600.0)+pow(max(dot(reflect(T,-Np),normalize(vec3(-0.45,0.65,0.6))),0.0),500.0);
   col=body*(1.0-F)+inner*(1.0-F)*((uKind==2)?1.5:1.0)+refl*F*1.25+sparkle*vec3(1.0)*((uKind==2)?4.0:2.5);
   if(uKind==2){
    float fl=exp(-pow((c.x*1.3+c.y*0.6+uTilt.x*0.5-uTilt.y*0.2)*6.0,2.0));
    col+=hsv(fract(c.x*1.5-c.y*0.8+uTilt.x*0.4),0.9,1.0)*fl*0.45*(1.0-F);
    col+=hsv(fract(0.5+sec*0.0625+uTilt.y*0.3),0.8,1.0)*smoothstep(0.5,1.0,lum(fire))*0.6;
   }
   float irh=fract(0.6*dot(N,V)+sec*0.07+uTilt.x*0.3+uTime*0.01);
   col+=hsv(irh,0.85,1.0)*uIrid*0.16*smoothstep(0.2,0.9,lum(refl))*(1.0-F);
   col+=spill;
   vec3 gref=env(reflect(-V,Ng));
   vec3 gface=gref*0.75+vec3(1.0)*0.3+uLight*0.25+uGlow*0.25;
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

/* ---------------------------------------------------------------- context */

interface Program { prog: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }

interface Shared {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  gem: Program;
  foil: Program;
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
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link");
  const locs = new Map<string, WebGLUniformLocation | null>();
  for (const n of names) locs.set(n, gl.getUniformLocation(prog, n));
  return { prog, u: (n) => locs.get(n) ?? null };
}

const GEM_UNIFORMS = ["uRes", "uTilt", "uTime", "uSweep", "uKind", "uSig", "uLight", "uMid", "uDark", "uGlow", "uIrid", "uIor", "uMint", "uFlash", "uFlashUV", "uShatter", "uGrow", "uCharge", "uCrack", "uBurst", "uVoid", "uTeamA", "uTeamB", "uMask"];
const FOIL_UNIFORMS = ["uRes", "uTilt", "uTime", "uSweep", "uFin", "uPrint", "uMasks"];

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
    for (const p of [gem, foil]) {
      gl.useProgram(p.prog);
      const loc = gl.getAttribLocation(p.prog, "a");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    shared = { canvas, gl, gem, foil, textures: new Map() };
  } catch {
    shared = null;
  }
  return shared;
}

/* --------------------------------------------------------------- textures */

const MAX_TEXTURES = 48;
let tick = 0;

function texture(s: Shared, key: string, make: () => TexImageSource | { width: number; height: number; data: Uint8Array }): WebGLTexture {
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
  if ("data" in src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.width, src.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  s.textures.set(key, { tex, used: ++tick });
  return tex;
}

/** Drop a cached texture (when its source changed). */
export function forgetTexture(key: string) {
  const s = get();
  if (!s) return;
  const t = s.textures.get(key);
  if (t) { s.gl.deleteTexture(t.tex); s.textures.delete(key); }
}

export type TextureSource = TexImageSource | { width: number; height: number; data: Uint8Array };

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

/** Resting tilt for stills, snapshots and exports: a little off-axis so the foil shows. */
export const STILL_TILT: [number, number] = [0.22, -0.12];

/** Device pixels for a live card: capped so phones hold 60 fps. */
export function livePixels(cssWidth: number): [number, number] {
  const d = Math.min(1.5, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 760 / Math.max(1, cssWidth));
  const w = Math.round(cssWidth * d);
  return [w, Math.round(w * 1.4)];
}
