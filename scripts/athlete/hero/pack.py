# Puts the new athlete together (skin, eyes, brows and lashes, simulated uniform, waistband, shoes) and writes what the game
# loads: public/rebuild-data/hero/. Run after cloth.py: blender -b --python pack.py
import bpy, sys, os, numpy as np, json, hashlib, glob
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import base as B
from mathutils.bvhtree import BVHTree
from mathutils import Vector
WHO='a'; NAMES=B.NAMES; ID=B.ID; TAU=2*np.pi
lipsrc=B.V.copy(); B.both('mouth/mouth-upperlip-volume-incr',1); B.both('mouth/mouth-lowerlip-volume-incr',1); lip=np.linalg.norm(B.V-lipsrc,axis=1); B.V[:]=lipsrc; lip/=lip.max()
B.face(WHO); V=B.V; W=B.W; P=B.place(V,B._hw); dom=W.argmax(1); sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
tri=lambda f:[[f[0],f[1],f[2]],[f[0],f[2],f[3]]]
bodyT=np.array([t for k in B.bodyF for t in tri(B.F[k])]); bvh=BVHTree.FromPolygons([Vector(p) for p in P],bodyT.tolist())
def normals(X,T):
    n=np.zeros_like(X); c=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
Nb=normals(P,bodyT)
# ---- where hair and beard grow: how sure, 0..1
lipy=(P[:,1]*lip)[(W[:,ID['head']]>.5)].sum()/lip[(W[:,ID['head']]>.5)].sum(); eyey=P[B.EY[0]][:,1].mean(); print('lips at',lipy,'eyes at',eyey)
y=P[:,1]; head=(W[:,ID['head']]+W[:,ID['neck']])>.5
def around(x,z): return np.degrees(np.abs(np.arctan2(x,z-.018)))
def ear(x,y,z,k=1.): return np.where(np.abs(x)>.030,np.hypot((y-.9305)/(.0175*k),(z-.0165)/(.0125*k)),9.)   # under 1 = on the ear
LINE=([0,25,38,46,50,55,60,63,66,78,100,108,125,150,180],[.9735,.973,.970,.964,.955,.949,.946,.937,.926,.922,.930,.915,.900,.893,.889])
def hairline(x,y,z,soft,out=0.): return sm((y-np.interp(around(x,z),*LINE)+out)/soft+.5)*sm((ear(x,y,z)-1.10+out*20)/.12)
CHEEK=([0,12,22,32,45,60,72,82,90],[.0135,.012,.004,.003,.007,.017,.030,.042,.030]); UNDER=([0,30,60,90],[.862,.862,.868,.885])
def beardline(x,y,z,l,soft,out=0.):
    a=around(x,z); return sm((lipy+np.interp(a,*CHEEK)-y+out)/soft+.5)*sm((y-np.interp(a,*UNDER)+out)/.010+.5)*sm((86-a+out*500)/6)*np.clip(1-l*2.2,0,1)*sm((ear(x,y,z)-1.05+out*20)/.12)*(z>.0)
az=around(P[:,0],P[:,2]); X_=P[:,0]; Z_=P[:,2]
scalp=hairline(X_,y,Z_,.006,.006)*head; beard=beardline(X_,y,Z_,lip,.006,.006)*head   # roomy: the crisp edge is in the picture
PARTS={}
def part(name,X,T,N,UV,Wt,a=None,b=None): PARTS[name]=dict(X=np.asarray(X,float),T=np.asarray(T,int),N=np.asarray(N,float),UV=np.asarray(UV,float),W=np.asarray(Wt,float),a=np.zeros(len(X)) if a is None else a,b=np.zeros(len(X)) if b is None else b)
# ---- skin that shows
def showing(f):
    ys=P[f][:,1]; d=dom[f]; c=P[f].mean(0)
    if ys.max()<.112: return False
    if ys.min()>.372 and ys.max()<.62 and np.isin(d,[ID[k] for k in('hips','spine','thighp','thighn')]).all(): return False
    if ys.max()<.725 and ys.min()>.55 and np.isin(d,[ID[k] for k in('hips','spine','chest')]).all(): return False
    if .725<=c[1]<.775 and abs(c[0])<.062 and np.isin(d,[ID['chest'],ID['spine']]).all(): return False
    return True
