import numpy as np,base64,json
from scipy.ndimage import gaussian_filter1d as gf
z=np.load('/tmp/mhx/stage2.npz');Q=z['Q'];TR=z['TR'];W=z['W'];C=z['C'];N=z['N'];X=z['X'];FW=z['FW'];F=z['F'];E=z['E']; js=json.load(open('/tmp/mhx/stage1.json'))
TAU=2*np.pi
head=X[(FW.argmax(1)==3)]; fr=head[(np.abs(head[:,0])<.004)&(head[:,2]>.02)]; o=np.argsort(fr[:,1]); print('profile',[(round(a,3),round(b,3)) for a,b in fr[o][::3][:,1:3]][:40])
P=[];NN=[];UV=[];BI=[];BW=[];CO=[];ZN=[];T=[]
def add(p,n,uv,w,c,zn):
    P.append(p);NN.append(n);UV.append(uv);i=np.argsort(-w)[:4];v=w[i]/w[i].sum();BI.append(i);BW.append(v);CO.append(c);ZN.append(zn);return len(P)-1
CHIN=.874; YS=[.0,.84,CHIN,.9015,.9125,.9352,.9665,.9924]; VS=[1,.93,.80,.64,.548,.435,.262,0]
AG=np.radians([0,14.7,35,90,180]);UG=[0,.06,.125,.215,.5]
def huv(p):
    a=np.arctan2(p[0],p[2]+.004); u=.5+np.sign(a)*np.interp(abs(a),AG,UG); return (u,np.interp(p[1],YS,VS))
hd=(W.argmax(1)==3)|(E)
memo={}
for t in TR:
    isH=hd[t].all(); u=[huv(Q[i]) for i in t] if isH else None; ids=[]
    if isH:
        us=np.array([a[0] for a in u])
        if us.max()-us.min()>.5: us=np.where(us<.5,us+1,us)
        us=np.clip(us,0,1)
        # the crown: a corner on the axis takes the others' side
        for k,i in enumerate(t):
            if np.hypot(Q[i][0],Q[i][2]+.004)<.004: us[k]=np.delete(us,k).mean()
    for k,i in enumerate(t):
        key=(i,round(float(us[k]),3) if isH else -1)
        if key not in memo: memo[key]=add(Q[i],N[i],(us[k],u[k][1]) if isH else (0,0),W[i],C[i],1 if isH else 0)
        ids.append(memo[key])
    T.append(ids)
nb=len(P)
# clothes: hang off the widest thing under them
dom=FW.argmax(1); vv=sorted(set(F.ravel())); XB=X[vv]; DB=dom[vv]
def support(pts,cx,cz,n,sm):
    f=np.arange(n)/n; d=np.stack([-np.cos(f*TAU),np.sin(f*TAU)],1); r=((pts[:,[0,2]]-[cx,cz])@d.T).max(0); return gf(r,sm,mode='wrap'),d
def cloth(rings,n,uv,wt,zn,flip=False):
    rows=[]
    for k,(y,cx,cz,r,d) in enumerate(rings):
        row=[]
        for j in range(n+1):
            q=j%n; p=np.array([cx+d[q,0]*r[q],y,cz+d[q,1]*r[q]]); row.append(p)
        rows.append(row)
    G=np.array(rows); a=np.gradient(G,axis=0); b=np.gradient(np.concatenate([G[:,-2:-1],G,G[:,1:2]],1),axis=1)[:,1:-1]; nn=np.cross(a,b); nn/=np.linalg.norm(nn,axis=2,keepdims=True)
    cen=np.array([[r[1],r[0],r[2]] for r in rings]); 
    if ((G-cen[:,None])*nn).sum()<0: nn=-nn
    I=[[add(G[k,j],nn[k,j],uv(j/n,k),wt(rings[k][0],G[k,j]),1.0,zn) for j in range(n+1)] for k in range(len(rings))]
    for k in range(len(rings)-1):
        for j in range(n):
            q=[I[k][j],I[k][j+1],I[k+1][j+1],I[k+1][j]]; pa=[np.array(P[i]) for i in q]; g=np.cross(pa[1]-pa[0],pa[3]-pa[0])
            T.extend([[q[0],q[1],q[3]],[q[1],q[2],q[3]]] if g@NN[q[0]]>0 else [[q[0],q[3],q[1]],[q[1],q[3],q[2]]])
