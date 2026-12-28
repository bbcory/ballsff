# The arcade man, in clay. Big head, hands and shoes; wide shoulders, small waist. Same 25 joints as every recorded move.
import json,os,re
import numpy as np
from clay import *
HERE=os.path.dirname(os.path.abspath(__file__)); SRC=open(HERE+'/../../../src/components/rebuild/athlete/athlete-data.ts',encoding='utf-8').read()
BONES=re.findall(r'"(\w+)"',re.search(r'export const BONES = \[(.*?)\]',SRC).group(1)); JP=np.array(json.loads(re.search(r'JOINTS[^=]*= (\[\[.*?\]\]);',SRC,re.S).group(1)),F); J={n:JP[i] for i,n in enumerate(BONES)}
S,E,W_,G=J['armp'],J['forep'],J['handp'],J['fingp']
# his hand's own directions: along the fingers, away from the thumb, out of the palm
AL=unit(G-W_); OUT=unit(np.cross([0,0,1],AL)); 
WD=np.cross(AL,OUT)
if WD@np.array([-.40,.43,.81])>0: WD=-WD   # (the thumb is the other way)
if OUT@np.array([-1,0,0])<0: OUT=-OUT
HB=1.34
def hp(a,w,o): return W_+(AL*a+WD*w+OUT*o)*HB
mir=lambda p:np.concatenate([np.abs(p[:,:1]),p[:,1:]],1)
# ---- head (made round the old place, then set higher so there is a neck)
UP=.016
EYE0=np.array([.0312,.9430,.0572],F); EYE=EYE0+[0,UP,0]; ER=np.array([.0200,.0220,.0215],F)
def eyeball(p): return ell(p,EYE,ER)
def head(q):
    q=q-np.array([0,UP,0],F)
    d=ell(q,(0,.974,-.008),(.0720,.0690,.0850))
    d=add(d,box(q,(0,.925,.020),(.0560,.050,.052),.036),.045)                                  # the face, a soft block
    d=add(d,cone(q,(.0490,.9080,-.006),(.0230,.8790,.0480),.0165,.0165),.020)                  # jaw
    d=add(d,box(q,(0,.8760,.0600),(.0225,.0140,.0150),.0125),.016)                             # chin
    d=add(d,ell(q,(.0440,.9235,.0400),(.0190,.0150,.0210),turn(0,-20,24)),.022)                # cheekbone
    # the eye itself is painted (arcade.ts), so its place is one clean swell in a shallow hollow
    d=cut(d,ell(q,EYE0+[.001,.001,.0228],(.0290,.0215,.0190)),.020)
    d=add(d,ell(q,EYE0+[0,0,-.0035],(.0245,.0205,.0190)),.0090)
    d=add(d,path(q,[(0,.9660,.0725),(.024,.9725,.0742),(.052,.9705,.0545)],[.0080,.0100,.0070]),.014) # brow
    n=path(q,[(0,.958,.0720),(0,.938,.0835),(0,.9245,.0925)],[.0070,.0080,.0108]); n=add(n,ell(q,(.0100,.9205,.0845),(.0082,.0074,.0100)),.0075)
    d=add(d,n,.0110)                                                                           # nose
    d=cut(d,ell(q,(.0072,.9128,.0900),(.0042,.0030,.0055),turn(20,0,14)),.0022)                # nostril
    d=add(d,ell(q,(0,.8975,.0650),(.0290,.0170,.0180)),.018)                                   # round the mouth
    up=path(q,[(0,.9026,.0818),(.0070,.9036,.0812),(.0150,.9016,.0775),(.0235,.8990,.0715)],[.0040,.0044,.0036,.0018]); lo=path(q,[(0,.8932,.0815),(.0090,.8938,.0802),(.0170,.8962,.0760),(.0225,.8984,.0718)],[.0054,.0050,.0036,.0018])
    d=add(d,up,.0055); d=add(d,lo,.0055); d=cut(d,path(q,[(0,.8984,.0880),(.0120,.8988,.0858),(.0240,.8996,.0765)],[.0016,.0016,.0008]),.0030)
    e=ell(q,(.0740,.931,-.008),(.0085,.0215,.0150),turn(12,-22,-8)); e=cut(e,ell(q,(.0830,.9325,-.0035),(.0070,.0135,.0088),turn(12,-22,-8)),.004); d=add(d,e,.007)
    return d
