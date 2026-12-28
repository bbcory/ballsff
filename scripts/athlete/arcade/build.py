# Turns the clay into what the game loads: public/rebuild-data/arcade/man*.bin and arcade-data.ts.
#   blender -b --python scripts/athlete/arcade/build.py
import bpy,bmesh,sys,os,time,glob,hashlib,re,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from man import *
import man
ROOT=HERE+'/../../../'; OUT=ROOT+'public/rebuild-data/arcade/'; os.makedirs(OUT,exist_ok=True); T0=time.time(); ID={n:i for i,n in enumerate(BONES)}
def say(*a): print('%4.0fs'%(time.time()-T0),*a,flush=True)
sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1)); PARTS=dict(skin=body,jersey=jersey,shorts=shorts,band=band,shoes=shoe,sock=sock); PADS=dict(fjersey=fjersey,fpants=fpants,helmet=helmet,cage=cage,strap=strap,visor=visor); RIGID=('helmet','cage','strap','visor')
# ---- which joints each place goes with
def seg(p,a,b): d=b-a; t=((p-a)@d)/(d@d); return t,np.linalg.norm(p-a-np.clip(t,0,1)[:,None]*d,axis=1)
def weights(p,part):
    n=len(p); W=np.zeros((n,25)); q=mir(p); L=p[:,0]>=0; y=q[:,1]
    def give(name,w):
        if name+'p' in ID: W[L,ID[name+'p']]+=w[L]; W[~L,ID[name+'n']]+=w[~L]
        else: W[:,ID[name]]+=w
    # down the middle
    c=np.zeros((n,5)); lv=[.600,.672,.838,.892+UP*.4]; wd=[.035,.045,.022,.020]; up=[sm((y-(a-b))/(2*b)) for a,b in zip(lv,wd)]
    c[:,0]=1-up[0]
    for k in range(1,5): c[:,k]=up[k-1]*(1-(up[k] if k<4 else 0))
    if part in RIGID+('head',): W[:,ID['head']]=1; return W
    # arms
    ts,ds=seg(q,S,E); tf,df=seg(q,E,W_); th,dh=seg(q,W_,G); arm=np.minimum(np.minimum(ds,df),dh); outx=(q-S)@unit(E-S)
    a=sm((outx+.030)/.070)*(y<.90)*(arm<.13); a=np.where((q[:,0]<.10)&(y<.70)&(ds>.075),0,a)
    if part=='skin': a=a*np.where(y<.80,sm((q[:,0]-.088-.050*np.clip((.79-y)/.07,0,1))/.046),1)
    if part in('jersey','fjersey'): a=a*sm((q[:,0]-.100-(.058 if part=='fjersey' else .045)*np.clip((.79-y)/.06,0,1))/.030)   # (his side is not his sleeve)
    if part=='jersey': a=a*.30
    if part=='fjersey': a=a*(.30+.70*sm(outx/.055))
    elb=sm((((q-E)@unit(unit(E-S)+unit(W_-E)))+.022)/.044); wr=sm((((q-W_)@AL)+.010)/.026); fi=sm((((q-W_)@AL)-.050)/.030); tw=sm((tf-.35)/.5)
    cl=sm((q[:,0]-.020)/.060)*sm((y-.770)/.050)*(1-sm((y-.880)/.02))*.65*(1-a); 
    if part in('shoes','sock','shorts','band'): a=a*0; cl=cl*0
    # legs
    T,K,A=J['thighp'],J['shinp'],J['footp']; hip=sm((.590-y)/.085)
    if part=='shorts': hip=sm((.572-y)/.075)
    if part in('band',): hip=hip*0
    side=sm((q[:,0]+.012)/.030); kn=sm((K[1]+.022-y)/.044); an=sm((A[1]+.030-y)/.030); toe=sm((q[:,2]-.055)/.045)
    if part in('shoes',): hip[:]=1; kn[:]=1; an=sm((.108-y)/.030)
    if part=='shorts': kn=kn*.35
    if part not in('skin','sock','shoes'): an=an*0
    core=(1-a)*(1-cl); leg=hip*(y<.62)*core; core=core-leg
    for k,nm in enumerate(('hips','spine','chest','neck','head')): give(nm,c[:,k]*core)
    give('clav',cl); give('arm',a*(1-elb)); f=a*elb; give('fore',f*(1-wr)*(1-tw)); give('twist',f*(1-wr)*tw); give('hand',f*wr*(1-fi)); give('fing',f*wr*fi)
    # (near the middle a leg's share is split between both)
    for nm,w in(('thigh',leg*(1-kn)),('shin',leg*kn*(1-an)),('foot',leg*kn*an*(1-toe)),('toe',leg*kn*an*toe)):
        own=w*(.5+.5*side) if nm=='thigh' and part!='skin' and part!='sock' else w; give(nm,own); o=w-own; W[~L,ID[nm+'p']]+=o[~L]; W[L,ID[nm+'n']]+=o[L]
    return W/W.sum(1,keepdims=True)
