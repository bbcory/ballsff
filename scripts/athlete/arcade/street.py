# Everyday clothes, in the same clay as the man (man.py, clay.py): what src/components/park/clothes loads.
#   blender -b --python scripts/athlete/arcade/street.py -- [picture.png]
# Writes only its own files: public/rebuild-data/arcade/street*.bin and src/components/park/clothes/street-data.ts. The man himself
# is not made again. A piece of clothing is one closed shape: what is under it is left out of him, so nothing can come through.
import sys,os
HERE_=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE_)
__file__=HERE_+'/build.py'
exec(open(HERE_+'/build.py',encoding='utf-8').read().split('RAW={}')[0])   # his joints' shares, his body sliders, the thinning
def memory():
    """the most memory this program has held, in GB (Windows)"""
    import ctypes,ctypes.wintypes as w
    class M(ctypes.Structure): _fields_=[('cb',w.DWORD),('faults',w.DWORD)]+[(n,ctypes.c_size_t) for n in('peak','now','a','b','c','d','page','peakpage')]
    m=M(); m.cb=ctypes.sizeof(m); k=ctypes.WinDLL('kernel32'); k.GetCurrentProcess.restype=w.HANDLE; f=k.K32GetProcessMemoryInfo; f.argtypes=[w.HANDLE,ctypes.POINTER(M),w.DWORD]; f(k.GetCurrentProcess(),ctypes.byref(m),m.cb); return max(m.peak,m.peakpage)/2**30
def guard():
    import threading,time
    while threading.main_thread().is_alive():
        if memory()>3: print('stopped: over 3 GB',flush=True); os._exit(3)
        time.sleep(.5)
if 'SMALL' in os.environ: import threading; threading.Thread(target=guard,daemon=True).start()   # (for the line that allows 3 GB)
UA,FA=E-S,W_-E; T_,K_,A_=J['thighp'],J['shinp'],J['footp']
ramp=lambda v,a,b:sm((v-a)/(b-a))
def sleeve(q):
    d=cone(q,S+UA*-.05,E,.0640,.0570); d=add(d,cone(q,E,E+FA*.52,.0570,.0555),.016); d=add(d,cone(q,E+FA*.52,E+FA*.74,.0560,.0520),.012)
    t=(q-E)@FA/(FA@FA); d=d-.0022*np.sin(t*21+1.2)*ramp(t,.12,.3)*ramp(-t,-.78,-.66)-.0025*np.exp(-((t+.02)/.10)**2)*np.sin(t*40)
    d=both(d,((q-(E+FA*.80))@unit(FA)),.012)
    c=cone(q,E+FA*.70,E+FA*1.02,.0395,.0385); return add(d,both(c,((q-(E+FA*.985))@unit(FA)),.006),.007)
def hoodie_out(q):
    y=q[:,1]; d=torso(q)-.0200; d=add(d,box(q,(0,.665,.002),(.1120,.1200,.0830),.056),.050); d=add(d,neck(q)-.012,.045); d=add(d,ell(q,S+[.002,-.004,-.001],(.064,.063,.061)),.030)
    d=d-.0045*np.exp(-((y-.592)/.020)**2)                                                       # it bags a little over the hem
    d=add(d,sleeve(q),.030)
    a=np.maximum(np.abs(q[:,0])-.074+.55*np.maximum(y-.612,0),np.abs(y-.6250)-.0390); d=d-.0052*ramp(-a,-.004,.003)*(q[:,2]>.02)   # the pocket
    return d+.0050*ramp(-y,-.574,-.564)*(np.abs(q[:,0])<.2)                                      # the hem holds him
def hood(q):
    d=path(q,[(0,.8370,.0790),(.0400,.8480,.0640),(.0800,.8640,.0180),(.0760,.8660,-.0420),(.0380,.8610,-.0900),(0,.8590,-.0980)],[.0170,.0200,.0250,.0290,.0330,.0340]); return add(d,ell(q,(0,.8230,-.1000),(.0790,.0560,.0330),turn(-10)),.030)
def hoodie(p):
    q=mir(p); d=hoodie_out(q); d=both(d,q[:,1]-.858,.008); d=both(d,.5300-q[:,1],.006); d=add(d,hood(q),.014)
    d=cut(d,ell(q,(0,.9000,-.006),(.0600,.0640,.0640)),.008)
    return np.minimum(d,cord(q))
def cord(q): return path(q,[(.0215,.8350,.0940),(.0250,.8050,.0990),(.0265,.7700,.1010)],[.0042,.0042,.0042])-.0024*np.exp(-((q[:,1]-.772)/.006)**2)
def axis(q):
    y=q[:,1]; t=np.clip((T_[1]-y)/(T_[1]-K_[1]),0,1)[:,None]; u=np.clip((K_[1]-y)/(K_[1]-A_[1]),0,1)[:,None]; return T_+(K_-T_)*t+(A_-K_)*u
