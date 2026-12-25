# Clay: soft shapes joined into one skin. Points are heights on the standing body (docs/skeleton.md): x to his left, y up,
# z ahead. A shape is a function from points (n,3) to how far outside it they are.
import numpy as np
F=np.float32
def ell(p,c,r,rot=None):
    q=p-np.array(c,F)
    if rot is not None: q=q@rot
    r=np.array(r,F); k0=np.linalg.norm(q/r,axis=1); k1=np.linalg.norm(q/(r*r),axis=1)
    return k0*(k0-1)/np.maximum(k1,1e-6)
def cone(p,a,b,ra,rb):
    a=np.array(a,F);b=np.array(b,F); d=b-a; t=np.clip(((p-a)@d)/(d@d),0,1); return np.linalg.norm(p-a-t[:,None]*d,axis=1)-(ra+(rb-ra)*t)
def path(p,pts,rs,k=.006):
    out=None
    for i in range(len(pts)-1):
        d=cone(p,pts[i],pts[i+1],rs[i],rs[i+1]); out=d if out is None else np.minimum(out,d)
    return out
def box(p,c,h,r,rot=None):
    q=p-np.array(c,F)
    if rot is not None: q=q@rot
    q=np.abs(q)-(np.array(h,F)-r); return np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(q.max(1),0)-r
def add(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def cut(a,b,k): return -add(-a,b,k)
def both(a,b,k): return -add(-a,-b,k)
def turn(x=0,y=0,z=0):
    x,y,z=np.radians([x,y,z]); c,s=np.cos,np.sin
    return (np.array([[c(z),-s(z),0],[s(z),c(z),0],[0,0,1]])@np.array([[c(y),0,s(y)],[0,1,0],[-s(y),0,c(y)]])@np.array([[1,0,0],[0,c(x),-s(x)],[0,s(x),c(x)]])).astype(F)
def frame(x,y,z): return np.stack([x,y,z],1).astype(F)
unit=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
def slope(f,p,e=4e-4):
    g=np.zeros_like(p)
    for k in range(3):
        d=np.zeros(3,F); d[k]=e; g[:,k]=f(p+d)-f(p-d)
    return unit(g)
def seat(f,p,n=4,e=4e-4):
    """moves points onto the skin"""
    for _ in range(n):
        d=f(p); p=p-(d[:,None]*slope(f,p,e)).astype(F)*.9
    return p
def skin(f,lo,hi,h,B=8,slack=1.8):
    """the surface of f as four-cornered faces about h across: only looks near it"""
    lo=np.array(lo,F); n=np.ceil((np.array(hi)-lo)/(h*B)).astype(int)
    g=np.stack(np.meshgrid(*[np.arange(k) for k in n],indexing='ij'),-1).reshape(-1,3)
    d=np.concatenate([f((lo+(c+.5)*h*B).astype(F)) for c in np.array_split(g,max(1,len(g)//200000))]); g=g[np.abs(d)<h*B*slack]
    o=np.stack(np.meshgrid(*[np.arange(B+1)]*3,indexing='ij'),-1).reshape(-1,3); S=B+1; N=(n*B+4).astype(np.int64)
    key=lambda c:((c[...,0]+1)*N[1]+(c[...,1]+1))*N[2]+(c[...,2]+1)
    K=[];V=[];Q=[]
    for part in np.array_split(g,max(1,len(g)//600)):
        pts=part[:,None]*B+o[None]; D=np.concatenate([f((lo+c*h).astype(F)) for c in np.array_split(pts.reshape(-1,3),max(1,pts.shape[0]*S**3//400000))]).reshape(-1,S,S,S); s=D<0
        ci=np.stack(np.meshgrid(*[np.arange(B)]*3,indexing='ij'),-1).reshape(-1,3); cnt=np.zeros((len(part),B,B,B),np.int16); acc=np.zeros((len(part),B,B,B,3),F)
        sl=lambda a,b:slice(a,B+a) if b else slice(0,B)
        for ax in range(3):
            A=[slice(None)]*4; C=[slice(None)]*4; A[ax+1]=slice(0,B); C[ax+1]=slice(1,S); d0,d1=D[tuple(A)],D[tuple(C)]; x=(s[tuple(A)]!=s[tuple(C)]); t=np.where(x,d0/np.where(x,d0-d1,1),0)
            u,v=[k for k in range(3) if k!=ax]
            for i in(0,1):
                for j in(0,1):
                    sx=[slice(None)]*4; sx[u+1]=slice(i,B+i); sx[v+1]=slice(j,B+j); xx=x[tuple(sx)]; tt=t[tuple(sx)]; cnt+=xx; acc[...,ax]+=tt; acc[...,u]+=i*xx; acc[...,v]+=j*xx
            sx=[slice(None)]*4; sx[u+1]=slice(0,B); sx[v+1]=slice(0,B); b,cx,cy,cz=np.nonzero(x[tuple(sx)])
            if len(b):
                c=part[b]*B+np.stack([cx,cy,cz],1); eu=np.eye(3,dtype=int)[u]; ev=np.eye(3,dtype=int)[v]; q=np.stack([key(c-eu-ev),key(c-ev),key(c),key(c-eu)],1); inside=s[tuple(sx)][b,cx,cy,cz]; flip=inside^(ax==1); q[~flip]=q[~flip][:,::-1]; Q.append(q)
        b,cx,cy,cz=np.nonzero(cnt); c=part[b]*B+np.stack([cx,cy,cz],1); K.append(key(c)); V.append(lo+(c+acc[b,cx,cy,cz]/cnt[b,cx,cy,cz][:,None])*h)
    K=np.concatenate(K);V=np.concatenate(V).astype(F);Q=np.concatenate(Q); i=np.argsort(K);K=K[i];V=V[i]; j=np.searchsorted(K,Q).clip(0,len(K)-1); ok=(K[j]==Q).all(1); j=j[ok]
    used=np.unique(j); m=np.zeros(len(K),int); m[used]=np.arange(len(used)); return V[used],m[j]
