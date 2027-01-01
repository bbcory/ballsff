#!/usr/bin/env python3
"""Tier fight: his tier list, the group chat arguing with it, then the real points a game land on every tile and the tiles fly to
where they belong. build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
P, fight = ep["players"], ep["fight"]
TIERS = ["S", "A", "B", "F"]
for key in ("mine", "real"):
    for tr in TIERS:
        need(sum(p[key] == tr for p in P) == 2, f"two names in every tier ({key} {tr})")

TEAM = {"ARI": "#97233f", "ATL": "#a71930", "BAL": "#3a27a8", "BUF": "#0a4bbd", "CAR": "#0085ca", "CHI": "#1a2552", "CIN": "#e8480a", "CLE": "#c9490c",
        "DAL": "#0a47a8", "DEN": "#e8500e", "DET": "#0076b6", "GB": "#25543f", "HOU": "#0d3a58", "IND": "#0a4586", "JAX": "#00798c", "KC": "#d01130",
        "LV": "#33363c", "LAC": "#0073b0", "LA": "#0a47a8", "MIA": "#00808a", "MIN": "#5b2d9a", "NE": "#0a3266", "NO": "#7d6a38", "NYG": "#1b3a8c",
        "NYJ": "#14704c", "PHI": "#00606a", "PIT": "#1c1c1f", "SF": "#b80f0f", "SEA": "#0a3a63", "TB": "#c50a0a", "TEN": "#2f6fb5", "WAS": "#7a1c1c"}
ROW = {"S": "#ff4d5e", "A": "#ff9f1c", "B": "#ffd60a", "F": "#9aa0ad"}
last = lambda p: p.get("short") or p["name"].split()[-1]
fit = lambda name, big, w: min(big, int(w / max(1, len(name)) / 0.44))
TOP = {"S": 430, "A": 716, "B": 1002, "F": 1288}
XS = [236, 626]

def spots(key):
    n, out_ = {t: 0 for t in TIERS}, []
    for p in P:
        tr = p[key]
        out_.append((XS[n[tr]], TOP[tr] + 16))
        n[tr] += 1
    return out_

css = """
@font-face { font-family:"Marker"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/permanent-marker@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#15c39a; }
#glow, #grain, #flash { display:none; }
.bg { position:absolute; inset:0; background:radial-gradient(ellipse 900px 1100px at 50% 40%, #7ff5d2 0, #25d0a6 55%, #0fa382 100%); }
.m { font-family:"Marker", cursive; }
.g { font-family:"League Gothic", sans-serif; text-transform:uppercase; line-height:1; white-space:nowrap; }
#ttl { position:absolute; left:50px; top:250px; width:980px; text-align:center; font-size:80px; line-height:1.3; color:#0b1f1a; white-space:nowrap; }
.row { position:absolute; left:40px; width:1000px; height:270px; border-radius:30px; background:#10221e; }
.row .l { position:absolute; left:0; top:0; width:170px; height:270px; border-radius:30px 0 0 30px; text-align:center; font-size:170px; line-height:280px; color:#10221e; }
.tile { position:absolute; left:0; top:0; width:374px; height:238px; border-radius:24px; border:7px solid #fff; color:#fff; text-align:center; z-index:3; }
.tile .n { position:absolute; left:0; top:62px; width:100%; }
.tile .p { position:absolute; left:0; top:98px; width:100%; font-size:130px; visibility:hidden; }
.tile .u { position:absolute; left:0; top:26px; width:100%; font-size:30px; font-weight:800; }
.halo { position:absolute; left:0; top:0; width:400px; height:264px; border:16px solid #ff2d55; border-radius:34px; visibility:hidden; z-index:4; }
.say { position:absolute; left:60px; width:960px; visibility:hidden; z-index:8; }
.say .w { font-size:40px; font-weight:800; margin:0 0 6px 30px; color:#fff; text-shadow:0 3px 8px rgba(0,0,0,.6); }
.say .b { display:inline-block; padding:22px 44px; font-size:78px; font-weight:800; line-height:1.15; border-radius:50px 50px 50px 12px; background:#fff; color:#131418; box-shadow:0 20px 44px rgba(0,0,0,.45); white-space:nowrap; }
.say.me { text-align:right; }
.say.me .b { background:#1677ff; color:#fff; border-radius:50px 50px 12px 50px; }
#stamp { position:absolute; left:80px; top:820px; width:920px; text-align:center; font-size:128px; line-height:1.5; border:16px solid #d2142c; border-radius:36px; background:#fff; color:#d2142c; visibility:hidden; z-index:9; white-space:nowrap; }
#closer { position:absolute; left:80px; top:1110px; width:920px; text-align:center; font-size:90px; line-height:1.5; background:#131418; color:#fff; border-radius:36px; visibility:hidden; z-index:9; white-space:nowrap; }
#thr { position:absolute; left:50px; top:1580px; width:980px; text-align:center; font-size:38px; font-weight:800; color:#06231c; visibility:hidden; }
"""

cues, js = [], []
def show(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"visible" }}, {t:.3f});')
def hide(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')

body = ['<div class="bg"></div>', f'<div id="ttl" class="m">{E(ep["title"])}</div>']
for tr in TIERS:
    body.append(f'<div class="row" style="top:{TOP[tr]}px"><div class="l g" style="background:{ROW[tr]}" data-layout-allow-occlusion>{tr}</div></div>')
mine, real = spots("mine"), spots("real")
for i, p in enumerate(P):
    n = last(p)
    x, y = mine[i]
    body.append(f'<div class="tile" id="t{i}" style="transform:translate({x}px,{y}px);background:{TEAM.get(p["team"], "#333")}">'
                f'<div class="u" data-layout-allow-occlusion data-layout-allow-overlap>{E(p["team"])}</div>'
                f'<div class="n g" id="n{i}" style="font-size:{fit(n, 110, 340)}px" data-layout-allow-occlusion data-layout-allow-overlap>{E(n)}</div>'
                f'<div class="p g" id="p{i}" data-layout-allow-occlusion data-layout-allow-overlap>{p["ppg"]:.1f}</div></div>')
    js.append(f'tl.set("#t{i}", {{ x:{x}, y:{y} }}, 0);')
body.append('<div class="halo" id="halo"></div>')
for k, f in enumerate(fight):
    me = f["who"] == "me"
    # the bubble sits away from the tile it is about, so the tile stays in view
    at = f["at"]
    y = 1040 if at >= 0 and P[at]["mine"] in ("S", "A") else 700
    if me:
        y += 190
    body.append(f'<div class="say{" me" if me else ""}" id="s{k}" style="top:{y}px" data-layout-allow-overlap data-layout-allow-occlusion><div class="w">{E(f["who"])}</div><div class="b" data-layout-allow-occlusion>{E(f["text"])}</div></div>')
body.append(f'<div id="stamp" class="m" data-layout-allow-overlap data-layout-allow-occlusion>{E(ep["stamp"])}</div><div id="closer" class="m" data-layout-allow-overlap data-layout-allow-occlusion>{E(ep["closer"])}</div><div id="thr">{E(ep["through"])}</div>')

# The list goes up: the top two are there at once, the rest are slapped on.
for i in range(2, len(P)):
    x, y = mine[i]
    at = 0.12 + (i - 2) * 0.16
    js.append(f'tl.set("#t{i}", {{ opacity:0 }}, 0);')
    js.append(f'tl.set("#t{i}", {{ opacity:1 }}, {at:.3f});')
    fx(f"#t{i}", f"scale:1.35, x:{x}, y:{y - 60}", f"scale:1, x:{x}, y:{y}", at, 0.14, "power4.in")
    cues.append([at + 0.12, "slap", 0.8])

# The chat comes for it.
t, prev = 1.7, None
for k, f in enumerate(fight):
    at = f["at"]
    me = f["who"] == "me"
    if not me:
        for j in range(k):
            hide(f"#s{j}", t)
    show(f"#s{k}", t)
    fx(f"#s{k}", "scale:0.6, y:50", "scale:1, y:0", t, 0.18, "back.out(2.2)")
    cues.append([t, "pop" if me else "popup", 1.0])
    if at >= 0 and not me:
        x, y = mine[at]
        js.append(f'tl.set("#halo", {{ x:{x - 6}, y:{y - 6} }}, {t:.3f});')
        show("#halo", t)
        fx(f"#t{at}", f"rotation:-7, x:{x}, y:{y}", f"rotation:0, x:{x}, y:{y}", t, 0.5, "elastic.out(1,0.25)")
    t += 0.85 if me else 0.95
t += 0.25
for k in range(len(fight)):
    hide(f"#s{k}", t)
hide("#halo", t)
# The numbers land, one tile at a time, the two that decide it last.
order = sorted(range(len(P)), key=lambda i: (i in [f["at"] for f in fight], P[i]["ppg"]))
show("#thr", t)
for n, i in enumerate(order):
    big = n >= len(P) - 2
    if big:
        t += 0.35
    show(f"#p{i}", t)
    js.append(f'tl.to("#n{i}", {{ y:-22, scale:0.62, duration:0.12 }}, {t:.3f});')
    fx(f"#p{i}", "scale:2", "scale:1", t, 0.14, "power4.in")
    cues.append([t + 0.12, "impact" if big else "slap", 0.9])
    t += 0.6 if big else 0.28
t += 0.35
# And they move.
quiet = [[t - 0.5, t]]
for i in range(len(P)):
    (x0, y0), (x1, y1) = mine[i], real[i]
    if (x0, y0) != (x1, y1):
        fx(f"#t{i}", f"x:{x0}, y:{y0}", f"x:{x1}, y:{y1}", t + 0.05 * i, 0.6, "power3.inOut")
cues.extend([[t, "whoosh", 1.0], [t + 0.25, "swish", 1.0], [t + 0.75, "ding", 1.0]])
t += 1.9
show("#stamp", t)
fx("#stamp", "scale:2, rotation:-16", "scale:1, rotation:-4", t, 0.18, "power4.in")
cues.append([t + 0.16, "stamp", 1.0])
show("#closer", t + 0.8)
fx("#closer", "scale:0.6", "scale:1", t + 0.8, 0.2, "back.out(2)")
cues.append([t + 0.8, "pop", 1.0])
TOTAL = t + 2.2

write(out, "tier_fight", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
