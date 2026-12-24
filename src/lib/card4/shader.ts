/**
 * Cards 4: one program that lights every card. It gets a relief sculpted in Blender
 * (slope, height, glow, open sky, part), the card's own number, skyline and name as
 * distance fields, and its small print; and works out what each point is made of,
 * how deep it sits and what it reflects. Deeper parts slide as the card tilts.
 */
export const FX = { none: 0, chrome: 1, prism: 2, etch: 3, glass: 4, nebula: 5, gold: 6, molten: 7, apex: 8, black: 9, holiday: 10, gem: 20, diamond: 21, eclipse: 22 } as const;

export const CARD4_UNIFORMS = ["uRes", "uTilt", "uTime", "uSweep", "uCard", "uPlate", "uField", "uInk", "uMatA", "uMatB", "uStrip", "uGlow", "uInkC", "uAccent", "uTeam", "uTeam2", "uGeo", "uFx", "uNum", "uLite", "uLv", "uLv2", "uFlash", "uBand"];

export const CARD4_FRAG = `#version 300 es
precision highp float; precision highp int;
out vec4 O;
uniform vec2 uRes,uTilt,uCard; uniform float uTime,uSweep;
uniform sampler2D uPlate,uField,uInk;
// parts: 0 back, 1 second back, 2 front, 3 trim, 4 number, 5 number's sides, 6 skyline, 7 name. A = colour + metal, B = roughness, clear coat, own light, texture
uniform vec4 uMatA[8]; uniform vec4 uMatB[8];
uniform vec3 uStrip,uGlow,uInkC,uAccent,uTeam,uTeam2; uniform vec4 uGeo; // number height, skyline height, depth, glow strength
uniform int uFx,uNum,uLite; uniform vec4 uLv; uniform vec2 uLv2; uniform vec3 uFlash; uniform vec3 uBand;
const float FRONT=0.921;
float hash1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 hash2(vec2 p){float n=hash1(p);return vec2(n,hash1(p+n+17.1));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=0.5;}return s;}
vec4 vor(vec2 p){vec2 n=floor(p),f=fract(p);float a=8.0,b=8.0;vec2 id=n;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 o=hash2(n+g)*0.86+0.07;vec2 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=n+g;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),id);}
vec3 hsv(float h,float s,float v){vec3 p=abs(fract(vec3(h)+vec3(1.0,2.0/3.0,1.0/3.0))*6.0-3.0);return v*mix(vec3(1.0),clamp(p-1.0,0.0,1.0),s);}
float lum(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
// the relief is six grey tiles in one picture: slope x, slope y, height over glow, open sky, part
float pH(vec2 t){t=clamp(t,0.002,0.998);return textureLod(uPlate,vec2((t.x+2.0)/3.0,t.y*0.5),0.0).r;} // no mips: Windows would unroll every loop that looks here
vec3 pA(vec2 t){t=clamp(t,0.002,0.998);vec2 q=vec2(t.x/3.0,t.y*0.5);return vec3(texture(uPlate,q).r,texture(uPlate,q+vec2(1.0/3.0,0.0)).r,texture(uPlate,q+vec2(2.0/3.0,0.0)).r);}
vec3 pB(vec2 t){t=clamp(t,0.002,0.998);vec2 q=vec2(t.x/3.0,t.y*0.5+0.5);return vec3(smoothstep(0.08,0.92,texture(uPlate,q).r),texture(uPlate,q+vec2(1.0/3.0,0.0)).r,texture(uPlate,q+vec2(2.0/3.0,0.0)).r);}
float bleed(vec2 t){t=clamp(t,0.04,0.96);vec2 q=vec2(t.x/3.0,t.y*0.5+0.5);return textureLod(uPlate,q,3.0).r*0.55+textureLod(uPlate,q,4.6).r;}
float boxy(float x,float c,float w,float s){return smoothstep(w+s,w-s*0.5,abs(x-c));}
// The studio every card sits in: tall lamps left and right, a bar overhead, a soft wall behind you, a dark floor.
vec3 studio(vec3 r,float rough){
 float a=atan(r.x,max(r.z,0.02)), e=asin(clamp(r.y,-1.0,1.0)); float s=mix(0.05,0.60,rough), k=1.0/(1.0+rough*2.6);
 float l=boxy(a,-0.62,0.13,s)*boxy(e,0.15,0.95,0.3)*4.2*k+boxy(a,0.80,0.06,s)*boxy(e,0.0,1.0,0.3)*3.4*k+boxy(e,0.86,0.10,s)*boxy(a,0.0,1.1,0.4)*3.0*k;
 // the band of light that slides over flat parts as the card tilts
 float d=a*0.83+e*0.56; l+=exp(-(d-0.10)*(d-0.10)/mix(0.006,0.12,rough))*1.15*k+exp(-(d+0.30)*(d+0.30)/mix(0.0018,0.07,rough))*0.6*k;
 float wall=mix(0.02,0.25,smoothstep(-0.50,0.85,e+a*0.10))+0.10*smoothstep(0.35,-0.10,abs(e-0.05));
 return vec3(1.0,0.985,0.96)*(l+wall)+uGlow*0.10*smoothstep(0.1,-0.8,e);
}
vec3 light(int m,vec3 N,vec3 V,float ao,float sh,float kind){
 vec4 A=uMatA[m],B=uMatB[m]; vec3 base=A.rgb; float metal=A.a,rough=B.x;
 vec3 R=reflect(-V,N); float nv=clamp(dot(N,V),0.0,1.0); float fr=pow(1.0-nv,5.0);
 vec3 L=normalize(vec3(-0.45,0.62,0.66)); float dif=max(dot(N,L),0.0);
 vec3 env=studio(R,rough);
 vec3 c=base*(1.0-metal)*(0.30*ao+0.95*dif*sh)+mix(base,vec3(1.0),fr*0.6)*metal*env*mix(1.0,sh,0.55)*(0.25+0.75*ao);
 c+=studio(R,0.03)*(0.035+0.6*fr)*B.y*ao*mix(1.0,sh,0.4);
 return c+base*B.z;
}
float field(vec2 t,int ch){vec4 f=textureLod(uField,t,0.0);return ((ch==0?f.r:ch==1?f.g:f.b)-0.5)*80.0;}
vec2 slope(vec2 t,int ch){vec2 e=vec2(2.2)/uCard;return vec2(field(t+vec2(e.x,0.),ch)-field(t-vec2(e.x,0.),ch),field(t+vec2(0.,e.y),ch)-field(t-vec2(0.,e.y),ch))/4.4;}
// a chamfer round the edge of a raised letter
vec3 cut(vec2 t,int ch,float d,float w,float k){vec2 g=slope(t,ch);float in_=1.0-smoothstep(w*0.80,w,d);return normalize(vec3(-g.x*k*in_,g.y*k*in_,1.0));}

void main(){
 vec2 uv=gl_FragCoord.xy/uRes; vec2 tc=vec2(uv.x,1.0-uv.y); float asp=uCard.y/uCard.x; vec2 pc=(uv-0.5)*vec2(1.0,asp); vec2 px=tc*uCard;
 vec3 V=normalize(vec3(uTilt.x*0.55-pc.x*0.34,uTilt.y*0.55-pc.y*0.34,1.0));
 vec2 pv=vec2(-V.x,V.y/asp)/V.z*uGeo.z;
 // how deep is the first thing the eye meets?
 vec2 t=tc; float h=pH(tc);
 if(uLite==0&&h<FRONT-0.03){float hi=FRONT,lo=0.0;for(int i=1;i<=9;i++){float q=FRONT*(1.0-float(i)/9.0);if(pH(tc+pv*(FRONT-q))>=q-0.004){lo=q;break;}hi=q;}
  for(int i=0;i<4;i++){float q=(hi+lo)*0.5;if(pH(tc+pv*(FRONT-q))>=q)lo=q;else hi=q;}t=tc+pv*(FRONT-lo);h=pH(t);}
 vec3 a=pA(t),b=pB(t); vec2 n2=a.xy*2.0-1.0; vec3 N=normalize(vec3(n2,sqrt(max(0.04,1.0-dot(n2,n2))))); float ao=b.g;
 float front=step(FRONT-0.10,h);
 int m=b.b>0.75?3:(b.b>0.25?(front>0.5?2:1):0);
 float inside=1.0-front;
 float numH=uGeo.x, skyH=uGeo.y;
 // the skyline and the number stand in the window at their own depth
 vec2 tS=tc+pv*(FRONT-skyH), tN=tc+pv*(FRONT-numH);
 float dS=skyH>0.0?field(tS,1):-40.0, dN=field(tN,0);
 bool onSky=dS>0.0&&h<skyH, onNum=dN>0.0&&h<numH+0.02; float side=0.0;
 if(!onNum&&uLite==0&&h<numH&&uNum!=1){for(int i=1;i<=6;i++){float q=numH-float(i)*0.055;if(q<h)break;if(field(tc+pv*(FRONT-q),0)>0.0){side=1.0-float(i)/9.0;break;}}}
 // shadows fall down and to the right
 vec2 sd=vec2(-0.42,-0.50/asp)*0.085; float here=onSky?skyH:h;
 float shN=uNum==1?0.0:smoothstep(-13.0,9.0,field(t+sd*max(0.0,numH-here),0))*step(here,numH-0.02);
 float shS=skyH>0.0&&!onSky?smoothstep(-8.0,6.0,field(t+sd*max(0.0,skyH-h),1))*step(h,skyH-0.02):0.0;
 float sh=1.0-0.72*max(shN,shS*0.8);
 float dBack=field(t,0);
 vec3 col=light(m,N,V,ao,sh,0.0);
 float slopeN=clamp(length(N.xy)*1.6,0.0,1.0); float body=(m==0||m==1)?1.0:0.0;
 vec3 R=reflect(-V,N); vec2 cq=pc-vec2(0.0,0.10); float r=length(cq),ang=atan(cq.y,cq.x);
 float tex=uMatB[m].w;
 if(tex>0.5&&tex<1.5){float f=fbm(px*0.018),g=fbm(px*0.09+4.0);col*=0.72+0.42*f+0.30*g;float vein=smoothstep(0.035,0.0,abs(fbm(px*0.0065+f*0.8)-0.5));col*=1.0-0.35*vein;}
 else if(tex>1.5&&tex<2.5){col*=0.93+0.12*vn(px*0.9)+0.05*fbm(px*0.05);}
 // ---- what each finish does to the back of the window
 if(uFx==2){ // Prism: light splits as it leaves the grooves
  float hue=fract(r*1.5+dot(N.xy,vec2(0.9,0.6))-dot(uTilt,vec2(0.55,0.35))+ang*0.15915);float la=atan(-uTilt.y+0.35,uTilt.x+0.2)+1.2;float arm=pow(abs(cos(ang-la)),5.0);
  vec3 sp=hsv(hue,0.82,1.0);float e=lum(studio(R,0.25));if(front<0.5||m==3)col=mix(col,col*0.45+sp*(0.10+e*0.62)*(0.45+0.9*arm),0.78*ao);
 } else if(uFx==3&&body>0.5&&front<0.5){ // Etch: black mirror, every cut edge lit in team foil
  float ln=smoothstep(0.10,0.45,length(N.xy));float fine=smoothstep(0.30,0.0,abs(fract((px.x+px.y*0.6)/9.0)-0.5))*0.0;vec3 foil=uTeam*(0.22+lum(studio(R,0.18))*0.95);col=mix(col,foil+vec3(1.0)*pow(lum(studio(R,0.05))*0.22,2.0),clamp(ln+fine,0.0,1.0)*sh);
 } else if(uFx==4&&body>0.5&&front<0.5){ // Stained glass: leaded panes with daylight behind them
  vec2 q=t*uCard/132.0+hash1(vec2(uTeam.r,uTeam.g))*9.0;vec4 v=vor(q);float ed=v.y-v.x;float id=hash1(v.zw+3.7);
  vec3 pane=id<0.40?uTeam:id<0.62?uTeam2:id<0.80?hsv(0.115+0.05*id,0.80,1.0):hsv(fract(id*3.7),0.72,0.95);
  float ripple=fbm(q*5.0+id*9.0);vec2 sun=vec2(-uTilt.x*0.5,uTilt.y*0.5+0.10);float day=0.34+1.55*exp(-dot(pc-sun,pc-sun)*4.2);
  vec3 g=pane*pane*day*(0.60+0.85*ripple)*(0.55+0.6*id)+pane*0.05;g+=vec3(1.0)*pow(lum(studio(reflect(-V,normalize(N+vec3((ripple-0.5)*0.5,(id-0.5)*0.35,0.0))),0.05)),2.0)*0.035;
  float lead=1.0-smoothstep(0.035,0.075,ed);float bar=smoothstep(0.25,0.6,length(N.xy));
  vec3 came=light(6,normalize(vec3((ed-0.04)*7.0,(ed-0.04)*5.0,1.0)),V,1.0,sh,0.0);col=mix(g*(0.45+0.55*ao)*sh,came,clamp(lead+bar*0.75,0.0,1.0));
 } else if(uFx==5&&body>0.5&&front<0.5){ // Nebula: the window opens onto deep space, the relief left as silver wire
  vec2 q=pc*2.3-uTilt*0.35;float t0=uTime*0.025;float f=fbm(q+vec2(t0,-t0)),g=fbm(q*1.7+f*1.8+4.0-t0),k=fbm(q*3.3+g*2.0);
  vec3 neb=mix(vec3(0.010,0.012,0.045),uTeam*0.9+vec3(0.10,0.02,0.16),smoothstep(0.35,0.80,f))+mix(vec3(0.55,0.12,0.75),vec3(0.05,0.55,0.70),k)*pow(g,2.6)*1.7;neb*=0.35+1.1*smoothstep(0.25,0.8,k);
  for(int i=0;i<3;i++){float s=20.0+float(i)*17.0;vec2 u=(pc-uTilt*(0.22+0.16*float(i)))*s;vec2 c=floor(u);vec2 w=fract(u)-0.5-(hash2(c+float(i))-0.5)*0.7;float on=step(0.86,hash1(c+float(i)*3.1));float tw=0.6+0.4*sin(uTime*(1.0+hash1(c)*3.0)+hash1(c+2.0)*20.0);neb+=vec3(0.85,0.92,1.0)*on*tw*(smoothstep(0.10,0.0,length(w))*1.4+smoothstep(0.014,0.0,min(abs(w.x),abs(w.y)))*smoothstep(0.34,0.0,length(w))*0.35);}
  col=neb*(0.55+0.45*ao)*mix(1.0,sh,0.6)+uMatA[3].rgb*lum(studio(R,0.2))*smoothstep(0.18,0.55,length(N.xy))*0.55;
 } else if(uFx==6&&front<0.5){ // Gold: dust that only shows in the light
  vec2 c=floor(px/4.6);float on=step(0.975,hash1(c));col+=vec3(1.0,0.86,0.5)*on*smoothstep(0.5,1.6,lum(studio(normalize(R+vec3(hash2(c)-0.5,0.0)*0.7),0.1)))*0.8;
 } else if(uFx==7){ // Molten: lava lies in the low places and glows up the walls
  vec2 q=t*uCard/210.0;float f=fbm(q*1.6+vec2(0.0,uTime*0.05)),g=fbm(q*3.4+f*2.2-uTime*0.04);vec4 v=vor(q*1.25+(f-0.5)*1.3);float crust=smoothstep(0.02,0.22,v.y-v.x);
  float low=front>0.5?0.0:1.0-smoothstep(0.03,0.26,h);float heat=(1.0-crust)*1.25+smoothstep(0.52,0.85,g)*0.7;vec3 lava=mix(vec3(0.75,0.06,0.005),vec3(1.0,0.62,0.12),smoothstep(0.25,1.1,heat))*heat*heat*2.3;
  float pulse=0.82+0.18*sin(uTime*1.7+f*9.0);if(m!=3)col=mix(col,col*0.35,low*0.6)+lava*low*pulse;col+=vec3(1.0,0.26,0.03)*(1.0-low)*inside*0.16*pulse*(0.4+0.6*max(0.0,-N.y));
  for(int i=0;i<2;i++){float k=float(i);vec2 e=vec2(tc.x*(17.0+k*11.0)+sin(uTime*0.7+tc.y*5.0+k)*0.4,tc.y*(24.0+k*13.0)+uTime*(0.8+k*0.5));vec2 c=floor(e);float eh=hash1(c+k*7.0);col+=vec3(1.0,0.45,0.10)*smoothstep(0.11,0.0,length(fract(e)-0.5-(hash2(c)-0.5)*0.6))*step(0.86,eh)*(0.5+0.5*sin(uTime*6.0+eh*40.0))*1.6;}
 } else if(uFx==8&&(front<0.5||m==3)){ // Apex: gold with a slow turning spiral of colour
  float rot=uTime*0.22+uTilt.x*0.9;float ph=(ang+rot)*7.0-log(max(r,0.01))*9.0;float gv=pow(0.5+0.5*sin(ph),3.0);vec3 sp=hsv(fract(ang*0.318+rot*0.35-uTilt.y*0.5+r*0.8),0.80,1.0);float e=lum(studio(normalize(R+vec3(cos(ang),sin(ang),0.0)*gv*0.25),0.25));
  col=mix(col,sp*(0.16+e*0.85),gv*0.72*ao);float ray=pow(0.5+0.5*sin(ang*18.0+uTime*0.3+sin(ang*5.0)*1.5),8.0)*exp(-r*2.6);col+=vec3(1.0,0.9,0.65)*ray*0.35*inside;
 } else if(uFx==9&&body>0.5){ // Black 1/1: lacquer with gold-filled cracks
  vec2 kq=cq*2.6;kq+=(vec2(fbm(kq*1.7),fbm(kq*1.7+5.3))-0.5)*0.9;vec4 v=vor(kq);float ed=v.y-v.x;float on=step(0.35,hash1(v.zw+1.7))*(front>0.5?0.0:1.0);float vein=1.0-smoothstep(0.008,0.030,ed);col=mix(col,uMatA[3].rgb*(0.10+studio(normalize(R+vec3(hash2(floor(px/7.0))-0.5,0.0)*0.5),0.2)*0.9),vein*on*sh);
 } else if(uFx>=20&&front<0.5&&m==0){ // a cut stone: look through each facet to the ones beneath
  float ior=uFx==21?0.20:0.12;vec2 u=t+vec2(-N.x,N.y/asp)*ior-pv*0.8;vec3 q=pA(u);vec2 qn=q.xy*2.0-1.0;vec3 N2=normalize(vec3(-qn.yx*1.5,1.0));vec3 R2=reflect(-V,N2);float in2=lum(studio(R2,0.12));
  vec3 mid=uMatA[0].rgb,hiC=uMatA[1].rgb;
  if(uFx==22){float cor=exp(-abs(r-0.31)*13.0);float fl=fbm(vec2(cos(ang),sin(ang))*3.2+vec2(0.0,-uTime*0.10)+r*3.0);vec3 ec=mix(uGlow,vec3(1.0,0.72,0.36),fl);col=col*0.6+ec*cor*(0.35+1.3*fl)*1.1;vec2 s=(pc-uTilt*0.25)*34.0;vec2 c=floor(s);col+=vec3(0.9,0.88,1.0)*smoothstep(0.12,0.0,length(fract(s)-0.5-(hash2(c)-0.5)*0.6))*step(0.90,hash1(c))*0.9;}
  else{float fac=0.5+0.5*dot(N,normalize(vec3(-0.5,0.7,0.4)));vec3 deep=mix(mid*0.05,mid*0.9,fac*fac*0.75+in2*0.22);col=deep*(0.45+0.55*ao)*sh+mix(mid,hiC,0.25)*max(0.0,in2-0.16)*0.40+hiC*max(0.0,lum(studio(R,0.03))-0.30)*0.42;
   if(uFx==21){vec3 ds=vec3(lum(studio(normalize(R2+vec3(0.05,0.0,0.0)),0.05)),lum(studio(R2,0.05)),lum(studio(normalize(R2-vec3(0.05,0.0,0.0)),0.05)));col=mix(col,vec3(0.035,0.05,0.075)+max(vec3(0.0),ds-0.14)*0.62+hsv(fract(dot(N.xy,vec2(1.7,1.1))+uTilt.x*0.8+uTilt.y*0.5),0.75,1.0)*pow(in2,1.2)*0.30,0.85);}
   col+=mid*pow(max(0.0,1.0-r*1.7),2.0)*0.30;}
 }
 // strips of light, and the light they throw around them
 vec3 gl=uStrip; if(uFx==10)gl=hsv(fract(floor(t.x*16.4+0.1)*0.381),0.80,1.0); if(uFx==7)gl=vec3(1.0,0.35,0.06);
 float glowK=uGeo.w; col=mix(col,gl*2.1+0.35,b.r*min(1.0,glowK)); 
 col+=gl*bleed(t)*glowK*0.55*(front>0.5?0.22:1.0);
 if(uNum!=1)col+=uGlow*exp(-max(-dBack,0.0)/15.0)*0.34*glowK*inside*(1.0-shN*0.5);
 // ---- the city
 if(onSky){vec3 Ns=cut(tS,1,dS,7.0,0.8);if(uNum==1){float e=exp(-abs(dS-2.0)*0.55);col=light(6,Ns,V,1.0,sh,0.0)*0.6+uGlow*e*1.1;}else{col=light(6,Ns,V,1.0,sh,0.0);if(uFx==5)col*=0.25;if(uFx==7)col+=vec3(1.0,0.3,0.04)*exp(-dS/5.0)*0.5;}}
 // ---- the number
 if(uNum==1){ // a glass tube bent along the outline
  float q=abs(dN-6.0);float body2=smoothstep(8.5,6.5,q);vec3 face=light(5,vec3(0.0,0.0,1.0),V,1.0,1.0,0.0);if(onNum&&dN>12.0)col=mix(col,face*0.8,0.62);
  float fl=0.93+0.07*sin(uTime*23.0)*step(0.985,vn(vec2(uTime*3.0,2.0)));vec3 tube=mix(uGlow*1.6,vec3(1.0,0.97,0.95)*2.2,smoothstep(6.0,0.0,q))*fl;col=mix(col,tube,body2*step(h,numH+0.02));col+=uGlow*exp(-q/13.0)*0.75*fl*step(h,numH+0.10);
 } else if(onNum){
  float w=uNum==3?22.0:15.0;vec3 Nn=cut(tN,0,dN,w,1.05);float face=smoothstep(w*0.8,w,dN);
  if(uNum==3){vec2 fg=tN*uCard/58.0;vec2 fi=floor(fg),ff=fract(fg);float tri=step(ff.x+ff.y,1.0);vec2 id=hash2(fi+vec2(tri*0.37,tri*0.11)+3.1)-0.5;Nn=normalize(Nn+vec3(id*0.75*face,0.0));}
  else Nn=normalize(Nn+vec3(0.0,sin(px.y*0.9)*0.008+(tN.y-0.40)*0.62*face,0.0));
  col=light(4,Nn,V,1.0,1.0,0.0);vec3 Rn=reflect(-V,Nn);
  if(uNum==3)col+=hsv(fract(Nn.x*2.0+Nn.y*1.3+uTilt.x),0.75,1.0)*pow(lum(studio(Rn,0.05)),2.0)*0.05*uMatA[4].a;
  if(uFx==2||uFx==8)col=mix(col,col*0.6+hsv(fract(tN.y*0.9+tN.x*0.5+dot(uTilt,vec2(0.5,0.4))+Nn.x*0.3),0.55,1.0)*lum(studio(Rn,0.15))*0.55,0.75);
  if(uFx==7)col+=mix(vec3(1.0,0.22,0.02),vec3(1.0,0.75,0.25),1.0-face)*((1.0-face)*0.9+0.22*fbm(tN*vec2(9.0,12.0)+uTime*0.08));
  if(uBand.z>0.5){float by=tN.y*uCard.y;float s1=smoothstep(uBand.x-1.5,uBand.x+1.5,by)*(1.0-smoothstep(uBand.x+16.5,uBand.x+19.5,by)),s2=smoothstep(uBand.x+24.0,uBand.x+26.0,by)*(1.0-smoothstep(uBand.x+31.0,uBand.x+33.0,by));col=mix(col,uTeam*(0.35+0.5*lum(studio(Rn,0.3))),s1*face);col=mix(col,vec3(0.85)*(0.35+0.5*lum(studio(Rn,0.3))),s2*face);}
 } else if(side>0.0){vec2 g=slope(tN,0);col=light(5,normalize(vec3(-g.x,g.y,0.35)),V,0.35+side*0.65,1.0,0.0);if(uFx==7)col+=vec3(1.0,0.25,0.03)*0.5;}
 // ---- struck on the front: the name, the small print
 if(h>FRONT-0.12){
  float dM=field(tc,2);if(dM>-1.0){vec3 Nm=cut(tc,2,dM,4.0,0.55);float k=smoothstep(-0.9,0.6,dM);vec3 nm=light(7,normalize(Nm+vec3(0.0,(px.y/uCard.y-0.86)*1.6,0.0)),V,1.0,1.0,0.0);if(uFx==2||uFx==8)nm=mix(nm,nm*0.7+hsv(fract(tc.x*1.1+uTilt.x*0.6),0.5,1.0)*lum(nm)*0.5,0.6);col=mix(col,nm,k);}
  vec3 ink=texture(uInk,tc).rgb;vec3 st=light(7,normalize(vec3(0.0,0.12,1.0)),V,1.0,1.0,0.0);col=mix(col,st*0.9+uMatA[7].rgb*0.10,ink.r);col=mix(col,uInkC,ink.g);col=mix(col,uAccent,ink.b);
 }
 if(uFx==9){ // a border of set diamonds
  float bx=min(px.x,uCard.x-px.x),by=min(px.y,uCard.y-px.y),bd=min(bx,by);float inB=smoothstep(17.0,18.5,bd)*(1.0-smoothstep(34.0,35.5,bd));vec2 dg=(px-18.0)/16.06;vec2 dI=floor(dg),dF=fract(dg)-0.5;float dr=length(dF);float fa=floor(atan(dF.y,dF.x)/0.7854+0.5)*0.7854+hash1(dI)*6.28;vec3 Nd=dr<0.17?normalize(vec3(hash2(dI)-0.5,4.0)):normalize(vec3(cos(fa),sin(fa),1.7));float e=lum(studio(reflect(-V,Nd),0.03));vec3 dc=vec3(0.05,0.055,0.07)+vec3(1.0)*e*0.55+hsv(fract(hash1(dI+fa)+uTilt.x*1.7),0.8,1.0)*e*e*0.10;col=mix(col,uMatA[3].rgb*0.35,inB);col=mix(col,dc,inB*smoothstep(0.48,0.42,dr));
 }
 // a clear coat over the whole card
 vec3 Rc=reflect(-V,vec3(0.0,0.0,1.0));col+=studio(Rc,0.10)*0.016;
 if(uSweep>=0.0){float d=dot(pc,vec2(0.8,0.6))-(uSweep*2.6-1.3);col+=vec3(1.0,0.98,0.95)*(exp(-d*d/0.0035)*0.9+exp(-d*d/0.03)*0.22)*(0.35+0.65*slopeN+0.3*float(onNum));}
 if(uFlash.z>0.01){vec2 d=tc-uFlash.xy;d.y*=asp;float q=length(d);col+=vec3(1.0,0.97,0.92)*uFlash.z*(exp(-q*q*160.0)*2.0+exp(-abs(d.x)*70.0-abs(d.y)*7.0)+exp(-abs(d.y)*70.0-abs(d.x)*7.0));}
 // ---- levelling up: the old card charges, cracks and breaks; the new one grows from the middle
 if(uLv.x+uLv.y+uLv.z+uLv.w+uLv2.x>0.0||uLv2.y>=0.0){
  vec4 v=vor(pc*5.5+3.0);float ed=v.y-v.x;float rr=length(pc);col+=uGlow*uLv.x*(0.25+0.5*exp(-rr*3.0));
  float reach=smoothstep(uLv.y*1.25,uLv.y*1.25-0.25,rr);float ck=(1.0-smoothstep(0.0,0.05,ed))*reach*step(0.001,uLv.y);col=mix(col,uGlow*2.4+1.0,ck*(1.0-uLv.z));
  if(uLv.z>0.0){float gone=step(hash1(v.zw+0.7)*0.7+rr*0.5,uLv.z*1.25);col=mix(col,vec3(0.004)+uGlow*0.10*exp(-rr*4.0),gone);}
  col=mix(col,vec3(0.004)+uGlow*0.16*exp(-rr*4.0),clamp(uLv2.x,0.0,1.0));
  if(uLv2.y>=0.0){float e=uLv2.y*1.15-rr-(hash1(v.zw)-0.5)*0.12;float on=smoothstep(0.0,0.03,e);col=mix(vec3(0.004)+uGlow*0.14*exp(-rr*4.0),col,on)+uGlow*exp(-abs(e)*26.0)*(1.0-uLv2.y)*2.2;}
  col+=(uGlow*0.6+0.7)*uLv.w*1.6;
 }
 float d=max(abs(uv.x-0.5),abs(uv.y-0.5));col*=1.0-0.25*smoothstep(0.492,0.5,d);
 col+=(hash1(floor(uv*uRes))-0.5)*0.004;
 O=vec4(pow(aces(max(col,0.0)*1.02),vec3(1.0/2.2)),1.0);
}`;

