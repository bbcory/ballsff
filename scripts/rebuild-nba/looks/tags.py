import json,colorsys,numpy as np
from PIL import Image
T='''kh zfN vf sf Tf Tg cf rh cfN r1 mfN rh m1L cf khW c1 a1W sf Dg m0W zf w1N zh sFW sf sX shW sh t0 sh df m1 T1 mfN cfN T1N sh pg sf cF
Dg s1 rf Tg kf sfN Df m0N r1 sh c1 k1W rfB ahB k0 th ahW shW wFL rh zgW sh bf zF cFW a1 vh bh kh s1 rh sF r1 shW rF s1W sfN sX aF vf
ah s1 cf afN sf sF s1 a1 sf sF sh sF m1N s1 z0N cf sf w0 sF dh rf sf c0L cf afW sF z0N c0R df ch vF w0NT d1 af wgW sh vf s0 sF m0Y
sfN r1W a0 ch cf mf sf agN cg sF bh sg dg ch v0B Tf mfN DfB ag s1 d1 zF Dh c0L sf af s1 rh vfW vf sF sf z0 zFW vhW cF sh rh sf vfW
Tf d1 cfN kFW s0L s1 T1 v1Y aF lfW k1B rhW m1L rf v0 ch vFW mFN t1 mh d1 c0 sh kF cf dg dh sh zfL Th k0 c0 sf sf sF s0 sX vh m1 m0L
cg vf w0N af s0 ah s1 cfN chW vhW sf vf zfN rh bhW s1 dh vfW w1N sf c1 sh k1 df c0N sh sFW d0 kg sF Df TFW ch c1 d1 sfN ch ch kf T1
cg s1 c1N TgW c1 sFW zg D1 vh Df cg ahN m0Y sFW r0 m1 sfN r1 ch Tf kg sf D1W w0 z1 vf sg T1 s0N dFW T1 k1 vh DhW c0Y c1 b1 sFW wfN cg
kf cf m0N ch Tf rf khW rf mfN w0L mfN sf sf rfB dg sh D0 sf r0 ch sf D1 r1 ch ah m0Y mf Dh zh ch s0 rh cg kh s0N ch vh ch Dh af
sFL s1 bXWR sfN m0 wF TF sh rf ch sgW aF bf s1 r1 cf sF sf m0L shN s1 k0 sFW c1 k1 ch sF r1 c1 m1 l0N tg shW cf d1W c1 sh v1 aF shW
sF mgR s1N sh kg zF r0 vF sh a0 zfR khW ch c1 vh bX rfW sh c1 c1 sfN cg s0 w0N sg rhW kh s0 vf kh D1W sf m0N s0 zh sF rg sfW s1W Tg
rF Tg s0WG cF m0N mfN m0 cg k1 vh rf mh ahN s1B ah m1N Tf s1 ahN tg T1 sf w0N afN cf rh cf vf cf pg sg c0N sF Dh sf vgW ahN sfW c1 m0Y
ch s0 kF tf T1 rhW sh s1 sh T1N ch afWN kgW c1 ch Tg sF T1 kh rhB zf s1L ch cg c1 m0N bhW sfW mfN sh df a1 sg sX ag rh sF sF cf aF
m0L v0 m1N sF a1 m0 sh s0W sfN s1B D1N cg lfNX c1 mgN sh sFN wF sh cg m1L w0L mhN zf c1N sf chP sF bf TF c0Y wfN vh s1N cg c1 r1 Dg aF sf
aF mFN vh rf c0N zF s1 DhW rh a1 dg shW c1N rF k0 sh sh m1 cg shW sh mfN T0 r1 mgN c0 s0 c0 c0L m0N Tg s0L ag vg dh ag s0 cg rg cg
sF Tg sh s1 D1 w0N c0 s1 c1 mgN cg w0YW rg aFW'''.split()
O=json.load(open('/tmp/hs/order.json')); assert len(T)==len(O),(len(T),len(O))
d={p['id']:p for p in json.load(open('/home/claude/ballsff/public/rebuild-data/nba.v1.json'))['players']}
N={n:i for i,n in O}
def S(names):
    out=set()
    for n in names.split(','):
        n=n.strip()
        if n not in N: print('??',n); continue
        out.add(N[n])
    return out
