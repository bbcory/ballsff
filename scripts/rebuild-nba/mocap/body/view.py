import numpy as np,cv2
z=np.load('/tmp/mhx/stage2.npz');Q=z['Q'];T=z['TR'];C=z['C'];N=z['N']
def draw(yaw,cx,cy,sc,w=420,h=900):
    c,s=np.cos(yaw),np.sin(yaw); R=np.array([[c,0,s],[0,1,0],[-s,0,c]]); p=Q@R.T; n=N@R.T; im=np.full((h,w,3),60,np.uint8)
    o=np.argsort(p[T][:,:,2].mean(1)); L=np.array([.4,.6,.7])/np.linalg.norm([.4,.6,.7])
    for t in o:
        a=p[T[t]]; g=np.cross(a[1]-a[0],a[2]-a[0]); 
        if g[2]<=0: continue
        g/=np.linalg.norm(g)+1e-12; sh=(.35+.65*max(0,(n[T[t]].mean(0))@L))*C[T[t]].mean()
        pts=np.stack([w/2+(a[:,0]-cx)*sc,h/2-(a[:,1]-cy)*sc],1); cv2.fillPoly(im,[np.int32(pts*16)],tuple(int(v*sh) for v in (95,135,190)),cv2.LINE_AA,4)
    return im
A=[draw(a,0,.5,850) for a in(0,.8,3.14)]+[draw(a,0,.92,3800) for a in(0,.7,1.57)]
cv2.imwrite('/tmp/shots/body.png',np.hstack(A))
