"""Points Replay: one big day, touch by touch. His panel fills up in his team's color and the number climbs with every play; below, his
shirt runs across a drawn field from where the play began to where it ended. The total is never said before the last play."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (FREE, GO, GOTHIC, app_strip, caps, first, full, gothic, head, last, navy, num, panel_css, shade, shirt, write)

OUT, S = load(__file__)
P, PL, F = S["player"], S["plays"], S["final"]
need(len(PL) >= 3, "points-replay needs three plays")
navy()
ACC = "#36cfff"
C = full(P["team"])
week = S.get("eyebrow", "").split(" · ")[0]
TD = lambda p: bool(p.get("td"))
long = [1.65 if TD(p) else 1.15 if p["pts"] >= 2.5 else 0.95 for p in PL]
f = min(1.0, 17.0 / sum(long))
need(f > 0.5, "too many plays to follow")
at, t, T_ASK = [], 0.0, 0.0
for i, d in enumerate(long):
    if i == len(long) - 1:   # before the last one everybody has his guess
        T_ASK = t
        t += 1.5
    at.append(t)
    t += d * f
T_FIN = t + 0.25
TOTAL = T_FIN + 4.4
FX, FY, FW, FH, EZ = 50, 800, 980, 330, 74
xof = lambda yd: FX + EZ + (FW - 2 * EZ) * yd / 100
MW = 130

lines = "".join(f'<path d="M{EZ + (FW - 2 * EZ) * y / 100:.1f} 0 V{FH}" stroke="#fff" stroke-opacity="{.85 if y % 50 == 0 else .4}" stroke-width="{6 if y % 50 == 0 else 4}"/>' for y in range(0, 101, 10))
nums = "".join(f'<text x="{EZ + (FW - 2 * EZ) * y / 100:.1f}" y="{FH - 22}" text-anchor="middle" font-family="League Gothic, sans-serif" font-size="58" fill="#fff" fill-opacity=".55">{min(y, 100 - y)}</text>' for y in range(20, 100, 20))
field = (f'<div id="fl"><svg viewBox="0 0 {FW} {FH}" width="{FW}" height="{FH}"><rect width="{FW}" height="{FH}" fill="#1f8a45"/>' + "".join(f'<rect x="{EZ + (FW - 2 * EZ) * i / 10:.1f}" width="{(FW - 2 * EZ) / 10:.1f}" height="{FH}" fill="#000" opacity=".09"/>' for i in range(0, 10, 2)) +
         f'<rect width="{EZ}" height="{FH}" fill="#0d3c20"/><rect id="ez" x="{FW - EZ}" width="{EZ}" height="{FH}" fill="{C}"/>{lines}{nums}</svg></div>')
nm, fn = last(P["name"]).upper(), first(P["name"]).upper()
body = (head("WATCH IT", "BUILD", f"{week} · PPR") +
        f'<div class="pn" id="big" style="left:50px; top:296px; width:980px; height:484px; background:{shade(C, .34)}"><div class="bar" id="fill" style="background:linear-gradient(180deg, {shade(C, 1.22)}, {C})"></div><div style="right:16px; top:10px">{shirt(P["team"], P["name"], num(P), 420)}</div>'
        f'<div class="fn" style="top:16px; font-size:{gothic(fn, 500, 84)}px">{E(fn)}</div><div class="ln2" style="top:96px; font-size:{gothic(nm, 520, 150)}px">{E(nm)}</div><div class="ct" id="ct">0.0</div></div>'
        f'{field}<i id="tr"></i><div id="mk">{shirt(P["team"], P["name"], num(P), MW)}</div>')
js = 'tl.set("#fill", { scaleY: 0 }, 0);\ntl.set("#tr", { scaleX: 0 }, 0);\n'
ev, cum = [], 0.0
total = F["pts"]
for i, (p, u) in enumerate(zip(PL, at)):
    d = long[i] * f
    a, b = max(1, min(99, p["from"])), p["from"] + p["yards"]
    b = 103 if TD(p) else max(1, min(99, b))
    run = min(0.55, d * .5)
    ya = [200, 90, 150, 30, 120][i % 5] * .7
    js += f'tl.set("#mk", {{ x: {xof(a) - MW / 2:.1f}, y: {ya:.0f} }}, {u:.3f});\ntl.to("#mk", {{ x: {xof(b) - MW / 2:.1f}, duration: {run:.3f}, ease: "power2.out", immediateRender: false }}, {u + 0.05:.3f});\n'
    x0, x1 = sorted((xof(a), xof(b)))
    js += f'tl.set("#tr", {{ scaleX: 0, x: {x0:.1f}, y: {ya + 62:.0f}, width: {max(6, x1 - x0):.1f}, transformOrigin: "{"0%" if b >= a else "100%"} 50%", background: "{"#ffd60a" if TD(p) else "rgba(255,255,255,.85)"}" }}, {u:.3f});\ntl.fromTo("#tr", {{ scaleX: 0 }}, {{ scaleX: 1, duration: {run:.3f}, ease: "power2.out", immediateRender: false }}, {u + 0.05:.3f});\n'
    end = T_FIN if i == len(PL) - 1 else T_ASK if i == len(PL) - 2 else at[i + 1]
    text = caps(p["text"]).replace(" · TOUCHDOWN", "").replace(", TD", "")
    sign = "+" if p["pts"] >= 0 else ""
    body += (f'<div class="clip ful" id="p{i}" data-start="{u:.3f}" data-duration="{end - u:.3f}" {FREE}><div class="wh">{E(p["q"])} · {E(p["clock"])}</div><div class="tx" style="font-size:{gothic(text, 980, 156)}px">{E(text)}</div>'
             f'<div class="gn {"td" if TD(p) else ""}" id="g{i}">{"TOUCHDOWN " if TD(p) else ""}{sign}{p["pts"]:.1f}</div></div>')
    js += f'tl.fromTo("#p{i} .tx", {{ x: {-60 if i else -20} }}, {{ x: 0, duration: 0.16, ease: "power3.out", immediateRender: {"false" if i else "true"} }}, {u:.3f});\ntl.fromTo("#g{i}", {{ opacity: 0, scale: 1.5 }}, {{ opacity: 1, scale: 1, duration: 0.15, ease: "power4.in" }}, {u + run * .75:.3f});\n'
    new = round(cum + p["pts"], 1)
    js += (f'{{ const o = {{ v: {cum} }}; tl.fromTo(o, {{ v: {cum} }}, {{ v: {new}, duration: {run * .6:.3f}, ease: "power2.out", immediateRender: false, onUpdate: () => {{ document.getElementById("ct").textContent = o.v.toFixed(1); gsap.set("#fill", {{ scaleY: Math.max(0, Math.min(1, o.v / {total * 1.02:.3f})) }}); }} }}, {u + run * .75:.3f}); }}\n')
    ev += [[u, "swish", 0.7], [u + run * .75, "pop", 1.0]]
    if TD(p):
        js += f'tl.fromTo("#big", {{ scale: 1.05 }}, {{ scale: 1, duration: 0.25, ease: "power2.out", immediateRender: false }}, {u + run * .8:.3f});\ntl.fromTo("#ez", {{ fill: "#ffd60a" }}, {{ fill: "{C}", duration: 0.6, immediateRender: false }}, {u + run * .8:.3f});\n'
        ev += [[u + run * .8, "impact", 1.1], [u + run * .8, "crowd:1.1", 1.1]]
    cum = new
LINE = F["line"].replace(" · 0 TD", "")
# the breath before the last play (or the last few: then it is not "one more"); then the total and what he did
body += (f'<div class="clip ful" id="ask" data-start="{T_ASK:.3f}" data-duration="{at[-1] - T_ASK:.3f}" {FREE}><div class="big" style="left:50px; width:980px; top:1170px; font-size:212px">{"NOT DONE YET" if "touches" in PL[-1]["text"].lower() else "ONE MORE PLAY"}</div><div class="big" style="left:50px; width:980px; top:1420px; font-size:130px; color:{ACC}">YOUR GUESS?</div></div>'
         f'<div class="clip ful" id="fin" data-start="{T_FIN:.3f}" data-duration="{TOTAL - T_FIN:.3f}" {FREE}><div class="stp" id="fs" style="left:50px; width:980px; top:800px; height:330px; background:{GO}; font-size:{gothic(caps(LINE), 1040, 200)}px; line-height:340px">{E(caps(LINE))}</div>'
         f'<div class="big" id="fq" style="left:50px; width:980px; top:1190px; color:{ACC}; font-size:176px">DID YOU START HIM?</div></div>')
js += f'tl.set("#mk, #tr, #fl", {{ opacity: 0 }}, {T_FIN:.3f});\ntl.fromTo("#fs", {{ opacity: 1, scale: 1.35, rotation: -3 }}, {{ opacity: 1, scale: 1, rotation: -3, duration: 0.2, ease: "power4.in" }}, {T_FIN:.3f});\ntl.fromTo("#fq", {{ y: 40, opacity: 0 }}, {{ y: 0, opacity: 1, duration: 0.2 }}, {T_FIN + 0.9:.3f});\n'
js += "".join(f'tl.fromTo("#ask .big", {{ scale: 1 }}, {{ scale: 1.06, duration: 0.16, yoyo: true, repeat: 1, immediateRender: false }}, {T_ASK + 0.1 + i * 0.42:.3f});\n' for i in range(3))
ev += [[T_ASK + 0.1 + i * 0.42, "thump", 1.2] for i in range(3)] + [[T_FIN + 0.18, "stamp", 1.2], [T_FIN + 0.2, "ding", 1.0], [T_FIN + 0.2, "crowd:2.0", 1.2]]
html, css2, js2, ev2 = app_strip(OUT, "points-replay", TOTAL, 1390)
css = panel_css(ACC) + css2 + f"""
.pn .ct {{ left:22px; bottom:6px; font-size:270px; line-height:.94; font-variant-numeric:tabular-nums; text-shadow:0 9px 0 rgba(0,0,0,.35); }}
#fl {{ position:absolute; left:{FX}px; top:{FY}px; width:{FW}px; height:{FH}px; border-radius:26px; overflow:hidden; }} #mk {{ position:absolute; left:0; top:{FY}px; width:{MW}px; filter:drop-shadow(0 8px 6px rgba(0,0,0,.45)); }} #tr {{ position:absolute; left:0; top:{FY}px; height:18px; border-radius:9px; }}
.wh {{ position:absolute; left:50px; top:1148px; {GOTHIC} font-size:72px; line-height:1; color:{ACC}; white-space:nowrap; }} .tx {{ position:absolute; left:50px; top:1222px; {GOTHIC} line-height:1; color:#fff; white-space:nowrap; }}
.gn {{ position:absolute; left:50px; top:1392px; {GOTHIC} font-size:166px; line-height:176px; color:#0c0b10; background:#fff; border-radius:20px; padding:0 30px; white-space:nowrap; transform-origin:0 50%; }} .gn.td {{ background:#ffd60a; }}
"""
write(OUT, "pr", css, f'<div id="gold"></div>{body}{html}', js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]), [(T_ASK, at[-1])])
