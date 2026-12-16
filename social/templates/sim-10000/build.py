"""We Simmed It 10,000 Times: one big game played out 10,000 times. Final scores fill a scatter (one dot
per sample, colored by winner), the run counter climbs, then win %, the most typical final, and what the
fantasy players did across all the runs."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, load, write, header, art, fmt, need
from teams import COL

OUT, S = load(__file__)
A, H = S["away"], S["home"]
dots = S["dots"]
need(50 <= len(dots) <= 600, "dots: 50 to 600 sampled final scores [away, home]")
need(2 <= len(S["players"]) <= 6, "players: 2 to 6")
CA, CHm = COL[A["team"]], COL[H["team"]]
if CA.lower() == CHm.lower():
    CA = "#e8e8e8"
MAXP = max(45, max(max(a, h) for a, h in dots) + 3)
PX, PY, PS = L + 70, 560, 560          # plot box (x, top, size)

T_HOOK = 2.2
FILL = 6.0
GROUPS = 12
T_PCT = T_HOOK + FILL + 0.4
T_TYP = T_PCT + 3.2
T_PL = T_TYP + 3.4
PL_STEP = 1.1
T_CTA = T_PL + PL_STEP * len(S["players"]) + 2.4
TOTAL = T_CTA + 4.2


def xy(a, h):
    return PX + PS * a / MAXP, PY + PS - PS * h / MAXP


groups = [[] for _ in range(GROUPS)]
for i, (a, h) in enumerate(dots):
    x, y = xy(a, h)
    c = CHm if h > a else CA
    groups[i % GROUPS].append(f'<circle cx="{x - PX:.1f}" cy="{y - PY:.1f}" r="5" fill="{c}" fill-opacity=".8"/>')
ticks = "".join(f'<text x="{PS * v / MAXP:.0f}" y="{PS + 30}" class="tk" text-anchor="middle">{v}</text>'
                f'<text x="-12" y="{PS - PS * v / MAXP + 8:.0f}" class="tk" text-anchor="end">{v}</text>' for v in range(0, int(MAXP) + 1, 10))
svg = (f'<svg id="plot" width="{PS + 60}" height="{PS + 40}" viewBox="-60 0 {PS + 60} {PS + 40}" style="position:absolute; left:{PX - 60}px; top:{PY}px; overflow:visible">'
       f'<rect x="0" y="0" width="{PS}" height="{PS}" fill="#0f0f13" stroke="rgba(255,255,255,.12)"/>'
       f'<line x1="0" y1="{PS}" x2="{PS}" y2="0" stroke="rgba(255,255,255,.35)" stroke-dasharray="6 8"/>{ticks}'
       + "".join(f'<g id="g{i}">{"".join(g)}</g>' for i, g in enumerate(groups)) + "</svg>")

pl_rows = "".join(
    f'<div class="pr" id="pr{i}"><img src="{art(p)}" alt=""><div class="pn"><div class="pnm">{E(p["name"])}</div>'
    f'<div class="pm">{E(p["pos"])} · {E(p["team"])} · typical {fmt(p["median"])}</div></div>'
    f'<div class="pp"><div class="ppn lg">{fmt(p["p20"])}%</div><div class="ppl">{E(S.get("p_label", "HIT 20+"))}</div></div></div>'
    for i, p in enumerate(S["players"]))

typ = S["typical"]
win = S["winPct"]
body = f"""
  {header(S.get("eyebrow", ""), f'{E(A["name"].upper())} <b>@</b> {E(H["name"].upper())}')}
  <div id="sub">{E(S.get("sub", "We played it 10,000 times."))}</div>
  <div id="chart" class="clip" data-start="0" data-duration="{T_PL:.3f}">
  <div id="lbl_h">{E(H["name"])} points</div><div id="lbl_a">{E(A["name"])} points</div>
  {svg}
  <div id="runs">RUNS <span id="rn" class="lg">0</span></div>
  <div id="res" data-layout-allow-occlusion data-layout-allow-overlap>
  <div id="pct">
    <div class="pc"><div class="pv lg" style="color:{CA}" id="pa">0%</div><div class="pt">{E(A["name"])}</div></div>
    <div class="pc"><div class="pv lg" style="color:{CHm}" id="ph">0%</div><div class="pt">{E(H["name"])}</div></div>
  </div>
  <div id="typ">
    <div id="t1">THE MOST TYPICAL GAME</div>
    <div id="t2" class="lg"><span style="color:{CA}">{E(A["team"])} {typ["away"]}</span> - <span style="color:{CHm}">{typ["home"]} {E(H["team"])}</span></div>
  </div>
  </div>
  </div>
  <div id="pl" class="clip" data-start="{T_PL:.3f}" data-duration="{TOTAL - T_PL:.3f}" data-layout-allow-occlusion>
    <div id="plh">{E(S.get("players_title", "YOUR FANTASY GUYS, ALL 10,000 RUNS"))}</div>{pl_rows}
  </div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="c1">{E(S["cta"])}</div><div id="c2">{E(S.get("footnote", "Simulated from this season's real plays. Not a guarantee."))}</div></div>
