# Puts the new athlete together (skin, eyes, lashes, simulated uniform, waistband, shoes), every face shape he can be blended
# into, at three levels of detail, and writes what the game loads: public/rebuild-data/hero/ and hero-data.ts.
# Run after cloth.py: blender -b --python pack.py        (TEX=0 leaves the pictures as they are)
import bpy, sys, os, numpy as np, json, hashlib, glob, time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import base as B
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from mathutils import Vector
T0=time.time(); NAMES=B.NAMES; ID=B.ID; TAU=2*np.pi; TEX=os.environ.get('TEX','1')!='0'
def say(*a): print('%4.0fs'%(time.time()-T0),*a,flush=True)
sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1)); unit=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
def move(*tw):
    """how far each point of the man goes for these MakeHuman targets"""
    keep=B.V.copy()
    for n,w in tw: B.both(n,w) if '@' in n else B.target(n,w)
    d=B.V-keep; B.V[:]=keep; return d
lip=np.linalg.norm(move(('mouth/mouth-upperlip-volume-incr',1),('mouth/mouth-lowerlip-volume-incr',1)),axis=1); lip/=lip.max()
B.face('a'); V=B.V; W=B.W; P=B.place(V,B._hw); dom=W.argmax(1)
tri=lambda f:[[f[0],f[1],f[2]],[f[0],f[2],f[3]]]
bodyT=np.array([t for k in B.bodyF for t in tri(B.F[k])]); bvh=BVHTree.FromPolygons([Vector(p) for p in P],bodyT.tolist())
def normals(X,T):
    n=np.zeros_like(X); c=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],c)
    return unit(n)
Nb=normals(P,bodyT); y=P[:,1]; head=(W[:,ID['head']]+W[:,ID['neck']])>.5
lipy=(y*lip)[W[:,ID['head']]>.5].sum()/lip[W[:,ID['head']]>.5].sum(); eyey=P[B.EY[0]][:,1].mean(); say('lips at',lipy,'eyes at',eyey)
def ear(x,y,z,k=1.): return np.where(np.abs(x)>.030,np.hypot((y-.9305)/(.0175*k),(z-.0165)/(.0125*k)),9.)   # under 1 = on the ear
# ---- the shapes a face can be blended into: name -> what the slider's two ends do
E='eyes/@-eye-'; BOTH={
 'jaw':([('chin/chin-width-decr',.9),('head/head-invertedtriangular',.35)],[('chin/chin-width-incr',1),('chin/chin-bones-incr',.5)]),
 'chin':([('chin/chin-height-decr',.9)],[('chin/chin-height-incr',.8)]),
 'chinp':([('chin/chin-prominent-decr',1)],[('chin/chin-prominent-incr',1)]),
 'cleft':([('chin/chin-cleft-decr',.6)],[('chin/chin-cleft-incr',1)]),
 'under':([('chin/chin-prognathism-decr',.7)],[('chin/chin-prognathism-incr',.7)]),
 'cheeks':([('cheek/@-cheek-volume-decr',1),('cheek/@-cheek-inner-decr',.5)],[('cheek/@-cheek-volume-incr',1),('cheek/@-cheek-inner-incr',.4)]),
 'bones':([('cheek/@-cheek-bones-decr',1)],[('cheek/@-cheek-bones-incr',.9)]),
 'bonesy':([('cheek/@-cheek-trans-down',.8)],[('cheek/@-cheek-trans-up',.8)]),
 'nose':([('nose/nose-scale-horiz-decr',.9),('nose/nose-nostrils-width-decr',.5)],[('nose/nose-scale-horiz-incr',.9),('nose/nose-nostrils-width-incr',.5)]),
 'bridge':([('nose/nose-scale-depth-decr',.8)],[('nose/nose-scale-depth-incr',.8)]),
 'nlen':([('nose/nose-scale-vert-decr',.8)],[('nose/nose-scale-vert-incr',.8)]),
 'ntip':([('nose/nose-point-down',.9)],[('nose/nose-point-up',.9)]),
 'nball':([('nose/nose-point-width-decr',1)],[('nose/nose-point-width-incr',1),('nose/nose-volume-incr',.4)]),
 'nhump':([('nose/nose-hump-decr',.8),('nose/nose-curve-concave',.4)],[('nose/nose-hump-incr',.9)]),
 'nroot':([('nose/nose-width1-decr',1),('nose/nose-width2-decr',.8)],[('nose/nose-width1-incr',1),('nose/nose-width2-incr',.8)]),
 'flare':([('nose/nose-flaring-decr',1)],[('nose/nose-flaring-incr',1)]),
 'brow':([('eyebrows/eyebrows-trans-backward',1),('forehead/forehead-nubian-decr',.4)],[('eyebrows/eyebrows-trans-forward',1)]),
 'browy':([('eyebrows/eyebrows-trans-down',.8)],[('eyebrows/eyebrows-trans-up',.8)]),
 'browa':([('eyebrows/eyebrows-angle-down',.9)],[('eyebrows/eyebrows-angle-up',.9)]),
 'eyes':([(E+'scale-decr',.7)],[(E+'scale-incr',.55)]),
 'gap':([(E+'trans-in',.8)],[(E+'trans-out',.8)]),
 'eyey':([(E+'trans-down',.6)],[(E+'trans-up',.6)]),
 'eyea':([(E+'corner2-down',1)],[(E+'corner2-up',1)]),
 'open':([(E+'height2-decr',.8),(E+'height1-decr',.4),(E+'height3-decr',.4)],[(E+'height2-incr',.6),(E+'height1-incr',.3)]),
 'lids':([(E+'eyefold-up',.8)],[(E+'eyefold-down',.8),(E+'eyefold-convex',.5)]),
 'bags':([(E+'bag-decr',.8)],[(E+'bag-incr',.9)]),
 'mouth':([('mouth/mouth-scale-horiz-decr',.8)],[('mouth/mouth-scale-horiz-incr',.8)]),
 'mouthy':([('mouth/mouth-trans-down',.6)],[('mouth/mouth-trans-up',.6)]),
 'lips':([('mouth/mouth-upperlip-volume-decr',.8),('mouth/mouth-lowerlip-volume-decr',.8),('mouth/mouth-upperlip-height-decr',.6),('mouth/mouth-lowerlip-height-decr',.6)],[('mouth/mouth-upperlip-volume-incr',.8),('mouth/mouth-lowerlip-volume-incr',.8),('mouth/mouth-upperlip-height-incr',.6),('mouth/mouth-lowerlip-height-incr',.6)]),
 'ulip':([('mouth/mouth-upperlip-height-decr',.9)],[('mouth/mouth-upperlip-height-incr',.9),('mouth/mouth-upperlip-volume-incr',.5)]),
 'bow':([('mouth/mouth-cupidsbow-decr',1)],[('mouth/mouth-cupidsbow-incr',1)]),
 'smile':([('mouth/mouth-angles-down',.8)],[('mouth/mouth-angles-up',.8)]),
 'fold':([('mouth/mouth-laugh-lines-out',.6)],[('mouth/mouth-laugh-lines-in',.9)]),
 'headw':([('head/head-scale-horiz-decr',.8)],[('head/head-scale-horiz-incr',.8)]),
 'headl':([('head/head-scale-vert-decr',.7)],[('head/head-scale-vert-incr',.7)]),
 'heft':([('head/head-fat-decr',.8)],[('head/head-fat-incr',.8)]),
 'age':([('head/head-age-decr',.8)],[('head/head-age-incr',1)]),
 'fore':([('forehead/forehead-scale-vert-decr',.8)],[('forehead/forehead-scale-vert-incr',.8)]),
 'slope':([('forehead/forehead-trans-backward',.8)],[('forehead/forehead-trans-forward',.8),('forehead/forehead-nubian-incr',.4)]),
 'temple':([('forehead/forehead-temple-decr',1)],[('forehead/forehead-temple-incr',1)]),
 'ears':([('ears/@-ear-rot-backward',.6),('ears/@-ear-wing-decr',.8)],[('ears/@-ear-rot-forward',.45),('ears/@-ear-wing-incr',.7)]),
 'earsz':([('ears/@-ear-scale-decr',.8)],[('ears/@-ear-scale-incr',.8)]),
 'lobe':([('ears/@-ear-lobe-decr',1)],[('ears/@-ear-lobe-incr',1)]),
}
ONE={'round':[('head/head-round',.8)],'square':[('head/head-square',.8)],'rect':[('head/head-rectangular',.8)],'diamond':[('head/head-diamond',.8)],'tri':[('head/head-triangular',.7)],'heart':[('head/head-invertedtriangular',.8)],'epi':[(E+'epicanthus-in',.9),(E+'eyefold-concave',.4)],
 'euro':[('macrodetails/caucasian-male-young',.55),('macrodetails/african-male-young',-.55)],'asia':[('macrodetails/asian-male-young',.8),('macrodetails/african-male-young',-.44),('macrodetails/caucasian-male-young',-.36)],'afro':[('macrodetails/african-male-young',.45),('macrodetails/caucasian-male-young',-.45)]}