# ---- every slider: how far a place goes. Faces are pushed about round the old head (before UP).
def near(q,c,r,flat=.45): d=np.linalg.norm((q-np.array(c,F))/np.array(r,F),axis=1); return (1-sm((d-flat)/(1-flat)))[:,None]
V3=lambda *a:np.array(a,F)
def face(k,q,eye=False):
    """q: places on his left half. eye = the whole ball goes along"""
    x,y,z=q[:,0:1],q[:,1:2],q[:,2:3]; o=np.zeros_like(q); X,Y,Z=V3(1,0,0),V3(0,1,0),V3(0,0,1); on=sm((y-.862)/.012); front=sm((z+.01)/.04)
    n,sg=(k[:-1],1 if k[-1]=='+' else -1) if k[-1] in '+-' else (k,1)
    low=1-sm((y-.880)/.045); mid=near(q,(.045,.920,.035),(.045,.032,.055)); top=sm((y-.955)/.045); e_=near(q,EYE0+V3(.001,0,.004),(.042,.036,.048),.62); nose=near(q,(0,.930,.088),(.034,.040,.045),.4); tip=near(q,(0,.921,.092),(.030,.022,.034),.4); mo=near(q,(0,.898,.080),(.050,.030,.045),.5); br=near(q,(.028,.970,.070),(.050,.022,.050),.4); chin=near(q,(0,.877,.066),(.045,.026,.045),.4); ear=near(q,(.078,.931,-.008),(.024,.036,.034),.6)
    def G(a): return a*on
    if n=='jaw': return G(X*x*low*(.26 if sg>0 else -.24)+X*x*mid*sg*.05)
    if n=='chin': return G(Y*chin*-.0100*sg+Y*low*-.0030*sg)
    if n=='chinp': return G(Z*chin*.0095*sg)
    if n=='cleft': return G(-Z*near(q,(0,.876,.076),(.0065,.012,.02),.1)*.0040*max(sg,0)+Z*near(q,(0,.876,.076),(.012,.012,.02),.1)*.001*(sg<0))
    if n=='under': return G(Z*(chin*.7+near(q,(0,.892,.082),(.035,.012,.04)))*.0060*sg)
    if n=='cheeks': return G((X*.8+Z*.35)*near(q,(.047,.906,.040),(.034,.030,.045),.3)*(.0125 if sg>0 else -.0095))
    if n=='bones': return G((X*.8+Z*.5)*near(q,(.047,.926,.044),(.026,.020,.034),.3)*.0075*sg)
    if n=='bonesy': return G(Y*near(q,(.047,.924,.044),(.030,.024,.034),.4)*.0080*sg)
    if n=='nose': return G(X*x*nose*(.42 if sg>0 else -.32))
    if n=='bridge': return G(Z*nose*(.0110 if sg>0 else -.0085))
    if n=='nlen': return G(Y*tip*-.0090*sg)
    if n=='ntip': return G((Y*.8+Z*.2)*near(q,(0,.923,.096),(.016,.016,.022),.3)*.0085*sg)
    if n=='nball': return G((X*x/.012+Y*(y-.923)/.012+Z*.5)*near(q,(0,.923,.094),(.020,.018,.024),.3)*.0040*sg)
    if n=='nhump': return G(Z*near(q,(0,.945,.082),(.014,.014,.026),.2)*.0065*sg)
    if n=='nroot': return G(X*x*near(q,(0,.950,.078),(.026,.022,.03),.4)*(.70 if sg>0 else -.38))
    if n=='flare': return G((X+Y*.3)*near(q,(.0135,.9195,.085),(.014,.012,.02),.3)*.0048*sg)
    if n=='brow': return G(Z*br*(.0065 if sg>0 else -.0055)+Y*br*-.0018*sg)
    if n=='browy': return G(Y*near(q,(.030,.973,.070),(.050,.020,.050),.3)*.0058*sg)
    if n=='browa': return G(Y*br*(x-.028)*.26*sg)
    if n=='eyes': return G((q-EYE0)*V3(1,1,.45)*e_*(.20 if sg>0 else -.17))
    if n=='gap': return G(X*e_*.0055*sg)
    if n=='eyey': return G(Y*e_*.0055*sg)
    if n=='eyea': return G(Y*e_*(x-EYE0[0])*.32*sg)
    if n in('open','lids'): return o   # (painted)
    if False:
        u=near(q,EYE0+V3(0,.0105,.018),(.026,.0105,.022),.35); l=near(q,EYE0+V3(0,-.0125,.018),(.026,.008,.022),.3); s_=sg if n=='open' else -sg*.8; return G(Y*u*.0058*s_-Y*l*(.0022*s_ if n=='open' else 0))
    if n=='bags': return G(Z*near(q,EYE0+V3(0,-.0195,.015),(.024,.009,.02),.2)*.0042*sg)
    if n=='mouth': return G(X*x*mo*(.30 if sg>0 else -.24))
    if n=='mouthy': return G(Y*mo*.0048*sg)
    lipm=near(q,(0,.898,.082),(.030,.013,.022),.35)
    if n=='lips': return G((Y*(y-.898)*(.55 if sg>0 else -.38)+Z*(.0042 if sg>0 else -.0034))*lipm)
    if n=='ulip': return G((Y*.0030+Z*.0022)*near(q,(0,.905,.083),(.026,.007,.018),.3)*sg)
    if n=='bow': return G(Y*(np.exp(-((x-.007)/.005)**2)-1.1*np.exp(-(x/.0035)**2))*near(q,(0,.907,.083),(.026,.007,.018),.3)*.0032*sg)
    if n=='smile': return G((Y+X*.35)*near(q,(.025,.900,.072),(.022,.018,.026),.3)*.0078*sg)
    if n=='fold': return G(-Z*near(q,(.027,.908,.073),(.006,.018,.02),.1)*.0032*sg)
    if n=='headw': return G(X*x*(.13 if sg>0 else -.11)*sm((y-.868)/.02))
    if n=='headl': return G(Y*(y-.930)*(.13 if sg>0 else -.11))
    if n=='heft': return G(X*(x*.10+low*x*.22+near(q,(.047,.900,.030),(.040,.040,.055),.3)*.0060)*sg+Z*chin*.0010*sg+(-Y)*near(q,(0,.872,.030),(.050,.024,.05),.3)*.0085*max(sg,0))
    if n=='age': return G((-Z*near(q,(.050,.905,.040),(.026,.022,.034),.2)*.0050-Y*near(q,(.040,.888,.045),(.030,.020,.034),.3)*.0030+Z*br*.0022)*sg)
    if n=='fore': return G(Y*top*.0110*sg)
    if n=='slope': return G(Z*near(q,(0,.990,.060),(.070,.030,.055),.3)*.0085*sg)
    if n=='temple': return G(X*near(q,(.068,.965,.020),(.026,.032,.040),.3)*.0065*sg)
    if n=='ears': return G(((X*(x-.066)*.85+Z*(x-.066)*.35) if sg>0 else X*-(x-.066)*.55)*ear)
    if n=='earsz': return G((q-V3(.070,.931,-.008))*ear*(.34 if sg>0 else -.27))
    if n=='lobe': return G(-Y*near(q,(.076,.912,-.006),(.016,.014,.018),.3)*.0062*sg)
    if n=='round': return G(X*x*(low*.10+.03)+Y*(y-.93)*-.07)
    if n=='square': return G(X*x*low*.28+Y*chin*.0030+X*x*top*.05)
    if n=='rect': return G(Y*(y-.93)*.09+X*x*low*.13)
    if n=='diamond': return G(X*x*mid*.12-X*x*low*.13-X*x*top*.07)
    if n=='tri': return G(X*x*low*.24-X*x*top*.09)
    if n=='heart': return G(X*x*top*.07-X*x*low*.20)
    if n=='epi': return o
    if n=='epi_': return G(-Y*near(q,EYE0+V3(-.012,.010,.016),(.018,.010,.022),.3)*.0040+Z*near(q,EYE0+V3(0,.013,.016),(.028,.010,.02),.3)*.0016)
    if n=='euro': return G(-X*x*tip*.16+Z*nose*.0030-Z*lipm*.0022+X*x*low*.02)
    if n=='asia': return G(X*x*mid*.05-Z*near(q,(0,.948,.080),(.022,.020,.03),.3)*.0040+X*x*nose*.12-Y*e_*0)
    if n=='afro': return G(X*x*tip*.26-Z*near(q,(0,.948,.080),(.020,.018,.03),.3)*.0018+(Z*.0024+Y*(y-.898)*.22)*lipm)
    raise KeyError(k)
