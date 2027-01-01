#!/usr/bin/env python3
"""Four doors: a bright hallway, four doors, a running back behind each. Pick one, watch the others open, get offered a switch,
say no, open yours. build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
D = ep["doors"]
need(len(D) == 4, "four doors")
mine, sw = int(ep["mine"]) - 1, int(ep["switch_to"]) - 1
need(0 <= mine < 4 and 0 <= sw < 4 and mine != sw, "mine and switch_to are two different doors, 1-4")

TEAM = {"ARI": "#97233f", "ATL": "#a71930", "BAL": "#3a27a8", "BUF": "#0a4bbd", "CAR": "#0085ca", "CHI": "#1a2552", "CIN": "#e8480a", "CLE": "#c9490c",
        "DAL": "#0a47a8", "DEN": "#e8500e", "DET": "#0076b6", "GB": "#25543f", "HOU": "#0d3a58", "IND": "#0a4586", "JAX": "#00798c", "KC": "#d01130",
        "LV": "#33363c", "LAC": "#0073b0", "LA": "#0a47a8", "MIA": "#00808a", "MIN": "#5b2d9a", "NE": "#0a3266", "NO": "#7d6a38", "NYG": "#1b3a8c",
        "NYJ": "#14704c", "PHI": "#00606a", "PIT": "#1c1c1f", "SF": "#b80f0f", "SEA": "#0a3a63", "TB": "#c50a0a", "TEN": "#2f6fb5", "WAS": "#7a1c1c"}
DOOR = ["#e5383b", "#1d6fe0", "#14a05a", "#f08c00"]
f1 = lambda n: f"{n:,.1f}"
last = lambda n: n.split()[-1]
fit = lambda name, big, w: min(big, int(w / max(1, len(name)) / 0.44))
POS = [(60, 510), (560, 510), (60, 1010), (560, 1010)]

css = """
@font-face { font-family:"Marker"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/permanent-marker@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#7b2ff2; }
#glow, #grain, #flash { display:none; }
.wall { position:absolute; inset:0; background:radial-gradient(ellipse 900px 900px at 50% 40%, #b57bff 0, #8a3df5 55%, #5b17c9 100%); }
.floor { position:absolute; left:0; top:1650px; width:1080px; height:270px; background:repeating-conic-gradient(#ffd84a 0 25%, #f4b400 0 50%) 0 0/180px 180px; }
.m { font-family:"Marker", cursive; }
.g { font-family:"League Gothic", sans-serif; text-transform:uppercase; line-height:1; white-space:nowrap; }
#ttl { position:absolute; left:70px; top:222px; width:940px; text-align:center; font-size:94px; line-height:1.1; color:#fff; white-space:nowrap; }
#sub { position:absolute; left:70px; top:416px; width:940px; text-align:center; font-size:46px; color:#ffe25a; white-space:nowrap; }
.frame { position:absolute; width:460px; height:470px; border-radius:26px 26px 0 0; background:#fff; box-shadow:0 22px 40px rgba(0,0,0,.35); }
.in { position:absolute; left:14px; top:14px; width:432px; height:442px; border-radius:16px 16px 0 0; color:#fff; text-align:center; overflow:hidden; }
.in .n { position:absolute; left:0; top:24px; width:100%; }
.in .p { position:absolute; left:0; top:138px; width:100%; font-size:220px; }
.in .u { position:absolute; left:0; top:368px; width:100%; font-size:40px; font-weight:800; }
.door { position:absolute; left:14px; top:14px; width:432px; height:442px; border-radius:16px 16px 0 0; transform-origin:0% 50%; box-shadow:inset 0 0 0 14px rgba(0,0,0,.14); }
.door .no { position:absolute; left:0; top:50px; width:100%; text-align:center; font-size:290px; color:#fff; }
.door .knob { position:absolute; right:34px; top:240px; width:48px; height:48px; border-radius:50%; background:#ffe25a; box-shadow:0 6px 0 rgba(0,0,0,.3); }
.ring { position:absolute; width:488px; height:498px; border:18px solid #ffe25a; border-radius:36px 36px 12px 12px; visibility:hidden; }
.tag { position:absolute; width:300px; text-align:center; font-size:66px; line-height:1.3; border-radius:18px; background:#ffe25a; color:#131418; visibility:hidden; z-index:4; }
.react { position:absolute; left:40px; width:1000px; top:280px; text-align:center; font-size:96px; line-height:1.4; color:#fff; visibility:hidden; z-index:6; white-space:nowrap; }
.react span { background:#131418; border-radius:26px; padding:6px 36px; }
#offer, #no { position:absolute; left:90px; width:900px; text-align:center; font-size:110px; line-height:1.5; border-radius:40px; visibility:hidden; z-index:7; white-space:nowrap; box-shadow:0 24px 50px rgba(0,0,0,.4); }
#offer { top:200px; background:#fff; color:#131418; }
#no { top:356px; background:#1677ff; color:#fff; }
#count { position:absolute; left:450px; top:900px; width:180px; height:180px; border-radius:50%; background:#131418; border:10px solid #fff; z-index:5; }
#count div { position:absolute; left:0; top:0; width:160px; height:160px; text-align:center; font-family:"League Gothic", sans-serif; font-size:140px; line-height:166px; color:#fff; visibility:hidden; }
#end { position:absolute; left:0; top:0; width:1080px; height:1920px; visibility:hidden; z-index:9; }
#end .bg { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, #b57bff 0, #5b17c9 100%); }
.res { position:absolute; left:80px; width:920px; height:500px; border-radius:40px; border:12px solid #fff; color:#fff; text-align:center; }
.res .k { position:absolute; left:0; top:16px; width:100%; font-size:62px; }
.res .p { position:absolute; left:0; top:96px; width:100%; font-size:300px; }
.res .n { position:absolute; left:0; top:398px; width:100%; font-size:58px; font-weight:800; }
#closer { position:absolute; left:40px; top:1420px; width:1000px; text-align:center; font-size:84px; line-height:1.3; color:#ffe25a; white-space:nowrap; }
"""

cues, js = [], []
def show(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"visible" }}, {t:.3f});')
def hide(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')
def slam(sel, t, rot=0, kind="stamp"):
    show(sel, t)
    fx(sel, f"scale:1.8, rotation:{rot * 3}", f"scale:1, rotation:{rot}", t, 0.16, "power4.in")
    if kind:
        cues.append([t + 0.14, kind, 0.9])
def shake(sel, t, x=-34):
    fx(sel, f"x:{x}", "x:0", t, 0.4, "elastic.out(1,0.2)")

body = ['<div class="wall"></div><div class="floor"></div><div id="play">',
        f'<div id="ttl" class="m">{E(ep["title"][0])}<br>{E(ep["title"][1])}</div><div id="sub" class="m">{E(ep["sub"])}</div>']
for i, d in enumerate(D):
    x, y = POS[i]
    n = last(d["name"])
    games = f'in {d["games"]} games' if d.get("games") else "PPR points"
    body.append(f'<div class="frame" id="f{i}" style="left:{x}px;top:{y}px">'
                f'<div class="in" style="background:{TEAM.get(d["team"], "#333")}"><div class="n g" style="font-size:{fit(n, 110, 400)}px" data-layout-allow-occlusion data-layout-allow-overlap>{E(n)}</div>'
                f'<div class="p g" data-layout-allow-occlusion data-layout-allow-overlap>{f1(d["pts"])}</div><div class="u" data-layout-allow-occlusion data-layout-allow-overlap>{games}</div></div>'
                f'<div class="door" id="dr{i}" style="background:{DOOR[i]}"><div class="no g" data-layout-allow-occlusion data-layout-allow-overlap>{i + 1}</div><div class="knob"></div></div></div>')
for i in range(4):
    x, y = POS[i]
    body.append(f'<div class="ring" id="rg{i}" style="left:{x - 14}px;top:{y - 14}px"></div>')
x, y = POS[mine]
body.append(f'<div class="tag m" id="mine" style="left:{x + 80}px;top:{y + 390}px" data-layout-allow-overlap>MINE</div>')
body.append('<div id="count">' + "".join(f'<div id="c{n}">{n}</div>' for n in (3, 2, 1)) + '</div>')
for i, d in enumerate(D):
    body.append(f'<div class="react m" id="re{i}" data-layout-allow-overlap data-layout-allow-occlusion><span data-layout-allow-occlusion>{E(d["react"])}</span></div>')
body.append(f'<div id="offer" class="m" data-layout-allow-overlap data-layout-allow-occlusion>{E(ep["offer"])}</div><div id="no" class="m" data-layout-allow-overlap data-layout-allow-occlusion>{E(ep["no"])}</div></div>')

# The knock: each door jumps while the count runs, then he takes one.
for k, i in enumerate([0, 1, 2, 3, mine]):
    at = 0.05 + k * 0.34
    fx(f"#f{i}", "y:-34, scale:1.04", "y:0, scale:1", at, 0.28, "bounce.out")
    cues.append([at, "slap", 0.7])
for k, n in enumerate((3, 2, 1)):
    at = k * 0.55
    show(f"#c{n}", at)
    if k:
        hide(f"#c{4 - k}", at)
    cues.append([at, "tick", 1.0])
js.append('tl.set("#count", { display:"none" }, 1.750);')
show(f"#rg{mine}", 1.75)
fx(f"#rg{mine}", "scale:1.25", "scale:1", 1.75, 0.18, "power4.in")
slam("#mine", 1.9, -8)

def open_door(i, t, slow=0.26):
    js.append(f'tl.to("#dr{i}", {{ scaleX:0.07, duration:{slow}, ease:"power2.in" }}, {t:.3f});')
    cues.extend([[t, "swish", 0.9], [t + slow, "ding" if D[i]["pts"] > 100 else "buzz", 0.9]])

others = [i for i in range(4) if i not in (mine, sw)]
t = 2.5
hide("#ttl", t); hide("#sub", t)
for i in others:
    open_door(i, t)
    slam(f"#re{i}", t + 0.45, -3, None)
    hide(f"#re{i}", t + 1.15)
    t += 1.3
# The offer, and he turns it down.
slam("#offer", t, -2, "popup")
slam("#no", t + 0.8, 3, "pop")
t += 1.9
hide("#offer", t); hide("#no", t)
open_door(sw, t + 0.1)
slam(f"#re{sw}", t + 0.6, -3, None)
shake("#play", t + 0.75)
hide(f"#re{sw}", t + 1.5)
t += 1.6
# His own door creaks, waits, and opens.
quiet = [[t, t + 1.1]]
js.append(f'tl.to("#dr{mine}", {{ scaleX:0.86, duration:0.5, ease:"power1.inOut" }}, {t:.3f});')
cues.extend([[t, "riser:1.1", 0.7], [t + 0.55, "tick", 0.8]])
open_door(mine, t + 1.1, 0.18)
hide("#mine", t + 1.1)
shake("#play", t + 1.3, -52)
cues.append([t + 1.3, "impact", 0.9])
slam(f"#re{mine}", t + 1.55, -4, None)
t += 2.7

# The end: the two numbers that matter, full screen.
a, b = D[mine], D[sw]
body.append(f'<div id="end"><div class="bg"></div>'
            f'<div class="res" style="top:250px;background:{TEAM.get(a["team"], "#333")}"><div class="k m">{E(ep["end"][0])}</div><div class="p g">{f1(a["pts"])}</div><div class="n">{E(a["name"])}</div></div>'
            f'<div class="res" id="r2" style="top:840px;background:{TEAM.get(b["team"], "#333")}"><div class="k m">{E(ep["end"][1])}</div><div class="p g">{f1(b["pts"])}</div><div class="n">{E(b["name"])}</div></div>'
            f'<div id="closer" class="m">{E(ep["closer"])}</div></div>')
show("#end", t)
js.append(f'tl.set("#play", {{ display:"none" }}, {t:.3f});')
cues.append([t, "impact", 0.9])
slam("#r2", t + 0.35, 2)
slam("#closer", t + 0.8, -2, "popup")
TOTAL = t + 2.3

write(out, "four_doors", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