# ---- and the shapes a body can be: flesh round the same bones
M_='macrodetails/universal-male-young-'; OFF=[(M_+'maxmuscle-averageweight',-.62),(M_+'maxmuscle-minweight',-.38)]; Q_='arms/@-upperarm-'; L_='legs/@-'
FLESH={'thin':OFF+[(M_+'averagemuscle-minweight',1)],'heavy':OFF+[(M_+'maxmuscle-maxweight',1)],'fat':OFF+[(M_+'averagemuscle-maxweight',1)],'soft':OFF+[(M_+'minmuscle-averageweight',1)],
 'belly':[('stomach/stomach-pregnant-incr',.75),('stomach/stomach-tone-decr',.6),('torso/measure-waist-circ-incr',.3)],
 'barrel':[('torso/torso-scale-depth-incr',.8),('torso/measure-bust-circ-incr',.5),('torso/measure-underbust-circ-incr',.4)],
 'taper':[('torso/torso-vshape-incr',.8),('torso/measure-waist-circ-decr',.8),('hip/hip-scale-horiz-decr',.4)],
 'pecs':[('torso/torso-muscle-pectoral-incr',1)],'lats':[('torso/torso-muscle-dorsi-incr',1)],'delts':[(Q_+'shoulder-muscle-incr',1),('torso/measure-shoulder-dist-incr',.4)],
 'arms':[(Q_+'muscle-incr',1),('arms/@-lowerarm-muscle-incr',.8)],'sticks':[(Q_+'muscle-decr',1),('arms/@-lowerarm-muscle-decr',.8),(Q_+'fat-decr',.5)],
 'thighs':[(L_+'upperleg-muscle-incr',1),(L_+'upperleg-fat-incr',.5)],'calves':[(L_+'lowerleg-muscle-incr',1)],'chicken':[(L_+'lowerleg-muscle-decr',1),(L_+'lowerleg-scale-horiz-decr',.4),(L_+'lowerleg-scale-depth-decr',.4),(L_+'upperleg-muscle-decr',.5)],
 'seat':[('buttocks/buttocks-volume-incr',1),('hip/hip-scale-depth-incr',.4),('hip/hip-scale-horiz-incr',.5)]}
JV={'hips':'pelvis','spine':'spine-4','chest':'spine-2','neck':'neck','head':'head'}
for a_,b_ in(('p','l'),('n','r')): JV.update({'clav'+a_:b_+'-clavicle','arm'+a_:b_+'-shoulder','fore'+a_:b_+'-elbow','twist'+a_:b_+'-elbow','hand'+a_:b_+'-hand','fing'+a_:b_+'-finger-3-1','thigh'+a_:b_+'-upper-leg','shin'+a_:b_+'-knee','foot'+a_:b_+'-ankle','toe'+a_:b_+'-foot-1'})
def flesh(tw):
    d=move(*tw); jd=np.array([d[list(B.Gv['joint-'+JV[n]])].mean(0) for n in NAMES]); d=(d-W@jd)/B.H; d*=(1-np.clip(B._hw,0,1))[:,None]; f=np.isin(dom,[ID[k] for k in('handp','handn','fingp','fingn','footp','footn','toep','toen')]); d[f]*=.25; return d
SHAPES=[]
for k,(a,b) in BOTH.items(): SHAPES+=[(k+'-',a),(k+'+',b)]
SHAPES+=[(k,v) for k,v in ONE.items()]
A=B.SRC+'/assets/'; LASH='eyelashes01'
def lashes():
    X,f,ft,vt,w=B.fit(A+f'eyelashes/{LASH}/{LASH}.mhclo'); return X,f,ft,vt,w
def balls(P,R,S):
    """true balls looking ahead; uv = the picture of an eye from the front"""
    XX=[];NN=[];UU=[];TT=[]
    for e in B.EY:
        c=(P[e].max(0)+P[e].min(0))/2; r=np.ptp(P[e],axis=0)[:2].mean()/2*.995; o=sum(map(len,XX)); L=[];U=[]
        for i in range(R+1):
            th=(i/R)**1.15*np.pi*.62
            for j in range(S):
                a=j/S*TAU; d=np.array([np.sin(th)*np.cos(a),np.sin(th)*np.sin(a),np.cos(th)]); L.append(c+d*r*(1+.035*np.exp(-(th/.42)**4))); U.append([.5+.5*th/(np.pi*.62)*np.cos(a),.5+.5*th/(np.pi*.62)*np.sin(a)])
        L=np.array(L); XX.append(L); NN.append(unit(L-c)); UU.append(np.array(U))
        for i in range(R):
            for j in range(S): a_,b_,c_,d_=o+i*S+j,o+i*S+(j+1)%S,o+(i+1)*S+(j+1)%S,o+(i+1)*S+j; TT+=[[a_,d_,c_]]+([[a_,c_,b_]] if i else [])
    X=np.concatenate(XX); N=np.concatenate(NN); TT=np.array(TT); g=np.cross(X[TT[:,1]]-X[TT[:,0]],X[TT[:,2]]-X[TT[:,0]])
    return X,(TT[:,::-1] if (g*N[TT[:,0]]).sum()<0 else TT),N,np.concatenate(UU)
