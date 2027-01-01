#!/usr/bin/env python3
"""He said / the numbers said: the friend's take big in a bubble, then a receipt prints the number and it gets stamped.
build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
T = ep["takes"]
need(len(T) == 3, "three takes")

css = """
@font-face { font-family:"Marker"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/permanent-marker@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#ff8a00; }
#glow, #grain, #flash { display:none; }
.bg { position:absolute; inset:0; background:repeating-conic-gradient(from 0deg at 50% 38%, #ff9d1e 0 10deg, #ff8a00 10deg 20deg); }
.m { font-family:"Marker", cursive; }
.g { font-family:"League Gothic", sans-serif; text-transform:uppercase; white-space:nowrap; }
.abs { position:absolute; }
#ttl { position:absolute; left:40px; top:222px; width:1000px; text-align:center; font-size:76px; line-height:110px; color:#fff; text-shadow:0 5px 0 rgba(0,0,0,.28); white-space:nowrap; }
.take { position:absolute; left:60px; top:360px; width:960px; height:360px; visibility:hidden; z-index:3; }
.take .b { position:absolute; left:0; top:0; width:960px; height:340px; border-radius:60px 60px 60px 12px; background:#fff; box-shadow:0 22px 44px rgba(0,0,0,.3); display:flex; align-items:center; justify-content:center; text-align:center; padding:0 40px; box-sizing:border-box; font-weight:800; font-size:92px; line-height:1.12; color:#131418; }
#slot { position:absolute; left:130px; top:756px; width:820px; height:44px; border-radius:22px; background:#131418; z-index:5; }
.clip { position:absolute; left:160px; top:780px; width:760px; height:800px; overflow:hidden; z-index:4; }
.paper { position:absolute; left:0; top:0; width:760px; height:760px; background:#fffdf4; color:#131418; text-align:center; visibility:hidden; box-shadow:0 20px 40px rgba(0,0,0,.3); }
.paper div { position:absolute; left:0; width:760px; white-space:nowrap; }
.mark { position:absolute; left:100px; width:880px; top:1330px; text-align:center; font-size:130px; line-height:190px; border:16px solid; border-radius:36px; background:#fff; visibility:hidden; z-index:7; white-space:nowrap; }
.react { position:absolute; left:40px; width:1000px; top:1570px; text-align:center; font-size:72px; line-height:110px; color:#131418; visibility:hidden; z-index:7; white-space:nowrap; }
#end { position:absolute; left:0; top:0; width:1080px; height:1920px; visibility:hidden; z-index:9; background:#131418; color:#fff; text-align:center; }
#end div { position:absolute; left:0; width:1080px; white-space:nowrap; }
.line { visibility:hidden; font-size:64px; line-height:100px; font-weight:800; }
"""
cues, js = [], []
def show(sel, t): js.append(f'tl.set("{sel}", {{ visibility:"visible" }}, {t:.3f});')
def hide(sel, t): js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
body = ['<div class="bg"></div><div id="play">', f'<div id="ttl" class="m" {A}>{E(ep["title"])}</div><div id="slot"></div>']
for i, k in enumerate(T):
    body.append(f'<div class="take" id="k{i}"><div class="b" {A}>"{E(k["say"])}"</div></div>')
body.append('<div class="clip">')
for i, k in enumerate(T):
    big = min(340, int(700 / (len(k["big"]) * 0.44)))
    more = min(60, int(700 / (len(k["more"]) * 0.56)))
    body.append(f'<div class="paper" id="pp{i}"><div class="m" style="top:30px;font-size:52px;line-height:70px" {A}>the numbers said</div>'
                f'<div class="g" style="top:110px;font-size:{big}px;line-height:350px" {A}>{E(k["big"])}</div>'
                f'<div style="top:460px;font-size:52px;font-weight:800;line-height:66px" {A}>{E(k["unit"])}</div>'
                f'<div style="top:540px;font-size:{more}px;font-weight:800;line-height:80px" {A}>{E(k["more"])}</div>'
                f'<div style="top:660px;font-size:32px;font-weight:700;line-height:44px;color:#666" {A}>{E(ep["through"])}</div></div>')
body.append('</div>')
for i, k in enumerate(T):
    col = "#13924a" if k["right"] else "#d2142c"
    body.append(f'<div class="mark m" id="mk{i}" style="color:{col};border-color:{col}" {A}>{"TRUE" if k["right"] else "NOPE"}</div>'
                f'<div class="react m" id="rx{i}" {A}>{E(k["react"])}</div>')
body.append('</div>')

t = 0.0
quiet = []
for i, k in enumerate(T):
    last_one = i == len(T) - 1
    show(f"#k{i}", t)
    fx(f"#k{i}", "x:-1100, rotation:-8", "x:0, rotation:0", t, 0.22, "back.out(1.5)")
    cues.append([t + 0.05, "popup", 1.0])
    t += 0.95 if i == 0 else 0.8
    # the receipt prints in jerks
    show(f"#pp{i}", t)
    js.append(f'tl.set("#pp{i}", {{ y:-780 }}, {t:.3f});')
    at = t
    for y, gap in ((-520, 0.12), (-400, 0.16 if not last_one else 0.45), (0, 0.16)):
        js.append(f'tl.to("#pp{i}", {{ y:{y}, duration:0.12, ease:"power2.out" }}, {at:.3f});')
        cues.append([at, "slap", 0.6])
        at += gap + 0.08
    if last_one:
        quiet.append([t + 0.3, at - 0.1])
    t = at + 0.35
    show(f"#mk{i}", t)
    fx(f"#mk{i}", "scale:2.2, rotation:-18", "scale:1, rotation:-6", t, 0.16, "power4.in")
    cues.append([t + 0.14, "ding" if k["right"] else "stamp", 1.0])
    fx("#play", "x:-30", "x:0", t + 0.16, 0.35, "elastic.out(1,0.25)")
    show(f"#rx{i}", t + 0.35)
    fx(f"#rx{i}", "scale:0.6", "scale:1", t + 0.35, 0.18, "back.out(2)")
    cues.append([t + 0.35, "pop", 0.8])
    t += 1.45 if last_one else 1.05
    for sel in (f"#k{i}", f"#pp{i}", f"#mk{i}", f"#rx{i}"):
        hide(sel, t)

rows = "".join(f'<div class="line" id="ln{i}" style="top:{640 + i * 150}px;color:{"#4be38a" if k["right"] else "#ff6b78"}" {A}>{"TRUE" if k["right"] else "NOPE"} · {E(k["say"]) if len(k["say"]) <= 24 else E(k["say"][:k["say"].rfind(" ", 0, 22)]) + "..."}</div>' for i, k in enumerate(T))
right = sum(k["right"] for k in T)
body.append(f'<div id="end"><div class="m" style="top:320px;font-size:130px;line-height:220px;color:#ffb13d">{E(ep["who"])}: {right} of 3</div>{rows}'
            f'<div id="closer" class="m" style="top:1220px;font-size:64px;line-height:120px;visibility:hidden">{E(ep["closer"])}</div></div>')
show("#end", t)
js.append(f'tl.set("#play", {{ display:"none" }}, {t:.3f});')
cues.append([t, "impact", 0.9])
for i in range(3):
    show(f"#ln{i}", t + 0.1 + 0.18 * i)
    cues.append([t + 0.1 + 0.18 * i, "tick", 0.8])
show("#closer", t + 0.8)
fx("#closer", "scale:0.6", "scale:1", t + 0.8, 0.2, "back.out(2)")
cues.append([t + 0.8, "pop", 1.0])
TOTAL = t + 2.2
write(out, "he_said", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