def joggers(p):
    q=mir(p); y=q[:,1]; h=torso(q)-.0150+.0085*ramp(y,.518,.542); h=both(h,y-.602,.004); ax=axis(q); x,z=q[:,0]-ax[:,0]-.003,(q[:,2]-ax[:,2])/1.05; a=np.arctan2(z,x)
    r=np.interp(y,[.10,.140,.150,.168,.195,.28,.40,.52],[.0430,.0440,.0490,.0610,.0630,.0650,.0735,.0800]).astype(F)
    f=.0020*np.sin(y*150+1.2*np.sin(a))*ramp(-y,-.245,-.19)*ramp(y,.158,.172)+.0022*np.sin(a*4+.6)*ramp(y,.20,.36)*ramp(-y,-.52,-.42)+.0018*np.sin(y*120+a)*np.exp(-((y-.300)/.030)**2)
    l=(np.hypot(x,z)-r-f)*.93; l=both(l,y-.545,.02); l=both(l,.1090-y,.005); d=add(h,l,.030)
    gap=.0028+.0060*np.clip((.490-y)/.13,0,1)-q[:,0]; return both(d,np.where(y<.497,gap,gap-(y-.497)*2.5),.007)
# ---- a T-shirt: square and loose, short wide sleeves his arms come out of
HOLE=lambda q:cone(q,S+UA*.40,E+UA*.2,.0535,.0535)
NECK=lambda q:ell(q,(0,.8960,.006),(.0590,.0630,.0670))
def tee_out(q):
    y=q[:,1]; d=torso(q)-.0165; d=add(d,box(q,(0,.650,.002),(.1100,.1350,.0810),.056),.050); d=add(d,neck(q)-.005,.045); d=add(d,ell(q,S+[.004,-.014,-.001],(.060,.056,.058)),.032)
    d=add(d,both(cone(q,S+UA*-.05+np.array([0,-.006,0],F),E,.0635,.0645),((q-(S+UA*.72))@unit(UA)),.005),.026)
    a=np.arctan2(q[:,2],q[:,0]); return d-.0030*ramp(-y,-.60,-.53)*(1+.6*np.sin(a*7+.8))*(q[:,0]<.19)   # the hem hangs in soft folds
def collar(q): return path(q,[(0,.8335,.0735),(.0330,.8450,.0610),(.0575,.8600,.0170),(.0520,.8660,-.0350),(.0250,.8650,-.0600),(0,.8640,-.0660)],[.0068]*6)
def tee(p):
    q=mir(p); d=tee_out(q); d=both(d,q[:,1]-.872,.006); d=both(d,.5180-q[:,1],.005); d=cut(d,NECK(q),.005); d=add(d,collar(q),.005); return cut(d,np.maximum(HOLE(q),-((q-(S+UA*.45))@unit(UA))),.004)
# ---- a long-sleeved shirt: the shirt's body, sleeves down to the wrist, close at the cuff
def lsleeve(q):
    d=cone(q,S+UA*-.05+np.array([0,-.004,0],F),E,.0610,.0540); d=add(d,cone(q,E,E+FA*.95,.0540,.0410),.014); t=(q-E)@FA/(FA@FA)
    d=d-.0018*np.sin(t*24+.8)*ramp(t,.10,.3)*ramp(-t,-.84,-.70)-.0022*np.exp(-((t+.02)/.10)**2)*np.sin(t*38)+.0020*ramp(t,.84,.88)
    return both(d,((q-(E+FA*.97))@unit(FA)),.005)
def ltee_out(q):
    y=q[:,1]; d=torso(q)-.0165; d=add(d,box(q,(0,.650,.002),(.1100,.1350,.0810),.056),.050); d=add(d,neck(q)-.005,.045); d=add(d,ell(q,S+[.004,-.010,-.001],(.060,.058,.058)),.030); d=add(d,lsleeve(q),.026)
    a=np.arctan2(q[:,2],q[:,0]); return d-.0030*ramp(-y,-.60,-.53)*(1+.6*np.sin(a*7+.8))*(q[:,0]<.19)
def ltee(p):
    q=mir(p); d=ltee_out(q); d=both(d,q[:,1]-.872,.006); d=both(d,.5180-q[:,1],.005); d=cut(d,NECK(q),.005); return add(d,collar(q),.005)
# ---- a polo: the shirt with a folded collar and a short row of buttons
def pcollar(q):
    d=path(q,[(.0060,.8290,.0800),(.0340,.8480,.0650),(.0610,.8640,.0170),(.0560,.8700,-.0360),(.0270,.8690,-.0630),(0,.8680,-.0690)],[.0080]*6)
    return add(d,path(q,[(.0120,.8160,.0850),(.0330,.8240,.0800),(.0480,.8420,.0610)],[.0062,.0080,.0070]),.012)
def polo(p):
    q=mir(p); d=tee_out(q); d=both(d,q[:,1]-.872,.006); d=both(d,.5180-q[:,1],.005); d=cut(d,NECK(q),.005); d=add(d,pcollar(q),.004); d=d+.0022*np.exp(-(q[:,0]/.0022)**2)*(q[:,2]>.02)*ramp(q[:,1],.735,.745)
    for y in(.752,.780,.806): c=seat(lambda s:tee_out(mir(s)),np.array([(0,y,.12)],F),8)[0]; d=np.minimum(d,ell(q,c,(.0052,.0052,.0034)))
    return cut(d,np.maximum(HOLE(q),-((q-(S+UA*.45))@unit(UA))),.004)
# ---- an open hoodie with a shirt under it
OPEN=lambda q:np.maximum(np.maximum(q[:,0]-(.0230+.045*np.maximum(q[:,1]-.560,0)),-q[:,2]+.010),q[:,1]-.862)
def under(q): return both(both(torso(q)-.0135,q[:,1]-.868,.006),.5400-q[:,1],.005)
def zipped(p):
    q=mir(p); d=hoodie_out(q); d=both(d,q[:,1]-.858,.008); d=both(d,.5300-q[:,1],.006); d=add(d,hood(q),.014); d=cut(d,ell(q,(0,.9000,-.006),(.0600,.0640,.0640)),.008); d=cut(d,OPEN(q),.007)
    i=cut(under(q),ell(q,(0,.8960,.006),(.0560,.0600,.0640)),.005); return np.minimum(d,i)