lashX,lashF,lashFT,lashVT,lashW=lashes(); EYES=[(11,20),(7,12),(4,8)]; ball0=[balls(P,*q) for q in EYES]
MOVE=[]; base_=(W[:,ID['neck']]>.5)&(P[:,1]>.85)&(P[:,1]<.872)
for n,tw in SHAPES:
    keep=V.copy(); d=move(*tw)
    if n in('euro','asia','afro'): d-=d[base_].mean(0)   # those move the whole man: only the head's own shape is wanted
    d*=sm(B._hw[:,None]*1.4); V+=d; P2=B.place(V,B._hw); lx=lashes()[0]; MOVE.append((n,P2-P,lx-lashX,[balls(P2,*q)[0]-b[0] for q,b in zip(EYES,ball0)])); V[:]=keep
say(len(MOVE),'face shapes')
FL={k:flesh(v) for k,v in FLESH.items()}; say(len(FL),'body shapes',{k:round(float(np.abs(d).max()),3) for k,d in FL.items()})
use_=np.array(sorted({i for k in B.bodyF for i in B.F[k]})); kb=KDTree(len(use_)); [kb.insert(Vector(P[i]),int(i)) for i in use_]; kb.balance()
def ride(X,legs=False):
    """what lies over him goes where the flesh under it goes"""
    ix=[];wx=[]
    for p in X:
        near=[q for q in kb.find_n(Vector(p),24) if not(legs and p[1]<.47 and q[0][0]*p[0]<0)][:12]; w=np.array([1/(q[2]+.006)**2 for q in near]); ix.append([q[1] for q in near]+[near[0][1]]*(12-len(near))); wx.append(np.r_[w/w.sum(),np.zeros(12-len(near))])
    ix=np.array(ix); wx=np.array(wx)[...,None]; return {k:(d[ix]*wx).sum(1) for k,d in FL.items()}
def waist(X):
    """an athlete's waist: in from the ribs, out again over the hips"""
    k=np.interp(X[:,1],[.50,.545,.585,.64,.72],[1,.955,.895,.915,1]); return X*np.stack([k,np.ones(len(X)),.5+.5*k],1)
# ---- skin that shows
def showing(f):
    ys=P[f][:,1]; d=dom[f]; c=P[f].mean(0)
    if ys.max()<.080: return False
    if ys.min()>.372 and ys.max()<.62 and np.isin(d,[ID[k] for k in('hips','spine','thighp','thighn')]).all(): return False
    if ys.max()<.725 and ys.min()>.55 and np.isin(d,[ID[k] for k in('hips','spine','chest')]).all(): return False
    if .725<=c[1]<.775 and abs(c[0])<.062 and np.isin(d,[ID['chest'],ID['spine']]).all(): return False
    return True
def buried(f):
    c=P[f].mean(0)
    if abs(c[1]-lipy)>.022 or abs(c[0])>.024 or c[2]<0 or not head[f].all(): return False
    n=np.cross(P[f[2]]-P[f[0]],P[f[3]]-P[f[1]]); n/=max(np.linalg.norm(n),1e-12); out=0
    for d in ([0,0,1],[.35,.1,.93],[-.35,.1,.93],[0,.45,.89],[0,-.45,.89]): out+=bvh.ray_cast(Vector(c+np.array(d)*.0006+n*.0002),Vector(d),.2)[0] is None
    return out==0
ks=[k for k in B.bodyF if showing(B.F[k]) and not buried(B.F[k])]
FINE={}
def fine(name,X,T,N,L,Wt,a=None,b=None,D=None,keep=None):
    n=len(X); FINE[name]=dict(X=np.asarray(X,float),T=np.asarray(T,int),N=np.asarray(N,float),L=np.asarray(L,float).reshape(-1,3,2),W=np.asarray(Wt,float),a=np.zeros(n) if a is None else a,b=np.zeros(n) if b is None else b,D=D or {},keep=keep)
use=np.array(sorted({i for k in ks for i in B.F[k]})); to=-np.ones(len(P),int); to[use]=np.arange(len(use))
Ts=[];Ls=[]
for k in ks:
    f,t=B.F[k],B.FT[k]
    for q in((0,1,2),(0,2,3)): Ts.append([to[f[j]] for j in q]); Ls.append([B.VT[t[j]] for j in q])
earness=np.clip((1.45-ear(P[:,0],P[:,1],P[:,2]))/.9,0,1)*head
fine('skin',P[use],Ts,Nb[use],Ls,W[use],np.clip(lip,0,1)[use],earness[use],{**{n:d[use] for n,d,_,_ in MOVE},**{n:d[use] for n,d in FL.items()}},np.clip(B._hw[use],0,1)*np.where(P[use][:,2]>.03,.9,.3))
hd=np.zeros((1,25)); hd[0,ID['head']]=1
Lt=[];LL=[]
for f,t in zip(lashF,lashFT):
    for q in(((0,1,2),(0,2,3)) if len(f)==4 else ((0,1,2),)): Lt.append([f[j] for j in q]); LL.append([lashVT[t[j]] for j in q])
fine('cards',lashX,Lt,np.array([np.array(bvh.find_nearest(Vector(p))[1]) for p in lashX]),LL,lashW,None,None,{n:d for n,_,d,_ in MOVE})
# ---- uniform
C=np.load(B.SRC+'/work/cloth.npz')
def follow(name,X,T,W,R):
    """which joints the cloth goes with: each leg of the shorts its own, the armholes mostly the chest, no sudden changes"""
    X=X.copy();T=T.copy();W=W.copy();R=R.copy()
    if name=='shorts':
        c=X[T].mean(1); low=c[:,1]<.485; right=low&(c[:,0]<0); left=low&(c[:,0]>=0); both_=np.intersect1d(T[right],T[left]); m=np.arange(len(X)); m[both_]=len(X)+np.arange(len(both_)); T[right]=m[T[right]]; X=np.concatenate([X,X[both_]]); W=np.concatenate([W,W[both_]]); R=np.concatenate([R,R[both_]])
        side=np.zeros(len(X)); side[T[left]]=1; side[T[right]]=-1; t=sm((.478-X[:,1])/.035)
        for j in('thigh','shin'):
            p_,n_=ID[j+'p'],ID[j+'n']
            for sg,own,oth in((1,p_,n_),(-1,n_,p_)): i=side==sg; mv=W[i,oth]*t[i]; W[i,oth]-=mv; W[i,own]+=mv
    else:
        for q in 'pn': a=ID['arm'+q]; mv=W[:,a]*.5; W[:,a]-=mv; W[:,ID['chest']]+=mv
    E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); n=np.zeros(len(X)); np.add.at(n,E[:,0],1); np.add.at(n,E[:,1],1)
    for _ in range(14):
        a=np.zeros_like(W); np.add.at(a,E[:,0],W[E[:,1]]); np.add.at(a,E[:,1],W[E[:,0]]); W=.4*W+.6*a/np.maximum(n,1)[:,None]
    return X,T,W/W.sum(1,keepdims=True),R