export const PACK4_UNIFORMS = ["uRes", "uTilt", "uTime", "uPlate", "uPrint", "uGlow"];
const from = (a: string, b: string) => CARD4_FRAG.slice(CARD4_FRAG.indexOf(a), CARD4_FRAG.indexOf(b));
/** The sealed pack in the store: the wrapper's print carried by the simulated foil, in the same studio as the cards. */
export const PACK4_FRAG = `#version 300 es
precision highp float; out vec4 O;
uniform vec2 uRes,uTilt; uniform float uTime; uniform sampler2D uPlate,uPrint; uniform vec3 uGlow;
${from("float lum(vec3 c)", "// the relief is six")}
${from("float boxy(", "vec3 light(int m")}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes; vec2 q=vec2(uv.x/3.0,(1.0-uv.y)*0.5);
 float k=texture(uPlate,q+vec2(2.0/3.0,0.0)).r; vec2 n=vec2(texture(uPlate,q).r,texture(uPlate,q+vec2(1.0/3.0,0.0)).r)*2.0-1.0;
 vec2 m=(vec2(texture(uPlate,q+vec2(0.0,0.5)).r,texture(uPlate,q+vec2(1.0/3.0,0.5)).r)-0.5)/5.0; float ao=texture(uPlate,q+vec2(2.0/3.0,0.5)).r;
 vec2 at=clamp(vec2(uv.x+m.x,1.0-(uv.y+m.y)),0.0,1.0); vec3 ink=pow(texture(uPrint,at).rgb,vec3(2.2));
 vec2 pc=(uv-0.5)*vec2(1.0,1.6); vec3 V=normalize(vec3(uTilt.x*0.6-pc.x*0.35,uTilt.y*0.6-pc.y*0.35,1.0)); vec3 N=normalize(vec3(n,sqrt(max(0.05,1.0-dot(n,n))))); vec3 R=reflect(-V,N);
 float seal=max(1.0-smoothstep(0.056,0.062,at.y),smoothstep(0.945,0.951,at.y)); float dif=max(dot(N,normalize(vec3(-0.4,0.6,0.7))),0.0); vec3 e=studio(R,0.24); float s=lum(studio(R,0.07));
 vec3 film=ink*(0.26*ao+0.62*dif)+ink*e*0.52+vec3(1.0)*max(0.0,s-0.45)*0.13*ao; vec3 foil=vec3(0.80,0.82,0.86)*(e*0.95+0.05)*(0.5+0.5*ao);
 vec3 c=mix(film,foil,seal); c+=uGlow*pow(1.0-clamp(dot(N,V),0.0,1.0),3.0)*0.5;
 O=vec4(pow(aces(c*1.1),vec3(1.0/2.2)),k);
}`;