def flesh(k,q,nr,W):
    """bodies: fuller or thinner round the same bones"""
    y=q[:,1:2]; w=lambda *n:sum(W[:,ID[i+'p']]+W[:,ID[i+'n']] if i+'p' in ID else W[:,ID[i]] for i in n)[:,None]; n=nr*V3(1,.25,1); bl=lambda c,r,f=.2:near(q,c,r,f); armU=w('arm'); armF=w('fore','twist'); th=w('thigh'); sh=w('shin'); tr=w('hips','spine','chest'); gut=np.exp(-((y-.630)/.060)**2); X=V3(1,0,0); Z=V3(0,0,1); fr=sm((q[:,2:3]+.01)/.05)
    if k=='thin': return -n*(tr*(.010+.004*gut)+armU*.0065+armF*.0060+th*.0080+sh*.0050)
    if k=='heavy': return n*(tr*.0125+armU*.0090+armF*.0070+th*.0095+sh*.0060+w('neck')*.004)
    if k=='fat': return n*(tr*(.0150+.0200*gut)+armU*.0085+armF*.0040+th*.0110+sh*.0050+w('neck')*.0065)
    if k=='soft': return n*(tr*(.0040+.0120*gut)+armU*.0040+th*.0060)
    if k=='belly': return n*tr*gut*.0140+Z*tr*fr*np.exp(-((y-.620)/.055)**2)*.0420
    if k=='barrel': return (n*.0110+Z*fr*.0100)*tr*np.exp(-((y-.725)/.070)**2)
    if k=='taper': return X*tr*(-.0130*np.exp(-((y-.615)/.050)**2)+.0095*np.exp(-((y-.765)/.050)**2))
    if k=='pecs': return (Z*.0125+n*.002)*bl((.050,.762,.060),(.060,.046,.060))*(tr+w('clav')*.5)
    if k=='lats': return X*.0150*bl((.105,.700,-.010),(.070,.085,.070))*tr
    if k=='delts': return n*.0115*bl(S+V3(.010,.004,0),(.062,.058,.060),.35)*(armU+w('clav')*.6)
    if k=='arms': return n*(armU*.0110+armF*.0085*sm(1-((q@AL)-(E@AL))/.09)[:,None])
    if k=='sticks': return -n*(armU*.0095+armF*.0085)
    if k=='thighs': return n*th*.0120*sm((y-.300)/.050)
    if k=='calves': return n*sh*.0105*np.exp(-((y-.215)/.055)**2)
    if k=='chicken': return -n*(th*.0085+sh*.0095)
    if k=='seat': return -Z*.0220*bl((.050,.545,-.060),(.075,.060,.060))+X*w('hips','thigh')*.0060*np.exp(-((y-.540)/.045)**2)
    raise KeyError(k)
