import bpy
from scipy.ndimage import gaussian_filter1d as gf
def dec(X,T,vals,ratio_of):
    """thin a mesh with Blender, ratio per vertex group; returns X,T and vals carried over by nearest"""
    from mathutils.kdtree import KDTree
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me=bpy.data.meshes.new('b'); me.from_pydata([tuple(p*10) for p in X],[],[list(map(int,t)) for t in T]); me.update(); ob=bpy.data.objects.new('b',me); bpy.context.collection.objects.link(ob)
    g=ob.vertex_groups.new(name='d')
    for i,w in enumerate(ratio_of[1]): g.add([i],float(w),'REPLACE')
    d=ob.modifiers.new('d','DECIMATE'); d.ratio=ratio_of[0]; d.vertex_group='d'; d.vertex_group_factor=1
    m=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); Q=np.array([v.co[:] for v in m.vertices])/10; TT=np.array([t.vertices[:] for t in m.loop_triangles])
    kd=KDTree(len(X)); [kd.insert(p,i) for i,p in enumerate(X)]; kd.balance(); out=[np.zeros((len(Q),)+v.shape[1:]) for v in vals]
    for a,q in enumerate(Q):
        r=kd.find_n(q,3); ws=np.array([1/(x[2]+1e-6) for x in r]); ws/=ws.sum()
        for x,w in zip(r,ws):
            for o,v in zip(out,vals): o[a]+=w*v[x[1]]
    return Q,TT,out
TAU=2*np.pi
def biggest(T,n):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]]]); _,l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)),False); return T[l[T[:,0]]==np.bincount(l[T[:,0]]).argmax()]
smooth=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
sx=np.sign(P[:,0])
isarm=np.isin(dom,[ID[b+s] for s in 'pn' for b in('arm','fore','twist','hand','fing')])
# ---- jersey: his trunk, smoothed over and hung loose, with real arm holes and a neck
TR=np.array([t for t in BT if P[t][:,1].min()>.515 and P[t][:,1].max()<.90 and not np.isin(dom[t],[ID[b+s] for s in 'pn' for b in('fore','twist','hand','fing','thigh','shin')]).any() and np.abs(P[t][:,0]).max()<.165])
X,T,W_=compact(P,TR,W); X,T,[W_]=sub(X,T,[W_])
Y=lap(X,T,.6,60)
def ease(y): return np.interp(y,[.52,.58,.62,.70,.77,.82,.86],[.006,.0085,.0125,.0115,.0085,.005,.0045])
def settle(Y,ease,it=3,back=.9):
    for _ in range(it):
        for i,p in enumerate(Y):
            d,l,n,_i=dist(p,bvh2 if abs(p[0])<.03 and .55<p[1]<.64 else None); e=ease(p[1])
            if d<e: Y[i]=p+n*(e-d)
        Y=lap(Y,T,.5,4)
    return Y
Y=settle(Y,ease,4)
N=normals(Y,T); 
# it hangs from the chest and shoulder blades instead of following him in at the waist, and blouses over the band
hang=smooth((.76-Y[:,1])/.10)*smooth((Y[:,1]-.575)/.03); hz=np.stack([N[:,0],0*N[:,0],N[:,2]],1); Y=Y+hz*(hang*.0045)[:,None]
tuck=1-smooth((Y[:,1]-.578)/.024); Y=Y-hz*(tuck*.019)[:,None]
f_=np.sin(Y[:,0]*95+Y[:,1]*38)*.5+np.sin(Y[:,0]*61-Y[:,1]*70+Y[:,2]*50)*.5; Y=Y+N*(f_*.0016*hang)[:,None]
Y=lap(Y,T,.5,1); # straight down from the ribs: never narrower below than what hangs above it
th=np.arctan2(Y[:,2],Y[:,0]); rr=np.hypot(Y[:,0],Y[:,2]); BN=48; b_=((th/TAU*BN)%BN).astype(int); m_=(Y[:,1]>.69)&(Y[:,1]<.735); RB=np.array([rr[m_&(b_==k)].max() if (m_&(b_==k)).any() else np.nan for k in range(BN)]); ok=~np.isnan(RB); RB=gf(np.interp(np.arange(BN),np.where(ok)[0],RB[ok],period=BN),1.5,mode='wrap'); RB=np.minimum(RB,.118)
q_=(th/TAU*BN-.5)%BN; want=np.interp(q_,np.arange(BN),RB,period=BN)*np.interp(Y[:,1],[.575,.60,.66,.72],[.80,.875,.915,.97]); k_=smooth((.735-Y[:,1])/.06)*smooth((Y[:,1]-.580)/.02); nr=rr+np.maximum(want-rr,0)*k_*.85; Y[:,0]*=nr/rr; Y[:,2]*=nr/rr; Y=lap(Y,T,.5,3)
N=normals(Y,T)
def clear(Y,lo):
    for i,p in enumerate(Y):
        if p[1]<.595: continue
        d,l,n,_i=dist(p)
        if d<lo: Y[i]=l+n*lo
    return Y