# ---- a puffer jacket: the vest's rolls with sleeves of rolls
def pslv(q):
    d=cone(q,S+UA*-.02,E,.0620,.0600); d=add(d,cone(q,E,E+FA*.86,.0600,.0500),.014); t=np.where((q-E)@unit(FA)>0,np.linalg.norm(UA)+(q-E)@unit(FA),(q-S)@unit(UA)); d=d-.0085*np.abs(np.sin(t/.0560*np.pi+.4))**.8
    d=both(d,((q-(E+FA*.90))@unit(FA)),.010); c=cone(q,E+FA*.80,E+FA*1.0,.0400,.0390); return add(d,both(c,((q-(E+FA*.975))@unit(FA)),.006),.006)
def puffer_out(q): return add(vest_out(q)-.0020,pslv(q),.022)
def puffer(p):
    q=mir(p); d=puffer_out(q); d=both(d,.5400-q[:,1],.012); d=both(d,q[:,1]-.862,.008); d=add(d,vcollar(q),.007); d=d+.0060*np.exp(-(q[:,0]/.0050)**2)*(q[:,2]>.02); return cut(d,JNECK(q),.006)
# ---- a tank top: the shirt without sleeves, cut deep at the arms
PIT=lambda q:ell(q,S+[.046,-.012,0],(.0640,.0980,.1200))
TNECK=lambda q:ell(q,(0,.8820,.022),(.0600,.0760,.0740))
def tank_out(q):
    y=q[:,1]; d=torso(q)-.0135; d=add(d,box(q,(0,.650,.002),(.1040,.1350,.0770),.056),.050); d=add(d,neck(q)-.006,.045); d=add(d,ell(q,S+[.002,-.008,-.001],(.052,.053,.052)),.030)
    a=np.arctan2(q[:,2],q[:,0]); return d-.0028*ramp(-y,-.60,-.53)*(1+.6*np.sin(a*7+.8))
def tank(p):
    q=mir(p); d=tank_out(q); d=both(d,q[:,1]-.872,.006); d=both(d,.5180-q[:,1],.005); d=cut(d,TNECK(q),.005); d=cut(d,ell(q,(0,.892,-.020),(.0600,.0550,.0700)),.005); return cut(d,PIT(q),.006)
# ---- a varsity jacket: the hoodie's sleeves on a straighter body, a ribbed stand-up collar, a closed front with five buttons
JNECK=lambda q:ell(q,(0,.8980,.004),(.0560,.0600,.0640))
def jcollar(q): return path(q,[(0,.8400,.0760),(.0340,.8500,.0630),(.0590,.8630,.0170),(.0540,.8690,-.0360),(.0260,.8690,-.0620),(0,.8680,-.0680)],[.0100]*6)
def jacket_out(q):
    y=q[:,1]; d=torso(q)-.0205; d=add(d,box(q,(0,.660,.002),(.1130,.1240,.0830),.050),.046); d=add(d,neck(q)-.009,.045); d=add(d,ell(q,S+[.003,-.004,-.001],(.064,.062,.061)),.030); d=d-.0040*np.exp(-((y-.590)/.018)**2)
    d=add(d,sleeve(q),.028); return d+.0056*ramp(-y,-.572,-.562)*(np.abs(q[:,0])<.2)
def jacket(p):
    q=mir(p); d=jacket_out(q); d=d+.0030*np.exp(-(q[:,0]/.0026)**2)*(q[:,2]>.02)*ramp(-q[:,1],-.850,-.835); d=both(d,q[:,1]-.866,.007); d=both(d,.5300-q[:,1],.006); d=add(d,jcollar(q),.006); d=cut(d,JNECK(q),.006)
    for y in(.600,.650,.700,.750,.800): c=seat(lambda s:jacket_out(mir(s)),np.array([(0,y,.12)],F),8)[0]; d=np.minimum(d,ell(q,c,(.0068,.0068,.0042)))
    return d
# ---- a puffer vest: five fat rolls and a high collar, his arms bare
VPIT=lambda q:ell(q,S+[.050,-.014,0],(.0600,.1000,.1300))
def vcollar(q): return path(q,[(0,.8440,.0800),(.0380,.8530,.0660),(.0660,.8660,.0180),(.0600,.8720,-.0380),(.0290,.8720,-.0670),(0,.8710,-.0730)],[.0165]*6)
def vest_out(q):
    y=q[:,1]; d=torso(q)-.0145; d=add(d,box(q,(0,.665,.002),(.1040,.1250,.0770),.052),.046); d=add(d,neck(q)-.006,.045); d=add(d,ell(q,S+[.002,-.006,-.001],(.054,.054,.054)),.030)
    return d-.0125*(1-.75*ramp(q[:,0],.085,.130))*np.abs(np.sin((y-.540)/.0600*np.pi))**.75   # (flatter at his sides: a fat roll cut off under the arm is a spike)
def vest(p):
    q=mir(p); d=vest_out(q); d=both(d,.5400-q[:,1],.012); d=both(d,q[:,1]-.862,.008); d=add(d,vcollar(q),.007); d=d+.0060*np.exp(-(q[:,0]/.0050)**2)*(q[:,2]>.02); d=cut(d,JNECK(q),.006); return cut(d,VPIT(q),.018)
