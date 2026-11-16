/**
 * The Break Room backdrop (Cards 3.0 test): a man cave, rendered once in 3D.
 *
 * A raymarched room drawn on the GPU a single time per screen size: a walnut
 * table with a felt break mat under a hanging lamp, and behind it a lit trophy
 * case (gold trophies, a basketball, a football, a baseball), two framed
 * jerseys, a neon BB SPORTS sign, wood wainscoting and a few sealed hobby
 * boxes stacked at the back of the table. Four samples per pixel with a real
 * lens focus on the mat, so the back of the room sits softly out of focus.
 *
 * It owns its own small WebGL2 context and gives it back after the one frame.
 * No WebGL → paintRoom (the old 2D shelves) draws instead. Fixed colors only.
 */

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.0,1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec3 uSet; uniform sampler2D uJersey; uniform sampler2D uNeon; uniform float uSeed;
out vec4 O;
#define PI 3.14159265
float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<5;k++){v+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float sdBox(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float sdRBox(vec3 p,vec3 b,float r){return sdBox(p,b-r)-r;}
float sdCyl(vec3 p,float r,float h){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h);return min(max(d.x,d.y),0.)+length(max(d,0.));}
float sdTorus(vec3 p,vec2 t){vec2 q=vec2(length(p.xz)-t.x,p.y);return length(q)-t.y;}
float sdEll(vec3 p,vec3 r){float k0=length(p/r);float k1=length(p/(r*r));return k0*(k0-1.0)/k1;}
float sdCone(vec3 p,float r1,float r2,float h){vec2 q=vec2(length(p.xz),p.y);vec2 k1=vec2(r2,h);vec2 k2=vec2(r2-r1,2.0*h);vec2 ca=vec2(q.x-min(q.x,(q.y<0.0)?r1:r2),abs(q.y)-h);vec2 cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.0,1.0);float s=(cb.x<0.0&&ca.y<0.0)?-1.0:1.0;return s*sqrt(min(dot(ca,ca),dot(cb,cb)));}

// materials
#define M_WALL 1.0
#define M_TABLE 2.0
#define M_CASE 3.0
#define M_SHELF 4.0
#define M_GOLD 5.0
#define M_BBALL 6.0
#define M_FBALL 7.0
#define M_FRAME 8.0
#define M_JERSEY 9.0
#define M_BASE 10.0
#define M_BOX 11.0
#define M_FLOOR 12.0
#define M_SILVER 13.0
#define M_CASEBACK 14.0
#define M_STAND 15.0
#define M_WHITE 16.0

const float WALLZ=-2.6;
const float TOP=0.78;

// A trophy: plinth, stem, cup with handles. p is relative to the plinth's bottom center.
float trophy(vec3 p,float s){
  p/=s;
  float d=sdBox(p-vec3(0.,0.03,0.),vec3(0.07,0.03,0.07));
  d=min(d,sdBox(p-vec3(0.,0.075,0.),vec3(0.05,0.015,0.05)));
  d=min(d,sdCyl(p-vec3(0.,0.13,0.),0.012,0.045));
  d=min(d,sdCone(p-vec3(0.,0.2,0.),0.012,0.045,0.03));
  // the cup: a hollow cone flaring up
  vec3 q=p-vec3(0.,0.29,0.);
  float cup=sdCone(q,0.035,0.085,0.065); cup=max(cup,-sdCone(q-vec3(0.,0.012,0.),0.03,0.078,0.065));
  d=min(d,cup);
  vec3 hq=vec3(abs(p.x)-0.085,p.y-0.29,p.z); d=min(d,sdTorus(hq.xzy*vec3(1.,1.,1.),vec2(0.03,0.006)));
  return d*s;
}

vec2 opU(vec2 a,vec2 b){return a.x<b.x?a:b;}

