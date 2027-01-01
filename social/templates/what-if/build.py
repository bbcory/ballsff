#!/usr/bin/env python3
"""The what-if season: two towers, week by week, the man he drafted against the man he passed on. build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
P = [ep["mine"], ep["other"]]
for p in P:
    need(len(p["weeks"]) == 16, "sixteen weeks for each")
COL = ["#00606a", "#0076b6"]
XS = [80, 560]
TOTALS = [round(sum(w or 0 for w in p["weeks"]), 1) for p in P]
BASE, TALL = 1300, 600
H = lambda v: max(12, TALL * v / max(TOTALS))
last = lambda p: p["name"].split()[-1]

css = """
@font-face { font-family:"Marker"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/permanent-marker@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#ff6b57; }
#glow, #grain, #flash { display:none; }
.bg { position:absolute; inset:0; background:linear-gradient(180deg,#ff8fa3 0,#ff6b57 45%,#ffb13d 100%); }
.m { font-family:"Marker", cursive; }
.g { font-family:"League Gothic", sans-serif; text-transform:uppercase; white-space:nowrap; }
.abs { position:absolute; }
#ttl { position:absolute; left:50px; top:224px; width:980px; text-align:center; font-size:84px; line-height:1.15; color:#fff; text-shadow:0 5px 0 rgba(0,0,0,.25); }
.wk { position:absolute; left:50px; top:440px; width:980px; text-align:center; font-size:76px; line-height:1.2; color:#131418; opacity:0; }
.bar { position:absolute; width:440px; top:640px; height:660px; border-radius:30px 30px 0 0; border:10px solid #fff; border-bottom:0; box-sizing:border-box; transform-origin:50% 100%; }
.ride { position:absolute; width:440px; top:0; height:170px; }
.tot { position:absolute; left:0; top:0; width:440px; text-align:center; font-size:150px; line-height:170px; color:#fff; text-shadow:0 7px 0 rgba(0,0,0,.25); opacity:0; }
.plus { position:absolute; width:440px; top:1316px; height:150px; border-radius:26px; background:#fff; text-align:center; font-size:116px; line-height:154px; color:#131418; opacity:0; }
.who { position:absolute; width:440px; top:1484px; text-align:center; font-size:84px; line-height:100px; color:#131418; }
.tag { position:absolute; width:440px; top:1590px; text-align:center; font-size:40px; line-height:52px; color:#131418; }
.say { position:absolute; left:40px; width:1000px; top:250px; text-align:center; font-size:112px; line-height:1.5; visibility:hidden; z-index:6; white-space:nowrap; }
.say span { background:#131418; color:#fff; border-radius:30px; padding:4px 40px; }
#end { position:absolute; left:0; top:0; width:1080px; height:1920px; visibility:hidden; z-index:9; background:#131418; color:#fff; text-align:center; }
#end div { position:absolute; left:0; width:1080px; white-space:nowrap; }
"""
cues, js = [], []
def show(sel, t): js.append(f'tl.set("{sel}", {{ visibility:"visible" }}, {t:.3f});')
def hide(sel, t): js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def op(sel, v, t): js.append(f'tl.set("{sel}", {{ opacity:{v} }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
body = ['<div class="bg"></div><div id="play">', f'<div id="ttl" class="m" {A}>{E(ep["title"][0])}<br>{E(ep["title"][1])}?</div>']
for w in range(16):
    body.append(f'<div class="wk m" id="w{w}" {A}>week {w + 1}</div>')
for c, p in enumerate(P):
    body.append(f'<div class="bar" id="b{c}" style="left:{XS[c]}px;background:{COL[c]}"></div><div class="ride" id="r{c}" style="left:{XS[c]}px">')
    run = 0
    body.append(f'<div class="tot g" id="t{c}_x" style="opacity:1" {A}>??</div>')
    for w, v in enumerate(p["weeks"]):
        run = round(run + (v or 0), 1)
        body.append(f'<div class="tot g" id="t{c}_{w}" {A}>{run:.1f}</div>')
    body.append('</div>')
    for w, v in enumerate(p["weeks"]):
        txt = "no game" if v is None else f"+{v:.1f}"
        body.append(f'<div class="plus g" id="p{c}_{w}" style="left:{XS[c]}px" {A}>{txt}</div>')
    body.append(f'<div class="who g" style="left:{XS[c]}px" {A}>{E(last(p))}</div><div class="tag m" style="left:{XS[c]}px" {A}>{E(p["label"])}</div>')
    js.append(f'tl.set("#b{c}", {{ scaleY:0.7 }}, 0);')
    js.append(f'tl.set("#r{c}", {{ y:{BASE - 0.7 * TALL - 170:.0f} }}, 0);')
says = ep.get("says", {})
for k, s in says.items():
    body.append(f'<div class="say m" id="s{k}" {A}><span {A}>{E(s)}</span></div>')
body.append('</div>')

# the two cards stand a moment with the question, then the season runs
for c in range(2):
    fx(f"#b{c}", "scaleY:0.7", f"scaleY:{12 / TALL:.4f}", 0.8, 0.35, "power2.in")
    fx(f"#r{c}", f"y:{BASE - 0.7 * TALL - 170:.0f}", f"y:{BASE - 182}", 0.8, 0.35, "power2.in")
cues.extend([[0.05, "impact", 0.8], [0.8, "swish", 0.7]])
t, run = 1.15, [0, 0]
for w in range(16):
    key = str(w + 1)
    said = says.get(key)
    dur = 1.15 if said else (0.28 if w < 9 else 0.36)
    if w:
        op(f"#w{w - 1}", 0, t)
    op(f"#w{w}", 1, t)
    for c, p in enumerate(P):
        v = p["weeks"][w]
        old = run[c]
        run[c] = round(old + (v or 0), 1)
        if w:
            op(f"#p{c}_{w - 1}", 0, t); op(f"#t{c}_{w - 1}", 0, t)
        else:
            op(f"#t{c}_x", 0, t)
        op(f"#p{c}_{w}", 1, t); op(f"#t{c}_{w}", 1, t)
        fx(f"#p{c}_{w}", "scale:1.25", "scale:1", t, 0.14)
        fx(f"#b{c}", f"scaleY:{H(old) / TALL:.4f}", f"scaleY:{H(run[c]) / TALL:.4f}", t, 0.22)
        fx(f"#r{c}", f"y:{BASE - H(old) - 170:.1f}", f"y:{BASE - H(run[c]) - 170:.1f}", t, 0.22)
    cues.append([t, "tick", 0.8])
    if said:
        hide("#ttl", t)
        show(f"#s{key}", t + 0.1)
        fx(f"#s{key}", "scale:1.7, rotation:-9", "scale:1, rotation:-3", t + 0.1, 0.16, "power4.in")
        cues.append([t + 0.24, "stamp", 0.9])
        fx("#play", "x:-26", "x:0", t + 0.26, 0.35, "elastic.out(1,0.25)")
        hide(f"#s{key}", t + dur)
    t += dur
t += 0.3
diff = TOTALS[1] - TOTALS[0]
body.append(f'<div id="end"><div class="m" style="top:330px;font-size:84px;line-height:130px">{E(ep["end"][0])}<br>{E(ep["end"][1])}</div>'
            f'<div id="diff" class="g" style="top:640px;font-size:400px;line-height:440px;color:#ffd84a" {A}>{diff:.1f}</div>'
            f'<div class="g" style="top:1110px;font-size:100px;line-height:130px">{E(last(P[0]))} {TOTALS[0]:.1f} &nbsp;·&nbsp; {E(last(P[1]))} {TOTALS[1]:.1f}</div>'
            f'<div style="top:1220px;font-size:40px;line-height:60px;color:#aaa">{E(ep["through"])}</div>'
            f'<div id="closer" class="m" style="top:1320px;font-size:104px;line-height:150px;color:#ff8fa3;visibility:hidden">{E(ep["closer"])}</div></div>')
quiet = [[t - 0.35, t]]
show("#end", t)
js.append(f'tl.set("#play", {{ display:"none" }}, {t:.3f});')
fx("#diff", "scale:2", "scale:1", t, 0.2, "power4.in")
cues.append([t + 0.18, "impact", 1.0])
show("#closer", t + 0.9)
fx("#closer", "scale:0.6", "scale:1", t + 0.9, 0.2, "back.out(2)")
cues.append([t + 0.9, "pop", 1.0])
TOTAL = t + 2.2
write(out, "what_if", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
