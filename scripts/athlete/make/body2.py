# Dresses the body for basketball: skin that shows, a loose jersey, shorts, socks and shoes. Everything in heights, standing in the
import bpy
# base mesh's own rest pose (arms out at an angle), which is what the skin weights were made for.
import numpy as np, json, sys
import body1 as B1
from mathutils.bvhtree import BVHTree
from mathutils import Vector
SPORT=sys.argv[1] if len(sys.argv)>1 else 'nba'
A='armslegs/'
ex=[('torso/torso-vshape-incr',.45),('torso/torso-muscle-pectoral-incr',.3),('torso/torso-muscle-dorsi-incr',.5),('neck/neck-scale-horiz-incr',.35),('neck/neck-scale-depth-incr',.3)]
for s in 'lr': ex+=[(A+s+'-upperarm-muscle-incr',.55),(A+s+'-upperarm-shoulder-muscle-incr',.6),(A+s+'-lowerarm-muscle-incr',.5),(A+s+'-lowerleg-muscle-incr',.35),(A+s+'-hand-scale-incr',.35)]
B1.shape(1.0,.7,ex)
V=B1.V
Jr={k[6:]:V[list(v)].mean(0) for k,v in B1.Gv.items() if k.startswith('joint-')}
bodyF=[f for f,g in zip(B1.F,B1.FG) if g=='body']; eyes=[f for f,g in zip(B1.F,B1.FG) if g in('helper-l-eye','helper-r-eye')]
used=sorted(set(i for f in bodyF for i in f)); top=V[used][:,1].max(); bot=V[used][:,1].min(); H=top-bot
P=(V-[0,bot,0])/H; J={k:(v-[0,bot,0])/H for k,v in Jr.items()}
# ---- the skeleton (p = his left, +x; n = his right)
NAMES=['hips','spine','chest','neck','head']+[b+s for s in 'pn' for b in('clav','arm','fore','twist','hand','fing')]+[b+s for s in 'pn' for b in('thigh','shin','foot','toe')]
ID={n:i for i,n in enumerate(NAMES)}
PAR={'hips':None,'spine':'hips','chest':'spine','neck':'chest','head':'neck'}
for s in 'pn': PAR.update({'clav'+s:'chest','arm'+s:'clav'+s,'fore'+s:'arm'+s,'twist'+s:'fore'+s,'hand'+s:'fore'+s,'fing'+s:'hand'+s,'thigh'+s:'hips','shin'+s:'thigh'+s,'foot'+s:'shin'+s,'toe'+s:'foot'+s})
JP={'hips':[0,.556,-.002],'spine':[0,.625,-.004],'chest':[0,.715,-.006],'neck':[0,.842,.002],'head':[0,.892,.010]}
for s,m,q in(('p','l',1),('n','r',-1)):
    g=lambda k:J[m+'-'+k]
    JP.update({'clav'+s:[q*.02,.822,.012],'arm'+s:g('shoulder'),'fore'+s:g('elbow'),'twist'+s:(g('elbow')+g('hand'))/2,'hand'+s:g('hand'),'fing'+s:(g('finger-2-1')+g('finger-3-1')+g('finger-4-1'))/3,'thigh'+s:g('upper-leg'),'shin'+s:g('knee'),'foot'+s:g('ankle'),'toe'+s:[g('foot-1')[0],.014,.086]})