vec2 map(vec3 p){
  vec2 r=vec2(p.y,M_FLOOR);
  r=opU(r,vec2(p.z-WALLZ,M_WALL));
  // table: a thick walnut top with a rounded front edge, on a dark apron
  r=opU(r,vec2(sdRBox(p-vec3(0.,TOP-0.035,-0.1),vec3(1.7,0.035,1.42),0.02),M_TABLE));
  r=opU(r,vec2(sdBox(p-vec3(0.,TOP-0.12,-0.1),vec3(1.6,0.05,1.32)),M_BASE));
  // trophy case: a walnut cabinet open at the front (glass is added separately)
  vec3 cp=p-vec3(0.,1.40,-2.42);
  float outer=sdRBox(cp,vec3(0.46,0.58,0.18),0.012);
  float inner=sdBox(cp-vec3(0.,0.02,0.04),vec3(0.41,0.52,0.2));
  r=opU(r,vec2(max(outer,-inner),M_CASE));
  r=opU(r,vec2(sdBox(p-vec3(0.,0.42,-2.42),vec3(0.48,0.42,0.2)),M_BASE));
  r=opU(r,vec2(sdBox(cp-vec3(0.,0.,-0.165),vec3(0.42,0.54,0.008)),M_CASEBACK));
  for(int i=0;i<2;i++){float y=1.13+float(i)*0.36; r=opU(r,vec2(sdBox(p-vec3(0.,y,-2.42),vec3(0.41,0.008,0.16)),M_SHELF));}
  // shelf 0 (bottom, y 0.88): basketball on a stand, a trophy
  vec3 bb=p-vec3(-0.2,0.88+0.03+0.098,-2.43); r=opU(r,vec2(length(bb)-0.098,M_BBALL));
  r=opU(r,vec2(sdCyl(p-vec3(-0.2,0.88+0.015,-2.43),0.05,0.015),M_STAND));
  r=opU(r,vec2(trophy(p-vec3(0.18,0.88,-2.43),0.95),M_GOLD));
  // shelf 1 (y 1.138): the big trophy, two small silver ones
  r=opU(r,vec2(trophy(p-vec3(0.0,1.138,-2.43),1.22),M_GOLD));
  r=opU(r,vec2(trophy(p-vec3(-0.27,1.138,-2.42),0.62),M_SILVER));
  r=opU(r,vec2(trophy(p-vec3(0.27,1.138,-2.42),0.62),M_SILVER));
  // shelf 2 (y 1.498): football on a stand, a baseball, a trophy
  vec3 fb=p-vec3(-0.2,1.498+0.03+0.075,-2.43); fb.xy=mat2(0.94,-0.34,0.34,0.94)*fb.xy;
  r=opU(r,vec2(sdEll(fb,vec3(0.14,0.075,0.075)),M_FBALL));
  r=opU(r,vec2(sdBox(p-vec3(-0.2,1.498+0.012,-2.43),vec3(0.06,0.012,0.04)),M_STAND));
  r=opU(r,vec2(length(p-vec3(0.08,1.498+0.025+0.037,-2.41))-0.037,M_WHITE));
  r=opU(r,vec2(sdCyl(p-vec3(0.08,1.498+0.012,-2.41),0.03,0.012),M_STAND));
  r=opU(r,vec2(trophy(p-vec3(0.26,1.498,-2.43),0.8),M_GOLD));
  // framed jerseys either side
  vec3 jp=vec3(abs(p.x)-0.76,p.y-1.50,p.z-WALLZ);
  float fr=sdBox(jp-vec3(0.,0.,0.035),vec3(0.24,0.31,0.035));
  float win=sdBox(jp-vec3(0.,0.,0.06),vec3(0.215,0.285,0.03));
  r=opU(r,vec2(max(fr,-win),M_FRAME));
  r=opU(r,vec2(sdBox(jp-vec3(0.,0.,0.034),vec3(0.22,0.29,0.004)),M_JERSEY));
  r=opU(r,vec2(sdCyl((jp-vec3(0.,0.43,0.16)).yxz,0.018,0.12),M_GOLD));
  r=opU(r,vec2(sdBox(jp-vec3(0.,0.40,0.07),vec3(0.008,0.035,0.07)),M_GOLD));
  // sealed hobby boxes stacked at the back corners of the table
  vec3 bp=p-vec3(-0.66,TOP,-1.3);
  r=opU(r,vec2(sdRBox(bp-vec3(0.,0.07,0.),vec3(0.2,0.07,0.14),0.006),M_BOX));
  r=opU(r,vec2(sdRBox(bp-vec3(0.03,0.21,0.02),vec3(0.18,0.07,0.13),0.006),M_BOX+0.1));
  vec3 bp2=p-vec3(0.70,TOP,-1.25); bp2.xz=mat2(0.96,0.28,-0.28,0.96)*bp2.xz;
  r=opU(r,vec2(sdRBox(bp2-vec3(0.,0.07,0.),vec3(0.19,0.07,0.13),0.006),M_BOX+0.2));
  return r;
}