def even(X,T,rim,rounds,reach):
    """smooths an open edge, and the cloth just inside follows"""
    nb={}; near={}
    for a,b in rim: nb.setdefault(a,[]).append(b); nb.setdefault(b,[]).append(a)
    for a,b in np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0): near.setdefault(a,[]).append(b); near.setdefault(b,[]).append(a)
    X0=X.copy()
    for _ in range(rounds):
        Y=X.copy()
        for i,l in nb.items():
            if len(l)==2: Y[i]=.5*X[i]+.25*(X[l[0]]+X[l[1]])
        X=Y
    mv=X-X0; ring=set(nb)
    for _ in range(reach):
        nxt={j for i in ring for j in near[i]}-ring
        for j in nxt: mv[j]=np.mean([mv[i] for i in near[j] if i in ring],0)*.8
        ring|=nxt
    X=X0+mv
    for i in ring:
        l,n_,k_,d_=bvh.find_nearest(Vector(X[i])); g_=(X[i]-np.array(l))@np.array(n_)
        if g_<.0030: X[i]+=np.array(n_)*(.0030-g_)
    return X
for name in('jersey','shorts'):
    X,T,Wc,R=follow(name,C[name+'_X'],C[name+'_T'],C[name+'_W'],C[name+'_R'])
    if name=='jersey': T=T[X[T][:,:,1].max(1)>.578]
    E_=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1); u_,c_=np.unique(E_,axis=0,return_counts=True); rim=u_[c_==1]
    rim=rim[X[rim][:,:,1].min(1)>.62] if name=='jersey' else rim[R[rim][:,:,1].max(1)<R[:,1].min()+.012]
    X=even(X,T,rim,60 if name=='jersey' else 24,5)
    if name=='jersey': X=X-normals(X,T)*(.0026*sm((.606-X[:,1])/.012))[:,None]   # tucked in: inside the waistband
    kd=KDTree(len(rim)*5); q=0
    for a_,b_ in rim:
        for t_ in (0,.2,.4,.6,.8): kd.insert(Vector(X[a_]*(1-t_)+X[b_]*t_),q); q+=1
    kd.balance(); edge=np.clip(np.array([kd.find(Vector(p))[2] for p in X])/.03,0,1)
    X=waist(X)
    # its place in the print: round him and up, from before the folds, so letters are straight and then fold with the cloth
    u=np.arctan2(R[:,2],-R[:,0])/TAU%1; ys=R[:,1]; old=C[name+'_L'].reshape(-1,2); oy=C[name+'_R'][C[name+'_T'].ravel()][:,1]; fitv=np.polyfit(oy,old[:,1],1); v=np.polyval(fitv,ys); print(name,'v =',fitv)
    L=np.stack([u[T],v[T]],2); wrap=np.ptp(L[:,:,0],axis=1)>.5; L[:,:,0]+=wrap[:,None]*(L[:,:,0]<.5)
    # how far from the side seam: 0.5 = on it
    zc=np.interp(ys,[.33,.45,.55,.62,.75],[.012,.004,-.004,-.006,-.012]); side=np.clip(.5+(R[:,2]-zc)/.10,0,1); inner=np.abs(R[:,0])<np.interp(ys,[.33,.48,.56,.8],[.075,.055,.03,.03]); side=np.where(inner,np.where(R[:,2]>zc,1,0),side)
    fine(name,X,T,normals(X,T),L,Wc,edge,side,ride(X,name=='shorts'),.88*sm((X[:,1]-.77)/.02) if name=='jersey' else .8*sm((.352-X[:,1])/.012))
# ---- football: jersey and pants over pads (suit.py)
if os.path.exists(B.SRC+'/work/suit.npz'):
    F_=np.load(B.SRC+'/work/suit.npz')
    for name in('fjersey','fpants'):
        X,T,Wc,R=F_[name+'_X'],F_[name+'_T'],F_[name+'_W'].copy(),F_[name+'_R']; E_=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); n=np.zeros(len(X)); np.add.at(n,E_[:,0],1); np.add.at(n,E_[:,1],1)
        for _ in range(8):
            a=np.zeros_like(Wc); np.add.at(a,E_[:,0],Wc[E_[:,1]]); np.add.at(a,E_[:,1],Wc[E_[:,0]]); Wc=.5*Wc+.5*a/np.maximum(n,1)[:,None]
        Wc/=Wc.sum(1,keepdims=True); Y=X.copy()
        for _ in range(3):   # the finest crumple smoothed out, the folds kept
            a=np.zeros_like(Y); np.add.at(a,E_[:,0],Y[E_[:,1]]); np.add.at(a,E_[:,1],Y[E_[:,0]]); Y=.55*Y+.45*a/np.maximum(n,1)[:,None]
        X=Y; q_,c_=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0,return_counts=True); rim=q_[c_==1]; rim=rim[R[rim][:,:,1].min(1)>.63] if name=='fjersey' else rim[R[rim][:,:,1].max(1)<.29]
        kd=KDTree(len(rim)*5); q=0
        for a_,b_ in rim:
            for t_ in (0,.2,.4,.6,.8): kd.insert(Vector(X[a_]*(1-t_)+X[b_]*t_),q); q+=1
        kd.balance(); edge=np.clip(np.array([kd.find(Vector(p))[2] for p in X])/.03,0,1); ys=R[:,1]; u=np.arctan2(R[:,2],-R[:,0])/TAU%1; v=(ys-.585)/.295 if name=='fjersey' else (ys-.26)/.345
        L=np.stack([u[T],v[T]],2); wrap=np.ptp(L[:,:,0],axis=1)>.5; L[:,:,0]+=wrap[:,None]*(L[:,:,0]<.5)
        if name=='fpants': zc=np.interp(ys,[.26,.45,.6],[.012,.004,-.002]); side=np.clip(.5+(R[:,2]-zc)/.10,0,1); inner=np.abs(R[:,0])<np.interp(ys,[.26,.48,.56],[.092,.075,.04]); side=np.where(inner,np.where(R[:,2]>zc,1,0),side)
        else: side=np.ones(len(X))
        fine(name,X,T,normals(X,T),L,Wc,edge,side,ride(X,name=='fpants'),.8*(1-sm((edge*.03-.004)/.01)))
