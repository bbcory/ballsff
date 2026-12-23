fi=[ID['fingp'],ID['fingn']]
def curl(q,a,s=None):
    # relaxed hands: the recordings have no fingers
    for sd,i in((1,ID['fingp']),(-1,ID['fingn'])):
        j=i-1; d=JP[i]-JP[j]; d/=np.linalg.norm(d); side=np.cross(d,[0,0,1.]) if False else None
        ax=np.cross(d,PALM[sd]); ax/=np.linalg.norm(ax); q[:,i]=R.from_rotvec(np.tile(ax*a,(len(q),1))).as_quat()
    return q
# which way each palm faces in the standing mesh: square to the hand's line and to its width
PALM={}
for sd,s in((1,'p'),(-1,'n')):
    h=JP[ID['hand'+s]]; f=JP[ID['fing'+s]]; import json as _j
    PALM[sd]=np.array([-sd*.80,-.55,-.25]); PALM[sd]/=np.linalg.norm(PALM[sd])
def L(name,src,t0,t1,a,b,face='move',flip=False,side=True,fist=.55):
    q,h=take(src,t0,t1)
    if flip: q,h=mirror(q,h)
    q,h,v=loop(q,h,a,b,face)
    if side: q,h=sidefirst(q,h)
    put(name,curl(q,fist),h,v)
def M_(name,src,t0,t1,face='first',at=None,flip=False,fist=.35):
    q,h=take(src,t0,t1)
    if flip: q,h=mirror(q,h)
    q,h=turn(q,h,heading(q,h,face)); h=h-h[0]*[1,0,1]; put(name,curl(q,fist),floor(q,h),lp=False,**({'at':at} if at is not None else {}))
L('stand','143_03',.0,.95,.5,.8,'body',side=False,fist=.4)
L('walk','35_01',.2,2.8,.9,1.3)
L('jog','16_35',.1,1.4,.6,.85,fist=.9)
L('run','09_01',.15,1.15,.55,.8,fist=1.0)
L('sprint','102_10',.05,.8,.45,.72,fist=.8)
L('back','141_31',.4,2.4,.6,1.2,'body')
L('dset','102_24',1.75,2.5,.35,.6,'body',side=False,fist=.2)
L('slide','102_27',.45,1.38,.35,.75,'body',side=False,fist=.2)
L('hset','06_12',4.0,6.6,.5,1.3,'body',side=False,fist=.3)
L('hwalk','06_02',2.0,4.2,.8,1.3,fist=.3)
M_('jumper','124_05',2.85,4.5,.36); M_('ft','124_04',3.7,5.3,.4); M_('layup','124_06',2.5,4.0); M_('spin','102_11',.05,1.2); M_('throw','33_01',3.6,5.3); M_('fallB','90_17',2.75,4.9); M_('dive','127_23',.35,1.2)