vec3 nor(vec3 p){vec2 e=vec2(0.0007,0.);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}

vec2 march(vec3 ro,vec3 rd,float tmax){float t=0.002;float m=-1.;for(int i=0;i<160;i++){vec2 h=map(ro+rd*t);if(h.x<0.0004*t){m=h.y;break;}t+=h.x*0.9;if(t>tmax)break;}return vec2(t,m);}

float shadow(vec3 ro,vec3 rd,float tmax){float res=1.;float t=0.02;for(int i=0;i<40;i++){float h=map(ro+rd*t).x;res=min(res,10.*h/t);t+=clamp(h,0.01,0.2);if(res<0.02||t>tmax)break;}return clamp(res,0.,1.);}

float ao(vec3 p,vec3 n){float o=0.,s=1.;for(int i=1;i<=5;i++){float h=0.02*float(i);o+=(h-map(p+n*h).x)*s;s*=0.7;}return clamp(1.-3.0*o,0.,1.);}

const vec3 LAMP=vec3(0.0,2.25,-0.15);
const vec3 WARM=vec3(1.0,0.78,0.52);
const vec3 NEONC=vec3(1.0,0.22,0.42);

// soft studio reflections for metal
vec3 envc(vec3 d){float u=d.y*0.5+0.5;vec3 c=mix(vec3(0.05,0.04,0.035),vec3(0.55,0.45,0.32),smoothstep(0.35,0.95,u));c+=vec3(1.0,0.85,0.6)*pow(max(dot(d,normalize(vec3(0.3,0.8,0.5))),0.),24.)*2.0;c+=NEONC*pow(max(dot(d,normalize(vec3(0.,0.6,-1.))),0.),6.)*0.35;return c;}

vec3 neonGlow(vec3 p){
  // the sign hangs on the wall above the case: x -0.46..0.46, y 2.02..2.25
  vec2 uv=vec2((p.x+0.46)/0.92,1.0-(p.y-2.02)/0.23);
  if(uv.x<-0.6||uv.x>1.6||uv.y<-1.5||uv.y>2.5) return vec3(0.);
  vec2 cu=clamp(uv,0.,1.);
  float far=length(uv-cu);
  float g=textureLod(uNeon,cu,6.0).r*1.1+textureLod(uNeon,cu,4.0).r*0.5;
  return NEONC*g*exp(-far*3.5)*(0.6+0.4*smoothstep(0.3,0.,abs(p.z-WALLZ)));
}