# ---- hand: a thick palm, four fat fingers a little curled, a fat thumb. [along, away from the thumb, out of the palm]
FING=[[[.0300,-.0250,.0120],[.0480,-.0420,.0250],[.0640,-.0490,.0370]],[[.0640,-.0205,.0030],[.0860,-.0225,.0090],[.1000,-.0230,.0240]],[[.0670,-.0010,.0030],[.0905,-.0005,.0095],[.1050,.0000,.0255]],[[.0640,.0180,.0030],[.0850,.0205,.0090],[.0985,.0215,.0235]],[[.0580,.0345,.0040],[.0740,.0390,.0095],[.0850,.0410,.0210]]]
FR=[.0115,.0104,.0108,.0104,.0094]
# Near, four fingers one can count and a thumb of their own; far off (the light version) the old round hand.
FINE=True
def hand(q):
    r=frame(AL,WD,OUT); d=box(q,hp(.036,.0055,-.0005),(.0300*HB,.0300*HB,.0150*HB),.0145*HB,r)
    d=add(d,cone(q,hp(.012,-.012,.004),hp(.034,-.026,.012),.0135*HB,.0120*HB),.012)
    for i,(f,rr) in enumerate(zip(FING,FR)):
        if FINE and i: rr*=.82
        # (a knuckle a shade thicker than the finger, so it bends softly there)
        k=path(q,[hp(*f[0]),hp(*f[1]),hp(*f[2])],[rr*HB*1.04,rr*HB*(.96 if FINE else 1),rr*HB*.92],*([.003] if FINE else [])); d=add(d,k,(.0016 if i else .009) if FINE else (.0075 if i else .012))
    return d
def limbs(q):
    ua=E-S; fa=W_-E
    d=ell(q,S+[.006,-.002,-.001],(.051,.051,.048))                                            # shoulder
    d=add(d,cone(q,S+ua*.15,E,.0385,.0320),.020); d=add(d,ell(q,S+ua*.52+[.004,.006,.016],(.046,.031,.030),frame(unit(ua),unit(np.cross([0,0,1],ua)),np.cross(unit(ua),unit(np.cross([0,0,1],ua))))),.020)
    d=add(d,cone(q,E,E+fa*.30,.0330,.0415),.018); d=add(d,cone(q,E+fa*.30,W_+fa*.02,.0415,.0275),.030)
    d=add(d,hand(q),.016)
    T,K,A=J['thighp'],J['shinp'],J['footp']; sh=A-K
    l=cone(q,T,K,.066,.0455); l=add(l,ell(q,K+[0,.004,.012],(.036,.034,.034)),.025); l=add(l,cone(q,K,A,.0420,.0310),.025); l=add(l,ell(q,K+sh*.30+[.001,0,-.016],(.044,.072,.040),turn(-3,0,7)),.035)
    return d,l
def torso(q):
    d=ell(q,(0,.742,-.002),(.118,.088,.074)); d=add(d,ell(q,(.048,.765,.040),(.056,.040,.034)),.035); d=add(d,ell(q,(.078,.700,-.018),(.046,.085,.050)),.045)
    d=add(d,ell(q,(0,.640,-.002),(.083,.100,.060)),.055); d=add(d,ell(q,(0,.553,-.004),(.096,.060,.072)),.055)
    return d
def neck(q): return add(cone(q,(0,.80,-.012),(0,.915,-.012),.0540,.0465),cone(q,(.020,.848,-.018),(.098,.818,-.006),.030,.038),.030)
def body(p):
    q=mir(p); d=torso(q); a,l=limbs(q); d=add(d,neck(q),.045); d=add(d,a,.030); d=add(d,l,.030); return add(d,head(q),.012)

