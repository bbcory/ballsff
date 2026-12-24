# Where the ball is while he dribbles, read from his hands: in a hand from part way up its rise, over the top, to part way
# down; loose (off the floor and up to whichever hand takes it) in between.
from scipy.signal import find_peaks
def ballOf(X,G,only=None,prom=.055):
    n=len(X); Y={s:X[:,ID['fing'+s],1] for s in 'pn'}; pk=[]
    for s in 'pn':
        if only and s!=only: continue
        yy=np.pad(Y[s],8,'edge'); p,pr=find_peaks(yy,prominence=prom,distance=6); pk+=[(a-8,s,b) for a,b in zip(p,pr['prominences']) if 0<=a-8<n]
    pk.sort(); keep=[]
    for a in pk:
        if keep and a[0]-keep[-1][0]<8: 
            if a[2]>keep[-1][2]: keep[-1]=a
        else: keep.append(a)
    out=np.zeros(n); sw=[]
    if not keep: return out,sw,keep
    S=lambda s:1 if s=='n' else -1
    out[:]=0
    def drop(a,s,b):
        y=Y[s]; k=a+1
        lo=y[a:b+1].min(); lim=lo+.38*(y[a]-lo)
        while k<b and y[k]>lim: k+=1
        return k
    def rise(a,s,b):
        y=Y[s]; k=b-1; lo=y[a:b+1].min(); lim=lo+.38*(y[b]-lo)
        while k>a and y[k]>lim: k-=1
        return k
    f=keep[0]; out[max(0,f[0]-3):f[0]+1]=2000*S(f[1])
    for (a,s,_),(b,t,_) in zip(keep,keep[1:]):
        if b-a>45: continue
        r=drop(a,s,b); c=rise(a,t,b)
        if c-r<6: m=(r+c)/2; r=int(m-3); c=int(m+3.5)
        if c-r>15: m=(r+c)/2; r=int(m-7); c=int(m+7)
        r=max(a+1,r); c=min(b-1,c)
        out[a:r+1]=2000*S(s); out[c:b+1]=2000*S(t)
        for k in range(r+1,c): out[k]=S(t)*max(1,round(1000*(k-r)/(c-r)))
        if s!=t:
            m=(r+c)//2; h=X[m,0]; q=G[0][m]; f=q.apply([0,0,1.]); f[1]=0; f/=np.linalg.norm(f); l=np.array([f[2],0,-f[0]])
            P=(X[r,ID['fing'+s]]+X[c,ID['fing'+t]])/2; rel=P-h; T=[X[m,ID['toe'+z]]-h for z in 'pn']
            sw.append((a,r,c,b,s,round(float(rel@f),3),round(float(rel@l),3),[round(float(z@f),2) for z in T],[round(float(z@l),2) for z in T]))
    l=keep[-1]; out[l[0]:min(n,l[0]+4)]=2000*S(l[1])
    return out,sw,keep
if __name__=='__main__':
    exec(open('/tmp/ath/anim.py').read().split("exec(open('/tmp/ath/clips.py')")[0])
    for nme in ['06_02','06_08','06_10','06_12','06_13','06_14','86_14','102_05','102_13','102_14','102_18','102_19','102_31','102_32','102_11','102_12','102_15']:
        q,h=take(nme); h=floor(q,h); G,X=world(q,h); o,sw,k=ballOf(X,G,None if nme[:2] in('06','86') else 'n')
        print(nme,len(q),'cover %.0f%%'%(100*(o!=0).mean()),'gaps',np.round(np.diff([x[0] for x in k])/30,2)[:14]); 
        for z in sw: print('   switch',z)
