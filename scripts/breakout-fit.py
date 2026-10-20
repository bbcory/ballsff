import json, random
S = json.load(open('/tmp/breakout-samples.json'))
KEYS = ["growth","volume","efficiency","xgap","path","environment","ceiling","gap","profile"]
CUR = {
 "next": dict(growth=.22,volume=.14,efficiency=.08,xgap=.17,path=.13,environment=.13,ceiling=.04,gap=.04,profile=.05),
 "ros": dict(growth=.13,volume=.1,efficiency=.16,xgap=.13,path=.09,environment=.07,ceiling=.07,gap=.15,profile=.1)}
STARTABLE = dict(QB=15,RB=30,WR=40,TE=14)
def score(s, w):
    sw=t=n=0
    for k in KEYS:
        v=s["scores"].get(k)
        if v is None: continue
        sw+=w[k]; t+=v*w[k]; n+=1
    return t/sw if n>=3 and sw else None
def eligible(s): return s["ceilingRank"] <= STARTABLE[s["pos"]]*1.25 and s["nowRank"]-s["ceilingRank"]>=3
def top_precision(data, w, frac=0.1):
    # per season/cut board: top frac by score among eligible
    groups={}
    for s in data:
        groups.setdefault((s["season"],s["cut"]),[]).append(s)
    hits=tot=0
    for g in groups.values():
        sc=[(score(s,w),s) for s in g]
        sc=[x for x in sc if x[0] is not None]
        sc.sort(key=lambda x:-x[0])
        k=max(5,int(len(sc)*frac))
        for _,s in sc[:k]: hits+=s["hit"]; tot+=1
    return hits/max(1,tot), tot
out={}
for mode in ["ros","next"]:
    d=[s for s in S if s["mode"]==mode and s["pos"]!="QB" or (s["mode"]==mode and s["pos"]=="QB")]
    d=[s for s in d if s["mode"]==mode]
    base=sum(s["hit"] for s in d)/len(d)
    train=[s for s in d if s["season"]<=2024]; test=[s for s in d if s["season"]==2025]
    cur_tr=top_precision(train,CUR[mode])[0]; cur_te=top_precision(test,CUR[mode])
    best=(cur_tr,CUR[mode]); random.seed(7)
    for i in range(1500):
        w={k:random.random()**1.5 for k in KEYS}
        t=sum(w.values()); w={k:v/t for k,v in w.items()}
        p=top_precision(train,w)[0]
        if p>best[0]: best=(p,w)
    # local refine
    for i in range(800):
        w={k:max(0.005,v*(1+random.gauss(0,.25))) for k,v in best[1].items()}
        t=sum(w.values()); w={k:v/t for k,v in w.items()}
        p=top_precision(train,w)[0]
        if p>best[0]: best=(p,w)
    w=best[1]
    te=top_precision(test,w)
    # calibration by score bucket (all seasons, fitted weights)
    buckets={}
    for s in d:
        v=score(s,w)
        if v is None: continue
        b=min(9,int(v//10)); buckets.setdefault(b,[0,0]); buckets[b][0]+=s["hit"]; buckets[b][1]+=1
    # signal lift: hit rate when signal>=70 vs base
    lift={k:None for k in KEYS}
    for k in KEYS:
        hi=[s for s in d if (s["scores"].get(k) or -1)>=70]
        if hi: lift[k]=round(sum(x["hit"] for x in hi)/len(hi),3)
    out[mode]=dict(n=len(d),base=round(base,3),cur_train=round(cur_tr,3),cur_test=round(cur_te[0],3),fit_train=round(best[0],3),fit_test=round(te[0],3),test_n=te[1],
        weights={k:round(v,3) for k,v in w.items()},calib={b:(round(h/n,3),n) for b,(h,n) in sorted(buckets.items())},lift=lift)
print(json.dumps(out,indent=1))
json.dump(out,open('/tmp/breakout-fit.json','w'))