# waistband
ang=np.arange(49)/48*TAU; allc=np.concatenate([C['jersey_X'],C['shorts_X']]); ca=np.arctan2(allc[:,2],allc[:,0])%TAU; cr=np.hypot(allc[:,0],allc[:,2])
yy=[.556,.558,.569,.582,.594,.596]; add=[-.002,.0036,.0050,.0054,.0050,-.004]; m=(allc[:,1]>.554)&(allc[:,1]<.596); rad=np.array([cr[m&(np.abs((ca-a+np.pi)%TAU-np.pi)<.10)].max() for a in ang]); r0=np.r_[rad[:-1]]
for _ in range(3): r0=sum(np.roll(r0,s)*q for s,q in zip(range(-2,3),np.array([1,2,3,2,1])/9))
r0=np.maximum(r0,rad[:-1]*.985); r0=np.r_[r0,r0[:1]]
def band(st):
    j_=np.arange(0,49,st); a=ang[j_]; r=r0[j_]; k=len(j_); X=np.concatenate([np.stack([np.cos(a)*(r+d),np.full(k,h),np.sin(a)*(r+d)],1) for h,d in zip(yy,add)]); T=[]
    for i in range(len(yy)-1):
        for j in range(k-1): a_,b_,c_,d_=i*k+j,i*k+j+1,(i+1)*k+j+1,(i+1)*k+j; T+=[[a_,c_,b_],[a_,d_,c_]]
    N=unit(np.stack([np.tile(np.cos(a),len(yy)),np.repeat([-.8,-.3,0,0,.3,.8],k),np.tile(np.sin(a),len(yy))],1)); w=np.zeros((len(X),25)); w[:,ID['hips']]=.75; w[:,ID['spine']]=.25
    X=waist(X)
    return X,np.array(T),N,np.stack([np.tile(a/TAU,len(yy)),np.repeat(np.linspace(0,1,len(yy)),k)],1),w
# shoes and socks: MakeHuman's running shoe, shape only (its picture has brand marks: we paint our own)
SX,sf,sft,svt,_=B.fit(A+'clothes/shoes05/shoes05.mhclo'); low=SX[:,1].min(); SX=SX-[0,low,0]*np.clip(1-SX[:,1:2]/.08,0,1); sT=np.array([[f[j] for j in q] for f in sf for q in((0,1,2),(0,2,3))[:len(f)-2]]); sL=np.array([[svt[t[j]] for j in q] for t in sft for q in((0,1,2),(0,2,3))[:len(t)-2]])
for i in range(len(SX)):   # the sock goes round the leg, not through it
    if SX[i,1]>.078:
        l_,n_,k_,d_=bvh.find_nearest(Vector(SX[i])); g_=(SX[i]-np.array(l_))@np.array(n_); SX[i]+=np.array(n_)*max(0,.0026-g_)
SX=np.stack([np.sign(SX[:,0])*.111+(SX[:,0]-np.sign(SX[:,0])*.111)*.95,SX[:,1],.012+(SX[:,2]-.012)*(1-.075*sm((.075-SX[:,1])/.03))],1)
Ws=np.zeros((len(SX),25)); shin_=sm((SX[:,1]-.034-np.maximum(0,SX[:,2]-.02)*.8)/.062); toe_=sm((SX[:,2]-.066)/.034)*(1-shin_)
for sg,q in((1,'p'),(-1,'n')):
    i=(SX[:,0]*sg)>0; Ws[i,ID['shin'+q]]=shin_[i]; Ws[i,ID['toe'+q]]=toe_[i]; Ws[i,ID['foot'+q]]=(1-shin_-toe_)[i]
fine('shoes',SX,sT,normals(SX,sT),sL,Ws,np.ones(len(SX)),np.ones(len(SX)))
# ---- how open each corner is to the light
bx=band(1); off=0; ax=[];at=[]
for X,T in[(FINE[k]['X'],FINE[k]['T']) for k in('skin','jersey','shorts','shoes')]+[(bx[0],bx[1]),(ball0[0][0],ball0[0][1])]: ax.append(X); at.append(T+off); off+=len(X)
allv=BVHTree.FromPolygons([Vector(p) for p in np.concatenate(ax)],np.concatenate(at).tolist()); D_=unit(np.random.default_rng(3).normal(size=(32,3)))
def open_(X,N):
    ao=np.ones(len(X))
    for i,(x,n) in enumerate(zip(X,N)):
        c=D_@n; s=q=0; o=Vector(x+n*.0012)
        for d,k in zip(D_,c):
            if k<0: d=-d; k=-k
            if k<.08: continue
            h=allv.ray_cast(o,Vector(d),.12)[3]; q+=k; s+=k*(1 if h is None else min(1,(h/.12)*1.2)*.9)
        ao[i]=s/max(q,1e-6)
    return ao
for k,p in FINE.items(): p['ao']=np.ones(len(p['X'])) if k=='cards' else open_(p['X'],p['N'])
say('shade')
# ---- thinning: joints ride along; print, shade, folds and face shapes are read back off the fine one
def thin(p,ratio,care=2.2):
    X,T,L=p['X'],p['T'],p['L']
    if ratio>=1: Q=X;QT=T;QL=L;QW=p['W'];src=None
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('c'); me.from_pydata((X*10).tolist(),[],T.tolist()); u=me.uv_layers.new(name='uv'); u.data.foreach_set('uv',L.reshape(-1,2).astype(np.float32).ravel()); me.update(); ob=bpy.data.objects.new('c',me); bpy.context.collection.objects.link(ob)
        for j in range(25):
            g=ob.vertex_groups.new(name=str(j))
            for i in np.nonzero(p['W'][:,j]>.004)[0]: g.add([int(i)],float(p['W'][i,j]),'REPLACE')
        d=ob.modifiers.new('d','DECIMATE'); d.ratio=ratio
        if p['keep'] is not None:
            g=ob.vertex_groups.new(name='keep'); [g.add([int(i)],float(w),'REPLACE') for i,w in enumerate(p['keep']) if w>.01]; d.vertex_group='keep'; d.invert_vertex_group=True; d.vertex_group_factor=care
        m=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); Q=np.array([v.co[:] for v in m.vertices])/10; uv=np.zeros(len(m.loops)*2); m.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); QT=np.array([t.vertices[:] for t in m.loop_triangles]); QL=uv[np.array([t.loops[:] for t in m.loop_triangles])]
        QW=np.zeros((len(Q),25))
        for i,v in enumerate(m.vertices):
            for g in v.groups:
                if g.group<25: QW[i,g.group]=g.weight
        QW/=np.maximum(QW.sum(1,keepdims=True),1e-9); tv=BVHTree.FromPolygons([Vector(v) for v in X],T.tolist()); Qn=normals(Q,QT); fn=unit(np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])); Wt=p['W'][T].mean(1); src=[];near=[]
        for x,n,w in zip(Q,Qn,QW):
            got=tv.find_nearest_range(Vector(x),.006) or [tv.find_nearest(Vector(x))]; got.sort(key=lambda g:g[3]-.004*float(fn[g[2]]@n)+.010*float(np.abs(Wt[g[2]]-w).sum())); near.append(got[:14])
        def bary(k,l): t=X[T[k]]; w=1/(np.linalg.norm(t-np.array(l),axis=1)+1e-6); return w/w.sum()
        src=[(T[g[0][2]],bary(g[0][2],g[0][0])) for g in near]
        for a in range(len(QT)):
            for b in range(3):
                best=None
                for g in near[QT[a,b]]:
                    c=bary(g[2],g[0])@L[g[2]]; e=np.abs(c-QL[a,b]).max()+g[3]*2
                    if best is None or e<best[0]: best=(e,c)
                if best[0]<.05: QL[a,b]=best[1]
    pull=(lambda a:a) if src is None else (lambda a:np.array([w@a[t] for t,w in src]))
    N=unit(pull(p['N'])); att={k:pull(p[k]) for k in('ao','a','b')}; D={k:pull(d) for k,d in p['D'].items()}
    mm={};I=[];U=[];To=[]
    for t,l in zip(QT,QL):
        r=[]
        for vi,uv_ in zip(t,l):
            key=(vi,round(float(uv_[0]),3),round(float(uv_[1]),3))
            if key not in mm: mm[key]=len(I); I.append(vi); U.append(uv_)
            r.append(mm[key])
        To.append(r)
    I=np.array(I); To=np.array(To); g=np.cross(Q[I][To[:,1]]-Q[I][To[:,0]],Q[I][To[:,2]]-Q[I][To[:,0]])
    if (g*N[I][To[:,0]]).sum()<0: To=To[:,::-1]
    return dict(X=Q[I],T=To,N=N[I],UV=np.array(U),W=QW[I],D={k:d[I] for k,d in D.items()},**{k:a[I] for k,a in att.items()})