"""
css = f"""
#sub {{ position:absolute; left:{L}px; top:432px; width:{W}px; font-size:34px; font-weight:900; color:{GOLD}; }}
#lbl_h {{ position:absolute; left:{L}px; top:504px; font-size:28px; font-weight:800; color:rgba(255,255,255,.6); }}
#lbl_a {{ position:absolute; left:{PX}px; top:{PY + PS + 36}px; width:{PS}px; text-align:center; font-size:28px; font-weight:800; color:rgba(255,255,255,.6); }}
.tk {{ fill:rgba(255,255,255,.72); font:700 28px Inter, sans-serif; }}
#chart, #res {{ position:absolute; inset:0; }}
#typ, #pct {{ opacity:0; }}
#runs {{ position:absolute; left:{L}px; top:488px; width:{W}px; text-align:right; font-size:28px; font-weight:900; color:rgba(255,255,255,.7); letter-spacing:.1em; }}
#runs span {{ font-size:52px; color:#fff; margin-left:12px; vertical-align:-10px; letter-spacing:0; }}
#pct {{ position:absolute; left:{L}px; top:{PY + 40}px; width:{W}px; height:300px; border-radius:24px; background:rgba(10,10,13,.94); border:2px solid rgba(255,255,255,.12); display:flex; justify-content:space-around; align-items:center; }}
.pc {{ text-align:center; }}
.pv {{ font-size:150px; line-height:1; }}
.pt {{ font-size:32px; font-weight:900; margin-top:4px; }}
#typ {{ position:absolute; left:{L}px; top:{PY + 360}px; width:{W}px; height:170px; border-radius:20px; background:rgba(10,10,13,.94); border:2px solid {GOLD}; text-align:center; padding-top:18px; }}
#t1 {{ font-size:28px; font-weight:900; letter-spacing:.12em; color:{GOLD}; }}
#t2 {{ font-size:96px; line-height:1.05; }}
#pl {{ position:absolute; left:{L}px; top:500px; width:{W}px; height:720px; }}
#plh {{ font-size:28px; font-weight:900; letter-spacing:.08em; color:{GOLD}; margin-bottom:12px; }}
.pr {{ display:flex; align-items:center; height:96px; margin-bottom:10px; border-radius:16px; background:#131317; border:2px solid rgba(255,255,255,.08); padding:0 18px; }}
.pr img {{ width:70px; height:70px; object-fit:contain; flex:none; }}
.pn {{ flex:1; margin-left:14px; }}
.pnm {{ font-size:32px; font-weight:900; line-height:1.05; }}
.pm {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.6); }}
.pp {{ text-align:right; }}
.ppn {{ font-size:60px; line-height:1; color:{GOLD}; }}
.ppl {{ font-size:28px; font-weight:900; color:rgba(255,255,255,.6); }}
#cta {{ position:absolute; left:{L}px; top:1124px; width:{W}px; height:110px; border-radius:18px; border:2px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; justify-content:center; text-align:center; }}
#c1 {{ font-size:34px; font-weight:900; }}
#c2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.6); margin-top:4px; }}
"""
script = f"""
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
tl.fromTo("#sub", {{ opacity: 0, x: -30 }}, {{ opacity: 1, x: 0, duration: 0.3 }}, 0.6);
for (let i = 0; i < {GROUPS}; i++) tl.fromTo("#g" + i, {{ opacity: 0 }}, {{ opacity: 1, duration: 0.25 }}, {T_HOOK} + i * {FILL / GROUPS:.3f});
const rn = {{ v: 0 }};
tl.fromTo(rn, {{ v: 0 }}, {{ v: {int(S.get("runs", 10000))}, duration: {FILL}, ease: "power1.in", immediateRender: false, onUpdate: () => document.getElementById("rn").textContent = Math.round(rn.v).toLocaleString("en-US") }}, {T_HOOK});
tl.fromTo("#pct", {{ opacity: 0, scale: 0.9 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_PCT:.3f});
const pa = {{ v: 0 }}, ph = {{ v: 0 }};
tl.fromTo(pa, {{ v: 0 }}, {{ v: {win["away"]}, duration: 1.2, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("pa").textContent = Math.round(pa.v) + "%" }}, {T_PCT + 0.2:.3f});
tl.fromTo(ph, {{ v: 0 }}, {{ v: {win["home"]}, duration: 1.2, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("ph").textContent = Math.round(ph.v) + "%" }}, {T_PCT + 0.2:.3f});
tl.fromTo("#typ", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.3, ease: "back.out(2)" }}, {T_TYP:.3f});
tl.fromTo("#pl", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.25 }}, {T_PL:.3f});
for (let i = 0; i < {len(S["players"])}; i++) tl.fromTo("#pr" + i, {{ opacity: 0, x: 80 }}, {{ opacity: 1, x: 0, duration: 0.3, ease: "back.out(2)" }}, {T_PL + 0.3} + i * {PL_STEP});
tl.fromTo("#cta", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_CTA:.3f});
"""
ev = [[T_HOOK + i * FILL / GROUPS, "tick", 0.5] for i in range(GROUPS)] + [[T_HOOK, "riser:%.2f" % FILL], [T_PCT, "impact"], [T_TYP, "ding"]] + \
     [[T_PL + 0.3 + i * PL_STEP, "pop"] for i in range(len(S["players"]))] + [[T_CTA, "swish"]]
write(OUT, "sm", css, body, script, TOTAL, {"events": ev, "quiet": [[T_HOOK, T_PCT]]})