vec3 shade(vec3 ro,vec3 rd,vec2 h){
  vec3 p=ro+rd*h.x; vec3 n=nor(p); float m=h.y;
  vec3 alb=vec3(0.5); float rough=0.6; float met=0.; vec3 emit=vec3(0.); float spec=0.3;
  if(m==M_WALL){
    // plaster above, walnut wainscot below with a chair rail
    if(p.y>1.0){float g=fbm(p.xy*vec2(9.,9.))*0.5+fbm(p.xy*40.)*0.25;alb=vec3(0.075,0.08,0.10)*(0.8+0.4*g);spec=0.05;}
    else{float pl=fract(p.x*3.2);float groove=smoothstep(0.0,0.03,pl)*smoothstep(1.0,0.97,pl);float gr=fbm(vec2(p.x*30.,p.y*2.5))*0.6+fbm(vec2(p.x*90.,p.y*6.))*0.3;alb=mix(vec3(0.10,0.05,0.025),vec3(0.24,0.12,0.06),gr)*(0.45+0.55*groove);spec=0.25;}
    if(abs(p.y-1.0)<0.03){alb=vec3(0.16,0.08,0.04);spec=0.5;}
    emit+=neonGlow(p)*0.6;
    // the sign's tubes themselves
    vec2 su=vec2((p.x+0.46)/0.92,1.0-(p.y-2.02)/0.23);
    if(su.x>0.&&su.x<1.&&su.y>0.&&su.y<1.){float tube=texture(uNeon,su).r;emit+=mix(NEONC,vec3(1.,0.85,0.9),smoothstep(0.6,1.0,tube))*tube*3.0;}
  } else if(m==M_TABLE){
    // walnut planks, grain along x, a satin varnish; the felt mat sits on top
    vec2 tq=p.xz; float plank=floor(tq.y*2.6+0.3);
    float gr=fbm(vec2(tq.x*2.2+plank*7.1,tq.y*26.0+plank*3.3))*0.7+fbm(vec2(tq.x*14.+plank,tq.y*80.))*0.3;
    float ring=0.5+0.5*sin((tq.y*26.+fbm(tq*3.)*6.)*3.0);
    alb=mix(vec3(0.07,0.032,0.014),vec3(0.24,0.115,0.05),gr*0.8+ring*0.2);
    float seam=smoothstep(0.0,0.01,fract(tq.y*2.6+0.3))*smoothstep(1.0,0.99,fract(tq.y*2.6+0.3));
    alb*=0.6+0.4*seam; spec=0.55; rough=0.25;
    // the mat
    vec2 mq=vec2(p.x,p.z+0.12); vec2 mh=vec2(0.40,0.74);
    vec2 dq=abs(mq)-mh+0.05; float md=length(max(dq,0.))+min(max(dq.x,dq.y),0.)-0.05;
    if(n.y>0.9&&md<0.){
      float fib=fbm(p.xz*180.)*0.5+fbm(p.xz*60.)*0.5;
      alb=mix(vec3(0.007,0.008,0.011),vec3(0.017,0.018,0.023),fib); spec=0.03; rough=0.9;
      // stitched border in the set color, and a fine inner line
      float bd=-md; float stitch=step(0.5,fract((mq.x+mq.y)*70.));
      alb=mix(alb,uSet*0.6,smoothstep(0.009,0.006,abs(bd-0.025))*(0.55+0.45*stitch));
      alb=mix(alb,vec3(0.12),smoothstep(0.003,0.0015,abs(bd-0.055))*0.6);
      alb=mix(alb,vec3(0.10,0.10,0.12),smoothstep(0.012,0.0,-md)*0.8);
      // a soft BB SPORTS logo printed near the front
      vec2 lq=vec2(p.x/0.5+0.5,(p.z-0.42)/0.11+0.5);
      if(lq.x>0.&&lq.x<1.&&lq.y>0.&&lq.y<1.){float lg=texture(uNeon,lq).g;alb=mix(alb,vec3(0.04,0.042,0.05),lg);}
    }
  } else if(m==M_CASE||m==M_BASE){
    float gr=fbm(vec2(p.x*20.+p.z*20.,p.y*3.))*0.7+fbm(p.xy*90.)*0.3; alb=mix(vec3(0.06,0.03,0.015),vec3(0.18,0.09,0.045),gr); spec=0.45; rough=0.3;
    if(m==M_BASE&&p.y<0.7){alb*=0.6;}
  } else if(m==M_CASEBACK){
    alb=vec3(0.035,0.03,0.04)+vec3(0.02)*fbm(p.xy*60.); spec=0.05;
  } else if(m==M_SHELF){
    alb=vec3(0.75,0.85,0.9)*0.25; spec=0.9; rough=0.08;
  } else if(m==M_GOLD){
    alb=vec3(1.0,0.74,0.32); met=1.; rough=0.18;
  } else if(m==M_SILVER){
    alb=vec3(0.88,0.9,0.95); met=1.; rough=0.2;
  } else if(m==M_STAND){
    alb=vec3(0.03); spec=0.6; rough=0.2;
  } else if(m==M_BBALL){
    vec3 q=normalize(p-vec3(-0.2,0.88+0.03+0.098,-2.43));
    float s1=abs(q.x), s2=abs(q.y), s3=abs(length(q.yz-vec2(0.,0.))-0.0)*0.;
    float seam=min(min(smoothstep(0.035,0.02,s1),1.),1.);
    seam=max(seam,smoothstep(0.035,0.02,abs(q.y)));
    seam=max(seam,smoothstep(0.035,0.02,abs(length(q.xz*vec2(1.0,1.0)+vec2(0.0,0.55))-0.55)*1.2));
    float peb=vn(q.xy*220.)*0.15;
    alb=mix(vec3(0.75,0.28,0.06)*(0.9+peb),vec3(0.03),seam); spec=0.18; rough=0.6;
  } else if(m==M_FBALL){
    vec3 q=p-vec3(-0.2,1.498+0.03+0.075,-2.43); q.xy=mat2(0.94,-0.34,0.34,0.94)*q.xy;
    alb=vec3(0.30,0.12,0.05)*(0.85+0.3*vn(q.xy*300.)); spec=0.25; rough=0.45;
    if(q.z>0.05&&abs(q.y)<0.012&&abs(q.x)<0.05) alb=vec3(0.9);
    if(q.z>0.05&&abs(q.x)<0.05&&fract(q.x*90.)<0.35&&abs(q.y)<0.024) alb=vec3(0.92);
    if(abs(abs(q.x)-0.09)<0.006) alb=vec3(0.85);
  } else if(m==M_WHITE){
    vec3 q=normalize(p-vec3(0.08,1.498+0.025+0.037,-2.41));
    alb=vec3(0.92,0.9,0.85); float st=abs(q.x*q.x-q.y*q.y+q.z*0.3); if(abs(st-0.2)<0.04) alb=vec3(0.8,0.1,0.1); spec=0.2;
  } else if(m==M_FRAME){
    alb=vec3(0.02); spec=0.7; rough=0.15;
  } else if(m==M_JERSEY){
    vec3 jp=vec3(p.x,p.y-1.50,p.z); float side=step(0.,p.x);
    vec2 uv=vec2((abs(p.x)-0.76)/0.44+0.5,0.5-(p.y-1.50)/0.58);
    if(p.x<0.) uv.x=1.0-uv.x;
    vec2 tu=vec2(uv.x*0.5+side*0.5,uv.y);
    alb=pow(texture(uJersey,tu).rgb,vec3(2.2)); spec=0.08;
  } else if(m>=M_BOX&&m<M_BOX+0.5){
    float k=fract(m)*10.;
    vec3 c=k<0.5?uSet:(k<1.5?vec3(0.05,0.05,0.07):vec3(0.85,0.82,0.75));
    alb=c*0.8; spec=0.6; rough=0.2;
    // a printed band and a foil seal
    float band=step(0.3,fract(p.y*14.+k*0.3)); alb*=0.75+0.25*band;
    alb+=vec3(0.25,0.2,0.1)*smoothstep(0.02,0.0,abs(fract(p.x*4.)-0.5)-0.47)*0.0;
  } else if(m==M_FLOOR){
    alb=vec3(0.04,0.035,0.03);
  }
  // lighting
  vec3 col=vec3(0.);
  vec3 V=-rd;
  // pendant lamp: a warm cone pointed at the mat
  vec3 Ld=LAMP-p; float dl=length(Ld); Ld/=dl;
  float cone=smoothstep(0.55,0.86,dot(-Ld,vec3(0.,-1.,0.)));
  float sh=(cone>0.001)?shadow(p+n*0.003,Ld,dl):0.;
  float att=1.0/(1.0+dl*dl*0.25);
  float dif=max(dot(n,Ld),0.);
  vec3 H=normalize(Ld+V);
  float sp=pow(max(dot(n,H),0.),mix(8.,180.,1.-rough))*spec*(1.0+3.0*(1.-rough));
  vec3 lampC=WARM*2.2*cone*att*sh;
  // the case lights: warm LED strips under each shelf
  float inCase=step(abs(p.x),0.43)*step(abs(p.z+2.42),0.2)*step(0.84,p.y)*step(p.y,1.96);
  float sec=fract((p.y-0.88)/0.36+0.0); float led=inCase*(0.25+1.6*smoothstep(0.2,1.0,sec));
  vec3 caseC=vec3(1.0,0.86,0.66)*led*1.1;
  // fill: the room bouncing the lamp and the neon
  vec3 fill=vec3(0.020,0.022,0.03)+neonGlow(p)*0.35;
  // picture lights over the two frames: brass arms throwing a pool down each jersey
  for(int k=0;k<2;k++){vec3 pl=vec3(k==0?-0.76:0.76,1.93,-2.42);vec3 Lp=pl-p;float dp=length(Lp);Lp/=dp;float pc=smoothstep(0.35,0.75,dot(-Lp,normalize(vec3(0.,-1.,-0.35))));fill+=vec3(1.0,0.82,0.6)*pc*max(dot(n,Lp),0.)*4.0/(1.0+dp*dp*6.0);}
  // a soft wash down the back wall from the case
  fill+=vec3(1.0,0.85,0.65)*0.05*exp(-abs(p.x)*1.8)*step(p.z,-2.2)*smoothstep(0.4,1.4,p.y);
  float o=ao(p,n);
  if(met>0.5){
    vec3 R=reflect(rd,n);
    vec3 e=envc(R);
    vec3 F=alb+(1.-alb)*pow(1.-max(dot(n,V),0.),5.);
    col=F*(e*(0.25+led*0.8+lampC.r*0.15)+lampC*sp*2.+caseC*0.4)+alb*caseC*max(dot(n,vec3(0.,1.,0.4)),0.)*0.5;
    col+=alb*vec3(1.0,0.9,0.7)*pow(max(dot(R,normalize(vec3(0.0,1.0,0.7))),0.),60.)*led*3.0;
  } else {
    col=alb*(lampC*dif+fill*o+caseC*(0.5+0.5*max(n.y,0.))*o)+lampC*sp+caseC*sp*0.6*inCase;
    vec3 R=reflect(rd,n); float fr=pow(1.-max(dot(n,V),0.),4.);
    col+=envc(R)*0.04*spec*fr*(1.-rough);
  }
  col+=emit;
  return col;
}