# ---- jeans: straight, heavy, stacked on the shoe, with a turned-up hem
def jeans(p):
    q=mir(p); y=q[:,1]; h=torso(q)-.0135+.0075*ramp(y,.518,.542); h=both(h,y-.590,.004); ax=axis(q); x,z=q[:,0]-ax[:,0]-.003,(q[:,2]-ax[:,2])/1.05; a=np.arctan2(z,x)
    r=np.interp(y,[.10,.112,.150,.155,.24,.30,.42,.52],[.0595,.0600,.0600,.0560,.0565,.0590,.0690,.0790]).astype(F)
    f=.0026*np.sin(y*135+1.6*np.sin(a))*ramp(-y,-.250,-.175)*ramp(y,.152,.166)+.0015*np.sin(y*110+a)*np.exp(-((y-.300)/.032)**2)+.0010*np.sin(a*4)*ramp(y,.34,.44)
    l=(np.hypot(x,z)-r-f)*.93; l=both(l,y-.545,.02); l=both(l,.1040-y,.004); d=add(h,l,.028); gap=.0028+.0050*np.clip((.490-y)/.13,0,1)-q[:,0]; return both(d,np.where(y<.497,gap,gap-(y-.497)*2.5),.006)
# ---- track pants, open at the shoe, and cargo pants with a big pocket on the side of each leg
def straight(q,R,low):
    y=q[:,1]; h=torso(q)-.0140+.0080*ramp(y,.518,.542); h=both(h,y-.595,.004); ax=axis(q); x,z=q[:,0]-ax[:,0]-.003,(q[:,2]-ax[:,2])/1.05; a=np.arctan2(z,x)
    l=(np.hypot(x,z)-R(y,a))*.93; l=both(l,y-.545,.02); l=both(l,low-y,.005); d=add(h,l,.030); gap=.0028+.0056*np.clip((.490-y)/.13,0,1)-q[:,0]; return both(d,np.where(y<.497,gap,gap-(y-.497)*2.5),.007)
def track(p):
    q=mir(p); return straight(q,lambda y,a:np.interp(y,[.095,.120,.200,.30,.42,.52],[.0600,.0590,.0580,.0620,.0710,.0795]).astype(F)+.0018*np.sin(a*4+.6)*ramp(y,.16,.36)+.0020*np.sin(y*115+a)*np.exp(-((y-.300)/.032)**2)+.0024*np.sin(y*140+1.4*np.sin(a))*ramp(-y,-.190,-.140),.0960)
def cargo(p):
    q=mir(p); d=straight(q,lambda y,a:np.interp(y,[.100,.150,.200,.30,.42,.52],[.0570,.0600,.0640,.0680,.0740,.0805]).astype(F)+.0026*np.sin(y*128+1.5*np.sin(a))*ramp(-y,-.255,-.170)+.0018*np.sin(y*112+a)*np.exp(-((y-.300)/.032)**2),.1000)
    ax=T_+(K_-T_)*.62; b=box(q,(ax[0]+.0700,ax[1],ax[2]+.004),(.0125,.0480,.0370),.0090); f=box(q,(ax[0]+.0730,ax[1]+.0385,ax[2]+.004),(.0135,.0120,.0400),.0060); return add(add(d,b,.005),f,.0025)
# ---- long loose shorts, their waist in under the shirt
def shorts2(p):
    q=mir(p); y=q[:,1]; h=torso(q)-.0135+.0075*ramp(y,.518,.542); h=both(h,y-.585,.004); ax=axis(q); x,z=q[:,0]-ax[:,0]-.005,(q[:,2]-ax[:,2])/1.05; a=np.arctan2(z,x); t=np.clip((.52-y)/.20,0,1); r=.0800+.0125*t; f=.0032*t*np.sin(a*5+.6)+.0016*t*np.sin(a*9+2)
    R=np.hypot(x,z)-r-f; l=both(R,y-.545,.02); l=both(l,.3180+.005*np.cos(a)-y,.005); d=add(h,l,.030)
    gap=.0030+.0075*np.clip((.490-y)/.13,0,1)-q[:,0]; d=both(d,np.where(y<.497,gap,gap-(y-.497)*2.5),.007); return cut(d,np.maximum(np.maximum(R+.0078,gap+.0075),y-.400),.004)   # (the wall between his legs stays whole)
# ---- very long loose shorts, to under the knee
def longs(p):
    q=mir(p); y=q[:,1]; h=torso(q)-.0135+.0075*ramp(y,.518,.542); h=both(h,y-.585,.004); ax=axis(q); x,z=q[:,0]-ax[:,0]-.005,(q[:,2]-ax[:,2])/1.05; a=np.arctan2(z,x); t=np.clip((.52-y)/.29,0,1); r=.0800+.0060*t; f=.0034*t*np.sin(a*5+.6)+.0018*t*np.sin(a*9+2)+.0016*np.sin(y*105+a)*np.exp(-((y-.300)/.035)**2)
    R=np.hypot(x,z)-r-f; l=both(R,y-.545,.02); l=both(l,.2280+.004*np.cos(a)-y,.005); d=add(h,l,.030)
    gap=.0030+.0075*np.clip((.490-y)/.13,0,1)-q[:,0]; d=both(d,np.where(y<.497,gap,gap-(y-.497)*2.5),.007); return cut(d,np.maximum(np.maximum(R+.0078,gap+.0075),y-.330),.004)
