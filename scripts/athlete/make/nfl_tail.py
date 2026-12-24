fs=[f for f in bodyF+eyes if showing(f)]; T0=np.array(tri(fs)); X,T,W_,Cc,Nn=compact(P,T0,W,col,Nb); es=np.zeros(len(P)); es[ev]=1; _,_,E_=compact(P,T0,es)
hd=W_[:,ID['head']]>.5; hn=np.isin(W_.argmax(1),[ID[b+s] for s in 'pn' for b in('hand','fing')])
k=np.full(len(X),.42); k[hd]=.16; k[hd&(X[:,2]>.03)&(X[:,1]>.87)&(X[:,1]<.975)]=.05; k[hn]=.26; k[E_>.5]=.4
X,T,[W_,Cc,Nn,E_]=dec(X,T,[W_,Cc,Nn,E_],(.40,k)); Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
exec(open('/tmp/ath/face.py').read())
