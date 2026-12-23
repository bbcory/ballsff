import numpy as np,re
def load(p):
    tk=open(p).read().split(); i=0; J=[];par=[];off=[];ch=[];st=[]
    while tk[i]!='MOTION':
        t=tk[i]
        if t in('ROOT','JOINT'):
            par.append(st[-1] if st else -1); J.append(tk[i+1]); off.append([0,0,0]); ch.append([]); cur=len(J)-1; i+=2
        elif t=='End': st.append(-9); i+=3; assert tk[i]=='OFFSET'; i+=4; assert tk[i]=='}'; st.pop(); i+=1
        elif t=='{': st.append(cur); i+=1
        elif t=='}': st.pop(); i+=1
        elif t=='OFFSET': off[cur]=[float(x) for x in tk[i+1:i+4]]; i+=4
        elif t=='CHANNELS': n=int(tk[i+1]); ch[cur]=tk[i+2:i+2+n]; i+=2+n
        else: i+=1
    n=int(tk[i+2]); ft=float(tk[i+5]); D=np.array(tk[i+6:],float).reshape(n,-1)
    return J,par,np.array(off),ch,D,ft
def rot(ax,a):
    a=np.radians(a);c,s=np.cos(a),np.sin(a);R=np.zeros((len(a),3,3));R[:]=np.eye(3)
    i,j={'X':(1,2),'Y':(2,0),'Z':(0,1)}[ax]; R[:,i,i]=c;R[:,j,j]=c;R[:,i,j]=-s;R[:,j,i]=s; return R
def fk(p):
    J,par,off,ch,D,ft=load(p); n=len(D); P={};G={};k=0
    for a,j in enumerate(J):
        L=np.tile(np.eye(3),(n,1,1)); t=np.tile(off[a],(n,1)).astype(float)
        for c in ch[a]:
            v=D[:,k];k+=1
            if c.endswith('position'): t[:,'XYZ'.index(c[0])]+=v
            else: L=L@rot(c[0],v)
        if par[a]<0: P[j]=t;G[j]=L
        else: q=J[par[a]]; P[j]=P[q]+np.einsum('nij,nj->ni',G[q],t); G[j]=G[q]@L
    return P,G,ft