# ---- two more shoes: a low runner on a thick wave of a sole, and a high-top laced up the ankle
def runner(p):
    q=mir(p); c=.1130; z=q[:,2]
    sole=box(q,(c,.0215,.0410),(.0470,.0215,.1060),.0190); sole=add(sole,ell(q,(c,.036,.1190),(.0450,.0270,.0320)),.012); sole=sole-.0030*np.sin(z*70+.6)*ramp(q[:,1],.004,.020)*ramp(-q[:,1],-.044,-.034); sole=cut(sole,box(q,(c,-.004,.050),(.0600,.0085,.0170),.005),.004)
    up=ell(q,(c,.0500,.0860),(.0405,.0330,.0560)); up=add(up,box(q,(c,.0560,.0040),(.0410,.0330,.0520),.030),.030); up=add(up,ell(q,(c,.0760,-.0420),(.0300,.0300,.0170)),.014)
    up=both(up,q[:,1]-.0960-.20*np.maximum(z-.012,0)-.30*np.maximum(-.030-z,0),.009); up=add(up,box(q,(c,.1030,.0400),(.0180,.0140,.0070),.006,turn(-30)),.007); up=cut(up,cone(q,(c-.0025,.088,-.004),(c-.0025,.140,-.004),.0375,.0400),.006)
    return add(up,sole,.0040)
def hightop(p):
    q=mir(p); c=.1130; sole=box(q,(c,.0165,.0420),(.0450,.0165,.1010),.0145); sole=add(sole,ell(q,(c,.030,.1180),(.0440,.0240,.0290)),.010); sole=cut(sole,box(q,(c,-.004,.055),(.0600,.0065,.0140),.004),.004)
    up=ell(q,(c,.0440,.0880),(.0415,.0360,.0530)); up=add(up,box(q,(c,.0540,.0060),(.0415,.0400,.0530),.034),.030); up=add(up,cone(q,(c-.002,.070,-.004),(c-.0030,.158,-.006),.0440,.0530),.018); up=add(up,cone(q,(c-.001,.062,.052),(c-.0020,.150,.020),.0290,.0330),.024)
    up=up-.0032*np.exp(-((q[:,1]-.1580)/.0085)**2); up=both(up,q[:,1]-.1700-.12*np.maximum(q[:,2]-.004,0),.008); up=add(up,box(q,(c-.002,.176,.0330),(.0180,.0170,.0070),.0065,turn(-14)),.007); up=cut(up,cone(q,(c-.0030,.132,-.006),(c-.0030,.200,-.006),.0420,.0485),.006)
    return add(up,sole,.0035)
# ---- slides over socks, and a low basketball shoe
def slides(p):
    q=mir(p); c=.1130; z,y=q[:,2],q[:,1]; sole=box(q,(c,.0170,.0400),(.0470,.0170,.1080),.0150); sole=add(sole,ell(q,(c,.030,.1180),(.0440,.0190,.0270)),.010); sole=cut(sole,box(q,(c,-.004,.050),(.0600,.0060,.0160),.004),.004)
    foot=ell(q,(c,.0480,.0880),(.0365,.0230,.0540)); foot=add(foot,box(q,(c,.0500,.0050),(.0330,.0230,.0560),.022),.026); foot=add(foot,cone(q,(c-.002,.060,-.012),(c-.003,.128,-.006),.0320,.0330),.020); foot=both(foot,y-.1200,.004)
    return np.minimum(add(sole,foot,.003),slideband(q))
def slideband(q):
    c=.1130; b=ell(q,(c,.0440,.0660),(.0490,.0400,.0420)); return both(both(b,np.abs(q[:,2]-.0620)-.0310,.006),.0200-q[:,1],.003)-.0016
def slidefoot(q):
    c=.1130; d=ell(q,(c,.0480,.0880),(.0365,.0230,.0540)); d=add(d,box(q,(c,.0500,.0050),(.0330,.0230,.0560),.022),.026); return add(d,cone(q,(c-.002,.060,-.012),(c-.003,.128,-.006),.0320,.0330),.020)
def court(p):
    q=mir(p); c=.1130; z=q[:,2]; sole=box(q,(c,.0175,.0410),(.0460,.0175,.1020),.0150); sole=add(sole,ell(q,(c,.032,.1180),(.0445,.0250,.0300)),.010); sole=add(sole,box(q,(c+.0350,.0330,.0560),(.0120,.0150,.0300),.0090),.010); sole=cut(sole,box(q,(c,-.004,.052),(.0600,.0075,.0150),.004),.004)
    up=ell(q,(c,.0470,.0870),(.0410,.0345,.0545)); up=add(up,box(q,(c,.0550,.0040),(.0415,.0360,.0525),.031),.030); up=add(up,cone(q,(c-.002,.066,-.010),(c-.0030,.110,-.016),.0420,.0450),.016); up=both(up,q[:,1]-.1080-.24*np.maximum(z-.010,0)-.42*np.maximum(-.026-z,0),.009)
    up=add(up,box(q,(c,.1140,.0370),(.0185,.0150,.0070),.006,turn(-28)),.007); up=cut(up,cone(q,(c-.0025,.090,-.004),(c-.0025,.150,-.004),.0380,.0420),.006); return add(up,sole,.0038)
