/**
 * Cards 4: one program that puts every card together. The scene is a path-traced picture from
 * Blender; its light is split into what never changes and what the team colours add. This
 * program colours it, slides the window behind the front as the card tilts, moves the light
 * over the surfaces, and sets the number, skyline, name and small print on top, lit by
 * photographs of polished balls taken in the same studio.
 */
export const FX = { none: 0, chrome: 1, prism: 2, etch: 3, glass: 4, nebula: 5, gold: 6, molten: 7, apex: 8, black: 9, gem: 20, diamond: 21, eclipse: 22 } as const;

export const CARD4_UNIFORMS = ["uRes", "uTilt", "uTime", "uSweep", "uCard", "uArt", "uTeamArt", "uGeom", "uBalls", "uField", "uInk", "uLay", "uTeams", "uMade", "uGlow", "uInkC", "uAccent", "uTeam", "uTeam2", "uGeo", "uFx", "uCut", "uSheen", "uLv", "uLv2", "uFlash", "uBand"];

const NOISE = `float hash1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 hash2(vec2 p){float n=hash1(p);return vec2(n,hash1(p+n+17.1));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=0.5;}return s;}
vec4 vor(vec2 p){vec2 n=floor(p),f=fract(p);float a=8.0,b=8.0;vec2 id=n;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 o=hash2(n+g)*0.86+0.07;vec2 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=n+g;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),id);}
vec3 hsv(float h,float s,float v){vec3 p=abs(fract(vec3(h)+vec3(1.0,2.0/3.0,1.0/3.0))*6.0-3.0);return v*mix(vec3(1.0),clamp(p-1.0,0.0,1.0),s);}
`;
const TONE = `float lum(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
`;
/** The studio every card sits in: tall lamps left and right, a bar overhead, a soft wall behind you, a dark floor. */
const STUDIO = `float boxy(float x,float c,float w,float s){return smoothstep(w+s,w-s*0.5,abs(x-c));}
// The studio every card sits in: tall lamps left and right, a bar overhead, a soft wall behind you, a dark floor.
vec3 studio(vec3 r,float rough){
 float a=atan(r.x,max(r.z,0.02)), e=asin(clamp(r.y,-1.0,1.0)); float s=mix(0.05,0.60,rough), k=1.0/(1.0+rough*2.6);
 float l=boxy(a,-0.62,0.13,s)*boxy(e,0.15,0.95,0.3)*4.2*k+boxy(a,0.80,0.06,s)*boxy(e,0.0,1.0,0.3)*3.4*k+boxy(e,0.86,0.10,s)*boxy(a,0.0,1.1,0.4)*3.0*k;
 // the band of light that slides over flat parts as the card tilts
 float d=a*0.83+e*0.56; l+=exp(-(d-0.10)*(d-0.10)/mix(0.006,0.12,rough))*1.15*k+exp(-(d+0.30)*(d+0.30)/mix(0.0018,0.07,rough))*0.6*k;
 float wall=mix(0.02,0.25,smoothstep(-0.50,0.85,e+a*0.10))+0.10*smoothstep(0.35,-0.10,abs(e-0.05));
 return vec3(1.0,0.985,0.96)*(l+wall)+uGlow*0.10*smoothstep(0.1,-0.8,e);
}
`;

