import sys,json; sys.path.insert(0,'/tmp/mo'); from ex import *
LAY=[]; 
for q in KEYS: LAY+= [q] if q in('hy','hp','hw','hr','cp','cw','cr','pR','pL','tR','tL') else [q+c for c in 'xyz']
C={}
def rs(X,n,loop):
    t=np.linspace(0,len(X),n,endpoint=False) if loop else np.linspace(0,len(X)-1,n); i=np.floor(t).astype(int); f=(t-i)[:,None]; j=np.minimum(i+1,len(X)-1) if not loop else (i+1)%len(X); return X[i]*(1-f)+X[j]*f
def fix(o,air=False):
    # nothing under the floor; in a jump the game lifts him, so the clip must not
    lo=np.minimum(o['fR'][:,1],o['fL'][:,1])
    return o
def swing(X): # unwrap angles
    for i,k in enumerate(LAY):
        if k in('hw','cw','tR','tL'): X[:,i]=np.unwrap(X[:,i])
    return X
def loop(key,name,a,b,n=24,heading='mean'):
    P,G,ft,k,ka,head=clip(name); m=b-a; bl=min(int(m*.2),a,len(head)-b) 
    o,ft=chan(name,a-bl,b,heading); X=swing(pack(o))
    A=X[bl:].copy(); 
    for i in range(bl): w=(i+1)/(bl+1); w=w*w*(3-2*w); A[m-bl+i]=A[m-bl+i]*(1-w)+X[i]*w
    v=o['v'][bl:].mean(0); C[key]=dict(T=round(m*ft,3),v=[round(float(v[0]),3),round(float(v[2]),3)],n=n,X=rs(A,n,True)); return
def still(key,name,a,b):
    o,ft=chan(name,a,b,'mean'); X=swing(pack(o)).mean(0,keepdims=True); C[key]=dict(T=1,v=[0,0],n=1,X=X)
def shot(key,name,a,b,n,air=False,head='mean',ref=None):
    o,ft=chan(name,a,b,head)
    if head=='first':
        pass
    X=swing(pack(o))
    if air:
        P,G,ft,k,ka,_=clip(name); fl=np.minimum(P['LeftToeBase'][a:b,1],P['RightToeBase'][a:b,1])*k; fl=np.maximum(0,fl-np.percentile(fl,8)-.004)
        for i,q in enumerate(LAY):
            if q in('hy','fRy','fLy','hRy','hLy'): X[:,i]-=fl
        print(key,'airborne',[a+i for i in range(len(fl)) if fl[i]>.02][:1],[a+i for i in range(len(fl)) if fl[i]>.02][-1:])
    v=o['v'].mean(0); C[key]=dict(T=round((b-a)*ft,3),v=[round(float(v[0]),3),round(float(v[2]),3)],n=n,X=rs(X,n,False))
loop('walk','06_01',245,396); loop('jog','35_17',28,117); loop('run','102_10',8,84)
loop('dwalk','06_04',93,219); loop('drun','102_06',43,122); loop('back','06_06',123,249); loop('side','06_09',166,242); loop('slide','102_28',525,640)
still('ready','102_23',0,30); still('dset','06_13',915,945); still('gset','102_28',475,505)
shot('jumper','86_14',5108,5204,20,True); shot('cross','102_19',44,130,16); shot('cross2','102_18',44,130,16)
# recentre slow sideways offset of loops' feet: mean of both feet x -> 0
for k,c in C.items():
    X=c['X']; ix=[LAY.index(q) for q in('fRx','fLx')]; iz=[LAY.index(q) for q in('fRz','fLz')]
    print(k,c['T'],c['v'],'hy %.3f..%.3f'%(X[:,0].min(),X[:,0].max()),'footR x %.2f z %.2f..%.2f y %.3f..%.3f'%(X[:,ix[0]].mean(),X[:,iz[0]].min(),X[:,iz[0]].max(),X[:,LAY.index('fRy')].min(),X[:,LAY.index('fRy')].max()),'footL x %.2f'%X[:,ix[1]].mean(),'hp %.2f cp %.2f hw %.2f..%.2f'%(X[:,1].mean(),X[:,4].mean(),X[:,2].min(),X[:,2].max()),'pR %.2f..%.2f'%(X[:,LAY.index('pR')].min(),X[:,LAY.index('pR')].max()),'hR',np.round(X[0,[LAY.index('hR'+q) for q in 'xyz']],2),'hL',np.round(X[0,[LAY.index('hL'+q) for q in 'xyz']],2))
out='/home/claude/ballsff/src/components/rebuild/nba/gameday/mocap-data.ts'
with open(out,'w') as f:
    f.write('// Written by scripts/rebuild-nba/mocap (see README there). Real recorded basketball movement, reduced to the numbers the\n// player rig needs. Source: the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), free for commercial use.\n// The database was created with funding from NSF EIA-0196217. Values are thousandths (heights, radians).\n')
    f.write('export const MO_LAYOUT = %s as const;\n'%json.dumps(LAY)); f.write('export const MO_CLIPS = {\n')
    for k,c in C.items(): f.write('  %s: { T: %s, vx: %s, vz: %s, n: %d, d: [%s] },\n'%(k,c['T'],c['v'][0],c['v'][1],c['n'],','.join(str(int(round(x*1000))) for x in c['X'].ravel())))
    f.write('} as const;\n')
import os; print(os.path.getsize(out),len(LAY))
