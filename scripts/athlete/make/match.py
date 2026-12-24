# The movement library for motion matching: real recordings of walking, running, stopping, starting, cutting, backing up,
# shuffling and defensive slides, frame by frame, with where he was heading at each one. (pack.py writes what the app loads.)
exec(open('/tmp/ath/anim.py').read().split("exec(open('/tmp/ath/clips.py')")[0])
exec(open('/tmp/ath/clips.py').read().split("def L(")[0])
A=lambda s:[(x,None,None) for x in s.split()]
PLAIN=A("16_11 16_13 16_17 16_19 16_23 16_25 16_27 16_29 16_33 16_34 35_01 16_35 16_37 16_39 16_41 16_43 35_18 104_09 104_10 16_45 16_48 16_49 16_51 16_53 16_55 16_57 16_08 09_01 09_05 127_03 127_04 127_05 127_06 127_09 127_11 127_13 127_14 127_15 127_16 127_17 127_18 127_19 127_20 128_02 128_03 128_05 128_07 102_10 143_01 143_02 143_03 143_04 143_42 141_01 104_53 104_54 104_56 104_57 141_31 143_39 141_33 143_40")+[("141_19",.5,7),("143_32",0,6),("09_12",0,16),("69_36",2,9),("69_42",2,8),("69_13",3,9)]+A("102_22 102_23 102_24 102_25 102_26 102_27 102_28")
BALL=A("102_01 102_02 102_03 102_04 102_05 102_06 102_07 102_08 102_13 102_14 102_16 102_17 102_18 102_19 102_30 102_31 102_32 102_33")
exec(open('/tmp/ath/ball.py').read().split('if __name__')[0])
# A real dribbler, standing, walking, sideways, backing up and freestyling low: which hand he was using ('n' = right only).
DRIB=[('06_02',1.35,5.2,'n'),('06_03',1.1,4.3,'n'),('06_04',None,None,'n'),('06_05',None,None,'n'),('06_06',0,3.2,'n'),('06_07',1.0,4.75,'n'),('06_08',0,2.75,'n'),('06_09',0,2.45,'n'),('06_10',0,8.6,'n'),('06_11',None,None,'n'),('06_12',.3,10,None),('06_13',.3,40,None),('86_14',.3,5.1,'n'),('86_14',16.3,19.6,'n'),('86_14',23.3,34.8,None)]
# His moves in 06_13, by where the ball leaves the first hand and lands in the second (frames of the whole recording).
CUTS={'cross':[(207,224),(224,242),(323,339),(339,357),(492,507),(548,568),(1067,1087)],'between':[(168,187),(262,284),(376,395),(835,854)]}
MV=[]
KEEP=[i for i,n in enumerate(NM) if not n.startswith(('fing','twist'))]
rows=[];segs=[]
for tag,src in((0,PLAIN),(1,BALL),(2,DRIB)):
    for item in src:
        n,a,b=item[:3]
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
        code=np.zeros(m)
        if tag==2: code,_,_=ballOf(X,G,item[3])
        if tag==1:
            # Running with it, too short for a whole bounce or two: on the hand in the upper part of its swing, loose below.
            y=X[:,ID['fingn'],1]; lo,hi=y.min(),y.max(); on=y>lo+.42*(hi-lo)
            if n in('102_18','102_19'): on[:14]=True
            j=0
            while j<m:
                if on[j]: code[j]=2000; j+=1; continue
                k=j
                while k<m and not on[k]: k+=1
                L=max(k-j,8) if j else max(k-j,1); o0=0 if j else max(0,9-(k-j)); 
                for z in range(j,k): code[z]=max(1,round(1000*(z-j+o0+1)/(max(k-j+o0,9)+1)))
                j=k
        # a stretch he isn't dribbling in is no use: cut to where he is
        ix=np.nonzero(code)[0]
        if tag==2:
            for g in np.split(ix,np.nonzero(np.diff(ix)>1)[0]+1):
                if len(g)<14: continue
                segs.append([len(rows),len(g),1 if n in('06_06','06_07','06_08','06_09','06_13') else 3])
                if n=='06_13':
                    f0=int(round((a or 0)*30))+2
                    for kind,cs in CUTS.items():
                        for u,w2 in cs:
                            s0,s1=u-f0-4,w2-f0+4
                            if s0>=g[0] and s1<=g[-1]: MV.append([kind,len(rows)+int(s0-g[0]),int(s1-s0),int(np.sign(code[s0]))])
                for j in g: rows.append(np.concatenate([q[j,KEEP].ravel(),[off[j,0],h[j,1],off[j,1],lv[j,0],lv[j,1],w[j],ct[0][j]+2*ct[1][j],code[j]]]))
            continue
        segs.append([len(rows),m,tag])
        for j in range(m): rows.append(np.concatenate([q[j,KEEP].ravel(),[off[j,0],h[j,1],off[j,1],lv[j,0],lv[j,1],w[j],ct[0][j]+2*ct[1][j],code[j]]]))
D=np.array(rows); print('frames',len(D),'%.0fs'%(len(D)/30),'segments',len(segs)); sp=np.hypot(D[:,-5],D[:,-4]); print('speeds',np.histogram(sp,[0,.1,.4,.8,1.2,1.6,2,2.5,3,3.5,5])[0]); an=np.degrees(np.arctan2(D[:,-5],D[:,-4]))[sp>.3]; print('directions',np.histogram(np.abs(an),[0,20,45,70,110,150,180])[0]); print('hip',np.histogram(D[:,len(KEEP)*4+1],[.36,.42,.46,.5,.54,.58,.65])[0])
nq=len(KEEP)*4; Q=D[:,:nq].reshape(len(D),-1,4); Q=Q*np.sign(Q[...,3:]+1e-12)
a=np.concatenate([np.round(Q[...,:3]*32767).reshape(len(D),-1),np.round(D[:,nq:nq+3]*10000),np.round(D[:,nq+3:nq+6]*3000),D[:,-2:]],1).astype('<i2')
open('/tmp/ath/w/match.bin','wb').write(a.tobytes()); print('moves',MV); json.dump(dict(moves=MV,keep=KEEP,segs=segs,n=len(D),size=a.shape[1]),open('/tmp/ath/w/match.json','w')); import gzip; print('bytes',a.nbytes,'gz',len(gzip.compress(a.tobytes())))