# ---- what he wears: closed shapes a little bigger than him, so an edge is thick and round
FT,TO=J['footp'],J['toep']
def trunk(q):
    d=torso(q); d=add(d,neck(q),.045); d=add(d,ell(q,S+[.004,-.004,-.001],(.047,.049,.046)),.030); return d
def jersey_out(q): return trunk(q)-.0085-.004*np.clip((.70-q[:,1])/.08,0,1)
def jersey(p):
    q=mir(p); d=jersey_out(q)
    d=both(d,.560-q[:,1],.004); d=both(d,q[:,1]-.872,.006)
    d=cut(d,ell(q,(0,.880,.030),(.0600,.0700,.0750)),.006); d=cut(d,ell(q,(0,.892,-.020),(.0600,.0550,.0700)),.006)
    return cut(d,ell(q,S+[.040,-.006,0],(.0600,.0830,.1200)),.006)
def band(p):
    q=mir(p); d=torso(q)-.0185; return both(d,np.abs(q[:,1]-.572)-.0135,.007)
def shorts(p):
    q=mir(p); T,K=J['thighp'],J['shinp']; h=torso(q)-.0135; h=both(h,q[:,1]-.572,.004)
    a=np.arctan2(q[:,2]-.004,q[:,0]-.078); y=np.clip((.52-q[:,1])/.16,0,1); f=.0030*y*np.sin(a*5+.6)+.0016*y*np.sin(a*9+2)
    ax=T+(K-T)*np.clip((T[1]-q[:,1])/(T[1]-K[1]),0,1)[:,None]; r=.0800+.0095*y; l=np.hypot((q[:,0]-ax[:,0]-.004)/1.0,(q[:,2]-ax[:,2])/1.04)-r-f; l=both(l,q[:,1]-.560,.02); l=both(l,.352+.006*np.cos(a)-q[:,1],.005)
    d=add(h,l,.030); gap=.0030+.0075*np.clip((.490-q[:,1])/.13,0,1)-q[:,0]; d=both(d,np.where(q[:,1]<.497,gap,gap-(q[:,1]-.497)*2.5),.007)
    hole=np.maximum(np.hypot(q[:,0]-ax[:,0]-.004,(q[:,2]-ax[:,2])/1.04)-r-f+.0075,q[:,1]-.395); return cut(d,hole,.004)
def shoe(p):
    q=mir(p); c=.1130
    sole=box(q,(c,.0190,.0430),(.0460,.0190,.1020),.0165); sole=add(sole,ell(q,(c,.034,.1190),(.0450,.0260,.0300)),.012); sole=cut(sole,box(q,(c,-.004,.055),(.0600,.0075,.0140),.004),.004)
    up=ell(q,(c,.0460,.0880),(.0420,.0370,.0540)); up=add(up,box(q,(c,.0540,.0060),(.0420,.0380,.0540),.034),.030); up=add(up,cone(q,(c-.001,.064,.052),(c-.0015,.112,.016),.0300,.0350),.025)
    up=add(up,cone(q,(c-.002,.070,-.006),(c-.0025,.112,-.006),.0440,.0465),.018); up=both(up,q[:,1]-.1230-.22*np.maximum(q[:,2]-.004,0)-.16*np.maximum(-.02-q[:,2],0),.010)
    up=add(up,box(q,(c-.001,.132,.0400),(.0190,.0170,.0075),.007,turn(-24)),.007)
    up=cut(up,cone(q,(c-.0025,.112,-.004),(c-.0025,.150,-.004),.0385,.0400),.006)
    return add(up,sole,.0035)
def sock(p):
    q=mir(p); K,A=J['shinp'],J['footp']; _,l=limbs(q); d=l-.0050; roll=np.abs(q[:,1]-.255)-.007; d=np.minimum(both(d,q[:,1]-.262,.003),both(d-.0022,roll,.003)); return both(d,.095-q[:,1],.004)
