# the head's corners get the face picture's coordinates; the rest is plain skin
CHIN=.874; YS=[.0,.84,CHIN,.9015,.9125,.9352,.9665,.9924]; VS=[1,.93,.80,.64,.548,.435,.262,0]
AG=np.radians([0,14.7,35,90,180]); UG=[0,.06,.125,.215,.5]
und=lambda p:(p-[0,.848,0])/1.07+[0,.848,0]
def huv(p):
    p=und(p); a=np.arctan2(p[0],p[2]+.004); return (.5+np.sign(a)*np.interp(abs(a),AG,UG),np.interp(p[1],YS,VS))
isH=(W_[:,ID['head']]+W_[:,ID['neck']]*(X[:,1]>.872)>.5)|(E_>.5)
r_=X-[0,.935,.02]; r_[:,1]*=.8; r_/=np.maximum(np.linalg.norm(r_,axis=1,keepdims=True),1e-9); hh=np.clip((X[:,1]-.875)/.02,0,1)[:,None]*isH[:,None]
Nn=Nn*(1-.5*hh)+r_*.5*hh; Nn/=np.linalg.norm(Nn,axis=1,keepdims=True); Cc=np.where(isH,np.maximum(Cc,.9),Cc)
memo={}; PX=[];PN=[];PU=[];PW=[];PC=[];PZ=[];PT=[]
for t in T:
    h=isH[t].all(); ids=[]
    if h:
        u=[huv(X[i]) for i in t]; us=np.array([a[0] for a in u])
        if us.max()-us.min()>.5: us=np.where(us<.5,us+1,us)
        us=np.clip(us,0,1)
        for k_,i in enumerate(t):
            if np.hypot(X[i][0],und(X[i])[2]+.004)<.004: us[k_]=np.delete(us,k_).mean()
    for k_,i in enumerate(t):
        key=(i,round(float(us[k_]),3) if h else -1)
        if key not in memo: memo[key]=len(PX); PX.append(X[i]);PN.append(Nn[i]);PU.append((us[k_],u[k_][1]) if h else (0,0));PW.append(W_[i]);PC.append(Cc[i]);PZ.append(1 if h else 0)
        ids.append(memo[key])
    PT.append(ids)
PARTS.append(dict(X=np.array(PX),T=np.array(PT),N=np.array(PN),UV=np.array(PU),W=np.array(PW),z=np.array(PZ),c=np.array(PC)))