ks=[k for k in B.bodyF if showing(B.F[k])]
# the inside of the mouth is never seen
def buried(f):
    c=P[f].mean(0)
    if abs(c[1]-lipy)>.022 or abs(c[0])>.024 or c[2]<0 or not head[f].all(): return False
    n=np.cross(P[f[2]]-P[f[0]],P[f[3]]-P[f[1]]); n/=max(np.linalg.norm(n),1e-12); out=0
    for d in ([0,0,1],[.35,.1,.93],[-.35,.1,.93],[0,.45,.89],[0,-.45,.89]): out+=bvh.ray_cast(Vector(c+np.array(d)*.0006+n*.0002),Vector(d),.2)[0] is None
    return out==0
mouthin=[k for k in ks if buried(B.F[k])]
ks=[k for k in ks if k not in set(mouthin)]; print('inside of the mouth',len(mouthin))
memo={}; Xi=[];Ui=[];T=[]
for k in ks:
    q=[]
    for i,u in zip(B.F[k],B.FT[k]):
        if (i,u) not in memo: memo[(i,u)]=len(Xi); Xi.append(i); Ui.append(u)
        q.append(memo[(i,u)])
    T+=tri(q)
Xi=np.array(Xi)
C=np.load(B.SRC+'/work/cloth.npz')
part('skin',P[Xi],T,Nb[Xi],B.VT[Ui],W[Xi],scalp[Xi],beard[Xi])
# ---- eyes: true balls, looking ahead; uv = the picture of an eye from the front
XX=[];TT=[];UU=[];WW=[];NN=[]
for e in B.EY:
    c=(P[e].max(0)+P[e].min(0))/2; r=np.ptp(P[e],axis=0)[:2].mean()/2*.995; R,S=11,20; o=sum(map(len,XX)); L=[];U=[]
    for i in range(R+1):
        th=(i/R)**1.15*np.pi*.62
        for j in range(S):
            a=j/S*TAU; d=np.array([np.sin(th)*np.cos(a),np.sin(th)*np.sin(a),np.cos(th)]); bulge=1+.035*np.exp(-(th/.42)**4); L.append(c+d*r*bulge); U.append([.5+.5*th/(np.pi*.62)*np.cos(a),.5+.5*th/(np.pi*.62)*np.sin(a)])
    L=np.array(L); n=(L-c); XX.append(L); NN.append(n/np.linalg.norm(n,axis=1,keepdims=True)); UU.append(np.array(U)); w=np.zeros((len(L),25)); w[:,ID['head']]=1; WW.append(w)
    for i in range(R):
        for j in range(S): a_,b_,c_,d_=o+i*S+j,o+i*S+(j+1)%S,o+(i+1)*S+(j+1)%S,o+(i+1)*S+j; TT+=[[a_,c_,b_],[a_,d_,c_]] if i else [[a_,d_,c_]]
TT=np.array(TT); X=np.concatenate(XX); g=np.cross(X[TT[:,1]]-X[TT[:,0]],X[TT[:,2]]-X[TT[:,0]]); 
if (g*np.concatenate(NN)[TT[:,0]]).sum()<0: TT=TT[:,::-1]
part('eyes',X,TT,np.concatenate(NN),np.concatenate(UU),np.concatenate(WW))
# ---- brows and lashes: one card sheet, brows on the left half, lashes on the right
def corners(X,f,ft,vt,w):
    m={};I=[];U=[];T=[]
    for q,u in zip(f,ft):
        r=[]
        for i,j in zip(q,u):
            if (i,j) not in m: m[(i,j)]=len(I); I.append(i); U.append(vt[j])
            r.append(m[(i,j)])
        T+=tri(r) if len(r)==4 else [r]
    return X[I],np.array(T),np.array(U),w[I]
