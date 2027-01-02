"""Fleece or Fair: three trades. Two large panels crash together (you get, you give, points a game on them), three seconds to say
yes or no, then the trade values climb and the stamp comes down. At the end the three verdicts, to count your own."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (FREE, GO, GOTHIC, STOP, app_strip, empty, enter, full, gothic, head, hit, last, navy, panel, panel_css, run_up, shade, write)

OUT, S = load(__file__)
T = S["trades"]
need(len(T) == 3, "fleece-or-fair needs three trades")
navy()
ACC = "#ff8a1f"
SAYS = {"FLEECE": (STOP, "DECLINE"), "STEAL": (GO, "ACCEPT"), "FAIR": (ACC, "YOUR CALL")}
ASK, RACE, HOLD, END = 2.7, 1.15, 1.75, 3.9
PY, PH = 296, 640

at, t = [], 0.0
for k in range(3):
    ask = t + 0.25
    race = ask + ASK
    done = race + RACE
    at.append(dict(t=t, ask=ask, race=race, done=done))
    t = done + HOLD
T_END = t
TOTAL = T_END + END

body = head("FLEECE OR", "FAIR?", id_="hd")
js, ev = "", []
for k, tr in enumerate(T):
    q, nxt = at[k], at[k + 1]["t"] if k < 2 else T_END
    g, v = tr["get"], tr["give"]
    col, call = SAYS[tr["verdict"]]
    unit = "VALUE"
    a = panel(f"g{k}", (50, PY, 480, PH), g, "YOU GET", f'{g["ppg"]:.1f} A GAME', unit, band=True)
    b = panel(f"v{k}", (550, PY, 480, PH), v, "YOU GIVE", f'{v["ppg"]:.1f} A GAME', unit, band=True)
    big = tr["verdict"]
    body += (f'<div class="clip tr" id="t{k}" data-start="{q["t"]:.3f}" data-duration="{nxt - q["t"]:.3f}" {FREE}><div class="sub"><span>TRADE {k + 1} OF 3</span><b>PPR</b></div>{a}{b}'
             f'<div class="big q" id="q{k}a" style="font-size:236px">TAKE IT?</div><div class="big q" id="q{k}b" style="font-size:190px; opacity:0">TRADE VALUE</div><div class="clk" id="c{k}"><i id="ci{k}"></i></div>'
             + "".join(f'<div class="big n3" id="n{k}{n}">{n}</div>' for n in (3, 2, 1)) +
             f'<div class="stp vd" id="s{k}" style="background:{col}; font-size:{gothic(big, 860, 330)}px">{big}</div><div class="big cl" id="l{k}" style="color:{shade(col, 1.25)}">{call}</div></div>')
    # they crash together
    js += enter(f"#g{k}", q["t"], x=-40 if k == 0 else -330, dur=0.26) + enter(f"#v{k}", q["t"], x=40 if k == 0 else 330, dur=0.26)
    js += f'tl.fromTo("#t{k} .pn", {{ scaleX: 1 }}, {{ scaleX: 0.965, duration: 0.07, yoyo: true, repeat: 1, immediateRender: false }}, {q["t"] + 0.26:.3f});\n'
    js += empty(f"g{k}") + empty(f"v{k}")
    ev += [[q["t"] + 0.02, "whoosh", 0.8], [q["t"] + 0.26, "impact", 1.0]]
    # three, two, one
    step = ASK / 3
    for i, n in enumerate((3, 2, 1)):
        u = q["ask"] + i * step
        js += f'tl.set("#n{k}{n}", {{ opacity: 1 }}, {u:.3f});\ntl.fromTo("#n{k}{n}", {{ scale: 1.5 }}, {{ scale: 1, duration: 0.2, ease: "power3.out", immediateRender: false }}, {u:.3f});\ntl.set("#n{k}{n}", {{ opacity: 0 }}, {u + step:.3f});\n'
        ev.append([u, "thump", 1.1])
    js += f'tl.fromTo("#ci{k}", {{ scaleX: 1 }}, {{ scaleX: 0, duration: {ASK:.2f}, ease: "none", immediateRender: false }}, {q["ask"]:.3f});\n'
    js += f'tl.fromTo("#q{k}a", {{ scale: 1 }}, {{ scale: 1.05, duration: 0.18, yoyo: true, repeat: 5, immediateRender: false }}, {q["ask"]:.3f});\n'
    # the values
    top = max(g["value"], v["value"])
    js += f'tl.set("#q{k}a, #c{k}", {{ opacity: 0 }}, {q["race"]:.3f});\ntl.set("#q{k}b", {{ opacity: 1 }}, {q["race"]:.3f});\ntl.set("#q{k}b", {{ opacity: 0 }}, {q["done"] + 0.12:.3f});\n'
    js += run_up(f"g{k}", g["value"], top, q["race"], RACE, 0) + run_up(f"v{k}", v["value"], top, q["race"], RACE, 0)
    ev.append([q["race"], f"riser:{RACE:.2f}", 0.6])
    js += hit(f"#s{k}", q["done"] + 0.05, -4)
    js += f'tl.fromTo("#l{k}", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.18 }}, {q["done"] + 0.32:.3f});\n'
    low = "g" if tr["verdict"] == "FLEECE" else "v" if tr["verdict"] == "STEAL" else None
    if low:
        js += f'tl.to("#{low}{k}z", {{ opacity: 0.55, duration: 0.15 }}, {q["done"] + 0.2:.3f});\ntl.set("#{"v" if low == "g" else "g"}{k}", {{ boxShadow: "inset 0 0 0 12px {ACC}" }}, {q["done"] + 0.2:.3f});\n'
    ev += [[q["done"] + 0.05 + 0.15, "stamp", 1.2], [q["done"] + 0.22, {"FLEECE": "buzz", "STEAL": "ding", "FAIR": "pop"}[tr["verdict"]], 1.0]] + ([[q["done"] + 0.2, "crowd:1.2", 0.9]] if low else [])

# what was it three times? (the strip stands below)
rows = "".join(f'<div class="rw3" id="r{k}" style="top:{330 + k * 232}px; background:linear-gradient(100deg, {full(tr["get"]["team"])} 0 49.6%, {full(tr["give"]["team"])} 50.4% 100%)">'
               f'<span style="font-size:{gothic(last(tr["get"]["name"]).upper(), 300, 104)}px">{E(last(tr["get"]["name"]).upper())}</span><span style="font-size:{gothic(last(tr["give"]["name"]).upper(), 300, 104)}px">{E(last(tr["give"]["name"]).upper())}</span>'
               f'<b style="background:{SAYS[tr["verdict"]][0]}">{tr["verdict"]}</b></div>' for k, tr in enumerate(T))
body += f'<div class="clip" id="end" data-start="{T_END:.3f}" data-duration="{END:.3f}" {FREE}><div class="sub"><span>HOW MANY DID YOU GET?</span></div>{rows}</div>'
for k in range(3):
    js += enter(f"#r{k}", T_END + k * 0.09, x=-640 if k % 2 else 640, dur=0.26)
    ev.append([T_END + k * 0.09 + 0.2, "stamp", 0.8])
html, css2, js2, ev2 = app_strip(OUT, "fleece-or-fair", TOTAL, 1060)
css = panel_css(ACC) + css2 + f"""
.tr, #end {{ position:absolute; left:0; top:0; width:1080px; height:1920px; }}
.q {{ left:50px; width:980px; top:972px; }} .clk {{ position:absolute; left:50px; top:1226px; width:980px; height:26px; border-radius:13px; background:rgba(255,255,255,.14); overflow:hidden; }} .clk i {{ display:block; height:26px; background:{ACC}; transform-origin:0 50%; }}
.n3 {{ left:50px; width:980px; top:1262px; font-size:300px; color:{ACC}; opacity:0; }}
.vd {{ left:90px; width:900px; top:972px; padding:10px 0 14px; }} .cl {{ left:50px; width:980px; top:1372px; font-size:190px; opacity:0; }}
.rw3 {{ position:absolute; left:50px; width:980px; height:210px; border-radius:26px; {GOTHIC} color:#fff; overflow:hidden; }} .rw3 span {{ position:absolute; top:0; height:210px; line-height:210px; white-space:nowrap; text-shadow:0 5px 0 rgba(0,0,0,.3); }} .rw3 span:first-child {{ left:26px; }} .rw3 span:nth-child(2) {{ right:26px; }}
.rw3 b {{ position:absolute; left:340px; width:300px; top:40px; height:130px; line-height:134px; text-align:center; font-weight:400; font-size:112px; border-radius:18px; transform:rotate(-4deg); }}
"""
write(OUT, "ff", css, f'<div id="gold"></div>{body}{html}', js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]), [(q["ask"], q["race"]) for q in at])
