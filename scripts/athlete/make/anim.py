# Moves real recordings (CMU motion capture) onto the athlete's skeleton: whole-body rotations, looped or cut, 30 a second.
import sys,json,numpy as np; sys.path.insert(0,'/home/claude/ballsff/scripts/rebuild-nba/mocap/motion')
from bvh import fk,load
from scipy.spatial.transform import Rotation as R, Slerp
from scipy.ndimage import gaussian_filter1d as gf
rig=json.load(open('/tmp/ath/w/rig.json')); NM=rig['names']; PA=rig['par']; JP=np.array(rig['joints']); ID={n:i for i,n in enumerate(NM)}; NB=len(NM)
S={'hips':'Hips','spine':'Spine','chest':'Spine1','neck':'Neck','head':'Head'}
for s,L in(('p','Left'),('n','Right')): S.update({'clav'+s:L+'Shoulder','arm'+s:L+'Arm','fore'+s:L+'ForeArm','hand'+s:L+'Hand','thigh'+s:L+'UpLeg','shin'+s:L+'Leg','foot'+s:L+'Foot','toe'+s:L+'ToeBase'})
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def take(name,t0=0,t1=None):
    p='/tmp/ath/bvh/'+name+'.bvh'; P,G,ft=fk(p); J,par,off,ch,D,_=load(p); o={j:off[i] for i,j in enumerate(J)}
    n0=int(round(t0/ft)); n1=len(D) if t1 is None else min(len(D),int(round(t1/ft))); n0=max(n0,1)
    idx=np.arange(n0,n1); g={}
    for b,sj in S.items():
        A=np.eye(3)
        for s,L in(('p','Left'),('n','Right')):
            for a,c,sc in(('arm','fore','ForeArm'),('fore','hand','Hand'),('thigh','shin','Leg'),('shin','foot','Foot')):
                if b==a+s: A=align(JP[ID[c+s]]-JP[ID[b]],o[L+sc])
            if b=='hand'+s: A=align(JP[ID['fing'+s]]-JP[ID[b]],o[L+'FingerBase'] if np.linalg.norm(o.get(L+'FingerBase',np.zeros(3)))>1e-6 else o[L+'Hand'])
            if b in('foot'+s,'toe'+s): d=JP[ID['toe'+s]]-JP[ID['foot'+s]]; d=np.array([d[0],0,d[2]]); A=align(d,np.array([0,0,1.]))
        g[b]=G[sj][idx]@A
    leg=np.linalg.norm(o['LeftLeg'])+np.linalg.norm(o['LeftFoot']); k=(np.linalg.norm(JP[ID['shinp']]-JP[ID['thighp']])+np.linalg.norm(JP[ID['footp']]-JP[ID['shinp']]))/leg
    hip=P['Hips'][idx]*k
    Q=np.zeros((len(idx),NB,4)); Q[...,3]=1
    GQ={b:R.from_matrix(m) for b,m in g.items()}
    for i,b in enumerate(NM):
        if b not in GQ: continue
        q=GQ[b] if PA[i]<0 else GQ[NM[PA[i]]].inv()*GQ[b]
        Q[:,i]=q.as_quat()
    # half the forearm's own turn goes to the bone half way down it, so the skin doesn't wring at the elbow
    for s in 'pn':
        i=ID['fore'+s]; ax=JP[ID['hand'+s]]-JP[i]; ax/=np.linalg.norm(ax); q=Q[:,i]; d=q[:,:3]@ax; tw=np.concatenate([d[:,None]*ax,q[:,3:]],1); tw/=np.linalg.norm(tw,axis=1,keepdims=True); tw[tw[:,3]<0]*=-1
        r=R.from_quat(tw).as_rotvec(); h=R.from_rotvec(r*.45); Q[:,i]=(R.from_quat(q)*h.inv()).as_quat(); Q[:,ID['twist'+s]]=h.as_quat(); j=ID['hand'+s]
        # the hand hangs from the forearm bone, not the twist bone: give it the turn back
        Q[:,j]=(h*R.from_quat(Q[:,j])).as_quat()
    # to 30 a second
    m=int(round(len(idx)*ft*30)); t=np.arange(len(idx))*ft; T=np.minimum(np.arange(m)/30,t[-1])
    q=np.zeros((m,NB,4)); 
    for i in range(NB): q[:,i]=Slerp(t,R.from_quat(Q[:,i]))(T).as_quat()
    h=np.stack([np.interp(T,t,gf(hip[:,c],2)) for c in range(3)],1)
    return q,h
def world(q,h):
    n=len(q); G=[None]*NB; X=np.zeros((n,NB,3))
    for i in range(NB):
        L=R.from_quat(q[:,i])
        if PA[i]<0: G[i]=L; X[:,i]=h
        else: G[i]=G[PA[i]]*L; X[:,i]=X[:,PA[i]]+G[PA[i]].apply(JP[i]-JP[PA[i]])
    return G,X
def floor(q,h,pct=2):
    _,X=world(q,h); lo=np.minimum(np.minimum(X[:,ID['toep'],1],X[:,ID['toen'],1])-.014,np.minimum(X[:,ID['footp'],1],X[:,ID['footn'],1])-.042); h=h.copy(); h[:,1]-=np.percentile(lo,pct); return h