void main(){
  vec2 frag=gl_FragCoord.xy;
  vec3 ro0=vec3(0.,1.66,1.30);
  vec3 ta=vec3(0.,0.97,-0.95);
  vec3 ww=normalize(ta-ro0); vec3 uu=normalize(cross(ww,vec3(0.,1.,0.))); vec3 vv=cross(uu,ww);
  float fl=1.0/tan(radians(29.0));
  float focus=length(vec3(0.,TOP,-0.05)-ro0);
  vec3 acc=vec3(0.);
  for(int s=0;s<4;s++){
    vec2 jit=vec2(h1(frag+float(s)*7.1+uSeed),h1(frag*1.3+float(s)*3.7))-0.5;
    vec2 q=(2.0*(frag+jit)-uRes)/uRes.y;
    vec3 rd=normalize(q.x*uu+q.y*vv+fl*ww);
    // thin lens: aim every sample at the same point on the focus plane, start from a point on the lens
    float ang=(float(s)+h1(frag+uSeed))*1.5708; vec2 lens=vec2(cos(ang),sin(ang))*0.011*sqrt(h1(frag.yx+float(s)));
    vec3 fp=ro0+rd*focus/dot(rd,ww);
    vec3 ro=ro0+uu*lens.x+vv*lens.y;
    rd=normalize(fp-ro);
    vec2 h=march(ro,rd,12.);
    vec3 c=vec3(0.);
    if(h.y>0.) c=shade(ro,rd,h);
    // the case glass: a faint reflection of the lamp and the room
    float tg=(-2.245-ro.z)/rd.z; vec3 gp=ro+rd*tg;
    if(tg>0.&&tg<h.x&&abs(gp.x)<0.43&&gp.y>0.84&&gp.y<1.96){
      float fr=0.06+0.5*pow(1.-abs(rd.z),3.);
      float streak=smoothstep(0.012,0.0,abs(gp.x-0.18+(gp.y-1.4)*0.35))*0.10+smoothstep(0.04,0.0,abs(gp.x+0.25+(gp.y-1.4)*0.35))*0.03;
      c=c*0.94+vec3(0.9,0.85,0.8)*(streak+fr*0.08);
      // the glass edge catches the light
      float ed=min(min(abs(gp.x)-0.43,0.),0.);
    }
    // haze in the lamp's light
    float hz=0.;
    for(int k=0;k<12;k++){float tk=(float(k)+h1(frag+float(k)))*min(h.x,6.)/12.;vec3 pk=ro+rd*tk;vec3 L=LAMP-pk;float c2=smoothstep(0.62,0.9,dot(normalize(-L),vec3(0.,-1.,0.)));hz+=c2/(1.0+dot(L,L)*0.6);}
    c+=WARM*hz*min(h.x,6.)/12.*0.05;
    acc+=c;
  }
  vec3 col=acc*0.25;
  // grade: lift the blacks a touch, filmic roll-off, warm vignette
  col=col*1.25;
  col=(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
  vec2 uv=frag/uRes; float vig=smoothstep(1.25,0.35,length((uv-vec2(0.5,0.55))*vec2(1.2,1.0)));
  col*=0.55+0.45*vig;
  col=pow(clamp(col,0.,1.),vec3(1.0/2.2));
  col+=(h1(frag+uSeed)-0.5)/255.0;
  O=vec4(col,1.0);
}`;

function hexRgb(c: string): [number, number, number] {
  const h = /^#?([0-9a-f]{6})$/i.exec(c)?.[1] ?? "ff7a1a";
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** The two framed jerseys (left: a basketball tank, right: a football jersey), side by side. */
export function jerseyAtlas(): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = 512; c.height = 336;
  const g = c.getContext("2d")!;
  const one = (x0: number, kind: "tank" | "tee", body: string, trim: string, ink: string, name: string, num: string) => {
    g.save(); g.translate(x0, 0);
    // the mat inside the shadow box
    const mat = g.createLinearGradient(0, 0, 0, 336); mat.addColorStop(0, "#efece4"); mat.addColorStop(1, "#d8d3c6"); g.fillStyle = mat; g.fillRect(0, 0, 256, 336);
    g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 2; g.strokeRect(10, 10, 236, 316);
    g.translate(128, 40);
    g.beginPath();
    if (kind === "tank") {
      g.moveTo(-36, 0); g.quadraticCurveTo(0, 30, 36, 0); g.lineTo(52, 0); g.quadraticCurveTo(58, 46, 84, 64); g.lineTo(84, 250); g.lineTo(-84, 250); g.lineTo(-84, 64); g.quadraticCurveTo(-58, 46, -52, 0); g.closePath();
    } else {
      g.moveTo(-30, 0); g.quadraticCurveTo(0, 22, 30, 0); g.lineTo(70, 10); g.lineTo(112, 58); g.lineTo(90, 96); g.lineTo(78, 86); g.lineTo(78, 250); g.lineTo(-78, 250); g.lineTo(-78, 86); g.lineTo(-90, 96); g.lineTo(-112, 58); g.lineTo(-70, 10); g.closePath();
    }
    g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = 14; g.shadowOffsetY = 6;
    const fab = g.createLinearGradient(-90, 0, 90, 250); fab.addColorStop(0, body); fab.addColorStop(1, body); g.fillStyle = fab; g.fill();
    g.shadowColor = "transparent";
    g.save(); g.clip();
    // mesh texture and fabric folds
    g.globalAlpha = 0.12; g.fillStyle = "#000"; for (let y = 0; y < 260; y += 4) for (let x = -120; x < 120; x += 4) if ((x + y) % 8 === 0) g.fillRect(x, y, 2, 2);
    g.globalAlpha = 1;
    const fold = g.createLinearGradient(-90, 0, 90, 0); fold.addColorStop(0, "rgba(0,0,0,0.35)"); fold.addColorStop(0.3, "rgba(255,255,255,0.10)"); fold.addColorStop(0.55, "rgba(0,0,0,0.12)"); fold.addColorStop(0.8, "rgba(255,255,255,0.08)"); fold.addColorStop(1, "rgba(0,0,0,0.35)"); g.fillStyle = fold; g.fillRect(-120, 0, 240, 260);
    // trim
    g.strokeStyle = trim; g.lineWidth = 9;
    if (kind === "tank") { g.beginPath(); g.moveTo(-36, 0); g.quadraticCurveTo(0, 30, 36, 0); g.stroke(); g.beginPath(); g.moveTo(52, 0); g.quadraticCurveTo(58, 46, 84, 64); g.stroke(); g.beginPath(); g.moveTo(-52, 0); g.quadraticCurveTo(-58, 46, -84, 64); g.stroke(); }
    else { g.fillStyle = trim; g.fillRect(-120, 60, 240, 10); g.fillRect(-120, 76, 240, 5); g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(0, 22, 30, 0); g.stroke(); }
    // name and number
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "800 20px 'Barlow', 'Inter', sans-serif"; (g as unknown as { letterSpacing: string }).letterSpacing = "0.12em"; g.fillText(name, 0, 64);
    g.font = "128px 'Bebas Neue', 'Impact', sans-serif"; (g as unknown as { letterSpacing: string }).letterSpacing = "0em";
    g.lineWidth = 8; g.strokeStyle = trim; g.strokeText(num, 0, 150); g.fillText(num, 0, 150);
    g.restore();
    // a signature across the jersey
    g.strokeStyle = "rgba(20,20,30,0.85)"; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath();
    for (let k = 0; k <= 40; k += 1) { const t = k / 40; const x = -60 + t * 120, y = 190 + Math.sin(t * 15) * 8 - t * 20 + Math.sin(t * 41) * 3; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    g.restore();
    // a small brass plaque
    g.save(); g.translate(x0 + 128, 312); const br = g.createLinearGradient(-50, 0, 50, 0); br.addColorStop(0, "#7a5a1e"); br.addColorStop(0.5, "#f1d48a"); br.addColorStop(1, "#7a5a1e"); g.fillStyle = br; g.fillRect(-52, -9, 104, 18); g.restore();
  };
  one(0, "tank", "#1c2370", "#e3b341", "#f4f1e6", "BALLER", "23");
  one(256, "tee", "#e2621b", "#141418", "#ffffff", "GOAT", "99");
  return c;
}

/** The neon sign in red (the tubes) and the mat logo in green, one texture. */
export function neonTexture(): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = 512; c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000"; g.fillRect(0, 0, 512, 128);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineCap = "round";
  (g as unknown as { letterSpacing: string }).letterSpacing = "0.08em";
  let fs = 100; g.font = `${fs}px 'Bebas Neue', 'Impact', sans-serif`;
  while (fs > 40 && g.measureText("BB SPORTS").width > 470) { fs -= 4; g.font = `${fs}px 'Bebas Neue', 'Impact', sans-serif`; }
  g.strokeStyle = "rgb(255,0,0)"; g.lineWidth = 7; g.strokeText("BB SPORTS", 256, 68);
  g.globalCompositeOperation = "lighter";
  g.fillStyle = "rgb(0,255,0)"; g.fillText("BB SPORTS", 256, 68);
  return c;
}

/**
 * Render the room into `c` at the given CSS size. Returns false when the device
 * has no WebGL2 (the caller paints the 2D room instead).
 */
export function paintCave(c: HTMLCanvasElement, w: number, h: number, setColor: string): boolean {
  // Rendered at a reduced size: it's a soft backdrop, and the lens blur hides the scale-up.
  const scale = Math.min(1, 560 / w) * Math.min(1.5, window.devicePixelRatio || 1);
  const W = Math.max(160, Math.round(w * scale)), H = Math.max(240, Math.round(h * scale));
  const gc = document.createElement("canvas"); gc.width = W; gc.height = H;
  let gl: WebGL2RenderingContext | null = null;
  try { gl = gc.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true }); } catch { gl = null; }
  if (!gl) return false;
  try {
    const sh = (type: number, src: string) => { const s = gl!.createShader(type)!; gl!.shaderSource(s, src); gl!.compileShader(s); if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(s) ?? "shader"); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link");
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = (unit: number, src: HTMLCanvasElement, mips: boolean) => {
      const t = gl!.createTexture(); gl!.activeTexture(gl!.TEXTURE0 + unit); gl!.bindTexture(gl!.TEXTURE_2D, t);
      gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, src);
      if (mips) gl!.generateMipmap(gl!.TEXTURE_2D);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, mips ? gl!.LINEAR_MIPMAP_LINEAR : gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE); gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    };
    tex(0, jerseyAtlas(), true); tex(1, neonTexture(), true);
    gl.uniform1i(gl.getUniformLocation(prog, "uJersey"), 0);
    gl.uniform1i(gl.getUniformLocation(prog, "uNeon"), 1);
    gl.uniform2f(gl.getUniformLocation(prog, "uRes"), W, H);
    const [r, g2, b] = hexRgb(setColor);
    gl.uniform3f(gl.getUniformLocation(prog, "uSet"), r, g2, b);
    gl.uniform1f(gl.getUniformLocation(prog, "uSeed"), 0.37);
    gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    const g = c.getContext("2d");
    if (!g) return false;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(gc, 0, 0, c.width, c.height);
    return true;
  } catch (e) {
    if (typeof console !== "undefined") console.warn("cave room", e);
    return false;
  } finally {
    try { gl.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* ok */ }
    gc.width = 1; gc.height = 1;
  }
}

/** Where things sit on screen in the room, as fractions of the screen: the mat's center and the table's back edge. */
export const CAVE_LAYOUT = { matY: 0.7, tableEdgeY: 0.45 } as const;
