"""Start or Sit: one man at a time on a large panel. Above him two halves, SIT and START, and the light jumps between them, slower
and slower, until it stays; then the winning half takes the whole width and the reason stands below. At the end all the calls."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (caps, FREE, GO, GOTHIC, STOP, app_strip, enter, full, gothic, head, hit, last, lines_of, navy, panel, panel_css, shade, write)

OUT, S = load(__file__)
C = S["calls"]
need(4 <= len(C) <= 5, "start-sit needs 4 or 5 calls")
for c in C:
    need(c["verdict"] in ("START", "SIT"), "verdict is START or SIT")
navy()
ACC = "#3ddc84"
COL = {"START": GO, "SIT": STOP}
SWING, END = 1.35, 4.2
READ_ = {4: 3.1, 5: 2.6}[len(C)]   # the reason: twelve words at most
RH = 250

at, t = [], 0.0
for k in range(len(C)):
    sw = t + (0.0 if k == 0 else 0.16)
    lock = sw + SWING + (0.35 if k == 0 else 0)
    at.append(dict(t=t, swing=sw, lock=lock))
    t = lock + READ_
T_END = t
TOTAL = T_END + END

body, js, ev = head("START OR", "SIT?"), "", []
for k, c in enumerate(C):
    q, nxt = at[k], at[k + 1]["t"] if k < len(C) - 1 else T_END
    v = c["verdict"]
    rows, size = lines_of(caps(c["why"]), 124, 970)
    why = "".join(f'<div style="top:{i * size * 1.02:.0f}px; font-size:{size}px">{E(r)}</div>' for i, r in enumerate(rows))
    body += (f'<div class="clip cl" id="c{k}" data-start="{q["t"]:.3f}" data-duration="{nxt - q["t"]:.3f}" {FREE}><div class="sub"><span>{E(S["title_gold"])} · PPR</span><b>{k + 1} OF {len(C)}</b></div>'
             f'<div class="hf l" id="a{k}" style="--c:{STOP}"><u>SIT</u><em id="ai{k}"></em><u class="lit" id="al{k}">SIT</u></div><div class="hf r" id="b{k}" style="--c:{GO}"><u>START</u><em id="bi{k}"></em><u class="lit" id="bl{k}">START</u></div>'
             f'<div class="stp win" id="w{k}" style="background:{COL[v]}">{v}</div>'
             f'{panel(f"p{k}", (50, 566, 980, 560), c, c["pos"], c["opp"].upper())}'
             f'<div class="prj" id="j{k}"><span>PROJECTED<b>{E(str(c["proj"]))}</b></span><span>USUALLY<b>{E(str(c["ppg"]))}</b></span></div>'
             f'<div class="big yc" id="q{k}">YOUR CALL?</div><div class="why" id="y{k}">{why}</div></div>')
    js += enter(f"#p{k}", q["t"], x=40 if k == 0 else 640, dur=0.28) + f'tl.set("#p{k}b", {{ opacity: 0 }}, 0);\n'
    if k:
        ev.append([q["t"], "whoosh", 0.7])
    # the light: SIT, START, SIT ... and it ends where the verdict is
    n = 11 if k == 0 else 9
    times = [q["swing"] + (q["lock"] - q["swing"]) * (i / n) ** 1.9 for i in range(n + 1)]
    for i, u in enumerate(times):
        on, off = ("b", "a") if ((n - i) % 2 == 0) == (v == "START") else ("a", "b")
        js += f'tl.set("#{on}i{k}, #{on}l{k}", {{ opacity: 1 }}, {u:.3f});\ntl.set("#{off}i{k}, #{off}l{k}", {{ opacity: 0 }}, {u:.3f});\n'
        ev.append([u, "tick", 1.0])
    L = q["lock"]
    js += f'tl.fromTo("#w{k}", {{ opacity: 1, clipPath: "{"inset(0 0 0 51%)" if v == "START" else "inset(0 51% 0 0)"}" }}, {{ clipPath: "inset(0 0 0 0%)", duration: 0.2, ease: "power3.in", immediateRender: false }}, {L + 0.12:.3f});\ntl.set("#w{k}", {{ opacity: 1 }}, {L + 0.12:.3f});\n'
    js += f'tl.fromTo("#w{k}", {{ scale: 1.06 }}, {{ scale: 1, duration: 0.18, ease: "power2.out", immediateRender: false }}, {L + 0.32:.3f});\n'
    js += f'tl.to("#p{k}b", {{ opacity: 1, duration: 0.2 }}, {L + 0.3:.3f});\ntl.set("#p{k}", {{ boxShadow: "inset 0 0 0 14px {COL[v]}" }}, {L + 0.3:.3f});\n'
    js += f'tl.set("#q{k}", {{ opacity: 0 }}, {L + 0.42:.3f});\ntl.fromTo("#q{k}", {{ scale: 1 }}, {{ scale: 1.05, duration: 0.17, yoyo: true, repeat: 3, immediateRender: false }}, {q["swing"] + 0.3:.3f});\ntl.fromTo("#y{k}", {{ opacity: 0, y: 40 }}, {{ opacity: 1, y: 0, duration: 0.22, ease: "power3.out" }}, {L + 0.5:.3f});\n'
    ev += [[L + 0.3, "stamp", 1.2], [L + 0.33, "ding" if v == "START" else "buzz", 0.9]]

h = min(176, 700 // len(C) - 14)
rows = "".join(f'<div class="rw3" id="r{k}" style="top:{300 + k * (h + 14)}px; height:{h}px; line-height:{h}px; background:{shade(full(c["team"]), .8)}"><span style="font-size:{gothic(last(c["name"]).upper(), 560, h * .8)}px">{E(last(c["name"]).upper())}</span>'
               f'<b style="background:{COL[c["verdict"]]}; font-size:{h * .72:.0f}px">{c["verdict"]}</b></div>' for k, c in enumerate(C))
body += f'<div class="clip cl" id="end" data-start="{T_END:.3f}" data-duration="{END:.3f}" {FREE}><div class="sub"><span>WHICH ONE IS WRONG?</span></div>{rows}</div>'
for k in range(len(C)):
    js += enter(f"#r{k}", T_END + k * 0.08, x=640 if k % 2 else -640, dur=0.25)
    ev.append([T_END + k * 0.08 + 0.18, "stamp", 0.7])
html, css2, js2, ev2 = app_strip(OUT, "start-sit", TOTAL, 1060)
css = panel_css(ACC) + css2 + f"""
.cl {{ position:absolute; left:0; top:0; width:1080px; height:1920px; }}
.hf {{ position:absolute; top:296px; width:482px; height:{RH}px; border-radius:26px; overflow:hidden; background:color-mix(in srgb, var(--c) 24%, #111); }} .hf.l {{ left:50px; }} .hf.r {{ left:548px; }}
.hf em {{ position:absolute; inset:0; background:var(--c); opacity:0; }} .hf u {{ position:absolute; inset:0; text-decoration:none; text-align:center; {GOTHIC} font-size:216px; line-height:{RH + 8}px; color:rgba(255,255,255,.3); }} .hf u.lit {{ color:#fff; opacity:0; }}
.win {{ left:50px; top:296px; width:980px; height:{RH}px; line-height:{RH + 6}px; font-size:236px; letter-spacing:.03em; border-radius:26px; }}
.yc {{ left:50px; width:980px; top:1290px; font-size:230px; }}
.why {{ position:absolute; left:60px; top:1262px; width:960px; height:300px; {GOTHIC} color:#fff; opacity:0; }} .why div {{ position:absolute; left:0; width:960px; text-align:center; line-height:1; white-space:nowrap; }}
.prj {{ position:absolute; left:50px; top:1142px; width:980px; height:104px; display:flex; gap:20px; }} .prj span {{ flex:1; background:#232228; border-radius:20px; {GOTHIC} font-size:60px; line-height:106px; color:rgba(255,255,255,.8); padding:0 24px; display:flex; justify-content:space-between; white-space:nowrap; }} .prj b {{ font-weight:400; font-size:96px; color:#fff; }}
.rw3 {{ position:absolute; left:50px; width:980px; border-radius:24px; {GOTHIC} color:#fff; overflow:hidden; }} .rw3 span {{ position:absolute; left:28px; white-space:nowrap; text-shadow:0 5px 0 rgba(0,0,0,.3); }} .rw3 b {{ position:absolute; right:0; top:0; width:330px; height:100%; text-align:center; font-weight:400; }}
"""
write(OUT, "st", css, f'<div id="gold"></div>{body}{html}', js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]), [(q["swing"], q["lock"]) for q in at])