A=B.SRC+'/assets/'; BROW='eyebrow012'; LASH='eyelashes01'
bx=corners(*B.fit(A+f'eyebrows/{BROW}/{BROW}.mhclo')); lx=corners(*B.fit(A+f'eyelashes/{LASH}/{LASH}.mhclo'))
near=np.array([np.array(bvh.find_nearest(Vector(p))[1]) for p in np.concatenate([bx[0],lx[0]])]); X=np.concatenate([bx[0],lx[0]]); X[:len(bx[0])]+=near[:len(bx[0])]*.0004
U=np.concatenate([bx[2]*[.5,1],lx[2]*[.5,1]+[.5,0]]); isb=np.r_[np.ones(len(bx[0])),np.zeros(len(lx[0]))]; part('cards',X,np.concatenate([bx[1],lx[1]+len(bx[0])]),near,U,np.concatenate([bx[3],lx[3]]),isb)
# ---- uniform: thinned out, keeping the folds of the fine one in its normals
def follow(name,X,T,W):
    """which joints the cloth goes with: each leg of the shorts its own, the armholes mostly the chest, no sudden changes"""
    X=X.copy();T=T.copy();W=W.copy()
    if name=='shorts':
        c=X[T].mean(1); low=c[:,1]<.485; right=low&(c[:,0]<0); left=low&(c[:,0]>=0); both_=np.intersect1d(T[right],T[left]); m=np.arange(len(X)); m[both_]=len(X)+np.arange(len(both_)); T[right]=m[T[right]]; X=np.concatenate([X,X[both_]]); W=np.concatenate([W,W[both_]]); print('points shared by both legs, split:',len(both_))
        side=np.zeros(len(X)); side[T[left]]=1; side[T[right]]=-1; t=sm((.478-X[:,1])/.035)
        for j in('thigh','shin'):
            p_,n_=ID[j+'p'],ID[j+'n']
            for sg,own,oth in((1,p_,n_),(-1,n_,p_)): i=side==sg; mv=W[i,oth]*t[i]; W[i,oth]-=mv; W[i,own]+=mv
    else:
        for q in 'pn':
            a=ID['arm'+q]; mv=W[:,a]*.5; W[:,a]-=mv; W[:,ID['chest']]+=mv
    E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); n=np.zeros(len(X)); np.add.at(n,E[:,0],1); np.add.at(n,E[:,1],1)
    for _ in range(14):
        a=np.zeros_like(W); np.add.at(a,E[:,0],W[E[:,1]]); np.add.at(a,E[:,1],W[E[:,0]]); W=.4*W+.6*a/np.maximum(n,1)[:,None]
    print(name,'biggest change between neighbours',np.abs(W[E[:,0]]-W[E[:,1]]).sum(1).max().round(2)); return X,T,W/W.sum(1,keepdims=True)
