"""Blind Rank episode builder (spec-driven)."""
import json, sys, html, os
OUT = sys.argv[1]
SPEC_PATH = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "example.json")
SPEC_IN = json.load(open(SPEC_PATH))
D = SPEC_IN["players"]
# Position, season and episode come from the spec (Dec 18, 2026: a TE episode went out labelled "WRs").
POS = str(SPEC_IN["position"]).upper()
SEASON = str(SPEC_IN.get("season", ""))
EPI = SPEC_IN.get("episode")
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "lib"))
from teams import COL  # every NFL team (was the sample teams only)
# reveal order and where the "manager" places each one
ORDER = SPEC_IN["order"]
truth = sorted(D, key=lambda n: -D[n]["ppg"])
TRUE = {n: i + 1 for i, n in enumerate(truth)}

T0, PER = 2.1, 4.3   # the hook line is 7 words: 1.6 s was too short to read it
rev = [T0 + k * PER for k in range(5)]
T_TRUTH = rev[-1] + PER + 0.6
truth_t = [T_TRUTH + 0.9 + k * 0.85 for k in range(5)]  # per slot, slot 1..5
T_SCORE = truth_t[-1] + 1.0
TOTAL = T_SCORE + 4.6

def card(k, n):
    p = D[n]; c = COL[p["team"]]
    return (f'<div class="rc clip" id="rc{k}" data-start="{rev[k]:.3f}" data-duration="{PER - 0.05:.3f}" data-layout-allow-occlusion>'
            f'<div class="rch" style="border-color:{c}"><img src="{p["img"]}" alt=""></div>'
            f'<div class="rcn">{html.escape(n)}</div><div class="rct">{p["team"]} · {POS}</div>'
            f'<div class="say" id="say{k}">{html.escape(ORDER[k][2])}</div></div>')
def placed(k, n, slot):
    p = D[n]; c = COL[p["team"]]
    tr = TRUE[n]; ok = tr == slot
    return (f'<div class="pl" id="pl{k}" style="top:{830 + (slot - 1) * 82}px">'
            f'<div class="plh" style="border-color:{c}"><img src="{p["img"]}" alt=""></div>'
            f'<div class="pln">{html.escape(n)}</div>'
            f'<div class="tru {"ok" if ok else "bad"}" id="tr{slot}"><span class="ppg">{p["ppg"]} PPG</span><span class="mk">{"&#10003;" if ok else "REAL #" + str(tr)}</span></div></div>')

slots = "".join(f'<div class="slot" id="sl{i}"><div class="sn">{i}</div><div class="se" data-layout-allow-occlusion>—</div></div>' for i in range(1, 6))
cards = "".join(card(k, o[0]) for k, o in enumerate(ORDER))
pls = "".join(placed(k, o[0], o[1]) for k, o in enumerate(ORDER))
score = sum(1 for n, s, _ in ORDER if TRUE[n] == s)
# Both lines are built from this episode (they used to be fixed text from the sample: "JSN, THE #1 WR, STUCK AT #3").
THROUGH = SPEC_IN.get("through")
T3 = " ".join(x for x in [SEASON, "PPR", f"through Week {THROUGH}" if THROUGH else ""] if x)
_top = truth[0]; _put = next(s for n, s, _ in ORDER if n == _top)
_short = lambda n: n.replace(" III", "").replace(" II", "").replace(" Jr.", "").split(" ")[-1].upper()
S2 = (f"{_short(_top)}, THE REAL #1 {POS}, NAILED AT #1" if _put == 1 else f"{_short(_top)}, THE REAL #1 {POS}, STUCK AT #{_put}")