n=28; tor=np.isin(DB,(1,2,3)); YJ=[.583,.6,.625,.655,.69,.725,.755,.782,.803,.82,.834,.846,.856]; R=[]; prev=None
for y in YJ[::-1]:
    m=tor&(np.abs(XB[:,1]-y)<.010); cz=.006; r,d=support(XB[m],0,cz,n,1.0); ease=np.interp(y,[.58,.62,.7,.8,.856],[.008,.013,.011,.006,.004]); r=r+ease
    if y<.75 and prev is not None: r=np.maximum(r,prev*np.interp(y,[.58,.66,.75],[.93,.965,.97])); 
    if y<=.60: r=r*.985
    prev=r
    # over the chest and shoulders it lies on him, not on the widest line around him
    k=float(np.interp(y,[.755,.82],[0,1]))
    if k>0:
        sl=XB[np.isin(DB,(2,3))&(np.abs(XB[:,1]-y)<.012)]; ang=np.arctan2(sl[:,2]-cz,-sl[:,0]); rad=np.hypot(sl[:,2]-cz,sl[:,0]); real=[]
        for q in range(n):
            da=np.abs((ang-q/n*TAU+np.pi)%TAU-np.pi); w=da<.16; real.append(np.nan if not w.any() else np.sort(rad[w])[-2:].mean())
        real=np.array(real); ok=~np.isnan(real); real=np.interp(np.arange(n),np.arange(n)[ok],real[ok],period=n); real=np.maximum(gf(real,.8,mode='wrap'),real-.003)+.007
        r=r*(1-k)+np.minimum(r,real)*k
    R.append((y,0,cz,r,d))
R=R[::-1]
def wj(y,p): w=np.zeros(16); t=np.interp(y,[.585,.62,.67,.72],[0,.15,.6,1]); w[1]=1-t; w[2]=t; return w
cloth(R,n,lambda f,k:(f,(YJ[k]-.583)/(.856-.583)),wj,2)
# straps: over the top of the shoulder, front edge of the jersey to the back edge, lying on him
WJ=512.; ye,cx_,cz_,re,de=R[-1]
def ringp(f): x=(f%1)*n; i=int(x); t=x-i; g=lambda j:np.array([cx_+de[j%n,0]*re[j%n],ye,cz_+de[j%n,1]*re[j%n]]); return g(i)*(1-t)+g(i+1)*t
UPM=np.isin(DB,(2,3))|(DB>3); 
def topy(x,z):
    d2=(XB[:,0]-x)**2+(XB[:,2]-z)**2; m=(d2<.011**2)&(XB[:,1]>.78)&(DB==2); m=m if m.any() else (d2<.02**2)&(XB[:,1]>.78)&(XB[:,1]<.88); return min(.878,np.sort(XB[m,1])[-3:].mean()) if m.any() else 0
