exec(open('/tmp/ath/wear_common.py').read())
arms_=[ID[b+s] for s in 'pn' for b in('arm','fore','twist','hand','fing')]
def along(X,s):
    a,b=JP['arm'+s],JP['fore'+s]; d=b-a; L=np.linalg.norm(d); return (X-a)@(d/L)/L
# ---- jersey over shoulder pads, sleeves to the middle of the upper arm
TR=np.array([t for t in BT if P[t][:,1].min()>.515 and P[t][:,1].max()<.90 and not np.isin(dom[t],[ID[b+s] for s in 'pn' for b in('twist','hand','fing','thigh','shin')]).any()])
X,T,W_=compact(P,TR,W); X,T,[W_]=sub(X,T,[W_]); Y=lap(X,T,.6,50)
al=np.where(X[:,0]>0,along(X,'p'),along(X,'n')); armw=W_[:,[ID['armp'],ID['armn']]].sum(1)
def pads(Y,Nn):
    """how far the cloth stands off him: tight at the waist and the sleeve's end, big over the shoulders"""
    y=Y[:,1]; ax=np.abs(Y[:,0]); a=np.where(Y[:,0]>0,along(Y,'p'),along(Y,'n'))
    chest=np.interp(y,[.55,.60,.66,.71,.76,.80,.86,.88],[.006,.0075,.0095,.017,.023,.024,.012,.006])
    sh=np.exp(-((ax-.112)/.045)**2)*np.exp(-((y-.828)/.034)**2)*.030
    sleeve=np.interp(a,[0,.22,.42,.6],[.024,.0165,.0075,.006]); k=smooth((ax-.10)/.05)
    return (chest+sh)*(1-k)+np.maximum(sleeve,sh)*k
for it in range(5):
    N=normals(Y,T); e=pads(Y,N)
    for i,p in enumerate(Y):
        d,l,n,_=dist(p,bvh2 if abs(p[0])<.03 and .55<p[1]<.64 else None)
        if d<e[i]: Y[i]=l+(n if d>.001 else n)*e[i]
    Y=lap(Y,T,.5,5 if it<4 else 2)
# the pads are one hard shelf: fill in the dip between neck and shoulder point
ax=np.abs(Y[:,0]); shelf=np.interp(ax,[.05,.075,.105,.14,.165],[.858,.868,.862,.838,.80]); up=(N[:,1]>.35)&(ax>.045)&(ax<.165)&(Y[:,1]>.78); Y[up,1]=np.maximum(Y[up,1],shelf[up]*.6+Y[up,1]*.4); Y=lap(Y,T,.5,4)
f_=np.sin(Y[:,0]*80+Y[:,1]*45)*.5+np.sin(Y[:,0]*52-Y[:,1]*75+Y[:,2]*45)*.5; N=normals(Y,T); Y=Y+N*(f_*.0013*smooth((.74-Y[:,1])/.06)*smooth((Y[:,1]-.6)/.03))[:,None]
tuck=1-smooth((Y[:,1]-.590)/.018); hz=np.stack([N[:,0],0*N[:,0],N[:,2]],1); Y=Y-hz*(tuck*.011)[:,None]
N=normals(Y,T); Y,T,[N,W_]=dec(Y,T,[N,W_],(.15,np.full(len(Y),.5))); N/=np.linalg.norm(N,axis=1,keepdims=True)
a=np.where(Y[:,0]>0,along(Y,'p'),along(Y,'n')); k=np.abs(Y[:,0])>.12
zt=smooth((Y[:,2]+.012)/.045); nk=((np.sqrt((Y[:,0]/.043)**2+((Y[:,1]-.880)/.050)**2)-1)*zt+(np.sqrt((Y[:,0]/.043)**2+((Y[:,1]-.885)/.032)**2)-1)*(1-zt))*.043
fld=np.minimum(np.where(k,(.47-a)*.155,.05),nk); fld=np.minimum(fld,Y[:,1]-.590)
Y,T,[N,W_,fl]=clip(Y,T,fld,(N,W_,fld)); fl=np.maximum(fl,0); Y,T,N,W_,fl=compact(Y,T,N,W_,fl); T=biggest(T,len(Y)); Y,T,N,W_,fl=compact(Y,T,N,W_,fl)
W_[:,[ID['neck'],ID['head']]]*=.2; 
# the pads ride on his chest, and only follow the arm part of the way
sh=np.exp(-((np.abs(Y[:,0])-.11)/.05)**2)*smooth((Y[:,1]-.77)/.05)*.45
for s,q in(('p',1),('n',-1)):
    m=(Y[:,0]*q>0); i=ID['arm'+s]; mv=W_[:,i]*sh*m; W_[:,i]-=mv; W_[:,ID['clav'+s]]+=mv
W_/=W_.sum(1,keepdims=True)
Y,T,[N,W_,fl],sd=split(Y,T,[N,W_,fl],N[:,2])
w_=.150; s_=np.where(sd>=0,.25+np.clip(Y[:,0]/w_,-1.25,1.25)*.2,.75-np.clip(Y[:,0]/w_,-1.25,1.25)*.2)
part(Y,T,N,np.stack([s_,(Y[:,1]-.565)/(.90-.565)],1),W_,2)
Z,TT,[Nz,Wz]=clip(Y+N*.0016,T,.0075-fl-1e-9,(N,W_)); keep=[t for t in TT if Z[t][:,1].min()>.62]; Z,TT,Nz,Wz=compact(Z,np.array(keep),Nz,Wz); part(Z,TT,Nz,np.zeros((len(Z),2)),Wz,8)
# ---- pants: tight, with thigh and knee pads; belt
PT_=np.array([t for t in BT if P[t][:,1].max()<.66 and P[t][:,1].min()>.225 and not np.isin(dom[t],arms_).any()]); X,T,W_=compact(P,PT_,W); X,T,[W_]=sub(X,T,[W_]); Y=lap(X,T,.6,16)
for it in range(3):
    for i,p in enumerate(Y):
        fr=smooth(np.array(p[2]/.03)); y=p[1]; ce=.075
        pad=.0135*fr*np.exp(-((y-.425)/.042)**4)*np.exp(-((abs(p[0])-.074)/.036)**4)+.0105*fr*np.exp(-((y-.302)/.026)**4)
        hip=.007*np.exp(-((y-.565)/.03)**4)*smooth(np.array((abs(p[0])-.05)/.03))
        e=.0036+pad+hip; d,l,n,_=dist(p)
        if d<e or d>e+.002: Y[i]=l+n*e
    Y=lap(Y,T,.5,2)