FACES=[k+e for k in 'jaw chin chinp cleft under cheeks bones bonesy nose bridge nlen ntip nball nhump nroot flare brow browy browa eyes gap eyey eyea open lids bags mouth mouthy lips ulip bow smile fold headw headl heft age fore slope temple ears earsz lobe'.split() for e in '-+']+'round square rect diamond tri heart epi euro asia afro'.split(); FL='thin heavy fat soft belly barrel taper pecs lats delts arms sticks thighs calves chicken seat'.split(); KEYS=FACES+FL
def flip(d,p): d=d.copy(); d[p[:,0]<0,0]*=-1; return d
def moves(p,nr,W,part):
    q=mir(p).astype(F); nq=nr.copy(); nq[p[:,0]<0,0]*=-1; out={}
    if part in('shorts','sock','fpants'):   # both sides of the cloth go the same way: straight out from the leg
        a,b=(J['shinp'],J['footp']) if part=='sock' else (J['thighp'],J['shinp']); t=np.clip((a[1]-q[:,1])/(a[1]-b[1]),0,1.3)[:,None]; r=q-(a+(b-a)*t)-V3(.004,0,0)*(part=='shorts'); r[:,1]=0; r=unit(r); k=sm((.53-q[:,1:2])/.05) if part!='sock' else 1; nq=unit(nq*(1-k)+r*k).astype(F)
    if part in('skin','eyes'):
        u=q-V3(0,UP,0); h=np.nonzero(p[:,1]>.862+UP*.5)[0]; c=np.repeat(EYE0[None],len(h),0) if part=='eyes' else None
        for k in FACES:
            d=np.zeros_like(p)
            if part=='eyes':
                n=k[:-1]; d[h]=face(k,c,True)*0+np.linalg.norm(0) ; d[h]=((u[h]-EYE0)*V3(1,1,.45)*(.20 if k[-1]=='+' else -.17)) if n=='eyes' else face(k,c,True)
            else: d[h]=face(k,u[h])
            out[k]=flip(d,p)
    if part not in('eyes','shoes')+RIGID:
        for k in FL:
            d=flesh(k,q,nq,W); d=np.array(d); d[:,0]*=sm(q[:,0]/.030)
            if part=='skin': d=d*(1-sm((p[:,1:2]-.855)/.03))
            if part in('fjersey','fpants'):   # shirt and pants give the same at the waist; a sleeve gives as much as the arm in it
                f=.60+.40*sm((q[:,0:1]-.125)/.03)*(q[:,1:2]>.64); d=d*(f if part=='fjersey' else 1-.40*sm((q[:,1:2]-.47)/.06))
            if part=='shorts' : d=d*np.where(q[:,1:2]<.50,.75,1)
            if part=='shorts': d=d*np.clip(nq[:,:1]*2+.6,0,1)
            out[k]=flip(d.astype(F),p)
    return out