def heading(q,h,mode='move'):
    G,X=world(q,h)
    if mode=='move': d=h[-1]-h[0]
    elif mode=='body': d=G[0].apply([0,0,1.]).mean(0)
    elif mode=='first': d=G[0].apply([0,0,1.])[:3].mean(0)
    elif isinstance(mode,float): k=int(mode*(len(q)-1)); d=G[ID['chest']].apply([0,0,1.])[max(0,k-1):k+2].mean(0)
    a=np.arctan2(d[0],d[2]); return a
def turn(q,h,a):
    r=R.from_rotvec([0,-a,0]); q=q.copy(); q[:,0]=(r*R.from_quat(q[:,0])).as_quat(); h=r.apply(h); return q,h
def mirror(q,h):
    q=q.copy(); m=np.array([1,-1,-1,1.]); o=q*m; sw=[ID[(n[:-1]+('n' if n[-1]=='p' else 'p'))] if n not in('hips','spine','chest','neck','head') else i for i,n in enumerate(NM)]; o=o[:,sw]; h=h*[-1,1,1]; return o,h
def loop(q,h,tmin,tmax,face='move',ov=.16):
    """best whole cycle in there; its end melted into its start; travel taken out"""
    a=heading(q,h,face); q,h=turn(q,h,a); G,X=world(q,h); rel=X-h[:,None]*[1,0,1]; v=np.gradient(rel,axis=0)*30; best=(9e9,)
    n=len(q); e=max(2,int(.0*30))
    for i in range(0,n):
        for L in range(int(tmin*30),int(tmax*30)+1):
            if i+L>=n: break
            d=((rel[i]-rel[i+L])**2).sum()+.012*((v[i]-v[i+L])**2).sum()
            if d<best[0]: best=(d,i,L)
    d,i,L=best; w=max(2,int(L*ov)); out=q[i:i+L].copy(); hh=h[i:i+L+1].copy(); vel=(hh[-1]-hh[0])/(L/30); hh=hh[:-1]-np.outer(np.arange(L)/30,vel*[1,0,1]); hh-=hh.mean(0)*[1,0,1]
    # spread what doesn't close over the whole loop
    for b in range(NB):
        a0=R.from_quat(q[i,b]); a1=R.from_quat(q[i+L,b]); e_=(a1.inv()*a0).as_rotvec(); out[:,b]=(R.from_quat(out[:,b])*R.from_rotvec(np.outer(np.arange(L)/L,e_))).as_quat()
    dy=h[i,1]-h[i+L,1]; hh[:,1]+=np.arange(L)/L*dy
    print('   loop err %.4f start %.2f len %.2f v %.2f %.2f'%(d,i/30,L/30,vel[0],vel[2])); return out,floor(out,hh),vel
def level_heading(q,h):
    return q,h
C={}
def put(name,q,h,vel=(0,0,0),lp=True,**k):
    G,X=world(q,h); ct=[]
    for s in 'pn':
        t=X[:,ID['toe'+s]]; f=X[:,ID['foot'+s]]; vt=np.linalg.norm(np.gradient(np.concatenate([t[-1:],t,t[:1]]) if lp else np.pad(t,((1,1),(0,0)),'edge'),axis=0)[1:-1]*30*[1,0,1]+np.array(vel)*[1,0,1],axis=1); ct.append((t[:,1]<np.percentile(t[:,1],8)+.012)&(vt<.9))
    for b in range(NB):
        for i in range(1,len(q)):
            if q[i,b]@q[i-1,b]<0: q[i,b]*=-1
    C[name]=dict(q=q,h=h,v=[float(vel[0]),float(vel[2])],loop=lp,c=np.array(ct).T,**k)
    print(name,'frames',len(q),'v',np.round(vel,2),'hip %.3f..%.3f'%(h[:,1].min(),h[:,1].max()),'contact p %.2f n %.2f'%(ct[0].mean(),ct[1].mean()))
def sidefirst(q,h):
    """every stride starts as his left (p) foot is planted furthest ahead"""
    _,X=world(q,h); k=int(np.argmax(X[:,ID['footp'],2]-X[:,ID['footn'],2])); return np.roll(q,-k,0),np.roll(h,-k,0)
exec(open('/tmp/ath/clips.py').read())
import pickle; pickle.dump(C,open('/tmp/ath/w/clips.pkl','wb'))
# ---- pack: rotations as int16, hips as int16 (tenths of a thousandth of a height), planted feet as bits
meta={};buf=b''
for n,c in C.items():
    meta[n]=dict(n=len(c['q']),o=len(buf)//2,v=[round(x,3) for x in c['v']],loop=int(c['loop']),**({'at':c['at']} if 'at' in c else {}))
    a=np.concatenate([np.round(c['q']*32767).reshape(len(c['q']),-1),np.round(c['h']*10000),(c['c'][:,:1]+2*c['c'][:,1:])],1).astype('<i2'); buf+=a.tobytes()
json.dump(dict(meta=meta,nb=NB),open('/tmp/ath/w/clips.json','w')); open('/tmp/ath/w/clips.bin','wb').write(buf); import gzip; print('bytes',len(buf),'gz',len(gzip.compress(buf)))