def cloth(name,ratio,weld=True):
    X=C[name+'_X'].copy();T=C[name+'_T'];L=C[name+'_L'];Wc=C[name+'_W'].copy(); X,T,Wc=follow(name,X,T,Wc)
    if name=='jersey': ok=X[T][:,:,1].max(1)>.578; T=T[ok]; L=L.reshape(-1,3,2)[ok]   # what is tucked in is never seen
    bpy.ops.wm.read_factory_settings(use_empty=True)
    E=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1); u_,c_=np.unique(E,axis=0,return_counts=True); rim=u_[c_==1]
    if name=='jersey':
        rim=rim[(X[rim][:,:,1].min(1)>.62)]; nb={}
        for a_,b_ in rim: nb.setdefault(a_,[]).append(b_); nb.setdefault(b_,[]).append(a_)
        near_={}
        for a_,b_ in u_: near_.setdefault(a_,[]).append(b_); near_.setdefault(b_,[]).append(a_)
        X0=X.copy()
        for _ in range(60):
            Y=X.copy()
            for i,l in nb.items():
                if len(l)==2: Y[i]=.5*X[i]+.25*(X[l[0]]+X[l[1]])
            X=Y
        mv=X-X0; ring=set(nb); print('collar evened by up to',np.linalg.norm(mv,axis=1).max())
        for step in range(5):   # the cloth just inside follows
            nxt={j for i in ring for j in near_[i]}-ring
            for j in nxt: mv[j]=np.mean([mv[i] for i in near_[j] if i in ring],0)*.8
            ring|=nxt
        X=X0+mv
        for i in ring:
            l,n_,k_,d_=bvh.find_nearest(Vector(X[i])); g_=(X[i]-np.array(l))@np.array(n_)
            if g_<.0030: X[i]+=np.array(n_)*(.0030-g_)
        from mathutils.kdtree import KDTree
        kd=KDTree(len(rim)*5); q=0
        for a_,b_ in rim:
            for t_ in (0,.2,.4,.6,.8): kd.insert(Vector(X[a_]*(1-t_)+X[b_]*t_),q); q+=1
        kd.balance()
    me=bpy.data.meshes.new('c'); me.from_pydata((X*10).tolist(),[],T.tolist()); u=me.uv_layers.new(name='uv'); u.data.foreach_set('uv',L.reshape(-1,2)[np.arange(len(T)*3)].astype(np.float32).ravel()); me.update()
    ob=bpy.data.objects.new('c',me); bpy.context.collection.objects.link(ob); 
    for j in range(25):   # the joints ride along through the thinning
        g=ob.vertex_groups.new(name=str(j))
        for i in np.nonzero(Wc[:,j]>.004)[0]: g.add([int(i)],float(Wc[i,j]),'REPLACE')
    d=ob.modifiers.new('d','DECIMATE'); d.ratio=ratio
    m=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); Q=np.array([v.co[:] for v in m.vertices])/10; Qn=normals(Q,np.array([t.vertices[:] for t in m.loop_triangles])); uv=np.zeros(len(m.loops)*2); m.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    N=normals(X,T); tv=BVHTree.FromPolygons([Vector(p) for p in X],T.tolist()); Nq=[];Wq=[];Kq=[]
    fn=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-12)
    Wm=np.zeros((len(Q),25))
    for i,v in enumerate(m.vertices):
        for g in v.groups: Wm[i,g.group]=g.weight
    Wm/=np.maximum(Wm.sum(1,keepdims=True),1e-9); Wt=Wc[T].mean(1)
    for p,pn,pw in zip(Q,Qn,Wm):   # the nearest cloth that faces the same way (the legs touch)
        got=tv.find_nearest_range(Vector(p),.006) or [tv.find_nearest(Vector(p))]; l,_,k,_d=min(got,key=lambda g:g[3]-.004*float(fn[g[2]]@pn)+.010*float(np.abs(Wt[g[2]]-pw).sum()))
        t=T[k]; w=1/(np.linalg.norm(X[t]-np.array(l),axis=1)+1e-6); w/=w.sum(); Kq.append((k,w)); Nq.append(w@N[t]); Wq.append(pw)
    # each corner's place in the print, read back off the fine cloth: letters and stripes stay straight
    for t in m.loop_triangles:
        for vi,li in zip(t.vertices,t.loops):
            k,w=Kq[vi]; c_=w@L.reshape(-1,3,2)[k]
            if np.abs(c_-uv[li]).max()<.06: uv[li]=c_
    mm={};I=[];Uo=[];To=[]
    for t in m.loop_triangles:
        r=[]
        for vi,li in zip(t.vertices,t.loops):
            key=(vi,round(float(uv[li][0]),3),round(float(uv[li][1]),3))
            if key not in mm: mm[key]=len(I); I.append(vi); Uo.append(uv[li].copy())
            r.append(mm[key])
        To.append(r)
    I=np.array(I); Nq=np.array(Nq); Nq/=np.linalg.norm(Nq,axis=1,keepdims=True); Wq=np.array(Wq); Wq/=Wq.sum(1,keepdims=True); To=np.array(To)
    g=np.cross(Q[I][To[:,1]]-Q[I][To[:,0]],Q[I][To[:,2]]-Q[I][To[:,0]]); 
    if (g*Nq[I][To[:,0]]).sum()<0: To=To[:,::-1]
    part(name,Q[I],To,Nq[I],Uo,Wq[I],np.clip(np.array([kd.find(Vector(p))[2] for p in Q[I]])/.02,0,1) if name=='jersey' else np.ones(len(I)))
