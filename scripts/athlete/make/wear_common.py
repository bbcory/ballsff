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