Y=clear(Y,.0048); N=normals(Y,T)
Y,T,[N,W_]=dec(Y,T,[N,W_],(.20,np.full(len(Y),.5))); N/=np.linalg.norm(N,axis=1,keepdims=True); Y=clear(Y,.0042)
arm=np.interp(Y[:,1],[.735,.745,.76,.785,.82,.87],[.2,.118,.100,.087,.078,.074])-np.abs(Y[:,0])
nf=np.sqrt((Y[:,0]/.047)**2+((Y[:,1]-.866)/.058)**2)-1; nb=np.sqrt((Y[:,0]/.047)**2+((Y[:,1]-.872)/.034)**2)-1
zt=smooth((Y[:,2]+.012)/.045); nk=(nf*zt+nb*(1-zt))*.045
arm=np.where((Y[:,1]>.725)&(Y[:,1]<.745),np.minimum(arm,.122-np.abs(Y[:,0])),arm); fld=np.minimum(arm,nk); fld=np.minimum(fld,Y[:,1]-.560)
Y,T,[N,W_,fl]=clip(Y,T,fld,(N,W_,fld)); fl=np.maximum(fl,0)
Y,T,N,W_,fl=compact(Y,T,N,W_,fl)
T=biggest(T,len(Y)); Y,T,N,W_,fl=compact(Y,T,N,W_,fl)
N/=np.linalg.norm(N,axis=1,keepdims=True)
W_[:,[ID['neck'],ID['head']]]*=.25; W_/=W_.sum(1,keepdims=True)
def juv(X,N,w=.128,y0=.548,y1=.86):
    s=np.where(N[:,2]>=0,.25+X[:,0]/w*.25,.75-X[:,0]/w*.25); return np.stack([s,(X[:,1]-y0)/(y1-y0)],1)
def split(X,T,es,side):
    """front and back triangles get their own corners so the cloth picture doesn't smear round the side"""
    X=[*X]; es=[[*e] for e in es]; sd=[0]*len(X); m={}; out=[]
    for i in range(len(X)): sd[i]=None
    for t in T:
        s=1 if sum(side[i] for i in t)>=0 else -1; q=[]
        for i in t:
            if sd[i] is None: sd[i]=s; q.append(i)
            elif sd[i]==s: q.append(i)
            else:
                if (i,s) not in m:
                    m[(i,s)]=len(X); X.append(X[i]); sd.append(s)
                    for e in es: e.append(e[i])
                q.append(m[(i,s)])
        out.append(q)
    return np.array(X),np.array(out),[np.array(e) for e in es],np.array([s or 1 for s in sd])