# ---- boots: a round heavy toe, a thick sole with a heel and deep grooves, laced to over the ankle, a padded top
def boots(p):
    q=mir(p); c=.1130; z=q[:,2]; y=q[:,1]
    sole=box(q,(c,.0200,.0420),(.0475,.0200,.1020),.0150); sole=add(sole,ell(q,(c,.034,.1160),(.0465,.0290,.0330)),.012); sole=sole+.0040*(np.sin(z*150)>.2)*ramp(-y,-.016,-.011); sole=cut(sole,box(q,(c,-.004,.008),(.0600,.0140,.0110),.004),.004)
    up=ell(q,(c,.0560,.0840),(.0440,.0400,.0540)); up=add(up,box(q,(c,.0620,.0040),(.0420,.0420,.0520),.032),.030); up=add(up,cone(q,(c-.002,.078,-.004),(c-.0030,.158,-.006),.0455,.0510),.018); up=add(up,cone(q,(c-.001,.070,.050),(c-.0020,.150,.022),.0320,.0320),.024)
    up=up-.0055*np.exp(-((y-.1600)/.0110)**2)-.0022*np.exp(-((y-.0560)/.0040)**2); up=both(up,y-.1740-.10*np.maximum(z-.004,0),.009); up=add(up,box(q,(c-.002,.178,.0320),(.0190,.0170,.0075),.0065,turn(-14)),.007); up=cut(up,cone(q,(c-.0030,.132,-.006),(c-.0030,.204,-.006),.0420,.0480),.006)
    return add(up,sole,.0035)
# ---- a bag on his back, its strap across his chest (the only thing that isn't the same on both sides)
def bag_on(top):
    line=lambda P:[tuple(a+(b-a)*t) for a,b in zip(np.array(P)[:-1],np.array(P)[1:]) for t in(0,.25,.5,.75)]+[P[-1]]
    ring=lie(top,line([(-.0830,.8480,.0160),(-.0560,.8080,.0760),(-.0100,.7420,.0900),(.0480,.6700,.0880),(.0980,.6130,.0560),(.1160,.5960,.0040),(.0920,.6060,-.0560),(.0400,.6600,-.0880),(-.0200,.7400,-.0900),(-.0640,.8160,-.0600),(-.0830,.8480,.0160)]),.0050)
    at=lie(top,[(.0420,.6500,-.1000)],.0240)[0]
    def f(p):
        d=path(p,ring.tolist(),[.0068]*len(ring)); b=box(p,(at[0],at[1],at[2]),(.0560,.0440,.0220),.0170,turn(-6)); b=b-.0040*np.exp(-((p[:,1]-at[1]-.0140)/.0030)**2)*(p[:,2]<at[2]); return add(d,b,.004)
    return f
# ---- a chain with a round plate, lying on whatever is under it
def lie(top,pts,r): P=seat(top,np.array(pts,F),6); return P+slope(top,P,3e-3)*r*.7
def chain_on(top):
    P=lie(top,[(.0640,.8560,-.0050),(.0600,.8400,.0420),(.0480,.8150,.0700),(.0300,.7850,.0800),(.0130,.7600,.0850),(0,.7480,.0860)],.0056); B=lie(top,[(.0640,.8560,-.0050),(.0550,.8600,-.0450),(.0280,.8600,-.0700),(0,.8590,-.0760)],.0056); C=lie(top,[(0,.7340,.0880)],.0060)[0]
    def f(p): q=mir(p); d=np.minimum(path(q,P.tolist(),[.0056]*len(P)),path(q,B.tolist(),[.0056]*len(B)))-.0012*np.sin((q[:,1]*1.0+q[:,0]*.35-q[:,2]*.4)*620); return add(d,ell(q,C,(.0170,.0170,.0060)),.003)
    return f
