"""Random-Week Bracket episode builder (spec-driven from sbk_data.json)."""
import json, sys, os, html
OUT = sys.argv[1]
SPEC_PATH = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "example.json")
SPEC_IN = json.load(open(SPEC_PATH))
D = SPEC_IN
P = D["players"]; LOG = D["log"]
# Position, season and episode come from the spec (Dec 18, 2026: never print a fixed position or year).
POS = str(D["position"]).upper()
SEASON = str(D.get("season", ""))
EPI = D.get("episode")
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "lib"))
from teams import COL  # every NFL team (was the sample teams only)
def last(n):
    w = n.split(" ")
    while len(w) > 1 and w[-1].rstrip(".") in ("Jr", "Sr", "II", "III", "IV", "V"):
        w.pop()
    return " ".join(w[-2:]) if len(w) > 2 and w[-2] == "St." else w[-1]


def ems(text):
    """How wide Inter Black sets it, in ems (a little generous)."""
    return sum(0.3 if c in "iIjl.'" else 0.44 if c in "frt- " else 0.98 if c in "mwMW" else 0.74 if c.isupper() else 0.63 for c in text)


def fit(text, room, size):
    return min(size, int(room / max(ems(text), 0.1)))
ORDER1 = [0, 7, 3, 4, 1, 6, 2, 5]          # bracket top-to-bottom
ROW = 72; Y0 = 670
y1 = {p: Y0 + i * ROW for i, p in enumerate(ORDER1)}
# match timing
DUR = [3.1] * 4 + [3.7] * 2 + [4.6]
T0 = 2.3; mt = []   # the rule line is 8 words: 1.7 s was too short to read it
t = T0
for d in DUR: mt.append(t); t += d
T_CHAMP = t + 0.2
TOTAL = T_CHAMP + 5.0
# column slots: round2 slots (4), round3 slots (2), champ
r2y = [(y1[0] + y1[7]) / 2, (y1[3] + y1[4]) / 2, (y1[1] + y1[6]) / 2, (y1[2] + y1[5]) / 2]
r3y = [(r2y[0] + r2y[1]) / 2, (r2y[2] + r2y[3]) / 2]
winners = [m[5] for m in LOG]
# The champion's line is built from the final itself (it used to be a fixed sentence about a bye week).
_fa, _fb, _fw, _fpa, _fpb, _fwin = LOG[-1]
FINAL_LINE = f"Won the final with Week {_fw}: {max(_fpa, _fpb):g} to {min(_fpa, _fpb):g}."
r2 = winners[:4]; r3 = winners[4:6]; champ = winners[6]

def ent(id_, x, y, w, pi, seed=True):
    p = P[pi]; c = COL[p["team"]]
    # A name gets the room its box has: beside the head when it stays readable there, else the head gives way to a team-color edge.
    name, base = last(p["name"]), 26 if seed else 22
    room = w - 20 - (26 if seed else 0) - 8
    head = fit(name, room - (54 if seed else 48), base) >= 20
    size = fit(name, room - (54 if seed else 48) if head else room, base)
    return (f'<div class="en" id="{id_}" style="left:{x}px; top:{y:.0f}px; width:{w}px{"" if head else f"; border-left:8px solid {c}"}">' + (f'<span class="sd">{pi + 1}</span>' if seed else '') +
            (f'<div class="eh" style="border-color:{c}"><img src="{p["img"]}" alt=""></div>' if head else '') +
            f'<span class="enm" style="font-size:{size}px">{html.escape(name)}</span></div>')
col1 = "".join(ent(f"a{p}", 120, y1[p], 250, p) for p in ORDER1)
col2 = "".join(f'<div class="slotx" style="left:396px; top:{y:.0f}px; width:190px"></div>' + ent(f"b{i}", 396, y, 190, r2[i], False).replace('class="en"', 'class="en sm"') for i, y in enumerate(r2y))
col3 = "".join(f'<div class="slotx" style="left:606px; top:{y:.0f}px; width:174px"></div>' + ent(f"c{i}", 606, y, 174, r3[i], False).replace('class="en"', 'class="en sm"') for i, y in enumerate(r3y))
lines = []
for i, y in enumerate(r2y):
    a, b = [ORDER1[2 * i], ORDER1[2 * i + 1]]
    lines.append(f'<path d="M370 {y1[a]+30} H383 V{y1[b]+30} H370 M383 {y+30} H396" />')