# ---- meshes
def thin(V,Q,want,grp=None):
    m=bpy.data.meshes.new('m'); m.from_pydata(V.tolist(),[],Q.tolist()); o=bpy.data.objects.new('o',m); bpy.context.scene.collection.objects.link(o); b=bmesh.new(); b.from_mesh(m); bmesh.ops.triangulate(b,faces=b.faces); b.to_mesh(m); b.free(); d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,want/len(m.polygons)); d.use_symmetry=True; d.symmetry_axis='X'
    if grp is not None:
        g=o.vertex_groups.new(name='g')
        for l in np.unique(np.round(grp,1)): g.add(np.nonzero(np.round(grp,1)==l)[0].tolist(),float(l),'REPLACE')
        d.vertex_group='g'; d.invert_vertex_group=False; d.vertex_group_factor=1.
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); X=np.empty(len(e.vertices)*3,F); e.vertices.foreach_get('co',X); e.calc_loop_triangles(); T=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('vertices',T); bpy.data.objects.remove(o); return X.reshape(-1,3),T.reshape(-1,3)
def ball(R,Sg):
    """his eyes: uv = the picture of an eye from the front, half a turn each way"""
    XX=[];UU=[];TT=[]
    for sx in(1,-1):
        o=sum(map(len,XX)); L=[];U=[]
        for i in range(R+1):
            th=(i/R)**1.1*np.pi*.60
            for j in range(Sg): a=j/Sg*2*np.pi; d=np.array([np.sin(th)*np.cos(a),np.sin(th)*np.sin(a),np.cos(th)]); L.append(EYE*[sx,1,1]+d*ER); U.append([.5+.5*np.sin(th)*np.cos(a),.5+.5*np.sin(th)*np.sin(a)])
        XX.append(np.array(L)); UU.append(np.array(U))
        for i in range(R):
            for j in range(Sg): a,b,c,d=o+i*Sg+j,o+i*Sg+(j+1)%Sg,o+(i+1)*Sg+(j+1)%Sg,o+(i+1)*Sg+j; TT+=[[a,d,c]]+([[a,c,b]] if i else [])
    return np.concatenate(XX).astype(F),np.array(TT),np.concatenate(UU).astype(F)
