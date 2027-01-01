#!/usr/bin/env python3
"""Trade chain: a card table. His worst bench card goes out, a better one slides in, trade by trade; one offer is a trap; the last
one is turned down; then the whole chain laid out. build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
S, steps, last = ep["start"], ep["steps"], ep["last"]
need(3 <= len(steps) <= 8, "three to eight trades")
chain = [S] + [s["get"] for s in steps]

TEAM = {"ARI": "#97233f", "ATL": "#a71930", "BAL": "#3a27a8", "BUF": "#0a4bbd", "CAR": "#0085ca", "CHI": "#1a2552", "CIN": "#f4500f", "CLE": "#e2560f",
        "DAL": "#0a47a8", "DEN": "#fb5a14", "DET": "#0076b6", "GB": "#25543f", "HOU": "#0d3a58", "IND": "#0a4586", "JAX": "#00798c", "KC": "#e31837",
        "LV": "#33363c", "LAC": "#0080c6", "LA": "#0a47a8", "MIA": "#008e97", "MIN": "#5b2d9a", "NE": "#0a3266", "NO": "#8a7440", "NYG": "#1b3a8c",
        "NYJ": "#14704c", "PHI": "#006a73", "PIT": "#1c1c1f", "SF": "#b80f0f", "SEA": "#0a3a63", "TB": "#d50a0a", "TEN": "#3a80c9", "WAS": "#7a1c1c"}
first = lambda n: n.split()[0]
last_name = lambda n: " ".join(n.split()[1:]) or n

css = """
@font-face { font-family:"Marker"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/permanent-marker@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#0f9d58; }
#glow, #grain, #flash { display:none; }
.felt { position:absolute; inset:0; background:radial-gradient(ellipse 900px 1100px at 50% 45%, #2fd27f 0, #17ac62 55%, #0a7a45 100%); }
.weave { position:absolute; inset:0; background:repeating-linear-gradient(45deg, rgba(255,255,255,.035) 0 3px, transparent 3px 9px), repeating-linear-gradient(-45deg, rgba(0,0,0,.04) 0 3px, transparent 3px 9px); }
.m { font-family:"Marker", cursive; }
#ttl { position:absolute; left:96px; top:248px; width:780px; font-size:72px; line-height:1.08; color:#fff; text-shadow:0 6px 0 rgba(0,0,0,.25); transform:rotate(-2deg); }
.card { position:absolute; left:170px; top:500px; width:600px; height:588px; border-radius:30px; background:#fff; padding:16px; box-shadow:0 26px 40px rgba(0,0,0,.38); visibility:hidden; }
.card .in { position:relative; width:568px; height:556px; border-radius:18px; overflow:hidden; color:#fff; }
.card .num { position:absolute; left:0; top:24px; width:568px; text-align:center; font-family:"League Gothic", sans-serif; font-size:300px; line-height:1; color:rgba(255,255,255,.93); text-shadow:10px 10px 0 rgba(0,0,0,.25); }
.card .pg { position:absolute; left:0; top:318px; width:568px; text-align:center; font-size:46px; }
.card .was { position:absolute; left:0; top:24px; }
.card .band { position:absolute; left:0; bottom:0; width:568px; height:174px; background:#fff; color:#141518; }
.card .f { position:absolute; left:20px; top:10px; font-size:32px; font-weight:800; white-space:nowrap; }
.card .l { position:absolute; left:20px; top:50px; font-family:"League Gothic", sans-serif; line-height:1; white-space:nowrap; text-transform:uppercase; }
.card .tm { position:absolute; left:20px; bottom:8px; font-size:24px; font-weight:800; letter-spacing:.1em; color:#666; }
.ppg { position:absolute; left:578px; top:610px; width:260px; text-align:left; color:#fff; font-family:"League Gothic", sans-serif; font-size:236px; line-height:1; text-shadow:0 10px 0 rgba(0,0,0,.28); visibility:hidden; white-space:nowrap; }
#ag { position:absolute; left:584px; top:870px; font-size:50px; color:#fff; white-space:nowrap; }
.was { position:absolute; left:584px; top:938px; font-size:46px; font-weight:800; color:#d9ffe9; white-space:nowrap; visibility:hidden; }
.msg { position:absolute; left:96px; top:1104px; width:780px; visibility:hidden; }
.msg .who { font-size:32px; font-weight:800; color:#eafff3; margin:0 0 8px 24px; }
.msg .b { display:inline-block; max-width:720px; background:#fff; color:#141518; border-radius:34px 34px 34px 8px; padding:18px 30px; font-size:66px; font-weight:700; line-height:1.18; box-shadow:0 10px 22px rgba(0,0,0,.28); }
.me { position:absolute; left:96px; width:760px; top:1370px; text-align:right; visibility:hidden; }
.me span { display:inline-block; background:#1677ff; color:#fff; border-radius:34px 34px 8px 34px; padding:18px 30px; font-size:66px; font-weight:800; box-shadow:0 10px 22px rgba(0,0,0,.28); }
.chip { position:absolute; top:1510px; width:96px; height:96px; border-radius:12px; border:5px solid #fff; color:#fff; font-family:"League Gothic", sans-serif; font-size:52px; line-height:86px; text-align:center; box-shadow:0 8px 14px rgba(0,0,0,.35); visibility:hidden; }
#ruin { position:absolute; left:100px; top:416px; font-size:46px; color:#ffe25a; white-space:nowrap; transform:rotate(-2deg); text-shadow:0 5px 0 rgba(0,0,0,.28); }
#drop { position:absolute; left:250px; top:1244px; padding:6px 34px; border:10px solid #b3121d; border-radius:20px; background:#fff; color:#b3121d; font-family:"League Gothic", sans-serif; font-size:130px; line-height:1.1; white-space:nowrap; visibility:hidden; z-index:5; }
#redwash { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(170,20,30,.2), rgba(120,5,15,.86)); opacity:0; }
#no .b { font-size:110px; background:#ffe25a; }
#end { position:absolute; left:0; top:0; visibility:hidden; }
#eh { position:absolute; left:96px; top:262px; width:750px; font-size:60px; line-height:1.1; color:#fff; transform:rotate(-2deg); text-shadow:0 6px 0 rgba(0,0,0,.25); }
.line { position:absolute; left:96px; width:740px; height:92px; border-radius:16px; background:#fff; box-shadow:0 10px 18px rgba(0,0,0,.28); visibility:hidden; }
.line .d { position:absolute; left:0; top:0; width:92px; height:92px; border-radius:16px 0 0 16px; color:#fff; font-family:"League Gothic", sans-serif; font-size:60px; line-height:92px; text-align:center; }
.line .n { position:absolute; left:112px; top:14px; font-family:"League Gothic", sans-serif; font-size:64px; line-height:1; text-transform:uppercase; color:#141518; white-space:nowrap; }
.line .p { position:absolute; right:24px; top:10px; font-family:"League Gothic", sans-serif; font-size:74px; line-height:1; color:#141518; }
.line.bad { background:#ffd4d4; }
.line.bad .p { color:#b3121d; }
#big { position:absolute; left:96px; top:1240px; font-family:"League Gothic", sans-serif; font-size:170px; line-height:1; color:#ffe25a; white-space:nowrap; text-shadow:0 8px 0 rgba(0,0,0,.28); visibility:hidden; }
#thr { position:absolute; white-space:nowrap; left:100px; top:1444px; font-size:30px; font-weight:800; color:#eafff3; visibility:hidden; }
#closer { position:absolute; left:96px; top:1500px; font-size:84px; color:#fff; white-space:nowrap; visibility:hidden; transform:rotate(-2deg); }
"""

cues, js, quiet = [], [], []
def show(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"visible" }}, {t:.3f});')
def hide(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def gone(sel, t):   # a whole screen: hidden children that were set visible would stay on show
    js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')

def card(i, p):
    ln = last_name(p["name"])
    return (f'<div class="card" id="c{i}"><div class="in" style="background:{TEAM.get(p["team"], "#444")}"><div class="num" data-layout-allow-overlap data-layout-allow-occlusion>{p["ppg"]:.1f}</div><div class="pg m" data-layout-allow-overlap data-layout-allow-occlusion>pts a game</div>'
            f'<div class="band"><div class="f" data-layout-allow-overlap data-layout-allow-occlusion>{E(first(p["name"]))}</div><div class="l" data-layout-allow-overlap data-layout-allow-occlusion style="font-size:{min(90, int(520 / len(ln) / 0.44))}px">{E(ln)}</div>'
            f'<div class="tm" data-layout-allow-overlap data-layout-allow-occlusion>{p["pos"]} · {p["team"]}</div></div></div></div>')

body = ['<div class="felt"></div><div class="weave"></div><div id="redwash"></div><div id="play">',
        f'<div id="ttl" class="m" data-layout-allow-occlusion>{E(ep["title"])}</div><div id="ruin" class="m">{E(ep["ruin"])}</div>']
for i, p in enumerate(chain):
    body.append(card(i, p))
    body.append(f'<div class="chip" id="k{i}" style="left:{96 + i * 104}px;background:{TEAM.get(p["team"], "#444")};transform:rotate({[-5, 3, -2, 4, -4, 2, -3, 3, -2][i]}deg)">{p["ppg"]:.1f}</div>')

# Frame 0: the first card, its number, and the first offer already on the table.
show("#c0", 0); show("#k0", 0)
js.append('tl.set("#c0", { rotation:-4 }, 0);')
t = 0.0
rots = [3, -3, 2, -2, 5, -3, 2, -2]
for i, s in enumerate(steps, 1):
    body.append(f'<div class="msg" id="o{i}"><div class="who">{E(s["from"])}</div><div class="b">{E(s["offer"])}</div></div>')
    body.append(f'<div class="me" id="y{i}"><span>{E(s["say"])}</span></div>')
    sag = bool(s.get("sag"))
    show(f"#o{i}", t)
    if i > 1:
        fx(f"#o{i}", "y:60, scale:0.86", "y:0, scale:1", t, 0.22, "back.out(2)")
        cues.append([t, "popup", 0.9])
    reply = t + (0.9 if i == 1 else 0.55) + max(0, s["hold"] - 0.9) * 0.6
    show(f"#y{i}", reply)
    fx(f"#y{i}", "scale:0.6, y:30", "scale:1, y:0", reply, 0.2, "back.out(2.4)")
    cues.append([reply, "pop", 0.9])
    swap = reply + 0.4
    # The old card is flicked off the table; the new one drops onto it.
    fx(f"#c{i - 1}", "x:0, rotation:-2", "x:-780, rotation:-24", swap, 0.24, "power2.in")
    hide(f"#c{i - 1}", swap + 0.25)
    show(f"#c{i}", swap + 0.08)
    fx(f"#c{i}", f"x:520, y:-380, rotation:{rots[i - 1] * 7}", f"x:0, y:0, rotation:{rots[i - 1]}", swap + 0.08, 0.3)
    cues.append([swap, "swish", 1.0])
    cues.append([swap + 0.34, "card", 1.0])
    land = swap + 0.36
    show(f"#k{i}", land)
    fx(f"#k{i}", "y:-60, scale:1.4", "y:0, scale:1", land, 0.2)
    hide(f"#o{i}", swap + 0.5); hide(f"#y{i}", swap + 0.5)
    if sag:
        # The trap: the table goes red, the number is smaller than what he gave up, and everything stops.
        js.append(f'tl.to("#redwash", {{ opacity:1, duration:0.18 }}, {land:.3f});')
        fx("#play", "x:-26", "x:0", land, 0.5, "elastic.out(1,0.2)")
        fx(f"#c{i}", f"rotation:{rots[i - 1]}, y:0", "rotation:11, y:38", land + 0.5, 0.9, "bounce.out")
        cues.append([land, "impact", 0.9]); cues.append([land + 0.5, "low", 1.0])
        body.append(f'<div class="msg" id="sag"><div class="b">{E(s["sag"])}</div></div>')
        body.append(f'<div id="drop" data-layout-allow-overlap data-layout-allow-occlusion>{chain[i - 1]["ppg"]:.1f} → {s["get"]["ppg"]:.1f}</div>')
        show("#drop", land + 0.25); fx("#drop", "scale:2.2, rotation:-16", "scale:1, rotation:-8", land + 0.25, 0.22, "power4.in"); hide("#drop", land + 2.0)
        show("#sag", land + 0.7)
        quiet.append([land, land + 2.1])
        t = land + 2.2
        hide("#sag", t)
        js.append(f'tl.to("#redwash", {{ opacity:0, duration:0.25 }}, {t:.3f});')
    else:
        cues.append([land, "ding", 0.55 + 0.06 * i])
        t = swap + 0.5 + s["hold"] * 0.5

# One more: he asks for the best back in football. Typing... and no.
body.append(f'<div class="me" id="ask" style="top:1110px"><span>{E(last["me"])}</span></div>')
body.append('<div class="msg" id="dots" style="top:1236px"><div class="b">. . .</div></div>')
body.append(f'<div class="msg" id="no" style="top:1236px"><div class="who">{E(last["from"])}</div><div class="b">{E(last["reply"])}</div></div>')
show("#ask", t); fx("#ask", "scale:0.6", "scale:1", t, 0.2, "back.out(2)"); cues.append([t, "pop", 0.9])
show("#dots", t + 0.5)
for j in range(3):
    fx("#dots", "y:0", "y:-12", t + 0.5 + j * 0.42, 0.18, "sine.out")
    fx("#dots", "y:-12", "y:0", t + 0.68 + j * 0.42, 0.18, "sine.in")
    cues.append([t + 0.5 + j * 0.42, "tick", 0.7])
quiet.append([t + 0.4, t + 2.0])
hide("#dots", t + 1.85)
show("#no", t + 1.85); fx("#no", "scale:1.8", "scale:1", t + 1.85, 0.18, "power3.in"); fx("#play", "x:-24", "x:0", t + 2.0, 0.45, "elastic.out(1,0.2)"); cues.append([t + 1.85, "buzz", 0.9])
t += 2.9
body.append("</div>")

end = [f'<div id="end"><div id="eh" class="m">{E(ep["end_head"])}</div>']
H = min(104, int(820 / len(chain)))
for i, p in enumerate(chain):
    c = TEAM.get(p["team"], "#444")
    bad = i > 0 and p["ppg"] < chain[i - 1]["ppg"]
    end.append(f'<div class="line{" bad" if bad else ""}" id="e{i}" style="top:{420 + i * H}px;transform:rotate({[-.6, .5, -.4, .7, -.5, .4, -.6, .5, -.3][i]}deg)"><div class="d" style="background:{c}">{p["pos"]}</div><div class="n">{E(p["name"])}</div><div class="p">{p["ppg"]:.1f}</div></div>')
end.append(f'<div id="big">{S["ppg"]:.1f} → {chain[-1]["ppg"]:.1f}</div><div id="thr">{E(ep["through"])} · {len(steps)} trades</div><div id="closer" class="m">{E(ep["closer"])}</div></div>')
body.append("".join(end))
gone("#play", t); show("#end", t)
for i in range(len(chain)):
    at = t
    show(f"#e{i}", at)
    if i:   # the whole list is there on the cut, so the screen is never empty
        fx(f"#e{i}", f"x:{50 + i * 30}", "x:0", at, 0.2)
    if i == 0: cues.append([at, "card", 0.9])
at = t + 0.5
show("#big", at); fx("#big", "scale:1.5", "scale:1", at, 0.24, "power4.in"); cues.append([at + 0.2, "impact", 0.9])
show("#thr", at + 0.2)
show("#closer", at + 0.45); cues.append([at + 0.45, "popup", 1.0])
TOTAL = at + 2.1

write(out, "trade_chain", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