M=S("Giannis Antetokounmpo,Zion Williamson,LeBron James,Bam Adebayo,Jaylen Brown,Luguentz Dort,Julius Randle,Anthony Edwards,Jalen Duren,Isaiah Stewart,Russell Westbrook,Jimmy Butler III,Steven Adams,Jonathan Kuminga,Kawhi Leonard,Bobby Portis,Aaron Gordon,Andre Drummond,Jarace Walker,Mitchell Robinson,DeAndre Jordan,Marcus Smart,Donovan Mitchell,Oscar Tshiebwe,Guerschon Yabusele,Ausar Thompson,Amen Thompson,Desmond Bane,OG Anunoby")
SO=S("Nikola Jokic,Luka Doncic,Jusuf Nurkic,Derik Queen,James Harden,Nikola Vucevic,Kyle Anderson")
LO=S("Victor Wembanyama,Giannis Antetokounmpo,Kevin Durant,Rudy Gobert,Kawhi Leonard,Evan Mobley,Chet Holmgren,Brandon Ingram,Mikal Bridges,Shai Gilgeous-Alexander,Jaden McDaniels,Anthony Davis,Scottie Barnes,Pascal Siakam,Tacko Fall,Khaman Maluach,Mo Bamba,Nic Claxton,Jarrett Allen,Mark Williams,Alex Sarr")
LH=S("Jalen Brunson,James Harden,De'Aaron Fox,Julius Randle,Domantas Sabonis,Zion Williamson,D'Angelo Russell,Mike Conley,RJ Barrett,Isaiah Hartenstein,Luke Kennard,Ben Simmons,Dylan Harper,Marvin Bagley III")
INK=S("LaMelo Ball,Lonzo Ball,Kyle Kuzma,Dennis Schroder,Jordan Clarkson,Robert Williams III,Brandon Ingram,Steven Adams,Quenton Jackson,Tre Mann,Saddiq Bey,LeBron James,Kevin Durant,Jayson Tatum,Kyrie Irving,Damian Lillard,Ja Morant,Kelly Oubre Jr.,Aaron Gordon,Bradley Beal")
SL=S("LeBron James,Joel Embiid")
def skin(i):
    a=np.array(Image.open(f'/tmp/hs/{i}.png').convert('RGBA')).astype(float); h,w=a.shape[:2]
    b=a[int(h*.34):int(h*.66),int(w*.41):int(w*.59)].reshape(-1,4); b=b[b[:,3]>220][:,:3]
    L=b@[.299,.587,.114]; sat=(b.max(1)-b.min(1))/np.maximum(b.max(1),1); ok=(sat>.14); b=b[ok];L=L[ok]
    lo,hi=np.percentile(L,[54,86]); m=np.median(b[(L>=lo)&(L<=hi)],axis=0)/255
    hh,l,s=colorsys.rgb_to_hls(*m); s=min(s*.82,.44); hh=.062+(hh-.062)*.45; l=l*.93 if l>.6 else l*.96
    r=colorsys.hls_to_rgb(hh,min(max(l,.13),.74),s); return ''.join('%02x'%round(v*255) for v in r)
rows=[]
for (i,n),t in zip(O,T):
    x=''.join(c for c,q in(('m',M),('s',SO),('l',LO),('h',LH),('i',INK),('e',SL)) if i in q)
    rows.append(f'{i} {t} {skin(i)}'+(f' {x}' if x else ''))
open('/home/claude/ballsff/src/lib/rebuild/nba/play/looks-data.ts','w').write('''/**
 * What each NBA player looks like, read off his own headshot by eye (Dec 23, 2026): one line a player.
 *   ESPN id · hair, face hair, then any of: W/B headband (white, black), T/X thin band (white, black), G goggles,
 *   N/L/Y/R/P hair color (brown, light brown, blond, red, platinum; black when none) · skin color · notes
 *   notes: m strong build, s soft build, l long arms, h left-handed, i tattooed arms, e arm sleeve
 * The letters are spelled out in appearance.ts. To fix a player, change his line. Players without one (rookies, the
 * draft classes) are worked out from their photo, or made up.
 */
export const LOOKS = `
'''+'\n'.join(rows)+'\n`;\n')
import os; print(len(rows),os.path.getsize('/home/claude/ballsff/src/lib/rebuild/nba/play/looks-data.ts'))
P=list(d.values()); q=np.array([p['wt']/(215*(p['ht']/78.6)**2.3) for p in P if p.get('wt')]); print(np.percentile(q,[0,5,25,50,75,95,100]).round(3), sum(not p.get('wt') for p in P))
g=Image.new('RGB',(40*50,15*40))
for k,r in enumerate(rows): g.paste(Image.new('RGB',(50,40),'#'+r.split()[2]),((k%40)*50,(k//40)*40))
g.save('/tmp/shots/s.jpg')
# head radius table
z=np.load('/tmp/mhx/stage2.npz'); Q=z['Q'];W=z['W']; h=Q[(W.argmax(1)==3)&(Q[:,1]>.862)]; c=np.array([0,.938,.018]); v=h-c; r=np.linalg.norm(v,axis=1); u=v/r[:,None]
ear=(np.abs(h[:,0])>.0475)&(h[:,1]>.9)&(h[:,1]<.95)&(h[:,2]<.012)&(h[:,2]>-.035); print('ear',ear.sum(),'ext',h.min(0),h.max(0)); u=u[~ear];r=r[~ear]
A=32;E=16;tab=[]
for e in range(E):
    el=np.radians(90-e*(150/(E-1)))
    for a in range(A):
        az=a/A*2*np.pi; dd=np.array([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)]); w=np.exp((u@dd-1)*160); tab.append((w*r).sum()/w.sum())
tab=np.array(tab); print(tab.reshape(E,A)[:, [0,8,16]].round(3))
json.dump([int(round(x*10000)) for x in tab],open('/tmp/look/head.json','w'))