LO=dict(skin=((-.37,.085,-.14),(.37,1.08,.31),.0034),jersey=((-.21,.54,-.13),(.21,.90,.13),.0042),shorts=((-.22,.33,-.16),(.22,.60,.16),.0042),band=((-.16,.54,-.13),(.16,.61,.13),.0040),shoes=((-.18,-.01,-.11),(.18,.17,.18),.0036),sock=((-.17,.08,-.08),(.17,.28,.09),.0040),fjersey=((-.27,.54,-.15),(.27,.90,.15),.0044),fpants=((-.19,.24,-.13),(.19,.61,.13),.0042),helmet=((-.13,.85,-.13),(.13,1.09,.13),.0034),cage=((-.12,.85,.02),(.12,1.02,.16),.0030),strap=((-.10,.86,.02),(.10,.94,.11),.0030),visor=((-.12,.92,.01),(.12,1.0,.14),.0030))
WANT=dict(skin=(22000,8000,2500),jersey=(5000,2100,700),shorts=(4200,1900,700),band=(900,420,170),shoes=(5000,2300,800),sock=(1500,700,260),fjersey=(5600,2100,700),fpants=(4000,1500,540),helmet=(3200,1300,460),cage=(3000,1300,460),strap=(500,220,90),visor=(500,200,90))
CLOTH=[jersey,shorts,shoe]
def everything(p,more=CLOTH):
    d=body(p)
    for f in more: d=np.minimum(d,f(p))
    return d
RAW={}
for k,f in {**PARTS,**PADS}.items():
    for fine in ((False,True) if k=='skin' else (True,)):
      man.FINE=fine
      lo,hi,h=LO[k]; V,Q=skin(f,lo,hi,h); V=seat(f,V,2)
      if k=='skin':
          out=np.minimum(np.minimum(jersey(V),shorts(V)),np.minimum(band(V),np.where(V[:,1]<.105,shoe(V),9))); pit=ell(mir(V),S+[.030,-.030,0],(.0850,.1050,.1200))<0; keep=(out[Q]>-.0045).any(1)|pit[Q].all(1); Q=Q[keep]; u=np.unique(Q); m=np.zeros(len(V),int); m[u]=np.arange(len(u)); V=V[u]; Q=m[Q]
      RAW[k if fine else 'far']=(V,Q); say(k,len(V))
