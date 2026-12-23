import numpy as np, json, bpy, base64, struct
from mathutils.kdtree import KDTree
D='/tmp/mhx/'; z=np.load(D+'stage1.npz'); V=z['V'].copy();W=z['W'];H=float(z['H']);bot=float(z['bot']); js=json.load(open(D+'stage1.json')); J={k:(np.array(v)-[0,bot,0])/H for k,v in js['J'].items()}
P=(V-[0,bot,0])/H
B=dict(root=0,hips=1,chest=2,head=3,armL=4,foreL=5,handL=6,armR=7,foreR=8,handR=9,legL=10,shinL=11,footL=12,legR=13,shinR=14,footR=15)
SX,SY,HX=.133,.808,.05
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b); v=np.cross(a,b);c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
T={}
def seg(b,a0,a1,b0,b1,rad=1.0):
    a0,a1,b0,b1=map(np.array,(a0,a1,b0,b1)); d=(a1-a0); u=d/np.linalg.norm(d); R=align(d,b1-b0); s=np.linalg.norm(b1-b0)/np.linalg.norm(d)
    S=rad*np.eye(3)+(s-rad)*np.outer(u,u); M=R@S; T[B[b]]=(M,b0-M@a0)
def tr(b,sc,src,dst): M=np.diag(sc); T[B[b]]=(M,np.array(dst)-M@np.array(src))
tr('root',(1,1,1),(0,0,0),(0,0,0)); tr('hips',(1.0,1,1.0),(0,.554,0),(0,.556,-.002)); tr('chest',(1.12,1,1.04),(0,.809,.005),(0,.809,-.004)); tr('head',(.97,.97,.97),(0,.88,.01),(0,.876,.0))
for s,m,q in(('R','l',1),('L','r',-1)):
    sh,el,ha=J[m+'-shoulder'],J[m+'-elbow'],J[m+'-hand']; ti=J[m+'-finger-3-4']
    seg('arm'+s,sh,el,(q*SX,SY,0),(q*SX,SY-.168,0),1.08); seg('fore'+s,el,ha,(q*SX,SY-.168,0),(q*SX,SY-.32,0),1.06)
    L=np.linalg.norm(ti-ha); seg('hand'+s,ha,ti,(q*SX,SY-.32,0),(q*SX,SY-.32-L*1.0,.006),1.05)
    hp,kn,an=J[m+'-upper-leg'],J[m+'-knee'],J[m+'-ankle']
    seg('leg'+s,hp,kn,(q*HX,.525,0),(q*HX,.28,0),1.02); seg('shin'+s,kn,an,(q*HX,.28,0),(q*HX,.045,0),1.04); seg('foot'+s,an,an+[0,-.03,0],(q*HX,.045,0),(q*HX,.015,0),1)
X=np.zeros_like(P)
for b,(M,t) in T.items(): X+=W[:,b:b+1]*(P@M.T+t)
eye=[]; g=None
for l in open(D+'base.obj'):
    if l[:2]=='g ': g=l.split()[1]
    elif l[:2]=='f ' and g in('helper-l-eye','helper-r-eye'): eye.append([int(x.split('/')[0])-1 for x in l.split()[1:]])
ev=sorted(set(i for f in eye for i in f)); W2=W.copy(); W2[ev]=0; W2[ev,3]=1; M,t=T[3]; X[ev]=P[ev]@M.T+t
faces=js['faces']
# weights on chest vs arms already smooth. cavity shading on the full mesh
n=len(X); N=np.zeros((n,3)); nb=[set() for _ in range(n)]
for f in faces+eye:
    a=np.cross(X[f[2]]-X[f[0]],X[f[-1]]-X[f[1]])
    for k,i in enumerate(f): N[i]+=a; nb[i].update((f[k-1],f[(k+1)%len(f)]))
N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
usedv=[i for i in range(n) if nb[i]]; idx=[np.array(sorted(s)) if s else np.array([i]) for i,s in enumerate(nb)]
sm=X.copy()
for _ in range(14):
    q=sm.copy()
    for i in usedv: q[i]=sm[i]*.4+sm[idx[i]].mean(0)*.6
    sm=q