bag=bag_on(lambda p:tee_out(mir(p))); bagh=bag_on(lambda p:hoodie_out(mir(p)))
chain=chain_on(lambda p:tee_out(mir(p))); chainh=chain_on(lambda p:hoodie_out(mir(p)))
WEAR=dict(ltee=ltee,polo=polo,zipped=zipped,puffer=puffer,track=track,cargo=cargo,slides=slides,court=court,longs=longs,boots=boots,bag=bag,bagh=bagh,jacket=jacket,vest=vest,hoodie=hoodie,joggers=joggers,tee=tee,tank=tank,jeans=jeans,shorts=shorts2,runner=runner,hightop=hightop,chain=chain,chainh=chainh); UPPER=('ltee','polo','zipped','puffer','bag','bagh','jacket','vest','hoodie','tee','tank','chain','chainh')
BOX=dict(ltee=((-.35,.50,-.14),(.35,.90,.14),.0042),polo=((-.27,.50,-.14),(.27,.90,.14),.0040),zipped=((-.36,.52,-.15),(.36,.91,.24),.0042),puffer=((-.37,.52,-.16),(.37,.91,.18),.0042),track=((-.20,.08,-.14),(.20,.61,.14),.0042),cargo=((-.22,.08,-.14),(.22,.61,.14),.0042),slides=((-.18,-.01,-.12),(.18,.15,.18),.0036),court=((-.18,-.01,-.12),(.18,.16,.18),.0036),longs=((-.21,.21,-.15),(.21,.61,.15),.0042),boots=((-.18,-.01,-.12),(.18,.21,.18),.0036),bag=((-.15,.56,-.17),(.16,.89,.14),.0034),bagh=((-.16,.56,-.18),(.17,.89,.15),.0034),jacket=((-.36,.52,-.15),(.36,.90,.15),.0042),vest=((-.23,.52,-.15),(.23,.91,.15),.0042),tank=((-.21,.50,-.14),(.21,.90,.14),.0042),jeans=((-.20,.09,-.14),(.20,.61,.14),.0042),runner=((-.18,-.01,-.12),(.18,.15,.19),.0036),hightop=((-.18,-.01,-.12),(.18,.21,.18),.0036),tee=((-.27,.50,-.14),(.27,.90,.14),.0042),shorts=((-.21,.30,-.15),(.21,.61,.15),.0042),chain=((-.09,.70,-.12),(.09,.90,.14),.0028),chainh=((-.10,.70,-.14),(.10,.90,.15),.0028),hoodie=((-.36,.52,-.15),(.36,.91,.24),.0042),joggers=((-.20,.10,-.14),(.20,.62,.14),.0042))
WANT2=dict(ltee=(7200,3000,940),polo=(6400,2600,820),zipped=(9000,3600,1080),puffer=(8200,3400,1040),track=(5000,2100,700),cargo=(5800,2500,820),slides=(4600,2000,700),court=(5200,2400,820),longs=(4600,2000,700),boots=(5200,2400,820),bag=(2600,1000,300),bagh=(2600,1000,300),jacket=(7600,3100,960),vest=(5600,2400,800),tank=(4800,2000,680),jeans=(5000,2100,700),runner=(5000,2300,800),hightop=(5200,2400,820),tee=(5600,2300,760),shorts=(4200,1900,680),chain=(2200,700,170),chainh=(2200,700,170),hoodie=(8200,3300,1000),joggers=(5000,2100,700))
def soft(p):
    """him without face or hands' detail: the way cloth moves out when he is heavier, so a pocket or a crease goes along whole"""
    q=mir(p); d=torso(q); a,l=limbs(q); return add(add(d,neck(q),.060),add(a,l,.030),.060)
SHOES=('runner','hightop','boots','slides','court')
LOOSE=('tee','tank','vest','ltee','polo')
def hang(X):
    """where cloth takes its size from when he is heavier: under the widest of his belly it hangs straight down from there, it doesn't go back in with him"""
    P=X.copy(); P[:,1]=np.maximum(P[:,1],.612); return P
def tucked(D,X):
    """a top's hem comes back in under a big belly. It takes its size from the widest of him (hang) and what he has on his legs does not, so on the two
    heaviest builds it stood out like a saucer. From just over the widest down, less and less of what being heavy adds stays; it is still outside his legs' cloth"""
    k=1-.65*ramp(-X[:,1],-.625,-.540)[:,None]
    for n in('belly','fat','soft','barrel','heavy'):
        if n in D: d=np.array(D[n]); d[:,[0,2]]*=k; D[n]=d.astype(d.dtype)
    return D
def share(X,k):
    """what goes with which joint: as his skin does, but a hem lets go of the legs under it"""
    if k in SHOES: return weights(X,'shoes')
    W=weights(X,'skin'); hips=ID['hips']
    if k in UPPER:
        for n in('thighp','thighn'): w=W[:,ID[n]]*.62; W[:,ID[n]]-=w; W[:,hips]+=w
    if k in('chain','chainh'): W[:]=0; W[:,ID['chest']]=1
    if k in('hoodie','zipped'):
        # The hood lies on his back and shoulders; only its rim goes along with his neck.
        o=(hood(mir(X))<.004)&(X[:,1]>.80); W[o]=0; n=.30*ramp(X[o][:,1],.86,.90); W[o,ID['neck']]=n; W[o,ID['chest']]=1-n
    if k in('joggers','shorts','longs','jeans','track','cargo'):
        for e in 'pn':
            for a in('foot','toe'): W[:,ID['shin'+e]]+=W[:,ID[a+e]]; W[:,ID[a+e]]=0
        for n in('armp','armn','forep','foren','twistp','twistn','handp','handn','fingp','fingn','clavp','clavn'): W[:,hips]+=W[:,ID[n]]; W[:,ID[n]]=0
    return W/W.sum(1,keepdims=True)