for i, y in enumerate(r3y):
    lines.append(f'<path d="M586 {r2y[2*i]+30} H596 V{r2y[2*i+1]+30} H586 M596 {y+30} H606" />')
svg = f'<svg id="lines" width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;left:0;top:0"><g fill="none" stroke="rgba(212,175,55,.45)" stroke-width="3">{"".join(lines)}</g></svg>'

duels = []
for k, (a, b, w, pa, pb, win) in enumerate(LOG):
    A, B = P[a], P[b]
    note = ""
    if pa == 0: note = f"{last(A['name'])} was on bye. DNP."
    elif pb == 0: note = f"{last(B['name'])} was on bye. DNP."
    elif win != min(a, b): note = "UPSET"
    rnd = "FINAL" if k == 6 else ("SEMIFINAL" if k >= 4 else "ROUND 1")
    duels.append(f'''<div class="duel clip" id="d{k}" data-start="{mt[k]:.3f}" data-duration="{DUR[k] - 0.05:.3f}">
<div class="dr">{rnd}</div>
<div class="dp l {'win' if win == a else 'lose'}" id="dl{k}"><div class="dh" style="border-color:{COL[A['team']]}"><img src="{A['img']}" alt=""></div><div class="dn" style="font-size:{fit(last(A['name']), 214, 26)}px">{html.escape(last(A['name']))}</div><div class="ds" id="sa{k}">0.0</div></div>
<div class="dw"><div class="dwl">RANDOM WEEK</div><div class="dwn" id="w{k}">WK 1</div></div>
<div class="dp r {'win' if win == b else 'lose'}" id="dr{k}"><div class="dh" style="border-color:{COL[B['team']]}"><img src="{B['img']}" alt=""></div><div class="dn" style="font-size:{fit(last(B['name']), 214, 26)}px">{html.escape(last(B['name']))}</div><div class="ds" id="sb{k}">0.0</div></div>
<div class="note {'bad' if note else ''}" id="nt{k}">{html.escape(note)}</div></div>''')