JP={k:np.array(v,float) for k,v in JP.items()}
def mine(n):
    s={'L':'p','R':'n'}.get(n.split('.')[-1],'') if '.' in n else ''; b=n.split('.')[0]
    for pre,to in(('metacarpal','hand'),('wrist','hand'),('finger1','hand'),('finger','fing'),('upperarm','arm'),('lowerarm01','fore'),('lowerarm02','twist'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','toe'),('clavicle','clav'),('shoulder','clav')):
        if b.startswith(pre): return to+s
    if b.startswith(('root','pelvis','spine05')): return 'hips'
    if b.startswith(('spine04','spine03')): return 'spine'
    if b.startswith(('spine','breast')): return 'chest'
    if b in('neck01','neck02'): return 'neck'
    return 'head'
W=np.zeros((len(V),25)); w0=json.load(open(B1.D+'rigs/default_weights.mhw'))['weights']
for n,l in w0.items():
    for i,w in l:
        if i<len(V): W[i,ID[mine(n)]]+=w
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
ev=sorted(set(i for f in eyes for i in f)); W[ev]=0; W[ev,ID['head']]=1
# the head keeps the size and place the faces, hair and headgear were made for
hw=W[:,ID['head']]+W[:,ID['neck']]*np.clip((P[:,1]-.84)/.05,0,1); hw=np.clip(hw,0,1)[:,None]
oldhead=(P-[0,.88,.01])*.97+[0,.876,0]; big=(oldhead-[0,.848,0])*1.07+[0,.848,0]
P=P*(1-hw)+big*hw
nB=len(P); dom=W.argmax(1); isbody=np.zeros(len(P),bool); isbody[used]=True
def tri(fs): return [t for f in fs for t in ([[f[0],f[1],f[2]]]+([[f[0],f[2],f[3]]] if len(f)==4 else []))]
bvh=BVHTree.FromPolygons([Vector(p) for p in P],tri(bodyF))
def normals(X,T):
    n=np.zeros_like(X); T=np.asarray(T); c=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def dist(p,tree=None):
    l,n,i,d=(tree or bvh).find_nearest(Vector(p)); s=1 if (Vector(p)-l).dot(n)>=0 else -1; return s*d,np.array(l),np.array(n),i
BT=np.array(tri(bodyF))
def skinof(p):
    l,n,i,d=bvh.find_nearest(Vector(p)); t=BT[i]; a,b,c=P[t]; v0,v1,v2=b-a,c-a,np.array(l)-a
    d00,d01,d11,d20,d21=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; de=d00*d11-d01*d01
    v=(d11*d20-d01*d21)/de if abs(de)>1e-14 else 0; w=(d00*d21-d01*d20)/de if abs(de)>1e-14 else 0; return W[t[0]]*(1-v-w)+W[t[1]]*v+W[t[2]]*w
# ---- mesh helpers
def sub(X,T,extra=[]):
    X=list(map(np.array,X)); m={}; out=[]; ex=[list(e) for e in extra]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in m:
            m[k]=len(X); X.append((X[a]+X[b])/2)
            for e in ex: e.append((e[a]+e[b])/2)
        return m[k]
    for a,b,c in T: ab,bc,ca=mid(a,b),mid(b,c),mid(c,a); out+=[[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]]
    return np.array(X),np.array(out),[np.array(e) for e in ex]
def compact(X,T,*es):
    ids=np.unique(T); mp=-np.ones(len(X),int); mp[ids]=np.arange(len(ids)); return (X[ids],mp[np.asarray(T)])+tuple(e[ids] for e in es)
def lap(X,T,k,it,fix=None):
    from scipy.sparse import coo_matrix,diags
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); A_=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(X),)*2).tocsr(); A_.data[:]=1; A_=diags(1/np.maximum(np.asarray(A_.sum(1)).ravel(),1))@A_
    for _ in range(it):
        Y=A_@X; Y=X+(Y-X)*k
        if fix is not None: Y[fix]=X[fix]
        X=Y
    return X
def clip(X,T,f,es=()):
    """keep f>=0, with a clean edge"""
    X=[*X]; es=[[*e] for e in es]; f=[*f]; m={}; out=[]
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in m:
            t=f[a]/(f[a]-f[b]); m[k]=len(X); X.append(X[a]*(1-t)+X[b]*t); f.append(0.)
            for e in es: e.append(e[a]*(1-t)+e[b]*t)
        return m[k]
    for t in T:
        poly=[]
        for i in range(3):
            a,b=t[i],t[(i+1)%3]
            if f[a]>=0: poly.append(a)
            if (f[a]>=0)!=(f[b]>=0) and f[a]!=0 and f[b]!=0: poly.append(cut(a,b))
        for i in range(1,len(poly)-1): out.append([poly[0],poly[i],poly[i+1]])
    return np.array(X),np.array(out),[np.array(e) for e in es]