Y,T,[N,W_,fl],sd=split(Y,T,[N,W_,fl],N[:,2])
uv=juv(Y,np.stack([0*sd,0*sd,sd],1)); 
part(Y,T,N,uv,W_,2)
# piping round the holes: a raised band
Z,TT,[Nz,Wz,fz,uz]=clip(Y+N*.0016,T,.0068-fl-1e-9,(N,W_,fl,uv)); keep=[t for t in TT if Z[t][:,1].min()>.60]; Z,TT,Nz,Wz,uz=compact(Z,np.array(keep),Nz,Wz,uz)
part(Z,TT,Nz,np.tile([[.0225,.5]],(len(Z),1)),Wz,2)
# ---- shorts: seat and two wide legs, hanging from the hips
def ring(cx,cz,y,ang,ymax=.02,flt=None):
    out=[]
    for a in ang:
        d=Vector((np.cos(a),0,np.sin(a))); o=Vector((cx,y,cz)); r=0; at=o+d*.25; h=bvh.ray_cast(at,-d,.25)
        out.append((h[0]-o).length if h[0] else np.nan)
    r=np.array(out); ok=~np.isnan(r); return np.interp(np.arange(len(r)),np.where(ok)[0],r[ok],period=len(r))
NA=26; ang=np.arange(NA)/NA*TAU
legax=lambda y:(np.interp(y,[.30,.552],[.0805,.056]),np.interp(y,[.30,.552],[.012,.0]))
for q,s in((1,'p'),(-1,'n')):
    rows=[];ys=[.352,.356,.38,.41,.44,.465,.49,.52,.55,.575,.590]; prev=None
    for y in ys[::-1]:
        cx,cz=legax(y); cx*=q
        if y>=.487:
            r=ring(0,.0,y,ang); pts=np.stack([np.cos(ang)*r,np.full(NA,y),np.sin(ang)*r],1); e=np.interp(y,[.487,.55,.575,.59],[.021,.0165,.0085,.0035])
            rr=gf(r,1.0,mode='wrap')+e; pts=np.stack([np.cos(ang)*rr,np.full(NA,y),np.sin(ang)*rr],1); pts[:,0]=np.where(pts[:,0]*q<0,0,pts[:,0])
            # spread the half ring's corners evenly from the middle in front to the middle behind
            half=pts[pts[:,0]*q>0]; a=np.linspace(-np.pi/2,np.pi/2,NA//2+1); 
            R=np.interp((a if q>0 else np.pi-a)%TAU,ang,rr,period=TAU); out=np.stack([np.cos(a)*R*q,np.full(len(a),y),np.sin(a)*R],1)
            inn=np.stack([np.zeros(NA-len(a)),np.full(NA-len(a),y),np.linspace(out[-1,2],out[0,2],NA-len(a)+2)[1:-1]],1); row=np.vstack([out,inn])
        else:
            r=np.minimum(ring(cx,cz,y,ang),.078); r=gf(r,1.2,mode='wrap'); wide=np.interp(y,[.35,.42,.487],[.0225,.018,.012]); a=np.concatenate([np.linspace(-np.pi/2,np.pi/2,NA//2+1),np.linspace(np.pi/2,3*np.pi/2,NA-NA//2+1)[1:-1]]); R=np.interp((a if q>0 else np.pi-a)%TAU,ang,r,period=TAU)+wide
            row=np.stack([cx+q*np.cos(a)*R,np.full(NA,y),cz+np.sin(a)*R],1); m=row[:,0]*q<.002; row[m,0]=.002*q
            fold=np.sin(a*5+y*40)*.0022*smooth((.47-y)/.1); row[:,0]+=np.cos(a)*q*fold; row[:,2]+=np.sin(a)*fold
        rows.append(row)
    rows=rows[::-1]
    G=gf(np.array(rows),1.15,axis=0,mode='nearest'); G[:,:,1]=np.array(rows)[:,:,1]; G[0]=rows[0]; G[-1]=rows[-1]; rows=[r for r in G]
    # a turned hem: the first ring comes back up inside
    inn=rows[0].copy(); c=inn.mean(0); inn=c+(inn-c)*.9; inn[:,1]=.372; rows=[inn]+rows; yy=[.372]+ys
    X,T,N,m=grid(rows,True,flip=(q>0)); cen=np.tile(np.repeat(np.array([[r[:,0].mean(),r[:,1].mean(),r[:,2].mean()] for r in rows]),m,0),1)
    if (((X-cen)*N).sum()<0): N=-N; T=T[:,::-1]
    T=np.array([t for t in T if not (np.abs(X[t][:,0])<1e-6).all()])
    a=np.concatenate([np.linspace(-np.pi/2,np.pi/2,NA//2+1),np.linspace(np.pi/2,3*np.pi/2,NA-NA//2+1)[1:]]); 
    # picture: outer seam at 0/1 for his right, 0.5 for his left, front in the middle of each half
    fa=.5-(a)/TAU if q>0 else (1+(a)/TAU)%1.0001; fa=np.where(a>np.pi/2,(.5-(np.pi-a)/TAU*.98 if q>0 else 1+(np.pi-a)/TAU*.98),fa); fa=np.where((q<0)&(a<0),1+a/TAU,fa) 
    fa=np.where((q<0)&(a>=0)&(a<=np.pi/2),a/TAU,fa)
    v_=np.array([.0,.0]+[ (y-.352)/(.590-.352) for y in ys[1:]]); uv=np.stack([np.tile(np.mod(np.where(fa<0,0,fa),1.0001),len(rows)),np.repeat(v_,m)],1)
    w=np.zeros((len(X),25)); y=X[:,1]; out=np.clip(np.abs(X[:,0])/.05,0,1); t=np.interp(y,[.40,.46,.50,.56],[1,.86,.55,.04])*np.where(y>.485,.35+.65*out,1); w[:,ID['thigh'+s]]=t; w[:,ID['hips']]=1-t
    part(X,T,N,uv,w,3)
# ---- socks: his own shin, lifted a little
st=np.array([t for t in BT if P[t][:,1].max()<.20 and P[t][:,1].min()>.035]); X,T,W_,Nn=compact(P,st,W,Nb); X,T,[W_,Nn]=sub(X,T,[W_,Nn]); X=lap(X,T,.5,2); X=X+Nn*(.0025)
X,T,[Nn,W_]=clip(X,T,np.minimum(.135-X[:,1],X[:,1]-.05),(Nn,W_)); X,T,Nn,W_=compact(X,T,Nn,W_); X,T,[Nn,W_]=dec(X,T,[Nn,W_],(.3,np.full(len(X),.5))); part(X,T,Nn/np.linalg.norm(Nn,axis=1,keepdims=True),np.zeros((len(X),2)),W_,4)
exec(open('/tmp/ath/shoes.py').read())
# ---- the skin that shows
def showing(f):
    ys=P[f][:,1]; d=dom[f]
    if ys.max()<.062: return False
    if ys.min()>.39 and ys.max()<.62 and np.isin(d,[ID['hips'],ID['spine'],ID['thighp'],ID['thighn']]).all(): return False
    if ys.max()<.735 and ys.min()>.55 and np.isin(d,[ID['hips'],ID['spine'],ID['chest']]).all(): return False
    if ys.max()<.06 and np.isin(d,[ID['shinp'],ID['shinn'],ID['footp'],ID['footn']]).all(): return False
    c=P[f].mean(0)
    if .735<=c[1]<.80 and abs(c[0])<.066 and np.isin(d,[ID['chest'],ID['spine']]).all(): return False
    return True
fs=[f for f in bodyF+eyes if showing(f)]; T0=np.array(tri(fs)); X,T,W_,Cc,Nn=compact(P,T0,W,col,Nb); es=np.zeros(len(P)); es[ev]=1; _,_,E_=compact(P,T0,es)
hd=W_[:,ID['head']]>.5; hn=np.isin(W_.argmax(1),[ID[b+s] for s in 'pn' for b in('hand','fing')])
k=np.full(len(X),.42); k[hd]=.16; k[hd&(X[:,2]>.03)&(X[:,1]>.87)&(X[:,1]<.975)]=.05; k[hn]=.26; k[E_>.5]=.4
X,T,[W_,Cc,Nn,E_]=dec(X,T,[W_,Cc,Nn,E_],(.40,k)); Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
exec(open('/tmp/ath/face.py').read())