ch = P[champ]
scene = f'''<template>
<style>
#root {{ position:absolute; inset:0; background:#08080a; font-family:Inter, sans-serif; color:#fff; overflow:hidden; }}
#bg1 {{ position:absolute; left:-300px; top:-250px; width:1680px; height:1100px; background:radial-gradient(ellipse at center, rgba(212,175,55,.22), rgba(0,0,0,0) 60%); }}
#flash {{ position:absolute; inset:0; background:radial-gradient(circle at 42% 38%, rgba(255,214,102,.95), rgba(212,175,55,.4) 34%, rgba(212,175,55,0) 66%); opacity:0; }}
#hdr {{ position:absolute; left:120px; top:298px; width:660px; }}
#eye {{ display:flex; justify-content:space-between; gap:20px; white-space:nowrap; font-size:26px; font-weight:800; letter-spacing:.14em; color:#d4af37; }}
#title {{ font-family:"League Gothic", sans-serif; font-size:84px; line-height:.92; margin-top:4px; }}
#title b {{ color:#d4af37; font-weight:400; }}
.en {{ position:absolute; height:60px; border-radius:12px; background:#141418; border:2px solid rgba(255,255,255,.1); display:flex; align-items:center; padding:0 8px; }}
.slotx {{ position:absolute; height:60px; border-radius:12px; border:2px dashed rgba(255,255,255,.14); }}
.sd {{ width:26px; font-family:"League Gothic", sans-serif; font-size:32px; color:#d4af37; }}
.eh {{ width:44px; height:44px; border-radius:50%; overflow:hidden; border:2px solid; background:#1d1d22; flex:none; }}
.eh img {{ width:100%; height:100%; object-fit:cover; object-position:center 12%; }}
.enm {{ margin-left:10px; font-size:26px; font-weight:900; white-space:nowrap; }}
.en.out {{ opacity:.3; }}
.en.sm .enm {{ margin-left:8px; }}
.en.sm .eh {{ width:40px; height:40px; }}
.duel {{ position:absolute; left:120px; top:452px; width:660px; height:196px; border-radius:20px; background:#131317; border:3px solid rgba(212,175,55,.75); }}
.dr {{ position:absolute; left:0; right:0; top:8px; text-align:center; font-size:20px; font-weight:900; letter-spacing:.16em; color:#d4af37; }}
.dp {{ position:absolute; top:30px; width:220px; text-align:center; }}
.dp.l {{ left:10px; }} .dp.r {{ right:10px; }}
.dh {{ width:78px; height:78px; margin:0 auto; border-radius:50%; overflow:hidden; border:4px solid; background:#1d1d22; }}
.dh img {{ width:100%; height:100%; object-fit:cover; object-position:center 12%; }}
.dn {{ font-size:26px; font-weight:900; margin-top:2px; }}
.ds {{ font-family:"League Gothic", sans-serif; font-size:44px; line-height:1; color:#fff; font-variant-numeric:tabular-nums; }}
.dw {{ position:absolute; left:240px; top:52px; width:180px; text-align:center; }}
.dwl {{ font-size:18px; font-weight:900; letter-spacing:.12em; color:rgba(255,255,255,.55); }}
.dwn {{ font-family:"League Gothic", sans-serif; font-size:66px; color:#d4af37; line-height:1.05; }}
.note {{ position:absolute; left:240px; top:136px; width:180px; text-align:center; font-size:20px; font-weight:900; line-height:1.15; opacity:0; }}
.note.bad {{ color:#ff6b6b; }}
#champ {{ position:absolute; left:120px; top:452px; width:660px; height:196px; border-radius:20px; background:linear-gradient(90deg, rgba(212,175,55,.3), rgba(212,175,55,.08)); border:3px solid #d4af37; display:flex; align-items:center; padding:0 26px; }}
#chh {{ width:140px; height:140px; border-radius:50%; overflow:hidden; border:6px solid #d4af37; background:#1d1d22; flex:none; }}
#chh img {{ width:100%; height:100%; object-fit:cover; object-position:center 12%; }}
#cht {{ margin-left:24px; }}
#ch1 {{ font-size:24px; font-weight:900; letter-spacing:.14em; color:#d4af37; }}
#ch2 {{ font-family:"League Gothic", sans-serif; font-size:76px; line-height:1; }}
#ch3 {{ font-size:22px; font-weight:800; color:rgba(255,255,255,.75); }}
#ch4 {{ font-size:24px; font-weight:900; color:#fff; margin-top:8px; }}
#cta {{ position:absolute; left:120px; top:1186px; width:660px; height:58px; border-radius:14px; border:2px solid #d4af37; background:#131317; display:flex; align-items:center; justify-content:center; font-size:26px; font-weight:900; }}
</style>
<div id="root" data-composition-id="bk" data-width="1080" data-height="1920">
  <div id="bg1" data-layout-allow-overflow></div>
  <div id="hdr"><div id="eye"><span>{" · ".join(x for x in [f"{SEASON} {POS}s".strip()] + ([f"EPISODE {EPI}"] if EPI else []))}</span><span>BB SPORTS</span></div><div id="title">RANDOM WEEK <b>BRACKET</b></div></div>
  {svg}
  {col1}{col2}{col3}
  <div id="intro" class="clip" data-start="0" data-duration="{T0:.3f}" style="position:absolute; left:120px; top:452px; width:660px; height:196px; border-radius:20px; background:#131317; border:3px solid rgba(212,175,55,.75); display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
    <div style="font-family:'League Gothic', sans-serif; font-size:64px; line-height:1">WE SPIN A WEEK.</div><div style="font-size:28px; font-weight:800; color:rgba(255,255,255,.75); margin-top:6px">Higher score that week moves on. Byes = 0.</div></div>
  {"".join(duels)}
  <div id="champ" class="clip" data-start="{T_CHAMP:.3f}" data-duration="{TOTAL - T_CHAMP:.3f}"><div id="chh"><img src="{ch['img']}" alt=""></div><div id="cht"><div id="ch1">CHAMPION · #{champ + 1} SEED</div><div id="ch2" style="font-size:{min(76, int(420 / (len(ch['name']) * 0.43)))}px; white-space:nowrap">{html.escape(ch['name'].upper())}</div><div id="ch3">{FINAL_LINE}</div><div id="ch4">Your champ? Comment below.</div></div></div>
  <div id="flash"></div>
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
const MT = {json.dumps(mt)}, DUR = {json.dumps(DUR)}, LOG = {json.dumps(LOG)};
tl.fromTo("#title", {{ scale: 1.06, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.35, ease: "back.out(2)" }}, 0);
tl.fromTo(".en[id^=a]", {{ scale: 1 }}, {{ scale: 1.05, duration: 0.12, stagger: 0.05, yoyo: true, repeat: 1 }}, 0.1);
tl.set(".en[id^=b], .en[id^=c]", {{ opacity: 0 }}, 0);
const adv = {{ 0: "b0", 1: "b1", 2: "b2", 3: "b3", 4: "c0", 5: "c1" }};
const bracketId = (k, p) => k < 4 ? "a" + p : (k < 6 ? "b" + [0,1,2,3].find(i => LOG[i][5] === p) : "c" + [4,5].findIndex(i => LOG[i][5] === p));
MT.forEach((t0, k) => {{
  const [a, b, w, pa, pb, win] = LOG[k];
  tl.fromTo("#d" + k, {{ scale: 0.92, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "back.out(2)" }}, t0);
  const sp = {{ v: 0 }};
  tl.fromTo(sp, {{ v: 0 }}, {{ v: 1, duration: 0.9, ease: "power3.out", immediateRender: false, onUpdate: () => {{
    const n = Math.floor(sp.v * 31); document.getElementById("w" + k).textContent = "WK " + (sp.v >= 1 ? w : (n % 14) + 1);
  }} }}, t0 + 0.15);
  tl.fromTo("#w" + k, {{ scale: 1.4 }}, {{ scale: 1, duration: 0.25, ease: "back.out(3)", immediateRender: false }}, t0 + 1.05);
  const s = {{ a: 0, b: 0 }};
  tl.fromTo(s, {{ a: 0, b: 0 }}, {{ a: pa, b: pb, duration: 0.7, ease: "power2.out", immediateRender: false, onUpdate: () => {{
    document.getElementById("sa" + k).textContent = s.a.toFixed(1); document.getElementById("sb" + k).textContent = s.b.toFixed(1);
  }} }}, t0 + 1.2);
  const lose = win === a ? "#dr" + k : "#dl" + k, wn = win === a ? "#dl" + k : "#dr" + k;
  tl.to(lose, {{ opacity: 0.3, duration: 0.2 }}, t0 + 2.0);
  tl.fromTo(wn + " .dh", {{ scale: 1 }}, {{ scale: 1.15, duration: 0.15, yoyo: true, repeat: 1 }}, t0 + 2.0);
  tl.fromTo("#nt" + k, {{ opacity: 0, scale: 1.4 }}, {{ opacity: 1, scale: 1, duration: 0.2, ease: "power4.in" }}, t0 + 2.0);
  tl.to("#" + bracketId(k, win === a ? b : a), {{ opacity: 0.3, duration: 0.25 }}, t0 + 2.1);
  if (k < 6) tl.fromTo("#" + adv[k], {{ opacity: 0, x: -30 }}, {{ opacity: 1, x: 0, duration: 0.3, ease: "back.out(2)" }}, t0 + 2.2);
}});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.35, duration: 0.05 }}, {T_CHAMP:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.45 }}, {T_CHAMP + 0.05:.3f});
tl.fromTo("#champ", {{ scale: 1.25, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.3, ease: "power4.in" }}, {T_CHAMP:.3f});
tl.fromTo("#chh", {{ rotation: -8 }}, {{ rotation: 8, duration: 0.4, yoyo: true, repeat: 5, ease: "sine.inOut" }}, {T_CHAMP + 0.3:.3f});
tl.fromTo("#ch4", {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_CHAMP + 1.4:.3f});
window.__timelines["bk"] = tl;
</script>
</template>'''
os.makedirs(f"{OUT}/compositions", exist_ok=True)
open(f"{OUT}/compositions/bk.html", "w").write(scene)
open(f"{OUT}/index.html", "w").write(f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>* {{ margin:0; padding:0; box-sizing:border-box; }} html,body {{ width:1080px; height:1920px; overflow:hidden; background:#08080a; }} #main {{ position:relative; width:100%; height:100%; }}</style></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="{TOTAL:.3f}" data-width="1080" data-height="1920">
  <div id="bk" data-composition-id="bk" data-composition-src="compositions/bk.html" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
  <audio id="mix" src="assets/mix.wav" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="2" data-volume="1"></audio>
</div><script>window.__timelines = window.__timelines || {{}}; window.__timelines["main"] = gsap.timeline({{ paused: true }});</script></body></html>''')
json.dump({"total": TOTAL, "mt": mt, "log": LOG, "champ": T_CHAMP}, open(f"{OUT}/cues.json", "w"))
print("total", round(TOTAL, 2))
