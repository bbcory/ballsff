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
EYE0=np.array([.0315,.9430,.0585],F); EYE=EYE0+[0,UP,0]; ER=np.array([.0200,.0220,.0215],F)
def eyeball(p): return ell(p,EYE,ER)
def head(q):
    q=q-np.array([0,UP,0],F)
    d=ell(q,(0,.974,-.008),(.0720,.0690,.0850))
    d=add(d,box(q,(0,.925,.020),(.0560,.050,.052),.036),.045)                                  # the face, a soft block
    d=add(d,cone(q,(.0490,.9080,-.006),(.0230,.8790,.0480),.0165,.0165),.020)                  # jaw
    d=add(d,box(q,(0,.8760,.0600),(.0225,.0140,.0150),.0125),.016)                             # chin
    d=add(d,ell(q,(.0440,.9235,.0400),(.0190,.0150,.0210),turn(0,-20,24)),.022)                # cheekbone
    d=cut(d,ell(q,EYE0+[0,.001,.011],(.0262,.0215,.020)),.012)                                 # the hollow the eye sits in
    d=add(d,path(q,[(0,.9655,.0730),(.024,.9720,.0745),(.052,.9720,.0545)],[.0080,.0098,.0075]),.016) # brow
    n=path(q,[(0,.960,.0710),(0,.938,.0835),(0,.9230,.0935)],[.0078,.0088,.0118]); n=add(n,ell(q,(.0115,.9195,.0840),(.0088,.0080,.0105)),.007)
    d=add(d,n,.009)                                                                            # nose
    d=add(d,ell(q,(0,.8975,.0650),(.0300,.0170,.0190)),.016)                                   # round the mouth
    up=path(q,[(0,.9030,.0835),(.0075,.9046,.0828),(.0165,.9028,.0785),(.0265,.8996,.0705)],[.0046,.0052,.0040,.0018]); lo=path(q,[(0,.8922,.0830),(.0100,.8930,.0815),(.0190,.8958,.0765),(.0255,.8986,.0705)],[.0068,.0064,.0046,.0022])
    d=add(d,up,.003); d=add(d,lo,.003)
    e=ell(q,(.0740,.931,-.008),(.0085,.0215,.0150),turn(12,-22,-8)); e=cut(e,ell(q,(.0830,.9325,-.0035),(.0070,.0135,.0088),turn(12,-22,-8)),.004); d=add(d,e,.007)
    # lids: a thick upper one, a thin lower one, over the ball
    a=q-EYE0; upper=-(a[:,1]-.0092-.13*a[:,0]+7.*np.maximum(a[:,0]-.006,0)**2+3.*np.minimum(a[:,0]+.004,0)**2); lower=a[:,1]+.0128-4.0*a[:,0]**2
    lid=np.minimum(both(ell(q,EYE0,ER+.0036),upper,.003),both(ell(q,EYE0,ER+.0011),lower,.003)); d=add(d,lid,.004)
    return d
# ---- hand: a thick palm, four fat fingers a little curled, a fat thumb. [along, away from the thumb, out of the palm]
FING=[[[.0300,-.0250,.0120],[.0480,-.0420,.0250],[.0640,-.0490,.0370]],[[.0640,-.0205,.0030],[.0860,-.0225,.0090],[.1000,-.0230,.0240]],[[.0670,-.0010,.0030],[.0905,-.0005,.0095],[.1050,.0000,.0255]],[[.0640,.0180,.0030],[.0850,.0205,.0090],[.0985,.0215,.0235]],[[.0580,.0345,.0040],[.0740,.0390,.0095],[.0850,.0410,.0210]]]
FR=[.0115,.0104,.0108,.0104,.0094]
def hand(q):
    r=frame(AL,WD,OUT); d=box(q,hp(.036,.0055,-.0005),(.0300*HB,.0300*HB,.0150*HB),.0145*HB,r)
    d=add(d,cone(q,hp(.012,-.012,.004),hp(.034,-.026,.012),.0135*HB,.0120*HB),.012)
    for i,(f,rr) in enumerate(zip(FING,FR)):
        k=path(q,[hp(*f[0]),hp(*f[1]),hp(*f[2])],[rr*HB*1.04,rr*HB,rr*HB*.92]); d=add(d,k,.0075 if i else .012)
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
def jersey(p):
    q=mir(p); d=trunk(q)-.0085; loose=.004*np.clip((.70-q[:,1])/.08,0,1); d=d-loose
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
