# ---- shoes: sole and upper swept from heel to toe, bending where his toes do. LOW=True makes a football cleat.
LOW=globals().get('LOW',False)
for q,s in((1,'p'),(-1,'n')):
    an=JP['foot'+s]; toe=JP['toe'+s]; dirx=(toe[0]-an[0])/(toe[2]-an[2]); ax=lambda z:an[0]+(z-an[2])*dirx*.8
    # z from the ankle, half width (inside, outside), sole bottom, sole top, upper height
    prof=[(-.047,.006,.006,.010,.016,.030),(-.044,.016,.016,.004,.016,.050),(-.036,.0225,.0225,.001,.0155,.062),(-.022,.0255,.026,0,.015,.066),(-.004,.026,.027,0,.0145,.066),(.014,.0255,.0275,0,.0135,.060),(.032,.026,.029,0,.0125,.049),(.050,.0285,.0315,0,.0118,.0405),(.068,.0305,.0335,0,.0112,.0345),(.085,.031,.034,.0005,.0108,.0305),(.100,.029,.032,.002,.0112,.0275),(.113,.0245,.0265,.0045,.0125,.0248),(.122,.017,.018,.0075,.0142,.0225),(.1265,.007,.007,.0105,.016,.0195)]
    def wt(z):
        w=np.zeros(25); t=smooth(np.array((z-.066)/.026)); w[ID['toe'+s]]=t; w[ID['foot'+s]]=1-t; return w
    # upper
    M=17; rows=[];ws=[];vv=[]
    for (z,wi,wo,b,t,h) in prof:
        r=[]
        for j in range(M):
            u=j/(M-1); a=np.pi*u; c=np.cos(a); sn=np.sin(a); wd=wo if c>0 else wi; e=1.0 if z>.03 else 1.15
            x=np.sign(c)*abs(c)**.72*wd*(1-.30*sn**2*(1 if z<.03 else .5)); y=t-.002+(h-t+.002)*sn**.62
            r.append([ax(z+an[2])+q*x,y,an[2]+z]); 
        rows.append(np.array(r)); ws+= [wt(z)]*M; vv+= [(.12+.76*np.clip((z+.047)/.174,0,1),j/(M-1)) for j in range(M)]
    X,T,N,m=grid(rows,False,flip=(q<0)); cen=np.repeat(np.array([[r[:,0].mean(),.012,r[0,2]] for r in rows]),M,0)
    if ((X-cen)*N).sum()<0: N=-N; T=T[:,::-1]
    part(X,T,N,np.array(vv),np.array(ws),5)
    # sole: side wall and bottom
    def loop(k):
        L=[]
        for (z,wi,wo,b,t,h) in prof: L.append([ax(z+an[2])+q*wo*k,0,an[2]+z,b,t,z])
        for (z,wi,wo,b,t,h) in prof[::-1]: L.append([ax(z+an[2])-q*wi*k,0,an[2]+z,b,t,z])
        return np.array(L)
    A_,Bq=loop(1.05),loop(.99); up=A_[:,[0,1,2]].copy(); up[:,1]=A_[:,4]; mid_=loop(1.09)[:,[0,1,2]].copy(); mid_[:,1]=(A_[:,3]+A_[:,4])/2; lo=Bq[:,[0,1,2]].copy(); lo[:,1]=Bq[:,3]; inn=loop(.9)[:,[0,1,2]].copy(); inn[:,1]=A_[:,4]+.001
    X,T,N,m=grid([lo,mid_,up,inn],True); c0=X.mean(0); 
    if ((X[m:2*m]-c0)*N[m:2*m]).sum()<0: N=-N; T=T[:,::-1]
    zs=np.concatenate([A_[:,5],A_[:1,5]]); part(X,T,N,np.zeros((len(X),2)),np.array([wt(z) for _ in range(4) for z in zs]),6)
    n=len(prof); Xb=lo.copy(); Tb=[]
    for k in range(n-1): a,b_,c_,d=k,k+1,2*n-2-k,2*n-1-k; Tb+=[[a,b_,c_],[a,c_,d]]
    Tb=np.array(Tb); g=np.cross(Xb[Tb[4][1]]-Xb[Tb[4][0]],Xb[Tb[4][2]]-Xb[Tb[4][0]]); Tb=Tb if g[1]<0 else Tb[:,::-1]
    part(Xb,Tb,np.tile([[0,-1,0]],(len(Xb),1)),np.zeros((len(Xb),2)),np.array([wt(z) for z in A_[:,5]]),6,np.full(len(Xb),.7))
    # collar round the ankle
    if not LOW:
        R=[]
        for (y,rx,rz,cz) in((.058,.0245,.034,-.006),(.070,.0245,.0335,-.008),(.082,.0235,.0305,-.010),(.086,.021,.0275,-.010),(.078,.019,.025,-.009)):
            a=np.arange(16)/16*TAU; m_=isbody&np.isin(dom,[ID['shin'+s],ID['foot'+s]])&(np.abs(P[:,1]-max(y,.06))<.012)&(P[:,2]<an[2]+.03); c=(P[m_][:,0].max()+P[m_][:,0].min())/2; zc=(P[m_][:,2].max()+P[m_][:,2].min())/2+.002; R.append(np.stack([c+np.cos(a)*rx,y+np.sin(a)*(-.007),zc+np.sin(a)*rz],1))
        X,T,N,m=grid(R,True); c=np.repeat(np.array([r.mean(0) for r in R]),m,0)
        if ((X-c)*N)[:3*m].sum()<0: N=-N; T=T[:,::-1]
        w=np.zeros((len(X),25)); t=np.clip((X[:,1]-.05)/.05,0,1)*.6; w[:,ID['shin'+s]]=t; w[:,ID['foot'+s]]=1-t; part(X,T,N,np.tile([[.2,.5]],(len(X),1)),w,5)