def nearw(p): i=np.argmin(((XB-p)**2).sum(1)); return FW[vv[i]]
for sg in(-1,1):
    fs=np.linspace(.0865,.25-45/WJ,4); SG=9; G=np.zeros((SG+1,4,3))
    for c,f in enumerate(fs):
        a=ringp(f if sg<0 else .5-f); b=ringp(1-f if sg<0 else .5+f); ys=[]
        for k in range(SG+1):
            t=k/SG; p=a*(1-t)+b*t; mx=sg*np.interp(c,[0,3],[.071,.045]); p[0]+=(mx-p[0])*min(1,np.sin(np.pi*t)*1.15); y=topy(p[0],p[2]); ys.append(y+.006 if 0<k<SG and y else ye); G[k,c]=p
        ys=np.array(ys); ys[1:-1]=np.maximum(gf(ys,1.2,mode='nearest')[1:-1],ys[1:-1]-.002); 
        # cloth is pulled tight: it never dips between two high points
        ys=np.array([max(ys[k],max(ys[i]+(ys[j]-ys[i])*(k-i)/(j-i) for i in range(k) for j in range(k+1,SG+1))) if 0<k<SG else ys[k] for k in range(SG+1)]); G[:,c,1]=ys
    print('ends',G[0].round(3).tolist(),G[-1].round(3).tolist()); print('strap',G[:,:,1].round(3).tolist())
    nn=np.cross(np.gradient(G,axis=0),np.gradient(G,axis=1)); nn/=np.linalg.norm(nn,axis=2,keepdims=True); nn*=np.sign(nn[SG//2,1,1])
    I=[]
    for k in range(SG+1):
        t=np.sin(np.pi*k/SG); row=[]
        for c,f in enumerate(fs):
            w=np.zeros(16); w[2]=1; w=w*(1-t)+nearw(G[k,c])[:16]*t if len(FW[0])>=16 else w
            row.append(add(G[k,c],nn[k,c],(f if sg<0 else .5-f,.985),w,1.0,2))
        I.append(row)
    for k in range(SG):
        for c in range(3):
            q=[I[k][c],I[k][c+1],I[k+1][c+1],I[k+1][c]]; pa=[np.array(P[i]) for i in q]; g=np.cross(pa[1]-pa[0],pa[3]-pa[0])
            T.extend([[q[0],q[1],q[3]],[q[1],q[2],q[3]]] if g@NN[q[0]]>0 else [[q[0],q[3],q[1]],[q[1],q[3],q[2]]])
YS_=[.47,.5,.54,.575,.6]; S=[]
for y in YS_:
    m=np.isin(DB,(1,10,13))&(np.abs(XB[:,1]-y)<.012); r,d=support(XB[m],0,.004,n,1.0); S.append((y,0,.004,r+np.interp(y,[.47,.55,.6],[.012,.012,.005]),d))
def ws(y,p): w=np.zeros(16); w[1]=1; return w
def wsl(y,p):
    w=np.zeros(16); t=np.interp(y,[.47,.53],[.45,0])*min(1,abs(p[0])/.05); w[1]=1-t; w[13 if p[0]>0 else 10]=t; return w
cloth(S,n,lambda f,k:(f,.66+.34*(YS_[k]-.47)/(.6-.47)),wsl,3)
YL=[.325,.36,.40,.44,.475,.505]
for sg,b in((1,13),(-1,10)):
    L=[]; big=None
    for y in YL[::-1]:
        m=(DB==b)&(np.abs(XB[:,1]-y)<.012); cx=sg*.045; r,d=support(XB[m],cx,.012,16,1.0); r=r+np.interp(y,[.32,.4,.5],[.017,.013,.004]); r=np.maximum(r,big*.985) if big is not None else r; big=r; L.append((y,cx,.012 if y>.4 else .010,r,d))
    def wl(y,p,b=b): w=np.zeros(16); t=np.interp(y,[.40,.46,.51],[1,.8,.35]); w[1]=1-t; w[b]=t; return w
    cloth(L[::-1],16,lambda f,k:(f if sg>0 else (1.5-f)%1.0001,.66*(YL[k]-.325)/(.505-.325)),wl,3)
P=np.array(P);NN=np.array(NN);UV=np.array(UV);BI=np.array(BI);BW=np.array(BW);CO=np.array(CO);T=np.array(T)
print('total verts',len(P),'body',nb,'tris',len(T))
w=np.round(BW*255).astype(int); w[:,0]+=255-w.sum(1)
raw=b''.join([np.round(P*30000).astype('<i2').tobytes(),np.round(np.clip(UV,-.2,1.6)*20000).astype('<i2').tobytes(),T.astype('<u2').tobytes(),np.round(NN*127).astype('i1').tobytes(),BI.astype('u1').tobytes(),w.astype('u1').tobytes(),np.round(np.clip(CO,0,1.2)*200).astype('u1').tobytes(),np.array(ZN).astype('u1').tobytes()])
open('/home/claude/ballsff/src/components/rebuild/nba/gameday/body-data.ts','w').write('// Written by scripts/rebuild-nba/mocap (see README there). One athletic male body with a jersey and shorts, in heights, already\n// standing on the rig in player3d.ts. Source: the MakeHuman base mesh and targets, released CC0 (no rights reserved).\nexport const BODY = { v: %d, t: %d, data: "%s" } as const;\n'%(len(P),len(T),base64.b64encode(raw).decode()))
import os; print(os.path.getsize('/home/claude/ballsff/src/components/rebuild/nba/gameday/body-data.ts'))
