"""Perfect Season episode builder (Post Agent, Dec 2026).

The run comes from the in-app Perfect Season game (src/lib/games/perfect.ts botRun + finishRun): each pick
is a real team-season card flipped over, then a player drafted from it, then the app's own season sim.
No slot reels or spin visuals anywhere (Games rule: no slot-machine look). No headshots."""
import html, json, os, sys
OUT = sys.argv[1]
SPEC = json.load(open(sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "example.json")))
E = html.escape
PICKS, GAMES = SPEC["picks"], SPEC["games"]
N = len(GAMES)
# Pacing (Cory, Dec 16 2026: the first version "goes way too fast"): every pick holds long enough to read the
# card and the name, and the season speeds up early and slows down late, with a beat on every loss.
T_DRAFT0, PICK = 0.6, 2.5
REVEAL = 0.95  # the player's name lands on the card this long after it flips; the roster row fills right after
pick_t = [T_DRAFT0 + k * PICK for k in range(len(PICKS))]
# No projected record: it matched the final record and gave the ending away (Cory: it "shows the stuff before it
# even happens"). A short "locked in" beat sits between the draft and the season instead.
T_PROJ = T_DRAFT0 + len(PICKS) * PICK + 0.1
T_SEASON = T_PROJ + 1.4
game_t, t = [], T_SEASON + 0.3
wins = 0
SUSPENSE = None
for k, g in enumerate(GAMES):
    if k == N - 1 and wins == N - 1:  # one game from perfect: hold the moment
        SUSPENSE = t; t += 2.0
    game_t.append(t)
    t += 0.6 if k < 8 else 0.85
    if not g["win"]: t += 0.55
    wins += 1 if g["win"] else 0
T_END = t + 0.6
TOTAL = T_END + 4.6
PERFECT = SPEC.get("perfect", False)

def nick(team):
    w = team.split()
    return " ".join(w[-2:]) if len(w) > 1 and w[-1].lower() == "team" else w[-1]

def pick_row(k, p):
    slot = {"RUSHER": "EDGE"}.get(p["slot"], p["slot"])
    return (f'<div class="pr" id="p{k}"><div class="ps">{E(slot)}</div><div class="pb" style="background:{E(p["color"])}"></div>'
            f'<div class="pn"><div class="q">?</div><div class="real"><div class="nm">{E(p["name"])}</div><div class="ln">{E(str(p["season"]))} {E(p["abbr"])} · {E(p["line"])}</div></div></div></div>')

def card(k, p):
    return (f'<div class="card clip" id="c{k}" data-start="{pick_t[k]:.3f}" data-duration="{PICK:.3f}" data-layout-allow-overflow>'
            f'<div class="cf" style="background:linear-gradient(135deg,{E(p["color"])},{E(p.get("color2") or "#111")})">'
            f'<div class="cy">{E(str(p["season"]))} · {E(p["pos"])}</div><div class="ct">{E(nick(p["team"]))}</div><div class="cr">{E(p["name"])}</div></div></div>')

