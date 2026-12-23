import numpy as np, json, bpy, sys
D='/tmp/mhx/'
V=[];F=[];FG=[];g=None;Gv={}
for l in open(D+'base.obj'):
    t=l.split()
    if not t: continue
    if t[0]=='v': V.append([float(x) for x in t[1:4]])
    elif t[0]=='g': g=t[1]
    elif t[0]=='f': idx=[int(x.split('/')[0])-1 for x in t[1:]]; F.append(idx); FG.append(g); Gv.setdefault(g,set()).update(idx)
V=np.array(V)
def tg(n,w):
    for l in open(D+n+'.target'):
        if l[0] in '#\n': continue
        a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
tg('african-male-young',.5); tg('caucasian-male-young',.5); tg('universal-male-young-maxmuscle-averageweight',.45); tg('universal-male-young-maxmuscle-minweight',.35)
tg('male-young-maxmuscle-averageweight-maxheight',.35); tg('male-young-maxmuscle-averageweight-idealproportions',.6)
J={k[6:]:V[list(v)].mean(0) for k,v in Gv.items() if k.startswith('joint-')}
body=[f for f,q in zip(F,FG) if q=='body']; used=sorted(set(i for f in body for i in f)); print('body',len(used),len(body),'joints',sorted(J)[:80])
top=V[used][:,1].max(); bot=V[used][:,1].min(); H=top-bot; print('H',H)
W=json.load(open(D+'default_weights.mhw'))['weights']
B=dict(root=0,hips=1,chest=2,head=3,armL=4,foreL=5,handL=6,armR=7,foreR=8,handR=9,legL=10,shinL=11,footL=12,legR=13,shinR=14,footR=15)
def mine(n):
    s=n.split('.')[-1] if '.' in n else ''; b=n.split('.')[0]
    # the rig's R side is +x, which is the body's left
    side={'L':'R','R':'L'}.get(s,'')
    if b.startswith(('finger','metacarpal','wrist')): return 'hand'+side
    if b.startswith('upperarm'): return 'arm'+side
    if b.startswith('lowerarm'): return 'fore'+side
    if b.startswith('upperleg'): return 'leg'+side
    if b.startswith('lowerleg'): return 'shin'+side
    if b.startswith(('foot','toe')): return 'foot'+side
    if b.startswith(('root','pelvis','spine05','spine04')): return 'hips'
    if b.startswith(('spine','clavicle','shoulder','breast')): return 'chest'
    return 'head'
WT=np.zeros((len(V),16))
for n,l in W.items():
    b=B[mine(n)]
    for i,w in l:
        if i<len(V): WT[i,b]+=w
WT/=np.maximum(WT.sum(1,keepdims=True),1e-9)
np.savez(D+'stage1.npz',V=V,W=WT,used=used,H=H,bot=bot); json.dump(dict(faces=body,J={k:list(v) for k,v in J.items()}),open(D+'stage1.json','w'))
for k in ('l-shoulder','l-elbow','l-hand','l-upper-leg','l-knee','l-ankle','neck','head','head-2','spine-1','pelvis','l-eye'): print(k, np.round((J[k]-[0,bot,0])/H,3) if k in J else None)