# ---- football
def fjersey_out(q):
    ua=unit(E-S); d=trunk(q)-.0145
    d=add(d,ell(q,(.050,.768,.034),(.066,.050,.046)),.030)                                     # chest plate
    cap=ell(q,(.1240,.8300,-.002),(.0790,.0540,.0730),turn(0,0,-22)); d=add(d,cap,.022); d=add(d,box(q,(.062,.848,-.008),(.060,.020,.052),.018,turn(0,0,-14)),.024)
    sl=cone(q,S+ua*.005,S+ua*.098,.0610,.0600); sl=both(sl,((q-S)@ua)-.092,.006); d=add(d,sl,.014)
    return d
def fjersey(p):
    q=mir(p); ua=unit(E-S); d=fjersey_out(q)
    arm=np.maximum(np.maximum(cone(q,S+ua*.04,E+ua*.05,.0480,.0480),((S+ua*.066)-q)@ua),-9); d=cut(d,arm,.004)
    d=both(d,.560-q[:,1],.004); d=cut(d,ell(q,(0,.892,.026),(.0590,.0560,.0700)),.007); return cut(d,ell(q,(0,.900,-.016),(.0590,.0500,.0680)),.007)
def fpants(p):
    q=mir(p); T,K=J['thighp'],J['shinp']; d=torso(q); _,l=limbs(q); d=add(d,l,.030)-.0095
    d=add(d,ell(q,K+[.001,.006,.040],(.0290,.0370,.0170)),.012); d=add(d,ell(q,(T+K)/2+[.012,.012,.052],(.0320,.0520,.0160)),.014)
    d=d+.0060*np.clip((q[:,1]-.556)/.012,0,1); d=both(d,q[:,1]-.578,.004); return both(d,.2560-q[:,1],.005)   # (its top goes in under the shirt)
HC=np.array([0,.9760,-.003],F); HR=np.array([.0985,.0960,.1080],F)
def helmet(p):
    q=mir(p); o=ell(q,HC,HR); o=add(o,box(q,(.0660,.9080,.0180),(.0260,.0400,.0520),.022,turn(0,8,-6)),.034); o=both(o,.8740-q[:,1]-.30*np.maximum(-q[:,2],0),.012)
    i=ell(q,HC-[0,.002,.001],HR-.0105); i=add(i,box(q,(.054,.900,.006),(.0250,.0520,.0620),.022),.030); o=cut(o,i,.004)
    o=cut(o,box(q,(0,.9240,.0980),(.0700,.0700,.0700),.030),.008); o=cut(o,cone(q,(.080,.944,-.012),(.130,.944,-.012),.0125,.0125),.004)
    return o
def ring(q,y0,y1,z,x,r,w=1.16,n=9):
    a=np.linspace(0,w,n); pts=[(x*np.sin(t),y0+(y1-y0)*(t/w)**2,.012+(z-.012)*np.cos(t)) for t in a]; return path(q,pts,[r]*n)
def cage(p):
    q=mir(p); r=.0043; d=ring(q,.9300,.9360,.1370,.0970,r); d=add(d,ring(q,.9040,.9130,.1420,.0950,r),.003); d=add(d,ring(q,.8780,.8900,.1380,.0910,r+.0006),.003)
    d=add(d,path(q,[(.0100,1.0060,.1040),(.0115,.9640,.1300),(.0125,.9300,.1370),(.0130,.9040,.1420),(.0125,.8780,.1380)],[r]*5),.003); return add(d,path(q,[(.0905,.9400,.0480),(.0905,.9130,.0500),(.0860,.8860,.0530)],[r]*3),.003)
def strap(p):
    q=mir(p); d=ell(q,(0,.8890,.0790),(.0245,.0150,.0110)); return add(d,path(q,[(.018,.890,.078),(.046,.900,.058),(.074,.916,.040)],[.0052,.0044,.0044]),.006)
def visor(p):
    q=mir(p); o=ell(q,(0,.960,-.002),(.0930,.1000,.1240)); d=np.maximum(o,-(o+.0085)); d=both(d,np.abs(q[:,1]-.9630)-.0270,.004); return both(d,.030-q[:,2],.004)