cells = "".join(f'<div class="g" id="g{k}"><div class="go">{"vs" if g["home"] else "@"} {E(g["opp"])}</div><div class="gs">{g["us"]}-{g["them"]}</div></div>' for k, g in enumerate(GAMES))
end_big = f'{SPEC["record"]}' + (". PERFECT." if PERFECT else "")
end_small = SPEC.get("endLine", "")
scene = f'''<template>
<style>
#root {{ position:absolute; inset:0; background:#08080a; font-family:Inter, sans-serif; color:#fff; overflow:hidden; }}
#wrap {{ position:absolute; left:0; top:0; width:1080px; height:1920px; transform-origin:120px 230px; transform:translate(-24px,0) scale(1.2); }}
.pn {{ position:relative; flex:1; }}
.q {{ font-family:"League Gothic", sans-serif; font-size:40px; color:rgba(255,255,255,.35); }}
.real {{ position:absolute; left:0; top:50%; transform:translateY(-50%); opacity:0; }}
#bg1 {{ position:absolute; left:-300px; top:-250px; width:1680px; height:1100px; background:radial-gradient(ellipse at center, rgba(212,175,55,.22), rgba(0,0,0,0) 60%); }}
#bg2 {{ position:absolute; inset:0; background:repeating-linear-gradient(135deg, rgba(255,255,255,.025) 0 2px, transparent 2px 64px); }}
#hdr {{ position:absolute; left:120px; top:250px; width:660px; }}
#eye {{ display:flex; justify-content:space-between; gap:20px; white-space:nowrap; font-size:26px; font-weight:800; letter-spacing:.14em; color:#d4af37; }}
#title {{ font-family:"League Gothic", sans-serif; font-size:78px; line-height:.92; margin-top:6px; }}
#title b {{ color:#d4af37; font-weight:400; }}
#stage {{ position:absolute; left:120px; top:446px; width:660px; height:200px; perspective:1400px; }}
.card {{ position:absolute; inset:0; }}
.cf {{ position:absolute; inset:0; border-radius:26px; border:4px solid rgba(255,255,255,.85); display:flex; flex-direction:column; align-items:center; justify-content:center; box-shadow:0 30px 70px rgba(0,0,0,.6); backface-visibility:hidden; }}
.cy {{ font-size:28px; font-weight:900; letter-spacing:.2em; opacity:.85; }}
.ct {{ font-family:"League Gothic", sans-serif; font-size:92px; line-height:.95; text-transform:uppercase; text-shadow:0 6px 24px rgba(0,0,0,.5); }}
.cr {{ font-size:30px; font-weight:900; margin-top:4px; opacity:0; text-shadow:0 3px 12px rgba(0,0,0,.6); }}
#lbl {{ position:absolute; left:120px; top:672px; width:660px; display:flex; justify-content:space-between; font-size:26px; font-weight:800; letter-spacing:.1em; }}
#lbl .r {{ color:#d4af37; }}
#roster {{ position:absolute; left:120px; top:718px; width:660px; }}
.pr {{ position:relative; height:58px; margin-bottom:6px; display:flex; align-items:center; border-radius:14px; background:#141418; border:2px solid rgba(255,255,255,.08); opacity:.55; }}
.ps {{ width:92px; text-align:center; font-size:22px; font-weight:900; color:#d4af37; letter-spacing:.06em; }}
.pb {{ width:8px; height:40px; border-radius:4px; margin-right:16px; opacity:0; }}
.nm {{ font-family:"League Gothic", sans-serif; font-size:31px; line-height:1; white-space:nowrap; }}
.ln {{ font-size:17px; line-height:1.1; font-weight:700; color:rgba(255,255,255,.62); margin-top:1px; white-space:nowrap; }}
#proj {{ position:absolute; left:120px; top:446px; width:660px; height:200px; display:flex; flex-direction:column; align-items:center; justify-content:center; border-radius:26px; border:3px solid rgba(212,175,55,.7); background:#131317; }}
#proj .a {{ font-size:28px; font-weight:900; letter-spacing:.14em; color:#d4af37; }}
#proj .b {{ font-family:"League Gothic", sans-serif; font-size:96px; line-height:1; }}
#grid {{ position:absolute; left:120px; top:446px; width:660px; display:grid; grid-template-columns:repeat(6, 1fr); gap:8px; }}
.g {{ height:64px; border-radius:12px; background:#141418; border:2px solid rgba(255,255,255,.1); display:flex; flex-direction:column; align-items:center; justify-content:center; }}
.go {{ font-size:16px; font-weight:800; color:rgba(255,255,255,.7); }}
.gs {{ font-family:"League Gothic", sans-serif; font-size:28px; line-height:1.05; }}
#rec {{ position:absolute; left:120px; top:654px; height:60px; align-items:center !important; width:660px; display:flex; justify-content:space-between; align-items:baseline; }}
#rec .k {{ font-size:26px; font-weight:900; letter-spacing:.14em; color:#d4af37; }}
#rec .v {{ font-family:"League Gothic", sans-serif; font-size:56px; line-height:1; color:#d4af37; }}
#sus {{ position:absolute; left:120px; top:470px; width:660px; text-align:center; font-family:"League Gothic", sans-serif; font-size:92px; line-height:1; color:#d4af37; text-shadow:0 10px 40px rgba(0,0,0,.8); }}
#end {{ position:absolute; left:120px; top:446px; width:660px; height:200px; border-radius:26px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; background:{"#d4af37" if PERFECT else "#131317"}; color:{"#111" if PERFECT else "#fff"}; border:4px solid {"#fff" if PERFECT else "rgba(229,72,77,.8)"}; }}
#end .a {{ font-family:"League Gothic", sans-serif; font-size:{100 if PERFECT else 120}px; line-height:.95; }}
#end .b {{ font-size:22px; font-weight:800; margin-top:6px; padding:0 20px; }}
#cta {{ position:absolute; left:120px; top:690px; width:660px; text-align:center; padding:44px 30px; border-radius:18px; border:3px solid #d4af37; background:#131317; }}
#cta1 {{ text-wrap:balance; font-family:"League Gothic", sans-serif; font-size:84px; line-height:.95; }}
#cta2 {{ font-size:26px; font-weight:700; color:rgba(255,255,255,.7); margin-top:16px; }}
#flash {{ position:absolute; inset:0; background:radial-gradient(circle at 42% 38%, rgba(255,214,102,.95), rgba(212,175,55,.4) 34%, rgba(212,175,55,0) 66%); opacity:0; }}
</style>
<div id="root" data-composition-id="ps" data-width="1080" data-height="1920">
  <div id="bg1"></div><div id="bg2"></div><div id="wrap">
  <div id="hdr"><div id="eye"><span>PERFECT SEASON · EP {SPEC.get("ep", 1)}</span><span>BB SPORTS</span></div><div id="title">CAN A RANDOM ROSTER<br>GO <b>17-0?</b></div></div>
  <div id="stage">{"".join(card(k, p) for k, p in enumerate(PICKS))}</div>
  <div id="lbl" class="clip" data-start="0" data-duration="{T_SEASON:.3f}"><span id="lblw">REAL TEAM-SEASONS ONLY</span><span class="r" id="lbln">0/{len(PICKS)}</span></div>
  <div id="roster">{"".join(pick_row(k, p) for k, p in enumerate(PICKS))}</div>
  <div id="proj" class="clip" data-start="{T_PROJ:.3f}" data-duration="{T_SEASON - T_PROJ:.3f}"><div class="a">ROSTER LOCKED</div><div class="b">PLAY ALL 17</div></div>
  <div id="grid" class="clip" data-start="{T_SEASON:.3f}" data-duration="{T_END - T_SEASON + 0.25:.3f}">{cells}</div>
  <div id="rec" class="clip" data-start="{T_SEASON:.3f}" data-duration="{T_END + 1.35 - T_SEASON:.3f}"><span class="k">RECORD</span><span class="v" id="recv">0-0</span></div>
  {f'<div id="sus" class="clip" data-start="{SUSPENSE:.3f}" data-duration="1.8">ONE GAME<br>FROM PERFECT</div>' if SUSPENSE is not None else ""}
  <div id="end" class="clip" data-start="{T_END:.3f}" data-duration="{TOTAL - T_END:.3f}"><div class="a">{E(end_big)}</div><div class="b">{E(end_small)}</div></div>
  <div id="cta" class="clip" data-start="{T_END + 1.4:.3f}" data-duration="{TOTAL - T_END - 1.4:.3f}"><div id="cta1">Think you can draft better?</div><div id="cta2">Perfect Season is free in BB Sports Games.</div></div>
  </div><div id="flash"></div>
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
tl.fromTo("#title", {{ scale: 1.08, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.35, ease: "back.out(2)" }}, 0);
const PT = {json.dumps(pick_t)}, GT = {json.dumps(game_t)}, WINS = {json.dumps([1 if g["win"] else 0 for g in GAMES])}, NP = {len(PICKS)};
for (let k = 0; k < NP; k++) {{
  // Team-season card flips over, then the drafted player lights up in his roster row.
  tl.fromTo("#c" + k + " .cf", {{ rotationY: -90, scale: 0.92 }}, {{ rotationY: 0, scale: 1, duration: 0.42, ease: "back.out(1.6)" }}, PT[k]);
  tl.to("#c" + k + " .cf", {{ y: 40, scale: 0.6, opacity: 0, duration: 0.3, ease: "power2.in" }}, PT[k] + {PICK - 0.35:.3f});
  tl.fromTo("#c" + k + " .cr", {{ opacity: 0, y: 14 }}, {{ opacity: 1, y: 0, duration: 0.3, ease: "back.out(2)" }}, PT[k] + {REVEAL});
  const RW = PT[k] + {REVEAL + 0.35};
  tl.fromTo("#p" + k, {{ opacity: 0.55 }}, {{ opacity: 1, duration: 0.3 }}, RW);
  tl.to("#p" + k + " .q", {{ opacity: 0, duration: 0.15 }}, RW);
  tl.fromTo("#p" + k + " .pb", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.2 }}, RW);
  tl.fromTo("#p" + k + " .real", {{ opacity: 0, x: 24 }}, {{ opacity: 1, x: 0, duration: 0.3, ease: "power3.out" }}, RW);
  tl.fromTo("#p" + k, {{ boxShadow: "0 0 0 0 rgba(212,175,55,0)" }}, {{ boxShadow: "0 0 0 3px rgba(212,175,55,.9)", duration: 0.2, yoyo: true, repeat: 1 }}, RW);
  tl.call(() => {{ document.getElementById("lbln").textContent = (k + 1) + "/" + NP; }}, [], RW);
}}
tl.fromTo("#proj", {{ opacity: 0, scale: 0.9 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_PROJ:.3f});
let w = 0, l = 0;
const recs = WINS.map((x) => {{ x ? w++ : l++; return w + "-" + l; }});
for (let k = 0; k < GT.length; k++) {{
  const win = WINS[k];
  tl.fromTo("#g" + k, {{ scale: 0.6, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "back.out(2)" }}, GT[k]);
  tl.to("#g" + k, {{ backgroundColor: win ? "rgba(46,160,67,.35)" : "rgba(229,72,77,.45)", borderColor: win ? "#2ea043" : "#e5484d", duration: 0.15 }}, GT[k] + 0.12);
  tl.call(() => {{ document.getElementById("recv").textContent = recs[k]; }}, [], GT[k] + 0.12);
  if (!win) tl.fromTo("#grid", {{ x: 0 }}, {{ x: 12, duration: 0.05, yoyo: true, repeat: 5, ease: "none", immediateRender: false }}, GT[k] + 0.12);
}}
{f'tl.fromTo("#sus", {{ scale: 1.4, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2)" }}, {SUSPENSE:.3f});' if SUSPENSE is not None else ""}
tl.fromTo("#end", {{ scale: 1.35, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "power3.out" }}, {T_END:.3f});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: {0.35 if PERFECT else 0.12}, duration: 0.05 }}, {T_END + 0.28:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.5 }}, {T_END + 0.33:.3f});
// The roster leaves before the ending: the invite used to land on top of the names.
tl.to("#roster", {{ opacity: 0, y: 30, duration: 0.25 }}, {T_END + 1.1:.3f});
tl.set("#roster", {{ visibility: "hidden" }}, {T_END + 1.36:.3f});
tl.fromTo("#cta", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.35, ease: "back.out(2)" }}, {T_END + 1.4:.3f});
window.__timelines["ps"] = tl;
</script>
</template>'''
os.makedirs(f"{OUT}/compositions", exist_ok=True)
open(f"{OUT}/compositions/ps.html", "w").write(scene)
open(f"{OUT}/index.html", "w").write(f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>* {{ margin:0; padding:0; box-sizing:border-box; }} html,body {{ width:1080px; height:1920px; overflow:hidden; background:#08080a; }} #main {{ position:relative; width:100%; height:100%; }}</style></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="{TOTAL:.3f}" data-width="1080" data-height="1920">
  <div id="ps" data-composition-id="ps" data-composition-src="compositions/ps.html" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
  <audio id="mix" src="assets/mix.wav" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="2" data-volume="1"></audio>
</div><script>window.__timelines = window.__timelines || {{}}; window.__timelines["main"] = gsap.timeline({{ paused: true }});</script></body></html>''')
json.dump({"total": TOTAL, "picks": pick_t, "proj": T_PROJ, "season": T_SEASON, "games": game_t, "wins": [1 if g["win"] else 0 for g in GAMES], "suspense": SUSPENSE, "end": T_END, "perfect": PERFECT}, open(f"{OUT}/cues.json", "w"))
print("total", round(TOTAL, 2))