cav=((X-sm)*N).sum(1)/.004  # + bump, - hollow
col=np.clip(1+np.where(cav<0,cav*.28,cav*.06),.62,1.08)
def zone(i):
    y=X[i][1]; b=W2[i].argmax(); return b,y
keep=[]
dom=W2.argmax(1); inb=np.zeros(n,bool)
for f in faces:
    ys=X[f][:,1]; d=dom[f]
    if ys.max()<.055 and set(d)<= {10,11,12,13,14,15}: continue
    if set(d)&{12,15}: continue
    if set(d)<= {1,10,13} and ys.min()>.405: continue
    if set(d)<= {1,2} and ys.max()<.70: continue
    keep.append(f)
keep+=eye
bpy.ops.wm.read_factory_settings(use_empty=True)
ids=sorted(set(i for f in keep for i in f)); mp={i:k for k,i in enumerate(ids)}
me=bpy.data.meshes.new('b'); me.from_pydata([tuple(X[i]*10) for i in ids],[],[[mp[i] for i in f] for f in keep]); me.update()
ob=bpy.data.objects.new('b',me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob
vg=ob.vertex_groups.new(name='d')
for k,i in enumerate(ids):
    d=dom[i]; w=1.0
    w=.36
    if d==3: w=.17 if X[i][2]>.03 and .87<X[i][1]<.965 else .30
    elif d in(6,9): w=.26
    vg.add([k],w,'REPLACE')
md=ob.modifiers.new('t','TRIANGULATE'); dc=ob.modifiers.new('d','DECIMATE'); dc.ratio=.30; dc.vertex_group='d'; dc.vertex_group_factor=1.0; dc.use_symmetry=False
dg=bpy.context.evaluated_depsgraph_get(); m2=ob.evaluated_get(dg).to_mesh(); m2.calc_loop_triangles()
Q=np.array([v.co[:] for v in m2.vertices])/10; TR=np.array([t.vertices[:] for t in m2.loop_triangles])
print('verts',len(Q),'tris',len(TR))
kd=KDTree(len(ids)); [kd.insert(X[i],k) for k,i in enumerate(ids)]; kd.balance()
WW=np.zeros((len(Q),16)); CC=np.zeros(len(Q)); NN=np.zeros((len(Q),3)); isE=np.zeros(len(Q),bool); es=set(ev)
for a,q in enumerate(Q):
    r=kd.find_n(q,3); ws=np.array([1/(x[2]+1e-5) for x in r]); ws/=ws.sum()
    for x,w in zip(r,ws): i=ids[x[1]]; WW[a]+=w*W2[i]; CC[a]+=w*col[i]; NN[a]+=w*N[i]
    isE[a]=ids[r[0][1]] in es
NN/=np.linalg.norm(NN,axis=1,keepdims=True)
print('by bone',{k:int((WW.argmax(1)==v).sum()) for k,v in B.items()})
np.savez(D+'stage2.npz',Q=Q,TR=TR,W=WW,C=CC,N=NN,E=isE,X=X,FW=W2,F=np.array([f for f in faces]),dom=dom)
h=X[[i for i in usedv if dom[i]==3]]; print('head y',h[:,1].min(),h[:,1].max(),'x',np.abs(h[:,0]).max(),'z',h[:,2].min(),h[:,2].max(),'eyes',X[ev].mean(0),X[ev][X[ev][:,0]>0].mean(0))
for y in(.60,.64,.68,.72,.76,.79,.81,.83,.85): 
    m=[i for i in usedv if dom[i] in(1,2,3) and abs(X[i][1]-y)<.012]; print(y,'halfwidth %.3f front %.3f back %.3f'%(np.abs(X[m][:,0]).max(),X[m][:,2].max(),X[m][:,2].min()))
for y in(.1,.15,.2,.24,.28,.33,.38,.45,.5):
    m=[i for i in usedv if dom[i] in(13,14) and abs(X[i][1]-y)<.01]; q=X[m]; print('leg',y,'x %.3f..%.3f z %.3f..%.3f'%(q[:,0].min(),q[:,0].max(),q[:,2].min(),q[:,2].max()))
