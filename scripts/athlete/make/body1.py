# The athlete's bare body: MakeHuman base mesh + targets (CC0), measured in heights, with a 25-joint skeleton.
import numpy as np, json, glob, os
D='/tmp/ath/mh/makehuman/data/'
V=[];F=[];FG=[];FT=[];VT=[];g=None;Gv={}
for l in open(D+'3dobjs/base.obj'):
    t=l.split()
    if not t: continue
    if t[0]=='v': V.append([float(x) for x in t[1:4]])
    elif t[0]=='vt': VT.append([float(x) for x in t[1:3]])
    elif t[0]=='g': g=t[1]
    elif t[0]=='f':
        idx=[int(x.split('/')[0])-1 for x in t[1:]]; F.append(idx); FG.append(g); FT.append([int(x.split('/')[1])-1 for x in t[1:]]); Gv.setdefault(g,set()).update(idx)
V=np.array(V)
def tg(n,w):
    p=D+'targets/'+n+'.target'
    if not os.path.exists(p): print('missing',n); return
    for l in open(p):
        if l[0] in '#\n': continue
        a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
def shape(muscle=1.0,prop=.7,extra=()):
    m='macrodetails/'
    tg(m+'african-male-young',.55); tg(m+'caucasian-male-young',.45)
    tg(m+'universal-male-young-maxmuscle-averageweight',.62*muscle); tg(m+'universal-male-young-maxmuscle-minweight',.38*muscle)
    tg(m+'height/male-young-maxmuscle-averageweight-maxheight',.45)
    tg(m+'proportions/male-young-maxmuscle-averageweight-idealproportions',prop)
    for n,w in extra: tg(n,w)
if __name__=='__main__':
    shape()
    J={k[6:]:V[list(v)].mean(0) for k,v in Gv.items() if k.startswith('joint-')}
    body=[i for i,q in enumerate(FG) if q=='body']; used=sorted(set(i for f in body for i in F[f]))
    top=V[used][:,1].max(); bot=V[used][:,1].min(); H=top-bot
    N=lambda v:(np.asarray(v)-[0,bot,0])/H
    for k in sorted(J): print(k,np.round(N(J[k]),3)) if k.startswith('l-') or '-' not in k or k.startswith(('spine','head')) else 0
    print('H',H, 'groups',sorted(k for k in Gv if not k.startswith('joint')))