N=normals(Y,T); Y,T,[N,W_]=dec(Y,T,[N,W_],(.17,np.full(len(Y),.5))); N/=np.linalg.norm(N,axis=1,keepdims=True)
fld=np.minimum(Y[:,1]-.262,.600-Y[:,1]); Y,T,[N,W_,fl]=clip(Y,T,fld,(N,W_,fld)); Y,T,N,W_,fl=compact(Y,T,N,W_,fl)
# stripe down the outside: how far round from the seam
q=np.where(Y[:,0]>0,1,-1); cx=np.interp(Y[:,1],[.27,.552],[.083,.056]); an_=np.abs(np.arctan2(Y[:,2]-.004,(np.abs(Y[:,0])-np.where(Y[:,1]>.50,0,cx)))); wd=.0085-np.abs(an_)*np.interp(Y[:,1],[.27,.40,.55],[.040,.052,.085])
for sg,zz in((-1,3),(1,9)):
    A1,A2,[A3,A4,A5]=clip(Y,T,sg*wd,(N,W_,an_)); A1,A2,A3,A4,A5=compact(A1,A2,A3,A4,A5); part(A1,A2,A3,np.stack([np.clip(A5/np.pi,0,1),0*A5],1),A4,zz)
b_=clip(Y+N*.0062,T,np.minimum(Y[:,1]-.583,.603-Y[:,1]),(N,W_)); Z,TT,Nz,Wz=compact(b_[0],b_[1],*b_[2]); part(Z,TT,Nz,np.zeros((len(Z),2)),Wz,8)
# ---- socks
st=np.array([t for t in BT if P[t][:,1].max()<.31 and P[t][:,1].min()>.02 and not np.isin(dom[t],arms_).any()]); X,T,W_,Nn=compact(P,st,W,Nb); X,T,[W_,Nn]=sub(X,T,[W_,Nn]); X=lap(X,T,.5,3)+Nn*.0024
X,T,[Nn,W_]=clip(X,T,np.minimum(.272-X[:,1],X[:,1]-.05),(Nn,W_)); X,T,Nn,W_=compact(X,T,Nn,W_); X,T,[Nn,W_]=dec(X,T,[Nn,W_],(.13,np.full(len(X),.5))); part(X,T,Nn/np.linalg.norm(Nn,axis=1,keepdims=True),np.zeros((len(X),2)),W_,4)
LOW=True
exec(open('/tmp/ath/shoes.py').read())
# ---- gloves
gl=np.array([t for t in BT if np.isin(dom[t],[ID[b+s] for s in 'pn' for b in('twist','hand','fing')]).all()]); X,T,W_,Nn=compact(P,gl,W,Nb); X=X+Nn*.0014
sd=np.where(X[:,0]>0,1,-1); t_=np.where(sd>0,(X-JP['handp'])@((JP['handp']-JP['forep'])/np.linalg.norm(JP['handp']-JP['forep'])),(X-JP['handn'])@((JP['handn']-JP['foren'])/np.linalg.norm(JP['handn']-JP['foren'])))
X,T,[Nn,W_]=clip(X,T,t_+.022,(Nn,W_)); X,T,Nn,W_=compact(X,T,Nn,W_); X,T,[Nn,W_]=dec(X,T,[Nn,W_],(.15,np.full(len(X),.5))); part(X,T,Nn/np.linalg.norm(Nn,axis=1,keepdims=True),np.zeros((len(X),2)),W_,7)
def showing(f):
    c=P[f].mean(0); d=dom[f]
    if np.isin(d,[ID[b+s] for s in 'pn' for b in('thigh','shin','foot','toe','hand','fing')]+[ID['hips'],ID['spine']]).all(): return False
    if np.isin(d,arms_).all(): return (along(P[f],'p') if c[0]>0 else along(P[f],'n')).max()>.34
    if np.isin(d,[ID[b+s] for s in 'pn' for b in('fore','twist','hand')]).all(): return True
    if d[0]==ID['head']: return True
    return c[1]>.795 and abs(c[0])<.062
fs=[f for f in bodyF+eyes if showing(f)]; T0=np.array(tri(fs)); X,T,W_,Cc,Nn=compact(P,T0,W,col,Nb); es=np.zeros(len(P)); es[ev]=1; _,_,E_=compact(P,T0,es)
hd=W_[:,ID['head']]>.5; hn=np.isin(W_.argmax(1),[ID[b+s] for s in 'pn' for b in('hand','fing')])
k=np.full(len(X),.42); k[hd]=.16; k[hd&(X[:,2]>.03)&(X[:,1]>.87)&(X[:,1]<.975)]=.05; k[hn]=.26; k[E_>.5]=.4
X,T,[W_,Cc,Nn,E_]=dec(X,T,[W_,Cc,Nn,E_],(.24,k)); Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
exec(open('/tmp/ath/face.py').read())