def mask(k,q,X):
    """two marks for the paint: what is another cloth (cords), and what is inside"""
    n=len(q)
    if k=='hoodie': return (cord(q)<.0012).astype(float),(ell(q,(0,.9000,-.006),(.0600,.0640,.0640))<.0015).astype(float)
    if k=='tee': return (collar(q)<.0030).astype(float),((np.minimum(NECK(q),np.where((q-(S+UA*.45))@unit(UA)>0,HOLE(q),9))<.0016)&(collar(q)>.0030)).astype(float)
    if k=='jacket': return (jcollar(q)<.0030).astype(float),((JNECK(q)<.0016)&(jcollar(q)>.0030)).astype(float)
    if k=='vest': return (vcollar(q)<.0040).astype(float),((JNECK(q)<.0016)&(vcollar(q)>.0040)).astype(float)
    if k=='ltee': return (collar(q)<.0030).astype(float),((NECK(q)<.0016)&(collar(q)>.0030)).astype(float)
    if k=='polo': return (pcollar(q)<.0030).astype(float),((np.minimum(NECK(q),np.where((q-(S+UA*.45))@unit(UA)>0,HOLE(q),9))<.0016)&(pcollar(q)>.0030)).astype(float)
    if k=='zipped': return np.clip(.5+(cut(add(hoodie_out(q),hood(q),.014),OPEN(q),.007)-under(q))/.0030,0,1)*(np.abs(q[:,0])<.075)*(q[:,2]>0),(ell(q,(0,.9000,-.006),(.0600,.0640,.0640))<.0015).astype(float)
    if k=='puffer': return (vcollar(q)<.0040).astype(float),((JNECK(q)<.0016)&(vcollar(q)>.0040)).astype(float)
    if k=='slides': return np.clip(.5+(slideband(q)-slidefoot(q))/.0030,0,1)*(q[:,1]>.0300),np.zeros(n)
    if k=='tank': return np.zeros(n),((np.minimum(TNECK(q),PIT(q))<.0016)&(tank_out(q)<-.0030)).astype(float)
    if k=='shorts': ax=axis(q); y=q[:,1]; t=np.clip((.52-y)/.20,0,1); return np.zeros(n),((np.hypot(q[:,0]-ax[:,0]-.005,(q[:,2]-ax[:,2])/1.05)<.0800+.0125*t-.0052)&(y<.405)).astype(float)
    if k=='longs': ax=axis(q); y=q[:,1]; t=np.clip((.52-y)/.29,0,1); return np.zeros(n),((np.hypot(q[:,0]-ax[:,0]-.005,(q[:,2]-ax[:,2])/1.05)<.0800+.0060*t-.0052)&(y<.335)&(q[:,0]>.022)).astype(float)
    if k in('bag','bagh'): return (np.abs(X[:,2])>.085).astype(float)*(X[:,2]<0)*(np.abs(X[:,0]-.042)<.062)*(X[:,1]<.706),np.zeros(n)
    return np.zeros(n),np.zeros(n)
if __name__=='__main__':
    RAW={}
    for k,f in WEAR.items(): lo,hi,h=BOX[k]; V,Q=skin(f,lo,hi,h); RAW[k]=(seat(f,V,2),Q); say(k,len(V))
    META=[]
    for lod in range(3):
        for g in glob.glob(OUT+'street%d-*'%lod): os.remove(g)
        files={}; meta={}
        for k,f in WEAR.items():
            raw=b''   # (a file for each piece: a phone gets only what somebody wears)
            V,Q=RAW[k]; X,T=thin(V,Q,WANT2[k][lod]); X=seat(f,X,3); N=slope(f,X,1e-3); fn=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])
            if (fn*N[T[:,0]]).sum()<0: T=T[:,::-1]
            X=X.astype(F); W=share(X,k); ao=np.zeros(len(X)); n=len(X)
            for h,w in((.012,.4),(.028,.35),(.055,.25)): ao+=w*np.clip(everything((X+N*h).astype(F),[f,joggers if k in UPPER else hoodie,shoe] if k in('hoodie','joggers','jeans','zipped','puffer','track','cargo') else [tee,shorts2,shoe])/h,0,1)
            a,b=mask(k,mir(X),X); D={} if k in SHOES else moves(hang(X),slope(soft,hang(X),9e-3),share(hang(X),k),k) if k in LOOSE else moves(X,slope(soft,X,9e-3),share(X,'tee') if k in('chain','chainh') else W,'shorts' if k=='longs' else k); D={n:d*(.5 if n in('thin','sticks','chicken') else 1) for n,d in D.items()}; D=tucked(D,X) if k in UPPER else D; i=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,i,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1); by=lambda v:np.round(np.clip(v,0,1)*255).astype('u1').tobytes()
            s=b''.join([np.round(X*30000).astype('<i2').tobytes(),np.zeros((n,2),'<i2').tobytes(),T.astype('<u2').tobytes(),np.round(N*127).astype('i1').tobytes(),i.astype('u1').tobytes(),wi.astype('u1').tobytes(),by(ao),by(a),by(b)]); s+=b'\0'*(-len(s)%4); meta[k]=dict(v=n,t=len(T),at=len(raw)); raw+=s; meta[k]['m']=len(raw)
            for key in KEYS:
                d=D.get(key); d=np.zeros((n,3)) if d is None else d; s=np.abs(d).max()+1e-9; hit=np.nonzero(np.abs(d).max(1)>(6e-5,1e-4,2e-4)[lod])[0]; z=np.array([len(hit)],'<u4').tobytes()+np.array([s],'<f4').tobytes()+hit.astype('<u2').tobytes()+np.round(d[hit]/s*127).astype('i1').tobytes(); raw+=z+b'\0'*(-len(z)%4)
            files[k]='street%d-%s-%s.bin'%(lod,k,hashlib.sha1(raw).hexdigest()[:8]); open(OUT+files[k],'wb').write(raw); say('level',lod,k,len(raw)//1024,'KB',meta[k]['t'],'triangles')
        META.append((files,meta))
    dst=ROOT+'src/components/park/clothes/'; os.makedirs(dst,exist_ok=True)
    open(dst+'street-data.ts','w',newline='\n',encoding='utf-8').write('// Written by scripts/athlete/arcade/street.py: what is where in public/rebuild-data/arcade/street*.bin.\nimport type { HeroPart } from "@/components/rebuild/athlete/hero-data";\nexport const STREET_FILES: Record<string, string>[] = %s;\nexport const STREET_LEVELS: Record<string, HeroPart>[] = %s;\n'%(json.dumps([m[0] for m in META]),json.dumps([m[1] for m in META])))
    say('done, at most %.1f GB'%memory())
