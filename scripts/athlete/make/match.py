# The movement library for motion matching: real recordings of walking, running, stopping, starting, cutting, backing up,
# shuffling and defensive slides, frame by frame, with where he was heading at each one. (pack.py writes what the app loads.)
exec(open('/tmp/ath/anim.py').read().split("exec(open('/tmp/ath/clips.py')")[0])
exec(open('/tmp/ath/clips.py').read().split("def L(")[0])
A=lambda s:[(x,None,None) for x in s.split()]
PLAIN=A("16_11 16_13 16_17 16_19 16_23 16_25 16_27 16_29 16_33 16_34 35_01 16_35 16_37 16_39 16_41 16_43 35_18 104_09 104_10 16_45 16_48 16_49 16_51 16_53 16_55 16_57 16_08 09_01 09_05 127_03 127_04 127_05 127_06 127_09 127_11 127_13 127_14 127_15 127_16 127_17 127_18 127_19 127_20 128_02 128_03 128_05 128_07 102_10 143_01 143_02 143_03 143_04 143_42 141_01 104_53 104_54 104_56 104_57 141_31 143_39 141_33 143_40")+[("141_19",.5,7),("143_32",0,6),("09_12",0,16),("69_36",2,9),("69_42",2,8),("69_13",3,9)]+A("102_22 102_23 102_24 102_25 102_26 102_27 102_28")
BALL=A("102_01 102_02 102_03 102_04 102_05 102_06 102_07 102_08 102_13 102_14 102_16 102_17 102_18 102_19 102_30 102_31 102_32 102_33")
KEEP=[i for i,n in enumerate(NM) if not n.startswith(('fing','twist'))]
rows=[];segs=[]
for tag,src in((0,PLAIN),(1,BALL)):
    for n,a,b in src:
        q,h=take(n,a or 0,b)
        # the first and last few hundredths are where the cameras found and lost him
        q,h=q[2:-2],h[2:-2]
        if len(q)<18: continue
        h=floor(q,h); G,X=world(q,h)
        # where he is and which way he's facing, without the sway of each step
        p=np.pad(h[:,[0,2]],((12,12),(0,0)),'reflect',reflect_type='odd'); root=gf(p,4,axis=0)[12:-12]
        f=G[0].apply([0,0,1.])+G[ID['chest']].apply([0,0,1.]); yaw=np.unwrap(np.arctan2(f[:,0],f[:,2])); yaw=gf(np.pad(yaw,12,'reflect',reflect_type='odd'),4)[12:-12]
        m=len(q); c,s=np.cos(yaw),np.sin(yaw)
        loc=lambda d:np.stack([d[...,0]*c-d[...,1]*s,d[...,0]*s+d[...,1]*c],-1)
        v=np.gradient(root,axis=0)*30; lv=loc(v); w=np.gradient(yaw)*30; off=loc(h[:,[0,2]]-root)
        r0=R.from_rotvec(np.stack([0*yaw,-yaw,0*yaw],1)); q=q.copy(); q[:,0]=(r0*R.from_quat(q[:,0])).as_quat()
        ct=[]
        for sd in 'pn':
            t=X[:,ID['toe'+sd]]; vt=np.linalg.norm(np.gradient(t,axis=0)*30,axis=1); lo=np.percentile(t[:,1],10); k=(t[:,1]<lo+.016)&(vt<.75)
            # no flicker: fill one-frame gaps
            k=np.convolve(np.pad(k.astype(int),1,'edge'),[1,1,1],'valid')>=2; ct.append(k)
        for i in KEEP:
            for j in range(1,m):
                if q[j,i]@q[j-1,i]<0: q[j,i]*=-1
        segs.append([len(rows),m,tag])
        for j in range(m): rows.append(np.concatenate([q[j,KEEP].ravel(),[off[j,0],h[j,1],off[j,1],lv[j,0],lv[j,1],w[j],ct[0][j]+2*ct[1][j]]]))
D=np.array(rows); print('frames',len(D),'%.0fs'%(len(D)/30),'segments',len(segs)); sp=np.hypot(D[:,-4],D[:,-3]); print('speeds',np.histogram(sp,[0,.1,.4,.8,1.2,1.6,2,2.5,3,3.5,5])[0]); an=np.degrees(np.arctan2(D[:,-4],D[:,-3]))[sp>.3]; print('directions',np.histogram(np.abs(an),[0,20,45,70,110,150,180])[0]); print('hip',np.histogram(D[:,len(KEEP)*4+1],[.36,.42,.46,.5,.54,.58,.65])[0])
nq=len(KEEP)*4; Q=D[:,:nq].reshape(len(D),-1,4); Q=Q*np.sign(Q[...,3:]+1e-12)
a=np.concatenate([np.round(Q[...,:3]*32767).reshape(len(D),-1),np.round(D[:,nq:nq+3]*10000),np.round(D[:,nq+3:nq+6]*3000),D[:,-1:]],1).astype('<i2')
open('/tmp/ath/w/match.bin','wb').write(a.tobytes()); json.dump(dict(keep=KEEP,segs=segs,n=len(D),size=a.shape[1]),open('/tmp/ath/w/match.json','w')); import gzip; print('bytes',a.nbytes,'gz',len(gzip.compress(a.tobytes())))
