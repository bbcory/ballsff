import sys; sys.path.insert(0,'/tmp/mo'); from bvh import *
RL,RA=0.48,0.32  # rig leg (thigh+shin) and arm lengths, in heights
HX,HY,HJ=0.05,0.56,0.525; SX,SY,CY=0.133,0.808,0.63; ANK=0.045
def eul(R): # YXZ
    x=np.arcsin(np.clip(-R[...,1,2],-1,1)); y=np.arctan2(R[...,0,2],R[...,2,2]); z=np.arctan2(R[...,1,0],R[...,1,1]); return x,y,z
def yawR(a): 
    c,s=np.cos(a),np.sin(a); R=np.zeros(np.shape(a)+(3,3)); R[...,0,0]=c;R[...,0,2]=s;R[...,2,0]=-s;R[...,2,2]=c;R[...,1,1]=1; return R
def smooth(x,k):
    if k<2: return x
    w=np.hanning(k+2)[1:-1]; w/=w.sum(); pad=np.pad(x,[(k,k)]+[(0,0)]*(x.ndim-1),mode='edge'); 
    return np.apply_along_axis(lambda v:np.convolve(v,w,'same'),0,pad)[k:-k]
cache={}
def clip(name):
    if name in cache: return cache[name]
    P,G,ft=fk('/tmp/mo/%s.bvh'%name)
    leg=np.mean([np.linalg.norm(P[s+'UpLeg'][0]-P[s+'Leg'][0])+np.linalg.norm(P[s+'Leg'][0]-P[s+'Foot'][0]) for s in('Left','Right')])
    arm=np.mean([np.linalg.norm(P[s+'Arm'][0]-P[s+'ForeArm'][0])+np.linalg.norm(P[s+'ForeArm'][0]-P[s+'Hand'][0]) for s in('Left','Right')])
    k=RL/leg # heights per unit
    f=G['Hips'][:,:,2]; head=np.unwrap(np.arctan2(f[:,0],f[:,2]))
    cache[name]=(P,G,ft,k,RA/arm,head); return cache[name]
def chan(name,a,b,heading=None,trav=True):
    """Channels over frames a..b in player space. heading: 'mean' | 'follow'."""
    P,G,ft,k,ka,head=clip(name); s=slice(a,b)
    hd=head[s]; h=smooth(hd[:,None],31)[:,0] if heading=='follow' else np.full(b-a,hd.mean())
    Ri=yawR(-h); loc=lambda v:np.einsum('nij,nj->ni',Ri,v)
    n=b-a; hips=P['Hips'][s]
    ank=np.concatenate([P['LeftFoot'][:,1],P['RightFoot'][:,1]]); g=np.percentile(np.minimum(P['LeftFoot'][s][:,1],P['RightFoot'][s][:,1]),6)
    Rh=Ri@G['Hips'][s]; Rc=Ri@G['Spine1'][s]; rel=np.swapaxes(Rh,1,2)@Rc
    hx,hy,hz=eul(Rh); cx,cy,cz=eul(rel)
    up=(P['LeftUpLeg'][s]+P['RightUpLeg'][s])/2
    y=k*(up[:,1]-g)+ANK+(HY-HJ)
    hp=np.stack([np.zeros(n),y,np.zeros(n)],1)
    out={'hy':y,'hp':hx,'hw':hy,'hr':hz,'cp':cx,'cw':cy,'cr':cz}
    chp=hp+np.einsum('nij,j->ni',Rh,np.array([0,CY-HY,0]))
    # rig 'R' is at +x, which is the body's LEFT
    for r,m,sg in(('R','Left',1),('L','Right',-1)):
        hj=hp+np.einsum('nij,j->ni',Rh,np.array([sg*HX,HJ-HY,0]))
        ft_=hj+k*loc(P[m+'Foot'][s]-P[m+'UpLeg'][s]); 
        kn=k*loc(P[m+'Leg'][s]-(P[m+'UpLeg'][s]+P[m+'Foot'][s])/2)
        toe=loc(P[m+'ToeBase'][s]-P[m+'Foot'][s]); L=np.linalg.norm(toe,axis=1)
        pit=-np.arcsin(np.clip(toe[:,1]/L,-1,1)); low=P[m+'Foot'][:,1]<np.percentile(P[m+'Foot'][:,1],25); ta=P[m+'ToeBase']-P[m+'Foot']; rest=np.median(-np.arcsin(np.clip(ta[low][:,1]/np.linalg.norm(ta[low],axis=1),-1,1)))
        sh=chp+np.einsum('nij,j->ni',Rc,np.array([sg*SX,SY-CY,0]))
        hd_=sh+ka*loc(P[m+'Hand'][s]-P[m+'Arm'][s])
        el=ka*loc(P[m+'ForeArm'][s]-(P[m+'Arm'][s]+P[m+'Hand'][s])/2)
        out['f'+r]=ft_; out['k'+r]=kn; out['p'+r]=pit-rest; out['h'+r]=hd_; out['e'+r]=el
        out['t'+r]=np.arctan2(toe[:,0],toe[:,2])
    v=np.gradient(smooth(hips,9),axis=0)/ft*k; out['v']=loc(v)
    return out,ft
KEYS=['hy','hp','hw','hr','cp','cw','cr','fR','fL','pR','pL','tR','tL','kR','kL','hR','hL','eR','eL']
def pack(o): return np.concatenate([o[q].reshape(len(o['hy']),-1) for q in KEYS],1)
def cycles(name,a=0,b=None):
    P,G,ft,k,ka,head=clip(name); b=b or len(head); o,ft=chan(name,a,b,'follow'); v=o['v']; 
    m=smooth(v,41); d=m/np.maximum(np.linalg.norm(m[:,[0,2]],axis=1),1e-6)[:,None]
    sR=smooth(((o['fR']-o['fL'])[:,[0,2]]*d[:,[0,2]]).sum(1)[:,None],9)[:,0]
    pk=[i for i in range(2,len(sR)-2) if sR[i]>=sR[i-1] and sR[i]>sR[i+1] and sR[i]>0.05]
    X=pack(o); res=[]
    for i in range(len(pk)):
        for j in range(i+1,min(i+3,len(pk))):
            A,B=pk[i],pk[j]
            if not .28<(B-A)*ft<1.5: continue
            err=np.sqrt(((X[A]-X[B])**2).sum()); sp=v[A:B].mean(0); res.append((round(err,3),A+a,B+a,round((B-A)*ft,2),[round(float(q),2) for q in sp]))
    return sorted(res)[:6]
if __name__=='__main__':
    for n in sys.argv[1:]:
        try: print(n); [print('   ',c) for c in cycles(n)]
        except Exception as e: print(n,'ERR',e)