scene = f'''<template>
<style>
#root {{ position:absolute; inset:0; background:#08080a; font-family:Inter, sans-serif; color:#fff; overflow:hidden; }}
#bg1 {{ position:absolute; left:-300px; top:-250px; width:1680px; height:1100px; background:radial-gradient(ellipse at center, rgba(212,175,55,.22), rgba(0,0,0,0) 60%); }}
#bg2 {{ position:absolute; inset:0; background:repeating-linear-gradient(0deg, rgba(255,255,255,.025) 0 2px, transparent 2px 70px); }}
#flash {{ position:absolute; inset:0; background:radial-gradient(circle at 42% 38%, rgba(255,214,102,.95), rgba(212,175,55,.4) 34%, rgba(212,175,55,0) 66%); opacity:0; }} #redflash {{ position:absolute; inset:0; background:#e5484d; opacity:0; }}
#hdr {{ position:absolute; left:120px; top:298px; width:660px; }}
#eye {{ display:flex; justify-content:space-between; gap:20px; white-space:nowrap; font-size:26px; font-weight:800; letter-spacing:.14em; color:#d4af37; }}
#title {{ font-family:"League Gothic", sans-serif; font-size:96px; line-height:.92; margin-top:4px; }}
#title b {{ color:#d4af37; font-weight:400; }}
#rules {{ margin-top:6px; font-size:26px; font-weight:800; color:rgba(255,255,255,.75); }}
#stage {{ position:absolute; left:120px; top:500px; width:660px; height:310px; }}
.rc {{ position:absolute; left:120px; top:500px; width:660px; height:310px; border-radius:24px; background:#131317; border:3px solid rgba(212,175,55,.7); box-shadow:0 0 60px rgba(212,175,55,.16); display:flex; flex-direction:column; align-items:center; justify-content:flex-start; padding-top:16px; }}
.rch {{ width:140px; height:140px; border-radius:50%; border:6px solid; overflow:hidden; background:#1d1d22; }}
.rch img {{ width:100%; height:100%; object-fit:cover; object-position:center 12%; }}
.rcn {{ margin-top:6px; font-family:"League Gothic", sans-serif; font-size:58px; line-height:1; }}
.rct {{ font-size:24px; font-weight:800; color:rgba(255,255,255,.6); }}
.say {{ position:absolute; left:20px; right:20px; bottom:14px; text-align:center; font-size:30px; font-weight:900; color:#d4af37; opacity:0; }}
#say4 {{ color:#ff6b6b; font-size:38px; bottom:10px; }}
.slot {{ position:absolute; left:120px; width:660px; height:74px; border-radius:14px; background:#141418; border:2px solid rgba(255,255,255,.09); display:flex; align-items:center; }}
{''.join(f'#sl{i} {{ top:{830 + (i - 1) * 82}px; }} ' for i in range(1, 6))}
.sn {{ width:76px; text-align:center; font-family:"League Gothic", sans-serif; font-size:56px; color:#d4af37; }}
.se {{ font-size:30px; color:rgba(255,255,255,.2); font-weight:900; }}
.slot.hot {{ border-color:#d4af37; background:#1e1a0e; }}
.pl {{ position:absolute; left:196px; width:584px; height:74px; display:flex; align-items:center; opacity:0; }}
.plh {{ width:58px; height:58px; border-radius:50%; overflow:hidden; border:3px solid; background:#1d1d22; flex:none; }}
.plh img {{ width:100%; height:100%; object-fit:cover; object-position:center 12%; }}
.pln {{ margin-left:14px; font-size:32px; font-weight:900; flex:1; white-space:nowrap; }}
.tru {{ display:flex; flex-direction:column; align-items:flex-end; margin-right:14px; opacity:0; }}
.ppg {{ font-size:22px; font-weight:800; color:rgba(255,255,255,.7); }}
.mk {{ font-size:26px; font-weight:900; }}
.tru.ok .mk {{ color:#7ee787; }} .tru.bad .mk {{ color:#ff6b6b; }}
#hook {{ position:absolute; left:120px; top:500px; width:660px; height:310px; border-radius:24px; background:#131317; border:3px solid rgba(212,175,55,.7); display:flex; flex-direction:column; align-items:center; justify-content:center; }}
#hq {{ display:flex; gap:14px; }}
.q {{ width:110px; height:110px; border-radius:50%; background:#202026; border:4px solid #d4af37; display:flex; align-items:center; justify-content:center; font-family:"League Gothic", sans-serif; font-size:72px; color:#d4af37; }}
#hl {{ margin-top:26px; font-family:"League Gothic", sans-serif; font-size:52px; }}
#truth {{ position:absolute; left:120px; top:500px; width:660px; height:310px; border-radius:24px; background:#131317; border:3px solid #d4af37; text-align:center; display:flex; flex-direction:column; justify-content:center; }}
#t1 {{ font-size:28px; font-weight:800; color:#d4af37; letter-spacing:.12em; }}
#t2 {{ font-family:"League Gothic", sans-serif; font-size:110px; line-height:1; }}
#t3 {{ font-size:24px; font-weight:700; color:rgba(255,255,255,.65); }}
#scorebox {{ position:absolute; left:120px; top:500px; width:660px; height:310px; border-radius:24px; background:#131317; border:3px solid #e5484d; text-align:center; display:flex; flex-direction:column; justify-content:center; }}
#s1 {{ font-family:"League Gothic", sans-serif; font-size:170px; line-height:.95; }}
#s2 {{ font-size:34px; font-weight:900; color:#ff6b6b; }}
#s3 {{ font-size:26px; font-weight:800; color:#d4af37; margin-top:8px; }}
</style>
<div id="root" data-composition-id="br" data-width="1080" data-height="1920">
  <div id="bg1" data-layout-allow-overflow></div><div id="bg2"></div>
  <div id="hdr"><div id="eye"><span>{" · ".join(x for x in [f"{SEASON} {POS}s".strip()] + ([f"EP {EPI}"] if EPI else []))}</span><span>BB SPORTS</span></div>
    <div id="title">BLIND RANK <b>5 {POS}s</b></div>
    <div id="rules">Place each before seeing the next. No moving.</div></div>
  <div id="hook" class="clip" data-start="0" data-duration="{T0:.3f}"><div id="hq">{"".join('<div class="q">?</div>' for _ in range(5))}</div><div id="hl">5 {POS}s. ONE SHOT. NO TAKE-BACKS.</div></div>
  {slots}
  {cards}
  {pls}
  <div id="truth" class="clip" data-start="{T_TRUTH:.3f}" data-duration="{T_SCORE - T_TRUTH:.3f}"><div id="t1">THE REAL ORDER</div><div id="t2">BY POINTS PER GAME</div><div id="t3">{T3}</div></div>
  <div id="scorebox" class="clip" data-start="{T_SCORE:.3f}" data-duration="{TOTAL - T_SCORE:.3f}"><div id="s1">{score}/5</div><div id="s2">{S2}</div><div id="s3">How would you rank them? Comment 1-5.</div></div>
  <div id="redflash"></div><div id="flash"></div>
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
const REV = {json.dumps(rev)}, PER = {PER}, SLOT = {json.dumps([o[1] for o in ORDER])};
tl.fromTo("#title", {{ scale: 1.08 }}, {{ scale: 1, duration: 0.35, ease: "back.out(2)", transformOrigin: "0% 50%" }}, 0);
tl.fromTo("#hook .q", {{ scale: 1 }}, {{ scale: 1.12, duration: 0.18, stagger: 0.1, yoyo: true, repeat: 1, ease: "power2.out" }}, 0.1);

tl.fromTo(".slot", {{ x: -30 }}, {{ x: 0, duration: 0.3, stagger: 0.08, ease: "power3.out" }}, 0.25);
REV.forEach((t0, k) => {{
  tl.fromTo("#rc" + k, {{ y: -60, scale: 0.85, opacity: 0 }}, {{ y: 0, scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2)" }}, t0);
  // hover highlight hops across open slots while "thinking"
  const open = [1,2,3,4,5].filter(s => !SLOT.slice(0, k).includes(s));
  open.concat([SLOT[k]]).forEach((s, j) => {{
    tl.fromTo("#sl" + s, {{ borderColor: "rgba(255,255,255,.09)" }}, {{ borderColor: "#d4af37", duration: 0.08, immediateRender: false }}, t0 + 0.7 + j * 0.28);
    if (j < open.length) tl.to("#sl" + s, {{ borderColor: "rgba(255,255,255,.09)", duration: 0.08 }}, t0 + 0.7 + j * 0.28 + 0.24);
  }});
  const lock = t0 + 0.75 + (open.length + 1) * 0.28 + 0.15;
  tl.fromTo("#say" + k, {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.25 }}, t0 + 0.5);
  tl.fromTo("#pl" + k, {{ opacity: 0, x: 120, scale: 1.15 }}, {{ opacity: 1, x: 0, scale: 1, duration: 0.25, ease: "power4.in" }}, lock);
  tl.to("#sl" + SLOT[k], {{ borderColor: "rgba(212,175,55,.45)", duration: 0.2 }}, lock + 0.25);
  tl.to("#rc" + k, {{ scale: 0.6, y: 300, opacity: 0, duration: 0.3, ease: "power2.in" }}, lock - 0.05);
}});
// JSN gut punch
tl.fromTo("#say4", {{ scale: 2 }}, {{ scale: 1, duration: 0.25, ease: "power4.in" }}, REV[4] + 0.5);
tl.fromTo("#redflash", {{ opacity: 0 }}, {{ opacity: 0.25, duration: 0.05 }}, REV[4] + 0.75);
tl.to("#redflash", {{ opacity: 0, duration: 0.4 }}, REV[4] + 0.8);
tl.fromTo("#rc4", {{ x: 0 }}, {{ x: 12, duration: 0.05, yoyo: true, repeat: 7, ease: "none", immediateRender: false }}, REV[4] + 0.75);
// truth
const TT = {json.dumps(truth_t)};
tl.fromTo("#truth", {{ opacity: 0, scale: 1.2 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "power4.in" }}, {T_TRUTH:.3f});
TT.forEach((t0, i) => {{
  tl.fromTo("#tr" + (i + 1), {{ opacity: 0, x: 30 }}, {{ opacity: 1, x: 0, duration: 0.25, ease: "back.out(2)" }}, t0);
  tl.fromTo("#sl" + (i + 1), {{ scale: 1 }}, {{ scale: 1.03, duration: 0.12, yoyo: true, repeat: 1 }}, t0);
}});
tl.fromTo("#scorebox", {{ opacity: 0, scale: 1.3 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "power4.in" }}, {T_SCORE:.3f});
tl.fromTo("#s3", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3 }}, {T_SCORE + 1.2:.3f});
window.__timelines["br"] = tl;
</script>
</template>'''
os.makedirs(f"{OUT}/compositions", exist_ok=True)
open(f"{OUT}/compositions/br.html", "w").write(scene)
open(f"{OUT}/index.html", "w").write(f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>* {{ margin:0; padding:0; box-sizing:border-box; }} html,body {{ width:1080px; height:1920px; overflow:hidden; background:#08080a; }} #main {{ position:relative; width:100%; height:100%; }}</style></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="{TOTAL:.3f}" data-width="1080" data-height="1920">
  <div id="br" data-composition-id="br" data-composition-src="compositions/br.html" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
  <audio id="mix" src="assets/mix.wav" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="2" data-volume="1"></audio>
</div><script>window.__timelines = window.__timelines || {{}}; window.__timelines["main"] = gsap.timeline({{ paused: true }});</script></body></html>''')
hops = []; locks = []
for k, o in enumerate(ORDER):
    openn = [s for s in range(1, 6) if s not in [x[1] for x in ORDER[:k]]]
    for j in range(len(openn) + 1): hops.append(rev[k] + 0.7 + j * 0.28)
    locks.append(rev[k] + 0.75 + (len(openn) + 1) * 0.28 + 0.15)
json.dump({"total": TOTAL, "rev": rev, "hops": hops, "locks": locks, "gut": rev[4] + 0.75, "truth": T_TRUTH, "truth_t": truth_t,
           "ok": [TRUE[o[0]] == o[1] for o in sorted(ORDER, key=lambda x: x[1])], "score": T_SCORE}, open(f"{OUT}/cues.json", "w"), indent=1)
print("total", round(TOTAL, 2), "score", score)
