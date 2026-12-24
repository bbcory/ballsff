# The new athlete's bare body: MakeHuman base mesh, targets and weights (all CC0, from the MPFB add-on's data folder), shaped,
# measured in heights and tied to the game's 25 joints (scripts/athlete/make/rig.json). Runs in Blender's own Python.
import numpy as np, json, gzip, os
SRC=os.environ.get('BB_SRC', os.path.expanduser('~/Desktop/BB Players/source')).replace('\\','/')
MP=SRC+'/mpfb/data/'; HERE=os.path.dirname(os.path.abspath(__file__))
RIG=json.load(open(HERE+'/../make/rig.json')); NAMES=RIG['names']; ID={n:i for i,n in enumerate(NAMES)}
V=[];VT=[];F=[];FT=[];FG=[];Gv={};g=None
for l in open(MP+'3dobjs/base.obj'):
    t=l.split()
    if not t: continue
    if t[0]=='v': V.append([float(x) for x in t[1:4]])
    elif t[0]=='vt': VT.append([float(x) for x in t[1:3]])
    elif t[0]=='g': g=t[1]
    elif t[0]=='f':
        i=[int(x.split('/')[0])-1 for x in t[1:]]; F.append(i); FT.append([int(x.split('/')[1])-1 for x in t[1:]]); FG.append(g); Gv.setdefault(g,set()).update(i)
V=np.array(V); VT=np.array(VT)
def target(n,w):
    p=MP+'targets/'+n+'.target.gz'
    if not os.path.exists(p): print('MISSING TARGET',n); return
    for l in gzip.open(p,'rt'):
        if l[0] in '#\n': continue
        a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
def both(n,w):
    for s in 'lr': target(n.replace('@',s),w)
def body():
    """the same man the skeleton was measured on"""
    m='macrodetails/'
    target(m+'african-male-young',.55); target(m+'caucasian-male-young',.45)
    target(m+'universal-male-young-maxmuscle-averageweight',.62); target(m+'universal-male-young-maxmuscle-minweight',.38)
    target(m+'height/male-young-maxmuscle-averageweight-maxheight',.45); target(m+'proportions/male-young-maxmuscle-averageweight-idealproportions',.7)
    for n,w in(('torso/torso-vshape-incr',.45),('torso/torso-muscle-pectoral-incr',.3),('torso/torso-muscle-dorsi-incr',.5),('neck/neck-scale-horiz-incr',.35),('neck/neck-scale-depth-incr',.3)): target(n,w)
    for n,w in(('arms/@-upperarm-muscle-incr',.55),('arms/@-upperarm-shoulder-muscle-incr',.6),('arms/@-lowerarm-muscle-incr',.5),('legs/@-lowerleg-muscle-incr',.35),('hands/@-hand-scale-incr',.35)): both(n,w)
FACES={ # who he is: MakeHuman's own face targets
 'a':[('head/head-oval',.35),('head/head-fat-decr',.45),('cheek/@-cheek-bones-incr',.55),('cheek/@-cheek-inner-decr',.35),('chin/chin-width-incr',.35),('chin/chin-bones-incr',.35),('chin/chin-prominent-incr',.3),('chin/chin-height-decr',.15),('eyebrows/eyebrows-trans-forward',.25),('eyebrows/eyebrows-trans-down',.2),('eyes/@-eye-scale-decr',.12),('eyes/@-eye-height2-decr',.35),('mouth/mouth-lowerlip-volume-incr',.35),('mouth/mouth-upperlip-volume-incr',.25),('head/head-scale-horiz-decr',.12)],
}
def finish():
    bodyF=[k for k,q in enumerate(FG) if q=='body']; used=np.array(sorted({i for k in bodyF for i in F[k]}))
    return bodyF,used