export const CARD4_FRAG = `#version 300 es
precision highp float; precision highp int;
out vec4 O;
uniform vec2 uRes,uTilt,uCard; uniform float uTime,uSweep,uSheen;
uniform sampler2D uArt,uTeamArt,uGeom,uBalls,uField,uInk;
uniform vec3 uLay; // the whole card's share of the picture, and the strip of its height the window picture covers
uniform int uTeams,uFx,uCut; uniform vec3 uMade; // which ball the number's face, its edge and the name are made of
uniform vec3 uGlow,uInkC,uAccent,uTeam,uTeam2; uniform vec3 uGeo; // number height, second shape's height, depth of the window
uniform vec4 uLv; uniform vec2 uLv2; uniform vec3 uFlash,uBand;
${NOISE}${TONE}${STUDIO}
vec3 un(vec3 e){e=min(e*e,vec3(0.93));return e/(1.0-e);}
vec3 art(vec2 q){vec3 c=un(texture(uArt,q).rgb);
 if(uTeams>0){float n=float(uTeams);vec2 k=vec2(clamp(q.x,0.002,0.998)/n,q.y);c+=un(vec3(texture(uTeamArt,k).r))*uTeam;if(uTeams>1)c+=un(vec3(texture(uTeamArt,k+vec2(0.5,0.0)).r))*uTeam2;}
 return c;}
vec3 whole(vec2 t){return art(vec2(t.x,min(t.y,0.9993)*uLay.x));}
vec3 window(vec2 t){return art(vec2(t.x,clamp((uLay.x+(t.y-uLay.y)*uLay.x),uLay.x+0.0007,0.9995)));}
vec3 geom(vec2 t){t=clamp(t,0.002,0.998);vec2 q=vec2(t.x/3.0,t.y);return vec3(texture(uGeom,q,1.0).r*2.0-1.0,texture(uGeom,q+vec2(1.0/3.0,0.0),1.0).r*2.0-1.0,smoothstep(0.04,0.96,texture(uGeom,q+vec2(2.0/3.0,0.0)).r));}
// what a polished surface leaning this way shows
vec3 ballAt(float k,vec2 n,float soft){float l=length(n);n*=min(1.0,0.80/max(l,0.001));vec2 c=vec2(mod(k,4.0),floor(k/4.0+0.01));return un(textureLod(uBalls,(c+0.5+vec2(n.x,-n.y)*0.485)/vec2(4.0,3.0),soft).rgb);}
vec3 ball(float k,vec2 n){return ballAt(k,n,1.0);}
float field(vec2 t,int ch){vec4 f=textureLod(uField,t,0.0);return ((ch==0?f.r:ch==1?f.g:f.b)-0.5)*80.0;}
vec2 slope(vec2 t,int ch){vec2 e=vec2(2.2)/uCard;return vec2(field(t+vec2(e.x,0.),ch)-field(t-vec2(e.x,0.),ch),field(t+vec2(0.,e.y),ch)-field(t-vec2(0.,e.y),ch))/4.4;}
// a chamfer round the edge of a raised letter
vec3 cut(vec2 t,int ch,float d,float w,float k){vec2 g=slope(t,ch);float in_=1.0-smoothstep(w*0.80,w,d);return normalize(vec3(-g.x*k*in_,g.y*k*in_,1.0));}

float bar(vec2 pc){float d=dot(pc,vec2(0.86,0.51))-(uTilt.x*0.95-uTilt.y*0.55)+0.36;return exp(-d*d/0.012)+0.45*exp(-(d-0.34)*(d-0.34)/0.0022);}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes; vec2 tc=vec2(uv.x,1.0-uv.y); float asp=uCard.y/uCard.x; vec2 pc=(uv-0.5)*vec2(1.0,asp); vec2 px=tc*uCard;
 vec3 V0=normalize(vec3(-pc*0.34,1.0)), V=normalize(vec3(uTilt*0.55-pc*0.34,1.0));
 vec2 pv=vec2(-uTilt.x,uTilt.y/asp)*uGeo.z;
 // the front, with the window sliding behind it
 vec3 g0=geom(tc); float F=g0.z; vec2 t=tc+pv*0.62*(1.0-F);
 vec3 col=whole(tc); float inside=1.0-F;
 if(inside>0.004&&tc.y>uLay.y&&tc.y<uLay.z){vec3 w=window(t);col=mix(max(col+inside*(w-window(tc)),0.0),w,smoothstep(0.80,0.97,inside));}
 vec3 g=F>0.5?g0:geom(t); vec3 N=normalize(vec3(g.xy,sqrt(max(0.05,1.0-dot(g.xy,g.xy)))));
 // the light moves: how much more, or less, each part would catch now than in the picture
 float s0=lum(studio(reflect(-V0,N),0.22)), s1=lum(studio(reflect(-V,N),0.22)); float mv=clamp((s1+0.16)/(s0+0.16),0.5,2.1);
 float bd=bar(pc+N.xy*0.22); col*=mix(1.0,mv,uSheen)*(1.0+bd*uSheen*0.85); if(uFx==7||uFx==8)col*=mix(1.0,uFx==8?0.34:0.50,inside);if(uFx==2||uFx==21)col*=mix(1.0,0.74,inside);float base=lum(col);
 if(uCard.x>uCard.y)col*=mix(1.0,mix(0.05,1.0,smoothstep(0.30,0.74,tc.x)),inside); // Moments: quiet behind the name
 if(uFx==7)col*=mix(vec3(0.42),vec3(1.0,0.66,0.42),inside);if(uFx==4)col*=mix(0.6,1.0,inside);
 vec2 cq=pc-vec2(0.0,0.14); float r=length(cq),ang=atan(cq.y,cq.x);
 // ---- what each finish does as it moves
 if(uFx==1){col+=hsv(fract(dot(pc,vec2(0.8,0.5))*1.6+N.x*0.5-uTilt.x*0.8),0.85,1.0)*(bd*0.8+0.10)*min(base,1.2)*0.55*(0.35+0.65*inside);}
 else if(uFx==2){float hue=fract(r*1.35+ang*0.159*2.0+dot(N.xy,vec2(0.55,0.4))-dot(uTilt,vec2(0.9,0.6)));float la=atan(-uTilt.y+0.35,uTilt.x+0.2)+1.2;float arm=0.35+0.65*pow(abs(cos(ang-la)),3.0);col=mix(col,hsv(hue,0.80,1.0)*(base*1.7+0.03),(0.30+0.55*arm)*(0.10+0.90*inside));}
 else if(uFx==3){col+=uGlow*bd*base*1.2*inside;}
 else if(uFx==4){vec2 sun=pc-vec2(0.06+uTilt.x*0.55,0.20+uTilt.y*0.45),was=pc-vec2(0.06,0.20);col*=mix(1.0,clamp((0.25+exp(-dot(sun,sun)*6.0))/(0.25+exp(-dot(was,was)*6.0)),0.55,1.9),inside);}
 else if(uFx==5){for(int i=0;i<2;i++){float s=22.0+float(i)*19.0;vec2 u=(pc-uTilt*(0.10+0.10*float(i)))*s;vec2 c=floor(u),w=fract(u)-0.5-(hash2(c+float(i))-0.5)*0.7;float on=step(0.90,hash1(c+float(i)*3.1)),tw=0.5+0.5*sin(uTime*(1.0+hash1(c)*3.0)+hash1(c+2.0)*20.0);col+=vec3(0.85,0.92,1.0)*on*tw*inside*(smoothstep(0.09,0.0,length(w))*1.6+smoothstep(0.02,0.0,min(abs(w.x),abs(w.y)))*smoothstep(0.42,0.0,length(w))*0.6);}}
 else if(uFx==6){vec2 c=floor(px/4.2);float on=step(0.955,hash1(c));col+=vec3(1.0,0.84,0.48)*on*pow(0.5+0.5*sin(hash1(c+3.0)*40.0+dot(uTilt,vec2(9.0,7.0))+dot(pc,vec2(5.0,3.0))),6.0)*(0.25+bd)*inside*0.9;}
 else if(uFx==7){float hot=smoothstep(0.12,0.9,col.r-col.b);float p=0.86+0.30*sin(uTime*1.6+fbm(pc*5.0)*12.0);col*=mix(1.0,p,hot);
  for(int i=0;i<2;i++){float k=float(i);vec2 e=vec2(tc.x*(15.0+k*9.0)+sin(uTime*0.7+tc.y*5.0+k)*0.4,tc.y*(20.0+k*11.0)+uTime*(0.8+k*0.5));vec2 c=floor(e);float eh=hash1(c+k*7.0);col+=vec3(1.0,0.42,0.08)*smoothstep(0.10,0.0,length(fract(e)-0.5-(hash2(c)-0.5)*0.6))*step(0.88,eh)*(0.5+0.5*sin(uTime*6.0+eh*40.0))*2.4*(0.15+0.85*inside);}}
 else if(uFx==8){float rot=uTime*0.20+uTilt.x*1.1;float gv=pow(0.5+0.5*sin((ang+rot)*5.0-log(max(r,0.02))*6.0),2.0);col=mix(col,hsv(fract(ang*0.318+rot*0.4-uTilt.y*0.5+r*0.8),0.72,1.0)*base*1.5,gv*0.50*inside);col+=vec3(1.0,0.88,0.6)*pow(0.5+0.5*sin(ang*14.0+uTime*0.3+sin(ang*5.0)*1.5),8.0)*exp(-r*3.0)*0.45*inside;}
 else if(uFx==20||uFx==21){float fl=pow(0.5+0.5*sin(dot(N.xy,vec2(11.0,8.0))+dot(pc,vec2(6.0,-9.0))+dot(uTilt,vec2(8.0,6.5))),12.0)*min(base*1.6,1.0);col+=(uFx==21?hsv(fract(dot(N.xy,vec2(1.9,1.3))+uTilt.x*1.4),0.70,1.0)*1.1:uGlow+0.35)*fl*inside*0.75;}
 else if(uFx==22){float fl=fbm(vec2(cos(ang),sin(ang))*3.0+vec2(uTime*0.07,-uTime*0.11)+r*2.6);col*=mix(1.0,0.55+1.05*fl,inside*smoothstep(0.24,0.31,r));}
 if(uFx==8||uFx==2)col/=1.0+0.75*max(lum(col)-0.45,0.0); // never so bright that the number drowns
 // ---- the city: a far row in the haze, a near one with its lights on
 vec2 tS=tc+pv*(0.921-uGeo.y); float second=uGeo.y; float win=inside;
 if(second>0.0&&uBand.y<0.5){
  vec2 q=vec2(1.0-fract(tS.x*0.86+0.31),tS.y+0.012);float far=smoothstep(-0.8,0.8,field(tc+pv*0.62+(q-tS),1));vec3 haze=mix(col*0.45,uGlow*(0.10+0.25*base),0.45);col=mix(col,haze,far*0.62*win);
  float dS=field(tS,1);float near=smoothstep(-0.8,0.8,dS)*win;vec3 wall=vec3(0.006,0.007,0.012)+uGlow*0.020;
  vec2 wc=tS*uCard/vec2(9.0,12.0);vec2 wi=floor(wc),wf=fract(wc);float lit=step(0.70,hash1(wi+7.3))*step(0.30,wf.x)*step(wf.x,0.74)*step(0.28,wf.y)*step(wf.y,0.72)*smoothstep(5.0,8.0,dS);
  wall+=mix(vec3(1.0,0.74,0.38),uGlow,0.25)*lit*(0.35+0.9*hash1(wi+1.7));wall+=(uGlow*0.8+0.12)*exp(-max(dS,0.0)/1.5)*0.55;col=mix(col,wall,near);
 }
 // ---- the number: its shadow, the light round it, its cut edge, its face
 vec2 tN=tc+pv*(0.921-uGeo.x); float dN=field(tN,0); vec2 sd=vec2(-0.016,-0.024/asp);
 float shade=smoothstep(-24.0,16.0,field(tN+sd,0))*0.72+smoothstep(-9.0,3.0,dN)*0.30+(uFx==7||uFx==8?smoothstep(-38.0,-2.0,dN)*0.40:0.0); col*=1.0-min(shade,0.86)*(F>0.5?0.55:1.0);
 col+=uGlow*exp(-max(-dN,0.0)/17.0)*0.085*step(dN,0.0);
 if(uBand.y>0.5&&second>0.0){float dT=field(tS,1);float a=smoothstep(-0.8,0.8,dT);col*=1.0-0.6*smoothstep(-16.0,8.0,field(tS+sd*0.6,1))*(1.0-a);vec3 n=cut(tS,1,dT,5.0,uCut==2&&uCard.x<uCard.y?0.12:0.40);vec3 c=ball(uCard.x>uCard.y?0.0:uMade.x>9.5?uMade.z:uMade.x,n.xy+uTilt*0.42+vec2((tS.x-0.5)*0.25,0.10));c=c*0.45+0.42*c/max(lum(c),0.10)*0.80;if(uMade.x<0.5&&uMade.y>1.5&&uMade.y<2.5&&uCard.x<uCard.y)c=ball(2.0,n.xy*0.5+vec2(0.0,0.25))*1.15;if(uBand.y>1.5){c=vec3(0.16,0.010,0.018)*(0.7+0.6*lum(c));col=mix(col,vec3(0.86),smoothstep(-9.0,-7.4,dT));}col=mix(col,c*(1.0+bar(vec2(tS.x-0.5,(0.5-tS.y)*asp))*0.5),a);}
 float w=uCut==1?21.0:uCut==2?(uCard.x>uCard.y?2.2:5.5):13.0; float a=smoothstep(-0.8,0.8,dN);
 if(a>0.0){
  vec3 n=cut(tN,0,dN,w,1.25); float face=smoothstep(w-1.6,w+0.6,dN); vec2 lean=uTilt*0.42+vec2((tN.x-0.5)*0.30,(uBand.z-tN.y)*1.25);
  if(uCut==1){vec2 fg=tN*uCard/64.0;vec2 fi=floor(fg),ff=fract(fg);float tri=step(ff.x+ff.y,1.0);lean+=(hash2(fi+vec2(tri*0.37,tri*0.11)+3.1)-0.5)*0.85*face;}
  vec3 e=ballAt(uMade.y,n.xy*0.95+uTilt*0.35,3.4), f=ball(uMade.x,lean);
  if(uMade.x<0.5&&uMade.y<1.5)e*=mix(vec3(0.42),uGlow,0.45); // plain white faces get a rim in the card's own colour
  if(uFx==2)f=mix(f,hsv(fract(tN.y*0.9+tN.x*0.5+dot(uTilt,vec2(0.7,0.5))),0.60,1.0)*lum(f)*1.5,0.45);
  if(uFx==1)f=mix(f,f*(uTeam*1.6+0.25),0.30*smoothstep(0.1,-0.35,lean.y));
  if(uMade.x>0.5)f*=0.80+0.55*smoothstep(0.10,0.80,lum(f)); // brighter lights: polished, not grey
  vec3 c=mix(e,f,face); c*=1.0-0.45*exp(-abs(dN-w)*0.55); // the fine dark line where the face meets the edge
  if(uFx==7)c+=vec3(1.0,0.28,0.03)*(1.0-face)*0.9*(0.7+0.3*sin(uTime*1.6));
  float glint=bar(vec2(tN.x-0.5,(0.5-tN.y)*asp));c*=1.0+glint*0.55;c+=c/max(max(c.r,max(c.g,c.b)),0.05)*glint*(0.10+0.25*(1.0-face));
  if(uBand.x>0.5){float by=tN.y*uCard.y;float s1=smoothstep(uBand.x-1.5,uBand.x+1.5,by)*(1.0-smoothstep(uBand.x+16.5,uBand.x+19.5,by)),s2=smoothstep(uBand.x+24.0,uBand.x+26.0,by)*(1.0-smoothstep(uBand.x+31.0,uBand.x+33.0,by));c=mix(c,uTeam*(0.45+0.6*lum(f)),s1*face);c=mix(c,vec3(0.85)*(0.35+0.5*lum(f)),s2*face);}
  col=mix(col,c,a);
 }
 // ---- set on the front: the name, the small print
 {float dM=field(tc,2);float k=smoothstep(-0.8,0.7,dM);col*=1.0-0.55*smoothstep(-12.0,6.0,field(tc+vec2(-0.004,-0.006/asp),2))*(1.0-k);
  vec3 n=cut(tc,2,dM,3.5,uCard.x>uCard.y?0.05:0.34);float ny=(uCard.x>uCard.y?0.71-tc.y:0.86-tc.y)*3.4;vec3 c=ball(uMade.z,n.xy+uTilt*0.42+vec2((tc.x-0.5)*0.25,clamp(ny,-0.55,0.55)));c=c*0.55+0.42*c/max(lum(c),0.10)*(0.62+0.30*(0.86-tc.y)*10.0*step(uCard.x,uCard.y));if(uFx==2||uFx==8)c=mix(c,hsv(fract(tc.x*1.1+uTilt.x*0.6),0.5,1.0)*lum(c)*1.4,0.4);col=mix(col,c*(1.0+bar(pc)*0.5),k);
  vec3 near=textureLod(uInk,tc,4.0).rgb;col*=1.0-0.62*smoothstep(0.0,0.22,max(near.r,max(near.g,near.b)))*F*(1.0-k); // the front is quieter under small print
  vec3 ink=texture(uInk,tc).rgb;vec3 st=mix(vec3(0.62),ball(uMade.z,uTilt*0.4+vec2(0.0,0.12)),0.35);st=st/max(lum(st),0.05)*0.62;col=mix(col,st,ink.r);col=mix(col,uInkC*0.92,ink.g);col=mix(col,uAccent*1.05,ink.b);}
 if(uFx==9){ // a border of set diamonds
  float bx=min(px.x,uCard.x-px.x),by=min(px.y,uCard.y-px.y),bd=min(bx,by);float inB=smoothstep(17.0,18.5,bd)*(1.0-smoothstep(34.0,35.5,bd));vec2 dg=(px-18.0)/16.06;vec2 dI=floor(dg),dF=fract(dg)-0.5;float dr=length(dF);float fa=floor(atan(dF.y,dF.x)/0.7854+0.5)*0.7854+hash1(dI)*6.28;vec3 Nd=dr<0.17?normalize(vec3(hash2(dI)-0.5,4.0)):normalize(vec3(cos(fa),sin(fa),1.7));float e=lum(studio(reflect(-V,Nd),0.03));vec3 dc=vec3(0.05,0.055,0.07)+vec3(1.0)*e*0.55+hsv(fract(hash1(dI+fa)+uTilt.x*1.7),0.8,1.0)*e*e*0.10;col=mix(col,vec3(0.30,0.19,0.06),inB);col=mix(col,dc,inB*smoothstep(0.48,0.42,dr));
 }
 if(uSweep>=0.0){float d=dot(pc,vec2(0.8,0.6))-(uSweep*2.6-1.3);col+=vec3(1.0,0.98,0.95)*(exp(-d*d/0.0035)*0.9+exp(-d*d/0.03)*0.24)*(0.30+0.9*min(lum(col),1.0));}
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
 col+=(hash1(floor(uv*uRes))-0.5)*0.004;
 O=vec4(pow(aces(max(col,0.0)),vec3(1.0/2.2)),1.0);
}`;

export const PACK4_UNIFORMS = ["uRes", "uTilt", "uTime", "uPlate", "uPrint", "uGlow"];
/** The sealed pack in the store: the wrapper's print carried by the simulated foil, in the same studio as the cards. */
export const PACK4_FRAG = `#version 300 es
precision highp float; out vec4 O;
uniform vec2 uRes,uTilt; uniform float uTime; uniform sampler2D uPlate,uPrint; uniform vec3 uGlow;
${TONE}
${STUDIO}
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