PARTS=[]
def part(X,T,N,UV,Wt,zone,shade=None):
    PARTS.append(dict(X=np.asarray(X),T=np.asarray(T),N=np.asarray(N),UV=np.asarray(UV),W=np.asarray(Wt),z=np.full(len(X),zone),c=np.ones(len(X)) if shade is None else shade))
def grid(rows,closed=True,flip=False):
    """rows: list of (n,3); returns X,T with a seam column when closed"""
    n=len(rows[0]); G=np.array([np.vstack([r,r[:1]]) if closed else r for r in rows]); m=G.shape[1]; T=[]
    for k in range(len(rows)-1):
        for j in range(m-1):
            a,b,c,d=k*m+j,k*m+j+1,(k+1)*m+j+1,(k+1)*m+j; T+=[[a,b,c],[a,c,d]] if not flip else [[a,c,b],[a,d,c]]
    X=G.reshape(-1,3); T=np.array(T)
    a=np.gradient(G,axis=0); Gb=np.concatenate([G[:,-2:-1],G,G[:,1:2]],1) if closed else np.pad(G,((0,0),(1,1),(0,0)),'edge'); b=np.gradient(Gb,axis=1)[:,1:-1]; N=np.cross(b,a); 
    if flip: N=-N
    N/=np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-12); return X,T,N.reshape(-1,3),m
# ---- shade in the hollows of the bare body
Nb=normals(P,np.array(tri(bodyF+eyes))); sm=lap(P,np.array(tri(bodyF+eyes)),.6,14); cav=((P-sm)*Nb).sum(1)/.004; col=np.clip(1+np.where(cav<0,cav*.24,cav*.06),.68,1.08)
SB=lap(P,BT,.6,22); bvh2=BVHTree.FromPolygons([Vector(p) for p in SB],tri(bodyF))
exec(open('/tmp/ath/wear_'+SPORT+'.py').read())
# ---- write
off=0; O={k:[] for k in('X','T','N','UV','W','z','c')}
for p in PARTS:
    for k in O: O[k].append(p[k]+off if k=='T' else p[k])
    off+=len(p['X'])
O={k:np.concatenate(v) for k,v in O.items()}
np.savez('/tmp/ath/w/body_'+SPORT+'.npz',**O)
json.dump(dict(names=NAMES,par=[-1 if PAR[n] is None else ID[PAR[n]] for n in NAMES],joints=[list(map(float,JP[n])) for n in NAMES]),open('/tmp/ath/w/rig.json','w'))
print(SPORT,'verts',off,'tris',len(O['T']),{int(z):int((O['z'][O['T'][:,0]]==z).sum()) for z in np.unique(O['z'])})
i=np.argsort(-O['W'],1)[:,:4]; w=np.take_along_axis(O['W'],i,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1)
raw=b''.join([np.round(O['X']*30000).astype('<i2').tobytes(),np.round(np.clip(O['UV'],-.2,1.6)*20000).astype('<i2').tobytes(),O['T'].astype('<u2').tobytes(),np.round(O['N']*127).astype('i1').tobytes(),i.astype('u1').tobytes(),wi.astype('u1').tobytes(),np.round(np.clip(O['c'],0,1.2)*200).astype('u1').tobytes(),O['z'].astype('u1').tobytes()])
import base64; json.dump(dict(v=off,t=len(O['T']),data=base64.b64encode(raw).decode()),open('/tmp/ath/w/body_'+SPORT+'.json','w')); print('bytes',len(raw))