cloth('jersey',.42); cloth('shorts',.30)
# ---- waistband: a snug ring that covers where the shirt goes in
ang=np.arange(49)/48*TAU; rows=[]; allc=np.concatenate([C['jersey_X'],C['shorts_X']]); ca=np.arctan2(allc[:,2],allc[:,0])%TAU; cr=np.hypot(allc[:,0],allc[:,2])
yy=[.556,.558,.569,.582,.594,.596]; add=[-.002,.0034,.0046,.0046,.0034,-.004]; m=(allc[:,1]>.554)&(allc[:,1]<.596); rad=np.array([cr[m&(np.abs((ca-a+np.pi)%TAU-np.pi)<.10)].max() for a in ang]); k=np.array([1,2,3,2,1])/9; r0=np.r_[rad[:-1]]; 
for _ in range(3): r0=sum(np.roll(r0,s)*q for s,q in zip(range(-2,3),k))
r0=np.maximum(r0,rad[:-1]*.985); r0=np.r_[r0,r0[:1]]
G=np.array([np.stack([np.cos(ang)*(r0+d),np.full(49,h),np.sin(ang)*(r0+d)],1) for h,d in zip(yy,add)]); X=G.reshape(-1,3); T=[]
for i in range(len(yy)-1):
    for j in range(48): a_,b_,c_,d_=i*49+j,i*49+j+1,(i+1)*49+j+1,(i+1)*49+j; T+=[[a_,c_,b_],[a_,d_,c_]]
N=np.stack([np.tile(np.cos(ang),len(yy)),np.repeat([-.8,-.3,0,0,.3,.8],49),np.tile(np.sin(ang),len(yy))],1); N/=np.linalg.norm(N,axis=1,keepdims=True); w=np.zeros((len(X),25)); w[:,ID['hips']]=.75; w[:,ID['spine']]=.25
part('band',X,T,N,np.stack([np.tile(ang/TAU,len(yy)),np.repeat(np.linspace(0,1,len(yy)),49)],1),w,np.ones(len(X)))
# ---- shoes and socks: MakeHuman's running shoe, shape only (its picture has brand marks: we paint our own)
sx=corners(*B.fit(A+'clothes/shoes05/shoes05.mhclo')); Ns=normals(sx[0],sx[1]); 
key={}; 
for i,p in enumerate(sx[0]): key.setdefault(tuple(np.round(p,5)),[]).append(i)
for l in key.values():
    n=Ns[l].sum(0); Ns[l]=n/max(np.linalg.norm(n),1e-9)
low=sx[0][:,1].min(); X=sx[0]-[0,low,0]*np.clip(1-sx[0][:,1:2]/.08,0,1)
for i in range(len(X)):   # the sock goes round the leg, not through it
    if X[i,1]>.078:
        l_,n_,k_,d_=bvh.find_nearest(Vector(X[i])); g_=(X[i]-np.array(l_))@np.array(n_); X[i]+=np.array(n_)*max(0,.0022-g_)
Ws=np.zeros((len(X),25)); shin_=sm((X[:,1]-.040-np.maximum(0,X[:,2]-.02)*.8)/.050); toe_=sm((X[:,2]-.066)/.034)*(1-shin_)   # ankle and ball of the foot, nothing else
for sg,q in((1,'p'),(-1,'n')):
    i=(X[:,0]*sg)>0; Ws[i,ID['shin'+q]]=shin_[i]; Ws[i,ID['toe'+q]]=toe_[i]; Ws[i,ID['foot'+q]]=(1-shin_-toe_)[i]
part('shoes',X,sx[1],Ns,sx[2],Ws,np.ones(len(X))); print('shoes from',low,'to',sx[0][:,1].max())
# ---- how open each corner is to the sky and the room (soft shade in folds, under the jaw, round the eyes)
order=['skin','eyes','cards','jersey','shorts','band','shoes']; off=0; ax=[];at=[]
for k in order:
    if k=='cards': continue
    p=PARTS[k]; ax.append(p['X']); at.append(p['T']+off); off+=len(p['X'])
allv=BVHTree.FromPolygons([Vector(p) for p in np.concatenate(ax)],np.concatenate(at).tolist()); rng=np.random.default_rng(3); D=rng.normal(size=(40,3)); D/=np.linalg.norm(D,axis=1,keepdims=True)
for k in order:
    p=PARTS[k]; ao=np.ones(len(p['X']))
    if k!='cards':
        for i,(x,n) in enumerate(zip(p['X'],p['N'])):
            s=0;q=0
            for d in D:
                c=d@n
                if c<0: d=-d; c=-c
                if c<.08: continue
                h=allv.ray_cast(Vector(x+n*.0012),Vector(d),.12); q+=c; s+=c*(1 if h[0] is None else sm(h[3]/.12)*.9)
            ao[i]=s/max(q,1e-6)
    p['ao']=ao