CARDS=['short02','short04','ponytail01','long01','short01']
def hairpiece(i,n):
    X,f,ft,vt,w=B.fit(A+f'hair/{n}/{n}.mhclo'); T=[];L=[]
    for q,t in zip(f,ft):
        for j in((0,1,2),(0,2,3))[:len(q)-2]: T.append([q[k] for k in j]); L.append([(np.clip(vt[t[k]],.002,.998)+[i%3,i//3])/[3,2] for k in j])
    T=np.array(T); L=np.array(L)
    if n=='long01': ok=X[T][:,:,1].min(1)>.795; T,L=T[ok],L[ok]
    N=normals(X,T); d=X-np.array([0,.93,.01]); N=unit(N*np.sign((N*d).sum(1,keepdims=True)+1e-9)*.6+unit(d)*.6)
    low=sm((.872-X[:,1])/.05)*.7; w=np.zeros((len(X),25)); w[:,ID['head']]=1-low; w[:,ID['chest']]=low; print(n,len(T)); fine('h_'+n,X,T,N,L,w); FINE['h_'+n]['ao']=np.clip(.45+.55*sm((np.linalg.norm(d,axis=1)-.045)/.02),0,1)
for i,n in enumerate(CARDS): hairpiece(i,n)
WANT={'fjersey':(9000,2100,900),'fpants':(6000,1500,640),'skin':(1,6200,2500),'jersey':(9000,2100,820),'shorts':(9000,1700,700),'shoes':(1,1300,420)}   # triangles
OUT=B.HERE+'/../../../public/rebuild-data/hero/'; os.makedirs(OUT,exist_ok=True); META=[]
[os.remove(f) for f in glob.glob(OUT+'*') if TEX or f.endswith('.bin')]
KEYS=[n for n,_ in SHAPES]+list(FLESH)
for lod in range(3):
    parts={k:thin(FINE[k],1 if v[lod]==1 else v[lod]/len(FINE[k]['T']),(2.2,1.6,.35)[lod]) for k,v in WANT.items()}
    X,T,N,U=ball0[lod]; one=np.ones(len(X)); parts['eyes']=dict(X=X,T=T,N=N,UV=U,W=np.repeat(hd,len(X),0),ao=open_(X,N),a=one*0,b=one*0,D={n:d[lod] for n,_,_,d in MOVE})
    X,T,N,U,w=band((1,2,3)[lod]); one=np.ones(len(X)); parts['band']=dict(X=X,T=T,N=N,UV=U,W=w,ao=open_(X,N),a=one,b=one*0,D=ride(X))
    if lod<2: parts['cards']=thin(FINE['cards'],1)
    for n in CARDS: parts['h_'+n]=thin(FINE['h_'+n],(1,.6,.22)[lod])
    raw=b''; meta={}
    for k,p in parts.items():
        n=len(p['X']); i=np.argsort(-p['W'],1)[:,:4]; w=np.take_along_axis(p['W'],i,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1); assert n<65536; by=lambda a:np.round(np.clip(a,0,1)*255).astype('u1').tobytes()
        b=b''.join([np.round(p['X']*30000).astype('<i2').tobytes(),np.round(p['UV']*20000).clip(-32768,32767).astype('<i2').tobytes(),p['T'].astype('<u2').tobytes(),np.round(p['N']*127).astype('i1').tobytes(),i.astype('u1').tobytes(),wi.astype('u1').tobytes(),by(p['ao']),by(p['a']),by(p['b'])]); b+=b'\0'*(-len(b)%4)
        meta[k]=dict(v=n,t=len(p['T']),at=len(raw)); raw+=b
        if p['D']:   # face shapes: which corners go where, only those that do
            meta[k]['m']=len(raw)
            for key in KEYS:
                d=p['D'].get(key); d=np.zeros((n,3)) if d is None else d; s=np.abs(d).max()+1e-9; hit=np.nonzero(np.abs(d).max(1)>(2.5e-5,5e-5,1.2e-4)[lod])[0]; q=np.array([len(hit)],'<u4').tobytes()+np.array([s],'<f4').tobytes()+hit.astype('<u2').tobytes()+np.round(d[hit]/s*127).astype('i1').tobytes(); raw+=q+b'\0'*(-len(q)%4)
    open(OUT+'man%d.bin'%lod,'wb').write(raw); META.append(meta); say('level',lod,'KB',len(raw)//1024,'triangles',sum(m['t'] for m in meta.values()),{k:m['t'] for k,m in meta.items()})
# ---- pictures
def load(p):
    im=bpy.data.images.load(p,check_existing=False); im.colorspace_settings.name='Non-Color'; w,h=im.size; return np.array(im.pixels[:],np.float32).reshape(h,w,4)
def save(a,name,q=88):
    im=bpy.data.images.new(name,a.shape[1],a.shape[0]); im.colorspace_settings.name='Non-Color'; o=np.ones(a.shape[:2]+(4,),np.float32); o[...,:a.shape[2]]=a; im.pixels.foreach_set(o.ravel()); im.update(); im.filepath_raw=OUT+name; im.file_format='WEBP'; im.save(quality=q); print(name,os.path.getsize(OUT+name)//1024,'KB')
def small(a,w,h): fy,fx=a.shape[0]//h,a.shape[1]//w; return a[:h*fy,:w*fx].reshape(h,fy,w,fx,-1).mean((1,3)).astype(np.float32)
WIN=json.load(open(B.SRC+'/work/win.json')) if os.path.exists(B.SRC+'/work/win.json') else None
if TEX:
    S=2048; SK=A+'skins/mindfront_skin_male_african_middleage/skin_male_african_middleage'; Dp=load(SK+'.png')[...,:3]; NR=load(SK+'_NRM.png')[...,:3]; SP=load(SK+'_SPEC.png')[...,0]
    def draw(vals,which=None):
        """a value at each point of him, drawn in the skin picture's layout"""
        vals=np.asarray(vals,np.float32); im=np.zeros((S,S)+vals.shape[1:],np.float32); hit=np.zeros((S,S),bool)
        for k in B.bodyF:
            if which is not None and not which[B.F[k]].any(): continue
            for q in((0,1,2),(0,2,3)):
                uv=B.VT[[B.FT[k][j] for j in q]]*S-.5; v=vals[[B.F[k][j] for j in q]]; lo=(np.floor(uv.min(0)).astype(int)-1).clip(0,S-1); hi=(np.ceil(uv.max(0)).astype(int)+2).clip(1,S); gx,gy=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1])); a,b,c=uv; de=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
                if abs(de)<1e-9: continue
                w1=((gx-a[0])*(c[1]-a[1])-(c[0]-a[0])*(gy-a[1]))/de; w2=((b[0]-a[0])*(gy-a[1])-(gx-a[0])*(b[1]-a[1]))/de; ok=(w1>-.03)&(w2>-.03)&(w1+w2<1.03); w1,w2=w1[ok],w2[ok]; e=(slice(None),)+(None,)*(vals.ndim-1); im[gy[ok],gx[ok]]=v[0]*(1-w1-w2)[e]+v[1]*w1[e]+v[2]*w2[e]; hit[gy[ok],gx[ok]]=True
        return im,hit
    lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4); srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,0)**(1/2.4)-.055)
    def blur(a,r):
        for ax in(0,1):
            c=np.cumsum(np.pad(a,[(r+1,r) if i==ax else (0,0) for i in range(a.ndim)],'edge').astype(np.float64),ax); n=a.shape[ax]; a=(np.take(c,np.arange(2*r+1,2*r+1+n),ax)-np.take(c,np.arange(0,n),ax))/(2*r+1)
        return a.astype(np.float32)
    pos,onhead=draw(P,head); gx,gy,gz=pos[...,0],pos[...,1],pos[...,2]; gaz=np.degrees(np.abs(np.arctan2(gx,gz-.018))); L=lin(Dp)
    line=np.interp(gaz,[0,25,38,46,50,55,60,63,66,78,100,108,125,150,180],[.9735,.973,.970,.964,.955,.949,.946,.937,.926,.922,.930,.915,.900,.893,.889]); fore=(sm((gy-line+.020)/.012)*sm((ear(gx,gy,gz)-1.0)/.3)*onhead).astype(np.float32)
    tone=np.median(L[onhead&(np.abs(gx)<.02)&(np.abs(gy-eyey-.018)<.004)&(gz>.05)],0); say('skin in the picture',tone); clean=tone*(1+blur((np.random.default_rng(1).random((S,S),np.float32)-.5)*.10,1)[...,None])
    hands,_=draw(np.isin(dom,[ID[k] for k in('handp','handn','fingp','fingn')]).astype(float)); body_=~onhead&(Dp.max(2)>=.03)
    # the body: body hair softened, dark knees and pale patches brought to one tone (palms stay pale)
    fill=np.where((Dp.max(2)>=.03)[...,None],L,tone); lm=fill.mean(2); tl=tone.mean(); near_=lm/np.maximum(blur(blur(lm,9),9),1e-4); mid_=blur(blur(lm,15),15); wide_=blur(blur(lm,40),40)
    skinny=tone*(near_.clip(.84,1.10)*(mid_/np.maximum(wide_,1e-4)).clip(.93,1.05))[...,None]   # one tone, with its fine grain
    pale=np.clip((mid_/tl-1.15)/.5,0,1)[...,None]*hands[...,None]; R=np.where(body_[...,None],skinny*(1+pale*np.array([.55,.75,.85],np.float32)),fill)
    # the head keeps its own colors; the shaved beard painted on the jaw and the shade round the ears are lifted
    big=blur(blur(fill,42),42); ev=R*(tone/np.maximum(big,1e-3)).clip(.6,3.2)**.85; ev_l=ev.mean(2,keepdims=True); lp=draw(np.clip(lip,0,1))[0][...,None]; ev=ev*lp+(1-lp)*(.35*ev+.65*tone*(ev_l/tl)); jaw=(sm((.912-gy)/.01)+sm((np.abs(gx)-.03)/.01)).clip(0,1)[...,None]*(1-sm(lp*3)); fine_=ev/np.maximum(blur(blur(ev,5),5),1e-4); ev=ev*(1-jaw)+tone*fine_.clip(.86,1.08)*jaw; R=np.where(onhead[...,None],ev,R)
    R=R*(1-fore[...,None])+clean*fore[...,None]; R=R/tone*.42   # 0.42 = his own skin tone; the game multiplies any tone in
    sk=srgb(np.clip(R,0,1)).astype(np.float32); mm=fore[...,None]; n2=NR*(1-mm)+np.array([.5,.5,1.],np.float32)*mm; rel=np.stack([n2[...,0],n2[...,1],SP*(1-fore)+.42*fore],2).astype(np.float32)
    save(sk,'skin.webp',86); save(rel,'relief.webp',88); save(small(sk,1024,1024),'skin1k.webp',84); save(small(rel,1024,1024),'relief1k.webp',84)
    # every pair of brows, laid on the skin: three to a row (red, green, blue)
    zone=onhead&(np.abs(gx)<.034)&(gy>.936)&(gy<.975)&(gz>.045); zone[:,:S//2]=False; yy_,xx_=np.nonzero(zone); x0,x1=np.percentile(xx_,[1.5,98.5]).astype(int)+[-12,12]; y0,y1=np.percentile(yy_,[1.5,98.5]).astype(int)+[-8,8]; x1=min(x1,S-1); CW,CH=256,512; WIN=[x0/S,y0/S,(x1-x0)/S,(y1-y0)/S]; json.dump([float(q) for q in WIN],open(B.SRC+'/work/win.json','w')); sheet=np.zeros((CH,CW*4,3),np.float32); nor=draw(Nb,head)[0]
    cx=np.linspace(x0,x1,CW).astype(int); cy=np.linspace(y0,y1,CH).astype(int)
    for b in range(12):
        n='eyebrow%03d'%(b+1); X,f,ft,vt,_=B.fit(A+f'eyebrows/{n}/{n}.mhclo'); al=load(A+f'eyebrows/{n}/{n}.png')[...,3]; TT=[];UU=[]
        for q,u in zip(f,ft):
            for j in((0,1,2),(0,2,3))[:len(q)-2]: TT.append([q[i] for i in j]); UU.append([vt[u[i]] for i in j])
        tv=BVHTree.FromPolygons([Vector(p) for p in X],TT); cell=np.zeros((CH,CW),np.float32); hh,ww=al.shape
        for i,v in enumerate(cy):
            for j,h in enumerate(cx):
                if not zone[v,h]: continue
                g=tv.find_nearest(Vector(pos[v,h]),.006)
                if g[0] is None: continue
                t=X[TT[g[2]]]; e1,e2,e0=t[1]-t[0],t[2]-t[0],np.array(g[0])-t[0]; d11,d12,d22,d01,d02=e1@e1,e1@e2,e2@e2,e0@e1,e0@e2; de=d11*d22-d12*d12+1e-18; w1=(d22*d01-d12*d02)/de; w2=(d11*d02-d12*d01)/de; off_=np.linalg.norm(pos[v,h]-np.array(g[0])-nor[v,h]*((pos[v,h]-np.array(g[0]))@nor[v,h]))
                if off_>.0006: continue
                uv=(1-w1-w2)*np.array(UU[g[2]][0])+w1*np.array(UU[g[2]][1])+w2*np.array(UU[g[2]][2]); cell[i,j]=al[int(np.clip(uv[1]*hh,0,hh-1)),int(np.clip(uv[0]*ww,0,ww-1))]
        sheet[:,(b//3)*CW:(b//3+1)*CW,b%3]=cell
    save(sheet,'brows.webp',90); say('brows',WIN)
    # ---- tattoos: flat drawings (ink.html) wrapped round his arms and legs, and laid on his chest, back and neck
    I_=lambda n:1-load(B.SRC+f'/shots/ink-{n}.png')[...,0]
    if os.path.exists(B.SRC+'/shots/ink-a-limb.png'):
        full,on=draw(P); K=2; full=full[::K,::K]; on=on[::K,::K]; near_=draw(np.stack([np.isin(dom,[ID[k+q] for k in ks_]).astype(float) for ks_,q in((('arm','fore','twist'),'p'),(('arm','fore','twist'),'n'),(('thigh','shin'),'p'),(('thigh','shin'),'n'),(('neck',),''),(('chest','clavp','clavn','spine'),''))],1))[0][::K,::K]; n_=S//K; out=np.zeros((n_*2,n_,3),np.float32)
        J_=lambda k:np.array(B.RIG['joints'][ID[k]])
        def limb(a,b,c,l0,l1,ref):
            """round (0..1) and down (0..1) a bent limb"""
            u=unit(b-a); v=unit(c-b); m=unit(u+v); L1=np.linalg.norm(b-a); L2=np.linalg.norm(c-b); up=(full-a)@u; lo=L1+(full-b)@v; t=sm(((full-b)@m)/.05+.5); d=up*(1-t)+lo*t; ax=a+u*np.clip(up,None,L1)[...,None]*(1-t[...,None])+(b+v*np.clip(lo-L1,0,None)[...,None]-a)*t[...,None]*1.; ax=np.where(t[...,None]<.5,a+u*up[...,None],b+v*(lo-L1)[...,None]); r=full-ax; e1=unit(ref-(ref@m)*m); e2=np.cross(m,e1); return (np.arctan2(r@e2,r@e1)/TAU)%1,(d-l0)/(l1-l0)
        def pick(im,u,v): h,w=im.shape; return im[((1-np.clip(1-v,0,1))*(h-1)).astype(int),(np.clip(u,0,1)*(w-1)).astype(int)]
        for i,k in enumerate('abcdef'):
            A_=I_(k+'-limb')[::-1]; T_=I_(k+'-torso')[::-1]; g=np.zeros((n_,n_),np.float32)   # turned so row 0 is the top
            for z_,(q,sx) in enumerate((('p',1),('n',-1))):
                u,v=limb(J_('arm'+q),J_('fore'+q),J_('hand'+q),.022,.292,np.array([sx,.3,.2])); u=u if sx>0 else (1-u); g=np.maximum(g,pick(A_,(u+.5)%1,v)*((v>0)&(v<1)&(near_[...,z_]>.5)))
                u,v=limb(J_('thigh'+q),J_('shin'+q),J_('foot'+q),.16,.47,np.array([sx,0,.6])); g=np.maximum(g,pick(A_,((u if sx>0 else 1-u)+.5)%1,v)*((v>0)&(v<1)&(near_[...,2+z_]>.5)))
            x,y_,z=full[...,0],full[...,1],full[...,2]; bk=z<-.012; u=np.clip(.5+np.where(bk,-x,x)/.30,0,1)*.5+np.where(bk,.5,0); v=(.835-y_)/.17; g=np.maximum(g,pick(T_,u,v)*((v>0)&(v<1)&(near_[...,5]>.5)&(np.abs(x)<.13)))
            u=(np.arctan2(x,z)/TAU)%1; v=.15+(.884-y_)/.055*.22; g=np.maximum(g,pick(A_,(u*1.0+.5)%1,v)*((y_<.884)&(y_>.836)&(near_[...,4]>.5)))
            r0=0 if i<3 else n_; out[r0:r0+n_,:,i%3]=g*on
        save(small(blur(out,1),1024,2048),'ink.webp',82)
    # ---- long and combed hair: MakeHuman's own (CC0), as light (red) and cover (green), six to a sheet
    cs=np.zeros((1024,1536,3),np.float32)
    for i,n in enumerate(CARDS):
        g=glob.glob(A+f'hair/{n}/*diffuse.png')[0]; im=load(g); im=small(im,512,512) if im.shape[0]>=512 else im; al=im[...,3]; lu=im[...,:3].mean(2); ref=np.percentile(lu[al>.5],85); x_,y_0=(i%3)*512,(i//3)*512; cs[y_0:y_0+512,x_:x_+512,0]=np.clip(np.where(al>.05,lu/ref*.8,.5),0,1); cs[y_0:y_0+512,x_:x_+512,1]=al
    save(cs,'locks.webp',84)
    l=load(A+f'eyelashes/{LASH}/{LASH}.png'); save(np.repeat(small(l[...,3:],256,256),3,2),'cards.webp',88)
vers={}
for f in sorted(glob.glob(OUT+'*')):
    n=os.path.basename(f); r,e=os.path.splitext(n); r=r.split('-')[0]; h=hashlib.sha1(open(f,'rb').read()).hexdigest()[:8]; os.replace(f,OUT+f'{r}-{h}{e}'); vers[r]=f'{r}-{h}{e}'
open(B.HERE+'/../../../src/components/rebuild/athlete/hero-data.ts','w',newline='\n').write('// Written by scripts/athlete/hero/pack.py: what is where in public/rebuild-data/hero/.\nexport const HERO_FILES = %s as const;\n/** Where the brows sit in the skin picture: left, bottom, width, height. */\nexport const BROW_WINDOW = %s as const;\n/** The face shapes, in file order ("jaw-" and "jaw+" are the two ends of a slider). */\nexport const HERO_SHAPES = %s as const;\nexport interface HeroPart {\n  v: number;\n  t: number;\n  at: number;\n  /** Where its face shapes start. */\n  m?: number;\n}\n/** Full detail (the menus), the man you play, everybody else. */\nexport const HERO_LEVELS: Record<string, HeroPart>[] = %s;\n'%(json.dumps(vers),json.dumps([round(float(q),6) for q in WIN]),json.dumps(KEYS),json.dumps(META)))
say('done')