def mine(n):
    s={'L':'p','R':'n'}.get(n.split('.')[-1],'') if '.' in n else ''; b=n.split('.')[0]
    for pre,to in(('metacarpal','hand'),('wrist','hand'),('finger1','hand'),('finger','fing'),('upperarm','arm'),('lowerarm01','fore'),('lowerarm02','twist'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','toe'),('clavicle','clav'),('shoulder','clav')):
        if b.startswith(pre): return to+s
    if b.startswith(('root','pelvis','spine05')): return 'hips'
    if b.startswith(('spine04','spine03')): return 'spine'
    if b.startswith(('spine','breast')): return 'chest'
    if b in('neck01','neck02'): return 'neck'
    return 'head'
body(); bodyF,used=finish()
top=V[used][:,1].max(); bot=V[used][:,1].min(); H=top-bot      # measured before the face changes, so he never grows with it
J={k[6:]:(V[list(v)].mean(0)-[0,bot,0])/H for k,v in Gv.items() if k.startswith('joint-')}
for n,q in(('armp','l-shoulder'),('forep','l-elbow'),('handp','l-hand'),('thighp','l-upper-leg'),('shinp','l-knee'),('footp','l-ankle')):
    d=np.abs(J[q]-RIG['joints'][ID[n]]).max(); print('joint',n,'off by %.5f'%d,'OK' if d<.002 else 'BAD')
def relax():
    """hands at ease: the fingers closer together and a little curled, instead of a doll's"""
    seg=json.load(open(MP+'rigs/standard/weights.default.json'))['weights']; jp=lambda n:V[list(Gv['joint-'+n])].mean(0)
    def turn(ax,a): ax=ax/np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
    for sd,S_ in(('l','L'),('r','R')):
        wr=jp(sd+'-hand'); i1,p1,m1=jp(sd+'-finger-2-1'),jp(sd+'-finger-5-1'),jp(sd+'-finger-3-1'); n=np.cross(i1-wr,p1-wr); n/=np.linalg.norm(n); tip=jp(sd+'-finger-3-4'); n*=np.sign((tip-m1)@n) or 1   # toward the palm (they already bend that way)
        for k,(curl,close) in enumerate(((( 6,16,12),0),((10,20,16),-5.),((12,24,18),-0.5),((15,27,20),5.),((18,30,22),10.)),1):
            js=[jp('%s-finger-%d-%d'%(sd,k,j)) for j in(1,2,3,4)]; d=js[3]-js[0]; d/=np.linalg.norm(d); ax=np.cross(d,n); M=np.eye(3); o=np.zeros(3); W_=np.zeros(len(V)); out=np.zeros_like(V); 
            for j in range(3):
                r=turn(ax,np.radians(curl[j])) if (np.cross(ax,d)@n)>0 else turn(-ax,np.radians(curl[j]))
                if j==0 and k>1: r=r@turn(n,np.radians(close)*(1 if np.cross(n,p1-i1)@d<0 else -1))
                c=js[j]; M2=M@r; o=(M@c+o)-M2@c; M=M2; w=np.zeros(len(V))
                for i,q in seg.get('finger%d-%d.%s'%(k,j+1,S_),[]):
                    if i<len(V): w[i]=q
                out+=w[:,None]*(V@M.T+o); W_+=w
            V[:]=V*(1-np.clip(W_,0,1))[:,None]+out/np.maximum(W_,1e-9)[:,None]*np.clip(W_,0,1)[:,None]
W=np.zeros((len(V),25))
for n,l in json.load(open(MP+'rigs/standard/weights.default.json'))['weights'].items():
    for i,w in l:
        if i<len(V): W[i,ID[mine(n)]]+=w
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
relax()
EY=[np.array(sorted(Gv['helper-%s-eye'%s])) for s in 'lr']
for e in EY: W[e]=0; W[e,ID['head']]=1
_hw=np.clip(W[:,ID['head']]+W[:,ID['neck']]*np.clip(((V[:,1]-bot)/H-.84)/.05,0,1),0,1)
def place(X,hw):
    P=(X-[0,bot,0])/H; old=(P-[0,.88,.01])*.97+[0,.876,0]; big=(old-[0,.848,0])*1.07+[0,.848,0]; return P*(1-hw[:,None])+big*hw[:,None]
def fit(path):
    """a MakeHuman add-on (brows, lashes, hair, shoes): its corners riding on the body's; returns X, faces, uv faces, uvs, weights"""
    sc=[1,1,1]; rows=[]; on=False; obj=None
    for l in open(path):
        t=l.split()
        if not t or t[0]=='#': continue
        if t[0]=='obj_file': obj=t[1]
        for k,q in enumerate('xyz'):
            if t[0]==q+'_scale': sc[k]=abs(V[int(t[1])][k]-V[int(t[2])][k])/float(t[3])
        if t[0]=='verts': on=True; continue
        if on:
            if t[0]=='delete_verts': break
            if t[0][0].isalpha(): continue
            rows.append([float(x) for x in t])
    X=[];w=[];h=[]
    for r in rows:
        if len(r)==1: i=int(r[0]); X.append(V[i]); w.append(W[i]); h.append(_hw[i])
        else:
            i=[int(x) for x in r[:3]]; b=np.array(r[3:6]); X.append(b@V[i]+np.array(r[6:9])*sc); w.append(b@W[i]); h.append(b@_hw[i])
    vt=[];f=[];ft=[]
    for l in open(os.path.dirname(path)+'/'+obj):
        t=l.split()
        if not t: continue
        if t[0]=='vt': vt.append([float(x) for x in t[1:3]])
        elif t[0]=='f': f.append([int(x.split('/')[0])-1 for x in t[1:]]); ft.append([int(x.split('/')[1])-1 for x in t[1:]])
    w=np.clip(np.array(w),0,None); w/=np.maximum(w.sum(1,keepdims=True),1e-9)
    return place(np.array(X),np.clip(np.array(h),0,1)),f,ft,np.array(vt),w
def face(which):
    for n,w in FACES[which]: both(n,w) if '@' in n else target(n,w)