# ---- write
OUT=B.HERE+'/../../../public/rebuild-data/hero/'; os.makedirs(OUT,exist_ok=True); [os.remove(f) for f in glob.glob(OUT+'*')]
raw=b''; meta={}
for k in order:
    p=PARTS[k]; n=len(p['X']); i=np.argsort(-p['W'],1)[:,:4]; w=np.take_along_axis(p['W'],i,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1); assert n<65536
    b=b''.join([np.round(p['X']*30000).astype('<i2').tobytes(),np.round(p['UV']*20000).clip(-32768,32767).astype('<i2').tobytes(),p['T'].astype('<u2').tobytes(),np.round(p['N']*127).astype('i1').tobytes(),i.astype('u1').tobytes(),wi.astype('u1').tobytes(),np.round(np.clip(p['ao'],0,1)*255).astype('u1').tobytes(),np.round(np.clip(p['a'],0,1)*255).astype('u1').tobytes(),np.round(np.clip(p['b'],0,1)*255).astype('u1').tobytes()])
    b+=b'\0'*(-len(b)%4); meta[k]=dict(v=n,t=len(p['T']),at=len(raw)); raw+=b; print(k,'corners',n,'triangles',len(p['T']))
# pictures
def load(p):
    im=bpy.data.images.load(p,check_existing=False); im.colorspace_settings.name='Non-Color'; w,h=im.size; return np.array(im.pixels[:],np.float32).reshape(h,w,4)
def save(a,name,q=88,alpha=False):
    im=bpy.data.images.new(name,a.shape[1],a.shape[0],alpha=alpha); im.colorspace_settings.name='Non-Color'; o=np.ones(a.shape[:2]+(4,),np.float32); o[...,:a.shape[2]]=a; im.pixels.foreach_set(o.ravel()); im.update(); s=bpy.context.scene; s.render.image_settings.file_format='WEBP'; s.render.image_settings.color_mode='RGBA' if alpha else 'RGB'; s.render.image_settings.quality=q; s.view_settings.view_transform='Raw'; im.filepath_raw=OUT+name; im.file_format='WEBP'; im.save(quality=q); print(name,os.path.getsize(OUT+name)//1024,'KB')
SK=A+'skins/mindfront_skin_male_african_middleage/skin_male_african_middleage'; D_=load(SK+'.png')[...,:3]; NR=load(SK+'_NRM.png')[...,:3]; SP=load(SK+'_SPEC.png')[...,0]; S=2048
# paint the head's own shaved hair out, so any hair can go on: the hair masks drawn in the picture's layout
def draw(vals):
    im=np.zeros((S,S),np.float32); hit=np.zeros((S,S),bool)
    for k in B.bodyF:
        if not head[B.F[k]].all(): continue
        for q in((0,1,2),(0,2,3)):
            uv=B.VT[[B.FT[k][j] for j in q]]*S-.5; v=vals[[B.F[k][j] for j in q]]; lo=np.floor(uv.min(0)).astype(int)-1; hi=np.ceil(uv.max(0)).astype(int)+2; lo=lo.clip(0,S-1); hi=hi.clip(1,S)
            gx,gy=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1])); a,b,c=uv; de=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
            if abs(de)<1e-9: continue
            w1=((gx-a[0])*(c[1]-a[1])-(c[0]-a[0])*(gy-a[1]))/de; w2=((b[0]-a[0])*(gy-a[1])-(gx-a[0])*(b[1]-a[1]))/de; ok=(w1>-.03)&(w2>-.03)&(w1+w2<1.03); im[gy[ok],gx[ok]]=(v[0]*(1-w1-w2)+v[1]*w1+v[2]*w2)[ok]; hit[gy[ok],gx[ok]]=True
    return im,hit
lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4); srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,0)**(1/2.4)-.055)
gx_,onhead=draw(X_); gy_=draw(y)[0]; gz_=draw(Z_)[0]; gl_=draw(lip)[0]; L=lin(D_)
fore=(sm((gy_-np.interp(around(gx_,gz_),*LINE)+.020)/.012)*sm((ear(gx_,gy_,gz_)-1.0)/.3)*onhead).astype(np.float32)
grow=np.stack([hairline(gx_,gy_,gz_,.0016)*onhead,beardline(gx_,gy_,gz_,gl_,.0030)*onhead,np.zeros((S,S))],2).astype(np.float32); have=onhead.copy()
for _ in range(10):   # past the edges of the drawn pieces, so no bald seam
    n_=np.zeros_like(grow); c_=np.zeros((S,S),np.float32)
    for dx,dy in((1,0),(-1,0),(0,1),(0,-1)): m_=np.roll(have,(dy,dx),(0,1)); n_+=np.roll(grow,(dy,dx),(0,1))*m_[...,None]; c_+=m_
    new=(~have)&(c_>0); grow[new]=n_[new]/c_[new][:,None]; have|=new 
isface=draw((np.abs(P[:,0])<.03).astype(float)*(np.abs(y-(eyey+.018))<.006)*(P[:,2]>.05))[0]>.6; tone=np.median(L[isface],0); print('skin in the picture',tone)
def blur(a,r):
    for ax in(0,1):
        c=np.cumsum(np.pad(a,[(r+1,r) if i==ax else (0,0) for i in range(a.ndim)],'edge'),ax); n=a.shape[ax]; a=(np.take(c,np.arange(2*r+1,2*r+1+n),ax)-np.take(c,np.arange(0,n),ax))/(2*r+1)
    return a
lum=L.mean(2); fine=(lum/np.maximum(blur(lum,10),1e-4)).clip(.75,1.25); src=(np.random.default_rng(1).random((S,S))-.5)*.10; clean=tone*(1+blur(src,1)[...,None])
low_=blur(blur(L,6),6); L=np.where(onhead[...,None],L,low_*(L/np.maximum(low_,1e-4)).clip(.86,1.12)); big=blur(blur(L,60),60); L=np.where(onhead[...,None],L,L*(tone/np.maximum(big,1e-3)).clip(.55,1.9)**.75)
R=L*(1-fore[...,None])+clean*fore[...,None]
# outside the drawn pieces: plain skin, so edges never go dark from far away
empty=(D_.max(2)<.03)&~onhead; 
for _ in range(1): R[empty]=tone
R=R/tone*.42   # 0.42 = "his own skin tone"; the game multiplies any tone in
save(srgb(np.clip(R,0,1)).astype(np.float32),'skin.webp',86); NR2=NR.copy(); mm=fore[...,None]; NR2=NR2*(1-mm)+np.array([.5,.5,1.],np.float32)*mm; pack3=np.stack([NR2[...,0],NR2[...,1],SP*(1-fore)+.42*fore],2); save(pack3.astype(np.float32),'relief.webp',90)
def small(a,w,h): 
    fy,fx=a.shape[0]//h,a.shape[1]//w; return a[:h*fy,:w*fx].reshape(h,fy,w,fx,-1).mean((1,3))
save(small(grow,1024,1024).astype(np.float32),'grow.webp',92); b=load(A+f'eyebrows/{BROW}/{BROW}.png'); l=load(A+f'eyelashes/{LASH}/{LASH}.png'); print('cards',b.shape,l.shape); ca=np.concatenate([small(b[...,3:],512,512),small(l[...,3:],512,512)],1); save(np.repeat(ca,3,2),'cards.webp',90)
open(OUT+'man.bin','wb').write(raw); ver=hashlib.sha1(b''.join(open(f,'rb').read() for f in sorted(glob.glob(OUT+'*')))).hexdigest()[:8]
for f in glob.glob(OUT+'*'): r,e=os.path.splitext(f); os.rename(f,r+'-'+ver+e)
open(B.HERE+'/../../../src/components/rebuild/athlete/hero-data.ts','w',newline='\n').write('// Written by scripts/athlete/hero/pack.py: what is where in public/rebuild-data/hero/.\nexport const HERO = { version: "%s" } as const;\nexport const HERO_PARTS = %s as const;\n'%(ver,json.dumps(meta)))
print('man.bin',len(raw)//1024,'KB version',ver,'triangles',sum(m['t'] for m in meta.values()))