META=[]
for lod,pads in[(l,False) for l in range(3)]+[(l,True) for l in range(3)]:
    raw=b''; meta={}
    for k in(PADS if pads else PARTS):
        if k=='eyes': X,T,UV=ball(*[(8,18),(6,12),(4,8)][lod]); f=eyeball; N=unit((X-EYE*np.where(X[:,:1]<0,[-1,1,1],1))/ER**2)
        else:
            man.FINE=lod<2
            f={**PARTS,**PADS}[k]; V,Q=RAW['far' if k=='skin' and lod==2 else k]; g=None
            if k=='skin':
                q=mir(V)-[0,UP,0]; e=near(q,EYE0+V3(-.004,-.012,.015),(.055,.062,.060),.55)[:,0]*sm((q[:,1]-.868)/.01); hd=((q-W_-[0,-UP,0])@AL>-.01)*(q[:,1]<.75)*(q[:,0]>.2); cap=sm((q[:,1]-.952)/.02)*sm((.075-q[:,2])/.03); g=1-.86*e-.50*hd*(lod<2)-.42*cap*(1-e)   # (a bald head is round)
            X,T=thin(V,Q,WANT[k][lod],g); X=seat(f,X,3); N=slope(f,X); UV=np.zeros((len(X),2),F)
        fn=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); 
        if (fn*N[T[:,0]]).sum()<0: T=T[:,::-1]
        X=X.astype(F); W=weights(X,'head' if k=='eyes' else k); ao=np.ones(len(X))
        if k!='eyes':
            ao=np.zeros(len(X))
            for h,w in((.012,.4),(.028,.35),(.055,.25)): ao+=w*np.clip(everything((X+N*h).astype(F),[fjersey,fpants,shoe]+([helmet] if k in('helmet','cage') else []) if pads else CLOTH)/h,0,1)
            if k=='sock': ao=np.maximum(ao,.8)
        a=np.zeros(len(X)); b=np.zeros(len(X))
        if k=='skin':
            q=mir(X)-V3(0,UP,0); y0=.8985+.0021*np.clip(q[:,0]/.026,0,1); inlip=np.clip((np.minimum(.0092*(1-(q[:,0]/.0275)**2)-np.abs(q[:,1]-y0+.0004),.0275-q[:,0]))/.0022+.5,0,1); a=inlip*(q[:,2]>.055); b=sm((q[:,0]-.0665)/.004)*(np.abs(q[:,1]-.931)<.03)*(np.abs(q[:,2]+.008)<.026)
        if k=='jersey':
            q=mir(X); a=np.clip(np.minimum(np.minimum(np.abs(ell(q,(0,.880,.030),(.0600,.0700,.0750))),np.abs(ell(q,(0,.892,-.020),(.0600,.0550,.0700)))),np.abs(ell(q,S+[.040,-.006,0],(.0600,.0830,.1200))))/.03,0,1)
        if k=='fjersey':
            q=mir(X); ua=unit(E-S); a=np.clip(np.minimum(np.minimum(np.abs(ell(q,(0,.892,.026),(.0590,.0560,.0700))),np.abs(ell(q,(0,.900,-.016),(.0590,.0500,.0680)))),np.where(q[:,0]>.12,np.abs(((q-S)@ua)-.092),1))/.03,0,1)
        if k in('jersey','fjersey'): q=mir(X); b=sm((-(jersey_out(q) if k=='jersey' else fjersey_out(q))-.0035)/.0030)   # 1 = in a hole, not on the outside
        if k=='helmet': q=mir(X); a=(np.linalg.norm((q-HC)/(HR-.0055),axis=1)<1).astype(float)   # 1 = the lining
        D=moves(X,N,W,k); n=len(X); assert n<65536
        i=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,i,1); w/=w.sum(1,keepdims=True); wi=np.round(w*255).astype(int); wi[:,0]+=255-wi.sum(1); by=lambda v:np.round(np.clip(v,0,1)*255).astype('u1').tobytes()
        s=b''.join([np.round(X*30000).astype('<i2').tobytes(),np.round(UV*20000).astype('<i2').tobytes(),T.astype('<u2').tobytes(),np.round(N*127).astype('i1').tobytes(),i.astype('u1').tobytes(),wi.astype('u1').tobytes(),by(ao),by(a),by(b)]); s+=b'\0'*(-len(s)%4); meta[k]=dict(v=n,t=len(T),at=len(raw)); raw+=s
        if D:
            meta[k]['m']=len(raw)
            for key in KEYS:
                d=D.get(key); d=np.zeros((n,3)) if d is None else d; s=np.abs(d).max()+1e-9; hit=np.nonzero(np.abs(d).max(1)>(6e-5,1e-4,2e-4)[lod])[0]; z=np.array([len(hit)],'<u4').tobytes()+np.array([s],'<f4').tobytes()+hit.astype('<u2').tobytes()+np.round(d[hit]/s*127).astype('i1').tobytes(); raw+=z+b'\0'*(-len(z)%4)
    nm=('pads%d' if pads else 'man%d')%lod
    for f in glob.glob(OUT+nm+'-*'): os.remove(f)
    name='%s-%s.bin'%(nm,hashlib.sha1(raw).hexdigest()[:8]); open(OUT+name,'wb').write(raw); META.append((name,meta)); say('level',lod,len(raw)//1024,'KB',{k:m['t'] for k,m in meta.items()},sum(m['t'] for m in meta.values()))
open(ROOT+'src/components/rebuild/athlete/arcade-data.ts','w',newline='\n',encoding='utf-8').write('// Written by scripts/athlete/arcade/build.py: what is where in public/rebuild-data/arcade/.\nimport type { HeroPart } from "./hero-data";\nexport const ARCADE_FILES = %s as const;\n/** The shapes a face and body can take, in file order. */\nexport const ARCADE_SHAPES: readonly string[] = %s;\nexport const ARCADE_LEVELS: Record<string, HeroPart>[] = %s;\n/** How far his head sits above the old one, and the middle of an eye. */\nexport const ARCADE_UP = %s;\nexport const ARCADE_EYE = %s as const;\n'%(json.dumps([m[0] for m in META]),json.dumps(KEYS),json.dumps([m[1] for m in META]),UP,json.dumps([round(float(v),5) for v in EYE])))
say('done')
